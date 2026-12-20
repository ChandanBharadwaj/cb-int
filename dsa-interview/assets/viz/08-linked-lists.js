/* Widgets for pages/08-linked-lists.html
   p08-insert   insert in the middle: an array shifts cells, a list re-points two arrows (and may have to walk)
   p08-memory   where the bytes live: one int[] block against scattered 24-byte nodes, counted in cache lines
   p08-reverse  reversal with prev / curr / next, one arrow flipped per pass, plus the "flip before saving" bug
   p08-nth      remove the n-th node from the end with a fixed gap between two references and a dummy head
   p08-merge    merge two sorted lists: a dummy head and a tail reference thread the existing nodes together
   p08-floyd    fast and slow on a rho-shaped list: detect the loop, then find where it starts

   All list pictures share one small drawing helper (Chain): node boxes with a value part and a next part,
   arrows that are always one cubic curve so they can morph when re-pointed, and reference tags that glide. */

(function () {
  if (!document.getElementById('p08-style')) {
    var st = document.createElement('style');
    st.id = 'p08-style';
    st.textContent =
      '.p08-a{transition:d .45s cubic-bezier(.3,1.1,.4,1),stroke .3s,stroke-width .3s,opacity .3s}' +
      'svg .p08-n line{stroke:var(--l,var(--v-idle-line));stroke-width:1.4}' +
      'svg .p08-n circle.p08-dot{fill:var(--i,var(--v-idle-ink));stroke:none;stroke-width:0}' +
      'svg .p08-n.p08-dummy rect{stroke-dasharray:4 3}' +
      'svg .p08-n.s-gone{opacity:0}' +
      '.p08-tag rect{fill:var(--f,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.3}' +
      '.p08-tag text{font:700 12px var(--mono);fill:var(--i,var(--text));text-anchor:middle;dominant-baseline:central}' +
      'svg text.p08-x{font:650 12px var(--mono)}' +
      'svg text.p08-x.s-dim{opacity:.35}' +
      'svg text.p08-big{font:700 12.5px var(--sans);fill:var(--text);stroke:none}' +
      '.p08-cell{stroke:var(--v-stage);stroke-width:1}' +
      '.p08-brk{fill:none;stroke:var(--accent);stroke-width:2;transition:d .45s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
      '@media (prefers-reduced-motion: reduce){.p08-a,.p08-brk{transition:none}}';
    document.head.appendChild(st);
  }

  var seq = 0;
  function pt(p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }
  function cub(a, c1, c2, b) { return 'M' + pt(a) + ' C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(b); }
  function line(a, b) {
    return cub(a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + (b[0] - a[0]) * 2 / 3, a[1] + (b[1] - a[1]) * 2 / 3], b);
  }
  function cls(base, st) { return base + (st ? ' ' + String(st).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : ''); }
  var MARKS = ['idle', 'active', 'compare', 'done', 'frontier', 'path', 'bad'];

  /* Chain: a keyed SVG scene. set({ nodes, arrows, tags, texts }) creates, updates and removes by id.
     nodes  { id, x, y, v, st, dummy }            box with top-left at x,y   (or { r } for a circle centred at x,y)
     arrows { id, d, st }                         d is one cubic (use line / cub)
     tags   { id, label, x, y, st }               pill centred at x,y
     texts  { id, x, y, t, st, big }                                                                   */
  function Chain(k, o) {
    var VW = o.vw || 28, PW = o.pw || 16, H = o.nh || 30, W = VW + PW, mid = 'p08m' + (++seq) + '-';
    var defs = k.s('defs');
    MARKS.forEach(function (m) {
      defs.appendChild(k.s('marker', { id: mid + m, viewBox: '0 0 10 10', refX: 8.6, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' },
        k.s('path', { d: 'M0,1 L10,5 L0,9 z', style: { fill: m === 'idle' ? 'var(--svg-stroke)' : 'var(--v-' + m + ')' } })));
    });
    var gX = k.s('g'), gA = k.s('g'), gN = k.s('g'), gT = k.s('g');
    var svg = k.s('svg', { viewBox: '0 0 ' + o.w + ' ' + o.h, role: 'img', 'aria-label': o.label }, defs, gX, gA, gN, gT);
    var N = {}, A = {}, T = {}, X = {};
    function sweep(map, seen) { Object.keys(map).forEach(function (id) { if (!seen[id]) { map[id].remove(); delete map[id]; } }); }
    function move(el, x, y) { el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
    function glide(el) { if (!k.reduced) el.classList.add('viz-glide'); }
    return {
      el: svg, VW: VW, PW: PW, H: H, W: W,
      out: function (n) { return [n.x + VW + PW / 2, n.y + H / 2]; },
      left: function (n) { return [n.x - 3, n.y + H / 2]; },
      top: function (n) { return [n.x + VW / 2, n.y - 3]; },
      bottom: function (n) { return [n.x + VW / 2, n.y + H + 3]; },
      mid: function (n) { return n.x + W / 2; },
      set: function (s) {
        var seen = {};
        (s.nodes || []).forEach(function (n) {
          seen[n.id] = 1;
          var g = N[n.id];
          if (!g) {
            g = N[n.id] = n.r
              ? k.s('g', {}, k.s('circle', { r: n.r }), k.s('text'))
              : k.s('g', {}, k.s('rect', { x: 0, y: 0, width: W, height: H, rx: 7 }), k.s('line', { x1: VW, x2: VW, y1: 0, y2: H }),
                  k.s('circle', { class: 'p08-dot', cx: VW + PW / 2, cy: H / 2, r: 2.6 }), k.s('text', { x: VW / 2, y: H / 2 + 0.5 }));
            move(g, n.x, n.y); gN.appendChild(g); glide(g);
          }
          move(g, n.x, n.y);
          var t = g.lastChild, v = n.v == null ? '' : String(n.v);
          if (t.textContent !== v) t.textContent = v;
          g.setAttribute('class', cls('g-node p08-n' + (n.dummy ? ' p08-dummy' : '') + (k.reduced ? '' : ' viz-glide'), n.st));
        });
        sweep(N, seen); seen = {};
        (s.arrows || []).forEach(function (a) {
          seen[a.id] = 1;
          var p = A[a.id];
          if (!p) { p = A[a.id] = k.s('path'); gA.appendChild(p); }
          p.setAttribute('d', a.d);
          var m = String(a.st || '').split(/\s+/)[0];
          p.setAttribute('class', cls('g-edge p08-a', a.st));
          p.setAttribute('marker-end', 'url(#' + mid + (MARKS.indexOf(m) > 0 ? m : 'idle') + ')');
        });
        sweep(A, seen); seen = {};
        (s.tags || []).forEach(function (t) {
          seen[t.id] = 1;
          var g = T[t.id];
          if (!g) { g = T[t.id] = k.s('g', {}, k.s('rect', { height: 18, y: -9, rx: 9 }), k.s('text', { y: 0.5 })); move(g, t.x, t.y); gT.appendChild(g); glide(g); }
          move(g, t.x, t.y);
          var w = Math.max(20, String(t.label).length * 7.4 + 12);
          g.firstChild.setAttribute('width', w); g.firstChild.setAttribute('x', -w / 2);
          if (g.lastChild.textContent !== String(t.label)) g.lastChild.textContent = t.label;
          g.setAttribute('class', cls('p08-tag' + (k.reduced ? '' : ' viz-glide'), t.st));
        });
        sweep(T, seen); seen = {};
        (s.texts || []).forEach(function (t) {
          seen[t.id] = 1;
          var e = X[t.id];
          if (!e) { e = X[t.id] = k.s('text'); gX.appendChild(e); }
          e.setAttribute('x', t.x); e.setAttribute('y', t.y);
          if (e.textContent !== String(t.t)) e.textContent = t.t;
          e.setAttribute('class', cls(t.big ? 'g-wt p08-big' : 'g-wt p08-x', t.st));
        });
        sweep(X, seen);
      }
    };
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  /* ---------- 1. Insert in the middle: shift cells, or re-point two arrows ---------- */
  DSA.viz('p08-insert', function (body, k) {
    var vals = [10, 20, 30, 40, 50, 60], pos = 2, mode = 'head', NEW = 77;
    var tape = k.tape({ ptrs: false, name: 'array, with one spare slot at the end' });
    var ch = Chain(k, { w: 440, h: 172, label: 'a linked list and the node being inserted' });
    var vars = k.vars();
    var X0 = 22, SP = 62, RY = 50, NY = 112;

    function build() {
      var n = vals.length, f = [];
      var arr = vals.map(function (v, i) { return { id: 'a' + i, v: v }; });
      arr.push({ id: 'gap', v: null, label: '' });
      var S = { arr: arr, hot: -1, moved: 0, hops: 0, writes: 0, pred: null, nv: false, w1: false, w2: false, part: 'array' };
      function snap(note) { var c = {}; Object.keys(S).forEach(function (key) { c[key] = S[key]; }); c.arr = S.arr.slice(); c.note = note; f.push(c); }
      snap('Goal: put <b>' + NEW + '</b> at index ' + pos + ' of both structures. The array goes first. Its cells sit side by side in memory, so index ' + pos + ' is only free after everything from there to the end has moved.');
      for (var j = n - 1; j >= pos; j--) {
        var t = S.arr[j]; S.arr[j] = S.arr[j + 1]; S.arr[j + 1] = t; S.moved++; S.hot = j + 1;
        snap('Copy <b>' + t.v + '</b> from index ' + j + ' to index ' + (j + 1) + '. Start from the right end, or a value would be overwritten before it is copied. Cells moved so far: ' + S.moved + '.');
      }
      S.arr[pos] = { id: 'new', v: NEW }; S.hot = pos;
      snap((S.moved ? 'Index ' + pos + ' is free now. ' : 'The spare slot is already at index ' + pos + ', so nothing had to move. ') + 'Write <b>' + NEW + '</b> there. The array moved ' + plural(S.moved, 'cell') + ' for one insert.');
      S.hot = -1; S.part = 'list';
      if (pos === 0) snap('Now the linked list. The new node goes in front of the first node, so there is no earlier node to find.');
      else if (mode === 'hold') { S.pred = pos - 1; snap('Now the linked list. You already hold a reference to the node before the spot, <b>' + vals[pos - 1] + '</b> (for example a hash map handed it to you). Call it <b>pred</b>. No walking is needed.'); }
      else {
        S.pred = 0;
        snap('Now the linked list. You only have <b>head</b>. To insert at index ' + pos + ' you need the node at index ' + (pos - 1) + ', called <b>pred</b>, and the only way to reach it is to follow arrows from the head.');
        for (var h = 1; h <= pos - 1; h++) { S.pred = h; S.hops = h; snap('Follow one <code>next</code> arrow to <b>' + vals[h] + '</b>. Hops so far: ' + h + '. A list cannot jump to an index: reaching index i costs i hops.'); }
      }
      S.nv = true;
      snap('Create a new node holding <b>' + NEW + '</b>. It can live anywhere in memory. Nothing points to it yet and its own arrow is empty.');
      S.w1 = true; S.writes = 1;
      snap('First arrow: point the new node at ' + (pos < n ? '<b>' + vals[pos] + '</b>' : '<b>null</b>, because it will be the last node') + '. Do this first. ' + (pos === 0 ? '<b>head</b>' : 'pred\'s arrow') + ' is the only route to the rest of the list, so copy it before you change it.');
      S.w2 = true; S.writes = 2;
      snap('Second arrow: re-point ' + (pos === 0 ? '<b>head</b>' : '<b>pred</b>, the node ' + vals[pos - 1] + ',') + ' at the new node. The insert is finished. No other node was touched or moved.');
      snap('Result: the array moved <b>' + plural(S.moved, 'cell') + '</b>. The list wrote <b>2 arrows</b> after ' + (S.hops ? '<b>' + plural(S.hops, 'hop') + '</b> to get there' : 'no walking') + '. ' +
        (mode === 'head' && pos > 1 ? 'The array pays for the items after the spot. The list pays for the nodes before it.' : 'The list wins here because it was already standing at the spot.'));
      return f;
    }
    function draw(fr) {
      var n = vals.length;
      tape.set({ items: fr.arr, cls: fr.arr.map(function (it, p) { return p === fr.hot ? (it.id === 'new' ? 'done' : 'active') : it.id === 'new' ? 'done' : it.id === 'gap' ? 'dim' : null; }) });
      var nodes = vals.map(function (v, i) { return { id: 'n' + i, x: X0 + i * SP, y: RY, v: v, st: fr.part === 'list' && i === fr.pred ? 'active' : null }; });
      var nw = { id: 'new', x: Math.max(4, X0 + pos * SP - 31), y: NY, v: NEW, st: fr.w2 ? 'done' : 'compare' };
      var nullAt = [X0 + n * SP + 8, RY + 15], arrows = [], tags = [];
      for (var i = 0; i < n; i++) {
        var a = ch.out(nodes[i]);
        if (i === pos - 1 && fr.w2) { var tp = ch.top(nw); arrows.push({ id: 'e' + i, st: 'done', d: cub(a, [a[0], a[1] + 28], [tp[0], tp[1] - 26], tp) }); }
        else arrows.push({ id: 'e' + i, d: line(a, i < n - 1 ? ch.left(nodes[i + 1]) : [nullAt[0] - 16, nullAt[1]]) });
      }
      if (fr.nv) {
        nodes.push(nw);
        if (fr.w1) {
          var o = ch.out(nw), to = pos < n ? ch.bottom(nodes[pos]) : [nullAt[0], nullAt[1] + 12];
          arrows.push({ id: 'enew', st: 'done', d: cub(o, [o[0] + 20, o[1]], [to[0], to[1] + 26], to) });
        }
      }
      var headOnNew = pos === 0 && fr.w2;
      tags.push({ id: 'head', label: 'head', x: headOnNew ? ch.mid(nw) : ch.mid(nodes[0]), y: headOnNew ? NY + ch.H + 13 : RY - 13, st: headOnNew ? 'done' : null });
      if (fr.pred != null) tags.push({ id: 'pred', label: 'pred', x: ch.mid(nodes[fr.pred]), y: RY - 13 - (fr.pred === 0 ? 20 : 0), st: 'active' });
      ch.set({ nodes: nodes, arrows: arrows, tags: tags, texts: [{ id: 'null', x: nullAt[0], y: nullAt[1], t: 'null' }] });
      vars.set({ 'array: cells moved': fr.moved, 'list: hops walked': fr.hops, 'list: arrows written': fr.writes });
    }
    var sl = k.slider({ label: 'insert at index', name: 'Insert at index', min: 0, max: vals.length, value: pos, width: 130, on: function (v) { pos = Math.min(v, vals.length); player.set(build()); },
      help: 'Where 77 goes. Move it left and the array must shift more cells (6 at index 0, none at index 6), because every cell after the spot slides one place right. The list never moves a node: it writes 2 arrows wherever the spot is.' });
    var seg = k.seg([['head', 'I only have head'], ['hold', 'I hold the node before']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Starting point',
      help: 'What the list code is given. <b>I only have head</b>: it must first walk node by node to the spot, so <b>hops walked</b> grows with the index. <b>I hold the node before</b>: no walk at all, only the 2 arrow writes. That is the case where a list insert is O(1).' });
    body.appendChild(k.tools(sl, seg));
    body.appendChild(k.stage(tape.el, k.label('linked list'), ch.el));
    body.appendChild(vars.el);
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ---------- 2. Where the bytes live: one block against scattered nodes ---------- */
  DSA.viz('p08-memory', function (body, k) {
    var n = 12, mode = 'aged', seed = 5;   // 12 ints fill exactly one 64-byte line as an array
    var COLS = 16, CW = 26, CH = 14, RG = 4, X0 = 12, ROWS = 10;
    var svgA = k.s('svg', { viewBox: '0 0 440 34', role: 'img', 'aria-label': 'memory layout of an int array' });
    var svg = k.s('svg', { viewBox: '0 0 440 182', role: 'img', 'aria-label': 'memory layout of a linked list' });
    var labA = k.label(''), labL = k.label('');
    var mid = 'p08mem' + (++seq);
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note' }, k.h('div'));
    function cell(col, row, y0, st, dim) {
      return k.s('rect', { class: 'p08-cell', x: X0 + col * CW, y: y0 + row * (CH + RG), width: CW, height: CH, rx: 3,
        style: { fill: st ? 'var(--v-' + st + ')' : 'var(--v-idle)', opacity: dim ? 0.45 : 1 } });
    }
    function render() {
      svg.textContent = ''; svgA.textContent = '';
      svg.appendChild(k.s('defs', k.s('marker', { id: mid, viewBox: '0 0 10 10', refX: 8.6, refY: 5, markerWidth: 7, markerHeight: 7, markerUnits: 'userSpaceOnUse', orient: 'auto' },
        k.s('path', { d: 'M0,1 L10,5 L0,9 z', style: { fill: 'var(--v-active)' } }))));
      var i, c, r, yA = 1, yL = 2;
      labA.textContent = 'int[' + n + ']: one block of ' + (16 + 4 * n) + ' bytes';
      labL.textContent = 'linked list of ' + n + ' nodes, 24 bytes each (outlined node = head)';
      var aCells = 4 + n, aLines = Math.ceil(aCells / COLS);
      for (r = 0; r < 2; r++) for (c = 0; c < COLS; c++) {
        i = r * COLS + c;
        svgA.appendChild(cell(c, r, yA, i < 4 ? 'frontier' : i < aCells ? 'done' : null, i >= aCells));
      }
      /* each node takes 6 cells of 4 bytes: 3 header, 1 value, 1 next, 1 padding */
      var starts = [];
      if (mode === 'fresh') for (i = 0; i < n; i++) starts.push(i * 6);
      else {
        var rnd = k.rng(seed), slots = [];
        for (i = 0; i < ROWS * 2; i++) slots.push(i);
        for (i = slots.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = slots[i]; slots[i] = slots[j]; slots[j] = t; }
        for (i = 0; i < n; i++) starts.push(slots[i] * 8);
      }
      var kind = {};
      starts.forEach(function (s0) { kind[s0] = kind[s0 + 1] = kind[s0 + 2] = 'frontier'; kind[s0 + 3] = 'done'; kind[s0 + 4] = 'active'; kind[s0 + 5] = 'pad'; });
      var lines = {};
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        var kd = kind[r * COLS + c];
        if (kd) lines[r] = 1;
        svg.appendChild(cell(c, r, yL, kd === 'pad' ? null : kd, !kd));
      }
      function at(ci, dx) { return [X0 + (ci % COLS) * CW + dx, yL + Math.floor(ci / COLS) * (CH + RG) + CH / 2]; }
      for (i = 0; i + 1 < n; i++) {
        var a = at(starts[i] + 4, CW / 2), b = at(starts[i + 1], 3);
        var bow = a[1] === b[1] ? -12 : 0;
        svg.appendChild(k.s('path', { class: 'g-edge s-active', style: { strokeWidth: 1.5, opacity: 0.8 }, 'marker-end': 'url(#' + mid + ')',
          d: cub(a, [a[0] + (b[0] - a[0]) / 3, a[1] + bow], [a[0] + (b[0] - a[0]) * 2 / 3, b[1] + bow], b) }));
      }
      var first = at(starts[0], 0);
      svg.appendChild(k.s('rect', { x: first[0] - 1.5, y: first[1] - CH / 2 - 1.5, width: Math.min(6 * CW, X0 + COLS * CW - first[0]) + 3, height: CH + 3, rx: 4, style: { fill: 'none', stroke: 'var(--text)', strokeWidth: 2 } }));
      var lLines = Object.keys(lines).length;
      vars.set({ 'array bytes': 16 + 4 * n, 'list bytes': 24 * n, 'array cache lines': aLines, 'list cache lines': lLines });
      note.firstChild.innerHTML = 'To read all ' + n + ' values the processor must load <b>' + plural(aLines, 'cache line') + '</b> for the array and <b>' + lLines + '</b> for the list. ' +
        (mode === 'fresh'
          ? 'These nodes were created one after another, so they sit back to back. The list still takes ' + (24 * n) + ' bytes against ' + (16 + 4 * n) + ', because every node carries its own header and arrow.'
          : 'These nodes were created at different times, between other objects. Each arrow leads to a different line, and the processor cannot fetch it early, because the address of the next node is stored inside the current one.');
    }
    var seg = k.seg([['aged', 'Scattered nodes'], ['fresh', 'Nodes created together']], mode, function (v) { mode = v; render(); }, { name: 'Node layout',
      help: 'Where the 12 nodes sit in memory. <b>Scattered nodes</b> were created at different times, so the arrows jump between rows and the list touches many cache lines. <b>Nodes created together</b> sit back to back, so fewer lines are touched, but the list still needs 288 bytes against the array\'s 64, because every node carries a header and an arrow.' });
    body.appendChild(k.tools(seg,
      k.button('Scatter again', function () { seed++; mode = 'aged'; seg.set('aged'); render(); }, '',
        'Places the 12 nodes at new random spots. The count of <b>list cache lines</b> changes, but it stays far above the array\'s 1 line.')));
    body.appendChild(k.stage(labA, svgA, labL, svg));
    body.appendChild(k.legend([['done', 'your data (4-byte int)'], ['frontier', 'object header'], ['active', 'next reference'], ['', 'padding or other memory']]));
    body.appendChild(vars.el);
    body.appendChild(note);
    render();
  });

  /* ---------- 3. Reversal with three references ---------- */
  DSA.viz('p08-reverse', function (body, k) {
    var vals = [1, 2, 3, 4], bug = false;
    var ch = Chain(k, { w: 440, h: 128, label: 'a linked list being reversed' });
    var vars = k.vars();
    var good = k.code([
      'ListNode prev = null, curr = head;',
      'while (curr != null) {',
      '    ListNode next = curr.next; // save',
      '    curr.next = prev;          // flip',
      '    prev = curr;               // grow',
      '    curr = next;               // step',
      '}',
      'return prev;               // new head'
    ].join('\n'));
    var bad = k.code([
      'ListNode prev = null, curr = head;',
      'while (curr != null) {',
      '    curr.next = prev;          // flip',
      '    ListNode next = curr.next; // late!',
      '    prev = curr;',
      '    curr = next;',
      '}',
      'return prev;'
    ].join('\n'));
    var codeBox = k.h('div', {}, good.el);
    var RY = 62, X0 = 52, SP = 68, LN = 20;

    function nm(p, n) { return p < 0 || p >= n ? 'null' : 'node ' + vals[p]; }
    function build() {
      var n = vals.length, f = [];
      var to = vals.map(function (_, i) { return i + 1; });           /* position each arrow points at: -1 left null, n right null */
      var S = { prev: -1, curr: 0, next: null, hot: -1, line: 1, lost: false, fin: false };
      function snap(line, note, hot) { f.push({ prev: S.prev, curr: S.curr, next: S.next, to: to.slice(), hot: hot == null ? -1 : hot, line: line, lost: S.lost, fin: S.fin, note: note }); }
      snap(1, '<b>prev</b> starts as null: the reversed part is empty. <b>curr</b> starts on the head, node ' + vals[0] + ': the first arrow to flip.' + (bug ? ' This version flips the arrow before it saves the way forward. Watch what that costs.' : ''));
      var guard = 0;
      while (S.curr >= 0 && S.curr < n && guard++ < 20) {
        var c = S.curr;
        if (!bug) {
          S.next = to[c];
          snap(3, 'Save first. <b>next</b> = ' + nm(S.next, n) + ', the node after curr. The flip on the next line will erase curr\'s arrow, and this copy is the only way back to the rest of the list.', c);
          to[c] = S.prev;
          snap(4, 'Flip one arrow. Node ' + vals[c] + ' now points back at ' + nm(S.prev, n) + '. Everything up to node ' + vals[c] + ' is a finished reversed list.', c);
        } else {
          to[c] = S.prev;
          if (c < n - 1) S.lost = true;
          snap(3, 'Flip. Node ' + vals[c] + ' now points at ' + nm(S.prev, n) + '.' + (c < n - 1 ? ' That arrow was the <b>only</b> reference to node ' + vals[c + 1] + '. No variable and no arrow leads there any more.' : ''), c);
          S.next = to[c];
          snap(4, 'Save, one line too late. <code>curr.next</code> was just overwritten, so <b>next</b> = ' + nm(S.next, n) + ' instead of the node that used to follow.', c);
        }
        S.prev = c;
        snap(5, '<b>prev</b> moves onto node ' + vals[c] + '. It is now the head of the reversed part.');
        S.curr = S.next; S.next = null;
        snap(6, '<b>curr</b> moves to ' + nm(S.curr, n) + (S.curr >= 0 && S.curr < n ? ', using the copy saved in next. Same four lines again.' : '. That is null, so the loop ends.'));
      }
      S.fin = true;
      var out = [], p = S.prev, g2 = 0;
      while (p >= 0 && p < n && g2++ < 20) { out.push(vals[p]); p = to[p]; }
      snap(8, 'Return <b>prev</b>. Reading from it: ' + out.join(' → ') + ' → null. ' +
        (S.lost ? '<b>' + plural(n - out.length, 'node') + ' lost.</b> Nothing refers to the greyed nodes, so Java\'s garbage collector will reclaim them. Swap two lines and the list is gone.'
          : bug ? 'With a single node there was nothing to lose, so the bug stayed hidden. Try two or more values.'
          : 'One pass, ' + plural(n, 'arrow') + ' flipped, three references, no extra memory that grows with the list.'));
      return f;
    }
    function draw(fr) {
      var n = vals.length, RN = X0 + n * SP + 14;
      function px(p) { return p < 0 ? LN : p >= n ? RN : X0 + p * SP + 22; }
      var reach = {};
      if (fr.lost) { var q = fr.curr >= 0 && fr.curr < n ? fr.curr : fr.prev, g = 0; [fr.prev, fr.curr, fr.next].forEach(function (s0) { q = s0; g = 0; while (q != null && q >= 0 && q < n && !reach[q] && g++ < 20) { reach[q] = 1; q = fr.to[q]; } }); }
      var nodes = vals.map(function (v, i) {
        var flipped = fr.to[i] !== i + 1;
        return { id: 'n' + i, x: X0 + i * SP, y: RY, v: v, st: fr.lost && !reach[i] ? 'dim' : i === fr.curr && !fr.fin ? 'active' : flipped ? 'done' : null };
      });
      var arrows = nodes.map(function (nd, i) {
        var a = ch.out(nd), t = fr.to[i], d, st = fr.to[i] !== i + 1 ? 'done' : null;
        if (t === i + 1) d = line(a, t < n ? ch.left(nodes[t]) : [RN - 16, RY + 15]);
        else { var b = t < 0 ? [LN, RY + 26] : ch.bottom(nodes[t]); d = cub(a, [a[0], a[1] + 46], [b[0], b[1] + 34], b); }
        if (i === fr.hot) st = st ? 'active' : 'compare';
        if (fr.lost && !reach[i]) st = 'dim';
        return { id: 'e' + i, d: d, st: st };
      });
      var tags = [], stack = {};
      [['prev', fr.prev, 'done'], ['curr', fr.curr, 'active'], ['next', fr.next, 'compare']].forEach(function (t) {
        if (t[1] == null) return;
        var key = px(t[1]); stack[key] = (stack[key] || 0) + 1;
        tags.push({ id: t[0], label: t[0], x: Math.max(24, Math.min(416, key)), y: RY - 13 - (stack[key] - 1) * 20, st: t[2] });
      });
      ch.set({ nodes: nodes, arrows: arrows, tags: tags, texts: [{ id: 'ln', x: LN, y: RY + 15, t: 'null' }, { id: 'rn', x: RN, y: RY + 15, t: 'null' }] });
      vars.set({ prev: nm(fr.prev, n), curr: nm(fr.curr, n), next: fr.next == null ? 'not set' : nm(fr.next, n) });
      (bug ? bad : good).line(fr.line);
    }
    var inVals = k.input({ label: 'list (1 to 5 numbers, 0-99)', name: 'List', value: vals.join(' '), width: 190,
      help: 'The list to reverse. Each loop turn flips one arrow, so 5 nodes take 5 turns. Type a single number to check the edge case: the loop runs once and the one node is the new head.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 5 }); inVals.bad(!a);
      if (a) { vals = a; player.set(build()); }
    } });
    var seg = k.seg([[false, 'Save, then flip'], [true, 'Flip before saving (bug)']], bug, function (v) {
      bug = v; codeBox.textContent = ''; codeBox.appendChild((bug ? bad : good).el); player.set(build());
    }, { name: 'Line order', help: 'The order of the first two lines in the loop. <b>Save, then flip</b> stores curr.next in next before changing it. <b>Flip before saving</b> overwrites curr.next first, so the only arrow to the rest of the list is lost and those nodes become unreachable.' });
    body.appendChild(k.tools(inVals, seg));
    body.appendChild(k.split(k.h('div', {}, k.stage(ch.el), vars.el), codeBox));
    body.appendChild(k.legend([['active', 'curr: arrow about to flip'], ['compare', 'saved in next'], ['done', 'already reversed']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
  });

  /* ---------- 4. Remove the n-th node from the end: a fixed gap ---------- */
  DSA.viz('p08-nth', function (body, k) {
    var vals = [1, 2, 3, 4, 5], N = 2;
    var ch = Chain(k, { w: 440, h: 132, vw: 26, pw: 14, label: 'two references a fixed distance apart' });
    var brk = k.s('path', { class: 'p08-brk' }), brkT = k.s('text', { class: 'g-wt p08-x', y: 9 });
    ch.el.appendChild(brk); ch.el.appendChild(brkT);
    var vars = k.vars();
    var X0 = 6, SP = 58, RY = 52;

    function build() {
      var len = vals.length, f = [];
      var S = { fast: 0, slow: 0, cut: false, fin: false };
      function snap(note) { f.push({ fast: S.fast, slow: S.slow, cut: S.cut, fin: S.fin, note: note }); }
      function nm(p) { return p === 0 ? 'the dummy' : p > len ? 'null' : 'node ' + vals[p - 1]; }
      snap('Goal: remove the node that is <b>' + N + '</b> from the end, which is node ' + vals[len - N] + '. You cannot count from the end of a list you can only walk forward. A <b>dummy</b> node is placed in front, and <b>fast</b> and <b>slow</b> both start on it.');
      for (var i = 0; i < N + 1; i++) { S.fast++; snap('Head start, step ' + (i + 1) + ' of ' + (N + 1) + ': only <b>fast</b> moves, to ' + nm(S.fast) + '. The gap is now ' + S.fast + '.' + (i === N ? ' That is n + 1 = ' + (N + 1) + ', one more than n so that slow will stop just before the node to remove.' : '')); }
      while (S.fast <= len) { S.fast++; S.slow++; snap('Move both one step. fast is on ' + nm(S.fast) + ', slow is on ' + nm(S.slow) + '. The gap stays ' + (N + 1) + '.' + (S.fast > len ? ' fast has run off the end, so slow is exactly ' + (N + 1) + ' places from the end: the node before the target.' : '')); }
      if (S.slow === 0) f[f.length - 1].note = 'fast is already null after its head start, so the loop never runs and <b>slow</b> is still on the dummy. The node to remove is the head itself, and the dummy makes that an ordinary case.';
      S.cut = true;
      snap('<code>slow.next = slow.next.next</code>: re-point one arrow past node ' + vals[len - N] + '. Nothing refers to that node now, so the garbage collector reclaims it.');
      S.fin = true;
      var rest = vals.filter(function (_, j) { return j !== len - N; });
      snap('Return <code>dummy.next</code>: ' + (rest.length ? rest.join(' → ') + ' → null' : 'null, the empty list') + '. One pass, two references, and no special case for removing the head.');
      return f;
    }
    function draw(fr) {
      var len = vals.length, victim = len - N + 1;
      function nx(p) { return X0 + p * SP; }
      var nodes = [{ id: 'd', x: nx(0), y: RY, v: 'D', dummy: true, st: 'frontier' }];
      vals.forEach(function (v, i) { nodes.push({ id: 'n' + i, x: nx(i + 1), y: RY, v: v, st: fr.cut && i + 1 === victim ? 'bad dim' : fr.fin ? 'done' : null }); });
      var nullX = nx(len + 1) + 14;
      var arrows = nodes.map(function (nd, p) {
        var a = ch.out(nd);
        if (fr.cut && p === victim - 1) {
          var b = victim + 1 <= len ? ch.bottom(nodes[victim + 1]) : [nullX, RY + 28];
          return { id: 'e' + p, st: 'done', d: cub(a, [a[0] + 4, a[1] + 44], [b[0], b[1] + 30], b) };
        }
        return { id: 'e' + p, st: fr.cut && p === victim ? 'dim' : null, d: line(a, p < len ? ch.left(nodes[p + 1]) : [nullX - 16, RY + 15]) };
      });
      function cx(p) { return p > len ? nullX : nx(p) + ch.W / 2; }
      var tags = [{ id: 'fast', label: 'fast', x: Math.min(420, cx(fr.fast)), y: RY - 13, st: 'compare' }, { id: 'slow', label: 'slow', x: cx(fr.slow), y: RY + ch.H + 13 + (fr.cut ? 28 : 0), st: 'active' }];
      ch.set({ nodes: nodes, arrows: arrows, tags: tags, texts: [{ id: 'null', x: nullX, y: RY + 15, t: 'null' }, { id: 'dl', x: nx(0) + ch.W / 2, y: RY + ch.H + 42, t: fr.slow === 0 && !fr.cut ? '' : 'dummy' }] });
      var a0 = cx(fr.slow), b0 = Math.min(420, cx(fr.fast)), on = fr.fast > fr.slow && !fr.fin;
      brk.setAttribute('d', 'M' + a0 + ',26 L' + a0 + ',18 L' + b0 + ',18 L' + b0 + ',26');
      brk.style.opacity = on ? 1 : 0;
      brkT.setAttribute('x', (a0 + b0) / 2); brkT.textContent = on ? 'gap ' + (fr.fast - fr.slow) : '';
      vars.set({ n: N, 'gap (fast − slow)': fr.fast - fr.slow, 'gap wanted': N + 1 });
    }
    var inVals = k.input({ label: 'list (1 to 6 numbers, 0-99)', name: 'List', value: vals.join(' '), width: 190,
      help: 'The list to remove from. The two references walk it once, whatever its length, so a longer list only adds rounds, never a second pass.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 6 }); inVals.bad(!a);
      if (a) { vals = a; N = Math.min(N, vals.length); sl.input.max = vals.length; sl.set(N); player.set(build()); }
    } });
    var sl = k.slider({ label: 'n from the end =', name: 'n from the end', min: 1, max: vals.length, value: N, width: 130, on: function (v) { N = Math.min(v, vals.length); player.set(build()); },
      help: 'Which node to remove: 1 is the last. Fast starts n + 1 steps ahead of slow, so when fast falls off the end, slow stops just before the node to remove. Set n to the list length and the head goes; the dummy node means no special case is needed.' });
    body.appendChild(k.tools(inVals, sl));
    body.appendChild(k.stage(ch.el));
    body.appendChild(vars.el);
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });

  /* ---------- 5. Merge two sorted lists behind a dummy head ---------- */
  DSA.viz('p08-merge', function (body, k) {
    var A = [1, 4, 6], B = [2, 3, 7, 9];
    var ch = Chain(k, { w: 440, h: 190, label: 'two sorted lists being threaded into one' });
    var vars = k.vars();
    var X0 = 82, SP = 68, YA = 30, YB = 130, DX = 8, DY = 80;

    function build() {
      var f = [];
      /* node ids: 'a0'.. and 'b0'..; next[id] = id or null; 'D' is the dummy */
      var next = { D: null }, val = {};
      A.forEach(function (v, i) { val['a' + i] = v; next['a' + i] = i + 1 < A.length ? 'a' + (i + 1) : null; });
      B.forEach(function (v, i) { val['b' + i] = v; next['b' + i] = i + 1 < B.length ? 'b' + (i + 1) : null; });
      var S = { l1: 'a0', l2: 'b0', tail: 'D', writes: 0, look: false, win: null, fin: false }, done = {};
      function snap(note) { f.push({ l1: S.l1, l2: S.l2, tail: S.tail, writes: S.writes, look: S.look, win: S.win, fin: S.fin, next: k.clone(next), done: k.clone(done), note: note }); }
      snap('Two sorted lists. <b>l1</b> and <b>l2</b> mark the smallest node not yet used in each. A <b>dummy</b> node D stands in front of the result, and <b>tail</b> marks the last node of the result so far. The result is empty, so tail is on D.');
      while (S.l1 && S.l2) {
        var a = val[S.l1], b = val[S.l2], takeA = a <= b, w = takeA ? S.l1 : S.l2;
        S.look = true; S.win = null;
        snap('Compare the two front nodes: ' + a + ' and ' + b + '. ' + (a === b ? 'They are equal, and the code uses ≤, so l1 wins the tie.' : (takeA ? a : b) + ' is smaller.') + ' Both lists are sorted, so nothing still waiting can be smaller than these two.');
        next[S.tail] = w; S.writes++; S.win = w; done[w] = 1;
        snap('<code>tail.next = ' + (takeA ? 'l1' : 'l2') + '</code>: point the end of the result at node <b>' + val[w] + '</b>. The node itself does not move and no node is created. One arrow changes.');
        if (takeA) S.l1 = nextOrig(w); else S.l2 = nextOrig(w);
        S.tail = w; S.look = false; S.win = null;
        snap('Advance <b>' + (takeA ? 'l1' : 'l2') + '</b> to ' + ((takeA ? S.l1 : S.l2) ? 'node ' + val[takeA ? S.l1 : S.l2] : 'null') + ' and move <b>tail</b> onto node ' + val[w] + '. The green thread from D is sorted so far.');
      }
      var rest = S.l1 || S.l2;
      if (rest) {
        var cnt = 0, p = rest; while (p) { cnt++; done[p] = 1; p = next[p]; }
        next[S.tail] = rest; S.writes++;
        snap('<b>' + (S.l1 ? 'l2' : 'l1') + '</b> is null: one list is used up. The other is already sorted and already linked, so attach all of it with <b>one</b> assignment, however long it is (' + plural(cnt, 'node') + ' here). An array merge would copy them one by one.');
      }
      S.fin = true; S.l1 = S.l2 = null;
      var out = [], q = next.D, g = 0; while (q && g++ < 20) { out.push(val[q]); q = next[q]; }
      snap('Return <code>dummy.next</code>, the first real node: ' + out.join(' → ') + ' → null. ' + plural(S.writes, 'arrow') + ' written for ' + (A.length + B.length) + ' nodes, and the only new object is D.');
      return f;
      function nextOrig(id) { var i = +id.slice(1) + 1, L = id[0] === 'a' ? A : B; return i < L.length ? id[0] + i : null; }
    }
    function draw(fr) {
      var pos = { D: { id: 'D', x: DX, y: DY, v: 'D', dummy: true, st: 'frontier' } };
      function mk(L, pre, y) { L.forEach(function (v, i) { var id = pre + i; pos[id] = { id: id, x: X0 + i * SP, y: y, v: v, st: fr.win === id ? 'active' : fr.done[id] ? 'done' : fr.look && (id === fr.l1 || id === fr.l2) ? 'compare' : null }; }); }
      mk(A, 'a', YA); mk(B, 'b', YB);
      var nullA = [X0 + A.length * SP + 14, YA + 15], nullB = [X0 + B.length * SP + 14, YB + 15];
      var arrows = [];
      Object.keys(pos).forEach(function (id) {
        var nd = pos[id], t = fr.next[id], a = ch.out(nd), st = id === 'D' || fr.done[id] ? (t && fr.done[t] ? 'done' : fr.done[id] && !t ? 'done' : null) : null, d;
        if (id === 'D') {
          if (!t) return;
          var b0 = ch.left(pos[t]);
          d = cub(a, [a[0] + 22, a[1]], [b0[0] - 26, b0[1]], b0);
        } else if (!t) d = line(a, id[0] === 'a' ? [nullA[0] - 16, nullA[1]] : [nullB[0] - 16, nullB[1]]);
        else if (t[0] === id[0]) d = line(a, ch.left(pos[t]));
        else {
          var down = id[0] === 'a', b = down ? ch.top(pos[t]) : ch.bottom(pos[t]), s = down ? 1 : -1;
          d = cub(a, [a[0] + 6, a[1] + s * 34], [b[0], b[1] - s * 34], b);
        }
        arrows.push({ id: 'e' + id, d: d, st: st });
      });
      var tags = [];
      if (!fr.fin) {
        tags.push({ id: 'l1', label: 'l1', x: fr.l1 ? ch.mid(pos[fr.l1]) : nullA[0], y: YA - 13, st: 'compare' });
        tags.push({ id: 'l2', label: 'l2', x: fr.l2 ? ch.mid(pos[fr.l2]) : nullB[0], y: YB + ch.H + 13, st: 'compare' });
      }
      var tn = pos[fr.tail];
      tags.push({ id: 'tail', label: 'tail', x: fr.tail === 'D' ? ch.mid(tn) : tn.x + 8, y: fr.tail === 'D' ? DY - 13 : fr.tail[0] === 'a' ? YA + ch.H + 13 : YB - 13, st: 'done' });
      ch.set({ nodes: Object.keys(pos).map(function (id) { return pos[id]; }), arrows: arrows, tags: tags,
        texts: [{ id: 'na', x: nullA[0], y: nullA[1], t: 'null' }, { id: 'nb', x: nullB[0], y: nullB[1], t: 'null' }, { id: 'dl', x: DX + ch.W / 2, y: DY + ch.H + 12, t: 'dummy' }] });
      vars.set({ l1: fr.l1 ? pos[fr.l1].v : 'null', l2: fr.l2 ? pos[fr.l2].v : 'null', tail: fr.tail === 'D' ? 'dummy' : pos[fr.tail].v, 'arrows written': fr.writes, 'nodes created': 1 });
    }
    function field(label, name, help, get, set) {
      var fl = k.input({ label: label, name: name, help: help, value: get().join(' '), width: 150, on: function (v) {
        var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 5 }); fl.bad(!a);
        if (a) { a.sort(function (x, y) { return x - y; }); fl.input.value = a.join(' '); set(a); player.set(build()); }
      } });
      return fl;
    }
    body.appendChild(k.tools(
      field('list 1 (1 to 5 numbers, sorted for you)', 'List 1', 'The first sorted list. Each step compares the two front nodes and attaches the smaller one to the tail, so the result stays sorted without creating any new value nodes.', function () { return A; }, function (a) { A = a; }),
      field('list 2', 'List 2', 'The second sorted list. Make it longer than list 1: once list 1 runs out, the rest of list 2 is attached with one arrow, because it is already sorted.', function () { return B; }, function (a) { B = a; })));
    body.appendChild(k.stage(ch.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'the two front nodes being compared'], ['active', 'node just attached'], ['done', 'part of the result'], ['frontier', 'dummy']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ---------- 6. Floyd: fast and slow on a list with a loop ---------- */
  DSA.viz('p08-floyd', function (body, k) {
    var TA = 3, LC = 5;
    var ch = Chain(k, { w: 440, h: 206, label: 'a list whose last node points back into the list' });
    var vars = k.vars();
    var CY = 103, SPX = 44, RR = 13;

    function shape() {
      var a = LC === 0 ? Math.max(1, TA) : TA, C = LC, n = a + C, next = [];
      for (var i = 0; i < n; i++) next.push(i + 1 < n ? i + 1 : (C ? a : -1));
      return { a: a, C: C, n: n, next: next };
    }
    function build() {
      var g = shape(), f = [], nx = g.next;
      var S = { slow: 0, fast: 0, p: null, steps: 0, meet: null, entry: null, phase: 1 };
      function snap(note) { f.push({ slow: S.slow, fast: S.fast, p: S.p, steps: S.steps, meet: S.meet, entry: S.entry, phase: S.phase, note: note }); }
      function gap() { return S.slow >= g.a && S.fast >= g.a ? ((S.slow - S.fast) % g.C + g.C) % g.C : null; }
      snap('<b>S</b> (slow) and <b>F</b> (fast) both start on the head, node 0. Each round, slow follows one arrow and fast follows two. ' + (g.C ? 'This list has ' + g.a + ' node' + (g.a === 1 ? '' : 's') + ' before the loop and ' + g.C + ' in it, but the algorithm does not know that.' : 'This list has ' + g.n + ' node' + (g.n === 1 ? '' : 's') + ' and ends in null.'));
      var guard = 0;
      while (guard++ < 60) {
        if (S.fast < 0 || nx[S.fast] < 0) {
          S.phase = 0;
          snap((S.fast < 0 ? 'fast is null.' : 'fast is on node ' + S.fast + ', and its next is null.') + ' It found the end of the list. A list with a loop has no end, so there is <b>no loop</b>. Answer: false, after ' + plural(S.steps, 'round') + '.');
          return f;
        }
        var before = gap();
        S.slow = nx[S.slow]; S.fast = nx[nx[S.fast]]; S.steps++;
        if (S.slow === S.fast) break;
        var gp = S.fast < 0 ? null : gap();
        snap('Round ' + S.steps + ': slow moves to node ' + S.slow + ', fast moves to ' + (S.fast < 0 ? 'null' : 'node ' + S.fast) + '. ' +
          (gp != null ? (before != null ? 'Both are in the loop. Fast is ' + plural(gp, 'node') + ' behind slow, down from ' + before + '. It gains exactly one per round, so it cannot jump over slow.'
                                       : 'Both are in the loop now. Going forward, fast is ' + plural(gp, 'node') + ' behind slow, and it gains one node per round.')
                      : S.fast >= g.a && g.C ? 'Fast is circling in the loop. Slow has not reached it yet.' : 'Neither has met the other yet.'));
      }
      S.meet = S.slow;
      var kk = S.steps / g.C;
      snap('Round ' + S.steps + ': both land on <b>node ' + S.meet + '</b>. Same node, so there <b>is</b> a loop. Slow walked ' + S.steps + ' arrows and fast walked ' + (2 * S.steps) + '. The extra ' + S.steps + ' were spent going round the loop, so ' + S.steps + ' is a whole number of laps: ' + kk + ' × ' + g.C + '.');
      S.phase = 2; S.p = 0; S.fast = null;
      snap('Now find where the loop starts. Put a new reference <b>P</b> on the head and leave slow where it is. From here both move one arrow per round. The claim: they meet exactly at the first node of the loop.');
      var r2 = 0;
      while (S.p !== S.slow && guard++ < 120) {
        S.p = nx[S.p]; S.slow = nx[S.slow]; r2++;
        if (S.p !== S.slow) snap('P moves to node ' + S.p + ', slow moves to node ' + S.slow + '. ' + plural(r2, 'step') + ' so far.');
      }
      S.entry = S.p; S.phase = 3;
      snap((r2 ? 'After ' + plural(r2, 'step') + ' P and slow are both on <b>node ' + S.entry + '</b>' : 'P and slow are already on the same node, <b>node ' + S.entry + '</b>') + ': the loop starts here. Why: P walked a = ' + g.a + ' arrows to get here. Slow had walked ' + S.steps + ' and then ' + g.a + ' more. Take away the ' + g.a + ' it needed to reach the loop, and it has gone ' + S.steps + ' arrows round the loop: exactly ' + plural(kk, 'lap') + ', which ends where the loop begins.');
      return f;
    }
    function draw(fr) {
      var g = shape(), a = g.a, C = g.C;
      var R = C >= 3 ? Math.max(30, 23 / Math.sin(Math.PI / C)) : C === 2 ? 30 : 0;
      var total = a * SPX + (C ? 2 * R : 10), x0 = Math.max(20, (440 - total) / 2 - (C ? 8 : 10));
      var ex = x0 + a * SPX, cx = ex + R, P = [];
      for (var i = 0; i < a; i++) P.push([x0 + i * SPX, CY]);
      for (var j = 0; j < C; j++) { var th = Math.PI + j * 2 * Math.PI / C; P.push([cx + R * Math.cos(th), CY + R * Math.sin(th)]); }
      var nullP = [x0 + a * SPX + 4, CY];
      var nodes = P.map(function (p, idx) { return { id: 'n' + idx, r: RR, x: p[0], y: p[1], v: idx, st: fr.entry === idx ? 'done' : fr.meet === idx ? 'frontier' : null }; });
      function edge(p, q, bow) {
        var dx = q[0] - p[0], dy = q[1] - p[1], d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        var s = [p[0] + ux * (RR + 1), p[1] + uy * (RR + 1)], e = [q[0] - ux * (RR + 3), q[1] - uy * (RR + 3)];
        var ox = uy * bow, oy = -ux * bow;
        return cub(s, [s[0] + (e[0] - s[0]) / 3 + ox, s[1] + (e[1] - s[1]) / 3 + oy], [s[0] + (e[0] - s[0]) * 2 / 3 + ox, s[1] + (e[1] - s[1]) * 2 / 3 + oy], e);
      }
      var arrows = [];
      g.next.forEach(function (t, idx) {
        var p = P[idx], d;
        if (t < 0) d = line([p[0] + RR + 2, p[1]], [nullP[0] + 6, p[1]]);
        else if (t === idx) d = cub([p[0] + 8, p[1] - 11], [p[0] + 46, p[1] - 40], [p[0] + 46, p[1] + 40], [p[0] + 10, p[1] + 14]);
        else d = edge(p, P[t], idx >= a ? (C === 2 ? 9 : C <= 4 ? 5 : 3) : 0);
        arrows.push({ id: 'e' + idx, d: d, st: fr.phase >= 2 && idx >= a && C ? 'frontier' : null });
      });
      function badge(idx, slot) {
        if (idx == null) return null;
        if (idx < 0) return [nullP[0] + 22, CY - 24];
        var p = P[idx], inLoop = idx >= a && C >= 3;
        if (!inLoop) return [p[0], p[1] + (slot === 'in' ? 24 : -24)];
        if (idx === a && slot === 'out' && a > 0) return [p[0] - 17, p[1] - 17];
        var ux = (p[0] - cx) / R, uy = (p[1] - CY) / R, s = slot === 'in' ? -24 : 24;
        return [p[0] + ux * s, p[1] + uy * s];
      }
      var tags = [], sB = badge(fr.slow, 'in'), fB = badge(fr.fast, 'out'), pB = badge(fr.p, 'out');
      if (fB) tags.push({ id: 'F', label: 'F', x: fB[0], y: fB[1], st: 'compare' });
      if (pB) tags.push({ id: 'P', label: 'P', x: pB[0], y: pB[1], st: 'path' });
      tags.push({ id: 'S', label: 'S', x: sB[0], y: sB[1], st: 'active' });
      ch.set({ nodes: nodes, arrows: arrows, tags: tags, texts: C ? [] : [{ id: 'null', x: nullP[0] + 22, y: CY, t: 'null' }] });
      var gapNow = C && fr.phase === 1 && fr.slow >= a && fr.fast != null && fr.fast >= a ? ((fr.slow - fr.fast) % C + C) % C : null;
      if (fr.phase >= 2) vars.set({ 'rounds to meet': fr.steps, 'loop length C': C, 'laps (rounds ÷ C)': fr.steps / C, 'loop starts at': fr.entry == null ? 'not found yet' : 'node ' + fr.entry });
      else vars.set({ rounds: fr.steps, 'slow walked': fr.steps, 'fast walked': 2 * fr.steps, 'fast behind slow by': gapNow == null ? (fr.meet != null ? 0 : 'not both in the loop') : gapNow });
    }
    body.appendChild(k.tools(
      k.slider({ label: 'nodes before the loop, a =', name: 'Nodes before the loop, a', min: 0, max: 6, value: TA, width: 170, on: function (v) { TA = v; player.set(build()); },
        help: 'The length of the tail that leads into the loop. A longer tail means more rounds before both runners are inside. In phase 2, P walks exactly a steps from the head to reach the first node of the loop, the same distance as from the meeting point.' }),
      k.slider({ label: 'loop length C =', name: 'Loop length C', min: 0, max: 8, value: LC, width: 150, fmt: function (v) { return v === 0 ? 'no loop' : v; }, on: function (v) { LC = v; player.set(build()); },
        help: 'How many nodes form the loop. Once both are inside, fast gains one node on slow each round, so they meet within C rounds. Set it to <b>no loop</b> and fast reaches null instead, which proves there is no cycle.' })));
    body.appendChild(k.stage(ch.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'S: slow, 1 arrow per round'], ['compare', 'F: fast, 2 arrows per round'], ['path', 'P: restarts at the head'], ['frontier', 'where S and F met'], ['done', 'first node of the loop']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });
})();
