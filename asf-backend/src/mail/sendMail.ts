import nodemailer from "nodemailer";
import "../config/env.js";

export type Mail = { to: string; cc?: string[]; subject: string; html: string; text: string; idempotencyKey?: string };

const need = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
};

export async function sendMail(m: Mail): Promise<{ provider: string; messageId: string }> {
  const provider = need("MAIL_PROVIDER");
  const from = { name: process.env.MAIL_FROM_NAME || "Notre Dame Science Club", address: need("MAIL_FROM") };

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

  throw new Error("MAIL_PROVIDER must be smtp or resend");
}
