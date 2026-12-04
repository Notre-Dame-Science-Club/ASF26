
import mongoose, { Schema, type InferSchemaType, model } from "mongoose";

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    role: {
      type: String,
      required: true,
      enum: ["cr", "dr", "club_partner", "admin", "user"],
      default: "user",
      trim: true,
    },

    institution: {
      type: String,
      trim: true,
    },

    profilePicture: {
      type: String,
      trim: true,
    },

    emailVerified: {
      type: Boolean,
      default: false,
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

// Infer the TypeScript type directly from the schema
export type UserDocument = InferSchemaType<typeof userSchema>;

// Create and export the User model
const User = model<UserDocument>(
  "User",
  userSchema,
  "users"
);


export default User;
