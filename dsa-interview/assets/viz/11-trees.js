/* Widgets for pages/11-trees.html
   p11-walk    the four traversal orders on one tree, with the call stack or queue and the output
   p11-flow    which way information travels: heights flowing up, allowed ranges flowing down
   p11-bst     a binary search tree the reader builds: insert, search, delete, sorted input
   p11-avl     the same inserts with rotations: an AVL tree repairing itself
   p11-fanout  levels needed for n keys as the number of children per node grows
   p11-lca     lowest common ancestor of two clicked nodes, as paths or as recursive returns   */
(function () {
  'use strict';
  var W = 440;

  /* ---------- shared helpers. A tree is nested: { id, v, l, r } ---------- */
  function size(n) { return n ? 1 + size(n.l) + size(n.r) : 0; }
  function height(n) { return n ? 1 + Math.max(height(n.l), height(n.r)) : -1; }   /* in edges; empty = -1 */
  function each(n, fn) { if (!n) return; each(n.l, fn); fn(n); each(n.r, fn); }
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }

  /* tidy layout, centred in a 440-unit drawing; dx shrinks so any tree fits */
  function lay(k, root, o) {
    o = o || {};
    var n = size(root), pad = o.pad || 28, dy = o.dy || 54, top = o.top || 0;
    var dx = n > 1 ? Math.min(o.dx || 48, (W - 2 * pad) / (n - 1)) : 48;
    var L = k.treeLayout(root, { dx: dx, dy: dy, pad: pad });
    var shift = (W - (pad * 2 + Math.max(0, n - 1) * dx)) / 2;
    L.nodes.forEach(function (nd) { nd.x += shift; nd.y += top; });
    L.w = W; L.h = Math.max(L.h + top, o.minH || 0);
    return L;
  }
  /* one k.graph that is created on first use, then reshaped so nodes glide */
  function treeView(k, r, label) {
    var g = null, holder = k.h('div'), click = null;
    return {
      el: holder,
      show: function (L) {
        if (!g) {
          g = k.graph({ w: W, h: L.h, nodes: L.nodes, edges: L.edges, r: r, label: label || 'binary tree' });
          holder.appendChild(g.el);
          if (click) g.onNode(click);
        } else g.reshape(L);
        g.el.setAttribute('viewBox', '0 0 ' + W + ' ' + L.h);
        return g;
      },
      onNode: function (fn) { click = fn; if (g) g.onNode(fn); }
    };
  }
  /* heap-style level array ([5, 4, 6, null, null, 3, 7]) -> nested tree */
  function fromLevel(arr, i) {
    i = i || 0;
    if (i >= arr.length || arr[i] == null) return null;
    return { id: 'k' + i, v: arr[i], l: fromLevel(arr, 2 * i + 1), r: fromLevel(arr, 2 * i + 2) };
  }
  function list(vals) { return vals.length < 2 ? vals.join('') : vals.slice(0, -1).join(', ') + ' and ' + vals[vals.length - 1]; }

  /* ================= 1. Four traversal orders ================= */
  DSA.viz('p11-walk', function (body, k) {
    var DFS = ['void walk(TreeNode node) {', '  if (node == null) return;'];
    var ORD = {
      pre: { rule: 'node, left, right', visit: 3, keep: 'call stack (the newest call is on the right)',
        code: DFS.concat(['  visit(node);        // write it first', '  walk(node.left);', '  walk(node.right);', '}']) },
      'in': { rule: 'left, node, right', visit: 4, keep: 'call stack (the newest call is on the right)',
        code: DFS.concat(['  walk(node.left);', '  visit(node);        // in between', '  walk(node.right);', '}']) },
      post: { rule: 'left, right, node', visit: 5, keep: 'call stack (the newest call is on the right)',
        code: DFS.concat(['  walk(node.left);', '  walk(node.right);', '  visit(node);        // write it last', '}']) },
      level: { rule: 'top level first, each level left to right', keep: 'queue (the front is on the left)',
        code: ['q.offer(root);', 'while (!q.isEmpty()) {', '  int size = q.size();  // one level', '  for (int i = 0; i < size; i++) {', '    TreeNode n = q.poll();', '    visit(n);',
          '    if (n.left != null) q.offer(n.left);', '    if (n.right != null) q.offer(n.right);', '  }', '}'] }
    };
    var order = 'pre', count = 7, rnd = k.rng(11), root, g, hold, out, code, player;
    var view = treeView(k, 17), tapes = k.h('div'), codeBox = k.h('div'), vars = k.vars();

    function letters(r) {
      var q = [r], i = 0;
      while (q.length) { var n = q.shift(); n.id = n.v = String.fromCharCode(65 + i++); if (n.l) q.push(n.l); if (n.r) q.push(n.r); }
      return r;
    }
    function ins(n, key) { if (!n) return { v: key, l: null, r: null }; if (key < n.v) n.l = ins(n.l, key); else n.r = ins(n.r, key); return n; }
    function randomShape(n) {
      var r = null;
      for (var t = 0; t < 80; t++) {
        var keys = []; for (var i = 0; i < n; i++) keys.push(i);
        for (i = n - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = keys[i]; keys[i] = keys[j]; keys[j] = tmp; }
        r = null; keys.forEach(function (key) { r = ins(r, key); });
        if (height(r) <= 4 && (n < 4 || height(r) >= 2)) break;
      }
      return letters(r);
    }

    function build() {
      var f = [], written = [], keep = [], o = ORD[order], most = 1;
      function snap(line, cur, note, lvl) { most = Math.max(most, keep.length); f.push({ line: line, cur: cur, out: written.slice(), keep: keep.map(function (n) { return n.id; }), note: note, lvl: lvl }); }
      if (order === 'level') {
        keep.push(root);
        snap(1, null, 'Level order uses a <b>queue</b>: nodes wait in line and are served in the order they arrived. Put the root <b>' + root.id + '</b> in the queue.', 0);
        var lvl = 0;
        while (keep.length) {
          var sz = keep.length;
          snap(3, null, 'The queue now holds ' + list(keep.map(function (n) { return n.id; })) + ': exactly the node' + (sz > 1 ? 's' : '') + ' at depth ' + lvl + '. Remember that count (' + sz + ') so you know where this level ends.', lvl);
          for (var i = 0; i < sz; i++) {
            var n = keep.shift(), kids = [];
            written.push(n.id);
            if (n.l) { keep.push(n.l); kids.push(n.l.id); }
            if (n.r) { keep.push(n.r); kids.push(n.r.id); }
            snap([5, 6, 7, 8], n.id, 'Take <b>' + n.id + '</b> from the front of the queue and write it. ' +
              (kids.length ? 'Its child' + (kids.length > 1 ? 'ren ' : ' ') + list(kids) + ' join' + (kids.length > 1 ? '' : 's') + ' the back of the queue and wait for the next level.' : 'It is a leaf, so nothing joins the queue.'), lvl);
          }
          lvl++;
        }
        snap(10, null, 'The queue is empty, so every node is written: <b>' + written.join(' ') + '</b>. Each node entered and left the queue once, which makes the walk O(n). The queue never held more than ' + most + ' node' + (most > 1 ? 's' : '') + ', the widest stretch of waiting nodes.', lvl - 1);
        return { frames: f, most: most };
      }
      snap(1, null, 'Start by calling <code>walk</code> on the root. ' + ({ pre: 'Pre-order writes a node <b>before</b> its two subtrees.', 'in': 'In-order writes a node <b>between</b> its two subtrees.', post: 'Post-order writes a node <b>after</b> its two subtrees.' })[order] + ' The call stack shows which calls are still waiting to finish.');
      (function walk(n, parent, side) {
        var from = parent ? ', the ' + side + ' child of ' + parent.id : ', the root';
        keep.push(n);
        if (order === 'pre') {
          written.push(n.id);
          snap(3, n.id, 'Arrive at <b>' + n.id + '</b>' + from + '. Pre-order writes a node the moment it arrives, before looking at either child.' + (!n.l && !n.r ? ' ' + n.id + ' is a leaf, so this call returns straight away.' : ''));
        } else {
          snap(2, n.id, 'Arrive at <b>' + n.id + '</b>' + from + '. ' + (order === 'in' ? 'Do not write it yet: everything in its left subtree comes first.' : 'Do not write it yet: both of its subtrees come first.'));
        }
        if (n.l) walk(n.l, n, 'left');
        if (order === 'in') {
          written.push(n.id);
          snap(4, n.id, (n.l ? 'The left subtree of ' + n.id + ' is finished' : n.id + ' has no left child') + ', so write <b>' + n.id + '</b> now. ' + (n.r ? 'Its right subtree comes next.' : 'It has no right child, so this call returns.'));
        }
        if (n.r) walk(n.r, n, 'right');
        if (order === 'post') {
          written.push(n.id);
          snap(5, n.id, (!n.l && !n.r ? n.id + ' is a leaf, so there is nothing to wait for' : 'Every node below ' + n.id + ' is already written') + ': write <b>' + n.id + '</b>. Then this call returns' + (parent ? ' to ' + parent.id + '.' : ' and the walk is over.'));
        }
        keep.pop();
      })(root, null, '');
      snap(6, null, 'Every call has returned. Output: <b>' + written.join(' ') + '</b>. Each node was written once, so the walk is O(n). The stack never held more than ' + most + ' calls: the height of the tree plus one.');
      return { frames: f, most: most };
    }

    function draw(fr) {
      var ns = {}, es = {}, done = {};
      fr.out.forEach(function (id) { done[id] = 1; });
      each(root, function (n) { ns[n.id] = done[n.id] ? 'done' : null; });
      fr.keep.forEach(function (id, i) {
        if (!done[id]) ns[id] = 'frontier';
        if (order !== 'level' && i) es[fr.keep[i - 1] + '-' + id] = 'active';
      });
      if (fr.cur) ns[fr.cur] = 'active';
      g.set({ node: ns, edge: es });
      hold.set({ items: fr.keep.map(function (id) { return { id: id, label: id }; }),
        cls: fr.keep.map(function (id, i) { return order === 'level' ? 'frontier' : (i === fr.keep.length - 1 ? 'active' : 'frontier'); }) });
      out.set({ items: fr.out.map(function (id) { return { id: id, label: id }; }), cls: fr.out.map(function () { return 'done'; }) });
      code.line(fr.line);
      var v = { order: ORD[order].rule, written: fr.out.length + ' of ' + size(root) };
      if (order === 'level' && fr.lvl != null) v.depth = fr.lvl;
      vars.set(v);
    }

    function setup() {
      var b = build();
      g = view.show(lay(k, root, { dy: 54, pad: 30, minH: 222 }));
      hold = k.tape({ n: Math.max(b.most, 3), index: false, ptrs: false, name: ORD[order].keep });
      out = k.tape({ n: size(root), index: false, ptrs: false, name: 'output: the order in which nodes are written' });
      tapes.textContent = ''; tapes.appendChild(hold.el); tapes.appendChild(out.el);
      code = k.code(ORD[order].code.join('\n'));
      codeBox.textContent = ''; codeBox.appendChild(code.el);
      if (player) player.set(b.frames); else player = k.player({ frames: b.frames, draw: draw, interval: 1100 });
    }

    root = letters(fromLevel([1, 1, 1, 1, 1, 1, 1]));
    body.appendChild(k.tools(
      k.seg([['pre', 'Pre-order'], ['in', 'In-order'], ['post', 'Post-order'], ['level', 'Level order']], order, function (v) { order = v; setup(); }, { name: 'Order',
        help: 'When a node is written. The three depth-first orders run the same code with <code>visit(node)</code> moved: <b>pre</b> writes a node before its children, <b>in</b> between them, <b>post</b> after both. <b>Level order</b> uses a queue instead of the call stack, so it writes the tree row by row.' }),
      k.button('New shape', function () { root = randomShape(count); setup(); }, '',
        'Draws a new random tree of 7 nodes. The rule for each order stays the same, but the output changes with the shape, and the call stack grows as deep as the longest path from the root.')));
    body.appendChild(k.split(k.h('div', k.stage(view.el), tapes), codeBox));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'the node this step is about'], ['frontier', 'waiting: on the stack or in the queue'], ['done', 'written to the output']]));
    setup();
  });

  /* ================= 2. Which way information travels ================= */
  DSA.viz('p11-flow', function (body, k) {
    var MODES = {
      up: { def: '1 2 x 4 5 x x 6 x x 7', code: ['int height(TreeNode node) {', '  if (node == null) return -1;', '  int left = height(node.left);', '  int right = height(node.right);',
        '  best = Math.max(best, left + right + 2);', '  return Math.max(left, right) + 1;', '}'] },
      down: { def: '5 4 6 x x 3 7', code: ['boolean ok(TreeNode n, long lo, long hi) {', '  if (n == null) return true;', '  if (n.val <= lo || n.val >= hi)', '    return false;',
        '  return ok(n.left, lo, n.val)', '      && ok(n.right, n.val, hi);', '}'] }
    };
    var mode = 'up', arr = parse(MODES.up.def), root, g, code, player;
    var view = treeView(k, 15), codeBox = k.h('div'), vars = k.vars();

    function parse(str) {
      var t = String(str).trim().split(/[\s,]+/).filter(Boolean), a = [], n = 0;
      if (!t.length || t.length > 15) return null;
      for (var i = 0; i < t.length; i++) {
        if (/^(x|null|#|_)$/i.test(t[i])) a.push(null);
        else if (/^\d{1,2}$/.test(t[i])) { a.push(+t[i]); n++; }
        else return null;
      }
      if (a[0] == null || n > 10) return null;
      for (i = 1; i < a.length; i++) if (a[i] != null && a[(i - 1) >> 1] == null) return null;
      return a;
    }
    function inf(x) { return x === -Infinity ? '−∞' : x === Infinity ? '+∞' : String(x); }

    function buildUp() {
      var f = [], hs = {}, deep = {}, best = 0, bestAt = null;
      function snap(o) { o.hs = k.clone(hs); o.best = best; f.push(o); }
      snap({ line: 1, note: 'Question: how many edges are on the longest path between any two nodes? A node cannot answer until it knows how deep each of its sides goes, so the answers must come <b>up from the leaves</b>. An empty side counts as height −1.' });
      (function hgt(n) {
        if (!n) return -1;
        var l = hgt(n.l), r = hgt(n.r), through = l + r + 2, ret = Math.max(l, r) + 1, better = through > best;
        hs[n.id] = ret; deep[n.id] = l >= r ? n.l : n.r;
        if (better) { best = through; bestAt = n; }
        function side(c, x) { return c ? 'its ' + x + ' child ' + c.v + ' reports ' + hs[c.id] : 'its ' + x + ' side is empty (−1)'; }
        snap({ line: [5, 6], cur: n.id, kids: [n.l, n.r].filter(Boolean).map(function (c) { return c.id; }),
          note: (!n.l && !n.r ? 'Node <b>' + n.v + '</b> is a leaf: both sides are empty and count as −1. ' : 'Node <b>' + n.v + '</b>: ' + side(n.l, 'left') + ' and ' + side(n.r, 'right') + '. ') +
            'The longest path that bends here has ' + neg(l) + ' + ' + (r < 0 ? '(' + neg(r) + ')' : r) + ' + 2 = ' + through + ' edge' + (through === 1 ? '' : 's') + (better ? ', a new best' : '') +
            '. It reports max(' + neg(l) + ', ' + neg(r) + ') + 1 = <b>' + ret + '</b> to its parent.' });
        return ret;
      })(root);
      var path = [], n;
      if (bestAt) {
        for (n = bestAt.l; n; n = deep[n.id]) path.unshift(n.id);
        path.push(bestAt.id);
        for (n = bestAt.r; n; n = deep[n.id]) path.push(n.id);
      }
      snap({ line: 7, path: path, note: best === 0 ? 'A single node has no edges, so the longest path has length <b>0</b>.' :
        'Every node has reported. The longest path has <b>' + best + '</b> edge' + (best === 1 ? '' : 's') + ' and bends at node ' + bestAt.v + (bestAt !== root ? ', which is not the root. That is why the best value is kept on the side instead of being returned' : '') + '. Each node did constant work once: O(n).' });
      return f;
    }

    function buildDown() {
      var f = [], rng = {}, bad = null;
      function snap(o) { o.rng = k.clone(rng); o.bad = bad; f.push(o); }
      snap({ line: 1, note: 'Question: is this a valid binary search tree? Each node must fit between limits set by <b>all</b> of its ancestors. A node cannot see its ancestors, so the limits travel <b>down from the root</b> as two parameters.' });
      var valid = (function ok(n, lo, hi, parent, left) {
        if (!n) return true;
        rng[n.id] = '(' + inf(lo) + ',' + inf(hi) + ')';
        var wrong = n.v <= lo || n.v >= hi, note;
        if (!parent) note = 'The root <b>' + n.v + '</b> has no ancestors, so any value is allowed. Its range is (−∞, +∞).';
        else {
          note = 'Node <b>' + n.v + '</b> is the ' + (left ? 'left' : 'right') + ' child of ' + parent.v + '. It inherits the range of ' + parent.v + ', and ' + parent.v + ' itself becomes the new ' + (left ? 'upper' : 'lower') + ' limit: ' + n.v + ' must lie strictly between ' + inf(lo) + ' and ' + inf(hi) + '. ';
          if (!wrong) note += 'It does.';
          else {
            var naive = left ? n.v < parent.v : n.v > parent.v;
            note += n.v + ' is not ' + (n.v <= lo ? 'above ' + inf(lo) : 'below ' + inf(hi)) + ', so this is not a BST. ' +
              (naive ? 'Compared only with its parent ' + parent.v + ', it looks fine. The limit it breaks came from an ancestor higher up.' : 'Here even a check against its own parent would have caught it.');
          }
        }
        if (wrong) bad = n.id;
        snap({ line: wrong ? [3, 4] : [5, 6], cur: n.id, from: parent && parent.id, note: note });
        if (wrong) return false;
        return ok(n.l, lo, n.v, n, true) && ok(n.r, n.v, hi, n, false);
      })(root, -Infinity, Infinity, null, false);
      snap({ line: 7, note: valid ? 'Every node fits inside the range its ancestors allow, so this <b>is a valid BST</b>. Each node was checked once: O(n) time.' :
        'The first broken limit makes the whole call return false, so the remaining nodes are never visited. <b>Not a BST.</b>' });
      return f;
    }

    function draw(fr) {
      var ns = {}, es = {}, bd = {}, pulse = [];
      if (mode === 'up') {
        each(root, function (n) { if (n.id in fr.hs) { ns[n.id] = 'done'; bd[n.id] = 'h=' + fr.hs[n.id]; } });
        (fr.kids || []).forEach(function (c) { ns[c] = 'compare'; es[fr.cur + '-' + c] = 'compare'; pulse.push(fr.cur + '-' + c); });
        if (fr.cur) ns[fr.cur] = 'active';
        (fr.path || []).forEach(function (id, i) { ns[id] = 'path'; if (i) es[fr.path[i - 1] + '-' + id] = 'path'; });
        vars.set({ 'longest path so far': fr.best + (fr.best === 1 ? ' edge' : ' edges') });
      } else {
        each(root, function (n) { if (n.id in fr.rng) { ns[n.id] = 'done'; bd[n.id] = fr.rng[n.id]; } });
        if (fr.cur) { ns[fr.cur] = 'active'; if (fr.from) { es[fr.from + '-' + fr.cur] = 'active'; pulse.push(fr.from + '-' + fr.cur); } }
        if (fr.bad) ns[fr.bad] = 'bad';
        vars.set({ 'nodes checked': Object.keys(fr.rng).length + ' of ' + size(root) });
      }
      g.set({ node: ns, edge: es, badge: bd, pulse: pulse });
      code.line(fr.line);
    }
    function setup() {
      root = fromLevel(arr);
      g = view.show(lay(k, root, { dy: 58, pad: 30, top: 14, minH: 190 }));
      code = k.code(MODES[mode].code.join('\n'));
      codeBox.textContent = ''; codeBox.appendChild(code.el);
      var frames = mode === 'up' ? buildUp() : buildDown();
      if (player) player.set(frames); else player = k.player({ frames: frames, draw: draw, interval: 1500 });
    }
    var field = k.input({ label: 'tree, level by level (x = no node, at most 10 nodes)', name: 'Tree', value: MODES[mode].def, width: 250,
      help: 'Your own tree, written row by row from the root, with x for a missing child. The ranges example fails at 3: it is smaller than its parent 6, which is fine, but it sits right of 5, so it breaks the limit set at the root. Type <code>5 4 7 x x 6 8</code> and every node stays inside its limits.', on: function (v) {
      var a = parse(v); field.bad(!a); if (a) { arr = a; setup(); }
    } });
    body.appendChild(k.tools(
      k.seg([['up', 'Bottom-up: heights'], ['down', 'Top-down: ranges']], mode, function (v) {
        mode = v; field.input.value = MODES[v].def; field.bad(false); arr = parse(MODES[v].def); setup();
      }, { name: 'Direction', help: '<b>Bottom-up</b>: each node waits for its children to return their heights, then returns its own, so answers flow up from the leaves. <b>Top-down</b>: each node passes a lower and an upper limit down to its children, so facts flow from the root to the leaves.' }), field));
    body.appendChild(k.split(k.stage(view.el), codeBox));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'node being worked on'], ['compare', 'children it reads'], ['done', 'finished'], ['path', 'longest path'], ['bad', 'breaks a limit']]));
    setup();
  });

  /* ================= 3. A binary search tree you build ================= */
  DSA.viz('p11-bst', function (body, k) {
    var MAXN = 12, MAXD = 6, root = null, seq = 0, player;
    var view = treeView(k, 15, 'binary search tree'), vars = k.vars();
    function mk(v) { return { id: 'n' + (seq++), v: v, l: null, r: null }; }
    function walkTo(v) {
      var path = [], cur = root;
      while (cur) { path.push(cur); if (cur.v === v) return { path: path, found: true }; cur = v < cur.v ? cur.l : cur.r; }
      return { path: path, found: false };
    }
    function ids(nodes) { return nodes.map(function (n) { return n.id; }); }
    function fr(note, o) { o = o || {}; o.tree = k.clone(root); o.note = note; o.st = o.st || {}; return o; }
    function one(id, st) { var m = {}; m[id] = st; return m; }
    function times(n) { return n + ' comparison' + (n === 1 ? '' : 's'); }
    function put(v) { var w = walkTo(v); if (w.found) return w; var nd = mk(v), p = w.path[w.path.length - 1]; if (!p) root = nd; else if (v < p.v) p.l = nd; else p.r = nd; w.node = nd; return w; }

    /* the frames that walk down comparing, shared by all three operations */
    function descend(v, w, f, verb) {
      w.path.forEach(function (n, i) {
        var trail = ids(w.path.slice(0, i + 1)), next = w.path[i + 1];
        if (n.v === v) return;
        var left = v < n.v;
        f.push(fr('<b>' + v + '</b> is ' + (left ? 'smaller' : 'larger') + ' than <b>' + n.v + '</b>, so it can only be in the ' + (left ? 'left' : 'right') + ' subtree. The whole ' + (left ? 'right' : 'left') + ' side is skipped. ' +
          (next ? 'Go ' + (left ? 'left' : 'right') + ' to ' + next.v + '.' : 'There is no ' + (left ? 'left' : 'right') + ' child: ' + verb), { cur: n.id, trail: trail, cmp: i + 1 }));
      });
    }
    function insert(v) {
      var w = walkTo(v), f = [], n = w.path.length;
      if (!w.found && size(root) >= MAXN) return [fr('This picture has room for ' + MAXN + ' keys. Delete one, or press Clear, before you insert <b>' + v + '</b>.')];
      if (!w.found && n > MAXD) return [fr('<b>' + v + '</b> would land ' + (n + 1) + ' levels down, which is deeper than this picture can draw. That is the problem with an unbalanced tree in one sentence.')];
      if (!root) { root = mk(v); return [fr('The tree is empty, so <b>' + v + '</b> becomes the root.', { st: one(root.id, 'done'), cmp: 0 })]; }
      descend(v, w, f, 'this empty spot is where ' + v + ' belongs.');
      if (w.found) { f.push(fr('<b>' + v + '</b> is already in the tree. A set keeps each key once, so nothing changes.', { trail: ids(w.path), st: one(w.path[n - 1].id, 'done'), cmp: n })); return f; }
      var p = w.path[n - 1], nd = put(v).node;
      f.push(fr('<b>' + v + '</b> becomes the ' + (v < p.v ? 'left' : 'right') + ' child of ' + p.v + '. A new key always arrives as a leaf. It took ' + times(n) + ': one per level on the way down.', { trail: ids(w.path).concat(nd.id), st: one(nd.id, 'done'), cmp: n }));
      return f;
    }
    function search(v) {
      var w = walkTo(v), f = [], n = w.path.length;
      if (!root) return [fr('The tree is empty, so <b>' + v + '</b> is not here.')];
      descend(v, w, f, 'the search has nowhere left to look.');
      if (w.found) f.push(fr('Found <b>' + v + '</b> after ' + times(n) + '. The tree holds ' + size(root) + ' keys, and every other key was ruled out without being looked at.', { trail: ids(w.path), st: one(w.path[n - 1].id, 'done'), cmp: n }));
      else f.push(fr('<b>' + v + '</b> is not in the tree. If it were, it would hang exactly at this empty spot, so ' + times(n) + ' are enough to be sure.', { trail: ids(w.path), st: one(w.path[n - 1].id, 'bad'), cmp: n }));
      return f;
    }
    function remove(v) {
      var w = walkTo(v), f = [], n = w.path.length;
      if (!root) return [fr('The tree is empty, so there is nothing to delete.')];
      descend(v, w, f, 'the search has nowhere left to look.');
      if (!w.found) { f.push(fr('<b>' + v + '</b> is not in the tree, so there is nothing to delete.', { trail: ids(w.path), st: one(w.path[n - 1].id, 'bad'), cmp: n })); return f; }
      var node = w.path[n - 1], parent = w.path[n - 2], trail = ids(w.path);
      function swapIn(repl) { if (!parent) root = repl; else if (parent.l === node) parent.l = repl; else parent.r = repl; }
      if (!node.l && !node.r) {
        f.push(fr('Found <b>' + v + '</b>. <b>Case 1: it is a leaf.</b> Nothing hangs below it, so it can be unhooked from ' + (parent ? 'its parent ' + parent.v : 'the tree') + ' and no other node has to move.', { trail: trail, st: one(node.id, 'bad'), cmp: n }));
        swapIn(null);
        f.push(fr('<b>' + v + '</b> is gone. Every remaining node is where it was, so the ordering rule still holds.', { trail: trail.slice(0, -1), cmp: n }));
      } else if (!node.l || !node.r) {
        var child = node.l || node.r, st = one(node.id, 'bad'); st[child.id] = 'active';
        f.push(fr('Found <b>' + v + '</b>. <b>Case 2: it has one child</b>, ' + child.v + '. Everything under ' + child.v + ' already lies on the correct side of ' + (parent ? parent.v : 'the root position') + ', so ' + child.v + ' can take the place of ' + v + '.', { trail: trail, st: st, cmp: n }));
        swapIn(child);
        f.push(fr((parent ? parent.v + ' now points straight at ' + child.v : child.v + ' is the new root') + '. The subtree under ' + child.v + ' moved up one level, and reading the keys left to right gives the same order as before, minus ' + v + '.', { trail: trail.slice(0, -1), st: one(child.id, 'done'), cmp: n }));
      } else {
        f.push(fr('Found <b>' + v + '</b>. <b>Case 3: it has two children</b>, so neither child can take its place alone. Look for the key that comes right after ' + v + ' in sorted order: step right once, then left as far as possible.', { trail: trail, st: one(node.id, 'bad'), cmp: n }));
        var sp = node, s = node.r, strail = [node.id, s.id];
        while (s.l) { sp = s; s = s.l; strail.push(s.id); }
        var st2 = one(node.id, 'bad'); st2[s.id] = 'active';
        f.push(fr('That key is <b>' + s.v + '</b>, the smallest key in the right subtree of ' + v + '. It is larger than everything on the left of ' + v + ' and smaller than everything else on the right, so it fits where ' + v + ' sits. It also has no left child, so taking it out is case 1 or case 2.', { trail: strail, st: st2, cmp: n }));
        var orphan = s.r;
        if (sp === node) sp.r = s.r; else sp.l = s.r;
        swapIn({ id: s.id, v: s.v, l: node.l, r: node.r });
        f.push(fr('<b>' + s.v + '</b> moves into the place of ' + v + '.' + (orphan ? ' Its old right child ' + orphan.v + ' moves up to fill the gap it left.' : ' The spot it left was a leaf, so nothing else moves.') + ' Both subtrees are still on the correct sides.', { st: one(s.id, 'done'), cmp: n }));
      }
      return f;
    }
    function batch(vals, label) {
      root = null;
      var f = [fr('Start again with an empty tree and insert ' + vals.join(', ') + ' in that order. ' + label)];
      vals.forEach(function (v) {
        var w = put(v), n = w.path.length, p = w.path[n - 1];
        f.push(fr(p ? 'Insert <b>' + v + '</b>: ' + times(n) + ' (against ' + list(w.path.map(function (x) { return x.v; })) + '), then it becomes the ' + (v < p.v ? 'left' : 'right') + ' child of ' + p.v + '.' : 'Insert <b>' + v + '</b>: the tree is empty, so it becomes the root.',
          { trail: ids(w.path).concat(w.node.id), st: one(w.node.id, 'done'), cmp: n }));
      });
      var h = height(root), m = vals.length;
      f.push(fr(h === m - 1 ? 'Every key was larger than all the keys before it, so each one had only one way to go: right. The result is a chain, a linked list with unused left pointers. Height <b>' + h + '</b> for ' + m + ' keys: a search for ' + vals[m - 1] + ' needs ' + m + ' comparisons, the same as scanning a list.' :
        'Same ' + m + ' keys, different order of arrival. The height is <b>' + h + '</b>, so no search needs more than ' + (h + 1) + ' comparisons. The shape of a plain BST depends only on the order in which keys arrive.'));
      return f;
    }
    function inorder() {
      if (!root) return [fr('The tree is empty, so there is nothing to read.')];
      var f = [fr('An in-order walk visits the left subtree, then the node, then the right subtree. On a BST, "left" means "smaller", so watch the order in which keys come out.', { out: [] })], seen = [], st = {};
      each(root, function (n) {
        seen.push(n.v); st[n.id] = 'done';
        var s = k.clone(st); s[n.id] = 'active';
        f.push(fr('Write <b>' + n.v + '</b>. Every smaller key is in a left subtree that was already finished, and every larger key is still waiting.', { st: s, out: seen.slice() }));
      });
      f.push(fr('The keys came out in sorted order: <b>' + seen.join(' ') + '</b>. No sorting step ran. The order was stored in the shape of the tree all along.', { st: st, out: seen.slice() }));
      return f;
    }

    function draw(f) {
      var g = view.show(lay(k, f.tree, { dy: 50, pad: 28, minH: 206 })), ns = {}, es = {};
      (f.trail || []).forEach(function (id, i) { ns[id] = 'frontier'; if (i) es[f.trail[i - 1] + '-' + id] = 'frontier'; });
      if (f.cur) ns[f.cur] = 'compare';
      Object.keys(f.st).forEach(function (id) { ns[id] = f.st[id]; });
      g.set({ node: ns, edge: es });
      var n = size(f.tree), v = { keys: n, height: n ? height(f.tree) : '–', 'smallest possible height': n ? Math.floor(Math.log2(n)) : '–' };
      if (f.cmp != null) v.comparisons = f.cmp;
      if (f.out) v['in-order output'] = f.out.length ? f.out.join(' ') : '–';
      vars.set(v);
    }
    function run(frames) { player.set(frames); if (frames.length > 1) player.play(); }
    var field = k.input({ label: 'key (0 to 99)', value: '5', width: 96 });
    function key() { var a = k.ints(field.input.value, { min: 0, max: 99, minLen: 1, maxLen: 1 }); field.bad(!a); return a ? a[0] : null; }
    function act(fn) { return function () { var v = key(); if (v != null) run(fn(v)); }; }
    var keyRow = k.tools(field, k.button('Insert', act(insert), 'primary'), k.button('Search', act(search)), k.button('Delete', act(remove)));
    k.explain('Key and Insert / Search / Delete', 'Type a key, then pick an operation. Each one walks down from the root, going left when the key is smaller and right when it is larger, so it costs at most height + 1 comparisons. <b>Delete</b> of a node with two children moves in the next larger key to keep the order.', keyRow);
    var exRow = k.tools(
      k.button('Insert 1 to 7 in sorted order', function () { run(batch([1, 2, 3, 4, 5, 6, 7], 'Watch which way each new key has to go.')); }),
      k.button('Insert 4 2 6 1 3 5 7', function () { run(batch([4, 2, 6, 1, 3, 5, 7], 'These are the same seven keys, with the middle one first.')); }),
      k.button('Read in order', function () { run(inorder()); }),
      k.button('Clear', function () { root = null; run([fr('The tree is empty. Insert a few keys of your own.')]); }));
    k.explain('Example runs', 'The first two build a tree from the same 7 keys. Sorted order makes every key go right: a chain of height 6, as slow as a list. Middle key first gives height 2. <b>Read in order</b> walks the tree left, node, right, and the keys come out sorted.', exRow);
    body.appendChild(keyRow);
    body.appendChild(exRow);
    body.appendChild(k.stage(view.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'key being compared'], ['frontier', 'path walked so far'], ['done', 'found or placed'], ['bad', 'about to be removed, or not found'], ['active', 'the key that takes its place']]));
    [8, 3, 10, 1, 6, 14, 4, 7, 13].forEach(put);
    var first = search(7);
    first.unshift(fr('A binary search tree: at every node, smaller keys are on the left and larger keys are on the right. The steps that follow search for <b>7</b>. After that, type any key and press Insert, Search or Delete.'));
    player = k.player({ frames: first, draw: draw, interval: 1300 });
  });

  /* ================= 4. Rotations keep the tree short (AVL) ================= */
  DSA.viz('p11-avl', function (body, k) {
    var vals = [1, 2, 3, 4, 5, 6, 7], rnd = k.rng(5);
    var view = treeView(k, 15, 'self-balancing binary search tree'), vars = k.vars();
    function build() {
      var root = null, plain = null, seq = 0, rot = 0, f = [];
      function h(n) { return n ? n.h : -1; }
      function fix(n) { n.h = 1 + Math.max(h(n.l), h(n.r)); }
      function rotR(z) { var y = z.l; z.l = y.r; y.r = z; fix(z); fix(y); return y; }
      function rotL(z) { var y = z.r; z.r = y.l; y.l = z; fix(z); fix(y); return y; }
      function pins(n, v) { if (!n) return { l: null, r: null, v: v }; if (v < n.v) n.l = pins(n.l, v); else n.r = pins(n.r, v); return n; }
      function side(n) { return n ? 'has height ' + n.h : 'is empty (height −1)'; }
      function snap(note, st) { f.push({ tree: k.clone(root), st: st || {}, rot: rot, plain: height(plain), note: note }); }
      function st() { var m = {}; for (var i = 0; i < arguments.length; i += 2) if (arguments[i]) m[arguments[i].id] = arguments[i + 1]; return m; }
      snap('Keys arrive in the order ' + vals.join(', ') + '. The small label on each node is its height: the number of edges down to its deepest leaf. The rule this tree keeps: at every node, the two sides differ in height by at most 1.');
      vals.forEach(function (v) {
        plain = pins(plain, v);
        var path = [], cur = root, i;
        while (cur) { path.push(cur); cur = v < cur.v ? cur.l : cur.r; }
        var nd = { id: 'a' + (seq++), v: v, l: null, r: null, h: 0 }, p = path[path.length - 1];
        if (!p) root = nd; else if (v < p.v) p.l = nd; else p.r = nd;
        for (i = path.length - 1; i >= 0; i--) fix(path[i]);
        var zi = -1;
        for (i = path.length - 1; i >= 0; i--) if (Math.abs(h(path[i].l) - h(path[i].r)) > 1) { zi = i; break; }
        snap((p ? 'Insert <b>' + v + '</b> the ordinary BST way: it becomes the ' + (v < p.v ? 'left' : 'right') + ' child of ' + p.v + '.' : '<b>' + v + '</b> is the first key, so it is the root.') +
          (zi < 0 ? ' Every node still has two sides within 1 of each other, so nothing needs repair.' : ' Now check the heights on the way back up.'), st(nd, 'active'));
        if (zi < 0) return;
        var z = path[zi], par = path[zi - 1], leftHeavy = h(z.l) > h(z.r), y = leftHeavy ? z.l : z.r, inner = leftHeavy ? v > y.v : v < y.v;
        var heavy = leftHeavy ? 'left' : 'right', light = leftHeavy ? 'right' : 'left';
        snap('At <b>' + z.v + '</b> the left side ' + side(z.l) + ' and the right side ' + side(z.r) + '. A gap of 2 breaks the rule. ' +
          (inner ? 'The extra depth goes ' + heavy + ' and then ' + light + ': a bend. One rotation would only move the bend to the other side, so this needs two.' : 'The extra depth runs in a straight line down the ' + heavy + ', so one rotation repairs it.'), st(nd, 'active', y, 'compare', z, 'bad'));
        if (inner) {
          var x = leftHeavy ? y.r : y.l, ny = leftHeavy ? rotL(y) : rotR(y);
          if (leftHeavy) z.l = ny; else z.r = ny;
          rot++;
          snap('First rotate ' + heavy + ' at <b>' + y.v + '</b>: ' + x.v + ' moves up and ' + y.v + ' becomes its ' + heavy + ' child. The bend is now a straight line (' + [z.v, x.v, y.v].sort(function (a, b) { return a - b; }).join(', ') + '), and the sorted order has not changed.', st(x, 'compare', y, 'compare', z, 'bad'));
          y = x;
        }
        var moved = leftHeavy ? y.r : y.l, top = leftHeavy ? rotR(z) : rotL(z);
        if (!par) root = top; else if (par.l === z) par.l = top; else par.r = top;
        for (i = zi - 1; i >= 0; i--) fix(path[i]);
        rot++;
        snap('Rotate ' + light + ' at <b>' + z.v + '</b>: ' + top.v + ' moves up into its place and ' + z.v + ' becomes the ' + light + ' child of ' + top.v + '.' +
          (moved ? ' The subtree at ' + moved.v + ', whose keys lie between ' + Math.min(top.v, z.v) + ' and ' + Math.max(top.v, z.v) + ', changes parent and now hangs under ' + z.v + '.' : '') +
          ' Three pointers changed, the keys still read in sorted order from left to right, and this part of the tree is one level shorter.', st(top, 'done', z, 'done'));
      });
      var hh = height(root), ph = height(plain), all = {};
      each(root, function (n) { all[n.id] = 'done'; });
      snap('All ' + vals.length + ' keys are in. Height <b>' + hh + '</b>, so no search needs more than ' + (hh + 1) + ' comparisons. ' +
        (ph > hh ? 'A plain BST fed the same keys in the same order ends with height ' + ph + '. The difference cost ' + rot + ' rotation' + (rot === 1 ? '' : 's') + '.' : 'A plain BST fed these keys also ends with height ' + ph + ': this arrival order happened to be kind' + (rot ? ', though ' + rot + ' rotation' + (rot === 1 ? ' was' : 's were') + ' still needed along the way.' : ', and no rotation was needed.')), all);
      return f;
    }
    function draw(fr) {
      var g = view.show(lay(k, fr.tree, { dy: 56, pad: 28, top: 14, minH: 196 })), bd = {};
      each(fr.tree, function (n) { bd[n.id] = 'h' + n.h; });
      g.set({ node: fr.st, badge: bd });
      vars.set({ 'height with rotations': neg(height(fr.tree)), 'height of a plain BST': neg(fr.plain), 'rotations so far': fr.rot });
    }
    function load(a) { vals = a; field.input.value = a.join(' '); field.bad(false); player.set(build()); }
    var field = k.input({ label: 'keys to insert, in order (3 to 10 keys, each 1 to 99)', name: 'Keys', value: vals.join(' '), width: 240,
      help: 'The keys, inserted left to right. After each insert, any node whose two sides differ in height by more than 1 turns red and is rotated. Compare <b>height with rotations</b> with <b>height of a plain BST</b>.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 99, minLen: 3, maxLen: 10 });
      if (a) a = a.filter(function (x, i) { return a.indexOf(x) === i; });
      if (a && a.length < 3) a = null;
      field.bad(!a); if (a) { vals = a; player.set(build()); }
    } });
    var avlRow = k.tools(field,
      k.button('Sorted', function () { load(vals.slice().sort(function (a, b) { return a - b; })); }),
      k.button('Shuffle', function () { var a = vals.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } load(a); }),
      k.button('A bend: 3 1 2', function () { load([3, 1, 2]); }));
    k.explain('Sorted / A bend', '<b>Sorted</b> feeds the same keys smallest first, the order that turns a plain BST into a chain; here rotations keep the height near log₂ n. <b>A bend</b> inserts 3, 1, 2: the heavy side bends left then right, so one rotation is not enough and two are needed.', avlRow);
    body.appendChild(avlRow);
    body.appendChild(k.stage(view.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'key just inserted'], ['bad', 'out of balance'], ['compare', 'its heavy child'], ['done', 'after the rotation']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1600 });
  });

  /* ================= 5. Levels needed as nodes get wider ================= */
  DSA.viz('p11-fanout', function (body, k) {
    var FAN = [2, 3, 4, 8, 16, 32, 64, 100, 200, 300, 500], exp = 6, fi = 9;
    var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'two trees drawn as stacks of levels' });
    var out = k.h('div', { class: 'viz-note' }, k.h('div')), vars = k.vars();
    function levels(f, n) { var L = 0, reach = 1; while (reach < n) { reach *= f; L++; } return Math.max(L, 1); }
    function num(n) { return n.toLocaleString('en-US'); }
    function tower(cx, L, color, title, sub) {
      var u = 6, base = 214, wide = 176;
      svg.appendChild(k.s('text', { x: cx, y: 13, class: 'g-wt', style: { fontSize: '13px' }, text: title }));
      for (var i = 0; i < L; i++) {
        var w = L === 1 ? wide : 14 + (wide - 14) * i / (L - 1);
        svg.appendChild(k.s('rect', { x: cx - w / 2, y: base - (L - i) * u, width: w, height: u - 1.4, rx: 1.5, style: { fill: color } }));
      }
      svg.appendChild(k.s('text', { x: cx, y: 229, class: 'g-wt', style: { fontSize: '15px', fill: 'var(--text)' }, text: L + (L === 1 ? ' level' : ' levels') }));
      svg.appendChild(k.s('text', { x: cx, y: 244, class: 'g-wt', style: { fontSize: '12px' }, text: sub }));
    }
    function render() {
      var n = Math.pow(10, exp), f = FAN[fi], lb = levels(2, n), lw = levels(f, n);
      svg.textContent = '';
      tower(112, lb, 'var(--v-compare)', '2 children per node', 'one key per node');
      tower(328, lw, 'var(--v-done)', f + ' children per node', 'up to ' + (f - 1) + ' key' + (f === 2 ? '' : 's') + ' per node');
      vars.set({ keys: num(n), 'binary tree levels': lb, 'wide tree levels': lw, 'unbalanced chain, worst case': num(n) + ' steps' });
      out.firstChild.innerHTML = 'Each level multiplies the number of keys you can reach by the number of children per node. With 2 children you need <b>' + lb + '</b> levels to reach ' + num(n) + ' keys, because 2 multiplied by itself ' + lb + ' times first reaches that number. ' +
        (f === 2 ? 'Raise the children per node to see the stack get shorter.' : 'With ' + f + ' children you need only <b>' + lw + '</b>. If every node is one disk page, that is ' + lw + ' page read' + (lw === 1 ? '' : 's') + ' instead of ' + lb + '.');
    }
    body.appendChild(k.tools(
      k.slider({ label: 'keys stored:', name: 'Keys stored', min: 1, max: 9, value: exp, width: 170, fmt: function (v) { return num(Math.pow(10, v)); }, on: function (v) { exp = v; render(); },
        help: 'How many keys the tree holds. Multiply it by 10 and the binary tree gains about 3 levels, because 2 × 2 × 2 is about 10. The wide tree gains a level only when the keys pass another power of its child count.' }),
      k.slider({ label: 'children per node:', name: 'Children per node', min: 0, max: FAN.length - 1, value: fi, width: 170, fmt: function (v) { return FAN[v]; }, on: function (v) { fi = v; render(); },
        help: 'How wide each node is. Raise it and the right-hand stack gets shorter, because each level multiplies the reachable keys by this number. B-trees in databases use a few hundred, so a billion keys need only 4 levels, that is 4 disk reads.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ================= 6. Lowest common ancestor of two clicked nodes ================= */
  DSA.viz('p11-lca', function (body, k) {
    var root = fromLevel([8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7, null, null, 13, null]);
    var byId = {}, all = [];
    each(root, function (n) { byId[n.id] = n; all.push(n); });
    var p = byId.k9, q = byId.k10, viewMode = 'paths', rnd = k.rng(3);
    var view = treeView(k, 15, 'binary search tree with two chosen nodes');
    var g = view.show(lay(k, root, { dy: 56, pad: 28, top: 14 }));
    var out = k.h('div', { class: 'viz-note' }, k.h('div'));
    function pathTo(t) {
      var path = [];
      (function go(n) { if (!n) return false; path.push(n); if (n === t || go(n.l) || go(n.r)) return true; path.pop(); return false; })(root);
      return path;
    }
    function vs(nodes) { return nodes.map(function (n) { return n.v; }).join(' → '); }
    function render() {
      var ns = {}, es = {}, bd = {}, html;
      if (!q) {
        var only = pathTo(p);
        only.forEach(function (n, i) { ns[n.id] = 'path'; if (i) es[only[i - 1].id + '-' + n.id] = 'active'; });
        ns[p.id] = 'active';
        g.set({ node: ns, edge: es });
        out.firstChild.innerHTML = 'First node: <b>' + p.v + '</b>. Its ancestors are every node on the way up to the root: ' + vs(only.slice().reverse()) + '. Now click a second node.';
        return;
      }
      var a = pathTo(p), b = pathTo(q), i = 0;
      while (i < a.length && i < b.length && a[i] === b[i]) i++;
      var lca = a[i - 1];
      if (viewMode === 'paths') {
        a.forEach(function (n, j) { if (j) es[a[j - 1].id + '-' + n.id] = j < i ? 'path' : 'active'; if (j < i) ns[n.id] = 'path'; });
        b.forEach(function (n, j) { if (j >= i) es[b[j - 1].id + '-' + n.id] = 'compare'; });
        ns[p.id] = 'active'; ns[q.id] = 'compare'; ns[lca.id] = 'done';
        var lo = Math.min(p.v, q.v), hi = Math.max(p.v, q.v), steps = [], cur = root;
        while (cur) {
          if (hi < cur.v) { steps.push('at ' + cur.v + ' both keys are smaller, go left'); cur = cur.l; }
          else if (lo > cur.v) { steps.push('at ' + cur.v + ' both keys are larger, go right'); cur = cur.r; }
          else { steps.push(cur.v + ' is not smaller than ' + lo + ' and not larger than ' + hi + ', so the two keys part here'); break; }
        }
        html = 'Path to ' + p.v + ': ' + vs(a) + '. Path to ' + q.v + ': ' + vs(b) + '. ' +
          (p === q ? 'Both clicks hit the same node, and a node counts as its own ancestor, so the answer is <b>' + lca.v + '</b>. ' : 'The two paths share their first ' + i + ' node' + (i === 1 ? '' : 's') + ' and then split, so the lowest common ancestor is <b>' + lca.v + '</b>' + (lca === p || lca === q ? ' (one of the two nodes is an ancestor of the other)' : '') + '. ') +
          'This tree is a BST, so there is a shortcut that needs no paths: ' + steps.join('; ') + '.';
      } else {
        var ret = {};
        (function rec(n) {
          if (!n) return null;
          if (n === p || n === q) { ret[n.id] = n; return n; }
          var l = rec(n.l), r = rec(n.r), res = l && r ? n : (l || r);
          ret[n.id] = res; return res;
        })(root);
        all.forEach(function (n) {
          if (!(n.id in ret)) { ns[n.id] = 'dim'; return; }
          bd[n.id] = ret[n.id] ? '↑' + ret[n.id].v : '↑null';
          if (ret[n.id]) ns[n.id] = 'frontier';
        });
        all.forEach(function (n) { [n.l, n.r].forEach(function (c) { if (c && ret[c.id]) es[n.id + '-' + c.id] = ret[c.id] === lca && c !== p && c !== q ? 'path' : 'frontier'; }); });
        ns[p.id] = 'active'; ns[q.id] = 'compare'; ns[lca.id] = 'done';
        html = 'Each label is what the call on that node returns to its parent. A call returns the node itself if it is ' + p.v + ' or ' + q.v + ', otherwise whatever non-null value came up from below. ' +
          (lca === p || lca === q ? '<b>' + lca.v + '</b> is found first and returned at once, so nothing below it is visited (faded). No other branch reports anything, so ' + lca.v + ' travels all the way up as the answer.' :
            '<b>' + lca.v + '</b> is the only node that receives a non-null value from <b>both</b> sides, so it returns itself, and every ancestor passes it up unchanged.') +
          ' Nodes that return null hold neither target below them.';
      }
      g.set({ node: ns, edge: es, badge: bd });
      out.firstChild.innerHTML = html;
    }
    view.onNode(function (id) {
      var n = byId[id]; if (!n) return;
      if (p && q) { p = n; q = null; } else q = n;
      render();
    });
    body.appendChild(k.tools(
      k.seg([['paths', 'Paths from the root'], ['returns', 'Recursive returns']], viewMode, function (v) { viewMode = v; render(); }, { name: 'View',
        help: '<b>Paths from the root</b>: the two root-to-node paths, and the last node they share is the answer. <b>Recursive returns</b>: what the one-pass recursive solution returns at each node. The first node where both sides return something is the answer.' }),
      k.button('Random pair', function () {
        p = all[Math.floor(rnd() * all.length)];
        do { q = all[Math.floor(rnd() * all.length)]; } while (q === p);
        render();
      }, '', 'Picks two different nodes for you. You can also click any two nodes in the tree.')));
    body.appendChild(k.stage(view.el));
    body.appendChild(k.legend([['active', 'first node'], ['compare', 'second node'], ['path', 'shared part'], ['done', 'lowest common ancestor'], ['frontier', 'returns a non-null value']]));
    body.appendChild(out);
    render();
  });
})();
