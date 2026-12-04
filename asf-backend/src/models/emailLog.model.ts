
import { Schema, model, type InferSchemaType } from "mongoose";

const emailLogSchema = new Schema(
  {
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    emailType: {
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
    emailStatus: {
      type: String,
      required: true,
      enum: ["pending", "sent", "failed"],
      default: "pending",
    },
    errorMessage: {
      type: String,
      trim: true,
    },
    sentAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type EmailLogDocument = InferSchemaType<typeof emailLogSchema>;

const EmailLog = model<EmailLogDocument>(
  "EmailLog",
  emailLogSchema,
  "email_logs"
);

export default EmailLog;
