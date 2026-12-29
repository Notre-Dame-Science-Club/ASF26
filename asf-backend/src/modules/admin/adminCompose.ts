// Step 12d: email composer and announcement edit / delete.
import type { Request, Response, NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import Announcement from "../../models/announcement.model.js";
import Application from "../../models/application.model.js";
import EmailLog from "../../models/emailLog.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import User from "../../models/user.model.js";
import { enqueueEmail } from "../../mail/queue.js";
import { audit } from "../../utils/audit.js";

const audience = z.strictObject({
  type: z.enum(["everyone", "event", "segment", "status", "promoters"]),
  value: z.string().trim().max(120).default(""),
});
const content = { title: z.string().trim().min(1).max(150), message: z.string().trim().min(1).max(5000) };
export const countSchema = z.strictObject({ audience });
export const testSchema = z.strictObject(content);
export const sendSchema = z.strictObject({ ...content, audience, expectedCount: z.number().int().min(1), campaignId: z.uuid() });
export const announcementSchema = z.strictObject({ title: content.title, content: content.message });

const recipients = async ({ type, value }: z.infer<typeof audience>): Promise<string[]> => {
  let emails: unknown[] = [];
  if (type === "everyone") emails = await User.distinct("email");
  else if (type === "promoters") {
    const apps = await Application.find({ applicationStatus: "approved" }).select("email clubEmail").lean();
    emails = apps.map((a) => a.clubEmail || a.email);
  } else if (value) {
    let filter: Record<string, unknown> = { registrationStatus: value };
    if (type !== "status") {
      const events = type === "event"
        ? (isValidObjectId(value) ? [value] : await SubSegment.find({ name: value }).distinct("_id"))
        : await SubSegment.find({ segmentName: value }).distinct("_id");
      filter = { subSegment: { $in: events }, registrationStatus: { $ne: "rejected" } };
    }
    const [leaders, members] = await Promise.all([Registration.distinct("email", filter), Registration.distinct("teamMembers.email", filter)]);
    emails = [...leaders, ...members];
  }
  return [...new Set(emails.filter(Boolean).map((e) => String(e).toLowerCase()))];
};

export const count = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: { count: (await recipients(req.body.audience)).length } });
  } catch (error) { next(error); }
};

export const test = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const me = await User.findOne({ email: res.locals.email }, { name: 1 }).lean();
    await enqueueEmail({ templateKey: "announcement", to: res.locals.email, vars: { ...req.body, name: me?.name?.trim() || "participant" } });
    res.json({ success: true });
  } catch (error) { next(error); }
};

export const send = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, message, audience: who, expectedCount, campaignId } = req.body as z.infer<typeof sendSchema>;
    const emails = await recipients(who);
    if (emails.length !== expectedCount) {
      res.status(409).json({ success: false, message: `The audience is now ${emails.length}. Count again before sending.` });
      return;
    }
    if (await EmailLog.exists({ relatedType: "campaign", relatedId: campaignId })) {
      res.status(409).json({ success: false, message: "This message was already queued." });
      return;
    }
    // Rows only: the sweeper sends them in batches.
    const [users, apps, leaders, members] = await Promise.all([
      User.find({ email: { $in: emails } }, { email: 1, name: 1 }).lean(),
      Application.find({ $or: [{ email: { $in: emails } }, { clubEmail: { $in: emails } }] }, { email: 1, clubEmail: 1, name: 1, clubName: 1 }).lean(),
      Registration.find({ email: { $in: emails } }, { email: 1, name: 1 }).lean(),
      Registration.find({ "teamMembers.email": { $in: emails } }, { teamMembers: 1 }).lean(),
    ]);
    const names = new Map<string, string>();
    for (const u of users) if (u.name?.trim()) names.set(u.email.toLowerCase(), u.name.trim());
    for (const a of apps) {
      if (a.name?.trim()) names.set(String(a.email).toLowerCase(), a.name.trim());
      if (a.clubName?.trim() && a.clubEmail) names.set(String(a.clubEmail).toLowerCase(), a.clubName.trim());
    }
    for (const r of leaders) if (r.name?.trim()) names.set(r.email.toLowerCase(), r.name.trim());
    for (const r of members) for (const m of r.teamMembers) if (m.name?.trim()) names.set(m.email.toLowerCase(), m.name.trim());
    await EmailLog.insertMany(emails.map((to) => ({
      templateKey: "announcement", recipientEmail: to, subject: title,
      vars: { title, message, name: names.get(to) || "participant" },
      relatedType: "campaign", relatedId: campaignId,
    })));
    await audit(res.locals.email, "email.compose", "email", campaignId, null, { title, audience: who, count: emails.length });
    res.json({ success: true, data: { queued: emails.length } });
  } catch (error) { next(error); }
};

// Edit when a body is given, delete otherwise.
export const changeAnnouncement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const remove = req.method === "DELETE";
    const before = !isValidObjectId(id) ? null
      : remove ? await Announcement.findByIdAndDelete(id).lean()
      : await Announcement.findByIdAndUpdate(id, { $set: req.body }).lean();
    if (!before) {
      res.status(404).json({ success: false, message: "Announcement not found" });
      return;
    }
    await audit(res.locals.email, remove ? "announcement.delete" : "announcement.edit", "announcement", id, before, remove ? null : req.body);
    res.json({ success: true });
  } catch (error) { next(error); }
};
