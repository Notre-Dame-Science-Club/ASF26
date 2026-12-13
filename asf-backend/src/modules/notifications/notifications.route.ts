import { Router } from "express";
import notificationsController from "./notifications.controller.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { verifyToken } from "../../middlewares/verifyToken.js";

const notificationRouter = Router();

notificationRouter.get("/", verifyToken, notificationsController.getNotifications);
notificationRouter.patch(
  "/read-all",
  verifyToken,
  limitPerAccount("notif-read", 120, 10),
  notificationsController.markAllNotificationsRead
);
notificationRouter.patch(
  "/:id/read",
  verifyToken,
  limitPerAccount("notif-read", 120, 10),
  notificationsController.markNotificationRead
);

export default notificationRouter;
