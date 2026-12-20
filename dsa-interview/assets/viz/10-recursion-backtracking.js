/* Widgets for pages/10-recursion-backtracking.html
   p10-stack    the call stack as a pile of notes: factorial or sum of a list, with a code marker
   p10-fib      a recursion tree that grows call by call, with and without a cache
   p10-choices  the decision tree for subsets / orderings: choose, undo, record, with the path as a tape
   p10-queens   N-Queens board (N = 4 to 8): place, clash, back up, with a pruning counter
   p10-word     word search on a grid the reader can edit: mark, explore, restore            */
(function () {
  if (!document.getElementById('p10-style')) {
    var st = document.createElement('style');
    st.id = 'p10-style';
    st.textContent =
      '.p10-pile{display:flex;flex-direction:column-reverse;justify-content:flex-start;gap:6px}' +
      '.p10-fr{display:flex;align-items:baseline;justify-content:space-between;gap:2px 10px;flex-wrap:wrap;border-radius:10px;padding:7px 11px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));font:650 .84rem var(--mono);transition:background .25s,color .25s,border-color .25s}' +
      '.p10-fr span{font:500 .78rem var(--sans)}' +
      '.p10-fr.new{animation:p10-drop .4s cubic-bezier(.3,1.2,.4,1)}' +
      '@keyframes p10-drop{from{transform:translateY(-18px);opacity:0}}' +
      '.p10-desk{margin-top:7px;border-top:3px solid var(--border-strong);padding-top:4px;font:600 .72rem var(--sans);color:var(--text-soft);text-align:center}' +
      '.p10-beats{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 0}' +
      '.p10-beats span{font:650 .78rem var(--sans);padding:4px 12px;border-radius:99px;border:1px solid var(--border);color:var(--text-soft);background:var(--bg-card);transition:background .2s,color .2s,border-color .2s}' +
      '.p10-beats span.on{background:var(--accent);border-color:var(--accent);color:#fff}' +
      'html[data-theme="dark"] .p10-beats span.on{color:#0b0c1e}' +
      '.p10-out{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0;min-height:28px}' +
      '.p10-out span{font:600 .78rem var(--mono);padding:3px 8px;border-radius:8px;background:var(--bg-inset);color:var(--text)}' +
      '.p10-out span.new{background:var(--v-done);color:var(--v-done-ink)}' +
      '.p10-fade{animation:p10-fade .45s}' +
      '@keyframes p10-fade{from{opacity:0}}' +
      '@media (prefers-reduced-motion: reduce){.p10-fr.new,.p10-fade{animation:none}}';
    document.head.appendChild(st);
  }

  /* Place a tree in a 440-unit-wide drawing: leaves are spread evenly, a parent sits above the middle of its children. */
  function layoutTree(nodes, dy, top) {
    var leaf = 0, deep = 0;
    (function lay(nd) {
      deep = Math.max(deep, nd.d);
      if (!nd.kids.length) nd.lx = leaf++;
      else { nd.kids.forEach(lay); nd.lx = (nd.kids[0].lx + nd.kids[nd.kids.length - 1].lx) / 2; }
    })(nodes[0]);
    var gap = Math.min(64, 404 / Math.max(1, leaf - 1));
    nodes.forEach(function (nd) { nd.x = 220 + (nd.lx - (leaf - 1) / 2) * gap; nd.y = top + nd.d * dy; });
    return { r: Math.max(9, Math.min(15, gap / 2 - 2.5)), h: top + deep * dy + 28 };
  }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  /* ---------- 1. The call stack as a pile of notes ---------- */
  DSA.viz('p10-stack', function (body, k) {
    var mode = 'fact', N = 4, list = [3, 5, 2], lastI = -1;
    var SRC = {
      fact: ['long factorial(int n) {', '    if (n <= 1) return 1;   // base case', '    return n * factorial(n - 1);', '}'],
      sum: ['int sum(int[] a, int i) {', '    if (i == a.length) return 0; // base', '    return a[i] + sum(a, i + 1);', '}']
    };
    var pile = k.h('div', { class: 'p10-pile' }), codeBox = k.h('div'), code = null, vars = k.vars();

    function build() {
      var f = [], st = [], calls = 0, deep = 0, fact = mode === 'fact';
      function nm(x) { return fact ? 'factorial(' + x + ')' : 'sum(a, ' + x + ')'; }
      function snap(line, note, isNew) { f.push({ st: k.clone(st), line: line, note: note, isNew: !!isNew, calls: calls, deep: deep }); }
      snap(null, fact
        ? 'You ask for <b>factorial(' + N + ')</b>, which means ' + N + ' × ' + (N > 1 ? (N - 1) + ' × … × 1' : '1') + '. The pile of notes is empty. Each call will add one note on top.'
        : 'You ask for <b>sum(a, 0)</b>: the total of [' + list.join(', ') + '] from index 0 to the end. The pile of notes is empty. Each call will add one note on top.');
      function call(x) {
        var parent = st[st.length - 1];
        if (parent) { parent.s = 'frontier'; parent.msg = 'paused on line 3, waiting for ' + nm(x); }
        var fr = { label: nm(x), s: 'active', msg: fact ? 'n = ' + x : 'i = ' + x };
        st.push(fr); calls++; deep = Math.max(deep, st.length);
        var base = fact ? x <= 1 : x === list.length;
        if (base) {
          snap(1, '<b>' + nm(x) + '</b> is called, so a new note lands on top with its own copy of ' + (fact ? 'n = ' + x : 'i = ' + x) + '. Every note below it is paused.', true);
          fr.s = 'done'; fr.msg = 'base case: returns ' + (fact ? 1 : 0);
          snap(2, fact
            ? 'n is 1, the smallest input. The answer is known without any further call: <b>return 1</b>. The pile stops growing here.'
            : 'i is ' + x + ', which is past the last index. Nothing is left to add, so <b>return 0</b>. The pile stops growing here.');
          st.pop();
          return fact ? 1 : 0;
        }
        var nx = fact ? x - 1 : x + 1;
        snap(3, '<b>' + nm(x) + '</b> is called, so a new note lands on top with its own copy of ' + (fact ? 'n = ' + x : 'i = ' + x) + '. ' +
          (fact ? x + ' is bigger than 1, so line 3 needs factorial(' + nx + ') before it can multiply.' : 'Index ' + x + ' holds ' + list[x] + '. Line 3 needs the sum of the rest, sum(a, ' + nx + '), before it can add.'), true);
        var r = call(nx), v = fact ? x * r : list[x] + r;
        fr.s = 'done'; fr.msg = 'got ' + r + ', returns ' + (fact ? x + ' × ' + r : list[x] + ' + ' + r) + ' = ' + v;
        snap(3, 'The note above is finished and thrown away. It handed <b>' + r + '</b> down to ' + nm(x) + ', which wakes up on line 3 and returns ' +
          (fact ? x + ' × ' + r : list[x] + ' + ' + r) + ' = <b>' + v + '</b>.');
        st.pop();
        return v;
      }
      var ans = call(fact ? N : 0);
      snap(null, 'The pile is empty again and the answer is <b>' + fmt(ans) + '</b>. There ' + (calls === 1 ? 'was 1 call' : 'were ' + calls + ' calls') + ', and at the worst moment ' + pl(deep, 'note') +
        (deep === 1 ? ' was' : ' were') + ' on the pile at once. That is why this recursion uses O(n) memory: one note per waiting call.');
      pile.style.minHeight = (deep * 43) + 'px';
      return f;
    }
    function draw(fr, i) {
      pile.textContent = '';
      fr.st.forEach(function (x, j) {
        var fresh = fr.isNew && j === fr.st.length - 1 && i === lastI + 1 && !k.reduced;
        pile.appendChild(k.h('div', { class: 'p10-fr s-' + x.s + (fresh ? ' new' : '') }, x.label, k.h('span', { text: x.msg })));
      });
      lastI = i;
      code.line(fr.line);
      vars.set({ 'notes on the pile': fr.st.length, 'deepest so far': fr.deep, 'calls made': fr.calls });
    }
    function setCode() { code = k.code(SRC[mode].join('\n')); codeBox.textContent = ''; codeBox.appendChild(code.el); }
    function redo() { lastI = -1; player.set(build()); }

    var seg = k.seg([['fact', 'factorial'], ['sum', 'sum of a list']], mode, function (v) {
      mode = v; sN.style.display = v === 'fact' ? '' : 'none';
      setCode(); redo();
    }, { name: 'Function', help: 'Which recursive function runs. <b>factorial</b> shrinks n by 1 each call. <b>sum of a list</b> adds up a = [3, 5, 2] by moving an index i one step right each call. The pile behaves the same: notes stack up until the base case, then leave one by one with their answers.' });
    var sN = k.slider({ label: 'n =', name: 'n', min: 1, max: 8, value: N, width: 130, on: function (v) { N = v; redo(); },
      help: 'The input to factorial. Raise it by 1 and the pile grows by one note, because each call waits for factorial(n − 1) before it can multiply. The deepest pile is n notes.' });
    body.appendChild(k.tools(seg, sN));
    setCode();
    body.appendChild(k.split(
      k.h('div', k.stage(k.label('call stack: the newest call is on top'), pile, k.h('div', { class: 'p10-desk', text: 'bottom of the pile: whoever asked first' })), vars.el),
      codeBox));
    body.appendChild(k.legend([['active', 'running now'], ['frontier', 'paused, waiting for the call above'], ['done', 'has its answer, about to leave']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 2. A recursion tree that grows as the calls happen ---------- */
  DSA.viz('p10-fib', function (body, k) {
    var N = 5, memo = false, nodes = [], geo = null, lastN = 0;
    var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'recursion tree of fib' });
    var vars = k.vars();

    function run(n, useMemo) {
      var ns = [], f = [], cache = {}, depth = 0, twos = 0;
      function snap(cur, note) {
        f.push({ n: ns.length, st: ns.map(function (x) { return x.s; }), val: ns.map(function (x) { return x.v; }), cur: cur.id, depth: depth, twos: twos, note: note });
      }
      function fib(m, parent) {
        var nd = { id: ns.length, n: m, parent: parent, kids: [], d: parent ? parent.d + 1 : 0, s: 'active', v: null };
        ns.push(nd); if (parent) parent.kids.push(nd);
        depth++; if (m === 2) twos++;
        if (useMemo && cache[m] != null) {
          nd.s = 'path'; nd.v = cache[m];
          snap(nd, 'fib(' + m + ') was worked out earlier and saved. Read <b>' + nd.v + '</b> from the cache. No subtree grows under this node.');
          depth--; return nd.v;
        }
        if (m < 2) {
          nd.s = 'done'; nd.v = m;
          snap(nd, 'fib(' + m + ') is a base case. It returns <b>' + m + '</b> at once and makes no further calls, so it is a leaf of the tree.');
          depth--; return m;
        }
        snap(nd, 'fib(' + m + ') is called. It needs fib(' + (m - 1) + ') and fib(' + (m - 2) + '), so two branches will grow under it. It waits for the left one first.');
        nd.s = 'frontier';
        var a = fib(m - 1, nd), b = fib(m - 2, nd);
        nd.s = 'done'; nd.v = a + b; cache[m] = nd.v;
        snap(nd, 'Both branches under fib(' + m + ') have returned: ' + a + ' + ' + b + ' = <b>' + nd.v + '</b>.' + (useMemo ? ' Save it in the cache under key ' + m + '.' : ''));
        depth--; return nd.v;
      }
      var ans = fib(n, null);
      return { nodes: ns, frames: f, ans: ans };
    }
    function build() {
      var a = run(N, memo), other = run(N, !memo);
      nodes = a.nodes; geo = layoutTree(nodes, 46, 22); lastN = 0;
      var plain = memo ? other.nodes.length : nodes.length, cached = memo ? nodes.length : other.nodes.length;
      var last = a.frames[a.frames.length - 1], fin = k.clone(last);
      fin.fin = true;
      fin.note = 'fib(' + N + ') = <b>' + a.ans + '</b>. The plain version makes <b>' + plain + '</b> calls, one per node. With a cache the same answer takes <b>' + cached +
        '</b>. ' + (memo ? 'Each value is computed once, so the tree is a thin strip.' : 'Most of this tree is the same small subtrees drawn again and again.');
      a.frames.push(fin);
      return a.frames;
    }
    function draw(fr) {
      svg.textContent = '';
      svg.setAttribute('viewBox', '0 0 440 ' + geo.h);
      var r = geo.r, gE = k.s('g'), gN = k.s('g'), gV = k.s('g'), i, nd;
      for (i = 0; i < fr.n; i++) {
        nd = nodes[i];
        if (nd.parent) gE.appendChild(k.s('path', { class: 'g-edge' + (i === fr.cur && !fr.fin ? ' s-active' : ''), d: 'M' + nd.parent.x + ',' + (nd.parent.y + r) + ' L' + nd.x + ',' + (nd.y - r) }));
        var s = fr.st[i];
        if (i === fr.cur && s === 'frontier') s = 'active';
        gN.appendChild(k.s('g', { class: 'g-node s-' + s + (i >= lastN && !k.reduced ? ' p10-fade' : ''), transform: 'translate(' + nd.x + ',' + nd.y + ')' },
          k.s('circle', { r: r }), k.s('text', { text: nd.n, style: { fontSize: r < 12 ? '12px' : '14px' } })));
        if (fr.val[i] != null) gV.appendChild(k.s('text', { class: 'g-wt', x: nd.kids.length ? nd.x + r + 11 : nd.x, y: nd.kids.length ? nd.y - r + 2 : nd.y + r + 9, text: '=' + fr.val[i], style: { fontSize: '12px' } }));
      }
      lastN = fr.n;
      svg.appendChild(gE); svg.appendChild(gN); svg.appendChild(gV);
      vars.set({ 'calls so far': fr.n, 'calls waiting on the stack': fr.fin ? 0 : fr.depth, 'times fib(2) was asked for': fr.twos });
    }
    body.appendChild(k.tools(
      k.slider({ label: 'n =', name: 'n', min: 2, max: 6, value: N, width: 130, on: function (v) { N = v; player.set(build()); },
        help: 'Which Fibonacci number to compute. Each step up almost doubles the node count in plain recursion (fib(6) makes 25 calls), because every call starts two more and the same small values are worked out again and again.' }),
      k.seg([[false, 'plain recursion'], [true, 'with a cache']], memo, function (v) { memo = v; player.set(build()); }, { name: 'Method',
        help: '<b>With a cache</b> stores each answer the first time it is worked out. Later calls for the same n are answered from the cache and start no calls of their own, so the tree shrinks to about 2 × n nodes.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'running now'], ['frontier', 'waiting for its children'], ['done', 'returned (value shown next to it)'], ['path', 'answered from the cache']]));
    var player = k.player({ frames: build(), draw: draw, interval: 900 });
  });

  /* ---------- 3. Decision tree: choose, undo, record ---------- */
  DSA.viz('p10-choices', function (body, k) {
    var mode = 'subsets', items = ['1', '2', '3'], nodes = [], geo = null, res = [], lastN = 0;
    var svg = k.s('svg', { viewBox: '0 0 440 260', role: 'img', 'aria-label': 'decision tree' });
    var tape = k.tape({ n: 4, index: false, ptrs: false, name: 'path: the partial answer being built' });
    var beats = k.h('div', { class: 'p10-beats' }), out = k.h('div', { class: 'p10-out' }), vars = k.vars();
    var BEATS = [['choose', 'choose'], ['skip', 'skip'], ['undo', 'undo'], ['record', 'record a copy']];

    function build() {
      var f = [], path = [], n = items.length, used = [];
      nodes = []; res = [];
      function show() { return '[' + path.join(', ') + ']'; }
      function mk(parent, label) {
        var nd = { id: nodes.length, label: label, parent: parent, kids: [], d: parent ? parent.d + 1 : 0, rec: 0 };
        nodes.push(nd); if (parent) parent.kids.push(nd); return nd;
      }
      function snap(cur, beat, note) { f.push({ n: nodes.length, cur: cur.id, beat: beat, path: path.slice(), res: res.length, note: note }); }
      function record(me, what) {
        res.push(show()); me.rec = res.length;
        snap(me, 'record', what + ' <b>Record a copy</b> of the path: ' + show() + ' is answer number ' + res.length + '.');
      }
      function sub(i, me) {
        if (i === n) { record(me, 'Every item has been decided, so this is the bottom of the tree.'); return; }
        var x = items[i];
        var a = mk(me, '–');
        snap(a, 'skip', 'Decision for <b>' + x + '</b>: first try leaving it out. The path stays ' + show() + '. Go one level down.');
        sub(i + 1, a);
        var b = mk(me, x); path.push(x);
        snap(b, 'choose', 'Now the other branch. <b>Choose</b> ' + x + ': push it onto the path, which becomes ' + show() + '. Then go one level down.');
        sub(i + 1, b);
        path.pop();
        snap(me, 'undo', '<b>Undo</b>: pop ' + x + ' off the path. It is ' + show() + ' again, exactly as this call received it, so the caller can carry on from a clean state.');
      }
      function perm(me) {
        if (path.length === n) { record(me, 'Every slot is filled.'); return; }
        for (var i = 0; i < n; i++) {
          if (used[i]) continue;
          var free = items.filter(function (_, j) { return !used[j]; });
          used[i] = true; path.push(items[i]);
          var c = mk(me, items[i]);
          snap(c, 'choose', 'Slot ' + path.length + ' can take any unused item (' + free.join(', ') + '). <b>Choose</b> ' + items[i] + ': the path becomes ' + show() + '.');
          perm(c);
          path.pop(); used[i] = false;
          snap(me, 'undo', '<b>Undo</b>: pop ' + items[i] + ' and mark it unused. The path is ' + show() + ' again, so the loop can try the next item in this slot.');
        }
      }
      var root = mk(null, '∅');
      snap(root, null, mode === 'subsets'
        ? 'Start with an empty path. For each item in turn there are two branches: leave it out (left, marked –) or take it (right).'
        : 'Start with an empty path. Each level of the tree fills one slot with an item that is not used yet.');
      if (mode === 'subsets') sub(0, root); else perm(root);
      geo = layoutTree(nodes, 50, 22); lastN = 0;
      var leaves = res.length;
      f.push({ n: nodes.length, cur: 0, beat: null, path: [], res: res.length, fin: true,
        note: 'The walk is back at the root with an empty path. It recorded <b>' + leaves + '</b> answer' + (leaves === 1 ? '' : 's') + ', one per leaf' +
          (mode === 'subsets' ? ': 2 branches for each of ' + n + ' items gives 2' + (n > 1 ? ' × 2'.repeat(n - 1) : '') + ' = ' + leaves + '.' : ': ' + items.map(function (_, j) { return n - j; }).join(' × ') + ' = ' + leaves + '.') });
      return f;
    }
    function draw(fr) {
      svg.textContent = '';
      svg.setAttribute('viewBox', '0 0 440 ' + geo.h);
      var r = Math.min(13, geo.r), on = {}, p = nodes[fr.cur];
      while (p) { on[p.id] = 1; p = p.parent; }
      if (fr.fin) on = {};
      var gE = k.s('g'), gN = k.s('g');
      for (var i = 0; i < fr.n; i++) {
        var nd = nodes[i];
        var s = (nd.rec && nd.rec <= fr.res) ? 'done' : null;
        if (on[i]) s = i === fr.cur ? (fr.beat === 'record' ? 'done' : 'active') : 'frontier';
        if (nd.parent) gE.appendChild(k.s('path', { class: 'g-edge' + (on[i] ? ' s-active' : ''), d: 'M' + nd.parent.x + ',' + (nd.parent.y + r) + ' L' + nd.x + ',' + (nd.y - r) }));
        gN.appendChild(k.s('g', { class: 'g-node' + (s ? ' s-' + s : '') + (i >= lastN && !k.reduced ? ' p10-fade' : ''), transform: 'translate(' + nd.x + ',' + nd.y + ')' },
          k.s('circle', { r: r }), k.s('text', { text: nd.label, style: { fontSize: '12px' } })));
      }
      lastN = fr.n;
      svg.appendChild(gE); svg.appendChild(gN);
      tape.set({ items: fr.path.map(function (v) { return { id: 'v' + v, label: v }; }),
        cls: fr.path.map(function (_, j) { return j === fr.path.length - 1 && fr.beat === 'choose' ? 'active' : (fr.beat === 'record' ? 'done' : 'frontier'); }) });
      beats.textContent = '';
      BEATS.forEach(function (b) {
        if (b[0] === 'skip' && mode !== 'subsets') return;
        beats.appendChild(k.h('span', { class: fr.beat === b[0] ? 'on' : '', text: b[1] }));
      });
      out.textContent = '';
      res.slice(0, fr.res).forEach(function (t, j) { out.appendChild(k.h('span', { class: j === fr.res - 1 && fr.beat === 'record' ? 'new' : '', text: t })); });
      if (!fr.res) out.appendChild(k.h('span', { text: 'nothing recorded yet' }));
      vars.set({ 'answers recorded': fr.res + ' of ' + res.length, 'items on the path': fr.path.length });
    }
    function parse(v) {
      var a = String(v).replace(/[\s,;\[\]]+/g, '').split('');
      var max = mode === 'subsets' ? 4 : 3, seen = {};
      if (!a.length || a.length > max) return null;
      for (var i = 0; i < a.length; i++) { if (!/^[A-Za-z0-9]$/.test(a[i]) || seen[a[i]]) return null; seen[a[i]] = 1; }
      return a;
    }
    var field = k.input({ label: 'items: up to 4 different characters', name: 'Items', value: items.join(' '), width: 200,
      help: 'The items to choose from. Add one item and the subsets tree doubles in leaves (2, 4, 8, 16), because every item adds one more take-or-leave level.', on: function (v) {
      var a = parse(v); field.bad(!a); if (a) { items = a; player.set(build()); }
    } });
    var seg = k.seg([['subsets', 'subsets (take or leave)'], ['perms', 'orderings']], mode, function (v) {
      mode = v;
      if (v === 'perms' && items.length > 3) { items = items.slice(0, 3); field.input.value = items.join(' '); }
      field.firstChild.textContent = v === 'perms' ? 'items: up to 3 different characters' : 'items: up to 4 different characters';
      field.bad(false);
      player.set(build());
    }, { name: 'Problem', help: '<b>Subsets</b>: at each level decide take or leave one item, so n items give 2ⁿ leaves. <b>Orderings</b>: at each level pick any item not used yet, so 3 items give 3 × 2 × 1 = 6 leaves. Both use the same choose, explore, undo pattern.' });
    body.appendChild(k.tools(seg, field));
    body.appendChild(k.stage(svg));
    body.appendChild(beats);
    body.appendChild(tape.el);
    body.appendChild(k.label('answers recorded so far'));
    body.appendChild(out);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'where the walk is now'], ['frontier', 'choices made on the way here'], ['done', 'a finished answer']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });

  /* ---------- 4. N-Queens: place, clash, back up ---------- */
  DSA.viz('p10-queens', function (body, k) {
    var N = 6;
    var svg = k.s('svg', { viewBox: '0 0 344 344', role: 'img', 'aria-label': 'chess board', style: { maxWidth: '340px' } });
    var vars = k.vars();
    var code = k.code([
      'for (int c = 0; c < n; c++) {',
      '  if (cols.contains(c)',
      '      || d1.contains(r - c)',
      '      || d2.contains(r + c)) continue;',
      '  cols.add(c); d1.add(r-c); d2.add(r+c);',
      '  place(r + 1);            // explore',
      '  cols.remove(c); d1.remove(r-c);',
      '  d2.remove(r+c);          // undo',
      '}'
    ].join('\n'));

    function build() {
      var cols = [], f = [], placed = 0;
      function attacker(r, c) {
        for (var q = 0; q < r; q++) if (cols[q] === c || q - cols[q] === r - c || q + cols[q] === r + c) return q;
        return -1;
      }
      function brute(row, extra) {
        var b = 0;
        for (var r = 0; r < N; r++) b = b * N + (r < cols.length ? cols[r] : 0);
        return b + (extra ? extra * Math.pow(N, N - 1 - row) : 0);
      }
      function snap(o, extra) { o.cols = cols.slice(); o.placed = placed; o.brute = brute(o.row, extra); o.bad = o.bad || []; o.tried = o.tried || []; f.push(o); }
      function list(a) { return a.length === 1 ? 'column ' + a[0] : 'columns ' + a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
      snap({ row: -1, line: null, note: 'Goal: one queen in each of the ' + N + ' rows, with no two sharing a column or a diagonal. Work down row by row and try the columns left to right.' });
      function place(r) {
        if (r === N) return true;
        var bad = [], tried = [];
        for (var c = 0; c < N; c++) {
          var a = attacker(r, c);
          if (a >= 0) { bad.push({ c: c, by: a }); continue; }
          cols[r] = c; placed++;
          var bc = bad.map(function (x) { return x.c; });
          snap({ row: r, at: c, bad: bad.slice(), tried: tried.slice(), line: [5, 6],
            note: 'Row ' + r + ': ' + (bc.length ? list(bc) + (bc.length === 1 ? ' is' : ' are') + ' attacked by a queen above (red). ' : '') +
              (tried.length ? 'Already tried without success: ' + list(tried) + '. ' : '') +
              'Column ' + c + ' is free in all three sets, so place a queen there' + (r === N - 1 ? '.' : ' and move on to row ' + (r + 1) + '.') });
          if (place(r + 1)) return true;
          cols.length = r;
          snap({ row: r, undo: c, bad: bad.slice(), tried: tried.slice(), line: [7, 8],
            note: 'Back in row ' + r + '. Nothing below worked with a queen in column ' + c + ', so lift it: remove ' + c + ', ' + (r - c) + ' and ' + (r + c) + ' from the three sets. The loop moves to the next column.' }, c + 1);
          tried.push(c);
        }
        snap({ row: r, bad: bad.slice(), tried: tried.slice(), dead: true, line: [2, 3, 4],
          note: 'Row ' + r + ': every column is attacked' + (tried.length ? ' or already tried' : '') + '. No queen fits here, so the rows below are never looked at. Return to row ' + (r - 1) + '.' }, N);
        return false;
      }
      place(0);
      var last = f[f.length - 1], fin = k.clone(last);
      fin.fin = true; fin.line = null; fin.brute = last.brute + 1;
      fin.note = 'A queen sits safely in every row: a solution, found after placing <b>' + fmt(placed) + '</b> queens. A search that fills all ' + N +
        ' rows first and checks at the end would have built <b>' + fmt(fin.brute) + '</b> full boards to reach this same one.';
      f.push(fin);
      return f;
    }
    function draw(fr) {
      svg.textContent = '';
      var S = 320 / N, ox = 20, oy = 4, r, c, badAt = {};
      fr.bad.forEach(function (b) { badAt[b.c] = b.by; });
      for (r = 0; r < N; r++) {
        svg.appendChild(k.s('text', { class: 'g-wt', x: 9, y: oy + r * S + S / 2, text: r, style: { fontSize: '12px' } }));
        svg.appendChild(k.s('text', { class: 'g-wt', x: ox + r * S + S / 2, y: oy + 320 + 11, text: r, style: { fontSize: '12px' } }));
        for (c = 0; c < N; c++) {
          var q = fr.cols[r] === c, st = null, t = '';
          if (q) { st = fr.fin ? 'done' : (r === fr.row && fr.at === c ? 'active' : 'frontier'); t = 'Q'; }
          else if (r === fr.row) {
            if (badAt[c] != null) { st = 'bad'; t = '×'; }
            else if (fr.undo === c) { st = 'compare'; t = 'Q'; }
            else if (fr.tried.indexOf(c) >= 0) { st = 'dim'; t = '·'; }
          }
          var g = k.s('g', { class: 'g-node' + (st ? ' s-' + st : ''), transform: 'translate(' + (ox + c * S) + ',' + (oy + r * S) + ')' },
            k.s('rect', { x: 1.5, y: 1.5, width: S - 3, height: S - 3, rx: 5 }),
            (r + c) % 2 ? k.s('rect', { x: 1.5, y: 1.5, width: S - 3, height: S - 3, rx: 5, style: { fill: 'var(--text)', opacity: st ? 0 : 0.09, stroke: 'none' } }) : null,
            k.s('text', { x: S / 2, y: S / 2, text: t, style: { fontSize: Math.round(Math.max(13, S * 0.42)) + 'px' } }));
          svg.appendChild(g);
        }
      }
      fr.bad.forEach(function (b) {
        svg.appendChild(k.s('path', { class: 'g-edge s-bad', 'stroke-dasharray': '3 5', style: { strokeWidth: 2, opacity: 0.7 },
          d: 'M' + (ox + fr.cols[b.by] * S + S / 2) + ',' + (oy + b.by * S + S / 2) + ' L' + (ox + b.c * S + S / 2) + ',' + (oy + fr.row * S + S / 2) }));
      });
      code.line(fr.line);
      var d1 = [], d2 = [];
      fr.cols.forEach(function (cc, rr) { d1.push(rr - cc); d2.push(rr + cc); });
      vars.set({
        'queens placed, with pruning': fmt(fr.placed),
        'full boards a check-at-the-end search needs': fmt(fr.brute),
        'cols': '{' + fr.cols.join(', ') + '}', 'd1 (r − c)': '{' + d1.join(', ') + '}', 'd2 (r + c)': '{' + d2.join(', ') + '}'
      });
    }
    body.appendChild(k.tools(k.h('label', { class: 'viz-field', style: { flex: '0 0 auto' } }, 'board size n',
      k.seg([4, 5, 6, 7, 8], N, function (v) { N = v; player.set(build()); }, { name: 'Board size n',
        help: 'The board is n × n with n queens. Bigger boards make both counters climb, but <b>full boards a check-at-the-end search needs</b> climbs far faster, because pruning drops a whole branch the moment a square is attacked.' }))));
    body.appendChild(k.split(k.stage(svg), k.h('div', code.el, vars.el)));
    body.appendChild(k.legend([['active', 'queen just placed'], ['frontier', 'queens placed earlier'], ['bad', 'square attacked from above'], ['compare', 'queen being lifted'], ['done', 'solution']]));
    var player = k.player({ frames: build(), draw: draw, interval: 650 });
  });

  /* ---------- 5. Word search: mark, explore, restore ---------- */
  DSA.viz('p10-word', function (body, k) {
    var rows = ['ABCE', 'SFCS', 'ADEE'], word = 'ABCCED', grid = null, holder = k.h('div'), LIMIT = 400;
    var tape = k.tape({ index: false, name: 'the word, letter by letter' });
    var vars = k.vars();

    function build() {
      var b = rows.map(function (r) { return r.split(''); }), R = b.length, C = b[0].length, w = word;
      var f = [], path = [], calls = 0, backs = 0, STOP = {};
      function snap(o) {
        if (f.length >= LIMIT) throw STOP;
        o.path = path.map(function (p) { return p.slice(); }); o.calls = calls; o.backs = backs; f.push(o);
      }
      function at(r, c) { return '(row ' + r + ', column ' + c + ')'; }
      function dfs(r, c, i, quiet) {
        if (i === w.length) return true;
        if (r < 0 || r >= R || c < 0 || c >= C) return false;
        if (b[r][c] === '#') {
          if (!quiet) { calls++; snap({ look: [r, c], i: i, note: 'The cell at ' + at(r, c) + ' is already on the current path, and a cell may be used only once. Return false.' }); }
          return false;
        }
        if (b[r][c] !== w[i]) {
          if (!quiet) { calls++; snap({ look: [r, c], i: i, note: 'Letter ' + (i + 1) + ' of the word is <b>' + w[i] + '</b>, but ' + at(r, c) + ' holds ' + b[r][c] + '. Wrong letter: return false at once.' }); }
          return false;
        }
        calls++;
        var saved = b[r][c]; b[r][c] = '#'; path.push([r, c]);
        snap({ i: i, note: at(r, c) + ' holds <b>' + saved + '</b>, letter ' + (i + 1) + ' of the word. Mark the cell as used. ' +
          (i === w.length - 1 ? 'That was the last letter.' : 'Now try its four neighbours for <b>' + w[i + 1] + '</b>: down, up, right, left.') });
        var found = dfs(r + 1, c, i + 1) || dfs(r - 1, c, i + 1) || dfs(r, c + 1, i + 1) || dfs(r, c - 1, i + 1);
        if (found) return true;
        b[r][c] = saved; path.pop(); backs++;
        snap({ i: i, undo: [r, c], note: 'No neighbour of ' + at(r, c) + ' continues with ' + w[i + 1] + '. Restore the letter ' + saved + ' so other paths may use this cell, and step back.' });
        return false;
      }
      snap({ i: 0, note: 'Look for <b>' + w + '</b> as a path of side-by-side cells. Any cell holding ' + w[0] + ' can be the start, so each one is tried in turn.' });
      try {
        var ok = false;
        for (var r = 0; r < R && !ok; r++) for (var c = 0; c < C && !ok; c++) ok = dfs(r, c, 0, true);
        f.push({ path: path.map(function (p) { return p.slice(); }), calls: calls, backs: backs, fin: true, found: ok, i: ok ? w.length : 0,
          note: ok ? '<b>Found.</b> The green cells spell ' + w + '. The search looked at ' + pl(calls, 'cell') + ' and stepped back ' + pl(backs, 'time') + '.'
                   : '<b>Not found.</b> Every start and every path was tried: ' + pl(calls, 'cell') + ' looked at, ' + pl(backs, 'step') + ' back. All marks are restored, so the board is unchanged.' });
      } catch (e) {
        if (e !== STOP) throw e;
        f.push({ path: path.map(function (p) { return p.slice(); }), calls: calls, backs: backs, fin: true, found: false, cut: true, i: 0,
          note: 'Stopped after ' + LIMIT + ' steps. A board full of the same letter gives every cell several ways to continue, so the number of paths multiplies at each step. This is the exponential worst case.' });
      }
      return f;
    }
    function mk() {
      grid = k.grid({ rows: rows.length, cols: rows[0].length });
      holder.textContent = ''; holder.appendChild(grid.el);
    }
    function draw(fr) {
      var on = {}, lastKey = null;
      fr.path.forEach(function (p, j) { on[p[0] + ',' + p[1]] = j + 1; lastKey = p[0] + ',' + p[1]; });
      grid.set({
        v: function (r, c) { return rows[r][c]; },
        cls: function (r, c) {
          var key = r + ',' + c;
          if (fr.look && fr.look[0] === r && fr.look[1] === c) return 'bad';
          if (fr.undo && fr.undo[0] === r && fr.undo[1] === c) return 'compare';
          if (on[key]) return fr.fin && fr.found ? 'done' : (key === lastKey && !fr.look && !fr.undo ? 'active' : 'frontier');
          return null;
        }
      });
      var m = fr.path.length;
      tape.set({ items: word.split('').map(function (ch, j) { return { id: 'w' + j, label: ch }; }),
        cls: word.split('').map(function (_, j) { return j < m ? (fr.fin && fr.found ? 'done' : 'frontier') : (j === fr.i && fr.look ? 'bad' : null); }),
        ptrs: fr.fin ? {} : { i: fr.i } });
      vars.set({ 'letters matched': m + ' of ' + word.length, 'cells looked at': fr.calls, 'steps back': fr.backs });
    }
    function redo() { mk(); player.set(build()); }
    var inWord = k.input({ label: 'word (1-8 letters)', name: 'Word', value: word, width: 130,
      help: 'The word to find on this board. Each step marks its cell so the trail cannot use it twice, and writes the letter back on the way out. A word that is not there ends with every start cell tried.', on: function (v) {
      v = String(v).toUpperCase().trim(); var ok = /^[A-Z]{1,8}$/.test(v);
      inWord.bad(!ok); if (ok) { word = v; redo(); }
    } });
    function preset(wd) { return k.button(wd, function () { word = wd; inWord.input.value = wd; inWord.bad(false); redo(); }); }
    var wRow = k.tools(preset('ABCCED'), preset('SEE'), preset('ABCB'), preset('ASADFB'));
    k.explain('Example words', 'Words to try on this board. <b>ABCCED</b>, <b>SEE</b> and <b>ASADFB</b> are found; SEE needs one step back first. <b>ABCB</b> fails, because the only B nearby is already marked on the trail when it is needed again.', wRow);
    body.appendChild(k.tools(inWord));
    body.appendChild(wRow);
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(tape.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell just marked'], ['frontier', 'on the current path'], ['bad', 'rejected'], ['compare', 'being restored'], ['done', 'the word']]));
    var player = k.player({ frames: build(), draw: draw, interval: 900 });
  });
})();
