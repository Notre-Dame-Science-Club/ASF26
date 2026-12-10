import { Router } from "express";
import AppError from "../../utils/appError.js";

/**
 * Retired in Step 9. The old routes returned participant email addresses to promoters, which the plan forbids
 * (promoters see name, institution, class and date only). Replacements:
 *   promoter: GET /api/promoters/me/credits      admin: GET /api/admin/promoters/:applicationId/credits
 */
const referralRecordsRouter = Router();

referralRecordsRouter.use(() => {
  throw new AppError("This route was replaced by /api/promoters/me/credits.", 410, "GONE");
});

export default referralRecordsRouter;
