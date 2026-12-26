import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

/**
 * Optional backend-origin lock.
 * Unconfigured (no ORIGIN_CHECK_SECRET) = no-op, safe to deploy first.
 * Configured: only requests carrying the Cloudflare-injected
 * `x-origin-check` header pass, so direct hits to the Vercel origin
 * (bypassing Cloudflare WAF/rate limits) are rejected with 403.
 * Exempt: bKash callback (bKash calls the backend directly, not via
 * Cloudflare) and the root health path. Internal cron routes keep
 * their own secret check and are NOT exempt; the signed Telegram bot
 * routes are (see EXEMPT below).
 */
// The bot Worker calls /api/internal/telegram/* directly (not via
// Cloudflare), so those routes are exempt here: their HMAC signature
// check is stronger than the origin header.
const EXEMPT = [/^\/$/, /^\/api\/payments\/bkash\/callback$/, /^\/api\/internal\/telegram\//];

export const isOriginCheckOk = (header: string | undefined, secret: string | undefined): boolean => {
  if (!secret) return true;
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const originCheck: RequestHandler = (req, res, next) => {
  if (EXEMPT.some((re) => re.test(req.path))) return next();
  const header = req.headers["x-origin-check"];
  if (isOriginCheckOk(Array.isArray(header) ? header[0] : header, process.env.ORIGIN_CHECK_SECRET)) return next();
  res.status(403).json({ error: "Forbidden" });
};
