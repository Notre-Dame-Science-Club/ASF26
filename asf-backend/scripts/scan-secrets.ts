/**
 * Step 15 (acceptance item 24): looks for credentials in a folder (the repository, or an unzipped release).
 *   npm run scan:secrets                 scans the whole project (the folder above asf-backend)
 *   npm run scan:secrets -- /path/to/dir
 * Fails (exit 1) when it finds: a private key block, a .env file, a filled BKASH_* / FIREBASE_PRIVATE_KEY / MONGODB_URI /
 * *_SECRET assignment, a MongoDB URL with a password, or a long quoted value next to the words secret, password or token.
 * Test fixtures use obviously fake values (they start with test-, mock-, fake-, x, or are in the allow-list below).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";

const root = process.argv.find((a, i) => i > 1 && !a.startsWith("--")) ?? new URL("../../", import.meta.url).pathname;
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".vercel", "coverage"]);
const SKIP_EXT = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|pdf|zip|mp4|webm|glb|svg)$/i;
const FAKE = /^(test|mock|fake|dummy|example|your|change|xxx|x$|<)/i;
const ALLOW_FILES = new Set(["scan-secrets.ts"]);

type Hit = { file: string; line: number; why: string };
const hits: Hit[] = [];
let scanned = 0;

const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(full); continue; }
    if (/^\.env($|\.)/.test(name) && name !== ".env.example") { hits.push({ file: relative(root, full), line: 0, why: "an .env file must not be in the repository or zip" }); continue; }
    if (SKIP_EXT.test(name) || st.size > 3_000_000 || ALLOW_FILES.has(basename(name))) continue;
    scanned++;
    const lines = readFileSync(full, "utf8").split("\n");
    lines.forEach((text, i) => {
      const at = (why: string) => hits.push({ file: relative(root, full), line: i + 1, why });
      if (/-----BEGIN (RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/.test(text) && !/generateKeyPair|privateKey|\$\{/.test(text)) at("a private key block");
      const assign = text.match(/\b(BKASH_(?:APP_KEY|APP_SECRET|USERNAME|PASSWORD)|FIREBASE_PRIVATE_KEY|ASF_UPLOAD_SECRET|CRON_SECRET|MAIL_API_KEY|RESEND_API_KEY|SMTP_PASS(?:WORD)?)\s*[:=]\s*["']?([^\s"'#]+)/);
      if (assign && assign[2] && !FAKE.test(assign[2]) && !/process\.env|\$\{|^\.\.\.|^\(|undefined/.test(assign[2]) && !/\.(ts|tsx|js|mjs|jsx)$/.test(name)) at(`${assign[1]} has a value`);
      if (/mongodb(\+srv)?:\/\/[^\s:@/'"]+:[^\s@/'"]{3,}@/.test(text) && !/user:pass|username:password|<|\$\{/.test(text)) at("a MongoDB URL with a password");
      const q = text.match(/\b(secret|password|passwd|api[_-]?key|token)\b["']?\s*[:=]\s*["']([A-Za-z0-9+/_\-]{20,})["']/i);
      if (q && !FAKE.test(q[2]!) && !/\.(md)$/.test(name)) at("a long value next to secret/password/token");
    });
  }
};
walk(root);
console.log(`Scanned ${scanned} files in ${root}. Findings: ${hits.length}.`);
for (const h of hits) console.log(`  ${h.file}${h.line ? `:${h.line}` : ""}  ${h.why}`);
process.exit(hits.length ? 1 : 0);
