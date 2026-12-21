/* Reference widgets for the viz kit. Each one shows a different way to use it.
   Read with tools/AUTHORING.md. Page: pages/kit-gallery.html */

/* 1. Tape + window + code marker + chips + the reader's own input.
      Frames come from running the real algorithm, so any input works.
      Captions: each frame carries its own note. When the caption depends on
      something draw() works out, take the 4th argument instead:
        function draw(fr, i, frames, say) { ...; say('<b>' + x + '</b> ...'); }
      Chips flash when a value changes; k.vars({ flash: false }) for live sims. */
DSA.viz('ex-window', function (body, k) {
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();
  var code = k.code([
    'int best = 0, sum = 0, left = 0;',
    'for (int right = 0; right < n; right++) {',
    '    sum += nums[right];            // grow',
    '    while (sum > limit) {',
    '        sum -= nums[left++];       // shrink',
    '    }',
    '    best = Math.max(best, right - left + 1);',
    '}'
  ].join('\n'));
  var nums = [3, 1, 2, 7, 1, 1, 4, 2], limit = 8;

  function build() {
    var f = [], sum = 0, left = 0, best = 0, bestWin = null;
    function snap(line, right, note, hot) {
      f.push({ line: line, left: left, right: right, sum: sum, best: best, bestWin: bestWin, hot: hot, note: note });
    }
    snap(1, -1, 'The window is empty. <b>right</b> will walk forward one cell at a time; <b>left</b> only moves when the window breaks the rule.');
    for (var right = 0; right < nums.length; right++) {
      sum += nums[right];
      snap(3, right, 'Take <b>' + nums[right] + '</b> into the window. Sum is now ' + sum + (sum > limit ? ', which is over the limit of ' + limit + '.' : ', still within ' + limit + '.'), sum > limit ? 'bad' : 'active');
      while (sum > limit) {
        var out = nums[left]; sum -= out; left++;
        snap(5, right, 'Too big, so drop <b>' + out + '</b> from the left. Sum falls to ' + sum + '.', sum > limit ? 'bad' : 'active');
      }
      if (right - left + 1 > best) { best = right - left + 1; bestWin = [left, right]; snap(7, right, 'This window is valid and has ' + best + ' cells: the longest so far.', 'done'); }
    }
    snap(8, nums.length - 1, 'Done. Each cell entered the window once and left at most once, so the whole run is O(n). Longest valid window: <b>' + best + '</b>.', 'done');
    return f;
  }
  function draw(fr) {
    var cls = nums.map(function (_, i) {
      if (fr.right < 0) return null;
      if (i < fr.left || i > fr.right) return 'dim';
      return fr.hot;
    });
    tape.set({ items: nums, cls: cls, win: fr.right >= fr.left && fr.right >= 0 ? [fr.left, fr.right] : null, ptrs: { left: fr.left, right: fr.right } });
    vars.set({ sum: fr.sum, limit: limit, best: fr.best });
    code.line(fr.line);
  }

  var inNums = k.input({ label: 'nums (2-10 numbers, 1-9)', name: 'Numbers', help: 'The array the window slides over. Put a big number in the middle and the window has to shrink past it, because the sum must stay under the limit.', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 2, maxLen: 10 }); inNums.bad(!a); if (a) { nums = a; player.set(build()); }
  } });
  var inLimit = k.slider({ label: 'limit', name: 'Limit', help: 'The largest sum the window may hold. Raise it and the best window grows, because the left edge has to move less often.', min: 3, max: 20, value: limit, on: function (v) { limit = v; player.set(build()); } });
  body.appendChild(k.tools(inNums, inLimit));
  body.appendChild(k.split(k.stage(tape.el, vars.el), code.el));
  body.appendChild(k.legend([['active', 'inside the window'], ['bad', 'window over the limit'], ['done', 'new best']]));
  var player = k.player({ frames: build(), draw: draw });
});

