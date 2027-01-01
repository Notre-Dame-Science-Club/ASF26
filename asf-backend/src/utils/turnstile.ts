import type { RequestHandler } from "express";
import AppError from "./appError.js";
import { tag } from "./rateLimit.js";

/**
 * Cloudflare Turnstile (free tier), env-gated and fail-safe:
 * - TURNSTILE_SECRET_KEY unset  -> no check, site behaves exactly as before.
 * - Secret set                  -> a valid token is required (fail closed).
 * Enable only together with frontend VITE_TURNSTILE_SITE_KEY, otherwise
 * legitimate users cannot obtain a token. Never put the secret in frontend.
 */
let warnedMissingSecret = false;
export const requireTurnstile = (action: string): RequestHandler =>
  tag(async (req, _res, next) => {
    const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
    if (!secret) {
      if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
        warnedMissingSecret = true;
        console.error("[SECURITY] TURNSTILE_SECRET_KEY missing in production — human verification DISABLED on OTP/registration/application/upload. Set both Turnstile env vars and redeploy.");
      }
      return next();
    }
    const token = req.headers["x-turnstile-token"];
    if (typeof token !== "string" || !token) {
      throw new AppError("Human verification required. Please try again.", 403, "TURNSTILE_FAILED");
    }
    const forwarded = req.headers["x-forwarded-for"];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
    let ok = false;
    try {
      const body = new URLSearchParams({ secret, response: token });
      if (ip) body.set("remoteip", ip);
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(5000),
      });
      const data = (await res.json().catch(() => null)) as { success?: boolean; hostname?: string } | null;
      const hostOk = !data?.hostname || ["asf26.ndscbd.net", "localhost", "127.0.0.1"].includes(data.hostname);
      ok = res.ok && data?.success === true && hostOk;
    } catch {
      ok = false;
    }
    if (!ok) throw new AppError("Human verification failed. Please try again.", 403, "TURNSTILE_FAILED");
    void action;
    next();
  }, "requireTurnstile");
