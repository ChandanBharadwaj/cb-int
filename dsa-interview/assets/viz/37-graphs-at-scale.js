/* Widgets for pages/37-graphs-at-scale.html
   p37-scc       Tarjan's strongly connected components on the reader's directed graph, with the stack and the code (played; tap two nodes to edit)
   p37-flow      Edmonds-Karp max flow: shortest augmenting paths, flow/capacity or residual view, min cut at the end (played; tap a capacity)
   p37-match     riders to drivers: bipartite matching by augmenting paths (played; tap a rider and a driver to edit)
   p37-pagerank  PageRank by power iteration, damping slider, dangling-node handling (played, trade-off)
   p37-surfer    the random surfer simulated live; visit shares approach PageRank (live simulation)
   p37-bidir     one-way BFS against bidirectional BFS on a grid you wall off (played; tap cells)
   p37-ch        contraction hierarchies: contraction order, shortcuts, upward query (played; order trade-off, tap nodes)
   p37-csr       the reader's edge list turned into CSR arrays by a counting pass (played)
   p37-lpa       label propagation community detection, rerun with another random order (played) */
(function () {
  'use strict';
  var PAL = ['green', 'purple', 'red', 'amber', 'sky', 'accent'];
  var STATES = ['active', 'compare', 'done', 'frontier', 'path', 'bad'];
  var seq = 0;

  function css() {
    if (document.getElementById('p37-style')) return;
    var st = document.createElement('style');
    st.id = 'p37-style';
    st.textContent = [
      '.p37-sub{font:600 12px var(--mono);fill:var(--text-soft);text-anchor:middle;dominant-baseline:central}',
      '.p37-txt{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p37-txt.ink{fill:var(--text)}',
      '.p37-mono{font:600 12px var(--mono);fill:var(--text)}',
      '.p37-wt{font-size:12px}',
      '.p37-badge rect{fill:var(--bg-card);stroke:var(--border-strong)}',
      '.p37-badge text{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p37-elab{cursor:pointer}',
      '.p37-elab rect{fill:var(--bg-card);stroke:var(--accent);stroke-width:1.3}',
      '.p37-elab text{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p37-dash{stroke-dasharray:6 5}',
      '.p37-chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:8px 0 0;font:600 .8rem var(--mono);min-height:1.9em}',
      '.p37-chips .k{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:4px}',
      '.p37-chip{padding:3px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text);white-space:nowrap}',
      '.p37-chip.s-active{background:color-mix(in srgb,var(--v-active) 22%,var(--bg-card));border-color:var(--v-active)}',
      '.p37-chip.s-frontier{background:color-mix(in srgb,var(--v-frontier) 24%,var(--bg-card));border-color:var(--v-frontier)}',
      '.p37-chip.s-compare{background:color-mix(in srgb,var(--v-compare) 26%,var(--bg-card));border-color:var(--v-compare)}',
      '.p37-chip.s-done{background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));border-color:var(--v-done)}',
      '.p37-cell{stroke:var(--v-stage);stroke-width:1.5;cursor:pointer;transition:fill .25s}',
      '.p37-cell.e{fill:var(--v-idle)}',
      '.p37-cell.w{fill:var(--text-soft)}',
      '.p37-cell.f{fill:color-mix(in srgb,var(--v-frontier) 45%,var(--v-idle))}',
      '.p37-cell.fn{fill:var(--v-frontier)}',
      '.p37-cell.b{fill:color-mix(in srgb,var(--v-compare) 45%,var(--v-idle))}',
      '.p37-cell.bn{fill:var(--v-compare)}',
      '.p37-cell.p{fill:var(--v-path)}',
      '.p37-st{font:800 13px var(--sans);fill:var(--text);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p37-dot{fill:var(--v-path);stroke:var(--bg-card);stroke-width:2.5}',
      '.p37-bar{fill:var(--v-frontier)}',
      '.p37-bar.pr{fill:none;stroke:var(--v-path);stroke-width:3}',
      '.p37-track{fill:var(--v-idle)}',
      '.p37-err{color:var(--red);font-size:.85rem;margin:6px 0 0;min-height:1.2em}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function narrow() { return (window.innerWidth || 1000) < 560; }
  function L(i) { return String.fromCharCode(65 + i); }
  function f3(x) { return x.toFixed(3).replace(/^0\./, '.'); }
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function chip(k, t, st, c) {
    var el = k.h('span', { class: 'p37-chip' + (st ? ' s-' + st : ''), text: t });
    if (c != null) { el.style.background = 'var(--' + PAL[c % 6] + '-soft)'; el.style.borderColor = 'var(--' + PAL[c % 6] + ')'; }
    return el;
  }
  function compFill(n, c) { var p = PAL[c % 6]; n.fill = 'var(--' + p + '-soft)'; n.stroke = 'var(--' + p + ')'; n.ink = 'var(--text)'; return n; }
  function rngOf(seed) {
    var t = seed >>> 0;
    return function () { t += 0x6D2B79F5; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- a small graph renderer: curved two-way arrows, edge labels you can tap, badges ----------
     o: { w, h, directed, r, label }
     draw({ nodes: [{ id, x, y, label, st, fill, stroke, ink, r, badge, sub }],
            edges: [{ a, b, st, label, click, curve, dash, color, mk, w, lt }] })
     On phones the drawing is squeezed sideways (x scaled) so the text stays the same size. */
  function net(k, o) {
    var id = 'p37m' + (++seq), R = o.r || 18;
    var sx = narrow() && o.squeeze !== false ? (o.nw || 360) / o.w : 1;
    var svg = k.s('svg', { viewBox: '0 0 ' + Math.round(o.w * sx) + ' ' + o.h, role: 'img', 'aria-label': o.label || 'graph' });
    var defs = k.s('defs'), mk = { idle: 'var(--svg-stroke)' };
    STATES.forEach(function (st) { mk[st] = 'var(--v-' + st + ')'; });
    PAL.forEach(function (c, i) { mk['c' + i] = 'var(--' + c + ')'; });
    Object.keys(mk).forEach(function (name) {
      defs.appendChild(k.s('marker', { id: id + name, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
        k.s('path', { d: 'M0,0 L10,5 L0,10 z', style: { fill: mk[name] } })));
    });
    svg.appendChild(defs);
    var gE = k.s('g'), gL = k.s('g'), gN = k.s('g'), gB = k.s('g');
    [gE, gL, gN, gB].forEach(function (g) { svg.appendChild(g); });
    var nodeFn = null, edgeFn = null;
    function X(x) { return x * sx; }
    function draw(spec) {
      gE.textContent = ''; gL.textContent = ''; gN.textContent = ''; gB.textContent = '';
      var P = {}, has = {};
      spec.nodes.forEach(function (n) { P[n.id] = n; });
      spec.edges.forEach(function (e) { has[e.a + '>' + e.b] = 1; });
      spec.edges.forEach(function (e, idx) {
        var A = P[e.a], B = P[e.b]; if (!A || !B || e.a === e.b) return;
        var ax = X(A.x), ay = A.y, bx = X(B.x), by = B.y;
        var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
        var c = e.curve != null ? e.curve : (o.directed && has[e.b + '>' + e.a] ? 15 : 0);
        var th = Math.atan2(2 * c, d), cs = Math.cos(th), sn = Math.sin(th);
        var ra = A.r || R, rb = (B.r || R) + (o.directed ? 2 : 0);
        var x1 = ax + ra * (cs * ux + sn * nx), y1 = ay + ra * (cs * uy + sn * ny);
        var x2 = bx + rb * (-cs * ux + sn * nx), y2 = by + rb * (-cs * uy + sn * ny);
        var cx = (ax + bx) / 2 + c * nx, cy = (ay + by) / 2 + c * ny;
        var st = e.st || 'idle';
        var path = k.s('path', {
          class: 'g-edge' + (st !== 'idle' ? ' s-' + st : '') + (e.dash ? ' p37-dash' : ''),
          d: c ? 'M' + x1 + ',' + y1 + ' Q' + cx + ',' + cy + ' ' + x2 + ',' + y2 : 'M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2,
          'marker-end': o.directed && !e.noArrow ? 'url(#' + id + (e.mk || (mk[st] ? st : 'idle')) + ')' : null
        });
        if (e.color) path.style.stroke = e.color;
        if (e.w) path.style.strokeWidth = e.w;
        gE.appendChild(path);
        if (e.label != null) {
          var t = e.lt == null ? 0.5 : e.lt, u = 1 - t;
          var lx = u * u * x1 + 2 * u * t * (c ? cx : (x1 + x2) / 2) + t * t * x2, ly = u * u * y1 + 2 * u * t * (c ? cy : (y1 + y2) / 2) + t * t * y2;
          if (e.click) {
            var s = String(e.label), bw = Math.max(26, s.length * 7.6 + 12);
            var g = k.s('g', { class: 'p37-elab', transform: 'translate(' + lx + ',' + ly + ')' }, k.s('rect', { x: -bw / 2, y: -11, width: bw, height: 22, rx: 7 }), k.s('text', { text: s }));
            g.addEventListener('click', function () { if (edgeFn) edgeFn(e, idx); });
            gL.appendChild(g);
          } else gL.appendChild(k.s('text', { class: 'g-wt p37-wt', x: lx, y: ly, text: e.label }));
        }
      });
      spec.nodes.forEach(function (n) {
        var rr = n.r || R, circ = k.s('circle', { r: rr }), txt = k.s('text', { text: n.label != null ? n.label : n.id });
        if (n.fill) circ.style.fill = n.fill;
        if (n.stroke) circ.style.stroke = n.stroke;
        if (n.ink) txt.style.fill = n.ink;
        var g = k.s('g', { class: 'g-node' + (n.st ? ' s-' + n.st : '') + (nodeFn ? ' click' : ''), transform: 'translate(' + X(n.x) + ',' + n.y + ')' }, circ, txt);
        g.addEventListener('click', function () { if (nodeFn) nodeFn(n.id); });
        gN.appendChild(g);
        if (n.badge != null) {
          var t = String(n.badge), w = Math.max(24, t.length * 7.6 + 10), by = n.badgeBelow ? n.y + rr + 13 : n.y - rr - 13, bx = X(n.x);
          if (n.badgeSide) { by = n.y; bx += n.badgeSide * (rr + w / 2 + 4); }
          gB.appendChild(k.s('g', { class: 'p37-badge', transform: 'translate(' + bx + ',' + by + ')' }, k.s('rect', { x: -w / 2, y: -10, width: w, height: 20, rx: 10 }), k.s('text', { text: t })));
        }
        if (n.sub != null) gB.appendChild(k.s('text', { class: 'p37-sub', x: X(n.x), y: n.y + rr + 13, text: n.sub }));
      });
    }
    return { el: svg, draw: draw, X: X, onNode: function (fn) { nodeFn = fn; }, onEdge: function (fn) { edgeFn = fn; } };
  }

  /* tap one node, then another, to add or remove the edge between them */
  function picker(onPair, redraw) {
    var api = { sel: null };
    api.tap = function (i) {
      if (api.sel == null) { api.sel = i; redraw(); return; }
      var a = api.sel; api.sel = null;
      if (a === i) { redraw(); return; }
      onPair(a, i);
    };
    return api;
  }
  function toggleEdge(list, a, b, max) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === a && list[i][1] === b) { list.splice(i, 1); return true; }
    if (list.length >= max) return false;
    list.push([a, b]); return true;
  }

  /* ==================================================================
     1. Tarjan's strongly connected components
     ================================================================== */
  var TARJAN = [
    'void dfs(int v) {',
    '  disc[v] = low[v] = ++time;',
    '  stack.push(v); onStack[v] = true;',
    '  for (int w : adj[v]) {',
    '    if (disc[w] == 0) {',
    '      dfs(w);',
    '      low[v] = min(low[v], low[w]);',
    '    } else if (onStack[w]) {',
    '      low[v] = min(low[v], disc[w]);',
    '    }',
    '  }',
    '  if (low[v] == disc[v])',
    '    pop down to v: one SCC',
    '}'].join('\n');

  DSA.viz('p37-scc', function (body, k) {
    css();
    var POS = [[50, 62], [160, 42], [270, 62], [390, 52], [60, 192], [170, 202], [280, 192], [390, 202]];
    var PRE = { build: 'AB BC CA CD BF AE EF FE FG GH HG DH', ring: 'AB BC CD DH HG GF FE EA BF', dag: 'AB BC CD AE EF FG GH BF CG' };
    function parse(s) { return s.split(' ').map(function (p) { return [p.charCodeAt(0) - 65, p.charCodeAt(1) - 65]; }); }
    var edges = parse(PRE.build);
    var g = net(k, { w: 440, h: 246, directed: true, label: 'A directed graph; each strongly connected component gets its own colour when Tarjan finds it' });
    var pick = picker(function (a, b) { toggleEdge(edges, a, b, 22); seg.set(null); rebuild(); }, function () { player.go(player.i); });
    g.onNode(pick.tap);
    var seg = k.seg([['build', 'Build graph'], ['ring', 'One big cycle'], ['dag', 'No cycles']], 'build', function (v) { edges = parse(PRE[v]); pick.sel = null; rebuild(); }, { name: 'Graph',
      help: 'Loads a graph and replays Tarjan on it. <b>Build graph</b> ends with 4 components. <b>One big cycle</b> lets every node reach every other, so one component holds all 8. <b>No cycles</b> gives 8 components of one node each, because no node can get back to itself.' });
    body.appendChild(k.tools(seg, k.button('Clear', function () { edges = []; seg.set(null); pick.sel = null; rebuild(); })));
    k.explain('Tap two nodes', 'Tap one node, then another, to add that arrow, or remove it if it is there. Adding an arrow that closes a loop merges every component on the loop into one.');
    var stackEl = k.h('div', { class: 'p37-chips' }), compEl = k.h('div', { class: 'p37-chips' }), vars = k.vars(), code = k.code(TARJAN);
    body.appendChild(k.split(k.stage(g.el, stackEl, compEl, vars.el), code.el));
    body.appendChild(k.legend([['active', 'node being searched'], ['frontier', 'on the stack, group not closed'], ['compare', 'arrow being looked at']]));

    function run() {
      var n = 8, adj = [], fr = [], disc = [], low = [], on = [], st = [], comp = [], comps = [], time = 0, tree = {};
      for (var i = 0; i < n; i++) { adj.push([]); disc.push(0); low.push(0); on.push(false); comp.push(-1); }
      edges.forEach(function (e) { adj[e[0]].push(e[1]); });
      adj.forEach(function (a) { a.sort(function (x, y) { return x - y; }); });
      function snap(v, edge, line, nt) {
        fr.push({ disc: disc.slice(), low: low.slice(), on: on.slice(), st: st.slice(), comp: comp.slice(), comps: comps.map(function (c) { return c.slice(); }), v: v, edge: edge, tree: Object.assign({}, tree), line: line, note: nt, time: time });
      }
      function dfs(v) {
        disc[v] = low[v] = ++time; st.push(v); on[v] = true;
        snap(v, null, [2, 3], 'Visit <b>' + L(v) + '</b>. It is discovered ' + (time === 1 ? 'first' : 'as number ' + time) + ', so disc = low = ' + time + '. Push it on the stack: it stays there until its component is complete.');
        adj[v].forEach(function (w) {
          if (!disc[w]) {
            tree[v + '>' + w] = 1;
            snap(v, [v, w], [5, 6], L(v) + ' → ' + L(w) + ': <b>' + L(w) + '</b> has not been seen, so the search goes deeper into it.');
            dfs(w);
            var old = low[v]; low[v] = Math.min(low[v], low[w]);
            snap(v, [v, w], 7, 'Back at ' + L(v) + ' from ' + L(w) + '. low[' + L(w) + '] = ' + low[w] + (low[v] < old ? ', lower than ' + old + ', so low[' + L(v) + '] drops to <b>' + low[v] + '</b>: through ' + L(w) + ', ' + L(v) + ' can get back to an older node.' : ', not lower than low[' + L(v) + '] = ' + low[v] + ', so nothing changes.'));
          } else if (on[w]) {
            var o2 = low[v]; low[v] = Math.min(low[v], disc[w]);
            snap(v, [v, w], [8, 9], L(v) + ' → ' + L(w) + ': ' + L(w) + ' is still on the stack, so this arrow closes a cycle back into the open group. ' + (low[v] < o2 ? 'low[' + L(v) + '] drops to disc[' + L(w) + '] = <b>' + disc[w] + '</b>.' : 'low[' + L(v) + '] is already ' + low[v] + ', so no change.'));
          } else {
            snap(v, [v, w], 4, L(v) + ' → ' + L(w) + ': ' + L(w) + ' already sits in a finished component. Nothing there can reach back to ' + L(v) + ', or it would not be finished, so the arrow is skipped.');
          }
        });
        if (low[v] === disc[v]) {
          var c = [], w;
          do { w = st.pop(); on[w] = false; comp[w] = comps.length; c.push(w); } while (w !== v);
          comps.push(c);
          snap(v, null, [12, 13], 'low[' + L(v) + '] = disc[' + L(v) + '] = ' + disc[v] + ': nothing below ' + L(v) + ' reaches above it, so ' + L(v) + ' is the first node of a component. Pop the stack down to ' + L(v) + ': <b>{' + c.slice().reverse().map(L).join(', ') + '}</b> is component ' + comps.length + '.');
        } else snap(v, null, 12, L(v) + ' is finished, but low[' + L(v) + '] = ' + low[v] + ' is less than disc[' + L(v) + '] = ' + disc[v] + '. ' + L(v) + ' reaches an older node, so it belongs to a group that started earlier and stays on the stack.');
      }
      snap(-1, null, null, 'Each node will get two numbers, shown as disc/low. <b>disc</b> is when the search first reached it. <b>low</b> is the oldest disc it can reach back to through nodes still on the stack. The search starts at A.');
      for (var v = 0; v < n; v++) if (!disc[v]) {
        if (v) snap(-1, null, null, 'Every node reachable so far is in a component. <b>' + L(v) + '</b> has not been visited, so a new search starts there.');
        dfs(v);
      }
      var big = comps.filter(function (c) { return c.length > 1; }).length;
      snap(-1, null, null, '<b>' + comps.length + ' components</b>' + (big ? ', ' + big + ' of them with a cycle inside' : ', all single nodes: the graph has no cycles') + '. Tarjan finishes the components in reverse topological order: component 1 has no arrows into a later one, so a build tool could compile them in the order found. Each node and arrow was handled once: O(V + E).');
      return fr;
    }
    function draw(f) {
      var nodes = POS.map(function (p, i) {
        var n = { id: i, x: p[0], y: p[1], label: L(i) };
        if (f.comp[i] >= 0) compFill(n, f.comp[i]);
        else if (i === f.v) n.st = 'active';
        else if (f.on[i]) n.st = 'frontier';
        if (f.disc[i]) n.badge = f.disc[i] + '/' + f.low[i];
        if (i >= 4) n.badgeBelow = true;
        if (pick.sel === i) n.st = 'compare';
        return n;
      });
      var es = edges.map(function (e) {
        var o = { a: e[0], b: e[1] }, ca = f.comp[e[0]], cb = f.comp[e[1]];
        if (f.edge && f.edge[0] === e[0] && f.edge[1] === e[1]) o.st = 'compare';
        else if (ca >= 0 && ca === cb) { o.st = 'done'; o.color = 'var(--' + PAL[ca % 6] + ')'; o.mk = 'c' + (ca % 6); }
        else if (f.tree[e[0] + '>' + e[1]] && f.on[e[1]]) o.st = 'frontier';
        return o;
      });
      g.draw({ nodes: nodes, edges: es });
      stackEl.textContent = ''; compEl.textContent = '';
      stackEl.appendChild(k.h('span', { class: 'k', text: 'Stack, bottom to top' }));
      if (!f.st.length) stackEl.appendChild(k.h('span', { class: 'muted small', text: 'empty' }));
      f.st.forEach(function (v) { stackEl.appendChild(chip(k, L(v), v === f.v ? 'active' : 'frontier')); });
      compEl.appendChild(k.h('span', { class: 'k', text: 'Components found' }));
      f.comps.forEach(function (c, i) { compEl.appendChild(chip(k, '{' + c.slice().reverse().map(L).join(',') + '}', null, i)); });
      vars.set({ time: f.time, components: f.comps.length, arrows: edges.length });
      code.line(f.line);
    }
    var player = k.player({ frames: run(), draw: draw, interval: 1300 });
    function rebuild() { player.set(run()); }
  });

  /* ==================================================================
     2. Edmonds-Karp max flow
     ================================================================== */
  DSA.viz('p37-flow', function (body, k) {
    css();
    var NAMES = ['s', 'a', 'b', 'c', 'd', 't'];
    var POS = [[30, 140], [150, 52], [150, 228], [290, 52], [290, 228], [410, 140]];
    var PRE = {
      pipes: [[0, 1, 6], [0, 2, 7], [1, 3, 4], [1, 2, 2], [2, 4, 6], [3, 5, 5], [4, 3, 3], [4, 5, 4]],
      undo: [[0, 1, 1], [0, 2, 1], [1, 4, 1], [1, 3, 1], [2, 4, 1], [3, 5, 1], [4, 5, 1]]
    };
    var edges = PRE.pipes.map(function (e) { return e.slice(); }), view = 'flow';
    var g = net(k, { w: 440, h: 270, directed: true, label: 'A flow network from s to t; each pipe shows flow over capacity' });
    var seg = k.seg([['pipes', 'Pipes'], ['undo', 'Needs an undo']], 'pipes', function (v) { edges = PRE[v].map(function (e) { return e.slice(); }); rebuild(); }, { name: 'Network',
      help: '<b>Pipes</b> reaches a flow of 9 in 3 rounds. In <b>Needs an undo</b> the first path s → a → d → t blocks the only other route, so round 2 runs backwards along d → a and moves that unit elsewhere; without that undo the answer would stop at 1 instead of 2.' });
    var vseg = k.seg([['flow', 'Flow / capacity'], ['res', 'Residual graph']], 'flow', function (v) { view = v; player.go(player.i); }, { name: 'View',
      help: '<b>Flow / capacity</b> shows what each pipe carries. <b>Residual graph</b> shows the room left in each direction: a pipe carrying flow also offers that much room backwards, which is how a later path can undo an earlier choice.' });
    body.appendChild(k.tools(seg, vseg));
    k.explain('Tap a capacity', 'Raises that pipe\'s capacity by 1 (after 9 it wraps to 1) and replays the search. Raising a pipe outside the min cut (the red edges) leaves the maximum flow unchanged; raising a cut edge can raise it.');
    var vars = k.vars();
    body.appendChild(k.stage(g.el, vars.el));
    body.appendChild(k.legend([['path', 'augmenting path'], ['compare', 'flow being undone'], ['done', 'full pipe'], ['bad', 'min-cut edge']]));
    g.onEdge(function (e) {
      if (e.ix == null) return;
      edges[e.ix][2] = edges[e.ix][2] % 9 + 1; seg.set(null); rebuild();
    });

    function run() {
      var n = 6, E = edges.map(function (e) { return { u: e[0], v: e[1], cap: e[2], f: 0 }; }), adj = [], fr = [], total = 0, round = 0;
      for (var i = 0; i < n; i++) adj.push([]);
      E.forEach(function (e, ix) { adj[e.u].push({ to: e.v, e: ix, fwd: true }); adj[e.v].push({ to: e.u, e: ix, fwd: false }); });
      function res(a) { var e = E[a.e]; return a.fwd ? e.cap - e.f : e.f; }
      function snap(x) { fr.push(Object.assign({ f: E.map(function (e) { return e.f; }), total: total, round: round }, x)); }
      function nm(a, from) { return NAMES[from] + ' → ' + NAMES[a.to]; }
      snap({ note: 'Every pipe starts empty: <b>0</b> over its capacity. Edmonds-Karp repeats one step: find the <b>shortest</b> path from s to t (by breadth-first search) that still has room on every edge, then push as much as the tightest edge allows.' });
      for (var guard = 0; guard < 40; guard++) {
        var par = []; for (i = 0; i < n; i++) par.push(null);
        par[0] = { root: true }; var q = [0];
        while (q.length && !par[5]) {
          var u = q.shift();
          adj[u].forEach(function (a) { if (!par[a.to] && res(a) > 0) { par[a.to] = { from: u, a: a }; q.push(a.to); } });
        }
        if (!par[5]) {
          var reach = par.map(function (p) { return !!p; });
          var cut = [], capSum = 0;
          E.forEach(function (e, ix) { if (reach[e.u] && !reach[e.v]) { cut.push(ix); capSum += e.cap; } });
          var side = NAMES.filter(function (x, j) { return reach[j]; });
          snap({ reach: reach, cut: cut, note: 'Breadth-first search from s can no longer reach t: every route has a full pipe or no pipe. So the flow is maximum: <b>' + total + '</b>. The nodes s still reaches, {' + side.join(', ') + '}, form one side of a cut. The edges leaving that side' + (cut.length ? ' (' + cut.map(function (ix) { return NAMES[E[ix].u] + '→' + NAMES[E[ix].v] + ' ' + E[ix].cap; }).join(', ') + ')' : '') + ' are all full, and their capacities add up to <b>' + capSum + '</b>, the same number. That is the max-flow min-cut theorem.' });
          break;
        }
        var arcs = [], x = 5;
        while (x !== 0) { arcs.unshift({ from: par[x].from, a: par[x].a }); x = par[x].from; }
        var rooms = arcs.map(function (p) { return res(p.a); }), b = Math.min.apply(null, rooms);
        var back = arcs.filter(function (p) { return !p.a.fwd; });
        round++;
        var route = 's' + arcs.map(function (p) { return ' → ' + NAMES[p.a.to]; }).join('');
        snap({ arcs: arcs, note: 'Round ' + round + ': the shortest path with room left is <b>' + route + '</b> (' + arcs.length + ' edges). Room along it: ' + rooms.join(', ') + '. The smallest, <b>' + b + '</b>, is the bottleneck.' + (back.length ? ' The step ' + back.map(function (p) { return nm(p.a, p.from); }).join(', ') + ' runs <b>backwards</b> along a pipe that already carries flow: it cancels some of that earlier flow and sends it another way.' : '') });
        arcs.forEach(function (p) { E[p.a.e].f += p.a.fwd ? b : -b; });
        total += b;
        var full = E.filter(function (e) { return e.f === e.cap; }).map(function (e) { return NAMES[e.u] + '→' + NAMES[e.v]; });
        snap({ arcs: arcs, pushed: b, note: 'Push ' + b + ' along the path: forward pipes carry ' + b + ' more' + (back.length ? ', and the backward step removes ' + b + ' from the pipe it undoes' : '') + '. Total flow out of s is now <b>' + total + '</b>. Full pipes: ' + (full.join(', ') || 'none') + '. In the residual view, each full pipe has room only backwards.' });
      }
      return fr;
    }
    function draw(f) {
      var onPath = {}, hot = {};
      (f.arcs || []).forEach(function (p) { onPath[p.a.e + (p.a.fwd ? 'f' : 'b')] = 1; hot[p.from] = 1; hot[p.a.to] = 1; });
      var nodes = POS.map(function (p, i) {
        var n = { id: i, x: p[0], y: p[1], label: NAMES[i] };
        if (f.reach) n.st = f.reach[i] ? 'frontier' : null;
        else if (hot[i]) n.st = 'active';
        if (i === 0) n.sub = 'source'; if (i === 5) n.sub = 'sink';
        return n;
      });
      var es = [];
      edges.forEach(function (e, ix) {
        var fl = f.f[ix], cap = e[2];
        if (view === 'flow') {
          var o = { a: e[0], b: e[1], label: fl + '/' + cap, click: true, ix: ix, w: 1.8 + 0.45 * fl };
          if (f.cut && f.cut.indexOf(ix) >= 0) o.st = 'bad';
          else if (onPath[ix + 'f']) o.st = 'path';
          else if (onPath[ix + 'b']) o.st = 'compare';
          else if (fl === cap) o.st = 'done';
          es.push(o);
        } else {
          if (cap - fl > 0) es.push({ a: e[0], b: e[1], label: cap - fl, st: onPath[ix + 'f'] ? 'path' : null, curve: fl > 0 ? 15 : 0 });
          if (fl > 0) es.push({ a: e[1], b: e[0], label: fl, dash: true, st: onPath[ix + 'b'] ? 'path' : null, curve: cap - fl > 0 ? 15 : 0 });
        }
      });
      g.draw({ nodes: nodes, edges: es });
      vars.set({ 'flow out of s': f.total, round: f.round, pushed: f.pushed || 0 });
    }
    var player = k.player({ frames: run(), draw: draw, interval: 1500 });
    function rebuild() { player.set(run()); }
  });

  /* ==================================================================
     3. Bipartite matching: riders to drivers
     ================================================================== */
  DSA.viz('p37-match', function (body, k) {
    css();
    var NR = 5, ND = 5;
    var DEF = [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [2, 4], [3, 2], [3, 3], [4, 3]];
    var edges = DEF.map(function (e) { return e.slice(); }), seed = 3;
    function rid(i) { return 'r' + i; } function did(i) { return 'd' + i; }
    var g = net(k, { w: 440, h: 262, label: 'Riders on the left, drivers on the right; a line means the driver can reach the rider in time' });
    var pick = { sel: null };
    g.onNode(function (id) {
      var side = id[0], i = +id.slice(1);
      if (pick.sel == null || pick.sel[0] === side) { pick.sel = pick.sel === id ? null : id; player.go(player.i); return; }
      var r = side === 'r' ? i : +pick.sel.slice(1), d = side === 'd' ? i : +pick.sel.slice(1);
      pick.sel = null; toggleEdge(edges, r, d, 20); rebuild();
    });
    body.appendChild(k.tools(
      k.button('Reset', function () { edges = DEF.map(function (e) { return e.slice(); }); pick.sel = null; rebuild(); }),
      k.button('Random', function () {
        var r = rngOf(++seed * 131); edges = [];
        for (var a = 0; a < NR; a++) for (var b = 0; b < ND; b++) if (r() < 0.33) edges.push([a, b]);
        pick.sel = null; rebuild();
      }),
      k.button('Clear', function () { edges = []; pick.sel = null; rebuild(); })));
    k.explain('Tap a rider, then a driver', 'Adds a line between them, or removes it. A rider with a single line competes for that one driver; when a path runs through a matched pair, the earlier rider is moved to another driver so both get one.');
    var vars = k.vars();
    body.appendChild(k.stage(g.el, vars.el));
    body.appendChild(k.legend([['done', 'matched pair'], ['path', 'path being tried'], ['active', 'rider looking'], ['bad', 'left without a driver']]));

    function run() {
      var adj = [], mD = [], fr = [], path = [];
      for (var i = 0; i < NR; i++) adj.push([]);
      for (i = 0; i < ND; i++) mD.push(-1);
      edges.forEach(function (e) { adj[e[0]].push(e[1]); });
      adj.forEach(function (a) { a.sort(function (x, y) { return x - y; }); });
      function size() { return mD.filter(function (x) { return x >= 0; }).length; }
      function snap(x) { fr.push(Object.assign({ mD: mD.slice(), path: path.slice(), cur: -1, size: size() }, x)); }
      snap({ note: 'Each line joins a rider to a driver who can reach them in time. The goal: pair as many riders as possible, each driver with at most one rider. Riders are served in order 1 to 5, and a new rider may <b>bump</b> an earlier one to a different driver.' });
      for (var r = 0; r < NR; r++) {
        var seen = [];
        snap({ cur: r, note: '<b>Rider ' + (r + 1) + '</b> looks for a driver' + (adj[r].length ? ' among ' + adj[r].map(L).join(', ') + '.' : ', but no driver can reach them.') });
        var ok = (function tryR(x) {
          for (var j = 0; j < adj[x].length; j++) {
            var d = adj[x][j];
            if (seen[d]) continue;
            seen[d] = true; path.push([x, d]);
            if (mD[d] < 0) {
              snap({ cur: r, found: d, note: 'Driver <b>' + L(d) + '</b> is free. ' + (path.length > 1 ? 'That completes an <b>augmenting path</b>: it starts at a free rider, ends at a free driver, and alternates between unused and used pairs. Flip every pair along it.' : 'Pair them.') });
              mD[d] = x; path.pop(); return true;
            }
            var y = mD[d];
            snap({ cur: r, note: 'Driver ' + L(d) + ' is taken by rider ' + (y + 1) + '. Can rider ' + (y + 1) + ' move to another driver, so ' + L(d) + ' frees up for rider ' + (x + 1) + '?' });
            path.push([y, d]);
            if (tryR(y)) { mD[d] = x; path.pop(); path.pop(); return true; }
            path.pop(); path.pop();
            snap({ cur: r, note: 'Rider ' + (y + 1) + ' has nowhere else to go, so driver ' + L(d) + ' stays with them.' });
          }
          return false;
        })(r);
        path = [];
        snap({ cur: r, failed: !ok, note: ok ? 'Rider ' + (r + 1) + ' is placed. Matched pairs: <b>' + size() + '</b>. Each success adds exactly one pair, because a path that starts and ends at free nodes has one more unused edge than used ones.' : 'No augmenting path starts at rider ' + (r + 1) + ', so they stay unmatched. Later riders cannot change that, so the search never comes back to them.' });
      }
      var lost = [];
      for (r = 0; r < NR; r++) if (mD.indexOf(r) < 0) lost.push(r + 1);
      snap({ final: true, note: 'Done: <b>' + size() + ' of ' + NR + '</b> riders matched' + (lost.length ? '; rider ' + lost.join(', ') + ' cannot be served without leaving someone else out' : '') + '. This is the same as max flow with a source wired to every rider and every driver wired to a sink, all capacities 1. Each search costs O(E), so the whole run is O(V × E).' });
      return fr;
    }
    function draw(f) {
      var onP = {}, inP = {};
      f.path.forEach(function (p) { onP[p[0] + '-' + p[1]] = 1; inP[rid(p[0])] = 1; inP[did(p[1])] = 1; });
      var nodes = [];
      for (var i = 0; i < NR; i++) {
        var n = { id: rid(i), x: 70, y: 32 + i * 50, label: String(i + 1) };
        if (f.final && f.mD.indexOf(i) < 0) n.st = 'bad';
        else if (i === f.cur) n.st = f.failed ? 'bad' : 'active';
        else if (inP[rid(i)]) n.st = 'compare';
        if (pick.sel === rid(i)) n.st = 'compare';
        nodes.push(n);
      }
      for (i = 0; i < ND; i++) {
        var m = { id: did(i), x: 370, y: 32 + i * 50, label: L(i) };
        if (f.found === i) m.st = 'path'; else if (inP[did(i)]) m.st = 'compare';
        if (pick.sel === did(i)) m.st = 'compare';
        nodes.push(m);
      }
      var es = edges.map(function (e) {
        var o = { a: rid(e[0]), b: did(e[1]) };
        if (onP[e[0] + '-' + e[1]]) o.st = 'path';
        else if (f.mD[e[1]] === e[0]) o.st = 'done';
        return o;
      });
      g.draw({ nodes: nodes, edges: es });
      vars.set({ 'matched pairs': f.size, riders: NR, drivers: ND, lines: edges.length });
    }
    var player = k.player({ frames: run(), draw: draw, interval: 1300 });
    function rebuild() { player.set(run()); }
  });

  /* ==================================================================
     4. PageRank by power iteration
     ================================================================== */
  var HEX = [[220, 58], [318, 106], [318, 202], [220, 250], [122, 202], [122, 106]];
  var WEB = 'AB AC BC BF CA DC DF ED EC';
  function parse6(s) { return s ? s.split(' ').map(function (p) { return [p.charCodeAt(0) - 65, p.charCodeAt(1) - 65]; }) : []; }
  function pagerank(n, edges, d, spread, iters, each) {
    var adj = [], out = [], pr = [];
    for (var i = 0; i < n; i++) { adj.push([]); out.push(0); pr.push(1 / n); }
    edges.forEach(function (e) { adj[e[0]].push(e[1]); out[e[0]]++; });
    for (var it = 1; it <= iters; it++) {
      var nx = [], dang = 0;
      for (i = 0; i < n; i++) nx.push((1 - d) / n);
      for (var u = 0; u < n; u++) {
        if (!out[u]) { dang += pr[u]; continue; }
        for (var j = 0; j < adj[u].length; j++) nx[adj[u][j]] += d * pr[u] / out[u];
      }
      if (spread) for (i = 0; i < n; i++) nx[i] += d * dang / n;
      var ch = 0; for (i = 0; i < n; i++) ch += Math.abs(nx[i] - pr[i]);
      var prev = pr; pr = nx;
      if (each && each(it, pr, prev, ch, dang, adj, out) === false) break;
    }
    return pr;
  }

  DSA.viz('p37-pagerank', function (body, k) {
    css();
    var PRE = { web: WEB, farm: 'AB BC CA DF EF FD FE', ring: 'AB BC CD DE EF FA' };
    var edges = parse6(WEB), d = 0.85, spread = true;
    var g = net(k, { w: 440, h: 304, directed: true, label: 'Six pages; circle size and badge show each page\'s PageRank' });
    var pick = picker(function (a, b) { toggleEdge(edges, a, b, 20); seg.set(null); rebuild(); }, function () { player.go(player.i); });
    g.onNode(pick.tap);
    var seg = k.seg([['web', 'Small web'], ['farm', 'Link farm'], ['ring', 'Ring']], 'web', function (v) { edges = parse6(PRE[v]); pick.sel = null; rebuild(); }, { name: 'Graph',
      help: '<b>Small web</b> settles in 12 rounds. <b>Link farm</b>: D, E and F link only to each other, so rank flows in and never out, and it takes 41 rounds to settle. <b>Ring</b>: every page has one link in and one out, so all stay at 1/6 from the first round.' });
    var dseg = k.seg([['spread', 'Dangling: spread evenly'], ['drop', 'Dangling: drop']], 'spread', function (v) { spread = v === 'spread'; rebuild(); }, { name: 'Dangling pages',
      help: 'What happens to the rank of a page with no links out (F in the small web). <b>Spread evenly</b> shares it among all pages, so "total rank" stays 1. <b>Drop</b> loses it each round, and on the small web the total sinks to about 0.55.' });
    var sl = k.slider({ label: 'Damping d', name: 'Damping d', min: 50, max: 99, value: 85, width: 160, fmt: function (v) { return (v / 100).toFixed(2); }, on: function (v) { d = v / 100; rebuild(); },
      help: 'The chance the surfer follows a link rather than jumping to a random page. Raise it and the run needs more rounds (7 at 0.50, 12 at 0.85, 16 at 0.99 on the small web), because each round shrinks the error by a factor of about d.' });
    k.explain('Tap two pages', 'Tap one page, then another, to add that link, or remove it. A page gains rank when a high-ranked page links to it, and loses rank when the pages linking to it spread their votes over more links.');
    body.appendChild(k.tools(seg, dseg));
    body.appendChild(k.tools(sl));
    var vars = k.vars();
    body.appendChild(k.stage(g.el, vars.el));
    body.appendChild(k.legend([['active', 'highest rank now'], ['compare', 'dangling page (no links out)']]));

    function run() {
      var n = 6, fr = [], init = []; for (var i = 0; i < n; i++) init.push(1 / n);
      var out = [0, 0, 0, 0, 0, 0]; edges.forEach(function (e) { out[e[0]]++; });
      var dang = []; out.forEach(function (o, i) { if (!o) dang.push(L(i)); });
      fr.push({ pr: init, it: 0, ch: 1, note: 'Start: each of the 6 pages gets rank 1/6 ≈ ' + f3(1 / 6) + '. Each round, a page keeps (1 − d)/N = ' + f3((1 - d) / n) + ' for the random jumps, and splits d = ' + d.toFixed(2) + ' of its rank equally among the pages it links to.' + (dang.length ? ' ' + dang.join(', ') + ' links nowhere: a <b>dangling</b> page.' : '') });
      var done = false;
      pagerank(n, edges, d, spread, 80, function (it, pr, prev, ch, dm, adj) {
        var top = 0; for (var i = 1; i < n; i++) if (pr[i] > pr[top]) top = i;
        var from = []; for (var u = 0; u < n; u++) if (adj[u].indexOf(top) >= 0) from.push(L(u) + ' ' + f3(prev[u]) + '/' + adj[u].length);
        var sum = pr.reduce(function (a, b) { return a + b; }, 0);
        var conv = ch < 0.0005;
        var nt = 'Round ' + it + ': <b>' + L(top) + '</b> leads with ' + f3(pr[top]) + ' = ' + f3((1 - d) / n) + ' from random jumps' + (from.length ? ' + ' + d.toFixed(2) + ' × (' + from.join(' + ') + ')' : '') + (dm > 0 && spread ? ' + its share of the dangling rank' : '') + '. Total change this round: ' + ch.toFixed(4) + '.';
        if (dm > 0 && !spread) nt += ' Dropping dangling pages leaks rank: the total is now ' + sum.toFixed(3) + ', not 1.';
        if (conv) { nt += ' The change is below 0.0005, so stop: <b>' + it + ' rounds</b>. The error shrinks by about a factor of d each round, so values of d near 1 need many more.'; done = true; }
        fr.push({ pr: pr.slice(), it: it, ch: ch, sum: sum, note: nt });
        return !conv;
      });
      if (!done) fr[fr.length - 1].note += ' Not settled after 80 rounds: with d = ' + d.toFixed(2) + ' the error shrinks only slowly.';
      return fr;
    }
    function draw(f) {
      var out = [0, 0, 0, 0, 0, 0]; edges.forEach(function (e) { out[e[0]]++; });
      var top = 0; for (var i = 1; i < 6; i++) if (f.pr[i] > f.pr[top]) top = i;
      var nodes = HEX.map(function (p, i) {
        var n = { id: i, x: p[0], y: p[1], label: L(i), r: Math.round(11 + 30 * Math.sqrt(f.pr[i])), badge: f3(f.pr[i]) };
        if (i === 3) n.badgeBelow = true;
        if (i === 1 || i === 2) n.badgeSide = 1;
        if (i === 4 || i === 5) n.badgeSide = -1;
        if (!out[i]) n.st = 'compare';
        if (f.it && i === top) n.st = 'active';
        if (pick.sel === i) n.st = 'compare';
        return n;
      });
      var es = edges.map(function (e) { return { a: e[0], b: e[1], w: 1.2 + 18 * d * f.pr[e[0]] / out[e[0]] }; });
      g.draw({ nodes: nodes, edges: es });
      var sum = f.pr.reduce(function (a, b) { return a + b; }, 0);
      vars.set({ round: f.it, d: d.toFixed(2), 'total rank': sum.toFixed(3), change: f.it ? f.ch.toFixed(4) : '-' });
    }
    var player = k.player({ frames: run(), draw: draw, interval: 900 });
    function rebuild() { var fr = run(); player.set(fr); player.go(fr.length - 1); }
  });

  /* ==================================================================
     5. The random surfer, live
     ================================================================== */
  DSA.viz('p37-surfer', function (body, k) {
    css();
    var edges = parse6(WEB), n = 6, d = 0.85, speed = 'slow', running = false;
    var adj = [[], [], [], [], [], []]; edges.forEach(function (e) { adj[e[0]].push(e[1]); });
    var pr = pagerank(n, edges, d, true, 200);
    var g = net(k, { w: 440, h: 300, directed: true, label: 'The surfer hops between six pages' });
    var dot = k.s('circle', { class: 'p37-dot', r: 8 });
    g.el.appendChild(dot);
    var VW = narrow() ? 330 : 440, W = VW - 140;
    var bars = k.s('svg', { viewBox: '0 0 ' + VW + ' ' + (n * 24 + 10), role: 'img', 'aria-label': 'Share of visits per page, against its PageRank' });
    var bRun = k.button('Run', function () { running = !running; bRun.textContent = running ? 'Pause' : 'Run'; }, null,
      'Starts or pauses the surfer. Each hop rolls a number: below d = 0.85 it follows a random link, otherwise it jumps to a random page. From F, which has no links, it always jumps.');
    var sseg = k.seg([['slow', 'Step by step'], ['fast', 'Fast'], ['max', 'Very fast']], 'slow', function (v) { speed = v; }, { name: 'Speed',
      help: '<b>Step by step</b> lets you read each roll. <b>Very fast</b> makes 20,000 hops a second: after a few seconds each bar (share of visits) sits on its pink PageRank mark, because PageRank is exactly the long-run share of time spent on each page.' });
    body.appendChild(k.tools(bRun, k.button('Reset', reset), sseg));
    body.appendChild(k.stage(g.el, bars));
    body.appendChild(k.legend([['frontier', 'share of visits so far'], ['path', 'PageRank from power iteration']]));
    var out = note(k); body.appendChild(out);
    var cur, hops, visits, last, anim, rnd = rngOf(7), lastNote = '';
    function reset() { cur = 0; hops = 0; visits = [0, 0, 0, 0, 0, 0]; visits[0] = 1; anim = null; lastNote = 'The surfer starts on page A. Press Run.'; render(true); }
    function hop() {
      var from = cur, roll = rnd(), how;
      if (!adj[cur].length) { cur = Math.floor(rnd() * n); how = L(from) + ' has no links, so the surfer jumps to a random page: ' + L(cur) + '.'; }
      else if (roll < d) { cur = adj[cur][Math.floor(rnd() * adj[cur].length)]; how = 'Rolled ' + roll.toFixed(2) + ' < d = ' + d.toFixed(2) + ', so the surfer follows a random link from ' + L(from) + ' to ' + L(cur) + '.'; }
      else { cur = Math.floor(rnd() * n); how = 'Rolled ' + roll.toFixed(2) + ' ≥ d = ' + d.toFixed(2) + ', so the surfer gets bored and types a random address: ' + L(cur) + '.'; }
      hops++; visits[cur]++;
      lastNote = 'Hop ' + hops + ': ' + how;
      return from;
    }
    function render(graph) {
      if (graph) g.draw({ nodes: HEX.map(function (p, i) { return { id: i, x: p[0], y: p[1], label: L(i), r: 20, st: i === cur ? 'active' : (!adj[i].length ? 'compare' : null) }; }), edges: edges.map(function (e) { return { a: e[0], b: e[1] }; }) });
      bars.textContent = '';
      var total = hops + 1, maxErr = 0;
      for (var i = 0; i < n; i++) {
        var share = visits[i] / total, y = 6 + i * 24;
        maxErr = Math.max(maxErr, Math.abs(share - pr[i]));
        bars.appendChild(k.s('text', { class: 'p37-mono', x: 6, y: y + 13, text: L(i) }));
        bars.appendChild(k.s('rect', { class: 'p37-track', x: 24, y: y + 2, width: W, height: 16, rx: 4 }));
        bars.appendChild(k.s('rect', { class: 'p37-bar', x: 24, y: y + 2, width: Math.max(0, Math.min(1, share / 0.5)) * W, height: 16, rx: 4 }));
        var px = 24 + Math.min(1, pr[i] / 0.5) * W;
        bars.appendChild(k.s('path', { class: 'p37-bar pr', d: 'M' + px + ',' + y + ' V' + (y + 20) }));
        bars.appendChild(k.s('text', { class: 'p37-txt ink', x: W + 32, y: y + 14, text: f3(share) + ' / ' + f3(pr[i]) }));
      }
      out.firstChild.innerHTML = hops < 30 ? lastNote + ' Bars show the share of visits; the pink marks show PageRank.' :
        'After <b>' + hops.toLocaleString('en-US') + ' hops</b>, the share of time spent on each page is within <b>' + maxErr.toFixed(3) + '</b> of its PageRank. PageRank is exactly this long-run share: the chance the surfer is on a page at a random moment.';
    }
    function pos(i) { return { x: g.X(HEX[i][0]) + 15, y: HEX[i][1] - 15 }; }
    reset();
    var acc = 0;
    k.loop(function (dt) {
      if (!running) return;
      if (speed === 'slow') {
        if (!anim) { var from = hop(); anim = { a: from, b: cur, t: 0 }; render(false); }
        anim.t += dt / 650;
        var A = pos(anim.a), B = pos(anim.b), t = Math.min(1, anim.t), e = t * t * (3 - 2 * t);
        dot.setAttribute('cx', A.x + (B.x - A.x) * e); dot.setAttribute('cy', A.y + (B.y - A.y) * e);
        if (anim.t >= 1) { anim = null; render(true); }
        return;
      }
      acc += dt * (speed === 'fast' ? 0.2 : 20);
      var m = Math.floor(acc); acc -= m;
      for (var i = 0; i < m; i++) hop();
      var P = pos(cur); dot.setAttribute('cx', P.x); dot.setAttribute('cy', P.y);
      last = (last || 0) + dt;
      if (last > 120) { last = 0; render(true); }
    });
    var P0 = pos(0); dot.setAttribute('cx', P0.x); dot.setAttribute('cy', P0.y);
  });

  /* ==================================================================
     6. One-way BFS against bidirectional BFS
     ================================================================== */
  DSA.viz('p37-bidir', function (body, k) {
    css();
    var C = 21, Rw = 15, S = 7 * C + 5, T = 7 * C + 15, CELL = 20, OX = 10, OY = 6;
    var wall = {};
    [[2, 8], [3, 8], [4, 8], [10, 12], [11, 12], [12, 12]].forEach(function (p) { wall[p[0] * C + p[1]] = 1; });
    var mode = 'two';
    var svg = k.s('svg', { viewBox: '0 0 440 ' + (Rw * CELL + OY * 2), role: 'img', 'aria-label': 'A grid of streets; the search spreads from S, and in bidirectional mode also from T' });
    var seg = k.seg([['one', 'One-way BFS'], ['two', 'Bidirectional BFS']], mode, function (v) { mode = v; rebuild(true); }, { name: 'Search',
      help: '<b>One-way BFS</b> grows one disc from S until it touches T. <b>Bidirectional BFS</b> grows two discs, from S and from T, and stops when they meet; two discs of half the radius cover less area, so the chips show 121 cells against 174 for the same path of 10.' });
    body.appendChild(k.tools(seg, k.button('Clear', function () { wall = {}; rebuild(true); })));
    k.explain('Tap a cell', 'Builds a wall there, or removes it. Walls force a detour: both searches must spread around them, and the counts update at once.');
    var vars = k.vars();
    body.appendChild(k.stage(svg, vars.el));
    body.appendChild(k.legend([['frontier', 'reached from S'], ['compare', 'reached from T'], ['path', 'shortest path']]));
    var rects = [];
    for (var i = 0; i < C * Rw; i++) {
      (function (i) {
        var r = k.s('rect', { class: 'p37-cell e', x: OX + (i % C) * CELL, y: OY + Math.floor(i / C) * CELL, width: CELL, height: CELL, rx: 4 });
        r.addEventListener('click', function () { if (i === S || i === T) return; if (wall[i]) delete wall[i]; else wall[i] = 1; rebuild(true); });
        svg.appendChild(r); rects.push(r);
      })(i);
    }
    svg.appendChild(k.s('text', { class: 'p37-st', x: OX + (S % C) * CELL + CELL / 2, y: OY + Math.floor(S / C) * CELL + CELL / 2, text: 'S' }));
    svg.appendChild(k.s('text', { class: 'p37-st', x: OX + (T % C) * CELL + CELL / 2, y: OY + Math.floor(T / C) * CELL + CELL / 2, text: 'T' }));
    function nbrs(u) {
      var r = Math.floor(u / C), c = u % C, out = [];
      if (r > 0) out.push(u - C); if (c < C - 1) out.push(u + 1); if (r < Rw - 1) out.push(u + C); if (c > 0) out.push(u - 1);
      return out.filter(function (v) { return !wall[v]; });
    }
    function count(st) { var c = 0; for (var i = 0; i < st.length; i++) if (st[i]) c++; return c; }
    function oneWay() {
      var st = [], dist = [], par = [], fr = [], F = [S];
      for (var i = 0; i < C * Rw; i++) { st.push(''); dist.push(-1); }
      dist[S] = 0; st[S] = 'fn';
      fr.push({ st: st.slice(), note: 'One-way BFS starts at S and visits the grid in rings: all cells 1 step away, then 2 steps, and so on, until a ring touches T.' });
      while (F.length && dist[T] < 0) {
        var nx = [];
        st = st.map(function (x) { return x === 'fn' ? 'f' : x; });
        F.forEach(function (u) { nbrs(u).forEach(function (v) { if (dist[v] < 0) { dist[v] = dist[u] + 1; par[v] = u; nx.push(v); st[v] = 'fn'; } }); });
        F = nx;
        fr.push({ st: st.slice(), note: 'Ring ' + (F.length ? dist[F[0]] : '') + ': ' + nx.length + ' new cells. ' + count(st) + ' cells reached so far.' });
      }
      if (dist[T] >= 0) { for (var x = T; x !== S; x = par[x]) st[x] = 'p'; st[S] = 'p'; }
      return { fr: fr, st: st, len: dist[T], seen: count(st) };
    }
    function twoWay() {
      var st = [], dS = [], dT = [], pS = [], pT = [], fr = [], FS = [S], FT = [T], best = Infinity, meet = -1;
      for (var i = 0; i < C * Rw; i++) { st.push(''); dS.push(-1); dT.push(-1); }
      dS[S] = 0; dT[T] = 0; st[S] = 'fn'; st[T] = 'bn';
      fr.push({ st: st.slice(), note: 'Bidirectional BFS grows two searches: one from S and one from T. Each round it extends the <b>smaller</b> frontier by one ring, and it stops in the round the two touch.' });
      while (FS.length && FT.length && best === Infinity) {
        var fromS = FS.length <= FT.length, F = fromS ? FS : FT, d = fromS ? dS : dT, o = fromS ? dT : dS, p = fromS ? pS : pT, nx = [];
        st = st.map(function (x) { return x === 'fn' ? 'f' : x === 'bn' ? 'b' : x; });
        F.forEach(function (u) {
          nbrs(u).forEach(function (v) {
            if (d[v] >= 0) return;
            d[v] = d[u] + 1; p[v] = u; nx.push(v);
            if (o[v] >= 0) { if (d[v] + o[v] < best) { best = d[v] + o[v]; meet = v; } }
            else st[v] = fromS ? 'fn' : 'bn';
          });
        });
        if (fromS) FS = nx; else FT = nx;
        fr.push({ st: st.slice(), note: 'Extend the ' + (fromS ? 'S' : 'T') + ' side (its frontier was the smaller one): ' + nx.length + ' new cells. ' + count(st) + ' cells reached in total.' + (best < Infinity ? ' A new cell was already reached from the other side, so the searches have met.' : '') });
      }
      if (meet >= 0) { for (var x = meet; x !== S; x = pS[x]) st[x] = 'p'; for (x = meet; x !== T; x = pT[x]) st[x] = 'p'; st[S] = st[T] = 'p'; }
      return { fr: fr, st: st, len: best === Infinity ? -1 : best, seen: count(st) };
    }
    function rebuild(toEnd) {
      var A = oneWay(), B = twoWay(), M = mode === 'one' ? A : B, other = mode === 'one' ? B : A;
      var fr = M.fr.slice();
      var msg = M.len < 0 ? 'Walls cut T off from S: both searches run out of cells without meeting. Open a gap by tapping a wall.' :
        'Shortest path: <b>' + M.len + ' steps</b>. This search reached <b>' + M.seen + ' cells</b>; the ' + (mode === 'one' ? 'bidirectional' : 'one-way') + ' search reaches ' + other.seen + '. ' + (mode === 'two' ? 'Two discs of half the radius cover far less ground than one full disc.' : 'Switch to bidirectional to compare.');
      fr.push({ st: M.st, note: msg, end: true });
      vars.set({ 'one-way cells': A.seen, 'bidirectional cells': B.seen, 'path length': M.len < 0 ? 'none' : M.len });
      player.set(fr);
      if (toEnd) player.go(fr.length - 1);
    }
    function draw(f) { rects.forEach(function (r, i) { r.setAttribute('class', 'p37-cell ' + (wall[i] ? 'w' : (f.st[i] || 'e'))); }); }
    var player = k.player({ frames: [{ st: [], note: '' }], draw: draw, interval: 700 });
    rebuild(false);
  });

  /* ==================================================================
     7. Contraction hierarchies
     ================================================================== */
  DSA.viz('p37-ch', function (body, k) {
    css();
    var POS = [[36, 142], [120, 62], [220, 42], [320, 62], [404, 142], [320, 222], [220, 242], [120, 222], [220, 142]];
    var BASE = [[0, 1, 4], [1, 2, 3], [2, 3, 3], [3, 4, 4], [4, 5, 4], [5, 6, 3], [6, 7, 3], [7, 0, 4], [8, 1, 5], [8, 3, 5], [8, 5, 5], [8, 7, 5]];
    var N = 9, order = 'good', src = 4, dst = 7, nextPick = 's';
    var g = net(k, { w: 440, h: 290, label: 'A small road network with travel times; dashed lines are shortcuts added during contraction' });
    g.onNode(function (i) {
      if (nextPick === 's') { if (i === dst) return; src = i; nextPick = 't'; } else { if (i === src) return; dst = i; nextPick = 's'; }
      rebuild(true);
    });
    var seg = k.seg([['good', 'Order: fewest shortcuts first'], ['bad', 'Order: busiest junction first']], 'good', function (v) { order = v; rebuild(false); }, { name: 'Contraction order',
      help: 'Which node is removed first. <b>Fewest shortcuts first</b> removes quiet nodes early and needs 4 shortcuts. <b>Busiest junction first</b> removes the centre hub early, and every pair of its neighbours needs a shortcut, so it needs 7: a bigger graph to store and search.' });
    k.explain('Tap a node', 'Taps alternate: the first sets the start, the next the target. The query then searches upward only, from both ends, and the shortcuts carry it across the removed nodes.');
    body.appendChild(k.tools(seg));
    var vars = k.vars();
    body.appendChild(k.stage(g.el, vars.el));
    body.appendChild(k.legend([['active', 'node being removed'], ['frontier', 'search from start'], ['compare', 'search from target'], ['path', 'route and shortcuts']]));

    function dij(adj, s, ok) {
      var dist = [], doneN = [], c = 0;
      for (var i = 0; i < N; i++) { dist.push(Infinity); doneN.push(false); }
      dist[s] = 0;
      while (true) {
        var u = -1; for (i = 0; i < N; i++) if (!doneN[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
        if (u < 0) break;
        doneN[u] = true; c++;
        if (ok.stop === u) break;
        Object.keys(adj[u]).forEach(function (x) { x = +x; if (ok(x) && dist[u] + adj[u][x].w < dist[x]) dist[x] = dist[u] + adj[u][x].w; });
      }
      return { dist: dist, settled: c };
    }
    function build() {
      var adj = [], done = [], rank = [], sc = [], fr = [];
      for (var i = 0; i < N; i++) { adj.push({}); done.push(false); rank.push(-1); }
      BASE.forEach(function (e) { adj[e[0]][e[1]] = { w: e[2], via: -1 }; adj[e[1]][e[0]] = { w: e[2], via: -1 }; });
      function plan(v) {
        var nb = Object.keys(adj[v]).map(Number).filter(function (x) { return !done[x]; }), need = [];
        for (var a = 0; a < nb.length; a++) for (var b = a + 1; b < nb.length; b++) {
          var lim = adj[v][nb[a]].w + adj[v][nb[b]].w;
          var ok = function (x) { return !done[x] && x !== v; };
          var dd = dij(adj, nb[a], ok).dist[nb[b]];
          if (dd > lim) need.push([nb[a], nb[b], lim]);
        }
        return { nb: nb, need: need };
      }
      fr.push({ phase: 'pre', rank: rank.slice(), sc: [], note: 'Preprocessing removes the junctions one at a time, least important first. Removing a node must not make any shortest route longer, so when the only best route between two of its neighbours ran through it, a <b>shortcut</b> edge with the same total time is added.' });
      for (var step = 0; step < N; step++) {
        var best = -1, bp = null;
        for (var v = 0; v < N; v++) if (!done[v]) {
          var p = plan(v), score = order === 'good' ? p.need.length - p.nb.length : -p.nb.length;
          if (best < 0 || score < bp.score) { best = v; bp = { p: p, score: score }; }
        }
        v = best; p = bp.p;
        var added = p.need.map(function (s) { return [s[0], s[1], s[2], v]; });
        added.forEach(function (s) {
          adj[s[0]][s[1]] = { w: s[2], via: v }; adj[s[1]][s[0]] = { w: s[2], via: v }; sc.push(s);
        });
        done[v] = true; rank[v] = step + 1;
        fr.push({ phase: 'pre', cur: v, nb: p.nb, rank: rank.slice(), sc: sc.slice(), fresh: added, note: 'Remove <b>' + L(v) + '</b> (rank ' + (step + 1) + '). Its remaining neighbours: ' + (p.nb.map(L).join(', ') || 'none') + '. ' + (added.length ? 'For ' + added.map(function (s) { return L(s[0]) + '–' + L(s[1]); }).join(', ') + ' the best route went through ' + L(v) + ', so add ' + (added.length === 1 ? 'a shortcut' : added.length + ' shortcuts') + ' (' + added.map(function (s) { return L(s[0]) + '–' + L(s[1]) + ' = ' + s[2]; }).join(', ') + ').' : 'Every pair already has another route that is just as fast (a <dfn>witness</dfn> path), so no shortcut is needed.') });
      }
      return { adj: adj, rank: rank, sc: sc, fr: fr };
    }
    function query(H) {
      var adj = H.adj, rank = H.rank, fr = [];
      var dF = [], dB = [], pF = [], pB = [], sF = [], sB = [], best = Infinity, meet = -1, settled = 0;
      for (var i = 0; i < N; i++) { dF.push(Infinity); dB.push(Infinity); sF.push(false); sB.push(false); }
      dF[src] = 0; dB[dst] = 0;
      function minOf(d, s) { var u = -1; for (var i = 0; i < N; i++) if (!s[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i; return u; }
      fr.push({ phase: 'q', sF: sF.slice(), sB: sB.slice(), note: 'Query from <b>' + L(src) + '</b> to <b>' + L(dst) + '</b>. Run Dijkstra from both ends, but each search may only use edges that lead to a node of <b>higher rank</b>. Both climb towards the most important junctions and meet near the top.' });
      for (var guard = 0; guard < 40; guard++) {
        var uF = minOf(dF, sF), uB = minOf(dB, sB);
        var okF = uF >= 0 && dF[uF] < best, okB = uB >= 0 && dB[uB] < best;
        if (!okF && !okB) break;
        var fwd = okF && (!okB || dF[uF] <= dB[uB]), u = fwd ? uF : uB, d = fwd ? dF : dB, o = fwd ? dB : dF, p = fwd ? pF : pB;
        (fwd ? sF : sB)[u] = true; settled++;
        var up = [];
        Object.keys(adj[u]).forEach(function (x) {
          x = +x; if (rank[x] <= rank[u]) return;
          up.push(L(x));
          if (d[u] + adj[u][x].w < d[x]) { d[x] = d[u] + adj[u][x].w; p[x] = u; }
          if (o[x] < Infinity && d[x] + o[x] < best) { best = d[x] + o[x]; meet = x; }
        });
        if (o[u] < Infinity && d[u] + o[u] < best) { best = d[u] + o[u]; meet = u; }
        fr.push({ phase: 'q', sF: sF.slice(), sB: sB.slice(), cur: u, note: (fwd ? 'Forward' : 'Backward') + ' search settles <b>' + L(u) + '</b> at ' + d[u] + '. Upward edges from it: ' + (up.join(', ') || 'none') + '.' + (best < Infinity ? ' Best meeting so far: ' + L(meet) + ', total ' + best + '.' : '') });
      }
      var route = [];
      if (meet >= 0) {
        var a = [], x;
        for (x = meet; x !== src; x = pF[x]) a.unshift([pF[x], x]);
        for (x = meet; x !== dst; x = pB[x]) a.push([x, pB[x]]);
        (function unpack(list) {
          list.forEach(function (e) { var via = adj[e[0]][e[1]].via; if (via < 0) route.push(e); else unpack([[e[0], via], [via, e[1]]]); });
        })(a);
      }
      var plain = dij(adj.map(function (row, u) { var r = {}; Object.keys(row).forEach(function (x) { if (row[x].via < 0) r[x] = row[x]; }); return r; }), src, Object.assign(function () { return true; }, { stop: dst }));
      fr.push({ phase: 'q', sF: sF.slice(), sB: sB.slice(), meet: meet, route: route, best: best, settled: settled, plain: plain.settled, note: 'Neither search can beat ' + best + ', so stop. The route meets at <b>' + L(meet) + '</b>; unpacking each shortcut into the two edges it replaced gives ' + [src].concat(route.map(function (e) { return e[1]; })).map(L).join(' → ') + ', time <b>' + best + '</b>. Settled nodes: ' + settled + ' here, ' + plain.settled + ' for plain Dijkstra. On 9 nodes the gain is small; on a road network of millions, the upward searches still settle only hundreds.' });
      return fr;
    }
    var H = null;
    function rebuild(queryOnly) {
      if (!queryOnly || !H) H = build();
      var q = query(H), fr = H.fr.concat(q);
      vars.set({ shortcuts: H.sc.length, start: L(src), target: L(dst), 'next tap sets': nextPick === 's' ? 'start' : 'target' });
      player.set(fr);
      if (queryOnly) player.go(H.fr.length);
    }
    function draw(f) {
      var hot = {}, route = {};
      (f.nb || []).forEach(function (x) { hot[x] = 1; });
      (f.route || []).forEach(function (e) { route[Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1])] = 1; });
      var rank = f.phase === 'q' ? H.rank : f.rank;
      var nodes = POS.map(function (p, i) {
        var n = { id: i, x: p[0], y: p[1], label: L(i) };
        if (rank[i] > 0) n.badge = 'r' + rank[i];
        if (i === 6 || i === 5 || i === 7) n.badgeBelow = true;
        if (f.phase === 'pre') {
          if (i === f.cur) n.st = 'active'; else if (hot[i]) n.st = 'compare'; else if (rank[i] > 0) n.st = 'dim';
        } else {
          if (f.meet === i) n.st = 'path';
          else if (f.sF[i] && f.sB[i]) n.st = 'path';
          else if (f.sF[i]) n.st = 'frontier';
          else if (f.sB[i]) n.st = 'compare';
          if (i === f.cur) n.st = 'active';
          if (i === src) n.badge = 'S r' + rank[i];
          if (i === dst) n.badge = 'T r' + rank[i];
        }
        return n;
      });
      var es = BASE.map(function (e) {
        var o = { a: e[0], b: e[1], label: e[2] };
        if (f.phase === 'pre' && (e[0] === f.cur || e[1] === f.cur)) o.st = 'active';
        else if (f.phase === 'pre' && (rank[e[0]] > 0 || rank[e[1]] > 0)) o.st = 'dim';
        if (route[Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1])]) o.st = 'path';
        return o;
      });
      var fresh = {};
      (f.fresh || []).forEach(function (s) { fresh[s[0] + '-' + s[1]] = 1; });
      (f.phase === 'q' ? H.sc : f.sc).forEach(function (s) {
        var mid = POS[s[3]], A = POS[s[0]], B = POS[s[1]];
        var side = ((B[0] - A[0]) * (mid[1] - A[1]) - (B[1] - A[1]) * (mid[0] - A[0])) > 0 ? -1 : 1;
        es.push({ a: s[0], b: s[1], label: s[2], dash: true, curve: 34 * side, st: fresh[s[0] + '-' + s[1]] ? 'path' : null });
      });
      g.draw({ nodes: nodes, edges: es });
    }
    var player = k.player({ frames: [{ phase: 'pre', rank: [], sc: [], note: '' }], draw: draw, interval: 1400 });
    rebuild(false);
  });

  /* ==================================================================
     8. Edge list to CSR
     ================================================================== */
  DSA.viz('p37-csr', function (body, k) {
    css();
    var text = '0>1 0>2 1>2 2>0 2>3 3>1 4>3 4>0', E = [], n = 0, sel = -1;
    function parse(s) {
      var toks = String(s).trim().split(/[\s,;]+/).filter(Boolean), out = [];
      if (!toks.length || toks.length > 12) return null;
      for (var i = 0; i < toks.length; i++) {
        var m = /^([0-7])(?:->|>|→)([0-7])$/.exec(toks[i]);
        if (!m) return null;
        out.push([+m[1], +m[2]]);
      }
      return out;
    }
    var inp = k.input({ label: 'Edges, like 0>1 (nodes 0 to 7, at most 12 edges)', name: 'Edges', value: text, width: 280,
      help: 'Your own directed graph. Each node\'s out-degree becomes count[u], the running sum becomes offset[u], and the targets are packed into nbr[] in that order, so the neighbours of u are nbr[offset[u]] up to nbr[offset[u+1] − 1].', on: function (v) {
      var e = parse(v); inp.bad(!e); if (e) { E = e; rebuild(); }
    } });
    body.appendChild(k.tools(inp));
    var g = net(k, { w: 440, h: 170, directed: true, r: 16, label: 'The graph drawn from your edge list' });
    g.onNode(function (i) { sel = i; player.go(player.i); });
    k.explain('Tap a node', 'At the last step, lights up that node\'s slice of nbr[]: its neighbours sit side by side in one array, found with two offset reads and no pointers.');
    var list = k.h('div', { class: 'p37-chips' });
    var tCount = k.tape({ name: 'count[u]', ptrs: false }), tOff = k.tape({ name: 'offset[u]' }), tNbr = k.tape({ name: 'nbr[i]' });
    var vars = k.vars();
    body.appendChild(k.stage(g.el, list, tCount.el, tOff.el, tNbr.el, vars.el));
    function run() {
      n = 0; E.forEach(function (e) { n = Math.max(n, e[0] + 1, e[1] + 1); });
      var m = E.length, cnt = [], off = [], nbr = [], next = [], fr = [];
      for (var i = 0; i < n; i++) cnt.push(0);
      for (i = 0; i < m; i++) nbr.push(null);
      function snap(x) { fr.push(Object.assign({ cnt: cnt.slice(), off: off.slice(), nbr: nbr.slice(), next: next.slice() }, x)); }
      snap({ note: m + ' edges over ' + n + ' nodes. CSR (compressed sparse row) will hold them in two int arrays: <b>nbr</b>, every out-neighbour back to back, and <b>offset</b>, where each node\'s stretch starts. Pass 1 counts out-degrees.' });
      E.forEach(function (e, j) { cnt[e[0]]++; snap({ ej: j, ci: e[0], note: 'Edge ' + e[0] + '→' + e[1] + ': node ' + e[0] + ' has one more out-neighbour, so count[' + e[0] + '] = ' + cnt[e[0]] + '.' }); });
      off.push(0);
      snap({ oi: 0, note: 'Pass 2, a running total: offset[0] = 0. Node 0\'s neighbours will start at position 0 of nbr.' });
      for (i = 0; i < n; i++) { off.push(off[i] + cnt[i]); snap({ oi: i + 1, ci: i, note: 'offset[' + (i + 1) + '] = offset[' + i + '] + count[' + i + '] = ' + off[i] + ' + ' + cnt[i] + ' = <b>' + off[i + 1] + '</b>.' + (i + 1 === n ? ' The last entry equals the number of edges, ' + m + '.' : '') }); }
      next = off.slice(0, n);
      E.forEach(function (e, j) {
        var at = next[e[0]]; nbr[at] = e[1]; next[e[0]]++;
        snap({ ej: j, ni: at, oi: e[0], note: 'Pass 3: edge ' + e[0] + '→' + e[1] + ' goes to nbr[next[' + e[0] + ']] = nbr[' + at + ']. Then next[' + e[0] + '] moves on to ' + next[e[0]] + '.' });
      });
      snap({ final: true, note: 'Done in O(V + E): two passes over the edges and one over the nodes. The neighbours of u are nbr[offset[u]] up to nbr[offset[u + 1] − 1]. <b>Tap a node</b> to light up its stretch. CSR takes ' + (4 * (n + 1) + 4 * m) + ' bytes here: 4 × (V + 1) + 4 × E.' });
      return fr;
    }
    function draw(f) {
      var nodes = [];
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + 2 * Math.PI * i / n;
        nodes.push({ id: i, x: 220 + 150 * Math.cos(a), y: 88 + 62 * Math.sin(a), label: String(i), st: (f.final && sel === i) ? 'active' : (f.ci === i || (f.ej != null && E[f.ej][0] === i)) ? 'compare' : null });
      }
      g.draw({ nodes: nodes, edges: E.map(function (e, j) { return { a: e[0], b: e[1], st: f.ej === j ? 'compare' : (f.final && sel === e[0]) ? 'active' : null }; }) });
      list.textContent = '';
      list.appendChild(k.h('span', { class: 'k', text: 'Edge list' }));
      E.forEach(function (e, j) { list.appendChild(chip(k, e[0] + '→' + e[1], f.ej === j ? 'compare' : null)); });
      var cc = {}; if (f.ci != null) cc[f.ci] = 'compare';
      tCount.set({ items: f.cnt, cls: cc });
      var oc = {}, op = {};
      if (f.oi != null) { oc[f.oi] = 'active'; op.u = f.oi; }
      if (f.final && sel >= 0) { oc[sel] = 'active'; oc[sel + 1] = 'compare'; op.u = sel; op['u+1'] = sel + 1; }
      tOff.set({ items: f.off.length ? f.off : [''], cls: oc, ptrs: op });
      var nc = {}, win = null;
      if (f.ni != null) nc[f.ni] = 'active';
      if (f.final && sel >= 0 && f.off[sel + 1] > f.off[sel]) { win = [f.off[sel], f.off[sel + 1] - 1]; for (var x = win[0]; x <= win[1]; x++) nc[x] = 'done'; }
      tNbr.set({ items: f.nbr.map(function (v) { return v == null ? '' : v; }), cls: nc, win: win, ptrs: f.ni != null ? { i: f.ni } : {} });
      var v = { V: n, E: E.length };
      if (f.next.length && !f.final) v.next = '[' + f.next.join(', ') + ']';
      if (f.final && sel >= 0) v['neighbours of ' + sel] = '[' + f.nbr.slice(f.off[sel], f.off[sel + 1]).join(', ') + ']';
      vars.set(v);
    }
    var player = k.player({ frames: [], draw: draw, interval: 1000 });
    function rebuild() { sel = -1; player.set(run()); }
    E = parse(text); rebuild();
  });

  /* ==================================================================
     9. Label propagation
     ================================================================== */
  DSA.viz('p37-lpa', function (body, k) {
    css();
    var POS = [[50, 60], [160, 46], [56, 176], [166, 160], [296, 50], [400, 84], [330, 138], [236, 204], [392, 214], [310, 252]];
    var EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 6], [7, 8], [7, 9], [8, 9], [3, 7], [6, 8]];
    var seed = 3;
    var g = net(k, { w: 440, h: 290, label: 'Ten people; the letter in each circle is the community label it holds now' });
    body.appendChild(k.tools(k.button('Run again with another random order', function () { seed++; player.set(run()); }, null,
      'Replays the algorithm with a new update order. Most orders find the same three groups; some merge two of them, because the result depends on who updates first and how ties are broken.')));
    var vars = k.vars();
    body.appendChild(k.stage(g.el, vars.el));
    body.appendChild(k.legend([['active', 'node updating'], ['compare', 'its neighbours']]));
    function run() {
      var n = 10, adj = [], lab = [], fr = [], rnd = rngOf(seed * 7919);
      for (var i = 0; i < n; i++) { adj.push([]); lab.push(i); }
      EDGES.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
      fr.push({ lab: lab.slice(), round: 0, note: 'Every person starts in a community of their own: label = their own letter. In each round, people update in a random order, and each takes the label that most of their friends have (ties broken at random).' });
      for (var round = 1; round <= 8; round++) {
        var ord = []; for (i = 0; i < n; i++) ord.push(i);
        for (i = n - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
        var changed = 0;
        ord.forEach(function (v) {
          var c = {}; adj[v].forEach(function (u) { c[lab[u]] = (c[lab[u]] || 0) + 1; });
          var mx = 0; Object.keys(c).forEach(function (x) { mx = Math.max(mx, c[x]); });
          var tops = Object.keys(c).filter(function (x) { return c[x] === mx; }).map(Number).sort(function (a, b) { return a - b; });
          var old = lab[v], nl = tops[Math.floor(rnd() * tops.length)];
          if (nl !== old) { lab[v] = nl; changed++; }
          fr.push({ lab: lab.slice(), round: round, cur: v, note: 'Round ' + round + ': person <b>' + L(v).toLowerCase() + '</b> (label ' + L(old) + ') sees ' + Object.keys(c).map(function (x) { return L(+x) + ' ×' + c[x]; }).join(', ') + '. ' + (tops.length > 1 ? 'A tie between ' + tops.map(L).join(' and ') + '; a coin picks ' + L(nl) + '. ' : '') + (nl !== old ? 'It switches from ' + L(old) + ' to <b>' + L(nl) + '</b>.' : 'It keeps ' + L(old) + '.') });
        });
        var stable = true;
        for (var v = 0; v < n; v++) {
          var c2 = {}; adj[v].forEach(function (u) { c2[lab[u]] = (c2[lab[u]] || 0) + 1; });
          var mx2 = 0; Object.keys(c2).forEach(function (x) { mx2 = Math.max(mx2, c2[x]); });
          if ((c2[lab[v]] || 0) < mx2) stable = false;
        }
        var groups = {}; lab.forEach(function (l) { groups[l] = 1; });
        fr.push({ lab: lab.slice(), round: round, note: 'End of round ' + round + ': ' + changed + ' label change' + (changed === 1 ? '' : 's') + ', ' + Object.keys(groups).length + ' communities left. ' + (stable ? '<b>Every node already holds a most common label among its friends, so stop.</b> Dense groups agree inside and barely hear the few edges between groups.' : 'Some node would still change, so run another round.') });
        if (stable) break;
      }
      return fr;
    }
    function draw(f) {
      var hot = {}; if (f.cur != null) EDGES.forEach(function (e) { if (e[0] === f.cur) hot[e[1]] = 1; if (e[1] === f.cur) hot[e[0]] = 1; });
      var live = f.lab.slice().sort(function (a, b) { return a - b; }).filter(function (x, i, a) { return !i || a[i - 1] !== x; });
      var nodes = POS.map(function (p, i) {
        var n = compFill({ id: i, x: p[0], y: p[1], label: L(f.lab[i]), sub: L(i).toLowerCase() }, live.indexOf(f.lab[i]));
        if (i === f.cur) { n.st = 'active'; n.fill = null; n.stroke = null; n.ink = null; }
        else if (hot[i]) { n.st = 'compare'; n.fill = null; n.stroke = null; n.ink = null; }
        return n;
      });
      g.draw({ nodes: nodes, edges: EDGES.map(function (e) { return { a: e[0], b: e[1], st: (e[0] === f.cur || e[1] === f.cur) ? 'compare' : (f.lab[e[0]] === f.lab[e[1]] ? null : 'dim') }; }) });
      var groups = {}; f.lab.forEach(function (l) { groups[l] = (groups[l] || 0) + 1; });
      vars.set({ round: f.round, communities: Object.keys(groups).length, order: 'seed ' + seed });
    }
    var player = k.player({ frames: run(), draw: draw, interval: 900 });
  });
})();
