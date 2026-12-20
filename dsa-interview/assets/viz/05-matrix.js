/* Widgets for pages/05-matrix.html. Every frame list comes from running the real algorithm. */
(function () {
  if (document.getElementById('p05-style')) return;
  var st = document.createElement('style');
  st.id = 'p05-style';
  st.textContent =
    '.p05-chips{display:flex;flex-wrap:wrap;gap:6px}' +
    '.p05-cap{font:600 .78rem var(--sans);color:var(--text-soft);text-align:center;margin:10px 0 0}' +
    /* spiral */
    '.p05-fence line{stroke:var(--accent);stroke-width:2.6;stroke-dasharray:7 5;stroke-linecap:round}' +
    '.p05-fence text{font:700 12px var(--mono);fill:var(--accent-ink);paint-order:stroke;stroke:var(--v-stage);stroke-width:4px}' +
    '.p05-fence{transition:transform .5s cubic-bezier(.3,1.1,.4,1)}' +
    '.p05-left{fill:color-mix(in srgb,var(--accent) 13%,transparent);stroke:none;pointer-events:none}' +
    /* rotate */
    '.p05-board{position:relative;width:min(100%,300px);aspect-ratio:1;margin:0 auto}' +
    '.p05-tile{position:absolute;left:0;top:0;width:calc(100%/var(--n));height:calc(100%/var(--n));padding:3px;transform:translate(calc(var(--c)*100%),calc(var(--r)*100%));transition:transform .6s cubic-bezier(.3,1.1,.4,1)}' +
    '.p05-tile>div{width:100%;height:100%;border-radius:10px;display:grid;place-items:center;font:650 clamp(.8rem,3.4vw,1.05rem) var(--mono);background:var(--f,color-mix(in srgb,var(--accent) var(--sh),var(--v-idle)));color:var(--i,var(--text));border:1.5px solid var(--l,var(--v-idle-line));transition:background .25s,color .25s,box-shadow .25s}' +
    '.p05-tile.s-active{z-index:2}' +
    '.p05-tile.p05-track>div{box-shadow:0 0 0 3px var(--v-path)}' +
    '.p05-axis{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;max-width:none!important}' +
    '.p05-axis line{stroke:var(--v-compare);stroke-width:.9;stroke-dasharray:3 2.5;opacity:0;transition:opacity .3s}' +
    '.p05-axis line.on{opacity:.75}' +
    /* zeroes + life */
    '.vgrid td>div.p05-mk{outline:2px dashed var(--v-frontier);outline-offset:1px}.p05-click .vgrid th{vertical-align:middle}' +
    '.vgrid td>div.p05-nb{box-shadow:0 0 0 3px var(--v-compare)}' +
    '.vgrid td>div.p05-pick{box-shadow:0 0 0 3px var(--accent)}' +
    '.p05-click .vgrid td>div{cursor:pointer}' +
    /* memory */
    '.p05-cl{fill:none;stroke:var(--border-strong);stroke-width:1.2;transition:stroke .2s,fill .2s}' +
    '.p05-cl.on{stroke:var(--v-frontier);stroke-width:3;fill:color-mix(in srgb,var(--v-frontier) 20%,transparent)}' +
    '.p05-mem .g-node text{font-size:13px}' +
    '.p05-mem .g-node.p05-cur rect{stroke:var(--text);stroke-width:3}' +
    '.p05-ref rect{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.4}' +
    '.p05-ref text{font:650 13px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}' +
    '@media (prefers-reduced-motion: reduce){.p05-fence,.p05-tile,.p05-axis line,.p05-cl{transition:none}}';
  document.head.appendChild(st);
})();

/* a wrapping row of toggle buttons (k.seg does not wrap on a phone) */
function p05Chips(k, opts, value, on, opt) {
  var btns = [];
  opts.forEach(function (op) {
    var b = k.button(k.esc(op[1]), function () {
      btns.forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); on(op[0]);
    });
    b.setAttribute('aria-pressed', op[0] === value ? 'true' : 'false');
    if (op[0] === value) b.classList.add('on');
    btns.push(b);
  });
  var wrap = k.h('div', { class: 'p05-chips', role: 'group' }, btns);
  if (opt) k.explain(opt.name, opt.help, wrap);
  return wrap;
}
function p05Neg(v) { return v < 0 ? '−' + (-v) : String(v); }

/* ---------- 1. Coordinates: what (r, c) means, neighbours, diagonals, flat index ---------- */
DSA.viz('p05-coords', function (body, k) {
  var R = 5, C = 7, mode = 'rc', sel = [1, 2];
  var heads = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(String(i)); return a; };
  var grid = k.grid({ rows: R, cols: C, rowHead: heads(R), colHead: heads(C), corner: 'r\\c' });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var D4 = [[-1, 0, 'up'], [1, 0, 'down'], [0, -1, 'left'], [0, 1, 'right']];
  var D8 = [[-1, -1, 'up-left'], [-1, 0, 'up'], [-1, 1, 'up-right'], [0, -1, 'left'], [0, 1, 'right'], [1, -1, 'down-left'], [1, 0, 'down'], [1, 1, 'down-right']];

  function render() {
    var r0 = sel[0], c0 = sel[1], msg = '', hot = {};
    var label = function (r, c) { return mode === 'main' ? p05Neg(r - c) : mode === 'anti' ? r + c : mode === 'flat' ? r * C + c : r + ',' + c; };
    if (mode === 'rc') {
      for (var c = 0; c < C; c++) hot[r0 + ',' + c] = 'frontier';
      for (var r = 0; r < R; r++) hot[r + ',' + c0] = 'compare';
      msg = '<b>m[' + r0 + '][' + c0 + ']</b> means row ' + r0 + ' (count down from the top), then column ' + c0 + ' (count across from the left). ' +
        'This grid has m.length = ' + R + ' rows and m[0].length = ' + C + ' columns, so the last cell is m[' + (R - 1) + '][' + (C - 1) + '].';
    } else if (mode === 'n4' || mode === 'n8') {
      var dirs = mode === 'n4' ? D4 : D8, inside = 0, off = [];
      dirs.forEach(function (d) {
        var nr = r0 + d[0], nc = c0 + d[1];
        if (nr < 0 || nr >= R || nc < 0 || nc >= C) off.push(d[2] + ' (' + p05Neg(nr) + ', ' + p05Neg(nc) + ')');
        else { hot[nr + ',' + nc] = 'compare'; inside++; }
      });
      msg = 'Cell (' + r0 + ', ' + c0 + ') has <b>' + inside + ' of ' + dirs.length + '</b> neighbours on the board. ' +
        (off.length ? 'The bounds check skips ' + off.join(', ') + ', because ' + (off.length === 1 ? 'that position does' : 'those positions do') + ' not exist.'
                    : 'Every neighbour is on the board, so the bounds check lets all of them through.');
    } else if (mode === 'main' || mode === 'anti') {
      var key = mode === 'main' ? r0 - c0 : r0 + c0, n = 0;
      for (var r1 = 0; r1 < R; r1++) for (var c1 = 0; c1 < C; c1++) if ((mode === 'main' ? r1 - c1 : r1 + c1) === key) { hot[r1 + ',' + c1] = 'done'; n++; }
      msg = mode === 'main'
        ? 'Each cell shows r − c. Stepping down-right adds 1 to both r and c, so the difference never changes. All ' + n + ' cells on this diagonal share <b>r − c = ' + p05Neg(key) + '</b>.'
        : 'Each cell shows r + c. Stepping down-left adds 1 to r and takes 1 from c, so the sum never changes. All ' + n + ' cells on this anti-diagonal share <b>r + c = ' + key + '</b>.';
    } else {
      var kk = r0 * C + c0;
      msg = 'Count cells row by row from 0. Cell (' + r0 + ', ' + c0 + ') is number <b>k = ' + r0 + ' × ' + C + ' + ' + c0 + ' = ' + kk + '</b>, because ' + r0 + ' full rows of ' + C +
        ' come before it. Going back: ' + kk + ' / ' + C + ' = ' + r0 + ' (the row), ' + kk + ' % ' + C + ' = ' + c0 + ' (the column).';
    }
    hot[r0 + ',' + c0] = 'active';
    grid.set({ v: label, cls: hot });
    note.firstChild.innerHTML = msg;
  }
  grid.click = function (r, c) { sel = [r, c]; render(); };
  body.appendChild(k.tools(p05Chips(k, [['rc', 'row, column'], ['n4', '4 neighbours'], ['n8', '8 neighbours'], ['main', 'r − c'], ['anti', 'r + c'], ['flat', 'flat index']], mode, function (v) { mode = v; render(); }, { name: 'View',
    help: 'What the grid shows for the cell you click. <b>row, column</b>: its row and column. <b>4 / 8 neighbours</b>: the cells next to it; at an edge some fall off the board, so the bounds check must skip them. <b>r − c</b> and <b>r + c</b>: the number every cell on its diagonal shares. <b>flat index</b>: its number when rows are laid end to end, r × 7 + c.' })));
  var stage = k.stage(grid.el); stage.classList.add('p05-click');
  body.appendChild(stage);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'the cell you clicked'], ['frontier', 'its row'], ['compare', 'its column, or its neighbours'], ['done', 'same diagonal']]));
  render();
});

