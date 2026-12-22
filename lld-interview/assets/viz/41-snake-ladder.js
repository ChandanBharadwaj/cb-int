/* Widgets for pages/41-snake-ladder.html
   p41-classes   the class diagram (k.classDiagram): the lean design, or the over-built one with classes that have
                 no behaviour; tap a class for its job
   p41-config    board configuration checker (custom HTML board): pick or type a configuration, see the board and
                 every problem the builder reports
   p41-board     a playable game (custom HTML board + SVG snakes and ladders): Asha and Ben, random seeded dice or
                 a fixed list, three end rules, the "6 again" rule; wrong-turn and game-over rolls are refused
   p41-sim       a Monte Carlo histogram of game length on the sample board, with the exact expected value from
                 the Markov chain for each end rule
   p41-flows     three flows as sequence diagrams: a ladder turn, a wrong-turn roll refused, two clients racing
   p41-states    the game lifecycle (k.stateMachine + k.stateButtons): NOT_STARTED, IN_PROGRESS, FINISHED
   p41-ext       the class diagram with "what changes?" for six extensions
   P41 is a small JavaScript copy of the design in code/41-snake-ladder (same rules, same messages, with -> drawn
   as an arrow). Its random dice use their own seeded generator, so its games differ from the Java run's. */

(function () {
  if (document.getElementById('p41-style')) return;
  var st = document.createElement('style');
  st.id = 'p41-style';
  st.textContent =
    '.p41-wrap{position:relative;width:100%;max-width:460px;margin:4px auto}' +
    '.p41-small{max-width:300px}' +
    '.p41-bd{display:grid;width:100%;aspect-ratio:1;border:2px solid var(--border-strong);border-radius:8px;overflow:hidden;background:var(--bg-card)}' +
    '.p41-c{position:relative;border-right:1px solid var(--border);border-bottom:1px solid var(--border);min-width:0;min-height:0}' +
    '.p41-c.alt{background:color-mix(in srgb,var(--border) 38%,var(--bg-card))}' +
    '.p41-c span{position:absolute;left:1px;top:1px;z-index:2;padding:1px 2px;border-radius:3px;background:color-mix(in srgb,var(--bg-card) 72%,transparent);font:600 10.5px/1 var(--mono);color:var(--text-soft)}' +
    '.p41-small .p41-c span{font-size:9.5px}' +
    '.p41-c.foot{background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card))}' +
    '.p41-c.head{background:color-mix(in srgb,var(--v-bad) 20%,var(--bg-card))}' +
    '.p41-c.goal{background:color-mix(in srgb,var(--v-active) 22%,var(--bg-card))}' +
    '.p41-c.goal span{color:var(--text)}' +
    '.p41-c.hot{box-shadow:inset 0 0 0 3px var(--v-compare)}' +
    '.p41-ov{position:absolute;z-index:1;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible}' +
    '.p41-ld{stroke:var(--v-done);fill:none;stroke-linecap:round}' +
    '.p41-sn{stroke:var(--v-bad);fill:none;stroke-linecap:round;stroke-linejoin:round;opacity:.88}' +
    '.p41-snh{fill:var(--v-bad)}' +
    '.p41-jump.hot .p41-ld,.p41-jump.hot .p41-sn{opacity:1;filter:drop-shadow(0 0 1.5px var(--text))}' +
    '.p41-jump.bad .p41-ld,.p41-jump.bad .p41-sn{stroke:var(--v-compare);stroke-dasharray:2 1.6;opacity:1}' +
    '.p41-jump.bad .p41-snh{fill:var(--v-compare)}' +
    '.p41-tok{position:absolute;z-index:3;width:calc(var(--cw) * .5);height:calc(var(--cw) * .5);border-radius:50%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;font:800 12px var(--mono);border:2px solid var(--bg-card);box-shadow:0 1px 3px #0006;transition:left .4s ease,top .4s ease,opacity .3s}' +
    '.p41-tok.a{background:var(--v-active);color:var(--v-active-ink)}' +
    '.p41-tok.b{background:var(--v-compare);color:var(--v-compare-ink)}' +
    '.p41-tok.off{opacity:0}' +
    '.p41-tok.turn{box-shadow:0 0 0 3px var(--text),0 1px 3px #0006}' +
    '.p41-list{list-style:none;margin:4px 0;padding:0}' +
    '.p41-list li{border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13.5px}' +
    '.p41-list li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p41-list li.s-done{border-left-color:var(--v-done)}' +
    '.p41-list li.s-bad{border-left-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 9%,var(--bg-card))}' +
    '.p41-list li.s-dim{opacity:.55}' +
    '.p41-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:6px 2px 2px}' +
    '.p41-wide input{font-family:var(--mono)}' +
    '.p41-hist .bar{fill:color-mix(in srgb,var(--v-active) 70%,var(--bg-card))}' +
    '.p41-hist .over{fill:color-mix(in srgb,var(--v-compare) 80%,var(--bg-card))}' +
    '.p41-hist .axis{stroke:var(--border-strong);stroke-width:1}' +
    '.p41-hist .tick{fill:var(--text-soft);font:13px var(--mono)}' +
    '.p41-hist .mean{stroke:var(--v-bad);stroke-width:2.5;stroke-dasharray:6 4}' +
    '.p41-hist .exact{stroke:var(--v-done);stroke-width:2.5}' +
    '.p41-key{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--text-soft);margin:2px 0}' +
    '.p41-key i{display:inline-block;width:18px;height:0;border-top:3px solid;vertical-align:middle;margin-right:5px}';
  document.head.appendChild(st);
})();

function p41Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p41Arrow(t) { return String(t).replace(/->/g, '\u2192'); }

