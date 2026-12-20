/* Widgets for pages/52-connection-pools-backpressure.html
   p52-queue     M/M/c queue: the reader's servers, service time and arrival rate; simulated p50-p99 band and Erlang C mean
   p52-pool      live connection pool: request threads, pool size, query time, slow-query injection, nested-acquire bug
   p52-fleet     pods x pool size against max_connections, with and without PgBouncer
   p52-storm     retry storm after a short outage: retries, backoff, jitter, retry budget, circuit breaker, expired-work skip
   p52-aimd      an adaptive concurrency limit (AIMD or gradient) following a dependency that slows down, step by step
   p52-timeouts  timeouts in layers: the reader sets each one and sees which fires first and what keeps running
   Every widget runs the real model on the reader's own settings. */

(function () {
  if (document.getElementById('p52-style')) return;
  var st = document.createElement('style');
  st.id = 'p52-style';
  st.textContent =
    '.p52-lab{font:600 12px var(--mono);fill:var(--text-soft);dominant-baseline:central}' +
    '.p52-lab.mid{text-anchor:middle}.p52-lab.end{text-anchor:end}.p52-lab.ink{fill:var(--text)}' +
    '.p52-lab.acc{fill:var(--accent)}.p52-lab.bad{fill:var(--red)}.p52-lab.ok{fill:var(--green)}.p52-lab.amb{fill:var(--amber)}' +
    '.p52-ttl{font:700 12px var(--sans);fill:var(--text);dominant-baseline:central}' +
    '.p52-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p52-axis{stroke:var(--text-soft);stroke-width:1.2;fill:none}' +
    '.p52-line{fill:none;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}' +
    '.p52-line.acc{stroke:var(--accent)}.p52-line.ok{stroke:var(--v-done)}.p52-line.bad{stroke:var(--v-bad)}' +
    '.p52-line.amb{stroke:var(--amber)}.p52-line.soft{stroke:var(--text-soft);stroke-width:1.5;stroke-dasharray:5 4}' +
    '.p52-line.thin{stroke-width:1.5}' +
    '.p52-band{fill:var(--v-frontier);opacity:.22}' +
    '.p52-area{fill:var(--v-frontier);opacity:.35}' +
    '.p52-shade{fill:var(--v-bad);opacity:.13}' +
    '.p52-cur{stroke:var(--accent);stroke-width:1.6;stroke-dasharray:3 3}' +
    '.p52-dot{fill:var(--accent);stroke:var(--bg-card);stroke-width:1.5}' +
    '.p52-dot.bad{fill:var(--v-bad)}.p52-dot.ok{fill:var(--v-done)}' +
    '.p52-slot{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.3;transition:fill .15s}' +
    '.p52-slot.use{fill:var(--accent-soft);stroke:var(--accent)}' +
    '.p52-slot.hold{fill:var(--amber-soft);stroke:var(--amber);stroke-width:2}' +
    '.p52-wait{fill:var(--v-frontier)}.p52-wait.two{fill:var(--amber)}' +
    '.p52-bar{fill:var(--accent);opacity:.85}.p52-bar.ok{fill:var(--v-done)}.p52-bar.bad{fill:var(--v-bad)}' +
    '.p52-bar.amb{fill:var(--amber)}.p52-bar.dim{fill:var(--text-soft);opacity:.35}' +
    '.p52-tbar{fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.3}' +
    '.p52-tbar.off{fill:none;stroke:var(--border-strong);stroke-dasharray:4 3}' +
    '.p52-tbar.na{fill:var(--bg-inset);stroke:var(--border);opacity:.55}' +
    '.p52-tbar.fire{fill:var(--green-soft);stroke:var(--green);stroke-width:2}' +
    '.p52-tbar.late{fill:var(--red-soft);stroke:var(--red)}' +
    '.p52-work{fill:var(--amber);opacity:.8}' +
    '.p52-out{font:500 .84rem var(--sans);color:var(--text-soft);margin:8px 2px 0;line-height:1.55}' +
    '.p52-out b{color:var(--text)}.p52-out .bad{color:var(--red);font-weight:600}.p52-out .ok{color:var(--green);font-weight:600}' +
    '.p52-out code{font-size:.8rem}';
  document.head.appendChild(st);
})();

