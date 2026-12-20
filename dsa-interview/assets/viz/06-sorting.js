/* Widgets for pages/06-sorting.html
   p06-lab      sorting lab: four algorithms, four input shapes, live comparison and move counters,
                and a scoreboard of all four on the same input (12 bars or 2,000 items)
   p06-merge    merge sort drawn as its recursion: numbers travel down as pieces split, then back up as pieces merge
   p06-pivot    quicksort with a choice of pivot rule and zone scheme, plus the shape of its recursion
   p06-stable   cards with a team number and a name: a stable and an unstable sort on the same list
   p06-count    counting sort: values drop into one bucket per value, then are written back in order
   p06-select   quickselect: the range that can still hold the k-th item shrinks after every partition
   p06-runs     how TimSort sees an array: runs that already rise or fall, then merges of whole runs   */
(function () {
  'use strict';

  if (!document.getElementById('p06-style')) {
    var st = document.createElement('style');
    st.id = 'p06-style';
    st.textContent =
      '.p06-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
      '.p06-chips .viz-btn{height:32px;font-size:.8rem;padding:0 10px}' +
      '.p06-chips .lab{font-size:.72rem;font-weight:700;color:var(--text-soft);text-transform:uppercase;letter-spacing:.06em;margin-right:2px}' +
      '.p06-board{margin:6px 0 2px}' +
      '.p06-board .r{display:grid;grid-template-columns:74px minmax(0,1fr) 84px;gap:10px;align-items:center;font:600 .8rem var(--mono);color:var(--text-soft);padding:4px 0}' +
      '.p06-board .r.on .n{color:var(--accent-ink);font-weight:800}' +
      '.p06-board .r b{text-align:right;color:var(--text)}' +
      '.p06-board .msg{font-size:.86rem;color:var(--text-soft);padding:6px 0}' +
      '.p06-glide{transition:transform .5s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
      '.p06-fade{transition:opacity .3s,stroke .3s}' +
      '.p06-cards{position:relative;height:68px;--n:8;max-width:520px;margin:0 auto}' +
      '.p06-card{position:absolute;left:0;top:0;width:calc(100%/var(--n));height:100%;padding:3px;transform:translateX(calc(var(--p)*100%));transition:transform .7s cubic-bezier(.3,1.1,.4,1)}' +
      '.p06-card>div{height:100%;border-radius:10px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));display:flex;flex-direction:column;align-items:center;justify-content:center;transition:background .3s,border-color .3s,color .3s;overflow:hidden}' +
      '.p06-card b{font:800 1.15rem/1.15 var(--mono)}' +
      '.p06-card span{font:650 .72rem/1.2 var(--sans)}' +
      '.p06-runs{display:flex;height:30px;margin-top:4px}' +
      '.p06-run{box-sizing:border-box;padding:0 3px;min-width:0;font:700 .72rem var(--mono);color:var(--text-soft);text-align:center;white-space:nowrap;overflow:hidden;transition:width .4s}' +
      '.p06-run i{display:block;height:4px;border-radius:4px;background:var(--rc,var(--v-frontier));margin-bottom:3px}' +
      '@media (prefers-reduced-motion: reduce){.p06-glide,.p06-fade,.p06-card,.p06-run{transition:none}}';
    document.head.appendChild(st);
  }

  /* ---------- shared helpers ---------- */
  /* opt: { name, help } explains the whole row once in "What the controls do" */
  function chips(k, label, options, value, on, opt) {
    var wrap = k.h('div', { class: 'p06-chips' }, label ? k.h('span', { class: 'lab', text: label }) : null), btns = [];
    if (opt) k.explain(opt.name, opt.help, wrap);
    function set(v) { btns.forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); }); }
    options.forEach(function (op) {
      var b = k.button(op[1], function () { set(op[0]); on(op[0]); });
      b.dataset.v = op[0]; btns.push(b); wrap.appendChild(b);
    });
    set(value); wrap.set = set;
    return wrap;
  }
  /* an array of n numbers in a named shape. big = true gives values for count-only runs */
  function gen(shape, n, rnd, big) {
    var a = [], i;
    if (shape === 'equal') { var pool = [20, 50, 80]; for (i = 0; i < n; i++) a.push(pool[Math.floor(rnd() * 3)]); return a; }
    if (shape === 'random') { for (i = 0; i < n; i++) a.push(big ? 1 + Math.floor(rnd() * 1e6) : 5 + Math.floor(rnd() * 95)); return a; }
    var step = big ? 1 : Math.max(1, Math.floor(96 / n));
    for (i = 0; i < n; i++) a.push(4 + i * step);
    if (shape === 'reversed') a.reverse();
    if (shape === 'nearly') {
      var want = Math.max(1, Math.round(n / 8)), used = {}, guard = 0;
      while (want > 0 && guard++ < 10000) {
        var p = Math.floor(rnd() * (n - 1));
        if (used[p] || used[p + 1] || used[p - 1]) continue;
        used[p] = 1; var t = a[p]; a[p] = a[p + 1]; a[p + 1] = t; want--;
      }
    }
    return a;
  }
  function items(vals) { return vals.map(function (v, i) { return { id: 'b' + i, v: v }; }); }
  function num(x) { return Math.round(x).toLocaleString('en-US'); }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  /* The four sorts of the lab. With rec = true every comparison becomes a frame;
     with rec = false the same code only counts, so it can run on 2,000 items. */
  function runSort(name, nums, rec) {
    var a = items(nums), n = a.length, C = { cmp: 0, mov: 0 }, fin = {}, f = [], p;
    function sw(x, y) { var t = a[x]; a[x] = a[y]; a[y] = t; }
    function snap(cls, note, win, view) { f.push({ a: (view || a).slice(), cls: cls, win: win || null, cmp: C.cmp, mov: C.mov, note: note }); }
    function idle() { return a.map(function () { return null; }); }

    function insertion() {
      function cls(i, key, look) { return a.map(function (_, q) { return q === key ? 'active lift' : q === look ? 'compare' : q <= i ? 'frontier' : null; }); }
      for (var i = 1; i < n; i++) {
        var j = i - 1, key = a[i], moved = false;
        while (j >= 0) {
          C.cmp++;
          if (a[j].v > key.v) {
            var big = a[j]; a[j + 1] = big; a[j] = key; C.mov++; moved = true;
            if (rec) snap(cls(i, j, j + 1), '<b>' + big.v + '</b> is bigger than <b>' + key.v + '</b>, so ' + big.v + ' shifts one place right and ' + key.v + ' moves one place left.' + (j === 0 ? ' ' + key.v + ' has reached the left end, so it stops.' : ''));
            j--;
          } else {
            if (rec) snap(cls(i, j + 1, j), '<b>' + a[j].v + '</b> is not bigger than <b>' + key.v + '</b>, so ' + key.v + ' stops here. ' + (moved ? '' : 'It did not have to move at all. ') + 'The first ' + (i + 1) + ' bars are in order.');
            break;
          }
        }
        if (moved) C.mov++;
      }
    }

    function merge() {
      (function ms(lo, hi) {
        if (lo >= hi) return;
        var mid = lo + ((hi - lo) >> 1);
        ms(lo, mid); ms(mid + 1, hi);
        var L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1), out = [], i = 0, j = 0;
        function view() { return a.slice(0, lo).concat(out, L.slice(i), R.slice(j), a.slice(hi + 1)); }
        function cls(act, other) { var c = []; for (var q = 0; q < n; q++) c.push(q < lo || q > hi ? null : q === act ? 'active' : q === other ? 'compare' : q < lo + out.length ? 'frontier' : null); return c; }
        var where = 'Merging indexes ' + lo + (mid > lo ? ' to ' + mid : '') + ' with ' + (mid + 1) + (hi > mid + 1 ? ' to ' + hi : '') + '. ';
        while (i < L.length && j < R.length) {
          C.cmp++;
          var l = L[i], r = R[j], takeL = l.v <= r.v;
          out.push(takeL ? l : r); if (takeL) i++; else j++;
          if (rec) {
            var other = takeL ? lo + out.length + (L.length - i) : lo + out.length;
            snap(cls(lo + out.length - 1, other), where + 'Front bars: <b>' + l.v + '</b> on the left, <b>' + r.v + '</b> on the right. ' +
              (takeL ? l.v + ' is not bigger, so the left one is placed next.' : r.v + ' is smaller, so it slides in ahead of the left bars that remain.'), [lo, hi], view());
          }
        }
        var side = i < L.length ? 'left' : 'right', rest = L.slice(i).concat(R.slice(j));
        out = out.concat(rest); i = L.length; j = R.length;
        C.mov += 2 * out.length;
        for (var q = 0; q < out.length; q++) a[lo + q] = out[q];
        if (rec) snap(cls(-1, -1), 'The ' + (side === 'left' ? 'right' : 'left') + ' half is used up. The ' + plural(rest.length, 'bar') + ' left in the ' + side + ' half ' + (rest.length === 1 ? 'is' : 'are already in order and') + ' copied over with no more comparisons. Indexes ' + lo + ' to ' + hi + ' are now one sorted piece.', [lo, hi]);
      })(0, n - 1);
    }

    function quick() {
      (function qs(lo, hi) {
        if (lo > hi) return;
        if (lo === hi) { fin[lo] = 1; return; }
        var pv = a[hi], i = lo;
        function cls(look) { return a.map(function (_, q) { return fin[q] ? 'done' : q < lo || q > hi ? null : q === hi ? 'active' : q === look ? 'compare lift' : q < i ? 'frontier' : null; }); }
        for (var j = lo; j < hi; j++) {
          C.cmp++;
          var x = a[j], less = x.v < pv.v;
          if (less) { if (i !== j) { sw(i, j); C.mov += 2; } i++; }
          if (rec) snap(cls(less ? i - 1 : j), 'Pivot is <b>' + pv.v + '</b>, the last bar of indexes ' + lo + ' to ' + hi + '. ' +
            (less ? '<b>' + x.v + '</b> is smaller, so it joins the group of smaller bars on the left.' : '<b>' + x.v + '</b> is not smaller, so it stays where it is.'), [lo, hi]);
        }
        if (i !== hi) { sw(i, hi); C.mov += 2; }
        fin[i] = 1;
        var nl = i - lo, nr = hi - i;
        if (rec) snap(a.map(function (_, q) { return fin[q] ? 'done' : q >= lo && q < i ? 'frontier' : null; }),
          'The pivot <b>' + pv.v + '</b> goes between the two groups, at index ' + i + '. That is its final place. ' + plural(nl, 'bar') + ' on its left, ' + nr + ' on its right.' +
          ((nl === 0 || nr === 0) && hi - lo >= 2 ? ' One side is empty: ' + (hi - lo) + ' comparisons placed only one bar. This is the bad case.' : ''), [lo, hi]);
        qs(lo, i - 1); qs(i + 1, hi);
      })(0, n - 1);
    }

    function heap() {
      var size = n;
      function cls(par, kids) { return a.map(function (_, q) { return q >= size ? 'done' : q === par ? 'active' : kids.indexOf(q) >= 0 ? 'compare' : null; }); }
      function sift(i) {
        while (true) {
          var l = 2 * i + 1, r = l + 1, big = l;
          if (l >= size) return;
          if (r < size) { C.cmp++; if (a[r].v > a[l].v) big = r; }
          C.cmp++;
          var kidsTxt = r < size ? 'children ' + a[l].v + ' and ' + a[r].v + ' (indexes ' + l + ' and ' + r + ')' : 'only child ' + a[l].v + ' (index ' + l + ')';
          if (a[big].v > a[i].v) {
            var pv = a[i].v, cv = a[big].v;
            sw(i, big); C.mov += 2;
            if (rec) snap(cls(big, [i]), 'The bar <b>' + pv + '</b> at index ' + i + ' has ' + kidsTxt + '. The child <b>' + cv + '</b> is bigger than it, so the two swap and ' + pv + ' sinks one level.');
            i = big;
          } else {
            if (rec) snap(cls(i, r < size ? [l, r] : [l]), 'The bar <b>' + a[i].v + '</b> at index ' + i + ' has ' + kidsTxt + '. Neither is bigger, so the heap rule holds here.');
            return;
          }
        }
      }
      for (var i = (n >> 1) - 1; i >= 0; i--) sift(i);
      if (rec) snap(cls(0, []), 'The bars now form a max-heap, so the largest bar, <b>' + a[0].v + '</b>, is at index 0. Phase two: move it to the end, shrink the heap by one, repair the heap, repeat.');
      for (size = n - 1; size > 0; size--) {
        var top = a[0].v;
        sw(0, size); C.mov += 2;
        if (rec) snap(cls(0, []), 'Swap the largest bar <b>' + top + '</b> with the last bar of the heap (index ' + size + '). ' + top + ' is now in its final place. The heap is ' + plural(size, 'bar') + ' long and its new top, ' + a[0].v + ', may be too small.');
        sift(0);
      }
      size = 0;
    }

    if (rec) snap(idle(), {
      insertion: 'Insertion sort keeps a sorted group on the left, at first only the bar at index 0. It takes the next bar and walks it left until the bar beside it is not bigger.',
      merge: 'Merge sort sorts the left half, sorts the right half, then merges the two sorted halves. The first merges are of single bars into pairs.',
      quick: 'Quicksort picks one bar as the <b>pivot</b>. In this lab it is always the last bar of the range. Smaller bars go to its left, the rest to its right, and each side is then sorted the same way.',
      heap: 'Heapsort first arranges the bars as a <b>max-heap</b>: the bar at index i must be at least as big as the bars at indexes 2i+1 and 2i+2, its two children. It starts at index ' + ((n >> 1) - 1) + ', the last bar that has a child.'
    }[name]);
    ({ insertion: insertion, merge: merge, quick: quick, heap: heap })[name]();
    if (rec) {
      snap(a.map(function () { return 'done'; }), 'Sorted with <b>' + C.cmp + '</b> comparisons and <b>' + C.mov + '</b> moves. For scale: comparing every pair of ' + n + ' bars once takes ' + (n * (n - 1) / 2) + ' comparisons, and n × log₂ n is about ' + Math.round(n * Math.log2(n)) + '.');
      return f;
    }
    for (p = 1; p < n; p++) if (a[p - 1].v > a[p].v) throw new Error('p06 sort check failed: ' + name);
    return C;
  }

  /* ---------- 1. Sorting lab ---------- */
  DSA.viz('p06-lab', function (body, k) {
    var N = 12, BIG = 2000, algo = 'insertion', shape = 'random', seed = 21, scale = 'small', bigCache = {};
    var ORDER = ['insertion', 'merge', 'quick', 'heap'], NAMES = { insertion: 'Insertion', merge: 'Merge', quick: 'Quick', heap: 'Heap' };
    var vals = gen(shape, N, k.rng(seed));
    var bars = k.bars({ ptrs: false }), vars = k.vars();
    var board = k.h('div', { class: 'p06-board' }), rows = {};
    ORDER.forEach(function (nm) {
      var meter = k.h('div', { class: 'viz-meter' }, k.h('i')), val = k.h('b');
      rows[nm] = { el: k.h('div', { class: 'r' }, k.h('span', { class: 'n', text: NAMES[nm] }), meter, val), meter: meter, val: val };
      board.appendChild(rows[nm].el);
    });

    function paintBoard() {
      var counts = {};
      if (scale === 'small') ORDER.forEach(function (nm) { counts[nm] = runSort(nm, vals, false).cmp; });
      else {
        if (!bigCache[shape]) { var big = gen(shape, BIG, k.rng(99), true), c = {}; ORDER.forEach(function (nm) { c[nm] = runSort(nm, big, false).cmp; }); bigCache[shape] = c; }
        counts = bigCache[shape];
      }
      var max = 1, min = Infinity;
      ORDER.forEach(function (nm) { max = Math.max(max, counts[nm]); min = Math.min(min, counts[nm]); });
      ORDER.forEach(function (nm) {
        var r = rows[nm];
        r.el.className = 'r' + (nm === algo ? ' on' : '');
        r.meter.style.setProperty('--pct', Math.max(1.5, counts[nm] / max * 100) + '%');
        r.meter.style.setProperty('--mc', counts[nm] === min ? 'var(--v-done)' : counts[nm] === max ? 'var(--v-bad)' : 'var(--v-frontier)');
        r.val.textContent = num(counts[nm]);
      });
    }
    function draw(fr) {
      bars.set({ items: fr.a, cls: fr.cls, win: fr.win });
      vars.set({ comparisons: fr.cmp, moves: fr.mov });
    }
    function refresh() { player.set(runSort(algo, vals, true)); paintBoard(); }

    var segAlgo = k.seg(ORDER.map(function (nm) { return [nm, NAMES[nm]]; }), algo, function (v) { algo = v; refresh(); }, { name: 'Sort',
      help: 'Which sort the bars act out. Watch the <b>comparisons</b> chip: insertion sort compares each bar with the sorted bars to its left, merge sort compares front items of two sorted halves, quicksort compares every bar with a pivot, and heap sort keeps pulling the largest bar off a heap.' });
    var shapes = chips(k, 'input', [['random', 'Random'], ['nearly', 'Nearly sorted'], ['reversed', 'Reversed'], ['equal', 'Many equal']], shape, function (v) {
      shape = v; seed++; vals = gen(shape, N, k.rng(seed)); refresh();
    }, { name: 'Input shape', help: 'Deals 12 new bars in that order. <b>Nearly sorted</b> makes insertion sort the cheapest, because each bar moves only a step or two. <b>Reversed</b> is the worst case for insertion sort and for this quicksort, which always takes the last bar as its pivot. Merge and heap sort barely notice the shape.' });
    var segScale = k.seg([['small', 'these bars'], ['big', 'same shape, ' + num(BIG) + ' items']], scale, function (v) { scale = v; paintBoard(); }, { name: 'Scoreboard size',
      help: 'What the scoreboard counts. <b>These bars</b>: the 12 bars above, where all four sorts look close. <b>' + num(BIG) + ' items</b>: the same shape, much bigger, and the gaps open up. On Random, insertion sort needs about 1,000,000 comparisons and merge sort about 19,000, because n² grows much faster than n log n. On Nearly sorted, insertion sort wins with about 2,000.' });

    body.appendChild(k.tools(segAlgo, shapes));
    body.appendChild(k.stage(bars.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'bar being worked on'], ['compare', 'bar it is compared with'], ['frontier', 'in order so far, or smaller than the pivot'], ['done', 'final position']]));
    body.appendChild(k.label('comparisons each sort needs on this input'));
    body.appendChild(k.tools(segScale));
    body.appendChild(board);
    var player = k.player({ frames: runSort(algo, vals, true), draw: draw, interval: 650 });
    paintBoard();
  });

  /* ---------- 2. Merge sort as its recursion ---------- */
  DSA.viz('p06-merge', function (body, k) {
    var vals = [6, 3, 8, 1, 7, 2, 5, 4];
    var PITCH = 46, CW = 38, CH = 32, ROW = 56, X0 = 14;
    var holder = k.h('div'), vars = k.vars();
    var n, nodes, maxD, leafD, toks, boxes, ghosts;
    function X(slot) { return X0 + slot * PITCH; }
    function Y(d) { return 8 + d * ROW; }

    function mk() {
      n = vals.length; nodes = []; maxD = 0; leafD = [];
      (function tree(lo, hi, d) {
        var nd = { lo: lo, hi: hi, d: d, key: lo + '-' + hi };
        nodes.push(nd); maxD = Math.max(maxD, d);
        if (lo < hi) { var mid = lo + ((hi - lo) >> 1); nd.l = tree(lo, mid, d + 1); nd.r = tree(mid + 1, hi, d + 1); }
        else leafD[lo] = d;
        return nd;
      })(0, n - 1, 0);
      var W = Math.max(240, n * PITCH + 18), H = Y(maxD) + CH + 10, off = (W - (n * PITCH + 18)) / 2;
      X0 = 14 + off;
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'merge sort splitting and merging' });
      boxes = {}; ghosts = {}; toks = [];
      nodes.forEach(function (nd) {
        boxes[nd.key] = k.s('rect', { class: 'p06-fade', x: X(nd.lo) - 4, y: Y(nd.d) - 4, width: (nd.hi - nd.lo) * PITCH + CW + 8, height: CH + 8, rx: 11, fill: 'none', stroke: 'var(--border-strong)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' });
        svg.appendChild(boxes[nd.key]);
        if (nd.l) {
          var g = k.s('g', { class: 'p06-fade' });
          for (var sl = nd.lo; sl <= nd.hi; sl++) g.appendChild(k.s('text', { class: 'g-wt', x: X(sl) + CW / 2, y: Y(nd.d) + CH / 2, style: { fontSize: '15px' }, text: vals[sl] }));
          ghosts[nd.key] = g; svg.appendChild(g);
        }
      });
      vals.forEach(function (v) {
        var g = k.s('g', { class: 'g-node p06-glide' }, k.s('rect', { x: 0, y: 0, width: CW, height: CH, rx: 8 }), k.s('text', { x: CW / 2, y: CH / 2, style: { fontSize: '16px' }, text: v }));
        toks.push(g); svg.appendChild(g);
      });
      holder.textContent = ''; holder.appendChild(svg);
      X0 = 14 + off;
    }

    function build() {
      var f = [], pos = [], cls = [], hid = {}, cmp = 0, moved = 0, levels = 0, id;
      for (id = 0; id < n; id++) { pos.push([id, 0]); cls.push(null); }
      function snap(o) { o.pos = k.clone(pos); o.cls = cls.slice(); o.hid = k.clone(hid); o.cmp = cmp; o.moved = moved; f.push(o); }
      snap({ reveal: 0, pieces: 1, note: 'One list of ' + n + ' numbers. Merge sort does not try to sort it in one go. It cuts the list in half and gives itself two smaller lists to sort.' });
      for (var d = 1; d <= maxD; d++) {
        for (id = 0; id < n; id++) pos[id] = [id, Math.min(d, leafD[id])];
        var pieces = nodes.filter(function (nd) { return nd.d === d || (!nd.l && nd.d < d); }).length;
        snap({ reveal: d, pieces: pieces, note: d < maxD ? 'Cut ' + (d === 1 ? 'the list' : 'every piece') + ' in half: ' + pieces + ' pieces now. The grey numbers above show where each piece came from.'
          : 'Cut again: ' + pieces + ' pieces of one number each. A list of one number is already sorted, so the cutting stops here, after ' + plural(maxD, 'round') + ' of halving.' });
      }
      var order = {};
      nodes.forEach(function (nd) { if (!nd.l) order[nd.key] = [nd.lo]; });
      for (d = maxD - 1; d >= 0; d--) {
        var lvl = nodes.filter(function (nd) { return nd.d === d && nd.l; });
        if (lvl.length) levels++;
        lvl.forEach(function (nd) {
          var L = order[nd.l.key], R = order[nd.r.key], i = 0, j = 0, w = nd.lo, out = [];
          hid[nd.key] = 1;
          function place(t) { pos[t] = [w++, d]; out.push(t); moved++; }
          while (i < L.length && j < R.length) {
            cmp++;
            var l = L[i], r = R[j], takeL = vals[l] <= vals[r], t = takeL ? l : r, o = takeL ? r : l;
            if (takeL) i++; else j++;
            out.forEach(function (q) { cls[q] = 'frontier'; });
            place(t); cls[t] = 'active'; cls[o] = 'compare';
            snap({ reveal: maxD, act: nd.key, note: 'Look only at the front number of each piece: <b>' + vals[l] + '</b> and <b>' + vals[r] + '</b>. ' +
              (takeL ? vals[l] + ' is not bigger, so it moves up first.' : vals[r] + ' is smaller, so it moves up first.') });
            cls[o] = order[takeL ? nd.r.key : nd.l.key].length > 1 ? 'frontier' : null;
          }
          var rest = L.slice(i).concat(R.slice(j)), side = i < L.length ? 'left' : 'right';
          rest.forEach(place);
          out.forEach(function (q) { cls[q] = 'frontier'; });
          snap({ reveal: maxD, act: nd.key, note: 'The ' + (side === 'left' ? 'right' : 'left') + ' piece is empty. What is left of the ' + side + ' piece (' + rest.map(function (q) { return vals[q]; }).join(', ') + ') is already in order, so it moves up without a comparison. This piece of ' + out.length + ' is sorted.' });
          order[nd.key] = out;
        });
      }
      for (id = 0; id < n; id++) cls[id] = 'done';
      snap({ reveal: maxD, fin: true, note: 'Sorted. There were ' + plural(levels, 'level') + ' of merging, and each level moved at most all ' + n + ' numbers up once: ' + moved + ' moves and ' + cmp + ' comparisons in total. Doubling the list adds only one more level.' });
      return f;
    }
    function draw(fr) {
      toks.forEach(function (g, id) {
        g.style.transform = 'translate(' + X(fr.pos[id][0]) + 'px,' + Y(fr.pos[id][1]) + 'px)';
        g.setAttribute('class', 'g-node p06-glide' + (fr.cls[id] ? ' s-' + fr.cls[id] : ''));
      });
      nodes.forEach(function (nd) {
        boxes[nd.key].style.opacity = nd.d <= fr.reveal ? 1 : 0;
        boxes[nd.key].style.stroke = fr.act === nd.key ? 'var(--accent)' : 'var(--border-strong)';
        if (ghosts[nd.key]) ghosts[nd.key].style.opacity = fr.reveal > nd.d && !fr.hid[nd.key] ? 0.75 : 0;
      });
      vars.set({ 'rounds of halving': maxD, comparisons: fr.cmp, 'numbers moved up': fr.moved });
    }
    var field = k.input({ label: 'your numbers (2 to 8, each 0 to 99)', name: 'Your numbers', width: 230, value: vals.join(' '),
      help: 'The list to sort. Type 8 numbers and you get 3 rows of splitting and 3 rows of merging, because 8 halves to 1 in 3 steps. Type an already sorted list and the row count stays the same: merge sort does the same work whatever the order.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 2, maxLen: 8 }); field.bad(!a);
      if (a) { vals = a; mk(); player.set(build()); }
    } });
    var rnd = k.rng(12);
    body.appendChild(k.tools(field, k.button('Shuffle', function () {
      vals = vals.slice().sort(function () { return rnd() - 0.5; }); field.input.value = vals.join(' '); field.bad(false); mk(); player.set(build());
    })));
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'front number that lost'], ['active', 'front number that moved up'], ['frontier', 'part of a sorted piece'], ['done', 'final order']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });

  /* ---------- 3. Quicksort: pivot rule, zone scheme and the shape of the recursion ---------- */
  DSA.viz('p06-pivot', function (body, k) {
    var N = 10, shape = 'sorted', rule = 'last', zones = 2, seed = 5, vals = gen(shape, N, k.rng(seed));
    var bars = k.bars({ ptrRows: 2 }), vars = k.vars();
    var ice = k.s('svg', { role: 'img', 'aria-label': 'one row per level of recursion' });

    function build() {
      var a = items(vals), n = a.length, rnd = k.rng(seed * 7 + 1), f = [], fin = {}, calls = [], cmp = 0, depth = 0;
      function sw(x, y) { var t = a[x]; a[x] = a[y]; a[y] = t; }
      function snap(o) { o.a = a.slice(); o.fin = k.clone(fin); o.calls = k.clone(calls); o.cmp = cmp; o.depth = depth; f.push(o); }
      function pick(lo, hi) {
        var mid = lo + ((hi - lo) >> 1);
        if (rule === 'last') return { at: hi, why: 'the last bar of the range' };
        if (rule === 'mid') return { at: mid, why: 'the middle bar of the range' };
        if (rule === 'rand') return { at: lo + Math.floor(rnd() * (hi - lo + 1)), why: 'a bar chosen at random' };
        var three = [lo, mid, hi].sort(function (x, y) { return a[x].v - a[y].v || x - y; });
        return { at: three[1], why: 'the median of the first, middle and last bars (' + a[lo].v + ', ' + a[mid].v + ', ' + a[hi].v + ')' };
      }
      function lopsided(nl, nr, m) { return (nl === 0 || nr === 0) && m >= 3 ? ' One side is empty, so the next call is only one bar shorter than this one.' : ''; }
      snap({ lo: 0, hi: -1, note: 'Each call of quicksort partitions one range, which puts its pivot in its final place, and then calls itself on the bars to the left and to the right. The panel below draws one row per level of calls.' });
      (function qs(lo, hi, d) {
        if (lo > hi) return;
        var call = { lo: lo, hi: hi, d: d, p0: -1, p1: -1 }; calls.push(call); depth = Math.max(depth, d + 1);
        if (lo === hi) { fin[lo] = 1; call.p0 = call.p1 = lo; return; }
        var pk = pick(lo, hi), pv = a[pk.at].v, m = hi - lo + 1, i, look;
        if (zones === 2) {
          sw(pk.at, hi); i = lo;
          snap({ lo: lo, hi: hi, i: i, j: -1, piv: hi, note: 'Range ' + lo + ' to ' + hi + ' (' + m + ' bars). The pivot is ' + pk.why + ': <b>' + pv + '</b>.' + (pk.at !== hi ? ' It is swapped to the end of the range to keep it out of the way.' : '') });
          for (var j = lo; j < hi; j++) {
            cmp++;
            var x = a[j].v, less = x < pv;
            if (less) { sw(i, j); i++; }
            snap({ lo: lo, hi: hi, i: i, j: j, piv: hi, look: less ? i - 1 : j, note: less ? '<b>' + x + '</b> is smaller than the pivot ' + pv + '. ' + (i - 1 === j ? 'It is already at the edge of the smaller group (index ' + j + '), so only <b>i</b> moves' : 'Swap it to index ' + (i - 1) + ', the edge of the smaller group, and move <b>i</b>') + ' one place right.'
              : '<b>' + x + '</b> is not smaller than the pivot ' + pv + '. Leave it. Only <b>j</b> moves on.' });
          }
          sw(i, hi); fin[i] = 1; call.p0 = call.p1 = i;
          snap({ lo: lo, hi: hi, i: -1, j: -1, note: 'Swap the pivot <b>' + pv + '</b> into index ' + i + ', between the two groups. It will never move again. Left side: ' + plural(i - lo, 'bar') + '. Right side: ' + plural(hi - i, 'bar') + '.' + lopsided(i - lo, hi - i, m) });
          qs(lo, i - 1, d + 1); qs(i + 1, hi, d + 1);
        } else {
          var lt = lo, gt = hi; i = lo;
          snap({ lo: lo, hi: hi, lt: lt, i: i, gt: gt, three: true, note: 'Range ' + lo + ' to ' + hi + ' (' + m + ' bars). The pivot value is ' + pk.why + ': <b>' + pv + '</b>. Three groups will form: smaller, equal, bigger.' });
          while (i <= gt) {
            cmp++;
            var y = a[i].v, msg;
            if (y < pv) { sw(lt, i); look = lt; lt++; i++; msg = '<b>' + y + '</b> is smaller than ' + pv + ': swap it to the edge of the smaller group. <b>lt</b> and <b>i</b> both move right.'; }
            else if (y > pv) { sw(i, gt); look = gt; gt--; msg = '<b>' + y + '</b> is bigger than ' + pv + ': swap it to the right end and move <b>gt</b> left. The bar that came back has not been checked yet, so <b>i</b> stays.'; }
            else { look = i; i++; msg = '<b>' + y + '</b> equals the pivot: it stays in the middle group. Only <b>i</b> moves.'; }
            snap({ lo: lo, hi: hi, lt: lt, i: i, gt: gt, three: true, look: look, note: msg });
          }
          for (var q = lt; q <= gt; q++) fin[q] = 1;
          call.p0 = lt; call.p1 = gt;
          snap({ lo: lo, hi: hi, i: -1, j: -1, note: (gt - lt + 1 === 1 ? 'The one bar' : 'All ' + (gt - lt + 1) + ' bars') + ' equal to <b>' + pv + '</b> ' + (gt - lt + 1 === 1 ? 'is' : 'are') + ' in final position (indexes ' + lt + ' to ' + gt + ') and will not be looked at again. Left side: ' + plural(lt - lo, 'bar') + '. Right side: ' + plural(hi - gt, 'bar') + '.' + (gt - lt === 0 ? lopsided(lt - lo, hi - gt, m) : '') });
          qs(lo, lt - 1, d + 1); qs(gt + 1, hi, d + 1);
        }
      })(0, n - 1, 0);
      var ideal = Math.ceil(Math.log2(n + 1));
      snap({ lo: 0, hi: -1, end: true, note: 'Sorted with <b>' + cmp + '</b> comparisons, and the calls went <b>' + depth + '</b> levels deep. With perfect pivots ' + n + ' bars need about ' + ideal + ' levels. With the worst pivots they need ' + n + '.' +
        (depth >= n - 1 && n > 4 ? ' This run is the worst case: the picture below is a staircase.' : depth <= ideal + 1 ? ' This run is close to the best case: the picture below is short and wide.' : '') });
      return f;
    }
    function draw(fr) {
      var n = fr.a.length, inRange = fr.hi >= fr.lo;
      bars.set({
        items: fr.a,
        cls: fr.a.map(function (_, p) {
          if (fr.end || fr.fin[p]) return 'done';
          if (!inRange || p < fr.lo || p > fr.hi) return null;
          if (p === fr.look) return 'compare lift';
          if (fr.three) return p < fr.lt ? 'frontier' : p < fr.i ? 'active' : null;
          if (p === fr.piv) return 'active';
          return fr.i >= 0 && p < fr.i ? 'frontier' : null;
        }),
        win: inRange ? [fr.lo, fr.hi] : null,
        ptrs: !inRange || fr.i < 0 ? {} : fr.three ? { lt: fr.lt, i: fr.i, gt: fr.gt } : { i: fr.i, j: fr.j }
      });
      var cw = 400 / n, rh = 15;
      ice.setAttribute('viewBox', '0 0 440 ' + (n * rh + 6));
      ice.textContent = '';
      fr.calls.forEach(function (c) {
        ice.appendChild(k.s('g', { class: 'g-node' + (c.p0 < 0 ? ' s-active' : '') }, k.s('rect', { x: 20 + c.lo * cw + 1, y: 3 + c.d * rh, width: (c.hi - c.lo + 1) * cw - 2, height: rh - 3, rx: 3 })));
        if (c.p0 >= 0) ice.appendChild(k.s('g', { class: 'g-node s-done' }, k.s('rect', { x: 20 + c.p0 * cw + 1, y: 3 + c.d * rh, width: (c.p1 - c.p0 + 1) * cw - 2, height: rh - 3, rx: 3 })));
      });
      vars.set({ comparisons: fr.cmp, 'levels of calls': fr.depth, 'best possible': Math.ceil(Math.log2(n + 1)), 'worst possible': n });
    }
    function redo() { player.set(build()); }
    var shapes = chips(k, 'input', [['sorted', 'Sorted'], ['random', 'Random'], ['reversed', 'Reversed'], ['equal', 'Many equal']], shape, function (v) {
      shape = v; seed++; vals = gen(shape, N, k.rng(seed)); redo();
    }, { name: 'Input shape', help: 'Deals 10 new bars in that order. <b>Sorted</b> and <b>Reversed</b> are the traps for the Last bar rule: the pivot is always the biggest or smallest bar left, so one side is empty and the calls below form a staircase. <b>Many equal</b> uses only three values, to test the groups.' });
    var rules = chips(k, 'pivot', [['last', 'Last bar'], ['mid', 'Middle bar'], ['rand', 'Random'], ['med3', 'Median of three']], rule, function (v) { rule = v; if (v === 'rand') seed++; redo(); }, { name: 'Pivot rule',
      help: 'Which bar of each range becomes the pivot. On sorted input <b>Last bar</b> always picks the biggest, so the calls go 10 levels deep. <b>Middle bar</b>, <b>Random</b> and <b>Median of three</b> pick a value nearer the middle, so each range splits in two and the calls stay close to the best case of 4 levels.' });
    var segZ = k.seg([[2, 'Two groups'], [3, 'Three groups']], zones, function (v) { zones = v; redo(); }, { name: 'Groups',
      help: 'How each range is split. <b>Two groups</b>: smaller than the pivot, and the rest. Bars equal to the pivot go into the rest and are sorted again and again. <b>Three groups</b> sets all bars equal to the pivot aside at once, so Many equal input finishes in a few short levels.' });
    body.appendChild(k.tools(rules));
    body.appendChild(k.tools(shapes, segZ));
    body.appendChild(k.stage(bars.el));
    body.appendChild(k.legend([['active', 'pivot, or equal to it'], ['compare', 'being compared'], ['frontier', 'smaller than the pivot'], ['done', 'final position']]));
    body.appendChild(k.label('the calls, one row per level. A grey bar is one call. Green marks where its pivot ended up.'));
    body.appendChild(k.stage(ice));
    body.appendChild(vars.el);
    var player = k.player({ frames: build(), draw: draw, interval: 800 });
  });

  /* ---------- 4. Stable and unstable: same key, different labels ---------- */
  DSA.viz('p06-stable', function (body, k) {
    var NAMES = ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal'], teams = [2, 1, 3, 2, 1, 3, 2, 1], rnd = k.rng(4);
    var order = NAMES.map(function (_, i) { return i; }), els = [];
    var wrap = k.h('div', { class: 'p06-cards' }), note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    NAMES.forEach(function (nm) {
      var c = k.h('div', { class: 'p06-card' }, k.h('div', k.h('b'), k.h('span', { text: nm })));
      els.push(c); wrap.appendChild(c);
    });
    function groups() {
      var g = {};
      order.forEach(function (id) { (g[teams[id]] = g[teams[id]] || []).push(id); });
      return g;
    }
    function paint(judge) {
      var g = judge ? groups() : null, ok = {};
      if (g) Object.keys(g).forEach(function (t) { ok[t] = g[t].every(function (id, i) { return i === 0 || g[t][i - 1] < id; }); });
      order.forEach(function (id, p) {
        els[id].style.setProperty('--p', p);
        els[id].firstChild.firstChild.textContent = teams[id];
        els[id].className = 'p06-card' + (g ? (ok[teams[id]] ? ' s-done' : ' s-bad') : '');
      });
      return ok;
    }
    function listing(g, t) { return 'team ' + t + ' reads ' + g[t].map(function (id) { return NAMES[id]; }).join(', '); }
    function reset() { order = NAMES.map(function (_, i) { return i; }); }
    function mergeSort(ids) {
      if (ids.length < 2) return ids;
      var mid = ids.length >> 1, L = mergeSort(ids.slice(0, mid)), R = mergeSort(ids.slice(mid)), out = [], i = 0, j = 0;
      while (i < L.length && j < R.length) out.push(teams[L[i]] <= teams[R[j]] ? L[i++] : R[j++]);   // <= : on a tie the earlier card goes first
      return out.concat(L.slice(i), R.slice(j));
    }
    function selectionSort(ids) {
      ids = ids.slice();
      for (var i = 0; i < ids.length - 1; i++) {
        var m = i;
        for (var j = i + 1; j < ids.length; j++) if (teams[ids[j]] < teams[ids[m]]) m = j;
        var t = ids[i]; ids[i] = ids[m]; ids[m] = t;   // a long swap can carry a card past its equals
      }
      return ids;
    }
    function say(html) { note.firstChild.innerHTML = html; }
    function sortWith(stable) {
      reset(); order = stable ? mergeSort(order) : selectionSort(order);
      var ok = paint(true), g = groups(), ts = Object.keys(g), broken = ts.filter(function (t) { return !ok[t]; });
      if (stable) say('<b>Merge sort (stable).</b> ' + ts.map(function (t) { return listing(g, t); }).join('; ') + '. Every team is still in A to Z order. Cards with the same team number kept the order they had before the sort.');
      else if (broken.length) say('<b>Selection sort (not stable).</b> ' + broken.map(function (t) { return listing(g, t); }).join('; ') + '. That is no longer A to Z. A swap carried a card over other cards with the same team number, and the earlier order by name was lost.');
      else say('<b>Selection sort (not stable).</b> This time the ties happened to stay in order. An unstable sort does not promise to scramble ties. It only makes no promise to keep them. Press New teams and try again.');
    }
    var sortRow = k.tools(
      k.button('Sort by team: stable', function () { sortWith(true); }, 'primary'),
      k.button('Sort by team: unstable', function () { sortWith(false); }),
      k.button('New teams', function () {
        teams = teams.map(function () { return 1 + Math.floor(rnd() * 3); }); reset(); paint(false);
        say('New team numbers, same A to Z order by name. Sort by team with each kind of sort and compare.');
      }));
    k.explain('Sort buttons', 'Each sort starts again from the A to Z list and sorts it by team number. The <b>stable</b> sort (merge sort) keeps names in A to Z order inside each team, so every team turns green. The <b>unstable</b> sort (selection sort) makes long swaps that can jump a card over others with the same team, so a team can turn red. <b>New teams</b> deals new team numbers to try again.', sortRow);
    body.appendChild(sortRow);
    body.appendChild(k.label('eight people in A to Z order by name. The big number is their team.'));
    body.appendChild(k.stage(wrap));
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'team still in A to Z order'], ['bad', 'team no longer in A to Z order']]));
    paint(false);
    say('The list is sorted by name. Now sort it by team number, once with each button, and read the names inside each team afterwards.');
  });

  /* ---------- 5. Counting sort: one bucket per value ---------- */
  DSA.viz('p06-count', function (body, k) {
    var vals = [3, 7, 1, 3, 9, 0, 7, 3, 4, 1], K = 10;
    var PITCH = 34, TW = 28, TH = 24, TOP = 70, BOT = 198, VW = 352;
    var holder = k.h('div'), vars = k.vars(), toks, countTxt, n, xin, step;
    function bx(v) { return 6 + v * PITCH + 3; }

    function mk() {
      n = vals.length;
      var svg = k.s('svg', { viewBox: '0 0 ' + VW + ' 292', role: 'img', 'aria-label': 'counting sort buckets' });
      var total = [], seen = [], maxC = 1, i;
      for (i = 0; i < K; i++) { total.push(0); seen.push(0); }
      vals.forEach(function (v) { total[v]++; maxC = Math.max(maxC, total[v]); });
      step = Math.min(TH + 2, (BOT - TOP - TH - 6) / Math.max(1, maxC - 1));
      xin = function (i) { return (VW - n * PITCH) / 2 + i * PITCH + 3; };
      function cap(y, t) { svg.appendChild(k.s('text', { class: 'g-wt', x: 6, y: y, style: { textAnchor: 'start', fontSize: '12px' }, text: t })); }
      cap(9, 'input'); cap(59, 'buckets 0 to 9, with the count under each'); cap(247, 'output');
      countTxt = [];
      for (i = 0; i < K; i++) {
        svg.appendChild(k.s('path', { d: 'M' + (bx(i) - 3) + ',' + TOP + ' V' + BOT + ' H' + (bx(i) + TW + 3) + ' V' + TOP, fill: 'none', stroke: 'var(--border-strong)', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }));
        svg.appendChild(k.s('text', { class: 'g-wt', x: bx(i) + TW / 2, y: BOT + 13, style: { fontSize: '13px' }, text: i }));
        countTxt.push(k.s('text', { class: 'g-wt', x: bx(i) + TW / 2, y: BOT + 29, style: { fontSize: '13px', fill: 'var(--text)' } }));
        svg.appendChild(countTxt[i]);
      }
      for (i = 0; i < n; i++) svg.appendChild(k.s('rect', { x: xin(i), y: 256, width: TW, height: TH, rx: 7, fill: 'none', stroke: 'var(--border-strong)', 'stroke-dasharray': '3 3' }));
      toks = vals.map(function (v) {
        var lab = total[v] > 1 ? v + 'abcdefghij'.charAt(seen[v]++) : String(v);
        var g = k.s('g', { class: 'g-node p06-glide' }, k.s('rect', { x: 0, y: 0, width: TW, height: TH, rx: 7 }), k.s('text', { x: TW / 2, y: TH / 2, style: { fontSize: '13px' }, text: lab }));
        g.lab = lab; svg.appendChild(g); return g;
      });
      holder.textContent = ''; holder.appendChild(svg);
    }

    function build() {
      var f = [], where = [], count = [], bucket = [], steps = 0, i;
      for (i = 0; i < K; i++) { count.push(0); bucket.push([]); }
      for (i = 0; i < n; i++) where.push({ at: 'in', i: i });
      function snap(o) {
        o.where = k.clone(where); o.count = count.slice(); o.steps = steps; f.push(o);
      }
      snap({ note: plural(n, 'number') + ', each from 0 to 9. A value that small can be used directly as an index into an array of 10 counters. Equal values carry a letter so you can tell them apart.' });
      vals.forEach(function (v, id) {
        bucket[v].push(id); count[v]++; steps++;
        where[id] = { at: 'bucket', v: v, s: bucket[v].length - 1 };
        snap({ hot: id, note: 'Read <b>' + toks[id].lab + '</b>. Go straight to bucket ' + v + ' and add one: count[' + v + '] is now ' + count[v] + '. No other number was looked at.' });
      });
      var w = 0, skipped = [];
      for (var v = 0; v < K; v++) {
        steps++;
        if (!bucket[v].length) { skipped.push(v); continue; }
        var first = true;
        while (bucket[v].length) {
          var id = bucket[v].shift(); count[v]--; steps++;
          bucket[v].forEach(function (q, s) { where[q].s = s; });
          where[id] = { at: 'out', i: w };
          snap({ hot: id, note: (first && skipped.length ? 'Bucket' + (skipped.length > 1 ? 's ' : ' ') + skipped.join(', ') + (skipped.length > 1 ? ' are' : ' is') + ' empty: skip. ' : '') +
            'Bucket ' + v + ': write <b>' + toks[id].lab + '</b> into output slot ' + w + '. Items leave a bucket in the order they arrived, so equal values keep their original order.' });
          w++; first = false; skipped = [];
        }
      }
      snap({ fin: true, note: 'Sorted in ' + steps + ' steps: ' + n + ' reads, ' + K + ' bucket visits and ' + n + ' writes. The number of comparisons between items is 0. The cost is n + k, where k is the number of possible values.' });
      return f;
    }
    function draw(fr) {
      toks.forEach(function (g, id) {
        var w = fr.where[id], x, y;
        if (w.at === 'in') { x = xin(w.i); y = 18; }
        else if (w.at === 'bucket') { x = bx(w.v); y = BOT - 4 - TH - w.s * step; }
        else { x = xin(w.i); y = 256; }
        g.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        g.setAttribute('class', 'g-node p06-glide' + (fr.fin ? ' s-done' : id === fr.hot ? ' s-active' : w.at === 'bucket' ? ' s-frontier' : w.at === 'out' ? ' s-done' : ''));
      });
      countTxt.forEach(function (t, v) { t.textContent = fr.count[v]; t.style.opacity = fr.count[v] ? 1 : 0.4; });
      vars.set({ 'n (items)': n, 'k (possible values)': K, 'steps so far': fr.steps, comparisons: 0 });
    }
    var field = k.input({ label: 'your numbers (2 to 10, each 0 to 9)', name: 'Your numbers', value: vals.join(' '), width: 230,
      help: 'The digits to sort. Each one drops into the bucket for its value, and the comparisons chip stays at 0. Type the same digit several times and the letters show that equal digits come out in the order they went in.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 9, minLen: 2, maxLen: 10 }); field.bad(!a);
      if (a) { vals = a; mk(); player.set(build()); }
    } });
    body.appendChild(k.tools(field));
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'item being handled'], ['frontier', 'waiting in its bucket'], ['done', 'written to the output']]));
    var player = k.player({ frames: build(), draw: draw, interval: 900 });
  });

  /* ---------- 6. Quickselect: narrow down to the k-th item ---------- */
  DSA.viz('p06-select', function (body, k) {
    var vals = [34, 12, 78, 56, 9, 91, 45, 23, 67, 50], K = 4, seed = 3, shuf = k.rng(8);
    var bars = k.bars({ ptrRows: 1 }), vars = k.vars();
    function ord(x) { return x + (x % 100 >= 11 && x % 100 <= 13 ? 'th' : x % 10 === 1 ? 'st' : x % 10 === 2 ? 'nd' : x % 10 === 3 ? 'rd' : 'th'); }

    function build() {
      var a = items(vals), n = a.length, kk = Math.min(K, n), t = kk - 1, lo = 0, hi = n - 1, rnd = k.rng(seed), f = [], work = [], done = false;
      function sw(x, y) { var q = a[x]; a[x] = a[y]; a[y] = q; }
      function snap(o) { o.a = a.slice(); o.lo = lo; o.hi = hi; o.t = t; o.kk = kk; o.work = work.slice(); f.push(o); }
      snap({ note: 'You want the <b>' + ord(kk) + ' smallest</b> bar: the one that would stand at index ' + t + ' if all the bars were sorted. Sorting everything answers that, but it also orders bars you never ask about.' });
      while (!done) {
        var m = hi - lo + 1;
        if (lo === hi) { snap({ found: lo, note: 'Only one bar is left in the range, at index ' + lo + ', which is the target index. <b>' + a[lo].v + '</b> is the ' + ord(kk) + ' smallest.' }); break; }
        var at = lo + Math.floor(rnd() * m), pv = a[at].v;
        snap({ piv: at, note: 'The answer is somewhere in indexes ' + lo + ' to ' + hi + ' (' + m + ' bars). Pick one of them at random as the pivot: <b>' + pv + '</b>.' });
        sw(at, hi);
        var i = lo;
        for (var j = lo; j < hi; j++) if (a[j].v < pv) { sw(i, j); i++; }
        sw(i, hi);
        work.push(m - 1);
        if (i === t) { snap({ found: i, note: 'One partition pass (' + (m - 1) + ' comparisons) puts the pivot <b>' + pv + '</b> at index ' + i + '. That is the target index, so ' + pv + ' is the ' + ord(kk) + ' smallest. The bars on each side were never sorted.' }); done = true; }
        else if (i < t) {
          snap({ placed: i, drop: [lo, i], note: 'One partition pass (' + (m - 1) + ' comparisons) puts the pivot <b>' + pv + '</b> at index ' + i + ', its final place. The target index ' + t + ' is to the right, so the pivot and the ' + plural(i - lo, 'bar') + ' on its left cannot be the answer. Drop them without sorting them.' });
          lo = i + 1;
        } else {
          snap({ placed: i, drop: [i, hi], note: 'One partition pass (' + (m - 1) + ' comparisons) puts the pivot <b>' + pv + '</b> at index ' + i + ', its final place. The target index ' + t + ' is to the left, so the pivot and the ' + plural(hi - i, 'bar') + ' on its right cannot be the answer. Drop them without sorting them.' });
          hi = i - 1;
        }
      }
      return f;
    }
    function draw(fr) {
      var n = fr.a.length, total = fr.work.reduce(function (x, y) { return x + y; }, 0);
      bars.set({
        items: fr.a,
        cls: fr.a.map(function (_, p) {
          if (fr.found != null) return p === fr.found ? 'path' : 'dim';
          if (p < fr.lo || p > fr.hi) return 'dim';
          if (p === fr.placed) return 'done';
          if (fr.drop && p >= fr.drop[0] && p <= fr.drop[1]) return 'bad';
          return p === fr.piv ? 'active lift' : null;
        }),
        win: fr.found != null ? null : [fr.lo, fr.hi],
        ptrs: { 'k-th': fr.t }
      });
      vars.set({ 'target index': fr.t, 'bars still in play': fr.found != null ? 1 : fr.hi - fr.lo + 1, comparisons: fr.work.length ? fr.work.join(' + ') + (fr.work.length > 1 ? ' = ' + total : '') : 0, 'a full sort, about': Math.round(n * Math.log2(n)) });
    }
    function redo() { player.set(build()); }
    var field = k.input({ label: 'your numbers (2 to 10, each 1 to 99)', name: 'Your numbers', value: vals.join(' '), width: 230,
      help: 'The bars to search. Whatever order you type, the pivot is picked at random, so each round usually drops about half of the bars still in play. Compare the <b>comparisons</b> chip with <b>a full sort, about</b>: quickselect does less work because it never sorts the side it drops.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 99, minLen: 2, maxLen: 10 }); field.bad(!a);
      if (a) { vals = a; redo(); }
    } });
    var sl = k.slider({ label: 'k (1 = smallest)', name: 'k', min: 1, max: 10, value: K, width: 130, on: function (v) { K = v; redo(); },
      help: 'Which bar you want: k = 1 is the smallest, k = 5 the 5th smallest. After each partition only the side that holds index k − 1 stays lit; the other side fades, because it can never hold the answer.' });
    body.appendChild(k.tools(field, sl, k.button('Shuffle', function () {
      vals = vals.slice().sort(function () { return shuf() - 0.5; }); seed++; field.input.value = vals.join(' '); field.bad(false); redo();
    })));
    body.appendChild(k.stage(bars.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'pivot'], ['done', 'pivot in its final place'], ['bad', 'ruled out this round'], ['path', 'the answer']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 7. TimSort's view of an array: runs ---------- */
  DSA.viz('p06-runs', function (body, k) {
    var N = 12, shape = 'saw', seed = 2, vals = shapeVals();
    var bars = k.bars({ ptrs: false }), vars = k.vars(), strip = k.h('div', { class: 'p06-runs' });
    bars.el.querySelector('.tape-track').appendChild(strip);

    function shapeVals() {
      var r = k.rng(seed);
      if (shape === 'saw') {   // three stretches that already rise or fall
        var a = gen('random', N, r).sort(function (x, y) { return x - y; }), cut1 = 3 + Math.floor(r() * 3), cut2 = cut1 + 3 + Math.floor(r() * 2);
        var p1 = [], p2 = [], p3 = [];
        a.forEach(function (v, i) { (i % 3 === 0 ? p1 : i % 3 === 1 ? p2 : p3).push(v); });
        var all = p1.concat(p2, p3), A = all.slice(0, cut1), B = all.slice(cut1, cut2), Cc = all.slice(cut2);
        A.sort(function (x, y) { return x - y; }); B.sort(function (x, y) { return y - x; }); Cc.sort(function (x, y) { return x - y; });
        for (var i = 1; i < B.length; i++) if (B[i] === B[i - 1]) B[i] = Math.max(1, B[i] - 1);
        return A.concat(B, Cc);
      }
      return gen(shape, N, r);
    }
    function plainMergeCount(nums) {
      var c = 0;
      (function ms(x) {
        if (x.length < 2) return x;
        var mid = x.length >> 1, L = ms(x.slice(0, mid)), R = ms(x.slice(mid)), out = [], i = 0, j = 0;
        while (i < L.length && j < R.length) { c++; out.push(L[i] <= R[j] ? L[i++] : R[j++]); }
        return out.concat(L.slice(i), R.slice(j));
      })(nums);
      return c;
    }
    function build() {
      var a = items(vals), n = a.length, f = [], runs = [], cmp = 0, i = 0, j;
      function snap(o) { o.a = a.slice(); o.runs = k.clone(runs); o.cmp = cmp; f.push(o); }
      snap({ scan: true, note: 'TimSort begins by reading the array once from left to right. It is looking for <b>runs</b>: stretches that already rise, or that fall at every step.' });
      while (i < n) {
        j = i + 1;
        var desc = j < n && a[j].v < a[i].v;
        if (desc) while (j < n && a[j].v < a[j - 1].v) j++;
        else while (j < n && a[j].v >= a[j - 1].v) j++;
        runs.push({ lo: i, hi: j - 1, desc: desc });
        i = j;
      }
      cmp = n - 1;
      var falling = runs.filter(function (r) { return r.desc; }).length;
      snap({ note: 'Comparing each bar with its neighbour (' + (n - 1) + ' comparisons) finds <b>' + plural(runs.length, 'run') + '</b>' + (falling ? ', of which ' + falling + (falling === 1 ? ' falls' : ' fall') + ' (amber)' : '') + '. Lengths: ' + runs.map(function (r) { return r.hi - r.lo + 1; }).join(', ') + '.' });
      if (falling) {
        runs.forEach(function (r) { if (r.desc) { var part = a.slice(r.lo, r.hi + 1).reverse(); for (var q = 0; q < part.length; q++) a[r.lo + q] = part[q]; r.desc = false; r.flip = true; } });
        snap({ note: 'Each falling run is reversed where it stands. That needs no comparisons. Now every run rises, so the array is ' + plural(runs.length, 'sorted piece') + ' waiting to be merged.' });
        runs.forEach(function (r) { delete r.flip; });
      }
      var round = 0;
      while (runs.length > 1) {
        round++;
        var next = [];
        for (var p = 0; p < runs.length; p += 2) {
          if (p + 1 >= runs.length) { next.push(runs[p]); continue; }
          var A = runs[p], B = runs[p + 1], L = a.slice(A.lo, A.hi + 1), R = a.slice(B.lo, B.hi + 1), out = [], x = 0, y = 0, c = 0;
          while (x < L.length && y < R.length) { c++; out.push(L[x].v <= R[y].v ? L[x++] : R[y++]); }
          out = out.concat(L.slice(x), R.slice(y));
          for (var q = 0; q < out.length; q++) a[A.lo + q] = out[q];
          cmp += c;
          var merged = { lo: A.lo, hi: B.hi, desc: false, hot: true };
          next.push(merged);
          var shown = next.concat(runs.slice(p + 2));
          var keep = runs; runs = shown;
          snap({ note: 'Merge the run at indexes ' + A.lo + ' to ' + A.hi + ' with its neighbour at ' + B.lo + ' to ' + B.hi + ': ' + plural(c, 'comparison') + '. ' + plural(shown.length, 'run') + ' left.' });
          runs = keep; delete merged.hot;
        }
        runs = next;
      }
      var plain = plainMergeCount(vals);
      runs[0].fin = true;
      snap({ note: (round === 0 ? 'There was only one run, so the array is sorted after ' + cmp + ' comparisons and no merging at all. This is the O(n) best case.'
        : 'Sorted with <b>' + cmp + '</b> comparisons: ' + (n - 1) + ' to find the runs and ' + (cmp - n + 1) + ' to merge them.') +
        ' A merge sort that ignores the order already present uses ' + plain + ' on this input.' + (cmp > plain ? ' Random data has only short runs, so looking for them does not pay here.' : '') });
      return f;
    }
    function draw(fr) {
      var n = fr.a.length, cls = fr.a.map(function () { return null; });
      strip.textContent = '';
      if (!fr.scan) fr.runs.forEach(function (r) {
        var st = r.fin ? 'done' : r.hot ? 'active' : r.desc || r.flip ? 'compare' : 'frontier';
        for (var p = r.lo; p <= r.hi; p++) cls[p] = st;
        var len = r.hi - r.lo + 1;
        strip.appendChild(k.h('div', { class: 'p06-run', style: { width: (len / n * 100) + '%', '--rc': 'var(--v-' + st + ')' } }, k.h('i'), (r.desc ? '↓' : '↑') + len));
      });
      bars.set({ items: fr.a, cls: cls });
      vars.set({ runs: fr.scan ? '?' : fr.runs.length, comparisons: fr.cmp });
    }
    function redo() { player.set(build()); }
    var shapes = chips(k, 'input', [['saw', 'Rise, fall, rise'], ['nearly', 'Nearly sorted'], ['reversed', 'Reversed'], ['random', 'Random']], shape, function (v) {
      shape = v; seed++; vals = shapeVals(); field.input.value = vals.join(' '); field.bad(false); redo();
    }, { name: 'Input shape', help: 'Deals 12 bars in that order. <b>Nearly sorted</b> and <b>Reversed</b> are found as one or two long runs, so almost no merging is left. <b>Random</b> breaks into many short runs and needs the most merges.' });
    var field = k.input({ label: 'or your numbers (2 to 12, each 1 to 99)', name: 'Your numbers', value: vals.join(' '), width: 250,
      help: 'Build your own runs. Type <code>1 2 3 9 8 7</code>: one rising run and one falling run, which is flipped and then merged once.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 99, minLen: 2, maxLen: 12 }); field.bad(!a);
      if (a) { vals = a; shapes.set('custom'); redo(); }
    } });
    body.appendChild(k.tools(shapes));
    body.appendChild(k.tools(field));
    body.appendChild(k.stage(bars.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'a run that rises'], ['compare', 'a run that falls (gets reversed)'], ['active', 'two runs just merged'], ['done', 'sorted']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });
})();
