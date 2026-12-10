/**
 * Step 1 self-check. Needs NO database, NO .env and NO real keys.
 * Run:  npm run check:step1
 * Covers: getPortalState, portal actions, request schemas, the portal gate, the admin gate
 * and role rules, and that the routes are mounted with the gates in place.
 * Real MongoDB reads/writes are NOT covered (see HANDOFF.md, "What a human must test").
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:1/step1-check";
process.env.FIREBASE_PROJECT_ID ??= "step1-check";
process.env.FIREBASE_CLIENT_EMAIL ??= "step1@step1-check.iam.gserviceaccount.com";
process.env.FIREBASE_PRIVATE_KEY ??= privateKey;
process.env.ADMIN_BOOTSTRAP_EMAILS = " First@Example.com , second@example.com ,not-an-email";

const { default: mongoose } = await import("mongoose");
const express = (await import("express")).default;
const { getPortalState, computePortalChange } = await import("../src/utils/portalState.js");
const { portalActionSchema, toPortalAction, updateSettingsSchema } = await import(
  "../src/modules/settings/settings.validation.js"
);
const { requirePortalOpen } = await import("../src/middlewares/requirePortalOpen.js");
const { createVerifyAdmin, requireRole } = await import("../src/middlewares/verifyAdmin.js");
const { errorHandler } = await import("../src/middlewares/errorHandler.js");
const { validate } = await import("../src/middlewares/validate.js");
const { createAdminSchema } = await import("../src/modules/admin/admin.validation.js");
const { default: config } = await import("../src/config/env.js");
const { default: Settings } = await import("../src/models/settings.model.js");
const { default: app } = await import("../src/app.js");
const { default: userRouter } = await import("../src/modules/users/users.route.js");
const { default: registrationRouter } = await import("../src/modules/registrations/registrations.route.js");

mongoose.set("bufferTimeoutMS", 300);

let passed = 0;
const ok = (name: string) => {
  passed += 1;
  console.log(`  ok  ${name}`);
};
const listen = (a: express.Express) =>
  new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    const server = a.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });

const now = new Date("2027-01-15T12:00:00Z");
const h = (hours: number) => new Date(now.getTime() + hours * 3600_000);

// ---- 1. getPortalState (plan 4.1) ------------------------------------------
{
  assert.equal(getPortalState({ status: "coming_soon" }, now), "coming_soon");
  assert.equal(getPortalState({ status: "coming_soon", opensAt: h(2) }, now), "coming_soon");
  ok("soon: no dates, and opensAt still in the future");

  assert.equal(getPortalState({ status: "coming_soon", opensAt: h(-1) }, now), "open");
  assert.equal(getPortalState({ status: "coming_soon", opensAt: now }, now), "open");
  ok("scheduled open: opens by itself at opensAt (inclusive)");

  assert.equal(getPortalState({ status: "open" }, now), "open");
  assert.equal(getPortalState({ status: "open", closesAt: h(1) }, now), "open");
  assert.equal(getPortalState({ status: "open", closesAt: h(-1) }, now), "closed");
  ok("open: stays open until closesAt, then closed");

  assert.equal(getPortalState({ status: "closed" }, now), "closed");
  assert.equal(getPortalState({ status: "closed", closesAt: h(5) }, now), "closed");
  assert.equal(getPortalState({ status: "coming_soon", opensAt: h(-5), closesAt: h(-1) }, now), "closed");
  ok("closed: status closed wins; a scheduled portal whose end has passed is closed");

  // extend after close
  const closed = { status: "open" as const, opensAt: null, closesAt: h(-1), message: "" };
  assert.equal(getPortalState(closed, now), "closed");
  const extended = computePortalChange(closed, { action: "extend", closesAt: h(48) }, now);
  assert.equal(extended.status, "open");
  assert.equal(getPortalState(extended, now), "open");
  ok("extend after close: reopens the portal");
}

// ---- 2. portal actions (pure) ------------------------------------------------
{
  const base = { status: "coming_soon" as const, opensAt: null, closesAt: null, message: "" };

  const o1 = computePortalChange(base, { action: "open" }, now);
  assert.deepEqual([o1.status, o1.opensAt, o1.closesAt], ["open", null, null]);
  const o2 = computePortalChange({ ...base, status: "open", closesAt: h(-3) }, { action: "open" }, now);
  assert.equal(o2.closesAt, null);
  const o3 = computePortalChange({ ...base, status: "closed", closesAt: h(10) }, { action: "open" }, now);
  assert.equal(o3.closesAt?.getTime(), h(10).getTime());
  assert.throws(() => computePortalChange(base, { action: "open", closesAt: h(-1) }, now), /future/);
  ok("open now: clears a past end, keeps a future end, rejects a past end");

  const c = computePortalChange({ ...base, status: "open", closesAt: h(9) }, { action: "close" }, now);
  assert.equal(c.status, "closed");
  assert.equal(c.closesAt?.getTime(), h(9).getTime());
  ok("close now: dates are kept");

  assert.throws(() => computePortalChange(base, { action: "extend", closesAt: h(5) }, now), (e: any) => e.code === "PORTAL_ACTION_INVALID");
  const open5 = { ...base, status: "open" as const, closesAt: h(5) };
  assert.throws(() => computePortalChange(open5, { action: "extend", closesAt: h(3) }, now), (e: any) => e.code === "INVALID_DATE");
  assert.throws(() => computePortalChange({ ...base, status: "open" }, { action: "extend", closesAt: h(3) }, now), (e: any) => e.code === "PORTAL_ACTION_INVALID");
  assert.throws(() => computePortalChange({ ...base, status: "closed" }, { action: "extend", closesAt: h(-3) }, now), (e: any) => e.code === "INVALID_DATE");
  assert.equal(computePortalChange(open5, { action: "extend", closesAt: h(7) }, now).closesAt?.getTime(), h(7).getTime());
  ok("extend: refused while soon, must be later than the current end, must be in the future");

  const s = computePortalChange({ ...base, status: "open" }, { action: "schedule", opensAt: h(24), closesAt: h(48) }, now);
  assert.deepEqual([s.status, s.opensAt?.getTime(), s.closesAt?.getTime()], ["coming_soon", h(24).getTime(), h(48).getTime()]);
  assert.equal(getPortalState(s, now), "coming_soon");
  assert.equal(getPortalState(s, h(25)), "open");
  assert.equal(getPortalState(s, h(49)), "closed");
  assert.throws(() => computePortalChange(base, { action: "schedule", opensAt: h(-1) }, now), (e: any) => e.code === "INVALID_DATE");
  assert.throws(() => computePortalChange(base, { action: "schedule", opensAt: h(5), closesAt: h(4) }, now), (e: any) => e.code === "INVALID_DATE");
  ok("schedule: stays soon, opens and closes by itself on the server clock; bad dates refused");

  const r = computePortalChange({ status: "open", opensAt: null, closesAt: h(5), message: "x" }, { action: "reset" }, now);
  assert.deepEqual([r.status, r.opensAt, r.closesAt, r.message], ["coming_soon", null, null, "x"]);
  const m = computePortalChange(base, { action: "message", message: "Results on 20 Jan" }, now);
  assert.equal(m.message, "Results on 20 Jan");
  assert.equal(m.status, "coming_soon");
  ok("reset clears dates (keeps the message); message action changes only the message");
}

// ---- 3. request schemas -------------------------------------------------------
{
  const good = portalActionSchema.parse({ action: "schedule", opensAt: "2027-02-01T10:00:00+06:00", closesAt: null });
  const act = toPortalAction(good) as { opensAt: Date };
  assert.ok(act.opensAt instanceof Date);
  assert.equal(act.opensAt.toISOString(), "2027-02-01T04:00:00.000Z");
  assert.equal(portalActionSchema.safeParse({ action: "schedule", opensAt: "2027-02-01" }).success, false);
  assert.equal(portalActionSchema.safeParse({ action: "schedule", opensAt: "2027-02-01T10:00:00" }).success, false);
  assert.equal(portalActionSchema.safeParse({ action: "open", extra: 1 }).success, false);
  assert.equal(portalActionSchema.safeParse({ action: "reset" }).success, false);
  assert.equal(portalActionSchema.safeParse({ action: "reset", confirm: true }).success, true);
  assert.equal(portalActionSchema.safeParse({ action: "explode" }).success, false);
  assert.equal(portalActionSchema.safeParse({ action: "message", message: "x".repeat(201) }).success, false);
  assert.equal("confirm" in (toPortalAction(portalActionSchema.parse({ action: "reset", confirm: true })) as object), false);
  ok("portal action schema: strict, dates need a time zone, reset needs confirm");

  assert.equal(updateSettingsSchema.safeParse({ fest: { venue: "NDC" }, socials: { facebook: "https://facebook.com/ndsc" } }).success, true);
  assert.equal(updateSettingsSchema.safeParse({ socials: { facebook: "javascript:alert(1)" } }).success, false);
  assert.equal(updateSettingsSchema.safeParse({ fest: { title: "Other" } }).success, false);
  assert.equal(updateSettingsSchema.safeParse({ portals: {} }).success, false);
  assert.equal(createAdminSchema.parse({ email: " Boss@Example.COM ", role: "editor" }).email, "boss@example.com");
  assert.equal(createAdminSchema.safeParse({ email: "x@y.com", role: "root" }).success, false);
  ok("settings and admin schemas reject unknown fields, bad links and bad roles");
}

// ---- 4. config + defaults -------------------------------------------------------
{
  assert.deepEqual(config.admin_bootstrap_emails, ["first@example.com", "second@example.com"]);
  ok("ADMIN_BOOTSTRAP_EMAILS is split, lower-cased and filtered");

  const doc = new Settings({});
  assert.equal(doc.get("portals.crdr.status"), "coming_soon");
  assert.equal(doc.get("portals.club.status"), "coming_soon");
  assert.equal(doc.get("portals.participant.status"), "coming_soon");
  assert.equal((doc.get("fest.startAt") as Date).toISOString(), "2027-03-17T18:00:00.000Z"); // 18 Mar 00:00 +06:00
  assert.equal((doc.get("fest.endAt") as Date).toISOString(), "2027-03-20T17:59:59.000Z"); // 20 Mar 23:59:59 +06:00
  assert.equal(doc.get("fest.title"), "Notre Dame Annual Science Festival 2026 & 36th GKC");
  assert.equal(doc.get("crdr.photoRequired"), true);
  ok("settings defaults: three portals coming_soon, festival dates and title as in the plan");
}

// ---- 5. portal gate middleware ---------------------------------------------------
{
  const mk = (state: "open" | "closed" | "coming_soon") => {
    const a = express();
    a.post("/x", requirePortalOpen("participant", async () => state), (req, res) => {
      res.json({ success: true });
    });
    a.post("/crdr", requirePortalOpen("crdr", async () => state), (req, res) => {
      res.json({ success: true });
    });
    a.use(errorHandler);
    return a;
  };

  const s1 = await listen(mk("coming_soon"));
  let r = await fetch(`${s1.url}/x`, { method: "POST" });
  assert.equal(r.status, 403);
  assert.equal(((await r.json()) as { code: string }).code, "PORTAL_NOT_OPEN");
  await s1.close();

  const s2 = await listen(mk("closed"));
  r = await fetch(`${s2.url}/crdr`, { method: "POST" });
  assert.equal(r.status, 403);
  const body = (await r.json()) as { code: string; message: string; success: boolean };
  assert.equal(body.code, "PORTAL_CLOSED");
  assert.equal(body.success, false);
  assert.match(body.message, /Applications are closed/);
  await s2.close();

  const s3 = await listen(mk("open"));
  r = await fetch(`${s3.url}/x`, { method: "POST" });
  assert.equal(r.status, 200);
  await s3.close();
  ok("requirePortalOpen: soon -> 403 PORTAL_NOT_OPEN, closed -> 403 PORTAL_CLOSED, open -> through");

  const failing = express();
  failing.post("/x", requirePortalOpen("participant", async () => { throw new Error("db down"); }), (req, res) => {
    res.json({ success: true });
  });
  failing.use(errorHandler);
  const s4 = await listen(failing);
  r = await fetch(`${s4.url}/x`, { method: "POST" });
  assert.equal(r.status, 500);
  await s4.close();
  ok("requirePortalOpen fails closed when settings cannot be read");
}

// ---- 6. admin gate and roles -------------------------------------------------------
{
  const roles: Record<string, { role: "super" | "editor" | "viewer"; legacy: boolean } | null> = {
    "super@x.com": { role: "super", legacy: false },
    "editor@x.com": { role: "editor", legacy: false },
    "viewer@x.com": { role: "viewer", legacy: false },
    "old@x.com": { role: "super", legacy: true },
    "nobody@x.com": null,
  };
  const a = express();
  a.use((req, res, next) => {
    res.locals.email = req.header("x-email");
    next();
  });
  const gate = createVerifyAdmin(async (email) => roles[email] ?? null);
  a.use(gate);
  a.get("/read", (req, res) => { res.json({ success: true, role: res.locals.adminRole, legacy: res.locals.adminLegacy }); });
  a.post("/write", (req, res) => { res.json({ success: true }); });
  a.delete("/remove", (req, res) => { res.json({ success: true }); });
  a.post("/superonly", requireRole(), (req, res) => { res.json({ success: true }); });
  a.post("/editorok", requireRole("editor"), (req, res) => { res.json({ success: true }); });
  a.use(errorHandler);
  const s = await listen(a);

  const call = async (method: string, path: string, email?: string) => {
    const headers: Record<string, string> = {};
    if (email) headers["x-email"] = email;
    const res = await fetch(`${s.url}${path}`, { method, headers });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  let x = await call("GET", "/read", "nobody@x.com");
  assert.equal(x.status, 403);
  assert.equal(x.body.code, "ADMIN_REQUIRED");
  assert.equal((await call("GET", "/read")).status, 403);
  ok("not an admin / no email -> 403 ADMIN_REQUIRED");

  x = await call("GET", "/read", "old@x.com");
  assert.deepEqual([x.status, x.body.role, x.body.legacy], [200, "super", true]);
  ok("old User.role === 'admin' still works, as super (transition)");

  assert.equal((await call("GET", "/read", "viewer@x.com")).status, 200);
  x = await call("POST", "/write", "viewer@x.com");
  assert.deepEqual([x.status, x.body.code], [403, "ADMIN_READ_ONLY"]);
  ok("viewer is read-only on every admin route");

  assert.equal((await call("POST", "/write", "editor@x.com")).status, 200);
  x = await call("DELETE", "/remove", "editor@x.com");
  assert.deepEqual([x.status, x.body.code], [403, "ADMIN_FORBIDDEN"]);
  assert.equal((await call("DELETE", "/remove", "super@x.com")).status, 200);
  ok("editor can write but not delete; super can delete");

  x = await call("POST", "/superonly", "editor@x.com");
  assert.deepEqual([x.status, x.body.code], [403, "ADMIN_FORBIDDEN"]);
  assert.equal((await call("POST", "/superonly", "super@x.com")).status, 200);
  assert.equal((await call("POST", "/editorok", "editor@x.com")).status, 200);
  ok("requireRole(): super-only vs super+editor");
  await s.close();
}

// ---- 7. the real app: routes exist and are protected ---------------------------------
{
  const gateNames = (router: express.Router, method: string, path: string) => {
    const layer = (router as any).stack.find(
      (l: any) => l.route && l.route.path === path && l.route.methods[method]
    );
    assert.ok(layer, `route ${method} ${path} not found`);
    return layer.route.stack.map((s: any) => s.handle.name || "(anonymous)");
  };

  const u = gateNames(userRouter, "post", "/");
  const r = gateNames(registrationRouter, "post", "/");
  assert.equal(u.length, 3, `POST /api/users should have verifyToken, portal gate, handler: ${u}`);
  assert.equal(r.length, 3, `POST /api/registrations should have verifyToken, portal gate, handler: ${r}`);
  assert.equal(u[0], "verifyToken");
  assert.equal(r[0], "verifyToken");
  ok("POST /api/users and POST /api/registrations: verifyToken, then the participant portal gate, then the handler");

  const s = await listen(app);
  const status = async (method: string, path: string) => (await fetch(`${s.url}${path}`, { method })).status;

  for (const [m, p] of [
    ["GET", "/api/admin/me"],
    ["GET", "/api/admin/admins"],
    ["POST", "/api/admin/admins"],
    ["PATCH", "/api/admin/admins/abc"],
    ["DELETE", "/api/admin/admins/abc"],
    ["GET", "/api/admin/settings"],
    ["PATCH", "/api/admin/settings"],
    ["PATCH", "/api/admin/portals/crdr"],
    ["GET", "/api/admin/audit"],
    ["GET", "/api/admin/nothing-here"],
    ["GET", "/api/me/portals"],
    ["POST", "/api/users"],
    ["POST", "/api/registrations"],
  ] as const) {
    assert.equal(await status(m, p), 401, `${m} ${p} must answer 401 without a token`);
  }
  ok("every /api/admin route (even unknown ones) and /api/me/portals answer 401 without a token");

  // Public routes are reachable without a token; with no database here they error (500), never 401/404.
  for (const p of ["/api/portals", "/api/settings/public"]) {
    const res = await fetch(`${s.url}${p}`);
    assert.ok([200, 500].includes(res.status), `${p} -> ${res.status}`);
    assert.ok((res.headers.get("content-type") ?? "").includes("application/json"));
  }
  ok("GET /api/portals and GET /api/settings/public are public and answer JSON");
  await s.close();
}

console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
