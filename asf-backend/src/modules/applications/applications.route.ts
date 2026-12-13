import { Router } from "express";
import crdrRouter from "./crdr.route.js";
import clubRouter from "./club.route.js";

// Step 15: the retired generic routes (POST/GET /, GET /me, PATCH /:id/status) are gone. Applicants use /crdr and /club,
// admins use /api/admin/applications.
const ApplicationsRoute = Router();

// CR & DR portal (own authentication, portal gate and rate limit inside).
ApplicationsRoute.use("/crdr", crdrRouter);
// Club Partner portal (own authentication, portal gate and rate limit inside).
ApplicationsRoute.use("/club", clubRouter);

export default ApplicationsRoute;
