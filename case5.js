/* Case 5 (optional): term infant on VA-ECMO, pericardial effusion then a right-sided hemorrhage. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 72;
  function hourLabel(t) { return 'Hour ' + Math.round(HOUR0 + t / 60); }
  var meta = {
    id: 'case5', num: 5, title: 'Case 5: term infant on VA-ECMO', subtitle: 'Falling NIRS, then a left-right split',
    blurb: 'Optional extra case. Normal vitals on ECMO while NIRS slowly falls, then a new right-sided asymmetry. The echo and the head ultrasound do not come first.',
    level: 'Advanced', optional: true, hourAt0: HOUR0, startClock: [8, 0], clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 110, hi: 210, ticks: [130, 160, 190], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2', short: 'SpO2', unit: 'percent', lo: 80, hi: 100, ticks: [85, 95], thr: 90, color: '--c-spo2' },
      { key: 'map', label: 'Blood pressure', group: 'Blood pressure', tag: 'MABP', short: 'MABP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30, 45, 60], thr: 39, color: '--c-map' },
      { key: 'pp', label: 'Pulse pressure', hidden: true, short: 'pulse pressure', unit: 'mmHg', lo: 0, hi: 30, ticks: [10], color: '--c-map' },
      { key: 'sbp', label: 'SBP', tag: 'SBP', merge: 'map', derive: { of: 'map', pp: 'pp', k: 0.67 }, lw: 1.2, short: 'SBP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30], color: '--c-sbp' },
      { key: 'dbp', label: 'DBP', tag: 'DBP', merge: 'map', derive: { of: 'map', pp: 'pp', k: -0.33 }, lw: 1.2, short: 'DBP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30], color: '--c-dbp' },
      { key: 'cer', label: 'Cerebral rSO2', group: 'Cerebral rSO2', tag: 'L', short: 'left cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'cer2', label: 'Cerebral rSO2 (right)', tag: 'R', merge: 'cer', short: 'right cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-cer2', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'On ECMO the conventional vitals are partly set by the circuit, so a slow fall in cerebral and renal rSO2 can be the first sign of a problem such as tamponade. Pulse pressure was narrow but not zero.',
      'Normal labs, normal cannula position and normal vitals do not exclude a problem while the NIRS keeps falling. Echo, not more tests, found the effusion.',
      'Bilateral cerebral NIRS is useful on ECMO. A new left-right difference flags a unilateral problem, here a right-sided hemorrhage in an anticoagulated baby.',
      'Seizures on EEG from the same side as the NIRS drop suggest a lesion but do not name it. The head ultrasound did. Treating the seizures did not touch the cause; lowering the anticoagulation did.'
    ]
  };
  var VIT = ['hr', 'spo2', 'map', 'cer', 'cer2', 'ren'];
  function bleed(s, H, endT) {
    var b0 = endT - 60, v0 = H.val(s, 'cer2', b0);
    H.setAt(s, 'cer2', b0, [[10, v0 - 20], [400, v0 - 22, 'lin']]);
  }
  var def = {
    meta: meta, seed: 505, tMax: 3600, start: 'D1',
    init: function (s) {
      s.wp.hr = [[-360, 160], [0, 166]]; s.wp.spo2 = [[-360, 96], [0, 96]]; s.wp.map = [[-360, 48], [0, 48]]; s.wp.pp = [[-360, 13], [0, 10], [300, 6, 'lin']];
      s.wp.cer = [[-360, 72], [-120, 66], [0, 44], [300, 22, 'lin']]; s.wp.cer2 = [[-360, 70], [-120, 64], [0, 42], [300, 20, 'lin']]; s.wp.ren = [[-360, 74], [-120, 66], [0, 42], [300, 20, 'lin']];
    },
    nodes: {
      D1: {
        heading: 'Day 3: slow NIRS decline', phase: 'Day 3: slow NIRS decline', title: 'The cerebral and renal rSO2 keep falling. What do you do?',
        body: function (s, H) { return '**42-week infant**, 3.4 kg, meconium aspiration with severe respiratory failure and pulmonary hypertension, on **VA-ECMO** and **3 days old**. Bilateral cerebral and renal NIRS are on. **ECMO flow has been stable.** Over the last 6 hours **both cerebral channels and the renal channel have drifted down**.'; },
        rescue: { wrongs: 4, opt: 'echo', say: 'The team does a bedside echo.' },
        opts: [
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'wrong', mins: 15, once: 'hide', why: 'Hemoglobin is fine and the low platelets are a hint, not an explanation, so the rSO2 decline continues.',
            fx: function (s) { s.flags.cbc = true; return 'CBC: hemoglobin 14.8 g/dL, **platelets 78 \u00d710\u00b3/\u00b5L**. The decline continues.'; } },
          { id: 'cxr', label: 'Get a chest X-ray', short: 'Chest X-ray', verdict: 'wrong', mins: 15, once: 'hide', why: 'The cannulas are in the correct position and the film is unremarkable, so it does not explain the decline.',
            fx: function () { return 'Chest X-ray: **cannula tips in the correct position**, no pneumothorax and no new effusion visible. The decline continues.'; } },
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, once: 'hide', why: 'The gas is normal and the rSO2 decline continues.', fx: function () { return 'Blood gas: **pH 7.38, pCO2 41 mmHg, pO2 210 mmHg**. The decline continues.'; } },
          { id: 'echo', label: 'Bedside echo', short: 'Echo', verdict: 'right', mins: 20, show: function (s, n) { return n.tried.length >= 2; },
            why: 'The echo finds a pericardial effusion limiting filling, the cause of the slow decline.',
            fx: function (s) { s.flags.echo = true; return 'Echo: a **moderate pericardial effusion** is limiting filling.'; }, next: 'D1b' },
          { id: 'observe', label: 'Observe for 60 minutes', short: 'Observe', verdict: 'wrong', mins: 60, why: 'The decline continues until the late signs appear: a narrowing pulse pressure, a rising heart rate and finally a falling MABP.',
            fx: function (s, H) { H.set(s, 'cer', [[60, 30]]); H.set(s, 'cer2', [[60, 28]]); H.set(s, 'ren', [[60, 26]]); H.set(s, 'hr', [[60, 186]]); H.set(s, 'map', [[60, 41]]); H.set(s, 'pp', [[60, 4]]); return 'After an hour **all three NIRS channels are lower**, the **pulse pressure has narrowed to about 4 mmHg**, the heart rate has climbed and the MABP finally dips.'; } }
        ]
      },
      D1b: {
        heading: 'Day 3: effusion found', phase: 'Day 3: slow NIRS decline', title: 'Echo shows a pericardial effusion. What now?',
        body: function (s, H) { return 'A **moderate pericardial effusion** is limiting filling.'; },
        opts: [
          { id: 'drain', label: 'Drain the effusion', short: 'Drain', verdict: 'right', mins: 30, why: 'Draining the effusion treats the cause, and the NIRS channels recover.',
            fx: function (s, H) { H.set(s, 'cer', [[30, 72]]); H.set(s, 'cer2', [[30, 70]]); H.set(s, 'ren', [[30, 74]]); H.set(s, 'hr', [[30, 160]]); H.set(s, 'map', [[30, 48]]); H.set(s, 'pp', [[30, 14]]); s.flags.drained = true; return 'After drainage the **cerebral and renal rSO2 climb back to baseline** over about 30 minutes and the heart rate eases.'; },
            next: 'D2', cut: { add: 600, fx: bleed, line: 'Scene cut about 10 hours later. The baby has been stable, the ECMO flows are fine and anticoagulation is running.' } },
          { id: 'bolus', label: 'Give a volume bolus into the circuit', short: 'Bolus', verdict: 'wrong', mins: 30, once: true, why: 'Volume does not relieve the effusion. Any bump is brief.',
            fx: function (s, H) { H.bump(s, 'map', 4, 8, 30); H.bump(s, 'cer', 3, 8, 30); H.bump(s, 'cer2', 3, 8, 30); return 'There is a **transient bump** in the MABP and cerebral rSO2, then both settle back down.'; } },
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, once: 'hide', why: 'The gas is normal and the effusion is still there.', fx: function () { return 'Blood gas: **pH 7.38, pCO2 41 mmHg, pO2 210 mmHg**.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The cause is known, and the NIRS channels keep falling while the team waits.', fx: function () { return '**All three NIRS channels keep falling.**'; } }
        ]
      },
      D2: {
        heading: 'About 10 hours later: right-sided drop', phase: 'About 10 hours later: right-sided drop', title: 'The right cerebral rSO2 has dropped below the left. What do you do?',
        body: function (s, H) { return 'Over the last hour the **right cerebral rSO2 has fallen about 20 points below the left**. The heart rate, MABP, SpO2 and renal rSO2 have not changed.'; },
        rescue: { wrongs: 4, opt: 'us', say: 'The team does the head ultrasound.' },
        opts: [
          { id: 'cxr', label: 'Get a chest X-ray to check the cannula position', short: 'Chest X-ray', verdict: 'wrong', mins: 15, once: 'hide', why: 'The cannulas are well positioned, so this does not explain the asymmetry.',
            fx: function () { return 'Chest X-ray: **the cannulas are well positioned**. The right cerebral rSO2 is unchanged.'; } },
          { id: 'echo2', label: 'Get an echo to look at function and flow', short: 'Echo', verdict: 'wrong', mins: 20, once: true, why: 'Function and flows are fine, so this is a time waster.',
            fx: function () { return 'Echo: **good function, no recurrent effusion** and good flows. The right cerebral rSO2 is unchanged.'; } },
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'wrong', mins: 15, once: 'hide', why: 'The platelets are low, which is a hint but not a diagnosis, and the right cerebral rSO2 is unchanged.',
            fx: function (s) { s.flags.cbc = true; return 'CBC: **platelets 78 \u00d710\u00b3/\u00b5L**. The right cerebral rSO2 is unchanged.'; } },
          { id: 'act', label: 'Check ACT and INR', short: 'ACT and INR', verdict: 'wrong', mins: 15, once: 'hide', why: 'The ACT and INR are a hint of coagulopathy, not a diagnosis of where the problem is.',
            fx: function (s) { s.flags.act = true; return '**ACT is 210 seconds and INR is 2.2.** It is a hint, not a diagnosis, and the right cerebral rSO2 is unchanged.'; } },
          { id: 'us', label: 'Get a head ultrasound', short: 'Head US', verdict: 'right', mins: 20, show: function (s, n) { return n.tried.length >= 2; },
            why: 'The head ultrasound finds a right-sided intracranial hemorrhage, on the side of the NIRS drop.',
            fx: function (s) { s.flags.us = true; return 'Head ultrasound: a **right-sided intracranial hemorrhage**.'; }, next: 'D3' },
          { id: 'eeg', label: 'Get an EEG', short: 'EEG', verdict: 'wrong', mins: 20, once: true, show: function (s, n) { return n.tried.length >= 2; },
            why: 'The EEG shows right-sided seizures. That suggests a right-sided problem but does not name it, and it unlocks no treatment.',
            fx: function (s) { s.flags.eeg = true; return 'EEG: **seizures arising from the right hemisphere**, the same side as the NIRS drop. This suggests a right-sided problem but does not name it.'; } },
          { id: 'pheno', label: 'Give phenobarbital', short: 'Phenobarbital', verdict: 'wrong', mins: 20, once: true, show: function (s) { return !!s.flags.eeg; },
            why: 'It stops the seizures but leaves the cause untouched, so the right cerebral rSO2 keeps drifting down.',
            fx: function (s, H) { H.set(s, 'cer2', [[20, H.val(s, 'cer2') - 2]]); return 'The seizures stop, but the **right cerebral rSO2 keeps drifting down**.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The asymmetry persists and the right side drifts lower while the bleed goes untreated.',
            fx: function (s, H) { H.set(s, 'cer2', [[30, H.val(s, 'cer2') - 3]]); return '**The asymmetry persists** and the right cerebral rSO2 drifts a little lower.'; } }
        ]
      },
      D3: {
        heading: 'Right-sided hemorrhage on ECMO', phase: 'About 10 hours later: right-sided drop', title: 'There is a right-sided hemorrhage. What do you do?',
        body: function (s, H) { return 'The head ultrasound shows a **right-sided intracranial hemorrhage** on the same side as the NIRS drop. The baby is **anticoagulated for ECMO**.'; },
        rescue: { wrongs: 3, opt: 'lower', say: 'The team lowers the anticoagulation goals.' },
        opts: [
          { id: 'lower', label: 'Decrease the heparin and lower the anticoagulation goals', short: 'Lower anticoagulation', verdict: 'right', mins: 30,
            why: 'The bleed is made worse by anticoagulation, so lowering the heparin and the targets is the treatment that matters.',
            fx: function (s, H) { H.set(s, 'cer2', [[30, H.val(s, 'cer2') + 1]]); s.flags.lowered = true; return '**The right cerebral rSO2 stabilizes and stops falling.**'; }, next: 'END' },
          { id: 'plate', label: 'Transfuse platelets', short: 'Platelets', verdict: 'wrong', mins: 15, once: true, why: 'Platelets change nothing here. The anticoagulation is what needs to change.',
            fx: function () { return '**No change** in the right cerebral rSO2 or anything else.'; } },
          { id: 'cbc', label: 'Check a CBC', short: 'CBC', verdict: 'wrong', mins: 15, once: 'hide', why: 'The CBC does not change the next step.', fx: function () { return 'CBC: **platelets 78 \u00d710\u00b3/\u00b5L**. Nothing changes.'; } },
          { id: 'act', label: 'Check ACT and INR', short: 'ACT and INR', verdict: 'wrong', mins: 15, once: 'hide', why: 'The coagulopathy is already clear from the setting, and the ACT does not change the next step.', fx: function () { return '**ACT 210 seconds and INR 2.2.** Nothing changes.'; } },
          { id: 'ecmo', label: 'Come off ECMO', short: 'Come off ECMO', verdict: 'wrong', mins: 30, once: true, why: 'The baby still needs ECMO and decompensates without it, so this is not an option.',
            fx: function (s, H) { H.bump(s, 'hr', 25, 8, 40); H.bump(s, 'map', -10, 8, 40); return '**The baby cannot tolerate coming off ECMO**: the heart rate climbs and the MABP falls, and support is resumed.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The asymmetry persists and the right side drifts lower.',
            fx: function (s, H) { H.set(s, 'cer2', [[30, H.val(s, 'cer2') - 3]]); return '**The asymmetry persists** and the right cerebral rSO2 drifts lower.'; } }
        ]
      }
    },
    outcome: function () { return 'The right-sided hemorrhage showed first as a left-right split on NIRS while the heart rate, MABP and SpO2 stayed silent. Case complete.'; },
    summaryRows: function (s, H) {
      return [
        ['Case clock', hourLabel(s.endT != null ? s.endT : s.t)],
        ['Left cerebral rSO2 below 45%', Math.round(H.minutesBelow(s, 'cer', 45)) + ' min'],
        ['Effusion found and drained', s.flags.drained ? 'Yes' : 'Not yet'],
        ['Hemorrhage found', s.flags.us ? 'Yes, by head ultrasound' : 'Not yet'],
        ['Anticoagulation lowered', s.flags.lowered ? 'Yes' : 'Not yet']
      ];
    },
    debriefExtra: function () { return ''; }
  };
  var C = E.makeCase(def);
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case5 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
