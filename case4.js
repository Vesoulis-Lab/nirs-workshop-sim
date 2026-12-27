/* Case 4: term infant with a Vein of Galen malformation. */
(function (root) {
  'use strict';
  var E = root.NirsEngine || require('./engine.js');
  var HOUR0 = 30;
  function hourLabel(t) { return 'Hour ' + Math.round(HOUR0 + t / 60); }
  var meta = {
    id: 'case4', num: 4, title: 'Case 4: Shifting physiology in Vein of Galen malformation', subtitle: 'Heart failure, a pulmonary hypertensive crisis and the timing of embolization',
    blurb: 'Both NIRS channels drift down while the vitals look fine. Then the renal channel collapses, and days later NIRS shows a failed wean first.',
    level: 'Advanced', optional: false, hourAt0: HOUR0, startClock: [9, 0], clockWord: 'Hour of life', hasTruth: true, clockLabel: hourLabel,
    channels: [
      { key: 'hr', label: 'Heart rate', short: 'HR', unit: 'beats/min', lo: 110, hi: 210, ticks: [130, 160, 190], color: '--c-hr' },
      { key: 'spo2', label: 'SpO2 (pre-ductal)', group: 'SpO2', tag: 'pre', short: 'pre-ductal SpO2', unit: 'percent', lo: 50, hi: 100, ticks: [60, 75, 90], thr: 90, color: '--c-spo2' },
      { key: 'spo2b', label: 'SpO2 (post-ductal)', tag: 'post', merge: 'spo2', short: 'post-ductal SpO2', unit: 'percent', lo: 50, hi: 100, ticks: [60, 75, 90], color: '--c-spo2b', hideUntil: 'postductal' },
      { key: 'map', label: 'MABP', short: 'MABP', unit: 'mmHg', lo: 20, hi: 70, ticks: [30, 45, 60], thr: 39, color: '--c-map' },
      { key: 'cer', label: 'Cerebral rSO2', short: 'cerebral rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], thr: 63, color: '--c-cer', nirs: true },
      { key: 'ren', label: 'Renal rSO2', short: 'renal rSO2', unit: 'percent', lo: 10, hi: 100, ticks: [25, 50, 75], color: '--c-ren', nirs: true }
    ],
    teaching: [
      'In high-output biventricular failure the cerebral and renal rSO2 both drift down while the conventional vitals look acceptable. Low-dose epinephrine treats the failing heart; a fluid bolus causes pulmonary edema and makes it worse.',
      'The pulmonary hypertensive crisis showed first as a large renal drop with a normal pre-ductal SpO2 and MABP and a cerebral rSO2 that barely moved. The pre- versus post-ductal split explained it.',
      '**Creatinine and urine output are always lagging indicators** of poor renal perfusion and AKI. **Renal NIRS picks it up quickly.**',
      'The **Bicêtre score is a snapshot of end-organ function** and helps with timing of interventions. Although NIRS is not part of the validated score, it can be used to augment decision making. In this case it demonstrated that the baby **could not tolerate a wean**, which moved the baby across the score boundary towards **early intervention**.'
    ]
  };
  var VIT = ['hr', 'spo2', 'spo2b', 'map', 'cer', 'ren'];
  function phaseB(s, H, endT) {
    var b0 = endT - 45;
    H.setAt(s, 'ren', b0, [[30, 32]]); H.setAt(s, 'hr', b0, [[30, 185]]); H.setAt(s, 'cer', b0, [[30, 64]]); H.setAt(s, 'spo2b', b0, [[40, 62]]);
  }
  function wean(s, H, endT) {
    H.set(s, 'ren', [[120, 64]]); H.set(s, 'cer', [[120, 66]]); H.set(s, 'spo2b', [[120, 94]]); H.set(s, 'hr', [[120, 160]]); H.set(s, 'spo2', [[120, 96]]); H.set(s, 'map', [[120, 50]]);
    H.setAt(s, 'ren', endT - 60, [[60, 38]]); H.setAt(s, 'cer', endT - 60, [[60, 61]]); H.setAt(s, 'spo2b', endT - 60, [[60, 93]]); H.setAt(s, 'hr', endT - 60, [[60, 166]]);
  }
  function restore(s, H, mins) { // team returns full support: a short further dip, then recovery
    var k = { ren: 64, cer: 66, spo2b: 94, hr: 160, spo2: 96 }, key;
    for (key in k) { var v = H.val(s, key); H.set(s, key, [[20, key === 'hr' ? v + 3 : v - 2], [mins, k[key]]]); }
  }
  var def = {
    meta: meta, seed: 404, tMax: 9600, start: 'D1',
    init: function (s) {
      s.wp.hr = [[-360, 158], [0, 165], [400, 175]]; s.wp.spo2 = [[-360, 96], [0, 96]]; s.wp.spo2b = [[-360, 96], [0, 96]]; s.wp.map = [[-360, 48], [0, 48]];
      s.wp.cer = [[-360, 70], [0, 58], [400, 38, 'lin']]; s.wp.ren = [[-360, 72], [0, 48], [400, 25, 'lin']];
    },
    nodes: {
      D1: {
        heading: 'Day 2: both NIRS channels drifting down', phase: 'Day 2: both NIRS channels drifting down', title: 'Both NIRS channels are drifting down. What do you do?',
        body: function (s, H) { return '**40-week infant, 3.5 kg, now day of life 2.** Prenatal diagnosis of Vein of Galen malformation with cardiomegaly and early hydrops, intubated and ventilated since birth. **Low urine output, 0.3 mL/kg/h** in the last 24 hours. Over the last 6 hours **both the cerebral and renal rSO2 have been drifting down** while the other vitals look acceptable.'; },
        rescue: { wrongs: 3, opt: 'echo', say: 'The team does the echo.' },
        opts: [
          { id: 'hus', label: 'Get a head ultrasound', short: 'Head US', verdict: 'wrong', mins: 30, why: 'It shows the known Vein of Galen malformation and nothing new, and the drift continues while **you wait**.',
            fx: function () { return 'Head ultrasound: **shows the Vein of Galen malformation and nothing else**. The rSO2 channels keep drifting down.'; } },
          { id: 'echo', label: 'Bedside echo', short: 'Echo', verdict: 'right', mins: 20, why: 'The echo shows the cause: biventricular failure in a high-output state.',
            fx: function (s) { s.flags.echo = true; return 'Echo: **poor function of both ventricles** and a left-to-right shunt through the malformation.'; }, next: 'D1b' },
          { id: 'bolus', label: 'Give a normal saline bolus, 10 mL/kg', short: 'Bolus', verdict: 'wrong', mins: 30, once: true,
            why: 'Volume overloads a failing heart: pulmonary edema develops, so **both rSO2 channels fall faster**.',
            fx: function (s, H) { H.off(s, 'cer', -6, 30); H.off(s, 'ren', -6, 30); H.bump(s, 'map', 5, 8, 30); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return 'The MABP rises briefly and **both the cerebral and renal rSO2 fall faster**, about 6 points over 30 minutes. **SpO2 drifts down to about 91%** and the chest X-ray shows **pulmonary edema**.'; } },
          { id: 'gas', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, once: true, why: 'The gas shows a mixed acidosis but **nothing you can treat from it, and the drift continues**.',
            fx: function () { return 'Blood gas: **mixed acidosis, pH 7.25, pCO2 53 mmHg, pO2 49 mmHg**. Nothing here changes what you would do, and the rSO2 channels keep drifting down.'; } },
          { id: 'observe', label: 'Observe for 60 minutes', short: 'Observe', verdict: 'wrong', mins: 60, why: 'Both channels keep falling and the urine output is dropping, so **waiting only loses perfusion**.',
            fx: function (s, H) { H.set(s, 'cer', [[60, 52], [400, 36]]); H.set(s, 'ren', [[60, 40], [400, 22]]); return 'After an hour the **cerebral rSO2 is about 52%** and the **renal rSO2 about 40%**.'; } }
        ]
      },
      D1b: {
        heading: 'Day 2: echo shows biventricular failure', phase: 'Day 2: both NIRS channels drifting down', title: 'Echo shows biventricular failure. What now?',
        body: function (s, H) { return '**Poor function of both ventricles** with a left-to-right shunt.'; },
        opts: [
          { id: 'epi', label: 'Start low-dose epinephrine', short: 'Epinephrine', verdict: 'right', mins: 60, why: 'Low-dose epinephrine supports both ventricles, so **cerebral and renal perfusion recover**.',
            fx: function (s, H) { H.set(s, 'cer', [[60, 68]]); H.set(s, 'ren', [[60, 65]]); H.off(s, 'map', 3, 60); H.set(s, 'hr', [[60, 160]]); s.flags.epi = true; return '**Cerebral rSO2 rises to about 68% and renal rSO2 to about 65%** over the hour, and the MABP is up about 3 mmHg.'; },
            next: 'D2', cut: { add: 360, fx: phaseB, line: function (s) { return 'Scene cut about 6 hours later.' + (s.flags.overload ? ' The earlier fluid bolus **caused pulmonary edema**.' : ''); } } },
          { id: 'restrict', label: 'Start moderate fluid restriction', short: 'Fluid restriction', verdict: 'wrong', mins: 60, once: true,
            why: 'Over such a short time fluid restriction would not be expected to change anything, and the failing heart needs inotropic support.',
            fx: function (s, H) { s.flags.restricted = true; return 'After an hour **nothing has changed**, as expected over such a short time.'; } },
          { id: 'bolus', label: 'Give a normal saline bolus, 10 mL/kg', short: 'Bolus', verdict: 'wrong', mins: 30, once: 'hide', why: 'Volume overloads a failing heart and causes pulmonary edema.',
            fx: function (s, H) { H.off(s, 'cer', -6, 30); H.off(s, 'ren', -6, 30); H.off(s, 'spo2', -5, 30); s.flags.overload = true; return 'The MABP rises briefly and **both rSO2 channels fall faster**. **SpO2 drifts down to about 91%** and the chest X-ray shows **pulmonary edema**.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The cause is known, and both channels keep falling while **the team waits**.', fx: function () { return '**Both channels keep falling.**'; } }
        ]
      },
      D2: {
        heading: 'About 6 hours later: renal NIRS collapses', phase: 'About 6 hours later: renal collapse and pulmonary hypertension', title: 'The renal rSO2 has collapsed. What do you do?',
        body: function (s, H) { return 'Six hours later the baby is not better and urine output is low. The heart rate has risen. The MABP and pre-ductal SpO2 are normal and the cerebral rSO2 is only slightly lower, but the **renal rSO2 has collapsed**.' + (s.flags.overload ? ' The earlier chest X-ray showed pulmonary edema.' : ''); },
        rescue: { wrongs: 3, opt: 'echo2', say: 'The team does the echo.' },
        opts: [
          { id: 'stopepi', label: 'Stop epinephrine because of the tachycardia', short: 'Stop epinephrine', verdict: 'wrong', mins: 20, once: true,
            why: 'The tachycardia is from the crisis, not the epinephrine. Stopping it removes support: the MABP and heart rate fall and the renal rSO2 falls further.',
            fx: function (s, H) { H.bump(s, 'hr', -15, 10, 40); H.bump(s, 'map', -8, 10, 40); H.off(s, 'ren', -6, 20); return '**The heart rate falls by about 15 beats/min and the MABP by about 8 mmHg, and the renal rSO2 falls further.** The team restarts the epinephrine.'; } },
          { id: 'gas2', label: 'Check a blood gas', short: 'Gas', verdict: 'wrong', mins: 15, once: true, why: 'The gas raises suspicion for pulmonary hypertension but **is not diagnostic**. The echo answers the question.',
            fx: function (s) { s.flags.gas2 = true; return 'Blood gas: **pH 7.05, pCO2 45 mmHg, pO2 20 mmHg**. This raises concern for pulmonary hypertension but is not definitive.'; } },
          { id: 'echo2', label: 'Get an echo', short: 'Echo', verdict: 'right', mins: 20, why: 'The echo shows pulmonary hypertension with a right-to-left PDA shunt, which explains the renal collapse.',
            fx: function (s) { s.flags.ph = true; s.flags.postductal = true; return 'Echo: **pulmonary hypertension**, with the PDA shunt now **right-to-left** (it was left-to-right earlier). The post-ductal SpO2 channel appears as if it had been on the whole time: the **split began when the renal rSO2 started to fall** and is now about 35 points. Inhaled nitric oxide is now an option.'; },
            next: 'D3' },
          { id: 'creat', label: 'Check creatinine', short: 'Creatinine', verdict: 'wrong', mins: 30, once: true, why: 'Creatinine lags. It is normal while the kidney is already under-perfused, so the NIRS had already answered the question.',
            fx: function () { return 'Creatinine is **0.5 mg/dL**. Thirty minutes passed and the renal rSO2 is **no better**.'; } },
          { id: 'bolus', label: 'Give a normal saline bolus, 10 mL/kg', short: 'Bolus', verdict: 'wrong', mins: 30, once: 'hide', why: 'Volume loads a failing heart and does **nothing for the pulmonary hypertension**.',
            fx: function (s, H) { H.off(s, 'ren', -5, 30); H.off(s, 'spo2', -4, 30); s.flags.overload = true; return 'The **renal rSO2 is a little lower** and the **pre-ductal SpO2 drifts down**. The chest X-ray shows **pulmonary edema**.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The crisis worsens and the first change in the conventional vitals comes late: the pre-ductal SpO2 starts to fall.',
            fx: function (s, H) { H.set(s, 'hr', [[30, 190]]); H.set(s, 'spo2', [[30, 92]]); return 'The **heart rate is 190 beats/min** and the **pre-ductal SpO2 starts to fall**, the first change in the conventional vitals.'; } }
        ]
      },
      D3: {
        heading: 'Pulmonary hypertensive crisis', phase: 'About 6 hours later: renal collapse and pulmonary hypertension', title: 'Echo shows pulmonary hypertension with a right-to-left shunt. What do you do?',
        body: function (s, H) { return 'The pre- and post-ductal SpO2 are now both on the screen, with a **large split** between them.'; },
        opts: [
          { id: 'ino', label: 'Start inhaled nitric oxide, increase FiO2 to 100% and start neuromuscular blockade', short: 'iNO, FiO2 100%, paralysis', verdict: 'right', mins: 60, why: 'Inhaled nitric oxide, 100% oxygen and paralysis lower the pulmonary pressure, closing the shunt and restoring renal perfusion.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 70]]); H.set(s, 'spo2b', [[30, 96]]); H.set(s, 'hr', [[60, 160]]); H.set(s, 'cer', [[60, 68]]); s.flags.ino = true; return '**The post-ductal SpO2 rises, the pre-post split closes** and the renal rSO2 recovers to about 70% over the hour. The heart rate falls.'; },
            next: 'D4', cut: { add: 4320, fx: wean, line: 'Scene cut about 3 days later. The baby is still on FiO2 100% and nitric oxide 20 ppm, stable but not improving. The team weans nitric oxide 20 to 15 to 10 to 5 ppm over several hours with no change in the traces, then starts bringing FiO2 down from 100%. The scene stops at FiO2 80% and nitric oxide 5 ppm.' } },
          { id: 'bolus', label: 'Give a normal saline bolus, 10 mL/kg', short: 'Bolus', verdict: 'wrong', mins: 30, once: 'hide', why: 'Volume does **nothing for the pulmonary hypertension and loads a failing heart**.',
            fx: function (s, H) { H.off(s, 'ren', -5, 30); H.off(s, 'spo2', -4, 30); s.flags.overload = true; return 'The **renal rSO2 is lower**, the SpO2 drifts down and the post-ductal SpO2 is no better. The chest X-ray shows **pulmonary edema**.'; } },
          { id: 'stopepi', label: 'Stop epinephrine because of the tachycardia', short: 'Stop epinephrine', verdict: 'wrong', mins: 20, once: true, why: 'The tachycardia is from the crisis. Stopping epinephrine removes support and the renal rSO2 falls further.',
            fx: function (s, H) { H.bump(s, 'hr', -15, 10, 40); H.bump(s, 'map', -8, 10, 40); H.off(s, 'ren', -6, 20); return '**The heart rate and MABP fall and the renal rSO2 falls further.** The team restarts the epinephrine.'; } },
          { id: 'observe', label: 'Observe for 30 minutes', short: 'Observe', verdict: 'wrong', mins: 30, why: 'The crisis is not self-limited, so **the split and the renal rSO2 stay as they are**.', fx: function () { return '**The split and the renal rSO2 are unchanged.**'; } }
        ]
      },
      D4: {
        heading: 'About 3 days later: the wean', phase: 'About 3 days later: the wean', title: 'The wean is going wrong. What do you do?',
        body: function (s, H) { return 'Three days later the baby has **stabilized but remains on FiO2 100% and nitric oxide 20 ppm**. The team has cautiously weaned nitric oxide to 5 ppm without adverse event and then started bringing FiO2 down. **At FiO2 80%, the renal rSO2 fell 25 points over 1 hour.**'; },
        rescue: { wrongs: 3, opt: 'restore', say: 'The team restores support.' },
        opts: [
          { id: 'keep', label: 'Keep weaning FiO2', short: 'Keep weaning FiO2', verdict: 'wrong', mins: 60, once: true,
            why: 'The NIRS already showed the baby was not tolerating the wean. Pushing on loses more perfusion before the SpO2 or MABP react.',
            fx: function (s, H) { s.flags.pushed = true; H.set(s, 'ren', [[60, 22]]); H.set(s, 'cer', [[60, 55]]); H.set(s, 'spo2b', [[60, 74]]); H.set(s, 'hr', [[60, 176]]); H.set(s, 'spo2', [[60, 92]]); return 'FiO2 comes down toward 60%. **The renal rSO2 falls further, to about 22%**, the **post-ductal split opens and widens to about 20 points**, the cerebral rSO2 falls, the heart rate rises and the pre-ductal SpO2 finally dips. **Nothing has been restored yet.** Pulmonary hypertension is driving it: the PDA shunt is **right-to-left**.'; } },
          { id: 'restore', label: 'Return to FiO2 100% and nitric oxide 20 ppm', short: 'Restore support', verdict: 'right', mins: 75,
            why: 'Stopping the wean and returning to full support reverses the deterioration. The NIRS showed the baby could not tolerate the wean.',
            fx: function (s, H) { restore(s, H, 75); s.flags.restored = true; return 'The team returns support to **FiO2 100% and nitric oxide 20 ppm**. The traces recover and the baby is stable again on full support.'; },
            next: 'D4b' },
          { id: 'inceph', label: 'Increase the epinephrine dose', short: 'More epinephrine', verdict: 'wrong', mins: 30, once: true,
            why: 'The failing wean is a pulmonary vascular problem, not low cardiac output. More epinephrine raises heart rate and MABP but does not restore the lost renal perfusion.',
            fx: function (s, H) { H.off(s, 'hr', 8, 15); H.off(s, 'map', 3, 15); return 'The **heart rate rises about 8 beats/min** and the MABP about 3 mmHg. The **renal rSO2 is no better**.'; } },
          { id: 'echo3', label: 'Repeat echocardiogram', short: 'Repeat echo', verdict: 'wrong', mins: 20, once: true,
            why: 'Not harmful, but **it confirms what the NIRS had already shown, and the next step does not depend on it**.',
            fx: function () { return 'Echo: **worsening biventricular function** and persistent pulmonary hypertension, with the PDA shunt still **right-to-left**. The renal rSO2 is unchanged.'; } },
          { id: 'observe', label: 'Hold here and observe', short: 'Hold and observe', verdict: 'wrong', mins: 45,
            why: 'Holding at the same settings **does not fix the problem: the renal rSO2 stays low and keeps drifting down**.',
            fx: function (s, H) { H.set(s, 'ren', [[45, 31]]); H.set(s, 'cer', [[45, 59]]); H.set(s, 'spo2b', [[45, 89]]); H.set(s, 'hr', [[45, 171]]); return 'After 45 minutes at FiO2 80% and nitric oxide 5 ppm the **renal rSO2 is still drifting down**, and a **small split of about 5 points** starts to show, as the PDA shunt turns **right-to-left** again.'; } }
        ]
      },
      D4b: {
        heading: 'Support restored: timing of embolization', phase: 'About 3 days later: the wean', title: 'The baby is stable on full support. What do you do about embolization?',
        body: function (s, H) { return 'The baby is back on **FiO2 100% and nitric oxide 20 ppm** and the traces have recovered. The **Bicêtre score** is a checklist that grades how well five organs (heart, brain, lungs, liver and kidneys) are coping with a Vein of Galen malformation. **A higher score means the organs are coping better.** A score of **13 to 21** suggests embolization can wait until **3 to 5 months of age**, and a score of **8 to 12** suggests **earlier embolization**. This baby scores **13**, but the baby is **unable to wean** from support.'; },
        rescue: { wrongs: 3, opt: 'urgent', say: 'The team steps in.' },
        opts: [
          { id: 'mri', label: 'Get a brain MRI', short: 'Brain MRI', verdict: 'wrong', mins: 45, once: 'hide',
            why: 'The MRI is informative and shows ischemic injury, but **by itself it does not settle the timing of embolization**.',
            fx: function (s) { s.flags.mri = true; return 'Brain MRI: **dilated median prosencephalic vein of Markowski** and **diffuse restricted diffusion in the periventricular white matter and watershed areas**, consistent with ischemia.'; } },
          { id: 'rewean', label: 'Continue support and attempt a wean in 24 hours', short: 'Retry wean in 24 h', verdict: 'wrong', mins: 120, once: true,
            why: 'The baby has already shown on the NIRS that it **cannot tolerate the wean**. Nothing about the underlying problem has changed, so the wean fails again.',
            fx: function (s, H) { H.set(s, 'ren', [[60, 38], [150, 64]]); H.set(s, 'spo2b', [[60, 80], [150, 94]]); return 'A day later the wean is attempted again and **fails the same way**. The **renal rSO2 falls about 25 points** and support has to be restored.'; } },
          { id: 'urgent', label: 'Proceed with immediate embolization', short: 'Immediate embolization', verdict: 'right', mins: 30,
            why: 'A baby that **cannot wean from full support is showing end-organ strain that the Bicêtre snapshot of 13 does not capture**. The NIRS moves the baby toward early intervention.',
            fx: function (s, H) { s.flags.decision = 'urgent'; return 'The team arranges **immediate embolization** while the baby is stable on full support.'; },
            next: 'END' },
          { id: 'postpone', label: 'Defer embolization 3 to 5 months', short: 'Defer 3 to 5 months', verdict: 'wrong', mins: 30, once: true,
            why: 'The baby cannot come off support, so **a long deferral does not match what the NIRS showed**. Two days later the baby is worse.',
            fx: function (s, H) { s.flags.decision = 'postponed'; return 'The team **defers embolization** and continues full support.'; },
            next: 'D4c', cut: { add: 2880, fx: function (s, H, endT) { H.setAt(s, 'ren', endT - 300, [[300, 48]]); H.setAt(s, 'hr', endT - 300, [[300, 174]]); H.setAt(s, 'cer', endT - 300, [[300, 60]]); H.setAt(s, 'spo2b', endT - 300, [[300, 88]]); }, line: 'Scene cut 2 days later. The baby is still on full support, now needing more cardiac support, and the **renal rSO2 has drifted lower**.' } }
        ]
      },
      D4c: {
        heading: 'Two days later: reassessing', phase: 'Two days later', title: 'Two days later the Bicêtre score is 10. What do you do?',
        body: function (s, H) { return 'Two days later the baby is **still on FiO2 100% and nitric oxide 20 ppm**, now with **worsening heart failure and kidney function**. The **Bicêtre score has fallen from 13 to 10**, which is now in the **earlier embolization range (8 to 12)**.'; },
        rescue: { wrongs: 2, opt: 'urgent2', say: 'The team proceeds to embolization.' },
        opts: [
          { id: 'urgent2', label: 'Proceed with immediate embolization', short: 'Immediate embolization', verdict: 'right', mins: 30,
            why: 'Both the score and the NIRS now point the same way. Embolization is no longer something the baby can wait for.',
            fx: function (s, H) { s.flags.decision = 'urgent'; s.flags.lateEmb = true; return 'The team arranges **immediate embolization**, two days later than it could have been.'; },
            next: 'END' },
          { id: 'echo4', label: 'Repeat echocardiogram', short: 'Repeat echo', verdict: 'wrong', mins: 20, once: 'hide',
            why: 'The echo shows what you already know about the heart and **does not change the decision**.',
            fx: function () { return 'Echo: **worsening biventricular function**, as expected. The decision is unchanged.'; } },
          { id: 'mri2', label: 'Get a brain MRI', short: 'Brain MRI', verdict: 'wrong', mins: 45, once: 'hide', show: function (s) { return !s.flags.mri; },
            why: 'The MRI is informative, but **the baby is already in the earlier embolization range and the next step does not depend on it**.',
            fx: function (s) { s.flags.mri = true; return 'Brain MRI: **dilated median prosencephalic vein of Markowski** and **diffuse restricted diffusion in the periventricular white matter and watershed areas**, consistent with ischemia.'; } }
        ]
      }
    },
    outcome: function (s) {
      return 'Embolization follows as definitive treatment' + (s.flags.lateEmb ? ', after a 2-day delay' : '') + '. The failed wean showed on NIRS before the vitals, and moved the baby toward early intervention. Case complete.';
    },
    summaryRows: function (s, H) {
      return [
        ['Case clock', hourLabel(s.endT != null ? s.endT : s.t)],
        ['Renal rSO2 below 45%', Math.round(H.minutesBelow(s, 'ren', 45)) + ' min (to the end of the case so far)'],
        ['Fluid overload', s.flags.overload ? 'Yes, after a bolus' : 'No'],
        ['Echo found the shunt', s.flags.ph ? 'Yes' : 'Not yet'],
        ['Wean pushed past the NIRS signal', s.flags.pushed ? 'Yes' : 'No'],
        ['Embolization decision', s.flags.decision === 'urgent' ? (s.flags.lateEmb ? 'Immediate, after a 2-day deferral' : 'Immediate') : s.flags.decision === 'postponed' ? 'Deferred' : 'Not yet']
      ];
    },
    debriefExtra: function (s) {
      if (!s.done) return '';
      return '<div class="dx"><h4>Bicêtre neonatal evaluation score</h4><p>The score grades five organ systems: heart, brain, lungs, liver and kidneys. A <b>higher score</b> means the organs are coping better. <b>13 to 21</b> suggests embolization can be postponed to 3 to 5 months. <b>8 to 12</b> suggests earlier embolization. NIRS is not part of the validated score, but it showed continuous evidence that the baby could not tolerate a wean.</p></div>';
    }
  };
  var C = E.makeCase(def);
  root.NirsCases = root.NirsCases || {};
  root.NirsCases.case4 = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
