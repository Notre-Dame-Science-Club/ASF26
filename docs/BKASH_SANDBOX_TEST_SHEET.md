# bKash gateway: sandbox test sheet (Step 14D-d, Step G5)

Do this ONLY after the four bKash sandbox values are in the Vercel environment of the backend project
(names: BKASH_APP_KEY, BKASH_APP_SECRET, BKASH_USERNAME, BKASH_PASSWORD), together with BKASH_ENV=sandbox and
API_PUBLIC_URL (the backend address, no slash at the end). Redeploy the backend after setting them.
Never paste the values in a chat, the repo, a zip or HANDOFF.md.

Use the bKash sandbox test wallet and the test OTP/PIN that bKash publishes for the sandbox (developer.bka.sh).
Use a Vercel PREVIEW or a test database, not live participants.

## Setup
1. Admin > Passes and Payments > Payment system: the "bKash gateway (status)" box must say Credentials: Yes, Ready: Yes.
2. Press **Test connection**. Expect OK. (Failed = wrong value, wrong BKASH_ENV or wrong BKASH_BASE_URL.)
3. Set the Full Pass fee, open Full Pass sales, open the participant portal, set mode to **gateway** (or **both**), Save.
4. Sign in as a test participant (fresh Google account with a profile).

## Cases (tick each)
| # | Do this | Expected |
|---|---------|----------|
| 1 | Dashboard > My pass > Pay with bKash > enter the sandbox wallet, OTP, PIN | Browser returns to /dashboard/payment/result?order=ASF-PAY-xxxxxx and says "Payment received"; the pass is Full; one "verified" email; Admin > Payment orders (state "All") shows the order paid, method bKash gateway, with a TrxID |
| 2 | New participant: Pay with bKash, enter a wrong PIN until bKash fails | Result page says "did not go through"; participant still Limited; order failed; the participant can press Pay again (new order) |
| 3 | New participant: Pay with bKash, press Cancel on the bKash page | Result page says "cancelled"; Limited |
| 4 | New participant: start a payment, finish it on bKash, but CLOSE the browser tab before it comes back | Within about 15 minutes (5 minutes + the cron run) the order becomes paid by itself (sweeper). Or the participant opens the dashboard and presses "Check payment" |
| 5 | After case 1, open the callback address again from the browser history (the same paymentID, status=success) | Nothing changes: still one paid order, one email, one audit row |
| 6 | Try the amount tamper: this cannot be done from the site. Confirm in Admin > Audit log that no action ever shows an amount typed by a participant | OK |
| 7 | Forged callback: open `<API_PUBLIC_URL>/api/payments/bkash/callback?paymentID=TR0011FAKE&status=success` | Redirects to the plain result page; nothing is paid |
| 8 | Forged callback for a REAL unfinished payment (start a payment, do not pay, call the callback with status=success and its paymentID) | The order is NOT paid; the participant stays Limited |
| 9 | Mode both: the dashboard shows "Pay with bKash" and "Send money manually" | Both work; choosing the other one cancels the unused order |
| 10 | Switch the mode to manual while an order is at bKash | The order at bKash still settles; new participants see only manual |
| 11 | Switch mode to off | Nobody can start a payment (PAYMENT_CLOSED) |

## Things to write down for the next account (they decide small details of the code)
- What Execute answers (statusCode/statusMessage) for a payment the customer never authorised (the sweeper uses it).
- What Query answers (transactionStatus) for: finished, wrong PIN, cancelled, abandoned.
- Whether bKash accepted `payerReference` = the order code (ASF-PAY-xxxxxx). If it refuses, change it to a phone-like value in gateway.service.ts.
- The exact callback query parameters (open Vercel logs: only `paymentID` and `status` are read).
- Is the Query path `/checkout/payment/status` right for your account? (See ENDPOINTS in bkash/client.ts.)

## After the sandbox passes
Step G5/G6: ask bKash for live approval, put the live values in the PRODUCTION environment, BKASH_ENV=live, press Test connection,
make one real small payment, compare with the bKash merchant statement:
`cd asf-backend && npm run reconcile:payments -- statement.csv --from=YYYY-MM-DD`
