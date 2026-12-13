/**
 * bKash Tokenized Checkout client (Step 14D-a, plan v5 U5.3).
 *
 * Environment variable NAMES (values live only in Vercel, never in the repo, the zip, HANDOFF.md or a chat):
 *   BKASH_ENV        mock | sandbox | live   (empty or anything else = gateway not configured)
 *   BKASH_APP_KEY, BKASH_APP_SECRET, BKASH_USERNAME, BKASH_PASSWORD
 *   BKASH_BASE_URL   optional, replaces the default base address (no trailing slash)
 *   API_PUBLIC_URL   public address of THIS backend, used to build the callback URL
 *
 * Endpoints (bKash Tokenized Checkout, API v1.2.0-beta, as published by bKash and used by its reference
 * integrations; the exact paths are in ENDPOINTS below and in HANDOFF.md):
 *   POST {base}/checkout/token/grant      headers: username, password            body: { app_key, app_secret }
 *   POST {base}/checkout/token/refresh    headers: username, password            body: { app_key, app_secret, refresh_token }
 *   POST {base}/checkout/create           headers: Authorization (id_token, no "Bearer"), X-APP-Key
 *   POST {base}/checkout/execute          same headers                           body: { paymentID }
 *   POST {base}/checkout/payment/status   same headers                           body: { paymentID }
 *
 * Nothing here logs a token, a secret or a full response. Environment values are read at call time, so offline
 * scripts can import this file without any of them.
 */
import { randomBytes } from "node:crypto";

export type BkashEnv = "mock" | "sandbox" | "live";

export const DEFAULT_BASE: Record<"sandbox" | "live", string> = {
  sandbox: "https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized",
  live: "https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized",
};
export const ENDPOINTS = {
  grant: "/checkout/token/grant",
  refresh: "/checkout/token/refresh",
  create: "/checkout/create",
  execute: "/checkout/execute",
  status: "/checkout/payment/status",
} as const;

const TIMEOUT_MS = 8000;

/** A failure to talk to bKash or an answer we cannot use. `message` is safe to show to an admin, never contains a secret. */
export class BkashError extends Error {
  constructor(message: string, readonly code: string = "BKASH_ERROR", readonly statusCode?: string) {
    super(message);
  }
}

export type CreateResult = { paymentID: string; bkashURL: string };
/** The fields the settlement checks look at (strings exactly as bKash sends them). */
export type PaymentInfo = {
  statusCode?: string;
  statusMessage?: string;
  transactionStatus?: string;
  paymentID?: string;
  trxID?: string;
  amount?: string;
  currency?: string;
  merchantInvoiceNumber?: string;
  intent?: string;
};

export type GatewayStatus = {
  env: BkashEnv | null;
  /** All four credential variables are set (or the mock is on). */
  credentialsPresent: boolean;
  /** The gateway can be used right now (env valid, credentials present, mock not on production, API_PUBLIC_URL set when a real env). */
  usable: boolean;
  /** One short sentence for the admin when it is not usable. */
  problem: string;
};

const readEnv = (): BkashEnv | null => {
  const v = (process.env.BKASH_ENV ?? "").trim().toLowerCase();
  return v === "mock" || v === "sandbox" || v === "live" ? v : null;
};
const creds = () => ({
  appKey: (process.env.BKASH_APP_KEY ?? "").trim(),
  appSecret: (process.env.BKASH_APP_SECRET ?? "").trim(),
  username: (process.env.BKASH_USERNAME ?? "").trim(),
  password: (process.env.BKASH_PASSWORD ?? "").trim(),
});
/** The mock accepts "payments" from anyone, so it can never run on the live site. */
const isProductionDeploy = () => process.env.VERCEL_ENV === "production";

