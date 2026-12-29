# HANDOFF.md: ASF 2026 build log

Running memory between AI accounts. Every account reads this file FIRST and appends to it LAST.
Plan: "ASF 2026 Master Build Plan v4" (PDF). Festival title (use exactly): **Notre Dame Annual Science Festival 2026 & 36th GKC**.

## How this repo is built

- Repo root = this folder. Two apps:
  - `asf-client/`: React 18 + Vite 5 + react-router-dom 6, plain CSS (`src/styles.css`, `src/styles/*.css`), Firebase Auth (Google sign-in) on the client. Static content in `src/data/*.js`.
  - `asf-backend/`: Express 5 + TypeScript + Mongoose 9 + firebase-admin (verifies Firebase ID tokens). Built with `tsup` into `dist/server.js`. Runs as a Vercel function (`server.ts` skips `listen()` when `VERCEL` is set).
- Database: MongoDB Atlas (text and URLs only, never files). Auth: Firebase Auth only (one system). Files: Hostinger via a new `asf-upload.php` (Step 4).
- Commands (run in each app folder): `npm install`, `npm run build`. Backend extras: `npm run typecheck` (tsc, see known issues), `npm run check:step0` (offline self-check, needs no database and no .env).
- Backend conventions (from Step 0): every response is `{ success, message?, data? }`; errors can carry a stable `code` (`AppError(message, status, code?)`); validate request bodies with `validate(zodSchema)` from `src/middlewares/validate.ts` (use `z.strictObject` to reject unknown fields); throw `AppError` or any error from async handlers: the single `errorHandler` (registered last in `app.ts`) turns it into JSON.
- Secrets: never commit `.env` files, never paste keys in chat. Env var NAMES only (see each `.env.example`).
- Delivery rule: zip WITHOUT `node_modules`, `dist`, `.env`, `.git`. Top-level folder in the zip is `ASF26-main/`.

---

## Log

### Step 0: Foundation and defect fixes | status: DONE

**Files added**
- `HANDOFF.md`
- `asf-backend/src/middlewares/validate.ts` (zod body validation, `validate(schema)`)
- `asf-backend/src/middlewares/errorHandler.ts` (the one central error handler)
- `asf-backend/src/utils/validationErrors.ts` (zod issues to `[{path, message}]`, VALIDATION_FAILED body)
- `asf-backend/scripts/step0-check.ts` (offline self-check, 11 checks)
- `asf-client/.gitignore`

**Files changed**
- `asf-backend/src/app.ts`: kebab-case mounts + old camelCase aliases, central error handler last, removed a stray `;;`.
- `asf-backend/src/models/application.model.ts`: `reviewedBy` and `reviewerEmail` no longer required (defect 1).
- `asf-backend/src/models/user.model.ts`: `studentClasses` is now Class 1 to Class 12 plus "Other" (defect 2). It is the only class list on the server.
- `asf-backend/src/config/db.ts`: `maxPoolSize: 5` (the module-level cached connection promise was already there).
- `asf-backend/src/utils/appError.ts`: optional `code`.
- `asf-backend/src/utils/sendError.ts`: sends `code` when set; handles ZodError; adds `DUPLICATE_ENTRY`, `VALIDATION_FAILED`, `INTERNAL_ERROR` codes (extra field only, status codes and messages unchanged).
- `asf-backend/src/modules/segments/segments.controller.ts`: added `getAllSegments`, `updateSegment`, `deleteSegment`, `deleteSubSegment` (see deviations).
- `asf-backend/package.json` + `package-lock.json`: added `zod` (^4), scripts `typecheck` and `check:step0`; lock file re-synced (see deviations).
- `asf-client/src/lib/AuthContext.jsx`: removed `console.log(user)` (defect 7).
- `.gitignore` (root), `asf-backend/.gitignore`: ignore `.env`, `.env.*` (keep `.env.example`), `dist` (defect 10).

**Files deleted (defect 9)**
- `asf-client/src/pages/Register.jsx`, `asf-client/src/lib/registrations.js`, `asf-client/src/pages/Notifications.jsx` (see deviations).

**New env vars (names only)**: none.

**New endpoints / route changes**
- `/api/referral-codes/*`, `/api/referral-records/*`, `/api/email-logs/*` are now mounted (what the client calls). Old `/api/referralCodes`, `/api/referralRecords`, `/api/emailLogs` still work as aliases (remove in Step 15). Express paths are case-insensitive, so `/api/referralcodes` also works.
- `GET /api/referral-codes/validate/:code` now answers JSON instead of 404 HTML. Its payload is still the old shape; Step 9 changes it to `{ valid, kind }` only.

**Scripts or migrations to run**: none. (Optional: `cd asf-backend && npm run check:step0`.)

**Decisions or deviations**
1. **Backend did not start at all in the received zip.** `segments.route.ts` registers `getAllSegments`, `updateSegment`, `deleteSegment`, `deleteSubSegment`, which did not exist in `segments.controller.ts`; Express threw "argument handler must be a function" on import. The services (`getAllSegmentsFromDB`, `updateSegmentIntoDB`, `deleteSegmentFromDB`, `deleteSubSegmentFromDB`) already existed, so I added the four thin controller wrappers in the same style as the others. No service logic was touched. Needed for "finished when" (server must boot).
2. **`Notifications.jsx` also deleted.** The plan lists `Register.jsx` and `lib/registrations.js`. A search showed `lib/registrations.js` was imported by `Register.jsx` AND by `pages/Notifications.jsx`; `Notifications.jsx` is not routed or imported anywhere and only used the localStorage mock (it linked to a `/register` route that does not exist). Deleted all three together.
3. **`asf-backend/package-lock.json` was out of sync** (lock had typescript 7.0.2, `package.json` pins 5.9.3, so `npm ci` failed). Re-synced with `npm install`; typescript is 5.9.3 again. Vercel is unaffected if it uses `npm install`.
4. **Root `.gitignore` had `dev`, `scripts`, `test`** (matching any folder with that name at any depth, and `zip_up.py` honours this file). That would silently drop `asf-backend/scripts/` (used from this step: seed script in Step 8, `clear-application-photos` in Step 15). Anchored them to the repo root (`/dev`, `/scripts`, `/test`). Root-level `scripts/` is still ignored as before.
5. Added `dist` to the ignore files (plan item 8 wants zips without it; Vercel builds it itself). If a human sees a Vercel deploy fail because `dist` is missing from git, tell the next account.
6. Did not apply `validate()` to any existing route (would change behaviour). Only body validation is built; query/params validation can be added when a step needs it (Express 5 `req.query` is read-only, so store parsed values in `res.locals`).
7. `sendError` message for unexpected errors is unchanged; the central handler uses "Something went wrong" only for errors that reach it without a handler-specific message.

**Known issues**
- `npm run typecheck` (tsc, stricter than `tsup`, which does not type-check) reports 3 PRE-EXISTING errors I did not touch because fixing them changes behaviour or needs a design decision:
  - `emailLogs.service.ts(119)`: `errorMessage = undefined` under `exactOptionalPropertyTypes`. Harmless at runtime.
  - `payments.service.ts(76)`: compares `registration.paymentStatus === "paid"`, but the enum is `pending | rejected | not_required | verified`. So the "already paid" check can never fire. Decide in Step 12 (payments) what it should check.
  - `segments.service.ts(512)`: `SubSegment.create(data)` type mismatch on `feeMode`. Harmless at runtime; Step 10 reworks SubSegment.
- `applications.service.ts` `getAllApplicationsFromDB` calls `.populate("reviewedBy", ...)` but `reviewedBy` is a plain string without `ref`. Not changed (no behaviour change allowed); Step 8 replaces this list.
- `asf-client/src/pages/Apply.jsx` (old generic apply page) is not routed and still calls the old `POST /api/applications`. Left for Step 6, which replaces it and retires that endpoint.
- `check:step0` prints a few Mongoose "buffering timed out" and "unexpected" stack traces on purpose (no database exists in that script). Look for the final line "All 11 checks passed."
- Not tested here (no database, no Firebase project in the build environment): real MongoDB writes (creating a Class 3 profile and an Application end to end), real Google sign-in, real token verification. Schema-level validation of both was checked offline.

**What a human must test (after S1 to S3 are done and both apps are deployed)**
1. Sign in with Google, create a profile with **Class 3** (client already offers Class 1 to 12). It should save.
2. Open `https://<backend>/api/referral-codes/validate/abc` in a browser: you should get JSON (e.g. `{"success":true,...}`), not an HTML 404 page.
3. Existing participant flow still works: sign in, profile, dashboard, register for an event.
4. Browser console no longer prints the signed-in user object.

**What the next step needs to know (Step 1)**
- Use `AppError(message, status, code)` with codes such as `PORTAL_NOT_OPEN` / `PORTAL_CLOSED`; the error handler already forwards `code`.
- Use `validate(z.strictObject({...}))` for new endpoints.
- `verifyAdmin` still checks `User.role === "admin"` (unchanged). Step 1 replaces it with the `admin_users` allow-list.
- Put new scripts in `asf-backend/scripts/` (tracked now). Run TypeScript scripts with `tsx`, as `check:step0` does.
- `app.ts` must keep `app.use(errorHandler)` as the LAST `app.use`. Add new routers above it.
- `env.ts` throws at import if `MONGODB_URI` or any `FIREBASE_*` var is missing; for offline scripts see how `scripts/step0-check.ts` sets throw-away values in memory.

### Step 1: Admin identity, settings, portal control, audit (API) | status: DONE (backend only)

