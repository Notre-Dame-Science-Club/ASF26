import { Router } from "express";
import announcementsController from "./announcements.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";

const announcementRouter = Router();

announcementRouter.get("/", verifyToken, announcementsController.getAnnouncements);
announcementRouter.post(
  "/",
  verifyToken,
  verifyAdmin,
  announcementsController.createAnnouncement
);

export default announcementRouter;
