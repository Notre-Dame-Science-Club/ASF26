
import { Router } from "express";

import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";
import EmailLogsController from "./emailLogs.controller.js";

const EmailLogsRouter = Router();

// All email log routes require authentication
EmailLogsRouter.use(verifyToken);

// Admin routes
EmailLogsRouter.get(
  "/",
  verifyAdmin,
  EmailLogsController.getAllEmailLogs
);

EmailLogsRouter.get(
  "/:emailLogId",
  verifyAdmin,
  EmailLogsController.getEmailLog
);

export default EmailLogsRouter;
