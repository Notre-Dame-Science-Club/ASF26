
import { Router } from "express";
import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";
import PaymentsController from "./payments.controller.js";

const PaymentsRouter = Router();

PaymentsRouter.use(verifyToken);

// PaymentsRouter.post("/", PaymentsController.createPayment);
PaymentsRouter.get("/me", PaymentsController.getMyPayments);

PaymentsRouter.get("/", verifyAdmin, PaymentsController.getAllPayments);
PaymentsRouter.get("/:paymentId", verifyAdmin, PaymentsController.getPayment);

PaymentsRouter.patch(
  "/:paymentId/status",
  verifyAdmin,
  PaymentsController.updatePaymentStatus
);

export default PaymentsRouter;
