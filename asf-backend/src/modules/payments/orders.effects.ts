import User from "../../models/user.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import { bump } from "../../models/counter.model.js";
import { enqueueEmail } from "../../mail/queue.js";
import { recomputePassesSafe } from "../passes/passes.service.js";
import { telegramDeps } from "../telegram/telegram.deps.js";

type Order = { orderCode: string; email: string; kind: string; amount: number; registrationId?: unknown; manual?: { trxId?: string | null; rejectReason?: string | null } | null };

/** Never throws: the money state has already changed. */
export const notifyOrder = async (order: Order, event: "received" | "verified" | "rejected", immediate = true) => {
  try {
    let item = "Full Pass";
    if (order.kind === "event_fee") {
      const reg = await Registration.findById(order.registrationId).lean();
      item = (await SubSegment.findById(reg?.subSegment, { name: 1 }).lean())?.name ?? "event fee";
    }
    // Telegram confirmation for linked users (best effort).
    try {
      const payer = await User.findOne({ email: order.email }, { telegramId: 1 }).lean();
      if (payer?.telegramId) {
        const line =
          event === "verified"
            ? `✅ Payment verified: ৳${order.amount} for ${item} (${order.orderCode}).`
            : event === "received"
              ? `🧾 Payment received: ৳${order.amount} for ${item} (${order.orderCode}). Verification is pending.`
              : `⚠️ Payment could not be verified: ৳${order.amount} for ${item} (${order.orderCode}). Check your web portal.`;
        await telegramDeps.sendBotMessage(String(payer.telegramId), line);
      }
    } catch (error) {
      console.error("Payment Telegram notice failed", order.orderCode, error);
    }
    await enqueueEmail({
      templateKey: `pass_payment_${event}`,
      to: order.email,
      vars: {
        name: (await User.findOne({ email: order.email }, { name: 1 }).lean())?.name?.trim() || "participant",
        item, amount: String(order.amount),
        trxId: order.manual?.trxId?.trim() || "not provided",
        reason: order.manual?.rejectReason?.trim() || "not specified",
      },
      relatedType: "payment_order",
      relatedId: order.orderCode,
      immediate,
    });
  } catch (error) {
    console.error("Payment email could not be queued", order.orderCode, error);
  }
};

/** Full Pass payment order number (T-shirt offer). Given once, kept after a refund. */
export const assignRank = async (email: string) => {
  try {
    if (!(await User.exists({ email, "pass.rank": null }))) return;
    await User.updateOne({ email, "pass.rank": null }, { $set: { "pass.rank": await bump("fullpass_rank") } });
  } catch (error) {
    console.error("Full Pass rank could not be assigned", error);
  }
};

/** What follows an order becoming paid, whoever paid it (admin verify or the bKash gateway). Call only for the caller that really moved the order. */
export const afterPaid = async (order: Order & { registrationId?: unknown }, immediate = true) => {
  if (order.kind === "event_fee") await Registration.updateOne({ _id: order.registrationId }, { $set: { paymentStatus: "verified" } });
  else {
    await recomputePassesSafe([order.email]);
    await assignRank(order.email);
  }
  await notifyOrder(order, "verified", immediate);
};
