// Step 12c: events with submissionKind "file" accept only a file on the club's storage.
import type { RequestHandler } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import Registration from "../models/registration.model.js";
import Submission from "../models/submission.model.js";
import SubSegment from "../models/subSegment.model.js";
import { isStorageUrl } from "../utils/uploadRules.js";

const linksSchema = z
  .array(z.strictObject({ label: z.string().trim().max(60), url: z.url({ protocol: /^https?$/ }).max(2000) }))
  .max(5);
const isDrive = (u: string) => /^https?:\/\/(drive|docs)\.google\.com\//i.test(u.trim());

export const checkSubmissionKind: RequestHandler = async (req, res, next) => {
  try {
    const url = req.body?.submissionURL;
    const links = linksSchema.optional().safeParse(req.body?.links);
    if (!links.success || (links.data?.length && links.data[0]?.url !== url)) {
      res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Check your links" });
      return;
    }
    if (url === undefined) return next();
    const { submissionId } = req.params;
    const registrationId = submissionId
      ? isValidObjectId(submissionId) && (await Submission.findById(submissionId).lean())?.registrationId
      : req.body?.registrationId;
    // Bad ids and ownership are left to the service, which already rejects them.
    if (!registrationId || !isValidObjectId(registrationId)) return next();
    const registration = await Registration.findById(registrationId).select("subSegment").lean();
    const event = registration && (await SubSegment.findById(registration.subSegment).select("submissionKind submissionLinks rounds").lean());
    if (event?.submissionKind === "file" && !isStorageUrl(String(url), "submission_file")) {
      res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Upload a file for this event" });
      return;
    }
    const roundKey = submissionId ? undefined : req.body?.roundKey;
    const rounds = ((event as { rounds?: { key: string; requiresSubmission?: boolean }[] } | null)?.rounds) ?? [];
    if (roundKey !== undefined && roundKey !== "main" && !rounds.some((r) => r.key === roundKey && r.requiresSubmission)) {
      res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "This event has no such submission round" });
      return;
    }
    // Drive is for video only. Labels come from the event, never from the client.
    const labels: string[] = (event as { submissionLinks?: string[] } | null)?.submissionLinks ?? [];
    const urls = links.data?.length ? links.data.map((l) => l.url) : [String(url)];
    if (labels.length > 1 && urls.some((u, i) => isDrive(u) && !/video/i.test(labels[i] ?? ""))) {
      res.status(400).json({ success: false, code: "VALIDATION_FAILED", message: "Google Drive links are accepted only for the video" });
      return;
    }
    next();
  } catch (error) { next(error); }
};
