// npm run migrate:payments            (dry run)
// npm run migrate:payments -- --apply  (writes; safe to run again). Old rows are not changed.
import "dotenv/config";

const { dbConnect } = await import("../src/config/db.js");
const mongoose = (await import("mongoose")).default;
const Payment = (await import("../src/models/payment.model.js")).default;
const PaymentOrder = (await import("../src/models/paymentOrder.model.js")).default;
const { bump } = await import("../src/models/counter.model.js");
const { isOpen } = await import("../src/modules/payments/orderState.js");

const STATE = { pending: "submitted", completed: "paid", failed: "rejected", cancelled: "cancelled", refunded: "refunded" } as const;
const apply = process.argv.includes("--apply");
await dbConnect();
await PaymentOrder.init();
let copied = 0, skipped = 0;
for (const p of await Payment.find().sort({ createdAt: 1 }).lean()) {
  const legacyPaymentId = String(p._id);
  if (await PaymentOrder.exists({ legacyPaymentId })) continue;
  const state = STATE[p.paymentStatus];
  const openKey = `${p.email}|event_fee|${String(p.registrationId)}`;
  const trxId = p.transactionId.toUpperCase();
  const clash = await PaymentOrder.exists({ $or: [{ "manual.trxId": trxId }, ...(isOpen(state) ? [{ openKey }] : [])] });
  if (clash || !(p.amount >= 1)) {
    console.log(`SKIPPED payment ${legacyPaymentId}: ${clash ? "TrxID or open order already exists" : "amount is 0"}`);
    skipped++;
    continue;
  }
  if (apply) {
    await PaymentOrder.create({
      orderCode: `ASF-PAY-${String(await bump("payorder")).padStart(6, "0")}`,
      legacyPaymentId, email: p.email, kind: "event_fee", registrationId: p.registrationId, amount: p.amount, method: "manual", state,
      ...(isOpen(state) ? { openKey } : {}),
      manual: { trxId, sentAt: (p as { createdAt?: Date }).createdAt ?? new Date(), attempts: 1 },
      ...(p.paidAt ? { paidAt: p.paidAt } : {}),
      ...(p.verifiedBy ? { verifiedBy: p.verifiedBy } : {}),
      ...(p.verifiedAt ? { verifiedAt: p.verifiedAt } : {}),
    });
  }
  copied++;
}
console.log(`${apply ? "Copied" : "Would copy"}: ${copied}. Skipped: ${skipped}.`);
await mongoose.disconnect();
