/**
 * Step 14A check (plan v5: passes). Part 1 runs offline. Part 2 needs a REAL throw-away MongoDB:
 *   npm run check:step14a                                              (offline part only)
 *   STEP14A_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14a  (both parts)
 * Part 2 uses its own database "asf_step14a_check" and DROPS it at the start and the end.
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
const { decidePass, computeSales } = await import("../src/modules/passes/passes.service.js");
const { updateSettingsSchema } = await import("../src/modules/settings/settings.validation.js");
const { FULL_PASS_EVENT_SLUGS } = await import("../src/modules/passes/passFlags.js");

// U3 table: how a person ends up with a pass
eq(decidePass({ paid: false, event: false, admin: false }), { type: "limited", source: null }, "nothing -> Limited");
eq(decidePass({ paid: true, event: false, admin: false }), { type: "full", source: "payment" }, "paid -> Full (payment)");
eq(decidePass({ paid: false, event: true, admin: false }), { type: "full", source: "event" }, "flagged event -> Full (event)");
eq(decidePass({ paid: false, event: false, admin: true }), { type: "full", source: "admin" }, "admin grant -> Full (admin)");
eq(decidePass({ paid: true, event: true, admin: true }).source, "payment", "payment wins over event and admin");
eq(decidePass({ paid: false, event: true, admin: true }).source, "event", "event wins over admin");

const full = { enabled: true, fee: 500, title: "Full Pass", lines: [], note: "", salesOpen: true, opensAt: null, closesAt: null, capacity: null };
const now = new Date("2027-01-10T10:00:00+06:00");
eq(computeSales(full as never, "open", 0, now), { salesOpen: true, soldOut: false }, "sales open when everything is on");
eq(computeSales(full as never, "coming_soon", 0, now).salesOpen, false, "D26: portal Soon -> no sales");
eq(computeSales(full as never, "closed", 0, now).salesOpen, false, "D26: portal Closed -> no sales");
eq(computeSales({ ...full, fee: 0 } as never, "open", 0, now).salesOpen, false, "fee 0 -> no sales");
eq(computeSales({ ...full, salesOpen: false } as never, "open", 0, now).salesOpen, false, "salesOpen switch off -> no sales");
eq(computeSales({ ...full, opensAt: "2027-02-01T00:00:00.000Z" } as never, "open", 0, now).salesOpen, false, "before opensAt -> no sales");
eq(computeSales({ ...full, closesAt: "2027-01-01T00:00:00.000Z" } as never, "open", 0, now).salesOpen, false, "after closesAt -> no sales");
eq(computeSales({ ...full, capacity: 2 } as never, "open", 2, now), { salesOpen: false, soldOut: true }, "D25: capacity reached -> sold out");
eq(computeSales({ ...full, enabled: false, capacity: 1 } as never, "open", 5, now).soldOut, false, "disabled pass is never 'sold out'");

const parse = (b: unknown) => updateSettingsSchema.safeParse(b);
ok(parse({ passes: { full: { fee: 500, lines: ["Lunch on Friday", "Snacks and coffee"] } } }).success, "pass settings accepted");
ok(!parse({ passes: { full: { fee: 99.5 } } }).success, "fractional fee refused");
ok(!parse({ passes: { full: { lines: ["x".repeat(121)] } } }).success, "line over 120 characters refused");
ok(!parse({ passes: { full: { price: 5 } } }).success, "unknown field refused (strict)");
const num = parse({ payments: { manual: { number: "+880 1711-000000" } } });
eq(num.success && num.data.payments?.manual?.number, "01711000000", "bKash number normalised to 01XXXXXXXXX");
ok(!parse({ payments: { manual: { number: "12345" } } }).success, "non-BD bKash number refused");
ok(!parse({ payments: { activeMode: "cash" } }).success, "unknown payment mode refused");
ok(!parse({ generalFee: { enabled: true, amount: 100, exemptSegmentIds: [], includes: [] } }).success, "D19: general fee cannot be switched on");
ok(parse({ generalFee: { enabled: false, amount: 100, exemptSegmentIds: [], includes: [] } }).success, "general fee OFF still accepted");
ok(!parse({ offers: { mode: "raffle" } }).success, "unknown offer mode refused");
eq([...FULL_PASS_EVENT_SLUGS].sort(), ["jagadish-chandra-bose", "jamal-nazrul-islam", "nikola-tesla", "scrapbook", "wall-magazine"], "D18 flagged slugs");
console.log(`Part 1 (offline): ${n} checks passed.`);

// ---------- Part 2: database -------------------------------------------------------------------
const uri = process.env.STEP14A_MONGO_URI ?? "";
if (!uri) { console.log("Part 2 skipped: set STEP14A_MONGO_URI to a local throw-away MongoDB to run it."); process.exit(0); }
if (uri.startsWith("mongodb+srv")) { console.error("Refusing to run against Atlas (mongodb+srv)."); process.exit(1); }

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, {
  MONGODB_URI: uri, DB_NAME: "asf_step14a_check", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none",
});
const here = path.dirname(fileURLToPath(import.meta.url));
const events = await import(pathToFileURL(path.resolve(here, "../../asf-client/src/data/events.js")).href);
const { planFromEvents } = await import("./lib/eventStructurePlan.js");
const plan = planFromEvents(events.SEGMENTS, events.ALL_CATEGORIES);
const by = (slug: string) => plan.find((p: any) => p.slug === slug)!;

const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: User } = await import("../src/models/user.model.js");
const { default: Institution } = await import("../src/models/institution.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Registration } = await import("../src/models/registration.model.js");
const { default: AuditLog } = await import("../src/models/auditLog.model.js");
const usersService = (await import("../src/modules/users/users.service.js")).default;
const regService = (await import("../src/modules/registrations/registrations.service.js")).default;
const passes = await import("../src/modules/passes/passes.service.js");
const settings = await import("../src/modules/settings/settings.service.js");
const content = await import("../src/modules/segments/content.service.js");
const { loadFeeRule } = await import("../src/modules/settings/generalFee.js");

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([User.init(), SubSegment.init(), Registration.init()]);
const p1 = n;
const ADMIN = "admin@t.test";

const school = await Institution.create({ name: "Test School", normalizedName: "test school" });
const base = { name: "Student", phone: "+8801711111111", gender: "Male", bloodGroup: "A+", address: "Dhaka", division: "Dhaka", district: "Gazipur", institution: String(school._id), studentClass: "Class 9" };
const mk = (uid: string, over: Record<string, unknown> = {}) =>
  usersService.createUserIntoDB({ ...base, ...over } as never, { firebaseUid: uid, email: `${uid}@t.test`, emailVerified: true });
const mkEvent = (slug: string, over: Record<string, unknown> = {}) => {
  const p: any = by(slug);
  return SubSegment.create({ segmentName: p.segmentName, name: p.name, slug, isActive: true, ...p.fields, ...over });
};
const passOf = async (uid: string) => {
  const u = await User.findOne({ email: `${uid}@t.test` }).select("pass").lean();
  return [(u?.pass as any)?.type ?? "limited", (u?.pass as any)?.source ?? null];
};

// Participant code and default pass
const a = await mk("a");
ok(/^ASF26-\d{5}$/.test(String(a.participantCode)), `participant code given at profile creation (${a.participantCode})`);
const b = await mk("b");
ok(String(b.participantCode) > String(a.participantCode), "codes go up");
const c = await mk("c");
const d = await mk("d", { gender: "Female" });
void c; void d;
eq(await passOf("a"), ["limited", null], "new participant is Limited");
const mine = await passes.getMyPass("a@t.test");
eq([mine.type, mine.purchase.available, mine.purchase.message], ["limited", false, "Payment opens soon"], "GET /me/pass: Limited, no payment possible yet");
await fails(() => passes.getMyPass("nobody@t.test"), "PROFILE_NOT_FOUND", "GET /me/pass needs a profile");

// Legacy profile without a code: backfill / first read
await User.create({ firebaseUid: "old", email: "old@t.test", name: "Old", phone: "01711111112", studentClass: "Class 9", gender: "Male", bloodGroup: "A+", address: "x", institution: school._id });
const codes = await Promise.all([1, 2, 3, 4, 5].map(() => passes.ensureParticipantCode("old@t.test")));
eq(new Set(codes).size, 1, "5 parallel ensureParticipantCode calls give ONE code");
eq((await usersService.getMeFromDB("old")).participantCode, codes[0], "GET /users/me returns the code");

// Events
const wall = await mkEvent("wall-magazine", { grantsFullPass: true });
const memes = await mkEvent("sci-memes", { applicabilityTags: [], categories: [] });
const expo = await mkEvent("nikola-tesla", { grantsFullPass: true });
const hunt = await mkEvent("hunt-the-hidden", { coveredByFullPass: true, applicabilityTags: [], categories: [] });

// A Limited person can register (never blocked)
const rm = await regService.createRegistrationIntoDB("a", { subSegmentId: String(memes._id), registrationType: "solo" } as never);
eq(rm.registrationStatus, "confirmed", "Limited person registers a normal free event");
eq(await passOf("a"), ["limited", null], "normal free event keeps Limited");

// Wall Magazine team of two (both confirmed) -> both Full (event)
const rw = await regService.createRegistrationIntoDB("a", { subSegmentId: String(wall._id), registrationType: "team", teamName: "Team W", teamMemberEmails: ["b@t.test"] } as never);
eq(rw.registrationStatus, "confirmed", "Wall Magazine registration confirmed at once (free)");
eq([await passOf("a"), await passOf("b")], [["full", "event"], ["full", "event"]], "both Wall Magazine members are Full (event)");
eq(await passes.recomputePass("b@t.test"), null, "recomputePass is idempotent (second run changes nothing)");
await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(() => passes.recomputePass("a@t.test")));
eq(await passOf("a"), ["full", "event"], "8 parallel recomputes leave the same pass");

// Admin rejects the confirmed free registration -> both Limited
await regService.updateRegistrationStatusIntoDB(ADMIN, String(rw._id), { status: "rejected", rejectionReason: "Rules broken" } as never);
eq((await Registration.findById(rw._id).lean())?.registrationStatus, "rejected", "confirmed free registration can be rejected");
eq([await passOf("a"), await passOf("b")], [["limited", null], ["limited", null]], "rejecting it makes both Limited again");
await fails(() => regService.updateRegistrationStatusIntoDB(ADMIN, String(rm._id), { status: "confirmed" } as never), /Only pending/, "a confirmed registration still cannot be 'confirmed' again");

// One member had also paid -> stays Full after a later rejection
await mongoose.connection.db!.collection("payment_orders").insertOne({ orderCode: "ASF-PAY-000001", email: "b@t.test", kind: "full_pass", state: "paid", amount: 500 });
await passes.recomputePass("b@t.test");
eq(await passOf("b"), ["full", "payment"], "a paid full_pass order -> Full (payment)");
const rw2 = await regService.createRegistrationIntoDB("a", { subSegmentId: String(wall._id), registrationType: "team", teamName: "Team W2", teamMemberEmails: ["b@t.test"] } as never);
eq([await passOf("a"), await passOf("b")], [["full", "event"], ["full", "payment"]], "re-registered: leader Full (event), paid member keeps source payment");
await regService.updateRegistrationStatusIntoDB(ADMIN, String(rw2._id), { status: "rejected", rejectionReason: "Again" } as never);
eq([await passOf("a"), await passOf("b")], [["limited", null], ["full", "payment"]], "unpaid member back to Limited, paying member stays Full");
// refund (14B sets state refunded) -> Limited
await mongoose.connection.db!.collection("payment_orders").updateOne({ email: "b@t.test" }, { $set: { state: "refunded" } });
await passes.recomputePass("b@t.test");
eq(await passOf("b"), ["limited", null], "refunded Full Pass falls back to Limited");

// D17: a leader's pass never upgrades a teammate of another event; cancel falls back
const re = await regService.createRegistrationIntoDB("c", { subSegmentId: String(expo._id), registrationType: "team", teamName: "Team E", teamMemberEmails: [] } as never);
eq(await passOf("c"), ["full", "event"], "Project Expo (flagged) gives Full");
await regService.cancelRegistrationFromDB("c", String(re._id));
eq(await passOf("c"), ["limited", null], "cancelling the Expo registration -> Limited");

// Admin grant and revoke (audited)
const g = await passes.grantPass("c@t.test", "Volunteer of the club", ADMIN);
eq([g.type, g.source], ["full", "admin"], "admin grant -> Full (admin)");
ok(await AuditLog.exists({ action: "pass.grant", entityId: "c@t.test", actorEmail: ADMIN }), "grant written to the audit log");
await fails(() => passes.grantPass("c@t.test", "twice", ADMIN), "PASS_ALREADY_GRANTED", "second grant refused");
await fails(() => passes.grantPass("ghost@t.test", "who", ADMIN), "PARTICIPANT_NOT_FOUND", "grant to unknown email refused");
const rv = await passes.revokePass("c@t.test", "Mistake", ADMIN);
eq([rv.type, rv.stillFull], ["limited", false], "revoke -> Limited");
ok(await AuditLog.exists({ action: "pass.revoke", entityId: "c@t.test" }), "revoke written to the audit log");
await fails(() => passes.revokePass("c@t.test", "again", ADMIN), "PASS_NO_ADMIN_GRANT", "revoke without a grant refused");
// grant while an event already holds: revoke keeps Full
await regService.createRegistrationIntoDB("c", { subSegmentId: String(expo._id), registrationType: "team", teamName: "Team E2", teamMemberEmails: [] } as never);
await passes.grantPass("c@t.test", "Belt and braces", ADMIN);
eq(await passOf("c"), ["full", "event"], "event wins over admin as the source");
eq((await passes.revokePass("c@t.test", "not needed", ADMIN)).stillFull, true, "revoke keeps Full when an event still holds");

// Turning the flag off in the Events form recomputes everyone in that event
await content.updateEventAdmin(String(expo._id), { grantsFullPass: false }, { email: ADMIN, role: "super" });
eq(await passOf("c"), ["limited", null], "flag turned off in the event form -> Limited");
await content.updateEventAdmin(String(expo._id), { grantsFullPass: true }, { email: ADMIN, role: "super" });
eq(await passOf("c"), ["full", "event"], "flag turned on again -> Full");

// coveredByFullPass: only heads holding a Full Pass at registration time are waived (stored in feeCharged)
await passes.grantPass("a@t.test", "Hunt test", ADMIN);
const pay = { paymentMethod: "bkash", transactionId: "TRXHUNT001" };
const rh = await regService.createRegistrationIntoDB("a", { subSegmentId: String(hunt._id), registrationType: "team", teamName: "Hunters", teamMemberEmails: ["b@t.test"], ...pay } as never);
eq([rh.feeCharged, rh.registrationStatus], [100, "pending"], "covered event: Full leader free, Limited teammate pays 100");
await regService.cancelRegistrationFromDB("a", String(rh._id));
await passes.grantPass("b@t.test", "Hunt test", ADMIN);
const rh2 = await regService.createRegistrationIntoDB("a", { subSegmentId: String(hunt._id), registrationType: "team", teamName: "Hunters2", teamMemberEmails: ["b@t.test"] } as never);
eq([rh2.feeCharged, rh2.registrationStatus, rh2.paymentStatus], [0, "confirmed", "not_required"], "covered event: both Full -> free, confirmed");
await SubSegment.updateOne({ _id: hunt._id }, { $set: { coveredByFullPass: false } });
const hunt2 = await mkEvent("hunt-the-hidden", { slug: "hunt-2", name: "Hunt 2", applicabilityTags: [], categories: [] });
const rh3 = await regService.createRegistrationIntoDB("c", { subSegmentId: String(hunt2._id), registrationType: "team", teamName: "H3", teamMemberEmails: ["d@t.test"], paymentMethod: "bkash", transactionId: "TRXHUNT003" } as never).catch((e) => e);
// c and d differ in gender (sameGender rule), so use b instead to check the plain fee
void rh3;
await passes.revokePass("b@t.test", "x", ADMIN);
const rh4 = await regService.createRegistrationIntoDB("c", { subSegmentId: String(hunt2._id), registrationType: "team", teamName: "H4", teamMemberEmails: ["b@t.test"], paymentMethod: "bkash", transactionId: "TRXHUNT004" } as never);
eq(rh4.feeCharged, 200, "not covered: 100 BDT per head even for a Full holder");

// General fee is forced off (D19), whatever the database says
await settings.getSettingsDoc();
await mongoose.connection.db!.collection("settings").updateOne({ key: "main" }, { $set: { "generalFee.enabled": true, "generalFee.amount": 300 } });
eq((await loadFeeRule()).fee({ registrationFee: 0 }), 0, "general fee forced off even when stored as on");

// Admin settings -> public settings
await settings.updateAdminSettings({ passes: { full: { fee: 500, enabled: true, lines: ["Lunch on Friday", "Snacks and coffee"], salesOpen: true } }, payments: { activeMode: "manual", manual: { number: "01711000000" } } } as never, ADMIN);
const pub = await settings.getPublicSettings();
eq(pub.passes.full.lines, ["Lunch on Friday", "Snacks and coffee"], "Full Pass lines from the admin appear in public settings");
eq(pub.passes.full.salesOpen, false, "participant portal still Soon -> salesOpen false");
ok(!JSON.stringify(pub).includes("01711000000"), "public settings never contain the bKash number");
eq(pub.paymentMode, "manual", "public settings show the payment mode");
eq(pub.offer, null, "T-shirt offer hidden by default");
ok(await AuditLog.exists({ action: "settings.update", actorEmail: ADMIN }), "settings change audited");
await settings.applyPortalAction("participant", { action: "open" } as never, ADMIN);
eq((await settings.getPublicSettings()).passes.full.salesOpen, true, "portal open + pass on + fee set -> salesOpen");
await settings.updateAdminSettings({ passes: { full: { capacity: 1 } } } as never, ADMIN);
await mongoose.connection.db!.collection("payment_orders").insertOne({ email: "d@t.test", kind: "full_pass", state: "paid" });
await passes.recomputePass("d@t.test");
const pub2 = await settings.getPublicSettings();
eq([pub2.passes.full.salesOpen, pub2.passes.full.soldOut], [false, true], "capacity reached -> sold out");
await fails(() => settings.updateAdminSettings({ passes: { full: { opensAt: new Date("2027-03-01"), closesAt: new Date("2027-02-01") } } } as never, ADMIN), "INVALID_DATE", "sales must open before they close");
await settings.updateAdminSettings({ offers: { mode: "first_n", visibleToPublic: true, publicText: "Free T-shirt for the first 1000" } } as never, ADMIN);
eq((await settings.getPublicSettings()).offer, { text: "Free T-shirt for the first 1000" }, "offer shown only when visible and written");

// Stats and holders list
const st = await passes.passStats();
ok(st.full >= 2 && st.fullBySource.payment === 1 && st.capacityUsed === 1, "stats count Full holders by source");
const holders = await passes.listHolders({ type: "full", page: 1, limit: 50 });
ok(holders.items.every((h: any) => h.type === "full") && holders.total === st.full, "holders list filters by type");
eq((await passes.listHolders({ q: String(a.participantCode), page: 1, limit: 50 })).total, 1, "search by participant code");

await mongoose.connection.dropDatabase();
await mongoose.disconnect();
console.log(`Part 2 (database): ${n - p1} checks passed. Total ${n}.`);
process.exit(0);
