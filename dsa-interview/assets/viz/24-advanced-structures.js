/* Widgets for pages/24-advanced-structures.html
   p24-segtree  segment tree: build, range query (nodes visited and used), point update
   p24-lazy     lazy propagation: range add leaves tags, later work pushes them down
   p24-fenwick  Fenwick tree: rows of slots, their binary index and the lowbit jumps
   p24-sparse   sparse table: doubling build and the two overlapping windows of a query
   p24-cost     which range structure wins for a workload: total steps on a log scale
   p24-rb       red-black tree insert: recolour and rotate cases on the reader's keys
   p24-calendar TreeMap floor / ceiling neighbours deciding a booking
   p24-lru      LRU and LFU caches the reader drives: list, buckets and evictions */

(function () {
  if (document.getElementById('p24-style')) return;
  var st = document.createElement('style');
  st.id = 'p24-style';
  st.textContent =
    '.p24-rng{font:600 12px var(--mono)!important;opacity:.85}' +
    '.p24-soft{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p24-head{font:700 12px var(--sans);fill:var(--text-soft);letter-spacing:.04em}' +
    '.p24-txt{font:600 12px var(--mono);fill:var(--text)}' +
    '.p24-low{fill:var(--v-path);font-weight:800}' +
    '.p24-stale rect{stroke-dasharray:4 3;opacity:.55}' +
    '.p24-band{fill:color-mix(in srgb,var(--v-path) 14%,transparent);stroke:var(--v-path);stroke-dasharray:4 4;stroke-width:1.2}' +
    '.p24-tag rect{fill:var(--v-compare);stroke:none}.p24-tag text{font:800 12px var(--mono);fill:var(--v-compare-ink);text-anchor:middle;dominant-baseline:central}' +
    '.p24-rb .g-node.s-red circle{fill:var(--v-bad)}.p24-rb .g-node.s-red text{fill:var(--v-bad-ink)}' +
    '.p24-rb .g-node.s-blk circle{fill:var(--bg-code)}.p24-rb .g-node.s-blk text{fill:var(--text-code)}' +
    '.p24-rb .g-node.s-blk:not(.s-active) circle{stroke:var(--border-strong)}' +
    '.p24-key{transition:transform .45s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
    '.p24-arrow{stroke:var(--svg-stroke);stroke-width:1.5;fill:none}' +
    '.p24-cell{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1}' +
    '.p24-pill{display:inline-flex;align-items:center;gap:8px;font:650 .84rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:14px;padding:5px 12px;margin:10px 0 2px;max-width:100%}' +
    '.p24-pill i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p24-pill.no i{background:var(--v-bad)}.p24-pill.no{border-color:var(--v-bad)}' +
    '.p24-swatch{display:inline-block;width:11px;height:11px;border-radius:4px;margin-right:6px;vertical-align:-1px}' +
    '@media (prefers-reduced-motion: reduce){.p24-key{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- shared: a segment tree drawn as boxes ---------- */
function p24SegNodes(n) {
  var out = [];
  (function walk(node, lo, hi, d) {
    out.push({ id: node, lo: lo, hi: hi, d: d });
    if (lo === hi) return;
    var mid = (lo + hi) >> 1;
    walk(2 * node + 1, lo, mid, d + 1);
    walk(2 * node + 2, mid + 1, hi, d + 1);
  })(0, 0, n - 1, 0);
  return out;
}
function p24SegView(k, n) {
  var nodes = p24SegNodes(n), depth = 0;
  nodes.forEach(function (q) { depth = Math.max(depth, q.d); });
  var step = Math.min(54, 424 / n), bw = Math.min(50, step - 4), bh = 40, dy = 64;
  function lx(i) { return 220 + (i - (n - 1) / 2) * step; }
  var H = 30 + depth * dy + bh / 2 + 10;
  var svg = k.s('svg', { viewBox: '0 0 440 ' + H, role: 'img', 'aria-label': 'segment tree' });
  var band = k.s('rect', { class: 'p24-band', rx: 8, height: bh + 12, y: 0, width: 0, x: 0, style: { opacity: 0 } });
  svg.appendChild(band);
  var gE = k.s('g'), gN = k.s('g'), gT = k.s('g');
  svg.appendChild(gE); svg.appendChild(gN); svg.appendChild(gT);
  var byId = {}, edges = {};
  nodes.forEach(function (q) {
    q.x = (lx(q.lo) + lx(q.hi)) / 2; q.y = 30 + q.d * dy;
    byId[q.id] = q;
    if (q.lo !== q.hi) [2 * q.id + 1, 2 * q.id + 2].forEach(function (c) {
      var e = k.s('path', { class: 'g-edge' }); gE.appendChild(e); edges[c] = e;
    });
  });
  nodes.forEach(function (q) {
    if (q.id === 0) return;
    var p = byId[(q.id - 1) >> 1];
    edges[q.id].setAttribute('d', 'M' + p.x + ',' + (p.y + bh / 2) + ' L' + q.x + ',' + (q.y - bh / 2));
  });
  nodes.forEach(function (q) {
    var v = k.s('text', { x: q.x, y: q.y - 7, text: '' });
    var r = k.s('text', { class: 'p24-rng', x: q.x, y: q.y + 11, text: q.lo === q.hi ? '[' + q.lo + ']' : q.lo + '..' + q.hi });
    var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: q.x - bw / 2, y: q.y - bh / 2, width: bw, height: bh, rx: 8 }), v, r);
    g.v = v; q.g = g; gN.appendChild(g);
  });
  var leafY = 30 + depth * dy;
  return {
    el: svg, nodes: nodes, byId: byId,
    /* vals: {id: text}, cls: {id: state}, tags: {id: text}, stale: {id: 1}, band: [l, r] */
    draw: function (o) {
      nodes.forEach(function (q) {
        var t = o.vals && o.vals[q.id] != null ? String(o.vals[q.id]) : '?';
        if (q.g.v.textContent !== t) q.g.v.textContent = t;
        var c = o.cls && o.cls[q.id];
        q.g.setAttribute('class', 'g-node' + (c ? ' ' + c.split(' ').map(function (x) { return 's-' + x; }).join(' ') : '') + (o.stale && o.stale[q.id] ? ' p24-stale' : ''));
        if (q.id) {
          var ec = o.cls && o.cls[q.id];
          edges[q.id].setAttribute('class', 'g-edge' + (ec && ec !== 'dim' && ec !== 'compare' ? ' s-' + ec.split(' ')[0] : ec === 'dim' ? ' s-dim' : ''));
        }
      });
      gT.textContent = '';
      if (o.tags) Object.keys(o.tags).forEach(function (id) {
        var q = byId[id]; if (!q) return;
        var t = String(o.tags[id]), w = 10 + t.length * 8;
        gT.appendChild(k.s('g', { class: 'p24-tag' },
          k.s('rect', { x: q.x + bw / 2 - w + 8, y: q.y - bh / 2 - 13, width: w, height: 18, rx: 9 }),
          k.s('text', { x: q.x + bw / 2 - w / 2 + 8, y: q.y - bh / 2 - 4, text: t })));
      });
      if (o.band) {
        var x1 = lx(o.band[0]) - bw / 2 - 5, x2 = lx(o.band[1]) + bw / 2 + 5;
        band.setAttribute('x', x1); band.setAttribute('width', x2 - x1); band.setAttribute('y', leafY - bh / 2 - 6);
        band.style.opacity = 1;
      } else band.style.opacity = 0;
    }
  };
}

