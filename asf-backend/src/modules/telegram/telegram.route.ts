// Routes for the Telegram bot <-> backend contract (BACKEND_CONTRACT.md
// in the bot zip) plus the signed-in link-token mint endpoint.
//
// Internal routes are HMAC-signed (see signature.ts) and answer with the
// contract's bare shapes ({ linked: true }, { code, message } on error),
// NOT the site's { success, data } envelope: the bot reads them directly.
// The mint endpoint is a normal signed-in site route and uses the envelope.
import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import config from "../../config/env.js";
import { claimInternalNonce } from "../../models/internalNonce.model.js";
import { sha256Hex, verifyInternalSignature } from "./signature.js";
import { telegramDeps } from "./telegram.deps.js";
import { limitPerIp } from "../../utils/rateLimit.js";
import { requireTurnstile } from "../../utils/turnstile.js";
import {
  TelegramError,
  cancelTelegram,
  linkTelegram,
  lookup,
  mintLinkToken,
  paymentStatus,
  registerTelegram,
  requestLoginOtp,
  saveCallPhone,
  saveTelegramPhone,
  startTelegram,
  verifyLoginOtp,
} from "./telegram.service.js";

declare global {
  // Set by the express.json verify hook in app.ts for internal routes:
  // the exact bytes received, which the signature is checked over.
  namespace Express {
    interface Request {
      rawBody?: Buffer;
    }
  }
}

const fail = (res: Response, status: number, code: string, message: string) => {
  res.status(status).json({ success: false, code, message });
};

/**
 * HMAC signature + replay check for bot calls. Fails closed: without
 * INTERNAL_SHARED_SECRET every internal Telegram route answers 503.
 */
export const verifyInternalSignatureMiddleware: RequestHandler = async (req, res, next) => {
  try {
    const outcome = verifyInternalSignature({
      secret: config.internal_shared_secret,
      method: req.method,
      // Full path as signed by the bot, e.g. /api/internal/telegram/link
      path: `${req.baseUrl}${req.path}`,
      rawBody: req.rawBody ?? Buffer.alloc(0),
      timestampHeader: req.get("x-internal-timestamp"),
      nonceHeader: req.get("x-internal-nonce"),
      signatureHeader: req.get("x-internal-signature"),
      nowSeconds: Math.floor(Date.now() / 1000),
    });
    if (!outcome.ok) {
      if (outcome.code === "not_configured") {
        fail(res, 503, "not_configured", "Telegram linking is not configured yet.");
      } else {
        fail(res, 401, outcome.code, "Invalid internal signature.");
      }
      return;
    }
    if (!(await claimInternalNonce(sha256Hex(outcome.nonce)))) {
      fail(res, 401, "replayed_nonce", "Invalid internal signature.");
      return;
    }
    next();
  } catch (error) {
    console.error("Internal signature check failed", error);
    fail(res, 500, "internal_error", "Something went wrong.");
  }
};

const identity = {
  telegramId: z.string().trim().regex(/^\d{1,20}$/, "telegramId must be numeric"),
  telegramUsername: z.string().trim().max(64).optional(),
  firstName: z.string().trim().max(128).optional(),
  lastName: z.string().trim().max(128).optional(),
  languageCode: z.string().trim().max(16).optional(),
  isPremium: z.boolean().optional(),
};
const linkBody = z.strictObject({
  ...identity,
  linkToken: z.string().trim().regex(/^[A-Za-z0-9_-]{16,128}$/),
});
const lookupBody = z.strictObject({ ...identity });
const phoneBody = z.strictObject({
  ...identity,
  phone: z.string().trim().min(7).max(20),
});
const callPhoneBody = z.strictObject({
  ...identity,
  callPhone: z.string().trim().min(7).max(20),
});
const registerBody = z.strictObject({
  ...identity,
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  // Optional for back-compat with older bot builds.
  category: z.enum(["participant", "crdr", "club"]).optional(),
  // One-time calling-number update count spent in the bot while the
  // backend was unreachable (0 or 1).
  phoneUpdates: z.number().int().min(0).max(1).optional(),
  // One-cancel count spent in the bot while backend was unreachable.
  cancels: z.number().int().min(0).max(1).optional(),
});
const otpRequestBody = z.strictObject({
  phone: z.string().trim().min(7).max(20),
});
const otpVerifyBody = z.strictObject({
  phone: z.string().trim().min(7).max(20),
  code: z.string().trim().regex(/^\d{6}$/),
});

