'use strict';
configReady.then(cfg => {
  const people = $('#people');
  if (people) {
    const list = cfg.contacts || [];
    people.replaceChildren(...(list.length
      ? list.map(c => el('p', {}, el('strong', { textContent: c.name }), el('br'), `${c.role}, ${c.phone}`))
      : [el('p', { textContent: 'The organizers\' phone numbers will be announced here. Until then, message the club on Facebook or Instagram.' })]));
    $('#fb2').href = cfg.facebook;
    $('#ig2').href = cfg.instagram;
  }
  const credits = $('#credits');
  if (credits) {
    const list = cfg.credits || [];
    credits.replaceChildren(...(list.length
      ? list.map(c => el('p', {}, el('strong', { textContent: c.name }), el('br'), c.role))
      : [el('p', { textContent: 'Built for the Notre Dame Science Club.' })]));
  }
}).catch(() => {});
