import { Schema, model } from "mongoose";

/**
 * Step 14E (plan v5 U7/U8): one stored result of a T-shirt lucky draw. Collection offer_draws.
 * drawNo is unique, so two admins pressing "Draw" at the same moment cannot both store a draw.
 * Winners of ALL draws qualify; "draw again" picks extra winners and never takes anything from earlier winners.
 */
const schema = new Schema(
  {
    drawNo: { type: Number, required: true, unique: true },
    at: { type: Date, default: Date.now },
    pool: {
      kind: { type: String, enum: ["full_pass_holders", "confirmed_registration", "event"], required: true },
      subSegment: { type: Schema.Types.ObjectId },
      label: { type: String, default: "" },
    },
    poolSize: { type: Number, required: true },
    count: { type: Number, required: true }, // winners asked for
    winners: [{ _id: false, email: { type: String, required: true }, notified: { type: Boolean, default: false } }],
    by: { type: String, required: true },
    redraw: { type: Boolean, default: false },
  },
  { collection: "offer_draws", versionKey: false }
);
schema.index({ "winners.email": 1 });

export default model("OfferDraw", schema);
