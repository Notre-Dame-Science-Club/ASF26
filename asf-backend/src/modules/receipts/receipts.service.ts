/**
 * Step 14C (plan v5 U6, U8): data for the registration confirmation PDF and for the public verify page.
 * Read only. Nothing here changes a registration, a pass or a payment.
 */
import { offerLineFor } from "../offers/offers.qualify.js";
import User from "../../models/user.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import PaymentOrder from "../../models/paymentOrder.model.js";
import AppError from "../../utils/appError.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { ensureParticipantCode, readPassSettings } from "../passes/passes.service.js";
import { ScheduleItem } from "../schedule/schedule.js";
import { buildReceiptPdf, drawable, type ReceiptData, type ReceiptEvent, type ReceiptPayment } from "./receipt.js";

export const VERIFY_BASE_URL = "https://asf26.ndscbd.net";
export const PARTICIPANT_CODE_RX = /^ASF26-\d{5,8}$/;

const clean = (e: unknown) => String(e ?? "").trim().toLowerCase();

const dayLabel = (startAt: Date | null, day: number): string => {
  if (!startAt || Number.isNaN(startAt.getTime())) return `Day ${day}`;
  const d = new Date(startAt.getTime() + (day - 1) * 86_400_000);
  const txt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(d);
  return `Day ${day}, ${txt}`;
};

const sourceText = (type: string, source: string | null): string =>
  type !== "full" ? "Every participant gets this pass."
  : source === "payment" ? "Bought online and confirmed by the organizers."
  : source === "event" ? "Included with a confirmed registration in a Full Pass event."
  : source === "admin" ? "Given by the organizers."
  : "Full Pass.";

const paidDate = (o: { paidAt?: Date | null; verifiedAt?: Date | null; updatedAt?: Date | null }) => {
  const d = o.paidAt ?? o.verifiedAt ?? o.updatedAt;
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
};

