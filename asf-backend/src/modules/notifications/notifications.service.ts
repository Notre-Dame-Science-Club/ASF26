import { isValidObjectId } from "mongoose";
import Notification from "../../models/notification.model.js";
import AppError from "../../utils/appError.js";
import type { NotificationPayload } from "./notifications.interface.js";

const createNotificationsIntoDB = async (
  emails: string[],
  payload: NotificationPayload
) => {
  if (emails.length === 0) {
    return [];
  }

  const notifications = await Notification.insertMany(
    emails.map((userEmail) => ({ userEmail, ...payload }))
  );

  return notifications;
};

const getNotificationsFromDB = async (email: string) => {
  const notifications = await Notification.find({ userEmail: email })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return notifications;
};

const markAllNotificationsReadIntoDB = async (email: string) => {
  const result = await Notification.updateMany(
    { userEmail: email, isRead: false },
    { isRead: true }
  );

  return { modifiedCount: result.modifiedCount };
};

const markNotificationReadIntoDB = async (email: string, id: string) => {
  if (!isValidObjectId(id)) {
    throw new AppError("Notification not found", 404);
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: id, userEmail: email },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  return notification;
};

const notificationsService = {
  createNotificationsIntoDB,
  getNotificationsFromDB,
  markAllNotificationsReadIntoDB,
  markNotificationReadIntoDB,
};

export default notificationsService;
