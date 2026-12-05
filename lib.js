'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'registrations.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file); // atomic: a crash never leaves a half-written file
}

// A damaged file must stop the server rather than be silently replaced with an empty one.
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}

function saveAdmin(username, password) {
  writeJson(ADMIN_FILE, { username, ...hashPassword(password) });
}

const sameText = (a, b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

// Online, the admin comes from environment variables. On your computer, from set-admin.js.
function adminSource() {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
  if (ADMIN_USERNAME && ADMIN_PASSWORD) return { env: true, username: ADMIN_USERNAME, password: ADMIN_PASSWORD };
  if (process.env.VERCEL) return null;
  return readJson(ADMIN_FILE, null);
}

function checkAdmin(username, password) {
  const admin = adminSource();
  if (!admin) return false;
  const passOk = admin.env
    ? sameText(password, admin.password)
    : sameText(hashPassword(password, admin.salt).hash, admin.hash);
  return passOk && sameText(username, admin.username);
}

module.exports = { DATA_DIR, DB_FILE, ADMIN_FILE, writeJson, readJson, saveAdmin, checkAdmin, adminSource };
