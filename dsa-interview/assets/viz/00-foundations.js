/* Widgets for pages/00-foundations.html
   p00-count     run four small loop shapes and count how often the body executes
   p00-growth    n -> steps and wall-clock time for six growth classes, on one log scale
   p00-budget    a constraint (n) -> the slowest growth class that still fits in one second
   p00-twosum    Two Sum with a hash map: memory spent to avoid a second loop
   p00-dynarray  a growing array: copies per append and the running average (amortized cost)
   p00-cache     the same 16 reads as an array and as a linked list, counted in cache-line loads */

(function () {
  if (document.getElementById('p00-style')) return;
  var st = document.createElement('style');
  st.id = 'p00-style';
  st.textContent =
    '.p00-scale{position:relative;height:20px;font:600 .72rem var(--mono);color:var(--text-soft);margin:2px 0 6px}' +
    '.p00-scale span{position:absolute;top:0;white-space:nowrap}' +
    '.p00-scale .mid{left:44.44%;transform:translateX(-50%);color:var(--text);font-weight:750}' +
    '.p00-scale .hi{right:0}' +
    '.p00-gr{margin:0 0 11px}' +
    '.p00-gr .top{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap;font:600 .82rem var(--mono);margin-bottom:4px}' +
    '.p00-gr .top b{color:var(--text);min-width:6.8em}' +
    '.p00-gr .top .ops{color:var(--text-soft)}' +
    '.p00-gr .top .tm{margin-left:auto;font-weight:750;color:var(--text)}' +
    '.p00-track{position:relative;height:14px;border-radius:99px;background:var(--v-idle)}' +
    '.p00-track i{display:block;height:100%;width:0;border-radius:99px;background:var(--f,var(--v-done));transition:width .4s ease,background .25s}' +
    '.p00-track::after{content:"";position:absolute;left:44.44%;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--text);border-radius:2px}' +
    '.p00-ruler{position:relative;padding-top:46px;max-width:620px;margin:0 auto}' +
    '.p00-zones{display:flex;gap:3px}' +
    '.p00-zone{flex:1 1 0;min-width:0;height:44px;display:grid;place-items:center;text-align:center;line-height:1.1;border-radius:9px;font:700 clamp(.7rem,2.9vw,.95rem) var(--mono);background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));transition:background .25s,color .25s}' +
    '.p00-edges{position:relative;height:22px;font:600 .72rem var(--mono);color:var(--text-soft)}' +
    '.p00-edges span{position:absolute;top:4px;transform:translateX(-50%);white-space:nowrap}' +
    '.p00-ends{display:flex;justify-content:space-between;font:600 .72rem var(--mono);color:var(--text-soft)}' +
    '.p00-pin{position:absolute;top:28px;width:0;height:0;margin-left:-8px;border:8px solid transparent;border-top:13px solid var(--accent);border-bottom:0;transition:left .4s cubic-bezier(.3,1.1,.4,1)}' +
    '.p00-pintxt{position:absolute;top:2px;transform:translateX(-50%);white-space:nowrap;font:700 .95rem var(--mono);color:var(--text);transition:left .4s cubic-bezier(.3,1.1,.4,1)}' +
    '.p00-chips{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0 0}' +
    '.p00-chip{font:650 .8rem var(--mono);border-radius:10px;padding:5px 10px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));transition:background .25s,color .25s}' +
    '.p00-chip small{display:block;font:500 .7rem var(--sans);opacity:.85}' +
    '.p00-map{display:flex;flex-wrap:wrap;gap:6px;min-height:36px;align-items:center}' +
    '.p00-kv{font:650 .82rem var(--mono);border-radius:9px;padding:4px 9px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));transition:background .25s,color .25s}' +
    '.p00-empty{font:500 .82rem var(--sans);color:var(--text-soft)}' +
    '.p00-fill rect{transition:fill .3s,stroke .3s,opacity .3s}' +
    '.p00-barg{transition:opacity .3s}' +
    '.p00-line{fill:none;stroke:var(--v-idle-line);stroke-width:1.5;rx:6;transition:stroke .3s,stroke-width .3s}' +
    '.p00-line.on{stroke:var(--v-frontier);stroke-width:3}' +
    '.p00-ax{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p00-axl{stroke:var(--border-strong);stroke-width:1}' +
    '@media (prefers-reduced-motion: reduce){.p00-track i,.p00-fill rect,.p00-barg,.p00-line,.p00-pin,.p00-pintxt,.p00-zone{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- shared number helpers ---------- */
var P00 = (function () {
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sup(x) { return String(x).split('').map(function (c) { return SUP[c] || c; }).join(''); }
  function int(x) { return Math.round(x).toLocaleString('en-US'); }
  function log2(x) { return Math.log(x) / Math.LN2; }
  function log10(x) { return Math.log(x) / Math.LN10; }
  function lgFact(n) {
    if (n <= 170) { var s = 0; for (var i = 2; i <= n; i++) s += log10(i); return s; }
    return n * log10(n / Math.E) + 0.5 * log10(2 * Math.PI * n);
  }
  /* each class returns log10(number of steps) for input size n, so 2^n never overflows */
  var CL = {
    '1': { name: 'O(1)', lg: function () { return 0; } },
    'log': { name: 'O(log n)', lg: function (n) { return log10(Math.max(1, Math.ceil(log2(n)))); } },
    'n': { name: 'O(n)', lg: function (n) { return log10(n); } },
    'nlogn': { name: 'O(n log n)', lg: function (n) { return log10(n * Math.max(1, Math.ceil(log2(n)))); } },
    'n2': { name: 'O(n²)', lg: function (n) { return 2 * log10(n); } },
    'n3': { name: 'O(n³)', lg: function (n) { return 3 * log10(n); } },
    '2n': { name: 'O(2ⁿ)', lg: function (n) { return n * log10(2); } },
    'fact': { name: 'O(n!)', lg: lgFact }
  };
  function ops(lg) {
    if (lg < 15) return int(Math.pow(10, lg));
    if (lg < 1000) return 'about 10' + sup(Math.round(lg));
    return 'more than 10' + sup(1000);
  }
  function num(x) { return x < 10 ? String(Math.round(x * 10) / 10) : int(x); }
  /* lgSec = log10(seconds) */
  function time(lgSec) {
    if (lgSec > 17.6) return 'longer than the age of the universe';
    var s = Math.pow(10, lgSec);
    if (s < 1e-6) return 'under 1 microsecond';
    function u(v, unit) { var t = num(v); return t + ' ' + unit + (t === '1' ? '' : 's'); }
    if (s < 1e-3) return u(s * 1e6, 'microsecond');
    if (s < 1) return num(s * 1e3) + ' ms';
    if (s < 60) return num(s) + ' s';
    if (s < 3600) return u(s / 60, 'minute');
    if (s < 86400) return u(s / 3600, 'hour');
    if (s < 31557600) return u(s / 86400, 'day');
    var y = s / 31557600;
    if (y < 1e6) return u(y, 'year');
    if (y < 1e9) return num(y / 1e6) + ' million years';
    return num(y / 1e9) + ' billion years';
  }
  /* "200000", "200,000", "1e5", "10^5", "2*10^5", "2 x 10^5" -> number, or null */
  function parseN(str, max) {
    var t = String(str).toLowerCase().replace(/[\s,_]/g, '').replace(/[×x]/g, '*').replace(/^n?(<=|≤|<|=)/, '');
    var m, v = null;
    if (/^\d{1,19}$/.test(t)) v = +t;
    else if ((m = /^(\d+(?:\.\d+)?)e(\d{1,2})$/.exec(t))) v = +m[1] * Math.pow(10, +m[2]);
    else if ((m = /^(?:(\d+(?:\.\d+)?)\*)?10\^(\d{1,2})$/.exec(t))) v = (m[1] ? +m[1] : 1) * Math.pow(10, +m[2]);
    else if ((m = /^2\^(\d{1,2})$/.exec(t))) v = Math.pow(2, +m[1]);
    if (v == null || !isFinite(v)) return null;
    v = Math.round(v);
    if (v < 1 || v > (max || 1e18)) return null;
    return v;
  }
  function nice(n) {
    if (n < 1e6) return int(n);
    var e = Math.floor(log10(n) + 1e-9), mant = n / Math.pow(10, e);
    mant = Math.round(mant * 10) / 10;
    return (mant === 1 ? '' : mant + ' × ') + '10' + sup(e);
  }
  return { sup: sup, int: int, log2: log2, log10: log10, CL: CL, ops: ops, time: time, parseN: parseN, nice: nice, BUDGET: 8 };
})();

/* ---------- 1. Count how often the loop body runs ---------- */
DSA.viz('p00-count', function (body, k) {
  var SHAPES = {
    single: {
      label: 'one loop', max: 12, def: 8,
      code: ['int count = 0;', 'for (int i = 0; i < n; i++) {', '    count++;          // the body', '}'],
      bodyLine: 3,
      formula: function (n) { return ['n', n]; }, big: 'O(n)',
      grow: 'Double n and the count doubles.'
    },
    pairs: {
      label: 'loop in a loop', max: 10, def: 7,
      code: ['int count = 0;', 'for (int i = 0; i < n; i++) {', '  for (int j = i + 1; j < n; j++) {', '    count++;          // pair (i, j)', '  }', '}'],
      bodyLine: 4,
      formula: function (n) { return ['n(n−1)/2', n * (n - 1) / 2]; }, big: 'O(n²)',
      grow: 'Double n and the count grows about 4 times.'
    },
    halve: {
      label: 'halving loop', max: 1000, def: 100,
      code: ['int count = 0;', 'for (int m = n; m > 1; m = m / 2) {', '    count++;          // m gets halved', '}'],
      bodyLine: 3,
      formula: function (n) { return ['floor(log₂ n)', Math.floor(P00.log2(n) + 1e-9)]; }, big: 'O(log n)',
      grow: 'Double n and the count grows by exactly 1.'
    },
    both: {
      label: 'loop × halving', max: 12, def: 8,
      code: ['int count = 0;', 'for (int i = 0; i < n; i++) {', '  for (int m = n; m > 1; m = m / 2) {', '    count++;', '  }', '}'],
      bodyLine: 4,
      formula: function (n) { return ['n × floor(log₂ n)', n * Math.floor(P00.log2(n) + 1e-9)]; }, big: 'O(n log n)',
      grow: 'Double n and the count grows a little more than 2 times.'
    }
  };
  var shape = 'single', n = SHAPES.single.def;
  var svg = k.s('svg', { viewBox: '0 0 340 100', role: 'img', 'aria-label': 'one mark per execution of the loop body', class: 'p00-fill', style: { maxWidth: '480px' } });
  var codeHolder = k.h('div'), code = null, vars = k.vars(), sliderHolder = k.h('div', { style: { flex: '1 1 180px', display: 'flex' } });
  var cells = [];   // cells[idx] = svg group for the idx-th execution of the body

  /* run the real loop; return the list of body executions with the values of its variables */
  function run(sh, nn) {
    var out = [], i, j, m;
    if (sh === 'single') for (i = 0; i < nn; i++) out.push({ i: i });
    else if (sh === 'pairs') for (i = 0; i < nn; i++) for (j = i + 1; j < nn; j++) out.push({ i: i, j: j });
    else if (sh === 'halve') for (m = nn; m > 1; m = Math.floor(m / 2)) out.push({ m: m });
    else for (i = 0; i < nn; i++) for (m = nn; m > 1; m = Math.floor(m / 2)) out.push({ i: i, m: m });
    return out;
  }

  function layout(execs) {
    svg.textContent = ''; cells = [];
    var x0, y0, c, i, g, H;
    function cell(x, y, w, h, txt, dim) {
      var gg = k.s('g', { class: 'g-node' + (dim ? ' s-dim' : '') }, k.s('rect', { x: x + 1.5, y: y + 1.5, width: Math.max(2, w - 3), height: h - 3, rx: 5 }));
      if (txt != null) gg.appendChild(k.s('text', { x: x + w / 2, y: y + h / 2, text: txt, style: { fontSize: '12px' } }));
      svg.appendChild(gg); return gg;
    }
    function lab(x, y, t, anchor) { svg.appendChild(k.s('text', { x: x, y: y, class: 'p00-ax', 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central', text: t })); }
    if (shape === 'single') {
      c = Math.min(36, 324 / n); x0 = (340 - c * n) / 2; H = 84;
      lab(170, 14, 'one square per run of the body: i = 0 … ' + (n - 1));
      for (i = 0; i < n; i++) cells.push(cell(x0 + i * c, 30, c, 36, i));
    } else if (shape === 'pairs') {
      c = Math.min(28, 270 / n); x0 = (340 - c * n) / 2 + 14; y0 = 42; H = y0 + c * n + 8;
      lab(x0 + c * n / 2, 10, 'j (inner loop)');
      for (i = 0; i < n; i++) { lab(x0 + i * c + c / 2, 30, i); lab(x0 - 10, y0 + i * c + c / 2, i, 'end'); }
      lab(x0 - 30, y0 + c * n / 2, 'i', 'end');
      var at = {};
      execs.forEach(function (e, idx) { at[e.i + ',' + e.j] = idx; });
      for (i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        g = cell(x0 + j * c, y0 + i * c, c, c, null, !((i + ',' + j) in at));
        if ((i + ',' + j) in at) cells[at[i + ',' + j]] = g;
      }
    } else if (shape === 'halve') {
      H = 34 + (execs.length + 1) * 26 + 6;
      lab(54, 14, 'm', 'end'); lab(60, 14, 'how much of n is left', 'start');
      execs.concat([{ m: execs.length ? Math.floor(execs[execs.length - 1].m / 2) : n, stop: true }]).forEach(function (e, idx) {
        var w = Math.max(4, 272 * e.m / n), y = 30 + idx * 26;
        lab(54, y + 12, P00.int(e.m), 'end');
        g = k.s('g', { class: 'g-node p00-barg' + (e.stop ? ' s-dim' : '') }, k.s('rect', { x: 60, y: y + 2, width: w, height: 20, rx: 5 }));
        svg.appendChild(g);
        if (e.stop) { g.stop = true; cells.stopBar = g; } else cells.push(g);
      });
    } else {
      var L = execs.length ? execs.length / n : 0, cw = 52, ch = Math.min(24, 250 / n);
      x0 = (340 - cw * Math.max(L, 1)) / 2 + 12; y0 = 42; H = y0 + ch * n + 8;
      lab(x0 + cw * Math.max(L, 1) / 2, 10, L ? 'm (inner loop halves it)' : 'the inner loop never runs when n = 1');
      for (var q = 0; q < L; q++) lab(x0 + q * cw + cw / 2, 30, execs[q].m);
      for (i = 0; i < n; i++) lab(x0 - 10, y0 + i * ch + ch / 2, i, 'end');
      lab(x0 - 34, y0 + ch * n / 2, 'i', 'end');
      execs.forEach(function (e, idx) { cells.push(cell(x0 + (idx % L) * cw, y0 + e.i * ch, cw, ch, null)); });
    }
    svg.setAttribute('viewBox', '0 0 340 ' + Math.ceil(H));
  }

  function build() {
    var S = SHAPES[shape], execs = run(shape, n), f = [], fm = S.formula(n);
    layout(execs);
    var intro = {
      single: 'The body is the line <b>count++</b>. The loop runs it once for each value of i from 0 to ' + (n - 1) + '.',
      pairs: 'The outer loop picks i. The inner loop then visits every j after i. Each grey square that can light up is one pair (i, j) with i &lt; j.',
      halve: 'm starts at n = ' + P00.int(n) + '. Each time round, m is cut in half (rounded down). The loop stops when m reaches 1.',
      both: 'The outer loop runs n = ' + n + ' times. Each time, the inner loop halves m from ' + n + ' down to 1.'
    }[shape];
    f.push({ count: 0, cur: -1, line: 1, note: intro });
    execs.forEach(function (e, idx) {
      var c = idx + 1, note;
      if (shape === 'single') note = 'i = ' + e.i + '. The body runs once more, so count becomes <b>' + c + '</b>.';
      else if (shape === 'pairs') note = 'i = ' + e.i + ', j = ' + e.j + '. Pair (' + e.i + ', ' + e.j + ') is visited, so count becomes <b>' + c + '</b>. Row i = ' + e.i + ' holds ' + (n - 1 - e.i) + ' pair' + (n - 1 - e.i === 1 ? '' : 's') + ', one fewer than the row above.';
      else if (shape === 'halve') note = 'm = ' + P00.int(e.m) + ' is bigger than 1, so the body runs: count becomes <b>' + c + '</b>. Then m becomes ' + P00.int(e.m) + ' / 2 = ' + P00.int(Math.floor(e.m / 2)) + '.';
      else note = 'i = ' + e.i + ', m = ' + e.m + '. The body runs, count becomes <b>' + c + '</b>. Every row has the same ' + (execs.length / n) + ' squares because m always starts again at ' + n + '.';
      f.push({ count: c, cur: idx, line: S.bodyLine, note: note });
    });
    var total = execs.length;
    f.push({ count: total, cur: -1, line: 2, stop: true, note: {
      single: 'i has reached ' + n + ', so the test i &lt; n fails and the loop ends.',
      pairs: 'i has reached ' + n + ', so the outer loop ends. The squares that stayed dim are the pairs with j ≤ i, which the code never visits.',
      halve: 'm is now ' + (total ? Math.floor(execs[total - 1].m / 2) : n) + ', so the test m &gt; 1 fails and the loop ends.',
      both: 'i has reached ' + n + ', so the outer loop ends.'
    }[shape] });
    var dbl = run(shape, n * 2).length;
    f.push({ count: total, cur: -1, line: null, stop: true, fin: true, note: 'For n = ' + P00.int(n) + ' the body ran <b>' + P00.int(total) + '</b> times, which matches ' + fm[0] + ' = ' + P00.int(fm[1]) + '. With n = ' + P00.int(n * 2) + ' it would run ' + P00.int(dbl) + ' times. ' + S.grow + ' That growth pattern is called <b>' + S.big + '</b>.' });
    return f;
  }

  function draw(fr) {
    var S = SHAPES[shape];
    cells.forEach(function (g, idx) {
      if (!g) return;
      var st = idx === fr.cur ? 'active' : idx < fr.count ? 'done' : null;
      if (shape === 'halve') { g.style.opacity = idx < fr.count || idx === fr.cur ? 1 : 0.12; }
      g.setAttribute('class', 'g-node' + (shape === 'halve' ? ' p00-barg' : '') + (st ? ' s-' + st : ''));
    });
    if (cells.stopBar) cells.stopBar.style.opacity = fr.stop ? 0.45 : 0.08;
    var fm = S.formula(n), v = { n: P00.int(n), count: fr.count };
    v[fm[0]] = P00.int(fm[1]);
    vars.set(v);
    code.line(fr.line);
  }

  function setShape(v) {
    shape = v; var S = SHAPES[v]; n = S.def;
    code = k.code(S.code.join('\n')); codeHolder.textContent = ''; codeHolder.appendChild(code.el);
    var sl = k.slider({ label: 'n =', name: 'n', min: 1, max: S.max, value: n, width: 180, on: function (x) { n = x; player.set(build()); },
      help: 'The input size. Raise it by one and count the new cells: one loop gains 1 cell, a loop in a loop gains a whole new row, and the halving loop gains 1 cell only when n doubles. How fast the count grows with n is what Big-O describes.' });
    sliderHolder.textContent = ''; sliderHolder.appendChild(sl);
    if (player) player.set(build());
  }
  var player = null;
  body.appendChild(k.tools(
    k.seg(Object.keys(SHAPES).map(function (id) { return [id, SHAPES[id].label]; }), shape, setShape, { name: 'Loop shape',
      help: 'Picks the code to count. Each cell in the picture is one run of the loop body. <b>one loop</b> runs it n times, <b>loop in a loop</b> about n²/2 times, <b>halving loop</b> about log₂ n times, because m is cut in half each round, and <b>loop × halving</b> n × log₂ n times.' }),
    sliderHolder));
  body.appendChild(k.split(k.h('div', k.stage(svg), vars.el), codeHolder));
  body.appendChild(k.legend([['active', 'the run happening now'], ['done', 'already counted'], ['', 'not yet, or never visited (dim)']]));
  setShape(shape);
  player = k.player({ frames: build(), draw: draw, interval: 650 });
});

/* ---------- 2. Growth explorer: one n, six growth classes, one log scale ---------- */
DSA.viz('p00-growth', function (body, k) {
  var STEPS = [1, 2, 5, 10, 20, 30, 40, 50, 60, 100, 200, 500, 1000, 5000, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
  var ids = ['1', 'log', 'n', 'nlogn', 'n2', '2n'], n = 1000, rows = {};
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var list = k.h('div');
  list.appendChild(k.h('div', { class: 'p00-scale' }, k.h('span', { text: '1 step' }), k.h('span', { class: 'mid', text: '10⁸ steps ≈ 1 second' }), k.h('span', { class: 'hi', text: '10¹⁸' })));
  ids.forEach(function (id) {
    var bar = k.h('i'), opsEl = k.h('span', { class: 'ops' }), tm = k.h('span', { class: 'tm' });
    var track = k.h('div', { class: 'p00-track' }, bar);
    list.appendChild(k.h('div', { class: 'p00-gr' }, k.h('div', { class: 'top' }, k.h('b', { text: P00.CL[id].name }), opsEl, tm), track));
    rows[id] = { bar: bar, ops: opsEl, tm: tm, track: track };
  });

  function render() {
    var best = null, firstBad = null;
    ids.forEach(function (id) {
      var lg = P00.CL[id].lg(n), r = rows[id];
      var state = lg <= P00.BUDGET ? 'done' : lg <= P00.BUDGET + 1 ? 'compare' : 'bad';
      r.bar.style.width = k.clamp(lg / 18 * 100, 1.5, 100) + '%';
      r.track.className = 'p00-track s-' + state;
      r.ops.textContent = P00.ops(lg) + (lg === 0 ? ' step' : ' steps');
      r.tm.textContent = P00.time(lg - P00.BUDGET);
      if (state === 'done') best = id; else if (!firstBad) firstBad = { id: id, lg: lg };
    });
    var t = 'With n = <b>' + P00.nice(n) + '</b>, the fastest-growing class that still finishes inside one second is <b>' + P00.CL[best].name + '</b>.';
    if (firstBad) t += ' ' + P00.CL[firstBad.id].name + ' needs ' + P00.ops(firstBad.lg) + ' steps: ' + P00.time(firstBad.lg - P00.BUDGET) + '.';
    else t += ' At this size every class fits, so the choice of algorithm hardly matters yet.';
    note.firstChild.innerHTML = t;
  }
  function nearest(v) { var bi = 0; STEPS.forEach(function (s, i) { if (Math.abs(P00.log10(s) - P00.log10(v)) < Math.abs(P00.log10(STEPS[bi]) - P00.log10(v))) bi = i; }); return bi; }
  var slider = k.slider({ label: 'n =', name: 'n', min: 0, max: STEPS.length - 1, value: nearest(n), width: 200, fmt: function (i) { return P00.nice(STEPS[i]); },
    on: function (i) { n = STEPS[i]; render(); },
    help: 'The input size, from 1 to 10⁹. Slide right and the 2ⁿ and n² bars cross the black one-second line long before n log n and n do, because each extra item multiplies their step count instead of adding to it.' });
  body.appendChild(k.tools(slider));
  body.appendChild(list);
  body.appendChild(k.legend([['done', 'fits in 1 second'], ['compare', '1 to 10 seconds'], ['bad', 'too slow']]));
  body.appendChild(note);
  render();
});

/* ---------- 3. Budget ruler: from the constraint to the growth class to aim for ---------- */
DSA.viz('p00-budget', function (body, k) {
  var ORDER = ['fact', '2n', 'n3', 'n2', 'nlogn', 'n', 'log'];
  var SHORT = { fact: 'n!', '2n': '2ⁿ', n3: 'n³', n2: 'n²', nlogn: 'n log n', n: 'n', log: 'log n' };
  var TOOLS = {
    fact: 'trying every ordering of the items (permutations) with backtracking',
    '2n': 'trying every subset: backtracking, or dynamic programming over bitmasks',
    n3: 'three nested loops, such as dynamic programming over intervals or all-pairs shortest paths',
    n2: 'two nested loops, or a dynamic programming table over pairs of positions',
    nlogn: 'sorting, a heap, a balanced tree, or a binary search inside one loop',
    n: 'one or two passes with a hash map, two pointers, a sliding window or prefix sums',
    log: 'a formula or a binary search over the answer. You cannot even loop from 1 to n'
  };
  /* largest n for which each class stays within 10^8 steps (found by running the model, not typed in) */
  var limit = {};
  ORDER.forEach(function (id) {
    if (id === 'log') { limit[id] = Infinity; return; }
    var lo = 1, hi = 1e9, guard = 0;
    while (hi - lo > 1 && guard++ < 80) { var mid = Math.floor((lo + hi) / 2); if (P00.CL[id].lg(mid) <= P00.BUDGET + 1e-9) lo = mid; else hi = mid; }
    limit[id] = Math.floor(lo);
  });
  function zoneOf(n) { for (var i = 0; i < ORDER.length; i++) if (n <= limit[ORDER[i]]) return i; return ORDER.length - 1; }
  function edgeLabel(v) { if (v < 1000) return String(v); var e = Math.round(P00.log10(v)); var mant = v / Math.pow(10, e); if (mant < 0.95 || mant > 1.05) { e = Math.floor(P00.log10(v)); return Math.round(v / Math.pow(10, e)) + '·10' + P00.sup(e); } return '10' + P00.sup(e); }

  var n = 200000, NZ = ORDER.length;
  var zones = ORDER.map(function (id) { return k.h('div', { class: 'p00-zone', text: SHORT[id] }); });
  var edges = k.h('div', { class: 'p00-edges' }, ORDER.slice(0, NZ - 1).map(function (id, i) {
    return k.h('span', { text: edgeLabel(limit[id]), style: { left: (i + 1) / NZ * 100 + '%' } });
  }));
  var pin = k.h('div', { class: 'p00-pin' }), pinTxt = k.h('div', { class: 'p00-pintxt' });
  var ruler = k.h('div', { class: 'p00-ruler', role: 'img', 'aria-label': 'ruler from small n to huge n, split into zones by the slowest growth class that fits in one second' },
    pinTxt, pin, k.h('div', { class: 'p00-zones' }, zones), edges,
    k.h('div', { class: 'p00-ends' }, k.h('span', { text: 'n = 1' }), k.h('span', { text: 'bigger n →' })));
  var chips = k.h('div', { class: 'p00-chips' }), chipEls = {};
  ORDER.slice().reverse().forEach(function (id) {
    var small = k.h('small');
    chipEls[id] = { el: k.h('span', { class: 'p00-chip' }, P00.CL[id].name, small), small: small };
    chips.appendChild(chipEls[id].el);
  });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));

  function render() {
    var z = zoneOf(n), id = ORDER[z];
    var lo = z === 0 ? 1 : limit[ORDER[z - 1]], hi = z === ORDER.length - 1 ? 1e18 : limit[id];
    var frac = hi <= lo ? 0.5 : k.clamp((P00.log10(n) - P00.log10(lo)) / (P00.log10(hi) - P00.log10(lo)), 0.06, 0.94);
    var x = (z + frac) / NZ * 100;
    pin.style.left = x + '%';
    pinTxt.style.left = k.clamp(x, 22, 78) + '%';
    pinTxt.textContent = 'n = ' + P00.nice(n);
    zones.forEach(function (g, i) { g.className = 'p00-zone ' + (i === z ? 's-done' : i < z ? 's-bad' : 's-frontier'); });
    ORDER.forEach(function (cid) {
      var lg = P00.CL[cid].lg(n), ok = lg <= P00.BUDGET;
      chipEls[cid].el.className = 'p00-chip ' + (cid === id ? 's-done' : ok ? 's-frontier' : 's-bad');
      chipEls[cid].small.textContent = P00.time(lg - P00.BUDGET);
    });
    var t = 'For n up to <b>' + P00.nice(n) + '</b>, the slowest growth that still fits in about one second is <b>' + P00.CL[id].name + '</b>. That usually means ' + TOOLS[id] + '.';
    if (z > 0) { var worse = ORDER[z - 1]; t += ' ' + P00.CL[worse].name + ' is ruled out: it would take ' + P00.time(P00.CL[worse].lg(n) - P00.BUDGET) + '.'; }
    note.firstChild.innerHTML = t;
  }
  function setN(v) { n = v; field.input.value = String(v); field.bad(false); render(); }
  var field = k.input({ label: 'largest n in the constraints', name: 'Largest n', value: '200000', placeholder: 'e.g. 2*10^5', width: 190, on: function (v) {
    var x = P00.parseN(v, 1e18); field.bad(x == null); if (x != null) { n = x; render(); }
  }, help: 'The biggest input the problem allows, as in "n ≤ 2 × 10⁵". Type a bigger n and the pin slides right, towards O(n) and O(log n), because one second holds about 10⁸ steps and a bigger input leaves fewer steps for each item.' });
  var quick = [[10, '10'], [20, '20'], [300, '300'], [5000, '5000'], [1e5, '10⁵'], [1e7, '10⁷'], [1e9, '10⁹']];
  var quickRow = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, quick.map(function (q) {
    return k.button(q[1], function () { setN(q[0]); });
  }));
  k.explain('Size buttons', 'Common limits from real problems, one tap each. n = 20 still allows 2ⁿ (try every subset), 5000 allows n², 10⁵ needs n log n, and 10⁹ leaves only log n, because the step budget stays at 10⁸ while n grows.', quickRow);
  body.appendChild(k.tools(field, quickRow));
  body.appendChild(k.stage(ruler));
  body.appendChild(k.legend([['done', 'aim here: slowest class that fits'], ['frontier', 'faster classes also fit'], ['bad', 'too slow for this n']]));
  body.appendChild(k.label('Time each class would take at 10⁸ steps per second'));
  body.appendChild(chips);
  body.appendChild(note);
  render();
});

/* ---------- 4. Two Sum: remember what you have seen instead of looking again ---------- */
DSA.viz('p00-twosum', function (body, k) {
  var nums = [8, 3, 11, 5, 2, 7, 15], target = 9;
  var tape = k.tape({ ptrRows: 1 });
  var mapEl = k.h('div', { class: 'p00-map' });
  var vars = k.vars();

  function bruteChecks() {
    var c = 0;
    for (var i = 0; i < nums.length; i++) for (var j = i + 1; j < nums.length; j++) { c++; if (nums[i] + nums[j] === target) return c; }
    return c;
  }
  function build() {
    var f = [], seen = [], lookups = 0, brute = bruteChecks(), ans = null;
    function find(v) { for (var q = 0; q < seen.length; q++) if (seen[q][0] === v) return q; return -1; }
    function snap(o) { o.seen = seen.map(function (e) { return e.slice(); }); o.lookups = lookups; o.brute = brute; f.push(o); }
    snap({ i: -1, note: 'Goal: two numbers that add up to <b>' + target + '</b>. The map is empty. It will hold every number already passed, with its index.' });
    for (var i = 0; i < nums.length; i++) {
      var need = target - nums[i]; lookups++;
      var hit = find(need);
      if (hit >= 0) {
        ans = [seen[hit][1], i];
        snap({ i: i, need: need, hit: hit, ans: ans, note: 'nums[' + i + '] = ' + nums[i] + ' needs a partner of ' + target + ' − ' + nums[i] + ' = <b>' + need + '</b>. The map has ' + need + ', stored from index ' + ans[0] + '. One lookup found it, so the answer is [' + ans[0] + ', ' + i + '].' });
        break;
      }
      snap({ i: i, need: need, hit: -1, note: 'nums[' + i + '] = ' + nums[i] + ' needs a partner of ' + target + ' − ' + nums[i] + ' = <b>' + need + '</b>. One lookup: the map does not have ' + need + ' yet.' });
      var old = find(nums[i]);
      if (old >= 0) seen[old][1] = i; else seen.push([nums[i], i]);
      snap({ i: i, need: need, hit: -1, put: find(nums[i]), note: 'Store ' + nums[i] + ' → ' + i + ' in the map. If a later number needs ' + nums[i] + ', it will find it in one step instead of scanning back.' });
    }
    snap({ i: ans ? ans[1] : nums.length, ans: ans, fin: true, hit: ans ? find(nums[ans[0]]) : -1,
      note: ans ? 'Done with <b>' + lookups + '</b> map lookup' + (lookups === 1 ? '' : 's') + ' and up to ' + seen.length + ' stored entries. Checking every pair would have needed ' + brute + ' comparison' + (brute === 1 ? '' : 's') + ' on this input. The map costs memory and saves the inner loop.'
                : 'No two numbers add up to ' + target + '. The map version still made only ' + lookups + ' lookups, one per number. Checking every pair needed ' + brute + ' comparisons to learn the same thing.' });
    return f;
  }
  function draw(fr) {
    tape.set({
      items: nums,
      cls: nums.map(function (_, p) {
        if (fr.ans && (p === fr.ans[0] || p === fr.ans[1])) return 'done';
        if (p === fr.i) return 'active';
        return p < fr.i || (fr.fin && !fr.ans) ? 'frontier' : null;
      }),
      ptrs: fr.i >= 0 && fr.i < nums.length ? { i: fr.i } : {}
    });
    mapEl.textContent = '';
    if (!fr.seen.length) mapEl.appendChild(k.h('span', { class: 'p00-empty', text: 'empty' }));
    fr.seen.forEach(function (e, q) {
      var st = fr.hit === q ? 'done' : fr.put === q ? 'active' : 'frontier';
      mapEl.appendChild(k.h('span', { class: 'p00-kv s-' + st, text: e[0] + ' → ' + e[1] }));
    });
    var v = { target: target };
    if (fr.need != null) v['need = target − nums[i]'] = fr.need;
    v['map lookups'] = fr.lookups; v['map entries (extra memory)'] = fr.seen.length; v['pair checks without the map'] = fr.brute;
    vars.set(v);
  }
  var inNums = k.input({ label: 'nums (2 to 10 numbers, −99 to 99)', name: 'nums', value: nums.join(' '), width: 230, on: function (v) {
    var a = k.ints(v, { min: -99, max: 99, minLen: 2, maxLen: 10 }); inNums.bad(!a); if (a) { nums = a; player.set(build()); }
  }, help: 'The array, scanned once from left to right. Move the answer pair to the end and "pair checks without the map" climbs much faster than "map lookups", because the map answers "have I seen target − x?" in one step instead of re-checking every earlier number.' });
  var inT = k.input({ label: 'target', name: 'target', value: String(target), width: 80, on: function (v) {
    var a = k.ints(v, { min: -198, max: 198, minLen: 1, maxLen: 1 }); inT.bad(!a); if (a) { target = a[0]; player.set(build()); }
  }, help: 'The sum to find. At each number x the code asks the map for target − x. Pick a target no pair can reach and the scan runs to the end with every number stored: that map is the extra memory you pay for the speed.' });
  body.appendChild(k.tools(inNums, inT));
  body.appendChild(k.stage(tape.el, k.label('the map: number → index where it was seen'), mapEl));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'number being handled'], ['frontier', 'already passed, remembered in the map'], ['done', 'the answer pair']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 5. A growing array: what one append costs, and what appends cost on average ---------- */
DSA.viz('p00-dynarray', function (body, k) {
  var MAXN = 48, COLS = 16, CW = 20, X0 = 5;
  var RULES = {
    dbl: { label: 'double (×2)', next: function (c) { return c * 2; }, say: 'twice the old capacity' },
    half: { label: '×1.5 (Java)', next: function (c) { return c + Math.max(1, c >> 1); }, say: 'the old capacity plus half of it' },
    add: { label: '+2 slots', next: function (c) { return c + 2; }, say: 'the old capacity plus 2' }
  };
  var rule = 'dbl', size, cap, costs, total, lastCopied, lastNote;

  var slots = k.s('svg', { viewBox: '0 0 330 28', role: 'img', 'aria-label': 'the backing array: filled and free slots', class: 'p00-fill', style: { maxWidth: '480px' } });
  var rects = [];
  for (var q = 0; q < 64; q++) {
    var r = k.s('g', { class: 'g-node' }, k.s('rect', { x: X0 + (q % COLS) * CW + 1.5, y: 4 + Math.floor(q / COLS) * CW + 1.5, width: CW - 3, height: CW - 3, rx: 4 }));
    slots.appendChild(r); rects.push(r);
  }
  var chart = k.s('svg', { viewBox: '0 0 330 190', role: 'img', 'aria-label': 'cost of each append, with the running average', style: { maxWidth: '480px' } });
  var gBars = k.s('g'), avgLine = k.s('line', { x1: 30, x2: 324, stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-dasharray': '6 5', class: 'viz-glide' });
  var avgTxt = k.s('text', { x: 324, 'text-anchor': 'end', style: { font: '700 12.5px var(--mono)', fill: 'var(--accent-ink)', paintOrder: 'stroke', stroke: 'var(--v-stage)', strokeWidth: '5px' } });
  var BASE = 160, TOP = 14, YMAX = 48, BW = 288 / MAXN;
  function y(v) { return BASE - (BASE - TOP) * Math.min(v, YMAX) / YMAX; }
  [0, 16, 32, 48].forEach(function (v) {
    chart.appendChild(k.s('line', { x1: 30, x2: 324, y1: y(v), y2: y(v), class: 'p00-axl', 'stroke-dasharray': v ? '2 4' : null }));
    chart.appendChild(k.s('text', { x: 25, y: y(v), class: 'p00-ax', 'text-anchor': 'end', 'dominant-baseline': 'central', text: v }));
  });
  chart.appendChild(k.s('text', { x: 177, y: 180, class: 'p00-ax', 'text-anchor': 'middle', text: 'append number (1 to ' + MAXN + ') →' }));
  chart.appendChild(gBars); chart.appendChild(avgLine); chart.appendChild(avgTxt);
  var vars = k.vars(), note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var slotLabel = k.label('');

  function reset() {
    size = 0; cap = 2; costs = []; total = 0; lastCopied = 0;
    lastNote = 'The array starts with room for 2 items. Press <b>Append 1</b> and watch what happens when it is full. Bars show the work for each append: 1 write, plus 1 copy for every item that had to move.';
    render();
  }
  function append() {
    if (size >= MAXN) return false;
    var copied = 0, oldCap = cap;
    if (size === cap) { copied = size; cap = RULES[rule].next(cap); }
    size++; costs.push(copied); total += copied + 1; lastCopied = copied;
    lastNote = copied
      ? 'Append ' + size + ': the array was <b>full</b> at ' + oldCap + '. A new array of ' + cap + ' slots was allocated (' + RULES[rule].say + '), all ' + copied + ' items were copied across, then the new item was written. Cost: ' + copied + ' + 1 = <b>' + (copied + 1) + '</b> steps.'
      : 'Append ' + size + ': there was a free slot, so the item was written straight in. Cost: <b>1</b> step. ' + (cap - size) + ' free slot' + (cap - size === 1 ? '' : 's') + ' left before the next copy.';
    if (size === MAXN) lastNote += ' That is all ' + MAXN + ' appends: ' + total + ' steps in total, an average of <b>' + (total / size).toFixed(2) + '</b> each. Press Reset and compare another growth rule.';
    return true;
  }
  function render() {
    slots.setAttribute('viewBox', '0 0 330 ' + (8 + Math.ceil(cap / COLS) * CW));
    rects.forEach(function (g, i) {
      var st = i >= cap ? null : i === size - 1 && size ? 'active' : i < size ? (lastCopied && i < lastCopied ? 'compare' : 'frontier') : null;
      g.setAttribute('class', 'g-node' + (st ? ' s-' + st : ''));
      g.style.opacity = i >= cap ? 0 : i < size ? 1 : 0.45;
    });
    slotLabel.textContent = 'The backing array: ' + size + ' item' + (size === 1 ? '' : 's') + ' in ' + cap + ' slots';
    gBars.textContent = '';
    costs.forEach(function (c, i) {
      var x = 33 + i * BW;
      if (c) gBars.appendChild(k.s('rect', { x: x + 0.8, y: y(c + 1), width: BW - 1.6, height: y(1) - y(c + 1), rx: 2, fill: 'var(--v-compare)' }));
      gBars.appendChild(k.s('rect', { x: x + 0.8, y: y(1), width: BW - 1.6, height: BASE - y(1), fill: 'var(--v-done)' }));
    });
    var avg = size ? total / size : 0;
    avgLine.setAttribute('y1', y(avg)); avgLine.setAttribute('y2', y(avg));
    avgLine.style.opacity = size ? 1 : 0;
    avgTxt.setAttribute('y', Math.max(12, y(avg) - 8));
    avgTxt.textContent = size ? 'average ' + avg.toFixed(2) + ' per append' : '';
    vars.set({ size: size, capacity: cap, 'copies on last append': lastCopied, 'total steps': total, 'average per append': size ? avg.toFixed(2) : '0' });
    note.firstChild.innerHTML = lastNote;
    b1.disabled = bAll.disabled = size >= MAXN;
  }
  var b1 = k.button('Append 1', function () { append(); render(); }, 'primary',
    'Adds one item. Most appends cost 1 step. When the array is full, this append also copies every stored item into a bigger array, and a tall bar appears.');
  var bAll = k.button('Fill to ' + MAXN, function () { while (append()) { /* run to the end */ } render(); }, null,
    'Appends until there are ' + MAXN + ' items, so you see the whole bar chart at once. Read the dashed average line at the end and compare it between growth rules.');
  body.appendChild(k.tools(
    k.seg(Object.keys(RULES).map(function (id) { return [id, RULES[id].label]; }), rule, function (v) { rule = v; reset(); }, { name: 'Growth rule',
      help: 'How much bigger the new array is when the old one is full. With <b>double</b> or <b>×1.5</b> the copies get rarer as the array grows, so the dashed average settles near 2 to 4 steps: O(1) amortized. With <b>+2 slots</b> a long copy comes every other append, so the average keeps climbing: O(n) per append.' }),
    b1, bAll, k.button('Reset', function () { reset(); })));
  body.appendChild(slotLabel);
  body.appendChild(k.stage(slots));
  body.appendChild(k.label('Steps spent on each append'));
  body.appendChild(k.stage(chart));
  body.appendChild(k.legend([['active', 'item just written'], ['compare', 'copied on this append'], ['frontier', 'stored earlier'], ['done', 'the 1 write every append pays']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  reset();
});

/* ---------- 6. Same 16 reads, two layouts: count the cache-line loads ---------- */
DSA.viz('p00-cache', function (body, k) {
  var ROWS = 6, COLS = 8, N = 16, CACHE = 2, MISS = 100;
  var CW = 36, CH = 28, X0 = 48, Y0 = 6;
  var mode = 'array', rnd = k.rng(11), place = [];
  var svg = k.s('svg', { viewBox: '0 0 340 ' + (Y0 * 2 + ROWS * (CH + 4)), role: 'img', 'aria-label': 'memory drawn as six cache lines of eight slots', class: 'p00-fill', style: { maxWidth: '480px' } });
  var mid = 'p00ar' + Math.floor(Math.random() * 1e6);
  svg.appendChild(k.s('defs', k.s('marker', { id: mid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--v-active)' }))));
  var lines = [], cellEls = [];
  for (var r = 0; r < ROWS; r++) {
    var yy = Y0 + r * (CH + 4);
    svg.appendChild(k.s('text', { x: 43, y: yy + CH / 2, class: 'p00-ax', 'text-anchor': 'end', 'dominant-baseline': 'central', text: 'line ' + r }));
    for (var c = 0; c < COLS; c++) {
      var t = k.s('text', { x: X0 + c * CW + CW / 2, y: yy + CH / 2, style: { fontSize: '12.5px' } });
      var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: X0 + c * CW + 2.5, y: yy + 3, width: CW - 5, height: CH - 6, rx: 5 }), t);
      g.txt = t; svg.appendChild(g); cellEls.push(g);
    }
    var ln = k.s('rect', { x: X0 - 1, y: yy - 1, width: COLS * CW + 2, height: CH + 2, rx: 8, class: 'p00-line' });
    svg.appendChild(ln); lines.push(ln);
  }
  var hop = k.s('path', { class: 'g-edge s-active', 'marker-end': 'url(#' + mid + ')' });
  svg.appendChild(hop);
  var vars = k.vars();
  function xy(cell) { return { x: X0 + (cell % COLS) * CW + CW / 2, y: Y0 + Math.floor(cell / COLS) * (CH + 4) + CH / 2 }; }

  function layoutCells() {
    var i;
    if (mode === 'array') { place = []; for (i = 0; i < N; i++) place.push(COLS + i); }
    else {
      var all = []; for (i = 0; i < ROWS * COLS; i++) all.push(i);
      for (i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = all[i]; all[i] = all[j]; all[j] = tmp; }
      place = all.slice(0, N);
    }
  }
  function build() {
    var f = [], cache = [], loads = 0, hits = 0;
    var what = mode === 'array' ? 'The 16 items of an array sit side by side, so they fill exactly two lines.' : 'The 16 nodes of a linked list were allocated at different times, so they are scattered. Each node stores the address of the next one.';
    f.push({ at: -1, cache: [], loads: 0, hits: 0, note: what + ' The CPU can only read from a line it has already loaded into its cache. This model keeps the ' + CACHE + ' most recent lines.' });
    for (var i = 0; i < N; i++) {
      var line = Math.floor(place[i] / COLS), p = cache.indexOf(line), note;
      if (p >= 0) {
        cache.splice(p, 1); cache.push(line); hits++;
        note = 'Item ' + i + ' is on line ' + line + ', which is already in the cache. A fast read: about 1 time unit.';
      } else {
        var out = null; cache.push(line); if (cache.length > CACHE) out = cache.shift(); loads++;
        note = 'Item ' + i + ' is on line ' + line + ', which is <b>not</b> in the cache. The CPU waits while the whole line is fetched from main memory: about ' + MISS + ' time units.' + (out != null ? ' Line ' + out + ' is pushed out to make room.' : '');
      }
      f.push({ at: i, cache: cache.slice(), loads: loads, hits: hits, miss: p < 0, note: note });
    }
    var cost = hits + loads * MISS;
    f.push({ at: N, cache: cache.slice(), loads: loads, hits: hits, fin: true, note: 'All 16 items read. Both layouts did 16 reads, which is O(n). This one needed <b>' + loads + '</b> line load' + (loads === 1 ? '' : 's') + ', for a model time of ' + hits + ' × 1 + ' + loads + ' × ' + MISS + ' = <b>' + cost + '</b>. ' + (mode === 'array' ? 'Switch to the linked list and compare.' : 'The array needed only 2 loads, for a model time of 214.') });
    return f;
  }
  function draw(fr) {
    var where = {};
    place.forEach(function (cell, i) { where[cell] = i; });
    cellEls.forEach(function (g, cell) {
      var i = where[cell];
      if (i == null) { g.setAttribute('class', 'g-node s-dim'); g.txt.textContent = ''; return; }
      g.txt.textContent = i;
      g.setAttribute('class', 'g-node' + (i === fr.at ? (fr.miss ? ' s-bad' : ' s-active') : i < fr.at ? ' s-done' : ''));
    });
    lines.forEach(function (ln, rr) { ln.setAttribute('class', 'p00-line' + (fr.cache.indexOf(rr) >= 0 ? ' on' : '')); });
    var a = fr.at >= 0 && fr.at < N - 1 ? xy(place[fr.at]) : null, b = a ? xy(place[fr.at + 1]) : null;
    var dx = a ? b.x - a.x : 0, dy = a ? b.y - a.y : 0, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (a && d > CW + 2) {
      var sx = a.x + dx / d * 10, sy = a.y + dy / d * 10, ex = b.x - dx / d * 13, ey = b.y - dy / d * 13, bend = Math.min(28, d * 0.18);
      hop.setAttribute('d', 'M' + sx + ',' + sy + ' Q' + ((sx + ex) / 2 - dy / d * bend) + ',' + ((sy + ey) / 2 + dx / d * bend) + ' ' + ex + ',' + ey);
      hop.style.opacity = 1;
    } else hop.style.opacity = 0;
    vars.set({ 'items read': Math.max(0, Math.min(fr.at + 1, N)), 'fast reads': fr.hits, 'line loads': fr.loads, 'model time': fr.hits + fr.loads * MISS });
  }
  body.appendChild(k.tools(
    k.seg([['array', 'array'], ['list', 'linked list']], mode, function (v) { mode = v; layoutCells(); player.set(build()); }, { name: 'Layout',
      help: 'Where the 16 items sit in memory. In the <b>array</b> they are side by side, so one line load brings in 8 items and the next 7 reads are fast. In the <b>linked list</b> each node is at a scattered address, so most reads load a new line. Both do 16 reads: compare the "line loads" chip.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'fast read (line already cached)'], ['bad', 'slow read (line had to be loaded)'], ['done', 'already read'], ['frontier', 'outline: line is in the cache']]));
  layoutCells();
  var player = k.player({ frames: build(), draw: draw, interval: 800 });
});
