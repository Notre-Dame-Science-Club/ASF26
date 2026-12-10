import { Schema, model, type InferSchemaType } from "mongoose";

// One record per (promo code, participant). Written only by recomputeCredit(email) (Step 9b).
//   status "counted": the participant has at least one confirmed registration, so the promoter gets one credit.
//   status "void":    no credit. voidedBy is empty when the system voided it (no confirmed registration any more),
//                     or the admin's email when an admin voided it (recompute never restores that one).
const referralRecordSchema = new Schema(
  {
    referralCodeId: { type: Schema.Types.ObjectId, ref: "ReferralCode", required: true },
    participantEmail: { type: String, required: true, lowercase: true, trim: true },
    promoterEmail: { type: String, required: true, lowercase: true, trim: true },
    kind: { type: String, enum: ["crdr", "club"] },
    status: { type: String, enum: ["counted", "void"], default: "counted" },
    voidReason: { type: String, default: "", trim: true },
    voidedBy: { type: String, default: "", trim: true },
    voidedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

referralRecordSchema.index({ referralCodeId: 1, participantEmail: 1 }, { unique: true });
referralRecordSchema.index({ promoterEmail: 1, status: 1 });
referralRecordSchema.index({ participantEmail: 1 });

export type ReferralRecordDocument = InferSchemaType<typeof referralRecordSchema>;

const ReferralRecord = model<ReferralRecordDocument>("ReferralRecord", referralRecordSchema, "referral_records");

export default ReferralRecord;
