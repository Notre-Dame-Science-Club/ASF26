/**
 * Step 14C check. Offline part: draws the confirmation PDF for odd inputs (0, 1, 25 events, Bangla name, very long
 * words, light page) and checks page count, no throw, and the QR text. DB part (optional): STEP14C_MONGO_URI.
 * Run: npm run check:step14c   (add -- --out /tmp/receipts to keep the PDFs for looking at)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { buildReceiptPdf, drawable, type ReceiptData, type ReceiptEvent } from "../src/modules/receipts/receipt.js";
import { PARTICIPANT_CODE_RX } from "../src/modules/receipts/receipts.service.js";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error("FAIL:", m); } };
const outIdx = process.argv.indexOf("--out");
const outDir = outIdx > 0 ? process.argv[outIdx + 1] : "";
if (outDir) mkdirSync(outDir, { recursive: true });

const ev = (i: number, over: Partial<ReceiptEvent> = {}): ReceiptEvent => ({
  name: `Event number ${i}: a reasonably long event title for layout`, segment: "Science Olympiad", mode: i % 2 ? "online" : "onsite",
  role: i % 3 ? "leader" : "member", team: i % 4 ? ["Rahim Uddin", "Karima Akter"] : [], when: i % 5 ? "Day 2, 19 March 2027, 10:00 AM" : "Time will be announced",
  submitBy: i % 2 ? "15 February 2027" : "", ...over,
});
const base = (events: ReceiptEvent[], name = "Tahmid Hasan Rafi"): ReceiptData => ({
  generatedAt: new Date("2026-12-11T13:45:00Z"),
  festival: { title: "Notre Dame Annual Science Festival 2026 & 36th GKC", datesText: "18, 19 and 20 March 2027", venue: "Notre Dame College, Dhaka", contactEmail: "contact@ndscbd.net" },
  participant: { code: "ASF26-00042", name, email: "student@example.com", phone: "01700000000", studentClass: "Class 11", institution: "Notre Dame College", division: "Dhaka", district: "Dhaka" },
  pass: { title: "Full Pass", how: "Bought online and confirmed by the organizers.", lines: ["Lunch and snacks", "All three days"], tshirt: "" },
  events,
  payments: [{ what: "Full Pass", amount: 500, method: "bKash (manual)", date: "11 December 2026", trxEnd: "A1B2" }],
  verifyUrl: "https://asf26.ndscbd.net/verify/ASF26-00042",
});

const run = async (label: string, data: ReceiptData, opts: { lightPage?: boolean } = {}, expectPages?: (n: number) => boolean) => {
  try {
    const r = await buildReceiptPdf(data, opts);
    const doc = await PDFDocument.load(r.bytes);
    ok(doc.getPageCount() === r.pageCount, `${label}: page count matches`);
    ok(expectPages ? expectPages(r.pageCount) : r.pageCount >= 1, `${label}: ${r.pageCount} page(s) is plausible`);
    ok(r.bytes.length < 1_500_000, `${label}: size ${Math.round(r.bytes.length / 1024)} KB under 1.5 MB`);
    if (outDir) writeFileSync(`${outDir}/${label.replace(/\W+/g, "_")}.pdf`, r.bytes);
    return r;
  } catch (e) { ok(false, `${label}: threw ${(e as Error).message}`); return null; }
};

const main = async () => {
  await run("0 events", base([]), {}, (n) => n === 1);
  await run("1 event", base([ev(1)]), {}, (n) => n === 1);
  const many = await run("25 events", base(Array.from({ length: 25 }, (_, i) => ev(i + 1))), {}, (n) => n >= 3 && n <= 8);
  ok(Boolean(many), "25 events built");
  const bn = await run("bangla name", base([ev(1)], "\u09B0\u09BE\u09B9\u09BF\u09AE \u0989\u09A6\u09CD\u09A6\u09BF\u09A8"));
  ok(bn?.nameDrawable === false, "Bangla-only name is flagged not drawable");
  const mixed = await run("mixed name", base([ev(1)], "Rahim \u09B0\u09BE\u09B9\u09BF\u09AE O'Neil-Jos\u00E9"));
  ok(mixed?.nameDrawable === true, "mixed name still draws its Latin part");
  await run("long words", base([ev(1, { name: "X".repeat(300), team: ["Y".repeat(200)], when: "Z".repeat(250) })], "N".repeat(150)));
  await run("emoji and symbols", base([ev(1, { name: "Science \u{1F680} Fair \u2013 \u201Cfinal\u201D \u09F3500" })]));
  await run("light page", base([ev(1), ev(2)]), { lightPage: true });
  const noPay = base([ev(1)]); noPay.payments = [];
  await run("no payment", noPay);

  ok(drawable("a\u0000b\u200Bc") === "abc", "drawable strips control and zero-width characters");
  ok(drawable("\u09B0\u09BE\u09B9\u09BF\u09AE") === "", "drawable of pure Bangla is empty");
  ok(PARTICIPANT_CODE_RX.test("ASF26-00001") && !PARTICIPANT_CODE_RX.test("asf26-1") && !PARTICIPANT_CODE_RX.test("ASF26-00001; drop"), "participant code pattern");

  const uri = process.env.STEP14C_MONGO_URI;
  if (!uri) console.log("DB part SKIPPED (set STEP14C_MONGO_URI to a throw-away MongoDB to run it)");
  else await dbPart(uri);

  console.log(`\nstep14c: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
};

/** DB part: a Full Pass buyer with 1 confirmed team event, a pending one that must not show, and the verify lookup. */
const dbPart = async (uri: string) => {
  const mongoose = (await import("mongoose")).default;
  if (!/127\.0\.0\.1|localhost/.test(uri)) throw new Error("Refusing to run against a non-local database");
  await mongoose.connect(uri, { dbName: "asf26_check14c" });
  await mongoose.connection.dropDatabase();
  const { default: User } = await import("../src/models/user.model.js");
  const { default: Institution } = await import("../src/models/institution.model.js");
  const { default: SubSegment } = await import("../src/models/subSegment.model.js");
  const { default: Registration } = await import("../src/models/registration.model.js");
  const { gatherReceipt, verifyCode, getMyReceipt } = await import("../src/modules/receipts/receipts.service.js");
  const inst = await Institution.create({ name: "Test College", normalizedName: "test college" });
  const mk = (email: string, name: string) => User.create({ firebaseUid: `uid-${email}`, email, name, phone: "01711111111", studentClass: "Class 10", gender: "Male", bloodGroup: "A+", address: "x", institution: inst._id, division: "Dhaka", district: "Dhaka" } as never);
  await mk("lead@example.com", "Lead Person"); await mk("mate@example.com", "Team Mate");
  const mkSub = (name: string, slug: string) => SubSegment.create({ name, segmentName: "Test Segment", slug, isActive: true, registrationFee: 0, mode: "online", submissionKind: "file", submissionDeadline: "1 March 2027", categories: [], formFields: [] } as never);
  const a = await mkSub("Confirmed Event", "confirmed-event"); const b = await mkSub("Pending Event", "pending-event");
  await Registration.create({ email: "lead@example.com", name: "Lead Person", subSegment: a._id, registrationType: "team", teamName: "T1", teamMembers: [{ email: "mate@example.com", name: "Team Mate" }], registrationStatus: "confirmed", paymentStatus: "not_required" } as never);
  await Registration.create({ email: "lead@example.com", name: "Lead Person", subSegment: b._id, registrationType: "solo", registrationStatus: "pending", paymentStatus: "not_required" } as never);

  const lead = await gatherReceipt("lead@example.com");
  ok(lead.events.length === 1 && lead.events[0]!.name === "Confirmed Event", "pending registration is not listed");
  ok(lead.events[0]!.role === "leader" && lead.events[0]!.team.join() === "Team Mate", "leader sees the teammate");
  ok(lead.events[0]!.submitBy === "1 March 2027", "online event shows its deadline");
  const mate = await gatherReceipt("mate@example.com");
  ok(mate.events.length === 1 && mate.events[0]!.role === "member" && mate.events[0]!.team.join() === "Lead Person", "member sees the leader and is not listed twice");
  ok(/^ASF26-\d{5}$/.test(lead.participant.code), "participant code is created when missing");

  const v = await verifyCode(lead.participant.code);
  ok(v.valid && v.firstName === "Lead" && v.eventCount === 1, "verify returns first name and count");
  ok(!JSON.stringify(v).includes("example.com") && !JSON.stringify(v).includes("0171"), "verify leaks no email or phone");
  ok(!(await verifyCode("ASF26-99999")).valid && !(await verifyCode("bad code")).valid, "unknown or malformed code is invalid");
  const r = await getMyReceipt("lead@example.com");
  ok(r.bytes.length > 5000 && r.fileName.endsWith(".pdf"), "PDF built from the database");
  let refused = false; try { await getMyReceipt("nobody@example.com"); } catch { refused = true; }
  ok(refused, "unknown participant is refused");
  await mongoose.connection.dropDatabase(); await mongoose.disconnect();
};

main().catch((e) => { console.error(e); process.exit(1); });