/* ================= the design, in JavaScript (same rules as SnakeLadder.java) ================= */
var P41 = (function () {
  var SAMPLE = 'ladder 4 14; ladder 9 31; ladder 21 42; ladder 28 84; ladder 51 67; ladder 71 91; ladder 80 99; ' +
    'snake 17 7; snake 54 34; snake 62 19; snake 87 24; snake 93 73; snake 95 75; snake 98 79';
  function jname(j) { return (j.to > j.from ? 'ladder ' : 'snake ') + j.from + '->' + j.to; }

  /* Board.parse + Builder.problems: same checks and messages as the Java builder */
  function parse(text) {
    var size = 100, list = [], early = [];
    String(text).split(/[;\n]/).forEach(function (raw) {
      var line = raw.trim(); if (!line) return;
      var w = line.split(/\s+/), num = w.slice(1).every(function (x) { return /^-?\d+$/.test(x); });
      if (w[0] === 'size' && w.length === 2) { if (!num) { early.push('cannot read "' + line + '": not a number'); return; } size = +w[1]; }
      else if ((w[0] === 'snake' || w[0] === 'ladder') && w.length === 3) {
        if (!num) { early.push('cannot read "' + line + '": not a number'); return; }
        var a = +w[1], b = +w[2];
        if (w[0] === 'snake' && b >= a) early.push('snake ' + a + '->' + b + ' must go down');
        if (w[0] === 'ladder' && b <= a) early.push('ladder ' + a + '->' + b + ' must go up');
        list.push({ from: a, to: b, said: w[0] });
      } else early.push('cannot read "' + line + '"');
    });
    var out = early.slice(), byFrom = {}, bad = {};
    if (size < 10) out.push('size ' + size + ' is too small: at least 10 cells');
    list.forEach(function (j, i) {
      [j.from, j.to].forEach(function (e) {
        if (e < 2 || e > size - 1) { out.push(jname(j) + ': ' + e + ' is not allowed (both ends must be on cells 2 to ' + (size - 1) + ')'); bad[i] = 1; }
      });
      if ((j.said === 'snake') !== (j.to < j.from)) bad[i] = 1;
      if (byFrom[j.from]) { out.push('cell ' + j.from + ' has two jumps: ' + jname(byFrom[j.from]) + ' and ' + jname(j)); bad[i] = 1; }
      else byFrom[j.from] = j;
    });
    list.forEach(function (j, i) {
      var nx = byFrom[j.to];
      if (nx && nx !== j) { out.push(jname(j) + ' ends where ' + jname(nx) + ' starts: chains are not allowed'); bad[i] = 1; }
    });
    var map = {};
    list.forEach(function (j) { map[j.from] = j; });
    return { size: size, jumps: list, bad: bad, problems: out, map: map };
  }

  var RULES = {
    exact: function (p, r, n) { return p + r > n ? p : p + r; },
    bounce: function (p, r, n) { var t = p + r; return t > n ? Math.max(0, 2 * n - t) : t; },
    over: function (p, r, n) { return Math.min(n, p + r); }
  };

  /* exact expected rolls for one player (Markov chain, Gauss-Seidel), as expectedTurns in the Java file */
  function expected(board, rule) {
    var n = board.size, e = new Float64Array(n + 1), land = RULES[rule];
    for (var it = 0; it < 200000; it++) {
      var diff = 0;
      for (var c = n - 1; c >= 0; c--) {
        if (board.map[c]) continue;
        var s = 0;
        for (var r = 1; r <= 6; r++) { var l = land(c, r, n), j = board.map[l]; s += e[j ? j.to : l]; }
        var v = 1 + s / 6; diff = Math.max(diff, Math.abs(v - e[c])); e[c] = v;
      }
      if (diff < 1e-12) break;
    }
    return e[0];
  }

  function rng(seed) { // the kit's seeded generator (mulberry32)
    var t = seed >>> 0;
    return function () { t += 0x6D2B79F5; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function RandomDice(seed) { var g = rng(seed); return { roll: function () { return 1 + Math.floor(g() * 6); }, max: 6, kind: 'random' }; }
  function FixedDice(list) { var i = 0; return { roll: function () { var r = list[i]; i = (i + 1) % list.length; return r; }, max: 6, kind: 'fixed', list: list, next: function () { return i; } }; }

  function moveText(m) {
    if (m.forfeited) return m.player + ' rolled ' + m.roll + ': third 6 in a row, turn lost';
    var s = m.player + ' rolled ' + m.roll + ': ' + m.from + ' -> ' + m.landed;
    if (m.landed === m.from) s = m.player + ' rolled ' + m.roll + ': stays on ' + m.from + ' (past the end)';
    if (m.jump) s += (m.jump.to > m.jump.from ? ', ladder up to ' : ', snake down to ') + m.to;
    if (m.won) s += ', wins';
    else if (m.extra) s += ', rolls again';
    return s;
  }

  function Game(board, dice, rules, players) {
    this.board = board; this.dice = dice; this.rules = rules;
    this.queue = players.slice(); this.pos = {}; var self = this;
    players.forEach(function (p) { self.pos[p] = 0; });
    this.ranking = []; this.history = []; this.status = 'IN_PROGRESS'; this.sixes = 0;
  }
  Game.prototype.roll = function (p) {
    if (this.status === 'FINISHED') return { ok: false, reason: 'the game is over: ' + this.ranking[0] + ' won' };
    if (p !== this.queue[0]) return { ok: false, reason: 'not your turn: ' + this.queue[0] + ' rolls next' };
    var r = this.dice.roll(), from = this.pos[p], six = r === this.dice.max, m;
    this.sixes = six ? this.sixes + 1 : 0;
    if (this.rules.sixAgain && this.sixes >= 3) {
      this.sixes = 0; this.queue.push(this.queue.shift());
      m = { player: p, roll: r, from: from, landed: from, to: from, forfeited: true };
    } else {
      var landed = RULES[this.rules.end](from, r, this.board.size), j = this.board.map[landed] || null, to = j ? j.to : landed;
      this.pos[p] = to;
      var won = to === this.board.size, again = !won && this.rules.sixAgain && six;
      if (won) { this.ranking.push(p); this.queue.shift(); this.status = 'FINISHED'; }
      else if (!again) { this.sixes = 0; this.queue.push(this.queue.shift()); }
      m = { player: p, roll: r, from: from, landed: landed, jump: j, to: to, extra: again, won: won };
    }
    this.history.push(m);
    return { ok: true, reason: moveText(m), move: m };
  };

  return { SAMPLE: SAMPLE, parse: parse, RULES: RULES, expected: expected, rng: rng, RandomDice: RandomDice, FixedDice: FixedDice, Game: Game };
})();

/* ================= the board picture: HTML cells, an SVG layer for snakes and ladders, HTML tokens ================= */
function p41BoardView(k, small) {
  var wrap = k.h('div', { class: 'p41-wrap' + (small ? ' p41-small' : '') });
  var grid = k.h('div', { class: 'p41-bd' });
  var svg = k.s('svg', { class: 'p41-ov', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  wrap.appendChild(grid); wrap.appendChild(svg);
  var toks = {}, side = 0, cells = {};
  function xy(c) { // centre of cell c in units of 10 per cell; row 0 is the bottom row; odd rows run right to left
    var r = Math.floor((c - 1) / side), col = (c - 1) % side;
    if (r % 2 === 1) col = side - 1 - col;
    return { x: (col + 0.5) * 10, y: (side - 1 - r + 0.5) * 10, col: col, row: side - 1 - r };
  }
  function ladder(g, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = -uy * 1.7, ny = ux * 1.7;
    var x0 = a.x + ux * 1.5, y0 = a.y + uy * 1.5, x1 = b.x - ux * 1.5, y1 = b.y - uy * 1.5;
    var p = 'M' + (x0 + nx) + ',' + (y0 + ny) + 'L' + (x1 + nx) + ',' + (y1 + ny) + 'M' + (x0 - nx) + ',' + (y0 - ny) + 'L' + (x1 - nx) + ',' + (y1 - ny);
    var len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(len / 3.4));
    for (var i = 1; i < n; i++) { var t = i / n, cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t; p += 'M' + (cx + nx) + ',' + (cy + ny) + 'L' + (cx - nx) + ',' + (cy - ny); }
    g.appendChild(k.s('path', { class: 'p41-ld', d: p, 'stroke-width': 0.9 }));
  }
  function snake(g, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, waves = Math.max(1, Math.round(d / 16)), p = '';
    for (var i = 0; i <= 40; i++) {
      var t = i / 40, amp = 2.6 * Math.sin(Math.PI * t) + 0.2, w = Math.sin(t * Math.PI * 2 * waves) * amp;
      p += (i ? 'L' : 'M') + (a.x + dx * t + nx * w).toFixed(2) + ',' + (a.y + dy * t + ny * w).toFixed(2);
    }
    g.appendChild(k.s('path', { class: 'p41-sn', d: p, 'stroke-width': 2.1 }));
    g.appendChild(k.s('circle', { class: 'p41-snh', cx: a.x, cy: a.y, r: 2.3 }));
  }
  function build(n) {
    side = n; grid.textContent = ''; cells = {};
    grid.style.gridTemplateColumns = 'repeat(' + n + ',minmax(0,1fr))';
    svg.setAttribute('viewBox', '0 0 ' + n * 10 + ' ' + n * 10);
    wrap.style.setProperty('--cw', (100 / n) + '%');
    var order = [];
    for (var row = 0; row < n; row++) for (var col = 0; col < n; col++) order.push(null);
    for (var c = 1; c <= n * n; c++) { var p = xy(c); order[p.row * n + p.col] = c; }
    order.forEach(function (c) {
      var p = xy(c), el = k.h('div', { class: 'p41-c' + ((p.row + p.col) % 2 ? ' alt' : '') }, k.h('span', { text: c }));
      cells[c] = el; grid.appendChild(el);
    });
  }
  function token(id, label) {
    if (!toks[id]) { toks[id] = k.h('div', { class: 'p41-tok ' + id, text: label }); wrap.appendChild(toks[id]); }
    return toks[id];
  }
  return {
    el: wrap,
    /* st: { size, jumps, bad: {index: 1}, hot: jump, hotCells: [..], tokens: [{ id, label, at, turn }] } */
    draw: function (st) {
      var n = Math.round(Math.sqrt(st.size));
      if (n !== side) build(n);
      Object.keys(cells).forEach(function (c) {
        cells[c].className = 'p41-c' + (((xy(+c).row + xy(+c).col) % 2) ? ' alt' : '') + (+c === n * n ? ' goal' : '');
      });
      svg.textContent = '';
      (st.jumps || []).forEach(function (j, i) {
        if (j.from < 1 || j.from > n * n || j.to < 1 || j.to > n * n || j.from === j.to) return;
        var g = k.s('g', { class: 'p41-jump' + (st.hot === j ? ' hot' : '') + (st.bad && st.bad[i] ? ' bad' : '') });
        if (j.to > j.from) { ladder(g, xy(j.from), xy(j.to)); if (cells[j.from]) cells[j.from].classList.add('foot'); }
        else { snake(g, xy(j.from), xy(j.to)); if (cells[j.from]) cells[j.from].classList.add('head'); }
        svg.appendChild(g);
      });
      (st.hotCells || []).forEach(function (c) { if (cells[c]) cells[c].classList.add('hot'); });
      var seen = {};
      (st.tokens || []).forEach(function (t, i) {
        var el = token(t.id, t.label);
        el.classList.toggle('off', !t.at);
        el.classList.toggle('turn', !!t.turn);
        var c = t.at || 1, p = xy(c), dup = seen[c] ? 1 : 0; seen[c] = 1;
        var off = (st.tokens.filter(function (u) { return (u.at || 1) === c && u.at; }).length > 1) ? (dup ? 2.4 : -2.4) : 0;
        el.style.left = ((p.x + off) / (n * 10) * 100) + '%';
        el.style.top = ((p.y + (off ? 1.2 : 0.6)) / (n * 10) * 100) + '%';
      });
    }
  };
}

/* ================= the class diagram: lean, or over-built ================= */
var P41_POS = {
  Player: [70, 40], Status: [220, 40], Move: [372, 40],
  Board: [70, 150], Game: [220, 150], Rules: [370, 150],
  Jump: [65, 265], Dice: [220, 265], EndRule: [375, 265],
  RandomDice: [150, 375], FixedDice: [320, 375],
  Effect: [70, 485], Team: [215, 485], Session: [360, 485], Listener: [360, 590]
};
function p41Cls(id, name, kind, fields, methods) { var p = P41_POS[id]; return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] }; }
function p41Classes() {
  return [
    p41Cls('Player', 'Player', 'record', ['name']),
    p41Cls('Status', 'Status', 'enum', ['NOT_STARTED, …']),
    p41Cls('Move', 'Move', 'record', ['roll, from, to', 'jump, won']),
    p41Cls('Board', 'Board', null, ['size', 'jumps: Map'], ['+ jumpAt(cell)']),
    p41Cls('Game', 'Game', null, ['queue, pos', 'status'], ['+ start()', '+ roll(p)']),
    p41Cls('Rules', 'Rules', 'record', ['end: EndRule', 'sixAgain']),
    p41Cls('Jump', 'Jump', 'record', ['from, to']),
    p41Cls('Dice', 'Dice', 'interface', null, ['+ roll(): int']),
    p41Cls('EndRule', 'EndRule', 'enum', ['EXACT, BOUNCE…'], ['+ land(p, r, n)']),
    p41Cls('RandomDice', 'RandomDice', null, ['rnd: Random']),
    p41Cls('FixedDice', 'FixedDice', null, ['rolls: int[]'])
  ];
}
function p41Rels() {
  return [
    { from: 'Game', to: 'Player', type: 'association', toMult: '2..*' },
    { from: 'Game', to: 'Status', type: 'association', directed: true },
    { from: 'Game', to: 'Move', type: 'composition', toMult: '*' },
    { from: 'Game', to: 'Board', type: 'association', directed: true },
    { from: 'Game', to: 'Rules', type: 'association', directed: true },
    { from: 'Game', to: 'Dice', type: 'association', directed: true },
    { from: 'Board', to: 'Jump', type: 'composition', toMult: '*' },
    { from: 'Rules', to: 'EndRule', type: 'association', directed: true },
    { from: 'RandomDice', to: 'Dice', type: 'implements' },
    { from: 'FixedDice', to: 'Dice', type: 'implements' }
  ];
}
var P41_ROLE = {
  Player: ['Player', 'A name, nothing more. Where the token stands is part of the game, not of the person, so the position lives in <b>Game</b>. The same player could sit in two games.', ['Game']],
  Status: ['Status', 'NOT_STARTED, IN_PROGRESS or FINISHED. Every public method of Game checks it first, so a roll before the start or after the end is refused.', ['Game']],
  Move: ['Move', 'What one roll did: who, the roll, from, where the dice put the token, the snake or ladder taken, where it ended, and whether it won. The game keeps them as its history, which is also the log, the replay and the basis of undo.', ['Game', 'Jump']],
  Board: ['Board', 'The size and a map from cell number to <b>Jump</b>. It answers one question, <code>jumpAt(cell)</code>. It has no cells: a cell is an int from 1 to 100. It is built only by a builder that checks the configuration.', ['Game', 'Jump']],
  Game: ['Game', 'The only class with rules of play. It holds the turn queue (front = whose turn), each token\u2019s position, the status and the history. <code>roll(player)</code> refuses with a reason (not started, game over, not your turn) before it changes anything.', ['Player', 'Status', 'Move', 'Board', 'Rules', 'Dice']],
  Rules: ['Rules', 'The house rules as data: which <b>EndRule</b>, whether a 6 gives another turn, how many 6s in a row lose the turn, and whether to play on for second place. Different groups play differently; none of that is code in Game.', ['Game', 'EndRule']],
  Jump: ['Jump', 'One record for both snakes and ladders: <code>from</code> and <code>to</code>. A snake goes down, a ladder goes up; that is the only difference, so there is no Snake or Ladder class.', ['Board']],
  Dice: ['Dice', 'The strategy interface for randomness: <code>roll()</code> and the highest roll (the "6"). Game never calls <code>new Random()</code> itself, so a test can hand it any dice.', ['Game', 'RandomDice', 'FixedDice']],
  EndRule: ['EndRule', 'What a roll past the last cell does: EXACT (stay), BOUNCE (count back from 100) or OVERSHOOT_WINS. An enum whose constants each carry their own <code>land</code> method: a closed set of strategies.', ['Rules']],
  RandomDice: ['RandomDice', 'One or more fair dice, using a <code>java.util.Random</code> passed in from outside. Pass a seeded one and a whole game repeats exactly.', ['Dice']],
  FixedDice: ['FixedDice', 'Replays a list of rolls, such as 6, 6, 6, 2. Tests use it to reach a snake, the last cell or three 6s in a row on purpose.', ['Dice']]
};
var P41_BIG_POS = {
  Manager: [220, 35], Player: [70, 135], Game: [220, 135], Dice: [370, 135], Board: [220, 235],
  Cell: [220, 335], Entity: [220, 440], Factory: [375, 335], Snake: [110, 545], Ladder: [330, 545]
};
function p41BigClasses() {
  function c(id, name, kind, f, m) { var p = P41_BIG_POS[id]; return { id: id, name: name, kind: kind, fields: f || [], methods: m || [], x: p[0], y: p[1] }; }
  return [
    c('Manager', 'GameManager', null, ['- instance'], ['+ getInstance()']),
    c('Player', 'Player', null, ['name, cell: Cell']),
    c('Game', 'Game', null, ['players, board']),
    c('Dice', 'Dice', null, null, ['+ roll()']),
    c('Board', 'Board', null, ['cells: Cell[100]']),
    c('Cell', 'Cell', null, ['number', 'entity']),
    c('Entity', 'BoardEntity', 'abstract', ['start, end'], ['+ getEnd()']),
    c('Factory', 'EntityFactory', null, null, ['+ create(type)']),
    c('Snake', 'Snake', null, ['head, tail']),
    c('Ladder', 'Ladder', null, ['bottom, top'])
  ];
}
function p41BigRels() {
  return [
    { from: 'Manager', to: 'Game', type: 'association', directed: true },
    { from: 'Game', to: 'Player', type: 'association', toMult: '*' },
    { from: 'Game', to: 'Dice', type: 'association', directed: true },
    { from: 'Game', to: 'Board', type: 'composition' },
    { from: 'Board', to: 'Cell', type: 'composition', toMult: '100' },
    { from: 'Cell', to: 'Entity', type: 'association', directed: true, toMult: '0..1' },
    { from: 'Snake', to: 'Entity', type: 'inherits' },
    { from: 'Ladder', to: 'Entity', type: 'inherits' },
    { from: 'Factory', to: 'Entity', type: 'dependency' }
  ];
}
var P41_BIG_ROLE = {
  Manager: ['GameManager (a singleton)', 'One global instance "because there is one game". There is not: a server runs many games, and every test wants a fresh one. A global also hides what Game depends on.'],
  Player: ['Player holding a Cell', 'The player object stores its own position as a Cell object. Now Player depends on Board, and one person cannot be in two games.'],
  Game: ['Game', 'The class that does the work, the same as in the lean design.'],
  Dice: ['Dice (concrete)', 'A concrete class that calls <code>new Random()</code> inside. No test can make it roll a 6 when it needs one.'],
  Board: ['Board of 100 Cells', 'Board holds 100 objects that each hold a number equal to their index. An <code>int</code> already is that.'],
  Cell: ['Cell', 'A number and maybe an entity. No behaviour of its own: a class with fields and no reason to exist. Every move now needs <code>board.getCell(n).getEntity()</code> instead of <code>jumps.get(n)</code>.'],
  Entity: ['BoardEntity (abstract)', 'A parent class for snakes and ladders with one method, <code>getEnd()</code>, which both children implement the same way. Inheritance with nothing to vary.'],
  Factory: ['EntityFactory', 'A factory with a <code>switch</code> on "snake" or "ladder" to create two classes that differ only in direction. A constructor call would do.'],
  Snake: ['Snake', 'Fields head and tail; behaviour: none that Ladder does not have. Two classes, one idea.'],
  Ladder: ['Ladder', 'Fields bottom and top; the same shape as Snake with different names.']
};
DSA.viz('p41-classes', function (body, k) {
  var note = p41Note(k), mode = 'lean', cd = null, stage = k.stage(), legend = k.h('div');
  k.explain('Tap a class', 'Lights up the class (in the lean design, also the classes it works with), and the caption says what it holds and does, or what is wrong with it. On a phone the boxes show names only; the members are in the caption and on hover.');
  function build() {
    stage.textContent = '';
    cd = mode === 'lean'
      ? k.classDiagram({ label: 'snake and ladder classes', classes: p41Classes(), relations: p41Rels(), maxBox: 200 })
      : k.classDiagram({ label: 'an over-built snake and ladder design', classes: p41BigClasses(), relations: p41BigRels(), maxBox: 200 });
    cd.el.setAttribute('data-help', '');
    cd.onClass(function (id) {
      var m = {};
      if (mode === 'lean') {
        var r = P41_ROLE[id]; if (!r) return;
        Object.keys(P41_ROLE).forEach(function (x) { m[x] = 'dim'; });
        r[2].forEach(function (x) { m[x] = 'compare'; });
        m[id] = 'active';
        cd.set(m);
        legend.textContent = ''; legend.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
        note.say('<b>' + r[0] + '.</b> ' + r[1]);
      } else {
        var b = P41_BIG_ROLE[id]; if (!b) return;
        show(); m = Object.assign({}, P41_BIG_STATE); m[id] = 'active'; cd.set(m);
        note.say('<b>' + b[0] + '.</b> ' + b[1]);
      }
    });
    stage.appendChild(cd.el);
    show();
  }
  var P41_BIG_STATE = { Manager: 'bad', Cell: 'bad', Entity: 'bad', Factory: 'bad', Snake: 'bad', Ladder: 'bad', Player: 'compare', Dice: 'compare' };
  function show() {
    legend.textContent = '';
    if (mode === 'lean') {
      cd.set({});
      note.say('<b>The lean design: 11 small types.</b> <b>Game</b> holds the rules of play; <b>Board</b> is a size plus a map of <b>Jump</b>s; <b>Dice</b> and <b>EndRule</b> are the two strategies; <b>Rules</b>, <b>Player</b> and <b>Move</b> are plain records. Only Game has state that changes during play. Tap a class, or switch to the over-built version.');
    } else {
      cd.set(P41_BIG_STATE);
      legend.appendChild(k.legend([['bad', 'adds a class, no behaviour'], ['compare', 'harder to test or reuse']]));
      note.say('<b>An over-built design</b>, the kind this problem is set to catch. Six classes (red) hold data with no behaviour, or exist only to make the others: 100 <b>Cell</b> objects, a <b>BoardEntity</b> hierarchy for <b>Snake</b> and <b>Ladder</b>, a factory for them, and a singleton manager. It is longer to write in 45 minutes and no easier to change. Tap a red class for what is wrong with it.');
    }
  }
  body.appendChild(k.tools(k.seg([['lean', 'Lean design'], ['big', 'Over-built']], mode, function (v) { mode = v; build(); }, {
    name: 'Lean / Over-built',
    help: 'Switches between this page\u2019s design and an over-built one with the same features. In the over-built one, red marks classes that add code but no behaviour, and orange marks classes that became harder to test or reuse.'
  })));
  body.appendChild(stage);
  body.appendChild(legend);
  body.appendChild(note);
  build();
});

/* ================= configuration checker ================= */
var P41_CONFIGS = {
  ok: { label: 'Valid', text: P41.SAMPLE, say: 'The sample board used on this page: 7 ladders (green) and 7 snakes (red). Every jump has both ends on cells 2 to 99, no cell starts two jumps, and no jump ends where another starts.' },
  chain: { label: 'Chain', text: 'ladder 4 14; snake 14 7; ladder 28 84', say: 'The ladder from 4 ends on 14, where a snake starts. Should the token climb and then slide in one move? Some house rules say yes, some say no. This design refuses chains, so one move takes at most one jump and there can be no loop.' },
  dir: { label: 'Wrong way', text: 'snake 10 30; ladder 50 20; ladder 3 22', say: 'A "snake" that goes up and a "ladder" that goes down. The data says which kind it meant, and the direction contradicts it: a typo in the file, caught before any game starts.' },
  dup: { label: 'Same cell', text: 'snake 17 7; ladder 17 40', say: 'Two jumps start on cell 17. A map keyed by cell can hold only one of them, so without this check the second would silently replace the first.' },
  ends: { label: 'First / last', text: 'ladder 1 38; snake 100 5; ladder 80 100', say: 'Jumps touching the first or the last cell. A snake\u2019s head on 100 would make winning impossible, and a ladder to 100 would let a jump win. Cell 1 is kept clear because house rules disagree on whether tokens start on it. This design keeps both ends of every jump on cells 2 to 99, so a roll that reaches 100 is the only way to win.' }
};
DSA.viz('p41-config', function (body, k) {
  var key = 'chain', view = p41BoardView(k, true), list = k.h('ol', { class: 'p41-list' }), note = p41Note(k), vars = k.vars();
  var field = k.input({ label: 'Configuration', value: P41_CONFIGS[key].text, width: 300, name: 'Configuration (type)',
    help: 'Type your own board: entries like <code>ladder 4 14</code>, <code>snake 17 7</code> or <code>size 36</code>, separated by semicolons. Press Enter. The board redraws and the list shows every problem the builder reports, in the same words as the Java code.',
    on: function (v) { seg.set(null); run(v, null); } });
  field.classList.add('p41-wide');
  var seg = k.seg(Object.keys(P41_CONFIGS).map(function (x) { return [x, P41_CONFIGS[x].label]; }), key, function (v) { key = v; field.input.value = P41_CONFIGS[v].text; run(P41_CONFIGS[v].text, P41_CONFIGS[v].say); }, {
    name: 'Example',
    help: 'Loads one configuration: the valid sample board, or one with a single kind of mistake. Jumps involved in a problem are drawn dashed in orange, and the caption explains why the rule exists.'
  });
  function run(text, say) {
    var b = P41.parse(text), side = Math.round(Math.sqrt(b.size)), drawable = side * side === b.size && side >= 4 && side <= 10;
    list.textContent = '';
    if (!b.problems.length) list.appendChild(k.h('li', { class: 's-done', text: 'valid: build() returns a Board' }));
    b.problems.forEach(function (p) { list.appendChild(k.h('li', { class: 's-bad', text: p41Arrow(p) })); });
    var lad = b.jumps.filter(function (j) { return j.to > j.from; }).length;
    vars.set({ size: b.size, ladders: lad, snakes: b.jumps.length - lad, problems: b.problems.length });
    view.el.style.display = drawable ? '' : 'none';
    if (drawable) view.draw({ size: b.size, jumps: b.jumps, bad: b.bad });
    note.say((say || (b.problems.length ? 'Your configuration has ' + b.problems.length + ' problem' + (b.problems.length > 1 ? 's' : '') + '. The builder lists all of them at once, so the person editing the file can fix everything in one go.' : 'Your configuration is valid.')) +
      (drawable ? '' : ' (The picture draws square boards from 16 to 100 cells; this size is checked but not drawn.)'));
  }
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(field));
  body.appendChild(vars.el);
  body.appendChild(k.stage(view.el, k.h('div', { class: 'p41-h', text: 'What the builder reports' }), list));
  body.appendChild(note);
  run(P41_CONFIGS[key].text, P41_CONFIGS[key].say);
});

