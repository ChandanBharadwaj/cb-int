/* Widgets for pages/44-advanced-trees.html
   p44-lift      binary lifting: the jump table up[k][v], k-th ancestor and LCA as jumps of 8, 4, 2, 1
   p44-euler     entry/exit times played on the reader's tree; tap a node to see its subtree as one range
   p44-hld       heavy-light decomposition: chains, their blocks in the array, a path query split into ranges
   p44-reroot    rerooting DP for the sum of distances: one pass down, then the answer slides across edges
   p44-diam      tree diameter with two breadth-first searches, and the centre(s) of the tree
   p44-centroid  centroid decomposition: find a centroid, cut it out, repeat on each piece
   Every widget runs the real algorithm on a tree the reader can type or randomise. */

(function () {
  if (document.getElementById('p44-style')) return;
  var st = document.createElement('style');
  st.id = 'p44-style';
  st.textContent =
    '.p44-c rect{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.2;transition:fill .3s}' +
    '.p44-c text{fill:var(--i,var(--v-idle-ink));font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p44-c.s-dim{opacity:.35}' +
    '.p44-lab{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p44-lab.mid{text-anchor:middle}.p44-lab.end{text-anchor:end}' +
    '.p44-br{stroke:var(--text-soft);stroke-width:1.4;fill:none}' +
    '.p44-err{color:var(--red);font-size:.85rem;min-height:0}' +
    '.vgrid.p44-g td>div{min-width:28px}' +
    '@media (prefers-reduced-motion: reduce){.p44-c rect{transition:none}}';
  document.head.appendChild(st);
})();

function p44narrow() { return (window.innerWidth || 1000) < 560; }

/* parents of nodes 1..n-1, each smaller than its own number -> a tree rooted at 0 */
function p44tree(par) {
  var n = par.length, kids = [], depth = [], adj = [], order = [0];
  for (var v = 0; v < n; v++) { kids.push([]); adj.push([]); depth.push(0); }
  for (v = 1; v < n; v++) { kids[par[v]].push(v); adj[v].push(par[v]); adj[par[v]].push(v); depth[v] = depth[par[v]] + 1; }
  for (var h = 0; h < order.length; h++) kids[order[h]].forEach(function (c) { order.push(c); });
  var leaves = 0, maxD = 0;
  for (v = 0; v < n; v++) { if (!kids[v].length) leaves++; maxD = Math.max(maxD, depth[v]); }
  return { n: n, par: par, kids: kids, adj: adj, depth: depth, order: order, leaves: leaves, height: maxD };
}
function p44parse(str, maxN, maxLeaves, maxH) {
  var a = String(str).split(/[\s,]+/).filter(Boolean);
  if (a.length < 1) return { err: 'Type at least one parent: the parent of node 1.' };
  if (a.length > maxN - 1) return { err: 'This drawing holds at most ' + maxN + ' nodes, so at most ' + (maxN - 1) + ' parents.' };
  var par = [-1];
  for (var i = 0; i < a.length; i++) {
    if (!/^\d+$/.test(a[i])) return { err: '"' + a[i] + '" is not a node number.' };
    var p = +a[i];
    if (p > i) return { err: 'Node ' + (i + 1) + ' has parent ' + p + '. Each parent must be a smaller number (this keeps the input a tree).' };
    par.push(p);
  }
  var T = p44tree(par);
  if (T.leaves > maxLeaves) return { err: 'This tree has ' + T.leaves + ' leaves, too wide to draw here (at most ' + maxLeaves + ').' };
  if (maxH && T.height > maxH) return { err: 'This tree is ' + T.height + ' levels deep, too tall to draw here (at most ' + maxH + ').' };
  return { T: T };
}
function p44random(n, rnd, maxLeaves, chainy, maxH) {
  for (var tries = 0; tries < 400; tries++) {
    var par = [-1];
    for (var i = 1; i < n; i++) par.push(rnd() < chainy ? i - 1 : Math.floor(rnd() * i));
    var T = p44tree(par);
    if (T.leaves <= maxLeaves && T.leaves >= 2 && (!maxH || T.height <= maxH)) return T;
  }
  var p2 = [-1];
  for (var j = 1; j < n; j++) p2.push(Math.floor((j - 1) / 2));
  return p44tree(p2);
}
/* tidy layout: leaves get evenly spaced slots, a parent sits over the middle of its children */
function p44layout(T, W, o) {
  o = o || {};
  var pad = o.pad || 22, top = o.top || 30, dy = o.dy || 54, maxDx = o.maxDx || 60;
  var dx = T.leaves > 1 ? Math.min(maxDx, (W - 2 * pad) / (T.leaves - 1)) : 0;
  var x0 = (W - (T.leaves - 1) * dx) / 2, slot = 0, x = [];
  (function walk(v) {
    if (!T.kids[v].length) { x[v] = x0 + slot++ * dx; return; }
    T.kids[v].forEach(walk);
    x[v] = (x[T.kids[v][0]] + x[T.kids[v][T.kids[v].length - 1]]) / 2;
  })(0);
  var nodes = [], edges = [];
  for (var v = 0; v < T.n; v++) {
    nodes.push({ id: String(v), label: String(v), x: Math.round(x[v]), y: top + T.depth[v] * dy });
    if (v > 0) edges.push([String(T.par[v]), String(v)]);
  }
  return { nodes: nodes, edges: edges, h: top + T.height * dy + (o.bottom || 26) };
}
/* the typed-or-random tree control shared by every widget */
function p44treeTools(k, o) {
  var err = k.h('div', { class: 'p44-err' });
  var field = k.input({ label: 'parent of node 1, 2, 3, …', name: 'Parent list', value: o.value, width: 210, on: apply,
    help: 'The k-th number is the parent of node k; node 0 is the root, and each parent must be a smaller number, so the list is always a tree (up to ' + o.maxN + ' nodes). ' + o.help });
  function show(T) {
    field.input.value = T.par.slice(1).join(' ');
    field.bad(false); err.textContent = '';
    o.on(T);
  }
  function apply() {
    var r = p44parse(field.input.value, o.maxN, o.maxLeaves, o.maxH);
    if (r.err) { field.bad(true); err.textContent = r.err; return; }
    show(r.T);
  }
  var bRand = k.button('Random', function () {
    show(p44random(o.randN || o.maxN, Math.random, o.maxLeaves, o.chainy || 0.3, o.maxH));
  });
  var el = k.h('div', k.tools(field, bRand), err);
  var first = p44parse(o.value, o.maxN, o.maxLeaves, o.maxH);
  return { el: el, T: first.T, field: field };
}
function p44pathUp(T, from, to) { var e = []; while (from !== to && from >= 0) { e.push(T.par[from] + '-' + from); from = T.par[from]; } return e; }