export const publicApiUrl = () => (process.env.API_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");

export const gatewayStatus = (): GatewayStatus => {
  const env = readEnv();
  if (!env) return { env, credentialsPresent: false, usable: false, problem: "BKASH_ENV is not set (use mock, sandbox or live)" };
  if (env === "mock") {
    if (isProductionDeploy()) return { env, credentialsPresent: true, usable: false, problem: "The mock gateway is not allowed on the production deployment" };
    return { env, credentialsPresent: true, usable: true, problem: "" };
  }
  const c = creds();
  const missing = (["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"] as const).filter((name, i) => ![c.appKey, c.appSecret, c.username, c.password][i]);
  if (missing.length) return { env, credentialsPresent: false, usable: false, problem: `Missing in Vercel: ${missing.join(", ")}` };
  if (!publicApiUrl()) return { env, credentialsPresent: true, usable: false, problem: "API_PUBLIC_URL is not set (the address of this backend)" };
  return { env, credentialsPresent: true, usable: true, problem: "" };
};

// ---------------------------------------------------------------------------------------------------------------------
// Mock (BKASH_ENV=mock). Lives in memory of one server process: for local runs and the drill script only.
// ---------------------------------------------------------------------------------------------------------------------

type MockPayment = { paymentID: string; amount: string; invoice: string; callbackURL: string; state: "initiated" | "authorized" | "failed" | "cancelled" | "completed"; trxID?: string };
const mockStore = new Map<string, MockPayment>();
/** Test hooks (used by scripts/step14d-check.ts and the mock checkout page). Not reachable from the internet in production. */
export const mock = {
  store: mockStore,
  reset: () => mockStore.clear(),
  /** The customer enters wallet, OTP and PIN on the (fake) bKash page. */
  authorize: (paymentID: string) => { const p = mockStore.get(paymentID); if (p && p.state === "initiated") p.state = "authorized"; return p; },
  /** A payment bKash says is completed for a different amount (amount tamper drill). */
  setAmount: (paymentID: string, amount: string) => { const p = mockStore.get(paymentID); if (p) p.amount = amount; },
  setInvoice: (paymentID: string, invoice: string) => { const p = mockStore.get(paymentID); if (p) p.invoice = invoice; },
  /** Make the next calls fail like a bKash outage. */
  down: false,
  /** The TrxID the next completed payment gets (duplicate TrxID drill). */
  nextTrxID: null as string | null,
};

const mockInfo = (p: MockPayment): PaymentInfo => ({
  statusCode: "0000",
  statusMessage: "Successful",
  paymentID: p.paymentID,
  transactionStatus: p.state === "completed" ? "Completed" : p.state === "authorized" ? "Authorized" : p.state === "failed" ? "Failed" : p.state === "cancelled" ? "Cancelled" : "Initiated",
  ...(p.trxID ? { trxID: p.trxID } : {}),
  amount: p.amount,
  currency: "BDT",
  intent: "sale",
  merchantInvoiceNumber: p.invoice,
});

const mockCall = async (what: "grant" | "create" | "execute" | "status", body: Record<string, string>): Promise<Record<string, unknown>> => {
  if (mock.down) throw new BkashError("bKash did not answer", "BKASH_DOWN");
  if (what === "grant") return { statusCode: "0000", id_token: "mock-token", expires_in: 3600, refresh_token: "mock-refresh" };
  if (what === "create") {
    const paymentID = `TR0011MOCK${randomBytes(6).toString("hex").toUpperCase()}`;
    mockStore.set(paymentID, { paymentID, amount: body.amount ?? "0", invoice: body.merchantInvoiceNumber ?? "", callbackURL: body.callbackURL ?? "", state: "initiated" });
    return { statusCode: "0000", statusMessage: "Successful", paymentID, bkashURL: `${publicApiUrl() || "http://localhost:5000"}/api/payments/bkash/mock/${paymentID}`, transactionStatus: "Initiated" };
  }
  const p = mockStore.get(body.paymentID ?? "");
  if (!p) return { statusCode: "2001", statusMessage: "Invalid Payment ID" };
  if (what === "status") return { ...mockInfo(p) };
  // execute: only an authorised payment can complete, a second execute answers "already completed" like bKash does
  if (p.state === "completed") return { statusCode: "2062", statusMessage: "The payment has already been completed" };
  if (p.state !== "authorized") return { statusCode: "2056", statusMessage: "Invalid payment state" };
  p.state = "completed";
  p.trxID = mock.nextTrxID ?? `MK${randomBytes(5).toString("hex").toUpperCase()}`;
  mock.nextTrxID = null;
  return { ...mockInfo(p) };
};

// ---------------------------------------------------------------------------------------------------------------------
// Real calls
// ---------------------------------------------------------------------------------------------------------------------

type Token = { idToken: string; refreshToken: string; expiresAt: number };
let cached: Token | null = null;
export const forgetToken = () => { cached = null; };

const post = async (path: string, headers: Record<string, string>, body: Record<string, string>): Promise<Record<string, unknown>> => {
  const env = readEnv();
  if (env === "mock") return mockCall(path === ENDPOINTS.grant || path === ENDPOINTS.refresh ? "grant" : path === ENDPOINTS.create ? "create" : path === ENDPOINTS.execute ? "execute" : "status", body);
  if (env !== "sandbox" && env !== "live") throw new BkashError("The gateway is not configured", "GATEWAY_UNAVAILABLE");
  const base = (process.env.BKASH_BASE_URL ?? "").trim().replace(/\/+$/, "") || DEFAULT_BASE[env];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...headers }, body: JSON.stringify(body), signal: ctl.signal });
    const text = await res.text();
    let json: Record<string, unknown>;
    try { json = JSON.parse(text) as Record<string, unknown>; } catch { throw new BkashError(`bKash answered with something unreadable (HTTP ${res.status})`, "BKASH_BAD_RESPONSE"); }
    if (!res.ok && json.statusCode === undefined) throw new BkashError(`bKash answered HTTP ${res.status}`, "BKASH_HTTP");
    return json;
  } catch (error) {
    if (error instanceof BkashError) throw error;
    throw new BkashError((error as Error).name === "AbortError" ? "bKash did not answer in time" : "Could not reach bKash", "BKASH_DOWN");
  } finally {
    clearTimeout(timer);
  }
};

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);

