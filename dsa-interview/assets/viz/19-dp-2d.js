/* Widgets for pages/19-dp-2d.html
   p19-grid   grid paths: tap cells to block them; count the routes or find the cheapest one, then trace it back
   p19-lcs    longest common subsequence (or substring) of the reader's two words: fill, then walk back and spell it
   p19-edit   edit distance explorer: tap any cell to see its three neighbours; the walk back prints the edit script
   p19-knap   0/1 knapsack: skip versus take for every cell, then the chosen items land in the bag
   p19-roll   one rolling array: capacity downward (each item once) versus upward (the item is reused)        */

(function () {
  if (document.getElementById('p19-style')) return;
  var st = document.createElement('style');
  st.id = 'p19-style';
  st.textContent =
    '.g-node.p19-todo rect{fill:transparent;stroke-dasharray:4 4}' +
    '.g-node.p19-wall rect{fill:var(--text);stroke:var(--text)}' +
    '.p19-cap{font:600 .84rem var(--mono);color:var(--text);margin:0 0 8px;overflow-wrap:anywhere}' +
    '.p19-cap span{color:var(--text-soft);font-weight:500}' +
    '.p19-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}' +
    '.p19-opt{border:1.5px solid var(--border);border-radius:12px;padding:9px 12px;background:var(--bg-card);font-size:.86rem;line-height:1.4;min-width:0;transition:opacity .25s,border-color .25s,box-shadow .25s}' +
    '.p19-opt .hd{font:750 .7rem var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft);display:flex;align-items:center;gap:6px}' +
    '.p19-opt .hd i{flex:none;width:11px;height:11px;border-radius:3px;background:var(--c)}' +
    '.p19-opt .n{font:700 1.2rem var(--mono);display:block;color:var(--text)}' +
    '.p19-opt .ex{color:var(--text-soft);overflow-wrap:anywhere}' +
    '.p19-opt.win{border-color:var(--v-done);box-shadow:0 0 0 3px color-mix(in srgb,var(--v-done) 22%,transparent)}' +
    '.p19-opt.lose{opacity:.5}' +
    '.p19-opts.off{visibility:hidden}' +
    '.p19-items{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px;justify-content:center}' +
    '.p19-item{display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--border-strong);border-radius:10px;padding:3px 10px 3px 3px;font:600 .78rem var(--mono);background:var(--bg-card);color:var(--text);transition:opacity .25s,border-color .25s}' +
    '.p19-item b{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;background:var(--v-idle);color:var(--v-idle-ink);transition:background .25s,color .25s}' +
    '.p19-item.cur{border-color:var(--v-active)}.p19-item.cur b{background:var(--v-active);color:var(--v-active-ink)}' +
    '.p19-item.took{border-color:var(--v-path)}.p19-item.took b{background:var(--v-path);color:var(--v-path-ink)}' +
    '.p19-item.left{opacity:.4}' +
    '.p19-bag{display:flex;height:38px;border:2px solid var(--border-strong);border-radius:10px;overflow:hidden;background:var(--bg-inset)}' +
    '.p19-bag>div{display:grid;place-items:center;font:700 .8rem var(--mono);min-width:0;white-space:nowrap;overflow:hidden;border-right:2px solid var(--bg-card);background:var(--v-path);color:var(--v-path-ink)}' +
    '.p19-bag>div.free{background:transparent;color:var(--text-soft);font-weight:500;border-right:none}' +
    '.p19-script{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;min-height:30px;align-items:center}' +
    '.p19-script span{font:600 .8rem var(--mono);border-radius:8px;padding:3px 9px;border:1.5px solid var(--l,var(--border-strong));background:var(--bg-card);color:var(--text)}' +
    '.p19-script em{font:500 .84rem var(--sans);color:var(--text-soft);font-style:normal}';
  document.head.appendChild(st);
})();

