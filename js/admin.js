(function () {
  'use strict';

  if (onGitHubPages) return;

  if (location.protocol === 'file:') {
    location.replace('http://localhost:3000/admin.html' + location.hash);
    return;
  }

  const form = document.getElementById('new-translation');
  const formStatus = form.querySelector('[role="status"]');
  const submit = form.querySelector('button[type="submit"]');
  const fields = form.querySelectorAll('input, textarea');
  const cardTemplate = document.getElementById('card-row');
  const messageTemplate = document.getElementById('message-row');
  const dialog = document.querySelector('.admin-dialog');
  const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeStyle: 'short' });
  const changes = 'BroadcastChannel' in window ? new BroadcastChannel('dumpycats-catalog') : null;
  const sessions = 'BroadcastChannel' in window ? new BroadcastChannel('dumpycats-admin') : null;
  const logout = document.getElementById('admin-logout');
  let expiryTimer;

  function leavePanel() {
    document.documentElement.hidden = true;
    document.getElementById('message-list').replaceChildren();
    location.reload();
  }

  sessions?.addEventListener('message', leavePanel);
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      const response = await fetch('/admin/session', { method: 'DELETE' });
      if (!response.ok) throw new Error();
      sessions?.postMessage('logout');
      leavePanel();
    } catch {
      const error = document.getElementById('logout-status');
      error.hidden = false;
      error.textContent = 'Не удалось выйти. Проверьте подключение и повторите попытку.';
      logout.disabled = false;
    }
  });

  async function request(url, options) {
    const response = await fetch(url, options);
    if (response.status === 401) {
      leavePanel();
      throw new Error('Сессия завершена.');
    }
    const seconds = Number(response.headers.get('X-Session-Seconds'));
    if (seconds > 0) {
      clearTimeout(expiryTimer);
      expiryTimer = setTimeout(leavePanel, seconds * 1000);
    }
    if (response.status === 204) return;
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Ошибка сервера.');
    return result;
  }

  function createList(section, url, render, emptyText, errorText) {
    const list = section.querySelector('ul');
    const status = section.querySelector('[role="status"]');
    const refresh = section.querySelector('.admin-heading button');
    let latest = 0;

    async function load() {
      const current = ++latest;
      refresh.disabled = true;
      try {
        const rows = await request(url);
        if (current !== latest) return;
        list.replaceChildren(...rows.map(render));
        status.textContent = rows.length ? '' : emptyText;
      } catch {
        if (current === latest) status.textContent = errorText + ' Нажмите «Обновить».';
      } finally {
        if (current === latest) refresh.disabled = false;
      }
    }

    refresh.addEventListener('click', load);
    load();
    return load;
  }

  function renderMessage(message) {
    const row = messageTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector('h3').textContent = message.subject;
    row.querySelector('.admin-letter__email').textContent = message.email;
    row.querySelector('.admin-letter__text').textContent = message.message;
    const time = document.createElement('time');
    time.dateTime = message.created_at;
    time.textContent = dateFormat.format(new Date(message.created_at));
    row.querySelector('.admin-heading').append(time);
    return row;
  }

  function renderCard(card) {
    const row = cardTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector('h3').textContent = card.title;
    row.querySelector('p').textContent = card.scope;
    const cover = row.querySelector('img');
    if (card.cover_path) {
      cover.addEventListener('error', () => cover.remove(), { once: true });
      cover.src = card.cover_path;
    } else {
      cover.remove();
    }
    const button = row.querySelector('button');
    button.setAttribute('aria-label', 'Удалить «' + card.title + '»');
    button.addEventListener('click', () => confirmDelete(card, button));
    return row;
  }

  const cards = document.getElementById('cards');
  const loadCards = createList(cards, '/api/translations', renderCard,
    'В каталоге пока нет переводов.', 'Не удалось загрузить переводы.');
  const loadMessages = createList(document.getElementById('messages'), '/api/messages', renderMessage,
    'Пока нет писем.', 'Не удалось загрузить письма.');

  function catalogChanged() {
    changes?.postMessage('updated');
    loadCards();
  }

  function confirmDelete(card, button) {
    dialog.querySelector('p').textContent = 'Карточка «' + card.title + '» будет удалена. Отменить это действие нельзя.';
    dialog.returnValue = 'cancel';
    dialog.addEventListener('close', async () => {
      if (dialog.returnValue !== 'delete') return;
      button.disabled = true;
      try {
        await request('/api/translations/' + card.id, { method: 'DELETE' });
        button.closest('li').remove();
        catalogChanged();
      } catch (error) {
        button.disabled = false;
        cards.querySelector('[role="status"]').textContent = error instanceof TypeError
          ? 'Не удалось удалить перевод. Проверьте подключение.' : error.message;
      }
    }, { once: true });
    dialog.showModal();
  }

  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    formStatus.textContent = '';
  });
  form.addEventListener('invalid', event => {
    const details = event.target.closest('details');
    if (details) details.open = true;
  }, true);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = {};
    for (const field of fields) {
      data[field.name] = field.value.trim();
      if (field.required && !data[field.name]) {
        field.setCustomValidity('Заполните это поле.');
        field.reportValidity();
        return;
      }
    }

    submit.disabled = true;
    for (const field of fields) field.readOnly = true;
    formStatus.textContent = 'Добавление…';
    try {
      const card = await request(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      form.reset();
      form.querySelector('details').open = false;
      formStatus.textContent = 'Перевод «' + card.title + '» добавлен.';
      catalogChanged();
    } catch (error) {
      formStatus.textContent = error instanceof TypeError
        ? 'Не удалось добавить перевод. Проверьте подключение.' : error.message;
    } finally {
      submit.disabled = false;
      for (const field of fields) field.readOnly = false;
    }
  });

  changes?.addEventListener('message', loadCards);
  window.addEventListener('pageshow', event => {
    if (event.persisted) leavePanel();
  });
  window.addEventListener('pagehide', () => {
    document.getElementById('message-list').replaceChildren();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadMessages();
  });
})();
