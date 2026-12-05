
import { Schema, model, type InferSchemaType } from "mongoose";

const applicationSchema = new Schema(
  {
    firebaseUid: {
  type: String,
  required: true,
  trim: true,
},
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    applicationType: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner"],
    },

    formResponses: {
      type: Schema.Types.Mixed,
    },

    applicationStatus: {
      type: String,
      required: true,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    reviewedBy: {
      type: String,
      required: true,
    },

    reviewerEmail: {
      type: String,
      required: true
    },

    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Infer TypeScript type from schema
export type ApplicationDocument = InferSchemaType<typeof applicationSchema>;

// Create and export the Application model
const Application = model<ApplicationDocument>(
  "Application",
  applicationSchema,
  "applications"
);

export default Application;
