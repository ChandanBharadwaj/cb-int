/* Widgets for pages/04-prefix-sum.html
   p04-range   nums with its prefix totals on the lines between cells; pick a range, see "big stretch minus the part before"
   p04-count   subarray sum equals k: the running total as a chart, the look-back level running - k, and the map of totals seen
   p04-mod     prefix totals dropped into remainder buckets; pairs in one bucket are subarrays divisible by k; Java % bug toggle
   p04-diff    difference array: each range update writes two marks, then one running-sum pass rebuilds the values
   p04-2d      2D prefix table: a rectangle sum as four overlapping rectangles (inclusion-exclusion) on a grid you click   */

(function () {
  if (document.getElementById('p04-style')) return;
  var st = document.createElement('style');
  st.id = 'p04-style';
  st.textContent =
    '.p04-t{font:600 12.5px var(--sans);fill:var(--text)}' +
    '.p04-t .n{font-family:var(--mono);font-weight:750}' +
    '.p04-bar{transition:x .35s ease,width .35s ease,opacity .25s}' +
    '.p04-cell{cursor:pointer}' +
    '.p04-step{font:650 12px var(--mono);fill:var(--text-soft);text-anchor:middle;transition:fill .25s,opacity .25s}' +
    '.p04-step.on{fill:var(--accent-ink);font-weight:800}' +
    '.p04-step.off{opacity:.3}' +
    '.p04-dash{stroke-dasharray:5 4}' +
    '.p04-fade{transition:opacity .25s}' +
    '.p04-map{display:flex;flex-wrap:wrap;gap:6px;min-height:46px;align-items:flex-start}' +
    '.p04-chip{display:inline-flex;flex-direction:column;align-items:center;min-width:48px;padding:3px 8px;border-radius:10px;background:var(--f,var(--bg-card));color:var(--i,var(--text));border:1.5px solid var(--l,var(--border-strong));font:700 .88rem var(--mono);line-height:1.25;transition:background .25s,border-color .25s,color .25s}' +
    '.p04-chip span{font:600 .66rem var(--sans);opacity:.85;white-space:nowrap}' +
    '.p04-chip.ghost{border-style:dashed;background:transparent;border-color:var(--v-bad);color:var(--text)}' +
    '.p04-strip{display:grid;gap:4px;margin:0 auto;max-width:520px}' +
    '.p04-card{display:flex;flex-direction:column;align-items:center;min-width:0;padding:3px 0;border-radius:9px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));font:700 .8rem var(--mono);line-height:1.3;transition:background .25s,border-color .25s,color .25s}' +
    '.p04-card span{font:600 .64rem var(--mono);opacity:.8}' +
    '.p04-bkts{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin-top:12px}' +
    '.p04-bkt{display:block;text-align:left;font:inherit;color:var(--text);background:var(--bg-card);border:1.5px solid var(--border-strong);border-radius:12px;padding:8px 9px;cursor:pointer;min-width:0;transition:border-color .2s,box-shadow .2s}' +
    '.p04-bkt:hover{border-color:var(--accent)}' +
    '.p04-bkt.on{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}' +
    '.p04-bkt.neg{border-style:dashed;border-color:var(--v-bad)}' +
    '.p04-bkt .hd{font:750 .7rem var(--sans);text-transform:uppercase;letter-spacing:.06em;color:var(--text-soft)}' +
    '.p04-bkt .hd b{font:800 .95rem var(--mono);color:var(--text);letter-spacing:0}' +
    '.p04-bkt .in{display:flex;flex-wrap:wrap;gap:3px;min-height:24px;margin:5px 0}' +
    '.p04-bkt .in i{font:700 .72rem var(--mono);font-style:normal;background:var(--v-idle);color:var(--v-idle-ink);border-radius:6px;padding:1px 5px}' +
    '.p04-bkt.on .in i{background:var(--v-done);color:var(--v-done-ink)}' +
    '.p04-bkt .ft{font:600 .72rem var(--sans);color:var(--text-soft)}' +
    '.p04-bkt .ft b{color:var(--text)}' +
    '.p04-pill{display:inline-flex;align-items:center;gap:8px;font:650 .84rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:99px;padding:4px 12px;margin:10px 0 0;max-width:100%}' +
    '.p04-pill i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p04-pill.no{border-color:var(--v-bad)}' +
    '.p04-pill.no i{background:var(--v-bad)}' +
    '.p04-ups{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;min-height:28px;align-items:center}' +
    '.p04-ups span{font:650 .78rem var(--mono);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:99px;padding:2px 10px;color:var(--text)}' +
    '.p04-ups span.new{border-color:var(--v-compare);box-shadow:0 0 0 2px color-mix(in srgb,var(--v-compare) 30%,transparent)}' +
    '.p04-ups em{font:500 .82rem var(--sans);color:var(--text-soft);font-style:normal}' +
    '.p04-two{display:flex;flex-wrap:wrap;gap:14px 22px;justify-content:center;align-items:flex-start}' +
    '.p04-two > div{min-width:0}' +
    '.p04-two .vgrid td{cursor:pointer}' +
    '.p04-two .ro .vgrid td{cursor:default}' +
    '@media (prefers-reduced-motion: reduce){.p04-bar,.p04-step,.p04-fade,.p04-chip,.p04-card{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Range sum = one big total minus the part before it ---------- */
DSA.viz('p04-range', function (body, k) {
  var W = 360, nums = [3, 1, 4, 1, 5, 9, 2, 6], l = 2, r = 5, P = [], cw = 40, x0 = 20;
  var holder = k.h('div'), vars = k.vars(), note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var cells = [], posts = [], barA, barB, barC, tA, tB, tC;
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }

  function build() {
    var n = nums.length, i;
    P = [0]; for (i = 0; i < n; i++) P.push(P[i] + nums[i]);
    cw = Math.min(42, 320 / n); x0 = (W - n * cw) / 2;
    var bw = Math.min(cw - 4, 36);
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 258', role: 'img', 'aria-label': 'an array, its prefix totals, and one range sum as a subtraction', style: { maxWidth: '540px' } });
    cells = []; posts = [];
    svg.appendChild(k.s('text', { class: 'p04-t', x: x0, y: 11, text: 'nums' }));
    for (i = 0; i <= n; i++) svg.appendChild(k.s('line', { class: 'g-edge p04-dash', x1: x0 + i * cw, x2: x0 + i * cw, y1: 16, y2: 92 }));
    for (i = 0; i < n; i++) {
      var g = k.s('g', { class: 'g-node p04-cell' },
        k.s('rect', { x: x0 + i * cw + 2.5, y: 20, width: cw - 5, height: 34, rx: 7 }),
        k.s('text', { x: x0 + i * cw + cw / 2, y: 37, text: neg(nums[i]) }));
      (function (ii) { g.addEventListener('click', function () { pick(ii); }); })(i);
      cells.push(g); svg.appendChild(g);
      svg.appendChild(k.s('text', { class: 'g-wt', x: x0 + i * cw + cw / 2, y: 65, text: i }));
    }
    for (i = 0; i <= n; i++) {
      var pg = k.s('g', { class: 'g-node' },
        k.s('rect', { x: x0 + i * cw - bw / 2, y: 80, width: bw, height: 28, rx: 7 }),
        k.s('text', { x: x0 + i * cw, y: 94, text: neg(P[i]), style: { fontSize: '13px' } }));
      posts.push(pg); svg.appendChild(pg);
      svg.appendChild(k.s('text', { class: 'g-wt', x: x0 + i * cw, y: 119, text: i }));
    }
    svg.appendChild(k.s('text', { class: 'p04-t', x: x0 - bw / 2, y: 138, style: { fill: 'var(--text-soft)' }, text: 'prefix[i] = total of every cell left of line i' }));
    function row(y, color) {
      var t = k.s('text', { class: 'p04-t', x: x0, y: y });
      var b = k.s('rect', { class: 'p04-bar', x: x0, y: y + 7, width: 0, height: 11, rx: 5.5, fill: color });
      svg.appendChild(k.s('rect', { x: x0, y: y + 7, width: n * cw, height: 11, rx: 5.5, fill: 'var(--v-idle)', opacity: .55 }));
      svg.appendChild(b); svg.appendChild(t);
      return [t, b];
    }
    var A = row(162, 'var(--v-frontier)'), B = row(196, 'var(--v-compare)'), C = row(230, 'var(--v-done)');
    tA = A[0]; barA = A[1]; tB = B[0]; barB = B[1]; tC = C[0]; barC = C[1];
    holder.textContent = ''; holder.appendChild(svg);
  }
  function line(t, parts) {
    t.textContent = '';
    parts.forEach(function (p) { t.appendChild(k.s('tspan', { class: p[1] ? 'n' : null, text: p[0] })); });
  }
  function update() {
    var n = nums.length, sum = P[r + 1] - P[l], len = r - l + 1;
    cells.forEach(function (g, i) { g.setAttribute('class', 'g-node p04-cell ' + (i < l ? 's-compare' : i <= r ? 's-done' : 's-dim')); });
    posts.forEach(function (g, i) { g.setAttribute('class', 'g-node ' + (i === r + 1 ? 's-frontier' : i === l ? 's-compare' : '')); });
    barA.setAttribute('width', (r + 1) * cw);
    barB.setAttribute('width', l * cw);
    barC.setAttribute('x', x0 + l * cw); barC.setAttribute('width', len * cw);
    line(tA, [['prefix[' + (r + 1) + '] = ', 1], [neg(P[r + 1]), 1], ['   the first ' + (r + 1) + (r === 0 ? ' number' : ' numbers')]]);
    line(tB, [['− prefix[' + l + '] = ', 1], [neg(P[l]), 1], [l === 0 ? '   nothing comes before index 0' : '   the first ' + l + (l === 1 ? ' number' : ' numbers') + ', not wanted']]);
    line(tC, [['= ' + neg(sum), 1], ['   the sum of nums[' + l + '] to nums[' + r + ']']]);
    vars.set({ 'l': l, 'r': r, 'a loop would add': len + (len === 1 ? ' number' : ' numbers'), 'the prefix array reads': '2 numbers' });
    note.firstChild.innerHTML = 'Sum of nums[' + l + '] to nums[' + r + '] = prefix[' + (r + 1) + '] − prefix[' + l + '] = ' + neg(P[r + 1]) + ' − ' + (P[l] < 0 ? '(' + neg(P[l]) + ')' : P[l]) + ' = <b>' + neg(sum) + '</b>. ' +
      (l === 0 ? 'prefix[0] is 0, the total of no numbers. That extra slot is why a range starting at index 0 needs no special case.'
        : 'The blue total covers too much: it also holds the first ' + l + (l === 1 ? ' number' : ' numbers') + '. The amber total is exactly that extra part, so subtracting it leaves the green range.') +
      (len >= 3 ? ' The cost is the same 2 reads for a range of ' + len + ' cells or ' + len + ' million.' : '');
    sl.set(l); sr.set(r);
    sl.input.max = n - 1; sr.input.max = n - 1;
  }
  function pick(i) {
    if (i < l) l = i; else if (i > r) r = i;
    else if (i - l <= r - i) l = i; else r = i;
    update();
  }
  var inNums = k.input({ label: 'numbers (2 to 8, each −9 to 20)', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: -9, max: 20, minLen: 2, maxLen: 8 }); inNums.bad(!a);
    if (a) { nums = a; l = Math.min(l, a.length - 1); r = Math.min(Math.max(r, l), a.length - 1); build(); update(); }
  }, name: 'Numbers', help: 'The array. The prefix totals under it are rebuilt in one pass. Type negative numbers and a prefix total can go down, yet the subtraction still gives the right range sum.' });
  var sl = k.slider({ label: 'left end l =', name: 'l', min: 0, max: nums.length - 1, value: l, width: 120, on: function (v) { l = Math.min(v, nums.length - 1); if (r < l) r = l; update(); },
    help: 'The first index in the range. Move it right and prefix[l] (amber) takes in more cells, so more is subtracted from the total.' });
  var sr = k.slider({ label: 'right end r =', name: 'r', min: 0, max: nums.length - 1, value: r, width: 120, on: function (v) { r = Math.min(v, nums.length - 1); if (l > r) l = r; update(); },
    help: 'The last index in the range. The answer is always prefix[r + 1] − prefix[l]: two reads and one subtraction, however wide the range is. You can also click a cell to move the nearer end.' });
  body.appendChild(k.tools(inNums, sl, sr));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['frontier', 'prefix[r + 1]: everything up to r'], ['compare', 'prefix[l]: the part before the range'], ['done', 'what is left: the range']]));
  build(); update();
});

