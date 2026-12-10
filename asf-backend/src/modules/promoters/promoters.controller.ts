import type { Request, Response } from "express";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import * as svc from "./promoters.service.js";
import { promoterQuerySchema } from "./promoters.validation.js";

const actor = (res: Response): svc.Actor => ({ email: res.locals.email as string, uid: res.locals.uid as string });
const idParam = (req: Request, name: string): string => {
  const v = req.params[name];
  if (typeof v !== "string" || !/^[a-f0-9]{24}$/i.test(v)) throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  return v;
};
const filterOf = (q: ReturnType<typeof promoterQuerySchema.parse>): svc.PromoterFilter => ({
  kind: q.kind, division: q.division, q: q.q, minCredits: q.minCredits, certificate: q.certificate, sort: q.sort,
});
const sendPdf = (res: Response, bytes: Uint8Array, fileName: string) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(Buffer.from(bytes));
};

// ---- promoter (signed in)
export const me = async (_req: Request, res: Response) => {
  res.json({ success: true, data: await svc.getMyPromoter(res.locals.uid as string) });
};
export const myCredits = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.getMyCredits(res.locals.uid as string, req.query.portal, req.query.page) });
};
export const myCertificate = async (req: Request, res: Response) => {
  const { bytes, fileName } = await svc.getMyCertificate(res.locals.uid as string, req.query.portal);
  sendPdf(res, bytes, fileName);
};

// ---- admin
export const adminList = async (req: Request, res: Response) => {
  const q = promoterQuerySchema.parse(req.query);
  res.json({ success: true, data: await svc.listPromoters(filterOf(q), q.page, q.limit) });
};
export const adminExport = async (req: Request, res: Response) => {
  const { csv, count } = await svc.promotersCsv(filterOf(promoterQuerySchema.parse(req.query)));
  await audit(actor(res).email, "promoter.export", "promoter", "all", null, { count });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="promoters-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(csv);
};
export const adminCredits = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.adminCreditsFor(idParam(req, "applicationId")) });
};
export const adminRecognition = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.setRecognition(idParam(req, "applicationId"), req.body, actor(res)) });
};
export const adminBulkRecognition = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.bulkRecognition(req.body, actor(res)) });
};
export const adminVoid = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.voidCredit(idParam(req, "id"), req.body.reason, actor(res)) });
};
export const adminRestore = async (req: Request, res: Response) => {
  res.json({ success: true, data: await svc.restoreCredit(idParam(req, "id"), actor(res)) });
};
export const adminCertificatePreview = async (req: Request, res: Response) => {
  sendPdf(res, await svc.previewCertificate(req.query.name), "certificate-preview.pdf");
};