/* ---------- 1. Binary lifting: k-th ancestor and LCA ---------- */
DSA.viz('p44-lift', function (body, k) {
  var W = p44narrow() ? 340 : 440, LOG = 4, T, up, mode = 'lca', U = 9, V = 11, K = 9, tapNext = 'u';
  var g = null, holder = k.h('div'), gridHolder = k.h('div'), grid = null, L = null, frames = [];
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 1 2 3 4 5 6 7 8 1 10 3 12 5 14', maxN: 16, maxLeaves: p44narrow() ? 9 : 12, maxH: 10, chainy: 0.65, help: 'Type <code>0 1 2 3 4 5 6 7 8 9</code>, a chain 10 deep: the table still has only the columns ↑1, ↑2, ↑4, ↑8, because any climb of up to 15 levels is a sum of those jumps.', on: function (t) { build(t); rerun(); } });

  function build(t) {
    T = t; up = [];
    for (var j = 0; j < LOG; j++) {
      up.push([]);
      for (var v = 0; v < T.n; v++) up[j].push(j === 0 ? T.par[v] : (up[j - 1][v] < 0 ? -1 : up[j - 1][up[j - 1][v]]));
    }
    if (U >= T.n) U = T.n - 1;
    if (V >= T.n) V = Math.max(0, T.n - 2);
    L = p44layout(T, W, { dy: 40, top: 22, bottom: 22, maxDx: 56 });
    holder.textContent = '';
    g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: 13 });
    g.el.setAttribute('class', 'p44-tree');
    holder.appendChild(g.el);
    g.onNode(tap);
    var rows = [];
    for (var r = 0; r < T.n; r++) rows.push(r);
    grid = k.grid({ rows: T.n, cols: 5, rowHead: rows, colHead: ['depth', '↑1', '↑2', '↑4', '↑8'], corner: 'node', cls: 'p44-g' });
    gridHolder.textContent = '';
    gridHolder.appendChild(grid.el);
  }
  function tap(id) {
    var v = +id;
    if (mode === 'kth') U = v;
    else if (tapNext === 'u') { U = v; tapNext = 'v'; } else { V = v; tapNext = 'u'; }
    rerun(); player.play();
  }
  function bits(x) { var p = []; for (var j = LOG - 1; j >= 0; j--) if (x >> j & 1) p.push(1 << j); return p; }

  function framesLca() {
    var F = [], pos = [U, V], trail = {}, d = T.depth;
    function snap(note, o) {
      var f = { a: pos[0], b: pos[1], note: note, read: [], edges: [], trail: Object.assign({}, trail) };
      Object.keys(o || {}).forEach(function (x) { f[x] = o[x]; });
      F.push(f);
    }
    snap('Find the lowest common ancestor (LCA) of <b>u = ' + U + '</b> (depth ' + d[U] + ') and <b>v = ' + V + '</b> (depth ' + d[V] + '). Step 1: lift the deeper one until both are at the same depth.');
    var di = d[pos[0]] >= d[pos[1]] ? 0 : 1, name = di === 0 ? 'u' : 'v', diff = d[pos[di]] - d[pos[1 - di]];
    if (diff === 0) snap('Both are already at depth ' + d[U] + ', so step 1 has nothing to do.');
    else snap(name + ' is ' + diff + ' level' + (diff > 1 ? 's' : '') + ' deeper. Write ' + diff + ' in binary: ' + diff.toString(2) + ' = ' + bits(diff).join(' + ') + '. Each 1 bit is one jump read from the table.');
    for (var j = LOG - 1; j >= 0; j--) {
      if (!(diff >> j & 1)) continue;
      var from = pos[di], to = up[j][from];
      trail[from] = 1; pos[di] = to;
      snap('Bit ' + (1 << j) + ' is set: read up[' + j + '][' + from + '] = ' + to + ', so ' + name + ' jumps ' + (1 << j) + ' level' + (j ? 's' : '') + ' up, from ' + from + ' to ' + to + '.', { read: [[from, j + 1]], edges: p44pathUp(T, from, to) });
    }
    if (pos[0] === pos[1]) {
      snap('Now u and v are the same node, ' + pos[0] + '. The shallower node was itself an ancestor of the deeper one, so the LCA is <b>' + pos[0] + '</b>. Distance = ' + d[U] + ' + ' + d[V] + ' − 2 × ' + d[pos[0]] + ' = ' + (d[U] + d[V] - 2 * d[pos[0]]) + ' edges.', { lca: pos[0] });
      return F;
    }
    snap('Same depth (' + d[pos[0]] + '), different nodes. Step 2: try jumps from the largest to the smallest. Jump both only when they would land on <em>different</em> nodes, so both stay below the LCA.');
    for (j = LOG - 1; j >= 0; j--) {
      var ta = up[j][pos[0]], tb = up[j][pos[1]];
      if (ta === tb) {
        snap('Jump ' + (1 << j) + ': ' + (ta < 0 ? 'both jumps would leave the tree above the root' : 'both would land on ' + ta + ', a common ancestor that may be too high') + '. Do not jump.', { read: [[pos[0], j + 1], [pos[1], j + 1]], same: ta });
      } else {
        var oa = pos[0], ob = pos[1];
        trail[oa] = 1; trail[ob] = 1; pos[0] = ta; pos[1] = tb;
        snap('Jump ' + (1 << j) + ': u goes ' + oa + ' → ' + ta + ' and v goes ' + ob + ' → ' + tb + '. They land on different nodes, so both are still below the LCA. Jump.', { read: [[oa, j + 1], [ob, j + 1]], edges: p44pathUp(T, oa, ta).concat(p44pathUp(T, ob, tb)) });
      }
    }
    var l = up[0][pos[0]];
    snap('No jump is allowed any more, so u and v sit just below the LCA. LCA = up[0][' + pos[0] + '] = <b>' + l + '</b>. Distance between ' + U + ' and ' + V + ' = ' + d[U] + ' + ' + d[V] + ' − 2 × ' + d[l] + ' = ' + (d[U] + d[V] - 2 * d[l]) + ' edges.', { read: [[pos[0], 1]], lca: l });
    return F;
  }
  function framesKth() {
    var F = [], a = U, trail = {};
    function snap(note, o) {
      var f = { a: a, b: -1, note: note, read: [], edges: [], trail: Object.assign({}, trail) };
      Object.keys(o || {}).forEach(function (x) { f[x] = o[x]; });
      F.push(f);
    }
    snap('Find the ' + K + '-th ancestor of <b>' + U + '</b> (depth ' + T.depth[U] + '). ' + (K ? 'Write k = ' + K + ' in binary: ' + K.toString(2) + ' = ' + bits(K).join(' + ') + '. One jump per 1 bit, so ' + bits(K).length + ' jump' + (bits(K).length > 1 ? 's' : '') + ' instead of ' + K + ' single steps.' : 'k = 0 has no 1 bits: the answer is the node itself.'));
    if (!K) { snap('No jumps. The 0-th ancestor of ' + U + ' is <b>' + U + '</b>.', { lca: U }); return F; }
    if (K > T.depth[U]) snap('Node ' + U + ' has only ' + T.depth[U] + ' ancestor' + (T.depth[U] === 1 ? '' : 's') + ' above it, so a ' + K + '-th ancestor cannot exist. Code can check <code>k &gt; depth</code> first; the jumps below show the table finding it out too.');
    for (var j = LOG - 1; j >= 0; j--) {
      if (!(K >> j & 1)) { snap('Bit ' + (1 << j) + ' of k is 0: no jump of ' + (1 << j) + '.', { read: [[a, j + 1]] }); continue; }
      var to = up[j][a];
      if (to < 0) { snap('Bit ' + (1 << j) + ' is set, but up[' + j + '][' + a + '] is empty: a jump of ' + (1 << j) + ' from ' + a + ' leaves the tree. The answer is <b>−1</b> (no such ancestor).', { read: [[a, j + 1]], same: -1, none: true }); return F; }
      trail[a] = 1;
      var from = a; a = to;
      snap('Bit ' + (1 << j) + ' is set: up[' + j + '][' + from + '] = ' + to + '. Jump ' + (1 << j) + ' level' + (j ? 's' : '') + ' up to ' + to + '.', { read: [[from, j + 1]], edges: p44pathUp(T, from, to) });
    }
    snap('All bits used. The ' + K + '-th ancestor of ' + U + ' is <b>' + a + '</b>.', { lca: a });
    return F;
  }
  function rerun() { frames = mode === 'lca' ? framesLca() : framesKth(); player.set(frames); }

  function draw(f) {
    var ns = {}, es = {};
    Object.keys(f.trail).forEach(function (v) { ns[v] = 'frontier'; });
    if (f.same >= 0) ns[f.same] = 'bad';
    if (f.lca != null) ns[f.lca] = 'path';
    if (f.a >= 0 && f.lca == null) ns[f.a] = 'active';
    if (f.b >= 0 && f.lca == null) ns[f.b] = f.b === f.a ? 'active' : 'compare';
    f.edges.forEach(function (e) { es[e] = 'active'; });
    g.set({ node: ns, edge: es, badge: (function () { var b = {}; if (f.a >= 0) b[f.a] = 'u'; if (f.b >= 0) b[f.b] = f.b === f.a ? 'u=v' : 'v'; return b; })() });
    var rd = {};
    f.read.forEach(function (c) { rd[c[0] + ',' + c[1]] = 1; });
    grid.set({
      v: function (r, c) { return c === 0 ? T.depth[r] : (up[c - 1][r] < 0 ? '·' : up[c - 1][r]); },
      cls: function (r, c) { return rd[r + ',' + c] ? 'active' : (c === 0 && (r === f.a || r === f.b)) ? 'compare' : null; }
    });
    var o = { mode: mode === 'lca' ? 'LCA' : 'k-th ancestor', u: f.a < 0 ? '−1' : f.a };
    if (mode === 'lca') o.v = f.b; else o.k = K;
    if (f.lca != null) o.answer = f.lca;
    vars.set(o);
  }

  var kSlider = k.slider({ label: 'k', name: 'k (steps up)', min: 0, max: 15, value: K, width: 140, on: function (x) { K = x; if (mode === 'kth') rerun(); },
    help: 'Shown in k-th ancestor mode: how far up to climb from u. The number of jumps is the number of 1 bits in k, so k = 15 takes 4 jumps and k = 8 takes 1. Set k above u\'s depth and a jump leaves the tree: the answer is −1.' });
  kSlider.style.display = 'none';
  var seg = k.seg([['lca', 'LCA of two nodes'], ['kth', 'k-th ancestor']], mode, function (m) {
    mode = m; kSlider.style.display = m === 'kth' ? '' : 'none'; rerun();
  }, { name: 'Query', help: '<b>LCA of two nodes</b> first lifts the deeper node to the same depth, then jumps both up together only while they would land on different nodes, so they stop just below the answer. <b>k-th ancestor</b> climbs from u alone, one table jump per 1 bit of k.' });
  k.explain('Tap a node', 'In LCA mode taps alternate between u and v; in k-th ancestor mode a tap sets u. The table cell each jump reads lights up: every jump is one lookup.');
  body.appendChild(tools.el);
  body.appendChild(k.tools(seg, kSlider));
  body.appendChild(k.split(k.stage(holder), k.h('div', k.h('div', { class: 'viz-label', html: 'jump table <code>up[k][v]</code> = the <code>2^k</code>-th ancestor' }), gridHolder)));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'u (and its jump)'], ['compare', 'v'], ['frontier', 'left behind'], ['bad', 'jump refused'], ['path', 'answer']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1500 });
  rerun();
});