function p52narrow() { return (window.innerWidth || 1000) < 560; }
function p52lab(k, x, y, txt, cls) { return k.s('text', { class: 'p52-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
function p52fmtMs(v) { return v >= 10000 ? (v / 1000).toFixed(0) + ' s' : v >= 1000 ? (v / 1000).toFixed(1) + ' s' : Math.round(v) + ' ms'; }
function p52path(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }

/* ------------------------------------------------------------------
   Queueing maths shared by widgets
   ------------------------------------------------------------------ */
/* Erlang C: chance an arrival waits, c servers, offered load a = lambda x service time */
function p52erlangC(c, a) {
  if (a >= c) return 1;
  var b = 1;
  for (var i = 1; i <= c; i++) b = a * b / (i + a * b);
  var r = a / c;
  return b / (1 - r + r * b);
}
/* FCFS M/M/c by "each arrival takes the server that frees first" (a min-heap of free times). Times in ms. */
function p52mmcSim(c, lamPerMs, S, n, rnd) {
  var heap = [];
  for (var i = 0; i < c; i++) heap.push(0);
  function down(i0) {
    var i = i0, L = heap.length;
    for (;;) {
      var l = 2 * i + 1, r = l + 1, m = i;
      if (l < L && heap[l] < heap[m]) m = l;
      if (r < L && heap[r] < heap[m]) m = r;
      if (m === i) return;
      var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m;
    }
  }
  var t = 0, resp = new Float64Array(n), sum = 0, waited = 0;
  for (var j = 0; j < n; j++) {
    t += -Math.log(1 - rnd()) / lamPerMs;
    var start = Math.max(t, heap[0]);
    var end = start - Math.log(1 - rnd()) * S;
    heap[0] = end; down(0);
    resp[j] = end - t; sum += resp[j];
    if (start > t) waited++;
  }
  resp.sort();
  return { mean: sum / n, p50: resp[Math.floor(n * 0.5)], p99: resp[Math.floor(n * 0.99)], pwait: waited / n, last: resp[n - 1], span: t };
}

/* ------------------------------------------------------------------
   1. Queue simulator: latency against utilisation
   ------------------------------------------------------------------ */
DSA.viz('p52-queue', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, H = 236, XL = 40, XR = W - 10, YT = 12, YB = 196;
  var c = 10, S = 20, lam = 400;           // servers, mean service time (fixed at 20 ms), arrivals per second
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'response time against utilisation' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'p52-out' });
  var curve = null;
  var GRID = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.72, 0.8, 0.85, 0.9, 0.93, 0.96, 0.98];

  function cap() { return c * 1000 / S; }
  function buildCurve() {
    var rnd = k.rng(52);
    curve = GRID.map(function (rho) { var r = p52mmcSim(c, rho * c / S, S, 16000, rnd); return { rho: rho, p50: r.p50, p99: r.p99 }; });
  }
  function meanAt(rho) { var lamMs = rho * c / S; return S + p52erlangC(c, rho * c) / (c / S - lamMs); }
  function render() {
    var rho = lam / cap(), yMax = 8 * S;
    function sx(r) { return XL + (XR - XL) * r; }
    function sy(v) { return YB - (YB - YT) * Math.min(v, yMax) / yMax; }
    svg.textContent = '';
    for (var g = 0; g <= 8; g += 2) {
      svg.appendChild(k.s('line', { class: 'p52-grid', x1: XL, x2: XR, y1: sy(g * S), y2: sy(g * S) }));
      svg.appendChild(p52lab(k, XL - 5, sy(g * S), p52fmtMs(g * S), 'end'));
    }
    [0, 0.25, 0.5, 0.75, 1].forEach(function (r) { svg.appendChild(p52lab(k, sx(r), YB + 14, Math.round(r * 100) + '%', r === 0 ? '' : r === 1 ? 'end' : 'mid')); });
    svg.appendChild(p52lab(k, sx(0.5), YB + 31, 'utilisation \u03c1 = arrivals \u00f7 capacity', 'mid'));
    // simulated p50..p99 band
    var top = curve.map(function (p) { return [sx(p.rho), sy(p.p99)]; });
    var bot = curve.map(function (p) { return [sx(p.rho), sy(p.p50)]; }).reverse();
    svg.appendChild(k.s('path', { class: 'p52-band', d: p52path(top.concat(bot)) + ' Z' }));
    svg.appendChild(k.s('path', { class: 'p52-line thin', d: p52path(top), stroke: 'var(--v-frontier)', 'stroke-dasharray': '4 3' }));
    // analytic mean (Erlang C)
    var pts = [];
    for (var r = 0; r <= 0.995; r += 0.005) { pts.push([sx(r), sy(meanAt(r))]); if (meanAt(r) > yMax) break; }
    svg.appendChild(k.s('path', { class: 'p52-line acc', d: p52path(pts) }));
    svg.appendChild(k.s('line', { class: 'p52-grid', x1: sx(1), x2: sx(1), y1: YT, y2: YB, 'stroke-dasharray': '3 3' }));
    // the reader's point
    var stable = rho < 1, here = null, now = null;
    if (stable) {
      here = p52mmcSim(c, lam / 1000, S, 40000, k.rng(7));
      var m = meanAt(rho);
      svg.appendChild(k.s('line', { class: 'p52-cur', x1: sx(rho), x2: sx(rho), y1: YT, y2: YB }));
      svg.appendChild(k.s('circle', { class: 'p52-dot', cx: sx(rho), cy: sy(m), r: 5 }));
      svg.appendChild(k.s('circle', { class: 'p52-dot bad', cx: sx(rho), cy: sy(here.p99), r: 4.5 }));
    } else {
      now = p52mmcSim(c, lam / 1000, S, 20000, k.rng(7));
      svg.appendChild(k.s('rect', { class: 'p52-shade', x: sx(0.97), y: YT, width: XR - sx(0.97), height: YB - YT }));
    }
    svg.appendChild(p52lab(k, XL + 4, YT + 4, 'response time', ''));
    var a = lam * S / 1000, pw = p52erlangC(c, a);
    if (stable) {
      var mean = meanAt(rho);
      vars.set({ '\u03c1': Math.round(rho * 100) + '%', 'P(wait)': Math.round(pw * 100) + '%', 'mean': p52fmtMs(mean), 'p99 (sim)': p52fmtMs(here.p99), 'in flight L = \u03bbW': (lam * mean / 1000).toFixed(1) });
      out.innerHTML = 'Capacity is ' + c + ' \u00f7 ' + S + ' ms = <b>' + Math.round(cap()) + ' req/s</b>. At ' + lam + ' req/s the servers are ' + Math.round(rho * 100) + '% busy; ' +
        Math.round(pw * 100) + '% of requests find all ' + c + ' busy and queue. ' +
        (rho < 0.7 ? '<span class="ok">Low utilisation: almost nobody waits.</span> The p99 is still about 4.6\u00d7 the service time because the service times themselves vary (this model draws them at random).' :
          rho < 0.9 ? 'The mean is still near the service time, but the p99 (red dot) is ' + (here.p99 / S).toFixed(1) + '\u00d7 the work.' :
            '<span class="bad">On the steep part of the curve: a 5% rise in traffic now adds far more than 5% latency.</span>');
    } else {
      var grow = lam - cap();
      vars.set({ '\u03c1': Math.round(rho * 100) + '%', 'P(wait)': '100%', 'queue grows': Math.round(grow) + ' req/s', 'after 60 s': Math.round(grow * 60) + ' waiting', 'last request (sim)': p52fmtMs(now.last) });
      out.innerHTML = '<span class="bad">Arrivals exceed capacity (' + Math.round(cap()) + ' req/s).</span> There is no steady state: the queue grows by ' + Math.round(grow) + ' every second, and every new request waits longer than the one before. In a pool this ends in <code>connectionTimeout</code> errors. Only fewer arrivals or more capacity fix it.';
    }
  }
  var lamF;
  function retarget() { lamF.input.max = Math.ceil(cap() * 1.15 / 10) * 10; if (lam > +lamF.input.max) { lam = +lamF.input.max; } lamF.set(lam); }
  var cF = k.slider({ label: 'Servers c', name: 'Servers', min: 1, max: 40, value: c, width: 130, on: function (v) { c = v; retarget(); buildCurve(); render(); },
    help: 'How many requests can be served at once: connections in a pool, or threads. Each takes 20 ms on average, so capacity is c × 50 req/s. At the same utilisation, fewer servers wait far longer: 1 server at 80% has a mean of 100 ms, 10 servers at 80% only 24 ms, because a big pool rarely has every server busy.' });
  lamF = k.slider({ label: 'Arrivals', min: 10, max: 600, step: 10, value: lam, width: 150, fmt: function (v) { return v + '/s'; }, on: function (v) { lam = v; render(); },
    help: 'Requests per second, which moves the dot along the curve (utilisation = arrivals ÷ capacity). The curve bends upward near 100%: from 400 to 480/s with 10 servers the red p99 dot rises much more than the mean. Past capacity there is no curve at all: the queue just grows.' });
  body.appendChild(k.tools(cF, lamF));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'mean (Erlang C, exact)'], ['frontier', 'p50 to p99 band (simulated)'], ['bad', 'p99 at your load']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  retarget(); buildCurve(); render();
});

/* ------------------------------------------------------------------
   2. Live connection pool lab
   ------------------------------------------------------------------ */