/* ---------- 2. Spiral: four fences that close in ---------- */
DSA.viz('p05-spiral', function (body, k) {
  var rows = 3, cols = 5, guards = true;
  var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'grid with four boundary lines' });
  var vars = k.vars();
  var code = k.code([
    'while (top <= bottom && left <= right) {',
    '  for (c = left; c <= right; c++)',
    '    out.add(m[top][c]);     // go right',
    '  top++;',
    '  for (r = top; r <= bottom; r++)',
    '    out.add(m[r][right]);   // go down',
    '  right--;',
    '  if (top <= bottom) {      // row left?',
    '    for (c = right; c >= left; c--)',
    '      out.add(m[bottom][c]);  // go left',
    '    bottom--;',
    '  }',
    '  if (left <= right) {      // col left?',
    '    for (r = bottom; r >= top; r--)',
    '      out.add(m[r][left]);  // go up',
    '    left++;',
    '  }',
    '}'
  ].join('\n'));
  var S, X0, Y0 = 28, cells, fence, leftRect, path;

  function layout() {
    S = Math.min(46, Math.floor(332 / cols));
    X0 = 48 + (332 - cols * S) / 2;
    var H = Y0 + rows * S + 30, W = cols * S;
    svg.setAttribute('viewBox', '0 0 440 ' + H);
    svg.textContent = '';
    cells = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var g = k.s('g', { class: 'g-node' },
        k.s('rect', { x: X0 + c * S + 3, y: Y0 + r * S + 3, width: S - 6, height: S - 6, rx: 8 }),
        k.s('text', { x: X0 + c * S + S / 2, y: Y0 + r * S + S / 2, text: r * cols + c + 1 }));
      svg.appendChild(g); cells.push(g);
    }
    leftRect = k.s('rect', { class: 'p05-left', rx: 8 });
    path = k.s('path', { class: 'g-edge s-path', style: { pointerEvents: 'none' } });
    svg.appendChild(leftRect); svg.appendChild(path);
    function fenceEl(horizontal, label, tx, ty, anchor) {
      var g = k.s('g', { class: 'p05-fence' },
        horizontal ? k.s('line', { x1: X0 - 8, x2: X0 + W + 8, y1: 0, y2: 0 }) : k.s('line', { x1: 0, x2: 0, y1: Y0 - 8, y2: Y0 + rows * S + 8 }),
        k.s('text', { x: tx, y: ty, 'text-anchor': anchor, 'dominant-baseline': 'central', text: label }));
      if (k.reduced) g.style.transition = 'none';
      svg.appendChild(g); return g;
    }
    fence = {
      top: fenceEl(true, 'top', X0 - 12, 0, 'end'),
      bottom: fenceEl(true, 'bottom', X0 + W + 12, 0, 'start'),
      left: fenceEl(false, 'left', 0, Y0 - 16, 'middle'),
      right: fenceEl(false, 'right', 0, Y0 + rows * S + 18, 'middle')
    };
  }

  function build() {
    var f = [], out = [], seen = [], top = 0, bottom = rows - 1, left = 0, right = cols - 1, dupTotal = 0;
    for (var i = 0; i < rows * cols; i++) seen.push(0);
    function snap(line, walk, note) { f.push({ line: line, top: top, bottom: bottom, left: left, right: right, out: out.slice(), seen: seen.slice(), walk: walk || [], note: note }); }
    function visit(r, c, w) { var id = r * cols + c; seen[id]++; if (seen[id] > 1) dupTotal++; out.push(id + 1); w.push(id); }
    function vals(w) { return w.map(function (id) { return id + 1; }).join(', '); }
    function dups(w) { return w.filter(function (id) { return seen[id] > 1; }); }
    function walked(w, line, where, emptyWhy) {
      if (!w.length) return snap(line, w, 'The walk ' + where + ' has nothing to do: ' + emptyWhy + ', so its loop runs zero times.');
      var d = dups(w);
      snap(line, w, d.length
        ? 'With the guard removed, the walk ' + where + ' runs anyway and takes <b>' + vals(d) + '</b> a second time. The output now holds ' + out.length + ' values, more than it should.'
        : 'Walk ' + where + ' and take <b>' + vals(w) + '</b>. Every cell on that fence is now in the output.');
    }
    snap(1, [], 'A ' + rows + ' × ' + cols + ' grid. Four numbers fence in the cells not yet visited: top = 0, bottom = ' + bottom + ', left = 0, right = ' + right + '. The shaded area is what is left.');
    while (top <= bottom && left <= right) {
      var w = [];
      for (var c = left; c <= right; c++) visit(top, c, w);
      walked(w, 3, 'along row ' + top + ', left to right', '');
      top++;
      snap(4, [], 'That row is finished, so move the top fence down: <b>top = ' + top + '</b>.' + (top > bottom ? ' It has now passed bottom (' + bottom + '): no rows are left.' : ''));
      w = [];
      for (var r = top; r <= bottom; r++) visit(r, right, w);
      walked(w, 6, 'down column ' + right, 'top (' + top + ') is already past bottom (' + bottom + ')');
      right--;
      snap(7, [], 'Move the right fence in: <b>right = ' + right + '</b>.' + (left > right ? ' It has now passed left (' + left + '): no columns are left.' : ''));
      if (!guards || top <= bottom) {
        if (guards) snap(8, [], 'Guard: top (' + top + ') ≤ bottom (' + bottom + '), so a row is still left for the walk back.');
        w = [];
        for (c = right; c >= left; c--) visit(bottom, c, w);
        walked(w, 10, 'along row ' + bottom + ', right to left', 'right (' + right + ') is already past left (' + left + ')');
        bottom--;
        snap(11, [], 'Move the bottom fence up: <b>bottom = ' + bottom + '</b>.');
      } else snap(8, [], 'Guard: top (' + top + ') > bottom (' + bottom + '). No row is left, so the walk to the left is skipped. Without this check it would go back over row ' + bottom + '.');
      if (!guards || left <= right) {
        if (guards) snap(13, [], 'Guard: left (' + left + ') ≤ right (' + right + '), so a column is still left for the walk up.');
        w = [];
        for (r = bottom; r >= top; r--) visit(r, left, w);
        walked(w, 15, 'up column ' + left, 'bottom (' + bottom + ') is already above top (' + top + ')');
        left++;
        snap(16, [], 'Move the left fence in: <b>left = ' + left + '</b>. One full lap is done and the fenced area is one layer smaller.');
      } else snap(13, [], 'Guard: left (' + left + ') > right (' + right + '). No column is left, so the walk up is skipped. Without this check it would go back over column ' + left + '.');
    }
    var why = top > bottom ? 'top (' + top + ') has passed bottom (' + bottom + ')' : 'left (' + left + ') has passed right (' + right + ')';
    snap(1, [], 'The loop stops because ' + why + '. ' + (dupTotal
      ? 'The output has <b>' + out.length + '</b> values for a grid of ' + rows * cols + ' cells: ' + dupTotal + ' were taken twice. The two if-guards exist to stop exactly this.'
      : guards ? 'All ' + rows * cols + ' cells were taken once each, so the cost is O(m·n) time and four integers of extra memory.'
               : 'This shape happens to survive without the guards. Try 1 row, or 3 rows by 5 columns.'));
    f[f.length - 1].fin = true;
    return f;
  }

  function draw(fr) {
    var inWalk = {};
    fr.walk.forEach(function (id) { inWalk[id] = 1; });
    cells.forEach(function (g, id) {
      var st = fr.seen[id] > 1 ? 'bad' : inWalk[id] ? 'active' : fr.seen[id] ? 'done' : '';
      g.setAttribute('class', 'g-node' + (st ? ' s-' + st : ''));
    });
    fence.top.style.transform = 'translate(0px,' + (Y0 + fr.top * S) + 'px)';
    fence.bottom.style.transform = 'translate(0px,' + (Y0 + (fr.bottom + 1) * S) + 'px)';
    fence.left.style.transform = 'translate(' + (X0 + fr.left * S) + 'px,0px)';
    fence.right.style.transform = 'translate(' + (X0 + (fr.right + 1) * S) + 'px,0px)';
    var open = fr.top <= fr.bottom && fr.left <= fr.right;
    leftRect.style.display = open ? '' : 'none';
    if (open) {
      leftRect.setAttribute('x', X0 + fr.left * S); leftRect.setAttribute('y', Y0 + fr.top * S);
      leftRect.setAttribute('width', (fr.right - fr.left + 1) * S); leftRect.setAttribute('height', (fr.bottom - fr.top + 1) * S);
    }
    path.setAttribute('d', fr.out.map(function (v, i) {
      var id = v - 1;
      return (i ? 'L' : 'M') + (X0 + (id % cols) * S + S / 2) + ',' + (Y0 + Math.floor(id / cols) * S + S / 2);
    }).join(' '));
    vars.set({ top: fr.top, bottom: fr.bottom, left: fr.left, right: fr.right, out: '[' + fr.out.join(', ') + ']' });
    code.line(fr.line);
  }
  function redo() { layout(); player.set(build()); }

  body.appendChild(k.tools(
    k.slider({ label: 'rows', name: 'Rows', min: 1, max: 6, value: rows, width: 110, on: function (v) { rows = v; redo(); },
      help: 'Grid height. Try 1 row or 3 rows: the last lap is then a single row, and that is where the guards matter.' }),
    k.slider({ label: 'columns', name: 'Columns', min: 1, max: 7, value: cols, width: 110, on: function (v) { cols = v; redo(); },
      help: 'Grid width. Each lap walks the top row, the right column, the bottom row and the left column, then moves all four fences in by one.' }),
    p05Chips(k, [[true, 'with both guards'], [false, 'guards removed']], guards, function (v) { guards = v; player.set(build()); }, { name: 'Guards',
      help: 'The two <code>if</code> checks before the bottom and left walks. With <b>guards removed</b> on a 3 × 5 grid, the walk goes back over a row it already took and red cells appear, because the fences have already crossed.' })));
  body.appendChild(k.split(k.h('div', k.stage(svg), vars.el), code.el));
  body.appendChild(k.legend([['active', 'this walk'], ['done', 'already in the output'], ['bad', 'taken twice'], ['path', 'order of the walk']]));
  layout();
  var player = k.player({ frames: build(), draw: draw, interval: 1200 });
});

