
import { Schema, model, type InferSchemaType } from "mongoose";

const referralCodeSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      trim: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    referralType: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type ReferralCodeDocument = InferSchemaType<
  typeof referralCodeSchema
>;

const ReferralCode = model<ReferralCodeDocument>(
  "ReferralCode",
  referralCodeSchema,
  "referral_codes"
);

export default ReferralCode;
