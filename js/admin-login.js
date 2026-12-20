(function () {
  'use strict';

  if (onGitHubPages) return;

  if (location.protocol === 'file:') {
    location.replace('http://localhost:3000/admin.html');
    return;
  }

  const form = document.getElementById('admin-login');
  const field = form.elements.token;
  const submit = form.querySelector('button');
  const status = document.getElementById('login-status');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;

    submit.disabled = true;
    status.textContent = '';
    const token = field.value.trim();
    field.value = '';
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      if (response.ok) {
        location.reload();
        return;
      }
      const result = await response.json();
      status.textContent = result.error || 'Не удалось войти.';
    } catch {
      status.textContent = 'Не удалось связаться с сервером. Проверьте подключение.';
    }
    submit.disabled = false;
    field.focus();
  });
})();
