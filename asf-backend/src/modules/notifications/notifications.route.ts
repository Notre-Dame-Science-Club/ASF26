import { Router } from "express";
import notificationsController from "./notifications.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";

const notificationRouter = Router();

notificationRouter.get("/", verifyToken, notificationsController.getNotifications);
notificationRouter.patch(
  "/read-all",
  verifyToken,
  notificationsController.markAllNotificationsRead
);
notificationRouter.patch(
  "/:id/read",
  verifyToken,
  notificationsController.markNotificationRead
);

export default notificationRouter;
