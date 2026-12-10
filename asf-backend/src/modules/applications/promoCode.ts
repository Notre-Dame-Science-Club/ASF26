import { randomBytes } from "node:crypto";
import ReferralCode from "../../models/referralCode.model.js";
import AppError from "../../utils/appError.js";

type AppLike = { _id: unknown; email: string; portal: "crdr" | "club"; applicationType: "cr" | "dr" | "club_partner" };

const newCode = async (): Promise<string> => {
  for (let i = 0; i < 10; i++) {
    const code = `ASF-${randomBytes(4).toString("hex").toUpperCase()}`;
    if (!(await ReferralCode.exists({ code }))) return code;
  }
  throw new AppError("Could not generate a unique promo code. Try again.", 500, "CODE_GENERATION_FAILED");
};

const isDuplicateKey = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;

/**
 * One code per promoter per portal. Safe to call twice: it returns the existing code (and switches it
 * back on if an earlier un-approval switched it off) instead of making a second one.
 */
export const ensurePromoCode = async (app: AppLike): Promise<{ code: string; created: boolean }> => {
  const find = () => ReferralCode.findOne({ applicationId: app._id as never });
  const existing = await find();
  if (existing) {
    if (!existing.isActive) {
      existing.isActive = true;
      await existing.save();
    }
    return { code: existing.code, created: false };
  }
  try {
    const row = await ReferralCode.create({
      code: await newCode(),
      userEmail: app.email,
      applicationId: app._id as never,
      referralType: app.applicationType,
      kind: app.portal,
      isActive: true,
    });
    return { code: row.code, created: true };
  } catch (error) {
    if (isDuplicateKey(error)) {
      // A parallel request created it first, or the old userEmail_1 index is still in the database.
      const again = await find();
      if (again) return { code: again.code, created: false };
      throw new AppError(
        "A promo code already exists for this email address. If the club never used promo codes before, run the one-time index fix from HANDOFF.md (Step 8).",
        409,
        "CODE_EXISTS"
      );
    }
    throw error;
  }
};

/** Moving away from "approved" switches the code off. It is never deleted and credits stay. */
export const deactivatePromoCode = async (applicationId: unknown): Promise<boolean> => {
  const r = await ReferralCode.updateMany({ applicationId: applicationId as never, isActive: true }, { $set: { isActive: false } });
  return r.modifiedCount > 0;
};

export const promoCodeFor = async (applicationId: unknown) => {
  const row = await ReferralCode.findOne({ applicationId: applicationId as never }).lean();
  return row ? { code: row.code, isActive: row.isActive } : null;
};
