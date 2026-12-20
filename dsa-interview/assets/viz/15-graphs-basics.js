/* Widgets for pages/15-graphs-basics.html.
   p15-store    one graph, three stores: click two nodes (or a matrix cell) to add or remove an edge
   p15-bfs      BFS with the queue, distance badges and the code marker; click a start node
   p15-dfs      DFS on the same graph with the call stack and enter/finish times
   p15-novisit  a walk with no memory, with "do not go straight back", and with a visited set
   p15-islands  paint land and water; the scan + flood fill colours and counts the islands
   p15-waves    multi-source BFS: rot spreads from every rotten orange at once, one wave per minute
   p15-bidi     one-way against two-way search: sliders for branching factor and distance      */

(function () {
  'use strict';

  function style() {
    if (document.getElementById('p15-style')) return;
    var st = document.createElement('style');
    st.id = 'p15-style';
    st.textContent = [
      '.p15-three{display:flex;flex-wrap:wrap;gap:14px;align-items:stretch}',
      '.p15-three>div{flex:1 1 230px;min-width:0}',
      '.p15-pane{background:var(--bg-inset);border-radius:14px;padding:12px}',
      '.p15-adj{display:grid;gap:4px;font:600 .86rem var(--mono)}',
      '.p15-adj>div{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:3px 6px;border-radius:8px;border:1.5px solid transparent;min-height:32px}',
      '.p15-adj>div.hot{border-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,transparent)}',
      '.p15-adj .hd{width:24px;height:24px;border-radius:50%;background:var(--v-idle);border:1.5px solid var(--v-idle-line);display:grid;place-items:center;color:var(--v-idle-ink)}',
      '.p15-adj .ar{color:var(--text-soft)}',
      '.p15-adj .nb{background:var(--bg-card);border:1px solid var(--border-strong);border-radius:7px;padding:1px 8px;color:var(--text)}',
      '.p15-adj .nb.new{background:var(--v-active);border-color:var(--v-active);color:var(--v-active-ink)}',
      '.p15-adj .none{color:var(--text-soft);font:500 .8rem var(--sans)}',
      '.p15-pane .vgrid td{cursor:pointer}',
      '.p15-pane .vgrid{border-spacing:3px}',
      '.p15-pane .vgrid td>div{min-width:25px;height:25px;padding:0;font-size:.8rem}',
      '.p15-pane .vgrid th{padding:1px 3px;font-size:.7rem}',
      '.p15-cells g{cursor:pointer}',
      '.p15-cells rect,.p15-cells circle{transition:fill .3s,stroke .3s,opacity .3s}',
      '.p15-cells text{font:700 13px var(--mono);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p15-barrow{margin:10px 0 0}',
      '.p15-barrow .top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:.86rem;margin-bottom:4px}',
      '.p15-barrow .top b{font-family:var(--mono)}',
      '.p15-barrow .viz-meter{height:14px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------
     1. Three ways to store one graph. No player: the reader edits the
        graph and all three views are redrawn from the same edge table.
     ------------------------------------------------------------------ */
  DSA.viz('p15-store', function (body, k) {
    style();
    var N = 6, ids = ['0', '1', '2', '3', '4', '5'];
    var nodes = ids.map(function (id, i) {
      var a = -Math.PI / 2 + i * Math.PI / 3;
      return { id: id, x: Math.round(150 + 100 * Math.cos(a)), y: Math.round(120 + 92 * Math.sin(a)) };
    });
    var START = [[0, 1], [0, 3], [1, 2], [1, 4], [3, 4]];
    var directed = false, has = [], sel = null, last = null;

    function blank() { has = ids.map(function () { return ids.map(function () { return false; }); }); }
    function reset() {
      blank();
      START.forEach(function (e) { has[e[0]][e[1]] = true; if (!directed) has[e[1]][e[0]] = true; });
      sel = null; last = null;
    }
    function edgeArr() {
      var out = [];
      for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) {
        if (!has[a][b]) continue;
        if (!directed) { if (a < b) out.push([ids[a], ids[b]]); }
        else out.push([ids[a], ids[b], null, has[b][a] ? 18 : 0]);
      }
      return out;
    }
    function link(a, b) { return directed ? a + '→' + b : a + '–' + b; }

    var gU = k.graph({ w: 300, h: 240, nodes: nodes, edges: [], label: 'undirected graph of six nodes' });
    var gD = k.graph({ w: 300, h: 240, nodes: nodes, edges: [], directed: true, label: 'directed graph of six nodes' });
    var listEl = k.h('div', { class: 'p15-adj' });
    var grid = k.grid({ rows: N, cols: N, rowHead: ids, colHead: ids, corner: '' });
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note' }, k.h('div'));
    function say(html) { note.firstChild.innerHTML = html; }

    function render() {
      var g = directed ? gD : gU;
      gU.el.style.display = directed ? 'none' : ''; gD.el.style.display = directed ? '' : 'none';
      g.reshape({ nodes: nodes, edges: edgeArr() });
      var ns = {}, es = {};
      if (sel != null) ns[sel] = 'active';
      if (last && last.added) es[last.a + '-' + last.b] = 'active';
      g.set({ node: ns, edge: es });

      listEl.textContent = '';
      var E = 0;
      for (var a = 0; a < N; a++) {
        var hot = last && (last.a === a || (!directed && last.b === a));
        var row = k.h('div', { class: hot ? 'hot' : '' }, k.h('span', { class: 'hd', text: a }), k.h('span', { class: 'ar', text: '→' }));
        var any = false;
        for (var b = 0; b < N; b++) if (has[a][b]) {
          any = true; E++;
          var isNew = last && last.added && ((last.a === a && last.b === b) || (!directed && last.a === b && last.b === a));
          row.appendChild(k.h('span', { class: 'nb' + (isNew ? ' new' : ''), text: b }));
        }
        if (!any) row.appendChild(k.h('span', { class: 'none', text: 'empty list' }));
        listEl.appendChild(row);
      }
      grid.set({
        v: function (r, c) { return has[r][c] ? 1 : 0; },
        cls: function (r, c) {
          if (last && ((last.a === r && last.b === c) || (!directed && last.a === c && last.b === r))) return last.added ? 'active' : 'bad';
          return has[r][c] ? 'frontier' : 'dim';
        }
      });
      var edges = directed ? E : E / 2, most = directed ? N * (N - 1) : N * (N - 1) / 2;
      vars.set({
        'edges E': edges + ' of ' + most + ' possible',
        'list stores': E + (E === 1 ? ' entry' : ' entries'),
        'matrix stores': (N * N) + ' cells, ' + E + ' of them 1'
      });
    }

    function toggle(a, b) {
      if (a === b) { say('A node joined to itself is called a <b>self-loop</b>. This widget leaves them out, so pick a different second node.'); sel = null; render(); return; }
      var now = !has[a][b];
      has[a][b] = now; if (!directed) has[b][a] = now;
      last = { a: a, b: b, added: now }; sel = null;
      if (directed) {
        say(now
          ? 'Added the arrow <b>' + a + '→' + b + '</b>. The list gained one entry: ' + b + ' in the list of ' + a + '. The matrix set one cell, row ' + a + ' column ' + b + '. Nothing changed for ' + b + ', because the arrow only goes one way.'
          : 'Removed the arrow <b>' + a + '→' + b + '</b>. One entry left the list of ' + a + ', and one matrix cell went back to 0.');
      } else {
        say(now
          ? 'Added the edge <b>' + a + '–' + b + '</b>. The list gained two entries (' + b + ' in the list of ' + a + ', and ' + a + ' in the list of ' + b + '). The matrix set two cells, [' + a + '][' + b + '] and [' + b + '][' + a + '], which is why an undirected matrix is a mirror image across its diagonal.'
          : 'Removed the edge <b>' + a + '–' + b + '</b>. Two list entries and two matrix cells went away, one for each direction.');
      }
      render();
    }
    function clickNode(id) {
      var n = +id;
      if (sel == null) { sel = n; last = null; say('Node <b>' + n + '</b> is selected. Click a second node: if ' + link(n, '?') + ' exists it is removed, otherwise it is added.'); render(); }
      else toggle(sel, n);
    }
    gU.onNode(clickNode); gD.onNode(clickNode);
    grid.click = function (r, c) { sel = null; toggle(r, c); };

    var seg = k.seg([['u', 'undirected'], ['d', 'directed']], 'u', function (v) {
      var a, b;
      if (v === 'd' && !directed) { for (a = 0; a < N; a++) for (b = a + 1; b < N; b++) if (has[a][b]) has[b][a] = false; directed = true; say('Every line became one arrow, from the smaller number to the larger. The list and the matrix both lost half their entries. To add a return arrow, click the two nodes in the other order.'); }
      else if (v === 'u' && directed) { for (a = 0; a < N; a++) for (b = a + 1; b < N; b++) { var e = has[a][b] || has[b][a]; has[a][b] = has[b][a] = e; } directed = false; say('Every arrow became a two-way line. Each edge is now stored twice in the list and twice in the matrix, once per direction.'); }
      sel = null; last = null; render();
    }, { name: 'Undirected / directed',
      help: '<b>undirected</b>: each line works both ways, so it is stored twice, once in each end\'s list and in two matrix cells. <b>directed</b>: each arrow is stored once, so the matrix is no longer a mirror image of itself across the diagonal.' });
    body.appendChild(k.tools(seg,
      k.button('Add every edge', function () {
        for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) has[a][b] = a !== b;
        sel = null; last = null;
        say('This is a <b>dense</b> graph: every possible edge exists. The list now holds as many entries as the matrix has useful cells, so the list no longer saves memory.'); render();
      }, null, 'Joins every pair of nodes. The list grows until it holds as many entries as the matrix has useful cells, so for a <b>dense</b> graph the list saves no memory. With few edges, the usual case, the list is far smaller.'),
      k.button('Clear', function () { blank(); sel = null; last = null; say('No edges. The list is six empty rows. The matrix still stores all 36 cells, every one of them 0.'); render(); }),
      k.button('Reset', function () { reset(); intro(); render(); })));
    body.appendChild(k.h('div', { class: 'p15-three' },
      k.h('div', k.label('the drawing'), k.stage(gU.el, gD.el)),
      k.h('div', { class: 'p15-pane' }, k.label('adjacency list: one row per node'), listEl),
      k.h('div', { class: 'p15-pane' }, k.label('adjacency matrix: row = from, column = to'), grid.el)));
    body.appendChild(vars.el);
    body.appendChild(note);
    function intro() { say('Click two nodes in the drawing to add or remove the edge between them. You can also click a cell of the matrix. All three views store the same graph.'); }
    reset(); intro(); render();
  });

  /* ------------------------------------------------------------------
     2 and 3. BFS and DFS on the same seven-node graph.
     ------------------------------------------------------------------ */
  var T_NODES = [
    { id: 'A', x: 36, y: 124 }, { id: 'B', x: 128, y: 56 }, { id: 'C', x: 128, y: 192 },
    { id: 'D', x: 232, y: 56 }, { id: 'E', x: 232, y: 192 }, { id: 'F', x: 318, y: 124 }, { id: 'G', x: 398, y: 124 }
  ];
  var T_EDGES = [['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'E'], ['D', 'E'], ['D', 'F'], ['E', 'F'], ['F', 'G']];
  function tAdj() {
    var adj = {};
    T_NODES.forEach(function (n) { adj[n.id] = []; });
    T_EDGES.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    Object.keys(adj).forEach(function (u) { adj[u].sort(); });
    return adj;
  }
  function edgesWord(n) { return n + (n === 1 ? ' edge' : ' edges'); }
  function bfsDist(adj, src) {
    var d = {}, q = [src]; d[src] = 0;
    while (q.length) { var u = q.shift(); adj[u].forEach(function (v) { if (d[v] == null) { d[v] = d[u] + 1; q.push(v); } }); }
    return d;
  }

  DSA.viz('p15-bfs', function (body, k) {
    var adj = tAdj();
    var g = k.graph({ w: 434, h: 232, nodes: T_NODES, edges: T_EDGES, label: 'graph being searched breadth first' });
    var tape = k.tape({ n: 7, index: false, ptrs: false, name: 'queue: poll from the left, offer on the right' });
    var vars = k.vars();
    var code = k.code([
      'visited[start] = true;',
      'queue.offer(start);',
      'while (!queue.isEmpty()) {',
      '    int cur = queue.poll();',
      '    for (int nb : adj.get(cur)) {',
      '        if (visited[nb]) continue;',
      '        visited[nb] = true;',
      '        dist[nb] = dist[cur] + 1;',
      '        queue.offer(nb);',
      '    }',
      '}'
    ].join('\n'));

    function build(src) {
      var dist = {}, st = {}, tree = {}, queue = [src], order = [], f = [];
      dist[src] = 0; st[src] = 'q';
      function snap(line, note, look, lookSt) {
        f.push({ line: line, dist: k.clone(dist), st: k.clone(st), tree: k.clone(tree), queue: queue.slice(), order: order.slice(), look: look, lookSt: lookSt, note: note });
      }
      snap([1, 2], 'Mark the start node <b>' + src + '</b> as visited and put it in the queue. Its distance from itself is 0. The badge above a node shows its distance d from ' + src + '.');
      while (queue.length) {
        var cur = queue.shift(); st[cur] = 'cur'; order.push(cur);
        snap(4, 'Poll <b>' + cur + '</b> from the front of the queue. It is ' + edgesWord(dist[cur]) + ' from ' + src + '. Now check each of its neighbours: ' + adj[cur].join(', ') + '.');
        adj[cur].forEach(function (nb) {
          if (dist[nb] != null) {
            snap(6, '<b>' + nb + '</b> is already marked visited' + (nb === tree[cur] ? ' (it is the node that discovered ' + cur + ')' : ', at distance ' + dist[nb]) + '. Skip it, so it never enters the queue a second time.', cur + '-' + nb, 'compare');
          } else {
            dist[nb] = dist[cur] + 1; tree[nb] = cur; st[nb] = 'q'; queue.push(nb);
            snap([7, 8, 9], '<b>' + nb + '</b> has not been seen. Mark it visited now, record its distance ' + dist[cur] + ' + 1 = <b>' + dist[nb] + '</b>, and add it to the back of the queue.', cur + '-' + nb, 'active');
          }
        });
        st[cur] = 'done';
      }
      snap(11, 'The queue is empty, so every reachable node has been visited. Visit order: <b>' + order.join(' ') + '</b>. Their distances are ' + order.map(function (u) { return dist[u]; }).join(', ') + ': they never go down, and each is the fewest edges from ' + src + '. Click another node to start there.');
      return f;
    }
    function draw(fr) {
      var ns = {}, es = {}, bd = {};
      T_NODES.forEach(function (n) {
        var s = fr.st[n.id];
        ns[n.id] = s === 'cur' ? 'active' : s === 'q' ? 'frontier' : s === 'done' ? 'done' : null;
        if (fr.dist[n.id] != null) bd[n.id] = 'd=' + fr.dist[n.id];
      });
      Object.keys(fr.tree).forEach(function (v) { es[fr.tree[v] + '-' + v] = 'done'; });
      if (fr.look) es[fr.look] = fr.lookSt;
      g.set({ node: ns, edge: es, badge: bd, pulse: fr.look ? [fr.look] : [] });
      tape.set({ items: fr.queue.map(function (u) { return { id: u, label: u }; }), cls: fr.queue.map(function () { return 'frontier'; }) });
      vars.set({ 'visit order': fr.order.length ? fr.order.join(' ') : 'none yet', 'in the queue': fr.queue.length });
      code.line(fr.line);
    }
    body.appendChild(k.split(k.h('div', k.stage(g.el), tape.el, vars.el), code.el));
    body.appendChild(k.legend([['frontier', 'visited, waiting in the queue'], ['active', 'being processed'], ['done', 'finished'], ['compare', 'edge to a node already visited']]));
    var player = k.player({ frames: build('A'), draw: draw, interval: 1300 });
    g.onNode(function (id) { player.set(build(id)); });
  });

  DSA.viz('p15-dfs', function (body, k) {
    var adj = tAdj();
    var g = k.graph({ w: 434, h: 232, nodes: T_NODES, edges: T_EDGES, label: 'graph being searched depth first' });
    var tape = k.tape({ n: 7, index: false, ptrs: false, name: 'call stack: the newest call is on the right' });
    var vars = k.vars();
    var code = k.code([
      'void dfs(int cur) {',
      '    visited[cur] = true;',
      '    for (int nb : adj.get(cur)) {',
      '        if (visited[nb]) continue;',
      '        dfs(nb);       // go deeper',
      '    }',
      '}   // returning = stepping back'
    ].join('\n'));

    function build(src) {
      var inT = {}, outT = {}, st = {}, tree = {}, depth = {}, stack = [], order = [], t = 0, f = [];
      function snap(line, note, look, lookSt) {
        f.push({ line: line, inT: k.clone(inT), outT: k.clone(outT), st: k.clone(st), tree: k.clone(tree), stack: stack.slice(), order: order.slice(), look: look, lookSt: lookSt, note: note });
      }
      snap(1, 'The same graph as the BFS above, starting from <b>' + src + '</b>. DFS has no queue. It follows the first unvisited neighbour it finds, and keeps going. The badge shows the step a node was entered and the step it was finished.');
      (function visit(u, p) {
        inT[u] = ++t; st[u] = 'cur'; stack.push(u); order.push(u); depth[u] = stack.length - 1;
        snap(2, 'Enter <b>dfs(' + u + ')</b> at step ' + inT[u] + ' and mark ' + u + ' visited. ' + (p ? 'The walk is now ' + edgesWord(depth[u]) + ' deep. ' : '') + 'Its neighbours are ' + adj[u].join(', ') + '.');
        adj[u].forEach(function (v) {
          if (inT[v]) {
            var why = v === p ? '<b>' + v + '</b> is the node this call came from. It is visited, so skip it.'
              : outT[v] == null ? '<b>' + v + '</b> is visited and its call is still open on the stack. This edge leads back to an ancestor, which means the graph has a cycle. Skip it.'
              : '<b>' + v + '</b> is visited and already finished. Skip it.';
            snap(4, why, u + '-' + v, 'compare');
          } else {
            tree[v] = u;
            snap(5, '<b>' + v + '</b> is not visited, so call dfs(' + v + ') right away. dfs(' + u + ') pauses on the stack with the rest of its neighbours unchecked.', u + '-' + v, 'active');
            st[u] = 'stack';
            visit(v, u);
          }
        });
        outT[u] = ++t; st[u] = 'done'; stack.pop();
        if (p) st[p] = 'cur';
        snap(7, 'Every neighbour of ' + u + ' has been checked, so dfs(' + u + ') returns at step ' + outT[u] + '. ' + (p ? 'Control goes back to dfs(' + p + '), which continues its loop. This is the <b>backtrack</b>.' : 'That was the first call, so the walk is over.'));
      })(src, null);
      var bd = bfsDist(adj, src), worst = null;
      order.forEach(function (u) { if (depth[u] > bd[u] && (!worst || depth[u] - bd[u] > depth[worst] - bd[worst])) worst = u; });
      var tail;
      if (worst) {
        var path = [worst]; while (tree[path[0]]) path.unshift(tree[path[0]]);
        tail = 'DFS reached ' + worst + ' through ' + edgesWord(depth[worst]) + ' (' + path.join(', ') + '), but ' + worst + ' is only ' + edgesWord(bd[worst]) + ' from ' + src + '. DFS finds <b>a</b> path, not the shortest one.';
      } else tail = 'From this start every node happened to be reached by a shortest route. That is luck, not a promise.';
      snap(7, 'Visit order: <b>' + order.join(' ') + '</b>. ' + tail + ' Click another node to start there.');
      return f;
    }
    function draw(fr) {
      var ns = {}, es = {}, bd = {};
      T_NODES.forEach(function (n) {
        var s = fr.st[n.id];
        ns[n.id] = s === 'cur' ? 'active' : s === 'stack' ? 'frontier' : s === 'done' ? 'done' : null;
        if (fr.inT[n.id]) bd[n.id] = fr.inT[n.id] + '/' + (fr.outT[n.id] || '…');
      });
      Object.keys(fr.tree).forEach(function (v) { es[fr.tree[v] + '-' + v] = 'done'; });
      if (fr.look) es[fr.look] = fr.lookSt;
      g.set({ node: ns, edge: es, badge: bd, pulse: fr.look ? [fr.look] : [] });
      tape.set({ items: fr.stack.map(function (u) { return { id: u, label: u }; }), cls: fr.stack.map(function (u, i) { return i === fr.stack.length - 1 ? 'active' : 'frontier'; }) });
      vars.set({ 'visit order': fr.order.length ? fr.order.join(' ') : 'none yet', 'calls on the stack': fr.stack.length });
      code.line(fr.line);
    }
    body.appendChild(k.split(k.h('div', k.stage(g.el), tape.el, vars.el), code.el));
    body.appendChild(k.legend([['active', 'the call that is running'], ['frontier', 'call paused on the stack'], ['done', 'finished (returned)'], ['compare', 'edge to a node already visited']]));
    var player = k.player({ frames: build('A'), draw: draw, interval: 1200 });
    g.onNode(function (id) { player.set(build(id)); });
  });

  /* ------------------------------------------------------------------
     4. What a walk does with no memory. The cap stands in for the
        StackOverflowError a real program would hit.
     ------------------------------------------------------------------ */
  DSA.viz('p15-novisit', function (body, k) {
    var nodes = [{ id: 'A', x: 50, y: 112 }, { id: 'B', x: 150, y: 52 }, { id: 'C', x: 250, y: 112 }, { id: 'D', x: 370, y: 112 }];
    var edges = [['A', 'B'], ['B', 'C'], ['A', 'C'], ['C', 'D']];
    var adj = { A: ['B', 'C'], B: ['A', 'C'], C: ['A', 'B', 'D'], D: ['C'] };
    var CAP = 12, mode = 'none', src = 'A';
    var g = k.graph({ w: 420, h: 150, nodes: nodes, edges: edges, label: 'a triangle A, B, C with a tail to D' });
    var tape = k.tape({ n: CAP, index: false, ptrs: false, name: 'call stack (this demo stops at ' + CAP + ' calls)' });
    var vars = k.vars();

    function build() {
      var calls = 0, count = {}, stack = [], seen = {}, over = false, f = [];
      function snap(note, o) {
        o = o || {};
        f.push({ count: k.clone(count), stack: stack.slice(), seen: Object.keys(seen), calls: calls, cur: o.cur, edge: o.edge, over: over, fin: o.fin, note: note });
      }
      function targets(u, p) {
        return adj[u].filter(function (v) { return mode === 'none' ? true : mode === 'parent' ? v !== p : !seen[v]; });
      }
      snap(mode === 'none' ? 'This walk keeps <b>no record</b> of where it has been. From each node it calls dfs on every neighbour, starting with the first.'
        : mode === 'parent' ? 'This walk remembers one thing: the node it just came from, so it never steps straight back. That is enough for a tree. Watch what the triangle does to it.'
        : 'This walk keeps a <b>visited set</b>. Before calling dfs on a neighbour it checks the set, and it adds every node it enters.');
      (function go(u, p) {
        if (over) return;
        if (calls >= CAP) {
          over = true;
          var distinct = Object.keys(count).length;
          snap('The walk has made ' + CAP + ' calls and reached only ' + distinct + ' of the 4 nodes' + (count.D ? '' : ', never D') + '. No call has returned, and none ever will. A real Java program keeps going until the call stack is full and dies with <b>StackOverflowError</b>.', { fin: true });
          return;
        }
        calls++; count[u] = (count[u] || 0) + 1; stack.push({ id: 'c' + calls, label: u });
        if (mode === 'visited') seen[u] = 1;
        var next = targets(u, p), e = p ? p + '-' + u : null;
        var head = 'Call ' + calls + ': <b>dfs(' + u + ')</b>' + (p ? ', arriving from ' + p : '') + '. ';
        if (mode === 'none') snap(head + (count[u] > 1 ? u + ' has now been entered ' + count[u] + ' times, and nothing records that. ' : '') + 'It calls its first neighbour, ' + next[0] + (next[0] === p ? ', the node it just left.' : '.'), { cur: u, edge: e });
        else if (mode === 'parent') snap(head + (count[u] > 1 ? 'This is visit number ' + count[u] + ' to ' + u + '. ' : '') + (next.length ? 'The only rule is "not straight back to ' + (p || 'nowhere') + '", so it moves on to ' + next[0] + '.' : 'Its only neighbour is ' + p + ', so there is nowhere to go.'), { cur: u, edge: e });
        else snap(head + 'Add ' + u + ' to the visited set. ' + (next.length ? 'Neighbours not in the set yet: ' + next.join(', ') + '.' : 'Every neighbour is already in the set.'), { cur: u, edge: e });
        for (var i = 0; i < adj[u].length; i++) {
          if (over) return;
          var v = adj[u][i];
          if (mode === 'parent' && v === p) continue;
          if (mode === 'visited' && seen[v]) continue;
          go(v, u);
        }
        if (over) return;
        stack.pop();
        snap('dfs(' + u + ') has no neighbour left to try, so it returns' + (p ? ' to dfs(' + p + ').' : '.'), { cur: p });
      })(src, null);
      if (!over) snap(mode === 'visited'
        ? 'Finished after <b>' + calls + ' calls</b>, one per node. A node can enter the visited set only once, so the walk can never make more calls than there are nodes. That is the guarantee that it ends.'
        : 'This walk ended after ' + calls + ' calls, because from ' + src + ' it ran into a dead end before it found the triangle again. Start from another node to see it loop.', { fin: true });
      return f;
    }
    function draw(fr) {
      var ns = {}, bd = {}, es = {};
      nodes.forEach(function (n) {
        var c = fr.count[n.id] || 0;
        ns[n.id] = fr.over && c ? 'bad' : n.id === fr.cur ? 'active' : c > 1 ? 'bad' : c === 1 ? (mode === 'visited' ? 'done' : 'frontier') : null;
        if (c) bd[n.id] = c + (c === 1 ? ' visit' : ' visits');
      });
      if (fr.edge) es[fr.edge] = fr.over ? 'bad' : 'active';
      g.set({ node: ns, badge: bd, edge: es });
      tape.set({ items: fr.stack, cls: fr.stack.map(function (_, i) { return fr.over ? 'bad' : i === fr.stack.length - 1 ? 'active' : 'frontier'; }) });
      vars.set({ 'calls made': fr.calls, 'different nodes reached': Object.keys(fr.count).length + ' of 4', 'visited set': mode === 'visited' ? '{' + fr.seen.join(', ') + '}' : 'not kept' });
    }
    body.appendChild(k.tools(k.h('div', k.label('what the walk remembers'),
      k.seg([['none', 'nothing'], ['parent', 'the previous node'], ['visited', 'a visited set']], mode, function (v) { mode = v; player.set(build()); }, { name: 'What the walk remembers',
        help: '<b>nothing</b>: from A the walk goes to B and straight back to A, forever. <b>the previous node</b>: it never steps straight back, but the triangle A, B, C gives it another way round, so it still loops. <b>a visited set</b>: each node is entered once, so the walk ends after 4 calls.' }))));
    body.appendChild(k.stage(g.el));
    body.appendChild(tape.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'the call that is running'], ['frontier', 'entered once'], ['bad', 'entered more than once'], ['done', 'in the visited set']]));
    var player = k.player({ frames: build(), draw: draw, interval: 900 });
    g.onNode(function (id) { src = id; player.set(build()); });
  });

  /* ------------------------------------------------------------------
     5. Counting islands. The reader paints the grid; the widget runs
        the scan + recursive flood fill from the Java on the page.
     ------------------------------------------------------------------ */
  var PAL = ['done', 'frontier', 'compare', 'path', 'active', 'bad'];
  function cellGrid(k, R, C, label, onClick, withCircle) {
    var S = 42, ox = 4, oy = 4, cells = [];
    var svg = k.s('svg', { viewBox: '0 0 ' + (C * S + 8) + ' ' + (R * S + 8), role: 'img', 'aria-label': label, class: 'p15-cells' });
    for (var i = 0; i < R * C; i++) (function (i) {
      var x = ox + (i % C) * S, y = oy + Math.floor(i / C) * S;
      var rect = k.s('rect', { x: x + 2, y: y + 2, width: S - 4, height: S - 4, rx: 8 });
      var circ = withCircle ? k.s('circle', { cx: x + S / 2, cy: y + S / 2, r: 14 }) : null;
      var txt = k.s('text', { x: x + S / 2, y: y + S / 2 + 0.5 });
      var grp = k.s('g', rect, circ, txt);
      grp.addEventListener('click', function () { onClick(i); });
      svg.appendChild(grp);
      cells.push({ rect: rect, circ: circ, txt: txt });
    })(i);
    return { svg: svg, cells: cells, S: S, ox: ox, oy: oy };
  }
  function paint(el, fill, stroke, sw, dash) {
    el.setAttribute('style', 'fill:' + fill + ';stroke:' + stroke + ';stroke-width:' + sw + (dash ? ';stroke-dasharray:' + dash : ''));
  }

  DSA.viz('p15-islands', function (body, k) {
    style();
    var R = 6, C = 8;
    var START = [
      '11000110',
      '10010010',
      '00110000',
      '00001011',
      '11000010',
      '10000000'];
    var SNAKE = [
      '11111111',
      '00000001',
      '11111111',
      '10000000',
      '11111111',
      '00000000'];
    var land = [], eight = false;
    function load(rows) { land = rows.join('').split('').map(function (ch) { return ch === '1' ? 1 : 0; }); }
    load(START);

    var G = cellGrid(k, R, C, 'grid of land and water cells', function (i) { land[i] = land[i] ? 0 : 1; refresh(); });
    var scanBox = k.s('rect', { rx: 10, height: G.S, y: 0, x: 0, width: G.S, style: 'fill:none;stroke:var(--accent);stroke-width:2.5;pointer-events:none;transition:all .25s' });
    G.svg.appendChild(scanBox);
    var vars = k.vars();

    function build() {
      var lab = [], f = [], count = 0, maxDepth = 0, sizes = [];
      for (var z = 0; z < R * C; z++) lab.push(0);
      var dirs = eight ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
      function snap(note, o) {
        o = o || {};
        f.push({ lab: lab.slice(), count: count, maxDepth: maxDepth, sizes: sizes.slice(), scan: o.scan, cur: o.cur, depth: o.depth || 0, fin: o.fin, note: note });
      }
      snap('The scan reads the grid row by row, left to right. Each time it meets land that has no colour yet, it has found a new island. ' + (eight ? 'Cells count as joined when they touch by a side or a corner.' : 'Cells count as joined only when they share a side.'));
      function fill(r, c, d, from) {
        if (r < 0 || r >= R || c < 0 || c >= C) return;
        var i = r * C + c;
        if (!land[i] || lab[i]) return;
        lab[i] = count; sizes[count - 1]++; if (d > maxDepth) maxDepth = d;
        snap(d === 1
          ? 'Cell (' + r + ', ' + c + ') is land with no colour, so <b>island ' + count + '</b> starts here. Paint it, then follow its neighbours.'
          : 'The fill steps to (' + r + ', ' + c + ') and paints it as part of island ' + count + '. The recursion is now <b>' + d + ' calls deep</b>.', { cur: i, depth: d, scan: from });
        dirs.forEach(function (dd) { fill(r + dd[0], c + dd[1], d + 1, from); });
      }
      for (var r = 0; r < R; r++) {
        var run = -1;
        for (var c = 0; c <= C; c++) {
          var i = r * C + c, fresh = c < C && land[i] && !lab[i];
          if ((fresh || c === C) && run >= 0) {
            snap('Row ' + r + ', ' + (run === c - 1 ? 'column ' + run : 'columns ' + run + ' to ' + (c - 1)) + ': water, or land that is already painted. Nothing new to count.', { scan: [r, run, c - 1] });
            run = -1;
          }
          if (c === C) break;
          if (fresh) {
            count++; sizes.push(0);
            fill(r, c, 1, [r, c, c]);
            snap('Island ' + count + ' is fully painted: ' + sizes[count - 1] + (sizes[count - 1] === 1 ? ' cell' : ' cells') + '. Every call has returned, and the scan carries on from (' + r + ', ' + c + ').', { scan: [r, c, c] });
          } else if (run < 0) run = c;
        }
      }
      var big = sizes.length ? Math.max.apply(null, sizes) : 0;
      snap('The scan is done: <b>' + count + (count === 1 ? ' island' : ' islands') + '</b>. The scan looked at each of the ' + (R * C) + ' cells once and the fill painted each land cell once, so the work grows with rows × columns.'
        + (maxDepth >= 15 ? ' The largest island is a long corridor, so the recursion went ' + maxDepth + ' calls deep: one call per cell.' : '')
        + ' Click cells to change the map.', { fin: true });
      return f;
    }
    function draw(fr) {
      for (var i = 0; i < R * C; i++) {
        var c = G.cells[i], id = fr.lab[i];
        if (!land[i]) { paint(c.rect, 'transparent', 'var(--border-strong)', 1.2, '3 4'); c.txt.textContent = ''; continue; }
        if (!id) { paint(c.rect, 'var(--v-idle)', 'var(--text-soft)', 2); c.txt.textContent = ''; continue; }
        var p = PAL[(id - 1) % PAL.length];
        paint(c.rect, 'var(--v-' + p + ')', i === fr.cur ? 'var(--text)' : 'var(--v-' + p + ')', i === fr.cur ? 3.5 : 1.5);
        c.txt.textContent = id; c.txt.setAttribute('style', 'fill:var(--v-' + p + '-ink)');
      }
      if (fr.scan) {
        scanBox.style.opacity = 1;
        scanBox.setAttribute('x', G.ox + fr.scan[1] * G.S); scanBox.setAttribute('y', G.oy + fr.scan[0] * G.S);
        scanBox.setAttribute('width', (fr.scan[2] - fr.scan[1] + 1) * G.S);
      } else scanBox.style.opacity = 0;
      vars.set({ islands: fr.count, 'largest island': (fr.sizes.length ? Math.max.apply(null, fr.sizes) : 0) + ' cells', 'recursion depth now': fr.depth, 'deepest so far': fr.maxDepth });
    }
    function refresh() { var fr = build(); player.set(fr); player.go(fr.length - 1); }
    var rnd = k.rng(15);
    body.appendChild(k.tools(
      k.h('div', k.label('cells are joined by'), k.seg([[0, 'sides only'], [1, 'sides and corners']], 0, function (v) { eight = !!v; refresh(); }, { name: 'Cells are joined by',
        help: 'Which land cells count as touching. With <b>sides and corners</b>, two cells that meet only at a corner join one island, so the island count can drop. The fill code is the same, it just tries 8 neighbours instead of 4.' })),
      k.button('Random', function () { land = land.map(function () { return rnd() < 0.42 ? 1 : 0; }); refresh(); }),
      k.button('One long corridor', function () { load(SNAKE); refresh(); }, null, 'Loads one island that winds back and forth. Watch <b>deepest so far</b>: the recursive fill goes one call deeper for every cell of the corridor, because each call waits for the next. On a large grid that depth can overflow the call stack.'),
      k.button('Clear', function () { land = land.map(function () { return 0; }); refresh(); }),
      k.button('Reset', function () { load(START); refresh(); })));
    body.appendChild(k.stage(G.svg));
    body.appendChild(vars.el);
    var first = build();
    var player = k.player({ frames: first, draw: draw, interval: 420 });
    player.go(first.length - 1);
  });

  /* ------------------------------------------------------------------
     6. Multi-source BFS as rotting oranges. One frame per minute.
     ------------------------------------------------------------------ */
  DSA.viz('p15-waves', function (body, k) {
    style();
    var R = 5, C = 8;
    var START = [
      '21101110',
      '11001011',
      '10111001',
      '11100112',
      '01110101'];
    var kinds = [], brush = 1;
    function load(rows) { kinds = rows.join('').split('').map(Number); }
    load(START);
    var G = cellGrid(k, R, C, 'crate of fresh and rotten oranges', function (i) { kinds[i] = kinds[i] === brush ? 0 : brush; refresh(); }, true);
    var vars = k.vars();

    function build() {
      var g = kinds.slice(), when = {}, q = [], fresh = 0, f = [], i;
      for (i = 0; i < R * C; i++) { if (g[i] === 2) { q.push(i); when[i] = 0; } else if (g[i] === 1) fresh++; }
      var total = fresh, sources = q.length, minutes = 0;
      function snap(note, o) {
        o = o || {};
        f.push({ g: g.slice(), when: k.clone(when), wave: o.wave || [], minute: minutes, fresh: fresh, q: q.length, fin: o.fin, note: note });
      }
      snap(sources
        ? 'Before the clock starts, <b>all ' + sources + ' rotten ' + (sources === 1 ? 'orange goes' : 'oranges go') + ' into the queue together</b>, each at minute 0. There are ' + fresh + ' fresh oranges.'
        : 'There is no rotten orange, so the queue starts empty. There are ' + fresh + ' fresh oranges.', { wave: q.slice() });
      while (q.length && fresh > 0) {
        var layer = q.length, turned = [];
        for (var n = 0; n < layer; n++) {
          var cell = q.shift(), r = Math.floor(cell / C), c = cell % C;
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nr = r + d[0], nc = c + d[1];
            if (nr < 0 || nr >= R || nc < 0 || nc >= C) return;
            var m = nr * C + nc;
            if (g[m] !== 1) return;
            g[m] = 2; when[m] = minutes + 1; fresh--; q.push(m); turned.push(m);
          });
        }
        minutes++;
        if (turned.length) snap('<b>Minute ' + minutes + '.</b> The ' + layer + (layer === 1 ? ' orange that was' : ' oranges that were') + ' in the queue each spoil their fresh neighbours: ' + turned.length + ' more ' + (turned.length === 1 ? 'turns' : 'turn') + ' rotten and ' + (turned.length === 1 ? 'joins' : 'join') + ' the queue for the next minute. Fresh left: ' + fresh + '.', { wave: turned });
        else { minutes--; snap('The ' + layer + (layer === 1 ? ' orange' : ' oranges') + ' left in the queue ' + (layer === 1 ? 'has' : 'have') + ' no fresh neighbour. Nothing new rots, and the queue is now empty.'); }
      }
      snap(total === 0 ? 'There was nothing fresh to begin with, so the answer is <b>0 minutes</b>. Pick a brush and click cells to add oranges.'
        : fresh === 0 ? 'No fresh orange is left. The answer is <b>' + minutes + (minutes === 1 ? ' minute' : ' minutes') + '</b>: the number on the last orange to turn. Each number is that orange\'s distance to its <b>nearest</b> rotten source, found in one pass over the grid.'
        : '<b>' + fresh + ' fresh ' + (fresh === 1 ? 'orange' : 'oranges') + ' can never rot</b> (marked !). No chain of side-by-side oranges joins ' + (fresh === 1 ? 'it' : 'them') + ' to a rotten one, so the answer is −1.', { fin: true });
      return f;
    }
    function draw(fr) {
      for (var i = 0; i < R * C; i++) {
        var c = G.cells[i], kind = fr.g[i];
        paint(c.rect, 'transparent', 'var(--border-strong)', 1, '3 4');
        if (!kind) { c.circ.setAttribute('style', 'opacity:0'); c.txt.textContent = ''; continue; }
        if (kind === 1) {
          var lost = fr.fin && fr.fresh > 0;
          paint(c.circ, 'var(--v-compare)', lost ? 'var(--v-bad)' : 'var(--v-compare)', lost ? 3.5 : 1, lost ? '4 3' : null);
          c.txt.textContent = lost ? '!' : ''; c.txt.setAttribute('style', 'fill:var(--v-compare-ink)');
        } else {
          var hot = fr.wave.indexOf(i) >= 0;
          paint(c.circ, 'var(--v-bad)', hot ? 'var(--text)' : 'var(--v-bad)', hot ? 3.5 : 1);
          c.txt.textContent = fr.when[i]; c.txt.setAttribute('style', 'fill:var(--v-bad-ink)');
        }
      }
      vars.set({ minute: fr.minute, 'fresh left': fr.fresh, 'in the queue': fr.q });
    }
    function refresh() { player.set(build()); }
    body.appendChild(k.tools(
      k.h('div', k.label('clicking a cell puts down'), k.seg([[1, 'a fresh orange'], [2, 'a rotten orange'], [0, 'nothing']], 1, function (v) { brush = v; }, { name: 'Clicking a cell puts down',
        help: 'What a click on the crate places. Add a second <b>rotten orange</b> far from the first and the answer can drop, because every rotten orange starts in the queue at minute 0. Surround a fresh orange with <b>nothing</b> and it never rots, so the answer becomes −1.' })),
      k.button('Clear', function () { kinds = kinds.map(function () { return 0; }); refresh(); }),
      k.button('Reset', function () { load(START); refresh(); })));
    body.appendChild(k.stage(G.svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'fresh'], ['bad', 'rotten: the number is the minute it turned'], [null, 'dark ring: turned this minute']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1100 });
  });

  /* ------------------------------------------------------------------
     7. One-way against two-way search. No trace: two sliders and the
        arithmetic, drawn as two "balls" and two bars on a log scale.
     ------------------------------------------------------------------ */
  DSA.viz('p15-bidi', function (body, k) {
    style();
    var b = 10, d = 6;
    var svg = k.s('svg', { viewBox: '0 0 440 176', role: 'img', 'aria-label': 'one large search area against two small ones that meet' });
    function txt(x, y, t, cls, size) { return k.s('text', { x: x, y: y, class: cls || 'g-wt', style: { fontSize: (size || 12) + 'px' }, text: t }); }
    var big = k.s('circle', { cx: 100, cy: 92, r: 66, style: 'fill:color-mix(in srgb,var(--v-bad) 22%,transparent);stroke:var(--v-bad);stroke-width:2' });
    var s1 = k.s('circle', { cy: 92, style: 'fill:color-mix(in srgb,var(--v-done) 26%,transparent);stroke:var(--v-done);stroke-width:2;transition:r .3s' });
    var s2 = k.s('circle', { cy: 92, style: 'fill:color-mix(in srgb,var(--v-frontier) 26%,transparent);stroke:var(--v-frontier);stroke-width:2;transition:r .3s,cx .3s' });
    var lab1 = txt(100, 170, ''), lab2 = txt(328, 170, '');
    function dot(x, t) { return k.s('g', { class: 'g-node s-active' }, k.s('circle', { cx: x, cy: 92, r: 11 }), k.s('text', { x: x, y: 92, text: t, style: { fontSize: '12px' } })); }
    svg.appendChild(txt(100, 12, 'search from S only', null, 12.5)); svg.appendChild(txt(328, 12, 'search from both ends', null, 12.5));
    svg.appendChild(big); svg.appendChild(s1); svg.appendChild(s2);
    svg.appendChild(dot(100, 'S')); svg.appendChild(dot(166, 'T')); svg.appendChild(dot(295, 'S')); svg.appendChild(dot(361, 'T'));
    svg.appendChild(lab1); svg.appendChild(lab2);

    function fmt(n) {
      if (n < 1e7) return Math.round(n).toLocaleString('en-US');
      var e = Math.floor(Math.log10(n) + 1e-9), m = n / Math.pow(10, e);
      return 'about ' + m.toFixed(1) + ' × 10<sup>' + e + '</sup>';
    }
    function bar(color) {
      var name = k.h('span'), num = k.h('b'), meter = k.h('div', { class: 'viz-meter', style: { '--mc': color } }, k.h('i'));
      return { el: k.h('div', { class: 'p15-barrow' }, k.h('div', { class: 'top' }, name, num), meter), name: name, num: num, meter: meter };
    }
    var b1 = bar('var(--v-bad)'), b2 = bar('var(--v-done)');
    var note = k.h('div', { class: 'viz-note' }, k.h('div'));

    function render() {
      var hi = Math.ceil(d / 2), lo = Math.floor(d / 2);
      var one = Math.pow(b, d), two = Math.pow(b, hi) + Math.pow(b, lo);
      s1.setAttribute('cx', 295); s1.setAttribute('r', 66 * hi / d);
      s2.setAttribute('cx', 361); s2.setAttribute('r', 66 * lo / d);
      lab1.textContent = 'one ball, radius ' + d + ' edges';
      lab2.textContent = 'two balls, radius ' + (hi === lo ? hi + ' each' : hi + ' and ' + lo);
      b1.name.innerHTML = 'one-way: b<sup>d</sup> = ' + b + '<sup>' + d + '</sup>'; b1.num.innerHTML = fmt(one) + ' nodes';
      b2.name.innerHTML = 'two-way: ' + (hi === lo ? '2 × ' + b + '<sup>' + hi + '</sup>' : b + '<sup>' + hi + '</sup> + ' + b + '<sup>' + lo + '</sup>'); b2.num.innerHTML = fmt(two) + ' nodes';
      b1.meter.style.setProperty('--pct', '100%');
      b2.meter.style.setProperty('--pct', (Math.log(two) / Math.log(one) * 100).toFixed(1) + '%');
      note.firstChild.innerHTML = 'With about ' + b + ' neighbours per node and a target ' + d + ' edges away, searching from one end touches ' + fmt(one) + ' nodes. Searching from both ends touches ' + fmt(two) + ', which is <b>' + fmt(one / two) + ' times less</b>. The bars use a log scale, where equal lengths mean equal multiplications. On a plain scale the green bar would be too short to see. A real graph is finite, so both numbers also stop at the number of nodes it has.';
    }
    var sb = k.slider({ label: 'neighbours per node, b =', name: 'Neighbours per node, b', min: 2, max: 100, value: b, width: 200,
      help: 'How many new nodes each node leads to. Raise it and both counts grow, and the <b>times less</b> figure in the note grows too, because one-way search multiplies by b at every edge of the distance and two-way search only for half of it.', on: function (v) { b = v; render(); } });
    var sd = k.slider({ label: 'distance to target, d =', name: 'Distance to target, d', min: 2, max: 12, value: d, width: 200,
      help: 'How many edges separate start and target. Each extra edge multiplies the one-way count by b, but the two-way count only every second edge, since each side goes about d / 2.', on: function (v) { d = v; render(); } });
    body.appendChild(k.tools(sb, sd));
    body.appendChild(k.stage(svg));
    body.appendChild(b1.el); body.appendChild(b2.el);
    body.appendChild(note);
    render();
  });
})();
