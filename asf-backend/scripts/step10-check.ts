/**
 * Step 10 check. Part 1 runs offline (no database). Part 2 needs a REAL throw-away MongoDB:
 *   npm run check:step10                                         (offline part only)
 *   STEP10_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step10   (both parts)
 * Part 2 uses its own database "asf_step10_check" and DROPS it at the start and the end.
 * Refuses mongodb+srv (Atlas), so it can never touch live data.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

let n = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); n++; };
const eq = <T,>(a: T, b: T, msg: string) => { assert.deepEqual(a, b, msg); n++; };
const fails = async (fn: () => Promise<unknown>, test: string | RegExp, msg: string) => {
  try { await fn(); } catch (e) {
    const err = e as { code?: string; message?: string };
    if (typeof test === "string") eq(err.code, test, msg); else ok(test.test(String(err.message)), `${msg} (got: ${err.message})`);
    return;
  }
  assert.fail(`${msg}: expected an error`);
};

// ---------- Part 1: offline ------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
const events = await import(pathToFileURL(path.resolve(here, "../../asf-client/src/data/events.js")).href);
const { planFromEvents } = await import("./lib/eventStructurePlan.js");
const { isEligible, eligibleClasses, isRegistrationOpen, takesWebRegistration } = await import("../src/utils/eventRules.js");
const { parseStructuralFields } = await import("../src/modules/segments/structuralFields.js");

const plan = planFromEvents(events.SEGMENTS, events.ALL_CATEGORIES);
const by = (slug: string) => plan.find((p: any) => p.slug === slug)!;
eq(plan.length, 35, "35 sub-segments planned (31 pages, Fr. Timm = 5 tracks)");
eq(new Set(plan.map((p: any) => p.slug)).size, plan.length, "slugs are unique");
const gs = by("fr-timm-memorial-science-olympiad-general-science");
eq(gs.name, "Fr. Timm: General Science", "track name is the admin regName");
eq(gs.fields.groupName, "Fr. Timm Memorial Science Olympiad", "track has the groupName");
ok(isEligible(gs.fields as never, { studentClass: "Class 3" }), "Class 3 can take General Science");
ok(!isEligible(gs.fields as never, { studentClass: "Class 11" }), "Class 11 cannot take General Science");
ok(isEligible(by("fr-timm-memorial-science-olympiad-physics").fields as never, { studentClass: "Class 11" }), "Class 11 can take Physics");
ok(!isEligible(by("fr-timm-memorial-science-olympiad-physics").fields as never, { studentClass: "Class 8" }), "Class 8 cannot take Physics");
eq(by("gkc-old-school-quiz").fields.applicabilityTags, [], "Old School Quiz has no class limit");
ok(isEligible(by("gkc-old-school-quiz").fields as never, { studentClass: "Other" }), "alumni (Other) can take Old School Quiz");
ok(!isEligible(by("nikola-tesla").fields as never, { studentClass: "Class 4" }), "Project Expo has no Primary");
ok(!isEligible(by("wall-magazine").fields as never, { studentClass: "Class 5" }), "Wall Magazine starts at Class 6");
const hth = by("hunt-the-hidden").fields;
eq([hth.registrationType, hth.teamMin, hth.teamMax, hth.registrationFee, hth.feeMode, hth.sameGender, hth.prizeType], ["team", 2, 2, 100, "per_head", true, "money"], "Hunt the Hidden preset");
eq((hth.rounds as any[]).map((r) => r.key), ["preliminary", "final"], "Hunt the Hidden: one registration, two rounds");
eq([by("theorem-vault").fields.teamMin, by("theorem-vault").fields.teamMax], [1, 2], "maximum-2 event has teamMin 1");
eq(by("paradox-forum").fields.registrationMode, "invite", "Paradox Forum is invite only");
eq(by("public-quiz").fields.registrationMode, "onspot", "Public Quiz is on the spot");
eq([by("sci-lens").fields.submissionKind, by("digital-poster-design").fields.submissionKind, by("rubiks-cube-solving").fields.submissionKind], ["link", "file", "none"], "submission kinds");
eq([by("jagadish-chandra-bose").fields.podiums, by("wall-magazine").fields.podiums, gs.fields.podiums], [3, 2, 1], "podiums");
eq(eligibleClasses({ applicabilityTags: [], categories: [{ classes: ["Class 1"] }] }), ["Class 1"], "categories are the fallback for applicabilityTags");
ok(!takesWebRegistration({ registrationMode: "invite" }) && !takesWebRegistration({ deletedAt: new Date() }) && !takesWebRegistration({ kind: "group" }), "invite, deleted, group never take web registration");
ok(!isRegistrationOpen({ isActive: true, registrationMode: "onspot" }) && isRegistrationOpen({ isActive: true }), "on-spot event is never open on the website");
eq(parseStructuralFields({ slug: "Hunt-The-Hidden", registrationMode: "web", submissionKind: "link" }), { slug: "hunt-the-hidden", registrationMode: "web", submissionKind: "link" }, "structural fields parse");
await fails(async () => parseStructuralFields({ registrationMode: "phone" }), "VALIDATION_FAILED", "bad registrationMode refused");
await fails(async () => parseStructuralFields({ categories: [{ key: "x", classes: ["Class 13"] }] }), "VALIDATION_FAILED", "unknown class refused");
console.log(`Part 1 (offline): ${n} checks passed.`);

// ---------- Part 2: database -------------------------------------------------------------------
const uri = process.env.STEP10_MONGO_URI ?? "";
if (!uri) { console.log("Part 2 skipped: set STEP10_MONGO_URI to a local throw-away MongoDB to run it."); process.exit(0); }
if (uri.startsWith("mongodb+srv")) { console.error("Refusing to run against Atlas (mongodb+srv)."); process.exit(1); }

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, {
  MONGODB_URI: uri, DB_NAME: "asf_step10_check", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none",
});
const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: User } = await import("../src/models/user.model.js");
const { default: Institution } = await import("../src/models/institution.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Registration } = await import("../src/models/registration.model.js");
const usersService = (await import("../src/modules/users/users.service.js")).default;
const regService = (await import("../src/modules/registrations/registrations.service.js")).default;
const segService = (await import("../src/modules/segments/segments.service.js")).default;

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([User.init(), SubSegment.init(), Registration.init()]);
const p1 = n;

const school = await Institution.create({ name: "Test School", normalizedName: "test school" });
const other = await Institution.create({ name: "Other School", normalizedName: "other school" });
const base = { name: "Student", phone: "+8801711111111", gender: "Male", bloodGroup: "A+", address: "Dhaka", division: "Dhaka", district: "Gazipur", institution: String(school._id) };
const mk = (uid: string, over: Record<string, unknown>) =>
  usersService.createUserIntoDB({ ...base, ...over } as never, { firebaseUid: uid, email: `${uid}@t.test`, emailVerified: true });

// Profile
const c3 = await mk("c3", { studentClass: "Class 3", whatsapp: "8801811111111", facebookUrl: "https://www.facebook.com/someone" });
eq([c3.phone, c3.whatsapp, c3.division, c3.district], ["01711111111", "01811111111", "Dhaka", "Gazipur"], "Class 3 profile saved, phones normalised");
await fails(() => mk("bad1", { studentClass: "Class 9", district: "Sylhet" }), /does not belong/, "district outside the division refused");
await fails(() => mk("bad2", { studentClass: "Class 9", phone: "12345" }), /Bangladesh mobile/, "non-BD phone refused");
await fails(() => mk("bad3", { studentClass: "Class 9", facebookUrl: "https://evil.example/x" }), /facebook/i, "non-Facebook URL refused");
await fails(() => mk("bad4", { studentClass: "Class 9", division: "" }), /division is required/, "division required for new profiles");
const legacy = await User.create({ firebaseUid: "old", email: "old@t.test", name: "Old", phone: "01711111112", studentClass: "Class 9", gender: "Male", bloodGroup: "A+", address: "x", institution: school._id });
eq((await usersService.getMeFromDB("old")).profileIncomplete, true, "old profile is marked incomplete");
const done = await usersService.updateMyProfileIntoDB("old", { division: "Sylhet", district: "Sylhet", whatsapp: "", facebookUrl: "" });
eq([done.profileIncomplete, done.division], [false, "Sylhet"], "old profile completed through PATCH /me/profile");
void legacy;

// Events from the plan (as the backfill would make them)
const mkEvent = (slug: string, over: Record<string, unknown> = {}) => {
  const p: any = by(slug);
  return SubSegment.create({ segmentName: p.segmentName, name: p.name, slug, isActive: true, ...p.fields, ...over });
};
const gsEv = await mkEvent("fr-timm-memorial-science-olympiad-general-science");
const phy = await mkEvent("fr-timm-memorial-science-olympiad-physics");
const chem = await mkEvent("fr-timm-memorial-science-olympiad-chemistry");
const hunt = await mkEvent("hunt-the-hidden");
const vault = await mkEvent("theorem-vault");
const paradox = await mkEvent("paradox-forum");
const pquiz = await mkEvent("public-quiz");
const oldq = await mkEvent("gkc-old-school-quiz");

const c11 = await mk("c11", { studentClass: "Class 11" });
const c11b = await mk("c11b", { studentClass: "Class 11" });
const c11f = await mk("c11f", { studentClass: "Class 11", gender: "Female" });
const c11o = await mk("c11o", { studentClass: "Class 11", institution: String(other._id) });
const alum = await mk("alum", { studentClass: "Other" });
void c11o;

await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(gsEv._id) } as never), "CLASS_NOT_ELIGIBLE", "Class 11 refused for General Science by the API");
const r3 = await regService.createRegistrationIntoDB("c3", { subSegmentId: String(gsEv._id) } as never);
eq([r3.registrationStatus, r3.feeCharged, r3.groupName], ["confirmed", 0, "Fr. Timm Memorial Science Olympiad"], "Class 3 registers General Science (free, groupName copied)");
await fails(() => regService.createRegistrationIntoDB("c3", { subSegmentId: String(phy._id) } as never), "CLASS_NOT_ELIGIBLE", "Class 3 refused for Physics");
await regService.createRegistrationIntoDB("c11", { subSegmentId: String(phy._id) } as never);
const rc = await regService.createRegistrationIntoDB("c11", { subSegmentId: String(chem._id) } as never);
ok(rc._id, "registering Physics does not block Chemistry (per-track uniqueness)");
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(phy._id) } as never), /already registered/, "second Physics registration refused");
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(paradox._id) } as never), "EVENT_INVITE_ONLY", "invite event refused");
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(pquiz._id) } as never), "EVENT_ONSPOT_ONLY", "on-spot event refused");
const ro = await regService.createRegistrationIntoDB("alum", { subSegmentId: String(oldq._id) } as never);
ok(ro._id, "Old School Quiz open to class Other");

// Hunt the Hidden
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(hunt._id), teamName: "A", teamMemberEmails: [], paymentMethod: "bKash", transactionId: "TX1111" } as never), /Team size/, "Hunt the Hidden needs exactly 2");
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(hunt._id), teamName: "A", teamMemberEmails: ["c11f@t.test"], paymentMethod: "bKash", transactionId: "TX1111" } as never), /same gender/, "mixed gender refused");
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(hunt._id), teamName: "A", teamMemberEmails: ["c11o@t.test"], paymentMethod: "bKash", transactionId: "TX1111" } as never), /different institution/, "other school refused");
const rh = await regService.createRegistrationIntoDB("c11", { subSegmentId: String(hunt._id), teamName: "A", teamMemberEmails: ["c11b@t.test"], paymentMethod: "bKash", transactionId: "TX1111" } as never);
eq([rh.feeCharged, rh.registrationStatus], [200, "pending"], "Hunt the Hidden team of 2 charged 200 BDT");

// Maximum-N event: a team of one is allowed
const rv = await regService.createRegistrationIntoDB("c11f", { subSegmentId: String(vault._id), teamName: "Solo team", teamMemberEmails: [] } as never);
eq(rv.registrationType, "team", "teamMin 1: a team of one is accepted");

// Groups, soft delete, visibility
const group = await SubSegment.create({ segmentName: "Scholar Hunt", name: "Group page", kind: "group", registrationFee: 0, isActive: true });
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(group._id) } as never), "EVENT_IS_GROUP", "group itself cannot be registered");
await SubSegment.updateOne({ _id: oldq._id }, { $set: { deletedAt: new Date() } });
await fails(() => regService.createRegistrationIntoDB("c11", { subSegmentId: String(oldq._id) } as never), /Event not found/, "soft-deleted event refused");
await SubSegment.updateOne({ _id: vault._id }, { $set: { isVisible: false } });
const pub = (await segService.getSegmentsFromDB()).flatMap((s: any) => s.subSegments);
ok(!pub.some((s: any) => String(s._id) === String(oldq._id) || String(s._id) === String(vault._id)), "hidden and deleted events are not public");

// Admin update path accepts structural fields and teamMin 1
const upd = await segService.updateSubSegmentIntoDB(String(phy._id), { groupName: "Fr. Timm Memorial Science Olympiad", submissionKind: "none", registrationType: "team", teamMin: 1, teamMax: 3 } as never);
eq([upd.teamMin, upd.teamMax], [1, 3], "admin can set teamMin 1 for a team event");
await fails(() => segService.updateSubSegmentIntoDB(String(chem._id), { slug: "hunt-the-hidden" } as never), /duplicate|already|exists/i, "duplicate slug refused");

const mine = await regService.getMyRegistrationsFromDB("c11");
ok(mine.some((r: any) => r.subSegment?.groupName === "Fr. Timm Memorial Science Olympiad"), "my registrations carry groupName for the dashboard");

await mongoose.connection.dropDatabase();
await mongoose.disconnect();
console.log(`Part 2 (database): ${n - p1} checks passed. Total ${n}.`);
process.exit(0);
