import type { Router } from "express";
import { z } from "zod";
import PaymentOrder, { ORDER_STATES, type OrderState } from "../../models/paymentOrder.model.js";
import Registration from "../../models/registration.model.js";
import User from "../../models/user.model.js";
import AppError from "../../utils/appError.js";
import { requireRole } from "../../middlewares/verifyAdmin.js";
import { validate } from "../../middlewares/validate.js";
import { recomputePassesSafe } from "../passes/passes.service.js";
import { afterPaid, notifyOrder } from "./orders.effects.js";
import AuditLog from "../../models/auditLog.model.js";
import { audit } from "../../utils/audit.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { readPaymentSettings } from "../passes/passes.service.js";
import { gatewayStatus, testConnection } from "./bkash/client.js";
import { moveOrder } from "./orders.service.js";
import { matchOrders, parseStatement } from "./statement.js";

const query = z.strictObject({
  state: z.enum(ORDER_STATES).optional(),
  kind: z.enum(["full_pass", "event_fee"]).optional(),
  q: z.string().trim().max(120).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
const reasonBody = z.strictObject({ reason: z.string().trim().min(3).max(300) });
const verifyBody = z.strictObject({
  checked: z.literal(true, { message: "Tick that you checked the payment in bKash" }),
  items: z.array(z.strictObject({ orderCode: z.string().max(30), trxId: z.string().max(12) })).min(1).max(100),
});

const list = async (f: z.infer<typeof query>) => {
  const where: Record<string, unknown> = {};
  if (f.state) where.state = f.state;
  if (f.kind) where.kind = f.kind;
  if (f.from || f.to)
    where.createdAt = { ...(f.from ? { $gte: new Date(`${f.from}T00:00:00+06:00`) } : {}), ...(f.to ? { $lte: new Date(`${f.to}T23:59:59+06:00`) } : {}) };
  if (f.q) {
    const rx = new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const named = await User.find({ name: rx }, { email: 1 }).limit(200).lean();
    where.$or = [{ email: rx }, { orderCode: rx }, { "manual.trxId": rx }, { "manual.senderNumber": rx }, { email: { $in: named.map((u) => u.email) } }];
  }
  const [orders, total] = await Promise.all([
    PaymentOrder.find(where, { "gateway.raw": 0, openKey: 0 }).sort({ createdAt: f.state === "submitted" ? 1 : -1 }).limit(1000).lean(),
    PaymentOrder.countDocuments(where),
  ]);
  const [users, shared] = await Promise.all([
    User.find({ email: { $in: orders.map((o) => o.email) } }, { email: 1, name: 1 }).lean(),
    PaymentOrder.aggregate<{ _id: string }>([
      { $match: { "manual.senderNumber": { $in: orders.map((o) => o.manual?.senderNumber).filter(Boolean) } } },
      { $group: { _id: "$manual.senderNumber", people: { $addToSet: "$email" } } },
      { $match: { "people.1": { $exists: true } } },
    ]),
  ]);
  const names = new Map(users.map((u) => [u.email, u.name]));
  const dup = new Set(shared.map((s) => s._id));
  return { total, rows: orders.map((o) => ({ ...o, name: names.get(o.email) ?? "", duplicateSender: dup.has(o.manual?.senderNumber ?? "") })) };
};

/** The only places money states change by hand. Pass and registration follow the order. */
export const act = async (orderCode: string, to: OrderState, actor: string, set: Record<string, unknown>, match: Record<string, unknown> = {}, immediate = true) => {
  const order = await PaymentOrder.findOne({ orderCode });
  if (!order) throw new AppError("Order not found", 404, "NOT_FOUND");
  const moved = await moveOrder(order._id, order.state as OrderState, to, actor, set, match);
  if (!moved) throw new AppError("The order changed. Reload and check it again.", 409, "ORDER_CHANGED");
  if (to === "paid") {
    await afterPaid(moved, immediate); // pass, rank, registration, "verified" email (same code the gateway uses)
    return;
  }
  if (moved.kind === "event_fee") await Registration.updateOne({ _id: moved.registrationId }, { $set: { paymentStatus: to === "rejected" ? "rejected" : "pending" } });
  else await recomputePassesSafe([moved.email]);
  if (to === "rejected") await notifyOrder(moved, "rejected", immediate);
};

/** Last "Test connection" result, read from the audit log (no secret is involved, and it survives serverless restarts). */
const lastGatewayTest = async () => {
  const row = await AuditLog.findOne({ entityType: "payment_gateway", action: { $in: ["payment_gateway.test_ok", "payment_gateway.test_failed"] } }).sort({ at: -1 }).lean();
  return row ? { at: row.at, ok: row.action.endsWith("_ok"), by: row.actorEmail } : null;
};

export const mountOrderAdmin = (router: Router) => {
  // Step 14D-c: read-only status line for the Payment system tab. Never returns a credential, only yes/no.
  router.get("/payments/gateway-status", async (_req, res) => {
    const pay = readPaymentSettings(await getSettingsDoc());
    res.json({ success: true, data: { ...gatewayStatus(), mode: pay.activeMode, enabled: pay.gateway.enabled, lastTest: await lastGatewayTest() } });
  });
  // Asks bKash for a token and nothing else (no payment is created).
  router.post("/payments/test-gateway", requireRole(), limitPerAccount("gwtest", 10, 60), async (_req, res) => {
    const by = res.locals.email as string;
    const result = await testConnection();
    await audit(by, result.ok ? "payment_gateway.test_ok" : "payment_gateway.test_failed", "payment_gateway", "bkash", null, { env: gatewayStatus().env, ok: result.ok });
    res.json({ success: true, data: result });
  });
  router.get("/payment-orders", async (req, res) => {
    const f = query.safeParse(req.query);
    if (!f.success) throw new AppError("Invalid filters", 400, "VALIDATION_FAILED");
    res.json({ success: true, data: await list(f.data) });
  });
  router.post("/payment-orders/verify", requireRole("editor"), validate(verifyBody), async (req, res) => {
    const actor = res.locals.email as string;
    let verified = 0;
    const failed: string[] = [];
    const { items } = req.body as z.infer<typeof verifyBody>;
    for (const { orderCode, trxId } of items) {
      try {
        await act(orderCode, "paid", actor, { paidAt: new Date(), verifiedAt: new Date(), verifiedBy: actor }, { "manual.trxId": trxId }, items.length === 1); // bulk: the sweeper sends
        verified++;
      } catch (error) {
        failed.push(`${orderCode}: ${(error as Error).message}`);
      }
    }
    res.json({ success: true, data: { verified, failed } });
  });
  router.post("/payment-orders/:code/reject", requireRole("editor"), validate(reasonBody), async (req, res) => {
    await act(String(req.params.code), "rejected", res.locals.email as string, { "manual.rejectReason": req.body.reason });
    res.json({ success: true });
  });
  router.post("/payment-orders/:code/refund", requireRole(), validate(reasonBody), async (req, res) => {
    const by = res.locals.email as string;
    await act(String(req.params.code), "refunded", by, { refund: { by, at: new Date(), reason: req.body.reason } });
    res.json({ success: true });
  });
  // Preview only. Applying is the verify call above, with the same tick.
  router.post("/payment-orders/statement", requireRole("editor"), validate(z.strictObject({ text: z.string().min(1).max(90_000) })), async (req, res) => {
    const lines = parseStatement(req.body.text);
    if (!lines) throw new AppError("Columns not recognised. The first row needs a TrxID and an Amount column.", 400, "BAD_STATEMENT");
    const waiting = await PaymentOrder.find({ state: "submitted" }).lean();
    const data = matchOrders(lines, waiting.map((o) => ({
      orderCode: o.orderCode, amount: o.amount, trxId: o.manual?.trxId ?? "", sender: o.manual?.senderNumber ?? "", sentAt: o.manual?.sentAt ?? new Date(0),
    })));
    res.json({ success: true, data });
  });
};
