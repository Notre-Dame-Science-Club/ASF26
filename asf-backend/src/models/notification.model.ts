
import { Schema, model, type InferSchemaType } from "mongoose";

const notificationSchema = new Schema(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "registration",
        "payment",
        "submission",
        "application",
        "announcement",
        "system",
      ],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    relatedId: {
      type: Schema.Types.ObjectId,
    },
    relatedCollection: {
      type: String,
      enum: [
        "registrations",
        "payments",
        "submissions",
        "applications",
        "announcements",
      ],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type NotificationDocument = InferSchemaType<
  typeof notificationSchema
>;

// Step 15: the dashboard reads one person's newest messages.
notificationSchema.index({ userEmail: 1, createdAt: -1 });

const Notification = model<NotificationDocument>(
  "Notification",
  notificationSchema,
  "notifications"
);

export default Notification;