**Files added** (all under `asf-backend/`)
- `src/models/adminUser.model.ts` (collection `admin_users`: email unique, role super|editor|viewer, createdBy)
- `src/models/settings.model.ts` (collection `settings`, ONE document, key `main`; portals, fest, contact, socials, crdr.photoRequired, selection targets; also stores `certificate`, `generalFee`, `media` blocks for Steps 9 and 14, not exposed yet)
- `src/models/auditLog.model.ts` (collection `audit_logs`, indexes on `at` and `entityType`+`at`)
- `src/utils/portalState.ts` (pure `getPortalState(portal, now)` and `computePortalChange(current, action, now)`)
- `src/utils/audit.ts` (`audit(actorEmail, action, entityType, entityId, before, after)`; a failed log write is only logged to the console, it never fails the admin's change)
- `src/middlewares/requirePortalOpen.ts`
- `src/modules/admin/` : `adminAccess.ts` (bootstrap + role lookup), `admin.route.ts`, `admin.controller.ts`, `admin.validation.ts`
- `src/modules/settings/` : `settings.service.ts`, `settings.validation.ts`, `public.route.ts`
- `src/modules/me/me.route.ts`
- `scripts/step1-check.ts` (offline, 24 checks), `scripts/set-portal.ts` (CLI to open/close/schedule a portal, see below)

**Files changed**
- `src/middlewares/verifyAdmin.ts`: now the `admin_users` allow-list; also accepts old `User.role === "admin"` as super (transition, removed in Step 15). Adds `requireRole(...roles)` (super always passes) and `createVerifyAdmin(resolver)` (for tests).
- `src/app.ts`: mounts `/api/portals`, `/api/settings`, `/api/me`, `/api/admin` (above the error handler, which is still last).
- `src/modules/users/users.route.ts`: `POST /api/users` now has `requirePortalOpen("participant")` after `verifyToken`.
- `src/modules/registrations/registrations.route.ts`: `POST /api/registrations` same gate.
- `src/config/env.ts`: `admin_bootstrap_emails` from `ADMIN_BOOTSTRAP_EMAILS`.
- `.env.example`, `package.json` (scripts `check:step1`, `portal`).

**New env vars (names only)**: `ADMIN_BOOTSTRAP_EMAILS` (comma separated Google emails of the first super admins; add it in Vercel, backend project).

**New endpoints** (all JSON `{ success, message?, data? }`)
- Public: `GET /api/portals` -> `data: { serverTime, portals: { crdr, club, participant } }`, each `{ state: coming_soon|open|closed, opensAt, closesAt, message }`. Header `s-maxage=30, stale-while-revalidate=30`.
- Public: `GET /api/settings/public` -> v2 keys `registrationOpensAt`, `registrationClosesAt`, `registrationOpenGlobally` (= participant state is not `closed`), `festStartAt`, `festEndAt`, plus `title, venue, datesText, contact, socials`. Header exactly as the plan (`s-maxage=60, stale-while-revalidate=300`). The existing client hook `useFestSettings` already reads these keys.
- Auth: `GET /api/me/portals` -> `{ participant: boolean, crdr: null, club: null, admin: role|null }` (crdr/club stay null until Steps 6 and 7).
- Admin (every `/api/admin/*` route is behind `verifyToken` + `verifyAdmin` at router level, including unknown paths):
  - `GET /api/admin/me` (any admin) -> `{ email, role, legacy }`
  - `GET/POST /api/admin/admins`, `PATCH/DELETE /api/admin/admins/:id` [super]. Body `{ email, role }` / `{ role }`. Refuses removing yourself and removing or demoting the last super admin.
  - `GET /api/admin/settings` (any admin), `PATCH /api/admin/settings` [super]. Patchable: `fest.{startAt,endAt,venue,datesText}`, `contact.{email,phone,whatsapp}`, `socials.{facebook,instagram,youtube,linkedin,website}`, `crdr.photoRequired`, `selection.{crdr,club}`. The festival `title` is deliberately NOT editable (plan: exact title everywhere). Start must be before end.
  - `PATCH /api/admin/portals/:key` [super], `key` = `crdr|club|participant`. Body is one of (dates are ISO 8601 WITH offset, e.g. `2027-02-01T10:00:00+06:00`; `message` is optional on every action, max 200 chars):
    - `{ action: "open", closesAt?: ISO|null }` omitted = keep a future end / clear a past one; `null` = no end date
    - `{ action: "close" }`
    - `{ action: "extend", closesAt: ISO }` later than now; while open it must also be later than the current end; a closed portal is reopened; refused (409 `PORTAL_ACTION_INVALID`) while still "soon" or open with no end date
    - `{ action: "schedule", opensAt: ISO, closesAt?: ISO|null }` opensAt in the future; status stays `coming_soon`
    - `{ action: "reset", confirm: true }` back to soon, dates cleared (message kept)
    - `{ action: "message", message: string|null }`
  - `GET /api/admin/audit?page&limit&entityType&actorEmail` [super, editor]. Lists are `data: { items, page, limit, total }` (limit max 100). Use this shape for every later list.
- Gate errors: `403 { code: "PORTAL_NOT_OPEN" }` (still soon) or `403 { code: "PORTAL_CLOSED" }`. Admin errors: `ADMIN_REQUIRED`, `ADMIN_READ_ONLY`, `ADMIN_FORBIDDEN`, `LAST_SUPER_ADMIN`, `CANNOT_REMOVE_SELF`, `ADMIN_EXISTS`, `INVALID_DATE`, `PORTAL_ACTION_INVALID`.

**Scripts or migrations to run**
- No migration. The settings document is created automatically on the first request that needs it (all three portals `coming_soon`, festival 18 Mar 2027 00:00 to 20 Mar 2027 23:59:59 +06:00).
- `npm run check:step1` (offline). `npm run portal -- participant open` etc. (needs the backend env in `.env` or your shell, never prints it; see the header of `scripts/set-portal.ts`).

**Decisions or deviations**
1. **Role rules also apply to the OLD admin routes.** `verifyAdmin` itself now makes `viewer` read-only (GET/HEAD only) and stops `editor` from calling DELETE, because old routes (registrations status, segments, payments, submissions...) use `verifyAdmin` alone and would otherwise let a viewer change data. Later steps: do not use DELETE for editor-allowed actions (use PATCH/POST for soft delete); hard delete is super only.
2. **Settings PATCH is super only; settings GET is any admin; audit GET is super and editor.** The plan only fixed "super only" for portals. Change in `admin.route.ts` if wrong.
3. **No in-process cache** for the portal gate. Each gated request reads the settings document once (cheap, by unique key) so a Close now takes effect immediately on the server. Public GET endpoints use HTTP cache headers only.
4. **Bootstrap**: `ADMIN_BOOTSTRAP_EMAILS` are upserted as super with `$setOnInsert` on the first admin check of each server instance (never changes an existing role). Consequence: removing a bootstrap admin on screen while the email is still in the env variable brings them back on the next cold start. Remove the email from the env variable too.
5. **`schedule` on an open or closed portal** puts it back to `coming_soon` (the plan says status stays coming_soon). The admin UI confirm dialog must say that the public sees "soon" again.
6. **Handlers are plain async functions** (no try/catch): Express 5 forwards thrown errors to the central error handler.
7. Old `/api/applications` router calls `verifyToken` for everything and was left untouched (Step 6 retires it).

**Known issues**
- Same 3 pre-existing `npm run typecheck` errors as Step 0 (no new ones). Both `npm run build` pass; `check:step0` (11) and `check:step1` (24) pass.
- `check:step1` prints one "Something went wrong Error: db down" line on purpose (tests that the gate fails closed).
- NOT tested here (no MongoDB, no Firebase project): real reads/writes of settings, admin_users, audit_logs; real token verification; the bootstrap upsert; the unique-index race on first settings creation. Only schemas, state logic, middleware order and role rules were tested offline.

**IMPORTANT BEFORE DEPLOYING STEP 1**
- All three portals start as "soon", so as soon as this backend is live, **new participant sign-ups (profile creation) and new event registrations are refused (403 PORTAL_NOT_OPEN)** until the participant portal is opened. Existing users can still log in and see their dashboard. The admin panel UI arrives in Step 2, so until then open it with: `cd asf-backend && npm run portal -- participant open` (run on your computer with the backend env set), or by `PATCH /api/admin/portals/participant` with an admin token.
- Set `ADMIN_BOOTSTRAP_EMAILS` in Vercel before using any `/api/admin` route.

**What a human must test** (after Step S1 to S3 and a deploy)
1. With `ADMIN_BOOTSTRAP_EMAILS` set to your Google email: signed in, `GET /api/admin/me` returns `role: "super"`; a different Google account gets 403 `ADMIN_REQUIRED`.
2. All portals soon: creating a profile and registering for an event answer 403 `PORTAL_NOT_OPEN`. After `participant open`: both work again.
3. `GET /api/portals` shows the three states; after a change it follows within about a minute.
4. Schedule a portal 2 minutes ahead: it flips to `open` by itself (no deploy, no script). Close it: submissions answer `PORTAL_CLOSED`. Extend it: it reopens.
5. Every change appears in `GET /api/admin/audit` with who, before and after.
6. Add an `editor` and a `viewer` via `POST /api/admin/admins`; the viewer cannot PATCH anything, the editor cannot DELETE or open/close a portal.

**What the next step needs to know**
- Step 2 (admin UI) calls exactly the endpoints above. `GET /api/admin/settings` returns portal views with `state` (effective, computed on the server) and `serverTime`; the UI should show `state`, not recompute it. Send dates as ISO with offset; show them in Asia/Dhaka.
- Step 3 (mail) and later: use `audit()` for admin changes, `requireRole(...)` for role checks, `requirePortalOpen("crdr" | "club")` for the application endpoints in Steps 6 and 7, `res.locals.adminRole` for the current role.
- `GET /api/me/portals` must be extended in Steps 6 and 7 to fill `crdr` and `club` (`{ status, code, type }`).
- The client was not changed in this step.

### Notes for later steps
- (Step 1) Step 15: remove the `User.role === "admin"` fallback in `adminAccess.ts` and the Settings blocks nobody uses.
- (Step 1) Step 5: `usePortals()` should read `GET /api/portals` (`data.portals`, plus `data.serverTime` to correct a wrong device clock for countdowns).
- (Step 1) Step 9: `GET /api/referral-codes/validate/:code` and the old referral routes still use the plain `verifyAdmin`; add `requireRole` where needed.

### Step 2: Admin panel shell, Portals and Settings screens | status: DONE (frontend), build and live test pending
Added from the Step 2 branch (it was built without Step 1): asf-client/src/admin/**, src/styles/admin.css, public/robots.txt, scripts/, App.jsx, package.json, vercel.json. New env vars and endpoints: none.
Checked against the real Step 1 API and fixed: Reset now sends confirm:true; contact "address" (rejected by the API) replaced by whatsapp; dates text limit 80 and phone limit 30. This replaces the old "Assumed API contract".
Open: portal cards should be checked to show the server's effective `state`; Settings has no website, photoRequired or selection target fields.

### Step 3: Mailer, templates, email queue and log | status: PARTIAL (3a to 3c written, 3d NOT done, builds NOT run)
Added: asf-backend/src/mail/*, models/emailTemplate.model.ts, modules/internal/internal.route.ts, scripts/step3-check.ts (passed), .github/workflows/email-sweep.yml. Changed: app.ts (merged with Step 1), emailLog.model.ts, package.json, .env.example.
Env vars: MAIL_PROVIDER, MAIL_FROM, MAIL_FROM_NAME, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, RESEND_API_KEY, APP_URL (unused), CRON_SECRET; GitHub secrets EMAIL_SWEEP_URL, CRON_SECRET.
Endpoint: POST /api/internal/email-sweep. No migrations.
Decisions: recipient field stays recipientEmail; message/emailType optional; templates seeded on first use; approval keys _cr/_dr/_club; retry delays 5, 10, 20, 40 minutes.
Known issues: new packages not installed, package-lock not updated, type check and delivery untested. No email is hooked to any event.
Next (3d, now unblocked): email log screen with filters and retry (attempts 0, status pending, nextAttemptAt now), template editor with preview, variable chips and "send test to me", sidebar "Communication" link. Use requireRole and audit(); sanitise edited bodyHtml on the server.

### Step 3d: Email admin screens | status: CODE WRITTEN, builds NOT run (Step 3 not verified)
Added: asf-backend/src/modules/admin/adminEmail.controller.ts, asf-client/src/admin/pages/Emails.jsx. Changed: admin.route.ts, mail/templates.ts, navItems.js, AdminApp.jsx.
Endpoints (super and editor): GET /api/admin/emails; POST /api/admin/emails/retry-failed and /:id/retry; GET /api/admin/email-templates; PATCH /:key; POST /:key/preview and /:key/test.
New env vars and migrations: none.
Decisions: templates are edited as plain text and the server builds the HTML; test sends limited to 10 per admin per hour; test uses the saved template; the composer stays in Step 12.
Known issues: npm install fails here (no network), so no build or type check; screens and delivery untested; template filter needs the exact key; screen styling is basic.
Next: run both builds and fix errors before Step 4.

### Step 4: Shared building blocks | status: PARTIAL (geography, validators, uploads, counters done; form kit NOT done; builds NOT run)
Added: hostinger/{asf-upload.php, asf-config.example.php, README.txt}; backend utils/{bdGeo,validators,uploadRules}.ts, models/counter.model.ts, modules/uploads/uploads.route.ts, scripts/step4-check.ts; client data/bdGeo.js, lib/{validators,upload}.js.
Changed: app.ts, package.json (check:step4), .env.example, client lib/api.js (request is now exported).
Env vars: ASF_UPLOAD_SECRET, ASF_UPLOAD_ENDPOINT_URL, ASF_UPLOAD_BASE_URL. Endpoint: POST /api/uploads/ticket -> { endpoint, ticket }. No migrations.
Decisions: the API returns the upload address, so the client needs no new env var; isStorageUrl is server-only; 20 tickets per account per hour; non-JPEG images are sent as WebP; photo/logo tickets need that portal open.
Known issues: step4-check passed; PHP never executed (no PHP here); no type check or build (no packages, no network), also still pending from Step 3; a ticket can be reused until it expires (10 min); submission_file needs sign-in only (Step 12c should check the registration).
Left: item 4, the form kit in asf-client/src/components/form/ (Field, TextField, SelectField, TextArea with counter, RadioField, CheckField, ImageField, FormSteps, ErrorSummary, SuccessCard) and its temporary demo route, removed afterwards.
Next: run both builds, then finish the form kit before Step 6. Step 6 uses nextCode(), isStorageUrl(), normalizeBdPhone(), uploadImage().

### Deployment fixes (live debugging, 9 December 2026) | status: DONE, live
Changed (backend): emailLogs.service.ts, payments.service.ts, segments.service.ts (Vercel type errors; payment status "paid" corrected to "verified"); app.ts (every /api request awaits dbConnect), config/db.ts (serverSelectionTimeoutMS 8000), server.ts ("./app.js"; no process.exit on Vercel); package.json (firebase-admin pinned to 13.10.0).
DO NOT upgrade firebase-admin to 14: it crashed on Vercel with ERR_REQUIRE_ESM (jwks-rsa / jose).
Verified by the user: backend answers, Google sign-in works, /admin opens as super admin.
Not yet tested: profile creation (participant portal still "soon"), email delivery, uploads.
Missing from the GitHub repo (add from the Step 4 zip): hostinger/ (3 files), .github/workflows/email-sweep.yml, asf-backend/.env.example, both .gitignore files, this HANDOFF.md.
To delete: asf-client/src/pages/Register.jsx, pages/Notifications.jsx, lib/registrations.js, asf-client/dist.
Next: finish Step 4 item 4 (form kit), then Step 5. (Done below.)

### Step 4 (completion): form kit + housekeeping | status: DONE (builds pass, browser-tested with a mocked API)
Added (client): `src/components/form/` {Field, TextField, SelectField, TextArea (char or word counter), RadioField (chips), CheckField, ImageField, FormSteps + StepActions, ErrorSummary, SuccessCard, index.js}, `src/styles/form.css`, `src/lib/formErrors.js` (fieldId, errorsFromApi, countWords).
Changed: `lib/api.js` (errors now carry `err.code` and `err.errors`; new `publicRequest`, `getPortals`, `getMyPortals`), `lib/upload.js` (exports `UPLOAD_LIMIT_MB`).
Housekeeping: restored root + client + backend `.gitignore` (.env, dist, anchored /scripts), recreated `asf-backend/.env.example` (names only), deleted `Register.jsx`, `Notifications.jsx`, `lib/registrations.js`, `dist`. The temporary demo route was removed.
How to use the kit (Step 6/7): `import { TextField, ... } from '../components/form/index.js'`. Controls call `onChange(value)`. Use `<form noValidate>`, validate per step, keep `errors = { fieldName: message }`, render `<ErrorSummary errors focusKey />` and bump `focusKey` after a failed Next/Submit. Server field errors: `setErrors(errorsFromApi(err))` (field `name` must equal the API path). `ImageField` uploads at once and gives the Hostinger URL; pass `onBusyChange` to disable Submit. Required = visible *, never the browser's `required`.
Known: Hostinger files (`hostinger/`) and `.github/workflows/email-sweep.yml` were NOT in the zip received this time; they are not recreated here (the user's tested copies are the source of truth). Add them back to the repo if missing.

### Step 5: Navbar menus, home registration section, login chooser, portal routes | status: DONE
Added (client): `lib/portals.js` (pure helpers: state display rule, copy, dashboard list), `lib/usePortals.js` (one shared GET /api/portals, refresh every ~45 s while used, server-clock offset, re-render at the next opening/closing time, safe "unknown" fallback), `components/portal/{StatusTag,PortalGate,PortalCards (+PortalLinks),PortalRoute}.jsx`, `components/nav/NavMenu.jsx`, `pages/join/{JoinCrDr,JoinClub}.jsx` (TEMPORARY), `pages/portal/{LoginPortal,PortalDashboard}.jsx` (PortalDashboard is a PLACEHOLDER), `styles/portals.css`, `public/img/portals/{cr-dr,club-partner,participant}.jpg` (+README), `scripts/check-portals.mjs` (`npm run check:portals`).
Changed: `App.jsx` (6 new routes), `Navbar.jsx`, `Home.jsx` (cards right after the hero, hero button = "Register now" scrolling to #join, compact links under the orbit), `Footer.jsx` (3 portal links), `Signup.jsx` (PortalGate), `HowToJoin.jsx`, `data/site.js` (FAQ), `lib/AuthContext.jsx` (adds `memberships`, `membershipsLoading`, `membershipsError`, `refreshMemberships`; `loading`/profile logic unchanged), `GoogleButton.jsx` (`redirectTo`, default /dashboard).
Backend: no change (GET /api/portals and GET /api/me/portals from Step 1 are used as they are). New env vars: none. New endpoints: none.
Behaviour: Sign up / Login are menus (3 items, Soon/Open/Closed tags, keyboard, Escape, outside click, route change, inline groups in the mobile hamburger). Signed in: one role = plain Dashboard button to that dashboard (none known = /dashboard as before), several = Dashboard menu. `/login/cr-dr` and `/login/club-partner` go to the portal dashboard; `PortalRoute` never sends anyone to /setup and shows "No CR & DR application found" + Apply button. `/signup` shows the gate card while the participant portal is soon/closed.
Decisions: (1) the page shows the server's state but applies the same date rule to the dates it has, so a scheduled opening shows without reload; the server still decides every submission. (2) Unknown (API down) = neutral cards with working links. (3) Placeholder pictures are generated artwork, not photos: the club must replace them (same file names). (4) Times on cards are Asia/Dhaka.
Notes for later steps: Step 6/7 replace `JoinCrDr`/`JoinClub` (keep `PortalGate` around the form, `id="apply"`) and fill `PortalDashboard`; `GET /api/me/portals` must return `crdr`/`club` as `{status, code, type}` (the placeholder reads `status`). `ProfileSetup` does not check the participant portal: someone with no profile who logs in while it is "soon" fills the form and then gets 403 PORTAL_NOT_OPEN. Consider a PortalGate there (Step 10).
Known issues: `npm run check:step0` and `check:step1` now fail offline ("500 !== 401") because the live fix "every /api request awaits dbConnect" runs before auth; backend untouched in this step. Step 3, 3d and 4 checks pass.
Tested here (headless Chrome, mocked API and Firebase stubs): cards in all states, menus (keyboard, touch, 360 px, no horizontal scroll), gates incl. countdown and clock skew, fallback, signed-in role cases, redirects, form kit (errors, focus, upload progress, 44 px targets). NOT tested: real Google sign-in, real API, 768 px layout by eye.
What a human must test: sign in as a Google account with no profile and open /login/cr-dr (must show "No CR & DR application found", not /setup); open and close each portal in /admin and watch the home cards and menu tags change within about a minute; existing participant sign-up, profile and dashboard still work when the participant portal is open.

### Step 6: CR & DR application | status: DONE (6a, 6b, 6c, 6d all coded; builds pass; NOT tested against a real database or real Google sign-in)

**Files added (backend, `asf-backend/`)**: `src/modules/applications/{crdr.validation.ts, crdr.service.ts, crdr.route.ts}`, `src/utils/rateLimit.ts` (`limitPerAccount(name, max, windowMinutes)`, Mongo-backed, works on serverless), `scripts/step6-check.ts` (`npm run check:step6`, 24 schema checks).
**Files changed (backend)**: `src/models/application.model.ts` (rewritten, see below), `applications.route.ts`, `applications.controller.ts`, `applications.service.ts`, `applications.interface.ts` (old create code removed), `src/modules/me/me.route.ts`, `package.json`.
**Files added (client, `asf-client/src/`)**: `data/crdrContent.js` (Appendix A text, verbatim), `lib/crdrForm.js` (constants, validation, payload, sessionStorage draft; checked by `npm run check:crdr`, 15 checks), `components/crdr/{CrdrApply, CrdrForm, ApplicationCard, StickyApply, PageTitle}.jsx`, `components/crdr/scrollToApply.js`, `styles/crdr.css`, `scripts/check-crdr.mjs`.
**Files changed (client)**: `pages/join/JoinCrDr.jsx` (full landing page), `pages/portal/PortalDashboard.jsx` (CR/DR application card; club is still a placeholder), `lib/api.js` (`submitCrdrApplication`, `getMyCrdrApplication`; removed `createApplication` and `getMyApplications`), `package.json` (`check:crdr`).
**Files deleted**: `asf-client/src/pages/Apply.jsx` (old unrouted generic apply page).

**New env vars**: none. **Migrations**: none (new indexes are created by Mongoose on first start; see known issues).

**New endpoints**
- `POST /api/applications/crdr` (verifyToken, requirePortalOpen("crdr"), 5 tries per account per hour, zod body). 201 -> `data: { applicationCode, name, position, institution, status: "pending" }`. Errors: 403 `PORTAL_NOT_OPEN` / `PORTAL_CLOSED`, 409 `ALREADY_APPLIED`, 400 `VALIDATION_FAILED` with `errors: [{path, message}]` (path = field name), 429 `RATE_LIMITED`.
- `GET /api/applications/crdr/mine` (verifyToken, works in every portal state) -> `data: {...} | null`. Returns code, position, name, email, institution, division, district, status, photoUrl, submittedAt. Never returns notes, score or reason.
- `POST /api/applications` now answers `410 GONE` (plan D9). The old `GET /api/applications/me`, admin list and `PATCH /:id/status` still exist until Step 8.
- `GET /api/me/portals` now fills `crdr: { status, code, type }` (`code` = the APPLICATION ID such as CR-26-00001, not the promo code). `club` is still null (Step 7).

**Request body (flat, strict: unknown fields are rejected)**: `position` cr|dr, `fullName`, `phone` (stored as 01XXXXXXXXX), `whatsapp|null`, `facebookUrl`, `photoUrl|null` (must pass `isStorageUrl(..., "crdr_photo")`; required unless `settings.crdr.photoRequired` is false), `institutionName`, `institutionType` School|College|University, `classLevel`, `group`, `district`, `hasVolunteered` (bool), `experienceDescription|null`, `hasEventExperience` (bool), `reachBand` (`below_50|50_100|100_200|200_500|500_plus`), `promotionPlan` 30-1500, `motivation` 20-1500, four `consent*` = true. DR only: `division` (7 divisions, never Dhaka), `drParticipationPlan` 20-1500. CR must send neither. A CR district must be in Dhaka Division; a DR district must belong to the chosen division.

**Data model (Application)**: now has `portal` (crdr|club), `applicationCode` (unique), statuses `pending|shortlisted|waitlisted|approved|rejected`, top-level `division, district, institutionName, reachBand, photoUrl, logoUrl, clubEmail` (for filters), `profile` (everything else the person typed: phone, whatsapp, facebookUrl, institutionType, classLevel, group, hasVolunteered, experienceDescription, hasEventExperience, promotionPlan, motivation, drParticipationPlan), `consents` (four true flags + `acceptedAt`), `review { score, notes, reason, reviewedBy, reviewerEmail, reviewedAt, history[] }` (first history row = pending), `recognition {...}`. Indexes: unique (firebaseUid, portal), unique (email, portal) (both partial: only rows that have `portal`), unique `applicationCode`, partial unique `clubEmail` for the club portal, plus review filters. The old flat `reviewedBy/reviewerEmail/reviewedAt` fields were kept only because the old status route still writes them.

**What happens on submit**: settings read (photo rule) -> duplicate check -> `nextCode("CR"|"DR")` -> save (a unique-index race also answers 409) -> in-app Notification (`type: "application"`) -> `enqueueEmail("crdr_submitted")` to the applicant. A notification or email failure is only logged, it never fails a saved application.

**Client behaviour**: `/join/cr-dr` follows Appendix A in order: hero, CR/DR cards, distinction, five numbered benefits plus the performance box, duties in three separate groups (Common / DR only / CR only), eligibility columns, final CTA, then `#apply`. The form area (`CrdrApply`) checks in this order: already applied (summary + timeline, any portal state) -> `PortalGate` Soon/Closed card -> Google sign-in button (`redirectTo="/join/cr-dr#apply"`, never creates a participant profile) -> stepper form. Position is chosen first (changing it clears division/district/DR answer), then 4 steps: Personal, Academic, Experience and motivation, Commitment. Per-step validation, ErrorSummary with links, live word counter (100-150 recommended, soft), photo picker (10 MB chosen, shrunk by `lib/upload.js`), draft in sessionStorage (never the photo), double-submit guard, Submit disabled while the photo uploads, server field errors shown beside the fields (jumps to the right step). Confirmation = `SuccessCard` exactly as plan 5.3. Sticky bar is mobile only (<= 760 px), appears after the hero leaves the screen, hides while `#apply`, `#crdr-cta` or the footer is visible, and is hidden when the portal is closed. `/cr-dr/dashboard` shows the application card with the status timeline.

**Decisions or deviations**
1. `classLevel`: School must be `Class 1`..`Class 12`; College and University accept free text up to 40 characters (the plan says "Class 1 to 12, or University year/level (text)"; degree colleges need text).
2. `reachBand` is stored as a key (see above), labels live in the client (`REACH_OPTIONS`). Step 8 filters use the keys.
3. `motivation` and `drParticipationPlan` have a 20 character minimum and 1500 maximum (the plan only gives the hard limit); the word range 100-150 is a soft guide.
4. Hero label "RECRUITMENT OPEN | NDSC 2026" is shown as the club wrote it even when the portal is still Soon; the gate card below explains the real state.
5. Hero visual = the NDSC logo plus a grid of the eight divisions (Dhaka marked CR in red, the seven others marked DR in amber). The amber (#f7cf74) is the same one the "Soon" tag already uses. No stock imagery was added.
6. Institution name is free text with suggestions from `GET /api/institutions?search=` (a datalist); it does NOT create institution rows.
7. `photoUrl` and `profile.*` are plain values from the zod-parsed body, so the stored data is exactly what the schema allows.

**Known issues / not tested**
- Never run against a real MongoDB, Firebase or the Hostinger PHP: real submit, 409 on a second application, index creation, email delivery and the photo upload need a human test (list below). Offline only: zod schema (24 checks), form logic (15), builds, typecheck (0 errors), SSR render of the form and card, headless Chrome render of `/join/cr-dr` at 360 and 1280 px with a mocked `/api/portals` (no horizontal scroll, 2 role cards, 5 benefits, 3 duty groups, sign-in button). The signed-in form was NOT driven in a browser.
- `check:step0` and `check:step1` still fail offline ("500 !== 401") because of the live "await dbConnect for every /api request" fix (unchanged since Step 5).
- If an `applications` collection with old rows exists in the live database, the new unique `applicationCode` index cannot be built when old rows lack the field. Old creates always failed (defect 1), so it should be empty; if index creation errors in the Vercel logs, delete the old documents.
- The hero heading is size-tuned with the real Big Shoulders font in mind; with the fallback font a very narrow window may break "REPRESENTATIVE" onto two lines.

**What a human must test (portal crdr OPEN, Google account with no participant profile)**
1. Open `/join/cr-dr`, sign in from the form area: you stay on the page, no `/setup` redirect. Submit a CR from a Dhaka district with a photo (try a 8-10 MB phone photo): confirmation shows CR-26-00001, and `email_logs` has a `crdr_submitted` row.
2. Submit a DR from Sylhet: DR-26-00001. A DR can not pick Dhaka in the dropdown; forcing `division: "Dhaka"` with curl answers 400.
3. Reload the page: the form is replaced by your application card; a second POST answers 409 `ALREADY_APPLIED`.
4. Set the portal to soon/closed in /admin: no form, direct POST answers 403 `PORTAL_NOT_OPEN` / `PORTAL_CLOSED`; the applicant still sees their card and dashboard.
5. `/login/cr-dr` -> `/cr-dr/dashboard` shows the card. `GET /api/me/portals` has `crdr: {status:"pending", code:"CR-26-00001", type:"cr"}`.
6. Check the page at 360, 768 and 1280 px, keyboard only, and the sticky mobile bar.

**What the next step needs to know**
- Step 7 (club): copy the pattern in `crdr.{validation,service,route}.ts`; mount it in `applications.route.ts` next to `/crdr`; extend `me.route.ts` for `club` (same query with `portal: "club"`); reuse `CrdrApply` (already-applied -> gate -> sign-in -> form) and `ApplicationCard` (it says "Campus/Divisional Representative"; make the heading a prop) and fill the club branch of `PortalDashboard.jsx`. `ImageField purpose="club_logo"` already works.
- Step 8 (review): new data lives in `profile`, `review`, `consents`; `review.history[0]` is the initial pending row. The old `updateApplicationStatusIntoDB` and `getAllApplicationsFromDB` (it still calls `.populate("reviewedBy")` on a plain string) must be replaced. `referralCode.service` still uses `referralType = applicationType` (`cr|dr|club_partner`); Step 9 adds `kind` (crdr|club).
- `limitPerAccount` is ready for other endpoints (Step 15 wants it on promo validation, profile creation and email endpoints).

### Step 7: Club Partner application | status: DONE (7a, 7b, 7c all coded; both builds pass; NOT tested against a real database, real Google sign-in or the Hostinger PHP)

Note on the request: the prompt said "Step 7 (CR & DR application) ... sub-steps 6a to 6d". Step 6 was already DONE, and the plan's Step 7 is the Club Partner application (7a to 7c), so Step 7 as written in the plan was built. Nothing of Step 6 was redone.

**Files added (backend, `asf-backend/`)**: `src/modules/applications/{club.validation.ts, club.service.ts, club.route.ts}`, `scripts/step7-check.ts` (`npm run check:step7`, 36 schema checks).
**Files changed (backend)**: `src/modules/applications/applications.route.ts` (mounts `/club`), `src/modules/me/me.route.ts` (`club` filled), `src/models/application.model.ts` (new top-level `clubName`), `package.json` (script `check:step7`).
**Files added (client, `asf-client/src/`)**: `data/clubContent.js` (Appendix B verbatim + hero, how it works, CTA, consent, done text), `lib/clubForm.js` (constants, validation, payload, sessionStorage draft; `npm run check:club`, 16 checks), `components/club/{ClubApply, ClubForm, ClubCard}.jsx`, `styles/club.css`, `scripts/check-club.mjs`.
**Files changed (client)**: `pages/join/JoinClub.jsx` (full landing page, replaces the temporary one), `pages/portal/PortalDashboard.jsx` (club branch now shows the club application card; also shows "No application found" instead of an endless "Loading" when there is none), `components/crdr/StickyApply.jsx` (new props `heroId`, `ctaId`, `portal`; defaults keep the CR/DR page unchanged), `lib/api.js` (`submitClubApplication`, `getMyClubApplication`), `package.json` (`check:club`).

**New env vars**: none. **Migrations**: none (the new `clubName` field needs no index).

**New endpoints**
- `POST /api/applications/club` (verifyToken, `requirePortalOpen("club")`, 5 tries per account per hour, strict zod body). 201 -> `data: { applicationCode, clubName, institution, representative, status: "pending" }`. Errors: 403 `PORTAL_NOT_OPEN` / `PORTAL_CLOSED`, 409 `ALREADY_APPLIED` (same Google account or email already has a club application), 400 `VALIDATION_FAILED` with `errors: [{path, message}]` (a repeated club email answers 400 with path `clubEmail` and the message "This club email is already used by another application"), 429 `RATE_LIMITED`.
- `GET /api/applications/club/mine` (verifyToken, works in every portal state) -> `data: {...} | null` with applicationCode, clubName, institution, clubCategory, categoryOther, location, clubEmail, representative, designation, repEmail, logoUrl, status, submittedAt, recognition (only when approved). Never returns notes, score, reason, phone or the promotion answers.
- `GET /api/me/portals` now returns `club: { status, code, type: "club_partner" }` (`code` = the APPLICATION ID such as CP-26-00001, not the promo code).

**Request body (flat, strict: unknown fields are rejected)**: `clubName` 2-100, `instituteName` 2-120, `clubCategory` (the 7 options), `categoryOther` (required when category is Other, must be null/empty otherwise, max 60), `logoUrl` (must pass `isStorageUrl(..., "club_logo")`, required), `facebookPageUrl` (facebook host check), `clubEmail` (valid email, lowercased, unique for the club portal), `location` 2-120, `websiteUrl|null` (http/https), `repName` 2-80, `repDesignation` 2-60, `repEmail` (valid email), `repPhone` (stored as 01XXXXXXXXX), `participantsCount` (integer 1-10000, a NUMBER), `promotionPlan` 30-1500, `offlineBooth` (bool), `socialPostsCount` (integer 0-100), `establishedYear|null` (1900-2026), `memberCount|null` (0-100000), `previousExperience|null` (max 1000), `consentAccurate` (= true).

**Data model (Application, club rows)**: `portal: "club"`, `applicationType: "club_partner"`, `applicationCode` CP-26-00001, `name` = the REPRESENTATIVE's name (the model's required `name`), `email` = the Google account email, `clubName`, `institutionName` = institute, `logoUrl`, `clubEmail`, `profile { repName, repDesignation, repEmail, repPhone, clubCategory, categoryOther, facebookPageUrl, location, websiteUrl, participantsCount, promotionPlan, offlineBooth, socialPostsCount, establishedYear, memberCount, previousExperience }`, `consents { consentAccurate: true, acceptedAt }`, `review.history[0]` = pending. `division`, `district` and `reachBand` are NOT set for clubs (Step 8 filters on them must allow null for the club list).

**What happens on submit**: duplicate check (Google account/email) -> club email check -> `nextCode("CP")` -> save (a unique-index race also answers 409 / the clubEmail field error) -> in-app Notification to the applying Google account -> `enqueueEmail("club_submitted")` to the club's official email with the representative's email in `cc` (no cc when both are the same). Notification or email failures are only logged.

**Client behaviour**: `/join/club-partner`: hero, "Why partner with NDSC" with the club's text exactly (heading, festival line, intro, "Confirmed Benefits" as five numbered cards, "Performance-Based Recognition & Rewards" box with its three bullets and note, then the closing sentence), "How it works" (4 steps), final CTA, then `#apply`. The form area (`ClubApply`) checks, in order: already applied (card + dashboard button, any portal state) -> `PortalGate` Soon/Closed -> Google sign-in (`redirectTo="/join/club-partner#apply"`, never a participant profile) -> stepper form with sections A (club), B (representative), C (participation and promotion, with the confirmation checkbox). Per-step validation, ErrorSummary, conditional "Please specify" for Other, logo upload with preview (2 MB chosen, no SVG), representative email prefilled from the Google email but editable, draft in sessionStorage (never the logo), double-submit guard, Submit disabled while the logo uploads, server field errors beside fields with a jump to the right step. Confirmation = `SuccessCard` (ID, club, institute, representative, status Pending Review). `/club/dashboard` shows the club card with the status timeline.

**Decisions or deviations**
1. `name` on a club application is the representative's name (keeps the model's required `name`; Step 8 should show `clubName` as the main label for the club list and search both).
2. The Google account that applies owns the dashboard (plan 6.2); the representative's email can differ and is only used for cc.
3. Section C numbers must be whole numbers; the form sends numbers, the API refuses strings.
4. "Why partner with NDSC" shows only the club's own benefits text (Appendix B). No eligibility rules were invented. The hero side panel lists four of the confirmed benefits as a short summary (same words as the benefit titles).
5. Club email uniqueness is one-time: a rejected club cannot reuse the email (same rule as no re-apply, D5).
6. `StickyApply` got props instead of a copy; the CR/DR page passes nothing and behaves as before.
7. Institute name suggestions use `GET /api/institutions?search=` as in CR/DR; free text still allowed.

**Known issues / not tested**
- Never run against a real MongoDB, Firebase or the Hostinger PHP: real submit, 409s, index behaviour, email delivery and the logo upload need a human test (list below). Offline only: zod schema (36 checks), form logic (16), existing check:crdr (15), check:step6, check:portals pass; both `npm run build` pass; backend `npm run typecheck` has 0 errors; the form and card were rendered on the server (SSR) without errors.
- The whole `JoinClub` page was NOT rendered in a browser here (the page's `usePortals` hook cannot render in the SSR smoke test, and no headless browser run was done this time). The layout reuses the `crdr.css` classes that Step 6 tested at 360 and 1280 px, plus a small `club.css`. Check it at 360, 768 and 1280 px by eye.
- `check:step0` and `check:step1` still fail offline ("500 !== 401") because of the live "await dbConnect for every /api request" fix (unchanged).
- If an old `applications` collection has documents without `applicationCode` the unique index may fail to build (see Step 6 note).

**What a human must test (portal club OPEN, Google account with no participant profile)**
1. Open `/join/club-partner`: the benefits text matches the club's wording; sign in from the form area and stay on the page (no `/setup`).
2. Fill all three sections (try "Other" without text: blocked; try an SVG logo: blocked; upload a PNG). Submit: confirmation shows CP-26-00001, and `email_logs` has a `club_submitted` row with the club email as recipient and the representative in cc.
3. Reload: the form is replaced by the club card. A second POST answers 409 `ALREADY_APPLIED`. Another Google account using the same club email is refused with the field error on Club email.
4. Set the club portal to soon/closed in /admin: no form, direct POST answers 403 `PORTAL_NOT_OPEN` / `PORTAL_CLOSED`; the applicant still sees the card and the dashboard.
5. `/login/club-partner` -> `/club/dashboard` shows the card. `GET /api/me/portals` has `club: {status:"pending", code:"CP-26-00001", type:"club_partner"}`.
6. Check the page at 360, 768 and 1280 px, keyboard only, and the sticky mobile bar (it uses the club CTA and hides over the form and footer).

**What the next step needs to know (Step 8: admin review)**
- Both portals now write to the same `applications` collection; filter by `portal` ("crdr" | "club"). Club rows have `clubName`, `clubEmail`, `logoUrl`, `profile.participantsCount`, `profile.offlineBooth`, `profile.socialPostsCount`, no `division`/`district`/`reachBand`. The review list for clubs (plan 9.3) shows offline booth and the club's participants number instead of reach band.
- Approval emails for clubs: send `application_approved_club` to `clubEmail` with `profile.repEmail` in cc (when different). Template vars used by that template: `name`, `clubName`, `applicationCode`, `promoCode`, `dashboardUrl`. The `club_submitted` template was queued with `name` = club name.
- The old `getAllApplicationsFromDB` (populates `reviewedBy` on a plain string) and `updateApplicationStatusIntoDB` must still be replaced in Step 8 (unchanged from the Step 6 note). `referralCode.service` still uses `referralType = applicationType` (`cr|dr|club_partner`); Step 9 adds `kind` (crdr|club).
- `ClubCard` / `ApplicationCard` are status-only; Step 9c adds the promo code, credits and certificate to both dashboards (`PortalDashboard.jsx`).

### Step 8: Admin review of applications | status: PARTIAL. BACKEND 8a-8d DONE and tested on a real MongoDB; ALL ADMIN SCREENS (client) NOT BUILT

**What is DONE (backend, `asf-backend/`)**
- 8a API: `GET /api/admin/applications` (filters: portal*, status, position, division, district, institutionType, reachBand, hasExperience yes|no, offlineBooth yes|no, scoreMin, scoreMax, unscored yes, q; sort submittedAt|reach|score|name; dir; page; limit max 50 default 50), `GET /api/admin/applications/stats?portal=` (total, byStatus, byType, byDivision with per-status counts, target from settings.selection, approved, overTarget, testCount).
- 8b API: `GET /api/admin/applications/:id` (all fields, profile, consents, review history, recognition, promoCode, `duplicates[]` with reasons: same phone / Facebook / institution+position, or club+institute), `PATCH /api/admin/applications/:id/review` body `{status?, reason?, score? (1-5|null), notes?, sendEmail?}` (reject needs reason >= 3 chars).
- 8c: approve creates ONE promo code per application (kind crdr|club), is idempotent (6 parallel approves = 1 code, 1 change), queues `application_approved_cr|dr|club` (club: to clubEmail, cc repEmail), in-app notification, audit entry. Reject/waitlist queue email unless `sendEmail:false`. Leaving "approved" deactivates the code (not deleted); re-approve reactivates the SAME code. Shortlist/pending send no email. Approve always emails (sendEmail is ignored for approve).
- 8d: `POST /api/admin/applications/bulk-status` body `{portal, status, ids[] XOR filter{}, reason?, sendEmail?, dryRun?, confirmCount}`. Use `dryRun:true` first: returns `{total, willChange, alreadyInStatus, emails}` for the confirm dialog; the real call must send `confirmCount = willChange` (else 409 `COUNT_MISMATCH`). Max 200 per call (`BULK_TOO_LARGE`). Repeating it changes nothing and sends no second email. `GET /api/admin/applications/export.csv?<same filters>` (editor/super only, max 5000 rows, UTF-8 BOM, formula-injection safe, audit entry). Roles: list/stats/detail any admin; review, bulk, export editor+super.
- Test data: `isTestData` flag on Application. Test rows NEVER queue email and appear with `isTestData:true` in list/detail (UI must show a TEST badge).

**Files added**: `src/modules/applications/{review.validation.ts, review.service.ts, promoCode.ts}`, `src/modules/admin/adminApplications.controller.ts`, `scripts/{seed-test-applications.ts, fix-referral-indexes.ts, step8-check.ts}`.
**Files changed**: `src/modules/admin/admin.route.ts` (6 routes, fixed paths before `/:id`), `src/models/application.model.ts` (`isTestData`, 2 indexes), `src/models/referralCode.model.ts` (`kind`; unique index is now `(userEmail, kind)` instead of `userEmail` alone, so one Google account can hold a crdr code and a club code), `src/mail/queue.ts` (`enqueueEmail` option `immediate:false`, used by bulk, then one `processQueue(60)`), `package.json` (scripts `check:step8`, `seed:test`, `fix:referral-indexes`).
**New env vars**: none (`APP_URL` from Step 3 is now USED for the dashboard link in approval emails; set it in Vercel to the client address, else the first `CLIENT_URL` is used).

**Scripts to run (human)**
1. `cd asf-backend && npm run fix:referral-indexes` ONCE (drops the old `userEmail_1` unique index on `referral_codes` if it exists, builds the new ones). Without it, a Google account that is both CR/DR and club will get error `CODE_EXISTS` on the second approval.
2. `npm run seed:test -- --yes` adds 60 CR/DR + 12 club fake applications ("[TEST]" names, `@seed.test` emails, codes `TEST-CR-00001`). `npm run seed:test -- --clear` removes ALL test rows, their promo codes and notifications. Needs backend env (.env or shell); prints only the DB name.

**Tested here** (real MongoDB 8 in the build sandbox, `npm run check:step8` with `STEP8_MONGO_URI=mongodb://127.0.0.1:PORT`, it refuses mongodb+srv): 115 checks pass: seed script, validation, every filter, sort (reach band order), pagination, stats, duplicates, approve/idempotency/parallel approve, code deactivate/reactivate, one-code-per-kind, email rows (template, recipient, cc, no duplicates on repeat), bulk dry run/mismatch/repeat/12 real emails, CSV, route order, `--clear`. `npm run typecheck` 0 errors, `npm run build` passes (backend). Client was NOT changed (no client build needed yet).
**NOT tested**: real Firebase token + `verifyAdmin` roles on these routes (HTTP level), real email delivery, anything in a browser.

**What is LEFT (give to the next Claude account: "Continue Step 8 from the client screens")**
Client only, under `asf-client/src/admin/`; reuse DataTable, Drawer, FilterBar, ConfirmDialog, StatusBadge (already has pending/shortlisted/waitlisted/approved/rejected), Toast, `useAdminApi` (`api.get/post/patch`), `normalizePage`, `useAdmin()` (`canEdit`), `fmtDhakaDateTime`.
1. `pages/Applications.jsx` used for both portals (props `portal="crdr"|"club"`), routes `/admin/applications/crdr` and `/admin/applications/club` in `AdminApp.jsx`, and set `to:` for "CR & DR applications" / "Club applications" in `layout/navItems.js`.
   - Columns (plan 9.3): thumbnail (`thumb`, neutral placeholder when null or image fails), code, name (club: `clubName` main, rep name second), position, institution, division/district, reach (club: `participantsCount` + `offlineBooth`), experience yes/no, score, status, submitted time, TEST badge when `isTestData`.
   - Filters from the list above (server-side), search box (debounce), sort, 50 per page, row selection, summary strip from `/stats` (counts per status and per division), "Approved: X of target" with soft warning when `overTarget`, per-division approved counts. Selection target is stored in `settings.selection.{crdr,club}` (Settings screen has no field for it yet: add it, PATCH `/api/admin/settings` `selection`, super only).
2. Detail drawer (wide): every field from `/applications/:id` (reach label keys: below_50, 50_100, 100_200, 200_500, 500_plus), large photo/logo with placeholder, Facebook link `target="_blank" rel="noopener noreferrer"`, WhatsApp link `https://wa.me/88<number>`, duplicate warnings, notes box, score 1-5, status history, promo code (when approved), Previous/Next through the CURRENT filtered list (load the adjacent page at the page edge). Actions: Shortlist, Approve, Waitlist, Reject (reason dialog), Back to Pending; each button says whether an email will be sent (approve: yes; reject/waitlist: switch, default on; shortlist/pending: no; test rows: never). Hide actions when `!admin.canEdit`.
3. Bulk bar on selected rows AND "all matching the filter": call `bulk-status` with `dryRun:true`, show the exact counts (willChange, alreadyInStatus, emails) in a ConfirmDialog, then call again with `confirmCount`. Handle 409 `COUNT_MISMATCH` (re-run the dry run) and `BULK_TOO_LARGE`. Show `failed[]` if any.
4. Export CSV button (editor/super): fetch with the token (`adminRequest` returns JSON, so add a small blob download helper that sends the Authorization header) and save the file.
5. Dashboard: replace the "Step 8" placeholder text with application counts per status (`/stats` for both portals).
6. Check at 360 px, keyboard only. Run `npm run build` in asf-client.

**Known issues / notes for later steps**
- The old routes `GET /api/applications` (admin list, populates a plain string) and `PATCH /api/applications/:applicationId/status` still exist. They bypass the new review rules (no code kind, no email). Do NOT use them; remove in Step 15 (or now, once the new screens exist).
- Step 9: the validate endpoint and `createReferralCodeIntoDB` still use `referralType`; use the new `kind` (`crdr|club`) on `referral_codes`. `recomputeCredit` should key by code. Promo codes are created by `ensurePromoCode()` in `modules/applications/promoCode.ts`.
- "Experience yes/no" filter = volunteered before OR took part in/organised events. Duplicate check compares Facebook links as stored (exact match), phone as stored (01XXXXXXXXX).
- Rejection reason is internal and is never put in the email or returned to the applicant by this step.
- Bulk is capped at 200 per call; approving 100 sends mail through the queue (`processQueue(60)` once, the 10-minute sweeper sends the rest).

**What a human must test BEFORE starting Step 9** (backend is deployed, no screens yet; use a tool such as the browser console with your admin token, or wait for the screens)
1. Run `npm run fix:referral-indexes` once, then `npm run seed:test -- --yes`.
2. Non-admin account: `GET /api/admin/applications?portal=crdr` must answer 403. A `viewer` admin: GET works, PATCH/POST answer 403 (`ADMIN_READ_ONLY`). Editor: PATCH works, export works.
3. With the screens built: approve one TEST application: a promo code appears, NO email is sent, the audit log shows it. Approve a REAL application you submitted yourself with your own Google account: exactly ONE `application_approved_*` row in the email log, mail arrives (check spam), the dashboard link opens. Click approve again: no second email, same code.
4. Bulk: select 20 pending, dry run numbers match, confirm; repeat: nothing changes.
5. Reject needs a reason; the rejection email does not show the reason.
6. Remove test data with `npm run seed:test -- --clear` before real applications open.

### Step 8 (continued): client screens | status: PARTIAL (main screens written, `npm run build` NOT run)
**Done**: routes `/admin/applications/crdr` and `/club` + sidebar links; list with filters, search, sort, pagination, thumbnails, status/division summary, target warning; review drawer (all fields, photo, duplicates, score, notes, history, Previous/Next, decisions, reject reason); bulk (dry run, confirm count, selected or all matching, max 200); CSV export.
**Files**: added `admin/lib/applicationsLogic.js`, `admin/pages/applications/{Applications,ApplicationReview,parts}.jsx`; changed `AdminApp.jsx`, `layout/navItems.js`, `lib/adminApi.js`, `styles/admin.css`. No backend change, no new env vars or endpoints.
**Left to do**
1. `npm run build` in asf-client and asf-backend, fix any error (this session had no network, so packages could not be installed).
2. Editing the selection target (super, PATCH `/api/admin/settings` `selection`).
3. Dashboard: application counts per status from `/api/admin/applications/stats`.
4. Check at 360 px and keyboard only; search has no debounce (one request per keystroke); add `scripts/check-applications-ui.mjs` if wanted.
**Human test**: the "BEFORE starting Step 9" list above, using the new screens. Do not start Step 9 until the build passes.

### Step 8 (client screens, completion) | status: DONE in code. `npm run build` could NOT be run here (no network, `npm install` failed), so a human must run both builds
**Done in this session**
1. Selection target editor: Settings screen has a new "Selection targets" card (CR & DR, Club Partner; whole number 0-10000, 0 = no target; super only). It PATCHes `/api/admin/settings` with `selection: { crdr, club }` (the API already accepted it). Review screens already show "Approved: X of target" and the soft warning.
2. Dashboard: "Applications" table with counts per status, total and approved/target for CR & DR and Clubs (from `/api/admin/applications/stats`, one error does not hide the other). Shows a note when test data is counted.
3. Search box in both application screens waits 400 ms after the last key (one request per pause, not per letter).
**Files changed (client only)**: `admin/lib/adminSettings.js` (selection read/patch), `admin/pages/Settings.jsx`, `admin/pages/Dashboard.jsx`, `admin/pages/applications/Applications.jsx`, `admin/ui/Fields.jsx` (TextField now passes `min`, `max`, `inputMode`). No backend change, no new env vars, no new endpoints.
**Checked here (offline)**: esbuild compiles every file under `src/admin`; a full esbuild bundle from `AdminApp.jsx` resolves every import and named export with no error; the settings helpers were run in Node (selection read and patch correct). NOT run: `vite build`, anything in a browser, 360 px and keyboard checks, real API.
**What a human must do (in this order)**
1. `cd asf-client && npm install && npm run build`, then `cd ../asf-backend && npm run build`. Fix any error and tell the next account.
2. `npm run fix:referral-indexes` once, then `npm run seed:test -- --yes` in asf-backend.
3. Open /admin: Settings, set the CR & DR target (e.g. 100), save; the Dashboard and the review screen show "of 100".
4. Run the 6-point "BEFORE starting Step 9" list in the Step 8 backend entry above using the screens (viewer is read-only, bulk dry run matches, repeat changes nothing, reject needs a reason and the mail never shows it, approve a real application: exactly one email).
5. Check the review screens at 360 px and with keyboard only (open a row with Enter, Previous/Next, Escape closes the drawer, Tab order in the bulk dialog).
6. `npm run seed:test -- --clear` before real applications open.
**Left (small, optional)**: `scripts/check-applications-ui.mjs` for `applicationsLogic.js`; per-division minimum selection is not built (Q2 asks if one exists); old routes `GET /api/applications` and `PATCH /api/applications/:id/status` still exist, remove in Step 15.
**Next**: after the human tests above pass, do Step 9 ("Promoter dashboards, two promo codes, credits, certificates"). Do not start Step 9 while the builds fail.

### Step 8 (verification session, 10 December 2026) | status: BLOCKED, NOTHING VERIFIED YET, no code changed
**Goal of this session**: run `vite build` (client), `npm run build` and `npm run typecheck` (backend), then browser checks at 360 px, keyboard-only, and the real API.
**What happened**
- The sandbox has NO network (bash network setting is disabled: `registry.npmjs.org` does not resolve). `npm install` in asf-client created only empty folders, so `vite build` cannot run. Backend packages are not installed either.
- Therefore NOT done: `vite build`, backend build/typecheck, `npm run check:step8`, any browser test (Playwright is present globally but the app cannot be served without vite), 360 px, keyboard-only, real API.
- No source file was changed in this session. The only change is this entry. The zip is identical to ASF26-step8-complete.zip apart from HANDOFF.md.
**What a human must do to unblock the next session**: in Claude settings turn on network access for the code sandbox and allow `registry.npmjs.org` (and `cdn.jsdelivr.net` / `playwright.azureedge.net` only if browser binaries are missing). Then say "Continue Step 8 verification".
**Plan for the next session (in this order)**
1. `cd asf-client && npm ci && npm run build`; `cd ../asf-backend && npm ci && npm run typecheck && npm run build`. Fix errors.
2. Start a local MongoDB (as in `check:step8`), run `npm run check:step8`, seed with `npm run seed:test -- --yes`.
3. Serve the client (`vite preview`), mock or stub Firebase auth for /admin, then with Playwright check /admin/applications/crdr and /club at 360 px (no horizontal scroll, buttons >= 44 px), keyboard only (Enter opens a row, Previous/Next, Escape closes the drawer, Tab order in the bulk dialog), and the bulk dry run / confirm flow.
4. Real API with a real Firebase admin token cannot be done by the AI: the human runs the 6-point list in "Step 8 (client screens, completion)".
**SESSION-LIMIT RULE (from the club)**: before a session limit ends, the account MUST deliver a new zip and write in HANDOFF.md what was done and what is left. Do this in every session.

### Step 8 (final verification and merge session, 10 December 2026) | status: DONE in code; builds + browser checks PASS; real MongoDB / Firebase / email NOT tested by this account
**Base**: this zip is the other account's Step 8 (`ASF26-step8-verify-pending`), chosen over a parallel version because it already had the Dashboard counts, the Settings "Selection targets" card, test rows that never queue email, and the bulk `immediate:false` email path.
**Changed in this session**
1. Retired old routes: `GET /api/applications`, `GET /api/applications/me` and `PATCH /api/applications/:applicationId/status` now answer `410 GONE` (`POST /api/applications` already did). This also closes a leak: the old `/me` could return private score and notes. Deleted dead files `applications.controller.ts`, `applications.service.ts`, `applications.interface.ts`. `/crdr` and `/club` routers are unchanged. (The earlier "remove in Step 15" item is therefore done.)
2. `styles/admin.css`: table row checkboxes 24 px with margin (44 px tap area), sort header buttons min-height 44 px.
No new env vars, no new endpoints, no migrations beyond those already listed.
**Verified here**
- Backend: `npx tsc --noEmit` 0 errors, `npm run build` OK. Client: `npm run build` OK (AdminApp chunk about 66 kB).
- Browser (headless Chromium, Firebase stubbed, API mocked): `/admin/applications/crdr` at 360 px and 1280 px: no horizontal scroll (list and drawer), Enter on a name opens the drawer, Next/Previous work, Escape closes it, bulk dialog: dry run request then confirm with `confirmCount`, Tab stays inside the dialog.
- Not verifiable here: `check:step8` (115 checks) needs a real MongoDB with TTL indexes; the sandbox only had FerretDB, which rejects `expireAfterSeconds`. So the "tested on real MongoDB 8" claim of the earlier account is NOT re-checked by this session.
**Known issues / caveats**
- Approval email is queued by the request that wins the status change. A crash between the change and the queue write could lose that one email (rare). Check the Emails screen after the first real approvals.
- Bulk is capped at 200 per request (Vercel time limit); for more, run it again.
- Viewer role can read applicants' personal data (read-only by design). The `/club` screen was not driven in the browser, only `/crdr` (same component).
- Optional leftovers: `scripts/check-applications-ui.mjs`; per-division minimum selection (Q2 in the plan).
**What a human must do (in this order)**
1. `cd asf-backend && npm run fix:referral-indexes` once. Then `npm run check:step8` with `STEP8_MONGO_URI` pointing at a throw-away MongoDB.
2. `npm run seed:test -- --yes`; open /admin/applications/crdr and /club with a real admin login.
3. Viewer is read-only; editor can change; approve one real application: exactly one email, promo code created; repeat changes nothing; bulk dry run counts match; reject reason is never emailed.
4. Settings: set selection target, see "of N" on Dashboard and review screens.
5. `npm run seed:test -- --clear` before real applications open.
**Next**: Step 9 only after the list above passes.
**SESSION-LIMIT RULE kept**: final zip delivered with this entry.

### Step 9: Promoter dashboards, two promo codes, credits, certificates | status: PARTIAL (CHECKPOINT 1). BACKEND 9a-9d DONE and tested on a real MongoDB 8 (111 checks); CLIENT NOT YET DONE
(If this is the last entry, the next account says: "Continue Step 9 from the client screens". Section "LEFT" below is the exact list.)

**DONE (backend, `asf-backend/`)**
- 9a codes on the participant side. `User.referredBy = { crdr, club }` (upper-case, null when empty). `POST /api/users` accepts optional `crdrCode` and `clubCode`; new `PATCH /api/users/me/promo-codes` body `{ crdrCode?, clubCode? }` (both fields are replaced together). Server rules: format `ASF-XXXXXXXX`; the code must exist and be active (keeping an unchanged code is always allowed); kind must match the field (error code `PROMO_WRONG_FIELD`, message "This is a Club Partner code. Enter it in the Club Partner promo code field." / "This is a CR/DR code. Enter it in the CR/DR promo code field."); own code refused (`PROMO_OWN_CODE`: the code of the Google account that applied, and for a club also the representative's contact email and the club email); unknown/bad format `PROMO_INVALID`; changing after the first registration `PROMO_LOCKED` (409). Locked = the person has ANY registration as leader or team member (cancelling the last one unlocks again). `GET /api/users/me` now also returns `promoLocked: boolean`.
- `GET /api/referral-codes/validate/:code` now returns `data: { valid, kind }` ONLY (`kind` = `crdr` | `club`), per-IP rate limit 30 per 10 minutes (`limitPerIp` in `utils/rateLimit.ts`, Mongo-backed), `Cache-Control: no-store`. The old `isValid`/`referralType` keys are gone (the client EventForm still reads them: fix in the client part).
- `Registration` has `referralCodeCrdr` and `referralCodeClub` (copied from the leader's profile at creation, for audit) plus indexes on both, `(subSegment, registrationStatus)` and `email`.
- 9b credits: `modules/promoters/credits.service.ts` -> `recomputeCredit(email)` (up to two records per participant, one per kind, independent), `recomputeCreditsSafe(emails[])` (logs and swallows errors), `recomputeAllCredits()`, `resolvePromoCodes`, `hasAnyRegistration`, `countsForCode`. It is called after registration create (leader and teammates), admin confirm/reject, and cancel. A credit exists only while the participant has at least one CONFIRMED registration (leader or member). `ReferralRecord` now has `kind`, `status` (counted|void), `voidReason`, `voidedBy`, `voidedAt`; unique index `(referralCodeId, participantEmail)`. System void leaves `voidedBy` empty (comes back by itself on re-confirmation); an ADMIN void sets `voidedBy` and recompute never restores it (only the admin "restore" does). Script: `npm run recompute:credits` (safe to repeat).
- 9c promoter API (`/api/promoters`, signed in): `GET /me` -> `{ crdr: block|null, club: block|null }`, block = `{ portal, applicationCode, type, status, name, promo: {code,isActive,kind,shareLink,signedUp,credited}|null, recognition: {certificateIssued,tshirt,shoutout,note}|null, certificateAvailable }` (promo and recognition only when status is approved; `shareLink` = `<APP_URL>/signup?code=ASF-...`); `GET /me/credits?portal=crdr|club&page=` -> `{ items:[{name,institution,studentClass,date}], total, page, limit }` (never email or phone); `GET /me/certificate.pdf?portal=` (403 `CERT_NOT_ISSUED` before the admin flag; 20 per hour per account).
- 9d admin API (all under `/api/admin`, viewer read-only, editor+super can change/export): `GET /promoters?kind&division&q&minCredits&certificate&sort=credited|signedUp|name|code&page&limit` (rows + `totals`), `GET /promoters/export.csv`, `GET /promoters/:applicationId/credits` (all records incl. void, with participant email, admin only), `PATCH /promoters/:applicationId/recognition` body `{certificateIssued?, tshirt?, shoutout?, note?, sendEmail?}`, `POST /promoters/bulk-recognition` body `{ ids[] XOR filter{kind,division,minCredits,certificate}, ...same fields, dryRun? }` (max 300; repeat changes nothing), `POST /credits/:id/void` body `{reason}` (>= 3 chars), `POST /credits/:id/restore`, `GET /certificate/preview.pdf?name=` (draws a sample name to tune positions). Recognition: the `certificate_ready` email is sent ONCE per promoter (claimed with a conditional update, test rows never get email); an in-app notification is created.
- Certificate (`modules/promoters/certificate.ts`, pdf-lib): template must be a JPG or a PDF in the `admin_content` folder (pdf-lib cannot embed WebP; `PATCH /api/admin/settings` refuses other URLs). Settings `certificate = { templateUrl, nameX, nameY, fontSize, color, idX, idY }`: nameX/nameY/idX/idY are PERCENT of the page (nameX centre from left, nameY baseline from top, default 50 / 55; ID default 50 / 95), fontSize is points on an 842 pt wide page and scales with the page (default 32), color `#rrggbb`. ID text = `Certificate ID: NDSC-ASF26-<applicationCode>`. The certificate shows the CR/DR name or the CLUB name. Fonts: standard Helvetica Bold only, so a name with no Latin letters (for example only Bangla) is refused with `CERT_NAME_UNSUPPORTED`; Bangla would need an embedded font file (fontkit), not done.
- Retired: `POST /api/referral-codes` (410 GONE; codes are created only by approval, Step 8) and the whole `/api/referral-records` router (410; it leaked participant emails to promoters).
- `GET/PATCH /api/admin/settings` now include the `certificate` block.

**Files added**: `src/modules/promoters/{credits.service,promoters.service,promoters.controller,promoters.route,promoters.validation,certificate}.ts`, `scripts/{step9-check,recompute-credits}.ts`. **Changed**: models `user`, `registration`, `referralRecord`, `application` (`recognition.certificateNotifiedAt`), `settings` (certificate defaults + idX/idY); `users.{service,controller,route,interface}`, `registrations.service`, `referralCode.{service,controller,route,interface}`, `referralRecords.route`, `admin.route`, `settings.{service,validation}`, `utils/rateLimit.ts`, `app.ts`, `package.json` (pdf-lib, scripts `check:step9`, `recompute:credits`). Deleted: `referralRecord.{controller,service}.ts`, `referralRecords.interface.ts`.
**New env vars**: none. **New dependency**: pdf-lib. **Migrations**: none (indexes build on start). The old `userEmail_1` index issue from Step 8 still needs `npm run fix:referral-indexes` once.
**Tested**: `npm run check:step9` (111 checks, real MongoDB 8.3 started from conda-forge in the sandbox): validate output, profile creation with codes (wrong field, own code, own club rep email, bad format, switched-off), edit until first registration then lock/unlock, registration copies both codes, free event credit, one record per code, cancel one of two, cancel last, paid pending/confirm/reject/re-confirm, team member credited to their own code, 8 parallel recomputes = 1 record, admin void/restore + audit, privacy of the promoter list (no "@"), list/filters/CSV, recognition idempotent and one email, 5 parallel issues = 1 email, club email to clubEmail with rep in cc, real PDF built from a template and the name and ID found in its text, unsupported name, settings validation, recompute-all. `npx tsc --noEmit` 0 errors.
**NOT tested**: real Firebase token on the new routes, real email delivery, the real Hostinger template URL.

**LEFT (client, `asf-client/`) in this order**
1. `lib/api.js`: add `updatePromoCodes(body)` (PATCH /api/users/me/promo-codes), `getMyPromoter()`, `getMyCredits(portal,page)`, a blob download helper `downloadMyCertificate(portal)` (fetch with the Authorization header, save as file); remove `getMyPromoCodes`/`getMyReferralRecords`. `validatePromoCode` now answers `data.valid` and `data.kind`.
2. Participant: `ProfileSetup.jsx` two fields (CR/DR promo code, Club Partner promo code), prefilled from `?code=` (capture `?code=` on `/signup` and any page into sessionStorage `ndsc26.promo`; after sign-in validate it and put it in the field that matches `kind`). Dashboard: delete the "Promoter" tab and `components/PromoterPanel.jsx`; add a small "Promo codes" card (edit until `promoLocked`, then read-only). `EventForm.jsx`: remove the old single promo input (and `referralCode` in the request); show a note when the profile has codes.
3. `/cr-dr/dashboard` and `/club/dashboard` (`pages/portal/PortalDashboard.jsx`): code with Copy and share link, signed-up and credited numbers, credited participants list (name, institution, class, date), recognition status, certificate Download button (only when `certificateAvailable`), announcements.
4. Admin screens: "Promoters" page (sidebar item) with leaderboard filters (kind, division, search, min credits), CSV export, per-row drawer with credits and Void/Restore (reason dialog), recognition toggles singly and in bulk (dry run first); Settings: certificate card (upload JPG/PDF with purpose `admin_content`, nameX/nameY/fontSize/color/idX/idY, "Preview PDF" button using `/api/admin/certificate/preview.pdf`). Images for the template must be converted to JPG in the browser before upload (`lib/upload.js` currently turns PNG into WebP: add an option `format: 'jpeg'`).
5. `npm run build` in asf-client and asf-backend, 360 px check, update this entry to DONE.

### Step 10: Participant upgrade, profile and registration rules | status: PARTIAL (CHECKPOINT 1). BACKEND 10a-10c DONE and tested on a real MongoDB 8 (51 checks + Step 9's 111 still pass); CLIENT (10d) NOT YET DONE
(If this is the last Step 10 entry, the next account says: "Continue Step 10 from the client part (10d)". The list "LEFT" below is exact.)

**IMPORTANT, base of this step**: this zip is `ASF26-step9-checkpoint1`. **Step 9's client part is still NOT done** (see the Step 9 entry, "LEFT (client)"). Step 10 was started on top of it as the club asked. Step 9 client and Step 10 client both touch `pages/ProfileSetup.jsx`, `pages/Dashboard.jsx`, `components/EventForm.jsx` and `lib/api.js`. If another account is finishing Step 9 client in parallel, MERGE by hand (do not overwrite one zip with the other). The Step 10 backend does not need Step 9 client.

**DONE (backend, `asf-backend/`)**
- 10a Profile. `User` gets `division`, `district`, `whatsapp`, `facebookUrl` (all optional in the schema, so old profiles still load). `POST /api/users` now validates its body with zod (`z.strictObject`, unknown fields rejected; accepts name, phone, studentClass, institution, gender, bloodGroup, address, division, district, whatsapp?, facebookUrl?, profilePicture?, crdrCode?, clubCode?). NEW profiles must send `division` + `district` (district must belong to the division, Appendix C, `utils/bdGeo.ts`). Phone is now a Bangladesh mobile, stored as `01XXXXXXXXX` (+880 / 88 accepted, `normalizeBdPhone`); WhatsApp optional, same format; Facebook optional, must be a facebook.com / fb.com link. Error code `VALIDATION_FAILED` with a plain message.
- NEW `PATCH /api/users/me/profile` (signed in, NOT portal-gated) body `{ division, district, whatsapp?, facebookUrl?, phone? }` for existing users to complete / edit those fields (empty whatsapp/facebook removes them). Name, class, institution and gender are not editable here. Returns the same shape as `GET /api/users/me`.
- `GET /api/users/me` adds `profileIncomplete: boolean` (true when division or district is missing) for the gentle prompt.
- 10b Event structure. `SubSegment` gets the Appendix E structural fields: `slug` (unique when set, partial index), `segment` (ref), `kind` (event|group), `groupName` (fixes defect 5), `registrationMode` (web|invite|onspot), `mode` (online|onsite), `teamScope` (institution|none), `categories[{key,label,range,classes[]}]`, `prizeType`, `prizeAmounts{first,second,third}`, `prizePlaces`, `podiums`, `feeExempt`, `isVisible`, `deletedAt`, `submissionKind` (file|link|none), `rounds[{key,label,mode,requiresSubmission,eligibility}]`. All have defaults; `segmentName` stays. The existing admin routes `POST/PATCH /api/segments/sub-segments...` now also accept these fields (`modules/segments/structuralFields.ts`, strict checks); the real admin screen is Step 11.
- Backfill script `npm run backfill:events` (DRY RUN by default, prints a diff) and `npm run backfill:events -- --apply`. Reads `asf-client/src/data/events.js`, matches sub-segments BY NAME (normalised; also "Name: sub", the Fr. Timm track names and the old names Structifex / Solid Forge), sets slug, segment ref, team rules (max-N events get teamMin 1), fee, feeMode, sameGender, mode, registrationMode, categories, applicabilityTags (union of the category classes; empty = no limit), prizes, podiums, submissionKind (Appendix D proposal; Volumetria set to `file` until Q13), rounds (Hunt the Hidden preliminary+final, Project Expo Online Divisional Round). Hides Columna Altis / Aerovolare / Hydro-Thrust (isVisible+isActive false). Prints MISSING (in events.js, no sub-segment) and UNMATCHED (in DB, not in events.js). Idempotent (tested: second run = 0 changes). Logic lives in `scripts/lib/eventStructurePlan.ts` (pure, 35 sub-segments: 31 pages, Fr. Timm = 5 tracks).
- 10c Registration rules (`registrations.service.ts`, `utils/eventRules.ts`): soft-deleted event = 404; `kind: group` refused (`EVENT_IS_GROUP`); `registrationMode` invite refused (`EVENT_INVITE_ONLY`), onspot refused (`EVENT_ONSPOT_ONLY`); class check now `CLASS_NOT_ELIGIBLE` and uses `eligibleClasses()` = applicabilityTags, else the union of category classes, else no limit (same check for teammates); uniqueness stays per sub-segment, so Fr. Timm is per track; team events may have teamMin 1 (a team of one; `resolveTeamRules` now allows teamMin >= 1, teamMax >= 2); `teamScope: none` skips the same-institution rule (default institution); `feeCharged` stored on every new registration (Hunt the Hidden team of 2 = 200); `groupName` copied onto the registration. Portal gate and both promo codes were already there (Steps 1 and 9).
- `GET /api/segments` (public) now hides `isVisible: false` and soft-deleted events; `registrationOpen` is false for invite / on-spot / group events. `GET /api/registrations/me` populates `groupName feeMode slug mode submissionKind` too.

**Files added**: `src/modules/segments/structuralFields.ts`, `scripts/lib/eventStructurePlan.ts`, `scripts/backfill-event-structure.ts`, `scripts/step10-check.ts`. **Changed**: models `user`, `subSegment`, `registration`; `utils/eventRules.ts`; `modules/users/{users.service,users.controller,users.route,users.interface}.ts`; `modules/registrations/registrations.service.ts`; `modules/segments/segments.service.ts`; `scripts/step9-check.ts` (profiles now send division/district); `package.json` (scripts `backfill:events`, `check:step10`).
**New env vars**: none. **New dependency**: none.
**Scripts to run (human, in order)**: 1) deploy backend; 2) `cd asf-backend && npm run backfill:events` against the real DB, read the output, fix names it reports as UNMATCHED/MISSING in the admin panel if needed; 3) `npm run backfill:events -- --apply`. Until this runs, old sub-segments have no categories/tags, so class limits are only those already typed by the admin.
**Tested**: `npx tsc --noEmit` 0 errors, `npm run build` OK. `npm run check:step10` part 1 offline 25 checks; with `STEP10_MONGO_URI=mongodb://127.0.0.1:27017` part 2 on a real MongoDB 8 (conda-forge) 26 checks: Class 3 profile, phone normalising, wrong district/phone/Facebook refused, division required, old profile incomplete then completed, Class 11 refused for General Science by the service, Class 3 registers General Science, Physics does not block Chemistry, invite/on-spot/group/soft-deleted refused, Old School Quiz open to "Other", Hunt the Hidden size/gender/institution rules and feeCharged 200, team of one for max-2 events, hidden events not public, admin can set teamMin 1, duplicate slug refused. `npm run check:step9` still 111/111.
**Known issues**: `npm run check:step0` already fails on the received zip (its Application fixture predates Steps 6-8; NOT caused by Step 10). Fix or delete it in Step 15. Mongoose prints a harmless deprecation warning for `new: true` in `updateSubSegmentIntoDB`.

**LEFT (client, `asf-client/`, sub-step 10d) in this order**
1. `lib/api.js`: add `updateMyProfile(body)` -> `PATCH /api/users/me/profile`.
2. `pages/ProfileSetup.jsx`: Division + dependent District dropdowns (`data/bdGeo.js`), WhatsApp (optional, "same as phone" checkbox), Facebook profile (optional), phone hint "01XXXXXXXXX" with client normalising (`lib/validators.js`), send `division`, `district`, `whatsapp`, `facebookUrl`. Show server field errors. (The two promo code fields are Step 9 client work.)
3. Dashboard: gentle "Complete your profile" card when `profile.profileIncomplete` (inline division/district/WhatsApp/Facebook form calling `updateMyProfile`, then `refreshProfile()`); Fr. Timm tracks grouped (Dashboard already groups by `groupName`, which the API now returns: check it shows); fee line uses `feeCharged` when present.
4. Event form/cards: hide the Register button for `registrationMode` invite/onspot (cards already rely on `registrationOpen`); client eligibility helper in `components/EventCard.jsx` should also fall back to category classes; show server `CLASS_NOT_ELIGIBLE` message as is; allow a team of one when `teamMin` is 1.
5. `npm run build` in both apps, 360 px check, update this entry to DONE.

### Step 10 (client, sub-step 10d) | status: DONE in code (CHECKPOINT 2). `npm run build` in asf-client PASSES. Backend untouched in this session. NOT tested in a browser against the real API / Firebase
(If this is the last entry for Step 10, Step 10 is finished. The next account says: "Step 10 is finished. Do Step 9 client (see the Step 9 entry, LEFT list)" or the next step the club names.)

**DONE (client, `asf-client/src/`)**
1. `lib/api.js`: `updateMyProfile(body)` -> `PATCH /api/users/me/profile`.
2. NEW `components/ProfileExtraFields.jsx`: Division + dependent District dropdowns (from `data/bdGeo.js`, district resets when the division changes), WhatsApp (optional, "Same as my phone number" checkbox, placeholder 01XXXXXXXXX), Facebook link (optional). Also exports `checkExtraFields()` (client check that mirrors the server; the server stays the judge). Shared by ProfileSetup and the dashboard card.
3. `pages/ProfileSetup.jsx`: uses the shared fields; phone is normalised with `normalizeBdPhone` before sending (hint 01XXXXXXXXX); sends `division`, `district` and, only when filled, `whatsapp` and `facebookUrl`; server field errors (`err.errors`) are joined into the message. The two promo code fields are NOT here (Step 9 client).
4. NEW `components/CompleteProfileCard.jsx`, shown at the top of `pages/Dashboard.jsx` ONLY while `profile.profileIncomplete` is true: gentle "Complete your profile" card with an "Add details" button, inline form, `updateMyProfile`, then `refreshProfile()`. It never blocks the dashboard. Empty WhatsApp/Facebook send an empty string (server removes them).
5. `pages/Dashboard.jsx`: "My registrations" shows `Fee: N BDT` from `feeCharged` when it is > 0. Fr. Timm grouping already reads `groupName`, which the API now returns (no code change needed; check it visually).
6. `components/EventCard.jsx`: client eligibility now mirrors the server (`applicabilityTags`, else union of category classes, else no class limit, so Old School Quiz is open to everyone). `registrationMode` invite / onspot show a clear note and a badge ("Invitation only" / "On the spot") instead of the form. Server `CLASS_NOT_ELIGIBLE` text is shown unchanged (EventForm already prints `x.message`).
7. `components/EventForm.jsx`: a team of one is allowed when `teamMin` is 1 (size text reads "1 (alone) up to N"); a team smaller than `teamMin` is stopped on the client with a plain message (the server also checks). Fee line already multiplies per-head fees (Hunt the Hidden team of 2 = 200 BDT).

**DEVIATION (small, on purpose)**: `EventForm.jsx` still has the OLD single promo input (Step 9 client will remove it). I changed ONE thing in it: it now reads `data.valid` instead of `data.isValid`, because Step 9a changed the validate endpoint; without this any visitor with a saved promo code in sessionStorage could not register. `referralCode` in the request is ignored by the server.

**Files added**: `components/ProfileExtraFields.jsx`, `components/CompleteProfileCard.jsx`. **Changed**: `lib/api.js`, `pages/ProfileSetup.jsx`, `pages/Dashboard.jsx`, `components/EventCard.jsx`, `components/EventForm.jsx`. **New env vars / endpoints / migrations**: none.

**A human must test (browser, real API)**: (a) new Class 3 account: profile with division/district/WhatsApp/Facebook saves, then Dashboard shows only events open to Primary; (b) an old profile (no division) sees the "Complete your profile" card, saves, and the card disappears; (c) Paradox Forum and Public Quiz show no form; (d) Hunt the Hidden team of 2 shows 200 BDT; (e) a Class 11 student sees "Not for your class" on Fr. Timm General Science; (f) 360 px width has no sideways scroll on /setup and /dashboard. Backend one-time steps from the Step 10 backend entry (`npm run backfill:events`, then `-- --apply`) must run first, otherwise old events have no categories/tags.

**Notes for later steps**: Step 9 client is STILL NOT DONE (promo fields in ProfileSetup, Promo codes card, promoter dashboards, admin Promoters screen, certificate settings). When it is done it must edit `ProfileSetup.jsx`, `Dashboard.jsx`, `EventForm.jsx`, `lib/api.js` on top of THIS version (do not overwrite them from an older zip). `npm run check:step0` fails (old fixture), fix or delete in Step 15.

### Step 9 (client) | status: DONE in code. Both `npm run build` PASS (asf-client and asf-backend). Browser smoke test with a mocked API: `?code=` capture, 360 px no sideways scroll, no JS errors. NOT tested with real Firebase sign-in or the real API
(Step 9 is now complete: backend 9a-9d in the Step 9 entry above, client here. Step 10 is complete too, see "Step 10 (client, sub-step 10d)".)

**DONE (client, `asf-client/src/`)**
- `lib/api.js`: `updatePromoCodes`, `getMyPromoter`, `getMyCredits`, `downloadMyCertificate` (blob download with the token); removed `getMyPromoCodes`, `getMyReferralRecords`. `validatePromoCode` reads `data.valid` and `data.kind`.
- Participant: NEW `lib/promo.js` (`?code=ASF-XXXXXXXX` on ANY page is kept in sessionStorage `ndsc26.promo` by `App.jsx`; bad formats are ignored; `placeSavedCode()` asks the server and returns `{code, kind}`), NEW `components/PromoCodeFields.jsx` (CR/DR field + Club Partner field), used by `pages/ProfileSetup.jsx` (prefilled by kind, sends `crdrCode` / `clubCode`, clears the saved code after success); NEW `components/PromoCodesCard.jsx` on the Dashboard (edit until `profile.promoLocked`, then read-only, server messages such as wrong-field / own-code shown as they come). The old "Promoter" tab and `components/PromoterPanel.jsx` are deleted. `components/EventForm.jsx`: old single promo input removed (only a note when the profile has codes; the registration copies the codes on the server).
- Promoters: NEW `components/portal/PromoterBlocks.jsx` (PromoCard: Copy code, Copy share link, signed up and credited; CreditsList: paginated, name / institution / class / date only; RecognitionCard: certificate Download only when `certificateAvailable`; announcements). `pages/portal/PortalDashboard.jsx` shows them for approved applications and a "will appear after approval" note otherwise.
- Admin: NEW `admin/pages/Promoters.jsx` (sidebar item + route `/admin/promoters`): leaderboard with filters (kind, division, search, certificate, minimum credits, sort), CSV export, row drawer with recognition form and credits list (Void with reason, Restore for admin-voided only), bulk recognition with a dry-run count before Apply (max 300). Viewer = read-only. NEW `admin/pages/CertificateCard.jsx` inside Settings (super saves, editor can preview): template upload (JPG/PNG converted to JPG in the browser, or PDF), name/ID positions in percent, font size, colour, "Download preview PDF". `lib/upload.js` got `format: 'jpeg'`. `admin/lib/adminSettings.js` reads the `certificate` block.

**Files added**: `lib/promo.js`, `components/PromoCodeFields.jsx`, `components/PromoCodesCard.jsx`, `components/portal/PromoterBlocks.jsx`, `admin/pages/Promoters.jsx`, `admin/pages/CertificateCard.jsx`. **Changed**: `lib/api.js`, `lib/upload.js`, `App.jsx`, `pages/ProfileSetup.jsx`, `pages/Dashboard.jsx`, `pages/portal/PortalDashboard.jsx`, `components/EventForm.jsx`, `admin/AdminApp.jsx`, `admin/layout/navItems.js`, `admin/pages/Settings.jsx`, `admin/lib/adminSettings.js`. **Deleted**: `components/PromoterPanel.jsx`. **New env vars / endpoints / migrations**: none.

**A human must test (real Firebase + API)**: (1) open `/signup?code=<a real CR/DR code>`, sign in, the code lands in the CR/DR box; a club code lands in the club box; a club code typed in the CR/DR box shows the server message; (2) after the first registration both boxes on the Dashboard are locked; (3) an approved CR/DR and club see code, share link, counts and credited list; (4) upload a certificate template in Admin, Settings, Save, then "Download preview PDF"; tune X/Y; (5) in Admin, Promoters: flag a promoter, they can Download the PDF, others get no button; void and restore a credit; bulk dry run shows counts; (6) 360 px check of `/admin/promoters`, `/cr-dr/dashboard`, `/club/dashboard` while signed in.
**Known issues / notes**: certificate names with no Latin letters are refused by the server (`CERT_NAME_UNSUPPORTED`, Bangla needs an embedded font, not done): tell promoters with Bangla-only names to use an English name in the application. The one-time `npm run fix:referral-indexes` from Step 8 still applies. `npm run check:step0` fails (old fixture): fix or delete in Step 15.
**What the next step needs to know**: Milestone B (Step 9) and the participant part of Milestone C (Step 10) are complete in code. Next in the plan: Step 11 (admin content: segments and events, public content API), needs Step 10 backfill run first (`npm run backfill:events`, then `-- --apply`).

### Step 11: Admin content: segments and events, public content API | status: PARTIAL (CHECKPOINT 1). BACKEND for 11a, 11b, 11c DONE and tested on a real MongoDB 8 (82 checks); CLIENT (11b/11c screens and 11d switch) NOT YET DONE
(If this is the last Step 11 entry, the next account says: "Continue Step 11 from the client part (11b, 11c screens, then 11d)". The list "LEFT" below is exact.)

**DONE (backend, `asf-backend/`)**
- 11a model. `SubSegment` got the Appendix E content fields: `subtitle, order, about, roundsText, stages[{name,text}], language, notice, policy, note, syllabus[], submissionProcess[], submissionDeadline, submissionLinks[], bring, prohibited, provided, judging, rules[]` (all optional with empty defaults; old events keep working). `Segment`: `subtitle`, `tagline`, `logoUrl` are no longer required (36th GKC has no tagline; empty logo = placeholder circle on the site), `order` may be 1 to 50 (was 9).
- 11a seed. `npm run seed:content` (DRY RUN) and `npm run seed:content -- --apply`. Reads `asf-client/src/data/events.js`, upserts 9 segments and 36 events (31 pages: Fr. Timm is ONE group event `kind: group` + its 5 track sub-segments with `groupName`). Matches by slug, then by name like the Step 10 backfill, and sets the structural fields for events that have no slug yet, so it also works if `backfill:events` was never run. By default it only creates what is missing and fills EMPTY fields, so it never discards admin edits; `--force-content` overwrites content text with events.js (reset only). Prints events in the database that are not in events.js and leaves them alone. Never touches registrations.
- 11a public API. `GET /api/segments` is now content mode: visible segments sorted by `order`; each has `events` (ordered content tree; a group event has `children` = its tracks; tracks of a group are not top-level) and `subSegments` (the flat list the dashboard registers against: active, visible, not deleted, not a group; same as before). Every event carries a server-computed `registrationOpen` (participant portal open AND web mode AND `isActive` AND window AND not full) and, when false, `registrationReason`: `group | invite | onspot | portal_soon | portal_closed | event_closed | full`. `capacity`, `deletedAt`, `segment`, timestamps are not public. Header `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=120`.
- 11b/11c admin API, all under `/api/admin/content` (verifyToken + verifyAdmin at router level; viewer read-only; editor and super change; every change writes an audit entry):
  - `GET /segments` (all, with `eventCount`), `POST /segments` (name, slug?, subtitle, tagline, logoUrl, generalPolicy, isVisible; placed last), `PATCH /segments/:id` (renaming also renames `segmentName` of its events; slug locked `SLUG_LOCKED`), `POST /segments/reorder {ids[]}` (every segment exactly once), `POST /segments/:id/delete` [super] (409 `SEGMENT_HAS_EVENTS` if any event doc, deleted ones too, exists).
  - `GET /events?segmentId&q&state=active|visible|hidden|deleted|all&page&limit` (items carry `registrations {total, confirmed, pending}`, `crestCount`), `GET /events/:id`, `POST /events` (body: `segmentId`, `name`, `registrationFee`, plus any structural and content field; slug generated from the name when absent), `PATCH /events/:id` (slug locked; `segmentId` moves it; a track cannot move out of its group `TRACK_CANNOT_MOVE`; kind cannot change once it has registrations; renaming or moving a group event carries its tracks), `POST /events/:id/duplicate` (hidden copy), `POST /events/:id/remove {mode: "soft"|"delete"}`, `POST /events/:id/restore`, `POST /events/reorder {segmentId, ids[]}`.
  - Delete rules: a REAL delete happens only for a super admin, `mode: "delete"` and zero registrations; everything else is a soft delete (`deletedAt`, hidden everywhere, registrations kept) and the answer says how many registrations are affected. A group event with live tracks cannot be removed (409 `GROUP_HAS_TRACKS`); hide it instead.
  - Crest count = `podiums x prizePlaces` for crest events, 0 for money events (Hunt the Hidden) and for group events (the five tracks carry it: 5 x 2 = 10 for Fr. Timm). Stable error codes: `SLUG_EXISTS, NAME_EXISTS, SLUG_LOCKED, TRACK_CANNOT_MOVE, EVENT_HAS_REGISTRATIONS, EVENT_DELETED, GROUP_HAS_TRACKS, SEGMENT_HAS_EVENTS, VALIDATION_FAILED, NOT_FOUND`.
- The old routes `POST/PATCH/DELETE /api/segments...` still exist (Step 15 may remove them); the new screens use `/api/admin/content`. Their validation errors now carry `code: VALIDATION_FAILED`; order limit is 50.

**Files added**: `src/modules/segments/{contentFields.ts, content.service.ts}`, `src/modules/admin/adminContent.controller.ts`, `scripts/{seed-content.ts, step11-check.ts}`, `scripts/lib/eventContentPlan.ts`. **Changed**: models `subSegment`, `segment`; `modules/segments/{segments.service.ts (exports parseSubSegment, resolveTeamRules; parses content fields), segments.controller.ts (getSegments uses getPublicContent + cache header)}`; `modules/admin/admin.route.ts`; `package.json` (scripts `seed:content`, `check:step11`).
**New env vars / dependencies / migrations**: none. (Run the seed once, see below.)

**Tested** (real MongoDB 8.3 from conda-forge): `npm run check:step11` 82 checks (offline 17 + database 65): seed dry run/apply/idempotent/force, admin edits survive re-seed, tree order, Fr. Timm children, flat registration list, internal fields hidden, portal soon/open, invite/on-spot/group/full/inactive reasons, hide event and hide group, segment create/duplicate/logo rule/slug lock/rename cascade/reorder/delete rules, event create/duplicate/rename/move/track lock/group rename/delete rules (soft vs real, editor vs super)/restore/reorder, crest counts, audit actions. `npm run check:step10` (51) and `npm run check:step9` (111) still pass. `npx tsc --noEmit` 0 errors, `npm run build` OK.
**NOT tested**: real Firebase token on the new routes, anything in a browser.

**Scripts to run (human)**: after deploying the backend: `cd asf-backend && npm run seed:content` (read the output), then `npm run seed:content -- --apply`. Run `npm run backfill:events -- --apply` first if you have not (Step 10), though the seed also covers it.

**LEFT (client, `asf-client/`)**
1. 11b `admin/pages/content/Segments.jsx`: list in order, drag to reorder AND Up/Down buttons (keyboard and mobile), edit name, subtitle, tagline, general policy, visibility, logo upload (square, preview, dashed placeholder when empty; `uploadImage(file, 'admin_content')`), create, delete with the guard message (offer Hide as the safer choice).
2. 11c `admin/pages/content/Events.jsx` (+ form): list grouped by segment with filters (segment, state, search), edit form in labelled groups (Basics, Participation, Categories, Details, Rules, Submission, Registration and fee, Prize), duplicate, hide, soft delete with the registration count in the dialog, restore, reorder inside a segment, "live preview link" to `/events/<slug>`, crest count per event and a grand total with a spare percentage, one-click "Hunt the Hidden preset" (registrationType team, teamMin 2, teamMax 2, registrationFee 100, feeMode per_head, sameGender true, prizeType money). Sidebar item "Segments and Events" in `layout/navItems.js` and routes in `AdminApp.jsx`.
3. 11d: `lib/mergeSegments.js` (use `events`, `children`, `registrationReason`; derive the team shape from `registrationType/teamMin/teamMax`; keep events.js as offline fallback), `EventDetail.jsx` reads the API by slug, `Segments.jsx`, Home orbit and `SegmentLogo` use `logoUrl` with the dashed placeholder, `Cta` in `EventInfo.jsx` shows a clear message per `registrationReason`.
4. `npm run build` in asf-client, 360 px check, update this entry to DONE.

### Step 11 (client, completion: 11b, 11c, 11d) | status: DONE in code. `npm run build` PASSES in asf-client and asf-backend, `npx tsc --noEmit` 0 errors, `npm run check:content` passes. NOT tested in a real browser against the real API / Firebase
(Step 11 is now complete in code. The backend part is in the Step 11 entry above. Next in the plan: Step 12, or Step 13 / 14 as the club names.)

**DONE (client, `asf-client/src/`)**
- 11b `admin/pages/content/Segments.jsx` (route `/admin/segments`): ordered list, drag AND Up/Down buttons (saved at once through `POST /api/admin/content/segments/reorder`, rolled back on error), edit drawer (name, subtitle, tagline, general policy, visibility, logo), create (optional slug), delete (super only; the dialog offers "Hide it instead"; 409 `SEGMENT_HAS_EVENTS` is shown and Delete is disabled). Viewer = read-only. `admin/pages/content/LogoField.jsx`: upload with `uploadImage(file, 'admin_content')`, preview, dashed placeholder, Replace/Remove.
- 11c `admin/pages/content/Events.jsx` (route `/admin/events`, `?segment=<id>`): events grouped by segment; filters (segment, state, search); crest count per event and a grand total with a spare-percentage box (counts events that are on the website; money events and group pages count 0); Preview link (`/events/<slug>`); Edit/View drawer; Hide/Show; Duplicate (hidden copy); Delete dialog (shows the registration count; normal delete keeps registrations; super may erase for good only when there are 0 registrations); Restore; Up/Down reorder inside a segment (only while the filter is "Not deleted" and the search box is empty). `EventForm.jsx` groups: Basics, Participation, Categories, Details (+ rounds explained), Rules, Submission (+ rounds), Registration and fee (+ "Hunt the Hidden preset" button), Prize. `eventModel.js` converts form <-> API. An update sends ONLY the changed fields; changing categories also sends `applicabilityTags` (union of the category classes). Client checks mirror the server; server errors are shown on the form.
- 11d public switch: `lib/mergeSegments.js` rewritten for content mode (API wins over events.js for every content field, `registrationType/teamMin/teamMax/teamScope` give the team shape, categories objects become keys, group events build `tracks` and `liveTracks` from `children`, `syllabus / submissionProcess / submissionDeadline / submissionKind` map to the page fields, `feePer` follows `feeMode`). `pages/EventDetail.jsx` now uses `useFestSegments` and finds the event BY SLUG (`/events/<slug>`); a hidden or deleted event shows "Event not found"; a short "Loading event" shows while the API has not answered and the event is not in events.js. `components/EventInfo.jsx` `Cta` shows a clear message per `registrationReason` (portal_soon, portal_closed, event_closed with opening date, full, invite, onspot). Segments page, Home orbit and `SegmentLogo` need no change (they already use the merged list and `logoUrl`, with the dashed placeholder when the logo is missing). events.js stays as the offline fallback.
- BACKEND (tiny, needed by the form): `modules/segments/segments.service.ts` `parseSubSegment` accepts `null` or `""` for `registrationStart`, `registrationEnd` and `capacity` to CLEAR them (before, a date or a limit could never be removed).
- Also: `ui/Fields.jsx` (+`TextAreaField`, `SelectField`, `CheckField`), `layout/navItems.js` ("Segments" and "Events" are live), `AdminApp.jsx` (routes), `styles/admin.css` (`.cnt-*` block), `package.json` (script `check:content`), NEW `scripts/check-content-merge.mjs` (offline check of the merge layer: round trip of all events.js events, admin edits win, hidden event and hidden segment disappear, new admin-made event, API down).

**Files added**: `admin/pages/content/{Segments,Events,EventForm,LogoField}.jsx`, `admin/pages/content/eventModel.js`, `scripts/check-content-merge.mjs`. **Changed**: `admin/AdminApp.jsx`, `admin/layout/navItems.js`, `admin/ui/Fields.jsx`, `styles/admin.css`, `lib/mergeSegments.js`, `pages/EventDetail.jsx`, `components/EventInfo.jsx`, `package.json` (client); `modules/segments/segments.service.ts` (backend). **New env vars / endpoints / dependencies**: none.

**A human must do / test (needs the real database, Firebase and a browser)**
1. FIRST, once, after deploying the backend: `cd asf-backend && npm run seed:content` (read the output), then `npm run seed:content -- --apply`. Without it the API has no slugs, so the website keeps showing events.js (nothing breaks).
2. Admin, Segments: reorder with the buttons and by drag; edit a name; upload a logo (needs the Hostinger upload working, purpose `admin_content`); hide a segment and see it leave the home orbit within a minute; try Delete on a segment that has events (must be refused).
3. Admin, Events: edit a rule, a fee and the registration window of one event, clear the capacity and a date, save, and see it on `/events/<slug>` within a minute; Duplicate then Hide/Show; Delete an event that has registrations (must only hide it, registrations kept) and Restore it; press the Hunt the Hidden preset and check it shows 200 BDT for a team of 2 on the dashboard; the crest total and spare percentage.
4. Public: `/events/<slug>` for a normal event and for `fr-timm-memorial-science-olympiad` (five tracks, each with its own button); an event with the participant portal in "soon" shows "Registration will start soon."; a hidden event shows "Event not found".
5. 360 px width check of `/admin/segments`, `/admin/events` (drawer form) and `/events/<slug>`. The drawer form and rows were written to wrap, but a phone check was NOT done here.

**Known issues / notes for later steps**
- No browser test was possible in this session (the headless browser run timed out), so the screens are checked only by `npm run build`, a server-side render of `EventForm` and the merge-layer script. The Step 11 backend checks (`npm run check:step11`, 82) were NOT re-run after the tiny `null`-clearing change because no MongoDB was available; the change is 3 small `if`s, please run `STEP11_MONGO_URI=... npm run check:step11` once.
- A group event (Fr. Timm) has no crest count of its own; its tracks carry 5 x 2 = 10 (Appendix E rule). The Events screen shows this per row.
- FAQ and some counts still read `ALL_EVENTS` from events.js (static). Step 14 or 15 can switch them to the API list.
- Admin-made categories are limited to the six known bands (Primary, Junior, Secondary, Higher Secondary, Junior 6-10, Senior 11-12). A custom class range needs a developer.
- `Segments.jsx` page `oldLink` redirect and the band filter still use the static list; harmless.
- Step 12 (registrations, submissions, stats, emails) is the next step in the plan.

### Step 12: Admin registrations, submissions, stats, participant emails | status: PARTIAL (CHECKPOINT 1). 12a BACKEND written; build NOT run, NOT tested

**Done (12a, backend only)**
- Added `asf-backend/src/modules/admin/adminRegistrations.ts`; changed `admin.route.ts`, `registrations.service.ts`.
- New endpoints: `GET /api/admin/registrations` (filters: segment, event, status, paymentStatus, institution id, crdrCode, clubCode, groupName, from, to, q, page, limit; each row has `payment` with transactionId and amount), `GET /api/admin/registrations/export.csv` (editor, max 5000 rows), `POST /api/admin/registrations/bulk-status` `{ids (max 100), status, rejectionReason}` (editor, audited).
- Emails queued to leader and teammates: `registration_received` (paid), `registration_confirmed` (free or admin confirm), `registration_rejected` (with reason). The old `PATCH /api/registrations/:id/status` does the same.
- Review now claims the pending row atomically. `recomputeCreditsSafe` was already called on status change.
- New env vars: none. Scripts or migrations: none.

**Not verified**
- `npm install` failed in this session (no network), so `npm run build` did NOT run in asf-backend. Run it first. asf-client was not changed.

**Known issues**
- Bulk emails wait for the email sweeper, so it must be scheduled.
- If a payment update fails after the claim, that row keeps the new status; check it by hand.

**Remaining (older list, see Checkpoint 2 below)**
- 12a: admin Registrations screen with payment verification view (asf-client).
- 12b: `GET /api/admin/stats`, Dashboard screen, participants list + CSV.
- 12c: submissions (participant form by submissionKind, admin list, unique index (registrationId, roundKey), links[]).
- 12d: announcements edit/delete, email composer, round selection screens and emails.

### Step 12 (checkpoint 2) | status: PARTIAL. 12a screen and part of 12b written; builds NOT run, NOT tested
- Added `asf-client/src/admin/pages/Registrations.jsx`, `RegistrationStats.jsx`; changed `AdminApp.jsx`, `navItems.js`, `adminRegistrations.ts`, `admin.route.ts`.
- New endpoint: `GET /api/admin/stats`. New env vars, migrations: none.
- Stats show under the Dashboard. Event filter: click an event name in the table. No institution filter on the screen yet.
- Bulk acts on selected rows of the current page (max 50).
- **Remaining:** 12b participants list + CSV, online vs on-site totals; 12c submissions; 12d announcements, composer, round selection.

### Step 12 (checkpoint 3) | status: PARTIAL. 12c admin side done. Builds of BOTH apps PASS and backend `tsc --noEmit` is clean (this covers checkpoints 1 and 2). NOT tested with a database or browser
- Added `adminSubmissions.ts`, `Submissions.jsx`; fixed one type error in `adminRegistrations.ts`.
- New endpoints: `GET /api/admin/submissions?event=`, `GET /api/admin/submissions/events`, `PATCH /api/admin/submissions/:id/status`. No env vars or migrations.
- **Remaining:** 12c participant side (form by submissionKind, file upload, links[], unique index (registrationId, roundKey) with an index migration); 12b participants list + CSV, online vs on-site totals; 12d announcements edit/delete, email composer, round selection and round emails.

### Step 12 (checkpoint 4) | status: PARTIAL. Participant file submission added; both builds pass; NOT tested with Hostinger, a database or a browser
- Added `middlewares/checkSubmissionKind.ts`; changed `submissions.route.ts`, `SubmissionsPanel.jsx`. No new endpoints, env vars or migrations.
- Events with submissionKind `file` now require an uploaded file (server-checked). Run the Step 11 seed so events have the right kind.
- Old link submissions on `file` events stay readable; a new link on them is refused.
- **Remaining:** 12c links[] (several links are still packed into the note), unique index (registrationId, roundKey) + migration, server rule "Drive only for video"; 12b participants list + CSV, online vs on-site totals; 12d announcements edit/delete, email composer, round selection and round emails.

### Step 12 (checkpoint 5) | status: PARTIAL. 12d round selection added; both builds pass; NOT tested with a database or browser
- Added `adminRounds.ts`, `Rounds.jsx`; `registrations.roundStatus.final` added to the model (no migration).
- New endpoints: `GET /api/admin/rounds/events`, `POST /api/admin/rounds/final` `{ids, result}`. Sends in-app message + round_selected / round_not_selected email (needs the sweeper).
- Project Expo selection does not check that a video was submitted: check on the Submissions screen first.
- **Remaining:** 12d announcements edit/delete, email composer with audience filter; 12b participants list + CSV, online vs on-site totals; 12c links[], unique index (registrationId, roundKey) + migration, Drive only for video.

### Step 12 (checkpoint 6) | status: PARTIAL. 12d composer + announcement edit/delete; NOT tested with a database, mail or browser
- Added `adminCompose.ts`, `Compose.jsx` (Communication > Compose).
- New endpoints: `POST /api/admin/compose/count`, `/compose/test`, `POST /api/admin/emails`, `PATCH|DELETE /api/admin/announcements/:id`.
- Composer takes exact event / segment names. Queued only: the sweeper sends (50 per run). No rate limit yet (Step 15).
- **Remaining:** 12b participants list + CSV, online vs on-site totals; 12c links[], unique index (registrationId, roundKey) + migration, Drive only for video; creating announcements from this screen.

### Step 12 (checkpoint 7) | status: PARTIAL. 12b DONE (builds pass); 12c links[] / unique index and 12d leftovers still to do
- Added `asf-backend/src/modules/admin/adminParticipants.ts`, `asf-client/src/admin/pages/Participants.jsx`, `InstitutionFilter.jsx`. Changed `adminRegistrations.ts` (stats), `admin.route.ts`, `Registrations.jsx` (institution filter), `RegistrationStats.jsx`, `AdminApp.jsx`, `layout/navItems.js`.
- New endpoints: `GET /api/admin/participants` (filters q, institution, studentClass, gender, division, registered yes/no; page/limit), `GET /api/admin/participants/export.csv` (editor+), `GET /api/admin/institutions?q=` (20 matches). `GET /api/admin/stats` now also returns `segments[]`, `totals {registrations, all, online, onsite}`, `funnel.promoShare`; totals include deleted events so they equal the unfiltered Registrations table.
- No new env vars, no migrations.
- **Remaining:** 12c links[] + roundKey + unique index (registrationId, roundKey) + migration script + "Drive only for video" + Project Expo divisional submission slot + admin Drive access check; 12d creating announcements from the composer, "refuse to send with 0 confirmed recipients" check; final verification and HANDOFF cleanup.

### Step 13: Club offline bulk registration | status: DONE in code (CHECKPOINT 1). **`npm run build` was NOT run (this session had no npm network, node_modules could not be installed). NOT tested with a database or browser.**
(If the next account is told "Step 13 is finished", it must FIRST run both builds and `npm run check:step13`, see "A human must do" below.)

**What was built**
- Backend `asf-backend/src/`
  - NEW `models/bulkBatch.model.ts` (collection `bulk_batches`): batch code `BB-26-00001` (via `nextCode("BB")`), club application id, club name/email, club promo code, status `pending | approving | approved | rejected`, up to 500 `rows[]` (each with its check result `valid|error`, `errors[]`, and after approval `result created|failed`, `resultMessage`, `registrationsCreated`), `counts`, note, reject reason, reviewer, lease `processingUntil`.
  - NEW `modules/bulk/bulk.service.ts`: `getClubContext` (needs an APPROVED club application with an ACTIVE `club` promo code; derived from the application record, not `User.role`), `checkRows` (same function for preview and submit; the server never trusts the browser), `submitBatch`, `previewRows`, club list/detail, admin list/detail/errors CSV/reject, and `adminApproveStep` (approval in small steps, see below).
  - NEW `modules/bulk/bulk.route.ts` mounted at `/api/club-bulk` (verifyToken; rate limits `bulk-preview` 30/h, `bulk-submit` 10/h per account). NEW `modules/admin/adminBulk.ts` + routes in `admin.route.ts`.
  - `models/user.model.ts`: new `preRegistered` (bool) and `preRegisteredBy` (club promo code). `bloodGroup` and `address` are required only when `preRegistered` is false.
  - `modules/users/users.service.ts` + `users.controller.ts`: claim flow (below). `mail/templates.ts`: default text of `bulk_invite` now uses `{{clubName}}`, `{{eventNames}}`, `{{dashboardUrl}}` (an already-seeded template in the database keeps its old text, edit it in Admin, Communication, Templates if you want the new wording). `models/counter.model.ts`: `nextCode` accepts `"BB"`. `app.ts`: mounts the router.
  - NEW `scripts/step13-check.ts` + `npm run check:step13` (needs a local throw-away MongoDB, see below).
- Client `asf-client/src/`
  - NEW `lib/csv.js` (own small CSV reader, template, download), `components/portal/BulkTool.jsx` (club dashboard tool, shown only for an approved club whose promo code is active), `admin/pages/BulkBatches.jsx` (sidebar item "Bulk batches" is live, route `/admin/bulk-batches`).
  - Changed: `lib/api.js` (5 new calls), `pages/portal/PortalDashboard.jsx`, `components/CompleteProfileCard.jsx` (blood group + address for a claimed account), `admin/AdminApp.jsx`, `admin/layout/navItems.js`, `admin/ui/StatusBadge.jsx` (`approving`), `styles/club.css` (`.bulk*`).

**How it works**
1. Club (approved, code active) downloads the CSV template (columns `name,email,phone,class,gender,institution,division,district,events`; events = names or slugs separated by `;`), uploads it. The browser reads the CSV, the server checks EVERY row (name, email, Bangladesh phone, class, gender, institution must exist in the institutions list, division/district pair, events by slug or name, class eligibility via `eventProblem`, duplicates inside the file, the club's own emails, an email that already has an account, an already pre-registered email of another club, an event already registered). Nothing is saved at preview.
2. "Send valid rows" saves a `pending` batch (invalid rows are stored with their errors but never processed). Max 500 rows per batch, max 10 open batches per club.
3. Admin, Bulk batches: list with filters, drawer with every row, "Show only rows with problems", errors CSV, Approve, Reject (reason, the club sees it). Viewer is read-only; editor and super can approve/reject/export.
4. Approve = per row: create a pre-registered User (`firebaseUid` = placeholder `preregistered:<email>`, `referredBy.club` = the club code, `referredBy.crdr` = null, only the club field as the plan says), create the confirmed registrations (free events: `registrationStatus: confirmed`, `paymentStatus: not_required`, `feeCharged: 0`, `referralCodeClub` copied), call `recomputeCreditsSafe([email])` (credit = one per student, club kind), queue ONE `bulk_invite` email for a new account and an in-app notification. A failed row never blocks the others; if no registration can be saved for a row the account it just created is removed and the row is `failed` with the reason.
5. Approval runs in steps of about 6 seconds (Vercel time limit): `POST /api/admin/bulk-batches/:id/approve` returns `{done, processed, remaining, batch}`; the admin screen repeats the call until `done`. Rows that already have a result are skipped, so repeating (or pressing Approve again after a closed tab) never creates duplicates. A lease (`processingUntil`, 20 s) lets only one worker run; a second call gets 409 `BATCH_BUSY`. The batch becomes `approved` only when no valid row is left.
6. Claim: the first verified Google sign-in with the same email calls `GET /api/users/me`, which now claims the placeholder account (`claimPreRegistered`), then the dashboard shows the "Complete your profile" card (division, district already filled; the student adds blood group, address, optional WhatsApp/Facebook). `PATCH /api/users/me/profile` then sets `preRegistered: false`. If the student instead goes through `/setup` (`POST /api/users`) the pre-registered account is finished in place (no duplicate email error); codes typed there are ignored, the club code stays (locked because registrations exist).

**New endpoints**: club (Auth, approved club): `GET /api/club-bulk/events`, `POST /api/club-bulk/preview {rows}`, `POST /api/club-bulk/batches {rows, note?}`, `GET /api/club-bulk/batches`, `GET /api/club-bulk/batches/:id`. Admin: `GET /api/admin/bulk-batches` (status, q, page, limit), `GET /api/admin/bulk-batches/:id`, `GET .../:id/errors.csv` [editor], `POST .../:id/approve` [editor], `POST .../:id/reject {reason}` [editor]. Stable codes: `NO_APPLICATION, CLUB_NOT_APPROVED, PROMO_INACTIVE, NO_VALID_ROWS, TOO_MANY_BATCHES, BATCH_NOT_PENDING, BATCH_BUSY, BATCH_ALREADY_APPROVED, BATCH_REJECTED, VALIDATION_FAILED, NOT_FOUND`. Audit actions: `bulk_batch.approve.start`, `bulk_batch.approve`, `bulk_batch.reject`.
**New env vars**: none. **Migrations**: none (no index change on `users`; see deviation 1). `bulk_batches` indexes are created by Mongoose on first use.

**Decisions / deviations (change if wrong)**
1. The plan says "`firebaseUid` optional with a sparse unique index". I did NOT change the `users` index (a live database already has the non-sparse unique `firebaseUid_1`, changing it would need a risky migration). Instead an unclaimed account gets the unique placeholder `preregistered:<email>`. Every existing query by `firebaseUid` keeps working. Real Firebase uids never start with `preregistered:`.
2. Scope limit on purpose: ONLY free, single-person events. Paid events (for example Hunt the Hidden), team events that need 2 or more members, events with required extra form questions, invite-only / on-the-spot / switched-off / deleted events are refused per row with a clear message ("register on the website"). Team events with `teamMin` 1 are registered as a team of one (team name = student name). Reason: a CSV row has no teammates, payment method or transaction ID. If the club needs teams or paid events through a batch, that is a new design (Q7 follow-up).
3. The per-event registration WINDOW (`registrationStart/End`) and the participant portal state are NOT checked for a batch (offline booth registration may happen before the website opens). `isActive`, visibility mode, class eligibility, capacity and duplicates ARE checked at preview and again at approval.
4. A student who already has a real account is refused (they should register on the website, so promo-code locking rules are not bypassed). A student pre-registered earlier by THIS club can appear in a later batch (extra events); by ANOTHER club is refused.
5. Institution must already exist in the institutions list (exact name after lower-casing and removing punctuation). A club cannot create institutions.
6. The admin-side CSV import fallback (plan 8.4, "if the club does not want this tool") is NOT built. Open question Q7 is still open.
7. `bulk_invite` is sent right after the last approval step (first 50) and the rest by the email sweeper, so the sweeper must be scheduled.

**Known issues / not verified**
- `npm run build` and `npx tsc --noEmit` could not run (no node_modules). I only checked syntax: the client files with TypeScript `transpileModule` (all OK) and the backend with `tsc` filtered to my files (no syntax errors; the remaining output was only "cannot find module" noise from the missing install). EXPECT possible small type errors in `bulk.service.ts` (mongoose `lean()` types, `findOneAndUpdate` options) and fix them first.
- `scripts/step13-check.ts` was written but never run. It covers who may use the tool, every row rule, the 50-row batch with 5 bad rows (45 created, 5 errors), no writes before approval, club code only, confirmed free registrations, 45 credits, one invite email per student, repeat approval changes nothing, reject, and the claim + profile completion flow.
- The pre-registered student's phone is stored from the CSV, so Step 12 stats and CSV exports show it; their blood group and address are empty until they claim (exports use empty values).

**A human must do / test**
1. `cd asf-backend && npm install && npm run build` and `cd ../asf-client && npm install && npm run build`. Fix any error first.
2. With a local throw-away MongoDB: `STEP13_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step13` (also re-run `check:step9`, `check:step10`, `check:step11`).
3. Real test: approved club signs in, `/club/dashboard`, download template, upload a 50-row file with 5 bad rows, see the errors, send, then Admin, Bulk batches, Approve (watch the progress), check 45 registrations (Admin, Registrations) and the club credits. Sign in with one of the student emails: the account is claimed and the "Complete your profile" card asks for blood group and address.
4. 360 px width check of `/club/dashboard` (bulk tool and tables scroll inside their own box) and `/admin/bulk-batches`.

**Notes for later steps**
- STEP 12 IS NOT FULLY FINISHED even though the club said so. The checkpoint 7 entry above still lists: 12c `links[]` + `roundKey` + unique index (registrationId, roundKey) + migration script + "Drive only for video" rule + Project Expo divisional submission slot; 12d creating announcements from the composer and "refuse to send with 0 confirmed recipients". Do these next ("Continue Step 12 from the 12c leftovers") or confirm the club accepts them as known gaps.
- Step 14 (schedule, committee, About, general-fee switch) and Step 15 (hardening) are still open. Step 15 should also: add a rate limit review for `/api/club-bulk`, run `check:step13`, and decide the Q7 admin-import fallback.
- `npm run check:step0` still fails (old fixture): fix or delete in Step 15.

### Step 12c leftovers + Step 14 | status: PARTIAL (CHECKPOINT 1). Both builds pass; NOT tested with a database or browser
- Changed: `models/submission.model.ts` (`roundKey` default "main", `links[]`, unique index (registrationId, roundKey)), `app.ts`, `modules/admin/admin.route.ts`.
- Added: `modules/schedule/schedule.ts`, `asf-backend/scripts/migrate-submission-index.mjs`.
- New endpoints: `GET /api/schedule` (flat list sorted by day, order, time); `GET/POST /api/admin/schedule`, `PUT/DELETE /api/admin/schedule/:id` (writes: editor+).
- No new env vars. **Run once:** `node --env-file=.env scripts/migrate-submission-index.mjs` (in asf-backend, back up first).
- Known gaps: `roundKey` and `links[]` exist in the model only; the API and form do not write them yet, so a second-round submission is not possible yet. Schedule changes are not written to the audit log yet.

**LEFT, in order** (next account: "Continue from this checkpoint")
1. 12c: accept `roundKey` + `links[]` in submissions API and participant form; Drive links only for video; Project Expo divisional slot; admin Drive access warning.
2. 12d: create announcements from the composer; refuse to send to 0 recipients.
3. 14 schedule: audit log, admin screen (tab per day, reorder, event link), public Schedule page from API with static fallback.
4. 14 committee: `people` model, `GET /api/committee`, admin screen with photo upload, About contacts.
5. 14 About: promo video, poster, previous festivals.
6. 14 general fee switch (off by default), per-event `feeExempt`, `feeCharged`.

### Step 14 (checkpoint 2) | status: PARTIAL. Schedule screen and public page added; NOT tested with a database or browser
- Added `asf-client/src/admin/pages/Schedule.jsx`. Changed `pages/Schedule.jsx` (API, static fallback), `AdminApp.jsx`, `navItems.js`, `admin.route.ts`.
- Endpoint change: schedule update is `PATCH /api/admin/schedule/:id` (was PUT).
- No new env vars or migrations (the checkpoint 1 migration still has to be run once).
- 12d "refuse to send to 0 recipients" is already enforced (`sendSchema.expectedCount` min 1).
- Deviation: reorder is by an order number, not drag.
**LEFT:** 12c (`roundKey` + `links[]` in API and form, Drive only for video, divisional slot, Drive warning); 12d create announcements from composer; schedule audit log; committee; About content; general-fee switch.

### Step 12c (follow-up, after Step 14 checkpoint 2) | status: PARTIAL. links[] and Drive rule done; NOT tested with a database or browser
- Changed `checkSubmissionKind.ts` (validates `links[]`, Drive only for video on multi-link events), `submissions.service.ts`, `submissions.interface.ts`, `SubmissionsPanel.jsx` (sends `links[]`, keeps them when editing).
- The links are still also written into the note, so the admin screen needs no change.
- Needs the event's `submissionLinks` labels to be set (video label must contain "video"); without them the Drive rule does not apply. Single-link events are not restricted.
- No new env vars, endpoints or migrations.
**LEFT:** 12c `roundKey` / Project Expo divisional slot and admin Drive warning; 12d create announcements from composer; schedule audit log; committee; About content; general-fee switch.

### Step 14 (checkpoint 4): committee | status: committee written; NOT tested with a database, Hostinger or a browser
- Added `modules/committee/committee.ts`, `scripts/import-committee.mjs`, `lib/useCommittee.js`, `admin/pages/Committee.jsx`. Changed `app.ts`, `admin.route.ts`, `pages/Committee.jsx`, `ContactSection.jsx`, `AdminApp.jsx`, `navItems.js`.
- New endpoints: `GET /api/committee`; `GET/POST /api/admin/committee`, `PATCH/DELETE /api/admin/committee/:id` (editor+).
- Phone, WhatsApp and email are public only when `showInContacts` is on.
- Import once: `node --env-file=.env scripts/import-committee.mjs <committee-import.json>` (file is NOT in the repo; it holds personal data).
- Known gaps: photos start empty after import; no audit log entries; Committee page title session still comes from `data/committee.js`.
**LEFT:** About content (video, poster, previous fests); general-fee switch; audit log for schedule and committee; 12c `roundKey`/divisional slot and Drive warning; 12d create announcements from composer.

### Step 14 (checkpoint 5): About content | status: written; NOT tested with a database, Hostinger or a browser
- Added `modules/about/about.ts`, `lib/useAbout.js`, `admin/pages/About.jsx`. Changed `app.ts`, `admin.route.ts`, `MediaBlock.jsx`, `PreviousFests.jsx`, `AdminApp.jsx`, `navItems.js`.
- New endpoints: `GET /api/about`; `GET/PATCH /api/admin/about` (editor+, PATCH replaces the whole content).
- New collection `about_content` (one document). No env vars or migrations. Order = list order. The About intro, history and rules stay static.
**LEFT:** general-fee switch (+ per-event `feeExempt`, `feeCharged`); audit log for schedule, committee and About; 12c `roundKey`/divisional slot and Drive warning; 12d create announcements from composer.

### Step 14 (checkpoint 6): general-fee switch | status: written, off by default; NOT tested with a database or browser
- Added `modules/settings/generalFee.ts`, `admin/pages/GeneralFeeCard.jsx`. Changed settings validation/service, `content.service.ts`, `registrations.service.ts`, `bulk.service.ts`, `EventForm.jsx`, `Settings.jsx`.
- `PATCH /api/admin/settings` accepts `generalFee` (super only). Public `/api/segments` returns the effective `registrationFee` and `feeIncludes`.
- Decision (Q8 open): general fee follows the event's `feeMode` (default per registration, i.e. once per team per event). It is charged per event, not once per participant.
- Bulk upload treats fee-charged events as paid events (must register on the website).
- Known gaps: segment exemption needs the event's `segment` reference; hidden segments are not listed in the exempt list; the payment number is still "to be announced" (Q5), so do not turn the fee on before it is set.
**LEFT:** audit log for schedule, committee, About; 12c `roundKey`/divisional slot and Drive warning; 12d create announcements from composer. Then Step 15.

### Step 14 (checkpoint 7): leftovers | status: written; NOT tested with a database or browser
- Audit entries for schedule, committee and About writes (`middlewares/auditWrite.ts`; no "before" value; committee logs name, post, contact flag only).
- 12c: divisional round submission slot (`roundKey`, checked against the event's `rounds`). Admin Drive warning was already present.
- 12d: "Post as announcement" in the composer (uses existing `POST /api/announcements`). Removed the outdated note in Settings.
- Needs: the checkpoint 1 index migration, and Project Expo events carrying the `divisional` round (`backfill-event-structure` script).
- Decision (Q4 open): every registered Expo team leader sees the divisional slot; no division or date restriction.
**LEFT:** no known unwritten Step 12/14 items. Everything since Step 13 is untested against a real database and browser. Next: Step 15.

### Home page: hero redesign + registration cards | status: written; checked in Chromium with a small esbuild test page (stubbed hooks), NOT run through Vite or the full app
- Hero keeps its place and content (kicker, title, date/venue/fee, Register now, Choose your orbit). The old dotted NDSC logo on the right is replaced by the animated festival logo (right column, bleeds to the screen edge on wide screens, up to about 1000px wide). The hero is now `data-shape="dust"`, so the page's DotField no longer draws a logo there.
- Logo reveal follows `ASF26_Reveal_only_v11.mp4`: text ribbon circles the stage, platform, tower, the A launches with an exhaust trail, lettering, NOTRE DAME banner, date pill, robot boots. (The "Create_Compete_Conquer" tagline was removed at the owner's request.) After that it never stops: planet, ring on the C, iris follows the pointer, sparkles, flask bubbles, tower light, rocket flame, light sweep, orbiting ribbon, pointer parallax, an occasional glitch. Every ~5.6s the robot's hand comes out from behind its right ear and says "Hi!". Click the robot for an instant wave. Reduced motion gets the finished picture with no loops.
- Added: `src/components/hero/Hero.jsx`, `heroFx.js`, `logoMarkup.js`, `src/styles/hero.css`. Changed: `pages/Home.jsx` (uses `<Hero />`).
- `logoMarkup.js` is GENERATED from `FInal_Logo.svg` (parts tagged for animation; viewBox 806x642). If the logo file changes, the markup must be rebuilt: the generator script is not in the repo, ask for it or retag by hand (classes: lg-part, lg-A, rb-*, hand-*, planet, ringc-run, iris, twinkle, bub, beacon, flame, tagline).
- Registration cards (`PortalCards.jsx`, `styles/portals.css`): three columns of equal width, rows (picture, title, text, state, button) line up across cards via subgrid, buttons sit on one line at the bottom. Participant card is only marked by its red frame and chip, not by size. Picture, number and status behaviour unchanged.
- Known gaps: Google fonts were not available in the test page, so the title was only seen in a fallback font (check line breaks of the big title with Big Shoulders Display). Backdrop hooded-figure and world-map art were not used. `.hero` rules in `styles.css` are still there (the new `.hx` rules sit on top).
**LEFT:** open the home page in a real browser and check hero at 1366, 1920 and phone width; tune `--intro`, `--cyc` (hand timing) in `hero.css` if wanted. Everything else is as in Step 14 above; next is Step 15.

### Hero follow-up (alignment, video motions, favicon)
- Logo no longer touches the right screen edge (stage margin in `hero.css`, `.hx__stage`). Tagline removed from logo and JS.
- Added motions taken from `ASF26_Full_Reveal.jsx`: hazard stripes on the slab march, dashed lines on the tower arms flow, the "O" eye blinks (single and double), the ring on the C wobbles and a comet runs along it.
- Favicon: the full festival logo (`public/img/fest-logo.svg`) on a crimson rounded square, as `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png` in `public/`; linked in `index.html`. If the logo changes, re-render these PNGs.
- Still not run through Vite or the real app; checked only in a Chromium test page. **LEFT:** view in a real browser at 1366/1920/phone; hard refresh to see the new favicon.

### Home page: countdown wiring, FAQ preview, hero on the event banner | status: written; built with Vite and checked in Chromium with the API stubbed; NOT run against the live backend
- **Countdown now follows the admin Portals screen.** `RegistrationTimer.jsx` reads the Participant portal from `usePortals` (GET /api/portals, the same live feed as the three cards, server-corrected clock) and `getPhase` takes a new `state` field (`lib/festTimer.js`). Open without an end date counts down to the festival. Before the portal feed answers it falls back to the festival dates. `useFestSettings.js` now refreshes about once a minute (it used to fetch once and cache for ever, and swallowed errors). The admin Settings preview still calls `getPhase` without `state`: unchanged. New check: `npm run check:timer`.
- Removed: the "97 days to go / Tap the robot to say hi" line under the hero buttons, and the "Ready to take part?" strip at the end of Home (`PortalLinks` is no longer used on Home; it is still exported from `PortalCards.jsx`).
- Added: `components/faq/FaqPreview.jsx` on Home (five questions picked by position in `data/site.js` FAQ, `PICKS`; "More questions" goes to /faq). `pages/Faq.jsx` shares `faqAnswer`.
- Hero (`Hero.jsx`, `styles/hero.css`, `heroFx.js`): logo left, title, date, venue and buttons right (the Fee row is gone from the hero). Background is the event banner cut into layers in `public/img/hero/` (`hero-bg`, `hero-arc1..3`, `hero-fig`, about 190 KB in total; the 10 MB SVG is NOT shipped). The three dragon arcs and the cyborg drift slowly, the cyborg's red eye pulses, they follow the pointer a little. Removed: both rings of text, the HUD rings, floor grid, streams, aurora, click ripple, glitch flicker. The robot hand wave and "Hi!" are kept. Hero no longer has a full-screen min-height (less empty space above the content).
- **LEFT:** check the title line breaks with the real Big Shoulders font; check the live countdown after scheduling Participant registration in the admin panel (wait up to a minute for the edge cache).

### Hero scaling and phone layout
- Desktop hero is one scaled picture: `--u` / `--r` in `hero.css` (1 unit = 1px at a 1536px wide window, capped at 2400px). Every size in the hero is in `em` of `--r`, so a bigger window or a zoomed-out browser keeps the same proportions. Floor 10.5px. Up to 900px wide the hero is stacked and `--u` is 1px.
- Phone and tablet: the art box fills the hero and the three arcs and the cyborg are placed for a tall screen (`@media (max-width: 900px)` in `hero.css`), so the dragon and robot show there too, quieter behind the copy.

## 2026-12-10: Hero shine fix + site-wide banner theme (status: partial)
**Done**
- Removed the logo shine sweep (`shine-wrap`, `lgMask`, `.shine-bar`). Its mask copied the whole logo, including the hidden hand and "Hi!", so a ghost half-robot-hi showed. The real wave is unchanged.
- New palette (wine, crimson, cream) in `styles.css :root` and in the hard-coded colours of the public and admin CSS, ParticleField, index.html. Hero artwork unchanged; only its bottom fade matches the new `--bg`.
- New `src/styles/theme.css`: dragon + cyborg behind page headings (`.phead`), earth in the footer, heading rule, button gradient, nav tint.
- `npm run build` (client) passes. Backend not touched.

**Not checked:** no browser/visual check. Test every page at 360 px and desktop: contrast, heading art over text, footer.

**Left to do**
1. Page-by-page redesign in the banner style: home cards and orbit, event pages, CR/DR and Club landing pages, forms, dashboards, login/signup, schedule, committee, about, FAQ.
2. Pages with their own headers (no `.phead`) do not get the dragon/cyborg yet.
3. Remaining odd hard-coded colours (status colours left on purpose); favicons (PNG) and email templates still use old colours.
4. Unused `id="lgSrc"` group in `logoMarkup.js` defs can be cleaned up.

## 2026-12-10: Theme pass 2 (status: partial)
**Done:** in `theme.css`, banner styling for cards, panels, committee cards, portal cards, form fields, tabs, and the event page and CR/DR / Club headers; two leftover old dark colours replaced. Client build passes.
**Not checked:** no visual check. Check event, CR/DR and Club headers for art behind text, and card hover and focus.
**Left:** layout redesign of home orbit, dashboards, schedule, about, FAQ (colours only so far); PNG favicons and email template colours; remove unused `lgSrc` group.

## 2026-12-11: Theme pass 3, banner kit (status: partial)
**Done** (all in `asf-client/src/styles/theme.css`, section "BANNER KIT"; client `npm run build` passes; backend untouched)
- Banner parts rebuilt in CSS (no new image files): cream **ribbon** on every `.kicker` (hero kicker excluded); **tower truss** + antenna beside every `.phead` h1; **hazard dashes** under `.phead`, under the Home `.stats` band and at the top of the footer; **film-strip band** for `.stats` (seams, cream hairline); **date pill** for the countdown caption; cream **tags**; **halftone** corner on cards/panels/portal cards; **orbit** active node is cream, halftone ring added, `--gold` replaced by cream inside `.orbit`.
- `.phead` padding restored (pass 2 had squeezed it, so the About heading touched the next block). Dragon swirl (hero-arc2) now fades out to the right, cyborg (hero-fig) fades at the bottom.
- CR/DR hero h1 smaller so "REPRESENTATIVE" does not break mid-word.
- Removed the unused `lgSrc` group from `logoMarkup.js` (about 17 KB less). `lgRoot` is untouched.
- PNG favicons (32, 192, apple-touch) regenerated from `favicon.svg` (wine/cream). `mail/templates.ts` has no colours in it, so nothing to change there.
**Checked:** Chromium screenshots (Playwright, API stubbed, real fonts) of /, /about, /schedule, /join/cr-dr, /login at 1440 px; Home at 360 px loads without layout break (too small to judge details).
**Not checked:** /segments, event detail, /join/club-partner, signup, setup, dashboards, portal dashboards, admin panel at 360 px; hover/focus states; contrast of the cream ribbon kicker where `.kicker` sits inside coloured cards.
**Left**
1. Layout redesign (not only colours) for dashboards (`/dashboard`, portal dashboards), event detail page, schedule day list, FAQ page, forms (steps bar, success card), committee grid, admin panel (admin still has the plain wine look).
2. Hero logo shows only tower + "A" at first paint (assembly animation); check it finishes on slow phones.
3. Optional: real banner pieces as images (world-map earth strip, halftone circle) if CSS halftone feels too faint; the 10 MB SVG must still NOT be shipped, cut small WebP layers instead.
4. Local check recipe: build with dummy `VITE_FIREBASE_*` env on the command line (never in a file) and stub `/api/**` in Playwright; Firebase throws `auth/invalid-api-key` otherwise.

### 2026-12-11 follow-up to Theme pass 3
- `.phead` hazard strip is now positioned from the padding box (aligned with the content gutters) and padding-bottom raised, so it no longer overlaps the lede (seen on /committee).
- Also checked in Chromium (1440 px): /segments, /faq, /committee, /how-to-join, /join/club-partner; 360 px: /signup, /how-to-join.
- **Fixed (pass 3b):** `section.wrap.panel` (sign-up/login panel) ran edge to edge on phones; `body .wrap.panel` in `theme.css` now keeps the page gutters. How-to-join steps got cream number plates with a dashed connector. `.kicker` got a small bottom margin so the ribbon does not touch the heading.
- Still not visually checked: event detail page, dashboards (need a signed-in state), admin panel, hover/focus states.
- Event detail page (/events/:id) checked at 1440 px: fine. Art behind the hero text lowered to opacity .2 so the cyborg face does not fight the fee/notice lines. Dashboards and admin still need a signed-in check (Firebase must be stubbed or a real test project used).

## 2026-12-11: Owner changes after pass 3 (status: done)
- **Removed** the right-hand box in the Club Partner hero (logo + 4 benefit lines) and the same kind of box in the CR/DR hero (division list). Both heroes are now one column (`JoinClub.jsx`, `JoinCrDr.jsx`, `crdr.css`; dead `.crdr__map`, `.crdr__divs`, `.club__glance` CSS deleted, unused `DIVISIONS` import removed).
- **Removed** the three photos on the Home registration cards (`PortalCards.jsx`, no `photo` field any more). New card head in `portals.css`: film-strip band with seams, hazard dashes at the bottom, outlined number, cream ribbon chip (red ribbon on the Participant card). `public/img/portals/*.jpg` are no longer used and can be deleted (left in place).
- Home `.stats` band got a top margin so it no longer touches the cards.
- Checks: `check:crdr`, `check:club`, `check:portals` pass; client build passes. Screenshots checked: Home (1440 and 360), Club Partner (1440).
- Owner's rule for later steps: if a page has a side box or picture that only repeats what the text says, remove it instead of restyling it.

## 2026-12-11: Theme finish (status: done for the public site; admin only recoloured)
- Signed-in pages checked with a test-only bundle (Firebase auth mocked by a Vite alias in a config OUTSIDE the repo, API stubbed in Playwright): participant `/dashboard` and `/cr-dr/dashboard` look right in the banner style (ribbon kicker, truss, hazard dash, cream ribbon on the application card). `.tabs` got a top margin so it no longer touches the promo card above.
- **Admin panel** (`/admin`): not visually checked (the stubbed data shapes crash its Dashboard; needs real data or a test project). It only has the new wine/cream colours from pass 1, no banner parts. That is on purpose: it is an internal tool, keep it plain and readable.
- Theme work is finished. Nothing is left in the theme list except the optional: delete unused `public/img/portals/*.jpg`; check hover/focus once on a real device.
- To repeat the signed-in check: Vite config with `resolve.alias['firebase/auth']` pointing to a mock exporting `getAuth`, `onAuthStateChanged` (calls back with a fake user), `signOut`, `GoogleAuthProvider`, `signInWithPopup`. Profile endpoint is `/api/users/me` (needs `name`, `institution.name`), memberships `/api/me/portals`.

## 2026-12-11: CR/DR full profile on dashboard + admin "View profile" (status: done)
**Why:** owner: CR/DR applicants give a lot of data and a photo; they must see all of it on their dashboard, and admins need a separate view-only option next to the review.
**Changed**
- API `GET /api/applications/crdr/mine` (`crdr.service.ts getMyCrdrApplication`): now also returns `profile` = the applicant's own answers (phone, whatsapp, facebookUrl, classLevel, group, hasVolunteered, experienceDescription, hasEventExperience, reachBand, promotionPlan, motivation, drParticipationPlan; empty values left out). `photoUrl` and `institutionType` were already returned. Still NEVER returned: review score, notes, reason, history, consents.
- `components/crdr/ApplicationCard.jsx`: new "Your profile" block (photo, email, all answers). Used in `/cr-dr/dashboard` and on `/join/cr-dr` for people who already applied. After the post-festival photo cleanup `photoUrl` is null and the photo simply does not show.
- Admin: new read-only drawer `admin/pages/applications/ApplicationProfile.jsx`. In the CR/DR and Club applications tables there is a new **Profile → View** button per row (row click still opens the Review drawer). The profile drawer shows status, photo and every stored field, no status buttons, score or notes; it has an "Open review" button. Uses the existing `GET /api/admin/applications/:id`, so viewer-role admins can open it too.
- Style: `.appcard__profile`, `.appcard__photo` in `theme.css`.
**Checks:** client and backend `npm run build` pass; backend `typecheck` clean; `check:step6`, client `check:crdr`, `check:club`, `check:admin` pass. Visual check of the dashboard card at 1440 and 360 px with mocked data (photo, long answers, long Facebook link wrap). **Not visually checked:** the admin View drawer (admin pages need real data). Club dashboard is unchanged (the owner asked for CR/DR only).
**Human test:** apply as CR on a test project, open `/cr-dr/dashboard` (profile + photo), then in the admin panel click View on that row.

## 2026-12-11: CR/DR admin — College/Class filters + applicant photo gallery (status: code written, builds NOT run — no network in this environment)

**Why:** owner: the CR/DR review screen needs real filtering by college and by class (not just institution *type* and free-text search), and a photo-grid view of applicants like `/committee` shows people (photo, name below, then the must-have basics).

**Backend**
- `models/application.model.ts`: unchanged (institutionName was already a top-level field; classLevel already lives in `profile`).
- `modules/applications/review.validation.ts`: `filterShape` gained `institution` and `classLevel` (both optional strings). New `filterOptionsQuerySchema` (same shape as `statsQuerySchema`).
- `modules/applications/review.service.ts`:
  - `buildFilter`: `institution` → exact, case-insensitive match on `institutionName`; `classLevel` → exact, case-insensitive match on `profile.classLevel`. Exact (not substring) because the admin picks these from a dropdown of real stored values, not free text.
  - `rowOf`: now also returns `institutionType` and `classLevel` for crdr rows (null for club) — needed by the new gallery cards.
  - New `listFilterOptions(portal)`: `Application.distinct()` on `institutionName` and (crdr only) `profile.classLevel`, deduped and sorted. This is what fills the "College" and "Class" dropdowns — nobody types a college name by hand.
- `modules/admin/adminApplications.controller.ts`: new `filterOptions` controller.
- `modules/admin/admin.route.ts`: new `GET /api/admin/applications/options` — registered **before** `/applications/:id` (route order matters here, same as `/stats` and `/export.csv` above it).

**Frontend**
- `admin/pages/applications/Applications.jsx`: fetches `/api/admin/applications/options` on mount/portal change; two new filter dropdowns "College" and "Class" (crdr only, built from the fetched distinct lists — same `select()` helper as the existing filters, so same look and same `filters` state/page-reset behaviour). New Table/Gallery toggle (crdr only) above the data; `rowOf`'s new `institutionType`/`classLevel` ride along for free since the table already requests the same rows.
- New `admin/pages/applications/ApplicantGallery.jsx`: the gallery view. Same `data.items`/loading/error/paging as the table (no second fetch) — just a different layout: photo, name below it, then institution (+ type), class, district/division and the application code in small text. Reuses the existing `Thumb` component (broken-image fallback already handled there) and the same pager markup/classes as `DataTable.jsx`. Clicking a card opens the same review drawer as clicking a table row (`onOpen` → `open(id)`).
- `styles/admin.css`: new `.adm-viewtoggle`, `.adm-gallery*`, `.adm-gcard*` rules. Deliberately plain (border + grid), matching the existing "admin is an internal tool, keep it plain" rule from the theme-finish step — no banner/hazard styling here.

**Decision — what "address" means for CR/DR:** the CR/DR application form (`crdr.validation.ts`) has no street-address field, only `district` and `division`. The gallery card shows `district, division` where "address" was asked for. If a real postal address is wanted later, that needs a new field added to the application form and schema first — it does not exist in the data today.

**Not done (out of scope for this pass, flag if still wanted):**
- Club portal has no College/Class filters or gallery (classLevel doesn't exist for clubs; `institution` filter could be added to club too if wanted — same pattern).
- No bulk action from the gallery view (select/approve); it is read-only navigation into the existing review drawer, same as clicking a table row.

**Known issues / not tested**
- `npm install`/`npm run build` could not be run in this environment (no network, no `node_modules`). No syntax check beyond manual review and brace/paren counting.
- Not tested in a browser: the route order fix for `/applications/options` (should work — same pattern as the existing `/stats` and `/export.csv` routes placed before `/:id`), the gallery grid at phone width, and the dropdown lists when there are zero applications yet (distinct() returns `[]`, dropdown shows only "All" — should be fine but unverified).

**What a human must test (after deploy)**
1. `/admin` → CR & DR applications: College and Class dropdowns list real values and filter correctly; combine with existing filters (status, division, etc.) and confirm the count/results match.
2. Click "Gallery": photos, names and details show for every applicant on the page; paging works the same as Table; clicking a card opens the same review drawer.
3. A CR/DR application with no photo still shows a card ("No image" placeholder, not a broken layout).

## 2026-12-11: On-page SEO pass (status: code written, builds NOT run — no network in this environment)

**Why:** the owner wants ndscbd.net to rank first for "Notre Dame Science Festival / Notre Dame College Science Fest / Science Club Science Fest / GKC / NDSC Science Fest" searches. This pass covers the on-page technical SEO that lives in this repo. It does NOT cover Google Search Console verification, sitemap submission, or any DNS/Cloudflare setup — those need the owner's own account access and were explained in chat, not done here.

**Files changed**
- `asf-client/index.html`: added `<meta name="description">`, `<link rel="canonical">`, Open Graph (`og:*`) and Twitter Card tags, and two JSON-LD blocks (`EducationalOrganization` for NDSC, `Event` for the festival with its real dates/venue).
- `asf-client/public/robots.txt`: added `Disallow` for `/login`, `/signup`, `/setup`, `/dashboard` (private/account pages, previously only `/admin` was blocked) and a `Sitemap:` line.
- `asf-client/src/components/PageHead.jsx`: now also sets `<meta name="description">`, `og:title/description/url`, `twitter:title/description`, `<link rel="canonical">` and `<meta name="robots">` per page (plain DOM, no new dependency). New props: `description` (optional, falls back to the site-wide description) and `noindex` (bool, sends `noindex, nofollow` instead of `index, follow`).
- `asf-client/src/components/crdr/PageTitle.jsx` (used only by `/join/cr-dr` and `/join/club-partner`): same treatment, new optional `description` prop.
- Pages given a specific `description`: `About`, `Faq`, `HowToJoin`, `Segments`, `Committee`, `Schedule`, `JoinCrDr`, `JoinClub`.
- Pages marked `noindex` (account/private pages, previously indexable because `PageHead` set no robots meta at all): `Login`, `Signup`, `ProfileSetup`, `Dashboard`, `LoginPortal`, `PortalDashboard`.

**Files added**
- `asf-client/public/sitemap.xml`: static sitemap of the 9 public static routes (home, about, segments, schedule, committee, how-to-join, faq, join/cr-dr, join/club-partner). Does NOT include `/events/:eventId` (dynamic) — add those by hand if individual event pages should be indexed too.

**Decisions**
1. No new npm package added (no network here); per-page `<head>` updates are plain `document.querySelector`/`createElement`, matching the existing hand-rolled style — not `react-helmet-async`.
2. This app is a client-rendered SPA (no SSR/prerendering). Google's crawler executes JS and will pick these tags up, but a social-link preview (Facebook/WhatsApp) may still only see the static `index.html` tags on first paint. If guaranteed-correct link previews are wanted later, that needs prerendering/SSR — out of scope here.
3. `og:image`/`og:type`/Twitter card type are static in `index.html` (same on every page, no per-page social image exists yet).

**What's NOT done here (needs the owner's own account access, explained in chat instead):** Google Search Console property + verification, submitting `sitemap.xml` there, and (if used at all) Cloudflare DNS. None of this lives in the repo.

**Known issues / not tested**
- `npm install`/`npm run build` could not be run in this environment (no network, no `node_modules`). No syntax check beyond manual review and brace-matching.
- Not tested in a browser: per-route meta tags actually updating on client-side navigation (should work, React Router does not full-reload — verify with devtools on a deploy).

**What a human must test (after deploy)**
1. View source / Google's Rich Results Test on `/`, `/about`, `/segments`: canonical, description and OG tags present and correct.
2. `/login`, `/signup`, `/dashboard`: `<meta name="robots" content="noindex, nofollow">` present.
3. `https://ndscbd.net/sitemap.xml` and `/robots.txt` load and match live routes.
4. Share a link to `/` on Facebook/WhatsApp and check the preview card.

### 2026-12-11 follow-up to the SEO pass: fixed domain

The owner clarified: the festival site is served at **`asf26.ndscbd.net`** (a subdomain) — `ndscbd.net` (the apex) is the separate main NDSC club website, already SEO'd and already verified in the owner's Search Console as a domain property (`sc-domain:ndscbd.net`).

Every `https://ndscbd.net` written in the previous SEO pass was wrong for this project and has been changed to `https://asf26.ndscbd.net`: `index.html` (canonical, `og:url`, `og:image`, `twitter:image`, both JSON-LD blocks), `public/sitemap.xml` (all 9 `<loc>` entries), `public/robots.txt` (`Sitemap:` line), and the `SITE_URL` constant in both `PageHead.jsx` and `PageTitle.jsx`. (`contact@ndscbd.net` / `arnob@ndscbd.net` in `data/site.js` / `data/people.js` are email addresses, not site URLs — left alone.)

Because the owner's Search Console property is a **domain property** (`sc-domain:ndscbd.net`, verified via DNS), it already covers every subdomain including `asf26.ndscbd.net` — no second property/verification is needed. What's still needed there: submit `https://asf26.ndscbd.net/sitemap.xml` as a sitemap under that same property (Search Console lets a domain property take a sitemap URL on any of its subdomains).

## 2026-12-11: New 3D background ("Orbital Core") replaces the dot field (status: DONE in code; seen only as compiled shaders, NOT in a real browser)

**Why:** the owner liked the home hero but disliked the area below it (and the same on the Segments page): the old `DotField` canvas drew dots scattered in corners. Replaced by a three.js scene built from the event banner (`asf26_event_outlined.svg`): halftone globe, orbit rings, crimson dragon coils, tower truss with carriage and catch arm.

**Files added**
- `asf-client/src/components/fx/scene3d.js`: the whole scene (shaders and animation). Exports `createScene(canvas)` returning `{ setPath, dispose }`.
- `asf-client/src/components/fx/FxField.jsx`: React wrapper. Loads `scene3d.js` with a dynamic import when the browser is idle (three.js is its own ~125 kB gzip chunk, the hero is not delayed). If WebGL fails the page keeps its plain red gradient.

**Files changed**
- `asf-client/package.json` (+ lock): added `three@^0.170.0`.
- `asf-client/src/App.jsx`: `<DotField />` replaced by `<FxField />`.
- `asf-client/src/styles.css`: `.dotfield` rule replaced by `.fx3d` (fixed, z-index 0, starts at opacity 0; the scene sets the opacity). On phones (max-width 900px) `.scene` top padding reduced from `34svh` to `28px` (that big gap only existed to hold the old dot shapes).
- `asf-client/src/styles/hero.css`: `.hx__bg` got a bottom mask (last 150px fades out) so the hero melts into the 3D background instead of a hard edge.

**Files deleted:** `asf-client/src/components/DotField.jsx`.

**How it behaves**
- Home: canvas is invisible while the hero is on screen (the hero has its own banner art), then fades in as the hero scrolls away. Other pages (Segments, About, Schedule, ...): visible from the top.
- The globe sweeps left/right while scrolling and dims when it is behind the text (text stays readable). Coils and truss slide slower than the page and never run out. Pointer tilts the scene. Click/tap on empty space sends a light wave over the globe.
- `prefers-reduced-motion`: one still frame, redrawn on scroll/resize only. Tab hidden: loop paused. Phones: fewer dots, no truss, second coil hidden, globe dimmer.
- Tuning knobs are all at the top of `draw()` in `scene3d.js` (`freq`, `phase`, alpha values, positions) and the `ringDefs` array.

**Not done / notes**
- `data-shape="..."` attributes on sections (Hero, PortalCards, RegistrationTimer, OrbitSection, FaqPreview, Home) were only read by the old DotField. They are harmless now; remove them in a cleanup if wanted.
- Sections that were laid out as "text on one side, dot shape on the other" (e.g. "years of the festival" on Home) still have an empty half on desktop. The globe passes through it, but a later layout pass could widen those blocks.
- Verified here: `vite build` passes; all 6 GLSL shader pairs compile and link in a headless WebGL1 context. NOT verified: how it looks and runs in a real browser/GPU (no browser in this environment).

**What a human must test (after deploy)**
1. Home: scroll past the hero. The background should fade in smoothly (no hard line under the hero), with a halftone globe on one side and a red coil on the left edge.
2. Scroll the whole home page and `/segments`: globe moves side to side, text is always readable, no flicker.
3. Phone: no big empty gap above each section, no lag. If it is slow on a low-end phone, lower `N` and `DN` in `scene3d.js`.
4. Open DevTools console: there must be no "3D background off" warning.

## 2026-12-11 (2nd pass): the 3D background now tells a story (robot + dragon + tower + globe) (status: DONE in code; seen only as compiled shaders and a headless simulation, NOT in a real browser)

**Why:** owner tested the first version on `/committee`: globe looked like a solid red disc, things overlapped the flat robot picture in page headers, the "25 years" half on Home was still empty, and the movement had no story.

**What changed**
- `asf-client/src/components/fx/scene3d.js` rewritten. Three characters, all built from plain shapes (no model files):
  - **Globe**: halftone dots + orbit rings (kept). Bug fixed: the glow shell used `max(dot,0)` on its inside faces, which filled the whole disc. Now `abs(dot)` (a halo only). Sea dots smaller and dimmer. An invisible solid ball inside hides rings and the dragon when they pass behind the globe.
  - **Robot** (the hover bot from the logo): head follows the pointer, blinks, waves hello (on every new page, on every new chapter, and every 7 to 11 s), leans when you scroll fast, flame under it grows with scroll speed.
  - **Dragon** (the red coil of the banner as a creature, 70 body segments + head + horns + back spines): climbs in a spiral round the **tower** on the left edge; on the "25 years" section it leaves the tower and circles the globe.
  - **Year ring** round the globe on the "25 years" section: one tick per festival year (`LEGACY_YEARS`), lit one by one as the section scrolls in.
- **Story = sections.** `data-fx="chapter"` (or `"chapter:side"`) on a section replaces the old `data-shape`. Chapters on Home: `hero`, `join` (PortalCards), `stats`, `legacy:left` (the "25 years" section, left half is the free side), `timer`, `orbit`, `faq`, `partners`. Poses for each chapter are in `chapterPose()` at the top of `scene3d.js` (screen fractions: u -1..1 left to right, v -1..1 bottom to top). Poses glide into each other. To add a chapter to another page: put `data-fx="name"` on a section and add a case in `chapterPose()`.
- **Pages without chapters** (Segments, Committee, About, Schedule, ...): `genericPose()`. Robot stands beside the heading where the old cyborg picture was, then shrinks and walks down the right edge while you scroll; globe sweeps behind, dim.
- **Fits the page.** `scan()` measures the free space left and right of `main .wrap`/`.phead`. The robot is centred in the right gutter and never wider than it; the tower and the dragon's spiral stay in the left gutter. With no gutter (small screens) the robot hugs the edge, small. Phones: robot top-right, no tower, fewer dots.
- Flat pictures removed from CSS (`styles/theme.css`): the dragon swirl and cyborg `::before/::after` on `.phead`, and `::after` on `.evp__hero` / `.crdr__hero`. The 3D characters replace them.
- `FxField.jsx` passes `{ years: LEGACY_YEARS }`. `three/examples/jsm/geometries/RoundedBoxGeometry.js` is imported (part of the `three` package).
- Home: `data-shape` -> `data-fx` in `Home.jsx`, `Hero.jsx`, `PortalCards.jsx`, `RegistrationTimer.jsx`, `OrbitSection.jsx`, `FaqPreview.jsx` (none of `data-shape` is read by anything now).

**Verified here:** `vite build` passes; all shaders compile; a headless simulation (renderer stubbed) ran every Home chapter, a chapter-less page and a phone size with no exceptions and no NaN positions, and printed the expected poses (e.g. on "25 years": globe left, robot beside it, dragon head circling it, text half free).

**NOT verified (needs the owner's eyes after deploy):** how it looks. If any of these is off, the numbers are in `chapterPose()`, `genericPose()` and `fitRobot()`:
1. Robot size/position per section (`ru`, `rv`, `rs`), dragon thickness (`0.2 * ...` in `draw()`), globe brightness (`ga`).
2. `/committee`, `/segments`, `/about`: robot beside the heading, not covering text; dragon and tower in the left margin.
3. Home "25 years": globe + year ring + dragon on the left, robot next to it, ticks light up while scrolling.
4. Phone: no lag. If slow, lower `N` (globe dots) and `DN` (dragon segments) in `scene3d.js`.

**Not done / ideas:** a real dragon/robot model file (.glb) would look richer than the shapes if the owner can make one in Blender; the tower has no label; chapters for `/segments` sections (one pose per segment) are not defined yet.

---

## 2026-12-11: Step 14A (plan v5): Passes | status: PARTIAL (CHECKPOINT 1). BACKEND DONE (build + tsc pass, offline check 26/26). DATABASE PART OF THE CHECK NOT RUN. CLIENT NOT STARTED  (SUPERSEDED by CHECKPOINT 2 below: the client is now written)
(Plan file is now **ASF 2026 Master Build Plan v5**. Read U1 to U12 first; where v5 and v4 disagree, v5 wins. Rules 12 and 13 apply to every request from now on.)
(If this is the last entry, the next account says: "Continue Step 14A from the LEFT list".)

**DONE (backend, `asf-backend/`)**
- Models:
  - `user.model.ts`: `participantCode` (ASF26-00001, unique sparse index) and `pass` (sub-schema: `type` limited|full, `source` payment|event|admin|null, `grantedAt`, `rank`, `reason`, `adminGrant {active, by, at, reason}`). Index on `(pass.type, pass.source)`.
  - `subSegment.model.ts`: `grantsFullPass`, `coveredByFullPass` (both default false; the backfill script turns `grantsFullPass` on).
  - `settings.model.ts`: `passes.full {enabled, fee, title, lines[], note, salesOpen, opensAt, closesAt, capacity}`, `passes.limited {enabled, title, lines[], note}`, `payments {activeMode off|manual|gateway|both, manual {number, label, holderName, instructions, maxAgeDays, maxAttempts}, gateway {enabled}}`, `offers {mode, firstN, visibleToPublic, publicText}`. Every default is off, the fee is 0 and `activeMode` is "off".
  - `counter.model.ts`: `nextParticipantCode()` uses counter key `participant`.
- `src/modules/passes/passes.service.ts`:
  - `recomputePass(email)` is the ONLY writer of `pass.type/source/grantedAt`. Order: payment > event > admin.
    - Payment = a document in the RAW collection `payment_orders` with `{email, kind:"full_pass", state:"paid"}`. Step 14B only has to create its model on that collection name.
    - Event = a CONFIRMED registration (as leader or team member) in an event with `grantsFullPass`.
    - Admin = `pass.adminGrant.active`.
    - The write is conditional on the values read; it is idempotent and safe when run in parallel.
  - Also in this file:
    - `recomputePassesSafe(emails)` and `recomputePassesForEvent(id)`.
    - `ensureParticipantCode(email)` (safe in parallel; a skipped number is harmless).
    - `computeSales` is pure: sales are open only when the pass is enabled, fee > 0, `salesOpen` is on, the time is inside the window, the participant portal is OPEN (D26) and the pass is not sold out (D25).
    - `publicPassInfo`, `getMyPass`, `listHolders`, `passStats`, and `grantPass` / `revokePass` (both write `pass.grant` / `pass.revoke` to the audit log).
- `src/modules/passes/passFlags.ts`: `FULL_PASS_EVENT_SLUGS` = jagadish-chandra-bose, jamal-nazrul-islam, nikola-tesla, wall-magazine, scrapbook.
- Hooks: `recomputePassesSafe` runs right after every `recomputeCreditsSafe` in `registrations.service.ts` (create, cancel, admin status change) and in `bulk.service.ts` (club offline batch). The participant code is given:
  - at profile creation (`users.service.ts`, for both a new profile and a claimed pre-registered profile),
  - in `GET /api/users/me` for older profiles,
  - in the bulk club batch.
  A failure there is logged and never blocks the profile.
- Event form: `structuralFields.ts` accepts `grantsFullPass` and `coveredByFullPass` (booleans). `content.service.ts updateEventAdmin` recomputes the pass of everyone registered in the event when `grantsFullPass` changes. Public events already include both fields (nothing hides them).
- Rules:
  - D19: `generalFee.ts` is FORCED OFF (`GENERAL_FEE_RETIRED`), whatever the database says. Validation refuses `generalFee.enabled: true`. The admin settings view always shows `enabled: false`. Step 15 removes the code.
  - `coveredByFullPass` in `createRegistrationIntoDB`: for a per_head event, only the heads WITHOUT a Full Pass pay. For a per_registration event, the fee is waived when the leader holds a Full Pass. The result is stored in `feeCharged` and never recomputed.
  - A Limited person is never blocked from registering.
- Settings:
  - `PATCH /api/admin/settings` (super only, audited) accepts `passes`, `payments` and `offers`.
    - The bKash number is normalised to `01XXXXXXXXX` (non-BD numbers refused).
    - Fee: whole taka.
    - Lines: max 12, each up to 120 characters.
    - Refused: sales opening after they close (`INVALID_DATE`), and enabling the Full Pass while the fee is 0 (`PASS_FEE_REQUIRED`).
  - `GET /api/admin/settings` returns `passes`, `payments` and `offers`.
  - `GET /api/settings/public` adds:
    - `passes {full {enabled, title, fee, lines, note, opensAt, closesAt, salesOpen, soldOut}, limited {...}}`
    - `paymentMode`
    - `offer` (null unless visible AND text written)
    It NEVER contains the bKash number. The cache is still s-maxage 60, so admin edits show within about a minute.
- New endpoints:
  - `GET /api/me/pass` (signed in). Returns `{participantCode, type, source, grantedAt, title, lines, note, passes, purchase:{available:false, reason:"PAYMENT_NOT_READY", message:"Payment opens soon"}}`. It recomputes the pass first.
  - `GET /api/admin/passes?type&source&q&page&limit` and `GET /api/admin/passes/stats` (any admin).
  - `POST /api/admin/passes/grant` and `/revoke` with body `{email, reason (min 3 characters)}` (editor and super). Error codes: `PASS_ALREADY_GRANTED`, `PASS_NO_ADMIN_GRANT`, `PARTICIPANT_NOT_FOUND`. A revoke keeps Full when payment or an event still holds (`stillFull: true`).
- Scripts (`package.json`):
  - `check:step14a`: offline part + DB part. The DB part needs `STEP14A_MONGO_URI`; it refuses Atlas and drops its own database.
  - `backfill:pass-flags`: dry run by default, `-- --apply` writes. Matches by slug, prints unmatched slugs, recomputes passes of the events it changes.
  - `backfill:participants`: dry run / `-- --apply`. Syncs the User indexes, gives codes oldest first, then recomputes every pass.
  - `seed-content.ts` sets `grantsFullPass` for the flagged slugs.

**New env vars**: none. **New dependency**: none.

**Scripts to run after deploy (in this order)**: `npm run backfill:participants -- --apply`, then `npm run backfill:pass-flags -- --apply`.

**Decisions / deviations (rule 12: places where v5 could not be followed exactly)**
1. **Rejecting a CONFIRMED free registration is now allowed** (D18 needs it: "if the registration is later rejected"). Before this, only pending registrations could be reviewed. The rejection happens only when `paymentStatus` is `not_required`; `paymentStatus` stays `not_required`; the atomic claim checks `confirmed`. The admin registrations screen (client) may still show Reject only for pending rows. Check this in the LEFT list.
2. The Online Divisional Round is a round inside the three Expo events, not a separate event, so the three Expo slugs cover it.
3. `payments.activeMode` has an extra value `off` and it is the default (D20: nothing can be paid until set up).
4. Capacity "taken" in 14A = people whose Full Pass source is payment. Step 14B must ADD open orders (pending manual, and gateway orders from the last 20 minutes; D25). Free-through-event and admin passes do NOT count against the capacity. The lunch head count may need them; ask the club.
5. `limited.lines` defaults to `["No lunch or snacks"]` (editable).
6. Open questions are still open: Q14 (Hunt the Hidden covered by the Full Pass: default off) and Q15 (free-pass events list).

**Tested**: backend `npm run build` PASS, `npx tsc --noEmit` 0 errors, `npm run check:step14a` offline part 26/26.

**NOT tested**:
- The DATABASE part of `check:step14a` (about 50 checks, written but NEVER RUN). Run it first:
  `STEP14A_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14a`
  It covers: Wall Magazine team -> both Full, reject -> Limited, paid member stays Full, refund, cancel, admin grant/revoke + audit, flag toggle via the event form, coveredByFullPass fee, general fee forced off, public settings without the bKash number, sales open / sold out, offer visibility.
  A local MongoDB can be installed with micromamba from conda-forge (`micromamba create -p /tmp/mongoenv -c conda-forge mongodb`).
- Real Firebase tokens and a browser. The asf-client build was not re-run (no client file was changed).

**LEFT (in this order)**
1. Run the DB part of `check:step14a` and fix every failure.
2. Client `lib/api.js`: `getMyPass()`, `adminPasses(params)`, `adminPassStats()`, `grantPass(body)`, `revokePass(body)`.
3. Admin screen "Passes and Payments" (sidebar):
   - Tab Passes:
     - Full card: enabled, fee, title, lines editor, note, salesOpen, opensAt, closesAt, capacity.
     - Limited card: enabled, title, lines, note.
     - Holders list with filters type/source/search, Grant/Revoke dialogs with reason (editor+).
     - Stats: full, limited, by source, capacity used, salesOpen, soldOut.
   - Tab Offers: mode, firstN, visibleToPublic, publicText.
   - The Payment system tab comes in 14B.
   - Settings: hide `GeneralFeeCard`.
4. Admin event form (Step 11c): new group "Pass" with `grantsFullPass` and `coveredByFullPass` checkboxes. Admin registrations: allow Reject on confirmed FREE rows (deviation 1).
5. Participant:
   - "My pass" card on the dashboard: participant code, type, source, lines, and a "Get the Full Pass" button disabled with "Payment opens soon".
   - Pass comparison block (Full vs Limited, lines from public settings) on the registration form header and on the How to join page. Show "Full Pass sold out" when `soldOut`.
   - Success screen after registering shows the pass line; flagged events can say "This event gives you a free Full Pass".
6. `npm run build` in both apps, 360 px check, then mark this entry DONE.


## 2026-12-11: Step 14A (plan v5): Passes | status: CODE COMPLETE (CHECKPOINT 2). CLIENT WRITTEN. BUILDS NOT RUN. DATABASE CHECK NOT RUN.
(Continues CHECKPOINT 1 above. This account had no node_modules, no network and no MongoDB, so `npm run build` could not run in either app.)

**DONE in this checkpoint (client, `asf-client/src/`)**
- `lib/api.js`: `getMyPass()`. The admin calls use `useAdminApi` (get / post / patch), as the other admin pages do.
- `lib/usePassInfo.js`: one shared 60 second cache of the pass part of `GET /api/settings/public` (`passes`, `offer`, `paymentMode`). It never holds a bKash number.
- `components/pass/PassCompare.jsx`: Full vs Limited block. Everything shown (title, fee, lines, note, offer text) comes from the admin settings. It renders NOTHING until the admin enables the Full Pass, so the public site is unchanged until the club decides. `compact` is the version for the registration form. Used on How to join (`pages/HowToJoin.jsx`) and at the top of the registration form (`components/EventForm.jsx`).
- `components/pass/MyPassCard.jsx`: "My pass" card on the dashboard (code, type, source, lines, what Full adds). "Get the Full Pass" is DISABLED with "Payment opens soon" (or "sold out"). It reloads after a registration changes (`passKey` in `pages/Dashboard.jsx`), because a flagged event can upgrade the pass.
- `components/EventForm.jsx`: green note "This event gives you a free Full Pass once your registration is confirmed" for `grantsFullPass`; note "Free for people who already hold the Full Pass" for `coveredByFullPass` events that have a fee.
- `components/EventCard.jsx`: the registered panel shows the free-pass line (confirmed vs pending wording).
- Admin:
  - `admin/pages/passes/PassesPayments.jsx` (tabs Passes, Offers; the Payment system tab is added in 14B), `PassesTab.jsx`, `OffersTab.jsx`, `passForm.js` (pure helpers, tested).
  - Passes tab: numbers (full, limited, by source, capacity used, sales open, sold out); Full card (enabled, name, fee, lines, note, sales open, opens/closes in Dhaka time, capacity); Limited card (text only, it is always on); holders table with filters pass/source/search; Grant and Revoke dialogs with a reason (editor and super; super only for the settings).
  - Offers tab: mode, N, public visibility, public text. Off by default.
  - Route `/admin/passes`; sidebar item "Passes and Payments" in the Festival group.
  - `admin/lib/adminSettings.js` now also reads `passes`, `offers` and `paymentMode`.
  - Settings page: `GeneralFeeCard` is no longer shown (the file stays; Step 15 deletes it).
  - Event editor: new group "Pass" (`grantsFullPass`, `coveredByFullPass`); the old "Exempt from the general festival fee" checkbox was removed from the form (the `feeExempt` value is still kept in the model). `eventModel.js` carries both new flags, and the patch sends only what changed.
  - Registrations: the Reject dialog now says that pending AND confirmed free registrations can be rejected (deviation 1 of checkpoint 1) and that passes are recalculated. The server decides; a paid confirmed one is refused and shows in "skipped".
- `styles/portals.css` (pass block, my pass card), `styles/admin.css` (number tiles).
- `scripts/check-passes.mjs` + `npm run check:passes` (10 checks).

**Small fix outside the step (one line, needed to see the new tables)**: `admin/ui/DataTable.jsx` now reads `c.header ?? c.label`. Registrations and Participants pass `label`, so their column headings were blank before.

**Tested here**: all `asf-client/scripts/check-*.mjs` pass (admin, portals, timer, crdr, club, content, passes). Every changed client file parses (TypeScript syntax check with JSX preserved, 0 errors). The backend was not touched in this checkpoint.

**NOT tested (a human or the next account must do these)**
1. `cd asf-client && npm install && npm run build` and `cd asf-backend && npm run build` (nothing was compiled in this checkpoint; imports were checked by eye only).
2. The DATABASE part of the backend check (about 50 checks, never run): `STEP14A_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14a`. Fix every failure before 14B.
3. After deploy, in this order: `npm run backfill:participants -- --apply`, then `npm run backfill:pass-flags -- --apply`.
4. A browser at 360 px: dashboard "My pass" card, How to join with the pass block, the registration form header, admin "Passes and Payments" (tables scroll inside their own box), the event editor "Pass" group, dialogs.
5. Manual walk-through: enable the Full Pass with a fee and lines in admin, check the public pages within a minute; register a Wall Magazine team, confirm it, both members show Full on the dashboard; reject it, they are Limited again; grant and revoke in the admin and look at the audit log.

**What 14B needs to know**
- The dashboard card reads `purchase` from `GET /api/me/pass`; 14B replaces `{available:false,...}` with the real state and the button.
- `PassesPayments.jsx` has a `TABS` list: add `['payment', 'Payment system']` there.
- `usePassInfo` already returns `paymentMode`.
- Capacity "taken" must add open orders (see decision 4 of checkpoint 1).
- Open questions still open: Q14 and Q15.

**Step 14A is finished when items 1, 2 and 5 pass.** Then say: "Step 14A is finished. Do Step 14B."

---

### Step 14B: Payment orders and manual bKash | status: IN PROGRESS (14B-a code done; 14B-b, c, d NOT started)

Plan is now v5. The user said Step 14A is finished.

**14B-a done**
- New: `models/paymentOrder.model.ts`, `modules/payments/orderState.ts`, `modules/payments/orders.service.ts`, `scripts/step14b-check.ts` (`npm run check:step14b`).
- `POST /api/payments/orders {kind, method, registrationId?}` and `GET /api/payments/orders/mine`.
- `fullPassTaken()` now counts paid holders + submitted + unexpired created/processing orders. A lock row `lock:fullpass` in `counters` serialises the cap check.
- Expiry runs inside `POST .../email-sweep` and on create/mine. Every state change goes through `moveOrder` (audited).

**Tested**: backend `build`, `typecheck`, `check:step14a` offline part, `check:step14b` state machine.
**NOT tested**: the database part (20 concurrent orders, cap 5): `STEP14B_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14b`. No endpoint was called over HTTP. Client untouched.

**Decisions / notes for next account**
- A `rejected` order does not hold a seat, so 14B-b MUST re-check the cap (under the same lock) when a rejected full_pass order is submitted again.
- Reopening returns the existing open order even if a different method is asked (matters with mode `both`, 14D).
- `activeMode` stays `off` until the admin tab (14B-b) exists, so nobody can create an order yet.

**Remaining**
- 14B-b: admin "Payment system" tab + save API, participant payment screen/form, `POST /orders/:code/manual`, attempts limit, unique TrxID, waiting screen, real `purchase` in `/api/me/pass`.
- 14B-c: admin orders screen, verify/reject/refund, bulk verify, CSV, statement match, roles.
- 14B-d: on-paid effects, 3 emails, old payments migration, Hunt the Hidden view redirect.

Next prompt: "Continue Step 14B from 14B-b."

### Step 14B-b: manual system, participant side | status: CODE DONE, not tested end to end

- API: `POST /api/payments/orders/:code/manual` (rate limited, unique TrxID incl. old `payments`, attempts limit, cap re-check for rejected orders). `GET /api/me/pass` `purchase` = {available, message, order, manual}. Mode manual/both is refused without a bKash number.
- Client: `components/pass/BuyPass.jsx` (in `MyPassCard`), admin tab `PaymentSystemTab.jsx`, `adminSettings.js` now keeps `payments`.
- Passed: backend typecheck + build, client build, all client check scripts, 14a offline + 14b state-machine checks.
- NOT tested: any real database or HTTP call, browser, 360 px, keyboard. 14b database check still not run. No new automated checks for `submitManual`.
- Client validation is basic HTML rules mirroring the server (not a shared module). Server is the authority.
- WARNING: do not switch mode to `manual` on the live site before 14B-c and 14B-d: admins cannot verify or reject yet.

**Remaining:** 14B-c (admin orders screen, verify/reject/refund, bulk verify, CSV, statement match, roles), 14B-d (on-paid effects, 3 emails, migration, Hunt the Hidden event-fee screen and old view redirect). Next prompt: "Continue Step 14B from 14B-c."

### Step 14B-c: admin side | status: CODE DONE, not tested end to end

- API (`modules/payments/orders.admin.ts`, mounted on the admin router): `GET /api/admin/payment-orders` (state, kind, q, from, to; max 1000 rows), `POST .../verify` (tick + {orderCode, trxId}, max 100, editor), `.../:code/reject` (editor), `.../:code/refund` (super), `.../statement` (preview, editor). Parser in `statement.ts`.
- Client: admin tab "Payment orders" (`OrdersTab.jsx`): filters, verify, bulk verify, reject, refund, duplicate sender warning, CSV export (of the loaded rows), statement paste/upload.
- Pulled forward from 14B-d: verify and refund call `recomputePass`; event_fee orders update `registration.paymentStatus`.
- Passed: backend typecheck + build, client build and check scripts, 14b state-machine and statement checks.
- NOT tested: database, HTTP, roles, browser, 360 px, keyboard. Statement parser not tried on a real bKash export.

**Remaining (14B-d)**: 3 emails + templates (received, verified, rejected with reason); assign fullpass rank on paid; confirm/registration effects for event_fee; Hunt the Hidden participant payment screen; `migrate-payments-to-orders` script; point old payment view to the new screen. Also still to run: `check:step14b` database part. Keep payment mode `off` on the live site until 14B-d and a full manual test.
Next prompt: "Continue Step 14B from 14B-d."

### Step 14B-d: effects and migration | status: CODE DONE. Step 14B is code complete, NOT accepted (never run against a database)

- Emails `pass_payment_received` / `_verified` / `_rejected` (`orders.effects.ts`, bulk verify leaves sending to the sweeper). Full Pass rank (`counters.fullpass_rank`, kept after refund).
- Event fees (Hunt the Hidden): `GET /api/me/pass` returns `eventDues`; the My pass card shows the same payment form. Paid sets `registration.paymentStatus = verified`; the admin still confirms the registration in Registrations, as before.
- `npm run migrate:payments` (dry run), `-- --apply`. Old rows are untouched.
- Registrations page links to Payment orders; the old payment API stays until 14B is accepted.
- Passed: backend typecheck + build, client build and client checks, 14b offline checks.
- `check:step0, step1, step8, step9, step13` FAIL, and also fail on the untouched step14A-cp2 zip. Not investigated.

**To accept 14B (on a test database, not live)**
1. `STEP14B_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14b`
2. `npm run migrate:payments`, read the output, then `-- --apply`.
3. Set the bKash number and mode manual; submit; repeat a TrxID (must be refused); verify (Full once, email); reject another (email with reason); paste a statement; check the audit log; look at 360 px.

## 2026-12-11: Step 14B acceptance session (status: CODE COMPLETE, STILL NOT ACCEPTED: this environment had NO MongoDB)

**What this session did**
- Unpacked the 14B-d zip, ran `npm install` in both apps. `asf-backend`: `npm run build` PASS, `npm run typecheck` PASS. `asf-client`: `npm run build` PASS.
- `check:step14a` offline part 26/26 PASS. `check:step14b` state machine + statement match PASS. Database part SKIPPED.
- Tried to get a MongoDB here (docker daemon missing, `fastdl.mongodb.org` and `repo.mongodb.org` blocked by the sandbox proxy, no mongod on PyPI/apt). **No database test could be run.** This is the only reason 14B is not accepted.
- Read the whole 14B backend (`orders.service.ts`, `orders.admin.ts`, `orders.effects.ts`, `statement.ts`, `orderState.ts`, `paymentOrder.model.ts`, `payments.route.ts`, `migrate-payments-to-orders.ts`, `purchaseState` / `eventDues` in `passes.service.ts`). No blocking bug found by reading. Checked in particular: state machine vs U5.1; cap lock (`lock:fullpass` row in `counters`, has `expiresAt`, TTL index also clears a stale lock); unique sparse indexes (`manual.trxId`, `openKey`, ...); TrxID upper-cased by the zod schema before use; `sentAt` is `z.iso.datetime` so an invalid date cannot reach the service; rejected full_pass orders re-check the cap under the lock; `$unset openKey` on every non-open state.
- Change made: `POST /api/payments/orders` now has `limitPerAccount("order", 30, 60)` + `limitPerIp("order", 120, 60)` (window is in MINUTES in `utils/rateLimit.ts`). The plan wanted a limit on every money endpoint (Step 15 item 1).
- Fixed the stale fixture in `scripts/step0-check.ts` (Application now needs `applicationCode` and `portal` since Step 6).

**Why `check:step0` and `check:step1` "fail" (not a code defect)**
- `app.ts` runs `await dbConnect()` on every `/api` request (serverless fix, deployment fixes of 9 Dec). Without a database that gives 500, but both scripts assert 401 for "no token" routes. Their model/state parts pass; only the "401 without a token" block fails offline. They need a database now, or the assertion should be changed to accept 500 offline. `check:step8, step9, step13` simply need `STEP8_MONGO_URI` / `STEP9_MONGO_URI` / `STEP13_MONGO_URI` and print that message. So none of the "failures" listed in the 14B-d entry point to a real bug, but this is NOT proven because no database was available.

**Still to do to ACCEPT 14B (needs a human or an account WITH a throw-away MongoDB, never the live Atlas)**
1. `cd asf-backend && STEP14B_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14b` (20 concurrent orders against cap 5 must give exactly 5). Also run `STEP14A_MONGO_URI=... npm run check:step14a`, and `check:step8`, `step9`, `step13` with their URIs.
2. `npm run migrate:payments` (dry run, read the output), then `-- --apply`. Run it twice: second run must copy 0.
3. In the admin: Passes and Payments > Payment system: set the bKash number, label, instructions, mode `manual`. Then as a test participant: Get the Full Pass, submit sender number + TrxID + time. Check: a repeated TrxID is refused; a future time is refused; an old time is refused; after the max attempts it is refused. As editor: Verify (person becomes Full once, email `pass_payment_verified`), Reject another (email with the reason, participant can resubmit), Refund as super (back to Limited), paste a bKash statement (exact / mismatch / missing lists). Check the audit log shows every action, viewer role is read-only, and the pages look right at 360 px.
4. Hunt the Hidden event fee through the same flow (`eventDues` on the My pass card): paid sets `registration.paymentStatus = verified`; the admin still confirms the registration in Registrations.
5. Keep payment mode `off` on the live site until 1 to 4 pass. Do NOT touch Hostinger `upload.php`.

**Open design notes for the next account**
- The Registrations page still links to the old payment view and the old `/api/payments` routes stay until 14B is accepted (then remove in Step 15).
- Client validation for the manual form is basic HTML rules, the server is the authority.
- A migrated legacy `failed` payment becomes a `rejected` order that keeps an `openKey`, so that person gets that order back (can resubmit) instead of a new one. Intended.
- Statement parser has never been tried on a real bKash export; adjust the column names in `statement.ts` if the real file differs.

**Plan v5 progress (steps 0 to 15)**
- DONE in code: 0 to 13, 14 (all checkpoints), 14A (passes), 14B-a, 14B-b, 14B-c, 14B-d.
- NOT started: **14C** registration confirmation PDF + `/verify/:code` page, **14D** bKash Payment Gateway (needs human Step G, sandbox credentials first; only BKASH_* env names, never ask for values), **14E** T-shirt offer tools (optional), **15** hardening/testing/release (also: remove the Step 14 general fee, remove old payments routes, load test 100 manual + 50 Full Pass orders near cap, reconciliation script, RELEASE.md bKash chapter, acceptance items 1 to 25).
- Human setup still open: S6 (manual bKash number, who verifies, how often), G1 to G7 (bKash merchant account for the gateway).

Next prompt: "Accept Step 14B on a test database (the list above), then do Step 14C." (If no database is available again, say so and start Step 14C, which needs no database to write; it still needs one to test.)

## 2026-12-12: Step 14C (plan v5 U6, U8): Registration confirmation PDF + /verify page | status: CODE DONE, offline checks pass, NEVER run against a database or a real browser

**Account note:** 14B is treated as accepted by the owner's decision (it still has NOT been run against a database: see the 14B acceptance entry above, its checklist is still the way to prove it). A second account had written `receipt.ts`; this session took that file as the base (only change: one `exactOptionalPropertyTypes` fix on the card border) and built everything around it.

**What exists now**
- `asf-backend/src/modules/receipts/receipt.ts`: pdf-lib A4 drawing (header with logo + QR, Festival, Participant, Pass, Payment (only when paid), Your events, footer with page numbers). `RECEIPT_LOOK.lightPage = true` gives a plain white page. Standard fonts only: `drawable()` strips anything else; a name with no Latin letters prints a note and the code (`nameDrawable:false`). Cards never split across pages.
- `receipts.service.ts`: `gatherReceipt(email)` (reads user, CONFIRMED registrations as leader or member, schedule items by event `slug`, paid `payment_orders`, settings), `getMyReceipt` (409 `NO_CONFIRMED_REGISTRATION` when none), `verifyCode` (public: first name, pass type, confirmed count; never email/phone/school), `nameIssues` (admin list of participants whose name has no Latin letters).
- `receipts.route.ts`: `GET /api/me/registration-confirmation.pdf` (signed in, 20 per hour per account), `GET /api/verify/:code` (public, 60 per 10 minutes per IP, code must match `ASF26-\d{5,8}`, unknown or malformed returns `{valid:false}` with 200, `Cache-Control: no-store`). `GET /api/admin/receipts/name-issues` (any admin role).
- Assets: `asf-backend/assets/receipt/backdrop.jpg` (1240x1754, from hero-bg.webp, 31 KB) and `logo.png` (360x360 from logo-white.png). `npm run build:receipt-assets` turns them into `src/assets/receiptAssets.ts` (base64, so the bundled serverless function needs no file reads). Replace the two files and re-run to change the look.
- Schedule model: `ScheduleItem` in `schedule/schedule.ts` is now exported (was private) so the receipt can read it. "Day and time" shows every schedule item whose `eventSlug` equals the event's `slug`, with the date worked out from `settings.fest.startAt` (Day 1 = start date). No item: "Time will be announced".
- Client: `ReceiptButton.jsx` (shown on Dashboard > My registrations when any registration is confirmed), `pages/Verify.jsx` at `/verify/:code` (noindex), `downloadMyReceipt` and `getVerification` in `lib/api.js`, `Disallow: /verify` in robots.txt.
- `npm run check:step14c`: 33 offline checks pass (0, 1, 25 events, Bangla-only name, mixed name, 300-letter words, emoji and symbols, light page, no payment, size under 1.5 MB). Optional DB part with `STEP14C_MONGO_URI` (local only; refuses non-local URIs): pending registration not listed, leader sees teammate, member sees leader, code created when missing, verify leaks nothing, PDF from DB.
- Looked at: 1-event page, a continuation page of the 25-event PDF and the Bangla-name header as images. The QR on the PDF was decoded with OpenCV and gives `https://asf26.ndscbd.net/verify/ASF26-00042`.
- Passed: backend typecheck + build, client build, `check:step14a` offline 26/26, `check:step14b` offline, client `check:passes` 10/10.

**NOT done / to test by a human**
1. `STEP14C_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:step14c`.
2. Real flow: confirm a registration in the admin, sign in as that student, Dashboard > My registrations > Download. Open the PDF on a phone, scan the QR (must open `/verify/ASF26-xxxxx` on the live domain, which only works once this is deployed). Check a team member's PDF and a student with a Bangla-only name.
3. `VERIFY_BASE_URL` is a constant in `receipts.service.ts` (`https://asf26.ndscbd.net`). The plan did not say the QR may point anywhere else.
4. T-shirt line: the PDF has the slot (`pass.tshirt`, empty now). 14E (offer tools) is not built, so it stays empty until 14E fills it in `gatherReceipt`.
5. The admin screen for name issues has only the API (`/api/admin/receipts/name-issues`), no page yet. Small job: one table in the admin Passes or Participants area.
6. Backdrop is cropped from a 1920x1005 banner and enlarged to A4 (soft but it is a dark blurred background). Use a real portrait backdrop if the club has one.
7. Optional hardening idea: sign the QR (HMAC) if anyone worries about guessing codes. The code space is small (ASF26-00001...), the page only shows a first name, pass type and a count.

**Plan v5 progress**
- DONE in code: 0 to 13, 14, 14A, 14B (a to d, not DB-tested), **14C**.
- NOT started: **14D** bKash Payment Gateway (needs human Step G first: sandbox credentials; only BKASH_* env NAMES in code, never ask for values), **14E** T-shirt offer tools (optional), **15** hardening/testing/release (remove the Step 14 general fee, remove old `/api/payments` routes, load test 100 manual + 50 Full Pass orders near the cap, reconciliation script, RELEASE.md bKash chapter, acceptance items 1 to 25).
- Human setup still open: S6 (manual bKash number, who verifies, how often), G1 to G7 (bKash merchant account).
- Known and unchanged: `check:step0, step1, step8, step9, step13` need a database (see the 14B acceptance entry for why).

Next prompt: "Accept 14B and 14C on a test database (checklists above), then do Step 14D if the bKash sandbox credentials exist, else 14E (T-shirt offer tools), then Step 15." If no database again, say so and go on with 14E or Step 15's non-database items (remove old payment routes, RELEASE.md bKash chapter).

### 2026-12-12 database results (run by the owner on a local Docker MongoDB `mongo:7`, Windows PowerShell)
- `check:step14a`: offline 26/26 + database 50/50 PASS.
- `check:step14b`: state machine OK, statement match OK, database part OK (20 concurrent orders against cap 5 gave exactly 5, reuse of an open order, audit entries). The manual flow in the browser (checklist in the 14B acceptance entry) is still NOT done.
- `check:step14c` database part first stopped on a test-fixture mistake (Institution needs `normalizedName`); the script is fixed (also `isActive: true` on the test events) but the fixed version has NOT been run yet.


## 2026-12-12: Step 14D (plan v5): bKash Payment Gateway | status: CODE DONE and proven in MOCK mode against a real MongoDB 8 (156 + 38 checks). SANDBOX STEP NOT DONE: it waits for the four bKash sandbox values

**Owner's decision this session:** the four sandbox values (app key, app secret, username, password) will be given LATER and put ONLY in the Vercel environment of the backend. So 14D was coded now without them. **Nothing in this zip contains or needs a credential.** The gateway stays OFF until the values exist (default: `BKASH_ENV` empty).

**Account note:** 14B and 14C are treated as accepted by the owner. This session had a real MongoDB 8 (from conda-forge) and ran: `check:step14a` 26+50, `check:step14b` (20 concurrent orders, cap 5 -> exactly 5), `check:step14c` 43, `check:step14d` 38 offline + 156 database. All pass. The manual-bKash browser checklist (14B acceptance step 3) is still a human job.

### LATER STEP (needs the human): 14D-G, sandbox test with the 4 values
1. In Vercel (backend project) set: `BKASH_ENV=sandbox`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, and `API_PUBLIC_URL` (backend address, no trailing slash). Redeploy.
2. Admin > Passes and Payments > Payment system: the status box must say Ready: Yes. Press **Test connection**.
3. Run the sheet `docs/BKASH_SANDBOX_TEST_SHEET.md` (success, wrong PIN, cancel, closed browser, repeated callback, forged callback).
4. Write down the answers the sheet asks for (Execute/Query answers, payerReference, callback parameters, Query path). **The bKash paths and field names in the client were written from bKash's published Tokenized Checkout v1.2.0-beta API as used by its reference integrations; they have NEVER been run against bKash** (this environment cannot reach bKash and has no credentials). If anything differs, only `asf-backend/src/modules/payments/bkash/client.ts` needs to change (the `ENDPOINTS` table, headers, body fields); the flow and the checks do not depend on it.
5. Only after that: live values in the PRODUCTION environment, `BKASH_ENV=live`, Test connection, one small real payment, reconcile (below).

### What was built
**Backend (`asf-backend/src/modules/payments/`)**
- `bkash/client.ts` (14D-a): `gatewayStatus()`, `grantToken` (cached in the server process, refreshed a minute before expiry, falls back to a new grant), `createPayment`, `executePayment`, `queryPayment`, `testConnection`, 8 second timeout, no secret or token is logged or stored. Mock implementation for `BKASH_ENV=mock` (in memory of one server process; refused when `VERCEL_ENV=production`; a fake bKash page at `/api/payments/bkash/mock/:paymentID`).
  - Base: sandbox `https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized`, live `https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized`, override `BKASH_BASE_URL`.
  - Paths: `POST /checkout/token/grant` (headers `username`, `password`; body `app_key`, `app_secret`), `/checkout/token/refresh`, `/checkout/create` (headers `Authorization: <id_token>` with no Bearer, `X-APP-Key`; body mode 0011, payerReference, callbackURL, amount, currency BDT, intent sale, merchantInvoiceNumber), `/checkout/execute` and `/checkout/payment/status` (body `paymentID`).
- `bkash/gateway.service.ts` (14D-b): `startGatewayPayment`, `handleCallback`, `checkMyOrder`, `resolveStuckGatewayOrders` (sweeper), and `settle()` which is the ONLY place a gateway order becomes paid: Execute, then Query, then the checks (statusCode 0000, transactionStatus Completed, paymentID, invoice = order code, amount to the cent, currency BDT, TrxID present and new), then ONE atomic `processing -> paid` (`moveOrder` with a match on the paymentID). A repeated or parallel callback pays once (proved with 8 parallel callbacks).
  - Completed at bKash but amount/invoice differ, or a duplicate TrxID: NOT paid, order `failed` (`gateway.status` mismatch / duplicate_trx), audit row `payment_order.gateway_mismatch` / `gateway_duplicate_trx`. Admin sees "Check in bKash: money may have moved" in Payment orders.
  - Unknown status word is treated as failure. The status word never pays.
  - A processing order is never expired without asking bKash first; if bKash cannot be reached it stays processing.
  - Restart: pressing Pay again on a processing order first checks it, then replaces the paymentID (the old one can no longer settle the order).
  - Pass, rank, registration fee and the "verified" email follow through the shared `afterPaid()` in `orders.effects.ts` (the admin verify uses the same function now; behaviour unchanged).
- `orders.move.ts`: `moveOrder` moved here (re-exported from `orders.service.ts`), to avoid an import cycle.
- `orders.service.ts`: `expireOrders` expires only `created` orders itself and asks `resolveStuckGatewayOrders` about `processing` ones. `createOrder`: if the person has an unused (`created`) order of the OTHER method it is cancelled and a new one is made (mode both); anything further along is returned as before.
- `payments.route.ts`: public `GET /api/payments/bkash/callback` (60 per 10 min per IP; redirects to `<first CLIENT_URL>/dashboard/payment/result?order=CODE`), `POST /api/payments/bkash/create {orderCode}` (20/h per account), `POST /api/payments/orders/:code/check` (30/h). Public mock page routes answer 404 unless the mock is on.
- `orders.admin.ts`: `GET /api/admin/payments/gateway-status` (any admin; yes/no only), `POST /api/admin/payments/test-gateway` (super, 10/h; token only, audited as `payment_gateway.test_ok|test_failed`). Order list now returns `gateway.paymentId/trxId/status` (never `gateway.raw`).
- `internal.route.ts`: the existing `POST /api/internal/email-sweep` also settles stuck gateway orders (bounded to about 4 s), so the existing GitHub scheduled job needs no change. Also `POST /api/internal/payments/sweep` (same CRON_SECRET). The cron must run at least every 10 minutes.
- `settings.service.ts`: mode `gateway` or `both` is refused (`GATEWAY_NOT_READY`) unless the gateway is usable (env + credentials + API_PUBLIC_URL, or the mock outside production).
- `passes.service.ts`: `GET /api/me/pass` `purchase` and `eventDues` now carry `methods: { manual, gateway }`, the open order of ANY method (with `method` and `gateway.status`), and the manual details when manual is on or the order is manual.
- `.env.example`: BKASH_* names, `API_PUBLIC_URL`.
- Scripts: `npm run check:step14d` (offline contract tests of the client with a pretend bKash + the database drills in mock mode: success through the real HTTP callback, 8 parallel callbacks, wrong PIN, cancel, forged callbacks, amount and invoice tamper, closed browser, abandoned payment, bKash down, duplicate TrxID, restart, mode switching, cap, event fee, HTTP surface, secrets absent from stored data); `npm run reconcile:payments -- statement.csv [--from= --to= --method=]` (renamed in Step 15, now covers manual orders too; read-only: matched, amount differs, paid here but not in the statement, statement lines with no order).

**Client (`asf-client/src/`)**: `components/pass/BuyPass.jsx` (Pay with bKash, manual, both, "Check payment", "Start again", switch method), `pages/PaymentResult.jsx` at `/dashboard/payment/result` (reads the order state from the API, never decides), admin `PaymentSystemTab.jsx` (modes gateway and both, read-only status box, Test connection; saving also sets `gateway.enabled` to match the mode), `OrdersTab.jsx` (more states, Method column, bKash TrxID, refund hint), `lib/api.js` (`startBkashPayment`, `checkPaymentOrder`, `getMyPaymentOrders`).

### Env var NAMES (backend, Vercel; values only there)
`BKASH_ENV` (mock | sandbox | live; empty = gateway off), `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, optional `BKASH_BASE_URL`, `API_PUBLIC_URL`. `CLIENT_URL` (first entry) is where the result page redirect goes.

### Decisions and things to know
1. `gateway.enabled` and `activeMode` both exist; the admin tab keeps them in step. A gateway payment is offered only when mode is gateway or both AND `gateway.enabled` AND `gatewayStatus().usable`.
2. Processing window after the payment is created: 60 minutes (`PROCESSING_WINDOW_MS`); the sweeper starts looking after 5 minutes (`SWEEP_AFTER_MS`). A created-but-not-started gateway order still expires after 20 minutes. These count against the Full Pass cap while unexpired, as before.
3. On the callback with `status=success`, if Execute answers a definite error and Query shows no completed payment, the order is closed as failed (so the participant gets "Try again"). The sweeper never does that (it cannot tell "still typing the PIN" from "abandoned"; it waits for expiry).
4. The mock keeps its payments in memory of one process: use it for local runs (`BKASH_ENV=mock`, `API_PUBLIC_URL=http://localhost:5000`) and the drill script, not on a Vercel preview with several instances.
5. Gateway refunds are only RECORDED here (D27); send the money back in the bKash merchant panel.
6. Not done by choice: IPN/webhook (the plan uses Execute + Query), stored-agreement checkout, payment by `payerReference` = phone number.

### NOT tested
Anything against the real bKash (sandbox or live); a browser pass over the new dashboard buttons and the result page (client builds and the client check scripts pass; the flow was exercised through the API and the real callback route only); 360 px layout of the new buttons; the Vercel cron timing; `check:step0, 1, 8, 9, 13` (unchanged, they need a database and their own URIs).

### Plan v5 progress
- DONE in code: 0 to 13, 14, 14A, 14B, 14C, **14D**.
- LATER (human, needs the 4 values): **14D-G** sandbox run (sheet above), then live values.
- NOT started: **14E** T-shirt offer tools (optional; fills `pass.tshirt` in the PDF via `gatherReceipt`), **15** hardening/testing/release (remove the Step 14 general fee, remove old `/api/payments` routes after 14B acceptance, load test 100 manual + 50 Full Pass orders near the cap, RELEASE.md bKash chapter: how to switch modes, rotate credentials, go live; acceptance items 1 to 25; the name-issues admin page from 14C).
- Human setup still open: S6 (manual bKash number, who verifies), G1 to G7 (merchant account), the four sandbox values.

Next prompt: "Step 14E (T-shirt offer tools), then Step 15" or, once the values are set in Vercel, "Run the sandbox sheet for 14D and fix what differs."


## 2026-12-12 (later): Step 14E (plan v5): T-shirt offer tools | status: DONE and proven against a real MongoDB 8 (`check:step14e` 10 offline + 56 database = 66 checks, run 3 times, stable)

Everything is OFF and HIDDEN by default (mode off, visibleToPublic false). With the offer off nothing is visible anywhere and a draw is refused.

### What was built
**Backend**
- `models/offerDraw.model.ts` (collection `offer_draws`): drawNo (unique), at, pool {kind, subSegment, label}, poolSize, count, winners[{email, notified}], by, redraw.
- `modules/offers/offers.qualify.ts`: `qualifiesWith` (first_n: Full Pass holder with `pass.rank` set and <= N; lucky_draw: listed in any stored draw; Limited never; a Full Pass without a rank (free through event, admin grant) never in first_n), `offerLineFor(email)` (one line, empty unless the offer is VISIBLE and the person qualifies; used by `GET /api/me/pass` as `offer` and by the confirmation PDF `pass.tshirt`), `decorateHolders` (adds `tshirt` to the admin Passes list; shown to admins regardless of public visibility).
- `modules/offers/offers.service.ts`: `drawWinners` (super only, offer must be in lucky_draw mode), `listDraws`, `offerSummary`, `secureShuffle` (crypto.randomInt Fisher-Yates).
- `modules/offers/offers.controller.ts` + routes in `admin.route.ts`: `GET /api/admin/offers/summary`, `GET /api/admin/offers/draws` (any admin), `POST /api/admin/offers/draw` (super; body pool, subSegmentId?, count, confirmRedraw?, afterDraw?).
- `mail/templates.ts`: new template key `offer_winner` (editable in Admin > Emails like the others).
- `passes.service.ts` `listHolders` now returns `rank`.
- `scripts/step14e-check.ts` + `npm run check:step14e` (needs `STEP14E_MONGO_URI`, own database, dropped at start and end; uses the mock bKash for the payments).

**Client**
- Admin > Passes and Payments > Offers: new **Lucky draw** panel (`DrawPanel.jsx`): pool, event, number of winners, "Draw winners", list of stored draws, **Download winners (CSV)**, a confirmation dialog for "Draw again". For first_n it shows how many people qualify now.
- Admin Passes list: new columns **Rank** and **T-shirt** (Qualifies).
- Participant pass card: "T-shirt offer: ..." line when visible and qualifying. The confirmation PDF already had the row (empty rows are not drawn).

### Rules implemented (decisions)
1. **Pools:** all Full Pass holders; Full Pass holders with a confirmed registration (leader or team member); Full Pass holders confirmed in one event. The pool is ALWAYS limited to Full Pass holders because the plan says the Limited Pass never qualifies (plan U7 also says "all participants with a confirmed registration": that wording was narrowed on purpose; change `poolEmails` in `offers.service.ts` if the club wants Limited people in).
2. **Stored once, audited:** a draw is one `offer_draws` row plus an audit row `offer.draw`. `drawNo` is unique, so two admins pressing Draw together store ONE draw (the other gets DRAW_RACE).
3. **Draw again:** needs `confirmRedraw` and the number of the draw it follows (`afterDraw`); it picks EXTRA winners among people who have not won yet, never removes an earlier winner, and is audited as `offer.draw_again`. Nobody left in the pool gives EMPTY_POOL; asking for more winners than people left returns just those left.
4. **Notified once:** each winner is claimed with one atomic update (`notified: true`) BEFORE the in-app message (type system) and the `offer_winner` email are queued, so a person is never messaged twice. If the server dies in the middle of a draw, some winners may have `notified: false` and no message; the winners CSV shows the Notified column (there is no automatic resend, by design, to rule out duplicates).
5. **first_n order:** rank is the order in which payments became paid (`fullpass_rank` counter). The drill proved: 30 payments at the same time give ranks 1 to 30 with no gap or duplicate and exactly N qualify; payments one after another get ranks in that order; a refund keeps the rank but the person is no longer Full so does not qualify.
6. Public pass info (`offer: {text}`) was already in 14A and still needs visible + mode not off + text written.

### NOT tested
A browser pass over the new Draw panel and the new columns (client builds; the API is proven by the drill); the draw CSV opened in Excel; 360 px layout; real email delivery of `offer_winner` (the queue stores them; MAIL_PROVIDER was none in the drill).

### Plan v5 progress
- DONE in code: 0 to 13, 14, 14A, 14B, 14C, 14D, **14E**.
- LATER (human, needs the 4 values): **14D-G** sandbox run (`docs/BKASH_SANDBOX_TEST_SHEET.md`), then live values.
- NOT started: **Step 15** hardening and release: remove the Step 14 general-fee code and old `/api/payments` routes after 14B acceptance; load test (100 concurrent manual submissions, 50 concurrent Full Pass orders near the cap, timings and MongoDB ops/s); `docs/RELEASE.md` bKash chapter (switch modes, rotate credentials, go live, verify manually, who has the editor role); acceptance items 1 to 25 of plan U11; the name-issues admin page from 14C; indexes and rate limits review for every payment/pass/receipt/verify endpoint (callback already tested with forged and repeated calls in `check:step14d`).
- Human setup still open: S6, G1 to G7, the four sandbox values.

Next prompt: "Do Step 15 (hardening and release) of Plan v5" (or first the sandbox run once the four values are in Vercel).


## 2026-12-13: Step 15 (plan v5): hardening and release | status: DONE in code and proven by scripts; REAL-WORLD items listed under "Left"

Proof, from this session on a local MongoDB 8 (not Atlas): `npm run check:all` = **19 of 19 passed** (`STEP_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:all` in `asf-backend`; it runs check:step1, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14a, 14b, 14c, 14d, 14e, 15, audit:routes, scan:secrets, load:test). `ui-audit.py`: 12 public pages x 360 and 1280 px: no sideways scroll, no serious accessibility violation (axe, WCAG 2 A and AA). Client `check:*` and `npm run build` pass.

**Read first, new docs (all in `docs/`):** `RELEASE.md` (what runs where, env var NAMES, first deploy order, CORS, mail DNS, sweeper, roles, backups and restore, key rotation, after the festival, troubleshooting, **bKash chapter**), `ACCEPTANCE.md` (items 1 to 25 with status and proof, what Step 15 found, known gaps), `MANUAL_TEST_SHEET.md` (browser items), `ROUTE_AUDIT.md` (generated), `LOAD_TEST_RESULT.md` (generated), `BKASH_SANDBOX_TEST_SHEET.md`.

### A real bug found and fixed
**Event capacity could be oversold:** 100 simultaneous registrations for a 60-seat event stored 100. Fixed with `utils/lock.ts` (`withLock`, a MongoDB lock row that expires after about 15 s, with back-off so waiting people do not burn database operations); `registrations.service.ts` takes the seat inside the lock (new error code `EVENT_FULL`), the Full Pass cap uses the same helper. Load test now: exactly 60. Trade-off to remember: a capped event serves roughly 10 to 15 registrations per second; others wait a moment or see 503 BUSY "Many people are registering right now".

### Changes
- **Removed:** the old `/api/payments` list, /me, /:id, status routes (and `payments.controller/service`); `/api/email-logs`, `/api/referral-records`; the retired `/api/applications` stubs; old admin routes under non-admin paths (`GET /api/registrations`, `PATCH /api/registrations/:id/status`, segment writes and `/all`, `POST /api/announcements`, `GET/PATCH /api/submissions` admin ones, referral-code create/list/me/status, institution create/edit); the camelCase route aliases; the Step 14 **general fee** (code, setting, model field, client card, `feeIncludes`); the `User.role === "admin"` admin fallback (`AdminAccess.legacy` is gone). Data and models were not touched; the old `Payment` model is still used by the event-fee registration flow.
- **Before deploying this release on an old database run `npm run migrate:admins` (lists) then `-- --apply`** so no old-style admin is locked out. (ADMIN_BOOTSTRAP_EMAILS always works.)
- **Rate limits** added (`limitPerAccount` / `limitPerIp` are now named so `audit:routes` can see them): profile create and edit, promo edit, teammate lookup, registration create and cancel, submissions, notifications, `/api/me/pass`, `/api/payments/orders/mine`, upload ticket (the inline counter was replaced by the middleware), promo validate, mock bKash pages.
- **Security headers** on every API answer (nosniff, frame deny, no-referrer, permissions policy, HSTS in production, `x-powered-by` off, `Cache-Control: no-store` on private API paths; public lists stay cacheable); website headers in `asf-client/vercel.json` (no CSP, see gaps). `express.json` limit 200 kb.
- **Error code** `PAYMENT_MODE_OFF` when the mode is off (plan item 21); `PAYMENT_CLOSED` when the mode is on but not for that method.
- **Indexes** added: payment_orders (state+method+updatedAt, state+createdAt), users (pass.type+pass.rank), notifications (userEmail+createdAt). `npm run ensure:indexes` creates every declared index on the production database (never drops).
- **Client:** `/segments` header and `.phead h1` no longer scroll sideways at 360 px (`styles.css`); `scripts/ui-audit.py`.
- **New scripts (asf-backend):** `check:all`, `check:step15` (headers, CORS exactness, removed routes, EVERY signed-in route refuses no token (real route table), admin identity, rate limits fire, public routes leak no personal data, indexes and TTLs, manual payment rules, reject email carries the reason, verify, refund, statement match), `audit:routes [--write]`, `scan:secrets [dir]` (also run on the unzipped release), `load:test`, `backup [--out dir | --verify dir]`, `clear:photos [--yes]`, `ensure:indexes`, `migrate:admins [--apply]`, `reconcile:payments`. The old `step0` check was deleted (replaced by step15). `step1`, `step13`, `step14a`, `step14d` checks were updated to the new behaviour (step13's expectation was already stale before this step).

### Left (needs a person, or a later session)
1. **bKash sandbox and live runs** (needs the four values in Vercel): `docs/BKASH_SANDBOX_TEST_SHEET.md`, then `RELEASE.md` chapter 14 "Going live". Unchanged from the 14D note: paths and field names are from bKash's published API and were never run against bKash.
2. **Signed-in screens in a real browser** (dashboard buttons, result page, admin Payment system and Draw panels, PDF look, 360 px of dashboards and admin): `docs/MANUAL_TEST_SHEET.md`.
3. **Content-Security-Policy** for the website: not set (needs a browser pass with Firebase and fonts).
4. **Real Atlas load**: the numbers in `LOAD_TEST_RESULT.md` are from a local MongoDB. Operations per request are what to plan with (registration 21, Full Pass order 15, manual submit 8, application 5). A burst of 100 registrations is about 2,100 operations: on Atlas free (about 100 ops/s) it drains in tens of seconds. Consider an M2+ cluster for the opening day, or spread announcements.
5. **Scheduled job** file (`.github/workflows/email-sweep.yml`) and `hostinger/` are NOT in this zip (they live in the club's repository): set the cron to every 5 minutes (it also settles stuck bKash orders).
6. **Name-issues admin page** (noted in 14C) was not built: it is a feature, not hardening.
7. Human setup still open from the plan: S6 (manual bKash number and who verifies), G1 to G7 (merchant account), weekly `npm run backup` and `reconcile:payments`, deleting uploaded photos about 20 June 2027 then `npm run clear:photos -- --yes`.

### Plan v5 progress
All build steps (0 to 15 including 14A to 14E) are done in code. What remains is operations and the real-world items above.

Next prompt, once the four bKash sandbox values are in Vercel: "Run the sandbox sheet for 14D and fix what differs." Before the festival: "Walk me through the manual test sheet" (or give me the failures you found).

## Fix session 2026-12-22: dashboard role choice and registration card
- **Dashboard (client):** new page `/start` (`pages/ChooseRole.jsx`, styles in `portals.css`). The navbar "Dashboard" button goes there when the signed-in account has no dashboard yet (no participant profile, no CR/DR or Club application, not admin); before it went to `/dashboard` and then `/setup`. `/start` shows three cards (Participant, CR & DR, Club Partner): a role the account already has opens its dashboard, the others lead to `/setup` or the apply page. Exactly one existing dashboard: it redirects straight there. `PortalRoute` "No ... application found" now also offers "Choose another role", and `/setup` has a "Choose a different role" link. `ProtectedRoute` still sends an account without a participant profile to `/setup`, so `/dashboard` never shows before setup.
- **Registration card PDF (backend):** `modules/receipts/receipt.ts` header redrawn: the festival logo (`assets/receipt/logo.png` replaced by the festival logo, 640 px, transparent; `src/assets/receiptAssets.ts` regenerated with `node scripts/build-receipt-assets.mjs`) with the festival title in large bold capitals beside it, a "Registration confirmation" ribbon, the participant code, QR on the right, dashed divider. Section headings have an accent bar, cards an accent stripe. The light-page option draws a dark box behind the logo. The old NDSC club logo is no longer used on the card.
- **Checked:** backend typecheck 0 errors, backend and client builds, `check:step14c` 33 passed (DB part skipped), sample PDFs rendered (dark and light) and looked at.
- **NOT checked:** `/start` and the navbar change in a real browser with a real Google sign-in.

## Telegram bot backend 2026-12-24 (bot-first linking/email)
- Backend only, client untouched. Full guide: `DEPLOY-TELEGRAM.md` (zip root). Supersedes the buildchecked hardened zip.
- **Added:** `src/modules/telegram/` (signature.ts pure HMAC, telegram.service.ts logic over injected store, telegram.deps.ts Mongo/Brevo/welcome wiring, telegram.route.ts), `src/models/telegramAccount.model.ts` (bot-first accounts, deliberately not `users` rows), `src/models/internalNonce.model.ts` (Mongo TTL replay store), `tests/telegram.test.ts` (22 mock tests, `npm run test:telegram`).
- **Routes:** signed `POST /api/internal/telegram/link|email/start|email/verify|lookup` (contract shapes, 503 fail-closed without `INTERNAL_SHARED_SECRET`, signature pre-check before DB middleware in app.ts, raw-body capture in express.json verify hook); signed-in `POST /api/users/me/telegram/link-token` mints the 15-min deep link. Frontend button + BotFather Web Login/OIDC are the next step.
- **Changed:** `user.model.ts` (telegramId unique sparse, link-token hash/expiry, email-code fields, emailVerifiedAt), `config/env.ts` (`INTERNAL_SHARED_SECRET` optional, `TELEGRAM_BOT_USERNAME` default annualfestbot), `mail/welcome.ts` (`sendWelcomeForTelegram`: no 24h window, same once-only welcome_mails row), `middlewares/originCheck.ts` (exempts signed telegram routes), `scripts/audit-routes.ts` (allow-list), `scripts/ensure-indexes.ts` (now imports app so models register; before it listed nothing), `.env.example`, `package.json` test script.
- **Rules:** never auto-merge on typed email (`email_taken`); lookup returns verified email only; code 10 min/5 attempts/60s cooldown/5-per-hour per telegram+email (Mongo counters); repeat verify idempotent, welcome once.
- **Checked:** tests 22/22, typecheck pass, tsup build pass, audit:routes 149/0 problems, HTTP smoke unsigned 401 / unconfigured 503 / valid-sig passes signature layer. NOT live: Atlas, Brevo delivery, Telegram webhook, Vercel.

## v13 close-out 2026-12-25 (CURRENT — supersedes the historical sections above)

This is the current state. Everything above this section is history
(earlier steps/versions); where it conflicts with this entry, this
entry wins. Do not treat historical sections as current.

- **Phone login/signup:** signup happens in the Telegram bot
  (@annualfestbot); the website logs in with the confirmed phone
  number, and the one-time code arrives in the user's Telegram chat
  (never SMS, never on the call number). The PhoneSignup preview card
  is fully clickable and launches https://t.me/annualfestbot (inner
  Start / Open Telegram App options kept; no auto-launch on page load).
- **Reg ID = participant code:** the site backend alone issues the
  Reg ID (ASF26-00001 sequence, signed
  `POST /api/internal/telegram/register`); it is the participant code,
  shown in the bot on registration success and in My registration.
  The bot never invents one — while the backend is unreachable it
  shows pending text and syncs the Reg ID once connected.
- **Institutions:** searchable EIIN institution list (4,168 entries)
  plus an "Others" option in registration.
- **Payments:** direct bKash only. PortPos was REMOVED in v13 —
  ask Man's confirmation before adding PortPos in any future zip.
  aamarPay is also removed completely; do not re-add either without
  explicit direction.
- **Checks (2026-12-25):** backend typecheck pass, telegram tests
  40/40, client build pass, route audit 156 routes / 0 problems
  (`docs/ROUTE_AUDIT.md`, regenerated 2026-12-25). Live deployment
  still to be preview-tested by the admins.

- **Team members by phone (25 Dec 2026):** event team form accepts
  teammate email OR phone number. Phone resolves against stored DB
  numbers (telegram_accounts callPhone/phone, then profile phone) to
  the same account; same institution/gender/eligibility/duplicate
  checks; normalized +8801... stored on the team member record;
  phone-added members also get a Telegram bot notice when linked.
  No new env vars.

### Segment logos and event pictures (2026-12-29) | status: written; builds and client checks pass; NOT tested against the live database or Hostinger
- Report: logos uploaded in admin did not show on the home segment section or the Segments page. The save -> API -> page path reads correctly in code; the live data could not be checked from the build session, so the exact cause is NOT confirmed.
- Changed: home orbit ring nodes now show the segment logo (before, only the centre did); /api/segments edge cache cut from 300s (+600s stale) to 30s (+60s); admin image field says "Does not load" with the link instead of "No logo yet".
- New: `SubSegment.imageUrl` (admin, Events, "Event picture"), shown on /events/<slug>. Separate from `Segment.logoUrl`, which shows small beside the segment name there. No picture = dashed placeholder.
- Deploy BOTH asf-backend and asf-client. Old backend would reject or drop `imageUrl`.
