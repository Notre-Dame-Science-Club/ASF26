import { Schema, model, type InferSchemaType } from "mongoose";

const submissionSchema = new Schema(
  {
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: "Registration",
      required: true,
    },

    roundType: {
      type: String,
      required: true,
      trim: true,
    },

    roundKey: { type: String, required: true, trim: true, default: "main" },
    links: [{ _id: false, label: String, url: String }],

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    submissionURL: {
      type: String,
      required: true,
      trim: true,
    },

    submissionStatus: {
      type: String,
      required: true,
      enum: ["pending", "under_review", "accepted", "rejected"],
      default: "pending",
    },

    submittedAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

submissionSchema.index({ registrationId: 1, roundKey: 1 }, { unique: true });


// Infer TypeScript type from schema
export type SubmissionDocument = InferSchemaType<typeof submissionSchema>;

// Create and export the Submission model
const Submission = model<SubmissionDocument>(
  "Submission",
  submissionSchema,
  "submissions"
);
export default Submission;
