/**
 * Step 8 integration check. Needs a REAL MongoDB, but a throw-away one:
 *   STEP8_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step8
 * It uses its own database "asf_step8_check" and DROPS it at the start and the end.
 * Refuses to run when STEP8_MONGO_URI is missing or points at mongodb+srv (Atlas), so it cannot touch live data.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";

// A throw-away key, only so firebase-admin can start (it is never used to sign in anyone).
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");

const uri = process.env.STEP8_MONGO_URI ?? "";
if (!uri || uri.startsWith("mongodb+srv")) {
  console.error("Set STEP8_MONGO_URI to a local throw-away MongoDB (not Atlas). Example: STEP8_MONGO_URI=mongodb://127.0.0.1:27017");
  process.exit(1);
}
const DB = "asf_step8_check";
Object.assign(process.env, {
  MONGODB_URI: uri, DB_NAME: DB, FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none",
});

const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: Application } = await import("../src/models/application.model.js");
const { default: ReferralCode } = await import("../src/models/referralCode.model.js");
const { default: EmailLog } = await import("../src/models/emailLog.model.js");
const { default: Notification } = await import("../src/models/notification.model.js");
const { default: AuditLog } = await import("../src/models/auditLog.model.js");
const svc = await import("../src/modules/applications/review.service.js");
const V = await import("../src/modules/applications/review.validation.js");

let n = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); n++; };
const eq = <T,>(a: T, b: T, msg: string) => { assert.equal(a, b, msg); n++; };

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([Application.init(), ReferralCode.init(), EmailLog.init()]);

// ---- seed script (runs as the real script, as a child process) --------------
const out = execFileSync("npx", ["tsx", "scripts/seed-test-applications.ts", "--yes", "--crdr", "60", "--club", "12"], { env: process.env, encoding: "utf8" });
ok(out.includes("Created 60 CR/DR and 12 club TEST applications"), "seed script reports what it made");
eq(await Application.countDocuments({ isTestData: true }), 72, "72 test rows");
eq(await Application.countDocuments({ isTestData: true, name: /^\[TEST\] / }), 72 - 0, "all names start with [TEST]");
const actor = { email: "admin@test.local", uid: "admin-uid" };

// ---- validation ---------------------------------------------------------------
ok(!V.reviewSchema.safeParse({}).success, "empty review refused");
ok(!V.reviewSchema.safeParse({ status: "rejected" }).success, "reject needs a reason");
ok(!V.reviewSchema.safeParse({ status: "rejected", reason: "ab" }).success, "reason too short");
ok(V.reviewSchema.safeParse({ status: "rejected", reason: "Not eligible" }).success, "reject with reason ok");
ok(!V.reviewSchema.safeParse({ score: 6 }).success, "score above 5 refused");
ok(!V.reviewSchema.safeParse({ score: 3, hack: 1 }).success, "unknown field refused");
ok(!V.bulkSchema.safeParse({ portal: "crdr", status: "approved", ids: ["a".repeat(24)], filter: {}, confirmCount: 1 }).success, "ids XOR filter");
ok(!V.bulkSchema.safeParse({ portal: "crdr", status: "approved", ids: ["a".repeat(24)] }).success, "confirmCount required unless dryRun");
ok(V.bulkSchema.safeParse({ portal: "crdr", status: "approved", ids: ["a".repeat(24)], dryRun: true }).success, "dryRun needs no confirmCount");
ok(!V.listQuerySchema.safeParse({ portal: "nope" }).success, "bad portal refused");
eq(V.listQuerySchema.parse({ portal: "crdr", status: "" }).status, undefined, "empty filter value ignored");

// ---- list, filters, sort, pagination -------------------------------------------
const list = (q: Record<string, unknown>) => svc.listApplications(V.listQuerySchema.parse({ portal: "crdr", ...q }));
let r = await list({});
eq(r.total, 60, "60 CR/DR rows"); eq(r.items.length, 50, "page size 50");
eq((await list({ page: 2 })).items.length, 10, "page 2 has the rest");
eq((await list({ position: "cr" })).total, 30, "30 CR");
eq((await list({ division: "Dhaka" })).total, 30, "30 from Dhaka");
eq((await list({ q: "TEST-DR-00002" })).total, 1, "search by application code");
eq((await list({ q: "test-crdr-0007@seed.test" })).total, 1, "search by email");
const dbPending = await Application.countDocuments({ portal: "crdr", applicationStatus: "pending" });
eq((await list({ status: "pending" })).total, dbPending, "status filter matches the database");
const exp = await Application.countDocuments({ portal: "crdr", $or: [{ "profile.hasVolunteered": true }, { "profile.hasEventExperience": true }] });
eq((await list({ hasExperience: "yes" })).total, exp, "experience yes filter");
eq((await list({ hasExperience: "yes" })).total + (await list({ hasExperience: "no" })).total, 60, "experience yes + no = all");
const byReach = await list({ sort: "reach", dir: "desc", limit: 50 });
const rank = (b: string | null) => ["below_50", "50_100", "100_200", "200_500", "500_plus"].indexOf(b ?? "");
ok(byReach.items.every((x, i, a) => i === 0 || rank(a[i - 1]!.reachBand as string) >= rank(x.reachBand as string)), "reach sort uses the real band order (500+ first)");
const byScore = await list({ sort: "score", dir: "desc" });
ok(byScore.items[0]!.score !== null, "score sort: scored first when descending");
const scored = await list({ scoreMin: 1, scoreMax: 5 });
ok(scored.total > 0 && scored.items.every((x) => x.score !== null), "score range filter");
eq((await list({ unscored: "yes" })).total + scored.total, 60, "unscored + scored = all");
eq((await svc.listApplications(V.listQuerySchema.parse({ portal: "club" }))).total, 12, "12 clubs");
const booth = await Application.countDocuments({ portal: "club", "profile.offlineBooth": true });
eq((await svc.listApplications(V.listQuerySchema.parse({ portal: "club", offlineBooth: "yes" }))).total, booth, "offline booth filter");
const clubRow = (await svc.listApplications(V.listQuerySchema.parse({ portal: "club", sort: "reach", dir: "desc" }))).items;
ok(clubRow.every((x, i, a) => i === 0 || (a[i - 1]!.participantsCount as number) >= (x.participantsCount as number)), "club reach sort = participants number");
ok(!("phone" in r.items[0]!) && !("email" in r.items[0]!), "list rows carry no phone or email");
eq((await list({ q: ".*" })).total, 0, "search text is escaped (no regex injection)");

// ---- stats ---------------------------------------------------------------------
const st = await svc.applicationStats("crdr");
eq(st.total, 60, "stats total"); eq(Object.values(st.byStatus).reduce((a, b) => a + b, 0), 60, "status counts add up");
eq(st.byDivision.reduce((a, d) => a + Number(d.total), 0), 60, "division counts add up");
eq(st.target, 100, "target from settings (default 100)"); eq(st.approved, 0, "none approved yet"); eq(st.testCount, 60, "test count");

// ---- detail and duplicates --------------------------------------------------------
const dupRow = await Application.findOne({ applicationCode: "TEST-CR-00025" }).lean();
const det = await svc.getApplicationDetail(String(dupRow!._id));
ok(det.duplicates.some((d) => d.reasons.includes("Same phone number")), "duplicate by phone found");
ok(det.duplicates.some((d) => d.reasons.includes("Same Facebook link")), "duplicate by Facebook found");
eq(det.promoCode, null, "no promo code before approval");
ok(det.isTestData === true, "detail marks test data");
try { await svc.getApplicationDetail(String(new mongoose.Types.ObjectId())); ok(false, "should 404"); } catch (e) { eq((e as { statusCode?: number; status?: number }).status ?? (e as { statusCode?: number }).statusCode, 404, "unknown id is 404"); }

// ---- approve: code, notification, history, no email for test rows -----------------
const t1 = String((await Application.findOne({ applicationCode: "TEST-CR-00001" }))!._id);
const a1 = await svc.applyStatusChange(t1, "approved", { actor });
eq(a1.outcome, "changed", "approved"); ok(/^ASF-[0-9A-F]{8}$/.test(a1.promoCode ?? ""), "promo code format");
eq(a1.emailQueued, false, "test rows never queue email");
const codeRow = await ReferralCode.findOne({ applicationId: t1 });
eq(codeRow!.kind, "crdr", "kind = crdr"); eq(codeRow!.referralType, "cr", "referralType = cr"); eq(codeRow!.isActive, true, "active");
const a1b = await svc.applyStatusChange(t1, "approved", { actor });
eq(a1b.outcome, "unchanged", "second approve does nothing"); eq(a1b.promoCode, a1.promoCode, "same code returned");
eq(await ReferralCode.countDocuments({ applicationId: t1 }), 1, "still exactly one code");
const afterA = (await Application.findById(t1).lean())!;
eq(afterA.review?.history?.filter((h) => h.status === "approved").length, 1, "one approved history row");
eq(await Notification.countDocuments({ relatedId: t1 }), 1, "one in-app notification");
ok((await AuditLog.countDocuments({ entityId: t1, action: "application.approved" })) === 1, "one audit entry");

// parallel approvals: only one wins
const t2 = String((await Application.findOne({ applicationCode: "TEST-DR-00002" }))!._id);
const par = await Promise.all(Array.from({ length: 6 }, () => svc.applyStatusChange(t2, "approved", { actor })));
eq(par.filter((x) => x.outcome === "changed").length, 1, "6 parallel approves: exactly one changes it");
eq(await ReferralCode.countDocuments({ applicationId: t2 }), 1, "6 parallel approves: one code");
eq(new Set(par.map((x) => x.promoCode)).size, 1, "all callers see the same code");

// un-approve switches the code off; re-approve brings the same code back
await svc.applyStatusChange(t1, "waitlisted", { actor, sendEmail: false });
eq((await ReferralCode.findOne({ applicationId: t1 }))!.isActive, false, "code deactivated, not deleted");
const re = await svc.applyStatusChange(t1, "approved", { actor });
eq(re.promoCode, a1.promoCode, "same code after re-approval"); eq((await ReferralCode.findOne({ applicationId: t1 }))!.isActive, true, "active again");
eq(await ReferralCode.countDocuments({ applicationId: t1 }), 1, "still one code");

// ---- real (non-test) applications: emails -----------------------------------------
const mk = (over: Record<string, unknown>) => Application.create({
  firebaseUid: `u-${Math.random()}`, email: "real.cr@example.com", name: "Real Student", portal: "crdr", applicationType: "dr",
  applicationCode: `DR-26-${Math.floor(Math.random() * 1e5)}`, division: "Sylhet", district: "Sylhet", institutionName: "Sylhet School",
  reachBand: "100_200", profile: { phone: "01711111111" }, review: { history: [{ status: "pending", by: "x" }] }, ...over,
});
const real = await mk({});
const rid = String(real._id);
const ap = await svc.applyStatusChange(rid, "approved", { actor });
eq(ap.emailQueued, true, "real application: approval email queued");
await svc.applyStatusChange(rid, "approved", { actor });
const mails = await EmailLog.find({ relatedId: rid }).lean();
eq(mails.length, 1, "repeating approve does not queue a second email");
eq(mails[0]!.templateKey, "application_approved_dr", "DR template"); eq(mails[0]!.recipientEmail, "real.cr@example.com", "sent to the applicant");
eq((mails[0]!.vars as Record<string, string>).promoCode, ap.promoCode, "promo code is in the email variables");
eq((mails[0]!.vars as Record<string, string>).dashboardUrl, "https://asf.test/cr-dr/dashboard", "dashboard link");

const club = await mk({
  portal: "club", applicationType: "club_partner", applicationCode: "CP-26-77777", email: "google.owner@example.com", clubName: "Real Club",
  clubEmail: "club@example.com", division: undefined, district: undefined, reachBand: undefined,
  profile: { repName: "Rep", repEmail: "rep@example.com", repPhone: "01722222222", participantsCount: 50, offlineBooth: true },
});
const cid = String(club._id);
await svc.applyStatusChange(cid, "approved", { actor });
const cm = (await EmailLog.findOne({ relatedId: cid }).lean())!;
eq(cm.templateKey, "application_approved_club", "club template"); eq(cm.recipientEmail, "club@example.com", "to the club's official email");
eq(JSON.stringify(cm.cc), JSON.stringify(["rep@example.com"]), "representative in cc");
eq((await ReferralCode.findOne({ applicationId: cid }))!.kind, "club", "club code kind");

// the same Google account can hold a crdr code AND a club code
const both = await mk({ email: "google.owner@example.com", firebaseUid: "u-both", applicationCode: "DR-26-88888" });
await svc.applyStatusChange(String(both._id), "approved", { actor });
eq(await ReferralCode.countDocuments({ userEmail: "google.owner@example.com" }), 2, "one Google account: a crdr code and a club code");

// rejection / waitlist emails and the send switch
const rj = String((await mk({ email: "rj@example.com" }))._id);
await svc.applyStatusChange(rj, "rejected", { actor, reason: "Not eligible" });
eq((await EmailLog.find({ relatedId: rj }).lean()).map((m) => m.templateKey).join(), "application_rejected", "rejection email queued by default");
ok(!JSON.stringify(await EmailLog.find({ relatedId: rj }).lean()).includes("Not eligible"), "internal reason is not in the email");
eq((await Application.findById(rj).lean())!.review?.reason, "Not eligible", "reason stored on the application");
const wl = String((await mk({ email: "wl@example.com" }))._id);
await svc.applyStatusChange(wl, "waitlisted", { actor, sendEmail: false });
eq(await EmailLog.countDocuments({ relatedId: wl }), 0, "sendEmail:false queues nothing");
const sl = String((await mk({ email: "sl@example.com" }))._id);
await svc.applyStatusChange(sl, "shortlisted", { actor });
eq(await EmailLog.countDocuments({ relatedId: sl }), 0, "shortlist sends no email");

// ---- submitReview: score and notes -------------------------------------------------
const rv = await svc.submitReview(t2, { score: 4, notes: "Strong answers" }, actor);
eq(rv.application.review.score, 4, "score saved"); eq(rv.application.review.notes, "Strong answers", "notes saved"); eq(rv.change, null, "no status change");
eq((await svc.submitReview(t2, { score: null }, actor)).application.review.score, null, "score can be cleared");

// ---- bulk ------------------------------------------------------------------------
const pendingIds = (await Application.find({ portal: "crdr", isTestData: true, applicationStatus: "pending" }).limit(20).lean()).map((a) => String(a._id));
const dry = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: pendingIds, dryRun: true }), actor);
eq(dry.willChange, 20, "dry run: 20 would change"); eq(dry.emails, 0, "dry run: test rows send no email");
try { await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: pendingIds, confirmCount: 19 }), actor); ok(false, "should refuse"); }
catch (e) { eq((e as { code?: string }).code, "COUNT_MISMATCH", "wrong confirm count refused"); }
const codesBefore = await ReferralCode.countDocuments();
const run1 = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: pendingIds, confirmCount: 20 }), actor);
eq(run1.dryRun, false, "ran"); eq((run1 as { changed: number }).changed, 20, "20 approved");
eq(await ReferralCode.countDocuments(), codesBefore + 20, "20 new codes");
const run2 = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: pendingIds, dryRun: true }), actor);
eq(run2.willChange, 0, "repeat: nothing left to change");
const run2b = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: pendingIds, confirmCount: 0 }), actor);
eq((run2b as { changed: number }).changed, 0, "repeat: changes nothing"); eq(await ReferralCode.countDocuments(), codesBefore + 20, "repeat: no duplicate codes");
// 20 real rows in a bulk run: exactly one email each, and a repeat adds none
const realIds: string[] = [];
for (let i = 0; i < 12; i++) realIds.push(String((await mk({ email: `bulk${i}@example.com`, applicationCode: `DR-26-5${i}000` }))._id));
const emailsBefore = await EmailLog.countDocuments();
const rr = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: realIds, confirmCount: 12 }), actor) as { changed: number; emailsQueued: number; failed: unknown[] };
eq(rr.changed, 12, "12 real approved"); eq(rr.emailsQueued, 12, "12 emails queued"); eq(rr.failed.length, 0, "no failures");
eq(await EmailLog.countDocuments(), emailsBefore + 12, "exactly 12 new email rows");
await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "approved", ids: realIds, confirmCount: 0 }), actor);
eq(await EmailLog.countDocuments(), emailsBefore + 12, "repeating the bulk action adds no email");
// bulk by filter
const fdry = await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "shortlisted", filter: { status: "pending", position: "dr" }, dryRun: true }), actor);
eq(fdry.total, await Application.countDocuments({ portal: "crdr", applicationStatus: "pending", applicationType: "dr" }), "filter bulk finds the same rows as the list");
try { await svc.bulkStatus(V.bulkSchema.parse({ portal: "crdr", status: "shortlisted", filter: {}, dryRun: true }), actor); ok(true, "60-ish rows is below the limit"); } catch { ok(false, "should not exceed"); }
const approvedNow = await Application.countDocuments({ portal: "crdr", applicationStatus: "approved" });
eq((await svc.applicationStats("crdr")).approved, approvedNow, "stats approved count follows");
eq(await ReferralCode.countDocuments({ kind: "crdr", isActive: true }), approvedNow, "every approved CR/DR has exactly one active code");

// ---- CSV ---------------------------------------------------------------------------
await Application.updateOne({ _id: rid }, { $set: { name: "=HYPERLINK(\"http://x\")" , "profile.motivation": "Line one, with \"quotes\"\nand a new line" } });
const csv = await svc.exportCsv(V.filterSchema.parse({ portal: "crdr", q: "Sylhet School" }));
ok(csv.count >= 1, "csv has rows"); ok(csv.csv.startsWith("\uFEFF\"Application ID\""), "BOM and header");
ok(csv.csv.includes("\"'=HYPERLINK("), "formula cells are neutralised"); ok(csv.csv.includes("\"\"quotes\"\""), "quotes doubled");
const all = await svc.exportCsv(V.filterSchema.parse({ portal: "crdr" }));
eq(all.count, await Application.countDocuments({ portal: "crdr" }), "export covers every row of the portal");
const clubCsv = await svc.exportCsv(V.filterSchema.parse({ portal: "club" }));
ok(clubCsv.csv.split("\r\n")[0]!.includes("Club email"), "club export has club columns");

// ---- router order and roles ----------------------------------------------------------
const { default: adminRouter } = await import("../src/modules/admin/admin.route.js");
const paths = (adminRouter as unknown as { stack: { route?: { path: string; methods: Record<string, boolean> } }[] }).stack.filter((l) => l.route).map((l) => `${Object.keys(l.route!.methods)[0]} ${l.route!.path}`);
ok(paths.indexOf("get /applications/export.csv") < paths.indexOf("get /applications/:id"), "export.csv is declared before /:id");
ok(paths.indexOf("get /applications/stats") < paths.indexOf("get /applications/:id"), "stats is declared before /:id");
for (const p of ["get /applications", "post /applications/bulk-status", "patch /applications/:id/review"]) ok(paths.includes(p), `route ${p}`);

// ---- clean up ---------------------------------------------------------------------------
const clear = execFileSync("npx", ["tsx", "scripts/seed-test-applications.ts", "--clear"], { env: process.env, encoding: "utf8" });
ok(clear.includes("Removed 72 test applications"), "--clear removes the 72 test rows");
eq(await Application.countDocuments({ isTestData: true }), 0, "no test rows left");
ok((await Application.countDocuments()) > 0, "real rows are untouched by --clear");
await mongoose.connection.dropDatabase();
console.log(`All ${n} checks passed.`);
process.exit(0);
