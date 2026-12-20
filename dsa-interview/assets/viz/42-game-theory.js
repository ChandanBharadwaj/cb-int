/* Widgets for pages/42-game-theory.html
   p42-wl         win/lose labels for a take-away game, filled from 0 upward on the reader's move set
   p42-minimax    a game tree with editable leaves; minimax values flow up (plain mode)
   p42-alphabeta  the same tree with alpha-beta: cut branches greyed, leaves evaluated vs total, move ordering
   p42-interval   interval DP on the score difference (Predict the Winner) on the reader's array, then the game played out
   p42-nim        play Nim against a computer that uses the XOR rule; binary table of the piles
   p42-grundy     Grundy numbers for the reader's move set, mex strip per cell, and a sum-of-games calculator */

(function () {
  if (document.getElementById('p42-style')) return;
  var st = document.createElement('style');
  st.id = 'p42-style';
  st.textContent =
    '.p42-t .g-node polygon{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.6;transition:fill .3s,stroke .3s}' +
    '.p42-t .g-node.s-active polygon{stroke:color-mix(in srgb,var(--v-active) 35%,transparent);stroke-width:6;paint-order:stroke}' +
    '.p42-t .g-node.s-dim{opacity:.28}' +
    '.p42-t .g-edge.s-bad{stroke-dasharray:6 5}' +
    '.p42-lvl{font:650 12px var(--mono);fill:var(--text-soft)}' +
    '.p42-st{cursor:pointer}' +
    '.p42-st.ghost{opacity:.3}' +
    '.p42-st.off{cursor:default}' +
    '.vgrid.p42-ig td>div.s-off{visibility:hidden}' +
    '.p42-mex{font:650 12px var(--mono)}' +
    '.p42-out{margin:10px 0 0;padding:10px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card);font-size:.92rem;line-height:1.5}' +
    '.p42-out b{color:var(--text)}' +
    '.p42-after{border-top:1px solid var(--border);padding-bottom:16px}' +
    '@media (prefers-reduced-motion: reduce){.p42-t .g-node polygon{transition:none}}';
  document.head.appendChild(st);
})();

/* ---------- 1. Win/lose labels for a take-away game ---------- */
DSA.viz('p42-wl', function (body, k) {
  var moves = [1, 2, 3], N = 11;
  var tape = k.tape({ ptrRows: 2 });
  var vars = k.vars();

  function build() {
    var f = [], lab = [];
    function snap(o) { o.lab = lab.slice(); f.push(o); }
    lab[0] = 'L';
    snap({ at: 0, reads: [], note: 'Position <b>0</b>: no stones left. The player to move has no move, and under the usual rule (the player who cannot move loses) that player has lost. Mark it <b>L</b>.' });
    for (var n = 1; n <= N; n++) {
      var reads = [], win = -1;
      moves.forEach(function (m) { if (m <= n) { reads.push(n - m); if (win < 0 && lab[n - m] === 'L') win = n - m; } });
      if (!reads.length) {
        lab[n] = 'L';
        snap({ at: n, reads: [], note: 'From <b>' + n + '</b> every allowed move (' + moves.join(', ') + ') takes more stones than there are. No move at all, so <b>L</b>.' });
      } else if (win >= 0) {
        lab[n] = 'W';
        snap({ at: n, reads: reads, win: win, note: 'From <b>' + n + '</b> you can take ' + (n - win) + ' and leave <b>' + win + '</b>, which is L for your opponent. One such move is enough: <b>W</b>.' });
      } else {
        lab[n] = 'L';
        snap({ at: n, reads: reads, note: 'From <b>' + n + '</b> you can reach ' + reads.join(', ') + '. Every one of them is W for your opponent, so whatever you do, they win: <b>L</b>.' });
      }
    }
    var Ls = []; lab.forEach(function (x, i) { if (x === 'L') Ls.push(i); });
    snap({ at: -1, reads: [], fin: true, note: 'Done. The losing positions are <b>' + Ls.join(', ') + '</b>. If you start on one of them, a perfect opponent beats you. From any other position, move to one of them and keep doing so.' });
    return f;
  }
  function draw(fr) {
    var items = [], cls = [];
    for (var i = 0; i <= N; i++) {
      items.push({ id: 'c' + i, v: fr.lab[i] || '' });
      var c = fr.lab[i] === 'W' ? 'done' : fr.lab[i] === 'L' ? 'bad' : null;
      if (i === fr.at) c = 'active';
      else if (fr.reads.indexOf(i) >= 0) c = i === fr.win ? 'path' : 'compare';
      cls.push(c);
    }
    var ptrs = { n: fr.at >= 0 ? fr.at : null };
    if (fr.win != null) ptrs['leave'] = { at: fr.win, color: 'var(--v-path)' };
    tape.set({ items: items, cls: cls, ptrs: ptrs });
    var Ls = []; fr.lab.forEach(function (x, i) { if (x === 'L') Ls.push(i); });
    vars.set({ 'allowed moves': moves.join(', '), 'L so far': Ls.join(' ') });
  }
  var inMoves = k.input({ label: 'stones you may take (1-4 numbers, 1-9)', name: 'Allowed moves', value: moves.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 1, maxLen: 4 });
    inMoves.bad(!a);
    if (a) { moves = a.filter(function (x, i) { return a.indexOf(x) === i; }).sort(function (x, y) { return x - y; }); player.set(build()); }
  }, help: 'How many stones one move may take. The labels for 0 to 11 stones are worked out again from 0 upward. With 1 2 3 every multiple of 4 is L; with <code>1 3 4</code> the L positions fall at 0, 2, 7, 9, because the pattern depends only on which moves exist.' });
  body.appendChild(k.tools(inMoves));
  body.appendChild(k.stage(tape.el, vars.el));
  body.appendChild(k.legend([['active', 'position being labelled'], ['compare', 'positions it can reach'], ['path', 'a reachable L: the winning move'], ['done', 'W: mover wins'], ['bad', 'L: mover loses']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1200 });
});

