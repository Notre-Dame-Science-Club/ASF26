/**
 * Step 15: load test (plan v5 Step 15). Runs the real services and the real Express app against a LOCAL MongoDB, reports
 * timings and MongoDB operations. It is not the Atlas free cluster: use the OPERATIONS numbers (they are the same on any
 * MongoDB) and read the milliseconds as "the code is not slow", not as production latency.
 *   LOAD_MONGO_URI=mongodb://127.0.0.1:27017 npm run load:test
 * Own database, dropped at the start and the end. Refuses mongodb+srv.
 */
import { generateKeyPairSync } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AddressInfo } from "node:net";

const uri = process.env.LOAD_MONGO_URI ?? "";
if (!uri) { console.log("Set LOAD_MONGO_URI to a local throw-away MongoDB."); process.exit(0); }
if (uri.startsWith("mongodb+srv")) { console.error("Refusing to run against Atlas."); process.exit(1); }
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
Object.assign(process.env, { MONGODB_URI: uri, DB_NAME: "asf_load_test", FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey, MAIL_PROVIDER: "none", APP_URL: "https://asf.test", BKASH_ENV: "mock", API_PUBLIC_URL: "http://127.0.0.1:5874", ASF_UPLOAD_BASE_URL: "https://u.test/uploads/asf" });
const here = path.dirname(fileURLToPath(import.meta.url));
const events = await import(pathToFileURL(path.resolve(here, "../../asf-client/src/data/events.js")).href);
const { planFromEvents } = await import("./lib/eventStructurePlan.js");
const plan = planFromEvents(events.SEGMENTS, events.ALL_CATEGORIES);

const mongoose = (await import("mongoose")).default;
const { dbConnect } = await import("../src/config/db.js");
await dbConnect();
await mongoose.connection.dropDatabase();
const { default: Institution } = await import("../src/models/institution.model.js");
const { default: SubSegment } = await import("../src/models/subSegment.model.js");
const { default: Settings } = await import("../src/models/settings.model.js");
const { default: Registration } = await import("../src/models/registration.model.js");
const { default: Application } = await import("../src/models/application.model.js");
const usersService = (await import("../src/modules/users/users.service.js")).default;
const regService = (await import("../src/modules/registrations/registrations.service.js")).default;
const { createOrder, submitManual } = await import("../src/modules/payments/orders.service.js");
const { getSettingsDoc } = await import("../src/modules/settings/settings.service.js");
const { createCrdrApplication } = await import("../src/modules/applications/crdr.service.js");
const { crdrApplicationSchema } = await import("../src/modules/applications/crdr.validation.js");
const { default: app } = await import("../src/app.js");

await getSettingsDoc();
await Settings.collection.updateMany({}, { $set: { "passes.full": { enabled: true, fee: 500, salesOpen: true, capacity: 30 }, "payments.activeMode": "both", "payments.gateway.enabled": true, "payments.manual.number": "01700000000", "portals.participant": { status: "open" } } });
const school = await Institution.create({ name: "Load School", normalizedName: "load school" });
const base = { name: "Student", phone: "+8801711111111", gender: "Male", bloodGroup: "A+", address: "Dhaka", division: "Dhaka", district: "Gazipur", institution: String(school._id), studentClass: "Class 9" };
const mkUser = (i: number) => usersService.createUserIntoDB({ ...base, name: `Student ${i}` } as never, { firebaseUid: `u${i}`, email: `u${i}@load.test`, emailVerified: true });

type Stat = { name: string; n: number; ok: number; codes: Record<string, number>; ms: number[]; wall: number; ops: Record<string, number>; peak: number };
const results: Stat[] = [];
const OPS = ["insert", "query", "update", "delete", "getmore", "command"] as const;
const counters = async () => ((await mongoose.connection.db!.admin().serverStatus()).opcounters ?? {}) as Record<string, number>;
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] ?? 0;

const run = async (name: string, jobs: Array<() => Promise<unknown>>) => {
  const before = await counters();
  let peak = 0, last = before, stop = false;
  const sampler = (async () => { while (!stop) { await new Promise((r) => setTimeout(r, 200)); const now = await counters(); const d = OPS.reduce((s, k) => s + ((now[k] ?? 0) - (last[k] ?? 0)), 0) - ((now.command ?? 0) - (last.command ?? 0)); peak = Math.max(peak, d * 5); last = now; } })();
  const ms: number[] = [], codes: Record<string, number> = {};
  const t0 = performance.now();
  await Promise.all(jobs.map(async (job) => {
    const s = performance.now();
    try { await job(); codes.ok = (codes.ok ?? 0) + 1; } catch (e) { const c = (e as { code?: string }).code ?? (e as Error).name; codes[c] = (codes[c] ?? 0) + 1; }
    ms.push(performance.now() - s);
  }));
  const wall = performance.now() - t0;
  stop = true; await sampler;
  const after = await counters();
  const ops = Object.fromEntries(OPS.map((k) => [k, (after[k] ?? 0) - (before[k] ?? 0)]));
  results.push({ name, n: jobs.length, ok: codes.ok ?? 0, codes, ms, wall, ops, peak });
};

// ---- scenario 1: 100 concurrent manual submissions (each person already has an order) ----
const people = await Promise.all(Array.from({ length: 100 }, (_, i) => mkUser(i)));
await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": null } });
const orders: string[] = [];
for (const [i, p] of people.entries()) orders[i] = (await createOrder(p.email, { kind: "full_pass", method: "manual" })).orderCode;
await run("100 concurrent manual payment submissions", people.map((p, i) => () => submitManual(p.email, orders[i]!, { senderNumber: "01712345678", trxId: `TRX${String(i).padStart(7, "0")}A`, sentAt: new Date(Date.now() - 60_000).toISOString() } as never)));

