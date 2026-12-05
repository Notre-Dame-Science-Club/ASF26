
export type PaymentStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "refunded";

export interface CreatePaymentInput {
  registrationId: string;
  amount: number;
  paymentMethod: string;
  transactionId: string;
  paidAt?: string;
}

export interface UpdatePaymentStatusInput {
  paymentStatus: PaymentStatus;
}

export interface PaymentIdentity {
  email: string;
}
