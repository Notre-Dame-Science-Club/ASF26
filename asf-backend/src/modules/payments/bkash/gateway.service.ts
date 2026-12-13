/**
 * bKash Payment Gateway flow (Step 14D-b, plan v5 U5.3 and D22).
 *
 * Rules that this file must never break:
 *  - An order becomes "paid" ONLY after bKash itself confirmed it through Execute + Query, and the answer matches
 *    our order (payment id, invoice number = order code, amount, currency BDT, a TrxID not used before).
 *  - The browser callback (and its "status" word) is never trusted for success. It only tells us when to ask bKash.
 *  - The move processing -> paid is ONE atomic update, so a repeated or parallel callback pays out only once.
 *  - The amount sent to bKash is the amount stored on the order (set by the server), never anything from the browser.
 *  - No token, secret or full bKash answer is logged or stored. gateway.raw keeps a few short strings only.
 */
import PaymentOrder, { type OrderState } from "../../../models/paymentOrder.model.js";
import User from "../../../models/user.model.js";
import Registration from "../../../models/registration.model.js";
import config from "../../../config/env.js";
import AppError from "../../../utils/appError.js";
import { audit } from "../../../utils/audit.js";
import { getSettingsDoc } from "../../settings/settings.service.js";
import { readPaymentSettings } from "../../passes/passes.service.js";
import { afterPaid } from "../orders.effects.js";
import { moveOrder } from "../orders.move.js";
import { BkashError, createPayment, executePayment, gatewayStatus, publicApiUrl, queryPayment, type PaymentInfo } from "./client.js";

/** After a payment is started the order is kept this long while we wait for the callback or the sweeper. */
export const PROCESSING_WINDOW_MS = 60 * 60_000;
/** The sweeper only looks at orders that have been "processing" for longer than this (the browser may simply be slow). */
export const SWEEP_AFTER_MS = 5 * 60_000;

type OrderDoc = NonNullable<Awaited<ReturnType<typeof PaymentOrder.findOne>>>;
export type SettleResult = "paid" | "failed" | "pending" | "unreachable" | "other";

const cents = (v: string | number | undefined) => (v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 100));
const completed = (i: PaymentInfo) => i.statusCode === "0000" && i.transactionStatus === "Completed";
/** Terminal answers from bKash for a payment that will never complete. Anything else (Initiated, Authorized, unknown) is "still open". */
const terminal = (i: PaymentInfo) => ["failed", "cancelled", "canceled", "expired", "declined"].includes((i.transactionStatus ?? "").toLowerCase());
const small = (i: PaymentInfo) => ({ statusCode: i.statusCode ?? null, transactionStatus: i.transactionStatus ?? null, amount: i.amount ?? null, currency: i.currency ?? null });

/** Participant is sent back here (the site, not the API). */
export const resultUrl = (orderCode?: string) => `${config.client_urls[0] ?? "http://localhost:5173"}/dashboard/payment/result${orderCode ? `?order=${encodeURIComponent(orderCode)}` : ""}`;

/** Why an answer from bKash cannot pay this order (null = it matches). */
export const whyNotPayable = (order: { orderCode: string; amount: number; gateway?: { paymentId?: string | null } | null }, q: PaymentInfo): string | null => {
  if (!completed(q)) return "bKash does not say Completed";
  if (q.paymentID && order.gateway?.paymentId && q.paymentID !== order.gateway.paymentId) return "payment id differs";
  if (q.merchantInvoiceNumber !== order.orderCode) return "invoice number differs";
  if (cents(q.amount) !== cents(order.amount)) return "amount differs";
  if (q.currency && q.currency !== "BDT") return "currency is not BDT";
  if (!q.trxID) return "no TrxID";
  return null;
};

const closeAs = async (order: OrderDoc, to: "failed" | "cancelled" | "expired", reason: string, q?: PaymentInfo) =>
  moveOrder(order._id, "processing", to, "system", { "gateway.status": reason, ...(q ? { "gateway.raw": small(q) } : {}) }, { "gateway.paymentId": order.gateway?.paymentId ?? "" });

/**
 * Ask bKash what happened to a "processing" order and act on it. Safe to call any number of times, in parallel.
 * fromCallback: the customer came back with status=success, so a definite failure answer may close the order.
 */
