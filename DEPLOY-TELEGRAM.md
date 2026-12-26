# ASF26 site v13 — deploy guide (2026-12-25)

Zip: `asf26-whole-site-phone-login-regid-v13.zip` (whole site).
Supersedes v12 and every earlier site zip. Use with bot zip
`asf26-fest-bot-telegram-login-v10-minimal.zip`.

## What changed in v13

- **Reg ID = participant code.** Bot registration
  (`POST /api/internal/telegram/register`) stores the Telegram account
  in the DB first, then assigns the code from the same `participant`
  counter as the website: `ASF26-00001` (5 digits). The old separate
  6-digit bot sequence is gone. If the linked website profile already
  has a participant code, that code becomes the Reg ID. If a
  Telegram-first user later links or creates a website profile, the
  Reg ID is adopted as their participant code — one code per person,
  never a second one. Repeat registration returns the same code;
  cancel + re-register returns the same code.
- **Phone login / signup on the site.** Login page: "Login with Phone
  Number" button (same style as the Google button) → phone entry
  (`/login/phone`) → 6-digit code page (`/login/phone/verify`) with a
  Verify button; Resend appears after a 3-minute cooldown (countdown
  shown), and a resent code invalidates the old one. The code arrives
  in Telegram, never SMS. After verifying, the user lands on the
  dashboard (existing profile loads automatically; no profile yet →
  profile setup). Signup page: "Sign Up with Phone Number" →
  `/signup/phone` shows the fest bot link preview card
  (https://t.me/annualfestbot) with Start / Open Telegram App options;
  nothing launches until the user clicks.
- **Institution select in profile setup.** Searchable by name or EIIN
  over a bundled list of 4,168 institutions (Dhaka SSC schools +
  colleges, deduplicated by EIIN; includes Notre Dame College
  [108274]). Options read `NAME [EIIN]`; "Others" reveals a manual
  typing field. The list is a static file
  (`asf-client/public/data/institutions.json`, ~233 KB) fetched only
  when profile setup opens, so the main bundle stays lean. The picked
  institution is stored as the existing institution record named
  `NAME [EIIN]` (find-or-create via `POST /api/institutions`,
  signed-in only).
- **Card/bank gateway removed.** Direct bKash (manual + gateway) is
  the only payment route in this zip. A card/bank gateway is deferred
  — ask Man before adding one in a future zip. Do not set any env vars
  for it; none are read.

Telegram backend functions (all signed HMAC, fail closed with 503 when
`INTERNAL_SHARED_SECRET` is unset): `/api/internal/telegram/start`,
`/register`, `/call-phone`, `/phone`, `/cancel`, `/lookup`, `/link`,
`/payment-status`, plus public phone-login
`POST /api/auth/telegram-otp/request` + `/verify` (rate-limited,
5 codes/hour, 3-minute resend cooldown, 10-minute expiry).

## Backend env vars — add these in Vercel (backend project) before redeploy

Keep every value already set; only add what is missing. Names,
meaning, and where each value comes from:

| Name | What it does | Where to get it |
| --- | --- | --- |
| `MONGODB_URI` | Database connection string (required; backend refuses to start without it) | MongoDB Atlas → cluster → Connect |
| `DB_NAME` | Database name (default `asf26`) | Your choice; keep `asf26` |
| `FIREBASE_PROJECT_ID` | Firebase project for sign-in token verification + phone-login custom tokens (required) | Firebase console → Project settings |
| `FIREBASE_CLIENT_EMAIL` | Firebase service-account email (required) | Firebase console → Project settings → Service accounts |
| `FIREBASE_PRIVATE_KEY` | Firebase service-account private key (required, secret) | Same service-account JSON key file |
| `CLIENT_URL` | Website origin(s) allowed by CORS, comma-separated | The live site URL |
| `ADMIN_BOOTSTRAP_EMAILS` | First super-admin emails, comma-separated | Organizers' Google emails |
| `MAIL_PROVIDER` | Mail route; set `brevo` | Fixed value |
| `MAIL_FROM` | Sender address, `hello@asf26.ndscbd.net` | Domain-verified sender in Brevo |
| `MAIL_FROM_NAME` | Sender display name, `Annual Science Fest 2026` | Fixed value |
| `BREVO_API_KEYS` | Brevo keys in try-order, comma-separated, for welcome/mail failover (keys from different Brevo accounts; same-account keys share quota) | Brevo → SMTP & API → API keys (Transactional email: All, rest: None) |
| `BREVO_API_KEY` | Single-key alternative to `BREVO_API_KEYS` | Same as above |
| `WELCOME_MAIL_WINDOW_MIN` | Welcome mail only if the Firebase account is newer than this many minutes (default 1440) | Fixed value |
| `APP_URL` | Public site URL used in mail links, `https://asf26.ndscbd.net` | Fixed value |
| `CRON_SECRET` | Secret for scheduled-job endpoints (secret) | Generate a long random value |
| `ASF_UPLOAD_SECRET` | Shared secret for the Hostinger upload endpoint (secret) | Same value as on the upload host |
| `ASF_UPLOAD_ENDPOINT_URL` | Upload endpoint URL on the file host | Hostinger upload setup |
| `ASF_UPLOAD_BASE_URL` | Public base URL of uploaded files | Hostinger upload setup |
| `BKASH_ENV` | bKash gateway mode: `sandbox` or `live`; empty = gateway off (`mock` is local-only, refused in production) | bKash merchant onboarding |
| `BKASH_APP_KEY` | bKash app key (secret) | bKash merchant panel / onboarding letter |
| `BKASH_APP_SECRET` | bKash app secret (secret) | Same |
| `BKASH_USERNAME` | bKash merchant username | Same |
| `BKASH_PASSWORD` | bKash merchant password (secret) | Same |
| `BKASH_BASE_URL` | Optional override of the bKash API base address | Leave empty unless bKash says otherwise |
| `API_PUBLIC_URL` | Public address of this backend, no trailing slash; bKash returns the customer to `API_PUBLIC_URL/api/payments/bkash/callback` | The backend's Vercel URL |
| `ORIGIN_CHECK_SECRET` | Optional backend-origin lock; same value in the Cloudflare Transform Rule header `x-origin-check`; empty = off (secret) | Generate a long random value |
| `INTERNAL_SHARED_SECRET` | Signs bot ↔ backend calls; the SAME value goes in the bot Worker secrets. Placeholder only in this zip — the real value is never in a zip, repo or chat (secret) | Generate a long random value; set it in both places |
| `TELEGRAM_BOT_USERNAME` | Bot username for link deep links, no @ (default `annualfestbot`) | Fixed value |
| `TELEGRAM_BOT_URL` | Bot Worker base URL; backend sends phone-login codes through its signed `/internal/notify`. Required for phone login | The deployed Worker URL, e.g. `https://fest-bot.<subdomain>.workers.dev` |

Frontend env (Vercel frontend project, unchanged): `VITE_API_URL`,
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
`VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` — from Firebase
console → Project settings → Your apps.

Bot Worker secrets (unchanged, set with `wrangler secret put`):
`BOT_TOKEN`, `WEBHOOK_SECRET`, `ADMIN_IDS`, `BACKEND_URL`,
`INTERNAL_SHARED_SECRET` (same value as backend), `SITE_URL`.

## Deploy order

1. Add/confirm the backend env vars above in Vercel.
2. Replace repo files with this zip's `ASF26/` contents; redeploy
   backend (preview first if possible), then frontend.
3. Bot: no change if v10 is already deployed with `BACKEND_URL` +
   `INTERNAL_SHARED_SECRET`; otherwise deploy the bot zip per its
   README.
4. Optional once: `cd asf-backend && npm run ensure:indexes`.
5. Test below, then production.

## Test checklist

- Bot `/register` (new user): Reg ID reads `ASF26-#####` (5 digits);
  the same code shows as participant code after phone login +
  profile setup on the site.
- Website-first user links Telegram, then registers in the bot: the
  bot shows the website participant code as the Reg ID.
- Site Login → Login with Phone Number → code arrives in Telegram →
  Verify → dashboard (or profile setup first time). Resend appears
  only after the 3:00 countdown; the old code stops working.
- Site Sign up → Sign Up with Phone Number → bot preview card;
  nothing opens until Start / Open Telegram App is clicked.
- Profile setup: typing `Notre Dame` or `108274` offers
  `Notre Dame College [108274]`; Others reveals the manual field.
- bKash manual + gateway payment still work; no card/bank button.

## Checks run here (offline, no live systems)

- Backend: typecheck pass, build pass, telegram tests 40/40,
  route audit 156 routes / 0 problems.
- Client: Vite build pass; institution list is a separate static
  file, not part of the JS bundle.
- NOT live-tested: MongoDB writes/indexes, Telegram webhook,
  Firebase custom-token sign-in, Vercel deployment.
