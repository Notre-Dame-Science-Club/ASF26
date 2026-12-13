# Acceptance checklist, Step 15 result

Plan v5 section 15 (items 1 to 15) and U11 (items 16 to 25). "Auto" means a script proves it (run `npm run check:all` in `asf-backend`; the client checks run with `npm run check:*` in `asf-client`; the browser audit is `asf-client/scripts/ui-audit.py`). "Manual" means a person must do it in a browser: the steps are in `MANUAL_TEST_SHEET.md`. Nothing below is marked done unless it was run.

Last full run (Step 15 session, local MongoDB 8, no Atlas): `check:all` 19 of 19 passed, `audit:routes` 144 routes 0 problems, `scan:secrets` 0 findings, `ui-audit.py` 24 of 24 pages without sideways scroll and without serious accessibility violations (12 public pages at 360 px and 1280 px).

| # | Item | Status | Proof and what is left |
|---|---|---|---|
| 1 | Three registration cards below the hero, "will start soon" | Manual | client `check:portals` covers the state logic; the look is in the manual sheet |
| 2 | Sign up and Login menus, keyboard, touch, mobile | Manual | `ui-audit.py` shows /login and /signup have no sideways scroll and no serious accessibility violation |
| 3 | Admin opens, closes, extends, schedules each portal; one minute; audit log | Auto + manual | `check:step1`, client `check:portals`; "within one minute" on the live site is manual |
| 4 | Closed or not-open portal rejects at the API | Auto | `check:step1` (portal gate is on every submit route, with its error codes); `check:step15` section 4 (every signed-in route refuses an unsigned call) |
| 5 | CR/DR page and form follow Appendix A; Dhaka refused for DR; 10 MB photo stored small | Auto + manual | `check:step6` (server refuses Dhaka for DR); page text and the 10 MB photo are manual |
| 6 | Club page text and form sections | Auto + manual | `check:step7`; exact Appendix B text is manual |
| 7 | Confirmation, email, dashboard status, one application per account | Auto + manual | `check:step6`, `check:step3`; confirmation screen is manual |
| 8 | Admin review, bulk actions, one email and one code per approved promoter | Auto + manual | `check:step8`; screens are manual |
| 9 | Promoter dashboards and online certificate | Auto + manual | `check:step9` (111 checks); screens are manual |
| 10 | Credit rules (8.2) | Auto | `check:step9` |
| 11 | Participant flow unchanged | Auto + manual | `check:step10`, `check:step11`, `check:step14a`; a click-through with an old account is manual |
| 12 | Class 1 to 5 profile; class rules per event and Fr. Timm track | Auto | `check:step10`, `check:step11`, `check:step6` |
| 13 | Admin content edits appear within a minute without deploy | Auto + manual | `check:step11`, client `check:content`; the one-minute cache on the live site is manual |
| 14 | Registrations, payments, submissions, stats screens with filters and CSV; emails once; submission kinds | Auto + manual | `check:step8`, `check:step9`, `check:step14e` (CSV); screens are manual |
| 15 | No secret in repo or zip; admin routes role-checked; public endpoints no personal data; 360 px no sideways scroll; main site `upload.php` unchanged | Auto + manual | `scan:secrets`; `audit:routes` (R1) and `check:step15` sections 4, 5, 7; `ui-audit.py` for 12 public pages. Signed-in pages (dashboard, admin) at 360 px are manual. `upload.php` of the main website is manual |
| 16 | Both passes with the admin's lines on Home, How to join, registration form, dashboard; a change appears within a minute | Auto + manual | client `check:passes`, `check:step14a`; the one-minute change on the live site is manual |
| 17 | Everyone starts Limited; register in any number of eligible events | Auto | `check:step14a`, `check:step14c` |
| 18 | Flagged event confirmed gives leader and members a free Full Pass; rejection or cancellation falls back | Auto | `check:step14a`, `check:step14c` |
| 19 | Manual mode: number and fixed amount, TrxID, time, repeated TrxID, wrong amount source, old time refused; verify, reject with reason in the email, refund; statement match | Auto | `check:step15` section 9 (rules, reject email carries the reason, verify, refund, statement match) and `check:step14b` |
| 20 | Gateway (sandbox): goes to bKash and back; paid once with a repeated callback; failure and cancel leave Limited; forged callback never pays; stuck order settled by the sweeper | Auto (mock) + **waiting for the sandbox values** | `check:step14d` (156 checks, mock bKash, real HTTP callback route). The real bKash sandbox run is `docs/BKASH_SANDBOX_TEST_SHEET.md` and cannot be done until the four values are in Vercel |
| 21 | Admin switches manual, gateway, both; existing orders keep their method; with all off no payment can start (PAYMENT_MODE_OFF) | Auto + manual | `check:step14d` section 10, `check:step14b`; "participants see it within a minute" is manual |
| 22 | Full Pass cap cannot be exceeded under concurrent payments; sold out shown; Limited still available | Auto | `check:step14b`, `check:step14d` section 11, `load:test` (50 concurrent orders, cap 30: exactly 30) |
| 23 | Confirmation PDF contents, QR, verify page first name only, message without a confirmed registration, Bangla name | Auto + manual | `check:step14c` (data, QR, verify, Bangla); `check:step15` section 7 (verify page shows no surname). Opening the PDF and looking at it is manual |
| 24 | No bKash credential anywhere; callback cannot pay without bKash; money endpoints rate-limited and audited | Auto | `scan:secrets`; `check:step14d` (forged and repeated callbacks, amount and invoice tamper, duplicate TrxID, no secret stored); `audit:routes` R3 and R5; `check:step15` section 6 (limits fire) |
| 25 | T-shirt offer off and invisible by default; first_n follows payment order; draw stored once and audited; winners notified once | Auto | `check:step14e` |

