import { isValidObjectId, type Types } from "mongoose";
import { recomputePassesForEvent } from "../passes/passes.service.js";
import Segment from "../../models/segment.model.js";
import SubSegment from "../../models/subSegment.model.js";
import Registration from "../../models/registration.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { isRegistrationOpen, takesWebRegistration } from "../../utils/eventRules.js";
import { isStorageUrl } from "../../utils/uploadRules.js";
import { loadPortalState } from "../settings/settings.service.js";
import segmentsService, { parseSubSegment, resolveTeamRules } from "./segments.service.js";

/*
  Step 11: content tree for the public site and the admin screens for segments and events.
  Names are display text only; the slug is the stable key (Appendix E).
*/

type Lean = Record<string, any>;
export interface Actor { email: string; role: string }

const KEY = /^[a-z0-9][a-z0-9-]*$/;
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const byOrder = (a: Lean, b: Lean) => (a.order ?? 0) - (b.order ?? 0) || String(a.createdAt).localeCompare(String(b.createdAt));
const idOf = (id: unknown): string => String(id);

const oid = (id: string, what: string): string => {
  if (!isValidObjectId(id)) throw new AppError(`${what} not found`, 404, "NOT_FOUND");
  return id;
};

// ---------------------------------------------------------------- public

const HIDDEN_FROM_PUBLIC = ["capacity", "deletedAt", "segment", "createdAt", "updatedAt", "__v"];

const toPublicEvent = (sub: Lean, open: boolean, reason: string | null): Lean => {
  const out: Lean = { ...sub, registrationOpen: open, registrationReason: reason };
  for (const k of HIDDEN_FROM_PUBLIC) delete out[k];
  return out;
};

/** Why a visitor cannot register right now (null = can). Server clock decides. */
const reasonFor = (sub: Lean, portal: string, full: boolean): string | null => {
  if ((sub.kind ?? "event") === "group") return "group";
  if (sub.registrationMode === "invite") return "invite";
  if (sub.registrationMode === "onspot") return "onspot";
  if (portal === "coming_soon") return "portal_soon";
  if (portal === "closed") return "portal_closed";
  if (!isRegistrationOpen(sub)) return "event_closed";
  if (full) return "full";
  return null;
};

