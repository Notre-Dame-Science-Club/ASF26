
import mongoose from "mongoose";

import EmailLog from "../../models/emailLog.model.js";
import AppError from "../../utils/appError.js";

import type {
  CreateEmailLogInput,
  EmailType,
  EmailStatus,
  UpdateEmailLogInput,
} from "./emailLogs.interface.js";

const emailTypes: EmailType[] = [
  "registration",
  "payment",
  "submission",
  "application",
  "announcement",
  "system",
];

const emailStatuses: EmailStatus[] = [
  "pending",
  "sent",
  "failed",
];

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// Creates an email log before attempting to send an email
const createEmailLogIntoDB = async (
  emailLogData: CreateEmailLogInput
) => {
  const recipientEmail = toText(
    emailLogData?.recipientEmail
  ).toLowerCase();

  const subject = toText(emailLogData?.subject);
  const message = toText(emailLogData?.message);
  const emailType = toText(emailLogData?.emailType) as EmailType;

  const required = { 
    recipientEmail,
    subject,
    message,
    emailType,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(recipientEmail)) {
    throw new AppError("Invalid recipient email", 400);
  }

  if (!emailTypes.includes(emailType as EmailType)) {
    throw new AppError("Invalid email type", 400);
  }

  const emailLog = await EmailLog.create({
    recipientEmail,
    subject,
    message,
    emailType,
  });

  return emailLog;
};

// Updates an email log after the sending attempt
const updateEmailLogIntoDB = async (
  emailLogId: string,
  emailLogData: UpdateEmailLogInput
) => {
  if (!mongoose.isValidObjectId(emailLogId)) {
    throw new AppError("Invalid email log ID", 400);
  }

  const emailStatus = toText(emailLogData?.emailStatus) as EmailStatus;

  if (!emailStatuses.includes(emailStatus)) {
    throw new AppError("Invalid email status", 400);
  }

  const emailLog = await EmailLog.findById(emailLogId);

  if (!emailLog) {
    throw new AppError("Email log not found", 404);
  }

  if (emailLog.emailStatus !== "pending") {
    throw new AppError(
      "Only pending email logs can be updated",
      400
    );
  }

  if (emailStatus === "failed") {
    const errorMessage = toText(emailLogData?.errorMessage);

    if (!errorMessage) {
      throw new AppError(
        "Error message is required for failed emails",
        400
      );
    }

    emailLog.errorMessage = errorMessage;
  }

  if (emailStatus === "sent") {
    emailLog.errorMessage = undefined;
    emailLog.sentAt = new Date();
  }

  emailLog.emailStatus = emailStatus as EmailStatus;

  await emailLog.save();

  return emailLog;
};

// Gets all email logs (admin access is handled by middleware)
const getAllEmailLogsFromDB = async () => {
  const emailLogs = await EmailLog.find().sort({
    createdAt: -1,
  });

  return emailLogs;
};

// Gets a single email log by ID
const getEmailLogFromDB = async (emailLogId: string) => {
  if (!mongoose.isValidObjectId(emailLogId)) {
    throw new AppError("Invalid email log ID", 400);
  }

  const emailLog = await EmailLog.findById(emailLogId);

  if (!emailLog) {
    throw new AppError("Email log not found", 404);
  }

  return emailLog;
};

const EmailLogsService = {
  createEmailLogIntoDB,
  updateEmailLogIntoDB,
  getAllEmailLogsFromDB,
  getEmailLogFromDB,
};

export default EmailLogsService;
