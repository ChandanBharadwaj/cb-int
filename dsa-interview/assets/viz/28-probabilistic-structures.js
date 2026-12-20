/* Widgets for pages/28-probabilistic-structures.html
   p28-bloom       hands-on Bloom filter with a measured false-positive rate
   p28-bloom-size  sizing calculator: items, bits per item, k -> memory and error curve
   p28-cms         Count-Min Sketch grid with true count vs estimate
   p28-hll         HyperLogLog: hash bits, registers, estimate vs truth for several sizes
   p28-minhash     MinHash signatures of two editable sets
   p28-reservoir   reservoir sampling played step by step, plus a fairness tally        */
(function () {
  'use strict';

  /* FNV-1a, then the murmur3 finishing mix. Good enough spread for tiny tables. */
  function h32(str, seed) {
    var x = (2166136261 ^ (seed || 0)) >>> 0;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
    return x >>> 0;
  }
  function pct(p) {
    var v = p * 100;
    if (v === 0) return '0%';
    if (v >= 10) return v.toFixed(0) + '%';
    if (v >= 1) return v.toFixed(1) + '%';
    if (v >= 0.01) return v.toFixed(2) + '%';
    return v.toPrecision(1).replace(/e-(\d+)/, ' × 10⁻$1').replace(/\.0+$/, '') + '%';
  }
  function bytes(b) {
    var u = ['bytes', 'KB', 'MB', 'GB', 'TB'], i = 0;
    while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
    return (b >= 100 || i === 0 ? Math.round(b) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + ' ' + u[i];
  }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function cleanWord(v) { return String(v).trim().toLowerCase().replace(/[^a-z0-9_.@-]/g, '').slice(0, 14); }

  /* ------------------------------------------------------------------
     1. Bloom filter you can fill up, with the error measured, not just predicted
     ------------------------------------------------------------------ */
  DSA.viz('p28-bloom', function (body, k) {
    var M = 24, K = 3, words = [], bits = [], probe = null;
    var POOL = ['kafka', 'redis', 'spark', 'flink', 'nginx', 'mysql', 'mongo', 'solr', 'envoy', 'etcd', 'consul', 'vault', 'presto', 'druid', 'hbase', 'hive'];
    var rnd = k.rng(28);

    /* Kirsch-Mitzenmacher: two real hashes, k positions: g_i = h1 + i * h2 */
    function slots(w) {
      var a = h32(w, 17), b = h32(w, 91) | 1, out = [];
      for (var i = 0; i < K; i++) out.push(((a + i * b) >>> 0) % M);
      return out;
    }
    function rebuild() { bits = new Array(M).fill(0); words.forEach(function (w) { slots(w).forEach(function (i) { bits[i] = 1; }); }); }
    function has(w) { return slots(w).every(function (i) { return bits[i]; }); }
    function measured() { var hit = 0; for (var i = 0; i < 1000; i++) if (has('stranger' + i)) hit++; return hit / 1000; }

    var svg = k.s('svg', { viewBox: '0 0 440 148', role: 'img', 'aria-label': 'Bloom filter bit array' });
    var chips = k.h('div', { class: 'vars' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function render() {
      svg.textContent = '';
      var cw = 416 / M, x0 = 12, stack = {};
      if (probe) {
        svg.appendChild(k.s('text', { x: 220, y: 14, class: 'g-wt', style: { fontSize: '15px', fill: 'var(--text)' }, text: '"' + probe.word + '"' }));
        probe.slots.forEach(function (i, n) {
          var cx = x0 + i * cw + cw / 2, st = probe.mode === 'add' ? 'active' : bits[i] ? 'done' : 'bad';
          var lift = (stack[i] = (stack[i] || 0) + 1) - 1;
          svg.appendChild(k.s('path', { class: 'g-edge s-' + st, d: 'M220,26 C220,58 ' + cx + ',44 ' + cx + ',' + (86 - lift * 13 - 8) }));
          svg.appendChild(k.s('text', { x: cx, y: 80 - lift * 13, class: 'g-wt', style: { fontSize: '13px' }, text: 'h' + (n + 1) }));
        });
      }
      for (var i = 0; i < M; i++) {
        var hit = probe && probe.slots.indexOf(i) >= 0;
        var st = hit ? (probe.mode === 'add' ? 's-active' : bits[i] ? 's-done' : 's-bad') : (bits[i] ? 's-frontier' : '');
        svg.appendChild(k.s('g', { class: 'g-node ' + st },
          k.s('rect', { x: x0 + i * cw + 1, y: 90, width: cw - 2, height: 34, rx: Math.min(6, cw / 3) }),
          cw >= 15 ? k.s('text', { x: x0 + i * cw + cw / 2, y: 107, style: { fontSize: '14px' }, text: bits[i] }) : null));
        if (i % 4 === 0) svg.appendChild(k.s('text', { x: x0 + i * cw + cw / 2, y: 139, class: 'g-wt', style: { fontSize: '13px' }, text: i }));
      }
      chips.textContent = '';
      if (!words.length) chips.appendChild(k.h('span', { class: 'var', text: 'nothing added yet' }));
      words.forEach(function (w) {
        chips.appendChild(k.h('span', { class: 'var', style: { cursor: 'pointer' }, title: 'Check this word', onclick: function () { field.input.value = w; ask(); } }, k.h('b', { style: { marginLeft: '0' }, text: w })));
      });
      var set = bits.reduce(function (a, b) { return a + b; }, 0), fill = set / M;
      vars.set({
        'bits that are 1': set + ' of ' + M,
        'predicted false positives': pct(Math.pow(fill, K)),
        'measured on 1,000 words never added': pct(measured())
      });
    }
    function word() {
      var w = cleanWord(field.input.value);
      field.bad(!w);
      return w;
    }
    function add() {
      var w = word(); if (!w) return;
      var before = slots(w).filter(function (i) { return bits[i]; }).length;
      if (words.indexOf(w) < 0) words.push(w);
      rebuild();
      probe = { word: w, slots: slots(w), mode: 'add' };
      out.firstChild.innerHTML = 'Added <b>' + k.esc(w) + '</b>. Its ' + K + ' hash positions are ' + probe.slots.join(', ') + '. ' +
        (before === K ? 'All of those bits were already 1, so the filter did not change at all.' : before ? before + ' of them were already 1 from other words. Bits are shared.' : 'They are all 1 now.');
      render();
    }
    function ask() {
      var w = word(); if (!w) return;
      var sl = slots(w), zero = sl.filter(function (i) { return !bits[i]; }), really = words.indexOf(w) >= 0;
      probe = { word: w, slots: sl, mode: 'ask' };
      out.firstChild.innerHTML = zero.length
        ? '<b>Definitely not in the set.</b> Bit ' + zero[0] + ' is 0. If <b>' + k.esc(w) + '</b> had ever been added, that bit would be 1. One 0 is proof.'
        : really ? '<b>Probably in the set</b> (and it really is). All ' + K + ' bits are 1.'
        : '<b>False positive.</b> All ' + K + ' bits for <b>' + k.esc(w) + '</b> are 1, but other words set them. The filter answers "maybe" for a word it never saw.';
      render();
    }
    function fresh() { words = ['kafka', 'redis', 'spark']; rebuild(); }

    var field = k.input({ label: 'word', name: 'Word', value: 'flink', width: 120,
      help: 'The word the two buttons next to it work on. Letters and digits only, up to 14 characters.' });
    var opRow = k.h('span', { style: { display: 'contents' } }, k.button('Add', add, 'primary'), k.button('Might contain?', ask));
    k.explain('Add and Might contain?', '<b>Add</b> hashes the word to ' + K + ' positions and sets those bits to 1. <b>Might contain?</b> reads the same ' + K + ' bits: one 0 proves the word was never added; all 1s only means "maybe", because other words may have set them.', opRow);
    body.appendChild(k.tools(field, opRow,
      k.button('Add 4 random words', function () {
        var added = [];
        for (var t = 0; t < 60 && added.length < 4; t++) {
          var w = POOL[Math.floor(rnd() * POOL.length)] + (rnd() < 0.5 ? '' : Math.floor(rnd() * 90 + 10));
          if (words.indexOf(w) < 0) { words.push(w); added.push(w); }
        }
        rebuild(); probe = null;
        out.firstChild.innerHTML = 'Added ' + added.map(function (w) { return '<b>' + w + '</b>'; }).join(', ') + '. More bits are 1, so more strangers now pass. Compare the two percentages below.';
        render();
      }, null, 'Adds 4 new words at once. More bits turn to 1, so both false-positive percentages below climb, because a stranger now finds its ' + K + ' bits already set more often.'),
      k.button('Clear', function () { words = []; rebuild(); probe = null; out.firstChild.innerHTML = 'Every bit is 0. An empty filter rejects every word, correctly.'; render(); })));
    body.appendChild(k.tools(
      k.slider({ label: 'bits m =', name: 'Bits m', min: 16, max: 48, step: 4, value: M, on: function (v) { M = v; rebuild(); if (probe) probe.slots = slots(probe.word); render(); },
        help: 'The length of the bit array; the same words are re-added. Shrink it and a larger share of bits is 1, so the false-positive rate climbs; grow it and the words spread out and the rate drops. This is the memory you trade for accuracy.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.label('Words added so far (the filter does not store these, only the bits). Tap one to check it.'));
    k.explain('Tap a word', 'Runs <b>Might contain?</b> on a word you added. The answer is always "probably in the set", because a Bloom filter never forgets: an added word\'s bits stay 1.');
    body.appendChild(chips);
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['frontier', 'bit is 1'], ['active', 'bit set by this add'], ['done', 'checked: 1'], ['bad', 'checked: 0, so "no"']]));
    fresh();
    field.input.value = 'flink';
    ask();
  });

  /* ------------------------------------------------------------------
     2. Sizing: move n, bits per item and k; watch memory and error
     ------------------------------------------------------------------ */
  DSA.viz('p28-bloom-size', function (body, k) {
    var N = 1e9, bpi = 10, kk = 7, auto = true;          /* 1 billion items, as in the username example */
    function fp(b, h) { return Math.pow(1 - Math.exp(-h / b), h); }
    function bestK(b) {
      var lo = Math.max(1, Math.floor(b * Math.LN2)), hi = lo + 1;
      return fp(b, lo) <= fp(b, hi) ? lo : hi;
    }
    var X0 = 74, X1 = 428, Y0 = 16, Y1 = 196, LOGMIN = -5.5;
    function px(b) { return X0 + (b - 2) / 22 * (X1 - X0); }
    function py(p) { return Y0 + k.clamp(Math.log10(Math.max(p, 1e-12)) / LOGMIN, 0, 1) * (Y1 - Y0); }
    var svg = k.s('svg', { viewBox: '0 0 440 240', role: 'img', 'aria-label': 'false-positive rate against bits per item' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function render() {
      svg.textContent = '';
      [[0, '100%'], [-1, '10%'], [-2, '1%'], [-3, '0.1%'], [-4, '0.01%'], [-5, '0.001%']].forEach(function (t) {
        var y = Y0 + t[0] / LOGMIN * (Y1 - Y0);
        svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
        svg.appendChild(k.s('text', { x: X0 - 7, y: y, class: 'g-wt', style: { fontSize: '14px', textAnchor: 'end' }, text: t[1] }));
      });
      [2, 6, 10, 14, 18, 22].forEach(function (b) {
        svg.appendChild(k.s('text', { x: px(b), y: Y1 + 14, class: 'g-wt', style: { fontSize: '14px' }, text: b }));
      });
      svg.appendChild(k.s('text', { x: (X0 + X1) / 2, y: Y1 + 34, class: 'g-wt', style: { fontSize: '14px' }, text: 'bits of memory per item (m / n)' }));
      function curve(fn) { var d = ''; for (var b = 2; b <= 24.001; b += 0.5) d += (d ? ' L' : 'M') + px(b).toFixed(1) + ',' + py(fn(b)).toFixed(1); return d; }
      svg.appendChild(k.s('path', { d: curve(function (b) { return fp(b, bestK(b)); }), fill: 'none', stroke: 'var(--v-done)', 'stroke-width': 2.2, 'stroke-dasharray': '5 4' }));
      svg.appendChild(k.s('path', { d: curve(function (b) { return fp(b, kk); }), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.8 }));
      var cx = px(bpi), cy = py(fp(bpi, kk));
      svg.appendChild(k.s('path', { d: 'M' + cx + ',' + Y1 + ' V' + cy + ' H' + X0, fill: 'none', stroke: 'var(--text-soft)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }));
      svg.appendChild(k.s('circle', { cx: cx, cy: cy, r: 6.5, fill: 'var(--accent)', stroke: 'var(--bg-card)', 'stroke-width': 2 }));
      var p = fp(bpi, kk), best = bestK(bpi), n = N;
      vars.set({
        'filter size': bytes(n * bpi / 8),
        'false-positive rate': pct(p),
        'best k for this size': best,
        'the keys alone, at 16 bytes each': bytes(n * 16)
      });
      var oneIn = p >= 0.5 ? 'more than half of' : 'about 1 in ' + commas(1 / p) + ' of';
      out.firstChild.innerHTML = 'For <b>1 billion</b> items at <b>' + bpi + ' bits</b> each, the filter needs <b>' + bytes(n * bpi / 8) + '</b>. With k = ' + kk + ', ' + oneIn + ' the lookups for an absent key get a wrong "maybe". ' +
        (kk === best ? 'k = ' + kk + ' is the best choice for this size.'
          : kk < best ? 'k is below the best value (' + best + '): each key leaves too few marks, so strangers match too often.'
          : 'k is above the best value (' + best + '): each key sets so many bits that the array fills up.');
    }
    var sK = k.slider({ label: 'hash functions k =', name: 'Hash functions k', min: 1, max: 16, value: kk, on: function (v) { kk = v; auto = false; render(); },
      help: 'How many bits each item sets. Move it away from the best k in either direction and the dot climbs off the dashed line: too few bits per item and strangers match too easily; too many and the array fills with 1s.' });
    body.appendChild(k.tools(
      k.slider({ label: 'bits per item =', name: 'Bits per item', min: 2, max: 24, value: bpi, on: function (v) { bpi = v; if (auto) { kk = bestK(bpi); sK.set(kk); } render(); },
        help: 'Memory per item, for 1 billion items. Each extra bit makes the filter 125 MB bigger, and the error falls steeply: 10 bits give under 1%, 15 give under 0.1%. Until you touch k, k follows the best value for this size.' }),
      sK));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['active', 'false-positive rate with your k'], ['done', 'the best possible for each size (dashed)']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     3. Count-Min Sketch: d rows x w counters, true count beside the estimate
     ------------------------------------------------------------------ */
  DSA.viz('p28-cms', function (body, k) {
    var D = 4, W = 8, log = [], truth = {}, table, focus = null, mode = 'ask', grid, holder = k.h('div');
    var VOCAB = ['java', 'python', 'sql', 'go', 'rust', 'kotlin', 'scala', 'ruby', 'swift', 'bash', 'lua', 'dart', 'perl', 'zig', 'elixir', 'ocaml', 'cobol', 'julia'];
    var rnd = k.rng(2828);
    function col(w, r) { return h32(w, 1000 + r * 7919) % W; }
    function rebuild() {
      table = []; truth = {};
      for (var r = 0; r < D; r++) table.push(new Array(W).fill(0));
      log.forEach(function (w) { truth[w] = (truth[w] || 0) + 1; for (var r = 0; r < D; r++) table[r][col(w, r)]++; });
    }
    function est(w) { var m = Infinity; for (var r = 0; r < D; r++) m = Math.min(m, table[r][col(w, r)]); return m; }
    function draw() {                                   /* skewed: word number r is about 1/r as common */
      var tot = 0, i; for (i = 0; i < VOCAB.length; i++) tot += 1 / (i + 1);
      var u = rnd() * tot;
      for (i = 0; i < VOCAB.length; i++) { u -= 1 / (i + 1); if (u <= 0) return VOCAB[i]; }
      return VOCAB[0];
    }
    function mk() {
      var heads = []; for (var c = 0; c < W; c++) heads.push(c);
      grid = k.grid({ rows: D, cols: W, rowHead: ['h1', 'h2', 'h3', 'h4'], colHead: heads, corner: 'row' });
      grid.click = function (r, c) {
        var who = Object.keys(truth).filter(function (w) { return col(w, r) === c; });
        out.firstChild.innerHTML = 'Row h' + (r + 1) + ', counter ' + c + ' holds <b>' + table[r][c] + '</b>. ' + (who.length
          ? 'It is shared by ' + who.map(function (w) { return k.esc(w) + ' (' + truth[w] + ')'; }).join(', ') + '. The counter is their sum, and it cannot tell them apart.'
          : 'No word seen so far hashes here.');
      };
      holder.textContent = ''; holder.appendChild(grid.el);
    }
    var rows = k.h('div', { style: { display: 'grid', gap: '5px', marginTop: '6px' } });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function render() {
      var cells = {}, minR = -1;
      if (focus) {
        var e = est(focus);
        for (var r = 0; r < D; r++) {
          var c = col(focus, r);
          cells[r + ',' + c] = mode === 'add' ? 'active' : 'compare';
          if (mode === 'ask' && minR < 0 && table[r][c] === e) minR = r;
        }
        if (minR >= 0) cells[minR + ',' + col(focus, minR)] = 'done';
      }
      grid.set({ v: table, cls: cells });

      var list = Object.keys(truth).sort(function (a, b) { return truth[b] - truth[a] || (a < b ? -1 : 1); }).slice(0, 7);
      if (focus && list.indexOf(focus) < 0) list.push(focus);
      var max = Math.max.apply(null, list.map(est).concat([1]));
      rows.textContent = '';
      list.forEach(function (w) {
        var t = truth[w] || 0, e2 = est(w);
        var bar = k.h('div', { style: { display: 'flex', height: '16px', borderRadius: '5px', overflow: 'hidden', background: 'var(--bg-inset)', minWidth: '0' } },
          k.h('div', { style: { width: (t / max * 100) + '%', background: 'var(--v-done)' } }),
          k.h('div', { style: { width: ((e2 - t) / max * 100) + '%', background: 'var(--v-bad)' } }));
        rows.appendChild(k.h('div', {
          style: { display: 'grid', gridTemplateColumns: '54px minmax(0,1fr) 108px', gap: '8px', alignItems: 'center', cursor: 'pointer', font: '600 .8rem var(--mono)', padding: '3px 6px', borderRadius: '8px', background: w === focus ? 'var(--accent-soft)' : 'transparent', color: 'var(--text)' },
          onclick: function () { field.input.value = w; ask(); }
        }, k.h('span', { text: w, style: { overflow: 'hidden', textOverflow: 'ellipsis' } }), bar,
          k.h('span', { style: { textAlign: 'right', whiteSpace: 'nowrap', color: e2 > t ? 'var(--red)' : 'var(--text-soft)' }, text: t + ' → ' + e2 + (e2 > t ? ' (+' + (e2 - t) + ')' : '') })));
      });
      vars.set({ 'items counted N': log.length, 'counters': D + ' × ' + W + ' = ' + D * W, 'different words seen': Object.keys(truth).length, 'average load per counter (N / w)': (log.length / W).toFixed(1) });
    }
    function word() { var w = cleanWord(field.input.value); field.bad(!w); return w; }
    function ask() {
      var w = word(); if (!w) return;
      focus = w; mode = 'ask';
      var cs = [], vs = [];
      for (var r = 0; r < D; r++) { cs.push(col(w, r)); vs.push(table[r][col(w, r)]); }
      var e = est(w), t = truth[w] || 0;
      out.firstChild.innerHTML = '<b>' + k.esc(w) + '</b> hashes to counters ' + cs.join(', ') + ' (one per row). They hold ' + vs.join(', ') + '. The smallest is <b>' + e + '</b>, and that is the estimate. The true count is <b>' + t + '</b>. ' +
        (e === t ? 'At least one row had no collision for this word, so the estimate is exact.' : 'Every row had another word in the same counter, so the estimate is ' + (e - t) + ' too high. It can never be too low.');
      render();
    }
    function add() {
      var w = word(); if (!w) return;
      log.push(w); rebuild(); focus = w; mode = 'add';
      out.firstChild.innerHTML = 'Counted one <b>' + k.esc(w) + '</b>: add 1 to one counter in each of the ' + D + ' rows. Nothing else is stored, not even the word.';
      render();
    }
    function stream(n) { for (var i = 0; i < n; i++) log.push(draw()); rebuild(); }

    var field = k.input({ label: 'word', name: 'Word', value: 'java', width: 110,
      help: 'The word the two buttons next to it work on. Try a word that is not in the list: its estimate is often above 0, because its counters are shared with words that were counted.' });
    var opRow = k.h('span', { style: { display: 'contents' } }, k.button('Count it (+1)', add, 'primary'), k.button('Estimate', ask));
    k.explain('Count it and Estimate', '<b>Count it (+1)</b> adds 1 to one counter in each of the 4 rows. <b>Estimate</b> reads the same 4 counters and answers with the smallest, because every counter is the true count plus whatever other words landed there.', opRow);
    body.appendChild(k.tools(field, opRow,
      k.button('Stream 40 words', function () {
        stream(40); focus = null;
        out.firstChild.innerHTML = '40 more words arrived, a few common and many rare. Red on a bar is over-count. Tap any word to see which counters it reads.';
        render();
      }, null, 'Adds 40 words from a skewed stream: a few common, many rare. The counters fill up and more red over-count appears on the rare words, because a small true count is easily swamped by a common word sharing its counter.'),
      k.button('Clear', function () { log = []; rebuild(); focus = null; out.firstChild.innerHTML = 'All counters are 0.'; render(); }),
      k.slider({ label: 'counters per row w =', name: 'Counters per row w', min: 3, max: 8, value: W, on: function (v) { W = v; rebuild(); mk(); if (focus) { mode = 'ask'; } render(); },
        help: 'The width of each row; the same words are recounted. Shrink it and more words share each counter, so the red over-counts grow. The error is roughly N / w (the "average load" chip), so doubling w halves it.' })));
    k.explain('Tap a word or a counter', 'Tap a word in the list to see the 4 counters it reads and why its estimate is what it is. Tap a counter in the grid to see which words share it: the counter holds their sum and cannot tell them apart.');
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(k.legend([['compare', 'counters this word reads'], ['done', 'the smallest: the estimate'], ['active', 'just incremented']]));
    body.appendChild(k.label('true count → estimate (green = true, red = over-count)'));
    body.appendChild(rows);
    body.appendChild(vars.el);
    body.appendChild(out);
    stream(60);
    /* open on a word that shows the over-count, if there is one */
    var worst = Object.keys(truth).sort(function (a, b) { return (est(b) - truth[b]) - (est(a) - truth[a]) || truth[b] - truth[a]; })[0];
    field.input.value = worst; ask();
  });

  /* ------------------------------------------------------------------
     4. HyperLogLog: hash bits -> register -> estimate, for several sizes at once
     ------------------------------------------------------------------ */
  DSA.viz('p28-hll', function (body, k) {
    var CAP = 100000, hashes = new Uint32Array(CAP), n = 0, P = 4, last = null, streaming = false;
    var SIZES = [0, 4, 6, 8, 10, 12];
    function sketch(p) {
      var m = 1 << p, reg = new Uint8Array(m);
      for (var i = 0; i < n; i++) {
        var h = hashes[i], b = p ? h >>> (32 - p) : 0, rest = p ? (h << p) >>> 0 : h;
        var rank = Math.min(Math.clz32(rest), 32 - p) + 1;
        if (rank > reg[b]) reg[b] = rank;
      }
      return reg;
    }
    function estimate(reg) {
      var m = reg.length;
      if (m === 1) return reg[0] ? Math.pow(2, reg[0] - 1) : 0;       /* one record: guess 2^zeros */
      var sum = 0, zeros = 0;
      for (var i = 0; i < m; i++) { sum += Math.pow(2, -reg[i]); if (!reg[i]) zeros++; }
      var alpha = m === 16 ? 0.673 : m === 32 ? 0.697 : m === 64 ? 0.709 : 0.7213 / (1 + 1.079 / m);
      var raw = alpha * m * m / sum;
      return Math.round(raw <= 2.5 * m && zeros ? m * Math.log(m / zeros) : raw);
    }
    function push(count) {
      var changed = false;
      for (var i = 0; i < count && n < CAP; i++) {
        var h = h32('visitor-' + n, 9);
        var before = sketch(P);                                           /* only cheap for the single-step case */
        hashes[n++] = h;
        if (count === 1) {
          var b = P ? h >>> (32 - P) : 0, rest = P ? (h << P) >>> 0 : h, rank = Math.min(Math.clz32(rest), 32 - P) + 1;
          changed = rank > before[b];
          last = { h: h, bucket: b, rank: rank, old: before[b], changed: changed, name: 'visitor-' + (n - 1) };
        }
      }
    }
    function bulk(count) {
      var add = Math.min(count, CAP - n);
      for (var i = 0; i < add; i++) hashes[n + i] = h32('visitor-' + (n + i), 9);
      n += add;
      if (add) { var h = hashes[n - 1], b = P ? h >>> (32 - P) : 0, rest = P ? (h << P) >>> 0 : h; last = { h: h, bucket: b, rank: Math.min(Math.clz32(rest), 32 - P) + 1, name: 'visitor-' + (n - 1), bulk: true }; }
    }
    function relast() { if (!last) return; var h = last.h; last = { h: h, bucket: P ? h >>> (32 - P) : 0, rank: Math.min(Math.clz32(P ? (h << P) >>> 0 : h), 32 - P) + 1, name: last.name, bulk: true }; }

    var strip = k.s('svg', { viewBox: '0 0 440 94', role: 'img', 'aria-label': 'bits of the latest hash' });
    var regs = k.s('svg', { viewBox: '0 0 440 136', role: 'img', 'aria-label': 'registers' });
    var regLabel = k.label('');
    var tbody = k.h('tbody');
    var CELL = { padding: '7px 7px', whiteSpace: 'nowrap', letterSpacing: '0' };
    function td(text, extra) { return k.h('td', { style: Object.assign({}, CELL, extra || {}), text: text }); }
    var tbl = k.h('div', { style: { overflowX: 'auto', marginTop: '10px', border: '1px solid var(--border)', borderRadius: '12px' } },
      k.h('table', { style: { fontSize: '.84rem' } },
        k.h('thead', k.h('tr', ['registers', 'estimate', 'error', 'typical'].map(function (t) { return k.h('th', { style: CELL, text: t }); }))), tbody));
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function render() {
      /* --- the latest hash, bit by bit --- */
      strip.textContent = '';
      if (last) {
        var SHOW = 16, cw = 25, x0 = 12;
        for (var i = 0; i < SHOW; i++) {
          var bit = (last.h >>> (31 - i)) & 1, rel = i - P;
          var st = i < P ? 's-frontier' : rel < last.rank - 1 ? 's-compare' : rel === last.rank - 1 ? 's-active' : 's-dim';
          strip.appendChild(k.s('g', { class: 'g-node ' + st },
            k.s('rect', { x: x0 + i * cw + 1, y: 22, width: cw - 2, height: 30, rx: 6 }),
            k.s('text', { x: x0 + i * cw + cw / 2, y: 37, style: { fontSize: '16px' }, text: bit })));
        }
        strip.appendChild(k.s('text', { x: x0 + SHOW * cw + 10, y: 37, class: 'g-wt', style: { fontSize: '15px' }, text: '…' }));
        strip.appendChild(k.s('text', { x: x0, y: 10, class: 'g-wt', style: { fontSize: '14px', textAnchor: 'start' }, text: 'hash("' + last.name + '") in binary' }));
        if (P) strip.appendChild(k.s('text', { x: x0, y: 68, class: 'g-wt', style: { fontSize: '14px', textAnchor: 'start', fill: 'var(--text)' }, text: 'first ' + P + ' bits: register ' + last.bucket }));
        strip.appendChild(k.s('text', { x: 428, y: P ? 86 : 68, class: 'g-wt', style: { fontSize: '14px', textAnchor: 'end', fill: 'var(--text)' }, text: 'then ' + (last.rank - 1) + ' zero' + (last.rank === 2 ? '' : 's') + ' before the first 1: rank ' + last.rank }));
      } else {
        strip.appendChild(k.s('text', { x: 220, y: 40, class: 'g-wt', style: { fontSize: '13px' }, text: 'no items yet' }));
      }
      /* --- registers as columns --- */
      regs.textContent = '';
      var reg = sketch(P), m = reg.length, top = 6, i2;
      for (i2 = 0; i2 < m; i2++) top = Math.max(top, reg[i2]);
      var bw = Math.min(60, 410 / m), bx = 220 - bw * m / 2, base = 116, H = 90;
      for (i2 = 0; i2 < m; i2++) {
        var hh = reg[i2] / top * H, isLast = last && !last.bulk && last.bucket === i2;
        var cls = isLast ? (last.changed ? 's-active' : 's-compare') : reg[i2] ? 's-frontier' : '';
        regs.appendChild(k.s('g', { class: 'g-node ' + cls },
          k.s('rect', { x: bx + i2 * bw + (m > 64 ? 0 : 1), y: base - Math.max(hh, 2), width: Math.max(bw - (m > 64 ? 0.3 : 2), 1), height: Math.max(hh, 2), rx: m > 64 ? 0 : Math.min(4, bw / 4), style: m > 64 ? { strokeWidth: '0' } : null })));
        if (m <= 16) {
          regs.appendChild(k.s('text', { x: bx + i2 * bw + bw / 2, y: base - Math.max(hh, 2) - 9, class: 'g-wt', style: { fontSize: '14px', fill: 'var(--text)' }, text: reg[i2] }));
          regs.appendChild(k.s('text', { x: bx + i2 * bw + bw / 2, y: base + 13, class: 'g-wt', style: { fontSize: '13px' }, text: i2 }));
        }
      }
      regLabel.textContent = m === 1 ? 'One register: the highest rank any item has produced' : m + ' registers. Height = the highest rank that register has seen';
      /* --- the same stream through every size --- */
      tbody.textContent = '';
      var cur = 0;
      SIZES.forEach(function (p) {
        var mm = 1 << p, e = estimate(sketch(p)), err = n ? (e - n) / n : 0;
        if (p === P) cur = e;
        tbody.appendChild(k.h('tr', { style: p === P ? { background: 'var(--accent-soft)' } : null },
          td((p === P ? '▸ ' : '') + commas(mm), p === P ? { fontWeight: '700' } : null),
          td(commas(e)),
          td(n ? (err >= 0 ? '+' : '−') + (Math.abs(err) * 100).toFixed(Math.abs(err) >= 1 ? 0 : 1) + '%' : '0%', { color: Math.abs(err) > 0.1 ? 'var(--red)' : 'var(--green)', fontWeight: '700' }),
          td(mm === 1 ? '2× off' : '±' + (104 / Math.sqrt(mm)).toFixed(1) + '%')));
      });
      vars.set({ 'true distinct visitors': commas(n), 'estimate': commas(cur), 'memory at 6 bits per register': (1 << P) === 1 ? '6 bits' : bytes((1 << P) * 6 / 8) });
    }
    function say(t) { out.firstChild.innerHTML = t; }
    function one() {
      if (n >= CAP) return say('The demo stops at 100,000 items. Press Reset to start again.');
      push(1);
      say('<b>' + last.name + '</b> ' + (P ? 'lands in register ' + last.bucket + '. Its ' : 'arrives. Its ') + 'remaining bits start with ' + (last.rank - 1) + ' zero' + (last.rank === 2 ? '' : 's') + ', so its rank is ' + last.rank + '. ' +
        (last.changed ? 'That beats the old record of ' + last.old + ', so the register becomes <b>' + last.rank + '</b>.' : 'The register already holds ' + last.old + ', which is at least as high, so nothing changes.'));
      render();
    }
    var seg = k.seg([[0, '1'], [4, '16'], [6, '64'], [8, '256']], P, function (v) { P = v; relast(); say('Same stream, now split across <b>' + (1 << P) + '</b> register' + (P ? 's' : '') + '. ' + (P ? 'More registers average out the luck of any single one.' : 'With one register, the guess is 2 to the power of the longest zero run. It can only be 1, 2, 4, 8, …')); render(); },
      { name: 'Registers m', help: 'How many registers the drawing uses; the stream stays the same. With <b>1</b> the estimate can only be a power of 2. Each step up takes more leading bits to pick a register, and the table shows the error shrinking about 2× for every 4× more registers, because the average of many registers is steadier than one.' });
    var bStream = k.button('Stream', function () {
      streaming = !streaming; bStream.textContent = streaming ? 'Pause' : 'Stream'; bStream.classList.toggle('on', streaming);
      if (streaming) loop.start(); else loop.stop();
    }, null, 'Pours in new visitors, faster as the count grows, up to 100,000 (press again to pause). Watch the error column: small sketches stay off by a wide margin while 4,096 registers settle within a few percent.');
    body.appendChild(k.tools(
      k.button('Add 1 visitor', one, 'primary', 'Adds one new visitor and shows its hash: the first bits pick a register, the run of zeros after them gives a rank. The register keeps only its highest rank, so most visitors change nothing.'),
      bStream,
      k.button('Reset', function () { n = 0; last = null; if (streaming) bStream.click(); say('Empty. Every register is 0.'); render(); })));
    seg.style.alignSelf = 'flex-start';
    body.appendChild(k.tools(k.h('div', { class: 'viz-field' }, 'registers m (drawn below)', seg)));
    body.appendChild(k.stage(strip, regLabel, regs));
    body.appendChild(k.legend([['frontier', 'bits that pick the register'], ['compare', 'leading zeros (or: register checked, unchanged)'], ['active', 'the first 1 bit (or: register raised)']]));
    body.appendChild(vars.el);
    body.appendChild(k.label('The same stream through six sketch sizes'));
    body.appendChild(tbl);
    body.appendChild(out);
    var loop = k.loop(function () {
      if (!streaming) return;
      bulk(Math.max(3, Math.ceil(n / 40)));
      if (n >= CAP) { streaming = false; bStream.textContent = 'Stream'; bStream.classList.remove('on'); loop.stop(); say('100,000 distinct visitors. 4,096 registers (about 3 KB) are within a couple of percent. One register is still guessing a power of two.'); }
      render();
    });
    loop.stop();
    bulk(299); push(1);
    say('300 visitors so far. Press <b>Add 1 visitor</b> to follow a single hash, or <b>Stream</b> to pour in up to 100,000 and watch the error column.');
    render();
  });

  /* ------------------------------------------------------------------
     5. MinHash: two sets, k hash functions, how often the minimums agree
     ------------------------------------------------------------------ */
  DSA.viz('p28-minhash', function (body, k) {
    var A = ['tea', 'milk', 'sugar', 'ginger', 'water', 'cardamom'], B = ['tea', 'milk', 'sugar', 'water', 'coffee'];
    var K = 16, seed = 1, focus = 0;
    function parse(v) {
      var seen = {}, out = [];
      String(v).split(/[\s,]+/).forEach(function (w) { w = cleanWord(w).slice(0, 10); if (w && !seen[w]) { seen[w] = 1; out.push(w); } });
      return out.length >= 1 && out.length <= 10 ? out : null;
    }
    function hv(w, i) { return h32(w, seed * 100003 + i * 7919 + 3); }
    function minOf(set, i) { var best = set[0]; set.forEach(function (w) { if (hv(w, i) < hv(best, i)) best = w; }); return best; }

    var orderLabel = k.label('');
    var venn = k.h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
    var cards = k.h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(74px, 1fr))', gap: '6px' } });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function chip(text, st, extra) {
      return k.h('span', { class: st ? 's-' + st : '', style: Object.assign({ background: 'var(--f, var(--v-idle))', color: 'var(--i, var(--v-idle-ink))', border: '1.5px solid var(--l, var(--v-idle-line))', borderRadius: '8px', padding: '3px 9px', font: '650 .8rem var(--mono)' }, extra || {}), text: text });
    }
    function render() {
      var inA = {}, inB = {}; A.forEach(function (w) { inA[w] = 1; }); B.forEach(function (w) { inB[w] = 1; });
      var union = A.concat(B.filter(function (w) { return !inA[w]; }));
      var shared = A.filter(function (w) { return inB[w]; });
      var win = minOf(union, focus);
      orderLabel.textContent = 'All words, in the order hash function h' + (focus + 1) + ' ranks them (tap a card below to pick another)';
      venn.textContent = '';
      union.slice().sort(function (x, y) { return hv(x, focus) - hv(y, focus); }).forEach(function (w, r) {
        venn.appendChild(chip((r + 1) + '. ' + w, inA[w] && inB[w] ? 'done' : inA[w] ? 'frontier' : 'compare', r === 0 ? { outline: '3px solid var(--accent)', outlineOffset: '1px' } : null));
      });
      cards.textContent = '';
      var same = 0;
      for (var i = 0; i < K; i++) {
        var a = minOf(A, i), b = minOf(B, i), eq = a === b; if (eq) same++;
        (function (idx) {
          cards.appendChild(k.h('div', {
            class: eq ? 's-done' : '', onclick: function () { focus = idx; render(); },
            style: { cursor: 'pointer', background: 'var(--f, var(--v-idle))', color: 'var(--i, var(--v-idle-ink))', border: '1.5px solid var(--l, var(--v-idle-line))', borderRadius: '9px', padding: '4px 6px', font: '600 .74rem/1.3 var(--mono)', minWidth: '0', outline: idx === focus ? '3px solid var(--accent)' : 'none', outlineOffset: '1px', opacity: eq ? '1' : '.8' }
          }, k.h('div', { style: { opacity: '.75', fontSize: '.68rem' }, text: 'h' + (idx + 1) + (eq ? '  ✓' : '  ✗') }),
            k.h('div', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: 'A ' + a }),
            k.h('div', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: 'B ' + b })));
        })(i);
      }
      var J = shared.length / union.length, est = same / K;
      vars.set({
        'true Jaccard (shared / total)': shared.length + ' / ' + union.length + ' = ' + J.toFixed(2),
        'MinHash estimate (matches / k)': same + ' / ' + K + ' = ' + est.toFixed(2),
        'typical error at this k': '±' + Math.sqrt(J * (1 - J) / K).toFixed(2)
      });
      var a0 = minOf(A, focus), b0 = minOf(B, focus);
      out.firstChild.innerHTML = 'Hash function <b>h' + (focus + 1) + '</b> puts all ' + union.length + ' words in the order shown. Its overall first word is <b>' + k.esc(win) + '</b>, which is ' +
        (inA[win] && inB[win] ? 'in both sets. So it is the minimum of A and of B: the signatures <b>match</b> here.'
          : 'only in ' + (inA[win] ? 'A' : 'B') + '. So A keeps "' + k.esc(a0) + '" and B keeps "' + k.esc(b0) + '": <b>no match</b>.') +
        ' A match needs the first word to be a shared one: a ' + shared.length + ' in ' + union.length + ' chance.';
    }
    function setField(label, name, get, set, help) {
      var f = k.input({ label: label, name: name, help: help, value: get().join(' '), width: 220, on: function (v) { var p = parse(v); f.bad(!p); if (p) { set(p); render(); } } });
      return f;
    }
    body.appendChild(k.tools(
      setField('set A (1-10 words)', 'Set A', function () { return A; }, function (v) { A = v; }, 'The first set, words separated by spaces. Add a word of A to B, or delete one, and the true Jaccard changes; the estimate follows it, because a match is more likely when more of the words are shared.'),
      setField('set B (1-10 words)', 'Set B', function () { return B; }, function (v) { B = v; }, 'The second set. Make it equal to A and every card matches (estimate 1.00); give it no word in common with A and none can match (0.00).')));
    body.appendChild(k.tools(
      k.slider({ label: 'hash functions k =', name: 'Hash functions k', min: 4, max: 40, step: 4, value: K, on: function (v) { K = v; focus = Math.min(focus, K - 1); render(); },
        help: 'The length of each signature. Each card is one coin flip that matches with chance equal to the Jaccard, so at k = 4 the estimate jumps in steps of 0.25; raise it and the estimate settles near the true value and the typical error shrinks like 1 / √k.' })));
    k.explain('Tap a card', 'Picks that hash function. The row of words above is re-sorted by it, and the card matches only if the first word is in both sets.');
    body.appendChild(orderLabel);
    body.appendChild(k.stage(venn));
    body.appendChild(k.legend([['frontier', 'only in A'], ['done', 'in both'], ['compare', 'only in B']]));
    body.appendChild(k.label('Signatures: for each hash function, the first-ranked word of A and of B'));
    body.appendChild(cards);
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     6. Reservoir sampling: a played trace, plus a fairness tally over many runs
     ------------------------------------------------------------------ */
  DSA.viz('p28-reservoir', function (body, k) {
    var N = 12, K = 3, seed = 4, LET = 'ABCDEFGHIJKL'.split('');
    var streamT = k.tape({ n: N, indexFrom: 1, name: 'stream (you do not know where it ends)' });
    var holder = k.h('div'), resT = null;
    var tallyT = k.bars({ n: N, indexFrom: 1, ptrs: false, name: '' });
    var tallyName = k.label('');
    var vars = k.vars();

    function build() {
      var rnd = k.rng(seed * 977 + K), res = [], f = [];
      function snap(i, extra) { f.push(Object.assign({ i: i, res: res.slice() }, extra)); }
      snap(0, { note: 'The reservoir has <b>' + K + '</b> slot' + (K > 1 ? 's' : '') + '. Items will arrive one at a time, and nobody says how many there will be.' });
      for (var i = 1; i <= N; i++) {
        var item = LET[i - 1];
        if (i <= K) { res.push(item); snap(i, { slot: i - 1, hot: 'done', p: '1', note: 'Item ' + i + ' (<b>' + item + '</b>): the reservoir is not full yet, so it goes straight in.' }); continue; }
        var j = Math.floor(rnd() * i) + 1;                               /* uniform in 1..i */
        if (j <= K) {
          var old = res[j - 1]; res[j - 1] = item;
          snap(i, { j: j, slot: j - 1, hot: 'active', p: K + '/' + i, note: 'Item ' + i + ' (<b>' + item + '</b>): draw a number from 1 to ' + i + '. It is <b>' + j + '</b>, which is ' + K + ' or less, so ' + item + ' replaces slot ' + j + ' and <b>' + old + '</b> is dropped. The chance of this was ' + K + '/' + i + '.' });
        } else snap(i, { j: j, hot: 'bad', p: K + '/' + i, note: 'Item ' + i + ' (<b>' + item + '</b>): draw a number from 1 to ' + i + '. It is <b>' + j + '</b>, which is more than ' + K + ', so ' + item + ' passes by. The reservoir stays as it was.' });
      }
      snap(N, { fin: true, note: 'The stream ended at ' + N + '. Every item, first or last, had the same ' + K + '/' + N + ' chance of being in this sample. The bars below check that claim over 3,000 runs.' });
      return f;
    }
    function tally() {
      var rnd = k.rng(1234 + K), kept = new Array(N).fill(0), T = 3000;
      for (var t = 0; t < T; t++) {
        var res = [];
        for (var i = 1; i <= N; i++) {
          if (i <= K) res.push(i - 1);
          else { var j = Math.floor(rnd() * i); if (j < K) res[j] = i - 1; }
        }
        res.forEach(function (x) { kept[x]++; });
      }
      tallyT.set({ items: kept.map(function (c, i) { return { id: 't' + i, v: c, label: Math.round(c / T * 100) }; }), cls: kept.map(function () { return 'frontier'; }) });
      tallyName.textContent = 'How often each stream position ended up in the sample, over 3,000 runs (%). Expected: ' + (K / N * 100).toFixed(0) + ' for every position';
    }
    function mkRes() { resT = k.tape({ n: K, index: false, ptrs: false, name: 'reservoir (k = ' + K + ')' }); holder.textContent = ''; holder.appendChild(resT.el); }
    function draw(fr) {
      var inRes = {}; fr.res.forEach(function (x) { inRes[x] = 1; });
      streamT.set({
        items: LET.map(function (c, i) { return { id: 's' + i, label: i < fr.i ? c : '?' }; }),
        cls: LET.map(function (c, i) {
          if (i >= fr.i) return 'dim';
          if (i === fr.i - 1 && !fr.fin) return fr.hot;
          return inRes[c] ? 'done' : 'dim';
        }),
        ptrs: fr.i && !fr.fin ? { i: fr.i - 1 } : {}
      });
      resT.set({ items: fr.res.map(function (c) { return { id: c, label: c }; }), cls: fr.res.map(function (_, s) { return s === fr.slot && !fr.fin ? 'active' : 'done'; }) });
      vars.set({ 'items seen i': fr.i, 'chance this item gets in (k / i)': fr.p || '-', 'number drawn': fr.j == null ? '-' : fr.j });
    }
    body.appendChild(k.tools(
      k.slider({ label: 'reservoir size k =', name: 'Reservoir size k', min: 1, max: 5, value: K, on: function (v) { K = v; mkRes(); tally(); player.set(build()); },
        help: 'How many items the sample keeps. Raise it and each newcomer\'s chance k / i grows, and every fairness bar moves up together to k / 12, because no position is favoured.' }),
      k.button('New random run', function () { seed++; player.set(build()); }, null, 'Replays the stream with new random draws. A different set of items ends up in the reservoir, but each position still had the same k / 12 chance, as the bars show.')));
    mkRes();
    body.appendChild(k.stage(streamT.el, holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'just entered the reservoir'], ['bad', 'drawn number too high: passes by'], ['done', 'currently in the reservoir']]));
    body.appendChild(tallyName);
    body.appendChild(tallyT.el);
    tally();
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
    body.insertBefore(player.note, tallyName);
  });
})();
