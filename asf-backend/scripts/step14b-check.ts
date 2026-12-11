// npm run check:step14b  (database part: STEP14B_MONGO_URI=mongodb://127.0.0.1:27017)
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { canMove, isOpen } from "../src/modules/payments/orderState.js";
import { ORDER_STATES } from "../src/models/paymentOrder.model.js";
import PaymentOrder from "../src/models/paymentOrder.model.js";
import User from "../src/models/user.model.js";
import Settings from "../src/models/settings.model.js";
import AuditLog from "../src/models/auditLog.model.js";
import { getSettingsDoc } from "../src/modules/settings/settings.service.js";

const moves = ORDER_STATES.flatMap((a) => ORDER_STATES.filter((b) => canMove(a, b)).map((b) => `${a}>${b}`));
assert.equal(moves.length, 12);
assert.ok(canMove("rejected", "submitted") && !canMove("created", "paid") && !canMove("expired", "submitted"));
assert.ok(isOpen("rejected") && !isOpen("paid"));
console.log("OK state machine");

const { parseStatement, matchOrders } = await import("../src/modules/payments/statement.js");
const lines = parseStatement('Trx ID,Amount,Sender,Date\nABC12345,"500.00",8801712345678,2026-12-11 10:00\nXYZ12345,400,01712345678,');
const o = (trxId: string) => ({ orderCode: trxId, trxId, amount: 500, sender: "01712345678", sentAt: new Date("2026-12-11T04:00:00Z") });
const m = matchOrders(lines!, [o("ABC12345"), o("XYZ12345"), o("NONE1234")]);
assert.deepEqual([m.exact.length, m.mismatch.length, m.missing.length], [1, 1, 1]);
assert.equal(parseStatement("a,b\n1,2"), null);
console.log("OK statement match");

const uri = process.env.STEP14B_MONGO_URI;
if (!uri) {
  console.log("SKIPPED database checks (set STEP14B_MONGO_URI)");
} else {
  process.env.MONGODB_URI ??= uri;
  const { createOrder } = await import("../src/modules/payments/orders.service.js");
  await mongoose.connect(uri, { dbName: `asf_step14b_${Date.now()}` });
  try {
    await PaymentOrder.init();
    await getSettingsDoc();
    await Settings.collection.updateMany({}, { $set: {
      "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: 5 },
      "payments.activeMode": "manual",
      "portals.participant": { status: "open" },
    } });
    const emails = Array.from({ length: 20 }, (_, i) => `p${i}@example.com`);
    await User.collection.insertMany(emails.map((email) => ({ email, firebaseUid: email })));
    const res = await Promise.allSettled(emails.map((e) => createOrder(e, { kind: "full_pass", method: "manual" })));
    for (const r of res) if (r.status === "rejected") assert.equal(r.reason.code, "SOLD_OUT", String(r.reason));
    assert.equal(await PaymentOrder.countDocuments(), 5);
    const first = await PaymentOrder.findOne();
    const again = await createOrder(first!.email, { kind: "full_pass", method: "manual" });
    assert.equal(again.orderCode, first!.orderCode);
    assert.equal(await AuditLog.countDocuments({ action: "payment_order.created" }), 5);
    console.log("OK cap under 20 concurrent orders, reuse, audit");
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