/* ---------- 2. Subarray sum equals k: look back along the level running - k ---------- */
DSA.viz('p04-count', function (body, k) {
  var W = 360, nums = [3, 4, -2, 1, -3, 5, 2], K = 5;
  var holder = k.h('div'), mapEl = k.h('div', { class: 'p04-map' }), vars = k.vars();
  var code = k.code([
    'Map<Long,Integer> seen = new HashMap<>();',
    'seen.put(0L, 1);     // the empty prefix',
    'long running = 0; int count = 0;',
    'for (int x : nums) {',
    '    running += x;',
    '    count += seen.getOrDefault(',
    '                 running - k, 0);',
    '    seen.merge(running, 1, Integer::sum);',
    '}'
  ].join('\n'));
  var P = [], dots = [], vals = [], segs = [], steps = [], needLine, needBadge, gapLine, gapText, X, Y;
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function par(v) { return v < 0 ? '(' + neg(v) + ')' : String(v); }
  function times(c) { return c === 1 ? 'once' : c === 2 ? 'twice' : c + ' times'; }

  function build() {
    var f = [], seen = {}, order = [], where = {}, running = 0, count = 0, n = nums.length;
    function snap(o) { o.map = order.map(function (s) { return [s, seen[s]]; }); o.running = running; o.count = count; f.push(o); }
    seen[0] = 1; order.push(0); where[0] = [0];
    snap({ i: -1, phase: 'start', line: 2, note: 'Nothing is read yet, so the running total is 0. Put that in the map first: total <b>0</b>, seen once. Without it, a subarray that starts at index 0 has no earlier total to match.' });
    for (var i = 0; i < n; i++) {
      var x = nums[i], before = running; running += x;
      snap({ i: i, phase: 'add', line: 5, note: 'Read nums[' + i + '] = ' + neg(x) + '. The running total goes from ' + neg(before) + ' to <b>' + neg(running) + '</b>' + (x < 0 ? '. It went down: a negative number is why the line on the chart can fall.' : '.') });
      var need = running - K, c = seen[need] || 0, m = (where[need] || []).slice();
      count += c;
      snap({ i: i, phase: 'look', need: need, matches: m, line: [6, 7],
        note: 'A subarray that ends here sums to ' + neg(K) + ' only if it starts right after an earlier total of ' + neg(running) + ' − ' + par(K) + ' = <b>' + neg(need) + '</b>. ' +
          (c ? 'The map has seen ' + neg(need) + ' ' + times(c) + ', so ' + (c === 1 ? 'one subarray ends' : c + ' subarrays end') + ' here: ' + m.map(function (p) { return 'nums[' + p + '..' + i + ']'; }).join(' and ') + '. Count is now <b>' + count + '</b>.'
             : 'The map has never seen ' + neg(need) + ', so no subarray ending at index ' + i + ' sums to ' + neg(K) + '.') });
      if (!(running in seen)) { seen[running] = 0; order.push(running); where[running] = []; }
      seen[running]++; where[running].push(i + 1);
      snap({ i: i, phase: 'put', line: 8, note: 'Only now record the total ' + neg(running) + ' in the map (seen ' + times(seen[running]) + '). Recording after the lookup stops an empty subarray from matching itself when k is 0.' });
    }
    snap({ i: n - 1, phase: 'end', line: 9, note: 'One pass, ' + n + ' additions and ' + n + ' map lookups: <b>' + count + '</b> ' + (count === 1 ? 'subarray sums' : 'subarrays sum') + ' to ' + neg(K) + '. Checking every subarray would have looked at ' + (n * (n + 1) / 2) + ' of them.' });
    return f;
  }
  function mk() {
    var n = nums.length, i, lo = 0, hi = 0;
    P = [0]; for (i = 0; i < n; i++) P.push(P[i] + nums[i]);
    P.forEach(function (v, j) { lo = Math.min(lo, v); hi = Math.max(hi, v); if (j) { lo = Math.min(lo, v - K); hi = Math.max(hi, v - K); } });
    if (hi === lo) hi = lo + 1;
    X = function (j) { return 44 + j * (300 / n); };
    Y = function (v) { return 152 - (v - lo) / (hi - lo) * 124; };
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 186', role: 'img', 'aria-label': 'the running total after each number', style: { maxWidth: '520px' } });
    dots = []; vals = []; segs = []; steps = [];
    needLine = k.s('line', { class: 'g-edge s-done p04-dash p04-fade', x1: 30, x2: 352 });
    svg.appendChild(needLine);
    for (i = 0; i < n; i++) {
      var sg = k.s('line', { class: 'g-edge', x1: X(i), y1: Y(P[i]), x2: X(i + 1), y2: Y(P[i + 1]) });
      segs.push(sg); svg.appendChild(sg);
      var stp = k.s('text', { class: 'p04-step', x: (X(i) + X(i + 1)) / 2, y: 178, text: (nums[i] < 0 ? '' : '+') + neg(nums[i]) });
      steps.push(stp); svg.appendChild(stp);
    }
    gapLine = k.s('line', { class: 'g-edge s-compare p04-fade' }); svg.appendChild(gapLine);
    for (i = 0; i <= n; i++) {
      var d = k.s('g', { class: 'g-node' }, k.s('circle', { r: 6.5, cx: X(i), cy: Y(P[i]) }));
      dots.push(d); svg.appendChild(d);
      var vt = k.s('text', { class: 'g-wt p04-fade', x: X(i), y: Y(P[i]) - 14, text: neg(P[i]) });
      vals.push(vt); svg.appendChild(vt);
    }
    gapText = k.s('text', { class: 'g-wt p04-fade', style: { fill: 'var(--text)' } }); svg.appendChild(gapText);
    needBadge = k.s('g', { class: 'g-badge p04-fade' }, k.s('rect', { x: -15, y: -9, width: 30, height: 18, rx: 9, style: { stroke: 'var(--v-done)' } }), k.s('text', { y: 0 }));
    svg.appendChild(needBadge);
    holder.textContent = ''; holder.appendChild(svg);
  }
  function draw(fr) {
    var n = nums.length, cur = fr.i + 1, look = fr.phase === 'look', m = fr.matches || [], first = m.length ? m[0] : -1;
    dots.forEach(function (d, j) {
      var st = j > cur ? 's-dim' : (look && m.indexOf(j) >= 0) ? 's-done' : (j === cur && fr.phase !== 'end' && fr.phase !== 'start') ? 's-active' : 's-frontier';
      d.setAttribute('class', 'g-node ' + st);
      vals[j].style.opacity = j > cur ? 0 : 1;
    });
    segs.forEach(function (sg, j) {
      sg.setAttribute('class', 'g-edge ' + (j >= cur ? 's-dim' : (look && first >= 0 && j >= first) ? 's-path' : ''));
      steps[j].setAttribute('class', 'p04-step' + (j === fr.i && fr.phase !== 'end' ? ' on' : j > fr.i ? ' off' : ''));
    });
    if (look) {
      var yn = Y(fr.need), yc = Y(fr.running), xc = X(cur), right = cur <= n / 2;
      needLine.setAttribute('y1', yn); needLine.setAttribute('y2', yn);
      needLine.setAttribute('class', 'g-edge p04-dash p04-fade ' + (m.length ? 's-done' : 's-bad'));
      needBadge.setAttribute('transform', 'translate(16,' + yn + ')');
      needBadge.firstChild.style.stroke = m.length ? 'var(--v-done)' : 'var(--v-bad)';
      needBadge.lastChild.textContent = neg(fr.need);
      gapLine.setAttribute('x1', xc); gapLine.setAttribute('x2', xc); gapLine.setAttribute('y1', yc); gapLine.setAttribute('y2', yn);
      gapText.textContent = 'k = ' + neg(K);
      gapText.setAttribute('x', xc + (right ? 9 : -9)); gapText.setAttribute('y', (yc + yn) / 2);
      gapText.style.textAnchor = right ? 'start' : 'end';
    }
    [needLine, needBadge, gapLine, gapText].forEach(function (e) { e.style.opacity = look ? 1 : 0; });
    mapEl.textContent = '';
    fr.map.forEach(function (e) {
      var st = (look && e[0] === fr.need) ? ' s-done' : (fr.phase === 'put' && e[0] === fr.running) || (fr.phase === 'start') ? ' s-active' : '';
      mapEl.appendChild(k.h('div', { class: 'p04-chip' + st }, neg(e[0]), k.h('span', { text: 'seen ' + e[1] + '×' })));
    });
    if (look && !m.length) mapEl.appendChild(k.h('div', { class: 'p04-chip ghost' }, neg(fr.need), k.h('span', { text: 'not seen' })));
    vars.set({ 'running': neg(fr.running), 'k': neg(K), 'running − k': look ? neg(fr.need) : '–', 'count': fr.count });
    code.line(fr.line);
  }
  var inNums = k.input({ label: 'numbers (2 to 9, each −9 to 9)', name: 'Numbers', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: -9, max: 9, minLen: 2, maxLen: 9 }); inNums.bad(!a); if (a) { nums = a; mk(); player.set(build()); }
  }, help: 'The array. Add negative numbers or zeros: the running total can then come back to a level it had before, so one lookup can count several subarrays at once. A sliding window cannot handle this case.' });
  var inK = k.slider({ label: 'target k =', name: 'k', min: -6, max: 12, value: K, width: 130, on: function (v) { K = v; mk(); player.set(build()); },
    help: 'The sum to find. It moves the dashed line, which sits k below the current total. Every earlier dot on that line is a start point whose subarray sums to k, because the difference between the two totals is k.' });
  body.appendChild(k.tools(inNums, inK));
  body.appendChild(k.split(k.stage(holder, k.label('the map: each total seen so far, and how often'), mapEl), k.h('div', code.el, vars.el)));
  body.appendChild(k.legend([['active', 'the total right now'], ['frontier', 'earlier totals, already in the map'], ['done', 'an earlier total exactly k below'], ['path', 'a subarray that sums to k']]));
  mk();
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 3. Divisible by k: prefix totals in remainder buckets ---------- */
DSA.viz('p04-mod', function (body, k) {
  var nums = [2, -3, 5, 1, -6, 4], K = 5, mode = 'floor', sel = null;
  var strip = k.h('div', { class: 'p04-strip' }), bk = k.h('div', { class: 'p04-bkts' });
  var note = k.h('div', { class: 'viz-note' }, k.h('div')), pill = k.h('div', { class: 'p04-pill' }, k.h('i'), k.h('span'));
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function rem(v) { return mode === 'floor' ? ((v % K) + K) % K : ((v % K) || 0); }   /* JavaScript % truncates like Java % */
  function render() {
    var n = nums.length, P = [0], i, j, groups = {}, keys = [], truth = 0, counted = 0;
    for (i = 0; i < n; i++) P.push(P[i] + nums[i]);
    for (i = 0; i < K; i++) { groups[i] = []; keys.push(i); }
    P.forEach(function (v, idx) { var q = rem(v); if (!groups[q]) { groups[q] = []; keys.push(q); } groups[q].push(idx); });
    keys.sort(function (a, b) { return a - b; });
    for (i = 0; i <= n; i++) for (j = i + 1; j <= n; j++) if ((P[j] - P[i]) % K === 0) truth++;
    keys.forEach(function (q) { var m = groups[q].length; counted += m * (m - 1) / 2; });
    if (sel == null || !groups[sel]) {
      sel = keys[0];
      keys.forEach(function (q) { if (groups[q].length > groups[sel].length) sel = q; });
    }
    strip.style.gridTemplateColumns = 'repeat(' + (n + 1) + ', minmax(0, 1fr))';
    strip.textContent = '';
    P.forEach(function (v, idx) {
      var q = rem(v);
      strip.appendChild(k.h('div', { class: 'p04-card' + (q === sel ? ' s-done' : q < 0 ? ' s-bad' : '') }, k.h('span', { text: 'P' + idx }), neg(v), k.h('span', { text: 'r ' + neg(q) })));
    });
    bk.textContent = '';
    keys.forEach(function (q) {
      var m = groups[q].length, pairs = m * (m - 1) / 2;
      var b = k.h('button', { type: 'button', class: 'p04-bkt' + (q === sel ? ' on' : '') + (q < 0 ? ' neg' : ''), 'aria-label': 'remainder ' + q },
        k.h('div', { class: 'hd' }, 'remainder ', k.h('b', { text: neg(q) })),
        k.h('div', { class: 'in' }, groups[q].map(function (idx) { return k.h('i', { text: 'P' + idx }); })),
        k.h('div', { class: 'ft' }, m + (m === 1 ? ' total, ' : ' totals, '), k.h('b', { text: pairs + (pairs === 1 ? ' pair' : ' pairs') })));
      b.addEventListener('click', function () { sel = q; render(); });
      bk.appendChild(b);
    });
    var g = groups[sel], msg;
    if (!g.length) msg = 'No prefix total leaves remainder ' + neg(sel) + ' when divided by ' + K + ', so this bucket adds nothing.';
    else if (g.length === 1) msg = 'Remainder ' + neg(sel) + ' holds only P' + g[0] + ' = ' + neg(P[g[0]]) + '. One total alone makes no pair, so no subarray comes from this bucket.';
    else {
      var list = [];
      for (i = 0; i < g.length; i++) for (j = i + 1; j < g.length; j++) list.push('nums[' + g[i] + '..' + (g[j] - 1) + '] = ' + neg(P[g[j]]) + ' − ' + (P[g[i]] < 0 ? '(' + neg(P[g[i]]) + ')' : P[g[i]]) + ' = <b>' + neg(P[g[j]] - P[g[i]]) + '</b>');
      msg = 'Remainder ' + neg(sel) + ' holds ' + g.length + ' totals. Any two of them differ by a multiple of ' + K + ', and that difference is the sum of the cells between them: ' + list.slice(0, 4).join(', ') + (list.length > 4 ? ' and ' + (list.length - 4) + ' more' : '') + '.';
    }
    if (sel < 0) msg += ' This bucket should not exist. Java gave ' + neg(sel) + ' for a negative total, whose real class is ' + (sel + K) + ' (add ' + K + ').';
    note.firstChild.innerHTML = msg;
    pill.className = 'p04-pill' + (counted === truth ? '' : ' no');
    pill.lastChild.textContent = counted === truth
      ? 'Pairs counted: ' + counted + '. Checking every subarray one by one also gives ' + truth + '.'
      : 'Pairs counted: ' + counted + ', but the correct answer is ' + truth + '. A negative remainder split one class into two buckets.';
  }
  var inNums = k.input({ label: 'numbers (2 to 8, each −20 to 30)', name: 'Numbers', value: nums.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: -20, max: 30, minLen: 2, maxLen: 8 }); inNums.bad(!a); if (a) { nums = a; sel = null; render(); }
  }, help: 'The array. Each prefix total drops into the bucket of its remainder. Make the first number negative so a total goes below 0, then compare the two remainder functions.' });
  var inK = k.slider({ label: 'divisor k =', name: 'k', min: 2, max: 7, value: K, width: 110, on: function (v) { K = v; sel = null; render(); },
    help: 'The divisor, which also sets the number of buckets. Two totals in the same bucket differ by a multiple of k, so the numbers between them add up to a multiple of k.' });
  var seg = k.seg([['floor', 'Math.floorMod'], ['java', 'plain %']], mode, function (v) { mode = v; sel = null; render(); }, { name: 'Remainder',
    help: 'How the remainder is worked out. <b>Math.floorMod</b> always gives 0 to k − 1. Java\'s <b>plain %</b> keeps the sign, so −1 % 5 is −1, not 4: that total lands in a bucket of its own and the count comes out too low.' });
  body.appendChild(k.tools(inNums, inK, seg));
  body.appendChild(k.stage(k.label('prefix totals P0 to Pn, with each remainder r'), strip, bk));
  body.appendChild(pill);
  body.appendChild(note);
  render();
});

