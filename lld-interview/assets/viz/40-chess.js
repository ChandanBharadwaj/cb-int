/* Widgets for pages/40-chess.html
   p40-ttt       playable tic-tac-toe (custom HTML): 3x3 or 4x4, the row / column / diagonal counters update per move
   p40-classes   the class diagram (k.classDiagram): tic-tac-toe, then chess with what carried over, changed and is new
   p40-board     a chess board (custom HTML) running the page's rules: tap a piece to see its legal moves, the moves
                 refused because they expose the king, and the reason for any refused move; five preset positions
   p40-flows     three flows as sequence diagrams: a legal move, a pinned piece refused, a move that mates
   p40-states    the game status (k.stateMachine + k.stateButtons): ACTIVE, CHECK and four final states
   p40-history   undo and redo (custom HTML): a scripted game with en passant, castling and a promotion; the history
                 stack of Undo records and the redo stack
   p40-race      two moves for one turn, played step by step (custom HTML timeline): no lock, lock + version, wrong turn
   p40-ext       the class diagram with "what changes?" for five extensions
   P40 is a small JavaScript copy of the engine in code/40-chess (same rules, same refusal texts). */

(function () {
  if (document.getElementById('p40-style')) return;
  var st = document.createElement('style');
  st.id = 'p40-style';
  st.textContent =
    '.p40-grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}' +
    '@media (max-width:560px){.p40-grid2{grid-template-columns:1fr}}' +
    '.p40-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px;min-width:0}' +
    '.p40-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p40-list{list-style:none;margin:0 0 4px;padding:0}' +
    '.p40-list li{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13px}' +
    '.p40-list li b{font:700 12px var(--mono);min-width:3.2em}' +
    '.p40-list li em{margin-left:auto;font-style:normal;font:600 12px var(--mono);color:var(--text-soft)}' +
    '.p40-list li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p40-list li.s-done{border-left-color:var(--v-done)}' +
    '.p40-list li.s-compare{border-left-color:var(--v-compare)}' +
    '.p40-list li.s-frontier{border-left-color:var(--v-frontier)}' +
    '.p40-list li.s-bad{border-left-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 8%,var(--bg-card))}' +
    '.p40-list li.s-dim,.p40-list li.p40-future{opacity:.42}' +
    '.p40-chips{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 4px}' +
    '.p40-chips span{font:600 12.5px var(--mono);border:2px solid var(--border);border-radius:8px;padding:1px 7px}' +
    '.p40-chips span.s-active{border-color:var(--v-active)}' +
    '.p40-chips span.s-done{border-color:var(--v-done)}' +
    '.p40-chips span.s-bad{border-color:var(--v-bad);color:var(--v-bad)}' +
    '.p40-chips span.s-dim{border-style:dashed;color:var(--text-soft)}' +
    /* tic-tac-toe */
    '.p40-ttt{display:grid;gap:6px;justify-content:center;align-items:center;margin:4px auto}' +
    '.p40-cell{aspect-ratio:1;border:2px solid var(--border-strong);border-radius:10px;background:var(--bg-card);color:var(--text);font:800 30px var(--mono);cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}' +
    '.p40-cell:hover{border-color:var(--v-active)}' +
    '.p40-cell.x{color:var(--v-active)}.p40-cell.o{color:var(--v-compare)}' +
    '.p40-cell.s-active{box-shadow:0 0 0 3px var(--v-active)}' +
    '.p40-cell.s-done{background:color-mix(in srgb,var(--v-done) 28%,var(--bg-card));border-color:var(--v-done)}' +
    '.p40-cell.s-bad{border-color:var(--v-bad);box-shadow:0 0 0 3px var(--v-bad)}' +
    '.p40-ctr{font:700 13px var(--mono);text-align:center;border:2px solid var(--border);border-radius:8px;padding:3px 4px;min-width:3.4em;color:var(--text-soft)}' +
    '.p40-ctr b{display:block;font-size:15px;color:var(--text)}' +
    '.p40-ctr.s-active{border-color:var(--v-active);color:var(--text)}' +
    '.p40-ctr.s-done{border-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 20%,var(--bg-card))}' +
    '.p40-ctr.p40-blank{visibility:hidden}' +
    /* chess board */
    '.p40-board{--p40-l:#eadcc2;--p40-d:#b28b62;display:grid;grid-template-columns:18px repeat(8,minmax(0,1fr));width:100%;max-width:420px;margin:4px auto;user-select:none}' +
    'html[data-theme="dark"] .p40-board{--p40-l:#a8977c;--p40-d:#6f5840}' +
    '.p40-board .p40-rk,.p40-board .p40-fl{font:600 12px var(--mono);color:var(--text-soft);display:flex;align-items:center;justify-content:center}' +
    '.p40-board .p40-fl{height:18px}' +
    '.p40-sq{position:relative;aspect-ratio:1;border:0;padding:0;margin:0;cursor:pointer;display:flex;align-items:center;justify-content:center;background:var(--p40-l);border-radius:0}' +
    '.p40-sq.dk{background:var(--p40-d)}' +
    '.p40-pc{font:400 clamp(26px,8.4vw,40px)/1 "DejaVu Sans","Segoe UI Symbol","Noto Sans Symbols 2","Apple Symbols",serif;pointer-events:none}' +
    '.p40-pc.w{color:#fbfbf8;text-shadow:0 0 1px #000,0 0 1px #000,1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000}' +
    '.p40-pc.b{color:#17130f;text-shadow:0 0 1px #fff8,0 0 2px #fff6}' +
    '.p40-sq.last{box-shadow:inset 0 0 0 100px color-mix(in srgb,var(--v-compare) 38%,transparent)}' +
    '.p40-sq.sel{box-shadow:inset 0 0 0 4px var(--v-active)}' +
    '.p40-sq.chk{box-shadow:inset 0 0 0 4px var(--v-bad),inset 0 0 18px var(--v-bad)}' +
    '.p40-sq .p40-dot{position:absolute;width:30%;height:30%;border-radius:50%;background:var(--v-done);opacity:.9;pointer-events:none}' +
    '.p40-sq .p40-ring{position:absolute;inset:6%;border-radius:50%;border:4px solid var(--v-done);pointer-events:none}' +
    '.p40-sq .p40-x{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 26px var(--mono);color:var(--v-bad);text-shadow:0 0 2px #000;pointer-events:none}' +
    '.p40-sq.miss{box-shadow:inset 0 0 0 4px var(--v-bad)}' +
    '.p40-small .p40-pc{font-size:clamp(20px,6.4vw,30px)}' +
    '.p40-small{max-width:300px}';
  document.head.appendChild(st);
})();

