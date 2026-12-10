/**
 * Step 9 integration check. Needs a REAL MongoDB, but a throw-away one:
 *   STEP9_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step9
 * Uses its own database "asf_step9_check" and DROPS it at the start and the end.
 * Refuses to run for mongodb+srv (Atlas), so it can never touch live data.
 * It also builds a real certificate PDF from a generated template (a local fake server stands in for Hostinger).
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { PDFDocument } from "pdf-lib";

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
const uri = process.env.STEP9_MONGO_URI ?? "";
if (!uri || uri.startsWith("mongodb+srv")) {
  console.error("Set STEP9_MONGO_URI to a local throw-away MongoDB (not Atlas). Example: STEP9_MONGO_URI=mongodb://127.0.0.1:27017");
  process.exit(1);
}

// A tiny web server that plays the role of uploads.ndscbd.net and serves the template PDF.
const templatePdf = await (async () => { const d = await PDFDocument.create(); d.addPage([842, 595]); return Buffer.from(await d.save()); })();
const server = createServer((req, res) => { res.setHeader("Content-Type", "application/pdf"); res.end(templatePdf); });
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const port = (server.address() as { port: number }).port;
const BASE = `http://127.0.0.1:${port}/uploads/asf`;

Object.assign(process.env, {
  MONGODB_URI: uri, DB_NAME: "asf_step9_check", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: fakeKey, APP_URL: "https://asf.test", MAIL_PROVIDER: "none", ASF_UPLOAD_BASE_URL: BASE,
});

const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const { default: Application } = await import("../src/models/application.model.js");
const { default: ReferralCode } = await import("../src/models/referralCode.model.js");
const { default: ReferralRecord } = await import("../src/models/referralRecord.model.js");
const { default: User } = await import("../src/models/user.model.js");
const { default: Institution } = await import("../src/models/institution.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Registration } = await import("../src/models/registration.model.js");
const { default: EmailLog } = await import("../src/models/emailLog.model.js");
const { default: Settings } = await import("../src/models/settings.model.js");
const { default: AuditLog } = await import("../src/models/auditLog.model.js");
const { ensurePromoCode } = await import("../src/modules/applications/promoCode.js");
const usersService = (await import("../src/modules/users/users.service.js")).default;
const regService = (await import("../src/modules/registrations/registrations.service.js")).default;
const referralService = (await import("../src/modules/referralCode/referralCode.service.js")).default;
const credits = await import("../src/modules/promoters/credits.service.js");
const promo = await import("../src/modules/promoters/promoters.service.js");
const cert = await import("../src/modules/promoters/certificate.js");
const PV = await import("../src/modules/promoters/promoters.validation.js");
const SV = await import("../src/modules/settings/settings.validation.js");

let n = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); n++; };
const eq = <T,>(a: T, b: T, msg: string) => { assert.equal(a, b, msg); n++; };
const fails = async (fn: () => Promise<unknown>, code: string, msg: string) => {
  try { await fn(); } catch (e) { eq((e as { code?: string }).code, code, msg); return; }
  assert.fail(`${msg}: expected error ${code}`);
};

await dbConnect();
await mongoose.connection.dropDatabase();
await Promise.all([Application.init(), ReferralCode.init(), ReferralRecord.init(), User.init(), Registration.init()]);

// ---------- fixtures ---------------------------------------------------------------------------
const inst = await Institution.create({ name: "Test School", normalizedName: "test school" });
const mkApp = (portal: "crdr" | "club", email: string, extra: Record<string, unknown> = {}) => Application.create({
  firebaseUid: `uid-${email}`, email, name: portal === "club" ? "Rep Person" : "Promoter Person", portal,
  applicationType: portal === "club" ? "club_partner" : "cr", applicationCode: `${portal === "club" ? "CP" : "CR"}-26-${Math.floor(Math.random() * 99999)}`,
  applicationStatus: "approved", division: "Dhaka", district: "Dhaka", institutionName: "Promo School",
  ...(portal === "club" ? { clubName: "Robotics Club", clubEmail: "club@robo.test", profile: { repEmail: "rep@robo.test" } } : {}), ...extra,
});
const crApp = await mkApp("crdr", "cr@promo.test");
const crApp2 = await mkApp("crdr", "cr2@promo.test");
const clubApp = await mkApp("club", "clubowner@promo.test");
const crCode = (await ensurePromoCode(crApp as never)).code;
const crCode2 = (await ensurePromoCode(crApp2 as never)).code;
const clubCode = (await ensurePromoCode(clubApp as never)).code;
await ReferralCode.create({ code: "ASF-DEADBEEF", userEmail: "off@promo.test", applicationId: new mongoose.Types.ObjectId(), referralType: "cr", kind: "crdr", isActive: false });

const free = await SubSegment.create({ segmentName: "Scholar Hunt", name: "Free Event", registrationFee: 0, registrationType: "both", teamMin: 1, teamMax: 2, isActive: true });
const free2 = await SubSegment.create({ segmentName: "Scholar Hunt", name: "Free Event Two", registrationFee: 0, registrationType: "solo", isActive: true });
const paid = await SubSegment.create({ segmentName: "Sci Venture", name: "Paid Event", registrationFee: 100, feeMode: "per_head", registrationType: "solo", isActive: true });

const profile = (uid: string, email: string, over: Record<string, unknown> = {}) => usersService.createUserIntoDB(
  { name: `Student ${uid}`, phone: "01711111111", studentClass: "Class 8", institution: String(inst._id), gender: "Male", bloodGroup: "A+", address: "Dhaka", division: "Dhaka", district: "Dhaka", ...over } as never,
  { firebaseUid: uid, email, emailVerified: true }
);

// ---------- validate endpoint: only { valid, kind } ----------------------------------------------------
const v1 = await referralService.validateReferralCodeFromDB(crCode);
eq(JSON.stringify(v1), JSON.stringify({ valid: true, kind: "crdr" }), "validate: CR/DR code -> { valid, kind } and nothing else");
eq(JSON.stringify(await referralService.validateReferralCodeFromDB(clubCode)), JSON.stringify({ valid: true, kind: "club" }), "validate: club code kind");
eq(JSON.stringify(await referralService.validateReferralCodeFromDB("asf-nope0000")), JSON.stringify({ valid: false }), "validate: unknown code");
eq(JSON.stringify(await referralService.validateReferralCodeFromDB("ASF-DEADBEEF")), JSON.stringify({ valid: false }), "validate: switched-off code is not valid");
eq(JSON.stringify(await referralService.validateReferralCodeFromDB(crCode.toLowerCase())), JSON.stringify({ valid: true, kind: "crdr" }), "validate: case-insensitive");

// ---------- profile creation with codes (9a) --------------------------------------------------------
await profile("u-none", "none@s.test");
eq(JSON.stringify((await User.findOne({ email: "none@s.test" }).lean())!.referredBy), JSON.stringify({ crdr: null, club: null }), "no codes -> both null");
await profile("u-both", "both@s.test", { crdrCode: crCode.toLowerCase(), clubCode: clubCode });
const both = (await User.findOne({ email: "both@s.test" }).lean())!;
eq(both.referredBy?.crdr, crCode, "CR/DR code saved (upper-cased)"); eq(both.referredBy?.club, clubCode, "club code saved");
await fails(() => profile("u-wrong1", "w1@s.test", { crdrCode: clubCode }), "PROMO_WRONG_FIELD", "club code in the CR/DR field is refused");
try { await profile("u-wrong1", "w1@s.test", { crdrCode: clubCode }); } catch (e) { eq((e as Error).message, "This is a Club Partner code. Enter it in the Club Partner promo code field.", "wrong-field message matches the plan"); }
await fails(() => profile("u-wrong2", "w2@s.test", { clubCode: crCode }), "PROMO_WRONG_FIELD", "CR/DR code in the club field is refused");
await fails(() => profile("u-bad", "bad@s.test", { crdrCode: "ASF-ZZZZZZZZ" }), "PROMO_INVALID", "unknown code refused");
await fails(() => profile("u-fmt", "fmt@s.test", { crdrCode: "hello" }), "PROMO_INVALID", "bad format refused");
await fails(() => profile("u-off", "off2@s.test", { crdrCode: "ASF-DEADBEEF" }), "PROMO_INVALID", "switched-off code refused for new users");
await fails(() => profile("u-own", "cr@promo.test", { crdrCode: crCode }), "PROMO_OWN_CODE", "own CR/DR code refused");
await fails(() => profile("u-ownclub", "rep@robo.test", { clubCode }), "PROMO_OWN_CODE", "club representative's contact email = own club code, refused");
await fails(() => profile("u-ownclub2", "clubowner@promo.test", { clubCode }), "PROMO_OWN_CODE", "the applying Google account = own club code, refused");
eq(await User.countDocuments({ email: { $in: ["w1@s.test", "w2@s.test", "bad@s.test", "fmt@s.test", "off2@s.test"] } }), 0, "refused profiles were not saved");

// ---------- promo fields editable until the first registration -----------------------------------------
await profile("u-edit", "edit@s.test");
let r = await usersService.updatePromoCodesIntoDB("u-edit", { crdrCode: crCode, clubCode: null });
eq(r.referredBy.crdr, crCode, "update: code set"); eq(r.referredBy.club, null, "update: club stays empty");
r = await usersService.updatePromoCodesIntoDB("u-edit", { crdrCode: crCode2, clubCode });
eq(r.referredBy.crdr, crCode2, "update: code changed before any registration"); eq(r.referredBy.club, clubCode, "update: club code added");
const me0 = await usersService.getMeFromDB("u-edit") as { promoLocked: boolean };
eq(me0.promoLocked, false, "getMe: not locked yet");

// ---------- registration copies both codes; free event confirms at once -> credit (9b) -----------------
const reg1 = await regService.createRegistrationIntoDB("u-edit", { subSegmentId: String(free._id), registrationType: "solo" });
eq(reg1.referralCodeCrdr, crCode2, "registration carries the CR/DR code"); eq(reg1.referralCodeClub, clubCode, "registration carries the club code");
eq(reg1.registrationStatus, "confirmed", "free event confirmed at once");
const recs = await ReferralRecord.find({ participantEmail: "edit@s.test" }).lean();
eq(recs.length, 2, "one participant with two codes -> two records (one per kind)");
ok(recs.every((x) => x.status === "counted"), "both counted");
eq(new Set(recs.map((x) => String(x.referralCodeId))).size, 2, "each record belongs to a different code");
eq((await usersService.getMeFromDB("u-edit") as { promoLocked: boolean }).promoLocked, true, "getMe: locked after the first registration");
await fails(() => usersService.updatePromoCodesIntoDB("u-edit", { crdrCode: crCode, clubCode }), "PROMO_LOCKED", "codes cannot change after the first registration");

// second confirmed registration must not give a second credit to the same code
await regService.createRegistrationIntoDB("u-edit", { subSegmentId: String(free2._id) });
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test" }), 2, "second registration: still one record per code");
eq((await promo.getMyPromoter("uid-cr2@promo.test")).crdr?.promo?.credited, 1, "promoter dashboard: 1 credited");

// ---------- cancel one registration: the other still confirms -> credit stays; cancel last -> credit removed
const regs = await Registration.find({ email: "edit@s.test" }).sort({ createdAt: 1 });
await regService.cancelRegistrationFromDB("u-edit", String(regs[1]!._id));
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 2, "cancel one of two: credits stay");
await regService.cancelRegistrationFromDB("u-edit", String(regs[0]!._id));
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 0, "cancel the last one: both credits removed");
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "void" }), 2, "records are kept as void (not deleted)");
eq((await usersService.getMeFromDB("u-edit") as { promoLocked: boolean }).promoLocked, false, "no registration left -> unlocked again");

// ---------- paid event: pending gives nothing; confirm gives credit; reject removes; confirm restores --------
await usersService.updatePromoCodesIntoDB("u-edit", { crdrCode: crCode2, clubCode });
const paidReg = await regService.createRegistrationIntoDB("u-edit", { subSegmentId: String(paid._id), paymentMethod: "bKash", transactionId: "TX123456" });
eq(paidReg.registrationStatus, "pending", "paid event is pending");
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 0, "pending registration: no credit");
await regService.updateRegistrationStatusIntoDB("admin@x.test", String(paidReg._id), { status: "confirmed" });
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 2, "confirmed: one credit on each code");
await Registration.updateOne({ _id: paidReg._id }, { registrationStatus: "pending" });
await regService.updateRegistrationStatusIntoDB("admin@x.test", String(paidReg._id), { status: "rejected", rejectionReason: "Payment not found" });
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 0, "rejected: both credits removed");
await Registration.updateOne({ _id: paidReg._id }, { registrationStatus: "pending" });
await regService.updateRegistrationStatusIntoDB("admin@x.test", String(paidReg._id), { status: "confirmed" });
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test", status: "counted" }), 2, "confirmed again: both credits restored");
eq(await ReferralRecord.countDocuments({ participantEmail: "edit@s.test" }), 2, "restore reuses the same two records");

// ---------- team: a member's own confirmed registration credits the MEMBER's code, once --------------------
await profile("u-lead", "lead@s.test", { crdrCode: crCode });
await profile("u-mate", "mate@s.test", { crdrCode: crCode2 });
const team = await regService.createRegistrationIntoDB("u-lead", { subSegmentId: String(free._id), registrationType: "team", teamName: "Alpha", teamMemberEmails: ["mate@s.test"] });
eq(team.registrationStatus, "confirmed", "team registration confirmed");
eq((await ReferralRecord.find({ participantEmail: "mate@s.test", status: "counted" }).lean()).length, 1, "the team member is credited to THEIR code");
eq(String((await ReferralRecord.findOne({ participantEmail: "mate@s.test" }).lean())!.referralCodeId), String((await ReferralCode.findOne({ code: crCode2 }).lean())!._id), "member credit goes to the member's own code");
eq((await usersService.getMeFromDB("u-mate") as { promoLocked: boolean }).promoLocked, true, "a team member is locked too");
await regService.cancelRegistrationFromDB("u-lead", String(team._id));
eq(await ReferralRecord.countDocuments({ participantEmail: { $in: ["lead@s.test", "mate@s.test"] }, status: "counted" }), 0, "cancelling the team removes both credits");

// ---------- recomputeCredit is idempotent and parallel-safe ----------------------------------------------------
await profile("u-par", "par@s.test", { crdrCode: crCode });
await Registration.create({ email: "par@s.test", name: "Par", subSegment: free._id, registrationType: "solo", registrationStatus: "confirmed", paymentStatus: "not_required" });
await Promise.all(Array.from({ length: 8 }, () => credits.recomputeCredit("par@s.test")));
eq(await ReferralRecord.countDocuments({ participantEmail: "par@s.test" }), 1, "8 parallel recomputes: exactly one record");
const again = await credits.recomputeCredit("par@s.test");
ok(again.every((c) => c.action === "unchanged"), "recompute again changes nothing");

// ---------- admin void / restore ---------------------------------------------------------------------------
const parRec = (await ReferralRecord.findOne({ participantEmail: "par@s.test" }).lean())!;
const admin = { email: "admin@x.test", uid: "admin" };
const v = await promo.voidCredit(String(parRec._id), "Duplicate account", admin);
eq(v.status, "void", "admin void works");
await credits.recomputeCredit("par@s.test");
eq((await ReferralRecord.findById(parRec._id).lean())!.status, "void", "recompute never restores an admin void");
eq((await promo.voidCredit(String(parRec._id), "again", admin)).unchanged, true, "voiding twice is a no-op");
const rs = await promo.restoreCredit(String(parRec._id), admin);
eq(rs.status, "counted", "admin restore brings it back (participant still confirmed)");
eq(await AuditLog.countDocuments({ action: { $in: ["credit.void", "credit.restore"] } }), 2, "void and restore are in the audit log");
ok(!PV.voidSchema.safeParse({ reason: "ab" }).success, "void needs a reason");

// ---------- dashboards: numbers and privacy -------------------------------------------------------------------------
const dash = (await promo.getMyPromoter("uid-cr@promo.test")).crdr!;
eq(dash.promo!.code, crCode, "dashboard shows the code"); eq(dash.promo!.shareLink, `https://asf.test/signup?code=${crCode}`, "share link");
eq(dash.promo!.signedUp, await User.countDocuments({ "referredBy.crdr": crCode }), "signed-up count = accounts carrying the code");
eq(dash.promo!.credited, await ReferralRecord.countDocuments({ referralCodeId: (await ReferralCode.findOne({ code: crCode }).lean())!._id, status: "counted" }), "credited count");
eq((await promo.getMyPromoter("uid-nobody")).crdr, null, "no application -> null");
const cl = await promo.getMyCredits("uid-cr@promo.test", "crdr", 1);
ok(cl.items.length >= 1, "credited participants listed");
ok(cl.items.every((i) => Object.keys(i).sort().join() === "date,institution,name,studentClass"), "list rows carry only name, institution, class, date");
ok(!JSON.stringify(cl).includes("@"), "no email address anywhere in the promoter's list");
await fails(() => promo.getMyCredits("uid-nobody", "crdr", 1), "NO_APPLICATION", "credits without application -> 404");
await Application.updateOne({ _id: crApp._id }, { applicationStatus: "pending" });
eq((await promo.getMyPromoter("uid-cr@promo.test")).crdr!.promo, null, "not approved: no promo block"); eq((await promo.getMyPromoter("uid-cr@promo.test")).crdr!.recognition, null, "not approved: no recognition");
await Application.updateOne({ _id: crApp._id }, { applicationStatus: "approved" });

// ---------- admin list, filters, CSV -------------------------------------------------------------------------------------
const list = await promo.listPromoters({}, 1, 50);
eq(list.total, 3, "3 promoters (the switched-off ASF-DEADBEEF code has no application, so it is skipped)");
ok(list.items[0]!.credited >= list.items[1]!.credited, "sorted by credits, highest first");
eq((await promo.listPromoters({ kind: "club" }, 1, 50)).total, 1, "filter kind=club");
eq((await promo.listPromoters({ kind: "crdr" }, 1, 50)).total, 2, "filter kind=crdr");
eq((await promo.listPromoters({ q: "robotics" }, 1, 50)).total, 1, "search by club name");
eq((await promo.listPromoters({ division: "Sylhet" }, 1, 50)).total, 0, "filter by division");
const csv = (await promo.promotersCsv({})).csv;
ok(csv.startsWith("\uFEFFRank,Application ID"), "CSV header with BOM"); ok(csv.includes(crCode), "CSV has the codes");

// ---------- recognition and certificate (9d) -----------------------------------------------------------------------------------
const rec1 = await promo.setRecognition(String(crApp._id), { tshirt: true, note: "Great work" }, admin);
eq(rec1.recognition.tshirt, true, "recognition: t-shirt set"); eq(rec1.emailQueued, false, "no email without a certificate");
await fails(() => promo.setRecognition(String(new mongoose.Types.ObjectId()), { tshirt: true }, admin), "NOT_FOUND", "unknown application");
await fails(async () => { await Application.updateOne({ _id: crApp2._id }, { applicationStatus: "rejected" }); await promo.setRecognition(String(crApp2._id), { tshirt: true }, admin); }, "NOT_APPROVED", "only approved promoters get recognition");
await Application.updateOne({ _id: crApp2._id }, { applicationStatus: "approved" });
await fails(() => promo.getMyCertificate("uid-cr@promo.test", "crdr"), "CERT_NOT_ISSUED", "certificate refused before the admin flag");

await Settings.updateOne({ key: "main" }, { $set: { "certificate.templateUrl": `${BASE}/content/${"a".repeat(32)}.pdf`, "certificate.nameX": 50, "certificate.nameY": 55, "certificate.fontSize": 32, "certificate.color": "#112233" } }, { upsert: true });
const iss = await promo.setRecognition(String(crApp._id), { certificateIssued: true }, admin);
eq(iss.recognition.certificateIssued, true, "certificate issued"); eq(iss.emailQueued, true, "certificate_ready email queued");
const iss2 = await promo.setRecognition(String(crApp._id), { certificateIssued: true }, admin);
eq(iss2.emailQueued, false, "issuing again sends no second email");
eq(await EmailLog.countDocuments({ templateKey: "certificate_ready" }), 1, "exactly one certificate_ready row");
const par2 = await Promise.all(Array.from({ length: 5 }, () => promo.setRecognition(String(crApp2._id), { certificateIssued: true }, admin)));
eq(par2.filter((x) => x.emailQueued).length, 1, "5 parallel issues: one email");

const pdfOut = await promo.getMyCertificate("uid-cr@promo.test", "crdr");
const loaded = await PDFDocument.load(pdfOut.bytes);
eq(loaded.getPageCount(), 1, "certificate PDF has one page"); eq(pdfOut.fileName, `certificate-${crApp.applicationCode}.pdf`, "file name");
const dashCert = (await promo.getMyPromoter("uid-cr@promo.test")).crdr!;
eq(dashCert.certificateAvailable, true, "dashboard: certificate available");
const text = execFileSync("sh", ["-c", "cat > /tmp/cert9.pdf && pdftotext /tmp/cert9.pdf -"], { input: Buffer.from(pdfOut.bytes), encoding: "utf8" });
ok(text.includes("Promoter Person"), "the name is drawn on the certificate"); ok(text.includes(`NDSC-ASF26-${crApp.applicationCode}`), "the certificate ID is drawn");
const clubIssue = await promo.setRecognition(String(clubApp._id), { certificateIssued: true }, admin);
const clubMail = await EmailLog.findOne({ relatedId: String(clubApp._id), templateKey: "certificate_ready" }).lean();
eq(clubMail!.recipientEmail, "club@robo.test", "club certificate email goes to the club email"); eq((clubMail!.cc ?? [])[0], "rep@robo.test", "representative in cc");
ok((await promo.getMyCertificate("uid-clubowner@promo.test", "club")).fileName.startsWith("certificate-CP-"), "club certificate downloads"); ok(clubIssue.changed, "club recognition changed");
ok(cert.drawableName("Ana\u0301 \u09B0\u09B9\u09BF\u09AE").length > 0, "mixed names keep the drawable part"); eq(cert.drawableName("\u09B0\u09B9\u09BF\u09AE"), "", "pure Bangla name cannot be drawn -> empty");
await Application.updateOne({ _id: crApp2._id }, { name: "\u09B0\u09B9\u09BF\u09AE" });
await fails(() => promo.getMyCertificate("uid-cr2@promo.test", "crdr"), "CERT_NAME_UNSUPPORTED", "unsupported name is refused with a clear code");
await Settings.updateOne({ key: "main" }, { $set: { "certificate.templateUrl": "" } });
await fails(() => promo.previewCertificate("x"), "CERT_TEMPLATE_MISSING", "no template -> clear error");

// bulk recognition
const dry = await promo.bulkRecognition({ filter: { kind: "crdr" }, tshirt: true, dryRun: true }, admin);
eq(dry.dryRun, true, "bulk dry run"); eq(dry.total, 2, "bulk dry run counts approved CR/DR promoters");
const bulk = await promo.bulkRecognition({ filter: { kind: "crdr" }, shoutout: true }, admin);
eq((bulk as { changed: number }).changed, 2, "bulk changed 2"); eq(((await promo.bulkRecognition({ filter: { kind: "crdr" }, shoutout: true }, admin)) as { changed: number }).changed, 0, "bulk repeat changes nothing");
ok(!PV.bulkRecognitionSchema.safeParse({ ids: ["a".repeat(24)], filter: {}, tshirt: true }).success, "ids XOR filter"); ok(!PV.bulkRecognitionSchema.safeParse({ ids: ["a".repeat(24)] }).success, "bulk needs something to change");

// ---------- settings validation for the template --------------------------------------------------------------------------------
const good = `${BASE}/content/${"b".repeat(32)}.jpg`;
ok(SV.updateSettingsSchema.safeParse({ certificate: { templateUrl: good } }).success, "settings: JPG template from the content folder accepted");
ok(!SV.updateSettingsSchema.safeParse({ certificate: { templateUrl: `${BASE}/content/${"b".repeat(32)}.webp` } }).success, "settings: WebP template refused");
ok(!SV.updateSettingsSchema.safeParse({ certificate: { templateUrl: "https://evil.example/x.jpg" } }).success, "settings: foreign URL refused");
ok(!SV.updateSettingsSchema.safeParse({ certificate: { color: "red" } }).success, "settings: bad colour refused"); ok(!SV.updateSettingsSchema.safeParse({ certificate: { nameX: 120 } }).success, "settings: position above 100% refused");

// ---------- the recompute-all script path ----------------------------------------------------------------------------------------------
await ReferralRecord.deleteMany({});
const all = await credits.recomputeAllCredits();
ok(all.created >= 2, "recompute-all rebuilds records from registrations"); eq(await ReferralRecord.countDocuments({ status: "counted" }) > 0, true, "records exist again");

await mongoose.connection.dropDatabase();
server.close();
console.log(`Step 9 checks passed: ${n}`);
process.exit(0);
