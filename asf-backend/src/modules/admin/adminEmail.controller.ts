import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { waitUntil } from "@vercel/functions";
import { z } from "zod";
import EmailLog from "../../models/emailLog.model.js";
import EmailTemplate from "../../models/emailTemplate.model.js";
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
  return [...new Set([...`${t.subject} ${t.bodyText}`.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!))];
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

export const previewTemplate = async (req: Request, res: Response) => {
  const vars = Object.fromEntries(varsOf(keyOf(req)).map((v) => [v, `[${v}]`]));
  res.json({ success: true, data: render({ ...req.body, bodyHtml: toHtml(req.body.bodyText) }, vars) });
};

export const testTemplate = async (req: Request, res: Response) => {
  const key = keyOf(req);
  const me = String(res.locals.email);
  const recent = await EmailLog.countDocuments({ relatedType: "test", relatedId: me, createdAt: { $gt: new Date(Date.now() - 3600_000) } });
  if (recent >= 10) throw new AppError("Test limit reached. Try again in an hour.", 429, "RATE_LIMITED");
  if (!(await seed(key)).enabled) throw new AppError("Enable and save the template first", 409);
  const vars = Object.fromEntries(varsOf(key).map((v) => [v, `[${v}]`]));
  await enqueueEmail({ templateKey: key, to: me, vars, relatedType: "test", relatedId: me });
  res.json({ success: true });
};
