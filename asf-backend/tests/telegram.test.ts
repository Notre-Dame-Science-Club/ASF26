// Offline mock tests for the Telegram bot backend (no MongoDB or
// Firebase): signature checks + service logic over an in-memory store.
// Run: npm run test:telegram
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  signInternalRequest,
  verifyInternalSignature,
} from "../src/modules/telegram/signature.js";
import {
  TelegramError,
  cancelTelegram,
  linkTelegram,
  lookup,
  mintLinkToken,
  normalizePhone,
  paymentStatus,
  registerTelegram,
  requestLoginOtp,
  saveCallPhone,
  saveTelegramPhone,
  startTelegram,
  verifyLoginOtp,
  type AccountRec,
  type Patch,
  type TelegramDeps,
  type TelegramStore,
  type UserRec,
} from "../src/modules/telegram/telegram.service.js";

// ---------- in-memory fakes ----------

class FakeStore implements TelegramStore {
  orders: { email: string; orderCode: string; kind: string; amount: number; state: string }[] = [];
  users: (UserRec & { firebaseUid: string })[] = [];
  accounts: AccountRec[] = [];
  private seq = 0;

  addUser(partial: Partial<UserRec> & { email: string }): UserRec & { firebaseUid: string } {
    const user = {
      id: `u${++this.seq}`,
      firebaseUid: `fb${this.seq}`,
      name: "Test User",
      ...partial,
    };
    this.users.push(user);
    return user;
  }
  private apply(rec: Record<string, unknown>, patch: Patch) {
    for (const [k, v] of Object.entries(patch)) {
      // map service patch names onto record fields
      const key =
        k === "telegramLinkTokenHash" ? "linkTokenHash"
        : k === "telegramLinkTokenExpiresAt" ? "linkTokenExpiresAt"
        : k;
      if (v === null) delete rec[key];
      else rec[key] = v;
    }
  }
  async findUserByFirebaseUid(uid: string) {
    return this.users.find((u) => u.firebaseUid === uid) ?? null;
  }
  async findUserByTelegramId(id: string) {
    return this.users.find((u) => u.telegramId === id) ?? null;
  }
  async findUserByLinkTokenHash(hash: string) {
    return this.users.find((u) => u.linkTokenHash === hash) ?? null;
  }
  async updateUser(id: string, patch: Patch) {
    const user = this.users.find((u) => u.id === id)!;
    // unique telegramId / link token hash, like the Mongo indexes
    for (const field of ["telegramId", "telegramLinkTokenHash"] as const) {
      const value = patch[field];
      if (typeof value === "string") {
        const clash = this.users.find(
          (u) => u.id !== id && (field === "telegramId" ? u.telegramId : u.linkTokenHash) === value,
        );
        if (clash) throw Object.assign(new Error("dup"), { code: 11000 });
      }
    }
    this.apply(user as unknown as Record<string, unknown>, patch);
  }
  async claimLinkToken(userId: string, tokenHash: string, identity: { telegramId: string; telegramUsername?: string }) {
    const user = this.users.find((u) => u.id === userId);
    if (!user || user.linkTokenHash !== tokenHash) return false;
    if (user.telegramId && user.telegramId !== identity.telegramId) return false;
    if (this.users.some((u) => u.id !== userId && u.telegramId === identity.telegramId)) {
      throw Object.assign(new Error("dup"), { code: 11000 });
    }
    user.telegramId = identity.telegramId;
    delete user.linkTokenHash;
    delete user.linkTokenExpiresAt;
    return true;
  }
  async findUserById(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findUserByPhone(phone: string) {
    const local = phone.startsWith("+880") ? `0${phone.slice(4)}` : phone;
    return (
      this.users.find(
        (u) => u.telegramId && (u.phone === phone || u.phone === local),
      ) ?? null
    );
  }
  async findLatestOrderByEmail(email: string) {
    const found = this.orders.find((o) => o.email === email);
    return found
      ? {
          orderCode: found.orderCode,
          kind: found.kind,
          amount: found.amount,
          state: found.state,
        }
      : null;
  }
  async findAccountByPhone(phone: string) {
    return (
      this.accounts.find((a) => a.phone === phone || a.callPhone === phone) ??
      null
    );
  }
  private regSeq = 0;
  async nextParticipantCode() {
    return `ASF26-${String(++this.regSeq).padStart(5, "0")}`;
  }
  async claimRegId(accountId: string, regId: string) {
    const account = this.accounts.find((a) => a.id === accountId);
    if (!account || account.regId) return false;
    if (this.accounts.some((a) => a.id !== accountId && a.regId === regId)) {
      throw Object.assign(new Error("dup"), { code: 11000 });
    }
    account.regId = regId;
    return true;
  }
  async findAccountByTelegramId(id: string) {
    return this.accounts.find((a) => a.telegramId === id) ?? null;
  }
  async createAccount(identity: { telegramId: string; telegramUsername?: string; firstName?: string; lastName?: string; languageCode?: string; isPremium?: boolean }) {
    const account: AccountRec = {
      id: `a${++this.seq}`,
      ...identity,
    };
    this.accounts.push(account);
    return account;
  }
  async updateAccount(id: string, patch: Patch) {
    const account = this.accounts.find((a) => a.id === id)!;
    if (typeof patch.email === "string") {
      const clash = this.accounts.find((a) => a.id !== id && a.email === patch.email);
      if (clash) throw Object.assign(new Error("dup"), { code: 11000 });
    }
    this.apply(account as unknown as Record<string, unknown>, patch);
  }
  async linkAccountToUser(identity: { telegramId: string; telegramUsername?: string; firstName?: string; lastName?: string; languageCode?: string; isPremium?: boolean }, userId: string) {
    let account = await this.findAccountByTelegramId(identity.telegramId);
    if (!account) account = await this.createAccount(identity);
    Object.assign(account, identity);
    account.linkedUserId = userId;
    return account;
  }
}

function makeDeps() {
  const store = new FakeStore();
  const sent: { telegramId: string; text: string }[] = [];
  let now = Date.parse("2026-12-24T08:00:00Z");
  let tokenSeq = 0;
  const deps: TelegramDeps = {
    store,
    now: () => now,
    randomToken: () => `token-${++tokenSeq}-abcdefghijklmnopqrstuv`,
    randomCode: () => "123456",
    botUsername: "annualfestbot",
    sendBotMessage: async (telegramId, text) => {
      sent.push({ telegramId, text });
    },
    mintCustomToken: async (uid) => `custom:${uid}`,
  };
  return { deps, store, sent, advance: (ms: number) => (now += ms) };
}

const rejectsWith = async (promise: Promise<unknown>, code: string) => {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof TelegramError, `expected TelegramError, got ${String(error)}`);
    assert.equal(error.code, code);
    return true;
  });
};