function p40Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ================= the engine (same rules as Chess.java / chess.py) ================= */
var P40 = (function () {
  var S = [[1, 0], [-1, 0], [0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], A = S.concat(D);
  var N = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var NOUN = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  var SHAPE = {
    p: 'a pawn moves straight ahead to an empty square and captures one square diagonally',
    n: 'a knight jumps in an L, two squares one way and one to the side',
    b: 'a bishop moves diagonally, and the path must be clear',
    r: 'a rook moves along a rank or a file, and the path must be clear',
    q: 'a queen moves like a rook or a bishop, and the path must be clear',
    k: 'a king moves one square in any direction'
  };
  var GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  function at(f, r) { return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f; }
  function nm(i) { return 'abcdefgh'[i % 8] + ((i >> 3) + 1); }
  function sqOf(s) { return at(s.charCodeAt(0) - 97, s.charCodeAt(1) - 49); }
  function title(c) { return c === 'w' ? 'White' : 'Black'; }
  function opp(c) { return c === 'w' ? 'b' : 'w'; }
  function pname(p) { return title(p.c) + ' ' + NOUN[p.t]; }
  var RIGHT = { wK: 1, wQ: 2, bK: 4, bQ: 8 };
  function corner(i) { return i === 7 ? 1 : i === 0 ? 2 : i === 63 ? 4 : i === 56 ? 8 : 0; }

  function Game(fen) {
    var f = fen.trim().split(/\s+/), r = 7, fl = 0;
    this.b = new Array(64).fill(null);
    for (var j = 0; j < f[0].length; j++) {
      var ch = f[0][j];
      if (ch === '/') { r--; fl = 0; } else if (/\d/.test(ch)) fl += +ch;
      else { this.b[at(fl++, r)] = { t: ch.toLowerCase(), c: ch === ch.toUpperCase() ? 'w' : 'b' }; }
    }
    this.turn = f[1];
    this.castling = 0;
    for (var q = 0; q < f[2].length; q++) this.castling |= { K: 1, Q: 2, k: 4, q: 8 }[f[2][q]] || 0;
    this.ep = f[3] === '-' ? -1 : sqOf(f[3]);
    this.half = +(f[4] || 0); this.full = +(f[5] || 1);
    this.hist = []; this.redo = []; this.sans = [];
    this.winner = null;
    this.status = this.computeStatus();
  }
  var G = Game.prototype;
  G.rights = function () { var s = ''; if (this.castling & 1) s += 'K'; if (this.castling & 2) s += 'Q'; if (this.castling & 4) s += 'k'; if (this.castling & 8) s += 'q'; return s || '-'; };
  G.kingOf = function (c) { for (var i = 0; i < 64; i++) { var p = this.b[i]; if (p && p.t === 'k' && p.c === c) return i; } return -1; };
  G.attackerOf = function (t, by) {
    var b = this.b, tf = t % 8, tr = t >> 3, i, d, x, s;
    for (i = 0; i < 8; i++) {
      d = A[i];
      for (var f = tf + d[0], r = tr + d[1]; (s = at(f, r)) >= 0; f += d[0], r += d[1]) {
        x = b[s]; if (!x) continue;
        if (x.c === by && (x.t === 'q' || x.t === (i < 4 ? 'r' : 'b'))) return s;
        break;
      }
    }
    for (i = 0; i < 8; i++) { s = at(tf + N[i][0], tr + N[i][1]); if (s >= 0 && b[s] && b[s].t === 'n' && b[s].c === by) return s; }
    for (i = 0; i < 8; i++) { s = at(tf + A[i][0], tr + A[i][1]); if (s >= 0 && b[s] && b[s].t === 'k' && b[s].c === by) return s; }
    var back = by === 'w' ? -1 : 1;
    for (i = -1; i <= 1; i += 2) { s = at(tf + i, tr + back); if (s >= 0 && b[s] && b[s].t === 'p' && b[s].c === by) return s; }
    return -1;
  };
  G.inCheck = function (c) { return this.attackerOf(this.kingOf(c), opp(c)) >= 0; };
  function mv(from, to, p, cap, flag, promo) { return { from: from, to: to, p: p, cap: cap || null, flag: flag || 'n', promo: promo || null }; }
  G.pseudo = function (c) {
    var out = [], b = this.b;
    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (!p || p.c !== c) continue;
      var f0 = i % 8, r0 = i >> 3, s, d, j;
      if (p.t === 'b' || p.t === 'r' || p.t === 'q') {
        var dirs = p.t === 'b' ? D : p.t === 'r' ? S : A;
        for (j = 0; j < dirs.length; j++) {
          d = dirs[j];
          for (var f = f0 + d[0], r = r0 + d[1]; (s = at(f, r)) >= 0; f += d[0], r += d[1]) {
            if (!b[s]) { out.push(mv(i, s, p)); continue; }
            if (b[s].c !== c) out.push(mv(i, s, p, b[s]));
            break;
          }
        }
      } else if (p.t === 'n' || p.t === 'k') {
        var js = p.t === 'n' ? N : A;
        for (j = 0; j < 8; j++) { s = at(f0 + js[j][0], r0 + js[j][1]); if (s >= 0 && (!b[s] || b[s].c !== c)) out.push(mv(i, s, p, b[s])); }
        if (p.t === 'k') this.castles(i, p, out);
      } else {
        var dir = c === 'w' ? 1 : -1, start = c === 'w' ? 1 : 6, last = c === 'w' ? 7 : 0;
        var one = at(f0, r0 + dir);
        if (one >= 0 && !b[one]) {
          pawnAdd(i, one, p, null, last, out);
          var two = at(f0, r0 + 2 * dir);
          if (r0 === start && !b[two]) out.push(mv(i, two, p, null, 'd'));
        }
        for (j = -1; j <= 1; j += 2) {
          s = at(f0 + j, r0 + dir); if (s < 0) continue;
          if (b[s] && b[s].c !== c) pawnAdd(i, s, p, b[s], last, out);
          else if (!b[s] && s === this.ep) out.push(mv(i, s, p, { t: 'p', c: opp(c) }, 'e'));
        }
      }
    }
    return out;
  };
  function pawnAdd(from, to, p, cap, last, out) {
    if ((to >> 3) !== last) { out.push(mv(from, to, p, cap)); return; }
    ['q', 'r', 'b', 'n'].forEach(function (t) { out.push(mv(from, to, p, cap, 'P', t)); });
  }
  G.castles = function (k, king, out) {
    var r = king.c === 'w' ? 0 : 7;
    if (k !== at(4, r)) return;
    if (this.castleProblem(king.c, true) === null) out.push(mv(k, at(6, r), king, null, 'K'));
    if (this.castleProblem(king.c, false) === null) out.push(mv(k, at(2, r), king, null, 'Q'));
  };
  G.castleProblem = function (c, short) {
    var r = c === 'w' ? 0 : 7, right = RIGHT[c + (short ? 'K' : 'Q')], side = short ? 'short (O-O)' : 'long (O-O-O)', i, p, by;
    if (!(this.castling & right)) return 'no ' + side + ' castling right: the king or that rook has already moved';
    var between = short ? [5, 6] : [1, 2, 3];
    for (i = 0; i < between.length; i++) { p = at(between[i], r); if (this.b[p]) return side + ' castling needs ' + nm(p) + ' empty; the ' + pname(this.b[p]) + ' is there'; }
    var king = at(4, r);
    by = this.attackerOf(king, opp(c));
    if (by >= 0) return 'you cannot castle out of check (the ' + pname(this.b[by]) + ' on ' + nm(by) + ' attacks ' + nm(king) + ')';
    var cross = short ? [5, 6] : [3, 2];
    for (i = 0; i < 2; i++) { p = at(cross[i], r); by = this.attackerOf(p, opp(c)); if (by >= 0) return 'the king may not cross or land on an attacked square: ' + nm(p) + ' is attacked by the ' + pname(this.b[by]) + ' on ' + nm(by); }
    return null;
  };
  G.make = function (m) {
    var b = this.b, me = m.p.c, r = m.from >> 3;
    this.hist.push({ m: m, castling: this.castling, ep: this.ep, half: this.half, status: this.status, winner: this.winner });
    b[m.from] = null;
    if (m.flag === 'e') b[at(m.to % 8, r)] = null;
    b[m.to] = m.promo ? { t: m.promo, c: me } : m.p;
    if (m.flag === 'K') { b[at(5, r)] = b[at(7, r)]; b[at(7, r)] = null; }
    if (m.flag === 'Q') { b[at(3, r)] = b[at(0, r)]; b[at(0, r)] = null; }
    if (m.p.t === 'k') this.castling &= me === 'w' ? ~3 : ~12;
    this.castling &= ~corner(m.from) & ~corner(m.to);
    this.ep = m.flag === 'd' ? (m.from + m.to) / 2 : -1;
    this.half = m.p.t === 'p' || m.cap ? 0 : this.half + 1;
    if (me === 'b') this.full++;
    this.turn = opp(me);
  };
  G.unmake = function () {
    var u = this.hist.pop(), m = u.m, b = this.b, me = m.p.c, r = m.from >> 3;
    this.turn = me; if (me === 'b') this.full--;
    b[m.from] = m.p;
    if (m.flag === 'e') { b[m.to] = null; b[at(m.to % 8, r)] = m.cap; } else b[m.to] = m.cap;
    if (m.flag === 'K') { b[at(7, r)] = b[at(5, r)]; b[at(5, r)] = null; }
    if (m.flag === 'Q') { b[at(0, r)] = b[at(3, r)]; b[at(3, r)] = null; }
    this.castling = u.castling; this.ep = u.ep; this.half = u.half; this.status = u.status; this.winner = u.winner;
    return u;
  };
  G.legal = function () {
    var me = this.turn, out = [], ps = this.pseudo(me);
    for (var i = 0; i < ps.length; i++) { this.make(ps[i]); if (this.attackerOf(this.kingOf(me), opp(me)) < 0) out.push(ps[i]); this.unmake(); }
    return out;
  };
  G.legalFrom = function (from) { return this.legal().filter(function (m) { return m.from === from; }); };
  /* pseudo-legal moves of one piece that the legality filter throws out (they leave the own king attacked) */
  G.refusedFrom = function (from) {
    var me = this.turn, self = this, seen = {};
    return this.pseudo(me).filter(function (m) {
      if (m.from !== from || seen[m.to]) return false;
      self.make(m); var bad = self.attackerOf(self.kingOf(me), opp(me)) >= 0; self.unmake();
      if (bad) seen[m.to] = 1;
      return bad;
    }).filter(function (m) { return !self.legalFrom(from).some(function (x) { return x.to === m.to; }); });
  };
  G.computeStatus = function () {
    var check = this.inCheck(this.turn), none = this.legal().length === 0;
    return none ? (check ? 'CHECKMATE' : 'STALEMATE') : (check ? 'CHECK' : 'ACTIVE');
  };
  G.over = function () { return /CHECKMATE|STALEMATE|RESIGNED|DRAW/.test(this.status); };
  G.why = function (from, to) {
    var p = this.b[from], turn = this.turn;
    if (!p) return 'there is no piece on ' + nm(from);
    if (p.c !== turn) return 'the ' + NOUN[p.t] + ' on ' + nm(from) + ' is ' + title(p.c) + '\u2019s; it is ' + title(turn) + '\u2019s turn';
    var there = this.b[to];
    if (there && there.c === turn) return 'your own ' + NOUN[there.t] + ' is on ' + nm(to);
    if (p.t === 'k' && (from >> 3) === (to >> 3) && Math.abs(to % 8 - from % 8) === 2) {
      var c = this.castleProblem(turn, to % 8 === 6); if (c) return c;
    }
    var found = this.pseudo(turn).filter(function (m) { return m.from === from && m.to === to; })[0];
    if (!found) return 'a ' + NOUN[p.t] + ' cannot move from ' + nm(from) + ' to ' + nm(to) + ': ' + SHAPE[p.t];
    var king = p.t === 'k' ? to : this.kingOf(turn), was = this.inCheck(turn);
    this.make(found);
    var by = this.attackerOf(king, opp(turn)), att = by >= 0 ? this.b[by] : null;
    this.unmake();
    var a = att ? 'the ' + NOUN[att.t] + ' on ' + nm(by) : 'an enemy piece';
    if (p.t === 'k') return 'the king may not move into check: ' + nm(to) + ' is attacked by ' + a;
    if (was) return 'you are in check, and ' + nm(from) + '-' + nm(to) + ' does not stop ' + a;
    return 'the ' + NOUN[p.t] + ' on ' + nm(from) + ' is pinned: moving it would expose your king on ' + nm(king) + ' to ' + a;
  };
  G.san = function (m) {
    var s;
    if (m.flag === 'K') s = 'O-O'; else if (m.flag === 'Q') s = 'O-O-O';
    else {
      s = '';
      if (m.p.t === 'p') { if (m.cap) s = 'abcdefgh'[m.from % 8]; }
      else {
        s = m.p.t.toUpperCase();
        var others = this.legal().filter(function (o) { return o.p.t === m.p.t && o.to === m.to && o.from !== m.from; });
        if (others.length) {
          if (others.every(function (o) { return o.from % 8 !== m.from % 8; })) s += 'abcdefgh'[m.from % 8];
          else if (others.every(function (o) { return (o.from >> 3) !== (m.from >> 3); })) s += (m.from >> 3) + 1;
          else s += nm(m.from);
        }
      }
      s += (m.cap ? 'x' : '') + nm(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
    }
    this.make(m);
    var suf = this.inCheck(this.turn) ? (this.legal().length ? '+' : '#') : '';
    this.unmake();
    return s + suf;
  };
  G.apply = function (m) {
    var me = this.turn, san = this.san(m);
    this.make(m); this.sans.push(san);
    this.status = this.computeStatus();
    this.winner = this.status === 'CHECKMATE' ? me : null;
    return san;
  };
  /* what a player calls: returns { ok, msg, san, m } */
  G.play = function (from, to, promo) {
    if (this.over()) return { ok: false, msg: 'the game is over: ' + this.status };
    var ms = this.legalFrom(from).filter(function (m) { return m.to === to && (!m.promo || m.promo === (promo || 'q')); });
    if (!ms.length) return { ok: false, msg: this.why(from, to) };
    var san = this.apply(ms[0]);
    this.redo = [];
    return { ok: true, msg: san, san: san, m: ms[0] };
  };
  G.undoMove = function () {
    if (!this.hist.length) return null;
    var u = this.unmake(); this.sans.pop(); this.redo.push(u.m); return u;
  };
  G.redoMove = function () { if (!this.redo.length) return null; var m = this.redo.pop(); this.apply(m); return m; };
  G.fen = function () {
    var rows = [];
    for (var r = 7; r >= 0; r--) {
      var s = '', e = 0;
      for (var f = 0; f < 8; f++) { var p = this.b[at(f, r)]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } s += p.c === 'w' ? p.t.toUpperCase() : p.t; }
      rows.push(s + (e || ''));
    }
    return rows.join('/') + ' ' + this.turn + ' ' + this.rights() + ' ' + (this.ep < 0 ? '-' : nm(this.ep)) + ' ' + this.half + ' ' + this.full;
  };
  G.perft = function (d) { if (!d) return 1; var n = 0, ms = this.legal(); for (var i = 0; i < ms.length; i++) { this.make(ms[i]); n += this.perft(d - 1); this.unmake(); } return n; };
  return { Game: Game, nm: nm, sq: sqOf, at: at, NOUN: NOUN, GLYPH: GLYPH, title: title, pname: pname };
})();

