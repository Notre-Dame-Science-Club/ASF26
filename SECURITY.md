# Hardened build (23 Dec 2026, v2)

Not "impenetrable" — no deployable zip is. This is the max-defensive
configuration that stays safe to deploy without a live preview:

- Enforced CSP baseline (object/base/frame-ancestors/form-action locked)
  + strict CSP report-only until preview promotion (see
  CLOUDFLARE-SECURITY.md §CSP — upload hosts are runtime-configured).
- X-Frame-Options DENY, wider Permissions-Policy, no-store on
  /admin /login /signup /dashboard.
- Backend: x-powered-by off before routes, trust proxy explicitly false,
  exact-origin CORS, API CSP enforced, optional origin lock.
- Stray non-deploy artifacts removed (Python wheels, dist-test/) and
  gitignored — smaller supply-chain surface.
- Cloudflare free-tier config: CLOUDFLARE-SECURITY.md (WAF 5 rules,
  1 rate-limit rule, Turnstile, cache, DNSSEC/CAA/DMARC, origin lock).
- Brevo welcome + multi-key failover unchanged. No real secrets in zip.

Still required outside the zip: Cloudflare settings applied, Firebase
rules pasted, admin MFA, backups, preview test (login/register/upload/
payment/admin + CSP console), then strict-CSP promotion.

---

# ASF26 security hardening (23 Dec 2026)

Defensive config only, layered on the whole-site + Brevo welcome/failover
code. Nothing here needs a new dependency. Deploy to preview first.

## What changed

### Frontend (`asf-client/vercel.json`)
- **CSP report-only** added (the big gap). It allows only: own scripts +
  Google/Firebase auth hosts, Google Fonts, images/media over https,
  API + Firebase connect hosts, Google Maps / YouTube-nocookie frames.
  `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`.
  Report-only = browsers log violations, nothing breaks.
- Extra headers: COOP `same-origin-allow-popups` (Firebase sign-in popup
  still works), CORP `same-site`, `X-Permitted-Cross-Domain-Policies: none`,
  wider `Permissions-Policy`. Existing HSTS/nosniff/frame/referrer kept.
- `/assets/*` immutable cache (Vite hashed files), `/dashboard/*` noindex + no-store.
- `public/.well-known/security.txt` added (contact hello@asf26.ndscbd.net).

### Backend (`asf-backend/src/app.ts`, `src/middlewares/originCheck.ts`)
- API CSP enforced: `default-src 'none'; frame-ancestors 'none'` (API serves
  JSON/PDF, never pages), plus COOP/CORP/X-Permitted headers. Existing
  HSTS/nosniff/DENY/no-referrer/no-store kept.
- **CORS exact origins**: production always allows `https://asf26.ndscbd.net`
  plus exact `CLIENT_URL` entries; localhost only outside production;
  methods/headers pinned, preflight cached 600s. Never `*`.
- **Optional origin lock**: set `ORIGIN_CHECK_SECRET` (backend Vercel) and a
  Cloudflare Transform Rule adding header `x-origin-check: <same secret>` on
  asf26.ndscbd.net, and direct hits to the Vercel backend origin get 403
  (Cloudflare WAF/rate limits can no longer be bypassed). Unset = off, so
  code is safe to deploy before Cloudflare is configured. bKash callback and
  `/` are exempt (bKash calls the backend directly); everything else,
  including internal cron (own secret), must carry the header.
  ⚠️ Before enabling: confirm the frontend calls the API through the
  Cloudflare-fronted domain. If `VITE_API_URL` points straight at the Vercel
  origin, those calls will NOT carry the header and will 403 — route the API
  through Cloudflare first, or leave the lock off.
- urlencoded body limit pinned to 200kb (same as JSON).

### Already in the codebase (verified, kept)
- Per-account + per-IP Mongo-backed rate limits on registration, payments,
  uploads, applications, submissions, profile, receipts, verify, promo
  validate, bKash callback/create/check (`src/utils/rateLimit.ts`).
- `verifyToken` / `verifyAdmin` server-side auth, `x-powered-by` disabled,
  no-store on private API responses.

### Firebase rules skeletons (`docs/firebase-rules/`)
- Client uses Firebase Auth only (no direct Firestore/Storage found), so
  both skeletons are **deny-all** with commented owner-only examples.
  Paste into Firebase Console → Firestore/Storage → Rules only after
  reading them; test owner/other/admin/signed-out in the Rules Playground.
  Firebase web config in the bundle is public by design — rules are the lock.

## Rollout checklist
1. Deploy preview (client + backend). Browse login, registration, payment,
   upload, admin; check browser console for CSP report-only violations.
2. Fix any violation by adding the exact host to the right CSP directive —
   never add `'unsafe-inline'`/`'unsafe-eval'` to `script-src`.
3. Clean console → rename `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy` in `asf-client/vercel.json`, redeploy, retest.
4. Set backend env: keep existing vars; `CLIENT_URL=https://asf26.ndscbd.net`.
   Brevo vars unchanged (`BREVO_API_KEYS`, sender, window 1440).
5. Optional origin lock: Cloudflare Transform Rule + `ORIGIN_CHECK_SECRET`,
   then confirm site works and direct origin URL returns 403.
6. Firebase rules: apply deny-all skeletons if Firestore/Storage are unused.
7. Post-deploy checks: new Google account welcome once, old account none,
   repeat login no duplicate; one normal site mail still sends via Brevo.

## Not covered here
Live auth/IDOR/admin-role/upload/bKash-callback behaviour was not re-tested
(no credentials); rate limits and auth middleware were read, not exercised
against production. Admin MFA, dependency audit in CI and tested backups
remain operational steps.
