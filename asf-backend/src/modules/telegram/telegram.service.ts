// Telegram bot login/linking logic for the fest backend.
//
// The bot (@annualfestbot, Cloudflare Worker) collects no email. The
// moment a user starts the bot, their Telegram data (id, username,
// name, language, premium flag — everything Telegram gives the bot) is
// fetched automatically and saved here via /start. This service is the
// backend side of BACKEND_CONTRACT.md in the bot zip. It is pure logic
// over an injected store so it can be unit-tested without MongoDB or
// Firebase; telegram.deps.ts wires the real implementation.
//
// Rules that must not change casually:
// - Never auto-merge a Telegram identity into a Google/website account.
//   Linking happens only through the one-time token deep link while
//   logged in on the website.
// - Lookup returns an email only when it is verified (website/Google
//   account, or a legacy bot-verified address from before email
//   collection was removed).
import { createHash } from "node:crypto";

export class TelegramError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface TelegramIdentity {
  telegramId: string;
  telegramUsername?: string | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  languageCode?: string | undefined;
  isPremium?: boolean | undefined;
}

export interface UserRec {
  id: string;
  firebaseUid?: string | undefined;
  email: string;
  name: string;
  phone?: string | undefined;
  telegramId?: string | undefined;
  participantCode?: string | undefined;
  emailVerifiedAt?: Date | undefined;
  linkTokenHash?: string | undefined;
  linkTokenExpiresAt?: Date | undefined;
}

export interface AccountRec {
  id: string;
  telegramId: string;
  telegramUsername?: string | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  languageCode?: string | undefined;
  isPremium?: boolean | undefined;
  /** Last time the user started the bot (identity fetched + saved). */
  lastSeenAt?: Date | undefined;
  /** Legacy: verified before email collection was removed. Never set now. */
  email?: string | undefined;
  emailVerifiedAt?: Date | undefined;
  linkedUserId?: string | undefined;
  /** Phone shared via Telegram contact button; site OTP login key. */
  phone?: string | undefined;
  callPhone?: string | undefined;
  /** Calling/login number updates spent after registration (max 1). */
  callPhoneUpdates?: number | undefined;
  /** Temporary name from bot registration. */
  regName?: string | undefined;
  /** Signup category from bot registration. */
  regCategory?: "participant" | "crdr" | "club" | undefined;
  /** Reg ID = participant code (ASF26-00001); assigned once, stable. */
  regId?: string | undefined;
  /** Registration cancellations spent (max 1 per Telegram account). */
  cancelCount?: number | undefined;
  /** Set while cancelled; the Reg ID stays reserved to this account. */
  cancelledAt?: Date | undefined;
  loginOtpHash?: string | undefined;
  loginOtpExpiresAt?: Date | undefined;
  loginOtpAttempts?: number | undefined;
  loginOtpSentAt?: Date | undefined;
  loginOtpWindowStart?: Date | undefined;
  loginOtpWindowCount?: number | undefined;
}

/** Patch values: `null` unsets the field. */
export type Patch = Record<string, string | number | boolean | Date | null>;

export interface TelegramStore {
  findUserByFirebaseUid(uid: string): Promise<UserRec | null>;
  findUserByTelegramId(telegramId: string): Promise<UserRec | null>;
  findUserByLinkTokenHash(hash: string): Promise<UserRec | null>;
  updateUser(id: string, patch: Patch): Promise<void>;
  /**
   * Atomically consume the link token and attach the Telegram identity.
   * Succeeds only if the token hash still matches and the account has no
   * different telegramId yet. Returns false when the token was already
   * used / replaced / raced.
   */
  claimLinkToken(
    userId: string,
    tokenHash: string,
    identity: TelegramIdentity,
    linkedAt: Date,
  ): Promise<boolean>;

