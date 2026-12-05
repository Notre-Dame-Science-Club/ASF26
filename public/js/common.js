'use strict';
const $ = s => document.querySelector(s);

// Small DOM builder. Text is always inserted as text, never as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

async function request(url, body) {
  let res;
  try {
    res = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status, fields: data.fields });
  return data;
}

// Registrations remembered on this device (ID and phone only).
const saved = {
  get() { try { const v = JSON.parse(localStorage.getItem('ndsc_regs')); return Array.isArray(v) ? v : []; } catch { return []; } },
  set(list) { try { localStorage.setItem('ndsc_regs', JSON.stringify(list)); } catch { /* storage blocked */ } },
  add(code, phone) { this.set([{ code, phone }, ...this.get().filter(r => r.code !== code)]); },
  remove(code) { this.set(this.get().filter(r => r.code !== code)); }
};
function seen() { try { return JSON.parse(localStorage.getItem('ndsc_seen')) || {}; } catch { return {}; } }
function markSeen(code, stamp) { try { localStorage.setItem('ndsc_seen', JSON.stringify({ ...seen(), [code]: stamp })); } catch { /* ignore */ } }
function showBadge(count) { const b = $('#badge'); if (b) { b.textContent = count; b.hidden = !count; } }

const configReady = request('/api/config').then(cfg => {
  document.querySelectorAll('[data-cfg]').forEach(n => { n.textContent = cfg[n.dataset.cfg] || ''; });
  if ($('#fb')) { $('#fb').href = cfg.facebook; $('#ig').href = cfg.instagram; }
  if ($('#contacts')) $('#contacts').append(...(cfg.contacts || []).map(c => el('p', {}, el('strong', { textContent: c.name }), el('br'), `${c.role}, ${c.phone}`)));
  return cfg;
});
configReady.catch(() => {});

// Mobile menu
const menu = $('#menu');
if (menu) {
  const set = open => { menu.setAttribute('aria-expanded', open); $('#links').classList.toggle('open', open); };
  menu.addEventListener('click', () => set(menu.getAttribute('aria-expanded') !== 'true'));
  $('#links').addEventListener('click', () => set(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

// Old links to the notifications section now open the notifications page.
if (location.pathname === '/' && location.hash === '#notifications') location.replace('/notifications');

// Bell on the home page: counts reviewed registrations the student has not opened yet.
let announced = 0;
async function checkBell() {
  if (location.pathname === '/notifications' || document.hidden) return;
  const all = await Promise.all(saved.get().slice(0, 3).map(r => request('/api/status', r).catch(() => null)));
  const count = all.filter(s => s && s.reviewedAt && seen()[s.code] !== s.reviewedAt).length;
  showBadge(count);
  if (count > announced && $('#toast')) {
    $('#toast').replaceChildren('You have a new registration update.', el('a', { href: '/notifications', textContent: 'View' }));
    $('#toast').hidden = false;
    setTimeout(() => { $('#toast').hidden = true; }, 9000);
  }
  announced = count;
}
checkBell();
setInterval(checkBell, 120000);
