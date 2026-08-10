/* ---------------------------------------------------------------------
   mehrotra.tech, the front door's full-bleed art engine.

   Six small mathematical scenes share one canvas behind the whole page.
   Each paints points across a shared coordinate frame; a gentle
   per-frame fade means the previous scene dissolves into the next, so
   the morph is the mechanism, not an effect. A shuffled playlist
   advances every 30s and never repeats a scene back to back.

   Debug/preview a scene: https://mehrotra.tech/?scene=superformula
   Tune overall intensity: CANVAS opacity in index.html + QUIET below.
   --------------------------------------------------------------------- */
(function () {
  var c = document.getElementById('drift');
  if (!c) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  var ctx = c.getContext('2d');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // standalone: the figure owns the whole screen
  var CX = c.width / 2, CY = c.height * 0.47, SC = Math.min(c.width, c.height) * 0.30;

  var TAU = Math.PI * 2, GA = Math.PI * (3 - Math.sqrt(5)); // golden angle

  // Everything breathes under a tide: a slow swell of presence and
  // retreat, with a rare, brief lift — the splash. Never loud.
  var QUIET = 0.72;               // master intensity (was effectively 1.0)
  var swellUntil = 0, nextSwell = 12000 + Math.random() * 60000;
  function tide(t) {
    var base = 0.86 + 0.14 * Math.sin(t * 7e-6);           // ~15-min breath
    var lift = 1;
    if (t > nextSwell) { swellUntil = t + 9000; nextSwell = t + 150000 + Math.random() * 180000; }
    if (t < swellUntil) {
      var k = 1 - Math.abs((swellUntil - t) / 9000 * 2 - 1); // ease in/out
      lift = 1 + 0.55 * k;
    }
    return QUIET * base * lift;
  }
  // The viewport itself is alive: the figure's center wanders the pane,
  // its scale breathes unevenly, and a slow sinusoidal warp bends every
  // piece out of its square/circular frame. Recomputed once per frame.
  var fCX = CX, fCY = CY, fSX = SC, fSY = SC, fCos = 1, fSin = 0, wp1 = 0, wp2 = 0;
  var WARP = 0.05; // gentle — a strong or fast-moving warp smears fine structure
  // the fade region is the whole canvas. It used to be a square of side
  // SC*5.2 centred on the figure, inherited from the left-pane original
  // where the canvas was the pane. Full-bleed that square is TALLER than
  // the viewport and NARROWER than it: about a third of the pixels it
  // touched were off-screen, while strips down both edges were never
  // painted at all and showed the page background through a still
  // transparent canvas, which read as a seam. 438px per side at 2560x1080.
  // Covering the canvas instead fixes the seam and touches fewer pixels.
  // Snap it fully opaque background color ONCE: fading a transparent
  // canvas toward opaque stalls partway in 8-bit alpha and renders as a
  // pale disc, whereas fading an already-opaque region converges to bg.
  var FR = [0, 0, c.width, c.height], fc = 0;
  ctx.fillStyle = '#0d0d0c'; ctx.fillRect(FR[0], FR[1], FR[2], FR[3]);
  function frameTransform(t) {
    fCX = CX + (0.28 * Math.sin(t * 2.1e-5) + 0.15 * Math.sin(t * 0.9e-5 + 2.4)) * SC;
    fCY = CY + (0.20 * Math.sin(t * 1.6e-5 + 1.1) + 0.28 * Math.sin(t * 0.6e-5 + 4)) * SC;
    var br = 1 + 0.14 * Math.sin(t * 1.4e-5 + 0.7);
    fSX = SC * br * (1 + 0.10 * Math.sin(t * 1.9e-5));
    fSY = SC * br * (1 - 0.10 * Math.sin(t * 1.9e-5));
    var rot = 0.16 * Math.sin(t * 1.1e-5 + 3);
    fCos = Math.cos(rot); fSin = Math.sin(rot);
    wp1 = t * 0.9e-5; wp2 = t * 0.7e-5 + 1.3; // slow, so trails stay aligned
  }
  // Color by POSITION, not by time: the family ramp is wrapped around
  // the figure as an angular gradient (12 interpolated stops), so each
  // region of the figure holds its own stable hue — all four tones are
  // visible at once and never wash into each other. The whole wheel
  // rotates once every ~4 minutes so the mapping stays alive.
  var pal12 = [], palIdx = -1, INV_TAU = 1 / TAU, rotOff = 0;
  // NO interpolation — blended stops are what made hues bleed. Six flat,
  // hard-edged bands: adjacent regions jump to a clearly different color.
  function buildPal(cols, alpha, t) {
    pal12.length = 0;
    for (var k = 0; k < 6; k++) pal12.push('rgba(' + cols[k] + ',' + alpha + ')');
    palIdx = -1;
    rotOff = t * 4e-6; // whole wheel drifts slowly around the figure
  }
  function put(x, y) {
    var xr = x * fCos - y * fSin, yr = x * fSin + y * fCos;
    xr += WARP * Math.sin(2.3 * yr + wp1);
    yr += WARP * Math.sin(2.1 * xr + wp2);
    // clip escapees: transient orbits can land far outside the figure,
    // and at visible alpha they read as dust sprayed across the page
    if (xr < -1.45 || xr > 1.45 || yr < -1.5 || yr > 1.5) return;
    var idx = (((Math.atan2(yr, xr) * INV_TAU + 1 + rotOff) * 6) | 0) % 6;
    if (idx !== palIdx) { palIdx = idx; ctx.fillStyle = pal12[idx]; }
    ctx.fillRect(fCX + xr * fSX, fCY + yr * fSY, dpr * 1.4, dpr * 1.4);
  }
  function ok(v) { return isFinite(v) && Math.abs(v) < 1e4; }

  // Cheap hash-based value noise. Deterministic, no tables, good enough
  // for a flow field where structure matters more than spectral purity.
  function hash2(i, j) {
    var h = i * 374761393 + j * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash2(i, j), b = hash2(i + 1, j), c2 = hash2(i, j + 1), d = hash2(i + 1, j + 1);
    return a + (b - a) * ux + (c2 - a) * uy + (a - b - c2 + d) * ux * uy;
  }

  /* ---------------- scenes: {n: points/frame, fade, alpha, init, step} */
  var SCENES = {};
  // Contrasting family palettes — saturated enough to read as color on the
  // dark ground, still far from neon. Each family is a 4-tone ramp; the
  // frame color glides smoothly through it (~30s for a full tour), so the
  // figure's newest strokes differ in hue from its fading older ones —
  // layered color, never a speckled mud.
  // Six tones per family spanning the whole wheel — wrapped around the
  // figure as an angular gradient, adjacent regions land on genuinely
  // different hues, so structure reads by color instead of bleeding.
  // Each family leads with its own character tone.
  var HUES = {
    map:     ['235,190,70', '230,110,45', '225,70,120', '160,90,235',  '70,140,235', '60,200,160'],  // gold-led
    ode:     ['60,200,180', '65,125,235', '140,95,235', '215,85,180',  '235,150,60', '170,215,70'],  // teal-led
    curve:   ['230,90,120', '180,85,230', '95,105,235', '55,175,225',  '80,210,140', '235,185,70'],  // rose-led
    field:   ['85,115,235', '70,195,210', '95,220,120', '235,190,65',  '235,115,75', '185,95,225'],  // indigo-led
    growth:  ['110,210,80', '55,175,150', '80,120,235', '195,105,225', '235,155,65', '225,205,80'],  // leaf-led
    wavefam: ['190,105,235','95,130,240', '60,195,220', '100,220,150', '230,180,70', '235,100,120'], // violet-led
    sea:     ['65,185,215', '60,125,235', '145,100,230','85,215,170',  '225,195,75', '230,120,85'],  // sea-led
  };
  var DESC = {
    'superformula': 'superformula, one equation for starfish, petals and shells',
    'julia-drift': 'Julia set, drawn backwards, its constant circling the plane',
    'levy-dragon': 'Levy C curve, one angle away from a dragon',
    'torus-knots': 'torus knots, a closed loop that cannot be untied',
    'curl-noise': 'curl noise, a flow field that conserves what it carries',
    'kuramoto': 'Kuramoto oscillators, fireflies deciding to blink together',
  };
  function scene(name, def) { def.name = name; def.desc = DESC[name] || ''; SCENES[name] = def; }

  // ---- superformula: Gielis' single equation, its parameters drifting ----
  scene('superformula', {
    n: 1800, fade: 0.006, alpha: 0.34, col: HUES.curve,
    init: function (st) { st.phi = 0; },
    step: function (st, t, n) {
      var m = 6 + 4 * Math.sin(t * 7e-6);
      var n1 = 0.4 + 0.25 * Math.sin(t * 5e-6 + 1);
      var n2 = 1.2 + 0.9 * Math.sin(t * 9e-6 + 2);
      var n3 = 1.2 + 0.9 * Math.sin(t * 6e-6 + 4);
      for (var i = 0; i < n; i++) {
        st.phi += 0.0021;
        var q = m * st.phi / 4;
        var t1 = Math.pow(Math.abs(Math.cos(q)), n2);
        var t2 = Math.pow(Math.abs(Math.sin(q)), n3);
        var r = Math.pow(t1 + t2, -1 / n1);
        if (!ok(r)) continue;
        // the radius runs away as n1 approaches 0, so hold it in frame.
        // Cap and gain are set together: the cap is what the gain can
        // multiply up to 1.49 without meeting put()'s clip at 1.45.
        r = Math.min(r, 1.25) * 1.19;
        put(r * Math.cos(st.phi), r * Math.sin(st.phi));
      }
    },
  });

  // ---- Julia set by inverse iteration: pick a random preimage branch ----
  scene('julia-drift', {
    n: 2200, fade: 0.005, alpha: 0.3, col: HUES.map,
    init: function (st) { st.x = 0.2; st.y = 0.2; },
    step: function (st, t, n) {
      var a = t * 2.2e-5;
      var cx = 0.22 * Math.cos(a), cy = 0.22 * Math.sin(a);
      for (var i = 0; i < n; i++) {
        var wx = st.x - cx, wy = st.y - cy;
        var mod = Math.pow(wx * wx + wy * wy, 0.25);
        var ang = Math.atan2(wy, wx) * 0.5;
        if (Math.random() < 0.5) ang += Math.PI;
        st.x = mod * Math.cos(ang); st.y = mod * Math.sin(ang);
        if (!ok(st.x) || !ok(st.y)) { st.x = 0.2; st.y = 0.2; continue; }
        put(st.x * 1.16, st.y * 1.16);
      }
    },
  });

  // ---- Levy C curve, generalised: the fold angle drifts off 45 degrees ----
  scene('levy-dragon', {
    n: 2400, fade: 0.0035, alpha: 0.55, col: HUES.growth,
    init: function (st) { st.x = 0; st.y = 0; },
    step: function (st, t, n) {
      var th = Math.PI / 4 + 0.34 * Math.sin(t * 6e-6);
      var s = 1 / (2 * Math.cos(th));
      var ca = Math.cos(th) * s, sa = Math.sin(th) * s;
      for (var i = 0; i < n; i++) {
        var x = st.x, y = st.y;
        if (Math.random() < 0.5) {
          // f1: multiply by s.e^(i.theta)
          st.x = ca * x - sa * y;
          st.y = sa * x + ca * y;
        } else {
          // f2: multiply by s.e^(-i.theta), then translate by 1 minus that,
          // which is exactly what makes f1's endpoint meet f2's start
          st.x = ca * x + sa * y + (1 - ca);
          st.y = -sa * x + ca * y + sa;
        }
        if (!ok(st.x) || !ok(st.y)) { st.x = 0; st.y = 0; continue; }
        put((st.x - 0.5) * 1.24, (st.y - 0.28) * 1.24);
      }
    },
  });

  // ---- torus knots: (p,q) winding numbers sliding against each other ----
  scene('torus-knots', {
    n: 900, fade: 0.008, alpha: 0.4, col: HUES.wavefam,
    init: function (st) { st.u = 0; },
    step: function (st, t, n) {
      var p = 2 + Math.floor(3 + 2.9 * Math.sin(t * 4e-6));
      var q = 3 + Math.floor(2 + 1.9 * Math.sin(t * 5e-6 + 2));
      var yaw = t * 6e-5, cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (var i = 0; i < n; i++) {
        st.u += 0.0035;
        var rr = 2 + Math.cos(q * st.u);
        var x = rr * Math.cos(p * st.u) / 2.3;
        var y = rr * Math.sin(p * st.u) / 2.3;
        var z = Math.sin(q * st.u) / 2.3;
        put(x * cy + z * sy, y);
      }
    },
  });

  // ---- curl noise: particles riding a divergence-free field ----
  scene('curl-noise', {
    n: 1400, fade: 0.009, alpha: 0.36, col: HUES.field,
    init: function (st) {
      st.p = [];
      for (var i = 0; i < 700; i++) {
        st.p.push([(Math.random() * 2 - 1) * 1.2, (Math.random() * 2 - 1) * 1.2]);
      }
      st.off = 0;
    },
    step: function (st, t, n) {
      var z = t * 4e-5, e = 0.02, sc = 1.7;
      var len = st.p.length, m = Math.min(n, len);
      // a rotating start offset, not i % len: at full budget m === len and
      // every particle advances exactly once; when the morph shrinks the
      // budget, the offset walks the array so no particle is skipped for
      // long and none is ever advanced twice inside one frame
      for (var i = 0; i < m; i++) {
        var q = st.p[(st.off + i) % len];
        // curl of a scalar noise field: (dN/dy, -dN/dx), so the flow
        // never compresses and particles never pile into a point
        var nx = (vnoise((q[0] + e) * sc + z, q[1] * sc) - vnoise((q[0] - e) * sc + z, q[1] * sc)) / (2 * e);
        var ny = (vnoise(q[0] * sc + z, (q[1] + e) * sc) - vnoise(q[0] * sc + z, (q[1] - e) * sc)) / (2 * e);
        q[0] += ny * 0.0016; q[1] += -nx * 0.0016;
        if (q[0] < -1.3 || q[0] > 1.3 || q[1] < -1.3 || q[1] > 1.3) {
          q[0] = (Math.random() * 2 - 1) * 1.2; q[1] = (Math.random() * 2 - 1) * 1.2;
        }
        put(q[0], q[1]);
      }
      st.off = (st.off + m) % len;
    },
  });

  // ---- Kuramoto: coupled phase oscillators finding each other ----
  scene('kuramoto', {
    n: 1200, fade: 0.0045, alpha: 0.75, col: HUES.sea,
    init: function (st) {
      st.th = []; st.w = [];
      for (var i = 0; i < 600; i++) {
        st.th.push(Math.random() * TAU);
        st.w.push(0.4 + Math.random() * 1.6);
      }
      st.off = 0;
    },
    step: function (st, t, n) {
      var N = st.th.length;
      // order parameter: the mean phase, and how tightly they agree
      var sx = 0, sy = 0;
      for (var j = 0; j < N; j++) { sx += Math.cos(st.th[j]); sy += Math.sin(st.th[j]); }
      var r = Math.sqrt(sx * sx + sy * sy) / N, psi = Math.atan2(sy, sx);
      // coupling sweeps up and down through the synchronisation threshold
      var K = 1.6 + 1.5 * Math.sin(t * 5e-6);
      // rotating start offset, see curl-noise: keeps every oscillator to
      // exactly one advance per frame at full budget, and to at most one
      // even when the morph's smaller budget spreads across several frames
      var m = Math.min(n, N);
      for (var i = 0; i < m; i++) {
        var k = (st.off + i) % N;
        st.th[k] += (st.w[k] + K * r * Math.sin(psi - st.th[k])) * 0.004;
        var rad = 0.25 + 1.0 * (k / N);
        put(rad * Math.cos(st.th[k]), rad * Math.sin(st.th[k]));
      }
      st.off = (st.off + m) % N;
    },
  });

  /* ---------------- scheduler ------------------------------------------ */
  var names = Object.keys(SCENES);
  var pinned = new URLSearchParams(location.search).get('scene');
  var order = [], idx = 0;
  function reshuffle() {
    var last = order.length ? order[order.length - 1] : null;
    order = names.slice();
    for (var i = order.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0, tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    if (order[0] === last && order.length > 1) { order.push(order.shift()); }
    idx = 0;
  }
  reshuffle();

  var SCENE_MS = 30000, MORPH_MS = 6000; // quick handover, the old piece blurs out fast
  var cur = null, prev = null, curSt = {}, prevSt = {}, tSwitch = 0;

  // a light caption beneath the figure, renamed as the pieces change
  var label = document.createElement('div');
  label.id = 'art-label';
  label.style.cssText = 'position:fixed;pointer-events:none;font:300 11px/1.5 -apple-system,system-ui,sans-serif;' +
    'color:rgba(217,215,210,0.34);letter-spacing:.02em;transition:opacity 2.5s ease;opacity:0;' +
    'left:24px;bottom:86px;width:260px;';
  document.body.appendChild(label);

  function activate(name, t) {
    prev = cur; prevSt = curSt;
    cur = SCENES[name]; curSt = {};
    if (cur.init) cur.init(curSt);
    tSwitch = t;
    // tell the outside world (the music engine) what mood we're in
    var fam = 'map';
    for (var f in HUES) if (HUES[f] === cur.col) { fam = f; break; }
    window.PEV = { scene: cur.name, family: fam };
    label.style.opacity = '0';
    setTimeout(function () {
      label.innerHTML = '<span style="color:rgba(217,215,210,0.5)">' + cur.name.replace(/-/g, ' ') + '</span><br>' + cur.desc;
      label.style.opacity = '1';
    }, t === 0 ? 0 : 2600);
  }

  function frame(t) {
    if (!cur) activate(pinned && SCENES[pinned] ? pinned : order[idx], t);
    if (!pinned && t - tSwitch > SCENE_MS) {
      idx++; if (idx >= order.length) reshuffle();
      activate(order[idx], t);
    }
    var k = Math.min(1, (t - tSwitch) / MORPH_MS);

    // Fade by painting toward the page background (#0d0d0c), so old
    // strokes converge to exactly the color the page started with.
    // (destination-out left stalled 8-bit alpha residue — a permanent
    // gray-brown veil of every past scene: the "dark blob".)
    ctx.fillStyle = 'rgba(13,13,12,' + Math.min(1, cur.fade * (prev && k < 1 ? 3.2 : 1)) + ')';
    ctx.fillRect(FR[0], FR[1], FR[2], FR[3]);
    // every ~4s, one firmer wipe snaps lingering rounding residue home
    if (!(fc = (fc + 1) % 240)) { ctx.fillStyle = 'rgba(13,13,12,0.2)'; ctx.fillRect(FR[0], FR[1], FR[2], FR[3]); }

    frameTransform(t);
    var env = tide(t);
    if (prev && k < 1) {
      buildPal(prev.col || HUES.map, prev.alpha * env * (1 - k), t);
      prev.step(prevSt, t, Math.max(1, (prev.n * 0.55 * (1 - k)) | 0));
    } else prev = null;

    buildPal(cur.col || HUES.map, cur.alpha * env * (0.3 + 0.7 * k), t);
    cur.step(curSt, t, Math.max(1, (cur.n * 0.55 * (0.2 + 0.8 * k)) | 0));

    if (!reduced) requestAnimationFrame(frame);
  }

  if (reduced) {
    // a single still figure, no motion
    activate(pinned && SCENES[pinned] ? pinned : 'superformula', 0);
    frameTransform(0);
    buildPal(cur.col || HUES.map, 0.1, 0);
    for (var j = 0; j < 90; j++) cur.step(curSt, 0, cur.n);
  } else {
    requestAnimationFrame(frame);
  }
})();
