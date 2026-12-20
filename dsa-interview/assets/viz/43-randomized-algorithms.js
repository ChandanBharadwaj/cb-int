/* Widgets for pages/43-randomized-algorithms.html
   p43-pivot     quicksort of 100 values run 200 times: pivot rule x input order, histogram of comparison counts
   p43-qselect   quickselect for the 4th smallest, played step by step on the reader's array, with random pivots
   p43-fy        Fisher-Yates shuffle played on a tape, with the code marker
   p43-bias      naive swap-with-any shuffle vs Fisher-Yates on 3 items, thousands of runs, one bar per order
   p43-rand10    rand10 from rand7: a 7 x 7 grid of two rolls, rejected cells, a tally of outputs
   p43-birthday  collision chance for n random ids of b bits
   p43-treap     treap insert: BST walk, then rotations until the random priorities form a heap
   p43-pi        Monte Carlo estimate of pi: random points, the error shrinking like 1 / sqrt(n) */

(function () {
  if (document.getElementById('p43-style')) return;
  var st = document.createElement('style');
  st.id = 'p43-style';
  st.textContent =
    '.p43-ax{stroke:var(--svg-stroke);stroke-width:1.2;fill:none}' +
    '.p43-grid{stroke:var(--border);stroke-width:1;fill:none}' +
    '.p43-lab{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p43-lab.mid{text-anchor:middle}.p43-lab.end{text-anchor:end}' +
    '.p43-bar{fill:var(--f,var(--v-frontier));transition:height .35s,y .35s}' +
    '.p43-ref{stroke:var(--v-path);stroke-width:2;stroke-dasharray:6 5;fill:none}' +
    '.p43-ref.bad{stroke:var(--v-bad)}' +
    '.p43-ref.ok{stroke:var(--v-done)}' +
    '.p43-exact{stroke:var(--text);stroke-width:3;fill:none}' +
    '.p43-curve{stroke:var(--accent);stroke-width:2.6;fill:none}' +
    '.p43-dot{fill:var(--v-active);stroke:var(--v-stage);stroke-width:2}' +
    '.p43-in{fill:var(--v-done)}.p43-outp{fill:var(--v-bad)}' +
    '.p43-pi svg{max-width:300px}' +
    '.p43-q{fill:none;stroke:var(--accent);stroke-width:2}' +
    '.p43-sq{fill:none;stroke:var(--svg-stroke);stroke-width:1.4}' +
    '.vgrid.p43-g td>div{min-width:30px}' +
    '@media (prefers-reduced-motion: reduce){.p43-bar{transition:none}}';
  document.head.appendChild(st);
})();

function p43narrow() { return (window.innerWidth || 1000) < 560; }
function p43fmt(x) {
  if (x >= 1e6) return x.toExponential(1).replace('e+', 'e');
  return Math.round(x).toLocaleString('en-US');
}

