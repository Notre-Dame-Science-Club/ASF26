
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
    // legacy fields: queued mail stores templateKey + vars, never a rendered body
    message: { type: String },
    templateKey: { type: String },
    toName: { type: String, trim: true },
    cc: [{ type: String, lowercase: true, trim: true }],
    vars: { type: Schema.Types.Mixed },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    provider: { type: String },
    providerMessageId: { type: String },
    relatedType: { type: String },
    relatedId: { type: String },
    emailType: {
      type: String,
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

emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });
emailLogSchema.index({ emailStatus: 1, nextAttemptAt: 1 });

export type EmailLogDocument = InferSchemaType<typeof emailLogSchema>;

const EmailLog = model<EmailLogDocument>(
  "EmailLog",
  emailLogSchema,
  "email_logs"
);

export default EmailLog;
