// U5.2 statement match. Pure: parses a pasted bKash CSV/TSV and compares it with waiting orders.
export type Line = { trxId: string; amount: number | null; sender: string; at: Date | null };
export type Waiting = { orderCode: string; amount: number; trxId: string; sender: string; sentAt: Date };

const cells = (row: string, sep: string) => {
  const out = [""];
  let quoted = false;
  for (const ch of row) {
    if (ch === '"') quoted = !quoted;
    else if (ch === sep && !quoted) out.push("");
    else out[out.length - 1] += ch;
  }
  return out.map((c) => c.trim());
};
/** Dhaka time: "YYYY-MM-DD HH:mm" or "DD/MM/YYYY HH:mm". Anything else is not compared. */
const time = (v: string): Date | null => {
  const iso = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d:\d\d)/.exec(v);
  const dmy = /^(\d\d)[/-](\d\d)[/-](\d{4}) (\d\d:\d\d)/.exec(v);
  const s = iso ? `${iso[1]}-${iso[2]}-${iso[3]}T${iso[4]}` : dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}T${dmy[4]}` : "";
  const d = new Date(`${s}:00+06:00`);
  return s && !Number.isNaN(d.getTime()) ? d : null;
};

export const parseStatement = (text: string): Line[] | null => {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((r) => r.trim());
  const sep = rows[0]?.includes("\t") ? "\t" : ",";
  const head = cells(rows[0] ?? "", sep).map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
  const trx = col("trxid", "transactionid", "txnid");
  const amount = col("amount");
  if (trx < 0 || amount < 0) return null;
  const sender = col("sender", "from", "counterparty");
  const at = col("date", "time");
  return rows.slice(1).map((r) => {
    const c = cells(r, sep);
    const n = Number((c[amount] ?? "").replace(/[^0-9.]/g, "") || NaN);
    return { trxId: (c[trx] ?? "").toUpperCase(), amount: Number.isFinite(n) ? n : null, sender: (c[sender] ?? "").replace(/\D/g, "").slice(-11), at: time(c[at] ?? "") };
  });
};

export const matchOrders = (lines: Line[], orders: Waiting[]) => {
  const byTrx = new Map(lines.map((l) => [l.trxId, l]));
  const exact: Waiting[] = [], missing: Waiting[] = [], mismatch: (Waiting & { differences: string[] })[] = [];
  for (const o of orders) {
    const l = byTrx.get(o.trxId);
    if (!l) { missing.push(o); continue; }
    const differences: string[] = [];
    if (l.amount !== o.amount) differences.push(`amount: statement ${l.amount ?? "?"}, order ${o.amount}`);
    if (l.sender.length === 11 && l.sender !== o.sender) differences.push(`sender: statement ${l.sender}, order ${o.sender}`);
    if (l.at && Math.abs(l.at.getTime() - o.sentAt.getTime()) > 24 * 3600_000) differences.push("time differs by more than a day");
    if (differences.length) mismatch.push({ ...o, differences });
    else exact.push(o);
  }
  return { exact, mismatch, missing };
};
