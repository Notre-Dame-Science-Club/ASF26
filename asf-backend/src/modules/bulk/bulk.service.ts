import { isValidObjectId, type Types } from "mongoose";
import { z } from "zod";
import Application from "../../models/application.model.js";
import ReferralCode from "../../models/referralCode.model.js";
import Institution from "../../models/institution.model.js";
import User, { studentClasses, genders } from "../../models/user.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import { loadFeeRule } from "../settings/generalFee.js";
import BulkBatch from "../../models/bulkBatch.model.js";
import { nextCode } from "../../models/counter.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { normalizeName } from "../../utils/normalizeName.js";
import { normalizeBdPhone } from "../../utils/validators.js";
import { DIVISIONS, divisionOfDistrict } from "../../utils/bdGeo.js";
import { isEligible, takesWebRegistration } from "../../utils/eventRules.js";
import { enqueueEmail, processQueue } from "../../mail/queue.js";
import notificationsService from "../notifications/notifications.service.js";
import { recomputeCreditsSafe } from "../promoters/credits.service.js";
import { ensureParticipantCode, recomputePassesSafe } from "../passes/passes.service.js";
import config from "../../config/env.js";

/**
 * Step 13: club offline bulk registration (plan 8.4).
 *   club uploads rows -> server checks every row -> valid rows wait as a batch -> admin approves ->
 *   pre-registered accounts + confirmed registrations, all credited to the club's promo code (club field only).
 * A failed row never blocks the others. Paid events and teams of two or more are NOT handled here (see HANDOFF).
 */

export const MAX_ROWS = 500;
export const MAX_OPEN_BATCHES = 10;
const withFee = async (events: EventDoc[]) => {
  const rule = await loadFeeRule();
  return events.map((e) => ({ ...e, registrationFee: rule.fee(e) }));
};

const STEP_BUDGET_MS = 6_000; // one approval call works at most this long (serverless time limit), then the client calls again
const LEASE_MS = 20_000;

const cell = (max: number) => z.string().trim().max(max).default("");

/** What the browser sends: every CSV cell as text. Unknown columns are rejected. */
export const rowsBodySchema = z.strictObject({
  rows: z.array(
    z.strictObject({
      name: cell(120),
      email: cell(160),
      phone: cell(30),
      class: cell(20),
      gender: cell(20),
      institution: cell(200),
      division: cell(30),
      district: cell(30),
      events: cell(1500),
    })
  ).min(1, "The file has no rows").max(MAX_ROWS, `At most ${MAX_ROWS} rows per batch`),
  note: z.string().trim().max(500).optional(),
});
export type RawRow = z.infer<typeof rowsBodySchema>["rows"][number];

export interface CheckedRow {
  rowNumber: number;
  name: string;
  email: string;
  phone: string;
  studentClass: string;
  gender: string;
  institutionId?: Types.ObjectId;
  institutionName: string;
  division: string;
  district: string;
  eventIds: Types.ObjectId[];
  eventNames: string[];
  check: "valid" | "error";
  errors: string[];
}

type EventDoc = {
  _id: Types.ObjectId;
  name: string;
  slug?: string | null;
  isActive?: boolean | null;
  registrationMode?: string | null;
  deletedAt?: Date | null;
  kind?: string | null;
  registrationType?: string | null;
  teamMin?: number | null;
  registrationFee?: number | null;
  capacity?: number | null;
  groupName?: string | null;
  segmentName?: string | null;
  formFields?: { required?: boolean | null }[] | null;
  applicabilityTags?: string[] | null;
  categories?: { classes?: string[] | null }[] | null;
};

export interface ClubContext {
  application: { _id: Types.ObjectId; clubName: string; email: string; clubEmail: string; repEmail: string };
  promoCode: string;
  ownEmails: Set<string>;
}

const baseUrl = () => (process.env.APP_URL || config.client_urls[0] || "").replace(/\/+$/, "");
const str = (v: unknown) => (typeof v === "string" ? v : "");

// ---------------------------------------------------------------- who is the club

