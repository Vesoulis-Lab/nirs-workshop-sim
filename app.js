/* Presenter UI: landing page, case player, result cards, debrief overlay. */
(function () {
  'use strict';
  var ORDER = ['case1', 'case2', 'case3', 'case4', 'case5'];
  var CASES = {}; ORDER.forEach(function (k) { CASES[k] = window.NirsCases[k]; });
  var STEP = 0.5, WIN = 360, store = {}, cur = null, anim = null, reveal = 0, showTruth = false, rowSig = '', lapsing = null;

  function $(id) { return document.getElementById(id); }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function U(t) { return String(t == null ? '' : t).replace(/\b(rSO|SpO|FiO|PaO|PaCO|pCO|pO|SaO|SvO|StO|EtCO|CO|O)2\b/g, '$1\u2082'); }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function esc(t) { return U(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function state() { return cur.history[cur.history.length - 1]; }
  function vstate() { return cur.pending ? cur.pending.view : state(); }
  function applyTheme(th) {
    document.documentElement.setAttribute('data-theme', th);
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.textContent = th === 'light' ? 'Dark mode' : 'Light mode'; });
    try { localStorage.setItem('nirsTheme', th); } catch (e) {}
    if (cur) draw(reveal);
  }
  function toggleTheme() { applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); }
  (function () { var th = 'dark'; try { th = localStorage.getItem('nirsTheme') || 'dark'; } catch (e) {} document.documentElement.setAttribute('data-theme', th === 'light' ? 'light' : 'dark'); })();
  var ICON = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9L1.8 18.5a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/></svg>',
    mid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/></svg>',
    assist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><circle cx="12" cy="16" r=".6" fill="currentColor"/></svg>'
  };
  var VLABEL = { ok: 'Right call', warn: '', mid: 'Reasonable, not the answer' };
  function vcls(v) { return v === 'right' ? 'ok' : v === 'wrong' ? 'warn' : 'mid'; }

  /* ---------- routing ---------- */
  function route() {
    var h = (location.hash || '').replace('#', '');
    closeDebrief();
    if (CASES[h]) openCase(h); else showLanding();
  }
  function leaveCase() { closeIntro(); closeMedia(); endLapse(); if (cur) { store[cur.id] = cur; cancelAnimationFrame(anim); } cur = null; }
  function showLanding() {
    leaveCase();
    $('player').hidden = true; $('landing').hidden = false; document.title = 'NIRS workshop case simulator';
    var g = '';
    ORDER.forEach(function (id) {
      var C = CASES[id], m = C.meta, st = store[id], v = st ? st.history[st.history.length - 1].votes : 0, done = st && st.history[st.history.length - 1].done;
      g += '<a class="case tc' + m.num + '" href="#' + id + '"><span class="num">' + (m.optional ? 'Case ' + m.num + ' (optional extra)' : 'Case ' + m.num) + '</span><h2>' + esc(m.title.replace(/^Case \d: /, '')) + '</h2><p>' + esc(m.blurb) + '</p>' +
        '<span class="meta"><span class="tag">' + esc(m.level) + '</span>' + (m.optional ? '<span class="tag">Optional</span>' : '') + '</span>' +
        '<span class="go"><span>' + (done ? 'Played, open again' : v ? 'Resume' : 'Open case') + ' &rarr;</span><span class="prog">' + (done ? 'Complete' : v ? v + ' votes so far' : '') + '</span></span></a>';
    });
    $('grid').innerHTML = g;
  }
  function openCase(id) {
    leaveCase();
    var C = CASES[id];
    cur = store[id] || { id: id, C: C, history: [C.initialState()] };
    cur.C = C; showTruth = false; $('truth').checked = false;
    $('landing').hidden = true; $('player').hidden = false;
    document.title = C.meta.title;
    $('ctitle').textContent = U(C.meta.title);
    $('clockword').textContent = C.meta.clockWord;
    rowSig = ''; buildRows(); renderPanels(); snap();
    window.scrollTo(0, 0);
    if (cur.history.length === 1) openIntro();
  }
  function openIntro() {
    if (!cur) return;
    var C = cur.C, p = C.prompt(cur.history[0]), m = C.meta;
    var h = '<div class="dbf intro"><div class="hd"><h1>' + esc(m.title) + '</h1></div>' +
      '<div class="card"><h3>Vignette</h3><div class="vig">' + md(p.body) + '</div></div>' +
      '<div class="go"><button class="btn pri" type="button" id="introgo">Start case</button><span class="m">Esc also closes this</span></div></div>';
    var ov = $('intro'); ov.innerHTML = h; ov.hidden = false; ov.scrollTop = 0;
    $('introgo').addEventListener('click', closeIntro); $('introgo').focus();
  }
  function closeIntro() { $('intro').hidden = true; $('intro').innerHTML = ''; }

  /* ---------- monitor rows ---------- */
  function buildRows() {
    var s = vstate(), C = cur.C, keys = C.meta.channels.filter(function (c) { return !c.merge && !c.hidden && C.rowShown(s, c.key); });
    var sig = cur.id + '|' + keys.map(function (c) { return c.key + kidsOf(c.key).filter(function (k) { return C.rowShown(s, k.key); }).map(function (k) { return '+' + k.key; }).join(''); }).join(',');
    if (sig === rowSig) return false;
    rowSig = sig;
    var m = $('monitor'), h = '';
    keys.forEach(function (c) {
      var kids = kidsOf(c.key).filter(function (k) { return C.rowShown(s, k.key); }), lab = '';
      if (kids.length) {
        lab = '<div class="multi">';
        [c].concat(kids).map(function (q, i) { return { q: q, i: i }; }).sort(function (a, b) { return ((a.q.rowOrder || 0) - (b.q.rowOrder || 0)) || (a.i - b.i); }).map(function (o) { return o.q; }).forEach(function (q) { lab += '<div class="mv"><span class="sw" style="background:var(' + q.color + ')"></span><span class="mn">' + esc(q.tag || q.label) + '</span><span class="val" id="v-' + q.key + '">--</span></div>'; });
        lab += '</div>';
      } else lab = '<div class="nm"><span class="sw" style="background:var(' + c.color + ')"></span>' + esc(c.label) + '</div><div class="val" id="v-' + c.key + '">--</div><div class="un">' + esc(c.unit) + '</div>';
      h += '<div class="row" data-ch="' + c.key + '"><div class="lab">' + (kids.length ? '<div class="nm">' + esc(c.group || c.label) + ', ' + esc(c.unit) + '</div>' : '') + lab + '</div><div class="cv"><canvas></canvas></div></div>';
    });
    h += '<div class="axis"><div></div><div class="cv" id="axiscv"><canvas></canvas></div></div>';
    m.innerHTML = h;
    m.style.gridTemplateRows = 'repeat(' + keys.length + ',minmax(54px,1fr)) 86px';
    return true;
  }
  function kidsOf(key) { return cur.C.meta.channels.filter(function (c) { return c.merge === key; }); }
  function chMeta(key) { return cur.C.meta.channels.filter(function (c) { return c.key === key; })[0]; }

  /* ---------- drawing ---------- */
  function setup(canvas) {
    var r = canvas.parentElement.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    var w = Math.max(10, Math.round(r.width)), h = Math.max(10, Math.round(r.height));
    if (canvas.width !== w * d || canvas.height !== h * d) { canvas.width = w * d; canvas.height = h * d; }
    var g = canvas.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }
  function winFor(s, tEnd) { return s.hideBefore != null ? Math.max(120, Math.min(360, tEnd - s.hideBefore + 20)) : 360; }
  function tickLabel(tm) {
    var m = cur.C.meta;
    if (m.hourAt0 != null) return 'h ' + Math.round(m.hourAt0 + tm / 60);
    return tm === 0 ? m.zeroLabel : (tm > 0 ? '+' : '\u2212') + Math.abs(tm / 60) + ' h';
  }
  function drawChannel(row, ch, s, sr, tEnd, lastIdx) {
    var cv = row.querySelector('canvas'), c = setup(cv), g = c.g, w = c.w, h = c.h, C = cur.C;
    var WIN = winFor(s, tEnd), t0 = tEnd - WIN, padT = 8, padB = 8, padL = 4, padR = 52;
    var X = function (t) { return padL + (t - t0) / WIN * (w - padL - padR); };
    var Y = function (v) { var y = padT + (1 - (v - ch.lo) / (ch.hi - ch.lo)) * (h - padT - padB); return Math.max(padT - 2, Math.min(h - padB + 2, y)); };
    var line = css('--line'), muted = css('--muted'), col = css(ch.color), text = css('--text');
    g.lineWidth = 1; g.font = '15px ' + css('--mono'); g.textBaseline = 'middle';
    ch.ticks.forEach(function (v) {
      var y = Y(v); g.strokeStyle = line; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke();
      g.globalAlpha = 1; g.fillStyle = muted; g.textAlign = 'left'; g.fillText(String(Math.round(v)), w - padR + 8, y);
    });
    for (var tm = Math.ceil(t0 / 60) * 60; tm <= tEnd; tm += 60) {
      var x = X(tm); g.strokeStyle = tm === 0 ? muted : line; g.globalAlpha = tm === 0 ? 0.7 : 0.45;
      g.setLineDash(tm === 0 ? [] : [2, 4]); g.beginPath(); g.moveTo(x, padT); g.lineTo(x, h - padB); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
    s.log.forEach(function (e) {
      if (e.t < t0 || e.t > tEnd) return;
      var x2 = X(e.t); g.strokeStyle = text; g.globalAlpha = 0.35; g.setLineDash([1, 3]); g.beginPath(); g.moveTo(x2, padT); g.lineTo(x2, h - padB); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    });
    var avail = C.hasSensor(s, ch.key);
    if (ch.thr != null && avail) {
      var ty = Y(ch.thr); g.strokeStyle = text; g.globalAlpha = 0.75; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(padL, ty); g.lineTo(w - padR, ty); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;

    }
    var plotW = 1.6;
    function plot(arr, dashed) {
      g.lineWidth = plotW; g.lineJoin = 'round'; g.strokeStyle = col; g.setLineDash(dashed ? [5, 4] : []); g.beginPath();
      var first = true;
      for (var i = 0; i <= lastIdx; i++) {
        var t = sr.t[i]; if (t < t0 || t > tEnd) continue;
        if (arr[i] == null) { first = true; continue; }
        var xx = X(t), yy = Y(arr[i]); if (first) { g.moveTo(xx, yy); first = false; } else g.lineTo(xx, yy);
      }
      g.stroke(); g.setLineDash([]);
    }
    if (avail) {
      kidsOf(ch.key).forEach(function (k) {
        if (!C.rowShown(s, k.key)) return;
        var sc = col, sw = g.lineWidth; col = css(k.color); plotW = k.lw || 1.6; plot(sr[k.key], false); col = sc;
      });
      plotW = 2; plot(sr[ch.key], false);
      if (showTruth && ch.nirs && sr.truth[ch.key]) { g.globalAlpha = 0.5; g.strokeStyle = text; plot(sr.truth[ch.key], true); g.globalAlpha = 1; }
    } else {
      g.fillStyle = muted; g.textAlign = 'center'; g.font = '14px ' + css('--display');
      g.fillText('No sensor on this channel', (padL + w - padR) / 2, h / 2 - (showTruth ? 8 : 0));
      if (showTruth && sr.truth[ch.key]) { g.globalAlpha = 0.7; plot(sr.truth[ch.key], true); g.globalAlpha = 1; g.fillStyle = muted; g.font = '13px ' + css('--mono'); g.textAlign = 'left'; g.fillText('hidden physiology (presenter only)', padL + 4, padT + 8); }
    }
  }
  function drawAxis(s, tEnd) {
    var cv = $('axiscv').querySelector('canvas'), c = setup(cv), g = c.g, w = c.w;
    var WIN = winFor(s, tEnd), t0 = tEnd - WIN, padL = 4, padR = 52, muted = css('--muted'), text = css('--text');
    var X = function (t) { return padL + (t - t0) / WIN * (w - padL - padR); };
    g.font = '15px ' + css('--mono'); g.textBaseline = 'top'; g.textAlign = 'center';
    for (var tm = Math.ceil(t0 / 60) * 60; tm <= tEnd; tm += 60) {
      g.fillStyle = muted; g.fillText(tickLabel(tm), Math.min(w - padR - 30, Math.max(30, X(tm))), 2);
    }
    var lanes = [-999, -999, -999];
    s.log.forEach(function (e) {
      if (e.t < t0 || e.t > tEnd) return;
      var x = Math.min(w - padR - 40, Math.max(40, X(e.t))), lab = U(e.short || e.id), lane = 0;
      g.font = '14px ' + css('--mono');
      var lw = g.measureText(lab).width + 14;
      while (lane < 2 && x - lanes[lane] < lw) lane++;
      lanes[lane] = x;
      var y = 28 + lane * 17;
      g.strokeStyle = text; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(X(e.t), 20); g.lineTo(X(e.t), y - 2); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = text; g.fillText(lab, x, y);
    });
  }
  function lastAvg(arr, art, idx) {
    var sum = 0, n = 0;
    for (var i = Math.max(0, idx - 11); i <= idx; i++) { if (art && art[i]) continue; sum += arr[i]; n++; }
    return n ? sum / n : arr[idx];
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtElapsed(m) {
    m = Math.max(0, Math.round(m));
    if (m < 60) return m + ' min';
    if (m < 48 * 60) return Math.floor(m / 60) + ' h ' + pad2(m % 60) + ' min';
    return Math.floor(m / 1440) + ' d ' + Math.floor((m % 1440) / 60) + ' h';
  }
  function setWallClock(tm) {
    var sc = (cur && cur.C.meta.startClock) || [7, 0], tot = (sc[0] * 60 + sc[1] + Math.round(tm)) % 1440, h = Math.floor(tot / 60), mi = tot % 60;
    $('chand').setAttribute('transform', 'rotate(' + (((h % 12) + mi / 60) * 30) + ' 50 50)');
    $('mhand').setAttribute('transform', 'rotate(' + (mi * 6) + ' 50 50)');
    $('cdig').textContent = ((h % 12) || 12) + ':' + pad2(mi) + ' ' + (h < 12 ? 'AM' : 'PM');
    $('cel').textContent = 'Elapsed ' + fmtElapsed(tm);
  }
  (function () { var g = document.querySelector('#wallclock .ticks'), s = ''; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6, r1 = i % 3 === 0 ? 36 : 40; s += '<line x1="' + (50 + 44 * Math.sin(a)).toFixed(1) + '" y1="' + (50 - 44 * Math.cos(a)).toFixed(1) + '" x2="' + (50 + r1 * Math.sin(a)).toFixed(1) + '" y2="' + (50 - r1 * Math.cos(a)).toFixed(1) + '"/>'; } g.innerHTML = s; })();
  function draw(tEnd, st) {
    if (!cur) return;
    var s = st || vstate(), C = cur.C, sr = C.series(s);
    var lastIdx = Math.max(0, Math.min(sr.last, Math.floor((tEnd - sr.t[0]) / STEP)));
    document.querySelectorAll('#monitor .row').forEach(function (row) {
      var ch = chMeta(row.dataset.ch); drawChannel(row, ch, s, sr, tEnd, lastIdx);
      [ch].concat(kidsOf(ch.key)).forEach(function (q) {
        var el = $('v-' + q.key); if (!el) return;
        if (!C.hasSensor(s, q.key)) { el.textContent = '--'; el.style.color = css('--muted'); return; }
        el.textContent = String(Math.round(lastAvg(sr[q.key], sr.art[q.key], lastIdx)));
        el.style.color = css(q.color);
      });
    });
    drawAxis(s, tEnd);
    $('clock').textContent = C.clockLabel(tEnd);
    setWallClock(tEnd);
  }
  function animateTo(from, to) {
    cancelAnimationFrame(anim);
    var quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quick || to <= from || to - from > 200) { reveal = to; draw(reveal); return; }
    var start = performance.now(), dur = Math.min(1800, 500 + (to - from) * 18);
    (function step(now) {
      var f = Math.min(1, (now - start) / dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      reveal = from + (to - from) * e; draw(reveal);
      if (f < 1) anim = requestAnimationFrame(step); else reveal = to;
    })(start);
  }
  function snap() { cancelAnimationFrame(anim); reveal = cur.pending ? cur.pending.tb : state().t; draw(reveal); }

  /* ---------- panels ---------- */
  function renderPanels() {
    var s = state(), C = cur.C, p = C.prompt(s), dec = $('decision');
    $('votes').textContent = String(s.votes);
    if (s.done) { dec.hidden = true; dec.innerHTML = ''; }
    else if (cur.pending) {
      var dm = fmtDelta(cur.pending.to.t - cur.pending.tb); dm = dm.charAt(0).toLowerCase() + dm.slice(1);
      dec.hidden = false;
      dec.innerHTML = '<div class="meta">The result is shown above</div><h2>Ready to move on?</h2><p>Go through the explanation first. Time jumps ahead when you continue.</p><div class="opts"><button class="opt cont" id="cont" type="button"><span class="k">&crarr;</span><span class="l">Continue: ' + esc(dm) + '</span><span class="t"></span></button></div>';
    }
    else {
      dec.hidden = false;
      var h = '<div class="meta">' + esc(p.meta) + '</div><h2>' + esc(p.title) + '</h2><p>' + md(p.body) + '</p><div class="opts" role="group" aria-label="Options">';
      p.options.forEach(function (o, i) {
        h += '<button class="opt" type="button" data-id="' + esc(o.id) + '"' + (o.used ? ' disabled' : '') + '><span class="k">' + (i + 1) + '</span><span class="l">' + esc(o.label) + '</span><span class="t">' + (o.used ? 'tried' : o.hint ? 'hint' : '') + '</span></button>';
      });
      dec.innerHTML = h + '</div>';
    }
    var res = $('result'), r = s.lastResult;
    if (r) {
      var k = vcls(r.verdict);
      res.className = 'card banner ' + k;
      res.innerHTML = '<div class="vh"><span class="ico">' + ICON[k] + '</span><div><div class="ttl">' + esc(r.title) + '</div>' + (VLABEL[k] ? '<div class="vl">' + VLABEL[k] + '</div>' : '') + '<div class="mins">' + Math.round(r.minutes) + ' min pass</div></div></div>' +
        '<div><div class="txt">' + md(r.text) + '</div>' + (r.scene && !cur.pending ? '<div class="scene">' + md(r.scene) + '</div>' : '') + (r.media ? '<div class="mbtn"><button class="btn" id="mediabtn" type="button">View image</button></div>' : '') + '</div>';
    } else {
      res.className = 'card banner empty';
      res.innerHTML = '<div class="vh"><div><div class="ttl">What happened</div></div></div><div class="txt">The result of each decision appears here. A green border with a check means the right call; a yellow border with a dash means a reasonable step that does not solve the problem or find the cause; an orange border with a warning triangle means it was not the right next step.</div>';
    }
    if (r && r.media && $('mediabtn')) $('mediabtn').addEventListener('click', function () { openMedia(r.media); });
    $('hintbtn').hidden = !cur.C.hint;
    renderSummary(s);
    $('undo').disabled = cur.history.length < 2;
  }
  function renderSummary(s) {
    var box = $('summary');
    if (!s.done) { box.hidden = true; return; }
    var m = cur.C.summary(s); box.hidden = false;
    var rows = m.rows;
    box.innerHTML = '<div class="meta">Case complete</div><h2>Case summary</h2><dl><dt>Votes</dt><dd>' + m.votes + '</dd>' + (m.hints ? '<dt>Facilitator hints used</dt><dd>' + m.hints + '</dd>' : '') +
      rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' +
      (m.note ? '<div class="note">' + esc(m.note) + '</div>' : '') + '<button class="btn pri" type="button" id="sumdebrief">Launch debrief</button>';
    $('sumdebrief').addEventListener('click', openDebrief);
  }

  /* ---------- debrief ---------- */
  function openDebrief() {
    if (!cur) return;
    var s = state(), C = cur.C, d = C.debrief(s), m = d.summary, h = '';
    var rate = m.votes ? Math.round(m.observe / m.votes * 100) : 0;
    h += '<div class="dbf"><div class="hd"><h1>Debrief: ' + esc(C.meta.title) + '</h1><button class="btn" type="button" id="dclose">Close (Esc)</button></div>';
    h += '<div class="card"><h3>Key points</h3><ul>' + d.teaching.map(function (t) { return '<li>' + md(t) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="card"><h3>Why the wrong selections were wrong</h3>' + (d.wrongPicked.length ? d.wrongPicked.map(function (w) {
      return '<div class="why"><b>' + esc(w.label) + '</b>' + md(w.why) + '' + (w.node ? '<div class="m">at: ' + esc(w.node) + '</div>' : '') + '</div>';
    }).join('') : '<p>' + (d.path.length ? ((d.reasonablePicked || []).length ? 'No choice was harmful.' : 'Every choice was on the best path.') : 'Nothing to review yet.') + '</p>') + '</div>';
    if ((d.reasonablePicked || []).length) h += '<div class="card"><h3>Reasonable steps that did not solve it</h3>' + d.reasonablePicked.map(function (w) {
      return '<div class="why mid"><b>' + esc(w.label) + '</b>' + md(w.why) + (w.node ? '<div class="m">at: ' + esc(w.node) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    function pitem(p) {
      var k = vcls(p.verdict);
      return '<li class="' + k + '"><span class="' + k + '">' + ICON[k] + '</span><span>' + esc(p.label) + '</span></li>';
    }
    var groups = [];
    d.path.forEach(function (p) { var g = groups[groups.length - 1]; if (!g || g.name !== p.phase) { g = { name: p.phase, items: [] }; groups.push(g); } g.items.push(p); });
    h += '<div class="card"><h3>The path</h3>';
    if (!d.path.length) h += '<p>No decisions yet.</p>';
    else if (groups.length === 1 && !groups[0].name) h += '<ul class="pth">' + groups[0].items.map(pitem).join('') + '</ul>';
    else groups.forEach(function (g) { h += '<div class="pphase">' + esc(g.name) + '</div><ul class="pth nest">' + g.items.map(pitem).join('') + '</ul>'; });
    h += '</div>';
    if (d.extra) h += '<div class="card">' + d.extra + '</div>';
    h += '<div><button class="btn" type="button" id="dmore" aria-expanded="false">Show the options the room did not pick</button></div>';
    h += '<div class="card" id="dnot" hidden><h3>Options the room did not pick</h3>' + (d.notPicked.length ? d.notPicked.map(function (w) {
      return '<div class="why"><b>' + esc(w.label) + '</b>' + md(w.why) + (w.node ? '<div class="m">' + esc(w.node) + '</div>' : '') + '</div>';
    }).join('') : '<p>None. The room picked every option that appeared.</p>') + '</div></div>';
    var ov = $('debrief'); ov.innerHTML = h; ov.hidden = false; ov.scrollTop = 0;
    $('dclose').addEventListener('click', closeDebrief); $('dclose').focus();
    $('dmore').addEventListener('click', function () {
      var box = $('dnot'), open = box.hidden; box.hidden = !open;
      this.textContent = open ? 'Hide the options the room did not pick' : 'Show the options the room did not pick'; this.setAttribute('aria-expanded', String(open));
      if (open) box.scrollIntoView({ block: 'nearest' });
    });
  }
  function closeDebrief() { $('debrief').hidden = true; $('debrief').innerHTML = ''; }

  /* ---------- actions ---------- */
  function fmtDelta(m) {
    m = Math.round(m);
    if (m < 90) return m + ' minutes later';
    if (m < 48 * 60) { var h = Math.round(m / 60); return 'About ' + h + (h === 1 ? ' hour' : ' hours') + ' later'; }
    var d = Math.round(m / 1440); return 'About ' + d + (d === 1 ? ' day' : ' days') + ' later';
  }
  function endLapse() {
    if (!lapsing) return;
    clearTimeout(lapsing.to); cancelAnimationFrame(lapsing.raf); lapsing = null; $('lapse').hidden = true;
  }
  function lapse(from, prev, next) {
    var to = next.t, C = cur.C, el = $('lapse'), dur = Math.max(2600, Math.min(4200, 1800 + (to - from) / 4));
    var quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('ldelta').textContent = fmtDelta(to - from);
    $('lclock').textContent = C.clockLabel(from);
    $('lfill').style.width = '0%'; el.hidden = false;
    draw(from, prev);
    var t0 = performance.now(), tok = {};
    lapsing = tok;
    function fin() {
      if (lapsing !== tok) return;
      lapsing = null; el.hidden = true; reveal = to; draw(reveal);
      var m = $('monitor'); m.classList.remove('fadein'); void m.offsetWidth; m.classList.add('fadein');
    }
    if (quick) { $('lclock').textContent = C.clockLabel(to); $('lfill').style.width = '100%'; tok.to = setTimeout(fin, 1200); return; }
    (function step(now) {
      if (lapsing !== tok) return;
      var f = Math.min(1, (now - t0) / dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      $('lclock').textContent = C.clockLabel(from + (to - from) * e); setWallClock(from + (to - from) * e);
      $('lfill').style.width = (f * 100).toFixed(1) + '%';
      if (f < 1) tok.raf = requestAnimationFrame(step); else tok.to = setTimeout(fin, 350);
    })(t0);
  }
  function pick(id) {
    if (lapsing || cur.pending) return;
    var s = state(); if (s.done) return;
    var o = cur.C.prompt(s).options.filter(function (x) { return x.id === id; })[0];
    if (!o || o.used) return;
    cancelAnimationFrame(anim); reveal = s.t;
    var next = cur.C.apply(s, id); cur.history.push(next);
    var r = next.lastResult || {}, cut = r.scene;
    if (cut && !next.done && r.pre) {
      cur.pending = { view: r.pre, to: next, tb: r.tBefore };
      buildRows(); renderPanels(); animateTo(s.t, r.tBefore);
    } else { cur.pending = null; buildRows(); renderPanels(); animateTo(s.t, next.t); }
    if (r.media) openMedia(r.media);
  }
  function goOn() {
    if (!cur || !cur.pending || lapsing) return;
    var p = cur.pending; cancelAnimationFrame(anim); cur.pending = null;
    buildRows(); renderPanels(); lapse(p.tb, p.view, p.to);
  }
  function hint() {
    if (!cur || cur.pending || lapsing || !cur.C.hint) return;
    var h = cur.C.hint(state()), b = $('hintbtn');
    if (!h) { b.textContent = 'Nothing hidden'; setTimeout(function () { b.textContent = 'Hint (H)'; }, 1500); return; }
    cur.history.push(h); renderPanels();
  }
  function openMedia(m) {
    var src = window.NirsMedia && window.NirsMedia[m.key]; if (!src) return;
    var ov = $('media');
    ov.innerHTML = '<div class="dbf media"><div class="hd"><h1>' + esc(m.title || '') + '</h1><button class="btn" type="button" id="mclose">Close (Esc)</button></div><figure><img alt="' + esc(m.caption || m.title || '') + '" src="' + src + '"><figcaption>' + esc(m.caption || '') + (m.credit ? '<span class="cr">' + esc(m.credit) + '</span>' : '') + '</figcaption></figure></div>';
    ov.hidden = false; $('mclose').addEventListener('click', closeMedia); $('mclose').focus();
  }
  function closeMedia() { var ov = $('media'); ov.hidden = true; ov.innerHTML = ''; }
  function undo() { if (!cur || cur.history.length < 2) return; endLapse(); cur.pending = null; cancelAnimationFrame(anim); cur.history.pop(); buildRows(); renderPanels(); snap(); }
  function restart() { if (!cur) return; endLapse(); cur.pending = null; cur.history = [cur.C.initialState()]; rowSig = ''; buildRows(); renderPanels(); snap(); closeDebrief(); }
  function back() { location.hash = ''; if (!location.hash) showLanding(); }

  function activate(b) { if (b.id === 'cont') goOn(); else pick(b.dataset.id); }
  $('decision').addEventListener('click', function (e) { var b = e.target.closest('.opt'); if (b && !b.disabled) activate(b); });
  $('hintbtn').addEventListener('click', hint);
  $('media').addEventListener('click', function (e) { if (e.target === $('media')) closeMedia(); });
  $('undo').addEventListener('click', undo);
  $('restart').addEventListener('click', restart);
  $('back').addEventListener('click', back);
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.addEventListener('click', toggleTheme); });
  applyTheme(document.documentElement.getAttribute('data-theme'));
  $('debriefbtn').addEventListener('click', openDebrief);
  $('vigbtn').addEventListener('click', openIntro);
  $('truth').addEventListener('change', function (e) { showTruth = e.target.checked; draw(reveal); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'escape') { closeMedia(); closeDebrief(); closeIntro(); return; }
    if (k === 'l') { toggleTheme(); return; }
    if (!cur || !$('debrief').hidden || !$('intro').hidden || !$('media').hidden) return;
    if (cur.pending && (k === 'enter' || k === 'c' || k === 'arrowright')) { e.preventDefault(); goOn(); return; }
    if (k === 'h') hint(); else if (k === 'u') undo(); else if (k === 'r') restart(); else if (k === 'd') openDebrief(); else if (k === 'b') back();
    else if (/^[1-9]$/.test(k)) { var b = $('decision').querySelectorAll('.opt')[Number(k) - 1]; if (b && !b.disabled) activate(b); }
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (cur) draw(reveal); }).observe($('monitor'));
  window.addEventListener('resize', function () { if (cur) draw(reveal); });
  window.addEventListener('hashchange', route);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { if (cur) snap(); });
  route();
})();
