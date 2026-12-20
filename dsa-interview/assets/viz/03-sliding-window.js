/* Widgets for pages/03-sliding-window.html
   p03-fixed    fixed-size window: one in, one out, with a work meter against recounting
   p03-grow     variable window over letters with a live frequency map and the rule it must keep
   p03-cover    minimum window substring as a ledger of letters still owed
   p03-deque    sliding window maximum: bars + the monotonic deque as its own structure
   p03-atmost   exactly k = atMost(k) - atMost(k-1), drawn on the triangle of all subarrays
   p03-stream   tumbling / hopping / session windows over a stream of events            */

(function () {
  if (document.getElementById('p03-style')) return;
  var st = document.createElement('style');
  st.id = 'p03-style';
  st.textContent =
    '.p03-blk{transition:opacity .25s,transform .35s cubic-bezier(.3,1.2,.4,1)}' +
    '.p03-dq{transition:transform .45s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
    '.p03-bar{transition:width .35s ease}' +
    '.p03-pill{display:inline-flex;align-items:center;gap:8px;font:650 .84rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:99px;padding:4px 12px;margin:10px 0 2px;max-width:100%}' +
    '.p03-pill i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p03-pill.no i{background:var(--v-bad)}' +
    '.p03-pill.no{border-color:var(--v-bad)}' +
    '.p03-ev{cursor:pointer}' +
    '.p03-meter{margin:0 0 10px}' +
    '.p03-meter .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
    '.p03-meter .row b{color:var(--text)}' +
    '.p03-meter .track{height:12px;border-radius:99px;background:var(--v-idle);overflow:hidden}' +
    '.p03-meter .track i{display:block;height:100%;width:0;border-radius:99px;transition:width .35s ease}' +
    '@media (prefers-reduced-motion: reduce){.p03-meter .track i{transition:none}}' +
    '@media (prefers-reduced-motion: reduce){.p03-blk,.p03-dq,.p03-bar{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Fixed window: subtract the one that leaves, add the one that enters ---------- */
DSA.viz('p03-fixed', function (body, k) {
  var nums = [4, 2, 7, 1, 8, 3, 5, 6], K = 3;
  var tape = k.tape({ ptrRows: 1 });
  var sums = k.tape({ ptrs: false, name: 'sum of the window that starts at each index' });
  var vars = k.vars();
  function par(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }

  /* work meter: two bars that grow as windows are finished */
  function meterRow(label, color) {
    var val = k.h('b'), bar = k.h('i', { style: { background: color } });
    var el = k.h('div', { class: 'p03-meter' }, k.h('div', { class: 'row' }, k.h('span', { text: label }), val), k.h('div', { class: 'track' }, bar));
    return { el: el, bar: bar, txt: val };
  }
  var mBrute = meterRow('recount every window', 'var(--v-bad)');
  var mSlide = meterRow('slide: one out, one in', 'var(--v-done)');

  function build() {
    var n = nums.length, kk = Math.min(K, n), f = [], sum = 0, best = -Infinity, bestAt = 0, list = [];
    function snap(o) { o.sums = list.slice(); o.sum = sum; o.best = best; o.bestAt = bestAt; o.k = kk; f.push(o); }
    snap({ w: 0, note: 'You want the sum of every window of <b>' + kk + '</b> neighbors. Two windows next to each other share ' + (kk - 1) + ' of their ' + kk + ' cells, so most of each sum is already known.' });
    for (var i = 0; i < kk; i++) sum += nums[i];
    best = sum; list.push(sum);
    snap({ w: 1, end: kk - 1, isBest: true, note: 'Add the first ' + kk + ' numbers once: ' + nums.slice(0, kk).map(par).join(' + ') + ' = <b>' + neg(sum) + '</b>. This is the only time ' + kk + ' numbers are added together.' });
    for (i = kk; i < n; i++) {
      var out = nums[i - kk], inn = nums[i], before = sum;
      sum += inn - out; list.push(sum);
      var isBest = sum > best;
      if (isBest) { best = sum; bestAt = i - kk + 1; }
      snap({ w: i - kk + 2, end: i, out: i - kk, isBest: isBest,
        note: '<b>' + neg(out) + '</b> leaves on the left and <b>' + neg(inn) + '</b> enters on the right: ' + neg(before) + ' − ' + par(out) + ' + ' + par(inn) + ' = <b>' + neg(sum) + '</b>. Two operations, whatever the size of the window.' + (isBest ? ' That is the best sum so far.' : '') });
    }
    var wAll = n - kk + 1;
    snap({ w: wAll, end: bestAt + kk - 1, fin: true, note: 'Done. The best window starts at index ' + bestAt + ' with sum <b>' + neg(best) + '</b>. Sliding took ' + (kk + 2 * (wAll - 1)) + ' operations. Recounting every window takes ' + wAll + ' × ' + kk + ' = ' + (wAll * kk) + '.' });
    return f;
  }
  function draw(fr) {
    var n = nums.length, kk = fr.k, lo = fr.end == null ? -1 : fr.end - kk + 1;
    tape.set({
      items: nums.map(neg),
      cls: nums.map(function (_, i) {
        if (fr.end == null) return null;
        if (fr.fin) return i >= lo && i <= fr.end ? 'done' : 'dim';
        if (i === fr.out) return 'compare';
        if (i === fr.end && fr.out != null) return 'active';
        return i >= lo && i <= fr.end ? 'frontier' : (i < lo ? 'dim' : null);
      }),
      win: fr.end == null ? null : [lo, fr.end],
      ptrs: fr.fin || fr.out == null ? {} : { out: { at: fr.out, color: 'var(--v-compare)' }, 'in': fr.end }
    });
    var wAll = n - kk + 1, items = [];
    for (var j = 0; j < wAll; j++) items.push({ id: 'w' + j, label: j < fr.sums.length ? neg(fr.sums[j]) : '' });
    sums.set({ items: items, cls: items.map(function (_, j) {
      if (j >= fr.sums.length) return 'dim';
      if (j === fr.bestAt) return 'done';
      return j === fr.sums.length - 1 && !fr.fin ? 'active' : null;
    }) });
    var brute = fr.w * kk, slide = fr.w ? kk + 2 * (fr.w - 1) : 0, scale = 100 / Math.max(wAll * kk, kk + 2 * (wAll - 1), 1);
    mBrute.bar.style.width = (brute * scale) + '%'; mBrute.txt.textContent = brute + ' additions';
    mSlide.bar.style.width = (slide * scale) + '%'; mSlide.txt.textContent = slide + ' operations';
    vars.set({ k: kk, 'window sum': fr.w ? neg(fr.sum) : '–', 'best so far': fr.w ? neg(fr.best) : '–' });
  }
  var inNums = k.input({ label: 'numbers (4 to 10, each −9 to 9)', name: 'Numbers', value: nums.join(' '), width: 230, on: function (v) {
    var a = k.ints(v, { min: -9, max: 9, minLen: 4, maxLen: 10 }); inNums.bad(!a); if (a) { nums = a; player.set(build()); }
  }, help: 'The array to slide over. Use negative numbers too: the window still finds the best sum, because it looks at every window of size k once.' });
  var inK = k.slider({ label: 'window size k =', name: 'k', min: 2, max: 6, value: K, on: function (v) { K = v; player.set(build()); },
    help: 'How many numbers each window holds. Raise it and the "recount every window" bar grows much faster than the "slide" bar, because recounting costs k additions per window while sliding costs one add and one subtract.' });
  body.appendChild(k.tools(inNums, inK));
  body.appendChild(k.stage(tape.el, sums.el));
  body.appendChild(k.label('work so far'));
  body.appendChild(mBrute.el);
  body.appendChild(mSlide.el);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'leaves the window'], ['active', 'enters the window'], ['frontier', 'shared with the last window'], ['done', 'best window']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1400 });
});

