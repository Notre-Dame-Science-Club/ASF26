import { Schema, type InferSchemaType, model } from "mongoose";

export const studentClasses: string[] = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "Other",
];

export const genders: string[] = ["Male", "Female", "Other"];

export const bloodGroups: string[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

// Step 14A: a separate schema because the pass has a field called "type".
const passSchema = new Schema(
  {
    type: { type: String, enum: ["limited", "full"], default: "limited" },
    source: { type: String, enum: ["payment", "event", "admin", null], default: null },
    grantedAt: { type: Date, default: null },
    rank: { type: Number, default: null },
    reason: { type: String, trim: true, default: "" },
    adminGrant: {
      active: { type: Boolean, default: false },
      by: { type: String, trim: true, default: "" },
      at: { type: Date, default: null },
      reason: { type: String, trim: true, default: "" },
    },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    studentClass: {
      type: String,
      required: true,
      enum: studentClasses,
    },

    gender: {
      type: String,
      required: true,
      enum: genders,
    },

    // Step 13: a pre-registered account (made from an approved club batch) has no blood group or address
    // until the student signs in and completes the profile, so these two are required only otherwise.
    bloodGroup: {
      type: String,
      required: function (this: { preRegistered?: boolean }) { return !this.preRegistered; },
      enum: { values: bloodGroups, message: "Invalid blood group" },
    },

    address: {
      type: String,
      required: function (this: { preRegistered?: boolean }) { return !this.preRegistered; },
      trim: true,
    },

    role: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner", "admin", "user"],
      default: "user",
      trim: true,
    },

    institution: {
      type: Schema.Types.ObjectId,
      ref: "Institution",
      required: true,
    },

    profilePicture: {
      type: String,
      trim: true,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    applicabilityTags: {
      type: [String],
      default: [],
    },

    // Step 10: where the student lives or studies (Appendix C), plus optional contacts.
    // Not required in the schema so profiles made before Step 10 keep working; the API requires
    // division and district for NEW profiles and asks older users to complete them.
    division: { type: String, trim: true },
    district: { type: String, trim: true },
    whatsapp: { type: String, trim: true },
    facebookUrl: { type: String, trim: true },

    // Step 13: true for an account created from a club batch until the student claims it (signs in with the
    // same Google email) AND completes the missing profile fields. firebaseUid of an unclaimed account is the
    // placeholder `preregistered:<email>` (never a real Firebase uid), so the unique index needs no change.
    preRegistered: { type: Boolean, default: false },
    preRegisteredBy: { type: String, trim: true, uppercase: true }, // the club promo code that created it

    // Step 9a: the two promo code fields (plan 7.1). A code of kind crdr and a code of kind club.
    // Changeable until the first registration is made (the server checks that, not the client).
    referredBy: {
      crdr: { type: String, trim: true, uppercase: true, default: null },
      club: { type: String, trim: true, uppercase: true, default: null },
    },

    // Step 14A (plan v5 U8): public participant code ASF26-00001. Given when the profile is made (or on the first
    // read / by the backfill script for older profiles). Never changes.
    participantCode: { type: String, trim: true, uppercase: true },

    // Step 14A (plan v5 D16): the participation pass. type/source/grantedAt are WRITTEN ONLY by recomputePass(email).
    // adminGrant is the admin's own decision (grant with a reason); recomputePass reads it as one of the reasons.
    // rank is the Full Pass payment order (T-shirt offer, set by Step 14B when a payment becomes paid).
    pass: { type: passSchema, default: () => ({}) },

    // Telegram bot linking (2026-12-24). telegramId is set only by the
    // one-time-token deep-link flow while signed in (never by a typed
    // email). Unique sparse index below: one website account per Telegram.
    telegramId: { type: String, trim: true },
    telegramUsername: { type: String, trim: true },
    telegramLinkedAt: { type: Date },
    // When the account email was verified through the bot code flow (the
    // Google sign-in email is already verified; this records the bot proof).
    emailVerifiedAt: { type: Date },
    // One-time link token, stored hashed (SHA-256 hex) with a short expiry.
    telegramLinkTokenHash: { type: String, trim: true },
    telegramLinkTokenExpiresAt: { type: Date },
    // Bot email-code state for a linked account verifying its own email.
    pendingEmail: { type: String, lowercase: true, trim: true },
    emailCodeHash: { type: String, trim: true },
    emailCodeExpiresAt: { type: Date },
    emailCodeAttempts: { type: Number, default: 0 },
    emailCodeSentAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ "referredBy.crdr": 1 }, { sparse: true });
userSchema.index({ "referredBy.club": 1 }, { sparse: true });
userSchema.index({ participantCode: 1 }, { unique: true, sparse: true });
userSchema.index({ telegramId: 1 }, { unique: true, sparse: true });
userSchema.index({ telegramLinkTokenHash: 1 }, { unique: true, sparse: true });
userSchema.index({ "pass.type": 1, "pass.source": 1 });
// Step 15: first_n offer count and the Passes list.
userSchema.index({ "pass.type": 1, "pass.rank": 1 });

export type UserDocument = InferSchemaType<typeof userSchema>;

const User = model<UserDocument>(
  "User",
  userSchema,
  "users"
);


export default User;
