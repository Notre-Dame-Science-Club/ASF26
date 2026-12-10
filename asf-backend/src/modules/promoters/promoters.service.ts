import { isValidObjectId } from "mongoose";
import Application from "../../models/application.model.js";
import ReferralCode from "../../models/referralCode.model.js";
import ReferralRecord from "../../models/referralRecord.model.js";
import User from "../../models/user.model.js";
import Notification from "../../models/notification.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { enqueueEmail } from "../../mail/queue.js";
import config from "../../config/env.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { buildCertificatePdf, certificateId, certificateSettingsFrom } from "./certificate.js";
import { countsForCode, recomputeCredit, type PromoKind } from "./credits.service.js";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const baseUrl = () => (process.env.APP_URL || config.client_urls[0] || "").replace(/\/+$/, "");
const kindOfPortal = (portal: string): PromoKind => (portal === "club" ? "club" : "crdr");

export interface Actor { email: string; uid: string }

// ---------------------------------------------------------------- promoter side (signed-in promoter)

const recognitionView = (a: { recognition?: Record<string, unknown> | null }) => ({
  certificateIssued: a.recognition?.certificateIssued === true,
  tshirt: a.recognition?.tshirt === true,
  shoutout: a.recognition?.shoutout === true,
  note: str(a.recognition?.note),
});

const promoterBlock = async (portal: "crdr" | "club", uid: string, certificateReady: boolean) => {
  const app = await Application.findOne({ portal, firebaseUid: uid }).lean();
  if (!app) return null;
  const base = {
    portal,
    applicationCode: app.applicationCode,
    type: app.applicationType,
    status: app.applicationStatus,
    name: portal === "club" ? str(app.clubName) : str(app.name),
    promo: null as null | { code: string; isActive: boolean; kind: PromoKind; shareLink: string; signedUp: number; credited: number },
    recognition: null as null | ReturnType<typeof recognitionView>,
    certificateAvailable: false,
  };
  if (app.applicationStatus !== "approved") return base;

  const row = await ReferralCode.findOne({ applicationId: app._id }).lean();
  if (row) {
    const kind = (row.kind ?? kindOfPortal(portal)) as PromoKind;
    const counts = await countsForCode(row.code, kind, row._id);
    base.promo = { code: row.code, isActive: row.isActive, kind, shareLink: `${baseUrl()}/signup?code=${row.code}`, ...counts };
  }
  base.recognition = recognitionView(app);
  base.certificateAvailable = base.recognition.certificateIssued && certificateReady;
  return base;
};

/** GET /api/promoters/me. Both blocks are null when the account never applied to that portal. */
export const getMyPromoter = async (uid: string) => {
  const settings = certificateSettingsFrom(await getSettingsDoc());
  const ready = Boolean(settings.templateUrl);
  const [crdr, club] = await Promise.all([promoterBlock("crdr", uid, ready), promoterBlock("club", uid, ready)]);
  return { crdr, club };
};

const portalParam = (v: unknown): "crdr" | "club" => {
  if (v === "crdr" || v === "club") return v;
  throw new AppError("portal must be crdr or club", 400, "VALIDATION_FAILED");
};

/**
 * GET /api/promoters/me/credits. Credited participants: name, institution, class, date. NEVER email or phone.
 */
