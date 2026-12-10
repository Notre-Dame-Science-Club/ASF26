/**
 * Opens, closes or schedules a portal from the command line, until the admin panel
 * (Step 2) exists. It uses the same code as PATCH /api/admin/portals/:key and writes the
 * audit log (actor "cli").
 *
 *   npm run portal -- participant open
 *   npm run portal -- participant open --closes 2027-03-01T23:59:00+06:00
 *   npm run portal -- crdr schedule --opens 2027-01-10T10:00:00+06:00 [--closes ...]
 *   npm run portal -- crdr extend --closes 2027-02-01T23:59:00+06:00
 *   npm run portal -- club close
 *   npm run portal -- club reset
 *
 * Needs the backend environment (MONGODB_URI and the FIREBASE_* names) in asf-backend/.env
 * or in your shell. This script never prints them.
 */
import { dbConnect } from "../src/config/db.js";
import { PORTAL_KEYS, type PortalKey } from "../src/models/settings.model.js";
import { applyPortalAction } from "../src/modules/settings/settings.service.js";
import { portalActionSchema, toPortalAction } from "../src/modules/settings/settings.validation.js";

const [keyArg, actionArg, ...rest] = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};

const usage = () => {
  console.log("Usage: npm run portal -- <crdr|club|participant> <open|close|extend|schedule|reset> [--opens ISO] [--closes ISO]");
  process.exit(1);
};

if (!keyArg || !actionArg || !(PORTAL_KEYS as readonly string[]).includes(keyArg)) usage();

const body: Record<string, unknown> = { action: actionArg };
if (flag("opens")) body.opensAt = flag("opens");
if (flag("closes")) body.closesAt = flag("closes");
if (actionArg === "reset") body.confirm = true;

const parsed = portalActionSchema.safeParse(body);
if (!parsed.success) {
  console.error("Invalid input:", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  usage();
}

await dbConnect();
const result = await applyPortalAction(keyArg as PortalKey, toPortalAction(parsed.data!), "cli");
console.log(JSON.stringify({ portal: keyArg, ...result }, null, 2));
process.exit(0);
