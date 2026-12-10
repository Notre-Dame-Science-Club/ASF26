import { Schema, model } from "mongoose";

export const ADMIN_ROLES = ["super", "editor", "viewer"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AdminUserDocument {
  email: string;
  role: AdminRole;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const adminUserSchema = new Schema<AdminUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, required: true, enum: ADMIN_ROLES, default: "viewer" },
    createdBy: { type: String, default: "", trim: true },
  },
  { timestamps: true, versionKey: false }
);

const AdminUser = model<AdminUserDocument>("AdminUser", adminUserSchema, "admin_users");

export default AdminUser;