export const getMyCredits = async (uid: string, portalInput: unknown, pageInput: unknown) => {
  const portal = portalParam(portalInput);
  const page = Math.max(1, Number.parseInt(String(pageInput ?? "1"), 10) || 1);
  const limit = 50;
  const app = await Application.findOne({ portal, firebaseUid: uid }, { applicationStatus: 1 }).lean();
  if (!app) throw new AppError("No application found for this portal", 404, "NO_APPLICATION");
  const row = await ReferralCode.findOne({ applicationId: app._id }).lean();
  if (!row) return { items: [], total: 0, page, limit };

  const filter = { referralCodeId: row._id, status: "counted" as const };
  const [total, records] = await Promise.all([
    ReferralRecord.countDocuments(filter),
    ReferralRecord.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  const users = await User.find({ email: { $in: records.map((r) => r.participantEmail) } }, { email: 1, name: 1, studentClass: 1, institution: 1 })
    .populate("institution", "name").lean();
  const byEmail = new Map(users.map((u) => [u.email, u]));
  const items = records.map((r) => {
    const u = byEmail.get(r.participantEmail);
    return {
      name: u?.name ?? "Participant",
      institution: (u?.institution as { name?: string } | null | undefined)?.name ?? "",
      studentClass: u?.studentClass ?? "",
      date: r.createdAt,
    };
  });
  return { items, total, page, limit };
};

/** GET /api/promoters/me/certificate.pdf?portal= : only when the admin flag is set. */
export const getMyCertificate = async (uid: string, portalInput: unknown) => {
  const portal = portalParam(portalInput);
  const app = await Application.findOne({ portal, firebaseUid: uid }).lean();
  if (!app || app.applicationStatus !== "approved") throw new AppError("No approved application found", 404, "NO_APPLICATION");
  if (app.recognition?.certificateIssued !== true) {
    throw new AppError("Your certificate has not been issued yet.", 403, "CERT_NOT_ISSUED");
  }
  const settings = certificateSettingsFrom(await getSettingsDoc());
  const name = portal === "club" ? str(app.clubName) : str(app.name);
  const bytes = await buildCertificatePdf({ name, certId: certificateId(app.applicationCode), settings });
  return { bytes, fileName: `certificate-${app.applicationCode}.pdf` };
};

// ---------------------------------------------------------------- admin side

export interface PromoterFilter {
  kind?: PromoKind | undefined;
  division?: string | undefined;
  q?: string | undefined;
  minCredits?: number | undefined;
  certificate?: "yes" | "no" | undefined;
  sort?: "credited" | "signedUp" | "name" | "code" | undefined;
}

export interface PromoterRow {
  applicationId: string; applicationCode: string; portal: "crdr" | "club"; kind: PromoKind; type: string;
  name: string; clubName: string; institution: string; division: string; district: string;
  email: string; code: string; codeActive: boolean; applicationStatus: string;
  signedUp: number; credited: number; voided: number;
  recognition: ReturnType<typeof recognitionView>; isTestData: boolean;
}

/**
 * All promoters (one row per promo code). There are at most a few hundred, so this builds the rows in memory
 * from three small queries instead of per-row lookups.
 */
export const buildPromoterRows = async (f: PromoterFilter): Promise<PromoterRow[]> => {
  const codes = await ReferralCode.find(f.kind ? { kind: f.kind } : {}).lean();
  if (!codes.length) return [];
  const apps = await Application.find({ _id: { $in: codes.map((c) => c.applicationId) } }).lean();
  const appById = new Map(apps.map((a) => [String(a._id), a]));

  const [creditedAgg, voidAgg, crdrAgg, clubAgg] = await Promise.all([
    ReferralRecord.aggregate([{ $match: { status: "counted" } }, { $group: { _id: "$referralCodeId", n: { $sum: 1 } } }]),
    ReferralRecord.aggregate([{ $match: { status: "void" } }, { $group: { _id: "$referralCodeId", n: { $sum: 1 } } }]),
    User.aggregate([{ $match: { "referredBy.crdr": { $type: "string" } } }, { $group: { _id: "$referredBy.crdr", n: { $sum: 1 } } }]),
    User.aggregate([{ $match: { "referredBy.club": { $type: "string" } } }, { $group: { _id: "$referredBy.club", n: { $sum: 1 } } }]),
  ]);
  const credited = new Map(creditedAgg.map((r) => [String(r._id), r.n as number]));
  const voided = new Map(voidAgg.map((r) => [String(r._id), r.n as number]));
  const signed = { crdr: new Map(crdrAgg.map((r) => [String(r._id), r.n as number])), club: new Map(clubAgg.map((r) => [String(r._id), r.n as number])) };

  const q = f.q?.trim().toLowerCase();
  let rows: PromoterRow[] = [];
  for (const c of codes) {
    const a = appById.get(String(c.applicationId));
    if (!a) continue;
    const kind = (c.kind ?? kindOfPortal(a.portal)) as PromoKind;
    rows.push({
      applicationId: String(a._id), applicationCode: a.applicationCode, portal: a.portal, kind, type: a.applicationType,
      name: str(a.name), clubName: str(a.clubName), institution: str(a.institutionName),
      division: str(a.division), district: str(a.district), email: a.email,
      code: c.code, codeActive: c.isActive, applicationStatus: a.applicationStatus,
      signedUp: signed[kind].get(c.code) ?? 0, credited: credited.get(String(c._id)) ?? 0, voided: voided.get(String(c._id)) ?? 0,
      recognition: recognitionView(a), isTestData: a.isTestData === true,
    });
  }

  if (f.division) rows = rows.filter((r) => r.division === f.division);
  if (typeof f.minCredits === "number") rows = rows.filter((r) => r.credited >= f.minCredits!);
  if (f.certificate) rows = rows.filter((r) => r.recognition.certificateIssued === (f.certificate === "yes"));
  if (q) {
    rows = rows.filter((r) => [r.name, r.clubName, r.email, r.code, r.applicationCode, r.institution].some((x) => x.toLowerCase().includes(q)));
  }
  const by = f.sort ?? "credited";
  rows.sort((a, b) => {
    if (by === "name") return (a.clubName || a.name).localeCompare(b.clubName || b.name);
    if (by === "code") return a.applicationCode.localeCompare(b.applicationCode);
    if (by === "signedUp") return b.signedUp - a.signedUp || b.credited - a.credited;
    return b.credited - a.credited || b.signedUp - a.signedUp || a.applicationCode.localeCompare(b.applicationCode);
  });
  return rows;
};

export const listPromoters = async (f: PromoterFilter, pageInput: unknown, limitInput: unknown) => {
  const rows = await buildPromoterRows(f);
  const page = Math.max(1, Number.parseInt(String(pageInput ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(limitInput ?? "50"), 10) || 50));
  const totals = rows.reduce((t, r) => ({ promoters: t.promoters + 1, signedUp: t.signedUp + r.signedUp, credited: t.credited + r.credited }), { promoters: 0, signedUp: 0, credited: 0 });
  return { items: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit, totals };
};

const csvCell = (v: unknown) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // spreadsheet formula injection
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export const promotersCsv = async (f: PromoterFilter) => {
  const rows = await buildPromoterRows(f);
  const head = ["Rank", "Application ID", "Portal", "Type", "Name", "Club", "Institution", "Division", "District", "Email", "Promo code", "Code active", "Signed up", "Credited", "Voided credits", "Certificate", "T-shirt", "Shout-out", "Note", "Test data"];
  const lines = [head.map(csvCell).join(",")];
  rows.forEach((r, i) => lines.push([
    i + 1, r.applicationCode, r.portal, r.type, r.name, r.clubName, r.institution, r.division, r.district, r.email, r.code,
    r.codeActive ? "yes" : "no", r.signedUp, r.credited, r.voided,
    r.recognition.certificateIssued ? "yes" : "no", r.recognition.tshirt ? "yes" : "no", r.recognition.shoutout ? "yes" : "no", r.recognition.note, r.isTestData ? "yes" : "no",
  ].map(csvCell).join(",")));
  return { csv: `\uFEFF${lines.join("\r\n")}\r\n`, count: rows.length };
};

/** Admin view of one promoter's records, including void ones, with participant email (admins only). */
export const adminCreditsFor = async (applicationId: string) => {
  if (!isValidObjectId(applicationId)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  const row = await ReferralCode.findOne({ applicationId }).lean();
  if (!row) return { code: null, items: [] };
  const records = await ReferralRecord.find({ referralCodeId: row._id }).sort({ createdAt: -1 }).limit(500).lean();
  const users = await User.find({ email: { $in: records.map((r) => r.participantEmail) } }, { email: 1, name: 1, studentClass: 1, institution: 1 }).populate("institution", "name").lean();
  const byEmail = new Map(users.map((u) => [u.email, u]));
  return {
    code: row.code,
    items: records.map((r) => {
      const u = byEmail.get(r.participantEmail);
      return {
        id: String(r._id), status: r.status, voidReason: r.voidReason, voidedBy: r.voidedBy, voidedAt: r.voidedAt,
        adminVoided: Boolean(r.voidedBy), participantEmail: r.participantEmail, name: u?.name ?? "",
        institution: (u?.institution as { name?: string } | null | undefined)?.name ?? "", studentClass: u?.studentClass ?? "", date: r.createdAt,
      };
    }),
  };
};

export const voidCredit = async (recordId: string, reason: string, actor: Actor) => {
  if (!isValidObjectId(recordId)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  const rec = await ReferralRecord.findById(recordId);
  if (!rec) throw new AppError("Credit not found", 404, "NOT_FOUND");
  if (rec.status === "void" && rec.voidedBy) return { id: recordId, status: "void", unchanged: true };
  const before = { status: rec.status, voidReason: rec.voidReason };
  rec.status = "void"; rec.voidReason = reason; rec.voidedBy = actor.email; rec.voidedAt = new Date();
  await rec.save();
  await audit(actor.email, "credit.void", "referral_record", recordId, before, { status: "void", reason, participant: rec.participantEmail });
  return { id: recordId, status: "void", unchanged: false };
};

/** Removes an admin void. The credit comes back only if the participant still has a confirmed registration. */
export const restoreCredit = async (recordId: string, actor: Actor) => {
  if (!isValidObjectId(recordId)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  const rec = await ReferralRecord.findById(recordId);
  if (!rec) throw new AppError("Credit not found", 404, "NOT_FOUND");
  if (!rec.voidedBy) return { id: recordId, status: rec.status, unchanged: true };
  rec.voidedBy = "";
  await rec.save();
  await recomputeCredit(rec.participantEmail);
  const after = await ReferralRecord.findById(recordId).lean();
  await audit(actor.email, "credit.restore", "referral_record", recordId, { status: "void" }, { status: after?.status });
  return { id: recordId, status: after?.status ?? "void", unchanged: false };
};

export interface RecognitionPatch { certificateIssued?: boolean; tshirt?: boolean; shoutout?: boolean; note?: string; sendEmail?: boolean }

/** Sets the recognition flags of one approved promoter. The certificate_ready email goes out once. */
export const setRecognition = async (applicationId: string, patch: RecognitionPatch, actor: Actor) => {
  if (!isValidObjectId(applicationId)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  const app = await Application.findById(applicationId);
  if (!app) throw new AppError("Application not found", 404, "NOT_FOUND");
  if (app.applicationStatus !== "approved") throw new AppError("Only approved promoters have recognition", 409, "NOT_APPROVED");

  const before = recognitionView(app);
  const set: Record<string, unknown> = {};
  // Only values that really differ are written, so repeating the same request changes nothing.
  if (patch.certificateIssued !== undefined && patch.certificateIssued !== before.certificateIssued) set["recognition.certificateIssued"] = patch.certificateIssued;
  if (patch.tshirt !== undefined && patch.tshirt !== before.tshirt) set["recognition.tshirt"] = patch.tshirt;
  if (patch.shoutout !== undefined && patch.shoutout !== before.shoutout) set["recognition.shoutout"] = patch.shoutout;
  if (patch.note !== undefined && patch.note !== before.note) set["recognition.note"] = patch.note;

  let emailQueued = false;
  const becomesIssued = patch.certificateIssued === true && before.certificateIssued === false;
  const shouldMail = patch.certificateIssued === true && patch.sendEmail !== false && !app.recognition?.certificateNotifiedAt && !app.isTestData;
  if (shouldMail) set["recognition.certificateNotifiedAt"] = new Date();

  if (Object.keys(set).length === 0) return { applicationId, recognition: before, changed: false, emailQueued: false };

  // The email is claimed first with a conditional update, so two parallel calls cannot both send it.
  const claim = shouldMail
    ? await Application.updateOne({ _id: app._id, "recognition.certificateNotifiedAt": null }, { $set: set })
    : await Application.updateOne({ _id: app._id }, { $set: set });
  const claimed = claim.modifiedCount > 0;
  if (shouldMail && !claimed) {
    delete set["recognition.certificateNotifiedAt"];
    await Application.updateOne({ _id: app._id }, { $set: set });
  }

  if (shouldMail && claimed) {
    const club = app.portal === "club";
    const to = club ? str(app.clubEmail) : app.email;
    const repEmail = str((app.profile as { repEmail?: string } | undefined)?.repEmail).toLowerCase();
    const cc = club && repEmail && repEmail !== to.toLowerCase() ? [repEmail] : [];
    const dashboardUrl = `${baseUrl()}${club ? "/club/dashboard" : "/cr-dr/dashboard"}`;
    try {
      await enqueueEmail({
        templateKey: "certificate_ready", to, cc, toName: club ? str(app.clubName) : app.name,
        vars: { name: club ? str(app.clubName) : app.name, applicationCode: app.applicationCode, dashboardUrl },
        relatedType: "application", relatedId: String(app._id),
      });
      emailQueued = true;
    } catch (error) { console.error("certificate_ready email could not be queued", error); }
  }
  if (becomesIssued && !app.isTestData) {
    await Notification.create({
      userEmail: app.email, title: "Your certificate is ready",
      message: "You can download your certificate from your dashboard.", type: "application",
      relatedId: app._id, relatedCollection: "applications",
    }).catch((e) => console.error("certificate notification failed", e));
  }

  const after = recognitionView((await Application.findById(app._id, { recognition: 1 }).lean()) ?? app);
  await audit(actor.email, "promoter.recognition", "application", String(app._id), before, after);
  return { applicationId, recognition: after, changed: true, emailQueued };
};

export interface BulkRecognitionInput extends RecognitionPatch { ids?: string[] | undefined; filter?: PromoterFilter | undefined; dryRun?: boolean | undefined }

/** Same patch for many promoters: a list of ids, or everyone matching a filter (for example kind club, minCredits 5). */
export const bulkRecognition = async (input: BulkRecognitionInput, actor: Actor) => {
  const ids = input.ids ?? (await buildPromoterRows(input.filter ?? {})).filter((r) => r.applicationStatus === "approved").map((r) => r.applicationId);
  if (ids.length > 300) throw new AppError("Too many promoters in one request (max 300). Narrow the filter.", 400, "BULK_TOO_LARGE");
  const patch: RecognitionPatch = { ...(input.certificateIssued !== undefined ? { certificateIssued: input.certificateIssued } : {}), ...(input.tshirt !== undefined ? { tshirt: input.tshirt } : {}), ...(input.shoutout !== undefined ? { shoutout: input.shoutout } : {}), ...(input.note !== undefined ? { note: input.note } : {}), ...(input.sendEmail !== undefined ? { sendEmail: input.sendEmail } : {}) };

  if (input.dryRun) {
    const apps = await Application.find({ _id: { $in: ids }, applicationStatus: "approved" }, { recognition: 1, isTestData: 1 }).lean();
    let willChange = 0; let emails = 0;
    for (const a of apps) {
      const cur = recognitionView(a);
      const differs = (["certificateIssued", "tshirt", "shoutout", "note"] as const).some((k) => patch[k] !== undefined && patch[k] !== cur[k]);
      if (differs) willChange++;
      if (patch.certificateIssued === true && patch.sendEmail !== false && !a.recognition?.certificateNotifiedAt && !a.isTestData) emails++;
    }
    return { total: ids.length, willChange, emails, dryRun: true };
  }

  let changed = 0; let emails = 0; const failed: Array<{ id: string; message: string }> = [];
  for (const id of ids) {
    try {
      const r = await setRecognition(id, patch, actor);
      if (r.changed) changed++;
      if (r.emailQueued) emails++;
    } catch (e) { failed.push({ id, message: e instanceof Error ? e.message : "failed" }); }
  }
  return { total: ids.length, changed, emails, failed, dryRun: false };
};

/** Admin test: draws a sample name so the positions in Settings can be tuned. */
export const previewCertificate = async (nameInput: unknown) => {
  const name = typeof nameInput === "string" && nameInput.trim() ? nameInput.trim().slice(0, 80) : "Sample Participant Name";
  const settings = certificateSettingsFrom(await getSettingsDoc());
  return buildCertificatePdf({ name, certId: certificateId("CR-26-00001"), settings });
};
