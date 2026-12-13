// Step 14A: HTTP layer for passes. Participant: GET /api/me/pass. Admin: /api/admin/passes*.
import type { Request, Response } from "express";
import { z } from "zod";
import AppError from "../../utils/appError.js";
import { decorateHolders, offerLineFor } from "../offers/offers.qualify.js";
import { getMyPass, grantPass, listHolders, passStats, revokePass } from "./passes.service.js";

export const grantSchema = z.strictObject({
  email: z.email().max(120).transform((e) => e.trim().toLowerCase()),
  reason: z.string().trim().min(3, "Write a reason of at least 3 characters").max(300),
});

const listQuery = z.strictObject({
  type: z.enum(["full", "limited"]).optional(),
  source: z.enum(["payment", "event", "admin"]).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const myPass = async (req: Request, res: Response): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const email = res.locals.email as string;
  res.json({ success: true, data: { ...(await getMyPass(email)), offer: (await offerLineFor(email)) || null } });
};

export const list = async (req: Request, res: Response): Promise<void> => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) throw new AppError("Invalid filters", 400, "VALIDATION_FAILED");
  const data = await listHolders(parsed.data);
  res.json({ success: true, data: { ...data, items: await decorateHolders(data.items) } });
};

export const stats = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await passStats() });
};

export const grant = async (req: Request, res: Response): Promise<void> => {
  const body = req.body as z.infer<typeof grantSchema>;
  res.json({ success: true, message: "Full Pass granted", data: await grantPass(body.email, body.reason, res.locals.email as string) });
};

export const revoke = async (req: Request, res: Response): Promise<void> => {
  const body = req.body as z.infer<typeof grantSchema>;
  const data = await revokePass(body.email, body.reason, res.locals.email as string);
  res.json({
    success: true,
    message: data.stillFull ? "Admin grant removed. The person keeps the Full Pass through another reason." : "Admin grant removed. The person is Limited now.",
    data,
  });
};