## What the Step 15 work found and fixed

- **Event capacity could be oversold.** 100 people registering at once for a 60-seat event gave 100 registrations. Registration now takes the seat inside a lock (`utils/lock.ts`, same mechanism as the Full Pass cap); the load test now gives exactly 60. Cost: a capped event serves about 10 to 15 registrations per second; people beyond that wait a moment or see "Many people are registering right now".
- Added missing rate limits (profile, registration, submissions, notifications, pass read, order read, uploads, promo check) and removed all retired routes (`audit:routes`: 172 routes with 35 problems became 144 with 0).
- Security headers on the API and on the website, no-store on private API answers.
- Two layout problems at 360 px (`/segments`, `/how-to-join`) fixed.
- General fee code removed; `User.role = admin` fallback removed (run `npm run migrate:admins` first on an old database).
- Two stale old checks fixed (step1 route stack, step13 expectation); step0 replaced by `check:step15`.

## Known gaps (owner to act)

1. **Real bKash sandbox and live runs** are not done (no credentials in this environment): `docs/BKASH_SANDBOX_TEST_SHEET.md`.
2. **Signed-in screens in a browser** (dashboard, admin panel, new Draw panel, Payment system tab, the pass card buttons, the PDF) were not clicked through: a Google login is needed. `MANUAL_TEST_SHEET.md`.
3. **No Content-Security-Policy** on the website (it needs a browser pass with Firebase and fonts to avoid breaking sign-in). Other security headers are set.
4. **Load numbers are from a local MongoDB**, not Atlas. The operations per request (`docs/LOAD_TEST_RESULT.md`) are what to plan with: a burst of 100 registrations costs about 2,100 operations, so on the free Atlas limit of about 100 operations per second a burst of that size takes tens of seconds to drain. Spread announcements; do not open every portal in the same minute.
5. The email sweeper schedule file (`.github/workflows/email-sweep.yml`) and the Hostinger files are kept in the club's repository and are not in this zip; set the schedule to every 5 minutes (`docs/RELEASE.md` section 6).
6. Event-fee registrations still create a row in the old `payments` collection (the registration form flow); the new order system handles Full Pass and event-fee orders created from the dashboard. Both are unchanged in behaviour.