/* 2. Bars that physically swap. Items carry ids, so a swap is a glide, not a relabel. */
DSA.viz('ex-partition', function (body, k) {
  var bars = k.bars({ max: 9 });
  var start = [5, 2, 8, 1, 9, 3, 7, 4];
  function build(vals) {
    var a = vals.map(function (v, i) { return { id: 'b' + i, v: v }; }), f = [];
    var hi = a.length - 1, pivot = a[hi].v, i = 0;
    function snap(j, note, mark) { f.push({ a: a.slice(), i: i, j: j, mark: mark || {}, note: note }); }
    snap(-1, 'The last bar, <b>' + pivot + '</b>, is the pivot. Goal: everything smaller ends up on its left.');
    for (var j = 0; j < hi; j++) {
      var m = {}; m[j] = 'compare';
      if (a[j].v < pivot) {
        snap(j, a[j].v + ' is smaller than the pivot, so it belongs in the left zone.', m);
        if (i !== j) { var t = a[i]; a[i] = a[j]; a[j] = t; }
        i++;
        snap(j, 'Swapped it to the edge of the left zone. The zone grows by one.');
      } else snap(j, a[j].v + ' is not smaller than ' + pivot + '. Leave it where it is.', m);
    }
    var t2 = a[i]; a[i] = a[hi]; a[hi] = t2;
    f.push({ a: a.slice(), i: i, j: -1, mark: {}, fin: i, note: 'Drop the pivot between the two zones. <b>' + pivot + '</b> is now in its final sorted position.' });
    return f;
  }
  function draw(fr) {
    var hi = fr.a.length - 1;
    bars.set({
      items: fr.a,
      cls: fr.a.map(function (_, p) {
        if (fr.fin != null) return p === fr.fin ? 'done' : (p < fr.fin ? 'frontier' : null);
        if (fr.mark[p]) return fr.mark[p] + ' lift';
        if (p === hi) return 'active';
        return p < fr.i ? 'frontier' : null;
      }),
      ptrs: fr.fin != null ? {} : { i: fr.i, j: fr.j }
    });
  }
  var rnd = k.rng(7), vals = start;
  body.appendChild(k.tools(k.button('Shuffle', function () {
    vals = vals.slice().sort(function () { return rnd() - 0.5; }); player.set(build(vals));
  })));
  body.appendChild(k.stage(bars.el));
  body.appendChild(k.legend([['active', 'pivot'], ['compare', 'being compared'], ['frontier', 'smaller than pivot'], ['done', 'final position']]));
  var player = k.player({ frames: build(vals), draw: draw, interval: 900 });
});

