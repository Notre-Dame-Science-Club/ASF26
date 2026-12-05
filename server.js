'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { EVENTS, JOINABLE } = require('./public/js/events-data');
const { text, normalPhone, clean, check } = require('./public/js/form-rules');
const { ADMIN_FILE, readJson, saveAdmin, checkAdmin, adminSource } = require('./lib');
const { createStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const ADMIN_DIR = path.join(__dirname, 'admin');
const SESSION_SECONDS = 8 * 60 * 60;
const ON_VERCEL = Boolean(process.env.VERCEL);
const store = createStore();
// config.json holds the defaults. Changes made in the admin panel are kept by the store.
const config = async () => ({ ...readJson(path.join(__dirname, 'config.json')), ...(await store.getSettings()) });
const methods = cfg => cfg.payment.filter(p => p.enabled !== false);
const eventName = id => EVENTS.find(e => e.id === id)?.name || id;

/* ---------- helpers ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8'
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}
function json(res, status, data, headers = {}) {
  send(res, status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
}
function fail(status, message, fields) {
  return Object.assign(new Error(message), { status, fields });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    // Requiring JSON blocks plain cross-site form posts.
    if (!String(req.headers['content-type']).startsWith('application/json')) return reject(fail(415, 'Send JSON.'));
    if (ON_VERCEL) { // Vercel may already have read and parsed the body
      let parsed;
      try { parsed = req.body; } catch { return reject(fail(400, 'Invalid request.')); }
      if (parsed !== undefined) {
        if (!parsed || typeof parsed !== 'object' || Buffer.isBuffer(parsed)) return reject(fail(400, 'Invalid request.'));
        return JSON.stringify(parsed).length > 10_000 ? reject(fail(413, 'Request is too large.')) : resolve(parsed);
      }
    }
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > 10_000) { reject(fail(413, 'Request is too large.')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object') throw new Error();
        resolve(body);
      } catch { reject(fail(400, 'Invalid request.')); }
    });
    req.on('error', reject);
  });
}

// Vercel overwrites x-forwarded-for, so it can be trusted there. Locally, use the socket address.
const clientIp = req => (ON_VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
async function limit(req, name, max, seconds) {
  if (await store.hit(`${name}:${clientIp(req)}`, seconds) > max) throw fail(429, 'Too many attempts. Please wait a few minutes and try again.');
}

async function sessionToken(req) {
  const m = /(?:^|;\s*)ndsc_admin=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return m && (await store.hasSession(m[1])) ? m[1] : null;
}
const cookie = (value, maxAge) => `ndsc_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${ON_VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

const normalCode = v => text(v).toUpperCase().replace(/\s/g, '');

function validate(body, cfg) {
  const r = clean(body);
  const errors = {};
  for (const field of ['name', 'institution', 'className', 'roll', 'phone', 'email', 'teammates', 'trxId']) {
    const message = check(field, r[field]);
    if (message) errors[field] = message;
  }
  if (!r.events.length || !r.events.every(id => JOINABLE.some(e => e.id === id))) errors.events = 'Choose at least one event.';
  if (!r.events.some(id => EVENTS.find(e => e.id === id)?.format === 'team')) r.teammates = '';
  if (!methods(cfg).some(p => p.id === r.method)) errors.method = 'Choose how you paid.';
  if (Object.keys(errors).length) throw fail(422, 'Please fix the highlighted fields.', errors);
  return r;
}

// Checks what an admin types on the settings screen.
function validateSettings(body, current) {
  const out = {
    dateText: text(body.dateText).slice(0, 80), venue: text(body.venue).slice(0, 100), feeText: text(body.feeText).slice(0, 80),
    startsAt: text(body.startsAt), registrationOpen: body.registrationOpen === true
  };
  if (!out.dateText || !out.venue || !out.feeText) throw fail(422, 'Date, venue and fee cannot be empty.');
  if (out.startsAt && !Number.isFinite(Date.parse(out.startsAt))) throw fail(422, 'The countdown date is not valid.');
  out.payment = current.payment.map(p => {
    const given = (Array.isArray(body.payment) && body.payment.find(x => x && x.id === p.id)) || {};
    const number = text(given.number).replace(/[\s-]/g, '');
    if (number && !/^01\d{9,10}$/.test(number)) throw fail(422, `The ${p.name} number must be 11 or 12 digits starting with 01.`);
    return { id: p.id, name: p.name, number, type: given.type === 'Payment' ? 'Payment' : 'Send Money', enabled: given.enabled === true };
  });
  if (!out.payment.some(p => p.enabled)) throw fail(422, 'Keep at least one payment method switched on.');
  return out;
}

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return 'NDSC-' + Array.from({ length: 8 }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
}

const TAKEN = {
  trx: ['trxId', 'This transaction ID has already been used.'],
  email: ['email', 'This email is already registered.']
};
function checkResult(result) {
  if (result === 'ok') return;
  if (TAKEN[result]) throw fail(409, TAKEN[result][1], { [TAKEN[result][0]]: TAKEN[result][1] });
  if (result === 'missing') throw fail(404, 'This registration no longer exists.');
  throw fail(409, 'This registration was just changed somewhere else. Refresh and try again.');
}

/* ---------- API ---------- */
async function api(req, res, pathname) {
  const route = req.method + ' ' + pathname;
  if (!store) throw fail(503, 'The database is not connected yet. The site owner needs to add Redis in Vercel and redeploy.');

  if (route === 'GET /api/config') {
    const cfg = await config();
    return json(res, 200, { ...cfg, payment: methods(cfg) });
  }

  // Limits are generous because many students can share one college or mobile network address.
  if (route === 'POST /api/register') {
    await limit(req, 'register', Number(process.env.REGISTER_LIMIT) || 200, 900);
    const body = await readBody(req);
    const cfg = await config();
    if (!cfg.registrationOpen) throw fail(403, 'Registration is closed.');
    const entry = validate(body, cfg);
    let code, result;
    do {
      code = newCode();
      result = await store.create({ code, ...entry, status: 'pending', note: '', createdAt: new Date().toISOString(), reviewedAt: null, serial: null });
    } while (result === 'code');
    checkResult(result);
    return json(res, 201, { code });
  }

  // A student sees their own entry only with BOTH the registration ID and phone number.
  if (route === 'POST /api/status') {
    await limit(req, 'status', 1500, 900);
    const body = await readBody(req);
    const code = normalCode(body.code);
    const r = /^NDSC-[A-Z0-9]{8}$/.test(code) ? await store.get(code) : null;
    if (!r || r.phone !== normalPhone(body.phone)) throw fail(404, 'No registration matches that ID and phone number. Check both and try again.');
    const out = { code: r.code, name: r.name, events: (r.events || []).map(eventName), status: r.status, createdAt: r.createdAt, reviewedAt: r.reviewedAt };
    if (r.status === 'rejected') out.note = r.note;
    if (r.status === 'confirmed') Object.assign(out, { institution: r.institution, className: r.className || '', roll: r.roll, email: r.email, phone: r.phone, serial: r.serial });
    return json(res, 200, out);
  }

  if (route === 'POST /api/admin/login') {
    await limit(req, 'login', 10, 900);
    const body = await readBody(req);
    if (!adminSource()) throw fail(503, 'No admin account is set. Add ADMIN_USERNAME and ADMIN_PASSWORD in Vercel, then redeploy.');
    if (ON_VERCEL && process.env.ADMIN_PASSWORD.length < 12) throw fail(503, 'ADMIN_PASSWORD is too short. Use at least 12 characters, then redeploy.');
    if (!checkAdmin(String(body.username || '').trim(), String(body.password || '').slice(0, 200)))
      throw fail(401, 'Wrong username or password.');
    const token = crypto.randomBytes(32).toString('hex');
    await store.addSession(token, SESSION_SECONDS);
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie(token, SESSION_SECONDS) });
  }

  if (!pathname.startsWith('/api/admin/')) throw fail(404, 'Not found.');
  const token = await sessionToken(req);
  if (!token) throw fail(401, 'Please log in.');

  if (route === 'POST /api/admin/logout') {
    await store.dropSession(token);
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  }

  if (route === 'GET /api/admin/settings') return json(res, 200, await config());
  if (route === 'PUT /api/admin/settings') {
    const body = await readBody(req);
    await store.saveSettings(validateSettings(body, await config()));
    return json(res, 200, { ok: true });
  }

  if (route === 'GET /api/admin/registrations') return json(res, 200, { registrations: await store.list() });

  const m = /^\/api\/admin\/registrations\/([A-Z0-9-]+)$/.exec(pathname);
  if (m && (req.method === 'PATCH' || req.method === 'DELETE')) {
    const body = req.method === 'PATCH' ? await readBody(req) : null;
    if (req.method === 'DELETE') {
      if (!(await store.remove(m[1]))) checkResult('missing');
      return json(res, 200, { ok: true });
    }
    if (!['pending', 'confirmed', 'rejected'].includes(body.status)) throw fail(422, 'Unknown status.');
    const previous = await store.get(m[1]);
    if (!previous) checkResult('missing');
    const next = {
      ...previous,
      status: body.status,
      note: body.status === 'rejected' ? text(body.note).slice(0, 200) : '',
      reviewedAt: body.status === 'pending' ? null : new Date().toISOString()
    };
    checkResult(await store.update(previous, next, next.status === 'confirmed' && !previous.serial));
    return json(res, 200, { ok: true });
  }
  throw fail(404, 'Not found.');
}