/** Everything the PDF shows, for one signed-in participant. */
export const gatherReceipt = async (emailInput: string): Promise<ReceiptData> => {
  const email = clean(emailInput);
  const user = await User.findOne({ email }).populate("institution", "name").lean();
  if (!user) throw new AppError("Profile not found", 404, "PROFILE_NOT_FOUND");
  const code = user.participantCode ?? (await ensureParticipantCode(email));
  if (!code) throw new AppError("Could not read your participant code", 500, "PARTICIPANT_CODE_FAILED");

  const [doc, regs, orders] = await Promise.all([
    getSettingsDoc(),
    Registration.find({ registrationStatus: "confirmed", $or: [{ email }, { "teamMembers.email": email }] }).sort({ createdAt: 1 }).lean(),
    PaymentOrder.find({ email, state: "paid" }).sort({ paidAt: 1, createdAt: 1 }).lean(),
  ]);

  const subIds = [...new Set([...regs.map((r) => String(r.subSegment)), ...orders.map((o) => String(o.registrationId ?? "")).filter(Boolean)])];
  const subs = await SubSegment.find({ _id: { $in: regs.map((r) => r.subSegment) } }).select("name segmentName slug mode submissionKind submissionDeadline").lean();
  void subIds;
  const slugs = subs.map((s) => s.slug).filter((s): s is string => Boolean(s));
  const items = slugs.length ? await ScheduleItem.find({ eventSlug: { $in: slugs } }).sort({ day: 1, order: 1, time: 1 }).lean() : [];
  const startAt: Date | null = doc.fest?.startAt ? new Date(doc.fest.startAt) : null;

  const events: ReceiptEvent[] = regs.map((r) => {
    const sub = subs.find((s) => String(s._id) === String(r.subSegment));
    const isLeader = clean(r.email) === email;
    const everyone = [{ email: clean(r.email), name: r.name }, ...(r.teamMembers ?? []).map((m) => ({ email: clean(m.email), name: m.name }))];
    const team = r.registrationType === "team" ? everyone.filter((p) => p.email !== email).map((p) => p.name) : [];
    const mine = items.filter((i) => sub?.slug && i.eventSlug === sub.slug);
    const when = mine.length ? mine.map((i) => `${dayLabel(startAt, i.day)}, ${i.time}${i.place ? ` (${i.place})` : ""}`).join("; ") : "Time will be announced";
    const online = sub?.mode === "online";
    return {
      name: sub?.name ?? "Event",
      segment: sub?.segmentName ?? "",
      mode: online ? "online" : "onsite",
      role: isLeader ? "leader" : "member",
      team,
      when,
      submitBy: online && sub?.submissionKind && sub.submissionKind !== "none" ? sub.submissionDeadline ?? "" : "",
    };
  });

  const pass = readPassSettings(doc);
  const type = user.pass?.type === "full" ? "full" : "limited";
  const regForOrder = (id: unknown) => regs.find((r) => String(r._id) === String(id));
  const payments: ReceiptPayment[] = orders.map((o) => {
    const trx = String(o.manual?.trxId ?? o.gateway?.trxId ?? "");
    const ev = o.kind === "event_fee" ? subs.find((s) => String(s._id) === String(regForOrder(o.registrationId)?.subSegment)) : null;
    return {
      what: o.kind === "full_pass" ? pass.full.title : `Event fee: ${ev?.name ?? "event"}`,
      amount: o.amount,
      method: o.method === "gateway" ? "bKash (online)" : o.method === "manual" ? "bKash (manual)" : "Online payment",
      date: paidDate(o as never),
      trxEnd: trx.length >= 4 ? trx.slice(-4) : "",
    };
  });

  return {
    generatedAt: new Date(),
    festival: {
      title: doc.fest?.title ?? "Notre Dame Annual Science Festival 2026 & 36th GKC",
      datesText: doc.fest?.datesText ?? "",
      venue: doc.fest?.venue ?? "",
      contactEmail: doc.contact?.email ?? "contact@ndscbd.net",
    },
    participant: {
      code, name: user.name, email: user.email, phone: user.phone, studentClass: user.studentClass,
      institution: (user.institution as unknown as { name?: string } | null)?.name ?? "",
      division: user.division ?? "", district: user.district ?? "",
    },
    pass: {
      title: type === "full" ? pass.full.title : pass.limited.title,
      how: sourceText(type, (user.pass?.source as string | null) ?? null),
      lines: type === "full" ? pass.full.lines : pass.limited.lines,
      tshirt: await offerLineFor(email), // empty unless the offer is visible and this person qualifies (14E)
    },
    events,
    payments,
    verifyUrl: `${VERIFY_BASE_URL}/verify/${code}`,
  };
};

/** GET /api/me/registration-confirmation.pdf */
export const getMyReceipt = async (email: string) => {
  const data = await gatherReceipt(email);
  if (!data.events.length) {
    throw new AppError("You have no confirmed registration yet. The confirmation PDF is available once an event registration is confirmed.", 409, "NO_CONFIRMED_REGISTRATION");
  }
  const { bytes } = await buildReceiptPdf(data);
  return { bytes, fileName: `ASF26-registration-${drawable(data.participant.code)}.pdf` };
};

/** GET /api/verify/:code (public). Only a first name, the pass and a count: never an email, phone or school. */
export const verifyCode = async (raw: string) => {
  const code = String(raw ?? "").trim().toUpperCase();
  if (!PARTICIPANT_CODE_RX.test(code)) return { valid: false as const };
  const user = await User.findOne({ participantCode: code }).select("name email pass").lean();
  if (!user) return { valid: false as const };
  const eventCount = await Registration.countDocuments({ registrationStatus: "confirmed", $or: [{ email: user.email }, { "teamMembers.email": user.email }] });
  const first = drawable(String(user.name).split(/\s+/)[0] ?? "").slice(0, 30);
  return { valid: true as const, code, firstName: first, passType: user.pass?.type === "full" ? "full" : "limited", eventCount };
};

/** Admin: participants whose name has no Latin letters (the PDF prints their code instead of the name). */
export const nameIssues = async () => {
  const users = await User.find({ name: { $regex: /[^\x20-\x7E\u00A0-\u00FF]/ } }).select("name email phone participantCode").limit(500).lean();
  return users
    .filter((u) => !/[A-Za-z]/.test(drawable(u.name)))
    .map((u) => ({ name: u.name, email: u.email, phone: u.phone, participantCode: u.participantCode ?? null }));
};
