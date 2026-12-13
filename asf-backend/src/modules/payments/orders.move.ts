import PaymentOrder, { type OrderState } from "../../models/paymentOrder.model.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { canMove, isOpen } from "./orderState.js";

/**
 * The only way an order changes state. Atomic on the old state, audited.
 * (Moved out of orders.service.ts in Step 14D so the gateway code can use it without an import cycle;
 * orders.service.ts re-exports it, so every old import keeps working.)
 */
export const moveOrder = async (id: unknown, from: OrderState, to: OrderState, actor: string, set: Record<string, unknown> = {}, match: Record<string, unknown> = {}) => {
  if (!canMove(from, to)) throw new AppError(`An order cannot go from ${from} to ${to}`, 409, "BAD_ORDER_STATE");
  const order = await PaymentOrder.findOneAndUpdate(
    { ...match, _id: id, state: from },
    { $set: { ...set, state: to }, ...(isOpen(to) ? {} : { $unset: { openKey: 1 } }) },
    { returnDocument: "after" }
  );
  if (order) await audit(actor, `payment_order.${to}`, "payment_order", order.orderCode, { state: from }, { state: to });
  return order;
};
