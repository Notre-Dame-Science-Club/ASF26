/**
 * Step 11a: seeds segments and events from asf-client/src/data/events.js (the official list). Idempotent.
 *
 *   npm run seed:content                    DRY RUN: prints what it would create or fill, writes nothing
 *   npm run seed:content -- --apply         writes
 *   npm run seed:content -- --apply --force-content
 *                                           also OVERWRITES the content text of existing events with events.js
 *                                           (use only to reset; it discards admin edits)
 *
 * Default behaviour never overwrites something an admin already typed: for existing events and segments it only
 * fills empty content fields. Missing events and segments are created. Events are matched by slug, then by name
 * (same rules as `npm run backfill:events`, so this script also works when the backfill has not run yet).
 * Registrations are never touched. Nothing is deleted.
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { FULL_PASS_EVENT_SLUGS } = await import("../src/modules/passes/passFlags.js");
const apply = process.argv.includes("--apply");
const force = process.argv.includes("--force-content");
const here = path.dirname(fileURLToPath(import.meta.url));
const events = await import(pathToFileURL(path.resolve(here, "../../asf-client/src/data/events.js")).href);
const { planContent, isEmptyValue } = await import("./lib/eventContentPlan.js");
const { normalizeName } = await import("../src/utils/normalizeName.js");
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const SubSegment = (await import("../src/models/subSegment.model.js")).default;
const Segment = (await import("../src/models/segment.model.js")).default;

const plan = planContent(events.SEGMENTS, events.ALL_CATEGORIES);
await dbConnect();
console.log(apply ? "APPLY mode: writing." : "DRY RUN: nothing is written. Add -- --apply to write.");
if (force) console.log("FORCE: existing content text will be overwritten from events.js.");

let created = 0, filled = 0, same = 0;
const segDocs = new Map<string, any>();

// ---- segments
const segments = await Segment.find().lean();
for (const p of plan.segments) {
  const doc: any = segments.find((s: any) => s.slug === p.slug) ?? segments.find((s: any) => normalizeName(s.name) === normalizeName(p.name));
  if (!doc) {
    console.log(`  + segment ${p.slug} ("${p.name}")`);
    created += 1;
    if (apply) segDocs.set(p.slug, (await Segment.create({ slug: p.slug, name: p.name, subtitle: p.subtitle, tagline: p.tagline, order: p.order, logoUrl: "", isVisible: true })).toObject());
    else segDocs.set(p.slug, { _id: null, name: p.name, slug: p.slug });
    continue;
  }
  segDocs.set(p.slug, doc);
  const set: Record<string, unknown> = {};
  for (const k of ["subtitle", "tagline"] as const) if ((force || isEmptyValue(doc[k])) && doc[k] !== p[k] && p[k]) set[k] = p[k];
  if (Object.keys(set).length) {
    console.log(`  ~ segment ${p.slug}: fills ${Object.keys(set).join(", ")}`);
    filled += 1;
    if (apply) await Segment.updateOne({ _id: doc._id }, { $set: set });
  } else same += 1;
}

// ---- events
const subs = await SubSegment.find().lean();
const used = new Set<string>();
for (const p of plan.events) {
  const keys = [p.name, ...p.aliases].map(normalizeName);
  const candidates = subs.filter((s: any) => !used.has(String(s._id)) && (s.slug === p.slug || keys.includes(normalizeName(s.name))));
  const doc: any = candidates.find((s: any) => s.slug === p.slug) ?? candidates.find((s: any) => normalizeName(s.segmentName) === normalizeName(p.segmentName)) ?? candidates[0];
  const seg: any = segDocs.get(p.segmentSlug);

  if (!doc) {
    console.log(`  + event ${p.slug} ("${p.name}") in ${p.segmentName}`);
    created += 1;
    if (apply) await SubSegment.create({ ...p.fields, ...p.content, grantsFullPass: (FULL_PASS_EVENT_SLUGS as readonly string[]).includes(p.slug), slug: p.slug, name: p.name, segmentName: seg?.name ?? p.segmentName, segment: seg?._id, isActive: true, isVisible: true });
    continue;
  }
  used.add(String(doc._id));

  const set: Record<string, unknown> = {};
  if (!doc.slug) Object.assign(set, p.fields, { slug: p.slug, ...(seg?._id ? { segment: seg._id } : {}) });   // same as the Step 10 backfill
  for (const [k, v] of Object.entries(p.content)) {
    if (JSON.stringify(doc[k] ?? null) === JSON.stringify(v ?? null)) continue;
    if (force || isEmptyValue(doc[k])) set[k] = v;
  }
  if (Object.keys(set).length) {
    console.log(`  ~ event ${p.slug}: ${Object.keys(set).join(", ")}`);
    filled += 1;
    if (apply) await SubSegment.updateOne({ _id: doc._id }, { $set: set });
  } else same += 1;
}

const slugs = new Set(plan.events.map((p: any) => p.slug));
for (const s of subs as any[]) if (!used.has(String(s._id)) && !slugs.has(s.slug)) console.log(`  ? in the database but not in events.js (left alone): ${s.name}${s.deletedAt ? " [deleted]" : ""}`);
console.log(`Done. created ${created}, filled/updated ${filled}, unchanged ${same}.${apply ? "" : " (dry run)"}`);
await mongoose.disconnect();