/* ---------- 1. Quicksort comparisons: pivot rule vs input ---------- */
DSA.viz('p43-pivot', function (body, k) {
  var n = 100, input = 'sorted', rule = 'first', RUNS = 200, counts = [];   // 200 sorts of 100 values; the x-axis runs up to the worst case
  var W = p43narrow() ? 340 : 440, H = 210, X0 = 14, X1 = W - 14, Y0 = 30, Y1 = 170, BINS = 20;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'histogram of comparison counts' });
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));

  function makeInput() {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    if (input === 'random') for (var j = n - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), t = a[j]; a[j] = a[r]; a[r] = t; }
    if (input === 'equal') for (var e = 0; e < n; e++) a[e] = 7;
    return a;
  }
  /* real quicksort (Lomuto partition, pivot moved to the end first); returns element-vs-pivot comparisons */
  function quicksort(a) {
    var comps = 0, stack = [[0, a.length - 1]];
    while (stack.length) {
      var seg = stack.pop(), lo = seg[0], hi = seg[1];
      if (lo >= hi) continue;
      var p;
      if (rule === 'first') p = lo;
      else if (rule === 'random') p = lo + Math.floor(Math.random() * (hi - lo + 1));
      else { var m = (lo + hi) >> 1, x = a[lo], y = a[m], z = a[hi]; p = (x <= y) === (y <= z) ? m : ((y <= x) === (x <= z) ? lo : hi); }
      var t = a[p]; a[p] = a[hi]; a[hi] = t;
      var pivot = a[hi], i = lo;
      for (var j = lo; j < hi; j++) { comps++; if (a[j] < pivot) { t = a[i]; a[i] = a[j]; a[j] = t; i++; } }
      t = a[i]; a[i] = a[hi]; a[hi] = t;
      stack.push([lo, i - 1]); stack.push([i + 1, hi]);
    }
    return comps;
  }
  function run() { counts = []; for (var r = 0; r < RUNS; r++) counts.push(quicksort(makeInput())); render(); }

  function render() {
    svg.textContent = '';
    var worst = n * (n - 1) / 2, est = 2 * (n + 1) * harmonic(n) - 4 * n;
    var mn = Math.min.apply(null, counts), mx = Math.max.apply(null, counts), avg = counts.reduce(function (s, x) { return s + x; }, 0) / counts.length;
    var lo = 0, hi = worst;
    var bw = (hi - lo) / BINS, bins = new Array(BINS).fill(0);
    counts.forEach(function (c) { bins[Math.max(0, Math.min(BINS - 1, Math.floor((c - lo) / bw)))]++; });
    var top = Math.max.apply(null, bins), cw = (X1 - X0) / BINS;
    function xOf(v) { return X0 + (v - lo) / (hi - lo) * (X1 - X0); }
    svg.appendChild(k.s('path', { class: 'p43-ax', d: 'M' + X0 + ',' + Y1 + ' H' + X1 }));
    bins.forEach(function (b, i) {
      if (!b) return;
      var hgt = Math.max(2, b / top * (Y1 - Y0 - 6));
      var st = input === 'equal' || (rule === 'first' && input === 'sorted') ? 's-bad' : 's-frontier';
      svg.appendChild(k.s('rect', { class: 'p43-bar ' + st, x: X0 + i * cw + 1, y: Y1 - hgt, width: Math.max(1, cw - 2), height: hgt }, k.s('title', { text: b + ' runs' })));
    });
    var ex = xOf(est);
    svg.appendChild(k.s('path', { class: 'p43-ref', d: 'M' + ex + ',' + (Y0 - 6) + ' V' + Y1 }));
    svg.appendChild(k.s('text', { class: 'p43-lab' + (ex > W / 2 ? ' end' : ''), x: ex + (ex > W / 2 ? -6 : 6), y: Y0 - 12, text: '2n ln n ≈ ' + p43fmt(est) }));
    svg.appendChild(k.s('path', { class: 'p43-ref bad', d: 'M' + X1 + ',' + (Y0 + 18) + ' V' + Y1 }));
    svg.appendChild(k.s('text', { class: 'p43-lab end', x: X1 - cw - 6, y: Y0 + 30, text: 'worst: ' + p43fmt(worst) }));
    svg.appendChild(k.s('text', { class: 'p43-lab', x: X0, y: Y1 + 20, text: p43fmt(lo) }));
    svg.appendChild(k.s('text', { class: 'p43-lab end', x: X1, y: Y1 + 20, text: p43fmt(hi) }));
    svg.appendChild(k.s('text', { class: 'p43-lab mid', x: (X0 + X1) / 2, y: Y1 + 36, text: 'comparisons per sort' }));
    vars.set({ runs: RUNS, average: p43fmt(avg), fewest: p43fmt(mn), most: p43fmt(mx), 'n(n−1)/2': p43fmt(worst) });
    var msg;
    if (input === 'equal') msg = 'Every value is the same, so no item is ever smaller than the pivot. Each partition peels off one item, and every run costs the full <b>' + p43fmt(worst) + '</b>, whatever the pivot rule. A random pivot does not help here; a three-way partition does (see the pitfalls).';
    else if (rule === 'first' && input === 'sorted') msg = 'On sorted input the first item is always the smallest, so each partition removes only the pivot. All ' + RUNS + ' runs cost exactly <b>' + p43fmt(worst) + '</b> comparisons: the worst case, every time.';
    else if (rule === 'median3' && input === 'sorted') msg = 'Median of three (first, middle, last) picks the true middle of sorted input, so it does well here. It is still a fixed rule: an input built against it brings back the slow case.';
    else msg = 'The runs average <b>' + p43fmt(avg) + '</b> comparisons, close to the expected 2n ln n ≈ ' + p43fmt(est) + ', and none comes near the worst case of ' + p43fmt(worst) + '. ' + (rule === 'random' ? 'The spread comes from the coin flips, not from the input.' : 'Random input plays the role of random pivots here; sorted input would not.');
    note.firstChild.innerHTML = msg;
  }
  function harmonic(m) { var s = 0; for (var i = 1; i <= m; i++) s += 1 / i; return s; }

  body.appendChild(k.tools(
    k.h('div', k.label('input order'), k.seg([['sorted', 'sorted'], ['random', 'shuffled'], ['equal', 'all equal']], input, function (v) { input = v; run(); }, { name: 'Input order',
      help: 'The array each of the 200 sorts gets. <b>Sorted</b> is the input that breaks the first-item rule. <b>Shuffled</b> is a fresh random order every run. <b>All equal</b> is slow for every pivot rule, because no value is ever smaller than the pivot.' })),
    k.h('div', k.label('pivot rule'), k.seg([['first', 'first item'], ['random', 'random'], ['median3', 'median of 3']], rule, function (v) { rule = v; run(); }, { name: 'Pivot rule',
      help: 'How each partition picks its pivot. With sorted input, <b>first item</b> puts every run at the worst-case line on the right; <b>random</b> moves them all to about 2n ln n, far to the left, because a bad pivot now needs bad luck, not a bad input.' }))));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['frontier', 'runs in this bin'], ['bad', 'every run hit the worst case'], ['path', 'expected value with random pivots']]));
  run();
});

