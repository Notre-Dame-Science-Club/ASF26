
import { Router } from "express";
import {verifyToken} from "../../middlewares/verifyToken.js";
import {verifyAdmin} from "../../middlewares/verifyAdmin.js";

import ApplicationsController from "./applications.controller.js";

const ApplicationsRoute = Router();

// All application routes require authentication
ApplicationsRoute.use(verifyToken);

// User routes
ApplicationsRoute.post("/", ApplicationsController.createApplication);
ApplicationsRoute.get("/me", ApplicationsController.getMyApplications);

// Admin routes
ApplicationsRoute.get(
  "/",
  verifyAdmin,
  ApplicationsController.getAllApplications
);

ApplicationsRoute.patch(
  "/:applicationId/status",
  verifyAdmin,
  ApplicationsController.updateApplicationStatus
);

export default ApplicationsRoute;
