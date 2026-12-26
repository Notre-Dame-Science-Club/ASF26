// Step 12a: admin registrations (list, CSV, bulk confirm / reject).
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import Registration from "../../models/registration.model.js";
import Payment from "../../models/payment.model.js";
import SubSegment from "../../models/subSegment.model.js";
import User from "../../models/user.model.js";
import TelegramAccount from "../../models/telegramAccount.model.js";
import registrationsService from "../registrations/registrations.service.js";
import { audit } from "../../utils/audit.js";

const text = z.string().trim().max(120).optional();
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const querySchema = z.strictObject({
  segment: text, event: id.optional(),
  status: z.enum(["pending", "confirmed", "rejected"]).optional(),
  paymentStatus: z.enum(["not_required", "pending", "verified", "rejected"]).optional(),
  institution: id.optional(), crdrCode: text, clubCode: text, groupName: text,
  from: z.iso.date().optional(), to: z.iso.date().optional(), q: text,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const bulkRegistrationSchema = z
  .strictObject({
    ids: z.array(id).min(1).max(100),
    status: z.enum(["confirmed", "rejected"]),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .refine((b) => b.status !== "rejected" || b.rejectionReason, {
    path: ["rejectionReason"], message: "Rejection reason is required",
  });

type Query = z.infer<typeof querySchema>;

const buildFilter = async (f: Query) => {
  const and: Record<string, unknown>[] = [];
  if (f.event) and.push({ subSegment: f.event });
  if (f.segment) and.push({ subSegment: { $in: await SubSegment.find({ segmentName: f.segment }).distinct("_id") } });
  if (f.status) and.push({ registrationStatus: f.status });
  if (f.paymentStatus) and.push({ paymentStatus: f.paymentStatus });
  if (f.institution) and.push({ email: { $in: await User.find({ institution: f.institution }).distinct("email") } });
  if (f.crdrCode) and.push({ referralCodeCrdr: f.crdrCode.toUpperCase() });
  if (f.clubCode) and.push({ referralCodeClub: f.clubCode.toUpperCase() });
  if (f.groupName) and.push({ groupName: f.groupName });
  // Dates are Asia/Dhaka calendar days.
  if (f.from) and.push({ createdAt: { $gte: new Date(`${f.from}T00:00:00+06:00`) } });
  if (f.to) and.push({ createdAt: { $lte: new Date(`${f.to}T23:59:59.999+06:00`) } });
  if (f.q) {
    const rx = new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    and.push({ $or: [{ name: rx }, { email: rx }, { teamName: rx }, { "teamMembers.email": rx }] });
  }
  return and.length ? { $and: and } : {};
};

// Adds event name and payment (transaction ID, amount) for the verification view.
const load = async (filter: object, skip: number, limit: number) => {
  const rows = await Registration.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
    .populate("subSegment", "name segmentName").lean();
  const payments = await Payment.find({ registrationId: { $in: rows.map((r) => r._id) } })
    .select("registrationId amount transactionId paymentMethod paymentStatus").lean();
  const byId = new Map(payments.map((p) => [String(p.registrationId), p]));
  return rows.map((r) => ({ ...r, payment: byId.get(String(r._id)) ?? null }));
};

const parse = (req: Request, res: Response) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Invalid filter" });
  return result.data;
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const f = parse(req, res);
    if (!f) return;
    const filter = await buildFilter(f);
    const [items, total] = await Promise.all([
      load(filter, (f.page - 1) * f.limit, f.limit),
      Registration.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, total, page: f.page, limit: f.limit } });
  } catch (error) { next(error); }
};

const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export const exportCsv = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const f = parse(req, res);
    if (!f) return;
    const rows = await load(await buildFilter(f), 0, 5000);
    const head = ["Event", "Segment", "Leader", "Email", "Team", "Members", "Status", "Payment", "Fee", "Transaction ID", "CR/DR code", "Club code", "Reason", "Registered at (UTC)"];
    const lines = rows.map((r) => {
      const e = r.subSegment as unknown as { name?: string; segmentName?: string } | null;
      return [e?.name, e?.segmentName, r.name, r.email, r.teamName, r.teamMembers.map((m) => m.email).join("; "),
        r.registrationStatus, r.paymentStatus, r.feeCharged, r.payment?.transactionId, r.referralCodeCrdr,
        r.referralCodeClub, r.rejectionReason, (r as { createdAt?: Date }).createdAt].map(cell).join(",");
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="registrations.csv"');
    res.send("\uFEFF" + [head.map(cell).join(","), ...lines].join("\r\n"));
  } catch (error) { next(error); }
};

// One at a time: each call claims a pending row, so a repeat sends no second email.
export const bulk = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ids, status, rejectionReason } = req.body as z.infer<typeof bulkRegistrationSchema>;
    let updated = 0;
    const skipped: { id: string; reason: string }[] = [];
    for (const regId of new Set(ids)) {
      try {
        await registrationsService.updateRegistrationStatusIntoDB(res.locals.email, regId, { status, ...(rejectionReason ? { rejectionReason } : {}) }, false);
        updated++;
      } catch (error) {
        skipped.push({ id: regId, reason: error instanceof Error ? error.message : "Failed" });
      }
    }
    await audit(res.locals.email, `registrations.bulk_${status}`, "registration", "bulk", null, { ids, updated });
    res.json({ success: true, data: { updated, skipped } });
  } catch (error) { next(error); }
};

