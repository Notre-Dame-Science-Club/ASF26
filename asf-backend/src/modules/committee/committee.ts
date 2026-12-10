// Step 14: committee people (public list + admin CRUD). Contact details are public only when showInContacts is on.
import type { RequestHandler } from "express";
import { Schema, model, isValidObjectId } from "mongoose";
import { z } from "zod";
import { isStorageUrl } from "../../utils/uploadRules.js";

const str = { type: String, default: "" };
const Person = model("Person", new Schema({
  name: { type: String, required: true }, post: { type: String, required: true },
  photoUrl: str, phone: str, whatsapp: str, emails: [String], facebookUrl: str, session: str, group: str,
  order: { type: Number, default: 0 }, showInContacts: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false }), "people");

const text = (max: number) => z.string().trim().max(max).default("");
const phone = z.string().trim().regex(/^(01\d{9})?$/, "Use 01XXXXXXXXX").default("");
export const personSchema = z.strictObject({
  name: z.string().trim().min(2).max(80),
  post: z.string().trim().min(2).max(100),
  photoUrl: text(500).refine((u) => !u || /^\/img\/team\/[\w-]+\.(jpg|png|webp)$/.test(u) || isStorageUrl(u, "admin_content"), "Upload the photo here"),
  phone, whatsapp: phone,
  emails: z.array(z.email()).max(3).default([]),
  facebookUrl: text(300).refine((u) => !u || /^https:\/\/((www|m|web)\.)?(facebook|fb)\.com\//.test(u), "Use a Facebook link"),
  session: text(20), group: text(60),
  order: z.number().int().min(0).max(999).default(0),
  showInContacts: z.boolean().default(false),
});

const sorted = () => Person.find().sort({ order: 1, name: 1 }).lean();
const notFound = { success: false, message: "Person not found" };

export const publicList: RequestHandler = async (_req, res, next) => {
  try {
    const data = (await sorted()).map(({ phone, whatsapp, emails, ...p }) => (p.showInContacts ? { ...p, phone, whatsapp, emails } : p));
    res.json({ success: true, data });
  } catch (e) { next(e); }
};
export const list: RequestHandler = async (_req, res, next) => {
  try { res.json({ success: true, data: await sorted() }); } catch (e) { next(e); }
};
export const create: RequestHandler = async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await Person.create(req.body) }); } catch (e) { next(e); }
};
export const update: RequestHandler = async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = isValidObjectId(id) && (await Person.findByIdAndUpdate(id, req.body, { returnDocument: "after" }));
    if (!data) return void res.status(404).json(notFound);
    res.json({ success: true, data });
  } catch (e) { next(e); }
};
export const remove: RequestHandler = async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!isValidObjectId(id) || !(await Person.findByIdAndDelete(id))) return void res.status(404).json(notFound);
    res.json({ success: true });
  } catch (e) { next(e); }
};
