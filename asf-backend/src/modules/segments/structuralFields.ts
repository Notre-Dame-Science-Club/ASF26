import { isValidObjectId, Types } from "mongoose";
import AppError from "../../utils/appError.js";
import { studentClasses } from "../../models/user.model.js";
import { eventModes, registrationModes, submissionKinds } from "../../models/subSegment.model.js";

/** Step 10: the structural event fields of Appendix E that the existing admin routes accept. */
export interface StructuralFields {
  slug: string;
  segment: Types.ObjectId;
  kind: "event" | "group";
  groupName: string;
  registrationMode: (typeof registrationModes)[number];
  mode: (typeof eventModes)[number];
  teamScope: "institution" | "none";
  categories: { key: string; label: string; range: string; classes: string[] }[];
  prizeType: "crest" | "money";
  prizeAmounts: { first?: number; second?: number; third?: number };
  prizePlaces: number;
  podiums: number;
  feeExempt: boolean;
  grantsFullPass: boolean;
  coveredByFullPass: boolean;
  isVisible: boolean;
  submissionKind: (typeof submissionKinds)[number];
  rounds: { key: string; label: string; mode: (typeof eventModes)[number]; requiresSubmission: boolean; eligibility: string }[];
}

const text = (v: unknown, label: string, max = 200): string => {
  if (typeof v !== "string") throw new AppError(`${label} must be text`, 400, "VALIDATION_FAILED");
  const t = v.trim();
  if (t.length > max) throw new AppError(`${label} must be at most ${max} characters`, 400, "VALIDATION_FAILED");
  return t;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], label: string): T => {
  if (typeof v !== "string" || !(list as readonly string[]).includes(v)) {
    throw new AppError(`${label} must be one of: ${list.join(", ")}`, 400, "VALIDATION_FAILED");
  }
  return v as T;
};
const bool = (v: unknown, label: string): boolean => {
  if (typeof v !== "boolean") throw new AppError(`${label} must be true or false`, 400, "VALIDATION_FAILED");
  return v;
};
const int = (v: unknown, label: string, min: number, max: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new AppError(`${label} must be a whole number from ${min} to ${max}`, 400, "VALIDATION_FAILED");
  }
  return n;
};
const KEY = /^[a-z0-9][a-z0-9-]*$/;

