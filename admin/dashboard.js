'use strict';
const $ = s => document.querySelector(s);
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}
const LABEL = { pending: 'Pending', confirmed: 'Confirmed', rejected: 'Rejected', all: 'All' };
const METHOD = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket' };
let items = [];
let filter = 'pending';
const eventNames = r => (r.events || []).map(id => EVENTS.find(e => e.id === id)?.name || id);

async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  if (res.status === 401) { location.reload(); throw new Error('Please log in again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
function showError(message) { $('#error').textContent = message; $('#error').hidden = !message; }

async function load() {
  try { items = (await api('/api/admin/registrations')).registrations; showError(''); render(); }
  catch (err) { showError(err.message || 'Cannot reach the server.'); }
}

async function act(r, method, body, button) {
  button.disabled = true;
  try {
    await api('/api/admin/registrations/' + r.code, method, body);
    await load();
  } catch (err) { showError(err.message); button.disabled = false; window.scrollTo(0, 0); }
}

function button(label, cls, onClick) {
  const b = el('button', { type: 'button', className: 'btn sm ' + cls, textContent: label });
  b.onclick = () => onClick(b);
  return b;
}

function card(r) {
  const row = (k, v) => [el('dt', { textContent: k }), el('dd', { textContent: v })];
  const acts = el('div', { className: 'acts' });
  if (r.status !== 'confirmed') acts.append(button('Confirm', 'ok', b => {
    if (confirm(`Confirm ${r.name}?\n\nCheck first that TrxID ${r.trxId} appears in the club's payment account with the correct amount.`)) act(r, 'PATCH', { status: 'confirmed' }, b);
  }));
  if (r.status !== 'rejected') acts.append(button('Reject', 'line', b => {
    const note = prompt('Reason for rejecting (the student will see this):', 'Payment could not be verified.');
    if (note !== null) act(r, 'PATCH', { status: 'rejected', note }, b);
  }));
  if (r.status !== 'pending') acts.append(button('Move to pending', 'line', b => act(r, 'PATCH', { status: 'pending' }, b)));
  acts.append(button('Delete', 'line', b => {
    if (confirm(`Permanently delete the registration of ${r.name}? This cannot be undone.`)) act(r, 'DELETE', undefined, b);
  }));
  return el('article', { className: 'reg ' + r.status },
    el('div', { className: 'note-head' }, el('h3', { textContent: r.name }), el('span', { className: 'pill ' + r.status, textContent: LABEL[r.status] })),
    el('dl', {}, ...row('School', r.institution), ...row('Class', r.className || '-'), ...row('Roll', r.roll), ...row('Phone', r.phone), ...row('Email', r.email),
      ...row('Events', eventNames(r).join(', ') || '-'), ...(r.teammates ? row('Team', r.teammates) : []), ...row('ID', r.code), ...row('Sent', new Date(r.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))),
    el('div', { className: 'pay' }, `${METHOD[r.method] || r.method} TrxID: `, el('b', { textContent: r.trxId })),
    r.note && el('p', { className: 'hint', textContent: 'Reason: ' + r.note }),
    acts);
}

function render() {
  $('#stats').replaceChildren(...['pending', 'confirmed', 'rejected', 'all'].map(key => {
    const count = key === 'all' ? items.length : items.filter(r => r.status === key).length;
    const b = el('button', { type: 'button' }, el('b', { textContent: count }), LABEL[key]);
    b.setAttribute('aria-pressed', filter === key);
    b.onclick = () => { filter = key; render(); };
    return b;
  }));
  const q = $('#search').value.trim().toLowerCase();
  const wanted = $('#event-filter').value;
  const visible = items.filter(r => (filter === 'all' || r.status === filter) && (!wanted || (r.events || []).includes(wanted)) &&
    [r.name, r.institution, r.teammates, r.roll, r.phone, r.email, r.trxId, r.code].join(' ').toLowerCase().includes(q)).reverse();
  $('#cards').replaceChildren(...(visible.length ? visible.map(card)
    : [el('p', { className: 'empty', textContent: q || wanted ? 'No registration matches your search.' : 'No registrations here yet.' })]));
}

$('#search').addEventListener('input', render);
$('#refresh').addEventListener('click', load);
$('#export').addEventListener('click', () => {
  const keys = ['code', 'serial', 'name', 'institution', 'className', 'roll', 'phone', 'email', 'events', 'teammates', 'method', 'trxId', 'status', 'note', 'createdAt', 'reviewedAt'];
  // A leading apostrophe stops spreadsheet apps from running cells as formulas.
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  // ="..." is deliberately avoided; the tab keeps the leading 0 of phone numbers.
  const csv = [keys, ...items.map(r => keys.map(k => (k === 'phone' ? '\t' + r[k] : k === 'events' ? eventNames(r).join('; ') : r[k])))].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  el('a', { href: url, download: 'ndsc-registrations.csv' }).click();
  URL.revokeObjectURL(url);
});
$('#logout').addEventListener('click', async () => { await api('/api/admin/logout', 'POST', {}).catch(() => {}); location.reload(); });
$('#event-filter').append(...JOINABLE.map(e => el('option', { value: e.id, textContent: e.name })));
$('#event-filter').addEventListener('change', render);

/* ---- settings ---- */
const TEXT_SETTINGS = ['dateText', 'venue', 'feeText'];
let payment = [];
function showPayWarning(list) { $('#pay-warn').hidden = !list.some(p => p.enabled !== false && !p.number.match(/^\d+$/)); }
function message(textValue, ok) {
  const box = $('#s-message');
  box.textContent = textValue;
  box.className = 'alert' + (ok ? ' good' : '');
  box.hidden = !textValue;
}
async function loadSettings() {
  const cfg = await api('/api/admin/settings');
  for (const key of TEXT_SETTINGS) $('#s-' + key).value = cfg[key] || '';
  $('#s-startsAt').value = (cfg.startsAt || '').slice(0, 16);
  $('#s-open').checked = cfg.registrationOpen;
  payment = cfg.payment;
  $('#s-payment').replaceChildren(...payment.map(p => {
    const number = /^\d+$/.test(p.number) ? p.number : '';
    const type = el('select', { id: `s-type-${p.id}` }, el('option', { textContent: 'Send Money' }), el('option', { textContent: 'Payment' }));
    type.value = p.type;
    type.setAttribute('aria-label', `${p.name} payment type`);
    const input = el('input', { id: `s-num-${p.id}`, value: number, placeholder: 'Number, like 017XXXXXXXX', inputMode: 'numeric', maxLength: 14 });
    input.setAttribute('aria-label', `${p.name} number`);
    return el('div', { className: 'pay-row' },
      el('label', { className: 'switch' }, el('input', { type: 'checkbox', id: `s-on-${p.id}`, checked: p.enabled !== false }), p.name), input, type);
  }));
  showPayWarning(cfg.payment);
}
$('#settings').addEventListener('submit', async e => {
  e.preventDefault();
  const start = $('#s-startsAt').value;
  const body = {
    ...Object.fromEntries(TEXT_SETTINGS.map(k => [k, $('#s-' + k).value])),
    startsAt: start ? `${start}:00+06:00` : '',
    registrationOpen: $('#s-open').checked,
    payment: payment.map(p => ({ id: p.id, number: $(`#s-num-${p.id}`).value, type: $(`#s-type-${p.id}`).value, enabled: $(`#s-on-${p.id}`).checked }))
  };
  if (!confirm('Save these settings? The website changes immediately. Please check the payment numbers first.')) return;
  try {
    await api('/api/admin/settings', 'PUT', body);
    await loadSettings();
    message('Saved. The website now shows these settings.', true);
  } catch (err) { message(err.message); }
});
function showView(name) {
  for (const view of ['regs', 'settings']) {
    $('#view-' + view).hidden = view !== name;
    $('#tab-' + view).setAttribute('aria-pressed', view === name);
  }
  message('');
}
$('#tab-regs').addEventListener('click', () => showView('regs'));
$('#tab-settings').addEventListener('click', () => showView('settings'));

setInterval(() => { if (!document.hidden && !$('#view-regs').hidden) load(); }, 60000);
load();
loadSettings().catch(err => showError(err.message));
