// Step 12c (admin side): who submitted, who has not, review status.
import type { Request, Response, NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import Registration from "../../models/registration.model.js";
import Submission from "../../models/submission.model.js";
import SubSegment from "../../models/subSegment.model.js";
import { audit } from "../../utils/audit.js";

export const submissionStatusSchema = z.strictObject({
  status: z.enum(["pending", "under_review", "accepted", "rejected"]),
});

export const events = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await SubSegment.find({ deletedAt: null, $or: [{ mode: "online" }, { "rounds.requiresSubmission": true }] })
      .select("name segmentName").sort({ segmentName: 1, name: 1 }).lean();
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const event = String(req.query.event ?? "");
    if (!isValidObjectId(event)) {
      res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Choose an event" });
      return;
    }
    const regs = await Registration.find({ subSegment: event, registrationStatus: { $ne: "rejected" } })
      .select("name email teamName registrationStatus").lean();
    const subs = await Submission.find({ registrationId: { $in: regs.map((r) => r._id) } }).lean();
    const data = regs.map((r) => ({ ...r, submissions: subs.filter((s) => String(s.registrationId) === String(r._id)) }));
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const setStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const { status } = req.body as z.infer<typeof submissionStatusSchema>;
    const before = isValidObjectId(id)
      ? await Submission.findByIdAndUpdate(id, { $set: { submissionStatus: status } }).lean()
      : null;
    if (!before) {
      res.status(404).json({ success: false, message: "Submission not found" });
      return;
    }
    await audit(res.locals.email, "submission.status", "submission", id, { status: before.submissionStatus }, { status });
    res.json({ success: true });
  } catch (error) { next(error); }
};
