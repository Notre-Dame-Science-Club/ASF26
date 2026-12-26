// Production wiring for telegram.service.ts: MongoDB store, bot
// Worker notify (login OTPs are sent in Telegram, never by SMS), and
// Firebase custom-token minting for the verified OTP login.
import { randomBytes, randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import firebaseApp from "../../config/firebase.js";
import { signInternalRequest } from "./signature.js";
import User from "../../models/user.model.js";
import TelegramAccount from "../../models/telegramAccount.model.js";
import PaymentOrder from "../../models/paymentOrder.model.js";
import { nextParticipantCode } from "../../models/counter.model.js";
import config from "../../config/env.js";
import type {
  AccountRec,
  Patch,
  TelegramDeps,
  TelegramIdentity,
  TelegramStore,
  UserRec,
} from "./telegram.service.js";

type Lean = Record<string, unknown> & { _id: unknown };

const toUserRec = (doc: Lean | null): UserRec | null =>
  doc
    ? {
        id: String(doc._id),
        firebaseUid: (doc.firebaseUid as string) || undefined,
        email: String(doc.email),
        name: String(doc.name ?? ""),
        phone: (doc.phone as string) || undefined,
        telegramId: (doc.telegramId as string) || undefined,
        participantCode: (doc.participantCode as string) || undefined,
        emailVerifiedAt: (doc.emailVerifiedAt as Date) || undefined,
        linkTokenHash: (doc.telegramLinkTokenHash as string) || undefined,
        linkTokenExpiresAt: (doc.telegramLinkTokenExpiresAt as Date) || undefined,
      }
    : null;

const toAccountRec = (doc: Lean | null): AccountRec | null =>
  doc
    ? {
        id: String(doc._id),
        telegramId: String(doc.telegramId),
        telegramUsername: (doc.telegramUsername as string) || undefined,
        firstName: (doc.firstName as string) || undefined,
        lastName: (doc.lastName as string) || undefined,
        languageCode: (doc.languageCode as string) || undefined,
        isPremium: (doc.isPremium as boolean) || undefined,
        lastSeenAt: (doc.lastSeenAt as Date) || undefined,
        email: (doc.email as string) || undefined,
        emailVerifiedAt: (doc.emailVerifiedAt as Date) || undefined,
        linkedUserId: doc.linkedUserId ? String(doc.linkedUserId) : undefined,
        phone: (doc.phone as string) || undefined,
        callPhone: (doc.callPhone as string) || undefined,
        callPhoneUpdates: Number(doc.callPhoneUpdates ?? 0),
        regName: (doc.regName as string) || undefined,
        regCategory: (doc.regCategory as AccountRec["regCategory"]) || undefined,
        regId: (doc.regId as string) || undefined,
        cancelCount: Number(doc.cancelCount ?? 0),
        cancelledAt: (doc.cancelledAt as Date) || undefined,
        loginOtpHash: (doc.loginOtpHash as string) || undefined,
        loginOtpExpiresAt: (doc.loginOtpExpiresAt as Date) || undefined,
        loginOtpAttempts: Number(doc.loginOtpAttempts ?? 0),
        loginOtpSentAt: (doc.loginOtpSentAt as Date) || undefined,
        loginOtpWindowStart: (doc.loginOtpWindowStart as Date) || undefined,
        loginOtpWindowCount: Number(doc.loginOtpWindowCount ?? 0),
      }
    : null;

const splitPatch = (patch: Patch) => {
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, 1> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) $unset[key] = 1;
    else $set[key] = value;
  }
  return { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) };
};