// ---------- signature ----------

const SECRET = "test-secret-not-real";
const BODY = JSON.stringify({ telegramId: "42", firstName: "A" });
const sign = (over: Partial<Parameters<typeof verifyInternalSignature>[0]> = {}) => {
  const timestamp = 1_800_000_000;
  const nonce = "nonce-1";
  return verifyInternalSignature({
    secret: SECRET,
    method: "POST",
    path: "/api/internal/telegram/start",
    rawBody: Buffer.from(BODY),
    timestampHeader: String(timestamp),
    nonceHeader: nonce,
    signatureHeader: signInternalRequest(
      SECRET, "POST", "/api/internal/telegram/start", BODY, timestamp, nonce,
    ),
    nowSeconds: timestamp,
    ...over,
  });
};

test("signature: valid request passes", () => {
  assert.deepEqual(sign(), { ok: true, nonce: "nonce-1" });
});

test("signature: tampered body rejected", () => {
  const outcome = sign({ rawBody: Buffer.from(JSON.stringify({ telegramId: "43" })) });
  assert.deepEqual(outcome, { ok: false, code: "bad_signature" });
});

test("signature: wrong secret rejected", () => {
  assert.deepEqual(sign({ secret: "other" }), { ok: false, code: "bad_signature" });
});

test("signature: stale timestamp rejected (>5 min skew)", () => {
  assert.deepEqual(sign({ nowSeconds: 1_800_000_000 + 301 }), {
    ok: false,
    code: "stale_timestamp",
  });
});

