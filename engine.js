/* Generic case engine: waypoint physiology plus a node/option state machine.
   Pure logic (no DOM) so it can be tested in Node. Time is in minutes; t = 0 is the first decision.
   All numbers are placeholders for the clinician to correct. */
(function (root) {
  'use strict';
  var STEP = 0.5, T_MIN = -360, LOOK = 560;
  var BASE_NOISE = { // slow sd, fast sd, ar1 phi
    hr: [3, 1.2, 0.98], spo2: [0.5, 0.4, 0.9], spo2b: [0.5, 0.4, 0.9], map: [1.2, 0.5, 0.985],
    cer: [1.5, 0.7, 0.99], cer2: [1.5, 0.7, 0.99], ren: [2.2, 1.4, 0.985], pp: [0.3, 0.2, 0.98], sbp: [0.01, 0.6, 0.5], dbp: [0.01, 0.6, 0.5]
  };
  var NIRS = { cer: 1, cer2: 1, ren: 1 };

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function randn(rng) { var u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function hash(k, seed) { var x = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); }

  function buildNoise(def) {
    var N = Math.round((def.tMax - T_MIN) / STEP) + 1, rng = mulberry32(def.seed), nz = { N: N, ch: {}, art: {}, desat: null };
    def.meta.channels.forEach(function (c) {
      var p = BASE_NOISE[c.key], sc = (def.noiseScale && def.noiseScale[c.key]) || 1, x = 0, i, sa = new Float32Array(N), fa = new Float32Array(N), s = p[0] * sc * Math.sqrt(1 - p[2] * p[2]);
      for (i = 0; i < N; i++) { x = p[2] * x + s * randn(rng); sa[i] = x; fa[i] = p[1] * sc * randn(rng); }
      nz.ch[c.key] = { slow: sa, fast: fa };
      if (NIRS[c.key]) {
        var m = new Uint8Array(N), k, idx, len, j;
        for (k = 0; k < 4; k++) { idx = Math.floor(40 + rng() * (N - 80)); len = 1 + Math.floor(rng() * 2); for (j = 0; j < len; j++) m[idx + j] = 1; }
        nz.art[c.key] = m;
      }
    });
    // Real-recording texture (signals.js) replaces the simple noise when it is loaded; the draws above still happen so the
    // artifact and desaturation timing do not change.
    if (root.NirsSignals && root.NirsSignals.ready()) {
      var keys = def.meta.channels.map(function (c) { return c.key; }), sg = root.NirsSignals.make(def.seed, keys, N, STEP, def.noiseScale), z = new Float32Array(N);
      def.meta.channels.forEach(function (c) {
        var g = sg[c.key];
        if (!g) return;
        nz.ch[c.key] = c.derive ? { slow: z, fast: g.res } : { slow: g.dev, fast: z };
      });
      nz.q = root.NirsSignals.DISPLAY_Q;
    }
    if (def.desats) {
      var d = new Float32Array(N), t = T_MIN + 10 + rng() * 20, i2;
      while (t < def.tMax - 5) {
        var dur = 1 + rng() * 2.5, depth = 5 + rng() * 7;
        for (i2 = Math.max(0, Math.floor((t - T_MIN) / STEP)); i2 < Math.min(N, Math.floor((t + dur - T_MIN) / STEP) + 2); i2++) {
          var ti = T_MIN + i2 * STEP, x2 = (ti - t) / dur;
          if (x2 >= 0 && x2 <= 1) d[i2] = Math.max(d[i2], depth * (x2 < 0.4 ? x2 / 0.4 : (1 - x2) / 0.6));
        }
        t += 25 + rng() * 40;
      }
      nz.desat = d;
    }
    return nz;
  }

  function evalWp(w, t) {
    var n = w.length;
    if (!n) return 0;
    if (t <= w[0][0]) return w[0][1];
    if (t >= w[n - 1][0]) return w[n - 1][1];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (w[mid][0] <= t) lo = mid; else hi = mid; }
    var a = w[lo], b = w[hi], dur = b[0] - a[0], f = (t - a[0]) / dur;
    return a[1] + (b[1] - a[1]) * ((dur >= 120 || b[2] === 'lin') ? f : smooth(f));
  }
  function overlayAt(s, ch, t) {
    var v = 0, k, o;
    for (k = 0; k < s.over.length; k++) {
      o = s.over[k];
      if (o.ch !== ch) continue;
      if (o.k === 'off') v += o.dv * smooth((t - o.t0) / o.dur);
      else if (o.k === 'bump') v += o.dv * smooth((t - o.t0) / o.rise) * (1 - smooth((t - o.t0 - o.rise) / o.fall));
    }
    return v;
  }
  function seizureAt(o, t, ch) { // returns additive change for cerebral channels or HR
    var out = 0, kmax = Math.floor((t - o.t0) / 10), k, e, x, depth, ov, creep, cap;
    if (kmax < 0) return 0;
    cap = o.t1 == null ? 1e9 : o.t1;
    for (k = Math.max(0, kmax - 1); k <= kmax; k++) {
      e = o.t0 + 10 * k + (hash(k, o.seed + 1) - 0.5) * 1.6;
      if (e >= cap || t < e) continue;
      x = t - e;
      depth = 3.5 + 11 * Math.pow(hash(k, o.seed), 1.6);
      ov = 2.5 + 1.5 * hash(k, o.seed + 2);
      if (ch === 'hr') { if (x < 2.5) out -= (5 + 3 * hash(k, o.seed + 3)) * Math.sin(Math.PI * x / 2.5); }
      else if (ch === 'spo2') { if (x < 3) out -= (2.5 + 2.5 * hash(k, o.seed + 4)) * Math.sin(Math.PI * x / 3); }
      else if (x < 2) out -= depth * (x < 0.8 ? x / 0.8 : Math.max(0, 1 - (x - 0.8) / 1.2));
      else if (x < 7.5) out += ov * Math.pow(1 - (x - 2) / 5.5, 1.5);
    }
    if (ch !== 'hr' && ch !== 'spo2') {
      var kk = Math.min(kmax, Math.max(0, Math.ceil((cap - o.t0) / 10) - 1));
      creep = Math.min(4, 0.5 * (kk + 1));
      if (o.t1 != null) creep *= 1 - smooth((t - o.t1) / 40);
      out += creep;
    }
    return out;
  }

  var OBS_NIRS = 'Sometimes doing nothing is the right choice. Here the NIRS monitor showed ongoing tissue hypoxia and called for action.';
  function makeCase(def) {
    Object.keys(def.nodes).forEach(function (k) { (def.nodes[k].opts || []).forEach(function (o) { if (o.id === 'observe' && o.verdict === 'wrong') o.why = OBS_NIRS; }); });
    var nz = buildNoise(def), C = { meta: def.meta, def: def };
    var CHK = {}; def.meta.channels.forEach(function (c) { CHK[c.key] = c; });

    /* ----- helpers handed to option effects ----- */
    var H = {};
    H.val = function (s, ch, t) { // underlying (noise-free) value including steady offsets
      t = t == null ? s.t : t;
      return evalWp(s.wp[ch], t) + overlayAt(s, ch, t) - bumpPart(s, ch, t);
    };
    function bumpPart(s, ch, t) { var v = 0; s.over.forEach(function (o) { if (o.ch === ch && o.k === 'bump') v += o.dv * smooth((t - o.t0) / o.rise) * (1 - smooth((t - o.t0 - o.rise) / o.fall)); }); return v; }
    H.setAbs = function (s, ch, pairs) { // pairs of [absolute time, value(, 'lin')]; truncates the old plan after the first time
      var t0 = pairs[0][0], v0 = H.val(s, ch, t0);
      s.over = s.over.filter(function (o) { return !(o.ch === ch && o.k === 'off'); });
      s.wp[ch] = s.wp[ch].filter(function (w) { return w[0] < t0; });
      s.wp[ch].push([t0, pairs[0][1] == null ? v0 : pairs[0][1]]);
      for (var i = 1; i < pairs.length; i++) s.wp[ch].push(pairs[i].slice());
    };
    H.set = function (s, ch, pairs) { // pairs of [minutes after now, value(, 'lin')], starting from the current value
      var t0 = s.t, v0 = H.val(s, ch, t0), arr = [[t0, v0]];
      pairs.forEach(function (p) { arr.push([t0 + p[0], p[1], p[2]]); });
      H.setAbs(s, ch, arr);
    };
    H.setAt = function (s, ch, t0, pairs) { // like set but anchored at an absolute time
      var v0 = H.val(s, ch, t0), arr = [[t0, v0]];
      pairs.forEach(function (p) { arr.push([t0 + p[0], p[1], p[2]]); });
      H.setAbs(s, ch, arr);
    };
    H.off = function (s, ch, dv, dur, at) { s.over.push({ k: 'off', ch: ch, t0: at == null ? s.t : at, dv: dv, dur: dur || 20 }); };
    H.bump = function (s, ch, dv, rise, fall, at) { s.over.push({ k: 'bump', ch: ch, t0: at == null ? s.t : at, dv: dv, rise: rise, fall: fall }); };
    H.seizures = function (s, t0, seed) { s.over.push({ k: 'sz', t0: t0, t1: null, seed: seed || 3 }); };
    H.stopSeizures = function (s, t1) { s.over.forEach(function (o) { if (o.k === 'sz' && o.t1 == null) o.t1 = t1; }); };
    H.jag = function (s, ch, t0, t1, amp) { s.over.push({ k: 'jag', ch: ch, t0: t0, t1: t1, amp: amp, seed: Math.round(t0) }); };
    H.swing = function (s, t0, amp, per) { s.over.push({ k: 'swing', t0: t0, amp: amp, per: per || 55, tSteady: null }); };
    H.steady = function (s, t) { s.over.forEach(function (o) { if (o.k === 'swing') o.tSteady = t; }); };
    H.now = function (s, ch) { return avgLast(series(s), ch); };
    H.vit = function (s, keys) {
      var sr = series(s), parts = [];
      keys.forEach(function (k) {
        if (!C.hasSensor(s, k)) return;
        var c = CHK[k], v = Math.round(avgLast(sr, k));
        parts.push(c.short + ' ' + v + (c.unit === 'percent' ? '%' : ''));
      });
      return parts.join(', ') + '.';
    };
    H.minutesBelow = function (s, ch, thr, from) {
      var n = 0, t, e = s.t;
      for (t = from == null ? 0 : from; t < e; t += STEP) if (H.val(s, ch, t) < thr) n += STEP;
      return n;
    };
    H.minutesAbove = function (s, ch, thr, from) {
      var n = 0, t, e = s.t;
      for (t = from == null ? 0 : from; t < e; t += STEP) if (H.val(s, ch, t) > thr) n += STEP;
      return n;
    };

    /* ----- series ----- */
    function series(s) {
      var i1 = Math.min(nz.N - 1, Math.round((s.t - T_MIN) / STEP)), i0 = Math.max(0, i1 - Math.round(LOOK / STEP)), n = i1 - i0 + 1;
      var o = { t: new Array(n), last: n - 1, i0: i0, art: {}, truth: {} }, k, i, j;
      def.meta.channels.forEach(function (c) { o[c.key] = new Array(n); o.truth[c.key] = new Array(n); if (NIRS[c.key]) o.art[c.key] = new Array(n); });
      var jag = s.over.filter(function (q) { return q.k === 'jag'; }), swing = s.over.filter(function (q) { return q.k === 'swing'; }), sz = s.over.filter(function (q) { return q.k === 'sz'; });
      for (i = i0; i <= i1; i++) {
        j = i - i0;
        var t = T_MIN + i * STEP; o.t[j] = t; var hid = s.hideBefore != null && t < s.hideBefore;
        var sw = 0;
        swing.forEach(function (q) {
          if (t < q.t0) return;
          var f = (1 - 0.75 * (q.tSteady == null ? 0 : smooth((t - q.tSteady) / 20))) * smooth((t - q.t0) / 10);
          sw += q.amp * f * Math.sin(2 * Math.PI * (t - q.t0) / q.per);
        });
        var dip = nz.desat ? nz.desat[i] : 0, cerDip = nz.desat && i >= 1 ? Math.max(nz.desat[Math.max(0, i - 1)], nz.desat[Math.max(0, i - 2)]) * 0.45 : 0;
        def.meta.channels.forEach(function (c) {
          var key = c.key, tv = evalWp(s.wp[key], t) + overlayAt(s, key, t), v = tv, nk = nz.ch[key];
          if (key === 'map') { v += sw; tv += sw; }
          if (key === 'cer' || key === 'cer2') { var cs = 0; sz.forEach(function (q) { cs += seizureAt(q, t, 'cer'); }); v += cs + 1.4 * sw; tv += cs + 1.4 * sw; if (cs && v > 95) v = 95; }
          if (key === 'hr') { sz.forEach(function (q) { v += seizureAt(q, t, 'hr'); }); }
          if (key === 'spo2' || key === 'spo2b') { sz.forEach(function (q) { v += seizureAt(q, t, 'spo2'); }); }
          v += nk.slow[i] + nk.fast[i];
          jag.forEach(function (q) { if (q.ch === key && t >= q.t0 && t <= q.t1) { var f = Math.sin(Math.PI * (t - q.t0) / (q.t1 - q.t0)); v += q.amp * (0.4 + f) * (2 * hash(i, q.seed) - 1); } });
          if (c.derive) { var base = o[c.derive.of][j], ppv = o[c.derive.pp][j]; v = base + c.derive.k * ppv + nk.fast[i]; tv = o.truth[c.derive.of][j] + c.derive.k * o.truth[c.derive.pp][j]; }
          if (key === 'hr') v -= dip * 1.6;
          if (key === 'spo2' || key === 'spo2b') v -= dip;
          if (key === 'cer' || key === 'cer2') v -= cerDip;
          if (key === 'ren') v -= cerDip * 0.4;
          if (NIRS[key]) {
            var a = nz.art[key][i]; o.art[key][j] = a; if (a) v -= (key === 'ren' ? 24 : 22);
            v = Math.max(15, v); tv = Math.max(15, tv);
          }
          if (key === 'spo2' || key === 'spo2b') { v = Math.max(60, Math.min(100, v)); tv = Math.min(100, tv); }
          if (nz.q && nz.q[key] && !(NIRS[key] && nz.art[key][i])) v = Math.round(v / nz.q[key]) * nz.q[key];   // monitors display whole numbers
          if (hid) { v = null; tv = null; }
          o[key][j] = v; o.truth[key][j] = tv;
        });
      }
      return o;
    }
    function avgLast(sr, key, n) {
      n = n || 12; var sum = 0, c = 0, a = sr.art[key], i;
      for (i = Math.max(0, sr.last - n + 1); i <= sr.last; i++) { if (a && a[i]) continue; sum += sr[key][i]; c++; }
      return c ? sum / c : sr[key][sr.last];
    }
    C.series = series;
    C.currentValues = function (s) { var sr = series(s), out = {}; def.meta.channels.forEach(function (c) { out[c.key] = avgLast(sr, c.key); }); return out; };
    C.hasSensor = function (s, key) { var c = CHK[key]; return !(c && c.needs) || !!s.flags[c.needs]; };
    C.rowShown = function (s, key) { var c = CHK[key]; return !c.hideUntil || !!s.flags[c.hideUntil]; };

    /* ----- state machine ----- */
    C.initialState = function () {
      var s = { t: 0, node: def.start, n: { tried: [], wrongs: 0 }, visited: [def.start], used: {}, flags: {}, wp: {}, over: [], log: [], votes: 0, done: false, endT: null, lastResult: null };
      def.meta.channels.forEach(function (c) { s.wp[c.key] = []; });
      def.init(s, H);
      return s;
    };
    function labelOf(o, s) { return typeof o.label === 'function' ? o.label(s) : o.label; }
    function visible(o, s) {
      if (s.n.hinted === o.id) return true;
      if (o.show && !o.show(s, s.n)) return false;
      var key = o.key || o.id;
      if (o.once === 'hide' && s.used[key]) return false;
      if (o.id === 'observe' && s.n.tried.indexOf('observe') >= 0) return false;
      return true;
    }
    C.prompt = function (s) {
      var node = def.nodes[s.node], p = { stage: s.node, title: '', body: '', options: [], meta: '' };
      if (s.done) { p.title = 'Case complete'; return p; }
      p.title = typeof node.title === 'function' ? node.title(s) : node.title;
      p.body = node.body(s, H);
      p.meta = 'Decision ' + (s.votes + 1);
      node.opts.forEach(function (o) {
        if (!visible(o, s)) return;
        var key = o.key || o.id, used = s.n.tried.indexOf(o.id) >= 0 || (o.once === true && !!s.used[key]);
        p.options.push({ id: o.id, label: labelOf(o, s), used: used, hint: s.n.hinted === o.id });
      });
      return p;
    };
    function findOpt(s, id) { var node = def.nodes[s.node], r = null; node.opts.forEach(function (o) { if (o.id === id) r = o; }); return r; }
    function runOption(s, o, auto) {
      var start = s.t, key = o.key || o.id, text = '', mins, nodeId = s.node;
      mins = typeof o.mins === 'function' ? o.mins(s) : (o.mins == null ? 15 : o.mins);
      if (o.fx) text = o.fx(s, H) || '';
      s.t = Math.min(def.tMax, s.t + mins);
      s.used[key] = true;
      s.n.tried.push(o.id);
      var verdict = o.verdict, why = typeof o.why === 'function' ? o.why(s) : (o.why || '');
      if (verdict === 'wrong' && !auto) s.n.wrongs++;
      var label = labelOf(o, s);
      s.log.push({ t: start, id: o.id, short: o.short || label, label: auto ? 'Team: ' + label : label, verdict: auto ? 'assist' : verdict, why: why, mins: mins, node: nodeId, auto: !!auto });
      var res = { title: o.title ? (typeof o.title === 'function' ? o.title(s) : o.title) : label, text: text, minutes: mins, verdict: auto ? 'assist' : verdict, why: why, scene: '' };
      if (o.media) res.media = typeof o.media === 'function' ? o.media(s) : o.media;
      var nxt = typeof o.next === 'function' ? o.next(s) : o.next;
      if (nxt) {
        if (nxt === 'END') { s.done = true; s.endT = s.t; }
        else { s.node = nxt; s.n = { tried: [], wrongs: 0 }; s.visited.push(nxt); }
        var cut = typeof o.cut === 'function' ? o.cut(s) : o.cut;
        if (cut) {
          var lr0 = s.lastResult; s.lastResult = null; res.pre = clone(s); s.lastResult = lr0; res.tBefore = s.t;
          var endT = cut.to != null ? cut.to : s.t + cut.add;
          if (cut.fx) cut.fx(s, H, endT);
          s.t = Math.min(def.tMax, endT);
          res.scene = typeof cut.line === 'function' ? cut.line(s) : cut.line;
        }
      }
      return { res: res, moved: !!nxt };
    }
    C.apply = function (s0, id) {
      var s = clone(s0), o = findOpt(s, id);
      if (!o) throw new Error('unknown option ' + id + ' at ' + s.node);
      s.votes++;
      var first = runOption(s, o, false), res = first.res;
      if (s.done && def.outcome) res.text += ' ' + def.outcome(s, H);
      s.lastResult = res;
      return s;
    };

    C.hint = function (s0) {
      if (s0.done) return null;
      var s = clone(s0), node = def.nodes[s.node], found = null;
      node.opts.forEach(function (o) {
        if (found || o.verdict !== 'right') return;
        var key = o.key || o.id;
        if (s.n.tried.indexOf(o.id) >= 0 || (o.once === true && s.used[key]) || (o.once === 'hide' && s.used[key])) return;
        if (visible(o, s)) return;
        found = o;
      });
      if (!found) return null;
      s.n.hinted = found.id; s.hints = (s.hints || 0) + 1;
      return s;
    };

    /* ----- summary and debrief ----- */
    C.summary = function (s) {
      var rows = def.summaryRows(s, H), obs = s.log.filter(function (e) { return e.id === 'observe' && !e.auto && e.verdict === 'wrong'; }).length;
      return { rows: rows, hints: s.hints || 0, observe: obs, votes: s.votes, elapsed: s.endT != null ? s.endT : s.t, note: def.summaryNote ? def.summaryNote(s, H) : '' };
    };
    C.debrief = function (s) {
      var picked = {}, wrong = [], mid = [], not = [], seen = {};
      s.log.forEach(function (e) {
        picked[e.node + '|' + e.id] = true;
        if (e.verdict === 'wrong') wrong.push({ label: e.label, why: e.why, mins: e.mins, node: def.nodes[e.node].heading });
        if (e.verdict === 'reasonable') mid.push({ label: e.label, why: e.why, mins: e.mins, node: def.nodes[e.node].heading });
      });
      s.visited.forEach(function (nid) {
        if (seen[nid]) return; seen[nid] = true;
        var node = def.nodes[nid];
        node.opts.forEach(function (o) {
          if (o.verdict === 'right' || picked[nid + '|' + o.id]) return;
          if (o.hideFromDebrief) return;
          not.push({ label: labelOf(o, s), why: typeof o.why === 'function' ? o.why(s) : (o.why || ''), node: node.heading });
        });
      });
      return {
        path: s.log.map(function (e, i) { return { n: i + 1, label: e.label, verdict: e.verdict, why: e.why, mins: e.mins, phase: (def.nodes[e.node].phase || def.nodes[e.node].heading) }; }),
        wrongPicked: wrong, reasonablePicked: mid, notPicked: not, teaching: def.meta.teaching, extra: def.debriefExtra ? def.debriefExtra(s, H) : '', summary: C.summary(s)
      };
    };
    C.clockLabel = function (t) { return def.meta.clockLabel(t); };
    return C;
  }

  var API = { makeCase: makeCase, STEP: STEP, T_MIN: T_MIN, smooth: smooth, clone: clone };
  root.NirsEngine = API;
  root.NirsCases = root.NirsCases || {};
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