/** Counts of registrations per event that count against capacity (same rule as the registration service). */
const takenByEvent = async (ids: Types.ObjectId[]): Promise<Map<string, number>> => {
  if (!ids.length) return new Map();
  const rows = await Registration.aggregate([
    { $match: { subSegment: { $in: ids }, registrationStatus: { $ne: "rejected" } } },
    { $group: { _id: "$subSegment", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r: { _id: unknown; n: number }) => [idOf(r._id), r.n]));
};

/**
 * GET /api/segments. Visible segments in order, each with
 *  - `events`: the ordered content tree (a group event such as Fr. Timm carries `children`, its tracks)
 *  - `subSegments`: the flat list the dashboard registers against (as before: active, visible, not a group)
 * Each event has a server-computed `registrationOpen` and, when closed, a `registrationReason`.
 */
export const getPublicContent = async () => {
  const [segments, subs, portal] = await Promise.all([
    Segment.find({ isVisible: { $ne: false } }).lean(),
    SubSegment.find({ deletedAt: null }).lean(),
    loadPortalState("participant"),
  ]);

  const capped = subs.filter((s: Lean) => typeof s.capacity === "number");
  const taken = await takenByEvent(capped.map((s: Lean) => s._id));
  const isFull = (s: Lean) => typeof s.capacity === "number" && (taken.get(idOf(s._id)) ?? 0) >= s.capacity;
  const view = (s: Lean): Lean => {
    const r = reasonFor(s, portal, isFull(s));
    return { ...toPublicEvent(s, r === null, r), registrationFee: s.registrationFee ?? 0 };
  };

  return [...segments].sort(byOrder).map((seg: Lean) => {
    const mine = subs.filter((s: Lean) => s.segmentName === seg.name);
    const groups = new Set(mine.filter((s: Lean) => s.kind === "group").map((s: Lean) => s.name));
    const visible = mine.filter((s: Lean) => s.isVisible !== false).sort(byOrder);

    const events = visible
      .filter((s: Lean) => !(s.groupName && groups.has(s.groupName)))
      .map((s: Lean) => {
        const e = view(s);
        if (s.kind === "group") e.children = visible.filter((c: Lean) => c.groupName === s.name && c.kind !== "group").map(view);
        return e;
      });

    const subSegments = visible.filter((s: Lean) => s.isActive === true && s.kind !== "group").map(view);
    const { description, image, createdAt, updatedAt, ...rest } = seg;
    return { ...rest, events, subSegments };
  });
};

// ---------------------------------------------------------------- admin: segments

const text = (v: unknown, label: string, max: number, required = false): string => {
  if (typeof v !== "string") throw new AppError(`${label} must be text`, 400, "VALIDATION_FAILED");
  const t = v.trim();
  if (required && t.length < 2) throw new AppError(`${label} is required`, 400, "VALIDATION_FAILED");
  if (t.length > max) throw new AppError(`${label} must be at most ${max} characters`, 400, "VALIDATION_FAILED");
  return t;
};

/** Empty, a Hostinger upload (purpose admin_content), or the value the segment already has. */
const logoOk = (url: string, current?: string): string => {
  if (url === "" || url === current || isStorageUrl(url, "admin_content")) return url;
  throw new AppError("Upload the logo with the upload button", 400, "VALIDATION_FAILED");
};

/** Same rule for the picture of an event. */
const imageOk = (url: unknown, current = ""): void => {
  if (url === undefined) return;
  const u = typeof url === "string" ? url.trim() : url;
  if (u === "" || u === current || (typeof u === "string" && isStorageUrl(u, "admin_content"))) return;
  throw new AppError("Upload the picture with the upload button", 400, "VALIDATION_FAILED");
};

const registrationTotals = async (ids: Types.ObjectId[]) => {
  const rows = ids.length
    ? await Registration.aggregate([
        { $match: { subSegment: { $in: ids } } },
        { $group: { _id: "$subSegment", total: { $sum: 1 }, confirmed: { $sum: { $cond: [{ $eq: ["$registrationStatus", "confirmed"] }, 1, 0] } }, pending: { $sum: { $cond: [{ $eq: ["$registrationStatus", "pending"] }, 1, 0] } } } },
      ])
    : [];
  return new Map(rows.map((r: Lean) => [idOf(r._id), { total: r.total as number, confirmed: r.confirmed as number, pending: r.pending as number }]));
};

export const listSegmentsAdmin = async () => {
  const [segments, subs] = await Promise.all([Segment.find().lean(), SubSegment.find().select("segmentName deletedAt kind").lean()]);
  return [...segments].sort(byOrder).map((s: Lean) => {
    const mine = subs.filter((x: Lean) => x.segmentName === s.name);
    return { ...s, eventCount: mine.filter((x: Lean) => !x.deletedAt && x.kind !== "group").length, totalEventDocs: mine.length };
  });
};

export const createSegmentAdmin = async (body: Lean, actor: Actor) => {
  const name = text(body.name, "name", 80, true);
  const slug = (body.slug ? text(body.slug, "slug", 60) : slugify(name)).toLowerCase();
  if (!KEY.test(slug)) throw new AppError("slug may only contain a-z, 0-9 and -", 400, "VALIDATION_FAILED");
  if (await Segment.exists({ slug })) throw new AppError("A segment with this slug already exists", 409, "SLUG_EXISTS");
  if (await Segment.exists({ name })) throw new AppError("A segment with this name already exists", 409, "NAME_EXISTS");

  const last = await Segment.findOne().sort({ order: -1 }).select("order").lean();
  const order = (last?.order ?? 0) + 1;
  if (order > 50) throw new AppError("At most 50 segments are supported", 400, "LIMIT_REACHED");

  const doc = await Segment.create({
    slug, name, order,
    subtitle: body.subtitle === undefined ? "" : text(body.subtitle, "subtitle", 120),
    tagline: body.tagline === undefined ? "" : text(body.tagline, "tagline", 300),
    logoUrl: body.logoUrl === undefined ? "" : logoOk(text(body.logoUrl, "logoUrl", 500)),
    ...(body.generalPolicy ? { generalPolicy: text(body.generalPolicy, "generalPolicy", 2000) } : {}),
    isVisible: body.isVisible === undefined ? true : body.isVisible === true,
  });
  await audit(actor.email, "segment.create", "segment", idOf(doc._id), null, { slug, name });
  return doc.toObject();
};

export const updateSegmentAdmin = async (id: string, body: Lean, actor: Actor) => {
  const seg = await Segment.findById(oid(id, "Segment"));
  if (!seg) throw new AppError("Segment not found", 404, "NOT_FOUND");
  const before = seg.toObject() as Lean;
  const set: Lean = {};

  if (body.slug !== undefined && body.slug !== seg.slug) throw new AppError("The slug of a segment never changes", 400, "SLUG_LOCKED");
  if (body.name !== undefined) set.name = text(body.name, "name", 80, true);
  if (body.subtitle !== undefined) set.subtitle = text(body.subtitle, "subtitle", 120);
  if (body.tagline !== undefined) set.tagline = text(body.tagline, "tagline", 300);
  if (body.logoUrl !== undefined) set.logoUrl = logoOk(text(body.logoUrl, "logoUrl", 500), seg.logoUrl ?? "");
  if (body.generalPolicy !== undefined) set.generalPolicy = text(body.generalPolicy, "generalPolicy", 2000);
  if (body.isVisible !== undefined) {
    if (typeof body.isVisible !== "boolean") throw new AppError("isVisible must be true or false", 400, "VALIDATION_FAILED");
    set.isVisible = body.isVisible;
  }
  if (Object.keys(set).length === 0) throw new AppError("Nothing to change", 400, "VALIDATION_FAILED");

  if (set.name && set.name !== seg.name) {
    if (await Segment.exists({ name: set.name, _id: { $ne: seg._id } })) throw new AppError("A segment with this name already exists", 409, "NAME_EXISTS");
    // Events find their segment by name today, so a rename must move them too.
    await SubSegment.updateMany({ segmentName: seg.name }, { $set: { segmentName: set.name } });
  }
  Object.assign(seg, set);
  await seg.save();

  const pickChanged = (o: Lean) => Object.fromEntries(Object.keys(set).map((k) => [k, o[k] ?? null]));
  await audit(actor.email, "segment.update", "segment", idOf(seg._id), pickChanged(before), pickChanged(seg.toObject()));
  return seg.toObject();
};

const checkOrderList = (ids: unknown, label: string): string[] => {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || ids.some((x) => typeof x !== "string" || !isValidObjectId(x))) {
    throw new AppError(`${label} must be a list of ids`, 400, "VALIDATION_FAILED");
  }
  if (new Set(ids).size !== ids.length) throw new AppError(`${label} has a repeated id`, 400, "VALIDATION_FAILED");
  return ids as string[];
};