/* ---------- 3. Rotation as two mirror flips, with tiles that glide ---------- */
DSA.viz('p05-rotate', function (body, k) {
  var n = 3, recipe = 'cw', tiles = [];
  var RECIPE = {
    cw: { ops: ['T', 'rows'], name: 'a quarter turn clockwise', rule: '(r, c) → (c, n−1−r)', map: function (r, c) { return [c, n - 1 - r]; } },
    ccw: { ops: ['T', 'cols'], name: 'a quarter turn counter-clockwise', rule: '(r, c) → (n−1−c, r)', map: function (r, c) { return [n - 1 - c, r]; } },
    half: { ops: ['rows', 'cols'], name: 'a half turn (180°)', rule: '(r, c) → (n−1−r, n−1−c)', map: function (r, c) { return [n - 1 - r, n - 1 - c]; } },
    bug: { ops: ['Tfull'], name: 'nothing at all', rule: '(r, c) → (r, c)', map: function (r, c) { return [r, c]; } }
  };
  var board = k.h('div', { class: 'p05-board' });
  var axis = k.s('svg', { class: 'p05-axis', viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  var ax = {
    diag: k.s('line', { x1: 0, y1: 0, x2: 100, y2: 100 }),
    vert: k.s('line', { x1: 50, y1: 0, x2: 50, y2: 100 }),
    horiz: k.s('line', { x1: 0, y1: 50, x2: 100, y2: 50 })
  };
  axis.appendChild(ax.diag); axis.appendChild(ax.vert); axis.appendChild(ax.horiz);
  var vars = k.vars();

  function mkTiles() {
    board.textContent = ''; tiles = [];
    board.style.setProperty('--n', n);
    for (var id = 0; id < n * n; id++) {
      var t = k.h('div', { class: 'p05-tile' }, k.h('div', { text: id + 1 }));
      t.style.setProperty('--sh', (8 + Math.floor(id / n) * (42 / (n - 1))) + '%');
      if (k.reduced) t.style.transition = 'none';
      board.appendChild(t); tiles.push(t);
    }
    board.appendChild(axis);
  }

  function build() {
    var g = [], f = [], R = RECIPE[recipe], track = 1;
    for (var r = 0; r < n; r++) { g.push([]); for (var c = 0; c < n; c++) g[r].push(r * n + c); }
    function where() { var w = []; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) w[g[r][c]] = [r, c]; return w; }
    function snap(note, hot, axisName, step) { f.push({ where: where(), hot: hot || [], axis: axisName || null, step: step || 'start', note: note }); }
    function swap(a, b) { var t = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = t; }
    function rowText(r) { return g[r].map(function (id) { return id + 1; }).join(' '); }
    function colText(c) { return g.map(function (row) { return row[c] + 1; }).join(' '); }
    snap('A ' + n + ' × ' + n + ' square. The shade of a tile shows which row it started in, and the ringed tile started at (0, 1). The goal is ' + R.name + ', without a second array.');
    R.ops.forEach(function (op, oi) {
      var stepName = 'move ' + (oi + 1) + ' of ' + R.ops.length;
      if (op === 'T' || op === 'Tfull') {
        snap(op === 'T'
          ? '<b>Transpose.</b> Mirror the square across the dashed diagonal: the tile at (r, c) trades places with the tile at (c, r). Tiles on the diagonal stay put.'
          : '<b>A transpose with a bug.</b> The inner loop starts at c = 0, not c = r + 1, so it meets every pair twice: once as (r, c) and once as (c, r).', [], 'diag', stepName + ': transpose');
        for (var r = 0; r < n; r++) for (var c = (op === 'T' ? r + 1 : 0); c < n; c++) {
          if (r === c) continue;
          var a = g[r][c] + 1, b = g[c][r] + 1;
          swap([r, c], [c, r]);
          snap(op === 'Tfull' && c < r
            ? 'r = ' + r + ', c = ' + c + ': swap (' + r + ', ' + c + ') with (' + c + ', ' + r + ') <b>again</b>. ' + a + ' and ' + b + ' go straight back to where they started.'
            : 'r = ' + r + ', c = ' + c + ': swap (' + r + ', ' + c + ') with (' + c + ', ' + r + '). The values <b>' + a + '</b> and <b>' + b + '</b> trade places across the diagonal.',
            [g[r][c], g[c][r]], 'diag', stepName + ': transpose');
        }
        if (op === 'T') snap('Transpose finished. Rows have become columns: the old top row now reads <b>' + colText(0) + '</b> down the left side. It took ' + n * (n - 1) / 2 + ' swaps, one for each pair above the diagonal.', [], 'diag', stepName + ': transpose');
      } else if (op === 'rows') {
        snap('<b>Reverse each row.</b> Mirror the square left to right across the dashed line: in every row, column c trades with column n−1−c.', [], 'vert', stepName + ': reverse rows');
        for (var r2 = 0; r2 < n; r2++) {
          var hot = [];
          for (var i = 0, j = n - 1; i < j; i++, j--) { swap([r2, i], [r2, j]); hot.push(g[r2][i], g[r2][j]); }
          snap('Row ' + r2 + ' reversed with two indexes that walk toward each other. It now reads <b>' + rowText(r2) + '</b>.' + (n % 2 ? ' The middle tile does not move.' : ''), hot, 'vert', stepName + ': reverse rows');
        }
      } else {
        snap('<b>Reverse each column.</b> Mirror the square top to bottom across the dashed line: in every column, row r trades with row n−1−r.', [], 'horiz', stepName + ': reverse columns');
        for (var c2 = 0; c2 < n; c2++) {
          var hot2 = [];
          for (var i2 = 0, j2 = n - 1; i2 < j2; i2++, j2--) { swap([i2, c2], [j2, c2]); hot2.push(g[i2][c2], g[j2][c2]); }
          snap('Column ' + c2 + ' reversed. Read from the top it is now <b>' + colText(c2) + '</b>.', hot2, 'horiz', stepName + ': reverse columns');
        }
      }
    });
    var at = where()[track], want = R.map(0, 1);
    snap(recipe === 'bug'
      ? 'After ' + n * (n - 1) + ' swaps the square is exactly as it started. Starting the inner loop at c = r + 1 touches each pair once and fixes it.'
      : 'Done: the square has made ' + R.name + '. The ringed tile went from (0, 1) to <b>(' + at[0] + ', ' + at[1] + ')</b>. The rule ' + R.rule + ' with n = ' + n + ' gives (' + want[0] + ', ' + want[1] + '): the same cell.', [], null, 'finished');
    return f;
  }
  function draw(fr) {
    tiles.forEach(function (t, id) {
      t.style.setProperty('--r', fr.where[id][0]); t.style.setProperty('--c', fr.where[id][1]);
      t.setAttribute('class', 'p05-tile' + (fr.hot.indexOf(id) >= 0 ? ' s-active' : '') + (id === 1 ? ' p05-track' : ''));
    });
    Object.keys(ax).forEach(function (name) { ax[name].setAttribute('class', fr.axis === name ? 'on' : ''); });
    vars.set({ step: fr.step, 'tile from (0, 1) is at': '(' + fr.where[1][0] + ', ' + fr.where[1][1] + ')' });
  }

  body.appendChild(k.tools(
    k.slider({ label: 'size n', name: 'Size n', min: 2, max: 5, value: n, width: 110, on: function (v) { n = v; mkTiles(); player.set(build()); },
      help: 'The board is n × n. The same two flips work at every size. With an odd n the centre tile never moves, because it lies on both mirrors.' }),
    p05Chips(k, [['cw', '90° clockwise'], ['ccw', '90° counter-clockwise'], ['half', '180°'], ['bug', 'transpose bug']], recipe, function (v) { recipe = v; player.set(build()); }, { name: 'Turn',
      help: 'Which two mirror flips run. <b>90° clockwise</b>: transpose, then reverse each row. <b>Counter-clockwise</b>: transpose, then reverse each column. <b>180°</b>: reverse rows and columns. <b>transpose bug</b> swaps every pair twice, so the board ends up unchanged.' })));
  body.appendChild(k.stage(board, k.h('div', { class: 'p05-cap', text: 'Darker tiles started in lower rows. Dashed line: the mirror in use.' })));
  body.appendChild(vars.el);
  mkTiles();
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 4. Set Matrix Zeroes: row 0 and column 0 as the notepad ---------- */
DSA.viz('p05-zeroes', function (body, k) {
  var R = 4, C = 5, mode = 'mark';
  var base = [[5, 2, 7, 3, 8], [4, 6, 1, 9, 1], [3, 8, 2, 5, 6], [7, 1, 4, 2, 9]];
  var zero = [[0, 0, 0, 1, 0], [0, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 0, 0, 0]];
  var heads = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(String(i)); return a; };
  var grid = k.grid({ rows: R, cols: C, rowHead: heads(R), colHead: heads(C), corner: 'r\\c' });
  var vars = k.vars();

  function start() { return base.map(function (row, r) { return row.map(function (v, c) { return zero[r][c] ? 0 : v; }); }); }
  function expected(m0) {
    var zr = {}, zc = {};
    m0.forEach(function (row, r) { row.forEach(function (v, c) { if (v === 0) { zr[r] = 1; zc[c] = 1; } }); });
    return m0.map(function (row, r) { return row.map(function (v, c) { return zr[r] || zc[c] ? 0 : v; }); });
  }
  function build() {
    var m = start(), m0 = start(), want = expected(m0), f = [], tag = m.map(function (row) { return row.map(function (v) { return v === 0 ? 'active' : null; }); });
    var zeroRow0 = null, zeroCol0 = null, nZero = 0;
    m0.forEach(function (row) { row.forEach(function (v) { if (v === 0) nZero++; }); });
    function snap(note, look, at) {
      f.push({ m: k.clone(m), tag: k.clone(tag), look: look || [], at: at || null, row0: zeroRow0, col0: zeroCol0, note: note });
    }
    var r, c;
    if (mode === 'naive') {
      var bad = 0;
      snap('The direct way: scan the grid, and the moment you read a 0, wipe its row and its column. The input has ' + nZero + ' zero' + (nZero === 1 ? '' : 's') + '.');
      for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
        if (m[r][c] !== 0) continue;
        var fresh = m0[r][c] !== 0, wrote = 0, wrong = 0;
        for (var i = 0; i < C; i++) if (m[r][i] !== 0) { m[r][i] = 0; wrote++; if (want[r][i] !== 0) { tag[r][i] = 'bad'; wrong++; } else tag[r][i] = 'done'; }
        for (var j = 0; j < R; j++) if (m[j][c] !== 0) { m[j][c] = 0; wrote++; if (want[j][c] !== 0) { tag[j][c] = 'bad'; wrong++; } else tag[j][c] = 'done'; }
        bad += wrong;
        snap('Read a 0 at (' + r + ', ' + c + '). ' + (fresh
          ? 'It was <b>not in the input</b>: an earlier step wrote it. The scan cannot tell the difference, so it wipes row ' + r + ' and column ' + c + ' as well' + (wrong ? ' and destroys ' + wrong + ' value' + (wrong === 1 ? '' : 's') + ' that should have survived.' : '.')
          : 'It is an input zero, so wiping row ' + r + ' and column ' + c + ' is correct. ' + wrote + ' cell' + (wrote === 1 ? '' : 's') + ' changed.'), [], [r, c]);
      }
      snap(nZero === 0 ? 'No zeros in the input, so nothing changes. Click a cell to add one.'
        : bad ? 'Finished, and <b>' + bad + ' cell' + (bad === 1 ? ' was' : 's were') + ' wiped by mistake</b>. Each zero the scan wrote became a new reason to wipe. Finding and wiping must be two separate passes.'
              : 'This input happened to survive, because every zero written lay behind the scan or in a line that was due to be wiped anyway. Move a zero to the top-left area and run it again.');
      return f;
    }
    snap('Row 0 and column 0 (dashed outline) will be used as a notepad: m[r][0] = 0 will mean "wipe row r", and m[0][c] = 0 will mean "wipe column c". Writing notes there destroys what those cells held, so first save what you need from them.');
    zeroRow0 = false; for (c = 0; c < C; c++) if (m[0][c] === 0) zeroRow0 = true;
    var lookRow = []; for (c = 0; c < C; c++) lookRow.push([0, c]);
    snap('Read row 0 before any note is written in it. It ' + (zeroRow0 ? 'contains a 0' : 'has no 0') + ', so <b>zeroRow0 = ' + zeroRow0 + '</b>. One boolean now remembers whether row 0 itself must be wiped.', lookRow);
    zeroCol0 = false; for (r = 0; r < R; r++) if (m[r][0] === 0) zeroCol0 = true;
    var lookCol = []; for (r = 0; r < R; r++) lookCol.push([r, 0]);
    snap('Read column 0 the same way. It ' + (zeroCol0 ? 'contains a 0' : 'has no 0') + ', so <b>zeroCol0 = ' + zeroCol0 + '</b>.', lookCol);
    var found = 0;
    for (r = 1; r < R; r++) for (c = 1; c < C; c++) if (m[r][c] === 0) {
      found++;
      m[r][0] = 0; m[0][c] = 0;
      if (!tag[r][0]) tag[r][0] = 'frontier';
      if (!tag[0][c]) tag[0][c] = 'frontier';
      snap('Scan the inside. (' + r + ', ' + c + ') is 0, so write two notes: <b>m[' + r + '][0] = 0</b> for its row and <b>m[0][' + c + '] = 0</b> for its column. No other cell is touched yet.', [], [r, c]);
    }
    if (!found) snap('Scan the inside (rows 1 to ' + (R - 1) + ', columns 1 to ' + (C - 1) + '). It holds no 0, so no notes are written.');
    for (r = 1; r < R; r++) {
      var n = 0, look = [[r, 0]];
      for (c = 1; c < C; c++) if (m[r][0] === 0 || m[0][c] === 0) { if (m[r][c] !== 0) { m[r][c] = 0; tag[r][c] = 'done'; n++; } look.push([0, c]); }
      snap('Apply the notes to row ' + r + '. ' + (m[r][0] === 0 ? 'Its own note m[' + r + '][0] is 0, so the whole row goes to 0.' : 'Its own note is not 0, so only cells under a 0 in row 0 are wiped.') + ' ' + n + ' cell' + (n === 1 ? '' : 's') + ' changed. The notepad itself is not touched yet, because later rows still read it.', look);
    }
    if (zeroRow0) { for (c = 0; c < C; c++) { if (m[0][c] !== 0) { m[0][c] = 0; } if (tag[0][c] !== 'active') tag[0][c] = 'done'; } }
    snap(zeroRow0 ? 'Now settle the notepad. zeroRow0 is true, so all of row 0 becomes 0.' : 'Now settle the notepad. zeroRow0 is false, so row 0 keeps its values. Any 0 written there as a note stays, and it is correct: that column held a zero.', lookRow);
    if (zeroCol0) { for (r = 0; r < R; r++) { if (m[r][0] !== 0) { m[r][0] = 0; } if (tag[r][0] !== 'active') tag[r][0] = 'done'; } }
    snap(zeroCol0 ? 'zeroCol0 is true, so all of column 0 becomes 0.' : 'zeroCol0 is false, so column 0 keeps its values, notes included.', lookCol);
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) if (tag[r][c] === 'frontier') tag[r][c] = 'done';
    var same = JSON.stringify(m) === JSON.stringify(want);
    snap('Finished. ' + (same ? 'The grid matches the answer you get with two extra sets' : 'The grid differs from the expected answer') + ', and the only extra memory was two booleans: O(1) space, O(m·n) time for a fixed number of passes over the grid.');
    return f;
  }
  function draw(fr) {
    var look = {};
    fr.look.forEach(function (p) { look[p[0] + ',' + p[1]] = 1; });
    grid.set({ v: fr.m, cls: function (r, c) {
      if (fr.at && fr.at[0] === r && fr.at[1] === c) return 'active';
      return fr.tag[r][c] || (look[r + ',' + c] ? 'compare' : null);
    } });
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
      grid.cells[r][c].classList.toggle('p05-mk', mode === 'mark' && (r === 0 || c === 0));
      grid.cells[r][c].classList.toggle('p05-pick', !!(fr.at && fr.at[0] === r && fr.at[1] === c));
    }
    vars.set(mode === 'mark' ? { zeroRow0: fr.row0 == null ? 'not read yet' : fr.row0, zeroCol0: fr.col0 == null ? 'not read yet' : fr.col0 } : { 'extra memory': 'none', 'passes': 1 });
  }
  grid.click = function (r, c) { zero[r][c] = zero[r][c] ? 0 : 1; player.set(build()); };
  body.appendChild(k.tools(
    p05Chips(k, [['mark', 'notes in row 0 and column 0'], ['naive', 'wipe while scanning']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Method',
      help: '<b>Notes in row 0 and column 0</b> first records which rows and columns to wipe, then wipes, so it needs no extra memory. <b>Wipe while scanning</b> zeroes cells straight away, and the scan later mistakes those new zeros for input zeros, so too much is wiped (red). Click a cell to add or remove a zero.' })));
  var stage = k.stage(grid.el); stage.classList.add('p05-click');
  body.appendChild(stage);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'a zero from the input'], ['frontier', 'a note written in the notepad'], ['compare', 'cells being read'], ['done', 'wiped, correctly'], ['bad', 'wiped by mistake']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1500 });
});

