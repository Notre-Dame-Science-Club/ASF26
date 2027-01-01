import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { validate } from "../../middlewares/validate.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { requireTurnstile } from "../../utils/turnstile.js";
import { crdrApplicationSchema, type CrdrApplicationInput } from "./crdr.validation.js";
import { createCrdrApplication, getMyCrdrApplication } from "./crdr.service.js";

const crdrRouter = Router();

// POST /api/applications/crdr: portal must be open (server clock), 5 tries per account per hour.
crdrRouter.post(
  "/",
  verifyToken,
  requirePortalOpen("crdr"),
  limitPerAccount("crdr-apply", 5, 60),
  requireTurnstile("crdr-apply"),
  validate(crdrApplicationSchema),
  async (req, res) => {
    const data = await createCrdrApplication(req.body as CrdrApplicationInput, {
      email: res.locals.email,
      firebaseUid: res.locals.uid,
    });
    res.status(201).json({ success: true, message: "Application submitted successfully", data });
  }
);

// GET /api/applications/crdr/mine works in every portal state (people who applied can always see their status).
crdrRouter.get("/mine", verifyToken, async (_req, res) => {
  const data = await getMyCrdrApplication({ email: res.locals.email, firebaseUid: res.locals.uid });
  res.json({ success: true, data });
});

export default crdrRouter;