/** The signed-in Google account must own an APPROVED club application that has an ACTIVE promo code. */
export const getClubContext = async (uid: string): Promise<ClubContext> => {
  const app = await Application.findOne({ portal: "club", firebaseUid: uid }).lean();

  if (!app) {
    throw new AppError("No Club Partner application found for this account", 404, "NO_APPLICATION");
  }

  if (app.applicationStatus !== "approved") {
    throw new AppError("The bulk registration tool opens after your club is approved", 403, "CLUB_NOT_APPROVED");
  }

  const code = await ReferralCode.findOne({ applicationId: app._id, kind: "club" }).lean();

  if (!code || !code.isActive) {
    throw new AppError("Your club promo code is not active. Please contact the organizers.", 403, "PROMO_INACTIVE");
  }

  const profile = (app.profile ?? {}) as { repEmail?: string };
  const repEmail = str(profile.repEmail).toLowerCase();
  const clubEmail = str(app.clubEmail).toLowerCase();
  const email = str(app.email).toLowerCase();

  return {
    application: { _id: app._id, clubName: str(app.clubName), email, clubEmail, repEmail },
    promoCode: code.code,
    ownEmails: new Set([email, clubEmail, repEmail, str(code.userEmail).toLowerCase()].filter(Boolean)),
  };
};

// ---------------------------------------------------------------- rules shared by the check and the approval

/** Why this event cannot be registered through a batch for a student of this class. null = fine. */
export const eventProblem = (ev: EventDoc, studentClass: string): string | null => {
  if (!takesWebRegistration(ev)) return "this event has no website registration";
  if (ev.isActive !== true) return "registration for this event is switched off";
  if (!isEligible(ev, { studentClass })) return `not open for ${studentClass}`;
  if ((ev.registrationFee ?? 0) > 0) return "this is a paid event: the student must register on the website";
  if (ev.registrationType === "team" && (ev.teamMin ?? 1) > 1) return "this is a team event: the team must register on the website";
  if ((ev.formFields ?? []).some((f) => f?.required === true)) return "this event asks extra form questions: the student must register on the website";
  return null;
};

const normalizeClass = (input: string): string | null => {
  const t = input.trim();
  if (!t) return null;
  if (/^other$/i.test(t)) return "Other";
  const m = /^(?:class\s*)?(\d{1,2})$/i.exec(t);
  const candidate = m ? `Class ${Number(m[1])}` : t;
  return studentClasses.includes(candidate) ? candidate : null;
};

const normalizeGender = (input: string): string | null => {
  const hit = genders.find((g) => g.toLowerCase() === input.trim().toLowerCase());
  return hit ?? null;
};

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

const splitEvents = (input: string): string[] =>
  input.split(/[;|\n]/).map((s) => s.trim()).filter(Boolean);

// ---------------------------------------------------------------- check rows (no writes)

/**
 * Checks every row against the database. The result is identical for the preview and for the submit,
 * because the submit re-runs it (the browser is never trusted).
 */