export const settle = async (order: OrderDoc, opts: { fromCallback: boolean }): Promise<SettleResult> => {
  const paymentID = order.gateway?.paymentId;
  if (order.state !== "processing" || !paymentID) return "other";
  let executed: PaymentInfo | null = null;
  try {
    // Execute completes a payment the customer authorised. For a payment that was never authorised it just answers an error.
    executed = await executePayment(paymentID);
  } catch (error) {
    if (!(error instanceof BkashError)) throw error;
    // Could be a timeout after bKash already took the money: the query below decides.
  }
  let q: PaymentInfo;
  try {
    q = await queryPayment(paymentID);
  } catch (error) {
    if (!(error instanceof BkashError)) throw error;
    return "unreachable";
  }

  const why = whyNotPayable(order, q);
  if (!why) {
    try {
      const moved = await moveOrder(
        order._id, "processing", "paid", "bkash",
        { paidAt: new Date(), verifiedAt: new Date(), verifiedBy: "bkash", "gateway.trxId": q.trxID, "gateway.status": "Completed", "gateway.raw": small(q) },
        { "gateway.paymentId": paymentID }
      );
      if (!moved) {
        const now = await PaymentOrder.findOne({ _id: order._id }, { state: 1 }).lean();
        return now?.state === "paid" ? "paid" : "other"; // a parallel call already settled it: it did the follow-up work
      }
      await afterPaid(moved);
      return "paid";
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      // This TrxID already belongs to another order. Money may have moved at bKash: a human must look (audit entry).
      await audit("bkash", "payment_order.gateway_duplicate_trx", "payment_order", order.orderCode, null, { paymentID, trxID: q.trxID ?? null });
      await closeAs(order, "failed", "duplicate_trx", q);
      return "failed";
    }
  }

  // bKash says Completed but it is not our order's payment (amount, invoice ...): never pay it, tell the admin.
  if (completed(q)) {
    await audit("bkash", "payment_order.gateway_mismatch", "payment_order", order.orderCode, { amount: order.amount }, { reason: why, ...small(q), paymentID });
    await closeAs(order, "failed", "mismatch", q);
    return "failed";
  }

  if (terminal(q)) {
    await closeAs(order, "failed", q.transactionStatus ?? "failed", q);
    return "failed";
  }
  // Execute refused with a definite error and bKash does not hold a completed payment: only the callback may close it,
  // because the sweeper cannot tell "customer still typing the PIN" from "abandoned" (it waits for the order to expire instead).
  const refused = executed?.statusCode && !["0000", "2062"].includes(executed.statusCode);
  if (opts.fromCallback && refused) {
    await closeAs(order, "failed", `execute_${executed?.statusCode}`, executed ?? q);
    return "failed";
  }
  return "pending";
};

// ---------------------------------------------------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------------------------------------------------

/** POST /api/payments/bkash/create. Returns the bKash page the browser must open, or the final state when it is already paid. */
export const startGatewayPayment = async (email: string, orderCode: string): Promise<{ state: OrderState; bkashURL?: string }> => {
  const status = gatewayStatus();
  if (!status.usable) throw new AppError("Pay with bKash is not available right now", 503, "GATEWAY_UNAVAILABLE");
  const pay = readPaymentSettings(await getSettingsDoc());
  if (pay.activeMode === "off") throw new AppError("Payments are closed right now", 409, "PAYMENT_MODE_OFF");
  if (!["gateway", "both"].includes(pay.activeMode) || !pay.gateway.enabled) throw new AppError("This payment method is not open", 409, "PAYMENT_CLOSED");

  let order = await PaymentOrder.findOne({ orderCode, email, method: "gateway" });
  if (!order) throw new AppError("Order not found", 404, "NOT_FOUND");
  if (order.state === "processing") {
    // The person pressed the button again: first see whether the earlier payment was in fact completed.
    if ((await settle(order, { fromCallback: false })) === "paid") return { state: "paid" };
    order = await PaymentOrder.findOne({ orderCode, email, method: "gateway" });
    if (!order) throw new AppError("Order not found", 404, "NOT_FOUND");
  }
  if (order.state !== "created" && order.state !== "processing") throw new AppError("This order can no longer be paid. Start a new payment.", 409, "BAD_ORDER_STATE");

  // Nothing may be bought twice, and the fee must still be due.
  if (order.kind === "full_pass") {
    const user = await User.findOne({ email }, { pass: 1 }).lean<{ pass?: { type?: string } }>();
    if (user?.pass?.type === "full") throw new AppError("You already have the Full Pass", 409, "ALREADY_FULL");
  } else {
    const reg = await Registration.findOne({ _id: order.registrationId, email }, { paymentStatus: 1, registrationStatus: 1 }).lean();
    if (!reg || reg.registrationStatus === "rejected" || !["pending", "rejected"].includes(reg.paymentStatus)) throw new AppError("Nothing to pay for this registration", 409, "NOTHING_TO_PAY");
  }

  let created: { paymentID: string; bkashURL: string };
  try {
    created = await createPayment({ amount: order.amount, invoice: order.orderCode, payerReference: order.orderCode, callbackURL: `${publicApiUrl() || "http://localhost:5000"}/api/payments/bkash/callback` });
  } catch (error) {
    if (error instanceof BkashError) {
      console.error("bKash create failed:", error.code, error.statusCode ?? "", error.message);
      throw new AppError("bKash could not start the payment. Please try again in a moment.", 502, "GATEWAY_FAILED");
    }
    throw error;
  }

  const expiresAt = new Date(Date.now() + PROCESSING_WINDOW_MS);
  const set = { "gateway.paymentId": created.paymentID, "gateway.status": "Initiated", expiresAt };
  if (order.state === "created") {
    const moved = await moveOrder(order._id, "created", "processing", email, set);
    if (!moved) throw new AppError("This payment was just started in another tab", 409, "ORDER_CHANGED");
  } else {
    // restart of an unfinished payment: the old payment id is dropped (an un-executed bKash payment moves no money)
    const swapped = await PaymentOrder.findOneAndUpdate({ _id: order._id, state: "processing", "gateway.paymentId": order.gateway?.paymentId ?? "" }, { $set: set });
    if (!swapped) throw new AppError("This payment just changed. Reload the page.", 409, "ORDER_CHANGED");
    await audit(email, "payment_order.gateway_restarted", "payment_order", order.orderCode, null, { state: "processing" });
  }
  return { state: "processing", bkashURL: created.bkashURL };
};

