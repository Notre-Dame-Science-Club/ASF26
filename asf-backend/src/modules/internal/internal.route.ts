import { Router } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { expireOrders } from "../payments/orders.service.js";
import { resolveStuckGatewayOrders } from "../payments/bkash/gateway.service.js";
import { processQueue } from "../../mail/queue.js";
import { sendError } from "../../utils/sendError.js";

const hash = (s: string) => createHash("sha256").update(s).digest();
const router = Router();

const authorised = (header: string | undefined) => {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && timingSafeEqual(hash(header ?? ""), hash(`Bearer ${secret}`));
};

router.post("/email-sweep", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(req.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  if (!z.strictObject({}).safeParse(req.body ?? {}).success) {
    res.status(400).json({ success: false, message: "Body must be empty", code: "VALIDATION_FAILED" });
    return;
  }
  try {
    // Gateway orders first (bounded to about 4 seconds so the mail queue still gets its turn), then expiry, then mail.
    const gateway = await resolveStuckGatewayOrders({ limit: 10, deadline: Date.now() + 4000 });
    const expiredOrders = await expireOrders();
    res.json({ success: true, data: { ...(await processQueue(50)), expiredOrders, gateway } });
  } catch (error) {
    sendError(res, error, "Email sweep failed");
  }
});

// Plan v5: POST /api/internal/payments/sweep. The email sweep above already does the same work, so one scheduled job is enough.
router.post("/payments/sweep", async (req, res) => {
  if (!authorised(req.get("authorization"))) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  try {
    const gateway = await resolveStuckGatewayOrders({ limit: 20, deadline: Date.now() + 7000 });
    res.json({ success: true, data: { gateway, expiredOrders: await expireOrders() } });
  } catch (error) {
    sendError(res, error, "Payment sweep failed");
  }
});

export default router;
