/**
 * Step 14E: T-shirt lucky draw (plan v5 U7, D24). Super admin only; every draw is stored once and audited.
 *  - Pool is always restricted to Full Pass holders (the Limited Pass never qualifies).
 *  - Picks with crypto.randomInt (secure random), never Math.random.
 *  - A first draw needs no confirmation. Another draw needs confirmRedraw plus the number of the draw it follows
 *    (afterDraw), picks only people who have not won yet, and is audited as a redraw.
 *  - Two admins pressing Draw together: drawNo is unique, the second one gets an error and nothing is stored or sent.
 *  - Each winner is claimed with one atomic update before the message is sent, so a person is notified at most once.
 */
import { randomInt } from "node:crypto";
import { Types } from "mongoose";
import OfferDraw from "../../models/offerDraw.model.js";
import Notification from "../../models/notification.model.js";
import Registration from "../../models/registration.model.js";
import SubSegment from "../../models/subSegment.model.js";
import User from "../../models/user.model.js";
import config from "../../config/env.js";
import AppError from "../../utils/appError.js";
import { audit } from "../../utils/audit.js";
import { enqueueEmail, processQueue } from "../../mail/queue.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { readOfferSettings } from "../passes/passes.service.js";

export type DrawInput = { pool: "full_pass_holders" | "confirmed_registration" | "event"; subSegmentId?: string | undefined; count: number; confirmRedraw?: boolean | undefined; afterDraw?: number | undefined };

const baseUrl = () => (process.env.APP_URL || config.client_urls[0] || "").replace(/\/+$/, "");

/** Emails in the pool, all of them Full Pass holders. */
const poolEmails = async (input: DrawInput): Promise<{ emails: string[]; label: string; sub?: Types.ObjectId }> => {
  if (input.pool === "full_pass_holders") {
    return { emails: (await User.find({ "pass.type": "full" }, { email: 1 }).lean()).map((u) => u.email), label: "All Full Pass holders" };
  }
  let sub: Types.ObjectId | undefined;
  let label = "Full Pass holders with a confirmed registration";
  const filter: Record<string, unknown> = { registrationStatus: "confirmed" };
  if (input.pool === "event") {
    if (!input.subSegmentId || !Types.ObjectId.isValid(input.subSegmentId)) throw new AppError("Choose the event", 400, "VALIDATION_FAILED");
    const ev = await SubSegment.findById(input.subSegmentId, { name: 1 }).lean();
    if (!ev) throw new AppError("Event not found", 404, "NOT_FOUND");
    sub = new Types.ObjectId(input.subSegmentId);
    filter.subSegment = sub;
    label = `Full Pass holders with a confirmed registration in ${(ev as { name?: string }).name ?? "the event"}`;
  }
  const regs = await Registration.find(filter, { email: 1, "teamMembers.email": 1 }).lean();
  const seen = new Set<string>();
  for (const r of regs) {
    seen.add(r.email);
    for (const m of (r.teamMembers ?? []) as Array<{ email?: string }>) if (m.email) seen.add(m.email.toLowerCase());
  }
  const full = await User.find({ email: { $in: [...seen] }, "pass.type": "full" }, { email: 1 }).lean();
  return { emails: full.map((u) => u.email), label, ...(sub ? { sub } : {}) };
};

/** Fisher-Yates with a secure random source. */
export const secureShuffle = <T,>(items: T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j] as T, a[i] as T]; }
  return a;
};