export const reorderSegments = async (idsIn: unknown, actor: Actor) => {
  const ids = checkOrderList(idsIn, "ids");
  const all = await Segment.find().select("_id").lean();
  if (all.length !== ids.length || !all.every((s: Lean) => ids.includes(idOf(s._id)))) {
    throw new AppError("Send every segment exactly once", 400, "VALIDATION_FAILED");
  }
  await Segment.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i + 1 } } } })));
  await audit(actor.email, "segment.reorder", "segment", "all", null, { ids });
  return { count: ids.length };
};

export const deleteSegmentAdmin = async (id: string, actor: Actor) => {
  const seg = await Segment.findById(oid(id, "Segment"));
  if (!seg) throw new AppError("Segment not found", 404, "NOT_FOUND");
  const events = await SubSegment.countDocuments({ segmentName: seg.name });
  if (events > 0) {
    throw new AppError(`This segment still has ${events} event(s). Move or delete them first, or hide the segment instead.`, 409, "SEGMENT_HAS_EVENTS");
  }
  await seg.deleteOne();
  await audit(actor.email, "segment.delete", "segment", idOf(seg._id), { slug: seg.slug, name: seg.name }, null);
  return { deleted: true };
};

// ---------------------------------------------------------------- admin: events

export const crestCount = (e: Lean): number =>
  e.kind === "group" || e.prizeType === "money" ? 0 : (e.podiums ?? 1) * (e.prizePlaces ?? 3);

