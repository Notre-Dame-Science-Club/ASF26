import dotenv from "dotenv";

dotenv.config();

const mongoUri = process.env.MONGODB_URI;
const firebaseProjectId = process.env.FIREBASE_PROJECT_ID;
const firebaseClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const firebasePrivateKey = process.env.FIREBASE_PRIVATE_KEY?.trim().replace(/^["']|["'],?$/g, "");

if (!mongoUri) {
  throw new Error("MONGODB_URI is missing in .env");
}

if (!firebaseProjectId) {
  throw new Error("FIREBASE_PROJECT_ID is missing in .env");
}

if (!firebaseClientEmail) {
  throw new Error("FIREBASE_CLIENT_EMAIL is missing in .env");
}

if (!firebasePrivateKey) {
  throw new Error("FIREBASE_PRIVATE_KEY is missing in .env");
}

const config = {
  port: Number(process.env.PORT) || 5000,
  MONGODB_URI: mongoUri,
  DB_NAME: process.env.DB_NAME || "asf26",
  DNS_SERVERS: (process.env.DNS_SERVERS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  client_urls: (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, ""))
    .filter(Boolean),
  isProduction: process.env.NODE_ENV === "production",
  // First super admins (comma separated emails). Seeded into admin_users on first request.
  admin_bootstrap_emails: (process.env.ADMIN_BOOTSTRAP_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, "").toLowerCase())
    .filter((s) => s.includes("@")),
  firebase_project_id: firebaseProjectId,
  firebase_client_email: firebaseClientEmail,
  firebase_private_key: firebasePrivateKey,
  // Telegram bot internal API (2026-12-24). Optional: unset = the signed
  // /api/internal/telegram/* endpoints fail closed with 503 and the bot
  // tells users linking is not open yet. Same value in the bot Worker's
  // secrets. Never in the frontend, GitHub or chat.
  internal_shared_secret: process.env.INTERNAL_SHARED_SECRET?.trim() || undefined,
  // Bot Worker base URL for backend -> bot OTP messages (/internal/notify).
  telegram_bot_url: process.env.TELEGRAM_BOT_URL?.trim().replace(/\/+$/, "") || undefined,
  telegram_bot_username:
    (process.env.TELEGRAM_BOT_USERNAME?.trim() || "annualfestbot").replace(/^@/, ""),
};

export default config;
