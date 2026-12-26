import { Router } from "express";
import usersController from "./users.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";
import { mintTelegramLinkToken } from "../telegram/telegram.route.js";

const userRouter = Router();

// New sign-ups (profile creation) need the participant portal to be open.
userRouter.post("/", verifyToken, limitPerAccount("profile-create", 10, 60), requirePortalOpen("participant"), usersController.createUser);
userRouter.get("/me", verifyToken, usersController.getMe);
// Telegram linking: mint a one-time deep link for @annualfestbot (15 min).
userRouter.post("/me/telegram/link-token", verifyToken, limitPerAccount("telegram-link-token", 10, 60), mintTelegramLinkToken);
// Step 10: complete or edit division, district, WhatsApp, Facebook, phone (not portal-gated).
userRouter.patch("/me/profile", verifyToken, limitPerAccount("profile-edit", 40, 60), usersController.updateMyProfile);
userRouter.patch("/me/promo-codes", verifyToken, limitPerAccount("promo-edit", 40, 60), usersController.updatePromoCodes);
userRouter.get("/teammate", verifyToken, limitPerAccount("teammate", 60, 10), usersController.getTeammate);

export default userRouter;