DSA.viz('p52-pool', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, H = 270;
  var P = 10, lam = 150, q = 40, T = 200, tmo = 2000, nested = false, slowUntil = -1;   // query 40 ms, 200 Tomcat threads, connectionTimeout 2 s: fixed
  var rnd, now, nextArr, slots, reqs, accQ, hist, bucket, waitsMs, timeouts, done, refused, seq;
  function reset() {
    rnd = k.rng(52); now = 0; nextArr = 0; slowUntil = -1; slots = []; for (var i = 0; i < P; i++) slots.push(null);
    reqs = []; accQ = 0; hist = []; bucket = { t: 0, to: 0, done: 0 }; waitsMs = []; timeouts = 0; done = 0; refused = 0; seq = 0;
  }
  function exp(mean) { return -Math.log(1 - rnd()) * mean; }
  function qTime() { return exp(q * (now < slowUntil ? 10 : 1)); }
  function freeSlot() { for (var i = 0; i < Math.min(P, slots.length); i++) if (!slots[i]) return i; return -1; }
  function release(r) { r.conns.forEach(function (s) { if (slots[s] === r) slots[s] = null; }); r.conns = []; }
  function finish(r) { release(r); r.state = 'x'; }
  function step(dt) {
    var end = now + dt;
    while (now < end) {
      now += 2;
      while (nextArr <= now) {                 // Poisson arrivals
        nextArr += exp(1000 / lam);
        var busyThreads = reqs.filter(function (r) { return r.state !== 'x'; }).length;
        if (busyThreads < T) reqs.push({ id: seq++, state: 'w1', since: now, conns: [] });
        else if (accQ < 100) accQ++;           // Tomcat's accept queue (accept-count 100)
        else refused++;
      }
      reqs.forEach(function (r) {
        if ((r.state === 'r1' || r.state === 'r2') && r.endAt <= now) {
          if (r.state === 'r1' && nested) { r.state = 'w2'; r.since = now; }       // asks for a second connection while holding the first
          else { finish(r); done++; bucket.done++; }
        } else if ((r.state === 'w1' || r.state === 'w2') && now - r.since >= tmo) {
          finish(r); timeouts++; bucket.to++; waitsMs.push(tmo);                   // SQLTransientConnectionException
        }
      });
      // hand free connections to waiters, oldest first
      var waiters = reqs.filter(function (r) { return r.state === 'w1' || r.state === 'w2'; });
      for (var i = 0; i < waiters.length; i++) {
        var s = freeSlot(); if (s < 0) break;
        var r = waiters[i];
        slots[s] = r; r.conns.push(s); waitsMs.push(now - r.since);
        var t = qTime();
        if (r.state === 'w1') { r.state = 'r1'; r.endAt = now + (nested ? t / 2 : t); }
        else { r.state = 'r2'; r.endAt = now + t / 2; }
      }
      reqs = reqs.filter(function (r) { return r.state !== 'x'; });
      while (slots.length > P && !slots[slots.length - 1]) slots.pop();   // the pool shrank: retire idle extras
      while (accQ > 0 && reqs.length < T) { accQ--; reqs.push({ id: seq++, state: 'w1', since: now, conns: [] }); }
      if (waitsMs.length > 400) waitsMs.splice(0, waitsMs.length - 400);
      if (now - bucket.t >= 250) {
        var w = reqs.filter(function (r) { return r.state === 'w1' || r.state === 'w2'; }).length;
        hist.push({ wait: w, use: slots.filter(Boolean).length, to: bucket.to, done: bucket.done });
        if (hist.length > 80) hist.shift();
        bucket = { t: now, to: 0, done: 0 };
      }
    }
  }
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'connection pool slots, waiting threads and a 20 second history' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'p52-out' });
  var lastNote = '';
  function draw() {
    svg.textContent = '';
    var cols = 10, gap = 4, sw = Math.min(34, (W - 20 - gap * (cols - 1)) / cols), x0 = (W - (cols * sw + (cols - 1) * gap)) / 2;
    svg.appendChild(k.s('text', { class: 'p52-ttl', x: 10, y: 10, text: 'Pool: ' + P + ' connections' }));
    slots.forEach(function (r, i) {
      var x = x0 + (i % cols) * (sw + gap), y = 22 + Math.floor(i / cols) * (sw * 0.7 + gap);
      svg.appendChild(k.s('rect', { class: 'p52-slot' + (r ? (r.state === 'w2' ? ' hold' : ' use') : ''), x: x, y: y, width: sw, height: sw * 0.7, rx: 4 }));
    });
    var yW = 22 + Math.ceil(P / cols) * (sw * 0.7 + gap) + 16;
    var waiting = reqs.filter(function (r) { return r.state === 'w1' || r.state === 'w2'; });
    svg.appendChild(k.s('text', { class: 'p52-ttl', x: 10, y: yW, text: 'Threads waiting for a connection: ' + waiting.length }));
    var per = NARROW ? 20 : 26, dr = (W - 20) / per;
    var shown = waiting.length > per * 2 ? per * 2 - 3 : waiting.length;
    waiting.slice(0, shown).forEach(function (r, i) {
      svg.appendChild(k.s('circle', { class: 'p52-wait' + (r.state === 'w2' ? ' two' : ''), cx: 10 + dr / 2 + (i % per) * dr, cy: yW + 16 + Math.floor(i / per) * 13, r: Math.min(5, dr / 2 - 1) }));
    });
    if (shown < waiting.length) svg.appendChild(p52lab(k, W - 10, yW + 29, '+' + (waiting.length - shown), 'end'));
    // history: waiting (area), in use (line), timeouts (bars)
    var cy0 = yW + 50, cy1 = H - 6, cx0 = 34, cx1 = W - 8;
    var maxW = hist.reduce(function (m, h) { return Math.max(m, h.wait, h.use); }, P * 2);
    maxW = Math.ceil(maxW / 10) * 10;
    function hx(i) { return cx0 + (cx1 - cx0) * i / 79; }
    function hy(v) { return cy1 - (cy1 - cy0) * Math.min(v, maxW) / maxW; }
    svg.appendChild(k.s('line', { class: 'p52-grid', x1: cx0, x2: cx1, y1: hy(P), y2: hy(P), 'stroke-dasharray': '4 3' }));
    svg.appendChild(p52lab(k, cx0 - 4, hy(P), String(P), 'end'));
    svg.appendChild(p52lab(k, cx0 - 4, hy(maxW), String(maxW), 'end'));
    svg.appendChild(k.s('line', { class: 'p52-axis', x1: cx0, x2: cx1, y1: cy1, y2: cy1 }));
    if (hist.length > 1) {
      var off = 80 - hist.length;
      var area = hist.map(function (h, i) { return [hx(i + off), hy(h.wait)]; });
      svg.appendChild(k.s('path', { class: 'p52-area', d: p52path(area) + ' L' + hx(79).toFixed(1) + ',' + cy1 + ' L' + hx(off).toFixed(1) + ',' + cy1 + ' Z' }));
      svg.appendChild(k.s('path', { class: 'p52-line acc thin', d: p52path(hist.map(function (h, i) { return [hx(i + off), hy(h.use)]; })) }));
      hist.forEach(function (h, i) { if (h.to) svg.appendChild(k.s('rect', { class: 'p52-bar bad', x: hx(i + off) - 2, y: hy(h.to), width: 4, height: cy1 - hy(h.to) })); });
    }
    var last = hist.slice(-8), rate = last.reduce(function (s, h) { return s + h.done; }, 0) / Math.max(1, last.length) * 4;
    var sorted = waitsMs.slice().sort(function (a, b) { return a - b; });
    var p99 = sorted.length ? sorted[Math.floor(sorted.length * 0.99)] : 0;
    vars.set({ 'in use': slots.filter(Boolean).length + ' / ' + P, 'waiting': waiting.length, 'in Tomcat queue': accQ, 'done/s': Math.round(rate), 'p99 wait': p52fmtMs(p99), 'timeouts': timeouts });
    var qEff = q * (now < slowUntil ? 10 : 1), need = lam * qEff * (nested ? 1.5 : 1) / 1000;
    var stuck = nested && slots.every(function (r) { return r && r.state === 'w2'; });
    var note = stuck ? '<span class="bad">Deadlock.</span> Every connection is held by a thread that is waiting for a second one, so no thread can finish. Nothing moves until <code>connectionTimeout</code> (' + p52fmtMs(tmo) + ') fails them. A pool of at least threads \u00d7 (2 \u2212 1) + 1 = ' + (T + 1) + ' would rule this out; not taking two connections at once is the real fix.' :
      need > P ? '<span class="bad">Saturated.</span> Little\u2019s law: ' + lam + ' req/s \u00d7 ' + p52fmtMs(qEff) + ' per query' + (nested ? ' \u00d7 1.5 (two connections for half of it)' : '') + ' = <b>' + need.toFixed(0) + '</b> connections busy on average, but the pool has ' + P + '. The queue grows until waits reach the timeout.' :
        'Little\u2019s law: ' + lam + ' req/s \u00d7 ' + p52fmtMs(qEff) + ' = <b>' + need.toFixed(1) + '</b> connections busy on average, out of ' + P + ' (' + Math.round(need / P * 100) + '% utilisation). ' + (need / P > 0.8 ? 'Waits appear at every burst.' : '<span class="ok">Healthy.</span>') + (now < slowUntil ? ' Slow queries active.' : '');
    if (note !== lastNote) { out.innerHTML = note; lastNote = note; }
  }
  var acc = 0;
  k.loop(function (dt) { step(dt); acc += dt; if (acc > 90) { acc = 0; draw(); } });
  var fL = k.slider({ label: 'Requests', min: 20, max: 400, step: 10, value: lam, width: 130, fmt: function (v) { return v + '/s'; }, on: function (v) { lam = v; },
    help: 'Arrivals per second. By Little\'s law the connections busy on average are requests/s × query time: 150/s × 40 ms = 6. Push it past 250/s and the need is more than the 10 connections: the waiting row fills up and the p99 wait climbs towards the 2 s timeout.' });
  var fP = k.slider({ label: 'Pool size', min: 2, max: 30, value: P, width: 130, on: function (v) { P = v; while (slots.length < P) slots.push(null); },
    help: 'Hikari\'s maximumPoolSize. Raise it above the need and the waiting row drains: at 300/s (need 12) a pool of 16 leaves nobody waiting. This model assumes the database has spare cores; on a real one a huge pool just moves the queue into PostgreSQL.' });
  var segN = k.seg([[false, 'One per request'], [true, 'Nested: two at once']], nested, function (v) { nested = v; },
    { name: 'Connections per request', help: '<b>One per request</b>: each request holds one connection for its query. <b>Nested</b>: halfway through, it asks for a second connection while still holding the first (for example a <code>REQUIRES_NEW</code> call). Under load every connection ends up held by a thread waiting for another: amber boxes, a pool deadlock that only the 2 s timeout breaks.' });
  var bSlow = k.button('Slow queries (10\u00d7) for 5 s', function () { slowUntil = now + 5000; }, '',
    'Makes every query 10 times slower (400 ms) for 5 seconds, like a lock or a bad plan. The need jumps to 60 connections against 10, so nearly all 200 request threads pile up waiting, and the ones that wait 2 s fail with a timeout.');
  var bReset = k.button('Reset', function () { reset(); lastNote = ''; draw(); });
  body.appendChild(k.tools(fL, fP));
  body.appendChild(k.tools(segN));
  body.appendChild(k.tools(bSlow, bReset));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([[null, 'idle connection'], ['active', 'in use'], ['compare', 'held while waiting for a 2nd'], ['frontier', 'waiting thread'], ['bad', 'timeouts']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  reset();
  // warm up so the first picture is not empty
  step(20000); draw();
});

