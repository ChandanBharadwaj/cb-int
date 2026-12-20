/* Widgets for pages/47-stream-processing.html
   p47-windows    window lab: the reader's event times assigned to tumbling, hopping, session or global windows
   p47-watermark  event time vs arrival order, a bounded-delay watermark, window firing, late events and side output
   p47-idle       two partitions, per-partition watermarks, the operator's minimum, and an idle partition
   p47-eos        consume-process-produce with a crash: at-most-once, at-least-once, exactly-once (transactions)
   p47-barrier    Flink aligned checkpoint barriers across two channels, snapshot, crash and restore
   p47-topk       Space-Saving and Misra-Gries with k counters against exact counts on a skewed stream
   p47-flow       backpressure: an unbounded buffer against credit-based flow control (request(n))
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (document.getElementById('p47-style')) return;
  var st = document.createElement('style');
  st.id = 'p47-style';
  st.textContent =
    '.p47-c rect,.p47-c circle{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.2;transition:fill .3s,stroke .3s,opacity .3s}' +
    '.p47-c text{fill:var(--i,var(--v-idle-ink));font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p47-c.s-dim{opacity:.35}.p47-c.s-ghost rect{fill:none;stroke-dasharray:4 3;stroke-width:1.6}' +
    '.p47-c.s-ring circle{stroke:var(--text);stroke-width:2.4}' +
    '.p47-lab{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p47-lab.mid{text-anchor:middle}.p47-lab.end{text-anchor:end}.p47-lab.ink{fill:var(--text)}.p47-lab.acc{fill:var(--accent)}' +
    '.p47-ttl{font:700 12px var(--sans);fill:var(--text)}' +
    '.p47-ln{stroke:var(--text-soft);stroke-width:1.3;fill:none}' +
    '.p47-wm{stroke:var(--accent);stroke-width:2.4;fill:none}' +
    '.p47-wm.d{stroke-dasharray:5 4;stroke-width:1.6}' +
    '.p47-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p47-band{fill:var(--v-idle);opacity:.45;transition:fill .3s,opacity .3s}' +
    '.p47-band.on{fill:var(--v-done);opacity:.28}' +
    '.p47-box{fill:var(--bg-inset,var(--v-idle));stroke:var(--border);stroke-width:1.2}' +
    '.p47-box.hot{stroke:var(--accent);stroke-width:2.2}.p47-box.bad{stroke:var(--v-bad);stroke-width:2.2}' +
    '.p47-out{font:500 .82rem var(--mono);color:var(--text-soft);margin:8px 2px 0;overflow-wrap:anywhere;line-height:1.55}' +
    '.p47-out b{color:var(--text)}.p47-out .bad{color:var(--red)}.p47-out .ok{color:var(--green,var(--v-done))}' +
    '.p47-muted{color:var(--text-soft);font-size:.84rem;margin:8px 2px 0}' +
    '.p47-meters{display:grid;grid-template-columns:auto 1fr auto;gap:6px 10px;align-items:center;font:500 .82rem var(--mono);margin:6px 2px}' +
    '.p47-meters span:first-child{color:var(--text-soft)}' +
    '@media (prefers-reduced-motion: reduce){.p47-c rect,.p47-c circle,.p47-band{transition:none}}';
  document.head.appendChild(st);
})();

function p47narrow() { return (window.innerWidth || 1000) < 560; }
function p47cls(base, s) { return base + (s ? ' ' + String(s).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : ''); }
/* one SVG cell: <g class="p47-c s-…"><rect/><text/></g> */
function p47cell(k, x, y, w, h, txt, state) {
  var g = k.s('g', { class: p47cls('p47-c', state) }, k.s('rect', { x: x, y: y, width: w, height: h, rx: 5 }),
    txt == null || txt === '' ? null : k.s('text', { x: x + w / 2, y: y + h / 2 + 1, text: txt }));
  return g;
}
function p47lab(k, x, y, txt, cls, extra) {
  var a = { class: 'p47-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt, 'dominant-baseline': 'central' };
  if (extra) Object.keys(extra).forEach(function (n) { a[n] = extra[n]; });
  return k.s('text', a);
}

/* ------------------------------------------------------------------
   1. Window lab: which windows does each event land in?
   ------------------------------------------------------------------ */
DSA.viz('p47-windows', function (body, k) {
  var NARROW = p47narrow(), W = NARROW ? 340 : 440, X0 = 14, X1 = W - 14, TMAX = 60;
  var mode = 'tumbling', size = 10, adv = 5, gap = 5, every = 4;   // hopping advance and the global count trigger are fixed
  var times = [3, 8, 7, 14, 22, 26, 27, 41, 44, 52, 58];
  function sx(t) { return X0 + (X1 - X0) * k.clamp(t, 0, TMAX) / TMAX; }
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'events on a time axis and the windows they fall into' });
  var vars = k.vars();
  var out = k.h('div', { class: 'p47-out' });

  function assign(t) {
    if (mode === 'tumbling') { var s0 = Math.floor(t / size) * size; return [[s0, s0 + size]]; }
    var r = [], last = Math.floor(t / adv) * adv;
    for (var s = last; s > t - size; s -= adv) r.unshift([s, s + size]);
    return r;
  }
  function lanes() { return mode === 'hopping' ? Math.ceil(size / adv) : mode === 'session' ? 2 : 1; }
  function laneOf(w) {
    if (mode !== 'hopping') return 0;
    var L = lanes(), q = Math.round(w.s / adv);
    return ((q % L) + L) % L;
  }
  function wname(w) { return '[' + w.s + ',' + w.e + ')'; }

  function build() {
    var F = [], wins = {}, sessions = [], gcount = 0, fired = [];
    function snap(i, hit, extra, note) {
      var list = mode === 'session' ? sessions.map(function (w) { return { s: w.s, e: w.e, n: w.n }; })
        : Object.keys(wins).map(function (key) { return { s: wins[key].s, e: wins[key].e, n: wins[key].n }; });
      F.push({ i: i, hit: hit, list: list, extra: extra || null, g: gcount, fired: fired.slice(), note: note });
    }
    snap(-1, [], null, 'The events below arrive in the order you typed them. Press Play: each step assigns one event to its window' + (mode === 'tumbling' || mode === 'global' ? '' : 's') + '.');
    times.forEach(function (t, i) {
      if (mode === 'global') {
        gcount++;
        var fire = gcount === every;
        if (fire) { fired.push(every); }
        snap(i, ['g'], null, 'Event at <b>' + t + ' s</b> joins the single global window (it has ' + gcount + ' event' + (gcount > 1 ? 's' : '') + '). ' +
          (fire ? 'The count trigger fires at ' + every + ' events: the result is emitted and the window is purged.' : 'Nothing is emitted until the trigger fires at ' + every + '.'));
        if (fire) gcount = 0;
        return;
      }
      if (mode === 'session') {
        var w = { s: t, e: t + gap, n: 1 }, touch = sessions.filter(function (o) { return o.s <= w.e && w.s <= o.e; });
        if (touch.length) {
          snap(i, touch.map(wname), w, 'Event at <b>' + t + ' s</b> opens its own session ' + wname(w) + ' (time + gap ' + gap + '). It touches ' + touch.map(wname).join(' and ') + ', so they must merge.');
          touch.forEach(function (o) { w.s = Math.min(w.s, o.s); w.e = Math.max(w.e, o.e); w.n += o.n; });
          sessions = sessions.filter(function (o) { return touch.indexOf(o) < 0; });
        }
        sessions.push(w); sessions.sort(function (a, b) { return a.s - b.s; });
        snap(i, [wname(w)], null, touch.length
          ? 'Merged into one session <b>' + wname(w) + '</b> with ' + w.n + ' events. ' + (touch.length > 1 ? 'This event bridged two sessions that were separate before it arrived.' : 'Session windows are only known after merging.')
          : 'Event at <b>' + t + ' s</b> is more than ' + gap + ' s from every other session, so it starts a new session <b>' + wname(w) + '</b>.');
        return;
      }
      var ws = assign(t), names = [];
      ws.forEach(function (p) {
        var key = p[0] + ',' + p[1];
        if (!wins[key]) wins[key] = { s: p[0], e: p[1], n: 0 };
        wins[key].n++; names.push(wname(wins[key]));
      });
      snap(i, names, null, 'Event at <b>' + t + ' s</b> lands in ' + (names.length === 1 ? 'window <b>' + names[0] + '</b>' : '<b>' + names.length + '</b> windows: ' + names.join(', ')) +
        (mode === 'tumbling' ? ': start = ⌊' + t + ' / ' + size + '⌋ × ' + size + ' = ' + ws[0][0] + '.' : '. With size ' + size + ' and advance ' + adv + ', every event is in about ' + size + ' / ' + adv + ' windows.'));
    });
    return F;
  }

  function draw(f) {
    var L = lanes(), LY = 56, LH = 26, H = LY + L * LH + 14;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    for (var t = 0; t <= TMAX; t += 10) {
      svg.appendChild(k.s('line', { class: 'p47-grid', x1: sx(t), x2: sx(t), y1: 22, y2: H - 6 }));
      svg.appendChild(p47lab(k, sx(t), 10, String(t), 'mid'));
    }
    svg.appendChild(k.s('line', { class: 'p47-ln', x1: X0, x2: X1, y1: 34, y2: 34 }));
    times.forEach(function (tt, i) {
      var c = k.s('g', { class: p47cls('p47-c', i === f.i ? 'active ring' : i < f.i ? 'done' : 'dim') }, k.s('circle', { cx: sx(tt), cy: 34, r: i === f.i ? 6 : 4.5 }));
      svg.appendChild(c);
    });
    if (f.i >= 0) svg.appendChild(k.s('line', { class: 'p47-wm d', x1: sx(times[f.i]), x2: sx(times[f.i]), y1: 42, y2: H - 8 }));
    if (mode === 'global') {
      svg.appendChild(p47cell(k, X0, LY, X1 - X0, LH - 6, f.g + ' event' + (f.g === 1 ? '' : 's') + ' held', f.i >= 0 ? 'active' : ''));
    } else {
      f.list.forEach(function (w) {
        var x = sx(w.s), x2 = sx(w.e), y = LY + laneOf(w) * LH;
        var hit = f.hit.indexOf(wname(w)) >= 0;
        svg.appendChild(p47cell(k, x + 1, y, Math.max(6, x2 - x - 2), LH - 6, x2 - x > 18 ? String(w.n) : '', hit ? (f.extra ? 'compare' : 'active') : 'frontier'));
      });
      if (f.extra) {
        var x = sx(f.extra.s), x2 = sx(f.extra.e);
        svg.appendChild(p47cell(k, x + 1, LY + LH, Math.max(6, x2 - x - 2), LH - 6, '', 'active ghost'));
      }
    }
    var cur = f.i >= 0 ? times[f.i] : null;
    var open = mode === 'global' ? 1 : f.list.length;
    vars.set(mode === 'global'
      ? { event: cur == null ? '–' : cur + ' s', 'in window': f.g, 'results emitted': f.fired.length }
      : { event: cur == null ? '–' : cur + ' s', 'windows hit': f.extra ? '…' : f.hit.length, 'windows with state': open });
    out.innerHTML = mode === 'global' ? 'Global window, count trigger ' + every + ': emitted ' + (f.fired.length ? f.fired.map(function (n) { return '<b>' + n + '</b>'; }).join(', ') : 'nothing yet')
      : 'Counts per window: ' + (f.list.length ? f.list.slice().sort(function (a, b) { return a.s - b.s || a.e - b.e; }).map(function (w) { return wname(w) + '=<b>' + w.n + '</b>'; }).join('  ') : 'none yet');
  }

  var inp = k.input({ label: 'Event times in arrival order (0 to 59)', name: 'Event times', value: times.join(' '), width: 220,
    help: 'Up to 12 event times in seconds, in the order they arrive. Tumbling and hopping windows depend only on each time, so the order changes nothing there; session windows can change, because a late event can join two sessions.', on: function (v, el) {
    var a = k.ints(v, { min: 0, max: 59, maxLen: 12 });
    inp.bad(!a); if (!a) return;
    times = a; refresh();
  } });
  var seg = k.seg([['tumbling', 'Tumbling'], ['hopping', 'Hopping'], ['session', 'Session'], ['global', 'Global']], mode, function (v) { mode = v; refresh(); },
    { name: 'Window kind', help: '<b>Tumbling</b>: back-to-back windows, so each event is in exactly one. <b>Hopping</b>: a new window every 5 s, so windows overlap and an event lands in size / 5 of them. <b>Session</b>: a window per burst of activity, closed by a quiet gap. <b>Global</b>: one endless window that emits only when a trigger fires, here every 4 events.' });
  var sSize = k.slider({ label: 'Size', min: 5, max: 30, step: 5, value: size, width: 130, fmt: function (v) { return v + ' s'; }, on: function (v) { size = v; refresh(); },
    name: 'Size', help: 'Tumbling and hopping only: the length of each window. In hopping mode a window starts every 5 s, so size 20 puts each event in 4 windows and size 5 in 1: then hopping is the same as tumbling.' });
  var sGap = k.slider({ label: 'Gap', min: 1, max: 12, value: gap, width: 130, fmt: function (v) { return v + ' s'; }, on: function (v) { gap = v; refresh(); },
    help: 'Session only: how long a session waits for the next event before it closes. Raise it and sessions merge into fewer, longer ones; lower it and one burst splits into several.' });
  body.appendChild(k.tools(inp));
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sSize, sGap));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  var player = k.player({ frames: [], draw: draw, interval: 1200 });
  function refresh() {
    sSize.style.display = mode === 'tumbling' || mode === 'hopping' ? '' : 'none';
    sGap.style.display = mode === 'session' ? '' : 'none';
    player.set(build());
  }
  refresh();
});

