'use strict';
// Segment orbit: nine segments around a core.
const orbit = $('#orbit');
const tabs = SEGMENTS.map(({ name }, i) => {
  const angle = (i / SEGMENTS.length) * 2 * Math.PI - Math.PI / 2;
  const tab = el('button', { type: 'button', className: 'node', id: `tab-${i}`, textContent: name });
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', 'detail');
  tab.style.left = `${50 + 39 * Math.cos(angle)}%`;
  tab.style.top = `${50 + 39 * Math.sin(angle)}%`;
  tab.onclick = () => select(i);
  orbit.append(tab);
  return tab;
});
const badge = textContent => el('span', { className: 'tagchip', textContent });
function eventItem(event, i) {
  const join = event.open === false
    ? el('p', { className: 'hint', textContent: 'No registration needed.' })
    : el('a', { className: 'btn gold sm', href: `/register?event=${event.id}`, textContent: 'Register for this event' });
  const item = el('details', { className: 'event', id: `event-${event.id}`, open: i === 0 },
    el('summary', {}, el('strong', { textContent: event.name })),
    el('div', {},
      el('p', { className: 'tags' }, badge(event.format === 'team' ? 'Team' : 'Solo'), badge(event.mode === 'online' ? 'Online' : 'On-site')),
      el('p', { textContent: event.about }),
      event.categories && el('p', {}, el('strong', { textContent: 'Categories: ' }), event.categories),
      event.rules.length && el('ul', {}, ...event.rules.map(r => el('li', { textContent: r }))),
      join));
  item.style.animationDelay = `${i * 50}ms`;
  return item;
}
let current = 0;
function select(index) {
  current = (index + SEGMENTS.length) % SEGMENTS.length;
  const { name, art, tagline, events } = SEGMENTS[current];
  tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === current); t.tabIndex = i === current ? 0 : -1; });
  $('#core-art').replaceWith(el('img', { id: 'core-art', src: `/img/segments/${art}.png`, alt: '' }));
  $('#detail').setAttribute('aria-labelledby', `tab-${current}`);
  $('#detail').replaceChildren(el('h3', { textContent: name }), el('p', { className: 'tagline', textContent: tagline }),
    ...(events.length ? events.map(eventItem) : [el('p', { textContent: 'Details have not been revealed. Follow the club\'s Facebook page for updates.' })]));
}
// Links such as /segments#event-robo-soccer open that event.
function openFromHash() {
  const id = decodeURIComponent(location.hash.slice(1)).replace(/^event-/, '');
  const at = SEGMENTS.findIndex(s => s.events.some(x => x.id === id));
  if (at < 0) return;
  select(at);
  document.querySelectorAll('#detail details').forEach(d => { d.open = d.id === `event-${id}`; });
  setTimeout(() => $(`#event-${id}`).scrollIntoView({ block: 'center' }), 60);
}
orbit.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  select(current + step);
  tabs[current].focus();
});
select(0);
openFromHash();
addEventListener('hashchange', openFromHash);
