/* Widgets for pages/45-advanced-range-queries.html
   p45-sqrt      square-root decomposition: a range sum or range add touches two partial blocks cell by cell
                 and every full block in one step (block tags for adds); block size slider
   p45-cost      cost of one query and one update against block size, on log-log axes, for two block designs
   p45-mo        Mo's algorithm: the L/R window walking through queries in three orders, with the query plane
   p45-offline   distinct values in a range, offline: sweep r, keep a 1 at the last copy of each value
   p45-compress  coordinate compression: values to ranks, with and without removing duplicates, and lowerBound
   p45-pst       persistent segment tree: each insert copies one path; k-th smallest from two versions
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (document.getElementById('p45-style')) return;
  var st = document.createElement('style');
  st.id = 'p45-style';
  st.textContent =
    '.p45-c rect{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.2;transition:fill .3s,stroke .3s}' +
    '.p45-c text{fill:var(--i,var(--v-idle-ink));font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p45-c.s-dim{opacity:.35}' +
    '.p45-lab{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p45-lab.mid{text-anchor:middle}.p45-lab.end{text-anchor:end}' +
    '.p45-br{stroke:var(--text-soft);stroke-width:1.4;fill:none}' +
    '.p45-win{stroke:var(--accent);stroke-width:2;fill:none;stroke-dasharray:5 4}' +
    '.p45-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p45-axis{stroke:var(--text-soft);stroke-width:1.3}' +
    '.p45-band{fill:var(--v-gridline);opacity:.55}' +
    '.p45-curve{fill:none;stroke-width:2.6}' +
    '.p45-err{color:var(--red);font-size:.85rem;min-height:0}' +
    '.p45-muted{color:var(--text-soft);font-size:.84rem;margin:8px 2px 0}' +
    '@media (prefers-reduced-motion: reduce){.p45-c rect{transition:none}}';
  document.head.appendChild(st);
})();

function p45ord(n) { var t = n % 100, s = (t > 10 && t < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'; return n + s; }
function p45narrow() { return (window.innerWidth || 1000) < 560; }

/* one SVG cell: <g class="p45-c s-…"><rect/><text/></g> */
function p45cell(k, x, y, w, h, txt) {
  var t = k.s('text', { x: x + w / 2, y: y + h / 2, text: txt });
  var g = k.s('g', { class: 'p45-c' }, k.s('rect', { x: x, y: y, width: w, height: h, rx: 5 }), t);
  g.txt = t;
  g.state = function (s) { g.setAttribute('class', 'p45-c' + (s ? ' ' + String(s).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : '')); };
  return g;
}

/* "2-7 0 4, 3-9" -> [[2,7],[0,4],[3,9]]; null if malformed */
function p45pairs(str, n, maxQ) {
  var nums = String(str).split(/[^0-9]+/).filter(Boolean).map(Number);
  if (nums.length < 2 || nums.length % 2 || nums.length / 2 > maxQ) return null;
  var out = [];
  for (var i = 0; i < nums.length; i += 2) {
    var l = Math.min(nums[i], nums[i + 1]), r = Math.max(nums[i], nums[i + 1]);
    if (r >= n) return null;
    out.push([l, r]);
  }
  return out;
}

