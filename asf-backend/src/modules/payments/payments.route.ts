
import { Router } from "express";
import { z } from "zod";
import { limitPerAccount, limitPerIp } from "../../utils/rateLimit.js";
import { normalizeBdPhone } from "../../utils/validators.js";
import { validate } from "../../middlewares/validate.js";
import { createOrder, myOrders, submitManual } from "./orders.service.js";
import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";
import PaymentsController from "./payments.controller.js";

const orderBody = z
  .strictObject({
    kind: z.enum(["full_pass", "event_fee"]),
    method: z.enum(["manual", "gateway"]),
    registrationId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  })
  .refine((b) => (b.kind === "event_fee") === Boolean(b.registrationId), { message: "registrationId is needed for event_fee only", path: ["registrationId"] });

const manualBody = z.strictObject({
  senderNumber: z.string().max(20).transform((v, ctx) => {
    const phone = normalizeBdPhone(v);
    if (!phone) ctx.addIssue({ code: "custom", message: "Enter a Bangladesh mobile number" });
    return phone ?? "";
  }),
  trxId: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8,12}$/, "TrxID is 8 to 12 letters and digits"),
  sentAt: z.iso.datetime({ offset: true }),
});

const PaymentsRouter = Router();

PaymentsRouter.use(verifyToken);

// Step 14B-a. These must stay above "/:paymentId".
PaymentsRouter.post("/orders", limitPerAccount("order", 30, 60), limitPerIp("order", 120, 60), validate(orderBody), async (req, res) => {
  res.json({ success: true, data: await createOrder(res.locals.email as string, req.body) });
});
PaymentsRouter.post("/orders/:code/manual", limitPerAccount("trx", 10, 60), limitPerIp("trx", 60, 60), validate(manualBody), async (req, res) => {
  res.json({ success: true, data: await submitManual(res.locals.email as string, String(req.params.code), req.body) });
});
PaymentsRouter.get("/orders/mine", async (_req, res) => {
  res.json({ success: true, data: await myOrders(res.locals.email as string) });
});
PaymentsRouter.get("/me", PaymentsController.getMyPayments);

PaymentsRouter.get("/", verifyAdmin, PaymentsController.getAllPayments);
PaymentsRouter.get("/:paymentId", verifyAdmin, PaymentsController.getPayment);

PaymentsRouter.patch(
  "/:paymentId/status",
  verifyAdmin,
  PaymentsController.updatePaymentStatus
);

export default PaymentsRouter;
