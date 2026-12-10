import type { Request, Response } from "express";
import { z } from "zod";
import AppError from "../../utils/appError.js";
import * as svc from "../segments/content.service.js";

const actor = (res: Response): svc.Actor => ({ email: res.locals.email as string, role: String(res.locals.adminRole) });
const idParam = (req: Request): string => {
  const id = req.params.id;
  if (typeof id !== "string") throw new AppError("Invalid id", 400, "VALIDATION_FAILED");
  return id;
};
const ok = (res: Response, data: unknown, message?: string, status = 200): void => {
  res.status(status).json({ success: true, ...(message ? { message } : {}), data });
};

// ---- segments
export const listSegments = async (_req: Request, res: Response): Promise<void> => ok(res, await svc.listSegmentsAdmin());
export const createSegment = async (req: Request, res: Response): Promise<void> => ok(res, await svc.createSegmentAdmin(req.body, actor(res)), "Segment created", 201);
export const updateSegment = async (req: Request, res: Response): Promise<void> => ok(res, await svc.updateSegmentAdmin(idParam(req), req.body, actor(res)), "Saved");
export const reorderSegments = async (req: Request, res: Response): Promise<void> => ok(res, await svc.reorderSegments((req.body as { ids?: unknown }).ids, actor(res)), "Order saved");
export const deleteSegment = async (req: Request, res: Response): Promise<void> => ok(res, await svc.deleteSegmentAdmin(idParam(req), actor(res)), "Segment deleted");

// ---- events
const listQuery = z.object({
  segmentId: z.string().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  state: z.enum(["active", "visible", "hidden", "deleted", "all"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
export const listEvents = async (req: Request, res: Response): Promise<void> => ok(res, await svc.listEventsAdmin(listQuery.parse(req.query)));
export const getEvent = async (req: Request, res: Response): Promise<void> => ok(res, await svc.getEventAdmin(idParam(req)));
export const createEvent = async (req: Request, res: Response): Promise<void> => ok(res, await svc.createEventAdmin(req.body, actor(res)), "Event created", 201);
export const updateEvent = async (req: Request, res: Response): Promise<void> => ok(res, await svc.updateEventAdmin(idParam(req), req.body, actor(res)), "Saved");
export const duplicateEvent = async (req: Request, res: Response): Promise<void> => ok(res, await svc.duplicateEventAdmin(idParam(req), actor(res)), "Copy created (hidden)", 201);
export const removeEvent = async (req: Request, res: Response): Promise<void> => {
  const mode = (req.body as { mode?: unknown })?.mode === "delete" ? "delete" : "soft";
  const out = await svc.removeEventAdmin(idParam(req), mode, actor(res));
  ok(res, out, out.mode === "deleted" ? "Event deleted" : `Event hidden everywhere (${out.registrations} registration(s) kept)`);
};
export const restoreEvent = async (req: Request, res: Response): Promise<void> => ok(res, await svc.restoreEventAdmin(idParam(req), actor(res)), "Event restored");
export const reorderEvents = async (req: Request, res: Response): Promise<void> => {
  const b = req.body as { segmentId?: unknown; ids?: unknown };
  ok(res, await svc.reorderEventsAdmin(b.segmentId, b.ids, actor(res)), "Order saved");
};