/* 3. Graph + a side panel (the priority queue) + distance badges. Click a node to change the start. */
DSA.viz('ex-dijkstra', function (body, k) {
  var nodes = [
    { id: 'A', x: 40, y: 120 }, { id: 'B', x: 150, y: 50 }, { id: 'C', x: 150, y: 190 },
    { id: 'D', x: 270, y: 50 }, { id: 'E', x: 270, y: 190 }, { id: 'F', x: 380, y: 120 }
  ];
  var edges = [['A', 'B', 4], ['A', 'C', 2], ['C', 'B', 1], ['B', 'D', 5], ['C', 'E', 8], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3]];
  var g = k.graph({ w: 420, h: 230, nodes: nodes, edges: edges, label: 'weighted graph' })  // narrow viewBox: labels stay readable on a phone;
  var pq = k.tape({ n: 5, index: false, ptrs: false, name: 'priority queue (smallest first)' });
  var adj = {};
  nodes.forEach(function (n) { adj[n.id] = []; });
  edges.forEach(function (e) { adj[e[0]].push([e[1], e[2]]); adj[e[1]].push([e[0], e[2]]); });

  function build(src) {
    var dist = {}, done = {}, tree = {}, heap = [[0, src]], f = [];
    nodes.forEach(function (n) { dist[n.id] = Infinity; }); dist[src] = 0;
    function snap(note, cur, look) { f.push({ dist: k.clone(dist), done: k.clone(done), tree: k.clone(tree), heap: heap.slice(), cur: cur, look: look, note: note }); }
    snap('Start at <b>' + src + '</b> with distance 0. Every other node is unknown (∞).');
    while (heap.length) {
      heap.sort(function (a, b) { return a[0] - b[0]; });
      var top = heap.shift(), d = top[0], u = top[1];
      if (done[u]) { snap('Pop (' + d + ', ' + u + '). ' + u + ' is already settled with a shorter distance, so skip this stale entry.', null); continue; }
      done[u] = 1;
      snap('Pop the smallest entry: <b>' + u + '</b> at distance ' + d + '. Nothing can beat that now, so ' + u + ' is settled.', u);
      adj[u].forEach(function (p) {
        var v = p[0], w = p[1];
        if (done[v]) return;
        if (d + w < dist[v]) {
          var old = dist[v]; dist[v] = d + w; tree[v] = u; heap.push([d + w, v]);
          snap('Through ' + u + ', ' + v + ' costs ' + d + ' + ' + w + ' = <b>' + (d + w) + '</b>, better than ' + (old === Infinity ? '∞' : old) + '. Record it and push it.', u, u + '-' + v);
        } else snap('Through ' + u + ', ' + v + ' would cost ' + (d + w) + '. The known ' + dist[v] + ' is no worse, so keep it.', u, u + '-' + v);
      });
    }
    snap('The queue is empty. The purple edges are the shortest-path tree from ' + src + '.');
    return f;
  }
  function draw(fr) {
    var ns = {}, es = {}, bd = {};
    nodes.forEach(function (n) {
      ns[n.id] = n.id === fr.cur ? 'active' : fr.done[n.id] ? 'done' : fr.dist[n.id] < Infinity ? 'frontier' : null;
      bd[n.id] = fr.dist[n.id] === Infinity ? '∞' : fr.dist[n.id];
    });
    Object.keys(fr.tree).forEach(function (v) { es[fr.tree[v] + '-' + v] = 'path'; });
    if (fr.look) es[fr.look] = 'compare';
    g.set({ node: ns, edge: es, badge: bd, pulse: fr.look ? [fr.look] : [] });
    var h = fr.heap.slice().sort(function (a, b) { return a[0] - b[0]; }).slice(0, 5);
    pq.set({ items: h.map(function (e) { return { id: e[1] + e[0], label: e[1] + ' ' + e[0] }; }), cls: h.map(function (_, i) { return i === 0 ? 'frontier' : null; }) });
  }
  body.appendChild(k.stage(g.el));
  body.appendChild(pq.el);
  body.appendChild(k.legend([['frontier', 'seen, distance may still improve'], ['active', 'being settled'], ['done', 'settled'], ['path', 'shortest-path tree']]));
  var player = k.player({ frames: build('A'), draw: draw, interval: 1300 });
  g.onNode(function (id) { player.set(build(id)); });
});

