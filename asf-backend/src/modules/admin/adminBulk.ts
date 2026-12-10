import type { Request, Response } from "express";
import { z } from "zod";
import { sendError } from "../../utils/sendError.js";
import * as bulk from "../bulk/bulk.service.js";

// Step 13, admin side: review club batches. Read: any admin. Approve, reject, errors CSV: editor and super.

export const rejectSchema = z.strictObject({ reason: z.string().trim().min(3, "Give a reason").max(300) });

export const list = async (req: Request, res: Response) => {
  try {
    const data = await bulk.adminList({
      status: String(req.query.status ?? ""),
      q: String(req.query.q ?? "").slice(0, 80),
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 25,
    });
    res.json({ success: true, data });
  } catch (error) { sendError(res, error, "Could not load batches"); }
};

export const detail = async (req: Request, res: Response) => {
  try { res.json({ success: true, data: await bulk.adminGet(String(req.params.id)) }); }
  catch (error) { sendError(res, error, "Could not load the batch"); }
};

export const approve = async (req: Request, res: Response) => {
  try { res.json({ success: true, data: await bulk.adminApproveStep(res.locals.email, String(req.params.id)) }); }
  catch (error) { sendError(res, error, "Could not approve the batch"); }
};

export const reject = async (req: Request, res: Response) => {
  try { res.json({ success: true, data: await bulk.adminReject(res.locals.email, String(req.params.id), req.body.reason) }); }
  catch (error) { sendError(res, error, "Could not reject the batch"); }
};

export const errorsCsv = async (req: Request, res: Response) => {
  try {
    const { filename, csv } = await bulk.adminErrorsCsv(String(req.params.id));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(`\uFEFF${csv}`);
  } catch (error) { sendError(res, error, "Could not export errors"); }
};