test("signature: missing headers rejected", () => {
  assert.deepEqual(sign({ nonceHeader: undefined }), {
    ok: false,
    code: "bad_signature_headers",
  });
});

test("signature: unconfigured secret fails closed", () => {
  assert.deepEqual(sign({ secret: undefined }), { ok: false, code: "not_configured" });
});

// ---------- mint + link ----------

test("mint: no profile -> profile_not_found", async () => {
  const { deps } = makeDeps();
  await rejectsWith(mintLinkToken(deps, "nobody"), "profile_not_found");
});

test("mint + link: happy path, deep link shape, single-use", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({ email: "user@example.com" });
  const { linkUrl } = await mintLinkToken(deps, user.firebaseUid);
  const token = linkUrl.split("link_")[1]!;
  assert.match(linkUrl, /^https:\/\/t\.me\/annualfestbot\?start=link_[A-Za-z0-9_-]{16,128}$/);
  assert.deepEqual(await linkTelegram(deps, { linkToken: token, telegramId: "42" }), {
    linked: true,
  });
  assert.equal(user.telegramId, "42");
  // reused token is dead
  await rejectsWith(linkTelegram(deps, { linkToken: token, telegramId: "43" }), "invalid_token");
});

test("link: unknown token -> invalid_token", async () => {
  const { deps } = makeDeps();
  await rejectsWith(
    linkTelegram(deps, { linkToken: "nope-nope-nope-nope", telegramId: "42" }),
    "invalid_token",
  );
});

test("link: expired token -> expired_token", async () => {
  const { deps, store, advance } = makeDeps();
  const user = store.addUser({ email: "user@example.com" });
  const { linkUrl } = await mintLinkToken(deps, user.firebaseUid);
  advance(16 * 60_000);
  await rejectsWith(
    linkTelegram(deps, { linkToken: linkUrl.split("link_")[1]!, telegramId: "42" }),
    "expired_token",
  );
});

test("link: telegram already on another account -> already_linked", async () => {
  const { deps, store } = makeDeps();
  store.addUser({ email: "first@example.com", telegramId: "42" });
  const second = store.addUser({ email: "second@example.com" });
  const { linkUrl } = await mintLinkToken(deps, second.firebaseUid);
  await rejectsWith(
    linkTelegram(deps, { linkToken: linkUrl.split("link_")[1]!, telegramId: "42" }),
    "already_linked",
  );
});

test("mint: already linked account -> already_linked", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({ email: "user@example.com", telegramId: "42" });
  await rejectsWith(mintLinkToken(deps, user.firebaseUid), "already_linked");
});

// ---------- start: fetch his data on bot start ----------

test("start: first start saves Telegram data automatically, no email asked", async () => {
  const { deps, store } = makeDeps();
  assert.deepEqual(
    await startTelegram(deps, {
      telegramId: "42",
      telegramUsername: "someone",
      firstName: "Some",
      lastName: "One",
      languageCode: "en",
      isPremium: true,
    }),
    { saved: true, linked: false, hasPhone: false },
  );
  assert.equal(store.accounts.length, 1);
  const account = store.accounts[0]!;
  assert.equal(account.telegramUsername, "someone");
  assert.equal(account.firstName, "Some");
  assert.equal(account.lastName, "One");
  assert.equal(account.languageCode, "en");
  assert.equal(account.isPremium, true);
  assert.ok(account.lastSeenAt);
  assert.equal(account.email, undefined);
});