/* ================= the playable game ================= */
var P41_FIXED = [4, 6, 6, 6, 3, 5, 2, 1, 6, 4, 5, 3];
DSA.viz('p41-board', function (body, k) {
  var board = P41.parse(P41.SAMPLE), view = p41BoardView(k, false), note = p41Note(k), vars = k.vars(), log = k.h('ol', { class: 'p41-list' });
  var dice = 'random', end = 'exact', six = 'off', g, seed = 41;
  var NAMES = { A: 'Asha', B: 'Ben' };
  function newGame(msg) {
    var d = dice === 'random' ? P41.RandomDice(seed) : P41.FixedDice(P41_FIXED);
    g = new P41.Game(board, d, { end: end, sixAgain: six === 'on' }, ['Asha', 'Ben']);
    log.textContent = '';
    draw(null, msg);
  }
  function rulesText() {
    return (end === 'exact' ? 'an exact roll is needed to reach 100' : end === 'bounce' ? 'a roll past 100 bounces back' : 'a roll past 100 still wins') +
      (six === 'on' ? '; a 6 gives another turn and a third 6 in a row loses the turn' : '');
  }
  function draw(m, msg) {
    var hot = m && m.jump ? m.jump : null;
    view.draw({ size: 100, jumps: board.jumps, hot: hot, hotCells: m && !m.forfeited ? [m.landed] : [],
      tokens: [{ id: 'a', label: 'A', at: g.pos.Asha, turn: g.queue[0] === 'Asha' && g.status !== 'FINISHED' },
               { id: 'b', label: 'B', at: g.pos.Ben, turn: g.queue[0] === 'Ben' && g.status !== 'FINISHED' }] });
    var v = { status: g.status, 'to roll': g.status === 'FINISHED' ? '\u2013' : g.queue[0], Asha: g.pos.Asha || 'start', Ben: g.pos.Ben || 'start', rolls: g.history.length };
    if (dice === 'fixed') v['next rolls'] = P41_FIXED.slice(g.dice.next()).concat(P41_FIXED.slice(0, g.dice.next())).slice(0, 4).join(', ') + ' \u2026';
    vars.set(v);
    note.say(msg);
  }
  function roll(who) {
    var r = g.roll(who);
    if (!r.ok) {
      var line = who + ': refused, ' + p41Arrow(r.reason);
      if (!log.firstChild || log.firstChild.textContent !== line) log.insertBefore(k.h('li', { class: 's-bad', text: line }), log.firstChild);
      trim(); draw(null, '<b>Refused:</b> ' + p41Arrow(r.reason) + '. Nothing changed: <code>roll</code> checks the status and whose turn it is before it rolls the dice.');
      return false;
    }
    var m = r.move;
    [].forEach.call(log.children, function (li) { li.classList.remove('s-active'); });
    log.insertBefore(k.h('li', { class: m.won ? 's-done' : 's-active', text: p41Arrow(r.reason) }), log.firstChild);
    trim();
    var why = m.forfeited ? 'Three 6s in a row: under this house rule the third one is not moved and the turn passes.' :
      m.landed === m.from ? 'The roll would go past 100, and the end rule is EXACT, so the token stays.' :
      m.jump ? (m.jump.to > m.jump.from ? 'Landed on the foot of a ladder at ' + m.jump.from + ', so the token climbs to ' + m.jump.to + '.' : 'Landed on a snake\u2019s head at ' + m.jump.from + ', so the token slides to ' + m.jump.to + '.') :
      m.from + m.roll > 100 && end === 'bounce' ? 'Past 100 by ' + (m.from + m.roll - 100) + ', so it bounced back to ' + m.landed + '.' : '';
    draw(m, '<b>' + p41Arrow(r.reason) + '.</b> ' + why + (m.won ? ' The game is FINISHED: any further roll is refused.' : m.extra ? ' A 6, so ' + who + ' rolls again.' : ' Now ' + g.queue[0] + '\u2019s turn.'));
    return true;
  }
  function trim() { while (log.children.length > 6) log.removeChild(log.lastChild); }
  function many() {
    if (g.status === 'FINISHED') { roll(g.queue[0] || 'Asha'); return; }
    for (var i = 0; i < 10 && g.status !== 'FINISHED'; i++) roll(g.queue[0]);
  }
  var bA = k.button('Asha rolls', function () { roll('Asha'); }, 'primary'), bB = k.button('Ben rolls', function () { roll('Ben'); }, 'primary');
  var bMany = k.button('10 turns', many);
  var row = k.tools(bA, bB, bMany, k.button('Reset', function () { newGame('A new game with the same dice and rules: ' + rulesText() + '.'); }));
  k.explain('Asha rolls / Ben rolls / 10 turns', 'Each name button asks the game to roll for that player. Press the wrong one and the game refuses with "not your turn", as it would refuse a client that rolls out of turn. "10 turns" plays ten turns for whoever is due, so you can reach the last row quickly.', row);
  var segDice = k.seg([['random', 'Random, seed 41'], ['fixed', 'Fixed list']], dice, function (v) { dice = v; newGame(v === 'random' ? 'Random dice from a <b>seeded</b> generator: Reset and the same game plays again, roll for roll. That is what a test does with <code>new RandomDice(1, new Random(41))</code>.' : 'A <b>fixed list</b> of rolls, 4, 6, 6, 6, 3, 5, 2, 1, 6, 4, 5, 3, repeated. Asha\u2019s first roll is a 4, the foot of a ladder. Turn "6 again" on to see three 6s in a row.'); }, {
    name: 'Dice',
    help: 'Picks the Dice the game is built with: fair dice from a seeded generator, or a fixed list of rolls (the "loaded" dice a test uses). Changing it starts a new game. The game code is the same either way; only the object passed in differs.'
  });
  var segEnd = k.seg([['exact', 'Exact'], ['bounce', 'Bounce'], ['over', 'Overshoot wins']], end, function (v) { end = v; newGame('New game. End rule: ' + rulesText() + '. Press "10 turns" a few times to reach the last row and see it act.'); }, {
    name: 'End rule',
    help: 'What happens when a roll would go past 100: stay put (Exact), count back from 100 (Bounce), or win anyway (Overshoot wins). It is the EndRule passed in Rules; changing it starts a new game.'
  });
  var segSix = k.seg([['off', '6: no extra turn'], ['on', '6 again']], six, function (v) { six = v; newGame('New game. ' + (v === 'on' ? 'A 6 now gives another turn, and a third 6 in a row loses the turn. With the fixed list, Ben rolls 6, 6, 6.' : 'Back to one roll per turn.')); }, {
    name: '6 rule',
    help: 'Turns on the house rule "a 6 gives another turn; a third 6 in a row loses the turn". It is a flag in Rules, not a change to Game\u2019s code. Changing it starts a new game.'
  });
  body.appendChild(row);
  body.appendChild(k.tools(segDice));
  body.appendChild(k.tools(segEnd, segSix));
  body.appendChild(vars.el);
  body.appendChild(k.stage(view.el));
  body.appendChild(k.legend([['done', 'ladder: up'], ['bad', 'snake: down'], ['compare', 'cell the dice landed on']]));
  body.appendChild(k.h('div', { class: 'p41-h', text: 'Last moves (newest first)' }));
  body.appendChild(log);
  body.appendChild(note);
  newGame('Asha (A) and Ben (B) start off the board, before cell 1. The ringed token is the one whose turn it is. Press "Asha rolls". Then press "Asha rolls" again and see the refusal.');
});

