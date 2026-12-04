import { Schema, model, type InferSchemaType } from "mongoose";

const referralRecordSchema = new Schema(
  {
    referralCodeId: {
      type: Schema.Types.ObjectId,
      ref: "ReferralCode",
      required: true,
    },
    participantEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    promoterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type ReferralRecordDocument = InferSchemaType<
  typeof referralRecordSchema
>;

const ReferralRecord = model<ReferralRecordDocument>(
  "ReferralRecord",
  referralRecordSchema,
  "referral_records"
);

export default ReferralRecord;