/* ---------- 2. Variable window over letters, with the frequency map it keeps ---------- */
DSA.viz('p03-grow', function (body, k) {
  var str = 'abcbdab', mode = 'norepeat', K = 2;
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();
  var pill = k.h('div', { class: 'p03-pill' }, k.h('i'), k.h('span'));
  var holder = k.h('div');
  var code = k.code([
    'int[] count = new int[26];',
    'int left = 0, best = 0;',
    'for (int right = 0; right < n; right++) {',
    '    count[s[right]]++;          // grow',
    '    while (ruleBroken()) {',
    '        count[s[left]]--;       // shrink',
    '        left++;',
    '    }',
    '    best = max(best, right - left + 1);',
    '}'
  ].join('\n'));
  var letters = [], blocks = {}, nums = {};

  function mkFreq() {
    letters = []; blocks = {}; nums = {};
    var total = {}, maxF = 1;
    str.split('').forEach(function (c) { if (!total[c]) { total[c] = 0; letters.push(c); } total[c]++; maxF = Math.max(maxF, total[c]); });
    var W = 320, m = letters.length, cw = Math.min(46, 300 / m), x0 = (W - cw * m) / 2, bh = Math.min(22, 84 / maxF), base = Math.round(maxF * bh) + 26;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + (base + 28), role: 'img', 'aria-label': 'how many of each letter the window holds', style: { maxWidth: '380px', margin: '0 auto' } });
    svg.appendChild(k.s('line', { x1: x0 - 4, x2: x0 + cw * m + 4, y1: base + 1, y2: base + 1, class: 'g-edge' }));
    letters.forEach(function (c, li) {
      blocks[c] = [];
      for (var lv = 0; lv < total[c]; lv++) {
        var g = k.s('g', { class: 'g-node p03-blk' }, k.s('rect', { x: x0 + li * cw + 3, y: base - (lv + 1) * bh + 1.5, width: cw - 6, height: bh - 3, rx: 4 }));
        g.style.opacity = 0;
        blocks[c].push(g); svg.appendChild(g);
      }
      svg.appendChild(k.s('text', { x: x0 + li * cw + cw / 2, y: base + 16, class: 'g-wt', style: { fontSize: '14px' }, text: c }));
      nums[c] = k.s('text', { x: x0 + li * cw + cw / 2, class: 'g-wt', style: { fontSize: '12.5px' } });
      nums[c].bh = bh; nums[c].base = base;
      svg.appendChild(nums[c]);
    });
    holder.textContent = ''; holder.appendChild(svg);
  }

  function build() {
    var n = str.length, cnt = {}, distinct = 0, left = 0, best = 0, bestWin = null, f = [], lm = 0;
    letters.forEach(function (c) { cnt[c] = 0; });
    function broken(c) { return mode === 'norepeat' ? cnt[c] > 1 : distinct > K; }
    function why(c) {
      return mode === 'norepeat' ? 'the window holds <b>' + c + '</b> ' + cnt[c] + ' times' : 'the window holds ' + distinct + ' different letters, more than ' + K;
    }
    function snap(o) {
      o.left = left; o.cnt = k.clone(cnt); o.distinct = distinct; o.best = best; o.bestWin = bestWin; o.lm = lm; f.push(o);
    }
    snap({ right: -1, line: 2, ok: true, note: 'The window starts empty. <b>right</b> takes one new letter per step. <b>left</b> moves only when the window breaks the rule.' });
    for (var right = 0; right < n; right++) {
      var c = str[right];
      if (cnt[c] === 0) distinct++;
      cnt[c]++;
      var bad = broken(c);
      snap({ right: right, line: 4, ok: !bad, culprit: bad ? c : null,
        note: 'Take <b>' + c + '</b> at index ' + right + '. Its count goes to ' + cnt[c] + '. ' + (bad ? 'Now ' + why(c) + ', so the rule is broken.' : 'The rule still holds.') });
      while (broken(c)) {
        var o = str[left];
        cnt[o]--; if (cnt[o] === 0) distinct--;
        left++; lm++;
        var still = broken(c);
        snap({ right: right, line: [6, 7], ok: !still, culprit: still ? c : null,
          note: 'Drop <b>' + o + '</b> from the left edge. ' + (still ? 'Still broken: ' + why(c) + '. Keep shrinking.' : 'The rule holds again, so stop shrinking.') });
      }
      if (right - left + 1 > best) {
        best = right - left + 1; bestWin = [left, right];
        snap({ right: right, line: 9, ok: true, isBest: true, note: 'The window "<b>' + str.slice(left, right + 1) + '</b>" obeys the rule and is ' + best + ' long. That is the longest so far.' });
      }
    }
    snap({ right: n - 1, line: 10, ok: true, fin: true,
      note: 'Done. <b>right</b> moved ' + n + ' times and <b>left</b> moved ' + lm + ' times. Neither ever moved back, so the total is at most 2 × ' + n + ' steps. Longest valid window: <b>' + best + '</b>' + (bestWin ? ' ("' + str.slice(bestWin[0], bestWin[1] + 1) + '").' : '.') });
    return f;
  }

  function draw(fr) {
    var n = str.length;
    tape.set({
      items: str.split(''),
      cls: str.split('').map(function (c, i) {
        if (fr.fin) return fr.bestWin && i >= fr.bestWin[0] && i <= fr.bestWin[1] ? 'done' : 'dim';
        if (fr.right < 0 || i > fr.right) return null;
        if (i < fr.left) return 'dim';
        if (fr.isBest) return 'done';
        if (!fr.ok) return (mode === 'norepeat' ? c === fr.culprit : true) ? 'bad' : 'active';
        return 'active';
      }),
      win: fr.fin ? fr.bestWin : (fr.right >= fr.left && fr.right >= 0 ? [fr.left, fr.right] : null),
      ptrs: fr.fin ? {} : { left: fr.left, right: fr.right }
    });
    letters.forEach(function (c) {
      var have = fr.fin ? 0 : fr.cnt[c];
      blocks[c].forEach(function (g, lv) {
        var on = lv < have;
        g.setAttribute('class', 'g-node p03-blk ' + (on ? (c === fr.culprit ? 's-bad' : fr.isBest ? 's-done' : 's-active') : ''));
        g.style.opacity = on ? 1 : 0;
        g.style.transform = on ? 'none' : 'translateY(-14px)';
      });
      nums[c].textContent = have ? have : '';
      nums[c].setAttribute('y', nums[c].base - have * nums[c].bh - 9);
    });
    var rule = mode === 'norepeat' ? 'no letter twice' : 'at most ' + K + ' different letters';
    pill.className = 'p03-pill' + (fr.ok ? '' : ' no');
    pill.lastChild.textContent = 'Rule: ' + rule + '. ' + (fr.ok ? 'Holds.' : 'Broken.');
    var w = fr.right >= fr.left && fr.right >= 0 ? str.slice(fr.left, fr.right + 1) : '';
    var o = { window: '"' + w + '"', length: w.length };
    if (mode !== 'norepeat') o['different letters'] = fr.distinct + ' of ' + K + ' allowed';
    o.best = fr.best;
    o['left moves'] = fr.lm;
    o['right moves'] = Math.max(0, fr.right + 1) + ' of ' + n;
    vars.set(o);
    code.line(fr.line);
  }

  var inStr = k.input({ label: 'your text (2 to 12 letters)', name: 'Text', value: str, width: 190, on: function (v) {
    v = v.toLowerCase().replace(/[^a-z]/g, '');
    var good = v.length >= 2 && v.length <= 12; inStr.bad(!good);
    if (good) { str = v; inStr.input.value = v; mkFreq(); player.set(build()); }
  }, help: 'The text to scan. Try "aaaa": under No repeats the window never grows past 1, because every new letter breaks the rule and left must catch up.' });
  var inK = k.slider({ label: 'different letters allowed =', name: 'K', min: 1, max: 4, value: K, width: 170, on: function (v) { K = v; player.set(build()); },
    help: 'Shown only for At most K different. Raise K and the window shrinks less often, so the longest window gets longer.' });
  inK.style.display = 'none';
  var seg = k.seg([['norepeat', 'No repeats'], ['kdistinct', 'At most K different']], mode, function (v) {
    mode = v; inK.style.display = v === 'kdistinct' ? '' : 'none'; player.set(build());
  }, { name: 'Rule', help: 'What makes the window invalid. <b>No repeats</b>: a letter count reaches 2. <b>At most K different</b>: more than K letters have a count above 0. The loop is the same: grow right, and move left until the rule holds again.' });
  body.appendChild(k.tools(inStr, seg, inK));
  mkFreq();
  body.appendChild(k.row(
    k.stage(tape.el, k.label('what the window holds right now'), holder, pill),
    k.h('div', code.el, vars.el)));
  body.appendChild(k.legend([['active', 'inside the window'], ['bad', 'breaks the rule'], ['done', 'new longest'], ['', 'not reached yet']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 3. Minimum window substring: a ledger of letters still owed ---------- */
DSA.viz('p03-cover', function (body, k) {
  var S = 'ADOBECBANC', T = 'ABC';
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();
  var holder = k.h('div');
  var rows = {}, tLetters = [], tCount = {};
  var SPARE = 3;

  function mk() {
    rows = {}; tLetters = []; tCount = {};
    T.split('').forEach(function (c) { if (!tCount[c]) { tCount[c] = 0; tLetters.push(c); } tCount[c]++; });
    var H = 14 + tLetters.length * 34;
    var svg = k.s('svg', { viewBox: '0 0 340 ' + H, role: 'img', 'aria-label': 'letters the window still owes' });
    tLetters.forEach(function (c, r) {
      var y = 10 + r * 34, row = { slots: [], spare: [] };
      svg.appendChild(k.s('text', { x: 14, y: y + 13, class: 'g-wt', style: { fontSize: '15px' }, text: c }));
      for (var i = 0; i < tCount[c] + SPARE; i++) {
        var g = k.s('g', { class: 'g-node p03-blk' }, k.s('rect', { x: 34 + i * 25, y: y, width: 21, height: 26, rx: 6 }));
        (i < tCount[c] ? row.slots : row.spare).push(g);
        svg.appendChild(g);
      }
      row.txt = k.s('text', { x: 336, y: y + 13, class: 'g-wt', style: { fontSize: '12.5px', textAnchor: 'end' } });
      svg.appendChild(row.txt);
      rows[c] = row;
    });
    holder.textContent = ''; holder.appendChild(svg);
  }

  function build() {
    var need = {}, required = T.length, left = 0, bestLen = Infinity, bestStart = 0, f = [];
    function nd(c) { return need[c] || 0; }
    T.split('').forEach(function (c) { need[c] = nd(c) + 1; });
    function snap(o) { o.left = left; o.need = k.clone(need); o.required = required; o.best = bestLen === Infinity ? null : [bestStart, bestStart + bestLen - 1]; f.push(o); }
    snap({ right: -1, note: 'Goal: the shortest stretch of <b>' + S + '</b> that contains every letter of <b>' + T + '</b>. The ledger lists what the window still owes: ' + required + ' letter' + (required === 1 ? '' : 's') + ' in total.' });
    for (var right = 0; right < S.length; right++) {
      var c = S[right], inT = !!tCount[c], owed = nd(c) > 0;
      if (owed) required--;
      need[c] = nd(c) - 1;
      snap({ right: right, hot: c,
        note: 'Take <b>' + c + '</b>. ' + (owed ? 'The window owed one, so <b>required</b> drops to ' + required + '.' + (required === 0 ? ' Nothing is owed now: the window covers ' + T + '.' : '')
          : inT ? 'The window already had enough ' + c + ', so this one is a spare. <b>required</b> stays at ' + required + '.'
          : c + ' is not in ' + T + ', so it only rides along. <b>required</b> stays at ' + required + '.') });
      while (required === 0) {
        if (right - left + 1 < bestLen) {
          bestLen = right - left + 1; bestStart = left;
          snap({ right: right, isBest: true, note: 'The window "<b>' + S.slice(left, right + 1) + '</b>" covers ' + T + ' and is ' + bestLen + ' long: the shortest so far. Record it before shrinking.' });
        }
        var o = S[left];
        need[o] = nd(o) + 1;
        var breaks = nd(o) > 0;
        if (breaks) required++;
        left++;
        snap({ right: right, hot: tCount[o] ? o : null, gave: true,
          note: 'Give <b>' + o + '</b> back from the left. ' + (breaks ? 'That was the last ' + o + ' the window needed, so it is owed again: <b>required</b> = ' + required + '. Stop shrinking and grow again.'
            : tCount[o] ? 'It was a spare ' + o + ', so the window still covers ' + T + '. Keep shrinking.'
            : o + ' is not needed, so the window still covers ' + T + '. Keep shrinking.') });
      }
    }
    snap({ right: S.length - 1, fin: true, note: bestLen === Infinity
      ? 'Done. No window ever reached <b>required</b> = 0, so no stretch of ' + S + ' covers ' + T + '. The answer is the empty string.'
      : 'Done. The shortest window that covers ' + T + ' is "<b>' + S.slice(bestStart, bestStart + bestLen) + '</b>". Each letter entered once and left at most once.' });
    return f;
  }

  function draw(fr) {
    tape.set({
      items: S.split(''),
      cls: S.split('').map(function (c, i) {
        if (fr.fin) return fr.best && i >= fr.best[0] && i <= fr.best[1] ? 'done' : 'dim';
        if (fr.right < 0 || i > fr.right) return null;
        if (i < fr.left) return 'dim';
        if (fr.isBest) return 'done';
        return tCount[c] ? 'active' : 'frontier';
      }),
      win: fr.fin ? fr.best : (fr.right >= fr.left && fr.right >= 0 ? [fr.left, fr.right] : null),
      ptrs: fr.fin ? {} : { left: fr.left, right: fr.right }
    });
    tLetters.forEach(function (c) {
      var row = rows[c], nv = fr.need[c], held = Math.min(tCount[c], tCount[c] - nv), spare = Math.max(0, -nv);
      row.slots.forEach(function (g, i) {
        var has = i < held;
        g.setAttribute('class', 'g-node p03-blk ' + (has ? 's-active' : 's-bad'));
        g.firstChild.style.fillOpacity = has ? 1 : 0.16;
        g.firstChild.style.strokeDasharray = has ? '' : '4 3';
      });
      row.spare.forEach(function (g, i) {
        var on = i < spare;
        g.setAttribute('class', 'g-node p03-blk ' + (on ? 's-frontier' : ''));
        g.style.opacity = on ? 1 : 0;
      });
      row.txt.textContent = 'need = ' + (nv < 0 ? '−' + (-nv) : nv) + (spare > SPARE ? '  (+' + spare + ')' : '');
    });
    var w = fr.right >= fr.left && fr.right >= 0 ? S.slice(fr.left, fr.right + 1) : '';
    vars.set({ required: fr.required, window: '"' + w + '"', shortest: fr.best ? '"' + S.slice(fr.best[0], fr.best[1] + 1) + '"' : 'none yet' });
  }

  function field(label, get, set, lo, hi, w, name, help) {
    var f = k.input({ label: label, name: name, help: help, value: get(), width: w, on: function (v) {
      v = v.toUpperCase().replace(/[^A-Z]/g, '');
      var good = v.length >= lo && v.length <= hi; f.bad(!good);
      if (good) { set(v); f.input.value = v; mk(); player.set(build()); }
    } });
    return f;
  }
  body.appendChild(k.tools(
    field('search in s (2 to 12 letters)', function () { return S; }, function (v) { S = v; }, 2, 12, 190, 's',
      'The text to search. The window grows right until it holds every letter of t, then shrinks from the left while it still does.'),
    field('must contain t (1 to 5 letters)', function () { return T; }, function (v) { T = v; }, 1, 5, 150, 't',
      'The letters the window must cover, repeats included. Use a repeat such as AAB and the ledger owes two A\'s, so a window with one A is not enough.')));
  mk();
  body.appendChild(k.row(
    k.stage(tape.el, vars.el),
    k.h('div', k.label('ledger: one row per letter of t'), holder)));
  body.appendChild(k.legend([['active', 'needed letter, held'], ['bad', 'still owed'], ['frontier', 'spare or not needed'], ['done', 'shortest cover']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 4. Sliding window maximum: bars + the deque as its own structure ---------- */
DSA.viz('p03-deque', function (body, k) {
  var nums = [2, 6, 4, 3, 7, 1, 5, 3], K = 3;
  var bars = k.bars({ max: 9, ptrRows: 2 });
  var outT = k.tape({ ptrs: false, name: 'answer: the maximum of each window' });
  var vars = k.vars();
  var SLOT = 48, X0 = 35, Y = 68, WAITX = 306;
  var svg = k.s('svg', { viewBox: '0 0 340 128', role: 'img', 'aria-label': 'the deque', style: { maxWidth: '520px', margin: '0 auto' } });
  svg.appendChild(k.s('rect', { x: 8, y: 36, width: 252, height: 64, rx: 14, fill: 'none', stroke: 'var(--border-strong)', 'stroke-width': 1.6, 'stroke-dasharray': '6 5' }));
  svg.appendChild(k.s('text', { x: 10, y: 22, class: 'g-wt', style: { fontSize: '12.5px', textAnchor: 'start' }, text: 'front: the maximum' }));
  svg.appendChild(k.s('text', { x: 258, y: 22, class: 'g-wt', style: { fontSize: '12.5px', textAnchor: 'end' }, text: 'back: newest' }));
  var arriving = k.s('text', { x: WAITX, y: 116, class: 'g-wt', style: { fontSize: '12.5px' }, text: 'arriving' });
  svg.appendChild(arriving);
  var layer = k.s('g'); svg.appendChild(layer);
  var els = {};

  function build() {
    var n = nums.length, kk = Math.min(K, n), dq = [], out = [], ops = 0, f = [];
    function snap(o) { o.dq = dq.slice(); o.out = out.slice(); o.ops = ops; o.k = kk; f.push(o); }
    snap({ i: -1, note: 'The deque will hold <b>indexes</b>, oldest at the front. Rule: their values always fall from front to back. So the front is always the biggest value still in the window.' });
    for (var i = 0; i < n; i++) {
      var lo = i - kk + 1;
      if (dq.length && dq[0] <= i - kk) {
        snap({ i: i, wait: i, leaving: [dq[0]], how: 'expired',
          note: 'The window is now [' + lo + '..' + i + ']. The front, index ' + dq[0] + ' (value ' + nums[dq[0]] + '), is to the left of it. Remove it from the <b>front</b>.' });
        dq.shift(); ops++;
      }
      var popped = [];
      for (var j = dq.length - 1; j >= 0 && nums[dq[j]] <= nums[i]; j--) popped.push(dq[j]);
      if (popped.length) {
        snap({ i: i, wait: i, leaving: popped, how: 'beaten',
          note: '<b>' + nums[i] + '</b> arrives. At the back, ' + popped.slice().reverse().map(function (p) { return nums[p]; }).join(' and ') + (popped.length > 1 ? ' are' : ' is') + ' no bigger and will leave the window sooner. ' + (popped.length > 1 ? 'They' : 'It') + ' can never be a maximum again, so pop from the <b>back</b>.' });
        dq.length -= popped.length; ops += popped.length;
      }
      var keep = dq.length ? 'The back, ' + nums[dq[dq.length - 1]] + ', is bigger than ' + nums[i] + ', so it stays. ' : '';
      dq.push(i); ops++;
      if (i >= kk - 1) out.push(nums[dq[0]]);
      snap({ i: i, pushed: i, emit: i >= kk - 1,
        note: (popped.length ? '' : keep) + 'Push index ' + i + ' (value <b>' + nums[i] + '</b>) at the back. ' + (i >= kk - 1 ? 'Window [' + lo + '..' + i + '] is complete. Its maximum is the front: <b>' + nums[dq[0]] + '</b>.' : 'The window has only ' + (i + 1) + ' of ' + kk + ' cells, so there is no answer yet.') });
    }
    snap({ i: n - 1, fin: true, note: 'Done. Every index was pushed once and removed at most once: ' + ops + ' deque operations for ' + n + ' numbers, never more than 2 × ' + n + ' = ' + (2 * n) + '.' });
    return f;
  }

  function place(g, x, y, op) { g.style.transform = 'translate(' + x + 'px,' + y + 'px)'; g.style.opacity = op; }
  function draw(fr) {
    var kk = fr.k, lo = fr.i - kk + 1, inDq = {}, leaving = {};
    fr.dq.forEach(function (ix, p) { inDq[ix] = p; });
    (fr.leaving || []).forEach(function (ix) { leaving[ix] = 1; });
    bars.set({
      items: nums,
      cls: nums.map(function (_, ix) {
        if (fr.i < 0) return null;
        if (fr.fin) return 'dim';
        if (ix < lo || ix > fr.i) return 'dim';
        if (leaving[ix]) return 'bad';
        if (ix === fr.wait) return 'active lift';
        if (ix in inDq) return inDq[ix] === 0 && fr.emit ? 'done' : (ix === fr.pushed ? 'active' : 'frontier');
        return null;
      }),
      ptrs: fr.i < 0 || fr.fin ? {} : { start: { at: Math.max(lo, 0), color: 'var(--text-soft)' }, i: fr.i }
    });
    /* the deque itself */
    var want = {};
    fr.dq.forEach(function (ix, p) {
      var st = leaving[ix] ? 'bad' : (p === 0 && fr.emit ? 'done' : ix === fr.pushed ? 'active' : 'frontier');
      var x = X0 + p * SLOT, y = Y;
      if (leaving[ix]) { if (fr.how === 'expired') x -= 14; else y += 22; }
      want[ix] = { x: x, y: y, st: st, op: leaving[ix] ? 0.75 : 1 };
    });
    if (fr.wait != null) want[fr.wait] = { x: WAITX, y: Y, st: 'active', op: 1 };
    arriving.style.opacity = fr.wait != null ? 1 : 0;
    Object.keys(els).forEach(function (ix) { if (!(ix in want)) { els[ix].remove(); delete els[ix]; } });
    Object.keys(want).forEach(function (ix) {
      var w = want[ix], g = els[ix];
      if (!g) {
        g = els[ix] = k.s('g', { class: 'g-node p03-dq' },
          k.s('rect', { x: -21, y: -24, width: 42, height: 48, rx: 10 }),
          k.s('text', { y: -8, style: { fontSize: '16px' }, text: nums[ix] }),
          k.s('text', { y: 12, style: { fontSize: '12px', fontWeight: 500 }, text: 'i=' + ix }));
        place(g, WAITX, Y, 1);
        layer.appendChild(g);
        g.getBoundingClientRect();
      }
      g.setAttribute('class', 'g-node p03-dq s-' + w.st);
      place(g, w.x, w.y, w.op);
    });
    var wAll = nums.length - kk + 1, items = [];
    for (var j = 0; j < wAll; j++) items.push({ id: 'o' + j, label: j < fr.out.length ? fr.out[j] : '' });
    outT.set({ items: items, cls: items.map(function (_, j) { return j >= fr.out.length ? 'dim' : (j === fr.out.length - 1 && fr.emit ? 'done' : null); }) });
    vars.set({
      window: fr.i < 0 ? 'not started' : '[' + Math.max(lo, 0) + '..' + fr.i + ']',
      'deque values': fr.dq.length ? fr.dq.map(function (ix) { return nums[ix]; }).join(' > ') : 'empty',
      'deque operations': fr.ops + ' (limit ' + 2 * nums.length + ')'
    });
  }

  var inNums = k.input({ label: 'numbers (3 to 10, each 1 to 9)', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 3, maxLen: 10 }); inNums.bad(!a);
    if (a) { nums = a; Object.keys(els).forEach(function (ix) { els[ix].remove(); delete els[ix]; }); player.set(build()); }
  }, name: 'Numbers', help: 'The array. A falling list such as 9 8 7 6 5 keeps every value in the deque, because each could still be a future maximum. A rising list keeps only one, because each new value beats all the older ones.' });
  var inK = k.slider({ label: 'window size k =', name: 'k', min: 2, max: 5, value: K, on: function (v) { K = v; player.set(build()); },
    help: 'How many numbers each window holds. A bigger k lets a large value stay at the front of the deque for longer before it ages out on the left.' });
  body.appendChild(k.tools(inNums, inK));
  body.appendChild(k.stage(bars.el, k.label('the deque (candidates for the maximum)'), svg));
  body.appendChild(outT.el);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'arriving value'], ['frontier', 'waiting in the deque'], ['done', 'maximum of this window'], ['bad', 'being removed'], ['', 'in the window, already beaten']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. exactly k = atMost(k) - atMost(k-1), on the triangle of all subarrays ---------- */
DSA.viz('p03-atmost', function (body, k) {
  var nums = [1, 2, 1, 2, 3], K = 2;
  var tape = k.tape({ ptrRows: 2, name: 'nums' });
  var vars = k.vars();
  var holder = k.h('div'), grid = null, D = [];

  function mk() {
    var n = nums.length; D = [];
    for (var r = 0; r < n; r++) {
      D.push([]); var seen = {}, d = 0;
      for (var c = 0; c < n; c++) {
        if (c < r) { D[r].push(null); continue; }
        if (!seen[nums[c]]) { seen[nums[c]] = 1; d++; }
        D[r].push(d);
      }
    }
    var heads = nums.map(function (_, i) { return String(i); });
    grid = k.grid({ rows: n, cols: n, rowHead: heads, colHead: heads, corner: 'start ↓  end →' });
    holder.textContent = ''; holder.appendChild(grid.el);
  }

  function build() {
    var n = nums.length, f = [], totals = {};
    f.push({ pass: 0, counted: {}, totals: {}, note: 'Each cell is one subarray: the row is where it starts, the column is where it ends. The number in it is how many <b>different values</b> that subarray holds. You want to count the cells that say exactly <b>' + K + '</b>.' });
    [K, K - 1].forEach(function (lim, pi) {
      var name = 'atMost(' + lim + ')', counted = {}, res = 0, left = 0, cnt = {}, d = 0;
      if (lim === 0) {
        totals[name] = 0;
        f.push({ pass: pi + 1, lim: lim, counted: {}, totals: k.clone(totals), note: '<b>atMost(0)</b> is 0, because every subarray holds at least one value.' });
        return;
      }
      for (var right = 0; right < n; right++) {
        var v = nums[right];
        if (!cnt[v]) { cnt[v] = 0; d++; }
        cnt[v]++;
        var moved = 0;
        while (d > lim) { var o = nums[left++]; if (--cnt[o] === 0) d--; moved++; }
        for (var r = left; r <= right; r++) counted[r + ',' + right] = 1;
        var add = right - left + 1; res += add;
        totals[name] = res;
        f.push({ pass: pi + 1, lim: lim, left: left, right: right, counted: k.clone(counted), totals: k.clone(totals),
          note: '<b>' + name + '</b>, subarrays that end at index ' + right + '. ' + (moved ? 'The window had more than ' + lim + ' different value' + (lim === 1 ? '' : 's') + ', so left moved up to ' + left + '. ' : '') +
            'The window is [' + left + '..' + right + ']. Every start from ' + left + ' to ' + right + ' works, so add ' + right + ' − ' + left + ' + 1 = <b>' + add + '</b>. Running total: ' + res + '.' });
      }
    });
    var a = totals['atMost(' + K + ')'], b = totals['atMost(' + (K - 1) + ')'];
    f.push({ pass: 3, counted: {}, totals: k.clone(totals), fin: true,
      note: 'Subtract: ' + a + ' − ' + b + ' = <b>' + (a - b) + '</b>. The green cells are the subarrays with exactly ' + K + ' different value' + (K === 1 ? '' : 's') + '. The faded ones were counted by both passes, so they cancel out.' });
    return f;
  }

  function draw(fr) {
    var active = fr.right != null;
    tape.set({ items: nums, cls: nums.map(function (_, i) { return active ? (i >= fr.left && i <= fr.right ? 'active' : 'dim') : null; }),
      win: active ? [fr.left, fr.right] : null, ptrs: active ? { left: fr.left, right: fr.right } : {} });
    grid.set({ v: D, cls: function (r, c) {
      if (c < r) return null;
      if (fr.fin) return D[r][c] === K ? 'done' : (D[r][c] < K ? 'dim' : null);
      if (active && c === fr.right) return r >= fr.left ? 'active' : 'bad';
      if (fr.counted[r + ',' + c]) return fr.pass === 1 ? 'frontier' : 'compare';
      return null;
    } });
    var o = {};
    o['atMost(' + K + ')'] = fr.totals['atMost(' + K + ')'] == null ? '–' : fr.totals['atMost(' + K + ')'];
    o['atMost(' + (K - 1) + ')'] = fr.totals['atMost(' + (K - 1) + ')'] == null ? '–' : fr.totals['atMost(' + (K - 1) + ')'];
    o['exactly ' + K] = fr.fin ? fr.totals['atMost(' + K + ')'] - fr.totals['atMost(' + (K - 1) + ')'] : '?';
    vars.set(o);
  }

  var inNums = k.input({ label: 'numbers (3 to 7, each 1 to 9)', name: 'Numbers', value: nums.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 3, maxLen: 7 }); inNums.bad(!a); if (a) { nums = a; mk(); player.set(build()); }
  }, help: 'The array. Each cell of the triangle is one subarray, so 7 numbers give 28 cells.' });
  var inK = k.slider({ label: 'exactly k different values, k =', name: 'k', min: 1, max: 4, value: K, width: 190, on: function (v) { K = v; player.set(build()); },
    help: 'How many different values a subarray must have. The answer is the cells counted by atMost(k) minus those counted by atMost(k − 1), because a window can count "at most" easily but not "exactly".' });
  body.appendChild(k.tools(inNums, inK));
  mk();
  body.appendChild(k.stage(tape.el, holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'counted in this step'], ['bad', 'too many different values'], ['frontier', 'counted by atMost(k)'], ['compare', 'counted by atMost(k−1)'], ['done', 'exactly k']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 6. Stream windows: tumbling, hopping, session ---------- */
DSA.viz('p03-stream', function (body, k) {
  var T = 24, AX0 = 16, AXW = 308, type = 'tumbling', size = 6, hop = 2, gap = 2, seed = 5, events = [], sel = 4;   /* size and hop are fixed: 6 s windows, a new hopping window every 2 s */
  var svg = k.s('svg', { viewBox: '0 0 340 120', role: 'img', 'aria-label': 'events on a timeline and the windows that hold them', style: { maxWidth: '600px', margin: '0 auto' } });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  function X(t) { return AX0 + t / T * AXW; }
  function fmt(t) { return (Math.round(t * 10) / 10) + ' s'; }
  function gen() {
    var rnd = k.rng(seed), t = 0.4 + rnd() * 1.5; events = [];
    while (t < T - 0.5 && events.length < 16) { events.push(Math.round(t * 10) / 10); t += rnd() < 0.3 ? 2.6 + rnd() * 3.2 : 0.4 + rnd() * 1.1; }
    sel = Math.min(sel, events.length - 1);
  }
  function windows() {
    var ws = [], lanes = 1, j, s0;
    if (type === 'tumbling') {
      for (j = 0; j * size < T; j++) ws.push({ a: j * size, b: (j + 1) * size, lane: 0 });
    } else if (type === 'hopping') {
      lanes = Math.ceil(size / hop);
      for (j = -(lanes - 1); j * hop < T; j++) { s0 = j * hop; ws.push({ a: s0, b: s0 + size, lane: ((j % lanes) + lanes) % lanes }); }
    } else {
      var start = null, last = null;
      events.forEach(function (t) {
        if (start == null) { start = last = t; return; }
        if (t - last < gap) { last = t; return; }
        ws.push({ a: start, b: last + gap, lane: 0, session: true }); start = last = t;
      });
      if (start != null) ws.push({ a: start, b: last + gap, lane: 0, session: true });
    }
    ws.forEach(function (w) { w.n = events.filter(function (t) { return t >= w.a && t < w.b; }).length; });
    return { ws: ws, lanes: lanes };
  }
  function render() {
    var R = windows(), ws = R.ws, LH = 24, top = 62, H = top + R.lanes * LH + 8, te = events[sel];
    svg.setAttribute('viewBox', '0 0 340 ' + H);
    svg.textContent = '';
    svg.appendChild(k.s('line', { x1: AX0, x2: AX0 + AXW, y1: 34, y2: 34, class: 'g-edge' }));
    for (var s = 0; s <= T; s += 4) {
      svg.appendChild(k.s('line', { x1: X(s), x2: X(s), y1: 30, y2: 38, class: 'g-edge' }));
      svg.appendChild(k.s('text', { x: X(s), y: 49, class: 'g-wt', style: { fontSize: '12px' }, text: s + 's' }));
    }
    svg.appendChild(k.s('line', { x1: X(te), x2: X(te), y1: 22, y2: H - 4, class: 'g-edge s-active', 'stroke-dasharray': '4 4', style: { strokeWidth: 1.6 } }));
    var mine = [];
    ws.forEach(function (w) {
      var a = Math.max(0, w.a), b = Math.min(T, w.b), has = te >= w.a && te < w.b;
      if (b <= a) return;
      if (has) mine.push(w);
      var x = X(a) + 1.5, wd = Math.max(8, X(b) - X(a) - 3), y = top + w.lane * LH;
      var g = k.s('g', { class: 'g-node ' + (has ? 's-active' : w.n ? 's-frontier' : '') },
        k.s('rect', { x: x, y: y, width: wd, height: LH - 5, rx: 7, style: w.n ? null : { fillOpacity: 0.25, strokeDasharray: '4 3' } }),
        wd >= 16 && w.n ? k.s('text', { x: x + wd / 2, y: y + (LH - 5) / 2, style: { fontSize: '12.5px' }, text: w.n }) : null);
      svg.appendChild(g);
    });
    events.forEach(function (t, i) {
      var on = i === sel;
      var g = k.s('g', { class: 'p03-ev', onclick: function () { sel = i; render(); } },
        k.s('circle', { cx: X(t), cy: 20, r: 12, fill: 'transparent' }),
        k.s('circle', { cx: X(t), cy: 20, r: on ? 7 : 5, fill: on ? 'var(--v-active)' : 'var(--v-compare)', stroke: 'var(--v-stage)', 'stroke-width': 1.5 }));
      svg.appendChild(g);
    });
    function span(w) { return '[' + fmt(w.a).replace(' s', '') + ', ' + fmt(w.b).replace(' s', '') + ')'; }
    var live = ws.filter(function (w) { return w.n > 0; }).length, msg;
    if (type === 'tumbling') msg = '<b>Tumbling</b> windows are ' + size + ' s long and sit end to end: no overlap, no gap. The event at ' + fmt(te) + ' lands in exactly one window, ' + span(mine[0]) + ', which holds ' + mine[0].n + ' event' + (mine[0].n === 1 ? '' : 's') + '.';
    else if (type === 'hopping') msg = '<b>Hopping</b> windows are ' + size + ' s long and a new one starts every ' + hop + ' s' + (hop < size ? ', so they overlap' : ', which makes them tumbling windows') + '. The event at ' + fmt(te) + ' is counted in <b>' + mine.length + '</b> window' + (mine.length === 1 ? '' : 's') + ': ' + mine.map(span).join(', ') + '.';
    else msg = '<b>Session</b> windows have no fixed size. A session stays open while the next event comes less than ' + gap + ' s after the last one. The event at ' + fmt(te) + ' is in a session of ' + mine[0].n + ' event' + (mine[0].n === 1 ? '' : 's') + ' that closes at ' + fmt(mine[0].b) + '.';
    out.firstChild.innerHTML = msg;
    vars.set({ events: events.length, 'windows that hold data': live, 'windows per event': type === 'hopping' ? 'up to ' + Math.ceil(size / hop) : 1 });
  }
  var sGap = k.slider({ label: 'quiet gap that ends a session', name: 'Quiet gap', min: 1, max: 4, step: 0.5, value: gap, fmt: function (v) { return v + ' s'; }, width: 170, on: function (v) { gap = v; render(); },
    help: 'Shown only for Session. A session closes when no event arrives for this long. Raise it and nearby sessions join into fewer, longer ones. Lower it and they split, because shorter pauses now count as the end.' });
  function show() { sGap.style.display = type === 'session' ? '' : 'none'; }
  var seg = k.seg([['tumbling', 'Tumbling'], ['hopping', 'Hopping'], ['session', 'Session']], type, function (v) { type = v; show(); render(); }, { name: 'Window type',
    help: '<b>Tumbling</b>: 6 s windows end to end, so each event is counted once. <b>Hopping</b>: 6 s windows that start every 2 s, so they overlap and each event is counted in 3 of them. <b>Session</b>: no fixed size; a window lasts as long as events keep arriving close together.' });
  body.appendChild(k.tools(seg, sGap));
  var evRow = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    k.button('◀ event', function () { sel = (sel - 1 + events.length) % events.length; render(); }),
    k.button('event ▶', function () { sel = (sel + 1) % events.length; render(); }));
  k.explain('Event buttons', 'Pick the previous or next event (or tap a dot). The windows that count the chosen event light up, so you can see whether it is counted once or several times.', evRow);
  body.appendChild(k.tools(evRow));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(k.legend([['compare', 'event'], ['active', 'chosen event and its windows'], ['frontier', 'other windows with events'], ['', 'empty window (never created)']]));
  gen(); show(); render();
});