/* ------------------------------------------------------------------
   3. Fleet sizing: pods x pool against max_connections
   ------------------------------------------------------------------ */
DSA.viz('p52-fleet', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, H = 196;
  var pods = 20, pool = 10, maxConn = 100, cores = 8, bouncer = false, surge = true;   // max_connections 100, 8 cores, rolling deploy: fixed
  var BOUNCER_POOL = 20, BOUNCER_CLIENTS = 100, RESERVED = 3;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'connections asked for against what PostgreSQL allows' });
  var out = k.h('div', { class: 'p52-out' });
  var vars = k.vars();
  function render() {
    var podsNow = surge ? Math.ceil(pods * 1.25) : pods;
    var clientConns = podsNow * pool;
    var serverConns = bouncer ? Math.min(clientConns, BOUNCER_POOL) : clientConns;
    var allowed = maxConn - RESERVED, useful = cores * 2;
    var rows = [
      { lab: bouncer ? 'Pods \u2192 PgBouncer' : 'Pods \u2192 PostgreSQL', v: clientConns, lim: bouncer ? BOUNCER_CLIENTS : allowed, limLab: bouncer ? 'max_client_conn ' + BOUNCER_CLIENTS : 'max_connections \u2212 ' + RESERVED + ' = ' + allowed },
      { lab: 'Backends PostgreSQL runs', v: serverConns, lim: allowed, limLab: allowed + ' allowed' },
      { lab: 'Useful at once (\u2248 2 \u00d7 cores)', v: useful, lim: null }
    ];
    var top = Math.max(clientConns, allowed, useful, BOUNCER_CLIENTS) * 1.08, XL = 10, XR = W - 10;
    function sx(v) { return XL + (XR - XL) * v / top; }
    svg.textContent = '';
    rows.forEach(function (r, i) {
      var y = 10 + i * 62;
      svg.appendChild(k.s('text', { class: 'p52-ttl', x: XL, y: y + 6, text: r.lab + ': ' + r.v }));
      var over = r.lim != null && r.v > r.lim;
      svg.appendChild(k.s('rect', { class: 'p52-bar' + (i === 2 ? ' ok' : over ? ' bad' : ''), x: XL, y: y + 18, width: Math.max(2, sx(r.v) - XL), height: 18, rx: 3 }));
      if (r.lim != null) {
        svg.appendChild(k.s('line', { class: 'p52-axis', x1: sx(r.lim), x2: sx(r.lim), y1: y + 13, y2: y + 41, 'stroke-width': 2 }));
        var lx = sx(r.lim), anchor = lx > W * 0.6 ? 'end' : '';
        svg.appendChild(p52lab(k, anchor ? lx - 4 : lx + 4, y + 48, r.limLab, (anchor ? 'end ' : '') + (over ? 'bad' : '')));
      }
    });
    vars.set({ 'pods (deploy)': podsNow, 'client connections': clientConns, 'PostgreSQL backends': serverConns, 'per pod for 2\u00d7cores': (useful / podsNow).toFixed(1) });
    var msg;
    if (!bouncer && clientConns > allowed) msg = '<span class="bad">' + clientConns + ' connections asked for, ' + allowed + ' allowed.</span> New pods fail at startup with <code>FATAL: sorry, too many clients already</code>' + (surge ? ', often only during a rolling deploy, when old and new pods overlap.' : '.') + ' Raising <code>max_connections</code> adds backends, but the database can still only run about ' + useful + ' queries at once on ' + cores + ' cores.';
    else if (!bouncer && clientConns > useful * 3) msg = 'It fits, but ' + clientConns + ' backends for ' + cores + ' cores means most of them sit idle or fight for CPU and locks. Each pod could do with about ' + Math.max(1, Math.round(useful / podsNow)) + ' to ' + Math.max(2, Math.round(useful * 2 / podsNow)) + ' connections, or put PgBouncer in front.';
    else if (bouncer && clientConns > BOUNCER_CLIENTS) msg = '<span class="bad">PgBouncer\u2019s own limit is hit:</span> ' + clientConns + ' client connections against <code>max_client_conn = ' + BOUNCER_CLIENTS + '</code> (the default). Raise it: client connections to PgBouncer are cheap. PostgreSQL still sees only ' + serverConns + ' backends.';
    else if (bouncer) msg = '<span class="ok">PgBouncer in transaction mode</span> multiplexes ' + clientConns + ' client connections onto ' + serverConns + ' server connections (<code>default_pool_size = ' + BOUNCER_POOL + '</code>). Pods can scale out without touching <code>max_connections</code>; a pod\u2019s query waits at PgBouncer instead of at Hikari when all ' + serverConns + ' are busy.';
    else msg = '<span class="ok">Fits.</span> ' + clientConns + ' backends within ' + allowed + ', and close to what ' + cores + ' cores can run.';
    out.innerHTML = msg;
  }
  var fPods = k.slider({ label: 'Pods', min: 1, max: 60, value: pods, width: 130, on: function (v) { pods = v; render(); },
    help: 'Replicas of your Spring Boot service. During a rolling deploy old and new pods overlap, so the widget counts 25% more. Every pod opens its own full pool, so the top bar grows by a whole pool per pod while the database limit stays put.' });
  var fPool = k.slider({ label: 'maximumPoolSize', name: 'Pool size', min: 1, max: 40, value: pool, width: 130, on: function (v) { pool = v; render(); },
    help: 'Hikari\'s connections per pod (10 by default). Total connections are pods × pool size. Lower it until the bar fits under the 97 allowed; even then, 8 database cores run only about 16 queries at once, so a much bigger total adds idle backends, not speed.' });
  var sB = k.seg([[false, 'Direct'], [true, 'Via PgBouncer']], bouncer, function (v) { bouncer = v; render(); },
    { name: 'Direct or PgBouncer', help: '<b>Direct</b>: every pool connection is a PostgreSQL backend. <b>Via PgBouncer</b> (transaction mode): pods connect to PgBouncer, which shares 20 real backends between them, so PostgreSQL stays small however many pods you run. Its own <code>max_client_conn</code> of 100 becomes the limit to watch.' });
  body.appendChild(k.tools(fPods, fPool));
  body.appendChild(k.tools(sB));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   4. Retry storm after a short outage
   ------------------------------------------------------------------ */
