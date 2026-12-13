import { Router, type Request, type Response } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { limitPerAccount, limitPerIp } from "../../utils/rateLimit.js";
import { getMyReceipt, verifyCode } from "./receipts.service.js";

/** Step 14C. /api/me/registration-confirmation.pdf (signed in) and /api/verify/:code (public). */
export const meReceiptRouter = Router();
meReceiptRouter.get("/registration-confirmation.pdf", verifyToken, limitPerAccount("receipt", 20, 60), async (_req: Request, res: Response) => {
  const { bytes, fileName } = await getMyReceipt(res.locals.email as string);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(Buffer.from(bytes));
});

export const verifyRouter = Router();
verifyRouter.get("/:code", limitPerIp("verify", 60, 10), async (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ success: true, data: await verifyCode(String(req.params.code)) });
});
