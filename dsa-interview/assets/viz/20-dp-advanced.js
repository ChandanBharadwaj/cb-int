/* Page 20 · DP Advanced. Five widgets, one picture per family:
   p20-stock     state diagram above a price chart (state-machine DP)
   p20-interval  a pyramid of gaps filled by length (interval DP)
   p20-tsp       a map plus a row of bits (bitmask DP, Held-Karp)
   p20-growth    n! against 2^n * n^2 on a log scale
   p20-tree      take / skip pairs flowing up a tree (tree DP)            */
(function () {
  'use strict';

  (function () {
    if (document.getElementById('p20-style')) return;
    var st = document.createElement('style');
    st.id = 'p20-style';
    st.textContent =
      '.p20-arr path{fill:none;stroke:var(--l,var(--svg-stroke));stroke-width:1.8;opacity:.5;transition:stroke .3s,stroke-width .3s,opacity .3s}' +
      '.p20-arr polygon{fill:var(--l,var(--svg-stroke));opacity:.5;transition:fill .3s,opacity .3s}' +
      '.p20-arr.on path{stroke-width:3.6;opacity:1}.p20-arr.on polygon{opacity:1}' +
      '.p20-t{font:600 14px var(--sans);fill:var(--text-soft);text-anchor:middle;dominant-baseline:central}' +
      '.p20-tb{font:700 15px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}' +
      '.p20-empty rect{fill:transparent;stroke-dasharray:3 3}.p20-empty text{fill:transparent}' +
      '.p20-br{fill:var(--v-frontier);transition:x .35s,width .35s,opacity .3s}' +
      '.p20-band{fill:var(--accent);opacity:.13;transition:x .35s,opacity .3s}' +
      '.p20-price{fill:none;stroke:var(--svg-stroke);stroke-width:2;opacity:.8}' +
      '.p20-held{fill:none;stroke:var(--v-path);stroke-width:5;stroke-linecap:round;opacity:.9}' +
      '.p20-faint{stroke:var(--svg-stroke);stroke-width:1;opacity:.22}' +
      '.p20-cand{stroke:var(--v-compare);stroke-width:2.4;stroke-dasharray:5 4;fill:none}' +
      '.p20-tour{stroke:var(--v-path);stroke-width:3.6;fill:none;stroke-linecap:round}' +
      '.p20-sm text{font-size:12.5px}.p20-c text{font-size:15px}.p20-w{font-size:15px!important}' +
      '.p20-key{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font:500 .82rem var(--sans);color:var(--text-soft);margin:10px 0 0}' +
      '.p20-key b{display:inline-flex;font:700 .74rem var(--mono);color:var(--text);border:1.5px solid var(--v-idle-line);border-radius:6px;overflow:hidden;margin-right:6px;vertical-align:middle}' +
      '.p20-key b i{font-style:normal;padding:1px 7px;background:var(--v-idle)}.p20-key b i+i{border-left:1.5px solid var(--v-idle-line)}' +
      '.p20-g{position:relative;margin:4px 0 2px}' +
      '.p20-g .r{margin:0 0 12px}' +
      '.p20-g .h{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font:600 .82rem var(--sans);color:var(--text-soft);margin-bottom:4px}' +
      '.p20-g .h b{font:700 .84rem var(--mono);color:var(--text)}' +
      '.p20-g .tr{position:relative;height:14px;border-radius:99px;background:var(--v-idle)}' +
      '.p20-g .tr i{display:block;height:100%;width:0;border-radius:99px;transition:width .3s ease}' +
      '.p20-g .tr u{position:absolute;left:40%;top:-4px;bottom:-4px;width:2px;background:var(--text);opacity:.55}' +
      '.p20-g .cap{font:500 .78rem var(--sans);color:var(--text-soft);margin:-4px 0 0;padding-left:40%}' +
      '.p20-g .cap span{display:inline-block;transform:translateX(-50%);white-space:nowrap}' +
      '@media (max-width:520px){.p20-g .cap{padding-left:0}.p20-g .cap span{transform:none;white-space:normal}}' +
      '@media (prefers-reduced-motion: reduce){.p20-arr path,.p20-arr polygon,.p20-br,.p20-band,.p20-g .tr i{transition:none}}';
    document.head.appendChild(st);
  })();

  function cls(el, base, st) { el.setAttribute('class', base + (st ? ' ' + st.split(' ').map(function (x) { return x.indexOf('p20-') === 0 || x === 'on' ? x : 's-' + x; }).join(' ') : '')); }
  function minus(v) { return v < 0 ? '−' + (-v) : String(v); }

  /* =====================================================================
     1. State-machine DP: buy and sell with a cooldown, a fee, or no rule
     ===================================================================== */
  DSA.viz('p20-stock', function (body, k) {
    var s = k.s, NEG = -1e9;
    var prices = [1, 2, 3, 0, 2], mode = 'cool', fee = 1;
    var svg = s('svg', { viewBox: '0 0 440 372', role: 'img', 'aria-label': 'state diagram above a price chart' });
    var vars = k.vars(), refs = null, M = null;
    function num(v) { return v <= NEG / 2 ? '−∞' : minus(v); }
    function zero() { return 0; }

    function spec() {
      if (mode === 'cool') return {
        order: ['hold', 'sold', 'rest'],
        name: { hold: 'HOLD', sold: 'SOLD', rest: 'REST' },
        pos: { hold: [92, 70], sold: [348, 70], rest: [220, 158] },
        tr: [
          { id: 'keep', from: 'hold', to: 'hold', g: zero, word: 'keep the share', pts: [[46, 58], [4, 42], [4, 98], [46, 82]], lab: ['keep', 24, 34] },
          { id: 'buy', from: 'rest', to: 'hold', g: function (p) { return -p; }, word: 'buy', pts: [[174, 150], [110, 96]], lab: ['buy: −price', 84, 134] },
          { id: 'sell', from: 'hold', to: 'sold', g: function (p) { return p; }, word: 'sell', pts: [[138, 70], [302, 70]], lab: ['sell: +price', 220, 56] },
          { id: 'idle', from: 'rest', to: 'rest', g: zero, word: 'stay out', pts: [[200, 182], [186, 218], [254, 218], [240, 182]], lab: ['wait', 220, 222] },
          { id: 'cool', from: 'sold', to: 'rest', g: zero, word: 'cooldown over', pts: [[330, 96], [266, 150]], lab: ['one day passes', 364, 134] }
        ],
        init: function (p) { return { hold: -p, sold: NEG, rest: 0 }; },
        ends: ['sold', 'rest']
      };
      var f = mode === 'fee' ? fee : 0;
      return {
        order: ['hold', 'free'],
        name: { hold: 'HOLD', free: 'FREE' },
        pos: { hold: [92, 110], free: [348, 110] },
        tr: [
          { id: 'keep', from: 'hold', to: 'hold', g: zero, word: 'keep the share', pts: [[46, 98], [4, 82], [4, 138], [46, 122]], lab: ['keep', 24, 74] },
          { id: 'buy', from: 'free', to: 'hold', g: function (p) { return -p; }, word: 'buy', pts: [[318, 136], [220, 190], [122, 136]], lab: ['buy: −price', 220, 178] },
          { id: 'idle', from: 'free', to: 'free', g: zero, word: 'stay out', pts: [[394, 98], [436, 82], [436, 138], [394, 122]], lab: ['wait', 416, 74] },
          { id: 'sell', from: 'hold', to: 'free', g: function (p) { return p - f; }, fee: f, word: 'sell', pts: [[122, 84], [220, 30], [318, 84]], lab: [f ? 'sell: +price − fee' : 'sell: +price', 220, 42] }
        ],
        init: function (p) { return { hold: -p, free: 0 }; },
        ends: ['free']
      };
    }

    function arrow(t) {
      var p = t.pts, n = p.length, d = 'M' + p[0] + (n === 2 ? ' L' : n === 3 ? ' Q' : ' C') + p.slice(1).map(function (q) { return q.join(','); }).join(' ');
      var a = p[n - 2], b = p[n - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L;
      var head = [b[0], b[1], b[0] - ux * 11 - uy * 5, b[1] - uy * 11 + ux * 5, b[0] - ux * 11 + uy * 5, b[1] - uy * 11 - ux * 5].join(',');
      return s('g', { class: 'p20-arr' }, s('path', { d: d }), s('polygon', { points: head }), s('text', { class: 'g-wt p20-w', x: t.lab[1], y: t.lab[2], text: t.lab[0] }));
    }

    function mk() {
      M = spec();
      svg.textContent = '';
      refs = { arr: {}, node: {}, val: {}, dot: [], tag: [] };
      M.tr.forEach(function (t) { svg.appendChild(refs.arr[t.id] = arrow(t)); });
      M.order.forEach(function (sn) {
        var x = M.pos[sn][0], y = M.pos[sn][1];
        var v = s('text', { x: x, y: y + 10, style: { fontSize: '19px' } });
        svg.appendChild(refs.node[sn] = s('g', { class: 'g-node' }, s('rect', { x: x - 46, y: y - 24, width: 92, height: 48, rx: 12 }),
          s('text', { x: x, y: y - 10, style: { fontSize: '14px' }, text: M.name[sn] }), v));
        refs.val[sn] = v;
      });
      var n = prices.length, lo = Math.min.apply(null, prices), hi = Math.max.apply(null, prices);
      refs.x = function (i) { return 34 + i * (372 / (n - 1)); };
      refs.y = function (p) { return 322 - (hi === lo ? 30 : (p - lo) / (hi - lo) * 58); };
      svg.appendChild(s('text', { class: 'p20-t', x: 34, y: 244, style: { textAnchor: 'start' }, text: 'price each day' }));
      svg.appendChild(refs.band = s('rect', { class: 'p20-band', x: 0, y: 252, width: 30, height: 100, rx: 8 }));
      svg.appendChild(s('polyline', { class: 'p20-price', points: prices.map(function (p, i) { return refs.x(i) + ',' + refs.y(p); }).join(' ') }));
      svg.appendChild(refs.held = s('g'));
      prices.forEach(function (p, i) {
        var g = s('g', { class: 'g-node' }, s('circle', { cx: refs.x(i), cy: refs.y(p), r: 6 }));
        svg.appendChild(g); refs.dot.push(g);
        svg.appendChild(s('text', { class: 'p20-tb', x: refs.x(i), y: refs.y(p) - 14, text: p }));
        svg.appendChild(s('text', { class: 'p20-t', x: refs.x(i), y: 344, text: 'd' + i }));
        var tg = s('text', { class: 'p20-tb', x: refs.x(i), y: 361 });
        svg.appendChild(tg); refs.tag.push(tg);
      });
    }

    function build() {
      var f = [], n = prices.length, val = M.init(prices[0]), win = [null];
      var names = M.order.map(function (x) { return M.name[x]; });
      f.push({ day: -1, val: null, lit: {}, note: 'Each box is a situation you can be in at the end of a day: ' + names.join(', ') + '. Each arrow is one legal move. Every box will hold one number: <b>the most cash you can have while in that situation</b>.' });
      f.push({ day: 0, val: val, lit: {}, note: 'Day 0, price ' + prices[0] + '. <b>HOLD</b> = ' + num(val.hold) + ': you bought, so you are down ' + prices[0] + '. <b>' + (mode === 'cool' ? 'REST' : 'FREE') + '</b> = 0: you did nothing.' +
        (mode === 'cool' ? ' <b>SOLD</b> is impossible on day 0, so it holds −∞ and can never win a comparison.' : '') });
      for (var d = 1; d < n; d++) {
        var p = prices[d], nv = {}, w = {}, lines = [];
        M.order.forEach(function (sn) {
          var best = null, opts = [];
          M.tr.forEach(function (t) {
            if (t.to !== sn) return;
            var from = val[t.from], imp = from <= NEG / 2, c = imp ? NEG : from + t.g(p), txt;
            if (imp) txt = t.word + ' (impossible)';
            else if (t.g === zero) txt = t.word + ' (' + num(from) + ')';
            else if (t.id === 'buy') txt = 'buy (' + M.name[t.from] + ' ' + num(from) + ' − ' + p + ' = ' + num(c) + ')';
            else txt = 'sell (HOLD ' + num(from) + ' + ' + p + (t.fee ? ' − ' + t.fee : '') + ' = ' + num(c) + ')';
            opts.push(txt);
            if (best === null || c > best.c) best = { c: c, t: t };
          });
          nv[sn] = best.c;
          if (best.c > NEG / 2) w[sn] = best.t.id;
          lines.push('<b>' + M.name[sn] + '</b> = ' + (opts.length > 1 ? 'larger of ' + opts.join(' and ') : opts[0]) + (opts.length > 1 ? ' → <b>' + num(best.c) + '</b>' : '') + '.');
        });
        win.push(w); val = nv;
        f.push({ day: d, val: nv, lit: w, note: 'Day ' + d + ', price ' + p + '. Every box reads <em>yesterday\'s</em> numbers.<br>' + lines.join('<br>') });
      }
      /* walk the winning arrows backwards to recover the trades */
      var end = M.ends[0];
      M.ends.forEach(function (e) { if (val[e] > val[end]) end = e; });
      var states = [], st = end;
      states[n - 1] = st;
      for (d = n - 1; d >= 1; d--) {
        var id = win[d][st], t = M.tr.filter(function (x) { return x.id === id; })[0];
        st = t.from; states[d - 1] = st;
      }
      var acts = [], words = [];
      for (d = 0; d < n; d++) {
        var was = d > 0 && states[d - 1] === 'hold', is = states[d] === 'hold';
        acts.push(!was && is ? 'buy' : was && !is ? 'sell' : '');
        if (acts[d]) words.push(acts[d] + ' on day ' + d + ' at ' + prices[d]);
      }
      f.push({ day: n - 1, val: val, lit: {}, fin: { end: end, states: states, acts: acts },
        note: 'The last day is over. You should not end holding a share, so the answer is ' + (M.ends.length > 1 ? 'the larger of SOLD and REST' : 'FREE') + ': <b>' + num(val[end]) + '</b>. ' +
          (words.length ? 'Following the winning arrows backwards gives the trades: ' + words.join(', ') + '.' : 'No trade makes money with these prices, so the best plan is to do nothing.') });
      return f;
    }

    function draw(fr) {
      M.tr.forEach(function (t) { cls(refs.arr[t.id], 'p20-arr', fr.lit[t.to] === t.id ? 'active on' : ''); });
      M.order.forEach(function (sn) {
        var v = fr.val ? fr.val[sn] : null;
        refs.val[sn].textContent = v == null ? '?' : num(v);
        cls(refs.node[sn], 'g-node', fr.fin ? (fr.fin.end === sn ? 'done' : '') : v == null ? '' : v <= NEG / 2 ? 'dim' : 'frontier');
      });
      refs.band.setAttribute('x', fr.day < 0 ? -40 : refs.x(fr.day) - 15);
      refs.band.style.opacity = fr.day < 0 || fr.fin ? 0 : '';
      refs.held.textContent = '';
      prices.forEach(function (p, i) {
        var held = fr.fin && fr.fin.states[i] === 'hold';
        cls(refs.dot[i], 'g-node', fr.fin ? (held || fr.fin.acts[i] === 'sell' ? 'path' : '') : i === fr.day ? 'active' : i > fr.day ? 'dim' : '');
        refs.tag[i].textContent = fr.fin ? fr.fin.acts[i] : '';
        if (held && i + 1 < prices.length) refs.held.appendChild(s('line', { class: 'p20-held', x1: refs.x(i), y1: refs.y(p), x2: refs.x(i + 1), y2: refs.y(prices[i + 1]) }));
      });
      var o = { day: fr.day < 0 ? 'not started' : fr.day, price: fr.day < 0 ? '·' : prices[fr.day] };
      if (fr.val) o['best if you stop today'] = num(Math.max.apply(null, M.ends.map(function (e) { return fr.val[e]; })));
      if (mode === 'fee') o.fee = fee;
      vars.set(o);
    }

    function redo() { mk(); player.set(build()); }
    var inP = k.input({ label: 'prices (2-10 days, each 0-20)', name: 'Prices', value: prices.join(' '), width: 200,
      help: 'Your own prices, one per day. Each day every circle is worked out from yesterday\'s circles only, so the work is days × circles. Type a falling run such as 9 7 5 3 and every rule ends at 0: the best plan is not to trade.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 20, minLen: 2, maxLen: 10 }); inP.bad(!a); if (a) { prices = a; redo(); }
    } });
    var seg = k.seg([['cool', 'Cooldown'], ['fee', 'Fee'], ['plain', 'No rule']], mode, function (v) { mode = v; redo(); }, { name: 'Rule',
      help: 'Each rule changes the circles and arrows, not the method. <b>No rule</b>: two circles, and the default prices earn 4. <b>Cooldown</b>: after a sale you must wait one day, so a third circle appears and the best drops to 3. <b>Fee</b>: every sale pays 1, so the sell arrow earns price − 1 and two trades end at 2.' });
    body.appendChild(k.tools(inP, seg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'best cash in that situation'], ['active', 'today, and the move that won'], ['done', 'the answer'], ['path', 'days the best plan holds a share']]));
    mk();
    var player = k.player({ frames: build(), draw: draw, interval: 2200 });
  });

  /* =====================================================================
     2. Interval DP: a pyramid of gaps, filled one length at a time
     ===================================================================== */
  DSA.viz('p20-interval', function (body, k) {
    var s = k.s, mode = 'burst', raw = { burst: [3, 1, 5, 8], chain: [4, 2, 5, 3, 6] };
    var svg = s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'sequence with a pyramid of interval answers below it' });
    var vars = k.vars(), refs = null, b = null, m = 0;
    function S() { return Math.min(72, 380 / (m - 1)); }
    function X(i) { return 220 + (i - (m - 1) / 2) * S(); }
    function isWall(i) { return mode === 'burst' && (i === 0 || i === m - 1); }

    function mk() {
      b = mode === 'burst' ? [1].concat(raw.burst, [1]) : raw.chain.slice();
      m = b.length;
      svg.textContent = '';
      svg.setAttribute('viewBox', '0 0 440 ' + (100 + (m - 2) * 42 + 26));
      refs = { item: [], ptr: [], cell: {} };
      svg.appendChild(refs.br = s('rect', { class: 'p20-br', x: 0, y: 64, width: 0, height: 5, rx: 2.5 }));
      b.forEach(function (v, i) {
        var x = X(i), shape = mode === 'burst' && !isWall(i) ? s('circle', { cx: x, cy: 40, r: 16 }) : s('rect', { x: x - 15, y: 25, width: 30, height: 30, rx: 5 });
        var g = s('g', { class: 'g-node' }, shape, s('text', { x: x, y: 40, text: v }));
        svg.appendChild(g); refs.item.push(g);
        var p = s('text', { class: 'p20-tb', x: x, y: 11 });
        svg.appendChild(p); refs.ptr.push(p);
        if (mode === 'chain' && i > 0) svg.appendChild(s('text', { class: 'p20-t', x: x - S() / 2, y: 40, text: 'A' + i }));
      });
      for (var len = 1; len < m; len++) for (var l = 0; l + len < m; l++) {
        var cx = (X(l) + X(l + len)) / 2, cy = 100 + (len - 1) * 42, cw = S() - 8;
        var g2 = s('g', { class: 'g-node p20-c' }, s('rect', { x: cx - cw / 2, y: cy - 16, width: cw, height: 32, rx: 8 }), s('text', { x: cx, y: cy }));
        svg.appendChild(g2); refs.cell[l + ',' + (l + len)] = g2;
      }
    }

    function build() {
      var f = [], dp = [], ch = [], burst = mode === 'burst';
      for (var i = 0; i < m; i++) { dp.push([]); ch.push([]); for (var j = 0; j < m; j++) dp[i].push(j - i === 1 ? 0 : null); }
      function snap(o) { o.dp = k.clone(dp); f.push(o); }
      snap({ row: 1, note: burst
        ? 'The top line is the row of balloons, with a wall worth 1 added at each end. Every box below stands for the gap it sits under and will hold the most coins that gap can earn. The first row of boxes covers two neighbours with nothing between them, so each one is 0.'
        : 'The top line holds the dimension numbers. Matrix A1 is ' + b[0] + '×' + b[1] + ', A2 is ' + b[1] + '×' + b[2] + ', and so on. Every box below stands for the product of the matrices it sits under and will hold its cheapest cost. The first row is one matrix each: nothing to multiply, cost 0.' });
      for (var len = 2; len < m; len++) {
        snap({ row: len, note: burst
          ? 'Row ' + len + ': every gap with ' + (len - 1) + ' balloon' + (len > 2 ? 's' : '') + ' inside. ' + (len > 2 ? 'Each one reads only boxes from the rows above, and those rows are finished.' : 'These are the smallest real problems.')
          : 'Row ' + len + ': every product of ' + len + ' matrices in a row. ' + (len > 2 ? 'Each one reads only boxes from the rows above, and those rows are finished.' : 'These are the smallest real problems.') });
        for (var l = 0; l + len < m; l++) {
          var r = l + len, best = null;
          for (var kk = l + 1; kk < r; kk++) {
            var last = b[l] * b[kk] * b[r], tot = dp[l][kk] + dp[kk][r] + last;
            var better = best === null || (burst ? tot > best : tot < best), was = best, note;
            if (better) { best = tot; dp[l][r] = tot; ch[l][r] = kk; }
            var verdict = was === null ? (len > 2 ? ' First try, so it is the best so far.' : '') : better ? ' That beats ' + was + ', so keep it.' : ' That does not beat ' + was + '.';
            if (burst) {
              note = len === 2
                ? 'Only one balloon, <b>' + b[kk] + '</b>, sits between l (' + b[l] + ') and r (' + b[r] + '). It pops with those two as neighbours: ' + b[l] + ' × ' + b[kk] + ' × ' + b[r] + ' = <b>' + last + '</b>.'
                : 'Between l (' + b[l] + ') and r (' + b[r] + '): suppose <b>' + b[kk] + '</b> pops <em>last</em>. The rest of the gap is gone by then, so its neighbours are l and r: ' + b[l] + ' × ' + b[kk] + ' × ' + b[r] + ' = ' + last + '. Add the best of the left part (' + dp[l][kk] + ') and the right part (' + dp[kk][r] + '): <b>' + tot + '</b>.' + verdict;
            } else {
              var lhs = kk - l === 1 ? 'A' + kk : '(A' + (l + 1) + '..A' + kk + ')', rhs = r - kk === 1 ? 'A' + r : '(A' + (kk + 1) + '..A' + r + ')';
              note = 'Product A' + (l + 1) + '..A' + r + ': suppose the <em>last</em> multiplication is ' + lhs + ' × ' + rhs + '. The two sides are ' + b[l] + '×' + b[kk] + ' and ' + b[kk] + '×' + b[r] + ', so that step costs ' + b[l] + ' × ' + b[kk] + ' × ' + b[r] + ' = ' + last + '. Add the cost of building each side (' + dp[l][kk] + ' and ' + dp[kk][r] + '): <b>' + tot + '</b>.' + verdict;
            }
            snap({ l: l, r: r, k: kk, vars: { 'gap (l, r)': '(' + l + ', ' + r + ')', 'last one k': kk, 'left + right + last step': dp[l][kk] + ' + ' + dp[kk][r] + ' + ' + last + ' = ' + tot, 'best for this gap': best }, note: note });
          }
        }
      }
      var ans = dp[0][m - 1], how;
      if (burst) {
        var order = (function ord(l, r) { if (r - l < 2) return []; var c = ch[l][r]; return ord(l, c).concat(ord(c, r), [b[c]]); })(0, m - 1);
        how = 'The last box covers everything between the two walls: <b>' + ans + '</b> coins. Unwinding the recorded choices gives the popping order ' + order.join(', ') + '.';
      } else {
        var par = (function pr(l, r) { if (r - l === 1) return 'A' + r; var c = ch[l][r]; return '(' + pr(l, c) + ' × ' + pr(c, r) + ')'; })(0, m - 1);
        how = 'The last box covers the whole chain: <b>' + ans + '</b> single-number multiplications at best, using the order ' + par + '.';
      }
      snap({ fin: true, vars: { answer: ans, 'boxes filled': m * (m - 1) / 2 }, note: how });
      return f;
    }

    function draw(fr) {
      var act = fr.l != null;
      b.forEach(function (_, i) {
        cls(refs.item[i], 'g-node', !act ? '' : i === fr.l || i === fr.r ? 'frontier' : i === fr.k ? 'active' : i > fr.l && i < fr.r ? 'dim' : '');
        refs.ptr[i].textContent = !act ? '' : i === fr.l ? 'l' : i === fr.r ? 'r' : i === fr.k ? 'k' : '';
      });
      refs.br.style.opacity = act ? 1 : 0;
      if (act) { refs.br.setAttribute('x', X(fr.l)); refs.br.setAttribute('width', X(fr.r) - X(fr.l)); }
      Object.keys(refs.cell).forEach(function (key) {
        var p = key.split(','), a = +p[0], c = +p[1], v = fr.dp[a][c], st;
        if (v == null) st = !act && fr.row === c - a ? 'p20-empty frontier' : act && a === fr.l && c === fr.r ? 'p20-empty active' : 'p20-empty';
        else if (fr.fin) st = a === 0 && c === m - 1 ? 'done' : '';
        else if (act && a === fr.l && c === fr.r) st = 'active';
        else if (act && ((a === fr.l && c === fr.k) || (a === fr.k && c === fr.r))) st = 'compare';
        else if (!act && fr.row === c - a) st = 'frontier';
        else st = '';
        cls(refs.cell[key], 'g-node p20-c', st);
        refs.cell[key].lastChild.textContent = v == null ? '' : v;
      });
      vars.set(fr.vars || { 'row (gap length)': fr.row });
    }

    function redo() { mk(); player.set(build()); }
    var inB = k.input({ label: 'balloons (1-5 numbers, each 1-9)', name: 'Balloons', value: raw.burst.join(' '), width: 200,
      help: 'Your own balloons. A box tries each balloon in its gap as the <b>last</b> one to burst, because only then are its neighbours known: the two walls of the gap. Each extra balloon adds one row to the pyramid.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 9, minLen: 1, maxLen: 5 }); inB.bad(!a); if (a) { raw.burst = a; redo(); }
    } });
    var inC = k.input({ label: 'dimensions (3-7 numbers, each 1-9)', name: 'Dimensions', value: raw.chain.join(' '), width: 200,
      help: 'Matrix sizes: n numbers describe n − 1 matrices, and matrix i is (number i) × (number i + 1). A box tries each place to make the last multiplication and keeps the cheapest.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 9, minLen: 3, maxLen: 7 }); inC.bad(!a); if (a) { raw.chain = a; redo(); }
    } });
    inC.style.display = 'none';
    var seg = k.seg([['burst', 'Burst balloons (max)'], ['chain', 'Matrix chain (min)']], mode, function (v) {
      mode = v; inB.style.display = v === 'burst' ? '' : 'none'; inC.style.display = v === 'chain' ? '' : 'none'; redo();
    }, { name: 'Problem',
      help: 'Two problems, one pyramid: a box per gap, shortest gaps first, and each box reads two smaller boxes from the rows above it. <b>Burst balloons</b> keeps the largest total (167 coins here). <b>Matrix chain</b> keeps the smallest count of multiplications (114 here). Each switch also swaps the input box.' });
    body.appendChild(k.tools(seg, inB, inC));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'the two ends l and r'], ['active', 'k, tried as the last step, and the box being filled'], ['compare', 'the two smaller answers it reads'], ['done', 'the answer']]));
    mk();
    var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* =====================================================================
     3. Bitmask DP: Held-Karp on a small map
     ===================================================================== */
  DSA.viz('p20-tsp', function (body, k) {
    var s = k.s, n = 5, seed = 11, pts = [], D = [], NAMES = 'ABCDEF';
    var svg = s('svg', { viewBox: '0 0 440 304', role: 'img', 'aria-label': 'cities on a map with a row of bits below' });
    var vars = k.vars(), refs = null;

    function place() {
      var rnd = k.rng(seed * 7919 + 5), out = [];
      for (var c = 0; c < 6; c++) {
        var best = null, bestD = -1;
        for (var t = 0; t < 40; t++) {
          var p = [40 + rnd() * 360, 30 + rnd() * 150], near = 1e9;
          out.forEach(function (q) { near = Math.min(near, Math.hypot(p[0] - q[0], p[1] - q[1])); });
          if (near > bestD) { bestD = near; best = p; }
        }
        out.push([Math.round(best[0]), Math.round(best[1])]);
      }
      pts = out.slice(0, n);
      D = pts.map(function (p) { return pts.map(function (q) { return Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 25)); }); });
    }
    function bin(mask) { var t = mask.toString(2); while (t.length < n) t = '0' + t; return t; }
    function setName(mask) { var o = []; for (var i = 0; i < n; i++) if (mask >> i & 1) o.push(NAMES[i]); return '{' + o.join(', ') + '}'; }
    function pop(mask) { var c = 0; while (mask) { c += mask & 1; mask >>= 1; } return c; }
    function fact(x) { var r = 1; for (var i = 2; i <= x; i++) r *= i; return r; }
    function bx(i) { return 220 + ((n - 1) / 2 - i) * 44; }

    function mk() {
      place();
      svg.textContent = '';
      refs = { node: [], bit: [], bitT: [] };
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) svg.appendChild(s('line', { class: 'p20-faint', x1: pts[i][0], y1: pts[i][1], x2: pts[j][0], y2: pts[j][1] }));
      svg.appendChild(refs.dyn = s('g'));
      pts.forEach(function (p, c) {
        var g = s('g', { class: 'g-node' }, s('circle', { cx: p[0], cy: p[1], r: 15 }), s('text', { x: p[0], y: p[1], text: NAMES[c] }));
        svg.appendChild(g); refs.node.push(g);
      });
      svg.appendChild(s('text', { class: 'p20-t', x: pts[0][0], y: pts[0][1] + 25, text: 'start' }));
      svg.appendChild(s('text', { class: 'p20-t', x: bx(n - 1) - 50, y: 262, text: 'mask' }));
      svg.appendChild(refs.dec = s('text', { class: 'p20-tb', x: bx(0) + 50, y: 262 }));
      for (var c2 = 0; c2 < n; c2++) {
        var x = bx(c2), t = s('text', { x: x, y: 262 });
        var g2 = s('g', { class: 'g-node' }, s('rect', { x: x - 16, y: 246, width: 32, height: 32, rx: 7 }), t);
        svg.appendChild(g2); refs.bit[c2] = g2; refs.bitT[c2] = t;
        svg.appendChild(s('text', { class: 'p20-tb', x: x, y: 234, text: NAMES[c2] }));
        svg.appendChild(s('text', { class: 'p20-t', x: x, y: 292, text: 'bit ' + c2 }));
      }
    }

    function build() {
      var full = (1 << n) - 1, dp = {}, par = {}, f = [], filled = 0, total = (n - 1) * (1 << (n - 2));
      function key(mk2, j) { return mk2 * 8 + j; }
      function pathOf(mask, j) { var a = [j]; while (j !== 0) { var i = par[key(mask, j)]; mask ^= 1 << j; j = i; a.unshift(j); } return a; }
      dp[key(1, 0)] = 0;
      f.push({ mask: 1, j: 0, path: [0], cand: [], filled: 0, total: total, best: 0,
        note: 'You start at A, so A\'s bit is already 1. A state is two things: <b>the set of cities visited</b> (the row of bits) and <b>the city you are standing at</b>. The order you visited them in is deliberately forgotten.' });
      for (var mask = 1; mask <= full; mask++) {
        if (!(mask & 1)) continue;
        for (var j = 1; j < n; j++) {
          if (!(mask >> j & 1)) continue;
          var prev = mask ^ (1 << j), cand = [], best = null;
          for (var i = 0; i < n; i++) {
            if (!(prev >> i & 1) || (i === 0 && prev !== 1)) continue;
            var c = { i: i, base: dp[key(prev, i)], w: D[i][j] }; c.tot = c.base + c.w; cand.push(c);
            if (!best || c.tot < best.tot) best = c;
          }
          dp[key(mask, j)] = best.tot; par[key(mask, j)] = best.i; filled++;
          var note, mid = pop(mask) - 2;
          if (prev === 1) note = 'Visited ' + setName(mask) + ', standing at <b>' + NAMES[j] + '</b>. Only the start came before, so the cost is the road A to ' + NAMES[j] + ': <b>' + best.tot + '</b>.';
          else note = 'Visited ' + setName(mask) + ', standing at <b>' + NAMES[j] + '</b>. Switch ' + NAMES[j] + '\'s bit off to get the set from one step earlier: ' + setName(prev) + '. Try each city of it as the stop before: ' +
            cand.map(function (q) { return 'from ' + NAMES[q.i] + ', ' + q.base + ' + ' + q.w + ' = ' + q.tot; }).join('; ') + '. Keep the smallest: <b>' + best.tot + '</b>.' +
            (mid >= 2 ? ' ' + fact(mid) + ' different visiting orders end in this state, and the table keeps one number for all of them.' : '');
          f.push({ mask: mask, j: j, path: pathOf(mask, j), cand: cand, filled: filled, total: total, best: best.tot, note: note });
        }
      }
      var close = [], win = null;
      for (j = 1; j < n; j++) { var q = { i: j, base: dp[key(full, j)], w: D[j][0] }; q.tot = q.base + q.w; close.push(q); if (!win || q.tot < win.tot) win = q; }
      var tour = pathOf(full, win.i).concat([0]);
      f.push({ mask: full, j: 0, path: tour.slice(0, -1), cand: close, closing: true, filled: filled, total: total, best: win.tot,
        note: 'Every bit is 1, so every city is visited. Close the loop back to A from each possible last city: ' + close.map(function (q2) { return 'from ' + NAMES[q2.i] + ', ' + q2.base + ' + ' + q2.w + ' = ' + q2.tot; }).join('; ') + '. The smallest is <b>' + win.tot + '</b>.' });
      f.push({ mask: full, j: 0, path: tour, cand: [], fin: true, filled: filled, total: total, best: win.tot,
        note: 'Shortest tour: ' + tour.map(function (c3) { return NAMES[c3]; }).join(' → ') + ', length <b>' + win.tot + '</b>. The table needed ' + filled + ' states. Checking every order one by one would walk ' + fact(n - 1) + ' tours of ' + n + ' roads each.' });
      return f;
    }

    function draw(fr) {
      refs.dyn.textContent = '';
      function mid(a, c, t) { refs.dyn.appendChild(s('text', { class: 'g-wt p20-w', x: (pts[a][0] + pts[c][0]) / 2, y: (pts[a][1] + pts[c][1]) / 2, text: t })); }
      var used = {};
      fr.cand.forEach(function (q) {
        var a = q.i, c = fr.closing ? 0 : fr.j;
        used[Math.min(a, c) + '-' + Math.max(a, c)] = 1;
        refs.dyn.appendChild(s('line', { class: 'p20-cand', x1: pts[a][0], y1: pts[a][1], x2: pts[c][0], y2: pts[c][1] }));
      });
      for (var i = 0; i + 1 < fr.path.length; i++) {
        var a = fr.path[i], c = fr.path[i + 1];
        used[Math.min(a, c) + '-' + Math.max(a, c)] = 1;
        refs.dyn.appendChild(s('line', { class: 'p20-tour', x1: pts[a][0], y1: pts[a][1], x2: pts[c][0], y2: pts[c][1] }));
      }
      Object.keys(used).forEach(function (e) { var p = e.split('-'); mid(+p[0], +p[1], D[+p[0]][+p[1]]); });
      for (var c2 = 0; c2 < n; c2++) {
        var on = fr.mask >> c2 & 1, here = !fr.fin && !fr.closing && c2 === fr.j;
        cls(refs.node[c2], 'g-node', fr.fin ? 'path' : here ? 'active' : on ? 'frontier' : '');
        cls(refs.bit[c2], 'g-node', fr.fin ? 'path' : here ? 'active' : on ? 'frontier' : '');
        refs.bitT[c2].textContent = on ? 1 : 0;
      }
      refs.dec.textContent = '= ' + fr.mask;
      vars.set({ mask: bin(fr.mask), 'standing at': fr.fin || fr.closing ? 'back to A' : NAMES[fr.j], 'cheapest so far': fr.best, 'states filled': fr.filled + ' of ' + fr.total, 'orders to try instead': fact(n - 1) });
    }

    function redo() { mk(); player.set(build()); }
    body.appendChild(k.tools(
      k.slider({ label: 'cities n =', name: 'Cities n', min: 3, max: 6, value: n, width: 130,
        help: 'How many cities. Each extra city doubles the number of visited sets, so the states filled grow roughly like 2ⁿ × n: 12, 32 and 80 for 4, 5 and 6 cities. The orders to try one by one grow faster: 6, 24, then 120.', on: function (v) { n = v; redo(); } })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'visited (bit is 1)'], ['active', 'the city you stand at'], ['compare', 'stops tried as the one before (dashed)'], ['path', 'cheapest route for this state']]));
    mk();
    var player = k.player({ frames: build(), draw: draw, interval: 1900 });
  });

  /* =====================================================================
     4. How fast the two approaches grow
     ===================================================================== */
  DSA.viz('p20-growth', function (body, k) {
    var h = k.h, n = 12, SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    function big(v) {
      if (v < 1e12) return Math.round(v).toLocaleString('en-US');
      var e = Math.floor(Math.log10(v)), mnt = (v / Math.pow(10, e)).toFixed(1);
      return mnt + ' × 10' + String(e).split('').map(function (d) { return SUP[+d]; }).join('');
    }
    function bytes(v) { return v < 1024 ? v + ' bytes' : v < 1048576 ? (v / 1024).toFixed(1) + ' KB' : v < 1073741824 ? (v / 1048576).toFixed(1) + ' MB' : (v / 1073741824).toFixed(1) + ' GB'; }
    function row(label, color) {
      var val = h('b'), bar = h('i', { style: { background: color } });
      var el = h('div', { class: 'r' }, h('div', { class: 'h' }, h('span', { text: label }), val), h('div', { class: 'tr' }, bar, h('u')));
      return { el: el, set: function (v) { val.textContent = big(v); bar.style.width = k.clamp(Math.log10(Math.max(v, 1)) / 20 * 100, 1, 100) + '%'; } };
    }
    var r1 = row('Try every order: n! steps', 'var(--v-bad)');
    var r2 = row('Bitmask table, time: 2ⁿ × n² steps', 'var(--v-done)');
    var r3 = row('Bitmask table, memory: 2ⁿ × n numbers', 'var(--v-frontier)');
    var out = h('div', { class: 'viz-note' }, h('div'));
    var vars = k.vars();
    function paint() {
      var f = 1; for (var i = 2; i <= n; i++) f *= i;
      var t = Math.pow(2, n) * n * n, mem = Math.pow(2, n) * n;
      r1.set(f); r2.set(t); r3.set(mem);
      vars.set({ n: n, 'table size as int[]': bytes(mem * 4), 'n! ÷ (2ⁿ × n²)': f >= t ? big(f / t) + ' times' : 'less than 1' });
      out.firstChild.innerHTML = f < t
        ? 'At n = ' + n + ' trying every order is still the smaller number: ' + big(f) + ' against ' + big(t) + '. The table starts to win at n = 8.'
        : t <= 1e8
          ? 'At n = ' + n + ' the table needs ' + big(t) + ' steps, left of the marker. Trying every order needs ' + big(f) + (f > 1e8 ? ', far to the right of it.' : '.')
          : 'At n = ' + n + ' even the table is past the marker (' + big(t) + ' steps) and holds ' + bytes(mem * 4) + '. This is why bitmask problems cap n at about 20. Trying every order would take ' + big(f) + ' steps.';
    }
    body.appendChild(k.tools(k.slider({ label: 'items n =', name: 'Items n', min: 3, max: 22, value: n, width: 220,
      help: 'The number of items (or cities). Below 8, n! is still the smaller number. From 8 on the table wins, and by 12 it is 812 times faster. Near 20 even the table passes the one-second marker and needs 80 MB.', on: function (v) { n = v; paint(); } })));
    body.appendChild(k.stage(h('div', { class: 'p20-g' }, r1.el, r2.el, r3.el, h('div', { class: 'cap' }, h('span', { text: '▲ 10⁸ steps: a common rule of thumb for about one second' })))));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(h('p', { class: 'muted small', style: { margin: '8px 0 0' }, text: 'The bars use a log scale: each equal step to the right is ten times more work. The full width is 10²⁰.' }));
    paint();
  });

  /* =====================================================================
     5. Tree DP: every node keeps a take / skip pair
     ===================================================================== */
  DSA.viz('p20-tree', function (body, k) {
    var s = k.s, text = '1 9 2 x x 8 3', root = null, L = null, refs = null;
    var svg = s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'binary tree where every node has a take and a skip box' });
    var vars = k.vars();

    function parse(str) {
      var t = String(str).trim().split(/[\s,]+/).filter(Boolean);
      if (!t.length || t.length > 25) return null;
      var vals = [];
      for (var i = 0; i < t.length; i++) {
        if (/^\d{1,2}$/.test(t[i])) vals.push(+t[i]);
        else if (/^(x|null|-|_)$/i.test(t[i])) vals.push(null);
        else return null;
      }
      if (vals[0] == null) return null;
      var rt = { v: vals[0], id: 'n0', d: 0 }, q = [rt], count = 1; i = 1;
      while (q.length && i < vals.length) {
        var node = q.shift();
        ['l', 'r'].forEach(function (side) {
          if (i >= vals.length) return;
          if (vals[i] != null) { var c = { v: vals[i], id: 'n' + i, d: node.d + 1 }; node[side] = c; q.push(c); count++; }
          i++;
        });
      }
      if (i < vals.length || count > 12) return null;
      var deep = 0; (function w(nd) { if (!nd) return; deep = Math.max(deep, nd.d); w(nd.l); w(nd.r); })(rt);
      return deep > 3 ? null : rt;
    }

    function mk() {
      var count = 0; (function w(nd) { if (!nd) return; count++; w(nd.l); w(nd.r); })(root);
      var dx = count > 1 ? Math.min(64, 380 / (count - 1)) : 0;
      L = k.treeLayout(root, { dx: dx, dy: 80, pad: 30 });
      var shift = (440 - (60 + (count - 1) * dx)) / 2, pos = {};
      L.nodes.forEach(function (nd) { pos[nd.id] = { x: nd.x + shift, y: nd.y }; });
      svg.textContent = '';
      var W = Math.max(250, 60 + (count - 1) * dx);
      shift = (W - (60 + (count - 1) * dx)) / 2;
      L.nodes.forEach(function (nd) { pos[nd.id].x = nd.x + shift; });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (L.h + 34));
      svg.style.maxWidth = Math.round(W * 1.5) + 'px';
      refs = { pos: pos, node: {}, take: {}, skip: {}, edge: {} };
      L.edges.forEach(function (e) {
        var a = pos[e[0]], c = pos[e[1]];
        svg.appendChild(refs.edge[e[1]] = s('path', { class: 'g-edge', d: 'M' + a.x + ',' + (a.y + 38) + ' L' + c.x + ',' + (c.y - 16) }));
      });
      L.nodes.forEach(function (nd) {
        var p = pos[nd.id];
        svg.appendChild(refs.node[nd.id] = s('g', { class: 'g-node' }, s('circle', { cx: p.x, cy: p.y, r: 15 }), s('text', { x: p.x, y: p.y, text: nd.label })));
        svg.appendChild(refs.take[nd.id] = s('g', { class: 'g-node p20-sm' }, s('rect', { x: p.x - 28, y: p.y + 19, width: 28, height: 18, rx: 4 }), s('text', { x: p.x - 14, y: p.y + 28 })));
        svg.appendChild(refs.skip[nd.id] = s('g', { class: 'g-node p20-sm' }, s('rect', { x: p.x, y: p.y + 19, width: 28, height: 18, rx: 4 }), s('text', { x: p.x + 14, y: p.y + 28 })));
      });
    }

    function build() {
      var f = [], val = {};
      function snap(o) { o.val = k.clone(val); f.push(o); }
      snap({ note: 'Every house gets two boxes. The left box will hold the best loot in its subtree if you <b>take</b> that house. The right box holds the best if you <b>skip</b> it. Work starts at the leaves, because a house needs its children\'s boxes first.' });
      (function dfs(nd) {
        if (!nd) return;
        dfs(nd.l); dfs(nd.r);
        var kids = [nd.l, nd.r].filter(Boolean);
        if (!kids.length) {
          val[nd.id] = { t: nd.v, s: 0 };
          snap({ cur: nd.id, write: 'ts', reads: [], note: 'House <b>' + nd.v + '</b> is a leaf. Take it and the subtree earns ' + nd.v + '. Skip it and the subtree earns 0.' });
          return;
        }
        var t = nd.v + kids.reduce(function (a, c) { return a + val[c.id].s; }, 0);
        val[nd.id] = { t: t, s: null };
        snap({ cur: nd.id, write: 't', reads: kids.map(function (c) { return [c.id, 's']; }),
          note: '<b>Take</b> house ' + nd.v + '. Its children are then off limits, so only their <em>skip</em> boxes may be used: ' + nd.v + ' + ' + kids.map(function (c) { return val[c.id].s; }).join(' + ') + ' = <b>' + t + '</b>.' });
        var sk = kids.reduce(function (a, c) { return a + Math.max(val[c.id].t, val[c.id].s); }, 0);
        val[nd.id].s = sk;
        snap({ cur: nd.id, write: 's', reads: kids.map(function (c) { return [c.id, val[c.id].t >= val[c.id].s ? 't' : 's']; }),
          note: '<b>Skip</b> house ' + nd.v + '. Each child is now free to be taken or skipped, so use the larger box of each: ' + kids.map(function (c) { return 'max(' + val[c.id].t + ', ' + val[c.id].s + ')'; }).join(' + ') + ' = <b>' + sk + '</b>.' });
      })(root);
      var rv = val[root.id], ans = Math.max(rv.t, rv.s), chosen = {}, list = [];
      snap({ cur: root.id, reads: [[root.id, rv.t >= rv.s ? 't' : 's']], vars: { answer: ans },
        note: 'Nothing sits above the root, so it may be taken or skipped. The answer is the larger of its two boxes: max(' + rv.t + ', ' + rv.s + ') = <b>' + ans + '</b>.' });
      (function pick(nd, free) {
        if (!nd) return;
        var take = free && val[nd.id].t >= val[nd.id].s;
        if (take) { chosen[nd.id] = 1; list.push(nd.v); }
        pick(nd.l, !take); pick(nd.r, !take);
      })(root, true);
      snap({ fin: chosen, vars: { answer: ans, 'houses taken': list.length },
        note: 'Walk back down to see which houses that total uses: take a house when it is allowed and its take box is the larger one. Houses taken: ' + list.join(', ') + '. Total <b>' + ans + '</b>. Each house was visited once, so the work is O(n).' });
      return f;
    }

    function draw(fr) {
      var rd = {};
      (fr.reads || []).forEach(function (r) { rd[r[0] + r[1]] = 1; });
      L.nodes.forEach(function (nd) {
        var id = nd.id, v = fr.val[id];
        cls(refs.node[id], 'g-node', fr.fin ? (fr.fin[id] ? 'path' : 'dim') : fr.cur === id ? 'active' : v && v.s != null ? 'done' : '');
        [['t', refs.take], ['s', refs.skip]].forEach(function (pr) {
          var x = v ? v[pr[0]] : null;
          pr[1][id].lastChild.textContent = x == null ? '' : x;
          cls(pr[1][id], 'g-node p20-sm', x == null ? 'p20-empty' : fr.fin ? (pr[0] === 't' && fr.fin[id] ? 'path' : '') : rd[id + pr[0]] ? 'compare' : fr.cur === id && fr.write && fr.write.indexOf(pr[0]) >= 0 ? 'active' : '');
        });
      });
      Object.keys(refs.edge).forEach(function (child) {
        var hot = fr.write && rd[child + 't'] || fr.write && rd[child + 's'];
        refs.edge[child].setAttribute('class', 'g-edge' + (hot ? ' s-compare' + (k.reduced ? '' : ' pulse') : ''));
      });
      var o = fr.vars || {};
      if (!fr.vars && fr.cur) { var cv = fr.val[fr.cur]; o = { 'take box': cv.t, 'skip box': cv.s == null ? '?' : cv.s }; }
      vars.set(o);
    }

    var inT = k.input({ label: 'tree, level by level (x = no child)', name: 'Tree', value: text, width: 230,
      help: 'Your own tree, read row by row from the top, x for a missing child. Every house is visited once, after its children, so the work grows with the number of houses.', on: function (v) {
      var r = parse(v); inT.bad(!r); if (r) { root = r; mk(); player.set(build()); }
    } });
    function preset(label, str) { return k.button(label, function () { inT.input.value = str; inT.bad(false); root = parse(str); mk(); player.set(build()); }); }
    var exRow = k.tools(preset('Two skips in a row', '1 9 2 x x 8 3'), preset('A chain', '4 1 x 1 x 4'));
    k.explain('Example trees', '<b>Two skips in a row</b>: the best plan skips the root 1 and its child 2, and takes 9, 8 and 3 for 20. Robbing both children of every skipped house would miss it. <b>A chain</b> is a plain street of houses 4, 1, 1, 4, as in House Robber: the tree method gives the same answer, 8.', exRow);
    body.appendChild(k.tools(inT));
    body.appendChild(exRow);
    body.appendChild(k.stage(svg));
    body.appendChild(k.h('div', { class: 'p20-key' }, k.h('span', k.h('b', k.h('i', { text: 'take' }), k.h('i', { text: 'skip' })), 'the two boxes under every house')));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'house being worked out'], ['compare', 'child boxes it reads'], ['done', 'both boxes final'], ['path', 'houses in the best plan']]));
    root = parse(text); mk();
    var player = k.player({ frames: build(), draw: draw, interval: 1900 });
  });
})();
