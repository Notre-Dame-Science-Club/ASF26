import { Schema, model } from "mongoose";
// Application ID sequences and short-lived rate-limit counts.
const schema = new Schema(
  { _id: { type: String, required: true }, seq: { type: Number, default: 0 }, expiresAt: Date },
  { collection: "counters", versionKey: false }
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Counter = model("Counter", schema);
export const bump = async (id: string, expiresAt?: Date) => {
  const doc = await Counter.findOneAndUpdate(
    { _id: id },
    { $inc: { seq: 1 }, ...(expiresAt ? { $setOnInsert: { expiresAt } } : {}) },
    { upsert: true, returnDocument: "after" }
  );
  return doc!.seq;
};
export const nextCode = async (kind: "CR" | "DR" | "CP" | "BB") =>
  `${kind}-26-${String(await bump(`app:${kind}`)).padStart(5, "0")}`;
