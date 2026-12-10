import config from "../../config/env.js";
import AdminUser, { type AdminRole } from "../../models/adminUser.model.js";
import User from "../../models/user.model.js";

export interface AdminAccess {
  role: AdminRole;
  /** true when the access comes from the old User.role === "admin" (removed in Step 15) */
  legacy: boolean;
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

  const admin = await AdminUser.findOne({ email }).select("role").lean();
  if (admin) return { role: admin.role, legacy: false };

  // Transition only: the old participant-record admin counts as super.
  const legacy = await User.exists({ email, role: "admin" });
  if (legacy) return { role: "super", legacy: true };

  return null;
};
