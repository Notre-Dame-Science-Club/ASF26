// Step 14E: HTTP layer for the T-shirt offer tools. Admin only, mounted under /api/admin/offers.
import type { Request, Response } from "express";
import { z } from "zod";
import { drawWinners, listDraws, offerSummary } from "./offers.service.js";

export const drawSchema = z.strictObject({
  pool: z.enum(["full_pass_holders", "confirmed_registration", "event"]),
  subSegmentId: z.string().trim().max(40).optional(),
  count: z.number().int().min(1).max(100000),
  confirmRedraw: z.boolean().optional(),
  afterDraw: z.number().int().min(1).optional(),
});

export const summary = async (_req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await offerSummary() });
};
export const draws = async (_req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await listDraws() });
};
export const draw = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, message: "Draw stored", data: await drawWinners(req.body as z.infer<typeof drawSchema>, res.locals.email as string) });
};
