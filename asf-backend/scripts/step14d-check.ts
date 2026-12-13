/**
 * Step 14D drill (plan v5 14D-d, acceptance item 20). Runs the whole gateway flow against the MOCK bKash (BKASH_ENV=mock),
 * so it needs no credentials.
 *   npm run check:step14d                                              (offline part: the bKash client contract)
 *   STEP14D_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14d  (also the money drills)
 * The database part uses its own database and DROPS it at the start and the end. Refuses mongodb+srv (Atlas).
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";

let n = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); n++; };
const eq = <T,>(a: T, b: T, msg: string) => { assert.deepEqual(a, b, msg); n++; };
const fails = async (fn: () => Promise<unknown>, code: string, msg: string) => {
  try { await fn(); } catch (e) { eq((e as { code?: string }).code, code, msg); return; }
  assert.fail(`${msg}: expected error ${code}`);
};

// Throw-away values only (these are NOT bKash credentials). Set before the modules are imported.
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, { FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey, MAIL_PROVIDER: "none", APP_URL: "https://asf.test" });
process.env.MONGODB_URI ??= process.env.STEP14D_MONGO_URI ?? "mongodb://127.0.0.1:27017";
for (const k of ["BKASH_ENV", "BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD", "BKASH_BASE_URL", "API_PUBLIC_URL", "VERCEL_ENV"]) delete process.env[k];

const bk = await import("../src/modules/payments/bkash/client.js");
const { whyNotPayable } = await import("../src/modules/payments/bkash/gateway.service.js");

// ---------- Part 1: offline ------------------------------------------------------------------
// status of the gateway
eq(bk.gatewayStatus().usable, false, "no BKASH_ENV -> gateway off");
process.env.BKASH_ENV = "sandbox";
ok(/BKASH_APP_KEY/.test(bk.gatewayStatus().problem), "sandbox without credentials names the missing variable");
eq(bk.gatewayStatus().credentialsPresent, false, "credentials missing -> credentialsPresent false");
Object.assign(process.env, { BKASH_APP_KEY: "test-key", BKASH_APP_SECRET: "test-secret", BKASH_USERNAME: "test-user", BKASH_PASSWORD: "test-pass" });
ok(/API_PUBLIC_URL/.test(bk.gatewayStatus().problem), "credentials but no API_PUBLIC_URL -> not usable");
process.env.API_PUBLIC_URL = "https://api.example.test/";
eq(bk.gatewayStatus(), { env: "sandbox", credentialsPresent: true, usable: true, problem: "" }, "sandbox with everything -> usable");
eq(bk.publicApiUrl(), "https://api.example.test", "trailing slash removed");
process.env.BKASH_ENV = "mock"; process.env.VERCEL_ENV = "production";
eq(bk.gatewayStatus().usable, false, "mock is refused on the production deployment");
delete process.env.VERCEL_ENV;
eq(bk.gatewayStatus().usable, true, "mock is fine elsewhere");

// the settlement checks
const order = { orderCode: "ASF-PAY-000007", amount: 500, gateway: { paymentId: "TR1" } };
const good = { statusCode: "0000", transactionStatus: "Completed", paymentID: "TR1", merchantInvoiceNumber: "ASF-PAY-000007", amount: "500.00", currency: "BDT", trxID: "ABC12345XY" };
eq(whyNotPayable(order, good), null, "a matching Completed payment is payable");
ok(whyNotPayable(order, { ...good, transactionStatus: "Initiated" }), "not Completed -> not payable");
ok(whyNotPayable(order, { ...good, statusCode: "2062" }), "statusCode not 0000 -> not payable");
ok(whyNotPayable(order, { ...good, amount: "499.99" }), "amount differs -> not payable");
ok(whyNotPayable(order, { ...good, amount: "5000" }), "amount x10 -> not payable");
ok(whyNotPayable(order, { ...good, merchantInvoiceNumber: "ASF-PAY-000008" }), "other invoice -> not payable");
ok(whyNotPayable(order, { ...good, paymentID: "TR2" }), "other payment id -> not payable");
ok(whyNotPayable(order, { ...good, currency: "USD" }), "other currency -> not payable");
ok(whyNotPayable(order, { ...good, trxID: "" }), "no TrxID -> not payable");
eq(whyNotPayable(order, { ...good, amount: "500" }), null, "500 equals 500.00");

// the real client against a pretend bKash (fetch is replaced), sandbox mode
process.env.BKASH_ENV = "sandbox";
bk.forgetToken();
type Call = { url: string; headers: Record<string, string>; body: Record<string, string> };
const calls: Call[] = [];
let respond: (c: Call) => { status?: number; body: unknown } | "hang" = () => ({ body: {} });
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const call = { url: String(url), headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) as Record<string, string> };
  calls.push(call);
  const r = respond(call);
  if (r === "hang") throw Object.assign(new Error("aborted"), { name: "AbortError" });
  return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), { status: r.status ?? 200 });
}) as typeof fetch;
respond = (c) => c.url.endsWith("/checkout/token/grant") ? { body: { statusCode: "0000", id_token: "TOK1", refresh_token: "REF1", expires_in: 3600 } }
  : c.url.endsWith("/checkout/create") ? { body: { statusCode: "0000", paymentID: "TRX99", bkashURL: "https://pay.example/TRX99" } }
  : c.url.endsWith("/checkout/execute") ? { body: { statusCode: "0000", transactionStatus: "Completed", trxID: "T1" } }
  : { body: { statusCode: "0000", transactionStatus: "Completed", amount: "500.00", merchantInvoiceNumber: "X" } };
const created = await bk.createPayment({ amount: 500, invoice: "ASF-PAY-000001", payerReference: "ASF-PAY-000001", callbackURL: "https://api.example.test/api/payments/bkash/callback" });
eq(created, { paymentID: "TRX99", bkashURL: "https://pay.example/TRX99" }, "create returns paymentID and bkashURL");
eq(calls[0]?.url, "https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout/token/grant", "grant goes to the sandbox base address");
eq(calls[0]?.headers.username, "test-user", "grant sends username as a header");
eq(calls[0]?.headers.password, "test-pass", "grant sends password as a header");
eq(calls[0]?.body, { app_key: "test-key", app_secret: "test-secret" }, "grant body = app_key + app_secret");
eq(calls[1]?.url, "https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout/create", "create endpoint");
eq(calls[1]?.headers.Authorization, "TOK1", "Authorization is the raw id_token (no Bearer)");
eq(calls[1]?.headers["X-APP-Key"], "test-key", "X-APP-Key header");
eq(calls[1]?.body, { mode: "0011", payerReference: "ASF-PAY-000001", callbackURL: "https://api.example.test/api/payments/bkash/callback", amount: "500.00", currency: "BDT", intent: "sale", merchantInvoiceNumber: "ASF-PAY-000001" }, "create body");
await bk.executePayment("TRX99"); await bk.queryPayment("TRX99");
eq(calls.map((c) => c.url.replace(/^.*tokenized/, "")), ["/checkout/token/grant", "/checkout/create", "/checkout/execute", "/checkout/payment/status"], "token is cached: one grant for four calls");
eq(calls[3]?.body, { paymentID: "TRX99" }, "status body = paymentID");
// live uses the live base address, BKASH_BASE_URL overrides
process.env.BKASH_ENV = "live"; bk.forgetToken(); calls.length = 0;
await bk.queryPayment("A");
eq(calls[0]?.url, "https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout/token/grant", "live base address");
process.env.BKASH_BASE_URL = "https://other.example/x/"; bk.forgetToken(); calls.length = 0;
await bk.queryPayment("A");
eq(calls[0]?.url, "https://other.example/x/checkout/token/grant", "BKASH_BASE_URL override");
delete process.env.BKASH_BASE_URL; process.env.BKASH_ENV = "sandbox";
// refused credentials, outage, garbage
bk.forgetToken(); respond = () => ({ body: { statusCode: "2079", statusMessage: "Invalid app key or secret" } });
const refused = await bk.testConnection();
eq(refused.ok, false, "test connection: refused credentials -> not ok");
ok(!JSON.stringify(refused).includes("test-secret") && !JSON.stringify(refused).includes("test-pass"), "the test result never contains a secret");
respond = () => "hang"; bk.forgetToken();
eq((await bk.testConnection()).ok, false, "test connection: outage -> not ok");
respond = () => ({ body: "<html>bad gateway</html>", status: 502 }); bk.forgetToken();
eq((await bk.testConnection()).ok, false, "test connection: garbage -> not ok");
respond = () => ({ body: { statusCode: "0000", id_token: "T", expires_in: 3600 } }); bk.forgetToken();
eq((await bk.testConnection()).ok, true, "test connection: token -> ok");
// refresh is used when the token ran out
bk.forgetToken(); calls.length = 0;
respond = (c) => c.url.endsWith("/token/grant") ? { body: { statusCode: "0000", id_token: "A", refresh_token: "R", expires_in: 30 } } : c.url.endsWith("/token/refresh") ? { body: { statusCode: "0000", id_token: "B", refresh_token: "R2", expires_in: 3600 } } : { body: { statusCode: "0000" } };
await bk.grantToken(); await bk.grantToken(); // 30 s left is inside the one-minute margin -> refresh
eq(calls.map((c) => c.url.replace(/^.*checkout/, "")), ["/token/grant", "/token/refresh"], "an expiring token is refreshed");
eq(calls[1]?.body.refresh_token, "R", "refresh sends the refresh token");
globalThis.fetch = realFetch; bk.forgetToken();
delete process.env.BKASH_APP_KEY; delete process.env.BKASH_APP_SECRET; delete process.env.BKASH_USERNAME; delete process.env.BKASH_PASSWORD;
console.log(`Part 1 (offline): ${n} checks passed.`);

// ---------- Part 2: database, mock bKash, real HTTP callback ------------------------------------
const uri = process.env.STEP14D_MONGO_URI;
if (!uri) {
  console.log("SKIPPED database drills (set STEP14D_MONGO_URI)");
  process.exit(0);
}
if (uri.startsWith("mongodb+srv")) throw new Error("Refusing to run against Atlas");

const mongoose = (await import("mongoose")).default;
const dbName = "asf_step14d_check";
await mongoose.connect(uri, { dbName });
await mongoose.connection.dropDatabase();

process.env.BKASH_ENV = "mock";
const PORT = 5871;
process.env.API_PUBLIC_URL = `http://127.0.0.1:${PORT}`;
process.env.CLIENT_URL = "http://localhost:5173";
process.env.DB_NAME = dbName;

const [{ default: app }, { default: PaymentOrder }, { default: User }, { default: Settings }, { default: AuditLog }, { default: EmailLog }, { default: Registration }] = await Promise.all([
  import("../src/app.js"), import("../src/models/paymentOrder.model.js"), import("../src/models/user.model.js"), import("../src/models/settings.model.js"),
  import("../src/models/auditLog.model.js"), import("../src/models/emailLog.model.js"), import("../src/models/registration.model.js"),
]);
const { getSettingsDoc } = await import("../src/modules/settings/settings.service.js");
const { createOrder, expireOrders } = await import("../src/modules/payments/orders.service.js");
const gw = await import("../src/modules/payments/bkash/gateway.service.js");
const { updateAdminSettings } = await import("../src/modules/settings/settings.service.js");
const { getMyPass } = await import("../src/modules/passes/passes.service.js");
const { Counter } = await import("../src/models/counter.model.js");

const server = app.listen(PORT, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

try {
  await PaymentOrder.init(); await User.init();
  await getSettingsDoc();
  const setMode = (mode: string, enabled = true) => Settings.collection.updateMany({}, { $set: { "payments.activeMode": mode, "payments.gateway.enabled": enabled } });
  await Settings.collection.updateMany({}, { $set: { "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: null }, "payments.manual.number": "01712345678", "portals.participant": { status: "open" } } });
  await setMode("gateway");

  let seq = 0;
  const person = async () => { const email = `g${++seq}@example.com`; await User.collection.insertOne({ email, firebaseUid: email, name: `Person ${seq}` }); return email; };
  const passOf = async (email: string) => (await User.findOne({ email }).lean())?.pass?.type ?? "limited";
  const open = async (email: string) => {
    const o = await createOrder(email, { kind: "full_pass", method: "gateway" });
    const s = await gw.startGatewayPayment(email, o.orderCode);
    ok(s.state === "processing" && s.bkashURL?.startsWith(`${base}/api/payments/bkash/mock/`), "start gives the (mock) bKash page");
    return { code: o.orderCode, id: s.bkashURL!.split("/").pop()! };
  };
  const callback = async (id: string, status: string) => fetch(`${base}/api/payments/bkash/callback?paymentID=${encodeURIComponent(id)}&status=${status}`, { redirect: "manual" });
  const stateOf = async (code: string) => (await PaymentOrder.findOne({ orderCode: code }).lean())?.state;
  const sweepable = (code: string, extra: Record<string, unknown> = {}) => PaymentOrder.collection.updateOne({ orderCode: code }, { $set: { updatedAt: new Date(Date.now() - 10 * 60_000), ...extra } });

  // 1. success, through the fake bKash page and the real callback route
  {
    const email = await person();
    const { code, id } = await open(email);
    eq(await stateOf(code), "processing", "1 order is processing once the payment is created");
    const o1 = await PaymentOrder.findOne({ orderCode: code }).lean();
    eq(o1?.amount, 500, "1 amount is the server's amount");
    const page = await fetch(`${base}/api/payments/bkash/mock/${id}`);
    ok(page.status === 200 && (await page.text()).includes("500"), "1 mock bKash page shows the amount");
    const go = await fetch(`${base}/api/payments/bkash/mock/${id}/go?status=success`, { redirect: "manual" });
    eq(go.status, 302, "1 pressing Pay sends the browser to the callback");
    const back = await fetch(go.headers.get("location")!, { redirect: "manual" });
    eq(back.status, 302, "1 callback redirects");
    eq(back.headers.get("location"), `http://localhost:5173/dashboard/payment/result?order=${code}`, "1 ... to the site result page");
    eq(await stateOf(code), "paid", "1 order is paid");
    eq(await passOf(email), "full", "1 the person is Full now");
    const o = await PaymentOrder.findOne({ orderCode: code }).lean();
    ok(o?.gateway?.trxId && o.paidAt && o.verifiedBy === "bkash", "1 TrxID, time and verifier are stored");
    eq((await User.findOne({ email }).lean())?.pass?.rank, 1, "1 Full Pass rank 1 assigned");
    eq(await EmailLog.countDocuments({ recipientEmail: email, templateKey: "pass_payment_verified" }), 1, "1 one 'verified' email");
    eq(await AuditLog.countDocuments({ entityId: code, action: "payment_order.paid" }), 1, "1 one audit row for paid");
    // the pass card
    const card = await getMyPass(email);
    eq(card.type, "full", "1 pass card says Full");
  }

  // 2. repeated callback, 8 at once, then again later: paid once, effects once
  {
    const email = await person();
    const { code, id } = await open(email);
    ok(bk.mock.authorize(id), "2 customer authorised");
    const rs = await Promise.all(Array.from({ length: 8 }, () => callback(id, "success")));
    ok(rs.every((r) => r.status === 302), "2 all 8 callbacks answered");
    eq(await stateOf(code), "paid", "2 paid");
    await callback(id, "success"); await callback(id, "success");
    eq(await AuditLog.countDocuments({ entityId: code, action: "payment_order.paid" }), 1, "2 paid exactly once in the audit log");
    eq(await EmailLog.countDocuments({ recipientEmail: email, templateKey: "pass_payment_verified" }), 1, "2 exactly one email");
    const u = await User.findOne({ email }).lean();
    ok(typeof u?.pass?.rank === "number", "2 rank given once");
    eq(await PaymentOrder.countDocuments({ email }), 1, "2 still one order");
  }

  // 3. wrong PIN (bKash sends status=failure) and cancel
  for (const [word, expected] of [["failure", "failed"], ["cancel", "cancelled"]] as const) {
    const email = await person();
    const { code, id } = await open(email);
    const r = await callback(id, word);
    eq(r.headers.get("location"), `http://localhost:5173/dashboard/payment/result?order=${code}`, `3 ${word} still lands on the result page`);
    eq(await stateOf(code), expected, `3 ${word} -> ${expected}`);
    eq(await passOf(email), "limited", `3 ${word}: still Limited`);
    eq((await PaymentOrder.findOne({ orderCode: code }).lean())?.openKey, undefined, `3 ${word}: the person can try again`);
    const again = await createOrder(email, { kind: "full_pass", method: "gateway" });
    ok(again.orderCode !== code, `3 ${word}: a NEW order after ${expected}`);
  }

  // 4. forged callbacks
  {
    const email = await person();
    const { code, id } = await open(email);
    // never authorised at bKash, but somebody calls success
    await callback(id, "success");
    ok(["failed", "processing"].includes((await stateOf(code))!), "4 forged success never pays (state: " + (await stateOf(code)) + ")");
    eq(await passOf(email), "limited", "4 forged success: still Limited");
    // unknown payment id, no params, odd status word
    const unknown = await callback("TR0011NOPE000", "success");
    eq(unknown.headers.get("location"), "http://localhost:5173/dashboard/payment/result", "4 unknown paymentID -> plain result page, no order revealed");
    eq((await fetch(`${base}/api/payments/bkash/callback`, { redirect: "manual" })).status, 302, "4 callback without params does not crash");
    const email2 = await person();
    const b = await open(email2);
    await callback(b.id, "hacked");
    eq(await stateOf(b.code), "failed", "4 an unknown status word is treated as failure, never as success");
    // a success callback cannot pay an order that bKash never saw as completed, even when asked many times
    const email3 = await person();
    const c = await open(email3);
    await Promise.all([1, 2, 3].map(() => callback(c.id, "success")));
    eq(await passOf(email3), "limited", "4 repeated forged success: Limited");
  }

  // 5. amount tamper and invoice tamper: bKash "completes" something that is not our order
  for (const tamper of ["amount", "invoice"] as const) {
    const email = await person();
    const { code, id } = await open(email);
    if (tamper === "amount") bk.mock.setAmount(id, "1.00"); else bk.mock.setInvoice(id, "ASF-PAY-999999");
    bk.mock.authorize(id);
    await callback(id, "success");
    eq(await stateOf(code), "failed", `5 ${tamper} differs -> never paid`);
    eq(await passOf(email), "limited", `5 ${tamper} differs: Limited`);
    eq(await AuditLog.countDocuments({ entityId: code, action: "payment_order.gateway_mismatch" }), 1, `5 ${tamper} differs: an audit row asks a human to look`);
  }

  // 6. closed browser: no callback. The sweeper settles an authorised payment, expires an abandoned one
  {
    const email = await person();
    const { code, id } = await open(email);
    bk.mock.authorize(id);
    eq((await gw.resolveStuckGatewayOrders({ limit: 10 })).paid, 0, "6 a payment younger than 5 minutes is left alone");
    await sweepable(code);
    const r = await gw.resolveStuckGatewayOrders({ limit: 10 });
    eq(r.paid, 1, "6 the sweeper settles the order whose browser closed");
    eq(await stateOf(code), "paid", "6 paid");
    eq(await passOf(email), "full", "6 Full");
    // abandoned
    const e2 = await person();
    const b = await open(e2);
    await sweepable(b.code);
    eq((await gw.resolveStuckGatewayOrders({ limit: 10 })).expired, 0, "6 abandoned but not yet expired: stays processing");
    eq(await stateOf(b.code), "processing", "6 still processing");
    await sweepable(b.code, { expiresAt: new Date(Date.now() - 1000) });
    eq((await gw.resolveStuckGatewayOrders({ limit: 10 })).expired, 1, "6 abandoned and past its time: expired");
    eq(await stateOf(b.code), "expired", "6 expired");
    eq(await passOf(e2), "limited", "6 expired: Limited");
    // expireOrders never expires a processing order without asking bKash: paid at bKash but expired in our books -> paid
    const e3 = await person();
    const c = await open(e3);
    bk.mock.authorize(c.id);
    await PaymentOrder.collection.updateOne({ orderCode: c.code }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await expireOrders();
    eq(await stateOf(c.code), "paid", "6 expireOrders asks bKash first, a paid order is not lost");
  }

  // 7. bKash down: nothing is lost, nothing is paid; later it settles
  {
    const email = await person();
    const { code, id } = await open(email);
    bk.mock.authorize(id);
    bk.mock.down = true;
    await callback(id, "success");
    eq(await stateOf(code), "processing", "7 bKash down at callback time: order stays processing");
    await sweepable(code, { expiresAt: new Date(Date.now() - 1000) });
    await gw.resolveStuckGatewayOrders({ limit: 10 });
    eq(await stateOf(code), "processing", "7 bKash down: an order we could not verify is never expired");
    await fails(() => gw.startGatewayPayment(email, code), "GATEWAY_FAILED", "7 bKash down at start -> clear error");
    bk.mock.down = false;
    eq((await gw.checkMyOrder(email, code)).state, "paid", "7 'Check payment' settles it once bKash is back");
    eq(await passOf(email), "full", "7 Full");
    await fails(() => gw.checkMyOrder("someone.else@example.com", code), "NOT_FOUND", "7 nobody else can check my order");
  }

  // 8. duplicate TrxID: never paid twice for one bKash transaction
  {
    const a = await person(), b = await person();
    const oa = await open(a);
    bk.mock.nextTrxID = "DUPTRX0001"; bk.mock.authorize(oa.id); await callback(oa.id, "success");
    eq(await stateOf(oa.code), "paid", "8 first payment with the TrxID is paid");
    const ob = await open(b);
    bk.mock.nextTrxID = "DUPTRX0001"; bk.mock.authorize(ob.id); await callback(ob.id, "success");
    eq(await stateOf(ob.code), "failed", "8 the same TrxID on another order is refused");
    eq(await passOf(b), "limited", "8 ... and gives no pass");
    eq(await AuditLog.countDocuments({ entityId: ob.code, action: "payment_order.gateway_duplicate_trx" }), 1, "8 audit row for a human");
  }

  // 9. restart, double start, already Full, other person's order
  {
    const email = await person();
    const o = await createOrder(email, { kind: "full_pass", method: "gateway" });
    const s1 = await gw.startGatewayPayment(email, o.orderCode);
    const s2 = await gw.startGatewayPayment(email, o.orderCode); // closed the bKash tab, pressed the button again
    ok(s1.bkashURL !== s2.bkashURL, "9 restart gives a fresh bKash page");
    const idNew = s2.bkashURL!.split("/").pop()!;
    bk.mock.authorize(s1.bkashURL!.split("/").pop()!);
    await callback(s1.bkashURL!.split("/").pop()!, "success");
    ok((await stateOf(o.orderCode)) === "processing", "9 the OLD payment id no longer settles the order");
    bk.mock.authorize(idNew); await callback(idNew, "success");
    eq(await stateOf(o.orderCode), "paid", "9 the new payment id settles it");
    await fails(() => createOrder(email, { kind: "full_pass", method: "gateway" }), "ALREADY_FULL", "9 a Full person cannot buy again");
    const stranger = await person();
    await fails(() => gw.startGatewayPayment(stranger, o.orderCode), "NOT_FOUND", "9 nobody can pay somebody else's order");
  }

  // 10. admin switches: existing orders keep their method, new ones follow the mode
  {
    const email = await person();
    const { code, id } = await open(email);
    await setMode("manual");
    const p0 = await person();
    await fails(() => createOrder(p0, { kind: "full_pass", method: "gateway" }), "PAYMENT_CLOSED", "10 mode manual: gateway refused for a new order");
    bk.mock.authorize(id); await callback(id, "success");
    eq(await stateOf(code), "paid", "10 an order already at bKash still settles after the switch");
    await setMode("gateway");
    const p = await person();
    await fails(() => createOrder(p, { kind: "full_pass", method: "manual" }), "PAYMENT_CLOSED", "10 mode gateway: manual refused");
    await setMode("off");
    await fails(() => createOrder(p, { kind: "full_pass", method: "gateway" }), "PAYMENT_MODE_OFF", "10 mode off: nothing can start (PAYMENT_MODE_OFF)");
    await setMode("gateway", false);
    const q = await person();
    const oq = await createOrder(q, { kind: "full_pass", method: "gateway" });
    await fails(() => gw.startGatewayPayment(q, oq.orderCode), "PAYMENT_CLOSED", "10 gateway.enabled off: no bKash page");
    await setMode("both");
    const card = await getMyPass(await person());
    eq(card.purchase.methods, { manual: true, gateway: true }, "10 mode both: the dashboard offers both");
    // both: the person starts gateway, then wants manual: the unused gateway order is replaced
    const r = await person();
    const og = await createOrder(r, { kind: "full_pass", method: "gateway" });
    const om = await createOrder(r, { kind: "full_pass", method: "manual" });
    ok(og.orderCode !== om.orderCode && om.method === "manual", "10 both: switching to manual makes a manual order");
    eq(await stateOf(og.orderCode), "cancelled", "10 ... and cancels the unused gateway one");
    eq(await PaymentOrder.countDocuments({ email: r, openKey: { $exists: true } }), 1, "10 only one open order per person");
    await setMode("gateway");
  }

  // 11. cap: gateway orders count (20 people, cap 5)
  {
    await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": 3 } });
    const before = await PaymentOrder.countDocuments({ kind: "full_pass", state: { $in: ["created", "processing"] }, expiresAt: { $gt: new Date() } });
    const holders = await User.countDocuments({ "pass.type": "full", "pass.source": "payment" });
    await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": holders + before + 3 } });
    const people = await Promise.all(Array.from({ length: 12 }, person));
    const res = await Promise.allSettled(people.map((e) => createOrder(e, { kind: "full_pass", method: "gateway" })));
    eq(res.filter((x) => x.status === "fulfilled").length, 3, "11 12 people at once, 3 seats left: exactly 3 orders");
    for (const x of res) if (x.status === "rejected") eq((x.reason as { code: string }).code, "SOLD_OUT", "11 the rest see sold out");
    await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": null } });
  }

  // 12. event fee through the gateway
  {
    const email = await person();
    const reg = await Registration.collection.insertOne({ email, subSegment: new mongoose.Types.ObjectId(), feeCharged: 100, paymentStatus: "pending", registrationStatus: "pending" });
    const o = await createOrder(email, { kind: "event_fee", method: "gateway", registrationId: String(reg.insertedId) });
    eq(o.amount, 100, "12 event fee amount comes from the registration");
    const s = await gw.startGatewayPayment(email, o.orderCode);
    const id = s.bkashURL!.split("/").pop()!;
    bk.mock.authorize(id); await callback(id, "success");
    eq(await stateOf(o.orderCode), "paid", "12 event fee order paid");
    eq((await Registration.findOne({ _id: reg.insertedId }).lean())?.paymentStatus, "verified", "12 registration payment is verified");
    eq(await passOf(email), "limited", "12 an event fee does not give the Full Pass");
  }

  // 13. the HTTP surface
  {
    eq((await fetch(`${base}/api/payments/bkash/create`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderCode: "ASF-PAY-000001" }) })).status, 401, "13 create needs sign-in");
    eq((await fetch(`${base}/api/payments/orders/ASF-PAY-000001/check`, { method: "POST" })).status, 401, "13 check needs sign-in");
    eq((await fetch(`${base}/api/admin/payments/test-gateway`, { method: "POST" })).status, 401, "13 test-gateway needs an admin");
    eq((await fetch(`${base}/api/payments/bkash/mock/NOPE`)).status, 404, "13 unknown mock payment: 404");
    process.env.BKASH_ENV = "sandbox";
    eq((await fetch(`${base}/api/payments/bkash/mock/NOPE`)).status, 404, "13 mock page is off outside mock mode");
    process.env.BKASH_ENV = "mock"; process.env.VERCEL_ENV = "production";
    await setMode("gateway");
    const email = await person();
    await fails(() => createOrder(email, { kind: "full_pass", method: "gateway" }).then((o) => gw.startGatewayPayment(email, o.orderCode)), "GATEWAY_UNAVAILABLE", "13 mock on the production deployment: refused");
    delete process.env.VERCEL_ENV;
    const sweep = await fetch(`${base}/api/internal/payments/sweep`, { method: "POST" });
    eq(sweep.status, 401, "13 the sweep route needs the cron secret");
  }

  // 14. settings: the gateway can be switched on only when it is usable
  {
    await setMode("off");
    process.env.BKASH_ENV = "sandbox"; for (const k of ["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"]) delete process.env[k];
    await fails(() => updateAdminSettings({ payments: { activeMode: "gateway" } } as never, "a@b.c"), "GATEWAY_NOT_READY", "14 gateway mode without credentials is refused");
    await fails(() => updateAdminSettings({ payments: { activeMode: "both" } } as never, "a@b.c"), "GATEWAY_NOT_READY", "14 both mode without credentials is refused");
    process.env.BKASH_ENV = "mock";
    await updateAdminSettings({ payments: { activeMode: "gateway", gateway: { enabled: true } } } as never, "a@b.c");
    eq((await getSettingsDoc()).payments?.activeMode, "gateway", "14 with the mock on the switch is accepted");
  }

  // 15. no secret anywhere in what the drills stored
  {
    const dump = JSON.stringify(await PaymentOrder.find().lean()) + JSON.stringify(await AuditLog.find().lean());
    ok(!/mock-token|mock-refresh|test-secret|test-pass/.test(dump), "15 no token or secret in orders or audit rows");
    ok(!(await PaymentOrder.findOne({ "gateway.raw.id_token": { $exists: true } })), "15 gateway.raw holds no token");
  }
  void Counter;
  console.log(`step14d: ${n} checks passed.`);
} finally {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
