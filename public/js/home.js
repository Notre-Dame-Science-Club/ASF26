'use strict';
$('#count-segments').textContent = SEGMENTS.length;
$('#count-events').textContent = EVENTS.length;

// Official festival video, shown only when the admin has added a YouTube link.
configReady.then(cfg => {
  const m = String(cfg.videoUrl || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (!m) return;
  $('#video-box').append(el('iframe', {
    src: `https://www.youtube-nocookie.com/embed/${m[1]}`, title: 'Annual Science Festival video', loading: 'lazy',
    allow: 'accelerometer; encrypted-media; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin'
  }));
  $('#video').hidden = false;
}).catch(() => {});
