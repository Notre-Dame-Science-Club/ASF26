import { Schema, type InferSchemaType, model } from "mongoose";

export const studentClasses: string[] = [
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "Other",
];

export const genders: string[] = ["Male", "Female", "Other"];

export const bloodGroups: string[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const userSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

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

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    studentClass: {
      type: String,
      required: true,
      enum: studentClasses,
    },

    gender: {
      type: String,
      required: true,
      enum: genders,
    },

    bloodGroup: {
      type: String,
      required: true,
      enum: bloodGroups,
    },

    address: {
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
      type: Schema.Types.ObjectId,
      ref: "Institution",
      required: true,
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

export type UserDocument = InferSchemaType<typeof userSchema>;

const User = model<UserDocument>(
  "User",
  userSchema,
  "users"
);


export default User;
