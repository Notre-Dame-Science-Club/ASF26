import { Schema, model } from "mongoose";

export const ORDER_STATES = ["created", "submitted", "processing", "paid", "rejected", "failed", "cancelled", "expired", "refunded"] as const;
export type OrderState = (typeof ORDER_STATES)[number];

const schema = new Schema(
  {
    orderCode: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    kind: { type: String, required: true, enum: ["full_pass", "event_fee"] },
    registrationId: { type: Schema.Types.ObjectId, ref: "Registration" },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["BDT"], default: "BDT" },
    method: { type: String, required: true, enum: ["manual", "gateway"] },
    state: { type: String, required: true, enum: ORDER_STATES, default: "created" },
    // Set only while the order is open; the unique index allows one open order per person and target.
    openKey: { type: String },
    manual: { senderNumber: String, trxId: String, sentAt: Date, attempts: { type: Number, default: 0 }, rejectReason: String },
    gateway: { paymentId: String, trxId: String, status: String, reference: String, raw: Schema.Types.Mixed },
    legacyPaymentId: String, // set by the migration script
    paidAt: Date,
    verifiedBy: String,
    verifiedAt: Date,
    refund: { by: String, at: Date, reason: String },
    expiresAt: Date, // NOT a TTL index: expired orders are kept
  },
  { collection: "payment_orders", timestamps: true, versionKey: false }
);
for (const key of ["openKey", "legacyPaymentId", "manual.trxId", "gateway.paymentId", "gateway.trxId", "gateway.reference"]) schema.index({ [key]: 1 }, { unique: true, sparse: true });
schema.index({ email: 1, kind: 1, state: 1 });
schema.index({ kind: 1, state: 1 });
// Step 15: the gateway sweeper (state + method + age) and the admin list (state, newest first).
schema.index({ state: 1, method: 1, updatedAt: 1 });
schema.index({ state: 1, createdAt: -1 });

export default model("PaymentOrder", schema);
