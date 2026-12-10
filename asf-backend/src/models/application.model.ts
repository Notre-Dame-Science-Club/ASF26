import { Schema, model, type InferSchemaType } from "mongoose";

// Plan section 11 (applications). One collection for the CR/DR portal and the Club portal.
export const APPLICATION_STATUSES = ["pending", "shortlisted", "waitlisted", "approved", "rejected"] as const;

const historySchema = new Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES },
    by: { type: String },
    at: { type: Date, default: Date.now },
    reason: { type: String },
  },
  { _id: false }
);

const applicationSchema = new Schema(
  {
    firebaseUid: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },

    // Which portal the application belongs to, and its type inside the portal.
    portal: { type: String, required: true, enum: ["crdr", "club"] },
    applicationType: { type: String, required: true, enum: ["cr", "dr", "club_partner"] },
    // Human readable and unique: CR-26-00001, DR-26-00001, CP-26-00001.
    applicationCode: { type: String, required: true, trim: true },

    applicationStatus: { type: String, required: true, enum: APPLICATION_STATUSES, default: "pending" },

    // Fields used by the review screens (Step 8) are top level so they can be filtered and indexed.
    division: { type: String, trim: true },
    district: { type: String, trim: true },
    institutionName: { type: String, trim: true },
    reachBand: { type: String, trim: true },
    photoUrl: { type: String, default: null }, // CR/DR. Becomes null after the post-festival cleanup.
    logoUrl: { type: String, default: null }, // Club (Step 7)
    clubName: { type: String, trim: true }, // Club (Step 7), for search and the review list
    clubEmail: { type: String, lowercase: true, trim: true }, // Club (Step 7), unique per portal

    // Rows made by scripts/seed-test-applications.ts. They never send email and can be removed with --clear.
    isTestData: { type: Boolean, default: false },

    // Everything the applicant typed, validated per type by zod before saving.
    profile: { type: Schema.Types.Mixed },
    // Which commitment boxes were ticked and when (all four are required for CR/DR).
    consents: { type: Schema.Types.Mixed },

    // Kept for old rows only. New code uses `profile`.
    formResponses: { type: Schema.Types.Mixed },

    review: {
      score: { type: Number, min: 1, max: 5 },
      notes: { type: String, default: "" },
      reason: { type: String, default: "" },
      reviewedBy: { type: String },
      reviewerEmail: { type: String },
      reviewedAt: { type: Date },
      history: { type: [historySchema], default: [] },
    },
    recognition: {
      certificateIssued: { type: Boolean, default: false },
      tshirt: { type: Boolean, default: false },
      shoutout: { type: Boolean, default: false },
      note: { type: String, default: "" },
      certificateNotifiedAt: { type: Date, default: null }, // Step 9d: the certificate_ready email is sent once
    },

    // Old flat review fields (defect 1: optional). Step 8 moves the review into `review`.
    reviewedBy: { type: String },
    reviewerEmail: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false }
);

// The real duplicate protection: one application per Google account (and per email) per portal.
const inPortal = { portal: { $exists: true } };
applicationSchema.index({ firebaseUid: 1, portal: 1 }, { unique: true, partialFilterExpression: inPortal });
applicationSchema.index({ email: 1, portal: 1 }, { unique: true, partialFilterExpression: inPortal });
applicationSchema.index({ applicationCode: 1 }, { unique: true });
// One club email per club application (Step 7).
applicationSchema.index(
  { clubEmail: 1 },
  { unique: true, partialFilterExpression: { portal: "club", clubEmail: { $type: "string" } } }
);
// Review screen filters (Step 8).
applicationSchema.index({ portal: 1, applicationStatus: 1, createdAt: -1 });
applicationSchema.index({ portal: 1, division: 1, district: 1 });
applicationSchema.index({ portal: 1, "profile.phone": 1 });
applicationSchema.index({ isTestData: 1 }, { partialFilterExpression: { isTestData: true } });

export type ApplicationDocument = InferSchemaType<typeof applicationSchema>;

const Application = model<ApplicationDocument>("Application", applicationSchema, "applications");

export default Application;
