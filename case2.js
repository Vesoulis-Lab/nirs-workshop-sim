/* Case 2: cooled HIE infant with oliguria, then seizures, then a rewarming decision. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 20, CUT2 = 1500, CUT3 = 3120;
  function hourLabel(t) { return 'Hour ' + (HOUR0 + t / 60).toFixed(1).replace('.0', ''); }

  var meta = {
    id: 'case2', num: 2, title: 'Case 2: cooled HIE infant, hour 20', subtitle: 'Oliguria, seizures and rewarming',
    blurb: 'A term baby on whole-body cooling with a high, flat cerebral rSO2 and falling renal rSO2. Three decisions across 52 hours.',
    level: 'Intermediate', minutes: '20 to 25 min', optional: false, hourAt0: HOUR0, clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 60, hi: 160, ticks: [80, 100, 130], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 80, hi: 100, ticks: [85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30, 45, 60], thr: 38, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'A high, flat cerebral rSO2 on cooling is not reassuring on its own. Here it hid evolving AKI: the kidneys were under-perfused because both ventricles were failing.',
      'Renal rSO2 fell before urine output or creatinine moved, flagging the evolving AKI. Low-dose epinephrine treated the cause; fluid and dopamine did not.',
      'Seizures show on NIRS as repeated dip-and-rebound events in the cerebral channel, often with subtle heart rate dips, while MABP, SpO2 and renal rSO2 stay flat. EEG confirms them.',
      'Not every NIRS change needs a test or a treatment. The slow fall in cerebral rSO2 during rewarming is expected, and extra tests only add cost.'
    ]
  };
  var VIT = ['hr', 'spo2', 'map', 'cer', 'ren'];

  function cut2(s, H, endT) {
    if (s.flags.overload) H.set(s, 'spo2', [[60, 93]]);
    H.seizures(s, endT - 55, 5);
  }
  function cut3(s, H, endT) {
    H.setAt(s, 'cer', endT - 360, [[360, 78], [540, 70]]);
  }

  var def = {
    meta: meta, seed: 202, tMax: 3600, start: 'N1', noiseScale: { cer: 0.45 },
    init: function (s) {
      s.wp.hr = [[-360, 92], [0, 92]]; s.wp.spo2 = [[-360, 97], [0, 97]]; s.wp.map = [[-360, 45], [0, 45]];
      s.wp.cer = [[-360, 87], [0, 87]]; s.wp.ren = [[-360, 72], [0, 48], [480, 16]];
    },
    nodes: {
      N1: {
        heading: 'Hour 20: oliguria', phase: 'Hour 20: oliguria', title: 'What do you do about the falling renal rSO2?',
        body: function (s, H) { return 'Term, 3.6 kg, cord pH 6.9, base deficit 18, whole-body cooling at 33.5 C, hour of life 20. **Urine output is 0.5 mL/kg/h** and the creatinine is 0.9 (a day-1 value, largely maternal). The **renal rSO2 has been falling** while the **cerebral rSO2 is high and flat**. A heart rate in the 90s is expected on cooling.'; },
        rescue: { wrongs: 2, opt: 'echo', say: 'The fellow steps in and does a bedside echo.' },
        opts: [
          { id: 'echo', label: 'Bedside echo', short: 'Echo', verdict: 'right', mins: 20, why: 'The echo finds the cause: poor function of both ventricles.',
            fx: function (s) { s.flags.echo = true; return 'Echo: poor function of both ventricles.'; }, next: 'N1b' },
          { id: 'bolus', label: 'Give a fluid bolus', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'Volume does not fix failing ventricles. MABP rises briefly, urine output and renal rSO2 do not change, and the lungs get wetter.',
            fx: function (s, H) { H.bump(s, 'map', 6, 8, 45); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return 'MABP rises about 6 for roughly 45 minutes. Urine output does not change and renal rSO2 is unchanged. SpO2 drifts down to about 91 and the chest X-ray shows pulmonary edema.'; } },
          { id: 'dopamine', label: 'Start dopamine', short: 'Dopamine', verdict: 'wrong', mins: 20, once: true,
            why: 'Dopamine raises MABP and heart rate but does not fix the failing heart, so renal rSO2 and urine output stay the same.',
            fx: function (s, H) { H.off(s, 'map', 8, 15); H.set(s, 'hr', [[15, 115]]); s.flags.dopamine = true; return 'MABP rises about 8 and the heart rate jumps to about 115. Urine output and renal rSO2 are unchanged.'; } },
          { id: 'observe', label: 'Observe and do nothing for 60 min', short: 'Observe', verdict: 'wrong', mins: 60,
            why: 'Renal rSO2 keeps falling. By the time urine output and creatinine move, the AKI is already established.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 40], [480, 16]]); return 'After 60 minutes renal rSO2 is about 40, urine output is 0.3 mL/kg/h and creatinine is 1.4 on the next draw.'; } }
        ]
      },
      N1b: {
        heading: 'Hour 20: echo shows biventricular dysfunction', phase: 'Hour 20: oliguria', title: 'Echo shows poor function of both ventricles. What now?',
        body: function (s, H) { return '**Both ventricles are poorly contractile.**'; },
        opts: [
          { id: 'epi', label: 'Start low-dose epinephrine', short: 'Epinephrine', verdict: 'right', mins: 60,
            why: 'Low-dose epinephrine supports both ventricles, so output and renal perfusion recover.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 68]]); H.off(s, 'map', 4, 60); H.set(s, 'hr', [[60, 98]]); s.flags.epi = true; s.epiT = s.t; return 'Renal rSO2 rises to about 68 over the hour and urine output recovers. MABP is up about 4 and the heart rate is up modestly.'; },
            next: 'D2', cut: { to: CUT2, fx: cut2, line: function (s) { return 'Scene cut to hour 45. The baby has been stable on low-dose epinephrine.' + (s.flags.overload ? ' The oxygen need has been a little higher since the earlier fluid.' : ''); } } },
          { id: 'dopamine', label: 'Start dopamine', short: 'Dopamine', verdict: 'wrong', mins: 20, once: true,
            why: 'Dopamine raises MABP and heart rate but does not fix the failing heart.',
            fx: function (s, H) { H.off(s, 'map', 8, 15); H.set(s, 'hr', [[15, 115]]); return 'MABP rises about 8 and the heart rate jumps to about 115. Renal rSO2 and urine output are unchanged.'; } },
          { id: 'bolus', label: 'Give a fluid bolus', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'Volume does not fix failing ventricles and makes the lungs wetter.',
            fx: function (s, H) { H.bump(s, 'map', 6, 8, 45); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return 'MABP rises briefly and urine output does not change. SpO2 drifts down to about 91 and the chest X-ray shows pulmonary edema.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The cause is known, and the renal rSO2 keeps falling while the team waits.', fx: function () { return 'Renal rSO2 is still falling.'; } }
        ]
      },
      D2: {
        heading: 'Hour 45: repeated cerebral events', title: 'What do you do about the cerebral rSO2 events?',
        body: function (s, H) { return 'Video EEG ran for 24 hours with no seizures and a discontinuous background, so it was taken off. Now the cerebral rSO2 shows **desaturations about every 10 minutes**, each lasting about 2 minutes, with subtle heart rate dips at the same moments. MABP, SpO2 and renal rSO2 are unchanged.'; },
        rescue: { wrongs: 2, opt: function (s) { return s.flags.eeg ? 'pheno' : 'eeg'; }, say: 'The team steps in.' },
        opts: [
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, why: 'The gas is normal. It does not explain events that repeat every 10 minutes.', fx: function () { return 'Blood gas: normal. The events continue.'; } },
          { id: 'lytes', label: 'Check electrolytes', short: 'Lytes', verdict: 'wrong', mins: 15, why: 'Electrolytes are normal, so this does not explain the repeating events.', fx: function () { return 'Electrolytes: normal. The events continue.'; } },
          { id: 'eeg', label: 'Restart EEG', short: 'EEG', verdict: 'right', mins: 20, once: 'hide', why: 'EEG confirms that each rSO2 dip is a seizure.',
            fx: function (s) { s.flags.eeg = true; return 'Electrographic seizures are confirmed: each cerebral rSO2 dip matches a seizure on the EEG.'; }, next: function () { return null; } },
          { id: 'pheno', label: 'Give phenobarbital', short: 'Phenobarbital', verdict: 'right', mins: 20, show: function (s) { return !!s.flags.eeg; },
            why: 'Once seizures are confirmed on EEG, phenobarbital treats them.',
            fx: function (s, H) { H.stopSeizures(s, s.t + 20); s.flags.treated = true; return 'Phenobarbital is loaded. The events stop within about 20 minutes.'; },
            next: 'D3', cut: { to: CUT3, fx: cut3, line: 'Scene cut to hour 72. Rewarming has started and creatinine is 2.1 (AKI).' } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The events keep coming every 10 minutes while the seizures stay untreated.', fx: function () { return 'Three more events. The pattern is unchanged.'; } }
        ]
      },
      D3: {
        heading: 'Hour 72: rewarming', title: 'The cerebral rSO2 is drifting down. What do you do?',
        body: function (s, H) { return '**Rewarming has started.** The **cerebral rSO2 is drifting slowly down** from its high baseline while every other channel is steady. Creatinine is 2.1, consistent with AKI.'; },
        rescue: { wrongs: 2, opt: 'observe', say: 'Everything is normal, so the team stands down.' },
        opts: [
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 30, why: 'Normal. A slow fall in cerebral rSO2 during rewarming is expected as metabolic demand returns.', fx: function () { return 'Blood gas: normal. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'wrong', mins: 30, why: 'Normal. The drift is the expected response to rewarming, not anemia.', fx: function () { return 'CBC: normal. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'hus', label: 'Check a head ultrasound', short: 'Head US', verdict: 'wrong', mins: 30, why: 'Unchanged from the previous study. The drift does not reflect new brain pathology.', fx: function () { return 'Head ultrasound: unchanged from the previous study. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'observe', label: 'Do nothing', short: 'Do nothing', verdict: 'right', mins: 60, why: 'The slow fall is the expected response to rewarming, and the trace ends in the same place whether or not tests are sent.',
            fx: function () { return 'Over the next hour the cerebral rSO2 keeps drifting toward about 70, the expected level as metabolic demand returns.'; }, next: 'END' }
        ]
      }
    },
    outcome: function (s, H) { return 'The AKI was recognized from the renal NIRS before urine output or creatinine caught up, and the seizures were treated once confirmed. Case complete.'; },
    summaryRows: function (s, H) {
      var sz = s.over.filter(function (o) { return o.k === 'sz'; })[0], events = sz ? Math.max(0, Math.floor(((sz.t1 == null ? s.t : sz.t1) - sz.t0) / 10)) : 0;
      var tests = s.log.filter(function (e) { return e.node === 'D3' && e.verdict === 'wrong'; }).length;
      return [
        ['Case clock', hourLabel(s.endT != null ? s.endT : s.t)],
        ['Renal rSO2 below 55%', Math.round(H.minutesBelow(s, 'ren', 55)) + ' min'],
        ['Fluid overload', s.flags.overload ? 'Yes, after a bolus' : 'No'],
        ['Seizure events before treatment', sz ? String(events) : 'None yet'],
        ['Tests ordered during rewarming', String(tests)]
      ];
    },
    debriefExtra: function () { return ''; }
  };
  var C = E.makeCase(def);
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case2 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
