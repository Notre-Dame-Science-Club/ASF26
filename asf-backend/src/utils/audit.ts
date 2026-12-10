import AuditLog from "../models/auditLog.model.js";

/**
 * Writes one audit entry (who, what, before, after). Plan sections 4 and 13.
 * A failure to write the log is reported on the server console but never turns an
 * already-applied change into an error for the admin.
 */
export const audit = async (
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string,
  before: unknown,
  after: unknown
): Promise<void> => {
  try {
    await AuditLog.create({
      actorEmail,
      action,
      entityType,
      entityId,
      before: before ?? null,
      after: after ?? null,
      at: new Date(),
    });
  } catch (error) {
    console.error("Audit log write failed:", action, entityType, entityId, error);
  }
};
