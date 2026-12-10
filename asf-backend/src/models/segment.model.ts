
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

    // Step 11: may be empty (36th GKC has no tagline).
    subtitle: {
      type: String,
      trim: true,
      default: "",
    },

    tagline: {
      type: String,
      trim: true,
      default: "",
    },

    order: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
    },

    // Step 11: empty = the public pages show a dashed placeholder circle.
    logoUrl: {
      type: String,
      trim: true,
      default: "",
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
