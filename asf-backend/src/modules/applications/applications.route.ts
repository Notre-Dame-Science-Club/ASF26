
import { Router, type Request, type Response } from "express";

import crdrRouter from "./crdr.route.js";
import clubRouter from "./club.route.js";

const ApplicationsRoute = Router();

// Step 6: the old generic POST /api/applications bypassed validation and portal control. Retired (plan D9).
ApplicationsRoute.post("/", (_req, res) => {
  res.status(410).json({
    success: false,
    message: "This endpoint was retired. Use POST /api/applications/crdr or /api/applications/club.",
    code: "GONE",
  });
});

// CR & DR portal (own authentication and portal gate inside).
ApplicationsRoute.use("/crdr", crdrRouter);
// Club Partner portal (own authentication and portal gate inside).
ApplicationsRoute.use("/club", clubRouter);

// Step 8: the old admin list and status routes bypassed the review rules (idempotent code and email,
// audit, roles). Retired. The admin panel uses /api/admin/applications.
const retired = (_req: Request, res: Response) => {
  res.status(410).json({
    success: false,
    message: "This endpoint was retired. Admins use /api/admin/applications; applicants use /api/applications/crdr/mine or /club/mine.",
    code: "GONE",
  });
};
ApplicationsRoute.get("/", retired);
ApplicationsRoute.patch("/:applicationId/status", retired);
// GET /me returned the whole record, including the admin's private notes and score. The applicant's own
// view is GET /crdr/mine and GET /club/mine, which return only safe fields.
ApplicationsRoute.get("/me", retired);

export default ApplicationsRoute;
