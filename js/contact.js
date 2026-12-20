(function () {
  'use strict';

  if (location.protocol === 'file:') {
    location.replace('http://localhost:3000/contacts.html' + location.search + location.hash);
    return;
  }

  const form = document.getElementById('contact-form');
  if (onGitHubPages) form.action = serverOrigin + form.getAttribute('action');
  const status = document.getElementById('contact-status');
  const submitButton = form.querySelector('button[type="submit"]');
  const fields = Array.from(form.querySelectorAll('input, textarea'));
  const requiredMessages = {
    email: 'Укажите электронную почту.',
    subject: 'Введите заголовок письма.',
    message: 'Введите текст письма.'
  };
  let submitted = false;

  form.noValidate = true;

  function getError(field, value) {
    if (!value) return requiredMessages[field.name];
    if (field.validity.typeMismatch || field.validity.patternMismatch) {
      return 'Укажите почту в формате name@example.com.';
    }
    const length = [...value].length;
    if (length < field.minLength) {
      return `Введите не менее ${field.minLength} символов.`;
    }
    if (length > field.maxLength) {
      return `Введите не более ${field.maxLength} символов.`;
    }
    return '';
  }

  function showError(field, text) {
    const error = document.getElementById(field.id + '-error');
    error.textContent = text;
    error.hidden = !text;
    field.setCustomValidity(text);
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function showStatus(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  form.addEventListener('input', event => {
    const field = event.target;
    if (submitted) showError(field, getError(field, field.value.trim()));
    showStatus('');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;

    submitted = true;
    showStatus('');
    const data = {};
    let firstInvalid;
    for (const field of fields) {
      const value = field.value.trim();
      const error = getError(field, value);
      showError(field, error);
      if (error && !firstInvalid) firstInvalid = field;
      data[field.name] = value;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submitButton.disabled = true;
    for (const field of fields) field.readOnly = true;
    showStatus('Отправка...');

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) {
        const field = fields.find(item => item.name === result.field);
        if (field && result.error) {
          showStatus('');
          showError(field, result.error);
          field.focus();
        } else {
          showStatus(result.error || 'Не удалось отправить письмо. Попробуйте позже.');
        }
        return;
      }

      submitted = false;
      form.reset();
      showStatus('Письмо отправлено! Спасибо.');
    } catch {
      showStatus('Не удалось отправить письмо. Проверьте подключение и попробуйте ещё раз.');
    } finally {
      submitButton.disabled = false;
      for (const field of fields) field.readOnly = false;
    }
  });
})();
