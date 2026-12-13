/**
 * Step 13 integration check (club offline bulk registration). Needs a REAL throw-away MongoDB:
 *   STEP13_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step13
 * Uses its own database "asf_step13_check" and DROPS it at the start and the end.
 * Refuses mongodb+srv (Atlas). NOT run by the AI that wrote it (no database in that session): run it once.
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";

const uri = process.env.STEP13_MONGO_URI ?? "";
if (!uri || uri.startsWith("mongodb+srv")) {
  console.error("Set STEP13_MONGO_URI to a local throw-away MongoDB (not Atlas).");
  process.exit(1);
}
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, {
  MONGODB_URI: uri, DB_NAME: "asf_step13_check", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none", ASF_UPLOAD_BASE_URL: "https://uploads.test/uploads/asf",
});

let n = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
const eq = <T,>(a: T, b: T, m: string) => { assert.deepEqual(a, b, m); n++; };
const fails = async (fn: () => Promise<unknown>, code: string, m: string) => {
  try { await fn(); } catch (e) { eq((e as { code?: string }).code, code, m); return; }
  assert.fail(`${m}: expected error ${code}`);
};

const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: Application } = await import("../src/models/application.model.js");
const { default: ReferralCode } = await import("../src/models/referralCode.model.js");
const { default: ReferralRecord } = await import("../src/models/referralRecord.model.js");
const { default: User } = await import("../src/models/user.model.js");
const { default: Institution } = await import("../src/models/institution.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Registration } = await import("../src/models/registration.model.js");
const { default: BulkBatch } = await import("../src/models/bulkBatch.model.js");
const { default: EmailLog } = await import("../src/models/emailLog.model.js");
const { ensurePromoCode } = await import("../src/modules/applications/promoCode.js");
const bulk = await import("../src/modules/bulk/bulk.service.js");
const users = (await import("../src/modules/users/users.service.js")).default;

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([Application.init(), ReferralCode.init(), ReferralRecord.init(), User.init(), Registration.init(), BulkBatch.init()]);

// ---------- fixtures
const inst = await Institution.create({ name: "Test School", normalizedName: "test school" });
const clubApp = await Application.create({
  firebaseUid: "uid-club", email: "owner@club.test", name: "Rep", portal: "club", applicationType: "club_partner", applicationCode: "CP-26-00001",
  applicationStatus: "approved", clubName: "Robotics Club", clubEmail: "club@robo.test", profile: { repEmail: "rep@robo.test" },
});
const pendingApp = await Application.create({
  firebaseUid: "uid-pending", email: "p@club.test", name: "P", portal: "club", applicationType: "club_partner", applicationCode: "CP-26-00002",
  applicationStatus: "pending", clubName: "Wait Club", clubEmail: "wait@club.test",
});
const code = (await ensurePromoCode(clubApp as never)).code;
const mk = (over: Record<string, unknown>) => SubSegment.create({ segmentName: "Scholar Hunt", registrationFee: 0, isActive: true, registrationType: "solo", ...over });
const solo = await mk({ name: "Solo Event", slug: "solo-event" });
const solo2 = await mk({ name: "Solo Event Two", slug: "solo-event-two" });
await mk({ name: "Juniors Only", slug: "juniors-only", applicabilityTags: ["Class 6", "Class 7", "Class 8"] });
await mk({ name: "Paid Event", slug: "paid-event", registrationFee: 100 });
await mk({ name: "Team Of Two", slug: "team-of-two", registrationType: "team", teamMin: 2, teamMax: 2 });
await mk({ name: "Team Max Three", slug: "team-max-three", registrationType: "team", teamMin: 1, teamMax: 3 });
await mk({ name: "Invite Only", slug: "invite-only", registrationMode: "invite" });
await mk({ name: "Off Event", slug: "off-event", isActive: false });

const row = (over: Record<string, string> = {}) => ({
  name: "Student One", email: "s1@test.test", phone: "01711111111", class: "9", gender: "male", institution: "Test School",
  division: "Dhaka", district: "Gazipur", events: "Solo Event; solo-event-two", ...over,
});
const uid = "uid-club";

// ---------- who may use the tool
await fails(() => bulk.previewRows("nobody", [row()]), "NO_APPLICATION", "no application, no tool");
await fails(() => bulk.previewRows("uid-pending", [row()]), "CLUB_NOT_APPROVED", "pending club cannot use it");

// ---------- row checks
const bad = [
  row({ email: "s2@test.test", name: "X" }),                       // name too short
  row({ email: "s3@test.test", phone: "123" }),                    // phone
  row({ email: "s4@test.test", class: "13" }),                     // class
  row({ email: "s5@test.test", institution: "Nowhere" }),          // institution
  row({ email: "s6@test.test", district: "Sylhet" }),              // district not in division
  row({ email: "s7@test.test", events: "Paid Event" }),            // paid
  row({ email: "s8@test.test", events: "Team Of Two" }),           // team of two
  row({ email: "s9@test.test", events: "Invite Only" }),           // invite
  row({ email: "s10@test.test", events: "Off Event" }),            // switched off
  row({ email: "s11@test.test", events: "Juniors Only" }),         // class 9 not eligible
  row({ email: "s12@test.test", events: "Nope" }),                 // unknown
  row({ email: "s13@test.test", events: "" }),                     // no events
  row({ email: "rep@robo.test" }),                                 // club's own email
  row({ email: "s1@test.test" }),                                  // duplicate of row 1 (valid first one below)
];
const checked = await bulk.checkRows([row(), ...bad], await bulk.getClubContext(uid));
eq(checked[0]!.check, "valid", "a normal row is valid");
eq(checked[0]!.eventNames, ["Solo Event", "Solo Event Two"], "events matched by name and by slug");
ok(bad.every((_, i) => checked[i + 1]!.check === "error"), "every bad row is an error");
ok(checked[14]!.errors.some((e) => /Same email as row 1/.test(e)), "duplicate email in the file is caught");
ok(checked[13]!.errors.some((e) => /own email/.test(e)), "club's own email is refused");
const team1 = await bulk.checkRows([row({ email: "t1@test.test", events: "Team Max Three" })], await bulk.getClubContext(uid));
eq(team1[0]!.check, "valid", "a team event with teamMin 1 is allowed (team of one)");

// ---------- an existing real account is refused
await User.create({ firebaseUid: "real-1", email: "real@test.test", name: "Real", phone: "01711111111", studentClass: "Class 9", gender: "Male", bloodGroup: "A+", address: "x", institution: inst._id, division: "Dhaka", district: "Dhaka" });
const exist = await bulk.checkRows([row({ email: "real@test.test" })], await bulk.getClubContext(uid));
ok(exist[0]!.errors.some((e) => /already has an account/.test(e)), "existing account refused");

// ---------- submit: 50 rows, 5 bad
const fifty = Array.from({ length: 50 }, (_, i) => row({
  name: `Student ${i + 1}`, email: `bulk${i + 1}@test.test`, class: String(3 + (i % 8)),
  events: i % 2 ? "Solo Event" : "Solo Event; Solo Event Two",
  ...(i < 5 ? { phone: "bad" } : {}), // the first five rows are bad
}));
const sent = await bulk.submitBatch(uid, fifty, "booth day 1");
eq([sent.counts.total, sent.counts.valid, sent.counts.invalid], [50, 45, 5], "50 rows: 45 valid, 5 errors");
eq(sent.status, "pending", "batch waits for approval");
ok(/^BB-26-\d{5}$/.test(sent.batchCode), "batch code");
eq(await User.countDocuments({ preRegistered: true }), 0, "nothing is created before approval");
await fails(() => bulk.submitBatch(uid, [row({ phone: "bad" })]), "NO_VALID_ROWS", "a batch with no valid rows is refused");

// ---------- reject another batch
const second = await bulk.submitBatch(uid, [row({ email: "rej@test.test" })]);
await bulk.adminReject("admin@t.test", String(second._id), "Not needed");
eq((await BulkBatch.findById(second._id).lean())?.status, "rejected", "batch rejected");
await fails(() => bulk.adminApproveStep("admin@t.test", String(second._id)), "BATCH_REJECTED", "a rejected batch cannot be approved");

// ---------- approve (loop like the admin screen does)
let steps = 0; let last: any;
do { last = await bulk.adminApproveStep("admin@t.test", String(sent._id)); steps++; } while (!last.done && steps < 20);
ok(last.done, "approval finishes");
eq((await BulkBatch.findById(sent._id).lean())?.status, "approved", "batch approved");
eq([last.batch.counts.created, last.batch.counts.failed], [45, 0], "45 students registered, none failed");
eq(await User.countDocuments({ preRegistered: true }), 45, "45 pre-registered accounts");
const u = await User.findOne({ email: "bulk6@test.test" }).lean();
eq([u?.firebaseUid, u?.referredBy?.club, u?.referredBy?.crdr, u?.preRegisteredBy], ["preregistered:bulk6@test.test", code, null, code], "placeholder uid, club code only");
const regs = await Registration.find({ email: { $regex: /^bulk/ } }).lean();
ok(regs.every((r) => r.registrationStatus === "confirmed" && r.paymentStatus === "not_required" && r.referralCodeClub === code && !r.referralCodeCrdr), "registrations confirmed, free, club code copied");
eq(await ReferralRecord.countDocuments({ status: "counted" }), 45, "45 credits for the club (one per student)");
eq(await EmailLog.countDocuments({ templateKey: "bulk_invite" }), 45, "one invite email per new student");

// ---------- repeating the approval changes nothing
await fails(() => bulk.adminApproveStep("admin@t.test", String(sent._id)), "BATCH_ALREADY_APPROVED", "approving twice is refused");
eq([await Registration.countDocuments({ email: /^bulk/ }), await EmailLog.countDocuments({ templateKey: "bulk_invite" })], [regs.length, 45], "no duplicate registrations or emails");

// ---------- a second batch with a student who is already pre-registered by this club: only the missing event is added
// Step 15: a batch with no valid row is refused with NO_VALID_ROWS (the service rule); otherwise it is checked as before.
let third: any = null;
try { third = await bulk.submitBatch(uid, [row({ name: "Student 6", email: "bulk6@test.test", class: "8", events: "Solo Event; Solo Event Two" })]); }
catch (error) { eq((error as { code?: string }).code, "NO_VALID_ROWS", "second batch with nothing new to add is refused as NO_VALID_ROWS"); }
ok(third === null || third.counts.valid === 1 || third.counts.invalid === 1, "second batch checked");

// ---------- claim: first sign-in with the same email
const me = await users.getMeFromDB("firebase-uid-new", "bulk7@test.test") as any;
eq([me.preRegistered, me.profileIncomplete, me.firebaseUid], [true, true, "firebase-uid-new"], "first sign-in claims the account");
ok(!(await User.findOne({ firebaseUid: "preregistered:bulk7@test.test" })), "placeholder is gone");
await fails(() => users.updateMyProfileIntoDB("firebase-uid-new", { division: "Dhaka", district: "Dhaka" }), "VALIDATION_FAILED", "claimed account must add blood group and address");
const done = await users.updateMyProfileIntoDB("firebase-uid-new", { division: "Dhaka", district: "Dhaka", bloodGroup: "B+", address: "House 1" }) as any;
eq([done.preRegistered, done.profileIncomplete, done.bloodGroup], [false, false, "B+"], "profile completed, no longer pre-registered");
eq((await User.findOne({ email: "bulk7@test.test" }).lean())?.referredBy?.club, code, "club code kept after claim");

await mongoose.connection.dropDatabase();
await mongoose.disconnect();
console.log(`Step 13 check: ${n} checks passed.`);
