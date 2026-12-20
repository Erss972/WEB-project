(function () {
  'use strict';

  const videos = document.querySelector('.about__video');
  if (!videos || !('ResizeObserver' in window)) return;

  const observer = new ResizeObserver(([entry]) => {
    const pixels = entry.devicePixelContentBoxSize?.[0]?.inlineSize;
    if (!pixels) return;

    // В эмуляторе Chrome плотность пикселей iframe может отличаться от плотности страницы.
    const scale = entry.contentRect.width * window.devicePixelRatio / pixels;
    const needsScaling = scale > 1.01;
    document.body.classList.toggle('scale-videos', needsScaling);
    if (needsScaling) {
      videos.style.setProperty('--player-scale', scale);
    } else {
      videos.style.removeProperty('--player-scale');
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
