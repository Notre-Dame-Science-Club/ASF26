'use strict';
const form = $('#form');
const steps4 = [...form.querySelectorAll('fieldset[data-step]')];
const LAST = steps4.length - 1;
const FIELDS = [['name', 'institution', 'className', 'roll', 'phone', 'email'], ['events', 'teammates'], ['method', 'trxId'], []];
const isMissing = n => !/^\d{11,12}$/.test(n);
let payMethods = [];
let step = 0;
let sending = false;

$('#className').append(...FormRules.CLASSES.map(c => el('option', { value: c, textContent: `Class ${c}` })));
$('#events').append(...SEGMENTS.map(segment => {
  const open = segment.events.filter(e => e.open !== false);
  return open.length ? el('div', { className: 'pick-group' }, el('h4', { textContent: segment.name }),
    ...open.map(e => el('label', { className: 'pick' },
      el('input', { type: 'checkbox', name: 'events', value: e.id }),
      el('span', {}, e.name, el('small', { textContent: `${e.format === 'team' ? 'Team' : 'Solo'}, ${e.mode === 'online' ? 'online' : 'on-site'}${e.categories ? '. ' + e.categories : ''}` }))))) : '';
}));

function values() {
  const data = new FormData(form);
  return FormRules.clean({ ...Object.fromEntries(data), events: data.getAll('events') });
}
const chosen = ids => ids.map(id => JOINABLE.find(e => e.id === id)).filter(Boolean);

/* ---- errors ---- */
function showFormError(message) { $('#form-error').textContent = message; $('#form-error').hidden = !message; }
function clearErrors() {
  form.querySelectorAll('.error').forEach(n => n.remove());
  form.querySelectorAll('[aria-invalid]').forEach(n => n.removeAttribute('aria-invalid'));
  showFormError('');
}
function showErrors(errors) {
  for (const [field, message] of Object.entries(errors)) {
    const input = document.getElementById(field);
    input.setAttribute('aria-invalid', 'true');
    const note = el('p', { className: 'error', textContent: message });
    if (field === 'events' || field === 'method') input.before(note); else input.parentElement.append(note);
  }
  showFormError('Please fix the highlighted fields.');
  const first = form.querySelector('[aria-invalid]');
  if (first) (first.matches('input,select') ? first : first.querySelector('input')).focus();
}
function problems(index) {
  const data = values();
  const errors = {};
  for (const field of FIELDS[index]) {
    if (field === 'events') { if (!data.events.length) errors.events = 'Choose at least one event.'; }
    else if (field === 'method') { if (!data.method) errors.method = 'Choose how you paid.'; }
    else { const message = FormRules.check(field, data[field]); if (message) errors[field] = message; }
  }
  return errors;
}

/* ---- steps ---- */
function fillReview() {
  const d = values();
  const rows = [['Name', d.name], ['College / School', d.institution], ['Class', d.className], ['Roll', d.roll], ['Phone', d.phone], ['Email', d.email],
    ['Events', chosen(d.events).map(e => e.name).join(', ')], d.teammates && !$('#team-box').hidden && ['Team members', d.teammates],
    ['Payment', payMethods.find(m => m.id === d.method)?.name || ''], ['TrxID', d.trxId]].filter(Boolean);
  $('#review').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
}
function goTo(index, move = true) {
  step = index;
  steps4.forEach((f, i) => { f.hidden = i !== step; });
  [...$('#stepper').children].forEach((li, i) => {
    li.classList.toggle('done-step', i < step);
    if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  $('#back').hidden = step === 0;
  $('#next').textContent = step === LAST ? 'Confirm registration' : 'Continue';
  if (step === LAST) fillReview();
  if (move) {
    $('#stepper').scrollIntoView({ block: 'start' });
    const legend = steps4[step].querySelector('legend');
    legend.tabIndex = -1;
    legend.focus({ preventScroll: true });
  }
}
$('#back').addEventListener('click', () => { clearErrors(); goTo(step - 1); });

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (sending) return;
  clearErrors();
  if (step < LAST) {
    const errors = problems(step);
    return Object.keys(errors).length ? showErrors(errors) : goTo(step + 1);
  }
  if (!$('#agree').checked) return showFormError('Tick the box to confirm that your information is correct.');
  sending = true;
  $('#next').disabled = true;
  $('#next').textContent = 'Submitting…';
  try {
    const data = values();
    const { code } = await request('/api/register', data);
    saved.add(code, data.phone);
    draft.clear();
    const at = $('#next').getBoundingClientRect();
    window.particles?.burst(at.left + at.width / 2, at.top, 40);
    $('#code').textContent = code;
    $('#copy-code').textContent = 'Copy ID';
    $('#join').hidden = true;
    $('#done').hidden = false;
    $('#done').focus();
    $('#done').scrollIntoView({ block: 'start' });
    $('#next').textContent = 'Confirm registration';
  } catch (err) {
    $('#next').textContent = 'Confirm registration';
    if (err.fields) {
      const bad = FIELDS.findIndex(list => list.some(f => err.fields[f]));
      if (bad >= 0) goTo(bad);
      showErrors(err.fields);
    }
    showFormError(err.message);
  } finally {
    sending = false;
    $('#next').disabled = false;
  }
});