export interface EventFilters { segmentId?: string | undefined; q?: string | undefined; state?: string | undefined; page: number; limit: number }

export const listEventsAdmin = async (f: EventFilters) => {
  const where: Lean = {};
  if (f.segmentId) {
    const seg = await Segment.findById(oid(f.segmentId, "Segment")).select("name").lean();
    if (!seg) throw new AppError("Segment not found", 404, "NOT_FOUND");
    where.segmentName = seg.name;
  }
  if (f.q) where.name = { $regex: f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (f.state === "deleted") where.deletedAt = { $ne: null };
  else if (f.state === "hidden") { where.deletedAt = null; where.isVisible = false; }
  else if (f.state === "visible") { where.deletedAt = null; where.isVisible = { $ne: false }; }
  else if (f.state !== "all") where.deletedAt = null;

  const [total, segments, rows] = await Promise.all([
    SubSegment.countDocuments(where),
    Segment.find().select("name order").lean(),
    SubSegment.find(where).lean(),
  ]);
  const segOrder = new Map(segments.map((s: Lean) => [s.name, s.order ?? 0]));
  rows.sort((a: Lean, b: Lean) => (segOrder.get(a.segmentName) ?? 99) - (segOrder.get(b.segmentName) ?? 99) || byOrder(a, b));
  const page = rows.slice((f.page - 1) * f.limit, f.page * f.limit);
  const regs = await registrationTotals(page.map((r: Lean) => r._id));

  return {
    items: page.map((r: Lean) => ({ ...r, registrations: regs.get(idOf(r._id)) ?? { total: 0, confirmed: 0, pending: 0 }, crestCount: crestCount(r), registrationOpenNow: takesWebRegistration(r) && isRegistrationOpen(r) })),
    page: f.page, limit: f.limit, total,
  };
};

export const getEventAdmin = async (id: string) => {
  const e = await SubSegment.findById(oid(id, "Event")).lean();
  if (!e) throw new AppError("Event not found", 404, "NOT_FOUND");
  const regs = await registrationTotals([e._id]);
  const children = e.kind === "group" ? await SubSegment.find({ segmentName: e.segmentName, groupName: e.name, deletedAt: null }).select("name slug").lean() : [];
  return { ...e, registrations: regs.get(idOf(e._id)) ?? { total: 0, confirmed: 0, pending: 0 }, crestCount: crestCount(e), children };
};

const resolveSegment = async (segmentId: unknown) => {
  if (typeof segmentId !== "string" || !isValidObjectId(segmentId)) throw new AppError("Choose a segment", 400, "VALIDATION_FAILED");
  const seg = await Segment.findById(segmentId).select("name").lean();
  if (!seg) throw new AppError("Segment not found", 404, "NOT_FOUND");
  return seg;
};

const asObject = (body: unknown): Lean => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new AppError("Send a JSON object", 400, "VALIDATION_FAILED");
  return { ...(body as Lean) };
};

export const createEventAdmin = async (bodyIn: unknown, actor: Actor) => {
  const body = asObject(bodyIn);
  const seg = await resolveSegment(body.segmentId);
  delete body.segmentId;
  imageOk(body.imageUrl);

  const name = text(body.name ?? "", "name", 120, true);
  const slug = (body.slug ? text(body.slug, "slug", 80) : slugify(name)).toLowerCase();
  if (!KEY.test(slug)) throw new AppError("slug may only contain a-z, 0-9 and -", 400, "VALIDATION_FAILED");
  if (await SubSegment.exists({ slug })) throw new AppError("An event with this slug already exists", 409, "SLUG_EXISTS");
  if (await SubSegment.exists({ segmentName: seg.name, name })) throw new AppError("This segment already has an event with this name", 409, "NAME_EXISTS");

  const last = await SubSegment.findOne({ segmentName: seg.name }).sort({ order: -1 }).select("order").lean();
  const created = await segmentsService.createSubSegmentIntoDB({
    registrationFee: 0,
    order: (last?.order ?? 0) + 1,
    ...body, name, slug, segmentName: seg.name, segment: idOf(seg._id),
  } as never);
  await audit(actor.email, "event.create", "event", idOf(created._id), null, { slug, name, segment: seg.name });
  return created.toObject();
};