function p52storm(o, rnd) {
  var DT = 10, TICKS = 6000, CAP = 1000, TIMEOUT = 1000, BASE = o.load * CAP / 100;
  var q = [], head = 0, flag = 0;                       // FIFO of cohorts { dl, n, att }
  var sched = [];
  for (var a = 0; a <= o.retries; a++) sched.push(new Float64Array(TICKS + 4000));
  var balance = 0, floorTok = 10, win = [], br = 'closed', brUntil = 0, probeOk = 0, probeBad = 0;
  var B = [], cur = { sent: 0, good: 0, waste: 0, fast: 0 }, totals = { orig: 0, good: 0, sent: 0, fast: 0 };
  function backoff(att) { return o.backoff === 'none' ? 0 : 100 * Math.pow(2, att - 1); }
  for (var i = 0; i < TICKS; i++) {
    var t = i * DT, down = t >= 10000 && t < 10000 + o.outage * 1000;
    // circuit breaker state
    if (o.breaker) {
      if (br === 'open' && t >= brUntil) { br = 'half'; brUntil = t + 1000; probeOk = 0; probeBad = 0; }
      else if (br === 'half' && t >= brUntil) br = probeBad > probeOk ? 'open' : 'closed', brUntil = t + 2000;
    }
    var allow = br === 'open' ? 0 : br === 'half' ? 0.1 : 1;
    // originals
    var orig = BASE * DT / 1000;
    totals.orig += orig;
    var send = orig * allow;
    cur.fast += orig - send; totals.fast += orig - send;
    if (send > 0) { q.push({ dl: t + TIMEOUT, n: send, att: 0 }); cur.sent += send; totals.sent += send; }
    balance = Math.min(100, balance + 0.1 * send);
    floorTok = Math.min(10, floorTok + 10 * DT / 1000);
    // retries that are due
    for (var a2 = 1; a2 <= o.retries; a2++) {
      var due = sched[a2][i];
      if (!due) continue;
      var go = due * allow;
      cur.fast += due - go; totals.fast += due - go;
      if (go > 0) { q.push({ dl: t + TIMEOUT, n: go, att: a2 }); cur.sent += go; totals.sent += go; }
    }
    // the server works through the queue in arrival order
    var capLeft = down ? 0 : CAP * DT / 1000;
    while (head < q.length && (capLeft > 1e-9 || (o.skip && q[head].dl < t))) {
      var c = q[head];
      if (o.skip && c.dl < t) { head++; continue; }     // expired: the caller has gone, do not do the work
      var m = Math.min(capLeft, c.n);
      c.n -= m; capLeft -= m;
      if (t <= c.dl) { cur.good += m; totals.good += m; if (br === 'half') probeOk += m; win.push([t, m, 0]); }
      else cur.waste += m;
      if (c.n <= 1e-9) head++;
    }
    // client timeouts: cohorts whose deadline passed and are not fully served
    if (flag < head) flag = head;
    while (flag < q.length && q[flag].dl <= t) {
      var f = q[flag], left = f.n;
      if (left > 1e-9) {
        win.push([t, 0, left]);
        if (br === 'half') probeBad += left;
        if (f.att < o.retries) {
          var ok = left;
          if (o.budget) {
            ok = Math.min(left, balance); balance -= ok;
            var fl = Math.min(left - ok, floorTok); floorTok -= fl; ok += fl;
          }
          var b = backoff(f.att + 1);
          if (o.backoff === 'jitter' && b > 0) {
            for (var s = 0; s < 8; s++) { var at = t + rnd() * b; sched[f.att + 1][Math.min(TICKS + 3999, Math.ceil(at / DT))] += ok / 8; }
          } else sched[f.att + 1][Math.min(TICKS + 3999, Math.ceil((t + b) / DT) + (b ? 0 : 1))] += ok;
        }
      }
      flag++;
    }
    // breaker: failure rate over the last second
    if (o.breaker && br === 'closed') {
      while (win.length && win[0][0] < t - 1000) win.shift();
      var g = 0, bad = 0;
      win.forEach(function (w) { g += w[1]; bad += w[2]; });
      if (g + bad > 50 && bad > g) { br = 'open'; brUntil = t + 2000; win = []; }
    } else if (win.length > 2000) win.splice(0, win.length - 2000);
    if (head > 5000) { q = q.slice(head); flag -= head; head = 0; }
    if ((i + 1) % 25 === 0) {
      B.push({ sent: cur.sent * 4, good: cur.good * 4, waste: cur.waste * 4, fast: cur.fast * 4, down: down, open: br !== 'closed' });
      cur = { sent: 0, good: 0, waste: 0, fast: 0 };
    }
  }
  var rec = -1, end = 10 + o.outage;
  for (var j = B.length - 1; j >= 0; j--) { if (B[j].good < 0.95 * BASE) { rec = j + 1; break; } }
  var recAt = rec < 0 ? 0 : rec * 0.25;
  return { B: B, base: BASE, success: totals.good / totals.orig, amp: Math.max.apply(null, B.map(function (b) { return b.sent; })) / BASE, recovered: recAt < 59.5 ? Math.max(0, recAt - end) : null, failFast: totals.fast };
}

