/* Widgets for pages/12-heaps.html
   p12-bench    heap workbench: insert / remove top on a tree and its array, with the index arithmetic
   p12-build    bottom-up heapify against n separate inserts, with a swap counter for each
   p12-levels   slider chart: worst-case work per tree level for both ways of building
   p12-topk     the k largest of a stream through a min-heap of size k
   p12-median   running median as two piles (two heaps) that rebalance
   p12-merge    k-way merge of sorted lists through a heap of the list heads            */

(function () {
  'use strict';

  if (!document.getElementById('p12-style')) {
    var st = document.createElement('style');
    st.id = 'p12-style';
    st.textContent =
      '.p12-info{font-size:.88rem;line-height:1.5;color:var(--text-soft);margin:8px 2px 0;min-height:2.6em}' +
      '.p12-info b{color:var(--text)}' +
      '.p12-meter{margin:0 0 10px}' +
      '.p12-meter .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
      '.p12-meter .row b{color:var(--text)}' +
      '.p12-meter .track{height:12px;border-radius:99px;background:var(--v-idle);overflow:hidden}' +
      '.p12-meter .track i{display:block;height:100%;width:0;border-radius:99px;transition:width .35s ease}' +
      '.p12-t{font:600 12px var(--mono);fill:var(--text-soft)}' +
      '.p12-th{font:700 12px var(--sans);fill:var(--text-soft)}' +
      '.p12-bar{transition:width .35s ease}' +
      '.p12-med{display:flex;align-items:baseline;justify-content:center;gap:10px;font:650 .9rem var(--sans);color:var(--text-soft);margin:0 0 6px}' +
      '.p12-med b{font:750 1.6rem var(--mono);color:var(--v-path)}' +
      '.p12-col{min-width:0}' +
      '@media (prefers-reduced-motion: reduce){.p12-meter .track i,.p12-bar{transition:none}}';
    document.head.appendChild(st);
  }

  function sw(a, i, j) { var t = a[i]; a[i] = a[j]; a[j] = t; }
  function siftUp(a, i, lt) { while (i > 0) { var p = (i - 1) >> 1; if (!lt(a[i], a[p])) break; sw(a, i, p); i = p; } return i; }
  function siftDown(a, i, lt) {
    for (;;) {
      var l = 2 * i + 1, r = l + 1, c = l;
      if (l >= a.length) break;
      if (r < a.length && lt(a[r], a[l])) c = r;
      if (!lt(a[c], a[i])) break;
      sw(a, i, c); i = c;
    }
    return i;
  }
  function depthOf(i) { var d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  /* A heap drawn as a tree with one fixed place per array index, so a swap is a glide
     and the picture does not shuffle sideways when the heap grows.
     show(items, statesByIndex, [[parentIdx, childIdx, state]])   items: [{ id, v, label? }] */
  function heapTree(k, o) {
    var W = o.w || 440, dy = o.dy || 54, r = o.r || 15, top = o.top || 24, cap = o.cap;
    var levels = depthOf(cap - 1) + 1, showIdx = o.idx !== false;
    var H = top + (levels - 1) * dy + r + (showIdx ? 22 : 8);
    var g = k.graph({ w: W, h: H, nodes: [], edges: [], r: r, label: o.label || 'the heap drawn as a tree' });
    var idx = [];
    function xy(i) { var d = depthOf(i), n = 1 << d; return { x: W * (i + 1 - n + 0.5) / n, y: top + d * dy }; }
    if (showIdx) for (var i = 0; i < cap; i++) {
      var p = xy(i), t = k.s('text', { x: p.x, y: p.y + r + 11, class: 'g-wt', text: i });
      t.style.opacity = 0; t.style.transition = 'opacity .3s';
      g.el.appendChild(t); idx.push(t);
    }
    return {
      el: g.el, g: g,
      show: function (items, ns, es) {
        var nodes = items.map(function (it, j) { var q = xy(j); return { id: it.id, label: String(it.label != null ? it.label : it.v), x: q.x, y: q.y }; });
        var edges = [];
        for (var j = 1; j < items.length; j++) edges.push([items[(j - 1) >> 1].id, items[j].id]);
        g.reshape({ nodes: nodes, edges: edges });
        var node = {}, edge = {};
        items.forEach(function (it, j) { if (ns && ns[j]) node[it.id] = ns[j]; });
        (es || []).forEach(function (e) { if (items[e[0]] && items[e[1]]) edge[items[e[0]].id + '-' + items[e[1]].id] = e[2]; });
        g.set({ node: node, edge: edge });
        idx.forEach(function (el, j) { el.style.opacity = j < items.length ? 1 : 0; });
      }
    };
  }

  function meterRow(k, label, color) {
    var val = k.h('b'), bar = k.h('i', { style: { background: color } });
    var el = k.h('div', { class: 'p12-meter' }, k.h('div', { class: 'row' }, k.h('span', { text: label }), val), k.h('div', { class: 'track' }, bar));
    return { el: el, bar: bar, txt: val };
  }

  /* ---------- 1. Workbench: insert and remove on a tree and its array ---------- */
  DSA.viz('p12-bench', function (body, k) {
    var CAP = 12, seq = 0, sel = null, lastOut = null;
    function mk(v) { return { id: 'n' + (seq++), v: v }; }
    function above(x, y) { return x < y; }
    var tree = heapTree(k, { cap: CAP, w: 360, r: 17, dy: 58, label: 'the heap drawn as a tree' });
    tree.el.style.maxWidth = '520px';
    var arr = k.tape({ n: CAP, name: 'the same heap as the array that is really stored' });
    var vars = k.vars();
    var info = k.h('div', { class: 'p12-info' });
    var HELP = 'Tap any circle to see where its parent and children sit in the array. Under the array: <b>i</b> is the item, <b>p</b> its parent, <b>c</b> the child it is compared with, <b>L</b> and <b>R</b> its two children.';
    var heap = [2, 5, 3, 8, 7].map(mk);

    function insertFrames(h0, v, intro) {
      var a = h0.slice(), f = [], it = mk(v), i, p, moved = 0, small = 'smaller';
      function snap(o) { o.a = a.slice(); f.push(o); }
      if (intro) snap({ fin: true, note: intro });
      a.push(it); i = a.length - 1;
      snap({ at: i, note: 'Insert <b>' + v + '</b>. It goes into the first free slot, index ' + i + '. That is the end of the array and the next open place on the bottom row, so the tree keeps its shape.' + (i ? ' It may be in the wrong place, so compare it with its parent.' : '') });
      while (i > 0) {
        p = (i - 1) >> 1;
        var calc = 'The parent of index ' + i + ' is index (' + i + ' − 1) / 2 = ' + p + ((i - 1) % 2 ? ' (drop the remainder)' : '') + ', which holds ' + a[p].v + '. ';
        if (!above(v, a[p].v)) { snap({ at: i, cmp: p, cn: 'p', note: calc + v + ' is not ' + small + ' than ' + a[p].v + ', so the heap rule holds here. Stop.' }); break; }
        snap({ at: i, cmp: p, cn: 'p', edge: [p, i], note: calc + v + ' is ' + small + ' than its parent, which breaks the rule. Swap the two.' });
        sw(a, i, p); i = p; moved++;
        snap({ at: i, note: 'Swapped. ' + v + ' is now at index ' + i + (i === 0 ? ', the root. Nothing is above it, so stop.' : '. Check its new parent.') });
      }
      snap({ fin: true, hi: i, note: 'Done. <b>' + v + '</b> moved up ' + plural(moved, 'level') + '. An insert only walks one path toward the root, so it costs at most one swap per level.' });
      return f;
    }
    function removeFrames(h0) {
      var a = h0.slice(), f = [], top = a[0], i = 0, moved = 0, small = 'smaller', big = 'bigger';
      function snap(o) { o.a = a.slice(); f.push(o); }
      snap({ at: 0, note: 'The answer is always the root: <b>' + top.v + '</b> at index 0. Reading it takes one step. Removing it leaves a hole at the top of the tree.' });
      if (a.length === 1) { a.pop(); snap({ fin: true, note: top.v + ' was the only item. The heap is now empty.' }); return f; }
      var last = a.pop(); a[0] = last;
      snap({ at: 0, note: 'Fill the hole with the <b>last</b> item in the array, ' + last.v + ' (it was at index ' + a.length + '). Taking the last item leaves no gap in the array. But ' + last.v + ' came from the bottom row, so it is probably wrong at the top.' });
      for (;;) {
        var l = 2 * i + 1, r = l + 1, c = l;
        if (l >= a.length) { if (moved) snap({ at: i, note: 'Index ' + i + ' has no children: 2 × ' + i + ' + 1 = ' + l + ' is past the end of the array. ' + last.v + ' cannot sink further.' }); break; }
        if (r < a.length && above(a[r].v, a[l].v)) c = r;
        var kids = 'The children of index ' + i + ' are at 2 × ' + i + ' + 1 = ' + l + (r < a.length ? ' and 2 × ' + i + ' + 2 = ' + r + '. They hold ' + a[l].v + ' and ' + a[r].v + '. ' : '. Only that one exists, and it holds ' + a[l].v + '. ');
        if (!above(a[c].v, last.v)) { snap({ at: i, cmp: c, cn: 'c', note: kids + last.v + ' is not ' + big + ' than ' + (r < a.length ? 'either of them' : 'it') + ', so the rule holds. Stop.' }); break; }
        var other = r < a.length ? (c === l ? r : l) : null;
        snap({ at: i, cmp: c, cn: 'c', edge: [i, c], note: kids + last.v + ' is ' + big + ' than ' + a[c].v + ', so swap with the <b>' + small + '</b> child, ' + a[c].v + '.' + (other != null ? ' Swapping with ' + a[other].v + ' instead would put ' + a[other].v + ' above ' + a[c].v + ' and break the rule again.' : '') });
        sw(a, i, c); i = c; moved++;
        snap({ at: i, note: 'Swapped. ' + last.v + ' is now at index ' + i + '.' });
      }
      snap({ fin: true, hi: i, note: 'Done. ' + top.v + ' is out and the new root is <b>' + a[0].v + '</b>. The repair walked one path downward: at most one swap per level, two comparisons each.' });
      return f;
    }
    function family(s, n) { return { p: s > 0 ? (s - 1) >> 1 : null, L: 2 * s + 1 < n ? 2 * s + 1 : null, R: 2 * s + 2 < n ? 2 * s + 2 : null }; }
    function draw(fr) {
      var n = fr.a.length, ns = [], cls = [], ptrs = {}, es = [];
      var s = fr.fin && sel != null && sel < n ? sel : null, fam = s != null ? family(s, n) : null;
      for (var i = 0; i < n; i++) {
        var stt = null;
        if (s != null) stt = i === s ? 'path' : (i === fam.p || i === fam.L || i === fam.R) ? 'frontier' : null;
        else if (fr.fin) stt = i === fr.hi ? 'done' : null;
        else stt = i === fr.at ? 'active' : i === fr.cmp ? 'compare' : null;
        ns[i] = stt; cls[i] = stt;
      }
      if (s != null) { ptrs = { i: s, p: fam.p, L: fam.L, R: fam.R }; if (fam.p != null) es.push([fam.p, s, 'frontier']); if (fam.L != null) es.push([s, fam.L, 'frontier']); if (fam.R != null) es.push([s, fam.R, 'frontier']); }
      else if (!fr.fin) { ptrs.i = fr.at; if (fr.cmp != null) ptrs[fr.cn] = { at: fr.cmp, color: 'var(--v-compare)' }; }
      if (fr.edge) es.push([fr.edge[0], fr.edge[1], 'compare']);
      tree.show(fr.a, ns, es);
      arr.set({ items: fr.a, cls: cls, ptrs: ptrs });
      var v = { size: n + ' of ' + CAP };
      v['smallest = root'] = n ? fr.a[0].v : 'none';
      if (lastOut != null) v['last removed'] = lastOut;
      vars.set(v);
    }
    function say(html) { info.innerHTML = html; }
    function run(frames) { sel = null; heap = frames[frames.length - 1].a; player.set(frames); if (frames.length > 1) player.play(); }
    function doInsert(v) {
      if (heap.length >= CAP) { say('<b>The heap is full.</b> This widget stops at ' + CAP + ' items so the array still fits on a phone. Remove the top first.'); return; }
      say(HELP); run(insertFrames(heap, v));
    }
    function typed() {
      var t = field.input.value.trim(), ok = /^\d{1,2}$/.test(t);
      field.bad(!ok);
      if (!ok) { say('<b>Type a whole number from 0 to 99.</b>'); return; }
      doInsert(+t);
    }
    var field = k.input({ label: 'value (0 to 99)', value: '4', width: 110, on: function (v) { field.bad(!/^\d{1,2}$/.test(v.trim())); } });
    field.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') typed(); });
    var opRow = k.tools(field,
      k.button('Insert', typed, 'primary'),
      k.button('Remove top', function () {
        if (!heap.length) { say('<b>The heap is empty.</b> There is nothing to remove. Insert a value first.'); return; }
        lastOut = heap[0].v; say(HELP); run(removeFrames(heap));
      }));
    k.explain('Value, Insert and Remove top', '<b>Insert</b> puts the value in the first free slot at the end of the array, then swaps it up while it is smaller than its parent. Type 0 and it climbs all the way to the root. <b>Remove top</b> takes the root, moves the last item into its place and sinks it, swapping with the smaller child each time. Either way only one path is walked, so it costs at most one swap per level.', opRow);
    body.appendChild(opRow);
    body.appendChild(k.stage(tree.el));
    body.appendChild(arr.el);
    body.appendChild(vars.el);
    body.appendChild(info);
    body.appendChild(k.legend([['active', 'the item being moved'], ['compare', 'what it is compared with'], ['done', 'where it settled'], ['path', 'circle you tapped'], ['frontier', 'its parent and children']]));
    say(HELP);
    var first = insertFrames(heap, 1, 'A min-heap of 5 numbers. Every parent is smaller than or equal to its children, so the smallest value, 2, sits at the root. Press Play to watch 1 being inserted, then try your own values.');
    heap = first[first.length - 1].a;
    var player = k.player({ frames: first, draw: draw, interval: 1500 });
    tree.g.onNode(function (id) {
      var at = -1;
      heap.forEach(function (it, i) { if (it.id === id) at = i; });
      if (at < 0) return;
      sel = at; player.go(player.length - 1);
      var n = heap.length, fam = family(at, n);
      say('<b>Index ' + at + '</b> holds ' + heap[at].v + '. ' +
        (at === 0 ? 'It is the root, so it has no parent. ' : 'Parent: (' + at + ' − 1) / 2 = index <b>' + fam.p + '</b>, holding ' + heap[fam.p].v + '. ') +
        'Left child: 2 × ' + at + ' + 1 = index <b>' + (2 * at + 1) + '</b>' + (fam.L != null ? ', holding ' + heap[fam.L].v : ' (past the end, so no child)') + '. ' +
        'Right child: 2 × ' + at + ' + 2 = index <b>' + (2 * at + 2) + '</b>' + (fam.R != null ? ', holding ' + heap[fam.R].v : ' (past the end, so no child)') + '.');
    });
  });

  /* ---------- 2. Building a heap: bottom-up heapify against n inserts ---------- */
  DSA.viz('p12-build', function (body, k) {
    var vals = [7, 3, 9, 1, 8, 2, 6, 4, 5, 0], method = 'down', totals = { down: 0, up: 0 };
    var tree = heapTree(k, { cap: 12, w: 360, r: 17, dy: 58, label: 'the array drawn as a tree' });
    tree.el.style.maxWidth = '520px';
    var arr = k.tape({ name: 'the array being turned into a min-heap' });
    var mDown = meterRow(k, 'bottom-up heapify (sift down)', 'var(--v-done)');
    var mUp = meterRow(k, 'n separate inserts (sift up)', 'var(--v-bad)');

    function bottomUp() {
      var a = vals.map(function (v, i) { return { id: 'b' + i, v: v }; }), n = a.length, f = [], swaps = 0, lastParent = (n >> 1) - 1;
      function snap(o) { o.a = a.slice(); o.size = n; o.swaps = swaps; f.push(o); }
      snap({ from: lastParent + 1, note: 'Put all ' + n + ' values in the array in the order they came. The ' + (n - lastParent - 1) + ' items on the right (index ' + (lastParent + 1) + ' to ' + (n - 1) + ') have no children, so each is already a correct heap of one item. More than half the array needs no work.' });
      for (var i = lastParent; i >= 0; i--) {
        var j = i, v = a[i].v, here = 0;
        for (;;) {
          var l = 2 * j + 1, r = l + 1, c = l;
          if (l >= n) { snap({ from: i, at: j, note: v + ' reached index ' + j + ', which has no children. The small tree under index ' + i + ' is now a heap after ' + plural(here, 'swap') + '.' }); break; }
          if (r < n && a[r].v < a[l].v) c = r;
          if (a[c].v >= v) { snap({ from: i, at: j, cmp: c, note: (here ? '' : 'Index ' + i + ' holds ' + v + '. Everything below it is already in heap order. ') + 'Its smaller child is ' + a[c].v + ', and ' + v + ' is not bigger. ' + (here ? 'It stops here after ' + plural(here, 'swap') + '.' : 'Nothing to move: 0 swaps.') }); break; }
          snap({ from: i, at: j, cmp: c, edge: [j, c], note: (here ? '' : 'Index ' + i + ' holds ' + v + '. Everything below it is already in heap order, so only ' + v + ' can be wrong. ') + v + ' is bigger than its smaller child ' + a[c].v + ', so it sinks one level.' });
          sw(a, j, c); j = c; swaps++; here++;
        }
      }
      totals.down = swaps;
      snap({ fin: true, note: 'Finished: a correct min-heap after <b>' + plural(swaps, 'swap') + '</b> for ' + n + ' items. Switch the method to see how many swaps ' + n + ' separate inserts need on the same input.' });
      return f;
    }
    function byInserts() {
      var a = vals.map(function (v, i) { return { id: 'b' + i, v: v }; }), n = a.length, f = [], swaps = 0;
      function snap(o) { o.a = a.slice(); o.swaps = swaps; f.push(o); }
      snap({ size: 0, note: 'Start with an empty heap and insert the ' + n + ' values one at a time, left to right. Each new value lands on the bottom row and may have to climb.' });
      for (var t = 0; t < n; t++) {
        var j = t, v = a[t].v, here = 0;
        while (j > 0) {
          var p = (j - 1) >> 1;
          if (a[p].v <= v) break;
          snap({ size: t + 1, at: j, cmp: p, edge: [p, j], note: (here ? '' : 'Insert ' + v + ' at index ' + t + '. ') + v + ' is smaller than its parent ' + a[p].v + ', so it climbs one level.' });
          sw(a, j, p); j = p; swaps++; here++;
        }
        snap({ size: t + 1, at: j, note: here ? v + ' stops at index ' + j + ' after ' + plural(here, 'swap') + '.' + (j === 0 ? ' It went all the way to the root.' : '') : 'Insert ' + v + ' at index ' + t + '. ' + (t ? 'Its parent ' + a[(t - 1) >> 1].v + ' is not bigger, so it stays: 0 swaps.' : 'It is the first item, so it is the root.') });
      }
      totals.up = swaps;
      snap({ size: n, fin: true, note: 'Finished: also a correct min-heap, after <b>' + plural(swaps, 'swap') + '</b>. The two methods can give different heaps, and both are valid. Compare the two counters.' });
      return f;
    }
    function draw(fr) {
      var n = fr.a.length, size = fr.size, ns = [], cls = [];
      for (var i = 0; i < n; i++) {
        var stt = null;
        if (i >= size) stt = 'dim';
        else if (fr.fin) stt = 'done';
        else if (i === fr.at) stt = 'active';
        else if (i === fr.cmp) stt = 'compare';
        else if (method === 'down' && fr.from != null && i >= fr.from && !(fr.at != null && i === fr.from)) stt = 'done';
        ns[i] = stt; cls[i] = stt;
      }
      tree.show(fr.a.slice(0, size), ns, fr.edge ? [[fr.edge[0], fr.edge[1], 'compare']] : []);
      arr.set({ items: fr.a, cls: cls, ptrs: fr.at != null ? { i: fr.at } : {} });
      var scale = 100 / Math.max(totals.down, totals.up, 1);
      var cur = method === 'down' ? mDown : mUp, oth = method === 'down' ? mUp : mDown, othTotal = method === 'down' ? totals.up : totals.down;
      cur.bar.style.width = (fr.swaps * scale) + '%'; cur.txt.textContent = plural(fr.swaps, 'swap') + ' so far';
      oth.bar.style.width = (othTotal * scale) + '%'; oth.txt.textContent = plural(othTotal, 'swap') + ' in total';
    }
    function rebuild() {
      var d = bottomUp(), u = byInserts();
      player.set(method === 'down' ? d : u);
    }
    var rnd = k.rng(5);
    var inVals = k.input({ label: 'values (3 to 12 numbers, 0 to 99)', name: 'Values', value: vals.join(' '), width: 240,
      help: 'The numbers to turn into a min-heap, in the order they arrive. Both methods run on the same input, so the two swap counters below compare them fairly.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 3, maxLen: 12 }); inVals.bad(!a); if (a) { vals = a; rebuild(); }
    } });
    function setVals(a) { vals = a; inVals.input.value = a.join(' '); inVals.bad(false); rebuild(); }
    body.appendChild(k.tools(inVals,
      k.seg([['down', 'Bottom-up heapify'], ['up', 'n inserts']], method, function (m) { method = m; rebuild(); }, { name: 'Method',
        help: '<b>Bottom-up heapify</b> starts from the last parent and sinks each item toward the leaves. <b>n inserts</b> adds the items one by one and lets each climb toward the root. Bottom-up usually needs fewer swaps, because most items sit near the bottom and have only a short way to sink.' }),
      k.button('Shuffle', function () { var a = vals.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); sw(a, i, j); } setVals(a); }),
      k.button('Largest first', function () { setVals(vals.slice().sort(function (x, y) { return y - x; })); }, null,
        'Sorts the values from largest to smallest. Each new insert is then the smallest so far and must climb all the way to the root, so the n inserts counter jumps. This is the worst input for inserts.')));
    body.appendChild(k.stage(tree.el));
    body.appendChild(arr.el);
    body.appendChild(k.label('swaps on this input'));
    body.appendChild(mDown.el);
    body.appendChild(mUp.el);
    body.appendChild(k.legend([['active', 'the item being placed'], ['compare', 'what it is compared with'], ['done', 'already in heap order']]));
    var d0 = bottomUp(); byInserts();
    var player = k.player({ frames: d0, draw: draw, interval: 1300 });
  });

  /* ---------- 3. Where the work is: worst-case swaps per level, both directions ---------- */
  DSA.viz('p12-levels', function (body, k) {
    var L = 6;
    var holder = k.h('div'), vars = k.vars(), note = k.h('div', { class: 'viz-note' }, k.h('div'));
    function fmt(x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function render() {
      var rowH = 34, W = 340, x0 = 92, maxW = W - x0 - 6, H = L * rowH + 26;
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'worst-case swaps at each level of the tree' });
      var n = (1 << L) - 1, maxWork = (1 << (L - 1)) * (L - 1), sumDown = 0, sumUp = 0;
      svg.appendChild(k.s('text', { x: 2, y: 12, class: 'p12-th', text: 'level: items' }));
      svg.appendChild(k.s('text', { x: x0, y: 12, class: 'p12-th', text: 'items × longest trip = most swaps' }));
      for (var d = 0; d < L; d++) {
        var cnt = 1 << d, down = L - 1 - d, up = d, y = 22 + d * rowH;
        sumDown += cnt * down; sumUp += cnt * up;
        svg.appendChild(k.s('text', { x: 2, y: y + 17, class: 'p12-t', text: (d === 0 ? 'root' : d === L - 1 ? 'leaves' : 'level ' + d) + ': ' + fmt(cnt) }));
        [[cnt * down, down, 'var(--v-done)', 0], [cnt * up, up, 'var(--v-bad)', 15]].forEach(function (b) {
          var w = Math.max(b[0] ? 2 : 0, b[0] / maxWork * maxW), label = fmt(cnt) + ' × ' + b[1] + ' = ' + fmt(b[0]), lw = label.length * 7.3 + 8;
          svg.appendChild(k.s('rect', { x: x0, y: y + b[3], width: w, height: 13, rx: 3, fill: b[2], class: 'p12-bar' }));
          var inside = w + lw > maxW;
          svg.appendChild(k.s('text', { x: inside ? x0 + w - 5 : x0 + w + 5, y: y + b[3] + 10.5, class: 'p12-t', 'text-anchor': inside ? 'end' : 'start', style: inside ? { fill: b[2].replace(')', '-ink)') } : null, text: label }));
        });
      }
      holder.textContent = ''; holder.appendChild(svg);
      var o = {};
      o['levels'] = L; o['items n'] = fmt(n);
      o['bottom-up, at most'] = fmt(sumDown) + ' swaps (' + (sumDown / n).toFixed(2) + ' per item)';
      o['n inserts, at most'] = fmt(sumUp) + ' swaps (' + (sumUp / n).toFixed(2) + ' per item)';
      vars.set(o);
      var leaves = 1 << (L - 1);
      note.firstChild.innerHTML = 'The bottom row holds <b>' + fmt(leaves) + '</b> of the ' + fmt(n) + ' items. Bottom-up heapify never moves them: a leaf has nowhere to sink. Building by inserts can make each of them climb <b>' + (L - 1) + '</b> levels. The long trips land on the crowded row in one method and on the single root in the other.';
    }
    body.appendChild(k.tools(k.slider({ label: 'levels in the tree', name: 'Levels', min: 3, max: 10, value: L, width: 220,
      help: 'How tall the full tree is. Add a level and the item count doubles. The bottom-up cost per item stays under 1 swap, because half the items are leaves that never move. The inserts cost per item keeps growing, because those same leaves can each climb to the root.', on: function (v) { L = v; render(); } })));
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'bottom-up: an item can sink at most to the bottom row'], ['bad', 'n inserts: an item can climb at most to the root']]));
    render();
  });

  /* ---------- 4. Top k of a stream through a min-heap of size k ---------- */
  DSA.viz('p12-topk', function (body, k) {
    var stream = [5, 12, 3, 9, 20, 7, 15, 1, 18, 11], K = 3;
    var tape = k.tape({ name: 'the stream, arriving left to right' });
    var tree = heapTree(k, { cap: 7, w: 300, dy: 52, r: 16, idx: false, label: 'min-heap of the k largest so far' });
    var vars = k.vars();
    function lt(x, y) { return x.v < y.v; }
    function build() {
      var f = [], heap = [], status = [], dropped = 0, tests = 0;
      function snap(o) { o.heap = heap.slice(); o.status = status.slice(); o.dropped = dropped; f.push(o); }
      snap({ i: -1, note: 'Goal: keep the <b>' + K + ' largest</b> values of a stream without storing the stream. The heap on the right will never hold more than ' + K + ' items. It is a <b>min</b>-heap, so its root is the smallest value you are keeping: the one a newcomer has to beat.' });
      stream.forEach(function (x, i) {
        var it = { id: 's' + i, v: x, si: i };
        if (heap.length < K) {
          heap.push(it); siftUp(heap, heap.length - 1, lt); status[i] = 'kept';
          snap({ i: i, hi: it.id, note: '<b>' + x + '</b> arrives. Only ' + (heap.length - 1) + ' of ' + K + ' places are taken, so it joins without a test. The smallest kept value, ' + heap[0].v + ', is at the root.' });
          return;
        }
        var root = heap[0]; tests++;
        if (x <= root.v) {
          status[i] = 'out'; dropped++;
          snap({ i: i, gate: true, rej: true, note: '<b>' + x + '</b> arrives and is compared with the root, ' + root.v + '. It is not bigger. ' + K + ' values at least as large are already kept, so ' + x + ' can never be in the top ' + K + '. It is dropped after one comparison and the heap does not change.' });
        } else {
          snap({ i: i, gate: true, note: '<b>' + x + '</b> arrives and is compared with the root, ' + root.v + '. It is bigger, so ' + root.v + ' is no longer one of the ' + K + ' largest.' });
          status[root.si] = 'out'; dropped++; status[i] = 'kept';
          heap[0] = it; siftDown(heap, 0, lt);
          snap({ i: i, hi: it.id, ev: root.si, note: root.v + ' leaves for good. ' + x + ' takes the root slot and sinks to its place, which costs at most log₂ ' + K + ' swaps. The new root is <b>' + heap[0].v + '</b>.' });
        }
      });
      var kept = heap.map(function (h) { return h.v; }).sort(function (a, b) { return b - a; });
      snap({ i: stream.length, fin: true, note: heap.length < K
        ? 'Only ' + stream.length + ' values arrived, fewer than k = ' + K + ', so all of them are kept and there is no ' + K + '-th largest yet.'
        : 'The stream has ended. The heap holds the ' + K + ' largest values: <b>' + kept.join(', ') + '</b>. Its root, <b>' + heap[0].v + '</b>, is the ' + K + '-th largest. ' + dropped + ' values were thrown away along the way, and memory never went above ' + K + ' items.' });
      return f;
    }
    function draw(fr) {
      tape.set({
        items: stream.map(function (v, i) { return { id: 't' + i, v: v }; }),
        cls: stream.map(function (_, i) {
          if (i === fr.ev) return 'bad';
          if (i === fr.i) return fr.rej ? 'bad' : fr.hi ? 'done' : 'active';
          if (fr.status[i] === 'kept') return 'done';
          if (fr.status[i] === 'out') return 'bad dim';
          return null;
        }),
        ptrs: fr.i >= 0 && fr.i < stream.length ? { now: fr.i } : {}
      });
      tree.show(fr.heap, fr.heap.map(function (h, j) { return h.id === fr.hi ? 'active' : (fr.gate && j === 0) ? 'compare' : 'done'; }));
      vars.set({ k: K, 'kept in the heap': fr.heap.length, 'root (smallest kept)': fr.heap.length ? fr.heap[0].v : 'none', 'thrown away': fr.dropped });
    }
    var inS = k.input({ label: 'stream (3 to 12 numbers, 0 to 99)', name: 'Stream', value: stream.join(' '), width: 240,
      help: 'The values that arrive, left to right. Put big numbers early and most later arrivals lose to the root after one comparison.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 3, maxLen: 12 }); inS.bad(!a); if (a) { stream = a; player.set(build()); }
    } });
    body.appendChild(k.tools(inS, k.slider({ label: 'k =', name: 'k', min: 1, max: 6, value: K, width: 120,
      help: 'How many of the largest values to keep. The heap never grows past k items. Raise k and the root, the value a newcomer must beat, gets smaller, so more newcomers beat it and push an older value out.', on: function (v) { K = v; player.set(build()); } })));
    body.appendChild(k.row(
      k.h('div', { class: 'p12-col' }, tape.el, vars.el),
      k.h('div', { class: 'p12-col' }, k.label('min-heap of the k largest so far'), k.stage(tree.el))));
    body.appendChild(k.legend([['active', 'just arrived or just placed'], ['compare', 'the root being challenged'], ['done', 'kept'], ['bad', 'dropped (fades out)']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 5. Running median: two piles that keep each other level ---------- */
  DSA.viz('p12-median', function (body, k) {
    var CAP = 12, BW = 100, BH = 23, STEP = 25, BASE = 192, XL = 90, XR = 270;
    var lo = [], hi = [], seq = 0, els = {}, timer = null, pending = null;
    var svg = k.s('svg', { viewBox: '0 0 360 236', role: 'img', 'aria-label': 'two piles of numbers: the smaller half and the larger half' });
    svg.appendChild(k.s('line', { x1: 30, x2: 150, y1: BASE + 2, y2: BASE + 2, class: 'g-edge' }));
    svg.appendChild(k.s('line', { x1: 210, x2: 330, y1: BASE + 2, y2: BASE + 2, class: 'g-edge' }));
    svg.appendChild(k.s('text', { x: XL, y: BASE + 20, class: 'p12-th', 'text-anchor': 'middle', text: 'lo: the smaller half' }));
    svg.appendChild(k.s('text', { x: XL, y: BASE + 37, class: 'p12-t', 'text-anchor': 'middle', style: { fontFamily: 'var(--sans)' }, text: 'max-heap: biggest on top' }));
    svg.appendChild(k.s('text', { x: XR, y: BASE + 20, class: 'p12-th', 'text-anchor': 'middle', text: 'hi: the larger half' }));
    svg.appendChild(k.s('text', { x: XR, y: BASE + 37, class: 'p12-t', 'text-anchor': 'middle', style: { fontFamily: 'var(--sans)' }, text: 'min-heap: smallest on top' }));
    var layer = k.s('g'); svg.appendChild(layer);
    var med = k.h('div', { class: 'p12-med' }, 'median', k.h('b', { text: '–' }));
    var vars = k.vars(), note = k.h('div', { class: 'viz-note' }, k.h('div'));
    function top(pile) { return pile === lo ? lo[lo.length - 1] : hi[0]; }
    function median() { if (!lo.length) return null; return lo.length > hi.length ? top(lo).v : (top(lo).v + top(hi).v) / 2; }
    function place(it, x, y) { els[it.id].style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
    function render(marks) {
      marks = marks || {};
      var seen = {};
      function pile(arr, x, topFirst) {
        /* drawn bottom to top; lo is ascending so its biggest is on top, hi is drawn descending so its smallest is on top */
        var order = topFirst ? arr.slice().reverse() : arr;
        order.forEach(function (it, j) {
          seen[it.id] = 1;
          var isTop = j === order.length - 1;
          if (!els[it.id]) {
            els[it.id] = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: -BW / 2, y: 0, width: BW, height: BH, rx: 6 }), k.s('text', { x: 0, y: BH / 2, text: it.v }));
            layer.appendChild(els[it.id]);
            place(it, 180, -2);
            void els[it.id].getBoundingClientRect();
          }
          els[it.id].setAttribute('class', 'g-node viz-glide' + (marks[it.id] ? ' s-' + marks[it.id] : isTop ? ' s-path' : ''));
          place(it, x, BASE - (j + 1) * STEP);
        });
      }
      pile(lo, XL, false); pile(hi, XR, true);
      Object.keys(els).forEach(function (id) { if (!seen[id]) { els[id].remove(); delete els[id]; } });
      var m = median();
      med.lastChild.textContent = m == null ? '–' : m;
      vars.set({ 'numbers seen': lo.length + hi.length, 'size of lo': lo.length, 'size of hi': hi.length });
    }
    function medText() {
      var m = median();
      if (lo.length > hi.length) return 'lo has one more item, so the median is its top: <b>' + m + '</b>.';
      return 'The piles are the same height, so the median is the average of the two tops: (' + top(lo).v + ' + ' + top(hi).v + ') / 2 = <b>' + m + '</b>.';
    }
    function flush() { if (timer) { clearTimeout(timer); timer = null; } if (pending) { var p = pending; pending = null; p(); } }
    function ins(arr, it) { var i = 0; while (i < arr.length && arr[i].v <= it.v) i++; arr.splice(i, 0, it); }
    function add(v, quiet) {
      flush();
      if (lo.length + hi.length >= CAP) { note.firstChild.innerHTML = '<b>This widget stops at ' + CAP + ' numbers</b> so the piles fit on a phone. Press Reset to start again.'; return; }
      var it = { id: 'm' + (seq++), v: v }, why;
      if (!lo.length) { ins(lo, it); why = 'lo is empty, so <b>' + v + '</b> starts it.'; }
      else if (v <= top(lo).v) { why = '<b>' + v + '</b> is not bigger than ' + top(lo).v + ', the top of lo, so it belongs with the smaller half.'; ins(lo, it); }
      else { why = '<b>' + v + '</b> is bigger than ' + top(lo).v + ', the top of lo, so it belongs with the larger half.'; ins(hi, it); }
      var fix = null;
      if (lo.length > hi.length + 1) fix = function () {
        var t = lo.pop(); ins(hi, t); var mk = {}; mk[t.id] = 'compare'; render(mk);
        note.firstChild.innerHTML = 'Rebalance: lo was 2 taller, so its top, <b>' + t.v + '</b>, moves across. It was the biggest of the smaller half, so it is still no bigger than anything in hi. ' + medText();
      };
      else if (hi.length > lo.length) fix = function () {
        var t = hi.shift(); ins(lo, t); var mk = {}; mk[t.id] = 'compare'; render(mk);
        note.firstChild.innerHTML = 'Rebalance: hi was taller, so its top, <b>' + t.v + '</b>, moves across. It was the smallest of the larger half, so it is still no smaller than anything in lo. ' + medText();
      };
      if (quiet) { if (fix) fix(); return; }
      var marks = {}; marks[it.id] = 'active'; render(marks);
      if (fix) {
        note.firstChild.innerHTML = why + ' Now lo has ' + lo.length + ' and hi has ' + hi.length + ': the piles are out of balance.';
        pending = fix; timer = setTimeout(flush, k.reduced ? 0 : 1100);
      } else note.firstChild.innerHTML = why + ' ' + medText();
    }
    function reset() {
      flush(); lo = []; hi = []; render();
      [5, 15, 1, 3, 8].forEach(function (v) { add(v, true); });
      render();
      note.firstChild.innerHTML = 'Five numbers are in: 5, 15, 1, 3, 8. Sorted, the middle one is 5, and 5 is on top of lo. Add a number and watch which pile it joins and whether a top has to cross over.';
    }
    function typed() {
      var t = field.input.value.trim(), ok = /^\d{1,2}$/.test(t);
      field.bad(!ok);
      if (!ok) { flush(); note.firstChild.innerHTML = '<b>Type a whole number from 0 to 99.</b>'; return; }
      add(+t);
    }
    var field = k.input({ label: 'number (0 to 99)', value: '9', width: 120, on: function (v) { field.bad(!/^\d{1,2}$/.test(v.trim())); } });
    field.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') typed(); });
    var addRow = k.tools(field, k.button('Add', typed, 'primary'), k.button('Reset', reset));
    k.explain('Number and Add', 'Adds the number to a pile: lo if it is not bigger than the top of lo, hi otherwise. If one pile becomes too tall, its top crosses to the other pile. Add several big numbers in a row to see hi grow and then hand its smallest top across, which keeps the median on top of the piles.', addRow);
    body.appendChild(addRow);
    body.appendChild(med);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['path', 'the two tops: all the median needs'], ['active', 'just added'], ['compare', 'moved across to rebalance']]));
    reset();
  });

  /* ---------- 6. K-way merge: a heap holding one head per list ---------- */
  DSA.viz('p12-merge', function (body, k) {
    var lists = [[1, 4, 5], [1, 3, 4], [2, 6]], NAMES = 'ABCD';
    var holder = k.h('div'), out = null, outHolder = k.h('div'), vars = k.vars();
    var cells = [], hNodes = {}, hEdges = [], SLOT = [[300, 50], [258, 104], [342, 104], [236, 158]];
    function lt(x, y) { return x.v < y.v || (x.v === y.v && x.li < y.li); }
    function parse(str) {
      var parts = String(str).split(/[|;\/]/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (parts.length < 2 || parts.length > 4) return null;
      var res = [], total = 0;
      for (var i = 0; i < parts.length; i++) {
        var a = k.ints(parts[i], { min: 0, max: 99, minLen: 1, maxLen: 5 });
        if (!a) return null;
        a.sort(function (x, y) { return x - y; }); total += a.length; res.push(a);
      }
      return total <= 12 ? res : null;
    }
    function mount() {
      var K = lists.length, rowH = 40, H = Math.max(34 + K * rowH, 186), total = 0;
      var svg = k.s('svg', { viewBox: '0 0 380 ' + H, role: 'img', 'aria-label': 'sorted lists on the left, a heap of their first unused items on the right' });
      svg.appendChild(k.s('text', { x: 4, y: 12, class: 'p12-th', text: 'k sorted lists' }));
      svg.appendChild(k.s('text', { x: 378, y: 12, class: 'p12-th', 'text-anchor': 'end', text: 'min-heap: one head per list' }));
      cells = []; hNodes = {}; hEdges = [];
      lists.forEach(function (a, li) {
        total += a.length;
        svg.appendChild(k.s('text', { x: 10, y: 44 + li * rowH, class: 'p12-th', 'text-anchor': 'middle', text: NAMES[li] }));
        cells.push(a.map(function (v, j) {
          var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: 24 + j * 36, y: 29 + li * rowH, width: 32, height: 30, rx: 6 }), k.s('text', { x: 40 + j * 36, y: 44 + li * rowH, text: v }));
          svg.appendChild(g); return g;
        }));
      });
      for (var e = 1; e < 4; e++) {
        var p = SLOT[(e - 1) >> 1], c = SLOT[e], ln = k.s('line', { x1: p[0], y1: p[1], x2: c[0], y2: c[1], class: 'g-edge' });
        ln.style.opacity = 0; svg.appendChild(ln); hEdges.push(ln);
      }
      lists.forEach(function (_, li) {
        var val = k.s('text', { x: -7, y: 0 }), tag = k.s('text', { x: 14, y: 1, text: NAMES[li], style: { fontSize: '12px', opacity: '.75' } });
        var g = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: -25, y: -15, width: 50, height: 30, rx: 8 }), val, tag);
        g.val = val; g.style.opacity = 0; svg.appendChild(g); hNodes[li] = g;
      });
      holder.textContent = ''; holder.appendChild(svg);
      out = k.tape({ n: total, ptrs: false, name: 'merged output' });
      outHolder.textContent = ''; outHolder.appendChild(out.el);
    }
    function build() {
      var f = [], heads = lists.map(function () { return 0; }), heap = [], outv = [], total = 0, K = lists.length;
      lists.forEach(function (a) { total += a.length; });
      function snap(o) { o.heads = heads.slice(); o.heap = heap.map(function (h) { return { li: h.li, v: h.v }; }); o.out = outv.slice(); o.total = total; f.push(o); }
      lists.forEach(function (a, li) { heap.push({ li: li, v: a[0] }); siftUp(heap, heap.length - 1, lt); });
      snap({ note: 'Each list is sorted, so the smallest unused item of a list is its first one, its <b>head</b>. Put the ' + K + ' heads into a min-heap. The smallest item of all must be one of them, and the heap keeps it at the root.' });
      while (heap.length) {
        var t = heap[0], name = NAMES[t.li];
        outv.push({ id: 'o' + outv.length, v: t.v });
        snap({ pop: t.li, note: 'The root is <b>' + t.v + '</b> from list ' + name + '. Every other unused item sits behind one of the heads, and ' + t.v + ' is the smallest head, so nothing smaller is left. Write it to the output.' });
        heads[t.li]++;
        var nxt = lists[t.li][heads[t.li]];
        if (nxt != null) {
          heap[0] = { li: t.li, v: nxt }; siftDown(heap, 0, lt);
          snap({ pushed: t.li, note: 'List ' + name + '\'s next item, <b>' + nxt + '</b>, replaces it in the heap and sinks to its place. The heap is back to one head per list, and its new root is ' + heap[0].v + ' from list ' + NAMES[heap[0].li] + '.' });
        } else {
          var last = heap.pop();
          if (heap.length) { heap[0] = last; siftDown(heap, 0, lt); }
          snap({ note: 'List ' + name + ' is used up, so nothing replaces its head. ' + (heap.length ? 'The heap shrinks to ' + plural(heap.length, 'head') + '.' : 'The heap is empty.') });
        }
      }
      snap({ fin: true, note: 'All ' + total + ' items are out in sorted order. Each went into the heap once and came out once, and the heap never held more than ' + K + ' items, so each step cost about log₂ ' + K + ' comparisons instead of a scan of every list.' });
      return f;
    }
    function draw(fr) {
      lists.forEach(function (a, li) {
        a.forEach(function (_, j) {
          var stt = j < fr.heads[li] ? 'dim' : j === fr.heads[li] ? (fr.pop === li ? 'active' : 'frontier') : '';
          cells[li][j].setAttribute('class', 'g-node' + (stt ? ' s-' + stt : ''));
        });
      });
      var inHeap = {};
      fr.heap.forEach(function (h, s) {
        inHeap[h.li] = 1;
        var g = hNodes[h.li];
        g.val.textContent = h.v;
        g.style.opacity = 1;
        g.style.transform = 'translate(' + SLOT[s][0] + 'px,' + SLOT[s][1] + 'px)';
        g.setAttribute('class', 'g-node viz-glide s-' + (fr.pop === h.li || fr.pushed === h.li ? 'active' : 'frontier'));
      });
      lists.forEach(function (_, li) { if (!inHeap[li]) hNodes[li].style.opacity = 0; });
      hEdges.forEach(function (ln, e) { ln.style.opacity = e + 1 < fr.heap.length ? .75 : 0; });
      out.set({ items: fr.out, cls: fr.out.map(function (_, i) { return fr.pop != null && i === fr.out.length - 1 ? 'active' : 'done'; }) });
      vars.set({ 'lists k': lists.length, 'heads in the heap': fr.heap.length, 'written out': fr.out.length + ' of ' + fr.total });
    }
    var rnd = k.rng(23);
    var field = k.input({ label: 'lists, split by | (2 to 4 lists, 12 numbers at most)', name: 'Lists', value: lists.map(function (a) { return a.join(' '); }).join(' | '), width: 260,
      help: 'The sorted lists to merge, split by |. Each list is sorted for you. Add a fourth list and the heap grows to 4 heads, one per list, however long the lists are.', on: function (v) {
      var p = parse(v); field.bad(!p); if (p) { lists = p; mount(); player.set(build()); }
    } });
    body.appendChild(k.tools(field, k.button('Random', function () {
      var K = 2 + Math.floor(rnd() * 3), res = [];
      for (var i = 0; i < K; i++) res.push(k.randInts(2 + Math.floor(rnd() * 2), 0, 30, rnd).sort(function (x, y) { return x - y; }));
      lists = res; field.input.value = res.map(function (a) { return a.join(' '); }).join(' | '); field.bad(false);
      mount(); player.set(build());
    })));
    mount();
    body.appendChild(k.stage(holder));
    body.appendChild(outHolder);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'a head: waiting in the heap'], ['active', 'the smallest head, taken now'], ['done', 'written out']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1400 });
  });
})();
