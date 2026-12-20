/* Widgets for pages/32-rate-limiting-scheduling.html
   p32-limiters     one stream of traffic hits four limiters at once (live clock, presets, edge burst)
   p32-gcra         GCRA played step by step on the reader's own arrival times
   p32-wheel        hashed timing wheel with a rotating hand, O(1) start/cancel, step count against a heap
   p32-two-choices  balls into bins: one random server against the best of d, with a max-load readout
   p32-retry        retry storm after an outage: fixed delay, exponential backoff, full jitter      */
(function () {
  'use strict';

  if (!document.getElementById('p32-style')) {
    var st = document.createElement('style');
    st.id = 'p32-style';
    st.textContent = [
      '.p32-t{font:650 12.5px var(--sans);fill:var(--text)}',
      '.p32-s{font:500 12px var(--sans);fill:var(--text-soft)}',
      '.p32-m{font:650 12px var(--mono);fill:var(--text)}',
      '.p32-h{paint-order:stroke;stroke:var(--v-stage);stroke-width:4px;stroke-linejoin:round}',
      '.p32-score{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(3,minmax(0,1fr));gap:1px;background:var(--border);border:1px solid var(--border);border-radius:10px;overflow:hidden;margin-top:10px;font-size:.84rem}',
      '.p32-score>div{background:var(--bg-card);padding:6px 8px;min-width:0}',
      '.p32-score>.hd{font-size:.68rem;font-weight:750;text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}',
      '.p32-score>.num{font-family:var(--mono);font-weight:700;text-align:right}',
      '.p32-score>.over{color:var(--v-bad)}',
      '.p32-hand{transition:transform .45s cubic-bezier(.3,1.1,.4,1)}',
      '@media (prefers-reduced-motion:reduce){.p32-hand{transition:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function fmt(v, d) { return (+v).toFixed(d == null ? 1 : d).replace(/\.0+$/, ''); }
  function noteBox(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }

  /* ------------------------------------------------------------------
     1. Four limiters, one stream of traffic
     ------------------------------------------------------------------ */
  DSA.viz('p32-limiters', function (body, k) {
    var W = 6, LIMIT = 6, RATE = LIMIT / W, cap = 6;
    var X0 = 6, NOWX = 286, X1 = 334, PX = (NOWX - X0) / 13;   // 13 s of history, about 2 s of future
    var LANE = 90, KEYS = ['fixed', 'log', 'counter', 'bucket'];
    var NAMES = { fixed: 'Fixed window', log: 'Sliding log', counter: 'Sliding counter', bucket: 'Token bucket' };
    var now, queue, lastAct, L, paused = k.reduced;

    function reset() {
      now = 0; queue = []; lastAct = 0; L = {};
      KEYS.forEach(function (key) { L[key] = { ev: [], okT: [], ok: 0, no: 0 }; });
      L.fixed.idx = 0; L.fixed.count = 0; L.fixed.per = {};
      L.log.times = [];
      L.counter.idx = 0; L.counter.cur = 0; L.counter.prev = 0; L.counter.per = {};
      L.bucket.tokens = cap; L.bucket.last = 0;
    }

    /* the four real algorithms: each returns true (allow) or false (reject) at time `now` */
    var decide = {
      fixed: function (f) {
        var idx = Math.floor(now / W);
        if (idx !== f.idx) { f.idx = idx; f.count = 0; }
        if (f.count >= LIMIT) return false;
        f.count++; f.per[idx] = (f.per[idx] || 0) + 1; return true;
      },
      log: function (g) {
        while (g.times.length && g.times[0] <= now - W) g.times.shift();
        if (g.times.length >= LIMIT) return false;
        g.times.push(now); return true;
      },
      counter: function (c) {
        var idx = Math.floor(now / W);
        if (idx !== c.idx) { c.prev = idx === c.idx + 1 ? c.cur : 0; c.cur = 0; c.idx = idx; }
        var est = c.prev * (1 - (now / W - idx)) + c.cur;
        if (est + 1 > LIMIT + 1e-9) return false;
        c.cur++; c.per[idx] = (c.per[idx] || 0) + 1; return true;
      },
      bucket: function (b) {
        b.tokens = Math.min(cap, b.tokens + (now - b.last) * RATE); b.last = now;   // lazy refill
        if (b.tokens < 1 - 1e-9) return false;
        b.tokens -= 1; return true;
      }
    };
    function send(n, msg) {
      for (var i = 0; i < n; i++) KEYS.forEach(function (key) {
        var s = L[key], row = 0;
        for (var j = s.ev.length - 1; j >= 0 && now - s.ev[j].t < 0.1; j--) row++;
        var ok = decide[key](s);
        s.ev.push({ t: now, ok: ok, row: row });
        if (ok) { s.ok++; s.okT.push(now); } else s.no++;
      });
      lastAct = now;
      if (msg) note.firstChild.innerHTML = msg;
    }
    function advance(dt) {
      var target = now + dt;
      while (queue.length && queue[0].t <= target) { var q = queue.shift(); now = q.t; send(q.n, q.msg); }
      now = target;
    }
    /* most requests allowed in any span of W seconds: the number a limit is supposed to cap */
    function worst(times) {
      var best = 0, j = 0;
      for (var i = 0; i < times.length; i++) { while (times[i] - times[j] >= W) j++; best = Math.max(best, i - j + 1); }
      return best;
    }

    var svg = k.s('svg', { viewBox: '0 0 340 ' + (LANE * 4 + 24), role: 'img', 'aria-label': 'Four rate limiters on one timeline' });
    var note = noteBox(k);
    var vars = k.vars();
    var score = k.h('div', { class: 'p32-score' });
    var cells = {};
    ['limiter', 'allowed', 'rejected', 'most in any 6 s'].forEach(function (t) { score.appendChild(k.h('div', { class: 'hd', text: t })); });
    KEYS.forEach(function (key) {
      cells[key] = [k.h('div', { class: 'num' }), k.h('div', { class: 'num' }), k.h('div', { class: 'num' })];
      score.appendChild(k.h('div', { text: NAMES[key] }));
      cells[key].forEach(function (c) { score.appendChild(c); });
    });

    function tx(t) { return NOWX - (now - t) * PX; }
    function clampX(x) { return Math.max(X0, Math.min(X1, x)); }
    function render() {
      svg.textContent = '';
      var idx = Math.floor(now / W), frac = now / W - idx;
      KEYS.forEach(function (key, li) {
        var s = L[key], y0 = li * LANE, top = y0 + 22, bot = y0 + 82, status = '';
        svg.appendChild(k.s('rect', { x: X0, y: top, width: X1 - X0, height: bot - top, rx: 6, fill: 'var(--bg-inset)', opacity: 0.6 }));
        svg.appendChild(k.s('rect', { x: NOWX, y: top, width: X1 - NOWX, height: bot - top, fill: 'var(--v-stage)', opacity: 0.7 }));

        if (key === 'fixed' || key === 'counter') {
          for (var w = Math.floor((now - 13) / W); w <= idx + 1; w++) {
            var a = clampX(tx(w * W)), b = clampX(tx((w + 1) * W));
            if (key === 'fixed' && w === idx) svg.appendChild(k.s('rect', { x: a, y: top, width: Math.max(0, b - a), height: bot - top, fill: 'var(--accent)', opacity: 0.13 }));
            var bx = tx(w * W);
            if (bx >= X0 && bx <= X1) svg.appendChild(k.s('line', { x1: bx, x2: bx, y1: top - 2, y2: bot + 2, stroke: 'var(--svg-stroke)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }));
            var cnt = s.per[w] || 0, vis = Math.min(b, NOWX) - a;
            if (w <= idx && vis > (key === 'fixed' ? 46 : 16)) svg.appendChild(k.s('text', { x: a + vis / 2, y: top + 12, class: 'p32-m', 'text-anchor': 'middle', text: key === 'fixed' ? cnt + ' of ' + LIMIT : String(cnt) }));
          }
        }
        if (key === 'log' || key === 'counter') {
          var la = clampX(tx(now - W));
          if (key === 'counter') {   // the share of the previous window that still counts
            var pa = la, pb = clampX(tx(idx * W));
            if (pb > pa) svg.appendChild(k.s('rect', { x: pa, y: top, width: pb - pa, height: bot - top, fill: 'var(--v-frontier)', opacity: 0.3 }));
            svg.appendChild(k.s('rect', { x: pb, y: top, width: NOWX - pb, height: bot - top, fill: 'var(--accent)', opacity: 0.13 }));
          }
          svg.appendChild(k.s('rect', { x: la, y: top, width: NOWX - la, height: bot - top, rx: 4, fill: key === 'log' ? 'var(--accent)' : 'none', 'fill-opacity': 0.13, stroke: 'var(--accent)', 'stroke-width': 1.8 }));
          if (key === 'log') svg.appendChild(k.s('text', { x: (la + NOWX) / 2, y: top + 12, class: 'p32-s', 'text-anchor': 'middle', text: 'the last ' + W + ' s' }));
        }

        s.ev = s.ev.filter(function (e) { return now - e.t < 13.5; });
        s.ev.forEach(function (e) {
          var cx = tx(e.t) + Math.floor(e.row / 6) * 7, cy = bot - 6 - (e.row % 6) * 6.6;
          if (cx < X0 + 3) return;
          svg.appendChild(e.ok ? k.s('circle', { cx: cx, cy: cy, r: 3.1, fill: 'var(--v-done)' })
            : k.s('circle', { cx: cx, cy: cy, r: 2.4, fill: 'none', stroke: 'var(--v-bad)', 'stroke-width': 1.7 }));
        });

        if (key === 'fixed') status = 'this window: ' + (s.idx === idx ? s.count : 0) + ' of ' + LIMIT;
        else if (key === 'log') {
          var inside = s.times.filter(function (t) { return t > now - W; }).length;
          status = inside + ' timestamp' + (inside === 1 ? '' : 's') + ' stored, limit ' + LIMIT;
        } else if (key === 'counter') {
          var prev = s.idx === idx ? s.prev : (s.idx === idx - 1 ? s.cur : 0), cur = s.idx === idx ? s.cur : 0;
          status = prev + ' × ' + fmt(1 - frac, 2) + ' + ' + cur + ' = ' + fmt(prev * (1 - frac) + cur, 1) + ' of ' + LIMIT;
        } else {
          var tok = Math.min(cap, s.tokens + (now - s.last) * RATE);
          status = fmt(Math.floor(tok * 10 + 1e-6) / 10, 1) + ' token' + (tok >= 1 && tok < 2 ? '' : 's');
          for (var c = 0; c < cap; c++) {
            var cxx = X1 - (cap - c) * 13, part = Math.max(0, Math.min(1, tok - c));
            svg.appendChild(k.s('rect', { x: cxx, y: y0 + 4, width: 11, height: 12, rx: 3, fill: 'var(--v-idle)', stroke: 'var(--v-idle-line)' }));
            if (part > 0.02) svg.appendChild(k.s('rect', { x: cxx, y: y0 + 4 + 12 * (1 - part), width: 11, height: 12 * part, rx: 3, fill: 'var(--v-frontier)' }));
          }
        }
        svg.appendChild(k.s('text', { x: X0, y: y0 + 14, class: 'p32-t', text: NAMES[key] }));
        svg.appendChild(k.s('text', { x: key === 'bucket' ? X1 - cap * 13 - 6 : X1, y: y0 + 14, class: 'p32-s', 'text-anchor': 'end', text: status }));

        cells[key][0].textContent = s.ok; cells[key][1].textContent = s.no;
        var wst = worst(s.okT);
        cells[key][2].textContent = wst; cells[key][2].className = 'num' + (wst > LIMIT ? ' over' : '');
      });
      /* shared "now" line and time axis */
      var ay = LANE * 4 + 2;
      svg.appendChild(k.s('line', { x1: NOWX, x2: NOWX, y1: 20, y2: ay, stroke: 'var(--text)', 'stroke-width': 1.2, opacity: 0.55 }));
      for (var t = Math.ceil(now - 13); t <= now + 2.2; t++) {
        if (t < 0) continue;
        var x = tx(t), big = t % W === 0;
        if (x < X0 || x > X1) continue;
        svg.appendChild(k.s('line', { x1: x, x2: x, y1: ay, y2: ay + (big ? 7 : 4), stroke: 'var(--svg-stroke)', 'stroke-width': big ? 1.6 : 1 }));
        if (big && Math.abs(x - NOWX) > 30) svg.appendChild(k.s('text', { x: x, y: ay + 18, class: 'p32-s', 'text-anchor': 'middle', text: t + ' s' }));
      }
      svg.appendChild(k.s('text', { x: NOWX, y: ay + 18, class: 'p32-t', 'text-anchor': 'middle', text: 'now' }));
      var idle = !queue.length && now - lastAct > 10;
      vars.set({ clock: fmt(now, 1) + ' s' + (paused ? ' (paused)' : idle ? ' (stopped: send something)' : ''), limit: LIMIT + ' requests per ' + W + ' s', 'bucket': 'holds ' + cap + ', +1 per second' });
    }

    var PRESET = {
      edge: function () {
        reset(); now = 4;
        queue = [
          { t: 5.4, n: 6, msg: '<b>6 requests arrive at 5.4 s</b>, just before the fixed window ends at 6 s. Nobody has used anything yet, so all four limiters allow all 6.' },
          { t: 6.3, n: 6, msg: '<b>6 more arrive at 6.3 s.</b> The fixed window started a new count at 6 s, so it allows them: 12 requests in 0.9 s, twice the limit. The sliding log still holds 6 timestamps, the sliding counter estimates 6 × 0.95 = 5.7, and the bucket has earned 0.9 of a token. Those three reject all 6.' }
        ];
        note.firstChild.innerHTML = 'The clock starts at 4 s. Two bursts of 6 are on their way, one on each side of the window edge at 6 s.';
      },
      steady: function () {
        reset();
        for (var i = 0; i < 20; i++) queue.push({ t: 0.5 + i, n: 1, msg: i === 0 ? '<b>One request per second</b>, exactly the limit. Fixed window, log and bucket allow every one. Watch the sliding counter: it assumes the previous window\'s 6 requests were spread evenly, so now and then its estimate is a little high and it rejects one.' : null });
        note.firstChild.innerHTML = 'One request every second for 20 s. That is exactly 6 per 6 s.';
      },
      hammer: function () {
        reset();
        for (var i = 0; i < 64; i++) queue.push({ t: 0.25 * i, n: 1, msg: i === 0 ? '<b>4 requests per second</b>, four times the limit. All four allow 6 per 6 s on average. Look at <i>when</i> they say yes: the fixed window and the log serve 6 in a clump and then nothing for seconds. The bucket and the sliding counter settle into about one per second.' : null });
        note.firstChild.innerHTML = 'A client sends 4 requests per second for 16 s.';
      }
    };
    function wake() { if (!queue.length && now - lastAct > 10) lastAct = now; }

    var sendRow = k.h('span', { style: { display: 'contents' } },
      k.button('Send 1 request', function () { wake(); send(1, 'One request at ' + fmt(now, 1) + ' s. Green dot: allowed. Red ring: rejected.'); render(); }, 'primary'),
      k.button('Burst of 6', function () { wake(); send(6, 'Six requests at the same instant, ' + fmt(now, 1) + ' s. Each lane shows what that limiter decided.'); render(); }));
    k.explain('Send buttons', 'Sends requests now, to all four limiters at once (limit: 6 per 6 s). Press <b>Burst of 6</b> twice in a row: the second burst is rejected everywhere, because the first used up the window and the bucket. Wait a few seconds and the bucket lets one through again first, because it earns a token every second.', sendRow);
    var bPause = k.button(paused ? 'Resume clock' : 'Pause clock', function () { paused = !paused; bPause.textContent = paused ? 'Resume clock' : 'Pause clock'; render(); }, null,
      'Freezes or restarts time, so you can read the lanes. While it is paused, sent requests are still judged at the current instant.');
    var presetRow = k.h('span', { style: { display: 'contents' } },
      k.h('span', { class: 'viz-label', style: { margin: '0', alignSelf: 'center' }, text: 'Replay a pattern' }),
      k.button('Window-edge burst', function () { PRESET.edge(); render(); }),
      k.button('Steady, 1 per second', function () { PRESET.steady(); render(); }),
      k.button('Hammer, 4 per second', function () { PRESET.hammer(); render(); }));
    k.explain('Replay a pattern', 'Each starts the clock again with a set traffic pattern. <b>Window-edge burst</b>: 6 requests just before a window edge and 6 just after; only the fixed window lets all 12 through. <b>Steady</b>: exactly the limit, and the sliding counter\'s estimate now and then rejects one. <b>Hammer</b>: 4 times the limit; see who serves in clumps and who settles to about one per second.', presetRow);
    body.appendChild(k.tools(sendRow, bPause));
    body.appendChild(k.tools(presetRow,
      k.slider({ label: 'bucket size (largest burst)', name: 'Bucket size', min: 1, max: 6, value: cap, width: 170, on: function (v) { cap = v; L.bucket.tokens = Math.min(L.bucket.tokens, cap); render(); },
        help: 'The token bucket\'s capacity; it still refills 1 token per second. Drag it down to 1 and a <b>Burst of 6</b> gets only 1 request through, because the bucket cannot save up tokens; the long-run rate stays the same. Only the bottom lane changes.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(score);
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'allowed'], ['bad', 'rejected (ring)'], ['active', 'the stretch of time this limiter is counting']]));

    PRESET.edge(); advance(3.7);
    render();
    k.loop(function (dt) {
      if (paused || (!queue.length && now - lastAct > 10)) return;
      advance(dt / 1000); render();
    });
  });

  /* ------------------------------------------------------------------
     2. GCRA: one stored timestamp, played on the reader's arrival times
     ------------------------------------------------------------------ */
  DSA.viz('p32-gcra', function (body, k) {
    var T = 2, burst = 3, arrivals = [0, 0, 0, 0, 1, 4, 5, 12, 12, 12, 12];
    var svg = k.s('svg', { viewBox: '0 0 340 190', role: 'img', 'aria-label': 'GCRA timeline' });
    var vars = k.vars();
    var code = k.code([
      'long earliest = tat - tolerance;',
      'if (now < earliest)',
      '    return earliest - now;   // reject',
      'tat = Math.max(tat, now) + interval;',
      'return 0;                    // allow'
    ].join('\n'));

    function build() {
      var tau = (burst - 1) * T, tat = 0, f = [], hist = [], ok = 0, no = 0;
      function snap(o) { o.hist = hist.slice(); o.ok = ok; o.no = no; o.tau = tau; f.push(o); }
      snap({ now: null, tat: tat, line: null, note: 'The limiter stores one number, <b>TAT</b>: the time the next request is due if the client keeps to one request every ' + T + ' s. It starts at 0. A request may come up to ' + tau + ' s early (burst ' + burst + ' means ' + (burst - 1) + ' interval' + (burst === 2 ? '' : 's') + ' of slack).' });
      arrivals.forEach(function (now) {
        var earliest = tat - tau;
        if (now < earliest) {
          no++; hist.push({ t: now, ok: false });
          snap({ now: now, tat: tat, verdict: 'bad', line: [2, 3], note: 'Request at <b>' + now + ' s</b>. The earliest acceptable time is TAT − ' + tau + ' = ' + tat + ' − ' + tau + ' = ' + earliest + ' s. ' + now + ' is before that, so <b>reject</b>. TAT does not move. Tell the client to retry in ' + (earliest - now) + ' s.' });
        } else {
          var old = tat; tat = Math.max(tat, now) + T; ok++; hist.push({ t: now, ok: true });
          snap({ now: now, tat: tat, old: old, verdict: 'done', line: [4, 5], note: 'Request at <b>' + now + ' s</b>. The earliest acceptable time is ' + old + ' − ' + tau + ' = ' + earliest + ' s, and ' + now + ' is not before it, so <b>allow</b>. ' +
            (old < now ? 'The client was late (TAT ' + old + ' is in the past), so the schedule restarts from now: TAT = ' + now + ' + ' + T + ' = ' + tat + '.' : 'Push the schedule one interval later: TAT = ' + old + ' + ' + T + ' = ' + tat + '.') });
        }
      });
      snap({ now: null, tat: tat, line: null, note: 'Done: ' + ok + ' allowed, ' + no + ' rejected. The only state was one timestamp. A token bucket holding ' + burst + ' tokens and earning one every ' + T + ' s makes exactly the same decisions.' });
      return f;
    }
    function draw(fr, i, frames) {
      svg.textContent = '';
      var maxT = Math.max(20, frames[frames.length - 1].tat + 2, arrivals[arrivals.length - 1] + 2);
      var x0 = 14, x1 = 326, ay = 128;
      function tx(t) { return x0 + (x1 - x0) * t / maxT; }
      var step = maxT > 30 ? 10 : 5;
      svg.appendChild(k.s('line', { x1: x0, x2: x1, y1: ay, y2: ay, class: 'g-edge' }));
      for (var t = 0; t <= maxT; t++) {
        svg.appendChild(k.s('line', { x1: tx(t), x2: tx(t), y1: ay, y2: ay + (t % step === 0 ? 7 : 3), stroke: 'var(--svg-stroke)', 'stroke-width': 1 }));
        if (t % step === 0) svg.appendChild(k.s('text', { x: tx(t), y: ay + 19, class: 'p32-s', 'text-anchor': 'middle', text: t + ' s' }));
      }
      /* the band a request may land in: from TAT - tolerance onwards */
      var tatShown = fr.old != null ? fr.old : fr.tat, e = tatShown - fr.tau;
      var bx = tx(Math.max(0, e)), col = fr.verdict === 'bad' ? 'var(--v-bad)' : fr.verdict === 'done' ? 'var(--v-done)' : 'var(--accent)';
      svg.appendChild(k.s('rect', { x: bx, y: 62, width: x1 - bx, height: ay - 62, fill: col, opacity: 0.12 }));
      svg.appendChild(k.s('line', { x1: bx, x2: bx, y1: 56, y2: ay, stroke: col, 'stroke-width': 2 }));
      var labelE = k.s('text', { x: k.clamp(bx, 100, 240), y: 50, class: 'p32-s p32-h', 'text-anchor': 'middle', text: 'earliest allowed = TAT − ' + fr.tau + ' = ' + e + ' s' });
      /* TAT flag (the new position after an allowed request) */
      var tX = tx(fr.tat);
      svg.appendChild(k.s('line', { x1: tX, x2: tX, y1: 26, y2: ay, stroke: 'var(--v-path)', 'stroke-width': 2.2, 'stroke-dasharray': '5 3' }));
      svg.appendChild(k.s('text', { x: k.clamp(tX, 40, 300), y: 18, class: 'p32-t', 'text-anchor': 'middle', style: { fill: 'var(--v-path)' }, text: 'TAT = ' + fr.tat + ' s' }));
      svg.insertBefore(labelE, svg.lastChild);
      if (fr.old != null && fr.old !== fr.tat && fr.old >= 0) {
        var oX = tx(fr.old);
        svg.appendChild(k.s('path', { d: 'M' + oX + ',34 L' + (tX - 7) + ',34 m-5,-4 l5,4 l-5,4', fill: 'none', stroke: 'var(--v-path)', 'stroke-width': 1.5, opacity: 0.8 }));
      }
      /* earlier requests, stacked when they share an instant */
      var stack = {};
      fr.hist.forEach(function (h, n) {
        var row = stack[h.t] = (stack[h.t] || 0) + 1, cx = tx(h.t), cy = ay - 9 - (row - 1) * 13, last = n === fr.hist.length - 1 && fr.now != null;
        svg.appendChild(h.ok ? k.s('circle', { cx: cx, cy: cy, r: last ? 6 : 4.6, fill: 'var(--v-done)' })
          : k.s('circle', { cx: cx, cy: cy, r: last ? 5.2 : 3.8, fill: 'none', stroke: 'var(--v-bad)', 'stroke-width': 2 }));
      });
      if (fr.now != null) {
        var nX = tx(fr.now);
        svg.appendChild(k.s('path', { d: 'M' + nX + ',' + (ay + 26) + ' l-6,10 h12 z', fill: 'var(--v-active)' }));
        svg.appendChild(k.s('text', { x: k.clamp(nX, 38, 302), y: ay + 52, class: 'p32-t', 'text-anchor': 'middle', style: { fill: 'var(--v-active)' }, text: 'now = ' + fr.now + ' s' }));
      }
      var tokens = fr.now == null ? null : Math.min(burst, burst - Math.max(0, fr.tat - fr.now) / T);
      var v = { TAT: fr.tat + ' s', allowed: fr.ok, rejected: fr.no };
      if (tokens != null) v['same as a bucket holding'] = fmt(tokens, 1) + ' of ' + burst + ' tokens';
      vars.set(v);
      code.line(fr.line);
    }
    var inArr = k.input({ label: 'arrival times in seconds (1-12 numbers, 0-30)', name: 'Arrival times', value: arrivals.join(' '), width: 250,
      help: 'When each request arrives; the limit is one request every 2 s. Spread them 2 s apart and every one is allowed; bunch them up and the ones that come too far ahead of TAT are rejected, and TAT does not move for them.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 30, minLen: 1, maxLen: 12 }); inArr.bad(!a);
      if (a) { arrivals = a.slice().sort(function (x, y) { return x - y; }); inArr.input.value = arrivals.join(' '); player.set(build()); }
    } });
    body.appendChild(k.tools(inArr,
      k.slider({ label: 'burst', name: 'Burst', min: 1, max: 5, value: burst, width: 110, on: function (v) { burst = v; player.set(build()); },
        help: 'How many requests may arrive together. It sets the slack: a request may come up to (burst − 1) × 2 s before TAT. At 1 the four requests at 0 s get only one through; at 4 all four pass, like a token bucket of size 4.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(code.el);
    body.appendChild(k.legend([['done', 'allowed'], ['bad', 'rejected (ring)'], ['path', 'TAT, the one stored number'], ['active', 'the request being judged']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* ------------------------------------------------------------------
     3. Hashed timing wheel, with the same work counted on a binary heap
     ------------------------------------------------------------------ */
  DSA.viz('p32-wheel', function (body, k) {
    var N = 8, CX = 160, CY = 160;
    var tick, slots, nextId, wheelSteps, heap, heapSteps, justAdded, lastFired, running = false, acc = 0, delay = 5;
    var rnd = k.rng(32);

    /* a real binary min-heap ordered by deadline; every comparison counts as a step */
    function heapPush(x) {
      heap.push(x); heapSteps++;
      var i = heap.length - 1;
      while (i > 0) { var p = (i - 1) >> 1; heapSteps++; if (heap[p].due <= heap[i].due) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
    }
    function siftDown(i) {
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = l;
        if (l >= heap.length) return;
        if (r < heap.length) { heapSteps++; if (heap[r].due < heap[l].due) m = r; }
        heapSteps++;
        if (heap[i].due <= heap[m].due) return;
        var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m;
      }
    }
    function heapPop() { var last = heap.pop(); heapSteps++; if (heap.length) { heap[0] = last; siftDown(0); } }
    function heapRemove(id) {   // what PriorityQueue.remove(Object) does: scan, then repair
      for (var i = 0; i < heap.length; i++) { heapSteps++; if (heap[i].id === id) break; }
      if (i >= heap.length) return;
      var last = heap.pop();
      if (i < heap.length) {
        heap[i] = last; siftDown(i);
        while (i > 0) { var p = (i - 1) >> 1; heapSteps++; if (heap[p].due <= heap[i].due) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
      }
    }

    function reset() {
      tick = 0; nextId = 1; wheelSteps = 0; heapSteps = 0; heap = []; slots = []; justAdded = null; lastFired = [];
      for (var i = 0; i < N; i++) slots.push([]);
    }
    function pending() { return slots.reduce(function (a, s) { return a + s.length; }, 0); }
    function add(d, quiet) {
      var due = tick + d, slot = due % N, rounds = Math.floor((d - 1) / N);
      var tm = { id: nextId++, due: due, rounds: rounds, slot: slot, delay: d };
      slots[slot].push(tm); wheelSteps++;
      heapPush({ id: tm.id, due: due });
      justAdded = tm.id; lastFired = [];
      if (!quiet) say('Timer <b>#' + tm.id + '</b>, delay ' + d + ' ticks, is due at tick ' + tick + ' + ' + d + ' = ' + due + '. Its slot is ' + due + ' mod ' + N + ' = <b>' + slot + '</b>. ' +
        (rounds ? 'The hand passes that slot ' + rounds + ' time' + (rounds > 1 ? 's' : '') + ' before the timer is due, so it stores <b>rounds = ' + rounds + '</b>.' : 'The hand reaches that slot within one turn, so <b>rounds = 0</b>.') +
        ' Cost on the wheel: one list append, however many timers exist.');
      return tm;
    }
    function step() {
      tick++; wheelSteps++; heapSteps++;
      var s = tick % N, list = slots[s], keep = [], fired = [], waited = [];
      list.forEach(function (tm) { wheelSteps++; if (tm.rounds === 0) fired.push(tm); else { tm.rounds--; keep.push(tm); waited.push(tm); } });
      slots[s] = keep;
      fired.forEach(function () { heapPop(); });
      justAdded = null; lastFired = fired.map(function (t) { return t.id; });
      var msg = 'Tick <b>' + tick + '</b>: the hand moves to slot ' + s + '. ';
      if (!list.length) msg += 'The slot is empty. Nothing to do.';
      else {
        if (fired.length) msg += fired.map(function (t) { return '#' + t.id; }).join(', ') + (fired.length > 1 ? ' have' : ' has') + ' rounds = 0, so ' + (fired.length > 1 ? 'they fire' : 'it fires') + ' now (due at tick ' + tick + '). ';
        if (waited.length) msg += waited.map(function (t) { return '#' + t.id; }).join(', ') + (waited.length > 1 ? ' are' : ' is') + ' not due yet: lower rounds by 1 and leave ' + (waited.length > 1 ? 'them' : 'it') + ' in the slot. ' + (waited.length > 2 ? 'Every such visit is wasted work: the reason for hierarchical wheels.' : '');
      }
      say(msg);
      if (!pending()) setRun(false);
    }
    function cancel(tm) {
      var list = slots[tm.slot], i = list.indexOf(tm);
      if (i < 0) return;
      list.splice(i, 1); wheelSteps++;
      var before = heapSteps; heapRemove(tm.id);
      justAdded = null; lastFired = [];
      say('Cancelled <b>#' + tm.id + '</b>. On the wheel the timer knows its two list neighbours, so removing it is one unlink. The heap had to search for it first: ' + (heapSteps - before) + ' steps.');
      render();
    }

    var svg = k.s('svg', { viewBox: '0 0 320 320', role: 'img', 'aria-label': 'timing wheel with 8 slots' });
    var gSlots = k.s('g'), gTimers = k.s('g');
    var hand = k.s('g', { class: 'p32-hand', style: { transformOrigin: CX + 'px ' + CY + 'px' } },
      k.s('path', { d: 'M' + (CX - 4) + ',' + CY + ' L' + CX + ',' + (CY - 33) + ' L' + (CX + 4) + ',' + CY + ' z', fill: 'var(--v-active)' }));
    svg.appendChild(gSlots); svg.appendChild(hand); svg.appendChild(k.s('circle', { cx: CX, cy: CY, r: 6, fill: 'var(--v-active)' })); svg.appendChild(gTimers);
    var note = noteBox(k), vars = k.vars();
    function say(m) { note.firstChild.innerHTML = m; }
    function pol(r, deg) { var a = deg * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; }
    function arc(r1, r2, a1, a2) {
      var p1 = pol(r1, a1), p2 = pol(r2, a1), p3 = pol(r2, a2), p4 = pol(r1, a2);
      return 'M' + p1 + ' L' + p2 + ' A' + r2 + ',' + r2 + ' 0 0 1 ' + p3 + ' L' + p4 + ' A' + r1 + ',' + r1 + ' 0 0 0 ' + p1 + ' z';
    }
    function render() {
      gSlots.textContent = ''; gTimers.textContent = '';
      var cur = tick % N;
      for (var i = 0; i < N; i++) {
        var mid = -90 + i * 360 / N, lp = pol(58, mid);
        gSlots.appendChild(k.s('g', { class: 'g-node' + (i === cur ? ' s-active' : '') },
          k.s('path', { d: arc(40, 76, mid - 21, mid + 21), style: { fill: 'var(--f, var(--v-idle))', stroke: 'var(--l, var(--v-idle-line))', strokeWidth: 1.4 } }),
          k.s('text', { x: lp[0], y: lp[1], text: i })));
        var list = slots[i], show = list.length > 3 ? 2 : list.length;
        for (var j = 0; j < show; j++) (function (tm, j) {
          var p = pol(95 + j * 24, mid), cls = tm.id === justAdded ? 's-active' : tm.rounds === 0 ? 's-compare' : 's-frontier';
          var g = k.s('g', { class: 'g-node click ' + cls, transform: 'translate(' + p[0] + ',' + p[1] + ')' },
            k.s('circle', { r: 11 }), k.s('text', { style: { fontSize: '13px' }, text: tm.rounds }), k.s('title', { text: 'Timer #' + tm.id + ', due at tick ' + tm.due + '. Click to cancel.' }));
          g.addEventListener('click', function () { cancel(tm); });
          gTimers.appendChild(g);
        })(list[j], j);
        if (list.length > 3) {
          var pp = pol(95 + 2 * 24, mid);
          gTimers.appendChild(k.s('text', { x: pp[0], y: pp[1] + 4, class: 'p32-t', 'text-anchor': 'middle', text: '+' + (list.length - 2) }));
        }
      }
      hand.style.transform = 'rotate(' + (tick * 360 / N) + 'deg)';
      vars.set({ tick: tick, 'timers waiting': pending(), 'steps on the wheel': wheelSteps, 'steps on a heap': heapSteps });
    }
    function setRun(on) { running = on; acc = 0; bRun.textContent = running ? 'Pause' : 'Run'; }
    function seed() {
      reset();
      [3, 5, 8, 11, 13, 21].forEach(function (d) { add(d, true); });
      justAdded = null;
      say('Six timers are waiting. The number inside each is its <b>rounds</b>: how many more times the hand must pass before it may fire. Press Tick, or start a timer of your own.');
    }

    var sl = k.slider({ label: 'delay in ticks', name: 'Delay in ticks', min: 1, max: 40, value: delay, width: 150, on: function (v) { delay = v; },
      help: 'The delay for the next <b>Start timer</b>. The timer goes in slot (now + delay) mod 8 with rounds = how many full turns it must wait, so a delay of 13 lands in the same slot as 5 but shows 1 instead of 0.' });
    var bRun = k.button('Run', function () { if (!pending()) return; setRun(!running); });
    var bStart = k.button('Start timer', function () { if (pending() >= 60) { say('60 timers is enough for this small wheel. Let some fire first.'); return; } add(delay); render(); }, 'primary',
      'Adds a timer with the chosen delay. On the wheel that is one append to a slot\'s list, whatever the number of timers; the heap must sift it up, so its step counter grows by more as timers pile up.');
    var timeRow = k.h('span', { style: { display: 'contents' } },
      k.button('Tick', function () { setRun(false); step(); render(); }),
      bRun);
    k.explain('Tick and Run', '<b>Tick</b> moves the hand one slot; <b>Run</b> keeps ticking. At each slot every timer there with rounds 0 fires and the others lose one round, so a tick only touches one slot\'s list, never the whole wheel.', timeRow);
    body.appendChild(k.tools(sl, bStart, timeRow));
    body.appendChild(k.tools(
      k.button('Add 20 random timers', function () {
        if (pending() > 40) { say('60 timers is enough for this small wheel. Let some fire first.'); return; }
        var w0 = wheelSteps, h0 = heapSteps;
        for (var i = 0; i < 20; i++) add(1 + Math.floor(rnd() * 40), true);
        justAdded = null;
        say('Added 20 timers with random delays from 1 to 40 ticks. The wheel did 20 appends (' + (wheelSteps - w0) + ' steps). The heap compared each new timer with its parents: ' + (heapSteps - h0) + ' steps. That gap widens as the heap gets deeper.');
        render();
      }, null, 'Adds 20 timers with delays from 1 to 40 at once. Compare the two step counters: 20 steps on the wheel, more on the heap, because each heap insert climbs a path that grows with log n.'),
      k.button('Reset', function () { setRun(false); seed(); render(); })));
    k.explain('Tap a timer', 'Cancels it. The wheel unlinks it from its slot\'s list in one step; the heap must first search for it, and the note shows how many steps that took.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['active', 'slot under the hand'], ['compare', 'rounds 0: fires when the hand arrives'], ['frontier', 'must wait more full turns']]));
    seed(); render();
    k.loop(function (dt) {
      if (!running) return;
      acc += dt;
      if (acc >= 850) { acc = 0; step(); render(); }
    });
  });

  /* ------------------------------------------------------------------
     4. Balls into bins: one random choice against the best of d
     ------------------------------------------------------------------ */
  DSA.viz('p32-two-choices', function (body, k) {
    var n = 50, d = 2, rnd, one, best, sent, todo = 0;
    var svg = k.s('svg', { viewBox: '0 0 340 268', role: 'img', 'aria-label': 'load per server under two balancing rules' });
    var vars = k.vars(), note = noteBox(k);
    function reset() { rnd = k.rng(3200 + n); one = new Array(n).fill(0); best = new Array(n).fill(0); sent = 0; todo = 0; }
    function throwOne() {
      var a = Math.floor(rnd() * n);
      one[a]++;                                   // rule 1: one random server
      var pick = a;
      if (d >= n) { pick = 0; for (var i = 1; i < n; i++) if (best[i] < best[pick]) pick = i; }   // look at every server
      else for (var c = 1; c < d; c++) { var b = Math.floor(rnd() * n); if (best[b] < best[pick]) pick = b; }
      best[pick]++; sent++;
    }
    function max(a) { return Math.max.apply(null, a); }
    function chart(y0, title, load, scale) {
      var top = y0 + 38, hgt = 74, bw = 328 / n, mx = max(load), avg = sent / n;
      svg.appendChild(k.s('text', { x: 6, y: y0 + 13, class: 'p32-t', text: title }));
      svg.appendChild(k.s('text', { x: 6, y: y0 + 29, class: 'p32-s', text: 'busiest server: ' + mx + ' requests, ' + fmt(mx - avg, 1) + ' above average' }));
      svg.appendChild(k.s('rect', { x: 6, y: top, width: 328, height: hgt, rx: 6, fill: 'var(--bg-inset)', opacity: 0.6 }));
      load.forEach(function (v, i) {
        var bh = hgt * v / scale;
        if (v) svg.appendChild(k.s('rect', { x: 6 + i * bw + (bw > 3 ? 0.6 : 0), y: top + hgt - bh, width: Math.max(1, bw - (bw > 3 ? 1.2 : 0)), height: bh, rx: Math.min(2, bw / 3), fill: v === mx && sent ? 'var(--v-bad)' : 'var(--v-frontier)' }));
      });
      var ya = top + hgt - hgt * avg / scale;
      svg.appendChild(k.s('line', { x1: 6, x2: 334, y1: ya, y2: ya, stroke: 'var(--text)', 'stroke-width': 1.3, 'stroke-dasharray': '5 4' }));
    }
    function render() {
      svg.textContent = '';
      var scale = Math.max(4, max(one), max(best)) * 1.08;
      chart(0, 'One random server', one, scale);
      chart(126, d >= n ? 'Least loaded of all ' + n : 'Best of ' + d + ' random servers', best, scale);
      svg.appendChild(k.s('text', { x: 170, y: 258, class: 'p32-s', 'text-anchor': 'middle', text: 'one bar per server · dashed line = average load' }));
      var avg = sent / n, m1 = max(one), m2 = max(best);
      vars.set({ servers: n, 'requests sent': sent, 'average per server': fmt(avg, 1), 'busiest, one choice': m1, 'busiest, lower chart': m2 });
    }
    function go(m) {
      if (sent + todo + m > 200000) { note.firstChild.innerHTML = 'That is plenty of requests. Press Reset to start again.'; return; }
      todo += m;
      note.firstChild.innerHTML = 'Sending ' + m + ' requests. Each one goes to both sides: on top to one random server, below to the less loaded of the servers it looked at. Nothing finishes, so the bars only grow.';
      if (k.reduced) { while (todo > 0) { throwOne(); todo--; } done(); render(); }
    }
    function done() {
      var avg = sent / n, m1 = max(one), m2 = max(best);
      note.firstChild.innerHTML = 'After ' + sent + ' requests on ' + n + ' servers (average ' + fmt(avg, 1) + '): the busiest server has <b>' + m1 + '</b> with one random choice and <b>' + m2 + '</b> ' +
        (d >= n ? 'when every request checks all ' + n + ' servers. That is perfect, and it costs ' + n + ' comparisons per request plus exact, fresh load figures.' : 'with the best of ' + d + '. The extra cost was ' + (d - 1) + ' more random number' + (d > 2 ? 's' : '') + ' and ' + (d - 1) + ' comparison' + (d > 2 ? 's' : '') + ' per request.');
    }
    var seg = k.seg([[2, 'best of 2'], [3, 'best of 3'], [999, 'least of all']], 2, function (v) { d = v; reset(); go(10 * n); },
      { name: 'Lower chart uses', help: 'The rule for the lower chart; the same 500 requests are sent again. <b>best of 2</b> picks two random servers and takes the less loaded one, and already flattens the busiest bar. <b>best of 3</b> gains little more. <b>least of all</b> checks every server: perfect here, but it costs 50 comparisons and fresh load figures per request.' });
    var sendRow = k.h('span', { style: { display: 'contents' } },
      k.button('Send 1 per server', function () { go(n); }, 'primary'),
      k.button('Send 10 per server', function () { go(10 * n); }));
    k.explain('Send buttons', 'Sends 50 or 500 more requests to both charts; nothing finishes, so the bars only grow. Keep sending: the busiest server with one random choice drifts further above the dashed average, while best of 2 stays within a request or two of it.', sendRow);
    body.appendChild(k.tools(sendRow,
      k.button('Reset', function () { reset(); render(); note.firstChild.innerHTML = 'All servers are idle.'; })));
    body.appendChild(k.tools(k.h('span', { class: 'viz-label', style: { margin: '0', alignSelf: 'center' }, text: 'Lower chart uses' }), seg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['frontier', 'requests on a server'], ['bad', 'the busiest server (or servers, if tied)']]));
    reset();
    for (var i = 0; i < 10 * n; i++) throwOne();
    render(); done();
    k.loop(function () {
      if (todo <= 0) return;
      var batch = Math.max(1, Math.ceil(todo / 14));
      for (var j = 0; j < batch; j++) { throwOne(); todo--; }
      if (todo <= 0) done();
      render();
    });
  });

  /* ------------------------------------------------------------------
     5. Retry storm: what the recovering server sees under three retry policies
     ------------------------------------------------------------------ */
  DSA.viz('p32-retry', function (body, k) {
    var C = 200, D = 3, seed = 32, BIN = 0.25, HORIZON = 30, CAPB = 25, OVER = 3 * CAPB, RESTART = 2, BASE = 0.5, CAP = 8;
    var POL = [
      { key: 'fixed', name: 'Retry every 1 s', delay: function () { return 1; } },
      { key: 'expo', name: 'Exponential backoff, no jitter', delay: function (att) { return Math.min(CAP, BASE * Math.pow(2, att - 1)); } },
      { key: 'jitter', name: 'Exponential backoff, full jitter', delay: function (att, rnd) { return rnd() * Math.min(CAP, BASE * Math.pow(2, att - 1)); } }
    ];
    /* run the real client loop: every client retries until it is served or the 30 s run ends.
       The server serves CAPB requests per quarter second. If more than OVER arrive in one
       quarter second while it is up, it falls over and needs RESTART seconds to come back. */
    function sim(pol) {
      var rnd = k.rng(seed), nb = HORIZON / BIN, okB = new Array(nb).fill(0), failB = new Array(nb).fill(0);
      var next = [], att = [], left = C, total = 0, doneAt = 0, i, downUntil = D, downs = [[0, D]], crashes = 0, peak = 0;
      for (i = 0; i < C; i++) { next.push(rnd() * 0.1); att.push(0); }
      for (;;) {
        var c = -1;
        for (i = 0; i < C; i++) if (next[i] != null && (c < 0 || next[i] < next[c])) c = i;
        if (c < 0 || next[c] >= HORIZON) break;
        var t = next[c], b = Math.floor(t / BIN), up = t >= downUntil;
        total++;
        if (up && okB[b] + failB[b] >= OVER) {            // far too much at once: the server falls over again
          up = false; crashes++; downUntil = t + RESTART; downs.push([t, Math.min(HORIZON, downUntil)]);
        }
        if (up && okB[b] < CAPB) { okB[b]++; next[c] = null; left--; doneAt = t; }
        else { failB[b]++; att[c]++; next[c] = t + pol.delay(att[c], rnd); }
        if (t >= D) peak = Math.max(peak, okB[b] + failB[b]);
      }
      return { ok: okB, fail: failB, total: total, peak: peak, left: left, doneAt: doneAt, downs: downs, crashes: crashes };
    }
    var svg = k.s('svg', { viewBox: '0 0 340 346', role: 'img', 'aria-label': 'requests per quarter second under three retry policies' });
    var note = noteBox(k);
    function render() {
      svg.textContent = '';
      var res = POL.map(sim), x0 = 6, x1 = 334, nb = HORIZON / BIN, bw = (x1 - x0) / nb, all = 0;
      res.forEach(function (r) { for (var b = 0; b < nb; b++) all = Math.max(all, r.ok[b] + r.fail[b]); });
      var scale = Math.max(OVER * 1.15, all) * 1.05;
      res.forEach(function (r, pi) {
        var y0 = pi * 102, top = y0 + 36, hgt = 58, base = top + hgt;
        svg.appendChild(k.s('text', { x: x0, y: y0 + 13, class: 'p32-t', text: POL[pi].name }));
        svg.appendChild(k.s('text', { x: x0, y: y0 + 29, class: 'p32-s', text: (r.left ? r.left + ' of ' + C + ' never served' : 'all served by ' + fmt(r.doneAt, 1) + ' s') + ' · ' + r.total + ' requests · ' + (r.crashes ? 'knocked over ' + r.crashes + '×' : 'stays up') }));
        svg.appendChild(k.s('rect', { x: x0, y: top, width: x1 - x0, height: hgt, rx: 5, fill: 'var(--bg-inset)', opacity: 0.6 }));
        r.downs.forEach(function (dn) {
          svg.appendChild(k.s('rect', { x: x0 + (x1 - x0) * dn[0] / HORIZON, y: top, width: (x1 - x0) * (dn[1] - dn[0]) / HORIZON, height: hgt, fill: 'var(--v-bad)', opacity: 0.16 }));
        });
        for (var b = 0; b < nb; b++) {
          var ok = r.ok[b], fl = r.fail[b], x = x0 + b * bw;
          if (ok) svg.appendChild(k.s('rect', { x: x, y: base - hgt * ok / scale, width: bw - 0.4, height: hgt * ok / scale, fill: 'var(--v-done)' }));
          if (fl) svg.appendChild(k.s('rect', { x: x, y: base - hgt * (ok + fl) / scale, width: bw - 0.4, height: hgt * fl / scale, fill: 'var(--v-bad)' }));
        }
        var yc = base - hgt * CAPB / scale, yo = base - hgt * OVER / scale;
        svg.appendChild(k.s('line', { x1: x0, x2: x1, y1: yc, y2: yc, stroke: 'var(--text)', 'stroke-width': 1.2, 'stroke-dasharray': '5 4', opacity: 0.8 }));
        svg.appendChild(k.s('line', { x1: x0, x2: x1, y1: yo, y2: yo, stroke: 'var(--v-bad)', 'stroke-width': 1.2, 'stroke-dasharray': '2 3' }));
      });
      for (var t = 0; t <= HORIZON; t += 5) {
        var tx = x0 + (x1 - x0) * t / HORIZON;
        svg.appendChild(k.s('line', { x1: tx, x2: tx, y1: 300, y2: 305, stroke: 'var(--svg-stroke)' }));
        svg.appendChild(k.s('text', { x: k.clamp(tx, 12, 324), y: 320, class: 'p32-s', 'text-anchor': 'middle', text: t + ' s' }));
      }
      svg.appendChild(k.s('text', { x: 170, y: 340, class: 'p32-s', 'text-anchor': 'middle', text: 'dashed: can serve 25 · red dotted: falls over above 75' }));
      var f = res[0], e = res[1], j = res[2];
      function line(r) { return r.left ? '<b>' + r.left + ' clients are never served</b> in 30 s' + (r.crashes ? ', and the server is knocked over ' + r.crashes + ' more time' + (r.crashes > 1 ? 's' : '') : '') : 'everyone is served by <b>' + fmt(r.doneAt, 1) + ' s</b>' + (r.crashes ? ' after ' + r.crashes + ' more crash' + (r.crashes > 1 ? 'es' : '') : ''); }
      note.firstChild.innerHTML = '<b>' + C + ' clients</b> all fail at 0 s. The server is down for ' + D + ' s (red shading). ' +
        'Retry every 1 s: ' + line(f) + '. Backoff without jitter: ' + line(e) + '. Its waves are rarer but exactly as tall, because the clients still move together. ' +
        'Full jitter: ' + line(j) + ', with at most ' + j.peak + ' requests in any quarter second after the server returns.';
    }
    body.appendChild(k.tools(
      k.slider({ label: 'clients', name: 'Clients', min: 20, max: 300, step: 20, value: C, width: 150, on: function (v) { C = v; render(); },
        help: 'How many clients fail together when the server goes down for 3 s. With few clients every policy recovers. Raise it and the retry waves of the first two policies pass the red dotted line and knock the server over again, while full jitter spreads the same retries out and stays under it.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'requests served'], ['bad', 'requests that failed and will be retried (red shading: server down)']]));
    render();
  });
})();