/* A board drawn as HTML buttons. draw(game, marks): marks = { sel, dots: [sq], rings: [sq], xs: [sq], last: [sq], miss } */
function p40Board(k, onTap, small) {
  var el = k.h('div', { class: 'p40-board' + (small ? ' p40-small' : ''), role: 'grid', 'aria-label': 'chess board' }), cells = [];
  for (var r = 7; r >= 0; r--) {
    el.appendChild(k.h('div', { class: 'p40-rk', text: String(r + 1) }));
    for (var f = 0; f < 8; f++) {
      (function (i) {
        var b = k.h('button', { type: 'button', class: 'p40-sq' + ((f + r) % 2 === 0 ? ' dk' : ''), 'aria-label': P40.nm(i) });
        if (onTap) b.addEventListener('click', function () { onTap(i); });
        else b.tabIndex = -1;
        cells[i] = b; el.appendChild(b);
      })(r * 8 + f);
    }
  }
  el.appendChild(k.h('div'));
  'abcdefgh'.split('').forEach(function (c) { el.appendChild(k.h('div', { class: 'p40-fl', text: c })); });
  function draw(g, mk) {
    mk = mk || {};
    var chk = g.inCheck(g.turn) ? g.kingOf(g.turn) : -1;
    for (var i = 0; i < 64; i++) {
      var c = cells[i], p = g.b[i], cls = 'p40-sq' + ((i % 8 + (i >> 3)) % 2 === 0 ? ' dk' : '');
      if (mk.last && mk.last.indexOf(i) >= 0) cls += ' last';
      if (i === mk.sel) cls += ' sel';
      if (i === chk) cls += ' chk';
      if (i === mk.miss) cls += ' miss';
      c.className = cls;
      c.textContent = '';
      if (p) c.appendChild(k.h('span', { class: 'p40-pc ' + p.c, text: P40.GLYPH[p.t] + '\uFE0E' }));
      if (mk.dots && mk.dots.indexOf(i) >= 0) c.appendChild(k.h('i', { class: p || (mk.epSq === i) ? 'p40-ring' : 'p40-dot' }));
      if (mk.xs && mk.xs.indexOf(i) >= 0) c.appendChild(k.h('i', { class: 'p40-x', text: '\u00D7' }));
      c.setAttribute('aria-label', P40.nm(i) + (p ? ' ' + P40.pname(p) : ''));
    }
  }
  return { el: el, draw: draw };
}

/* ================= tic-tac-toe with counters ================= */
DSA.viz('p40-ttt', function (body, k) {
  var n = 3, S, note = p40Note(k), vars = k.vars();
  var grid = k.h('div', { class: 'p40-ttt' });
  function reset() {
    S = { cells: [], rows: [], cols: [], diag: 0, anti: 0, turn: 'X', status: 'playing', hist: [], touched: [], win: null, filled: 0 };
    for (var i = 0; i < n; i++) { S.cells.push(new Array(n).fill(null)); S.rows.push(0); S.cols.push(0); }
  }
  function sg(v) { return v > 0 ? '+' + v : v < 0 ? '\u2212' + (-v) : '0'; }
  function count(r, c, s) {
    S.rows[r] += s; S.cols[c] += s; S.touched = ['r' + r, 'c' + c];
    if (r === c) { S.diag += s; S.touched.push('d'); }
    if (r + c === n - 1) { S.anti += s; S.touched.push('a'); }
  }
  function winLine() {
    for (var i = 0; i < n; i++) { if (Math.abs(S.rows[i]) === n) return 'r' + i; if (Math.abs(S.cols[i]) === n) return 'c' + i; }
    if (Math.abs(S.diag) === n) return 'd';
    if (Math.abs(S.anti) === n) return 'a';
    return null;
  }
  function onLine(id, r, c) { return id === 'r' + r || id === 'c' + c || (id === 'd' && r === c) || (id === 'a' && r + c === n - 1); }
  function lineName(id) { return id === 'd' ? 'the diagonal' : id === 'a' ? 'the anti-diagonal' : (id[0] === 'r' ? 'row ' : 'column ') + id.slice(1); }
  function ctr(id, v) {
    var cls = 'p40-ctr' + (S.win === id ? ' s-done' : S.touched.indexOf(id) >= 0 ? ' s-active' : '');
    var lab = id === 'd' ? '\u2198 diag' : id === 'a' ? '\u2199 anti' : (id[0] === 'r' ? 'row ' : 'col ') + id.slice(1);
    return k.h('div', { class: cls, title: lab }, lab, k.h('b', { text: sg(v) }));
  }
  function draw(say, bad) {
    grid.textContent = '';
    grid.style.gridTemplateColumns = 'repeat(' + n + ', minmax(0,' + (n === 3 ? 76 : 62) + 'px)) auto';
    for (var j = 0; j < n; j++) grid.appendChild(k.h('div'));
    grid.appendChild(ctr('a', S.anti));
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        (function (r, c) {
          var m = S.cells[r][c], last = S.hist.length && S.hist[S.hist.length - 1][0] === r && S.hist[S.hist.length - 1][1] === c;
          var cls = 'p40-cell' + (m ? ' ' + m.toLowerCase() : '') + (S.win && onLine(S.win, r, c) ? ' s-done' : last ? ' s-active' : '') + (bad && bad[0] === r && bad[1] === c ? ' s-bad' : '');
          var b = k.h('button', { type: 'button', class: cls, text: m || '', 'aria-label': 'row ' + r + ' column ' + c + (m ? ' ' + m : ' empty') });
          b.addEventListener('click', function () { tap(r, c); });
          grid.appendChild(b);
        })(r, c);
      }
      grid.appendChild(ctr('r' + r, S.rows[r]));
    }
    for (var q = 0; q < n; q++) grid.appendChild(ctr('c' + q, S.cols[q]));
    grid.appendChild(ctr('d', S.diag));
    vars.set({ 'to move': S.status === 'playing' ? S.turn : '\u2013', status: S.status === 'playing' ? 'in progress' : S.status, 'counters changed': S.touched.length || 0, 'a full scan reads': (2 * n + 2) * n + ' cells' });
    note.say(say);
  }
  function tap(r, c) {
    if (S.status !== 'playing') { draw('<b>Refused:</b> the game is over (' + S.status + '). <code>play</code> checks the status first, so nothing changes. Press Undo or Reset.', [r, c]); return; }
    if (S.cells[r][c]) { draw('<b>Refused:</b> (' + r + ',' + c + ') is taken by ' + S.cells[r][c] + '. The board, the counters and the turn stay as they were, and it is still ' + S.turn + '\u2019s move.', [r, c]); return; }
    var m = S.turn, s = m === 'X' ? 1 : -1;
    S.cells[r][c] = m; S.hist.push([r, c]); S.filled++;
    count(r, c, s);
    var w = winLine(), msg = '<b>' + m + '</b> at (' + r + ',' + c + '): ' + (s > 0 ? 'add 1 to' : 'subtract 1 from') + ' ' + S.touched.map(lineName).join(', ') + '. ';
    if (w) { S.win = w; S.status = m + ' WON'; msg += lineName(w).charAt(0).toUpperCase() + lineName(w).slice(1) + ' reached <b>' + sg(m === 'X' ? n : -n) + '</b>, which is \u00B1' + n + ': ' + m + ' wins. The code saw it by reading ' + S.touched.length + ' numbers, without looking at the board.'; }
    else if (S.filled === n * n) { S.status = 'DRAW'; msg += 'All ' + (n * n) + ' cells are full and no counter reached \u00B1' + n + ': a draw.'; }
    else msg += 'No counter reached \u00B1' + n + ', so nobody has won yet. A line that holds both marks can never reach \u00B1' + n + ' again.';
    S.turn = m === 'X' ? 'O' : 'X';
    draw(msg);
  }
  function undo() {
    if (!S.hist.length) { draw('Nothing to undo: the board is empty.'); return; }
    var l = S.hist.pop(), r = l[0], c = l[1], m = S.cells[r][c];
    count(r, c, m === 'X' ? -1 : 1);
    S.cells[r][c] = null; S.filled--; S.turn = m; S.status = 'playing'; S.win = null;
    draw('<b>Undo</b> took back ' + m + ' at (' + r + ',' + c + ') and ' + (m === 'X' ? 'subtracted 1 from' : 'added 1 to') + ' the same ' + S.touched.length + ' counters, so they are exactly as before that move. It is ' + m + '\u2019s turn again.');
  }
  var size = k.seg([['3', '3 \u00D7 3'], ['4', '4 \u00D7 4']], '3', function (v) { n = +v; reset(); draw('A new ' + n + ' \u00D7 ' + n + ' game: ' + n + ' in a row wins. ' + (2 * n + 2) + ' counters, all 0. X moves first.'); }, {
    name: 'Board size',
    help: 'Picks a 3 \u00D7 3 or a 4 \u00D7 4 board, where you need 3 or 4 in a row. The same code handles both: a line wins when its counter reaches \u00B1N. Watch the "full scan" chip grow while the counters changed per move stay at 2 to 4.'
  });
  k.explain('Tap a cell', 'Plays the mark whose turn it is (X first, then O, in turn). The 2 to 4 counters of that cell\u2019s lines light up: +1 for X, \u22121 for O. A counter at \u00B1N is a win. Tap a taken cell, or any cell after the game ends, to see a refusal.');
  grid.setAttribute('data-help', '');
  body.appendChild(k.tools(size, k.button('Undo', undo, null, 'Takes back the last mark and reverses the same counters, so undo is O(1) too. You can undo past a win.'),
    k.button('Reset', function () { reset(); draw('A new game. All counters are 0. X moves first.'); })));
  body.appendChild(vars.el);
  body.appendChild(k.stage(grid));
  body.appendChild(k.legend([['active', 'last move and the counters it changed'], ['done', 'winning line'], ['bad', 'refused']]));
  body.appendChild(note);
  reset();
  draw('X moves first. Tap a cell. Each row, column and diagonal has a counter (shown on the edge): X adds 1, O subtracts 1.');
});

