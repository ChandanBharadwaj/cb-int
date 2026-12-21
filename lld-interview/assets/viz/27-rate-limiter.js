/* Widgets for pages/27-rate-limiter.html
   p27-classes  the class diagram of the rate limiter library (k.classDiagram); tap a class for its job
   p27-edge     the fixed window's edge: 5 requests at 9.9 s and 5 more after a gap the reader sets,
                under fixed window, sliding counter or sliding log (limit 5 per 10 s)
   p27-flows    four flows as a sequence diagram (k.sequence + k.player): allowed; refused with 429;
                the first request of a new key; a rule reload
   p27-sim      a live limiter (k.loop): requests at a rate the reader sets plus a Burst button, under
                one of four algorithms (limit 6 per 3 s); passed and refused dots over the last 12 s and
                the algorithm's own state (bucket level, window count, log, weighted estimate)
   p27-cas      two threads, one token: naive read-decide-write (a lost update), a CAS loop, a lock per key
   p27-ext      the class diagram with "what changes?" for five extensions
   The algorithms match code/27-rate-limiter/RateLimiterLibrary.java: whole tokens with a lazy refill
   that keeps the part-token's time, windows aligned to multiples of the window length, a window that
   covers (now - w, now], and refusals that change no state. */

(function () {
  if (document.getElementById('p27-style')) return;
  var st = document.createElement('style');
  st.id = 'p27-style';
  st.textContent =
    '.p27-lbl{fill:var(--text-soft);font:700 13px var(--sans)}' +
    '.p27-lblb{fill:var(--text);font:700 14px var(--sans)}' +
    '.p27-mono{fill:var(--text);font:600 13.5px var(--mono)}' +
    '.p27-mono2{fill:var(--text);font:700 15px var(--mono)}' +
    '.p27-tick{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p27-axis{stroke:var(--border-strong);stroke-width:1.5}' +
    '.p27-edge{stroke:var(--text-soft);stroke-width:1.4;stroke-dasharray:4 3}' +
    '.p27-now{stroke:var(--accent);stroke-width:2.5}' +
    '.p27-band{fill:color-mix(in srgb,var(--v-frontier) 16%,transparent);stroke:var(--v-frontier);stroke-width:1.2;stroke-dasharray:3 3}' +
    '.p27-wband{fill:color-mix(in srgb,var(--v-idle) 55%,transparent);stroke:var(--border);stroke-width:1}' +
    '.p27-dot{stroke:var(--bg-card);stroke-width:1.2;fill:var(--f,var(--text-soft))}' +
    '.p27-cell{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.3}' +
    '.p27-fill{fill:var(--f,var(--v-done))}' +
    '.p27-fill.fade{opacity:.45}' +
    '.p27-box{fill:color-mix(in srgb,var(--f,var(--v-idle)) 14%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.8}' +
    '.p27-badge{fill:var(--f,var(--v-idle));stroke:none}' +
    '.p27-badget{fill:var(--i,var(--text));font:800 14px var(--sans)}' +
    '.p27-step{fill:var(--text-soft);font:700 14px var(--sans)}';
  document.head.appendChild(st);
})();

function p27Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p27Text(k, svg, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle' });
  t.textContent = s; svg.appendChild(t); return t;
}
function p27Fmt(x) { return (Math.round(x * 10) / 10).toString(); }

/* ================= the four algorithms, in seconds (same rules as the Java file) ================= */
function p27State(algo, limit, W, now) {
  var EPS = 1e-9;
  var s = { algo: algo, limit: limit, W: W };
  if (algo === 'tb') { s.tokens = limit; s.last = now; s.npt = W / limit; }
  else if (algo === 'fw') { s.start = Math.floor(now / W + EPS) * W; s.count = 0; }
  else if (algo === 'sl') { s.log = []; }
  else { s.start = Math.floor(now / W + EPS) * W; s.prev = 0; s.curr = 0; }
  function winStart(t) { return Math.floor(t / W + EPS) * W; }
  s.refill = function (now) {   /* token bucket: pure, returns { tokens, last } */
    if (now <= s.last) return { tokens: s.tokens, last: s.last };
    var earned = Math.floor((now - s.last) / s.npt + EPS);
    if (earned === 0) return { tokens: s.tokens, last: s.last };
    if (s.tokens + earned >= limit) return { tokens: limit, last: now };
    return { tokens: s.tokens + earned, last: s.last + earned * s.npt };
  };
  s.roll = function (now) {      /* sliding counter: pure, returns { start, prev, curr } */
    var st = winStart(now);
    if (st <= s.start + EPS) return { start: s.start, prev: s.prev, curr: s.curr };
    if (Math.abs(st - (s.start + W)) < EPS) return { start: st, prev: s.curr, curr: 0 };
    return { start: st, prev: 0, curr: 0 };
  };
  s.estimate = function (now) {
    var c = s.roll(now), e = Math.max(0, Math.min(W, now - c.start));
    return { c: c, e: e, est: c.prev * (W - e) / W + c.curr };
  };
  s.prune = function (now) { while (s.log.length && s.log[0] <= now - W + EPS) s.log.shift(); };
  /* one request: returns { ok, wait } and changes the state only when ok */
  s.tryAcquire = function (now) {
    if (algo === 'tb') {
      var f = s.refill(now);
      if (f.tokens < 1) return { ok: false, wait: f.last + s.npt - now };
      s.tokens = f.tokens - 1; s.last = f.last; return { ok: true };
    }
    if (algo === 'fw') {
      var st = winStart(now);
      if (st > s.start + EPS) { s.start = st; s.count = 0; }
      if (s.count + 1 > limit) return { ok: false, wait: s.start + W - now };
      s.count++; return { ok: true };
    }
    if (algo === 'sl') {
      s.prune(now);
      if (s.log.length + 1 > limit) return { ok: false, wait: s.log[0] + W - now };
      s.log.push(now); return { ok: true };
    }
    var r = s.estimate(now);
    s.start = r.c.start; s.prev = r.c.prev; s.curr = r.c.curr;
    if (r.est + 1 > limit + EPS) return { ok: false, est: r.est };
    s.curr++; return { ok: true, est: r.est };
  };
  return s;
}
/* most allowed in any half-open span of length W, from a sorted list of times */
function p27MostIn(times, W) {
  var best = 0, j = 0;
  for (var i = 0; i < times.length; i++) {
    while (times[i] - times[j] >= W - 1e-9) j++;
    best = Math.max(best, i - j + 1);
  }
  return best;
}

