import { z } from "zod";

const kind = z.enum(["crdr", "club"]);

const num = (min: number, max: number) =>
  z.preprocess((v) => (v === undefined || v === "" ? undefined : Number(v)), z.number().int().min(min).max(max).optional());

/** Query string of the admin promoters list and CSV. */
export const promoterQuerySchema = z.object({
  kind: kind.optional(),
  division: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  minCredits: num(0, 100000),
  certificate: z.enum(["yes", "no"]).optional(),
  sort: z.enum(["credited", "signedUp", "name", "code"]).optional(),
  page: num(1, 100000),
  limit: num(1, 100),
});

const note = z.string().trim().max(300);

export const recognitionSchema = z.strictObject({
  certificateIssued: z.boolean().optional(),
  tshirt: z.boolean().optional(),
  shoutout: z.boolean().optional(),
  note: note.optional(),
  sendEmail: z.boolean().optional(),
});

const filterSchema = z.strictObject({
  kind: kind.optional(),
  division: z.string().trim().max(40).optional(),
  minCredits: z.number().int().min(0).max(100000).optional(),
  certificate: z.enum(["yes", "no"]).optional(),
});

export const bulkRecognitionSchema = z
  .strictObject({
    ids: z.array(z.string().length(24)).min(1).max(300).optional(),
    filter: filterSchema.optional(),
    certificateIssued: z.boolean().optional(),
    tshirt: z.boolean().optional(),
    shoutout: z.boolean().optional(),
    note: note.optional(),
    sendEmail: z.boolean().optional(),
    dryRun: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.ids) !== Boolean(v.filter), { message: "Send either ids or filter, not both" })
  .refine((v) => ["certificateIssued", "tshirt", "shoutout", "note"].some((k) => (v as Record<string, unknown>)[k] !== undefined), {
    message: "Nothing to change",
  });

export const voidSchema = z.strictObject({ reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(300) });
