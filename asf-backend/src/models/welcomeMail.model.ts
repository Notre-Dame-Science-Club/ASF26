import { Schema, model } from "mongoose";

// One row per account email. The unique index on email is what guarantees the welcome email is sent at most once.
export interface WelcomeMailDocument {
  email: string;
  firebaseUid: string;
  status: "queued" | "skipped";
  createdAt: Date;
  updatedAt: Date;
}

const welcomeMailSchema = new Schema<WelcomeMailDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    firebaseUid: { type: String, required: true, trim: true },
    // queued: the welcome email was handed to the mail queue. skipped: account already existed before this feature.
    status: { type: String, required: true, enum: ["queued", "skipped"] },
  },
  { timestamps: true, versionKey: false }
);

const WelcomeMail = model<WelcomeMailDocument>("WelcomeMail", welcomeMailSchema, "welcome_mails");

export default WelcomeMail;