/* ---------- 2. Quickselect with random pivots ---------- */
DSA.viz('p43-qselect', function (body, k) {
  var nums = [42, 17, 93, 8, 61, 25, 77, 34, 50, 12], K = 4, seed = 3;   // find the 4th smallest (the largest, for 3 values)
  var bars = k.bars({ ptrRows: 2 });
  var vars = k.vars();
  function build() {
    var rnd = k.rng(seed), a = nums.map(function (v, i) { return { id: 'q' + i, v: v }; }), f = [];
    var lo = 0, hi = a.length - 1, t = K - 1, comps = 0, rounds = 0;
    var sorted = nums.slice().sort(function (x, y) { return x - y; });
    function snap(o) { o.a = a.slice(); o.lo = lo; o.hi = hi; o.comps = comps; o.rounds = rounds; f.push(o); }
    snap({ note: 'Find the <b>' + K + (K === 1 ? 'st' : K === 2 ? 'nd' : K === 3 ? 'rd' : 'th') + ' smallest</b> value: the one that would sit at index ' + t + ' if the array were sorted. Nothing gets sorted.' });
    while (true) {
      if (lo === hi) { snap({ fin: lo, note: 'Only index ' + lo + ' is left, so it holds the answer: <b>' + a[lo].v + '</b>. That took ' + comps + ' comparisons; sorting would cost about n log₂ n.' }); break; }
      rounds++;
      var p = lo + Math.floor(rnd() * (hi - lo + 1));
      snap({ piv: p, note: 'Round ' + rounds + ': pick a pivot at random from indexes ' + lo + '..' + hi + '. The coin picks index ' + p + ', value <b>' + a[p].v + '</b>.' });
      var tmp = a[p]; a[p] = a[hi]; a[hi] = tmp;
      var pivot = a[hi].v, i = lo;
      snap({ piv: hi, i: i, note: 'Move the pivot to the end of the range, out of the way. Now walk j across the range; anything smaller than ' + pivot + ' goes to the left zone.' });
      for (var j = lo; j < hi; j++) {
        comps++;
        if (a[j].v < pivot) {
          var sm = a[j].v;
          tmp = a[i]; a[i] = a[j]; a[j] = tmp; i++;
          snap({ piv: hi, i: i, j: j, cmp: i - 1, note: sm + ' &lt; ' + pivot + ', so it joins the left zone, which now ends before index ' + i + '.' });
        } else snap({ piv: hi, i: i, j: j, cmp: j, note: a[j].v + ' is not smaller than ' + pivot + '. It stays on the right.' });
      }
      tmp = a[i]; a[i] = a[hi]; a[hi] = tmp;
      snap({ placed: i, note: 'Put the pivot between the zones. <b>' + pivot + '</b> is now at index ' + i + ', exactly where sorting would put it (sorted order has ' + sorted[i] + ' there).' });
      if (i === t) { snap({ fin: i, note: 'The pivot landed on index ' + t + ', the index you want. Answer: <b>' + pivot + '</b>, after ' + comps + ' comparisons in ' + rounds + ' rounds.' }); break; }
      if (t < i) { hi = i - 1; snap({ note: 'You want index ' + t + ', which is left of ' + i + '. Throw away the pivot and everything right of it; keep ' + lo + '..' + hi + '.' }); }
      else { lo = i + 1; snap({ note: 'You want index ' + t + ', which is right of ' + i + '. Throw away the pivot and everything left of it; keep ' + lo + '..' + hi + '.' }); }
    }
    return f;
  }
  function draw(fr) {
    var cls = fr.a.map(function (_, p) {
      if (fr.fin != null) return p === fr.fin ? 'done' : 'dim';
      if (p < fr.lo || p > fr.hi) return 'dim';
      if (p === fr.placed) return 'path';
      if (p === fr.piv) return 'active';
      if (p === fr.cmp) return 'compare lift';
      if (fr.i != null && p < fr.i) return 'frontier';
      return null;
    });
    var ptrs = {};
    if (fr.i != null) ptrs.i = fr.i;
    if (fr.j != null) ptrs.j = { at: fr.j, color: 'var(--v-compare)' };
    bars.set({ items: fr.a, cls: cls, ptrs: ptrs, win: fr.fin != null ? null : [fr.lo, fr.hi] });
    vars.set({ k: K, 'range kept': fr.lo + '..' + fr.hi, comparisons: fr.comps, rounds: fr.rounds });
  }
  var inNums = k.input({ label: 'values (3-10 numbers, 1-99)', name: 'Values', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 1, max: 99, minLen: 3, maxLen: 10 }); inNums.bad(!a);
    if (a) { nums = a; K = Math.min(4, a.length); player.set(build()); }
  }, help: 'The array to search; the widget always looks for the 4th smallest. Each round throws away the side of the pivot that cannot hold it, so the range shrinks quickly and the array is never fully sorted.' });
  body.appendChild(k.tools(inNums, k.button('New random pivots', function () { seed++; player.set(build()); }, null,
    'Runs the search again with different coin flips. The pivots, the rounds and the comparison count change, but the answer never does: the randomness only affects how long it takes.')));
  body.appendChild(k.stage(bars.el, vars.el));
  body.appendChild(k.legend([['active', 'pivot'], ['compare', 'being compared'], ['frontier', 'smaller than the pivot'], ['path', 'pivot in its final place'], ['dim', 'thrown away']]));
  var player = k.player({ frames: build(), draw: draw, interval: 900 });
});