export const drawWinners = async (input: DrawInput, by: string) => {
  const offer = readOfferSettings(await getSettingsDoc());
  if (offer.mode !== "lucky_draw") throw new AppError("Switch the offer to Lucky draw and save before drawing", 409, "OFFER_NOT_DRAW");

  const latest = await OfferDraw.findOne({}, { drawNo: 1 }).sort({ drawNo: -1 }).lean();
  const redraw = Boolean(latest);
  if (latest && (!input.confirmRedraw || input.afterDraw !== latest.drawNo))
    throw new AppError("A draw already exists. To draw again, confirm it on the screen (it picks extra winners and keeps the earlier ones).", 409, "DRAW_EXISTS");

  const { emails, label, sub } = await poolEmails(input);
  const won = new Set((await OfferDraw.find({}, { winners: 1 }).lean()).flatMap((d) => d.winners.map((w) => w.email)));
  const eligible = [...new Set(emails)].filter((e) => !won.has(e)).sort();
  if (!eligible.length) throw new AppError("Nobody is left in this pool to draw", 409, "EMPTY_POOL");
  const picked = secureShuffle(eligible).slice(0, Math.min(input.count, eligible.length));

  let draw;
  try {
    draw = await OfferDraw.create({
      drawNo: (latest?.drawNo ?? 0) + 1, pool: { kind: input.pool, ...(sub ? { subSegment: sub } : {}), label }, poolSize: eligible.length,
      count: input.count, winners: picked.map((email) => ({ email, notified: false })), by, redraw,
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError("Another draw was just stored. Reload and check it before drawing again.", 409, "DRAW_RACE");
    throw error;
  }
  await audit(by, redraw ? "offer.draw_again" : "offer.draw", "offer_draw", String(draw.drawNo), null, { pool: label, poolSize: eligible.length, count: input.count, winners: picked.length });

  // Notify, each person claimed first so a retry can never message anybody twice.
  const names = new Map((await User.find({ email: { $in: picked } }, { email: 1, name: 1 }).lean()).map((u) => [u.email, u.name]));
  let notified = 0;
  for (const email of picked) {
    const claimed = await OfferDraw.updateOne({ drawNo: draw.drawNo, winners: { $elemMatch: { email, notified: false } } }, { $set: { "winners.$.notified": true } });
    if (!claimed.modifiedCount) continue;
    try {
      await Notification.create({ userEmail: email, title: "You were chosen for the festival T-shirt", message: "You were chosen in the T-shirt draw. The organisers will tell you how to collect it.", type: "system" });
      await enqueueEmail({ templateKey: "offer_winner", to: email, vars: { name: names.get(email) ?? "participant", dashboardUrl: `${baseUrl()}/dashboard` }, relatedType: "offer_draw", relatedId: String(draw.drawNo), immediate: false });
      notified++;
    } catch (error) {
      console.error("Winner message failed for a draw", draw.drawNo, (error as Error).message);
    }
  }
  await processQueue(50).catch(() => undefined);
  return { drawNo: draw.drawNo, poolSize: eligible.length, winners: picked.length, notified };
};

/** Draw history with winner details (for the screen and the CSV export). */
export const listDraws = async () => {
  const draws = await OfferDraw.find({}).sort({ drawNo: -1 }).lean();
  const emails = draws.flatMap((d) => d.winners.map((w) => w.email));
  const users = new Map((await User.find({ email: { $in: emails } }, { email: 1, name: 1, phone: 1, participantCode: 1 }).lean()).map((u) => [u.email, u]));
  return draws.map((d) => ({
    drawNo: d.drawNo, at: d.at, by: d.by, redraw: d.redraw, pool: d.pool?.label ?? "", poolSize: d.poolSize, count: d.count,
    winners: d.winners.map((w) => ({ email: w.email, notified: w.notified, name: users.get(w.email)?.name ?? "", phone: users.get(w.email)?.phone ?? "", participantCode: users.get(w.email)?.participantCode ?? "" })),
  }));
};

/** Numbers for the Offers tab. */
export const offerSummary = async () => {
  const offer = readOfferSettings(await getSettingsDoc());
  const [firstNQualifying, fullHolders, draws] = await Promise.all([
    User.countDocuments({ "pass.type": "full", "pass.rank": { $ne: null, $lte: offer.firstN } }),
    User.countDocuments({ "pass.type": "full" }),
    OfferDraw.countDocuments({}),
  ]);
  return { mode: offer.mode, firstN: offer.firstN, firstNQualifying, fullHolders, draws };
};