export const checkRows = async (rows: RawRow[], ctx: ClubContext): Promise<CheckedRow[]> => {
  const events = await withFee((await SubSegment.find({ deletedAt: null }).lean()) as unknown as EventDoc[]);
  const bySlug = new Map<string, EventDoc>();
  const byName = new Map<string, EventDoc>();

  for (const ev of events) {
    if (ev.slug) bySlug.set(ev.slug.toLowerCase(), ev);
    byName.set(normalizeName(ev.name), ev);
  }

  const emails = rows.map((r) => r.email.trim().toLowerCase()).filter((e) => EMAIL_RE.test(e));
  const institutionKeys = [...new Set(rows.map((r) => normalizeName(r.institution)).filter(Boolean))];

  const [existingUsers, institutions, activeRegs] = await Promise.all([
    User.find({ email: { $in: emails } }).select("email preRegistered preRegisteredBy").lean(),
    Institution.find({ normalizedName: { $in: institutionKeys } }).select("name normalizedName").lean(),
    Registration.find({ email: { $in: emails }, registrationStatus: { $ne: "rejected" } }).select("email subSegment").lean(),
  ]);

  const userByEmail = new Map(existingUsers.map((u) => [u.email, u]));
  const institutionByKey = new Map(institutions.map((i) => [i.normalizedName, i]));
  const regKeys = new Set(activeRegs.map((r) => `${r.email}|${String(r.subSegment)}`));
  const seen = new Map<string, number>();

  return rows.map((raw, index): CheckedRow => {
    const rowNumber = index + 1;
    const errors: string[] = [];
    const name = raw.name.trim();
    const email = raw.email.trim().toLowerCase();

    if (name.length < 2 || name.length > 80) errors.push("Name must be 2 to 80 characters");

    if (!EMAIL_RE.test(email) || email.length > 120) {
      errors.push("Email is not valid");
    } else {
      const first = seen.get(email);
      if (first) errors.push(`Same email as row ${first}`);
      else seen.set(email, rowNumber);

      if (ctx.ownEmails.has(email)) errors.push("This is the club's own email: a club cannot credit itself");

      const existing = userByEmail.get(email);
      if (existing) {
        const mine = existing.preRegistered === true && existing.preRegisteredBy === ctx.promoCode;
        if (!mine) {
          errors.push(
            existing.preRegistered
              ? "Already pre-registered by another club"
              : "This student already has an account. They should register on the website"
          );
        }
      }
    }

    const phone = normalizeBdPhone(raw.phone) ?? "";
    if (!phone) errors.push("Phone must be a Bangladesh mobile number (01XXXXXXXXX)");

    const studentClass = normalizeClass(raw.class) ?? "";
    if (!studentClass) errors.push("Class must be Class 1 to Class 12 or Other");

    const gender = normalizeGender(raw.gender) ?? "";
    if (!gender) errors.push("Gender must be Male, Female or Other");

    const institution = institutionByKey.get(normalizeName(raw.institution));
    if (!raw.institution.trim()) errors.push("Institution is required");
    else if (!institution) errors.push("Institution not found. Use the exact name from the website's institution list");

    const division = DIVISIONS.find((d) => d.toLowerCase() === raw.division.trim().toLowerCase()) ?? "";
    const district = division ? (divisionOfDistrict(raw.district.trim()) === division ? raw.district.trim() : "") : "";
    if (!division) errors.push("Division is not valid");
    else if (!district) errors.push("District does not belong to the division");

    const eventIds: Types.ObjectId[] = [];
    const eventNames: string[] = [];
    const wanted = splitEvents(raw.events);

    if (wanted.length === 0) errors.push("Choose at least one event");
    if (wanted.length > 10) errors.push("At most 10 events per student");

    for (const token of wanted.slice(0, 10)) {
      const ev = bySlug.get(token.toLowerCase()) ?? byName.get(normalizeName(token));

      if (!ev) {
        errors.push(`Unknown event "${token.slice(0, 60)}"`);
        continue;
      }

      if (eventIds.some((id) => String(id) === String(ev._id))) {
        errors.push(`${ev.name}: listed twice`);
        continue;
      }

      const problem = studentClass ? eventProblem(ev, studentClass) : null;
      if (problem) {
        errors.push(`${ev.name}: ${problem}`);
        continue;
      }

      if (regKeys.has(`${email}|${String(ev._id)}`)) {
        errors.push(`${ev.name}: already registered`);
        continue;
      }

      eventIds.push(ev._id);
      eventNames.push(ev.name);
    }

    return {
      rowNumber, name, email, phone, studentClass, gender,
      ...(institution ? { institutionId: institution._id } : {}),
      institutionName: institution?.name ?? raw.institution.trim(),
      division, district, eventIds, eventNames,
      check: errors.length ? "error" : "valid",
      errors,
    };
  });
};

const countsOf = (rows: { check: string }[]) => {
  const valid = rows.filter((r) => r.check === "valid").length;
  return { total: rows.length, valid, invalid: rows.length - valid };
};

// ---------------------------------------------------------------- club side

/** Event reference list for the club (name, slug, who can join). Only events a batch can actually use. */
export const listBatchEvents = async () => {
  const events = await withFee((await SubSegment.find({ deletedAt: null, isVisible: { $ne: false } }).sort({ segmentName: 1, order: 1, name: 1 }).lean()) as unknown as EventDoc[]);

  return events
    .filter((ev) => takesWebRegistration(ev) && ev.isActive === true && !((ev.registrationFee ?? 0) > 0) && !(ev.registrationType === "team" && (ev.teamMin ?? 1) > 1) && !(ev.formFields ?? []).some((f) => f?.required === true))
    .map((ev) => ({
      slug: ev.slug ?? "",
      name: ev.name,
      segment: ev.segmentName ?? "",
      classes: (ev.applicabilityTags ?? []).length ? ev.applicabilityTags : [...new Set((ev.categories ?? []).flatMap((c) => c?.classes ?? []))],
    }));
};

