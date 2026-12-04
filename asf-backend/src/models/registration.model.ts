
import { Schema, model, type InferSchemaType } from "mongoose";

const registrationSchema = new Schema(
  {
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

    subSegment: {
      type: String,
      required: true,
      trim: true,
    },

    formResponses: {
      type: Schema.Types.Mixed,
    },

    registrationType: {
      type: String,
      required: true,
      enum: ["team", "solo"],
    },

    teamName: {
      type: String,
      trim: true,
    },

    teamMembers: {
      type: Schema.Types.Mixed,
    },

    registrationStatus: {
      type: String,
      required: true,
      trim: true,
    },

    paymentStatus: {
      type: String,
      required: true,
      trim: true,
    },

    referralCode: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Infer TypeScript type from schema
export type RegistrationDocument = InferSchemaType<typeof registrationSchema>;

// Create and export the Registration model
const Registration = model<RegistrationDocument>(
  "Registration",
  registrationSchema,
  "registrations"
);

export default Registration;