/* ---------- 5. Game of Life: draw, mark the next state in bit 1, shift ---------- */
DSA.viz('p05-life', function (body, k) {
  var R = 6, C = 8, b = [], phase = 'plain', gen = 0, picked = null, running = false, acc = 0, wrongNaive = 0;
  var grid = k.grid({ rows: R, cols: C });
  var note = k.h('div', { class: 'viz-note' }, k.h('div'));
  var vars = k.vars(), rnd = k.rng(5);
  var PAT = {
    glider: [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
    blinker: [[2, 2], [2, 3], [2, 4]],
    toad: [[2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [3, 4]],
    block: [[1, 1], [1, 2], [2, 1], [2, 2], [3, 5], [4, 5], [4, 6]]
  };
  var WORD = ['dead now, dead next', 'alive now, dead next', 'dead now, alive next', 'alive now, alive next'];
  function blank() { b = []; for (var r = 0; r < R; r++) { b.push([]); for (var c = 0; c < C; c++) b[r].push(0); } }
  function load(name) {
    blank();
    if (name === 'random') { for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) b[r][c] = rnd() < 0.36 ? 1 : 0; }
    else if (PAT[name]) PAT[name].forEach(function (p) { b[p[0]][p[1]] = 1; });
    phase = 'plain'; gen = 0; picked = null;
  }
  function liveAround(bd, r, c, mask) {
    var live = 0;
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      var nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < R && nc >= 0 && nc < C) live += mask ? (bd[nr][nc] & 1) : bd[nr][nc];
    }
    return live;
  }
  function rule(cur, live) { return (cur === 1 && (live === 2 || live === 3)) || (cur === 0 && live === 3) ? 1 : 0; }
  function mark() {
    /* what a careless in-place overwrite would produce from the same start */
    var naive = k.clone(b), r, c;
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) naive[r][c] = rule(naive[r][c], liveAround(naive, r, c, false));
    /* the real algorithm: pass 1 */
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) if (rule(b[r][c] & 1, liveAround(b, r, c, true))) b[r][c] |= 2;
    wrongNaive = 0;
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) if ((b[r][c] >> 1) !== naive[r][c]) wrongNaive++;
    phase = 'marked'; picked = null;
  }
  function commit() { for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) b[r][c] >>= 1; phase = 'plain'; gen++; picked = null; }
  function count(fn) { var n = 0; b.forEach(function (row) { row.forEach(function (v) { if (fn(v)) n++; }); }); return n; }

  function render(msg) {
    grid.set({ v: b, cls: function (r, c) {
      var v = b[r][c];
      if (phase === 'plain') return v ? 'active' : 'dim';
      return v === 3 ? 'done' : v === 2 ? 'frontier' : v === 1 ? 'bad' : 'dim';
    } });
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
      var near = picked && (r !== picked[0] || c !== picked[1]) && Math.abs(r - picked[0]) <= 1 && Math.abs(c - picked[1]) <= 1;
      grid.cells[r][c].classList.toggle('p05-nb', !!near);
      grid.cells[r][c].classList.toggle('p05-pick', !!(picked && r === picked[0] && c === picked[1]));
    }
    var o = { generation: gen, 'alive now': count(function (v) { return v & 1; }) };
    if (phase === 'marked') { o['alive next'] = count(function (v) { return v >> 1; }); o['cells a plain overwrite gets wrong'] = wrongNaive; }
    vars.set(o);
    stepBtn.innerHTML = phase === 'plain' ? 'Pass 1: mark' : 'Pass 2: shift';
    runBtn.innerHTML = running ? 'Pause' : 'Run';
    if (msg) note.firstChild.innerHTML = msg;
  }
  function step() {
    if (phase === 'plain') {
      mark();
      render('Pass 1 wrote the next state into <b>bit 1</b> of every cell and left bit 0 alone. Each cell now holds 0, 1, 2 or 3. Neighbours were counted with <code>&amp; 1</code>, so they saw only the old state. ' +
        (wrongNaive ? 'Overwriting each cell directly would have got <b>' + wrongNaive + '</b> cell' + (wrongNaive === 1 ? '' : 's') + ' wrong here.' : 'Click any cell to see how its number was decided.'));
    } else {
      commit();
      render('Pass 2 shifted every cell right by one bit (<code>&gt;&gt;= 1</code>). Bit 1 moved into bit 0, so the next state is now the current state, and the old one is gone. Generation ' + gen + '.');
    }
  }
  grid.click = function (r, c) {
    if (running) return;
    if (phase === 'plain') {
      b[r][c] ^= 1;
      return render('You made (' + r + ', ' + c + ') ' + (b[r][c] ? 'alive' : 'dead') + '. Draw a shape, then press <b>Pass 1: mark</b>.');
    }
    picked = [r, c];
    var v = b[r][c], cur = v & 1, live = liveAround(b, r, c, true);
    var why = cur ? (live === 2 || live === 3 ? 'a live cell with 2 or 3 live neighbours survives' : live < 2 ? 'a live cell with fewer than 2 live neighbours dies' : 'a live cell with more than 3 live neighbours dies')
                  : (live === 3 ? 'a dead cell with exactly 3 live neighbours is born' : 'a dead cell needs exactly 3 live neighbours to be born');
    render('Cell (' + r + ', ' + c + ') holds <b>' + v + '</b>, which is ' + (v >> 1) + '' + cur + ' in binary: ' + WORD[v] + '. Its ringed neighbours have <b>' + live + '</b> with bit 0 set, and ' + why + '.');
  };
  var stepBtn = k.button('Pass 1: mark', function () { running = false; step(); }, 'primary');
  k.explain('Pass 1 / Pass 2', 'Runs one pass. <b>Pass 1: mark</b> writes each cell\'s next state into bit 1 and leaves bit 0 alone, so neighbours still read the old state. The cells then show 0 to 3. <b>Pass 2: shift</b> moves bit 1 down into bit 0, and the new generation appears.', stepBtn);
  var runBtn = k.button('Run', function () { running = !running; acc = 0; render(running ? 'Running: both passes, about twice a second. Press Pause to draw again.' : 'Paused. Click cells to change them, or step one pass at a time.'); }, null,
    'Plays both passes about twice a second; press again to pause. Use it to see a glider walk across the board.');
  function preset(name, label) { return k.button(label, function () { running = false; load(name); render(name === 'clear' ? 'Empty board. Click cells to bring them to life.' : 'Loaded. Press <b>Pass 1: mark</b> to see the two-bit states, or Run.'); }); }
  var shapes = k.h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, preset('glider', 'Glider'), preset('blinker', 'Blinker'), preset('toad', 'Toad'));
  k.explain('Shapes', 'Loads a known pattern. A <b>glider</b> moves one cell diagonally every 4 generations. A <b>blinker</b> and a <b>toad</b> flip between two shapes. You can also click cells to draw your own.', shapes);
  body.appendChild(k.tools(stepBtn, runBtn, shapes, preset('random', 'Random'), preset('clear', 'Clear')));
  var stage = k.stage(grid.el); stage.classList.add('p05-click');
  body.appendChild(stage);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', '1 = alive (before pass 1)'], ['', '0 = 00: dead, stays dead'], ['bad', '1 = 01: alive, dies'], ['frontier', '2 = 10: dead, born'], ['done', '3 = 11: alive, survives']]));
  load('glider');
  render('A glider is drawn. Click cells to change the picture. Then press <b>Pass 1: mark</b> and look at the numbers before pressing <b>Pass 2: shift</b>.');
  k.loop(function (dt) {
    if (!running) return;
    acc += dt;
    if (acc < 520) return;
    acc = 0;
    if (phase === 'plain') mark();
    commit();
    if (count(function (v) { return v & 1; }) === 0) { running = false; render('Every cell has died, so the run stopped at generation ' + gen + '. Draw something new or pick a pattern.'); }
    else render('Running. Generation ' + gen + '.');
  });
});

