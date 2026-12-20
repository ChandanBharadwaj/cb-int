/* Widgets for pages/23-math-geometry.html
   p23-euclid   Euclid's algorithm as a rectangle that is cut into squares
   p23-sieve    sieve of Eratosthenes on a live grid, with a count of wasted crossings
   p23-clock    modular arithmetic as a clock the reader pushes around
   p23-pow      exponentiation by squaring: exponent bits and a ledger of squares
   p23-inverse  the multiplication row a x i mod m: a full shuffle or a collapse
   p23-dh       Diffie-Hellman with small numbers
   p23-shuffle  Fisher-Yates against the biased shuffle, counted over many runs
   p23-orient   cross product / orientation test on three draggable points
   p23-hull     convex hull (monotone chain) on points the reader places
   p23-sweep    line sweep over intervals with a live count
   p23-overflow one sum or product in int, long, the Exact methods, double and BigInteger
   p23-buckets  keys with a stride dropped into a table of size m: gcd decides the spread */

(function () {
  if (document.getElementById('p23-style')) return;
  var st = document.createElement('style');
  st.id = 'p23-style';
  st.textContent =
    '.p23-sq{transition:opacity .3s}' +
    '.p23-hand{transition:transform .6s cubic-bezier(.3,1.1,.4,1)}' +
    '.p23-led{width:100%;border-collapse:collapse;font:600 .8rem var(--mono);margin:10px 0 0;background:none}' +
    '.p23-led th{font:700 .66rem var(--sans);text-transform:uppercase;letter-spacing:.06em;color:var(--text-soft);text-align:right;padding:3px 6px;border:none;border-bottom:1px solid var(--border);background:none}' +
    '.p23-led td{text-align:right;padding:3px 6px;border:none;border-bottom:1px solid var(--border);color:var(--text);background:none}' +
    '.p23-led th:first-child,.p23-led td:first-child{text-align:left}' +
    '.p23-led tr.off td{opacity:.28}' +
    '.p23-ovf{table-layout:fixed}.p23-ovf td{overflow-wrap:anywhere}.p23-ovf th:first-child{width:34%}.p23-ovf th:nth-child(2){width:40%}' +
    '.p23-led tr.now td{background:color-mix(in srgb,var(--v-active) 16%,transparent)}' +
    '.p23-led td.use{color:var(--v-done);font-weight:800}' +
    '.p23-pill{display:inline-flex;align-items:center;gap:8px;font:650 .84rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:14px;padding:5px 12px;margin:10px 0 2px;max-width:100%}' +
    '.p23-pill i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--v-done)}' +
    '.p23-pill.no i{background:var(--v-bad)}.p23-pill.no{border-color:var(--v-bad)}' +
    '.p23-perm{display:grid;grid-template-columns:3.2em minmax(0,1fr) 5.6em;gap:4px 8px;align-items:center;font:600 .78rem var(--mono);color:var(--text-soft);margin:0 0 4px}' +
    '.p23-perm b{color:var(--text)}' +
    '.p23-perm .trk{position:relative;height:11px;border-radius:99px;background:var(--v-idle);overflow:hidden}' +
    '.p23-perm .trk i{display:block;height:100%;width:0;border-radius:99px;transition:width .3s ease}' +
    '.p23-perm .num{text-align:right}' +
    '.p23-fair{position:relative}' +
    '.p23-pt{cursor:grab;touch-action:none}' +
    '.p23-pt:active{cursor:grabbing}' +
    '.p23-board{cursor:crosshair}' +
    '.p23-lbl{font:700 12px var(--mono);fill:var(--text);paint-order:stroke;stroke:var(--v-stage);stroke-width:4px}' +
    '.p23-soft{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p23-area{transition:fill .3s;opacity:.22}' +
    '.p23-gl{stroke:var(--border);stroke-width:1}' +
    '.p23-line{transition:transform .5s ease}' +
    '@media (prefers-reduced-motion: reduce){.p23-hand,.p23-line,.p23-perm .trk i,.p23-sq{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Euclid: cut the biggest squares off a rectangle ---------- */
DSA.viz('p23-euclid', function (body, k) {
  var A = 48, B = 18;
  var holder = k.h('div');
  var vars = k.vars();
  var code = k.code([
    'long gcd(long a, long b) {',
    '    while (b != 0) {',
    '        long r = a % b;   // leftover',
    '        a = b;',
    '        b = r;',
    '    }',
    '    return a;',
    '}'
  ].join('\n'));

  /* Run the real algorithm. Each division step cuts q squares of side `small`
     from the remaining rectangle and leaves a strip. */
  function build() {
    var f = [], sq = [], x = 0, y = 0, w = A, h = B, step = 0;
    function snap(o) { o.sq = sq.slice(); o.rem = { x: x, y: y, w: w, h: h }; f.push(o); }
    snap({ line: 1, a: A, b: B, step: 0, note: 'A floor measures <b>' + A + ' × ' + B + '</b>. You want the largest square tile that covers it exactly. Any such tile must divide both sides, so its side is the greatest common divisor.' });
    var a = Math.max(A, B), b = Math.min(A, B);
    if (A < B) snap({ line: 3, a: A, b: B, step: 0, note: 'The first number is the smaller one. ' + A + ' % ' + B + ' = ' + A + ', so the first pass of the loop only swaps them. The picture works on ' + B + ' and ' + A + ' from here.' });
    while (b !== 0) {
      var q = Math.floor(a / b), r = a % b; step++;
      for (var i = 0; i < q; i++) {
        if (w >= h) { sq.push({ x: x, y: y, s: h, step: step }); x += h; w -= h; }
        else { sq.push({ x: x, y: y, s: w, step: step }); y += w; h -= w; }
      }
      snap({ line: 3, a: a, b: b, r: r, step: step, cur: step,
        note: '<b>' + a + ' = ' + q + ' × ' + b + ' + ' + r + '</b>. ' + q + ' square' + (q > 1 ? 's' : '') + ' of side ' + b + ' fit' + (q > 1 ? '' : 's') + '. ' +
          (r ? 'A strip of ' + r + ' × ' + b + ' is left. A tile that covers both the squares and the strip must divide ' + b + ' and ' + r + ', so the problem is now gcd(' + b + ', ' + r + ').'
             : 'Nothing is left over, so squares of side <b>' + b + '</b> cover the whole floor.') });
      a = b; b = r;
    }
    snap({ line: 7, a: a, b: 0, step: step, fin: a, note: 'b reached 0, so the answer is in a: <b>gcd(' + A + ', ' + B + ') = ' + a + '</b>. It took ' + step + ' division' + (step > 1 ? 's' : '') + '. Subtracting one at a time would take far longer when the numbers are far apart.' });
    return f;
  }
  function draw(fr) {
    var sc = Math.min(420 / A, 250 / B), W = A * sc, H = B * sc, ox = (440 - W) / 2;
    var svg = k.s('svg', { viewBox: '0 0 440 ' + Math.ceil(H + 34), role: 'img', 'aria-label': 'rectangle cut into squares' });
    svg.appendChild(k.s('rect', { x: ox, y: 22, width: W, height: H, rx: 3, style: { fill: 'none', stroke: 'var(--border-strong)', strokeWidth: 1.5, strokeDasharray: '4 4' } }));
    svg.appendChild(k.s('text', { x: 220, y: 14, class: 'p23-soft', 'text-anchor': 'middle', text: A + ' wide, ' + B + ' tall' }));
    fr.sq.forEach(function (q) {
      var px = q.s * sc, st = fr.fin ? (q.s === fr.fin ? 's-done' : '') : (q.step === fr.cur ? 's-active' : 's-frontier');
      svg.appendChild(k.s('g', { class: 'g-node p23-sq ' + st },
        k.s('rect', { x: ox + q.x * sc + 1, y: 22 + q.y * sc + 1, width: Math.max(1, px - 2), height: Math.max(1, px - 2), rx: Math.min(5, px / 4) }),
        px >= 24 ? k.s('text', { x: ox + q.x * sc + px / 2, y: 22 + q.y * sc + px / 2, text: q.s, style: { fontSize: px < 34 ? '12px' : '14px' } }) : null));
    });
    if (fr.rem.w > 0 && fr.rem.h > 0 && fr.sq.length) {
      var rw = fr.rem.w * sc, rh = fr.rem.h * sc;
      svg.appendChild(k.s('g', { class: 'g-node s-compare' },
        k.s('rect', { x: ox + fr.rem.x * sc + 1, y: 22 + fr.rem.y * sc + 1, width: Math.max(1, rw - 2), height: Math.max(1, rh - 2), rx: 3, style: { opacity: .55 } }),
        (rw >= 40 && rh >= 16) ? k.s('text', { x: ox + fr.rem.x * sc + rw / 2, y: 22 + fr.rem.y * sc + rh / 2, text: fr.rem.w + '×' + fr.rem.h, style: { fontSize: '12px' } }) : null));
    }
    holder.textContent = ''; holder.appendChild(svg);
    vars.set({ a: fr.a, b: fr.b, 'a % b': fr.r == null ? '–' : fr.r, divisions: fr.step });
    code.line(fr.line);
  }
  var inp = k.input({ label: 'two whole numbers, each 1 to 99', name: 'Two numbers', value: A + ' ' + B, width: 220,
    help: 'The two sides of the floor. Each step cuts as many squares as fit and keeps the leftover strip, so a pair where one number is many times the other finishes in very few steps: 96 and 3 takes one division.', on: function (v) {
    var a = k.ints(v, { min: 1, max: 99, minLen: 2, maxLen: 2 }); inp.bad(!a); if (a) { A = a[0]; B = a[1]; player.set(build()); }
  } });
  function preset(a, b) { return function () { A = a; B = b; inp.input.value = a + ' ' + b; inp.bad(false); player.set(build()); }; }
  var exRow = k.tools(k.button('48 and 18', preset(48, 18)), k.button('Fibonacci: 55 and 34', preset(55, 34)), k.button('No common factor: 35 and 12', preset(35, 12)));
  k.explain('Example pairs', '<b>48 and 18</b> ends in 3 divisions with tiles of side 6. <b>55 and 34</b> are neighbours in the Fibonacci sequence: almost every step cuts only one square, so it needs 8 divisions. Fibonacci pairs are the slowest case for Euclid. <b>35 and 12</b> share no factor, so the cutting goes all the way down to 1 × 1 tiles.', exRow);
  body.appendChild(k.tools(inp)); body.appendChild(exRow);
  body.appendChild(k.split(k.stage(holder, vars.el), code.el));
  body.appendChild(k.legend([['active', 'squares cut in this step'], ['frontier', 'cut earlier'], ['compare', 'strip still to cover'], ['done', 'the tile that fits everything']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1700 });
});

/* ---------- 2. Sieve of Eratosthenes on a grid ---------- */
DSA.viz('p23-sieve', function (body, k) {
  var N = 49, COLS = 8;
  var holder = k.h('div'), grid = null, vars = k.vars();
  function build() {
    var comp = [], f = [], crossings = 0, wasted = 0, done = [];
    for (var i = 0; i <= N; i++) comp.push(false);
    function snap(o) { o.comp = comp.slice(); o.primes = done.slice(); o.crossings = crossings; o.wasted = wasted; f.push(o); }
    snap({ note: 'Write every number from 2 to <b>' + N + '</b>. All of them start as "maybe prime". Nothing is divided at any point: the only action is crossing out.' });
    var p = 2;
    for (; p * p <= N; p++) {
      if (comp[p]) continue;
      done.push(p);
      snap({ p: p, note: '<b>' + p + '</b> is the smallest number not crossed out. No smaller prime divides it, so it is prime. Its multiples below ' + p + ' × ' + p + ' = ' + (p * p) + ' each have a smaller prime factor, so they are already gone.' });
      var hit = [], again = [];
      for (var m = p * p; m <= N; m += p) { crossings++; if (comp[m]) { again.push(m); wasted++; } else hit.push(m); comp[m] = true; }
      snap({ p: p, hit: hit, again: again, note: 'Cross out ' + p + ' × ' + p + ' = ' + (p * p) + ' and then every ' + p + (p === 2 ? 'nd' : p === 3 ? 'rd' : 'th') + ' number after it. New: <b>' + (hit.join(', ') || 'none') + '</b>.' + (again.length ? ' Already crossed by a smaller prime: ' + again.join(', ') + '.' : '') });
    }
    while (comp[p]) p++;
    snap({ p: p <= N ? p : null, stop: true, note: (p <= N ? 'Next is ' + p + ', but ' + p + ' × ' + p + ' = ' + (p * p) + ' is past ' + N + '. ' : '') + 'A number up to ' + N + ' that is not prime must have a factor of at most √' + N + ' ≈ ' + Math.sqrt(N).toFixed(1) + ', and all of those primes have done their crossing. So the loop can stop here.' });
    var all = []; for (i = 2; i <= N; i++) if (!comp[i]) all.push(i);
    done = all;
    snap({ fin: true, note: 'Everything still standing is prime: <b>' + all.length + ' primes</b> up to ' + N + '. The whole run made ' + crossings + ' crossings for ' + (N - 1) + ' numbers, and ' + wasted + ' of those hit a number that was already crossed.' });
    return f;
  }
  function draw(fr) {
    grid.set({
      v: function (r, c) { var v = r * COLS + c + 2; return v <= N ? v : null; },
      cls: function (r, c) {
        var v = r * COLS + c + 2; if (v > N) return 'empty';
        if (fr.hit && fr.hit.indexOf(v) >= 0) return 'bad';
        if (fr.again && fr.again.indexOf(v) >= 0) return 'compare';
        if (fr.comp[v]) return 'dim';
        if (v === fr.p && !fr.fin) return 'active';
        if (fr.primes.indexOf(v) >= 0) return 'done';
        return null;
      }
    });
    vars.set({ 'current prime p': fr.p == null ? '–' : fr.p, 'p × p': fr.p == null ? '–' : fr.p * fr.p, crossings: fr.crossings, 'of them wasted': fr.wasted, 'primes confirmed': fr.primes.length });
  }
  function remake() {
    grid = k.grid({ rows: Math.ceil((N - 1) / COLS), cols: COLS });
    holder.textContent = ''; holder.appendChild(grid.el);
  }
  remake();
  body.appendChild(k.tools(k.slider({ label: 'sieve up to n =', name: 'Sieve up to n', min: 20, max: 97, value: N, width: 220,
    help: 'The largest number on the grid. Raise it and more numbers get crossed, and more of those crossings are wasted (amber). The primes that do the crossing stay few: up to 97 only 2, 3, 5 and 7 work, because 11 × 11 = 121 is already past the end.', on: function (v) { N = v; remake(); player.set(build()); } })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'prime doing the crossing'], ['bad', 'crossed out now'], ['compare', 'crossed again (wasted work)'], ['done', 'confirmed prime']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1800 });
});

/* ---------- 3. Modular arithmetic as a clock ---------- */
DSA.viz('p23-clock', function (body, k) {
  var M = 12, X = 5, value = 0, turns = 0;
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'clock face for modular arithmetic' });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  var hand, ticks = [];
  function fm(v) { return ((v % M) + M) % M; }
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function face() {
    svg.textContent = ''; ticks = [];
    svg.appendChild(k.s('circle', { cx: 220, cy: 125, r: 104, style: { fill: 'none', stroke: 'var(--border-strong)', strokeWidth: 1.5 } }));
    for (var i = 0; i < M; i++) {
      var ang = (i / M) * 2 * Math.PI - Math.PI / 2, x = 220 + 86 * Math.cos(ang), y = 125 + 86 * Math.sin(ang);
      var g = k.s('g', { class: 'g-node' }, k.s('circle', { cx: x, cy: y, r: M > 10 ? 15 : 17 }), k.s('text', { x: x, y: y, text: i }));
      ticks.push(g); svg.appendChild(g);
    }
    hand = k.s('g', { class: 'p23-hand', style: { transformOrigin: '220px 125px' } },
      k.s('path', { d: 'M220,125 L220,62', style: { stroke: 'var(--v-active)', strokeWidth: 4, strokeLinecap: 'round' } }),
      k.s('path', { d: 'M220,52 L213,66 L227,66 z', style: { fill: 'var(--v-active)' } }));
    svg.appendChild(hand);
    svg.appendChild(k.s('circle', { cx: 220, cy: 125, r: 6, style: { fill: 'var(--v-active)' } }));
  }
  function render(msg) {
    var pos = fm(value);
    ticks.forEach(function (g, i) { g.setAttribute('class', 'g-node' + (i === pos ? ' s-active' : '')); });
    hand.style.transform = 'rotate(' + (turns * 360 / M) + 'deg)';
    vars.set({ 'true value': neg(value), 'modulus m': M, 'Java: value % m': neg(value % M), 'Math.floorMod(value, m)': pos });
    if (msg) out.firstChild.innerHTML = msg;
  }
  function explain(v) {
    var q = Math.floor(v / M), r = fm(v);
    return neg(v) + ' = ' + neg(q) + ' × ' + M + ' + ' + r;
  }
  function act(op) {
    var before = value, extra = '';
    if (op === '+') { value += X; turns += X; }
    else if (op === '-') { value -= X; turns -= X; }
    else { value *= X; turns += fm(value) - fm(before); }
    var msg = '<b>' + neg(before) + ' ' + (op === '-' ? '−' : op === '*' ? '×' : '+') + ' ' + X + ' = ' + neg(value) + '</b>. ' + explain(value) + ', so the hand points at <b>' + fm(value) + '</b>.';
    if (value < 0 && value % M !== 0) extra = ' The true value is negative. Java\'s <code>%</code> answers ' + neg(value % M) + ', which is not a position on the clock. <code>Math.floorMod</code> answers ' + fm(value) + '.';
    if (Math.abs(value) > 99999) { value = fm(value); extra += ' The true value was getting long, so it was replaced by its remainder ' + value + '. The hand did not move: reducing early never changes where you end up.'; }
    render(msg + extra);
  }
  function reset(msg) { value = 0; turns = 0; face(); render(msg); }
  var opRow = k.tools(
    k.button('+ 5', function () { act('+'); }, 'primary'),
    k.button('− 5', function () { act('-'); }),
    k.button('× 5', function () { act('*'); }),
    k.button('Reset', function () { reset('Back to 0.'); }));
  k.explain('Clock buttons', 'Each button changes the true value, and the hand shows its remainder mod 12. <b>+ 5</b> three times gives 15, and the hand wraps past 0 to 3. <b>− 5</b> below zero makes the true value negative: Java\'s <code>%</code> then gives a negative answer, while <code>Math.floorMod</code> still gives a position on the clock. <b>× 5</b> moves the hand to the remainder of the product.', opRow);
  body.appendChild(opRow);
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  reset('A clock with 12 positions, 0 to 11. The hand is at 0. Press <b>+ 5</b> three times and watch it pass 12 and wrap. Then press <b>− 5</b> until the true value goes negative.');
});