/* ---------- 2. Entry/exit times: a subtree is one contiguous range ---------- */
DSA.viz('p44-euler', function (body, k) {
  var W = p44narrow() ? 340 : 440, T, g = null, holder = k.h('div'), frames = [], selA = 1, selB = 8, tapNext = 'a';
  var tape = k.tape({ name: 'node with entry time t (t = position)', ptrRows: 2 });
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 0 1 1 2 2 4 4 5 6 6', maxN: 12, maxLeaves: p44narrow() ? 7 : 9, maxH: 6, help: 'The DFS replays on your tree. Whatever its shape, each subtree still ends up as one unbroken block of the array, because the DFS finishes a subtree before it leaves it.', on: function (t) { build(t); run(); } });

  function build(t) {
    T = t;
    var L = p44layout(T, W, { dy: 58, top: 40, bottom: 24, maxDx: 64 });
    holder.textContent = '';
    g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: 14 });
    holder.appendChild(g.el);
    g.onNode(function (id) {
      var v = +id;
      if (tapNext === 'a') { selA = v; selB = -1; tapNext = 'b'; } else { selB = v; tapNext = 'a'; }
      player.go(frames.length - 1);
    });
    if (selA >= T.n) selA = 0;
    if (selB >= T.n) selB = -1;
  }
  function run() {
    var F = [], n = T.n, tin = [], tout = [], order = [], stack = [0], next = [], timer = 0;
    for (var v = 0; v < n; v++) { tin.push(-1); tout.push(-1); next.push(0); }
    function snap(note, cur, exit) { F.push({ tin: tin.slice(), tout: tout.slice(), order: order.slice(), stack: stack.slice(), cur: cur, exit: exit, note: note }); }
    tin[0] = timer++; order.push(0);
    snap('Start at the root 0. It gets entry time <b>0</b>, so it is written at position 0. The timer only counts entries.', 0, false);
    while (stack.length) {
      var x = stack[stack.length - 1];
      if (next[x] < T.kids[x].length) {
        var c = T.kids[x][next[x]++];
        tin[c] = timer++; order.push(c); stack.push(c);
        snap('Go down from ' + x + ' to its child <b>' + c + '</b>. Entry time ' + tin[c] + ': write ' + c + ' at position ' + tin[c] + '.', c, false);
      } else {
        tout[x] = timer - 1; stack.pop();
        snap('All children of <b>' + x + '</b> are finished. The last entry time used inside its subtree is ' + tout[x] + ', so the subtree of ' + x + ' is positions <b>' + tin[x] + ' to ' + tout[x] + '</b>. Back up' + (stack.length ? ' to ' + stack[stack.length - 1] : '') + '.', x, true);
      }
    }
    F.push({ tin: tin, tout: tout, order: order, stack: [], cur: -1, fin: true, note: '' });
    frames = F; player.set(F);
  }
  function inSub(f, a, v) { return f.tin[a] <= f.tin[v] && f.tout[v] <= f.tout[a]; }

  function draw(f, i, all, say) {
    var ns = {}, bd = {}, cls = {}, ptrs = {}, win = null, onStack = {};
    f.stack.forEach(function (v) { onStack[v] = 1; });
    for (var v = 0; v < T.n; v++) {
      if (f.tin[v] >= 0) bd[v] = f.tout[v] >= 0 ? f.tin[v] + '–' + f.tout[v] : String(f.tin[v]);
      if (!f.fin) ns[v] = v === f.cur ? 'active' : onStack[v] ? 'frontier' : f.tout[v] >= 0 ? 'done' : null;
    }
    if (!f.fin) {
      if (f.cur >= 0) {
        cls[f.tin[f.cur]] = 'active';
        if (f.exit) { win = [f.tin[f.cur], f.tout[f.cur]]; for (var p = win[0]; p <= win[1]; p++) if (p !== f.tin[f.cur]) cls[p] = 'done'; }
        ptrs.tin = f.tin[f.cur];
      }
      vars.set({ timer: f.order.length, stack: '[' + f.stack.join(', ') + ']' });
    } else {
      var A = selA, B = selB;
      for (v = 0; v < T.n; v++) ns[v] = inSub(f, A, v) ? (v === A ? 'active' : 'path') : 'dim';
      win = [f.tin[A], f.tout[A]];
      for (p = win[0]; p <= win[1]; p++) cls[p] = p === win[0] ? 'active' : 'path';
      ptrs.tin = { at: f.tin[A], color: 'var(--v-active)' };
      ptrs.tout = { at: f.tout[A], color: 'var(--v-path)' };
      var size = f.tout[A] - f.tin[A] + 1, members = f.order.slice(f.tin[A], f.tout[A] + 1);
      var msg = 'Subtree of <b>' + A + '</b> = positions ' + f.tin[A] + ' to ' + f.tout[A] + ': nodes ' + members.join(', ') + ' (' + size + ' node' + (size > 1 ? 's' : '') + '). A subtree sum is one range sum over this array.';
      var o = { A: A, 'tin[A]': f.tin[A], 'tout[A]': f.tout[A], size: size };
      if (B >= 0) {
        ns[B] = inSub(f, A, B) && B !== A ? 'compare' : 'bad';
        if (B === A) ns[B] = 'active';
        cls[f.tin[B]] = B === A ? 'active' : 'compare';
        var yes = inSub(f, A, B);
        msg += ' Ancestor test for ' + B + ': is ' + f.tin[A] + ' ≤ tin[' + B + '] = ' + f.tin[B] + ' ≤ ' + f.tout[A] + '? <b>' + (yes ? 'Yes' : 'No') + '</b>, so ' + A + (yes ? ' is' : ' is not') + ' an ancestor of ' + B + (B === A ? ' (a node counts as its own ancestor)' : '') + '.';
        o.B = B; o['tin[B]'] = f.tin[B];
      } else msg += ' Tap a second node for the ancestor test.';
      say(msg);
      vars.set(o);
    }
    g.set({ node: ns, badge: bd });
    tape.set({ items: f.order.map(function (v) { return { id: 'n' + v, v: v }; }).concat(Array(T.n - f.order.length).fill(0).map(function (_, q) { return { id: 'e' + q, v: '', label: '' }; })), cls: cls, ptrs: ptrs, win: win });
  }
  body.appendChild(tools.el);
  body.appendChild(k.stage(holder));
  body.appendChild(tape.el);
  body.appendChild(vars.el);
  k.explain('Tap a node', 'Taps alternate. The first picks A and jumps to the end of the DFS: A\'s subtree lights up as the positions tin[A] to tout[A]. The second picks B and runs the ancestor test tin[A] ≤ tin[B] ≤ tout[A], two comparisons with no walking.');
  body.appendChild(k.legend([['active', 'current node'], ['frontier', 'on the stack'], ['done', 'finished'], ['path', 'inside the chosen subtree'], ['compare', 'second node']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1000 });
  run();
});

