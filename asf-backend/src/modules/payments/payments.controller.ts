
import type { Request, Response } from "express";
import { sendError } from "../../utils/sendError.js";
import paymentsService from "./payments.service.js";

const createPayment = async (req: Request, res: Response) => {
  try {
    const result = await paymentsService.createPaymentIntoDB(
      req.body,
      { email: res.locals.email }
    );

    return res.status(201).json({
      success: true,
      message: "Payment submitted successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error, "Failed to submit payment");
  }
};

const getMyPayments = async (_req: Request, res: Response) => {
  try {
    const result = await paymentsService.getMyPaymentsFromDB({
      email: res.locals.email,
    });

    return res.status(200).json({
      success: true,
      message: "Your payments retrieved successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error, "Failed to retrieve your payments");
  }
};

const getAllPayments = async (_req: Request, res: Response) => {
  try {
    const result = await paymentsService.getAllPaymentsFromDB();

    return res.status(200).json({
      success: true,
      message: "Payments retrieved successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error, "Failed to retrieve payments");
  }
};

const getPayment = async (req: Request, res: Response) => {
  try {
    const result = await paymentsService.getPaymentFromDB(
      req.params.paymentId as string
    );

    return res.status(200).json({
      success: true,
      message: "Payment retrieved successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error, "Failed to retrieve payment");
  }
};

const updatePaymentStatus = async (req: Request, res: Response) => {
  try {
    const result = await paymentsService.updatePaymentStatusIntoDB(
      req.params.paymentId as string,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Payment status updated successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error, "Failed to update payment status");
  }
};

const PaymentsController = {
  createPayment,
  getMyPayments,
  getAllPayments,
  getPayment,
  updatePaymentStatus,
};

export default PaymentsController;
