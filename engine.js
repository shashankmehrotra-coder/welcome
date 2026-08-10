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

  // standalone: the figure owns the whole screen, and sits in the middle
  // of it. The old 0.47 lifted the figure to clear a caption in the
  // left-pane original; full-bleed that just reads as misaligned.
  var CX = c.width / 2, CY = c.height * 0.5, SC = Math.min(c.width, c.height) * 0.34;

  var TAU = Math.PI * 2, GA = Math.PI * (3 - Math.sqrt(5)); // golden angle

  // Everything breathes under a tide: a slow swell of presence and
  // retreat, with a rare, brief lift, the splash. Never loud.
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
  var WARP = 0.05; // gentle, a strong or fast-moving warp smears fine structure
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
    // The drift used to reach 0.43*SC across and 0.48*SC down, about 120px
    // each way, which in a pane read as life and full-bleed reads as the
    // figure being off-centre. Kept, but an order of magnitude smaller: it
    // should be felt over minutes, not seen.
    fCX = CX + (0.035 * Math.sin(t * 2.1e-5) + 0.02 * Math.sin(t * 0.9e-5 + 2.4)) * SC;
    fCY = CY + (0.025 * Math.sin(t * 1.6e-5 + 1.1) + 0.03 * Math.sin(t * 0.6e-5 + 4)) * SC;
    var br = 1 + 0.14 * Math.sin(t * 1.4e-5 + 0.7);
    fSX = SC * br * (1 + 0.10 * Math.sin(t * 1.9e-5));
    fSY = SC * br * (1 - 0.10 * Math.sin(t * 1.9e-5));
    var rot = 0.16 * Math.sin(t * 1.1e-5 + 3);
    fCos = Math.cos(rot); fSin = Math.sin(rot);
    wp1 = t * 0.9e-5; wp2 = t * 0.7e-5 + 1.3; // slow, so trails stay aligned
  }
  // Color by POSITION, not by time: the family ramp is wrapped around
  // the figure as an angular gradient (12 interpolated stops), so each
  // region of the figure holds its own stable hue, all four tones are
  // visible at once and never wash into each other. The whole wheel
  // rotates once every ~4 minutes so the mapping stays alive.
  var pal12 = [], palIdx = -1, INV_TAU = 1 / TAU, rotOff = 0;
  // NO interpolation, blended stops are what made hues bleed. Six flat,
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
  // Contrasting family palettes, saturated enough to read as color on the
  // dark ground, still far from neon. Each family is a 4-tone ramp; the
  // frame color glides smoothly through it (~30s for a full tour), so the
  // figure's newest strokes differ in hue from its fading older ones,
  // layered color, never a speckled mud.
  // Six tones per family spanning the whole wheel, wrapped around the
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
    'phyllotaxis': 'phyllotaxis, the angle a sunflower uses to never overlap a seed',
    'fern': 'Barnsley fern, four rules and a coin, breathing in a light wind',
    'tree': 'a recursive canopy, regrown from the root every frame',
    'moire': 'two lattices turning against each other, and the beat between them',
    'ripples': 'three sources interfering, drawn only where the crests agree',
    'ulam-spiral': 'the primes on a square spiral, refusing to be random',
    'okinawa-wave': 'the sea in layers, and the foam that lifts off a crest',
    'raked-gravel': 'raked gravel, the furrows bowing around three stones',
    'bamboo': 'bamboo, rooted still and loose at the tip',
    'koi': 'koi, circling under the surface',
    'blossom': 'blossom, falling and fluttering sideways as it goes',
    'cairn': 'a balanced cairn, breathing at its joints',
    'rain-rings': 'rain on a pond, each ring thinning as it widens',
    'clifford': 'Clifford attractor, a folded sheet dense along its creases',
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

  /* ---- ported from peaceful-easy-viewing, the site's original engine ---- */

  scene('phyllotaxis', {
    n: 780, fade: 0.02, alpha: 0.34, col: HUES.growth,
    init: function () {},
    step: function (st, t, n) {
      var alpha = GA + 0.016 * Math.sin(t * 37e-6);
      for (var i = 0; i < n; i++) {
        var r = Math.sqrt(i / n) * 1.25, a = i * alpha + t * 1e-5;
        put(r * Math.cos(a), r * Math.sin(a));
      }
    },
  });

  scene('fern', {
    n: 2400, fade: 0.006, alpha: 0.26, col: HUES.growth,
    init: function (st) { st.x = 0; st.y = 0; },
    step: function (st, t, n) {
      var sway = 0.02 * Math.sin(t * 4e-5);
      for (var i = 0; i < n; i++) {
        var r = Math.random(), x = st.x, y = st.y, nx, ny;
        if (r < 0.01)      { nx = 0; ny = 0.16 * y; }
        else if (r < 0.86) { nx = (0.85 + sway) * x + 0.04 * y; ny = -0.04 * x + (0.85 - sway) * y + 1.6; }
        else if (r < 0.93) { nx = 0.2 * x - 0.26 * y; ny = 0.23 * x + 0.22 * y + 1.6; }
        else               { nx = -0.15 * x + 0.28 * y; ny = 0.26 * x + 0.24 * y + 0.44; }
        st.x = nx; st.y = ny;
        put(nx * 0.46, 1.2 - ny * 0.24);
      }
    },
  });

  scene('tree', {
    n: 600, fade: 0.03, alpha: 0.34, col: HUES.growth,
    init: function () {},
    step: function (st, t, n) {
      var spread = 0.5 + 0.14 * Math.sin(t * 5e-5), lean = 0.06 * Math.sin(t * 3e-5);
      for (var i = 0; i < n; i++) {
        var x = 0, y = 1.62, ang = -Math.PI / 2 + lean, len = 0.86;
        var depth = 2 + Math.floor(Math.random() * 7);
        for (var d2 = 0; d2 < depth; d2++) {
          x += Math.cos(ang) * len; y += Math.sin(ang) * len;
          ang += (Math.random() < 0.5 ? -1 : 1) * spread * (0.75 + Math.random() * 0.5);
          len *= 0.62;
        }
        put(x, y);
      }
    },
  });

  scene('moire', {
    n: 900, fade: 0.025, alpha: 0.38, col: HUES.wavefam,
    init: function () {},
    step: function (st, t) {
      for (var g = 0; g < 2; g++) {
        var rot = t * (g ? 4.1e-5 : 4.35e-5);
        for (var ring = 1; ring <= 11; ring++) {
          var R = ring / 11 * 1.3;
          var k = 5 + ring * 3;
          for (var j = 0; j < k; j++) {
            var a = j / k * TAU + rot;
            put(R * Math.cos(a), R * Math.sin(a));
          }
        }
      }
    },
  });

  scene('ripples', {
    n: 2600, fade: 0.016, alpha: 0.36, col: HUES.wavefam,
    init: function () {},
    step: function (st, t, n) {
      var s = [], k;
      for (k = 0; k < 3; k++) {
        var a = t * 3e-5 + k * TAU / 3;
        s.push([0.5 * Math.cos(a * (k + 1) / 2), 0.5 * Math.sin(a)]);
      }
      for (var i = 0; i < n; i++) {
        var x = Math.random() * 2.6 - 1.3, y = Math.random() * 2.6 - 1.3;
        var h = 0;
        for (k = 0; k < 3; k++) {
          var dx = x - s[k][0], dy = y - s[k][1];
          h += Math.sin(Math.sqrt(dx * dx + dy * dy) * 20 - t * 15e-4);
        }
        if (h > 1.2) put(x, y);
      }
    },
  });

  scene('ulam-spiral', {
    n: 900, fade: 0.015, alpha: 0.3, col: HUES.wavefam,
    init: function (st) {
      // primes on a square spiral. Built once: the sieve is the cheap part,
      // the spiral walk is what costs, and both happen off the frame clock.
      var N = 9409, x = 0, y = 0, dx = 1, dy = 0, steps = 1, done = 0, leg = 0;
      var sieve = new Uint8Array(N + 1);
      st.pts = [];
      for (var i = 2; i * i <= N; i++) if (!sieve[i]) for (var j = i * i; j <= N; j += i) sieve[j] = 1;
      for (i = 1; i <= N; i++) {
        if (i > 1 && !sieve[i]) st.pts.push([x / 42, y / 42]);
        x += dx; y += dy; done++;
        if (done === steps) { done = 0; leg++; var tmp = dx; dx = -dy; dy = tmp; if (leg % 2 === 0) steps++; }
      }
    },
    step: function (st, t, n) {
      var rot = t * 2.2e-5, c2 = Math.cos(rot), s2 = Math.sin(rot);
      for (var i = 0; i < n; i++) {
        var p = st.pts[(Math.random() * st.pts.length) | 0];
        put(p[0] * c2 - p[1] * s2, p[0] * s2 + p[1] * c2);
      }
    },
  });

  scene('okinawa-wave', {
    n: 950, fade: 0.014, alpha: 0.34, col: HUES.sea,
    init: function () {},
    step: function (st, t, n) {
      function surface(x) {
        return 0.16 * Math.sin(2.1 * x + t * 1.1e-4)
             + 0.07 * Math.sin(4.7 * x - t * 8e-5 + 1.7)
             + 0.035 * Math.sin(9.3 * x + t * 1.5e-4 + 0.6);
      }
      for (var i = 0; i < n; i++) {
        var x = Math.random() * 2.6 - 1.3;
        var depth = Math.pow(Math.random(), 2.6) * 1.0;
        put(x, -0.55 + surface(x) + depth);
      }
      var xc = ((t * 1.1e-4 * -1 / 2.1) % 3) + 1.05;
      if (xc > -1.3 && xc < 1.3 && Math.random() < 0.13) {
        for (var f = 0; f < 5; f++) {
          var fx = xc + (Math.random() - 0.5) * 0.16;
          put(fx, -0.55 + surface(fx) - Math.random() * 0.14 - 0.02);
        }
      }
    },
  });

  /* ---- new: the garden set ---------------------------------------------
     Written for the front door rather than ported. The register is a dry
     garden: raked gravel, a few stones, bamboo, water, blossom. They pair
     with the soundtrack, which is koto and water rather than synth.        */

  // ---- raked gravel: concentric rake lines bending around two stones ----
  scene('raked-gravel', {
    n: 2600, fade: 0.01, alpha: 0.3, col: HUES.field,
    init: function (st) {
      st.stones = [[-0.42, 0.22, 0.2], [0.46, -0.3, 0.15], [0.05, 0.55, 0.1]];
    },
    step: function (st, t, n) {
      var drift = t * 1.2e-5;
      for (var i = 0; i < n; i++) {
        // a point on one of ~22 parallel rake furrows, then pushed aside by
        // each stone so the furrows bow around it the way raked sand does
        var band = ((Math.random() * 22) | 0) / 22 * 2.6 - 1.3;
        var x = Math.random() * 2.6 - 1.3;
        var y = band + 0.03 * Math.sin(x * 3 + drift);
        for (var s2 = 0; s2 < st.stones.length; s2++) {
          var sx = st.stones[s2][0], sy = st.stones[s2][1], sr = st.stones[s2][2];
          var dx = x - sx, dy = y - sy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < sr * 3.2) {
            var push = (sr * 3.2 - d) * 0.75;
            y += (dy / (d + 1e-4)) * push;
          }
        }
        put(x, y);
      }
      // the stones themselves, dense and dark-edged
      for (var k = 0; k < st.stones.length; k++) {
        var st2 = st.stones[k];
        for (var j = 0; j < 40; j++) {
          var a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * st2[2];
          put(st2[0] + rr * Math.cos(a) * 1.25, st2[1] + rr * Math.sin(a) * 0.8);
        }
      }
    },
  });

  // ---- bamboo: culms with nodes, leaning under a slow wind ----
  scene('bamboo', {
    n: 1600, fade: 0.012, alpha: 0.32, col: HUES.growth,
    init: function (st) {
      st.culms = [];
      for (var i = 0; i < 9; i++) {
        st.culms.push({ x: -1.15 + i * 0.29 + (Math.random() - 0.5) * 0.1,
                        w: 0.028 + Math.random() * 0.022,
                        h: 0.9 + Math.random() * 0.5,
                        ph: Math.random() * TAU });
      }
    },
    step: function (st, t, n) {
      var wind = 0.10 * Math.sin(t * 2.2e-5) + 0.04 * Math.sin(t * 5.1e-5 + 1.2);
      for (var i = 0; i < n; i++) {
        var c2 = st.culms[(Math.random() * st.culms.length) | 0];
        var u = Math.random();                       // 0 root, 1 tip
        var y = -1.3 + u * (c2.h * 2.2);
        var bend = wind * u * u * Math.sin(c2.ph);   // tips move, roots do not
        var x = c2.x + bend + (Math.random() - 0.5) * c2.w;
        // nodes: a dark band every so often up the culm
        if (Math.abs(((u * 7) % 1) - 0.5) < 0.06) {
          put(x + (Math.random() - 0.5) * c2.w * 1.5, y);
        }
        put(x, y);
      }
    },
  });

  // ---- koi: a few bodies circling under the surface ----
  scene('koi', {
    n: 1400, fade: 0.011, alpha: 0.34, col: HUES.sea,
    init: function (st) {
      st.fish = [];
      for (var i = 0; i < 5; i++) {
        st.fish.push({ r: 0.5 + i * 0.2, sp: (0.6 + Math.random() * 0.7) * (i % 2 ? -1 : 1),
                       ph: Math.random() * TAU, len: 0.3 + Math.random() * 0.16 });
      }
    },
    step: function (st, t, n) {
      for (var i = 0; i < n; i++) {
        var f = st.fish[(Math.random() * st.fish.length) | 0];
        var a = f.ph + t * 1.4e-5 * f.sp;
        // position along the body, tapering to nothing at the tail
        var u = Math.random();
        var aa = a - u * f.len * f.sp;
        var wob = 0.05 * Math.sin(u * 7 + t * 2e-4 * f.sp) * u;
        var rr = f.r + wob + (Math.random() - 0.5) * 0.055 * (1 - u * 0.85);
        put(rr * Math.cos(aa), rr * Math.sin(aa) * 0.8);
      }
    },
  });

  // ---- blossom: petals falling and drifting sideways ----
  scene('blossom', {
    n: 900, fade: 0.008, alpha: 0.36, col: HUES.curve,
    init: function (st) {
      st.p = [];
      for (var i = 0; i < 420; i++) {
        st.p.push([Math.random() * 2.6 - 1.3, Math.random() * 2.6 - 1.3,
                   Math.random() * TAU, 0.15 + Math.random() * 0.5]);
      }
      st.off = 0;
    },
    step: function (st, t, n) {
      var len = st.p.length, m = Math.min(n, len);
      for (var i = 0; i < m; i++) {
        var q = st.p[(st.off + i) % len];
        q[2] += 0.02 + q[3] * 0.01;
        q[1] += 0.0016 * (0.4 + q[3]);              // fall
        q[0] += 0.0012 * Math.sin(q[2]) * (0.5 + q[3]); // flutter sideways
        if (q[1] > 1.35) { q[1] = -1.35; q[0] = Math.random() * 2.6 - 1.3; }
        if (q[0] > 1.35) q[0] = -1.35; else if (q[0] < -1.35) q[0] = 1.35;
        // each petal is a short arc, not a dot
        var pl = 0.02 + q[3] * 0.03;
        put(q[0], q[1]);
        put(q[0] + pl * Math.cos(q[2]), q[1] + pl * Math.sin(q[2]) * 0.6);
      }
      st.off = (st.off + m) % len;
    },
  });

  // ---- stone stack: balanced cairn breathing at its joints ----
  scene('cairn', {
    n: 1500, fade: 0.014, alpha: 0.3, col: HUES.map,
    init: function () {},
    step: function (st, t, n) {
      var stones = 7, y = -1.15;
      var geom = [];
      for (var s2 = 0; s2 < stones; s2++) {
        var w = 0.52 * Math.pow(0.82, s2) + 0.03;
        var h = 0.13 + 0.05 * Math.sin(s2 * 2.1);
        var lean = 0.06 * Math.sin(t * 1.1e-5 + s2 * 1.3);
        geom.push([lean * (s2 + 1) * 0.5, y + h, w, h]);
        y += h * 2.05;
      }
      for (var i = 0; i < n; i++) {
        var g = geom[(Math.random() * stones) | 0];
        var a = Math.random() * TAU, rr = Math.sqrt(Math.random());
        put(g[0] + Math.cos(a) * rr * g[2], g[1] + Math.sin(a) * rr * g[3]);
      }
    },
  });

  // ---- rain on a pond: rings expanding and fading where drops land ----
  scene('rain-rings', {
    n: 1800, fade: 0.02, alpha: 0.34, col: HUES.sea,
    init: function (st) { st.rings = []; st.last = 0; },
    step: function (st, t, n) {
      if (t - st.last > 260) {
        st.last = t;
        st.rings.push([Math.random() * 2.4 - 1.2, Math.random() * 2.4 - 1.2, t]);
        if (st.rings.length > 26) st.rings.shift();
      }
      var live = st.rings.length;
      if (!live) return;
      for (var i = 0; i < n; i++) {
        var r2 = st.rings[(Math.random() * live) | 0];
        var age = (t - r2[2]) * 1e-3;
        if (age > 2.6) continue;
        var rad = age * 0.42;
        var a = Math.random() * TAU;
        // the ring thins as it grows, so old rings are faint wide circles
        var jitter = (Math.random() - 0.5) * 0.012 * (1 + age);
        put(r2[0] + (rad + jitter) * Math.cos(a), r2[1] + (rad + jitter) * Math.sin(a) * 0.66);
      }
    },
  });

  // ---- clifford attractor: a folded sheet, dense where it creases ----
  scene('clifford', {
    n: 2600, fade: 0.004, alpha: 0.34, col: HUES.ode,
    init: function (st) { st.x = 0.1; st.y = 0.1; },
    step: function (st, t, n) {
      var a = -1.4 + 0.28 * Math.sin(t * 3.1e-6);
      var b = 1.6 + 0.22 * Math.sin(t * 2.3e-6 + 1.1);
      var c2 = 1.0 + 0.18 * Math.sin(t * 1.7e-6 + 2.2);
      var d = 0.7 + 0.16 * Math.sin(t * 2.9e-6 + 0.4);
      for (var i = 0; i < n; i++) {
        var nx = Math.sin(a * st.y) + c2 * Math.cos(a * st.x);
        var ny = Math.sin(b * st.x) + d * Math.cos(b * st.y);
        st.x = nx; st.y = ny;
        if (!ok(st.x) || !ok(st.y)) { st.x = 0.1; st.y = 0.1; continue; }
        put(st.x * 0.52, st.y * 0.52);
      }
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
    // (destination-out left stalled 8-bit alpha residue, a permanent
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