/* ---- payment ---- */
function showPayment() {
  const m = payMethods.find(x => x.id === values().method);
  $('#paybox').hidden = !m || isMissing(m.number);
  $('#pay-missing').hidden = !m || !isMissing(m.number);
  if (!m) return;
  $('#pay-how').textContent = `Use "${m.type}" to send the fee to this ${m.name} number, then enter the transaction ID below.`;
  $('#pay-num').textContent = m.number;
  $('#copy-num').textContent = 'Copy number';
}
async function copy(textValue, button) {
  try { await navigator.clipboard.writeText(textValue); button.textContent = 'Copied'; }
  catch { button.textContent = 'Press and hold the text to copy'; }
}
$('#copy-num').addEventListener('click', e => copy($('#pay-num').textContent, e.target));
$('#copy-code').addEventListener('click', e => copy($('#code').textContent, e.target));

/* ---- keep unfinished answers if the page reloads (this tab only) ---- */
const draft = {
  save() { try { sessionStorage.setItem('ndsc_draft', JSON.stringify(values())); } catch { /* storage blocked */ } },
  clear() { try { sessionStorage.removeItem('ndsc_draft'); } catch { /* ignore */ } },
  restore() {
    let d;
    try { d = JSON.parse(sessionStorage.getItem('ndsc_draft')); } catch { return; }
    if (!d) return;
    for (const id of ['name', 'institution', 'className', 'roll', 'phone', 'email', 'teammates', 'trxId']) $('#' + id).value = d[id] || '';
    form.querySelectorAll('[name=events]').forEach(i => { i.checked = d.events?.includes(i.value); });
    form.querySelectorAll('[name=method]').forEach(i => { i.checked = i.value === d.method; });
  }
};

function sync() {
  $('#team-box').hidden = !chosen(values().events).some(e => e.format === 'team');
  showPayment();
  clearTimeout(timer);
  timer = setTimeout(updatePreview, 90);
}

function resetForm() {
  form.reset(); clearErrors(); draft.clear();
  $('#done').hidden = true;
  $('#join').hidden = false;
  goTo(0, false);
  sync();
}
$('#again').addEventListener('click', () => { resetForm(); $('#register').scrollIntoView(); });

/* ---- live card preview ---- */
let drawing = 0;
let timer;
async function updatePreview() {
  const turn = ++drawing;
  try {
    const cfg = await configReady;
    const d = values();
    const card = await drawCard({
      name: d.name || 'Your name', institution: d.institution || 'Your college or school', className: d.className,
      roll: d.roll || '-', phone: d.phone || '-', email: d.email || '-', events: chosen(d.events).map(x => x.name),
      code: 'Issued after submit'
    }, cfg, true);
    if (turn === drawing) $('#preview').replaceChildren(card); // ignore out-of-date drawings
  } catch { /* the form works without the preview */ }
}
form.addEventListener('input', e => { if (e.target.id !== 'agree') $('#agree').checked = false; sync(); draft.save(); });

const tilt = $('#preview');
tilt.addEventListener('pointermove', e => {
  const r = tilt.getBoundingClientRect();
  tilt.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 14}deg`);
  tilt.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 10}deg`);
});
tilt.addEventListener('pointerleave', () => { tilt.style.setProperty('--rx', '0deg'); tilt.style.setProperty('--ry', '0deg'); });

configReady.then(cfg => {
  payMethods = cfg.payment;
  $('#method').append(...payMethods.map(m => el('label', {}, el('input', { type: 'radio', name: 'method', value: m.id }), m.name)));
  if (!cfg.registrationOpen) { $('#join').hidden = true; $('#closed').hidden = false; }
  draft.restore();
  goTo(0, false);
  sync();
}).catch(err => showFormError(err.message));

// Links such as /register?event=robo-soccer start with that event selected.
{
  const ids = (new URLSearchParams(location.search).get('event') || '').split(',');
  const boxes = ids.map(id => form.querySelector(`[name=events][value="${CSS.escape(id)}"]`)).filter(Boolean);
  if (boxes.length) { boxes.forEach(b => { b.checked = true; }); sync(); draft.save(); }
}
