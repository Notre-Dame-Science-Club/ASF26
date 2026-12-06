import express, { type Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import config from "./config/env.js";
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
import emailLogsRouter from "./modules/emailLogs/emailLogs.route.js"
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

app.use("/api/users", userRouter);
app.use("/api/institutions", institutionRouter);
app.use("/api/segments", segmentRouter);
app.use("/api/registrations", registrationRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/announcements", announcementRouter);
app.use("/api/submissions", submissionRouter);
app.use("/api/applications",  applicationsRoute);
app.use("/api/referralCodes", referralCodesRouter)
app.use("/api/referralRecords",  referralRecordsRouter );
app.use("/api/payments", paymentsRouter);;
app.use("/api/emailLogs", emailLogsRouter);

export default app;