const FIELD_SKIP = new Set(["updatedAt", "createdAt", "__v", "_id"]);
const changedOnly = (before: Lean, after: Lean, keys: string[]) => {
  const b: Lean = {}; const a: Lean = {};
  for (const k of keys) {
    if (FIELD_SKIP.has(k)) continue;
    if (JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null)) { b[k] = before[k] ?? null; a[k] = after[k] ?? null; }
  }
  return { before: b, after: a };
};

export const updateEventAdmin = async (id: string, bodyIn: unknown, actor: Actor) => {
  const body = asObject(bodyIn);
  const existing = await SubSegment.findById(oid(id, "Event"));
  if (!existing) throw new AppError("Event not found", 404, "NOT_FOUND");
  if (existing.deletedAt) throw new AppError("This event is deleted. Restore it first.", 409, "EVENT_DELETED");
  const before = existing.toObject() as Lean;

  if (body.slug !== undefined && body.slug !== existing.slug) throw new AppError("The slug of an event never changes (the website keys on it)", 400, "SLUG_LOCKED");
  delete body.slug;
  imageOk(body.imageUrl, (before.imageUrl as string | undefined) ?? "");

  // Moving to another segment.
  let newSegmentName: string | undefined;
  if (body.segmentId !== undefined) {
    const seg = await resolveSegment(body.segmentId);
    if (seg.name !== existing.segmentName) {
      if (existing.groupName) throw new AppError("This is a track of a group event. Move the group event instead.", 409, "TRACK_CANNOT_MOVE");
      newSegmentName = seg.name;
      body.segmentName = seg.name;
      body.segment = idOf(seg._id);
    }
  }
  delete body.segmentId;

  const regCount = await Registration.countDocuments({ subSegment: existing._id });
  if (body.kind !== undefined && body.kind !== existing.kind && regCount > 0) {
    throw new AppError("This event already has registrations, so it cannot become a group or stop being one.", 409, "EVENT_HAS_REGISTRATIONS");
  }

  const data = parseSubSegment(body as never) as Lean;
  if (data.name !== undefined && data.name !== existing.name) {
    const clash = await SubSegment.exists({ segmentName: newSegmentName ?? existing.segmentName, name: data.name, _id: { $ne: existing._id } });
    if (clash) throw new AppError("This segment already has an event with this name", 409, "NAME_EXISTS");
  }
  if (data.registrationType !== undefined || data.teamMin !== undefined || data.teamMax !== undefined) {
    const rules = resolveTeamRules(data.registrationType ?? existing.registrationType, data.teamMin ?? existing.teamMin, data.teamMax ?? existing.teamMax);
    data.registrationType = data.registrationType ?? existing.registrationType;
    data.teamMin = rules.teamMin;
    data.teamMax = rules.teamMax;
  }
  if (Object.keys(data).length === 0) throw new AppError("Nothing to change", 400, "VALIDATION_FAILED");

  // Keep the tracks of a group event attached when the group is renamed or moved.
  if (existing.kind === "group") {
    if (data.name && data.name !== existing.name) await SubSegment.updateMany({ segmentName: existing.segmentName, groupName: existing.name }, { $set: { groupName: data.name } });
    if (newSegmentName) await SubSegment.updateMany({ segmentName: existing.segmentName, groupName: data.name ?? existing.name }, { $set: { segmentName: newSegmentName, segment: data.segment } });
  }

  const updated = await SubSegment.findByIdAndUpdate(id, data, { returnDocument: "after", runValidators: true });
  if (!updated) throw new AppError("Event not found", 404, "NOT_FOUND");
  const diff = changedOnly(before, updated.toObject() as Lean, Object.keys(data));
  await audit(actor.email, "event.update", "event", idOf(updated._id), diff.before, diff.after);
  // Step 14A: turning grantsFullPass on or off changes the pass of everyone registered in this event.
  if (data.grantsFullPass !== undefined && Boolean(data.grantsFullPass) !== Boolean(before.grantsFullPass)) {
    await recomputePassesForEvent(updated._id);
  }
  return updated.toObject();
};

