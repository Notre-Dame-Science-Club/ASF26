import { Schema, model } from "mongoose";

export const SETTINGS_KEY = "main";
export const PORTAL_KEYS = ["crdr", "club", "participant"] as const;
export type PortalKey = (typeof PORTAL_KEYS)[number];
export const PORTAL_STATUSES = ["coming_soon", "open", "closed"] as const;
export type PortalStatus = (typeof PORTAL_STATUSES)[number];

export const DEFAULT_FEST_TITLE = "Notre Dame Annual Science Festival 2026 & 36th GKC";
export const DEFAULT_FEST_START = new Date("2027-03-18T00:00:00+06:00");
export const DEFAULT_FEST_END = new Date("2027-03-20T23:59:59+06:00");

// One portal (settings.portals.crdr / .club / .participant). Plan section 4.
const portalPaths = () => ({
  status: { type: String, enum: PORTAL_STATUSES, default: "coming_soon" },
  opensAt: { type: Date, default: null },
  closesAt: { type: Date, default: null },
  message: { type: String, default: "", trim: true },
  updatedBy: { type: String, default: "", trim: true },
  updatedAt: { type: Date, default: null },
});

// The single settings document (key "main"). Plan section 11.
// Blocks marked "later" are stored for later steps; Step 1 does not expose them.
const settingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: SETTINGS_KEY },

    portals: {
      crdr: portalPaths(),
      club: portalPaths(),
      participant: portalPaths(),
    },

    fest: {
      title: { type: String, default: DEFAULT_FEST_TITLE },
      startAt: { type: Date, default: DEFAULT_FEST_START },
      endAt: { type: Date, default: DEFAULT_FEST_END },
      venue: { type: String, default: "Notre Dame College, Dhaka", trim: true },
      datesText: { type: String, default: "18, 19 and 20 March 2027", trim: true },
    },

    contact: {
      email: { type: String, default: "contact@ndscbd.net", trim: true },
      phone: { type: String, default: "", trim: true },
      whatsapp: { type: String, default: "", trim: true },
    },

    socials: {
      facebook: { type: String, default: "", trim: true },
      instagram: { type: String, default: "", trim: true },
      youtube: { type: String, default: "", trim: true },
      linkedin: { type: String, default: "", trim: true },
      website: { type: String, default: "", trim: true },
    },

    crdr: {
      photoRequired: { type: Boolean, default: true },
    },

    // Selection target per portal (Step 8 uses it).
    selection: {
      crdr: { type: Number, default: 100 },
      club: { type: Number, default: 0 },
    },

    // Step 9d: certificate template. Positions are PERCENT of the page (nameX = centre of the name from the left,
    // nameY = baseline from the top). fontSize is in points on an A4-landscape-wide page (842 pt) and scales with the page.
    certificate: {
      templateUrl: { type: String, default: "" },
      nameX: { type: Number, default: 50 },
      nameY: { type: Number, default: 55 },
      fontSize: { type: Number, default: 32 },
      color: { type: String, default: "#000000" },
      idX: { type: Number, default: 50 },
      idY: { type: Number, default: 95 },
    },

    // later (Step 14): general fee switch, off by default
    generalFee: {
      enabled: { type: Boolean, default: false },
      amount: { type: Number, default: 100 },
      exemptSegmentIds: { type: [String], default: [] },
      includes: { type: [String], default: [] },
    },

    // later (Step 14): About page media
    media: {
      promoVideoUrl: { type: String, default: "" },
      posterUrl: { type: String, default: "" },
    },
  },
  { timestamps: true, versionKey: false, minimize: false }
);

const Settings = model("Settings", settingsSchema, "settings");

export default Settings;