/* ------------------------------------------------------------------
   2. Event time vs arrival order, watermark, late events
   ------------------------------------------------------------------ */
DSA.viz('p47-watermark', function (body, k) {
  var NARROW = p47narrow(), W = NARROW ? 340 : 440, H = 236, XL = 34, XR = W - 10, YT = 22, YB = 200, TMAX = 40, SIZE = 10;
  var ev = [1, 4, 3, 8, 12, 6, 15, 11, 19, 23, 9, 26, 21, 29, 33, 38];
  var delay = 3, lateness = 0;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'event time against arrival order with a watermark line' });
  var vars = k.vars();
  var out = k.h('div', { class: 'p47-out' });
  function xi(i) { return XL + 12 + i * (XR - XL - 56) / Math.max(1, ev.length - 1); }
  function yt(t) { return YB - (YB - YT) * k.clamp(t, 0, TMAX) / TMAX; }

  function build() {
    var F = [], wm = -Infinity, max = -Infinity, st = ev.map(function () { return null; });
    var win = {}, log = [], side = [];
    for (var s = 0; s < TMAX; s += SIZE) win[s] = { n: 0, fired: false, result: null };
    function snap(i, note) { F.push({ i: i, wm: wm, wmHist: F.length ? F[F.length - 1].wmHist.concat(i >= 0 ? [wm] : []) : [], st: st.slice(), win: k.clone(win), log: log.slice(), side: side.slice(), note: note }); }
    snap(-1, 'Each dot will be one event: left to right is the order events reach the processor, height is the time the event happened. Press Play.');
    ev.forEach(function (t, i) {
      var s0 = Math.floor(t / SIZE) * SIZE, e0 = s0 + SIZE, w = win[s0], note;
      var before = wm;
      if (e0 + lateness <= wm) {
        st[i] = 'bad'; side.push(t);
        note = 'Event at <b>' + t + ' s</b> arrives, but the watermark is already ' + wm + ', past the end of its window [' + s0 + ',' + e0 + ')' + (lateness ? ' plus the allowed lateness ' + lateness : '') + '. The window\'s state is gone: the event is sent to the <b>side output</b> for separate handling.';
      } else if (e0 <= wm) {
        st[i] = 'compare'; w.n++; w.result = w.n;
        log.push('[' + s0 + ',' + e0 + ') late firing: <b>' + w.n + '</b>');
        note = 'Event at <b>' + t + ' s</b> is late (watermark ' + wm + ' has passed ' + e0 + ') but within the allowed lateness of ' + lateness + ' s. It is added and the window <b>fires again</b> with ' + w.n + '.';
      } else {
        st[i] = 'done'; w.n++;
        note = 'Event at <b>' + t + ' s</b> goes into window [' + s0 + ',' + e0 + '), now ' + w.n + ' event' + (w.n > 1 ? 's' : '') + '.' + (t < max ? ' It is out of order (' + max + ' s was already seen), but the watermark has not passed it, so it is on time.' : '');
      }
      max = Math.max(max, t);
      wm = Math.max(wm, max - delay);
      var fired = [];
      Object.keys(win).forEach(function (key) {
        var x = win[key], e1 = +key + SIZE;
        if (!x.fired && e1 <= wm) { x.fired = true; x.result = x.n; fired.push('[' + key + ',' + e1 + ')'); log.push('[' + key + ',' + e1 + ') fired: <b>' + x.n + '</b>'); }
      });
      note += ' Watermark = max seen ' + max + ' − delay ' + delay + ' = <b>' + (max - delay) + '</b>' + (wm > before ? '' : ' (unchanged)') + '.';
      if (fired.length) note += ' It reaches ' + fired.map(function (n) { return n.split(',')[1].replace(')', ''); }).join(' and ') + ', so ' + fired.join(' and ') + ' <b>fire' + (fired.length > 1 ? '' : 's') + '</b>.';
      snap(i, note);
    });
    return F;
  }

  function draw(f) {
    svg.textContent = '';
    for (var s = 0; s < TMAX; s += SIZE) {
      var w = f.win[s];
      svg.appendChild(k.s('rect', { class: 'p47-band' + (w.fired ? ' on' : ''), x: XL, y: yt(s + SIZE), width: XR - XL, height: yt(s) - yt(s + SIZE) - 2 }));
      svg.appendChild(p47lab(k, XL - 6, yt(s), String(s), 'end'));
      if (w.fired) svg.appendChild(p47lab(k, XR - 4, yt(s + SIZE / 2), '= ' + w.result, 'end ink'));
    }
    svg.appendChild(p47lab(k, XL - 6, yt(TMAX), String(TMAX), 'end'));
    svg.appendChild(p47lab(k, XL, 10, 'event time ↑', ''));
    svg.appendChild(p47lab(k, XR, H - 14, 'arrival order →', 'end'));
    svg.appendChild(k.s('line', { class: 'p47-ln', x1: XL, x2: XL, y1: YT, y2: YB }));
    svg.appendChild(k.s('line', { class: 'p47-ln', x1: XL, x2: XR, y1: YB, y2: YB }));
    // watermark staircase
    var d = '';
    f.wmHist.forEach(function (v, j) {
      if (v === -Infinity) return;
      var y = yt(Math.max(0, v)), xa = xi(j), xb = j + 1 < ev.length ? xi(j + 1) : XR - 36;
      d += (d ? ' L' : 'M') + xa + ',' + y + ' L' + xb + ',' + y;
    });
    if (d) svg.appendChild(k.s('path', { class: 'p47-wm', d: d }));
    ev.forEach(function (t, i) {
      if (i > f.i) return;
      svg.appendChild(k.s('g', { class: p47cls('p47-c', f.st[i] + (i === f.i ? ' ring' : '')) }, k.s('circle', { cx: xi(i), cy: yt(t + 0.5), r: i === f.i ? 6 : 5 })));
    });
    if (f.i >= 0 && f.wm > -Infinity) {
      var lx = xi(f.i), right = lx > W * 0.6;
      var ly = yt(Math.max(0, f.wm)); ly = f.wm > 34 ? ly + 12 : ly - 10;
      svg.appendChild(p47lab(k, right ? lx - 8 : lx + 8, ly - 3, 'watermark ' + f.wm, (right ? 'end ' : '') + 'acc'));
    }
    vars.set({ 'event time': f.i >= 0 ? ev[f.i] + ' s' : '–', watermark: f.wm === -Infinity ? '–∞' : f.wm, late: f.st.filter(function (x) { return x === 'bad' || x === 'compare'; }).length, 'side output': f.side.length ? f.side.join(', ') : 'none' });
    out.innerHTML = f.log.length ? f.log.join(' · ') : 'No window has fired yet. A window [s,e) fires when the watermark reaches e.';
  }

  var inp = k.input({ label: 'Event times in arrival order (0 to 39)', name: 'Event times', value: ev.join(' '), width: 240,
    help: '2 to 16 event times in seconds, in arrival order; windows are 10 s long. Put a small time after large ones, such as <code>1 25 30 2</code>: the 2 arrives after the watermark passed 10, so it is too late.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 39, minLen: 2, maxLen: 16 });
    inp.bad(!a); if (!a) return; ev = a; refresh();
  } });
  var sD = k.slider({ label: 'Watermark delay', min: 0, max: 16, value: delay, width: 140, fmt: function (v) { return v + ' s'; }, on: function (v) { delay = v; refresh(); },
    help: 'The watermark trails the largest event time seen by this much. Raise it and fewer events are late, but every window fires later, because it waits for the watermark to reach its end. That is the trade-off between completeness and latency.' });
  var sL = k.slider({ label: 'Allowed lateness', min: 0, max: 10, step: 5, value: lateness, width: 140, fmt: function (v) { return v + ' s'; }, on: function (v) { lateness = v; refresh(); },
    help: 'How long a window keeps its state after it fires. A late event inside this time is still counted and the window fires again with a corrected result (orange); only events later than that go to the side output (red).' });
  body.appendChild(k.tools(inp));
  body.appendChild(k.tools(sD, sL));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['done', 'on time'], ['compare', 'late, still counted'], ['bad', 'too late']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  var player = k.player({ frames: [], draw: draw, interval: 1100 });
  function refresh() { player.set(build()); }
  refresh();
});

