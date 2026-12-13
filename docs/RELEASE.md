# ASF 2026 release and operations guide

Written in Step 15. Plain steps for the club. Names only: never write a secret value in this file, in GitHub, in a zip or in a chat.

## 1. What runs where

| Part | Where | Notes |
|---|---|---|
| Website (React) | Vercel project **asf-client** (folder `asf-client`) | `vercel.json` sends every path to `index.html` and sets security headers |
| API (Express) | Vercel project **asf-backend** (folder `asf-backend`, built with `npm run build`) | serverless, so nothing is kept in memory between requests |
| Database | MongoDB Atlas free cluster (new account) | 512 MB, about 100 operations per second, **no automatic backup** (section 9) |
| Sign-in | Firebase Authentication (Google only) | no Firebase Storage |
| Photos and logos | Hostinger folder `uploads/asf` through `asf-upload.php` | deleted after the festival (section 12) |
| Scheduled job | GitHub Actions `.github/workflows/email-sweep.yml` | sends queued mail and settles stuck bKash orders (section 6) |

## 2. Environment variables (names only)

**Backend (Vercel, project asf-backend).** Production and Preview have their own values.

| Name | What |
|---|---|
| `MONGODB_URI`, `DB_NAME` | Atlas connection and database name (default `asf26`) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase service account (keep the `\n` line breaks of the key) |
| `CLIENT_URL` | the exact website addresses allowed to call the API, comma separated, `https://` and no slash at the end (section 4) |
| `ADMIN_BOOTSTRAP_EMAILS` | Google emails of the first super admins, comma separated |
| `MAIL_PROVIDER` (`smtp`, `resend` or `none`), `MAIL_FROM`, `MAIL_FROM_NAME`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `RESEND_API_KEY` | mail |
| `APP_URL` | the website address used inside emails |
| `CRON_SECRET` | the password of the scheduled job (same value as the GitHub secret) |
| `ASF_UPLOAD_SECRET`, `ASF_UPLOAD_ENDPOINT_URL`, `ASF_UPLOAD_BASE_URL` | Hostinger uploads |
| `BKASH_ENV` (`sandbox` or `live`, empty = gateway off), `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, optional `BKASH_BASE_URL`, `API_PUBLIC_URL` | bKash gateway (chapter 14) |
| `DNS_SERVERS` | only for a local computer that cannot resolve Atlas |

`BKASH_ENV=mock` exists for local tests only. The server refuses it on the production deployment.

**Client (Vercel, project asf-client):** `VITE_API_URL` (the backend address), `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. These end up in the browser, which is normal for Firebase web keys.

**GitHub (repository secrets):** `EMAIL_SWEEP_URL` (the full address of `/api/internal/email-sweep`), `CRON_SECRET`.

## 3. First deploy, in this order

1. Atlas: create the cluster, a database user, allow network access `0.0.0.0/0` (Vercel has no fixed address), copy the connection string into `MONGODB_URI`.
2. Firebase: create the project, turn on Google sign-in, add the website domains under Authentication, Settings, Authorized domains.
3. Vercel backend project: set the backend variables, deploy.
4. If an older database exists, **before** deploying this release run once from `asf-backend` (with the production `.env` on your computer, never committed): `npm run migrate:admins` (lists old-style admins), then `npm run migrate:admins -- --apply`. This release no longer treats `User.role = admin` as an admin. Without this step an old admin who is not in Admin users is locked out (a bootstrap email can always get back in).
5. Run `npm run ensure:indexes` once on the production database.
6. Vercel client project: set the client variables, deploy.
7. Sign in with a bootstrap email, open **Admin**, check Admin users.
8. GitHub: add the two secrets, run the workflow once by hand and read the answer (section 6).

## 4. Domain and CORS

- The API answers browsers only for the origins in `CLIENT_URL` (exact match; a look-alike such as `https://site.example.evil.com` is refused). Put the real site first: the bKash return address is built from the **first** entry.
- If the website has two names (with and without `www`), list both.
- Firebase must list the same domains as authorized domains.
- `API_PUBLIC_URL` is the backend's own public address (needed for bKash only).