const handle =
  (schema: z.ZodType, run: (body: never) => Promise<Record<string, unknown>>): RequestHandler =>
  async (req: Request, res: Response) => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      fail(res, 400, "invalid_request", "Request body is not valid.");
      return;
    }
    try {
      res.json(await run(parsed.data as never));
    } catch (error) {
      if (error instanceof TelegramError) {
        fail(res, error.status, error.code, error.message);
        return;
      }
      console.error("Telegram internal route failed", error);
      fail(res, 500, "internal_error", "Something went wrong.");
    }
  };

/**
 * Signature-only pre-check, mounted in app.ts BEFORE the database
 * middleware: unconfigured/bad-signature calls fail fast (503/401)
 * without touching MongoDB. The router middleware below repeats the
 * check and claims the nonce once the database is connected.
 */
export const verifyInternalSignatureOnly: RequestHandler = (req, res, next) => {
  const outcome = verifyInternalSignature({
    secret: config.internal_shared_secret,
    method: req.method,
    // Mounted at app level, so req.path is stripped; originalUrl is the
    // full path the bot signed.
    path: req.originalUrl.split("?")[0] ?? req.path,
    rawBody: req.rawBody ?? Buffer.alloc(0),
    timestampHeader: req.get("x-internal-timestamp"),
    nonceHeader: req.get("x-internal-nonce"),
    signatureHeader: req.get("x-internal-signature"),
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (!outcome.ok) {
    if (outcome.code === "not_configured") {
      fail(res, 503, "not_configured", "Telegram linking is not configured yet.");
    } else {
      fail(res, 401, outcome.code, "Invalid internal signature.");
    }
    return;
  }
  next();
};

const telegramInternalRouter = Router();
telegramInternalRouter.use(verifyInternalSignatureMiddleware);
telegramInternalRouter.post("/link", handle(linkBody, (body) => linkTelegram(telegramDeps, body)));
// Bot /start: fetch + save the user's Telegram data immediately.
telegramInternalRouter.post(
  "/start",
  handle(lookupBody, (body) => startTelegram(telegramDeps, body)),
);
telegramInternalRouter.post("/lookup", handle(lookupBody, (body) => lookup(telegramDeps, body)));
telegramInternalRouter.post(
  "/payment-status",
  handle(lookupBody, (body) => paymentStatus(telegramDeps, body)),
);
// Bot contact share: phone number for site OTP login.
telegramInternalRouter.post(
  "/call-phone",
  handle(callPhoneBody, (body) => saveCallPhone(telegramDeps, body)),
);
// Bot registration (name + phone only): backend issues the Reg ID.
telegramInternalRouter.post(
  "/register",
  handle(registerBody, (body) => registerTelegram(telegramDeps, body)),
);
// Bot registration cancellation (once per Telegram account).
telegramInternalRouter.post(
  "/cancel",
  handle(lookupBody, (body) => cancelTelegram(telegramDeps, body)),
);
telegramInternalRouter.post(
  "/phone",
  handle(phoneBody, (body) => saveTelegramPhone(telegramDeps, body)),
);

export default telegramInternalRouter;

/**
 * POST /api/users/me/telegram/link-token (mounted in users.route.ts after
 * verifyToken): mint the one-time deep link the website shows as the
 * "Link Telegram" button. Frontend button itself is the next step.
 */
export const mintTelegramLinkToken: RequestHandler = async (_req, res) => {
  try {
    const data = await mintLinkToken(telegramDeps, res.locals.uid as string);
    res.json({ success: true, data });
  } catch (error) {
    if (error instanceof TelegramError) {
      fail(res, error.status, error.code, error.message);
      return;
    }
    console.error("Telegram link-token mint failed", error);
    fail(res, 500, "internal_error", "Something went wrong.");
  }
};

/**
 * Public site login by phone number: the OTP is sent in Telegram by
 * the bot (never SMS). Mounted at /api/auth/telegram-otp.
 */
export const telegramOtpRouter = Router();
telegramOtpRouter.post(
  "/request",
  limitPerIp("telegram-otp-request", 120, 60),
  requireTurnstile("otp-request"),
  handle(otpRequestBody, (body) => requestLoginOtp(telegramDeps, body)),
);
telegramOtpRouter.post(
  "/verify",
  limitPerIp("telegram-otp-verify", 240, 60),
  handle(otpVerifyBody, (body) => verifyLoginOtp(telegramDeps, body)),
);
