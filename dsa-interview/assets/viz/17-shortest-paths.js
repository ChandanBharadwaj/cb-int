/* Widgets for pages/17-shortest-paths.html.
   p17-dijkstra  graph + priority queue; click a start node; slide one edge negative and watch it break
   p17-bellman   rounds of relaxing every edge; distance table by round; negative-cycle detection
   p17-floyd     all-pairs matrix with the "via k" stop-over lit up
   p17-astar     Dijkstra and A* side by side on a grid whose walls the reader toggles
   p17-mst       Kruskal and Prim growing the same minimum spanning tree                        */

(function () {
  'use strict';
  function num(x) { return x === Infinity ? '∞' : (x < 0 ? '−' + (-x) : String(x)); }

  /* ------------------------------------------------------------------
     1. Dijkstra. Directed graph, textbook version with a settled set.
        The slider sets the weight of C→B. Below zero, "settled is final"
        stops being true and the last frame shows which answers are wrong.
     ------------------------------------------------------------------ */
  DSA.viz('p17-dijkstra', function (body, k) {
    var nodes = [
      { id: 'A', x: 40, y: 125 }, { id: 'B', x: 150, y: 55 }, { id: 'C', x: 150, y: 195 },
      { id: 'E', x: 275, y: 55 }, { id: 'D', x: 275, y: 195 }, { id: 'F', x: 385, y: 125 }
    ];
    var ids = nodes.map(function (n) { return n.id; });
    var wCB = 3, src = 'A';
    function edgeList() {
      return [['A', 'B', 2], ['A', 'C', 5], ['C', 'B', wCB], ['B', 'E', 3], ['B', 'D', 6], ['C', 'D', 1], ['E', 'F', 4], ['D', 'F', 2]];
    }
    function shown() { return edgeList().map(function (e) { return [e[0], e[1], num(e[2])]; }); }
    var g = k.graph({ w: 425, h: 245, nodes: nodes, edges: shown(), directed: true, label: 'weighted directed graph' });
    var pq = k.tape({ n: 6, index: false, ptrs: false, name: 'priority queue: node and distance, smallest first' });
    var vars = k.vars();

    /* ground truth by Bellman-Ford, which is safe with negative edges */
    function truth(E) {
      var d = {}; ids.forEach(function (id) { d[id] = Infinity; }); d[src] = 0;
      for (var r = 0; r < ids.length - 1; r++) E.forEach(function (e) { if (d[e[0]] + e[2] < d[e[1]]) d[e[1]] = d[e[0]] + e[2]; });
      return d;
    }

    function build() {
      var E = edgeList(), adj = {}, dist = {}, done = {}, tree = {}, heap = [[0, src]], order = [], missed = {}, f = [];
      ids.forEach(function (id) { adj[id] = []; dist[id] = Infinity; });
      E.forEach(function (e) { adj[e[0]].push([e[1], e[2]]); });
      dist[src] = 0;
      function snap(note, o) {
        o = o || {};
        f.push({ dist: k.clone(dist), done: k.clone(done), tree: k.clone(tree), heap: heap.slice(), order: order.slice(), missed: k.clone(missed),
          cur: o.cur, look: o.look, lookSt: o.lookSt, note: note });
      }
      snap('Start at <b>' + src + '</b> with distance 0 and put it in the queue. Every other node is unknown, written ∞.');
      while (heap.length) {
        heap.sort(function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : 1); });
        var top = heap.shift(), d = top[0], u = top[1];
        if (done[u]) {
          snap('Pop ' + u + ' at ' + num(d) + '. ' + u + ' was already settled at ' + num(dist[u]) + ', so this is a <b>stale entry</b> left over from before it improved. Skip it.');
          continue;
        }
        done[u] = 1; order.push(u);
        snap('Pop the smallest entry: <b>' + u + '</b> at distance ' + num(d) + '. Every other waiting node is at least that far, so ' + u + ' is <b>settled</b>.', { cur: u });
        adj[u].forEach(function (p) {
          var v = p[0], w = p[1], nd = d + w, key = u + '-' + v;
          if (done[v]) {
            if (nd < dist[v]) {
              missed[key] = 1;
              snap('Edge ' + u + '→' + v + ' gives ' + num(d) + ' + (' + num(w) + ') = <b>' + num(nd) + '</b>, cheaper than ' + v + '\'s settled ' + num(dist[v]) + '. But ' + v + ' is settled and Dijkstra never reopens it. The negative edge broke the promise.', { cur: u, look: key, lookSt: 'bad' });
            } else {
              snap('Edge ' + u + '→' + v + ': ' + v + ' is already settled at ' + num(dist[v]) + ', and ' + num(d) + ' + ' + num(w) + ' = ' + num(nd) + ' is no better. Nothing to do.', { cur: u, look: key, lookSt: 'compare' });
            }
            return;
          }
          if (nd < dist[v]) {
            var old = dist[v]; dist[v] = nd; tree[v] = u; heap.push([nd, v]);
            snap('Relax ' + u + '→' + v + ': ' + num(d) + ' + ' + (w < 0 ? '(' + num(w) + ')' : num(w)) + ' = <b>' + num(nd) + '</b>, better than ' + num(old) + '. Write it down and push ' + v + ' at ' + num(nd) + (old !== Infinity ? '. The old entry at ' + num(old) + ' stays in the queue as a stale one.' : '.'), { cur: u, look: key, lookSt: 'active' });
          } else {
            snap('Relax ' + u + '→' + v + ': ' + num(d) + ' + ' + num(w) + ' = ' + num(nd) + '. The known ' + num(dist[v]) + ' is no worse, so keep it.', { cur: u, look: key, lookSt: 'compare' });
          }
        });
      }
      var tr = truth(E), wrong = ids.filter(function (id) { return tr[id] !== dist[id]; });
      var unreached = ids.filter(function (id) { return dist[id] === Infinity; });
      var last = wrong.length
        ? 'The queue is empty, and Dijkstra reports <b>wrong answers for ' + wrong.join(', ') + '</b>. The true distances are ' + wrong.map(function (id) { return id + ' = ' + num(tr[id]); }).join(', ') + '. One negative edge is enough. Use Bellman-Ford instead.'
        : 'The queue is empty. Every distance is final and correct' + (wCB >= 0 ? '.' : dist.C === Infinity ? '. The negative edge C→B cannot be reached from ' + src + ', so it played no part.' : ', even with the negative edge: this time C was settled before B, so the edge was used in time. You cannot count on that.') + ' The purple edges form the shortest-path tree from ' + src + '.' + (unreached.length ? ' No edges lead to ' + unreached.join(', ') + ', so ' + (unreached.length > 1 ? 'they stay' : 'it stays') + ' at ∞.' : '');
      f.push({ dist: k.clone(dist), done: k.clone(done), tree: k.clone(tree), heap: [], order: order.slice(), missed: k.clone(missed), fin: true, truth: tr, wrong: wrong, note: last });
      return f;
    }

    function draw(fr) {
      var ns = {}, es = {}, bd = {};
      ids.forEach(function (id) {
        ns[id] = id === fr.cur ? 'active' : fr.done[id] ? 'done' : fr.dist[id] < Infinity ? 'frontier' : null;
        bd[id] = num(fr.dist[id]);
        if (fr.fin && fr.wrong.indexOf(id) >= 0) { ns[id] = 'bad'; bd[id] = num(fr.dist[id]) + ', true ' + num(fr.truth[id]); }
      });
      Object.keys(fr.tree).forEach(function (v) { es[fr.tree[v] + '-' + v] = 'path'; });
      Object.keys(fr.missed).forEach(function (key) { es[key] = 'bad'; });
      if (fr.look) es[fr.look] = fr.lookSt;
      g.set({ node: ns, edge: es, badge: bd, pulse: fr.look ? [fr.look] : [] });
      var hp = fr.heap.slice().sort(function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : 1); }).slice(0, 6);
      pq.set({
        items: hp.map(function (e) { return { id: e[1] + '@' + e[0], label: e[1] + ' ' + num(e[0]) }; }),
        cls: hp.map(function (e, i) { return fr.done[e[1]] ? 'dim' : i === 0 ? 'frontier' : null; })
      });
      vars.set({ 'settled, in order': fr.order.length ? fr.order.join(' ') : 'none yet', 'weight of C→B': num(wCB) });
    }

    function rerun() { g.reshape({ nodes: nodes, edges: shown() }); player.set(build()); }
    var slider = k.slider({ label: 'weight of edge C→B', name: 'Weight of edge C→B', min: -5, max: 9, value: wCB, width: 180, fmt: num,
      help: 'Change one edge and the search runs again. From A, set it to −4 or lower: the route A → C → B costs 5 − 4 = 1, less than the 2 at which B was already settled, so Dijkstra reports a wrong answer. From −3 to −1 the answers here happen to stay right, but nothing guarantees it.', on: function (v) { wCB = v; rerun(); } });
    body.appendChild(k.tools(slider));
    body.appendChild(k.stage(g.el));
    body.appendChild(pq.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'in the queue, may still improve'], ['active', 'being settled'], ['done', 'settled'], ['path', 'shortest-path tree'], ['bad', 'wrong answer']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
    g.onNode(function (id) { src = id; player.set(build()); });
  });

  /* ------------------------------------------------------------------
     2. Bellman-Ford. Every round sweeps the whole edge list.
        The table has one row per round, so the reader sees distances
        spread one edge further each round.
     ------------------------------------------------------------------ */
  DSA.viz('p17-bellman', function (body, k) {
    var ids = ['S', 'A', 'B', 'C', 'D'];
    var nodes = [{ id: 'S', x: 40, y: 115 }, { id: 'A', x: 150, y: 50 }, { id: 'B', x: 150, y: 185 }, { id: 'C', x: 310, y: 185 }, { id: 'D', x: 310, y: 50 }];
    var cyc = false, order = 'worst';
    function edgeList() {
      var w = cyc ? -1 : 3;
      var worst = [['C', 'D', 2], ['B', 'C', -3], ['A', 'B', 4], ['D', 'B', w], ['S', 'A', 5], ['S', 'B', 10]];
      var best = [['S', 'A', 5], ['S', 'B', 10], ['A', 'B', 4], ['B', 'C', -3], ['C', 'D', 2], ['D', 'B', w]];
      return order === 'worst' ? worst : best;
    }
    function shown() { return edgeList().map(function (e) { return [e[0], e[1], num(e[2])]; }); }
    var g = k.graph({ w: 350, h: 235, nodes: nodes, edges: shown(), directed: true, label: 'graph with a negative edge' });
    var tape = k.tape({ n: 6, index: false, name: 'the edge list, swept in this order every round' });
    var R = ids.length - 1;                       /* V − 1 rounds */
    var heads = ['start'];
    for (var r0 = 1; r0 <= R; r0++) heads.push('round ' + r0);
    heads.push('check');
    var grid = k.grid({ rows: R + 2, cols: ids.length, rowHead: heads, colHead: ids, corner: 'dist' });
    var vars = k.vars();

    function build() {
      var E = edgeList(), dist = {}, pred = {}, rows = [], f = [];
      ids.forEach(function (id) { dist[id] = Infinity; }); dist.S = 0;
      function rowOf() { return ids.map(function (id) { return dist[id]; }); }
      function snap(note, o) {
        o = o || {};
        f.push({ rows: k.clone(rows.map(function (rw) { return rw.map(num); })), pred: k.clone(pred), dist: k.clone(dist), E: E,
          row: o.row, ei: o.ei, hit: o.hit, round: o.round, changed: o.changed, fin: o.fin, cycle: o.cycle, badCell: o.badCell, note: note });
      }
      rows[0] = rowOf();
      snap('Before any round, only the source is known: <b>S = 0</b>. That is the correct answer for every path of zero edges.', { row: 0, round: 0 });
      var stable = false, lastRow = 0;
      for (var round = 1; round <= R; round++) {
        var changed = false;
        rows[round] = rowOf(); lastRow = round;
        snap('<b>Round ' + round + ' of ' + R + '.</b> Try every edge once, in list order. After this round, every shortest path that uses at most ' + round + ' edge' + (round > 1 ? 's' : '') + ' is correct.', { row: round, round: round, changed: false });
        for (var i = 0; i < E.length; i++) {
          var u = E[i][0], v = E[i][1], w = E[i][2], lab = u + '→' + v;
          if (dist[u] === Infinity) {
            snap(lab + ': ' + u + ' has not been reached yet (∞), so this edge has nothing to offer in this round.', { row: round, ei: i, round: round, changed: changed });
          } else if (dist[u] + w < dist[v]) {
            var old = dist[v]; dist[v] = dist[u] + w; pred[v] = u; rows[round] = rowOf(); changed = true;
            snap('Relax ' + lab + ': ' + num(dist[u]) + ' + (' + num(w) + ') = <b>' + num(dist[v]) + '</b>, better than ' + num(old) + '. ' + v + ' drops to ' + num(dist[v]) + '.', { row: round, ei: i, hit: true, round: round, changed: true });
          } else {
            snap(lab + ': ' + num(dist[u]) + ' + (' + num(w) + ') = ' + num(dist[u] + w) + ', not better than ' + v + '\'s ' + num(dist[v]) + '. Keep it.', { row: round, ei: i, round: round, changed: changed });
          }
        }
        if (!changed) {
          stable = true;
          snap('A whole sweep changed nothing. More sweeps would repeat the same comparisons, so stop early after round ' + round + ' instead of running all ' + R + '.', { row: round, round: round, changed: false });
          break;
        }
      }
      /* the extra sweep */
      var hitE = -1;
      for (var j = 0; j < E.length && !stable; j++) if (dist[E[j][0]] !== Infinity && dist[E[j][0]] + E[j][2] < dist[E[j][1]]) { hitE = j; break; }
      if (hitE < 0) {
        rows[R + 1] = rowOf();
        snap((stable ? 'The early stop already proves it: no' : 'Extra sweep: none of the ' + E.length + ' edges can lower any distance. No') + ' negative cycle is reachable, and the bottom row holds the final shortest distances from S. This edge order needed ' + lastRow + ' round' + (lastRow > 1 ? 's' : '') + '.', { row: R + 1, round: 'check', fin: true });
      } else {
        var e = E[hitE], bad = dist[e[0]] + e[2];
        rows[R + 1] = rowOf();
        snap('Extra sweep. ' + R + ' rounds are enough for any path without a repeated node, yet ' + e[0] + '→' + e[1] + ' still improves ' + e[1] + ' from ' + num(dist[e[1]]) + ' to <b>' + num(bad) + '</b>. Only a loop that keeps lowering the total can do that.', { row: R + 1, ei: hitE, hit: true, round: 'check', badCell: ids.indexOf(e[1]) });
        /* walk pred V times to land inside the cycle, then collect it */
        pred[e[1]] = e[0];
        var x = e[1];
        for (var s = 0; s < ids.length; s++) x = pred[x];
        var loop = [x], y = pred[x];
        while (y !== x) { loop.push(y); y = pred[y]; }
        loop.reverse();
        var sum = 0, ce = [];
        loop.forEach(function (a, n) {
          var b = loop[(n + 1) % loop.length];
          E.forEach(function (ed) { if (ed[0] === a && ed[1] === b) { sum += ed[2]; ce.push(a + '-' + b); } });
        });
        snap('Follow the "came from" links back from ' + e[1] + ' and they loop: <b>' + loop.join(' → ') + ' → ' + loop[0] + '</b>, total weight ' + num(sum) + '. Each lap makes the path cheaper, so no shortest distance exists. Report a negative cycle.', { row: R + 1, round: 'check', fin: true, cycle: { nodes: loop, edges: ce }, badCell: ids.indexOf(e[1]) });
      }
      return f;
    }

    function draw(fr) {
      var E = fr.E, e = fr.ei != null ? E[fr.ei] : null, ns = {}, es = {};
      ids.forEach(function (id) {
        ns[id] = fr.fin && !fr.cycle ? 'done' : fr.dist[id] < Infinity ? 'frontier' : null;
      });
      Object.keys(fr.pred).forEach(function (v) { es[fr.pred[v] + '-' + v] = 'path'; });
      if (e) { es[e[0] + '-' + e[1]] = fr.hit ? 'active' : 'compare'; ns[e[1]] = 'active'; ns[e[0]] = 'compare'; }
      if (fr.cycle) { fr.cycle.nodes.forEach(function (id) { ns[id] = 'bad'; }); fr.cycle.edges.forEach(function (key) { es[key] = 'bad'; }); }
      if (fr.badCell != null && e) es[e[0] + '-' + e[1]] = 'bad';
      g.set({ node: ns, edge: es, pulse: e ? [e[0] + '-' + e[1]] : [] });
      tape.set({
        items: E.map(function (ed) { return { id: ed[0] + ed[1], label: ed[0] + '→' + ed[1] + ' ' + num(ed[2]) }; }),
        cls: E.map(function (_, i) { return i === fr.ei ? (fr.badCell != null ? 'bad' : fr.hit ? 'active' : 'compare') : null; }),
        ptrs: fr.ei != null ? { edge: fr.ei } : {}
      });
      [].forEach.call(tape.el.querySelectorAll('.tape-cell > div'), function (d) { d.style.fontSize = '.72rem'; d.style.whiteSpace = 'nowrap'; });
      grid.set({
        v: function (r, c) { return fr.rows[r] ? fr.rows[r][c] : null; },
        cls: function (r, c) {
          if (!fr.rows[r]) return null;
          if (r !== fr.row) return null;
          if (fr.badCell === c) return 'bad';
          if (fr.fin) return fr.cycle ? null : 'done';
          if (e && ids[c] === e[1]) return fr.hit ? 'active' : null;
          if (e && ids[c] === e[0]) return 'compare';
          return null;
        }
      });
      vars.set({ round: fr.round, 'changed this round': fr.round === 'check' || fr.round === 0 ? 'n/a' : (fr.changed ? 'yes' : 'no'), 'rounds allowed (V − 1)': R });
    }

    function rerun() { g.reshape({ nodes: nodes, edges: shown() }); player.set(build()); }
    body.appendChild(k.tools(
      k.h('div', k.label('edge D→B'), k.seg([['ok', 'weight 3'], ['cyc', 'weight −1 (negative cycle)']], 'ok', function (v) { cyc = v === 'cyc'; rerun(); }, { name: 'Edge D→B',
        help: 'With <b>weight −1</b> the loop B → C → D → B adds up to −3 + 2 − 1 = −2, so every lap makes the path cheaper. After the V − 1 rounds, the extra sweep still finds an edge that improves, and that is how Bellman-Ford reports a negative cycle.' })),
      k.h('div', k.label('edge order'), k.seg([['worst', 'unlucky'], ['best', 'lucky']], 'worst', function (v) { order = v; rerun(); }, { name: 'Edge order',
        help: 'The order in which each round sweeps the edges. <b>Lucky</b> lists them from the source outwards, so one round carries a distance along a whole path and the run stops after 2 rounds. <b>Unlucky</b> lists them backwards, so each round carries it one edge further and all 4 rounds are needed. The final distances are the same.' }))));
    body.appendChild(k.row(k.stage(g.el), k.stage(grid.el)));
    body.appendChild(tape.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'reached, may still improve'], ['compare', 'edge and node being read'], ['active', 'distance just lowered'], ['path', 'best known way in'], ['done', 'final'], ['bad', 'negative cycle']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1000 });
  });

  /* ------------------------------------------------------------------
     3. Floyd-Warshall. One matrix, improved in place, one allowed
        stop-over (k) at a time.
     ------------------------------------------------------------------ */
  DSA.viz('p17-floyd', function (body, k) {
    var N = 4, names = ['0', '1', '2', '3'];
    var nodes = [{ id: '0', x: 45, y: 115 }, { id: '1', x: 155, y: 45 }, { id: '2', x: 265, y: 115 }, { id: '3', x: 155, y: 185 }];
    var base = [[0, 1, 3], [1, 2, -2], [2, 3, 2], [3, 0, 4], [0, 2, 6]];
    var E = base.map(function (e) { return e.slice(); });
    var rnd = k.rng(17);
    var g = k.graph({ w: 310, h: 230, nodes: nodes, edges: E.map(function (e) { return [String(e[0]), String(e[1]), num(e[2])]; }), directed: true, label: 'four-node directed graph' });
    var grid = k.grid({ rows: N, cols: N, rowHead: names, colHead: names, corner: 'i \\ j' });
    var vars = k.vars();
    var code = k.code([
      'for (int k = 0; k < n; k++)        // stop-over',
      '  for (int i = 0; i < n; i++)      // from',
      '    for (int j = 0; j < n; j++)    // to',
      '      if (d[i][k] + d[k][j] < d[i][j])',
      '        d[i][j] = d[i][k] + d[k][j];'
    ].join('\n'));

    function build() {
      var d = [], f = [], i, j, kk;
      for (i = 0; i < N; i++) { d.push([]); for (j = 0; j < N; j++) d[i].push(i === j ? 0 : Infinity); }
      E.forEach(function (e) { d[e[0]][e[1]] = e[2]; });
      function snap(note, o) { o = o || {}; f.push({ d: d.map(function (rw) { return rw.map(num); }), k: o.k, i: o.i, j: o.j, hit: o.hit, line: o.line, direct: o.direct, via: o.via, fin: o.fin, changed: (o.changed || []).slice(), note: note }); }
      snap('Start with the direct edges only. Cell (i, j) holds the weight of edge i→j, 0 on the diagonal, and ∞ where no edge exists.', {});
      for (kk = 0; kk < N; kk++) {
        var changed = [], skipped = 0;
        snap('<b>Stage k = ' + kk + '.</b> Paths may now also stop at node ' + kk + '. Row ' + kk + ' (leaving ' + kk + ') and column ' + kk + ' (arriving at ' + kk + ') hold the two legs of every such detour.', { k: kk, line: 1 });
        for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
          if (i === kk || j === kk || i === j) continue;
          if (d[i][kk] === Infinity || d[kk][j] === Infinity) { skipped++; continue; }
          var via = d[i][kk] + d[kk][j], direct = d[i][j];
          if (via < direct) {
            d[i][j] = via; changed.push(i + ',' + j);
            snap(i + '→' + j + ': the best so far is ' + num(direct) + '. Through ' + kk + ' it is ' + num(d[i][kk]) + ' + ' + (d[kk][j] < 0 ? '(' + num(d[kk][j]) + ')' : num(d[kk][j])) + ' = <b>' + num(via) + '</b>. Cheaper, so overwrite the cell.', { k: kk, i: i, j: j, hit: true, line: 5, direct: num(direct), via: num(via), changed: changed });
          } else {
            snap(i + '→' + j + ': the best so far is ' + num(direct) + '. Through ' + kk + ' it would be ' + num(d[i][kk]) + ' + ' + (d[kk][j] < 0 ? '(' + num(d[kk][j]) + ')' : num(d[kk][j])) + ' = ' + num(via) + '. Not cheaper, so keep ' + num(direct) + '.', { k: kk, i: i, j: j, line: 4, direct: num(direct), via: num(via), changed: changed });
          }
        }
        if (skipped) snap('Stage ' + kk + ' is finished. ' + skipped + ' other pair' + (skipped > 1 ? 's were' : ' was') + ' skipped because one leg through ' + kk + ' is still ∞: you cannot detour through a node you cannot reach.', { k: kk, line: 1, changed: changed });
      }
      var neg = false; for (i = 0; i < N; i++) if (d[i][i] < 0) neg = true;
      snap(neg ? 'Done, but a diagonal cell went below 0: some node can reach itself at negative cost. That is a negative cycle, and the table cannot be trusted.'
               : 'Done. Every cell now holds the shortest distance for that pair, after n³ = ' + (N * N * N) + ' checks. The diagonal is still all 0, which confirms there is no negative cycle.', { fin: true });
      return f;
    }
    function draw(fr) {
      grid.set({ v: fr.d, cls: function (r, c) {
        if (fr.fin) return fr.d[r][c] === '∞' ? null : 'done';
        if (fr.i != null && r === fr.i && c === fr.j) return 'active';
        if (fr.i != null && ((r === fr.i && c === fr.k) || (r === fr.k && c === fr.j))) return 'compare';
        if (fr.changed.indexOf(r + ',' + c) >= 0) return 'done';
        if (fr.k != null && (r === fr.k || c === fr.k)) return 'frontier';
        return null;
      } });
      var ns = {}, es = {};
      if (fr.k != null) ns[fr.k] = 'compare';
      if (fr.i != null) { ns[fr.i] = 'active'; ns[fr.j] = 'active'; }
      if (fr.fin) names.forEach(function (id) { ns[id] = 'done'; });
      g.set({ node: ns, edge: es });
      var v = fr.k == null ? { 'stop-over k': fr.fin ? 'all tried' : 'none yet' } : { 'stop-over k': fr.k };
      if (fr.i != null) { v['pair i→j'] = fr.i + '→' + fr.j; v['best so far'] = fr.direct; v['through k'] = fr.via; }
      vars.set(v);
      code.line(fr.line || null);
    }
    function redraw() { g.reshape({ nodes: nodes, edges: E.map(function (e) { return [String(e[0]), String(e[1]), num(e[2])]; }) }); player.set(build()); }
    body.appendChild(k.tools(
      k.button('Random', function () { E = base.map(function (e) { return [e[0], e[1], 1 + Math.floor(rnd() * 9)]; }); redraw(); }),
      k.button('Reset', function () { E = base.map(function (e) { return e.slice(); }); redraw(); })));
    body.appendChild(k.row(k.stage(g.el), k.stage(grid.el)));
    body.appendChild(vars.el);
    body.appendChild(code.el);
    body.appendChild(k.legend([['frontier', 'row k and column k: the legs through k'], ['compare', 'the two legs being added'], ['active', 'pair being decided'], ['done', 'improved in this stage']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });

  /* ------------------------------------------------------------------
     4. A* next to Dijkstra on the same grid. Click a cell to add or
        remove a wall. Both searches run again on every change.
     ------------------------------------------------------------------ */
  DSA.viz('p17-astar', function (body, k) {
    var ROWS = 8, COLS = 10, CELL = 20, S = 4 * COLS + 1, G = 3 * COLS + 8, W = 1;
    var startWalls = [15, 25, 35, 45, 55];
    var walls = {};
    startWalls.forEach(function (i) { walls[i] = 1; });
    function hOf(i) { return Math.abs(Math.floor(i / COLS) - Math.floor(G / COLS)) + Math.abs(i % COLS - G % COLS); }

    /* one search. weight 0 = Dijkstra, 1 = A*, 3 = A* with an inflated estimate */
    function search(weight) {
      var g = {}, par = {}, closed = {}, pushAt = {}, order = [], seq = 0;
      var open = [[weight * hOf(S), 0, S, seq++]];
      g[S] = 0; pushAt[S] = 0;
      while (open.length) {
        open.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1] || a[3] - b[3]; });
        var top = open.shift(), c = top[2];
        if (closed[c]) continue;
        closed[c] = order.length + 1;
        order.push({ c: c, g: g[c], h: hOf(c) });
        if (c === G) break;
        var r = Math.floor(c / COLS), col = c % COLS;
        [[r - 1, col], [r, col + 1], [r + 1, col], [r, col - 1]].forEach(function (p) {
          if (p[0] < 0 || p[0] >= ROWS || p[1] < 0 || p[1] >= COLS) return;
          var n = p[0] * COLS + p[1];
          if (walls[n] || closed[n]) return;
          if (g[n] == null || g[c] + 1 < g[n]) {
            g[n] = g[c] + 1; par[n] = c;
            if (pushAt[n] == null) pushAt[n] = order.length;
            open.push([g[n] + weight * hOf(n), g[n], n, seq++]);
          }
        });
      }
      var path = null;
      if (closed[G]) { path = {}; for (var x = G; x !== S; x = par[x]) path[x] = 1; path[S] = 1; }
      return { order: order, closed: closed, pushAt: pushAt, path: path, len: closed[G] ? g[G] : null };
    }

    var svgs = [], titleR = null, cells = [[], []];
    [0, 1].forEach(function (side) {
      var svg = k.s('svg', { viewBox: '0 0 220 190', role: 'img', 'aria-label': side === 0 ? 'grid searched by Dijkstra' : 'grid searched by A-star' });
      var title = k.s('text', { x: 110, y: 11, class: 'g-wt', style: { fontSize: '12.5px' }, text: 'Dijkstra: smallest g first' });
      if (side === 1) titleR = title;
      svg.appendChild(title);
      var ox = 10, oy = 24;
      for (var i = 0; i < ROWS * COLS; i++) (function (i) {
        var rect = k.s('rect', { x: ox + (i % COLS) * CELL + 1, y: oy + Math.floor(i / COLS) * CELL + 1, width: CELL - 2, height: CELL - 2, rx: 4 });
        var txt = k.s('text', { x: ox + (i % COLS) * CELL + CELL / 2, y: oy + Math.floor(i / COLS) * CELL + CELL / 2, style: { fontSize: '12px' } });
        var grp = k.s('g', { class: 'g-node', style: { cursor: 'pointer' } }, rect, txt);
        grp.addEventListener('click', function () { toggle(i); });
        svg.appendChild(grp);
        cells[side].push({ g: grp, rect: rect, txt: txt });
      })(i);
      svgs.push(svg);
    });
    var vars = k.vars();

    var runs = null;
    function build() {
      var D = search(0), A = search(W), f = [];
      runs = [D, A];
      var T = Math.max(D.order.length, A.order.length);
      var name = W === 0 ? 'The right-hand search (h = 0)' : 'A*';
      f.push({ nd: 0, na: 0, note: 'Both searches start at <b>S</b> and want <b>G</b>. Every move costs 1. g is the distance walked so far. h is the estimate of what is left: rows apart plus columns apart, which is ' + hOf(S) + ' from S.' });
      for (var t = 1; t <= T; t++) {
        var d = D.order[Math.min(t, D.order.length) - 1], a = A.order[Math.min(t, A.order.length) - 1];
        var dn = t > D.order.length ? 'Dijkstra has finished.' : 'Dijkstra pops the smallest g, which is ' + d.g + ', in whatever direction that cell lies.';
        var an = t > A.order.length ? name + ' has finished.' : name + ' pops the smallest g + ' + (W === 1 ? 'h' : W + '·h') + ' = ' + a.g + ' + ' + (W * a.h) + ' = <b>' + (a.g + W * a.h) + '</b>' + (W > 0 ? ', which favours cells closer to G.' : ', the same rule as the left.');
        f.push({ nd: Math.min(t, D.order.length), na: Math.min(t, A.order.length), dDone: t > D.order.length, aDone: t > A.order.length, note: '<b>Step ' + t + '.</b> ' + dn + ' ' + an });
      }
      var end;
      if (D.len == null) end = 'There is no way through: the walls cut S off from G. Both searches explored everything they could reach (' + D.order.length + ' and ' + A.order.length + ' cells) before giving up. Remove a wall.';
      else if (A.len > D.len) end = 'Dijkstra explored ' + D.order.length + ' cells and found the true shortest route: ' + D.len + ' moves. The right-hand search explored only ' + A.order.length + ' but returned <b>' + A.len + ' moves</b>. Multiplying h by ' + W + ' makes it overestimate, and an overestimate can hide the best route.';
      else if (W === 0) end = 'With h = 0 the two searches are the same algorithm: both explored ' + D.order.length + ' cells and found ' + D.len + ' moves. A* without an estimate is Dijkstra.';
      else if (W > 1) end = 'Dijkstra explored ' + D.order.length + ' cells, the right-hand search ' + A.order.length + ', and here both found ' + D.len + ' moves. The inflated estimate got the shortest route on this layout, but nothing guarantees that. Move some walls and compare the path lengths.';
      else end = 'Same shortest route length (' + D.len + ' moves), but Dijkstra explored <b>' + D.order.length + '</b> cells and A* explored <b>' + A.order.length + '</b>. The estimate never overestimates, so the answer is still exact. It only removes work.';
      f.push({ nd: D.order.length, na: A.order.length, fin: true, note: end });
      return f;
    }
    function paint(side, n, fin, live) {
      var R = runs[side];
      for (var i = 0; i < ROWS * COLS; i++) {
        var c = cells[side][i], st = '';
        if (walls[i]) { c.g.setAttribute('class', 'g-node'); c.rect.setAttribute('style', 'fill:var(--text);stroke:var(--text)'); c.txt.textContent = ''; continue; }
        c.rect.removeAttribute('style');
        var at = R.closed[i];
        if (fin && R.path && R.path[i]) st = 's-path';
        else if (at && at === n && live) st = 's-active';
        else if (at && at <= n) st = 's-done';
        else if (R.pushAt[i] != null && R.pushAt[i] <= n && n > 0) st = 's-frontier';
        c.g.setAttribute('class', 'g-node ' + st);
        c.txt.textContent = i === S ? 'S' : i === G ? 'G' : '';
      }
    }
    function draw(fr) {
      paint(0, fr.nd, fr.fin, !fr.fin && !fr.dDone); paint(1, fr.na, fr.fin, !fr.fin && !fr.aDone);
      titleR.textContent = W === 0 ? 'h = 0: same as Dijkstra' : W === 1 ? 'A*: smallest g + h first' : 'A*: smallest g + ' + W + '·h first';
      var v = { 'Dijkstra explored': fr.nd, 'A* explored': fr.na };
      if (fr.fin) { v['Dijkstra route'] = runs[0].len == null ? 'none' : runs[0].len + ' moves'; v['A* route'] = runs[1].len == null ? 'none' : runs[1].len + ' moves'; }
      vars.set(v);
    }
    function refresh() { var fr = build(); player.set(fr); player.go(fr.length - 1); }
    function toggle(i) { if (i === S || i === G) return; if (walls[i]) delete walls[i]; else walls[i] = 1; refresh(); }

    body.appendChild(k.tools(
      k.h('div', k.label('estimate h used on the right'), k.seg([[0, 'zero'], [1, 'Manhattan'], [3, '3 × Manhattan']], 1, function (v) { W = v; refresh(); }, { name: 'Estimate h',
        help: 'The guess of the distance left that A* adds to each cell\'s cost. <b>zero</b> makes A* the same as Dijkstra. <b>Manhattan</b> never overestimates, so A* explores fewer cells and still finds the shortest route. <b>3 × Manhattan</b> overestimates: it explores fewer still, but its route can be longer than the shortest.' })),
      k.button('Clear', function () { walls = {}; refresh(); }),
      k.button('Reset', function () { walls = {}; startWalls.forEach(function (i) { walls[i] = 1; }); refresh(); })));
    body.appendChild(k.row(k.stage(svgs[0]), k.stage(svgs[1])));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell being expanded'], ['done', 'explored'], ['frontier', 'waiting in the queue'], ['path', 'route found']]));
    var frames0 = build();
    var player = k.player({ frames: frames0, draw: draw, interval: 260 });
    player.go(frames0.length - 1);
  });

  /* ------------------------------------------------------------------
     5. Minimum spanning tree: Kruskal (sorted edges + union-find) or
        Prim (grow one tree with a queue of crossing edges).
     ------------------------------------------------------------------ */
  DSA.viz('p17-mst', function (body, k) {
    var nodes = [
      { id: 'A', x: 40, y: 120 }, { id: 'B', x: 150, y: 45 }, { id: 'C', x: 150, y: 195 },
      { id: 'D', x: 270, y: 45 }, { id: 'E', x: 270, y: 195 }, { id: 'F', x: 380, y: 120 }
    ];
    var ids = nodes.map(function (n) { return n.id; });
    var edges = [['A', 'B', 4], ['A', 'C', 3], ['B', 'C', 5], ['B', 'D', 2], ['C', 'E', 9], ['B', 'E', 6], ['D', 'E', 7], ['D', 'F', 1], ['E', 'F', 8]];
    var g = k.graph({ w: 420, h: 240, nodes: nodes, edges: edges, label: 'weighted undirected graph' });
    var tape = k.tape({ n: edges.length, index: false, name: ' ' });
    var vars = k.vars();
    var algo = 'kruskal', start = 'A';
    function eid(e) { return e[0] + e[1]; }
    function lab(e) { return e[0] + e[1] + ' ' + e[2]; }

    function kruskal() {
      var sorted = edges.slice().sort(function (a, b) { return a[2] - b[2]; });
      var parent = {}, f = [], st = {}, total = 0, used = 0;
      ids.forEach(function (id) { parent[id] = id; });
      function find(x) { while (parent[x] !== x) x = parent[x]; return x; }
      function groups() { var m = {}; ids.forEach(function (id) { var r = find(id); (m[r] = m[r] || []).push(id); }); return Object.keys(m).map(function (r) { return m[r].join(''); }).join(' · '); }
      function snap(note, at) { f.push({ items: sorted, st: k.clone(st), at: at, total: total, used: used, groups: groups(), name: 'all edges, sorted by weight (Kruskal reads left to right)', note: note }); }
      snap('Sort all ' + edges.length + ' edges by weight. Every node starts as its own group. Kruskal reads the sorted list once and keeps an edge only if it joins two different groups.', -1);
      for (var i = 0; i < sorted.length; i++) {
        var e = sorted[i], ra = find(e[0]), rb = find(e[1]);
        if (used === ids.length - 1) { st[eid(e)] = 'dim'; continue; }
        if (ra !== rb) {
          parent[ra] = rb; st[eid(e)] = 'done'; total += e[2]; used++;
          snap('Edge ' + e[0] + '–' + e[1] + ' (weight ' + e[2] + '): ' + e[0] + ' and ' + e[1] + ' are in different groups, so it cannot close a loop. <b>Take it.</b> Total so far: ' + total + '.' + (used === ids.length - 1 ? ' That is ' + used + ' edges for ' + ids.length + ' nodes: the tree is complete, so stop.' : ''), i);
        } else {
          st[eid(e)] = 'bad';
          snap('Edge ' + e[0] + '–' + e[1] + ' (weight ' + e[2] + '): ' + e[0] + ' and ' + e[1] + ' are already connected through cheaper edges. Adding it would close a loop. <b>Skip it.</b>', i);
        }
      }
      f.push({ items: sorted, st: k.clone(st), at: -1, total: total, used: used, groups: groups(), fin: true, name: 'all edges, sorted by weight (Kruskal reads left to right)', note: 'Minimum spanning tree: ' + used + ' edges, total weight <b>' + total + '</b>. Switch to Prim: it takes the edges in a different order but ends with the same total.' });
      return f;
    }

    function prim() {
      var adj = {}, inTree = {}, st = {}, pq = [], f = [], total = 0, used = 0;
      ids.forEach(function (id) { adj[id] = []; });
      edges.forEach(function (e) { adj[e[0]].push(e); adj[e[1]].push(e); });
      function sorted() { return pq.slice().sort(function (a, b) { return a[2] - b[2]; }); }
      function snap(note, cur) { f.push({ items: sorted(), st: k.clone(st), cur: cur, inTree: k.clone(inTree), total: total, used: used, groups: Object.keys(inTree).join(''), name: 'queue of edges that leave the tree, cheapest first (Prim)', note: note }); }
      function add(id) { inTree[id] = 1; adj[id].forEach(function (e) { var o = e[0] === id ? e[1] : e[0]; if (!inTree[o]) { pq.push(e); st[eid(e)] = 'frontier'; } }); }
      add(start);
      snap('Start the tree with the single node <b>' + start + '</b>. Its edges go into a priority queue. Prim always takes the cheapest edge that leaves the tree.', null);
      while (pq.length && used < ids.length - 1) {
        var e = sorted()[0]; pq.splice(pq.indexOf(e), 1);
        var a = inTree[e[0]], b = inTree[e[1]];
        if (a && b) {
          st[eid(e)] = 'bad';
          snap('Pop ' + e[0] + '–' + e[1] + ' (weight ' + e[2] + '). Both ends are inside the tree by now, so it would close a loop. Skip it.', eid(e));
          continue;
        }
        var nw = a ? e[1] : e[0];
        st[eid(e)] = 'done'; total += e[2]; used++;
        add(nw);
        snap('Pop the cheapest edge leaving the tree: ' + e[0] + '–' + e[1] + ' (weight ' + e[2] + '). It brings in <b>' + nw + '</b>. Total so far: ' + total + '. ' + nw + '\'s other edges join the queue.', eid(e));
      }
      pq.forEach(function (e) { if (st[eid(e)] === 'frontier') st[eid(e)] = 'dim'; });
      f.push({ items: [], st: k.clone(st), cur: null, inTree: k.clone(inTree), total: total, used: used, groups: Object.keys(inTree).join(''), fin: true, name: 'queue of edges that leave the tree, cheapest first (Prim)', note: 'All ' + ids.length + ' nodes are in the tree: ' + used + ' edges, total weight <b>' + total + '</b>. Kruskal reaches the same total. Click a node to grow the tree from somewhere else.' });
      return f;
    }

    function draw(fr) {
      var ns = {}, es = {}, touched = {};
      edges.forEach(function (e) {
        var s = fr.st[eid(e)];
        if (s) es[e[0] + '-' + e[1]] = s === 'bad' && fr.fin ? 'dim' : s;
        if (s === 'done') { touched[e[0]] = 1; touched[e[1]] = 1; }
      });
      if (fr.inTree) Object.keys(fr.inTree).forEach(function (id) { touched[id] = 1; });
      ids.forEach(function (id) { ns[id] = touched[id] ? 'done' : null; });
      var curKey = null;
      if (algo === 'kruskal' && fr.at >= 0) { var ce = fr.items[fr.at]; curKey = ce[0] + '-' + ce[1]; if (fr.st[eid(ce)] !== 'done') { ns[ce[0]] = 'compare'; ns[ce[1]] = 'compare'; } }
      g.set({ node: ns, edge: es, pulse: curKey && fr.st[curKey.replace('-', '')] === 'bad' ? [curKey] : [] });
      tape.el.firstChild.textContent = fr.name;
      tape.set({
        items: fr.items.map(function (e) { return { id: eid(e), label: lab(e) }; }),
        cls: fr.items.map(function (e, i) {
          var s = fr.st[eid(e)];
          if (algo === 'kruskal') return s === 'dim' ? 'dim' : (s || null);
          return i === 0 ? 'frontier' : null;
        }),
        ptrs: algo === 'kruskal' && fr.at >= 0 ? { edge: fr.at } : {}
      });
      var v = { 'total weight': fr.total, 'edges taken': fr.used + ' of ' + (ids.length - 1) };
      v[algo === 'kruskal' ? 'groups' : 'in the tree'] = fr.groups;
      vars.set(v);
    }
    function build() { return algo === 'kruskal' ? kruskal() : prim(); }
    var seg = k.seg([['kruskal', 'Kruskal'], ['prim', 'Prim']], algo, function (v) { algo = v; player.set(build()); }, { name: 'Algorithm',
      help: '<b>Kruskal</b> sorts all edges and takes the cheapest one that does not close a cycle, so several small trees grow and join. <b>Prim</b> grows one tree from a start node and always adds the cheapest edge leaving it. Both end with the same total weight.' });
    body.appendChild(k.tools(k.h('div', k.label('algorithm'), seg)));
    body.appendChild(k.stage(g.el));
    body.appendChild(tape.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'in the tree'], ['frontier', 'waiting in Prim\'s queue'], ['compare', 'ends being checked'], ['bad', 'would close a loop']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
    g.onNode(function (id) {
      start = id;
      if (algo !== 'prim') { algo = 'prim'; [].forEach.call(seg.children, function (b, i) { b.classList.toggle('on', i === 1); }); }
      player.set(build());
    });
  });
})();