/* 4. Grid: a DP table that fills cell by cell and shows which neighbours each cell reads. */
DSA.viz('ex-lcs', function (body, k) {
  var a = 'TRAIN', b = 'RAINY', grid, holder = k.h('div');
  function build() {
    var n = a.length, m = b.length, dp = [], f = [];
    for (var i = 0; i <= n; i++) { dp.push([]); for (var j = 0; j <= m; j++) dp[i].push(i === 0 || j === 0 ? 0 : null); }
    f.push({ dp: k.clone(dp), note: 'Row 0 and column 0 mean "one string is empty", so the answer there is 0.' });
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var same = a[i - 1] === b[j - 1];
      dp[i][j] = same ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
      f.push({ dp: k.clone(dp), at: [i, j], reads: same ? [[i - 1, j - 1]] : [[i - 1, j], [i, j - 1]],
        note: same ? '<b>' + a[i - 1] + '</b> = <b>' + b[j - 1] + '</b>: a match. Take the diagonal value and add 1 → ' + dp[i][j] + '.'
                   : a[i - 1] + ' ≠ ' + b[j - 1] + ': no match. Keep the better of the cell above and the cell to the left → ' + dp[i][j] + '.' });
    }
    f.push({ dp: k.clone(dp), at: [n, m], fin: true, note: 'The bottom-right cell is the answer: the longest common subsequence has length <b>' + dp[n][m] + '</b>.' });
    return f;
  }
  function mk() {
    grid = k.grid({ rows: a.length + 1, cols: b.length + 1, rowHead: ['∅'].concat(a.split('')), colHead: ['∅'].concat(b.split('')) });
    holder.textContent = ''; holder.appendChild(grid.el);
  }
  function draw(fr) {
    grid.set({ v: fr.dp, cls: function (r, c) {
      if (fr.at && fr.at[0] === r && fr.at[1] === c) return fr.fin ? 'done' : 'active';
      if (fr.reads && fr.reads.some(function (p) { return p[0] === r && p[1] === c; })) return 'compare';
      return null;
    } });
  }
  function word(label, get, set, help) {
    var f = k.input({ label: label, help: help, value: get(), width: 110, on: function (v) {
      v = v.toUpperCase().replace(/[^A-Z]/g, ''); f.bad(v.length < 1 || v.length > 7);
      if (v.length >= 1 && v.length <= 7) { set(v); mk(); player.set(build()); }
    } });
    return f;
  }
  body.appendChild(k.tools(word('first word (1-7 letters)', function () { return a; }, function (v) { a = v; }, 'The word down the side of the table. Each letter adds a row.'), word('second word', function () { return b; }, function (v) { b = v; }, 'The word across the top. Matching letters take the diagonal + 1, so shared letters in the same order build the answer.')));
  mk();
  body.appendChild(k.stage(holder));
  body.appendChild(k.legend([['active', 'cell being filled'], ['compare', 'cells it reads']]));
  var player = k.player({ frames: build(), draw: draw, interval: 700 });
});

