
import { Schema, model, type InferSchemaType } from "mongoose";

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
  },
  {
    timestamps: true,
  }
);

// Infer TypeScript type from schema
export type SubSegmentDocument = InferSchemaType<typeof subSegmentSchema>;

// Create and export the SubSegment model
const SubSegment = model<SubSegmentDocument>(
  "SubSegment",
  subSegmentSchema,
  "sub_segments"
);

export default SubSegment;
