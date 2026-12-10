import { z } from "zod";
import { DISTRICTS_BY_DIVISION, DR_DIVISIONS, divisionOfDistrict } from "../../utils/bdGeo.js";
import { isFacebookUrl, normalizeBdPhone } from "../../utils/validators.js";
import { isStorageUrl } from "../../utils/uploadRules.js";

// Plan sections 5.2 and Appendix A. Every rule here is also checked in the browser, but only this file counts.

export const INSTITUTION_TYPES = ["School", "College", "University"] as const;
export const GROUPS = ["Science", "Business Studies", "Humanities", "Other"] as const;
// Stored as keys; the labels are Below 50 | 50-100 | 100-200 | 200-500 | 500+.
export const REACH_BANDS = ["below_50", "50_100", "100_200", "200_500", "500_plus"] as const;
export const POSITION_WORDS = { cr: "Campus Representative (CR)", dr: "Divisional Representative (DR)" } as const;

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const phone = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .transform((v, ctx) => {
      const n = normalizeBdPhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: `${label} must be a Bangladesh mobile number like 01XXXXXXXXX` });
      return n ?? "";
    });

const facebook = z
  .string({ error: "Facebook profile link is required" })
  .trim()
  .max(300, "Facebook link is too long")
  .refine(isFacebookUrl, "Enter a facebook.com profile link");

// Optional text or empty string -> null.
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

const optionalPhone = z
  .string()
  .trim()
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = normalizeBdPhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "WhatsApp number must be a Bangladesh mobile number like 01XXXXXXXXX" });
    return n;
  });

const classLevel = z.string({ error: "Current class or level is required" }).trim().min(1, "Current class or level is required").max(40, "Too long");
const CLASS_RE = /^Class (?:[1-9]|1[0-2])$/;

const photo = z
  .string()
  .trim()
  .max(300)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isStorageUrl(v, "crdr_photo"), "Photo must be uploaded through the form");

const yesNo = (label: string) => z.boolean({ error: `${label}: choose Yes or No` });
const tick = (label: string) => z.literal(true, { error: `You must confirm: ${label}` });

const shared = {
  fullName: text("Full name", 2, 80),
  phone: phone("Phone number"),
  whatsapp: optionalPhone,
  facebookUrl: facebook,
  photoUrl: photo,
  institutionName: text("Institution name", 2, 120),
  institutionType: z.enum(INSTITUTION_TYPES, { error: "Choose School, College or University" }),
  classLevel,
  group: z.enum(GROUPS, { error: "Choose a group" }),
  district: text("District", 1, 40),
  hasVolunteered: yesNo("Previous volunteer experience"),
  experienceDescription: optionalText(1000, "Experience description"),
  hasEventExperience: yesNo("Science festival or competition experience"),
  reachBand: z.enum(REACH_BANDS, { error: "Choose how many students you can reach" }),
  promotionPlan: text("Promotion plan", 30, 1500),
  motivation: text("Your answer", 20, 1500),
  consentAccurate: tick("the information is accurate"),
  consentDuties: tick("you understand the duties"),
  consentPromote: tick("you will promote the festival and keep in touch"),
  consentGuidelines: tick("you will follow NDSC instructions"),
};

type Shared = { institutionType: string; classLevel: string };
// Class 1 to 12 for everyone; free text (for example "2nd year") only for College and University.
const checkClass = (v: Shared, ctx: z.RefinementCtx) => {
  if (v.institutionType === "School" && !CLASS_RE.test(v.classLevel)) {
    ctx.addIssue({ code: "custom", path: ["classLevel"], message: "Choose a class from Class 1 to Class 12" });
  }
};

const cr = z
  .strictObject({ position: z.literal("cr"), ...shared })
  .superRefine((v, ctx) => {
    checkClass(v, ctx);
    if (divisionOfDistrict(v.district) !== "Dhaka") {
      ctx.addIssue({ code: "custom", path: ["district"], message: "A CR institution must be in a district of Dhaka Division" });
    }
  });

const dr = z
  .strictObject({
    position: z.literal("dr"),
    division: z.enum(DR_DIVISIONS as [string, ...string[]], { error: "Choose one of the seven divisions outside Dhaka" }),
    ...shared,
    drParticipationPlan: text("Your answer", 20, 1500),
  })
  .superRefine((v, ctx) => {
    checkClass(v, ctx);
    if (!DISTRICTS_BY_DIVISION[v.division]?.includes(v.district)) {
      ctx.addIssue({ code: "custom", path: ["district"], message: "This district does not belong to the chosen division" });
    }
  });

export const crdrApplicationSchema = z.discriminatedUnion("position", [cr, dr], { error: "Choose CR or DR" });
export type CrdrApplicationInput = z.infer<typeof crdrApplicationSchema>;
