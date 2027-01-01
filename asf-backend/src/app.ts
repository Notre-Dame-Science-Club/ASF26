import express, { type Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import config from "./config/env.js";
import { dbConnect } from "./config/db.js";
import userRouter from "./modules/users/users.route.js";
import institutionRouter from "./modules/institutions/institutions.route.js";
import segmentRouter from "./modules/segments/segments.route.js";
import registrationRouter from "./modules/registrations/registrations.route.js";
import notificationRouter from "./modules/notifications/notifications.route.js";
import announcementRouter from "./modules/announcements/announcements.route.js";
import submissionRouter from "./modules/submissions/submissions.route.js";
import applicationsRoute from "./modules/applications/applications.route.js";
import referralCodesRouter from "./modules/referralCode/referralCode.route.js";
import paymentsRouter from "./modules/payments/payments.route.js";
import { list as listSchedule } from "./modules/schedule/schedule.js";
import { publicList as listCommittee } from "./modules/committee/committee.js";
import { get as getAbout } from "./modules/about/about.js";
import adminRouter from "./modules/admin/admin.route.js";
import meRouter from "./modules/me/me.route.js";
import { portalsRouter, publicSettingsRouter } from "./modules/settings/public.route.js";
import internalRouter from "./modules/internal/internal.route.js";
import telegramInternalRouter, {
  telegramOtpRouter,
  verifyInternalSignatureOnly,
} from "./modules/telegram/telegram.route.js";
import uploadsRouter from "./modules/uploads/uploads.route.js";
import promotersRouter from "./modules/promoters/promoters.route.js";
import clubBulkRouter from "./modules/bulk/bulk.route.js";
import { verifyRouter } from "./modules/receipts/receipts.route.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { originCheck } from "./middlewares/originCheck.js";
import { limitPublicGet } from "./utils/rateLimit.js";

const app: Application = express();
app.disable("x-powered-by");
app.set("trust proxy", false); // rate limits read platform headers explicitly; never trust arbitrary proxy chains

// CORS: exact origins only, never "*". Production always allows the fest
// domain even if CLIENT_URL is unset/mistyped; CLIENT_URL adds exact extras
// (comma-separated, no trailing slash). Localhost only outside production.
const PROD_ORIGINS = ["https://asf26.ndscbd.net"];
app.use(cors({
  origin: (origin, callback) => {
    const allowed =
      !origin ||
      config.client_urls.includes(origin) ||
      (config.isProduction && PROD_ORIGINS.includes(origin)) ||
      (!config.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
    callback(null, allowed);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Turnstile-Token"],
  maxAge: 600,
}));

// Optional origin lock (no-op until ORIGIN_CHECK_SECRET is set, see
// middlewares/originCheck.ts and SECURITY.md).
app.use(originCheck);

// Step 15: security headers on every response. (The client is served by Vercel from its own vercel.json, see that file.)
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Resource-Policy": "same-site",
    "Cross-Origin-Opener-Policy": "same-origin",
    "X-Permitted-Cross-Domain-Policies": "none",
    // API serves JSON/PDF only, never HTML pages: lock CSP fully down.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    ...(config.isProduction ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {}),
  });
  // Nothing from the API (sign-in data, money, admin) may be kept by a shared cache. Public lists set their own Cache-Control.
  if (!/^\/api\/(segments|schedule|committee|about|settings|portals|institutions)(\/|$)/.test(req.path) && !res.getHeader("Cache-Control")) res.set("Cache-Control", "no-store");
  next();
});
// Raw body capture for the signed bot routes: the HMAC signature is over
// the exact bytes received, so keep them before JSON parsing discards them.
app.use(express.json({
  limit: "200kb",
  verify: (req, _res, buf) => {
    if (req.url?.startsWith("/api/internal/telegram/")) {
      (req as { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: "200kb" }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

// Signed bot routes: reject unconfigured/unsigned calls before any
// database work (the router repeats the check and claims the nonce).
app.use("/api/internal/telegram", verifyInternalSignatureOnly);

// Serverless: wait for MongoDB before any API route runs.
app.use("/api", async (_req, _res, next) => {
  await dbConnect();
  next();
});

// Public read endpoints: generous per-IP ceiling (600/10min) against
// scrapers/AI crawlers; normal browsing and shared school Wi-Fi stay under it.
const publicGetLimit = limitPublicGet(600, 10);
app.use(["/api/segments", "/api/schedule", "/api/committee", "/api/about", "/api/settings", "/api/portals", "/api/institutions"], publicGetLimit);
app.use(["/api/schedule", "/api/committee", "/api/about"], (req, res, next) => {
  if (req.method === "GET" && !req.headers.authorization) res.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600"); else if (req.method === "GET") res.set("Cache-Control", "no-store");
  next();
});

app.use("/api/users", userRouter);
app.use("/api/institutions", institutionRouter);
app.use("/api/segments", segmentRouter);
app.use("/api/registrations", registrationRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/announcements", announcementRouter);
app.use("/api/submissions", submissionRouter);
app.use("/api/applications",  applicationsRoute);
// Step 15: only the kebab-case path of each module is mounted (the old camelCase aliases, /api/referral-records and
// /api/email-logs are gone). Express paths are case-insensitive, so /api/referralcodes still resolves to the same router.
app.use("/api/referral-codes", referralCodesRouter);
app.use("/api/payments", paymentsRouter);

// Step 1: portals, settings, admin identity.
app.use("/api/portals", portalsRouter);
app.use("/api/settings", publicSettingsRouter);
app.use("/api/me", meRouter);
app.use("/api/verify", verifyRouter);
app.get("/api/schedule", listSchedule);
app.get("/api/committee", listCommittee);
app.get("/api/about", getAbout);
app.use("/api/admin", adminRouter);
app.use("/api/internal/telegram", telegramInternalRouter);
app.use("/api/auth/telegram-otp", telegramOtpRouter);
app.use("/api/internal", internalRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/promoters", promotersRouter);
app.use("/api/club-bulk", clubBulkRouter);

// Must stay the last app.use(): the one central error handler.
app.use(errorHandler);

export default app;