export const previewRows = async (uid: string, rows: RawRow[]) => {
  const ctx = await getClubContext(uid);
  const checked = await checkRows(rows, ctx);

  return { counts: countsOf(checked), rows: checked.map(publicRow) };
};

export const submitBatch = async (uid: string, rows: RawRow[], note?: string) => {
  const ctx = await getClubContext(uid);
  const open = await BulkBatch.countDocuments({ applicationId: ctx.application._id, status: { $in: ["pending", "approving"] } });

  if (open >= MAX_OPEN_BATCHES) {
    throw new AppError("You already have several batches waiting for approval. Please wait for the organizers.", 429, "TOO_MANY_BATCHES");
  }

  const checked = await checkRows(rows, ctx);
  const counts = countsOf(checked);

  if (counts.valid === 0) {
    throw new AppError("No valid rows to submit. Fix the errors and upload again.", 400, "NO_VALID_ROWS");
  }

  const batch = await BulkBatch.create({
    applicationId: ctx.application._id,
    clubName: ctx.application.clubName,
    clubEmail: ctx.application.email,
    promoCode: ctx.promoCode,
    batchCode: await nextCode("BB"),
    status: "pending",
    rows: checked,
    counts: { ...counts, created: 0, failed: 0, registrations: 0 },
    ...(note ? { note } : {}),
  });

  return summary(batch);
};

export const listMyBatches = async (uid: string) => {
  const app = await Application.findOne({ portal: "club", firebaseUid: uid }, { _id: 1 }).lean();
  if (!app) throw new AppError("No Club Partner application found for this account", 404, "NO_APPLICATION");
  const items = await BulkBatch.find({ applicationId: app._id }).select("-rows").sort({ createdAt: -1 }).limit(50).lean();

  return items.map(summary);
};

export const getMyBatch = async (uid: string, id: string) => {
  const app = await Application.findOne({ portal: "club", firebaseUid: uid }, { _id: 1 }).lean();
  if (!app) throw new AppError("No Club Partner application found for this account", 404, "NO_APPLICATION");
  if (!isValidObjectId(id)) throw new AppError("Batch not found", 404, "NOT_FOUND");
  const batch = await BulkBatch.findOne({ _id: id, applicationId: app._id }).lean();
  if (!batch) throw new AppError("Batch not found", 404, "NOT_FOUND");

  return { ...summary(batch), rows: batch.rows.map(publicRow) };
};

const publicRow = (r: { rowNumber: number; name?: string | null; email?: string | null; eventNames?: string[] | null; check: string; errors?: string[] | null; result?: string | null; resultMessage?: string | null }) => ({
  rowNumber: r.rowNumber,
  name: r.name ?? "",
  email: r.email ?? "",
  events: r.eventNames ?? [],
  check: r.check,
  errors: r.errors ?? [],
  result: r.result ?? null,
  resultMessage: r.resultMessage ?? "",
});

const summary = (b: { _id: unknown; batchCode: string; clubName?: string | null; clubEmail?: string | null; promoCode: string; status: string; counts?: Record<string, number> | null; note?: string | null; rejectReason?: string | null; reviewedBy?: string | null; reviewedAt?: Date | null; createdAt?: Date | null }) => ({
  _id: b._id,
  batchCode: b.batchCode,
  clubName: b.clubName ?? "",
  clubEmail: b.clubEmail ?? "",
  promoCode: b.promoCode,
  status: b.status,
  counts: b.counts ?? { total: 0, valid: 0, invalid: 0, created: 0, failed: 0, registrations: 0 },
  note: b.note ?? "",
  rejectReason: b.rejectReason ?? "",
  reviewedBy: b.reviewedBy ?? "",
  reviewedAt: b.reviewedAt ?? null,
  createdAt: b.createdAt ?? null,
});