// ---- scenario 2: 50 concurrent Full Pass orders with 30 seats left ----
await Settings.collection.updateMany({}, { $set: { "passes.full.capacity": 30 } });
await mongoose.connection.collection("payment_orders").deleteMany({});
await run("50 concurrent Full Pass orders, cap 30 (mixed manual and gateway)", people.slice(0, 50).map((p, i) => () => createOrder(p.email, { kind: "full_pass", method: i % 2 ? "manual" : "gateway" })));
const taken = await mongoose.connection.collection("payment_orders").countDocuments({ kind: "full_pass", state: { $in: ["created", "processing", "submitted", "paid"] } });

// ---- scenario 3: 100 concurrent event registrations, 60 seats ----
const p0: any = plan.find((p: any) => p.slug === "sci-memes");
const ev = await SubSegment.create({ segmentName: p0.segmentName, name: p0.name, slug: "sci-memes", isActive: true, ...p0.fields, applicabilityTags: [], categories: [], capacity: 60 });
await run("100 concurrent event registrations, 60 seats", people.map((p) => () => regService.createRegistrationIntoDB(p.firebaseUid, { subSegmentId: String(ev._id), registrationType: "solo" } as never)));
const regCount = await Registration.countDocuments({ subSegment: ev._id, registrationStatus: { $ne: "rejected" } });

// ---- scenario 4: 100 concurrent CR application submits ----
const crInput = crdrApplicationSchema.parse({
  position: "cr", fullName: "Rahim Uddin", phone: "+8801712345678", whatsapp: "", facebookUrl: "https://www.facebook.com/rahim",
  photoUrl: `https://u.test/uploads/asf/crdr-photos/${"a".repeat(32)}.jpg`, institutionName: "Notre Dame College", institutionType: "College", classLevel: "Class 11",
  group: "Science", district: "Dhaka", hasVolunteered: false, experienceDescription: "", hasEventExperience: true, reachBand: "100_200",
  promotionPlan: "I will talk to my class and share posts in groups.", motivation: "I love science and want to help.", consentAccurate: true, consentDuties: true, consentPromote: true, consentGuidelines: true,
});
await run("100 concurrent CR application submits", people.map((p) => () => createCrdrApplication(crInput as never, { firebaseUid: p.firebaseUid, email: p.email } as never)));
const appCount = await Application.countDocuments({ portal: "crdr" });

// ---- scenario 5: 300 concurrent public page reads through the real Express app ----
const server = app.listen(5874, "127.0.0.1"); await new Promise((r) => server.once("listening", r));
const base_ = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const paths = ["/api/segments", "/api/settings/public", "/api/portals", "/api/schedule", "/api/committee", "/api/about"];
await run("300 concurrent public reads (segments, settings, portals, schedule, committee, about)", Array.from({ length: 300 }, (_, i) => async () => { const r = await fetch(`${base_}${paths[i % paths.length]}`); if (!r.ok) throw Object.assign(new Error("http"), { code: `HTTP_${r.status}` }); await r.arrayBuffer(); }));
server.close();

// ---- report ----
const lines: string[] = ["# Load test result", "", `Run on ${new Date().toISOString().slice(0, 10)}, local MongoDB (not Atlas), Node ${process.version}, MongoDB ${(await mongoose.connection.db!.admin().serverInfo()).version}.`, "",
  "| Scenario | Requests | OK | Other answers | p50 ms | p95 ms | max ms | Wall s | DB ops (insert+query+update+delete+getmore) | ops per request | peak ops/s |", "|---|---|---|---|---|---|---|---|---|---|---|"];
for (const r of results) {
  const total = r.ops.insert! + r.ops.query! + r.ops.update! + r.ops.delete! + r.ops.getmore!;
  const other = Object.entries(r.codes).filter(([k]) => k !== "ok").map(([k, v]) => `${k}: ${v}`).join(", ") || "none";
  lines.push(`| ${r.name} | ${r.n} | ${r.ok} | ${other} | ${pct(r.ms, 50).toFixed(0)} | ${pct(r.ms, 95).toFixed(0)} | ${Math.max(...r.ms).toFixed(0)} | ${(r.wall / 1000).toFixed(2)} | ${total} | ${(total / r.n).toFixed(1)} | ${r.peak} |`);
}
lines.push("", `Cap check: Full Pass seats taken after scenario 2 = ${taken} (cap 30). Event seats taken after scenario 3 = ${regCount} (cap 60). CR applications stored after scenario 4 = ${appCount} (one per person).`, "",
  "How to read: the Atlas free cluster allows about 100 operations per second. 'peak ops/s' is the busiest fifth of a second here, multiplied up; a burst above 100 is slowed down by Atlas, not failed, but it adds seconds. 'ops per request' is what matters for planning: at 100 ops/s a registration burst of N people costs about N x ops-per-request / 100 seconds.");
writeFileSync(new URL("../../docs/LOAD_TEST_RESULT.md", import.meta.url), lines.join("\n") + "\n");
console.log(lines.join("\n"));
await mongoose.connection.dropDatabase();
await mongoose.disconnect();
const bad = taken > 30 || regCount > 60 || appCount !== 100;
if (bad) { console.error("LIMIT BROKEN: see the cap check line"); process.exit(1); }