/* ---------- pages and files ---------- */
function serveFile(res, file, headers = {}) {
  fs.readFile(file, (err, data) => {
    if (err) return fs.readFile(path.join(PUBLIC_DIR, '404.html'), (e, page) => send(res, 404, page || 'Not found', { 'Content-Type': MIME['.html'] }));
    send(res, 200, data, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...headers });
  });
}

const PAGES = Object.fromEntries(['notifications', 'segments', 'schedule', 'register', 'faq', 'contact', 'credits'].map(n => ['/' + n, n + '.html']).concat([['/', 'index.html']]));

async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; script-src 'self'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'");
  try {
    const url = new URL(req.url, 'http://localhost');
    // vercel.json sends /api and /admin requests to one function and passes the original path along.
    const pathname = (ON_VERCEL && url.searchParams.get('__route')) || decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/')) return await api(req, res, pathname);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

    // Admin files live outside /public. The dashboard is sent only to a logged-in admin.
    const adminHeaders = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
    if (pathname === '/admin' || pathname === '/admin/') return serveFile(res, path.join(ADMIN_DIR, store && (await sessionToken(req)) ? 'dashboard.html' : 'login.html'), adminHeaders);
    if (pathname === '/admin/login.js') return serveFile(res, path.join(ADMIN_DIR, 'login.js'), adminHeaders);
    if (pathname === '/admin/dashboard.js') {
      if (!store || !(await sessionToken(req))) return send(res, 401, 'Please log in.');
      return serveFile(res, path.join(ADMIN_DIR, 'dashboard.js'), adminHeaders);
    }

    const file = path.join(PUBLIC_DIR, Object.hasOwn(PAGES, pathname) ? PAGES[pathname] : pathname);
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 404, 'Not found');
    serveFile(res, file);
  } catch (err) {
    if (err instanceof URIError) return send(res, 400, 'Bad request');
    if (!err.status) console.error(err);
    if (!res.headersSent) json(res, err.status || 500, { error: err.status ? err.message : 'Something went wrong on the server. Please try again.', fields: err.fields });
  }
}

module.exports = handler;

// "node server.js" starts a normal server. On Vercel, api/index.js uses the handler instead.
if (require.main === module) {
  if (!ON_VERCEL && !adminSource() && !fs.existsSync(ADMIN_FILE)) {
    const password = crypto.randomBytes(9).toString('base64url');
    saveAdmin('ndsc-admin', password);
    console.log('\n  First run: an admin account was created. Save this, it is shown only once.');
    console.log('    username: ndsc-admin');
    console.log('    password: ' + password);
    console.log('  To choose your own, run: node set-admin.js\n');
  }
  http.createServer(handler).listen(PORT, HOST, () => {
    console.log(`NDSC Fest website is running:  http://localhost:${PORT}`);
    console.log(`Admin panel:                   http://localhost:${PORT}/admin`);
  });
}
