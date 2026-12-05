
import { Router } from "express";

// import { verifyToken } from "../../middlewares/auth.middleware.js";
import referralCodeController from "./referralCode.controller.js";
import {verifyToken} from "../../middlewares/verifyToken.js"
import {verifyAdmin} from "../../middlewares/verifyAdmin.js"

const router = Router();

// Public route: validate a referral code
router.get("/validate/:code", referralCodeController.validateReferralCode);

// All routes below this point require authentication
router.use(verifyToken);

// Admin: create a referral code
router.post("/",verifyAdmin, referralCodeController.createReferralCode);

// Authenticated user: get their own referral codes
router.get("/me", referralCodeController.getMyReferralCodes);

// Admin: get all referral codes
router.get("/",verifyAdmin, referralCodeController.getAllReferralCodes);

// Admin: activate or deactivate a referral code
router.patch(
  "/:referralCodeId/status",
  verifyAdmin,
  referralCodeController.updateReferralCodeStatus
);

export default router;