/* ------------------------------------------------------------------
   3. Two partitions, one operator: the minimum watermark and idleness
   ------------------------------------------------------------------ */
DSA.viz('p47-idle', function (body, k) {
  var NARROW = p47narrow(), W = NARROW ? 340 : 440, H = 176, XL = 34, XR = W - 12, TMAX = 40, DELAY = 2;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'two partitions with their own watermarks' });
  var vars = k.vars();
  var note = k.h('div', { class: 'p47-out' });
  var idleTimeout = 0, S, rnd;
  function sx(t) { return XL + (XR - XL) * k.clamp(t, 0, TMAX) / TMAX; }
  function reset() {
    rnd = k.rng(47);
    S = { clock: 0, wm: -Infinity, p: [{ max: -Infinity, last: -Infinity, ev: [] }, { max: -Infinity, last: -Infinity, ev: [] }] };
    add(0); add(1); add(0);
    say('Both partitions have sent events. Now press <b>Event on P0</b> several times and watch the operator watermark.');
  }
  function idle(p) { return idleTimeout > 0 && S.clock - S.p[p].last >= idleTimeout; }
  function pwm(p) { return S.p[p].max - DELAY; }
  function recompute() {
    var m = Infinity;
    [0, 1].forEach(function (p) { if (!idle(p) && S.p[p].max > -Infinity) m = Math.min(m, pwm(p)); else if (!idle(p)) m = -Infinity; });
    if (m !== Infinity) S.wm = Math.max(S.wm, m);
  }
  function add(p) {
    S.clock += 1;
    var t = Math.max(0, S.clock - Math.floor(rnd() * 3));
    S.p[p].ev.push(t); S.p[p].max = Math.max(S.p[p].max, t); S.p[p].last = S.clock;
    recompute();
  }
  var msg = '';
  function say(h) { msg = h; }
  function act(p) {
    if (S.clock >= TMAX - 1) { say('The clock reached the end of this timeline. Press Reset.'); draw(); return; }
    var before = S.wm;
    if (p == null) { S.clock = Math.min(TMAX - 1, S.clock + 3); recompute(); }
    else add(p);
    var stuck = !idle(1) && pwm(1) < pwm(0);
    say(p == null ? 'Three seconds pass with no events. ' + (idle(1) ? 'P1 has been silent for ' + (S.clock - S.p[1].last) + ' s, longer than the idle timeout, so it is marked idle and ignored.' : 'Nothing changes: a watermark only moves when events arrive or a partition is declared idle.')
      : 'P' + p + ' sends an event with time ' + S.p[p].ev[S.p[p].ev.length - 1] + '. Its own watermark is ' + S.p[p].max + ' − ' + DELAY + ' = ' + pwm(p) + '. ' +
        (S.wm > before ? 'The operator watermark moves to <b>' + S.wm + '</b>.' : stuck ? 'The operator watermark stays at <b>' + (S.wm === -Infinity ? '−∞' : S.wm) + '</b>: it is the minimum, and silent P1 holds it back.' : 'The operator watermark stays at ' + S.wm + '.'));
    draw();
  }
  function draw() {
    svg.textContent = '';
    for (var t = 0; t <= TMAX; t += 10) {
      svg.appendChild(k.s('line', { class: 'p47-grid', x1: sx(t), x2: sx(t), y1: 20, y2: 132 }));
      svg.appendChild(p47lab(k, sx(t), 10, String(t), 'mid'));
    }
    [0, 1].forEach(function (p) {
      var y = 46 + p * 48;
      svg.appendChild(p47lab(k, 4, y, 'P' + p, 'ink'));
      svg.appendChild(k.s('line', { class: 'p47-ln', x1: XL, x2: XR, y1: y, y2: y }));
      S.p[p].ev.forEach(function (t) { svg.appendChild(k.s('g', { class: p47cls('p47-c', idle(p) ? 'dim' : 'done') }, k.s('circle', { cx: sx(t), cy: y, r: 4.5 }))); });
      if (S.p[p].max > -Infinity) {
        var x = sx(Math.max(0, pwm(p)));
        svg.appendChild(k.s('path', { class: 'p47-c', d: 'M' + x + ',' + (y - 9) + ' l-5,-8 h10 z', style: 'fill:var(--text-soft)' }));
        var lx = x + 8 > XR - 70;
        svg.appendChild(p47lab(k, lx ? x - 8 : x + 8, y - 16, (idle(p) ? 'idle' : 'wm ' + pwm(p)), lx ? 'end' : ''));
      }
    });
    if (S.wm > -Infinity) {
      var wx = sx(Math.max(0, S.wm));
      svg.appendChild(k.s('line', { class: 'p47-wm', x1: wx, x2: wx, y1: 24, y2: 132 }));
    }
    for (var s = 0; s < TMAX; s += 10) {
      var on = S.wm >= s + 10;
      svg.appendChild(p47cell(k, sx(s) + 2, 146, sx(s + 10) - sx(s) - 4, 22, on ? 'fired' : '[' + s + ',' + (s + 10) + ')', on ? 'done' : ''));
    }
    vars.set({ clock: S.clock + ' s', 'P0 wm': pwm(0), 'P1 wm': S.p[1].max > -Infinity ? pwm(1) : '−∞', 'P1': idle(1) ? 'idle' : 'active', 'operator wm': S.wm === -Infinity ? '−∞' : S.wm });
    note.innerHTML = msg;
  }
  var seg = k.seg([[0, 'No idle timeout'], [5, 'Idle after 5 s']], 0, function (v) { idleTimeout = v; recompute(); say(v ? 'Idle timeout on: a partition with no events for 5 s of processing time stops counting toward the minimum.' : 'Idle timeout off: every partition counts, however long it is silent.'); draw(); },
    { name: 'Idle timeout', help: 'The operator watermark is the minimum of the partition watermarks. <b>No idle timeout</b>: a silent P1 holds that minimum back forever, so no window fires. <b>Idle after 5 s</b>: P1 is ignored once it has been silent for 5 s, and the watermark follows P0.' });
  var acts = k.tools(
    k.button('Event on P0', function () { act(0); }, 'primary'),
    k.button('Event on P1', function () { act(1); }),
    k.button('Wait 3 s', function () { act(null); }),
    k.button('Reset', function () { reset(); draw(); }));
  k.explain('Event and Wait buttons', '<b>Event on P0</b> or <b>P1</b> sends one event to that partition and moves the clock 1 s; its watermark is its largest event time minus 2. <b>Wait 3 s</b> moves the clock with no events, which is how a partition becomes idle.', acts);
  body.appendChild(acts);
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  reset(); draw();
});

