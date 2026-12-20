/* Widgets for pages/16-graphs-advanced.html.
   p16-kahn     Kahn's algorithm on a module graph: counts tick down, ready queue, build order;
                the reader adds or removes arrows (one click adds a cycle and the run gets stuck)
   p16-dfs      three-colour DFS: current path, finished nodes, the back edge that proves a cycle
   p16-uf       union-find forest the reader drives; both optimisations can be switched off
   p16-bip      two-colouring by BFS on a graph the reader edits; nodes regroup into two columns
   p16-bridges  a network the reader cuts: click an edge or a node and see whether it splits   */

(function () {
  'use strict';
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ------------------------------------------------------------------
     1. Kahn's algorithm. An arrow a -> b means "a must be built before b".
     ------------------------------------------------------------------ */
  DSA.viz('p16-kahn', function (body, k) {
    var nodes = [
      { id: 'util', x: 45, y: 132 }, { id: 'db', x: 160, y: 60 }, { id: 'auth', x: 160, y: 208 },
      { id: 'api', x: 278, y: 60 }, { id: 'web', x: 395, y: 118 }, { id: 'cli', x: 278, y: 208 }
    ];
    var ids = nodes.map(function (n) { return n.id; });
    var BASE = [['util', 'db'], ['util', 'auth'], ['db', 'api'], ['auth', 'api'], ['api', 'web'], ['auth', 'cli']];
    var edges = BASE.map(function (e) { return e.slice(); }), mode = 'fifo', sel = null;
    function idx(a, b) { for (var i = 0; i < edges.length; i++) if (edges[i][0] === a && edges[i][1] === b) return i; return -1; }
    function spec() { return edges.map(function (e) { return [e[0], e[1], null, idx(e[1], e[0]) >= 0 ? 16 : 0]; }); }

    var g = k.graph({ w: 440, h: 245, nodes: nodes, edges: spec(), directed: true, r: 22, label: 'modules and what each one needs first' });
    var qTape = k.tape({ n: 6, index: false, ptrs: false, name: 'ready queue (the front is on the left)' });
    var oTape = k.tape({ n: 6, index: false, ptrs: false, name: 'build order so far' });
    var vars = k.vars();
    var status = k.h('p', { class: 'muted small', style: { margin: '0 0 10px' } });
    var code = k.code([
      'for (int[] e : edges) indegree[e[1]]++;',
      'for (int i = 0; i < n; i++)',
      '    if (indegree[i] == 0) queue.offer(i);',
      'while (!queue.isEmpty()) {',
      '    int u = queue.poll();',
      '    order.add(u);',
      '    for (int v : adj.get(u))',
      '        if (--indegree[v] == 0)',
      '            queue.offer(v);',
      '}',
      'return order.size() == n;  // else: cycle'
    ].join('\n'));

    function build() {
      var indeg = {}, adj = {}, pred = {}, q = [], order = [], gone = {}, f = [];
      ids.forEach(function (id) { indeg[id] = 0; adj[id] = []; pred[id] = []; });
      edges.forEach(function (e) { adj[e[0]].push(e[1]); pred[e[1]].push(e[0]); indeg[e[1]]++; });
      function snap(line, note, o) {
        o = o || {};
        f.push({ line: line, indeg: k.clone(indeg), q: q.slice(), order: order.slice(), gone: k.clone(gone), cur: o.cur, look: o.look, cyc: o.cyc, note: note });
      }
      snap(1, 'Count the arrows pointing into each module. That count is its <b>in-degree</b>: the number of prerequisites it is still waiting for.');
      ids.forEach(function (id) { if (indeg[id] === 0) q.push(id); });
      if (mode === 'min') q.sort();
      snap(3, q.length
        ? '<b>' + list(q) + '</b> ' + (q.length > 1 ? 'wait' : 'waits') + ' for nothing, so ' + (q.length > 1 ? 'they go' : 'it goes') + ' into the ready queue. Anything in the queue can be built right now.'
        : 'No module has a count of 0. Every module waits for some other module, so nothing can ever start.');
      while (q.length) {
        var u = q.shift(); order.push(u);
        snap(6, 'Take <b>' + u + '</b> from the front of the queue and build it. Its count is 0, so everything it needs is already built.', { cur: u });
        adj[u].forEach(function (v) {
          indeg[v]--; gone[u + '-' + v] = 1;
          if (indeg[v] === 0) {
            q.push(v); if (mode === 'min') q.sort();
            snap(9, u + ' is built, so ' + v + ' waits for one fewer: ' + (indeg[v] + 1) + ' → <b>0</b>. That was its last prerequisite, so ' + v + ' joins the queue.', { cur: u, look: u + '-' + v });
          } else {
            snap(8, u + ' is built, so ' + v + ' waits for one fewer: ' + (indeg[v] + 1) + ' → <b>' + indeg[v] + '</b>. It still needs something else, so it stays out of the queue.', { cur: u, look: u + '-' + v });
          }
        });
      }
      if (order.length === ids.length) {
        snap(11, 'The queue is empty and all ' + ids.length + ' modules are built. A valid order is <b>' + order.join(' → ') + '</b>. Each arrow was crossed once, so the run cost O(V + E).');
      } else {
        /* walk backwards among the leftovers until a node repeats: that walk is a cycle */
        var left = ids.filter(function (id) { return order.indexOf(id) < 0; }), inLeft = {};
        left.forEach(function (id) { inLeft[id] = 1; });
        var x = left[0], seen = {}, walk = [];
        while (!seen[x]) { seen[x] = 1; walk.push(x); x = pred[x].filter(function (p) { return inLeft[p]; })[0]; }
        var cycNodes = walk.slice(walk.indexOf(x)).reverse(), cn = {}, ce = {};
        cycNodes.forEach(function (id, i) { cn[id] = 1; ce[id + '-' + cycNodes[(i + 1) % cycNodes.length]] = 1; });
        var behind = left.filter(function (id) { return !cn[id]; });
        snap(11, 'The queue is empty, but only ' + order.length + ' of ' + ids.length + ' modules were built. <b>The run is stuck.</b> ' +
          cycNodes.concat([cycNodes[0]]).join(' → ') + ' is a cycle: each one waits for the one before it, so none can go first.' +
          (behind.length ? ' ' + list(behind) + ' ' + (behind.length > 1 ? 'are' : 'is') + ' not on the cycle but ' + (behind.length > 1 ? 'wait' : 'waits') + ' behind it.' : '') +
          ' No valid order exists.', { cyc: { n: cn, e: ce } });
      }
      return f;
    }

    function draw(fr) {
      var ns = {}, es = {}, bd = {};
      ids.forEach(function (id) {
        var built = fr.order.indexOf(id) >= 0;
        ns[id] = fr.cyc && fr.cyc.n[id] ? 'bad' : id === fr.cur ? 'active' : built ? 'done' : fr.q.indexOf(id) >= 0 ? 'frontier' : null;
        if (id === sel) ns[id] = 'compare';
        if (!built) bd[id] = 'needs ' + fr.indeg[id];
      });
      Object.keys(fr.gone).forEach(function (key) { es[key] = 'dim'; });
      if (fr.look) es[fr.look] = 'compare';
      if (fr.cyc) Object.keys(fr.cyc.e).forEach(function (key) { es[key] = 'bad'; });
      g.set({ node: ns, edge: es, badge: bd, pulse: fr.look ? [fr.look] : [] });
      qTape.set({ items: fr.q.map(function (id) { return { id: id, label: id }; }), cls: fr.q.map(function () { return 'frontier'; }) });
      oTape.set({ items: fr.order.map(function (id) { return { id: id, label: id }; }), cls: fr.order.map(function (id) { return id === fr.cur ? 'active' : 'done'; }) });
      vars.set({ built: fr.order.length + ' of ' + ids.length, 'in queue': fr.q.length });
      code.line(fr.line);
    }
    function say() {
      status.textContent = sel ? sel + ' is selected. Click another module to add or remove the arrow ' + sel + ' → that module.'
        : 'An arrow a → b means "build a before b". Click two modules to add or remove an arrow.';
    }
    function rebuild() { g.reshape({ nodes: nodes, edges: spec() }); say(); player.set(build()); }

    var seg = k.seg([['fifo', 'Plain queue'], ['min', 'Smallest name first']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Ready list',
      help: 'Which ready module is built next. A <b>plain queue</b> takes them in the order they became ready, so db comes before auth. <b>Smallest name first</b> uses a heap and takes auth first. Both orders are valid, because neither module waits for the other.' });
    body.appendChild(k.tools(seg,
      k.button('Add web → auth (a cycle)', function () { sel = null; if (idx('web', 'auth') < 0) edges.push(['web', 'auth']); rebuild(); }, 'primary',
        'Makes auth wait for web, while web already waits for auth through api. Now none of the modules on that loop ever reaches 0 arrows waiting, so the queue empties early and fewer than 6 modules get built: that shortfall is how Kahn\'s algorithm detects a cycle.'),
      k.button('Reset', function () { sel = null; edges = BASE.map(function (e) { return e.slice(); }); rebuild(); })));
    body.appendChild(status);
    body.appendChild(k.split(k.h('div', k.stage(g.el), qTape.el, oTape.el, vars.el), code.el));
    body.appendChild(k.legend([['frontier', 'ready, in the queue'], ['active', 'being built'], ['done', 'built'], ['bad', 'stuck on a cycle']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
    say();
    g.onNode(function (id) {
      if (sel == null) { sel = id; say(); player.go(player.i); return; }
      if (sel === id) { sel = null; say(); player.go(player.i); return; }
      var i = idx(sel, id);
      if (i >= 0) edges.splice(i, 1); else edges.push([sel, id]);
      sel = null; rebuild();
    });
  });

  /* ------------------------------------------------------------------
     2. Three-colour depth-first search.
     ------------------------------------------------------------------ */
  DSA.viz('p16-dfs', function (body, k) {
    var nodes = [
      { id: 'A', x: 45, y: 125 }, { id: 'B', x: 150, y: 50 }, { id: 'C', x: 150, y: 200 },
      { id: 'D', x: 255, y: 125 }, { id: 'E', x: 365, y: 125 }, { id: 'F', x: 365, y: 215 }
    ];
    var ids = nodes.map(function (n) { return n.id; });
    var BASE = [['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'], ['D', 'E'], ['F', 'D']];
    var edges = BASE.map(function (e) { return e.slice(); }), sel = null;
    function idx(a, b) { for (var i = 0; i < edges.length; i++) if (edges[i][0] === a && edges[i][1] === b) return i; return -1; }
    function spec() {
      return edges.map(function (e) {
        var c = idx(e[1], e[0]) >= 0 ? 16 : (e[0] === 'E' && e[1] === 'B') ? 34 : 0;
        return [e[0], e[1], null, c];
      });
    }
    var g = k.graph({ w: 410, h: 245, nodes: nodes, edges: spec(), directed: true, label: 'directed graph searched depth first' });
    var pTape = k.tape({ n: 6, index: false, ptrs: false, name: 'current path (the recursion stack), deepest on the right' });
    var fTape = k.tape({ n: 6, index: false, ptrs: false, name: 'finished, in the order they finished' });
    var vars = k.vars();
    var status = k.h('p', { class: 'muted small', style: { margin: '0 0 10px' } });
    var code = k.code([
      'boolean dfs(int u) {',
      '    state[u] = GRAY;    // on the path',
      '    for (int v : adj.get(u)) {',
      '        if (state[v] == GRAY)',
      '            return false;   // cycle',
      '        if (state[v] == WHITE && !dfs(v))',
      '            return false;',
      '    }',
      '    state[u] = BLACK;   // finished',
      '    order.push(u);      // front of list',
      '    return true;',
      '}'
    ].join('\n'));

    function build() {
      var adj = {}, state = {}, path = [], fin = [], tree = {}, skip = {}, f = [], cyc = null;
      ids.forEach(function (id) { adj[id] = []; state[id] = 0; });
      edges.forEach(function (e) { adj[e[0]].push(e[1]); });
      function snap(line, note, o) {
        o = o || {};
        f.push({ line: line, state: k.clone(state), path: path.slice(), fin: fin.slice(), tree: k.clone(tree), skip: k.clone(skip), look: o.look, back: o.back, cyc: o.cyc, result: o.result, note: note });
      }
      function dfs(u) {
        state[u] = 1; path.push(u);
        snap(2, 'Enter <b>' + u + '</b> and mark it "on the path". The path from the start to here is ' + path.join(' → ') + '.');
        for (var i = 0; i < adj[u].length; i++) {
          var v = adj[u][i], key = u + '-' + v;
          if (state[v] === 1) {
            cyc = path.slice(path.indexOf(v));
            snap(5, 'Edge ' + u + ' → ' + v + ' points at <b>' + v + '</b>, which is still on the current path. The path already leads from ' + v + ' to ' + u + ', and this edge leads back. That is a cycle: ' + cyc.concat([v]).join(' → ') + '.', { back: key });
            return false;
          }
          if (state[v] === 2) {
            skip[key] = 1;
            snap(6, 'Edge ' + u + ' → ' + v + ': ' + v + ' is already <b>finished</b>. Everything reachable from ' + v + ' was searched and held no cycle, so skip it. Meeting a finished node again is not a cycle.', { look: key });
            continue;
          }
          tree[key] = 1;
          snap(6, 'Edge ' + u + ' → ' + v + ': ' + v + ' is unvisited, so go deeper into it.', { look: key });
          if (!dfs(v)) return false;
        }
        state[u] = 2; path.pop(); fin.push(u);
        snap(10, 'Every edge out of <b>' + u + '</b> has been followed, so ' + u + ' is finished. Everything that must come after ' + u + ' finished before it.');
        return true;
      }
      snap(1, 'Every node starts unvisited. The search will mark a node "on the path" when it enters it and "finished" when it leaves.');
      var ok = true;
      for (var s = 0; s < ids.length && ok; s++) {
        if (state[ids[s]] !== 0) continue;
        if (s > 0) snap(1, '<b>' + ids[s] + '</b> is still unvisited, because nothing searched so far leads to it. Start a new search there.');
        ok = dfs(ids[s]);
      }
      if (ok) {
        var order = fin.slice().reverse();
        snap(11, 'No edge ever pointed back into the current path, so there is no cycle. Read the finish order backwards for a valid order: <b>' + order.join(' → ') + '</b>.', { result: order.join(' ') });
      } else {
        var cn = {}, ce = {};
        cyc.forEach(function (id, i) { cn[id] = 1; ce[id + '-' + cyc[(i + 1) % cyc.length]] = 1; });
        snap(5, 'The search stops here. The red nodes form the cycle ' + cyc.concat([cyc[0]]).join(' → ') + ', so this graph has no valid order at all.', { cyc: { n: cn, e: ce }, result: 'none: cycle' });
      }
      return f;
    }
    function draw(fr) {
      var ns = {}, es = {}, top = fr.path[fr.path.length - 1];
      ids.forEach(function (id) {
        ns[id] = fr.cyc && fr.cyc.n[id] ? 'bad' : fr.state[id] === 2 ? 'done' : fr.state[id] === 1 ? (id === top ? 'active' : 'frontier') : null;
        if (id === sel) ns[id] = 'compare';
      });
      Object.keys(fr.skip).forEach(function (key) { es[key] = 'dim'; });
      Object.keys(fr.tree).forEach(function (key) {
        var p = key.split('-');
        es[key] = fr.state[p[1]] === 2 ? 'done' : 'frontier';
      });
      if (fr.look) es[fr.look] = 'compare';
      if (fr.back) es[fr.back] = 'bad';
      if (fr.cyc) Object.keys(fr.cyc.e).forEach(function (key) { es[key] = 'bad'; });
      g.set({ node: ns, edge: es, pulse: fr.look ? [fr.look] : fr.back ? [fr.back] : [] });
      pTape.set({ items: fr.path.map(function (id) { return { id: id, label: id }; }), cls: fr.path.map(function (id) { return id === top ? 'active' : 'frontier'; }) });
      fTape.set({ items: fr.fin.map(function (id) { return { id: id, label: id }; }), cls: fr.fin.map(function () { return 'done'; }) });
      var v = { 'path length': fr.path.length, finished: fr.fin.length + ' of ' + ids.length };
      if (fr.result) v['topological order'] = fr.result;
      vars.set(v);
      code.line(fr.line);
    }
    function say() {
      status.textContent = sel ? sel + ' is selected. Click another node to add or remove the edge ' + sel + ' → that node.'
        : 'Click two nodes to add or remove an edge between them. The search starts at A, then tries any node it missed.';
    }
    function rebuild() { g.reshape({ nodes: nodes, edges: spec() }); say(); player.set(build()); }
    body.appendChild(k.tools(
      k.button('Add E → B (a cycle)', function () { sel = null; if (idx('E', 'B') < 0) edges.push(['E', 'B']); rebuild(); }, 'primary',
        'Adds an arrow that leads back to B while B is still on the search path (grey, in progress). Reaching a grey node means a cycle. Reaching a black, finished node, as D is reached twice in the diamond, is not a cycle.'),
      k.button('Reset', function () { sel = null; edges = BASE.map(function (e) { return e.slice(); }); rebuild(); })));
    body.appendChild(status);
    body.appendChild(k.split(k.h('div', k.stage(g.el), pTape.el, fTape.el, vars.el), code.el));
    body.appendChild(k.legend([[null, 'unvisited (white)'], ['frontier', 'on the current path (grey)'], ['active', 'deepest node on the path'], ['done', 'finished (black)'], ['bad', 'back edge and its cycle']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
    say();
    g.onNode(function (id) {
      if (sel == null) { sel = id; say(); player.go(player.i); return; }
      if (sel === id) { sel = null; say(); player.go(player.i); return; }
      var i = idx(sel, id);
      if (i >= 0) edges.splice(i, 1); else edges.push([sel, id]);
      sel = null; rebuild();
    });
  });

  /* ------------------------------------------------------------------
     3. Union-find forest, driven by the reader.
     ------------------------------------------------------------------ */
  DSA.viz('p16-uf', function (body, k) {
    var N = 8, parent, size, bySize = true, comp = 'halving', mode = 'union', sel = null, token = 0, lastHops = '-', busy = null;
    var W = 440, DX = 54, DY = 46, TOP = 46;

    function layout(par) {
      var kids = [], roots = [], col = 0, maxD = 0, raw = [];
      for (var i = 0; i < N; i++) kids.push([]);
      for (i = 0; i < N; i++) { if (par[i] === i) roots.push(i); else kids[par[i]].push(i); }
      function place(u, d) {
        maxD = Math.max(maxD, d);
        var x;
        if (!kids[u].length) x = col++;
        else { var xs = kids[u].map(function (c) { return place(c, d + 1); }); x = (xs[0] + xs[xs.length - 1]) / 2; }
        raw.push({ id: String(u), cx: x, d: d });
        return x;
      }
      roots.forEach(function (r) { place(r, 0); });
      var off = (W - (col - 1) * DX) / 2;
      var es = [];
      for (i = 0; i < N; i++) if (par[i] !== i) es.push([String(i), String(par[i])]);
      return {
        nodes: raw.map(function (n) { return { id: n.id, x: off + n.cx * DX, y: TOP + n.d * DY }; }),
        edges: es, h: TOP + Math.max(2, maxD) * DY + 30, roots: roots, maxD: maxD
      };
    }
    function sizes(par) {
      var s = []; for (var i = 0; i < N; i++) s.push(0);
      for (i = 0; i < N; i++) { var x = i; while (par[x] !== x) x = par[x]; s[x]++; }
      return s;
    }

    function init() {
      parent = []; size = [];
      for (var i = 0; i < N; i++) { parent.push(i); size.push(1); }
    }
    /* find exactly as the Java does it, with the chosen compression. Returns the root and what happened. */
    function find(x) {
      var path = [x], y = x, changed = [];
      while (parent[y] !== y) { y = parent[y]; path.push(y); }
      var root = y;
      if (comp === 'full') {
        path.forEach(function (n) { if (n !== root && parent[n] !== root) { parent[n] = root; changed.push(n); } });
      } else if (comp === 'halving') {
        y = x;
        while (parent[y] !== y) {
          if (parent[y] !== parent[parent[y]]) { parent[y] = parent[parent[y]]; changed.push(y); }
          y = parent[y];
        }
      }
      return { root: root, path: path, changed: changed };
    }
    function walkMarks(paths) {
      var ns = {}, es = {};
      paths.forEach(function (p) {
        p.forEach(function (n, i) { ns[n] = 'compare'; if (i + 1 < p.length) es[n + '-' + p[i + 1]] = 'compare'; });
      });
      return { ns: ns, es: es };
    }
    function hopsWord(n) { return n + (n === 1 ? ' hop' : ' hops'); }

    function opFind(x) {
      var before = parent.slice(), r = find(x), phases = [], m = walkMarks([r.path]);
      var hops = r.path.length - 1;
      lastHops = hops;
      phases.push({ par: before, ns: m.ns, es: m.es, note: '<b>find(' + x + ')</b> follows parent arrows: ' + r.path.join(' → ') + '. That is ' + hopsWord(hops) + '. ' + r.root + ' points at itself, so it is the root, and the root is the name of the set.' });
      if (r.changed.length) {
        var ns = {}, es = {};
        r.changed.forEach(function (n) { ns[n] = 'active'; es[n + '-' + parent[n]] = 'active'; });
        phases.push({ par: parent.slice(), ns: ns, es: es, note: (comp === 'full'
          ? 'Full compression: every item on that walk now points straight at root ' + r.root + '.'
          : 'Path halving: each item on the walk was re-pointed at its grandparent, so the chain is about half as long.') +
          ' Re-pointed: ' + list(r.changed.map(String)) + '. The next find from here is shorter.' });
      } else if (comp === 'off' && hops > 1) {
        phases.push({ par: parent.slice(), ns: m.ns, es: m.es, note: 'Compression is off, so nothing was re-pointed. The next find(' + x + ') will walk the same ' + hopsWord(hops) + ' again.' });
      } else if (hops <= 1) {
        phases[0].note += ' Nothing to shorten.';
      }
      return phases;
    }
    function opUnion(a, b, quiet) {
      var before = parent.slice(), fa = find(a), fb = find(b), phases = [];
      var ra = fa.root, rb = fb.root, m = walkMarks([fa.path, fb.path]);
      lastHops = fa.path.length - 1 + fb.path.length - 1;
      if (!quiet) phases.push({ par: before, ns: m.ns, es: m.es, note: '<b>union(' + a + ', ' + b + ')</b> first finds both roots. ' + fa.path.join(' → ') + ' gives root ' + ra + '. ' + fb.path.join(' → ') + ' gives root ' + rb + '.' });
      if (ra === rb) {
        phases.push({ par: parent.slice(), ns: m.ns, es: {}, note: 'union(' + a + ', ' + b + '): both items have root ' + ra + ', so they are <b>already in the same set</b>. Nothing changes and union returns false. If these were the two ends of a new edge, that edge would close a cycle.' });
        return phases;
      }
      var why;
      if (bySize) {
        if (size[ra] < size[rb]) { var t = ra; ra = rb; rb = t; }
        why = 'Union by size: root ' + ra + ' has ' + size[ra] + (size[ra] === 1 ? ' item' : ' items') + ' and root ' + rb + ' has ' + size[rb] + ', so the smaller tree hangs under the bigger root. Only the smaller tree gets one level deeper.';
      } else {
        var t2 = ra; ra = rb; rb = t2;
        why = 'Naive linking: the first root always goes under the second, whatever their sizes. Do this the wrong way round often enough and you get a tall chain.';
      }
      parent[rb] = ra; size[ra] += size[rb];
      var ns = {}, es = {}; ns[rb] = 'active'; es[rb + '-' + ra] = 'active';
      phases.push({ par: parent.slice(), ns: ns, es: es, note: 'union(' + a + ', ' + b + '): root ' + rb + ' now points at root ' + ra + '. ' + why });
      return phases;
    }

    var L0 = { nodes: [], edges: [] };
    for (var z = 0; z < N; z++) L0.nodes.push({ id: String(z), x: 30 + z * DX, y: TOP });
    var g = k.graph({ w: W, h: 170, nodes: L0.nodes, edges: [], directed: true, r: 17, label: 'union-find forest: arrows point from child to parent' });
    var arr = k.tape({ n: N, ptrs: false, name: 'parent[ ] : the whole structure is this one array' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note' }, k.h('div'));

    function show(ph) {
      var par = ph.par, L = layout(par), sz = sizes(par);
      g.el.setAttribute('viewBox', '0 0 ' + W + ' ' + L.h);
      g.reshape({ nodes: L.nodes, edges: L.edges });
      var ns = {}, bd = {};
      L.roots.forEach(function (r) { ns[r] = 'path'; if (sz[r] > 1) bd[r] = 'size ' + sz[r]; });
      Object.keys(ph.ns || {}).forEach(function (n) { ns[n] = ph.ns[n]; });
      if (sel != null) ns[sel] = 'active';
      g.set({ node: ns, edge: ph.es || {}, badge: bd });
      arr.set({ items: par, cls: par.map(function (p, i) { return (ph.ns && ph.ns[i] === 'active') ? 'active' : p === i ? 'path' : null; }) });
      vars.set({ sets: L.roots.length, 'tallest tree': hopsWord(L.maxD), 'last operation walked': lastHops === '-' ? '-' : hopsWord(lastHops) });
      if (ph.note) out.firstChild.innerHTML = ph.note;
    }
    function play(phases) {
      var my = ++token, i = 0;
      if (k.reduced) { show(phases[phases.length - 1]); return; }
      (function next() {
        if (my !== token) return;
        show(phases[i]); i++;
        if (i < phases.length) busy = setTimeout(next, 900);
      })();
    }
    function still(note) { token++; show({ par: parent.slice(), note: note }); }

    function seed() {
      init();
      [[0, 1], [2, 3], [1, 3], [4, 5]].forEach(function (p) { var save = comp; comp = 'off'; opUnion(p[0], p[1], true); comp = save; });
      lastHops = '-';
    }

    var modeSeg = k.seg([['union', 'Union: click two items'], ['find', 'Find: click one item']], mode, function (v) { mode = v; sel = null; still(v === 'union' ? 'Union mode. Click two items to merge the sets they belong to.' : 'Find mode. Click an item to walk from it up to its root.'); }, { name: 'Click mode',
      help: 'What a click on an item does. <b>Union</b>: click two items and their two roots are joined, so the sets merge. <b>Find</b>: click one item and it follows parent arrows up to its root; the number of hops is the cost.' });
    var sizeSeg = k.seg([['on', 'Union by size'], ['off', 'Naive linking']], 'on', function (v) { bySize = v === 'on'; still(bySize ? 'Union by size is on: the smaller tree always hangs under the bigger root.' : 'Union by size is off: the first root always goes under the second root.'); }, { name: 'Linking rule',
      help: '<b>Union by size</b> hangs the smaller tree under the bigger root, so an item gets one level deeper only when its set at least doubles: height stays at most log₂ n. <b>Naive linking</b> ignores sizes. With compression off as well, the seven unions below build a chain 7 hops tall.' });
    var compSeg = k.seg([['off', 'No compression'], ['halving', 'Halving'], ['full', 'Full']], comp, function (v) { comp = v; still(v === 'off' ? 'Compression is off: find only reads, it never shortens anything.' : v === 'halving' ? 'Path halving is on: find points each item it passes at its grandparent. This is what the Java template does.' : 'Full compression is on: find points every item it passes straight at the root.'); }, { name: 'Compression',
      help: 'What find does to the path it walks. <b>No compression</b> leaves it as it is, so the same find costs the same every time. <b>Halving</b> points each item at its grandparent, about half the length. <b>Full</b> points every item straight at the root, so the next find from there takes 1 hop.' });
    body.appendChild(k.tools(modeSeg, sizeSeg, compSeg));
    body.appendChild(k.tools(
      k.button('Run union(0,1), union(0,2) … union(0,7)', function () {
        sel = null; init(); lastHops = '-';
        var phases = [{ par: parent.slice(), note: 'Eight separate items. Now union item 0 with each other item in turn, using the current settings.' }];
        for (var i = 1; i < N; i++) { var p = opUnion(0, i, true); phases.push(p[p.length - 1]); }
        var L = layout(parent);
        phases.push({ par: parent.slice(), note: 'Seven unions later, the tallest tree is <b>' + hopsWord(L.maxD) + '</b> tall. ' +
          (L.maxD >= 4 ? 'That is a chain: a find from the bottom walks almost every item. Switch to Find mode and click the bottom item to feel the cost, then turn compression on and click it again.'
            : 'The tree stayed shallow, so every find is short. Switch both options off and run this again to see the difference.') });
        play(phases);
      }, 'primary', 'Starts from 8 separate items and unions 0 with every other item, using the two settings above. With naive linking and no compression the result is a chain; with union by size every item hangs straight under one root.'),
      k.button('Reset', function () { sel = null; seed(); still('Back to the starting forest: sets {0, 1, 2, 3}, {4, 5}, {6} and {7}.'); })));
    body.appendChild(k.stage(g.el));
    body.appendChild(arr.el);
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['path', 'root: points at itself and names the set'], ['compare', 'walked by find'], ['active', 'arrow that just changed']]));

    seed();
    still('Each arrow points from an item to its parent. Four unions have already happened: (0,1), (2,3), (1,3) and (4,5). Click two items to union them, or switch to Find mode.');
    g.onNode(function (id) {
      var x = +id;
      if (mode === 'find') { play(opFind(x)); return; }
      if (sel == null) { sel = x; still('Item ' + x + ' is selected. Click a second item to union their two sets.'); return; }
      if (sel === x) { sel = null; still('Selection cleared.'); return; }
      var a = sel; sel = null; play(opUnion(a, x));
    });
  });

  /* ------------------------------------------------------------------
     4. Bipartite check: two-colouring by BFS on a graph the reader edits.
     ------------------------------------------------------------------ */
  DSA.viz('p16-bip', function (body, k) {
    var RING = { 0: [70, 115], 1: [145, 38], 2: [295, 38], 3: [370, 115], 4: [295, 192], 5: [145, 192] };
    var ids = ['0', '1', '2', '3', '4', '5'];
    var BASE = [['0', '1'], ['1', '2'], ['2', '3'], ['3', '4'], ['4', '5'], ['5', '0'], ['1', '4']];
    var edges = BASE.map(function (e) { return e.slice(); }), sel = null, rnd = k.rng(16);
    function idx(a, b) { for (var i = 0; i < edges.length; i++) if ((edges[i][0] === a && edges[i][1] === b) || (edges[i][0] === b && edges[i][1] === a)) return i; return -1; }
    function ringPos() { var p = {}; ids.forEach(function (id) { p[id] = { x: RING[id][0], y: RING[id][1] }; }); return p; }
    function splitPos(color) {
      var p = {}, L = ids.filter(function (id) { return color[id] === 1; }), R = ids.filter(function (id) { return color[id] !== 1; });
      L.forEach(function (id, i) { p[id] = { x: 120, y: 230 * (i + 1) / (L.length + 1) }; });
      R.forEach(function (id, i) { p[id] = { x: 320, y: 230 * (i + 1) / (R.length + 1) }; });
      return p;
    }
    var cur = ringPos(), raf = 0, lastState = {}, targetKey = 'ring';
    var g = k.graph({ w: 440, h: 230, nodes: ids.map(function (id) { return { id: id, x: cur[id].x, y: cur[id].y }; }), edges: edges, label: 'graph being split into two groups' });
    [].forEach.call(g.el.querySelectorAll('.g-node'), function (n) { n.style.transition = 'none'; });
    var qTape = k.tape({ n: 6, index: false, ptrs: false, name: 'queue of coloured nodes whose neighbours are not checked yet' });
    var status = k.h('p', { class: 'muted small', style: { margin: '0 0 10px' } });

    function apply(pos) {
      cur = pos;
      g.reshape({ nodes: ids.map(function (id) { return { id: id, x: pos[id].x, y: pos[id].y }; }), edges: edges });
      g.set(lastState);
    }
    function moveTo(pos, key) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (key === targetKey || k.reduced) { targetKey = key; apply(pos); return; }
      targetKey = key;
      var from = cur, t0 = null;
      function tick(now) {
        if (t0 == null) t0 = now;
        var t = Math.min(1, (now - t0) / 500), e = t * t * (3 - 2 * t), mid = {};
        ids.forEach(function (id) { mid[id] = { x: from[id].x + (pos[id].x - from[id].x) * e, y: from[id].y + (pos[id].y - from[id].y) * e }; });
        apply(mid);
        raf = t < 1 ? requestAnimationFrame(tick) : 0;
      }
      raf = requestAnimationFrame(tick);
    }

    function build() {
      var adj = {}, color = {}, par = {}, f = [], q = [], bad = null;
      ids.forEach(function (id) { adj[id] = []; color[id] = 0; });
      edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
      function name(c) { return c === 1 ? 'A' : 'B'; }
      function snap(note, o) { o = o || {}; f.push({ color: k.clone(color), q: q.slice(), cur: o.cur, look: o.look, bad: o.bad, split: o.split, note: note }); }
      snap('Nothing is coloured yet. The goal: give every node group A or group B so that no edge has both ends in the same group.');
      outer:
      for (var s = 0; s < ids.length; s++) {
        var st = ids[s];
        if (color[st] !== 0) continue;
        color[st] = 1; q.push(st);
        snap(s === 0 ? 'Put node <b>' + st + '</b> in group A. The first choice is free, because swapping the two group names changes nothing.'
          : 'Node <b>' + st + '</b> is still uncoloured: no edge joins it to anything coloured so far. Start again there with group A.', { cur: st });
        while (q.length) {
          var u = q.shift();
          for (var i = 0; i < adj[u].length; i++) {
            var v = adj[u][i], key = u + '-' + v;
            if (color[v] === 0) {
              color[v] = -color[u]; par[v] = u; q.push(v);
              snap('Edge ' + u + ' – ' + v + ': ' + u + ' is in group ' + name(color[u]) + ', so its neighbour ' + v + ' is <b>forced</b> into group ' + name(color[v]) + '. There was no choice to make.', { cur: u, look: key });
            } else if (color[v] === color[u]) {
              /* odd cycle = the two BFS tree paths up to their meeting point, plus this edge */
              var anc = {}, x = u, ce = {};
              while (x != null) { anc[x] = 1; x = par[x]; }
              var y = v; while (!anc[y]) { ce[y + '-' + par[y]] = 1; y = par[y]; }
              x = u; while (x !== y) { ce[x + '-' + par[x]] = 1; x = par[x]; }
              ce[key] = 1;
              bad = { e: ce, n: Object.keys(ce).length };
              snap('Edge ' + u + ' – ' + v + ': both ends are already in group ' + name(color[u]) + '. Every colour so far was forced, so no other colouring can fix this. <b>Not bipartite.</b>', { cur: u, look: key, bad: { e: (function () { var o = {}; o[key] = 1; return o; })() } });
              break outer;
            }
          }
        }
      }
      if (bad) snap('The red edges form a cycle of <b>' + bad.n + '</b> edges, an odd number. Going round a cycle you must alternate A, B, A, B, and an odd count cannot come back to where it started.', { bad: bad });
      else {
        snap('Every node is coloured and no edge has both ends in one group, so the graph <b>is bipartite</b>.');
        snap('The same graph with group A moved to the left and group B to the right. Every edge crosses from one side to the other. That is what bipartite means.', { split: true });
      }
      return f;
    }
    function draw(fr) {
      var ns = {}, es = {}, bd = {};
      ids.forEach(function (id) { ns[id] = fr.color[id] === 1 ? 'frontier' : fr.color[id] === -1 ? 'compare' : null; if (id === sel) ns[id] = 'active'; });
      if (fr.cur) bd[fr.cur] = 'checking';
      if (fr.look && !fr.bad) es[fr.look] = 'active';
      if (fr.bad) Object.keys(fr.bad.e).forEach(function (key) { es[key] = 'bad'; });
      lastState = { node: ns, edge: es, badge: fr.split ? {} : bd, pulse: fr.look && !fr.bad ? [fr.look] : [] };
      if (fr.split) moveTo(splitPos(fr.color), 'split'); else moveTo(ringPos(), 'ring');
      qTape.set({ items: fr.q.map(function (id) { return { id: id, label: id }; }), cls: fr.q.map(function (id) { return fr.color[id] === 1 ? 'frontier' : 'compare'; }) });
    }
    function say() {
      status.textContent = sel != null ? 'Node ' + sel + ' is selected. Click another node to add or remove the edge between them.'
        : 'Click two nodes to add or remove an edge, then press Play.';
    }
    function rebuild() { say(); player.set(build()); }
    body.appendChild(k.tools(
      k.button('Add 0 – 2 (a triangle)', function () { sel = null; if (idx('0', '2') < 0) edges.push(['0', '2']); rebuild(); }, 'primary',
        'Adds an edge that closes a triangle, a cycle of odd length. Around an odd cycle the colours cannot keep alternating, so BFS meets an edge whose two ends have the same colour and reports that the graph is not bipartite.'),
      k.button('Random', function () {
        sel = null; edges = [];
        var want = 5 + Math.floor(rnd() * 4), guard = 0;
        while (edges.length < want && guard++ < 200) {
          var a = ids[Math.floor(rnd() * 6)], b = ids[Math.floor(rnd() * 6)];
          if (a !== b && idx(a, b) < 0) edges.push([a, b]);
        }
        rebuild();
      }),
      k.button('Reset', function () { sel = null; edges = BASE.map(function (e) { return e.slice(); }); rebuild(); })));
    body.appendChild(status);
    body.appendChild(k.stage(g.el));
    body.appendChild(qTape.el);
    body.appendChild(k.legend([['frontier', 'group A'], ['compare', 'group B'], ['active', 'edge being checked'], ['bad', 'edge inside one group, and its odd cycle']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
    say();
    g.onNode(function (id) {
      if (sel == null) { sel = id; say(); player.go(player.i); return; }
      if (sel === id) { sel = null; say(); player.go(player.i); return; }
      var i = idx(sel, id);
      if (i >= 0) edges.splice(i, 1); else edges.push([sel, id]);
      sel = null; rebuild();
    });
  });

  /* ------------------------------------------------------------------
     5. Bridges and articulation points: cut the network and see.
     ------------------------------------------------------------------ */
  DSA.viz('p16-bridges', function (body, k) {
    var NODES = [
      { id: 'A', x: 38, y: 62 }, { id: 'B', x: 38, y: 172 }, { id: 'C', x: 112, y: 117 }, { id: 'D', x: 196, y: 117 },
      { id: 'E', x: 256, y: 52 }, { id: 'F', x: 312, y: 132 }, { id: 'G', x: 402, y: 72 }, { id: 'H', x: 402, y: 182 }
    ];
    var EDGES = [['A', 'B'], ['A', 'C'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['D', 'F'], ['E', 'F'], ['F', 'G'], ['F', 'H'], ['G', 'H']];
    var P = {}; NODES.forEach(function (n) { P[n.id] = n; });
    var offN = {}, offE = {}, reveal = false;
    var PAL = ['frontier', 'compare', 'done', 'path', 'active'];
    var svg = k.s('svg', { viewBox: '0 0 440 225', role: 'img', 'aria-label': 'a network you can cut' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note' }, k.h('div'));

    function live() {
      var ns = NODES.filter(function (n) { return !offN[n.id]; }).map(function (n) { return n.id; });
      var es = EDGES.filter(function (e) { return !offE[e[0] + '-' + e[1]] && !offN[e[0]] && !offN[e[1]]; });
      return { ns: ns, es: es };
    }
    function pieces(G) {
      var adj = {}, comp = {}, c = 0;
      G.ns.forEach(function (id) { adj[id] = []; });
      G.es.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
      G.ns.forEach(function (id) {
        if (comp[id] != null) return;
        var st = [id]; comp[id] = c;
        while (st.length) { var u = st.pop(); adj[u].forEach(function (v) { if (comp[v] == null) { comp[v] = c; st.push(v); } }); }
        c++;
      });
      return { comp: comp, count: c };
    }
    /* Tarjan's low-link search, the same code as on the page */
    function tarjan(G) {
      var adj = {}, disc = {}, low = {}, timer = 0, bridges = {}, arts = {}, tree = {};
      G.ns.forEach(function (id) { adj[id] = []; });
      G.es.forEach(function (e, i) { adj[e[0]].push([e[1], i]); adj[e[1]].push([e[0], i]); });
      function dfs(u, viaEdge, isRoot) {
        disc[u] = low[u] = ++timer;
        var kids = 0;
        adj[u].forEach(function (p) {
          var v = p[0];
          if (p[1] === viaEdge) return;
          if (!disc[v]) {
            kids++; tree[u + '-' + v] = 1;
            dfs(v, p[1], false);
            low[u] = Math.min(low[u], low[v]);
            if (low[v] > disc[u]) { bridges[u + '-' + v] = 1; bridges[v + '-' + u] = 1; }
            if (!isRoot && low[v] >= disc[u]) arts[u] = 1;
          } else low[u] = Math.min(low[u], disc[v]);
        });
        if (isRoot && kids >= 2) arts[u] = 1;
      }
      G.ns.forEach(function (id) { if (!disc[id]) dfs(id, -1, true); });
      return { disc: disc, low: low, bridges: bridges, arts: arts, tree: tree };
    }

    function render() {
      var G = live(), pc = pieces(G), T = tarjan(G);
      svg.textContent = '';
      EDGES.forEach(function (e) {
        var key = e[0] + '-' + e[1], a = P[e[0]], b = P[e[1]];
        var dead = offE[key] || offN[e[0]] || offN[e[1]];
        var st = dead ? ' s-dim' : (reveal && T.bridges[key]) ? ' s-bad' : (pc.count > 1 ? ' s-' + PAL[pc.comp[e[0]] % PAL.length] : '');
        svg.appendChild(k.s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'g-edge' + st, 'stroke-dasharray': dead ? '3 7' : null }));
        if (!offN[e[0]] && !offN[e[1]]) {
          var hit = k.s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'p16-hit' }, k.s('title', { text: (offE[key] ? 'Restore' : 'Cut') + ' the link ' + e[0] + ' – ' + e[1] }));
          hit.addEventListener('click', function () { cutEdge(e); });
          svg.appendChild(hit);
        }
      });
      NODES.forEach(function (n) {
        var st = offN[n.id] ? ' s-dim' : (pc.count > 1 ? ' s-' + PAL[pc.comp[n.id] % PAL.length] : '');
        var gN = k.s('g', { class: 'g-node click' + st, transform: 'translate(' + n.x + ',' + n.y + ')' },
          k.s('circle', { r: 18 }), k.s('text', { text: n.id }), k.s('title', { text: (offN[n.id] ? 'Restore' : 'Remove') + ' node ' + n.id }));
        gN.addEventListener('click', function () { cutNode(n.id); });
        if (reveal && T.arts[n.id]) svg.appendChild(k.s('circle', { cx: n.x, cy: n.y, r: 24, class: 'p16-ring' }));
        svg.appendChild(gN);
        if (reveal && !offN[n.id]) {
          var t = T.disc[n.id] + ' / ' + T.low[n.id], w = t.length * 7.2 + 10;
          svg.appendChild(k.s('g', { class: 'g-badge', transform: 'translate(' + n.x + ',' + (n.y - 34) + ')' },
            k.s('rect', { x: -w / 2, width: w, height: 18, rx: 9 }), k.s('text', { y: 9, text: t })));
        }
      });
      var v = { pieces: pc.count };
      if (reveal) {
        var br = EDGES.filter(function (e) { return T.bridges[e[0] + '-' + e[1]]; }).map(function (e) { return e[0] + '–' + e[1]; });
        v.bridges = br.length ? br.join(', ') : 'none';
        v['articulation points'] = Object.keys(T.arts).sort().join(', ') || 'none';
      }
      vars.set(v);
    }
    function cutEdge(e) {
      var key = e[0] + '-' + e[1];
      if (offE[key]) { delete offE[key]; say('Link ' + e[0] + ' – ' + e[1] + ' is back.'); render(); return; }
      var G = live(), before = pieces(G).count, T = tarjan(G);
      offE[key] = 1;
      var after = pieces(live()).count;
      var u = e[0], v = e[1], treeEdge = true;
      if (T.tree[v + '-' + u]) { u = e[1]; v = e[0]; } else if (!T.tree[u + '-' + v]) treeEdge = false;
      if (after > before) {
        say('You cut ' + e[0] + ' – ' + e[1] + ' and the network fell from ' + before + (before === 1 ? ' piece' : ' pieces') + ' to <b>' + after + '</b>. That link was a <b>bridge</b>: no other route joined its two ends. ' +
          'The low-link test says the same: low[' + v + '] = ' + T.low[v] + ' is greater than disc[' + u + '] = ' + T.disc[u] + ', so nothing below ' + v + ' reaches ' + u + ' or anything earlier.');
      } else if (treeEdge) {
        say('You cut ' + e[0] + ' – ' + e[1] + ' and the network still has ' + after + (after === 1 ? ' piece' : ' pieces') + '. The link lay on a cycle, so traffic goes the other way round. ' +
          'The test: low[' + v + '] = ' + T.low[v] + ' is not greater than disc[' + u + '] = ' + T.disc[u] + ', so something below ' + v + ' has another way back up.');
      } else {
        say('You cut ' + e[0] + ' – ' + e[1] + ' and the network still has ' + after + (after === 1 ? ' piece' : ' pieces') + '. In the search this link was a back edge: it closed a cycle, and an edge on a cycle is never a bridge.');
      }
      render();
    }
    function cutNode(id) {
      if (offN[id]) { delete offN[id]; say('Node ' + id + ' is back, with its links.'); render(); return; }
      var G = live(), before = pieces(G).count, T = tarjan(G);
      offN[id] = 1;
      var after = pieces(live()).count;
      if (after > before) say('You removed ' + id + ' and the rest fell into <b>' + after + '</b> pieces. ' + id + ' was an <b>articulation point</b>: some of its neighbours could only reach each other through it.' + (T.arts[id] ? '' : ''));
      else say('You removed ' + id + ' and the rest still holds together in ' + after + (after === 1 ? ' piece' : ' pieces') + '. Its neighbours have another route to each other, so ' + id + ' was not an articulation point.');
      render();
    }
    function say(t) { out.firstChild.innerHTML = t; }

    if (!document.getElementById('p16-style')) {
      document.head.appendChild(k.h('style', { id: 'p16-style', text:
        '.p16-hit{stroke:transparent;stroke-width:20;fill:none;cursor:pointer;pointer-events:stroke}' +
        '.p16-ring{fill:none;stroke:var(--v-bad);stroke-width:2.5;stroke-dasharray:5 4;pointer-events:none}' }));
    }
    var seg = k.seg([['hide', 'Hide answer'], ['show', 'Show answer']], 'hide', function (v) {
      reveal = v === 'show';
      say(reveal ? 'Red links are bridges. Dashed red rings mark articulation points. The pair above each node is disc / low from a depth-first search of what is left: disc is when the search first reached the node, low is the earliest node its subtree can get back to.'
        : 'Answer hidden. Click a link or a node to remove it, and predict first whether the network will split.');
      render();
    }, { name: 'Hide / show answer',
      help: '<b>Show answer</b> marks bridges and articulation points, and writes disc / low above each node. A link u to v is a bridge when low of v is bigger than disc of u: nothing below v can climb back above it without that link.' });
    body.appendChild(k.tools(seg, k.button('Reset', function () { offN = {}; offE = {}; say('Everything is back: one piece, 8 nodes, 10 links.'); render(); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([[null, 'one connected piece'], ['frontier', 'after a split, each colour is one piece'], ['bad', 'bridge or articulation point (when shown)']]));
    say('Eight machines, ten links. Click a link to cut it, or a node to remove it. Before you click, guess: will the network split?');
    render();
  });
})();
