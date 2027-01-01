import type { Request, RequestHandler } from "express";
import { bump } from "../models/counter.model.js";
import AppError from "./appError.js";

/**
 * Per-account rate limit that works on serverless (counts live in MongoDB, not in memory).
 * Use after verifyToken. `name` separates the counters of different endpoints.
 */
/** Gives a middleware a readable name so scripts/audit-routes.ts can see which protection a route has. */
export const tag = <T extends RequestHandler>(fn: T, label: string): T => Object.defineProperty(fn, "name", { value: label }) as T;

export const limitPerAccount = (name: string, max: number, windowMinutes: number): RequestHandler =>
  tag(async (_req, res, next) => {
    const windowMs = windowMinutes * 60_000;
    const slot = Math.floor(Date.now() / windowMs);
    const count = await bump(`rate:${name}:${res.locals.uid}:${slot}`, new Date((slot + 2) * windowMs));
    if (count > max) { res.set("Retry-After", String(Math.max(1, Math.ceil(((slot + 1) * windowMs - Date.now()) / 1000)))); throw new AppError("Too many attempts. Please try again later.", 429, "RATE_LIMITED"); }
    next();
  }, "limitPerAccount");

const clientIp = (req: Request): string => {
  // Behind Cloudflare, cf-connecting-ip is the real client; on Vercel direct,
  // x-forwarded-for first value is platform-set. Validate shape, cap length.
  const cf = req.headers["cf-connecting-ip"];
  const forwarded = req.headers["x-forwarded-for"];
  const raw = (Array.isArray(cf) ? cf[0] : cf)?.trim() || (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  return /^[0-9a-fA-F.:]{3,45}$/.test(raw) ? raw : "unknown";
};

/**
 * Per-IP rate limit for PUBLIC endpoints (no sign-in), also Mongo-backed so it works on serverless.
 * On Vercel the platform sets x-forwarded-for, so the first value is the caller's address.
 */
/**
 * Public-GET limiter: in-memory per serverless instance on purpose, so a
 * scraper flood costs no MongoDB writes (free-tier friendly). Approximate
 * across instances; the Cloudflare edge rule is the primary gate.
 */
const publicHits = new Map<string, { slot: number; count: number }>();
let lastSweepSlot = -1;
export const limitPublicGet = (max: number, windowMinutes: number): RequestHandler =>
  tag(async (req, res, next) => {
    if (req.method !== "GET") return next();
    const windowMs = windowMinutes * 60_000;
    const slot = Math.floor(Date.now() / windowMs);
    // Evict expired keys once per window so the map cannot grow unbounded.
    if (slot !== lastSweepSlot) {
      lastSweepSlot = slot;
      for (const [k, v] of publicHits) if (v.slot !== slot) publicHits.delete(k);
      if (publicHits.size > 20000) publicHits.clear();
    }
    const key = clientIp(req);
    const hit = publicHits.get(key);
    if (!hit || hit.slot !== slot) {
      publicHits.set(key, { slot, count: 1 });
    } else if (++hit.count > max) {
      res.set("Retry-After", String(Math.max(1, Math.ceil(((slot + 1) * windowMs - Date.now()) / 1000))));
      throw new AppError("Too many requests. Please try again later.", 429, "RATE_LIMITED");
    }
    next();
  }, "limitPublicGet");

export const limitPerIp = (name: string, max: number, windowMinutes: number): RequestHandler =>
  tag(async (req, res, next) => {
    const windowMs = windowMinutes * 60_000;
    const slot = Math.floor(Date.now() / windowMs);
    const count = await bump(`rate:${name}:ip:${clientIp(req)}:${slot}`, new Date((slot + 2) * windowMs));
    if (count > max) { res.set("Retry-After", String(Math.max(1, Math.ceil(((slot + 1) * windowMs - Date.now()) / 1000)))); throw new AppError("Too many attempts. Please try again later.", 429, "RATE_LIMITED"); }
    next();
  }, "limitPerIp");
