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
    if (count > max) throw new AppError("Too many attempts. Please try again later.", 429, "RATE_LIMITED");
    next();
  }, "limitPerAccount");

const clientIp = (req: Request): string => {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return (first || req.socket.remoteAddress || "unknown").slice(0, 64);
};

/**
 * Per-IP rate limit for PUBLIC endpoints (no sign-in), also Mongo-backed so it works on serverless.
 * On Vercel the platform sets x-forwarded-for, so the first value is the caller's address.
 */
export const limitPerIp = (name: string, max: number, windowMinutes: number): RequestHandler =>
  tag(async (req, _res, next) => {
    const windowMs = windowMinutes * 60_000;
    const slot = Math.floor(Date.now() / windowMs);
    const count = await bump(`rate:${name}:ip:${clientIp(req)}:${slot}`, new Date((slot + 2) * windowMs));
    if (count > max) throw new AppError("Too many attempts. Please try again later.", 429, "RATE_LIMITED");
    next();
  }, "limitPerIp");
