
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
    // Step 8: which portal issued the code. crdr = approved CR or DR, club = approved club partner.
    // Old rows have no kind; Step 9 relies on it for the two profile fields.
    kind: {
      type: String,
      enum: ["crdr", "club"],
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

// One code per promoter per portal (a Google account may be a CR and also a club representative).
// NOTE: an older unique index `userEmail_1` may exist in a live database; run
// `npm run fix:referral-indexes` once (see HANDOFF.md Step 8).
referralCodeSchema.index(
  { userEmail: 1, kind: 1 },
  { unique: true, partialFilterExpression: { kind: { $type: "string" } } }
);
referralCodeSchema.index({ applicationId: 1 });

export type ReferralCodeDocument = InferSchemaType<
  typeof referralCodeSchema
>;

const ReferralCode = model<ReferralCodeDocument>(
  "ReferralCode",
  referralCodeSchema,
  "referral_codes"
);

export default ReferralCode;