/* ================= Monte Carlo game length ================= */
DSA.viz('p41-sim', function (body, k) {
  var board = P41.parse(P41.SAMPLE), rule = 'exact', N = 5000, seed = 7, vars = k.vars({ flash: false }), note = p41Note(k);
  var W = 440, H = 210, X0 = 10, X1 = 430, Y0 = 10, Y1 = 180, BIN = 5, MAXT = 200;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'p41-hist', role: 'img', 'aria-label': 'histogram of game length' });
  function sx(t) { return X0 + (X1 - X0) * t / (MAXT + BIN); }
  function run() {
    var rnd = P41.rng(seed), land = P41.RULES[rule], lens = [];
    for (var i = 0; i < N; i++) {
      var p = 0, n = 0;
      while (p !== 100 && n < 5000) { var r = 1 + Math.floor(rnd() * 6); var l = land(p, r, 100), j = board.map[l]; p = j ? j.to : l; n++; }
      lens.push(n);
    }
    lens.sort(function (a, b) { return a - b; });
    var bins = [], top = 0;
    for (var b = 0; b <= MAXT / BIN; b++) bins.push(0);
    lens.forEach(function (t) { var bi = Math.min(MAXT / BIN, Math.floor(t / BIN)); bins[bi]++; });
    bins.forEach(function (c) { top = Math.max(top, c); });
    var mean = lens.reduce(function (a, b) { return a + b; }, 0) / N, exact = P41.expected(board, rule);
    svg.textContent = '';
    bins.forEach(function (c, bi) {
      var h = (Y1 - Y0) * c / top, x = sx(bi * BIN);
      svg.appendChild(k.s('rect', { class: bi === MAXT / BIN ? 'over' : 'bar', x: x + 0.5, y: Y1 - h, width: Math.max(1, sx(BIN) - sx(0) - 1), height: h }));
    });
    svg.appendChild(k.s('line', { class: 'axis', x1: X0, x2: X1, y1: Y1, y2: Y1 }));
    [0, 50, 100, 150].forEach(function (t) { svg.appendChild(k.s('text', { class: 'tick', x: sx(t), y: Y1 + 20, 'text-anchor': t ? 'middle' : 'start', text: t })); });
    svg.appendChild(k.s('text', { class: 'tick', x: X1, y: Y1 + 20, 'text-anchor': 'end', text: '200+' }));
    svg.appendChild(k.s('line', { class: 'exact', x1: sx(exact), x2: sx(exact), y1: Y0 - 4, y2: Y1 }));
    svg.appendChild(k.s('line', { class: 'mean', x1: sx(mean), x2: sx(mean), y1: Y0 - 4, y2: Y1 }));
    function q(f) { return lens[Math.min(N - 1, Math.floor(f * N))]; }
    var over = lens.filter(function (t) { return t > MAXT; }).length;
    vars.set({ games: N.toLocaleString('en'), 'sample mean': mean.toFixed(2), 'exact (Markov)': exact.toFixed(2), median: q(0.5), '90% within': q(0.9), shortest: lens[0], longest: lens[N - 1] });
    note.say('<b>' + N.toLocaleString('en') + ' simulated games</b> of one player on this page\u2019s sample board, end rule <b>' + { exact: 'Exact', bounce: 'Bounce', over: 'Overshoot wins' }[rule] + '</b>. ' +
      'The sample mean is ' + mean.toFixed(2) + ' rolls; the Markov chain gives exactly ' + exact.toFixed(2) + '. The long right tail is the snakes: half the games end within ' + q(0.5) + ' rolls, but one in ten takes more than ' + q(0.9) + (over ? ', and ' + over + ' took more than 200 (orange bar)' : '') + '. ' +
      (rule === 'bounce' ? 'Bounce is the slowest: from the 90s a big roll bounces back, and can land on the snakes at 93, 95 and 98.' : rule === 'over' ? 'Overshoot wins is the fastest: any roll that reaches 100 ends the game.' : 'Exact sits between the two: a token near 100 waits for the one roll that fits.'));
  }
  var segR = k.seg([['exact', 'Exact'], ['bounce', 'Bounce'], ['over', 'Overshoot wins']], rule, function (v) { rule = v; run(); }, {
    name: 'End rule',
    help: 'Picks the end rule for every simulated game. The histogram, the sample mean (red dashed line) and the exact expected value (green line) all change, because the rule changes how long a token waits near 100.'
  });
  var sl = k.slider({ label: 'Games', min: 200, max: 20000, step: 200, value: N, fmt: function (v) { return (+v).toLocaleString('en'); },
    help: 'How many games to simulate. With a few hundred the sample mean wanders around the exact value; with 20,000 it sits within a few tenths of it, because the error of an average shrinks with the square root of the number of games.',
    on: function (v) { N = v; run(); } });
  var bNew = k.button('New sample', function () { seed = (seed * 7919 + 13) >>> 0; run(); }, null,
    'Runs the same number of games with a different seed. The exact value does not move; the sample mean moves a little, more when there are few games.');
  body.appendChild(k.tools(segR, sl, bNew));
  body.appendChild(vars.el);
  body.appendChild(k.stage(svg));
  body.appendChild(k.h('div', { class: 'p41-key' }, k.h('span', k.h('i', { style: { borderColor: 'var(--v-done)' } }), 'exact expected rolls (Markov chain)'), k.h('span', k.h('i', { style: { borderColor: 'var(--v-bad)', borderTopStyle: 'dashed' } }), 'mean of this sample'), k.h('span', 'x axis: rolls to finish, bars of 5')));
  body.appendChild(note);
  run();
});

