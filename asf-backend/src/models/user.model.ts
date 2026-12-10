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
  },
  {
    timestamps: true,
  }
);

userSchema.index({ "referredBy.crdr": 1 }, { sparse: true });
userSchema.index({ "referredBy.club": 1 }, { sparse: true });

export type UserDocument = InferSchemaType<typeof userSchema>;

const User = model<UserDocument>(
  "User",
  userSchema,
  "users"
);


export default User;
