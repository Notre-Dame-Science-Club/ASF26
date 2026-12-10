import { z } from "zod";
import { isFacebookUrl, isHttpUrl, normalizeBdPhone } from "../../utils/validators.js";
import { isStorageUrl } from "../../utils/uploadRules.js";

// Plan section 6.2. Every rule here is also checked in the browser, but only this file counts.

export const CLUB_CATEGORIES = [
  "Science & Technology",
  "Robotics & Engineering",
  "Programming & IT",
  "Business & Entrepreneurship",
  "Cultural & Creative",
  "Debate & Literature",
  "Other",
] as const;

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const email = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .toLowerCase()
    .max(120, `${label} is too long`)
    .pipe(z.email({ error: `${label} must be a valid email address` }));

const phone = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .transform((v, ctx) => {
      const n = normalizeBdPhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: `${label} must be a Bangladesh mobile number like 01XXXXXXXXX` });
      return n ?? "";
    });

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

const logo = z
  .string({ error: "A club logo is required" })
  .trim()
  .min(1, "A club logo is required")
  .max(300)
  .refine((v) => isStorageUrl(v, "club_logo"), "Logo must be uploaded through the form");

const website = z
  .string()
  .trim()
  .max(300, "Website link is too long")
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isHttpUrl(v), "Enter a link starting with http:// or https://");

// Whole numbers. Strings are refused: the form sends numbers.
const wholeNumber = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} is required` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be between ${min} and ${max}`)
    .max(max, `${label} must be between ${min} and ${max}`);

const optionalWhole = (label: string, min: number, max: number) =>
  wholeNumber(label, min, max).nullish().transform((v) => v ?? null);

export const clubApplicationSchema = z
  .strictObject({
    // Section A. Club information
    clubName: text("Club name", 2, 100),
    instituteName: text("Institute name", 2, 120),
    clubCategory: z.enum(CLUB_CATEGORIES, { error: "Choose a club category" }),
    categoryOther: optionalText(60, "Category"),
    logoUrl: logo,
    facebookPageUrl: z
      .string({ error: "Official Facebook page is required" })
      .trim()
      .min(1, "Official Facebook page is required")
      .max(300, "Facebook link is too long")
      .refine(isFacebookUrl, "Enter a facebook.com page link"),
    clubEmail: email("Club email"),
    location: text("Location", 2, 120),
    websiteUrl: website,

    // Section B. Representative (all four required)
    repName: text("Representative full name", 2, 80),
    repDesignation: text("Current designation", 2, 60),
    repEmail: email("Representative email"),
    repPhone: phone("Contact number"),

    // Section C. Participation and promotion
    participantsCount: wholeNumber("Number of participants", 1, 10000),
    promotionPlan: text("Promotion plan", 30, 1500),
    offlineBooth: z.boolean({ error: "Offline registration booth: choose Yes or No" }),
    socialPostsCount: wholeNumber("Number of social media posts", 0, 100),
    establishedYear: optionalWhole("Established year", 1900, 2026),
    memberCount: optionalWhole("Number of members", 0, 100000),
    previousExperience: optionalText(1000, "Previous promotional experience"),

    consentAccurate: z.literal(true, { error: "You must confirm the information is accurate and that you are authorised" }),
  })
  .superRefine((v, ctx) => {
    if (v.clubCategory === "Other" && !v.categoryOther) {
      ctx.addIssue({ code: "custom", path: ["categoryOther"], message: "Please specify the category" });
    }
    if (v.clubCategory !== "Other" && v.categoryOther) {
      ctx.addIssue({ code: "custom", path: ["categoryOther"], message: "Only fill this when the category is Other" });
    }
  });

export type ClubApplicationInput = z.infer<typeof clubApplicationSchema>;
