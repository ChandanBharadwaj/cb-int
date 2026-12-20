/* Widgets for pages/07-binary-search.html
   p07-guess     guess-the-number game: the reader plays, the picture shows the range halving
   p07-classic   the classic search on a tape with lo / mid / hi, against a linear scan
   p07-overflow  the (lo + hi) / 2 bug on a 32-bit number line, with sliders
   p07-boundary  the false...true picture: first index where a yes/no question turns true
   p07-rotated   a rotated sorted array as two rising ramps; which half is sorted
   p07-answer    binary search on the answer: ship capacity, packages packed into days      */

(function () {
  if (document.getElementById('p07-style')) return;
  var st = document.createElement('style');
  st.id = 'p07-style';
  st.textContent =
    '.p07-meter{margin:10px 0 0}' +
    '.p07-meter .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
    '.p07-meter .row b{color:var(--text)}' +
    '.p07-meter .track{height:12px;border-radius:99px;background:var(--v-idle);overflow:hidden}' +
    '.p07-meter .track i{display:block;height:100%;width:0;border-radius:99px;transition:width .35s ease}' +
    '.p07-pill{display:inline-flex;align-items:center;gap:8px;font:650 .86rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--v-done);border-radius:99px;padding:4px 12px;margin:10px 0 2px;max-width:100%}' +
    '.p07-pill i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p07-pill.no{border-color:var(--v-bad)}.p07-pill.no i{background:var(--v-bad)}' +
    '.p07-t{font:650 12px var(--mono);fill:var(--text-soft)}' +
    '.p07-t.strong{fill:var(--text)}' +
    '.p07-blk{transition:transform .45s cubic-bezier(.3,1.1,.4,1)}' +
    '.p07-w{transition:x .3s,width .3s,opacity .3s,transform .3s}' +
    '.p07-cell{cursor:pointer}' +
    '@media (prefers-reduced-motion: reduce){.p07-meter .track i,.p07-blk,.p07-w{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Guess the number: every answer throws away part of the range ---------- */
DSA.viz('p07-guess', function (body, k) {
  var N = 100, rnd = k.rng(11), secret, lo, hi, rows, used, done;
  var holder = k.h('div'), vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function bound(n) { var b = 0; while (n > 0) { n = Math.floor(n / 2); b++; } return b; }
  function say(t) { note.firstChild.innerHTML = t; }

  function newGame() {
    secret = 1 + Math.floor(rnd() * N); lo = 1; hi = N; used = 0; done = false;
    rows = [{ lo: 1, hi: N }];
    say('I picked a whole number from 1 to ' + N + '. Type a guess. I only answer "too low", "too high" or "yes". Halving the range never needs more than <b>' + bound(N) + '</b> guesses.');
    field.input.value = ''; field.bad(false);
    render();
  }
  function guess(g) {
    if (done) { say('You already found it. Press <b>New number</b> to play again.'); return; }
    var before = hi - lo + 1, inside = g >= lo && g <= hi, mid = lo + Math.floor((hi - lo) / 2);
    used++;
    if (g === secret) {
      done = true; lo = hi = g; rows.push({ g: g, v: 'yes', lo: g, hi: g });
      var b = bound(N);
      say('<b>' + g + '</b> is correct, found in ' + used + ' guess' + (used === 1 ? '' : 'es') + '. ' +
        (used <= b ? 'Guessing the middle every time is guaranteed to finish within ' + b + ' for a range of ' + N + ', however unlucky you are.'
                   : 'Guessing the middle every time would have needed at most ' + b + '. Try again and always pick the middle.'));
      render(); return;
    }
    var v = g < secret ? 'low' : 'high';
    if (v === 'low') lo = Math.max(lo, g + 1); else hi = Math.min(hi, g - 1);
    rows.push({ g: g, v: v, lo: lo, hi: hi });
    var after = hi - lo + 1, worst = Math.floor(before / 2);
    var t = '<b>' + g + '</b> is too ' + v + '. ';
    if (!inside) t += 'That number was already ruled out, so the guess removed nothing. ' + after + ' numbers are still possible.';
    else if (after > worst) t += after + ' of ' + before + ' numbers are still possible. The middle, ' + mid + ', would have left at most ' + worst + '.';
    else t += 'That removed ' + (before - after) + ' of the ' + before + ' numbers that were left: at least half. ' + after + (after === 1 ? ' is' : ' are') + ' still possible.';
    say(t);
    render();
  }
  function render() {
    var b = bound(N), show = rows.length > 24 ? [rows[0]].concat(rows.slice(-23)) : rows;
    var count = Math.max(b + 1, show.length), H = 12 + count * 20;
    var svg = k.s('svg', { viewBox: '0 0 340 ' + H, style: { maxWidth: '520px' }, role: 'img', 'aria-label': 'the range of numbers that are still possible after each guess' });
    var X0 = 86, WB = 156;
    for (var i = 0; i < count; i++) {
      var y = 8 + i * 20, r = show[i];
      svg.appendChild(k.s('rect', { x: X0, y: y, width: WB, height: 12, rx: 6, fill: 'var(--v-idle)', opacity: r ? 0.75 : 0.3 }));
      if (!r) continue;
      var last = i === show.length - 1;
      var x = X0 + (r.lo - 1) / N * WB, w = Math.max(3, (r.hi - r.lo + 1) / N * WB);
      if (r.hi >= r.lo) svg.appendChild(k.s('rect', { x: Math.min(x, X0 + WB - w), y: y, width: w, height: 12, rx: Math.min(6, w / 2),
        fill: r.v === 'yes' ? 'var(--v-done)' : last ? 'var(--v-active)' : 'var(--v-frontier)', opacity: last ? 1 : 0.6 }));
      if (r.g != null && r.v !== 'yes') {
        var gx = X0 + k.clamp((r.g - 0.5) / N, 0, 1) * WB;
        svg.appendChild(k.s('circle', { cx: gx, cy: y + 6, r: 3.6, fill: 'var(--v-compare)', stroke: 'var(--v-stage)', 'stroke-width': 1.2 }));
      }
      svg.appendChild(k.s('text', { x: 2, y: y + 10, class: 'p07-t' + (last ? ' strong' : ''), text: r.g == null ? 'start' : r.g + (r.v === 'yes' ? ' yes' : ' ' + r.v) }));
      svg.appendChild(k.s('text', { x: X0 + WB + 8, y: y + 10, class: 'p07-t' + (last ? ' strong' : ''), text: r.v === 'yes' ? 'found' : (r.hi - r.lo + 1) + ' left' }));
    }
    holder.textContent = ''; holder.appendChild(svg);
    vars.set({ 'guesses used': used, 'numbers still possible': done ? 1 : hi - lo + 1, 'halving needs at most': b });
  }
  function submit() {
    var a = k.ints(field.input.value, { min: 1, max: N, maxLen: 1 });
    field.bad(!a);
    if (!a) { say('Type one whole number from 1 to ' + N + '.'); return; }
    guess(a[0]); field.input.value = '';
  }
  var seg = k.seg([[15, '1 to 15'], [100, '1 to 100'], [1000, '1 to 1000'], [1000000, '1 to 1 million']], N, function (v) {
    N = v; field.input.placeholder = '1 to ' + N; newGame();
  }, { name: 'Range', help: 'How many numbers the secret can be. The range grows from 15 to 1 million, yet <b>halving needs at most</b> grows only from 4 to 20 guesses, because 20 halvings shrink 1 million to 1.' });
  var field = k.input({ label: 'your guess', name: 'Your guess', width: 110, placeholder: '1 to 100', on: function () { if (field.input.value.trim()) submit(); },
    help: 'Type a number and press Enter or Guess. A new row shows the numbers still possible. Guess near the middle of the coloured bar and the bar halves; guess near an end and you usually remove only a few numbers.' });
  var guessRow = k.tools(field,
    k.button('Guess', submit, 'primary'),
    k.button('Guess the middle for me', function () { if (!done) guess(lo + Math.floor((hi - lo) / 2)); else guess(0); }),
    k.button('New number', newGame));
  k.explain('Guess buttons', '<b>Guess the middle for me</b> plays the binary search move: it guesses the middle of what is left, so every answer removes at least half. <b>New number</b> picks a new secret in the same range.', guessRow);
  body.appendChild(k.tools(seg));
  body.appendChild(guessRow);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'numbers still possible'], ['frontier', 'possible after earlier guesses'], ['compare', 'where the guess landed'], ['done', 'found']]));
  body.appendChild(note);
  newGame();
});