// ---------------------------------------------------------------- admin side

export interface AdminListFilters { status?: string; q?: string; page?: number; limit?: number }

export const adminList = async (f: AdminListFilters) => {
  const page = Math.max(1, f.page ?? 1);
  const limit = Math.min(100, Math.max(1, f.limit ?? 25));
  const query: Record<string, unknown> = {};

  if (f.status && ["pending", "approving", "approved", "rejected"].includes(f.status)) query.status = f.status;
  if (f.q) {
    const rx = new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [{ clubName: rx }, { batchCode: rx }, { promoCode: rx }];
  }

  const [items, total] = await Promise.all([
    BulkBatch.find(query).select("-rows").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    BulkBatch.countDocuments(query),
  ]);

  return { items: items.map(summary), total, page, limit };
};

export const adminGet = async (id: string) => {
  if (!isValidObjectId(id)) throw new AppError("Batch not found", 404, "NOT_FOUND");
  const batch = await BulkBatch.findById(id).lean();
  if (!batch) throw new AppError("Batch not found", 404, "NOT_FOUND");

  return { ...summary(batch), rows: batch.rows.map(publicRow) };
};

const csvCell = (v: unknown) => {
  const s = String(v ?? "");
  // Leading = + - @ would be run as a formula by Excel: prefix a quote.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Errors of one batch as CSV (rows that failed the check or failed at approval). Editor and super only. */
export const adminErrorsCsv = async (id: string) => {
  const batch = await adminGet(id);
  const lines = [["row", "name", "email", "events", "problem"].map(csvCell).join(",")];

  for (const r of batch.rows) {
    const problems = r.check === "error" ? r.errors.join("; ") : r.result === "failed" ? r.resultMessage : "";
    if (problems) lines.push([r.rowNumber, r.name, r.email, r.events.join("; "), problems].map(csvCell).join(","));
  }

  return { filename: `${batch.batchCode}-errors.csv`, csv: `${lines.join("\r\n")}\r\n` };
};

export const adminReject = async (actor: string, id: string, reason: string) => {
  if (!isValidObjectId(id)) throw new AppError("Batch not found", 404, "NOT_FOUND");
  const batch = await BulkBatch.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: { status: "rejected", rejectReason: reason, reviewedBy: actor, reviewedAt: new Date() } },
    { returnDocument: "after" }
  ).select("-rows");

  if (!batch) throw new AppError("Only a pending batch can be rejected", 409, "BATCH_NOT_PENDING");

  await audit(actor, "bulk_batch.reject", "bulk_batch", id, { status: "pending" }, { status: "rejected", reason });
  await notificationsService.createNotificationsIntoDB([batch.clubEmail ?? ""].filter(Boolean), {
    title: "Bulk registration batch not approved",
    message: `Batch ${batch.batchCode} was not approved. Reason: ${reason}`,
    type: "system",
  }).catch(() => console.error("Could not notify the club"));

  return summary(batch);
};

// ---- approval, in small steps

interface StepResult { done: boolean; processed: number; remaining: number; batch: ReturnType<typeof summary> }

/**
 * Starts or continues the approval. Safe to call again and again: rows that already have a result are skipped,
 * only one caller works at a time (lease), and each call stops after about six seconds.
 * The admin screen keeps calling until `done` is true.
 */
