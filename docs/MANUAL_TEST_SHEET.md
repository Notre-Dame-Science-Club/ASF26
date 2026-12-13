# Manual test sheet (browser, signed in)

Do this on a Vercel Preview with a test database, with: one test participant account, one editor, one super admin, a phone (or Chrome device mode at 360 px). Tick each box; write the date and your name at the end.

## A. Participant (signed in) at 360 px and on a desktop
- [ ] Sign up with Google, finish the profile (class 3 student, class 9 student). Dashboard shows "Limited Pass" and the Full Pass offer with the lines the admin wrote.
- [ ] Register for an event you are eligible for, and see the refusal message for one you are not.
- [ ] Dashboard, My pass: no sideways scroll at 360 px; buttons are at least thumb size; Tab key reaches every button in order.
- [ ] Manual mode: Get the Full Pass, number and amount shown, submit sender number, TrxID and time; a repeated TrxID is refused with a clear message; "Correct these details" works.
- [ ] Gateway mode (sandbox only): Pay with bKash, bKash page, back to "Payment received"; the pass says Full. Cancel on the bKash page: "Payment cancelled", still Limited. Closed tab: later press "Check payment".
- [ ] Both mode: both buttons show; choosing the other one replaces the unused order.
- [ ] Confirmation PDF (Download): opens, has backdrop, logo, festival title, dates, venue, name (also a Bangla name), the event list, the pass and its lines, the payment line when paid, the QR; scanning the QR opens the verify page with a first name only.
- [ ] With no confirmed registration the PDF button shows the clear message.
- [ ] T-shirt offer: invisible while hidden; after the admin makes it visible, a qualifying participant sees the line on the pass card and in the PDF, others see nothing.

## B. Admin panel at 360 px and desktop
- [ ] Sign in as viewer: no buttons that change data work. As editor: verify and reject payments works, refund and Payment system are refused. As super: everything.
- [ ] Payment system tab: all four modes save; status box shows the gateway state; Test connection works (after the bKash values exist).
- [ ] Payment orders: filters, CSV, "Match statement" with a real statement export, Verify, Reject with a reason (the participant email shows the reason), Refund.
- [ ] Offers tab: first N, lucky draw (draw, "Draw again" confirmation, CSV of winners), hide and show.
- [ ] Portals: open, close, schedule, extend each of the three; a page already open in another browser is refused after closing.
- [ ] Content edits (segment text, schedule, committee, About) show on the public site within about a minute.

## C. Outside the app
- [ ] An email from the site arrives in the inbox (not spam) in Gmail and one other provider; the link inside opens the right page.
- [ ] The main school website's `upload.php` still works (unchanged).
- [ ] GitHub scheduled workflow ran in the last 15 minutes (Actions tab shows a green run).
- [ ] `npm run backup` produced a folder and `--verify` said "Backup is complete".

Tested by ______________________ on ____ / ____ / ______ . Problems found: ______________________