/* ------------------------------------------------------------------
   4. Delivery guarantees: consume, produce, commit, and a crash
   ------------------------------------------------------------------ */
DSA.viz('p47-eos', function (body, k) {
  var N = 5, mode = 'least', crash = 'between', crashAt = 2, ackLost = false, idem = true;   // the crash always hits record 2
  var CODE = {
    most: 'while (true) {\n  rec = poll();      // offset n\n  commit(n + 1);     // step 1\n  send(out(rec));    // step 2\n}',
    least: 'while (true) {\n  rec = poll();      // offset n\n  send(out(rec));    // step 1\n  commit(n + 1);     // step 2\n}',
    exact: 'while (true) {\n  rec = poll();      // offset n\n  beginTransaction();\n  send(out(rec));    // step 1\n  sendOffsetsToTransaction(n+1);\n  commitTransaction(); // step 2\n}'
  };
  var inTape = k.tape({ name: 'input topic (offsets)', n: N });
  var outTape = k.tape({ name: 'output topic, as stored by the broker', ptrs: false, n: 9, index: false });
  var seeTape = k.tape({ name: 'what a downstream consumer reads', ptrs: false, n: 9, index: false });
  var vars = k.vars();
  var codeWrap = k.h('div');
  var code;

  function build() {
    var F = [], out = [], committed = 0, pid = 1, seq = 0, txn = 0, txState = {}, crashed = false, lastSeq = {}, lostAck = false;
    var LINE = mode === 'exact' ? { poll: 2, s1: 4, s2: 6, begin: 3 } : { poll: 2, s1: 3, s2: 4 };
    function visible() {
      return out.filter(function (m) {
        if (m.txn && txState[m.txn] === 'aborted') return false;
        if (mode === 'exact' && m.txn && txState[m.txn] !== 'committed') return false;
        return true;
      });
    }
    function snap(read, line, note, boom) {
      F.push({ read: read, committed: committed, out: out.map(function (m) { return { v: m.v, txn: m.txn, st: m.txn ? txState[m.txn] : 'plain', id: m.id }; }), seen: visible().map(function (m) { return m.v; }), line: line, note: note, boom: !!boom, pid: pid });
    }
    /* a transactional producer is always idempotent: Kafka throws a ConfigException for transactional.id without enable.idempotence */
    var idemNow = idem || mode === 'exact';
    function append(v, myTxn, s) {
      if (idemNow && lastSeq[pid] != null && lastSeq[pid] >= s) return false;
      lastSeq[pid] = s;
      out.push({ v: v, txn: myTxn, id: 'm' + out.length }); return true;
    }
    function restart(myTxn) {
      crashed = true;
      var ab = mode === 'exact' && myTxn && txState[myTxn] !== 'committed';
      if (ab) txState[myTxn] = 'aborted';
      snap(-1, null, '<b>Crash.</b> The process dies. ' + (ab ? 'Its open transaction is aborted when the new instance starts (Kafka fences the old one through the same transactional.id), so its writes never become visible. ' : '') + 'A new instance starts reading from the committed offset <b>' + committed + '</b>.', true);
      pid++;
      return committed;
    }
    snap(-1, null, 'Five records wait in the input topic. Each one should produce exactly one output record with the same number. Press Play.');
    var off = 0;
    while (off < N) {
      var hit = !crashed && off === crashAt && crash !== 'none';
      var myTxn = mode === 'exact' ? ++txn : 0;
      if (myTxn) txState[myTxn] = 'open';
      snap(off, LINE.poll, 'poll() returns record <b>' + off + '</b>' + (myTxn ? ' and a transaction begins.' : '.'));
      if (hit && crash === 'before') { off = restart(myTxn); continue; }
      var s = seq++, stop = false;
      for (var step = 0; step < 2 && !stop; step++) {
        var commitNow = (mode === 'most') === (step === 0);
        if (commitNow) {
          committed = off + 1;
          if (myTxn) txState[myTxn] = 'committed';
          snap(off, step ? LINE.s2 : LINE.s1, mode === 'exact' ? 'The transaction commits the output record <b>and</b> the new offset ' + committed + ' together: both or neither.' : 'The consumer commits offset <b>' + committed + '</b>: "everything before ' + committed + ' is done".');
        } else {
          var ok = append(off, myTxn, s);
          snap(off, step ? LINE.s2 : LINE.s1, 'send(): the broker stores output <b>' + off + '</b>' + (myTxn ? ' inside the open transaction (not yet visible to read_committed readers).' : '.'));
          if (ackLost && off === crashAt && !lostAck) {
            lostAck = true;
            var dup = append(off, myTxn, s);
            snap(off, step ? LINE.s2 : LINE.s1, 'The broker\'s acknowledgement is lost, so the producer retries the same batch. ' + (dup ? 'Without idempotence the broker stores it <b>again</b>: a duplicate.' : (!idem ? 'You chose a producer that is not idempotent, but a transactional producer always is: Kafka refuses a <code>transactional.id</code> without <code>enable.idempotence</code>. ' : '') + 'The idempotent producer sends the same producer id ' + pid + ' and sequence number ' + s + ', so the broker recognises the batch and does not store it twice.'));
          }
        }
        if (step === 0 && hit && crash === 'between') stop = true;
      }
      if (hit) { off = restart(myTxn); seq = 0; continue; }
      off++;
    }
    snap(-1, null, 'Done. ' + summary(visible().map(function (m) { return m.v; })));
    return F;
  }
  function summary(seen) {
    var c = {}, lost = [], dup = [];
    seen.forEach(function (v) { c[v] = (c[v] || 0) + 1; });
    for (var i = 0; i < N; i++) { if (!c[i]) lost.push(i); else if (c[i] > 1) dup.push(i); }
    return (lost.length ? 'Lost: <b>' + lost.join(', ') + '</b>. ' : 'Nothing lost. ') + (dup.length ? 'Duplicated: <b>' + dup.join(', ') + '</b>.' : 'No duplicates.');
  }
  function draw(f, fi, all) {
    var cls = [];
    for (var i = 0; i < N; i++) cls.push(i < f.committed ? 'done' : i === f.read ? 'active' : null);
    inTape.set({ items: [0, 1, 2, 3, 4], cls: cls, ptrs: { read: f.read >= 0 ? f.read : -1, committed: { at: f.committed < N ? f.committed : -1, color: 'var(--v-done)' } } });
    var count = {};
    outTape.set({ items: f.out.map(function (m) { return { id: m.id, v: m.v }; }), cls: f.out.map(function (m) { return m.st === 'aborted' ? 'dim' : m.st === 'open' ? 'frontier' : 'done'; }) });
    seeTape.set({ items: f.seen.map(function (v, i) { return { id: 's' + i, v: v }; }), cls: f.seen.map(function (v) { count[v] = (count[v] || 0) + 1; return count[v] > 1 ? 'bad' : 'done'; }) });
    code.line(f.line);
    var c2 = {}, lost = 0, dup = 0;
    f.seen.forEach(function (v) { c2[v] = (c2[v] || 0) + 1; });
    for (var j = 0; j < N; j++) { if (!c2[j]) lost++; else dup += c2[j] - 1; }
    vars.set({ 'committed offset': f.committed, 'producer id': f.pid, 'read so far': f.seen.length, duplicates: dup, missing: fi === all.length - 1 ? lost : '…' });
  }
  var frames = [];
  var segMode = k.seg([['most', 'At most once'], ['least', 'At least once'], ['exact', 'Exactly once']], mode, function (v) { mode = v; refresh(); },
    { name: 'Guarantee', help: 'The order of the two steps in the loop (see the code). <b>At most once</b> commits the offset first, so a crash after it loses the record. <b>At least once</b> sends first, so a crash before the commit sends it again. <b>Exactly once</b> puts the send and the offset in one transaction: both happen or neither.' });
  var segCrash = k.seg([['none', 'No crash'], ['before', 'Crash before step 1'], ['between', 'Crash between'], ['after', 'Crash after step 2']], crash, function (v) { crash = v; refresh(); },
    { name: 'Crash', help: 'Where the process dies while handling record 2. The new instance restarts from the committed offset, so only a crash <b>between</b> the steps shows the difference between the guarantees: before step 1 and after step 2 nothing is half done.' });
  var segAck = k.seg([['ok', 'Acks arrive'], ['idem', 'Ack lost, idempotent'], ['plain', 'Ack lost, not idempotent']], 'ok', function (v) { ackLost = v !== 'ok'; idem = v !== 'plain'; refresh(); },
    { name: 'Network', help: 'What happens to the broker\'s reply for record 2\'s send. <b>Ack lost</b>: the producer retries the same batch. An <b>idempotent</b> producer tags it with its producer id and sequence number, so the broker stores it once; <b>not idempotent</b>, it is stored twice, even with no crash. Under <b>Exactly once</b> the producer is always idempotent, because Kafka transactions require it, so both Ack lost choices store the batch once.' });
  body.appendChild(k.tools(segMode));
  body.appendChild(k.tools(segCrash));
  body.appendChild(k.tools(segAck));
  var stage = k.stage(inTape.el, outTape.el, seeTape.el);
  body.appendChild(k.split(stage, codeWrap));
  body.appendChild(k.legend([['done', 'committed / visible'], ['frontier', 'in an open transaction'], ['dim', 'aborted'], ['bad', 'duplicate']]));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], draw: draw, interval: 1300 });
  function refresh() {
    codeWrap.textContent = '';
    code = k.code(CODE[mode]); codeWrap.appendChild(code.el);
    frames = build(); player.set(frames);
  }
  refresh();
});

