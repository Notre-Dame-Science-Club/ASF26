// Step 14: festival schedule (public list + admin CRUD).
import type { RequestHandler } from "express";
import { Schema, model, isValidObjectId } from "mongoose";
import { z } from "zod";

export const ScheduleItem = model("ScheduleItem", new Schema({
  day: { type: Number, required: true },
  time: { type: String, required: true },
  title: { type: String, required: true },
  place: { type: String, default: "" },
  eventSlug: { type: String, default: "" },
  order: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false }), "schedule_items");

const text = (max: number) => z.string().trim().max(max);
export const itemSchema = z.strictObject({
  day: z.number().int().min(1).max(3),
  time: text(40).min(1),
  title: text(150).min(1),
  place: text(150).default(""),
  eventSlug: text(80).default(""),
  order: z.number().int().min(0).max(999).default(0),
});

const notFound = { success: false, message: "Schedule item not found" };

export const list: RequestHandler = async (_req, res, next) => {
  try {
    res.json({ success: true, data: await ScheduleItem.find().sort({ day: 1, order: 1, time: 1 }).lean() });
  } catch (e) { next(e); }
};
export const create: RequestHandler = async (req, res, next) => {
  try {
    res.status(201).json({ success: true, data: await ScheduleItem.create(req.body) });
  } catch (e) { next(e); }
};
export const update: RequestHandler = async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = isValidObjectId(id) && (await ScheduleItem.findByIdAndUpdate(id, req.body, { returnDocument: "after" }));
    if (!data) return void res.status(404).json(notFound);
    res.json({ success: true, data });
  } catch (e) { next(e); }
};
export const remove: RequestHandler = async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = isValidObjectId(id) && (await ScheduleItem.findByIdAndDelete(id));
    if (!data) return void res.status(404).json(notFound);
    res.json({ success: true });
  } catch (e) { next(e); }
};