/* ---------- 3. Heavy-light decomposition ---------- */
DSA.viz('p44-hld', function (body, k) {
  var narrow = p44narrow(), W = narrow ? 340 : 440, T, A = 12, B = 14, tapNext = 'a', frames = [];
  var heavy, head, pos, size, chainOf, chains, svgHolder = k.h('div'), g = null, strip = null, cells = [], TH = 0;
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 0 1 1 2 3 3 4 5 6 6 7 8 9 10', maxN: 16, maxLeaves: narrow ? 9 : 12, maxH: 7, chainy: 0.45, help: 'The chains are rebuilt on your tree. Watch "most chains on any root path": it stays small, near log₂ n, because every light edge leads into a subtree at most half the size.', on: function (t) { build(t); run(); } });

  function decompose() {
    var n = T.n; heavy = []; head = []; pos = []; size = []; chainOf = []; chains = [];
    for (var v = 0; v < n; v++) { heavy.push(-1); size.push(1); }
    for (var i = n - 1; i >= 0; i--) {
      v = T.order[i];
      T.kids[v].forEach(function (c) { size[v] += size[c]; if (heavy[v] < 0 || size[c] > size[heavy[v]]) heavy[v] = c; });
    }
    var stack = [0], cur = 0;
    while (stack.length) {
      var h = stack.pop(), ch = [];
      for (v = h; v !== -1; v = heavy[v]) {
        head[v] = h; pos[v] = cur++; chainOf[v] = chains.length; ch.push(v);
        for (var q = T.kids[v].length - 1; q >= 0; q--) if (T.kids[v][q] !== heavy[v]) stack.push(T.kids[v][q]);
      }
      chains.push(ch);
    }
  }
  function build(t) {
    T = t; decompose();
    if (A >= T.n) A = T.n - 1;
    if (B >= T.n) B = 0;
    var L = p44layout(T, W, { dy: 50, top: 24, bottom: 18, maxDx: 60 });
    TH = L.h;
    var gap = 6, cw = (W - 24 - gap * (chains.length - 1)) / T.n, cwUse = Math.min(cw, 30);
    var stripW = cwUse * T.n + gap * (chains.length - 1), sx = (W - stripW) / 2, sy = TH + 22, H = sy + 62;
    svgHolder.textContent = '';
    g = k.graph({ w: W, h: H, nodes: L.nodes, edges: L.edges, r: 13 });
    svgHolder.appendChild(g.el);
    g.onNode(function (id) {
      if (tapNext === 'a') { A = +id; tapNext = 'b'; } else { B = +id; tapNext = 'a'; }
      run(); player.play();
    });
    strip = k.s('g');
    g.el.appendChild(strip);
    strip.appendChild(k.s('text', { class: 'p44-lab', x: sx, y: sy - 10, text: 'array position → node' }));
    cells = [];
    var order = [];
    for (var v = 0; v < T.n; v++) order[pos[v]] = v;
    for (var p = 0; p < T.n; p++) {
      v = order[p];
      var x = sx + p * cwUse + chainOf[v] * gap;
      var c = k.s('g', { class: 'p44-c' }, k.s('rect', { x: x, y: sy, width: cwUse - 2, height: 24, rx: 4 }), k.s('text', { x: x + (cwUse - 2) / 2, y: sy + 12, text: v }));
      strip.appendChild(c); cells[p] = c;
    }
    chains.forEach(function (ch) {
      var p0 = pos[ch[0]], p1 = pos[ch[ch.length - 1]], x0 = sx + p0 * cwUse + chainOf[ch[0]] * gap, x1 = sx + (p1 + 1) * cwUse + chainOf[ch[0]] * gap - 2;
      strip.appendChild(k.s('path', { class: 'p44-br', d: 'M' + x0 + ',' + (sy + 30) + ' v5 H' + x1 + ' v-5' }));
    });
    strip.appendChild(k.s('text', { class: 'p44-lab', x: sx, y: sy + 52, text: chains.length + ' chains, one bracket each' }));
  }
  function run() {
    var F = [], a = A, b = B, segs = [], light = [], ranges = 0;
    function snap(note, cur, edge) { F.push({ a: a, b: b, segs: segs.slice(), cur: cur, light: light.slice(), edge: edge, note: note, ranges: ranges }); }
    snap('Thick edges are <b>heavy</b>: each node keeps one to its child with the largest subtree. They join nodes into ' + chains.length + ' chains. Each chain is stored as one block of the array, top node first, so any piece of a chain is one range for a segment tree. Query the path from ' + A + ' to ' + B + '.', null);
    var guard = 0;
    while (head[a] !== head[b] && guard++ < 40) {
      if (T.depth[head[a]] < T.depth[head[b]]) { var t = a; a = b; b = t; }
      var lo = pos[head[a]], hi = pos[a], nodes = [];
      for (var v = a; ; v = T.par[v]) { nodes.unshift(v); if (v === head[a]) break; }
      segs.push([lo, hi]); ranges++;
      snap('The two ends are on different chains. The chain head of ' + a + ' is ' + head[a] + ' (depth ' + T.depth[head[a]] + '), deeper than ' + b + '\'s head ' + head[b] + ' (depth ' + T.depth[head[b]] + '). So take ' + a + '\'s piece: nodes ' + nodes.join(', ') + ' = positions ' + lo + ' to ' + hi + ', one range query.', [lo, hi]);
      var h = head[a], up = T.par[h];
      light.push(up + '-' + h);
      a = up;
      snap('Cross the light edge ' + h + ' → ' + up + ' and continue from ' + up + '. A light edge leads to a parent whose subtree is at least twice as big, which is why this can happen only about log₂ n times.', null, up + '-' + h);
    }
    var x = T.depth[a] <= T.depth[b] ? a : b, y = x === a ? b : a;
    segs.push([pos[x], pos[y]]); ranges++;
    if (a === b) snap('The walk has reached ' + a + ' from both sides, so the last range is the single position ' + pos[a] + '. <b>' + a + '</b> is the LCA. The whole path took <b>' + ranges + '</b> range quer' + (ranges > 1 ? 'ies' : 'y') + ', each O(log n) on a segment tree.', [pos[a], pos[a]]);
    else snap('Now ' + a + ' and ' + b + ' are on the same chain (head ' + head[a] + '). One last range: positions ' + pos[x] + ' to ' + pos[y] + '. The shallower end, <b>' + x + '</b>, is the LCA. The whole path took <b>' + ranges + '</b> range quer' + (ranges > 1 ? 'ies' : 'y') + ', each O(log n) on a segment tree.', [pos[x], pos[y]]);
    frames = F; player.set(F);
  }
  function draw(f) {
    var ns = {}, es = {}, onSeg = {};
    for (var v = 1; v < T.n; v++) if (heavy[T.par[v]] === v) es[T.par[v] + '-' + v] = 'frontier';
    f.segs.forEach(function (s) { for (var p = s[0]; p <= s[1]; p++) onSeg[p] = 1; });
    for (v = 0; v < T.n; v++) {
      var p2 = pos[v];
      if (onSeg[p2]) ns[v] = f.cur && p2 >= f.cur[0] && p2 <= f.cur[1] ? 'active' : 'path';
      if (onSeg[p2] && v > 0 && onSeg[pos[T.par[v]]] && head[v] !== v) es[T.par[v] + '-' + v] = 'path';
    }
    f.light.forEach(function (e) { es[e] = 'compare'; });
    var bd = {}; bd[A] = 'a'; bd[B] = A === B ? 'a=b' : 'b';
    g.set({ node: ns, edge: es, badge: bd });
    cells.forEach(function (c, p) {
      var st = f.cur && p >= f.cur[0] && p <= f.cur[1] ? 'active' : onSeg[p] ? 'path' : null;
      c.setAttribute('class', 'p44-c' + (st ? ' s-' + st : ''));
    });
    var worst = 0;
    for (v = 0; v < T.n; v++) { var c2 = 0; for (var x = v; x !== -1; x = T.par[head[x]]) c2++; worst = Math.max(worst, c2); }
    vars.set({ 'a, b': A + ', ' + B, 'range queries': f.ranges, chains: chains.length, 'most chains on any root path': worst, 'log₂ n': Math.log2(T.n).toFixed(1) });
  }
  body.appendChild(tools.el);
  body.appendChild(k.stage(svgHolder));
  body.appendChild(vars.el);
  k.explain('Tap a node', 'Taps alternate between the path ends a and b, and the query replays. Each chain the path touches is one block of the array, so "range queries" counts the chains the path touches.');
  body.appendChild(k.legend([['frontier', 'heavy edge'], ['active', 'range being queried'], ['path', 'ranges done'], ['compare', 'light edge crossed']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1600 });
  run();
});

/* ---------- 4. Rerooting: sum of distances to every node ---------- */
DSA.viz('p44-reroot', function (body, k) {
  var W = p44narrow() ? 340 : 440, T, g = null, holder = k.h('div'), frames = [], check = -1;
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 0 1 1 2 2 2 4 6 6', maxN: 12, maxLeaves: p44narrow() ? 8 : 10, maxH: 6, help: 'Both passes rerun on your tree. Together they find every node\'s answer in O(n), instead of one BFS per node.', on: function (t) { build(t); run(); } });
  function build(t) {
    T = t;
    var L = p44layout(T, W, { dy: 58, top: 40, bottom: 22, maxDx: 64 });
    holder.textContent = '';
    g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: 14 });
    holder.appendChild(g.el);
    g.onNode(function (id) { check = +id; player.go(frames.length - 1); });
    check = -1;
  }
  function inSub(c, v) { for (var x = v; x !== -1; x = T.par[x]) if (x === c) return true; return false; }
  function run() {
    var n = T.n, size = [], down = [], ans = [], F = [];
    for (var v = 0; v < n; v++) { size.push(0); down.push(0); ans.push(null); }
    function snap(note, o) { var f = { size: size.slice(), down: down.slice(), ans: ans.slice(), note: note }; Object.keys(o || {}).forEach(function (x) { f[x] = o[x]; }); F.push(f); }
    var post = T.order.slice().reverse();
    snap('Goal: for every node, the sum of its distances to all ' + n + ' nodes. Doing a BFS from each node costs n × n. Pass 1 roots the tree at 0 and works from the leaves up (children before parents).', { phase: 1 });
    post.forEach(function (v) {
      size[v] = 1; down[v] = 0;
      var parts = [];
      T.kids[v].forEach(function (c) { size[v] += size[c]; down[v] += down[c] + size[c]; parts.push('(' + down[c] + ' + ' + size[c] + ')'); });
      snap(T.kids[v].length ? 'Node <b>' + v + '</b>: size = ' + size[v] + '. Every node below child c is one edge farther from ' + v + ' than from c, so down[' + v + '] = ' + parts.join(' + ') + ' = <b>' + down[v] + '</b>.' : 'Leaf <b>' + v + '</b>: size 1, and nothing below it, so down[' + v + '] = 0.', { phase: 1, cur: v });
    });
    ans[0] = down[0];
    snap('For the root, "down" covers the whole tree, so the answer for 0 is <b>' + ans[0] + '</b>. Pass 2 moves the root across one edge at a time, parents before children.', { phase: 2, cur: 0 });
    T.order.slice(1).forEach(function (c) {
      var p = T.par[c];
      ans[c] = ans[p] - size[c] + (n - size[c]);
      snap('Move the root from ' + p + ' to <b>' + c + '</b>. The ' + size[c] + ' node' + (size[c] > 1 ? 's' : '') + ' in ' + c + '\'s subtree get one edge closer; the other ' + (n - size[c]) + ' get one edge farther. ans[' + c + '] = ' + ans[p] + ' − ' + size[c] + ' + ' + (n - size[c]) + ' = <b>' + ans[c] + '</b>.', { phase: 2, cur: c, from: p });
    });
    snap('Every answer is known after two passes over the tree: O(n) in total, instead of a BFS from each node. Tap any node to check its answer with a real BFS.', { phase: 3, fin: true });
    frames = F; player.set(F);
  }
  function bfsSum(s) {
    var d = [], q = [s], sum = 0;
    for (var v = 0; v < T.n; v++) d.push(-1);
    d[s] = 0;
    for (var h = 0; h < q.length; h++) { sum += d[q[h]]; T.adj[q[h]].forEach(function (c) { if (d[c] < 0) { d[c] = d[q[h]] + 1; q.push(c); } }); }
    return sum;
  }
  function draw(f, i, all, say) {
    var ns = {}, es = {}, bd = {};
    for (var v = 0; v < T.n; v++) {
      if (f.phase === 1) { if (f.size[v]) bd[v] = '↓' + f.down[v]; }
      else if (f.ans[v] != null) bd[v] = String(f.ans[v]);
      else bd[v] = '↓' + f.down[v];
    }
    if (f.phase === 1 && f.cur != null) {
      ns[f.cur] = 'active';
      T.kids[f.cur].forEach(function (c) { ns[c] = 'compare'; es[f.cur + '-' + c] = 'compare'; });
    }
    if (f.phase === 2 && f.from != null) {
      for (v = 0; v < T.n; v++) ns[v] = inSub(f.cur, v) ? 'done' : 'frontier';
      ns[f.cur] = 'active';
      es[f.from + '-' + f.cur] = 'active';
    } else if (f.phase === 2) ns[f.cur] = 'active';
    if (f.fin) for (v = 0; v < T.n; v++) ns[v] = 'path';
    if (f.fin && check >= 0) {
      ns[check] = 'active';
      var b = bfsSum(check);
      say('Check node <b>' + check + '</b>: a BFS from it gives distances adding up to ' + b + '. The rerooting answer is ' + f.ans[check] + (b === f.ans[check] ? ': they match.' : '.'));
    }
    g.set({ node: ns, edge: es, badge: bd });
    var o = { n: T.n, pass: f.phase === 1 ? '1: sizes and down-sums' : f.phase === 2 ? '2: reroot' : 'done' };
    if (f.cur != null) { o.node = f.cur; o['size[' + f.cur + ']'] = f.size[f.cur]; }
    vars.set(o);
  }
  body.appendChild(tools.el);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  k.explain('Tap a node', 'Jumps to the end and checks that node: a real BFS from it adds up its distances, and the sum matches the answer rerooting found by sliding across edges.');
  body.appendChild(k.legend([['active', 'new root / current node'], ['done', 'one edge closer'], ['frontier', 'one edge farther'], ['compare', 'children read in pass 1'], ['path', 'all answers known']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1500 });
  run();
});