/* ---------- 4. Difference array: two marks per update, one pass to rebuild ---------- */
DSA.viz('p04-diff', function (body, k) {
  var N = 8, ups = [[1, 4, 3], [3, 6, 2]], L = 2, R = 7, V = 4, fresh = -1;   /* every new update adds V = 4 */
  var upsEl = k.h('div', { class: 'p04-ups' });
  var diffT = k.tape({ n: N + 1, name: 'diff: each update writes only two cells' });
  var bars = k.bars({ n: N + 1, name: 'values: the running sum of diff', index: false, ptrs: false });
  var vars = k.vars();
  function sg(v) { return v > 0 ? '+' + v : v < 0 ? '−' + (-v) : '0'; }
  function build() {
    var diff = [], i, f = [], painted = 0;
    for (i = 0; i <= N; i++) diff.push(0);
    ups.forEach(function (u) { diff[u[0]] += u[2]; diff[u[1] + 1] -= u[2]; painted += u[1] - u[0] + 1; });
    var last = fresh >= 0 ? ups[fresh] : null;
    function snap(o) { o.diff = diff; o.painted = painted; f.push(o); }
    snap({ at: -1, vals: [], hot: last ? [last[0], last[1] + 1] : [],
      note: !ups.length ? 'No updates yet, so every mark is 0. Pick a range above, then press Apply update.'
        : last ? 'Add ' + last[2] + ' to every index from ' + last[0] + ' to ' + last[1] + ': write <b>+' + last[2] + '</b> at index ' + last[0] + ' (the amount starts here) and <b>−' + last[2] + '</b> at index ' + (last[1] + 1) + ' (one past the end, where it stops' + (last[1] + 1 === N ? '; this is the spare slot' : '') + '). The ' + (last[1] - last[0] + 1) + ' cells in between were not touched.'
        : ups.length + ' updates wrote ' + (2 * ups.length) + ' marks. Each mark says "from here on, the value changes by this much". Press Play to turn the marks into values.' });
    var run = 0, vals = [];
    for (i = 0; i < N; i++) {
      var before = run; run += diff[i]; vals.push(run);
      snap({ at: i, vals: vals.slice(), hot: [],
        note: diff[i] === 0 ? 'diff[' + i + '] is 0: no update starts or stops here, so the value carries over. values[' + i + '] = <b>' + run + '</b>.'
          : 'diff[' + i + '] is ' + sg(diff[i]) + ': ' + (diff[i] > 0 ? 'more amount starts than stops at this index' : 'more amount stops than starts at this index') + '. Running sum ' + before + ' ' + (diff[i] > 0 ? '+ ' + diff[i] : '− ' + (-diff[i])) + ' = <b>' + run + '</b>, and that is values[' + i + '].' });
    }
    snap({ at: N, vals: vals.slice(), hot: [], fin: true,
      note: 'One pass of ' + N + ' additions rebuilt every value. ' + (ups.length ? 'The ' + ups.length + (ups.length === 1 ? ' update' : ' updates') + ' cost ' + (2 * ups.length) + ' writes in total. Adding to every cell of every range would have cost ' + painted + ' writes, and far more when the ranges are long.' : 'With no updates, every value is 0.') });
    return f;
  }
  function draw(fr) {
    var items = fr.diff.map(function (v, i) { return { id: 'd' + i, label: v === 0 ? '0' : sg(v) }; });
    diffT.set({ items: items,
      cls: fr.diff.map(function (v, i) {
        if (i === fr.at) return 'active';
        if (fr.hot.indexOf(i) >= 0) return 'compare';
        if (v === 0) return 'dim';
        return 'frontier';
      }),
      ptrs: fr.at >= 0 && fr.at < N ? { i: fr.at } : {} });
    var b = [];
    for (var i = 0; i <= N; i++) b.push({ id: 'v' + i, v: i < fr.vals.length ? Math.max(fr.vals[i], 0) : 0, label: i < fr.vals.length ? fr.vals[i] : '' });
    bars.set({ items: b, cls: b.map(function (_, i2) { return i2 === N ? 'gone' : i2 >= fr.vals.length ? 'dim' : (i2 === fr.at ? 'active' : 'done'); }) });
    upsEl.textContent = '';
    if (!ups.length) upsEl.appendChild(k.h('em', { text: 'no updates applied' }));
    ups.forEach(function (u, i3) { upsEl.appendChild(k.h('span', { class: i3 === fresh ? 'new' : '', text: '+' + u[2] + ' on [' + u[0] + '..' + u[1] + ']' })); });
    vars.set({ 'updates': ups.length, 'writes with marks': 2 * ups.length, 'writes cell by cell': fr.painted, 'running sum': fr.at < 0 ? '–' : fr.vals[Math.min(fr.at, N - 1)] });
  }
  function refresh(play) { player.set(build()); if (play && !k.reduced) player.play(); }
  var sL = k.slider({ label: 'from l =', name: 'l', min: 0, max: N - 1, value: L, width: 130, on: function (v) { L = v; if (R < L) { R = L; sR.set(R); } },
    help: 'Where the next update starts. Its +4 mark goes in this cell.' });
  var sR = k.slider({ label: 'to r =', name: 'r', min: 0, max: N - 1, value: R, width: 130, on: function (v) { R = v; if (L > R) { L = R; sL.set(L); } },
    help: 'Where the next update ends. Its −4 mark goes one cell later, at r + 1, because cell r must still get the amount. Widen the range and the update still writes only 2 marks.' });
  body.appendChild(k.tools(sL, sR,
    k.button('Apply update', function () {
      if (ups.length >= 6) ups.shift();
      ups.push([L, R, V]); fresh = ups.length - 1; refresh(false);
    }, 'primary', 'Adds 4 to every cell from l to r, by writing just two marks in diff. Compare "writes with marks" with "writes cell by cell": the gap grows with every long range you apply.'),
    k.button('Clear', function () { ups = []; fresh = -1; refresh(false); })));
  body.appendChild(k.label('updates applied (the newest 6 are kept)'));
  body.appendChild(upsEl);
  body.appendChild(k.stage(diffT.el, bars.el));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'the two marks of the newest update'], ['frontier', 'earlier marks'], ['active', 'cell the pass is reading'], ['done', 'value rebuilt']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1000 });
});

