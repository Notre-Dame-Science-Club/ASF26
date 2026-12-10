import mongoose from "mongoose";
import { waitUntil } from "@vercel/functions";
import config from "../../config/env.js";
import Application, { type ApplicationDocument } from "../../models/application.model.js";
import Notification from "../../models/notification.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { normalizeBdPhone } from "../../utils/validators.js";
import { enqueueEmail, processQueue } from "../../mail/queue.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { deactivatePromoCode, ensurePromoCode, promoCodeFor } from "./promoCode.js";
import { REACH_BANDS, type ApplicationFilter, type ApplicationListQuery, type BulkInput, type ReviewInput } from "./review.validation.js";

type Rec = Record<string, unknown>;
type Status = ApplicationDocument["applicationStatus"];
export interface Actor { email: string; uid: string }

export const BULK_LIMIT = 200;
export const EXPORT_LIMIT = 5000;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const yn = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : "");

// ---- filters ----------------------------------------------------------------

export const buildFilter = (f: ApplicationFilter): Rec => {
  const m: Rec = { portal: f.portal };
  const and: Rec[] = [];
  if (f.status) m.applicationStatus = f.status;
  if (f.position) m.applicationType = f.position;
  if (f.division) m.division = f.division;
  if (f.district) m.district = f.district;
  if (f.institutionType) m["profile.institutionType"] = f.institutionType;
  // Exact, case-insensitive: the admin picks these from a dropdown of the real stored values (see listFilterOptions).
  if (f.institution) m.institutionName = new RegExp(`^${escapeRegExp(f.institution)}$`, "i");
  if (f.classLevel) m["profile.classLevel"] = new RegExp(`^${escapeRegExp(f.classLevel)}$`, "i");
  if (f.reachBand) m.reachBand = f.reachBand;
  // "Experience" = previously a volunteer/organiser/representative OR took part in / organised similar events.
  if (f.hasExperience === "yes") and.push({ $or: [{ "profile.hasVolunteered": true }, { "profile.hasEventExperience": true }] });
  if (f.hasExperience === "no") and.push({ "profile.hasVolunteered": { $ne: true }, "profile.hasEventExperience": { $ne: true } });
  if (f.offlineBooth) m["profile.offlineBooth"] = f.offlineBooth === "yes";
  if (f.unscored === "yes") m["review.score"] = null;
  else if (f.scoreMin !== undefined || f.scoreMax !== undefined) {
    m["review.score"] = { ...(f.scoreMin !== undefined ? { $gte: f.scoreMin } : {}), ...(f.scoreMax !== undefined ? { $lte: f.scoreMax } : {}) };
  }
  if (f.q) {
    const rx = new RegExp(escapeRegExp(f.q), "i");
    const or: Rec[] = [
      { name: rx }, { email: rx }, { applicationCode: rx }, { institutionName: rx }, { clubName: rx }, { clubEmail: rx },
      { "profile.phone": rx }, { "profile.repPhone": rx }, { "profile.repName": rx },
    ];
    const phone = normalizeBdPhone(f.q);
    if (phone) or.push({ "profile.phone": phone }, { "profile.repPhone": phone });
    and.push({ $or: or });
  }
  if (and.length) m.$and = and;
  return m;
};

// ---- list / stats -----------------------------------------------------------

const rowOf = (a: Rec) => {
  const profile = (a.profile ?? {}) as Rec;
  const review = (a.review ?? {}) as Rec;
  return {
    id: str(a._id),
    applicationCode: a.applicationCode,
    portal: a.portal,
    type: a.applicationType,
    name: a.name,
    clubName: a.clubName ?? null,
    institution: a.institutionName ?? null,
    division: a.division ?? null,
    district: a.district ?? null,
    reachBand: a.reachBand ?? null,
    institutionType: a.portal === "crdr" ? (profile.institutionType ?? null) : null,
    classLevel: a.portal === "crdr" ? (profile.classLevel ?? null) : null,
    participantsCount: profile.participantsCount ?? null,
    offlineBooth: typeof profile.offlineBooth === "boolean" ? profile.offlineBooth : null,
    experience: a.portal === "crdr" ? profile.hasVolunteered === true || profile.hasEventExperience === true : null,
    score: typeof review.score === "number" ? review.score : null,
    status: a.applicationStatus,
    submittedAt: a.createdAt ?? null,
    thumb: (a.photoUrl as string | null) || (a.logoUrl as string | null) || null,
    isTestData: a.isTestData === true,
  };
};

