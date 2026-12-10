import { Schema, model } from "mongoose";

export interface AuditLogDocument {
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  at: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorEmail: { type: String, required: true, lowercase: true, trim: true },
    action: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: String, default: "", trim: true },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false, minimize: false }
);

auditLogSchema.index({ at: -1 });
auditLogSchema.index({ entityType: 1, at: -1 });

const AuditLog = model<AuditLogDocument>("AuditLog", auditLogSchema, "audit_logs");

export default AuditLog;