/* ---------- 3. Fisher-Yates, step by step ---------- */
DSA.viz('p43-fy', function (body, k) {
  var vals = [1, 2, 3, 4, 5, 6, 7, 8], seed = 11;
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();
  var code = k.code([
    'for (int i = n - 1; i > 0; i--) {',
    '    int j = rnd.nextInt(i + 1); // 0..i',
    '    int t = a[i]; a[i] = a[j]; a[j] = t;',
    '}'
  ].join('\n'));
  function build() {
    var rnd = k.rng(seed), a = vals.map(function (v, i) { return { id: 'f' + i, v: v }; }), f = [], n = a.length, ways = 1;
    f.push({ a: a.slice(), i: n, line: 1, ways: ways, note: 'Start from the end. Every cell from i onwards will be final once it is filled, so the shuffled part grows from the right.' });
    for (var i = n - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      ways *= (i + 1);
      f.push({ a: a.slice(), i: i, j: j, line: 2, ways: ways, note: 'Cell ' + i + ' gets an item drawn from the ' + (i + 1) + ' cells 0..' + i + ' that are not final yet. The draw is <b>j = ' + j + '</b>' + (j === i ? ': the item stays where it is, which must be allowed.' : '.') });
      var t = a[i]; a[i] = a[j]; a[j] = t;
      f.push({ a: a.slice(), i: i, j: j, line: 3, ways: ways, swapped: true, note: 'Swap. Cell ' + i + ' now holds <b>' + a[i].v + '</b> for good. Choices so far: ' + chain(n, i) + ' = ' + ways + ' equally likely outcomes.' });
    }
    f.push({ a: a.slice(), i: 0, line: 4, ways: ways, fin: true, note: 'Cell 0 gets whatever is left: 1 choice. In total ' + chain(n, 1) + ' = ' + ways + ' = ' + n + '! equally likely outcomes, one per order. That is why every order has the same chance.' });
    return f;
  }
  function chain(n, i) { var s = []; for (var x = n; x > i; x--) s.push(x); if (i === 1) s.push(1); return s.join(' × '); }
  function draw(fr) {
    var n = fr.a.length;
    tape.set({
      items: fr.a,
      cls: fr.a.map(function (_, p) {
        if (fr.fin || p > fr.i || (fr.swapped && p === fr.i)) return 'done';
        if (p === fr.j && !fr.swapped) return 'compare lift';
        if (p === fr.i) return 'active';
        return null;
      }),
      ptrs: fr.fin ? {} : { i: fr.i < n ? fr.i : null, j: fr.j != null ? { at: fr.j, color: 'var(--v-compare)' } : null }
    });
    vars.set({ i: fr.i < n ? fr.i : '–', j: fr.j == null ? '–' : fr.j, 'outcomes so far': fr.ways });
    code.line(fr.line);
  }
  var inV = k.input({ label: 'items (3-10 numbers)', name: 'Items', value: vals.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: -99, max: 99, minLen: 3, maxLen: 10 }); inV.bad(!a); if (a) { vals = a; player.set(build()); }
  }, help: 'The items to shuffle. With n items the count of outcomes ends at n × (n − 1) × … × 1 = n!, one for every possible order, which is why each order is equally likely.' });
  body.appendChild(k.tools(inV, k.button('New random draws', function () { seed += 7; player.set(build()); }, null,
    'Shuffles the same items again with new random draws. The final order changes; the number of choices at each step, i + 1, does not.')));
  body.appendChild(k.split(k.stage(tape.el, vars.el), code.el));
  body.appendChild(k.legend([['active', 'cell being filled'], ['compare', 'item drawn'], ['done', 'final']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1000 });
});