/* ---------- 2. The classic search, next to a left-to-right scan ---------- */
DSA.viz('p07-classic', function (body, k) {
  var nums = [3, 7, 11, 15, 19, 24, 31, 42, 56, 68], target = 31;
  var tape = k.tape({ ptrRows: 3 });
  var vars = k.vars();
  var code = k.code([
    'int lo = 0, hi = n - 1;',
    'while (lo <= hi) {',
    '    int mid = lo + (hi - lo) / 2;',
    '    if (a[mid] == target) return mid;',
    '    if (a[mid] < target) lo = mid + 1;',
    '    else                 hi = mid - 1;',
    '}',
    'return -1;'
  ].join('\n'));
  function meterRow(label, color) {
    var val = k.h('b'), bar = k.h('i', { style: { background: color } });
    return { el: k.h('div', { class: 'p07-meter' }, k.h('div', { class: 'row' }, k.h('span', { text: label }), val), k.h('div', { class: 'track' }, bar)), bar: bar, txt: val };
  }
  var mLin = meterRow('scan from the left', 'var(--v-bad)');
  var mBin = meterRow('binary search', 'var(--v-done)');

  function build() {
    var n = nums.length, f = [], lo = 0, hi = n - 1, probes = 0;
    var at = nums.indexOf(target), linear = at >= 0 ? at + 1 : n;
    function snap(o) { o.lo = lo; o.hi = hi; o.probes = probes; o.linear = linear; f.push(o); }
    snap({ line: 1, note: 'Looking for <b>' + target + '</b>. The range from <b>lo</b> to <b>hi</b> is every cell that could still hold it. At the start that is all ' + n + ' cells.' });
    while (lo <= hi) {
      var mid = lo + Math.floor((hi - lo) / 2), v = nums[mid], size = hi - lo + 1;
      probes++;
      snap({ line: 3, mid: mid, note: 'The range is index ' + lo + ' to ' + hi + ' (' + size + ' cell' + (size === 1 ? '' : 's') + '). Its middle is ' + lo + ' + (' + hi + ' − ' + lo + ') / 2 = <b>' + mid + '</b>. Read that one cell: it holds ' + v + '.' });
      if (v === target) {
        snap({ line: 4, mid: mid, found: mid, note: '<b>' + v + '</b> is the target. Found at index ' + mid + ' after reading ' + probes + ' cell' + (probes === 1 ? '' : 's') + '. A scan from the left reads ' + linear + '.' });
        return f;
      }
      if (v < target) {
        var oldLo = lo; lo = mid + 1;
        snap({ line: 5, note: v + ' is smaller than ' + target + '. The array is sorted, so index ' + oldLo + ' to ' + mid + ' all hold values that are too small. Drop those ' + (mid - oldLo + 1) + ' cells at once: lo = ' + mid + ' + 1 = ' + lo + '.' });
      } else {
        var oldHi = hi; hi = mid - 1;
        snap({ line: 6, note: v + ' is larger than ' + target + '. The array is sorted, so index ' + mid + ' to ' + oldHi + ' all hold values that are too large. Drop those ' + (oldHi - mid + 1) + ' cells at once: hi = ' + mid + ' − 1 = ' + hi + '.' });
      }
    }
    snap({ line: 8, none: true, note: 'lo (' + lo + ') has passed hi (' + hi + '), so no cell is left that could hold <b>' + target + '</b>. It is not in the array. That took ' + probes + ' reads. A scan from the left reads all ' + n + ' cells to be sure.' });
    return f;
  }
  function draw(fr) {
    var n = nums.length;
    tape.set({
      items: nums,
      cls: nums.map(function (_, i) {
        if (fr.found === i) return 'done';
        if (i < fr.lo || i > fr.hi) return 'dim';
        return i === fr.mid ? 'compare' : null;
      }),
      win: fr.lo <= fr.hi ? [fr.lo, fr.hi] : null,
      ptrs: fr.mid != null ? { lo: fr.lo, hi: fr.hi, mid: { at: fr.mid, color: 'var(--v-compare)' } } : { lo: fr.lo, hi: fr.hi }
    });
    var scale = 100 / n;
    mLin.bar.style.width = (fr.linear * scale) + '%'; mLin.txt.textContent = fr.linear + ' cells read';
    mBin.bar.style.width = (fr.probes * scale) + '%'; mBin.txt.textContent = fr.probes + ' cells read';
    vars.set({ target: target, lo: fr.lo, hi: fr.hi, 'cells left': Math.max(0, fr.hi - fr.lo + 1) });
    code.line(fr.line);
  }
  var inNums = k.input({ label: 'numbers (3 to 12, each 0 to 99; sorted for you)', name: 'Numbers', value: nums.join(' '), width: 250,
    help: 'The sorted array to search (your numbers are sorted for you). Type 12 numbers and binary search still reads at most 4 cells, while the linear scan may read all 12, because each read halves what is left.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, minLen: 3, maxLen: 12 }); inNums.bad(!a);
    if (a) { a.sort(function (x, y) { return x - y; }); nums = a; inNums.input.value = a.join(' '); player.set(build()); }
  } });
  var inT = k.input({ label: 'target', name: 'Target', value: target, width: 80,
    help: 'The value to find. Pick one that is missing and watch lo pass hi: the loop ends with nothing left to check. Pick the first or last value to see the search walk to an end.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, maxLen: 1 }); inT.bad(!a); if (a) { target = a[0]; player.set(build()); }
  } });
  body.appendChild(k.tools(inNums, inT));
  body.appendChild(k.split(k.h('div', k.stage(tape.el), mLin.el, mBin.el, vars.el), code.el));
  body.appendChild(k.legend([['compare', 'the one cell being read'], ['dim', 'ruled out'], ['done', 'found']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 3. The midpoint overflow on a 32-bit number line ---------- */
DSA.viz('p07-overflow', function (body, k) {
  var MAX = 2147483647, P31 = 2147483648, P32 = 4294967296;
  var e = 31, pct = 75;
  var svg = k.s('svg', { viewBox: '0 0 340 172', style: { maxWidth: '560px' }, role: 'img', 'aria-label': 'where lo plus hi lands compared with the largest int' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function fmt(n) { return (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function len(x) { return x >= 31 ? MAX : Math.pow(2, x); }
  function X(v) { return 20 + (v + P31) / (3 * P31) * 300; }
  function txt(x, y, t, anchor, cls) { return k.s('text', { style: /[³²]/.test(t) ? { fontFamily: 'var(--sans)' } : null, x: x, y: y, class: 'p07-t' + (cls ? ' ' + cls : ''), 'text-anchor': anchor || 'middle', text: t }); }
  function dot(x, y, color) { return k.s('circle', { cx: x, cy: y, r: 5.5, fill: color, stroke: 'var(--v-stage)', 'stroke-width': 1.5 }); }

  function render() {
    var n = len(e), hi = n - 1, lo = Math.floor(hi * pct / 100), sum = lo + hi;
    var stored = sum | 0, over = sum > MAX;
    var badMid = Math.trunc(stored / 2), safe = lo + Math.floor((hi - lo) / 2);
    svg.textContent = '';
    var zx = [X(-P31), X(0), X(P31), X(P32)];
    svg.appendChild(k.s('rect', { x: zx[0], y: 24, width: zx[1] - zx[0], height: 126, rx: 8, fill: 'var(--v-bad)', opacity: 0.13 }));
    svg.appendChild(k.s('rect', { x: zx[1], y: 24, width: zx[2] - zx[1], height: 126, rx: 8, fill: 'var(--v-done)', opacity: 0.14 }));
    svg.appendChild(k.s('rect', { x: zx[2], y: 24, width: zx[3] - zx[2], height: 126, rx: 8, fill: 'none', stroke: 'var(--border-strong)', 'stroke-dasharray': '5 5' }));
    svg.appendChild(txt((zx[0] + zx[1]) / 2, 15, 'negative'));
    svg.appendChild(txt((zx[1] + zx[2]) / 2, 15, 'valid index'));
    svg.appendChild(txt((zx[2] + zx[3]) / 2, 15, 'too big'));
    svg.appendChild(txt(zx[0], 166, '−2³¹', 'start'));
    svg.appendChild(txt(zx[1], 166, '0'));
    svg.appendChild(txt(zx[2], 166, '2³¹'));
    svg.appendChild(txt(zx[3], 166, '2³²', 'end'));
    /* lane 1: lo and hi */
    var xl = X(lo), xh = X(hi);
    svg.appendChild(k.s('line', { x1: xl, x2: xh, y1: 44, y2: 44, stroke: 'var(--text-soft)', 'stroke-width': 2 }));
    svg.appendChild(dot(xl, 44, 'var(--text)')); svg.appendChild(dot(xh, 44, 'var(--text)'));
    svg.appendChild(txt(xl - 9, 48, 'lo', 'end', 'strong')); svg.appendChild(txt(xh + 9, 48, 'hi', 'start', 'strong'));
    /* lane 2: the true sum, and what a 32-bit int keeps of it */
    var xs = X(sum), xw = X(stored);
    if (over) {
      svg.appendChild(k.s('path', { d: 'M' + (xs - 7) + ',82 L' + (xw + 9) + ',82', stroke: 'var(--v-bad)', 'stroke-width': 2, 'stroke-dasharray': '6 5', fill: 'none' }));
      svg.appendChild(k.s('path', { d: 'M' + (xw + 8) + ',82 l9,-5 v10 z', fill: 'var(--v-bad)' }));
      svg.appendChild(dot(xw, 82, 'var(--v-bad)'));
      svg.appendChild(txt(k.clamp(xw, 54, 286), 70, 'what int keeps', 'middle', 'strong'));
    }
    svg.appendChild(dot(xs, 82, 'var(--v-compare)'));
    svg.appendChild(txt(k.clamp(xs, 28, 312), 70, 'lo + hi', 'middle', 'strong'));
    /* lane 3: the two midpoints */
    var xm = X(safe);
    if (over) {
      var xb = X(badMid);
      svg.appendChild(dot(xb, 118, 'var(--v-bad)'));
      svg.appendChild(txt(k.clamp(xb, 36, 304), 106, '(lo+hi)/2', 'middle', 'strong'));
      svg.appendChild(dot(xm, 118, 'var(--v-done)'));
      svg.appendChild(txt(k.clamp(xm, 46, 294), 138, 'lo+(hi−lo)/2', 'middle', 'strong'));
    } else {
      svg.appendChild(dot(xm, 118, 'var(--v-done)'));
      svg.appendChild(txt(k.clamp(xm, 68, 272), 138, 'both formulas: mid', 'middle', 'strong'));
    }
    vars.set({ lo: fmt(lo), hi: fmt(hi), 'lo + hi': fmt(sum), 'int keeps': fmt(stored), '(lo + hi) / 2': fmt(badMid), 'lo + (hi − lo) / 2': fmt(safe), '(lo + hi) >>> 1': fmt(stored >>> 1) });
    note.firstChild.innerHTML = over
      ? 'lo + hi is ' + fmt(sum) + ', but the largest int is ' + fmt(MAX) + '. The sum does not fit, so Java keeps only the low 32 bits: <b>' + fmt(stored) + '</b>. Half of that is a negative index, and <code>a[mid]</code> throws ArrayIndexOutOfBoundsException. The safe formula never adds two big numbers, so it gives <b>' + fmt(safe) + '</b>.'
      : 'lo + hi is ' + fmt(sum) + ', which fits in an int (largest: ' + fmt(MAX) + '). Both formulas give <b>' + fmt(safe) + '</b>. The bug only shows once lo + hi passes ' + fmt(MAX) + ', so tests on small arrays never catch it.';
  }
  body.appendChild(k.tools(
    k.slider({ label: 'array length', name: 'Array length', min: 20, max: 31, value: e, width: 180, fmt: function (v) { return fmt(len(v)); }, on: function (v) { e = v; render(); },
      help: 'How many cells the array has; hi is the last index. Shrink it below about a billion and the red dots vanish: lo + hi can no longer pass the largest int, 2,147,483,647, so both formulas agree.' }),
    k.slider({ label: 'lo has reached', name: 'lo has reached', min: 0, max: 99, value: pct, width: 160, fmt: function (v) { return v + '% of the way'; }, on: function (v) { pct = v; render(); },
      help: 'How far lo has moved towards hi, as the search narrows to the right. Raise it and lo + hi grows; once it passes the largest int it wraps round to a negative number, and (lo + hi) / 2 becomes a negative index.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  render();
});

/* ---------- 4. The false...true picture: find the first true ---------- */
DSA.viz('p07-boundary', function (body, k) {
  var nums = [1, 3, 3, 5, 5, 5, 8, 9], x = 5, mode = 'ge';
  var top = k.tape({ ptrs: false });
  var bot = k.tape({ index: false, ptrRows: 2 });
  var lblTop = k.label(''), lblBot = k.label('');
  var vars = k.vars();
  var code = k.code([
    'int lo = 0, hi = n;   // n = "none"',
    'while (lo < hi) {',
    '    int mid = lo + (hi - lo) / 2;',
    '    if (p(mid)) hi = mid;      // keep mid',
    '    else        lo = mid + 1;  // drop mid',
    '}',
    'return lo;            // first true'
  ].join('\n'));
  function op() { return mode === 'ge' ? '≥' : '>'; }
  function p(i) { return mode === 'ge' ? nums[i] >= x : nums[i] > x; }

  function build() {
    var n = nums.length, f = [], lo = 0, hi = n, reads = 0;
    function snap(o) { o.lo = lo; o.hi = hi; o.reads = reads; f.push(o); }
    snap({ line: 1, note: 'The question for each index i is "is a[i] ' + op() + ' ' + x + '?". Because the array is sorted, the answers read no, no, … then yes, yes, …. The first yes is somewhere from <b>lo</b> = 0 to <b>hi</b> = ' + n + '. Slot ' + n + ' is past the end and means "no cell says yes".' });
    while (lo < hi) {
      var mid = lo + Math.floor((hi - lo) / 2), yes = p(mid);
      reads++;
      snap({ line: 3, mid: mid, note: 'The first yes is somewhere in index ' + lo + ' to ' + hi + '. Ask the question in the middle, index <b>' + mid + '</b>: is ' + nums[mid] + ' ' + op() + ' ' + x + '?' });
      if (yes) {
        hi = mid;
        snap({ line: 4, note: '<b>Yes.</b> Every cell to the right of ' + mid + ' also says yes, and none of them can be the first. Index ' + mid + ' itself might be the first yes, so keep it: hi = ' + mid + '.' });
      } else {
        lo = mid + 1;
        snap({ line: 5, note: '<b>No.</b> Every cell up to index ' + mid + ' also says no, so the first yes is further right: lo = ' + mid + ' + 1 = ' + lo + '.' });
      }
    }
    var t;
    if (mode === 'ge') {
      if (lo === n) t = 'lo and hi met at ' + n + ', the slot past the end: no value is ≥ ' + x + '. So ' + x + ' is not in the array, and it would be inserted at the end.';
      else if (nums[lo] === x) t = 'lo and hi met at index <b>' + lo + '</b>. a[' + lo + '] is ' + x + ', so this is the <b>first</b> ' + x + '. It is also the place where a new ' + x + ' could be inserted and keep the array sorted.';
      else t = 'lo and hi met at index <b>' + lo + '</b>. a[' + lo + '] is ' + nums[lo] + ', not ' + x + ', so ' + x + ' is not in the array. Index ' + lo + ' is where it would be inserted.';
    } else {
      var lb = 0; while (lb < n && nums[lb] < x) lb++;
      if (lo > 0 && nums[lo - 1] === x) t = 'lo and hi met at ' + (lo === n ? 'the slot past the end' : 'index <b>' + lo + '</b>') + '. One step left, index ' + (lo - 1) + ', is the <b>last</b> ' + x + '. The first ' + x + ' is at index ' + lb + ', so the array holds ' + lo + ' − ' + lb + ' = ' + (lo - lb) + ' of them.';
      else t = 'lo and hi met at ' + (lo === n ? 'the slot past the end' : 'index <b>' + lo + '</b>') + ', the first value greater than ' + x + '. The cell before it is not ' + x + ', so ' + x + ' is not in the array.';
    }
    snap({ line: 7, fin: true, note: t + ' Cells read: ' + reads + ' of ' + n + '.' });
    return f;
  }
  function draw(fr) {
    var n = nums.length;
    lblTop.textContent = 'a (sorted), plus one slot past the end';
    lblBot.textContent = 'what is known about "a[i] ' + op() + ' ' + x + '?"';
    top.set({
      items: nums.map(function (v, i) { return { id: 'c' + i, label: v }; }).concat([{ id: 'end', label: 'end' }]),
      cls: nums.map(function (_, i) { return fr.fin && i === fr.lo ? 'done' : i === fr.mid ? 'compare' : null; }).concat([fr.fin && fr.lo === n ? 'done' : 'dim'])
    });
    var items = [], cls = [];
    for (var i = 0; i <= n; i++) {
      var known = i < fr.lo ? 'F' : i >= fr.hi ? 'T' : '?';
      items.push({ id: 'q' + i, label: known === 'F' ? 'no' : known === 'T' ? 'yes' : '?' });
      cls.push(fr.fin && i === fr.lo ? 'done' : i === fr.mid ? 'compare' : known === 'F' ? 'bad' : known === 'T' ? 'frontier' : null);
    }
    bot.set({ items: items, cls: cls, win: [fr.lo, fr.hi],
      ptrs: fr.mid != null ? { lo: fr.lo, hi: fr.hi, mid: { at: fr.mid, color: 'var(--v-compare)' } } : { lo: fr.lo, hi: fr.hi } });
    vars.set({ lo: fr.lo, hi: fr.hi, 'still unknown': Math.max(0, fr.hi - fr.lo), 'cells read': fr.reads });
    code.line(fr.line);
  }
  var inNums = k.input({ label: 'numbers (3 to 10, repeats allowed; sorted for you)', name: 'Numbers', value: nums.join(' '), width: 250,
    help: 'The sorted array. Add repeats of x, such as <code>5 5 5</code>: the search still stops at the first one, because finding a yes only moves hi to mid and keeps looking left.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, minLen: 3, maxLen: 10 }); inNums.bad(!a);
    if (a) { a.sort(function (p1, p2) { return p1 - p2; }); nums = a; inNums.input.value = a.join(' '); player.set(build()); }
  } });
  var inX = k.input({ label: 'x', name: 'x', value: x, width: 70,
    help: 'The value in the question. Type an x larger than every number and no cell says yes, so the answer is n, one past the end, which means "none".', on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, maxLen: 1 }); inX.bad(!a); if (a) { x = a[0]; player.set(build()); }
  } });
  var seg = k.seg([['ge', 'first a[i] ≥ x'], ['gt', 'first a[i] > x']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Question',
    help: 'The yes/no question asked at each cell. <b>≥ x</b> finds the first copy of x. <b>&gt; x</b> finds the cell just after the last copy. The code stays the same; only the question changes, so the yes cells start further right.' });
  body.appendChild(k.tools(inNums, inX, seg));
  body.appendChild(k.split(k.h('div', k.stage(lblTop, top.el, lblBot, bot.el), vars.el), code.el));
  body.appendChild(k.legend([['bad', 'known: no'], ['frontier', 'known: yes'], ['compare', 'being asked'], ['done', 'the first yes']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1600 });
});

/* ---------- 5. Rotated sorted array: two rising ramps, one half always sorted ---------- */
DSA.viz('p07-rotated', function (body, k) {
  var base = [2, 5, 8, 11, 14, 17, 20, 23, 26], rot = 4, target = 5;
  var bars = k.bars({ ptrRows: 3 });
  var vars = k.vars();
  function arr() { return base.slice(rot % base.length).concat(base.slice(0, rot % base.length)); }

  function build() {
    var a = arr(), n = a.length, f = [], lo = 0, hi = n - 1, reads = 0;
    function snap(o) { o.a = a; o.lo = lo; o.hi = hi; f.push(o); }
    snap({ note: (rot % n === 0 ? 'With a rotation of 0 the array is plainly sorted. The same code still works.' : 'The first ' + (rot % n) + ' values of a sorted array were moved to the back. The bars rise, drop once, then rise again.') + ' Looking for <b>' + target + '</b>.' });
    while (lo <= hi) {
      var mid = lo + Math.floor((hi - lo) / 2);
      reads++;
      if (a[mid] === target) {
        snap({ mid: mid, found: mid, note: 'The middle of index ' + lo + ' to ' + hi + ' is index ' + mid + ', and it holds <b>' + target + '</b>. Found after reading ' + reads + ' middle cell' + (reads === 1 ? '' : 's') + '.' });
        return f;
      }
      if (a[lo] <= a[mid]) {
        var inL = a[lo] <= target && target < a[mid];
        snap({ mid: mid, sorted: [lo, mid], side: 'left', note: 'Middle is index ' + mid + ' (value ' + a[mid] + '). Compare the two ends of the left part: a[lo] = ' + a[lo] + ' is not larger than a[mid] = ' + a[mid] + ', so the drop is not in there. The <b>left part</b>, index ' + lo + ' to ' + mid + ', is sorted.' });
        if (inL) { hi = mid - 1; snap({ note: 'A sorted part can be checked by its two ends. ' + target + ' lies between ' + a[lo] + ' and ' + a[mid] + ', so it can only be in the left part. Drop the right part: hi = ' + mid + ' − 1 = ' + hi + '.' }); }
        else { var l0 = lo; lo = mid + 1; snap({ note: 'A sorted part can be checked by its two ends. ' + target + ' does not lie between ' + a[l0] + ' and ' + a[mid] + ', so it is not in the left part. Drop that part: lo = ' + mid + ' + 1 = ' + lo + '.' }); }
      } else {
        var inR = a[mid] < target && target <= a[hi];
        snap({ mid: mid, sorted: [mid, hi], side: 'right', note: 'Middle is index ' + mid + ' (value ' + a[mid] + '). a[lo] = ' + a[lo] + ' is larger than a[mid] = ' + a[mid] + ', so the drop is inside the left part. That means the <b>right part</b>, index ' + mid + ' to ' + hi + ', is sorted.' });
        if (inR) { lo = mid + 1; snap({ note: 'A sorted part can be checked by its two ends. ' + target + ' lies between ' + a[mid] + ' and ' + a[hi] + ', so it can only be in the right part. Drop the left part: lo = ' + mid + ' + 1 = ' + lo + '.' }); }
        else { var h0 = hi; hi = mid - 1; snap({ note: 'A sorted part can be checked by its two ends. ' + target + ' does not lie between ' + a[mid] + ' and ' + a[h0] + ', so it is not in the right part. Drop that part: hi = ' + mid + ' − 1 = ' + hi + '.' }); }
      }
    }
    snap({ none: true, note: 'lo has passed hi, so no cell is left. <b>' + target + '</b> is not in the array. That took ' + reads + ' reads for ' + n + ' values.' });
    return f;
  }
  function draw(fr) {
    var a = fr.a;
    bars.set({
      items: a.map(function (v) { return { id: 'v' + v, v: v }; }),
      cls: a.map(function (_, i) {
        if (fr.found === i) return 'done lift';
        if (i < fr.lo || i > fr.hi) return 'dim';
        if (i === fr.mid) return 'compare lift';
        if (fr.sorted && i >= fr.sorted[0] && i <= fr.sorted[1]) return 'frontier';
        return null;
      }),
      win: fr.lo <= fr.hi ? [fr.lo, fr.hi] : null,
      ptrs: fr.mid != null ? { lo: fr.lo, hi: fr.hi, mid: { at: fr.mid, color: 'var(--v-compare)' } } : { lo: fr.lo, hi: fr.hi }
    });
    vars.set({ target: target, lo: fr.lo, hi: fr.hi, 'sorted part': fr.side ? fr.side + ' (index ' + fr.sorted[0] + ' to ' + fr.sorted[1] + ')' : '–' });
  }
  var slRot = k.slider({ label: 'values moved to the back:', name: 'Rotation', min: 0, max: base.length - 1, value: rot, width: 170, on: function (v) { rot = v; player.set(build()); },
    help: 'How many of the sorted values 2, 5, 8 … 26 are moved from the front to the back. The drop between the two ramps moves with it. Wherever it is, one half around the middle has no drop, so that half is sorted and its two ends tell you if the target can be inside.' });
  var inT = k.input({ label: 'target', name: 'Target', value: target, width: 80,
    help: 'The value to find. Try one in each ramp, and a missing value such as 6: each step still drops half, so the search ends after at most 4 reads.', on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, maxLen: 1 }); inT.bad(!a); if (a) { target = a[0]; player.set(build()); }
  } });
  body.appendChild(k.tools(inT, slRot));
  body.appendChild(k.stage(bars.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'the middle cell'], ['frontier', 'the half that is sorted'], ['dim', 'ruled out'], ['done', 'found']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1700 });
});

/* ---------- 6. Binary search on the answer: smallest ship that meets the deadline ---------- */
DSA.viz('p07-answer', function (body, k) {
  var W = [3, 2, 5, 4, 6, 2, 7, 3], D = 4, cap = 13, tested = {}, bs = null, sum = 0, mx = 0;
  var shipHold = k.h('div'), stripHold = k.h('div');
  var vars = k.vars();
  var pill = k.h('div', { class: 'p07-pill' }, k.h('i'), k.h('span'));
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var ship = null;
  var X0 = 42, WA = 292, RH = 26, TOP = 30;

  function pack(c) {
    var row = [], off = [], days = 1, load = 0;
    W.forEach(function (w, i) {
      if (load + w > c) { days++; load = 0; }
      row[i] = days - 1; off[i] = load; load += w;
    });
    return { days: days, row: row, off: off };
  }
  function mkShip() {
    sum = W.reduce(function (p1, p2) { return p1 + p2; }, 0); mx = Math.max.apply(null, W);
    var n = W.length, unit = WA / sum, H = TOP + n * RH + 6;
    var svg = k.s('svg', { viewBox: '0 0 340 ' + H, style: { maxWidth: '560px' }, role: 'img', 'aria-label': 'packages packed into days at the chosen capacity' });
    ship = { svg: svg, unit: unit, holds: [], labels: [], blocks: [], H: H };
    for (var r = 0; r < n; r++) {
      var hold = k.s('rect', { class: 'p07-w', x: X0, y: TOP + r * RH, width: 10, height: 20, rx: 5, fill: 'var(--v-idle)', opacity: 0 });
      var lab = k.s('text', { x: 2, y: TOP + r * RH + 14, class: 'p07-t', text: 'day ' + (r + 1) });
      ship.holds.push(hold); ship.labels.push(lab); svg.appendChild(hold); svg.appendChild(lab);
    }
    ship.dead = k.s('line', { x1: 0, x2: 340, stroke: 'var(--v-bad)', 'stroke-width': 1.6, 'stroke-dasharray': '6 5' });
    ship.deadT = k.s('text', { x: 338, class: 'p07-t', 'text-anchor': 'end', style: { fill: 'var(--v-bad)' } });
    svg.appendChild(ship.dead); svg.appendChild(ship.deadT);
    W.forEach(function (w, i) {
      var bw = Math.max(2.5, w * unit - 2);
      var g = k.s('g', { class: 'g-node p07-blk' }, k.s('rect', { x: 1, y: 0, width: bw, height: 20, rx: Math.min(5, bw / 2) }), bw >= 11 ? k.s('text', { x: 1 + bw / 2, y: 10, style: { fontSize: '12px' }, text: w }) : null);
      ship.blocks.push(g); svg.appendChild(g);
    });
    ship.wall = k.s('line', { class: 'p07-blk', x1: 0, x2: 0, y1: 20, y2: H - 2, stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linecap': 'round' });
    ship.wallT = k.s('text', { y: 13, class: 'p07-t strong', 'text-anchor': 'middle' });
    svg.appendChild(ship.wall); svg.appendChild(ship.wallT);
    shipHold.textContent = ''; shipHold.appendChild(svg);
  }
  function feasible(c) { return pack(c).days <= D; }
  function bounds() {
    var maxF = -Infinity, minT = Infinity;
    Object.keys(tested).forEach(function (c) { c = +c; if (tested[c]) minT = Math.min(minT, c); else maxF = Math.max(maxF, c); });
    return { maxF: maxF, minT: minT };
  }
  function render() {
    var P = pack(cap), ok = P.days <= D, n = W.length, unit = ship.unit;
    for (var r = 0; r < n; r++) {
      ship.holds[r].setAttribute('width', Math.max(4, cap * unit));
      ship.holds[r].setAttribute('opacity', r < P.days ? 0.55 : 0);
      ship.labels[r].style.opacity = r < P.days ? 1 : 0.3;
      ship.labels[r].style.fill = r < P.days && r >= D ? 'var(--v-bad)' : '';
    }
    W.forEach(function (w, i) {
      var g = ship.blocks[i];
      g.style.transform = 'translate(' + (X0 + P.off[i] * unit) + 'px,' + (TOP + P.row[i] * RH) + 'px)';
      g.setAttribute('class', 'g-node p07-blk ' + (P.row[i] >= D ? 's-bad' : 's-frontier'));
    });
    var wx = X0 + cap * unit;
    ship.wall.style.transform = 'translateX(' + wx + 'px)';
    ship.wallT.setAttribute('x', k.clamp(wx, 44, 296)); ship.wallT.textContent = 'capacity ' + cap;
    var dy = TOP + D * RH - 3;
    ship.dead.setAttribute('y1', dy); ship.dead.setAttribute('y2', dy);
    ship.dead.style.opacity = D < n ? 1 : 0;
    ship.deadT.setAttribute('y', dy + 15); ship.deadT.textContent = D < n ? 'after day ' + D + ' is too late' : '';
    pill.className = 'p07-pill' + (ok ? '' : ' no');
    pill.lastChild.textContent = 'capacity ' + cap + ' needs ' + P.days + ' day' + (P.days === 1 ? '' : 's') + ': ' + (ok ? 'fits in ' + D : 'more than ' + D);

    /* the strip of every candidate answer */
    var m = sum - mx + 1, cw = Math.min(22, 324 / m), sx = (340 - cw * m) / 2, B = bounds();
    var svg = k.s('svg', { viewBox: '0 0 340 72', style: { maxWidth: '560px' }, role: 'img', 'aria-label': 'every capacity from the heaviest package to the total weight, coloured once its answer is known' });
    for (var c = mx; c <= sum; c++) {
      var known = c in tested ? (tested[c] ? 'T' : 'F') : c < B.maxF ? 'f' : c > B.minT ? 't' : '';
      var rect = k.s('rect', { class: 'p07-cell', x: sx + (c - mx) * cw + 0.6, y: 22, width: Math.max(1.5, cw - 1.2), height: 22, rx: Math.min(4, cw / 3),
        fill: known === 'T' || known === 't' ? 'var(--v-done)' : known ? 'var(--v-bad)' : 'var(--v-idle)', opacity: known === 't' || known === 'f' ? 0.38 : 1 });
      (function (cc) { rect.addEventListener('click', function () { setCap(cc, true); }); })(c);
      svg.appendChild(rect);
    }
    var cx = sx + (cap - mx) * cw + cw / 2;
    svg.appendChild(k.s('path', { d: 'M' + cx + ',20 l-5,-7 h10 z', fill: 'var(--accent)' }));
    svg.appendChild(k.s('rect', { x: sx + (cap - mx) * cw - 0.6, y: 20.8, width: cw + 1.2, height: 24.4, rx: Math.min(5, cw / 3 + 1), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2 }));
    svg.appendChild(k.s('text', { x: k.clamp(cx, 12, 328), y: 10, class: 'p07-t strong', 'text-anchor': 'middle', text: cap }));
    if (bs) svg.appendChild(k.s('rect', { x: sx + (bs.lo - mx) * cw, y: 48, width: (bs.hi - bs.lo + 1) * cw, height: 4, rx: 2, fill: 'var(--accent)' }));
    svg.appendChild(k.s('text', { x: sx, y: 67, class: 'p07-t', text: mx + ' (heaviest)' }));
    svg.appendChild(k.s('text', { x: sx + cw * m, y: 67, class: 'p07-t', 'text-anchor': 'end', text: sum + ' (total)' }));
    stripHold.textContent = ''; stripHold.appendChild(svg);
    vars.set({ 'days allowed': D, 'days needed': P.days, 'capacities checked': Object.keys(tested).length + ' of ' + m, 'search range': bs ? bs.lo + ' to ' + bs.hi : mx + ' to ' + sum });
  }
  function setCap(c, manual) {
    cap = k.clamp(c, mx, sum);
    var ok = feasible(cap); tested[cap] = ok;
    slCap.set(cap);
    if (manual) {
      var d = pack(cap).days;
      note.firstChild.innerHTML = ok
        ? 'Capacity <b>' + cap + '</b> ships everything in ' + d + ' day' + (d === 1 ? '' : 's') + ', within the ' + D + ' allowed. A bigger ship can only do as well or better, so every capacity above ' + cap + ' also works without being checked.'
        : 'Capacity <b>' + cap + '</b> needs ' + d + ' days, more than the ' + D + ' allowed. A smaller ship can only do worse, so every capacity below ' + cap + ' also fails without being checked.';
    }
    render();
  }
  function reset(msg) {
    tested = {}; bs = null; cap = k.clamp(cap, mx, sum);
    slCap.input.min = mx; slCap.input.max = sum; slCap.set(cap);
    slD.input.max = W.length; D = Math.min(D, W.length); slD.set(D);
    note.firstChild.innerHTML = msg || 'Packages ship in the order shown. Each day the ship takes packages until the next one would not fit. Move the capacity and watch the days change, or let binary search choose the capacities to check.';
    tested[cap] = feasible(cap);
    render();
  }
  function step() {
    if (!bs) { bs = { lo: mx, hi: sum, n: 0 }; tested = {}; }
    if (bs.lo >= bs.hi) {
      cap = bs.lo; slCap.set(cap); tested[cap] = feasible(cap);
      note.firstChild.innerHTML = 'The range has closed on one value. The smallest capacity that meets the deadline is <b>' + bs.lo + '</b>, found with ' + bs.n + ' packing check' + (bs.n === 1 ? '' : 's') + ' out of ' + (sum - mx + 1) + ' possible capacities. Press <b>Restart</b> to run it again.';
      render(); return;
    }
    var lo = bs.lo, hi = bs.hi, mid = lo + Math.floor((hi - lo) / 2);
    bs.n++;
    cap = mid; slCap.set(cap);
    var d = pack(mid).days, ok = d <= D; tested[mid] = ok;
    if (ok) bs.hi = mid; else bs.lo = mid + 1;
    note.firstChild.innerHTML = 'The answer is somewhere in ' + lo + ' to ' + hi + '. Check the middle, <b>' + mid + '</b>: it needs ' + d + ' day' + (d === 1 ? '' : 's') + '. ' +
      (ok ? 'That meets the deadline, so the answer is ' + mid + ' or smaller: hi = ' + mid + '.' : 'That is too slow, so the answer is larger: lo = ' + mid + ' + 1 = ' + bs.lo + '.') +
      (bs.lo === bs.hi ? ' Only <b>' + bs.lo + '</b> is left: that is the answer.' : '');
    render();
  }
  var slD = k.slider({ label: 'days allowed:', name: 'Days allowed', min: 1, max: W.length, value: D, width: 130, on: function (v) { D = v; reset('The deadline changed, so every earlier check is out of date. Try capacities again.'); },
    help: 'The deadline. Fewer days need a bigger ship, so the point where the strip turns from red to green moves right. With 1 day the answer is the total weight, 32; with 8 days it is the heaviest package, 7.' });
  var slCap = k.slider({ label: 'ship capacity:', name: 'Ship capacity', min: 7, max: 32, value: cap, width: 200, on: function (v) { bs = null; setCap(v, true); },
    help: 'Try one capacity by hand. The packages repack into days. A bigger ship never needs more days, so once one capacity works, every bigger one works too. That one-way switch is what lets binary search skip capacities.' });
  body.appendChild(k.tools(slD));
  body.appendChild(k.tools(slCap, k.button('Binary search: next step', step, 'primary',
    'Checks the middle of the capacities still possible. If it meets the deadline the answer is that or smaller, otherwise larger, so half the range goes each press. Count the presses against the 26 capacities in the strip.'), k.button('Restart', function () { reset(); })));
  body.appendChild(k.stage(shipHold));
  body.appendChild(pill);
  body.appendChild(k.label('every possible capacity (tap one to check it)'));
  body.appendChild(k.stage(stripHold));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['bad', 'too small: misses the deadline'], ['done', 'big enough'], ['', 'not known yet']]));
  body.appendChild(note);
  mkShip(); reset();
});
