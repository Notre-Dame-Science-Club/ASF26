import { Router } from "express";
import referralCodeController from "./referralCode.controller.js";
import { limitPerIp } from "../../utils/rateLimit.js";

// Step 15: only the public check is left. Codes are created when an admin approves an application; promoters read their
// codes in /api/promoters/me; admins use /api/admin/promoters. The old create, list and status routes are gone.
const referralCodesRouter = Router();
referralCodesRouter.get("/validate/:code", limitPerIp("promo-validate", 30, 10), referralCodeController.validateReferralCode);

export default referralCodesRouter;