/* ================= class diagram: tic-tac-toe, then chess ================= */
var P40_POS = {
  Player: [85, 30], Game: [310, 30],
  Board: [75, 140], Status: [230, 140], Undo: [370, 140], Counters: [370, 140],
  Piece: [75, 250], Mark: [75, 250], Move: [370, 250],
  PieceType: [85, 360], Position: [235, 360],
  MoveRule: [85, 470],
  /* extension boxes: hidden until one extension shows one */
  Compound: [330, 470], Chooser: [330, 470], Clock: [330, 470], Listener: [330, 470], Pgn: [330, 470]
};
function p40Cls(id, name, kind, fields, methods) { var p = P40_POS[id]; return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] }; }
function p40TttClasses() {
  return [
    p40Cls('Player', 'Player', 'record', ['name, mark']),
    p40Cls('Game', 'TicTacToe', null, ['turn, status', 'history'], ['+ play(p, r, c)', '+ undo()']),
    p40Cls('Board', 'Board', null, ['n, cells[][]'], ['+ empty(r, c)']),
    p40Cls('Status', 'TttStatus', 'enum', ['IN_PROGRESS, X_WON', 'O_WON, DRAW']),
    p40Cls('Counters', 'LineCounters', null, ['rows[], cols[]', 'diag, anti'], ['+ add(move): won?']),
    p40Cls('Mark', 'Mark', 'enum', ['X, O']),
    p40Cls('Move', 'Move', 'record', ['row, col, mark'])
  ];
}
function p40TttRels() {
  return [
    { from: 'Game', to: 'Player', type: 'association', toMult: '2' },
    { from: 'Game', to: 'Board', type: 'composition' },
    { from: 'Game', to: 'Status', type: 'association', directed: true },
    { from: 'Game', to: 'Counters', type: 'composition' },
    { from: 'Board', to: 'Mark', type: 'association', directed: true, toMult: '*' },
    { from: 'Move', to: 'Mark', type: 'association', directed: true }
  ];
}
function p40ChessClasses() {
  return [
    p40Cls('Player', 'ChessPlayer', 'record', ['name, color']),
    p40Cls('Game', 'Game', null, ['turn, status', 'castling, enPassant'], ['+ play(from, to)', '+ legalMoves()', '+ undo(), redo()']),
    p40Cls('Board', 'Board', null, ['Piece[64]'], ['+ attackerOf(sq, c)']),
    p40Cls('Status', 'Status', 'enum', ['ACTIVE, CHECK, …']),
    p40Cls('Undo', 'Undo', 'record', ['move, castling', 'enPassant, …']),
    p40Cls('Piece', 'Piece', 'record', ['type, color']),
    p40Cls('Move', 'Move', 'record', ['from, to, piece', 'captured, flag']),
    p40Cls('PieceType', 'PieceType', 'enum', ['PAWN … KING', 'rule, value']),
    p40Cls('Position', 'Position', 'record', ['file, rank']),
    p40Cls('MoveRule', 'MoveRule', 'interface', null, ['+ generate(...)'])
  ];
}
function p40ChessRels() {
  return [
    { from: 'Game', to: 'Player', type: 'association', toMult: '2' },
    { from: 'Game', to: 'Board', type: 'composition' },
    { from: 'Game', to: 'Status', type: 'association', directed: true },
    { from: 'Game', to: 'Undo', type: 'composition', toMult: '*' },
    { from: 'Undo', to: 'Move', type: 'association', directed: true },
    { from: 'Board', to: 'Piece', type: 'association', directed: true, toMult: '*' },
    { from: 'Move', to: 'Piece', type: 'association', directed: true },
    { from: 'Piece', to: 'PieceType', type: 'association', directed: true },
    { from: 'PieceType', to: 'MoveRule', type: 'association', directed: true },
    { from: 'Move', to: 'Position', type: 'association', directed: true, toMult: '2' }
  ];
}
var P40_ROLE = {
  ttt: {
    Player: ['Player', 'A name and a <b>Mark</b> (X or O). The game holds two and checks that the one calling <code>play</code> is the one whose turn it is.', ['Game', 'Mark']],
    Game: ['TicTacToe', 'The game: whose turn it is, the status, the history of moves (for undo). <code>play(p, r, c)</code> refuses with a reason (game over, not your turn, outside, taken), then places the mark, asks the counters "won?", and passes the turn.', ['Player', 'Board', 'Status', 'Counters']],
    Board: ['Board', 'An N \u00D7 N grid of cells, each empty or holding a <b>Mark</b>. It knows nothing about winning.', ['Game', 'Mark']],
    Status: ['TttStatus', 'An <b>enum</b>: IN_PROGRESS, X_WON, O_WON, DRAW. Set by the game after each move.', ['Game']],
    Counters: ['LineCounters', 'One number per row, per column and per diagonal: +1 for X, \u22121 for O. <code>add(move)</code> changes 2 to 4 of them and says "won" when one reaches \u00B1N. That is O(1) per move instead of scanning the board.', ['Game']],
    Mark: ['Mark', 'An <b>enum</b>: X or O.', ['Board', 'Player', 'Move']],
    Move: ['Move', 'A <b>record</b>: row, column, mark. The history keeps them, so undo knows which cell and which counters to reverse.', ['Mark', 'Game']]
  },
  chess: {
    Player: ['ChessPlayer', 'Was <b>Player</b>: the same idea, a name and a side. The side is now a <b>Color</b> (White or Black) instead of a Mark.', ['Game']],
    Game: ['Game', 'Was <b>TicTacToe</b>, and the same shape: turn, status, history, <code>play</code> that refuses with a reason, <code>undo</code>. New inside: castling rights, the en-passant square, legal-move generation (pseudo-legal moves filtered by "does my king stay safe?"), and <code>why(from, to)</code> for refusals.', ['Player', 'Board', 'Status', 'Undo']],
    Board: ['Board', 'Same role, bigger job: 64 squares of <b>Piece</b>s, plus <code>attackerOf(square, colour)</code>, which check, castling and the legality filter all use.', ['Game', 'Piece']],
    Status: ['Status', 'Was <b>TttStatus</b>. Now ACTIVE, CHECK, CHECKMATE, STALEMATE, RESIGNED, DRAW. Checkmate and stalemate need "does the side to move have any legal move?", so a counter cannot decide them.', ['Game']],
    Undo: ['Undo', '<b>New.</b> One entry of the history stack: the move plus what the move overwrote (castling rights, en-passant square, half-move clock, status). With it, <code>unmake</code> restores the position exactly. This is the Command pattern.', ['Game', 'Move']],
    Piece: ['Piece', '<b>New.</b> A <b>record</b>: a type and a colour. It has no position and no "has moved" flag; the board knows where it is and the game knows the castling rights. That keeps it immutable and easy to undo.', ['Board', 'PieceType', 'Move']],
    Move: ['Move', 'Was row, col, mark. Now from, to, the piece, the captured piece, a flag (normal, double step, en passant, castles, promotion) and the promotion type.', ['Undo', 'Piece', 'Position']],
    PieceType: ['PieceType', '<b>New.</b> An <b>enum</b>: PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING. Each holds its value and its <b>MoveRule</b>.', ['Piece', 'MoveRule']],
    Position: ['Position', '<b>New.</b> A <b>record</b> (file, rank), written e4. A value object: two positions with the same file and rank are equal, so it works as a map key.', ['Move']],
    MoveRule: ['MoveRule', '<b>New.</b> An <b>interface</b> (a strategy). Three implementations: <b>Slider</b> (rook, bishop, queen walk rays), <b>Leaper</b> (knight and king jump), <b>PawnRule</b>.', ['PieceType']]
  }
};
var P40_CHANGE = { Player: 'compare', Game: 'active', Board: 'active', Status: 'active', Move: 'active', Undo: 'done', Piece: 'done', PieceType: 'done', Position: 'done', MoveRule: 'done' };

