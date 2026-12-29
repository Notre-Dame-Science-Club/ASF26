import nodemailer from "nodemailer";
import "../config/env.js";

export type Mail = { to: string; cc?: string[]; subject: string; html: string; text: string; idempotencyKey?: string };

const need = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
};

/**
 * Brevo API keys, in the order they are tried:
 *   1. BREVO_API_KEYS      comma / semicolon / newline separated list
 *   2. BREVO_API_KEY       the original single key (still works on its own)
 *   3. BREVO_API_KEY_1, BREVO_API_KEY_2, ... BREVO_API_KEY_10
 * Duplicates are dropped. At most 10 keys are used, so one send can never
 * loop through an unbounded list inside a serverless time limit.
 *
 * IMPORTANT: keys created inside the SAME Brevo account share that account's
 * sending quota, so rotating between them does not get past a daily limit.
 * Failover only adds capacity when the keys belong to different Brevo
 * accounts, and every one of those accounts must have the sender
 * (MAIL_FROM) verified. Check Brevo's terms before using extra accounts
 * purely to get around a plan limit.
 */
export function brevoKeys(env: Record<string, string | undefined> = process.env): string[] {
  const out: string[] = [];
  const add = (raw?: string) => {
    for (const part of (raw ?? "").split(/[\s,;]+/)) {
      // Strip surrounding quotes: pasting "xkeysib-..." (with quotes) into a
      // Vercel env var is a common cause of Brevo 401 unauthorized.
      const key = part.trim().replace(/^["']+|["']+$/g, "");
      if (key && !out.includes(key)) out.push(key);
    }
  };
  add(env.BREVO_API_KEYS);
  add(env.BREVO_API_KEY);
  for (let i = 1; i <= 10; i++) add(env[`BREVO_API_KEY_${i}`]);
  return out.slice(0, 10);
}

// Keys that just hit a limit/auth problem are skipped for a while within this
// server instance (helps bulk sends). Serverless instances are short-lived,
// so this is a bonus, not the mechanism: the rotation below is.
const keyCooldownUntil = new Map<string, number>();
// Last key that actually sent, tried first next time in this instance, so a
// bulk job stops re-testing a dead key #1 before every recipient.
let lastGoodKey: string | undefined;
const warnedBadFormat = new Set<number>();

type BrevoFailure = { status: number; code: string; message: string; resetSeconds?: number | undefined };

/**
 * Rotate to the next key only when Brevo definitely did NOT accept the mail
 * and the reason is tied to that key/account: rate limit, out of credits,
 * bad/deactivated key, account under validation, sender not verified there.
 * Never rotate on a timeout or 5xx: Brevo may already have accepted that
 * mail, and sending again from another account would duplicate it. Those
 * errors are thrown so the existing queue retry handles them.
 * A plain 400 (bad recipient, bad parameter) would fail on every key, so it
 * stops immediately instead of burning attempts on all keys.
 */
export function isBrevoFailoverFailure(f: BrevoFailure): boolean {
  if ([401, 402, 403, 429].includes(f.status)) return true;
  const text = `${f.code} ${f.message}`.toLowerCase();
  return /not_enough_credits|quota|credit|rate.?limit|too many|daily limit|account_under_validation|under validation|unauthori[sz]ed|deactivat|sender.*(not|un)(valid|verif|authori)|ip.*not authori/.test(text);
}

function cooldownMs(f: BrevoFailure): number {
  if (f.status === 429 && f.resetSeconds && f.resetSeconds > 0) {
    return Math.min(f.resetSeconds * 1000, 60 * 60_000);
  }
  // Out of credits / bad key will not fix itself in seconds.
  return 60 * 60_000;
}

async function sendViaBrevo(m: Mail, from: { name: string; address: string }): Promise<{ provider: string; messageId: string }> {
  const keys = brevoKeys();
  if (!keys.length) throw new Error("Missing env var BREVO_API_KEY (or BREVO_API_KEYS)");

  keys.forEach((k, i) => {
    if (!k.startsWith("xkeysib-") && !warnedBadFormat.has(i + 1)) {
      warnedBadFormat.add(i + 1);
      console.warn(`Brevo key #${i + 1} does not start with xkeysib- (SMTP key pasted by mistake?); Brevo will answer 401`);
    }
  });

  const now = Date.now();
  const ready = keys.filter((k) => (keyCooldownUntil.get(k) ?? 0) <= now);
  // If every key is cooling down, still try them all: the cooldown is only a
  // local guess and the queue should not lose mail because of it.
  const order = ready.length ? [...ready, ...keys.filter((k) => !ready.includes(k))] : [...keys];
  if (lastGoodKey && order.includes(lastGoodKey)) {
    order.splice(order.indexOf(lastGoodKey), 1);
    order.unshift(lastGoodKey);
  }

  const failures: string[] = [];
  for (const key of order) {
    const keyNo = keys.indexOf(key) + 1; // position in env order, for logs only; never log the key
    let res: Response;
    try {
      res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          sender: { name: from.name, email: from.address },
          to: [{ email: m.to }],
          ...(m.cc?.length ? { cc: m.cc.map((email) => ({ email })) } : {}),
          subject: m.subject,
          htmlContent: m.html,
          textContent: m.text,
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      // Timeout / network error: acceptance is unknown, do not rotate.
      throw new Error(`Brevo key #${keyNo} request failed (${(error as Error).name}); not rotating, queue will retry`);
    }

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { messageId?: string };
      keyCooldownUntil.delete(key);
      lastGoodKey = key;
      // provider records WHICH key sent it (brevo, brevo#2, ...) in email_logs.
      return { provider: keyNo === 1 ? "brevo" : `brevo#${keyNo}`, messageId: data.messageId ?? "" };
    }

    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    const failure: BrevoFailure = {
      status: res.status,
      code: String(body.code ?? ""),
      message: String(body.message ?? ""),
      resetSeconds: Number(res.headers.get("x-sib-ratelimit-reset")) || undefined,
    };
    const label = `key #${keyNo}: ${failure.status}${failure.code ? ` ${failure.code}` : ""}`;
    if (!isBrevoFailoverFailure(failure)) {
      throw new Error(`Brevo answered ${failure.status}${failure.code ? ` (${failure.code})` : ""}${failure.message ? `: ${failure.message}` : ""}`);
    }
    keyCooldownUntil.set(key, Date.now() + cooldownMs(failure));
    failures.push(label);
    console.warn(`Brevo ${label}${failure.message ? ` (${failure.message})` : ""}; rotating to next key`);
  }

  throw new Error(`Brevo: all ${keys.length} key(s) failed (${failures.join("; ")})`);
}

export async function sendMail(m: Mail): Promise<{ provider: string; messageId: string }> {
  const provider = need("MAIL_PROVIDER");
  const fromName = (process.env.MAIL_FROM_NAME || "").trim() || "Notre Dame Science Club";
  const from = { name: fromName, address: need("MAIL_FROM") };

  if (provider === "smtp") {
    const port = Number(process.env.SMTP_PORT || 465);
    const transport = nodemailer.createTransport({
      host: need("SMTP_HOST"), port, secure: port === 465,
      auth: { user: need("SMTP_USER"), pass: need("SMTP_PASS") },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
    const r = await transport.sendMail({ from, to: m.to, cc: m.cc, subject: m.subject, html: m.html, text: m.text });
    return { provider, messageId: r.messageId };
  }

  if (provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${need("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
        ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: `${from.name} <${from.address}>`, to: [m.to], cc: m.cc, subject: m.subject, html: m.html, text: m.text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
    const data = (await res.json()) as { id?: string };
    return { provider, messageId: data.id ?? "" };
  }

  if (provider === "brevo") {
    // Keys are read from the server environment only, never from the client.
    return sendViaBrevo(m, from);
  }

  throw new Error("MAIL_PROVIDER must be smtp, resend or brevo");
}