test("start: repeat start refreshes data, never duplicates the account", async () => {
  const { deps, store, advance } = makeDeps();
  await startTelegram(deps, { telegramId: "42", firstName: "Old" });
  const firstSeen = store.accounts[0]!.lastSeenAt!;
  advance(60_000);
  assert.deepEqual(
    await startTelegram(deps, {
      telegramId: "42",
      telegramUsername: "newname",
      firstName: "New",
    }),
    { saved: true, linked: false, hasPhone: false },
  );
  assert.equal(store.accounts.length, 1);
  assert.equal(store.accounts[0]!.firstName, "New");
  assert.equal(store.accounts[0]!.telegramUsername, "newname");
  assert.ok(store.accounts[0]!.lastSeenAt! > firstSeen);
});

test("start: linked website user -> linked true, identity refreshed", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({ email: "web@example.com", telegramId: "42" });
  assert.deepEqual(
    await startTelegram(deps, {
      telegramId: "42",
      telegramUsername: "someone",
      firstName: "Some",
    }),
    { saved: true, linked: true, hasPhone: false },
  );
  assert.equal(user.telegramUsername, "someone");
  assert.equal(store.accounts.length, 1);
  assert.equal(store.accounts[0]!.linkedUserId, user.id);
  assert.equal(store.accounts[0]!.firstName, "Some");
});

// ---------- lookup ----------

test("lookup: unknown telegram -> not linked, no email", async () => {
  const { deps } = makeDeps();
  assert.deepEqual(await lookup(deps, { telegramId: "42" }), { linked: false });
});

test("lookup: started bot but not linked -> not linked, no email", async () => {
  const { deps } = makeDeps();
  await startTelegram(deps, { telegramId: "42", firstName: "Some" });
  assert.deepEqual(await lookup(deps, { telegramId: "42" }), { linked: false });
});

test("lookup: legacy verified bot account and linked website account", async () => {
  const { deps, store } = makeDeps();
  store.accounts.push({
    id: "legacy1",
    telegramId: "42",
    email: "bot@example.com",
    emailVerifiedAt: new Date(),
  });
  assert.deepEqual(await lookup(deps, { telegramId: "42" }), {
    linked: true,
    email: "bot@example.com",
    emailVerified: true,
  });
  store.addUser({ email: "web@example.com", telegramId: "7" });
  assert.deepEqual(await lookup(deps, { telegramId: "7" }), {
    linked: true,
    email: "web@example.com",
    emailVerified: true,
  });
});

// ---------- phone OTP login (OTP sent in Telegram) ----------

test("normalizePhone: BD local and international forms", () => {
  assert.equal(normalizePhone("01712345678"), "+8801712345678");
  assert.equal(normalizePhone("+880 1712-345678"), "+8801712345678");
  assert.equal(normalizePhone("8801712345678"), "+8801712345678");
  assert.equal(normalizePhone("12345"), null);
  assert.equal(normalizePhone("not a phone"), null);
});

