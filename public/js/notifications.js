'use strict';
(() => {
const list = $('#list');
const LABEL = { pending: 'Under review', confirmed: 'Confirmed', rejected: 'Not confirmed' };
const shown = new Map(); // code -> signature, so unchanged cards are not redrawn
const nodes = new Map();

async function render(s, cfg) {
  const box = el('article', { className: 'panel note' },
    el('div', { className: 'note-head' },
      el('h3', { textContent: s.name }),
      el('span', { className: `pill ${s.status}`, textContent: LABEL[s.status] })),
    el('p', { className: 'hint', textContent: `${s.code}, submitted ${new Date(s.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` }));

  if (s.events?.length) box.append(el('p', {}, el('strong', { textContent: 'Events: ' }), s.events.join(', ')));

  if (s.status === 'pending') {
    box.append(el('p', { textContent: 'We are checking your information and payment. Your registration will be confirmed after the check.' }),
      el('p', { lang: 'bn', textContent: 'আপনার তথ্য ও পেমেন্ট যাচাই করে রেজিস্ট্রেশন কনফার্ম করা হবে।' }));
  } else if (s.status === 'rejected') {
    box.append(el('p', { textContent: 'We could not confirm this registration. Check your details and transaction ID, then register again or contact the club.' }),
      s.note ? el('p', {}, el('strong', { textContent: 'Reason: ' }), s.note) : '');
  } else {
    box.append(el('p', { textContent: 'Congratulations! Your registration is confirmed. Here is your participation card.' }));
    try {
      const canvas = await drawCard(s, cfg);
      const download = el('button', { className: 'btn', type: 'button', textContent: 'Download card' });
      download.onclick = () => el('a', { href: canvas.toDataURL('image/png'), download: `${s.code}-participation-card.png` }).click();
      const print = el('button', { className: 'btn line', type: 'button', textContent: 'Print card' });
      print.onclick = async () => {
        const image = el('img', { src: canvas.toDataURL('image/png'), alt: 'Participation card' });
        $('#printarea').replaceChildren(image);
        await image.decode().catch(() => {});
        document.body.classList.add('printing');
        window.print();
        document.body.classList.remove('printing');
      };
      box.append(canvas, el('div', { className: 'actions center' }, download, print));
    } catch {
      box.append(el('p', { className: 'alert', textContent: 'The card could not be drawn. Refresh the page to try again.' }));
      shown.delete(s.code);
    }
  }
  const forget = el('button', { className: 'linkbtn', type: 'button', textContent: 'Remove from this device' });
  forget.onclick = () => { saved.remove(s.code); nodes.get(s.code)?.remove(); nodes.delete(s.code); shown.delete(s.code); updateEmpty(); };
  box.append(el('div', { className: 'note-head' }, el('span'), forget));
  return box;
}

const updateEmpty = () => { $('#none').hidden = saved.get().length > 0; };

async function show(s, cfg) {
  const signature = [s.status, s.reviewedAt, s.note].join('|');
  if (shown.get(s.code) === signature) return;
  shown.set(s.code, signature);
  const node = await render(s, cfg);
  if (nodes.has(s.code)) nodes.get(s.code).replaceWith(node); else list.append(node);
  nodes.set(s.code, node);
  if (s.reviewedAt) markSeen(s.code, s.reviewedAt); // the student is on the notifications page
  updateEmpty();
}

let busy = false;
async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const cfg = await configReady;
    for (const entry of saved.get()) {
      try {
        await show(await request('/api/status', entry), cfg);
      } catch (err) {
        if (err.status === 404) { saved.remove(entry.code); nodes.get(entry.code)?.remove(); nodes.delete(entry.code); shown.delete(entry.code); }
      }
    }
  } finally { busy = false; updateEmpty(); }
}

$('#find').addEventListener('submit', async e => {
  e.preventDefault();
  const error = $('#find-error');
  error.hidden = true;
  try {
    const data = Object.fromEntries(new FormData(e.target));
    const [cfg, s] = [await configReady, await request('/api/status', data)];
    saved.add(s.code, data.phone);
    await show(s, cfg);
    e.target.reset();
    nodes.get(s.code).scrollIntoView();
  } catch (err) { error.textContent = err.message; error.hidden = false; }
});

refresh();
// Picks up a new confirmation without a manual reload (stays within the server's rate limit).
setInterval(() => { if (!document.hidden && saved.get().length && saved.get().length <= 3 && document.querySelector('#list .pill.pending')) refresh(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