## 5. Mail DNS

For the sending domain add the records your mail provider shows (Resend or SMTP host): **SPF** (TXT), **DKIM** (TXT or CNAME) and **DMARC** (TXT, start with `p=none`). Check the domain says Verified at the provider, then use Admin, Emails, test send to your own address. Without these records mail goes to spam.

## 6. Scheduled job (sweeper)

`POST /api/internal/email-sweep` with the header `Authorization: Bearer <CRON_SECRET>`. Each run: settles bKash orders that have been "processing" for more than 5 minutes (a customer who closed the browser), expires old unpaid orders, sends up to 50 queued emails. Schedule it **every 5 minutes** while registration or payments are open (GitHub may delay a run by some minutes; every 10 minutes is the slowest acceptable). Without it: no bulk email and no automatic settling of stuck payments (the participant can still press "Check payment"). There is also `POST /api/internal/payments/sweep` (payments only), same secret.

## 7. Opening and closing things

- **Portals** (CR & DR, Club Partner, Participant): Admin, Portals. Open now, close now, schedule, extend. The server enforces it, a page that was already open in a browser is refused too.
- **Payments**: Admin, Passes and payments. Order: set the Full Pass fee and lines, set the payment system (chapter 14), open Full Pass sales last. Mode `off` stops every new payment.
- **T-shirt offer**: off and hidden by default. Mode, number N or a lucky draw (super admin), then "visible" when the club is ready to announce it.

## 8. Roles

`super`: everything, admin users, deletions, gateway test, lucky draw. `editor`: content, applications, registrations, emails, exports, **payment verification** (verify, reject). `viewer`: read only. Refunds are super only. Give the editor role only to the two or three people who verify payments, and remove it when the festival is over.

## 9. Backups (Atlas free has none)

Every week and the day before the festival, from `asf-backend`:

```
npm run backup -- --out "D:\asf-backups"
```

It writes one compressed file per collection and checks the counts itself (`Backup is complete.`). Check later with `npm run backup -- --verify <folder>`. The files contain personal data: keep them on a private encrypted place, never in GitHub or a zip. Keep the last four. **Restore** one collection: unzip its `.jsonl.gz` and `mongoimport --uri <uri> --db <name> --collection <name> --file <file>.jsonl` (use a throw-away database first and look at the counts). Practise a restore once before the festival.

## 10. Rotating keys

| Key | Do |
|---|---|
| Firebase service account | create a new key in Firebase, put the 3 values in Vercel, redeploy, delete the old key |
| `ASF_UPLOAD_SECRET` | change it in Vercel **and** in `asf-config.php` on Hostinger at the same time; uploads fail between the two |
| `CRON_SECRET` | change it in Vercel and in the GitHub secret, then run the workflow by hand |
| Mail key or SMTP password | change it at the provider, then in Vercel, redeploy, send a test |
| MongoDB password | change it in Atlas, update `MONGODB_URI`, redeploy |
| bKash values | see chapter 14 |

After any rotation: Vercel, Deployments, redeploy, then check the Admin page loads.

## 11. Checks to run before a release (on your computer)

```
cd asf-backend
npm run check:all          # every automated check, needs a throw-away MongoDB in STEP_MONGO_URI
npm run audit:routes       # every route and its protection; must say 0 problems
npm run scan:secrets       # must say Findings: 0 (also run it on the unzipped release folder)
```
The browser-only items are in `docs/MANUAL_TEST_SHEET.md`. The result of each acceptance item is in `docs/ACCEPTANCE.md`.

## 12. After the festival

1. About 3 months later (around 20 June 2027) delete the folders `uploads/asf/crdr-photos` and the club logo folder on Hostinger.
2. Then run `npm run clear:photos` (counts) and `npm run clear:photos -- --yes` so the database stops pointing at deleted files.
3. Weekly during the event: look at Atlas storage (limit 512 MB) and the Hostinger disk and inode counters.
4. Remove the `editor` role from payment verifiers, turn the portals and Full Pass sales off, take a last backup.

## 13. If something goes wrong