/* ================= class diagrams ================= */
var P27_ROLE = {
  Filter: ['RateLimitFilter', 'The <b>decorator</b> (and one link of the middleware chain) in front of an HTTP handler. It asks the <b>KeyResolver</b> for the key, asks the <b>RateLimiter</b> for a decision, and either answers <b>429</b> with <code>Retry-After</code> or calls the next handler and adds the quota headers. A cost function lets an export cost 5 permits.', ['Res', 'RL']],
  Res: ['KeyResolver', 'An <b>interface</b> with one method: request → key. The default uses the API key, and the IP address when there is none. A different resolver (user id, user id plus endpoint) changes who shares a limit without touching the limiter.', ['Filter']],
  RL: ['RateLimiter', 'The <b>interface</b> every caller uses: <code>tryAcquire(key)</code> and <code>tryAcquire(key, permits)</code>, returning a <b>Decision</b> record (allowed, remaining, retry after, the rule that decided). It never waits.', ['Filter', 'Keyed', 'Comp']],
  Clock: ['Clock', 'Where "now" comes from, in nanoseconds. Production uses <code>System.nanoTime</code>, which only moves forward. Tests pass a <code>FakeClock</code> and set the time by hand, so a 10-second window is tested in a millisecond.', ['Keyed']],
  Comp: ['CompositeLimiter', 'A <b>composite</b>: several limiters that act as one. Every rule must allow; when one refuses, the permits already taken from the others are <b>refunded</b>, so a refused request uses up nothing.', ['RL', 'Keyed']],
  Keyed: ['KeyedRateLimiter', 'The per-key store and registry. A <code>ConcurrentHashMap</code> from key to <b>KeyState</b>, filled lazily with <code>computeIfAbsent</code>, so a key gets exactly one state even when two threads see it first at once. It holds the <b>Rule</b> in a volatile field for reloads, and <code>evictIdle</code> removes keys quiet for a whole window.', ['RL', 'Comp', 'Rule', 'State', 'Clock']],
  Rule: ['Rule', 'A <b>record</b>: name, limit, window and the <b>Algorithm</b>. "100 per minute with a token bucket". A reload swaps the whole record; each key moves to it on its next request.', ['Keyed', 'Algo']],
  Algo: ['Algorithm', 'A <b>strategy</b> and a <b>factory</b> in one method: <code>newState(rule, now)</code> makes the state for one key. The four constants are constructor references such as <code>TokenBucket::new</code>; a fifth algorithm is one more class.', ['Rule', 'State']],
  State: ['KeyState', 'The limit state of <b>one key</b>: <code>tryAcquire(permits, now)</code>, <code>refund</code>, <code>lastUsed</code>. Every implementation is thread-safe on its own, because many request threads hit the same key at once.', ['Keyed', 'Algo', 'TB', 'FW', 'SL', 'SC']],
  TB: ['TokenBucket', 'Tokens and the time of the last refill, in an immutable record behind an <code>AtomicReference</code>. A request refills lazily, takes tokens on a copy and swaps it in with one <b>CAS</b>, retrying if another thread swapped first.', ['State']],
  FW: ['FixedWindow', 'A window start and a count, also swapped with a CAS. Cheap, with one flaw: up to twice the limit across a window edge.', ['State']],
  SL: ['SlidingLog', 'A queue of the times of allowed permits in the last window. Exact. Its state is too big to copy for a CAS, so its methods are <code>synchronized</code>: a <b>lock per key</b>.', ['State']],
  SC: ['SlidingCounter', 'Previous and current window counts, swapped with a CAS. The estimate is <code>prev × (share of the previous window still inside) + curr</code>: three numbers, no edge burst.', ['State']]
};