  findUserById(id: string): Promise<UserRec | null>;
  findUserByPhone(phone: string): Promise<UserRec | null>;
  findLatestOrderByEmail(
    email: string,
  ): Promise<{ orderCode: string; kind: string; amount: number; state: string } | null>;
  findAccountByTelegramId(telegramId: string): Promise<AccountRec | null>;
  findAccountByPhone(phone: string): Promise<AccountRec | null>;
  createAccount(identity: TelegramIdentity): Promise<AccountRec>;
  updateAccount(id: string, patch: Patch): Promise<void>;
  /** Upsert the Telegram account for this identity and point it at the website user. */
  linkAccountToUser(identity: TelegramIdentity, userId: string): Promise<AccountRec>;
  /** Next participant code (ASF26-00001) from the shared counter. */
  nextParticipantCode(): Promise<string>;
  /**
   * Atomically set regId only if the account has none yet.
   * Returns false when a Reg ID was already assigned (race/repeat).
   */
  claimRegId(accountId: string, regId: string): Promise<boolean>;
  /**
   * Atomically spend the ONE calling/login number update: set
   * callPhone + callPhoneUpdates=1 only if still unused.
   * Returns false when already spent (race/repeat).
   */
  claimCallPhoneUpdate?(
    accountId: string,
    callPhone: string,
  ): Promise<boolean>;
  /**
   * Atomically spend the ONE registration cancellation: set
   * cancelCount=1 + cancelledAt only if still unused and active.
   * Returns false when already spent/cancelled (race/repeat).
   */
  claimCancel?(accountId: string, cancelledAt: Date): Promise<boolean>;
}

export interface TelegramDeps {
  store: TelegramStore;
  now(): number;
  randomToken(): string;
  randomCode(): string;
  botUsername: string;
  /** Send a Telegram message through the bot Worker /internal/notify. */
  sendBotMessage(telegramId: string, text: string): Promise<void>;
  /** Mint a Firebase custom token for the verified Telegram login. */
  mintCustomToken(
    uid: string,
    claims: Record<string, unknown>,
  ): Promise<string>;
}

export const LINK_TOKEN_TTL_MS = 15 * 60_000;
export const LOGIN_OTP_TTL_MS = 10 * 60_000;
// Resend is offered on the verify page after 3 minutes; a new code
// replaces (invalidates) the old one. Hourly cap still applies.
export const LOGIN_OTP_COOLDOWN_MS = 3 * 60_000;
export const LOGIN_OTP_MAX_ATTEMPTS = 5;
export const LOGIN_OTP_MAX_PER_HOUR = 5;

/**
 * Normalize a phone number to +<country><number> form. Bangladesh
 * numbers typed as 01XXXXXXXXX become +8801XXXXXXXXX; numbers already
 * carrying a country code (with or without +) are kept. Returns null
 * for anything that is not a plausible phone number.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim().replace(/[\s\-()]/g, "");
  if (/^01[3-9]\d{8}$/.test(trimmed)) return `+88${trimmed}`;
  if (/^\+8801[3-9]\d{8}$/.test(trimmed)) return trimmed;
  if (/^8801[3-9]\d{8}$/.test(trimmed)) return `+${trimmed}`;
  if (/^\+[1-9]\d{7,14}$/.test(trimmed)) return trimmed;
  return null;
}

const hashLoginOtp = (telegramId: string, code: string) =>
  sha256Hex(`${telegramId}:login:${code}`);

const sha256Hex = (s: string) => createHash("sha256").update(s).digest("hex");
export const hashLinkToken = (token: string) => sha256Hex(token);
const identityPatch = (identity: TelegramIdentity): Patch => ({
  ...(identity.telegramUsername ? { telegramUsername: identity.telegramUsername } : {}),
  ...(identity.firstName ? { firstName: identity.firstName } : {}),
  ...(identity.lastName ? { lastName: identity.lastName } : {}),
  ...(identity.languageCode ? { languageCode: identity.languageCode } : {}),
  ...(identity.isPremium !== undefined ? { isPremium: identity.isPremium } : {}),
});

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === 11000;

/** POST /api/users/me/telegram/link-token (signed-in website user). */
export async function mintLinkToken(
  deps: TelegramDeps,
  firebaseUid: string,
): Promise<{ linkUrl: string; expiresAt: string }> {
  const user = await deps.store.findUserByFirebaseUid(firebaseUid);
  if (!user) {
    throw new TelegramError(
      "profile_not_found",
      404,
      "Complete your fest profile first, then link Telegram.",
    );
  }
  if (user.telegramId) {
    throw new TelegramError(
      "already_linked",
      409,
      "Telegram is already linked to this account.",
    );
  }
  const token = deps.randomToken();
  const expiresAt = new Date(deps.now() + LINK_TOKEN_TTL_MS);
  // Minting again replaces (invalidates) any previous unused token.
  await deps.store.updateUser(user.id, {
    telegramLinkTokenHash: hashLinkToken(token),
    telegramLinkTokenExpiresAt: expiresAt,
  });
  return {
    linkUrl: `https://t.me/${deps.botUsername}?start=link_${token}`,
    expiresAt: expiresAt.toISOString(),
  };
}

