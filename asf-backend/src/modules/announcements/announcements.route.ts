import { Router } from "express";
import announcementsController from "./announcements.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";

// Step 15: the old POST is gone (admins create announcements in /api/admin/emails and the composer).
const announcementRouter = Router();
announcementRouter.get("/", verifyToken, announcementsController.getAnnouncements);

export default announcementRouter;
