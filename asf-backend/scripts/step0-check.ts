/**
 * Step 0 self-check. Needs NO database, NO .env and NO real keys.
 * Run:  npm run check:step0
 *
 * It creates a throw-away RSA key in memory only so firebase-admin can start,
 * and never connects to MongoDB.
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

process.env.MONGODB_URI ??= "mongodb://127.0.0.1:1/step0-check";
process.env.FIREBASE_PROJECT_ID ??= "step0-check";
process.env.FIREBASE_CLIENT_EMAIL ??= "step0@step0-check.iam.gserviceaccount.com";
process.env.FIREBASE_PRIVATE_KEY ??= privateKey;

const { default: mongoose } = await import("mongoose");
const express = (await import("express")).default;
const { z } = await import("zod");
const { default: app } = await import("../src/app.js");
const { default: User, studentClasses } = await import("../src/models/user.model.js");
const { default: Application } = await import("../src/models/application.model.js");
const { default: AppError } = await import("../src/utils/appError.js");
const { sendError } = await import("../src/utils/sendError.js");
const { validate } = await import("../src/middlewares/validate.js");
const { errorHandler } = await import("../src/middlewares/errorHandler.js");

mongoose.set("bufferTimeoutMS", 300); // fail fast: there is no database here

let passed = 0;
const ok = (name: string) => {
  passed += 1;
  console.log(`  ok  ${name}`);
};

const listen = (a: express.Express) =>
  new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    const server = a.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });

const isJson = (res: Response) => (res.headers.get("content-type") ?? "").includes("application/json");

// ---- 1. Models (defects 1 and 2) -------------------------------------------
{
  const app1 = new Application({
    firebaseUid: "uid-1",
    email: "a@b.com",
    name: "Test",
    applicationType: "cr",
    applicationCode: "CR-26-00001",
    portal: "crdr",
  });
  const err = app1.validateSync();
  assert.equal(err?.errors?.reviewedBy, undefined);
  assert.equal(err?.errors?.reviewerEmail, undefined);
  assert.equal(err, undefined);
  ok("Application validates without reviewedBy / reviewerEmail");

  for (const c of ["Class 1", "Class 3", "Class 5", "Class 12", "Other"]) {
    assert.ok(studentClasses.includes(c), c);
  }
  assert.equal(studentClasses.length, 13);
  const user = new User({
    firebaseUid: "uid-2",
    email: "c@d.com",
    name: "Kid",
    phone: "01712345678",
    studentClass: "Class 3",
    gender: "Male",
    bloodGroup: "A+",
    address: "Dhaka",
    institution: new mongoose.Types.ObjectId(),
  });
  assert.equal(user.validateSync(), undefined);
  ok("User with Class 3 passes schema validation; list is Class 1-12 + Other");
}

// ---- 2. Routes mounted (defect 3) and JSON answers ---------------------------
{
  const s = await listen(app);

  for (const base of ["/api/referral-codes", "/api/referralCodes"]) {
    const res = await fetch(`${s.url}${base}/validate/xyz`);
    assert.notEqual(res.status, 404, `${base} must be mounted`);
    assert.ok(isJson(res), `${base}/validate answers JSON`);
    const body = (await res.json()) as { success?: boolean };
    assert.equal(typeof body.success, "boolean");
  }
  ok("GET /api/referral-codes/validate/xyz (and old alias) answer JSON, not 404 HTML");

  for (const path of [
    "/api/referral-codes/me",
    "/api/referral-records/me",
    "/api/referralRecords/me",
    "/api/email-logs",
    "/api/emailLogs",
  ]) {
    const res = await fetch(`${s.url}${path}`);
    assert.equal(res.status, 401, path);
    assert.ok(isJson(res), path);
  }
  ok("/api/referral-codes, /api/referral-records, /api/email-logs (and aliases) are mounted and need a token");

  // Segments router used to crash the whole app at start-up (missing handlers).
  const seg = await fetch(`${s.url}/api/segments/all`);
  assert.equal(seg.status, 401);
  ok("App boots; /api/segments/all is protected (missing controller handlers restored)");

  // Central error handler: malformed JSON no longer returns an HTML error page.
  const bad = await fetch(`${s.url}/api/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{ not json",
  });
  assert.equal(bad.status, 400);
  assert.ok(isJson(bad));
  const badBody = (await bad.json()) as { success: boolean; code: string };
  assert.equal(badBody.success, false);
  assert.equal(badBody.code, "INVALID_BODY");
  ok("Malformed JSON body -> JSON 400 INVALID_BODY from the central error handler");

  await s.close();
}

// ---- 3. validate(schema) and AppError.code ----------------------------------
{
  const t = express();
  t.use(express.json());
  const schema = z.strictObject({
    name: z.string().trim().min(2, "Name must have at least 2 characters"),
    age: z.number().int().min(1),
  });
  t.post("/echo", validate(schema), (req, res) => {
    res.json({ success: true, data: req.body });
  });
  t.get("/coded", (_req, res) => {
    sendError(res, new AppError("Portal is not open", 403, "PORTAL_NOT_OPEN"), "x");
  });
  t.get("/plain", (_req, res) => {
    sendError(res, new AppError("Not found", 404), "x");
  });
  t.get("/boom", () => {
    throw new Error("unexpected");
  });
  t.use(errorHandler);

  const s = await listen(t);
  const post = (body: unknown) =>
    fetch(`${s.url}/echo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  const good = await post({ name: "  Rafi  ", age: 12 });
  assert.equal(good.status, 200);
  assert.deepEqual(((await good.json()) as { data: unknown }).data, { name: "Rafi", age: 12 });
  ok("validate(): valid body passes and is trimmed");

  const invalid = await post({ name: "R", age: "x", extra: true });
  assert.equal(invalid.status, 400);
  const inv = (await invalid.json()) as {
    success: boolean;
    message: string;
    code: string;
    errors: { path: string; message: string }[];
  };
  assert.equal(inv.success, false);
  assert.equal(inv.code, "VALIDATION_FAILED");
  assert.ok(typeof inv.message === "string" && inv.message.length > 0);
  assert.ok(inv.errors.length >= 2);
  assert.ok(inv.errors.every((e) => typeof e.path === "string" && typeof e.message === "string"));
  assert.ok(inv.errors.some((e) => e.path === "name"));
  ok("validate(): bad body -> 400 { success:false, message, code:'VALIDATION_FAILED', errors:[{path,message}] } (unknown fields rejected)");

  const empty = await fetch(`${s.url}/echo`, { method: "POST" });
  assert.equal(empty.status, 400);
  assert.equal(((await empty.json()) as { code: string }).code, "VALIDATION_FAILED");
  ok("validate(): missing body -> VALIDATION_FAILED");

  const coded = await fetch(`${s.url}/coded`);
  assert.equal(coded.status, 403);
  assert.deepEqual(await coded.json(), {
    success: false,
    message: "Portal is not open",
    code: "PORTAL_NOT_OPEN",
  });
  const plain = (await (await fetch(`${s.url}/plain`)).json()) as Record<string, unknown>;
  assert.equal("code" in plain, false);
  ok("AppError carries an optional code (only sent when set)");

  const boom = await fetch(`${s.url}/boom`);
  assert.equal(boom.status, 500);
  assert.equal(((await boom.json()) as { code: string }).code, "INTERNAL_ERROR");
  ok("Unexpected error -> JSON 500 from the central error handler");

  await s.close();
}

console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
