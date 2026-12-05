
export type EmailType =
  | "registration"
  | "payment"
  | "submission"
  | "application"
  | "announcement"
  | "system";

export type EmailStatus = "pending" | "sent" | "failed";

export interface CreateEmailLogInput {
  recipientEmail: string;
  subject: string;
  message: string;
  emailType: EmailType;
}

export interface UpdateEmailLogInput {
  emailStatus: EmailStatus;
  errorMessage?: string;
}