(function () {
  /* "1:1 3:4" -> [{ w, v, id }]; null when the text is not a valid list of weight:value pairs */
  function parseItems(str, o) {
    var parts = String(str).split(/[\s,]+/).filter(Boolean), out = [];
    if (parts.length < 1 || parts.length > o.maxLen) return null;
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d{1,3}):(\d{1,3})$/.exec(parts[i]);
      if (!m) return null;
      var w = +m[1], v = +m[2];
      if (w < o.minW || w > o.maxW || v < 1 || v > o.maxV) return null;
      out.push({ w: w, v: v, id: String.fromCharCode(65 + i) });
    }
    return out;
  }
  function itemText(items) { return items.map(function (it) { return it.w + ':' + it.v; }).join(' '); }
  function has(list, r, c) { return !!list && list.some(function (p) { return p[0] === r && p[1] === c; }); }
  function inf(v) { return v === Infinity ? '∞' : String(v); }
  function q(s) { return s ? '"' + s + '"' : 'the empty string'; }
  /* a short arrow drawn as a line plus a head; colours go through style so CSS variables resolve */
  function arrow(k, x1, y1, x2, y2, color, dim) {
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d, hx = x2 - ux * 8, hy = y2 - uy * 8;
    return k.s('g', { style: { opacity: dim ? 0.25 : 1 } },
      k.s('path', { d: 'M' + x1 + ',' + y1 + ' L' + hx + ',' + hy, style: { stroke: color, strokeWidth: '2.6px', fill: 'none', strokeLinecap: 'round' } }),
      k.s('path', { d: 'M' + x2 + ',' + y2 + ' L' + (hx - uy * 5) + ',' + (hy + ux * 5) + ' L' + (hx + uy * 5) + ',' + (hy - ux * 5) + ' z', style: { fill: color } }));
  }

  /* ---------- 1. Grid paths: every cell is built from the cell above and the cell on the left ---------- */
  DSA.viz('p19-grid', function (body, k) {
    var R = 5, C = 6, CW = 66, CH = 52, X0 = 22, Y0 = 8;
    var mode = 'ways', walls = { '1,2': 1, '3,3': 1 }, rnd = k.rng(19), cost = [], frames = [], player = null;
    for (var rr = 0; rr < R; rr++) cost.push(k.randInts(C, 1, 9, rnd));
    function binom(n, r) { var x = 1; for (var i = 1; i <= r; i++) x = x * (n - r + i) / i; return Math.round(x); }

    var svg = k.s('svg', { viewBox: '0 0 440 ' + (Y0 * 2 + R * CH), role: 'img', 'aria-label': 'a grid of cells; tap a cell to block or unblock it' });
    var gCells = k.s('g'), gArrows = k.s('g', { style: { pointerEvents: 'none' } });
    svg.appendChild(gCells); svg.appendChild(gArrows);
    var cells = [];
    function cx(c) { return X0 + c * CW + CW / 2; }
    function cy(r) { return Y0 + r * CH + CH / 2; }
    for (var r0 = 0; r0 < R; r0++) {
      cells.push([]);
      for (var c0 = 0; c0 < C; c0++) (function (r, c) {
        var big = k.s('text', { x: cx(c), y: cy(r) });
        var small = k.s('text', { x: X0 + c * CW + 14, y: Y0 + r * CH + 14, style: { fontSize: '12px', fontWeight: 600, opacity: 0.75 } });
        var g = k.s('g', { class: 'g-node click' }, k.s('rect', { x: X0 + c * CW + 2, y: Y0 + r * CH + 2, width: CW - 4, height: CH - 4, rx: 9 }), big, small);
        g.addEventListener('click', function () {
          if (walls[r + ',' + c]) delete walls[r + ',' + c]; else walls[r + ',' + c] = 1;
          refresh(true);
        });
        gCells.appendChild(g);
        cells[r].push({ g: g, big: big, small: small });
      })(r0, c0);
    }
    var vars = k.vars();

    function build() {
      var W = mode === 'ways', f = [], dp = [], blocked = Object.keys(walls).length;
      function wall(r, c) { return !!walls[r + ',' + c]; }
      f.push({ upto: -1, note: W
        ? 'A robot starts in the top-left cell and may only step <b>right</b> or <b>down</b>. Each cell will hold the number of different routes that reach it. Dark cells are blocked.'
        : 'Each cell has an entry cost (the small number). Each cell will hold the <b>cheapest total</b> for reaching it with steps right or down only.' });
      for (var r = 0; r < R; r++) {
        dp.push([]);
        for (var c = 0; c < C; c++) {
          var up = r > 0 ? dp[r - 1][c] : null, left = c > 0 ? dp[r][c - 1] : null, v, note, pick = null, reads = [];
          if (wall(r, c)) {
            v = W ? 0 : Infinity;
            note = 'This cell is blocked. ' + (W ? 'No route may end here, so it holds <b>0</b>. Cells after it will add that 0 and lose nothing else.' : 'It can never be reached, so it holds <b>∞</b>. A later cell that compares against ∞ picks its other neighbour.');
          } else if (r === 0 && c === 0) {
            v = W ? 1 : cost[0][0];
            note = W ? 'The start cell has exactly <b>1</b> route: you are already standing on it. This is the base case.' : 'You start here and pay this cell\'s cost, <b>' + v + '</b>. This is the base case.';
          } else if (W) {
            v = (up || 0) + (left || 0);
            if (r === 0) { reads = [[r, c - 1]]; note = 'Top row: nothing is above, so the only way in is from the left. Copy its <b>' + left + '</b>.'; }
            else if (c === 0) { reads = [[r - 1, c]]; note = 'Left column: nothing is on the left, so the only way in is from above. Copy its <b>' + up + '</b>.'; }
            else { reads = [[r - 1, c], [r, c - 1]]; note = 'The last step into this cell comes from above or from the left, never both. So add the two counts: ' + up + ' + ' + left + ' = <b>' + v + '</b>.'; }
          } else {
            var u = up == null ? Infinity : up, l = left == null ? Infinity : left, best = Math.min(u, l);
            v = best + cost[r][c];
            if (r > 0) reads.push([r - 1, c]);
            if (c > 0) reads.push([r, c - 1]);
            pick = best === Infinity ? null : (u <= l ? 'up' : 'left');
            if (best === Infinity) note = 'Every way into this cell is blocked or unreachable, so this cell is unreachable too: <b>∞</b>.';
            else if (r === 0 || c === 0) note = 'Only one way in here (' + (r === 0 ? 'from the left' : 'from above') + '). Its total is ' + best + '. Pay this cell\'s ' + cost[r][c] + ': ' + best + ' + ' + cost[r][c] + ' = <b>' + v + '</b>.';
            else note = 'Reaching the cell above costs ' + inf(u) + '. Reaching the cell on the left costs ' + inf(l) + '. Come from the cheaper one (' + (pick === 'up' ? 'above' : 'the left') + ') and pay this cell\'s ' + cost[r][c] + ': ' + best + ' + ' + cost[r][c] + ' = <b>' + v + '</b>.';
          }
          dp[r].push(v);
          f.push({ upto: r * C + c, at: [r, c], reads: reads, pick: pick, note: note });
        }
      }
      var end = dp[R - 1][C - 1], last = R * C - 1;
      if (W) {
        f.push({ upto: last, at: [R - 1, C - 1], fin: true, note: 'The bottom-right cell is the answer: <b>' + end + '</b> route' + (end === 1 ? '' : 's') + '. ' +
          (blocked ? 'The counting formula for an empty grid no longer applies, but the table did not need any new rule for the blocked cells.' : 'With no blocked cell this equals the formula C(' + (R + C - 2) + ', ' + (R - 1) + ') = ' + binom(R + C - 2, R - 1) + '. Tap a cell to block it and watch the formula stop working.') });
      } else if (end === Infinity) {
        f.push({ upto: last, at: [R - 1, C - 1], fin: true, note: 'The bottom-right cell holds ∞: the blocked cells cut off every route. Unblock a cell to open one.' });
      } else {
        var path = [], r2 = R - 1, c2 = C - 1;
        f.push({ upto: last, at: [r2, c2], path: [[r2, c2]], note: 'The corner says the cheapest route costs <b>' + end + '</b>. The table holds totals, not the route. To recover the route, walk back from the corner and ask each cell which neighbour it was built from.' });
        while (r2 > 0 || c2 > 0) {
          path.push([r2, c2]);
          var uu = r2 > 0 ? dp[r2 - 1][c2] : Infinity, ll = c2 > 0 ? dp[r2][c2 - 1] : Infinity, goUp = uu <= ll;
          var rest = dp[r2][c2] - cost[r2][c2];
          f.push({ upto: last, at: [r2, c2], path: path.slice(), reads: [goUp ? [r2 - 1, c2] : [r2, c2 - 1]], pick: goUp ? 'up' : 'left', only: true,
            note: 'This cell holds ' + dp[r2][c2] + '. Take away its own cost ' + cost[r2][c2] + ' and ' + rest + ' is left. That is the total of the cell ' + (goUp ? 'above' : 'on the left') + ', so the route arrived from there.' });
          if (goUp) r2--; else c2--;
        }
        path.push([0, 0]);
        f.push({ upto: last, path: path.slice(), fin: true, note: 'Back at the start. Read the purple cells from the top-left: that is the cheapest route, with total cost <b>' + end + '</b>. The walk back took one step per cell on the route.' });
      }
      f.forEach(function (fr) { fr.dp = dp; fr.end = end; fr.blocked = blocked; });
      return f;
    }

    function draw(fr) {
      var W = mode === 'ways';
      gArrows.textContent = '';
      for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
        var cell = cells[r][c], isWall = !!walls[r + ',' + c], shown = r * C + c <= fr.upto, st = '';
        var isAt = fr.at && fr.at[0] === r && fr.at[1] === c;
        if (isWall) st = ' p19-wall';
        else if (has(fr.path, r, c) && !(isAt && !fr.fin)) st = ' s-path';
        else if (isAt) st = fr.fin ? ' s-done' : ' s-active';
        else if (has(fr.reads, r, c)) st = ' s-compare';
        else if (!shown) st = ' p19-todo';
        cell.g.setAttribute('class', 'g-node click' + st);
        cell.big.textContent = isWall || !shown ? '' : inf(fr.dp[r][c]);
        cell.big.setAttribute('y', cy(r) + (W ? 0 : 6));
        cell.small.textContent = W || isWall ? '' : cost[r][c];
      }
      if (fr.at && fr.reads) fr.reads.forEach(function (p) {
        var fromUp = p[0] < fr.at[0], dim = fr.pick && !fr.only && ((fr.pick === 'up') !== fromUp);
        var x = cx(fr.at[1]), y = cy(fr.at[0]) + (W ? 0 : 6);
        if (fromUp) gArrows.appendChild(arrow(k, x, y - CH + 14, x, y - 13, 'var(--v-compare)', dim));
        else gArrows.appendChild(arrow(k, x - CW + 20, y, x - 19, y, 'var(--v-compare)', dim));
      });
      var done = fr.upto >= R * C - 1;
      if (W) vars.set({ 'routes to the corner': done ? fr.end : '…', 'blocked cells': fr.blocked, 'empty-grid formula': fr.blocked ? 'does not apply' : 'C(' + (R + C - 2) + ', ' + (R - 1) + ') = ' + binom(R + C - 2, R - 1) });
      else vars.set({ 'cheapest total': done ? inf(fr.end) : '…', 'blocked cells': fr.blocked });
    }
    function refresh(toEnd) { frames = build(); player.set(frames); if (toEnd) player.go(frames.length - 1); }

    body.appendChild(k.tools(
      k.seg([['ways', 'Count the routes'], ['cost', 'Find the cheapest route']], mode, function (v) { mode = v; refresh(false); }, { name: 'Question',
        help: '<b>Count the routes</b>: each cell adds the cell above and the cell on the left, because the last step came from one of the two. <b>Find the cheapest route</b>: each cell keeps the cheaper of those two and adds its own cost (the small number). A walk back from the corner then shows the route.' }),
      k.button('Clear blocked cells', function () { walls = {}; refresh(true); }, null, 'Opens every blocked cell. When counting routes, the corner then shows 126, the same number the formula C(9, 4) gives for an empty 5 × 6 grid.')));
    k.explain('Click a cell', 'Blocks the cell, or opens it again, and jumps to the filled table. A blocked cell holds 0 routes (or ∞ cost), and the same rule fills every other cell. With the two starting blocks the corner reads 33 routes.');
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell being filled'], ['compare', 'cells it reads'], ['path', 'route found by walking back'], ['done', 'answer']]));
    frames = build();
    player = k.player({ frames: frames, draw: draw, interval: 800 });
  });

  /* ---------- 2. LCS: fill the table, then walk back from the corner and spell the answer ---------- */
  DSA.viz('p19-lcs', function (body, k) {
    var a = 'ABCBDAB', b = 'BDCAB', mode = 'seq', grid = null, holder = k.h('div'), player = null;
    var strip = k.s('svg', { viewBox: '0 0 440 104', role: 'img', 'aria-label': 'the two words, with matched letters joined' });
    var vars = k.vars();

    function build() {
      var n = a.length, m = b.length, dp = [], f = [], i, j, seq = mode === 'seq';
      for (i = 0; i <= n; i++) { dp.push([]); for (j = 0; j <= m; j++) dp[i].push(0); }
      f.push({ upto: 0, note: 'Row ∅ and column ∅ stand for "no letters taken from that word yet". An empty word shares nothing with anything, so those cells are 0. They are the base cases.' });
      var best = 0, bi = 0, bj = 0;
      for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
        var same = a[i - 1] === b[j - 1], note, reads;
        if (seq) {
          dp[i][j] = same ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
          reads = same ? [[i - 1, j - 1]] : [[i - 1, j], [i, j - 1]];
          note = same
            ? 'Both prefixes end in <b>' + a[i - 1] + '</b>. Pair those two letters, then add the best answer for what is left of both words (the diagonal cell): ' + dp[i - 1][j - 1] + ' + 1 = <b>' + dp[i][j] + '</b>.'
            : a[i - 1] + ' and ' + b[j - 1] + ' differ, so they cannot both be the last matched letter. Drop one of them and keep the better result: above is ' + dp[i - 1][j] + ', left is ' + dp[i][j - 1] + ', so write <b>' + dp[i][j] + '</b>.';
        } else {
          dp[i][j] = same ? dp[i - 1][j - 1] + 1 : 0;
          reads = same ? [[i - 1, j - 1]] : [];
          note = same
            ? 'Both prefixes end in <b>' + a[i - 1] + '</b>. The run of matching letters that ends here is one longer than the run that ends at the diagonal cell: ' + dp[i - 1][j - 1] + ' + 1 = <b>' + dp[i][j] + '</b>.'
            : a[i - 1] + ' and ' + b[j - 1] + ' differ. A substring may not skip letters, so the run is broken here. Write <b>0</b>.';
          if (dp[i][j] > best) { best = dp[i][j]; bi = i; bj = j; }
        }
        f.push({ upto: (i - 1) * m + j, at: [i, j], reads: reads, la: i - 1, lb: j - 1, pi: i, pj: j, note: note });
      }
      var all = n * m, path = [], pairs = [], out = '';
      if (seq) {
        i = n; j = m;
        f.push({ upto: all, at: [i, j], path: [], pairs: [], out: '', tr: true, note: 'The table is full. The bottom-right cell says the answer has <b>' + dp[n][m] + '</b> letter' + (dp[n][m] === 1 ? '' : 's') + '. The table stores lengths, not letters. To get the letters, walk back from that corner and ask each cell how it got its value.' });
        while (i > 0 && j > 0) {
          path.push([i, j]);
          var nt;
          if (a[i - 1] === b[j - 1]) {
            pairs.push([i - 1, j - 1]); out = a[i - 1] + out;
            nt = 'The letters match (<b>' + a[i - 1] + '</b>), so this cell was built as diagonal + 1. That letter is part of the answer. Collect it and step diagonally.';
            f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, note: nt }); i--; j--;
          } else if (dp[i - 1][j] >= dp[i][j - 1]) {
            nt = a[i - 1] + ' and ' + b[j - 1] + ' differ, so this cell copied its larger neighbour. Above is ' + dp[i - 1][j] + ', left is ' + dp[i][j - 1] + (dp[i - 1][j] === dp[i][j - 1] ? ' (a tie, so either direction gives an answer of the same length)' : '') + '. Step up: the first word\'s ' + a[i - 1] + ' is not used.';
            f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, note: nt }); i--;
          } else {
            nt = a[i - 1] + ' and ' + b[j - 1] + ' differ, so this cell copied its larger neighbour. Above is ' + dp[i - 1][j] + ', left is ' + dp[i][j - 1] + '. Step left: the second word\'s ' + b[j - 1] + ' is not used.';
            f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, note: nt }); j--;
          }
        }
        path.push([i, j]);
        f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, fin: true, note: out
          ? 'The walk reached row ∅ or column ∅, so one word is used up. The letters were collected last to first. In reading order the longest common subsequence is <b>' + out + '</b>.'
          : 'The walk reached the edge without one match. The two words share no letter, so the answer is the empty string.' });
      } else {
        if (!best) {
          f.push({ upto: all, path: [], pairs: [], out: '', tr: true, note: 'For a substring the answer is the <b>largest cell anywhere</b>, not the corner. Here every cell is 0.' });
          f.push({ upto: all, path: [], pairs: [], out: '', tr: true, fin: true, note: 'No letter of one word appears in the other, so the longest common substring is empty.' });
        } else {
          i = bi; j = bj;
          f.push({ upto: all, at: [i, j], path: [], pairs: [], out: '', tr: true, note: 'For a substring the answer is the <b>largest cell anywhere</b>, not the corner, because a run can end in the middle of the words. The largest is <b>' + best + '</b>. Walk back from it along the diagonal.' });
          while (dp[i][j] > 0) {
            path.push([i, j]); pairs.push([i - 1, j - 1]); out = a[i - 1] + out;
            f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, note: 'This cell is ' + dp[i][j] + ', so <b>' + a[i - 1] + '</b> is letter ' + dp[i][j] + ' of the run. Collect it and step diagonally.' });
            i--; j--;
          }
          f.push({ upto: all, at: [i, j], path: path.slice(), pairs: pairs.slice(), out: out, tr: true, fin: true, note: 'Reached a 0: the run started just after this cell. The longest common substring is <b>' + out + '</b>, ' + best + ' letter' + (best === 1 ? '' : 's') + ' with no gaps.' });
        }
      }
      f.forEach(function (fr) { fr.dp = dp; });
      return f;
    }
    function mk() {
      grid = k.grid({ rows: a.length + 1, cols: b.length + 1, rowHead: ['∅'].concat(a.split('')), colHead: ['∅'].concat(b.split('')) });
      holder.textContent = ''; holder.appendChild(grid.el);
    }
    function drawStrip(fr) {
      strip.textContent = '';
      var tw = 38;
      function x(word, i) { return 232 - word.length * tw / 2 + i * tw; }
      (fr.pairs || []).forEach(function (p) {
        strip.appendChild(k.s('path', { class: 'g-edge s-path', d: 'M' + (x(a, p[0]) + tw / 2 - 2) + ',44 L' + (x(b, p[1]) + tw / 2 - 2) + ',62' }));
      });
      [[a, 12, 0, 'word 1'], [b, 62, 1, 'word 2']].forEach(function (row) {
        strip.appendChild(k.s('text', { x: 4, y: row[1] + 16, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px' }, text: row[3] }));
        row[0].split('').forEach(function (ch, i) {
          var st = '';
          if ((fr.pairs || []).some(function (p) { return p[row[2]] === i; })) st = ' s-path';
          else if (!fr.tr && (row[2] === 0 ? fr.la : fr.lb) === i) st = ' s-compare';
          else if (fr.tr && !fr.fin && fr.at && (row[2] === 0 ? fr.at[0] - 1 : fr.at[1] - 1) === i) st = ' s-active';
          strip.appendChild(k.s('g', { class: 'g-node' + st },
            k.s('rect', { x: x(row[0], i), y: row[1], width: tw - 4, height: 30, rx: 8 }),
            k.s('text', { x: x(row[0], i) + tw / 2 - 2, y: row[1] + 15, text: ch })));
        });
      });
    }
    function draw(fr) {
      var m = b.length;
      grid.set({
        v: function (r, c) { return r === 0 || c === 0 ? 0 : ((r - 1) * m + c <= fr.upto ? fr.dp[r][c] : null); },
        cls: function (r, c) {
          var isAt = fr.at && fr.at[0] === r && fr.at[1] === c;
          if (isAt) return fr.fin ? 'path' : 'active';
          if (has(fr.path, r, c)) return 'path';
          if (has(fr.reads, r, c)) return 'compare';
          return null;
        }
      });
      drawStrip(fr);
      if (fr.tr) vars.set({ 'letters collected': fr.out || '(none yet)', 'length': (fr.out || '').length });
      else if (fr.pi) vars.set({ 'this cell compares': q(a.slice(0, fr.pi)) + ' with ' + q(b.slice(0, fr.pj)) });
      else vars.set({ 'this cell compares': 'a prefix of word 1 with a prefix of word 2' });
    }
    function word(label, name, help, get, set) {
      var f = k.input({ label: label, name: name, help: help, value: get(), width: 120, on: function (v) {
        v = v.toUpperCase().replace(/[^A-Z]/g, ''); var ok = v.length >= 1 && v.length <= 7; f.bad(!ok);
        if (ok) { f.input.value = v; set(v); mk(); player.set(build()); }
      } });
      return f;
    }
    body.appendChild(k.tools(
      word('word 1 (1 to 7 letters)', 'Word 1', 'The first word: one row per letter. Every cell is filled once, so the work is rows × columns, whatever the letters are.', function () { return a; }, function (v) { a = v; }),
      word('word 2 (1 to 7 letters)', 'Word 2', 'The second word: one column per letter. Type a word with no letter in common with word 1 and every cell stays 0, so the answer is empty.', function () { return b; }, function (v) { b = v; }),
      k.seg([['seq', 'Subsequence (gaps allowed)'], ['sub', 'Substring (no gaps)']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Answer type',
        help: '<b>Subsequence</b> may skip letters: on a mismatch a cell copies the larger of above and left, and the answer is the corner (BCAB here). <b>Substring</b> must be one unbroken run: a mismatch writes 0, and the answer is the largest cell anywhere (AB here).' })));
    mk();
    body.appendChild(k.stage(strip, holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell being filled, or the walk\'s position'], ['compare', 'cells and letters it reads'], ['path', 'the walk back and the letters in the answer']]));
    player = k.player({ frames: build(), draw: draw, interval: 750 });
  });

  /* ---------- 3. Edit distance: three neighbours = three edits; the walk back prints the script ---------- */
  DSA.viz('p19-edit', function (body, k) {
    var a = 'horse', b = 'ros', dp = [], grid = null, holder = k.h('div'), inspect = null, cur = null, total = 0, player = null;
    var insp = k.s('svg', { viewBox: '0 0 300 196', role: 'img', 'aria-label': 'one cell and the three neighbours it is built from' });
    var align = k.s('svg', { viewBox: '0 0 440 92', role: 'img', 'aria-label': 'the two words lined up, one column per step' });
    var cap = k.h('div', { class: 'p19-cap' }), script = k.h('div', { class: 'p19-script' }), vars = k.vars();

    function compute() {
      var n = a.length, m = b.length, i, j;
      dp = [];
      for (i = 0; i <= n; i++) { dp.push([]); for (j = 0; j <= m; j++) dp[i].push(i === 0 ? j : j === 0 ? i : 0); }
      for (i = 1; i <= n; i++) for (j = 1; j <= m; j++)
        dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
    /* which edit produced cell (i, j): the same test the walk back uses */
    function opAt(i, j) {
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) return 'keep';
      if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) return 'replace';
      if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) return 'delete';
      return j > 0 ? 'insert' : null;
    }
    function build() {
      compute();
      var n = a.length, m = b.length, f = [], ops = [], path = [], i = n, j = m;
      f.push({ at: [n, m], ops: [], path: [], note: 'The table is already filled. The bottom-right cell says <b>' + dp[n][m] + '</b> edit' + (dp[n][m] === 1 ? '' : 's') + ' turn ' + q(a) + ' into ' + q(b) + '. Tap any cell to see the three neighbours it was built from, or press Play to walk back and read off the edits.' });
      while (i > 0 || j > 0) {
        var op = opAt(i, j), note;
        path.push([i, j]);
        if (op === 'keep') { ops.unshift({ t: 'keep', x: a[i - 1], y: b[j - 1] }); note = 'Both prefixes end in <b>' + a[i - 1] + '</b>. No edit is needed: this cell equals its diagonal neighbour (' + dp[i - 1][j - 1] + '). Keep the letter and step diagonally.'; }
        else if (op === 'replace') { ops.unshift({ t: 'replace', x: a[i - 1], y: b[j - 1] }); note = a[i - 1] + ' and ' + b[j - 1] + ' differ. This cell is ' + dp[i][j] + ', which is the diagonal ' + dp[i - 1][j - 1] + ' plus 1. So the last edit was <b>replace ' + a[i - 1] + ' with ' + b[j - 1] + '</b>. Step diagonally.'; }
        else if (op === 'delete') { ops.unshift({ t: 'delete', x: a[i - 1], y: '' }); note = 'This cell is ' + dp[i][j] + ', which is the cell above (' + dp[i - 1][j] + ') plus 1. So the last edit was <b>delete ' + a[i - 1] + '</b>. One letter of the first word is gone: step up.'; }
        else { ops.unshift({ t: 'insert', x: '', y: b[j - 1] }); note = 'This cell is ' + dp[i][j] + ', which is the cell on the left (' + dp[i][j - 1] + ') plus 1. So the last edit was <b>insert ' + b[j - 1] + '</b>. One letter of the second word is now produced: step left.'; }
        f.push({ at: [i, j], ops: ops.slice(), path: path.slice(), note: note });
        if (op === 'keep' || op === 'replace') { i--; j--; } else if (op === 'delete') i--; else j--;
      }
      path.push([0, 0]);
      var edits = ops.filter(function (o) { return o.t !== 'keep'; });
      f.push({ at: [0, 0], ops: ops.slice(), path: path.slice(), fin: true, note: 'Reached the top-left cell: both words are used up. Read left to right, the script has <b>' + edits.length + '</b> edit' + (edits.length === 1 ? '' : 's') + ', the same number as the corner cell. Kept letters cost nothing.' });
      total = ops.length;
      return f;
    }
    function mk() {
      grid = k.grid({ rows: a.length + 1, cols: b.length + 1, rowHead: ['∅'].concat(a.split('')), colHead: ['∅'].concat(b.split('')) });
      grid.click = function (r, c) { inspect = [r, c]; paint(); };
      holder.textContent = ''; holder.appendChild(grid.el);
    }
    function box(x, y, val, st, top, bottom) {
      var g = k.s('g');
      g.appendChild(k.s('g', { class: 'g-node' + (st ? ' s-' + st : '') }, k.s('rect', { x: x, y: y, width: 72, height: 44, rx: 9 }), k.s('text', { x: x + 36, y: y + 22, text: val })));
      if (top) g.appendChild(k.s('text', { x: x + 36, y: y - 11, class: 'g-wt', style: { fontSize: '12.5px' }, text: top }));
      if (bottom) g.appendChild(k.s('text', { x: x + 36, y: y + 57, class: 'g-wt', style: { fontSize: '12.5px' }, text: bottom }));
      return g;
    }
    function drawInspector(i, j) {
      insp.textContent = '';
      var op = opAt(i, j), same = i > 0 && j > 0 && a[i - 1] === b[j - 1];
      cap.innerHTML = 'dp[' + i + '][' + j + '] = ' + dp[i][j] + ' <span>edits to turn ' + k.esc(q(a.slice(0, i))) + ' into ' + k.esc(q(b.slice(0, j))) + '</span>';
      function plus(x, y, t) { insp.appendChild(k.s('text', { x: x, y: y, class: 'g-wt', style: { fontSize: '12.5px' }, text: t })); }
      if (i > 0 && j > 0) {
        var dWin = op === 'keep' || op === 'replace';
        insp.appendChild(arrow(k, 104, 68, 186, 118, dWin ? 'var(--v-path)' : 'var(--text-soft)', !dWin));
        plus(152, 84, same ? '+0' : '+1');
        insp.appendChild(box(30, 24, dp[i - 1][j - 1], dWin ? 'path' : null, same ? 'keep ' + a[i - 1] : 'replace ' + a[i - 1] + '→' + b[j - 1]));
      }
      if (i > 0) {
        var uWin = op === 'delete';
        insp.appendChild(arrow(k, 226, 70, 226, 116, uWin ? 'var(--v-path)' : 'var(--text-soft)', !uWin));
        plus(244, 93, '+1');
        insp.appendChild(box(190, 24, dp[i - 1][j], uWin ? 'path' : null, 'delete ' + a[i - 1]));
      }
      if (j > 0) {
        var lWin = op === 'insert';
        insp.appendChild(arrow(k, 104, 142, 186, 142, lWin ? 'var(--v-path)' : 'var(--text-soft)', !lWin));
        plus(145, 130, '+1');
        insp.appendChild(box(30, 120, dp[i][j - 1], lWin ? 'path' : null, null, 'insert ' + b[j - 1]));
      }
      insp.appendChild(box(190, 120, dp[i][j], 'active', null, i === 0 && j === 0 ? 'nothing to do' : 'this cell'));
    }
    var ST = { keep: '', replace: ' s-compare', insert: ' s-done', 'delete': ' s-bad' };
    var SHORT = { keep: 'keep', replace: 'repl', insert: 'ins', 'delete': 'del' };
    function drawAlign(fr) {
      align.textContent = '';
      var L = Math.max(total, 1), cw = Math.min(40, 424 / L), x0 = 220 - L * cw / 2, known = fr.ops.length;
      for (var t = 0; t < L; t++) {
        var op = t >= L - known ? fr.ops[t - (L - known)] : null, x = x0 + t * cw;
        var cls = 'g-node' + (op ? ST[op.t] : ' p19-todo');
        align.appendChild(k.s('g', { class: cls }, k.s('rect', { x: x + 2, y: 4, width: cw - 4, height: 28, rx: 7 }), k.s('text', { x: x + cw / 2, y: 18, text: op ? (op.x || '–') : '' })));
        align.appendChild(k.s('g', { class: cls }, k.s('rect', { x: x + 2, y: 36, width: cw - 4, height: 28, rx: 7 }), k.s('text', { x: x + cw / 2, y: 50, text: op ? (op.y || '–') : '' })));
        if (op) align.appendChild(k.s('text', { x: x + cw / 2, y: 80, class: 'g-wt', style: { fontSize: '12px' }, text: SHORT[op.t] }));
      }
    }
    function drawScript(fr) {
      script.textContent = '';
      if (!fr.ops.length) { script.appendChild(k.h('em', { text: 'The edit script will appear here, last edit first.' })); return; }
      fr.ops.forEach(function (o) {
        var t = o.t === 'keep' ? 'keep ' + o.x : o.t === 'replace' ? 'replace ' + o.x + '→' + o.y : o.t === 'delete' ? 'delete ' + o.x : 'insert ' + o.y;
        script.appendChild(k.h('span', { class: ST[o.t].trim(), text: t }));
      });
    }
    function paint() {
      var fr = cur; if (!fr) return;
      var look = inspect || fr.at;
      grid.set({ v: dp, cls: function (r, c) {
        if (inspect && inspect[0] === r && inspect[1] === c) return 'frontier';
        if (fr.at[0] === r && fr.at[1] === c) return fr.fin ? 'path' : 'active';
        if (has(fr.path, r, c)) return 'path';
        return null;
      } });
      drawInspector(look[0], look[1]);
      drawAlign(fr); drawScript(fr);
      vars.set({ 'distance (corner cell)': dp[a.length][b.length], 'edits found so far': fr.ops.filter(function (o) { return o.t !== 'keep'; }).length });
    }
    function draw(fr) { cur = fr; inspect = null; paint(); }
    function word(label, name, help, get, set) {
      var f = k.input({ label: label, name: name, help: help, value: get(), width: 120, on: function (v) {
        v = v.toLowerCase().replace(/[^a-z]/g, ''); var ok = v.length >= 1 && v.length <= 7; f.bad(!ok);
        if (ok) { f.input.value = v; set(v); var fr = build(); mk(); player.set(fr); }
      } });
      return f;
    }
    body.appendChild(k.tools(
      word('turn this word (1 to 7 letters)', 'Start word', 'The word you start from: one row per letter. Type the same word in both boxes and the distance is 0: the walk back is all keeps, straight along the diagonal.', function () { return a; }, function (v) { a = v; }),
      word('into this word (1 to 7 letters)', 'Target word', 'The word you want to end with: one column per letter. Change one of its letters and the distance changes by at most 1, because one more replace always repairs it.', function () { return b; }, function (v) { b = v; })));
    k.explain('Click a cell', 'Shows that cell and its three neighbours in the small drawing: the diagonal means keep or replace, the cell above means delete, the cell on the left means insert. The coloured arrow marks the neighbour the cell was built from: the cheapest of the three, plus 1 unless the letters match.');
    var first = build(); mk();
    body.appendChild(k.row(k.stage(holder), k.h('div', cap, k.stage(insp))));
    body.appendChild(k.label('the two words lined up (top: the word you start from, bottom: the word you want)'));
    body.appendChild(k.stage(align));
    body.appendChild(script);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell on the walk'], ['frontier', 'cell you tapped'], ['path', 'neighbour it was built from'], ['compare', 'replace'], ['done', 'insert'], ['bad', 'delete']]));
    player = k.player({ frames: first, draw: draw, interval: 1400 });
  });

  /* ---------- 4. 0/1 knapsack: skip versus take for every cell, then trace the chosen items ---------- */
  DSA.viz('p19-knap', function (body, k) {
    var items = parseItems('1:1 3:4 4:5 5:7', { maxLen: 5, minW: 1, maxW: 7, maxV: 20 }), W = 7, grid = null, holder = k.h('div'), player = null;
    var chips = k.h('div', { class: 'p19-items' }), bag = k.h('div', { class: 'p19-bag' }), bagLabel = k.label('the bag');
    function opt(title, color) {
      var n = k.h('span', { class: 'n' }), ex = k.h('div', { class: 'ex' });
      var el = k.h('div', { class: 'p19-opt' }, k.h('div', { class: 'hd' }, k.h('i', { style: { '--c': color } }), k.h('span', { text: title })), n, ex);
      return { el: el, n: n, ex: ex, hd: el.firstChild.lastChild };
    }
    var oSkip = opt('skip', 'var(--v-compare)'), oTake = opt('take', 'var(--v-frontier)');
    var opts = k.h('div', { class: 'p19-opts' }, oSkip.el, oTake.el);
    var vars = k.vars();

    function build() {
      var n = items.length, dp = [], f = [], i, w;
      for (i = 0; i <= n; i++) { dp.push([]); for (w = 0; w <= W; w++) dp[i].push(0); }
      f.push({ upto: 0, note: 'Columns are bag sizes from 0 to ' + W + '. Each row adds one more item you are allowed to use. Row ∅ means "no items allowed", so every cell there is worth 0. That is the base row.' });
      for (i = 1; i <= n; i++) for (w = 0; w <= W; w++) {
        var it = items[i - 1], skip = dp[i - 1][w], fits = it.w <= w, take = fits ? it.v + dp[i - 1][w - it.w] : null, note;
        dp[i][w] = fits ? Math.max(skip, take) : skip;
        if (!fits) note = 'Item ' + it.id + ' weighs ' + it.w + ', more than this column\'s capacity ' + w + '. It cannot go in, so copy the cell above: <b>' + skip + '</b>.';
        else if (take > skip) note = 'Skip ' + it.id + ': keep ' + skip + ' from the cell above. Take ' + it.id + ': its value ' + it.v + ', plus the best that earlier items do with the remaining capacity ' + w + ' − ' + it.w + ' = ' + (w - it.w) + ', which is ' + dp[i - 1][w - it.w] + '. ' + it.v + ' + ' + dp[i - 1][w - it.w] + ' = ' + take + ' beats ' + skip + ', so write <b>' + take + '</b>.';
        else note = 'Skip ' + it.id + ': keep ' + skip + ' from the cell above. Take ' + it.id + ': ' + it.v + ' + ' + dp[i - 1][w - it.w] + ' = ' + take + '. Taking is ' + (take === skip ? 'no better' : 'worse') + ', so keep <b>' + skip + '</b>.';
        f.push({ upto: (i - 1) * (W + 1) + w + 1, at: [i, w], skipFrom: [i - 1, w], takeFrom: fits ? [i - 1, w - it.w] : null, skip: skip, take: take, rest: fits ? dp[i - 1][w - it.w] : null, item: i - 1, note: note });
      }
      var all = n * (W + 1), path = [], taken = [], decided = [];
      w = W;
      f.push({ upto: all, at: [n, W], path: [], taken: [], decided: [], tr: true, note: 'The bottom-right cell is the best value: <b>' + dp[n][W] + '</b>. The table stores values, not choices. To list the items, walk up from the corner one row at a time. If a cell differs from the cell above it, that row\'s item was taken.' });
      for (i = n; i >= 1; i--) {
        var it2 = items[i - 1], note2;
        path.push([i, w]); decided.push(i - 1);
        if (dp[i][w] !== dp[i - 1][w]) {
          taken.push(i - 1);
          note2 = 'Row ' + it2.id + ': this cell is ' + dp[i][w] + ' but the cell above is ' + dp[i - 1][w] + '. The value changed, so item <b>' + it2.id + '</b> was taken. It used ' + it2.w + ' of the capacity: go up one row and left to column ' + (w - it2.w) + '.';
          f.push({ upto: all, at: [i, w], path: path.slice(), taken: taken.slice(), decided: decided.slice(), tr: true, note: note2 });
          w -= it2.w;
        } else {
          note2 = 'Row ' + it2.id + ': this cell and the cell above are both ' + dp[i][w] + '. The best value did not need item ' + it2.id + ', so it was skipped. Go straight up.';
          f.push({ upto: all, at: [i, w], path: path.slice(), taken: taken.slice(), decided: decided.slice(), tr: true, note: note2 });
        }
      }
      path.push([0, w]);
      var tw = 0, tv = 0; taken.forEach(function (x) { tw += items[x].w; tv += items[x].v; });
      f.push({ upto: all, at: [0, w], path: path.slice(), taken: taken.slice(), decided: decided.slice(), tr: true, fin: true, note: taken.length
        ? 'Reached row ∅. The bag holds ' + taken.slice().reverse().map(function (x) { return items[x].id; }).join(', ') + ': weight ' + tw + ' of ' + W + ', value <b>' + tv + '</b>, the same number as the corner cell.'
        : 'Reached row ∅ without taking anything: no item fits in a bag of capacity ' + W + '.' });
      f.forEach(function (fr) { fr.dp = dp; });
      return f;
    }
    function mk() {
      var heads = []; for (var w = 0; w <= W; w++) heads.push(w);
      grid = k.grid({ rows: items.length + 1, cols: W + 1, rowHead: ['∅'].concat(items.map(function (it) { return it.id; })), colHead: heads, corner: 'cap.' });
      holder.textContent = ''; holder.appendChild(grid.el);
      chips.textContent = '';
      items.forEach(function (it) { chips.appendChild(k.h('span', { class: 'p19-item' }, k.h('b', { text: it.id }), 'weight ' + it.w + ' · value ' + it.v)); });
    }
    function draw(fr) {
      grid.set({
        v: function (r, c) { return r === 0 ? 0 : ((r - 1) * (W + 1) + c + 1 <= fr.upto ? fr.dp[r][c] : null); },
        cls: function (r, c) {
          var isAt = fr.at && fr.at[0] === r && fr.at[1] === c;
          if (isAt) return fr.tr ? (fr.fin ? 'path' : 'active') : 'active';
          if (has(fr.path, r, c)) return 'path';
          if (fr.takeFrom && fr.takeFrom[0] === r && fr.takeFrom[1] === c) return 'frontier';
          if (fr.skipFrom && fr.skipFrom[0] === r && fr.skipFrom[1] === c) return 'compare';
          return null;
        }
      });
      [].forEach.call(chips.children, function (el, x) {
        var took = fr.taken && fr.taken.indexOf(x) >= 0, dec = fr.decided && fr.decided.indexOf(x) >= 0;
        el.className = 'p19-item' + (took ? ' took' : dec ? ' left' : (fr.item === x ? ' cur' : ''));
      });
      if (fr.item != null) {
        var it = items[fr.item], takeWins = fr.take != null && fr.take > fr.skip;
        opts.className = 'p19-opts';
        oSkip.hd.textContent = 'skip ' + it.id; oTake.hd.textContent = 'take ' + it.id;
        oSkip.n.textContent = fr.skip; oSkip.ex.textContent = 'the cell above';
        oTake.n.textContent = fr.take == null ? 'no' : fr.take;
        oTake.ex.textContent = fr.take == null ? 'weight ' + it.w + ' does not fit in ' + fr.at[1] : 'value ' + it.v + ' + ' + fr.rest + ' from capacity ' + (fr.at[1] - it.w);
        oSkip.el.className = 'p19-opt ' + (takeWins ? 'lose' : 'win');
        oTake.el.className = 'p19-opt ' + (takeWins ? 'win' : 'lose');
      } else opts.className = 'p19-opts off';
      bag.textContent = '';
      var used = 0;
      (fr.taken || []).slice().reverse().forEach(function (x) {
        used += items[x].w;
        bag.appendChild(k.h('div', { style: { flex: items[x].w + ' 1 0' }, text: items[x].id + ' · ' + items[x].v }));
      });
      if (W - used > 0) bag.appendChild(k.h('div', { class: 'free', style: { flex: (W - used) + ' 1 0' }, text: used ? 'free ' + (W - used) : 'empty' }));
      bagLabel.textContent = 'the bag: capacity ' + W + ', each block is as wide as the item is heavy';
      vars.set({ capacity: W, 'best value': fr.upto >= items.length * (W + 1) ? fr.dp[items.length][W] : '…' });
    }
    var inItems = k.input({ label: 'items as weight:value (1 to 5 items, weight 1-7, value 1-20)', name: 'Items', value: itemText(items), width: 260,
      help: 'Your own items, one row each. Every cell in a row asks one question: skip this item (the cell above), or take it and add its value to the row above at the capacity that is left.', on: function (v) {
      var p = parseItems(v, { maxLen: 5, minW: 1, maxW: 7, maxV: 20 }); inItems.bad(!p);
      if (p) { items = p; mk(); player.set(build()); }
    } });
    body.appendChild(k.tools(inItems, k.slider({ label: 'capacity =', name: 'Capacity', min: 1, max: 7, value: W,
      help: 'The bag size: the last column, where the walk back starts. At 7 the best bag is B and C (value 9). At 6 it is A and D (value 8): one unit less room changes the whole set, which is why a greedy pick fails.', on: function (v) { W = v; mk(); player.set(build()); } })));
    mk();
    body.appendChild(chips);
    body.appendChild(k.stage(holder));
    body.appendChild(opts);
    body.appendChild(bagLabel);
    body.appendChild(bag);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell being decided'], ['compare', 'skip: the cell above'], ['frontier', 'take: the cell it adds the value to'], ['path', 'walk back and items taken']]));
    player = k.player({ frames: build(), draw: draw, interval: 900 });
  });

  /* ---------- 5. One rolling array: the direction of the capacity loop decides whether an item repeats ---------- */
  DSA.viz('p19-roll', function (body, k) {
    var OPT = { maxLen: 3, minW: 2, maxW: 7, maxV: 20 };
    var items = parseItems('2:3 3:4', OPT), W = 7, dir = 'down', player = null;
    var tape = k.tape({ name: 'dp[w] = best value for a bag of capacity w', ptrRows: 1 });
    var inside = k.tape({ name: 'the items inside each of those answers', ptrs: false, index: false });
    var vars = k.vars(), codeHolder = k.h('div'), code = null;
    function mkCode() {
      code = k.code([
        'for (int[] it : items) {',
        '  int wt = it[0], val = it[1];',
        dir === 'down' ? '  for (int w = W; w >= wt; w--)' : '  for (int w = wt; w <= W; w++)',
        '    dp[w] = Math.max(dp[w],',
        '                     dp[w - wt] + val);',
        '}',
        'return dp[W];'
      ].join('\n'));
      codeHolder.textContent = ''; codeHolder.appendChild(code.el);
    }
    function best01() {
      var d = []; for (var w = 0; w <= W; w++) d.push(0);
      items.forEach(function (it) { for (var w2 = W; w2 >= it.w; w2--) d[w2] = Math.max(d[w2], d[w2 - it.w] + it.v); });
      return d[W];
    }
    function build() {
      var dp = [], comp = [], f = [], w;
      for (w = 0; w <= W; w++) { dp.push(0); comp.push(''); }
      function snap(o) { o.dp = dp.slice(); o.comp = comp.slice(); f.push(o); }
      snap({ line: 1, written: [], note: 'One array replaces the whole table. Before any item is looked at, every bag is empty and worth 0. The loop over capacities runs <b>' + (dir === 'down' ? 'downward, from ' + W + ' to the item\'s weight' : 'upward, from the item\'s weight to ' + W) + '</b>.' });
      items.forEach(function (it) {
        var written = [];
        snap({ line: 2, item: it, written: [], note: 'Start the pass for item <b>' + it.id + '</b> (weight ' + it.w + ', value ' + it.v + '). Right now every cell holds the best answer <b>without</b> ' + it.id + '. That is the previous row of the table.' });
        var order = [];
        if (dir === 'down') for (w = W; w >= it.w; w--) order.push(w); else for (w = it.w; w <= W; w++) order.push(w);
        if (!order.length) snap({ line: 3, item: it, written: [], note: 'Item ' + it.id + ' weighs ' + it.w + ', more than the capacity ' + W + '. The inner loop does not run at all.' });
        order.forEach(function (w1) {
          var rd = w1 - it.w, cand = dp[rd] + it.v, old = dp[w1], stale = comp[rd].indexOf(it.id) >= 0, takes = cand > old, note;
          if (takes) { dp[w1] = cand; comp[w1] = comp[rd] + it.id; }
          var head = 'dp[' + w1 + '] = max(keep ' + old + ', dp[' + rd + '] + ' + it.v + ' = ' + cand + ') = <b>' + dp[w1] + '</b>. ';
          if (stale) note = head + 'But dp[' + rd + '] was already rewritten in this pass and its answer contains ' + it.id + '. ' + (takes ? 'Adding ' + it.id + ' on top puts the same item in the bag <b>more than once</b>.' : 'The read was unsafe, although this time the old value won.');
          else if (dir === 'down') note = head + 'dp[' + rd + '] sits to the left, and a downward loop has not reached it yet. It still holds the answer without ' + it.id + ', so ' + it.id + ' is used at most once.';
          else note = head + 'dp[' + rd + '] has not picked up ' + it.id + ' yet, so this read is still safe. The trouble starts when the loop reads a cell it has already changed.';
          written.push(w1);
          snap({ line: [3, 4, 5], item: it, w: w1, rd: rd, stale: stale, written: written.slice(), note: note });
        });
      });
      var right = best01(), got = dp[W], rep = /(.).*\1/.test(comp[W].split('').sort().join(''));
      snap({ line: 7, written: [], fin: true, note: dir === 'down'
        ? 'Result: dp[' + W + '] = <b>' + got + '</b>' + (comp[W] ? ', made of ' + comp[W].split('').join(' + ') : '') + '. No answer contains an item twice. This is the correct 0/1 knapsack value. Switch the loop to upward and compare.'
        : (got !== right || rep
          ? 'Result: dp[' + W + '] = <b>' + got + '</b>, made of ' + comp[W].split('').join(' + ') + '. The correct 0/1 answer is ' + right + '. The upward loop reused an item, so it solved a different problem: the <b>unbounded</b> knapsack, where every item has unlimited copies.'
          : 'Result: dp[' + W + '] = <b>' + got + '</b>. With these items the upward loop happens to reach the right value, because no item fits twice in a useful way. Try 2:3 3:4 to see it go wrong.') });
      return f;
    }
    function dup(s) { return /(.).*\1/.test(s.split('').sort().join('')); }
    function draw(fr) {
      var wr = fr.written || [];
      tape.set({
        items: fr.dp,
        cls: fr.dp.map(function (_, w) {
          if (w === fr.w) return 'active';
          if (w === fr.rd) return fr.stale ? 'bad' : 'compare';
          if (fr.fin && w === W) return 'done';
          return wr.indexOf(w) >= 0 ? 'frontier' : null;
        }),
        ptrs: fr.w == null ? {} : { write: fr.w, read: { at: fr.rd, color: fr.stale ? 'var(--v-bad)' : 'var(--v-compare)' } }
      });
      inside.set({
        items: fr.comp.map(function (s, w) { return { id: 'c' + w, label: s || '·' }; }),
        cls: fr.comp.map(function (s, w) { return dup(s) ? 'bad' : (w === fr.w ? 'active' : (s ? null : 'dim')); })
      });
      code.line(fr.line);
      vars.set({ 'loop direction': dir === 'down' ? 'downward' : 'upward', 'item in this pass': fr.item ? fr.item.id + ' (weight ' + fr.item.w + ', value ' + fr.item.v + ')' : '–', 'dp[W]': fr.dp[W] });
    }
    var inItems = k.input({ label: 'items as weight:value (1 to 3 items, weight 2-7)', name: 'Items', value: itemText(items), width: 220,
      help: 'Your own items, for a bag of capacity 7. A light item such as 2:3 fits in again and again on the upward loop. Items too heavy to fit twice, such as 4:5 5:6, give the same answer both ways.', on: function (v) {
      var p = parseItems(v, OPT); inItems.bad(!p);
      if (p) { items = p; player.set(build()); }
    } });
    body.appendChild(k.tools(
      k.seg([['down', 'Capacity downward'], ['up', 'Capacity upward']], dir, function (v) { dir = v; mkCode(); player.set(build()); }, { name: 'Loop direction',
        help: '<b>Downward</b> reads dp[w − weight] before this pass has changed it, so it still means "without this item": each item is used once, and dp[7] = 7. <b>Upward</b> reads cells this pass already rewrote (red), so an item goes in again: dp[7] = 10, the answer to the unbounded knapsack.' }),
      inItems));
    mkCode();
    body.appendChild(k.split(k.stage(tape.el, inside.el), codeHolder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'cell being written'], ['compare', 'safe read: still the previous row'], ['frontier', 'already rewritten in this pass'], ['bad', 'read of a rewritten cell: item reused']]));
    player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });
})();
