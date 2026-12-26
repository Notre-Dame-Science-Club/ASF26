// Signed internal API between the Telegram bot (Cloudflare Worker) and this
// backend. Canonical string, identical to the bot's src/backend.ts:
//
//   METHOD \n PATH \n TIMESTAMP \n NONCE \n SHA256_HEX(BODY)
//
// HMAC-SHA256 hex with INTERNAL_SHARED_SECRET. Headers:
// X-Internal-Timestamp (unix seconds), X-Internal-Nonce,
// X-Internal-Signature. Timestamps more than 5 minutes off are rejected;
// nonce replay is rejected by the caller persisting seen nonces (MongoDB,
// see models/internalNonce.model.ts) so it survives serverless instances.
//
// This file is pure (no env, no database) so it can be unit-tested offline.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const MAX_SKEW_SECONDS = 300;

export const sha256Hex = (data: string | Buffer): string =>
  createHash("sha256").update(data).digest("hex");

export function signInternalRequest(
  secret: string,
  method: string,
  path: string,
  rawBody: string | Buffer,
  timestamp: number,
  nonce: string,
): string {
  const canonical = [
    method.toUpperCase(),
    path,
    String(timestamp),
    nonce,
    sha256Hex(rawBody),
  ].join("\n");
  return createHmac("sha256", secret).update(canonical).digest("hex");
}

export type SignatureOutcome =
  | { ok: true; nonce: string }
  | { ok: false; code: string };

/**
 * Verify headers + signature over the EXACT raw body bytes received.
 * Does not check nonce replay: the caller claims the nonce in MongoDB
 * after this passes (claiming before would let anyone burn nonces and
 * spam the database without knowing the secret).
 */
export function verifyInternalSignature(input: {
  secret: string | undefined;
  method: string;
  path: string;
  rawBody: Buffer;
  timestampHeader: string | undefined;
  nonceHeader: string | undefined;
  signatureHeader: string | undefined;
  nowSeconds: number;
}): SignatureOutcome {
  if (!input.secret) return { ok: false, code: "not_configured" };
  const timestamp = Number(input.timestampHeader ?? "");
  const nonce = input.nonceHeader ?? "";
  const signature = input.signatureHeader ?? "";
  if (!Number.isInteger(timestamp) || !nonce || nonce.length > 128 || !signature) {
    return { ok: false, code: "bad_signature_headers" };
  }
  if (Math.abs(input.nowSeconds - timestamp) > MAX_SKEW_SECONDS) {
    return { ok: false, code: "stale_timestamp" };
  }
  const expected = signInternalRequest(
    input.secret,
    input.method,
    input.path,
    input.rawBody,
    timestamp,
    nonce,
  );
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return { ok: false, code: "bad_signature" };
  }
  return { ok: true, nonce };
}
