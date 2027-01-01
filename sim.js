/* Case 1 simulator: state machine and placeholder physiology.
   Pure logic, no DOM, so it can be tested in Node.
   Time is in minutes. t = 0 is the decision point (the nurse's comment).
   All numbers are placeholders for the clinician to correct. */
(function (root) {
  'use strict';

  var STEP = 0.5;
  var T_MIN = -480, T_MAX = 300;
  var N = Math.round((T_MAX - T_MIN) / STEP) + 1;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function randn(rng) {
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  function buildNoise(seed) {
    var rng = mulberry32(seed);
    function ar1(phi, sigma) {
      var a = new Float32Array(N), x = 0, s = sigma * Math.sqrt(1 - phi * phi);
      for (var i = 0; i < N; i++) { x = phi * x + s * randn(rng); a[i] = x; }
      return a;
    }
    function white(sigma) {
      var a = new Float32Array(N);
      for (var i = 0; i < N; i++) a[i] = sigma * randn(rng);
      return a;
    }
    var nz = {
      hr: { slow: ar1(0.98, 3), fast: white(1.2) },
      spo2: { slow: ar1(0.9, 0.5), fast: white(0.4) },
      map: { slow: ar1(0.985, 1.2), fast: white(0.5) },
      cer: { slow: ar1(0.99, 1.5), fast: white(0.7) },
      ren: { slow: ar1(0.985, 2.2), fast: white(1.4) },
      desat: new Float32Array(N),
      artC: new Uint8Array(N),
      artR: new Uint8Array(N)
    };
    // Brief desaturation events, each with a heart rate dip and a small lagged cerebral dip.
    var t = T_MIN + 10 + rng() * 20;
    while (t < T_MAX - 5) {
      var dur = 1 + rng() * 2.5, depth = 5 + rng() * 7;
      for (var i = 0; i < N; i++) {
        var ti = T_MIN + i * STEP, x = (ti - t) / dur;
        if (x >= 0 && x <= 1) nz.desat[i] = Math.max(nz.desat[i], depth * (x < 0.4 ? x / 0.4 : (1 - x) / 0.6));
      }
      t += 25 + rng() * 40;
    }
    // Rare sensor dropouts (brief spikes down) on the NIRS channels.
    function drops(mask, count) {
      for (var k = 0; k < count; k++) {
        var idx = Math.floor(40 + rng() * (N - 80));
        var len = 1 + Math.floor(rng() * 2);
        for (var j = 0; j < len; j++) mask[idx + j] = 1;
      }
    }
    drops(nz.artC, 3);
    drops(nz.artR, 4);
    // Real-recording texture replaces the simple noise when it is loaded (the draws above still happen, so event timing is unchanged).
    if (root.NirsSignals && root.NirsSignals.ready()) {
      var ks = ['hr', 'spo2', 'map', 'cer', 'ren'], sg = root.NirsSignals.make(seed, ks, N, STEP, null);
      ks.forEach(function (k) { if (sg[k]) nz[k] = { slow: sg[k].dev, fast: new Float32Array(N) }; });
      nz.q = true;
    }
    return nz;
  }
  var NOISE = buildNoise(7);

  function effects(ev, t) {
    var a = smooth((t + 480) / 420);          // anemia develops over the lead-in
    var c = smooth((t + 240) / 20);           // hypocarbia from a ventilator change 4 h ago
    if (ev.transfuse != null && t >= ev.transfuse) a = 1 - smooth((t - ev.transfuse) / 30);
    if (ev.vent != null && t >= ev.vent) c = 1 - smooth((t - ev.vent) / 15);
    var f = ev.fio2 != null ? smooth((t - ev.fio2) / 10) : 0;
    var b = ev.bolus != null ? smooth((t - ev.bolus) / 5) * (1 - smooth((t - ev.bolus - 10) / 50)) : 0;
    return { a: a, c: c, f: f, b: b };
  }

  function series(state) {
    var ev = state.ev;
    var last = Math.min(N - 1, Math.round((state.t - T_MIN) / STEP));
    var o = { t: [], hr: [], spo2: [], map: [], cer: [], ren: [], trueCer: [], trueRen: [], artC: [], artR: [], last: last };
    for (var i = 0; i <= last; i++) {
      var t = T_MIN + i * STEP;
      var e = effects(ev, t);
      var dr = t > 0 ? Math.min(1, t / 240) : 0;
      var dip = NOISE.desat[i];
      var cerDip = 0;
      if (i >= 1) cerDip = Math.max(NOISE.desat[Math.max(0, i - 1)], NOISE.desat[Math.max(0, i - 2)]) * 0.45;
      var defC = (e.a + e.c) / 2, defR = e.a;
      var cerTrue = 65 - 15 * e.a - 15 * e.c + 6 * e.f * defC + 1 * e.b - 8 * dr * defC;
      var renTrue = 70 - 15 * e.a + 5 * e.f * defR + 0.5 * e.b - 4 * dr * e.a;
      var cer = cerTrue + NOISE.cer.slow[i] + NOISE.cer.fast[i] - cerDip;
      var ren = renTrue + NOISE.ren.slow[i] + NOISE.ren.fast[i] - cerDip * 0.4;
      if (NOISE.artC[i]) cer -= 22;
      else if (NOISE.q) cer = Math.round(cer);
      if (NOISE.artR[i]) ren -= 24;
      else if (NOISE.q) ren = Math.round(ren);
      o.t.push(t);
      var Q = NOISE.q ? Math.round : function (x) { return x; };       // monitors show whole numbers
      o.hr.push(Q(148 + 6 * e.a + NOISE.hr.slow[i] + NOISE.hr.fast[i] - dip * 1.6));
      o.spo2.push(Q(Math.max(70, Math.min(100, 94.5 + 4 * e.f + NOISE.spo2.slow[i] + NOISE.spo2.fast[i] - dip))));
      o.map.push(Q(34 + 9 * e.b + NOISE.map.slow[i] + NOISE.map.fast[i]));
      o.cer.push(cer);
      o.ren.push(ren);
      o.trueCer.push(cerTrue);
      o.trueRen.push(renTrue);
      o.artC.push(NOISE.artC[i]);
      o.artR.push(NOISE.artR[i]);
    }
    return o;
  }

  function initialState() {
    return {
      t: 0, nirs: 'none', gas: false, cbc: false, labsFirst: false,
      fixedVent: false, fixedHb: false, fio2Used: false, bolusUsed: false,
      observeStage: 0, wrongStage: 0,
      ev: { vent: null, transfuse: null, fio2: null, bolus: null },
      log: [], votes: 0, done: false, endT: null, lastResult: null, nirsT: null
    };
  }
  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  function stageKey(s) { return [s.nirs, s.gas, s.cbc, s.fixedVent, s.fixedHb].join('|'); }

  function stageOf(s) {
    if (s.done) return 'done';
    if (s.nirs === 'none' && !s.labsFirst) return 'nirs';
    if (!s.gas && !s.cbc) return 'workup';
    return 'manage';
  }

  function currentValues(state) {
    var sr = series(state), n = 12, out = { cer: null, ren: null, hr: null, spo2: null, map: null };
    function avg(arr, art) {
      var sum = 0, c = 0;
      for (var i = Math.max(0, arr.length - n); i < arr.length; i++) {
        if (art && art[i]) continue;
        sum += arr[i]; c++;
      }
      return c ? sum / c : arr[arr.length - 1];
    }
    out.cer = avg(sr.cer, sr.artC); out.ren = avg(sr.ren, sr.artR);
    out.hr = avg(sr.hr); out.spo2 = avg(sr.spo2); out.map = avg(sr.map);
    return out;
  }

  function prompt(s) {
    var st = stageOf(s), p = { stage: st, title: '', body: '', options: [] };
    function opt(id, label, hint) { p.options.push({ id: id, label: label, hint: hint || '', used: false }); }
    if (st === 'done') { p.title = 'Case complete'; return p; }
    var v = currentValues(s);
    if (st === 'nirs') {
      p.title = 'Add NIRS?';
      p.body = s.t === 0 && s.votes === 0
        ? '28 weeks, 1.1 kg, day 3, ventilated. You are just starting your shift. Overnight sign-out was **"stable night, adjusted ventilator in response to pCO2 60 on morning blood gas"**. The bedside nurse says: **"She just looks different to me."**'
        : 'Still only the **conventional vitals** on the screen.';
      opt('place_both', 'Place cerebral and renal NIRS');
      opt('place_cerebral', 'Place cerebral NIRS only');
      opt('labs_first', 'Send a blood gas and CBC');
      if (s.observeStage < 1) opt('observe', 'Keep watching the vitals');
      return p;
    }
    var known = [];
    if (s.gas) known.push('**PaCO2 28 mmHg**');
    if (s.cbc) known.push('**hemoglobin 7.9 g/dL, hematocrit 24%**');
    var nirsTxt = s.nirs === 'both' ? 'Cerebral and renal NIRS are on.'
      : s.nirs === 'cerebral' ? 'Cerebral NIRS is on.' : 'No NIRS is on.';
    var labTxt = known.length ? ' Known: ' + known.join('; ') + '.' : '';
    p.body = nirsTxt + labTxt;
    if (s.nirs === 'none') { opt('place_both', 'Place cerebral and renal NIRS'); opt('place_cerebral', 'Place cerebral NIRS only'); }
    else if (s.nirs === 'cerebral') opt('place_both', 'Add renal NIRS');
    if (st === 'workup') {
      p.title = 'What do you do next?';
      opt('gas', 'Send a blood gas');
      opt('cbc', 'Send a CBC');
    } else {
      p.title = 'What next?';
      if (s.gas && !s.fixedVent) opt('vent', 'Decrease minute ventilation to correct the PaCO2');
      if (s.cbc && !s.fixedHb) opt('transfuse', 'Transfuse red cells');
      if (!s.gas) opt('gas', 'Send a blood gas');
      if (!s.cbc) opt('cbc', 'Send a CBC');
    }
    opt('fio2', 'Increase FiO2');
    if (s.fio2Used) p.options[p.options.length - 1].used = true;
    opt('bolus', 'Give a fluid bolus');
    if (s.bolusUsed) p.options[p.options.length - 1].used = true;
    if (s.observeStage < 1) opt('observe', 'Observe for 30 minutes');
    return p;
  }

  function apply(s0, id) {
    var s = clone(s0), start = s.t, before = stageKey(s), text = '', label = '', dur = 0;
    s.votes++;
    switch (id) {
      case 'place_both':
        var upgrade = s.nirs === 'cerebral';
        s.nirs = 'both'; if (s.nirsT == null) s.nirsT = start; dur = 5; label = upgrade ? 'Renal NIRS added' : 'NIRS placed (cerebral and renal)';
        if (upgrade) { text = 'The renal sensor is on, and its data are presented as if it had been on the whole time: **renal rSO2 has been falling, less than the cerebral channel**.' + (s.ev.vent != null || s.ev.transfuse != null ? ' It has recovered since your treatment.' : ''); break; }
        text = 'Both sensors are on. The NIRS data are presented as if it had been on the whole time: over the last 6 hours **cerebral and renal rSO2 have been falling**, the cerebral channel more than the renal one. The vitals never showed it.';
        break;
      case 'place_cerebral':
        s.nirs = 'cerebral'; if (s.nirsT == null) s.nirsT = start; dur = 5; label = 'NIRS placed (cerebral only)';
        text = 'The cerebral sensor is on. The NIRS data are presented as if it had been on the whole time: **cerebral rSO2 slid from the low 60s to about 35%** over the last 6 hours. There is no renal channel to compare it with.';
        break;
      case 'labs_first':
        s.gas = true; s.cbc = true; s.labsFirst = true; dur = 15; label = 'Gas and CBC sent';
        text = 'Results: **PaCO2 28 mmHg**, **hemoglobin 7.9 g/dL, hematocrit 24%**. There is no NIRS on, so you cannot see what the brain or kidney are doing, or whether treatment is working.';
        break;
      case 'gas':
        s.gas = true; dur = 15; label = 'Blood gas sent';
        text = 'Blood gas: **PaCO2 28 mmHg**.';
        break;
      case 'cbc':
        s.cbc = true; dur = 15; label = 'CBC sent';
        text = 'CBC: **hemoglobin 7.9 g/dL, hematocrit 24%**.';
        break;
      case 'fio2':
        s.fio2Used = true; s.ev.fio2 = start; dur = 30; label = 'FiO2 increased';
        text = 'FiO2 increased. **SpO2 goes up to 98 to 100%.** ';
        if (s.nirs === 'none') text += 'There is no NIRS on, so the effect on the brain and kidney is unseen.';
        else if (s.fixedVent || s.fixedHb) text += 'The rSO2 values rise only a few more points and **do not close the gap that remains**.';
        else text += 'The rSO2 values rise only a few points and **fix neither cause**.';
        break;
      case 'bolus':
        s.bolusUsed = true; s.ev.bolus = start; dur = 30; label = 'Fluid bolus';
        text = 'Normal saline 10 mL/kg. **MABP rises, then slowly settles back** to where it started.' + (s.nirs === 'none' ? ' Nothing else on the monitor changes.' : ' The rSO2 values barely change.');
        break;
      case 'observe':
        dur = 30; label = 'Observed 30 min';
        text = s.nirs === 'none' ? '30 minutes later the vitals are unchanged. **Nothing on the conventional monitor has moved.**' : '30 minutes later the conventional vitals are unchanged and the **rSO2 values are no better**.';
        break;
      case 'vent':
        s.fixedVent = true; s.ev.vent = start; dur = 30; label = 'Minute ventilation decreased';
        if (s.nirs === 'none') text = 'Minute ventilation decreased and **PaCO2 comes back up**. Nothing on the conventional monitor changes.';
        else if (s.fixedHb) text = 'Minute ventilation decreased and PaCO2 comes back up. **Cerebral rSO2 returns to baseline.**';
        else {
          text = 'Minute ventilation decreased and PaCO2 comes back up. **Cerebral rSO2 climbs part of the way** and levels off.';
          if (s.nirs === 'both') text += ' Renal rSO2 does not change.';
        }
        break;
      case 'transfuse':
        s.fixedHb = true; s.ev.transfuse = start; dur = 45; label = 'Transfused';
        if (s.nirs === 'none') text = 'Red cells transfused. **The anemia is corrected.** Nothing on the conventional monitor changes.';
        else {
          text = s.fixedVent ? 'Red cells transfused. **Cerebral rSO2 returns to baseline.**' : 'Red cells transfused. **Cerebral rSO2 improves part of the way.**';
          if (s.nirs === 'both') text += ' **Renal rSO2 recovers fully.**';
        }
        break;
      default:
        throw new Error('unknown action ' + id);
    }
    s.t = Math.min(T_MAX, start + dur);
    s.log.push({ t: start, id: id, label: label });
    var wrong = (id === 'fio2' || id === 'bolus' || id === 'observe');
    if (wrong) { s.wrongStage++; if (id === 'observe') s.observeStage++; }
    else if (stageKey(s) !== before) { s.wrongStage = 0; s.observeStage = 0; }
    if (s.fixedVent && s.fixedHb) {
      s.t = Math.min(T_MAX, s.t + 30);
      s.done = true; s.endT = s.t;
      text += ' **Both problems are now corrected**' + (s.nirs === 'both' ? ' and cerebral and renal rSO2 are back to baseline' : s.nirs === 'cerebral' ? ' and the cerebral rSO2 is back to baseline' : '') + '. Case complete.';
    }
    s.lastResult = { title: label, text: text, minutes: s.t - start };
    return s;
  }

  function summary(s) {
    var sr = series(s), below45 = 0, below55 = 0, i;
    for (i = 0; i < sr.t.length; i++) {
      if (sr.t[i] < 0 || sr.artC[i]) continue;
      if (sr.trueCer[i] < 45) below45 += STEP;
      if (sr.trueCer[i] < 55) below55 += STEP;
    }
    var fixes = [];
    if (s.ev.vent != null) fixes.push({ name: 'Minute ventilation', t: s.ev.vent });
    if (s.ev.transfuse != null) fixes.push({ name: 'Transfusion', t: s.ev.transfuse });
    fixes.sort(function (a, b) { return a.t - b.t; });
    return {
      votes: s.votes, elapsed: s.endT != null ? s.endT : s.t,
      below45: below45, below55: below55, fixes: fixes,
      nirsAt: s.nirsT, blind: s.nirs === 'none', finalCer: Math.round(currentValues(s).cer),
      finalRen: Math.round(currentValues(s).ren)
    };
  }

  var API = {
    STEP: STEP, T_MIN: T_MIN, T_MAX: T_MAX,
    initialState: initialState, prompt: prompt, apply: apply, series: series,
    stageOf: stageOf, currentValues: currentValues, summary: summary
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Sim = API;
})(typeof window !== 'undefined' ? window : globalThis);