DSA.viz('p52-storm', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, H = 224, XL = 40, XR = W - 8, YT = 28, YB = 190;   // the axis title sits above YT, clear of the outage shading
  var o = { load: 80, outage: 4, retries: 3, backoff: 'none', budget: false, breaker: false, skip: false };   // load 80% and a 4 s outage: fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'load sent and goodput over one minute' });
  var vars = k.vars();
  var out = k.h('div', { class: 'p52-out' });
  function render() {
    var r = p52storm(o, k.rng(52)), B = r.B, n = B.length;
    var top = Math.max(1500, Math.ceil(Math.max.apply(null, B.map(function (b) { return b.sent; })) / 500) * 500);
    function sx(i) { return XL + (XR - XL) * i / (n - 1); }
    function sy(v) { return YB - (YB - YT) * Math.min(v, top) / top; }
    svg.textContent = '';
    B.forEach(function (b, i) { if (b.down) svg.appendChild(k.s('rect', { class: 'p52-shade', x: sx(i), y: YT, width: (XR - XL) / (n - 1) + 0.5, height: YB - YT })); });
    var stepV = top > 4000 ? 2000 : top > 2000 ? 1000 : 500;
    for (var v = 0; v <= top; v += stepV) {
      svg.appendChild(k.s('line', { class: 'p52-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) }));
      svg.appendChild(p52lab(k, XL - 5, sy(v), v >= 1000 ? (v / 1000) + 'k' : String(v), 'end'));
    }
    [0, 20, 40, 60].forEach(function (s) { svg.appendChild(p52lab(k, sx(Math.min(n - 1, s * 4)), YB + 14, s + ' s', s === 0 ? '' : s === 60 ? 'end' : 'mid')); });
    svg.appendChild(k.s('path', { class: 'p52-line soft', d: p52path(B.map(function (b, i) { return [sx(i), sy(b.down ? 0 : 1000)]; })) }));
    svg.appendChild(k.s('path', { class: 'p52-line acc', d: p52path(B.map(function (b, i) { return [sx(i), sy(b.sent)]; })) }));
    svg.appendChild(k.s('path', { class: 'p52-line ok', d: p52path(B.map(function (b, i) { return [sx(i), sy(b.good)]; })) }));
    svg.appendChild(p52lab(k, XL + 4, 12, 'requests per second', ''));
    vars.set({ 'served in time': Math.round(r.success * 100) + '%', 'peak sent': (r.amp).toFixed(1) + '\u00d7 normal', 'back to normal': r.recovered == null ? 'never' : r.recovered.toFixed(1) + ' s after', 'failed fast': Math.round(r.failFast) });
    var msg;
    if (r.recovered == null) msg = '<span class="bad">Metastable failure.</span> The outage lasted ' + o.outage + ' s, but the service never recovers: the queue built during the outage makes every request wait over the 1 s client timeout, each timeout sends ' + (o.retries ? 'a retry' : 'nothing') + ', and the load sent stays above the 1,000 req/s the server can do. ' + (o.skip ? '' : 'The server also spends its capacity on requests whose callers have already given up (wasted work). ') + 'Try the retry budget or the circuit breaker.';
    else if (r.recovered > 5) msg = 'Recovers ' + r.recovered.toFixed(1) + ' s after the outage ends. Look at the blue line: the extra load from retries' + (o.backoff === 'exp' ? ' arrives in synchronized waves (no jitter)' : '') + ' keeps the queue long.';
    else msg = '<span class="ok">Recovers within ' + r.recovered.toFixed(1) + ' s</span> of the outage ending. ' + (o.budget ? 'The budget held retries to about 10% of the traffic, so the server could drain its queue.' : o.breaker ? 'The breaker stopped sending while the server could not answer, then probed with 10% of traffic.' : o.retries === 0 ? 'No retries: the requests that timed out are simply failed.' : '');
    out.innerHTML = msg;
  }
  var fR = k.slider({ label: 'Retries per request', name: 'Retries', min: 0, max: 5, value: o.retries, width: 130, on: function (v) { o.retries = v; render(); },
    help: 'How many times a client resends a request that timed out after 1 s. Each retry adds load exactly when the server is already behind: with 3 retries the blue line peaks near 4× normal and the service never recovers; with 0 it recovers, slowly.' });
  var sB = k.seg([['none', 'Retry at once'], ['exp', 'Exponential backoff'], ['jitter', 'Backoff + jitter']], o.backoff, function (v) { o.backoff = v; render(); },
    { name: 'Backoff', help: 'When a retry is sent. <b>At once</b>: right after the timeout. <b>Exponential backoff</b>: after 0.1, 0.2, 0.4 s…, which spreads the retries out in time but sends just as many. <b>+ jitter</b> also randomises each wait, so clients do not retry in lockstep waves. None of the three ends this storm alone: the same retries still arrive, only later.' });
  var sD = k.seg([['none', 'None'], ['budget', 'Retry budget 10%'], ['breaker', 'Circuit breaker'], ['skip', 'Server drops expired']], 'none', function (v) { o.budget = v === 'budget'; o.breaker = v === 'breaker'; o.skip = v === 'skip'; render(); },
    { name: 'Defence', help: 'One protection at a time. <b>Retry budget</b>: retries may add at most 10% to normal traffic. <b>Circuit breaker</b>: when most calls fail, stop calling and fail at once, then probe with a few. <b>Server drops expired</b>: the server skips requests whose 1 s deadline has passed, so it stops working for callers who left. Each one ends the storm: the budget and the breaker cap the extra load, and dropping expired requests stops the server wasting its capacity on it.' });
  body.appendChild(k.tools(fR));
  body.appendChild(k.tools(sB));
  body.appendChild(k.tools(sD));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'sent (originals + retries)'], ['done', 'answered within the 1 s timeout'], [null, 'capacity (dashed)'], ['bad', 'outage']]));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   5. Adaptive concurrency limit, round by round
   ------------------------------------------------------------------ */
