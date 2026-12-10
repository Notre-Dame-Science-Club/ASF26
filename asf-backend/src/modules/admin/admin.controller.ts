import type { Request, Response } from "express";
import mongoose from "mongoose";
import AdminUser from "../../models/adminUser.model.js";
import AuditLog from "../../models/auditLog.model.js";
import { PORTAL_KEYS, type PortalKey } from "../../models/settings.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import {
  applyPortalAction,
  getAdminSettings,
  updateAdminSettings,
} from "../settings/settings.service.js";
import { toPortalAction, type PortalActionInput } from "../settings/settings.validation.js";
import type { UpdateSettingsInput } from "../settings/settings.validation.js";
import { auditQuerySchema, pageQuerySchema } from "./admin.validation.js";

// Express 5 forwards errors thrown in async handlers to the central error handler.

const actor = (res: Response): string => res.locals.email as string;

const adminView = (a: { _id: unknown; email: string; role: string; createdBy?: string; createdAt?: Date }) => ({
  id: String(a._id),
  email: a.email,
  role: a.role,
  createdBy: a.createdBy ?? "",
  createdAt: a.createdAt ?? null,
});

const objectId = (value: string | string[] | undefined): string => {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  }
  return value;
};

// ---- me --------------------------------------------------------------------

export const getAdminMe = (req: Request, res: Response): void => {
  res.json({
    success: true,
    data: {
      email: res.locals.email,
      role: res.locals.adminRole,
      legacy: res.locals.adminLegacy === true,
    },
  });
};

// ---- admin users (super only) ----------------------------------------------

export const listAdmins = async (req: Request, res: Response): Promise<void> => {
  const { page, limit } = pageQuerySchema.parse(req.query);
  const [items, total] = await Promise.all([
    AdminUser.find().sort({ createdAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    AdminUser.countDocuments(),
  ]);
  res.json({ success: true, data: { items: items.map(adminView), page, limit, total } });
};

export const createAdmin = async (req: Request, res: Response): Promise<void> => {
  const { email, role } = req.body as { email: string; role: "super" | "editor" | "viewer" };

  if (await AdminUser.exists({ email })) {
    throw new AppError("This email is already an admin", 409, "ADMIN_EXISTS");
  }
  const created = await AdminUser.create({ email, role, createdBy: actor(res) });
  const view = adminView(created.toObject());

  await audit(actor(res), "admin.create", "admin_user", view.id, null, { email, role });
  res.status(201).json({ success: true, message: "Admin added", data: view });
};

const otherSupers = (excludeId: string) =>
  AdminUser.countDocuments({ role: "super", _id: { $ne: excludeId } });

export const updateAdmin = async (req: Request, res: Response): Promise<void> => {
  const id = objectId(req.params.id);
  const { role } = req.body as { role: "super" | "editor" | "viewer" };

  const existing = await AdminUser.findById(id);
  if (!existing) throw new AppError("Admin not found", 404, "ADMIN_NOT_FOUND");

  if (existing.role === "super" && role !== "super" && (await otherSupers(id)) === 0) {
    throw new AppError("There must be at least one super admin", 409, "LAST_SUPER_ADMIN");
  }
  const before = { email: existing.email, role: existing.role };
  existing.role = role;
  await existing.save();

  await audit(actor(res), "admin.update", "admin_user", id, before, { email: existing.email, role });
  res.json({ success: true, message: "Admin updated", data: adminView(existing.toObject()) });
};

export const deleteAdmin = async (req: Request, res: Response): Promise<void> => {
  const id = objectId(req.params.id);

  const existing = await AdminUser.findById(id);
  if (!existing) throw new AppError("Admin not found", 404, "ADMIN_NOT_FOUND");

  if (existing.email === actor(res)) {
    throw new AppError("You cannot remove your own admin access", 409, "CANNOT_REMOVE_SELF");
  }
  if (existing.role === "super" && (await otherSupers(id)) === 0) {
    throw new AppError("There must be at least one super admin", 409, "LAST_SUPER_ADMIN");
  }

  await existing.deleteOne();
  await audit(actor(res), "admin.delete", "admin_user", id, { email: existing.email, role: existing.role }, null);
  res.json({ success: true, message: "Admin removed" });
};

// ---- settings and portals --------------------------------------------------

export const getSettings = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await getAdminSettings() });
};

export const patchSettings = async (req: Request, res: Response): Promise<void> => {
  const data = await updateAdminSettings(req.body as UpdateSettingsInput, actor(res));
  res.json({ success: true, message: "Settings saved", data });
};

export const patchPortal = async (req: Request, res: Response): Promise<void> => {
  const key = req.params.key as PortalKey;
  if (!PORTAL_KEYS.includes(key)) throw new AppError("Unknown portal", 404, "PORTAL_UNKNOWN");

  const data = await applyPortalAction(key, toPortalAction(req.body as PortalActionInput), actor(res));
  res.json({ success: true, message: "Portal updated", data });
};

// ---- audit -----------------------------------------------------------------

export const listAudit = async (req: Request, res: Response): Promise<void> => {
  const { page, limit, entityType, actorEmail } = auditQuerySchema.parse(req.query);
  const filter: Record<string, string> = {};
  if (entityType) filter.entityType = entityType;
  if (actorEmail) filter.actorEmail = actorEmail;

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ at: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: {
      items: items.map((a) => ({
        id: String(a._id),
        actorEmail: a.actorEmail,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        before: a.before,
        after: a.after,
        at: a.at,
      })),
      page,
      limit,
      total,
    },
  });
};