test("otp: share phone, request by phone, code arrives in Telegram, verify logs in", async () => {
  const { deps, store, sent } = makeDeps();
  await startTelegram(deps, { telegramId: "42", firstName: "Some" });
  assert.deepEqual(
    await saveTelegramPhone(deps, { telegramId: "42", phone: "01712345678" }),
    { saved: true },
  );
  assert.equal(store.accounts[0]!.phone, "+8801712345678");
  assert.deepEqual(await requestLoginOtp(deps, { phone: "01712345678" }), {
    sent: true,
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.telegramId, "42");
  assert.match(sent[0]!.text, /123456/);
  await rejectsWith(
    verifyLoginOtp(deps, { phone: "01712345678", code: "000000" }),
    "invalid_code",
  );
  assert.deepEqual(
    await verifyLoginOtp(deps, { phone: "+8801712345678", code: "123456" }),
    { customToken: "custom:telegram:42" },
  );
  // code is single-use
  await rejectsWith(
    verifyLoginOtp(deps, { phone: "01712345678", code: "123456" }),
    "invalid_code",
  );
});

test("otp: unknown phone gets generic sent, nothing delivered", async () => {
  const { deps, sent } = makeDeps();
  assert.deepEqual(await requestLoginOtp(deps, { phone: "01712345678" }), {
    sent: true,
  });
  assert.equal(sent.length, 0);
});

test("otp: cooldown and expiry", async () => {
  const { deps, sent, advance } = makeDeps();
  const codes = ["111111", "222222", "333333"];
  deps.randomCode = () => codes.shift()!;
  await saveTelegramPhone(deps, { telegramId: "42", phone: "01712345678" });
  await requestLoginOtp(deps, { phone: "01712345678" });
  advance(2 * 60_000);
  await requestLoginOtp(deps, { phone: "01712345678" });
  assert.equal(sent.length, 1); // 3-minute resend cooldown, no second code yet
  advance(60_000); // exactly 3:00 after the first code
  await requestLoginOtp(deps, { phone: "01712345678" });
  assert.equal(sent.length, 2); // resend allowed, new code sent
  // The new code invalidates the old one.
  await rejectsWith(
    verifyLoginOtp(deps, { phone: "01712345678", code: "111111" }),
    "invalid_code",
  );
  advance(11 * 60_000);
  await rejectsWith(
    verifyLoginOtp(deps, { phone: "01712345678", code: "222222" }),
    "expired_code",
  );
});

test("otp: linked website user logs into the same Firebase user", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({
    email: "web@example.com",
    telegramId: "42",
    phone: "01712345678",
  });
  await requestLoginOtp(deps, { phone: "01712345678" });
  assert.deepEqual(
    await verifyLoginOtp(deps, { phone: "01712345678", code: "123456" }),
    { customToken: `custom:${user.firebaseUid}` },
  );
});

test("call phone: stored separately from the Telegram login number", async () => {
  const { deps, store } = makeDeps();
  await saveTelegramPhone(deps, { telegramId: "42", phone: "01712345678" });
  assert.deepEqual(
    await saveCallPhone(deps, { telegramId: "42", callPhone: "01812345678" }),
    { saved: true },
  );
  assert.equal(store.accounts[0]!.phone, "+8801712345678");
  assert.equal(store.accounts[0]!.callPhone, "+8801812345678");
  await rejectsWith(
    saveCallPhone(deps, { telegramId: "42", callPhone: "123" }),
    "invalid_phone",
  );
});

test("payment status: linked user order, unlinked generic", async () => {
  const { deps, store } = makeDeps();
  assert.deepEqual(await paymentStatus(deps, { telegramId: "99" }), {
    linked: false,
  });
  store.addUser({ email: "pay@example.com", telegramId: "42" });
  store.orders.push({
    email: "pay@example.com",
    orderCode: "ASF-PAY-000001",
    kind: "full_pass",
    amount: 500,
    state: "paid",
  });
  assert.deepEqual(await paymentStatus(deps, { telegramId: "42" }), {
    linked: true,
    order: {
      orderCode: "ASF-PAY-000001",
      kind: "full_pass",
      amount: 500,
      state: "paid",
    },
  });
});

// ---------- register: backend-issued Reg ID ----------

test("register: backend issues ASF26-00001, saves name + calling/login phone", async () => {
  const { deps, store } = makeDeps();
  const result = await registerTelegram(deps, {
    telegramId: "42",
    firstName: "Some",
    name: "Temp Name",
    phone: "01712345678",
  });
  assert.deepEqual(result, {
    regId: "ASF26-00001",
    name: "Temp Name",
    phone: "+8801712345678",
  });
  assert.equal(store.accounts[0]!.regId, "ASF26-00001");
  assert.equal(store.accounts[0]!.regName, "Temp Name");
  assert.equal(store.accounts[0]!.callPhone, "+8801712345678");
});