DSA.viz('p40-classes', function (body, k) {
  var note = p40Note(k), mode = 'ttt', cd = null, stage = k.stage(), legend = k.h('div');
  k.explain('Tap a class', 'Lights up that class and the classes it works with, and the caption says what it holds and does. On a phone the boxes show names only; the members are in the caption and on hover.');
  function build() {
    stage.textContent = '';
    cd = mode === 'ttt'
      ? k.classDiagram({ label: 'tic-tac-toe classes', classes: p40TttClasses(), relations: p40TttRels(), maxBox: 200 })
      : k.classDiagram({ label: 'chess classes', classes: p40ChessClasses(), relations: p40ChessRels(), maxBox: 200 });
    cd.el.setAttribute('data-help', '');
    cd.onClass(function (id) {
      var r = P40_ROLE[mode][id], m = {};
      if (!r) return;
      Object.keys(P40_ROLE[mode]).forEach(function (x) { m[x] = 'dim'; });
      r[2].forEach(function (x) { m[x] = 'compare'; });
      m[id] = 'active';
      cd.set(m);
      legend.textContent = ''; legend.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
      note.say('<b>' + r[0] + '.</b> ' + r[1]);
    });
    stage.appendChild(cd.el);
    show();
  }
  function show() {
    legend.textContent = '';
    if (mode === 'ttt') {
      cd.set({});
      note.say('<b>Tic-tac-toe</b>, seven small classes. <b>TicTacToe</b> (the game) owns a <b>Board</b> and the <b>LineCounters</b>, knows the two <b>Player</b>s and the <b>TttStatus</b>. A <b>Move</b> is a row, a column and a mark. Tap a class, or switch to chess.');
    } else {
      cd.set(P40_CHANGE);
      legend.appendChild(k.legend([['compare', 'same role, renamed type'], ['active', 'same role, grows'], ['done', 'new for chess']]));
      note.say('<b>Chess.</b> The shape carried over: a game with a turn, a status, a board, players, moves, a history and <code>play</code> that refuses with a reason. What changed: a cell now holds a <b>Piece</b> with a <b>PieceType</b> whose <b>MoveRule</b> generates moves; a move goes from a <b>Position</b> to another; the history holds <b>Undo</b> records. <b>LineCounters</b> is gone: checkmate needs "no legal move left", which no counter can tell.');
    }
  }
  body.appendChild(k.tools(k.seg([['ttt', 'Tic-tac-toe'], ['chess', 'Chess: what changed']], mode, function (v) { mode = v; build(); }, {
    name: 'Tic-tac-toe / Chess',
    help: 'Switches between the two designs. In the chess view, colour says what happened to each class: renamed type (orange), same role but more inside (purple), new (green). Classes that only tic-tac-toe needed are gone.'
  })));
  body.appendChild(stage);
  body.appendChild(legend);
  body.appendChild(note);
  build();
});

/* ================= the chess board ================= */
var P40_PRESETS = {
  opening: { label: 'Opening', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    intro: 'The starting position. White moves first. Tap a white piece to see its legal moves: the knights can jump, the pawns can go one or two squares, and nothing else can move yet. White has 20 legal first moves.' },
  pin: { label: 'Pinned piece', fen: '4k3/4r3/8/b7/8/8/3NR3/4K3 w - - 0 1',
    intro: 'White\u2019s knight on d2 stands between its king (e1) and the black bishop on a5, and the rook on e2 stands between the king and the black rook on e7. Both are <b>pinned</b>. Tap the knight: every jump would expose the king. Tap the rook: it may still move along the e-file.' },
  castle: { label: 'Castling', fen: 'r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1',
    intro: 'Castling is a king move of two squares towards a rook, which then jumps over the king. Here White may castle long (to c1) but not short (to g1): the black bishop on c4 attacks f1, a square the king must cross. Tap the king.' },
  ep: { label: 'En passant', fen: 'rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3',
    intro: 'Black\u2019s pawn has just moved two squares, from d7 to d5, passing d6. White\u2019s pawn on e5 may capture it <b>as if it had moved one square</b>: e5 takes on d6 and the d5 pawn leaves the board. This is <i>en passant</i>, and it is allowed only on this move. Tap the e5 pawn.' },
  mate: { label: 'Mate in 1', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    intro: 'White to move and checkmate in one. The black king on g8 is boxed in by its own pawns. Find the rook move that attacks the king when the king has no square to go to and nothing can block or capture.' }
};
DSA.viz('p40-board', function (body, k) {
  var key = 'opening', g, sel = -1, last = [], miss = -1, note = p40Note(k), vars = k.vars();
  var board = p40Board(k, tap);
  function load(kk) { key = kk; g = new P40.Game(P40_PRESETS[kk].fen); sel = -1; last = []; miss = -1; }
  function listSan(ms) {
    var seen = {}, out = [];
    ms.forEach(function (m) { if (m.promo && m.promo !== 'q') return; var s = g.san(m); if (!seen[s]) { seen[s] = 1; out.push(s); } });
    return out.join(', ');
  }
  function statusText() {
    if (g.status === 'CHECKMATE') return '<b>Checkmate.</b> ' + P40.title(g.turn) + ' is in check and has no legal move. ' + P40.title(g.winner) + ' wins. The game refuses any further move; press Undo to take it back.';
    if (g.status === 'STALEMATE') return '<b>Stalemate.</b> ' + P40.title(g.turn) + ' is not in check but has no legal move: the game is a draw.';
    if (g.status === 'CHECK') return P40.title(g.turn) + ' is <b>in check</b> (the king glows red): only moves that end the check are legal.';
    return '';
  }
  function draw(say) {
    var mk = { sel: sel, last: last, miss: miss, dots: [], xs: [], epSq: g.ep };
    if (sel >= 0) {
      mk.dots = g.legalFrom(sel).map(function (m) { return m.to; });
      mk.xs = g.refusedFrom(sel).map(function (m) { return m.to; });
    }
    board.draw(g, mk);
    vars.set({ 'to move': P40.title(g.turn), status: g.status, castling: g.rights(), 'en passant': g.ep < 0 ? '\u2013' : P40.nm(g.ep), moves: g.sans.length ? g.sans.join(' ') : '\u2013' });
    note.say(say);
  }
  function select(i) {
    sel = i; miss = -1;
    var p = g.b[i], ok = g.legalFrom(i), bad = g.refusedFrom(i);
    var s = 'The ' + P40.NOUN[p.t] + ' on ' + P40.nm(i) + ': ';
    s += ok.length ? '<b>' + ok.length + ' legal move' + (ok.length > 1 ? 's' : '') + '</b> (' + listSan(ok) + '), the green dots.' : '<b>no legal move</b>.';
    if (bad.length) s += ' Its own rule also allows ' + bad.map(function (m) { return P40.nm(m.to); }).join(', ') + ' (red \u00D7), but each would leave the ' + P40.title(g.turn).toLowerCase() + ' king attacked, so the legality filter drops ' + (bad.length > 1 ? 'them' : 'it') + '. Tap one to see why.';
    if (p.t === 'p' && ok.some(function (m) { return m.flag === 'e'; })) s += ' The ring on ' + P40.nm(g.ep) + ' is the en passant capture.';
    if (p.t === 'k' && ok.some(function (m) { return m.flag === 'K' || m.flag === 'Q'; })) s += ' A two-square king move is castling.';
    if (p.t === 'k' && g.b[i] && (g.castling & (g.turn === 'w' ? 3 : 12))) {
      var shortP = g.castleProblem(g.turn, true), longP = g.castleProblem(g.turn, false);
      if (shortP && !/no short/.test(shortP)) s += ' Short castling is refused: ' + shortP + '.';
      if (longP && !/no long/.test(longP)) s += ' Long castling is refused: ' + longP + '.';
    }
    draw(s);
  }
  function tap(i) {
    var p = g.b[i];
    if (sel < 0 || i === sel || (p && p.c === g.turn)) {
      if (i === sel) { sel = -1; draw('Nothing selected. Tap a ' + P40.title(g.turn).toLowerCase() + ' piece.'); return; }
      if (!p) { draw('No piece on ' + P40.nm(i) + '. Tap a ' + P40.title(g.turn).toLowerCase() + ' piece first, then where it should go.'); return; }
      if (g.over()) { sel = -1; draw('<b>Refused:</b> the game is over (' + g.status + '). ' + statusText()); return; }
      if (p.c !== g.turn) { sel = -1; miss = i; draw('<b>Refused:</b> ' + g.why(i, i) + '. Turn order is the first check <code>play</code> makes.'); return; }
      select(i); return;
    }
    var from = sel, r = g.play(from, i);
    if (!r.ok) { miss = i; draw('<b>Refused: ' + r.msg + '.</b> Nothing changed; the ' + P40.NOUN[g.b[from].t] + ' is still selected. ' + (/pinned|in check|into check/.test(r.msg) ? 'The piece\u2019s own rule allows this square; the legality filter (make the move, test the king, unmake) refused it.' : '')); return; }
    var m = r.m;
    last = [m.from, m.to]; sel = -1; miss = -1;
    var extra = m.flag === 'e' ? ' En passant: the pawn moved to ' + P40.nm(m.to) + ' and the black pawn on ' + P40.nm(P40.at(m.to % 8, m.from >> 3)) + ' was taken off.' :
      m.flag === 'K' || m.flag === 'Q' ? ' Castling: the king moved two squares and the rook jumped over it. Both of ' + P40.title(m.p.c) + '\u2019s castling rights are gone now.' :
      m.flag === 'P' ? ' Promotion: the pawn became a queen (this board always picks a queen; the code also allows rook, bishop or knight).' :
      m.flag === 'd' ? ' A double step: ' + P40.nm(g.ep) + ' is now the en-passant square, for one move only.' : '';
    draw('Played <b>' + r.san + '</b>.' + extra + ' ' + (statusText() || 'Now ' + P40.title(g.turn) + ' to move.'));
  }
  var seg = k.seg(Object.keys(P40_PRESETS).map(function (x) { return [x, P40_PRESETS[x].label]; }), key, function (v) { load(v); draw(P40_PRESETS[v].intro); }, {
    name: 'Position',
    help: 'Loads one of five positions, each showing one rule: the start, a pinned piece, castling allowed on one side and refused on the other, en passant, and a mate in one. You then play both sides.'
  });
  k.explain('Tap a square', 'Tap a piece of the side to move: green dots are its legal moves, red crosses are moves its own rule allows but that would leave its king attacked. Tap a dot to play the move, or any other square to see the exact reason it is refused. A pawn that reaches the last rank becomes a queen.');
  board.el.setAttribute('data-help', '');
  var undoB = k.button('Undo', function () {
    var u = g.undoMove(); sel = -1; miss = -1;
    if (!u) { draw('Nothing to undo: this is the preset position.'); return; }
    last = g.hist.length ? [g.hist[g.hist.length - 1].m.from, g.hist[g.hist.length - 1].m.to] : [];
    draw('<b>Undo</b> took back ' + P40.nm(u.m.from) + '-' + P40.nm(u.m.to) + ': the piece went back' + (u.m.cap ? ', the captured ' + P40.NOUN[u.m.cap.t] + ' returned' : '') + ', and castling rights (' + g.rights() + '), the en-passant square and the status came back from the Undo record.');
  }, null, 'Takes back the last move using its Undo record: pieces, captured piece, castling rights, en-passant square and status all return to what they were.');
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(undoB, k.button('Reset', function () { load(key); draw(P40_PRESETS[key].intro); })));
  body.appendChild(vars.el);
  body.appendChild(k.stage(board.el));
  body.appendChild(k.legend([['done', 'legal move'], ['bad', 'refused: king would be attacked'], ['active', 'selected piece'], ['compare', 'last move']]));
  body.appendChild(note);
  load(key);
  draw(P40_PRESETS[key].intro);
});

