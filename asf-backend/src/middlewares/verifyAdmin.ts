import type { RequestHandler } from "express";
import type { AdminRole } from "../models/adminUser.model.js";
import AppError from "../utils/appError.js";
import { tag } from "../utils/rateLimit.js";
import { resolveAdminAccess, type AdminAccess } from "../modules/admin/adminAccess.js";

type Resolver = (email: string) => Promise<AdminAccess | null>;

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Admin gate (use after verifyToken). Sets res.locals.adminRole.
 *
 * The role is always read from the database, never from the client. Besides "is an admin",
 * it also protects the older admin routes that do not know about roles yet:
 *   - viewer: read-only (GET/HEAD only)
 *   - editor: everything except DELETE (no hard delete, plan section 9.1)
 *   - super:  everything
 * Use requireRole(...) on top for routes that need a specific role.
 */
export const createVerifyAdmin =
  (resolve: Resolver): RequestHandler =>
  async (req, res, next) => {
    const email: unknown = res.locals.email;
    const access = typeof email === "string" && email ? await resolve(email) : null;

    if (!access) {
      throw new AppError("Admin access required", 403, "ADMIN_REQUIRED");
    }

    if (access.role === "viewer" && !READ_METHODS.has(req.method)) {
      throw new AppError("Read-only admin accounts cannot change data", 403, "ADMIN_READ_ONLY");
    }
    if (access.role === "editor" && req.method === "DELETE") {
      throw new AppError("Only super admins can delete", 403, "ADMIN_FORBIDDEN");
    }

    res.locals.adminRole = access.role;
    next();
  };

export const verifyAdmin: RequestHandler = tag(createVerifyAdmin(resolveAdminAccess), "verifyAdmin");

/** Allows only the listed roles ("super" always passes). Use after verifyAdmin. */
export const requireRole =
  (...roles: AdminRole[]): RequestHandler =>
    tag((req, res, next) => {
      const role: unknown = res.locals.adminRole;
      if (role === "super" || (typeof role === "string" && (roles as string[]).includes(role))) {
        next();
        return;
      }
      throw new AppError("You do not have permission for this action", 403, "ADMIN_FORBIDDEN");
    }, "requireRole");
