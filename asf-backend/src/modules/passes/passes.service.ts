/**
 * Step 14A (plan v5 U1 D15-D18, U3, U4): participation passes.
 *
 * - Everyone is Limited by default. A person is Full when ONE of these holds (checked in this order, the first
 *   one found is the "source"):
 *     payment: a paid full_pass order in payment_orders (Step 14B writes that collection; until then none exist),
 *     event:   a CONFIRMED registration (leader or team member) in an event flagged grantsFullPass,
 *     admin:   users.pass.adminGrant.active (grant with a reason, audited).
 * - recomputePass(email) is the ONLY writer of users.pass.type/source/grantedAt. Same idea as recomputeCredit:
 *   it is called after every registration create / status change / cancel, bulk club registration, event flag
 *   change and admin grant / revoke. It is idempotent: running it twice changes nothing the second time.
 * - A pass belongs to a person. A team leader's pass never upgrades the teammates (D17).
 */
import mongoose from "mongoose";
import PaymentOrder from "../../models/paymentOrder.model.js";
import User from "../../models/user.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import { nextParticipantCode } from "../../models/counter.model.js";
import TelegramAccount from "../../models/telegramAccount.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { gatewayStatus } from "../payments/bkash/client.js";
import { getSettingsDoc, portalView } from "../settings/settings.service.js";

export type PassType = "limited" | "full";
export type PassSource = "payment" | "event" | "admin" | null;

const clean = (e: unknown) => String(e ?? "").trim().toLowerCase();
const asDate = (v: unknown): Date | null => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
};
const lines = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);

// ---- Settings view ----------------------------------------------------------------------------

type Doc = Record<string, any>;

/** The passes block with defaults filled in (admin view). */
export const readPassSettings = (doc: Doc) => {
  const f = doc.passes?.full ?? {};
  const l = doc.passes?.limited ?? {};
  return {
    full: {
      enabled: f.enabled === true,
      fee: Number.isFinite(f.fee) ? Number(f.fee) : 0,
      title: f.title || "Full Pass",
      lines: lines(f.lines),
      note: typeof f.note === "string" ? f.note : "",
      salesOpen: f.salesOpen === true,
      opensAt: asDate(f.opensAt)?.toISOString() ?? null,
      closesAt: asDate(f.closesAt)?.toISOString() ?? null,
      capacity: Number.isFinite(f.capacity) && f.capacity > 0 ? Number(f.capacity) : null,
    },
    limited: {
      enabled: l.enabled !== false,
      title: l.title || "Limited Pass",
      lines: l.lines === undefined ? ["No lunch or snacks"] : lines(l.lines),
      note: typeof l.note === "string" ? l.note : "",
    },
  };
};

export const readPaymentSettings = (doc: Doc) => {
  const p = doc.payments ?? {};
  const m = p.manual ?? {};
  return {
    activeMode: ["manual", "gateway", "both"].includes(p.activeMode) ? (p.activeMode as string) : "off",
    manual: {
      number: m.number ?? "",
      label: m.label ?? "Personal",
      holderName: m.holderName ?? "",
      instructions: m.instructions ?? "",
      maxAgeDays: m.maxAgeDays ?? 3,
      maxAttempts: m.maxAttempts ?? 3,
    },
    gateway: { enabled: p.gateway?.enabled === true },
  };
};

export const readOfferSettings = (doc: Doc) => {
  const o = doc.offers ?? {};
  return {
    mode: ["first_n", "lucky_draw"].includes(o.mode) ? (o.mode as string) : "off",
    firstN: Number.isFinite(o.firstN) ? Number(o.firstN) : 1000,
    visibleToPublic: o.visibleToPublic === true,
    publicText: typeof o.publicText === "string" ? o.publicText : "",
  };
};

/** Full Passes "taken" against the capacity: paid holders plus orders still waiting (D25). */
export const fullPassTaken = async (): Promise<number> => {
  const [holders, pending] = await Promise.all([
    User.countDocuments({ "pass.type": "full", "pass.source": "payment" }),
    PaymentOrder.countDocuments({
      kind: "full_pass",
      $or: [{ state: "submitted" }, { state: { $in: ["created", "processing"] }, expiresAt: { $gt: new Date() } }],
    }),
  ]);
  return holders + pending;
};