/* ---------- 1. Square-root decomposition: blocks, partial cells, block tags ---------- */
DSA.viz('p45-sqrt', function (body, k) {
  var W = p45narrow() ? 340 : 440, H = 136;
  var typed = [5, 2, 7, 1, 3, 8, 4, 6, 2, 9, 1, 5], B = 3, mode = 'sum', ql = 2, qr = 10, V = 3;   // range add always adds 3
  var S;                                    // committed state { a, tag }
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'array split into blocks' });
  var vars = k.vars();
  var cellEls = [], blockEls = [], tagEls = [], winEl = null, geo = null;

  function nb() { return Math.ceil(S.a.length / B); }
  function sums(a, tag) {
    var s = [];
    for (var b = 0; b < Math.ceil(a.length / B); b++) {
      var t = 0;
      for (var i = b * B; i < Math.min(a.length, (b + 1) * B); i++) t += a[i] + tag[b];
      s.push(t);
    }
    return s;
  }
  function reset() { S = { a: typed.slice(), tag: [] }; for (var b = 0; b < Math.ceil(typed.length / B); b++) S.tag.push(0); }
  function reblock(newB) {                  // push tags into the cells, then cut again
    for (var i = 0; i < S.a.length; i++) S.a[i] += S.tag[Math.floor(i / B)];
    B = newB; S.tag = [];
    for (var b = 0; b < nb(); b++) S.tag.push(0);
  }
  function layout() {
    var n = S.a.length, m = nb(), gap = 6;
    var cw = Math.min(32, (W - 20 - gap * (m - 1)) / n);
    var total = n * cw + gap * (m - 1), x0 = (W - total) / 2;
    geo = { cw: cw, x: function (i) { return x0 + i * cw + Math.floor(i / B) * gap; } };
    svg.textContent = ''; cellEls = []; blockEls = []; tagEls = [];
    for (var b = 0; b < m; b++) {
      var xs = geo.x(b * B), xe = geo.x(Math.min(n, (b + 1) * B) - 1) + cw - 2;
      var bx = p45cell(k, xs, 10, xe - xs, 26, '');
      svg.appendChild(bx); blockEls.push(bx);
      svg.appendChild(k.s('path', { class: 'p45-br', d: 'M' + xs + ',46 v-4 H' + xe + ' v4' }));
      var tg = k.s('text', { class: 'p45-lab mid', x: (xs + xe) / 2, y: 124, text: '' });
      svg.appendChild(tg); tagEls.push(tg);
    }
    for (var i = 0; i < n; i++) {
      var c = p45cell(k, geo.x(i), 54, cw - 2, 30, '');
      svg.appendChild(c); cellEls.push(c);
      svg.appendChild(k.s('text', { class: 'p45-lab mid', x: geo.x(i) + (cw - 2) / 2, y: 100, text: i }));
    }
    winEl = k.s('rect', { class: 'p45-win', y: 49, height: 40, rx: 7 });
    svg.appendChild(winEl);
  }

  function build() {
    var a = S.a.slice(), tag = S.tag.slice(), n = a.length, l = Math.min(ql, n - 1), r = Math.min(qr, n - 1);
    var F = [], acc = 0, cells = 0, blocks = 0, cc = {}, bc = {};
    var bl = Math.floor(l / B), br = Math.floor(r / B);
    function snap(note) { F.push({ a: a.slice(), tag: tag.slice(), cc: k.clone(cc), bc: k.clone(bc), acc: acc, cells: cells, blocks: blocks, l: l, r: r, note: note }); }
    function soft() { Object.keys(cc).forEach(function (i) { if (cc[i] === 'active') cc[i] = 'done'; }); Object.keys(bc).forEach(function (b) { if (bc[b] === 'active') bc[b] = 'done'; }); }
    function partCell(i, why) {
      var b = Math.floor(i / B);
      soft(); cc[i] = 'active'; cells++;
      if (mode === 'sum') {
        acc += a[i] + tag[b];
        snap('Cell ' + i + ' is in block ' + b + ', which the range covers only ' + why + ', so read the cell itself: ' + a[i] + (tag[b] ? ' plus the block tag ' + tag[b] : '') + '. Sum so far: <b>' + acc + '</b>.');
      } else {
        a[i] += V;
        snap('Cell ' + i + ' is in block ' + b + ', which the range covers only ' + why + '. Add ' + V + ' to the cell itself (now ' + a[i] + ') and to its block total.');
      }
    }
    function fullBlock(b) {
      soft(); bc[b] = 'active'; blocks++;
      for (var i = b * B; i < (b + 1) * B; i++) cc[i] = 'frontier';
      if (mode === 'sum') {
        var t = 0; for (i = b * B; i < (b + 1) * B; i++) t += a[i] + tag[b];
        acc += t;
        snap('Block ' + b + ' (cells ' + (b * B) + ' to ' + ((b + 1) * B - 1) + ') lies wholly inside the range. Take its stored total <b>' + t + '</b> in one step instead of reading ' + B + ' cells. Sum so far: <b>' + acc + '</b>.');
      } else {
        tag[b] += V;
        snap('Block ' + b + ' lies wholly inside the range. Do not touch its ' + B + ' cells: add ' + V + ' to its <b>tag</b> (now ' + tag[b] + ') and ' + V + ' × ' + B + ' = ' + (V * B) + ' to its total. A cell\'s true value is now its stored number plus the tag.');
      }
    }
    snap(mode === 'sum'
      ? 'Sum of cells ' + l + ' to ' + r + '. The ' + n + ' cells are cut into blocks of B = ' + B + ', and each block keeps its total on top. Partly covered blocks are read cell by cell; fully covered blocks give their total in one step.'
      : 'Add ' + V + ' to every cell from ' + l + ' to ' + r + '. Partly covered blocks are changed cell by cell; a fully covered block only gets a note on its tag (shown under it).');
    if (bl === br) {
      for (var i = l; i <= r; i++) partCell(i, 'in part (the whole range sits inside it)');
    } else {
      for (i = l; i < (bl + 1) * B; i++) partCell(i, 'from the left edge');
      for (var b = bl + 1; b < br; b++) fullBlock(b);
      for (i = br * B; i <= r; i++) partCell(i, 'up to the right edge');
    }
    soft();
    var plain = r - l + 1;
    snap((mode === 'sum' ? 'Answer: <b>' + acc + '</b>. ' : 'Done. ') + 'That took ' + cells + ' cell step' + (cells === 1 ? '' : 's') + ' and ' + blocks + ' block step' + (blocks === 1 ? '' : 's') + ' = <b>' + (cells + blocks) + '</b>, against ' + plain + ' for a plain loop. The worst case is about 2(B − 1) cells plus n/B blocks.');
    return F;
  }

  function draw(f) {
    var n = f.a.length, s = sums(f.a, f.tag);
    cellEls.forEach(function (c, i) {
      c.txt.textContent = f.a[i];
      c.state(f.cc[i] || (i < f.l || i > f.r ? 'dim' : null));
    });
    blockEls.forEach(function (bx, b) {
      bx.txt.textContent = 'Σ ' + s[b];
      bx.state(f.bc[b] || null);
      tagEls[b].textContent = f.tag[b] ? 'tag ' + (f.tag[b] > 0 ? '+' : '') + f.tag[b] : '';
    });
    var x1 = geo.x(f.l) - 3, x2 = geo.x(f.r) + geo.cw + 1;
    winEl.setAttribute('x', x1); winEl.setAttribute('width', x2 - x1);
    var o = { n: n, B: B, blocks: nb(), 'cell steps': f.cells, 'block steps': f.blocks, total: f.cells + f.blocks };
    if (mode === 'sum') o.sum = f.acc;
    vars.set(o);
  }

  function run(commit) {
    var F = build();
    if (commit && mode === 'add') { var last = F[F.length - 1]; S.a = last.a.slice(); S.tag = last.tag.slice(); }
    player.set(F);
  }

  var slB = k.slider({ label: 'block size B =', name: 'Block size B', min: 2, max: typed.length, value: B, width: 140, on: function (v) { reblock(v); layout(); run(false); },
    help: 'How many cells share one stored total. The sum of 2 to 10 takes 5 steps at B = 3, 6 at B = 2 or 4, and 9 at B = 6 or 12, where every covered cell is an edge cell. Small B means many totals to add, large B means long edges, so the best is near √12 ≈ 3.' });
  var inQ = k.input({ label: 'range l r', name: 'Range', value: ql + ' ' + qr, width: 90, help: 'The first and last cell, 0 to 11. Only the partly covered blocks at the two ends are read cell by cell; every block in between costs one step. In range add mode a new range is applied at once.', on: function (v) {
    var p = k.ints(v, { min: 0, max: 99, minLen: 2, maxLen: 2 });
    var ok = p && Math.min(p[0], p[1]) >= 0 && Math.max(p[0], p[1]) < S.a.length;
    inQ.bad(!ok); if (!ok) return;
    ql = Math.min(p[0], p[1]); qr = Math.max(p[0], p[1]); run(mode === 'add');
  } });
  var seg = k.seg([['sum', 'range sum'], ['add', 'range add']], mode, function (v) { mode = v; run(false); },
    { name: 'Operation', help: '<b>range sum</b> adds up the cells from l to r. <b>range add</b> adds 3 to each of them: edge cells change one by one, but a fully covered block only gets +3 on its <b>tag</b>, so the update is as cheap as a query.' });
  body.appendChild(k.tools(slB, seg, inQ,
    k.button('Run', function () { run(true); player.play(); }, 'primary', 'Plays the operation. A range add is kept, so switch back to range sum afterwards: the sum now reads the tags too. Run the add twice and a tag reaches +6.'),
    k.button('Reset', function () { reset(); run(false); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'this step'], ['done', 'already counted'], ['frontier', 'covered by a block total'], ['dim', 'outside the range']]));
  reset(); layout();
  var player = k.player({ frames: build(), draw: draw, interval: 1200 });
});

