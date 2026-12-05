
import { Types } from "mongoose";
import Payment from "../../models/payment.model.js";
import Registration from "../../models/registration.model.js";
import AppError from "../../utils/appError.js";
import type {
  CreatePaymentInput,
  PaymentIdentity,
  UpdatePaymentStatusInput,
} from "./payments.interface.js";

const paymentStatuses = [
  "pending",
  "processing",
  "completed",
  "failed",
  "cancelled",
  "refunded",
];

const toText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const createPaymentIntoDB = async (
  paymentData: CreatePaymentInput,
  identity: PaymentIdentity
) => {
  const registrationId = toText(paymentData?.registrationId);
  const paymentMethod = toText(paymentData?.paymentMethod);
  const transactionId = toText(paymentData?.transactionId);
  const email = toText(identity?.email).toLowerCase();

  const required = {
    registrationId,
    paymentMethod,
    transactionId,
    email,
  };

  for (const [field, value] of Object.entries(required)) {
    if (!value) {
      throw new AppError(`${field} is required`, 400);
    }
  }

  if (!Types.ObjectId.isValid(registrationId)) {
    throw new AppError("Invalid registration ID", 400);
  }

  const amount = Number(paymentData?.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Amount must be greater than 0", 400);
  }

  let paidAt: Date | undefined;

  if (paymentData?.paidAt) {
    paidAt = new Date(paymentData.paidAt);

    if (Number.isNaN(paidAt.getTime())) {
      throw new AppError("Invalid payment date", 400);
    }

    if (paidAt.getTime() > Date.now()) {
      throw new AppError("Payment date cannot be in the future", 400);
    }
  }

  const registration = await Registration.findById(registrationId);

  if (!registration || registration.email !== email) {
    throw new AppError("Registration not found", 404);
  }

  if (registration.paymentStatus === "paid") {
    throw new AppError("This registration has already been paid", 409);
  }

  const existingPayment = await Payment.findOne({
    transactionId,
  });

  if (existingPayment) {
    throw new AppError("This transaction ID has already been used", 409);
  }

  try {
    const payment = await Payment.create({
      registrationId: registration._id,
      email,
      amount,
      currency: "BDT",
      paymentMethod,
      transactionId,
      ...(paidAt ? { paidAt } : {}),
    });

    return payment;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("This transaction ID has already been used", 409);
    }

    throw error;
  }
};

const getMyPaymentsFromDB = async (identity: PaymentIdentity) => {
  const email = toText(identity?.email).toLowerCase();

  if (!email) {
    throw new AppError("User identity not found", 401);
  }

  const payments = await Payment.find({ email })
    .populate("registrationId", "name subSegment registrationType")
    .sort({ createdAt: -1 });

  return payments;
};

const getAllPaymentsFromDB = async () => {
  const payments = await Payment.find()
    .populate("registrationId", "name subSegment registrationType")
    .sort({ createdAt: -1 });

  return payments;
};

const getPaymentFromDB = async (paymentId: string) => {
  if (!Types.ObjectId.isValid(paymentId)) {
    throw new AppError("Invalid payment ID", 400);
  }

  const payment = await Payment.findById(paymentId).populate(
    "registrationId",
    "name email subSegment registrationType"
  );

  if (!payment) {
    throw new AppError("Payment not found", 404);
  }

  return payment;
};

const updatePaymentStatusIntoDB = async (
  paymentId: string,
  paymentData: UpdatePaymentStatusInput
) => {
  if (!Types.ObjectId.isValid(paymentId)) {
    throw new AppError("Invalid payment ID", 400);
  }

  const paymentStatus = toText(paymentData?.paymentStatus);

  if (!paymentStatuses.includes(paymentStatus)) {
    throw new AppError("Invalid payment status", 400);
  }

  const payment = await Payment.findById(paymentId);

  if (!payment) {
    throw new AppError("Payment not found", 404);
  }

  if (payment.paymentStatus === "completed") {
    throw new AppError("A completed payment cannot be updated", 409);
  }

  payment.paymentStatus  = paymentStatus as 'pending' | 'completed' | 'failed' | 'cancelled' | 'refunded';
  const updatedPayment = await payment.save();

  // Keep the registration payment status synchronized after confirmation.
  if (paymentStatus === "completed") {
    await Registration.findByIdAndUpdate(payment.registrationId, {
      paymentStatus: "paid",
    });
  }

  return updatedPayment;
};

const paymentsService = {
  createPaymentIntoDB,
  getMyPaymentsFromDB,
  getAllPaymentsFromDB,
  getPaymentFromDB,
  updatePaymentStatusIntoDB,
};

export default paymentsService;
