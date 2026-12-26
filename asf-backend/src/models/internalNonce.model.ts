import { Schema, model } from "mongoose";

/**
 * Seen nonces for the signed bot <-> backend internal API (replay
 * protection). Stored in MongoDB, not in memory, so a nonce replayed
 * against a different serverless instance is still rejected.
 * _id is SHA256(nonce); the TTL index deletes rows after expiry
 * (10 minutes: twice the 5-minute timestamp window).
 */
const internalNonceSchema = new Schema(
  {
    _id: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "internal_nonces", versionKey: false },
);

internalNonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const InternalNonce = model("InternalNonce", internalNonceSchema);

/**
 * Claim a nonce. Returns true if it was fresh (now recorded), false if it
 * had already been used. The unique _id makes the claim atomic.
 */
export async function claimInternalNonce(nonceHash: string): Promise<boolean> {
  try {
    await InternalNonce.create({
      _id: nonceHash,
      expiresAt: new Date(Date.now() + 10 * 60_000),
    });
    return true;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return false;
    }
    throw error;
  }
}
