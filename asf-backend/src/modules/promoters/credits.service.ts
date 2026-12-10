import User from "../../models/user.model.js";
import Registration from "../../models/registration.model.js";
import ReferralCode from "../../models/referralCode.model.js";
import ReferralRecord from "../../models/referralRecord.model.js";
import Application from "../../models/application.model.js";
import AppError from "../../utils/appError.js";

/**
 * Step 9: the two promo code fields (plan 7.1) and the credit rule (plan 8.2).
 *   - a participant can enter one code of kind "crdr" and one of kind "club"
 *   - a credit = one per unique participant per code, counted only while that participant has at least one
 *     CONFIRMED registration (as team leader or as team member)
 *   - recomputeCredit(email) is the only place that writes referral records
 */
export const PROMO_KINDS = ["crdr", "club"] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];

const KIND_LABEL: Record<PromoKind, string> = { crdr: "CR/DR", club: "Club Partner" };
const FIELD_LABEL: Record<PromoKind, string> = { crdr: "CR/DR promo code", club: "Club Partner promo code" };

export const PROMO_FORMAT = /^ASF-[A-Z0-9]{8}$/;

/** Turns "" / null / undefined into null and upper-cases the rest. */
export const cleanCode = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const v = value.trim().toUpperCase();
  return v ? v : null;
};

type CodeRow = { _id: unknown; code: string; kind?: string | null; userEmail: string; applicationId: unknown; isActive: boolean };

/** "Own" code: the code of the Google account that applied, and for a club also the representative's contact email. */
export const isOwnCode = async (row: CodeRow, email: string): Promise<boolean> => {
  if (row.userEmail.toLowerCase() === email) return true;
  if (row.kind === "club") {
    const app = await Application.findById(row.applicationId as never, { "profile.repEmail": 1, clubEmail: 1 }).lean();
    const rep = String((app?.profile as { repEmail?: string } | undefined)?.repEmail ?? "").toLowerCase();
    const clubEmail = String(app?.clubEmail ?? "").toLowerCase();
    if (rep === email || clubEmail === email) return true;
  }
  return false;
};

export interface PromoInput { crdr?: unknown; club?: unknown }
export interface PromoPair { crdr: string | null; club: string | null }

/**
 * Checks the two profile fields on the server (the client is never trusted).
 * `current` is what the profile already holds: keeping an unchanged code is always allowed,
 * even if the admin has switched that code off since.
 */
export const resolvePromoCodes = async (email: string, input: PromoInput, current?: Partial<PromoPair> | null): Promise<PromoPair> => {
  const out: PromoPair = { crdr: null, club: null };
  for (const kind of PROMO_KINDS) {
    const code = cleanCode(input[kind]);
    if (!code) continue;
    if (!PROMO_FORMAT.test(code)) throw new AppError(`${FIELD_LABEL[kind]}: use the format ASF-XXXXXXXX.`, 400, "PROMO_INVALID");
    if (current?.[kind] && current[kind] === code) { out[kind] = code; continue; }
    const row = await ReferralCode.findOne({ code, isActive: true }).lean();
    if (!row) throw new AppError(`${FIELD_LABEL[kind]}: this code is not valid.`, 400, "PROMO_INVALID");
    const rowKind = (row.kind ?? (row.referralType === "club_partner" ? "club" : "crdr")) as PromoKind;
    if (rowKind !== kind) {
      throw new AppError(`This is a ${KIND_LABEL[rowKind]} code. Enter it in the ${FIELD_LABEL[rowKind]} field.`, 400, "PROMO_WRONG_FIELD");
    }
    if (await isOwnCode(row as unknown as CodeRow, email)) throw new AppError("You cannot use your own promo code.", 400, "PROMO_OWN_CODE");
    out[kind] = code;
  }
  return out;
};

/** The codes are locked from the first registration on (as leader or as team member). */
export const hasAnyRegistration = async (email: string): Promise<boolean> =>
  Boolean(await Registration.exists({ $or: [{ email }, { "teamMembers.email": email }] }));

export interface CreditChange { kind: PromoKind; code: string; action: "created" | "restored" | "voided" | "unchanged" | "skipped" }

const isDup = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;

/**
 * Recomputes up to two referral records for one participant (one per kind), independently.
 * Call it after every registration create, status change, cancel and delete.
 * Safe to call any number of times: same input, same result, no duplicates.
 */
