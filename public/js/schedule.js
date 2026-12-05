'use strict';
const list = (target, events) => $(target).append(...events.map(e => el('li', {},
  el('a', { href: `/segments#event-${e.id}`, textContent: e.name }),
  el('span', { textContent: `${e.segment}, ${e.format === 'team' ? 'team' : 'solo'}` }))));
list('#onsite', EVENTS.filter(e => e.mode !== 'online' && e.open !== false));
list('#online', EVENTS.filter(e => e.mode === 'online'));
if (EVENTS.some(e => e.open === false)) $('#onsite').append(...EVENTS.filter(e => e.open === false).map(e => el('li', {},
  el('a', { href: `/segments#event-${e.id}`, textContent: e.name }), el('span', { textContent: `${e.segment}, open to all visitors` }))));

configReady.then(cfg => {
  const dates = Array.isArray(cfg.schedule) ? cfg.schedule : [];
  const rows = [{ when: cfg.dateText, title: 'Festival days', note: cfg.venue }, ...dates];
  $('#dates').replaceChildren(...rows.map(r => el('li', {}, el('strong', { textContent: r.when }), el('span', {}, el('b', { textContent: r.title }), r.note ? ` ${r.note}` : ''))));
}).catch(() => {});
