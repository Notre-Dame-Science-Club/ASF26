import { Schema, model, type InferSchemaType } from "mongoose";

const formFieldSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },

    label: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: ["text", "textarea", "number", "select"],
      default: "text",
    },

    required: {
      type: Boolean,
      default: false,
    },

    options: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

// Step 10 (Appendix E, structural list).
export const registrationModes = ["web", "invite", "onspot"] as const;
export const eventModes = ["online", "onsite"] as const;
export const submissionKinds = ["file", "link", "none"] as const;

const categorySchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, trim: true, default: "" },
    range: { type: String, trim: true, default: "" },
    classes: { type: [String], default: [] },
  },
  { _id: false }
);

const roundSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, trim: true, default: "" },
    mode: { type: String, enum: eventModes, default: "onsite" },
    requiresSubmission: { type: Boolean, default: false },
    eligibility: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const stageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    text: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const subSegmentSchema = new Schema(
  {
   segmentName: {
      type: String,
      required: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    registrationFee: {
      type: Number,
      required: true,
      min: 0,
    },

    // per_registration: one fee for the whole registration. per_head: fee x team size (Hunt the Hidden).
    feeMode: {
      type: String,
      enum: ["per_registration", "per_head"],
      default: "per_registration",
    },

    // true: every team member must have the same gender as the team leader.
    sameGender: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    registrationStart: {
      type: Date,
    },

    registrationEnd: {
      type: Date,
    },

    applicabilityTags: {
      type: [String],
      default: [],
    },

    registrationType: {
      type: String,
      enum: ["solo", "team", "both"],
      default: "solo",
    },

    teamMin: {
      type: Number,
      default: 1,
      min: 1,
    },

    teamMax: {
      type: Number,
      default: 1,
      min: 1,
    },

    capacity: {
      type: Number,
      min: 1,
    },

    formFields: {
      type: [formFieldSchema],
      default: [],
    },

    // ---- Step 10: structural fields (Appendix E). All optional so old documents keep working. ----
    // Stable key from asf-client/src/data/events.js (id), for example "hunt-the-hidden". Never changes.
    slug: { type: String, trim: true, lowercase: true },
    // Reference to the Segment (segmentName stays during the migration).
    segment: { type: Schema.Types.ObjectId, ref: "Segment" },
    kind: { type: String, enum: ["event", "group"], default: "event" },
    // Events that share a groupName are shown together (the five Fr. Timm tracks). Fixes defect 5.
    groupName: { type: String, trim: true },
    // web = normal website registration, invite = invitation only, onspot = registration at the festival.
    registrationMode: { type: String, enum: registrationModes, default: "web" },
    mode: { type: String, enum: eventModes, default: "onsite" },
    // "institution": all team members must be from the same school or college (the only rule today).
    teamScope: { type: String, enum: ["institution", "none"], default: "institution" },
    // Class lists per category. Empty = no class limit (Old School Quiz). The server check uses
    // applicabilityTags; when those are empty it falls back to the union of these classes.
    categories: { type: [categorySchema], default: [] },
    prizeType: { type: String, enum: ["crest", "money"], default: "crest" },
    prizeAmounts: {
      first: { type: Number, min: 0 },
      second: { type: Number, min: 0 },
      third: { type: Number, min: 0 },
    },
    prizePlaces: { type: Number, min: 1, max: 3, default: 3 },
    podiums: { type: Number, min: 1, default: 1 },
    feeExempt: { type: Boolean, default: false },
    // Step 14A (plan v5 D18): a CONFIRMED registration here gives every member a free Full Pass.
    // Set to true for Project Expo (3 events, incl. their Online Divisional Round), Wall Magazine and Scrapbook
    // by scripts/backfill-pass-flags.ts and by seed-content. coveredByFullPass: a Full Pass holder pays no event fee.
    grantsFullPass: { type: Boolean, default: false },
    coveredByFullPass: { type: Boolean, default: false },
    // Shown on the public site. Independent of isActive (registration allowed).
    isVisible: { type: Boolean, default: true },
    // Soft delete: hidden everywhere, registrations are kept.
    deletedAt: { type: Date, default: null },
    submissionKind: { type: String, enum: submissionKinds, default: "none" },
    rounds: { type: [roundSchema], default: [] },

    // ---- Step 11: content fields (Appendix E, "content" list). Shown on the public pages. ----
    // Part after the colon in titles such as "Sci-Lens: Documentary & Videography".
    subtitle: { type: String, trim: true, default: "" },
    // Position inside its segment (1, 2, 3 ...). The admin reorders by drag and drop.
    order: { type: Number, default: 0 },
    about: { type: String, trim: true, default: "" },
    // Short line such as "Offline (On-Site), two rounds: Preliminary and Final".
    roundsText: { type: String, trim: true, default: "" },
    stages: { type: [stageSchema], default: [] },
    language: { type: String, trim: true, default: "" },
    notice: { type: String, trim: true, default: "" },
    // Materials policy (Columna Pontis and Ovum Scutum only).
    policy: { type: String, trim: true, default: "" },
    // Note of one Fr. Timm track (a track is its own sub-segment; the group event shows them as children).
    note: { type: String, trim: true, default: "" },
    syllabus: { type: [String], default: [] },
    submissionProcess: { type: [String], default: [] },
    submissionDeadline: { type: String, trim: true, default: "" },
    // Labels of the links a participant must give (Webpage Design: live URL, repository, video).
    submissionLinks: { type: [String], default: [] },
    bring: { type: String, trim: true, default: "" },
    prohibited: { type: String, trim: true, default: "" },
    provided: { type: String, trim: true, default: "" },
    judging: { type: String, trim: true, default: "" },
    rules: { type: [String], default: [] },
    // Picture of this event (event page). Separate from the segment logo (Segment.logoUrl).
    imageUrl: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
  }
);

subSegmentSchema.index({ segmentName: 1, name: 1 }, { unique: true });
subSegmentSchema.index({ segmentName: 1, order: 1 });
// Unique only for documents that have a slug (old documents get one from the backfill script).
subSegmentSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { slug: { $type: "string" } } }
);

export type SubSegmentDocument = InferSchemaType<typeof subSegmentSchema>;

const SubSegment = model<SubSegmentDocument>(
  "SubSegment",
  subSegmentSchema,
  "sub_segments"
);

export default SubSegment;