/* positions (centres, viewBox units) shared by both diagrams */
var P27_POS = {
  Res: [80, 40], Filter: [300, 40],
  Comp: [95, 150], RL: [310, 150],
  Rule: [62, 265], Keyed: [215, 265], Clock: [380, 265],
  Algo: [80, 395], State: [262, 395],
  TB: [95, 500], SC: [375, 500], SL: [95, 590], FW: [375, 590]
};
function p27Cls(id, name, kind, fields, methods) {
  var p = P27_POS[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

DSA.viz('p27-classes', function (body, k) {
  var classes = [
    p27Cls('Res', 'KeyResolver', 'interface', null, ['+ keyFor(req): String']),
    p27Cls('Filter', 'RateLimitFilter', null, ['- next: Handler'], ['+ handle(req)']),
    p27Cls('Clock', 'Clock', 'interface', null, ['+ nanos(): long']),
    p27Cls('RL', 'RateLimiter', 'interface', null, ['+ tryAcquire(key, n)']),
    p27Cls('Comp', 'CompositeLimiter', null, ['- limiters: List']),
    p27Cls('Keyed', 'KeyedRateLimiter', null, ['- states: Map', '- rule: Rule']),
    p27Cls('Rule', 'Rule', 'record', ['limit, window']),
    p27Cls('State', 'KeyState', 'interface', null, ['+ tryAcquire(n, t)']),
    p27Cls('Algo', 'Algorithm', 'interface', null, ['+ newState(rule, t)']),
    p27Cls('TB', 'TokenBucket'), p27Cls('FW', 'FixedWindow'), p27Cls('SL', 'SlidingLog'), p27Cls('SC', 'SlidingCounter')
  ];
  var rels = [
    { from: 'Filter', to: 'Res', type: 'association', directed: true },
    { from: 'Filter', to: 'RL', type: 'association', directed: true },
    { from: 'Comp', to: 'RL', type: 'implements' },
    { from: 'Keyed', to: 'RL', type: 'implements' },
    { from: 'Comp', to: 'Keyed', type: 'aggregation', toMult: '*' },
    { from: 'Keyed', to: 'Clock', type: 'association', directed: true },
    { from: 'Keyed', to: 'Rule', type: 'association', directed: true },
    { from: 'Keyed', to: 'State', type: 'composition', toMult: '*' },
    { from: 'Rule', to: 'Algo', type: 'association', directed: true },
    { from: 'Algo', to: 'State', type: 'dependency' },
    { from: 'TB', to: 'State', type: 'implements', via: 'hv' },
    { from: 'FW', to: 'State', type: 'implements', via: 'hv' },
    { from: 'SL', to: 'State', type: 'implements', via: 'hv' },
    { from: 'SC', to: 'State', type: 'implements', via: 'hv' }
  ];
  var cd = k.classDiagram({ label: 'rate limiter library classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p27Note(k);
  cd.onClass(function (id) {
    var r = P27_ROLE[id], m = {};
    Object.keys(P27_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Thirteen classes. <b>RateLimitFilter</b> uses a <b>KeyResolver</b> and a <b>RateLimiter</b>. <b>KeyedRateLimiter</b> (one rule) and <b>CompositeLimiter</b> (several rules) implement it. The keyed limiter owns one <b>KeyState</b> per key (filled diamond), made by the <b>Algorithm</b> its <b>Rule</b> names; four classes implement <b>KeyState</b>. Tap a class.');
});

DSA.viz('p27-ext', function (body, k) {
  var POS = {
    Cost: [80, 40], Filter: [300, 40],
    Reg: [85, 150], RL: [300, 150],
    Keyed: [175, 265], Wait: [385, 285],
    Load: [75, 385], State: [250, 395],
    TB: [95, 500], Redis: [360, 500]
  };
  function c(id, name, kind, fields, methods) { return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: POS[id][0], y: POS[id][1] }; }
  var classes = [
    c('Cost', 'CostFunction', 'interface', null, ['+ cost(req): int']),
    c('Filter', 'RateLimitFilter', null, ['- next: Handler'], ['+ handle(req)']),
    c('Reg', 'LimiterRegistry', null, ['- byPlan: Map']),
    c('RL', 'RateLimiter', 'interface', null, ['+ tryAcquire(key, n)']),
    c('Wait', 'WaitingLimiter', null, ['- maxWait']),
    c('Keyed', 'KeyedRateLimiter', null, ['- states: Map', '- rule: Rule']),
    c('Load', 'LoadMonitor', null, null, ['+ check()']),
    c('State', 'KeyState', 'interface', null, ['+ tryAcquire(n, t)']),
    c('TB', 'TokenBucket'),
    c('Redis', 'RedisTokenBucket', null, ['- script, client'])
  ];
  var rels = [
    { from: 'Filter', to: 'RL', type: 'association', directed: true },
    { from: 'Filter', to: 'Cost', type: 'association', directed: true },
    { from: 'Filter', to: 'Reg', type: 'association', directed: true },
    { from: 'Reg', to: 'Keyed', type: 'aggregation', toMult: '*' },
    { from: 'Keyed', to: 'RL', type: 'implements' },
    { from: 'Wait', to: 'RL', type: 'implements' },
    { from: 'Load', to: 'Keyed', type: 'dependency', label: 'reload' },
    { from: 'Keyed', to: 'State', type: 'composition', toMult: '*' },
    { from: 'TB', to: 'State', type: 'implements', via: 'hv' },
    { from: 'Redis', to: 'State', type: 'implements', via: 'hv' }
  ];
  var cd = k.classDiagram({ label: 'rate limiter classes with extensions', classes: classes, relations: rels, maxBox: 210 });
  var CORE = ['Filter', 'RL', 'Keyed', 'State', 'TB'], EXT = ['Cost', 'Reg', 'Wait', 'Load', 'Redis'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core of the library with a token bucket. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Fewer purple boxes means a cheaper feature. The rule, the algorithm factory and the clock are left out here to keep the picture small.' },
    dist: { changed: ['Keyed'], added: ['Redis'], say: '<b>One limit across many servers.</b> New: <b>RedisTokenBucket</b>, one more <b>KeyState</b>, whose <code>tryAcquire</code> runs one atomic Lua script in a shared Redis (made by a new <code>Algorithm</code> constant). Changed: <b>KeyedRateLimiter</b> only in housekeeping: key expiry in Redis replaces <code>evictIdle</code>, and Redis\'s clock replaces each server\'s. Callers and the filter do not change. Failure handling, round trips and sharding the store are system design: the Design Atlas takes over.' },
    plans: { changed: ['Filter'], added: ['Reg'], say: '<b>Tiered plans.</b> New: a <b>LimiterRegistry</b> that maps a plan name (free, pro, enterprise) to its own <b>KeyedRateLimiter</b>, each with its own rule. Changed: <b>RateLimitFilter</b> looks up the request\'s plan and asks that limiter. The algorithms and the per-key store are untouched.' },
    cost: { changed: [], added: ['Cost'], say: '<b>Weighted costs per endpoint.</b> New: a <b>CostFunction</b> with a table per route (<code>/export</code> costs 5, a lookup 1), replacing the lambda the filter already takes. Changed: nothing, because <code>tryAcquire(key, permits)</code> was in the interface from the start. That is the payoff of asking "can one request cost more?" in the first five minutes.' },
    wait: { changed: [], added: ['Wait'], say: '<b>Wait instead of refusing.</b> New: <b>WaitingLimiter</b>, a decorator that implements <b>RateLimiter</b>, wraps another one, and on a refusal sleeps for the decision\'s retry-after (up to a maximum) before trying again. Changed: nothing; the <code>Decision</code> already says how long to wait. For batch jobs, never for request threads.' },
    adapt: { changed: ['Keyed'], added: ['Load'], say: '<b>Adaptive limits.</b> New: a <b>LoadMonitor</b> that watches latency or errors and calls <code>reload</code> with a lower limit when the backend struggles, then raises it again. Changed: <b>KeyedRateLimiter</b>.reload should carry each key\'s count into the new state; starting fresh, as it does today, would give every client a new quota at the worst moment.' }
  };
  var note = p27Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['dist', 'Many servers'], ['plans', 'Tiered plans'], ['cost', 'Weighted costs'], ['wait', 'Wait, not refuse'], ['adapt', 'Adaptive']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= the fixed window's edge ================= */
DSA.viz('p27-edge', function (body, k) {
  var LIMIT = 5, W = 10, A = 9.9, algo = 'fw', gap = 0.2;
  var X0 = 22, X1 = 422;
  function x(t) { return X0 + (X1 - X0) * t / 20; }
  var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'two bursts of five requests around a window edge' });
  var vars = k.vars();
  var note = p27Note(k);
  function run() {
    var s = p27State(algo, LIMIT, W, 0), B = Math.round((A + gap) * 10) / 10, out = [], snap = null;
    [A, B].forEach(function (t, bi) {
      if (bi === 1 && algo === 'sc') snap = s.estimate(t);
      if (bi === 1 && algo === 'sl') { s.prune(t); snap = { inLog: s.log.length }; }
      for (var i = 0; i < 5; i++) out.push({ t: t, b: bi, i: i, ok: s.tryAcquire(t).ok });
    });
    return { reqs: out, B: B, snap: snap };
  }
  function draw() {
    var r = run(), B = r.B;
    svg.textContent = '';
    var AY = 196;
    /* window bands (fixed and sliding counter count per clock window) */
    if (algo !== 'sl') {
      [0, 10].forEach(function (w0, wi) {
        svg.appendChild(k.s('rect', { class: 'p27-wband', x: x(w0) + 2, y: 34, width: x(w0 + 10) - x(w0) - 4, height: 150, rx: 6 }));
        var n = r.reqs.filter(function (q) { return q.ok && q.t >= w0 && q.t < w0 + 10; }).length;
        p27Text(k, svg, 'p27-lbl', (x(w0) + x(w0 + 10)) / 2, 52, 'window ' + (wi + 1) + ': ' + n + ' passed');
      });
    }
    /* the sliding window that ends at the second burst */
    if (algo !== 'fw') {
      var x0 = x(Math.max(0, B - W));
      svg.appendChild(k.s('rect', { class: 'p27-band', x: x0, y: 64, width: x(B) - x0, height: 120, rx: 6 }));
      p27Text(k, svg, 'p27-lbl', x0 + 6, 80, 'last 10 s at ' + p27Fmt(B) + ' s', 'start');
    }
    svg.appendChild(k.s('line', { class: 'p27-edge', x1: x(10), x2: x(10), y1: 26, y2: AY }));
    p27Text(k, svg, 'p27-lblb', x(10), 20, 'window edge, 10 s');
    /* dots: the two bursts, stacked */
    var close = B - A < 0.9;
    r.reqs.forEach(function (q) {
      var cx = x(q.t) + (close ? (q.b === 0 ? -8 : 8) : 0), cy = 172 - q.i * 17;
      svg.appendChild(k.s('circle', { class: 'p27-dot s-' + (q.ok ? 'done' : 'bad'), cx: cx, cy: cy, r: 7 }));
    });
    svg.appendChild(k.s('line', { class: 'p27-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    [0, 5, 10, 15, 20].forEach(function (t) {
      svg.appendChild(k.s('line', { class: 'p27-axis', x1: x(t), x2: x(t), y1: AY, y2: AY + 5 }));
      p27Text(k, svg, 'p27-tick', x(t), AY + 20, t + ' s', t === 0 ? 'start' : t === 20 ? 'end' : 'middle');
    });
    var passed = r.reqs.filter(function (q) { return q.ok; });
    var most = p27MostIn(passed.map(function (q) { return q.t; }), W);
    vars.set({ passed: passed.length + ' of 10', 'most in any 10 s': most, limit: '5 per 10 s', 'second burst at': p27Fmt(B) + ' s' });
    var nB = passed.filter(function (q) { return q.b === 1; }).length, say;
    if (algo === 'fw') {
      say = nB === 5 && B < 19.9 + 1e-9 && B >= 10
        ? 'The second burst at ' + p27Fmt(B) + ' s falls in window 2, whose counter starts at 0, so all 5 pass. <b>' + most + ' requests passed within ' + p27Fmt(B - A) + ' s</b>: the rule says 5 per 10 s, but the counter only promises 5 per <em>clock</em> window.'
        : 'Both bursts fall in window 1, so the counter refuses the second one. The edge only hurts when a burst lands on each side of it.';
    } else if (algo === 'sc') {
      var sn = r.snap, e = sn.e;
      say = 'At ' + p27Fmt(B) + ' s the counter estimates <code>prev × (10 − ' + p27Fmt(e) + ') / 10 + curr</code> = ' + sn.c.prev + ' × ' + p27Fmt((W - e) / W * 100) + '% + ' + sn.c.curr + ' = <b>' + (Math.round(sn.est * 100) / 100) + '</b>. ' +
        (nB ? nB + ' of the second burst fit under 5, because the old burst has faded that much.' : 'One more would make it over 5, so the whole second burst is refused.') +
        ' Most in any 10 s: ' + most + '. It is an estimate: it assumes the previous window\'s requests were spread evenly.';
    } else {
      say = 'At ' + p27Fmt(B) + ' s the log still holds ' + r.snap.inLog + ' time' + (r.snap.inLog === 1 ? '' : 's') + ' from the last 10 s, so ' + nB + ' of the second burst pass. The log is exact: no 10-second span ever holds more than 5, at the cost of storing one time per allowed request.';
    }
    note.say(say);
  }
  var seg = k.seg([['fw', 'Fixed window'], ['sc', 'Sliding counter'], ['sl', 'Sliding log']], algo, function (v) { algo = v; draw(); }, {
    name: 'Fixed window / Sliding counter / Sliding log',
    help: 'Picks the algorithm that decides the same ten requests. Fixed window counts per clock window (grey bands); the two sliding ones look back 10 s from each request (blue band). Compare the "most in any 10 s" chip.'
  });
  var sl = k.slider({ label: 'Gap between bursts', min: 0.2, max: 10, step: 0.1, value: gap, fmt: function (v) { return p27Fmt(v) + ' s'; }, on: function (v) { gap = v; draw(); },
    help: 'Moves the second burst from 0.2 s after the first (just across the edge) to 10 s after it. With the fixed window, watch "most in any 10 s" reach 10 at small gaps; the sliding algorithms admit the second burst only as the first one leaves their 10-second look-back.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sl));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'passed'], ['bad', 'refused'], ['frontier', 'the 10 s a sliding algorithm looks at']]));
  draw();
});

/* ================= key flows ================= */
DSA.viz('p27-flows', function (body, k) {
  var REQ = [
    { id: 'cl', name: 'Client' },
    { id: 'f', name: 'RateLimitFilter', short: 'Filter' },
    { id: 'l', name: 'KeyedRateLimiter', short: 'Limiter' },
    { id: 's', name: 'TokenBucket', short: 'Bucket' },
    { id: 'h', name: 'Handler', short: 'Handler' }
  ];
  var FLOWS = {
    ok: { actors: REQ, intro: 'An allowed request: key k1 has 4 tokens left of 10. Press play, or step with the arrows.', msgs: [
      { from: 'cl', to: 'f', text: 'GET /orders', note: 'The client calls the API with the header <code>X-Api-Key: k1</code>. The filter runs before the endpoint.' },
      { from: 'f', to: 'f', text: 'key = k1', kind: 'self', note: 'The <b>KeyResolver</b> turns the request into a key. This request has an API key, so the key is <code>key:k1</code>; without one it would be the IP address.' },
      { from: 'f', to: 'l', text: 'tryAcquire(k1)', note: 'The filter asks for 1 permit. A heavier endpoint would ask for more (the cost function).' },
      { from: 'l', to: 'l', text: 'found in map', kind: 'self', note: 'The map already holds k1\'s bucket, so <code>computeIfAbsent</code> returns it without calling the factory: one lookup.' },
      { from: 'l', to: 's', text: 'tryAcquire(1)', note: 'The limiter passes the clock\'s <code>now</code> to the bucket. The rule and the time were read once, before this call.' },
      { from: 's', to: 's', text: 'CAS 4 → 3', kind: 'self', note: 'The bucket reads its state (4 tokens), adds what the drip earned since <code>last</code> (none yet), builds a new state with 3, and swaps it in with one <b>compare-and-set</b>. No other thread changed it, so the CAS succeeds first time.' },
      { from: 's', to: 'l', text: 'allow, 3 left', kind: 'return', note: 'The <b>Decision</b>: allowed, 3 remaining, retry-after 0.' },
      { from: 'l', to: 'f', text: 'Decision', kind: 'return', note: 'Back to the filter, which now calls the real endpoint.' },
      { from: 'f', to: 'h', text: 'handle(req)', note: 'The handler runs the business logic. It never knew a limiter existed: that is the decorator.' },
      { from: 'h', to: 'f', text: '200', kind: 'return', note: 'The endpoint answers.' },
      { from: 'f', to: 'cl', text: '200 + headers', kind: 'return', note: 'The filter adds <code>RateLimit: "api";a=3</code> and the policy header, so a well-behaved client can slow down before it is refused.' }
    ] },
    no: { actors: REQ, intro: 'A refused request: key k1 has used every token.', msgs: [
      { from: 'cl', to: 'f', text: 'GET /orders', note: 'The same client, a moment later. Its bucket is empty.' },
      { from: 'f', to: 'l', text: 'tryAcquire(k1)', note: 'Key <code>key:k1</code>, 1 permit, as before.' },
      { from: 'l', to: 's', text: 'tryAcquire(1)', note: 'The bucket for k1 is found in the map.' },
      { from: 's', to: 's', text: '0 tokens', kind: 'self', note: 'The refill adds nothing: the next token arrives in 5.2 s. There are not enough tokens, so the bucket <b>writes nothing</b>: a refusal must not change the state.' },
      { from: 's', to: 'l', text: 'no, wait 5.2 s', kind: 'return', note: 'The Decision says no, and how long until a token arrives: <code>last + nanosPerToken − now</code>.' },
      { from: 'l', to: 'f', text: 'Decision', kind: 'return', note: 'The filter has everything it needs to answer.' },
      { from: 'f', to: 'cl', text: '429, retry 6 s', kind: 'return', note: '<b>429 Too Many Requests</b>, with <code>Retry-After: 6</code>: 5.2 s rounded <b>up</b> to whole seconds, so a client that obeys is not refused again. The handler never ran, so the refusal cost microseconds.' }
    ] },
    first: { actors: [REQ[0], REQ[1], REQ[2], { id: 's', name: 'TokenBucket (new)', short: 'New bucket' }, REQ[4]], intro: 'The first request ever from key k9.', msgs: [
      { from: 'cl', to: 'f', text: 'GET /orders', note: 'A new customer, API key k9, sends their first request.' },
      { from: 'f', to: 'l', text: 'tryAcquire(k9, 1)', note: 'The filter asks as usual.' },
      { from: 'l', to: 'l', text: 'not in map', kind: 'self', note: 'k9 is not in the map. <code>computeIfAbsent</code> will call the factory <b>once</b>, even if another thread asks for k9 at this same moment; that thread gets the same bucket.' },
      { from: 'l', to: 's', text: 'newState(rule)', note: 'The rule\'s <b>Algorithm</b> makes the state: a token bucket with a full 10 tokens and <code>last = now</code>.' },
      { from: 's', to: 'l', text: 'bucket', kind: 'return', note: 'The map now holds k9 → bucket. It stays until k9 has been idle for a whole window and <code>evictIdle</code> removes it.' },
      { from: 'l', to: 's', text: 'tryAcquire(1)', note: 'Now the normal path, outside the map\'s internal lock.' },
      { from: 's', to: 'l', text: 'allow, 9 left', kind: 'return', note: 'A new key starts full, so its first burst is allowed.' },
      { from: 'l', to: 'f', text: 'Decision', kind: 'return', note: 'Allowed.' },
      { from: 'f', to: 'h', text: 'handle(req)', note: 'The endpoint runs.' },
      { from: 'h', to: 'f', text: '200', kind: 'return', note: 'It answers.' },
      { from: 'f', to: 'cl', text: '200 + headers', kind: 'return', note: 'With <code>RateLimit: "api";a=9</code>.' }
    ] },
    reload: { actors: [{ id: 'op', name: 'Operator', short: 'Admin' }, { id: 'cfg', name: 'ConfigWatcher', short: 'Config' }, { id: 'cl', name: 'Client' }, { id: 'l', name: 'KeyedRateLimiter', short: 'Limiter' }, { id: 's', name: 'SlidingCounter (new)', short: 'New state' }], intro: 'An operator raises k1 from the free rule (5 per 10 s) to the pro rule (20 per 10 s).', msgs: [
      { from: 'op', to: 'cfg', text: 'set pro limit', note: 'The operator changes the rule through the admin endpoint; it is stored in the rules table.' },
      { from: 'cfg', to: 'l', text: 'reload(pro)', note: 'A background task that reads the table every few seconds passes the new <b>Rule</b> record to the limiter.' },
      { from: 'l', to: 'l', text: 'rule = pro', kind: 'self', note: 'One write to a <code>volatile</code> field. Every request thread sees the new rule on its next read; no lock, no restart. Existing states are left alone for now.' },
      { from: 'cl', to: 'l', text: 'tryAcquire(k1)', note: 'k1\'s next request (shown without the filter to fit). The limiter reads the rule once: pro.' },
      { from: 'l', to: 'l', text: 'rule changed', kind: 'self', note: 'k1\'s stored state still belongs to the free rule. <code>compute</code> replaces it atomically, so two threads cannot both replace it.' },
      { from: 'l', to: 's', text: 'newState(pro)', note: 'The pro rule names a different algorithm, a sliding counter, and the factory makes a fresh one.' },
      { from: 's', to: 'l', text: 'allow, 19 left', kind: 'return', note: 'The fresh state starts empty, so k1 now has the pro quota. An adaptive-limits extension would carry the count over instead.' },
      { from: 'l', to: 'cl', text: 'Decision', kind: 'return', note: 'Allowed, under the new rule.' }
    ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['ok', 'Allowed'], ['no', 'Refused (429)'], ['first', 'New key'], ['reload', 'Rule reload']], 'ok', function (v) { load(v); }, {
    name: 'Allowed / Refused / New key / Rule reload',
    help: 'Picks which flow the diagram plays. The first three start with the same request; compare where they split: a bucket with tokens, an empty bucket, or no bucket yet. The fourth shows a limit changing while the service runs.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'rate limiter flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('ok');
});

/* ================= live limiter ================= */
DSA.viz('p27-sim', function (body, k) {
  var LIMIT = 6, W = 3, SPAN = 12, X0 = 14, X1 = 426;
  var NAMES = { tb: 'Token bucket', fw: 'Fixed window', sl: 'Sliding log', sc: 'Sliding counter' };
  var algo = 'tb', rate = 1.5, t = 0, acc = 0.5, paused = !!k.reduced, st, hist, nOk, nNo;
  function reset() { st = p27State(algo, LIMIT, W, t); hist = []; nOk = 0; nNo = 0; }
  function send(n) {
    for (var i = 0; i < n; i++) {
      var r = st.tryAcquire(t);
      hist.push({ t: t, ok: r.ok, j: i });
      if (r.ok) nOk++; else nNo++;
    }
  }
  function x(time) { return X1 - (t - time) * (X1 - X0) / SPAN; }
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'requests over the last 12 seconds and the limiter state' });
  var vars = k.vars({ flash: false });
  var note = p27Note(k);
  function cells(y, filled, label, sub) {
    p27Text(k, svg, 'p27-lblb', X0, y - 12, label, 'start');
    for (var i = 0; i < LIMIT; i++) {
      var cx = X0 + i * 58;
      svg.appendChild(k.s('rect', { class: 'p27-cell', x: cx, y: y, width: 52, height: 26, rx: 6 }));
      var f = Math.max(0, Math.min(1, filled - i));
      if (f > 0) svg.appendChild(k.s('rect', { class: 'p27-fill s-done' + (f < 1 ? ' fade' : ''), x: cx + 2, y: y + 2, width: 48 * f, height: 22, rx: 4 }));
    }
    if (sub) p27Text(k, svg, 'p27-lbl', X0, y + 46, sub, 'start');
  }
  function draw() {
    svg.textContent = '';
    hist = hist.filter(function (q) { return q.t > t - 30; });
    /* bands */
    if (algo === 'sl' || algo === 'sc') svg.appendChild(k.s('rect', { class: 'p27-band', x: x(t - W), y: 30, width: x(t) - x(t - W), height: 86, rx: 5 }));
    if (algo === 'fw' || algo === 'sc') {
      for (var e = Math.floor((t - SPAN) / W) * W + W; e <= t; e += W) {
        if (x(e) > X0 + 2) svg.appendChild(k.s('line', { class: 'p27-edge', x1: x(e), x2: x(e), y1: 28, y2: 120 }));
      }
    }
    p27Text(k, svg, 'p27-lbl', X0, 20, 'passed', 'start');
    p27Text(k, svg, 'p27-lbl', X0 + 90, 20, 'refused (lower row)', 'start');
    hist.forEach(function (q) {
      var cx = x(q.t);
      if (cx < X0 - 4) return;
      var cy = (q.ok ? 50 : 96) + (q.j % 3) * 10 - 10;
      svg.appendChild(k.s('circle', { class: 'p27-dot s-' + (q.ok ? 'done' : 'bad'), cx: cx + (q.j > 2 ? Math.floor(q.j / 3) * 4 : 0), cy: cy, r: 6.5 }));
    });
    svg.appendChild(k.s('line', { class: 'p27-now', x1: X1, x2: X1, y1: 26, y2: 124 }));
    svg.appendChild(k.s('line', { class: 'p27-axis', x1: X0, x2: X1, y1: 124, y2: 124 }));
    [12, 9, 6, 3, 0].forEach(function (ago) {
      p27Text(k, svg, 'p27-tick', x(t - ago), 142, ago ? '−' + ago + ' s' : 'now', ago === 12 ? 'start' : ago === 0 ? 'end' : 'middle');
    });
    /* the algorithm's own state */
    var Y = 182, say;
    if (algo === 'tb') {
      var f = st.refill(t), part = f.tokens < LIMIT ? (t - f.last) / st.npt : 0, level = Math.min(LIMIT, f.tokens + part);
      cells(Y, level, 'Bucket: ' + f.tokens + ' whole tokens of ' + LIMIT, 'one token drips in every ' + p27Fmt(st.npt) + ' s (faded: the next one filling)');
      say = 'A request takes a token. A quiet client builds up to 6, so a <b>burst of 6</b> passes at once; after that, one request per 0.5 s. The refill is worked out when a request arrives, from the time stored with the tokens.';
    } else if (algo === 'fw') {
      var start = Math.floor(t / W + 1e-9) * W, used = st.start >= start - 1e-9 ? st.count : 0;
      cells(Y, used, 'This window: ' + used + ' of ' + LIMIT + ' used', 'the count drops to 0 at the next edge, in ' + p27Fmt(start + W - t) + ' s');
      say = 'One counter per 3-second window (dashed edges). It resets at each edge, whatever happened a moment before, so a burst late in one window and another early in the next can pass <b>up to 12 in 3 s</b>.';
    } else if (algo === 'sl') {
      st.prune(t);
      var oldest = st.log.length ? st.log[0] + W - t : 0;
      cells(Y, st.log.length, 'Log: ' + st.log.length + ' times in the last 3 s', st.log.length ? 'the oldest leaves the window in ' + p27Fmt(oldest) + ' s' : 'empty: the next 6 requests pass');
      say = 'The log keeps the time of every passed request in the blue band. It is exact: no 3-second span ever holds more than 6. It stores up to 6 numbers per key, where the others store two or three.';
    } else {
      var r = st.estimate(t), share = (W - r.e) / W;
      cells(Y, r.est, 'Estimate: ' + r.c.prev + ' × ' + Math.round(share * 100) + '% + ' + r.c.curr + ' = ' + p27Fmt(r.est), 'prev × share still in the band, + this window');
      say = 'Two counters and a blend: the previous window counts less and less as the current one fills. It needs no log and has no edge burst, but it assumes the previous window\'s requests were spread evenly.';
    }
    var okTimes = hist.filter(function (q) { return q.ok; }).map(function (q) { return q.t; });
    vars.set({ algorithm: NAMES[algo], passed: nOk, refused: nNo, 'most passed in any 3 s': p27MostIn(okTimes, W) });
    note.say((paused ? '<b>Paused.</b> ' : '') + say);
  }
  var seg = k.seg([['tb', 'Token bucket'], ['fw', 'Fixed window'], ['sl', 'Sliding log'], ['sc', 'Sliding counter']], algo, function (v) { algo = v; reset(); draw(); }, {
    name: 'Algorithm',
    help: 'Swaps the strategy behind the same limiter, the way a Rule names its Algorithm, and starts it fresh. Under the strip you see that algorithm\'s own state: the bucket level, the window count, the log, or the weighted estimate.'
  });
  var rs = k.slider({ label: 'Requests per second', min: 0, max: 6, step: 0.5, value: rate, fmt: function (v) { return p27Fmt(v); }, on: function (v) { rate = v; },
    help: 'Sets how fast steady requests arrive. The limit is 6 per 3 s, which is 2 per second: below 2 almost everything passes, above 2 the extra requests turn red. Set it to 0 to watch a bucket refill.' });
  var bBurst = k.button('Burst: 8 at once', function () { send(8); draw(); }, 'primary',
    'Sends 8 requests in the same instant. A full token bucket passes 6 and refuses 2; the windows pass whatever room they have left. Press it twice across a fixed-window edge to see 12 pass within 3 s.');
  var bPause = k.button('Pause', function () { paused = !paused; bPause.textContent = paused ? 'Run' : 'Pause'; draw(); }, null,
    'Stops and restarts the clock, so you can read the dots and the state. Burst still works while paused: every request then has the same time.');
  if (paused) bPause.textContent = 'Run';
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(rs, bBurst, bPause));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'passed'], ['bad', 'refused'], ['frontier', 'the last 3 s, as the sliding algorithms see it']]));
  reset();
  send(0);
  draw();
  var since = 0;
  k.loop(function (dt) {
    if (paused) return;
    var s = dt / 1000;
    t += s; acc += rate * s;
    while (acc >= 1) { acc -= 1; send(1); }
    since += dt;
    if (since > 60) { since = 0; draw(); }
  });
});

/* ================= the race on one bucket ================= */
DSA.viz('p27-cas', function (body, k) {
  var mode = 'naive';
  /* frames: shared { text, sub }, t1/t2 { has, step, res }, act: 't1' | 't2' | null */
  var SCRIPTS = {
    naive: [
      { sh: ['long tokens = 1', 'one token left'], t1: ['–', 'waiting to start', null], t2: ['–', 'waiting to start', null], act: null, note: 'The bucket has <b>1 token</b>, stored in a plain field. Two request threads for the same key arrive in the same microsecond.' },
      { sh: ['long tokens = 1', ''], t1: ['seen = 1', 'read tokens', null], t2: ['–', 'waiting to start', null], act: 't1', note: 'Thread 1 reads <code>tokens</code> into a local variable: 1.' },
      { sh: ['long tokens = 1', ''], t1: ['seen = 1', 'read tokens', null], t2: ['seen = 1', 'read tokens', null], act: 't2', note: 'Before thread 1 writes, the scheduler runs thread 2. It reads the same field: still 1.' },
      { sh: ['long tokens = 0', 'written by thread 1'], t1: ['seen = 1', '1 ≥ 1: write 0', 'passed'], t2: ['seen = 1', 'read tokens', null], act: 't1', note: 'Thread 1 decides on what it read: 1 ≥ 1, so the request passes, and it writes 0.' },
      { sh: ['long tokens = 0', 'written again by thread 2'], t1: ['seen = 1', '1 ≥ 1: write 0', 'passed'], t2: ['seen = 1', '1 ≥ 1: write 0', 'passed'], act: 't2', note: 'Thread 2 decides on <b>its</b> old read: 1 ≥ 1, passes, and writes 0 over thread 1\'s 0. Two requests passed on one token. Thread 1\'s update was not added to; it was replaced. That is a <b>lost update</b>.' }
    ],
    cas: [
      { sh: ['ref → State #1', 'tokens 1'], t1: ['–', 'waiting to start', null], t2: ['–', 'waiting to start', null], act: null, note: 'The bucket\'s two numbers live in an immutable record, <b>State #1</b> (1 token), and an <code>AtomicReference</code> points at it.' },
      { sh: ['ref → State #1', 'tokens 1'], t1: ['seen = #1 (1 token)', 'get()', null], t2: ['–', 'waiting to start', null], act: 't1', note: 'Thread 1 reads the reference: State #1.' },
      { sh: ['ref → State #1', 'tokens 1'], t1: ['seen = #1 (1 token)', 'get()', null], t2: ['seen = #1 (1 token)', 'get()', null], act: 't2', note: 'Thread 2 also reads State #1. So far this is the same interleaving as the naive version.' },
      { sh: ['ref → State #2', 'tokens 0'], t1: ['next = #2 (0 tokens)', 'CAS(#1 → #2): ok', 'passed'], t2: ['seen = #1 (1 token)', 'get()', null], act: 't1', note: 'Thread 1 builds <b>State #2</b> with 0 tokens on the side and calls <code>compareAndSet(#1, #2)</code>. The reference still points at #1, so the swap succeeds and the request passes.' },
      { sh: ['ref → State #2', 'tokens 0'], t1: ['next = #2 (0 tokens)', 'CAS(#1 → #2): ok', 'passed'], t2: ['next = #3 (0 tokens)', 'CAS(#1 → #3): fails', null], act: 't2', note: 'Thread 2 builds its own State #3 and calls <code>compareAndSet(#1, #3)</code>. The reference now points at #2, not #1, so the CAS <b>fails</b> and writes nothing.' },
      { sh: ['ref → State #2', 'tokens 0'], t1: ['next = #2 (0 tokens)', 'CAS(#1 → #2): ok', 'passed'], t2: ['seen = #2 (0 tokens)', 'loop: get() again', null], act: 't2', note: 'The loop goes round: thread 2 reads again and sees State #2, with 0 tokens. It decides again, on fresh data.' },
      { sh: ['ref → State #2', 'tokens 0'], t1: ['next = #2 (0 tokens)', 'CAS(#1 → #2): ok', 'passed'], t2: ['seen = #2 (0 tokens)', '0 < 1: refuse', 'refused'], act: 't2', note: 'Not enough tokens: thread 2 refuses, with a retry-after of one token\'s time, and writes nothing. <b>One token, one request passed.</b> No thread ever waited for a lock.' }
    ],
    lock: [
      { sh: ['tokens = 1, lock free', 'synchronized on this key'], t1: ['–', 'waiting to start', null], t2: ['–', 'waiting to start', null], act: null, note: 'The same bucket, but every <code>tryAcquire</code> on it is <code>synchronized</code>: a <b>lock per key</b>. Other keys have their own locks.' },
      { sh: ['tokens = 1, held by T1', ''], t1: ['holds the lock', 'enter', null], t2: ['–', 'waiting to start', null], act: 't1', note: 'Thread 1 enters and takes the key\'s lock.' },
      { sh: ['tokens = 1, held by T1', ''], t1: ['holds the lock', 'enter', null], t2: ['blocked', 'waits for the lock', null], act: 't2', note: 'Thread 2 tries to enter and <b>waits</b>: the lock is taken. It cannot read <code>tokens</code> until thread 1 is done.' },
      { sh: ['tokens = 0, held by T1', ''], t1: ['seen = 1', '1 ≥ 1: write 0', 'passed'], t2: ['blocked', 'waits for the lock', null], act: 't1', note: 'Thread 1 reads 1, decides, writes 0. Read, decide and write happen as one step as far as any other thread can tell.' },
      { sh: ['tokens = 0, held by T2', ''], t1: ['done', 'unlock', 'passed'], t2: ['seen = 0', 'enter, read', null], act: 't2', note: 'Thread 1 releases the lock. Thread 2 wakes up, takes it, and reads 0.' },
      { sh: ['tokens = 0, lock free', ''], t1: ['done', 'unlock', 'passed'], t2: ['seen = 0', '0 < 1: refuse', 'refused'], act: 't2', note: 'Thread 2 refuses and unlocks. Correct, like the CAS. The cost: thread 2 was parked and woken. That is cheap for a few threads, and it is the right tool when the state is too big to copy, as in the sliding log.' }
    ]
  };
  var svg = k.s('svg', { viewBox: '0 0 360 268', role: 'img', 'aria-label': 'two threads updating one bucket', style: 'max-width:500px' });
  var vars = k.vars();
  function lane(y, label, d, on) {
    var g = k.s('g', { class: on ? 's-active' : '' });
    g.appendChild(k.s('rect', { class: 'p27-box', x: 4, y: y, width: 352, height: 80, rx: 10 }));
    p27Text(k, g, 'p27-lblb', 16, y + 24, label, 'start');
    p27Text(k, g, 'p27-step', 344, y + 24, d[1], 'end');
    p27Text(k, g, 'p27-mono2', 16, y + 58, d[0], 'start');
    if (d[2]) {
      var b = k.s('g', { class: d[2] === 'passed' ? 's-done' : 's-bad' });
      b.appendChild(k.s('rect', { class: 'p27-badge', x: 262, y: y + 42, width: 84, height: 26, rx: 13 }));
      p27Text(k, b, 'p27-badget', 304, y + 60, d[2]);
      g.appendChild(b);
    }
    svg.appendChild(g);
  }
  function draw(f) {
    svg.textContent = '';
    var g = k.s('g', { class: f.act ? '' : 's-active' });
    g.appendChild(k.s('rect', { class: 'p27-box', x: 4, y: 4, width: 352, height: 86, rx: 10 }));
    p27Text(k, g, 'p27-lbl', 16, 26, 'Shared bucket for one key', 'start');
    p27Text(k, g, 'p27-mono2', 16, 54, f.sh[0], 'start');
    if (f.sh[1]) p27Text(k, g, 'p27-lbl', 16, 78, f.sh[1], 'start');
    svg.appendChild(g);
    lane(98, 'Thread 1', f.t1, f.act === 't1');
    lane(184, 'Thread 2', f.t2, f.act === 't2');
    var passed = [f.t1[2], f.t2[2]].filter(function (x) { return x === 'passed'; }).length;
    vars.set({ 'tokens at the start': 1, 'requests passed': passed, verdict: passed > 1 ? 'lost update' : 'correct so far' });
  }
  body.appendChild(k.tools(k.seg([['naive', 'Naive read-write'], ['cas', 'CAS loop'], ['lock', 'Lock per key']], mode, function (v) { mode = v; player.set(SCRIPTS[v]); }, {
    name: 'Naive / CAS loop / Lock per key',
    help: 'Picks how the bucket is updated. All three see the same unlucky timing: both threads read before either writes. Naive lets both through on one token; the CAS loop makes the second thread retry on fresh data; the lock makes it wait its turn.'
  })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: SCRIPTS[mode], interval: 1900, draw: draw });
  body.appendChild(k.legend([['active', 'the thread acting now'], ['done', 'request passed'], ['bad', 'request refused']]));
});
