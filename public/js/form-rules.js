'use strict';
// One set of form rules, used by the browser (to help early) and the server (which decides).
(root => {
  const text = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '');
  const normalPhone = v => text(v).replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
  const CLASSES = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

  const FIELDS = {
    name: [v => v.length >= 3 && v.length <= 60, 'Enter your full name (3 to 60 characters).'],
    institution: [v => v.length >= 3 && v.length <= 90, 'Enter your school or college name (3 to 90 characters).'],
    className: [v => CLASSES.includes(v), 'Choose your class.'],
    roll: [v => /^[\p{L}\p{N}][\p{L}\p{M}\p{N}\/ -]{0,19}$/u.test(v), 'Enter your roll using letters, numbers, - or / (up to 20).'],
    phone: [v => /^01[3-9]\d{8}$/.test(v), 'Enter an 11-digit mobile number, like 017XXXXXXXX.'],
    email: [v => v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Enter a valid email address.'],
    teammates: [v => v.length <= 150, 'Keep this under 150 characters.'],
    trxId: [v => /^[A-Z0-9]{8,20}$/.test(v), 'Enter the transaction ID from your payment message (8 to 20 letters and numbers).']
  };

  function clean(body) {
    return {
      name: text(body.name), institution: text(body.institution), className: text(body.className), roll: text(body.roll),
      phone: normalPhone(body.phone), email: text(body.email).toLowerCase(),
      events: Array.isArray(body.events) ? [...new Set(body.events.filter(e => typeof e === 'string'))] : [],
      teammates: text(body.teammates), method: text(body.method), trxId: text(body.trxId).toUpperCase()
    };
  }
  const check = (field, value) => (FIELDS[field][0](value) ? '' : FIELDS[field][1]);

  const api = { text, normalPhone, clean, check, CLASSES };
  if (typeof module === 'object') module.exports = api; else root.FormRules = api;
})(this);