/* ---------- 2. Block size against cost, log-log ---------- */
DSA.viz('p45-cost', function (body, k) {
  var W = p45narrow() ? 340 : 440, H = 230, X0 = 44, X1 = W - 12, Y0 = 14, Y1 = 190;
  var e = 6, p = 50, design = 'sum';   // n = 10^6, fixed
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'cost against block size' });
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  function N() { return Math.round(Math.pow(10, e)); }
  function costs(n, B) {
    if (design === 'sum') return { q: 2 * (B - 1) + Math.ceil(n / B), u: 1 };
    return { q: Math.round(2 * (B - 1) + (n / B) * Math.max(1, Math.log2(B))), u: B };
  }
  function fmt(x) {
    function f(v, u) { return (v >= 10 ? Math.round(v) : String(+v.toFixed(1))) + u; }
    if (x >= 1e9) return f(x / 1e9, 'G');
    if (x >= 1e6) return f(x / 1e6, 'M');
    if (x >= 1e3) return f(x / 1e3, 'k');
    return String(Math.round(x));
  }
  function curB() { return Math.max(1, Math.round(Math.pow(N(), p / 100))); }
  function render() {
    var n = N(), B = Math.max(1, Math.round(Math.pow(n, p / 100)));
    var ymax = Math.log10(4 * n * Math.max(1, Math.log2(n)) + 10);
    function X(b) { return X0 + (Math.log10(b) / Math.log10(n)) * (X1 - X0); }
    function Y(c) { return Y1 - (Math.log10(Math.max(1, c)) / ymax) * (Y1 - Y0); }
    svg.textContent = '';
    for (var d = 0; d <= ymax; d++) {
      svg.appendChild(k.s('line', { class: 'p45-grid', x1: X0, x2: X1, y1: Y(Math.pow(10, d)), y2: Y(Math.pow(10, d)) }));
      if (d % (ymax > 8 ? 2 : 1) === 0) svg.appendChild(k.s('text', { class: 'p45-lab end', x: X0 - 6, y: Y(Math.pow(10, d)) + 4, text: fmt(Math.pow(10, d)) }));
    }
    var dec = Math.floor(Math.log10(n)), stepX = dec > 5 && W < 400 ? 2 : 1;
    for (d = 0; d <= dec; d += stepX) svg.appendChild(k.s('text', { class: 'p45-lab mid', x: X(Math.pow(10, d)), y: Y1 + 16, text: fmt(Math.pow(10, d)) }));
    svg.appendChild(k.s('line', { class: 'p45-axis', x1: X0, x2: X1, y1: Y1, y2: Y1 }));
    svg.appendChild(k.s('line', { class: 'p45-axis', x1: X0, x2: X0, y1: Y0, y2: Y1 }));
    svg.appendChild(k.s('text', { class: 'p45-lab mid', x: (X0 + X1) / 2, y: H - 6, text: 'block size B (log scale)' }));
    var pq = [], pu = [], pt = [], best = 1, bestC = Infinity;
    for (var i = 0; i <= 120; i++) {
      var b = Math.max(1, Math.round(Math.pow(n, i / 120))), c = costs(n, b);
      pq.push(X(b) + ',' + Y(c.q)); pu.push(X(b) + ',' + Y(c.u)); pt.push(X(b) + ',' + Y(c.q + c.u));
    }
    for (b = 1; b <= n; b = Math.max(b + 1, Math.floor(b * 1.02))) { c = costs(n, b); if (c.q + c.u < bestC) { bestC = c.q + c.u; best = b; } }
    svg.appendChild(k.s('polyline', { class: 'p45-curve', points: pu.join(' '), style: { stroke: 'var(--v-frontier)' } }));
    svg.appendChild(k.s('polyline', { class: 'p45-curve', points: pq.join(' '), style: { stroke: 'var(--v-active)' } }));
    svg.appendChild(k.s('polyline', { class: 'p45-curve', points: pt.join(' '), style: { stroke: 'var(--v-path)', strokeDasharray: '6 4' } }));
    var cb = costs(n, best);
    svg.appendChild(k.s('circle', { cx: X(best), cy: Y(cb.q + cb.u), r: 6, style: { fill: 'var(--v-done)', stroke: 'var(--v-stage)', strokeWidth: 2 } }));
    var cc = costs(n, B);
    svg.appendChild(k.s('line', { class: 'p45-axis', x1: X(B), x2: X(B), y1: Y0, y2: Y1, style: { strokeDasharray: '3 3', stroke: 'var(--accent)' } }));
    svg.appendChild(k.s('circle', { cx: X(B), cy: Y(cc.q), r: 5, style: { fill: 'var(--v-active)' } }));
    vars.set({ n: n.toLocaleString('en-US'), B: B.toLocaleString('en-US'), '√n': Math.round(Math.sqrt(n)).toLocaleString('en-US'), 'query steps': cc.q.toLocaleString('en-US'), 'update steps': cc.u.toLocaleString('en-US'), 'best B (query + update)': best.toLocaleString('en-US') });
    var plain = n;
    note.firstChild.innerHTML = design === 'sum'
      ? 'Each block keeps only its total. A query costs up to 2(B − 1) edge cells plus n/B block totals, so tiny blocks mean many totals and huge blocks mean long edges. The sum is smallest at B = √(n/2) ≈ ' + fmt(best) + ': about √n (' + Math.round(Math.sqrt(n)).toLocaleString('en-US') + '), shifted down by the cost constants: the edges cost up to 2 steps for each unit of B, while each block total costs 1. A query then costs about ' + fmt(cb.q) + ' steps instead of the ' + fmt(plain) + ' of a plain loop.'
      : 'Each block keeps a sorted copy, to answer "how many values ≤ x" with one binary search per block. Queries now pay log₂ B per block and an update pays up to B to keep its block sorted, so the best block size moves away from √n (best here: B ≈ ' + fmt(best) + ').';
  }
  var slB = k.slider({ label: 'block size B =', name: 'Block size B', min: 0, max: 100, value: p, width: 140, fmt: function () { return curB().toLocaleString('en-US'); }, on: function (v) { p = v; render(); },
    help: 'Moves the dashed line along the curves. Slide it left and the query cost climbs, because there are n/B block totals to add; slide it right and it climbs again, because the two edge blocks hold up to 2(B − 1) cells. With block totals and n = 1,000,000 the low point is about √n, shifted by the cost constants: 2(B − 1) + n/B is smallest at √(n/2) ≈ 707, a little below 1,000, because there are two edge blocks.' });
  body.appendChild(k.tools(slB, k.seg([['sum', 'block totals'], ['sorted', 'sorted copy per block']], design, function (v) { design = v; render(); },
    { name: 'What a block stores', help: '<b>block totals</b>: a full block costs 1 step and an update 1. <b>sorted copy per block</b>: a full block costs a binary search, log₂ B steps, and an update must re-sort its block, up to B steps. The green dot, the cheapest B for one query plus one update, moves right, from about 707 to about 1,750, because fewer blocks now means fewer binary searches.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'one query'], ['frontier', 'one update'], ['path', 'query + update'], ['done', 'cheapest B']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  render();
});

/* ---------- 3. Mo's algorithm ---------- */
function p45moOrder(qs, B, how) {
  var ord = qs.map(function (_, i) { return i; });
  if (how === 'given') return ord;
  return ord.sort(function (x, y) {
    var bx = Math.floor(qs[x][0] / B), by = Math.floor(qs[y][0] / B);
    if (bx !== by) return bx - by;
    if (how === 'oddeven' && bx % 2 === 1) return qs[y][1] - qs[x][1] || x - y;
    return qs[x][1] - qs[y][1] || x - y;
  });
}
function p45moMoves(qs, B, how) {
  var ord = p45moOrder(qs, B, how), L = 0, R = -1, m = 0;
  ord.forEach(function (i) { m += Math.abs(L - qs[i][0]) + Math.abs(R - qs[i][1]); L = qs[i][0]; R = qs[i][1]; });
  return m;
}
DSA.viz('p45-mo', function (body, k) {
  var narrow = p45narrow(), W = narrow ? 340 : 440, H = 180;
  var a = [1, 3, 1, 2, 3, 3, 1, 4, 2, 2, 1, 3];
  var qs = [[7, 11], [0, 4], [6, 9], [1, 6], [9, 11], [2, 3], [5, 10], [0, 2]], how = 'mo';
  var tape = k.tape({ ptrRows: 2, name: 'the array; the bracket is the current window' });
  var plane = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'queries as points: left end across, right end up' });
  var vars = k.vars(), answers = k.vars();
  var big = k.h('p', { class: 'p45-muted' });
  function B() { return Math.max(1, Math.floor(Math.sqrt(a.length))); }

  function build() {
    var ord = p45moOrder(qs, B(), how), F = [], cnt = {}, L = 0, R = -1, d = 0, moves = 0, done = {}, visited = [];
    function snap(note, cur, hot, kind) { F.push({ L: L, R: R, d: d, moves: moves, done: k.clone(done), cur: cur, visited: visited.slice(), hot: hot, kind: kind, note: note }); }
    function add(i, side) {
      cnt[a[i]] = (cnt[a[i]] || 0) + 1; moves++;
      if (cnt[a[i]] === 1) d++;
      snap(side + ' moves to ' + i + ' and <b>adds</b> a[' + i + '] = ' + a[i] + '. ' + (cnt[a[i]] === 1 ? 'Its count goes 0 → 1, a new value, so distinct = ' + d + '.' : 'Its count is now ' + cnt[a[i]] + ', so distinct stays ' + d + '.'), null, i, 'active');
    }
    function rem(i, side) {
      cnt[a[i]]--; moves++;
      if (cnt[a[i]] === 0) d--;
      snap(side + ' moves past ' + i + ' and <b>removes</b> a[' + i + '] = ' + a[i] + '. ' + (cnt[a[i]] === 0 ? 'Its count drops to 0, so distinct = ' + d + '.' : 'Its count is still ' + cnt[a[i]] + ', so distinct stays ' + d + '.'), null, i, 'bad');
    }
    snap('Answer ' + qs.length + ' queries "how many distinct values in a[l..r]" with one window that only moves one step at a time. Order: ' + (how === 'given' ? 'as given' : 'sorted by the block of l (block size ' + B() + '), then by r' + (how === 'oddeven' ? ', with r going down in odd blocks' : '')) + '.', null);
    ord.forEach(function (qi, step) {
      var l = qs[qi][0], r = qs[qi][1];
      snap('Next: query #' + (qi + 1) + ' = [' + l + ', ' + r + ']. The window is ' + (R < L ? 'empty' : '[' + L + ', ' + R + ']') + ', so L must move ' + Math.abs(L - l) + ' and R must move ' + Math.abs(R - r) + '.', qi);
      while (R < r) { R++; add(R, 'R'); F[F.length - 1].cur = qi; }
      while (L > l) { L--; add(L, 'L'); F[F.length - 1].cur = qi; }
      while (R > r) { var x = R; R--; rem(x, 'R'); F[F.length - 1].cur = qi; }
      while (L < l) { var y = L; L++; rem(y, 'L'); F[F.length - 1].cur = qi; }
      done[qi] = d; visited.push(qi);
      snap('The window is exactly [' + l + ', ' + r + '], so query #' + (qi + 1) + ' = <b>' + d + '</b> distinct values. Store it under its own number, so the answers come out in the original order.', qi);
    });
    var tot = { given: p45moMoves(qs, B(), 'given'), mo: p45moMoves(qs, B(), 'mo'), oddeven: p45moMoves(qs, B(), 'oddeven') };
    snap('All answered with <b>' + moves + '</b> pointer moves. Same queries in the other orders: as given ' + tot.given + ', Mo ' + tot.mo + ', Mo with odd-even ' + tot.oddeven + '. On a large input the gaps grow much wider: see the line under the figure.', null);
    return F;
  }

  function drawPlane(f) {
    var n = a.length, X0 = 36, X1 = W - 14, Y0 = 12, Y1 = H - 34, b = B();
    function X(l) { return X0 + (n > 1 ? l / (n - 1) : 0.5) * (X1 - X0); }
    function Y(r) { return Y1 - (n > 1 ? r / (n - 1) : 0.5) * (Y1 - Y0); }
    plane.textContent = '';
    var step = (X1 - X0) / Math.max(1, n - 1);
    for (var s = 0; s * b < n; s++) {
      var xa = X(s * b) - step / 2, xb = X(Math.min(n - 1, (s + 1) * b - 1)) + step / 2;
      if (s % 2 === 0) plane.appendChild(k.s('rect', { class: 'p45-band', x: Math.max(X0 - 8, xa), y: Y0 - 6, width: Math.min(X1 + 8, xb) - Math.max(X0 - 8, xa), height: Y1 - Y0 + 12 }));
      plane.appendChild(k.s('text', { class: 'p45-lab mid', x: X(s * b), y: Y1 + 18, text: s * b }));
    }
    plane.appendChild(k.s('text', { class: 'p45-lab end', x: X0 - 8, y: Y(0) + 4, text: '0' }));
    plane.appendChild(k.s('text', { class: 'p45-lab end', x: X0 - 8, y: Y(n - 1) + 4, text: n - 1 }));
    plane.appendChild(k.s('text', { class: 'p45-lab', x: X0 - 30, y: (Y0 + Y1) / 2 + 4, text: 'r' }));
    plane.appendChild(k.s('text', { class: 'p45-lab mid', x: (X0 + X1) / 2, y: H - 2, text: 'l (shaded bands = blocks)' }));
    if (f.visited.length > 1) {
      var pts = f.visited.map(function (qi) { return X(qs[qi][0]) + ',' + Y(qs[qi][1]); }).join(' ');
      plane.appendChild(k.s('polyline', { class: 'g-edge s-path', points: pts, style: { fill: 'none' } }));
    }
    qs.forEach(function (q, qi) {
      var stt = qi === f.cur ? 'active' : (qi in f.done ? 'done' : '');
      plane.appendChild(k.s('g', { class: 'g-node' + (stt ? ' s-' + stt : '') }, k.s('circle', { cx: X(q[0]), cy: Y(q[1]), r: qi === f.cur ? 8 : 6 })));
    });
    if (f.cur != null) {
      var q = qs[f.cur], tx = X(q[0]) + (X(q[0]) > (X0 + X1) / 2 ? -14 : 14);
      plane.appendChild(k.s('text', { class: 'g-wt', x: tx, y: Y(q[1]) - 2, style: { textAnchor: X(q[0]) > (X0 + X1) / 2 ? 'end' : 'start' }, text: '#' + (f.cur + 1) }));
    }
  }
  function draw(f) {
    tape.set({ items: a, cls: a.map(function (_, i) { return i === f.hot ? f.kind : (i >= f.L && i <= f.R ? 'frontier' : null); }), ptrs: f.R >= f.L ? { L: f.L, R: f.R } : {}, win: f.R >= f.L ? [f.L, f.R] : null });
    vars.set({ 'block size': B(), 'window': f.R >= f.L ? '[' + f.L + ', ' + f.R + ']' : 'empty', distinct: f.d, 'moves so far': f.moves });
    var ans = {};
    qs.forEach(function (q, qi) { ans['#' + (qi + 1) + ' [' + q[0] + ',' + q[1] + ']'] = qi in f.done ? f.done[qi] : '·'; });
    answers.set(ans);
    drawPlane(f);
  }
  function bigTest() {
    var rnd = k.rng(45), n = 20000, q = 20000, Q = [];
    for (var i = 0; i < q; i++) { var x = Math.floor(rnd() * n), y = Math.floor(rnd() * n); Q.push([Math.min(x, y), Math.max(x, y)]); }
    var b = Math.floor(Math.sqrt(n)), f = function (v) { return (v / 1e6).toFixed(1) + ' million'; };
    big.innerHTML = 'Same three orders on random data, n = 20,000 and 20,000 queries (computed in your browser): as given <b>' + f(p45moMoves(Q, b, 'given')) + '</b> moves, Mo <b>' + f(p45moMoves(Q, b, 'mo')) + '</b>, Mo with odd-even <b>' + f(p45moMoves(Q, b, 'oddeven')) + '</b>.';
  }
  var inQ = k.input({ label: 'queries l-r (up to 8)', name: 'Queries', value: qs.map(function (q) { return q[0] + '-' + q[1]; }).join(' '), width: 220,
    help: 'Each pair is one range of the 12 cells, from 0 to 11. Each query is a dot in the lower picture; the line joins them in the order they are answered, and every unit of its length is pointer moves.', on: function (v) {
    var p = p45pairs(v, a.length, 8); inQ.bad(!p); if (!p) return; qs = p; player.set(build());
  } });
  body.appendChild(k.tools(inQ));
  body.appendChild(k.tools(k.seg([['given', 'as given'], ['mo', 'Mo order'], ['oddeven', 'Mo + odd-even']], how, function (v) { how = v; player.set(build()); },
    { name: 'Query order', help: '<b>as given</b> answers in typed order, so the window can jump across the array between queries. <b>Mo order</b> groups queries by the block of l, then sorts by r, so R mostly moves forward. <b>odd-even</b> runs r downward in every other block, so R does not jump back to the start. Compare "moves so far" at the end: 103 as given, 27 in Mo order. Odd-even gains nothing on these 8 queries; the line under the figure shows it on a large input.' })));
  body.appendChild(k.stage(tape.el));
  body.appendChild(vars.el);
  body.appendChild(k.stage(plane));
  body.appendChild(answers.el);
  body.appendChild(k.legend([['active', 'value added / current query'], ['bad', 'value removed'], ['frontier', 'inside the window'], ['done', 'answered'], ['path', 'order the queries are visited']]));
  body.appendChild(big);
  var player = k.player({ frames: build(), draw: draw, interval: 750 });
  bigTest();
});

