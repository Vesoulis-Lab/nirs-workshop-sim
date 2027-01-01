/* Case 1 adapter: wraps the approved case 1 simulator (sim.js) in the shared case interface. */
(function (root) {
  'use strict';
  var S = root.Sim || require('./sim.js');
  var CAT = {
    place_both: { v: 'right', why: 'Both channels together show the cerebral fall is larger than the renal one, which points to two causes: anemia lowers both, hypocarbia only the brain.' },
    place_cerebral: { v: 'reasonable', why: 'The cerebral sensor shows the fall, but **with no renal channel to compare it with you cannot see that two different causes are at work**.' },
    labs_first: { v: 'reasonable', why: 'The labs are useful, but **with no NIRS on you cannot see the brain or kidney, or whether treatment is working**.' },
    gas: { v: 'right', why: 'The gas shows hypocarbia, which lowers cerebral rSO2 only.' },
    cbc: { v: 'right', why: 'The CBC shows anemia, which lowers both cerebral and renal rSO2.' },
    fio2: { v: 'reasonable', why: 'SpO2 was already normal. Extra oxygen lifts rSO2 a little but fixes neither cause.' },
    bolus: { v: 'reasonable', why: 'MABP was not the problem, so **volume changes nothing about the rSO2**.' },
    observe: { v: 'wrong', why: '' },
    vent: { v: 'right', why: 'Correcting the PaCO2 restores the cerebral deficit that hypocarbia caused.' },
    transfuse: { v: 'right', why: 'Red cells fix the anemia, the cause of the renal deficit and half of the cerebral one.' }
  };
  var NAMES = { place_both: 'Place cerebral and renal NIRS', place_cerebral: 'Place cerebral NIRS only', labs_first: 'Send a blood gas and CBC', gas: 'Send a blood gas', cbc: 'Send a CBC',
    fio2: 'Increase FiO2', bolus: 'Give a fluid bolus', observe: 'Observe', vent: 'Decrease minute ventilation to correct the PaCO2', transfuse: 'Transfuse red cells' };
  var SHORT = { place_both: 'NIRS on', place_cerebral: 'NIRS on', labs_first: 'Labs', gas: 'Gas', cbc: 'CBC', auto_labs: 'Labs', fio2: 'FiO2 up', bolus: 'Bolus', observe: 'Observe', vent: 'Vent', transfuse: 'Transfuse' };

  var meta = {
    id: 'case1', num: 1, title: 'Case 1: A preterm infant with hidden problems', subtitle: 'Falling cerebral rSO2 with stable vitals',
    blurb: 'A 28-weeker whose nurse says she "looks different" while every vital sign is normal. Two hidden causes, two partial fixes.',
    level: 'Beginner', optional: false, hourAt0: null, startClock: [7, 0], zeroLabel: 'nurse call', clockWord: 'Since nurse call', hasTruth: true,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 100, hi: 200, ticks: [120, 150, 180], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 80, hi: 100, ticks: [85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 15, hi: 60, ticks: [20, 40, 50], thr: 28, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true, needs: 'cer' },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true, needs: 'ren' }
    ],
    teaching: [
      '**Anemia lowers both the cerebral and renal channels; hypocarbia lowers only the cerebral one.** A low renal channel together with a lower cerebral channel points to **two causes**.',
      'Each fix is only partial, and the order in which you do them changes what you see along the way.',
      '**The conventional vitals never changed.** Without NIRS this baby looked fine the whole time.'
    ]
  };

  var OBS_OFF = 'The important physiology is not captured by conventional vital signs, but it is readily appreciated with NIRS.';
  var OBS_ON = 'Sometimes doing nothing is the right choice. Here the NIRS monitor showed ongoing tissue hypoxia and called for action.';
  function nirsOn(st) { return st.nirs === 'both' || st.nirs === 'cerebral'; }
  function obsWhy(st) { return nirsOn(st) ? OBS_ON : OBS_OFF; }
  function flagsOf(st) { return { cer: st.nirs === 'both' || st.nirs === 'cerebral', ren: st.nirs === 'both' }; }
  function whyFor(id, st) {
    var on = nirsOn(st), both = st.nirs === 'both';
    switch (id) {
      case 'gas': return on ? 'The gas shows hypocarbia, which lowers cerebral rSO2 only.' : 'The gas shows **hypocarbia**, which can be corrected.';
      case 'cbc': return on ? 'The CBC shows anemia, which lowers ' + (both ? 'both cerebral and renal rSO2.' : 'cerebral rSO2.') : 'The CBC shows **anemia**, which can be corrected with a transfusion.';
      case 'fio2': return on ? 'SpO2 was already normal. Extra oxygen lifts rSO2 a little but **fixes neither cause**.' : 'SpO2 was already normal, so extra oxygen **fixes neither cause**.';
      case 'bolus': return on ? 'MABP was not the problem, so **volume changes nothing about the rSO2**.' : 'MABP was not the problem, so **volume changes nothing**.';
      case 'vent': return on ? 'Correcting the PaCO2 restores the cerebral deficit that hypocarbia caused.' : 'Correcting the PaCO2 **fixes the hypocarbia**.';
      case 'transfuse': return on ? 'Red cells fix the anemia, the cause of ' + (both ? 'the renal deficit and half of the cerebral one.' : 'half of the cerebral deficit.') : 'Red cells **fix the anemia**.';
      default: return CAT[id] ? CAT[id].why : '';
    }
  }
  var C = {
    meta: meta,
    initialState: function () { return S.initialState(); },
    hasSensor: function (s, key) { var f = flagsOf(s); return key === 'cer' ? f.cer : key === 'ren' ? f.ren : true; },
    rowShown: function () { return true; },
    prompt: function (s) { var p = S.prompt(s); p.meta = s.done ? '' : 'Decision ' + (s.votes + 1); return p; },
    apply: function (s0, id) {
      var s = S.apply(s0, id), e = null, i;
      for (i = s.log.length - 1; i >= 0; i--) if (s.log[i].id === id) { e = s.log[i]; break; }
      var c = CAT[id] || { v: 'right', why: '' };
      c = { v: c.v, why: whyFor(id, s) };
      if (e) { e.verdict = c.v; e.why = c.why; e.short = SHORT[id]; e.mins = s.lastResult.minutes; e.node = 'main'; e.label = (id === 'place_both' && s0.nirs === 'cerebral') ? 'Add renal NIRS' : NAMES[id]; }
      if (id === 'observe' && e) { e.why = obsWhy(s0); c = { v: c.v, why: e.why }; }
      s.lastResult.verdict = c.v; s.lastResult.why = c.why; s.lastResult.scene = '';
      s.lastResult.title = (id === 'place_both' && s0.nirs === 'cerebral') ? 'Add renal NIRS' : NAMES[id];
      return s;
    },
    series: function (s) {
      var sr = S.series(s);
      return { t: sr.t, last: sr.last, i0: 0, hr: sr.hr, spo2: sr.spo2, map: sr.map, cer: sr.cer, ren: sr.ren,
        art: { cer: sr.artC, ren: sr.artR }, truth: { cer: sr.trueCer, ren: sr.trueRen, hr: sr.hr, spo2: sr.spo2, map: sr.map } };
    },
    currentValues: function (s) { return S.currentValues(s); },
    clockLabel: function (t) { return (t >= 0 ? '+' : '') + Math.round(t) + ' min'; },
    summary: function (s) {
      var m = S.summary(s), nirsLine = m.blind ? 'Never placed' : (m.nirsAt === 0 ? 'At the first decision' : 'At +' + Math.round(m.nirsAt) + ' min');
      var order = m.fixes.map(function (f) { return f.name + ' (+' + Math.round(f.t) + ')'; }).join(', then ');
      var note = m.blind ? 'No NIRS was ever placed, so the room never saw the cerebral deficit or the response to treatment.'
        : m.nirsAt > 0 ? 'The deficit was already present when the sensors went on. The NIRS data, shown as if the sensors had been on all along, revealed what the vitals had hidden.'
        : 'The sensors went on at the first decision, so every change was visible as it happened.';
      var obs = s.log.filter(function (e) { return e.id === 'observe'; }).length;
      return { rows: [['Case clock', '+' + Math.round(m.elapsed) + ' min'], ['NIRS placed', nirsLine], ['Fix order', order || 'None yet'],
        ['Cerebral rSO2 below 45%', Math.round(m.below45) + ' min after the nurse call'], ['Cerebral rSO2 below 55%', Math.round(m.below55) + ' min after the nurse call']],
        observe: obs, votes: m.votes, elapsed: m.elapsed, note: note };
    },
    debrief: function (s) {
      var picked = {}, wrong = [], mid = [], not = [];
      s.log.forEach(function (e) { picked[e.id] = true; if (e.verdict === 'wrong') wrong.push({ label: e.label, why: e.why, mins: e.mins, node: '' }); if (e.verdict === 'reasonable') mid.push({ label: e.label, why: e.why, mins: e.mins, node: '' }); });
      ['place_cerebral', 'labs_first', 'fio2', 'bolus', 'observe'].forEach(function (id) { if (!picked[id]) not.push({ label: NAMES[id], why: id === 'observe' ? obsWhy(s) : whyFor(id, s), node: '' }); });
      return { path: s.log.map(function (e, i) { return { n: i + 1, label: e.label, verdict: e.verdict, why: e.why, mins: e.mins }; }),
        wrongPicked: wrong, reasonablePicked: mid, notPicked: not, teaching: meta.teaching, extra: '', summary: C.summary(s) };
    }
  };
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case1 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
