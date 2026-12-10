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
import referralRecordsRouter from "./modules/referralRecords/referralRecords.route.js";
import referralCodesRouter from "./modules/referralCode/referralCode.route.js";
import paymentsRouter from "./modules/payments/payments.route.js";
import emailLogsRouter from "./modules/emailLogs/emailLogs.route.js";
import { list as listSchedule } from "./modules/schedule/schedule.js";
import { publicList as listCommittee } from "./modules/committee/committee.js";
import { get as getAbout } from "./modules/about/about.js";
import adminRouter from "./modules/admin/admin.route.js";
import meRouter from "./modules/me/me.route.js";
import { portalsRouter, publicSettingsRouter } from "./modules/settings/public.route.js";
import internalRouter from "./modules/internal/internal.route.js";
import uploadsRouter from "./modules/uploads/uploads.route.js";
import promotersRouter from "./modules/promoters/promoters.route.js";
import clubBulkRouter from "./modules/bulk/bulk.route.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const app: Application = express();

app.use(cors({
  origin: (origin, callback) => {
    const allowed =
      !origin ||
      config.client_urls.includes(origin) ||
      (!config.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
    callback(null, allowed);
  },
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

// Serverless: wait for MongoDB before any API route runs.
app.use("/api", async (_req, _res, next) => {
  await dbConnect();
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
// Kebab-case paths are the real ones (the client calls these). The old camelCase
// paths stay as aliases for now and are removed in Step 15. (Express paths are
// case-insensitive, so /api/referralcodes also works.)
app.use(["/api/referral-codes", "/api/referralCodes"], referralCodesRouter);
app.use(["/api/referral-records", "/api/referralRecords"], referralRecordsRouter);
app.use("/api/payments", paymentsRouter);
app.use(["/api/email-logs", "/api/emailLogs"], emailLogsRouter);

// Step 1: portals, settings, admin identity.
app.use("/api/portals", portalsRouter);
app.use("/api/settings", publicSettingsRouter);
app.use("/api/me", meRouter);
app.get("/api/schedule", listSchedule);
app.get("/api/committee", listCommittee);
app.get("/api/about", getAbout);
app.use("/api/admin", adminRouter);
app.use("/api/internal", internalRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/promoters", promotersRouter);
app.use("/api/club-bulk", clubBulkRouter);

// Must stay the last app.use(): the one central error handler.
app.use(errorHandler);

export default app;