/* 5. No player at all: a structure the reader pokes at. Custom SVG drawn with k.s. */
DSA.viz('ex-bloom', function (body, k) {
  var M = 16, K = 3, bits, words, lastProbe = null;
  function hash(str, seed) { var x = 2166136261 ^ seed; for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % M); }
  function slots(w) { var out = []; for (var i = 0; i < K; i++) out.push(hash(w, i * 7919 + 13)); return out; }
  function reset() { bits = new Array(M).fill(0); words = []; lastProbe = null; ['kafka', 'redis', 'spark'].forEach(add); }
  function add(w) { slots(w).forEach(function (i) { bits[i] = 1; }); if (words.indexOf(w) < 0) words.push(w); }

  var svg = k.s('svg', { viewBox: '0 0 420 140', role: 'img', 'aria-label': 'bit array' });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  function render() {
    svg.textContent = '';
    var cw = 420 / M;
    for (var i = 0; i < M; i++) {
      var hit = lastProbe && lastProbe.slots.indexOf(i) >= 0;
      var st = hit ? (bits[i] ? (lastProbe.mode === 'add' ? 's-active' : 's-done') : 's-bad') : (bits[i] ? 's-frontier' : '');
      svg.appendChild(k.s('g', { class: 'g-node ' + st },
        k.s('rect', { x: i * cw + 1.5, y: 92, width: cw - 3, height: 36, rx: 6 }),
        k.s('text', { x: i * cw + cw / 2, y: 110, text: bits[i] })));
    }
    if (lastProbe) {
      svg.appendChild(k.s('text', { x: 210, y: 20, class: 'g-wt', style: { fontSize: '15px' }, text: '"' + lastProbe.word + '"' }));
      lastProbe.slots.forEach(function (i, n) {
        svg.appendChild(k.s('path', { class: 'g-edge s-' + (lastProbe.mode === 'add' ? 'active' : bits[i] ? 'done' : 'bad'), d: 'M210,30 C210,66 ' + (i * cw + cw / 2) + ',48 ' + (i * cw + cw / 2) + ',88' }));
        svg.appendChild(k.s('text', { x: 210 + (n - (K - 1) / 2) * 40, y: 46, class: 'g-wt', text: 'h' + (n + 1) }));
      });
    }
    var set = bits.reduce(function (x, y) { return x + y; }, 0);
    vars.set({ 'bits set': set + ' / ' + M, 'items added': words.length, 'chance of a false "maybe"': (Math.pow(set / M, K) * 100).toFixed(1) + '%' });
  }
  function probe(mode) {
    var w = field.input.value.trim().toLowerCase(); if (!w) return;
    var sl = slots(w);
    if (mode === 'add') { add(w); out.firstChild.innerHTML = 'Added <b>' + k.esc(w) + '</b>: its ' + K + ' hash functions point at bits ' + sl.join(', ') + ', and all of them are now 1.'; }
    else {
      var all = sl.every(function (i) { return bits[i]; }), really = words.indexOf(w) >= 0;
      out.firstChild.innerHTML = !all ? '<b>Definitely not present.</b> At least one of its bits is 0, and adding it would have set that bit.'
        : really ? '<b>Probably present.</b> All ' + K + ' bits are 1 (and yes, it was added).'
        : '<b>False positive.</b> All ' + K + ' bits are 1, but only because other words set them. The filter says "maybe" for a word it never saw.';
    }
    lastProbe = { word: w, slots: sl, mode: mode }; render();
  }
  var field = k.input({ label: 'word', name: 'Word', help: 'The word to add or ask about. Its k hash positions light up in the bit array.', value: 'flink', width: 140 });
  body.appendChild(k.tools(field,
    k.button('Add', function () { probe('add'); }, 'primary', 'Sets the word\'s k bits to 1. Bits are never cleared, so the array only fills up.'),
    k.button('Might contain?', function () { probe('ask'); }, '', 'Checks the word\'s k bits. Any 0 means definitely not added; all 1 means maybe, because other words may have set those bits.'),
    k.slider({ label: 'bits m =', name: 'Bits m', help: 'The size of the bit array. More bits means fewer shared bits between words, so fewer false maybes.', min: 8, max: 24, value: M, width: 120, on: function (v) { M = v; reset(); render(); } }),
    k.slider({ label: 'hashes k =', name: 'Hashes k', help: 'How many bits each word sets. A few hashes make a false match less likely; too many fill a small array fast and make it more likely again.', min: 1, max: 5, value: K, width: 100, on: function (v) { K = v; reset(); render(); } })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  reset(); render();
  out.firstChild.innerHTML = 'Three words are already in. Add more and watch the bits fill up, then ask about a word you never added.';
});

/* 6. A continuous simulation: time runs, the reader acts on it. Uses k.loop. */
DSA.viz('ex-bucket', function (body, k) {
  var cap = 8, rate = 2, tokens = 8, log = [], ok = 0, no = 0;
  var svg = k.s('svg', { viewBox: '0 0 440 190', role: 'img', 'aria-label': 'token bucket' });
  var water = k.s('rect', { x: 22, width: 86, rx: 6, fill: 'var(--v-frontier)' });
  var count = k.s('text', { x: 65, y: 100, class: 'g-wt', style: { fontSize: '26px' } });
  var lane = k.s('g');
  svg.appendChild(k.s('path', { d: 'M20,30 V170 H110 V30', fill: 'none', stroke: 'var(--svg-stroke)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  svg.appendChild(water); svg.appendChild(count);
  svg.appendChild(k.s('text', { x: 65, y: 18, class: 'g-wt', text: 'bucket' }));
  svg.appendChild(k.s('text', { x: 285, y: 18, class: 'g-wt', text: 'requests, last 10 seconds' }));
  svg.appendChild(k.s('line', { x1: 145, x2: 425, y1: 130, y2: 130, class: 'g-edge' }));
  svg.appendChild(lane);
  var vars = k.vars(), now = 0;
  function send(n) {
    for (var i = 0; i < n; i++) { if (tokens >= 1) { tokens -= 1; ok++; log.push({ t: now, ok: true, n: i }); } else { no++; log.push({ t: now, ok: false, n: i }); } }
  }
  function paint() {
    var hgt = 136 * tokens / cap;
    water.setAttribute('y', 168 - hgt); water.setAttribute('height', Math.max(0, hgt));
    count.textContent = Math.floor(tokens);
    lane.textContent = '';
    log = log.filter(function (e) { return now - e.t < 10000; });
    log.forEach(function (e) {
      lane.appendChild(k.s('circle', { cx: 425 - (now - e.t) / 10000 * 280, cy: 130 - 16 - e.n * 15, r: 6, fill: e.ok ? 'var(--v-done)' : 'var(--v-bad)' }));
    });
    vars.set({ allowed: ok, rejected: no });
  }
  body.appendChild(k.tools(
    k.button('Send 1 request', function () { send(1); paint(); }, 'primary', 'Takes one token if there is one; otherwise the request is rejected.'),
    k.button('Burst of 6', function () { send(6); paint(); }, '', 'Six requests at once. A full bucket lets a burst through up to its size, then rejects the rest.'),
    k.slider({ label: 'refill per second', name: 'Refill per second', help: 'The steady rate the bucket allows. Raise it and the bucket refills faster after a burst.', min: 1, max: 6, value: rate, on: function (v) { rate = v; } }),
    k.slider({ label: 'bucket size', name: 'Bucket size', help: 'How big a burst can be. A bigger bucket lets more requests through at once without changing the long-run rate.', min: 2, max: 12, value: cap, on: function (v) { cap = v; tokens = Math.min(tokens, cap); } })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['done', 'allowed (took a token)'], ['bad', 'rejected (bucket empty)']]));
  k.loop(function (dt) { now += dt; tokens = Math.min(cap, tokens + rate * dt / 1000); paint(); });
});

/* 7. Two views of one structure kept in sync: a heap as a tree and as the array it really is. */
DSA.viz('ex-heap', function (body, k) {
  var start = [9, 7, 8, 3, 5, 6], next = [10, 4, 11, 2, 12];
  var holder = k.h('div'), g = null, arr = k.tape({ n: 11, name: 'the same heap, stored as an array' });
  function build(heap0, val) {
    var a = heap0.slice(), f = [];
    a.push(val); var i = a.length - 1;
    f.push({ a: a.slice(), at: i, note: 'Insert <b>' + val + '</b> at the first free slot: the end of the array, which is the next leaf of the tree.' });
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (a[p] >= a[i]) { f.push({ a: a.slice(), at: i, cmp: p, note: 'Parent ' + a[p] + ' (index (' + i + '−1)/2 = ' + p + ') is not smaller. The heap rule holds, so stop.' }); break; }
      f.push({ a: a.slice(), at: i, cmp: p, note: val + ' is bigger than its parent ' + a[p] + ' at index (' + i + '−1)/2 = ' + p + '. A max-heap wants the bigger one on top, so swap.' });
      var t = a[p]; a[p] = a[i]; a[i] = t; i = p;
      f.push({ a: a.slice(), at: i, note: 'Swapped. ' + val + ' moved up one level' + (i === 0 ? ' and is now the root: the new maximum.' : '.') });
    }
    f.push({ a: a.slice(), fin: true, note: 'Done in at most one swap per level. A heap of n items has about log₂ n levels.' });
    return f;
  }
  function draw(fr) {
    var L = k.treeLayout(fr.a, { dx: 44, dy: 56, minW: 380 });
    if (!g) { g = k.graph({ w: 380, h: 190, nodes: L.nodes, edges: L.edges, r: 17 }); holder.appendChild(g.el); } else g.reshape(L);
    var ns = {}, cls = [];
    fr.a.forEach(function (_, i) { var st = fr.fin ? 'done' : i === fr.at ? 'active' : i === fr.cmp ? 'compare' : null; ns[i] = st; cls[i] = st; });
    var es = {}; if (fr.cmp != null) es[fr.cmp + '-' + fr.at] = 'compare';
    g.set({ node: ns, edge: es });
    arr.set({ items: fr.a, cls: cls, ptrs: fr.fin ? {} : (fr.cmp != null ? { child: fr.at, parent: fr.cmp } : { child: fr.at }) });
  }
  var heap = start.slice(), n = 0, frames = build(heap, next[0]);
  var btn = k.button('Insert the next value', function () {
    heap = frames[frames.length - 1].a; n++;
    if (n >= next.length) { heap = start.slice(); n = 0; }
    frames = build(heap, next[n]); player.set(frames); player.play();
  }, '', 'Adds the next value at the bottom and plays it bubbling up: it swaps with its parent while it is smaller, so the smallest value stays on top.');
  body.appendChild(k.tools(btn));
  body.appendChild(k.stage(holder));
  body.appendChild(arr.el);
  var player = k.player({ frames: frames, draw: draw, interval: 1200 });
});

/* 8. A UML class diagram that answers "what changes when we add a feature?".
      k.classDiagram draws the boxes and the UML arrow ends; set() colours them.
      On a phone the boxes drop to names only (compact), so labels stay readable. */
DSA.viz('ex-classes', function (body, k) {
  var holder = k.h('div'), note = k.h('div', { class: 'viz-note' }, k.h('div')), cd;
  function spec(ev) {
    return {
      label: 'parking lot classes',
      classes: [
        { id: 'Lot', name: 'ParkingLot', fields: ['- levels: List<Level>'], methods: ['+ park(v): Ticket'], x: 110, y: 45 },
        { id: 'Pricing', name: 'Pricing', kind: 'interface', methods: ['+ fee(t): Money'].concat(ev ? ['+ chargeFee(kWh): Money'] : []), x: 330, y: 45 },
        { id: 'Level', name: 'Level', fields: ['- spots: List<Spot>'], methods: ['+ findSpot(v): Spot'].concat(ev ? ['+ findEVSpot(): EVSpot'] : []), x: 110, y: 180 },
        { id: 'Spot', name: 'Spot', kind: 'abstract', fields: ['- id: String'], methods: ['+ fits(v): boolean'], x: 330, y: 180 },
        { id: 'Charger', name: 'Charger', methods: ['+ start(kWh)'], x: 90, y: 310 },
        { id: 'EVSpot', name: 'EVSpot', fields: ['- charger: Charger'], x: 255, y: 310 },
        { id: 'CarSpot', name: 'CarSpot', x: 392, y: 310 }
      ],
      relations: [
        { from: 'Lot', to: 'Level', type: 'composition', toMult: '1..*' },
        { from: 'Level', to: 'Spot', type: 'composition', toMult: '*' },
        { from: 'Lot', to: 'Pricing', type: 'dependency' },
        { from: 'CarSpot', to: 'Spot', type: 'inherits' },
        { from: 'EVSpot', to: 'Spot', type: 'inherits' },
        { from: 'EVSpot', to: 'Charger', type: 'composition', toMult: '1' }
      ]
    };
  }
  function show(mode) {
    var ev = mode === 'ev';
    cd = k.classDiagram(spec(ev));
    holder.textContent = ''; holder.appendChild(cd.el);
    if (!ev) {
      cd.set({ EVSpot: 'gone', Charger: 'gone' });
      note.firstChild.innerHTML = 'Today the lot knows two things about a spot: it is a <b>Spot</b>, and a <b>CarSpot</b> is one kind of it. Switch to "Add EV charging" to see which classes the new feature touches.';
    } else {
      cd.set({ Level: 'active', Pricing: 'active', EVSpot: 'done', Charger: 'done', 'EVSpot-Spot': 'done', 'EVSpot-Charger': 'done', Lot: 'dim', Spot: 'dim', CarSpot: 'dim' });
      note.firstChild.innerHTML = 'Two classes are <b>new</b> (EVSpot, Charger) and two <b>change</b> (Level learns to find an EV spot, Pricing learns to charge for energy). <b>Spot</b> and <b>CarSpot</b> stay exactly as they were, because the new kind of spot is a new subclass, not an edit.';
    }
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['ev', 'Add EV charging']], 'now', show, {
    name: 'Today / Add EV charging',
    help: 'Switches between the design as it is and the design with EV charging added. Changed classes turn purple, new ones green, untouched ones fade, so you can count how much code the feature costs.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(k.legend([['active', 'class that changes'], ['done', 'new class'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* 9. A sequence diagram you step through: k.sequencePlayer builds the diagram and the player.
      Each message's note becomes the caption. */
DSA.viz('ex-sequence', function (body, k) {
  k.sequencePlayer({
    label: 'park a car',
    actors: [{ id: 'd', name: 'Driver' }, { id: 'lot', name: 'ParkingLot' }, { id: 'lvl', name: 'Level' }],
    messages: [
      { from: 'd', to: 'lot', text: 'park(car)', note: 'The driver asks the <b>ParkingLot</b> to park a car. A solid arrow with a filled head is a call: the driver waits for the answer.' },
      { from: 'lot', to: 'lvl', text: 'findSpot(car)', note: 'The lot does not search spots itself. It asks a <b>Level</b>, which owns the spots. A new bar opens on Level: it is busy until it returns.' },
      { from: 'lvl', to: 'lvl', text: 'fits(car)', kind: 'self', note: 'Level checks each free spot against the car. A loop back into the same lifeline is a call to itself.' },
      { from: 'lvl', to: 'lot', text: 'spot B12', kind: 'return', note: 'Level answers with spot <b>B12</b>. A dashed arrow is a return value, and Level\'s bar ends here.' },
      { from: 'lot', to: 'lvl', text: 'occupy(B12)', kind: 'async', note: 'The lot tells Level to mark B12 taken and does not wait. An open arrowhead on a solid line is an asynchronous message.' },
      { from: 'lot', to: 'lot', text: 'new Ticket(B12)', kind: 'self', note: 'The lot makes a ticket that records the spot and the entry time.' },
      { from: 'lot', to: 'd', text: 'ticket T-881', kind: 'return', note: 'The driver gets the ticket back. The first call is finished, so the whole request is done.' }
    ]
  }, { interval: 1600 });
});

/* 10. A state machine with one explained row of event buttons. Illegal events are refused
       on screen, which is the point: the diagram says which events each state accepts. */
DSA.viz('ex-vending', function (body, k) {
  var PRICE = 2, credit = 0, sold = 0, vars = k.vars();
  var sm = k.stateMachine({
    label: 'vending machine',
    states: [
      { id: 'idle', name: 'Idle', x: 80, y: 90, initial: true },
      { id: 'paid', name: 'HasCoin', x: 330, y: 90 },
      { id: 'out', name: 'Dispensing', x: 170, y: 240 }
    ],
    transitions: [
      { from: 'idle', to: 'paid', event: 'coin', action: function () { credit++; }, note: 'Credit is now 1 coin.' },
      { from: 'paid', to: 'paid', event: 'coin', action: function () { credit++; }, note: 'Another coin: the state stays HasCoin, only the credit grows.' },
      { from: 'paid', to: 'idle', event: 'refund', action: function () { credit = 0; }, note: 'Every coin comes back.' },
      { from: 'paid', to: 'out', event: 'select', guard: function () { return credit >= PRICE; }, guardText: 'credit ≥ 2', action: function () { credit -= PRICE; }, note: 'The guard passed, so the price is taken from the credit.' },
      { from: 'out', to: 'idle', event: 'dispense', action: function () { sold++; credit = 0; }, note: 'The snack drops and any spare credit is returned.' }
    ]
  });
  var ctl = k.stateButtons(sm, [['coin', 'Insert coin'], ['select', 'Select'], ['dispense', 'Dispense'], ['refund', 'Refund']], {
    name: 'Insert coin / Select / Dispense / Refund',
    help: 'Each button sends one event. If the current state has an arrow for it, the machine follows that arrow; if not, the state flashes red and the caption says why. Try Select in Idle, or Select with only one coin: the guard [credit ≥ 2] stops it.'
  });
  function upd() { vars.set({ state: sm.name(sm.current()), credit: credit + ' coin' + (credit === 1 ? '' : 's'), price: PRICE + ' coins', sold: sold }); }
  sm.on(function (res) { if (res.reset) { credit = 0; sold = 0; } upd(); });
  body.appendChild(ctl.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(ctl.note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused']]));
  upd();
});