/* ================= key flows ================= */
DSA.viz('p40-flows', function (body, k) {
  var ACT = [{ id: 'p', name: 'Player', short: 'Player' }, { id: 'g', name: 'Game', short: 'Game' }, { id: 'r', name: 'MoveRule', short: 'Rule' }, { id: 'b', name: 'Board', short: 'Board' }];
  var FLOWS = {
    legal: { intro: 'The start position. White asks for g1-f3: the knight on g1 to f3.', msgs: [
      { from: 'p', to: 'g', text: 'play("g1f3")', note: 'The player\u2019s client calls <code>play</code>. First the cheap checks: the game is not over, there is a piece on g1, and it is White\u2019s.' },
      { from: 'g', to: 'r', text: 'generate(g1)', note: 'The game asks the knight\u2019s rule, a <b>Leaper</b> with the eight L-shaped jumps, for its pseudo-legal moves (moves the piece itself allows, before thinking about the king).' },
      { from: 'r', to: 'b', text: 'get(e2, f3, h3)', note: 'For each jump that stays on the board, the rule asks the board what is there: e2 holds a white pawn (no), f3 and h3 are empty (yes).' },
      { from: 'r', to: 'g', text: '[Nf3, Nh3]', kind: 'return', note: 'Two pseudo-legal moves come back. f3 is one of them.' },
      { from: 'g', to: 'b', text: 'make(Nf3)', note: '<b>The legality filter.</b> The game makes the move on the board for real, pushing an Undo record.' },
      { from: 'g', to: 'b', text: 'attackerOf(e1)', note: 'Is White\u2019s king on e1 attacked by any black piece now? The board looks outwards from e1 along the eight rays, the knight jumps and the pawn diagonals.' },
      { from: 'b', to: 'g', text: 'none', kind: 'return', note: 'Nobody attacks e1, so the move is legal.' },
      { from: 'g', to: 'g', text: 'unmake(); make(Nf3)', note: 'The test move is taken back (the Undo record restores everything), then the chosen move is made, the redo stack is cleared, and the status is worked out for Black: not in check, has moves, so ACTIVE.' },
      { from: 'g', to: 'p', text: 'ok: "Nf3"', kind: 'return', note: 'The reply carries the move in standard notation, Nf3, ready for the move list and the PGN export.' }
    ] },
    pinned: { intro: 'The pinned-piece position: White asks for d2-f3, a knight jump.', msgs: [
      { from: 'p', to: 'g', text: 'play("d2f3")', note: 'Same start: the game is not over, there is a white knight on d2, and it is White\u2019s move.' },
      { from: 'g', to: 'r', text: 'generate(d2)', note: 'The knight\u2019s Leaper rule lists its jumps from d2.' },
      { from: 'r', to: 'g', text: '[Nb1, Nb3, Nc4, Ne4, Nf1, Nf3]', kind: 'return', note: 'Six pseudo-legal moves, f3 among them. The knight\u2019s rule cannot know about the king; that is not its job.' },
      { from: 'g', to: 'b', text: 'make(Nf3)', note: 'The filter makes the move.' },
      { from: 'g', to: 'b', text: 'attackerOf(e1)', note: 'With the knight gone from d2, the diagonal a5-b4-c3-d2-e1 is open.' },
      { from: 'b', to: 'g', text: 'bishop on a5', kind: 'return', note: 'The black bishop on a5 now attacks the king, so this move is illegal.' },
      { from: 'g', to: 'b', text: 'unmake()', note: 'Taken back. Every one of the six jumps fails the same test, so this knight has no legal move at all.' },
      { from: 'g', to: 'g', text: 'why(d2, f3)', note: 'Because the move is not legal, the game works out the reason for the player: the move is in the piece\u2019s own list, the king was not in check before, so the piece must be pinned. It names the attacker.' },
      { from: 'g', to: 'p', text: 'refused: "pinned …"', kind: 'return', note: '"The knight on d2 is pinned: moving it would expose your king on e1 to the bishop on a5." Nothing on the board changed.' }
    ] },
    mate: { intro: 'The mate-in-1 position: White asks for a1-a8.', msgs: [
      { from: 'p', to: 'g', text: 'play("a1a8")', note: 'White\u2019s rook on a1 to a8, the back rank.' },
      { from: 'g', to: 'r', text: 'generate(a1)', note: 'The rook\u2019s rule is a <b>Slider</b> over the four straight directions: it walks each ray until the edge or a piece.' },
      { from: 'r', to: 'g', text: '[…, Ra8, …]', kind: 'return', note: 'Up the a-file the squares a2 to a8 are empty, so a8 is in the list.' },
      { from: 'g', to: 'b', text: 'make, attackerOf(g1)', note: 'The filter: after Ra8, is White\u2019s king on g1 attacked? No. The move is legal, and it is made for real.' },
      { from: 'g', to: 'g', text: 'computeStatus()', note: 'Now it is Black\u2019s turn, and the status is worked out from two questions.' },
      { from: 'g', to: 'b', text: 'attackerOf(g8)', note: 'Question 1: is Black\u2019s king in check?' },
      { from: 'b', to: 'g', text: 'rook on a8', kind: 'return', note: 'Yes: the rook on a8 attacks g8 along the empty eighth rank.' },
      { from: 'g', to: 'g', text: 'legalMoves() = []', note: 'Question 2: does Black have any legal move? The king\u2019s squares f8 and h8 are on the rook\u2019s rank, f7, g7 and h7 hold black pawns, and no black piece can capture the rook or block. So no.' },
      { from: 'g', to: 'p', text: 'ok: "Ra8#", CHECKMATE', kind: 'return', note: 'In check and no legal move: <b>CHECKMATE</b>, White wins. Not in check and no legal move would have been STALEMATE, a draw. From here every <code>play</code> is refused.' }
    ] }
  };
  var key = 'legal', stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    seq = k.sequence({ actors: ACT, messages: FLOWS[kk].msgs, label: 'sequence: ' + kk });
    stage.appendChild(seq.el);
    var frames = [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
    return frames;
  }
  body.appendChild(k.tools(k.seg([['legal', 'Legal move'], ['pinned', 'Pinned: refused'], ['mate', 'Checkmate']], key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Flow',
    help: 'Picks one of three runs of the same <code>play</code> call: a legal move, a move refused because the piece is pinned, and a move that mates. The first four messages are the same each time; the difference is what the board answers.'
  })));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1700, draw: function (f) { seq.show(f.i); } });
});

