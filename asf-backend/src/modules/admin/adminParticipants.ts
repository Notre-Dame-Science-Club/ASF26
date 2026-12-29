// Step 12b: participants list (people with a profile) with search and CSV, plus a small institution lookup.
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import User from "../../models/user.model.js";
import Institution from "../../models/institution.model.js";
import { normalizeName } from "../../utils/normalizeName.js";
import Registration from "../../models/registration.model.js";
import TelegramAccount from "../../models/telegramAccount.model.js";

const text = z.string().trim().max(120).optional();
const querySchema = z.strictObject({
  q: text,
  institution: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  studentClass: text,
  gender: text,
  division: text,
  // yes = has at least one registration, no = signed up but never registered
  registered: z.enum(["yes", "no"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
type Query = z.infer<typeof querySchema>;

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildFilter = async (f: Query) => {
  const and: Record<string, unknown>[] = [];
  if (f.institution) {
    // Include duplicate Institution records of the same college
    // ("Name" vs "Name [EIIN]") so mates are never split by id.
    const doc = await Institution.findById(f.institution).select("name").lean();
    const ids = doc
      ? (await Institution.find().select("name").lean())
          .filter((d) => normalizeName(d.name) === normalizeName(doc.name))
          .map((d) => d._id)
      : [f.institution];
    and.push({ institution: { $in: ids } });
  }
  if (f.studentClass) and.push({ studentClass: f.studentClass });
  if (f.gender) and.push({ gender: f.gender });
  if (f.division) and.push({ division: f.division });
  if (f.q) {
    const rx = new RegExp(escapeRx(f.q), "i");
    and.push({ $or: [{ name: rx }, { email: rx }, { phone: rx }] });
  }
  if (f.registered) {
    const [leaders, members] = await Promise.all([Registration.distinct("email"), Registration.distinct("teamMembers.email")]);
    const emails = [...new Set([...leaders, ...members].map((e) => String(e).toLowerCase()))];
    and.push({ email: f.registered === "yes" ? { $in: emails } : { $nin: emails } });
  }
  return and.length ? { $and: and } : {};
};

// Registration counts for a page of users (leader or teammate), done in one query.
const withCounts = async <T extends { email: string }>(users: T[]) => {
  const emails = users.map((u) => u.email);
  const regs = await Registration.find({ $or: [{ email: { $in: emails } }, { "teamMembers.email": { $in: emails } }] })
    .select("email teamMembers.email registrationStatus").lean();
  const counts = new Map<string, { total: number; confirmed: number; pending: number }>();
  const bump = (email: string, status: string) => {
    const c = counts.get(email) ?? { total: 0, confirmed: 0, pending: 0 };
    c.total++;
    if (status === "confirmed") c.confirmed++;
    if (status === "pending") c.pending++;
    counts.set(email, c);
  };
  for (const r of regs) {
    const people = new Set([String(r.email).toLowerCase(), ...(r.teamMembers ?? []).map((m: { email?: string }) => String(m.email ?? "").toLowerCase())]);
    for (const e of people) if (e) bump(e, r.registrationStatus);
  }
  return users.map((u) => ({ ...u, registrations: counts.get(u.email) ?? { total: 0, confirmed: 0, pending: 0 } }));
};


// Phone/Telegram signups live in telegram_accounts, not users (no email or
// profile yet). Admin must still see them: merge unlinked bot registrations
// into the participants list, marked source:"telegram" with their Reg ID.
const telegramSignups = async (f: Query) => {
  if (f.institution || f.studentClass || f.gender || f.division) return [];
  if (f.registered === "yes") return [];
  const filter: Record<string, unknown> = {
    regId: { $exists: true, $ne: null },
    $and: [
      { $or: [{ cancelledAt: { $exists: false } }, { cancelledAt: null }] },
      { $or: [{ linkedUserId: { $exists: false } }, { linkedUserId: null }] },
    ],
  };
  if (f.q) {
    const rx = new RegExp(escapeRx(f.q), "i");
    (filter.$and as unknown[]).push({ $or: [{ regName: rx }, { callPhone: rx }, { phone: rx }, { regId: rx }] });
  }
  const docs = await TelegramAccount.find(filter)
    .select("regName firstName telegramUsername callPhone phone regId regCategory createdAt")
    .sort({ createdAt: -1 }).limit(5000).lean();
  return docs.map((d) => ({
    _id: d._id,
    name: d.regName || d.firstName || "Telegram signup",
    email: "",
    phone: d.callPhone || d.phone || "",
    source: "telegram" as const,
    regId: d.regId,
    category: d.regCategory,
    telegramUsername: d.telegramUsername,
    createdAt: d.createdAt,
    registrations: { total: 0, confirmed: 0, pending: 0 },
  }));
};

const parse = (req: Request, res: Response) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Invalid filter" });
  return result.data;
};

const FIELDS = "name email phone studentClass gender division district institution whatsapp referredBy createdAt";

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const f = parse(req, res);
    if (!f) return;
    const filter = await buildFilter(f);
    const [users, telegram] = await Promise.all([
      User.find(filter).select(FIELDS).sort({ createdAt: -1 }).limit(5000)
        .populate("institution", "name").lean(),
      telegramSignups(f),
    ]);
    const merged = [...(await withCounts(users)), ...telegram].sort(
      (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
    );
    const total = merged.length;
    const items = merged.slice((f.page - 1) * f.limit, f.page * f.limit);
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
    const [users, telegram] = await Promise.all([
      User.find(await buildFilter(f)).select(FIELDS).sort({ createdAt: -1 }).limit(5000)
        .populate("institution", "name").lean(),
      telegramSignups(f),
    ]);
    const rows = [...(await withCounts(users)), ...telegram].sort(
      (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
    );
    const head = ["Name", "Email", "Phone", "WhatsApp", "Class", "Gender", "Institution", "Division", "District", "CR/DR code", "Club code", "Registrations", "Confirmed", "Pending", "Source", "Reg ID", "Signed up (UTC)"];
    const lines = rows.map((u) => {
      const inst = (u as { institution?: unknown }).institution as { name?: string } | null;
      const tg = u as { source?: string; regId?: string };
      return [u.name, u.email, u.phone, (u as { whatsapp?: string }).whatsapp, (u as { studentClass?: string }).studentClass, (u as { gender?: string }).gender, inst?.name, (u as { division?: string }).division, (u as { district?: string }).district,
        (u as { referredBy?: { crdr?: string; club?: string } }).referredBy?.crdr, (u as { referredBy?: { crdr?: string; club?: string } }).referredBy?.club, u.registrations.total, u.registrations.confirmed, u.registrations.pending,
        tg.source ?? "website", tg.regId ?? "",
        (u as { createdAt?: Date }).createdAt].map(cell).join(",");
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="participants.csv"');
    res.send("﻿" + [head.map(cell).join(","), ...lines].join("\r\n"));
  } catch (error) { next(error); }
};

// Small lookup for the institution filter (name search, 20 results). Read-only.
export const institutions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = String(req.query.q ?? "").trim().slice(0, 80);
    const filter = q ? { name: new RegExp(escapeRx(q), "i") } : {};
    res.json({ success: true, data: await Institution.find(filter).select("name").sort({ name: 1 }).limit(20).lean() });
  } catch (error) { next(error); }
};