/* ---------- 1. Segment tree: build, query, update ---------- */
DSA.viz('p24-segtree', function (body, k) {
  var A = [5, 8, 6, 3, 2, 7, 2, 6], mode = 'query', QL = 2, QR = 6, UI = 3, UV = 9;   /* fixed array; the update is always a[3] = 9 */
  var holder = k.h('div'), view = null, vars = k.vars();
  var codes = {
    build: k.code([
      'void build(int node, int lo, int hi) {',
      '  if (lo == hi) {',
      '    tree[node] = a[lo]; return;',
      '  }',
      '  int mid = (lo + hi) / 2;',
      '  build(2*node+1, lo, mid);',
      '  build(2*node+2, mid+1, hi);',
      '  tree[node] = tree[2*node+1]',
      '             + tree[2*node+2];',
      '}'
    ].join('\n')),
    query: k.code([
      'int query(int node, int lo, int hi,',
      '          int l, int r) {',
      '  if (r < lo || hi < l) return 0;',
      '  if (l <= lo && hi <= r)',
      '    return tree[node];',
      '  int mid = (lo + hi) / 2;',
      '  return query(2*node+1, lo, mid, l, r)',
      '     + query(2*node+2, mid+1, hi, l, r);',
      '}'
    ].join('\n')),
    update: k.code([
      'void update(int node, int lo, int hi,',
      '            int i, int v) {',
      '  if (lo == hi) { tree[node]=v; return; }',
      '  int mid = (lo + hi) / 2;',
      '  if (i <= mid)',
      '    update(2*node+1, lo, mid, i, v);',
      '  else',
      '    update(2*node+2, mid+1, hi, i, v);',
      '  tree[node] = tree[2*node+1]',
      '             + tree[2*node+2];',
      '}'
    ].join('\n'))
  };
  var codeBox = k.h('div');

  function rng(lo, hi) { return lo === hi ? 'a[' + lo + ']' : '[' + lo + '..' + hi + ']'; }
  function fullTree() {
    var T = {};
    (function b(node, lo, hi) {
      if (lo === hi) { T[node] = A[lo]; return; }
      var m = (lo + hi) >> 1; b(2 * node + 1, lo, m); b(2 * node + 2, m + 1, hi);
      T[node] = T[2 * node + 1] + T[2 * node + 2];
    })(0, 0, A.length - 1);
    return T;
  }
  function build() {
    var f = [], n = A.length;
    if (mode === 'build') {
      var T = {}, done = {};
      f.push({ vals: {}, cls: {}, line: 1, v: { 'nodes filled': 0 }, note: 'The array has <b>' + n + '</b> numbers. Every box will hold the sum of one stretch of the array: the root holds all of it, each child holds one half of its parent. Nothing is filled yet.' });
      var cnt = 0;
      (function b(node, lo, hi) {
        if (lo === hi) {
          T[node] = A[lo]; done[node] = 1; cnt++;
          var c = {}; Object.keys(done).forEach(function (x) { c[x] = 'done'; }); c[node] = 'active';
          f.push({ vals: k.clone(T), cls: c, line: 3, v: { 'nodes filled': cnt }, note: 'Leaf ' + rng(lo, hi) + ' covers one element, so it just copies it: <b>' + A[lo] + '</b>.' });
          return;
        }
        var m = (lo + hi) >> 1; b(2 * node + 1, lo, m); b(2 * node + 2, m + 1, hi);
        T[node] = T[2 * node + 1] + T[2 * node + 2]; done[node] = 1; cnt++;
        var c2 = {}; Object.keys(done).forEach(function (x) { c2[x] = 'done'; });
        c2[node] = 'active'; c2[2 * node + 1] = 'compare'; c2[2 * node + 2] = 'compare';
        f.push({ vals: k.clone(T), cls: c2, line: [8, 9], v: { 'nodes filled': cnt }, note: 'Both halves of ' + rng(lo, hi) + ' are ready, so its sum is ' + T[2 * node + 1] + ' + ' + T[2 * node + 2] + ' = <b>' + T[node] + '</b>. Children are always finished before their parent.' });
      })(0, 0, n - 1);
      var all = {}; Object.keys(T).forEach(function (x) { all[x] = 'done'; });
      f.push({ vals: T, cls: all, line: null, v: { 'nodes filled': cnt }, note: 'Done: <b>' + cnt + ' boxes</b> for ' + n + ' numbers (always 2n − 1). Each box was filled once with one addition, so the build costs O(n).' });
      return f;
    }
    var T0 = fullTree();
    if (mode === 'query') {
      var cls = {}, visited = 0, used = [], sum = 0;
      var l = QL, r = QR;
      f.push({ vals: T0, cls: {}, band: [l, r], line: null, v: { visited: 0, used: '–', 'sum so far': 0 }, note: 'Question: the sum of a[' + l + '..' + r + ']. Scanning would read ' + (r - l + 1) + ' numbers. Instead, start at the root and look for boxes that sit <b>completely inside</b> the range.' });
      (function q(node, lo, hi) {
        visited++;
        if (r < lo || hi < l) {
          cls[node] = 'dim';
          f.push({ vals: T0, cls: k.clone(cls), band: [l, r], line: 3, v: { visited: visited, used: used.join(' + ') || '–', 'sum so far': sum }, note: 'Box ' + rng(lo, hi) + ' does not touch ' + l + '..' + r + ' at all. Return 0 and do not look inside it.' });
          return 0;
        }
        if (l <= lo && hi <= r) {
          cls[node] = 'path'; used.push(T0[node]); sum += T0[node];
          f.push({ vals: T0, cls: k.clone(cls), band: [l, r], line: [4, 5], v: { visited: visited, used: used.join(' + '), 'sum so far': sum }, note: 'Box ' + rng(lo, hi) + ' lies completely inside the range. Its stored sum <b>' + T0[node] + '</b> is used as it is, without reading the ' + (hi - lo + 1) + ' element' + (hi > lo ? 's' : '') + ' under it.' });
          return T0[node];
        }
        cls[node] = 'compare';
        f.push({ vals: T0, cls: k.clone(cls), band: [l, r], line: [6, 7, 8], v: { visited: visited, used: used.join(' + ') || '–', 'sum so far': sum }, note: 'Box ' + rng(lo, hi) + ' only partly overlaps ' + l + '..' + r + ', so its sum ' + T0[node] + ' is no use. Split it and ask both halves.' });
        var m = (lo + hi) >> 1;
        return q(2 * node + 1, lo, m) + q(2 * node + 2, m + 1, hi);
      })(0, 0, n - 1);
      f.push({ vals: T0, cls: cls, band: [l, r], line: null, v: { visited: visited, used: used.join(' + '), 'sum so far': sum }, note: 'Answer: <b>' + used.join(' + ') + ' = ' + sum + '</b>. The query visited ' + visited + ' of ' + (2 * n - 1) + ' boxes and used ' + used.length + '. At each level at most two boxes are used and at most four are visited, so the cost is O(log n) however wide the range is.' });
      return f;
    }
    /* update */
    var T = k.clone(T0), path = [], i = UI, v = UV, old = A[i];
    f.push({ vals: k.clone(T), cls: {}, band: [i, i], line: null, v: { 'a[i]': old, 'new value': v, 'boxes changed': 0 }, note: 'Set a[' + i + '] from ' + old + ' to <b>' + v + '</b>. Only the boxes whose stretch contains position ' + i + ' hold a sum that includes it. There is one such box per level.' });
    var changed = 0;
    (function u(node, lo, hi) {
      path.push(node);
      var c = {}; path.forEach(function (p) { c[p] = 'compare'; }); c[node] = 'active';
      if (lo === hi) {
        T[node] = v; changed++;
        c[node] = 'active';
        f.push({ vals: k.clone(T), cls: c, band: [i, i], line: 3, v: { 'a[i]': v, 'new value': v, 'boxes changed': changed }, note: 'Reached the leaf ' + rng(lo, hi) + '. Write <b>' + v + '</b> into it. Now walk back up and fix each sum on the way.' });
        return;
      }
      var m = (lo + hi) >> 1;
      f.push({ vals: k.clone(T), cls: c, band: [i, i], line: i <= m ? [5, 6] : [7, 8], v: { 'a[i]': old, 'new value': v, 'boxes changed': changed }, note: 'Box ' + rng(lo, hi) + ' contains position ' + i + '. Its middle is ' + m + ', so go ' + (i <= m ? 'left' : 'right') + '. The other half does not contain ' + i + ' and is never touched.' });
      if (i <= m) u(2 * node + 1, lo, m); else u(2 * node + 2, m + 1, hi);
      var before = T[node];
      T[node] = T[2 * node + 1] + T[2 * node + 2]; changed++;
      var c2 = {}; path.forEach(function (p) { c2[p] = 'done'; }); c2[node] = 'active';
      f.push({ vals: k.clone(T), cls: c2, band: [i, i], line: [9, 10], v: { 'a[i]': v, 'new value': v, 'boxes changed': changed }, note: 'Back at ' + rng(lo, hi) + ': recompute ' + T[2 * node + 1] + ' + ' + T[2 * node + 2] + ' = <b>' + T[node] + '</b> (it was ' + before + ').' });
    })(0, 0, n - 1);
    var c3 = {}; path.forEach(function (p) { c3[p] = 'done'; });
    f.push({ vals: T, cls: c3, band: [i, i], line: null, v: { 'a[i]': v, 'new value': v, 'boxes changed': changed }, note: 'Done: <b>' + changed + ' boxes</b> changed, one per level, which is the height of the tree, about log₂ n + 1. Every other box still holds a correct sum, because its stretch does not include position ' + i + '.' });
    return f;
  }
  function draw(fr) {
    view.draw({ vals: fr.vals, cls: fr.cls, band: fr.band });
    vars.set(fr.v);
    codes[mode].line(fr.line);
  }
  function remake() {
    view = p24SegView(k, A.length);
    holder.textContent = ''; holder.appendChild(view.el);
    codeBox.textContent = ''; codeBox.appendChild(codes[mode].el);
  }
  var qIn = k.input({ label: 'query l r', name: 'Query l r', value: QL + ' ' + QR, width: 110,
    help: 'The range to add up, two positions from 0 to 7 (shown in Range query mode). Widen it to 0 7 and the answer is one box, the root. A range like 1 6 needs four boxes, yet the visit count stays small, because at most two boxes per level are used whatever the width.', on: function (s) {
    var a = k.ints(s, { min: 0, max: A.length - 1, minLen: 2, maxLen: 2 }); var ok = a && a[0] <= a[1]; qIn.bad(!ok);
    if (ok) { QL = a[0]; QR = a[1]; player.set(build()); }
  } });
  function showInputs() { qIn.style.display = mode === 'query' ? '' : 'none'; }
  var seg = k.seg([['build', 'Build'], ['query', 'Range query'], ['update', 'Point update']], mode, function (m) {
    mode = m; showInputs(); codeBox.textContent = ''; codeBox.appendChild(codes[mode].el); player.set(build());
  }, { name: 'Operation',
    help: '<b>Build</b> fills the boxes bottom up: each box holds the sum of its two children. <b>Range query</b> adds up a[l..r] from a few whole boxes. <b>Point update</b> sets a[3] to 9 and fixes only the 4 boxes above it, one per level.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(qIn));
  showInputs();
  remake();
  body.appendChild(k.split(k.stage(holder, vars.el), codeBox));
  body.appendChild(k.legend([['active', 'box being worked on'], ['compare', 'partly inside: split it'], ['path', 'fully inside: sum used'], ['dim', 'outside: skipped'], ['done', 'finished']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 2. Lazy propagation ---------- */
DSA.viz('p24-lazy', function (body, k) {
  var INIT = [3, 1, 4, 1, 5, 9, 2, 6], n = 8;
  var T, L, mode = 'add', OL = 2, OR = 7, OV = 3, history = [];   /* every add is +3 */
  var view = p24SegView(k, n), vars = k.vars();
  function reset() {
    T = {}; L = {};
    (function b(node, lo, hi) {
      L[node] = 0;
      if (lo === hi) { T[node] = INIT[lo]; return; }
      var m = (lo + hi) >> 1; b(2 * node + 1, lo, m); b(2 * node + 2, m + 1, hi);
      T[node] = T[2 * node + 1] + T[2 * node + 2];
    })(0, 0, n - 1);
    history = [];
  }
  function rng(lo, hi) { return lo === hi ? 'a[' + lo + ']' : '[' + lo + '..' + hi + ']'; }
  function stale() {
    var s = {};
    view.nodes.forEach(function (q) {
      var p = q.id;
      while (p > 0) { p = (p - 1) >> 1; if (L[p]) { s[q.id] = 1; break; } }
    });
    return s;
  }
  function tags() { var t = {}; Object.keys(L).forEach(function (id) { if (L[id]) t[id] = (L[id] > 0 ? '+' : '') + L[id]; }); return t; }
  function pending() { return Object.keys(L).filter(function (id) { return L[id]; }).length; }
  function build() {
    var f = [], cls = {}, touched = 0, l = OL, r = OR, v = OV;
    function snap(o) { o.vals = k.clone(T); o.tags = tags(); o.stale = stale(); o.cls = k.clone(cls); o.band = [l, r]; o.v = { 'boxes touched': touched, 'tags waiting': pending() }; f.push(o); }
    function apply(node, lo, hi, val) { T[node] += val * (hi - lo + 1); if (lo !== hi) L[node] += val; }
    function push(node, lo, hi) {
      if (!L[node]) return;
      var m = (lo + hi) >> 1, val = L[node];
      apply(2 * node + 1, lo, m, val); apply(2 * node + 2, m + 1, hi, val); L[node] = 0;
      cls[2 * node + 1] = 'frontier'; cls[2 * node + 2] = 'frontier';
      snap({ note: 'Box ' + rng(lo, hi) + ' carries an unpaid tag of <b>' + (val > 0 ? '+' : '') + val + '</b>, and the work must look inside it. Push the tag down first: each child adds ' + val + ' × its length to its sum and takes the tag. The parent\'s tag is cleared.' });
    }
    if (mode === 'add') {
      snap({ note: 'Add <b>' + v + '</b> to every element of a[' + l + '..' + r + ']. Doing it leaf by leaf would touch ' + (r - l + 1) + ' leaves and every box above them. Instead, stop at boxes that lie completely inside the range.' });
      (function add(node, lo, hi) {
        touched++;
        if (r < lo || hi < l) { cls[node] = 'dim'; snap({ note: 'Box ' + rng(lo, hi) + ' is outside the range. Nothing changes here.' }); return; }
        if (l <= lo && hi <= r) {
          apply(node, lo, hi, v); cls[node] = 'path';
          snap({ note: 'Box ' + rng(lo, hi) + ' is completely inside. Its sum grows by ' + v + ' × ' + (hi - lo + 1) + ' = ' + (v * (hi - lo + 1)) + ', to <b>' + T[node] + '</b>. ' + (lo === hi ? 'It is a leaf, so nothing is owed below.' : 'Instead of visiting the ' + (hi - lo + 1) + ' leaves below, write the tag <b>+' + L[node] + '</b> on it: "my children still owe this". Stop here.') });
          return;
        }
        cls[node] = 'compare';
        snap({ note: 'Box ' + rng(lo, hi) + ' is only partly inside. You have to go into its children.' });
        push(node, lo, hi);
        var m = (lo + hi) >> 1;
        add(2 * node + 1, lo, m); add(2 * node + 2, m + 1, hi);
        T[node] = T[2 * node + 1] + T[2 * node + 2]; cls[node] = 'active';
        snap({ note: 'Back at ' + rng(lo, hi) + ': its sum is its children\'s sums again, <b>' + T[node] + '</b>.' });
      })(0, 0, n - 1);
      history.push('add ' + v + ' to [' + l + '..' + r + ']');
      snap({ note: 'Done after ' + touched + ' boxes. The faded boxes below a tag show sums that are out of date, and that is allowed: no question has needed them yet. A later query or add that passes through a tag pushes it one level down.' });
    } else {
      var sum = 0, parts = [];
      snap({ note: 'Sum of a[' + l + '..' + r + ']. Same walk as a plain query, with one extra rule: before going inside a box with a tag, push the tag down.' });
      (function q(node, lo, hi) {
        touched++;
        if (r < lo || hi < l) { cls[node] = 'dim'; snap({ note: 'Box ' + rng(lo, hi) + ' is outside the range. Skip it.' }); return; }
        if (l <= lo && hi <= r) {
          cls[node] = 'path'; sum += T[node]; parts.push(T[node]);
          snap({ note: 'Box ' + rng(lo, hi) + ' is completely inside. Its sum <b>' + T[node] + '</b> is correct, because every tag above it has already been pushed down on the way here. Sum so far ' + sum + '.' });
          return;
        }
        cls[node] = 'compare';
        snap({ note: 'Box ' + rng(lo, hi) + ' is only partly inside. Look at its children.' });
        push(node, lo, hi);
        var m = (lo + hi) >> 1; q(2 * node + 1, lo, m); q(2 * node + 2, m + 1, hi);
      })(0, 0, n - 1);
      history.push('sum [' + l + '..' + r + '] = ' + sum);
      snap({ note: 'Answer: <b>' + parts.join(' + ') + ' = ' + sum + '</b>, after ' + touched + ' boxes. Tags that this query did not pass through are still waiting, and that costs nothing.' });
    }
    return f;
  }
  function draw(fr) { view.draw(fr); vars.set(fr.v); log.textContent = history.length ? 'so far: ' + history.join(' · ') : ''; }
  var log = k.h('div', { class: 'muted small', style: { marginTop: '6px' } });
  var rangeIn = k.input({ label: 'range l r (0 to 7)', name: 'Range l r', value: OL + ' ' + OR, width: 120,
    help: 'The positions the next Run it works on. A wide range such as 0 7 is one box with a tag at the root. A range that cuts through boxes, such as 4 5 after the first add, has to pass tags and so pushes them down a level.', on: function (s) {
    var a = k.ints(s, { min: 0, max: 7, minLen: 2, maxLen: 2 }); var ok = a && a[0] <= a[1]; rangeIn.bad(!ok); if (ok) { OL = a[0]; OR = a[1]; }
  } });
  var seg = k.seg([['add', 'Add 3 to range'], ['sum', 'Sum of range']], mode, function (m) { mode = m; }, { name: 'Operation',
    help: '<b>Add 3 to range</b> stops at boxes fully inside the range and leaves a tag (+3) instead of visiting the leaves. <b>Sum of range</b> walks the same way, and pushes a tag down one level whenever it has to look inside a tagged box.' });
  body.appendChild(k.tools(seg, rangeIn,
    k.button('Run it', function () { player.set(build()); player.play(); }, 'primary', 'Runs the chosen operation on the current range and plays it. The tree keeps its state between runs, so tags left by one run are still there for the next; the line under the tree lists what you have run.'),
    k.button('Reset', function () { reset(); mode = 'add'; seg.set('add'); OL = 2; OR = 7; rangeIn.input.value = '2 7'; player.set(build()); })));
  body.appendChild(k.stage(view.el, vars.el, log));
  body.appendChild(k.h('div', { class: 'viz-legend' },
    k.h('span', k.h('i', { class: 's-path' }), 'fully inside'), k.h('span', k.h('i', { class: 's-compare' }), 'partly inside'),
    k.h('span', k.h('i', { class: 's-frontier' }), 'just received a pushed tag'),
    k.h('span', k.h('i', { class: 'p24-swatch', style: { background: 'var(--v-compare)', borderRadius: '9px' } }), 'tag: add still owed below'),
    k.h('span', k.h('i', { style: { borderStyle: 'dashed', opacity: '.55' } }), 'sum out of date until a push')));
  reset();
  var player = k.player({ frames: build(), draw: draw, interval: 1600 });
});

/* ---------- 3. Fenwick tree with lowbit jumps ---------- */
DSA.viz('p24-fenwick', function (body, k) {
  var N = 16, A, T, mode = 'query', I = 13, D = 3, seed = 7;   /* every add is +3, on fixed numbers */
  var holder = k.h('div'), vars = k.vars();
  var code = { query: k.code([
      'int prefix(int i) {      // a[1..i]',
      '  int s = 0;',
      '  for (; i > 0; i -= i & -i)',
      '    s += tree[i];',
      '  return s;',
      '}'
    ].join('\n')), update: k.code([
      'void add(int i, int d) { // a[i] += d',
      '  for (; i <= n; i += i & -i)',
      '    tree[i] += d;',
      '}'
    ].join('\n')) };
  var codeBox = k.h('div');
  function low(i) { return i & -i; }
  function fresh() {
    var r = k.rng(seed); A = [0]; for (var i = 1; i <= N; i++) A.push(Math.floor(r() * 9) + 1);
    T = [0]; for (i = 1; i <= N; i++) { var s = 0; for (var j = i - low(i) + 1; j <= i; j++) s += A[j]; T.push(s); }
  }
  function bin(i) { var s = i.toString(2); while (s.length < 5) s = '0' + s; return s; }
  /* geometry */
  var X0 = 96, CW = 18, RH = 21, Y0 = 58;
  function draw(fr) {
    var svg = k.s('svg', { viewBox: '0 0 440 ' + (Y0 + N * RH + 8), role: 'img', 'aria-label': 'Fenwick tree slots and the ranges they cover' });
    svg.appendChild(k.s('text', { class: 'p24-head', x: 26, y: 14, 'text-anchor': 'end', text: 'i' }));
    svg.appendChild(k.s('text', { class: 'p24-head', x: 36, y: 14, text: 'binary' }));
    svg.appendChild(k.s('text', { class: 'p24-head', x: X0, y: 14, text: 'tree[i] covers these a[j]' }));
    svg.appendChild(k.s('text', { class: 'p24-head', x: 436, y: 14, 'text-anchor': 'end', text: 'tree[i]' }));
    /* the array row */
    svg.appendChild(k.s('text', { class: 'p24-soft', x: 26, y: 38, 'text-anchor': 'end', text: 'a' }));
    for (var j = 1; j <= N; j++) {
      var cst = fr.cells && fr.cells[j] ? ' s-' + fr.cells[j] : '';
      svg.appendChild(k.s('g', { class: 'g-node' + cst },
        k.s('rect', { x: X0 + (j - 1) * CW + 1, y: 25, width: CW - 2, height: 22, rx: 4 }),
        k.s('text', { x: X0 + (j - 1) * CW + CW / 2, y: 36, text: fr.a[j], style: { fontSize: '12px' } })));
    }
    for (var i = 1; i <= N; i++) {
      var y = Y0 + (i - 1) * RH, lb = low(i), st = fr.rows && fr.rows[i];
      svg.appendChild(k.s('text', { class: 'p24-txt', x: 26, y: y + 14, 'text-anchor': 'end', text: i }));
      var b = bin(i), lowPos = b.length - 1 - Math.log2(lb);
      var tx = k.s('text', { class: 'p24-soft', x: 36, y: y + 14 });
      for (var c = 0; c < b.length; c++) tx.appendChild(k.s('tspan', { class: c === lowPos ? 'p24-low' : null, text: b[c] }));
      svg.appendChild(tx);
      for (j = 1; j <= N; j++) svg.appendChild(k.s('rect', { class: 'p24-cell', x: X0 + (j - 1) * CW + 7, y: y + 9, width: 4, height: 4, rx: 2, style: { opacity: .6 } }));
      svg.appendChild(k.s('g', { class: 'g-node' + (st ? ' s-' + st : '') },
        k.s('rect', { x: X0 + (i - lb) * CW + 1, y: y + 3, width: lb * CW - 2, height: RH - 6, rx: 5 })));
      svg.appendChild(k.s('text', { class: 'p24-txt', x: 436, y: y + 14, 'text-anchor': 'end', text: fr.t[i], style: st ? { fill: 'var(--accent-ink)', fontWeight: 800 } : null }));
    }
    holder.textContent = ''; holder.appendChild(svg);
    vars.set(fr.v);
    code[mode].line(fr.line);
  }
  function build() {
    var f = [], rows = {}, cells = {}, i;
    if (mode === 'query') {
      var s = 0, hops = 0; i = I;
      f.push({ a: A.slice(), t: T.slice(), rows: {}, cells: {}, line: 2, v: { i: i, binary: bin(i), sum: 0, hops: 0 }, note: 'Find a[1] + … + a[' + I + ']. Each slot tree[i] holds the sum of a run of elements that <b>ends at i</b>. The run is as long as the lowest 1-bit of i (pink in the binary column).' });
      while (i > 0) {
        var lb = low(i);
        rows[i] = 'active';
        for (var j = i - lb + 1; j <= i; j++) cells[j] = 'path';
        s += T[i]; hops++;
        f.push({ a: A, t: T, rows: k.clone(rows), cells: k.clone(cells), line: [3, 4], v: { i: i, binary: bin(i), sum: s, hops: hops }, note: 'i = ' + i + ' = <b>' + bin(i) + '</b>. Its lowest 1-bit is worth ' + lb + ', so tree[' + i + '] covers a[' + (i - lb + 1) + '..' + i + '] and holds ' + T[i] + '. sum = <b>' + s + '</b>. Now remove that bit: ' + i + ' − ' + lb + ' = ' + (i - lb) + '.' });
        rows[i] = 'done';
        i -= lb;
      }
      f.push({ a: A, t: T, rows: rows, cells: cells, line: 5, v: { i: 0, binary: bin(0), sum: s, hops: hops }, note: 'i is 0, so stop. a[1..' + I + '] = <b>' + s + '</b> from ' + hops + ' slots, one per 1-bit of ' + I + ' (' + bin(I) + '). A number up to n has at most log₂ n + 1 bits, so a prefix sum never needs more hops than that. A range sum a[l..r] is prefix(r) − prefix(l − 1).' });
      return f;
    }
    var t = T.slice(), a = A.slice(), hopsU = 0; i = I;
    a[I] += D;
    cells[I] = 'active';
    f.push({ a: a.slice(), t: t.slice(), rows: {}, cells: k.clone(cells), line: 1, v: { i: i, binary: bin(i), 'added to': '–', hops: 0 }, note: 'Add <b>' + D + '</b> to a[' + I + ']. Every slot whose run contains position ' + I + ' must grow by ' + D + '. Adding the lowest 1-bit to i jumps exactly to the next such slot.' });
    var list = [];
    while (i <= N) {
      var lb2 = low(i);
      t[i] += D; hopsU++; list.push(i);
      rows[i] = 'active';
      f.push({ a: a.slice(), t: t.slice(), rows: k.clone(rows), cells: k.clone(cells), line: [2, 3], v: { i: i, binary: bin(i), 'added to': list.join(', '), hops: hopsU }, note: 'i = ' + i + ' = <b>' + bin(i) + '</b>. tree[' + i + '] covers a[' + (i - lb2 + 1) + '..' + i + '], which includes position ' + I + ', so it becomes <b>' + t[i] + '</b>. Next: ' + i + ' + ' + lb2 + ' = ' + (i + lb2) + (i + lb2 > N ? ', past n = ' + N + '.' : '.') });
      rows[i] = 'done';
      i += lb2;
    }
    f.push({ a: a, t: t, rows: rows, cells: cells, line: null, v: { i: i, binary: i < 32 ? bin(i) : '–', 'added to': list.join(', '), hops: hopsU }, note: 'Done: ' + hopsU + ' slots changed (' + list.join(', ') + '). Each jump moves the lowest 1-bit at least one place left, so there are at most log₂ n + 1 jumps. No other slot includes position ' + I + '.' });
    return f;
  }
  fresh();
  var iIn = k.slider({ label: 'i =', name: 'i', min: 1, max: N, value: I, width: 160,
    help: 'The position to read up to or to add at. The number of slots used is the number of 1 bits in i: i = 8 (01000) reads one slot, i = 15 (01111) reads four. An add at i = 1 climbs through 1, 2, 4, 8, 16.', on: function (v) { I = v; player.set(build()); } });
  var seg = k.seg([['query', 'Prefix sum a[1..i]'], ['update', 'Add 3 to a[i]']], mode, function (m) {
    mode = m; codeBox.textContent = ''; codeBox.appendChild(code[mode].el); player.set(build());
  }, { name: 'Operation',
    help: '<b>Prefix sum</b> starts at i and removes the lowest 1 bit each hop, so it walks down to 0. <b>Add 3</b> starts at i and adds the lowest 1 bit each hop, so it walks up past 16. Both touch at most 5 slots for 16 numbers, because each hop moves one bit.' });
  body.appendChild(k.tools(seg, iIn));
  codeBox.appendChild(code.query.el);
  body.appendChild(k.stage(holder, vars.el));
  body.appendChild(codeBox);
  body.appendChild(k.legend([['active', 'slot being read or changed'], ['done', 'slot already used'], ['path', 'elements covered so far']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1600 });
});

/* ---------- 4. Sparse table ---------- */
DSA.viz('p24-sparse', function (body, k) {
  var A = [7, 2, 9, 4, 6, 1, 8, 5], QL = 1, QR = 6;
  var holder = k.h('div'), grid = null, tape = k.tape({ name: 'the array a' }), vars = k.vars(), LOG = 0;
  function remake() {
    var n = A.length; LOG = 1; while ((1 << LOG) <= n) LOG++;
    var heads = []; for (var r = 0; r < LOG; r++) heads.push(String(1 << r));
    var ch = []; for (var c = 0; c < n; c++) ch.push(String(c));
    grid = k.grid({ rows: LOG, cols: n, rowHead: heads, colHead: ch, corner: 'len' });
    holder.textContent = ''; holder.appendChild(grid.el);
  }
  function build() {
    var n = A.length, S = [A.slice()], f = [];
    for (var r = 1; r < LOG; r++) S.push([]);
    function snap(o) { o.S = S.map(function (row) { return row.slice(); }); f.push(o); }
    snap({ cls: {}, note: 'Each row holds the minimum of every window of one length: 1, 2, 4, 8 (2<sup>k</sup> for k = 0, 1, 2, 3). The top row is the array itself: a window of length 1 is one element.', v: { k: 0, 'window length': 1 } });
    for (r = 1; r < LOG; r++) {
      var h = 1 << (r - 1);
      for (var i = 0; i + (1 << r) <= n; i++) {
        S[r][i] = Math.min(S[r - 1][i], S[r - 1][i + h]);
        var c = {}; c[r + ',' + i] = 'active'; c[(r - 1) + ',' + i] = 'compare'; c[(r - 1) + ',' + (i + h)] = 'compare';
        if (i === 0 || r === LOG - 1) snap({ cls: c, note: 'min of a[' + i + '..' + (i + (1 << r) - 1) + '] is the smaller of its two halves of length ' + h + ': min(' + S[r - 1][i] + ', ' + S[r - 1][i + h] + ') = <b>' + S[r][i] + '</b>. Every cell in the row for length ' + (1 << r) + ' (k = ' + r + ') comes from the row above it this way, one step per cell.', v: { k: r, 'window length': 1 << r } });
      }
      var cr = {}; for (i = 0; i + (1 << r) <= n; i++) cr[r + ',' + i] = 'done';
      snap({ cls: cr, note: 'The row for length ' + (1 << r) + ' (k = ' + r + ') is complete: ' + (n - (1 << r) + 1) + ' windows of length ' + (1 << r) + '. There are about log₂ n rows of at most n cells, so the table costs O(n log n) time and memory.', v: { k: r, 'window length': 1 << r } });
    }
    var len = QR - QL + 1, kk = 0; while ((1 << (kk + 1)) <= len) kk++;
    var j2 = QR - (1 << kk) + 1, x = S[kk][QL], y = S[kk][j2], c2 = {};
    c2[kk + ',' + QL] = 'frontier'; c2[kk + ',' + j2] = 'compare'; if (QL === j2) c2[kk + ',' + QL] = 'active';
    snap({ cls: {}, q: true, note: 'Query: min of a[' + QL + '..' + QR + '], length ' + len + '. Take the largest power of two that fits: 2<sup>' + kk + '</sup> = ' + (1 << kk) + ' (in Java, <code>31 − numberOfLeadingZeros(' + len + ')</code>).', v: { len: len, k: kk, '2^k': 1 << kk } });
    snap({ cls: c2, q: true, A: [QL, QL + (1 << kk) - 1], B: [j2, QR], note: 'One window starts at l = ' + QL + ', one ends at r = ' + QR + '. Together they cover the whole range, overlapping in the middle. min(' + x + ', ' + y + ') = <b>' + Math.min(x, y) + '</b>. Two reads, whatever the length: O(1). Counting an element twice is harmless for min, but it would be wrong for sum.', v: { len: len, k: kk, '2^k': 1 << kk, answer: Math.min(x, y) } });
    return f;
  }
  function draw(fr) {
    grid.set({ v: function (r, c) { return fr.S[r] && fr.S[r][c] != null ? fr.S[r][c] : null; }, cls: function (r, c) { if (fr.cls[r + ',' + c]) return fr.cls[r + ',' + c]; return fr.S[r] && fr.S[r][c] == null && (c + (1 << r) > A.length) ? 'dim' : null; } });
    var cl = {};
    if (fr.A) for (var i = 0; i < A.length; i++) {
      var inA = i >= fr.A[0] && i <= fr.A[1], inB = i >= fr.B[0] && i <= fr.B[1];
      cl[i] = inA && inB ? 'active' : inA ? 'frontier' : inB ? 'compare' : 'dim';
    }
    tape.set({ items: A, cls: cl, win: fr.q ? [QL, QR] : null });
    vars.set(fr.v);
  }
  var qIn = k.input({ label: 'query l r (0 to 7)', name: 'Query l r', value: QL + ' ' + QR, width: 130,
    help: 'The range to take the minimum of; the widget jumps to the answer. Any length is covered by two windows of the largest power of two that fits, one from each end. For 1 5 (length 5) two windows of 4 overlap on a[2..4]; for 2 5 (length 4) both windows are the same one.', on: function (s) {
    var a = k.ints(s, { min: 0, max: A.length - 1, minLen: 2, maxLen: 2 }); var ok = a && a[0] <= a[1]; qIn.bad(!ok);
    if (ok) { QL = a[0]; QR = a[1]; var fr = build(); player.set(fr); player.go(fr.length - 1); }
  } });
  body.appendChild(k.tools(qIn));
  remake();
  body.appendChild(k.stage(holder, tape.el, vars.el));
  body.appendChild(k.legend([['active', 'cell being filled (or in both windows)'], ['compare', 'cells it reads / right window'], ['frontier', 'left window'], ['done', 'row complete']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. Which range structure for this workload ---------- */
DSA.viz('p24-cost', function (body, k) {
  var E = 6, U = 50, OPS = 1e6;
  var svg = k.s('svg', { viewBox: '0 0 440 268', role: 'img', 'aria-label': 'total work of each range structure' });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  function lg(x) { return Math.log(x) / Math.LN2; }
  function sup(e) { var m = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }; return String(e).split('').map(function (c) { return m[c]; }).join(''); }
  function sci(x) { if (x < 1000) return String(Math.round(x)); var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e); return m.toFixed(1) + ' × 10' + sup(e); }
  function when(steps) {
    var s = steps / 1e9;
    if (s < 1e-3) return 'under a millisecond';
    if (s < 1) return Math.round(s * 1000) + ' ms';
    if (s < 120) return Math.round(s) + ' s';
    if (s < 7200) return Math.round(s / 60) + ' min';
    if (s < 172800) return Math.round(s / 3600) + ' hours';
    if (s < 3.2e7 * 2) return Math.round(s / 86400) + ' days';
    return Math.round(s / 3.15e7) + ' years';
  }
  function render() {
    var n = Math.pow(10, E), u = OPS * U / 100, q = OPS - u, L = Math.ceil(lg(n));
    var rows = [
      ['scan the array', 0 + q * n / 3 + u * 1],
      ['prefix sums', n + q * 2 + u * n / 2],
      ['sparse table', n * L + q * 2 + u * n * L],
      ['segment tree', 2 * n + q * 4 * L + u * L],
      ['Fenwick tree', n + q * 2 * L + u * L]
    ];
    var best = rows.reduce(function (b, r) { return r[1] < b[1] ? r : b; });
    var lo = 3, hi = 18, X0 = 120, W = 300;
    function px(v) { return X0 + W * (k.clamp(Math.log10(Math.max(v, 1)), lo, hi) - lo) / (hi - lo); }
    svg.textContent = '';
    [3, 6, 9, 12, 15, 18].forEach(function (e) {
      var x = px(Math.pow(10, e));
      svg.appendChild(k.s('line', { x1: x, x2: x, y1: 8, y2: 226, style: { stroke: 'var(--border)', strokeWidth: 1 } }));
      svg.appendChild(k.s('text', { class: 'p24-soft', x: x, y: 244, 'text-anchor': 'middle', text: '10' + sup(e) }));
    });
    svg.appendChild(k.s('text', { class: 'p24-soft', x: X0 + W / 2, y: 262, 'text-anchor': 'middle', text: 'total steps for 10⁶ operations (log scale)' }));
    rows.forEach(function (r, i) {
      var y = 14 + i * 44, isBest = r === best;
      svg.appendChild(k.s('text', { class: 'p24-txt', x: X0 - 8, y: y + 15, 'text-anchor': 'end', text: r[0] }));
      svg.appendChild(k.s('g', { class: 'g-node' + (isBest ? ' s-done' : '') }, k.s('rect', { class: 'viz-glide', x: X0, y: y, width: Math.max(4, px(r[1]) - X0), height: 22, rx: 6 })));
      svg.appendChild(k.s('text', { class: 'p24-soft', x: X0 + 4, y: y + 36, text: sci(r[1]) + ' steps, about ' + when(r[1]) }));
    });
    out.firstChild.innerHTML = 'Array of <b>10' + sup(E) + '</b> numbers, 10⁶ operations, <b>' + U + '%</b> of them updates. Fewest steps: <b>' + best[0] + '</b>. ' +
      (U === 0 ? 'With no updates at all, prefix sums answer each query with two reads, and nothing beats that.' :
       U === 100 ? 'With only updates, a plain array wins: each update is one write and nobody ever asks.' :
       'As soon as updates and queries mix, the O(n) cost per operation of the static structures dominates, and the O(log n) trees win by many orders of magnitude.');
  }
  body.appendChild(k.tools(
    k.slider({ label: 'array size n =', name: 'Array size n', min: 3, max: 9, value: E, width: 170, fmt: function (v) { return '10' + sup(v); },
      help: 'How many numbers the structure holds. The O(n) costs (a scan, rewriting prefix sums) grow ten times per notch, while the O(log n) trees barely move. At 10³ every bar is small; at 10⁹ the gap between the trees and the rest is huge.', on: function (v) { E = v; render(); } }),
    k.slider({ label: 'share of updates', name: 'Share of updates', min: 0, max: 100, step: 5, value: U, width: 170, fmt: function (v) { return v + '%'; },
      help: 'What part of the million operations change a value; the rest are range queries. At 0% prefix sums win (no update ever breaks them). At 100% a plain array wins (one write each). Anywhere in between the Fenwick tree wins, with the segment tree close behind, because both kinds of operation cost O(log n).', on: function (v) { U = v; render(); } })));
  body.appendChild(k.stage(svg));
  body.appendChild(out);
  body.appendChild(k.h('p', { class: 'muted small', style: { margin: '8px 2px 0' } }, 'Model: one step is one array read or write; about 10⁹ steps a second. A scanned range averages n/3 elements; a prefix-sum update rewrites n/2 entries on average; the sparse table is rebuilt after each update.'));
  render();
});

/* ---------- 6. Red-black tree insert ---------- */
DSA.viz('p24-rb', function (body, k) {
  var KEYS = [10, 20, 30, 40, 50, 60, 70, 80];
  var W = 440, H = 300;
  var g = k.graph({ w: W, h: H, nodes: [], edges: [], r: 18, label: 'red-black tree' });
  var vars = k.vars();
  var wrap = k.h('div', { class: 'p24-rb' }, g.el);
  function snapTree(root) {
    function rec(x) { return x ? { id: 'k' + x.v, v: x.v, c: x.c, l: rec(x.l), r: rec(x.r) } : null; }
    return rec(root);
  }
  function height(x) { return x ? 1 + Math.max(height(x.l), height(x.r)) : 0; }
  function bstHeight(keys) {
    var root = null;
    keys.forEach(function (v) {
      if (!root) { root = { v: v }; return; }
      var c = root; for (;;) { if (v === c.v) return; var d = v < c.v ? 'l' : 'r'; if (!c[d]) { c[d] = { v: v }; return; } c = c[d]; }
    });
    return height(root);
  }
  function build() {
    var root = null, f = [], seen = [];
    function snap(o) { o.tree = snapTree(root); o.h = height(root); o.bh = bstHeight(seen); o.n = seen.length; f.push(o); }
    function rot(x, dir) { /* dir 'l': x's right child comes up */
      var y = dir === 'l' ? x.r : x.l;
      if (dir === 'l') { x.r = y.l; if (y.l) y.l.p = x; } else { x.l = y.r; if (y.r) y.r.p = x; }
      y.p = x.p;
      if (!x.p) root = y; else if (x === x.p.l) x.p.l = y; else x.p.r = y;
      if (dir === 'l') y.l = x; else y.r = x;
      x.p = y;
    }
    snap({ note: 'An empty tree. Keys arrive in the order you typed. Each new key goes in as a <b>red</b> leaf, then the colour rules are repaired.' });
    KEYS.forEach(function (v) {
      if (seen.indexOf(v) >= 0) { snap({ note: v + ' is already in the tree, so nothing changes.' }); return; }
      seen.push(v);
      var z = { v: v, c: 'R' }, p = null, c = root;
      while (c) { p = c; c = v < c.v ? c.l : c.r; }
      z.p = p;
      if (!p) root = z; else if (v < p.v) p.l = z; else p.r = z;
      var hl = {}; hl['k' + v] = 'active';
      snap({ hl: hl, badge: { ['k' + v]: 'new' }, note: 'Insert <b>' + v + '</b> as in any search tree: ' + (p ? 'go down by comparing, and hang it ' + (v < p.v ? 'left' : 'right') + ' of ' + p.v + '. It starts red, so the count of black nodes on every path is unchanged.' : 'it becomes the root.') });
      while (z.p && z.p.c === 'R') {
        var par = z.p, gp = par.p, left = par === gp.l, un = left ? gp.r : gp.l;
        var b = {}; b['k' + z.v] = 'new'; b['k' + par.v] = 'parent'; if (un) b['k' + un.v] = 'uncle';
        if (un && un.c === 'R') {
          var h1 = {}; h1['k' + z.v] = 'active';
          snap({ hl: h1, badge: b, note: 'Red ' + z.v + ' has a red parent ' + par.v + ': two reds in a row break the rules. The uncle ' + un.v + ' is <b>red</b> too, so no rotation is needed: recolour.' });
          par.c = 'B'; un.c = 'B'; gp.c = 'R';
          var h2 = {}; h2['k' + gp.v] = 'active';
          snap({ hl: h2, note: 'Parent ' + par.v + ' and uncle ' + un.v + ' turn black, grandparent ' + gp.v + ' turns red. Every path through ' + gp.v + ' still has the same number of black nodes. But ' + gp.v + ' may now clash with its own parent, so check again from ' + gp.v + '.' });
          z = gp;
          continue;
        }
        var inside = left ? z === par.r : z === par.l;
        if (inside) {
          var h3 = {}; h3['k' + z.v] = 'active';
          snap({ hl: h3, badge: b, note: 'Red ' + z.v + ' under red ' + par.v + ', and the uncle is ' + (un ? 'black' : 'missing (counts as black)') + '. ' + z.v + ' sits on the <b>inside</b> of the bend, so first rotate at ' + par.v + ' to straighten it into a line.' });
          rot(par, left ? 'l' : 'r');
          z = par; par = z.p;
          var h4 = {}; h4['k' + z.v] = 'active'; h4['k' + par.v] = 'compare';
          snap({ hl: h4, note: 'Rotated at ' + z.v + '. Now ' + par.v + ' is above ' + z.v + ' in a straight line: the outside case.' });
        }
        var gp2 = par.p;
        var h5 = {}; h5['k' + par.v] = 'compare'; h5['k' + gp2.v] = 'active';
        snap({ hl: h5, badge: { ['k' + z.v]: 'new', ['k' + par.v]: 'parent' }, note: 'Outside case: rotate at the grandparent ' + gp2.v + ' so that ' + par.v + ' moves up, then swap their colours.' });
        rot(gp2, left ? 'r' : 'l');
        par.c = 'B'; gp2.c = 'R';
        var h6 = {}; h6['k' + par.v] = 'active';
        snap({ hl: h6, note: par.v + ' is now black with two red children (' + (par.l ? par.l.v : '') + ' and ' + (par.r ? par.r.v : '') + '). No red has a red parent, and black counts are equal. At most two rotations fixed it.' });
        break;
      }
      if (root.c === 'R') {
        root.c = 'B';
        var h7 = {}; h7['k' + root.v] = 'active';
        snap({ hl: h7, note: 'The root ' + root.v + ' became red. A root can always be made black: that adds one black node to every path at once, so the counts stay equal.' });
      }
    });
    snap({ note: 'All ' + seen.length + ' keys are in. Height <b>' + height(root) + '</b>. A plain search tree with the same insert order would have height ' + bstHeight(seen) + '. The rules guarantee height ≤ 2 log₂(n + 1), which is ' + (2 * Math.log2(seen.length + 1)).toFixed(1) + ' here.' });
    return f;
  }
  function layout(tree) {
    if (!tree) return { nodes: [], edges: [] };
    var n = 0, d = 0;
    (function c(x, dd) { if (!x) return; n++; d = Math.max(d, dd); c(x.l, dd + 1); c(x.r, dd + 1); })(tree, 0);
    var dx = Math.min(66, (W - 44) / Math.max(1, n - 1)), dy = Math.min(66, (H - 64) / Math.max(1, d));
    var L = k.treeLayout(tree, { dx: dx, dy: dy, pad: 22 });
    var shift = (W - L.w) / 2;
    L.nodes.forEach(function (q) { q.x += shift; q.y += 18; });
    return L;
  }
  function colours(tree, hl) {
    var st = {};
    (function c(x) { if (!x) return; st[x.id] = (x.c === 'R' ? 'red' : 'blk') + (hl && hl[x.id] ? ' ' + hl[x.id] : ''); c(x.l); c(x.r); })(tree);
    return st;
  }
  function draw(fr) {
    var L = layout(fr.tree);
    g.reshape(L);
    g.set({ node: colours(fr.tree, fr.hl), badge: fr.badge || {} });
    vars.set({ keys: fr.n, 'red-black height': fr.h, 'plain BST height': fr.bh });
  }
  var inp = k.input({ label: 'keys to insert, in order (up to 12, 1 to 99)', name: 'Keys to insert', value: KEYS.join(' '), width: 260,
    help: 'Your own insert order. Sorted keys make a plain search tree a chain as tall as the number of keys; the red-black height stays within 2 log₂(n + 1), because a rotation fires whenever one side gets too deep.', on: function (s) {
    var a = k.ints(s, { min: 1, max: 99, minLen: 1, maxLen: 12 }); inp.bad(!a); if (a) { KEYS = a; player.set(build()); }
  } });
  function preset(a) { return function () { KEYS = a; inp.input.value = a.join(' '); inp.bad(false); player.set(build()); }; }
  var exRow = k.tools(k.button('Sorted 10..80', preset([10, 20, 30, 40, 50, 60, 70, 80])), k.button('Inside bend: 30 10 20', preset([30, 10, 20])), k.button('Mixed', preset([41, 38, 31, 12, 19, 8, 45, 50, 3])));
  k.explain('Example orders', '<b>Sorted 10..80</b> is the worst case for a plain tree (height 8); here it stays at height 4. <b>Inside bend</b> makes the new red node an inner grandchild, so it needs two rotations instead of one. <b>Mixed</b> needs both fixes: some inserts only recolour, because the uncle is red, and others rotate. The tree ends at height 4 where a plain tree reaches 6.', exRow);
  body.appendChild(k.tools(inp)); body.appendChild(exRow);
  body.appendChild(k.stage(wrap, vars.el));
  body.appendChild(k.h('div', { class: 'viz-legend' },
    k.h('span', k.h('i', { class: 'p24-swatch', style: { background: 'var(--v-bad)' } }), 'red node'),
    k.h('span', k.h('i', { class: 'p24-swatch', style: { background: 'var(--bg-code)', border: '1px solid var(--border-strong)' } }), 'black node'),
    k.h('span', k.h('i', { class: 's-active' }), 'ring: node being fixed')));
  var player = k.player({ frames: build(), draw: draw, interval: 1800 });
});

/* ---------- 7. Calendar: TreeMap floor and ceiling ---------- */
DSA.viz('p24-calendar', function (body, k) {
  var book = [[9, 11], [13, 15], [18, 20]], cand = [10, 12];
  var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'bookings on a time line' });
  var pill = k.h('div', { class: 'p24-pill' }, k.h('i'), k.h('span'));
  var vars = k.vars();
  var list = k.h('div', { class: 'small', style: { fontFamily: 'var(--mono)', margin: '8px 0 0' } });
  function x(h) { return 22 + h * 16.5; }
  function floorOf(s) { var b = null; book.forEach(function (e) { if (e[0] <= s && (!b || e[0] > b[0])) b = e; }); return b; }
  function ceilOf(s) { var b = null; book.forEach(function (e) { if (e[0] >= s && (!b || e[0] < b[0])) b = e; }); return b; }
  function check() {
    var fl = floorOf(cand[0]), ce = ceilOf(cand[0]);
    var badF = fl && fl[1] > cand[0], badC = ce && ce[0] < cand[1];
    return { fl: fl, ce: ce, badF: badF, badC: badC, ok: !badF && !badC };
  }
  function render(msg) {
    var r = check();
    svg.textContent = '';
    svg.appendChild(k.s('line', { x1: x(0), x2: x(24), y1: 150, y2: 150, style: { stroke: 'var(--border-strong)', strokeWidth: 1.5 } }));
    for (var h = 0; h <= 24; h += 3) {
      svg.appendChild(k.s('line', { x1: x(h), x2: x(h), y1: 145, y2: 155, style: { stroke: 'var(--border-strong)' } }));
      svg.appendChild(k.s('text', { class: 'p24-soft', x: x(h), y: 172, 'text-anchor': 'middle', text: h + ':00' }));
    }
    svg.appendChild(k.s('text', { class: 'p24-head', x: 22, y: 20, text: 'BOOKED (the TreeMap)' }));
    svg.appendChild(k.s('text', { class: 'p24-head', x: 22, y: 92, text: 'NEW REQUEST' }));
    book.slice().sort(function (a, b) { return a[0] - b[0]; }).forEach(function (e) {
      var st = e === r.fl ? (r.badF ? 'bad' : 'compare') : e === r.ce ? (r.badC ? 'bad' : 'compare') : '';
      svg.appendChild(k.s('g', { class: 'g-node' + (st ? ' s-' + st : '') },
        k.s('rect', { x: x(e[0]), y: 30, width: x(e[1]) - x(e[0]), height: 30, rx: 6 }),
        (x(e[1]) - x(e[0]) >= 30) ? k.s('text', { x: (x(e[0]) + x(e[1])) / 2, y: 45, text: e[0] + '–' + e[1], style: { fontSize: '12px' } }) : null));
      if (e === r.fl || e === r.ce) svg.appendChild(k.s('text', { class: 'p24-soft', x: (x(e[0]) + x(e[1])) / 2, y: 74, 'text-anchor': 'middle', text: e === r.fl ? 'floor' : 'ceiling' }));
    });
    svg.appendChild(k.s('g', { class: 'g-node ' + (r.ok ? 's-done' : 's-bad') },
      k.s('rect', { x: x(cand[0]), y: 100, width: x(cand[1]) - x(cand[0]), height: 30, rx: 6 }),
      (x(cand[1]) - x(cand[0]) >= 30) ? k.s('text', { x: (x(cand[0]) + x(cand[1])) / 2, y: 115, text: cand[0] + '–' + cand[1], style: { fontSize: '12px' } }) : null));
    pill.className = 'p24-pill' + (r.ok ? '' : ' no');
    pill.lastChild.innerHTML = msg || (r.ok ? 'Fits: book [' + cand[0] + ', ' + cand[1] + ') with two O(log n) look-ups.' :
      'Clash: ' + (r.badF ? 'the floor booking [' + r.fl[0] + ', ' + r.fl[1] + ') is still running at ' + cand[0] : 'the ceiling booking [' + r.ce[0] + ', ' + r.ce[1] + ') starts before ' + cand[1]) + '.');
    var vv = {}; vv['floorEntry(' + cand[0] + ')'] = r.fl ? r.fl[0] + '→' + r.fl[1] : 'null'; vv['ceilingEntry(' + cand[0] + ')'] = r.ce ? r.ce[0] + '→' + r.ce[1] : 'null'; vv['bookings checked'] = Math.min(2, book.length) + ' of ' + book.length;
    vars.set(vv);
    list.textContent = 'TreeMap: {' + book.slice().sort(function (a, b) { return a[0] - b[0]; }).map(function (e) { return e[0] + '=' + e[1]; }).join(', ') + '}';
  }
  var inp = k.input({ label: 'new booking: start end (0 to 24)', name: 'New booking', value: cand.join(' '), width: 200,
    help: 'A request from start up to (not including) end. Only two bookings are checked: the floor (the latest one starting at or before your start) and the ceiling (the first one starting at or after it). Try 11 13: it touches 9–11 and 13–15 but fits, because an end time is free again.', on: function (s) {
    var a = k.ints(s, { min: 0, max: 24, minLen: 2, maxLen: 2 }); var ok = a && a[0] < a[1]; inp.bad(!ok); if (ok) { cand = a; render(); }
  } });
  body.appendChild(k.tools(inp,
    k.button('Book it', function () { var r = check(); if (r.ok) { book.push(cand.slice()); render('Booked [' + cand[0] + ', ' + cand[1] + '). It is now one more key in the TreeMap.'); } else render(); }, 'primary',
      'Adds the request to the TreeMap if it fits; a clash is refused. Each booking you add becomes a new possible floor or ceiling for the next request, yet still only two are checked.'),
    k.button('Reset', function () { book = [[9, 11], [13, 15], [18, 20]]; cand = [10, 12]; inp.input.value = '10 12'; inp.bad(false); render(); })));
  body.appendChild(k.stage(svg, pill, list));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'the only two neighbours checked'], ['bad', 'neighbour that overlaps'], ['done', 'request fits']]));
  render();
});

/* ---------- 8. LRU and LFU caches ---------- */
DSA.viz('p24-lru', function (body, k) {
  var CAP = 3, policy = 'lru', key = 'A', clock = 0, hits = 0, misses = 0;
  var items = {};  /* key -> { f, t } */
  var svg = k.s('svg', { viewBox: '0 0 440 170', role: 'img', 'aria-label': 'cache contents' });
  var gEdge = k.s('g'), gKeys = k.s('g'), gLbl = k.s('g');
  svg.appendChild(gLbl); svg.appendChild(gEdge); svg.appendChild(gKeys);
  var boxes = {};
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  var BW = 44, BH = 40, GAP = 18;
  function keys() { return Object.keys(items); }
  function victim() {
    var ks = keys();
    if (policy === 'lru') return ks.reduce(function (a, b) { return items[a].t < items[b].t ? a : b; });
    return ks.reduce(function (a, b) { var A = items[a], B = items[b]; return (A.f < B.f || (A.f === B.f && A.t < B.t)) ? a : b; });
  }
  function minF() { var m = Infinity; keys().forEach(function (x) { m = Math.min(m, items[x].f); }); return m === Infinity ? '–' : m; }
  function access(kk, isPut) {
    clock++;
    if (items[kk]) {
      items[kk].t = clock; items[kk].f++; if (!isPut) hits++;
      return (isPut ? 'put(' + kk + '): already cached, so update its value and ' : 'get(' + kk + '): <b>hit</b>. ') +
        (policy === 'lru' ? 'The map finds its node in O(1); unlink it and relink it right after HEAD. It is now the most recently used.' :
          'Its count goes up to ' + items[kk].f + ', so it moves from bucket ' + (items[kk].f - 1) + ' to bucket ' + items[kk].f + ', at the recent end.');
    }
    if (!isPut) { misses++; return 'get(' + kk + '): <b>miss</b>. ' + kk + ' is not in the map, so return −1. A real cache would now load it from the slower store and put it.'; }
    var msg = '';
    if (keys().length >= CAP) {
      var v = victim(), info = items[v];
      delete items[v];
      msg = 'The cache is full (' + CAP + '), so evict <b>' + v + '</b>: ' + (policy === 'lru' ? 'it sits next to TAIL, the least recently used.' : 'it has the lowest count (' + info.f + '), and among those it was used longest ago.') + ' Remove it from the list and from the map, which is why each node stores its key. ';
    }
    items[kk] = { f: 1, t: clock };
    return 'put(' + kk + '): ' + msg + kk + ' is linked in ' + (policy === 'lru' ? 'right after HEAD.' : 'bucket 1, and minFreq becomes 1.');
  }
  function layout() {
    var pos = {}, rows = [];
    if (policy === 'lru') {
      var order = keys().sort(function (a, b) { return items[b].t - items[a].t; });
      var x0 = 220 - ((order.length + 2) * BW + (order.length + 1) * GAP) / 2;
      pos.HEAD = { x: x0, y: 40 };
      order.forEach(function (kk, i) { pos[kk] = { x: x0 + (i + 1) * (BW + GAP), y: 40 }; });
      pos.TAIL = { x: x0 + (order.length + 1) * (BW + GAP), y: 40 };
      rows.push(['HEAD'].concat(order, ['TAIL']));
      return { pos: pos, rows: rows, h: 170 };
    }
    var fs = {}; keys().forEach(function (kk) { (fs[items[kk].f] = fs[items[kk].f] || []).push(kk); });
    var levels = Object.keys(fs).map(Number).sort(function (a, b) { return a - b; });
    levels.forEach(function (f, r) {
      var order = fs[f].sort(function (a, b) { return items[b].t - items[a].t; });
      order.forEach(function (kk, i) { pos[kk] = { x: 92 + i * (BW + GAP), y: 30 + r * 58 }; });
      rows.push({ f: f, keys: order, y: 30 + r * 58 });
    });
    return { pos: pos, rows: rows, h: Math.max(170, 30 + levels.length * 58 + 52) };
  }
  function box(id, label, cls) {
    var b = boxes[id];
    if (!b) {
      b = boxes[id] = k.s('g', { class: 'g-node p24-key' }, k.s('rect', { x: 0, y: 0, width: BW, height: BH, rx: 8 }), k.s('text', { x: BW / 2, y: BH / 2, text: label }));
      gKeys.appendChild(b);
    }
    b.setAttribute('class', 'g-node p24-key' + (cls ? ' s-' + cls : ''));
    return b;
  }
  function arrow(x1, y, x2) {
    gEdge.appendChild(k.s('path', { class: 'p24-arrow', d: 'M' + x1 + ',' + (y + 13) + ' L' + x2 + ',' + (y + 13) + ' M' + (x2 - 5) + ',' + (y + 9) + ' L' + x2 + ',' + (y + 13) + ' L' + (x2 - 5) + ',' + (y + 17) }));
    gEdge.appendChild(k.s('path', { class: 'p24-arrow', d: 'M' + x2 + ',' + (y + 27) + ' L' + x1 + ',' + (y + 27) + ' M' + (x1 + 5) + ',' + (y + 23) + ' L' + x1 + ',' + (y + 27) + ' L' + (x1 + 5) + ',' + (y + 31) }));
  }
  function render(msg, hot, gone) {
    var L = layout();
    svg.setAttribute('viewBox', '0 0 440 ' + L.h);
    gEdge.textContent = ''; gLbl.textContent = '';
    var live = {};
    Object.keys(L.pos).forEach(function (id) {
      live[id] = 1;
      var b = box(id, id, id === 'HEAD' || id === 'TAIL' ? 'dim' : id === hot ? 'active' : null);
      if (id === 'HEAD' || id === 'TAIL') { b.firstChild.style.opacity = .5; b.lastChild.style.fontSize = '12px'; }
      b.style.opacity = 1;
      b.style.transform = 'translate(' + L.pos[id].x + 'px,' + L.pos[id].y + 'px)';
    });
    Object.keys(boxes).forEach(function (id) { if (!live[id]) { boxes[id].remove(); delete boxes[id]; } });
    if (policy === 'lru') {
      var row = L.rows[0];
      for (var i = 0; i + 1 < row.length; i++) arrow(L.pos[row[i]].x + BW, 40, L.pos[row[i + 1]].x);
      gLbl.appendChild(k.s('text', { class: 'p24-soft', x: 220, y: 22, 'text-anchor': 'middle', text: 'most recent  ←  doubly linked list  →  least recent' }));
      gLbl.appendChild(k.s('text', { class: 'p24-soft', x: 220, y: 116, 'text-anchor': 'middle', text: 'hash map: key → node' }));
      var ks = keys().sort();
      ks.forEach(function (kk, j) {
        var xx = 220 - (ks.length * 40) / 2 + j * 40 + 20;
        gLbl.appendChild(k.s('g', { class: 'g-node' + (kk === hot ? ' s-active' : '') }, k.s('rect', { x: xx - 16, y: 128, width: 32, height: 26, rx: 6 }), k.s('text', { x: xx, y: 141, text: kk, style: { fontSize: '12px' } })));
      });
    } else {
      var mf = minF();
      L.rows.forEach(function (r) {
        gLbl.appendChild(k.s('text', { class: 'p24-txt', x: 8, y: r.y + 18, text: 'count ' + r.f }));
        if (r.f === mf) gLbl.appendChild(k.s('text', { class: 'p24-soft', x: 8, y: r.y + 34, text: '← minFreq', style: { fill: 'var(--v-bad)' } }));
        for (var j = 0; j + 1 < r.keys.length; j++) arrow(L.pos[r.keys[j]].x + BW, r.y, L.pos[r.keys[j + 1]].x);
      });
      if (!L.rows.length) gLbl.appendChild(k.s('text', { class: 'p24-soft', x: 220, y: 60, 'text-anchor': 'middle', text: 'empty: put a key' }));
      gLbl.appendChild(k.s('text', { class: 'p24-soft', x: 436, y: L.h - 10, 'text-anchor': 'end', text: 'each row: recent on the left, evict from the right' }));
    }
    note.firstChild.innerHTML = msg;
    vars.set({ capacity: CAP, size: keys().length, hits: hits, misses: misses, 'hit rate': (hits + misses) ? Math.round(100 * hits / (hits + misses)) + '%' : '–' });
  }
  function reset(msg) { items = {}; clock = 0; hits = 0; misses = 0; render(msg || 'An empty cache of capacity ' + CAP + '. Pick a key and press get or put.'); }
  var keySeg = k.seg(['A', 'B', 'C', 'D', 'E', 'F'], key, function (v) { key = v; });
  var polSeg = k.seg([['lru', 'LRU'], ['lfu', 'LFU']], policy, function (v) { policy = v; reset('Switched to ' + (v === 'lru' ? 'LRU: evict the key used longest ago.' : 'LFU: evict the key used the fewest times; ties go to the one used longest ago.')); }, { name: 'Policy',
    help: 'Which key leaves when the cache is full. <b>LRU</b> evicts the key used longest ago, kept in one linked list. <b>LFU</b> evicts the key used the fewest times, kept in one list per use count. Switching empties the cache.' });
  var opRow = k.tools(keySeg,
    k.button('get', function () { render(access(key, false), key); }, 'primary'),
    k.button('put', function () { render(access(key, true), key); }, 'primary'));
  k.explain('Key, get and put', 'Pick a key, then press a button. <b>get</b> reads it: a hit moves it to the recent end (LRU) or up one count (LFU); a miss changes nothing. <b>put</b> stores it; with 3 keys already in, one is evicted first. Put A, B, C, get A, put D: LRU evicts B, the key used longest ago.', opRow);
  body.appendChild(k.tools(polSeg));
  body.appendChild(opRow);
  var scRow = k.tools(
    k.button('Warm up: A, B used often', function () {
      reset(); ['A', 'B', 'A', 'B', 'A', 'B'].forEach(function (x) { if (!items[x]) access(x, true); else access(x, false); });
      render('A and B were put and then read twice each. They are the hot keys a cache exists for. Now press "Scan".');
    }),
    k.button('Scan: C, D, E once each', function () {
      var msgs = [];
      ['C', 'D', 'E'].forEach(function (x) { var m = access(x, true); var ev = /evict <b>(\w)<\/b>/.exec(m); if (ev) msgs.push(ev[1]); });
      var lost = msgs.filter(function (x) { return x === 'A' || x === 'B'; });
      render('A one-off scan put C, D and E. Evicted: <b>' + (msgs.join(', ') || 'nothing') + '</b>. ' +
        (lost.length ? 'Hot key' + (lost.length > 1 ? 's ' : ' ') + lost.join(' and ') + ' lost. ' + (policy === 'lru' ? 'LRU only knows recency, so three fresh keys push out everything older. Switch to LFU, warm up and scan again.' : 'Their counts were too low to protect them. Press Warm up first, so they are read often.') :
          (items.A && items.B ? 'The hot keys survived: their high counts protect them, and the scan keys evict each other.' : 'There were no hot keys in the cache to lose. Press Warm up first.')));
    }),
    k.button('Reset', function () { reset(); }));
  k.explain('Warm up and Scan', '<b>Warm up</b> empties the cache, then puts A and B and reads each twice, so they are the popular keys. <b>Scan</b> then puts C, D and E once each, like a one-off report reading old rows. With LRU the scan evicts A and B; with LFU their count of 3 keeps them in, and the scan keys evict each other.', scRow);
  body.appendChild(scRow);
  body.appendChild(k.stage(svg, note));
  body.appendChild(vars.el);
  reset();
});
