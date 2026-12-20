(function () {
  'use strict';

  const HOVER_FILE = './sounds/hover.mp3';
  const CLICK_FILE = './sounds/click.mp3';
  const HOVER_VOLUME = 0.6;
  const CLICK_VOLUME = 0.8;
  const SOUL_BUTTONS = '.btn, .menu__item';
  const TARGETS = SOUL_BUTTONS + ', .nav__link a, .nav-toggle, .theme-toggle, .footer-links a, .back-link';

  const NAV_DELAY = 150;
  const HOVER_THROTTLE = 40;

  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}

  if (location.protocol === 'file:') {
    console.warn('[sounds] Страница открыта через file:// — загрузка звуков может не работать. Запустите локальный сервер.');
  }

  let ctx = null;
  const buffers = {};
  const elements = {};
  let clickReady;
  let keepOsc = null;
  let lastHoverTime = 0;

  function closest(node, selector) {
    return node && node.closest ? node.closest(selector) : null;
  }

  // На iOS тихий осциллятор удерживает аудиосессию между кликами.
  function startKeepAlive() {
    if (keepOsc || !ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 40;
    gain.gain.value = 0.002;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    keepOsc = osc;
  }

  function stopKeepAlive() {
    if (!keepOsc) return;
    try { keepOsc.stop(); } catch (e) {}
    try { keepOsc.disconnect(); } catch (e) {}
    keepOsc = null;
  }

  function loadFallbackElement(name, url) {
    const el = new Audio();
    el.preload = 'auto';
    elements[name] = el;
    el.addEventListener('error', function () {
      delete elements[name];
      console.warn('[sounds] Не удалось загрузить ' + url + ' — проверьте путь и имя файла. Звук будет отключён.');
    }, { once: true });
    el.src = url;
    el.load();
  }

  function loadSound(name, url) {
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (data) {
        return new Promise(function (resolve, reject) {
          ctx.decodeAudioData(data, resolve, reject);
        });
      })
      .then(function (buf) { buffers[name] = buf; })
      .catch(function (err) {
        console.warn('[sounds] Ошибка загрузки/декодирования ' + url + ':', err, '— пробую через <audio>.');
        loadFallbackElement(name, url);
      });
  }

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      startKeepAlive();
      loadSound('hover', HOVER_FILE);
      clickReady = loadSound('click', CLICK_FILE);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    return ctx;
  }

  function playBuffer(buf, volume) {
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  function playElement(el, volume) {
    const copy = el.cloneNode();
    copy.volume = volume;
    copy.play().catch(function () {});
  }

  function play(name, volume) {
    if (!ctx || ctx.state !== 'running') return false;
    if (buffers[name]) { playBuffer(buffers[name], volume); return true; }
    if (elements[name]) { playElement(elements[name], volume); return true; }
    return false;
  }

  function hoverSound() {
    const now = Date.now();
    if (now - lastHoverTime < HOVER_THROTTLE) return;
    lastHoverTime = now;
    play('hover', HOVER_VOLUME);
  }

  // При первом быстром тапе декодирование может завершиться уже после клика.
  function clickSound() {
    const c = getCtx();
    if (!c) return false;
    if (play('click', CLICK_VOLUME)) return true;

    const deadline = performance.now() + NAV_DELAY;
    Promise.all([clickReady, c.resume()])
      .then(function () {
        if (performance.now() < deadline) play('click', CLICK_VOLUME);
      })
      .catch(function () {});
    return true;
  }

  const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'];

  function removeUnlockListeners() {
    UNLOCK_EVENTS.forEach(function (name) {
      window.removeEventListener(name, unlock, true);
    });
  }

  function unlock() {
    const c = getCtx();
    if (!c) { removeUnlockListeners(); return; }
    if (c.state === 'running') {
      removeUnlockListeners();
    } else {
      c.resume().then(function () {
        if (c.state === 'running') removeUnlockListeners();
      }).catch(function () {});
    }
  }

  UNLOCK_EVENTS.forEach(function (name) {
    window.addEventListener(name, unlock, { capture: true, passive: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) {
      stopKeepAlive();
    } else {
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      startKeepAlive();
    }
  });

  let hoverActive = false;
  let focusActive = false;

  function updateButtonClass() {
    if (!document.body) return;
    document.body.classList.toggle('has-button-hover', hoverActive || focusActive);
  }

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    hoverActive = !!closest(e.target, SOUL_BUTTONS);
    updateButtonClass();

    const el = closest(e.target, TARGETS);
    if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    hoverSound();
  });

  document.addEventListener('pointerout', function (e) {
    if (e.pointerType === 'touch') return;
    if (!e.relatedTarget) {
      hoverActive = false;
      updateButtonClass();
    }
  });

  document.addEventListener('pointercancel', function () {
    hoverActive = false;
    updateButtonClass();
  });

  document.addEventListener('focusin', function (e) {
    focusActive = !!closest(e.target, SOUL_BUTTONS);
    updateButtonClass();

    const el = closest(e.target, TARGETS);
    if (el && el.matches(':focus-visible')) hoverSound();
  });

  document.addEventListener('focusout', function () {
    focusActive = false;
    updateButtonClass();
  });

  document.addEventListener('click', function (e) {
    const el = closest(e.target, TARGETS);
    if (!el) return;

    const isNavigation =
      el.matches('a[href]') &&
      !e.defaultPrevented &&
      e.button === 0 &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey &&
      (!el.target || el.target === '_self') &&
      !el.hasAttribute('download') &&
      el.getAttribute('href').charAt(0) !== '#' &&
      !/^(javascript|mailto|tel):/i.test(el.getAttribute('href'));

    const willPlay = clickSound();

    if (isNavigation && willPlay) {
      e.preventDefault();
      const url = el.href;
      setTimeout(function () { window.location.href = url; }, NAV_DELAY);
    }
  });
})();