/* ---------- 5. 2D prefix table: a rectangle as four overlapping rectangles ---------- */
DSA.viz('p04-2d', function (body, k) {
  var R = 5, C = 5;
  var M = [[3, 0, 1, 4, 2], [5, 6, 3, 2, 1], [1, 2, 0, 1, 5], [4, 1, 0, 1, 7], [1, 0, 3, 0, 5]];
  var r1 = 2, c1 = 1, r2 = 4, c2 = 3, anchor = null, P = [];
  var heads = [0, 1, 2, 3, 4], heads6 = [0, 1, 2, 3, 4, 5];
  var gM = k.grid({ rows: R, cols: C, rowHead: heads, colHead: heads, corner: 'r\\c' });
  var gP = k.grid({ rows: R + 1, cols: C + 1, rowHead: heads6, colHead: heads6, corner: 'P' });
  var vars = k.vars();
  function table() {
    P = [];
    for (var r = 0; r <= R; r++) { P.push([]); for (var c = 0; c <= C; c++) P[r].push(r && c ? M[r - 1][c - 1] + P[r - 1][c] + P[r][c - 1] - P[r - 1][c - 1] : 0); }
  }
  function build() {
    var f = [], cnt = [], r, c, total = 0, expr = '', reads = [];
    for (r = 0; r < R; r++) { cnt.push([]); for (c = 0; c < C; c++) cnt[r].push(null); }
    function add(ra, ca, s) { for (var a = 0; a < ra; a++) for (var b = 0; b < ca; b++) cnt[a][b] = (cnt[a][b] || 0) + s; }
    function snap(note, read, fin) { f.push({ cnt: k.clone(cnt), reads: reads.slice(), read: read, total: total, expr: expr, fin: fin, note: note }); }
    var want = 0;
    for (r = r1; r <= r2; r++) for (c = c1; c <= c2; c++) want += M[r][c];
    var name = 'rows ' + r1 + ' to ' + r2 + ', columns ' + c1 + ' to ' + c2;
    snap('You want the sum of the marked rectangle (' + name + '). The table on the right is built once: <b>P[r][c]</b> is the sum of every cell above row r and left of column c. Click two cells to choose another rectangle.', null);
    var A = P[r2 + 1][c2 + 1]; add(r2 + 1, c2 + 1, 1); total = A; expr = String(A); reads.push([r2 + 1, c2 + 1]);
    snap('Start with <b>P[' + (r2 + 1) + '][' + (c2 + 1) + '] = ' + A + '</b>: everything from the top-left corner down to the bottom-right cell of your rectangle. It holds the rectangle, plus extra cells above it and to its left.', [r2 + 1, c2 + 1]);
    var B = P[r1][c2 + 1]; add(r1, c2 + 1, -1); total -= B; expr += ' − ' + B; reads.push([r1, c2 + 1]);
    snap(r1 === 0 ? 'Subtract the strip above the rectangle. There is no row above row 0, so this reads <b>P[0][' + (c2 + 1) + '] = 0</b> from the row of zeros. No special case is needed.'
      : 'Subtract the strip above the rectangle: <b>P[' + r1 + '][' + (c2 + 1) + '] = ' + B + '</b> (rows 0 to ' + (r1 - 1) + '). Those cells are now counted zero times.', [r1, c2 + 1]);
    var D = P[r2 + 1][c1]; add(r2 + 1, c1, -1); total -= D; expr += ' − ' + D; reads.push([r2 + 1, c1]);
    snap(c1 === 0 ? 'Subtract the strip to the left. There is no column left of column 0, so this reads <b>P[' + (r2 + 1) + '][0] = 0</b> from the column of zeros.'
      : 'Subtract the strip to the left: <b>P[' + (r2 + 1) + '][' + c1 + '] = ' + D + '</b> (columns 0 to ' + (c1 - 1) + ').' + (r1 > 0 ? ' The top-left corner block sat in both strips, so it has now been subtracted twice. It is counted −1 times.' : ''), [r2 + 1, c1]);
    var E = P[r1][c1]; add(r1, c1, 1); total += E; expr += ' + ' + E; reads.push([r1, c1]);
    snap(r1 === 0 || c1 === 0 ? 'Add the corner back: <b>P[' + r1 + '][' + c1 + '] = 0</b>. The two strips did not overlap this time, so there is nothing to repair.'
      : 'Add the corner block back once: <b>P[' + r1 + '][' + c1 + '] = ' + E + '</b>. It was subtracted twice and should be subtracted once.', [r1, c1]);
    snap('Every cell inside the rectangle is counted once and every cell outside is counted zero times: ' + expr + ' = <b>' + total + '</b>. ' + ((r2 - r1 + 1) * (c2 - c1 + 1) === 1 ? 'That is the single cell you picked' : 'Adding the ' + ((r2 - r1 + 1) * (c2 - c1 + 1)) + ' cells one by one also gives ' + want) + '. The table needed 4 reads, whatever the size of the rectangle.', null, true);
    return f;
  }
  function inside(r, c) { return r >= r1 && r <= r2 && c >= c1 && c <= c2; }
  function draw(fr, i) {
    gM.set({ v: M, cls: function (r, c) {
      var n = fr.cnt[r][c];
      if (i === 0) return inside(r, c) ? 'active' : null;
      if (n == null) return inside(r, c) ? 'active' : null;
      if (n < 0) return 'bad';
      if (n === 0) return 'dim';
      return inside(r, c) ? 'done' : 'compare';
    } });
    gP.set({ v: P, cls: function (r, c) {
      if (fr.read && fr.read[0] === r && fr.read[1] === c) return 'active';
      if (fr.reads.some(function (p) { return p[0] === r && p[1] === c; })) return 'frontier';
      return (r === 0 || c === 0) ? 'dim' : null;
    } });
    vars.set({ 'rectangle': '(' + r1 + ',' + c1 + ') to (' + r2 + ',' + c2 + ')', 'so far': fr.expr ? fr.expr + ' = ' + fr.total : '–' });
  }
  gM.click = function (r, c) {
    if (!anchor) { anchor = [r, c]; r1 = r2 = r; c1 = c2 = c; }
    else { r1 = Math.min(anchor[0], r); r2 = Math.max(anchor[0], r); c1 = Math.min(anchor[1], c); c2 = Math.max(anchor[1], c); anchor = null; }
    player.set(build());
  };
  var presets = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    k.button('Whole grid', function () { r1 = 0; c1 = 0; r2 = R - 1; c2 = C - 1; anchor = null; player.set(build()); }),
    k.button('One cell in the middle', function () { r1 = r2 = 2; c1 = c2 = 2; anchor = null; player.set(build()); }));
  k.explain('Rectangle', 'Choose the rectangle to sum: click two corner cells of the matrix, or use a button. Whatever its size, the sum takes the same four reads of P, because the two cut-off strips are subtracted and their overlap, taken away twice, is added back once.', presets);
  body.appendChild(k.tools(presets));
  body.appendChild(k.stage(k.h('div', { class: 'p04-two' },
    k.h('div', k.label('the matrix (click two corners)'), gM.el),
    k.h('div', { class: 'ro' }, k.label('prefix table P, one row and column larger'), gP.el))));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'wanted / the P cell being read'], ['done', 'counted once, wanted'], ['compare', 'counted once, not wanted'], ['bad', 'counted −1 times'], ['frontier', 'P cells already read']]));
  table();
  var player = k.player({ frames: build(), draw: draw, interval: 1900 });
});