/* ================= game status state machine ================= */
DSA.viz('p40-states', function (body, k) {
  var sm = k.stateMachine({
    label: 'game status',
    states: [
      { id: 'act', name: 'ACTIVE', x: 58, y: 200, initial: true },
      { id: 'chk', name: 'CHECK', x: 384, y: 200 },
      { id: 'mate', name: 'CHECKMATE', x: 221, y: 20, final: true },
      { id: 'stale', name: 'STALEMATE', x: 221, y: 105, final: true },
      { id: 'res', name: 'RESIGNED', x: 221, y: 295, final: true },
      { id: 'draw', name: 'DRAW', x: 221, y: 380, final: true }
    ],
    transitions: [
      { from: 'act', to: 'chk', event: 'check', note: 'The move just played attacks the opponent\u2019s king. The opponent must answer the check.' },
      { from: 'chk', to: 'act', event: 'quiet', note: 'The reply got out of check (moved the king, blocked or captured) and gives no check back.' },
      { from: 'act', to: 'act', event: 'quiet', side: 'bottom', note: 'A move that gives no check, and the opponent still has a legal move. Most moves are this.' },
      { from: 'chk', to: 'chk', event: 'check', side: 'bottom', note: 'The reply got out of check and gives check back.' },
      { from: 'act', to: 'mate', event: 'mate', note: 'The opponent is in check and has no legal move: the mover wins.' },
      { from: 'chk', to: 'mate', event: 'mate', note: 'Even a reply to a check can deliver mate.' },
      { from: 'act', to: 'stale', event: 'stalemate', note: 'The opponent is not in check but has no legal move: a draw.' },
      { from: 'chk', to: 'stale', event: 'stalemate', note: 'Rare, but possible: the reply to a check leaves the other side with no move and no check.' },
      { from: 'act', to: 'res', event: 'resign', note: 'A player gives up. Not a move, so it can come at any time while the game is live.' },
      { from: 'chk', to: 'res', event: 'resign', note: 'Resigning while in check is allowed too.' },
      { from: 'act', to: 'draw', event: 'draw', note: 'Both players agree to a draw.' },
      { from: 'chk', to: 'draw', event: 'draw', note: 'An agreed draw is allowed in any live state.' }
    ]
  });
  var ctl = k.stateButtons(sm, [['quiet', 'Quiet move'], ['check', 'Move gives check'], ['mate', 'Move mates'], ['stalemate', 'Move stalemates'], ['resign', 'Resign'], ['draw', 'Agree draw']], {
    name: 'Event buttons',
    help: 'Each button is something that can happen to the game. The four move buttons stand for the status the code computes after a move (from two questions: is the side to move in check, and has it any legal move). If the current state has no arrow for the event, the state flashes red and the caption says it was refused. Reset starts a new game.',
    say: function (res) {
      if (res.reset) return 'A new game: <b>ACTIVE</b>. Try "Move gives check", then "Move mates". Then try any button: a finished game refuses everything.';
      if (!res.ok) return '<b>Refused.</b> ' + res.reason + '. The game is over, so <code>play</code>, <code>resign</code> and <code>agreeDraw</code> all return "the game is over". Press Reset.';
      return null;
    }
  });
  body.appendChild(ctl.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(ctl.note);
});

/* ================= undo / redo ================= */
DSA.viz('p40-history', function (body, k) {
  var FEN = 'r3k2r/1P6/8/3pP3/8/8/8/R3K2R w KQkq d6 0 1';
  var SCRIPT = ['e5d6', 'e8g8', 'b7a8', 'f8a8', 'e1c1'];
  var g, note = p40Note(k), board = p40Board(k, null, true), histEl = k.h('ol', { class: 'p40-list' }), redoEl = k.h('ol', { class: 'p40-list' }), vars = k.vars();
  function reset() { g = new P40.Game(FEN); g.undoInfo = []; }
  function capText(u) { return u.m.cap ? P40.NOUN[u.m.cap.t] : '\u2013'; }
  function draw(say, hot) {
    var top = g.hist.length ? g.hist[g.hist.length - 1].m : null;
    board.draw(g, { last: top ? [top.from, top.to] : [] });
    histEl.textContent = '';
    if (!g.hist.length) histEl.appendChild(k.h('li', { class: 's-dim' }, k.h('span', { text: 'empty: the start position' })));
    for (var i = g.hist.length - 1; i >= 0; i--) {
      var u = g.hist[i];
      histEl.appendChild(k.h('li', { class: i === g.hist.length - 1 ? (hot === 'push' ? 's-active' : 's-compare') : '' },
        k.h('b', { text: g.sans[i] }),
        k.h('span', { text: 'took: ' + capText(u) + ' \u00B7 rights were ' + (function () { var s = ''; if (u.castling & 1) s += 'K'; if (u.castling & 2) s += 'Q'; if (u.castling & 4) s += 'k'; if (u.castling & 8) s += 'q'; return s || '-'; })() + ' \u00B7 e.p. was ' + (u.ep < 0 ? '-' : P40.nm(u.ep)) })));
    }
    redoEl.textContent = '';
    if (!g.redo.length) redoEl.appendChild(k.h('li', { class: 's-dim' }, k.h('span', { text: 'empty' })));
    for (var j = g.redo.length - 1; j >= 0; j--) redoEl.appendChild(k.h('li', { class: j === g.redo.length - 1 && hot === 'redo' ? 's-frontier' : '' }, k.h('b', { text: P40.nm(g.redo[j].from) + '-' + P40.nm(g.redo[j].to) })));
    vars.set({ 'to move': P40.title(g.turn), castling: g.rights(), 'en passant': g.ep < 0 ? '\u2013' : P40.nm(g.ep), 'history size': g.hist.length, 'redo size': g.redo.length });
    note.say(say);
  }
  var WHAT = {
    e5d6: 'En passant: the white pawn moved e5 to d6 and removed the black pawn on <b>d5</b> (not on d6). The Undo record keeps the captured pawn and the old en-passant square d6, so undo can put both back.',
    e8g8: 'Black castled short: king e8 to g8 and rook h8 to f8, two pieces in one move. Black\u2019s rights <b>kq</b> are gone; the record keeps them.',
    b7a8: 'The pawn on b7 captured the rook on a8 <b>and</b> became a queen. Undo must put back a pawn on b7 (not a queen) and the black rook on a8.',
    f8a8: 'Black\u2019s rook took the new queen on a8.',
    e1c1: 'White castled long: king e1 to c1, rook a1 to d1. White\u2019s rights <b>KQ</b> are gone.'
  };
  function play() {
    if (g.redo.length) {
      var alt = g.legal().filter(function (m) { return !(m.from === g.redo[g.redo.length - 1].from && m.to === g.redo[g.redo.length - 1].to); })[0];
      var n = g.redo.length, san = g.apply(alt); g.redo = [];
      draw('Played a <b>different</b> move, ' + san + ', while the redo stack held ' + n + '. A new move starts a new future, so the redo stack is <b>cleared</b>: the old moves cannot be redone any more. Text editors behave the same way (page 43).', 'push');
      return;
    }
    var i = g.hist.length;
    if (i >= SCRIPT.length) { draw('The scripted game is over (5 moves). Undo some moves, then try Redo, or play a different move.'); return; }
    var u = SCRIPT[i], r = g.play(P40.sq(u.slice(0, 2)), P40.sq(u.slice(2, 4)));
    draw('Played <b>' + r.san + '</b>. ' + WHAT[u] + ' A new Undo record went on top of the history stack.', 'push');
  }
  function undo() {
    var u = g.undoMove();
    if (!u) { draw('Nothing to undo: the history stack is empty.'); return; }
    var m = u.m;
    var detail = m.flag === 'e' ? 'The pawn went back to ' + P40.nm(m.from) + ', the captured pawn back to ' + P40.nm(P40.at(m.to % 8, m.from >> 3)) + ', and the en-passant square back to ' + P40.nm(u.ep) + '.' :
      m.flag === 'K' || m.flag === 'Q' ? 'King and rook went back, and the castling rights came back from the record: ' + g.rights() + '.' :
      m.flag === 'P' ? 'A <b>pawn</b> went back to ' + P40.nm(m.from) + ' (the record keeps the moving piece, a pawn) and the captured ' + P40.NOUN[m.cap.t] + ' returned to ' + P40.nm(m.to) + '.' :
      'The ' + P40.NOUN[m.p.t] + ' went back to ' + P40.nm(m.from) + (m.cap ? ' and the captured ' + P40.NOUN[m.cap.t] + ' returned.' : '.');
    draw('<b>Undo</b> popped the top record and unmade it. ' + detail + ' The move went onto the redo stack.', 'redo');
  }
  function redo() {
    if (!g.redo.length) { draw('Nothing to redo: the redo stack is empty.'); return; }
    var m = g.redoMove();
    draw('<b>Redo</b> popped ' + P40.nm(m.from) + '-' + P40.nm(m.to) + ' from the redo stack and made it again (' + g.sans[g.sans.length - 1] + '). A fresh Undo record went on the history stack.', 'push');
  }
  var row = k.tools(k.button('Play a move', play), k.button('Undo', undo), k.button('Redo', redo), k.button('Reset', function () { reset(); draw('Back to the start. White to move. Castling rights KQkq; en-passant square d6 (Black has just played d7-d5).'); }));
  k.explain('Play a move / Undo / Redo', 'Play a move plays the next move of a 5-move script (en passant, both kinds of castling, a capture that promotes, a capture). If the redo stack is not empty, it plays a different move instead, which clears the redo stack. Undo pops the history stack and unmakes the move; Redo makes the top of the redo stack again.', row);
  body.appendChild(row);
  body.appendChild(vars.el);
  body.appendChild(k.stage(k.h('div', { class: 'p40-grid2' }, k.h('div', {}, board.el),
    k.h('div', { class: 'p40-box' }, k.h('div', { class: 'p40-h', text: 'History stack (top first)' }), histEl, k.h('div', { class: 'p40-h', text: 'Redo stack (top first)' }), redoEl))));
  body.appendChild(note);
  reset();
  draw('White to move. Black has just played d7-d5, so en passant is possible; both sides may still castle on both sides. Press "Play a move" five times, then Undo.');
});

/* ================= two moves for one turn ================= */
DSA.viz('p40-race', function (body, k) {
  function C(s) { return JSON.parse(JSON.stringify(s)); }
  var SC = {
    no: { title: 'Two tabs, no lock', fix: false, intro: 'Asha (White) has the game open in two browser tabs. Version 7, White to move. She clicks e4 in one tab and, a moment later, d4 in the other. Two server threads handle the two requests, with no lock.', start: { turn: 'White', version: 7, moves: [] }, steps: [
      ['tab 1', 'turn White \u2713, saw v7 = v7 \u2713', function () {}],
      ['tab 2', 'turn White \u2713, saw v7 = v7 \u2713', function () {}],
      ['tab 1', 'plays e4 \u2192 v8, Black to move', function (s) { s.moves.push('e4'); s.version = 8; s.turn = 'Black'; }],
      ['tab 2', 'plays d4 \u2192 v9', function (s) { s.moves.push('d4'); s.version = 9; s.turn = 'White?'; }],
      ['result', 'White moved twice', function () {}]
    ], notes: [
      'Tab 1\u2019s thread checks: it is White\u2019s turn, and the version the tab saw (7) is the current one.',
      'Before tab 1 writes, tab 2\u2019s thread makes the same checks on the same, soon stale, state. Both pass.',
      'Tab 1\u2019s thread plays e4. Version 8, Black to move.',
      'Tab 2\u2019s thread acts on its old check and plays d4 as well.',
      '<b>Broken.</b> White made two moves in one turn. This is a check-then-act race (page 11). The code reproduces it every time with a barrier between the check and the act.'
    ] },
    lock: { title: 'Lock + version', fix: true, intro: 'The same two clicks. Now <code>submit</code> holds the game\u2019s lock from the checks to the end of the move, and each request carries the version its tab saw.', start: { turn: 'White', version: 7, moves: [], lock: '\u2013' }, steps: [
      ['tab 1', 'takes the game\u2019s lock', function (s) { s.lock = 'tab 1'; }],
      ['tab 2', 'waits for the lock', function () {}],
      ['tab 1', 'checks pass; plays e4 \u2192 v8', function (s) { s.moves.push('e4'); s.version = 8; s.turn = 'Black'; }],
      ['tab 1', 'releases the lock', function (s) { s.lock = 'tab 2'; }],
      ['tab 2', 'not White\u2019s turn; saw v7 \u2260 v8 \u2192 refused', function (s) { s.lock = '\u2013'; }],
      ['result', 'one move for the turn', function () {}]
    ], notes: [
      'Tab 1\u2019s thread gets the lock first. Each game has its own lock, so other games are not slowed down.',
      'Tab 2\u2019s thread wants the same lock and waits, a few microseconds.',
      'Under the lock, tab 1\u2019s checks pass and e4 is played: version 8, Black to move.',
      'The lock is released, and tab 2\u2019s thread gets it.',
      'It now sees the <b>new</b> state: it is Black\u2019s turn, and the tab saw version 7, not 8. Refused: "stale: the game is at version 8". The tab reloads and shows e4.',
      '<b>Fixed.</b> Check and act are one step. The real-thread test runs 400 turns with three threads each and asserts exactly one accepted move per turn.'
    ] },
    early: { title: 'Black too early', fix: true, intro: 'Ben (Black) pre-moves e5 before White has moved: his request arrives while it is still White\u2019s turn.', start: { turn: 'White', version: 7, moves: [], lock: '\u2013' }, steps: [
      ['Ben', 'takes the lock', function (s) { s.lock = 'Ben'; }],
      ['Ben', 'turn is White \u2260 Black \u2192 refused', function (s) { s.lock = '\u2013'; }],
      ['Asha', 'takes the lock; plays e4 \u2192 v8', function (s) { s.lock = 'Asha'; s.moves.push('e4'); s.version = 8; s.turn = 'Black'; }],
      ['Asha', 'releases the lock', function (s) { s.lock = '\u2013'; }],
      ['result', 'turn order kept', function () {}]
    ], notes: [
      'Ben\u2019s request gets the lock.',
      'The first check is the turn: it is White\u2019s move, so Ben\u2019s move is refused with "not your turn". (A real app may keep it as a pre-move on Ben\u2019s side and send it again after White moves.)',
      'Asha\u2019s request plays e4.',
      'The lock is released. Black to move, version 8.',
      '<b>Correct.</b> The turn check plus the lock keep the order White, Black, White, whatever order the network delivers requests in.'
    ] },
    actor: { title: 'One queue per game', fix: true, intro: 'The other common design: no lock at all. Each game has a queue of incoming moves and one worker that applies them in order (an actor).', start: { turn: 'White', version: 7, moves: [], queue: [] }, steps: [
      ['tab 1', 'puts "e4, saw v7" in the queue', function (s) { s.queue.push('e4@v7'); }],
      ['tab 2', 'puts "d4, saw v7" in the queue', function (s) { s.queue.push('d4@v7'); }],
      ['worker', 'takes e4@v7: ok \u2192 v8', function (s) { s.queue.shift(); s.moves.push('e4'); s.version = 8; s.turn = 'Black'; }],
      ['worker', 'takes d4@v7: stale \u2192 refused', function (s) { s.queue.shift(); }],
      ['result', 'one move for the turn', function () {}]
    ], notes: [
      'Tab 1\u2019s request is added to the game\u2019s queue. Adding is thread-safe; nothing is decided yet.',
      'Tab 2\u2019s request joins the queue behind it.',
      'The game\u2019s single worker takes the first request. Only this worker ever touches this game, so no lock is needed. e4 is played.',
      'The worker takes d4. It is Black\u2019s turn and the version is 8, not 7: refused.',
      '<b>Correct, without locks.</b> The same checks, but the queue puts requests in a line. This scales well when one server holds many games, each with its own worker or queue.'
    ] }
  };
  function build(key) {
    var c = SC[key], s = C(c.start), frames = [{ i: -1, s: C(s), note: c.intro + ' Press Play, or step with the arrows.' }];
    c.steps.forEach(function (st, i) { st[2](s); frames.push({ i: i, s: C(s), note: c.notes[i] }); });
    return frames;
  }
  var key = 'no', stateEl = k.h('div', { class: 'p40-chips' }), stepsEl = k.h('ol', { class: 'p40-list' });
  function chip(label, val, st) { return k.h('span', { class: st ? 's-' + st : '', text: label + ': ' + val }); }
  function draw(f) {
    var s = f.s, c = SC[key], lastStep = f.i === c.steps.length - 1, bad = lastStep && !c.fix;
    stateEl.textContent = '';
    stateEl.appendChild(chip('turn', s.turn, /\?/.test(s.turn) ? 'bad' : ''));
    stateEl.appendChild(chip('version', s.version, 'active'));
    stateEl.appendChild(chip('White\u2019s moves this turn', s.moves.length ? s.moves.join(' + ') : 'none', s.moves.length > 1 ? 'bad' : s.moves.length ? 'done' : ''));
    if ('lock' in s) stateEl.appendChild(chip('lock held by', s.lock, s.lock !== '\u2013' ? 'active' : 'dim'));
    if ('queue' in s) stateEl.appendChild(chip('queue', s.queue.length ? s.queue.join(', ') : 'empty', s.queue.length ? 'active' : 'dim'));
    stepsEl.textContent = '';
    c.steps.forEach(function (st, i) {
      var cls = i > f.i ? 'p40-future' : i === f.i ? (st[0] === 'result' ? (bad ? 's-bad' : 's-done') : 's-active') : '';
      stepsEl.appendChild(k.h('li', { class: cls }, k.h('b', { text: st[0] }), k.h('span', { text: st[1] })));
    });
  }
  body.appendChild(k.tools(k.seg(Object.keys(SC).map(function (x) { return [x, SC[x].title]; }), key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Scenario',
    help: 'Picks how two requests for the same game are handled: no lock (broken), a lock plus a version number, a move sent out of turn, and a queue per game with one worker. The steps replay in order; the chips turn red when White gets two moves in one turn.'
  })));
  body.appendChild(k.stage(k.h('div', { class: 'p40-grid2' },
    k.h('div', { class: 'p40-box' }, k.h('div', { class: 'p40-h', text: 'What each thread does, in order' }), stepsEl),
    k.h('div', { class: 'p40-box' }, k.h('div', { class: 'p40-h', text: 'Shared game state' }), stateEl))));
  var player = k.player({ frames: build(key), interval: 1800, draw: draw });
});