test("register: once only — identical sync SAME Reg ID, differing repeat rejected", async () => {
  const { deps, store } = makeDeps();
  const first = await registerTelegram(deps, {
    telegramId: "42",
    name: "First Name",
    phone: "01712345678",
    category: "participant",
  });
  // Identical repeat (bot sync) returns the same Reg ID unchanged.
  const sync = await registerTelegram(deps, {
    telegramId: "42",
    name: "First Name",
    phone: "01712345678",
    category: "participant",
  });
  assert.equal(sync.regId, first.regId);
  // A second registration with different details is refused and
  // nothing is overwritten (cancel first, then re-register).
  await rejectsWith(
    registerTelegram(deps, {
      telegramId: "42",
      name: "Edited Name",
      phone: "01812345678",
      category: "club",
    }),
    "already_registered",
  );
  await rejectsWith(
    registerTelegram(deps, {
      telegramId: "42",
      name: "First Name",
      phone: "01812345678",
    }),
    "already_registered",
  );
  assert.equal(store.accounts.length, 1);
  assert.equal(store.accounts[0]!.regName, "First Name");
  assert.equal(store.accounts[0]!.callPhone, "+8801712345678");
  assert.equal(store.accounts[0]!.regCategory, "participant");
});

test("register: different users get different, sequential Reg IDs", async () => {
  const { deps } = makeDeps();
  const a = await registerTelegram(deps, {
    telegramId: "1",
    name: "User One",
    phone: "01711111111",
  });
  const b = await registerTelegram(deps, {
    telegramId: "2",
    name: "User Two",
    phone: "01722222222",
  });
  assert.equal(a.regId, "ASF26-00001");
  assert.equal(b.regId, "ASF26-00002");
  assert.match(b.regId, /^ASF26-\d{5}$/);
});

test("register: invalid name/phone rejected, no Reg ID burned", async () => {
  const { deps, store } = makeDeps();
  await rejectsWith(
    registerTelegram(deps, { telegramId: "42", name: "X", phone: "01712345678" }),
    "invalid_name",
  );
  await rejectsWith(
    registerTelegram(deps, { telegramId: "42", name: "Good Name", phone: "123" }),
    "invalid_phone",
  );
  const ok = await registerTelegram(deps, {
    telegramId: "42",
    name: "Good Name",
    phone: "01712345678",
  });
  assert.equal(ok.regId, "ASF26-00001");
  assert.equal(store.accounts.length, 1);
});

test("register: category saved once, differing repeat rejected, SAME Reg ID on sync", async () => {
  const { deps, store } = makeDeps();
  const first = await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
    category: "participant",
  });
  assert.equal(first.category, "participant");
  assert.equal(store.accounts[0]!.regCategory, "participant");
  // Category cannot be changed by registering again.
  await rejectsWith(
    registerTelegram(deps, {
      telegramId: "42",
      name: "Temp Name",
      phone: "01712345678",
      category: "club",
    }),
    "already_registered",
  );
  assert.equal(store.accounts[0]!.regCategory, "participant");
  // No category (older bot sync) keeps the stored one, same Reg ID.
  const third = await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  assert.equal(third.regId, first.regId);
  assert.equal(third.category, "participant");
  await rejectsWith(
    registerTelegram(deps, {
      telegramId: "43",
      name: "Bad Cat",
      phone: "01712345678",
      category: "admin" as never,
    }),
    "invalid_category",
  );
});

test("start/call-phone: include regId once assigned", async () => {
  const { deps } = makeDeps();
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  const started = await startTelegram(deps, { telegramId: "42" });
  assert.equal(started.regId, "ASF26-00001");
  const saved = await saveCallPhone(deps, {
    telegramId: "42",
    callPhone: "01912345678",
  });
  assert.equal(saved.regId, "ASF26-00001");
  assert.equal(saved.callPhoneUpdates, 1);
});

