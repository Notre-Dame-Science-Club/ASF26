
import { Router } from "express";
import { z } from "zod";
import { limitPerAccount, limitPerIp } from "../../utils/rateLimit.js";
import { normalizeBdPhone } from "../../utils/validators.js";
import { validate } from "../../middlewares/validate.js";
import { createOrder, myOrders, submitManual } from "./orders.service.js";
import { checkMyOrder, handleCallback, resultUrl, startGatewayPayment } from "./bkash/gateway.service.js";
import { mockCheckoutPage, mockCheckoutGo } from "./bkash/mockPage.js";
import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";

const orderBody = z
  .strictObject({
    kind: z.enum(["full_pass", "event_fee"]),
    method: z.enum(["manual", "gateway"]),
    registrationId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  })
  .refine((b) => (b.kind === "event_fee") === Boolean(b.registrationId), { message: "registrationId is needed for event_fee only", path: ["registrationId"] });

export const manualBody = z.strictObject({
  senderNumber: z.string().max(20).transform((v, ctx) => {
    const phone = normalizeBdPhone(v);
    if (!phone) ctx.addIssue({ code: "custom", message: "Enter a Bangladesh mobile number" });
    return phone ?? "";
  }),
  trxId: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8,12}$/, "TrxID is 8 to 12 letters and digits"),
  sentAt: z.iso.datetime({ offset: true }),
});

const PaymentsRouter = Router();

// Step 14D. PUBLIC on purpose: the browser coming back from bKash has no sign-in token. It can never mark an order
// paid by itself: gateway.service.ts asks bKash (Execute + Query) and checks amount and invoice number.
PaymentsRouter.get("/bkash/callback", limitPerIp("bkcb", 60, 10), async (req, res) => {
  const one = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : "");
  const paymentID = one(req.query.paymentID);
  const status = one(req.query.status);
  let code: string | null = null;
  if (/^[A-Za-z0-9_-]{6,80}$/.test(paymentID) && status) {
    try { code = await handleCallback(paymentID, status); } catch (error) { console.error("bKash callback failed:", (error as Error).message); }
  }
  res.set("Cache-Control", "no-store").redirect(302, resultUrl(code ?? undefined));
});
// Mock bKash page, only answers when BKASH_ENV=mock (never on the production deployment).
PaymentsRouter.get("/bkash/mock/:paymentID", limitPerIp("bkmock", 120, 10), mockCheckoutPage);
PaymentsRouter.get("/bkash/mock/:paymentID/go", limitPerIp("bkmock", 120, 10), mockCheckoutGo);

PaymentsRouter.use(verifyToken);

// Step 14B-a. (Step 15: the old /api/payments list, /me, /:id and status routes were removed.)
PaymentsRouter.post("/orders", limitPerAccount("order", 30, 60), limitPerIp("order", 120, 60), validate(orderBody), async (req, res) => {
  res.json({ success: true, data: await createOrder(res.locals.email as string, req.body) });
});
PaymentsRouter.post("/orders/:code/manual", limitPerAccount("trx", 10, 60), limitPerIp("trx", 60, 60), validate(manualBody), async (req, res) => {
  res.json({ success: true, data: await submitManual(res.locals.email as string, String(req.params.code), req.body) });
});
PaymentsRouter.post("/bkash/create", limitPerAccount("bkcreate", 20, 60), limitPerIp("bkcreate", 120, 60), validate(z.strictObject({ orderCode: z.string().regex(/^ASF-PAY-\d{6,}$/) })), async (req, res) => {
  res.json({ success: true, data: await startGatewayPayment(res.locals.email as string, req.body.orderCode) });
});
PaymentsRouter.post("/orders/:code/check", limitPerAccount("bkcheck", 30, 60), async (req, res) => {
  const email = res.locals.email as string;
  const code = String(req.params.code);
  res.json({ success: true, data: await checkMyOrder(email, code) });
});
PaymentsRouter.get("/orders/mine", limitPerAccount("order-read", 120, 10), async (_req, res) => {
  res.json({ success: true, data: await myOrders(res.locals.email as string) });
});
export default PaymentsRouter;