export const duplicateEventAdmin = async (id: string, actor: Actor) => {
  const src = await SubSegment.findById(oid(id, "Event")).lean();
  if (!src) throw new AppError("Event not found", 404, "NOT_FOUND");
  if (src.kind === "group") throw new AppError("Duplicate the tracks one by one, not the group event", 400, "VALIDATION_FAILED");

  let n = 1; let name = `${src.name} (copy)`; let slug = `${src.slug || slugify(src.name)}-copy`;
  while (await SubSegment.exists({ $or: [{ slug }, { segmentName: src.segmentName, name }] })) { n += 1; name = `${src.name} (copy ${n})`; slug = `${src.slug || slugify(src.name)}-copy-${n}`; }
  const last = await SubSegment.findOne({ segmentName: src.segmentName }).sort({ order: -1 }).select("order").lean();

  const { _id, createdAt, updatedAt, deletedAt, ...rest } = src as Lean;
  const copy = await SubSegment.create({ ...rest, name, slug, order: (last?.order ?? 0) + 1, isVisible: false, deletedAt: null });
  await audit(actor.email, "event.duplicate", "event", idOf(copy._id), { from: idOf(id) }, { slug, name });
  return copy.toObject();
};

/** Real delete only for a super admin and only with no registrations; otherwise a soft delete (hidden everywhere). */
export const removeEventAdmin = async (id: string, mode: "delete" | "soft", actor: Actor) => {
  const e = await SubSegment.findById(oid(id, "Event"));
  if (!e) throw new AppError("Event not found", 404, "NOT_FOUND");
  const registrations = await Registration.countDocuments({ subSegment: e._id });
  if (e.kind === "group") {
    const tracks = await SubSegment.countDocuments({ segmentName: e.segmentName, groupName: e.name, deletedAt: null });
    if (tracks > 0) throw new AppError(`This group still has ${tracks} track(s). Delete the tracks first, or hide the group.`, 409, "GROUP_HAS_TRACKS");
  }
  if (mode === "delete" && registrations === 0 && actor.role === "super") {
    await e.deleteOne();
    await audit(actor.email, "event.delete", "event", idOf(e._id), { slug: e.slug, name: e.name }, null);
    return { mode: "deleted" as const, registrations };
  }
  e.deletedAt = new Date();
  await e.save();
  await audit(actor.email, "event.soft_delete", "event", idOf(e._id), { deletedAt: null }, { deletedAt: e.deletedAt, registrations });
  return { mode: "soft" as const, registrations };
};

export const restoreEventAdmin = async (id: string, actor: Actor) => {
  const e = await SubSegment.findById(oid(id, "Event"));
  if (!e) throw new AppError("Event not found", 404, "NOT_FOUND");
  if (!e.deletedAt) return e.toObject();
  e.deletedAt = null;
  await e.save();
  await audit(actor.email, "event.restore", "event", idOf(e._id), { deletedAt: true }, { deletedAt: null });
  return e.toObject();
};

export const reorderEventsAdmin = async (segmentId: unknown, idsIn: unknown, actor: Actor) => {
  const seg = await resolveSegment(segmentId);
  const ids = checkOrderList(idsIn, "ids");
  const found = await SubSegment.find({ _id: { $in: ids }, segmentName: seg.name }).select("_id").lean();
  if (found.length !== ids.length) throw new AppError("Every event must belong to this segment", 400, "VALIDATION_FAILED");
  await SubSegment.bulkWrite(ids.map((x, i) => ({ updateOne: { filter: { _id: x }, update: { $set: { order: i + 1 } } } })));
  await audit(actor.email, "event.reorder", "event", idOf(segmentId), null, { ids });
  return { count: ids.length };
};
