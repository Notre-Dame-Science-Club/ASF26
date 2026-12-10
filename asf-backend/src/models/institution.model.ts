import { Schema, model, type InferSchemaType } from "mongoose";

const institutionSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type InstitutionDocument = InferSchemaType<typeof institutionSchema>;

const Institution = model<InstitutionDocument>(
  "Institution",
  institutionSchema,
  "institutions"
);

export default Institution;
