
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const segmentSchema = new Schema(
  {
    slug: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
      trim: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    subtitle: {
      type: String,
      required: true,
      trim: true,
    },

    tagline: {
      type: String,
      required: true,
      trim: true,
    },

    order: {
      type: Number,
      required: true,
      min: 1,
      max: 9,
    },

    logoUrl: {
      type: String,
      required: true,
      trim: true,
    },

    generalPolicy: {
      type: String,
      trim: true,
    },

    isVisible: {
      type: Boolean,
      default: true,
    },

    // Do not use these fields for new segment creation.
    description: {
      type: String,
      trim: true,
    },

    image: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type SegmentDocument = InferSchemaType<typeof segmentSchema>;

const Segment = mongoose.model<SegmentDocument>(
  "Segment",
  segmentSchema,
  "segments"
);

export default Segment;
