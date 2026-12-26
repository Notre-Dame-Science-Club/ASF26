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

    // Set when the teammate was added by phone number (normalized
    // +8801XXXXXXXXX form); email remains the member identity.
    phone: {
      type: String,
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

    // Step 12d: unset means pending.
    roundStatus: { final: { type: String, enum: ["pending", "selected", "not_selected"] } },

    // Old single field, still readable (it was never filled: defect 4).
    referralCode: {
      type: String,
      trim: true,
    },

    // Step 9a: copied from the leader's profile at registration time, for audit.
    referralCodeCrdr: { type: String, trim: true, uppercase: true },
    // Step 10: the fee the server charged for this registration (BDT, whole team). Never recomputed later.
    feeCharged: { type: Number, min: 0, default: 0 },
    // Step 10: copy of the event's groupName (Fr. Timm tracks), for admin filters later.
    groupName: { type: String, trim: true },
    referralCodeClub: { type: String, trim: true, uppercase: true },
  },
  {
    timestamps: true,
  }
);

registrationSchema.index({ email: 1, subSegment: 1 });
registrationSchema.index({ "teamMembers.email": 1, subSegment: 1 });
registrationSchema.index({ subSegment: 1, registrationStatus: 1 });
registrationSchema.index({ email: 1 });
registrationSchema.index({ referralCodeCrdr: 1 }, { sparse: true });
registrationSchema.index({ referralCodeClub: 1 }, { sparse: true });

export type RegistrationDocument = InferSchemaType<typeof registrationSchema>;

const Registration = model<RegistrationDocument>(
  "Registration",
  registrationSchema,
  "registrations"
);

export default Registration;
