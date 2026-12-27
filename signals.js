/* Realistic monitor texture for the case traces.
   Built from summary statistics of real NICU recordings (signals_data.js): values are held, then step by one unit,
   lean back toward a slowly wandering baseline, and the amount of change per minute matches a real recording.
   The cases still set the clinical levels and events; this only supplies the texture around them.
   Pure logic, deterministic for a given seed. */
(function (root) {
  'use strict';
  var DT = 2;                       // native step of the texture, seconds
  var WANDER = 0.5;                 // share of the real recordings' slow wander kept (the cases script the real trends)
  var QS = [1, 5, 10, 25, 40, 50, 60, 75, 90, 95, 99];
  // which bank each channel borrows from
  var BANK = { hr: 'hr', spo2: 'spo2', spo2b: 'spo2', map: 'map', cer: 'cer', cer2: 'cer', ren: 'cer', sbp: 'sbp', dbp: 'dbp' };
  var DISPLAY_Q = { hr: 1, spo2: 1, spo2b: 1, map: 1, cer: 1, cer2: 1, ren: 1, sbp: 1, dbp: 1 };

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function randn(rng) { var u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function interp(p, ys) {          // value at percentile p (1..99) of the 11 stored quantiles
    if (p <= QS[0]) return ys[0];
    for (var i = 1; i < QS.length; i++) if (p <= QS[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (p - QS[i - 1]) / (QS[i] - QS[i - 1]);
    return ys[QS.length - 1];
  }
  function ou(n, sd, tau, rng) {
    var a = Math.exp(-DT / Math.max(tau, DT)), s = sd * Math.sqrt(1 - a * a), x = sd * randn(rng), o = new Float64Array(n);
    for (var i = 0; i < n; i++) { x = a * x + s * randn(rng); o[i] = x; }
    return o;
  }
  function entry(r) {
    return { hold: r.slice(0, 11), step: r.slice(11, 22), q: r[22], k: r[23], act: r[24], lsd: r[25], d30: r[26], msd: r[27] };
  }

  function walk(b, e, rng, hm) {
    var n = b.length, q = Math.max(e.q, 1e-3), k = e.k, sa = e.act > 0 ? Math.sqrt(Math.log(1 + e.act)) : 0;
    var act = null, i;
    if (sa > 0) { act = ou(n, 1, 1800, rng); for (i = 0; i < n; i++) act[i] = Math.exp(sa * act[i] - 0.5 * sa * sa); }
    var x = new Float64Array(n), v = Math.round(b[0] / q) * q, t = 0;
    while (t < n) {
      var hs = interp(1 + 98 * rng(), e.hold) * hm;
      if (act) hs /= act[Math.min(t, n - 1)];
      var h = Math.max(1, Math.round(hs / DT));
      for (i = t; i < Math.min(n, t + h); i++) x[i] = v;
      t += h;
      var mag = Math.max(q, Math.round(interp(1 + 98 * rng(), e.step) / q) * q);
      var d = b[Math.min(t, n - 1)] - v, p = Math.min(0.97, Math.max(0.03, 0.5 + k * d));
      v += rng() < p ? mag : -mag;
    }
    return x;
  }
  function withinMinSd(x) {           // median SD over consecutive minutes
    var m = Math.round(60 / DT), sds = [], i, j, s, s2, mu;
    for (i = 0; i + m <= x.length; i += m) {
      s = 0; s2 = 0;
      for (j = i; j < i + m; j++) { s += x[j]; s2 += x[j] * x[j]; }
      mu = s / m; sds.push(Math.sqrt(Math.max(0, s2 / m - mu * mu)));
    }
    sds.sort(function (a, b) { return a - b; });
    return sds.length ? sds[sds.length >> 1] : NaN;
  }
  function baseline(n, e, rng) {      // slowly wandering baseline whose 4-hour spread and 30-minute drift follow the recording
    var sd0 = Math.max(e.lsd * WANDER, 1e-3), d30 = e.d30 * WANDER, best = null, tau, T = 14400, fac, sig, dc;
    for (var j = 0; j < 40; j++) {
      tau = 120 * Math.pow(200000 / 120, j / 39);
      fac = 1 - (2 * tau / T) * (1 - (tau / T) * (1 - Math.exp(-T / tau)));
      sig = sd0 / Math.sqrt(Math.max(fac, 0.02));
      dc = Math.sqrt(2 * sig * sig * (1 - Math.exp(-1800 / tau)));
      if (!best || Math.abs(dc - d30) < best[0]) best = [Math.abs(dc - d30), tau, sig];
    }
    return ou(n, best[2], best[1], rng);
  }
  function calibrated(b, e, rng) {    // tune hold lengths so the minute-to-minute variation matches the recording
    var hm = 1, m = Math.min(b.length, 3600), r, s, it, sub;
    for (it = 0; it < 5; it++) {
      sub = mulberry32(Math.floor(rng() * 4294967296));
      s = withinMinSd(walk(b.subarray(0, m), e, sub, hm));
      if (!isFinite(s) || s <= 0) break;
      r = s / e.msd;
      if (r >= 0.93 && r <= 1.07) break;
      hm = Math.min(4, Math.max(0.4, hm * Math.pow(r, 1.2)));
    }
    return walk(b, e, rng, hm);
  }

  var API = {
    ready: function () { return !!(root.NirsSignalProfile && root.NirsSignalProfile.bank); },
    DISPLAY_Q: DISPLAY_Q,
    /* make(seed, keys, N, stepMin, scale) -> { key: { dev, res } }
       dev = texture to add to a channel's underlying value (wander plus steps, centred on zero)
       res = steps only, without the slow wander (for derived channels such as SABP and DABP)
       N points, stepMin minutes apart. */
    make: function (seed, keys, N, stepMin, scale) {
      var rng = mulberry32(seed * 7919 + 13), P = root.NirsSignalProfile.bank, out = {}, per = Math.round(stepMin * 60 / DT);
      var n = (N + 2) * per;
      keys.forEach(function (key) {
        var bk = BANK[key], list = bk && P[bk];
        if (!list || !list.length) return;
        var e = entry(list[Math.min(list.length - 1, Math.floor(rng() * list.length))]);
        var b = baseline(n, e, rng), x = calibrated(b, e, rng), i, mu = 0, sc = (scale && scale[key]) || 1;
        var dev = new Float32Array(N), res = new Float32Array(N);
        for (i = 0; i < n; i++) mu += x[i];
        mu /= n;
        var mr = 0;
        for (i = 0; i < n; i++) mr += x[i] - b[i];
        mr /= n;
        for (i = 0; i < N; i++) { dev[i] = (x[i * per] - mu) * sc; res[i] = (x[i * per] - b[i * per] - mr) * sc; }
        out[key] = { dev: dev, res: res };
      });
      return out;
    }
  };
  root.NirsSignals = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
