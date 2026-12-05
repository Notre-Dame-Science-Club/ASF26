
import { Router } from "express";

import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";
import EmailLogsController from "./emailLogs.controller.js";

const EmailLogsRoute = Router();

// All email log routes require authentication
EmailLogsRoute.use(verifyToken);

// Admin routes
EmailLogsRoute.get(
  "/",
  verifyAdmin,
  EmailLogsController.getAllEmailLogs
);

EmailLogsRoute.get(
  "/:emailLogId",
  verifyAdmin,
  EmailLogsController.getEmailLog
);

export default EmailLogsRoute;
