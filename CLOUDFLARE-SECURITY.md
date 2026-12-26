# Cloudflare free-tier security setup — asf26.ndscbd.net

No site is "impenetrable". This is defence in depth: code headers/CORS/rate
limits (in this zip) + Cloudflare edge (this file) + Firebase rules + admin
MFA + backups. Apply in order, test after each step. Free plan assumed.

## 0. Prerequisite — route API through Cloudflare (else edge rules are theatre)
- DNS: `asf26.ndscbd.net` proxied (orange cloud).
- API must also be reachable via a Cloudflare-proxied hostname, and the
  frontend `VITE_API_URL` must point there — if it points straight at the
  Vercel origin (`asf-26.vercel.app`), WAF/rate rules below never see API
  traffic and the origin lock would 403 the site.
- Only after that: enable origin lock (`ORIGIN_CHECK_SECRET` in backend
  Vercel + Transform Rule below). Direct origin hits then get 403.

## 1. SSL/TLS
- Encryption mode: **Full (Strict)**. Always Use HTTPS: on.
  Minimum TLS: **1.2**. Automatic HTTPS Rewrites: on. TLS 1.3: on.
- HSTS in Cloudflare: leave off (app already sends it; double-setting and
  preload are hard to undo).

## 2. DNS
- DNSSEC: on (add DS record at registrar).
- CAA record (limit who may issue certs), adjust if another CA is used:
  `asf26.ndscbd.net CAA 0 issue "letsencrypt.org"` and
  `asf26.ndscbd.net CAA 0 issue "pki.goog"` (Vercel/Cloudflare issuers —
  verify current issuers before saving; a wrong CAA breaks renewal).
- Delete unused subdomains/records (dangling DNS = subdomain takeover).
- Email: SPF + DKIM (Brevo) + DMARC `p=quarantine` → later `p=reject`,
  with `rua` reporting mailbox.

## 3. Managed rules / bot
- Security → WAF → Managed rules: enable **Cloudflare Free Managed Ruleset**.
- Bot Fight Mode: **caution** — free version has no path exceptions and can
  break the bKash callback / API clients. Prefer Turnstile (below); enable
  Bot Fight only after testing payment callback + login.

## 4. Custom WAF rules (free plan: 5) — spend them like this
Expressions are starting points; use "Log"/challenge first, then block.
1. Scanner paths — Block:
   `(http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "/wp-admin") or (http.request.uri.path contains "/phpmyadmin") or (http.request.uri.path contains "/xmlrpc.php") or (http.request.uri.path contains "/.aws")`
2. Admin outside expected audience — Managed Challenge:
   `(http.request.uri.path contains "/admin") and (ip.geoip.country ne "BD")`
   (adjust if organisers travel; challenge, not block.)
3. API with empty/obvious-bot user-agent — Block:
   `(http.request.uri.path contains "/api/") and (http.user_agent eq "")`
4. Login/registration high threat — Managed Challenge:
   `(http.request.uri.path contains "/login" or http.request.uri.path contains "/signup") and (cf.threat_score gt 10)`
5. Internal endpoints from internet — Block (cron calls backend directly;
   if cron goes through Cloudflare, challenge instead and keep CRON_SECRET):
   `(http.request.uri.path contains "/api/internal/")`

## 5. Rate limiting (free plan: 1 rule)
- One rule, per-IP, on the most-abused creation path, e.g.
  path contains `/api/registrations` or `/api/payments/bkash/create`,
  threshold ~20 requests / 10s → Block 10s (tune; backend Mongo per-account
  + per-IP limits remain the main defence).

## 6. Turnstile (free)
- Add Turnstile widget to registration, club/CR-DR apply, contact and upload
  forms; verify token server-side. Better than Bot Fight for forms.
  (Not in this zip — needs site/secret keys + form changes; do as next step.)

## 7. Cache rules
- Bypass cache: `/api/*`, `/dashboard*`, `/admin*`, `/login`, `/signup`.
- Cache static only: `/_next/*` n/a here; Vite `/assets/*` (already
  immutable via vercel.json), images/fonts with long TTL.
- Never cache authenticated HTML.

## 8. Transform Rule — origin lock header
- Rules → Transform Rules → Modify Request Header → Set static
  `x-origin-check` = same long random value as backend
  `ORIGIN_CHECK_SECRET`, when hostname is the API hostname.
- Verify: site works; direct Vercel origin URL returns 403 (except `/`
  and bKash callback, exempt by design).

## 9. Zero Trust Access (free ≤50 users) — optional admin gate
- If admin can live on its own hostname/path, put Cloudflare Access
  (email OTP / Google) in front of it: extra login before admin login.
  Test that API calls from the admin UI still pass.

## 10. Monitoring / incident
- Security → Events: review weekly. Enable email alerts (DDoS, origin errors).
- "Under Attack Mode": only during an active attack (challenges everyone).
- Keep: tested DB backups, admin Google MFA, dependency audit in CI,
  secret rotation schedule, Brevo keys per-account least privilege.

## CSP promotion (preview logic, in this zip)
- Enforced now (verified safe from code): `object-src 'none'`,
  `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`,
  `upgrade-insecure-requests`.
- Strict policy remains **report-only**: the upload endpoint and
  uploaded-image hosts are runtime-configured (`ASF_UPLOAD_*`), so enforcing
  the strict `connect-src`/`img-src` blind could break uploads.
- Preview steps: deploy preview → exercise login, registration, upload,
  payment, admin → read console violations → add exact upload/image hosts
  to the strict policy → rename
  `Content-Security-Policy-Report-Only` → `Content-Security-Policy`
  (keep the enforced baseline or merge) → redeploy → retest.
  Never add `'unsafe-inline'`/`'unsafe-eval'` to `script-src`.
