(function () {
  'use strict';

  const link = document.querySelector('.translation-detail__actions a[download]');
  if (!link) return;

  const isAndroid = navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent);
  // В режиме настольного сайта iPad может представляться как Mac.
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 0);

  if (isIOS) {
    const notice = document.createElement('p');
    notice.className = 'preview__desc';
    notice.textContent = 'На iPhone и iPad установить APK нельзя. Порт предназначен для Android.';
    link.replaceWith(notice);
    return;
  }

  if (!isAndroid) return;

  link.textContent = 'Скачать APK-порт';
  if (link.dataset.apk) {
    link.href = link.dataset.apk;
    link.download = '';
    return;
  }

  const game = document.querySelector('h1').textContent.trim();
  const text = `DumpyCats — ${game}\n\nЭто тестовый файл для проверки скачивания на Android.\nAPK-порт игры пока недоступен.\n`;
  link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
  link.download = 'APK-порт.txt';
  link.title = 'Тестовый файл «APK-порт.txt»';
})();