/* ================= key flows ================= */
DSA.viz('p41-flows', function (body, k) {
  var FLOWS = {
    ladder: { actors: [{ id: 'p', name: 'Asha' }, { id: 'g', name: 'Game' }, { id: 'd', name: 'Dice' }, { id: 'e', name: 'EndRule' }, { id: 'b', name: 'Board' }],
      intro: 'The game has started. Asha is at the front of the turn queue, on cell 0 (off the board).', msgs: [
      { from: 'p', to: 'g', text: 'roll(Asha)', note: 'Asha\u2019s client calls <code>roll</code>. First the checks, before anything changes: the status is IN_PROGRESS, and Asha is at the front of the queue.' },
      { from: 'g', to: 'd', text: 'roll()', note: 'The game asks its <b>Dice</b>, whatever object was passed in: fair dice with a seeded <code>Random</code>, or a fixed list in a test.' },
      { from: 'd', to: 'g', text: '4', kind: 'return', note: 'A 4. With the "6 again" rule on, the game would also count 6s in a row here.' },
      { from: 'g', to: 'e', text: 'land(0, 4, 100)', note: 'The <b>EndRule</b> decides where the token lands. It only matters near 100; here 0 + 4 = 4.' },
      { from: 'e', to: 'g', text: '4', kind: 'return', note: 'Cell 4.' },
      { from: 'g', to: 'b', text: 'jumpAt(4)', note: 'One map lookup: is there a snake or a ladder starting on cell 4?' },
      { from: 'b', to: 'g', text: 'ladder 4\u219214', kind: 'return', note: 'Yes, a ladder to 14. Because chains are refused when the board is built, the game never has to look again from 14.' },
      { from: 'g', to: 'g', text: 'move to 14', note: 'Only now does the state change: Asha\u2019s position becomes 14, a <b>Move</b> goes into the history, 14 is not 100 so nobody won, and Asha goes to the back of the queue.' },
      { from: 'g', to: 'p', text: 'ok', kind: 'return', note: 'The result carries the move: "Asha rolled 4: 0 \u2192 4, ladder up to 14". A screen draws it; a test asserts it.' }
    ] },
    wrong: { actors: [{ id: 'q', name: 'Ben' }, { id: 'g', name: 'Game' }, { id: 'd', name: 'Dice' }],
      intro: 'It is Asha\u2019s turn, but Ben presses Roll.', msgs: [
      { from: 'q', to: 'g', text: 'roll(Ben)', note: 'Ben\u2019s client calls <code>roll</code> out of turn.' },
      { from: 'g', to: 'g', text: 'queue.peek() = Asha', note: 'The game looks at the front of the turn queue: Asha. Ben is not the player to roll.' },
      { from: 'g', to: 'q', text: 'refused: not your turn', kind: 'return', note: 'Refused with a reason: "not your turn: Asha rolls next". The dice were never rolled, so a fixed list of rolls in a test is not used up by a refused call, and nothing needs undoing.' },
      { from: 'q', to: 'g', text: 'roll(Ben), after Asha', note: 'Later, after Asha has rolled, Ben is at the front and the same call goes through to the dice.' },
      { from: 'g', to: 'd', text: 'roll()', note: 'Now the dice are rolled, as in the first flow.' }
    ] },
    race: { actors: [{ id: 'c1', name: 'Tab 1' }, { id: 'c2', name: 'Tab 2' }, { id: 's', name: 'GameSession' }, { id: 'g', name: 'Game' }],
      intro: 'Online play. Asha has the game open in two browser tabs and presses Roll in both. Each request carries the version (number of accepted rolls) the tab last saw: 7.', msgs: [
      { from: 'c1', to: 's', text: 'roll(Asha, v7)', note: 'Tab 1\u2019s request takes the game\u2019s lock.' },
      { from: 'c2', to: 's', text: 'roll(Asha, v7)', note: 'Tab 2\u2019s request arrives on another thread a moment later and waits for the same lock.' },
      { from: 's', to: 'g', text: 'roll(Asha)', note: 'Under the lock: the version matches (7 = 7), and Game\u2019s own turn check passes.' },
      { from: 'g', to: 's', text: 'ok', kind: 'return', note: 'Asha moves. The session raises the version to 8 and releases the lock.' },
      { from: 's', to: 'c1', text: 'ok, now v8', kind: 'return', note: 'Tab 1 gets the move.' },
      { from: 's', to: 's', text: 'Tab 2: v7 \u2260 v8', note: 'Tab 2\u2019s request now gets the lock and sees version 8. It is stale. (It is also Ben\u2019s turn now, so Game would refuse it too.)' },
      { from: 's', to: 'c2', text: 'refused: stale', kind: 'return', note: 'Refused: "stale: the game is at turn 8, you saw 7". Exactly one roll counted for the turn. Without the lock, both requests could pass the turn check before either moved the token.' }
    ] }
  };
  var key = 'ladder', stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    seq = k.sequence({ actors: FLOWS[kk].actors, messages: FLOWS[kk].msgs, label: 'sequence: ' + kk });
    stage.appendChild(seq.el);
    return [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
  }
  body.appendChild(k.tools(k.seg([['ladder', 'A ladder turn'], ['wrong', 'Wrong turn'], ['race', 'Two tabs']], key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Flow',
    help: 'Picks one of three runs: a normal turn that climbs a ladder, a roll out of turn that is refused before the dice are touched, and two browser tabs rolling for the same turn in online play.'
  })));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1700, draw: function (f) { seq.show(f.i); } });
});

