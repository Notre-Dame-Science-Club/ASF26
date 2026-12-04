import { Schema, model, type InferSchemaType } from "mongoose";

const teamMemberSchema = new Schema(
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
  },
  { _id: false }
);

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
      type: Schema.Types.ObjectId,
      ref: "SubSegment",
      required: true,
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
      type: [teamMemberSchema],
      default: [],
    },

    registrationStatus: {
      type: String,
      required: true,
      enum: ["pending", "confirmed", "rejected"],
      default: "pending",
      trim: true,
    },

    paymentStatus: {
      type: String,
      required: true,
      enum: ["not_required", "pending", "verified", "rejected"],
      default: "pending",
      trim: true,
    },

    rejectionReason: {
      type: String,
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

registrationSchema.index({ email: 1, subSegment: 1 });
registrationSchema.index({ "teamMembers.email": 1, subSegment: 1 });

export type RegistrationDocument = InferSchemaType<typeof registrationSchema>;

const Registration = model<RegistrationDocument>(
  "Registration",
  registrationSchema,
  "registrations"
);

export default Registration;
