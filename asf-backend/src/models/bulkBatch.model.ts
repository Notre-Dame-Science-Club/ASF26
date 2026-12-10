import { Schema, model, type InferSchemaType } from "mongoose";

/**
 * Step 13: one offline registration batch sent by an approved Club Partner.
 * Rows are stored with their check result. Only "valid" rows are ever processed; a failed row never blocks the others.
 * Text only (plan section 11): at most 500 rows, so one document stays far below the MongoDB limit.
 */
const rowSchema = new Schema(
  {
    rowNumber: { type: Number, required: true }, // line number in the club's CSV (first data row = 1)
    name: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    studentClass: { type: String, trim: true },
    gender: { type: String, trim: true },
    institutionId: { type: Schema.Types.ObjectId },
    institutionName: { type: String, trim: true },
    division: { type: String, trim: true },
    district: { type: String, trim: true },
    eventIds: { type: [Schema.Types.ObjectId], default: [] },
    eventNames: { type: [String], default: [] },
    check: { type: String, enum: ["valid", "error"], required: true },
    errors: { type: [String], default: [] },
    // Filled by the admin approval. unset = not processed yet.
    result: { type: String, enum: ["created", "failed"] },
    resultMessage: { type: String, trim: true },
    registrationsCreated: { type: Number, default: 0 },
  },
  { _id: false }
);

const bulkBatchSchema = new Schema(
  {
    applicationId: { type: Schema.Types.ObjectId, ref: "Application", required: true },
    clubName: { type: String, trim: true },
    clubEmail: { type: String, lowercase: true, trim: true }, // Google account that owns the club dashboard
    promoCode: { type: String, trim: true, uppercase: true, required: true },
    batchCode: { type: String, required: true, unique: true }, // BB-26-00001
    status: { type: String, enum: ["pending", "approving", "approved", "rejected"], default: "pending" },
    rows: { type: [rowSchema], default: [] },
    counts: {
      total: { type: Number, default: 0 },
      valid: { type: Number, default: 0 },
      invalid: { type: Number, default: 0 },
      created: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      registrations: { type: Number, default: 0 },
    },
    note: { type: String, trim: true, maxlength: 500 },
    rejectReason: { type: String, trim: true },
    reviewedBy: { type: String, trim: true },
    reviewedAt: { type: Date },
    // Lease: the approval runs in small steps (serverless time limit). Only one worker holds the lease.
    processingUntil: { type: Date },
  },
  { timestamps: true }
);

bulkBatchSchema.index({ status: 1, createdAt: -1 });
bulkBatchSchema.index({ applicationId: 1, createdAt: -1 });

export type BulkBatchDocument = InferSchemaType<typeof bulkBatchSchema>;

const BulkBatch = model<BulkBatchDocument>("BulkBatch", bulkBatchSchema, "bulk_batches");

export default BulkBatch;