export const adminApproveStep = async (actor: string, id: string): Promise<StepResult> => {
  if (!isValidObjectId(id)) throw new AppError("Batch not found", 404, "NOT_FOUND");

  const now = new Date();
  const claimed = await BulkBatch.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { status: "pending" },
        { status: "approving", $or: [{ processingUntil: { $lt: now } }, { processingUntil: null }] },
      ],
    },
    { $set: { status: "approving", processingUntil: new Date(now.getTime() + LEASE_MS) } },
    { returnDocument: "before", projection: { rows: 0 } }
  );

  if (!claimed) {
    const current = await BulkBatch.findById(id).select("status").lean();
    if (!current) throw new AppError("Batch not found", 404, "NOT_FOUND");
    if (current.status === "approved") throw new AppError("This batch is already approved", 409, "BATCH_ALREADY_APPROVED");
    if (current.status === "rejected") throw new AppError("This batch was rejected", 409, "BATCH_REJECTED");
    throw new AppError("Another approval step is running. Try again in a few seconds.", 409, "BATCH_BUSY");
  }

  if (claimed.status === "pending") {
    await audit(actor, "bulk_batch.approve.start", "bulk_batch", id, { status: "pending" }, { status: "approving", valid: claimed.counts?.valid ?? 0 });
  }

  const full = await BulkBatch.findById(id).lean();
  if (!full) throw new AppError("Batch not found", 404, "NOT_FOUND");

  const deadline = Date.now() + STEP_BUDGET_MS;
  let processed = 0;
  const todo = full.rows.filter((r) => r.check === "valid" && !r.result);

  for (const row of todo) {
    if (Date.now() > deadline) break;
    const outcome = await processRow(full.promoCode, full.clubName ?? "", row);
    await BulkBatch.updateOne(
      { _id: id, "rows.rowNumber": row.rowNumber },
      {
        $set: {
          "rows.$.result": outcome.result,
          "rows.$.resultMessage": outcome.message,
          "rows.$.registrationsCreated": outcome.registrations,
          processingUntil: new Date(Date.now() + LEASE_MS),
        },
      }
    );
    processed += 1;
  }

  const after = await BulkBatch.findById(id).lean();
  if (!after) throw new AppError("Batch not found", 404, "NOT_FOUND");

  const remaining = after.rows.filter((r) => r.check === "valid" && !r.result).length;
  const created = after.rows.filter((r) => r.result === "created").length;
  const failed = after.rows.filter((r) => r.result === "failed").length;
  const registrations = after.rows.reduce((sum, r) => sum + (r.registrationsCreated ?? 0), 0);

  if (remaining === 0) {
    await BulkBatch.updateOne(
      { _id: id, status: "approving" },
      { $set: { status: "approved", reviewedBy: actor, reviewedAt: new Date(), "counts.created": created, "counts.failed": failed, "counts.registrations": registrations }, $unset: { processingUntil: 1 } }
    );
    await audit(actor, "bulk_batch.approve", "bulk_batch", id, { status: "pending" }, { status: "approved", created, failed, registrations });
    await notificationsService.createNotificationsIntoDB([after.clubEmail ?? ""].filter(Boolean), {
      title: "Bulk registration batch approved",
      message: `Batch ${after.batchCode}: ${created} students registered${failed ? `, ${failed} rows could not be processed` : ""}. Credits appear after the registrations are confirmed.`,
      type: "system",
    }).catch(() => console.error("Could not notify the club"));
    // The invites were queued without an immediate send: send the first batch now, the sweeper does the rest.
    await processQueue(50).catch(() => console.error("Queue run failed after bulk approval"));
  } else {
    await BulkBatch.updateOne(
      { _id: id },
      { $set: { "counts.created": created, "counts.failed": failed, "counts.registrations": registrations }, $unset: { processingUntil: 1 } }
    );
  }

  const latest = await BulkBatch.findById(id).select("-rows").lean();

  return { done: remaining === 0, processed, remaining, batch: summary(latest!) };
};

// ---- one row

