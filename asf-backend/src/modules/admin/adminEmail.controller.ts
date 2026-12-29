import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { waitUntil } from "@vercel/functions";
import { z } from "zod";
import EmailLog from "../../models/emailLog.model.js";
import EmailTemplate from "../../models/emailTemplate.model.js";
import User from "../../models/user.model.js";
import Application from "../../models/application.model.js";
import Registration from "../../models/registration.model.js";
import Payment from "../../models/payment.model.js";
import { promoCodeFor } from "../applications/promoCode.js";
import { enqueueEmail, processQueue } from "../../mail/queue.js";
import { DEFAULT_TEMPLATES, render, toHtml } from "../../mail/templates.js";
import { audit } from "../../utils/audit.js";
import AppError from "../../utils/appError.js";

const content = { subject: z.string().trim().min(1).max(200), bodyText: z.string().trim().min(1).max(5000) };
export const previewSchema = z.strictObject(content);
export const editSchema = z.strictObject({ ...content, enabled: z.boolean() });

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["pending", "sent", "failed"]).optional(),
  templateKey: z.string().max(60).optional(),
  recipient: z.string().trim().toLowerCase().max(120).optional(),
});

const varsOf = (key: string) => {
  const t = DEFAULT_TEMPLATES[key]!;
  return [...new Set([...`${t.subject} ${t.bodyText}`.matchAll(/\{\{\s*(\w+)\s*\}\}|\[(\w+)\]|\{(\w+)\}/g)].map((m) => (m[1] || m[2] || m[3])!))];
};
const keyOf = (req: Request) => {
  const key = String(req.params.key);
  if (!Object.hasOwn(DEFAULT_TEMPLATES, key)) throw new AppError("Unknown template", 404);
  return key;
};
const seed = (key: string) =>
  EmailTemplate.findOneAndUpdate({ key }, { $setOnInsert: DEFAULT_TEMPLATES[key]! }, { upsert: true, returnDocument: "after" }).lean().orFail();

export const listEmails = async (req: Request, res: Response) => {
  const q = querySchema.safeParse(req.query);
  if (!q.success) throw new AppError("Invalid filters", 400, "VALIDATION_FAILED");
  const { page, limit, status, templateKey, recipient } = q.data;
  const filter: Record<string, unknown> = {};
  if (status) filter.emailStatus = status;
  if (templateKey) filter.templateKey = templateKey;
  if (recipient) filter.recipientEmail = { $regex: recipient.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") };
  const [items, total] = await Promise.all([
    EmailLog.find(filter).select("-message").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    EmailLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items, page, limit, total } });
};

export const retry = async (req: Request, res: Response) => {
  const id = req.params.id ? String(req.params.id) : null;
  if (id && !isValidObjectId(id)) throw new AppError("Invalid email ID", 400);
  const result = await EmailLog.updateMany(
    { ...(id ? { _id: id } : {}), emailStatus: "failed", templateKey: { $exists: true } },
    { $set: { emailStatus: "pending", attempts: 0, nextAttemptAt: new Date() }, $unset: { errorMessage: 1 } }
  );
  await audit(res.locals.email, "email.retry", "email", id ?? "all-failed", null, { count: result.modifiedCount });
  waitUntil(processQueue(50).catch(() => console.error("Retry send failed")));
  res.json({ success: true, data: { count: result.modifiedCount } });
};

export const listTemplates = async (_req: Request, res: Response) => {
  const items = await Promise.all(Object.keys(DEFAULT_TEMPLATES).map(async (key) => ({ ...(await seed(key)), variables: varsOf(key) })));
  res.json({ success: true, data: { items } });
};

export const saveTemplate = async (req: Request, res: Response) => {
  const key = keyOf(req);
  const before = await seed(key);
  const set = { ...req.body, bodyHtml: toHtml(req.body.bodyText), updatedBy: res.locals.email };
  await EmailTemplate.updateOne({ key }, { $set: set });
  await audit(res.locals.email, "email_template.update", "email_template", key,
    { subject: before.subject, bodyText: before.bodyText, enabled: before.enabled }, req.body);
  res.json({ success: true });
};

// Real values for admin preview/test-send: the signed-in admin's own records
// first, latest real record otherwise. Never sample "[name]" placeholders.
const realVars = async (email: string): Promise<Record<string, string>> => {
  const me = email.toLowerCase();
  const [user, app, reg, pay] = await Promise.all([
    User.findOne({ email: me }).select("name institution").lean(),
    Application.findOne({ email: me }).sort({ createdAt: -1 }).lean()
      .then(async (a) => a ?? Application.findOne({ isTestData: { $ne: true } }).sort({ createdAt: -1 }).lean()),
    Registration.findOne({ email: me }).sort({ createdAt: -1 }).populate("subSegment", "name").lean()
      .then(async (r) => r ?? Registration.findOne({}).sort({ createdAt: -1 }).populate("subSegment", "name").lean()),
    Payment.findOne({ email: me }).sort({ createdAt: -1 }).lean()
      .then(async (x) => x ?? Payment.findOne({}).sort({ createdAt: -1 }).lean()),
  ]);
  const eventName = ((reg?.subSegment ?? {}) as { name?: string }).name ?? "";
  const promo = app ? (await promoCodeFor(app._id).catch(() => null))?.code ?? "" : "";
  const vars: Record<string, string> = {
    name: user?.name?.trim() || app?.name?.trim() || reg?.name?.trim() || me.split("@")[0] || "participant",
    dashboardUrl: `${(process.env.APP_URL || "https://asf26.ndscbd.net").replace(/\/+$/, "")}/dashboard`,
    applicationCode: app?.applicationCode ?? "",
    promoCode: promo,
    clubName: app?.clubName ?? "",
    eventName,
    eventNames: eventName,
    position: app?.applicationType === "club_partner" ? "Club Partner"
      : app?.applicationType === "dr" ? "Divisional Representative" : "Campus Representative",
    institution: app?.institutionName ?? "",
    item: eventName,
    amount: pay ? String(pay.amount) : "",
    trxId: pay?.transactionId ?? "",
    reason: reg?.rejectionReason ?? app?.review?.reason ?? "",
    title: "Announcement from Notre Dame Science Club",
    message: "Please visit the fest website for details.",
  };
  return Object.fromEntries(Object.entries(vars).filter(([, v]) => v.trim() !== ""));
};

export const previewTemplate = async (req: Request, res: Response) => {
  const vars = await realVars(String(res.locals.email));
  res.json({ success: true, data: render({ ...req.body, bodyHtml: toHtml(req.body.bodyText) }, vars, keyOf(req)) });
};

export const testTemplate = async (req: Request, res: Response) => {
  const key = keyOf(req);
  const me = String(res.locals.email);
  const recent = await EmailLog.countDocuments({ relatedType: "test", relatedId: me, createdAt: { $gt: new Date(Date.now() - 3600_000) } });
  if (recent >= 10) throw new AppError("Test limit reached. Try again in an hour.", 429, "RATE_LIMITED");
  if (!(await seed(key)).enabled) throw new AppError("Enable and save the template first", 409);
  const vars = await realVars(me);
  await enqueueEmail({ templateKey: key, to: me, vars, relatedType: "test", relatedId: me });
  res.json({ success: true });
};
