'use strict';
// Draws the participation card on a canvas, so what is shown is exactly what gets downloaded.
const imageCache = new Map();
const loadImage = src => {
  if (!imageCache.has(src)) imageCache.set(src, new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { imageCache.delete(src); reject(new Error('Image failed to load')); };
    img.src = src;
  }));
  return imageCache.get(src);
};

async function drawCard(s, cfg, preview = false) {
  const [logo, gear, bg] = await Promise.all(['/img/logo-white.png', '/img/gear.png', '/img/hero-tall.jpg'].map(loadImage));
  await Promise.all(['800 80px "Barlow Condensed"', '600 30px "Barlow"', '400 30px "Barlow"'].map(f => document.fonts.load(f))).catch(() => {});
  const W = 900, H = 1500;
  const canvas = el('canvas', { width: W, height: H, className: 'pcard' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${preview ? 'Preview of the participation card' : 'Participation card'} of ${s.name}, ${s.institution}, class ${s.className}, roll ${s.roll}, events ${(s.events || []).join(', ')}, email ${s.email}, phone ${s.phone}, ID ${s.code}`);
  const c = canvas.getContext('2d');
  const D = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const B = '"Barlow", "Hind Siliguri", sans-serif';
  const font = (weight, size, family) => { c.font = `${weight} ${size}px ${family}`; };

  // Splits text into lines that fit, breaking very long words if needed.
  function wrap(value, max) {
    const lines = [''];
    for (const word of value.split(' ')) {
      const i = lines.length - 1;
      const next = lines[i] ? lines[i] + ' ' + word : word;
      if (c.measureText(next).width <= max) { lines[i] = next; continue; }
      if (lines[i]) lines.push('');
      for (const ch of word) {
        if (c.measureText(lines[lines.length - 1] + ch).width > max) lines.push('');
        lines[lines.length - 1] += ch;
      }
    }
    return lines;
  }
  // Shrinks the font until the text fits in the allowed number of lines.
  function fit(value, weight, size, family, max, maxLines) {
    let lines;
    do { font(weight, size, family); lines = wrap(value, max); size -= 2; } while (lines.length > maxLines && size > 16);
    return { lines, size: size + 2 };
  }

  c.fillStyle = '#fff7f3'; c.fillRect(0, 0, W, H);
  // header
  c.save(); c.beginPath(); c.rect(0, 0, W, 500); c.clip();
  c.drawImage(bg, 0, 0, W, W * bg.height / bg.width);
  c.fillStyle = 'rgba(29,2,5,.35)'; c.fillRect(0, 0, W, 500);
  c.globalAlpha = .22; c.drawImage(gear, W - 190, 290, 340, 340 * gear.height / gear.width);
  c.restore();
  c.fillStyle = '#f4b83a'; c.fillRect(0, 500, W, 10);
  c.drawImage(logo, W / 2 - 95, 38, 190, 190);
  c.textAlign = 'center'; c.fillStyle = '#fff';
  font(600, 38, D); c.fillText('NOTRE DAME SCIENCE CLUB', W / 2, 282);
  c.fillText(fit('ANNUAL SCIENCE FESTIVAL', 800, 74, D, 820, 1).lines[0], W / 2, 360);
  c.fillStyle = '#f4b83a'; font(700, 44, D); c.fillText(`PARTICIPATION CARD ${cfg.edition}`, W / 2, 440);

  // name and institution
  let y = 598;
  c.fillStyle = '#a80f1f';
  const name = fit(s.name, 800, 70, D, 780, 2);
  for (const line of name.lines) { c.fillText(line, W / 2, y); y += name.size; }
  c.fillStyle = '#230b0e';
  const inst = fit(s.institution, 400, 32, B, 760, 2);
  y -= name.size - 52;
  for (const line of inst.lines) { c.fillText(line, W / 2, y); y += inst.size + 8; }

  // details
  c.textAlign = 'left';
  y = 760;
  for (const [label, value] of [['Class', s.className || '-'], ['Roll', s.roll], ['Phone', s.phone], ['Email', s.email]]) {
    c.fillStyle = '#ecd8d6'; c.fillRect(70, y, W - 140, 2);
    c.fillStyle = '#735459'; font(400, 28, B); c.fillText(label, 70, y + 47);
    c.fillStyle = '#230b0e';
    const v = fit(value, 600, 34, B, 580, 1);
    c.fillText(v.lines[0], 250, y + 47);
    y += 72;
  }
  c.fillStyle = '#ecd8d6'; c.fillRect(70, y, W - 140, 2);

  // events
  c.fillStyle = '#735459'; font(400, 28, B); c.fillText('Events', 70, y + 47);
  const joined = (s.events && s.events.length ? s.events : ['-']).join(',  ');
  c.fillStyle = '#230b0e';
  const list = fit(joined, 600, 28, B, 580, 5);
  list.lines.forEach((line, i) => c.fillText(line, 250, y + 47 + i * (list.size + 8)));

  // ID strip
  c.fillStyle = '#4a0710'; c.fillRect(0, 1282, W, H - 1282);
  c.fillStyle = '#f0b9bd'; font(400, 25, B);
  c.fillText('Registration ID', 70, 1330);
  c.textAlign = 'right'; c.fillText('Card no.', W - 70, 1330);
  c.fillStyle = '#fff'; font(700, 54, D);
  c.fillText(preview ? '----' : String(s.serial).padStart(4, '0'), W - 70, 1388);
  c.textAlign = 'left'; c.fillText(s.code, 70, 1388);
  c.textAlign = 'center'; c.fillStyle = '#f4b83a';
  const foot = fit(`${cfg.venue}  |  ${cfg.dateText}`, 600, 27, B, 800, 1);
  c.fillText(foot.lines[0], W / 2, 1456);
  if (preview) { // a preview must never pass as a confirmed card
    c.save(); c.translate(W / 2, H * .6); c.rotate(-.45);
    c.fillStyle = 'rgba(168,15,31,.2)'; font(800, 150, D);
    c.fillText('PREVIEW ONLY', 0, 0, 940); c.restore();
  }
  return canvas;
}
