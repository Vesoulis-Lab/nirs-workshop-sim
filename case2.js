/* Case 2: cooled HIE infant with oliguria, then seizures, then a rewarming decision. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 20, CUT2 = 1500, CUT3 = 3120;
  function hourLabel(t) { return 'Hour ' + (HOUR0 + t / 60).toFixed(1).replace('.0', ''); }

  var meta = {
    id: 'case2', num: 2, title: 'Case 2: NIRS during cooling for HIE', subtitle: 'Soft blood pressures, seizures and rewarming',
    blurb: 'A 38-week baby on whole-body cooling with soft blood pressures, a flat cerebral rSO2 and a falling renal rSO2. Three decisions across 52 hours.',
    level: 'Intermediate', optional: false, hourAt0: HOUR0, startClock: [14, 0], clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 60, hi: 160, ticks: [80, 100, 130], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 80, hi: 100, ticks: [85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30, 45, 60], thr: 38, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'The flat, high cerebral rSO2 on cooling was **falsely reassuring**. It represented limited cerebral oxygen extraction and hid the heart failure. The **renal NIRS signal provided the real story**: worsening AKI due to poor perfusion.',
      'Seizures can appear on NIRS as **repeated, modest dip-and-rebound events** in the cerebral channel, often with a subtle heart rate dip and a brief SpO2 dip. MABP and renal rSO2 usually stay unchanged. Large cerebral drops with seizures often accompany a systemic desaturation, so look for a hypoxic event as well. **EEG confirms the seizures.**',
      '**Not every NIRS change needs a test or a treatment.** The slow fall in cerebral rSO2 during rewarming is expected and reflects increased cerebral metabolic demand, not pathology.'
    ]
  };

  function cut2(s, H, endT) {
    H.setAt(s, 'ren', endT - 360, [[330, 53]]);
    s.hideBefore = endT - 90;
    if (s.flags.overload) H.set(s, 'spo2', [[60, 93]]);
    H.seizures(s, endT - 55, 5);
  }
  function cut3(s, H, endT) {
    s.hideBefore = null;
    H.setAt(s, 'cer', endT - 360, [[360, 80], [540, 75]]);
    H.setAt(s, 'ren', endT - 360, [[360, 50]]);
  }
  function tried2(s, n) { return n.tried.length >= 2; }

  var def = {
    meta: meta, seed: 202, tMax: 3600, start: 'N1', noiseScale: { cer: 0.45 },
    init: function (s) {
      s.wp.hr = [[-360, 92], [0, 92]]; s.wp.spo2 = [[-360, 97], [0, 97]]; s.wp.map = [[-360, 36.5], [0, 36.5]];
      s.wp.cer = [[-360, 87], [0, 87]]; s.wp.ren = [[-360, 72], [0, 48], [480, 16]];
    },
    nodes: {
      N1: {
        heading: 'Hour 20: soft blood pressures', phase: 'Hour 20: soft blood pressures', title: 'What do we do next?',
        body: function (s, H) { return '38 weeks, 3.6 kg, cord pH 6.9, base deficit 18, **moderate to severe encephalopathy**, **cooling started at 3.5 hours of life**, **now 20 hours old**. The nurse reports **soft blood pressures** and a **urine output of 0.1 mL/kg/h**. Heart rate has been in the 90s, consistent with cooling. Over the last hours the **renal rSO2 has been trending down** and the cerebral rSO2 has been flat.'; },
        opts: [
          { id: 'bolus', label: 'Give a fluid bolus', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'Volume **does not fix failing ventricles**. MABP and the NIRS values rise briefly and then fall back, and fluid causes pulmonary edema in heart failure.',
            fx: function (s, H) { H.bump(s, 'map', 5, 8, 45); H.bump(s, 'cer', 2, 8, 45); H.bump(s, 'ren', 3, 8, 45); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return '**MABP rises about 5 mmHg** and both rSO2 values rise slightly for roughly 45 minutes, then settle back. **SpO2 drifts down to about 91%** and the chest X-ray shows **pulmonary edema**.'; } },
          { id: 'dopamine', label: 'Start dopamine', short: 'Dopamine', verdict: 'reasonable', mins: 20, once: true,
            why: 'Dopamine is not preferred here. It raises MABP and heart rate but does not fix the failing heart, so **renal rSO2 stays the same**.',
            fx: function (s, H) { H.off(s, 'map', 8, 15); H.set(s, 'hr', [[15, 115]]); s.flags.dopamine = true; return '**MABP rises 8 mmHg** and the **heart rate rises to 115 beats/min**. Renal rSO2 is unchanged.'; } },
          { id: 'echo', label: 'Order an echo', short: 'Echo', verdict: 'right', mins: 20, why: 'The echo finds the cause: biventricular failure.',
            fx: function (s) { s.flags.echo = true; return 'Echo shows **biventricular failure**.'; }, next: 'N1b' },
          { id: 'rus', label: 'Check a renal ultrasound', short: 'Renal US', verdict: 'reasonable', mins: 30, once: true,
            why: 'The renal ultrasound shows the kidneys are under-perfused, which the renal rSO2 already showed, but **it does not find the cause**.',
            fx: function () { return 'Renal ultrasound: **normal anatomy**, and Doppler shows a **markedly elevated resistive index**. The traces are unchanged.'; } },
          { id: 'observe', label: 'Observe and do nothing for 60 min', short: 'Observe', verdict: 'wrong', mins: 60,
            why: 'Renal rSO2 **keeps falling**. By the time urine output and creatinine move, the AKI is already established.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 38], [480, 16]]); H.set(s, 'cer', [[60, 83]]); return 'After 60 minutes the **renal rSO2 has fallen to about 38%** and the **cerebral rSO2 has slipped to about 83%**.'; } }
        ]
      },
      N1b: {
        heading: 'Hour 20: echo shows biventricular dysfunction', phase: 'Hour 20: soft blood pressures', title: 'The echo shows biventricular failure. What now?',
        body: function (s, H) { return '**Echo shows biventricular failure.**'; },
        opts: [
          { id: 'epi', label: 'Start low-dose epinephrine', short: 'Epinephrine', verdict: 'right', mins: 60,
            why: 'Low-dose epinephrine supports both ventricles, so **output and renal perfusion recover**.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 68]]); H.off(s, 'map', 4, 60); H.set(s, 'hr', [[60, 98]]); s.flags.epi = true; s.epiT = s.t; return '**Renal rSO2 rises to about 68%** over the hour. MABP is up about 4 mmHg and the heart rate is up to about 98 beats/min.'; },
            next: 'D2', cut: { to: CUT2, fx: cut2, line: function (s) { return 'Scene cut to hour 45. The baby has been stable on low-dose epinephrine. Only the last hour and a half of data is shown.'; } } },
          { id: 'dopamine', label: 'Start dopamine', short: 'Dopamine', verdict: 'reasonable', mins: 20, once: true,
            why: 'Dopamine is not preferred here. It raises MABP and heart rate but **does not fix the failing heart**.',
            fx: function (s, H) { H.off(s, 'map', 8, 15); H.set(s, 'hr', [[15, 115]]); return '**MABP rises 8 mmHg** and the **heart rate rises to 115 beats/min**. Renal rSO2 is unchanged.'; } },
          { id: 'bolus', label: 'Give a fluid bolus', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'Volume **does not fix failing ventricles and causes pulmonary edema in heart failure**.',
            fx: function (s, H) { H.bump(s, 'map', 5, 8, 45); H.bump(s, 'cer', 2, 8, 45); H.bump(s, 'ren', 3, 8, 45); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return 'MABP and both rSO2 values rise slightly for roughly 45 minutes, then settle back. **SpO2 drifts down to about 91%** and the chest X-ray shows **pulmonary edema**.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The cause is known, and the renal rSO2 keeps falling while **the team waits**.', fx: function () { return '**Renal rSO2 is still falling.**'; } }
        ]
      },
      D2: {
        heading: 'Hour 45: the cerebral NIRS keeps dropping', phase: 'Hour 45: the cerebral NIRS keeps dropping', title: 'What do we do next?',
        body: function (s, H) { return 'It is now hour 45. Video EEG was stopped after 24 hours without seizures.' + (s.flags.overload ? ' **Oxygen need has stayed higher** since the earlier fluid bolus and pulmonary edema.' : '') + ' The nurse tells you the baby **keeps having cerebral NIRS drops, with small heart rate drops and brief SpO2 dips**.'; },
        opts: [
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'reasonable', mins: 15, why: 'The gas is reasonable, but it **does not explain a cerebral rSO2 that keeps dropping in repeated events**.', fx: function () { return 'Blood gas: **pH 7.34, pCO2 41 mmHg**. The cerebral trace is unchanged.'; } },
          { id: 'cxr', label: 'Check endotracheal tube position on X-ray', short: 'Chest X-ray', verdict: 'reasonable', mins: 15, once: true, why: 'The tube position is fine, so **this does not explain the cerebral rSO2 events**.', fx: function () { return 'Chest X-ray: **endotracheal tube in good position**. The cerebral trace is unchanged.'; } },
          { id: 'lytes', label: 'Check electrolytes', short: 'Lytes', verdict: 'reasonable', mins: 15, why: 'The electrolytes **do not explain the repeating events**.', fx: function () { return 'Electrolytes: **sodium 138 mmol/L, potassium 4.6 mmol/L, bicarbonate 22 mmol/L, chloride 104 mmol/L, ionized calcium 4.8 mg/dL**. The cerebral trace is unchanged.'; } },
          { id: 'eeg', label: 'Restart EEG', short: 'EEG', verdict: 'right', mins: 20, once: 'hide', show: function (s, n) { return n.tried.length >= 2 || !!s.flags.eeg; }, why: 'EEG confirms that each rSO2 dip is a seizure.',
            fx: function (s) { s.flags.eeg = true; return 'A video EEG is ordered and shows **repeated seizures**: each cerebral rSO2 dip **matches a seizure on the EEG**.'; }, next: function () { return null; } },
          { id: 'pheno', label: 'Give phenobarbital', short: 'Phenobarbital', verdict: 'right', mins: 20, show: function (s) { return !!s.flags.eeg; },
            why: 'Once seizures are confirmed on EEG, phenobarbital treats them.',
            fx: function (s, H) { H.stopSeizures(s, s.t + 20); s.flags.treated = true; return 'Phenobarbital is loaded. **The events stop within about 20 minutes.**'; },
            next: 'D3', cut: { to: CUT3, fx: cut3, line: 'Scene cut to hour 72. Rewarming has started and the most recent creatinine is 2.1 mg/dL.' } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The cerebral rSO2 keeps dropping while **the cause goes unfound**.', fx: function () { return 'After 30 minutes the **cerebral rSO2 has dipped repeatedly again**. The pattern is unchanged.'; } }
        ]
      },
      D3: {
        heading: 'Hour 72: rewarming', phase: 'Hour 72: rewarming', title: 'What do we do next?',
        body: function (s, H) { return 'You notice that the **cerebral NIRS has been drifting down as the baby is rewarmed**.'; },
        opts: [
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'reasonable', mins: 30, once: true, why: 'A slow fall in cerebral rSO2 during rewarming is expected as metabolic demand returns, so **the gas changes nothing**.', fx: function () { return 'Blood gas: **pH 7.37, pCO2 40 mmHg**. The cerebral rSO2 **keeps drifting down**.'; } },
          { id: 'echo3', label: 'Order an echo', short: 'Echo', verdict: 'reasonable', mins: 30, once: true, why: 'Heart function has recovered, so **the echo does not explain the drift, which is the expected response to rewarming**.', fx: function () { return 'Echo: **improved biventricular function with normal filling**. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'hus', label: 'Check a head ultrasound', short: 'Head US', verdict: 'reasonable', mins: 30, once: true, why: 'The study is consistent with the previous one, so **the drift does not reflect new brain pathology**.', fx: function () { return 'Head ultrasound: **slit-like ventricles, consistent with the previous study**. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'lytes3', label: 'Check electrolytes', short: 'Lytes', verdict: 'reasonable', mins: 30, once: true, why: 'The electrolytes **do not explain a slow fall that matches rewarming**.', fx: function () { return 'Electrolytes: **sodium 140 mmol/L, potassium 4.4 mmol/L, bicarbonate 23 mmol/L, chloride 105 mmol/L, ionized calcium 4.9 mg/dL**. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'eeg3', label: 'Repeat the EEG', short: 'EEG', verdict: 'reasonable', mins: 30, once: true, why: 'The seizures were treated and the drift is slow, not episodic, so **another EEG adds cost without changing management**.', fx: function () { return 'EEG: **no electrographic seizures**. The cerebral rSO2 keeps drifting down.'; } },
          { id: 'observe', label: 'Do nothing', short: 'Do nothing', verdict: 'right', mins: 60, why: 'The slow fall is the expected response to rewarming, and the trace ends in the same place whether or not tests are sent.',
            fx: function () { return 'As rewarming continues, the cerebral rSO2 **stabilizes at 75%**.'; }, next: 'END' }
        ]
      }
    },
    outcome: function (s, H) { return 'The AKI was recognized from the renal NIRS before urine output or creatinine caught up, and the seizures were treated once confirmed. Case complete.'; },
    summaryRows: function (s, H) {
      var sz = s.over.filter(function (o) { return o.k === 'sz'; })[0], events = sz ? Math.max(0, Math.floor(((sz.t1 == null ? s.t : sz.t1) - sz.t0) / 10)) : 0;
      var tests = s.log.filter(function (e) { return e.node === 'D3' && e.verdict !== 'right'; }).length;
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
