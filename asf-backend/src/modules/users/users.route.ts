import { Router } from "express";
import usersController from "./users.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";

const userRouter = Router();

// New sign-ups (profile creation) need the participant portal to be open.
userRouter.post("/", verifyToken, requirePortalOpen("participant"), usersController.createUser);
userRouter.get("/me", verifyToken, usersController.getMe);
// Step 10: complete or edit division, district, WhatsApp, Facebook, phone (not portal-gated).
userRouter.patch("/me/profile", verifyToken, usersController.updateMyProfile);
userRouter.patch("/me/promo-codes", verifyToken, usersController.updatePromoCodes);
userRouter.get("/teammate", verifyToken, usersController.getTeammate);

export default userRouter;