/* ---------- 4. Offline sweep: distinct values with last-occurrence marks ---------- */
DSA.viz('p45-offline', function (body, k) {
  var a = [4, 7, 4, 2, 7, 7, 1, 4, 2, 9, 1, 7];
  var qs = [[0, 5], [3, 8], [6, 11], [1, 3], [2, 10]];
  var tA = k.tape({ name: 'a', ptrRows: 1 });
  var tM = k.tape({ name: 'marks: 1 at the newest copy of each value', ptrs: false });
  var vars = k.vars(), answers = k.vars();

  function build() {
    var n = a.length, bit = new Array(n + 1).fill(0), marks = new Array(n).fill(0), last = {}, F = [], ans = {}, served = 0;
    function bitAdd(i, d) { for (i++; i <= n; i += i & -i) bit[i] += d; }
    function bitSum(i) { var s = 0; for (i++; i > 0; i -= i & -i) s += bit[i]; return s; }
    var ord = qs.map(function (_, i) { return i; }).sort(function (x, y) { return qs[x][1] - qs[y][1] || x - y; });
    function snap(note, o) { o = o || {}; F.push({ r: o.r, marks: marks.slice(), ans: k.clone(ans), hot: o.hot || {}, win: o.win || null, q: o.q, note: note }); }
    snap('Sort the ' + qs.length + ' queries by their right end: ' + ord.map(function (i) { return '#' + (i + 1); }).join(', ') + '. Then sweep r from left to right. Rule: after step r, the marks row has a 1 only at the newest copy (so far) of each value.', {});
    var j = 0;
    for (var r = 0; r < n && j < ord.length; r++) {
      var v = a[r], prev = last[v], hot = {};
      if (prev != null) { marks[prev] = 0; bitAdd(prev, -1); hot[prev] = 'bad'; }
      marks[r] = 1; bitAdd(r, 1); hot[r] = 'active'; last[v] = r;
      snap(prev != null
        ? 'r = ' + r + ': value ' + v + ' was last at ' + prev + '. Move its 1 from ' + prev + ' to ' + r + ', so ' + v + ' is counted once, at its newest place.'
        : 'r = ' + r + ': value ' + v + ' is new. Put a 1 at ' + r + '.', { r: r, hot: hot });
      while (j < ord.length && qs[ord[j]][1] === r) {
        var id = ord[j++], l = qs[id][0], s = bitSum(r) - bitSum(l - 1);
        ans[id] = s; served++;
        var h2 = {};
        for (var x = l; x <= r; x++) h2[x] = marks[x] ? 'done' : 'frontier';
        snap('Query #' + (id + 1) + ' = [' + l + ', ' + r + '] ends here. Every value in a[' + l + '..' + r + '] has its newest copy (up to r) somewhere in the range, and counts exactly once there. Fenwick sum of marks[' + l + '..' + r + '] = <b>' + s + '</b>.', { r: r, hot: h2, win: [l, r], q: id });
      }
    }
    snap('All ' + served + ' queries answered in one sweep: O((n + q) log n). Each answer was stored under its query number, so they read back in the original order.', { r: null });
    return F;
  }
  function draw(f) {
    tA.set({ items: a, cls: a.map(function (_, i) { return f.r == null ? null : (i > f.r ? 'dim' : (f.win && i >= f.win[0] && i <= f.win[1] ? 'frontier' : null)); }), ptrs: f.r == null ? {} : { r: f.r }, win: f.win });
    tM.set({ items: f.marks, cls: f.marks.map(function (_, i) { return f.hot[i] || (f.r != null && i > f.r ? 'dim' : null); }), win: f.win });
    vars.set({ r: f.r == null ? '-' : f.r, 'ones in marks': f.marks.reduce(function (s, x) { return s + x; }, 0) });
    var o = {};
    qs.forEach(function (q, i) { o['#' + (i + 1) + ' [' + q[0] + ',' + q[1] + ']'] = i in f.ans ? f.ans[i] : '·'; });
    answers.set(o);
  }
  var inQ = k.input({ label: 'queries l-r (up to 6)', name: 'Queries', value: qs.map(function (q) { return q[0] + '-' + q[1]; }).join(' '), width: 200,
    help: 'Each pair is one range of the 12 cells, from 0 to 11. The sweep answers them sorted by right end, whatever order you type, and a query is read off the moment r reaches its end. Try <code>0-11</code>: 5 distinct values, the 1s left in marks at the end.', on: function (v) {
    var p = p45pairs(v, a.length, 6); inQ.bad(!p); if (!p) return; qs = p; player.set(build());
  } });
  body.appendChild(k.tools(inQ));
  body.appendChild(k.stage(tA.el, tM.el));
  body.appendChild(vars.el);
  body.appendChild(answers.el);
  body.appendChild(k.legend([['active', 'new 1'], ['bad', '1 removed (older copy)'], ['done', 'a 1 inside the query'], ['dim', 'not reached yet']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 5. Coordinate compression ---------- */
DSA.viz('p45-compress', function (body, k) {
  var W = p45narrow() ? 340 : 440;
  var vals = [1000000000, -5, 42, 42, 7, -5, 300], mode = 'dedup', probe = 8;
  var svg = k.s('svg', { role: 'img', 'aria-label': 'values mapped to ranks' });
  var vars = k.vars();
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var err = k.h('div', { class: 'p45-err' });
  function parse(str) {
    var p = String(str).split(/[\s,]+/).filter(Boolean);
    if (p.length < 2 || p.length > 8) return null;
    var r = [];
    for (var i = 0; i < p.length; i++) {
      if (!/^-?\d{1,10}$/.test(p[i])) return null;
      var v = +p[i]; if (v < -2147483648 || v > 2147483647) return null;
      r.push(v);
    }
    return r;
  }
  function lowerBound(arr, x) { var lo = 0, hi = arr.length; while (lo < hi) { var m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; }
  function render() {
    var sorted = vals.slice().sort(function (x, y) { return x - y; });
    var right = mode === 'dedup' ? sorted.filter(function (v, i) { return i === 0 || v !== sorted[i - 1]; }) : sorted;
    var rank = [], used = {};
    vals.forEach(function (v, i) {
      if (mode === 'dedup') rank.push(lowerBound(right, v));
      else { // the bug: number items by their place in the sorted order, one slot each
        var at = -1;
        for (var j = 0; j < right.length; j++) if (right[j] === v && !used[j]) { at = j; break; }
        used[at] = 1; rank.push(at);
      }
    });
    var rows = Math.max(vals.length, right.length), dy = 30, top = 34, H = top + rows * dy + 8;
    var xl = 14, wl = W * 0.36, xr = W - 14 - W * 0.36, wr = W * 0.36;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    svg.appendChild(k.s('text', { class: 'p45-lab', x: xl, y: 16, text: 'i: original value' }));
    svg.appendChild(k.s('text', { class: 'p45-lab end', x: W - 14, y: 16, text: (mode === 'dedup' ? 'rank: distinct value' : 'slot: sorted value') }));
    var clash = {};
    vals.forEach(function (v, i) { vals.forEach(function (w, j) { if (j !== i && w === v && rank[j] !== rank[i]) clash[i] = 1; }); });
    vals.forEach(function (v, i) {
      var y = top + i * dy, y2 = top + rank[i] * dy;
      svg.appendChild(k.s('path', { class: 'g-edge' + (clash[i] ? ' s-bad' : ' s-path'), d: 'M' + (xl + wl) + ',' + (y + 11) + ' C' + (W / 2) + ',' + (y + 11) + ' ' + (W / 2) + ',' + (y2 + 11) + ' ' + xr + ',' + (y2 + 11) }));
    });
    vals.forEach(function (v, i) {
      var c = p45cell(k, xl, top + i * dy, wl, 22, i + ': ' + v);
      c.state(clash[i] ? 'bad' : null); svg.appendChild(c);
    });
    var pr = lowerBound(right, probe);
    right.forEach(function (v, j) {
      var c = p45cell(k, xr, top + j * dy, wr, 22, j + ': ' + v);
      c.state(mode === 'dedup' && j === pr ? 'compare' : 'done'); svg.appendChild(c);
    });
    var distinct = sorted.filter(function (v, i) { return i === 0 || v !== sorted[i - 1]; }).length;
    vars.set({ values: vals.length, distinct: distinct, 'numbers used': '0..' + (right.length - 1), ['lowerBound(' + probe + ')']: pr });
    var nClash = Object.keys(clash).length;
    out.firstChild.innerHTML = mode === 'dedup'
      ? 'Sorted, duplicates dropped: ' + right.length + ' distinct values get ranks 0 to ' + (right.length - 1) + '. Equal values share a rank and the order is kept, so an array of size ' + right.length + ' can now stand in for values as large as ' + Math.max.apply(null, vals.map(Math.abs)).toLocaleString('en-US') + '. <b>lowerBound(' + probe + ') = ' + pr + '</b>: ' + pr + ' distinct value' + (pr === 1 ? ' is' : 's are') + ' smaller than ' + probe + (right.indexOf(probe) >= 0 ? ', and ' + probe + ' itself has rank ' + pr + '.' : '. ' + probe + ' is not in the list, so <code>Arrays.binarySearch</code> would return a negative number here; lowerBound still gives the right place.')
      : (nClash ? '<b>Bug:</b> ' + nClash + ' equal values got different numbers (red). A Fenwick tree counting "values smaller than x" would now count a copy of x as smaller than x. Sort, then drop duplicates, then look up.' : 'No duplicates in this input, so numbering the sorted list happens to work. Type a value twice to see it break.');
  }
  var inV = k.input({ label: 'values (2-8 ints, any size)', name: 'Values', value: vals.join(' '), width: 230,
    help: 'Any whole numbers that fit in an int, negative too. However far apart they are, the ranks are always 0 to (distinct − 1), so an array that small can index them. Repeats share one rank.', on: function (v) {
    var p = parse(v); inV.bad(!p); err.textContent = p ? '' : 'Type 2 to 8 whole numbers that fit in an int.'; if (p) { vals = p; render(); }
  } });
  var inP = k.input({ label: 'look up x', name: 'Look up x', value: String(probe), width: 90,
    help: 'Runs lowerBound(x) on the ranks: the number of distinct values smaller than x. For a value in the list that is its rank; for 8, which is missing, it is 2, the place 8 would go, where <code>Arrays.binarySearch</code> returns a negative number.', on: function (v) {
    var ok = /^-?\d{1,10}$/.test(v.trim()); inP.bad(!ok); if (ok) { probe = +v.trim(); render(); }
  } });
  body.appendChild(k.tools(inV, inP, k.seg([['dedup', 'sort + drop duplicates'], ['bug', 'sort only (bug)']], mode, function (v) { mode = v; render(); },
    { name: 'Compression', help: '<b>sort + drop duplicates</b> gives equal values one shared rank. <b>sort only</b> numbers every item by its place in the sorted list, so the two 42s get different numbers (red): a structure indexed by rank would then count one 42 as smaller than the other.' })));
  body.appendChild(err);
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['path', 'value → its rank'], ['bad', 'equal values, different numbers'], ['compare', 'where lowerBound(x) lands']]));
  body.appendChild(out);
  render();
});

/* ---------- 6. Persistent segment tree ---------- */
DSA.viz('p45-pst', function (body, k) {
  var W = p45narrow() ? 340 : 440;
  var a = [3, 1, 4, 1, 5, 9, 2, 6], mode = 'build', QL = 2, QR = 6, QK = 3;
  var holder = k.h('div'), g = null, extra = null, shape = null, vals = [], m = 0;
  var P = null;   // pool
  var vars = k.vars();
  var err = k.h('div', { class: 'p45-err' });

  function prepare() {
    vals = a.slice().sort(function (x, y) { return x - y; }).filter(function (v, i, s) { return i === 0 || v !== s[i - 1]; });
    m = vals.length;
    // static shape of a segment tree over ranks 0..m-1
    shape = [];
    var leafX = [], pad = 24, dx = m > 1 ? Math.min(52, (W - 2 * pad) / (m - 1)) : 0, x0 = (W - (m - 1) * dx) / 2, depthMax = 0;
    (function mk(lo, hi, d, parent) {
      var id = lo + '-' + hi, node = { id: id, lo: lo, hi: hi, d: d, parent: parent };
      shape.push(node); depthMax = Math.max(depthMax, d);
      if (lo < hi) { var mid = (lo + hi) >> 1; node.L = lo + '-' + mid; node.R = (mid + 1) + '-' + hi; mk(lo, mid, d + 1, id); mk(mid + 1, hi, d + 1, id); }
    })(0, m - 1, 0, null);
    var byId = {};
    shape.forEach(function (s) { byId[s.id] = s; });
    (function place(id) { var s = byId[id]; if (s.lo === s.hi) { s.x = x0 + s.lo * dx; return; } place(s.L); place(s.R); s.x = (byId[s.L].x + byId[s.R].x) / 2; })('0-' + (m - 1));
    shape.byId = byId;
    var dy = 50, top = 40;
    shape.forEach(function (s) { s.y = top + s.d * dy; });
    var H = top + depthMax * dy + 40;
    // the real persistent structure
    P = { left: [0], right: [0], cnt: [0], ver: [0], root: [0], usedAt: [1] };
    for (var i = 0; i < a.length; i++) {
      var pos = vals.indexOf(a[i]);
      P.root.push(insert(P.root[i], 0, m - 1, pos, i + 1));
      P.usedAt.push(P.cnt.length);
    }
    holder.textContent = '';
    g = k.graph({ w: W, h: H, nodes: shape.map(function (s) { return { id: s.id, x: Math.round(s.x), y: s.y, label: '0' }; }), edges: shape.filter(function (s) { return s.parent; }).map(function (s) { return [s.parent, s.id]; }), r: 14 });
    holder.appendChild(g.el);
    extra = k.s('g'); g.el.appendChild(extra);
    shape.forEach(function (s) { if (s.lo === s.hi) extra.appendChild(k.s('text', { class: 'p45-lab mid', x: Math.round(s.x), y: s.y + 30, text: vals[s.lo] })); });
  }
  function insert(prev, lo, hi, pos, ver) {
    var cur = P.cnt.length;
    P.left.push(P.left[prev]); P.right.push(P.right[prev]); P.cnt.push(P.cnt[prev] + 1); P.ver.push(ver);
    if (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (pos <= mid) P.left[cur] = insert(P.left[prev], lo, mid, pos, ver);
      else P.right[cur] = insert(P.right[prev], mid + 1, hi, pos, ver);
    }
    return cur;
  }
  /* pool node under shape node id, starting from root r */
  function mapVersion(r) {
    var map = {};
    (function walk(id, p) { map[id] = p; var s = shape.byId[id]; if (s.L) { walk(s.L, P.left[p]); walk(s.R, P.right[p]); } })('0-' + (m - 1), r);
    return map;
  }

  function buildFrames() {
    var F = [];
    var depth = 1; while ((1 << (depth - 1)) < m) depth++;
    F.push({ v: 0, note: 'Version 0 is the empty tree: every count is 0. In memory it is a single node whose children point back to itself, so all ' + shape.length + ' drawn positions share it. Leaves are the ' + m + ' distinct values in sorted order (their ranks after compression).' });
    for (var i = 1; i <= a.length; i++) {
      var made = P.usedAt[i] - P.usedAt[i - 1];
      F.push({ v: i, note: 'Version ' + i + ' = version ' + (i - 1) + ' plus a[' + (i - 1) + '] = <b>' + a[i - 1] + '</b>. Only the ' + made + ' nodes on the path from the root to leaf ' + a[i - 1] + ' are copied (with count + 1). Every other child pointer still points at an older node, shown by its v-badge. Scrub back: older versions are untouched.' });
    }
    return F;
  }
  function queryFrames() {
    var F = [], u = P.root[QR + 1], w = P.root[QL], lo = 0, hi = m - 1, kk = QK, path = [], id = '0-' + (m - 1);
    var sub = a.slice(QL, QR + 1).sort(function (x, y) { return x - y; });
    F.push({ q: true, path: [], note: 'k-th smallest in a[' + QL + '..' + QR + '] with k = ' + QK + '. Use two versions: ' + (QR + 1) + ' (counts of a[0..' + QR + ']) minus ' + QL + ' (counts of a[0..' + (QL - 1) + ']). The numbers shown are that difference: a count tree of exactly a[' + QL + '..' + QR + '], never built on its own.' });
    while (lo < hi) {
      var mid = (lo + hi) >> 1, s = shape.byId[id];
      var c = P.cnt[P.left[u]] - P.cnt[P.left[w]];
      path.push(id);
      if (kk <= c) {
        F.push({ q: true, path: path.slice(), look: s.L, note: 'The left child holds ' + (lo === mid ? 'value ' + vals[lo] : 'values ' + vals[lo] + ' to ' + vals[mid]) + ', and ' + c + ' of the range\'s values fall there. k = ' + kk + ' ≤ ' + c + ', so the answer is on the left: the ' + p45ord(kk) + ' smallest there.' });
        u = P.left[u]; w = P.left[w]; hi = mid; id = s.L;
      } else {
        F.push({ q: true, path: path.slice(), look: s.L, note: 'The left child holds ' + (lo === mid ? 'value ' + vals[lo] : 'values ' + vals[lo] + ' to ' + vals[mid]) + ', and only ' + c + ' of the range\'s values fall there. k = ' + kk + ' > ' + c + ', so skip them: go right and look for the ' + p45ord(kk - c) + ' smallest there.' });
        kk -= c; u = P.right[u]; w = P.right[w]; lo = mid + 1; id = s.R;
      }
    }
    path.push(id);
    F.push({ q: true, path: path.slice(), fin: true, note: 'Reached a leaf: the answer is <b>' + vals[lo] + '</b>. Check: a[' + QL + '..' + QR + '] sorted is ' + sub.join(', ') + ', and item ' + QK + ' is ' + sub[QK - 1] + '. One step per level: O(log n), whatever the range.' });
    return F;
  }
  function draw(f) {
    var ns = {}, lb = {}, bd = {}, es = {};
    if (!f.q) {
      var map = mapVersion(P.root[f.v]);
      shape.forEach(function (s) {
        var p = map[s.id];
        lb[s.id] = P.cnt[p];
        bd[s.id] = 'v' + P.ver[p];
        ns[s.id] = f.v > 0 && P.ver[p] === f.v ? 'active' : null;
        if (s.parent && f.v > 0 && P.ver[map[s.parent]] === f.v && P.ver[p] === f.v) es[s.parent + '-' + s.id] = 'active';
      });
      var depth = 1; while ((1 << (depth - 1)) < m) depth++;
      vars.set({ version: f.v, 'nodes allocated so far': P.usedAt[f.v], 'if every version were a full copy': (f.v + 1) * (2 * m - 1), 'nodes per insert': depth });
    } else {
      var mu = mapVersion(P.root[QR + 1]), mw = mapVersion(P.root[QL]);
      shape.forEach(function (s) {
        lb[s.id] = P.cnt[mu[s.id]] - P.cnt[mw[s.id]];
        var on = f.path.indexOf(s.id);
        ns[s.id] = on === f.path.length - 1 ? (f.fin ? 'done' : 'active') : on >= 0 ? 'path' : (s.id === f.look ? 'compare' : (lb[s.id] ? null : 'dim'));
        if (s.parent && on >= 0 && f.path.indexOf(s.parent) >= 0) es[s.parent + '-' + s.id] = 'path';
      });
      vars.set({ range: '[' + QL + ', ' + QR + ']', k: QK, 'versions used': (QR + 1) + ' − ' + QL });
    }
    g.set({ node: ns, label: lb, badge: bd, edge: es });
  }
  function refresh() { player.set(mode === 'build' ? buildFrames() : queryFrames()); }
  var inQ = k.input({ label: 'query l r k', name: 'Query l r k', value: QL + ' ' + QR + ' ' + QK, width: 110,
    help: 'The k-th smallest value in a[l..r] of the array 3 1 4 1 5 9 2 6 (positions 0 to 7). The walk uses versions r + 1 and l and goes left when the left child holds at least k values, so it takes one step per level whatever the range. Try <code>0 7 8</code>: the largest, 9.', on: function (v) {
    var x = k.ints(v, { min: 0, max: 99, minLen: 3, maxLen: 3 });
    var ok = x && x[0] <= x[1] && x[1] < a.length && x[2] >= 1 && x[2] <= x[1] - x[0] + 1;
    inQ.bad(!ok); err.textContent = ok ? '' : 'Need 0 ≤ l ≤ r < ' + a.length + ' and 1 ≤ k ≤ r − l + 1.';
    if (!ok) return;
    QL = x[0]; QR = x[1]; QK = x[2]; mode = 'query'; seg.set('query'); refresh();
  } });
  var seg = k.seg([['build', 'build versions'], ['query', 'k-th smallest']], mode, function (v) { mode = v; refresh(); },
    { name: 'View', help: '<b>build versions</b> plays the 8 inserts: each copies only the nodes on one root-to-leaf path (4 here) and shares the rest, shown by the v-badges. <b>k-th smallest</b> plays your query on the difference of two versions.' });
  body.appendChild(k.tools(inQ, seg));
  body.appendChild(err);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'new in this version / current node'], ['path', 'query path'], ['compare', 'left child being counted'], ['dim', 'count 0 in the range']]));
  prepare();
  var player = k.player({ frames: buildFrames(), draw: draw, interval: 1500 });
});
