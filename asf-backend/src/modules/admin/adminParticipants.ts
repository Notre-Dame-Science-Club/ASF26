// Step 12b: participants list (people with a profile) with search and CSV, plus a small institution lookup.
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import User from "../../models/user.model.js";
import Institution from "../../models/institution.model.js";
import Registration from "../../models/registration.model.js";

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
  if (f.institution) and.push({ institution: f.institution });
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
    const [users, total] = await Promise.all([
      User.find(filter).select(FIELDS).sort({ createdAt: -1 }).skip((f.page - 1) * f.limit).limit(f.limit)
        .populate("institution", "name").lean(),
      User.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items: await withCounts(users), total, page: f.page, limit: f.limit } });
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
    const users = await User.find(await buildFilter(f)).select(FIELDS).sort({ createdAt: -1 }).limit(5000)
      .populate("institution", "name").lean();
    const rows = await withCounts(users);
    const head = ["Name", "Email", "Phone", "WhatsApp", "Class", "Gender", "Institution", "Division", "District", "CR/DR code", "Club code", "Registrations", "Confirmed", "Pending", "Signed up (UTC)"];
    const lines = rows.map((u) => {
      const inst = u.institution as unknown as { name?: string } | null;
      return [u.name, u.email, u.phone, u.whatsapp, u.studentClass, u.gender, inst?.name, u.division, u.district,
        u.referredBy?.crdr, u.referredBy?.club, u.registrations.total, u.registrations.confirmed, u.registrations.pending,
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
