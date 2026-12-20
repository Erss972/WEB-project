(function () {
  'use strict';

  if (location.protocol === 'file:') {
    location.replace('http://localhost:3000/translations.html' + location.search + location.hash);
    return;
  }

  const menu = document.getElementById('translation-list');
  const search = document.getElementById('translation-search');
  const preview = document.querySelector('.picker .preview');
  const tabTemplate = document.getElementById('translation-tab');
  const cardTemplate = document.getElementById('translation-card');
  const feedback = document.getElementById('catalog-feedback');
  const status = feedback.querySelector('[role="status"]');
  const retry = feedback.querySelector('button');

  let entries = [];
  let matches = [];
  let selected = null;

  function showStatus(message, canRetry = false) {
    status.textContent = message;
    retry.parentElement.hidden = !canRetry;
    feedback.hidden = !message;
  }

  function selectEntry(entry) {
    if (selected === entry) return;
    if (selected) {
      selected.tab.setAttribute('aria-selected', 'false');
      selected.tab.tabIndex = -1;
      selected.panel.hidden = true;
    }
    selected = entry;
    if (selected) {
      selected.tab.setAttribute('aria-selected', 'true');
      selected.tab.tabIndex = 0;
      selected.panel.hidden = false;
    }
  }

  function webUrl(path) {
    if (!path) return null;
    try {
      // На Pages корень сайта находится в подпапке репозитория.
      const local = onGitHubPages && path.startsWith('/') && !path.startsWith('//');
      const url = new URL(local ? '.' + path : path, document.baseURI);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function createEntry(translation) {
    const { id, title, description, scope } = translation;
    const item = tabTemplate.content.firstElementChild.cloneNode(true);
    const tab = item.querySelector('button');
    const panel = cardTemplate.content.firstElementChild.cloneNode(true);
    tab.id = 'tab-' + id;
    panel.id = 'panel-' + id;
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('aria-labelledby', tab.id);

    tab.querySelector('.menu__title').textContent = title;
    tab.querySelector('.menu__sub').textContent = scope;
    panel.querySelector('.preview__title').textContent = title;
    panel.querySelector('.preview__desc').textContent = description;
    if (scope && scope !== 'Полный перевод') {
      const tag = document.createElement('li');
      tag.textContent = scope;
      panel.querySelector('.tags').append(tag);
    }

    const media = panel.querySelector('.preview__media');
    const cover = webUrl(translation.cover_path);
    if (cover) {
      const image = media.querySelector('img');
      image.alt = title;
      image.addEventListener('error', () => media.remove(), { once: true });
      image.src = cover;
    } else {
      media.remove();
    }

    const link = panel.querySelector('.btn');
    const page = webUrl(translation.page_path);
    const destination = page || webUrl(translation.release_url);
    if (destination) {
      link.href = destination;
      if (!page) link.textContent = 'К релизу';
    } else {
      link.parentElement.remove();
    }

    const keywords = [title, scope].join(' ').toLowerCase();
    const range = scope?.match(/^глав[аы]\s+(\d+)(?:\s*[-–—]\s*(\d+))?$/i);
    const entry = { id, item, tab, panel, keywords, range };
    tab.addEventListener('click', () => selectEntry(entry));
    return entry;
  }

  function matchesTerm({ keywords, range }, term) {
    if (range && term === 'глава') return true;
    if (range && /^\d+$/.test(term)) {
      const number = Number(term);
      return number >= Number(range[1]) && number <= Number(range[2] ?? range[1]);
    }
    return keywords.includes(term);
  }

  function filterEntries(preferredId) {
    const terms = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    matches = entries.filter(entry => terms.every(term => matchesTerm(entry, term)));
    menu.replaceChildren(...matches.map(entry => entry.item));
    menu.hidden = matches.length === 0;
    menu.scrollTop = 0;
    selectEntry(matches.find(entry => entry.id === preferredId) ?? matches[0] ?? null);
    showStatus(matches.length ? '' : 'По вашему запросу ничего не найдено.');
  }

  menu.addEventListener('keydown', event => {
    const index = matches.indexOf(selected);
    let nextIndex;
    switch (event.key) {
      case 'ArrowUp':
        nextIndex = (index + matches.length - 1) % matches.length;
        break;
      case 'ArrowDown':
        nextIndex = (index + 1) % matches.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = matches.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectEntry(matches[nextIndex]);
    selected.tab.focus();
  });

  let requestNumber = 0;
  async function loadTranslations() {
    const request = ++requestNumber;
    if (!entries.length) showStatus('Загрузка переводов…');
    const slow = setTimeout(() => {
      if (request === requestNumber && !entries.length) {
        showStatus('Сервер запускается. Загрузка переводов может занять около минуты…');
      }
    }, 5000);
    try {
      const response = await fetch(serverOrigin + '/api/translations');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const translations = await response.json();
      if (request !== requestNumber) return;
      const previousId = selected?.id;
      const menuFocused = menu.contains(document.activeElement);
      entries = translations.map(createEntry);
      preview.replaceChildren(feedback, ...entries.map(entry => entry.panel));
      search.disabled = !entries.length;
      if (!entries.length) {
        matches = [];
        selectEntry(null);
        menu.replaceChildren();
        menu.hidden = true;
        showStatus('В каталоге пока нет переводов.');
        return;
      }
      filterEntries(previousId);
      if (menuFocused) selected?.tab.focus();
    } catch {
      if (request !== requestNumber) return;
      showStatus('Не удалось загрузить переводы. Попробуйте ещё раз.', true);
    } finally {
      clearTimeout(slow);
    }
  }

  retry.addEventListener('click', loadTranslations);
  search.addEventListener('input', () => filterEntries());
  if (onGitHubPages) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadTranslations();
    });
  } else if ('BroadcastChannel' in window) {
    const changes = new BroadcastChannel('dumpycats-catalog');
    changes.addEventListener('message', loadTranslations);
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted) loadTranslations();
  });
  loadTranslations();
})();