const processRow = async (
  promoCode: string,
  clubName: string,
  row: { rowNumber: number; name?: string | null; email?: string | null; phone?: string | null; studentClass?: string | null; gender?: string | null; institutionId?: Types.ObjectId | null; division?: string | null; district?: string | null; eventIds?: Types.ObjectId[] | null }
): Promise<{ result: "created" | "failed"; message: string; registrations: number }> => {
  try {
    const email = str(row.email).toLowerCase();
    const studentClass = str(row.studentClass);
    const existing = await User.findOne({ email }).select("preRegistered preRegisteredBy").lean();

    if (existing && !(existing.preRegistered === true && existing.preRegisteredBy === promoCode)) {
      return { result: "failed", message: "This email now belongs to another account", registrations: 0 };
    }

    if (!row.institutionId || !(await Institution.exists({ _id: row.institutionId }))) {
      return { result: "failed", message: "Institution no longer exists", registrations: 0 };
    }

    // Decide which events can still be created BEFORE creating the account, so a failed row leaves nothing behind.
    const events = await withFee((await SubSegment.find({ _id: { $in: row.eventIds ?? [] } }).lean()) as unknown as EventDoc[]);
    const usable: EventDoc[] = [];
    const skipped: string[] = [];

    for (const ev of events) {
      const problem = eventProblem(ev, studentClass);
      if (problem) { skipped.push(`${ev.name}: ${problem}`); continue; }

      const dup = await Registration.exists({
        subSegment: ev._id, registrationStatus: { $ne: "rejected" },
        $or: [{ email }, { "teamMembers.email": email }],
      });
      if (dup) { skipped.push(`${ev.name}: already registered`); continue; }

      if (typeof ev.capacity === "number") {
        const taken = await Registration.countDocuments({ subSegment: ev._id, registrationStatus: { $ne: "rejected" } });
        if (taken >= ev.capacity) { skipped.push(`${ev.name}: event is full`); continue; }
      }

      usable.push(ev);
    }

    if (usable.length === 0) {
      return { result: "failed", message: skipped.join("; ") || "No event could be registered", registrations: 0 };
    }

    let createdAccount = false;

    if (!existing) {
      try {
        await User.create({
          firebaseUid: `preregistered:${email}`,
          email,
          emailVerified: false,
          role: "user",
          preRegistered: true,
          preRegisteredBy: promoCode,
          name: str(row.name),
          phone: str(row.phone),
          studentClass,
          institution: row.institutionId,
          gender: str(row.gender),
          division: str(row.division),
          district: str(row.district),
          referredBy: { crdr: null, club: promoCode }, // club field only (plan 8.4)
        });
        createdAccount = true;
      } catch (error: unknown) {
        const code = typeof error === "object" && error !== null && "code" in error ? (error as { code?: number }).code : undefined;
        if (code !== 11000) throw error;
        return { result: "failed", message: "This email now belongs to another account", registrations: 0 };
      }
    }

    let made = 0;

    for (const ev of usable) {
      const isTeam = ev.registrationType === "team"; // only possible here with teamMin 1: a team of one
      try {
        await Registration.create({
          email,
          name: str(row.name),
          subSegment: ev._id,
          formResponses: {},
          registrationType: isTeam ? "team" : "solo",
          ...(isTeam ? { teamName: str(row.name), teamMembers: [] } : {}),
          registrationStatus: "confirmed", // free events only: nothing to verify
          paymentStatus: "not_required",
          feeCharged: 0,
          ...(ev.groupName ? { groupName: ev.groupName } : {}),
          referralCodeClub: promoCode,
        });
        made += 1;
      } catch {
        skipped.push(`${ev.name}: could not be saved`);
      }
    }

    if (made === 0) {
      if (createdAccount) await User.deleteOne({ email, preRegistered: true, preRegisteredBy: promoCode });
      return { result: "failed", message: skipped.join("; ") || "No registration could be saved", registrations: 0 };
    }

    await recomputeCreditsSafe([email]);
    await recomputePassesSafe([email]); // Step 14A: a club-registered Wall Magazine / Scrapbook entry gives a Full Pass
    try { await ensureParticipantCode(email); } catch { /* the code is also given on first read */ }

    const names = usable.map((e) => e.name).join(", ");

    if (createdAccount) {
      try {
        await enqueueEmail({
          templateKey: "bulk_invite", to: email, toName: str(row.name),
          vars: { name: str(row.name), clubName, eventNames: names, dashboardUrl: `${baseUrl()}/dashboard` },
          relatedType: "bulk_batch", relatedId: email, immediate: false,
        });
      } catch { console.error("Could not queue a bulk invite"); }
    }

    await notificationsService.createNotificationsIntoDB([email], {
      title: "Registered by your club",
      message: `${clubName || "Your club"} registered you for: ${names}.`,
      type: "registration",
    }).catch(() => console.error("Could not create a notification"));

    return { result: "created", message: skipped.length ? `Skipped: ${skipped.join("; ")}` : "", registrations: made };
  } catch (error) {
    console.error("Bulk row failed", row.rowNumber, error);
    return { result: "failed", message: "Unexpected error while saving this row", registrations: 0 };
  }
};