test("call phone: update only once after registration, same number free", async () => {
  const { deps, store } = makeDeps();
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  assert.equal(store.accounts[0]!.callPhoneUpdates ?? 0, 0);
  // Same number does not consume the update.
  const same = await saveCallPhone(deps, {
    telegramId: "42",
    callPhone: "01712345678",
  });
  assert.equal(same.callPhoneUpdates, 0);
  // First change spends it; website login uses the new number.
  const first = await saveCallPhone(deps, {
    telegramId: "42",
    callPhone: "01812345678",
  });
  assert.equal(first.callPhoneUpdates, 1);
  assert.equal(store.accounts[0]!.callPhone, "+8801812345678");
  await requestLoginOtp(deps, { phone: "01812345678" });
  assert.deepEqual(
    await verifyLoginOtp(deps, { phone: "01812345678", code: "123456" }),
    { customToken: "custom:telegram:42" },
  );
  // Second change blocked, number unchanged.
  await rejectsWith(
    saveCallPhone(deps, { telegramId: "42", callPhone: "01912345678" }),
    "call_phone_update_used",
  );
  assert.equal(store.accounts[0]!.callPhone, "+8801812345678");
});

test("call phone: contact share counts as the same one update", async () => {
  const { deps, store } = makeDeps();
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  // Sharing the same number: no consumption.
  await saveTelegramPhone(deps, { telegramId: "42", phone: "01712345678" });
  assert.equal(store.accounts[0]!.callPhoneUpdates ?? 0, 0);
  // Sharing a different number spends the update + becomes login number.
  await saveTelegramPhone(deps, { telegramId: "42", phone: "01812345678" });
  assert.equal(store.accounts[0]!.callPhone, "+8801812345678");
  assert.equal(store.accounts[0]!.callPhoneUpdates, 1);
  // Typed change afterwards is blocked (same single update).
  await rejectsWith(
    saveCallPhone(deps, { telegramId: "42", callPhone: "01912345678" }),
    "call_phone_update_used",
  );
  await rejectsWith(
    saveTelegramPhone(deps, { telegramId: "42", phone: "01912345678" }),
    "call_phone_update_used",
  );
});

test("register: phoneUpdates spent in bot reconciles on first sync", async () => {
  const { deps, store } = makeDeps();
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01812345678",
    phoneUpdates: 1,
  });
  assert.equal(store.accounts[0]!.callPhoneUpdates, 1);
  await rejectsWith(
    saveCallPhone(deps, { telegramId: "42", callPhone: "01912345678" }),
    "call_phone_update_used",
  );
});

test("cancel: once only, number freed, re-register SAME Reg ID, second cancel blocked", async () => {
  const { deps, store, sent } = makeDeps();
  const first = await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
    category: "participant",
  });
  // Unregistered account cannot cancel.
  await rejectsWith(cancelTelegram(deps, { telegramId: "99" }), "not_registered");
  const cancelled = await cancelTelegram(deps, { telegramId: "42" });
  assert.deepEqual(cancelled, { cancelled: true, cancelCount: 1 });
  assert.equal(store.accounts[0]!.cancelCount, 1);
  assert.ok(store.accounts[0]!.cancelledAt);
  // Calling/login number freed: OTP request delivers nothing.
  await requestLoginOtp(deps, { phone: "01712345678" });
  assert.equal(sent.length, 0);
  await rejectsWith(
    verifyLoginOtp(deps, { phone: "01712345678", code: "123456" }),
    "invalid_code",
  );
  // Second cancel blocked while cancelled.
  await rejectsWith(cancelTelegram(deps, { telegramId: "42" }), "cancel_used");
  // Re-register with new details: SAME reserved Reg ID.
  const again = await registerTelegram(deps, {
    telegramId: "42",
    name: "New Name",
    phone: "01712345678",
    category: "club",
  });
  assert.equal(again.regId, first.regId);
  assert.equal(again.category, "club");
  assert.equal(store.accounts[0]!.cancelledAt, undefined);
  assert.equal(store.accounts[0]!.cancelCount, 1);
  // OTP login works again after re-registration.
  await requestLoginOtp(deps, { phone: "01712345678" });
  assert.equal(sent.length, 1);
  // Second cancellation after re-register blocked.
  await rejectsWith(cancelTelegram(deps, { telegramId: "42" }), "cancel_used");
});

