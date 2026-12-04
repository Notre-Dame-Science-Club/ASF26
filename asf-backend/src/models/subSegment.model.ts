import { Schema, model, type InferSchemaType } from "mongoose";

const formFieldSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },

    label: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: ["text", "textarea", "number", "select"],
      default: "text",
    },

    required: {
      type: Boolean,
      default: false,
    },

    options: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const subSegmentSchema = new Schema(
  {
   segmentName: {
      type: String,
      required: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    registrationFee: {
      type: Number,
      required: true,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    registrationStart: {
      type: Date,
    },

    registrationEnd: {
      type: Date,
    },

    applicabilityTags: {
      type: [String],
      default: [],
    },

    registrationType: {
      type: String,
      enum: ["solo", "team", "both"],
      default: "solo",
    },

    teamMin: {
      type: Number,
      default: 1,
      min: 1,
    },

    teamMax: {
      type: Number,
      default: 1,
      min: 1,
    },

    capacity: {
      type: Number,
      min: 1,
    },

    formFields: {
      type: [formFieldSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

subSegmentSchema.index({ segmentName: 1, name: 1 }, { unique: true });

export type SubSegmentDocument = InferSchemaType<typeof subSegmentSchema>;

const SubSegment = model<SubSegmentDocument>(
  "SubSegment",
  subSegmentSchema,
  "sub_segments"
);

export default SubSegment;