/* ---------- 6. Staircase search in a row- and column-sorted grid ---------- */
DSA.viz('p05-stair', function (body, k) {
  var R = 5, C = 5, target = 14, corner = 'tr';
  var m = [[1, 4, 7, 11, 15], [2, 5, 8, 12, 19], [3, 6, 9, 16, 22], [10, 13, 14, 17, 24], [18, 21, 23, 26, 30]];
  var heads = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(String(i)); return a; };
  var grid = k.grid({ rows: R, cols: C, rowHead: heads(R), colHead: heads(C), corner: 'r\\c' });
  var vars = k.vars();

  function build() {
    var f = [], path = [], deadR = {}, deadC = {}, steps = 0;
    function snap(r, c, note, o) {
      o = o || {};
      f.push({ r: r, c: c, path: path.slice(), deadR: k.clone(deadR), deadC: k.clone(deadC), steps: steps, found: !!o.found, look: o.look || [], miss: !!o.miss, note: note });
    }
    var r, c, v;
    if (corner === 'tl') {
      v = m[0][0];
      snap(0, 0, 'Start at the top-left corner, <b>' + v + '</b>. It is the smallest value in its row and the smallest in its column.');
      if (v === target) snap(0, 0, v + ' is the target, so this search ends at once. Pick another target to see the problem with this corner.', { found: true });
      else if (v > target) snap(0, 0, v + ' is bigger than ' + target + ' and nothing in the grid is smaller than this corner, so ' + target + ' is not here. That is the only case this corner can settle.', { miss: true });
      else snap(0, 0, v + ' is smaller than ' + target + '. Moving right gives ' + m[0][1] + ' and moving down gives ' + m[1][0] + ': <b>both are bigger</b>. The target could be either way, so no row or column can be thrown out.', { look: [[0, 1], [1, 0]] });
      snap(0, 0, 'A useful corner needs one direction that grows and one that shrinks. Top-right and bottom-left have that. Top-left and bottom-right do not.', { look: v < target ? [[0, 1], [1, 0]] : [], found: v === target, miss: v > target });
      return f;
    }
    var tr = corner === 'tr';
    r = tr ? 0 : R - 1; c = tr ? C - 1 : 0;
    snap(r, c, 'Start at the ' + (tr ? 'top-right' : 'bottom-left') + ' corner, <b>' + m[r][c] + '</b>. ' +
      (tr ? 'It is the biggest value in its row and the smallest in its column.' : 'It is the smallest value in its row and the biggest in its column.') + ' Looking for ' + target + '.');
    while (r >= 0 && r < R && c >= 0 && c < C) {
      v = m[r][c]; path.push([r, c]);
      if (v === target) { snap(r, c, '<b>' + v + '</b> is the target. Found after ' + steps + ' move' + (steps === 1 ? '' : 's') + ', looking at ' + path.length + ' of the ' + R * C + ' cells.', { found: true }); return f; }
      steps++;
      if (v > target) {
        if (tr) { deadC[c] = 1; snap(r, c, v + ' is bigger than ' + target + '. Every cell below it in column ' + c + ' is bigger still, so <b>column ' + c + ' is ruled out</b>. Step left.'); c--; }
        else { deadR[r] = 1; snap(r, c, v + ' is bigger than ' + target + '. Every cell to its right in row ' + r + ' is bigger still, so <b>row ' + r + ' is ruled out</b>. Step up.'); r--; }
      } else {
        if (tr) { deadR[r] = 1; snap(r, c, v + ' is smaller than ' + target + '. Every cell to its left in row ' + r + ' is smaller still, so <b>row ' + r + ' is ruled out</b>. Step down.'); r++; }
        else { deadC[c] = 1; snap(r, c, v + ' is smaller than ' + target + '. Every cell above it in column ' + c + ' is smaller still, so <b>column ' + c + ' is ruled out</b>. Step right.'); c++; }
      }
    }
    snap(-1, -1, 'The walk stepped off the grid, so every row or every column has been ruled out. <b>' + target + ' is not in the grid</b>. That took ' + steps + ' moves. The most it can ever take is rows + columns = ' + (R + C) + '.', { miss: true });
    return f;
  }
  function draw(fr) {
    var on = {}, look = {};
    fr.path.forEach(function (p) { on[p[0] + ',' + p[1]] = 1; });
    fr.look.forEach(function (p) { look[p[0] + ',' + p[1]] = 1; });
    grid.set({ v: m, cls: function (r, c) {
      var key = r + ',' + c;
      if (r === fr.r && c === fr.c) return fr.found ? 'done' : fr.miss ? 'bad' : 'active';
      if (look[key]) return 'compare';
      if (on[key]) return 'frontier';
      return fr.deadR[r] || fr.deadC[c] ? 'dim' : null;
    } });
    vars.set({ target: target, r: fr.r < 0 || fr.r >= R ? 'off the grid' : fr.r, c: fr.c < 0 || fr.c >= C ? 'off the grid' : fr.c, moves: fr.steps, 'most moves possible': R + C });
  }
  var inT = k.input({ label: 'target (0-99)', name: 'Target', value: String(target), width: 110, on: function (v) {
    var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 1 }); inT.bad(!a); if (a) { target = a[0]; player.set(build()); }
  }, help: 'The value to find (or click a cell). Each comparison rules out a whole row or a whole column, so the search takes at most rows + columns moves. Type a value that is not in the grid and the walk leaves the grid.' });
  grid.click = function (r, c) { target = m[r][c]; inT.input.value = target; inT.bad(false); player.set(build()); };
  body.appendChild(k.tools(inT,
    p05Chips(k, [['tr', 'start top-right'], ['bl', 'start bottom-left'], ['tl', 'start top-left']], corner, function (v) { corner = v; player.set(build()); }, { name: 'Start corner',
      help: 'Where the search begins. From <b>top-right</b> or <b>bottom-left</b>, one direction makes values smaller and the other makes them bigger, so every comparison tells you which way to go. From <b>top-left</b> both moves make values bigger, so when the value is too small you cannot tell which way to go.' })));
  var stage = k.stage(grid.el); stage.classList.add('p05-click');
  body.appendChild(stage);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'cell being compared'], ['frontier', 'the staircase so far'], ['', 'faded: ruled out'], ['done', 'found'], ['bad', 'not in the grid']]));
  var player = k.player({ frames: build(), draw: draw, interval: 1300 });
});