/* ---------- 4. Shuffle bias: naive vs Fisher-Yates ---------- */
DSA.viz('p43-bias', function (body, k) {
  var n = 3, algo = 'naive', counts = {}, total = 0, BATCH = 6000;   // 3 items: 6 orders
  var W = p43narrow() ? 340 : 440, H = 200, X0 = 10, X1 = W - 10, Y0 = 26, Y1 = 160;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'how often each order came out' });
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var L = 'ABCD';
  function perms(m) {
    var out = [];
    (function go(pre, rest) { if (!rest.length) { out.push(pre); return; } for (var i = 0; i < rest.length; i++) go(pre + rest[i], rest.slice(0, i) + rest.slice(i + 1)); })('', L.slice(0, m));
    return out;
  }
  /* exact counts for the naive shuffle: try all n^n sequences of draws */
  function exactNaive(m) {
    var c = {}, tot = Math.pow(m, m);
    for (var code = 0; code < tot; code++) {
      var a = L.slice(0, m).split(''), x = code;
      for (var i = 0; i < m; i++) { var j = x % m; x = Math.floor(x / m); var t = a[i]; a[i] = a[j]; a[j] = t; }
      var key = a.join(''); c[key] = (c[key] || 0) + 1;
    }
    return { c: c, tot: tot };
  }
  function shuffleOnce() {
    var a = L.slice(0, n).split(''), i, j, t;
    if (algo === 'naive') for (i = 0; i < n; i++) { j = Math.floor(Math.random() * n); t = a[i]; a[i] = a[j]; a[j] = t; }
    else for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.join('');
  }
  function more() { for (var r = 0; r < BATCH; r++) { var key = shuffleOnce(); counts[key] = (counts[key] || 0) + 1; } total += BATCH; render(); }
  function reset() { counts = {}; total = 0; more(); }
  function render() {
    svg.textContent = '';
    var P = perms(n), fair = total / P.length, ex = exactNaive(n);
    var mx = Math.max(fair * 1.6, Math.max.apply(null, P.map(function (p) { return counts[p] || 0; })));
    var cw = (X1 - X0) / P.length;
    function yOf(v) { return Y1 - v / mx * (Y1 - Y0); }
    svg.appendChild(k.s('path', { class: 'p43-ax', d: 'M' + X0 + ',' + Y1 + ' H' + X1 }));
    P.forEach(function (p, i) {
      var c = counts[p] || 0, x = X0 + i * cw;
      var hi = c > fair * 1.08, lo = c < fair * 0.92;
      svg.appendChild(k.s('rect', { class: 'p43-bar ' + (hi ? 's-bad' : lo ? 's-compare' : 's-frontier'), x: x + 2, y: yOf(c), width: Math.max(2, cw - 4), height: Y1 - yOf(c) }, k.s('title', { text: p + ': ' + c })));
      if (algo === 'naive') {
        var e = total * ex.c[p] / ex.tot;
        svg.appendChild(k.s('path', { class: 'p43-exact', d: 'M' + (x + 1) + ',' + yOf(e) + ' H' + (x + cw - 1) }));
      }
      svg.appendChild(k.s('text', { class: 'p43-lab mid', x: x + cw / 2, y: Y1 + 18, text: p }));
    });
    var fy = yOf(fair);
    svg.appendChild(k.s('path', { class: 'p43-ref ok', d: 'M' + X0 + ',' + fy + ' H' + X1 }));
    svg.appendChild(k.s('text', { class: 'p43-lab end', x: X1, y: Y0 - 10, text: 'dashed: fair share ' + p43fmt(fair) }));
    var vals = P.map(function (p) { return counts[p] || 0; }), cmin = Math.min.apply(null, vals), cmax = Math.max.apply(null, vals);
    vars.set({ shuffles: p43fmt(total), 'orders': P.length, 'rarest': cmin, 'commonest': cmax, 'commonest ÷ rarest': (cmax / Math.max(1, cmin)).toFixed(2) });
    var emin = Infinity, emax = 0; Object.keys(ex.c).forEach(function (q) { emin = Math.min(emin, ex.c[q]); emax = Math.max(emax, ex.c[q]); });
    note.firstChild.innerHTML = algo === 'naive'
      ? 'The naive shuffle makes ' + n + ' draws of ' + n + ' choices: ' + ex.tot + ' equally likely draw sequences. ' + ex.tot + ' does not divide evenly into ' + P.length + ' orders, so some orders get ' + emax + ' sequences and some only ' + emin + '. The solid ticks show those exact shares; the bars follow them, not the fair line.'
      : 'Fisher-Yates makes draws of 3, 2 and 1 choices: exactly ' + P.length + ' sequences, one per order. The bars only wobble around the fair line by chance, and the wobble shrinks as you add shuffles.';
  }
  body.appendChild(k.tools(
    k.h('div', k.label('algorithm'), k.seg([['naive', 'swap with any (biased)'], ['fy', 'Fisher-Yates']], algo, function (v) { algo = v; reset(); }, { name: 'Algorithm',
      help: '<b>Swap with any</b> swaps each position with any of the 3 positions: 27 equally likely draw sequences for 6 orders, which cannot divide evenly, so 3 orders come out more often. <b>Fisher-Yates</b> draws from 3, then 2, then 1 position: 6 sequences, one per order, so every bar stays near the dashed fair line.' })),
    k.button('Shuffle 6,000 more times', more, 'primary', 'Adds 6,000 more shuffles to the bars. The more you add, the closer each bar gets to its exact share: the solid ticks for the naive shuffle, the dashed fair line for Fisher-Yates. Bias does not average out; chance does.')));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['bad', 'more than 8% above fair'], ['compare', 'more than 8% below fair'], ['frontier', 'within 8%']]));
  reset();
});

