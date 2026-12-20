/* Widgets for pages/18-dp-1d.html
   p18-ways    climbing stairs solved four ways (plain recursion, memo, table, two variables) with a tally of repeated work
   p18-pick    hands-on: pick houses to rob yourself, alarm on neighbours, compare with the best plan
   p18-rob     house robber: rob / skip candidates per house, dp row, trace back of the chosen houses
   p18-coins   coin change table over amounts with the last coin per cell, trace back, and a greedy attempt beside it
   p18-lis     longest increasing subsequence: the O(n^2) table or the tails array with binary search
   p18-break   word break: arcs over a string from one reachable cut to the next                                    */
(function () {
  if (!document.getElementById('p18-style')) {
    var st = document.createElement('style');
    st.id = 'p18-style';
    st.textContent =
      '.p18-house polygon{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.6;stroke-linejoin:round;transition:fill .3s,stroke .3s}' +
      '.p18-house.click{cursor:pointer}' +
      '.p18-house.click:focus-visible rect{stroke:var(--accent);stroke-width:3}' +
      '.p18-dot{fill:var(--v-bad)}.p18-dot.once{fill:var(--v-done)}.p18-dot.hit{fill:none;stroke:var(--v-frontier);stroke-width:2}' +
      '.p18-dot.new{animation:p18-pop .45s cubic-bezier(.3,1.6,.4,1)}' +
      '@keyframes p18-pop{0%{transform:translateY(-26px);opacity:0}100%{transform:none;opacity:1}}' +
      '.p18-expr{font:600 .8rem/1.5 var(--mono);color:var(--text-soft);min-height:2.6em;margin:0 0 8px;overflow-wrap:anywhere}' +
      '.p18-expr b{color:var(--text)}' +
      '.p18-meter{margin:8px 0 0}' +
      '.p18-meter .row{display:flex;justify-content:space-between;gap:10px;font:600 .78rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
      '.p18-meter .row b{color:var(--text)}' +
      '.p18-meter .track{height:10px;border-radius:99px;background:var(--v-idle);overflow:hidden}' +
      '.p18-meter .track i{display:block;height:100%;width:0;border-radius:99px;transition:width .3s ease}' +
      '.p18-meter.off{opacity:.45}' +
      '.p18-cands{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}' +
      '.p18-cand{border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg-card);font-size:.84rem;line-height:1.35;color:var(--text-soft);transition:opacity .25s,border-color .25s,background .25s;min-width:0}' +
      '.p18-cand .h{font-weight:750;color:var(--text);text-transform:uppercase;letter-spacing:.06em;font-size:.7rem}' +
      '.p18-cand b{display:block;font:700 1rem var(--mono);color:var(--text);overflow-wrap:anywhere}' +
      '.p18-cand.win{border-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 14%,var(--bg-card))}' +
      '.p18-cand.lose{opacity:.45}' +
      '.p18-panel{border:1.5px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--bg-card);font-size:.86rem;line-height:1.4;color:var(--text-soft)}' +
      '.p18-panel .h{font-weight:750;color:var(--text);text-transform:uppercase;letter-spacing:.06em;font-size:.7rem;margin-bottom:6px}' +
      '.p18-panel .coins{display:flex;flex-wrap:wrap;gap:4px;min-height:32px;align-items:center;margin-bottom:6px}' +
      '.p18-panel.good{border-color:var(--v-done)}.p18-panel.bad{border-color:var(--v-bad)}' +
      '.p18-coin{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;font:700 .8rem var(--mono);background:var(--v-compare);color:var(--v-compare-ink);box-shadow:inset 0 0 0 2px rgba(0,0,0,.18)}' +
      '.p18-gap{margin-top:12px}' +
      '@media (prefers-reduced-motion: reduce){.p18-dot.new{animation:none}.p18-meter .track i,.p18-house polygon{transition:none}}';
    document.head.appendChild(st);
  }

  function arrowDefs(k, id) {
    return k.s('defs', k.s('marker', { id: id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' },
      k.s('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--v-compare)' })));
  }
  var seq = 0;
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* one house: roof + body + the money inside */
  function house(k, cx, top, w, label) {
    var body = k.s('rect', { x: cx - w / 2, y: top + 20, width: w, height: 38, rx: 4 });
    var roof = k.s('polygon', { points: (cx - w / 2 - 4) + ',' + (top + 21) + ' ' + cx + ',' + top + ' ' + (cx + w / 2 + 4) + ',' + (top + 21) });
    var txt = k.s('text', { x: cx, y: top + 40, text: label });
    var g = k.s('g', { class: 'g-node p18-house' }, body, roof, txt);
    g.set = function (stt, extra) { g.setAttribute('class', 'g-node p18-house' + (extra ? ' ' + extra : '') + (stt ? ' s-' + stt : '')); };
    return g;
  }

  /* ================= 1. Climbing stairs, four ways ================= */
  DSA.viz('p18-ways', function (body, k) {
    var N = 6, mode = 'plain', cells = [], gDots, gArc, svg, mid = 'p18ar' + (++seq);
    var holder = k.h('div'), expr = k.h('div', { class: 'p18-expr' }), vars = k.vars(), codeHolder = k.h('div');
    var SRC = {
      plain: ['int ways(int i) {', '    if (i <= 2) return i;  // base case', '    return ways(i - 1) + ways(i - 2);', '}'],
      memo: ['int ways(int i) {', '    if (i <= 2) return i;', '    if (memo[i] != 0) return memo[i];', '    memo[i] = ways(i - 1) + ways(i - 2);', '    return memo[i];', '}'],
      table: ['dp[1] = 1; dp[2] = 2;', 'for (int i = 3; i <= n; i++) {', '    dp[i] = dp[i - 1] + dp[i - 2];', '}', 'return dp[n];'],
      two: ['int prev2 = 1, prev1 = 2;', 'for (int i = 3; i <= n; i++) {', '    int cur = prev1 + prev2;', '    prev2 = prev1;', '    prev1 = cur;', '}', 'return prev1;']
    };
    var NAMES = { plain: 'plain recursion', memo: 'recursion + memo', table: 'bottom-up table', two: 'two variables' };
    var COLORS = { plain: 'var(--v-bad)', memo: 'var(--v-frontier)', table: 'var(--v-done)', two: 'var(--v-done)' };
    var codes = {}, meters = {};
    Object.keys(SRC).forEach(function (m) {
      codes[m] = k.code(SRC[m].join('\n'));
      var val = k.h('b'), bar = k.h('i', { style: { background: COLORS[m] } });
      meters[m] = { el: k.h('div', { class: 'p18-meter' }, k.h('div', { class: 'row' }, k.h('span', { text: NAMES[m] }), val), k.h('div', { class: 'track' }, bar)), val: val, bar: bar };
    });

    function build(n, md) {
      var f = [], tally = [], hits = [], val = [], gone = [], stack = [], work = 0, adds = 0, depthMax = 0, i;
      for (i = 0; i <= n; i++) { tally.push(0); hits.push(0); val.push(null); gone.push(false); }
      function snap(o) {
        o.tally = tally.slice(); o.hits = hits.slice(); o.val = val.slice(); o.gone = gone.slice(); o.stack = stack.slice();
        o.work = work; o.adds = adds; o.depth = depthMax; f.push(o);
      }
      function nth(t) { return t === 2 ? 'second' : t === 3 ? 'third' : t + 'th'; }
      if (md === 'plain' || md === 'memo') {
        snap({ line: 1, note: md === 'plain'
          ? 'How many ways are there to climb <b>' + n + '</b> stairs, taking 1 or 2 at a time? Plain recursion asks for ways(' + n + ') and saves nothing. Each dot will mark one time a sub-problem is worked out.'
          : 'The same recursion, with one extra rule: before working anything out, look in the table. After working it out, write it down.' });
        var ways = function (m) {
          work++; stack.push(m); depthMax = Math.max(depthMax, stack.length);
          if (m <= 2) {
            tally[m]++;
            if (md === 'memo') val[m] = m;
            snap({ cur: m, line: 2, pop: m, note: '<b>ways(' + m + ')</b> is a base case. ' + (m === 1 ? 'One stair can be climbed in 1 way.' : 'Two stairs can be climbed in 2 ways: 1+1 or 2.') + (md === 'plain' && tally[m] > 1 ? ' It has now been asked for ' + tally[m] + ' times.' : '') });
            stack.pop(); return m;
          }
          if (md === 'memo' && val[m] != null) {
            hits[m]++;
            snap({ cur: m, line: 3, hit: m, note: '<b>ways(' + m + ')</b> is already in the table. Read <b>' + val[m] + '</b> and return. The whole tree of calls below it never runs.' });
            stack.pop(); return val[m];
          }
          tally[m]++;
          snap({ cur: m, line: md === 'plain' ? 3 : 4, pop: m, note: 'Call <b>ways(' + m + ')</b>. ' + (tally[m] > 1
            ? 'This is the ' + nth(tally[m]) + ' time it is worked out from scratch, because the earlier answer was not saved.'
            : 'The last move was 1 stair from stair ' + (m - 1) + ' or 2 stairs from stair ' + (m - 2) + ', so it needs ways(' + (m - 1) + ') and ways(' + (m - 2) + ').') });
          var a = ways(m - 1), b = ways(m - 2), r = a + b; adds++;
          if (md === 'memo') val[m] = r;
          snap({ cur: m, line: md === 'plain' ? 3 : 5, reads: md === 'memo' ? [m - 1, m - 2] : null, note: 'ways(' + m + ') = ways(' + (m - 1) + ') + ways(' + (m - 2) + ') = ' + a + ' + ' + b + ' = <b>' + r + '</b>. ' + (md === 'plain'
            ? 'The answer goes back to the caller and is then forgotten.' : 'Write ' + r + ' in the table before returning.') });
          stack.pop(); return r;
        };
        var ans = ways(n);
        snap({ fin: true, line: null, note: md === 'plain'
          ? 'Answer: <b>' + ans + '</b> ways. Plain recursion made <b>' + work + '</b> calls, yet there are only ' + n + ' different sub-problems. Every red dot is work that was already done once.'
          : 'Answer: <b>' + ans + '</b> ways in <b>' + work + '</b> calls. Each sub-problem was worked out once (green dot). Each ring is a repeat that was answered from the table.' });
      } else {
        snap({ line: 1, note: md === 'table'
          ? 'No recursion. Fill a table from the smallest stair upward, so the two answers each cell needs are already written when you reach it.'
          : 'The table version only ever reads the last two cells. So keep two variables and let the older cells go.' });
        val[1] = 1; val[2] = 2; tally[1] = 1; tally[2] = 1; work = 2;
        snap({ cur: 2, line: 1, note: 'Base cases first: 1 way to climb one stair, 2 ways to climb two.' + (md === 'two' ? ' They are <b>prev2</b> = 1 and <b>prev1</b> = 2.' : '') });
        for (i = 3; i <= n; i++) {
          val[i] = val[i - 1] + val[i - 2]; tally[i] = 1; work++; adds++;
          if (md === 'two' && i - 3 >= 1) gone[i - 3] = true;
          snap({ cur: i, line: 3, reads: [i - 1, i - 2], pop: i, note: (md === 'table' ? 'dp[' + i + '] = dp[' + (i - 1) + '] + dp[' + (i - 2) + ']' : 'cur = prev1 + prev2') + ' = ' + val[i - 1] + ' + ' + val[i - 2] + ' = <b>' + val[i] + '</b>. ' +
            (md === 'two' ? (i - 3 >= 1 ? 'Stair ' + (i - 3) + ' will never be read again, so nothing needs to hold it.' : 'Then slide: prev2 takes the old prev1, and prev1 takes cur.') : 'Both cells it reads are to its left, so they were filled earlier.') });
        }
        if (md === 'two' && n - 2 >= 1) gone[n - 2] = true;
        snap({ fin: true, cur: n, line: md === 'table' ? 5 : 7, note: 'Answer: <b>' + val[n] + '</b> ways after ' + (n - 2) + ' additions. ' + (md === 'table'
          ? 'One pass, left to right, ' + n + ' cells of memory.' : 'Same pass, but only 2 numbers are alive at any moment: O(1) memory.') });
      }
      return { frames: f, work: work };
    }

    function mk() {
      var cw = Math.min(46, 420 / N), x0 = (440 - cw * N) / 2;
      svg = k.s('svg', { viewBox: '0 0 440 292', role: 'img', 'aria-label': 'tally of how often each sub-problem is solved' }, arrowDefs(k, mid));
      gDots = k.s('g'); gArc = k.s('g'); cells = [null];
      svg.appendChild(gDots);
      for (var c = 1; c <= N; c++) {
        var cx = x0 + (c - 0.5) * cw;
        var rect = k.s('rect', { x: cx - cw / 2 + 3, y: 196, width: cw - 6, height: 34, rx: 7 });
        var txt = k.s('text', { x: cx, y: 213 });
        var g = k.s('g', { class: 'g-node' }, rect, txt);
        cells.push({ g: g, rect: rect, txt: txt, cx: cx });
        svg.appendChild(g);
        svg.appendChild(k.s('text', { class: 'g-wt', x: cx, y: 244, text: c }));
      }
      svg.appendChild(k.s('text', { class: 'g-wt', x: 220, y: 14, text: 'stair number below, one dot per time it was solved' }));
      svg.appendChild(gArc);
      holder.textContent = ''; holder.appendChild(svg);
    }
    var totals = {};
    function draw(fr) {
      var c, d;
      gDots.textContent = ''; gArc.textContent = '';
      for (c = 1; c <= N; c++) {
        var cell = cells[c], isRead = fr.reads && fr.reads.indexOf(c) >= 0;
        var stt = fr.cur === c ? 'active' : isRead ? 'compare' : fr.gone[c] ? 'dim' : fr.val[c] != null ? 'done' : null;
        cell.g.setAttribute('class', 'g-node' + (stt ? ' s-' + stt : ''));
        cell.rect.setAttribute('stroke-dasharray', fr.val[c] == null ? '4 4' : '');
        cell.txt.textContent = fr.val[c] == null ? '' : fr.val[c];
        var total = fr.tally[c] + fr.hits[c];
        for (d = 0; d < total; d++) {
          var isHit = d >= fr.tally[c];
          var cls = 'p18-dot' + (isHit ? ' hit' : (mode !== 'plain' || d === 0 ? ' once' : ''));
          var isNew = !k.reduced && ((fr.pop === c && d === fr.tally[c] - 1 && !isHit) || (fr.hit === c && d === total - 1));
          var dot = k.s('circle', { class: cls + (isNew ? ' new' : ''), cx: cell.cx, cy: 184 - d * 11, r: isHit ? 3.6 : 4.5 });
          dot.style.transformBox = 'fill-box';
          gDots.appendChild(dot);
        }
      }
      if (fr.reads && fr.cur) fr.reads.forEach(function (r) {
        var a = cells[r].cx, b = cells[fr.cur].cx - (fr.cur - r) * 3;
        gArc.appendChild(k.s('path', { class: 'g-edge s-compare', d: 'M' + a + ',254 C' + a + ',' + (268 + (fr.cur - r) * 10) + ' ' + b + ',' + (268 + (fr.cur - r) * 10) + ' ' + b + ',234', 'marker-end': 'url(#' + mid + ')' }));
      });
      expr.innerHTML = (mode === 'plain' || mode === 'memo')
        ? 'call stack: ' + (fr.stack.length ? fr.stack.map(function (m) { return '<b>ways(' + m + ')</b>'; }).join(' › ') : '(empty)')
        : mode === 'two' ? 'alive right now: <b>' + (fr.cur ? (fr.cur >= 3 ? 'prev2, prev1' + (fr.fin ? '' : ', cur') : 'prev2, prev1') : 'nothing yet') + '</b>. Faded cells are no longer stored.'
        : 'filled so far: <b>' + fr.val.filter(function (v) { return v != null; }).length + '</b> of ' + N + ' cells';
      vars.set({
        'requests for a sub-problem': fr.work, 'additions': fr.adds,
        'memory': mode === 'plain' ? 'stack up to ' + fr.depth + ' frames' : mode === 'memo' ? N + ' cells + stack up to ' + fr.depth : mode === 'table' ? N + ' cells' : '2 variables'
      });
      codes[mode].line(fr.line);
      Object.keys(meters).forEach(function (m) {
        var on = m === mode, shown = on ? fr.work : totals[m];
        meters[m].el.className = 'p18-meter' + (on ? '' : ' off');
        meters[m].val.textContent = on ? fr.work + ' / ' + totals[m] : totals[m];
        meters[m].bar.style.width = Math.max(1.5, shown / totals.plain * 100) + '%';
      });
    }
    function reset() {
      Object.keys(SRC).forEach(function (m) { totals[m] = build(N, m).work; });
      codeHolder.textContent = ''; codeHolder.appendChild(codes[mode].el);
      return build(N, mode).frames;
    }
    body.appendChild(k.tools(
      k.seg([['plain', 'Plain recursion'], ['memo', 'With a memo'], ['table', 'Bottom-up table'], ['two', 'Two variables']], mode, function (v) { mode = v; player.set(reset()); }, { name: 'Method',
        help: '<b>Plain recursion</b> works out the same stair again and again, so red dots pile up on the low stairs. <b>With a memo</b> writes each answer down the first time; a repeat becomes a ring, read from the table. <b>Bottom-up table</b> fills stairs 1 to n in order with no calls. <b>Two variables</b> does the same pass but keeps only the last two answers.' }),
      k.slider({ label: 'stairs n =', name: 'Stairs n', min: 3, max: 9, value: N, width: 130,
        help: 'How many stairs to climb. Each extra stair makes plain recursion do about 1.6 times as much work, but adds only one or two requests to the others. At n = 9 the meters read 67 requests against 15 with a memo and 9 for the table.', on: function (v) { N = v; mk(); player.set(reset()); } })));
    mk();
    var side = k.h('div', codeHolder, k.h('div', { class: 'viz-label p18-gap', text: 'Work for this n (requests for a sub-problem)' }),
      meters.plain.el, meters.memo.el, meters.table.el, meters.two.el);
    body.appendChild(k.split(k.h('div', expr, k.stage(holder), vars.el), side));
    body.appendChild(k.legend([['active', 'being worked on'], ['compare', 'being read'], ['done', 'answer written down'], ['bad', 'solved again from scratch'], ['frontier', 'ring: answered from the table']]));
    var player = k.player({ frames: reset(), draw: draw, interval: 800 });
  });

  /* ================= 2. Pick the houses yourself ================= */
  DSA.viz('p18-pick', function (body, k) {
    var vals = [2, 7, 9, 3, 1], picked = {}, reveal = false, hs = [];
    var holder = k.h('div'), vars = k.vars(), out = k.h('div', { class: 'viz-note' }, k.h('div'));
    function best(a) {
      var dp = [], i, take = {};
      for (i = 0; i < a.length; i++) dp.push(Math.max(i > 0 ? dp[i - 1] : 0, (i > 1 ? dp[i - 2] : 0) + a[i]));
      for (i = a.length - 1; i >= 0;) { if (i > 0 && dp[i] === dp[i - 1]) i--; else { take[i] = true; i -= 2; } }
      return { total: dp[a.length - 1], take: take };
    }
    function plans(n) { var a = 1, b = 2, t; for (var i = 1; i < n; i++) { t = a + b; a = b; b = t; } return b; }  /* subsets with no two neighbours */
    function mk() {
      var n = vals.length, slot = Math.min(62, 424 / n), x0 = (440 - slot * n) / 2;
      var svg = k.s('svg', { viewBox: '0 0 440 96', role: 'img', 'aria-label': 'a row of houses you can click' });
      hs = [];
      vals.forEach(function (v, i) {
        var g = house(k, x0 + (i + 0.5) * slot, 8, slot - 14, v);
        g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'house ' + i + ' holding ' + v);
        var tog = function () { if (picked[i]) delete picked[i]; else picked[i] = true; render(); };
        g.addEventListener('click', tog);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); tog(); } });
        svg.appendChild(g); hs.push(g);
        svg.appendChild(k.s('text', { class: 'g-wt', x: x0 + (i + 0.5) * slot, y: 84, text: i }));
      });
      holder.textContent = ''; holder.appendChild(svg);
    }
    function render() {
      var n = vals.length, b = best(vals), sum = 0, clash = {}, any = false, i, list = [];
      for (i = 0; i < n; i++) if (picked[i]) { sum += vals[i]; list.push(vals[i]); if (picked[i + 1]) { clash[i] = clash[i + 1] = true; any = true; } }
      hs.forEach(function (g, j) {
        g.set(clash[j] ? 'bad' : picked[j] ? 'active' : (reveal && b.take[j] ? 'path' : null), 'click');
      });
      vars.set({ 'your total': any ? 'alarm' : sum, 'plans with no two neighbours': fmt(plans(n)), 'best possible': reveal ? b.total : 'hidden' });
      out.firstChild.innerHTML = any ? '<b>Alarm.</b> Two of your houses are next to each other. Drop one of the red ones.'
        : !list.length ? 'Click houses to rob them. Two houses side by side set off the alarm. Try to find the largest total before you reveal the answer. ' +
          'With ' + n + ' houses there are ' + fmt(plans(n)) + ' legal plans. With 30 houses there are ' + fmt(plans(30)) + ', and with 60 about ' + Math.round(plans(60) / 1e12) + ' trillion, so trying every plan stops working.'
        : 'Your plan: ' + list.join(' + ') + ' = <b>' + sum + '</b>. ' + (!reveal ? 'Is there a better one? Reveal the best when you think you have it.'
          : sum === b.total ? 'That is the best possible total.' : 'The best possible is <b>' + b.total + '</b>. The outlined houses show one way to get it.');
    }
    var inVals = k.input({ label: 'money per house (2-8 values, 0-99)', name: 'Money per house', value: vals.join(' '), width: 220,
      help: 'Builds your own street, one number per house. Add houses and the count of legal plans grows quickly (8 houses already allow 55), which is why guessing stops working.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 2, maxLen: 8 }); inVals.bad(!a);
      if (a) { vals = a; picked = {}; reveal = false; btn.textContent = 'Reveal the best'; mk(); render(); }
    } });
    var btn = k.button('Reveal the best', function () { reveal = !reveal; btn.textContent = reveal ? 'Hide the best' : 'Reveal the best'; render(); }, 'primary',
      'Outlines the houses of the best plan and shows its total, so you can compare it with yours. Press it again to hide it.');
    k.explain('Click a house', 'Robs that house, or gives it back if it is already robbed. Two robbed houses side by side turn red, because neighbours set off the alarm. Your total updates at once.');
    body.appendChild(k.tools(inVals, btn,
      k.button('Clear', function () { picked = {}; render(); })));
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'you rob this house'], ['bad', 'neighbours: alarm'], ['path', 'in the best plan']]));
    mk(); render();
  });

  /* ================= 3. House robber: the DP ================= */
  DSA.viz('p18-rob', function (body, k) {
    var vals = [2, 7, 9, 3, 1], hs = [], ds = [], gArc, mid = 'p18ar' + (++seq);
    var holder = k.h('div'), vars = k.vars();
    var cSkip = k.h('div', { class: 'p18-cand' }), cRob = k.h('div', { class: 'p18-cand' });
    function build() {
      var n = vals.length, dp = [], f = [], take = {}, skip = {}, i;
      for (i = 0; i < n; i++) dp.push(null);
      function snap(o) { o.dp = dp.slice(); o.take = k.clone(take); o.skip = k.clone(skip); f.push(o); }
      snap({ note: 'dp[i] will hold the most money you can take from houses 0 to i. The row fills from left to right, and each cell needs only the two cells before it.' });
      dp[0] = vals[0];
      snap({ cur: 0, cand: { rob: ['Rob house 0', String(vals[0])], skip: ['Skip house 0', '0'], win: 'rob' }, note: 'House 0 is the only house seen so far, so take it: dp[0] = <b>' + vals[0] + '</b>. This is a base case.' });
      var r1 = vals[1] > vals[0];
      dp[1] = Math.max(vals[0], vals[1]);
      snap({ cur: 1, reads: [0], cand: { rob: ['Rob house 1', String(vals[1])], skip: ['Skip house 1: keep dp[0]', String(vals[0])], win: r1 ? 'rob' : 'skip' },
        note: 'Houses 0 and 1 are neighbours, so you can take only one of them. dp[1] = max(' + vals[0] + ', ' + vals[1] + ') = <b>' + dp[1] + '</b>. Second base case.' });
      for (i = 2; i < n; i++) {
        var sk = dp[i - 1], rb = dp[i - 2] + vals[i];
        var cand = { rob: ['Rob house ' + i + ': dp[' + (i - 2) + '] + ' + vals[i], dp[i - 2] + ' + ' + vals[i] + ' = ' + rb], skip: ['Skip house ' + i + ': keep dp[' + (i - 1) + ']', String(sk)], win: null };
        snap({ cur: i, reads: [i - 1, i - 2], cand: cand, note: 'House ' + i + ' holds ' + vals[i] + '. If you rob it, house ' + (i - 1) + ' is off limits, so the rest comes from dp[' + (i - 2) + ']: ' + dp[i - 2] + ' + ' + vals[i] + ' = ' + rb + '. If you skip it, you keep dp[' + (i - 1) + '] = ' + sk + '.' });
        dp[i] = Math.max(sk, rb);
        cand = k.clone(cand); cand.win = rb > sk ? 'rob' : 'skip';
        snap({ cur: i, reads: [i - 1, i - 2], cand: cand, note: (rb > sk ? 'Robbing wins: ' + rb + ' is more than ' + sk : rb === sk ? 'A tie at ' + sk + ', so skipping is as good' : 'Skipping wins: ' + sk + ' is more than ' + rb) +
          '. Write dp[' + i + '] = <b>' + dp[i] + '</b>. Houses 0 to ' + (i - 1) + ' were not looked at again: their best is already in the row.' });
      }
      snap({ cur: n - 1, done: true, note: 'The last cell is the answer: <b>' + dp[n - 1] + '</b>. The row holds totals, not the list of houses. To get the houses, walk back from the right.' });
      for (i = n - 1; i >= 0;) {
        if (i > 0 && dp[i] === dp[i - 1]) {
          skip[i] = true;
          snap({ cur: i, reads: [i - 1], back: true, note: 'dp[' + i + '] equals dp[' + (i - 1) + '] (' + dp[i] + '), so skipping house ' + i + ' lost nothing. Mark it skipped and move one cell left.' });
          i--;
        } else {
          take[i] = true;
          snap({ cur: i, reads: i > 1 ? [i - 2] : [], back: true, note: i > 0
            ? 'dp[' + i + '] = ' + dp[i] + ' is larger than dp[' + (i - 1) + '] = ' + dp[i - 1] + ', so house ' + i + ' was robbed. House ' + (i - 1) + ' must then be skipped: jump two cells left.'
            : 'House 0 is the first house and nothing to its right forbids it, so it was robbed.' });
          if (i > 0) skip[i - 1] = true;
          i -= 2;
        }
      }
      var list = Object.keys(take).map(Number).sort(function (a, b) { return a - b; });
      snap({ fin: true, note: 'Robbed houses ' + list.join(', ') + ': ' + list.map(function (j) { return vals[j]; }).join(' + ') + ' = <b>' + dp[n - 1] + '</b>. One comparison per house, so O(n) time. Trying every plan would take about 2ⁿ steps.' });
      return f;
    }
    function mk() {
      var n = vals.length, slot = Math.min(62, 424 / n), x0 = (440 - slot * n) / 2;
      var svg = k.s('svg', { viewBox: '0 0 440 190', role: 'img', 'aria-label': 'houses and the dp row' }, arrowDefs(k, mid));
      hs = []; ds = []; gArc = k.s('g');
      vals.forEach(function (v, i) {
        var cx = x0 + (i + 0.5) * slot, w = slot - 14;
        var g = house(k, cx, 6, w, v); svg.appendChild(g); hs.push(g);
        svg.appendChild(k.s('text', { class: 'g-wt', x: cx, y: 80, text: i }));
        var rect = k.s('rect', { x: cx - w / 2, y: 98, width: w, height: 34, rx: 7 }), txt = k.s('text', { x: cx, y: 115 });
        var d = k.s('g', { class: 'g-node' }, rect, txt);
        svg.appendChild(d); ds.push({ g: d, rect: rect, txt: txt, cx: cx });
      });
      svg.appendChild(gArc);
      holder.textContent = ''; holder.appendChild(svg);
    }
    function card(el, c, win) {
      el.className = 'p18-cand' + (c && win ? (win === true ? ' win' : ' lose') : '');
      el.innerHTML = c ? '<div class="h">' + c[0] + '</div><b>' + c[1] + '</b>' : '<div class="h">&nbsp;</div><b>&nbsp;</b>';
    }
    function draw(fr) {
      var n = vals.length;
      gArc.textContent = '';
      for (var i = 0; i < n; i++) {
        hs[i].set(fr.take[i] ? 'path' : fr.skip[i] ? 'dim' : (fr.cur === i && !fr.back && !fr.done ? 'active' : null));
        var isRead = fr.reads && fr.reads.indexOf(i) >= 0;
        var stt = fr.fin ? (i === n - 1 ? 'done' : null) : fr.cur === i ? (fr.done ? 'done' : 'active') : isRead ? 'compare' : null;
        ds[i].g.setAttribute('class', 'g-node' + (stt ? ' s-' + stt : ''));
        ds[i].rect.setAttribute('stroke-dasharray', fr.dp[i] == null ? '4 4' : '');
        ds[i].txt.textContent = fr.dp[i] == null ? '' : fr.dp[i];
      }
      if (fr.reads && fr.cur != null && !fr.fin) fr.reads.forEach(function (r) {
        var a = ds[r].cx, b = ds[fr.cur].cx - (fr.cur - r) * 4, dip = 150 + (fr.cur - r) * 14;
        gArc.appendChild(k.s('path', { class: 'g-edge s-compare', d: 'M' + a + ',134 C' + a + ',' + dip + ' ' + b + ',' + dip + ' ' + b + ',136', 'marker-end': 'url(#' + mid + ')' }));
      });
      var c = fr.cand;
      card(cRob, c && c.rob, c && c.win ? (c.win === 'rob' ? true : 'lose') : null);
      card(cSkip, c && c.skip, c && c.win ? (c.win === 'skip' ? true : 'lose') : null);
      if (!c) { cRob.innerHTML = '<div class="h">Rob this house</div><b>&nbsp;</b>'; cSkip.innerHTML = '<div class="h">Skip this house</div><b>&nbsp;</b>'; }
      var got = Object.keys(fr.take).map(Number).sort(function (a, b) { return a - b; });
      vars.set({ 'dp so far': '[' + fr.dp.filter(function (v) { return v != null; }).join(', ') + ']', 'houses traced back': got.length ? got.join(', ') : 'none yet' });
    }
    var inVals = k.input({ label: 'money per house (2-8 values, 0-99)', name: 'Money per house', value: vals.join(' '), width: 230,
      help: 'Your own street, one number per house. The row is rebuilt from it: one rob-or-skip comparison per house, then the walk back. Put one big number among small ones and watch the walk back skip both of its neighbours.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 2, maxLen: 8 }); inVals.bad(!a);
      if (a) { vals = a; mk(); player.set(build()); }
    } });
    body.appendChild(k.tools(inVals, k.button('Try 2 1 1 2', function () { vals = [2, 1, 1, 2]; inVals.input.value = '2 1 1 2'; inVals.bad(false); mk(); player.set(build()); }, null,
      'Loads a street where the best plan is houses 0 and 3, skipping two houses in a row. Taking every other house gives only 3, not 4. That is why skip keeps dp[i − 1], which may itself have skipped.')));
    body.appendChild(k.label('Top: money in each house. Bottom: dp[i], the best total from houses 0 to i.'));
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(k.h('div', { class: 'p18-cands' }, cRob, cSkip));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'house being decided'], ['compare', 'cells it reads'], ['done', 'the answer'], ['path', 'robbed, found by walking back']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ================= 4. Coin change ================= */
  DSA.viz('p18-coins', function (body, k) {
    var coins = [1, 3, 4], T = 6, INF = Infinity;
    var holder = k.h('div'), tDp, tUsed, vars = k.vars();
    var pG = k.h('div', { class: 'p18-panel' }), pD = k.h('div', { class: 'p18-panel' });
    function greedy() {
      var rem = T, picks = [], cs = coins.slice().sort(function (a, b) { return b - a; });
      cs.forEach(function (c) { while (c <= rem) { picks.push(c); rem -= c; } });
      return { picks: picks, rem: rem };
    }
    function build() {
      var dp = [0], used = [null], f = [], a, cmp = 0;
      for (a = 1; a <= T; a++) { dp.push(null); used.push(null); }
      function snap(o) { o.dp = dp.slice(); o.used = used.slice(); o.cmp = cmp; f.push(o); }
      snap({ a: 0, note: 'dp[a] will hold the fewest coins that add up to amount a. Amount 0 needs <b>0</b> coins: that is the base case. Coins: ' + coins.join(', ') + '. Target: ' + T + '.' });
      for (a = 1; a <= T; a++) {
        dp[a] = INF;
        coins.forEach(function (c) {
          cmp++;
          if (c > a) { snap({ a: a, c: c, note: 'Amount ' + a + ', coin ' + c + ': the coin is larger than the amount, so it cannot be the last coin.' }); return; }
          var rest = dp[a - c];
          if (rest === INF) { snap({ a: a, c: c, read: a - c, note: 'Amount ' + a + ', coin ' + c + ': that leaves ' + (a - c) + ', which cannot be made at all (∞). This coin does not help.' }); return; }
          if (rest + 1 < dp[a]) {
            var old = dp[a]; dp[a] = rest + 1; used[a] = c;
            snap({ a: a, c: c, read: a - c, better: true, note: 'Amount ' + a + ', last coin ' + c + ': that leaves ' + (a - c) + ', which takes dp[' + (a - c) + '] = ' + rest + ' coin' + (rest === 1 ? '' : 's') + '. Total ' + rest + ' + 1 = <b>' + (rest + 1) + '</b>, ' + (old === INF ? 'the first way found' : 'better than ' + old) + '. Keep it and note the coin.' });
          } else snap({ a: a, c: c, read: a - c, note: 'Amount ' + a + ', last coin ' + c + ': dp[' + (a - c) + '] + 1 = ' + (rest + 1) + ', no better than the ' + dp[a] + ' already found. Keep ' + dp[a] + '.' });
        });
        if (dp[a] === INF) snap({ a: a, dead: true, note: 'No coin leads from amount ' + a + ' to an amount that can be made. dp[' + a + '] stays <b>∞</b>, which means "impossible".' });
      }
      var g = greedy();
      if (dp[T] === INF) {
        snap({ a: T, fin: true, path: [], note: 'dp[' + T + '] is ∞, so the answer is <b>−1</b>: no set of these coins adds up to ' + T + '. ' + (g.rem ? 'Greedy also gets stuck, with ' + g.rem + ' left over.' : '') });
        return f;
      }
      var path = [T], got = [];
      snap({ a: T, path: path.slice(), got: [], note: 'The table is full: dp[' + T + '] = <b>' + dp[T] + '</b>. To list the coins, start at ' + T + ' and follow the "last coin" row back to 0.' });
      for (a = T; a > 0;) {
        var c = used[a]; got.push(c); a -= c; path.push(a);
        snap({ a: a + c, read: a, path: path.slice(), got: got.slice(), note: 'Amount ' + (a + c) + ' was finished with coin <b>' + c + '</b>. Take it and step back to amount ' + a + '.' });
      }
      var verdict = g.rem ? 'Greedy took the largest coin each time and got stuck with ' + g.rem + ' left over. The table still found an answer.'
        : g.picks.length > dp[T] ? 'Greedy took the largest coin first and needed ' + g.picks.length + ' coins. It can never take back that first choice. The table kept the best answer for every amount, so it found ' + dp[T] + '.'
        : 'Greedy also needs ' + g.picks.length + ' here. For these coins and this target the largest-first habit happens to work. Try coins 1 3 4 with target 6.';
      snap({ a: T, fin: true, path: path.slice(), got: got.slice(), note: 'Coins used: ' + got.join(' + ') + ' = ' + T + ', so <b>' + dp[T] + '</b> coin' + (dp[T] === 1 ? '' : 's') + '. ' + verdict });
      return f;
    }
    function mk() {
      tDp = k.tape({ n: T + 1, ptrRows: 2, name: 'dp[a] = fewest coins that make amount a (index = amount)' });
      tUsed = k.tape({ n: T + 1, index: false, ptrs: false, name: 'last coin added to reach that amount' });
      holder.textContent = ''; holder.appendChild(tDp.el); holder.appendChild(tUsed.el);
    }
    function coinRow(list) { return '<div class="coins">' + (list.length ? list.map(function (c) { return '<span class="p18-coin">' + c + '</span>'; }).join('') : '<span>no coins yet</span>') + '</div>'; }
    function draw(fr) {
      var show = function (v) { return v == null ? '' : v === INF ? '∞' : v; };
      var onPath = function (i) { return fr.path && fr.path.indexOf(i) >= 0; };
      var cls = fr.dp.map(function (v, i) {
        if (onPath(i)) return 'path';
        if (i === fr.a && !fr.fin) return fr.dead ? 'bad' : 'active';
        if (i === fr.read) return 'compare';
        return v === INF ? 'bad' : null;
      });
      var ptrs = fr.fin || fr.path ? {} : { a: fr.a };
      if (!fr.path && fr.read != null) ptrs['a−c'] = { at: fr.read, color: 'var(--v-compare)' };
      tDp.set({ items: fr.dp.map(function (v, i) { return { id: 'd' + i, label: show(v) }; }), cls: cls, ptrs: ptrs });
      tUsed.set({ items: fr.used.map(function (v, i) { return { id: 'u' + i, label: v == null ? (i === 0 || fr.dp[i] == null ? '' : '–') : v }; }), cls: fr.used.map(function (_, i) { return onPath(i) && i > 0 ? 'path' : (i === fr.a && fr.better ? 'active' : null); }) });
      vars.set({ 'coin being tried': fr.c == null ? '–' : fr.c, 'cells read so far': fr.cmp, 'work bound': 'amount × coins = ' + T + ' × ' + coins.length + ' = ' + T * coins.length });
      var g = greedy(), dpT = fr.dp[T], known = dpT != null && fr.fin;
      pG.className = 'p18-panel' + (g.rem ? ' bad' : known && g.picks.length > dpT ? ' bad' : known ? ' good' : '');
      pG.innerHTML = '<div class="h">Greedy: largest coin first</div>' + coinRow(g.picks) + (g.rem ? 'Stuck with ' + g.rem + ' left and no coin small enough.' : g.picks.length + ' coin' + (g.picks.length === 1 ? '' : 's') + '. It never revisits a choice.');
      pD.className = 'p18-panel' + (fr.fin ? (dpT === INF ? ' bad' : ' good') : '');
      pD.innerHTML = '<div class="h">Table: best answer for every amount</div>' + (fr.fin && dpT === INF ? '<div class="coins"><span>impossible</span></div>Returns −1.'
        : coinRow(fr.got || []) + (fr.fin ? dpT + ' coin' + (dpT === 1 ? '' : 's') + ', and this is proven to be the fewest.' : fr.got ? 'Walking back through the "last coin" row.' : 'Still filling the table.'));
    }
    function setAll(cs, t) {
      coins = cs; T = t; inCoins.input.value = cs.join(' '); inCoins.bad(false); sl.set(t); mk(); player.set(build());
    }
    var inCoins = k.input({ label: 'coins (1-4 values, 1-12)', name: 'Coins', value: coins.join(' '), width: 150,
      help: 'The coin values you may use, as many of each as you like. Each amount tries every coin as its last coin, so more coins means more cells read, as the work bound shows.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 12, minLen: 1, maxLen: 4 }); inCoins.bad(!a);
      if (a) { coins = a.filter(function (x, i) { return a.indexOf(x) === i; }).sort(function (x, y) { return x - y; }); mk(); player.set(build()); }
    } });
    var sl = k.slider({ label: 'target amount', name: 'Target amount', min: 1, max: 11, value: T, width: 130,
      help: 'The amount to pay, which is also the last cell of the table. The table always solves every smaller amount on the way, so raising it by one adds one column. With coins 1 3 4, greedy needs too many coins at 6 but is fine at 7.', on: function (v) { T = v; mk(); player.set(build()); } });
    var exRow = k.tools(
      k.button('1 3 4 → 6', function () { setAll([1, 3, 4], 6); }),
      k.button('1 5 10 → 11', function () { setAll([1, 5, 10], 11); }),
      k.button('3 4 → 6', function () { setAll([3, 4], 6); }),
      k.button('5 7 → 11', function () { setAll([5, 7], 11); }));
    k.explain('Example coin sets', '<b>1 3 4 → 6</b>: greedy takes 4 + 1 + 1, the table finds 3 + 3. <b>1 5 10 → 11</b>: everyday coins, where greedy happens to be right. <b>3 4 → 6</b>: greedy takes 4 and is stuck with 2 left. <b>5 7 → 11</b>: no answer exists, so the table ends with ∞ and returns −1.', exRow);
    body.appendChild(k.tools(inCoins, sl));
    body.appendChild(exRow);
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.h('div', { class: 'viz-row p18-gap' }, pG, pD));
    body.appendChild(k.legend([['active', 'amount being solved'], ['compare', 'smaller amount it reads'], ['bad', 'cannot be made'], ['path', 'trace back to the coins']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1100 });
  });

  /* ================= 5. Longest increasing subsequence ================= */
  DSA.viz('p18-lis', function (body, k) {
    var nums = [3, 5, 6, 2, 7, 1, 8], mode = 'table';
    var holder = k.h('div'), tNums, tLow, vars = k.vars();
    function buildTable() {
      var n = nums.length, dp = nums.map(function () { return 1; }), prev = nums.map(function () { return -1; }), f = [], cmp = 0, best = 1, i, j;
      function snap(o) { o.dp = dp.slice(); o.cmp = cmp; o.best = best; f.push(o); }
      snap({ upto: -1, note: 'dp[i] = length of the longest increasing subsequence that <b>ends exactly at</b> index i. Every value alone is a subsequence of length 1, so every cell starts at 1.' });
      for (i = 1; i < n; i++) for (j = 0; j < i; j++) {
        cmp++;
        if (nums[j] < nums[i]) {
          if (dp[j] + 1 > dp[i]) {
            dp[i] = dp[j] + 1; prev[i] = j; best = Math.max(best, dp[i]);
            snap({ i: i, j: j, note: nums[j] + ' is smaller than ' + nums[i] + ', so ' + nums[i] + ' can go after the best run ending at ' + nums[j] + ': dp[' + j + '] + 1 = <b>' + dp[i] + '</b>. That beats the old value, so keep it.' });
          } else snap({ i: i, j: j, note: nums[j] + ' is smaller than ' + nums[i] + ', but dp[' + j + '] + 1 = ' + (dp[j] + 1) + ' is no better than the ' + dp[i] + ' already found.' });
        } else snap({ i: i, j: j, no: true, note: nums[j] + ' is not smaller than ' + nums[i] + ', so ' + nums[i] + ' cannot come after it. Skip.' });
      }
      var end = dp.indexOf(best), path = [];
      for (j = end; j >= 0; j = prev[j]) path.unshift(j);
      snap({ fin: true, path: path, note: 'The answer is the largest cell, not the last one: <b>' + best + '</b>. Following the remembered "came from" index gives one such subsequence: ' + path.map(function (p) { return nums[p]; }).join(', ') + '. Every pair (j, i) was compared, ' + cmp + ' comparisons: O(n²).' });
      return f;
    }
    function buildTails() {
      var n = nums.length, tails = [], f = [], cmp = 0, size = 0;
      function snap(o) { o.tails = tails.slice(0, size); o.cmp = cmp; o.best = size; f.push(o); }
      snap({ note: 'tails[k] = the smallest value that any increasing subsequence of length k + 1 can end with, among the values seen so far. It starts empty and always stays sorted.' });
      nums.forEach(function (x, xi) {
        var lo = 0, hi = size;
        snap({ x: xi, lo: lo, hi: hi, note: 'Next value: <b>' + x + '</b>. Binary search for the first tail that is ≥ ' + x + '. The search range is slots ' + lo + ' to ' + hi + ' (' + hi + ' means "past the end").' });
        while (lo < hi) {
          var mid = lo + ((hi - lo) >> 1); cmp++;
          if (tails[mid] < x) { snap({ x: xi, lo: lo, hi: hi, mid: mid, note: 'tails[' + mid + '] = ' + tails[mid] + ' is smaller than ' + x + ', so the slot is further right: lo = ' + (mid + 1) + '.' }); lo = mid + 1; }
          else { snap({ x: xi, lo: lo, hi: hi, mid: mid, note: 'tails[' + mid + '] = ' + tails[mid] + ' is ≥ ' + x + ', so this slot or one to its left is the answer: hi = ' + mid + '.' }); hi = mid; }
        }
        if (lo === size) {
          tails[lo] = x; size++;
          snap({ x: xi, put: lo, grew: true, note: x + ' is larger than every tail, so it extends the longest subsequence found so far. Append it: the best length is now <b>' + size + '</b>.' });
        } else {
          var old = tails[lo]; tails[lo] = x;
          snap({ x: xi, put: lo, note: old === x ? 'tails[' + lo + '] is already ' + x + '. Nothing changes: an equal value cannot extend a strictly increasing subsequence.'
            : 'Replace tails[' + lo + '] = ' + old + ' with <b>' + x + '</b>. A subsequence of length ' + (lo + 1) + ' can now end in ' + x + ' instead of ' + old + ', and a smaller ending is easier to extend later. The length does not change.' });
        }
      });
      var t = tails.slice(0, size), p = 0;
      nums.forEach(function (v) { if (p < size && v === t[p]) p++; });
      snap({ fin: true, note: 'The length of tails is the answer: <b>' + size + '</b>, found with ' + cmp + ' comparisons (about n × log₂ n). ' + (p === size
        ? 'Here tails happens to be a real subsequence of the input. That is not guaranteed.'
        : 'Note that tails = [' + t.join(', ') + '] is <b>not</b> a subsequence of the input: its values come from different subsequences. Only its length is meaningful.') });
      return f;
    }
    function mk() {
      var n = nums.length;
      tNums = k.tape({ n: n, ptrRows: 2, name: 'nums' });
      tLow = mode === 'table' ? k.tape({ n: n, ptrs: false, name: 'dp[i] = longest increasing subsequence ending at i' })
        : k.tape({ n: n, ptrRows: 3, name: 'tails (slot k holds the best ending for length k + 1)' });
      holder.textContent = ''; holder.appendChild(tNums.el); holder.appendChild(tLow.el);
    }
    function draw(fr) {
      if (mode === 'table') {
        var onPath = function (i) { return fr.path && fr.path.indexOf(i) >= 0; };
        tNums.set({ items: nums, cls: nums.map(function (_, i) { return fr.fin ? (onPath(i) ? 'path' : 'dim') : i === fr.i ? 'active' : i === fr.j ? (fr.no ? 'bad' : 'compare') : (fr.i != null && i > fr.i ? 'dim' : null); }), ptrs: fr.fin || fr.i == null ? {} : { i: fr.i, j: { at: fr.j, color: 'var(--v-compare)' } } });
        tLow.set({ items: fr.dp, cls: fr.dp.map(function (_, i) { return fr.fin ? (onPath(i) ? 'path' : null) : i === fr.i ? 'active' : i === fr.j && !fr.no ? 'compare' : null; }) });
      } else {
        tNums.set({ items: nums, cls: nums.map(function (_, i) { return fr.fin ? null : fr.x == null ? null : i === fr.x ? 'active' : i < fr.x ? 'dim' : null; }), ptrs: fr.x == null || fr.fin ? {} : { x: fr.x } });
        var p = {};
        if (fr.lo != null) { p.lo = fr.lo; p.hi = { at: fr.hi, color: 'var(--v-frontier)' }; if (fr.mid != null) p.mid = { at: fr.mid, color: 'var(--v-compare)' }; }
        tLow.set({ items: fr.tails.map(function (v, i) { return { id: 't' + i, v: v }; }), cls: fr.tails.map(function (_, i) { return fr.fin ? 'done' : i === fr.put ? (fr.grew ? 'done' : 'active') : i === fr.mid ? 'compare' : (fr.lo != null && (i < fr.lo || i >= fr.hi) ? 'dim' : null); }), ptrs: p });
      }
      vars.set({ 'comparisons': fr.cmp, 'best length so far': fr.best });
    }
    function frames() { return mode === 'table' ? buildTable() : buildTails(); }
    var inNums = k.input({ label: 'nums (2-9 values, −99 to 99)', name: 'Nums', value: nums.join(' '), width: 220,
      help: 'Your own numbers. Type 9 values in rising order: the table needs 36 comparisons, tails needs 16, because the table always compares every pair while tails does one binary search per value.', on: function (v) {
      var a = k.ints(v, { min: -99, max: 99, minLen: 2, maxLen: 9 }); inNums.bad(!a);
      if (a) { nums = a; mk(); player.set(frames()); }
    } });
    body.appendChild(k.tools(k.seg([['table', 'O(n²) table'], ['tails', 'Tails + binary search']], mode, function (v) { mode = v; mk(); player.set(frames()); }, { name: 'Method',
      help: 'The <b>table</b> compares each value with every value before it: 21 comparisons for these 7 numbers. <b>Tails</b> keeps the smallest possible end for each length and binary-searches it, so the same input takes 11. Both find length 5.' }), inNums));
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'value being placed'], ['compare', 'value it is compared with'], ['bad', 'not smaller: cannot extend'], ['path', 'one longest subsequence']]));
    var player = k.player({ frames: frames(), draw: draw, interval: 1000 });
  });

  /* ================= 6. Word break ================= */
  DSA.viz('p18-break', function (body, k) {
    var str = 'catsanddog', dict = ['cat', 'cats', 'and', 'sand', 'dog'];
    var holder = k.h('div'), vars = k.vars(), boxes = [], marks = [], gArc, geo = {};
    function build() {
      var n = str.length, dp = [true], from = [-1], f = [], i, j, maxLen = 0, kept = [], checks = 0;
      dict.forEach(function (w) { maxLen = Math.max(maxLen, w.length); });
      for (i = 1; i <= n; i++) { dp.push(null); from.push(-1); }
      function snap(o) { o.dp = dp.slice(); o.kept = kept.slice(); o.checks = checks; f.push(o); }
      snap({ note: 'dp[i] answers: can the first i letters be cut into dictionary words? The circles sit at the cut positions 0 to ' + n + '. dp[0] is true: the empty start needs no words.' });
      for (i = 1; i <= n; i++) {
        var tried = 0;
        for (j = Math.max(0, i - maxLen); j < i; j++) {
          if (!dp[j]) continue;
          var w = str.slice(j, i), ok = dict.indexOf(w) >= 0; checks++; tried++;
          if (ok) {
            dp[i] = true; from[i] = j; kept.push([j, i]);
            snap({ i: i, j: j, arc: [j, i, 'done', w], note: 'Position ' + i + ': cut ' + j + ' is reachable, and the letters after it, "<b>' + w + '</b>", are a dictionary word. So dp[' + i + '] = true. One proof is enough: stop looking.' });
            break;
          }
          snap({ i: i, j: j, arc: [j, i, 'bad', w], note: 'Position ' + i + ': cut ' + j + ' is reachable, but "' + w + '" is not in the dictionary. Try the next reachable cut.' });
        }
        if (!dp[i]) {
          dp[i] = false;
          snap({ i: i, note: 'Position ' + i + ': ' + (tried ? 'no reachable cut is followed by a dictionary word' : 'no reachable cut lies within ' + maxLen + ' letters (the longest word) behind it') + '. dp[' + i + '] = false.' });
        }
      }
      if (dp[n]) {
        var path = [], words = [];
        for (i = n; i > 0; i = from[i]) { path.unshift([from[i], i]); words.unshift(str.slice(from[i], i)); }
        snap({ fin: true, path: path, note: 'dp[' + n + '] is true, so the whole string can be cut. Following the saved cut positions back from the end gives: <b>' + words.join(' | ') + '</b>. ' + checks + ' dictionary lookups in total.' });
      } else snap({ fin: true, path: [], note: 'dp[' + n + '] is <b>false</b>: no chain of dictionary words covers the whole string. ' + checks + ' dictionary lookups were enough to prove it.' });
      return f;
    }
    function mk() {
      var n = str.length, cw = Math.min(34, 416 / n), x0 = (440 - cw * n) / 2, i;
      geo = { cw: cw, x0: x0 };
      var svg = k.s('svg', { viewBox: '0 0 440 176', role: 'img', 'aria-label': 'string with cut positions' });
      gArc = k.s('g'); boxes = []; marks = [];
      svg.appendChild(gArc);
      for (i = 0; i < n; i++) {
        var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: x0 + i * cw + 1.5, y: 92, width: cw - 3, height: 30, rx: 6 }), k.s('text', { x: x0 + (i + 0.5) * cw, y: 107, text: str[i] }));
        svg.appendChild(g); boxes.push(g);
      }
      for (i = 0; i <= n; i++) {
        var t = k.s('text', { x: x0 + i * cw, y: 141, style: { fontSize: '12px' } });
        var m = k.s('g', { class: 'g-node' }, k.s('circle', { cx: x0 + i * cw, cy: 141, r: Math.min(10, cw / 2 - 1.5) }), t);
        svg.appendChild(m); marks.push({ g: m, t: t });
        svg.appendChild(k.s('text', { class: 'g-wt', x: x0 + i * cw, y: 164, text: i }));
      }
      holder.textContent = ''; holder.appendChild(svg);
    }
    function arc(j, i, stt, label, thin) {
      var a = geo.x0 + j * geo.cw, b = geo.x0 + i * geo.cw, hgt = Math.min(64, 14 + (b - a) * 0.3);
      var p = k.s('path', { class: 'g-edge s-' + stt, d: 'M' + a + ',88 Q' + (a + b) / 2 + ',' + (88 - 2 * hgt) + ' ' + b + ',88' });
      if (thin) { p.style.strokeWidth = '1.6'; p.style.opacity = '.55'; }
      gArc.appendChild(p);
      if (label) gArc.appendChild(k.s('text', { class: 'g-wt', x: k.clamp((a + b) / 2, label.length * 3.7 + 2, 438 - label.length * 3.7), y: 88 - hgt - 9, style: { fontSize: '12px' }, text: label }));
    }
    function draw(fr) {
      var n = str.length, i, inPath = {};
      gArc.textContent = '';
      if (fr.fin) fr.path.forEach(function (p) { for (var q = p[0]; q < p[1]; q++) inPath[q] = true; arc(p[0], p[1], 'path', str.slice(p[0], p[1])); });
      else {
        fr.kept.forEach(function (p) { if (!fr.arc || fr.arc[0] !== p[0] || fr.arc[1] !== p[1]) arc(p[0], p[1], 'frontier', null, true); });
        if (fr.arc) arc(fr.arc[0], fr.arc[1], fr.arc[2], fr.arc[3]);
      }
      for (i = 0; i < n; i++) boxes[i].setAttribute('class', 'g-node' + (fr.fin ? (inPath[i] ? ' s-path' : ' s-dim') : fr.arc && i >= fr.arc[0] && i < fr.arc[1] ? (fr.arc[2] === 'done' ? ' s-done' : ' s-compare') : ''));
      for (i = 0; i <= n; i++) {
        var v = fr.dp[i];
        marks[i].t.textContent = v == null ? '' : v ? '✓' : '✗';
        marks[i].g.setAttribute('class', 'g-node' + (i === fr.i && !fr.fin ? ' s-active' : i === fr.j && !fr.fin ? ' s-compare' : v === true ? ' s-done' : v === false ? ' s-dim' : ''));
      }
      vars.set({ 'dictionary lookups': fr.checks, 'reachable cuts': fr.dp.filter(function (v) { return v === true; }).length, 'dp[n]': fr.fin ? String(fr.dp[n]) : 'not known yet' });
    }
    var inStr = k.input({ label: 'string (1-12 letters)', name: 'String', value: str, width: 150,
      help: 'The text to cut into words. Each new position looks back only at cuts already marked reachable, so the work grows with the length, not with the number of ways to cut it.', on: function (v) {
      v = v.trim().toLowerCase(); var ok = /^[a-z]{1,12}$/.test(v); inStr.bad(!ok);
      if (ok) { str = v; mk(); player.set(build()); }
    } });
    var inDict = k.input({ label: 'dictionary (1-6 words)', name: 'Dictionary', value: dict.join(' '), width: 220,
      help: 'The allowed words. Remove one the answer needs, such as <code>dog</code>, and the last circle turns to ✗. The longest word also sets how far back each position looks.', on: function (v) {
      var ws = v.toLowerCase().split(/[\s,]+/).filter(Boolean);
      var ok = ws.length >= 1 && ws.length <= 6 && ws.every(function (w) { return /^[a-z]{1,12}$/.test(w); }); inDict.bad(!ok);
      if (ok) { dict = ws; player.set(build()); }
    } });
    function preset(s2, d2) { str = s2; dict = d2; inStr.input.value = s2; inDict.input.value = d2.join(' '); inStr.bad(false); inDict.bad(false); mk(); player.set(build()); }
    var exRow = k.tools(
      k.button('catsandog (fails)', function () { preset('catsandog', ['cats', 'dog', 'sand', 'and', 'cat']); }),
      k.button('aaaaab', function () { preset('aaaaab', ['a', 'aa', 'aaa']); }));
    k.explain('Example strings', '<b>catsandog</b>: both "cats" and "cat sand" reach position 7, but "og" is not a word, so the end stays ✗. <b>aaaaab</b>: plain recursion would try every way to cut the a\'s; here 8 lookups prove that the final b fits nothing.', exRow);
    body.appendChild(k.tools(inStr, inDict));
    body.appendChild(exRow);
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'position being decided'], ['compare', 'earlier cut being tried'], ['done', 'reachable cut'], ['bad', 'not a word'], ['path', 'the final cutting']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });
})();
