(function () {
  'use strict';

  const videos = document.querySelector('.about__video');
  if (!videos || !('ResizeObserver' in window)) return;

  const players = new Set(videos.querySelectorAll('iframe'));
  const previews = new Map();

  // При разной плотности пикселей Chrome сдвигает касание внутри стороннего iframe.
  function showPreview(player) {
    if (previews.has(player) || player === document.activeElement) return;
    const url = new URL(player.src);
    const id = url.pathname.split('/').pop();
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'video-card__play';
    preview.setAttribute('aria-label', 'Смотреть видео: ' + player.title);

    const image = document.createElement('img');
    image.alt = '';
    image.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    preview.append(image);
    preview.addEventListener('click', () => {
      players.delete(player);
      previews.delete(player);
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('playsinline', '1');
      player.src = url.href;
      preview.replaceWith(player);
      player.focus({ preventScroll: true });
    });
    previews.set(player, preview);
    player.replaceWith(preview);
  }

  const observer = new ResizeObserver(([entry]) => {
    const pixels = entry.devicePixelContentBoxSize?.[0]?.inlineSize;
    if (!pixels) return;

    const scale = entry.contentRect.width * window.devicePixelRatio / pixels;
    const needsScaling = scale > 1.01;
    document.body.classList.toggle('scale-videos', needsScaling);
    if (needsScaling) {
      videos.style.setProperty('--player-scale', scale);
      players.forEach(showPreview);
    } else {
      videos.style.removeProperty('--player-scale');
      for (const [player, preview] of previews) preview.replaceWith(player);
      previews.clear();
    }
  });

  function observeFrames() {
    observer.disconnect();
    observer.observe(videos);
    const resolution = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', observeFrames, { once: true });
  }

  observeFrames();
})();
