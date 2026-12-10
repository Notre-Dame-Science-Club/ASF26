/**
 * Step 10: backfill the structural fields of every sub-segment from asf-client/src/data/events.js,
 * matched BY NAME (lower-cased, punctuation removed). Idempotent. Prints what it would change and every
 * sub-segment it could not match. Nothing is written unless --apply is given.
 *
 *   npm run backfill:events            (dry run, prints the plan)
 *   npm run backfill:events -- --apply (writes)
 *
 * Also: hides (isVisible false, isActive false) the removed events Columna Altis, Aerovolare and
 * Hydro-Thrust, and renames Structifex / Solid Forge to their new names when the new name is free.
 * Registrations are never touched.
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const apply = process.argv.includes("--apply");
const here = path.dirname(fileURLToPath(import.meta.url));
const eventsFile = path.resolve(here, "../../asf-client/src/data/events.js");
const events = await import(pathToFileURL(eventsFile).href);
const { planFromEvents, REMOVED_NAMES } = await import("./lib/eventStructurePlan.js");
const { normalizeName } = await import("../src/utils/normalizeName.js");
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const SubSegment = (await import("../src/models/subSegment.model.js")).default;
const Segment = (await import("../src/models/segment.model.js")).default;

const plan = planFromEvents(events.SEGMENTS, events.ALL_CATEGORIES);
await dbConnect();

const subs = await SubSegment.find().lean();
const segments = await Segment.find().lean();
const segBySlug = new Map(segments.map((s: any) => [s.slug, s]));
const segByName = new Map(segments.map((s: any) => [normalizeName(s.name), s]));
const used = new Set<string>();
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
let changed = 0;

console.log(apply ? "APPLY mode: writing changes." : "DRY RUN: nothing is written. Add -- --apply to write.");

for (const p of plan) {
  const keys = [p.name, ...p.aliases].map(normalizeName);
  const candidates = subs.filter((s: any) => !used.has(String(s._id)) && (s.slug === p.slug || keys.includes(normalizeName(s.name))));
  const doc: any =
    candidates.find((s: any) => s.slug === p.slug) ??
    candidates.find((s: any) => normalizeName(s.segmentName) === normalizeName(p.segmentName)) ??
    candidates[0];

  if (!doc) {
    console.log(`  MISSING  ${p.name} (${p.slug}): no sub-segment with this name. Create it in the admin panel (Step 11 seeds it).`);
    continue;
  }

  used.add(String(doc._id));
  const seg: any = segBySlug.get(p.segmentSlug) ?? segByName.get(normalizeName(p.segmentName)) ?? segByName.get(normalizeName(doc.segmentName));
  const want: Record<string, unknown> = { ...p.fields, slug: p.slug, ...(seg ? { segment: seg._id } : {}) };

  if (normalizeName(doc.name) !== normalizeName(p.name)) {
    const clash = subs.some((s: any) => String(s._id) !== String(doc._id) && normalizeName(s.name) === normalizeName(p.name) && s.segmentName === doc.segmentName);
    if (!clash) want.name = p.name;
  }

  const diff: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(want)) {
    if (!same(k === "segment" ? String(doc[k] ?? "") : doc[k], k === "segment" ? String(v) : v)) diff[k] = v;
  }

  if (!Object.keys(diff).length) {
    console.log(`  ok       ${doc.name} (${p.slug})`);
    continue;
  }

  changed++;
  const summary = Object.keys(diff)
    .map((k) => (k === "applicabilityTags" || k === "categories" || k === "rounds" ? k : `${k}=${JSON.stringify(k === "segment" ? String(diff[k]) : diff[k])}`))
    .join(", ");
  console.log(`  ${apply ? "updated" : "would set"} ${doc.name} (${p.slug}): ${summary}`);
  if (seg == null) console.log(`           note: segment "${p.segmentName}" not found, segment reference left empty`);
  if (apply) await SubSegment.updateOne({ _id: doc._id }, { $set: diff }, { runValidators: true });
}

const removedKeys = REMOVED_NAMES.map(normalizeName);
for (const s of subs as any[]) {
  if (used.has(String(s._id))) continue;
  if (removedKeys.includes(normalizeName(s.name))) {
    if (s.isVisible === false && s.isActive === false) { console.log(`  ok       ${s.name}: removed event, already hidden`); continue; }
    changed++;
    console.log(`  ${apply ? "hidden" : "would hide"} ${s.name}: removed in v3 (isVisible false, isActive false; registrations kept)`);
    if (apply) await SubSegment.updateOne({ _id: s._id }, { $set: { isVisible: false, isActive: false } });
    continue;
  }
  console.log(`  UNMATCHED ${s.name} (segment "${s.segmentName}", id ${s._id}): not in events.js. Left unchanged; check the name.`);
}

console.log(`${changed} sub-segment(s) ${apply ? "changed" : "would change"}.`);
await mongoose.disconnect();
process.exit(0);
