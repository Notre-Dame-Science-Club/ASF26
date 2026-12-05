
import { Router } from "express";
import {verifyToken}from "../../middlewares/verifyToken.js";
import {verifyAdmin}from "../../middlewares/verifyAdmin.js";
import PaymentsController from "./payments.controller.js";

const PaymentsRoute = Router();

PaymentsRoute.use(verifyToken);

// PaymentsRoute.post("/", PaymentsController.createPayment);
PaymentsRoute.get("/me", PaymentsController.getMyPayments);

PaymentsRoute.get("/", verifyAdmin, PaymentsController.getAllPayments);
PaymentsRoute.get("/:paymentId", verifyAdmin, PaymentsController.getPayment);

PaymentsRoute.patch(
  "/:paymentId/status",
  verifyAdmin,
  PaymentsController.updatePaymentStatus
);

export default PaymentsRoute;