/* ------------------------------------------------------------------
   5. Flink aligned checkpoint barriers
   ------------------------------------------------------------------ */
DSA.viz('p47-barrier', function (body, k) {
  var NARROW = p47narrow(), W = NARROW ? 340 : 440, H = 194, OPW = NARROW ? 96 : 106, opX = W - OPW - 6, CW = 26, CAP = 4;
  var P = [['a', 'b', 'a', 'c', 'a', 'b'], ['b', 'c', 'b', 'a', 'c', 'b']], CUT = 3;
  var align = true, doCrash = true;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'two source partitions, channels with a barrier, a counting operator' });
  var vars = k.vars();
  function cnt(o) { return ['a', 'b', 'c'].map(function (x) { return x + '=' + (o[x] || 0); }).join(' '); }

  function build() {
    var rnd = k.rng(9), F = [];
    var next = [0, 0], sent = [false, false], blocked = [false, false], ch = [[], []], counts = {}, snap = null, crashed = false, sinceSnap = 0, overtook = 0;
    var expected = {};
    P.forEach(function (p) { p.forEach(function (x) { expected[x] = (expected[x] || 0) + 1; }); });
    function push(hot, note, boom) {
      F.push({ next: next.slice(), ch: ch.map(function (c) { return c.slice(); }), blocked: blocked.slice(), counts: k.clone(counts), snap: snap ? k.clone(snap) : null, hot: hot, note: note, boom: !!boom, expected: expected });
    }
    push(null, 'Two Kafka partitions feed one operator that counts records by key. The checkpoint coordinator has told both sources to put barrier 1 into their stream after offset ' + CUT + '. Press Play.');
    for (var guard = 0; guard < 160; guard++) {
      var acts = [];
      for (var p = 0; p < 2; p++) if (ch[p].length < CAP && (next[p] < P[p].length || (!sent[p] && next[p] === CUT))) acts.push(['emit', p, p === 0 ? 3 : 1]);
      for (var c = 0; c < 2; c++) if (ch[c].length && !(align && blocked[c])) acts.push(['take', c, 3]);
      if (!acts.length) break;
      var tot = acts.reduce(function (s, a) { return s + a[2]; }, 0), r = rnd() * tot, a = acts[0];
      for (var i = 0; i < acts.length; i++) { r -= acts[i][2]; if (r < 0) { a = acts[i]; break; } }
      if (a[0] === 'emit') {
        var q = a[1];
        if (!sent[q] && next[q] === CUT) { ch[q].push('B'); sent[q] = true; push('src' + q, 'Source P' + q + ' has emitted offsets 0 to ' + (CUT - 1) + ' and now injects <b>barrier 1</b>. It records its position (' + CUT + ') for the checkpoint and keeps going.'); }
        else { ch[q].push(P[q][next[q]]); next[q]++; push('src' + q, 'P' + q + ' emits offset ' + (next[q] - 1) + ' (key <b>' + P[q][next[q] - 1] + '</b>) into its channel.'); }
        continue;
      }
      var cc = a[1], v = ch[cc].shift();
      if (v === 'B') {
        blocked[cc] = true;
        if (blocked[0] && blocked[1]) {
          snap = { off: [CUT, CUT], counts: k.clone(counts) };
          blocked = [false, false];
          push('op', 'Barrier 1 has now arrived on <b>both</b> inputs. The operator snapshots its state (' + cnt(counts) + ') and sends the barrier on. ' + (overtook ? 'But this state already includes <b>' + overtook + '</b> record' + (overtook > 1 ? 's' : '') + ' from after the barrier, which the sources will send again after a restore.' : 'With the source positions this is checkpoint 1: every record before the barriers is in it, none after.'));
        } else {
          push('op', 'Barrier 1 arrives on channel ' + cc + ' first. ' + (align ? 'The operator stops reading channel ' + cc + ' (alignment): records behind this barrier belong <b>after</b> the checkpoint and must not touch the state yet.' : 'Without alignment the operator keeps reading channel ' + cc + '. Records behind this barrier will change the state before the snapshot is taken.'));
        }
      } else {
        counts[v] = (counts[v] || 0) + 1;
        var after = !align && blocked[cc];
        if (after && !snap) overtook++;
        push('ch' + cc, 'The operator takes key <b>' + v + '</b> from channel ' + cc + ': ' + cnt(counts) + '.' + (after ? ' This record came <b>after</b> the barrier but is counted before the snapshot.' : ''));
        if (snap) sinceSnap++;
      }
      if (doCrash && !crashed && snap && sinceSnap === 3) {
        crashed = true;
        push(null, '<b>Crash.</b> The machine dies: the in-memory counts and every record in flight are lost.', true);
        counts = k.clone(snap.counts); next = snap.off.slice(); ch = [[], []]; blocked = [false, false]; sent = [true, true];
        push('op', 'Restore checkpoint 1: counts back to ' + cnt(counts) + ', both sources rewound to offset ' + CUT + '. Records after the barrier are read again.');
      }
    }
    var ok = cnt(counts) === cnt(expected);
    push(null, 'Finished. Final counts ' + cnt(counts) + '; the true counts are ' + cnt(expected) + '. ' + (ok ? (crashed ? 'The restore was exact: each record changed the state exactly once.' : 'Correct.') : '<b>Wrong:</b> records that overtook the barrier were in the snapshot and were replayed, so they were counted twice.'));
    return F;
  }

  function draw(f) {
    svg.textContent = '';
    [0, 1].forEach(function (p) {
      var y = 18 + p * 70;
      svg.appendChild(k.s('rect', { class: 'p47-box' + (f.hot === 'src' + p ? ' hot' : ''), x: 6, y: y, width: 56, height: 44, rx: 7 }));
      svg.appendChild(p47lab(k, 34, y + 14, 'P' + p, 'mid ink'));
      svg.appendChild(p47lab(k, 34, y + 31, 'next ' + f.next[p], 'mid'));
      svg.appendChild(k.s('line', { class: 'p47-ln', x1: 64, x2: opX - 4, y1: y + 22, y2: y + 22 }));
      f.ch[p].forEach(function (v, j) {
        var x = opX - 6 - (j + 1) * (CW + 4) + 2;
        svg.appendChild(p47cell(k, x, y + 9, CW, 26, v === 'B' ? '▮' : v, v === 'B' ? 'path' : (f.hot === 'ch' + p && j === 0 ? 'active' : f.blocked[p] ? 'dim' : 'frontier')));
      });
      if (f.blocked[p]) svg.appendChild(p47lab(k, (64 + opX) / 2, y + 54, align ? 'blocked: aligning' : 'barrier seen', 'mid acc'));
    });
    svg.appendChild(k.s('rect', { class: 'p47-box' + (f.boom ? ' bad' : f.hot === 'op' ? ' hot' : ''), x: opX, y: 18, width: OPW, height: 114, rx: 8 }));
    svg.appendChild(p47lab(k, opX + OPW / 2, 32, f.boom ? 'CRASHED' : 'count by key', 'mid ink'));
    ['a', 'b', 'c'].forEach(function (x, i) {
      svg.appendChild(p47lab(k, opX + OPW / 2, 58 + i * 22, f.boom ? x + ' = ?' : x + ' = ' + (f.counts[x] || 0), 'mid'));
    });
    svg.appendChild(p47lab(k, 6, 164, f.snap ? 'checkpoint 1: P0 at ' + f.snap.off[0] + ', P1 at ' + f.snap.off[1] : 'checkpoint 1: not complete yet', f.snap ? 'ink' : ''));
    svg.appendChild(p47lab(k, 6, 182, f.snap ? 'saved state: ' + cnt(f.snap.counts) : 'saved state: none', ''));
    var total = 0; ['a', 'b', 'c'].forEach(function (x) { total += f.counts[x] || 0; });
    vars.set({ 'records counted': f.boom ? '?' : total, 'true total': 12, 'channel 0': f.blocked[0] && align ? 'blocked' : 'reading', 'channel 1': f.blocked[1] && align ? 'blocked' : 'reading' });
  }
  var segA = k.seg([[true, 'Aligned barriers'], [false, 'No alignment']], align, function (v) { align = v; player.set(build()); },
    { name: 'Barriers', help: '<b>Aligned</b>: once the barrier arrives on one channel, the operator holds that channel back until the barrier arrives on the other, so the snapshot holds exactly the records before both barriers. <b>No alignment</b>: it keeps reading, so the snapshot already counts records from after the barrier, and the replay after a restore counts them again.' });
  var segC = k.seg([[true, 'Crash after the checkpoint'], [false, 'No crash']], doCrash, function (v) { doCrash = v; player.set(build()); },
    { name: 'Crash', help: '<b>Crash after the checkpoint</b> kills the operator, restores its saved counts and replays each channel from the saved offsets. Compare "records counted" with the true total of 12 at the end. <b>No crash</b> shows the run without a restore.' });
  body.appendChild(k.tools(segA, segC));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['frontier', 'record in flight'], ['path', 'barrier'], ['dim', 'held back by alignment']]));
  body.appendChild(vars.el);
  var player = k.player({ frames: build(), draw: draw, interval: 1100 });
});

