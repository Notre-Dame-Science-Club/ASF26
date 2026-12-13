/**
 * Step 14E drill (plan v5 U7, acceptance item 25): T-shirt offer tools.
 *   npm run check:step14e                                              (offline part)
 *   STEP14E_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14e  (also the database drills)
 * Uses its own database, DROPS it at the start and the end. Refuses mongodb+srv (Atlas). Uses the MOCK bKash for payments.
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";

let n = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
const eq = <T,>(a: T, b: T, m: string) => { assert.deepEqual(a, b, m); n++; };
const fails = async (fn: () => Promise<unknown>, code: string, m: string) => {
  try { await fn(); } catch (e) { eq((e as { code?: string }).code, code, m); return; }
  assert.fail(`${m}: expected error ${code}`);
};

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, { FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey, MAIL_PROVIDER: "none", APP_URL: "https://asf.test", BKASH_ENV: "mock", API_PUBLIC_URL: "http://127.0.0.1:5872", CLIENT_URL: "http://localhost:5173" });
process.env.MONGODB_URI ??= process.env.STEP14E_MONGO_URI ?? "mongodb://127.0.0.1:27017";
delete process.env.VERCEL_ENV;

// ---------- Part 1: offline ----------
const { qualifiesWith } = await import("../src/modules/offers/offers.qualify.js");
const { secureShuffle } = await import("../src/modules/offers/offers.service.js");
const base = { mode: "first_n", firstN: 3, visibleToPublic: true, publicText: "x" };
const full = (rank: number | null) => ({ pass: { type: "full", rank } });
eq(qualifiesWith({ ...base, mode: "off" }, full(1), new Set(), "a@x.com"), false, "mode off: nobody qualifies");
eq(qualifiesWith(base, full(3), new Set(), "a@x.com"), true, "first_n: rank = N qualifies");
eq(qualifiesWith(base, full(4), new Set(), "a@x.com"), false, "first_n: rank N+1 does not");
eq(qualifiesWith(base, full(null), new Set(), "a@x.com"), false, "first_n: a pass without a rank (free or admin) does not");
eq(qualifiesWith(base, { pass: { type: "limited", rank: 1 } }, new Set(), "a@x.com"), false, "first_n: Limited never qualifies, even with a rank");
eq(qualifiesWith({ ...base, mode: "lucky_draw" }, full(null), new Set(["a@x.com"]), "A@x.com"), true, "lucky_draw: a winner qualifies (case-insensitive)");
eq(qualifiesWith({ ...base, mode: "lucky_draw" }, full(1), new Set(), "a@x.com"), false, "lucky_draw: a rank does not matter");
eq(qualifiesWith({ ...base, mode: "lucky_draw" }, { pass: { type: "limited" } }, new Set(["a@x.com"]), "a@x.com"), false, "lucky_draw: a Limited winner does not qualify");
const counts = [0, 0, 0, 0, 0, 0];
for (let i = 0; i < 6000; i++) counts[secureShuffle([0, 1, 2, 3, 4, 5])[0] as number]!++;
ok(counts.every((c) => c > 800 && c < 1200), "secureShuffle: every item is first about 1/6 of the time");
eq(secureShuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4], "secureShuffle keeps every item once");
console.log(`Part 1 (offline): ${n} checks passed.`);

const uri = process.env.STEP14E_MONGO_URI;
if (!uri) { console.log("SKIPPED database drills (set STEP14E_MONGO_URI)"); process.exit(0); }
if (uri.startsWith("mongodb+srv")) throw new Error("Refusing to run against Atlas");

const mongoose = (await import("mongoose")).default;
const dbName = "asf_step14e_check";
await mongoose.connect(uri, { dbName });
await mongoose.connection.dropDatabase();
process.env.DB_NAME = dbName;

const [{ default: SubSegment }, { default: Registration }] = await Promise.all([import("../src/models/subSegment.model.js"), import("../src/models/registration.model.js")]);
const [{ default: app }, { default: User }, { default: Settings }, { default: AuditLog }, { default: EmailLog }, { default: Notification }, { default: OfferDraw }, { default: PaymentOrder }] = await Promise.all([
  import("../src/app.js"), import("../src/models/user.model.js"), import("../src/models/settings.model.js"), import("../src/models/auditLog.model.js"),
  import("../src/models/emailLog.model.js"), import("../src/models/notification.model.js"), import("../src/models/offerDraw.model.js"), import("../src/models/paymentOrder.model.js"),
]);
const { getSettingsDoc, updateAdminSettings } = await import("../src/modules/settings/settings.service.js");
const { createOrder } = await import("../src/modules/payments/orders.service.js");
const gw = await import("../src/modules/payments/bkash/gateway.service.js");
const bk = await import("../src/modules/payments/bkash/client.js");
const { drawWinners, listDraws, offerSummary } = await import("../src/modules/offers/offers.service.js");
const { offerLineFor, decorateHolders } = await import("../src/modules/offers/offers.qualify.js");
const { listHolders } = await import("../src/modules/passes/passes.service.js");
const { gatherReceipt } = await import("../src/modules/receipts/receipts.service.js");

const server = app.listen(5872, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base_ = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

try {
  await User.init(); await OfferDraw.init(); await getSettingsDoc();
  await Settings.collection.updateMany({}, { $set: { "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: null }, "payments.activeMode": "gateway", "payments.gateway.enabled": true, "portals.participant": { status: "open" } } });
  const setOffer = (o: Record<string, unknown>) => Settings.collection.updateMany({}, { $set: { offers: o } });
  let seq = 0;
  const person = async (pass?: { type: string; source: string | null; rank: number | null }) => {
    const email = `t${++seq}@example.com`;
    await User.collection.insertOne({ email, firebaseUid: email, name: `Person ${seq}`, ...(pass ? { pass } : {}) });
    return email;
  };
  const payFull = async (email: string) => {
    const o = await createOrder(email, { kind: "full_pass", method: "gateway" });
    const s = await gw.startGatewayPayment(email, o.orderCode);
    const id = s.bkashURL!.split("/").pop()!;
    bk.mock.authorize(id);
    await gw.handleCallback(id, "success");
    return o.orderCode;
  };
  const rankOf = async (email: string) => (await User.findOne({ email }).lean())?.pass?.rank ?? null;

  // 1. offer off (the default): nothing visible anywhere
  {
    const a = await person({ type: "full", source: "admin", rank: null });
    await setOffer({ mode: "off", firstN: 1000, visibleToPublic: true, publicText: "T-shirts!" });
    eq(await offerLineFor(a), "", "1 offer off: no line on the pass card or the PDF, even if 'visible' is on");
    const info = (await import("../src/modules/passes/passes.service.js")).publicPassInfo;
    eq((await info()).offer, null, "1 offer off: nothing on the public pass info");
    eq((await decorateHolders([{ email: a, type: "full", rank: null }]))[0]?.tshirt, false, "1 offer off: the admin list shows nobody as qualifying");
    await fails(() => drawWinners({ pool: "full_pass_holders", count: 1 }, "admin@x.com"), "OFFER_NOT_DRAW", "1 offer off: a draw is refused");
    eq(await OfferDraw.countDocuments(), 0, "1 offer off: nothing stored");
    // defaults of a fresh settings document: off and hidden
    await Settings.collection.updateMany({}, { $unset: { offers: "" } });
    const d = (await import("../src/modules/passes/passes.service.js")).readOfferSettings(await getSettingsDoc());
    eq([d.mode, d.visibleToPublic, d.publicText], ["off", false, ""], "1 default offer settings: off, hidden, no text");
  }

  // 2. first_n with 30 people paying AT THE SAME TIME
  {
    await setOffer({ mode: "first_n", firstN: 10, visibleToPublic: false, publicText: "" });
    const people = await Promise.all(Array.from({ length: 30 }, () => person()));
    await Promise.all(people.map(payFull));
    const ranks = (await Promise.all(people.map(rankOf))) as number[];
    eq([...ranks].sort((a, b) => a - b), Array.from({ length: 30 }, (_, i) => i + 1), "2 30 concurrent payments: ranks 1..30, no gap, no duplicate");
    const summary = await offerSummary();
    eq([summary.firstNQualifying, summary.fullHolders], [10, 31], "2 exactly N=10 paid ranks qualify (31 Full holders incl. the admin-granted one)");
    const rows = await decorateHolders((await listHolders({ page: 1, limit: 100 })).items);
    eq(rows.filter((r) => r.tshirt).length, 10, "2 the admin Passes list flags exactly 10");
    ok(rows.filter((r) => r.type === "full" && r.source === "payment").every((r) => typeof r.rank === "number"), "2 the Passes list shows the rank of every paid Full Pass");
    ok(rows.filter((r) => r.source === "admin").every((r) => r.rank === null && !r.tshirt), "2 an admin-granted pass has no rank and does not qualify");
    // hidden: nothing for the participant
    const top = people[ranks.indexOf(1)]!;
    eq(await offerLineFor(top), "", "2 visibleToPublic off: even rank 1 sees nothing");
    await setOffer({ mode: "first_n", firstN: 10, visibleToPublic: true, publicText: "First 10 get a T-shirt." });
    ok((await offerLineFor(top)).includes("qualify"), "2 visible: rank 1 gets the line");
    eq(await offerLineFor(people[ranks.indexOf(11)]!), "", "2 visible: rank 11 gets nothing");
    ok((await gatherReceipt(top)).pass.tshirt.includes("qualify"), "2 the confirmation PDF data carries the line for a qualifying person");
    eq((await gatherReceipt(people[ranks.indexOf(11)]!)).pass.tshirt, "", "2 ... and nothing for the others");
    const lim = await person();
    eq(await offerLineFor(lim), "", "2 a Limited Pass person never gets the line");
    eq((await info2()).offer, { text: "First 10 get a T-shirt." }, "2 public pass info shows the text only when visible and written");
  }
  async function info2() { return (await import("../src/modules/passes/passes.service.js")).publicPassInfo(); }

  // 3. first_n follows the ORDER of payment (one after another)
  {
    await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": null } });
    await User.collection.deleteMany({}); await PaymentOrder.collection.deleteMany({}); await (await import("../src/models/counter.model.js")).Counter.deleteMany({});
    await setOffer({ mode: "first_n", firstN: 3, visibleToPublic: true, publicText: "x" });
    const order: string[] = [];
    for (let i = 0; i < 5; i++) { const e = await person(); order.push(e); await payFull(e); }
    eq(await Promise.all(order.map(rankOf)), [1, 2, 3, 4, 5], "3 paying one after another gives ranks 1..5 in that order");
    eq(await Promise.all(order.map(offerLineFor)).then((l) => l.map(Boolean)), [true, true, true, false, false], "3 N=3: the first three qualify");
    // a refund keeps the rank (it is never given twice) but the pass is no longer Full, so it does not qualify
    await User.updateOne({ email: order[0] }, { $set: { "pass.type": "limited" } });
    eq(await offerLineFor(order[0]!), "", "3 a person who is no longer Full does not qualify");
    eq(await rankOf(order[0]!), 1, "3 ... and the rank is kept");
    await User.updateOne({ email: order[0] }, { $set: { "pass.type": "full" } });
  }

  let eventSub: unknown = null
  // 4. lucky draw
  {
    await User.collection.deleteMany({}); await PaymentOrder.collection.deleteMany({});
    await setOffer({ mode: "lucky_draw", firstN: 1000, visibleToPublic: true, publicText: "A draw." });
    const holders = await Promise.all(Array.from({ length: 12 }, () => person({ type: "full", source: "payment", rank: null })));
    const limitedWithReg = await person();
    const sub1 = new mongoose.Types.ObjectId(), sub2 = new mongoose.Types.ObjectId();
    eventSub = sub1;
    await SubSegment.collection.insertMany([{ _id: sub1, name: "Robotics" }, { _id: sub2, name: "Quiz" }]);
    const reg = (email: string, sub: unknown, members: string[] = []) => ({ email, name: "x", subSegment: sub, registrationType: members.length ? "team" : "solo", registrationStatus: "confirmed", paymentStatus: "not_required", teamMembers: members.map((m) => ({ name: "m", email: m })) });
    await Registration.collection.insertMany([reg(holders[0]!, sub1), reg(holders[1]!, sub1, [holders[2]!]), reg(holders[3]!, sub2), reg(limitedWithReg, sub1), { ...reg(holders[4]!, sub1), registrationStatus: "pending" }]);

    // two admins press Draw at the same moment: one draw is stored, one set of messages is sent
    const race = await Promise.allSettled([drawWinners({ pool: "full_pass_holders", count: 4 }, "a@x.com"), drawWinners({ pool: "full_pass_holders", count: 4 }, "b@x.com")]);
    eq(race.filter((r) => r.status === "fulfilled").length, 1, "4 two simultaneous first draws: exactly one is stored");
    ok(race.some((r) => r.status === "rejected" && ["DRAW_RACE", "DRAW_EXISTS"].includes((r.reason as { code: string }).code)), "4 ... and the other is told clearly");
    eq(await OfferDraw.countDocuments(), 1, "4 one draw in the database");
    const d1 = await OfferDraw.findOne().lean();
    eq(d1?.winners.length, 4, "4 four winners");
    ok(new Set(d1?.winners.map((w) => w.email)).size === 4, "4 all different");
    ok(d1?.winners.every((w) => holders.includes(w.email) && w.notified), "4 winners are Full Pass holders and marked notified");
    eq(await AuditLog.countDocuments({ action: "offer.draw" }), 1, "4 one audit entry for the draw");
    eq(await EmailLog.countDocuments({ templateKey: "offer_winner" }), 4, "4 one offer_winner email per winner (4)");
    eq(await Notification.countDocuments({ title: /T-shirt/ }), 4, "4 one in-app message per winner (4)");

    // a second draw needs the explicit confirmation AND the number of the draw it follows
    await fails(() => drawWinners({ pool: "full_pass_holders", count: 2 }, "a@x.com"), "DRAW_EXISTS", "4 a second draw without confirmation is refused");
    await fails(() => drawWinners({ pool: "full_pass_holders", count: 2, confirmRedraw: true }, "a@x.com"), "DRAW_EXISTS", "4 confirmation without the draw number is refused");
    await fails(() => drawWinners({ pool: "full_pass_holders", count: 2, confirmRedraw: true, afterDraw: 7 }, "a@x.com"), "DRAW_EXISTS", "4 a wrong draw number is refused");
    eq(await OfferDraw.countDocuments(), 1, "4 refused draws store nothing");
    const r2 = await drawWinners({ pool: "full_pass_holders", count: 3, confirmRedraw: true, afterDraw: 1 }, "a@x.com");
    eq([r2.drawNo, r2.winners, r2.notified], [2, 3, 3], "4 draw again: draw 2, 3 extra winners, 3 notified");
    const all = (await OfferDraw.find().lean()).flatMap((d) => d.winners.map((w) => w.email));
    eq([all.length, new Set(all).size], [7, 7], "4 the second draw never picks an earlier winner (7 different winners)");
    eq(await AuditLog.countDocuments({ action: "offer.draw_again" }), 1, "4 the redraw is audited as a redraw");
    eq(await EmailLog.countDocuments({ templateKey: "offer_winner" }), 7, "4 still exactly one email per winner (7)");
    // winners qualify, others do not
    const winner = all[0]!;
    ok((await offerLineFor(winner)).includes("draw"), "4 a winner gets the line");
    const loser = holders.find((h) => !all.includes(h))!;
    eq(await offerLineFor(loser), "", "4 a non-winner gets nothing");
    eq((await decorateHolders([{ email: loser, type: "full", rank: null }, { email: winner, type: "full", rank: null }])).map((r) => r.tshirt), [false, true], "4 the admin list flags winners");
    const out = await listDraws();
    eq([out.length, out[0]?.drawNo, out[1]?.winners.length], [2, 2, 4], "4 the draw list (newest first) for the export");
    ok(out[1]?.winners.every((w) => w.name && w.participantCode !== undefined), "4 winner rows carry name and code for the CSV");
    // draw until the pool is used up
    const r3 = await drawWinners({ pool: "full_pass_holders", count: 50, confirmRedraw: true, afterDraw: 2 }, "a@x.com");
    eq(r3.winners, 5, "4 asking for more than are left gives only the 5 left");
    await fails(() => drawWinners({ pool: "full_pass_holders", count: 1, confirmRedraw: true, afterDraw: 3 }, "a@x.com"), "EMPTY_POOL", "4 nobody left -> clear error");
  }

  // 5. pools: confirmed registration, one event. Limited and unconfirmed people are never in them.
  {
    await OfferDraw.deleteMany({}); await EmailLog.deleteMany({});
    const users = await User.find({}).lean();
    const byEmail = (e: string) => users.find((u) => u.email === e)!;
    const sub1 = eventSub;
    const confirmed = await drawWinners({ pool: "confirmed_registration", count: 100 }, "a@x.com");
    eq(confirmed.winners, 4, "5 pool 'confirmed registration': the 4 Full Pass holders with a confirmed registration (leader, team member, other event); not the Limited one, not the pending one");
    const picked = (await OfferDraw.findOne().lean())!.winners.map((w) => w.email);
    ok(picked.every((e) => byEmail(e).pass?.type === "full"), "5 every winner is Full");
    await OfferDraw.deleteMany({});
    const ev = await drawWinners({ pool: "event", subSegmentId: String(sub1), count: 100 }, "a@x.com");
    eq(ev.winners, 3, "5 pool 'one event': only that event's Full Pass people (leader + team leader + team member)");
    await OfferDraw.deleteMany({});
    await fails(() => drawWinners({ pool: "event", count: 1 }, "a@x.com"), "VALIDATION_FAILED", "5 an event pool needs the event");
    await fails(() => drawWinners({ pool: "event", subSegmentId: String(new mongoose.Types.ObjectId()), count: 1 }, "a@x.com"), "NOT_FOUND", "5 an unknown event is refused");
  }

  // 6. settings and HTTP
  {
    await updateAdminSettings({ offers: { mode: "first_n", firstN: 500, visibleToPublic: false } } as never, "a@x.com");
    eq((await getSettingsDoc()).offers?.firstN, 500, "6 offer settings save");
    for (const [path, method] of [["/api/admin/offers/draw", "POST"], ["/api/admin/offers/draws", "GET"], ["/api/admin/offers/summary", "GET"]] as const)
      eq((await fetch(`${base_}${path}`, { method })).status, 401, `6 ${method} ${path} needs an admin`);
    ok(!/mock-token/.test(JSON.stringify(await AuditLog.find().lean())), "6 no token in the audit log");
  }
  console.log(`step14e: ${n} checks passed.`);
} finally {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
