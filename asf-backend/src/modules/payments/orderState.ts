import type { OrderState } from "../../models/paymentOrder.model.js";

/** Plan v5 U5.1. Pure, no database. */
const NEXT: Record<OrderState, OrderState[]> = {
  created: ["submitted", "processing", "expired", "cancelled"],
  submitted: ["paid", "rejected"],
  processing: ["paid", "failed", "cancelled", "expired"],
  paid: ["refunded"],
  rejected: ["submitted"],
  failed: [],
  cancelled: [],
  expired: [],
  refunded: [],
};
export const canMove = (from: OrderState, to: OrderState) => NEXT[from].includes(to);
export const isOpen = (s: OrderState) => ["created", "submitted", "processing", "rejected"].includes(s);