/* ================= lifecycle ================= */
DSA.viz('p41-states', function (body, k) {
  var players = 0;
  var sm = k.stateMachine({
    label: 'game lifecycle',
    states: [
      { id: 'ns', name: 'NOT_STARTED', x: 180, y: 40, initial: true },
      { id: 'ip', name: 'IN_PROGRESS', x: 180, y: 190 },
      { id: 'fin', name: 'FINISHED', x: 180, y: 340, final: true }
    ],
    transitions: [
      { from: 'ns', to: 'ns', event: 'join', side: 'right', action: function () { players++; }, note: 'A player joins. Players may join only before the start, so the turn order is fixed once play begins.' },
      { from: 'ns', to: 'ip', event: 'start', guard: function () { return players >= 2; }, guardText: '2+ players', note: 'Two or more players: the game starts. The first to join rolls first.' },
      { from: 'ip', to: 'ip', event: 'roll', side: 'right', note: 'A roll that does not reach 100. The token moves, maybe up a ladder or down a snake, and the turn passes (or stays, on a 6 with that rule on).' },
      { from: 'ip', to: 'fin', event: 'win', note: 'A roll that ends on 100: that player wins and the game is FINISHED.' }
    ]
  });
  var ctl = k.stateButtons(sm, [['join', 'Add player'], ['start', 'Start'], ['roll', 'Roll'], ['win', 'Roll reaches 100']], {
    name: 'Event buttons',
    help: 'Each button is a call on Game: join, start, an ordinary roll, and a roll that lands on 100. If the current state has no arrow for the event, the state flashes red and the caption says it was refused. Start has a guard: it needs at least 2 players. Reset makes a new game.',
    say: function (res) {
      if (res.reset) { players = 0; return 'A new game: <b>NOT_STARTED</b>, 0 players. Try Start first: refused. Then add two players and start.'; }
      if (!res.ok) {
        if (res.event === 'start') return '<b>Refused.</b> ' + res.reason + ': the game has ' + players + ' player' + (players === 1 ? '' : 's') + '. In code: "needs at least 2 players, has ' + players + '".';
        if (res.event === 'join') return '<b>Refused.</b> ' + res.reason + '. In code: "players join before the start".';
        return '<b>Refused.</b> ' + res.reason + '. In code: ' + (sm.current() === 'ns' ? '"the game has not started"' : '"the game is over: \u2026 won"') + '. Nothing changes and the dice are not rolled.';
      }
      if (res.event === 'join') return 'A player joined: <b>' + players + '</b> now. ' + (players < 2 ? 'Add one more, then Start.' : 'Start is allowed now.');
      return null;
    }
  });
  body.appendChild(ctl.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(ctl.note);
});

/* ================= extensions ================= */
DSA.viz('p41-ext', function (body, k) {
  var CORE = ['Player', 'Status', 'Move', 'Board', 'Game', 'Rules', 'Jump', 'Dice', 'EndRule', 'RandomDice', 'FixedDice'];
  var EXT = ['Effect', 'Team', 'Session', 'Listener'];
  var classes = p41Classes().concat([
    p41Cls('Effect', 'CellEffect', 'interface', null, ['+ apply(game, p)']),
    p41Cls('Team', 'Team', 'record', ['name, players']),
    p41Cls('Session', 'GameSession', null, ['lock, version'], ['+ roll(p, v)']),
    p41Cls('Listener', 'GameListener', 'interface', null, ['+ onMove(move)'])
  ]);
  var rels = p41Rels().concat([
    { from: 'Jump', to: 'Effect', type: 'implements' },
    { from: 'Session', to: 'Listener', type: 'association', directed: true, toMult: '*' }
  ]);
  var cd = k.classDiagram({ label: 'snake and ladder classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], same: [], say: 'Today\u2019s design. Pick an extension to see which classes it touches.' },
    dice: { changed: [], added: [], same: ['RandomDice', 'Rules'], say: '<b>Two dice.</b> No class changes: build the game with <code>new RandomDice(2, rnd)</code>. Its <code>max()</code> is 12, so "a 6 gives another turn" becomes "a 12 gives another turn" by itself. If the rule should be "doubles roll again", Dice returns both faces and Rules gets a new flag. This is the payoff of Dice being an interface.' },
    size: { changed: [], added: [], same: ['Board'], say: '<b>Another board size.</b> No class changes: the configuration says <code>size 64</code> and lists its jumps, and the builder checks them against the new size. Nothing in the code assumes 100.' },
    special: { changed: ['Board', 'Game', 'Jump'], added: ['Effect'], same: [], say: '<b>Special cells and power-ups.</b> A cell can now do more than move you: skip a turn, roll again, swap places. <b>CellEffect</b> becomes the interface, <b>Jump</b> is one implementation of it, and Board maps a cell to an effect. Game applies whatever effect it lands on. A real class hierarchy now earns its place, because effects behave differently.' },
    teams: { changed: ['Game'], added: ['Team'], same: [], say: '<b>More players, or teams.</b> More players needs nothing: the queue already holds any number. Teams add a <b>Team</b> record; the queue holds teams, each team rotates its own players, and a team wins when its token (or all its tokens) reach 100. Game\u2019s turn logic and win check change; Board, Dice and Rules do not.' },
    online: { changed: ['Game'], added: ['Session', 'Listener'], same: [], say: '<b>Online play with spectators.</b> A <b>GameSession</b> per game holds the lock and the version, so two requests for one turn cannot both count. A <b>GameListener</b> (the observer pattern) is told about each accepted move, after the lock is released, and pushes it to players and spectators. Spectators only listen; they never call roll.' },
    undo: { changed: ['Game', 'Move'], added: [], same: [], say: '<b>Undo.</b> The history of <b>Move</b>s is already a list of commands. Each Move also records what the turn changed besides the position (the queue order, the count of 6s in a row, the status), and <code>undo()</code> pops the last Move and puts those back. Online, undo needs the other players\u2019 consent.' }
  };
  var note = p41Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.same.forEach(function (id) { m[id] = 'compare'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['dice', 'Two dice'], ['size', 'Board size'], ['special', 'Special cells'], ['teams', 'Teams'], ['online', 'Online'], ['undo', 'Undo']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. Purple classes must change, green ones are new, orange ones are only configured differently, and faded ones are untouched.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['compare', 'configured, not changed'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
