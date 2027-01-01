/* Case 3: 25-week infant, early-onset sepsis, hypotension, then IVH. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 10, CUT2 = 480, CUT3 = 960;
  function hourLabel(t) { return 'Hour ' + (HOUR0 + t / 60).toFixed(1).replace('.0', ''); }
  var meta = {
    id: 'case3', num: 3, title: 'Case 3: Managing septic shock in prematurity with NIRS', subtitle: 'Early-onset sepsis, hypotension and IVH',
    blurb: 'A 25-weeker with a positive blood culture and a MABP at the edge. The cerebral rSO2 leads the MABP down, and a bleed follows on every path.',
    level: 'Advanced', optional: false, hourAt0: HOUR0, startClock: [3, 0], clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 60, hi: 220, ticks: [80, 150, 200], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 60, hi: 100, ticks: [70, 85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 10, hi: 50, ticks: [15, 25, 35, 45], thr: 25, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'In septic shock, **poor perfusion can be detected earlier with NIRS** than with conventional blood pressure monitoring: here the cerebral rSO2 fell before the MABP did, and it showed that the brain was not being perfused well even when the other vital signs looked acceptable.',
      'NIRS helps you **identify a problem and also assess your response** to treatment. The cerebral and renal traces recovered when the fluid bolus was paired with norepinephrine: the bolus gave a quick rise and the pressor held it.',
      'Sick premature babies have **more impaired autoregulation**, so the cerebral rSO2 follows the MABP passively, rising with the bolus and falling as its effect fades, and hemodynamic instability **increases the risk of IVH**.',
      'An **IVH can be identified through a characteristic pattern on NIRS**, an abrupt rise followed by a fall to a lower, jagged baseline with silent HR, MABP and SpO2. Repeated dip-and-recover events with a subtle HR change can mean **seizures from a severe bleed**. The aEEG confirms the seizures, but they are a symptom: **the repeat head ultrasound finds the cause**.'
    ]
  };
  var VIT = ['hr', 'spo2', 'map', 'cer', 'ren'];
  function score(s, H, late) { return (H.minutesBelow(s, 'map', 25) >= 30 ? 1 : 0) + (late ? 1 : 0); }

  var def = {
    meta: meta, seed: 303, tMax: 1500, start: 'D1', desats: true,
    init: function (s) {
      s.wp.hr = [[-360, 168], [0, 175], [120, 190]]; s.wp.spo2 = [[-360, 93], [0, 93]];
      s.wp.map = [[-360, 31], [0, 25], [40, 19], [200, 15]]; s.wp.cer = [[-360, 63], [-60, 62], [0, 50], [60, 15, 'lin']]; s.wp.ren = [[-360, 62], [0, 58], [240, 40]];
    },
    nodes: {
      D1: {
        heading: 'Hour 10: hypotension', phase: 'Hour 10: hypotension', title: 'What do you do about the hypotension?',
        body: function (s, H) { return '25 weeks, 610 g, chorioamnionitis, **now 10 hours old**. Intubated on a conventional ventilator and received surfactant. You receive a call from the microbiology lab telling you that the **admission blood culture is positive for E. coli**. Over the last 6 hours the **MABP has drifted from about 31 to 25 mmHg**. On closer look, you see that the **cerebral rSO2 has also been falling**. On exam the baby is **warm, with bounding pulses and brisk capillary refill**.'; },
        opts: [
          { id: 'volnor', label: 'Give a normal saline bolus, 10 mL/kg over 15 min, and start norepinephrine', short: 'Bolus + norepinephrine', verdict: 'right', mins: 60,
            why: 'Warm, vasodilated gram-negative sepsis needs both volume and tone. The bolus restores preload and lifts the MABP quickly, and norepinephrine restores vascular tone and **holds** the pressure once the bolus effect fades. With impaired autoregulation the cerebral rSO2 follows the MABP passively, so it rises with the bolus and is then sustained by the pressor.',
            fx: function (s, H) { H.set(s, 'map', [[10, 36], [45, 34], [80, 33]]); H.set(s, 'cer', [[10, 72], [45, 69], [80, 70]]); H.set(s, 'ren', [[80, 64]]); H.set(s, 'hr', [[60, 170]]); s.flags.norepi = true; s.flags.bolus = true; return '**The MABP jumps to about 36 mmHg** within 10 minutes and the **cerebral rSO2 jumps with it to about 72%**: the brain is following the pressure passively. As the bolus effect fades, **norepinephrine holds the MABP in the low 30s**, the cerebral rSO2 settles near 70% and the renal rSO2 recovers.'; },
            next: 'D2', cut: { to: CUT2, fx: function (s, H, endT) { var v0 = H.val(s, 'cer', endT - 190); H.setAt(s, 'cer', endT - 190, [[1, v0 + 16], [119, v0 + 13], [132, 51], [300, 48, 'lin']]); H.jag(s, 'cer', endT - 190, endT, 5); }, line: 'Scene cut to hour 18. The MABP is in the low 30s on norepinephrine.' } },
          { id: 'dopamine', label: 'Start dopamine', short: 'Dopamine', verdict: 'reasonable', mins: 30, once: true,
            why: 'Dopamine is not the preferred choice here. Warm, vasodilated shock is a problem of low vascular tone, which a vasoconstrictor treats directly. Dopamine raises the heart rate, its effect is less predictable in a preterm baby, and many centers still start with dopamine or epinephrine. **The MABP rises only partway, the cerebral rSO2 improves only a little, and the baby still needs norepinephrine.**',
            fx: function (s, H) { H.set(s, 'map', [[30, 29], [90, 27]]); H.set(s, 'cer', [[30, 56], [90, 52]]); H.set(s, 'hr', [[30, 192]]); return '**The MABP rises only to about 29 mmHg**, the **heart rate climbs toward 190 beats/min** and the **cerebral rSO2 improves only to the mid-50s** before drifting down again.'; } },
          { id: 'echo1', label: 'Order an echo', short: 'Echo', verdict: 'reasonable', mins: 25, once: true,
            why: 'An echo is reasonable in a preterm baby with a new pressor need, and here it shows **preserved function with a small PDA**, which fits vasodilated sepsis. It does not treat the hypotension, which keeps falling while you wait.',
            fx: function () { return 'Echo: **normal biventricular function and a small PDA**. In the meantime the **MABP and cerebral rSO2 keep falling**.'; } },
          { id: 'hydro', label: 'Give hydrocortisone', short: 'Hydrocortisone', verdict: 'reasonable', mins: 30, once: true,
            why: 'Hydrocortisone is a reasonable adjunct in refractory hypotension, but it acts too slowly to treat the hypotension now. The MABP keeps falling while you wait, which adds time in hypoperfusion.',
            fx: function () { return 'Nothing changes in the first hour. **The MABP keeps falling and the cerebral rSO2 keeps falling ahead of it.**'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The cerebral rSO2 falls first and heads for the device floor, then the MABP follows, so **the brain spends longer hypoperfused**.',
            fx: function () { return '**The cerebral rSO2 falls to about 32% and is still dropping.** The MABP follows down toward 21 mmHg and the heart rate climbs.'; } }
        ]
      },
      D2: {
        heading: 'Hour 18: cerebral rise then fall', phase: 'Hour 18: cerebral rise then fall', title: 'What is causing the cerebral NIRS change?',
        body: function (s, H) { return 'The nurse calls you to say that the **cerebral NIRS abruptly jumped up and now has fallen to about 50**. **HR, MABP, SpO2 and renal NIRS have not changed at all.**'; },
        opts: [
          { id: 'sensor', label: 'Replace NIRS sensor to rule out artifact', short: 'New sensor', verdict: 'reasonable', mins: 30, once: true,
            why: 'Replacing the sensor is a reasonable first thought, but **a rise then a fall that persists with silent vitals is not artifact**. The change stays, and recognition of the bleed is delayed.',
            fx: function (s) { s.flags.lateD2 = true; return 'Sensor replaced. Thirty minutes later the **cerebral rSO2 is unchanged**.'; } },
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'reasonable', mins: 15, once: 'hide',
            why: 'A CBC is reasonable in a septic preterm baby, but **it says nothing about what is happening in the brain right now**.',
            fx: function (s) { s.flags.cbc = true; return 'CBC: **hemoglobin 10.5 g/dL, hematocrit 32%, platelets 140 \u00d710\u00b3/\u00b5L**. The cerebral trace is unchanged.'; } },
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'reasonable', mins: 15, once: 'hide', why: 'The gas **does not explain a rise then a fall in the cerebral rSO2**.',
            fx: function () { return 'Blood gas: **pH 7.38, pCO2 53 mmHg, pO2 89 mmHg**. The cerebral trace is unchanged.'; } },
          { id: 'echo2', label: 'Order an echo', short: 'Echo', verdict: 'reasonable', mins: 20, once: 'hide',
            why: 'An echo is reasonable in a septic preterm baby, but **it does not explain an abrupt rise then fall in cerebral rSO2 with silent vitals**.',
            fx: function () { return 'Echo: **only shows a PDA**. The cerebral trace is unchanged.'; } },
          { id: 'us', label: 'Bedside head ultrasound', short: 'Head US', verdict: 'right', mins: 20,
            why: 'The abrupt rise then fall with silent vitals is the NIRS signature of a bleed, and the ultrasound confirms it.',
            fx: function (s, H) {
              var late = !!s.flags.lateD2 || s.n.tried.length >= 2, sc = score(s, H, late);
              s.flags.late = late; s.flags.sev = sc; s.flags.grade = 2;
              return 'Head ultrasound: **grade 2 intraventricular hemorrhage**.';
            },
            next: 'D3', cut: { to: CUT3, fx: function (s, H, endT) { H.swing(s, endT - 345, 10, 150); var ec = [-26, -18, -30, -22, -16, -28, -20, -24], er = [0.8, 1.5, 0.6, 1.2, 2, 0.8, 1, 1.4], ef = [1.8, 2.5, 1.5, 3, 2, 2.2, 1.6, 2.6],
              eh = [-80, -45, -90, -60, -35, -85, -55, -70], hr_ = [1.5, 2.5, 1, 2, 3, 1.2, 2, 1.5], hf = [3, 4, 2.5, 3.5, 4, 3, 3, 4],
              es = [-18, 0, -12, -20, 0, -9, 0, -15], sr = [2.5, 0, 3, 2, 0, 3.5, 0, 2.5], sf = [4.5, 0, 5, 4, 0, 5.5, 0, 4.5], jit = [0, 2, -1, 1, 3, -2, 1, 0];
            for (var k = 0; k < 8; k++) {
              var at = endT - 120 + 15 * k + jit[k];
              H.bump(s, 'cer', ec[k], er[k], ef[k], at); H.bump(s, 'hr', eh[k], hr_[k], hf[k], at + 0.5 + 0.3 * (k % 3));
              if (es[k]) H.bump(s, 'spo2', es[k], sr[k], sf[k], at + 1 + 0.4 * (k % 2));
            }
            H.jag(s, 'cer', endT - 345, endT, 4.5);  }, line: 'Scene cut about 6 hours later, to hour 26. The MABP has been swinging widely and the cerebral rSO2 follows every swing.' } },
        ]
      },
      D3: {
        heading: 'Hour 26: events after the bleed', phase: 'Hour 26: events after the bleed', title: 'What is causing these events?',
        body: function (s, H) { return 'The first head ultrasound showed a **grade 2 IVH**. Over the last 6 hours the **MABP has swung widely** and the **cerebral rSO2 follows every swing**. For the last 2 hours there have been **events every 15 minutes: the cerebral rSO2 drops, the heart rate falls to about 80 and the SpO2 falls into the 70s, each lasting about 2 minutes**.' + (s.flags.aeeg ? ' The aEEG has confirmed that the events are seizures. **What is causing them?**' : ''); },
        opts: [
          { id: 'gas3', label: 'Check a blood gas', short: 'Gas', verdict: 'reasonable', mins: 15, once: 'hide',
            why: 'The gas **does not explain the events or the cerebral swings**.',
            fx: function () { return 'Blood gas: **pH 7.38, pCO2 53 mmHg, pO2 89 mmHg**. The events continue.'; } },
          { id: 'ett', label: 'Check endotracheal tube position on X-ray', short: 'Tube X-ray', verdict: 'reasonable', mins: 20, once: 'hide',
            why: 'A tube problem would not cause cerebral desaturations with heart rate drops every 15 minutes, and the tube is fine.',
            fx: function () { return 'Chest X-ray: **endotracheal tube in good position**. The events continue.'; } },
          { id: 'aeeg', label: 'Place an aEEG', short: 'aEEG', verdict: 'reasonable', mins: 30, once: 'hide',
            why: 'The aEEG is reasonable and confirms that the events are seizures, but **seizures are a symptom, not the cause**. It does not show the extension of the bleed behind them.',
            fx: function (s) { s.flags.aeeg = true; return 'aEEG: **seizures, matching each event**. The **cause** of the seizures is still not clear.'; } },
          { id: 'hus2', label: 'Repeat the head ultrasound', short: 'Repeat head US', verdict: 'right', mins: 20,
            why: 'Seizures with this pattern in a baby with a known IVH point to extension of the bleed, and the repeat ultrasound shows it.',
            fx: function (s, H) { s.flags.grade = 4; return 'Head ultrasound: **grade 4 IVH with significant intraparenchymal extension**.'; },
            next: 'END' },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30,
            why: 'The events keep coming every 15 minutes while **the bleed extends**.', fx: function () { return '**The events continue every 15 minutes** and the MABP swings continue.'; } }
        ]
      }
    },
    outcome: function (s, H) { return 'Final result: the IVH extended from grade 2 to **grade 4 with significant intraparenchymal extension**. The cerebral rSO2 changed before the MABP, and the bleed appeared on NIRS while HR, MABP and SpO2 stayed silent. Case complete.'; },
    summaryRows: function (s, H) {
      return [
        ['Case clock', hourLabel(s.endT != null ? s.endT : s.t)],
        ['MABP below 25', Math.round(H.minutesBelow(s, 'map', 25)) + ' min'],
        ['Hypotension treatment', s.flags.norepi ? 'Bolus and norepinephrine' : 'Not yet started'],
        ['First head ultrasound', s.flags.grade ? 'Grade 2 (' + (s.flags.late ? 'late' : 'early') + ')' : 'Not yet'],
        ['IVH on the repeat ultrasound', s.done ? 'Grade 4 with significant intraparenchymal extension' : 'Not yet']
      ];
    },
    debriefExtra: function () { return ''; }
  };
  var C = E.makeCase(def);
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case3 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
