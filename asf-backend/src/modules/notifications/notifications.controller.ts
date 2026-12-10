import type { Request, Response } from "express";
import notificationsService from "./notifications.service.js";
import { sendError } from "../../utils/sendError.js";

export const getNotifications = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const notifications = await notificationsService.getNotificationsFromDB(
      res.locals.email
    );

    res.status(200).send({
      success: true,
      message: "Notifications fetched successfully",
      data: notifications,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch notifications");
  }
};

export const markAllNotificationsRead = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const result = await notificationsService.markAllNotificationsReadIntoDB(
      res.locals.email
    );

    res.status(200).send({
      success: true,
      message: "Notifications marked as read",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to mark notifications as read");
  }
};

export const markNotificationRead = async (
  req: Request<{ id: string }>,
  res: Response
): Promise<void> => {
  try {
    const notification = await notificationsService.markNotificationReadIntoDB(
      res.locals.email,
      req.params.id as string
    );

    res.status(200).send({
      success: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to mark notification as read");
  }
};

const notificationsController = {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
};

export default notificationsController;
