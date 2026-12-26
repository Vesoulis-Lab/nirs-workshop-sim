/* Case 3: 25-week infant, early-onset sepsis, hypotension, then IVH. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 10, CUT2 = 480, CUT3 = 960;
  function hourLabel(t) { return 'Hour ' + (HOUR0 + t / 60).toFixed(1).replace('.0', ''); }
  var meta = {
    id: 'case3', num: 3, title: 'Case 3: 25-week infant, hour 10', subtitle: 'Early-onset sepsis, hypotension and IVH',
    blurb: 'A 25-weeker with a positive blood culture and a MABP at the edge. The cerebral rSO2 leads the MABP down, and a bleed follows on every path.',
    level: 'Advanced', optional: false, hourAt0: HOUR0, startClock: [3, 0], clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 120, hi: 220, ticks: [150, 180, 200], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 80, hi: 100, ticks: [85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 10, hi: 50, ticks: [15, 25, 35, 45], thr: 25, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'With impaired autoregulation the cerebral rSO2 follows the MABP passively, so NIRS shows the brain\'s perfusion directly. Here it fell before the MABP did.',
      'A slow, controlled MABP rise is safer than a fast one: hypoperfusion followed by abrupt reperfusion sets up IVH.',
      'The NIRS signature of the bleed (an abrupt rise followed by a fall to a lower level) appeared while HR, MABP and SpO2 stayed silent.',
      'After the bleed, check before you treat: a CBC (platelets had fallen to 25) came first, and transfusing blind would have been guessing. Platelets only change things when the count is really low.'
    ]
  };
  var VIT = ['hr', 'spo2', 'map', 'cer', 'ren'];
  function score(s, H, late) { return (s.flags.rapid ? 1 : 0) + (H.minutesBelow(s, 'map', 25) >= 30 ? 1 : 0) + (late ? 1 : 0); }

  var def = {
    meta: meta, seed: 303, tMax: 1500, start: 'D1', desats: true,
    init: function (s) {
      s.wp.hr = [[-360, 168], [0, 175], [120, 190]]; s.wp.spo2 = [[-360, 93], [0, 93]];
      s.wp.map = [[-360, 31], [0, 25], [40, 19], [200, 15]]; s.wp.cer = [[-360, 63], [-60, 62], [0, 50], [60, 15, 'lin']]; s.wp.ren = [[-360, 62], [0, 58], [240, 40]];
    },
    nodes: {
      D1: {
        heading: 'Hour 10: hypotension', phase: 'Hour 10: hypotension', title: 'What do you do about the hypotension?',
        body: function (s, H) { return '25 weeks, 610 g, **now 10 hours old**. Maternal chorioamnionitis and RDS on the ventilator. The admission **blood culture is positive for E. coli** (gram-negative sepsis) and antibiotics are already running. Over the last 6 hours the **MABP has drifted from about 31 to 25**, and over the last hour the **cerebral rSO2 has been falling ahead of it**.'; },
        rescue: { wrongs: 2, opt: 'norepi', say: 'The team starts norepinephrine.' },
        opts: [
          { id: 'bolus', label: 'Give a normal saline bolus, 10 mL/kg over 15 min', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'The bolus lifts the MABP only briefly, and the abrupt rise in cerebral perfusion sets up the germinal matrix to bleed. Then the MABP drifts back down.',
            fx: function (s, H) { H.set(s, 'map', [[10, 36], [40, 36], [100, 18]]); H.set(s, 'cer', [[10, 76], [30, 70], [100, 28]]); s.flags.rapid = true; return '**The MABP jumps to about 36 mmHg** within 10 minutes and the **cerebral rSO2 jumps with it to about 76%**. The effect lasts only about 30 minutes, then the MABP starts drifting back down.'; } },
          { id: 'norepi', label: 'Start norepinephrine and titrate slowly', short: 'Norepinephrine', verdict: 'right', mins: 60,
            why: 'Norepinephrine suits the vasodilated gram-negative sepsis picture, and a slow titration lifts the MABP gradually, avoiding the abrupt reperfusion that a bolus causes.',
            fx: function (s, H) { H.set(s, 'map', [[80, 33]]); H.set(s, 'cer', [[80, 70]]); H.set(s, 'ren', [[80, 64]]); H.set(s, 'hr', [[60, 170]]); s.flags.norepi = true; return '**The MABP climbs gradually to the low 30s mmHg** over the next hour or so. The cerebral rSO2 follows to about 70% and the renal rSO2 recovers.'; },
            next: 'D2', cut: { to: CUT2, fx: function (s, H, endT) { var v0 = H.val(s, 'cer', endT - 45); H.setAt(s, 'cer', endT - 45, [[10, v0 + 15], [25, 45], [300, 43, 'lin']]); }, line: 'Scene cut to hour 18. The MABP is in the low 30s on norepinephrine.' } },
          { id: 'hydro', label: 'Give hydrocortisone', short: 'Hydrocortisone', verdict: 'wrong', mins: 30, once: true,
            why: 'Hydrocortisone acts too slowly here. The MABP keeps falling while you wait, which adds time in hypoperfusion.',
            fx: function () { return 'Nothing changes in the first hour. **The MABP keeps falling and the cerebral rSO2 keeps falling ahead of it.**'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The cerebral rSO2 falls first and heads for the device floor, then the MABP follows, so the brain spends longer hypoperfused.',
            fx: function () { return '**The cerebral rSO2 falls to about 32% and is still dropping.** The MABP follows down toward 21 mmHg and the heart rate climbs.'; } }
        ]
      },
      D2: {
        heading: 'Hour 18: cerebral rise then fall', phase: 'Hour 18: cerebral rise then fall', title: 'The cerebral rSO2 has just risen and fallen. What do you do?',
        body: function (s, H) { return 'Over the last 40 minutes the **cerebral rSO2 rose about 15 points, then fell** and now sits flat and sluggish. **HR, MABP and SpO2 have not changed at all.**'; },
        rescue: { wrongs: 2, opt: 'us', say: 'The team gets the head ultrasound, but late.' },
        opts: [
          { id: 'us', label: 'Bedside head ultrasound', short: 'Head US', verdict: 'right', mins: 20,
            why: 'The abrupt rise then fall with silent vitals is the NIRS signature of a bleed, and the ultrasound confirms it.',
            fx: function (s, H) {
              var late = !!s.flags.lateD2 || s.n.tried.length >= 2, sc = score(s, H, late), g4 = sc >= 2;
              s.flags.late = late; s.flags.grade = g4 ? 4 : 3; s.flags.sev = sc;
              return 'Head ultrasound: ' + (g4 ? 'grade 4 intraventricular hemorrhage with periventricular infarction.' : 'grade 3 intraventricular hemorrhage.');
            },
            next: 'D3', cut: { to: CUT3, fx: function (s, H, endT) { H.swing(s, endT - 40, 3.5, 55); }, line: 'Scene cut about 6 hours later, to hour 26. The MABP swings are larger now and the cerebral rSO2 follows every one of them.' } },
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'wrong', mins: 15, once: 'hide',
            why: 'The platelet count matters later, but they say nothing about what is happening in the brain right now.',
            fx: function (s) { s.flags.cbc = true; return 'CBC: **platelets 45 \u00d710\u00b3/\u00b5L** and hemoglobin 10.5 g/dL. The cerebral trace is unchanged.'; } },
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, once: 'hide', why: 'The gas does not explain a rise then a fall in the cerebral rSO2.',
            fx: function () { return 'Blood gas: pH 7.29, pCO2 41 mmHg. The cerebral trace is unchanged.'; } },
          { id: 'observe', label: 'Assume sensor artifact and observe', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'A rise then a fall that persists with silent vitals is not artifact. Waiting delays recognition of the bleed.',
            fx: function (s) { s.flags.lateD2 = true; return 'Thirty minutes later the trace is still flat and sluggish.'; } }
        ]
      },
      D3: {
        heading: 'Hour 26: after the bleed', phase: 'Hour 26: after the bleed', title: 'The cerebral rSO2 follows every MABP swing. What now?',
        body: function (s, H) { return 'The earlier ultrasound showed a **grade ' + s.flags.grade + ' IVH**. Several hours later the **MABP is swinging** and the **cerebral rSO2 follows each swing**. There is no recent CBC.'; },
        rescue: { wrongs: 2, opt: function (s) { return !s.flags.cbc3 ? 'cbc3' : 'plate'; }, say: 'The team steps in.' },
        opts: [
          { id: 'cbc3', key: 'cbc3', label: 'Check a CBC', short: 'CBC', verdict: 'right', mins: 15, once: 'hide', show: function (s) { return !s.flags.cbc3; },
            why: 'A fresh CBC is needed before any transfusion. It shows the platelets have fallen to 25.',
            fx: function (s) { s.flags.cbc3 = true; return 'CBC: **platelets 25 \u00d710\u00b3/\u00b5L** and hemoglobin 10.5 g/dL.'; } },
          { id: 'plate', label: 'Transfuse platelets', short: 'Platelets', verdict: 'right', mins: 20, once: 'hide', show: function (s) { return !!s.flags.cbc3; },
            why: 'With platelets down at 25 and a fresh bleed, platelets are worth giving to limit extension. At a higher count they would not be.',
            fx: function (s, H) { s.flags.platelets = true; return 'Platelets are transfused. The traces do not change, but **the risk of extension falls**.'; }, next: 'END' },
          { id: 'rbc', label: 'Transfuse red cells', short: 'Red cells', verdict: 'wrong', mins: 30, once: true, show: function (s) { return !!s.flags.cbc3; },
            why: 'Hemoglobin is 10.5 g/dL, so red cells give only a small lift and do not address the bleed.',
            fx: function (s, H) { H.off(s, 'map', 3, 15); H.off(s, 'cer', 2, 15); return 'The MABP is up about 3 mmHg and the cerebral rSO2 up about 2 points. **The bleed itself is not addressed.**'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The swings continue and the cerebral rSO2 dips with every MABP dip, and the platelet count stays unknown.', fx: function () { return '**The MABP swings continue** and the cerebral rSO2 dips with each one.'; } }
        ]
      }
    },
    outcome: function (s, H) { return 'Final result: grade ' + s.flags.grade + ' IVH' + (s.flags.grade === 4 ? ' with periventricular infarction' : '') + '. The cerebral rSO2 changed before the MABP and the bleed appeared on NIRS while HR, MABP and SpO2 stayed silent. Case complete.'; },
    summaryRows: function (s, H) {
      return [
        ['Case clock', hourLabel(s.endT != null ? s.endT : s.t)],
        ['MABP below 25', Math.round(H.minutesBelow(s, 'map', 25)) + ' min'],
        ['Rapid reperfusion (bolus)', s.flags.rapid ? 'Yes' : 'No'],
        ['Bleed recognized', s.flags.us || s.flags.grade ? (s.flags.late ? 'Late' : 'Early') : 'Not yet'],
        ['IVH on the outcome slide', s.flags.grade ? 'Grade ' + s.flags.grade + (s.flags.grade === 4 ? ' with periventricular infarction' : '') : 'Not yet']
      ];
    },
    debriefExtra: function (s) {
      if (!s.flags.grade) return '';
      return '<p class="dx">Severity rule used here: add one for a rapid reperfusion, one for 30 or more minutes below the MABP line, and one for late recognition. A total of 0 to 1 gives grade 3; 2 to 3 gives grade 4 with periventricular infarction. This room scored ' + s.flags.sev + '.</p>';
    }
  };
  var C = E.makeCase(def);
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case3 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