/* ---------- 7. Memory layout: rows as separate objects, cache lines, miss counter ---------- */
DSA.viz('p05-memory', function (body, k) {
  var R = 6, C = 8, L = 4, cap = 2, layout = 'rows', order = 'row';   /* L: a cache line holds 4 ints in this model */
  var svg = k.s('svg', { class: 'p05-mem', viewBox: '0 0 440 256', role: 'img', 'aria-label': 'matrix cells grouped into cache lines' });
  var vars = k.vars(), cellEl = [], lineEl = {};

  function lineOf(r, c) { return layout === 'rows' ? r * 100 + Math.floor(c / L) : Math.floor((r * C + c) / L); }
  function lineName(id) {
    if (layout === 'rows') { var r = Math.floor(id / 100), a = (id % 100) * L; return 'm[' + r + '][' + a + '..' + Math.min(C - 1, a + L - 1) + ']'; }
    return 'a[' + id * L + '..' + Math.min(R * C - 1, id * L + L - 1) + ']';
  }
  function cellName(r, c) { return layout === 'rows' ? 'm[' + r + '][' + c + ']' : 'a[' + r + ' × ' + C + ' + ' + c + '] = a[' + (r * C + c) + ']'; }

  function mk() {
    svg.textContent = ''; cellEl = []; lineEl = {};
    var two = layout === 'rows', cw = 44, X0 = two ? 82 : 44, pitch = two ? 40 : 32, Y0 = two ? 12 : 36;
    var gL = k.s('g'), gC = k.s('g');
    if (two) for (var rr = 0; rr < R; rr++) {
      svg.appendChild(k.s('g', { class: 'p05-ref' },
        k.s('rect', { x: 4, y: Y0 + rr * pitch, width: 50, height: 28, rx: 7 }),
        k.s('text', { x: 29, y: Y0 + rr * pitch + 14, text: 'm[' + rr + ']' })));
      svg.appendChild(k.s('path', { class: 'g-edge', d: 'M54,' + (Y0 + rr * pitch + 14) + ' H' + (X0 - 6) }));
      svg.appendChild(k.s('path', { class: 'g-arrow', d: 'M' + (X0 - 2) + ',' + (Y0 + rr * pitch + 14) + ' l-8,-4.5 v9 z' }));
    }
    svg.appendChild(gL); svg.appendChild(gC);
    for (var r = 0; r < R; r++) {
      var c = 0;
      while (c < C) {
        var id = lineOf(r, c), c2 = c;
        while (c2 + 1 < C && lineOf(r, c2 + 1) === id) c2++;
        var rect = k.s('rect', { class: 'p05-cl', x: X0 + c * cw + 1.5, y: Y0 + r * pitch - 3, width: (c2 - c + 1) * cw - 3, height: 34, rx: 9 });
        gL.appendChild(rect); (lineEl[id] = lineEl[id] || []).push(rect);
        c = c2 + 1;
      }
      for (c = 0; c < C; c++) {
        var g = k.s('g', { class: 'g-node' },
          k.s('rect', { x: X0 + c * cw + 5, y: Y0 + r * pitch + 1, width: cw - 10, height: 26, rx: 6 }),
          k.s('text', { x: X0 + c * cw + cw / 2, y: Y0 + r * pitch + 14, text: two ? r + ',' + c : r * C + c }));
        gC.appendChild(g); cellEl.push(g);
      }
    }
  }

  function run(ord, record) {
    var cache = [], seen = [], hits = 0, misses = 0, f = [];
    for (var i = 0; i < R * C; i++) seen.push(0);
    function touch(r, c) {
      var id = lineOf(r, c), at = cache.indexOf(id), msg;
      if (at >= 0) {
        cache.splice(at, 1); cache.push(id); hits++; seen[r * C + c] = 1;
        msg = '<b>Hit.</b> ' + cellName(r, c) + ' is in the line ' + lineName(id) + ', which is already in the cache. No trip to main memory.';
      } else {
        var out = null;
        if (cache.length >= cap) out = cache.shift();
        cache.push(id); misses++; seen[r * C + c] = 2;
        msg = '<b>Miss.</b> ' + cellName(r, c) + ' is not in the cache, so its whole line ' + lineName(id) + ' is fetched from main memory.' +
          (out != null ? ' The cache was full, so the line used longest ago, ' + lineName(out) + ', is dropped.' : '');
      }
      if (record) f.push({ r: r, c: c, seen: seen.slice(), cache: cache.slice(), hits: hits, misses: misses, note: msg });
    }
    var r, c;
    if (ord === 'row') { for (r = 0; r < R; r++) for (c = 0; c < C; c++) touch(r, c); }
    else { for (c = 0; c < C; c++) for (r = 0; r < R; r++) touch(r, c); }
    return record ? f : misses;
  }
  function build() {
    var zero = []; for (var i = 0; i < R * C; i++) zero.push(0);
    var intro = { r: -1, c: -1, seen: zero, cache: [], hits: 0, misses: 0,
      note: (layout === 'rows'
        ? 'A Java <code>int[' + R + '][' + C + ']</code>: one array of ' + R + ' references, each pointing to its own row object somewhere on the heap.'
        : 'The same ' + R * C + ' numbers as one <code>int[' + R * C + ']</code>: a single object, with row 1 starting right after row 0.') +
        ' Outlines group cells into cache lines of ' + L + '. This toy cache holds ' + cap + ' line' + (cap === 1 ? '' : 's') + '. A real one holds thousands of 64-byte lines, 16 ints each.' };
    var f = [intro].concat(run(order, true));
    var last = f[f.length - 1], other = run(order === 'row' ? 'col' : 'row', false);
    f.push({ r: -1, c: -1, seen: last.seen, cache: last.cache, hits: last.hits, misses: last.misses,
      note: (order === 'row' ? 'Row by row' : 'Column by column') + ': <b>' + last.misses + ' misses</b> in ' + R * C + ' reads (' + Math.round(last.misses / (R * C) * 100) + '%). ' +
        'With the same settings, going ' + (order === 'row' ? 'column by column' : 'row by row') + ' misses ' + other + ' times. ' +
        (last.misses === other ? 'They tie here because the cache is big enough to keep one line from every row. Shrink it and try again.'
          : 'Both loops do ' + R * C + ' reads, so Big-O calls them equal. The hardware does not.') });
    return f;
  }
  function draw(fr) {
    cellEl.forEach(function (g, i) {
      var r = Math.floor(i / C), c = i % C, st = fr.seen[i] === 2 ? 's-bad' : fr.seen[i] === 1 ? 's-done' : '';
      g.setAttribute('class', 'g-node ' + st + (r === fr.r && c === fr.c ? ' p05-cur' : ''));
    });
    Object.keys(lineEl).forEach(function (id) {
      var on = fr.cache.indexOf(+id) >= 0;
      lineEl[id].forEach(function (el) { el.setAttribute('class', 'p05-cl' + (on ? ' on' : '')); });
    });
    var n = fr.hits + fr.misses;
    vars.set({ reads: n + ' / ' + R * C, hits: fr.hits, misses: fr.misses, 'miss rate': n ? Math.round(fr.misses / n * 100) + '%' : '0%',
      'heap objects': layout === 'rows' ? R + 1 : 1, 'memory reads per access': layout === 'rows' ? '2 (row reference, then the int)' : '1' });
  }
  function redo() { mk(); player.set(build()); }
  body.appendChild(k.tools(
    p05Chips(k, [['rows', 'int[6][8]: array of rows'], ['flat', 'int[48]: one flat array']], layout, function (v) { layout = v; redo(); }, { name: 'Storage',
      help: '<b>int[6][8]</b> in Java is 6 separate row arrays plus an array that points to them, so each read first follows a row reference. <b>int[48]</b> is one block, with cell (r, c) at r × 8 + c. Row by row, the miss counts come out about the same; the flat array saves the extra pointer read.' }),
    p05Chips(k, [['row', 'row by row'], ['col', 'column by column']], order, function (v) { order = v; redo(); }, { name: 'Loop order',
      help: 'Which index the inner loop moves. <b>Row by row</b> reads neighbours in memory, so one miss loads a line and the next 3 reads hit. <b>Column by column</b> jumps to another row every read, so almost every read misses while the cache is small.' })));
  body.appendChild(k.tools(
    k.slider({ label: 'lines the cache holds', name: 'Cache size', min: 1, max: 8, value: cap, width: 140, on: function (v) { cap = v; redo(); },
      help: 'How many cache lines fit at once (each holds 4 ints). Column by column needs one line from each of the 6 rows. Raise it to 6 or more and those lines stay loaded, so column order catches up with row order.' })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['done', 'read: cache hit'], ['bad', 'read: cache miss'], ['frontier', 'line now in the cache']]));
  mk();
  var player = k.player({ frames: build(), draw: draw, interval: 330 });
});