export const parseStructuralFields = (body: Record<string, unknown>): Partial<StructuralFields> => {
  const d: Partial<StructuralFields> = {};

  if (body.slug !== undefined) {
    const slug = text(body.slug, "slug", 80).toLowerCase();
    if (!KEY.test(slug)) throw new AppError("slug may only contain a-z, 0-9 and -", 400, "VALIDATION_FAILED");
    d.slug = slug;
  }
  if (body.segment !== undefined) {
    if (typeof body.segment !== "string" || !isValidObjectId(body.segment)) {
      throw new AppError("segment must be a segment id", 400, "VALIDATION_FAILED");
    }
    d.segment = new Types.ObjectId(body.segment);
  }
  if (body.kind !== undefined) d.kind = oneOf(body.kind, ["event", "group"] as const, "kind");
  if (body.groupName !== undefined) d.groupName = text(body.groupName, "groupName", 120);
  if (body.registrationMode !== undefined) d.registrationMode = oneOf(body.registrationMode, registrationModes, "registrationMode");
  if (body.mode !== undefined) d.mode = oneOf(body.mode, eventModes, "mode");
  if (body.teamScope !== undefined) d.teamScope = oneOf(body.teamScope, ["institution", "none"] as const, "teamScope");
  if (body.prizeType !== undefined) d.prizeType = oneOf(body.prizeType, ["crest", "money"] as const, "prizeType");
  if (body.prizePlaces !== undefined) d.prizePlaces = int(body.prizePlaces, "prizePlaces", 1, 3);
  if (body.podiums !== undefined) d.podiums = int(body.podiums, "podiums", 1, 20);
  if (body.feeExempt !== undefined) d.feeExempt = bool(body.feeExempt, "feeExempt");
  // Step 14A (plan v5 U4): the "Pass" group of the event form.
  if (body.grantsFullPass !== undefined) d.grantsFullPass = bool(body.grantsFullPass, "grantsFullPass");
  if (body.coveredByFullPass !== undefined) d.coveredByFullPass = bool(body.coveredByFullPass, "coveredByFullPass");
  if (body.isVisible !== undefined) d.isVisible = bool(body.isVisible, "isVisible");
  if (body.submissionKind !== undefined) d.submissionKind = oneOf(body.submissionKind, submissionKinds, "submissionKind");

  if (body.prizeAmounts !== undefined) {
    const p = body.prizeAmounts;
    if (typeof p !== "object" || p === null || Array.isArray(p)) {
      throw new AppError("prizeAmounts must be an object", 400, "VALIDATION_FAILED");
    }
    const out: StructuralFields["prizeAmounts"] = {};
    for (const k of ["first", "second", "third"] as const) {
      const v = (p as Record<string, unknown>)[k];
      if (v !== undefined && v !== null && v !== "") out[k] = int(v, `prizeAmounts.${k}`, 0, 10_000_000);
    }
    d.prizeAmounts = out;
  }

  if (body.categories !== undefined) {
    if (!Array.isArray(body.categories) || body.categories.length > 10) {
      throw new AppError("categories must be a list of at most 10", 400, "VALIDATION_FAILED");
    }
    d.categories = body.categories.map((c: unknown, i) => {
      const o = (typeof c === "object" && c !== null ? c : {}) as Record<string, unknown>;
      const key = text(o.key ?? "", `categories[${i}].key`, 40);
      if (!KEY.test(key)) throw new AppError(`categories[${i}].key is invalid`, 400, "VALIDATION_FAILED");
      const classes = Array.isArray(o.classes) ? o.classes : [];
      for (const cls of classes) {
        if (typeof cls !== "string" || !studentClasses.includes(cls)) {
          throw new AppError(`categories[${i}] has an unknown class`, 400, "VALIDATION_FAILED");
        }
      }
      return {
        key,
        label: o.label === undefined ? "" : text(o.label, `categories[${i}].label`, 60),
        range: o.range === undefined ? "" : text(o.range, `categories[${i}].range`, 60),
        classes: [...new Set(classes as string[])],
      };
    });
  }

  if (body.rounds !== undefined) {
    if (!Array.isArray(body.rounds) || body.rounds.length > 5) {
      throw new AppError("rounds must be a list of at most 5", 400, "VALIDATION_FAILED");
    }
    d.rounds = body.rounds.map((r: unknown, i) => {
      const o = (typeof r === "object" && r !== null ? r : {}) as Record<string, unknown>;
      const key = text(o.key ?? "", `rounds[${i}].key`, 40);
      if (!KEY.test(key)) throw new AppError(`rounds[${i}].key is invalid`, 400, "VALIDATION_FAILED");
      return {
        key,
        label: o.label === undefined ? "" : text(o.label, `rounds[${i}].label`, 80),
        mode: o.mode === undefined ? "onsite" : oneOf(o.mode, eventModes, `rounds[${i}].mode`),
        requiresSubmission: o.requiresSubmission === undefined ? false : bool(o.requiresSubmission, `rounds[${i}].requiresSubmission`),
        eligibility: o.eligibility === undefined ? "" : text(o.eligibility, `rounds[${i}].eligibility`, 300),
      };
    });
  }

  if (body.applicabilityTags !== undefined && Array.isArray(body.applicabilityTags)) {
    for (const tag of body.applicabilityTags) {
      if (typeof tag === "string" && /^Class /.test(tag.trim()) && !studentClasses.includes(tag.trim())) {
        throw new AppError(`Unknown class in applicabilityTags: ${tag}`, 400, "VALIDATION_FAILED");
      }
    }
  }

  return d;
};
