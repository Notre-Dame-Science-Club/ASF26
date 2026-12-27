import { Schema, model, type Types } from "mongoose";

/**
 * A Telegram-first account: someone who met the fest through the bot
 * (@annualfestbot) before ever signing in on the website.
 *
 * It is deliberately NOT a row in `users`: a website profile requires
 * phone/class/institution/etc. that Telegram does not provide, and a
 * Telegram identity must never auto-merge into a Google account.
 * The bot collects no email; identity fields are fetched automatically
 * the moment the user starts the bot. `email`/`pendingEmail`/code fields
 * are legacy from the removed email-verification flow and are no longer
 * written.
 *
 * When the person later links Telegram to a website account (one-time
 * token deep link), `linkedUserId` points at that `users` row and the
 * website account becomes the source of truth for lookup.
 */
export interface TelegramAccountDocument {
  telegramId: string;
  telegramUsername?: string;
  firstName?: string;
  lastName?: string;
  languageCode?: string;
  isPremium?: boolean;
  lastSeenAt?: Date;
  email?: string;
  emailVerifiedAt?: Date;
  pendingEmail?: string;
  emailCodeHash?: string;
  emailCodeExpiresAt?: Date;
  emailCodeAttempts: number;
  emailCodeSentAt?: Date;
  linkedUserId?: Types.ObjectId;
  phone?: string;
  callPhone?: string;
  /** Calling/login number updates spent after registration (max 1). */
  callPhoneUpdates: number;
  /** Temporary name given in the bot registration. */
  regName?: string;
  /** Signup category chosen in the bot after the human check. */
  regCategory?: "participant" | "crdr" | "club";
  /** Backend-issued registration ID, e.g. ASF26-00001. Never bot-made. */
  regId?: string;
  /** Registration cancellations spent (max 1 per Telegram account). */
  cancelCount: number;
  /** Set while the registration is cancelled; Reg ID stays reserved. */
  cancelledAt?: Date;
  loginOtpHash?: string;
  loginOtpExpiresAt?: Date;
  loginOtpAttempts: number;
  loginOtpSentAt?: Date;
  loginOtpWindowStart?: Date;
  loginOtpWindowCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const telegramAccountSchema = new Schema<TelegramAccountDocument>(
  {
    telegramId: { type: String, required: true, unique: true, trim: true },
    telegramUsername: { type: String, trim: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    languageCode: { type: String, trim: true },
    isPremium: { type: Boolean },
    lastSeenAt: { type: Date },
    // Verified email only. Unique sparse: one verified owner per address,
    // any number of accounts without one.
    email: { type: String, lowercase: true, trim: true },
    emailVerifiedAt: { type: Date },
    pendingEmail: { type: String, lowercase: true, trim: true },
    emailCodeHash: { type: String, trim: true },
    emailCodeExpiresAt: { type: Date },
    emailCodeAttempts: { type: Number, default: 0 },
    emailCodeSentAt: { type: Date },
    linkedUserId: { type: Schema.Types.ObjectId, ref: "User" },
    // Phone shared via the bot contact button; the site login OTP key.
    phone: { type: String, trim: true },
    // Number the user is willing to be called on (may differ from the
    // Telegram login number above). Typed in the bot via /callnumber.
    callPhone: { type: String, trim: true },
    // Rules: after registration the calling/login number may be
    // updated only once; the registration number does not count.
    callPhoneUpdates: { type: Number, default: 0 },
    regName: { type: String, trim: true },
    regCategory: { type: String, enum: ["participant", "crdr", "club"] },
    regId: { type: String, trim: true, uppercase: true },
    // Rules: registration may be cancelled only once per Telegram
    // account; re-registration afterwards keeps the same Reg ID and
    // cannot be cancelled again. callPhoneUpdates is not reset.
    cancelCount: { type: Number, default: 0 },
    cancelledAt: { type: Date },
    loginOtpHash: { type: String, trim: true },
    loginOtpExpiresAt: { type: Date },
    loginOtpAttempts: { type: Number, default: 0 },
    loginOtpSentAt: { type: Date },
    loginOtpWindowStart: { type: Date },
    loginOtpWindowCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

telegramAccountSchema.index({ email: 1 }, { unique: true, sparse: true });
telegramAccountSchema.index({ linkedUserId: 1 }, { sparse: true });
telegramAccountSchema.index({ phone: 1 }, { unique: true, sparse: true });
telegramAccountSchema.index({ callPhone: 1 }, { sparse: true });
telegramAccountSchema.index({ regId: 1 }, { unique: true, sparse: true });

const TelegramAccount = model<TelegramAccountDocument>(
  "TelegramAccount",
  telegramAccountSchema,
  "telegram_accounts",
);

export default TelegramAccount;
