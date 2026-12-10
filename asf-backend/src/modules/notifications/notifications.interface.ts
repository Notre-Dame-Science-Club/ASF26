import type { Types } from "mongoose";

export interface NotificationPayload {
  title: string;
  message: string;
  type: string;
  relatedId?: Types.ObjectId;
  relatedCollection?: string;
}