/** Pure: are Full Pass sales open now? (D25 schedule/cap, D26 participant portal must be open.) */
export const computeSales = (
  full: ReturnType<typeof readPassSettings>["full"],
  participantPortal: string,
  taken: number,
  now: Date
) => {
  const soldOut = full.capacity !== null && taken >= full.capacity;
  const inWindow =
    (!full.opensAt || new Date(full.opensAt).getTime() <= now.getTime()) &&
    (!full.closesAt || new Date(full.closesAt).getTime() > now.getTime());
  const salesOpen = full.enabled && full.fee > 0 && full.salesOpen && inWindow && participantPortal === "open" && !soldOut;
  return { salesOpen, soldOut: full.enabled && soldOut };
};

/** The pass part of GET /api/settings/public. Never a bKash number or anything secret. */
export const publicPassInfo = async (doc?: Doc) => {
  const d = doc ?? (await getSettingsDoc());
  const now = new Date();
  const p = readPassSettings(d);
  const portal = portalView(d, "participant", now).state;
  const sales = computeSales(p.full, portal, p.full.capacity !== null ? await fullPassTaken() : 0, now);
  const offer = readOfferSettings(d);
  return {
    passes: {
      full: {
        enabled: p.full.enabled,
        title: p.full.title,
        fee: p.full.fee,
        lines: p.full.lines,
        note: p.full.note,
        opensAt: p.full.opensAt,
        closesAt: p.full.closesAt,
        salesOpen: sales.salesOpen,
        soldOut: sales.soldOut,
      },
      limited: p.limited,
    },
    // Which payment system a participant will see (14B/14D). Never the receiving number.
    paymentMode: readPaymentSettings(d).activeMode,
    // T-shirt offer: nothing public until the admin turns visibility on AND writes the text (D24).
    offer: offer.visibleToPublic && offer.mode !== "off" && offer.publicText ? { text: offer.publicText } : null,
  };
};

// ---- Participant code -------------------------------------------------------------------------

