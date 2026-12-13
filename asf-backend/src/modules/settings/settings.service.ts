import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import {
  computePortalChange,
  getPortalState,
  type EffectiveState,
  type PortalAction,
  type PortalChange,
} from "../../utils/portalState.js";
import Settings, {
  DEFAULT_FEST_END,
  DEFAULT_FEST_START,
  DEFAULT_FEST_TITLE,
  PORTAL_KEYS,
  SETTINGS_KEY,
  type PortalKey,
} from "../../models/settings.model.js";
import type { UpdateSettingsInput } from "./settings.validation.js";
import { gatewayStatus } from "../payments/bkash/client.js";
import { publicPassInfo, readOfferSettings, readPassSettings, readPaymentSettings } from "../passes/passes.service.js";

// ---- Reading ---------------------------------------------------------------

type SettingsLean = Record<string, any>; // lean document; fields are normalised on read

/** Returns the single settings document, creating it with defaults on first use. */
export const getSettingsDoc = async (): Promise<SettingsLean> => {
  const found = await Settings.findOne({ key: SETTINGS_KEY }).lean();
  if (found) return found as SettingsLean;

  try {
    await Settings.create({ key: SETTINGS_KEY });
  } catch (error) {
    // Two first requests at once: the unique index lets one win. Anything else is real.
    const dup = typeof error === "object" && error !== null && (error as { code?: number }).code === 11000;
    if (!dup) throw error;
  }

  const created = await Settings.findOne({ key: SETTINGS_KEY }).lean();
  if (!created) throw new AppError("Settings are not available", 500, "SETTINGS_UNAVAILABLE");
  return created as SettingsLean;
};

const asDate = (v: unknown): Date | null => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const readPortal = (doc: SettingsLean, key: PortalKey): PortalChange & {
  updatedBy: string;
  updatedAt: Date | null;
} => {
  const p = doc.portals?.[key] ?? {};
  const status = p.status === "open" || p.status === "closed" ? p.status : "coming_soon";
  return {
    status,
    opensAt: asDate(p.opensAt),
    closesAt: asDate(p.closesAt),
    message: typeof p.message === "string" ? p.message : "",
    updatedBy: typeof p.updatedBy === "string" ? p.updatedBy : "",
    updatedAt: asDate(p.updatedAt),
  };
};