export const recomputeCredit = async (emailInput: string): Promise<CreditChange[]> => {
  const email = emailInput.trim().toLowerCase();
  const changes: CreditChange[] = [];
  const user = await User.findOne({ email }, { email: 1, referredBy: 1 }).lean();
  const confirmed = Boolean(
    await Registration.exists({ registrationStatus: "confirmed", $or: [{ email }, { "teamMembers.email": email }] })
  );

  for (const kind of PROMO_KINDS) {
    const code = cleanCode(user?.referredBy?.[kind]);
    const row = code ? await ReferralCode.findOne({ code }).lean() : null;
    const rowKind = row ? (row.kind ?? (row.referralType === "club_partner" ? "club" : "crdr")) : null;
    const valid = Boolean(row && rowKind === kind && !(await isOwnCode(row as unknown as CodeRow, email)));

    // Records of this kind that belong to another code (the profile code was removed or changed) lose their credit.
    const stale = await ReferralRecord.find({
      participantEmail: email, kind, status: "counted",
      ...(valid && row ? { referralCodeId: { $ne: row._id } } : {}),
    });
    for (const rec of stale) {
      if (valid && String(rec.referralCodeId) === String(row!._id)) continue;
      rec.status = "void"; rec.voidReason = "The profile no longer carries this code"; rec.voidedBy = ""; rec.voidedAt = new Date();
      await rec.save();
      changes.push({ kind, code: code ?? "", action: "voided" });
    }
    if (!valid || !row) { if (code) changes.push({ kind, code, action: "skipped" }); continue; }

    const existing = await ReferralRecord.findOne({ referralCodeId: row._id, participantEmail: email });
    if (!existing) {
      if (!confirmed) { changes.push({ kind, code: code!, action: "unchanged" }); continue; }
      try {
        await ReferralRecord.create({ referralCodeId: row._id, participantEmail: email, promoterEmail: row.userEmail, kind, status: "counted" });
        changes.push({ kind, code: code!, action: "created" });
      } catch (e) {
        if (!isDup(e)) throw e; // a parallel call created it first: that is fine
        changes.push({ kind, code: code!, action: "unchanged" });
      }
      continue;
    }
    if (existing.kind !== kind) { existing.kind = kind; }
    if (existing.voidedBy) { // an admin voided this credit: it stays void until the admin restores it
      if (existing.isModified()) await existing.save();
      changes.push({ kind, code: code!, action: "unchanged" });
      continue;
    }
    if (confirmed && existing.status === "void") {
      existing.status = "counted"; existing.voidReason = ""; existing.voidedAt = null;
      await existing.save(); changes.push({ kind, code: code!, action: "restored" });
    } else if (!confirmed && existing.status === "counted") {
      existing.status = "void"; existing.voidReason = "No confirmed registration"; existing.voidedAt = new Date();
      await existing.save(); changes.push({ kind, code: code!, action: "voided" });
    } else {
      if (existing.isModified()) await existing.save();
      changes.push({ kind, code: code!, action: "unchanged" });
    }
  }
  return changes;
};

/**
 * Used by the registration code. A credit problem must never undo a registration that is already saved,
 * so errors are logged and the daily "recompute all" script can repair anything that was missed.
 */
export const recomputeCreditsSafe = async (emails: Array<string | undefined | null>): Promise<void> => {
  const unique = [...new Set(emails.filter((e): e is string => typeof e === "string" && e.includes("@")).map((e) => e.toLowerCase()))];
  for (const email of unique) {
    try { await recomputeCredit(email); } catch (error) { console.error("recomputeCredit failed for a participant", error); }
  }
};

/** Every participant who has a code in the profile or any record. Used by scripts/recompute-credits.ts. */
export const recomputeAllCredits = async (): Promise<{ participants: number; created: number; restored: number; voided: number }> => {
  const [withCodes, withRecords] = await Promise.all([
    User.find({ $or: [{ "referredBy.crdr": { $type: "string" } }, { "referredBy.club": { $type: "string" } }] }, { email: 1 }).lean(),
    ReferralRecord.distinct("participantEmail"),
  ]);
  const emails = [...new Set([...withCodes.map((u) => u.email), ...withRecords.map((e) => String(e))])];
  const total = { participants: emails.length, created: 0, restored: 0, voided: 0 };
  for (const email of emails) {
    for (const c of await recomputeCredit(email)) {
      if (c.action === "created") total.created++;
      if (c.action === "restored") total.restored++;
      if (c.action === "voided") total.voided++;
    }
  }
  return total;
};

/** Counts for one code: accounts that carry it, and credits (counted records). */
export const countsForCode = async (code: string, kind: PromoKind, codeId: unknown) => {
  const [signedUp, credited] = await Promise.all([
    User.countDocuments({ [`referredBy.${kind}`]: code }),
    ReferralRecord.countDocuments({ referralCodeId: codeId as never, status: "counted" }),
  ]);
  return { signedUp, credited };
};
