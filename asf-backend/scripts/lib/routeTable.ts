/** Shared by audit-routes.ts and public-data-check.ts: the route table of the real Express app (needs no database). */
import { generateKeyPairSync } from "node:crypto";

export type Row = { method: string; path: string; mw: string[] };
type Layer = { name?: string; handle?: { stack?: Layer[] } & ((...a: unknown[]) => unknown); rawPath?: string | string[]; route?: { path: string; methods: Record<string, boolean>; stack: Layer[] } };

export const loadApp = async () => {
  if (!process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY === "x") {
    const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
    Object.assign(process.env, { FIREBASE_PROJECT_ID: "x", FIREBASE_CLIENT_EMAIL: "x@x.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: fakeKey });
  }
  process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27017";
  return (await import("../../src/app.js")).default;
};

const join = (a: string, b: string) => `${a}${b === "/" ? "" : b}`.replace(/\/{2,}/g, "/");

export const routeTable = async (): Promise<Row[]> => {
  const app = await loadApp();
  const rows: Row[] = [];
  const walk = (stack: Layer[], prefix: string, inherited: string[]) => {
    const local: string[] = [...inherited];
    for (const layer of stack) {
      if (layer.route) {
        const mw = [...local, ...layer.route.stack.map((l) => l.name || "handler")];
        for (const method of Object.keys(layer.route.methods)) rows.push({ method: method.toUpperCase(), path: join(prefix, layer.route.path), mw });
      } else if (layer.handle?.stack) {
        const raw = Array.isArray(layer.rawPath) ? layer.rawPath[0] : layer.rawPath;
        walk(layer.handle.stack, join(prefix, raw && raw !== "/" ? raw : ""), local);
      } else if (layer.name && layer.name !== "<anonymous>" && !["query", "expressInit", "jsonParser", "urlencodedParser", "cookieParser", "corsMiddleware"].includes(layer.name)) {
        const raw = Array.isArray(layer.rawPath) ? layer.rawPath[0] : layer.rawPath;
        if (!raw || raw === "/" || raw === "") local.push(layer.name);
      }
    }
  };
  walk((app as unknown as { router: { stack: Layer[] } }).router.stack, "", []);
  return rows;
};