export interface PortalView {
  state: EffectiveState;
  status: PortalChange["status"];
  opensAt: string | null;
  closesAt: string | null;
  message: string;
  updatedBy: string;
  updatedAt: string | null;
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

export const portalView = (doc: SettingsLean, key: PortalKey, now: Date): PortalView => {
  const p = readPortal(doc, key);
  return {
    state: getPortalState(p, now),
    status: p.status,
    opensAt: iso(p.opensAt),
    closesAt: iso(p.closesAt),
    message: p.message,
    updatedBy: p.updatedBy,
    updatedAt: iso(p.updatedAt),
  };
};

/** Effective state of one portal using the SERVER clock (used by requirePortalOpen). */
export const loadPortalState = async (key: PortalKey): Promise<EffectiveState> => {
  const doc = await getSettingsDoc();
  return getPortalState(readPortal(doc, key), new Date());
};

// ---- Public output ---------------------------------------------------------

/** GET /api/portals: the three effective states. Nothing private. */
export const getPublicPortals = async () => {
  const doc = await getSettingsDoc();
  const now = new Date();
  const pick = (key: PortalKey) => {
    const v = portalView(doc, key, now);
    return { state: v.state, opensAt: v.opensAt, closesAt: v.closesAt, message: v.message };
  };
  return {
    serverTime: now.toISOString(),
    portals: { crdr: pick("crdr"), club: pick("club"), participant: pick("participant") },
  };
};

/** GET /api/settings/public: keeps the v2 keys the home countdown reads. */
export const getPublicSettings = async () => {
  const doc = await getSettingsDoc();
  const now = new Date();
  const participant = portalView(doc, "participant", now);

  return {
    // v2 keys, derived from portals.participant
    registrationOpensAt: participant.opensAt,
    registrationClosesAt: participant.closesAt,
    registrationOpenGlobally: participant.state !== "closed",
    festStartAt: (asDate(doc.fest?.startAt) ?? DEFAULT_FEST_START).toISOString(),
    festEndAt: (asDate(doc.fest?.endAt) ?? DEFAULT_FEST_END).toISOString(),
    // content
    title: doc.fest?.title || DEFAULT_FEST_TITLE,
    venue: doc.fest?.venue ?? "",
    datesText: doc.fest?.datesText ?? "",
    contact: {
      email: doc.contact?.email ?? "",
      phone: doc.contact?.phone ?? "",
      whatsapp: doc.contact?.whatsapp ?? "",
    },
    socials: {
      facebook: doc.socials?.facebook ?? "",
      instagram: doc.socials?.instagram ?? "",
      youtube: doc.socials?.youtube ?? "",
      linkedin: doc.socials?.linkedin ?? "",
      website: doc.socials?.website ?? "",
    },
    // Step 14A: passes (computed salesOpen / soldOut), payment mode and the T-shirt offer only when visible.
    ...(await publicPassInfo(doc)),
  };
};

// ---- Admin output ----------------------------------------------------------

const adminSettingsView = (doc: SettingsLean, now: Date) => ({
  portals: {
    crdr: portalView(doc, "crdr", now),
    club: portalView(doc, "club", now),
    participant: portalView(doc, "participant", now),
  },
  fest: {
    title: doc.fest?.title || DEFAULT_FEST_TITLE,
    startAt: iso(asDate(doc.fest?.startAt) ?? DEFAULT_FEST_START),
    endAt: iso(asDate(doc.fest?.endAt) ?? DEFAULT_FEST_END),
    venue: doc.fest?.venue ?? "",
    datesText: doc.fest?.datesText ?? "",
  },
  contact: {
    email: doc.contact?.email ?? "",
    phone: doc.contact?.phone ?? "",
    whatsapp: doc.contact?.whatsapp ?? "",
  },
  socials: {
    facebook: doc.socials?.facebook ?? "",
    instagram: doc.socials?.instagram ?? "",
    youtube: doc.socials?.youtube ?? "",
    linkedin: doc.socials?.linkedin ?? "",
    website: doc.socials?.website ?? "",
  },
  crdr: { photoRequired: doc.crdr?.photoRequired !== false },
  selection: { crdr: doc.selection?.crdr ?? 100, club: doc.selection?.club ?? 0 },
  passes: readPassSettings(doc),
  payments: readPaymentSettings(doc),
  offers: readOfferSettings(doc),
  certificate: {
    templateUrl: doc.certificate?.templateUrl ?? "",
    nameX: doc.certificate?.nameX ?? 50,
    nameY: doc.certificate?.nameY ?? 55,
    fontSize: doc.certificate?.fontSize ?? 32,
    color: doc.certificate?.color ?? "#000000",
    idX: doc.certificate?.idX ?? 50,
    idY: doc.certificate?.idY ?? 95,
  },
  serverTime: now.toISOString(),
});

export const getAdminSettings = async () => adminSettingsView(await getSettingsDoc(), new Date());

// ---- Admin changes ---------------------------------------------------------

/** PATCH /api/admin/portals/:key. Applies one action and writes the audit entry. */
export const applyPortalAction = async (
  key: PortalKey,
  input: PortalAction,
  actorEmail: string
): Promise<PortalView> => {
  if (!PORTAL_KEYS.includes(key)) throw new AppError("Unknown portal", 404, "PORTAL_UNKNOWN");

  const now = new Date();
  const doc = await getSettingsDoc();
  const beforeView = portalView(doc, key, now);
  const change = computePortalChange(readPortal(doc, key), input, now);

  await Settings.updateOne(
    { key: SETTINGS_KEY },
    {
      $set: {
        [`portals.${key}.status`]: change.status,
        [`portals.${key}.opensAt`]: change.opensAt,
        [`portals.${key}.closesAt`]: change.closesAt,
        [`portals.${key}.message`]: change.message,
        [`portals.${key}.updatedBy`]: actorEmail,
        [`portals.${key}.updatedAt`]: now,
      },
    }
  );

  const afterView = portalView(await getSettingsDoc(), key, now);
  await audit(actorEmail, `portal.${input.action}`, "portal", key, beforeView, afterView);
  return afterView;
};

const getPath = (obj: SettingsLean, path: string): unknown =>
  path.split(".").reduce<any>((o, k) => (o == null ? undefined : o[k]), obj);

/** PATCH /api/admin/settings. Only the fields in UpdateSettingsInput can change. */
export const updateAdminSettings = async (input: UpdateSettingsInput, actorEmail: string) => {
  const now = new Date();
  const doc = await getSettingsDoc();

  const set: Record<string, unknown> = {};
  const add = (prefix: string, block: Record<string, unknown> | undefined) => {
    if (!block) return;
    for (const [k, v] of Object.entries(block)) {
      if (v !== undefined) set[`${prefix}.${k}`] = v;
    }
  };
  add("fest", input.fest);
  add("contact", input.contact);
  add("socials", input.socials);
  add("crdr", input.crdr);
  add("selection", input.selection);
  add("certificate", input.certificate);
  add("passes.full", input.passes?.full);
  add("passes.limited", input.passes?.limited);
  add("payments", input.payments ? { activeMode: input.payments.activeMode } : undefined);
  add("payments.manual", input.payments?.manual);
  add("payments.gateway", input.payments?.gateway);
  add("offers", input.offers);

  if (Object.keys(set).length === 0) {
    throw new AppError("Nothing to update", 400, "NOTHING_TO_UPDATE");
  }

  const mode = input.payments?.activeMode;
  if ((mode === "manual" || mode === "both") && !(input.payments?.manual?.number || (await getSettingsDoc()).payments?.manual?.number)) {
    throw new AppError("Add the receiving bKash number first", 400, "VALIDATION_FAILED");
  }

  // The gateway can only be switched on when bKash is configured (credentials in Vercel, or the mock off production).
  if ((mode === "gateway" || mode === "both") && !gatewayStatus().usable) {
    throw new AppError(`bKash gateway is not ready: ${gatewayStatus().problem}`, 400, "GATEWAY_NOT_READY");
  }

  // Festival start must stay before festival end (checked on the final values).
  if (input.fest?.startAt || input.fest?.endAt) {
    const start = input.fest.startAt ?? asDate(doc.fest?.startAt) ?? DEFAULT_FEST_START;
    const end = input.fest.endAt ?? asDate(doc.fest?.endAt) ?? DEFAULT_FEST_END;
    if (start.getTime() >= end.getTime()) {
      throw new AppError("The festival start must be before the festival end", 400, "INVALID_DATE");
    }
  }

  // Full Pass sale window must make sense on the final values.
  if (input.passes?.full?.opensAt !== undefined || input.passes?.full?.closesAt !== undefined) {
    const o = input.passes.full.opensAt !== undefined ? input.passes.full.opensAt : asDate(doc.passes?.full?.opensAt);
    const c = input.passes.full.closesAt !== undefined ? input.passes.full.closesAt : asDate(doc.passes?.full?.closesAt);
    if (o && c && o.getTime() >= c.getTime()) {
      throw new AppError("Full Pass sales must open before they close", 400, "INVALID_DATE");
    }
  }
  if (input.passes?.full?.enabled === true && (input.passes.full.fee ?? doc.passes?.full?.fee ?? 0) <= 0) {
    throw new AppError("Set the Full Pass fee before enabling it", 400, "PASS_FEE_REQUIRED");
  }

  const before: Record<string, unknown> = {};
  for (const path of Object.keys(set)) before[path] = getPath(doc, path) ?? null;

  await Settings.updateOne({ key: SETTINGS_KEY }, { $set: set });

  await audit(actorEmail, "settings.update", "settings", SETTINGS_KEY, before, set);
  return adminSettingsView(await getSettingsDoc(), now);
};