export const listApplications = async (q: ApplicationListQuery) => {
  const { page, limit, sort, dir } = q;
  const filter = buildFilter(q);
  const d = dir === "asc" ? 1 : -1;
  const skip = (page - 1) * limit;
  let rows: Rec[];

  if (sort === "reach" && q.portal === "crdr") {
    const rank = { $switch: { branches: REACH_BANDS.map((b, i) => ({ case: { $eq: ["$reachBand", b] }, then: i + 1 })), default: 0 } };
    rows = await Application.aggregate([
      { $match: filter }, { $addFields: { _reach: rank } },
      { $sort: { _reach: d, createdAt: -1, _id: 1 } }, { $skip: skip }, { $limit: limit },
    ]);
  } else {
    const key = sort === "reach" ? "profile.participantsCount" : sort === "score" ? "review.score" : sort === "name" ? (q.portal === "club" ? "clubName" : "name") : "createdAt";
    rows = (await Application.find(filter).sort({ [key]: d, createdAt: -1, _id: 1 }).skip(skip).limit(limit).collation({ locale: "en" }).lean()) as Rec[];
  }
  const total = await Application.countDocuments(filter);
  return { items: rows.map(rowOf), page, limit, total };
};

export const applicationStats = async (portal: "crdr" | "club") => {
  const [byStatusAgg, byDivAgg, byTypeAgg, testCount, settings] = await Promise.all([
    Application.aggregate([{ $match: { portal } }, { $group: { _id: "$applicationStatus", n: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { portal, division: { $type: "string" } } }, { $group: { _id: { d: "$division", s: "$applicationStatus" }, n: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { portal } }, { $group: { _id: "$applicationType", n: { $sum: 1 } } }]),
    Application.countDocuments({ portal, isTestData: true }),
    getSettingsDoc(),
  ]);
  const byStatus: Record<string, number> = { pending: 0, shortlisted: 0, waitlisted: 0, approved: 0, rejected: 0 };
  for (const r of byStatusAgg) byStatus[r._id as string] = r.n as number;
  const divs = new Map<string, Record<string, number>>();
  for (const r of byDivAgg) {
    const row = divs.get(r._id.d) ?? { total: 0, pending: 0, shortlisted: 0, waitlisted: 0, approved: 0, rejected: 0 };
    row[r._id.s] = (row[r._id.s] ?? 0) + r.n;
    row.total = (row.total ?? 0) + r.n;
    divs.set(r._id.d, row);
  }
  const byType: Record<string, number> = {};
  for (const r of byTypeAgg) byType[r._id as string] = r.n as number;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const target = Number((settings.selection as Rec | undefined)?.[portal] ?? 0) || 0;
  return {
    portal, total, byStatus, byType, testCount,
    byDivision: [...divs.entries()].map(([division, v]) => ({ division, ...v } as Record<string, number | string>)).sort((a, b) => Number(b.total ?? 0) - Number(a.total ?? 0)),
    target, approved: byStatus.approved ?? 0, overTarget: target > 0 && (byStatus.approved ?? 0) > target,
  };
};

// ---- filter dropdown options --------------------------------------------------

/** Distinct colleges/schools and (for crdr) distinct class/level values, for the "College" and "Class" filters. */
export const listFilterOptions = async (portal: "crdr" | "club") => {
  const [institutionsRaw, classLevelsRaw] = await Promise.all([
    Application.distinct("institutionName", { portal }),
    portal === "crdr" ? Application.distinct("profile.classLevel", { portal }) : Promise.resolve([]),
  ]);
  const clean = (list: unknown[]) => [...new Set(list.filter((v): v is string => typeof v === "string" && v.trim().length > 0))];
  return {
    institutions: clean(institutionsRaw).sort((a, b) => a.localeCompare(b)),
    classLevels: clean(classLevelsRaw).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  };
};

// ---- detail -----------------------------------------------------------------

const findDuplicates = async (a: Rec) => {
  const profile = (a.profile ?? {}) as Rec;
  const club = a.portal === "club";
  const phone = str(club ? profile.repPhone : profile.phone);
  const fb = str(club ? profile.facebookPageUrl : profile.facebookUrl);
  const inst = str(club ? a.clubName : a.institutionName);
  const ci = (s: string) => new RegExp(`^${escapeRegExp(s)}$`, "i");
  const or: Rec[] = [];
  if (phone) or.push({ [club ? "profile.repPhone" : "profile.phone"]: phone });
  if (fb) or.push({ [club ? "profile.facebookPageUrl" : "profile.facebookUrl"]: fb });
  if (inst) or.push(club ? { clubName: ci(inst), institutionName: ci(str(a.institutionName)) } : { institutionName: ci(inst), applicationType: a.applicationType });
  if (!or.length) return [];
  const others = (await Application.find({ portal: a.portal, _id: { $ne: a._id }, $or: or } as never).limit(15).lean()) as Rec[];
  return others.map((o) => {
    const p = (o.profile ?? {}) as Rec;
    const reasons: string[] = [];
    if (phone && str(club ? p.repPhone : p.phone) === phone) reasons.push("Same phone number");
    if (fb && str(club ? p.facebookPageUrl : p.facebookUrl) === fb) reasons.push(club ? "Same Facebook page" : "Same Facebook link");
    if (inst && club && str(o.clubName).toLowerCase() === inst.toLowerCase() && str(o.institutionName).toLowerCase() === str(a.institutionName).toLowerCase()) reasons.push("Same club and institute");
    if (inst && !club && str(o.institutionName).toLowerCase() === inst.toLowerCase() && o.applicationType === a.applicationType) reasons.push("Same institution and position");
    return { id: str(o._id), applicationCode: o.applicationCode, name: club ? o.clubName : o.name, status: o.applicationStatus, reasons };
  }).filter((o) => o.reasons.length);
};

export const getApplicationDetail = async (id: string) => {
  const a = (await Application.findById(id).lean()) as Rec | null;
  if (!a) throw new AppError("Application not found", 404, "NOT_FOUND");
  const review = (a.review ?? {}) as Rec;
  const [duplicates, promo] = await Promise.all([findDuplicates(a), promoCodeFor(a._id)]);
  return {
    ...rowOf(a),
    email: a.email,
    clubEmail: a.clubEmail ?? null,
    photoUrl: a.photoUrl ?? null,
    logoUrl: a.logoUrl ?? null,
    profile: a.profile ?? {},
    consents: a.consents ?? null,
    review: {
      score: typeof review.score === "number" ? review.score : null,
      notes: str(review.notes),
      reason: str(review.reason),
      reviewerEmail: review.reviewerEmail ?? null,
      reviewedAt: review.reviewedAt ?? null,
      history: Array.isArray(review.history) ? review.history : [],
    },
    recognition: a.recognition ?? null,
    promoCode: promo,
    duplicates,
  };
};

// ---- status change (the one place that approves, rejects, ...) ----------------

const baseUrl = () => (process.env.APP_URL || config.client_urls[0] || "").replace(/\/+$/, "");

const emailPlan = (a: Rec, status: Status, sendEmail: boolean | undefined): string | null => {
  if (a.isTestData === true) return null; // test rows never send email
  if (status === "approved") return a.portal === "club" ? "application_approved_club" : a.applicationType === "dr" ? "application_approved_dr" : "application_approved_cr";
  if (status === "rejected") return sendEmail === false ? null : "application_rejected";
  if (status === "waitlisted") return sendEmail === false ? null : "application_waitlisted";
  return null;
};

const NOTE: Partial<Record<Status, [string, (code: string, promo?: string) => string]>> = {
  approved: ["Application approved", (c, p) => `Congratulations! Your application ${c} was approved.${p ? ` Your promo code is ${p}.` : ""}`],
  rejected: ["Application update", (c) => `Your application ${c} was not selected this time. Thank you for applying.`],
  waitlisted: ["Application waitlisted", (c) => `Your application ${c} is on the waitlist. We will tell you if a place opens.`],
  shortlisted: ["Application shortlisted", (c) => `Your application ${c} has been shortlisted. We will be in touch.`],
};

export interface ChangeResult { outcome: "changed" | "unchanged" | "not_found"; emailQueued: boolean; promoCode?: string }

export const applyStatusChange = async (
  id: string,
  status: Status,
  opts: { reason?: string | null | undefined; sendEmail?: boolean | undefined; actor: Actor; immediate?: boolean }
): Promise<ChangeResult> => {
  const before = (await Application.findById(id).lean()) as Rec | null;
  if (!before) return { outcome: "not_found", emailQueued: false };
  const beforeStatus = before.applicationStatus as Status;
  const portal = before.portal as "crdr" | "club";

  // Approving always makes sure the one promo code exists, even on a repeated click (self-healing).
  let promoCode: string | undefined;
  if (status === "approved") {
    promoCode = (await ensurePromoCode({ _id: before._id, email: str(before.email), portal, applicationType: before.applicationType as "cr" | "dr" | "club_partner" })).code;
  }
  if (beforeStatus === status) return { outcome: "unchanged", emailQueued: false, ...(promoCode ? { promoCode } : {}) };

  const now = new Date();
  const reason = (opts.reason ?? "").trim();
  // Atomic: only the request that still sees the old status wins. A repeated or parallel request does nothing.
  const updated = await Application.findOneAndUpdate(
    { _id: id, applicationStatus: beforeStatus },
    {
      $set: { applicationStatus: status, "review.reason": reason, "review.reviewedBy": opts.actor.email, "review.reviewerEmail": opts.actor.email, "review.reviewedAt": now },
      $push: { "review.history": { status, by: opts.actor.email, at: now, ...(reason ? { reason } : {}) } },
    },
    { returnDocument: "after" }
  ).lean();
  if (!updated) return { outcome: "unchanged", emailQueued: false, ...(promoCode ? { promoCode } : {}) };

  if (beforeStatus === "approved") await deactivatePromoCode(id);

  const a = updated as unknown as Rec;
  const profile = (a.profile ?? {}) as Rec;
  const code = str(a.applicationCode);

  const note = NOTE[status];
  if (note) {
    try {
      await Notification.create({ userEmail: str(a.email), title: note[0], message: note[1](code, promoCode), type: "application", relatedId: a._id as never, relatedCollection: "applications" });
    } catch (e) { console.error("Review notification failed", e); }
  }

  let emailQueued = false;
  const templateKey = emailPlan(a, status, opts.sendEmail);
  if (templateKey) {
    try {
      const club = portal === "club";
      const to = club ? str(a.clubEmail) : str(a.email);
      const rep = str(profile.repEmail).toLowerCase();
      const dash = `${baseUrl()}${club ? "/club/dashboard" : "/cr-dr/dashboard"}`;
      await enqueueEmail({
        templateKey, to, toName: club ? str(a.clubName) : str(a.name),
        cc: club && rep && rep !== to.toLowerCase() ? [rep] : [],
        vars: {
          name: club ? str(a.clubName) : str(a.name), clubName: str(a.clubName), applicationCode: code, promoCode: promoCode ?? "", dashboardUrl: dash,
          position: str(a.applicationType).toUpperCase(), institution: str(a.institutionName),
        },
        relatedType: "application", relatedId: str(a._id), immediate: opts.immediate !== false,
      });
      emailQueued = true;
    } catch (e) { console.error("Review email could not be queued", e); }
  }

  await audit(opts.actor.email, `application.${status}`, "application", id, { status: beforeStatus }, { status, ...(reason ? { reason } : {}), ...(promoCode ? { promoCode } : {}), emailQueued });
  return { outcome: "changed", emailQueued, ...(promoCode ? { promoCode } : {}) };
};

/** PATCH /applications/:id/review: score, notes and/or a status change. */
export const submitReview = async (id: string, input: ReviewInput, actor: Actor) => {
  const current = (await Application.findById(id, { applicationStatus: 1, review: 1 }).lean()) as Rec | null;
  if (!current) throw new AppError("Application not found", 404, "NOT_FOUND");

  const set: Rec = {};
  const unset: Rec = {};
  const prev = (current.review ?? {}) as Rec;
  if (input.score !== undefined) { if (input.score === null) unset["review.score"] = ""; else set["review.score"] = input.score; }
  if (input.notes !== undefined) set["review.notes"] = input.notes;
  if (Object.keys(set).length || Object.keys(unset).length) {
    await Application.updateOne({ _id: id }, { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) });
    await audit(actor.email, "application.review_note", "application", id, { score: prev.score ?? null, notes: str(prev.notes) }, { score: input.score ?? prev.score ?? null, notes: input.notes ?? str(prev.notes) });
  }

  let change: ChangeResult | null = null;
  if (input.status) change = await applyStatusChange(id, input.status, { reason: input.reason, sendEmail: input.sendEmail, actor });
  return { change, application: await getApplicationDetail(id) };
};

// ---- bulk ---------------------------------------------------------------------

export const bulkStatus = async (input: BulkInput, actor: Actor) => {
  const target = input.status as Status;
  let docs: Rec[];
  if (input.ids) {
    docs = (await Application.find({ _id: { $in: input.ids }, portal: input.portal }, { applicationStatus: 1, isTestData: 1 }).lean()) as Rec[];
  } else {
    docs = (await Application.find(buildFilter({ portal: input.portal, ...(input.filter ?? {}) }), { applicationStatus: 1, isTestData: 1 }).sort({ createdAt: 1 }).limit(BULK_LIMIT + 1).lean()) as Rec[];
  }
  if (docs.length > BULK_LIMIT) {
    throw new AppError(`This would change more than ${BULK_LIMIT} applications at once. Narrow the filter or select fewer rows.`, 400, "BULK_TOO_LARGE");
  }
  const toChange = docs.filter((d) => d.applicationStatus !== target);
  const emails = toChange.filter((d) => emailPlan(d, target, input.sendEmail) !== null).length;
  const summary = { total: docs.length, willChange: toChange.length, alreadyInStatus: docs.length - toChange.length, emails };
  if (input.dryRun) return { dryRun: true as const, ...summary };

  if (input.confirmCount !== toChange.length) {
    throw new AppError(`The list changed since you confirmed: ${toChange.length} applications would change now, not ${input.confirmCount}. Review the numbers and confirm again.`, 409, "COUNT_MISMATCH");
  }

  let changed = 0, unchanged = 0, emailsQueued = 0;
  const failed: { id: string; message: string }[] = [];
  for (let i = 0; i < toChange.length; i += 8) {
    const slice = toChange.slice(i, i + 8);
    const results = await Promise.all(slice.map(async (d) => {
      try { return { id: str(d._id), r: await applyStatusChange(str(d._id), target, { reason: input.reason, sendEmail: input.sendEmail, actor, immediate: false }) }; }
      catch (e) { return { id: str(d._id), error: (e as Error).message || "Failed" }; }
    }));
    for (const x of results) {
      if ("error" in x) failed.push({ id: x.id, message: x.error ?? "Failed" });
      else if (x.r.outcome === "changed") { changed++; if (x.r.emailQueued) emailsQueued++; }
      else unchanged++;
    }
  }
  if (emailsQueued > 0) waitUntil(processQueue(60).catch(() => console.error("Bulk email send failed")));
  await audit(actor.email, "application.bulk_status", "application", input.portal, null, { status: target, requested: docs.length, changed, unchanged, failed: failed.length, emailsQueued });
  return { dryRun: false as const, ...summary, changed, unchanged, failed, emailsQueued };
};

// ---- CSV export ---------------------------------------------------------------

const csvCell = (v: unknown): string => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export const exportCsv = async (f: ApplicationFilter): Promise<{ csv: string; count: number }> => {
  const rows = (await Application.find(buildFilter(f)).sort({ createdAt: 1 }).limit(EXPORT_LIMIT).lean()) as Rec[];
  const club = f.portal === "club";
  const cols: [string, (a: Rec, p: Rec, r: Rec) => unknown][] = club
    ? [
        ["Application ID", (a) => a.applicationCode], ["Status", (a) => a.applicationStatus], ["Score", (_a, _p, r) => r.score],
        ["Club name", (a) => a.clubName], ["Institute", (a) => a.institutionName], ["Category", (_a, p) => p.clubCategory], ["Category (other)", (_a, p) => p.categoryOther],
        ["Logo URL", (a) => a.logoUrl], ["Club email", (a) => a.clubEmail], ["Facebook page", (_a, p) => p.facebookPageUrl], ["Location", (_a, p) => p.location], ["Website", (_a, p) => p.websiteUrl],
        ["Representative", (_a, p) => p.repName], ["Designation", (_a, p) => p.repDesignation], ["Representative email", (_a, p) => p.repEmail], ["Representative phone", (_a, p) => p.repPhone],
        ["Google account email", (a) => a.email], ["Participants they can bring", (_a, p) => p.participantsCount], ["Offline booth", (_a, p) => p.offlineBooth], ["Social posts", (_a, p) => p.socialPostsCount],
        ["Established", (_a, p) => p.establishedYear], ["Members", (_a, p) => p.memberCount], ["Promotion plan", (_a, p) => p.promotionPlan], ["Previous experience", (_a, p) => p.previousExperience],
        ["Submitted at", (a) => a.createdAt], ["Reviewer", (_a, _p, r) => r.reviewerEmail], ["Reason", (_a, _p, r) => r.reason], ["Notes", (_a, _p, r) => r.notes], ["Test data", (a) => a.isTestData === true],
      ]
    : [
        ["Application ID", (a) => a.applicationCode], ["Position", (a) => str(a.applicationType).toUpperCase()], ["Status", (a) => a.applicationStatus], ["Score", (_a, _p, r) => r.score],
        ["Name", (a) => a.name], ["Email", (a) => a.email], ["Phone", (_a, p) => p.phone], ["WhatsApp", (_a, p) => p.whatsapp], ["Facebook", (_a, p) => p.facebookUrl], ["Photo URL", (a) => a.photoUrl],
        ["Institution", (a) => a.institutionName], ["Institution type", (_a, p) => p.institutionType], ["Class / level", (_a, p) => p.classLevel], ["Group", (_a, p) => p.group],
        ["Division", (a) => a.division], ["District", (a) => a.district], ["Reach", (a) => a.reachBand],
        ["Volunteer / organiser before", (_a, p) => p.hasVolunteered], ["Previous experience", (_a, p) => p.experienceDescription], ["Events experience", (_a, p) => p.hasEventExperience],
        ["Promotion plan", (_a, p) => p.promotionPlan], ["Motivation", (_a, p) => p.motivation], ["DR participation plan", (_a, p) => p.drParticipationPlan],
        ["Submitted at", (a) => a.createdAt], ["Reviewer", (_a, _p, r) => r.reviewerEmail], ["Reason", (_a, _p, r) => r.reason], ["Notes", (_a, _p, r) => r.notes], ["Test data", (a) => a.isTestData === true],
      ];
  const lines = [cols.map(([h]) => csvCell(h)).join(",")];
  for (const a of rows) {
    const p = (a.profile ?? {}) as Rec;
    const r = (a.review ?? {}) as Rec;
    lines.push(cols.map(([, get]) => csvCell(get(a, p, r))).join(","));
  }
  return { csv: "\uFEFF" + lines.join("\r\n") + "\r\n", count: rows.length };
};

export const isObjectId = (v: unknown): v is string => typeof v === "string" && mongoose.isValidObjectId(v);
export { yn };