const store: TelegramStore = {
  async findUserByFirebaseUid(uid) {
    return toUserRec((await User.findOne({ firebaseUid: uid }).lean()) as Lean | null);
  },
  async findUserByTelegramId(telegramId) {
    return toUserRec((await User.findOne({ telegramId }).lean()) as Lean | null);
  },
  async findUserByLinkTokenHash(hash) {
    return toUserRec(
      (await User.findOne({ telegramLinkTokenHash: hash }).lean()) as Lean | null,
    );
  },
  async updateUser(id, patch) {
    await User.updateOne({ _id: id }, splitPatch(patch));
  },
  async claimLinkToken(userId, tokenHash, identity, linkedAt) {
    const doc = await User.findOneAndUpdate(
      {
        _id: userId,
        telegramLinkTokenHash: tokenHash,
        $or: [
          { telegramId: { $exists: false } },
          { telegramId: null },
          { telegramId: identity.telegramId },
        ],
      },
      {
        $set: {
          telegramId: identity.telegramId,
          telegramLinkedAt: linkedAt,
          ...(identity.telegramUsername
            ? { telegramUsername: identity.telegramUsername }
            : {}),
        },
        $unset: { telegramLinkTokenHash: 1, telegramLinkTokenExpiresAt: 1 },
      },
      { returnDocument: "after" },
    ).lean();
    return Boolean(doc);
  },
  async findUserById(id) {
    return toUserRec((await User.findById(id).lean().catch(() => null)) as Lean | null);
  },
  async findUserByPhone(phone) {
    // Profile phones are stored as typed (01XXXXXXXXX); match both forms.
    const local = phone.startsWith("+880") ? `0${phone.slice(4)}` : phone;
    return toUserRec(
      (await User.findOne({
        phone: { $in: [phone, local] },
        telegramId: { $exists: true, $ne: null },
      }).lean()) as Lean | null,
    );
  },
  async findLatestOrderByEmail(email) {
    const doc = (await PaymentOrder.findOne({ email: email.toLowerCase() })
      .sort({ createdAt: -1 })
      .lean()) as Lean | null;
    return doc
      ? {
          orderCode: String(doc.orderCode),
          kind: String(doc.kind),
          amount: Number(doc.amount),
          state: String(doc.state),
        }
      : null;
  },
  async findAccountByTelegramId(telegramId) {
    return toAccountRec(
      (await TelegramAccount.findOne({ telegramId }).lean()) as Lean | null,
    );
  },
  async findAccountByPhone(phone) {
    // Login identity may be the confirmed calling number (callPhone) or
    // the shared Telegram number (phone). OTP delivery is to the linked
    // Telegram chat either way — never SMS, never the call number itself.
    return toAccountRec(
      (await TelegramAccount.findOne({
        $or: [{ phone }, { callPhone: phone }],
      }).lean()) as Lean | null,
    );
  },
  async createAccount(identity: TelegramIdentity) {
    try {
      const doc = await TelegramAccount.create({
        telegramId: identity.telegramId,
        ...(identity.telegramUsername ? { telegramUsername: identity.telegramUsername } : {}),
        ...(identity.firstName ? { firstName: identity.firstName } : {}),
        ...(identity.lastName ? { lastName: identity.lastName } : {}),
        ...(identity.languageCode ? { languageCode: identity.languageCode } : {}),
        ...(identity.isPremium !== undefined ? { isPremium: identity.isPremium } : {}),
      });
      return toAccountRec(doc.toObject() as unknown as Lean)!;
    } catch (error) {
      // Parallel first /start calls: the other one created it.
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        const existing = await store.findAccountByTelegramId(identity.telegramId);
        if (existing) return existing;
      }
      throw error;
    }
  },
  async updateAccount(id, patch) {
    await TelegramAccount.updateOne({ _id: id }, splitPatch(patch));
  },
  async linkAccountToUser(identity, userId) {
    const doc = await TelegramAccount.findOneAndUpdate(
      { telegramId: identity.telegramId },
      {
        $set: {
          linkedUserId: userId,
          ...(identity.telegramUsername
            ? { telegramUsername: identity.telegramUsername }
            : {}),
          ...(identity.firstName ? { firstName: identity.firstName } : {}),
          ...(identity.lastName ? { lastName: identity.lastName } : {}),
          ...(identity.languageCode ? { languageCode: identity.languageCode } : {}),
          ...(identity.isPremium !== undefined ? { isPremium: identity.isPremium } : {}),
        },
        $setOnInsert: { telegramId: identity.telegramId },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
    return toAccountRec(doc as unknown as Lean)!;
  },
  async nextParticipantCode() {
    return nextParticipantCode();
  },
  async claimRegId(accountId, regId) {
    const doc = await TelegramAccount.findOneAndUpdate(
      { _id: accountId, $or: [{ regId: { $exists: false } }, { regId: null }] },
      { $set: { regId } },
      { returnDocument: "after" },
    ).lean();
    return Boolean(doc);
  },
  async claimCancel(accountId, cancelledAt) {
    // Spend the one cancellation atomically; legacy documents may
    // not have the counter field yet.
    const doc = await TelegramAccount.findOneAndUpdate(
      {
        _id: accountId,
        regId: { $exists: true, $ne: null },
        $and: [
          { $or: [{ cancelCount: { $exists: false } }, { cancelCount: 0 }] },
          { $or: [{ cancelledAt: { $exists: false } }, { cancelledAt: null }] },
        ],
      },
      { $set: { cancelCount: 1, cancelledAt } },
      { returnDocument: "after" },
    ).lean();
    return Boolean(doc);
  },
  async claimCallPhoneUpdate(accountId, callPhone) {
    // Spend the one post-registration update atomically; legacy
    // documents may not have the counter field yet.
    const doc = await TelegramAccount.findOneAndUpdate(
      {
        _id: accountId,
        $or: [
          { callPhoneUpdates: { $exists: false } },
          { callPhoneUpdates: 0 },
        ],
      },
      { $set: { callPhone, callPhoneUpdates: 1 } },
      { returnDocument: "after" },
    ).lean();
    return Boolean(doc);
  },
};

async function sendBotMessage(telegramId: string, text: string): Promise<void> {
  if (!config.telegram_bot_url || !config.internal_shared_secret) {
    throw new Error("Telegram bot notify is not configured");
  }
  const body = JSON.stringify({ telegramId, text });
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = randomBytes(16).toString("hex");
  const response = await fetch(`${config.telegram_bot_url}/internal/notify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Timestamp": String(timestamp),
      "X-Internal-Nonce": nonce,
      "X-Internal-Signature": signInternalRequest(
        config.internal_shared_secret,
        "POST",
        "/internal/notify",
        body,
        timestamp,
        nonce,
      ),
    },
    body,
  });
  if (!response.ok) throw new Error(`Bot notify failed: ${response.status}`);
}

export const telegramDeps: TelegramDeps = {
  store,
  now: () => Date.now(),
  // 32 random bytes, base64url: matches the bot's link_<token> charset.
  randomToken: () => randomBytes(32).toString("base64url"),
  randomCode: () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
  botUsername: config.telegram_bot_username,
  sendBotMessage,
  mintCustomToken: (uid, claims) =>
    getAuth(firebaseApp).createCustomToken(uid, claims),
};
