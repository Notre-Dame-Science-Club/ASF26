/**
 * Steps 14D-d and 15: compare PAID orders (bKash gateway AND manual Send Money) with an exported bKash statement.
 * Run it every week and on the day before the festival (plan v5 Step 15, G7). Read-only: it changes nothing in the database.
 *
 *   npm run reconcile:payments -- path/to/statement.csv [--from=2027-01-01] [--to=2027-03-20] [--method=gateway|manual]
 *
 * Needs the backend env (MONGODB_URI, DB_NAME, FIREBASE_*) in .env or the shell, like the other scripts. Dates are Asia/Dhaka.
 * The statement needs a TrxID column and an Amount column (same rules as the admin statement match).
 * Lists: matched, amount differs, paid here but not in the statement, and statement lines nobody has an order for
 * (for example a customer who paid at bKash but whose order failed or expired: these need a human, maybe a refund).
 */
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import { parseStatement } from "../src/modules/payments/statement.js";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
if (!file) { console.error("Usage: npm run reconcile:gateway -- statement.csv [--from=YYYY-MM-DD] [--to=YYYY-MM-DD]"); process.exit(1); }

const lines = parseStatement(readFileSync(file, "utf8"));
if (!lines) { console.error("The statement was not recognised: the first row needs a TrxID and an Amount column."); process.exit(1); }

const { dbConnect } = await import("../src/config/db.js");
const { default: PaymentOrder } = await import("../src/models/paymentOrder.model.js");
await dbConnect();
try {
  const from = opt("from"), to = opt("to");
  const range = from || to ? { paidAt: { ...(from ? { $gte: new Date(`${from}T00:00:00+06:00`) } : {}), ...(to ? { $lte: new Date(`${to}T23:59:59+06:00`) } : {}) } } : {};
  const method = opt("method");
  const paid = await PaymentOrder.find({ ...(method === "gateway" || method === "manual" ? { method } : {}), state: { $in: ["paid", "refunded"] }, ...range }).lean();
  const byTrx = new Map(lines.map((l) => [l.trxId, l]));
  const matched: string[] = [], differs: string[] = [], missing: string[] = [];
  for (const o of paid) {
    const trx = ((o.method === "gateway" ? o.gateway?.trxId : o.manual?.trxId) ?? "").toUpperCase();
    const l = byTrx.get(trx);
    if (!l) missing.push(`${o.orderCode}  ${o.method}  ${trx || "(no TrxID)"}  ${o.amount} BDT  ${o.email}`);
    else if (l.amount !== o.amount) differs.push(`${o.orderCode}  ${trx}  order ${o.amount}, statement ${l.amount ?? "?"}`);
    else matched.push(o.orderCode);
  }
  const known = new Set((await PaymentOrder.find({ $or: [{ "gateway.trxId": { $exists: true } }, { "manual.trxId": { $exists: true } }] }, { "gateway.trxId": 1, "manual.trxId": 1 }).lean()).flatMap((o) => [o.gateway?.trxId, o.manual?.trxId]).filter(Boolean).map((t) => String(t).toUpperCase()));
  const unknown = lines.filter((l) => l.trxId && !known.has(l.trxId) && (l.amount ?? 0) > 0);

  const show = (title: string, rows: string[]) => { console.log(`\n${title} (${rows.length})`); rows.slice(0, 200).forEach((r) => console.log("  " + r)); };
  console.log(`Paid orders${from || to ? ` ${from ?? ""}..${to ?? ""}` : ""}: ${paid.length}. Statement lines: ${lines.length}.`);
  console.log(`\nMatched: ${matched.length}`);
  show("AMOUNT DIFFERS: check these first", differs);
  show("PAID HERE, NOT IN THE STATEMENT: money may not have arrived", missing);
  show("IN THE STATEMENT, NO ORDER OF OURS: could be a payment for a failed or expired order, or unrelated money", unknown.map((l) => `${l.trxId}  ${l.amount} BDT  ${l.at?.toISOString() ?? ""}`));
} finally {
  await mongoose.disconnect();
}
