import { z } from "zod";
import { ADMIN_ROLES } from "../../models/adminUser.model.js";

export const createAdminSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(120).pipe(z.email("Enter a valid email")),
  role: z.enum(ADMIN_ROLES),
});

export const updateAdminSchema = z.strictObject({ role: z.enum(ADMIN_ROLES) });

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const auditQuerySchema = pageQuerySchema.extend({
  entityType: z.string().trim().max(40).optional(),
  actorEmail: z.string().trim().toLowerCase().max(120).optional(),
});