/** POST /api/internal/telegram/link (signed, from the bot deep link). */
export async function linkTelegram(
  deps: TelegramDeps,
  input: { linkToken: string } & TelegramIdentity,
): Promise<{ linked: true }> {
  const tokenHash = hashLinkToken(input.linkToken);
  const user = await deps.store.findUserByLinkTokenHash(tokenHash);
  if (!user) {
    throw new TelegramError("invalid_token", 400, "That linking link is invalid.");
  }
  if (!user.linkTokenExpiresAt || user.linkTokenExpiresAt.getTime() <= deps.now()) {
    await deps.store.updateUser(user.id, {
      telegramLinkTokenHash: null,
      telegramLinkTokenExpiresAt: null,
    });
    throw new TelegramError("expired_token", 400, "That linking link has expired.");
  }
  const other = await deps.store.findUserByTelegramId(input.telegramId);
  if ((other && other.id !== user.id) || (user.telegramId && user.telegramId !== input.telegramId)) {
    // Token is left unconsumed so the user can retry after unlinking
    // (unlink endpoint is a later step) before it expires.
    throw new TelegramError(
      "already_linked",
      409,
      "This Telegram account is already linked to a fest account.",
    );
  }
  let claimed: boolean;
  try {
    claimed = await deps.store.claimLinkToken(user.id, tokenHash, input, new Date(deps.now()));
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new TelegramError(
        "already_linked",
        409,
        "This Telegram account is already linked to a fest account.",
      );
    }
    throw error;
  }
  if (!claimed) {
    throw new TelegramError("invalid_token", 400, "That linking link is invalid.");
  }
  const account = await deps.store.linkAccountToUser(input, user.id);
  // One code per person: adopt the bot Reg ID as the participant code
  // if the website profile has none; if it already has one and the bot
  // account has no Reg ID yet, the participant code becomes the Reg ID.
  if (!user.participantCode && account.regId) {
    try {
      await deps.store.updateUser(user.id, { participantCode: account.regId });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  } else if (user.participantCode && !account.regId) {
    try {
      await deps.store.claimRegId(account.id, user.participantCode);
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  if (account.email && account.email === user.email && account.emailVerifiedAt && !user.emailVerifiedAt) {
    await deps.store.updateUser(user.id, { emailVerifiedAt: account.emailVerifiedAt });
  }
  return { linked: true };
}

/** POST /api/internal/telegram/start (signed, from the bot /start). */
export async function startTelegram(
  deps: TelegramDeps,
  input: TelegramIdentity,
): Promise<{ saved: true; linked: boolean; hasPhone: boolean; regId?: string }> {
  // Fetch-on-start: the bot sends everything Telegram gave it the moment
  // the user starts the bot. Save/refresh it immediately; ask nothing.
  const seenAt = new Date(deps.now());
  const user = await deps.store.findUserByTelegramId(input.telegramId);
  if (user) {
    if (input.telegramUsername) {
      await deps.store.updateUser(user.id, {
        telegramUsername: input.telegramUsername,
      });
    }
    const account = await deps.store.linkAccountToUser(input, user.id);
    await deps.store.updateAccount(account.id, { lastSeenAt: seenAt });
    return { saved: true, linked: true, hasPhone: Boolean(!account.cancelledAt && (account.phone || account.callPhone)), ...(account.regId ? { regId: account.regId } : {}) };
  }
  let account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (!account) {
    account = await deps.store.createAccount(input);
  }
  await deps.store.updateAccount(account.id, {
    ...identityPatch(input),
    lastSeenAt: seenAt,
  });
  return {
    saved: true,
    linked: Boolean(account.linkedUserId),
    hasPhone: Boolean(!account.cancelledAt && (account.phone || account.callPhone)),
    ...(account.regId ? { regId: account.regId } : {}),
  };
}

/** POST /api/internal/telegram/lookup (signed, from the bot /account). */
export async function lookup(
  deps: TelegramDeps,
  input: TelegramIdentity,
): Promise<{ linked: boolean; email?: string; emailVerified?: boolean }> {
  const user = await deps.store.findUserByTelegramId(input.telegramId);
  if (user) {
    // Website account email is Google-verified (verifyToken requires it).
    return { linked: true, email: user.email, emailVerified: true };
  }
  const account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (account?.email && account.emailVerifiedAt) {
    // Legacy bot-first account whose email was verified before email
    // collection was removed. Only a verified email is ever returned.
    return { linked: true, email: account.email, emailVerified: true };
  }
  return { linked: false };
}

export const callPhoneUpdateUsedError = (): TelegramError =>
  new TelegramError(
    "call_phone_update_used",
    409,
    "You have already updated your calling/login number once. " +
      "Please contact the organizers for another change.",
  );

/**
 * Spend the ONE post-registration calling/login number update.
 * Caller has checked: registered account, existing callPhone,
 * different new number. Throws call_phone_update_used when spent.
 */
async function spendCallPhoneUpdate(
  deps: TelegramDeps,
  account: AccountRec,
  callPhone: string,
): Promise<void> {
  if ((account.callPhoneUpdates ?? 0) >= 1) throw callPhoneUpdateUsedError();
  // Latest confirmed calling/login number wins if it moves accounts.
  const other = await deps.store.findAccountByPhone(callPhone);
  if (other && other.id !== account.id && other.callPhone === callPhone) {
    await deps.store.updateAccount(other.id, { callPhone: null });
  }
  if (deps.store.claimCallPhoneUpdate) {
    const claimed = await deps.store.claimCallPhoneUpdate(
      account.id,
      callPhone,
    );
    if (!claimed) throw callPhoneUpdateUsedError();
    return;
  }
  await deps.store.updateAccount(account.id, {
    callPhone,
    callPhoneUpdates: 1,
  });
}

/** POST /api/internal/telegram/phone (signed, from the bot contact share). */
export async function saveTelegramPhone(
  deps: TelegramDeps,
  input: TelegramIdentity & { phone: string },
): Promise<{ saved: true }> {
  const phone = normalizePhone(input.phone);
  if (!phone) {
    throw new TelegramError("invalid_phone", 400, "That phone number is not valid.");
  }
  let account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (!account) account = await deps.store.createAccount(input);
  // Registered user sharing a DIFFERENT number: that is a calling/
  // login number change like any other — same one-update rule, and
  // the new number becomes the website login number (callPhone).
  if (account.regId && account.callPhone && phone !== account.callPhone) {
    await spendCallPhoneUpdate(deps, account, phone);
    await deps.store.updateAccount(account.id, {
      ...identityPatch(input),
      phone,
      lastSeenAt: new Date(deps.now()),
    });
    return { saved: true };
  }
  // Contact-share proves this Telegram account owns the number, so the
  // latest verified share wins if the number moved accounts.
  const other = await deps.store.findAccountByPhone(phone);
  if (other && other.telegramId !== input.telegramId) {
    await deps.store.updateAccount(other.id, { phone: null });
  }
  await deps.store.updateAccount(account.id, {
    ...identityPatch(input),
    phone,
    lastSeenAt: new Date(deps.now()),
  });
  return { saved: true };
}

async function accountForPhone(
  deps: TelegramDeps,
  phone: string,
): Promise<AccountRec | null> {
  const account = await deps.store.findAccountByPhone(phone);
  // A cancelled registration frees its calling/login number: OTP
  // login with it no longer works until the user re-registers.
  if (account) return account.cancelledAt ? null : account;
  // Website account whose profile phone matches and Telegram is linked:
  // adopt it so OTP login works for them too.
  const user = await deps.store.findUserByPhone(phone);
  if (user?.telegramId) {
    return deps.store.linkAccountToUser(
      { telegramId: user.telegramId },
      user.id,
    );
  }
  return null;
}

/**
 * POST /api/auth/telegram-otp/request (public, from the site login page).
 * The participant types their phone number; the OTP is sent to their
 * Telegram by the bot. Always answers { sent: true } for unknown
 * numbers so the endpoint cannot be used to probe who registered.
 */
export async function requestLoginOtp(
  deps: TelegramDeps,
  input: { phone: string },
): Promise<{ sent: true }> {
  const phone = normalizePhone(input.phone);
  if (!phone) {
    throw new TelegramError("invalid_phone", 400, "Enter a valid phone number.");
  }
  const account = await accountForPhone(deps, phone);
  if (!account) return { sent: true };
  const now = deps.now();
  if (
    account.loginOtpSentAt &&
    now - account.loginOtpSentAt.getTime() < LOGIN_OTP_COOLDOWN_MS
  ) {
    return { sent: true }; // cooldown: previous code still works
  }
  const windowStart = account.loginOtpWindowStart?.getTime() ?? 0;
  const inWindow = now - windowStart < 60 * 60_000;
  const count = inWindow ? (account.loginOtpWindowCount ?? 0) : 0;
  if (count >= LOGIN_OTP_MAX_PER_HOUR) return { sent: true };
  const code = deps.randomCode();
  await deps.store.updateAccount(account.id, {
    loginOtpHash: hashLoginOtp(account.telegramId, code),
    loginOtpExpiresAt: new Date(now + LOGIN_OTP_TTL_MS),
    loginOtpAttempts: 0,
    loginOtpSentAt: new Date(now),
    loginOtpWindowStart: new Date(inWindow ? windowStart : now),
    loginOtpWindowCount: count + 1,
  });
  try {
    await deps.sendBotMessage(
      account.telegramId,
      `Your Annual Science Fest 2026 login code is: ${code}\n\n` +
        "Enter it on the website to log in. It expires in 10 minutes. " +
        "If you did not ask for this code, ignore this message.",
    );
  } catch {
    throw new TelegramError(
      "telegram_unreachable",
      502,
      "Could not send the code to Telegram. Open the fest bot, press Start, and try again.",
    );
  }
  return { sent: true };
}

/** POST /api/auth/telegram-otp/verify (public, from the site login page). */
export async function verifyLoginOtp(
  deps: TelegramDeps,
  input: { phone: string; code: string },
): Promise<{ customToken: string }> {
  const phone = normalizePhone(input.phone);
  if (!phone || !/^\d{6}$/.test(input.code.trim())) {
    throw new TelegramError("invalid_code", 400, "That code is not valid.");
  }
  const account = await accountForPhone(deps, phone);
  if (!account?.loginOtpHash || !account.loginOtpExpiresAt) {
    throw new TelegramError("invalid_code", 400, "That code is not valid.");
  }
  if (account.loginOtpExpiresAt.getTime() <= deps.now()) {
    throw new TelegramError("expired_code", 400, "That code has expired. Ask for a new one.");
  }
  if ((account.loginOtpAttempts ?? 0) >= LOGIN_OTP_MAX_ATTEMPTS) {
    throw new TelegramError("invalid_code", 400, "That code is not valid. Ask for a new one.");
  }
  if (hashLoginOtp(account.telegramId, input.code.trim()) !== account.loginOtpHash) {
    await deps.store.updateAccount(account.id, {
      loginOtpAttempts: (account.loginOtpAttempts ?? 0) + 1,
    });
    throw new TelegramError("invalid_code", 400, "That code is not valid.");
  }
  await deps.store.updateAccount(account.id, {
    loginOtpHash: null,
    loginOtpExpiresAt: null,
    loginOtpAttempts: 0,
    lastSeenAt: new Date(deps.now()),
  });
  // Linked website account: log into that same Firebase user.
  // Telegram-first: a telegram:<id> user who completes/edits the
  // profile (including email) in the web portal.
  let uid = `telegram:${account.telegramId}`;
  if (account.linkedUserId) {
    const user = await deps.store.findUserById(account.linkedUserId);
    if (user?.firebaseUid) uid = user.firebaseUid;
  }
  const customToken = await deps.mintCustomToken(uid, {
    telegramId: account.telegramId,
    authProvider: "telegram-otp",
  });
  return { customToken };
}

/**
 * POST /api/internal/telegram/call-phone (signed, from the bot).
 * Rules: the number given at registration does not count as an
 * update; after registration it may be updated only ONCE (website
 * logins then use the new number). Same number never consumes it.
 * Before registration this is an initial save only.
 */
export async function saveCallPhone(
  deps: TelegramDeps,
  input: TelegramIdentity & { callPhone: string },
): Promise<{ saved: true; regId?: string; callPhoneUpdates?: number }> {
  const callPhone = normalizePhone(input.callPhone);
  if (!callPhone) {
    throw new TelegramError("invalid_phone", 400, "That phone number is not valid.");
  }
  let account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (!account) account = await deps.store.createAccount(input);
  const registered = Boolean(account.regId);
  if (registered && account.callPhone && callPhone !== account.callPhone) {
    await spendCallPhoneUpdate(deps, account, callPhone);
    await deps.store.updateAccount(account.id, {
      ...identityPatch(input),
      lastSeenAt: new Date(deps.now()),
    });
    return { saved: true, regId: account.regId!, callPhoneUpdates: 1 };
  }
  // Latest confirmed calling/login number wins if it moves accounts.
  const other = await deps.store.findAccountByPhone(callPhone);
  if (other && other.id !== account.id && other.callPhone === callPhone) {
    await deps.store.updateAccount(other.id, { callPhone: null });
  }
  await deps.store.updateAccount(account.id, {
    ...identityPatch(input),
    callPhone,
    lastSeenAt: new Date(deps.now()),
  });
  return {
    saved: true,
    ...(account.regId
      ? { regId: account.regId, callPhoneUpdates: account.callPhoneUpdates ?? 0 }
      : {}),
  };
}

/** POST /api/internal/telegram/payment-status (signed, from the bot /pay). */
export async function paymentStatus(
  deps: TelegramDeps,
  input: TelegramIdentity,
): Promise<{
  linked: boolean;
  order?: { orderCode: string; kind: string; amount: number; state: string };
}> {
  const user = await deps.store.findUserByTelegramId(input.telegramId);
  if (!user) {
    const account = await deps.store.findAccountByTelegramId(input.telegramId);
    if (account?.linkedUserId) {
      const linked = await deps.store.findUserById(account.linkedUserId);
      if (linked) {
        const order = await deps.store.findLatestOrderByEmail(linked.email);
        return { linked: true, ...(order ? { order } : {}) };
      }
    }
    return { linked: false };
  }
  const order = await deps.store.findLatestOrderByEmail(user.email);
  return { linked: true, ...(order ? { order } : {}) };
}

/** Reg ID format = participant code: ASF26-00001 (5-digit sequence). */
export const formatRegId = (seq: number): string =>
  `ASF26-${String(seq).padStart(5, "0")}`;

/**
 * POST /api/internal/telegram/register (signed, from the bot).
 * Bot registration collects category (asked after the human check)
 * + temporary name + confirmed calling/login phone number. The
 * Reg ID is issued HERE, by the site
 * backend — never by the bot. While a registration is active an
 * identical repeat (bot sync) returns the SAME Reg ID unchanged; a
 * repeat with a different name, category or phone is rejected
 * (already_registered) and nothing is overwritten. Registration
 * may be cancelled ONCE per Telegram account (cancelTelegram);
 * re-registering afterwards returns the SAME reserved Reg ID, and
 * the one calling/login number update is not reset. A different
 * number on re-registration spends that update (blocked if used).
 */
export type RegistrationCategory = "participant" | "crdr" | "club";

export async function registerTelegram(
  deps: TelegramDeps,
  input: TelegramIdentity & {
    name: string;
    phone: string;
    category?: RegistrationCategory;
    /** One-update count spent in the bot while backend was down. */
    phoneUpdates?: number;
    /** One-cancel count spent in the bot while backend was down. */
    cancels?: number;
  },
): Promise<{
  regId: string;
  name: string;
  phone: string;
  category?: RegistrationCategory;
}> {
  if (
    input.category !== undefined &&
    !["participant", "crdr", "club"].includes(input.category)
  ) {
    throw new TelegramError("invalid_category", 400, "That category is not valid.");
  }
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) {
    throw new TelegramError("invalid_name", 400, "That name is not valid.");
  }
  const phone = normalizePhone(input.phone);
  if (!phone) {
    throw new TelegramError("invalid_phone", 400, "That phone number is not valid.");
  }
  let account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (!account) account = await deps.store.createAccount(input);
  if (account.regId) {
    // Cancel spent in the bot while the backend was unreachable:
    // reconcile it here so this register is a re-registration.
    const offlineCancel =
      !account.cancelledAt &&
      (account.cancelCount ?? 0) < 1 &&
      Math.min(1, Math.max(0, input.cancels ?? 0)) >= 1;
    if (account.cancelledAt || offlineCancel) {
      // Re-registration after the one cancellation: same reserved
      // Reg ID, details may change, cancel cannot be used again,
      // and the calling/login number update count is NOT reset.
      let callPhoneUpdates = Math.max(
        account.callPhoneUpdates ?? 0,
        Math.min(1, Math.max(0, input.phoneUpdates ?? 0)),
      );
      if (account.callPhone && phone !== account.callPhone) {
        if (callPhoneUpdates >= 1) throw callPhoneUpdateUsedError();
        callPhoneUpdates = 1;
      }
      const other = await deps.store.findAccountByPhone(phone);
      if (other && other.id !== account.id && other.callPhone === phone) {
        await deps.store.updateAccount(other.id, { callPhone: null });
      }
      await deps.store.updateAccount(account.id, {
        ...identityPatch(input),
        regName: name,
        ...(input.category ? { regCategory: input.category } : {}),
        callPhone: phone,
        callPhoneUpdates,
        cancelCount: 1,
        cancelledAt: null,
        loginOtpHash: null,
        loginOtpExpiresAt: null,
        lastSeenAt: new Date(deps.now()),
      });
      const category = input.category ?? account.regCategory;
      return {
        regId: account.regId,
        name,
        phone,
        ...(category ? { category } : {}),
      };
    }
    // Already registered: identical sync is fine, anything else is
    // a second registration — refused, nothing overwritten.
    const same =
      account.regName === name &&
      account.callPhone === phone &&
      (input.category === undefined ||
        account.regCategory === undefined ||
        account.regCategory === input.category);
    if (!same) {
      throw new TelegramError(
        "already_registered",
        409,
        "You are already registered. Registration can be made only " +
          "once at a time; it may be cancelled once from the bot.",
      );
    }
    const category = account.regCategory ?? input.category;
    return {
      regId: account.regId,
      name: account.regName ?? name,
      phone: account.callPhone ?? phone,
      ...(category ? { category } : {}),
    };
  }
  // Latest confirmed calling/login number wins if it moves accounts.
  const other = await deps.store.findAccountByPhone(phone);
  if (other && other.id !== account.id && other.callPhone === phone) {
    await deps.store.updateAccount(other.id, { callPhone: null });
  }
  await deps.store.updateAccount(account.id, {
    ...identityPatch(input),
    regName: name,
    ...(input.category ? { regCategory: input.category } : {}),
    callPhone: phone,
    // Reconcile an update spent in the bot while backend was down.
    callPhoneUpdates: Math.max(
      account.callPhoneUpdates ?? 0,
      Math.min(1, Math.max(0, input.phoneUpdates ?? 0)),
    ),
    // Reconcile a cancel spent in the bot before first sync.
    cancelCount: Math.max(
      account.cancelCount ?? 0,
      Math.min(1, Math.max(0, input.cancels ?? 0)),
    ),
    lastSeenAt: new Date(deps.now()),
  });
  const category = input.category ?? account.regCategory;
  // The account row is stored above; only now assign the code. A linked
  // website profile's participant code IS the Reg ID (no second code);
  // otherwise take the next value of the shared participant counter.
  const linkedUser =
    (account.linkedUserId
      ? await deps.store.findUserById(account.linkedUserId)
      : null) ?? (await deps.store.findUserByTelegramId(input.telegramId));
  if (linkedUser?.participantCode) {
    try {
      if (await deps.store.claimRegId(account.id, linkedUser.participantCode)) {
        return { regId: linkedUser.participantCode, name, phone, ...(category ? { category } : {}) };
      }
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
    const again = await deps.store.findAccountByTelegramId(input.telegramId);
    if (again?.regId) return { regId: again.regId, name, phone, ...(category ? { category } : {}) };
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const regId = await deps.store.nextParticipantCode();
    try {
      if (await deps.store.claimRegId(account.id, regId)) {
        return { regId, name, phone, ...(category ? { category } : {}) };
      }
    } catch (error) {
      // Sequence value already taken by another account: take the next.
      if (!isDuplicateKey(error)) throw error;
      continue;
    }
    // Lost the race: another request assigned this account its Reg ID.
    const again = await deps.store.findAccountByTelegramId(input.telegramId);
    if (again?.regId) return { regId: again.regId, name, phone, ...(category ? { category } : {}) };
  }
  throw new TelegramError(
    "reg_id_unavailable",
    503,
    "Could not issue a Reg ID right now. Try again shortly.",
  );
}

export const cancelUsedError = (): TelegramError =>
  new TelegramError(
    "cancel_used",
    409,
    "You have already cancelled your registration once, so it " +
      "cannot be cancelled again. Please contact the organizers.",
  );

/**
 * POST /api/internal/telegram/cancel (signed, from the bot).
 * Registration may be cancelled exactly ONCE per Telegram account.
 * Cancelling frees the calling/login number (OTP login stops until
 * re-registration); the Reg ID stays reserved to this account and
 * re-registering returns it. The one number update is not reset.
 */
export async function cancelTelegram(
  deps: TelegramDeps,
  input: TelegramIdentity,
): Promise<{ cancelled: true; cancelCount: 1 }> {
  const account = await deps.store.findAccountByTelegramId(input.telegramId);
  if (!account?.regId) {
    throw new TelegramError(
      "not_registered",
      409,
      "You have no registration to cancel.",
    );
  }
  if (account.cancelledAt || (account.cancelCount ?? 0) >= 1) {
    throw cancelUsedError();
  }
  const cancelledAt = new Date(deps.now());
  if (deps.store.claimCancel) {
    const claimed = await deps.store.claimCancel(account.id, cancelledAt);
    if (!claimed) throw cancelUsedError();
  } else {
    await deps.store.updateAccount(account.id, {
      cancelCount: 1,
      cancelledAt,
    });
  }
  // Any pending login code dies with the registration.
  await deps.store.updateAccount(account.id, {
    ...identityPatch(input),
    loginOtpHash: null,
    loginOtpExpiresAt: null,
    loginOtpAttempts: 0,
    lastSeenAt: cancelledAt,
  });
  return { cancelled: true, cancelCount: 1 };
}