/** Grant Token, cached in this server process and refreshed (or re-granted) a minute before it expires. */
export const grantToken = async (): Promise<string> => {
  if (readEnv() === "mock") { await mockCall("grant", {}); return "mock-token"; }
  const c = creds();
  if (cached && cached.expiresAt - 60_000 > Date.now()) return cached.idToken;
  const authHeaders = { username: c.username, password: c.password };
  let json: Record<string, unknown> | null = null;
  if (cached?.refreshToken) {
    try {
      json = await post(ENDPOINTS.refresh, authHeaders, { app_key: c.appKey, app_secret: c.appSecret, refresh_token: cached.refreshToken });
      if (str(json.statusCode) !== "0000" || !str(json.id_token)) json = null;
    } catch { json = null; }
  }
  if (!json) json = await post(ENDPOINTS.grant, authHeaders, { app_key: c.appKey, app_secret: c.appSecret });
  const idToken = str(json.id_token);
  if (str(json.statusCode) !== "0000" || !idToken) {
    cached = null;
    throw new BkashError(`bKash refused the credentials (${str(json.statusMessage) ?? str(json.statusCode) ?? "no reason given"})`, "BKASH_AUTH", str(json.statusCode));
  }
  cached = { idToken, refreshToken: str(json.refresh_token) ?? "", expiresAt: Date.now() + (Number(json.expires_in) || 3600) * 1000 };
  return idToken;
};

const authed = async (path: string, body: Record<string, string>) => {
  const idToken = await grantToken();
  return post(path, { Authorization: idToken, "X-APP-Key": creds().appKey }, body);
};

/** Create Payment. `amount` is the order amount from OUR database. */
export const createPayment = async (input: { amount: number; invoice: string; payerReference: string; callbackURL: string }): Promise<CreateResult> => {
  const json = await authed(ENDPOINTS.create, {
    mode: "0011",
    payerReference: input.payerReference,
    callbackURL: input.callbackURL,
    amount: input.amount.toFixed(2),
    currency: "BDT",
    intent: "sale",
    merchantInvoiceNumber: input.invoice,
  });
  const paymentID = str(json.paymentID);
  const bkashURL = str(json.bkashURL);
  if (str(json.statusCode) !== "0000" || !paymentID || !bkashURL)
    throw new BkashError(`bKash could not start the payment (${str(json.statusMessage) ?? str(json.statusCode) ?? "no reason given"})`, "BKASH_CREATE", str(json.statusCode));
  return { paymentID, bkashURL };
};

const info = (json: Record<string, unknown>): PaymentInfo => {
  const out: PaymentInfo = {};
  for (const key of ["statusCode", "statusMessage", "transactionStatus", "paymentID", "trxID", "amount", "currency", "merchantInvoiceNumber", "intent"] as const) {
    const v = str(json[key]);
    if (v !== undefined) out[key] = v;
  }
  return out;
};

/** Execute Payment. A non-"0000" answer is returned as it is (a repeated execute answers "already completed"), the caller decides. */
export const executePayment = async (paymentID: string): Promise<PaymentInfo> => info(await authed(ENDPOINTS.execute, { paymentID }));
/** Query Payment (payment status). */
export const queryPayment = async (paymentID: string): Promise<PaymentInfo> => info(await authed(ENDPOINTS.status, { paymentID }));

/** Test connection: only asks bKash for a token. Never creates a payment. */
export const testConnection = async (): Promise<{ ok: boolean; message: string }> => {
  const st = gatewayStatus();
  if (!st.usable) return { ok: false, message: st.problem };
  try {
    forgetToken();
    await grantToken();
    return { ok: true, message: `bKash gave a token (${st.env})` };
  } catch (error) {
    return { ok: false, message: error instanceof BkashError ? error.message : "The connection test failed" };
  }
};
