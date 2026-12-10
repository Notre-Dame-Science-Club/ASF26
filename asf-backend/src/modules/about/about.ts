// Step 14: About page content, one document (promo video, poster, previous festivals in display order).
import type { RequestHandler } from "express";
import { Schema, model } from "mongoose";
import { z } from "zod";
import { isStorageUrl } from "../../utils/uploadRules.js";

const About = model("About", new Schema({
  _id: String,
  promoVideo: { type: String, default: "" },
  poster: { type: String, default: "" },
  fests: [{ _id: false, title: String, dates: String, cover: String, facebook: String }],
}, { timestamps: true, versionKey: false }), "about_content");

const link = z.string().trim().max(500).refine((u) => !u || /^https?:\/\/\S+$/.test(u), "Use a full link");
const image = z.string().trim().max(500).refine((u) => !u || /^\/img\/[\w/-]+\.(jpg|png|webp)$/.test(u) || isStorageUrl(u, "admin_content"), "Upload the image here");
export const aboutSchema = z.strictObject({
  promoVideo: link,
  poster: image,
  fests: z.array(z.strictObject({
    title: z.string().trim().min(2).max(150), dates: z.string().trim().max(80), cover: image, facebook: link,
  })).max(50),
});

export const get: RequestHandler = async (_req, res, next) => {
  try { res.json({ success: true, data: await About.findById("about").lean() }); } catch (e) { next(e); }
};
export const save: RequestHandler = async (req, res, next) => {
  try {
    const data = await About.findByIdAndUpdate("about", req.body, { upsert: true, returnDocument: "after" });
    res.json({ success: true, data });
  } catch (e) { next(e); }
};