/* ---------- 5. rand10 from rand7 by rejection ---------- */
DSA.viz('p43-rand10', function (body, k) {
  var grid = k.grid({ rows: 7, cols: 7, rowHead: [1, 2, 3, 4, 5, 6, 7], colHead: [1, 2, 3, 4, 5, 6, 7], corner: '1st\\2nd', cls: 'p43-g' });
  var tally = k.bars({ n: 10, ptrs: false, indexFrom: 1, name: 'how often each output 1..10 came out' });
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var outs = new Array(10).fill(0), calls = 0, produced = 0, rejected = 0, last = null;
  function cellVal(r, c) { var idx = r * 7 + c + 1; return idx <= 40 ? ((idx - 1) % 10) + 1 : '✕'; }
  function r7() { calls++; return 1 + Math.floor(Math.random() * 7); }
  function rand10() {
    var tries = [];
    while (true) {
      var a = r7(), b = r7(), idx = (a - 1) * 7 + b;
      tries.push([a, b, idx]);
      if (idx <= 40) { produced++; var v = (idx - 1) % 10 + 1; outs[v - 1]++; return { v: v, tries: tries }; }
      rejected++;
    }
  }
  function render() {
    grid.set({
      v: function (r, c) { return cellVal(r, c); },
      cls: function (r, c) {
        var idx = r * 7 + c + 1;
        if (last && last.tries.some(function (t) { return t[2] === idx; })) return idx <= 40 ? 'done' : 'bad';
        return idx > 40 ? 'dim' : null;
      }
    });
    var mx = Math.max.apply(null, outs.concat([1]));
    tally.set({ items: outs.map(function (c, i) { return { id: 't' + i, v: Math.max(c, mx * 0.02), label: c }; }) });
    vars.set({ 'rand10 results': produced, 'rand7 calls': calls, 'calls per result': produced ? (calls / produced).toFixed(2) : '–', 'pairs thrown away': rejected });
  }
  function once() {
    last = rand10(); render();
    var t = last.tries, s = t.map(function (x) { return '(' + x[0] + ', ' + x[1] + ') → cell ' + x[2] + (x[2] > 40 ? ', rejected' : ''); }).join('; ');
    note.firstChild.innerHTML = 'Rolls: ' + s + '. Cell ' + t[t.length - 1][2] + ' is one of the first 40, so the answer is <b>' + last.v + '</b>.' + (t.length > 1 ? ' The rejected pair was thrown away and both dice rolled again.' : '');
  }
  function many() {
    for (var i = 0; i < 1000; i++) rand10();
    last = null; render();
    note.firstChild.innerHTML = 'After ' + produced + ' results, each value 1..10 sits near ' + Math.round(produced / 10) + '. Each pair lands in the first 40 cells with chance 40/49, so a result needs 49/40 pairs, or 2 × 49/40 = <b>2.45</b> calls to rand7 on average.';
  }
  body.appendChild(k.tools(k.button('Roll once', once, 'primary', 'Makes one rand10 result. Two rand7 rolls pick a cell; the cell turns green if it is one of the first 40 and red if it is 41 to 49, which means both dice are rolled again.'),
    k.button('Roll 1,000 results', many, null, 'Makes 1,000 more results. The tally bars even out, and "calls per result" settles near 2.45, because 9 of the 49 cells force a reroll.'),
    k.button('Reset', function () { outs.fill(0); calls = produced = rejected = 0; last = null; render(); note.firstChild.innerHTML = 'Cleared.'; })));
  body.appendChild(k.row(k.stage(grid.el), k.h('div', tally.el, vars.el)));
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'accepted pair'], ['bad', 'rejected pair: roll again'], ['dim', 'cells 41 to 49, always rejected']]));
  for (var w = 0; w < 300; w++) rand10();
  last = rand10();
  render();
  note.firstChild.innerHTML = 'Two rolls of rand7 pick one of 49 equally likely cells. Cells 1 to 40 map to 1..10, four cells each. Cells 41 to 49 would spoil the balance, so they mean "roll again". The tally already holds ' + produced + ' results; the green cell is the latest pair.';
});