// Step 12b: numbers for the dashboard. Totals use EVERY registration (deleted events too), so they match the table.
export const stats = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [byEvent, perDay, events, websiteSignUps, telegramSignUps, leaders, members, total, withPromo] = await Promise.all([
      Registration.aggregate<{ _id: { event: unknown; status: string }; n: number }>([
        { $group: { _id: { event: "$subSegment", status: "$registrationStatus" }, n: { $sum: 1 } } },
      ]),
      Registration.aggregate<{ _id: string; n: number }>([
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "+06:00" } }, n: { $sum: 1 } } },
        { $sort: { _id: -1 } }, { $limit: 30 },
      ]),
      SubSegment.find({ kind: { $ne: "group" } }).select("name segmentName mode deletedAt").lean(),
      User.countDocuments(),
      // Phone/Telegram signups have no users row until first OTP login.
      TelegramAccount.countDocuments({ regId: { $exists: true, $ne: null }, $and: [{ $or: [{ cancelledAt: { $exists: false } }, { cancelledAt: null }] }, { $or: [{ linkedUserId: { $exists: false } }, { linkedUserId: null }] }] }),
      Registration.distinct("email"),
      Registration.distinct("teamMembers.email"),
      Registration.countDocuments(),
      Registration.countDocuments({ $or: [{ referralCodeCrdr: { $gt: "" } }, { referralCodeClub: { $gt: "" } }] }),
    ]);
    const empty = () => ({ confirmed: 0, pending: 0, rejected: 0 });
    type Counts = ReturnType<typeof empty>;
    const add = (c: Counts, status: string, n: number) => { if (status in c) c[status as keyof Counts] += n; };
    const modeOf = new Map<string, "online" | "onsite">(events.map((e) => [String(e._id), e.mode === "online" ? "online" : "onsite"]));
    const segmentOf = new Map(events.map((e) => [String(e._id), e.segmentName || "Other"]));
    const totals = { all: empty(), online: empty(), onsite: empty() };
    const segments = new Map<string, Counts>();
    for (const b of byEvent) {
      const key = String(b._id.event);
      add(totals.all, b._id.status, b.n);
      add(totals[modeOf.get(key) ?? "onsite"], b._id.status, b.n);
      const seg = segments.get(segmentOf.get(key) ?? "Other") ?? empty();
      add(seg, b._id.status, b.n);
      segments.set(segmentOf.get(key) ?? "Other", seg);
    }
    const rows = events.filter((e) => !e.deletedAt).map((e) => {
      const count = (status: string) =>
        byEvent.find((b) => String(b._id.event) === String(e._id) && b._id.status === status)?.n ?? 0;
      return { id: e._id, name: e.name, segment: e.segmentName, mode: e.mode, confirmed: count("confirmed"), pending: count("pending"), rejected: count("rejected") };
    });
    res.json({
      success: true,
      data: {
        events: rows,
        segments: [...segments].map(([name, c]) => ({ name, ...c })).sort((a, b) => a.name.localeCompare(b.name)),
        totals: { registrations: total, ...totals },
        perDay: perDay.map((d) => ({ date: d._id, count: d.n })),
        funnel: {
          signUps: websiteSignUps + telegramSignUps, telegramSignUps, participants: new Set([...leaders, ...members].map((e) => String(e).toLowerCase())).size,
          registrations: total, withPromo, promoShare: total ? Math.round((withPromo / total) * 1000) / 10 : 0,
        },
      },
    });
  } catch (error) { next(error); }
};
