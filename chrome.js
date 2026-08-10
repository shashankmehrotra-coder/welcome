/* ---------------------------------------------------------------------
   chrome.js: the only interface on the page.

   Browsers refuse to start audio before the user has interacted, with no
   exception, so the page is silent on load and the first click, key,
   scroll or touch starts it. The button is always visible and says which
   state it is in, muted or playing, so someone who wants silence can find
   it immediately and someone wondering whether the page has sound can see
   that it does.

   It used to appear only after ten seconds of stillness, which meant most
   visitors never saw it at all.

   The soundtrack is reached through window.PEVMusic, which music.js
   defines at the end of its IIFE. That is the only entry point it has:
   everything else in that file is private, and its four slider bindings
   are inert here because this page has no sliders.
   --------------------------------------------------------------------- */
(function () {
  var btn = document.getElementById('snd');
  if (!btn) return;

  var KEY = 'welcome.sound';
  var started = false;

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
    var on = wanted && started;
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    // the label has to describe the ACTION, not the state, or a screen
    // reader announces the opposite of what pressing it will do
    btn.setAttribute('aria-label', on ? 'Mute sound' : 'Play sound');
    btn.title = on ? 'Mute' : 'Play sound';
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

  function onInteract(e) {
    // the button owns its own clicks. Without this, pressing it to stop the
    // sound would first start it, because pointerdown reaches the window
    // before the button's click handler runs.
    if (e && e.target && e.target.closest && e.target.closest('#snd')) return;
    start();
  }

  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, onInteract, { passive: true });
  });

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (started) { wanted = false; stop(); }
    else { wanted = true; start(); }
    remember(wanted ? 'on' : 'off');
  });

  paint();
})();
