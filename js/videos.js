(function () {
  'use strict';

  const youtube = 'https://www.youtube.com';
  const players = [...document.querySelectorAll('.video-card__frame iframe[data-src]')];

  function requestSize(player) {
    player.contentWindow.postMessage('{"event":"listening"}', youtube);
  }

  window.addEventListener('message', event => {
    if (event.origin !== youtube) return;
    const player = players.find(frame => frame.contentWindow === event.source);
    if (!player) return;

    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    const size = message?.info?.size;
    if (message?.event !== 'initialDelivery' || !size?.width || !size.height) return;

    // При эмуляции телефона Chrome иногда даёт YouTube меньшую область, чем сам iframe.
    const scaleX = player.clientWidth / size.width;
    const scaleY = player.clientHeight / size.height;
    if (Math.abs(scaleX - scaleY) > 0.05) return;
    if (scaleX > 1.02 && scaleY > 1.02) {
      player.style.setProperty('--player-size', Math.ceil(Math.max(scaleX, scaleY) * 100) + '%');
    } else {
      player.style.removeProperty('--player-size');
    }
  });

  for (const player of players) {
    const url = new URL(player.dataset.src);
    if (location.protocol !== 'file:') {
      url.searchParams.set('enablejsapi', '1');
      url.searchParams.set('origin', location.origin);
      player.addEventListener('load', () => requestSize(player));
    }
    player.src = url.href;
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => players.forEach(requestSize), 200);
  });
})();
