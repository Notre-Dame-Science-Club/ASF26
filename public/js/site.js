'use strict';
// Shared by every page: reading progress bar and the festival countdown.
const progress = $('#progress');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Countdown, shown only when the admin has set a real start time.
configReady.then(cfg => {
  const box = $('#countdown');
  const start = Date.parse(cfg.startsAt);
  if (!box || !start) return;
  const tick = () => {
    const left = Math.max(0, start - Date.now()) / 1000;
    const parts = [['days', left / 86400], ['hours', left / 3600 % 24], ['minutes', left / 60 % 60], ['seconds', left % 60]];
    box.replaceChildren(...parts.map(([label, v]) => el('div', {}, el('b', { textContent: String(Math.floor(v)).padStart(2, '0') }), el('span', { textContent: label }))));
    box.hidden = left === 0;
  };
  tick();
  setInterval(tick, 1000);
}).catch(() => {});

// Registration path: steps light up as you scroll.
const path = $('#path');
if (path) {
  const steps = [...path.querySelectorAll('li')];
  const light = () => {
    const box = path.getBoundingClientRect();
    const fill = Math.min(1, Math.max(0, (innerHeight * .72 - box.top) / box.height));
    path.style.setProperty('--fill', fill);
    steps.forEach((li, i) => li.classList.toggle('lit', fill > i / steps.length));
  };
  addEventListener('scroll', light, { passive: true });
  light();
}
