// Step 12d: who goes to the Final (Hunt the Hidden, Project Expo).
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import notificationsService from "../notifications/notifications.service.js";
import { enqueueEmail } from "../../mail/queue.js";
import { audit } from "../../utils/audit.js";

export const roundSchema = z.strictObject({
  ids: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(100),
  result: z.enum(["selected", "not_selected"]),
});

const roundEvents = () =>
  SubSegment.find({ deletedAt: null, $or: [{ "rounds.0": { $exists: true } }, { slug: "hunt-the-hidden" }, { segmentName: /project expo/i }] })
    .select("name").lean();

export const events = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await roundEvents() });
  } catch (error) { next(error); }
};

export const setResult = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ids, result } = req.body as z.infer<typeof roundSchema>;
    const names = new Map((await roundEvents()).map((e) => [String(e._id), e.name]));
    let updated = 0;
    for (const id of new Set(ids)) {
      // Matches only when the result changes, so a repeat sends nothing.
      const reg = await Registration.findOneAndUpdate(
        { _id: id, registrationStatus: "confirmed", subSegment: { $in: [...names.keys()] }, "roundStatus.final": { $ne: result } },
        { $set: { "roundStatus.final": result } }
      ).lean();
      if (!reg) continue;
      updated++;
      const eventName = names.get(String(reg.subSegment)) ?? "your event";
      const emails = [reg.email, ...reg.teamMembers.map((m) => m.email)];
      try {
        await notificationsService.createNotificationsIntoDB(emails, {
          title: result === "selected" ? "Selected for the Final" : "Round result",
          message: result === "selected" ? `Your team goes to the Final of ${eventName}.` : `Your team was not selected for the Final of ${eventName}.`,
          type: "registration",
          relatedId: reg._id,
          relatedCollection: "registrations",
        });
        const people = [{ email: reg.email, name: reg.name }, ...reg.teamMembers.map((m) => ({ email: m.email, name: m.name }))];
        for (const person of people) {
          await enqueueEmail({ templateKey: `round_${result}`, to: person.email, ...(person.name ? { toName: person.name } : {}), vars: { name: person.name?.trim() || "participant", eventName }, relatedType: "registration", relatedId: id, immediate: false });
        }
      } catch {
        console.error("Could not notify a team about a round result");
      }
    }
    await audit(res.locals.email, `rounds.${result}`, "registration", "bulk", null, { ids, updated });
    res.json({ success: true, data: { updated, skipped: new Set(ids).size - updated } });
  } catch (error) { next(error); }
};
