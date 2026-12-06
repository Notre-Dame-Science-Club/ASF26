
import { Router } from "express";

// import { verifyToken } from "../../middlewares/auth.middleware.js";
import referralCodeController from "./referralCode.controller.js";
import {verifyToken} from "../../middlewares/verifyToken.js"
import {verifyAdmin} from "../../middlewares/verifyAdmin.js"

const referralCodesRouter = Router();

// Public route: validate a referral code
referralCodesRouter.get("/validate/:code", referralCodeController.validateReferralCode);

// All routes below this point require authentication
referralCodesRouter.use(verifyToken);

// Admin: create a referral code
referralCodesRouter.post("/",verifyAdmin, referralCodeController.createReferralCode);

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
