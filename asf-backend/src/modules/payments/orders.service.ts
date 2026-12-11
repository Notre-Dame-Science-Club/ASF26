import PaymentOrder, { type OrderState } from "../../models/paymentOrder.model.js";
import Registration from "../../models/registration.model.js";
import Payment from "../../models/payment.model.js";
import User from "../../models/user.model.js";
import { Counter, bump } from "../../models/counter.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { getSettingsDoc, portalView } from "../settings/settings.service.js";
import { computeSales, fullPassTaken, readPassSettings, readPaymentSettings } from "../passes/passes.service.js";
import { notifyOrder } from "./orders.effects.js";
import { canMove, isOpen } from "./orderState.js";

type Input = { kind: "full_pass" | "event_fee"; registrationId?: string; method: "manual" | "gateway" };
const HOUR = 3600_000;

/** The only way an order changes state. Atomic on the old state, audited. */
export const moveOrder = async (id: unknown, from: OrderState, to: OrderState, actor: string, set: Record<string, unknown> = {}, match: Record<string, unknown> = {}) => {
  if (!canMove(from, to)) throw new AppError(`An order cannot go from ${from} to ${to}`, 409, "BAD_ORDER_STATE");
  const order = await PaymentOrder.findOneAndUpdate(
    { ...match, _id: id, state: from },
    { $set: { ...set, state: to }, ...(isOpen(to) ? {} : { $unset: { openKey: 1 } }) },
    { returnDocument: "after" }
  );
  if (order) await audit(actor, `payment_order.${to}`, "payment_order", order.orderCode, { state: from }, { state: to });
  return order;
};

export const expireOrders = async (email?: string) => {
  const due = await PaymentOrder.find(
    { state: { $in: ["created", "processing"] }, expiresAt: { $lte: new Date() }, ...(email ? { email } : {}) },
    { state: 1 }
  ).limit(200);
  let expired = 0;
  for (const o of due) if (await moveOrder(o._id, o.state as OrderState, "expired", "system")) expired++;
  return expired;
};

