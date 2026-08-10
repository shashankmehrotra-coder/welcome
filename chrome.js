/* ---------------------------------------------------------------------
   chrome.js: the only interface on the page.

   Browsers refuse to start audio before the user has interacted, with no
   exception, so the page is silent on load and the first click, key,
   scroll or touch starts it. The glyph appears only after a stretch of
   stillness, so someone watching is never shown a control, and someone
   wondering why it is silent gets an answer.

   The soundtrack is reached through window.PEVMusic, which music.js
   defines at the end of its IIFE. That is the only entry point it has:
   everything else in that file is private, and its four slider bindings
   are inert here because this page has no sliders.
   --------------------------------------------------------------------- */
(function () {
  var btn = document.getElementById('snd');
  if (!btn) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var IDLE_MS = 10000;
  var KEY = 'welcome.sound';
  var started = false, idleTimer = null;

  // localStorage throws rather than returning null in some privacy modes,
  // so a page that cannot remember the choice still has to play
  function remembered() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function remember(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* nothing to do */ }
  }

  // default on: the user asked for sound, the browser is what withholds it
  var wanted = remembered() !== 'off';

  function paint() {
    btn.classList.toggle('off', !(wanted && started));
    btn.setAttribute('aria-pressed', wanted && started ? 'true' : 'false');
  }

  function start() {
    if (started || !wanted || !window.PEVMusic) return;
    window.PEVMusic.start();
    started = true;
    paint();
  }

  function stop() {
    if (!started || !window.PEVMusic) return;
    window.PEVMusic.stop();
    started = false;
    paint();
  }

  function showGlyph() { btn.classList.add('show'); }
  function armIdle() {
    btn.classList.remove('show');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(showGlyph, IDLE_MS);
  }

  function onInteract(e) {
    // the glyph owns its own clicks. Without this, pressing it to stop the
    // sound would first start it, because pointerdown reaches the window
    // before the button's click handler runs.
    if (e && e.target && e.target.closest && e.target.closest('#snd')) return;
    start();
    armIdle();
  }

  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, onInteract, { passive: true });
  });
  window.addEventListener('pointermove', armIdle, { passive: true });

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (started) { wanted = false; stop(); }
    else { wanted = true; start(); }
    remember(wanted ? 'on' : 'off');
    showGlyph();
  });

  armIdle();
  paint();
})();