/* ------------------------------------------------------------------
   6. Heavy hitters with k counters: Space-Saving and Misra-Gries
   ------------------------------------------------------------------ */
DSA.viz('p47-topk', function (body, k) {
  var NARROW = p47narrow(), W = NARROW ? 340 : 440, ROWS = 10, RH = 21, Y0 = 14, BX = 40, BR = W - 78;
  var H = Y0 + ROWS * RH + 6;
  var algo = 'ss', K = 5, skew = 1.2, rnd, exact, ss, mg, n;
  var PRODUCTS = 30;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'exact counts against sketch estimates' });
  var vars = k.vars();
  var out = k.h('div', { class: 'p47-out' });
  function reset() { rnd = k.rng(7); exact = {}; ss = {}; mg = {}; n = 0; }
  function addSS(x) {
    if (ss[x]) { ss[x].c++; return; }
    var keys = Object.keys(ss);
    if (keys.length < K) { ss[x] = { c: 1, e: 0 }; return; }
    var v = keys[0];
    keys.forEach(function (y) { if (ss[y].c < ss[v].c) v = y; });
    var m = ss[v].c; delete ss[v]; ss[x] = { c: m + 1, e: m };
  }
  function addMG(x) {
    if (mg[x] != null || Object.keys(mg).length < K) { mg[x] = (mg[x] || 0) + 1; return; }
    Object.keys(mg).forEach(function (y) { if (--mg[y] === 0) delete mg[y]; });
  }
  function add(x) { exact[x] = (exact[x] || 0) + 1; addSS(x); addMG(x); n++; }
  function zipf() {
    var tot = 0, i, w = [];
    for (i = 0; i < PRODUCTS; i++) { w.push(1 / Math.pow(i + 1, skew)); tot += w[i]; }
    var r = rnd() * tot;
    for (i = 0; i < PRODUCTS; i++) { r -= w[i]; if (r < 0) return 'p' + i; }
    return 'p' + (PRODUCTS - 1);
  }
  function feed(m) { for (var i = 0; i < m; i++) add(zipf()); draw(); }
  function rank(obj, f) { return Object.keys(obj).sort(function (a, b) { return f(b) - f(a) || (a < b ? -1 : 1); }); }
  function draw() {
    svg.textContent = '';
    var top = rank(exact, function (x) { return exact[x]; }).slice(0, ROWS);
    var est = function (x) { return algo === 'ss' ? (ss[x] ? ss[x].c : null) : (mg[x] != null ? mg[x] : null); };
    var max = 1;
    top.forEach(function (x) { max = Math.max(max, exact[x], est(x) || 0); });
    var sc = function (v) { return (BR - BX) * v / max; };
    top.forEach(function (x, r) {
      var y = Y0 + r * RH, e = est(x);
      svg.appendChild(p47lab(k, 4, y + 7, x, 'ink'));
      svg.appendChild(p47cell(k, BX, y, Math.max(2, sc(exact[x])), 7, '', ''));
      if (e != null) {
        if (algo === 'ss') {
          var lo = e - ss[x].e;
          if (lo > 0) svg.appendChild(p47cell(k, BX, y + 8, Math.max(2, sc(lo)), 7, '', 'active'));
          if (ss[x].e > 0) svg.appendChild(p47cell(k, BX + sc(lo), y + 8, Math.max(2, sc(ss[x].e)), 7, '', 'compare'));
        } else if (e > 0) svg.appendChild(p47cell(k, BX, y + 8, Math.max(2, sc(e)), 7, '', 'active'));
      }
      svg.appendChild(p47lab(k, W - 4, y + 7, exact[x] + ' / ' + (e == null ? '–' : e), 'end' + (e == null ? '' : ' ink')));
    });
    if (!top.length) svg.appendChild(p47lab(k, W / 2, H / 2, 'press a button to send events', 'mid'));
    var trueTop = rank(exact, function (x) { return exact[x]; }).slice(0, 3);
    var skTop = algo === 'ss' ? rank(ss, function (x) { return ss[x].c; }).slice(0, 3) : rank(mg, function (x) { return mg[x]; }).slice(0, 3);
    var found = trueTop.filter(function (x) { return skTop.indexOf(x) >= 0; }).length;
    var bound = algo === 'ss' ? Math.floor(n / K) : Math.floor(n / (K + 1));
    vars.set({ events: n, distinct: Object.keys(exact).length, counters: K, 'max error': (algo === 'ss' ? '+' : '−') + bound, 'true top 3 in sketch top 3': trueTop.length ? found + ' of ' + trueTop.length : '–' });
    var held = algo === 'ss' ? rank(ss, function (x) { return ss[x].c; }).map(function (x) { return x + ':' + ss[x].c + (ss[x].e ? '(±' + ss[x].e + ')' : ''); })
      : rank(mg, function (x) { return mg[x]; }).map(function (x) { return x + ':' + mg[x]; });
    out.innerHTML = 'The ' + K + ' counters hold: <b>' + (held.join('  ') || 'nothing') + '</b>' + (algo === 'ss' ? '. A number in brackets is that counter\'s possible overcount.' : '.');
  }
  var segA = k.seg([['ss', 'Space-Saving'], ['mg', 'Misra-Gries']], algo, function (v) { algo = v; draw(); },
    { name: 'Algorithm', help: 'Both keep k counters over the same stream. <b>Space-Saving</b> gives a new product the smallest counter plus 1, so it can only <b>over</b>count (the orange part is the possible excess). <b>Misra-Gries</b> lowers every counter by 1 when they are full, so it can only <b>under</b>count.' });
  var sK = k.slider({ label: 'Counters k', min: 2, max: 12, value: K, width: 130, on: function (v) { K = v; replay(); },
    help: 'How many products the sketch may remember. The error of any count is at most n/k, so 10 counters halve the "max error" of 5. Memory stays k counters however many events arrive.' });
  var sS = k.slider({ label: 'Skew', min: 0, max: 2, step: 0.2, value: skew, width: 130, fmt: function (v) { return (+v).toFixed(1); }, on: function (v) { skew = v; replay(); },
    help: 'How uneven the popularity of the 30 products is (a Zipf exponent). At 1.2 a few products dominate and the sketch finds them; at 0 all are equally likely, the counters keep replacing each other, and the "top 3" it reports is mostly noise.' });
  var last = 0;
  function replay() {
    reset();
    for (var i = 0; i < last; i++) add(zipf());
    draw();
  }
  body.appendChild(k.tools(segA, k.button('+1000', function () { last += 1000; feed(1000); }, 'primary', 'Sends 1,000 more random events. The exact counts (top bars) need one counter for each of the 30 products; the sketch keeps only k, yet after three presses at skew 1.2 it ranks the true top 3 correctly.'), k.button('Reset', function () { last = 0; reset(); draw(); })));
  body.appendChild(k.tools(sK, sS));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([[null, 'exact count (top bar)'], ['active', 'sketch: guaranteed part'], ['compare', 'possible overcount']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  reset(); last = 200; replay();
});