/** Gives the person a participant code if they have none. Safe to call many times and in parallel. */
export const ensureParticipantCode = async (emailInput: string): Promise<string | null> => {
  const email = clean(emailInput);
  const user = await User.findOne({ email }).select("participantCode telegramId firebaseUid").lean();
  if (!user) return null;
  if (user.participantCode) return user.participantCode;
  // Telegram-first: the bot Reg ID becomes the participant code (no
  // second code). Found via the linked telegramId, the telegram:<id>
  // Firebase uid from phone login, or the account's linkedUserId.
  const telegramId =
    user.telegramId ??
    (typeof user.firebaseUid === "string" && user.firebaseUid.startsWith("telegram:")
      ? user.firebaseUid.slice("telegram:".length)
      : undefined);
  const botAccount =
    (telegramId
      ? await TelegramAccount.findOne({ telegramId }, { regId: 1 }).lean()
      : null) ??
    (await TelegramAccount.findOne(
      { linkedUserId: user._id },
      { regId: 1 },
    ).lean());
  if (botAccount?.regId) {
    try {
      const done = await User.updateOne(
        { email, participantCode: { $exists: false } },
        { $set: { participantCode: botAccount.regId } },
      );
      if (done.modifiedCount) return botAccount.regId;
      const again = await User.findOne({ email }).select("participantCode").lean();
      if (again?.participantCode) return again.participantCode;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = await nextParticipantCode();
    try {
      const done = await User.updateOne({ email, participantCode: { $exists: false } }, { $set: { participantCode: code } });
      if (done.modifiedCount) return code;
      // someone else set it first: a number is skipped, which is harmless
      const again = await User.findOne({ email }).select("participantCode").lean();
      if (again?.participantCode) return again.participantCode;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  throw new AppError("Could not give a participant code", 500, "PARTICIPANT_CODE_FAILED");
};

// ---- recomputePass ----------------------------------------------------------------------------

/** Ids of every event flagged grantsFullPass (deleted events included: a confirmed registration still counts). */
export const grantingEventIds = async () => (await SubSegment.find({ grantsFullPass: true }).select("_id").lean()).map((s) => s._id);

/** True when payment_orders holds a paid full_pass order for this person (14B). Reads the raw collection. */
const hasPaidFullPass = async (email: string) => {
  const db = mongoose.connection.db;
  if (!db) return false;
  return (await db.collection("payment_orders").countDocuments({ email, kind: "full_pass", state: "paid" }, { limit: 1 })) > 0;
};

export const decidePass = (r: { paid: boolean; event: boolean; admin: boolean }): { type: PassType; source: PassSource } =>
  r.paid ? { type: "full", source: "payment" }
  : r.event ? { type: "full", source: "event" }
  : r.admin ? { type: "full", source: "admin" }
  : { type: "limited", source: null };

export interface PassChange { email: string; before: { type: PassType; source: PassSource }; after: { type: PassType; source: PassSource } }

export const recomputePass = async (emailInput: string): Promise<PassChange | null> => {
  const email = clean(emailInput);
  if (!email) return null;
  const user = await User.findOne({ email }).select("pass participantCode").lean();
  if (!user) return null; // teammates always have accounts; unknown emails are ignored

  const ids = await grantingEventIds();
  const [paid, event] = await Promise.all([
    hasPaidFullPass(email),
    ids.length
      ? Registration.exists({ subSegment: { $in: ids }, registrationStatus: "confirmed", $or: [{ email }, { "teamMembers.email": email }] }).then(Boolean)
      : Promise.resolve(false),
  ]);
  const p = (user.pass ?? {}) as any;
  const before = { type: (p.type === "full" ? "full" : "limited") as PassType, source: (p.source ?? null) as PassSource };
  const after = decidePass({ paid, event, admin: p.adminGrant?.active === true });

  if (before.type !== after.type || before.source !== after.source || !user.participantCode) {
    const set: Record<string, unknown> = { "pass.type": after.type, "pass.source": after.source };
    if (after.type === "full" && before.type !== "full") set["pass.grantedAt"] = new Date();
    if (after.type === "limited") set["pass.grantedAt"] = null;
    set["pass.reason"] = after.source === "admin" ? p.adminGrant?.reason ?? "" : "";
    // Conditional on the values we read, so two parallel recomputes cannot both apply a stale decision.
    await User.updateOne({ email, "pass.type": p.type ?? { $in: [null, "limited"] }, "pass.source": p.source ?? null }, { $set: set });
  }
  if (!user.participantCode) await ensureParticipantCode(email);
  return before.type !== after.type || before.source !== after.source ? { email, before, after } : null;
};

/** Never throws: logs and continues (the action that triggered it has already succeeded). */
export const recomputePassesSafe = async (emails: Array<string | null | undefined>): Promise<void> => {
  for (const email of new Set(emails.map(clean).filter(Boolean))) {
    try { await recomputePass(email); } catch (error) { console.error("recomputePass failed for a participant", error); }
  }
};

/** Everyone with a registration (any status) in the given events: used when an event's flag changes. */
export const recomputePassesForEvent = async (eventId: mongoose.Types.ObjectId | string) => {
  const regs = await Registration.find({ subSegment: eventId as never }).select("email teamMembers.email").lean();
  const emails = regs.flatMap((r: any) => [r.email, ...(r.teamMembers ?? []).map((m: any) => m.email)]);
  await recomputePassesSafe(emails);
  return new Set(emails.map(clean).filter(Boolean)).size;
};

// ---- Participant: GET /api/me/pass ------------------------------------------------------------

export const getMyPass = async (emailInput: string) => {
  const email = clean(emailInput);
  if (!(await User.exists({ email }))) throw new AppError("Profile not found", 404, "PROFILE_NOT_FOUND");
  await recomputePass(email); // cheap, and makes the card exact even if a hook was missed
  const user = await User.findOne({ email }).select("pass participantCode").lean();
  const info = await publicPassInfo();
  const p = (user?.pass ?? {}) as any;
  const type: PassType = p.type === "full" ? "full" : "limited";
  return {
    participantCode: user?.participantCode ?? null,
    type,
    source: (p.source ?? null) as PassSource,
    grantedAt: p.grantedAt ?? null,
    title: type === "full" ? info.passes.full.title : info.passes.limited.title,
    lines: type === "full" ? info.passes.full.lines : info.passes.limited.lines,
    note: type === "full" ? info.passes.full.note : info.passes.limited.note,
    passes: info.passes,
    // Step 14A: no payment is possible yet. Step 14B replaces this with the real order state.
    purchase: await purchaseState(email, info.passes.full),
    eventDues: await eventDues(email),
  };
};

/** Which payment methods a NEW payment can use right now (plan U4/D20). Existing orders keep their own method. */
const payMethods = (pay: ReturnType<typeof readPaymentSettings>) => ({
  manual: ["manual", "both"].includes(pay.activeMode) && Boolean(pay.manual.number),
  gateway: ["gateway", "both"].includes(pay.activeMode) && pay.gateway.enabled && gatewayStatus().usable,
});
/** Open orders, minus an unstarted one that has run out of time. A function, so "now" is read on every call. */
const openOrder = () => ({ openKey: { $exists: true }, $nor: [{ state: "created" as const, expiresAt: { $lte: new Date() } }] });
const ORDER_FIELDS = { _id: 0, orderCode: 1, state: 1, amount: 1, method: 1, manual: 1, "gateway.status": 1 };

/** What the dashboard can do about buying. The bKash number goes only to a signed-in person while manual is on (or the order is manual). */
const purchaseState = async (email: string, full: { salesOpen: boolean; soldOut: boolean }) => {
  const pay = readPaymentSettings(await getSettingsDoc());
  const order = await PaymentOrder.findOne({ email: email.toLowerCase(), kind: "full_pass", ...openOrder() }, ORDER_FIELDS).lean();
  const methods = payMethods(pay);
  const on = methods.manual || methods.gateway;
  const available = Boolean(order) || (on && full.salesOpen);
  const message = available ? "" : full.soldOut ? "Full Pass sold out" : on ? "Sales are closed" : "Payment opens soon";
  return { available, message, order, manual: available && (methods.manual || order?.method === "manual") ? pay.manual : null, methods };
};

/** Event fees this person (as leader) still has to pay, or is waiting on. */
const eventDues = async (email: string) => {
  const regs = await Registration.find({ email, feeCharged: { $gt: 0 }, registrationStatus: { $ne: "rejected" }, paymentStatus: { $in: ["pending", "rejected"] } })
    .select("subSegment feeCharged").lean();
  if (!regs.length) return [];
  const pay = readPaymentSettings(await getSettingsDoc());
  const methods = payMethods(pay);
  const [orders, events] = await Promise.all([
    PaymentOrder.find({ email, kind: "event_fee", ...openOrder() }, { ...ORDER_FIELDS, registrationId: 1 }).lean(),
    SubSegment.find({ _id: { $in: regs.map((r) => r.subSegment) } }).select("name").lean(),
  ]);
  return regs.flatMap((r) => {
    const order = orders.find((o) => String(o.registrationId) === String(r._id)) ?? null;
    if (!order && !(methods.manual || methods.gateway)) return [];
    const name = events.find((e) => String(e._id) === String(r.subSegment))?.name ?? "Event";
    return [{ registrationId: String(r._id), name, amount: r.feeCharged, order, manual: methods.manual || order?.method === "manual" ? pay.manual : null, methods }];
  });
};

// ---- Admin ------------------------------------------------------------------------------------

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const listHolders = async (f: { type?: PassType | undefined; source?: string | undefined; q?: string | undefined; page: number; limit: number }) => {
  const filter: Record<string, unknown> = {};
  if (f.type === "full") filter["pass.type"] = "full";
  if (f.type === "limited") filter["pass.type"] = { $ne: "full" };
  if (f.source) filter["pass.source"] = f.source;
  if (f.q) {
    const rx = new RegExp(escapeRx(f.q), "i");
    filter.$or = [{ name: rx }, { email: rx }, { participantCode: rx }, { phone: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter)
      .select("name email phone studentClass participantCode pass institution")
      .populate("institution", "name")
      .sort({ "pass.grantedAt": -1, createdAt: -1 })
      .skip((f.page - 1) * f.limit)
      .limit(f.limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  return {
    items: items.map((u: any) => ({
      email: u.email,
      name: u.name,
      phone: u.phone,
      studentClass: u.studentClass,
      institution: u.institution?.name ?? "",
      participantCode: u.participantCode ?? null,
      type: u.pass?.type === "full" ? "full" : "limited",
      source: u.pass?.source ?? null,
      rank: typeof u.pass?.rank === "number" ? u.pass.rank : null,
      grantedAt: u.pass?.grantedAt ?? null,
      adminGrant: u.pass?.adminGrant?.active ? { by: u.pass.adminGrant.by, at: u.pass.adminGrant.at, reason: u.pass.adminGrant.reason } : null,
    })),
    total,
    page: f.page,
    limit: f.limit,
  };
};

export const passStats = async () => {
  const doc = await getSettingsDoc();
  const p = readPassSettings(doc);
  const [participants, full, bySource, adminGrants] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ "pass.type": "full" }),
    User.aggregate([{ $match: { "pass.type": "full" } }, { $group: { _id: "$pass.source", n: { $sum: 1 } } }]),
    User.countDocuments({ "pass.adminGrant.active": true }),
  ]);
  const src = Object.fromEntries(bySource.map((r: any) => [r._id ?? "unknown", r.n]));
  const taken = await fullPassTaken();
  return {
    participants,
    full,
    limited: participants - full,
    fullBySource: { payment: src.payment ?? 0, event: src.event ?? 0, admin: src.admin ?? 0 },
    adminGrants,
    capacity: p.full.capacity,
    capacityUsed: taken,
    ...computeSales(p.full, portalView(doc, "participant", new Date()).state, taken, new Date()),
  };
};

export const grantPass = async (emailInput: string, reason: string, actor: string) => {
  const email = clean(emailInput);
  const user = await User.findOne({ email }).select("pass").lean();
  if (!user) throw new AppError("No participant with this email", 404, "PARTICIPANT_NOT_FOUND");
  if ((user.pass as any)?.adminGrant?.active) throw new AppError("This person already has an admin grant", 409, "PASS_ALREADY_GRANTED");
  const before = { type: (user.pass as any)?.type ?? "limited", source: (user.pass as any)?.source ?? null };
  await User.updateOne({ email }, { $set: { "pass.adminGrant": { active: true, by: actor, at: new Date(), reason } } });
  await recomputePass(email);
  const after = await User.findOne({ email }).select("pass").lean();
  await audit(actor, "pass.grant", "user", email, before, { type: (after?.pass as any)?.type, source: (after?.pass as any)?.source, reason });
  return { email, type: (after?.pass as any)?.type, source: (after?.pass as any)?.source };
};

export const revokePass = async (emailInput: string, reason: string, actor: string) => {
  const email = clean(emailInput);
  const user = await User.findOne({ email }).select("pass").lean();
  if (!user) throw new AppError("No participant with this email", 404, "PARTICIPANT_NOT_FOUND");
  if (!(user.pass as any)?.adminGrant?.active) throw new AppError("This person has no admin grant to revoke", 409, "PASS_NO_ADMIN_GRANT");
  const before = { type: (user.pass as any)?.type, source: (user.pass as any)?.source, grantReason: (user.pass as any)?.adminGrant?.reason };
  await User.updateOne({ email }, { $set: { "pass.adminGrant": { active: false, by: actor, at: new Date(), reason } } });
  await recomputePass(email);
  const after = await User.findOne({ email }).select("pass").lean();
  const type = (after?.pass as any)?.type;
  await audit(actor, "pass.revoke", "user", email, before, { type, source: (after?.pass as any)?.source, reason });
  return {
    email,
    type,
    source: (after?.pass as any)?.source,
    // A revoke removes only the admin reason; payment or a flagged event can still keep the Full Pass.
    stillFull: type === "full",
  };
};
