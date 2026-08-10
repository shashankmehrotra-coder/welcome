/* mehrotra.tech, generative ambient soundtrack.
   Ported from peaceful-easy-viewing/music.js. Mood follows the animation
   through window.PEV.family, which engine.js sets on every scene change.
   Layers: a sub-bass drone, a chord progression pad, a random-walk
   melody with echo, and a breathing band of air. All synthesized live.

   The front door has no knobs, only a sound glyph, so volume, density
   and brightness stay at their midpoints and the four control bindings
   below are guarded. A missing control must be inert, never an
   exception: one throw here would stop the soundtrack entirely.

   Entry point for chrome.js: window.PEVMusic.start() and .stop().     */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ctx = null, master, filter, wet, delSend, airGain, bassOsc, bassGain;
  var running = false, vol = 0.5, density = 0.5, bright = 0.5;
  var timers = [], step = 0, deg = 2, lastFam = '';

  var MOODS = {
    map:     { root: 220.00, scale: [0, 2, 4, 7, 9],  pace: 6000 },  // A major pent — warm
    ode:     { root: 164.81, scale: [0, 3, 5, 7, 10], pace: 8000 },  // E minor pent — deep
    curve:   { root: 246.94, scale: [0, 2, 3, 7, 9],  pace: 6500 },  // B dorian pent — wistful
    field:   { root: 196.00, scale: [0, 2, 5, 7, 10], pace: 7000 },  // G egyptian — open
    growth:  { root: 174.61, scale: [0, 2, 4, 7, 9],  pace: 5500 },  // F major pent — green
    wavefam: { root: 207.65, scale: [0, 3, 5, 8, 10], pace: 8500 },  // Ab hirajoshi-ish — dusky
    sea:     { root: 146.83, scale: [0, 2, 5, 7, 9],  pace: 9000 },  // D ritusen — tidal
  };
  var PROG = [0, 3, 4, 1]; // chord roots walk this loop, scale degrees
  function mood() { return MOODS[(window.PEV && window.PEV.family) || 'map']; }
  function freqOf(m, degree, oct) {
    var n = m.scale.length, d = ((degree % n) + n) % n;
    return m.root * Math.pow(2, (m.scale[d] + 12 * (oct + Math.floor(degree / n))) / 12);
  }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function impulse(seconds) {
    var len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  function boot() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = Math.pow(vol, 1.5);
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 500 + bright * bright * 7500;

    var verb = ctx.createConvolver(); verb.buffer = impulse(3.4);
    wet = ctx.createGain(); wet.gain.value = 0.35 + bright * 0.3;
    var dry = ctx.createGain(); dry.gain.value = 0.55;
    filter.connect(dry); dry.connect(master);
    filter.connect(verb); verb.connect(wet); wet.connect(master);

    // echo for the melody — dotted-ish repeat with feedback
    var del = ctx.createDelay(2); del.delayTime.value = 0.44;
    var fb = ctx.createGain(); fb.gain.value = 0.38;
    del.connect(fb); fb.connect(del); del.connect(filter);
    delSend = del;

    // sub-bass drone, retuned when the scene family changes
    bassOsc = ctx.createOscillator(); bassOsc.type = 'sine';
    bassOsc.frequency.value = mood().root / 2;
    bassGain = ctx.createGain(); bassGain.gain.value = 0.055;
    bassOsc.connect(bassGain); bassGain.connect(filter); bassOsc.start();

    // a band of air, slowly breathing
    var nLen = ctx.sampleRate * 4, nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    var nd = nBuf.getChannelData(0);
    for (var i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
    var noise = ctx.createBufferSource(); noise.buffer = nBuf; noise.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 1.6;
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    var lfoAmt = ctx.createGain(); lfoAmt.gain.value = 260;
    lfo.connect(lfoAmt); lfoAmt.connect(bp.frequency); lfo.start();
    airGain = ctx.createGain(); airGain.gain.value = 0.012 + bright * 0.02;
    noise.connect(bp); bp.connect(airGain); airGain.connect(filter); noise.start();

    master.connect(ctx.destination);
  }

  function retune() { // called when the animation changes family
    var fam = (window.PEV && window.PEV.family) || 'map';
    if (fam === lastFam || !ctx) return;
    lastFam = fam;
    bassOsc.frequency.setTargetAtTime(mood().root / 2, ctx.currentTime, 2.5);
  }

  function pad() {
    if (!running) return;
    retune();
    var m = mood(), t = ctx.currentTime, hold = m.pace / 1000;
    var base = PROG[step++ % PROG.length];
    var voices = [[base, 0], [base + 2, 0], [base + 4, 1]];
    if (density > 0.65) voices.push([base + 1, 1]); // richer when dense
    voices.forEach(function (v, i) {
      var o = ctx.createOscillator(); o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.value = freqOf(m, v[0], v[1]) * (1 + (i - 1) * 0.0022);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.028 : 0.045, t + 3.2);
      g.gain.linearRampToValueAtTime(0.0001, t + hold + 4);
      o.connect(g); g.connect(filter);
      o.start(t); o.stop(t + hold + 5);
    });
    later(pad, m.pace * (0.9 + Math.random() * 0.3));
  }

  function melody() {
    if (!running) return;
    var m = mood(), t = ctx.currentTime;
    // random walk over the scale — contour, not dice rolls
    deg += [(-2), -1, -1, 1, 1, 1, 2][(Math.random() * 7) | 0];
    if (deg < 0) deg += m.scale.length; if (deg > 9) deg -= m.scale.length;
    var oct = 1 + (bright > 0.55 ? 1 : 0) + (Math.random() < 0.15 ? 1 : 0);
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.value = freqOf(m, deg, oct);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4 + Math.random());
    o.connect(g);
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7;
      g.connect(p); p.connect(filter); p.connect(delSend);
    } else { g.connect(filter); g.connect(delSend); }
    o.start(t); o.stop(t + 3);
    // density: ~4.2s apart at 0 → a flowing ~300ms stream at 1
    later(melody, (4200 - density * 3900) * (0.6 + Math.random() * 0.8));
  }

  function setRunning(on) {
    running = on;
    var play = document.getElementById('pev-play');
    if (play) play.textContent = on ? '❚❚ sound' : '▶ sound';
    if (on) { if (!ctx) boot(); ctx.resume(); pad(); melody(); }
    else { timers.forEach(clearTimeout); timers = []; if (ctx) ctx.suspend(); }
  }

  // bind(id, event, handler): no-op when the control is absent, which is
  // the normal case on this page
  function bind(id, ev, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener(ev, fn);
  }

  bind('pev-play', 'click', function () { setRunning(!running); });
  bind('pev-vol', 'input', function (e) {
    vol = +e.target.value;
    if (master) master.gain.setTargetAtTime(Math.pow(vol, 1.5), ctx.currentTime, 0.1);
  });
  bind('pev-density', 'input', function (e) { density = +e.target.value; });
  bind('pev-bright', 'input', function (e) {
    bright = +e.target.value;
    if (!ctx) return;
    filter.frequency.setTargetAtTime(500 + bright * bright * 7500, ctx.currentTime, 0.15);
    wet.gain.setTargetAtTime(0.35 + bright * 0.3, ctx.currentTime, 0.15);
    airGain.gain.setTargetAtTime(0.012 + bright * 0.02, ctx.currentTime, 0.15);
  });

  setInterval(retune, 1500); // follow the animation as scenes morph

  // the page's only handle on the soundtrack. start() is safe to call
  // repeatedly; the browser will not let ctx.resume() take effect until
  // the call sits inside a real user gesture, which is where chrome.js
  // puts it.
  window.PEVMusic = {
    start: function () { if (!running) setRunning(true); },
    stop: function () { if (running) setRunning(false); },
    isRunning: function () { return running; },
  };
})();