/* ------------------------------------------------------------------
   7. Backpressure: unbounded buffer vs credit-based flow control
   ------------------------------------------------------------------ */
DSA.viz('p47-flow', function (body, k) {
  var prod = 120, cons = 80, mode = 'credit', CREDITS = 20, OOM = 1500;   // consumer rate fixed at 80/s
  var buf, sent, done, accP, accC, dead, tAcc, rateP, rateC, winP, winC;
  var vars = k.vars({ flash: false });
  function meter(label) {
    var bar = k.h('div', { class: 'viz-meter' }, k.h('i')), val = k.h('span');
    return { row: [k.h('span', { text: label }), bar, val], bar: bar, val: val };
  }
  var mB = meter('buffer'), mP = meter('sent / s'), mC = meter('processed / s');
  var grid = k.h('div', { class: 'p47-meters' }, mB.row, mP.row, mC.row);
  var note = k.h('div', { class: 'p47-out' });
  function reset() { buf = 0; sent = 0; done = 0; accP = 0; accC = 0; dead = false; tAcc = 0; rateP = 0; rateC = 0; winP = 0; winC = 0; }
  var sP = k.slider({ label: 'Producer rate', min: 20, max: 200, step: 10, value: prod, width: 140, fmt: function (v) { return v + '/s'; }, on: function (v) { prod = v; },
    help: 'How fast events are offered; the consumer handles a fixed 80/s. Set 70/s and nothing waits. Above 80/s the unbounded buffer and the wait grow every second, while with credits "sent / s" stays at 80.' });
  var seg = k.seg([['none', 'Unbounded buffer'], ['credit', 'Credits (request n)']], mode, function (v) { mode = v; reset(); },
    { name: 'Flow control', help: '<b>Unbounded buffer</b>: the producer sends as fast as it likes and the extra piles up in memory until the process dies. <b>Credits</b>: the consumer grants 20 credits and the producer may only send while it holds one, so it slows to the consumer\'s pace and the buffer never passes 20.' });
  body.appendChild(k.tools(seg, k.button('Reset', reset)));
  body.appendChild(k.tools(sP));
  body.appendChild(k.stage(grid));
  body.appendChild(vars.el);
  body.appendChild(note);
  reset();
  k.loop(function (dt) {
    if (dead) return;
    var s = dt / 1000;
    accP += prod * s; accC += cons * s;
    var wantP = Math.floor(accP); accP -= wantP;
    if (mode === 'credit') { var credit = CREDITS - buf; if (wantP > credit) { wantP = Math.max(0, credit); accP = 0; } }
    buf += wantP; sent += wantP; winP += wantP;
    var wantC = Math.min(buf, Math.floor(accC)); accC -= Math.floor(accC);
    buf -= wantC; done += wantC; winC += wantC;
    tAcc += s;
    if (tAcc >= 0.5) { rateP = winP / tAcc; rateC = winC / tAcc; winP = 0; winC = 0; tAcc = 0; }
    if (mode === 'none' && buf > OOM) dead = true;
    var cap = mode === 'credit' ? CREDITS : OOM;
    mB.bar.style.setProperty('--pct', Math.min(100, 100 * buf / cap) + '%');
    mB.bar.style.setProperty('--mc', dead ? 'var(--v-bad)' : buf / cap > 0.7 && mode === 'none' ? 'var(--v-compare)' : 'var(--accent)');
    mB.val.textContent = buf + (mode === 'credit' ? ' / ' + CREDITS : '');
    mP.bar.style.setProperty('--pct', Math.min(100, rateP / 2) + '%'); mP.val.textContent = Math.round(rateP);
    mC.bar.style.setProperty('--pct', Math.min(100, rateC / 2) + '%'); mC.val.textContent = Math.round(rateC);
    vars.set({ buffered: buf, credits: mode === 'credit' ? CREDITS - buf : 'none', 'wait in buffer': cons ? (buf / cons).toFixed(1) + ' s' : '–', processed: done });
    note.innerHTML = dead ? '<span class="bad"><b>OutOfMemoryError.</b></span> The buffer passed ' + OOM + ' records. Every one of them was already read from Kafka, so they are lost with the process and must be read again after a restart. Press Reset, or switch to credits.'
      : mode === 'credit' ? (prod > cons ? 'The consumer grants at most ' + CREDITS + ' credits. The producer is slowed to the consumer\'s rate: the buffer stays bounded and the extra events wait upstream (in Kafka, where they are safe).' : 'The consumer keeps up, so credits never run out and nothing waits.')
        : (prod > cons ? 'The producer pushes ' + prod + '/s into a buffer drained at ' + cons + '/s. The buffer and the wait both grow without limit.' : 'The consumer keeps up for now. Raise the producer rate above the consumer rate.');
  });
});
