
import { Router } from "express";

// import { verifyToken } from "../../middlewares/auth.middleware.js";
import referralCodeController from "./referralCode.controller.js";
import {verifyToken} from "../../middlewares/verifyToken.js"
import {verifyAdmin} from "../../middlewares/verifyAdmin.js"
import { limitPerIp } from "../../utils/rateLimit.js";
import AppError from "../../utils/appError.js";

const referralCodesRouter = Router();

// Public route: validate a referral code
referralCodesRouter.get("/validate/:code", limitPerIp("promo-validate", 30, 10), referralCodeController.validateReferralCode);

// All routes below this point require authentication
referralCodesRouter.use(verifyToken);

// Retired in Step 9: codes are created only when an admin approves an application (Step 8).
referralCodesRouter.post("/", () => {
  throw new AppError("Promo codes are created when an application is approved.", 410, "GONE");
});

// Authenticated user: get their own referral codes
referralCodesRouter.get("/me", referralCodeController.getMyReferralCodes);

// Admin: get all referral codes
referralCodesRouter.get("/",verifyAdmin, referralCodeController.getAllReferralCodes);

// Admin: activate or deactivate a referral code
referralCodesRouter.patch(
  "/:referralCodeId/status",
  verifyAdmin,
  referralCodeController.updateReferralCodeStatus
);

export default referralCodesRouter;
