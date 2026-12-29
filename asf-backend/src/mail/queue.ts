import { waitUntil } from "@vercel/functions";
import EmailLog from "../models/emailLog.model.js";
import EmailTemplate from "../models/emailTemplate.model.js";
import { sendMail } from "./sendMail.js";
import { DEFAULT_TEMPLATES, render, type Vars } from "./templates.js";

const MAX_ATTEMPTS = 5;
const LEASE_MS = 2 * 60_000;

async function loadTemplate(key: string) {
  const defaults = DEFAULT_TEMPLATES[key];
  if (!defaults) throw new Error(`Unknown template ${key}`);
  return EmailTemplate.findOneAndUpdate({ key }, { $setOnInsert: defaults }, { upsert: true, returnDocument: "after" }).orFail();
}

// Claims one due row (so two workers cannot send it together), then sends it.
async function processOne(filter: Record<string, unknown> = {}): Promise<"sent" | "failed" | "none"> {
  const now = new Date();
  const row = await EmailLog.findOneAndUpdate(
    { ...filter, templateKey: { $exists: true }, emailStatus: { $in: ["pending", "failed"] }, attempts: { $lt: MAX_ATTEMPTS }, nextAttemptAt: { $lte: now } },
    { $inc: { attempts: 1 }, $set: { nextAttemptAt: new Date(now.getTime() + LEASE_MS) } },
    { sort: { nextAttemptAt: 1 }, returnDocument: "after" }
  );
  if (!row) return "none";

  try {
    const tpl = await loadTemplate(row.templateKey!);
    if (!tpl.enabled) throw new Error("Template is disabled");
    const mail = render(tpl, (row.vars ?? {}) as Vars, row.templateKey ?? undefined);
    const result = await sendMail({ to: row.recipientEmail, cc: [...row.cc], idempotencyKey: String(row._id), ...mail });
    await EmailLog.updateOne({ _id: row._id }, {
      $set: { emailStatus: "sent", sentAt: new Date(), subject: mail.subject, provider: result.provider, providerMessageId: result.messageId },
      $unset: { errorMessage: 1 },
    });
    return "sent";
  } catch (error) {
    const delay = 5 * 60_000 * 2 ** (row.attempts - 1); // 5, 10, 20, 40 minutes
    await EmailLog.updateOne({ _id: row._id }, {
      $set: { emailStatus: "failed", errorMessage: String((error as Error).message).slice(0, 300), nextAttemptAt: new Date(Date.now() + delay) },
    });
    return "failed";
  }
}

export async function enqueueEmail(input: { templateKey: string; to: string; toName?: string; cc?: string[]; vars?: Vars; relatedType?: string; relatedId?: string; immediate?: boolean }) {
  const defaults = DEFAULT_TEMPLATES[input.templateKey];
  if (!defaults) throw new Error(`Unknown template ${input.templateKey}`);
  const { to, immediate = true, ...rest } = input;
  const row = await EmailLog.create({ ...rest, recipientEmail: to, subject: render(defaults, input.vars ?? {}, input.templateKey).subject || input.templateKey });
  // Bulk actions pass immediate:false and call processQueue() once instead of one send per row.
  if (immediate) waitUntil(processOne({ _id: row._id }).catch(() => console.error("Immediate email attempt failed")));
  return row._id;
}

export async function processQueue(limit = 50) {
  const counts = { sent: 0, failed: 0 };
  const stopAt = Date.now() + 45_000; // leave room inside the serverless time limit
  for (let i = 0; i < limit && Date.now() < stopAt; i++) {
    const outcome = await processOne();
    if (outcome === "none") break;
    counts[outcome]++;
  }
  return counts;
}