/* ---------- 2 and 3. Game tree: minimax, and alpha-beta pruning ---------- */
function p42Tree(defaultMode) {
  return function (body, k) {
    var SHAPES = { '3x3': { b: 3, d: 2, leaves: [3, 12, 8, 2, 4, 6, 14, 5, 2] }, '2x2x2': { b: 2, d: 3, leaves: [5, 6, 7, 4, 5, 3, 6, 9] } };
    var shape = '3x3', mode = defaultMode, leaves = SHAPES[shape].leaves.slice();
    var W = 440, LP = 66, RP = 22, tree, nodes, svg, holder = k.h('div', { class: 'p42-t' });
    var vars = k.vars();

    function make() {
      var S = SHAPES[shape], li = 0;
      nodes = [];
      function mk(id, depth) {
        var nd = { id: id, depth: depth, max: depth % 2 === 0, kids: [] };
        nodes.push(nd);
        if (depth === S.d) { nd.leaf = li++; return nd; }
        for (var i = 0; i < S.b; i++) nd.kids.push(mk(id + i, depth + 1));
        return nd;
      }
      tree = mk('r', 0);
      var T = Math.pow(S.b, S.d), H = S.d === 3 ? 250 : 190, top = 34, step = (H - top - 26) / S.d;
      (function place(nd) {
        if (nd.leaf != null) nd.x = LP + nd.leaf * (W - LP - RP) / (T - 1);
        else { nd.kids.forEach(place); nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; }
        nd.y = top + nd.depth * step;
      })(tree);
      svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'game tree' });
      for (var d = 0; d <= S.d; d++) {
        var lbl = d === S.d ? 'leaf' : (d % 2 === 0 ? 'MAX' : 'MIN');
        svg.appendChild(k.s('text', { x: 4, y: top + d * step + 4, class: 'p42-lvl', text: lbl }));
      }
      var gE = k.s('g'), gN = k.s('g');
      svg.appendChild(gE); svg.appendChild(gN);
      nodes.forEach(function (nd) {
        nd.kids.forEach(function (c) {
          var y1 = nd.y + (nd.max ? 14 : 4), y2 = c.y - (c.leaf != null ? 13 : (c.max ? 17 : 14));
          c.edge = k.s('path', { class: 'g-edge', d: 'M' + nd.x + ',' + y1 + ' L' + c.x + ',' + y2 });
          gE.appendChild(c.edge);
        });
        var shp, ty;
        if (nd.leaf != null) { shp = k.s('rect', { x: nd.x - 16, y: nd.y - 13, width: 32, height: 26, rx: 6 }); ty = nd.y; }
        else if (nd.max) { shp = k.s('polygon', { points: [nd.x, nd.y - 17, nd.x - 20, nd.y + 14, nd.x + 20, nd.y + 14].join(' ') }); ty = nd.y + 4; }
        else { shp = k.s('polygon', { points: [nd.x - 20, nd.y - 14, nd.x + 20, nd.y - 14, nd.x, nd.y + 17].join(' ') }); ty = nd.y - 4; }
        nd.txt = k.s('text', { x: nd.x, y: ty, text: '' });
        nd.g = k.s('g', { class: 'g-node' }, shp, nd.txt);
        gN.appendChild(nd.g);
      });
      holder.textContent = ''; holder.appendChild(svg);
    }
    function trueVal(nd) {
      if (nd.leaf != null) return leaves[nd.leaf];
      var v = nd.kids.map(trueVal);
      return nd.max ? Math.max.apply(null, v) : Math.min.apply(null, v);
    }
    function fmt(x) { return x === Infinity ? '+∞' : x === -Infinity ? '−∞' : x < 0 ? '−' + (-x) : String(x); }

    function build() {
      var f = [], val = {}, stt = {}, cut = {}, ev = 0, T = leaves.length, ab = mode === 'ab';
      function snap(note, cur, a, b, extra) {
        var o = { val: k.clone(val), st: k.clone(stt), cut: k.clone(cut), cur: cur, a: a, b: b, ev: ev, note: note };
        if (extra) Object.keys(extra).forEach(function (x) { o[x] = extra[x]; });
        f.push(o);
      }
      function prune(nd) { stt[nd.id] = 'dim'; nd.kids.forEach(prune); }
      function who(nd) { return nd.max ? 'MAX' : 'MIN'; }
      function rec(nd, a, b) {
        if (nd.leaf != null) {
          ev++; val[nd.id] = leaves[nd.leaf]; stt[nd.id] = 'compare';
          snap('Leaf ' + (nd.leaf + 1) + ' scores <b>' + fmt(leaves[nd.leaf]) + '</b>. That is leaf number ' + ev + ' the search has had to look at.', nd.id, a, b);
          stt[nd.id] = 'done';
          return leaves[nd.leaf];
        }
        stt[nd.id] = 'active';
        snap('A <b>' + who(nd) + '</b> node: the player here wants the ' + (nd.max ? 'largest' : 'smallest') + ' score among its children. Visit them left to right.' +
          (ab ? ' It inherits α = ' + fmt(a) + ' and β = ' + fmt(b) + ' from above.' : ''), nd.id, a, b);
        var best = nd.max ? -Infinity : Infinity;
        for (var i = 0; i < nd.kids.length; i++) {
          var c = nd.kids[i], v = rec(c, a, b);
          var better = nd.max ? v > best : v < best;
          if (better) best = v;
          val[nd.id] = best; stt[nd.id] = 'active';
          var msg = 'Back at this ' + who(nd) + ' node: the child is worth ' + fmt(v) + '. ' + (better ? 'Best so far here: <b>' + fmt(best) + '</b>.' : 'No better than ' + fmt(best) + ', so keep ' + fmt(best) + '.');
          if (ab) {
            if (nd.max) { a = Math.max(a, best); msg += ' MAX is now sure of at least α = ' + fmt(a) + '.'; }
            else { b = Math.min(b, best); msg += ' MIN can now hold MAX to at most β = ' + fmt(b) + '.'; }
          }
          snap(msg, nd.id, a, b, { look: c.id });
          if (ab && a >= b && i < nd.kids.length - 1) {
            var rest = nd.kids.slice(i + 1), skipped = 0;
            rest.forEach(function (r) { prune(r); cut[r.id] = 1; (function cnt(x) { if (x.leaf != null) skipped++; x.kids.forEach(cnt); })(r); });
            snap(nd.max
              ? '<b>Cut.</b> This MAX node already has ' + fmt(best) + ' ≥ β = ' + fmt(b) + '. The MIN player above already has a way to hold MAX to ' + fmt(b) + ', so MIN will never let play reach this node. Its other ' + rest.length + ' branch' + (rest.length > 1 ? 'es' : '') + ' (' + skipped + ' leaf' + (skipped > 1 ? 'es' : '') + ') cannot change the answer: skip them.'
              : '<b>Cut.</b> This MIN node already has a reply worth ' + fmt(best) + ' ≤ α = ' + fmt(a) + '. MAX can already get ' + fmt(a) + ' elsewhere, so MAX will never choose this node. Its other ' + rest.length + ' branch' + (rest.length > 1 ? 'es' : '') + ' (' + skipped + ' leaf' + (skipped > 1 ? 'es' : '') + ') cannot change the answer: skip them.', nd.id, a, b);
            break;
          }
        }
        stt[nd.id] = 'done';
        return best;
      }
      var rootV = rec(tree, -Infinity, Infinity);
      var pv = {};
      (function walk(nd) {
        pv[nd.id] = 1; if (nd.leaf != null) return;
        for (var i = 0; i < nd.kids.length; i++) if (!cut[nd.kids[i].id] && stt[nd.kids[i].id] !== 'dim' && val[nd.kids[i].id] === rootV) { walk(nd.kids[i]); return; }
      })(tree);
      snap('The root is worth <b>' + fmt(rootV) + '</b>: with perfect play by both sides, the game ends on that score. The purple line is the expected line of play. ' +
        (ab ? 'Alpha-beta looked at <b>' + ev + ' of ' + T + '</b> leaves and got the same answer plain minimax would.' : 'Plain minimax looked at all <b>' + T + '</b> leaves.'), null, -Infinity, Infinity, { pv: pv, fin: true });
      return f;
    }
    function draw(fr) {
      nodes.forEach(function (nd) {
        var s = fr.st[nd.id] || null;
        if (fr.pv && fr.pv[nd.id]) s = 'path';
        if (nd.id === fr.cur && s !== 'compare') s = 'active';
        nd.g.setAttribute('class', 'g-node' + (s ? ' s-' + s : ''));
        nd.txt.textContent = nd.leaf != null ? (fr.st[nd.id] ? fmt(leaves[nd.leaf]) : (s === 'dim' ? fmt(leaves[nd.leaf]) : '?')) : (fr.val[nd.id] != null ? fmt(fr.val[nd.id]) : '');
        if (nd.edge) {
          var e = fr.cut[nd.id] ? 'bad' : fr.st[nd.id] === 'dim' ? 'dim' : (fr.pv && fr.pv[nd.id]) ? 'path' : nd.id === fr.look ? 'compare' : fr.st[nd.id] === 'active' ? 'active' : fr.st[nd.id] ? 'done' : null;
          nd.edge.setAttribute('class', 'g-edge' + (e ? ' s-' + e : ''));
        }
      });
      var v = { 'leaves evaluated': fr.ev + ' of ' + leaves.length };
      if (mode === 'ab' && !fr.fin) { v['α (MAX is sure of)'] = fmt(fr.a); v['β (MIN is sure of)'] = fmt(fr.b); }
      vars.set(v);
    }
    function reorder(best) {
      function sortT(nd) {
        if (nd.leaf != null) return [leaves[nd.leaf]];
        var parts = nd.kids.map(function (c) { return { v: trueVal(c), l: sortT(c) }; });
        parts.sort(function (x, y) { var d = nd.max ? y.v - x.v : x.v - y.v; return best ? d : -d; });
        return [].concat.apply([], parts.map(function (p) { return p.l; }));
      }
      leaves = sortT(tree); inLeaves.input.value = leaves.join(' '); inLeaves.bad(false); rebuild();
    }
    function rebuild() { make(); player.set(build()); }
    var AB = defaultMode === 'ab';   // the minimax figure offers tree shapes; the alpha-beta figure offers the mode and move order
    var seg = AB && k.seg([['mm', 'plain minimax'], ['ab', 'alpha-beta']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Search',
      help: 'The same tree searched two ways. <b>Plain minimax</b> scores all 9 leaves. <b>Alpha-beta</b> stops looking at a branch once it cannot change the answer, so some leaves are never scored (red dashed edges). Both give the same value at the root.' });
    var shapeSeg = !AB && k.seg([['3x3', '3 × 3'], ['2x2x2', '2 × 2 × 2']], shape, function (v) { shape = v; leaves = SHAPES[v].leaves.slice(); inLeaves.input.value = leaves.join(' '); inLeaves.bad(false); rebuild(); }, { name: 'Tree shape',
      help: '<b>3 × 3</b>: MAX picks one of 3 moves, then MIN picks one of 3. <b>2 × 2 × 2</b> adds a third level, so MAX moves again at the bottom. The rule is the same at every level: MAX takes the largest child value, MIN the smallest.' });
    var inLeaves = k.input({ label: 'leaf scores, left to right', name: 'Leaf scores', value: leaves.join(' '), width: 200, on: function (v) {
      var n = Math.pow(SHAPES[shape].b, SHAPES[shape].d), a = k.ints(v, { min: -99, max: 99, minLen: n, maxLen: n });
      inLeaves.bad(!a); if (a) { leaves = a; rebuild(); }
    }, help: AB ? 'The 9 final scores, from MAX\'s point of view, left to right. The values decide what alpha-beta can skip: a branch is cut only once it is already worse than a choice found earlier, so changing the scores moves the cuts and the "leaves evaluated" count.'
      : 'The final scores, from MAX\'s point of view, left to right: 9 numbers for 3 × 3, 8 for 2 × 2 × 2. Change a leaf and only the nodes whose choice it changes get a new value: raising a leaf that is not the smallest under a MIN node changes nothing above it.' });
    var rnd = k.rng(42);
    var bRand = k.button('Random', function () { leaves = k.randInts(leaves.length, 0, 20, rnd); inLeaves.input.value = leaves.join(' '); inLeaves.bad(false); rebuild(); });
    if (AB) {
      var order = k.tools(inLeaves, bRand, k.button('Best move first', function () { reorder(true); }), k.button('Worst move first', function () { reorder(false); }));
      k.explain('Best move first, Worst move first', 'Reorder the same leaves so each node\'s best child comes first, or last. Best first lets alpha-beta cut the most, because the first answer it finds is already the one that rules out the rest. Worst first leaves it nothing to cut: it scores all 9 leaves, like plain minimax.');
      [].forEach.call(order.querySelectorAll('.viz-btn'), function (b) { if (/move first/.test(b.textContent)) b.setAttribute('data-help', ''); });
      body.appendChild(k.tools(seg));
      body.appendChild(order);
    } else {
      body.appendChild(k.tools(shapeSeg));
      body.appendChild(k.tools(inLeaves, bRand));
    }
    make();
    body.appendChild(k.stage(holder, vars.el));
    body.appendChild(k.legend([['active', 'node being worked on'], ['compare', 'leaf just scored'], ['done', 'value known'], ['bad', 'cut branch'], ['path', 'expected line of play']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  };
}
DSA.viz('p42-minimax', p42Tree('mm'));
DSA.viz('p42-alphabeta', p42Tree('ab'));

/* ---------- 4. Interval DP on the score difference ---------- */
DSA.viz('p42-interval', function (body, k) {
  var nums = [1, 5, 2, 4, 6], grid, holder = k.h('div');
  var tape = k.tape({ ptrRows: 1 });
  var vars = k.vars();
  function neg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function par(v) { return v < 0 ? '(−' + (-v) + ')' : String(v); }
  function build() {
    var n = nums.length, dp = [], f = [], i, l, r;
    for (i = 0; i < n; i++) { dp.push([]); for (var j = 0; j < n; j++) dp[i].push(null); }
    for (i = 0; i < n; i++) dp[i][i] = nums[i];
    f.push({ dp: k.clone(dp), diag: true, note: 'Ranges of one number sit on the diagonal. The player to move takes that number and leads by it: <b>dp[i][i] = nums[i]</b>.' });
    for (var len = 2; len <= n; len++) for (l = 0; l + len - 1 < n; l++) {
      r = l + len - 1;
      var L = nums[l] - dp[l + 1][r], R = nums[r] - dp[l][r - 1];
      dp[l][r] = Math.max(L, R);
      f.push({ dp: k.clone(dp), at: [l, r], reads: [[l + 1, r], [l, r - 1]], pick: L >= R ? 'L' : 'R',
        note: 'Range ' + l + '..' + r + '. Take the left <b>' + neg(nums[l]) + '</b>: ' + neg(nums[l]) + ' − ' + par(dp[l + 1][r]) + ' = ' + neg(L) +
          '. Take the right <b>' + neg(nums[r]) + '</b>: ' + neg(nums[r]) + ' − ' + par(dp[l][r - 1]) + ' = ' + neg(R) +
          '. The cell you read is the opponent\'s best lead on what is left, so it counts against you. Keep <b>' + neg(dp[l][r]) + '</b>.' });
    }
    var sum = nums.reduce(function (a, b) { return a + b; }, 0), d = dp[0][n - 1];
    f.push({ dp: k.clone(dp), at: [0, n - 1], fin: true,
      note: 'Top-right cell: player 1 can force a lead of <b>' + neg(d) + '</b> on the whole row. Totals: (' + sum + ' + ' + par(d) + ') ÷ 2 = ' + ((sum + d) / 2) + ' against ' + ((sum - d) / 2) + '. ' + (d >= 0 ? 'Player 1 wins (a tie counts as a win in LeetCode 486).' : 'Player 2 wins.') + ' Next: the game played out.' });
    // play it out by following the choices the table made
    l = 0; r = n - 1; var tot = [0, 0], who = 0, taken = {}, path = [];
    while (l <= r) {
      var takeL = l === r || nums[l] - dp[l + 1][r] >= nums[r] - dp[l][r - 1];
      var idx = takeL ? l : r;
      path.push([l, r]);
      tot[who] += nums[idx]; taken[idx] = who;
      f.push({ dp: k.clone(dp), play: true, path: path.slice(), range: [l, r], taken: k.clone(taken), tot: tot.slice(),
        note: 'Player ' + (who + 1) + ' faces ' + l + '..' + r + ' and takes the ' + (l === r ? 'last number' : takeL ? 'left end' : 'right end') + ', <b>' + neg(nums[idx]) + '</b>' + (l === r ? '.' : ', because that side gives the larger value in the formula.') + ' Totals: ' + tot[0] + ' to ' + tot[1] + '.' });
      if (takeL) l++; else r--;
      who = 1 - who;
    }
    return f;
  }
  function mk() {
    var n = nums.length, hd = [];
    for (var i = 0; i < n; i++) hd.push(String(i));
    grid = k.grid({ rows: n, cols: n, rowHead: hd.map(function (x) { return 'l=' + x; }), colHead: hd.map(function (x) { return 'r=' + x; }), corner: '', cls: 'p42-ig' });
    holder.textContent = ''; holder.appendChild(grid.el);
  }
  function has(list, r, c) { return list && list.some(function (p) { return p[0] === r && p[1] === c; }); }
  function draw(fr) {
    var n = nums.length;
    grid.set({
      v: function (r, c) { return c < r ? '' : (fr.dp[r][c] == null ? null : neg(fr.dp[r][c])); },
      cls: function (r, c) {
        if (c < r) return 'off';
        if (fr.play) return has(fr.path, r, c) ? (fr.range[0] === r && fr.range[1] === c ? 'active' : 'path') : 'dim';
        if (fr.diag && r === c) return 'active';
        if (fr.at && fr.at[0] === r && fr.at[1] === c) return fr.fin ? 'done' : 'active';
        if (has(fr.reads, r, c)) return 'compare';
        return null;
      }
    });
    var cls = nums.map(function (_, i) {
      if (fr.play) return fr.taken[i] === 0 ? 'done' : fr.taken[i] === 1 ? 'frontier' : (i >= fr.range[0] && i <= fr.range[1] ? null : 'dim');
      if (fr.at && !fr.fin) { if (i === fr.at[0] && fr.pick === 'L' || i === fr.at[1] && fr.pick === 'R') return 'active'; return i >= fr.at[0] && i <= fr.at[1] ? null : 'dim'; }
      return null;
    });
    var win = fr.play ? fr.range : fr.at ? fr.at : null;
    tape.set({ items: nums.map(function (v, i) { return { id: 'n' + i, v: neg(v) }; }), cls: cls, win: win, ptrs: win ? { l: win[0], r: win[1] } : {} });
    if (fr.play) vars.set({ 'player 1': fr.tot[0], 'player 2': fr.tot[1] });
    else vars.set({ range: fr.at ? fr.at[0] + '..' + fr.at[1] : 'single numbers', 'player 1 lead': fr.fin ? neg(fr.dp[0][n - 1]) : '?' });
  }
  var inNums = k.input({ label: 'numbers in a row (2-7, 0-20)', name: 'Numbers', value: nums.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: 0, max: 20, minLen: 2, maxLen: 7 }); inNums.bad(!a);
    if (a) { nums = a; mk(); player.set(build()); }
  }, help: 'The row the two players take from, one end per turn. The table is rebuilt for every range l..r. Try <code>1 5 20 7</code>: player 1 takes 1, and whichever end player 2 takes, 20 is then free for player 1, so taking the smaller end first wins.' });
  body.appendChild(k.tools(inNums));
  mk();
  body.appendChild(k.stage(tape.el, holder, vars.el));
  body.appendChild(k.legend([['active', 'cell being filled'], ['compare', 'cells it reads'], ['path', 'ranges visited in the played-out game'], ['done', 'player 1 took it'], ['frontier', 'player 2 took it']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 5. Nim against a perfect computer ---------- */
DSA.viz('p42-nim', function (body, k) {
  var start = [3, 4, 5], piles, turn, last, over, busy = null;   // the reader always moves first
  var NAMES = 'ABCD';
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'Nim piles' });
  var holder = k.h('div'), grid = null, gridN = -1;
  var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var vars = k.vars();
  function xor(a) { return a.reduce(function (x, y) { return x ^ y; }, 0); }
  function bits(v) { return [4, 2, 1].map(function (b) { return v & b ? 1 : 0; }); }
  function say(html) { out.firstChild.innerHTML = html; }
  function bestMove(p) {
    var x = xor(p);
    if (x === 0) { var big = 0; p.forEach(function (v, i) { if (v > p[big]) big = i; }); return { i: big, to: p[big] - 1, x: 0 }; }
    for (var i = 0; i < p.length; i++) if ((p[i] ^ x) < p[i]) return { i: i, to: p[i] ^ x, x: x };
  }
  function render() {
    svg.textContent = '';
    var n = piles.length, gap = 440 / n;
    piles.forEach(function (h, i) {
      var cx = gap * i + gap / 2;
      svg.appendChild(k.s('line', { x1: cx - 32, x2: cx + 32, y1: 220, y2: 220, class: 'g-edge' }));
      svg.appendChild(k.s('text', { x: cx, y: 238, class: 'g-wt', text: 'pile ' + NAMES[i] + ' = ' + h }));
      var top = Math.max(h, last && last.i === i ? last.from : 0);
      for (var j = 0; j < top; j++) (function (j) {
        var ghost = j >= h, cy = 203 - j * 28;
        var cl = ghost ? (last.who === 'cpu' ? 'bad' : 'compare') : (turn === 'you' && !over ? 'frontier' : null);
        var g = k.s('g', { class: 'g-node p42-st' + (ghost ? ' ghost off' : '') + (turn !== 'you' || over ? ' off' : '') + (cl ? ' s-' + cl : '') },
          k.s('rect', { x: cx - 32, y: cy - 14, width: 64, height: 28, style: { fill: 'transparent', stroke: 'none' } }),
          k.s('circle', { cx: cx, cy: cy, r: 13 }));
        if (!ghost) g.addEventListener('click', function () { if (turn === 'you' && !over) move(i, j, 'you'); });
        svg.appendChild(g);
      })(j);
    });
    var x = xor(piles);
    if (gridN !== n) {
      grid = k.grid({ rows: n + 1, cols: 4, rowHead: piles.map(function (_, i) { return 'pile ' + NAMES[i]; }).concat(['XOR']), colHead: ['size', '4s', '2s', '1s'], corner: '' });
      holder.textContent = ''; holder.appendChild(grid.el); gridN = n;
    }
    var xb = bits(x);
    grid.set({
      v: function (r, c) { var v = r < n ? piles[r] : x; return c === 0 ? v : bits(v)[c - 1]; },
      cls: function (r, c) {
        if (r === n) return c === 0 ? (x ? 'bad' : 'done') : (xb[c - 1] ? 'bad' : 'done');
        return c > 0 && bits(piles[r])[c - 1] ? 'frontier' : null;
      }
    });
    vars.set(over ? { 'XOR of piles': x, 'to move': 'game over' } : { 'XOR of piles': x, 'to move': turn === 'you' ? 'you' : 'computer', 'mover is in a': x ? 'winning position' : 'losing position' });
  }
  function move(i, to, who) {
    var from = piles[i];
    piles[i] = to; last = { i: i, from: from, who: who };
    over = piles.every(function (v) { return v === 0; });
    var x = xor(piles);
    if (who === 'you') {
      if (over) { turn = null; say('You took the last stone. <b>You win.</b> You kept handing the computer an XOR of 0, and from 0 it had no safe reply.'); render(); return; }
      turn = 'cpu';
      say('You took ' + (from - to) + ' from pile ' + NAMES[i] + '. The XOR is now <b>' + x + '</b>. ' + (x ? 'Not 0: the computer can fix it. Watch.' : 'Zero: every move the computer makes will break that.'));
      render();
      busy = setTimeout(cpu, k.reduced ? 50 : 900);
    } else {
      if (over) { turn = null; say('The computer took the last stone and <b>wins</b>. Press New game, or try "computer first" from a position whose XOR is 0.'); render(); return; }
      turn = 'you'; render();
    }
  }
  function cpu() {
    busy = null;
    var m = bestMove(piles), before = xor(piles), from = piles[m.i];
    move(m.i, m.to, 'cpu');
    if (over) return;
    say(before
      ? 'The XOR was ' + before + '. The computer found pile ' + NAMES[m.i] + ' (' + from + ') where ' + from + ' XOR ' + before + ' = ' + m.to + ' is smaller, and cut it to <b>' + m.to + '</b>. Now the XOR is 0 again, and it is your move.'
      : 'The XOR was 0, so the computer has no good move. It takes one stone from the biggest pile and hopes you slip. Find a move that makes the XOR 0.');
  }
  function reset() {
    if (busy) { clearTimeout(busy); busy = null; }
    piles = start.slice(); last = null; over = false; turn = 'you';
    render();
    var x = xor(piles);
    say('Your move. Tap a stone to take it and every stone above it. The XOR of the piles is <b>' + x + '</b>: ' + (x ? 'not 0, so a winning move exists. Make the XOR 0.' : '0, so the computer will win if it plays well. Try anyway.'));
  }
  var inP = k.input({ label: 'piles (1-4 numbers, 1-7)', name: 'Piles', value: start.join(' '), width: 150, on: function (v) {
    var a = k.ints(v, { min: 1, max: 7, minLen: 1, maxLen: 4 }); inP.bad(!a); if (a) { start = a; reset(); }
  }, help: 'The starting pile sizes; you always move first. If their XOR is not 0 you can win; try <code>1 2 3</code>, whose XOR is 0, and the computer wins whatever you do, because every move you make leaves a non-zero XOR for it to fix.' });
  k.explain('Tap a stone', 'Takes that stone and every stone above it from the pile. Watch the XOR row of the table: a winning move makes every XOR bit 0, and the computer then answers by making it 0 again whenever you do not.');
  body.appendChild(k.tools(inP, k.button('Restart', reset, 'primary'), k.button('Hint', function () {
    if (over || turn !== 'you') return;
    var m = bestMove(piles), x = xor(piles);
    say(x ? 'Hint: the XOR is ' + x + '. Pile ' + NAMES[m.i] + ' has ' + piles[m.i] + ', and ' + piles[m.i] + ' XOR ' + x + ' = ' + m.to + ' is smaller. Cut pile ' + NAMES[m.i] + ' to <b>' + m.to + '</b>.'
      : 'Hint: the XOR is already 0, so no move keeps it 0. Take one stone and hope the computer slips (it will not).');
  }, null, 'Names the winning move: XOR the pile sizes, and cut the pile whose size XOR that value is smaller, down to that smaller size. The XOR is then 0.')));
  body.appendChild(k.row(k.stage(svg), k.stage(holder)));
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(k.legend([['frontier', 'a 1 bit, or a stone you can take'], ['bad', 'XOR bit that is 1 (or stones the computer took)'], ['done', 'XOR bit that is 0'], ['compare', 'stones you took']]));
  reset();
});

/* ---------- 6. Grundy numbers and sums of games ---------- */
DSA.viz('p42-grundy', function (body, k) {
  var moves = [1, 3, 4], N = 11, gAll = [];
  var tape = k.tape({ ptrRows: 1, name: 'g(n) for n stones in one pile' });
  var mexSvg = k.s('svg', { viewBox: '0 0 440 52', role: 'img', 'aria-label': 'mex of the reachable values' });
  var vars = k.vars();
  var sumOut = k.h('div', { class: 'p42-out' });
  var piles = [5, 7, 9];
  function grundy() {
    var g = [];
    for (var n = 0; n <= N; n++) {
      var seen = {};
      moves.forEach(function (m) { if (m <= n) seen[g[n - m]] = 1; });
      var x = 0; while (seen[x]) x++;
      g.push(x);
    }
    return g;
  }
  function build() {
    var f = [], g = [];
    for (var n = 0; n <= N; n++) {
      var reach = [], seen = {};
      moves.forEach(function (m) { if (m <= n) { reach.push(n - m); seen[g[n - m]] = 1; } });
      var x = 0; while (seen[x]) x++;
      g.push(x);
      var vals = reach.map(function (p) { return g[p]; });
      f.push({ g: g.slice(), at: n, reach: reach, seen: seen, mex: x,
        note: !reach.length
          ? 'From <b>' + n + '</b> there is no move, so the set of reachable values is empty. The smallest number missing from an empty set is 0: <b>g(' + n + ') = 0</b>.'
          : 'From <b>' + n + '</b> you can reach ' + reach.join(', ') + ', whose values are {' + vals.filter(function (v, i) { return vals.indexOf(v) === i; }).sort().join(', ') + '}. The smallest number not in that set is <b>' + x + '</b>, so g(' + n + ') = ' + x + '.' + (x === 0 ? ' A 0 means a losing position, the same L as before.' : '') });
    }
    f.push({ g: g.slice(), at: -1, reach: [], seen: {}, fin: true, note: 'Done. Every 0 is a losing position and every other number is a winning one, exactly the W/L labels from the start of the page. The extra detail in the numbers is what lets you add games together below.' });
    return f;
  }
  function drawMex(fr) {
    mexSvg.textContent = '';
    mexSvg.appendChild(k.s('text', { x: 4, y: 30, class: 'p42-lvl', text: 'values' }));
    for (var v = 0; v <= 5; v++) {
      var x = 100 + v * 60, isSeen = fr.seen[v], isMex = !fr.fin && v === fr.mex;
      var cl = fr.fin ? null : isMex ? 'done' : isSeen ? 'compare' : null;
      mexSvg.appendChild(k.s('g', { class: 'g-node' + (cl ? ' s-' + cl : '') + (!fr.fin && !isSeen && !isMex && v > fr.mex ? ' s-dim' : '') },
        k.s('circle', { cx: x, cy: 26, r: 17 }), k.s('text', { x: x, y: 26, text: v })));
    }
  }
  function draw(fr) {
    tape.set({ items: fr.g.map(function (v, i) { return { id: 'g' + i, v: v }; }).concat(new Array(N + 1 - fr.g.length).fill('')), cls: (function () {
      var c = []; for (var i = 0; i <= N; i++) {
        if (i === fr.at) c.push('active');
        else if (fr.reach.indexOf(i) >= 0) c.push('compare');
        else if (i < fr.g.length) c.push(fr.g[i] === 0 ? 'bad' : 'done');
        else c.push(null);
      } return c; })(), ptrs: { n: fr.at >= 0 ? fr.at : null } });
    drawMex(fr);
    vars.set({ 'allowed moves': moves.join(', '), 'g(n) so far': fr.g.join(' ') });
  }
  function sums() {
    gAll = grundy();
    var x = 0, parts = piles.map(function (p) { x ^= gAll[p]; return 'g(' + p + ') = ' + gAll[p]; });
    var html = parts.join(', ') + '. XOR: ' + piles.map(function (p) { return gAll[p]; }).join(' ⊕ ') + ' = <b>' + x + '</b>. ';
    if (!x) html += 'Zero, so the player to move <b>loses</b> against perfect play.';
    else {
      var found = null;
      piles.forEach(function (p, i) { if (found) return; moves.forEach(function (m) { if (!found && m <= p && (gAll[p - m] ^ gAll[p] ^ x) === 0) found = { i: i, m: m, p: p }; }); });
      html += 'Not zero, so the player to move <b>wins</b>. ' + (found ? 'Winning move: take ' + found.m + ' from the pile of ' + found.p + ', leaving g(' + (found.p - found.m) + ') = ' + gAll[found.p - found.m] + ', which makes the XOR 0.' : '');
    }
    sumOut.innerHTML = '<b>Several piles at once.</b> ' + html;
  }
  var inMoves = k.input({ label: 'stones you may take (1-4 numbers, 1-9)', name: 'Allowed moves', value: moves.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: 1, max: 9, minLen: 1, maxLen: 4 }); inMoves.bad(!a);
    if (a) { moves = a.filter(function (x, i) { return a.indexOf(x) === i; }).sort(function (x, y) { return x - y; }); player.set(build()); sums(); }
  }, help: 'The moves allowed in every pile. The Grundy numbers g(0) to g(11) are recomputed by mex: each is the smallest value not found one move away. With <code>1 2 3</code> they cycle 0 1 2 3, which is plain Nim with piles cut to size mod 4.' });
  var inPiles = k.input({ label: 'piles to add up (1-4 numbers, 0-11)', name: 'Piles', value: piles.join(' '), width: 180, on: function (v) {
    var a = k.ints(v, { min: 0, max: 11, minLen: 1, maxLen: 4 }); inPiles.bad(!a); if (a) { piles = a; sums(); }
  }, help: 'Several piles played at once, a move in one pile per turn. The line below XORs their Grundy numbers: 0 means the player to move loses, anything else wins, and it names a move that makes the XOR 0.' });
  body.appendChild(k.tools(inMoves));
  body.appendChild(k.stage(tape.el, mexSvg, vars.el));
  body.appendChild(k.legend([['active', 'pile size being worked out'], ['compare', 'one move away, and the values found there'], ['done', 'mex: the first value not found'], ['bad', 'g = 0: losing']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  k.fig.appendChild(k.h('div', { class: 'viz-body p42-after' }, k.tools(inPiles), sumOut));
  sums();
});