/* ---------- 6. Birthday collisions ---------- */
DSA.viz('p43-birthday', function (body, k) {
  var bits = 64, lgN = 9;
  var W = p43narrow() ? 340 : 440, H = 220, X0 = 38, X1 = W - 14, Y0 = 20, Y1 = 170, A = 0, B = 20;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'chance of at least one collision' });
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '.': '·', '-': '⁻' };
  function pow10(e) { return '10' + String(e).split('').map(function (c) { return SUP[c] || c; }).join(''); }
  function sci(x) { var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e); return (m < 1.05 ? '' : m.toFixed(1) + ' × ') + pow10(e); }
  function prob(n, b) { var x = n * (n - 1) / 2 / Math.pow(2, b); return -Math.expm1(-x); }
  function xOf(l) { return X0 + (l - A) / (B - A) * (X1 - X0); }
  function yOf(p) { return Y1 - p * (Y1 - Y0); }
  function pct(p) { return p >= 0.995 ? 'about 100%' : p >= 0.01 ? (p * 100).toFixed(1) + '%' : p > 0 ? sci(p) : '0'; }
  function render() {
    svg.textContent = '';
    var c = Math.log10(1.1774 * Math.pow(2, bits / 2));
    A = Math.max(0, Math.floor(Math.min(c - 4, lgN - 0.5))); B = Math.ceil(Math.max(c + 1.5, lgN + 0.5));
    [0, 0.5, 1].forEach(function (p) {
      svg.appendChild(k.s('path', { class: 'p43-grid', d: 'M' + X0 + ',' + yOf(p) + ' H' + X1 }));
      svg.appendChild(k.s('text', { class: 'p43-lab end', x: X0 - 6, y: yOf(p) + 4, text: (p * 100) + '%' }));
    });
    var step = Math.max(1, Math.ceil((B - A) / 5));
    for (var t = A; t <= B; t += step) svg.appendChild(k.s('text', { class: 'p43-lab mid', x: xOf(t), y: Y1 + 22, text: pow10(t) }));
    svg.appendChild(k.s('text', { class: 'p43-lab mid', x: (X0 + X1) / 2, y: Y1 + 42, text: 'number of random ids (log scale)' }));
    var d = '';
    for (var l = A; l <= B + 1e-9; l += (B - A) / 200) d += (d ? ' L' : 'M') + xOf(l).toFixed(1) + ',' + yOf(prob(Math.pow(10, l), bits)).toFixed(1);
    svg.appendChild(k.s('path', { class: 'p43-curve', d: d }));
    svg.appendChild(k.s('path', { class: 'p43-ref', d: 'M' + xOf(c) + ',' + Y0 + ' V' + Y1 }));
    var n = Math.pow(10, lgN), p = prob(n, bits);
    svg.appendChild(k.s('circle', { class: 'p43-dot', cx: xOf(lgN), cy: yOf(p), r: 7 }));
    vars.set({ 'id size': bits + ' bits', ids: sci(n), 'chance of a repeat': pct(p), '50% at about': sci(1.1774 * Math.pow(2, bits / 2)) });
    var msg = 'With ' + bits + '-bit ids there are 2^' + bits + ' possible values. The chance of at least one repeat among n ids is about 1 − e^(−n²/2^' + (bits + 1) + '). It reaches 50% near 1.18 × 2^' + (bits / 2) + ' ≈ ' + sci(1.1774 * Math.pow(2, bits / 2)) + ' ids (dashed line): the square root of the space, not its size. The curve has the same shape for every id size; only the axis moves.';
    note.firstChild.innerHTML = msg;
  }
  body.appendChild(k.tools(
    k.slider({ label: 'id size, bits =', name: 'Id size', min: 16, max: 128, step: 4, value: bits, width: 150, on: function (v) { bits = v; render(); },
      help: 'How many random bits each id has. Each step adds 4 bits, 16 times as many possible ids, yet the 50% point (dashed line) moves right by only a factor of 4, because a repeat becomes likely near the square root of the number of possible ids.' }),
    k.slider({ label: 'ids = 10^', name: 'Number of ids', min: 1, max: 20, step: 0.5, value: lgN, width: 150, on: function (v) { lgN = v; render(); },
      help: 'How many ids you create (log scale): 10^9 is a billion. The dot slides along the curve: the chance of a repeat stays near 0, then climbs from almost nothing to almost certain in less than two powers of ten.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'your number of ids'], ['path', '50% point, about 1.18 √(2^bits)']]));
  render();
});

/* ---------- 7. Treap insert with rotations ---------- */
DSA.viz('p43-treap', function (body, k) {
  var W = p43narrow() ? 340 : 440, MAXN = p43narrow() ? 9 : 12, SORTN = p43narrow() ? 8 : 10, holder = k.h('div'), g = null, nid = 0, root = null, rnd = k.rng(5), frames;
  var vars = k.vars();
  function mk(key) { return { id: 'n' + (nid++), key: key, pri: 1 + Math.floor(rnd() * 99), l: null, r: null }; }
  function spec(t) { return t ? { id: t.id, v: t.key, l: spec(t.l), r: spec(t.r), pri: t.pri } : null; }
  function size(t) { return t ? 1 + size(t.l) + size(t.r) : 0; }
  function depth(t) { return t ? 1 + Math.max(depth(t.l), depth(t.r)) : 0; }
  function pris(t, o) { if (t) { o[t.id] = t.pri; pris(t.l, o); pris(t.r, o); } return o; }
  function snap(f, note, extra) { var o = { tree: spec(root), pri: pris(root, {}), n: size(root), d: depth(root), note: note }; if (extra) Object.keys(extra).forEach(function (x) { o[x] = extra[x]; }); f.push(o); }

  function insert(key) {
    var f = [];
    if (!root) { root = mk(key); snap(f, 'The treap was empty, so <b>' + key + '</b> becomes the root. Its random priority is ' + root.pri + '.', { hot: root.id }); return f; }
    var path = [], cur = root;
    while (cur) {
      if (key === cur.key) { snap(f, key + ' is already in the treap. This version stores each key once, so nothing changes.', { hot: cur.id }); return f; }
      path.push(cur);
      snap(f, 'Search as in any binary search tree: ' + key + (key < cur.key ? ' &lt; ' : ' &gt; ') + cur.key + ', so go ' + (key < cur.key ? 'left' : 'right') + '.', { look: cur.id });
      cur = key < cur.key ? cur.l : cur.r;
    }
    var x = mk(key), par = path[path.length - 1];
    if (key < par.key) par.l = x; else par.r = x;
    snap(f, 'Attach <b>' + key + '</b> as a new leaf and give it a random priority: <b>' + x.pri + '</b>. The key order is right. The heap rule (a parent\'s priority is higher than its children\'s) may now be broken.', { hot: x.id, bad: x.pri > par.pri ? par.id : null });
    while (path.length) {
      var p = path.pop();
      if (x.pri <= p.pri) { snap(f, 'Parent ' + p.key + ' has priority ' + p.pri + ', higher than ' + x.pri + '. The heap rule holds again, so stop.', { hot: x.id, ok: p.id }); break; }
      var gp = path.length ? path[path.length - 1] : null, dir;
      if (p.l === x) { p.l = x.r; x.r = p; dir = 'right'; } else { p.r = x.l; x.l = p; dir = 'left'; }
      if (!gp) root = x; else if (gp.l === p) gp.l = x; else gp.r = x;
      snap(f, 'Priority ' + x.pri + ' beats its parent ' + p.key + ' (' + p.pri + '), so <b>rotate ' + dir + '</b>: ' + key + ' moves up and ' + p.key + ' becomes its ' + (dir === 'right' ? 'right' : 'left') + ' child. A rotation keeps the left-to-right key order.', { hot: x.id, moved: p.id });
    }
    snap(f, 'Done. Keys read in order left to right, and priorities only go down from parent to child. The shape is the one you would get by inserting the keys in order of priority, highest first: a random order, so the expected depth is O(log n).', { fin: true });
    return f;
  }
  function draw(fr, i, all, say) {
    var L = fr.tree ? k.treeLayout(fr.tree, { dx: 34, dy: 66, pad: 34 }) : { nodes: [], edges: [], w: 0, h: 0 };
    var shift = (W - L.w) / 2;
    L.nodes.forEach(function (nd) { nd.x = Math.round(nd.x + shift); });
    var Hh = Math.max(150, L.h + 12);
    if (!g) { g = k.graph({ w: W, h: Hh, nodes: L.nodes, edges: L.edges, r: 16 }); holder.appendChild(g.el); }
    else g.reshape(L);
    g.el.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh);
    var ns = {}, bd = {};
    L.nodes.forEach(function (nd) {
      ns[nd.id] = fr.fin ? 'done' : nd.id === fr.hot ? 'active' : nd.id === fr.look ? 'compare' : nd.id === fr.bad ? 'bad' : nd.id === fr.ok ? 'done' : nd.id === fr.moved ? 'frontier' : null;
      bd[nd.id] = fr.pri[nd.id];
    });
    g.set({ node: ns, badge: bd });
    vars.set({ keys: fr.n, depth: fr.d, 'log₂(keys + 1)': fr.n ? Math.log2(fr.n + 1).toFixed(1) : 0 });
  }
  function addKeys(keys) {
    var f = [];
    keys.forEach(function (x) { f = f.concat(insert(x)); });
    return f;
  }
  var field = k.input({ label: 'key (1-99)', name: 'Key', value: '42', width: 90, grow: false,
    help: 'The key that Insert adds. After each insert a new random key is filled in, so you can keep pressing Insert.' });
  function doInsert() {
    var a = k.ints(field.input.value, { min: 1, max: 99, minLen: 1, maxLen: 1 }); field.bad(!a);
    if (!a) return;
    field.input.value = String(1 + Math.floor(Math.random() * 99));
    var full = size(root) >= MAXN;
    if (full) root = null;
    frames = insert(a[0]);
    if (full) frames[0].note = 'The drawing is full, so the treap starts again from empty. ' + frames[0].note;
    player.set(frames); player.play();
  }
  body.appendChild(k.tools(field, k.button('Insert', doInsert, 'primary', 'Adds the key as a new leaf with a random priority, then rotates it up while its priority beats its parent\'s. Watch the badges: after the rotations, priorities only go down from parent to child.'),
    k.button('Insert 1..' + SORTN + ' in sorted order', function () { var ks = []; for (var q = 1; q <= SORTN; q++) ks.push(q); root = null; frames = addKeys(ks); player.set(frames); player.go(frames.length - 1); }, null,
      'Starts over and inserts the keys in increasing order, the input that turns a plain search tree into a chain of depth ' + SORTN + '. The random priorities keep the treap much shallower (compare the depth chip with log₂(keys + 1)), because the expected depth is O(log n) whatever the insert order.')));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'search path'], ['active', 'new key'], ['bad', 'heap rule broken'], ['frontier', 'rotated down'], ['done', 'rule holds']]));
  addKeys([50, 30, 70, 20, 60]);
  frames = insert(65);
  var player = k.player({ frames: frames, draw: draw, interval: 1300 });
});