/* ---------- 4. Exponentiation by squaring ---------- */
DSA.viz('p23-pow', function (body, k) {
  var X = 3, E = 13, M = 1000;   /* base 3 and modulus 1000 are fixed; the reader picks e */
  var tape = k.tape({ name: 'the exponent in binary (read from the right)', index: false, ptrRows: 1 });
  var led = k.h('table', { class: 'p23-led' });
  var vars = k.vars();
  var code = k.code([
    'long powMod(long x, long e, long m) {',
    '    long result = 1;',
    '    x %= m;',
    '    while (e > 0) {',
    '        if ((e & 1) == 1)',
    '            result = result * x % m;',
    '        x = x * x % m;',
    '        e >>= 1;',
    '    }',
    '    return result;',
    '}'
  ].join('\n'));
  function build() {
    var bits = E.toString(2).split('').map(Number), L = bits.length, f = [];
    var x = BigInt(X % M), m = BigInt(M), result = 1n % m, e = E, rows = [], mults = 0;
    function snap(o) { o.bits = bits; o.rows = rows.map(function (r) { return { p: r.p, sq: r.sq, bit: r.bit, res: r.res }; }); o.result = String(result); o.mults = mults; f.push(o); }
    snap({ line: 2, at: -1, note: 'Goal: <b>' + X + '<sup>' + E + '</sup> mod ' + M + '</b>. ' + E + ' in binary is ' + E.toString(2) + ', so ' + X + '<sup>' + E + '</sup> is a product of a few of the powers x¹, x², x⁴, x⁸ … Each power is the square of the one before it.' });
    var i = 0;
    while (e > 0) {
      var bit = e & 1, pw = Math.pow(2, i), row = { p: pw, sq: String(x), bit: bit, res: null };
      rows.push(row);
      if (bit) {
        var before = result; result = result * x % m; mults++; row.res = String(result);
        snap({ line: 6, at: L - 1 - i, use: true, note: 'Bit ' + i + ' of the exponent is <b>1</b>, so x<sup>' + pw + '</sup> is part of the answer. result = ' + before + ' × ' + x + ' mod ' + M + ' = <b>' + result + '</b>.' });
      } else snap({ line: 5, at: L - 1 - i, use: false, note: 'Bit ' + i + ' of the exponent is <b>0</b>, so x<sup>' + pw + '</sup> is not part of the answer. Leave result at ' + result + '.' });
      e = Math.floor(e / 2);
      if (e > 0) {
        var old = x; x = x * x % m; mults++;
        snap({ line: 7, at: L - 1 - i, sqr: true, note: 'Square the running power: ' + old + ' × ' + old + ' mod ' + M + ' = <b>' + x + '</b>. That is x<sup>' + (pw * 2) + '</sup>, ready for the next bit.' });
      }
      i++;
    }
    snap({ line: 10, at: -1, fin: true, note: '<b>' + X + '<sup>' + E + '</sup> mod ' + M + ' = ' + result + '</b>, using ' + mults + ' multiplications. Multiplying by ' + X + ' one step at a time needs ' + (E - 1) + '. The loop runs once per bit of the exponent, so the cost is O(log e).' });
    return f;
  }
  function draw(fr) {
    var L = fr.bits.length;
    tape.set({ items: fr.bits, cls: fr.bits.map(function (b, p) {
      if (fr.fin) return b ? 'done' : 'dim';
      if (p === fr.at) return 'active';
      return p > fr.at && fr.at >= 0 ? (b ? 'done' : 'dim') : null;
    }), ptrs: fr.at >= 0 ? { bit: fr.at } : {} });
    led.textContent = '';
    led.appendChild(k.h('tr', k.h('th', { text: 'power' }), k.h('th', { text: 'value mod m' }), k.h('th', { text: 'bit' }), k.h('th', { text: 'result after' })));
    for (var i = 0; i < L; i++) {
      var r = fr.rows[i];
      led.appendChild(k.h('tr', { class: r ? (i === fr.rows.length - 1 && !fr.fin ? 'now' : '') : 'off' },
        k.h('td', { html: 'x<sup>' + Math.pow(2, i) + '</sup>' }),
        k.h('td', { text: r ? r.sq : '·' }),
        k.h('td', { class: r && r.bit ? 'use' : '', text: r ? r.bit : '·' }),
        k.h('td', { class: r && r.bit ? 'use' : '', text: r ? (r.res == null ? 'unchanged' : r.res) : '·' })));
    }
    vars.set({ result: fr.result, 'multiplications so far': fr.mults, 'one at a time would need': E - 1 });
    code.line(fr.line);
  }
  var iE = k.input({ label: 'exponent e (1 to 4095)', name: 'Exponent e', value: E, width: 150,
    help: 'The power to raise 3 to. Each bit of e costs one squaring, and each 1 bit costs one more multiply. So 4095 (twelve 1 bits) takes 23 multiplications and 2048 (one 1 bit) takes 12, against 4094 and 2047 one at a time.', on: function (v) {
    var a = k.ints(v, { min: 1, max: 4095, minLen: 1, maxLen: 1 }); iE.bad(!a); if (a) { E = a[0]; player.set(build()); }
  } });
  body.appendChild(k.tools(iE));
  body.appendChild(k.split(k.stage(tape.el, led), code.el));
  body.appendChild(vars.el);
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. Modular inverse: the row a x i mod m ---------- */
DSA.viz('p23-inverse', function (body, k) {
  var M = 7, A = 3;
  var top = k.tape({ name: 'i', index: false, ptrs: false });
  var bot = k.tape({ name: 'a × i mod m', index: false, ptrs: false });
  var pill = k.h('div', { class: 'p23-pill' }, k.h('i'), k.h('span'));
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  function gcd(a, b) { while (b) { var r = a % b; a = b; b = r; } return a; }
  function isPrime(n) { if (n < 2) return false; for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
  function powMod(x, e, m) { var r = 1 % m; x %= m; while (e > 0) { if (e & 1) r = r * x % m; x = x * x % m; e >>= 1; } return r; }
  var sA;
  function render() {
    if (A > M - 1) { A = M - 1; sA.set(A); }
    var is = [], prod = [], seen = {}, inv = -1;
    for (var i = 1; i < M; i++) { var p = (A * i) % M; is.push(i); prod.push(p); if (p === 1 && inv < 0) inv = i; }
    var cls = prod.map(function (p) { var dup = seen[p]; seen[p] = 1; return p === 1 ? 'done' : (p === 0 ? 'bad' : (dup ? 'compare' : null)); });
    top.set({ items: is, cls: is.map(function (i) { return i === inv ? 'done' : null; }) });
    bot.set({ items: prod, cls: cls });
    var g = gcd(A, M);
    pill.className = 'p23-pill' + (inv < 0 ? ' no' : '');
    pill.lastChild.textContent = inv < 0 ? 'no inverse: the remainder 1 never appears' : 'inverse of ' + A + ' mod ' + M + ' is ' + inv;
    var v = { 'gcd(a, m)': g, 'different remainders in the row': Object.keys(seen).length + ' of ' + (M - 1) };
    if (inv >= 0 && isPrime(M)) v['a^(m−2) mod m'] = powMod(A, M - 2, M);
    vars.set(v);
    out.firstChild.innerHTML = inv >= 0
      ? 'gcd(' + A + ', ' + M + ') = 1, so multiplying by ' + A + ' only reorders the remainders 1 to ' + (M - 1) + '. Each appears exactly once, which means 1 appears: <b>' + A + ' × ' + inv + ' = ' + (A * inv) + ' = ' + Math.floor(A * inv / M) + ' × ' + M + ' + 1</b>. "Divide by ' + A + '" on this clock means "multiply by ' + inv + '".' + (isPrime(M) ? ' ' + M + ' is prime, so Fermat\'s shortcut a<sup>m−2</sup> gives the same ' + inv + '.' : ' ' + M + ' is not prime, so Fermat\'s shortcut does not apply here. Extended Euclid still finds ' + inv + '.')
      : 'gcd(' + A + ', ' + M + ') = <b>' + g + '</b>. Every product ' + A + ' × i is a multiple of ' + g + ', and so is its remainder mod ' + M + '. The row can only show multiples of ' + g + ', it repeats, and 1 is not one of them. No number undoes "multiply by ' + A + '", so you cannot divide by ' + A + ' on this clock.';
  }
  sA = k.slider({ label: 'a =', name: 'a', min: 1, max: 12, value: A, width: 130,
    help: 'The number you want to divide by. When a shares no factor with m, the bottom row is the remainders 1 to m − 1 in a new order, so 1 appears (green). When it shares a factor, the row repeats and 1 never shows. a stops at m − 1.', on: function (v) { A = v; render(); } });
  body.appendChild(k.tools(k.slider({ label: 'modulus m =', name: 'Modulus m', min: 3, max: 13, value: M, width: 130,
    help: 'The size of the clock. With a prime m (5, 7, 11, 13) every a has an inverse. With m = 12, a = 5 has one but a = 4 does not, because 4 and 12 share the factor 4.', on: function (v) { M = v; render(); } }), sA));
  body.appendChild(k.stage(top.el, bot.el));
  body.appendChild(pill);
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(k.legend([['done', 'the product that leaves remainder 1'], ['compare', 'a remainder seen before'], ['bad', 'remainder 0']]));
  render();
});

/* ---------- 6. Diffie-Hellman with small numbers ---------- */
DSA.viz('p23-dh', function (body, k) {
  var P = 23, G = 5, a = 6, b = 15;
  var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'Diffie-Hellman key exchange' });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  function powMod(x, e, m) { var r = 1; x %= m; while (e > 0) { if (e & 1) r = r * x % m; x = x * x % m; e >>= 1; } return r; }
  function box(x, y, w, h, st) { return k.s('g', { class: 'g-node ' + (st || '') }, k.s('rect', { x: x, y: y, width: w, height: h, rx: 10 })); }
  function t(x, y, txt, cls, anchor) { return k.s('text', { x: x, y: y, class: cls || 'p23-lbl', 'text-anchor': anchor || 'middle', text: txt }); }
  function render() {
    var Apub = powMod(G, a, P), Bpub = powMod(G, b, P), s1 = powMod(Bpub, a, P), s2 = powMod(Apub, b, P);
    var tries = 0; for (var e = 1; e < P; e++) { tries++; if (powMod(G, e, P) === Apub) break; }
    svg.textContent = '';
    svg.appendChild(box(4, 8, 132, 220, ''));
    svg.appendChild(box(304, 8, 132, 220, ''));
    svg.appendChild(box(150, 52, 140, 132, 's-compare'));
    svg.appendChild(t(70, 30, 'Alice'));
    svg.appendChild(t(370, 30, 'Bob'));
    svg.appendChild(t(220, 44, 'public wire', 'p23-soft'));
    svg.appendChild(t(220, 76, 'p = ' + P + '   g = ' + G));
    svg.appendChild(t(220, 112, 'A = ' + Apub + '  →'));
    svg.appendChild(t(220, 146, '←  B = ' + Bpub));
    svg.appendChild(t(220, 174, 'no secrets here', 'p23-lbl'));
    svg.appendChild(t(70, 58, 'secret a = ' + a, 'p23-soft'));
    svg.appendChild(t(70, 92, 'A = ' + G + '^' + a + ' mod ' + P));
    svg.appendChild(t(70, 112, '= ' + Apub));
    svg.appendChild(t(70, 156, 'key = B^a mod ' + P));
    svg.appendChild(t(70, 176, '= ' + Bpub + '^' + a + ' mod ' + P));
    svg.appendChild(t(370, 58, 'secret b = ' + b, 'p23-soft'));
    svg.appendChild(t(370, 92, 'B = ' + G + '^' + b + ' mod ' + P));
    svg.appendChild(t(370, 112, '= ' + Bpub));
    svg.appendChild(t(370, 156, 'key = A^b mod ' + P));
    svg.appendChild(t(370, 176, '= ' + Apub + '^' + b + ' mod ' + P));
    svg.appendChild(k.s('g', { class: 'g-node s-done' }, k.s('rect', { x: 30, y: 188, width: 80, height: 28, rx: 14 }), k.s('text', { x: 70, y: 202, text: s1 })));
    svg.appendChild(k.s('g', { class: 'g-node s-done' }, k.s('rect', { x: 330, y: 188, width: 80, height: 28, rx: 14 }), k.s('text', { x: 370, y: 202, text: s2 })));
    out.firstChild.innerHTML = 'Both sides reach <b>' + s1 + '</b>, because (g<sup>a</sup>)<sup>b</sup> and (g<sup>b</sup>)<sup>a</sup> are the same number g<sup>ab</sup>. A listener sees only ' + P + ', ' + G + ', ' + Apub + ' and ' + Bpub + '. To get the key they must find an exponent e with ' + G + '<sup>e</sup> mod ' + P + ' = ' + Apub + '. Trying e = 1, 2, 3 … finds it after <b>' + tries + '</b> tries here. With a real 2048-bit p, no known method finishes in a useful time.';
  }
  body.appendChild(k.tools(
    k.slider({ label: 'Alice picks secret a =', name: 'Alice\'s secret a', min: 1, max: 21, value: a, width: 150,
      help: 'Alice\'s private number (Bob keeps b = 15). Move it and A on the wire changes, and so does the key, but both green keys stay equal, because both sides compute g<sup>ab</sup>. A listener has to try exponents one by one until one gives A.', on: function (v) { a = v; render(); } })));
  body.appendChild(k.stage(svg));
  body.appendChild(out);
  render();
});

/* ---------- 7. Fair shuffle against the biased one ---------- */
DSA.viz('p23-shuffle', function (body, k) {
  var N = 3, rnd = k.rng(23), perms, exact, cntBad, cntFair, total;
  var rowsBad = k.h('div'), rowsFair = k.h('div');
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  function ri(n) { return Math.floor(rnd() * n); }
  function shuffleBad(a) { for (var i = 0; i < a.length; i++) { var j = ri(a.length), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function shuffleFair(a) { for (var i = a.length - 1; i > 0; i--) { var j = ri(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function letters() { return 'ABCD'.slice(0, N).split(''); }
  /* Follow every possible sequence of random picks of the biased loop: n^n of them. */
  function enumerate() {
    var count = {};
    (function rec(a, i) {
      if (i === N) { var key = a.join(''); count[key] = (count[key] || 0) + 1; return; }
      for (var j = 0; j < N; j++) { var c = a.slice(), t = c[i]; c[i] = c[j]; c[j] = t; rec(c, i + 1); }
    })(letters(), 0);
    return count;
  }
  function reset() {
    exact = enumerate(); perms = Object.keys(exact).sort();
    cntBad = {}; cntFair = {}; total = 0;
    perms.forEach(function (p) { cntBad[p] = 0; cntFair[p] = 0; });
  }
  function run(n) {
    for (var i = 0; i < n; i++) { cntBad[shuffleBad(letters()).join('')]++; cntFair[shuffleFair(letters()).join('')]++; }
    total += n; render();
  }
  function rows(holder, cnt, color) {
    holder.textContent = '';
    var even = 100 / perms.length, scale = 100 / (even * 1.75);
    perms.forEach(function (p) {
      var pct = total ? cnt[p] / total * 100 : 0;
      holder.appendChild(k.h('div', { class: 'p23-perm' }, k.h('b', { text: p }),
        k.h('div', { class: 'trk' }, k.h('i', { style: { width: Math.min(100, pct * scale) + '%', background: color } })),
        k.h('span', { class: 'num', text: total ? pct.toFixed(1) + '%' : '–' })));
    });
  }
  function render() {
    rows(rowsBad, cntBad, 'var(--v-bad)'); rows(rowsFair, cntFair, 'var(--v-done)');
    var nn = Math.pow(N, N), vals = perms.map(function (p) { return exact[p]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    vars.set({ shuffles: total, 'orders of the items (n!)': perms.length, 'pick sequences, biased (nⁿ)': nn, 'pick sequences, Fisher-Yates': perms.length });
    var worst = perms.filter(function (p) { return exact[p] === hi; })[0];
    out.firstChild.innerHTML = 'An even split would give each order <b>' + (100 / perms.length).toFixed(1) + '%</b>. The biased loop has ' + nn + ' equally likely pick sequences and ' + perms.length + ' orders to land on. ' + nn + ' ÷ ' + perms.length + ' is not a whole number, so the split cannot be even: by exact count the orders get between ' + lo + ' and ' + hi + ' sequences each (' + worst + ' gets ' + hi + ', which is ' + (hi / nn * 100).toFixed(1) + '%). Fisher-Yates has exactly ' + perms.length + ' pick sequences, one per order.';
  }
  var runRow = k.tools(
    k.button('Run 600 more', function () { run(600); }, 'primary'),
    k.button('Run 60,000 more', function () { run(60000); }),
    k.button('Reset', function () { reset(); render(); }));
  k.explain('Run buttons', 'Shuffle A, B, C that many more times with both loops and add to the counts. After 600 runs both sets of bars wobble. After a few 60,000s the Fisher-Yates bars settle at 16.7% each, while the biased ones settle at uneven heights (ACB, BAC and BCA near 18.5%), because more runs remove luck, not bias.', runRow);
  body.appendChild(runRow);
  body.appendChild(k.row(
    k.h('div', k.label('biased: j = random index in 0..n−1'), rowsBad),
    k.h('div', k.label('Fisher-Yates: j = random index in 0..i'), rowsFair)));
  body.appendChild(vars.el);
  body.appendChild(out);
  reset(); run(600);
});

/* shared by the two geometry boards: integer grid, y pointing up */
function p23Board(k, W, H, U) {
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
  var bg = k.s('g');
  for (var x = 0; x <= W; x += U * 2) bg.appendChild(k.s('path', { class: 'p23-gl', d: 'M' + x + ',0 V' + H }));
  for (var y = 0; y <= H; y += U * 2) bg.appendChild(k.s('path', { class: 'p23-gl', d: 'M0,' + y + ' H' + W }));
  svg.appendChild(bg);
  return {
    svg: svg,
    sx: function (p) { return p.x * U; },
    sy: function (p) { return H - p.y * U; },
    /* pointer event -> grid point */
    at: function (ev) {
      var r = svg.getBoundingClientRect();
      if (!r.width) return null;
      var gx = Math.round((ev.clientX - r.left) / r.width * W / U), gy = Math.round((H - (ev.clientY - r.top) / r.height * H) / U);
      return { x: k.clamp(gx, 1, W / U - 1), y: k.clamp(gy, 1, H / U - 1) };
    }
  };
}
function p23Cross(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }

/* ---------- 8. Cross product / orientation test ---------- */
DSA.viz('p23-orient', function (body, k) {
  var U = 20, bd = p23Board(k, 440, 280, U);
  var pts = { O: { x: 4, y: 3 }, A: { x: 13, y: 5 }, B: { x: 15, y: 11 } };
  var layer = k.s('g'); bd.svg.appendChild(layer);
  bd.svg.setAttribute('aria-label', 'three points and the turn they make');
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars();
  var handles = {};
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function par(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }
  function render() {
    var O = pts.O, A = pts.A, B = pts.B, c = p23Cross(O, A, B);
    var st = c > 0 ? 'done' : c < 0 ? 'bad' : 'compare';
    layer.textContent = '';
    var X = function (p) { return bd.sx(p); }, Y = function (p) { return bd.sy(p); };
    layer.appendChild(k.s('path', { class: 'p23-area', d: 'M' + X(O) + ',' + Y(O) + ' L' + X(A) + ',' + Y(A) + ' L' + X(B) + ',' + Y(B) + ' z', style: { fill: 'var(--v-' + st + ')' } }));
    layer.appendChild(k.s('path', { class: 'g-edge s-active', d: 'M' + X(O) + ',' + Y(O) + ' L' + X(A) + ',' + Y(A) }));
    layer.appendChild(k.s('path', { class: 'g-edge s-' + st, d: 'M' + X(A) + ',' + Y(A) + ' L' + X(B) + ',' + Y(B) }));
    var ex = A.x - O.x, ey = A.y - O.y, len = Math.sqrt(ex * ex + ey * ey) || 1;
    layer.appendChild(k.s('path', { class: 'g-edge', d: 'M' + X(A) + ',' + Y(A) + ' L' + (X(A) + ex / len * 70) + ',' + (Y(A) - ey / len * 70), style: { strokeDasharray: '4 5' } }));
    ['O', 'A', 'B'].forEach(function (n) {
      var p = pts[n], g = handles[n];
      g.setAttribute('transform', 'translate(' + X(p) + ',' + Y(p) + ')');
      layer.appendChild(k.s('text', { class: 'p23-lbl', x: X(p), y: Y(p) - 19, 'text-anchor': 'middle', text: n + ' (' + p.x + ', ' + p.y + ')' }));
    });
    var ax = A.x - O.x, ay = A.y - O.y, bx = B.x - O.x, by = B.y - O.y;
    vars.set({ 'A − O': '(' + neg(ax) + ', ' + neg(ay) + ')', 'B − O': '(' + neg(bx) + ', ' + neg(by) + ')', cross: neg(c), 'triangle area': Math.abs(c) / 2 });
    out.firstChild.innerHTML = 'cross = ' + par(ax) + ' × ' + par(by) + ' − ' + par(ay) + ' × ' + par(bx) + ' = <b>' + neg(c) + '</b>. ' +
      (c > 0 ? 'Positive: walking from O to A and on to B, you <b>turn left</b> (counter-clockwise). B is on the left of the dashed line.'
        : c < 0 ? 'Negative: walking from O to A and on to B, you <b>turn right</b> (clockwise). B is on the right of the dashed line.'
        : '<b>Zero</b>: the three points are on one straight line. There is no turn and the triangle has no area.') +
      ' The size of the number is twice the area of the shaded triangle.';
  }
  ['O', 'A', 'B'].forEach(function (n) {
    var g = k.s('g', { class: 'g-node p23-pt s-active' }, k.s('circle', { r: 20, style: { fill: 'transparent', stroke: 'none' } }), k.s('circle', { r: 11 }), k.s('text', { text: n }));
    handles[n] = g; bd.svg.appendChild(g);
    var drag = false;
    g.addEventListener('pointerdown', function (ev) { drag = true; try { g.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault(); });
    g.addEventListener('pointermove', function (ev) { if (!drag) return; var p = bd.at(ev); if (p) { pts[n] = p; render(); } });
    g.addEventListener('pointerup', function () { drag = false; });
    g.addEventListener('pointercancel', function () { drag = false; });
  });
  function setPts(o, a, b) { return function () { pts = { O: { x: o[0], y: o[1] }, A: { x: a[0], y: a[1] }, B: { x: b[0], y: b[1] } }; render(); }; }
  var exRow = k.tools(
    k.button('Left turn', setPts([4, 3], [13, 5], [15, 11])),
    k.button('Right turn', setPts([4, 9], [12, 9], [17, 3])),
    k.button('Straight line', setPts([3, 2], [9, 5], [17, 9])),
    k.button('Swap A and B', function () { var t = pts.A; pts.A = pts.B; pts.B = t; render(); }));
  k.explain('Example buttons', 'The first three place the points so the cross product is positive (left turn, 50), negative (right turn, −48) or zero (all on one line). <b>Swap A and B</b> walks the same triangle the other way round: the number keeps its size and flips its sign, because the area is the same but the turn is reversed.', exRow);
  k.explain('Drag a point', 'Moves O, A or B on the grid. Push B across the dashed line (the line O → A carried on) and the sign of the cross product flips, and the colour with it. On the line it is 0.');
  body.appendChild(exRow);
  body.appendChild(k.stage(bd.svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  render();
});

/* ---------- 9. Convex hull by monotone chain ---------- */
DSA.viz('p23-hull', function (body, k) {
  var U = 10, bd = p23Board(k, 440, 300, U), rnd = k.rng(149), MAX = 14;
  bd.svg.setAttribute('aria-label', 'points and their convex hull');
  bd.svg.classList.add('p23-board');
  var layer = k.s('g'); bd.svg.appendChild(layer);
  var vars = k.vars();
  var pts = [[5, 8], [10, 20], [14, 12], [18, 5], [20, 25], [24, 15], [28, 9], [30, 21], [36, 13], [39, 24], [22, 8], [15, 17]].map(function (p) { return { x: p[0], y: p[1] }; });
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }

  function build() {
    var s = pts.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; }), n = s.length, f = [];
    function snap(o) { o.s = s; f.push(o); }
    if (n < 3) {
      snap({ hull: [], note: 'Tap the board to place points. A hull needs at least 3 points that are not on one line.' });
      snap({ hull: [], note: n + ' point' + (n === 1 ? '' : 's') + ' so far. Add more, or press Random.' });
      snap({ hull: [], note: 'With fewer than 3 points the hull is the points themselves.' });
      return f;
    }
    snap({ hull: [], phase: 'sort', note: 'Sort the ' + n + ' points from left to right (ties: lower first). The numbers are positions in that order. The leftmost and rightmost points are always on the hull.' });
    var hull = [];
    function half(order, name, lower) {
      var base = hull.length;
      order.forEach(function (i) {
        while (hull.length - base >= 2) {
          var o = hull[hull.length - 2], a = hull[hull.length - 1], c = p23Cross(s[o], s[a], s[i]);
          if (c > 0) {
            snap({ hull: hull.slice(), test: [o, a, i], ok: true, phase: name, cross: c, note: 'Points ' + o + ' → ' + a + ' → ' + i + ': cross = <b>' + neg(c) + '</b>, a left turn. The chain still bends outward, so ' + a + ' stays.' });
            break;
          }
          snap({ hull: hull.slice(), test: [o, a, i], ok: false, phase: name, cross: c, note: 'Points ' + o + ' → ' + a + ' → ' + i + ': cross = <b>' + neg(c) + '</b>, ' + (c === 0 ? 'a straight line' : 'a right turn') + '. Point ' + a + ' is ' + (c === 0 ? 'on' : 'inside') + ' the line from ' + o + ' to ' + i + ', so it cannot be a corner. Pop it.' });
          hull.pop();
        }
        hull.push(i);
        snap({ hull: hull.slice(), cur: i, phase: name, note: 'Push point <b>' + i + '</b>. ' + (lower ? 'Lower' : 'Upper') + ' chain so far: ' + hull.slice(base ? base - 1 : 0).join(' → ') + '.' });
      });
      hull.pop();
    }
    var fwd = [], back = [];
    for (var i = 0; i < n; i++) { fwd.push(i); back.push(n - 1 - i); }
    half(fwd, 'lower hull, left to right', true);
    snap({ hull: hull.slice().concat([n - 1]), phase: 'turn around', note: 'The lower chain reached the rightmost point. Now walk back from right to left with the same rule. That builds the upper chain.' });
    half(back, 'upper hull, right to left', false);
    snap({ hull: hull.slice(), fin: true, phase: 'done', note: 'The hull has <b>' + hull.length + '</b> corners: ' + hull.join(' → ') + ' → ' + hull[0] + '. Every point was pushed at most twice and popped at most twice, so after the sort the two walks cost O(n). The sort is the expensive part: O(n log n).' });
    return f;
  }
  function draw(fr) {
    var s = fr.s; layer.textContent = '';
    var X = function (i) { return bd.sx(s[i]); }, Y = function (i) { return bd.sy(s[i]); };
    var on = {}; fr.hull.forEach(function (i) { on[i] = 1; });
    if (fr.hull.length > 1) {
      var d = fr.hull.map(function (i, n) { return (n ? 'L' : 'M') + X(i) + ',' + Y(i); }).join(' ') + (fr.fin ? ' z' : '');
      if (fr.fin) layer.appendChild(k.s('path', { d: d, class: 'p23-area', style: { fill: 'var(--v-done)' } }));
      layer.appendChild(k.s('path', { d: d, class: 'g-edge s-' + (fr.fin ? 'done' : 'active') }));
    }
    if (fr.test) layer.appendChild(k.s('path', { class: 'g-edge s-' + (fr.ok ? 'done' : 'bad'), style: { strokeDasharray: '6 5' }, d: 'M' + X(fr.test[1]) + ',' + Y(fr.test[1]) + ' L' + X(fr.test[2]) + ',' + Y(fr.test[2]) }));
    s.forEach(function (p, i) {
      var st = fr.fin ? (on[i] ? 's-done' : 's-dim')
        : fr.test && i === fr.test[1] ? (fr.ok ? 's-done' : 's-bad')
        : fr.test && (i === fr.test[0] || i === fr.test[2]) ? 's-compare'
        : i === fr.cur ? 's-active' : on[i] ? 's-frontier' : '';
      layer.appendChild(k.s('g', { class: 'g-node ' + st, transform: 'translate(' + X(i) + ',' + Y(i) + ')' },
        k.s('circle', { r: 10 }), k.s('text', { text: fr.phase ? i : '', style: { fontSize: '12px' } })));
    });
    vars.set({ points: s.length, phase: fr.phase || '–', 'stack (the chain)': fr.hull.length ? fr.hull.join(' ') : 'empty', cross: fr.cross == null ? '–' : neg(fr.cross) });
  }
  bd.svg.addEventListener('click', function (ev) {
    var p = bd.at(ev); if (!p || pts.length >= MAX) return;
    if (pts.some(function (q) { return Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2; })) return;
    pts.push(p); player.set(build());
  });
  body.appendChild(k.tools(
    k.button('Random', function () {
      pts = []; var n = 8 + Math.floor(rnd() * 5), guard = 0;
      while (pts.length < n && guard++ < 400) {
        var p = { x: 3 + Math.floor(rnd() * 39), y: 3 + Math.floor(rnd() * 25) };
        if (!pts.some(function (q) { return Math.abs(q.x - p.x) < 3 && Math.abs(q.y - p.y) < 3; })) pts.push(p);
      }
      player.set(build());
    }),
    k.button('Square with points inside', function () {
      pts = [[8, 5], [32, 5], [32, 25], [8, 25], [20, 5], [20, 15], [14, 12], [26, 19], [32, 15]].map(function (p) { return { x: p[0], y: p[1] }; });
      player.set(build());
    }, null, 'Four corners plus points inside and points on the edges. Press Play and watch the edge points get popped: their cross product is 0 (a straight line), so they are not corners and the hull ends with just the 4 corners.'),
    k.button('Clear', function () { pts = []; player.set(build()); })));
  k.explain('Tap the board', 'Adds a point where you tap (up to 14) and restarts the run. A point outside the current shape becomes a new corner. A point inside never ends up on the hull: the walk may push it, but a later point makes a right turn around it and it gets popped.');
  body.appendChild(k.stage(bd.svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'the three points being tested'], ['bad', 'popped: not a corner'], ['frontier', 'on the chain for now'], ['done', 'on the hull']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1000 });
});

/* ---------- 10. Line sweep over intervals ---------- */
DSA.viz('p23-sweep', function (body, k) {
  var rnd = k.rng(21), W = 440, ROW = 26, X0 = 20, SC = 10;
  var iv = [[2, 14], [5, 22], [9, 17], [14, 30], [20, 27], [24, 38]];
  var holder = k.h('div');
  var tape = k.tape({ name: 'events, sorted by x (blue = a start, amber = an end)', index: false, ptrRows: 1 });
  var vars = k.vars();
  var svg, line, segs;
  function build() {
    var ev = [];
    iv.forEach(function (p, i) { ev.push({ x: p[0], d: 1, id: i }); ev.push({ x: p[1], d: -1, id: i }); });
    /* at the same x an end comes before a start: [2,5) and [5,9) do not overlap */
    ev.sort(function (a, b) { return a.x - b.x || a.d - b.d; });
    var f = [], active = 0, best = 0, bestX = null, open = {}, closed = {};
    function snap(o) { o.ev = ev; o.active = active; o.best = best; o.bestX = bestX; o.open = k.clone(open); o.closed = k.clone(closed); f.push(o); }
    snap({ at: -1, x: 0, note: iv.length + ' bookings on a timeline. Question: what is the largest number that overlap at one moment? Comparing every pair costs O(n²). Instead, turn each booking into 2 events (a start and an end) and sort all ' + ev.length + ' events by position.' });
    ev.forEach(function (e, n) {
      active += e.d;
      if (e.d > 0) open[e.id] = 1; else { delete open[e.id]; closed[e.id] = 1; }
      var rec = active > best; if (rec) { best = active; bestX = e.x; }
      snap({ at: n, x: e.x, note: 'The line reaches x = <b>' + e.x + '</b>: booking ' + String.fromCharCode(65 + e.id) + (e.d > 0 ? ' starts, so the count goes up to ' : ' ends, so the count goes down to ') + '<b>' + active + '</b>.' + (rec ? ' That is a new maximum.' : '') });
    });
    snap({ at: ev.length, x: 42, fin: true, note: 'All events handled. The most bookings open at once was <b>' + best + '</b>, first reached at x = ' + bestX + '. Cost: O(n log n) for the sort, then one O(1) update per event. Nothing between two events can change the count, so the line never needs to stop there.' });
    return f;
  }
  function makeSvg() {
    var H = iv.length * ROW + 34;
    svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'intervals and a sweep line' });
    for (var x = 0; x <= 40; x += 5) {
      svg.appendChild(k.s('path', { class: 'p23-gl', d: 'M' + (X0 + x * SC) + ',4 V' + (H - 20) }));
      svg.appendChild(k.s('text', { class: 'p23-soft', x: X0 + x * SC, y: H - 5, 'text-anchor': 'middle', text: x }));
    }
    segs = iv.map(function (p, i) {
      var g = k.s('g', { class: 'g-node' },
        k.s('rect', { x: X0 + p[0] * SC, y: 8 + i * ROW, width: (p[1] - p[0]) * SC, height: ROW - 8, rx: 7 }),
        k.s('text', { x: X0 + (p[0] + p[1]) / 2 * SC, y: 8 + i * ROW + (ROW - 8) / 2, text: String.fromCharCode(65 + i), style: { fontSize: '12px' } }));
      svg.appendChild(g); return g;
    });
    line = k.s('path', { class: 'p23-line', d: 'M0,0 V' + (H - 18), style: { stroke: 'var(--v-active)', strokeWidth: 3, strokeLinecap: 'round' } });
    svg.appendChild(line);
    holder.textContent = ''; holder.appendChild(svg);
  }
  function draw(fr) {
    line.style.transform = 'translateX(' + (X0 + fr.x * SC) + 'px)';
    segs.forEach(function (g, i) { g.setAttribute('class', 'g-node ' + (fr.open[i] ? 's-active' : fr.closed[i] ? 's-dim' : '')); });
    tape.set({
      items: fr.ev.map(function (e, n) { return { id: 'e' + n, label: e.x }; }),
      cls: fr.ev.map(function (e, n) { return (n === fr.at ? 'lift ' : '') + (e.d > 0 ? 'frontier' : 'compare') + (n < fr.at ? ' dim' : ''); }),
      ptrs: fr.at >= 0 && fr.at < fr.ev.length ? { line: fr.at } : {}
    });
    vars.set({ 'open now': fr.active, 'most at once': fr.best, 'events handled': Math.min(fr.ev.length, fr.at + 1) + ' of ' + fr.ev.length });
  }
  makeSvg();
  var bkRow = k.tools(k.button('New bookings', function () {
    iv = [];
    for (var i = 0; i < 6; i++) { var a = Math.floor(rnd() * 30), len = 5 + Math.floor(rnd() * 14); iv.push([a, Math.min(40, a + len)]); }
    iv.sort(function (p, q) { return p[0] - q[0]; });
    makeSvg(); player.set(build());
  }), k.button('Back to back: no overlap', function () {
    iv = [[1, 7], [7, 13], [13, 19], [19, 25], [25, 31], [31, 37]];
    makeSvg(); player.set(build());
  }));
  k.explain('Booking buttons', '<b>New bookings</b> draws 6 random bookings, so you can check the count against your own eye. <b>Back to back</b> puts each start at the time the last one ends. The answer is 1, not 2, because at equal times the end event is sorted before the start, so a room freed at 7 can be booked at 7.', bkRow);
  body.appendChild(bkRow);
  body.appendChild(k.stage(holder, tape.el));
  body.appendChild(vars.el);
  var player = k.player({ frames: build(), draw: draw, interval: 1200 });
});

/* ---------- 11. One calculation in every Java number type ---------- */
DSA.viz('p23-overflow', function (body, k) {
  var A = 2000000000n, B = 2000000000n, OP = '+';
  var INT_MIN = -(1n << 31n), INT_MAX = (1n << 31n) - 1n, LONG_MIN = -(1n << 63n), LONG_MAX = (1n << 63n) - 1n;
  var led = k.h('table', { class: 'p23-led p23-ovf' });
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  function grp(v) { var neg = v < 0n, t = (neg ? -v : v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (neg ? '−' : '') + t; }
  function parse(str) {
    var t = String(str).replace(/[,_\s]/g, '');
    if (!/^-?\d{1,19}$/.test(t)) return null;
    var v = BigInt(t);
    return v < LONG_MIN || v > LONG_MAX ? null : v;
  }
  function fitsInt(v) { return v >= INT_MIN && v <= INT_MAX; }
  function render() {
    var exact = OP === '+' ? A + B : A * B, rows = [], verdict;
    var bothInt = fitsInt(A) && fitsInt(B);
    if (bothInt) {
      var wrapped = BigInt.asIntN(32, exact);
      rows.push(['int', grp(wrapped), wrapped === exact ? 'right' : 'wrong: wrapped round', wrapped === exact]);
      rows.push([(OP === '+' ? 'addExact' : 'multiplyExact') + ' (int)', fitsInt(exact) ? grp(exact) : 'throws', fitsInt(exact) ? 'right' : 'safe: no bad value', true]);
      rows.push(['(long) a ' + OP + ' b', grp(BigInt.asIntN(64, exact)), BigInt.asIntN(64, exact) === exact ? 'right' : 'wrong: wrapped round', BigInt.asIntN(64, exact) === exact]);
    } else {
      rows.push(['int', 'a or b does not fit in an int', '', false]);
    }
    var lw = BigInt.asIntN(64, exact), lok = lw === exact;
    rows.push(['long', grp(lw), lok ? 'right' : 'wrong: wrapped round', lok]);
    rows.push([(OP === '+' ? 'addExact' : 'multiplyExact') + ' (long)', lok ? grp(exact) : 'throws', lok ? 'right' : 'safe: no bad value', true]);
    var d = OP === '+' ? Number(A) + Number(B) : Number(A) * Number(B);
    var dExact = Math.abs(d) < 1e21 ? BigInt(Math.round(d)) === exact : false;
    rows.push(['double', Math.abs(d) < 1e21 ? grp(BigInt(Math.round(d))) : d.toExponential(6), dExact ? 'right' : 'last digits lost', dExact]);
    rows.push(['BigInteger', grp(exact), 'right, slower', true]);
    led.textContent = '';
    led.appendChild(k.h('tr', k.h('th', { text: 'Java' }), k.h('th', { text: 'result' }), k.h('th', { text: 'verdict' })));
    rows.forEach(function (r) {
      led.appendChild(k.h('tr', k.h('td', { text: r[0] }), k.h('td', { class: r[3] ? 'use' : '', text: r[1], style: r[3] ? null : { color: 'var(--v-bad)' } }), k.h('td', { text: r[2] })));
    });
    if (bothInt && !fitsInt(exact)) verdict = 'The true answer <b>' + grp(exact) + '</b> needs more than 31 bits plus a sign, so an <code>int</code> keeps only the low 32 bits and the value wraps round. Java gives no warning. Casting <b>one operand</b> to <code>long</code> before the operation fixes it. Casting the result after the operation is too late.';
    else if (!lok) verdict = 'The true answer <b>' + grp(exact) + '</b> does not even fit in 63 bits plus a sign. <code>long</code> wraps round silently, <code>double</code> keeps only about 16 significant digits, and only <code>BigInteger</code> (or the <code>Exact</code> methods, which throw) are safe.';
    else if (!dExact) verdict = 'Every integer type is fine here, but <code>double</code> is not: it has 53 bits of precision, so whole numbers above 2<sup>53</sup> ≈ 9 × 10<sup>15</sup> start to lose their last digits.';
    else verdict = 'The answer fits everywhere. Try the presets to see each type fail in turn.';
    out.firstChild.innerHTML = verdict;
  }
  /* one typed calculation: "a + b" or "a × b" (also * or x); commas and _ inside numbers are fine */
  function show() { return grp(A) + ' ' + OP + ' ' + grp(B); }
  var calc = k.input({ label: 'calculation: a + b or a × b', name: 'Calculation', value: show(), width: 260,
    help: 'Your own sum or product (type <code>*</code> or <code>x</code> for ×). Each row runs it in one Java type. Make the answer pass 2,147,483,647 and the <code>int</code> row wraps to a wrong value; past about 9.2 × 10<sup>18</sup> the <code>long</code> row wraps too, and only the <code>Exact</code> methods and <code>BigInteger</code> stay safe.', on: function (v) {
      var m = String(v).replace(/[,_]/g, '').replace(/−/g, '-').match(/^\s*(-?\d+)\s*([+*×xX])\s*(-?\d+)\s*$/);
      var a = m && parse(m[1]), b = m && parse(m[3]);
      calc.bad(a == null || b == null); if (a == null || b == null) return;
      A = a; B = b; OP = m[2] === '+' ? '+' : '×'; render();
    } });
  function preset(a, b, op) { return function () { A = BigInt(a); B = BigInt(b); OP = op; calc.input.value = show(); calc.bad(false); render(); }; }
  var exRow = k.tools(
    k.button('int sum overflows', preset('2000000000', '2000000000', '+')),
    k.button('100,000 squared', preset('100000', '100000', '×')),
    k.button('long product overflows', preset('3037000500', '3037000500', '×')),
    k.button('double loses digits', preset('123456789', '987654321', '×')));
  k.explain('Example calculations', 'Each one breaks a different type. <b>int sum</b>: 4 billion does not fit in an <code>int</code>. <b>100,000 squared</b>: 10 billion, the classic <code>int</code> product bug, which <code>(long) a * b</code> fixes. <b>long product</b>: just past the <code>long</code> limit. <b>double loses digits</b>: every integer type is right, but the answer has more than 16 digits, so <code>double</code> rounds it.', exRow);
  body.appendChild(k.tools(calc));
  body.appendChild(exRow);
  body.appendChild(k.stage(led));
  body.appendChild(out);
  render();
});

/* ---------- 12. Keys with a stride in a table of size m ---------- */
DSA.viz('p23-buckets', function (body, k) {
  var M = 16, S = 8, N = 48;
  var svg = k.s('svg', { viewBox: '0 0 440 210', role: 'img', 'aria-label': 'how many keys land in each bucket' });
  var vars = k.vars();
  var out = k.h('div', { class: 'viz-note' }, k.h('div'));
  function gcd(a, b) { while (b) { var r = a % b; a = b; b = r; } return a; }
  function render() {
    var cnt = []; for (var i = 0; i < M; i++) cnt.push(0);
    for (var j = 0; j < N; j++) cnt[(j * S) % M]++;
    var used = cnt.filter(function (c) { return c > 0; }).length, worst = Math.max.apply(null, cnt), g = gcd(S, M);
    svg.textContent = '';
    var bw = 420 / M, top = 16, H = 150, mx = Math.max(worst, 6);
    svg.appendChild(k.s('path', { class: 'p23-gl', d: 'M10,' + (top + H) + ' H430' }));
    var even = N / M, ey = top + H - even / mx * H;
    svg.appendChild(k.s('path', { d: 'M10,' + ey + ' H430', style: { stroke: 'var(--v-done)', strokeWidth: 1.5, strokeDasharray: '5 4' } }));
    cnt.forEach(function (c, i) {
      var h = c / mx * H, x = 10 + i * bw;
      svg.appendChild(k.s('g', { class: 'g-node ' + (c === 0 ? 's-dim' : c > even * 1.5 ? 's-bad' : 's-frontier') },
        k.s('rect', { x: x + 2, y: top + H - Math.max(h, 2), width: bw - 4, height: Math.max(h, 2), rx: 3 })));
      if (c > 0 && bw >= 22) svg.appendChild(k.s('text', { class: 'p23-soft', x: x + bw / 2, y: top + H - h - 5, 'text-anchor': 'middle', text: c }));
      if (M <= 12 || i % 2 === 0) svg.appendChild(k.s('text', { class: 'p23-soft', x: x + bw / 2, y: top + H + 16, 'text-anchor': 'middle', text: i }));
    });
    svg.appendChild(k.s('text', { class: 'p23-soft', x: 430, y: top + H + 36, 'text-anchor': 'end', text: 'bucket = key mod ' + M }));
    svg.appendChild(k.s('text', { class: 'p23-lbl', x: 430, y: ey - 6, 'text-anchor': 'end', text: 'even spread: ' + (Math.round(even * 10) / 10) + ' per bucket' }));
    vars.set({ keys: '0, ' + S + ', ' + 2 * S + ', … ' + (N - 1) * S, 'gcd(stride, m)': g, 'buckets used': used + ' of ' + M, 'longest chain': worst });
    out.firstChild.innerHTML = g === 1
      ? 'gcd(' + S + ', ' + M + ') = 1, so stepping by ' + S + ' visits every bucket before it repeats. The ' + N + ' keys spread evenly: no bucket holds more than <b>' + worst + '</b>.'
      : 'gcd(' + S + ', ' + M + ') = <b>' + g + '</b>. Every key is a multiple of ' + g + ' and so is m, so <code>key mod m</code> is always a multiple of ' + g + '. Only ' + M + ' ÷ ' + g + ' = <b>' + used + '</b> buckets can ever be hit, and each chain grows to ' + worst + '.' + (M === 16 ? ' A power-of-two size shares a factor with every even stride.' : '');
  }
  body.appendChild(k.tools(
    k.seg([[16, 'm = 16 = 2⁴'], [17, 'm = 17, prime'], [12, 'm = 12']], M, function (v) { M = v; render(); }, { name: 'Table size m',
      help: 'The number of buckets. With <b>16</b> any even stride shares a factor with m and leaves buckets empty. With <b>17</b>, a prime, no stride from 1 to 12 shares a factor, so every bucket is used. <b>12</b> has the factors 2 and 3, so strides 2, 3, 4, 6, 8, 9, 10 and 12 all bunch up.' }),
    k.slider({ label: 'key stride =', name: 'Key stride', min: 1, max: 12, value: S, width: 150,
      help: 'The gap between keys: 0, s, 2s, 3s and so on, like ids that all end in 0. Only m ÷ gcd(s, m) buckets can be hit, so with m = 16 a stride of 8 uses 2 buckets with 24 keys each, while a stride of 7 uses all 16.', on: function (v) { S = v; render(); } })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(k.legend([['frontier', 'bucket in use'], ['bad', 'overloaded bucket'], ['dim', 'bucket no key can reach']]));
  render();
});
