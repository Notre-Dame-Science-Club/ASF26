import { limitPerAccount, tag } from "../../utils/rateLimit.js";
import { requireTurnstile } from "../../utils/turnstile.js";
import { Router } from "express";
import { z } from "zod";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { validate } from "../../middlewares/validate.js";
import AppError from "../../utils/appError.js";
import { loadPortalState } from "../settings/settings.service.js";
import { resolveAdminAccess } from "../admin/adminAccess.js";
import { PURPOSES, maxBytesFor, signTicket, type Purpose } from "../../utils/uploadRules.js";

const schema = z.strictObject({
  purpose: z.enum(Object.keys(PURPOSES) as [Purpose, ...Purpose[]]),
  mime: z.string().max(50),
  size: z.number().int().positive(),
});
const router = Router();
const turnstileUpload = requireTurnstile("upload");
const turnstileUnlessAdminContent = tag(async (req, res, next) => {
  if (req.body?.purpose === "admin_content") return next();
  return turnstileUpload(req, res, next);
}, "requireTurnstile");

// Only trusted editors uploading site content are exempt. All other purposes
// keep the existing per-account counter, including when used by an admin.
const limitUserUploads = limitPerAccount("upload", 20, 60);
const uploadPolicy = tag(async (req, res, next) => {
  if (req.body?.purpose !== "admin_content") return limitUserUploads(req, res, next);

  const { email, emailVerified } = res.locals;
  const role = email && emailVerified === true ? (await resolveAdminAccess(email))?.role : null;
  if (role !== "super" && role !== "editor") throw new AppError("Admin access required", 403, "FORBIDDEN");
  next();
}, "limitPerAccount");

router.post("/ticket", verifyToken, uploadPolicy, turnstileUnlessAdminContent, validate(schema), async (req, res) => {
  const { purpose, mime, size } = req.body as z.infer<typeof schema>;
  const { uid } = res.locals;
  const secret = process.env.ASF_UPLOAD_SECRET;
  const endpoint = process.env.ASF_UPLOAD_ENDPOINT_URL;
  if (!secret || !endpoint) throw new AppError("Uploads are not set up yet", 503, "UPLOADS_UNAVAILABLE");

  const maxBytes = maxBytesFor(purpose, mime);
  if (!maxBytes || size > maxBytes) throw new AppError("This file type or size is not allowed", 400, "VALIDATION_FAILED");

  if (purpose === "crdr_photo" || purpose === "club_logo") {
    const state = await loadPortalState(purpose === "crdr_photo" ? "crdr" : "club");
    if (state !== "open") throw new AppError("Applications are not open", 403, state === "closed" ? "PORTAL_CLOSED" : "PORTAL_NOT_OPEN");
  }

  const exp = Math.floor(Date.now() / 1000) + 600;
  res.json({ success: true, data: { endpoint, ticket: signTicket({ uid, purpose, mimes: [mime], maxBytes, exp }, secret) } });
});

export default router;
