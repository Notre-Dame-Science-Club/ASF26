
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const segmentSchema = new Schema(
  {
    name: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    image: {
      type: String,
      trim: true,
    },
    isActive:{
      type: Boolean,
      default: true,
    }
  },
  {
    timestamps: true,
  }
);

// Infer TypeScript type from the schema
export type SegmentDocument = InferSchemaType<typeof segmentSchema>;

// Create and export the Segment model
const Segment = mongoose.model<SegmentDocument>(
  "Segment",
  segmentSchema,
  "segments"
);

export default Segment;
