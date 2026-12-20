/* Widgets for pages/26-interview-playbook.html
   p26-clock    the 45-minute interview as a timeline you scrub; a slider shows what a slow start costs
   p26-budget   constraint to complexity: pick n, see which O(.) classes finish in about a second
   p26-pattern  "which pattern?" decision tree: answer questions about the problem, land on a page
   p26-dryrun   testing aloud: a line-by-line trace of Two Sum on your input, with a buggy variant
   p26-java     Java pitfalls you can poke: Integer ==, a - b comparators, (lo + hi) / 2, mutable keys
   p26-planner  study planner: weeks and hours in, a week-by-week schedule over pages 00 to 41 out */
(function () {
  'use strict';

  function style() {
    if (document.getElementById('p26-style')) return;
    var st = document.createElement('style'); st.id = 'p26-style';
    st.textContent =
      '.p26-soft{font:600 12px var(--mono);fill:var(--text-soft)}' +
      '.p26-lab{font:650 12px var(--mono);fill:var(--text)}' +
      '.p26-cap{font:650 12px var(--sans);fill:var(--text-soft)}' +
      '.p26-needle{stroke:var(--accent);stroke-width:2.5}' +
      '.p26-axis{stroke:var(--border-strong);stroke-width:1.2}' +
      '.p26-grid{stroke:var(--border);stroke-width:1}' +
      '.p26-dash{stroke:var(--accent);stroke-width:2;stroke-dasharray:5 4}' +
      '.p26-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin-top:10px}' +
      '.p26-card{background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--f,var(--accent));border-radius:10px;padding:8px 11px;font-size:.88rem;line-height:1.45}' +
      '.p26-card .p26-k{display:block;font:750 .68rem var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft);margin-bottom:2px}' +
      '.p26-card code{font-size:.82rem}' +
      '.p26-trail{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}' +
      '.p26-chip{font:600 .8rem var(--sans);background:var(--bg-inset);border:1px solid var(--border);border-radius:99px;padding:3px 10px;cursor:pointer;color:var(--text)}' +
      '.p26-chip:hover{border-color:var(--accent)}' +
      '.p26-q{font:700 1rem var(--sans);margin:2px 0 4px;color:var(--text)}' +
      '.p26-qh{font-size:.84rem;color:var(--text-soft);margin:0 0 10px}' +
      '.p26-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}' +
      '.p26-opt{text-align:left;font:600 .9rem var(--sans);color:var(--text);background:var(--bg-card);border:1.5px solid var(--border);border-radius:10px;padding:9px 12px;cursor:pointer;line-height:1.35}' +
      '.p26-opt:hover,.p26-opt:focus-visible{border-color:var(--accent);background:var(--accent-soft)}' +
      '.p26-leaf{border:1.5px solid var(--v-done);border-radius:12px;padding:12px 14px;background:var(--bg-card)}' +
      '.p26-leaf h4{margin:0 0 4px;font-size:1.05rem}' +
      '.p26-leaf p{margin:6px 0;font-size:.9rem}' +
      '.p26-say{border-left:3px solid var(--accent);padding:4px 10px;margin:8px 0;font-style:italic;font-size:.9rem;color:var(--text)}' +
      '.p26-weeks{display:grid;gap:6px;margin-top:10px}' +
      '.p26-week{display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;align-items:start;border-bottom:1px dashed var(--border);padding-bottom:6px}' +
      '.p26-week>b{font:700 .8rem var(--sans);color:var(--text-soft);padding-top:4px}' +
      '.p26-pgs{display:flex;flex-wrap:wrap;gap:5px}' +
      '.p26-pg{display:inline-block;font:600 .8rem var(--sans);border:1px solid var(--border);border-left:5px solid var(--f,var(--border-strong));border-radius:7px;padding:3px 8px;background:var(--bg-card);color:var(--text);text-decoration:none}' +
      'a.p26-pg:hover{border-color:var(--accent)}' +
      '.p26-pg small{color:var(--text-soft);font-weight:600}' +
      '.p26-skip{font-size:.84rem;color:var(--text-soft);margin-top:8px}' +
      '.p26-res{font:650 .86rem var(--mono);margin:8px 0 0;display:grid;gap:4px}' +
      '.p26-res span{display:block}' +
      '.p26-yes{color:var(--green)}.p26-no{color:var(--red)}';
    document.head.appendChild(st);
  }

  function sup(e) {
    var m = { '-': '⁻', '.': '·', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    return String(e).split('').map(function (c) { return m[c] || c; }).join('');
  }
  /* a number from its log10: 3 -> "1,000", 9.2 -> "1.6 × 10⁹" */
  function fromLog(L) {
    if (L < 4) return Math.round(Math.pow(10, L)).toLocaleString('en-US');
    var e = Math.floor(L), m = Math.pow(10, L - e);
    if (m >= 9.95) { m = 1; e++; }
    if (m < 1.05) return '10' + sup(e);
    return m.toFixed(1) + ' × 10' + sup(e);
  }
  function timeFromLog(L) {           /* L = log10(seconds) */
    if (L < -3) return '< 1 ms';
    var s = Math.pow(10, L);
    if (L < 0) return Math.round(s * 1000) + ' ms';
    if (s < 100) return (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s';
    if (s < 3600) return Math.round(s / 60) + ' min';
    if (s < 86400 * 2) return Math.round(s / 3600) + ' h';
    if (s < 3.15e7 * 2) return Math.round(s / 86400) + ' days';
    if (L < 12) return fromLog(L - 7.5) + ' yr';
    return '> 10⁴ yr';
  }

  /* ------------------------------------------------------------------
     1. The 45-minute clock. Frames are fixed talking points for one
        example problem (LeetCode 560); their minute marks come from the
        schedule, which the "slow start" slider recomputes.
     ------------------------------------------------------------------ */
  DSA.viz('p26-clock', function (body, k) {
    style();
    var NAMES = ['Clarify', 'Brute force', 'Compare', 'Code', 'Test', 'Wrap up'];
    var POINTS = [
      [0, 0, 'You have just read the problem: count the contiguous subarrays whose sum is exactly k. Before any code, make sure you are solving the right problem.',
        'So I return how many runs add up to exactly k, not the runs themselves. Can the numbers be negative? How long can the array be?',
        'count subarrays with sum == k', 'Do you know the input size and the value range?'],
      [0, 0.6, 'Write your own small example and solve it by hand. It tests your reading of the problem, and you will reuse it in the test phase.',
        'Let me check with [1, -1, 1] and k = 1. The runs [1], [1, -1, 1] and the last [1] work, so the answer is 3. Is that right?',
        '[1,-1,1], k=1 → 3 · n ≤ 2·10⁴ · values −1000..1000', 'Has the interviewer confirmed your example?'],
      [1, 0, 'State the slow, correct solution and its cost. It proves you understand the problem and it is your fallback if time runs out.',
        'The direct way tries every start i and extends the end j with a running sum. There are n(n+1)/2 runs, so it is O(n²).',
        'brute: for i, for j: sum += a[j] · O(n²) time, O(1) space', 'Did you give the cost with a reason?'],
      [1, 0.6, 'Put a number on the cost and name the work the brute force repeats. The repeated work is the clue to the faster idea.',
        'With n = 2·10⁴ that is about 2·10⁸ additions: slow, maybe acceptable. The waste: every start adds up the same numbers again.',
        'waste: the same sums are recomputed for every start', 'Have you named what the brute force repeats?'],
      [2, 0, 'Test the candidate patterns against the constraints out loud. Rejecting one for a stated reason earns as much credit as picking one.',
        'A sliding window needs the sum to only grow as the window grows. Negative numbers break that, so the window cannot know when to shrink.',
        'sliding window ✗ (negatives)', 'Did you check the first pattern that came to mind against the constraints?'],
      [2, 0.5, 'Name the idea that removes the repeated work, give its cost, and get a nod before coding.',
        'Prefix sums: the sum of a[i..j] is P[j+1] − P[i]. For each prefix P I count earlier prefixes equal to P − k in a HashMap. O(n) time, O(n) space.',
        'prefix + map: ans += count[P − k] · O(n) / O(n)', 'Did the interviewer agree before you started typing?'],
      [3, 0, 'Start with the part that is easiest to get wrong: the starting state.',
        'I put {0: 1} in the map first. It stands for the empty prefix, so a run that starts at index 0 is counted.',
        'Map<Integer, Integer> count; count.put(0, 1);', 'Are your names readable: count, prefix, ans?'],
      [3, 0.35, 'Say the rule your loop keeps. If you cannot say it, the loop is probably wrong.',
        'Invariant: when I reach index j, the map holds how often each prefix sum a[0..i) appeared, for every i up to j.',
        '// count = prefix sums seen before j', 'Have you said the invariant aloud?'],
      [3, 0.7, 'Call out each order-of-operations choice as you make it. Bugs hide in the order.',
        'I look up P − k before I add P. If I added first, with k = 0 the empty run would count itself.',
        'ans += count.getOrDefault(prefix − k, 0); count.merge(prefix, 1, Integer::sum);', 'Can you explain every line in one sentence?'],
      [3, 1, 'Coding time is over. If you are not finished, say what is missing instead of typing in silence.',
        'The loop is done; only the return is left. Let me test it before I tidy anything.',
        'return ans;', 'Protect at least 5 minutes for testing.'],
      [4, 0, 'Run your own example through the code you wrote, not the code you meant to write. Say each variable change.',
        'j = 0: prefix 1, look for 0, found once, ans 1. j = 1: prefix 0, look for −1, none. j = 2: prefix 1, look for 0, found twice, ans 3. Matches.',
        'prefix 1, 0, 1 → ans 1, 1, 3 ✓', 'Did the trace match the answer you worked out by hand?'],
      [4, 0.6, 'Then try the edges where code usually breaks.',
        'Empty array: the loop never runs, answer 0. [0, 0] with k = 0: three runs, and the code gives 3. The largest prefix is 2·10⁴ × 1000, which fits in an int.',
        '[] → 0 ✓ · [0,0], k=0 → 3 ✓ · |prefix| ≤ 2·10⁷ fits', 'Did you try empty, one item, all equal and the extremes?'],
      [5, 0, 'Close with both costs, each with its reason.',
        'O(n) time, because each index is visited once and the map work is O(1) on average. O(n) space, for the map in the worst case.',
        'O(n) time · O(n) space', 'Did you give time and space, with reasons?'],
      [5, 0.6, 'Offer the natural follow-up before you are asked. It shows you know where your solution stops working.',
        'If every number were positive, a sliding window would need only O(1) space. If the numbers arrived as a stream, this code already works.',
        'follow-ups: all positive → window · stream → same code', 'Leave a minute for your own questions.']
    ];
    var extra = 0, sched = [];
    function schedule() {
      var pre = [4, 4, 6].map(function (d) { return d * (14 + extra) / 14; });
      var R = 13 - extra, wrap = k.clamp(R - 7, 2, 6), test = R - wrap;
      var d = pre.concat([18, test, wrap]), t = 0;
      return d.map(function (len) { var s = { a: t, len: len }; t += len; return s; });
    }
    var X0 = 12, W = 416, Y = 40, H = 30;
    function px(m) { return X0 + W * m / 45; }
    var svg = k.s('svg', { viewBox: '0 0 440 104', role: 'img', 'aria-label': 'interview timeline in six phases' });
    var blocks = [], nums = [];
    for (var i = 0; i < 6; i++) {
      var g = k.s('g', { class: 'g-node' }, k.s('rect', { y: Y, height: H, rx: 6 }), k.s('text', { y: Y + H / 2, text: String(i + 1) }));
      blocks.push(g); svg.appendChild(g);
    }
    [0, 5, 10, 15, 20, 25, 30, 35, 40, 45].forEach(function (m) {
      svg.appendChild(k.s('text', { class: 'p26-soft', x: px(m), y: 90, 'text-anchor': 'middle', text: m }));
    });
    svg.appendChild(k.s('text', { class: 'p26-cap', x: 440, y: 104, 'text-anchor': 'end', text: 'minutes' }));
    var needle = k.s('line', { class: 'p26-needle viz-glide', x1: 0, x2: 0, y1: Y - 10, y2: Y + H + 8 });
    var nlab = k.s('text', { class: 'p26-lab', y: Y - 16, 'text-anchor': 'middle' });
    svg.appendChild(needle); svg.appendChild(nlab);

    var vars = k.vars();
    function card(key, cls) {
      var v = k.h('div'); var c = k.h('div', { class: 'p26-card ' + (cls || '') }, k.h('span', { class: 'p26-k', text: key }), v);
      c.v = v; return c;
    }
    var cSay = card('Say', 's-active'), cWrite = card('Write on the board', 's-frontier'), cCheck = card('Check before moving on', 's-done');
    var cards = k.h('div', { class: 'p26-cards' }, cSay, cWrite, cCheck);

    var slider = k.slider({ label: 'extra minutes spent before coding', name: 'Extra minutes before coding', min: 0, max: 10, value: 0, width: 220,
      help: 'Minutes lost before the first line of code, spread over the first three phases. Coding still needs about 18 minutes, so the delay comes out of the end: first the wrap-up shrinks, then the test phase. From 8 extra minutes testing is under 4 minutes and turns red.',
      on: function (v) { extra = v; build(); } });
    body.appendChild(k.tools(slider));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['done', 'phase finished'], ['active', 'phase now'], ['bad', 'testing squeezed under 4 minutes']]));
    body.appendChild(cards);
    body.appendChild(vars.el);

    function draw(f) {
      sched.forEach(function (s, j) {
        var r = blocks[j].firstChild, x = px(s.a), w = Math.max(px(s.a + s.len) - x - 2, 2);
        r.setAttribute('x', x); r.setAttribute('width', w);
        blocks[j].lastChild.setAttribute('x', x + w / 2);
        blocks[j].lastChild.style.opacity = w < 14 ? 0 : 1;
        var st = j < f.ph ? 'done' : j === f.ph ? 'active' : null;
        if (j === 4 && s.len < 4) st = 'bad';
        blocks[j].setAttribute('class', 'g-node' + (st ? ' s-' + st : ''));
      });
      var x = px(f.t);
      needle.setAttribute('x1', x); needle.setAttribute('x2', x);
      nlab.setAttribute('x', k.clamp(x, 30, 410)); nlab.textContent = 'minute ' + Math.round(f.t);
      cSay.v.textContent = '“' + f.say + '”';
      cWrite.v.innerHTML = '<code>' + k.esc(f.write) + '</code>';
      cCheck.v.textContent = f.check;
      var testLen = sched[4].len;
      vars.set({ 'phase': (f.ph + 1) + ' · ' + NAMES[f.ph], 'minute': Math.round(f.t) + ' of 45', 'time left to test': (Math.round(testLen * 10) / 10) + ' min' });
    }
    var player = k.player({ frames: [], draw: draw, interval: 2600 });
    function build() {
      sched = schedule();
      var testLen = sched[4].len;
      var frames = POINTS.map(function (p) {
        var s = sched[p[0]], t = s.a + s.len * p[1];
        var warn = '';
        if (p[0] === 4 && testLen < 4) warn = ' <b>You started coding ' + extra + ' minutes late, so testing has shrunk to ' + (Math.round(testLen * 10) / 10) + ' minutes.</b> That is when untested bugs reach the interviewer.';
        if (p[0] === 3 && p[1] === 0 && extra > 0) warn = ' You are ' + extra + ' minutes behind the plan. Coding still needs about 18 minutes, so the time comes out of testing and the wrap-up.';
        return { ph: p[0], t: t, say: p[3], write: p[4], check: p[5],
          note: '<b>Minute ' + Math.round(t) + ' · ' + NAMES[p[0]] + '.</b> ' + p[2] + warn };
      });
      player.set(frames);
    }
    build();
  });

  /* ------------------------------------------------------------------
     2. Constraint to complexity. Everything is done in log10 so 2^n and
        n! for n = 10^9 never overflow.
     ------------------------------------------------------------------ */
  DSA.viz('p26-budget', function (body, k) {
    style();
    var NS = [5, 8, 10, 12, 15, 20, 25, 50, 100, 300, 500, 1000, 2000, 5000, 1e4, 3e4, 1e5, 3e5, 1e6, 1e7, 1e8, 1e9, 1e12];
    var idx = 16, RATE = 8;
    function lgFact(n) { if (n < 2) return 0; if (n < 200) { var s = 0; for (var i = 2; i <= n; i++) s += Math.log10(i); return s; } return (n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n)) / Math.LN10; }
    var CLASSES = [
      { o: 'O(log n)', f: function (n) { return Math.log10(Math.max(1, Math.log2(n))); }, use: 'binary search over a range of values, or a formula; the input is a number, not a list you read' },
      { o: 'O(n)', f: function (n) { return Math.log10(n); }, use: 'one or two passes: a hash map, two pointers, a sliding window, prefix sums, a monotonic stack' },
      { o: 'O(n log n)', f: function (n) { return Math.log10(n * Math.max(1, Math.log2(n))); }, use: 'sort first, a heap, binary search inside a loop, or divide and conquer' },
      { o: 'O(n²)', f: function (n) { return 2 * Math.log10(n); }, use: 'every pair: two nested loops, or a 2D DP table such as edit distance' },
      { o: 'O(n³)', f: function (n) { return 3 * Math.log10(n); }, use: 'three nested loops: interval DP or Floyd–Warshall' },
      { o: 'O(2ⁿ)', f: function (n) { return n * Math.log10(2); }, use: 'every subset: backtracking with pruning, or bitmask DP' },
      { o: 'O(n!)', f: lgFact, use: 'every ordering: permutations with pruning' }
    ];
    var X0 = 92, X1 = 362, LMAX = 20;
    function px(L) { return X0 + (X1 - X0) * k.clamp(L, 0, LMAX) / LMAX; }
    var rowH = 34, top = 26;
    var svg = k.s('svg', { viewBox: '0 0 440 ' + (top + CLASSES.length * rowH + 30), role: 'img', 'aria-label': 'steps needed by each complexity class' });
    var gGrid = k.s('g'); svg.appendChild(gGrid);
    [0, 5, 10, 15, 20].forEach(function (e) {
      gGrid.appendChild(k.s('line', { class: 'p26-grid', x1: px(e), x2: px(e), y1: top - 6, y2: top + CLASSES.length * rowH }));
      gGrid.appendChild(k.s('text', { class: 'p26-soft', x: px(e), y: top + CLASSES.length * rowH + 16, 'text-anchor': 'middle', text: '10' + sup(e) }));
    });
    var rows = CLASSES.map(function (c, i) {
      var y = top + i * rowH;
      svg.appendChild(k.s('text', { class: 'p26-lab', x: 0, y: y + 17, text: c.o }));
      var g = k.s('g', { class: 'g-node' }, k.s('rect', { class: 'viz-glide', x: X0, y: y + 5, height: 20, rx: 5, width: 2 }));
      svg.appendChild(g);
      var t = k.s('text', { class: 'p26-lab', x: 440, y: y + 19, 'text-anchor': 'end' });
      svg.appendChild(t);
      return { g: g, t: t };
    });
    var budget = k.s('line', { class: 'p26-dash viz-glide', y1: top - 12, y2: top + CLASSES.length * rowH });
    var blab = k.s('text', { class: 'p26-cap', y: top - 14, 'text-anchor': 'middle', text: '≈ 1 second' });
    svg.appendChild(budget); svg.appendChild(blab);
    svg.appendChild(k.s('text', { class: 'p26-cap', x: (X0 + X1) / 2, y: top + CLASSES.length * rowH + 30, 'text-anchor': 'middle', text: 'steps needed (log scale)' }));

    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function fmtN(n) { return n >= 1e4 ? fromLog(Math.log10(n)) : n.toLocaleString('en-US'); }
    var sl = k.slider({ label: 'n =', name: 'n', min: 0, max: NS.length - 1, value: idx, width: 220,
      help: 'The largest input size from the problem statement. Bars grow with n; the slowest class still left of the dashed line is the one to aim for. n = 10⁵ allows O(n log n) but not O(n²); n = 20 allows O(2ⁿ).', fmt: function (v) { return fmtN(NS[v]); }, on: function (v) { idx = v; render(); } });
    var seg = k.seg([[7, '10⁷ steps/s'], [8, '10⁸ steps/s'], [9, '10⁹ steps/s']], RATE, function (v) { RATE = v; render(); }, { name: 'Speed',
      help: 'How many simple steps your code does in a second; it moves the dashed line. <b>10⁸</b> is the usual rule for Java. Use <b>10⁷</b> when each step touches a HashMap or makes objects, and <b>10⁹</b> for a tight loop over an <code>int[]</code>. A bar near the line can flip from fits to too slow.' });
    body.appendChild(k.tools(sl, seg));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['done', 'well under a second'], ['compare', 'a few seconds: only with tight code'], ['bad', 'too slow']]));
    body.appendChild(out);

    function render() {
      var n = NS[idx], best = null;
      rows.forEach(function (r, i) {
        var L = CLASSES[i].f(n), secs = L - RATE;
        var st = L <= RATE ? 'done' : L <= RATE + 1 ? 'compare' : 'bad';
        if (L <= RATE) best = i;
        r.g.setAttribute('class', 'g-node s-' + st);
        r.g.firstChild.setAttribute('width', Math.max(3, px(L) - X0));
        r.t.textContent = timeFromLog(secs);
        r.t.setAttribute('class', 'p26-lab');
      });
      var bx = px(RATE);
      budget.setAttribute('x1', bx); budget.setAttribute('x2', bx); blab.setAttribute('x', bx);
      var msg = '<b>n = ' + fmtN(n) + '.</b> ';
      if (best == null) msg += 'Even reading the input takes longer than a second at this rate. The answer must come from a formula or from a search over values, not from touching every item.';
      else {
        var c = CLASSES[best], L = c.f(n);
        msg += 'At 10' + sup(RATE) + ' simple steps per second, the slowest class that still fits is <b>' + c.o + '</b>: about ' + fromLog(L) + ' steps. That points to ' + c.use + '.';
        if (best + 1 < CLASSES.length) {
          var nx = CLASSES[best + 1];
          msg += ' The next class, ' + nx.o + ', needs ' + fromLog(nx.f(n)) + ' steps: about ' + timeFromLog(nx.f(n) - RATE) + '.';
        }
      }
      out.firstChild.innerHTML = msg;
    }
    render();
  });

  /* ------------------------------------------------------------------
     3. Which pattern? A decision tree. Inner nodes ask one question;
        leaves name the pattern, its cost, a sentence to say and a page.
     ------------------------------------------------------------------ */
  DSA.viz('p26-pattern', function (body, k) {
    style();
    function L(name, cost, href, say, watch, ex, drill) { return { leaf: true, name: name, cost: cost, href: href, say: say, watch: watch, ex: ex || [], drill: drill }; }
    var T = {
      root: { q: 'What does the input look like?', hint: 'Start from the shape of the data. Most patterns belong to one shape.', a: [
        ['An array or a string', 'arr'], ['A grid of cells', 'grid'], ['A graph: things and links between them', 'graph'],
        ['A tree', 'tree'], ['A list of intervals (start, end)', 'intv'], ['"Design a class" or a stream of events', 'design'], ['One or two numbers', 'num']] },
      arr: { q: 'What does the question ask for?', hint: 'Read the last sentence of the problem. The noun it asks for names the pattern more often than the story does.', a: [
        ['A pair or triple that hits a target', 'pair'], ['The best or the count of contiguous runs (subarray, substring)', 'run'],
        ['The k largest, k smallest or k most frequent', L('Heap of size k, or quickselect', 'O(n log k) with a heap; O(n) average with quickselect', '12-heaps.html#topk',
          'A min-heap of size k keeps the k largest seen so far; its top is the weakest survivor, so each new item costs O(log k).',
          'If k is close to n, sorting is simpler and just as fast. Quickselect changes the input and is O(n²) in its worst case.',
          [['LC 215', '06-sorting.html#lc215'], ['LC 347', '12-heaps.html#lc347']], 'p-drill-2-top-k-elements-4-algorithms')],
        ['For each item, the next bigger or smaller one', L('Monotonic stack', 'O(n): each index is pushed once and popped once', '09-stacks-queues.html#monotonic',
          'I keep a stack of indexes still waiting for their answer, in decreasing order. A bigger value pops and answers everyone smaller than it.',
          'Store indexes, not values, when the answer is a distance. Decide whether ties pop.', [['LC 739', '09-stacks-queues.html#lc739']])],
        ['Find a value in sorted data, or the smallest value that works', L('Binary search', 'O(log n) per search, because each step halves what is left', '07-binary-search.html#answer',
          'The check "does value x work?" is false up to some point and true after it, so I can binary search for that point.',
          'Write down what lo and hi mean before coding. Most bugs are an off-by-one at the boundary.', [['LC 704', '07-binary-search.html#lc704'], ['LC 875', '07-binary-search.html#lc875']])],
        ['Many range-sum questions on the same array', 'range'],
        ['Every subset, permutation or combination', L('Backtracking', 'O(2ⁿ) or O(n!) outputs, so only for small n (about 20 or less)', '10-recursion-backtracking.html#backtracking',
          'I build one choice at a time, recurse, then undo the choice. Pruning cuts branches that cannot lead to an answer.',
          'Copy the current list when you save an answer; otherwise every saved answer is the same list.', [['LC 78', '10-recursion-backtracking.html#lc78'], ['LC 46', '10-recursion-backtracking.html#lc46']])],
        ['A count of ways, a minimum cost, or a longest subsequence', 'dp'],
        ['Duplicates, groups, or "have I seen this?"', L('Hash map or hash set', 'O(n) on average: each lookup is O(1) expected', '01-arrays-hashing.html#hashmap-inside',
          'A HashMap from value to index (or to a count) answers "have I seen this before?" in O(1) on average.',
          'Keys must not change after insertion, and arrays make bad keys because they hash by identity.', [['LC 1', '01-arrays-hashing.html#lc1'], ['LC 128', '01-arrays-hashing.html#lc128']])],
        ['Many words, and questions about their prefixes', L('Trie', 'O(length of the word) per insert or lookup', '13-tries.html#autocomplete',
          'A trie shares common prefixes, so finding all words that start with "ca" walks two nodes and then the subtree.',
          'A trie of many short strings uses much more memory than a HashSet. Use it only when prefixes matter.', [['LC 208', '13-tries.html#lc208']])],
        ['Find a pattern inside a long text', L('KMP or rolling hash', 'O(n + m) instead of O(n·m)', '14-strings-advanced.html#kmp',
          'KMP precomputes, for each prefix of the pattern, how far it can fall back, so the text pointer never moves backwards.',
          'For a single short pattern, indexOf is fine and the interviewer may accept it. Say so.', [['LC 28', '14-strings-advanced.html#lc28']])]] },
      pair: { q: 'Is the array sorted, or may you sort it and lose the original positions?', hint: 'Sorting costs O(n log n) and destroys indexes. A map costs O(n) memory.', a: [
        ['Yes, sorted (or positions do not matter)', L('Two pointers from both ends', 'O(n) after sorting, O(1) extra space', '02-two-pointers.html#ksum',
          'With a sorted array, if the sum is too small I move the left pointer right; if too big, the right pointer left. Each step rules out one value for good.',
          'For triples, fix one item and run two pointers on the rest: O(n²). Skip equal neighbours to avoid duplicate answers.', [['LC 167', '02-two-pointers.html#lc167'], ['LC 15', '02-two-pointers.html#lc15']], 'p-drill-1-find-a-pair-summing-to-target-3-algorithms')],
        ['No, and I must return the original indexes', L('Hash map of complements', 'O(n) time, O(n) space', '01-arrays-hashing.html#hashmap-inside',
          'For each number I look up target minus that number among the numbers already seen, then add the current one.',
          'Look up before you insert, or an item can pair with itself.', [['LC 1', '01-arrays-hashing.html#lc1']], 'p-drill-1-find-a-pair-summing-to-target-3-algorithms')]] },
      run: { q: 'Can the measure only get worse as the run grows (all numbers positive, "at most k distinct", "no repeats")?', hint: 'This property, called monotonic, is what a sliding window needs.', a: [
        ['Yes', L('Sliding window', 'O(n): each index enters and leaves the window once', '03-sliding-window.html#variable',
          'I grow the right end; while the window breaks the rule, I shrink the left end. Both ends only move forward.',
          'One negative number breaks it silently. Check the constraints before you choose it.', [['LC 3', '03-sliding-window.html#lc3']], 'p-drill-7-best-contiguous-stretch-window-vs-prefix-m')],
        ['No: negatives, and the rule is "sum equals k"', L('Prefix sums with a hash map', 'O(n) time, O(n) space', '04-prefix-sum.html#hashmap',
          'A run i..j sums to k when prefix[j+1] − prefix[i] = k, so I count earlier prefixes equal to prefix − k.',
          'Seed the map with {0: 1} for the empty prefix, and look up before you insert.', [['LC 560', '04-prefix-sum.html#lc560']], 'p-drill-7-best-contiguous-stretch-window-vs-prefix-m')],
        ['No: I want the largest sum of any run', L("Kadane's running best", 'O(n) time, O(1) space', '18-dp-1d.html#lc53',
          'The best run ending here is either this number alone or this number added to the best run ending one step earlier.',
          'For a maximum product, keep both the largest and the smallest product, because a negative times a negative flips.', [['LC 53', '18-dp-1d.html#lc53']], 'p-drill-7-best-contiguous-stretch-window-vs-prefix-m')]] },
      range: { q: 'Does the array change between the questions?', hint: 'The mix of updates and queries decides the structure.', a: [
        ['No, it never changes', L('Prefix sum array', 'O(n) to build, then O(1) per query', '04-prefix-sum.html#concepts',
          'P[i] is the sum of the first i items, so the sum of i..j is P[j+1] − P[i], one subtraction.',
          'Use long for the sums if values times n can pass 2.1 billion.', [['LC 238', '04-prefix-sum.html#lc238']], 'p-drill-6-sum-of-a-range-many-times-4-structures')],
        ['Yes, single items change', L('Fenwick tree or segment tree', 'O(log n) per update and per query', '24-advanced-structures.html#fenwick',
          'A Fenwick tree stores partial sums over blocks whose sizes are powers of two, so both an update and a prefix sum touch about log₂ n slots.',
          'For a range minimum, a Fenwick tree does not work (you cannot subtract a minimum out); use a segment tree.', [['LC 307', '24-advanced-structures.html#lc307']], 'p-drill-6-sum-of-a-range-many-times-4-structures')]] },
      dp: { q: 'How many sequences does the problem compare?', hint: 'Dynamic programming stores the answer to each smaller version of the problem so it is computed once.', a: [
        ['One sequence (stairs, coins, houses)', L('1D dynamic programming', 'O(n) states, each built from a few earlier ones', '18-dp-1d.html#recipe',
          'Let dp[i] be the answer for the first i items. dp[i] depends only on dp[i−1] and dp[i−2], so I fill it left to right.',
          'Define dp[i] in one sentence before writing the recurrence. Most DP bugs come from a vague definition.', [['LC 322', '18-dp-1d.html#lc322']])],
        ['Two strings or sequences', L('2D dynamic programming table', 'O(n·m) cells, each from its three neighbours', '19-dp-2d.html#lcs',
          'dp[i][j] is the answer for the first i characters of one string and the first j of the other.',
          'One extra row and column for the empty prefix remove most edge cases.', [['LC 1143', '19-dp-2d.html#lc1143'], ['LC 72', '19-dp-2d.html#lc72']])],
        ['Choose items under a weight or sum limit', L('Knapsack DP', 'O(n · capacity)', '19-dp-2d.html#knapsack',
          'dp[c] is the best value with capacity c; for each item I update capacities from high to low so the item is used once.',
          'Looping capacities from low to high lets an item be used many times (the unbounded version).', [['LC 416', '19-dp-2d.html#lc416']])]] },
      grid: { q: 'What do you need from the grid?', hint: 'A grid is a graph: each cell is a node joined to its 4 neighbours.', a: [
        ['Count or fill connected regions', L('Flood fill with DFS or BFS', 'O(rows × cols): each cell is visited once', '15-graphs-basics.html#grids',
          'For each unvisited land cell I start a flood fill that marks its whole island, and count how many fills I start.',
          'A recursive DFS on a 1000 × 1000 grid can overflow the Java stack. Use BFS or an explicit stack.', [['LC 200', '15-graphs-basics.html#lc200']], 'p-drill-3-count-the-connected-groups-3-algorithms')],
        ['Moves only right or down; count paths or minimum sum', L('Grid DP', 'O(rows × cols)', '19-dp-2d.html#grid',
          'Because moves only go right or down, each cell depends on the cell above and the cell to the left, which are already filled.',
          'If moves can go in all four directions there are cycles and DP no longer works: use a graph search.', [['LC 64', '19-dp-2d.html#lc64']], 'p-drill-4-cheapest-path-through-a-grid-4-algorithms')],
        ['Shortest path, every step costs the same', L('Breadth-first search', 'O(rows × cols)', '15-graphs-basics.html#bfs',
          'BFS visits cells in rings of equal distance, so the first time it reaches the target is the shortest path.',
          'Mark a cell visited when you add it to the queue, not when you take it out, or cells are queued many times.', [['LC 1091', '15-graphs-basics.html#lc1091']], 'p-drill-4-cheapest-path-through-a-grid-4-algorithms')],
        ['Shortest path, cells cost different amounts', L("Dijkstra's algorithm", 'O(V log V) with a binary heap', '17-shortest-paths.html#dijkstra',
          'A priority queue always expands the cheapest cell found so far; with no negative costs, that cell\'s cost is final.',
          'Skip queue entries whose cost is worse than the best already known (lazy deletion).', [['LC 1631', '17-shortest-paths.html#lc1631']], 'p-drill-4-cheapest-path-through-a-grid-4-algorithms')],
        ['Something spreads from many cells at once', L('Multi-source BFS', 'O(rows × cols)', '15-graphs-basics.html#multisource',
          'I put every source in the queue at distance 0, then run one BFS. Each ring is one more minute of spreading.',
          'Running a separate BFS from each source is O(sources × cells).', [['LC 994', '15-graphs-basics.html#lc994']])],
        ['Rotate, spiral or transform it in place', L('Index arithmetic on the matrix', 'O(rows × cols)', '05-matrix.html#spiral',
          'I keep four boundaries (top, bottom, left, right) and shrink one after each side is walked.',
          'Draw a 3 × 3 and a 3 × 4 example; odd and non-square sizes catch most bugs.', [])]] },
      graph: { q: 'What do you need from the graph?', hint: 'Write down whether edges have weights and directions before choosing.', a: [
        ['Is there a path, or how many separate groups?', 'conn'],
        ['An order that respects dependencies', L('Topological sort', 'O(V + E)', '16-graphs-advanced.html#topo',
          'I repeatedly take a node with no remaining prerequisites (in-degree 0). If some nodes are never taken, there is a cycle.',
          'Check the cycle case: the problem usually wants an empty answer or false.', [['LC 207', '16-graphs-advanced.html#lc207']])],
        ['The shortest path', 'sp'],
        ['Connect everything at the least total cost', L('Minimum spanning tree (Kruskal or Prim)', 'O(E log E)', '17-shortest-paths.html#mst',
          'Kruskal sorts edges by weight and adds each one unless union-find says it would close a cycle.',
          'An MST minimises the total, not the path between two given nodes.', [['LC 1584', '17-shortest-paths.html#lc1584']])],
        ['Split the nodes into two sides with no edge inside a side', L('Bipartite check (two-colouring)', 'O(V + E)', '16-graphs-advanced.html#bipartite',
          'I colour a node, give its neighbours the other colour with BFS, and fail if two neighbours share a colour.',
          'The graph may be disconnected: start a search from every uncoloured node.', [['LC 785', '16-graphs-advanced.html#lc785']])]] },
      conn: { q: 'Do edges arrive one at a time, with questions in between?', hint: 'A one-off question and a changing graph want different tools.', a: [
        ['No, the graph is given once', L('DFS or BFS over each component', 'O(V + E)', '15-graphs-basics.html#dfs',
          'I start a search from every unvisited node; each start is a new component.',
          'Keep a visited set; without it a cycle loops forever.', [['LC 200', '15-graphs-basics.html#lc200']], 'p-drill-3-count-the-connected-groups-3-algorithms')],
        ['Yes, edges keep arriving', L('Union-find', 'almost O(1) per operation with path compression and union by rank', '16-graphs-advanced.html#unionfind',
          'Each group has one representative. Adding an edge merges two groups; asking "same group?" compares representatives.',
          'Union-find cannot remove edges. If edges disappear, think again.', [['LC 684', '16-graphs-advanced.html#lc684']], 'p-drill-3-count-the-connected-groups-3-algorithms')]] },
      sp: { q: 'What do the edges cost?', hint: 'The weights choose the algorithm.', a: [
        ['Nothing, or all the same', L('Breadth-first search', 'O(V + E)', '15-graphs-basics.html#bfs',
          'With equal weights, the number of edges is the cost, and BFS finds the fewest edges.',
          'BFS is wrong as soon as weights differ.', [['LC 1091', '17-shortest-paths.html#lc1091']], 'p-drill-4-cheapest-path-through-a-grid-4-algorithms')],
        ['Different, never negative', L("Dijkstra's algorithm", 'O((V + E) log V)', '17-shortest-paths.html#dijkstra',
          'A min-heap hands me the closest unsettled node; its distance cannot improve later because no edge is negative.',
          'Negative edges break it without an error message: it simply returns wrong distances.', [['LC 743', '17-shortest-paths.html#lc743']])],
        ['Some are negative, or the number of hops is limited', L('Bellman-Ford', 'O(V · E)', '17-shortest-paths.html#bellman',
          'I relax every edge V − 1 times; a path with at most i edges is correct after round i.',
          'With a hop limit, copy the distance array each round so one round cannot use two new edges.', [['LC 787', '17-shortest-paths.html#lc787']])],
        ['I need every pair, and there are a few hundred nodes', L('Floyd–Warshall', 'O(V³)', '17-shortest-paths.html#floyd',
          'For each middle node m, I check whether going i → m → j beats the best i → j so far.',
          'V = 500 gives 1.25 × 10⁸ steps: fine. V = 5000 does not fit.', [])]] },
      tree: { q: 'What does the question ask about the tree?', hint: 'Most tree answers are a recursive function that returns something from each subtree.', a: [
        ['Something level by level', L('BFS with a queue', 'O(n)', '11-trees.html#traversals',
          'I take the queue size at the start of each level, so I know where one level ends.',
          'Check for a null root first.', [['LC 102', '11-trees.html#lc102']])],
        ['Depth, paths, or a value computed from the subtrees', L('DFS that returns a value', 'O(n), O(height) stack', '11-trees.html#traversals',
          'Each call returns the answer for its subtree, and the parent combines the two children.',
          'When the answer is not what you return (for example, a diameter), keep it in a separate variable.', [])],
        ['Sorted order or the kth smallest in a BST', L('In-order traversal', 'O(h + k)', '11-trees.html#bst',
          'An in-order walk of a binary search tree visits the keys in sorted order, so I stop at the kth.',
          'Validating a BST needs bounds passed down, not just a check against each child.', [['LC 230', '11-trees.html#lc230']])],
        ['The lowest common ancestor of two nodes', L('Lowest common ancestor by recursion', 'O(n)', '11-trees.html#lca',
          'If the two targets are found in different subtrees of a node, that node is the answer.',
          'In a BST you can use the ordering and walk down in O(h).', [['LC 236', '11-trees.html#lc236']])]] },
      intv: { q: 'What do you need from the intervals?', hint: 'Almost every interval problem starts by sorting; the question is by start or by end.', a: [
        ['Merge the ones that overlap', L('Sort by start, then merge', 'O(n log n)', '21-greedy-intervals.html#intervals',
          'After sorting by start, an interval overlaps the last merged one exactly when its start is not past that one\'s end.',
          'Decide whether touching ends ([1,2] and [2,3]) count as overlapping.', [['LC 56', '21-greedy-intervals.html#lc56']])],
        ['The most that overlap at one time (meeting rooms)', L('Sweep line or a min-heap of end times', 'O(n log n)', '21-greedy-intervals.html#rooms',
          'I sort all starts and ends; a start adds one room, an end frees one, and the running maximum is the answer.',
          'When a meeting ends exactly as another starts, process the end first.', [['LC 253', '21-greedy-intervals.html#lc253']], 'p-drill-5-how-many-meeting-rooms-4-algorithms')],
        ['Keep as many as possible without overlap', L('Greedy by earliest end', 'O(n log n)', '21-greedy-intervals.html#schedule',
          'Always keep the interval that ends first: it leaves the most room for the rest.',
          'Sorting by start instead gives wrong answers. Have a counterexample ready.', [['LC 435', '21-greedy-intervals.html#lc435']])]] },
      design: { q: 'What must the class do fast?', hint: 'Design questions combine two structures so each operation is cheap.', a: [
        ['get and put, throwing out the oldest used entry', L('LRU cache: hash map plus doubly linked list', 'O(1) per get and put', '24-advanced-structures.html#lru',
          'The map finds a node in O(1); the list keeps nodes in order of use, so moving or removing one is O(1).',
          'In production, Caffeine\'s W-TinyLFU keeps more of the useful entries than plain LRU (page 31).', [['LC 146', '24-advanced-structures.html#lc146']])],
        ['A running median of a stream', L('Two heaps', 'O(log n) per insert, O(1) median', '12-heaps.html#median',
          'A max-heap holds the smaller half and a min-heap the larger half; I keep their sizes within one.',
          'Rebalance after every insert, not only when asked for the median.', [['LC 295', '12-heaps.html#lc295']])],
        ['Find the nearest key at or below a value', L('TreeMap (balanced BST)', 'O(log n) per operation', '24-advanced-structures.html#treemap',
          'TreeMap.floorKey(x) returns the largest key at or below x in O(log n), because the tree is kept balanced.',
          'floorKey returns null when nothing is below x. Check it.', [['LC 981', '24-advanced-structures.html#lc981']])],
        ['Limit or count events in the last N seconds', L('Queue of timestamps, or a token bucket', 'O(1) amortized per event', '32-rate-limiting-scheduling.html#token-bucket',
          'A queue of timestamps drops entries older than N seconds from the front; its size is the count. A token bucket needs only two numbers.',
          'At scale the limit must be shared across servers, usually in Redis (page 32).', [])],
        ['Count distinct items or test membership on a huge stream', L('Probabilistic structures', 'kilobytes instead of gigabytes, with a known error', '28-probabilistic-structures.html#choose',
          'HyperLogLog estimates distinct counts within about 1% in a few kilobytes; a Bloom filter answers "maybe present" or "definitely not".',
          'Say the error you accept out loud. If the answer must be exact, these do not apply.', [])]] },
      num: { q: 'What kind of number problem is it?', hint: 'Small n and huge values point to very different tools.', a: [
        ['n is at most about 20 and I must try choices', L('Bitmask DP or backtracking', 'O(2ⁿ · n)', '20-dp-advanced.html#bitmask',
          'A subset of 20 items fits in one int; dp[mask] stores the answer for that subset.',
          'n = 20 gives about 2 × 10⁷ steps: fine. n = 30 gives 3 × 10¹⁰: not fine.', [])],
        ['Bits: the single number, powers of two, flags', L('Bit manipulation', 'O(n) or O(number of bits)', '22-bit-manipulation.html#xor',
          'x ^ x = 0 and x ^ 0 = x, so XOR of all numbers leaves the one that appears once.',
          'In Java, >> keeps the sign and >>> fills with zeros.', [['LC 136', '22-bit-manipulation.html#lc136']])],
        ['Huge answers "modulo 10⁹ + 7", primes, gcd, powers', L('Modular arithmetic and fast power', 'O(log n) for a power', '23-math-geometry.html#modular',
          'I take the remainder after every multiplication, in long, so the numbers never overflow.',
          'A product of two ints below 10⁹ + 7 overflows int; multiply in long.', [['LC 50', '23-math-geometry.html#lc50']])],
        ['The answer is a number, and I can check whether a guess is big enough', L('Binary search on the answer', 'O(log range × cost of one check)', '07-binary-search.html#answer',
          'If x works then every bigger x works too, so I binary search for the smallest x that works.',
          'Make sure the check really is monotonic; otherwise binary search gives a wrong answer silently.', [['LC 875', '07-binary-search.html#lc875']])]] }
    };
    var path = [];      /* [{ node, choice }] */
    var trail = k.h('div', { class: 'p26-trail' });
    var view = k.h('div');
    var bBack = k.button('Back', function () { if (path.length) { path.pop(); render(); } }, null, 'Undoes your last answer and shows that question again. <b>Restart</b> goes back to the first question.');
    var bReset = k.button('Restart', function () { path = []; render(); });
    body.appendChild(k.tools(bBack, bReset));
    k.explain('Answer buttons', 'Each answer leads to the next question, until a card names the pattern, its cost, a sentence to say and the page to learn it from. Your answers so far appear as chips above the question; click a chip to go back to that point and answer differently.');
    body.appendChild(trail);
    body.appendChild(view);

    function current() {
      var n = T.root;
      path.forEach(function (p) { var nx = n.a[p][1]; n = typeof nx === 'string' ? T[nx] : nx; });
      return n;
    }
    function render() {
      trail.textContent = '';
      var n = T.root;
      path.forEach(function (p, depth) {
        var ans = n.a[p][0];
        var chip = k.h('button', { type: 'button', class: 'p26-chip', title: 'Go back to this question', text: ans });
        chip.addEventListener('click', function () { path = path.slice(0, depth); render(); });
        trail.appendChild(chip);
        var nx = n.a[p][1]; n = typeof nx === 'string' ? T[nx] : nx;
      });
      bBack.disabled = !path.length;
      view.textContent = '';
      var node = current();
      if (!node.leaf) {
        view.appendChild(k.h('div', { class: 'p26-q', text: 'Question ' + (path.length + 1) + '. ' + node.q }));
        view.appendChild(k.h('p', { class: 'p26-qh', text: node.hint }));
        var opts = k.h('div', { class: 'p26-opts' });
        node.a.forEach(function (a, i) {
          var b = k.h('button', { type: 'button', class: 'p26-opt', text: a[0] });
          b.addEventListener('click', function () { path.push(i); render(); });
          opts.appendChild(b);
        });
        view.appendChild(opts);
      } else {
        var ex = node.ex.map(function (e) { return '<a href="' + e[1] + '">' + e[0] + '</a>'; }).join(', ');
        view.appendChild(k.h('div', { class: 'p26-leaf', html:
          '<h4>' + k.esc(node.name) + '</h4>' +
          '<p><b>Cost:</b> ' + k.esc(node.cost) + '.</p>' +
          '<div class="p26-say">“' + k.esc(node.say) + '”</div>' +
          '<p><b>Watch out:</b> ' + k.esc(node.watch) + '</p>' +
          '<p><b>Learn it:</b> <a href="' + node.href + '">page ' + node.href.slice(0, 2) + '</a>' +
          (ex ? ' · <b>Practise:</b> ' + ex : '') +
          (node.drill ? ' · <b>Compare the options:</b> <a href="#' + node.drill + '">drill below</a>' : '') + '</p>' }));
      }
    }
    render();
  });

  /* ------------------------------------------------------------------
     4. Testing aloud: trace Two Sum line by line on the reader's input.
     ------------------------------------------------------------------ */
  DSA.viz('p26-dryrun', function (body, k) {
    style();
    var SRC = {
      ok: ['int[] twoSum(int[] a, int t) {', '  var m = new HashMap<Integer,Integer>();', '  for (int i = 0; i < a.length; i++) {',
        '    int need = t - a[i];', '    if (m.containsKey(need))', '      return new int[]{m.get(need), i};', '    m.put(a[i], i);', '  }', '  return new int[]{-1, -1};', '}'],
      bug: ['int[] twoSum(int[] a, int t) {', '  var m = new HashMap<Integer,Integer>();', '  for (int i = 0; i < a.length; i++) {',
        '    m.put(a[i], i);', '    int need = t - a[i];', '    if (m.containsKey(need))', '      return new int[]{m.get(need), i};', '  }', '  return new int[]{-1, -1};', '}']
    };
    var nums = [3, 2, 4], target = 6, mode = 'bug';
    var codeOk = k.code(SRC.ok.join('\n')), codeBug = k.code(SRC.bug.join('\n'));
    var codeBox = k.h('div', codeBug.el);
    var tape = k.tape({ name: 'a' });
    var vars = k.vars();
    var right = k.h('div', tape.el, vars.el);
    var fNums = k.input({ label: 'array a', name: 'Array a', value: nums.join(', '), width: 150,
      help: 'The numbers to search, 1 to 8 of them. A repeated value is where the buggy order fails: with 3, 3 and target 6 the correct version returns [0, 1], while the buggy one finds its own 3 in the map and returns [0, 0], using one element twice.', on: function (v, inp) {
      var a = k.ints(v, { minLen: 1, maxLen: 8 }); fNums.bad(!a); if (a) { nums = a; build(); } } });
    var fT = k.input({ label: 'target t', name: 'Target t', value: String(target), width: 70,
      help: 'The sum two different elements must reach. Pick one no pair can make and both versions run to the end and return [−1, −1], unless the buggy one pairs an element with itself first.', on: function (v) {
      var a = k.ints(v, { minLen: 1, maxLen: 1, min: -198, max: 198 }); fT.bad(!a); if (a) { target = a[0]; build(); } } });
    var seg = k.seg([['ok', 'Correct order'], ['bug', 'Bug: put before check']], mode, function (v) { mode = v; build(); }, { name: 'Version',
      help: 'The two programs differ in one line\'s position. <b>Correct order</b> checks the map before adding a[i], so the map only holds earlier indexes. <b>Bug</b> adds a[i] first, so when t − a[i] equals a[i] it finds index i itself. Watch the map chip at that step.' });
    body.appendChild(k.tools(fNums, fT));
    body.appendChild(k.tools(seg));
    body.appendChild(k.split(codeBox, right));
    body.appendChild(k.legend([['active', 'index i'], ['compare', 'index found in the map'], ['path', 'returned and valid'], ['bad', 'returned and wrong']]));

    function mapTxt(m) { var s = []; m.forEach(function (v, key) { s.push(key + '→' + v); }); return '{' + s.join(', ') + '}'; }
    function solvable(a, t) { for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) if (a[i] + a[j] === t) return [i, j]; return null; }
    function build() {
      codeBox.textContent = ''; var code = mode === 'ok' ? codeOk : codeBug; codeBox.appendChild(code.el);
      var LN = mode === 'ok' ? { loop: 3, need: 4, check: 5, ret: 6, put: 7, end: 9 } : { loop: 3, put: 4, need: 5, check: 6, ret: 7, end: 9 };
      var a = nums.slice(), t = target, m = new Map(), frames = [], expect = solvable(a, t);
      function snap(line, i, extra, note, cls) {
        var c = {}; if (i != null && i < a.length) c[i] = 'active';
        if (cls) Object.keys(cls).forEach(function (q) { c[q] = cls[q]; });
        var v = { i: i == null ? '–' : i, 'm': mapTxt(m) };
        Object.keys(extra || {}).forEach(function (q) { v[q] = extra[q]; });
        frames.push({ line: line, cls: c, ptr: i, vars: v, note: note });
      }
      snap(2, null, null, 'Say: "I create an empty map from value to index." Nothing has been seen yet. The input is [' + a.join(', ') + '] and the target is ' + t + '.');
      var ret = null;
      for (var i = 0; i < a.length && !ret; i++) {
        snap(LN.loop, i, { 'a[i]': a[i] }, 'Say: "i is ' + i + ', so a[i] is ' + a[i] + '."');
        if (mode === 'bug') { m.set(a[i], i); snap(LN.put, i, { 'a[i]': a[i] }, 'Say: "I store ' + a[i] + ' → ' + i + ' in the map." The map is now ' + mapTxt(m) + '. Note that the current item is already in it before the lookup.'); }
        var need = t - a[i];
        snap(LN.need, i, { 'a[i]': a[i], need: need }, 'Say: "need is ' + t + ' − ' + a[i] + ' = ' + need + '." That is the partner a[i] would need.');
        if (m.has(need)) {
          var j = m.get(need), c = {}; c[j] = 'compare';
          snap(LN.check, i, { 'a[i]': a[i], need: need }, 'Say: "Is ' + need + ' in the map? Yes, at index ' + j + '."', c);
          ret = [j, i];
        } else {
          snap(LN.check, i, { 'a[i]': a[i], need: need }, 'Say: "Is ' + need + ' in the map ' + mapTxt(m) + '? No."');
          if (mode === 'ok') { m.set(a[i], i); snap(LN.put, i, { 'a[i]': a[i], need: need }, 'Say: "Not found, so I store ' + a[i] + ' → ' + i + ' for later items to find." The map is now ' + mapTxt(m) + '.'); }
        }
      }
      var cls = {}, verdict, line = ret ? LN.ret : LN.end;
      if (ret) {
        var ok = ret[0] !== ret[1] && a[ret[0]] + a[ret[1]] === t;
        cls[ret[0]] = ok ? 'path' : 'bad'; cls[ret[1]] = ok ? 'path' : 'bad';
        verdict = ok ? 'It returns [' + ret.join(', ') + ']: ' + a[ret[0]] + ' + ' + a[ret[1]] + ' = ' + t + ', two different indexes. <b>The trace confirms the answer.</b>'
          : 'It returns [' + ret.join(', ') + ']: the same index twice, so ' + a[ret[0]] + ' was paired with itself. ' + (expect ? 'The correct answer is [' + expect.join(', ') + ']. ' : '') +
            '<b>The trace caught the bug:</b> the put runs before the lookup, so every item can find itself when it is exactly half the target.';
      } else {
        verdict = expect ? 'It returns [-1, -1], but [' + expect.join(', ') + '] works. <b>The trace caught a bug.</b>'
          : 'No pair sums to ' + t + ', so the loop ends and the code returns [-1, -1]. <b>Correct.</b> Ask the interviewer what to return in this case.';
        if (expect) { cls[expect[0]] = 'bad'; cls[expect[1]] = 'bad'; }
      }
      frames.push({ line: line, cls: cls, ptr: null, vars: { i: '–', m: mapTxt(m), returned: ret ? '[' + ret.join(', ') + ']' : '[-1, -1]' }, note: verdict });
      player.set(frames);
    }
    var player = k.player({ frames: [], interval: 1500, draw: function (f) {
      (mode === 'ok' ? codeOk : codeBug).line(f.line);
      tape.set({ items: nums, cls: f.cls, ptrs: { i: f.ptr } });
      vars.set(f.vars);
    } });
    build();
  });

  /* ------------------------------------------------------------------
     5. Java pitfalls you can poke. Each simulates the JVM's int and
        HashMap rules exactly (32-bit wrap, Integer cache, stored hash).
     ------------------------------------------------------------------ */
  DSA.viz('p26-java', function (body, k) {
    style();
    var MAX = 2147483647, MIN = -2147483648;
    function wrap(x) { return Number(BigInt.asIntN(32, BigInt(x))); }
    function fmt(x) { return Number(x).toLocaleString('en-US'); }
    var mode = 'eq';
    var seg = k.seg([['eq', 'Integer =='], ['cmp', 'a − b comparator'], ['mid', '(lo + hi) / 2'], ['key', 'Mutable key']], mode, function (v) { mode = v; show(); }, { name: 'Trap',
      help: 'Picks one of four bugs that pass small tests and fail on real data. Each trap brings its own controls below. <b>Integer ==</b> compares objects, <b>a − b</b> and <b>(lo + hi) / 2</b> overflow an int, and a <b>mutable key</b> gets lost inside a HashMap.' });
    /* Each trap builds its own controls when picked, but the guide is drawn once, so all four entries are
       registered here; the controls reuse the same name and text, which only marks them as explained. */
    var HELP = {
      eq: ['Integer ==: value slider', 'The number stored in both Integer variables. From −128 to 127 Java hands out one shared cached object, so <code>x == y</code> is true. Move past 127 and two separate objects appear, so <code>==</code> turns false while <code>equals</code> stays true.'],
      cmp: ['a − b comparator: a and b', 'The two ints to compare. When a and b have opposite signs and are both large, a − b falls outside the int range, wraps to the wrong sign, and the comparator orders them backwards. Try a = 5, b = 3: the difference is small, so <code>a - b</code> and <code>Integer.compare</code> agree.'],
      mid: ['(lo + hi) / 2: lo and hi', 'The two ends of a search range, 0 ≤ lo ≤ hi. Only the sum lo + hi matters: once it passes 2,147,483,647 the naive midpoint wraps to a negative number. The safe form <code>lo + (hi - lo) / 2</code> does not add the two ends, so it cannot overflow.'],
      key: ['Mutable key: map buttons', 'Press them in order. <b>put</b> stores the list as a key, in the bucket its current hash picks. <b>list.add</b> changes the list, so its hash and bucket change, but the stored entry does not move. <b>get</b> then looks for the new hash and returns null, though the entry is still in the map.']
    };
    Object.keys(HELP).forEach(function (m) { k.explain(HELP[m][0], HELP[m][1]); });
    var tools = k.h('div');
    var stage = k.h('div');
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    body.appendChild(k.tools(seg));
    body.appendChild(tools);
    body.appendChild(stage);
    body.appendChild(out);

    function parseInt32(str) { str = String(str).replace(/[_\s,]/g, ''); if (!/^-?\d{1,10}$/.test(str)) return null; var v = +str; return v < MIN || v > MAX ? null : v; }

    /* an axis from -2^32 to 2^32 with the int range shaded; marks get staggered label rows */
    function axis(marks) {
      var X0 = 20, X1 = 420, R = 4294967296, CY = 62;
      function px(v) { return X0 + (X1 - X0) * (v + R) / (2 * R); }
      var svg = k.s('svg', { viewBox: '0 0 440 132', role: 'img', 'aria-label': 'number line with the int range shaded' });
      svg.appendChild(k.s('rect', { x: px(MIN), y: CY - 11, width: px(MAX) - px(MIN), height: 22, rx: 5, style: { fill: 'var(--v-idle)', stroke: 'var(--v-idle-line)' } }));
      svg.appendChild(k.s('line', { class: 'p26-axis', x1: X0, x2: X1, y1: CY, y2: CY }));
      [[-R, '−2³²'], [MIN, '−2³¹'], [0, '0'], [MAX, '2³¹'], [R, '2³²']].forEach(function (t) { svg.appendChild(k.s('text', { class: 'p26-soft', x: k.clamp(px(t[0]), 18, 422), y: 128, 'text-anchor': 'middle', text: t[1] })); });
      var LY = [16, 33, 96, 112];
      marks.forEach(function (m, i) {
        var x = px(m.v), ly = LY[i];
        svg.appendChild(k.s('line', { class: 'p26-grid', x1: x, x2: x, y1: ly < CY ? ly + 3 : CY, y2: ly < CY ? CY : ly - 12 }));
        svg.appendChild(k.s('g', { class: 'g-node s-' + m.st }, k.s('circle', { cx: x, cy: CY, r: 7 })));
        svg.appendChild(k.s('text', { class: 'p26-lab', x: k.clamp(x, 34, 406), y: ly, 'text-anchor': 'middle', text: m.t }));
      });
      return svg;
    }

    function showEq() {
      var v = 127;
      var sl = k.slider({ label: 'value boxed into x and y', name: HELP.eq[0], min: -135, max: 135, value: v, width: 240, help: HELP.eq[1], on: function (nv) { v = nv; draw(); } });
      tools.appendChild(k.tools(sl));
      var code = k.code('Integer x = v, y = v;  // autoboxing\nx == y        // same object?\nx.equals(y)   // same value?');
      var svgBox = k.h('div');
      stage.appendChild(k.split(code.el, svgBox));
      function draw() {
        var cached = v >= -128 && v <= 127;
        var svg = k.s('svg', { viewBox: '0 0 300 150', role: 'img', 'aria-label': 'two references and the objects they point to' });
        var mid = k.s('defs', k.s('marker', { id: 'p26ar', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 10, markerHeight: 10, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' })));
        svg.appendChild(mid);
        [['x', 40], ['y', 110]].forEach(function (r) {
          svg.appendChild(k.s('g', { class: 'g-node s-active' }, k.s('rect', { x: 10, y: r[1] - 16, width: 44, height: 32, rx: 6 }), k.s('text', { x: 32, y: r[1], text: r[0] })));
        });
        var objs = cached ? [75] : [40, 110];
        objs.forEach(function (oy) {
          svg.appendChild(k.s('g', { class: 'g-node ' + (cached ? 's-done' : 's-compare') }, k.s('rect', { x: 170, y: oy - 20, width: 124, height: 40, rx: 8 }),
            k.s('text', { x: 232, y: oy - 5, text: 'Integer', style: { fontSize: '12px' } }), k.s('text', { x: 232, y: oy + 11, text: String(v), style: { fontSize: '13px' } })));
        });
        [40, 110].forEach(function (y0, i) {
          var ty = cached ? 75 : objs[i];
          svg.appendChild(k.s('path', { class: 'g-edge s-path', d: 'M56,' + y0 + ' L166,' + ty, 'marker-end': 'url(#p26ar)' }));
        });
        if (cached) svg.appendChild(k.s('text', { class: 'p26-cap', x: 232, y: 112, 'text-anchor': 'middle', text: 'one cached object' }));
        else svg.appendChild(k.s('text', { class: 'p26-cap', x: 232, y: 146, 'text-anchor': 'middle', text: 'two separate objects' }));
        svgBox.textContent = ''; svgBox.appendChild(svg);
        code.line(2);
        out.firstChild.innerHTML = '<b>v = ' + v + '.</b> ' + (cached
          ? 'Autoboxing calls <code>Integer.valueOf(' + v + ')</code>, which returns a shared object for every value from −128 to 127. So <code>x == y</code> is <b>true</b>, by luck: it compares references, and both point to the same cached object.'
          : 'Outside −128..127, <code>Integer.valueOf</code> creates a new object each time (on a default JVM). <code>x == y</code> compares two different references, so it is <b>false</b>, while <code>x.equals(y)</code> is true. Tests with small numbers pass; the real data fails.') +
          ' Compare boxed values with <code>equals</code>, or unbox them first with <code>intValue()</code>.';
      }
      draw();
    }

    function showCmp() {
      var A = 2000000000, B = -2000000000, axisBox = k.h('div');
      var fa = k.input({ label: 'a', name: HELP.cmp[0], value: String(A), width: 130, help: HELP.cmp[1], on: function (s) { var v = parseInt32(s); fa.bad(v == null); if (v != null) { A = v; draw(); } } });
      var fb = k.input({ label: 'b', name: HELP.cmp[0], value: String(B), width: 130, help: HELP.cmp[1], on: function (s) { var v = parseInt32(s); fb.bad(v == null); if (v != null) { B = v; draw(); } } });
      tools.appendChild(k.tools(fa, fb));
      var code = k.code('// sorts ascending... until it overflows\n(a, b) -> a - b\n// always correct\n(a, b) -> Integer.compare(a, b)');
      stage.appendChild(code.el); stage.appendChild(axisBox);
      function draw() {
        var exact = A - B, w = wrap(exact), truth = A < B ? -1 : A > B ? 1 : 0, said = w < 0 ? -1 : w > 0 ? 1 : 0;
        var wrong = truth !== said;
        axisBox.textContent = '';
        axisBox.appendChild(k.stage(axis([{ v: A, t: 'a', st: 'active' }, { v: B, t: 'b', st: 'frontier' }, { v: exact, t: 'a−b', st: 'done' }, { v: w, t: 'int', st: wrong ? 'bad' : 'done' }])));
        code.line(wrong ? 2 : [2, 4]);
        function word(s) { return s < 0 ? 'a comes first' : s > 0 ? 'b comes first' : 'they are equal'; }
        out.firstChild.innerHTML = 'The true difference is ' + fmt(exact) + '. ' + (exact > MAX || exact < MIN
          ? 'That does not fit in an int, so Java wraps it around to <b>' + fmt(w) + '</b>. '
          : 'It fits in an int, so <code>a - b</code> is exact. ') +
          'The <code>a - b</code> comparator says "' + word(said) + '"; <code>Integer.compare</code> says "' + word(truth) + '". ' +
          (wrong ? '<b>They disagree, so a sort or a PriorityQueue built on a − b puts these two in the wrong order.</b> Try a = 5, b = 3 to see the two agree.' : 'They agree here. Try a = 2000000000 and b = −2000000000 to see them disagree.');
      }
      draw();
    }

    function showMid() {
      var LO = 1500000000, HI = 2000000000, axisBox = k.h('div');
      var fl = k.input({ label: 'lo', name: HELP.mid[0], value: String(LO), width: 130, help: HELP.mid[1], on: function (s) { var v = parseInt32(s); var ok = v != null && v >= 0 && v <= HI; fl.bad(!ok); if (ok) { LO = v; draw(); } } });
      var fh = k.input({ label: 'hi', name: HELP.mid[0], value: String(HI), width: 130, help: HELP.mid[1], on: function (s) { var v = parseInt32(s); var ok = v != null && v >= LO; fh.bad(!ok); if (ok) { HI = v; draw(); } } });
      tools.appendChild(k.tools(fl, fh));
      var code = k.code('int mid = (lo + hi) / 2;      // overflows\nint mid = lo + (hi - lo) / 2; // safe\nint mid = (lo + hi) >>> 1;    // safe if both >= 0');
      stage.appendChild(code.el); stage.appendChild(axisBox);
      function draw() {
        var sum = LO + HI, bad = Math.trunc(wrap(sum) / 2), good = LO + Math.trunc((HI - LO) / 2);
        var over = sum > MAX;
        axisBox.textContent = '';
        axisBox.appendChild(k.stage(axis([{ v: LO, t: 'lo', st: 'active' }, { v: HI, t: 'hi', st: 'frontier' }, { v: good, t: 'safe mid', st: 'done' }, { v: bad, t: 'naive', st: over ? 'bad' : 'done' }])));
        code.line(over ? 1 : [1, 2]);
        out.firstChild.innerHTML = 'lo + hi = ' + fmt(sum) + (over ? ', more than 2,147,483,647, so the int wraps to ' + fmt(wrap(sum)) + ' and <code>(lo + hi) / 2</code> gives <b>' + fmt(bad) + '</b>, a negative index. ' : ', which fits, so every version gives ' + fmt(good) + '. ') +
          (over ? 'The safe forms give ' + fmt(good) + '. Joshua Bloch reported this bug in the JDK\'s own <code>Arrays.binarySearch</code> in 2006.' : 'Raise lo and hi above about 1.1 billion each to see the naive version break.');
      }
      draw();
    }

    function showKey() {
      var list = [1, 2], entries = [], look = null, labels = 'ABC';
      function hash(l) { var h = 1; l.forEach(function (e) { h = (Math.imul(31, h) + e) | 0; }); return h; }
      function bucket(h) { return ((h ^ (h >>> 16)) & 15); }
      var opRow = k.tools(
        k.button('map.put(list, …)', function () { if (entries.length >= 3) return; var h = hash(list), b = bucket(h); entries = entries.filter(function (e) { return e.h !== h; }); entries.push({ h: h, b: b, v: labels[entries.length] }); look = null; draw('put'); }),
        k.button('list.add(x)', function () { if (list.length >= 5) return; list.push(list.length + 1); look = null; draw('add'); }),
        k.button('map.get(list)', function () { var h = hash(list); look = { h: h, b: bucket(h) }; draw('get'); }),
        k.button('Reset', function () { list = [1, 2]; entries = []; look = null; draw('reset'); }));
      k.explain(HELP.key[0], HELP.key[1], opRow);
      tools.appendChild(opRow);
      var svgBox = k.h('div'), vars = k.vars();
      stage.appendChild(k.stage(svgBox)); stage.appendChild(k.legend([['done', 'bucket holding an entry'], ['compare', 'bucket the last get looked in']])); stage.appendChild(vars.el);
      function draw(what) {
        var svg = k.s('svg', { viewBox: '0 0 440 150', role: 'img', 'aria-label': 'HashMap table of 16 buckets' });
        for (var b = 0; b < 16; b++) {
          var x = 12 + (b % 8) * 53, y = 26 + Math.floor(b / 8) * 62;
          var here = entries.filter(function (e) { return e.b === b; });
          var st = look && look.b === b ? 'compare' : here.length ? 'done' : null;
          svg.appendChild(k.s('g', { class: 'g-node' + (st ? ' s-' + st : '') }, k.s('rect', { x: x, y: y, width: 47, height: 34, rx: 6 }),
            k.s('text', { x: x + 23.5, y: y + 17, text: here.map(function (e) { return e.v; }).join(' '), style: { fontSize: '13px' } })));
          svg.appendChild(k.s('text', { class: 'p26-soft', x: x + 23.5, y: y - 6, 'text-anchor': 'middle', text: b }));
        }
        svgBox.textContent = ''; svgBox.appendChild(svg);
        var h = hash(list), found = look ? entries.filter(function (e) { return e.b === look.b && e.h === look.h; })[0] : null;
        vars.set({ list: '[' + list.join(', ') + ']', 'list.hashCode()': h, 'bucket now': bucket(h), 'map.size()': entries.length });
        var msg;
        if (what === 'reset' || what == null) msg = 'A HashMap puts each key in the bucket chosen by its <code>hashCode()</code>. Press <b>put</b> to store the list [1, 2] as a key.';
        else if (what === 'put') msg = 'Stored under hash ' + entries[entries.length - 1].h + ', in bucket ' + entries[entries.length - 1].b + '. The map also saves that hash inside the entry. Now press <b>list.add</b> to change the key while it is inside the map.';
        else if (what === 'add') msg = 'The list is now [' + list.join(', ') + '] and its hashCode is ' + h + ', bucket ' + bucket(h) + '. The entries in the map did not move: they still sit where the old hash put them. Press <b>get</b>.';
        else msg = found ? '<b>Found ' + found.v + '.</b> The list has not changed since it was stored, so its hash still matches.'
          : '<b>get returns null.</b> The map looks in bucket ' + look.b + ' for an entry with hash ' + look.h + '. ' + (entries.length ? 'The entry is still in the map (size ' + entries.length + '), under the old hash, so it can never be found again, and <code>put</code> would add a second copy.' : 'Nothing has been stored yet.') +
            ' Use immutable keys: <code>List.of(…)</code>, a String, or a record of final fields.';
        out.firstChild.innerHTML = msg;
      }
      draw();
    }

    function show() {
      tools.textContent = ''; stage.textContent = '';
      ({ eq: showEq, cmp: showCmp, mid: showMid, key: showKey })[mode]();
    }
    show();
  });

  /* ------------------------------------------------------------------
     6. Study planner: pick weeks, hours and a goal; pages are chosen by
        priority, then laid out in page order across the weeks.
     ------------------------------------------------------------------ */
  DSA.viz('p26-planner', function (body, k) {
    style();
    /* [number, slug, short title, hours, tier for coding goal] tier 1 core, 2 common, 3 extra */
    var PAGES = [
      [0, '00-foundations', 'Foundations', 2, 1], [1, '01-arrays-hashing', 'Arrays and hashing', 5, 1], [2, '02-two-pointers', 'Two pointers', 5, 1],
      [3, '03-sliding-window', 'Sliding window', 5, 1], [4, '04-prefix-sum', 'Prefix sums', 4, 1], [5, '05-matrix', 'Matrix', 3, 2],
      [6, '06-sorting', 'Sorting', 5, 1], [7, '07-binary-search', 'Binary search', 5, 1], [8, '08-linked-lists', 'Linked lists', 4, 1],
      [9, '09-stacks-queues', 'Stacks and queues', 5, 1], [10, '10-recursion-backtracking', 'Backtracking', 5, 1], [11, '11-trees', 'Trees', 5, 1],
      [12, '12-heaps', 'Heaps', 5, 1], [13, '13-tries', 'Tries', 3, 2], [14, '14-strings-advanced', 'String algorithms', 4, 3],
      [15, '15-graphs-basics', 'Graph basics', 5, 1], [16, '16-graphs-advanced', 'Graphs advanced', 5, 2], [17, '17-shortest-paths', 'Shortest paths', 5, 2],
      [18, '18-dp-1d', 'DP 1D', 5, 1], [19, '19-dp-2d', 'DP 2D', 5, 1], [20, '20-dp-advanced', 'DP advanced', 5, 3],
      [21, '21-greedy-intervals', 'Greedy and intervals', 5, 1], [22, '22-bit-manipulation', 'Bits', 3, 3], [23, '23-math-geometry', 'Math', 3, 3],
      [24, '24-advanced-structures', 'Advanced structures', 5, 2], [25, '25-real-world-systems', 'Real-world systems', 3, 2], [26, '26-interview-playbook', 'This playbook', 2, 1],
      [28, '28-probabilistic-structures', 'Probabilistic', 3, 9], [29, '29-hashing-at-scale', 'Hashing at scale', 3, 9], [30, '30-storage-engines', 'Storage engines', 3, 9],
      [31, '31-caching-eviction', 'Caching', 3, 9], [32, '32-rate-limiting-scheduling', 'Rate limiting', 3, 9], [33, '33-search-engines', 'Search engines', 3, 9],
      [34, '34-vector-search', 'Vector search', 3, 9], [35, '35-text-algorithms-production', 'Text at scale', 3, 9], [36, '36-compression-encoding', 'Compression', 3, 9],
      [37, '37-graphs-at-scale', 'Graphs at scale', 3, 9], [38, '38-geospatial-indexing', 'Geospatial', 3, 9], [39, '39-distributed-algorithms', 'Distributed', 3, 9],
      [40, '40-concurrent-structures', 'Concurrency', 3, 9], [41, '41-memory-management', 'Memory', 3, 9]
    ];
    var PART2 = {
      coding: {},
      design: { 25: 1, 28: 2, 29: 2, 30: 2, 31: 2, 32: 2, 33: 2, 34: 3, 35: 3, 36: 3, 37: 3, 38: 3, 39: 2, 40: 3, 41: 3 },
      senior: { 24: 1, 25: 1, 28: 2, 29: 2, 30: 2, 31: 2, 32: 2, 33: 2, 34: 2, 35: 3, 36: 3, 37: 3, 38: 3, 39: 2, 40: 2, 41: 3 }
    };
    var weeks = 12, hpw = 12, goal = 'coding';
    var vars = k.vars();
    var list = k.h('div', { class: 'p26-weeks' });
    var skip = k.h('div', { class: 'p26-skip' });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    body.appendChild(k.tools(
      k.slider({ label: 'weeks until the interview', name: 'Weeks until the interview', min: 2, max: 16, value: weeks, width: 170,
        help: 'How long you have. More weeks fit more pages. From 4 weeks the last one becomes a mock week with no new material; below 4 there is no separate mock week.', on: function (v) { weeks = v; plan(); } }),
      k.slider({ label: 'hours per week', name: 'Hours per week', min: 4, max: 24, step: 2, value: hpw, width: 150,
        help: 'How much you can study each week. About three quarters goes to new pages and a quarter to redoing old problems. When the total is too small for the core pages, each gets less time and the least-asked ones are left out (listed below the plan).', on: function (v) { hpw = v; plan(); } })));
    body.appendChild(k.tools(k.seg([['coding', 'Coding rounds'], ['design', 'Coding + system design'], ['senior', 'Senior or staff']], goal, function (v) { goal = v; plan(); }, { name: 'Goal',
      help: 'What the interviews test, which sets each page\'s priority. <b>Coding rounds</b> uses Part 1 only. <b>Coding + system design</b> adds the Part 2 production pages, most-used first. <b>Senior or staff</b> also makes advanced structures and real-world systems core, so with 12 weeks of 12 hours a common coding page such as shortest paths drops out.' })));
    body.appendChild(out);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'core: comes up in most coding rounds'], ['frontier', 'common'], ['path', 'design and production (Part 2)'], ['compare', 'extra, if time allows']]));
    body.appendChild(list);
    body.appendChild(skip);

    function tierOf(p) {
      var t = p[4];
      if (PART2[goal][p[0]] != null) t = Math.min(t, PART2[goal][p[0]]);
      return t;
    }
    function stateOf(p, t) { return p[0] >= 28 ? 'path' : t === 1 ? 'active' : t === 2 ? 'frontier' : 'compare'; }
    function plan() {
      var total = weeks * hpw;
      var mockWeek = weeks >= 4;
      var studyWeeks = mockWeek ? weeks - 1 : weeks;
      var share = 0.75;                             /* the rest of each week is mixed practice */
      var cap = studyWeeks * hpw * share;
      var chosen = {}, used = 0, core = 0;
      PAGES.forEach(function (p) { if (tierOf(p) === 1) core += p[3]; });
      var squeeze = core > cap ? Math.max(0.5, cap / core) : 1;
      /* when time is short, core pages are taken in order of how often they come up */
      var PRIORITY = [26, 1, 2, 3, 11, 15, 7, 12, 18, 9, 4, 6, 10, 21, 19, 8, 0, 24, 25];
      var byNum = {}; PAGES.forEach(function (p) { byNum[p[0]] = p; });
      var coreLeft = 0;
      PRIORITY.forEach(function (num) {
        var p = byNum[num]; if (!p || tierOf(p) !== 1) return;
        var h = p[3] * squeeze;
        if (used + h <= cap + 0.01) { chosen[num] = h; used += h; } else coreLeft++;
      });
      [2, 3].forEach(function (tier) {
        PAGES.forEach(function (p) {
          if (tierOf(p) !== tier) return;
          if (used + p[3] <= cap + 0.01) { chosen[p[0]] = p[3]; used += p[3]; }
        });
      });
      var order = PAGES.filter(function (p) { return chosen[p[0]] != null; });
      /* lay out in page order, letting a page spill into the next week */
      var wk = [], w = 0, room = hpw * share;
      for (var i = 0; i < studyWeeks; i++) wk.push([]);
      order.forEach(function (p) {
        var left = chosen[p[0]];
        while (left > 0.05 && w < studyWeeks) {
          var take = Math.min(left, room);
          if (left - take < 0.5) take = left;          /* do not spill a sliver into the next week */
          wk[w].push({ p: p, h: take, part: left > take + 0.05 || wk[w].cont === p[0] });
          left -= take; room -= take;
          if (room < 0.25) { w++; room = hpw * share; if (left > 0.05 && w < studyWeeks) wk[w].cont = p[0]; }
        }
      });
      list.textContent = '';
      wk.forEach(function (items, i) {
        var row = k.h('div', { class: 'p26-pgs' });
        items.forEach(function (it) {
          var t = tierOf(it.p), a = k.h('a', { class: 'p26-pg s-' + stateOf(it.p, t), href: it.p[1] + '.html' },
            String(it.p[0]).padStart(2, '0') + ' ' + it.p[2] + ' ', k.h('small', { text: (Math.round(it.h * 2) / 2) + ' h' }));
          row.appendChild(a);
        });
        var practice = Math.round(hpw * (1 - share) * 2) / 2;
        row.appendChild(k.h('span', { class: 'p26-pg' }, 'practice: redo old problems ', k.h('small', { text: practice + ' h' })));
        list.appendChild(k.h('div', { class: 'p26-week' }, k.h('b', { text: 'Week ' + (i + 1) }), row));
      });
      if (mockWeek) {
        var mrow = k.h('div', { class: 'p26-pgs' },
          k.h('a', { class: 'p26-pg s-active', href: '27-problem-map.html' }, 'Timed problems from the map ', k.h('small', { text: Math.round(hpw * 0.5) + ' h' })),
          k.h('span', { class: 'p26-pg s-done' }, '2 or 3 mock interviews, out loud ', k.h('small', { text: Math.round(hpw * 0.3) + ' h' })),
          k.h('a', { class: 'p26-pg', href: '#gym' }, 'Re-read the drills ', k.h('small', { text: (hpw - Math.round(hpw * 0.5) - Math.round(hpw * 0.3)) + ' h' })));
        list.appendChild(k.h('div', { class: 'p26-week' }, k.h('b', { text: 'Week ' + weeks }), mrow));
      }
      var dropped = PAGES.filter(function (p) { return chosen[p[0]] == null && (p[0] < 28 || PART2[goal][p[0]] != null); });
      skip.innerHTML = dropped.length ? '<b>Left out for now:</b> ' + dropped.map(function (p) { return '<a href="' + p[1] + '.html">' + String(p[0]).padStart(2, '0') + ' ' + k.esc(p[2]) + '</a>'; }).join(', ') + '.' : '<b>Nothing left out.</b>';
      vars.set({ 'total hours': total, 'new material': Math.round(used) + ' h', 'pages covered': order.length, 'left out': dropped.length });
      var msg = '<b>' + weeks + ' weeks × ' + hpw + ' hours = ' + total + ' hours.</b> ';
      if (squeeze < 1) msg += 'The core pages alone need about ' + core + ' hours of new material, more than fits. So each core page gets ' + Math.round(squeeze * 100) + '% of its time (read the explanation and the templates, solve one problem)' +
        (coreLeft ? ', and the ' + coreLeft + ' least-asked core ' + (coreLeft === 1 ? 'page waits' : 'pages wait') + ' for later' : '') + '. More weeks or hours help more than anything else.';
      else msg += 'About a quarter of every week goes to redoing old problems, because recall fades fast without it. ' + (mockWeek ? 'The last week has no new material: only timed practice and mock interviews.' : 'With under 4 weeks there is no separate mock week, so time yourself on the practice problems.');
      out.firstChild.innerHTML = msg;
    }
    plan();
  });
})();