/* ---------- 8. Monte Carlo estimate of pi ---------- */
DSA.viz('p43-pi', function (body, k) {
  var S = 240, total = 0, inside = 0, running = false, SPEED = 20, drawn = 0, MAXDRAW = 2500;   // 20 points per frame while running
  var svg = k.s('svg', { viewBox: '0 0 ' + (S + 20) + ' ' + (S + 20), role: 'img', 'aria-label': 'random points in a square' });
  var dots = k.s('g');
  svg.appendChild(k.s('rect', { class: 'p43-sq', x: 10, y: 10, width: S, height: S }));
  svg.appendChild(dots);
  svg.appendChild(k.s('path', { class: 'p43-q', d: 'M10,10 A' + S + ',' + S + ' 0 0 1 ' + (10 + S) + ',' + (10 + S) }));
  var vars = k.vars({ flash: false });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  function add(m) {
    for (var i = 0; i < m; i++) {
      var x = Math.random(), y = Math.random(), hit = x * x + y * y <= 1;
      total++; if (hit) inside++;
      if (drawn < MAXDRAW) { drawn++; dots.appendChild(k.s('circle', { class: hit ? 'p43-in' : 'p43-outp', cx: 10 + x * S, cy: 10 + S - y * S, r: 1.8 })); }
    }
  }
  function paint() {
    var est = 4 * inside / Math.max(1, total);
    vars.set({ points: total.toLocaleString('en-US'), inside: inside.toLocaleString('en-US'), 'π ≈ 4 × inside / points': est.toFixed(4), error: Math.abs(est - Math.PI).toFixed(4), 'typical error 1.64/√n': (1.64 / Math.sqrt(Math.max(1, total))).toFixed(4) });
  }
  var bRun = k.button('Start', function () { running = !running; bRun.textContent = running ? 'Pause' : 'Start'; }, 'primary',
    'Drops random points continuously (press again to pause). The estimate wanders at first and then settles, and the error shrinks roughly like the "typical error" chip, 1.64/√n.');
  body.appendChild(k.tools(bRun,
    k.button('Add 10,000 at once', function () { add(10000); paint(); }, null, 'Adds 10,000 points in one go. Each press makes the typical error smaller, but by less every time: 100 times as many points buy only one more correct digit.'),
    k.button('Reset', function () { total = inside = drawn = 0; dots.textContent = ''; paint(); })));
  body.appendChild(k.h('div', { class: 'p43-pi' }, k.stage(svg)));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'inside the quarter circle'], ['bad', 'outside']]));
  note.firstChild.innerHTML = 'A point dropped at random in the unit square lands inside the quarter circle with chance π/4 (its area). Count the hits, multiply by 4. To get one more correct digit you need about 100 times as many points, because the error shrinks like 1/√n.';
  add(300); paint();
  k.loop(function () { if (!running) return; add(SPEED); paint(); });
});
