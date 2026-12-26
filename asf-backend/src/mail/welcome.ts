import { getAuth } from "firebase-admin/auth";
import firebaseApp from "../config/firebase.js";
import config from "../config/env.js";
import WelcomeMail from "../models/welcomeMail.model.js";
import { enqueueEmail } from "./queue.js";

const baseUrl = () => (process.env.APP_URL || config.client_urls[0] || "").replace(/\/+$/, "");

// An account is "new" only if Firebase created it recently. Accounts that existed before this feature
// (or users who signed up long ago) are recorded as skipped and never emailed.
const windowMs = () => {
  const minutes = Number(process.env.WELCOME_MAIL_WINDOW_MIN);
  return (Number.isFinite(minutes) && minutes > 0 ? minutes : 1440) * 60_000;
};

// uids already handled by this server instance, so most requests cost no database call.
const handled = new Set<string>();
// uids whose last attempt failed (Firebase or database error): retried at most once a minute, so an outage adds no load.
const cooldown = new Map<string, number>();

/**
 * Sends the welcome email once, on the first authenticated request after an account's first Google sign-in.
 * The client calls the API right after sign-in, so this runs at first login without any frontend change.
 * Safe by design: any failure is logged and swallowed, the request itself is never affected.
 * Delivery goes through the existing mail queue (retries, email log, admin visibility).
 */
export async function sendWelcomeOnFirstLogin(user: { uid: string; email: string; name?: unknown }): Promise<void> {
  try {
    if (handled.has(user.uid)) return;
    if ((cooldown.get(user.uid) ?? 0) > Date.now()) return;

    if (await WelcomeMail.exists({ email: user.email })) {
      handled.add(user.uid);
      return;
    }

    const { creationTime } = (await getAuth(firebaseApp).getUser(user.uid)).metadata;
    const created = Date.parse(creationTime);
    const isNew = Number.isFinite(created) && Date.now() - created <= windowMs();

    try {
      await WelcomeMail.create({ email: user.email, firebaseUid: user.uid, status: isNew ? "queued" : "skipped" });
    } catch (error) {
      // Another request created the row first: that one sends the email.
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        handled.add(user.uid);
        return;
      }
      throw error;
    }

    handled.add(user.uid);
    if (!isNew) return;

    const name = typeof user.name === "string" && user.name.trim() ? user.name.trim() : user.email.split("@")[0] ?? "there";
    try {
      await enqueueEmail({
        templateKey: "welcome",
        to: user.email,
        vars: { name, dashboardUrl: `${baseUrl()}/dashboard` },
        relatedType: "welcome",
        relatedId: user.uid,
      });
    } catch (error) {
      // Not queued: free the slot so the next request retries instead of losing the email.
      handled.delete(user.uid);
      await WelcomeMail.deleteOne({ email: user.email });
      throw error;
    }
  } catch (error) {
    cooldown.set(user.uid, Date.now() + 60_000);
    console.error("Welcome email step failed", error);
  }
}
