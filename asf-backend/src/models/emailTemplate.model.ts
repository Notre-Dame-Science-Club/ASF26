import { Schema, model } from "mongoose";

const emailTemplateSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    subject: { type: String, required: true },
    bodyHtml: { type: String, required: true },
    bodyText: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    updatedBy: { type: String },
  },
  { timestamps: true, versionKey: false }
);

export default model("EmailTemplate", emailTemplateSchema, "email_templates");