/* ---------- 5. Diameter by two BFS, and the centre ---------- */
DSA.viz('p44-diam', function (body, k) {
  var W = p44narrow() ? 340 : 440, T, g = null, holder = k.h('div'), frames = [], S = 3;
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 0 1 1 3 3 2 6 7 4 5 9 0 13', maxN: 16, maxLeaves: p44narrow() ? 9 : 12, maxH: 7, help: 'Both BFS rounds rerun on your tree. A chain such as <code>0 1 2 3 4</code> is its own diameter: 6 nodes, length 5, and two centres, because an odd length has no single middle node.', on: function (t) { build(t); run(); } });
  function build(t) {
    T = t;
    if (S >= T.n) S = 0;
    var L = p44layout(T, W, { dy: 50, top: 36, bottom: 22, maxDx: 60 });
    holder.textContent = '';
    g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: 13 });
    holder.appendChild(g.el);
    g.onNode(function (id) { S = +id; run(); player.play(); });
  }
  function run() {
    var F = [];
    function bfs(s, round) {
      var d = [], par = [], q = [s];
      for (var v = 0; v < T.n; v++) { d.push(-1); par.push(-1); }
      d[s] = 0;
      F.push({ d: d.slice(), round: round, src: s, note: (round === 1 ? 'Round 1: breadth-first search from <b>' + s + '</b> (any node works). Badges show the distance in edges.' : 'Round 2: breadth-first search again, now from <b>' + s + '</b>.') });
      var layer = [s], dist = 0;
      while (true) {
        var nx = [];
        layer.forEach(function (v) { T.adj[v].forEach(function (c) { if (d[c] < 0) { d[c] = dist + 1; par[c] = v; nx.push(c); } }); });
        if (!nx.length) break;
        dist++; layer = nx;
        F.push({ d: d.slice(), round: round, src: s, layer: nx.slice(), note: 'Distance ' + dist + ' from ' + s + ': ' + nx.join(', ') + '. Each was reached from a node of the previous layer, so ' + (nx.length > 1 ? 'they are' : 'it is') + ' exactly ' + dist + ' edge' + (dist > 1 ? 's' : '') + ' away.' });
      }
      return { d: d, par: par, far: layer[0], dist: dist };
    }
    var r1 = bfs(S, 1), a = r1.far;
    F.push({ d: r1.d, round: 1, src: S, mark: a, note: 'The farthest node from ' + S + ' is <b>' + a + '</b> (distance ' + r1.dist + '). The farthest node from <em>any</em> start is always an end of some longest path, so ' + a + ' is one end of a diameter.' });
    var r2 = bfs(a, 2), b = r2.far, path = [];
    for (var v = b; v !== -1; v = r2.par[v]) path.push(v);
    var D = r2.dist, mid = D % 2 === 0 ? [path[D / 2]] : [path[(D - 1) / 2], path[(D + 1) / 2]];
    F.push({ d: r2.d, round: 2, src: a, path: path, note: 'The farthest node from ' + a + ' is <b>' + b + '</b>, at distance ' + D + '. That is the diameter: ' + path.join(' – ') + ' (' + D + ' edges).' });
    F.push({ d: r2.d, round: 2, src: a, path: path, centre: mid, note: 'The centre is the middle of the diameter: <b>' + mid.join(' and ') + '</b>. Rooted there, the tree has the smallest possible height, ⌈' + D + '/2⌉ = ' + Math.ceil(D / 2) + '. ' + (mid.length === 2 ? 'An odd diameter has two centres.' : 'An even diameter has one centre.') + ' Tap any node to start round 1 from there instead.' });
    frames = F; player.set(F);
  }
  function draw(f) {
    var ns = {}, es = {}, bd = {}, onPath = {};
    for (var v = 0; v < T.n; v++) if (f.d[v] >= 0) { bd[v] = String(f.d[v]); ns[v] = 'done'; }
    (f.layer || []).forEach(function (x) { ns[x] = 'frontier'; });
    ns[f.src] = 'compare';
    if (f.mark != null) ns[f.mark] = 'active';
    if (f.path) {
      f.path.forEach(function (x, i) { onPath[x] = 1; ns[x] = 'path'; if (i) es[f.path[i - 1] + '-' + x] = 'path'; });
      ns[f.path[0]] = 'active'; ns[f.path[f.path.length - 1]] = 'active';
    }
    if (f.centre) f.centre.forEach(function (x) { ns[x] = 'bad'; });
    g.set({ node: ns, edge: es, badge: bd });
    var o = { round: f.round, from: f.src };
    if (f.path) o.diameter = f.path.length - 1;
    if (f.centre) o.centre = f.centre.join(', ');
    vars.set(o);
  }
  body.appendChild(tools.el);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  k.explain('Tap a node', 'Starts round 1 there. Round 1 may end at a different far node, but round 2 from it always finds a path of the same length: the diameter does not depend on where you start.');
  body.appendChild(k.legend([['compare', 'BFS start'], ['frontier', 'newest layer'], ['done', 'reached'], ['active', 'farthest node'], ['path', 'diameter'], ['bad', 'centre']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1100 });
  run();
});

