import config from "../../config/env.js";
import AdminUser, { type AdminRole } from "../../models/adminUser.model.js";

export interface AdminAccess {
  role: AdminRole;
}

let bootstrapPromise: Promise<void> | null = null;

/**
 * Makes sure every email in ADMIN_BOOTSTRAP_EMAILS exists in admin_users as super.
 * Idempotent ($setOnInsert only: it never changes the role of an existing row) and run once
 * per server instance. If an admin is removed from the screen but is still in the env
 * variable, it is added again on the next cold start: remove the email from the env too.
 */
export const ensureBootstrapAdmins = (): Promise<void> => {
  const emails = config.admin_bootstrap_emails;
  if (emails.length === 0) return Promise.resolve();

  if (!bootstrapPromise) {
    bootstrapPromise = AdminUser.bulkWrite(
      emails.map((email) => ({
        updateOne: {
          filter: { email },
          update: { $setOnInsert: { email, role: "super" as const, createdBy: "bootstrap" } },
          upsert: true,
        },
      }))
    )
      .then(() => undefined)
      .catch((error) => {
        bootstrapPromise = null; // try again on the next request
        throw error;
      });
  }
  return bootstrapPromise;
};

/** Looks up the admin role of an email, or null. Does not throw for "not an admin". */
export const resolveAdminAccess = async (email: string): Promise<AdminAccess | null> => {
  await ensureBootstrapAdmins();

  // Step 15: only admin_users (plus ADMIN_BOOTSTRAP_EMAILS above) grant access. The old User.role === "admin" fallback
  // is gone: run scripts/migrate-legacy-admins.ts BEFORE deploying this release if any old admin is not in admin_users.
  const admin = await AdminUser.findOne({ email }).select("role").lean();
  return admin ? { role: admin.role } : null;
};