| Sign | Likely cause | Do |
|---|---|---|
| Everybody gets "Admin access required" | the admin is not in Admin users | add the email in `ADMIN_BOOTSTRAP_EMAILS` (Vercel), redeploy |
| Website calls fail with a CORS message | `CLIENT_URL` does not contain the exact address | fix it, redeploy |
| Emails never leave | sweeper not running, or mail variables wrong | run the workflow by hand, read the answer, check Admin, Emails |
| "Many people are registering right now" | one capped event is under a burst; people are served one at a time | tell them to press again; it clears in seconds |
| Slow pages during a burst | Atlas free allows about 100 operations per second and slows down above that | spread announcements, avoid opening everything at the same minute |
| Participant paid but is Limited (manual) | nobody verified yet | Admin, Payment orders, Verify (match the bKash statement) |
| Participant paid at bKash but the order says failed | amount or invoice mismatch, or a repeated TrxID: money may have moved | see chapter 14, "Failed orders with money" |

## 14. bKash chapter

**Two systems exist side by side.** *Manual*: the participant sends money to the club's bKash number and types the sender number, TrxID and time; a person verifies every payment. *Gateway*: "Pay with bKash" opens bKash's own page; the server asks bKash itself whether the payment is complete and the amount matches, then marks the order paid. Nothing the browser says can mark an order paid.

**Switching modes** (Admin, Passes and payments, Payment system; super admin; takes effect within a minute):
- `Manual only` or `bKash gateway only` or `Both` (the participant chooses) or `Off`.
- New payments follow the mode. An order that already exists keeps the method it was created with and is still settled after a switch.
- `gateway` and `both` are refused until the gateway is ready (status box says Ready: Yes). Keep the manual number configured as the fallback, also in `both` mode.

**Setting up the gateway** (needs the merchant account, see the plan, step G):
1. Put the four values in the Vercel **backend** project only: `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, plus `BKASH_ENV=sandbox` and `API_PUBLIC_URL`. Never in GitHub, a zip or a chat. Redeploy.
2. Admin, Payment system, **Test connection** (it only asks bKash for a token; the result is written in the audit log).
3. Run `docs/BKASH_SANDBOX_TEST_SHEET.md` with the sandbox wallet.

**Going live:** after bKash approves and sends the live values: put them in the **Production** environment, set `BKASH_ENV=live`, redeploy, press Test connection, make **one real small payment yourself**, check it on the bKash merchant statement and as paid in Payment orders, and only then switch the mode to `gateway` or `both`.

**Rotating bKash credentials:** get new values from bKash, replace the four variables in Vercel, redeploy, press Test connection. Payments that are in flight finish through the status query. Do it outside peak hours.

**Verifying by hand (manual orders):** Admin, Payment orders. Open the bKash merchant statement, paste or upload it into "Match statement": it lists exact, mismatched and missing orders. Verify only exact matches; reject with a reason (the participant's email carries it). Only the editor role (and super) can do this. Repeated TrxIDs, wrong amounts and old times are refused by the server already.

**Reconciliation (money check):** every week, and the day before the festival, and daily while registration is open:
```
cd asf-backend
npm run reconcile:payments -- statement.csv --from=2027-01-01
```
It is read-only. It prints: orders that match; **amount differs** (check first); **paid here but not in the statement** (money may not have arrived); **in the statement but no order of ours** (a customer who paid at bKash while their order failed or expired: refund them in the bKash panel or give the pass by hand).

**Failed orders with money:** an order `failed` with the note "Check in bKash: money may have moved" (amount mismatch or a duplicate TrxID) is never paid by the system. Look the TrxID up in the bKash panel, then either refund there or, if the person really paid the right amount, ask an editor or super admin to grant the pass by hand (Admin, Passes, Grant) and write the reason in the note.

**Refunds:** the admin Refund button only records it here (pass goes back to Limited). Send the money back from the bKash merchant panel yourself.

**Who may do what:** viewer sees orders; editor verifies and rejects manual payments; super also refunds, changes the payment system, runs Test connection and the lucky draw.

**What to look at when a customer complains:** Admin, Audit log, search the order code (`ASF-PAY-xxxxxx`). Every state change has a row. Server logs never contain a token or a secret.
