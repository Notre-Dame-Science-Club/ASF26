import AppError from "../../utils/appError.js";

/** Step 11: the content fields of Appendix E that an admin may edit. Plain text only (never HTML). */
export interface ContentFields {
  subtitle: string;
  order: number;
  about: string;
  roundsText: string;
  stages: { name: string; text: string }[];
  language: string;
  notice: string;
  policy: string;
  note: string;
  syllabus: string[];
  submissionProcess: string[];
  submissionDeadline: string;
  submissionLinks: string[];
  bring: string;
  prohibited: string;
  provided: string;
  judging: string;
  rules: string[];
  imageUrl: string;
}

const fail = (message: string): never => {
  throw new AppError(message, 400, "VALIDATION_FAILED");
};

const text = (v: unknown, label: string, max: number): string => {
  if (typeof v !== "string") return fail(`${label} must be text`);
  const t = v.trim();
  if (t.length > max) return fail(`${label} must be at most ${max} characters`);
  return t;
};

/** A list of short texts. Empty lines are dropped. */
const list = (v: unknown, label: string, maxItems: number, maxLen: number): string[] => {
  if (!Array.isArray(v)) return fail(`${label} must be a list`);
  if (v.length > maxItems) return fail(`${label} can have at most ${maxItems} lines`);
  return v.map((x, i) => text(x, `${label} ${i + 1}`, maxLen)).filter(Boolean);
};

const TEXT_FIELDS: [keyof ContentFields, number][] = [
  ["subtitle", 120],
  ["about", 3000],
  ["roundsText", 200],
  ["language", 80],
  ["notice", 600],
  ["policy", 2000],
  ["note", 300],
  ["submissionDeadline", 120],
  ["bring", 800],
  ["prohibited", 800],
  ["provided", 800],
  ["judging", 1200],
  ["imageUrl", 500],
];

const LIST_FIELDS: [keyof ContentFields, number, number][] = [
  ["syllabus", 30, 300],
  ["submissionProcess", 12, 800],
  ["submissionLinks", 6, 60],
  ["rules", 40, 500],
];

export const parseContentFields = (body: Record<string, unknown>): Partial<ContentFields> => {
  const d: Record<string, unknown> = {};

  for (const [key, max] of TEXT_FIELDS) {
    if (body[key] !== undefined) d[key] = text(body[key], key, max);
  }
  for (const [key, maxItems, maxLen] of LIST_FIELDS) {
    if (body[key] !== undefined) d[key] = list(body[key], key, maxItems, maxLen);
  }

  if (body.order !== undefined) {
    const n = Number(body.order);
    if (!Number.isInteger(n) || n < 0 || n > 999) return fail("order must be a whole number from 0 to 999");
    d.order = n;
  }

  if (body.stages !== undefined) {
    if (!Array.isArray(body.stages) || body.stages.length > 6) return fail("stages must be a list of at most 6");
    d.stages = body.stages.map((s: unknown, i) => {
      const o = (typeof s === "object" && s !== null ? s : {}) as Record<string, unknown>;
      const name = text(o.name ?? "", `stages[${i}].name`, 80);
      if (!name) return fail(`stages[${i}] needs a name`);
      return { name, text: o.text === undefined ? "" : text(o.text, `stages[${i}].text`, 600) };
    });
  }

  return d as Partial<ContentFields>;
};
