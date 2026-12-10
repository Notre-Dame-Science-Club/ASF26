/**
 * Step 11 check (backend). Part 1 is offline. Part 2 needs a REAL throw-away MongoDB:
 *   npm run check:step11                                              (offline part only)
 *   STEP11_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step11   (both parts)
 * Part 2 uses its own database "asf_step11_check" and DROPS it at the start and the end.
 * Refuses mongodb+srv (Atlas), so it can never touch live data.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

let n = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); n++; };
const eq = <T,>(a: T, b: T, msg: string) => { assert.deepEqual(a, b, msg); n++; };
const fails = async (fn: () => Promise<unknown>, code: string, msg: string) => {
  try { await fn(); } catch (e) { eq((e as { code?: string }).code, code, msg); return; }
  assert.fail(`${msg}: expected an error`);
};

// ---------- Part 1: offline ------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
const events = await import(pathToFileURL(path.resolve(here, "../../asf-client/src/data/events.js")).href);
const { planContent } = await import("./lib/eventContentPlan.js");
const { parseContentFields } = await import("../src/modules/segments/contentFields.js");

const plan = planContent(events.SEGMENTS, events.ALL_CATEGORIES);
const ev = (slug: string) => plan.events.find((p: any) => p.slug === slug)!;
eq(plan.segments.length, 9, "9 segments planned");
eq(plan.segments.map((s: any) => s.order), [1, 2, 3, 4, 5, 6, 7, 8, 9], "segments keep the order of events.js");
eq(plan.events.length, 36, "36 events planned: 31 pages (Fr. Timm counted once as the group) + 5 tracks");
eq(new Set(plan.events.map((p: any) => p.slug)).size, 36, "slugs are unique");
eq(ev("fr-timm-memorial-science-olympiad").fields.kind, "group", "Fr. Timm page is a group event");
eq(plan.events.filter((p: any) => p.fields.groupName === "Fr. Timm Memorial Science Olympiad").length, 5, "five tracks carry the groupName");
eq(ev("fr-timm-memorial-science-olympiad-physics").content.note, "Question format: Written.", "track note kept");
eq((ev("hunt-the-hidden").content.stages as any[]).map((s) => s.name), ["Preliminary round", "Final round"], "Hunt the Hidden rounds explained");
eq(ev("webpage-design").content.submissionLinks, ["Live URL", "Repository", "Video"], "Webpage Design asks for three links");
eq(ev("columna-pontis").content.policy !== "" && ev("wall-magazine").content.policy === "", true, "materials policy only on its events");
eq((ev("scrapbook").content.rules as string[])[0].startsWith("All team members must be from the same school or college."), true, "team rule is the first rule line");
eq(ev("sci-lens").content.subtitle, "Documentary & Videography", "subtitle comes from events.js sub");
eq((ev("jagadish-chandra-bose").content.order, ev("nikola-tesla").content.order), 3, "order inside the segment");

eq(parseContentFields({ about: "  Hi  ", rules: ["a", "", " b "], order: "3", stages: [{ name: "R1", text: "x" }] }), { about: "Hi", rules: ["a", "b"], order: 3, stages: [{ name: "R1", text: "x" }] }, "content fields parse and trim");
await fails(async () => parseContentFields({ about: "x".repeat(3001) }), "VALIDATION_FAILED", "too long about refused");
await fails(async () => parseContentFields({ rules: "not a list" }), "VALIDATION_FAILED", "rules must be a list");
await fails(async () => parseContentFields({ stages: [{ text: "no name" }] }), "VALIDATION_FAILED", "stage needs a name");
console.log(`Part 1 (offline): ${n} checks passed.`);

// ---------- Part 2: database -------------------------------------------------------------------
const uri = process.env.STEP11_MONGO_URI ?? "";
if (!uri) { console.log("Part 2 skipped: set STEP11_MONGO_URI to a local throw-away MongoDB to run it."); process.exit(0); }
if (uri.startsWith("mongodb+srv")) { console.error("Refusing to run against Atlas (mongodb+srv)."); process.exit(1); }

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
const env = {
  MONGODB_URI: uri, DB_NAME: "asf_step11_check", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none", ASF_UPLOAD_BASE_URL: "https://uploads.test/uploads/asf",
};
Object.assign(process.env, env);
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: Segment } = await import("../src/models/segment.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Settings } = await import("../src/models/settings.model.js");
const { default: AuditLog } = await import("../src/models/auditLog.model.js");
const svc = await import("../src/modules/segments/content.service.js");

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([Segment.init(), SubSegment.init(), AuditLog.init()]);

const seed = (...args: string[]) =>
  execFileSync("npx", ["tsx", "scripts/seed-content.ts", ...args], { env: { ...process.env, ...env }, encoding: "utf8", cwd: path.resolve(here, "..") });
const admin: svc.Actor = { email: "boss@t.test", role: "super" };
const editor: svc.Actor = { email: "ed@t.test", role: "editor" };

// Seed: dry run writes nothing, apply creates, second apply is a no-op.
ok(/DRY RUN/.test(seed()) && (await SubSegment.countDocuments()) === 0, "dry run writes nothing");
ok(/created 45/.test(seed("--apply")), "apply creates 9 segments and 36 events");
eq([await Segment.countDocuments(), await SubSegment.countDocuments()], [9, 36], "9 segments, 36 events in the database");
ok(/created 0, filled\/updated 0, unchanged 45/.test(seed("--apply")), "second run changes nothing (idempotent)");
const gs = await SubSegment.findOne({ slug: "fr-timm-memorial-science-olympiad-general-science" }).lean();
eq([gs?.groupName, gs?.registrationType, gs?.applicabilityTags?.length], ["Fr. Timm Memorial Science Olympiad", "solo", 8], "track created with its structure (Class 1 to 8)");

// Admin edits survive a normal re-seed; --force-content resets them.
const hth = await SubSegment.findOne({ slug: "hunt-the-hidden" });
await svc.updateEventAdmin(String(hth!._id), { about: "EDITED BY ADMIN", rules: ["Only rule"] }, editor);
seed("--apply");
eq((await SubSegment.findOne({ slug: "hunt-the-hidden" }).lean())?.about, "EDITED BY ADMIN", "re-seed keeps what the admin typed");
ok(/hunt-the-hidden: .*about/.test(seed("--apply", "--force-content")), "force mode reports the overwrite");
ok(((await SubSegment.findOne({ slug: "hunt-the-hidden" }).lean())?.about ?? "").startsWith("Intriguing puzzles"), "force mode restores the events.js text");

// Public content tree (portal still "soon").
let tree: any[] = await svc.getPublicContent();
eq(tree.map((s) => s.slug).slice(0, 3), ["project-expo", "art-and-design", "scholar-hunt"], "segments in order");
const scholar = () => tree.find((s) => s.slug === "scholar-hunt");
eq(scholar().events.length, 10, "Scholar Hunt shows 10 pages (Fr. Timm once)");
const fr = () => scholar().events.find((e: any) => e.slug === "fr-timm-memorial-science-olympiad");
eq(fr().children.map((c: any) => c.name), ["Fr. Timm: General Science", "Fr. Timm: Physics", "Fr. Timm: Chemistry", "Fr. Timm: Mathematics", "Fr. Timm: Biology and Life Sciences"], "Fr. Timm children in track order");
ok(!scholar().subSegments.some((e: any) => e.kind === "group") && scholar().subSegments.filter((e: any) => e.groupName).length === 5, "flat registration list has the 5 tracks and no group page");
ok(!("capacity" in scholar().events[0]) && !("deletedAt" in scholar().events[0]), "internal fields are not public");
eq(tree.find((s) => s.slug === "sci-venture").events[0].registrationReason, "portal_soon", "portal soon blocks registration");
await Settings.updateOne({ key: "main" }, { $set: { "portals.participant.status": "open" } });
tree = await svc.getPublicContent();
const find = (slug: string) => tree.flatMap((s) => s.events).find((e: any) => e.slug === slug);
eq([find("hunt-the-hidden").registrationOpen, find("paradox-forum").registrationReason, find("public-quiz").registrationReason, fr().registrationReason], [true, "invite", "onspot", "group"], "open portal: web open, invite, on-spot, group");
await SubSegment.updateOne({ slug: "scrapbook" }, { $set: { capacity: 1 } });
await mongoose.connection.collection("registrations").insertOne({ subSegment: (await SubSegment.findOne({ slug: "scrapbook" }))!._id, registrationStatus: "pending" });
tree = await svc.getPublicContent();
eq(find("scrapbook").registrationReason, "full", "a full event is closed");
await SubSegment.updateOne({ slug: "wall-magazine" }, { $set: { isActive: false } });
tree = await svc.getPublicContent();
eq([find("wall-magazine").registrationReason, tree.find((s) => s.slug === "art-and-design").subSegments.some((e: any) => e.slug === "wall-magazine")], ["event_closed", false], "inactive event stays visible but closed");

// Hide and soft-delete.
const adminList = async (extra: Record<string, unknown> = {}) => svc.listEventsAdmin({ page: 1, limit: 200, ...extra });
await svc.updateEventAdmin(String((await SubSegment.findOne({ slug: "sci-memes" }))!._id), { isVisible: false }, editor);
tree = await svc.getPublicContent();
ok(!find("sci-memes"), "hidden event disappears from the public tree");
await svc.updateEventAdmin(String((await SubSegment.findOne({ slug: "fr-timm-memorial-science-olympiad" }))!._id), { isVisible: false }, editor);
tree = await svc.getPublicContent();
ok(!fr() && !scholar().events.some((e: any) => e.groupName), "hiding the group hides its tracks from the pages");
ok(scholar().subSegments.filter((e: any) => e.groupName).length === 5, "tracks stay registrable for people who already use the dashboard");
await svc.updateEventAdmin(String((await SubSegment.findOne({ slug: "fr-timm-memorial-science-olympiad" }))!._id), { isVisible: true }, editor);

// Segments (admin).
const logo = "https://uploads.test/uploads/asf/content/" + "a".repeat(32) + ".webp";
const seg = await svc.createSegmentAdmin({ name: "Brand New", subtitle: "Sub", logoUrl: logo }, admin);
eq([seg.slug, seg.order, seg.logoUrl], ["brand-new", 10, logo], "segment created at the end with a slugified key");
await fails(() => svc.createSegmentAdmin({ name: "Brand New" }, admin), "SLUG_EXISTS", "duplicate segment refused");
await fails(() => svc.createSegmentAdmin({ name: "Other", logoUrl: "https://evil.test/x.png" }, admin), "VALIDATION_FAILED", "logo must be an upload");
await fails(() => svc.updateSegmentAdmin(String(seg._id), { slug: "changed" }, admin), "SLUG_LOCKED", "segment slug never changes");
const emptyLogo = await svc.createSegmentAdmin({ name: "No Logo" }, admin);
eq(emptyLogo.logoUrl, "", "a segment can exist without a logo (placeholder)");
const proj = await Segment.findOne({ slug: "project-expo" });
await svc.updateSegmentAdmin(String(proj!._id), { name: "Project Expo 2026" }, editor);
eq(await SubSegment.countDocuments({ segmentName: "Project Expo 2026" }), 3, "renaming a segment moves its events");
ok(String((await svc.getPublicContent()).find((s: any) => s.slug === "project-expo").events.length) === "3", "renamed segment still shows its 3 events");
const order = (await svc.listSegmentsAdmin()).map((s: any) => String(s._id));
await svc.reorderSegments([...order].reverse(), editor);
eq((await svc.listSegmentsAdmin()).map((s: any) => s.slug)[0], "no-logo", "reorder saved");
await fails(() => svc.reorderSegments(order.slice(1), editor), "VALIDATION_FAILED", "reorder needs every segment");
await fails(() => svc.deleteSegmentAdmin(String(proj!._id), admin), "SEGMENT_HAS_EVENTS", "segment with events cannot be deleted");
eq((await svc.deleteSegmentAdmin(String(emptyLogo._id), admin)).deleted, true, "empty segment deleted");
await svc.updateSegmentAdmin(String(seg._id), { isVisible: false }, editor);
ok(!(await svc.getPublicContent()).some((s: any) => s.slug === "brand-new"), "hidden segment is not public");

// Events (admin).
const brand = await Segment.findOne({ slug: "brand-new" });
const created = await svc.createEventAdmin({ segmentId: String(brand!._id), name: "Quantum Quiz", registrationFee: 50, registrationType: "team", teamMin: 1, teamMax: 3, categories: [{ key: "junior", label: "Junior", range: "Class 6-8", classes: ["Class 6", "Class 7", "Class 8"] }], applicabilityTags: ["Class 6", "Class 7", "Class 8"], about: "New event", rules: ["Rule one"] }, editor);
eq([created.slug, created.segmentName, created.order, created.teamMax], ["quantum-quiz", "Brand New", 1, 3], "event created with a generated slug");
await fails(() => svc.createEventAdmin({ segmentId: String(brand!._id), name: "Quantum Quiz" }, editor), "SLUG_EXISTS", "duplicate event refused");
await fails(() => svc.createEventAdmin({ segmentId: String(brand!._id), name: "Bad", registrationType: "team", teamMin: 3, teamMax: 2 }, editor), "VALIDATION_FAILED", "team rules checked");
await fails(() => svc.updateEventAdmin(String(created._id), { slug: "other" }, editor), "SLUG_LOCKED", "event slug never changes");
const renamed = await svc.updateEventAdmin(String(created._id), { name: "Quantum Quiz Final", registrationFee: 75, prizeType: "money", prizeAmounts: { first: 1000 } }, editor);
eq([renamed.name, renamed.registrationFee, renamed.slug], ["Quantum Quiz Final", 75, "quantum-quiz"], "rename keeps the slug");
const dup = await svc.duplicateEventAdmin(String(created._id), editor);
eq([dup.slug, dup.isVisible, dup.name], ["quantum-quiz-copy", false, "Quantum Quiz Final (copy)"], "duplicate is a hidden copy");
const track = await SubSegment.findOne({ slug: "fr-timm-memorial-science-olympiad-physics" });
await fails(() => svc.updateEventAdmin(String(track!._id), { segmentId: String(brand!._id) }, editor), "TRACK_CANNOT_MOVE", "a track cannot leave its group");
const moved = await svc.updateEventAdmin(String(created._id), { segmentId: String(proj!._id) }, editor);
eq(moved.segmentName, "Project Expo 2026", "event moved to another segment");
const group = await SubSegment.findOne({ slug: "fr-timm-memorial-science-olympiad" });
await svc.updateEventAdmin(String(group!._id), { name: "Fr. Timm Olympiad" }, editor);
eq(await SubSegment.countDocuments({ groupName: "Fr. Timm Olympiad" }), 5, "renaming a group renames its tracks' groupName");
await fails(() => svc.removeEventAdmin(String(group!._id), "delete", admin), "GROUP_HAS_TRACKS", "group with tracks cannot be removed");

// Delete rules.
const withReg = await SubSegment.findOne({ slug: "rubiks-cube-solving" });
await mongoose.connection.collection("registrations").insertOne({ subSegment: withReg!._id, registrationStatus: "confirmed" });
const soft = await svc.removeEventAdmin(String(withReg!._id), "delete", admin);
eq([soft.mode, soft.registrations], ["soft", 1], "event with registrations is only soft-deleted, even for super");
ok(!!(await SubSegment.findById(withReg!._id))?.deletedAt, "soft-deleted event is kept in the database");
ok(!(await svc.getPublicContent()).flatMap((s: any) => s.events).some((e: any) => e.slug === "rubiks-cube-solving"), "soft-deleted event is not public");
eq((await adminList({ state: "deleted" })).items.map((e: any) => e.slug), ["rubiks-cube-solving"], "deleted filter lists it");
await svc.restoreEventAdmin(String(withReg!._id), editor);
ok(!(await SubSegment.findById(withReg!._id))?.deletedAt, "restore brings it back");
eq((await svc.removeEventAdmin(String(dup._id), "delete", editor)).mode, "soft", "editor can only soft delete");
eq((await svc.removeEventAdmin(String(dup._id), "delete", admin)).mode, "deleted", "super really deletes an event with no registrations");
await fails(() => svc.updateEventAdmin(String(dup._id), { about: "x" }, admin), "NOT_FOUND", "deleted event is gone");

// Reorder events + crest counts.
const insegment = (await adminList({ segmentId: String(proj!._id) })).items.map((e: any) => String(e._id));
await svc.reorderEventsAdmin(String(proj!._id), [...insegment].reverse(), editor);
eq((await adminList({ segmentId: String(proj!._id) })).items.map((e: any) => String(e._id)), [...insegment].reverse(), "event order saved");
await fails(() => svc.reorderEventsAdmin(String(brand!._id), insegment, editor), "VALIDATION_FAILED", "events must belong to the segment");
const all = (await adminList()).items as any[];
const crest = (slug: string) => all.find((e) => e.slug === slug).crestCount;
eq([crest("jagadish-chandra-bose"), crest("wall-magazine"), crest("hunt-the-hidden"), crest("fr-timm-memorial-science-olympiad-physics"), crest("fr-timm-memorial-science-olympiad")], [9, 6, 0, 2, 0], "crest counts: podiums x places; money and group events add none");
eq(all.find((e) => e.slug === "rubiks-cube-solving").registrations.total, 1, "admin list shows registration counts");

// Audit.
const actions = new Set((await AuditLog.find().lean()).map((a: any) => a.action));
for (const a of ["segment.create", "segment.update", "segment.reorder", "segment.delete", "event.create", "event.update", "event.duplicate", "event.soft_delete", "event.delete", "event.restore", "event.reorder"]) ok(actions.has(a), `audit entry ${a}`);

console.log(`Step 11 backend: ${n} checks passed.`);
await mongoose.connection.dropDatabase();
await mongoose.disconnect();
