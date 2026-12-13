/**
 * Step 15: runs every automated check in one go and prints one line per check.
 *   STEP_MONGO_URI=mongodb://127.0.0.1:27017 npm run check:all
 * STEP_MONGO_URI must be a LOCAL throw-away MongoDB (each check makes its own database and drops it). mongodb+srv is refused.
 * Exit code 0 only when everything passed. Takes about two minutes.
 */
import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";

const uri = process.env.STEP_MONGO_URI ?? "";
if (!uri) { console.error("Set STEP_MONGO_URI to a local throw-away MongoDB (not Atlas)."); process.exit(2); }
if (uri.startsWith("mongodb+srv")) { console.error("Refusing to run against Atlas."); process.exit(2); }

const db = ["step8", "step9", "step10", "step11", "step13", "step14a", "step14b", "step14c", "step14d", "step14e", "step15"];
const jobs: Array<[string, string[]]> = [
  ["check:step1", []], ["check:step3", []], ["check:step4", []], ["check:step6", []], ["check:step7", []],
  ...db.map((s) => [`check:${s}`, []] as [string, string[]]),
  ["audit:routes", []], ["scan:secrets", []], ["load:test", []],
];
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
// Throw-away Firebase values for the checks that start the app (never a real key).
const env = { ...process.env, FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey, ...Object.fromEntries(db.map((s) => [`${s.toUpperCase()}_MONGO_URI`, uri])), LOAD_MONGO_URI: uri };
let failed = 0;
for (const [script] of jobs) {
  const t0 = Date.now();
  const r = spawnSync("npm", ["run", "--silent", script], { env, encoding: "utf8", maxBuffer: 50_000_000 });
  const text = `${r.stdout}\n${r.stderr}`;
  const ok = r.status === 0 && !/SKIPPED database|Set .*_MONGO_URI/.test(text);
  if (!ok) failed++;
  const last = text.split("\n").map((l) => l.trim()).filter((l) => /passed|problems|Findings|checks|OK|LIMIT|Error|FAIL/i.test(l)).slice(-1)[0] ?? "";
  console.log(`${ok ? "PASS" : "FAIL"}  ${script.padEnd(14)} ${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${last.slice(0, 90)}`);
  if (!ok) console.log(text.split("\n").slice(-12).join("\n"));
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
