import { Router } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { expireOrders } from "../payments/orders.service.js";
import { processQueue } from "../../mail/queue.js";
import { sendError } from "../../utils/sendError.js";

const hash = (s: string) => createHash("sha256").update(s).digest();
const router = Router();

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
    const expiredOrders = await expireOrders();
    res.json({ success: true, data: { ...(await processQueue(50)), expiredOrders } });
  } catch (error) {
    sendError(res, error, "Email sweep failed");
  }
});

export default router;
