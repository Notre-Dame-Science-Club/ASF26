
import { Schema, model, type InferSchemaType } from "mongoose";

const announcementSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
        type: String,
        required: true,
        trim: true,
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type AnnouncementDocument = InferSchemaType<
  typeof announcementSchema
>;

const Announcement = model<AnnouncementDocument>(
  "Announcement",
  announcementSchema,
  "announcements"
);

export default Announcement;