/* ================= extensions ================= */
DSA.viz('p40-ext', function (body, k) {
  var CORE = ['Player', 'Game', 'Board', 'Status', 'Undo', 'Piece', 'Move', 'PieceType', 'Position', 'MoveRule'];
  var EXT = ['Compound', 'Chooser', 'Clock', 'Listener', 'Pgn'];
  var classes = p40ChessClasses().concat([
    p40Cls('Compound', 'CompoundRule', 'record', ['rules: MoveRule[]']),
    p40Cls('Chooser', 'MoveChooser', 'interface', null, ['+ choose(game)']),
    p40Cls('Clock', 'ChessClock', null, ['left[2], increment'], ['+ press(now)']),
    p40Cls('Listener', 'GameListener', 'interface', null, ['+ onMove(move)']),
    p40Cls('Pgn', 'PgnWriter', null, null, ['+ write(game)'])
  ]);
  var rels = p40ChessRels().concat([
    { from: 'Compound', to: 'MoveRule', type: 'implements' },
    { from: 'Chooser', to: 'Move', type: 'dependency' },
    { from: 'Pgn', to: 'Move', type: 'dependency' }
  ]);
  var cd = k.classDiagram({ label: 'chess classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], say: 'Today\u2019s design. Pick an extension to see which classes it touches.' },
    variant: { changed: ['PieceType', 'Board', 'Position'], added: ['Compound'], say: '<b>A variant: a 10 \u00D7 8 board and a new piece.</b> A new piece is a new <b>PieceType</b> constant whose rule is a <b>CompoundRule</b> of existing ones: an "archbishop" is the bishop\u2019s Slider plus the knight\u2019s Leaper. <b>Board</b> and <b>Position</b> take their size from the variant instead of a fixed 8. Castling and promotion squares become variant data too. The legality filter, undo and the status logic do not change.' },
    ai: { changed: ['Player'], added: ['Chooser'], say: '<b>A computer player.</b> A <b>MoveChooser</b> strategy: given the game, return a move. The code has two: random, and minimax (look a few moves ahead, score by material). A seat is held by a person or by a chooser; the game does not care which. It uses the same <code>make</code>/<code>unmake</code> to search.' },
    clock: { changed: ['Status', 'Game'], added: ['Clock'], say: '<b>Clocks.</b> A <b>ChessClock</b> with the time left per side and an increment. Pressing it after a move subtracts the time used; the next move\u2019s deadline goes into a timer (page 31) that ends the game if it fires first. <b>Status</b> gains a "lost on time" result.' },
    watch: { changed: ['Game'], added: ['Listener'], say: '<b>Spectators.</b> A <b>GameListener</b> (the observer pattern, page 08). After each accepted move the game, outside its lock, tells the listeners; a web-socket listener pushes the move to every viewer. Spectators never call <code>play</code>.' },
    pgn: { changed: [], added: ['Pgn'], say: '<b>PGN export.</b> A <b>PgnWriter</b> reads the moves in standard notation from the history and writes "1. e4 e5 2. Nf3 \u2026". Nothing else changes, because the history already holds every move. (The code builds the move list as SAN strings while playing.)' }
  };
  var note = p40Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['variant', 'Variant'], ['ai', 'AI player'], ['clock', 'Clocks'], ['watch', 'Spectators'], ['pgn', 'PGN']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can see the cost before writing code.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
