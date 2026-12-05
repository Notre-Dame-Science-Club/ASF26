'use strict';
// Where registrations are kept.
//   On your own computer: JSON files in data/.
//   On Vercel: an Upstash Redis database, because Vercel does not keep files.
const crypto = require('crypto');
const path = require('path');
const { DATA_DIR, DB_FILE, writeJson, readJson } = require('./lib');

const isActive = r => r.status !== 'rejected'; // rejected entries do not block a new registration

/* ---------- files (one server process) ---------- */
function fileStore() {
  const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
  const db = readJson(DB_FILE, { registrations: [] });
  const persist = () => writeJson(DB_FILE, db);
  const sessions = new Map();
  const hits = new Map();
  const copy = r => (r ? JSON.parse(JSON.stringify(r)) : null);
  const clash = r => {
    const others = db.registrations.filter(x => x.code !== r.code && isActive(x));
    if (others.some(x => x.trxId === r.trxId)) return 'trx';
    if (others.some(x => x.email === r.email)) return 'email';
    return '';
  };
  return {
    async getSettings() { return readJson(SETTINGS_FILE, {}); },
    async saveSettings(value) { writeJson(SETTINGS_FILE, value); },
    async get(code) { return copy(db.registrations.find(r => r.code === code)); },
    async list() { return db.registrations; },
    async create(r) {
      const conflict = db.registrations.some(x => x.code === r.code) ? 'code' : clash(r);
      if (conflict) return conflict;
      db.registrations.push(r);
      persist();
      return 'ok';
    },
    async update(previous, next, needsSerial) {
      const i = db.registrations.findIndex(r => r.code === previous.code);
      if (i < 0) return 'missing';
      if (JSON.stringify(db.registrations[i]) !== JSON.stringify(previous)) return 'stale';
      const conflict = isActive(next) && clash(next);
      if (conflict) return conflict;
      // Serial numbers are never reused, even after a delete.
      if (needsSerial) next = { ...next, serial: (db.lastSerial = (db.lastSerial || 0) + 1) };
      db.registrations[i] = next;
      persist();
      return 'ok';
    },
    async remove(code) {
      const i = db.registrations.findIndex(r => r.code === code);
      if (i < 0) return false;
      db.registrations.splice(i, 1);
      persist();
      return true;
    },
    async hit(key, seconds) {
      const now = Date.now();
      if (hits.size > 5000) for (const [k, e] of hits) if (now > e.reset) hits.delete(k);
      let e = hits.get(key);
      if (!e || now > e.reset) hits.set(key, (e = { count: 0, reset: now + seconds * 1000 }));
      return ++e.count;
    },
    async addSession(id, seconds) { sessions.set(id, Date.now() + seconds * 1000); },
    async hasSession(id) { return sessions.get(id) > Date.now(); },
    async dropSession(id) { sessions.delete(id); }
  };
}

/* ---------- Upstash Redis (many serverless instances) ---------- */
// Each script runs as one step inside Redis, so two students submitting at the same
// moment cannot both claim the same transaction ID or email.
const CREATE = `
if redis.call('HEXISTS', KEYS[2], 't:'..ARGV[3]) == 1 then return 'trx' end
if redis.call('HEXISTS', KEYS[2], 'e:'..ARGV[4]) == 1 then return 'email' end
if redis.call('HSETNX', KEYS[1], ARGV[1], ARGV[2]) == 0 then return 'code' end
redis.call('HSET', KEYS[2], 't:'..ARGV[3], ARGV[1], 'e:'..ARGV[4], ARGV[1])
return 'ok'`;

const UPDATE = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
if not current then return 'missing' end
if current ~= ARGV[2] then return 'stale' end
local fields = { 't:'..ARGV[5], 'e:'..ARGV[6] }
if ARGV[4] == '1' then
  for i, name in ipairs({ 'trx', 'email' }) do
    local owner = redis.call('HGET', KEYS[2], fields[i])
    if owner and owner ~= ARGV[1] then return name end
  end
  redis.call('HSET', KEYS[2], fields[1], ARGV[1], fields[2], ARGV[1])
else
  for i = 1, 2 do
    if redis.call('HGET', KEYS[2], fields[i]) == ARGV[1] then redis.call('HDEL', KEYS[2], fields[i]) end
  end
end
local value = ARGV[3]
if ARGV[7] == '1' then
  local n = redis.call('INCR', KEYS[3])
  value = string.gsub(value, '"serial":"__SERIAL__"', '"serial":' .. n)
end
redis.call('HSET', KEYS[1], ARGV[1], value)
return 'ok'`;

const REMOVE = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
if not current then return 0 end
local record = cjson.decode(current)
for _, field in ipairs({ 't:'..record.trxId, 'e:'..record.email }) do
  if redis.call('HGET', KEYS[2], field) == ARGV[1] then redis.call('HDEL', KEYS[2], field) end
end
redis.call('HDEL', KEYS[1], ARGV[1])
return 1`;

const HIT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

function redisStore(url, token) {
  async function run(...command) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(8000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(`Database error (${res.status}): ${data.error || 'no details'}`);
    return data.result;
  }
  const script = (code, keys, ...args) => run('EVAL', code, keys.length, ...keys, ...args.map(String));
  const REGS = 'ndsc:regs', UNIQUE = 'ndsc:unique', SERIAL = 'ndsc:serial', SETTINGS = 'ndsc:settings';
  const session = id => 'ndsc:session:' + crypto.createHash('sha256').update(id).digest('hex');
  const raws = new WeakMap(); // the exact stored text, used to detect two admins editing at once

  return {
    async getSettings() { return JSON.parse((await run('GET', SETTINGS)) || '{}'); },
    async saveSettings(value) { await run('SET', SETTINGS, JSON.stringify(value)); },
    async get(code) {
      const raw = await run('HGET', REGS, code);
      if (!raw) return null;
      const record = JSON.parse(raw);
      raws.set(record, raw);
      return record;
    },
    async list() { return (await run('HVALS', REGS)).map(v => JSON.parse(v)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); },
    async create(r) { return script(CREATE, [REGS, UNIQUE], r.code, JSON.stringify(r), r.trxId, r.email); },
    async update(previous, next, needsSerial) {
      const value = JSON.stringify(needsSerial ? { ...next, serial: '__SERIAL__' } : next);
      return script(UPDATE, [REGS, UNIQUE, SERIAL], previous.code, raws.get(previous), value, isActive(next) ? 1 : 0, next.trxId, next.email, needsSerial ? 1 : 0);
    },
    async remove(code) { return (await script(REMOVE, [REGS, UNIQUE], code)) === 1; },
    async hit(key, seconds) { return script(HIT, ['ndsc:limit:' + key], seconds); },
    async addSession(id, seconds) { await run('SET', session(id), '1', 'EX', seconds); },
    async hasSession(id) { return (await run('EXISTS', session(id))) === 1; },
    async dropSession(id) { await run('DEL', session(id)); }
  };
}

function createStore() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redisStore(url, token);
  // Never fall back to files on Vercel: registrations would silently disappear.
  if (process.env.VERCEL) return null;
  return fileStore();
}

module.exports = { createStore };
