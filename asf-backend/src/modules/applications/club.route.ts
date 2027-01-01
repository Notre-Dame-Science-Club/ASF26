import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { validate } from "../../middlewares/validate.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { requireTurnstile } from "../../utils/turnstile.js";
import { clubApplicationSchema, type ClubApplicationInput } from "./club.validation.js";
import { createClubApplication, getMyClubApplication } from "./club.service.js";

const clubRouter = Router();

// POST /api/applications/club: portal must be open (server clock), 5 tries per account per hour.
clubRouter.post(
  "/",
  verifyToken,
  requirePortalOpen("club"),
  limitPerAccount("club-apply", 5, 60),
  requireTurnstile("club-apply"),
  validate(clubApplicationSchema),
  async (req, res) => {
    const data = await createClubApplication(req.body as ClubApplicationInput, {
      email: res.locals.email,
      firebaseUid: res.locals.uid,
    });
    res.status(201).json({ success: true, message: "Application submitted successfully", data });
  }
);

// GET /api/applications/club/mine works in every portal state (people who applied can always see their status).
clubRouter.get("/mine", verifyToken, async (_req, res) => {
  const data = await getMyClubApplication({ email: res.locals.email, firebaseUid: res.locals.uid });
  res.json({ success: true, data });
});

export default clubRouter;
