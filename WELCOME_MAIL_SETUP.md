# Welcome email on first login (Brevo)

Backend only. No frontend file changed.

Sender domain already verified in Brevo.

## Set in Vercel (backend project), then redeploy
MAIL_PROVIDER=brevo
MAIL_FROM=hello@asf26.ndscbd.net
MAIL_FROM_NAME=Annual Science Fest 2026
BREVO_API_KEYS=<key1,key2,key3>   (or single BREVO_API_KEY=<key>)
APP_URL=https://asf26.ndscbd.net
WELCOME_MAIL_WINDOW_MIN=1440

MAIL_PROVIDER=brevo moves ALL site mail (applications, payments, announcements) to Brevo, not only the welcome email.

## How it works
- After Google sign-in the client calls the API (GET /api/users/me). verifyToken runs first and calls sendWelcomeOnFirstLogin.
- One row per email in collection welcome_mails (unique index) so the email goes out once.
- Only accounts Firebase created within WELCOME_MAIL_WINDOW_MIN get it. Older accounts are recorded as skipped, so existing users get nothing.
- Sending uses the existing queue: email_logs row, retries, admin Emails screen. Template key `welcome` is editable there.

## Files
New: src/mail/welcome.ts, src/models/welcomeMail.model.ts
Changed: src/mail/sendMail.ts (brevo provider + multi-key failover), src/mail/templates.ts (welcome template), src/middlewares/verifyToken.ts (one import, one call), .env.example (names only)

## Multiple Brevo keys (auto-failover)

Set in Vercel (backend project) instead of a single key, then redeploy:

BREVO_API_KEYS=key1,key2,key3

Keys are tried in that order for every mail (welcome + all site mail, since
MAIL_PROVIDER=brevo). If a key is rejected for a key/account reason - 429
rate/daily limit, 402 out of credits, 401/403 bad or deactivated key, account
under validation, sender not verified in that account - the same mail is
retried immediately with the next key. email_logs.provider shows which key
sent it: `brevo`, `brevo#2`, `brevo#3`, ...

Also accepted: BREVO_API_KEY (single key, as before) and numbered
BREVO_API_KEY_1 .. BREVO_API_KEY_10. Order: BREVO_API_KEYS first, then
BREVO_API_KEY, then numbered. Duplicates dropped, maximum 10 keys.

Rules that matter:
- Keys from the SAME Brevo account share that account's quota, so they do
  NOT get past a daily limit. Failover capacity needs keys from DIFFERENT
  Brevo accounts.
- Every account must have hello@asf26.ndscbd.net verified as a sender
  (domain/sender verification in that account), and each key needs
  Restricted access with Transactional email = All.
- Check Brevo's terms before opening extra accounts purely to bypass a
  plan limit; accounts can be suspended for that. A bigger plan is the
  safe way to raise one account's limit.
- No rotation on timeout/5xx (Brevo may already have accepted the mail;
  rotating could send it twice) and no rotation on a plain 400 such as a
  bad recipient (it would fail on every key). The existing queue retries
  those: 5 attempts, 5/10/20/40 minutes apart. If ALL keys are out of
  quota for the day, mail fails after those retries until an admin resends.
- Never put real keys in this repo/zip/chat. Vercel env only.
