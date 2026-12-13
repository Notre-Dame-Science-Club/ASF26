import { Counter } from "../models/counter.model.js";
import AppError from "./appError.js";

/**
 * One caller at a time per `name`, across serverless instances (a lock row in MongoDB that expires by itself after about 15 s,
 * so a crashed request cannot block anybody for long). Use it around "count, then insert" so a limit cannot be passed
 * (Full Pass cap D25, event capacity). Keep `work` short: it holds everybody else up.
 */
export const withLock = async <T>(name: string, work: () => Promise<T>, busyMessage = "Many people are doing this right now. Please try again."): Promise<T> => {
  const _id = `lock:${name}`;
  for (let i = 0; i < 60; i++) {
    const mine = new Date(Date.now() + 15_000 + Math.floor(Math.random() * 1000));
    try {
      // Takes a missing or stale lock; a live one makes the upsert hit a duplicate _id.
      await Counter.updateOne({ _id, expiresAt: { $lte: new Date() } }, { $set: { expiresAt: mine } }, { upsert: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      // Back off, so people waiting do not spend the database's 100 operations per second on polling.
      await new Promise((r) => setTimeout(r, Math.min(400, 30 * 1.5 ** i) * (0.5 + Math.random())));
      continue;
    }
    try {
      return await work();
    } finally {
      await Counter.deleteOne({ _id, expiresAt: mine });
    }
  }
  throw new AppError(busyMessage, 503, "BUSY");
};
