import { z } from "zod";
import type { PortalAction } from "../../utils/portalState.js";
import { isStorageUrl } from "../../utils/uploadRules.js";

// ISO 8601 with a time zone (Z or +06:00). Stored in UTC; shown in Asia/Dhaka by the client.
const isoDate = z.iso
  .datetime({ offset: true, message: "Use a date and time like 2027-02-01T10:00:00+06:00" })
  .transform((s) => new Date(s));

const message = z.string().trim().max(200, "Keep the message under 200 characters").nullable();

export const portalActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("open"),
    closesAt: isoDate.nullable().optional(),
    message: message.optional(),
  }),
  z.strictObject({ action: z.literal("close"), message: message.optional() }),
  z.strictObject({ action: z.literal("extend"), closesAt: isoDate, message: message.optional() }),
  z.strictObject({
    action: z.literal("schedule"),
    opensAt: isoDate,
    closesAt: isoDate.nullable().optional(),
    message: message.optional(),
  }),
  // Reset wipes the dates, so the request has to say it was confirmed.
  z.strictObject({ action: z.literal("reset"), confirm: z.literal(true), message: message.optional() }),
  z.strictObject({ action: z.literal("message"), message }),
]);

export type PortalActionInput = z.infer<typeof portalActionSchema>;

/** Drops fields the pure function does not use (confirm) and fixes optional typing. */
export const toPortalAction = (input: PortalActionInput): PortalAction => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (k !== "confirm" && v !== undefined) out[k] = v;
  }
  return out as unknown as PortalAction;
};

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must be an http(s) link or empty");

// The template must be a file this project uploaded (admin_content folder), as JPG or PDF (pdf-lib cannot read WebP).
const templateUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || (isStorageUrl(v, "admin_content") && /\.(jpg|pdf)$/.test(v)), "Upload the template as a JPG or PDF with the upload button");
const percent = z.number().min(0).max(100);

export const updateSettingsSchema = z.strictObject({
  generalFee: z
    .strictObject({
      enabled: z.boolean(),
      amount: z.number().int().min(1).max(10000),
      exemptSegmentIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(50),
      includes: z.array(z.string().trim().min(1).max(100)).max(10),
    })
    .optional(),
  fest: z
    .strictObject({
      startAt: isoDate.optional(),
      endAt: isoDate.optional(),
      venue: text(120).optional(),
      datesText: text(80).optional(),
    })
    .optional(),
  contact: z
    .strictObject({
      email: z.union([z.literal(""), z.email().max(120)]).optional(),
      phone: text(30).optional(),
      whatsapp: text(30).optional(),
    })
    .optional(),
  socials: z
    .strictObject({
      facebook: optionalUrl.optional(),
      instagram: optionalUrl.optional(),
      youtube: optionalUrl.optional(),
      linkedin: optionalUrl.optional(),
      website: optionalUrl.optional(),
    })
    .optional(),
  crdr: z.strictObject({ photoRequired: z.boolean().optional() }).optional(),
  certificate: z
    .strictObject({
      templateUrl: templateUrl.optional(),
      nameX: percent.optional(),
      nameY: percent.optional(),
      fontSize: z.number().min(8).max(200).optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #1a1a1a").optional(),
      idX: percent.optional(),
      idY: percent.optional(),
    })
    .optional(),
  selection: z
    .strictObject({
      crdr: z.number().int().min(0).max(10000).optional(),
      club: z.number().int().min(0).max(10000).optional(),
    })
    .optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
