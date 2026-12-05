'use strict';
const form = document.getElementById('login');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const error = document.getElementById('error');
  error.hidden = true;
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.username.value, password: form.password.value })
    });
    if (res.ok) return location.reload();
    error.textContent = (await res.json()).error;
  } catch { error.textContent = 'Cannot reach the server.'; }
  error.hidden = false;
});
