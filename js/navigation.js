(function () {
  'use strict';

  const header = document.querySelector('.header__inner');
  const navigation = header.querySelector('.header__nav');
  const mobileLayout = window.matchMedia('(max-width: 960px)');

  const themeKey = 'dumpycats-theme';
  const themeButton = document.createElement('button');
  themeButton.type = 'button';
  themeButton.className = 'theme-toggle';
  themeButton.setAttribute('aria-label', 'Светлая тема');

  function applyTheme(light) {
    document.body.classList.toggle('light-theme', light);
    themeButton.setAttribute('aria-pressed', String(light));
    themeButton.title = light ? 'Включить тёмную тему' : 'Включить светлую тему';
  }

  function restoreTheme() {
    try {
      applyTheme(localStorage.getItem(themeKey) === 'light');
    } catch {
      applyTheme(document.body.classList.contains('light-theme'));
    }
  }

  restoreTheme();
  themeButton.addEventListener('click', () => {
    const light = !document.body.classList.contains('light-theme');
    applyTheme(light);
    try {
      localStorage.setItem(themeKey, light ? 'light' : 'dark');
    } catch {
      // При запрете хранилища переключатель работает на текущей странице.
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === themeKey || event.key === null) restoreTheme();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreTheme();
  });

  const toggle = document.createElement('button');
  const icon = document.createElement('span');

  navigation.id = 'site-navigation';
  toggle.type = 'button';
  toggle.className = 'nav-toggle';
  toggle.setAttribute('aria-label', 'Меню');
  toggle.setAttribute('aria-controls', navigation.id);
  toggle.setAttribute('aria-expanded', 'false');
  icon.className = 'nav-toggle__icon';
  icon.setAttribute('aria-hidden', 'true');
  toggle.append(icon);
  navigation.before(toggle);
  header.classList.add('header__inner--collapsible');

  function isOpen() {
    return toggle.getAttribute('aria-expanded') === 'true';
  }

  function closeMenu() {
    const focusInMenu = navigation.contains(document.activeElement);
    toggle.setAttribute('aria-expanded', 'false');
    if (mobileLayout.matches && focusInMenu) toggle.focus();
  }

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(!isOpen()));
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) closeMenu();
  });

  document.addEventListener('click', event => {
    if (!isOpen()) return;
    if (!header.contains(event.target) || event.target.closest('.header__nav a[href]')) {
      closeMenu();
    }
  });

  function updateLayout() {
    closeMenu();
    header.insertBefore(themeButton, mobileLayout.matches ? toggle : null);
  }

  updateLayout();
  mobileLayout.addEventListener('change', updateLayout);
})();