/* ---------- 6. Centroid decomposition ---------- */
DSA.viz('p44-centroid', function (body, k) {
  var W = p44narrow() ? 340 : 440, T, g = null, holder = k.h('div'), frames = [];
  var vars = k.vars();
  var tools = p44treeTools(k, { value: '0 1 2 3 4 5 6 3 8 1 10 5 12 13 7', maxN: 16, maxLeaves: p44narrow() ? 9 : 12, maxH: 8, chainy: 0.6, help: 'The decomposition reruns on your tree. Type the chain <code>0 1 2 3 4 5 6 7</code>: it is 8 deep but needs only 4 centroid levels, because each cut leaves pieces of at most half the size.', on: function (t) { build(t); run(); } });
  function build(t) {
    T = t;
    var L = p44layout(T, W, { dy: 44, top: 36, bottom: 22, maxDx: 60 });
    holder.textContent = '';
    g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: 13 });
    holder.appendChild(g.el);
  }
  function run() {
    var n = T.n, removed = [], level = [], F = [], maxLevel = 0;
    for (var v = 0; v < n; v++) { removed.push(false); level.push(-1); }
    function snap(note, o) { var f = { level: level.slice(), note: note, comp: [], walk: -1, cen: -1 }; Object.keys(o || {}).forEach(function (x) { f[x] = o[x]; }); F.push(f); }
    function piece(s) {
      var order = [s], par = {}, size = {};
      par[s] = -1;
      for (var h = 0; h < order.length; h++) T.adj[order[h]].forEach(function (c) { if (!removed[c] && c !== par[order[h]]) { par[c] = order[h]; order.push(c); } });
      for (var i = order.length - 1; i >= 0; i--) { var x = order[i]; size[x] = 1; T.adj[x].forEach(function (c) { if (!removed[c] && par[c] === x) size[x] += size[c]; }); }
      return { order: order, par: par, size: size };
    }
    snap('A <b>centroid</b> is a node whose removal leaves pieces of at most half the size. Find one, cut it out, and repeat inside every piece. The tree here has height ' + T.height + '; the recursion will be far shallower.');
    var queue = [[0, 0]];
    while (queue.length) {
      var item = queue.shift(), s = item[0], lv = item[1], P = piece(s), m = P.order.length, cur = s;
      if (m === 1) {
        removed[s] = true; level[s] = lv; maxLevel = Math.max(maxLevel, lv);
        snap('Level ' + lv + ': a piece of one node, <b>' + s + '</b>. It is its own centroid.', { comp: P.order, cen: s, lv: lv, m: m });
        continue;
      }
      snap('Level ' + lv + ': a piece of <b>' + m + '</b> nodes. Start the search at ' + s + ' (sizes measured with ' + s + ' as the top).', { comp: P.order, walk: s, lv: lv, m: m });
      while (true) {
        var nx = -1;
        T.adj[cur].forEach(function (c) { if (!removed[c] && P.par[c] === cur && P.size[c] * 2 > m) nx = c; });
        if (nx < 0) break;
        snap('At ' + cur + ': the side through ' + nx + ' holds ' + P.size[nx] + ' nodes, more than half of ' + m + '. A centroid cannot leave that side whole, so step to ' + nx + '.', { comp: P.order, walk: nx, from: cur, lv: lv, m: m });
        cur = nx;
      }
      var parts = [];
      T.adj[cur].forEach(function (c) { if (!removed[c]) parts.push(P.par[c] === cur ? P.size[c] : m - P.size[cur]); });
      removed[cur] = true; level[cur] = lv; maxLevel = Math.max(maxLevel, lv);
      snap('<b>' + cur + '</b> is the centroid at level ' + lv + '. Removing it leaves pieces of ' + (parts.length ? parts.join(', ') : 'no') + ' node' + (parts.length === 1 && parts[0] === 1 ? '' : 's') + ', each at most ' + Math.floor(m / 2) + '. Every path inside this piece either passes through ' + cur + ' or lies inside one smaller piece.', { comp: P.order, cen: cur, lv: lv, m: m });
      T.adj[cur].forEach(function (c) { if (!removed[c]) queue.push([c, lv + 1]); });
    }
    snap('Done. The deepest level is ' + maxLevel + ', so the recursion has ' + (maxLevel + 1) + ' levels, at most ⌊log₂ ' + n + '⌋ + 1 = ' + (Math.floor(Math.log2(n)) + 1) + ', because every level at least halves the piece. The badges show each node\'s level.', { fin: true, max: maxLevel });
    frames = F; player.set(F);
  }
  function draw(f) {
    var ns = {}, es = {}, bd = {}, inComp = {};
    f.comp.forEach(function (v) { inComp[v] = 1; ns[v] = 'frontier'; });
    for (var v = 0; v < T.n; v++) {
      if (f.level[v] >= 0) { ns[v] = f.fin ? 'path' : 'done'; bd[v] = 'L' + f.level[v]; }
      else if (!inComp[v] && !f.fin) ns[v] = f.comp.length ? 'dim' : null;
    }
    for (v = 1; v < T.n; v++) if (f.level[v] >= 0 || f.level[T.par[v]] >= 0 || (f.comp.length && !(inComp[v] && inComp[T.par[v]]))) es[T.par[v] + '-' + v] = 'dim';
    if (f.walk >= 0) ns[f.walk] = 'compare';
    if (f.from != null) es[f.from + '-' + f.walk] = 'compare';
    if (f.cen >= 0) ns[f.cen] = 'active';
    g.set({ node: ns, edge: es, badge: bd });
    var o = { n: T.n, 'tree height': T.height };
    if (f.lv != null) { o.level = f.lv; o['piece size'] = f.m; }
    if (f.fin) o['centroid levels'] = f.max + 1;
    o['level bound'] = (Math.floor(Math.log2(T.n)) + 1) + ' = ⌊log₂ ' + T.n + '⌋ + 1';
    vars.set(o);
  }
  body.appendChild(tools.el);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['frontier', 'current piece'], ['compare', 'search walks here'], ['active', 'centroid found'], ['done', 'removed (badge = level)']]));
  build(tools.T);
  var player = k.player({ frames: [], draw: draw, interval: 1300 });
  run();
});
