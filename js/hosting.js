'use strict';

const onGitHubPages = location.origin === 'https://erss972.github.io';
const serverOrigin = onGitHubPages ? 'https://dumpycats-erss972.onrender.com' : location.origin;

// Сессия админки должна работать на том же домене, что и Express.
if (onGitHubPages && /\/admin(?:-login)?\.html$/.test(location.pathname)) {
  document.documentElement.hidden = true;
  location.replace(serverOrigin + '/admin.html' + location.hash);
}