// ---------------------------------------------------------------------------------------------------------------------
// Callback (public) and the participant's "check again"
// ---------------------------------------------------------------------------------------------------------------------

const WORDS = {
  failure: ["failure", "fail", "failed"],
  cancel: ["cancel", "cancelled", "canceled"],
};

/**
 * GET /api/payments/bkash/callback?paymentID=..&status=..  (called by the browser coming back from bKash).
 * Returns the order code to show on the result page, or null when the payment id is unknown.
 */
export const handleCallback = async (paymentID: string, statusWord: string): Promise<string | null> => {
  const order = await PaymentOrder.findOne({ "gateway.paymentId": paymentID });
  if (!order) return null;
  if (order.state !== "processing") return order.orderCode; // already settled (a repeated callback) or closed: nothing to do
  const word = statusWord.trim().toLowerCase();
  if (word === "success") {
    await settle(order, { fromCallback: true });
  } else {
    // failure, cancel or anything unknown. Look once at bKash first: if the money did arrive it is paid after all.
    const result = await settle(order, { fromCallback: false }).catch(() => "other" as SettleResult);
    if (result !== "paid" && result !== "failed") {
      const to = WORDS.cancel.includes(word) ? "cancelled" : "failed";
      await closeAs(order, to, WORDS.cancel.includes(word) || WORDS.failure.includes(word) ? word : "unknown_status");
    }
  }
  return order.orderCode;
};

/** POST /api/payments/orders/:code/check: the person asks us to look at bKash again (browser closed, slow callback). */
export const checkMyOrder = async (email: string, orderCode: string) => {
  const order = await PaymentOrder.findOne({ orderCode, email, method: "gateway" });
  if (!order) throw new AppError("Order not found", 404, "NOT_FOUND");
  const result = order.state === "processing" ? await settle(order, { fromCallback: false }) : "other";
  const now = await PaymentOrder.findOne({ orderCode }, { state: 1, _id: 0 }).lean();
  return { state: now?.state ?? order.state, checked: result };
};

// ---------------------------------------------------------------------------------------------------------------------
// Sweeper
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Settles (or, past their time, expires) gateway orders that are still "processing".
 * - sweep (cron): every order that has been processing for SWEEP_AFTER_MS.
 * - onlyPastExpiry: called from expireOrders, so an order is never expired without asking bKash first.
 * An order that bKash cannot be asked about stays "processing" (we never expire what we could not verify).
 */
export const resolveStuckGatewayOrders = async (opts: { email?: string; onlyPastExpiry?: boolean; limit?: number; deadline?: number } = {}) => {
  const now = Date.now();
  const where: Record<string, unknown> = { method: "gateway", state: "processing", "gateway.paymentId": { $exists: true }, ...(opts.email ? { email: opts.email } : {}) };
  if (opts.onlyPastExpiry) where.expiresAt = { $lte: new Date(now) };
  else where.updatedAt = { $lte: new Date(now - SWEEP_AFTER_MS) };
  if (!gatewayStatus().usable) return { checked: 0, paid: 0, expired: 0 };
  const orders = await PaymentOrder.find(where).sort({ updatedAt: 1 }).limit(opts.limit ?? 20);
  let paid = 0, expired = 0, checked = 0;
  for (const o of orders) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    checked++;
    let r: SettleResult;
    try { r = await settle(o, { fromCallback: false }); } catch (error) { console.error("Gateway sweep failed for", o.orderCode, (error as Error).message); continue; }
    if (r === "paid") paid++;
    else if (r === "pending" && o.expiresAt && o.expiresAt.getTime() <= now && (await closeAs(o, "expired", "expired_unpaid"))) expired++;
  }
  return { checked, paid, expired };
};