test("cancel: number-update count not reset across cancel/re-register", async () => {
  const { deps, store } = makeDeps();
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  await saveCallPhone(deps, { telegramId: "42", callPhone: "01812345678" });
  assert.equal(store.accounts[0]!.callPhoneUpdates, 1);
  await cancelTelegram(deps, { telegramId: "42" });
  // Re-registering with yet another number would need a second
  // update: blocked, still cancelled.
  await rejectsWith(
    registerTelegram(deps, {
      telegramId: "42",
      name: "Temp Name",
      phone: "01912345678",
    }),
    "call_phone_update_used",
  );
  assert.ok(store.accounts[0]!.cancelledAt);
  // Same current number re-registers fine; update stays spent.
  await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01812345678",
  });
  assert.equal(store.accounts[0]!.callPhoneUpdates, 1);
  await rejectsWith(
    saveCallPhone(deps, { telegramId: "42", callPhone: "01912345678" }),
    "call_phone_update_used",
  );
});

test("cancel: spent in bot while backend down reconciles on re-register sync", async () => {
  const { deps, store } = makeDeps();
  const first = await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  // Bot cancelled + re-registered offline; sync carries cancels=1.
  const again = await registerTelegram(deps, {
    telegramId: "42",
    name: "Edited Name",
    phone: "01712345678",
    cancels: 1,
  });
  assert.equal(again.regId, first.regId);
  assert.equal(store.accounts[0]!.cancelCount, 1);
  assert.equal(store.accounts[0]!.regName, "Edited Name");
  await rejectsWith(cancelTelegram(deps, { telegramId: "42" }), "cancel_used");
});

// ---------- Reg ID = participant code (one code per person) ----------

test("register: linked website participant code becomes the Reg ID, counter untouched", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({ email: "a@example.com", telegramId: "42", participantCode: "ASF26-00007" });
  const account = await store.createAccount({ telegramId: "42" });
  account.linkedUserId = user.id;
  const result = await registerTelegram(deps, {
    telegramId: "42",
    name: "Temp Name",
    phone: "01712345678",
  });
  assert.equal(result.regId, "ASF26-00007");
  assert.equal(store.accounts[0]!.regId, "ASF26-00007");
  // The shared counter was not spent: the next bot-only user gets 00001.
  const other = await registerTelegram(deps, {
    telegramId: "43",
    name: "Other Name",
    phone: "01812345678",
  });
  assert.equal(other.regId, "ASF26-00001");
});

test("link: bot Reg ID adopted as participant code when profile has none", async () => {
  const { deps, store } = makeDeps();
  await registerTelegram(deps, { telegramId: "42", name: "Temp Name", phone: "01712345678" });
  const user = store.addUser({ email: "a@example.com" });
  const { linkUrl } = await mintLinkToken(deps, user.firebaseUid);
  const token = linkUrl.split("link_")[1]!;
  await linkTelegram(deps, { linkToken: token, telegramId: "42" });
  assert.equal(store.users[0]!.participantCode, "ASF26-00001");
  assert.equal(store.accounts[0]!.regId, "ASF26-00001");
});

test("link: existing participant code becomes Reg ID when bot account has none", async () => {
  const { deps, store } = makeDeps();
  const user = store.addUser({ email: "a@example.com", participantCode: "ASF26-00009" });
  const { linkUrl } = await mintLinkToken(deps, user.firebaseUid);
  const token = linkUrl.split("link_")[1]!;
  await linkTelegram(deps, { linkToken: token, telegramId: "42" });
  assert.equal(store.accounts[0]!.regId, "ASF26-00009");
  assert.equal(store.users[0]!.participantCode, "ASF26-00009");
});
