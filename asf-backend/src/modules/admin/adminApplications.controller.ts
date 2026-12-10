import type { Request, Response } from "express";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { filterOptionsQuerySchema, filterSchema, listQuerySchema, statsQuerySchema, type BulkInput, type ReviewInput } from "../applications/review.validation.js";
import * as svc from "../applications/review.service.js";

const actor = (res: Response): svc.Actor => ({ email: res.locals.email as string, uid: res.locals.uid as string });
const idParam = (req: Request): string => {
  const id = req.params.id;
  if (typeof id !== "string" || !svc.isObjectId(id)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  return id;
};

export const list = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await svc.listApplications(listQuerySchema.parse(req.query)) });
};

export const stats = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await svc.applicationStats(statsQuerySchema.parse(req.query).portal) });
};

// "College" and "Class" filter dropdowns (Applications.jsx) are built from this, not typed free-hand.
export const filterOptions = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await svc.listFilterOptions(filterOptionsQuerySchema.parse(req.query).portal) });
};

export const detail = async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: await svc.getApplicationDetail(idParam(req)) });
};

export const review = async (req: Request, res: Response): Promise<void> => {
  const out = await svc.submitReview(idParam(req), req.body as ReviewInput, actor(res));
  res.json({ success: true, message: out.change?.outcome === "unchanged" ? "Already in that status. Nothing sent." : "Saved", data: out });
};

export const bulk = async (req: Request, res: Response): Promise<void> => {
  const out = await svc.bulkStatus(req.body as BulkInput, actor(res));
  res.json({ success: true, data: out });
};

export const exportCsv = async (req: Request, res: Response): Promise<void> => {
  const { csv, count } = await svc.exportCsv(filterSchema.parse(req.query));
  const portal = String(req.query.portal);
  await audit(actor(res).email, "application.export", "application", portal, null, { count });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="applications-${portal}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(csv);
};