function p52aimdRun(alg, slowK) {
  var N = 90, base = 20, tooSlow = 30, demand = 100, limit = 40, frames = [];
  for (var r = 0; r < N; r++) {
    var K = r >= 30 && r < 60 ? slowK : 40;
    var inflight = Math.min(demand, Math.floor(limit));
    var rtt = Math.round(base * Math.max(1, inflight / K));
    var before = Math.floor(limit), why;
    if (alg === 'aimd') {
      if (rtt > tooSlow) { limit = Math.max(5, Math.floor(limit * 0.9)); why = 'latency ' + rtt + ' ms is over ' + tooSlow + ' ms, so the limit is cut: ' + before + ' \u00d7 0.9 = <b>' + Math.floor(limit) + '</b>.'; }
      else if (inflight * 2 >= limit) { limit = Math.min(200, limit + 1); why = 'latency ' + rtt + ' ms is fine and the limit is in use, so it grows by one: <b>' + Math.floor(limit) + '</b>.'; }
      else why = 'the limit is not in use, so it stays.';
    } else if (alg === 'gradient') {
      var g = Math.max(0.5, Math.min(1, 1.5 * base / rtt)), qs = Math.sqrt(limit), nl = limit * g + qs;
      var old = limit;
      limit = Math.max(5, Math.min(200, old * 0.8 + nl * 0.2));
      why = 'gradient = 1.5 \u00d7 ' + base + ' \u00f7 ' + rtt + ', kept between 0.5 and 1: ' + g.toFixed(2) + '; target = ' + old.toFixed(1) + ' \u00d7 ' + g.toFixed(2) + ' + \u221a' + old.toFixed(0) + ' = ' + nl.toFixed(1) + '; smoothed 20%: <b>' + limit.toFixed(1) + '</b>.';
    } else { limit = 60; why = 'a fixed limit never changes; ' + (rtt > tooSlow ? '<b>every call is ' + (rtt / base).toFixed(1) + '\u00d7 slower than healthy</b>.' : 'latency ' + rtt + ' ms is within ' + tooSlow + ' ms, so this happens to work.'); }
    frames.push({ r: r, K: K, inflight: inflight, rtt: rtt, limit: Math.floor(limit), shed: demand - inflight, note: 'Round ' + r + (K !== 40 ? ' (dependency slow: it handles ' + K + ' calls at once)' : '') + ': ' + inflight + ' calls in flight, ' + (demand - inflight) + ' rejected at once. ' + why.charAt(0).toUpperCase() + why.slice(1) });
  }
  return frames;
}

DSA.viz('p52-aimd', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, H = 246, XL = 34, XR = W - 8;
  var alg = 'aimd', slowK = 12;   // capacity while slow: fixed at 12 calls
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'concurrency limit and latency per round' });
  var vars = k.vars();
  var frames = p52aimdRun(alg, slowK);
  function sx(r) { return XL + (XR - XL) * r / 89; }
  function draw(f, i, fr) {
    var Y0 = 18, Y1 = 140, L0 = 170, L1 = 222, top = 100, ltop = 120;
    function sy(v) { return Y1 - (Y1 - Y0) * Math.min(v, top) / top; }
    function ly(v) { return L1 - (L1 - L0) * Math.min(v, ltop) / ltop; }
    svg.textContent = '';
    [0, 50, 100].forEach(function (v) { svg.appendChild(k.s('line', { class: 'p52-grid', x1: XL, x2: XR, y1: sy(v), y2: sy(v) })); svg.appendChild(p52lab(k, XL - 4, sy(v), String(v), 'end')); });
    svg.appendChild(p52lab(k, XL + 2, 6, 'calls at once', ''));
    // capacity x 1.5: the most calls that still answer within 30 ms
    svg.appendChild(k.s('path', { class: 'p52-line soft', d: p52path(fr.map(function (g) { return [sx(g.r), sy(g.K * 1.5)]; })) }));
    var upto = fr.slice(0, i + 1);
    svg.appendChild(k.s('path', { class: 'p52-line acc', d: p52path(upto.map(function (g) { return [sx(g.r), sy(g.limit)]; })) }));
    [30, 120].forEach(function (v) { svg.appendChild(k.s('line', { class: 'p52-grid', x1: XL, x2: XR, y1: ly(v), y2: ly(v), 'stroke-dasharray': v === 30 ? '4 3' : null })); svg.appendChild(p52lab(k, XL - 4, ly(v), String(v), 'end')); });
    svg.appendChild(p52lab(k, XL + 2, L0 - 12, 'latency (ms); 30 = too slow', ''));
    svg.appendChild(k.s('path', { class: 'p52-line bad thin', d: p52path(upto.map(function (g) { return [sx(g.r), ly(g.rtt)]; })) }));
    svg.appendChild(k.s('line', { class: 'p52-cur', x1: sx(f.r), x2: sx(f.r), y1: Y0, y2: L1 }));
    svg.appendChild(k.s('circle', { class: 'p52-dot', cx: sx(f.r), cy: sy(f.limit), r: 4.5 }));
    svg.appendChild(k.s('circle', { class: 'p52-dot bad', cx: sx(f.r), cy: ly(f.rtt), r: 4 }));
    [0, 30, 60, 89].forEach(function (r) { svg.appendChild(p52lab(k, sx(r), H - 8, String(r === 89 ? 90 : r), r === 0 ? '' : r === 89 ? 'end' : 'mid')); });
    vars.set({ round: f.r, capacity: f.K, limit: f.limit, 'in flight': f.inflight, latency: f.rtt + ' ms', rejected: f.shed });
  }
  var segA = k.seg([['aimd', 'AIMD'], ['gradient', 'Gradient'], ['fixed', 'Fixed limit 60']], alg, function (v) { alg = v; pl.set(p52aimdRun(alg, slowK)); },
    { name: 'Limit rule', help: 'How the client sets its concurrency limit each round. From round 30 to 60 the dependency can handle only 12 calls at once instead of 40. <b>AIMD</b> adds 1 while latency is fine and cuts 10% when it is over 30 ms, so it falls to just under the new capacity. <b>Gradient</b> scales the limit by healthy ÷ current latency. <b>Fixed limit 60</b> never moves, so latency stays high for all 30 slow rounds.' });
  body.appendChild(k.tools(segA));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'concurrency limit'], [null, 'capacity \u00d7 1.5 (dashed)'], ['bad', 'latency']]));
  body.appendChild(vars.el);
  var pl = k.player({ frames: frames, draw: draw, interval: 260 });
});

/* ------------------------------------------------------------------
   6. Timeouts in layers
   ------------------------------------------------------------------ */