/** One caller at a time, across serverless instances, so count-then-insert cannot oversell (D25). */
const withCapLock = async <T>(work: () => Promise<T>): Promise<T> => {
  const _id = "lock:fullpass";
  for (let i = 0; i < 200; i++) {
    const mine = new Date(Date.now() + 15_000 + Math.floor(Math.random() * 1000));
    try {
      // Takes a missing or stale lock; a live one makes the upsert hit a duplicate _id.
      await Counter.updateOne({ _id, expiresAt: { $lte: new Date() } }, { $set: { expiresAt: mine } }, { upsert: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      await new Promise((r) => setTimeout(r, 25 + Math.random() * 50));
      continue;
    }
    try {
      return await work();
    } finally {
      await Counter.deleteOne({ _id, expiresAt: mine });
    }
  }
  throw new AppError("Many people are paying right now. Please try again.", 503, "BUSY");
};

export const createOrder = async (email: string, input: Input) => {
  await expireOrders(email);
  const settings = await getSettingsDoc();
  const mode = readPaymentSettings(settings).activeMode;
  if (mode !== "both" && mode !== input.method) throw new AppError("This payment method is not open", 409, "PAYMENT_CLOSED");

  const user = await User.findOne({ email }, { pass: 1 }).lean<{ pass?: { type?: string } }>();
  if (!user) throw new AppError("Create your participant profile first", 403, "NO_PROFILE");

  let amount = 0;
  let registrationId: string | undefined;
  if (input.kind === "event_fee") {
    const reg = await Registration.findOne({ _id: input.registrationId, email }).lean();
    if (!reg) throw new AppError("Registration not found", 404, "NOT_FOUND");
    if (reg.registrationStatus === "rejected" || !["pending", "rejected"].includes(reg.paymentStatus) || !(Number(reg.feeCharged) > 0))
      throw new AppError("Nothing to pay for this registration", 409, "NOTHING_TO_PAY");
    amount = Number(reg.feeCharged);
    registrationId = String(reg._id);
  }
  const openKey = `${email}|${input.kind}|${registrationId ?? ""}`;
  // Opening it again returns the same order (its method is not changed here).
  const existing = await PaymentOrder.findOne({ openKey });
  if (existing) return existing;

  const insert = async () => {
    try {
      const order = await PaymentOrder.create({
        orderCode: `ASF-PAY-${String(await bump("payorder")).padStart(6, "0")}`,
        email,
        kind: input.kind,
        ...(registrationId ? { registrationId } : {}),
        amount,
        method: input.method,
        openKey,
        expiresAt: new Date(Date.now() + (input.method === "gateway" ? HOUR / 3 : 24 * HOUR)),
      });
      await audit(email, "payment_order.created", "payment_order", order.orderCode, null, { kind: input.kind, amount, method: input.method });
      return order;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const same = await PaymentOrder.findOne({ openKey }); // a parallel request of the same person won
      if (same) return same;
      throw error;
    }
  };
  if (input.kind === "event_fee") return insert();

  if (user.pass?.type === "full") throw new AppError("You already have the Full Pass", 409, "ALREADY_FULL");
  const full = readPassSettings(settings).full;
  return withCapLock(async () => {
    const now = new Date();
    const sales = computeSales(full, portalView(settings, "participant", now).state, full.capacity !== null ? await fullPassTaken() : 0, now);
    if (!sales.salesOpen) throw new AppError(sales.soldOut ? "Full Pass sold out" : "Full Pass sales are closed", 409, sales.soldOut ? "SOLD_OUT" : "SALES_CLOSED");
    amount = full.fee;
    return insert();
  });
};

export const myOrders = async (email: string) => {
  await expireOrders(email);
  return PaymentOrder.find({ email }, { _id: 0, openKey: 0, gateway: 0, verifiedBy: 0, "refund.by": 0 }).sort({ createdAt: -1 }).lean();
};

/** U5.2. Submit (created or rejected) or correct (submitted) the manual payment details. Never marks anything paid. */
export const submitManual = async (email: string, orderCode: string, input: { senderNumber: string; trxId: string; sentAt: string }) => {
  await expireOrders(email);
  const rules = readPaymentSettings(await getSettingsDoc()).manual;
  const order = await PaymentOrder.findOne({ orderCode, email, method: "manual" });
  if (!order) throw new AppError("Order not found", 404, "NOT_FOUND");
  const from = order.state as OrderState;
  if (from !== "submitted" && !canMove(from, "submitted")) throw new AppError("This order can no longer be changed", 409, "BAD_ORDER_STATE");

  const sentAt = new Date(input.sentAt);
  const age = Date.now() - sentAt.getTime();
  if (age < -5 * 60_000) throw new AppError("The sending time cannot be in the future", 400, "BAD_SENT_TIME");
  if (age > rules.maxAgeDays * 24 * HOUR) throw new AppError(`The payment must be from the last ${rules.maxAgeDays} days`, 400, "BAD_SENT_TIME");
  const used = () => new AppError("This Transaction ID has already been used", 409, "DUPLICATE_TRX");
  if (await Payment.exists({ transactionId: { $in: [input.trxId, input.trxId.toLowerCase()] }, ...(order.registrationId ? { registrationId: { $ne: order.registrationId } } : {}) })) throw used();

  const write = async () => {
    try {
      const saved = await PaymentOrder.findOneAndUpdate(
        { _id: order._id, state: from, "manual.attempts": { $not: { $gte: rules.maxAttempts } } },
        {
          $set: { state: "submitted", "manual.senderNumber": input.senderNumber, "manual.trxId": input.trxId, "manual.sentAt": sentAt },
          $unset: { "manual.rejectReason": 1 },
          $inc: { "manual.attempts": 1 },
        },
        { returnDocument: "after" }
      );
      if (!saved) throw new AppError("No attempts left, or the order just changed. Contact the organisers.", 409, "NO_ATTEMPTS");
      await audit(email, "payment_order.submitted", "payment_order", orderCode, { state: from }, { state: "submitted", trxId: input.trxId });
      await notifyOrder(saved, "received");
      return { orderCode, state: saved.state };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw used();
      throw error;
    }
  };
  // A rejected order holds no seat, so the cap is checked again under the lock.
  if (from !== "rejected" || order.kind !== "full_pass") return write();
  return withCapLock(async () => {
    const { capacity } = readPassSettings(await getSettingsDoc()).full;
    if (capacity !== null && (await fullPassTaken()) >= capacity) throw new AppError("Full Pass sold out. Contact the organisers if you already paid.", 409, "SOLD_OUT");
    return write();
  });
};
