import { z } from "zod";
import { APPLICATION_STATUSES } from "../../models/application.model.js";

const objectIdText = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const yesNo = z.enum(["yes", "no"]);

export const REACH_BANDS = ["below_50", "50_100", "100_200", "200_500", "500_plus"] as const;
const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodType>(schema: T) => z.preprocess(emptyToUndef, schema.optional());

/** Filters shared by the list, the stats, the CSV export and "all matching" bulk actions. */
export const filterShape = {
  portal: z.enum(["crdr", "club"]),
  status: opt(z.enum(APPLICATION_STATUSES)),
  position: opt(z.enum(["cr", "dr"])),
  division: opt(z.string().trim().max(30)),
  district: opt(z.string().trim().max(40)),
  institutionType: opt(z.enum(["School", "College", "University"])),
  institution: opt(z.string().trim().max(120)),
  classLevel: opt(z.string().trim().max(40)),
  reachBand: opt(z.enum(REACH_BANDS)),
  hasExperience: opt(yesNo),
  offlineBooth: opt(yesNo),
  scoreMin: opt(z.coerce.number().int().min(1).max(5)),
  scoreMax: opt(z.coerce.number().int().min(1).max(5)),
  unscored: opt(yesNo),
  q: opt(z.string().trim().max(80)),
};

export const filterSchema = z.object(filterShape);
export type ApplicationFilter = z.infer<typeof filterSchema>;

export const listQuerySchema = z.object({
  ...filterShape,
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(50),
  sort: z.enum(["submittedAt", "reach", "score", "name"]).default("submittedAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});
export type ApplicationListQuery = z.infer<typeof listQuerySchema>;

export const statsQuerySchema = z.object({ portal: z.enum(["crdr", "club"]) });
// Distinct values for the "College" and "Class" filter dropdowns (Applications.jsx).
export const filterOptionsQuerySchema = z.object({ portal: z.enum(["crdr", "club"]) });

export const reviewSchema = z
  .strictObject({
    status: z.enum(APPLICATION_STATUSES).optional(),
    reason: z.string().trim().max(500).nullable().optional(),
    score: z.number().int().min(1).max(5).nullable().optional(),
    notes: z.string().max(3000).optional(),
    sendEmail: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" })
  .refine((v) => v.status !== "rejected" || (v.reason ?? "").trim().length >= 3, {
    path: ["reason"],
    message: "Give a reason (at least 3 characters) when rejecting",
  });
export type ReviewInput = z.infer<typeof reviewSchema>;

export const bulkSchema = z
  .strictObject({
    portal: z.enum(["crdr", "club"]),
    status: z.enum(["shortlisted", "approved", "waitlisted", "rejected", "pending"]),
    ids: z.array(objectIdText).min(1).max(200).optional(),
    filter: filterSchema.omit({ portal: true }).optional(),
    reason: z.string().trim().max(500).nullable().optional(),
    sendEmail: z.boolean().optional(),
    dryRun: z.boolean().optional(),
    // The number of applications the admin saw in the confirm dialog. The server refuses if it differs.
    confirmCount: z.number().int().min(0).max(200).optional(),
  })
  .refine((v) => Boolean(v.ids) !== Boolean(v.filter), { message: "Send either ids or filter", path: ["ids"] })
  .refine((v) => v.status !== "rejected" || (v.reason ?? "").trim().length >= 3, {
    path: ["reason"],
    message: "Give a reason (at least 3 characters) when rejecting",
  })
  .refine((v) => v.dryRun === true || v.confirmCount !== undefined, { message: "confirmCount is required", path: ["confirmCount"] });
export type BulkInput = z.infer<typeof bulkSchema>;