DSA.viz('p52-timeouts', function (body, k) {
  var NARROW = p52narrow(), W = NARROW ? 340 : 440, XL = 10, XR = W - 10, MAX = 60;
  var layers = [
    { id: 'gw', name: 'Gateway timeout', v: 10 },
    { id: 'pool', name: 'connectionTimeout', v: 30 },
    { id: 'http', name: 'HTTP client read timeout', v: 0 },
    { id: 'stmt', name: 'statement_timeout', v: 0 }
  ];
  var SC = {
    pool: { work: 45, uses: ['gw', 'pool'], what: 'Every connection is busy for 45 s' },
    query: { work: 40, uses: ['gw', 'stmt'], what: 'One query runs for 40 s' },
    http: { work: Infinity, uses: ['gw', 'http'], what: 'A partner API hangs inside @Transactional' }
  };
  var sc = 'pool';
  var ROW = 36, H = 30 + (layers.length + 1) * ROW + 22;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'timeouts in layers and which one fires first' });
  var out = k.h('div', { class: 'p52-out' });
  function sx(s) { return XL + (XR - XL) * Math.min(s, MAX) / MAX; }
  function render() {
    var S = SC[sc], used = layers.filter(function (l) { return S.uses.indexOf(l.id) >= 0 && l.v > 0; });
    used.sort(function (a, b) { return a.v - b.v; });
    var first = used.length && used[0].v < S.work ? used[0] : null;
    var stopAt = first ? first.v : S.work;
    svg.textContent = '';
    var y = 8;
    svg.appendChild(k.s('text', { class: 'p52-ttl', x: XL, y: y + 4, text: 'The work: ' + (S.work === Infinity ? 'never finishes' : S.work + ' s') }));
    svg.appendChild(k.s('rect', { class: 'p52-work', x: XL, y: y + 14, width: sx(S.work) - XL, height: 10, rx: 3 }));
    layers.forEach(function (l, i) {
      var yy = y + (i + 1) * ROW, applies = S.uses.indexOf(l.id) >= 0;
      var cls = !applies ? 'na' : l.v === 0 ? 'off' : first === l ? 'fire' : (l.id !== 'gw' && first && first.id === 'gw') ? 'late' : '';
      svg.appendChild(k.s('text', { class: 'p52-lab' + (applies ? ' ink' : ''), x: XL, y: yy + 4, text: l.name + ': ' + (!applies ? 'not involved' : l.v === 0 ? 'off' : l.v + ' s') }));
      svg.appendChild(k.s('rect', { class: 'p52-tbar ' + cls, x: XL, y: yy + 14, width: (l.v === 0 ? sx(MAX) : sx(l.v)) - XL, height: 12, rx: 3 }));
    });
    var yAxis = y + (layers.length + 1) * ROW + 6;
    svg.appendChild(k.s('line', { class: 'p52-axis', x1: XL, x2: XR, y1: yAxis, y2: yAxis }));
    [0, 15, 30, 45, 60].forEach(function (s) { svg.appendChild(p52lab(k, sx(s), yAxis + 12, s + ' s', s === 0 ? '' : s === 60 ? 'end' : 'mid')); });
    if (stopAt !== Infinity) svg.appendChild(k.s('line', { class: 'p52-cur', x1: sx(stopAt), x2: sx(stopAt), y1: y + 10, y2: yAxis }));
    // what happens
    var gw = layers[0], inner = used.filter(function (l) { return l.id !== 'gw'; });
    var msg = '<b>' + S.what + '.</b> ';
    if (!first) msg += S.work === Infinity ? '<span class="bad">Nothing ever fires.</span> The request thread waits forever and the transaction keeps its connection: one more such request per minute and the pool is gone.' : 'No timeout fires first: the request simply takes ' + S.work + ' s.';
    else if (first.id === 'gw') {
      var nxt = inner.length ? inner[0] : null;
      msg += '<span class="bad">The gateway gives up first, at ' + gw.v + ' s</span>, and the user sees a 504. Your server does not know: it keeps the thread' + (sc !== 'pool' ? ' and the connection' : '') + ' busy until ' + (nxt && nxt.v < S.work ? nxt.name + ' fires at ' + nxt.v + ' s' : S.work === Infinity ? 'forever' : 'the work ends at ' + S.work + ' s') + ', doing work nobody will read. Set the inner timeouts below ' + gw.v + ' s.';
    } else if (first.id === 'pool') msg += '<span class="ok">The pool gives up first, at ' + first.v + ' s:</span> Hikari throws <code>SQLTransientConnectionException</code> ("Connection is not available, request timed out after ' + first.v * 1000 + 'ms"). Map it to a 503 with <code>Retry-After</code>, before the gateway\u2019s ' + gw.v + ' s.';
    else if (first.id === 'stmt') msg += '<span class="ok">PostgreSQL cancels the query at ' + first.v + ' s</span> ("canceling statement due to statement timeout"). The transaction rolls back, the connection goes back to the pool clean, and you answer before the gateway does.';
    else if (first.id === 'http') msg += '<span class="ok">The HTTP client gives up at ' + first.v + ' s.</span> The exception rolls the transaction back and returns the connection. Better still: make the call outside the transaction, so no connection is held while you wait.';
    var bad = gw.v > 0 && inner.some(function (l) { return l.v >= gw.v; });
    if (bad && first && first.id !== 'gw') msg += ' Some inner timeouts are still longer than the gateway\u2019s.';
    out.innerHTML = msg;
  }
  var sSc = k.seg([['pool', 'Pool exhausted'], ['query', 'Slow query'], ['http', 'Remote call hangs']], sc, function (v) { sc = v; render(); },
    { name: 'Scenario', help: 'What goes wrong behind a gateway that gives up after 10 s. <b>Pool exhausted</b>: every connection is busy for 45 s. <b>Slow query</b>: one query runs 40 s. <b>Remote call hangs</b>: a partner API never answers inside a transaction. Each one is stopped only by its own timeout; the others are greyed out.' });
  body.appendChild(k.tools(sSc));
  var HELP = {
    pool: 'How long a thread waits for a free Hikari connection (default 30 s). Set it below the gateway\'s 10 s, say 2 s, and in <b>Pool exhausted</b> the pool fails fast with an error you can turn into a 503, instead of the user getting a 504 while your thread keeps waiting.',
    http: 'How long your HTTP client waits for a reply (off = forever, a common default). Only this one frees the thread in <b>Remote call hangs</b>; with it off the user gets a 504 at 10 s, but your thread and its connection stay stuck for good.',
    stmt: 'PostgreSQL cancels any query that runs longer (off by default). In <b>Slow query</b> nothing else stops the 40 s query: set it under 10 s and the database answers before the gateway does.'
  };
  var sliders = layers.filter(function (l) { return l.id !== 'gw'; }).map(function (l) {
    return k.slider({ label: l.name, min: 0, max: 60, value: l.v, width: 130, fmt: function (v) { return v ? v + ' s' : 'off'; }, on: function (v) { l.v = v; render(); }, help: HELP[l.id] });
  });
  body.appendChild(k.tools(sliders[0], sliders[1]));
  body.appendChild(k.tools(sliders[2]));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['compare', 'the work'], ['done', 'fires first'], ['active', 'set'], ['bad', 'longer than the gateway']]));
  body.appendChild(out);
  render();
});
