/* mehrotra.tech, generative soundtrack for the front door.

   The register is a dry garden rather than an ambient synth record: a
   plucked string in a Japanese mode, water falling into a pool, wind
   through the planting, and once in a while a bamboo knock. Everything is
   synthesized live, nothing is sampled, nothing loops.

   Why it does not sound like the version this replaced. That one led with
   a sawtooth pad, a sine lead and a feedback delay, which is the sound of
   a synthesizer no matter what notes it plays. Three changes carry almost
   all of the difference:

     1. The melody is a real plucked string, Karplus-Strong, rendered into
        a buffer per note. A noise burst circulating through a short
        delay with a damping filter IS a string: the attack is broadband,
        the harmonics decay at different rates, and no oscillator can
        imitate it convincingly.
     2. The modes are Japanese pentatonics, hirajoshi, in-sen, yo, kumoi.
        Their semitone steps are what make a phrase read as a koto line
        rather than as generic ambient major-pentatonic wash.
     3. The bed is noise shaped into water and wind, not oscillators. Both
        are aperiodic, so the ear stops hearing a machine holding a chord.

   Mood follows the animation through window.PEV.family, set by engine.js
   on every scene change.

   The page has no knobs, only the sound button, so the four control
   bindings are guarded. A missing control must be inert, never an
   exception: one throw here would stop the soundtrack entirely.

   Entry point for chrome.js: window.PEVMusic.start() and .stop().      */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;

  var ctx = null, master, air, verbIn, bassOsc, bassGain, windGain, windBp;
  var running = false, vol = 0.5, density = 0.5, bright = 0.5;
  var timers = [], deg = 2, lastFam = '';

  // Japanese pentatonics. The half steps are the point: hirajoshi's 0,2,3
  // and in-sen's 0,1 are what stop a phrase sounding like a folk tune.
  var MOODS = {
    map:     { root: 174.61, scale: [0, 2, 3, 7, 9],  pace: 11000, damp: 0.42 }, // kumoi, settled
    ode:     { root: 146.83, scale: [0, 1, 5, 7, 10], pace: 13000, damp: 0.34 }, // in-sen, austere
    curve:   { root: 164.81, scale: [0, 2, 3, 7, 8],  pace: 12000, damp: 0.40 }, // hirajoshi, wistful
    field:   { root: 155.56, scale: [0, 2, 5, 7, 9],  pace: 12500, damp: 0.46 }, // yo, open
    growth:  { root: 130.81, scale: [0, 2, 5, 7, 9],  pace: 11500, damp: 0.50 }, // yo low, green
    wavefam: { root: 138.59, scale: [0, 2, 3, 7, 8],  pace: 14000, damp: 0.32 }, // hirajoshi, dusky
    sea:     { root: 123.47, scale: [0, 2, 3, 7, 9],  pace: 15000, damp: 0.44 }, // kumoi low, tidal
  };
  function mood() { return MOODS[(window.PEV && window.PEV.family) || 'map']; }
  function freqOf(m, degree, oct) {
    var n = m.scale.length, d = ((degree % n) + n) % n;
    return m.root * Math.pow(2, (m.scale[d] + 12 * (oct + Math.floor(degree / n))) / 12);
  }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---- Karplus-Strong: a plucked string, rendered per note ------------
     A burst of noise is pushed round a delay line one period long. Each
     lap it is averaged with its neighbour, which is a one-pole lowpass,
     so high partials die first and low ones ring on. That uneven decay is
     the whole character of a plucked string. `damp` sets how bright the
     pluck stays: low is a soft felt-covered note, high is closer to a
     koto's nail.                                                        */
  function pluckBuffer(freq, seconds, damp) {
    var sr = ctx.sampleRate;
    var len = Math.max(1, Math.floor(sr * seconds));
    var buf = ctx.createBuffer(1, len, sr);
    var out = buf.getChannelData(0);
    var N = Math.max(2, Math.round(sr / freq));
    var line = new Float32Array(N);
    // a soft-edged burst: pure white gives a click, a windowed one plucks
    for (var i = 0; i < N; i++) {
      line[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / N);
    }
    var blend = 0.5 + damp * 0.48;   // toward 0.5 is dark, toward 1 is bright
    var decay = 0.9965;
    var idx = 0, prev = 0;
    for (i = 0; i < len; i++) {
      var cur = line[idx];
      var filtered = (cur * blend + prev * (1 - blend)) * decay;
      prev = cur;
      line[idx] = filtered;
      idx = (idx + 1) % N;
      out[i] = filtered;
    }
    // ease the tail to nothing so a stopped note never clicks
    var tail = Math.floor(sr * 0.35);
    for (i = 0; i < tail; i++) {
      out[len - 1 - i] *= i / tail;
    }
    return buf;
  }

  function impulse(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
    }
    return buf;
  }

  // brown-ish noise: integrated white, so it leans low and reads as wind
  // or water rather than as hiss
  function noiseBuffer(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function boot() {
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = Math.pow(vol, 1.5) * 0.9;
    master.connect(ctx.destination);

    // one shared room. A long soft tail is what makes separate sounds feel
    // like they are in the same garden.
    var verb = ctx.createConvolver(); verb.buffer = impulse(4.5);
    var wet = ctx.createGain(); wet.gain.value = 0.5;
    verbIn = ctx.createGain(); verbIn.gain.value = 1;
    verbIn.connect(verb); verb.connect(wet); wet.connect(master);

    air = ctx.createGain(); air.gain.value = 1;
    air.connect(master); air.connect(verbIn);

    // a low drone, felt more than heard, retuned when the family changes
    bassOsc = ctx.createOscillator(); bassOsc.type = 'sine';
    bassOsc.frequency.value = mood().root / 2;
    bassGain = ctx.createGain(); bassGain.gain.value = 0.03;
    bassOsc.connect(bassGain); bassGain.connect(master); bassOsc.start();

    // wind: brown noise through a bandpass that wanders. Two slow LFOs at
    // unrelated rates, so it never settles into an audible cycle.
    var wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(8); wind.loop = true;
    windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass'; windBp.frequency.value = 420; windBp.Q.value = 0.9;
    var l1 = ctx.createOscillator(); l1.frequency.value = 0.031;
    var a1 = ctx.createGain(); a1.gain.value = 210;
    var l2 = ctx.createOscillator(); l2.frequency.value = 0.017;
    var a2 = ctx.createGain(); a2.gain.value = 120;
    l1.connect(a1); a1.connect(windBp.frequency); l1.start();
    l2.connect(a2); a2.connect(windBp.frequency); l2.start();
    windGain = ctx.createGain(); windGain.gain.value = 0.055;
    // gusts: a third LFO on amplitude, so the wind swells and drops
    var l3 = ctx.createOscillator(); l3.frequency.value = 0.023;
    var a3 = ctx.createGain(); a3.gain.value = 0.03;
    l3.connect(a3); a3.connect(windGain.gain); l3.start();
    wind.connect(windBp); windBp.connect(windGain); windGain.connect(air);
    wind.start();
  }

  function retune() {
    var fam = (window.PEV && window.PEV.family) || 'map';
    if (fam === lastFam || !ctx) return;
    lastFam = fam;
    bassOsc.frequency.setTargetAtTime(mood().root / 2, ctx.currentTime, 4);
  }

  /* ---- the plucked line ---------------------------------------------- */
  function note() {
    if (!running) return;
    retune();
    var m = mood(), t = ctx.currentTime;

    // a walk that mostly steps and occasionally leaps, then eventually
    // falls back toward the centre of the range instead of wandering off
    deg += [-2, -1, -1, 0, 1, 1, 2, 3][(Math.random() * 8) | 0];
    if (deg > 11) deg -= 5;
    if (deg < -3) deg += 5;

    var oct = Math.random() < 0.22 ? 2 : 1;
    var f = freqOf(m, deg, oct);
    var dur = rnd(2.6, 4.4);

    var src = ctx.createBufferSource();
    src.buffer = pluckBuffer(f, dur, m.damp);
    var g = ctx.createGain();
    g.gain.value = rnd(0.1, 0.2);
    src.connect(g);
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = rnd(-0.5, 0.5);
      g.connect(p); p.connect(air);
    } else { g.connect(air); }
    src.start(t);
    src.stop(t + dur + 0.1);

    // a grace note just behind the main one, the way a koto is often
    // played. Rare enough to stay an ornament.
    if (Math.random() < 0.2) {
      var f2 = freqOf(m, deg + (Math.random() < 0.5 ? -1 : 1), oct);
      var s2 = ctx.createBufferSource();
      s2.buffer = pluckBuffer(f2, dur * 0.6, m.damp * 0.9);
      var g2 = ctx.createGain(); g2.gain.value = 0.07;
      s2.connect(g2); g2.connect(air);
      s2.start(t + rnd(0.09, 0.19));
      s2.stop(t + dur);
    }

    // long gaps. Silence is most of this piece.
    later(note, (m.pace * rnd(0.45, 1.25)) * (1.25 - density * 0.5));
  }

  /* ---- water: single drops into a pool -------------------------------
     A drop is a fast downward pitch sweep, which is the resonance of the
     cavity closing behind the splash. That sweep is the whole illusion; a
     flat sine at the same pitch sounds like a synth blip.               */
  function drop() {
    if (!running) return;
    var t = ctx.currentTime;
    var f0 = rnd(700, 1500);

    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + 0.11);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(rnd(0.05, 0.11), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    o.connect(g);

    // the plink of the surface breaking, under the pitch sweep
    var nz = ctx.createBufferSource(); nz.buffer = noiseBuffer(0.06);
    var nbp = ctx.createBiquadFilter();
    nbp.type = 'bandpass'; nbp.frequency.value = f0 * 1.6; nbp.Q.value = 7;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.05, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    nz.connect(nbp); nbp.connect(ng);

    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = rnd(-0.7, 0.7);
      g.connect(p); ng.connect(p); p.connect(air);
    } else { g.connect(air); ng.connect(air); }

    o.start(t); o.stop(t + 0.3);
    nz.start(t); nz.stop(t + 0.08);

    // drops cluster: two or three close together, then a long wait
    later(drop, Math.random() < 0.42 ? rnd(280, 700) : rnd(3400, 9000));
  }

  /* ---- shishi-odoshi: the bamboo tips, empties and knocks the stone --- */
  function knock() {
    if (!running) return;
    var t = ctx.currentTime;

    // the body of the bamboo, a low pitched thunk
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(rnd(150, 210), t);
    o.frequency.exponentialRampToValueAtTime(rnd(80, 110), t + 0.09);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g); g.connect(air);

    // the wooden crack of the strike itself
    var nz = ctx.createBufferSource(); nz.buffer = noiseBuffer(0.12);
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = rnd(900, 1400); bp.Q.value = 3;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.1, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    nz.connect(bp); bp.connect(ng); ng.connect(air);

    o.start(t); o.stop(t + 0.6);
    nz.start(t); nz.stop(t + 0.16);

    later(knock, rnd(38000, 95000));
  }

  function setRunning(on) {
    running = on;
    var play = document.getElementById('pev-play');
    if (play) play.textContent = on ? '❚❚ sound' : '▶ sound';
    if (on) {
      if (!ctx) boot();
      ctx.resume();
      note();
      later(drop, rnd(600, 2600));
      later(knock, rnd(12000, 30000));
    } else {
      timers.forEach(clearTimeout); timers = [];
      if (ctx) ctx.suspend();
    }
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
    if (master) master.gain.setTargetAtTime(Math.pow(vol, 1.5) * 0.9, ctx.currentTime, 0.1);
  });
  bind('pev-density', 'input', function (e) { density = +e.target.value; });
  bind('pev-bright', 'input', function (e) {
    bright = +e.target.value;
    if (!ctx) return;
    windGain.gain.setTargetAtTime(0.03 + bright * 0.06, ctx.currentTime, 0.2);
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
