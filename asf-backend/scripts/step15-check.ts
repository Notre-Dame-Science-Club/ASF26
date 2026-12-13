/**
 * Step 15 drill (plan v5 U11 items 15, 21 to 25 and section 13): security and hardening, against a real MongoDB.
 *   STEP15_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step15
 * Own database, DROPPED at the start and the end. Refuses mongodb+srv (Atlas). Replaces the old step0 check.
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";

let n = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
const eq = <T,>(a: T, b: T, m: string) => { assert.deepEqual(a, b, m); n++; };

const uri = process.env.STEP15_MONGO_URI;
if (!uri) { console.log("Set STEP15_MONGO_URI to run this check (it needs a database)."); process.exit(0); }
if (uri.startsWith("mongodb+srv")) throw new Error("Refusing to run against Atlas");

const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, {
  FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey, MAIL_PROVIDER: "none",
  MONGODB_URI: uri, DB_NAME: "asf_step15_check", CLIENT_URL: "https://asf.example", ADMIN_BOOTSTRAP_EMAILS: "boss@example.com", BKASH_ENV: "mock", API_PUBLIC_URL: "http://127.0.0.1:5873",
});
delete process.env.VERCEL_ENV;

const mongoose = (await import("mongoose")).default;
await mongoose.connect(uri, { dbName: "asf_step15_check" });
await mongoose.connection.dropDatabase();

const { default: app } = await import("../src/app.js");
const { routeTable } = await import("./lib/routeTable.js");
const { limitPerAccount } = await import("../src/utils/rateLimit.js");
const { resolveAdminAccess } = await import("../src/modules/admin/adminAccess.js");
const { default: AdminUser } = await import("../src/models/adminUser.model.js");
const { default: User } = await import("../src/models/user.model.js");
const { default: Settings } = await import("../src/models/settings.model.js");
const { getSettingsDoc } = await import("../src/modules/settings/settings.service.js");
const { errorHandler } = await import("../src/middlewares/errorHandler.js");
const express = (await import("express")).default;

const server = app.listen(5873, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const call = (method: string, path: string, headers: Record<string, string> = {}) => fetch(`${base}${path}`, { method, headers, redirect: "manual" });

try {
  await getSettingsDoc();

  // 1. security headers and caching
  {
    const r = await call("GET", "/");
    eq(r.headers.get("x-content-type-options"), "nosniff", "1 nosniff");
    eq(r.headers.get("x-frame-options"), "DENY", "1 frame deny");
    eq(r.headers.get("referrer-policy"), "no-referrer", "1 referrer policy");
    eq(r.headers.get("x-powered-by"), null, "1 no x-powered-by");
    const me = await call("GET", "/api/me/pass");
    eq([me.status, me.headers.get("cache-control")], [401, "no-store"], "1 private API answers are never cached");
    const pub = await call("GET", "/api/segments");
    ok(pub.headers.get("cache-control") !== "no-store", "1 the public event list may be cached");
  }

  // 2. CORS is exact
  {
    const evil = await call("GET", "/api/segments", { origin: "https://evil.example" });
    eq(evil.headers.get("access-control-allow-origin"), null, "2 an unknown origin gets no CORS permission");
    const good = await call("GET", "/api/segments", { origin: "https://asf.example" });
    eq(good.headers.get("access-control-allow-origin"), "https://asf.example", "2 the club site origin is allowed");
    const sub = await call("GET", "/api/segments", { origin: "https://asf.example.evil.com" });
    eq(sub.headers.get("access-control-allow-origin"), null, "2 a look-alike origin is refused");
  }

  // 3. removed routes are really gone: not in the route table, and never answer with data
  const table = await routeTable();
  const inTable = (m: string, p: string) => table.some((r) => r.method === m && new RegExp(`^${r.path.replace(/:[A-Za-z]+/g, "[^/]+")}$`, "i").test(p));
  for (const [m, p] of [["GET", "/api/payments"], ["GET", "/api/payments/me"], ["GET", "/api/payments/abc"], ["PATCH", "/api/payments/abc/status"], ["GET", "/api/email-logs"], ["GET", "/api/emailLogs"],
    ["GET", "/api/referral-records/me"], ["GET", "/api/referralRecords/me"], ["GET", "/api/referral-codes"], ["POST", "/api/referral-codes"], ["GET", "/api/referral-codes/me"], ["PATCH", "/api/referral-codes/x/status"],
    ["POST", "/api/segments"], ["PATCH", "/api/segments/x"], ["DELETE", "/api/segments/x"], ["GET", "/api/segments/all"], ["POST", "/api/segments/sub-segments"],
    ["POST", "/api/applications"], ["GET", "/api/applications"], ["GET", "/api/applications/me"], ["PATCH", "/api/applications/x/status"],
    ["GET", "/api/registrations"], ["PATCH", "/api/registrations/x/status"], ["POST", "/api/announcements"], ["GET", "/api/submissions"], ["PATCH", "/api/submissions/x/status"],
    ["POST", "/api/institutions"], ["PATCH", "/api/institutions/x"]] as const) {
    ok(!inTable(m, p), `3 ${m} ${p} is not a route any more`);
    ok([401, 404].includes((await call(m, p)).status), `3 ${m} ${p} gives no data`);
  }

  // 4. EVERY signed-in and admin route refuses a request with no token (the real route table, not a sample)
  const rows = table;
  let signed = 0, admin = 0;
  for (const r of rows) {
    if (!r.mw.includes("verifyToken")) continue;
    const path = r.path.replace(/:[A-Za-z]+/g, "x");
    const res = await call(r.method, path);
    if (res.status !== 401) assert.fail(`${r.method} ${r.path} answered ${res.status} without a token`);
    signed++; if (r.path.startsWith("/api/admin")) admin++;
  }
  ok(signed > 100 && admin > 70, `4 ${signed} signed-in routes (${admin} admin) all answer 401 without a token`);
  ok(rows.filter((r) => r.path.startsWith("/api/admin")).every((r) => r.mw.includes("verifyToken") && r.mw.includes("verifyAdmin")), "4 every admin route has verifyToken and verifyAdmin");
  const tokenless = await call("GET", "/api/admin/me", { authorization: "Bearer not-a-real-token" });
  eq(tokenless.status, 401, "4 a garbage bearer token is refused");

  // 5. admin identity: old User.role admin no longer works; admin_users and the bootstrap list do
  {
    await User.collection.insertOne({ email: "old@example.com", firebaseUid: "o", name: "Old", role: "admin" });
    eq(await resolveAdminAccess("old@example.com"), null, "5 the old User.role === 'admin' does NOT grant admin access any more");
    eq(await resolveAdminAccess("boss@example.com"), { role: "super" }, "5 ADMIN_BOOTSTRAP_EMAILS gives super");
    await AdminUser.create({ email: "ed@example.com", role: "editor", createdBy: "t" });
    eq(await resolveAdminAccess("ed@example.com"), { role: "editor" }, "5 admin_users role is used");
    eq(await resolveAdminAccess("nobody@example.com"), null, "5 anybody else is not an admin");
  }

  // 6. rate limits fire
  {
    const statuses = async (path: string, times: number) => { const out: number[] = []; for (let i = 0; i < times; i++) out.push((await call("GET", path)).status); return out; };
    const v = await statuses("/api/referral-codes/validate/ABCDEF", 32);
    ok(v.slice(0, 30).every((s) => s !== 429) && v[30] === 429, "6 promo check: 30 per 10 minutes, the 31st is 429");
    const cb = await statuses("/api/payments/bkash/callback?paymentID=TR0011NOPE000&status=success", 62);
    ok(cb[0] === 302 && cb[61] === 429, "6 bKash callback: limited per IP, forged calls get 302 then 429");
    const vf = await statuses("/api/verify/ASF-XXXX", 62);
    ok(vf[61] === 429, "6 verify page: limited per IP");
    // per-account limiter (needs sign-in in the real app, so a small app proves the logic)
    const a = express();
    a.use((req, res, next) => { res.locals.uid = req.header("x-uid"); next(); });
    a.get("/t", limitPerAccount("step15-test", 3, 1), (_q, res) => { res.json({ ok: true }); });
    a.use(errorHandler);
    const s = a.listen(0, "127.0.0.1"); await new Promise((r) => s.once("listening", r));
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/t`;
    const hit = async (uid: string) => (await fetch(url, { headers: { "x-uid": uid } })).status;
    eq([await hit("u1"), await hit("u1"), await hit("u1"), await hit("u1")], [200, 200, 200, 429], "6 per-account limit: 3 allowed, the 4th is 429");
    eq(await hit("u2"), 200, "6 ... and another account is not affected");
    s.close();
  }

  // 7. public endpoints return no personal data
  {
    await mongoose.connection.collection("counters").deleteMany({}); // fresh rate-limit counters
    await Settings.collection.updateMany({}, { $set: { "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: null }, "payments.manual.number": "01799990000", "payments.manual.holderName": "Treasurer Secret" } });
    const secrets = ["alice.private@example.com", "01711223344", "Alice Privatename", "TRXSECRET99", "01755667788", "fb.com/alice.private"];
    await User.collection.insertOne({ email: secrets[0], firebaseUid: "fbuid-secret-1", name: secrets[2], phone: secrets[1], participantCode: "ASF-ALICE1", facebook: secrets[5], pass: { type: "full", source: "payment", rank: 1 } });
    await mongoose.connection.collection("payment_orders").insertOne({ orderCode: "ASF-PAY-900001", email: secrets[0], kind: "full_pass", method: "manual", state: "paid", amount: 500, manual: { senderNumber: secrets[4], trxId: secrets[3] } });
    await mongoose.connection.collection("applications").insertOne({ email: "club.contact@example.com", portal: "club", applicationCode: "ASF-C-1", applicationStatus: "pending", adminNotes: "SECRET NOTE", score: 99 });
    const open = rows.filter((r) => !r.mw.includes("verifyToken") && r.method === "GET" && !/mock|callback/.test(r.path));
    ok(open.length >= 9, `7 ${open.length} public GET routes found`);
    const texts: string[] = [];
    for (const r of open) {
      const path = r.path.replace(/:[A-Za-z]+/g, (m) => (m === ":code" ? "ASF-ALICE1" : "x")).replace("/validate/x", "/validate/ZZZ");
      const res = await call("GET", path);
      texts.push(`${r.path} -> ${res.status}\n${await res.text()}`);
    }
    const all = texts.join("\n");
    for (const secret of [...secrets, "fbuid-secret-1", "SECRET NOTE", "club.contact@example.com", "Treasurer Secret", "01799990000"]) ok(!all.includes(secret), `7 no public route leaks ${secret.slice(0, 12)}...`);
    // the verify page shows the first name only
    const ver = await (await call("GET", "/api/verify/ASF-ALICE1")).text();
    ok(!ver.includes("Privatename"), "7 verify page: no surname");
  }

  // 8. indexes that the money, pass, receipt and verify code relies on
  {
    for (const name of mongoose.modelNames()) await mongoose.model(name).init();
    const idx = async (c: string) => (await mongoose.connection.collection(c).indexes()).map((i) => JSON.stringify(i.key));
    const want: Array<[string, string[]]> = [
      ["payment_orders", ['{"orderCode":1}', '{"openKey":1}', '{"manual.trxId":1}', '{"gateway.paymentId":1}', '{"gateway.trxId":1}', '{"state":1,"method":1,"updatedAt":1}']],
      ["users", ['{"participantCode":1}', '{"pass.type":1,"pass.rank":1}']],
      ["offer_draws", ['{"drawNo":1}', '{"winners.email":1}']],
      ["notifications", ['{"userEmail":1,"createdAt":-1}']],
    ];
    for (const [c, keys] of want) { const have = await idx(c); for (const k of keys) ok(have.includes(k), `8 ${c} has index ${k}`); }
    const ttl = async (c: string) => (await mongoose.connection.collection(c).indexes()).some((i) => i.expireAfterSeconds !== undefined);
    ok(await ttl("email_logs"), "8 email_logs has its TTL index");
    ok(await ttl("counters"), "8 rate-limit counters expire by themselves (TTL)");
  }

  // 9. manual bKash rules (plan v5 U5.2, acceptance item 19) and the admin actions
  {
    const { createOrder, submitManual } = await import("../src/modules/payments/orders.service.js");
    const { manualBody } = await import("../src/modules/payments/payments.route.js");
    const { act } = await import("../src/modules/payments/orders.admin.js");
    const { default: PaymentOrder } = await import("../src/models/paymentOrder.model.js");
    const { default: EmailLog } = await import("../src/models/emailLog.model.js");
    const { parseStatement, matchOrders } = await import("../src/modules/payments/statement.js");
    await Settings.collection.updateMany({}, { $set: { "payments.activeMode": "manual", "payments.manual.number": "01799990000", "payments.manual.maxAgeDays": 3, "payments.manual.maxAttempts": 3, "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: null }, "portals.participant": { status: "open" } } });
    const person = async (n: number) => { const email = `m${n}@example.com`; await User.collection.insertOne({ email, firebaseUid: email, name: `Manual ${n}` }); return email; };
    const good = (trx: string, ageMs = 60_000) => ({ senderNumber: "01712345678", trxId: trx, sentAt: new Date(Date.now() - ageMs).toISOString() });
    const code = async (email: string) => (await createOrder(email, { kind: "full_pass", method: "manual" })).orderCode;
    const fails = async (fn: () => Promise<unknown>, c: string, m: string) => { try { await fn(); } catch (e) { eq((e as { code?: string }).code, c, m); return; } assert.fail(`${m}: expected ${c}`); };

    // the browser cannot send an amount, a state or an order owner: the body is strict
    ok(!manualBody.safeParse({ ...good("ABCD1234EF"), amount: 1 }).success, "9 an amount in the body is refused (the amount comes from the order)");
    ok(!manualBody.safeParse({ ...good("ABCD1234EF"), state: "paid" }).success, "9 a state in the body is refused");
    ok(!manualBody.safeParse({ ...good("SHORT") }).success, "9 a TrxID of the wrong shape is refused");
    ok(!manualBody.safeParse({ ...good("ABCD1234EF"), senderNumber: "12345" }).success, "9 a number that is not a Bangladesh mobile is refused");
    ok(manualBody.safeParse(good("abcd1234ef")).success, "9 a good submission passes (TrxID is upper-cased)");

    const a = await person(1);
    const ca = await code(a);
    const amount = (await PaymentOrder.findOne({ orderCode: ca }).lean())?.amount;
    eq(amount, 500, "9 the order amount is the server's fee");
    await fails(() => submitManual(a, ca, good("AAAA1111BB", -3_600_000)), "BAD_SENT_TIME", "9 a time in the future is refused");
    await fails(() => submitManual(a, ca, good("AAAA1111BB", 4 * 24 * 3_600_000)), "BAD_SENT_TIME", "9 a time older than the allowed days is refused");
    eq((await submitManual(a, ca, good("AAAA1111BB"))).state, "submitted", "9 a good submission is accepted");
    const b = await person(2);
    const cb = await code(b);
    await fails(() => submitManual(b, cb, good("AAAA1111BB")), "DUPLICATE_TRX", "9 a TrxID that another order already uses is refused");
    await fails(() => submitManual(b, cb, manualBody.parse(good("aaaa1111bb"))), "DUPLICATE_TRX", "9 ... also typed in lower case (the route upper-cases it first)");
    // attempts are limited
    for (const t of ["BBBB2222CC", "CCCC3333DD", "DDDD4444EE"]) await submitManual(b, cb, good(t)).catch(() => undefined);
    await fails(() => submitManual(b, cb, good("EEEE5555FF")), "NO_ATTEMPTS", "9 after the allowed attempts no more submissions");

    // admin: reject with a reason (the email carries it), the participant fixes and resubmits, admin verifies
    const c = await person(3);
    const cc = await code(c);
    await submitManual(c, cc, good("FFFF6666GG"));
    await act(cc, "rejected", "admin@x.com", { "manual.rejectReason": "Amount was 400, not 500" }, { state: "submitted" }, false);
    const rej = await EmailLog.findOne({ recipientEmail: c, templateKey: /reject/i }).lean();
    ok(rej && JSON.stringify(rej).includes("Amount was 400, not 500"), "9 the rejection email carries the reason");
    eq((await User.findOne({ email: c }).lean())?.pass?.type ?? "limited", "limited", "9 a rejected payment gives no pass");
    await submitManual(c, cc, good("GGGG7777HH"));
    await act(cc, "paid", "admin@x.com", { paidAt: new Date(), verifiedAt: new Date(), verifiedBy: "admin@x.com" }, { state: "submitted" }, false);
    eq((await User.findOne({ email: c }).lean())?.pass?.type, "full", "9 verified payment gives the Full Pass");
    await act(cc, "refunded", "admin@x.com", { refundedAt: new Date(), "manual.refundReason": "test" }, { state: "paid" }, false);
    eq((await User.findOne({ email: c }).lean())?.pass?.type ?? "limited", "limited", "9 a refund takes the Full Pass back");
    await fails(() => act(cc, "paid", "admin@x.com", {}, {}, false), "BAD_ORDER_STATE", "9 a refunded order cannot be verified again");

    // statement match: exact, mismatched and missing
    const d = await person(4);
    const cd = await code(d);
    await submitManual(d, cd, good("HHHH8888JJ"));
    const orders = (await PaymentOrder.find({ state: "submitted" }).lean()).map((o) => ({ orderCode: o.orderCode, trxId: o.manual?.trxId ?? "", amount: o.amount, sender: o.manual?.senderNumber ?? "", sentAt: o.manual?.sentAt ?? new Date() }));
    const lines = parseStatement("Trx ID,Amount,Sender\nHHHH8888JJ,500.00,01712345678\nDDDD4444EE,450,01712345678\nZZZZ9999ZZ,500,01733333333\n");
    ok(lines, "9 the statement is recognised");
    const m = matchOrders(lines!, orders as never);
    eq(m.exact.map((o) => o.trxId), ["HHHH8888JJ"], "9 statement match: the exact one");
    eq(m.mismatch.map((o) => o.trxId), ["DDDD4444EE"], "9 statement match: the wrong-amount one is a mismatch");
    eq(m.missing.map((o) => o.trxId), ["AAAA1111BB"], "9 statement match: the order that is not in the statement is missing");
  }
  console.log(`step15: ${n} checks passed.`);
} finally {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
