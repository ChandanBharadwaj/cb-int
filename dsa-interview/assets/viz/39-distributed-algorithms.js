/* Widgets for pages/39-distributed-algorithms.html
   p39-clocks     space-time diagram: tap lanes to add local events and messages; Lamport and vector clocks update;
                  tap an event to see what happened before it, after it, and what is concurrent (hands-on)
   p39-gossip     push gossip on a cluster, round by round; node count and fanout sliders (no message loss);
                  infected-per-round chart against log2 n, plus the average over 200 runs (played, trade-off)
   p39-quorum     N = 3 replicas, R and W sliders; write and read sets drawn on replicas; worst-case reads; strict against
                  sloppy quorums with hinted handoff; tap a replica to take it down (hands-on, trade-off)
   p39-merkle     two replicas' Merkle trees; tap a leaf to change it, then play the top-down comparison (hands-on + played)
   p39-raft       a live 5-node Raft cluster: elections with randomized timeouts and terms, log replication and
                  commit; tap a node to stop or restart it, split and heal the network, send client writes, pause (live simulation)
   p39-crdt       two replicas of a G-counter, PN-counter or OR-set (of milk); act on each, then sync both ways (hands-on)
   p39-snowflake  a Snowflake id generator (machine 37): 64 bits split into timestamp, machine and sequence; clock steps and
                  a backwards clock jump (hands-on) */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p39-style')) return;
    var st = document.createElement('style');
    st.id = 'p39-style';
    st.textContent = [
      'svg.p39-tap{cursor:pointer;touch-action:manipulation}',
      '.viz-stage svg.p39-clip{overflow:hidden}',
      '.p39-hit{fill:transparent}',
      '.p39-lane{stroke:var(--border-strong);stroke-width:2}',
      '.p39-lane.on{stroke:var(--accent);stroke-width:4}',
      '.p39-lanebg{fill:transparent}',
      '.p39-lanebg.on{fill:color-mix(in srgb,var(--accent) 9%,transparent)}',
      '.p39-msg{fill:none;stroke:var(--accent);stroke-width:2}',
      '.p39-arrow{fill:var(--accent)}',
      '.p39-lab{font:700 13px var(--sans);fill:var(--text);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p39-txt{font:600 12px var(--sans);fill:var(--text-soft);pointer-events:none}',
      '.p39-txt.ink{fill:var(--text)}',
      '.p39-mono{font:600 12px var(--mono);fill:var(--text);pointer-events:none;dominant-baseline:central}',
      '.p39-mono .l{fill:var(--accent-ink);font-weight:800}',
      '.p39-mono .v{fill:var(--text-soft)}',
      '.p39-dot{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1;transition:fill .3s}',
      '.p39-dot.s-done{fill:var(--v-done);stroke:var(--v-done)}',
      '.p39-dot.s-active{fill:var(--v-active);stroke:var(--v-active)}',
      '.p39-gl{stroke:var(--v-active);stroke-width:1.6;opacity:.75}',
      '.p39-gl.faint{stroke:var(--svg-stroke);opacity:.28}',
      '.p39-axis{stroke:var(--border-strong);stroke-width:1}',
      '.p39-bar{fill:var(--v-done)}',
      '.p39-bar.now{fill:var(--v-active)}',
      '.p39-mark{stroke:var(--v-path);stroke-width:2;stroke-dasharray:5 4}',
      '.p39-box{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1.5;transition:fill .3s}',
      '.p39-box.s-done{fill:color-mix(in srgb,var(--v-done) 40%,var(--bg-card));stroke:var(--v-done)}',
      '.p39-box.s-bad{fill:color-mix(in srgb,var(--v-bad) 22%,var(--bg-card));stroke:var(--v-bad);stroke-dasharray:5 4}',
      '.p39-box.fb{stroke-dasharray:6 4}',
      '.p39-box.s-compare{fill:color-mix(in srgb,var(--v-compare) 45%,var(--bg-card));stroke:var(--v-compare)}',
      '.p39-tag rect{stroke-width:1.5}',
      '.p39-tag.w rect{fill:var(--v-active);stroke:var(--v-active)}',
      '.p39-tag.w text{fill:var(--v-active-ink)}',
      '.p39-tag.r rect{fill:var(--v-frontier);stroke:var(--v-frontier)}',
      '.p39-tag.r text{fill:var(--v-frontier-ink)}',
      '.p39-tag.r.miss rect{fill:var(--v-bad);stroke:var(--v-bad)}',
      '.p39-tag.r.miss text{fill:var(--v-bad-ink)}',
      '.p39-tag text{font:800 12px var(--sans);text-anchor:middle;dominant-baseline:central}',
      '.p39-mrect{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1.5;transition:fill .3s,opacity .3s}',
      '.p39-mrect.s-compare{fill:var(--v-compare);stroke:var(--v-compare)}',
      '.p39-mrect.s-done{fill:color-mix(in srgb,var(--v-done) 45%,var(--bg-card));stroke:var(--v-done)}',
      '.p39-mrect.s-bad{fill:color-mix(in srgb,var(--v-bad) 35%,var(--bg-card));stroke:var(--v-bad)}',
      '.p39-mrect.s-dim{opacity:.35}',
      '.p39-mrect.leaf{cursor:pointer}',
      '.p39-medge{stroke:var(--svg-stroke);stroke-width:1.3;opacity:.6}',
      '.p39-island{fill:color-mix(in srgb,var(--v-bad) 6%,transparent);stroke:var(--v-bad);stroke-width:2.2;stroke-dasharray:8 6}',
      '.p39-rn circle.p39-timer{fill:none;stroke:var(--v-compare);stroke-width:3.5;stroke-linecap:round;transition:none}',
      '.p39-rn circle{stroke-width:2;cursor:pointer}',
      '.p39-rn text{pointer-events:none}',
      '.p39-msgdot{stroke:var(--bg-card);stroke-width:1.5}',
      '.p39-msgdot.vote{fill:var(--v-compare)}',
      '.p39-msgdot.app{fill:var(--v-frontier)}',
      '.p39-msgdot.hb{fill:var(--svg-stroke)}',
      '.p39-msgdot.cut{fill:var(--v-bad)}',
      '.p39-raftlog .vgrid td > div{min-width:28px;height:28px;font-size:.8rem}',
      '.p39-reps{display:flex;flex-wrap:wrap;gap:12px}',
      '.p39-rep{flex:1 1 230px;min-width:0;background:var(--bg-card);border:1px solid var(--border);border-radius:12px;padding:10px 12px}',
      '.p39-rep h5{margin:0 0 6px;font:750 .78rem var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft)}',
      '.p39-rep .big{font:800 1.6rem var(--mono);color:var(--text);line-height:1.2}',
      '.p39-rep .st{font:600 .82rem var(--mono);color:var(--text-soft);margin:4px 0 8px;min-height:2.6em;overflow-wrap:anywhere}',
      '.p39-rep .st s{color:var(--v-bad);text-decoration-thickness:2px}',
      '.p39-rep .st b{color:var(--text)}',
      '.p39-rep .viz-tools{margin:0}',
      '.p39-naive{font:600 .84rem var(--sans);color:var(--text-soft);margin:10px 0 0}',
      '.p39-naive b{color:var(--text)}',
      '.p39-bit{stroke:var(--bg-card);stroke-width:1.5}',
      '.p39-bit.f0{fill:var(--v-idle)}',
      '.p39-bit.f1{fill:color-mix(in srgb,var(--v-frontier) 55%,var(--bg-card))}',
      '.p39-bit.f2{fill:color-mix(in srgb,var(--v-compare) 55%,var(--bg-card))}',
      '.p39-bit.f3{fill:color-mix(in srgb,var(--v-done) 55%,var(--bg-card))}',
      '.p39-bitt{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p39-ids{font:600 .82rem var(--mono);color:var(--text-soft);margin:8px 0 0;display:flex;flex-direction:column;gap:2px;min-height:6.6em}',
      '.p39-ids span.new{color:var(--text)}',
      '.p39-ids span.bad{color:var(--v-bad)}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function svgPoint(svg, e) {
    var m = svg.getScreenCTM(); if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function vec(v) { return '[' + v.join(',') + ']'; }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function tag(k, cls, x, y, t) {
    var w = Math.max(20, t.length * 8 + 10);
    return k.s('g', { class: 'p39-tag ' + cls, transform: 'translate(' + x + ',' + y + ')' },
      k.s('rect', { x: -w / 2, y: -9, width: w, height: 18, rx: 9 }), k.s('text', { text: t }));
  }

  /* ==================================================================
     1. Lamport and vector clocks on a space-time diagram
     ================================================================== */
  DSA.viz('p39-clocks', function (body, k) {
    css();
    var LX = [70, 220, 370], ROW0 = 58, DY = 30, MAXE = 16, NAMES = ['A', 'B', 'C'];
    var EX = [{ t: 'local', p: 0 }, { t: 'send', p: 0, q: 1 }, { t: 'local', p: 2 }, { t: 'local', p: 1 },
      { t: 'send', p: 1, q: 2 }, { t: 'send', p: 2, q: 0 }, { t: 'local', p: 1 }];
    var ops = EX.slice(), mode = 'local', pending = null, sel = null, full = false;
    var svg = k.s('svg', { class: 'p39-tap', role: 'img', 'aria-label': 'Three processes drawn as vertical lines, time running down; dots are events and arrows are messages' });
    var vars = k.vars(), out = note(k);
    var modeSeg = k.seg([['local', 'Local event'], ['send', 'Send message']], mode, function (v) { mode = v; pending = null; draw(); }, { name: 'Event type',
      help: 'What a tap on a lane adds. <b>Local event</b> adds one dot, and only that process\'s own counter goes up by 1. <b>Send message</b> takes two taps, sender then receiver: the receiver jumps to the larger of its own and the message\'s stamps, which is how knowledge of earlier events travels.' });
    k.explain('Tap the diagram', 'Tap a lane to add an event there. Tap a dot to select it: the other dots take the legend\'s colours for happened before it, after it, or concurrent with it. Concurrent means no chain of messages links the two, and only the vector stamps can show it.');
    body.appendChild(k.tools(modeSeg,
      k.button('Reset', function () { ops = EX.slice(); pending = null; sel = null; draw(); }),
      k.button('Clear', function () { ops = []; pending = null; sel = null; draw(); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'selected event'], ['done', 'happened before it'], ['frontier', 'happened after it'], ['compare', 'concurrent with it']]));
    body.appendChild(out);

    function compute() {
      var L = [0, 0, 0], V = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], cnt = [0, 0, 0], ev = [], msgs = [];
      function add(p, kind, why, from) {
        var e = { p: p, kind: kind, L: L[p], V: V[p].slice(), name: NAMES[p] + (++cnt[p]), from: from };
        e.why = why(e); ev.push(e); return e;
      }
      ops.forEach(function (op) {
        var p = op.p;
        L[p]++; V[p][p]++;
        if (op.t === 'local') {
          add(p, 'local', function (e) { return '<b>' + e.name + '</b> is a local event on P' + (p + 1) + '. P' + (p + 1) + ' adds 1 to its own counter: Lamport <b>' + e.L + '</b>, vector <b>' + vec(e.V) + '</b>.'; });
          return;
        }
        var s = add(p, 'send', function (e) { return '<b>' + e.name + '</b> sends a message. P' + (p + 1) + ' first ticks (Lamport ' + e.L + ', vector ' + vec(e.V) + ') and stamps those values on the message.'; });
        var q = op.q, oldL = L[q], oldV = V[q].slice();
        L[q] = Math.max(L[q], s.L) + 1;
        for (var i = 0; i < 3; i++) V[q][i] = Math.max(V[q][i], s.V[i]);
        var merged = V[q].slice();
        V[q][q]++;
        var r = add(q, 'recv', function (e) {
          return '<b>' + e.name + '</b> receives ' + s.name + '\'s message. Lamport: max(own ' + oldL + ', message ' + s.L + ') + 1 = <b>' + e.L + '</b>. Vector: the larger value in each slot of ' + vec(oldV) + ' and ' + vec(s.V) + ' is ' + vec(merged) + ', then P' + (q + 1) + ' ticks its own slot: <b>' + vec(e.V) + '</b>.';
        }, s);
        msgs.push([s, r]);
      });
      return { ev: ev, msgs: msgs };
    }
    function leq(a, b) { for (var i = 0; i < 3; i++) if (a.V[i] > b.V[i]) return false; return true; }

    function tapLane(p) {
      var n = compute().ev.length;
      if (mode === 'local') {
        if (n + 1 > MAXE) { full = true; draw(); return; }
        ops.push({ t: 'local', p: p }); sel = null; draw(); return;
      }
      if (pending == null) { pending = p; draw(); return; }
      if (pending === p) { pending = null; draw(); return; }
      if (n + 2 > MAXE) { full = true; pending = null; draw(); return; }
      ops.push({ t: 'send', p: pending, q: p }); pending = null; sel = null; draw();
    }

    function draw() {
      var C = compute(), ev = C.ev;
      if (sel == null || sel >= ev.length) sel = ev.length ? ev.length - 1 : null;
      var H = ROW0 + Math.max(ev.length, 7) * DY;
      svg.setAttribute('viewBox', '0 0 440 ' + H);
      svg.textContent = '';
      svg.appendChild(k.s('defs', k.s('marker', { id: 'p39-arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' },
        k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p39-arrow' }))));
      var bg = k.s('rect', { x: 0, y: 0, width: 440, height: H, class: 'p39-hit' });
      svg.appendChild(bg);
      LX.forEach(function (x, p) {
        svg.appendChild(k.s('rect', { x: x - 70, y: 4, width: 140, height: H - 8, rx: 10, class: 'p39-lanebg' + (pending === p ? ' on' : '') }));
        svg.appendChild(k.s('line', { x1: x, x2: x, y1: 36, y2: H - 6, class: 'p39-lane' + (pending === p ? ' on' : '') }));
        svg.appendChild(k.s('text', { x: x, y: 20, class: 'p39-lab', text: 'P' + (p + 1) }));
      });
      function Y(i) { return ROW0 + i * DY; }
      C.msgs.forEach(function (m) {
        var a = ev.indexOf(m[0]), b = ev.indexOf(m[1]);
        var x1 = LX[m[0].p], y1 = Y(a), x2 = LX[m[1].p], y2 = Y(b);
        var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy), ux = dx / d, uy = dy / d;
        svg.appendChild(k.s('path', { d: 'M' + (x1 + ux * 14) + ',' + (y1 + uy * 14) + ' L' + (x2 - ux * 15) + ',' + (y2 - uy * 15), class: 'p39-msg', 'marker-end': 'url(#p39-arr)' }));
      });
      var S = sel != null ? ev[sel] : null;
      ev.forEach(function (e, i) {
        var st = null;
        if (S) {
          if (e === S) st = 'active';
          else if (leq(e, S)) st = 'done';
          else if (leq(S, e)) st = 'frontier';
          else st = 'compare';
        }
        var g = k.s('g', { class: 'g-node click' + (st ? ' s-' + st : ''), transform: 'translate(' + LX[e.p] + ',' + Y(i) + ')' },
          k.s('circle', { r: 13 }), k.s('text', { text: e.name, style: { fontSize: '12px' } }));
        g.addEventListener('click', function (evt) { evt.stopPropagation(); sel = i; pending = null; draw(); });
        svg.appendChild(g);
        var right = e.p !== 2, tx = LX[e.p] + (right ? 19 : -19);
        var t = k.s('text', { x: tx, y: Y(i), class: 'p39-mono', 'text-anchor': right ? 'start' : 'end' });
        t.appendChild(k.s('tspan', { class: 'l', text: String(e.L) }));
        t.appendChild(k.s('tspan', { text: ' ' }));
        t.appendChild(k.s('tspan', { class: 'v', text: vec(e.V) }));
        svg.appendChild(t);
      });
      bg.onclick = null;
      svg.onclick = function (evt) {
        var pt = svgPoint(svg, evt); if (!pt) return;
        var best = 0; for (var p = 1; p < 3; p++) if (Math.abs(pt.x - LX[p]) < Math.abs(pt.x - LX[best])) best = p;
        tapLane(best);
      };
      // state chips and the note
      if (S) vars.set({ event: S.name, Lamport: S.L, vector: vec(S.V) }); else vars.set({ event: 'none yet' });
      var html;
      if (full) { html = 'The diagram is full. Press <b>Clear</b> or <b>Reset</b> to make room.'; full = false; }
      else if (pending != null) html = 'P' + (pending + 1) + ' will send a message. Now tap the lane of the process that receives it (tap P' + (pending + 1) + ' again to cancel).';
      else if (!S) html = 'Tap a lane to add an event there. Switch to <b>Send message</b>, then tap the sender\'s lane and the receiver\'s lane.';
      else {
        var before = [], conc = [], lower = null;
        ev.forEach(function (e) {
          if (e === S) return;
          if (leq(e, S)) before.push(e.name);
          else if (!leq(S, e)) { conc.push(e.name); if (!lower && e.L < S.L) lower = e; }
        });
        html = S.why + ' ';
        html += before.length ? 'Happened before it: ' + before.join(', ') + '. ' : 'Nothing happened before it. ';
        if (conc.length) {
          html += 'Concurrent with it: <b>' + conc.join(', ') + '</b>, because neither vector is ≤ the other in every slot, so neither event could have influenced the other.';
          if (lower) html += ' Lamport numbers cannot show this: ' + lower.name + ' has Lamport ' + lower.L + ' &lt; ' + S.L + ', yet it did not happen before ' + S.name + '.';
        } else html += 'Nothing is concurrent with it: every other event is linked to it by a chain of messages and steps.';
      }
      out.firstChild.innerHTML = html;
    }
    draw();
  });

  /* ==================================================================
     2. Gossip: rounds to reach every node
     ================================================================== */
  DSA.viz('p39-gossip', function (body, k) {
    css();
    var SIZES = [8, 16, 32, 64, 128, 256], si = 2, fan = 1, seed = 7;   // no message is lost in this widget
    var svg = k.s('svg', { role: 'img', 'aria-label': 'A cluster of nodes; informed nodes are coloured; a chart below counts informed nodes per round' });
    var vars = k.vars();
    var sN = k.slider({ label: 'nodes', name: 'Nodes', min: 0, max: SIZES.length - 1, value: si, width: 110, fmt: function (v) { return SIZES[v]; }, on: function (v) { si = v; rebuild(); },
      help: 'The cluster size; each step doubles it. Each doubling adds only about 2 rounds or fewer to the "avg rounds" chip, not twice the rounds, because the informed group also roughly doubles every round.' });
    var sF = k.slider({ label: 'fanout', name: 'Fanout', min: 1, max: 4, value: fan, width: 100, on: function (v) { fan = v; rebuild(); },
      help: 'How many random peers each informed node tells per round. Raise it and the news arrives in fewer rounds, because the group multiplies by about 1 + fanout each round, but every round sends more messages, and more of them reach nodes that already knew.' });
    body.appendChild(k.tools(sN, sF));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'already informed'], ['active', 'informed this round'], [null, 'not yet']]));

    function simulate(n, f, rnd, frames) {
      var inf = new Uint8Array(n), count = 1, round = 0, total = 0;
      inf[0] = 1;
      if (frames) frames.push({ round: 0, inf: Array.from(inf), fresh: [], sends: [], count: 1, total: 0 });
      while (count < n && round < 90) {
        round++;
        var who = [], sends = [], fresh = [], mark = new Uint8Array(n);
        for (var i = 0; i < n; i++) if (inf[i]) who.push(i);
        who.forEach(function (a) {
          var picked = [];
          while (picked.length < Math.min(f, n - 1)) {
            var b = Math.floor(rnd() * (n - 1)); if (b >= a) b++;
            if (picked.indexOf(b) === -1) picked.push(b);
          }
          picked.forEach(function (b) {
            var isNew = !inf[b] && !mark[b];
            if (isNew) { mark[b] = 1; fresh.push(b); }
            sends.push({ a: a, b: b, fresh: isNew });
          });
        });
        total += sends.length;
        fresh.forEach(function (b) { inf[b] = 1; });
        count += fresh.length;
        if (frames) frames.push({ round: round, inf: Array.from(inf), fresh: fresh, sends: sends, count: count, total: total, informedBefore: who.length });
      }
      return { rounds: round, total: total, done: count >= n };
    }

    var frames = [], n = 32, pos = [], clusterH = 0, nodeR = 8, stats = null;
    function layout() {
      var cols = Math.ceil(Math.sqrt(n * 2.4)), rows = Math.ceil(n / cols), cw = 420 / cols, ch = Math.min(cw, 40);
      nodeR = Math.max(4, Math.min(10, cw * 0.3));
      pos = [];
      for (var i = 0; i < n; i++) pos.push({ x: 10 + cw * (i % cols + 0.5), y: 8 + ch * (Math.floor(i / cols) + 0.5) });
      clusterH = rows * ch + 16;
    }
    function rebuild() {
      n = SIZES[si];
      layout();
      frames = [];
      simulate(n, fan, k.rng(seed * 1000 + n * 7 + fan * 3), frames);
      var sum = 0, worst = 0, rr = k.rng(99 + n + fan * 11), runs = 200, fails = 0;
      for (var t = 0; t < runs; t++) { var r = simulate(n, fan, rr, null); if (!r.done) { fails++; continue; } sum += r.rounds; worst = Math.max(worst, r.rounds); }
      stats = { avg: sum / Math.max(1, runs - fails), worst: worst };
      var last = frames[frames.length - 1], lg = Math.log2(n);
      frames.forEach(function (f, i) {
        if (i === 0) { f.note = 'Node 0 has a new piece of news (say, "node 17 left the cluster"). Each round, every node that knows it tells <b>' + fan + '</b> random other node' + (fan > 1 ? 's' : '') + '. Press Play.'; return; }
        var useful = f.fresh.length, wasted = f.sends.length - useful;
        f.note = 'Round ' + f.round + ': ' + f.informedBefore + ' informed node' + (f.informedBefore > 1 ? 's' : '') + ' sent ' + f.sends.length + ' message' + (f.sends.length > 1 ? 's' : '') + '. <b>' + useful + '</b> reached someone new, ' + wasted + ' reached nodes that already knew. Informed: ' + f.count + ' of ' + n + '.';
        if (i === frames.length - 1) f.note += ' <b>Everyone knows after ' + f.round + ' rounds.</b> log₂ ' + n + ' = ' + lg.toFixed(0) + '. Over 200 runs the average was ' + stats.avg.toFixed(1) + ' rounds (worst ' + stats.worst + '): the count roughly doubles each round at first, then the last few nodes are found by luck.';
        else if (f.count > n / 2 && frames[i - 1].count <= n / 2) f.note += ' More than half know now, so most messages land on nodes that already know: growth slows down.';
      });
      if (!last) return;
      player.set(frames);
    }
    function draw(f) {
      var maxR = frames[frames.length - 1].round, chartTop = clusterH + 26, chartH = 96, H = chartTop + chartH + 30;
      svg.setAttribute('viewBox', '0 0 440 ' + H);
      svg.textContent = '';
      var lines = k.s('g'); svg.appendChild(lines);
      f.sends.forEach(function (s) {
        if (n > 64 && !s.fresh) return;
        var A = pos[s.a], B = pos[s.b];
        lines.appendChild(k.s('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'p39-gl' + (s.fresh ? '' : ' faint') }));
      });
      var fr = {}; f.fresh.forEach(function (b) { fr[b] = 1; });
      for (var i = 0; i < n; i++) {
        svg.appendChild(k.s('circle', { cx: pos[i].x, cy: pos[i].y, r: nodeR, class: 'p39-dot' + (fr[i] ? ' s-active' : f.inf[i] ? ' s-done' : '') }));
      }
      // chart: informed count per round
      var x0 = 44, x1 = 430, y1 = chartTop + chartH, bw = (x1 - x0) / (maxR + 1);
      svg.appendChild(k.s('line', { x1: x0, x2: x1, y1: y1, y2: y1, class: 'p39-axis' }));
      svg.appendChild(k.s('line', { x1: x0, x2: x0, y1: chartTop, y2: y1, class: 'p39-axis' }));
      svg.appendChild(k.s('text', { x: x0 - 6, y: chartTop + 4, class: 'p39-txt', 'text-anchor': 'end', text: n }));
      svg.appendChild(k.s('text', { x: x0 - 6, y: y1, class: 'p39-txt', 'text-anchor': 'end', text: '0' }));
      for (var r = 0; r <= f.round; r++) {
        var c = frames[r].count, hgt = chartH * c / n;
        svg.appendChild(k.s('rect', { x: x0 + r * bw + bw * 0.15, y: y1 - hgt, width: bw * 0.7, height: hgt, rx: 2, class: 'p39-bar' + (r === f.round ? ' now' : '') }));
      }
      var lg = Math.log2(n), lx = x0 + (lg + 0.5) * bw;
      if (lg <= maxR + 0.5) {
        svg.appendChild(k.s('line', { x1: lx, x2: lx, y1: chartTop - 4, y2: y1, class: 'p39-mark' }));
        svg.appendChild(k.s('text', { x: lx + 4, y: chartTop + 8, class: 'p39-txt ink', text: 'log₂ n = ' + lg.toFixed(0) }));
      }
      svg.appendChild(k.s('text', { x: x0, y: y1 + 18, class: 'p39-txt', text: 'informed nodes after each round (round 0 to ' + maxR + ')' }));
      vars.set({ round: f.round, informed: f.count + ' / ' + n, 'messages so far': f.total, 'avg rounds (200 runs)': stats.avg.toFixed(1) });
    }
    var player = k.player({ frames: [], draw: draw, interval: 900 });
    rebuild();
  });

  /* ==================================================================
     3. Quorums: N, R, W, and sloppy quorums
     ================================================================== */
  DSA.viz('p39-quorum', function (body, k) {
    css();
    var N = 3, W = 2, R = 2, mode = 'strict', rnd = k.rng(39);   // N = 3 replicas; reads always pick the stalest replicas first
    var ver, down, fb, latest, lastW, lastR, readMiss, msg;
    var svg = k.s('svg', { viewBox: '0 0 440 196', class: 'p39-tap', role: 'img', 'aria-label': 'Replicas of one key; W marks the replicas that took the last write, R the replicas the last read asked' });
    var vars = k.vars(), out = note(k);
    var sW = k.slider({ label: 'W', name: 'W (write acknowledgements)', min: 1, max: 3, value: W, width: 130, on: function (v) { W = v; lastW = lastR = null; msg = null; draw(); },
      help: 'How many of the 3 replicas must confirm a write. Raise it and more boxes get the newest value, so reads find it more easily, but "writes survive" drops: at W = 3 a single down replica blocks every write.' });
    var sR = k.slider({ label: 'R', name: 'R (replicas a read asks)', min: 1, max: 3, value: R, width: 130, on: function (v) { R = v; lastR = null; msg = null; draw(); },
      help: 'How many replicas a read asks; it keeps the highest version. Once R + W &gt; 3, every read set shares a replica with the last write set, so the R tags can never all be red. At R + W ≤ 3 a read can miss the write completely.' });
    var modeSeg = k.seg([['strict', 'Strict quorum'], ['sloppy', 'Sloppy + hints']], mode, function (v) { mode = v; reset(); }, { name: 'Quorum type',
      help: '<b>Strict</b> counts only the 3 home replicas, so with too few of them up a write is rejected. <b>Sloppy</b> adds 2 fallback nodes that take the write with a hint when home replicas are down. Writes keep working, but a read of the home replicas can now miss the newest value even with R + W &gt; 3.' });
    var bHint = k.button('Deliver hints', deliver);
    var ops = k.tools(k.button('Write new value', write, 'primary'), k.button('Read', read, 'primary'), bHint, k.button('Reset', reset));
    k.explain('Write, Read, Deliver hints', '<b>Write new value</b> stores the next version on W live replicas (W tags). <b>Read</b> asks R replicas, choosing the stalest ones first on purpose, the worst case a quorum must survive; a red R tag holds an old value. <b>Deliver hints</b> (Sloppy only) sends fallback copies home to replicas that are back up.', ops);
    k.explain('Tap a replica', 'Takes that replica down, or brings it back. Down replicas cannot take writes or answer reads, so you can see how many failures W and R tolerate, and in Sloppy mode make the fallbacks step in.');
    body.appendChild(k.tools(sW, sR, modeSeg));
    body.appendChild(ops);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'has the newest value'], [null, 'older value'], ['bad', 'down (tap to toggle)'], ['compare', 'fallback node holding a hint']]));
    body.appendChild(out);

    function reset() {
      ver = []; down = []; for (var i = 0; i < N; i++) { ver.push(1); down.push(false); }
      fb = [{ ver: 0, hint: null }, { ver: 0, hint: null }];
      latest = 1; lastW = lastR = null; readMiss = false; msg = null; draw();
    }
    function up() { var a = []; for (var i = 0; i < N; i++) if (!down[i]) a.push(i); return a; }
    function write() {
      var live = shuffle(up(), rnd), v = latest + 1;
      lastR = null;
      if (mode === 'strict') {
        if (live.length < W) { lastW = null; msg = 'Write <b>rejected</b>: only ' + live.length + ' of the ' + N + ' replicas are up and W = ' + W + ' needs ' + W + ' acknowledgements. A strict quorum gives up availability to keep its promise.'; draw(); return; }
        lastW = live.slice(0, W); lastW.forEach(function (i) { ver[i] = v; });
        latest = v;
        msg = 'Wrote <b>v' + v + '</b>. The coordinator sent it to every live replica and answered the client after the first ' + W + ' acknowledged (marked W). The others are slow, so they still hold an older value for now.';
      } else {
        var homes = live.slice(0, W), need = W - homes.length, downs = [];
        for (var i = 0; i < N; i++) if (down[i]) downs.push(i);
        if (need > fb.length) { lastW = null; msg = 'Even with the 2 fallback nodes there are not ' + W + ' live nodes. The write fails.'; draw(); return; }
        homes.forEach(function (j) { ver[j] = v; });
        lastW = homes.slice();
        for (var f = 0; f < need; f++) { fb[f].ver = v; fb[f].hint = downs[f]; lastW.push('F' + f); }
        latest = v;
        msg = need ? 'Wrote <b>v' + v + '</b>. Only ' + homes.length + ' home replica' + (homes.length === 1 ? ' was' : 's were') + ' up, so ' + need + ' fallback node' + (need > 1 ? 's' : '') + ' stored the value with a <dfn>hint</dfn> ("this belongs to S' + (downs[0] + 1) + '"). The write counts as W = ' + W + ' acknowledgements, but not all of them are on the home replicas.'
          : 'Wrote <b>v' + v + '</b> to ' + W + ' home replicas. No fallback was needed.';
      }
      draw();
    }
    function read() {
      var cand = up(), names = cand.slice();
      if (mode === 'sloppy' && cand.length < R) fb.forEach(function (f, j) { if (f.hint != null) names.push('F' + j); });
      if (names.length < R) { lastR = null; msg = 'Read <b>rejected</b>: only ' + names.length + ' replica' + (names.length === 1 ? ' is' : 's are') + ' reachable and R = ' + R + '.'; draw(); return; }
      function v(x) { return typeof x === 'string' ? fb[+x.slice(1)].ver : ver[x]; }
      names.sort(function (a, b) { return v(a) - v(b); });     // worst case: stale replicas first
      lastR = names.slice(0, R);
      var got = Math.max.apply(null, lastR.map(v));
      readMiss = got < latest;
      var minOv = Math.max(0, R + W - N);
      msg = 'Read asked ' + R + ' replica' + (R > 1 ? 's' : '') + ', picking stale replicas first on purpose, and returned the highest version it saw: <b>v' + got + '</b>. ';
      if (!readMiss) msg += (R + W > N && mode === 'strict' ? 'Fresh, as promised: R + W = ' + (R + W) + ' &gt; N = ' + N + ', so at least ' + minOv + ' of the replicas it asked took the last write.' : 'Fresh this time.');
      else if (mode === 'sloppy' && R + W > N) msg += '<b>Stale</b>, even though R + W &gt; N. Part of the write sits on fallback nodes outside the home set, so the read and write sets need not overlap until the hints are delivered.';
      else msg += '<b>Stale</b>: R + W = ' + (R + W) + ' ≤ N = ' + N + ', so a read set can miss every replica that took the write.';
      draw();
    }
    function deliver() {
      var moved = 0, stuck = 0;
      fb.forEach(function (f) {
        if (f.hint == null) return;
        if (down[f.hint]) { stuck++; return; }
        ver[f.hint] = Math.max(ver[f.hint], f.ver); f.hint = null; f.ver = 0; moved++;
      });
      msg = moved ? 'Hinted handoff: ' + moved + ' fallback node' + (moved > 1 ? 's' : '') + ' sent the value home and dropped the copy.' + (stuck ? ' ' + stuck + ' hint' + (stuck > 1 ? 's wait' : ' waits') + ' because the owner is still down.' : '')
        : stuck ? 'The owners are still down, so the hints wait. Tap a down replica to bring it back.' : 'There are no hints to deliver.';
      lastR = null; draw();
    }
    function draw() {
      svg.textContent = '';
      var VW = (window.innerWidth || 1000) < 560 ? 340 : 440;     // a narrower drawing on phones, so boxes and text stay large
      svg.setAttribute('viewBox', '0 0 ' + VW + ' 196');
      var count = N + (mode === 'sloppy' ? 2 : 0), gap = 6, extra = mode === 'sloppy' ? 14 : 0;
      var bw = Math.min(66, (VW - 16 - (count - 1) * gap - extra) / count), tot = count * bw + (count - 1) * gap + extra, x0 = (VW - tot) / 2, y = 64, bh = 56;
      function bx(id) { return typeof id === 'string' ? x0 + (N + +id.slice(1)) * (bw + gap) + extra : x0 + id * (bw + gap); }
      svg.appendChild(k.s('text', { x: x0, y: 18, class: 'p39-txt', text: 'home replicas of the key' }));
      if (mode === 'sloppy') svg.appendChild(k.s('text', { x: bx('F0'), y: 18, class: 'p39-txt', text: 'fallbacks' }));
      for (var i = 0; i < N; i++) (function (i) {
        var st = down[i] ? 's-bad' : ver[i] === latest ? 's-done' : '';
        var g = k.s('g', { style: { cursor: 'pointer' } },
          k.s('rect', { x: bx(i), y: y, width: bw, height: bh, rx: 8, class: 'p39-box ' + st }),
          k.s('text', { x: bx(i) + bw / 2, y: y + 15, class: 'p39-lab', style: { fontSize: '12px' }, text: 'S' + (i + 1) }),
          k.s('text', { x: bx(i) + bw / 2, y: y + 37, class: 'p39-lab', style: { fontSize: '15px' }, text: down[i] ? 'down' : 'v' + ver[i] }));
        g.addEventListener('click', function () { down[i] = !down[i]; lastW = lastR = null; msg = 'S' + (i + 1) + (down[i] ? ' is down. Writes and reads must manage without it.' : ' is back up' + (fb.some(function (f) { return f.hint === i; }) ? ', but a fallback still holds its newest value until the hint is delivered.' : '.')); draw(); });
        svg.appendChild(g);
      })(i);
      if (mode === 'sloppy') fb.forEach(function (f, j) {
        var x = bx('F' + j);
        svg.appendChild(k.s('rect', { x: x, y: y, width: bw, height: bh, rx: 8, class: 'p39-box fb' + (f.hint != null ? ' s-compare' : '') }));
        svg.appendChild(k.s('text', { x: x + bw / 2, y: y + 15, class: 'p39-lab', style: { fontSize: '12px' }, text: 'F' + (j + 1) }));
        svg.appendChild(k.s('text', { x: x + bw / 2, y: y + 37, class: 'p39-lab', text: f.hint != null ? 'v' + f.ver : '·' }));
        if (f.hint != null) svg.appendChild(k.s('text', { x: x + bw / 2, y: y + bh + 44, class: 'p39-txt', 'text-anchor': 'middle', text: '→S' + (f.hint + 1) }));
      });
      (lastW || []).forEach(function (id) { svg.appendChild(tag(k, 'w', bx(id) + bw / 2, y - 14, 'W')); });
      (lastR || []).forEach(function (id) {
        var v = typeof id === 'string' ? fb[+id.slice(1)].ver : ver[id];
        svg.appendChild(tag(k, 'r' + (v < latest ? ' miss' : ''), bx(id) + bw / 2, y + bh + 16, 'R'));
      });
      var ok = R + W > N, ov = Math.max(0, R + W - N);
      svg.appendChild(k.s('text', { x: VW / 2, y: 182, class: 'p39-lab', text: 'R + W = ' + (R + W) + (ok ? ' > ' : ' ≤ ') + 'N = ' + N + (ok ? ': overlap ≥ ' + ov : ': can miss the write') }));
      bHint.disabled = mode !== 'sloppy';
      vars.set({ 'newest value': 'v' + latest, 'replicas up': up().length + ' / ' + N, 'writes survive': (N - W) + ' down', 'reads survive': (N - R) + ' down' });
      out.firstChild.innerHTML = msg || ('N = ' + N + ' copies of the key, writes wait for W = ' + W + ' acknowledgements, reads ask R = ' + R + ' replicas. ' + (ok ? 'Because R + W &gt; N, every possible read set shares at least ' + ov + ' replica' + (ov > 1 ? 's' : '') + ' with every write set. Press Write, then Read.' : 'Because R + W ≤ N, a read set and a write set can be disjoint. Press Write, then Read.'));
    }
    reset();
  });

  /* ==================================================================
     4. Merkle trees: find the differing range with few comparisons
     ================================================================== */
  DSA.viz('p39-merkle', function (body, k) {
    css();
    var A = [1, 1, 1, 1, 1, 1, 1, 1], B = A.slice();
    B[5] = 2;
    var svg = k.s('svg', { viewBox: '0 0 440 420', class: 'p39-tap', role: 'img', 'aria-label': 'Two Merkle trees over eight key ranges, replica A above and replica B below' });
    var vars = k.vars();
    k.explain('Tap a leaf', 'Adds 1 to that replica\'s value for that key range. The leaf hash changes, and so does every hash on its path up to the root. Play again: the comparison now walks down that path too, while matching subtrees are skipped. Make both trees equal and one root comparison is enough.');
    body.appendChild(k.tools(
      k.button('Reset', function () { A = [1, 1, 1, 1, 1, 1, 1, 1]; B = A.slice(); B[5] = 2; rebuild(); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'being compared'], ['done', 'hashes match: skip everything below'], ['bad', 'hashes differ: look inside']]));

    function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
    function hx(h) { return ('0000000' + h.toString(16)).slice(-8); }
    function build(vals) {
      var t = new Array(16);
      for (var i = 0; i < 8; i++) t[8 + i] = fnv('k' + i + '=v' + vals[i]);
      for (var j = 7; j >= 1; j--) t[j] = fnv(hx(t[2 * j]) + hx(t[2 * j + 1]));
      return t;
    }
    function nodeX(i) { var lvl = Math.floor(Math.log2(i)), first = 1 << lvl, span = 8 >> lvl, idx = i - first; return 32 + (idx * span + (span - 1) / 2) * 53.7; }
    function nodeY(i, oy) { return oy + 24 + Math.floor(Math.log2(i)) * 40; }
    var TA, TB, frames = [];
    function rebuild() {
      TA = build(A); TB = build(B);
      frames = [];
      var st = {}, cmp = 0, diffs = [];
      var changed = []; for (var i = 1; i < 16; i++) if (TA[i] !== TB[i]) changed.push(i);
      frames.push({ st: {}, cmp: 0, note: changed.length ? 'Each leaf hashes one key range; each parent hashes its two children\'s hashes. A changed value changes its leaf hash and every hash on the path up to the root. The two roots differ, so the replicas differ somewhere. Press Play to find where. Tap any leaf to change that replica\'s value.' : 'The roots are equal, so the replicas hold the same data: one comparison proves it. Tap a leaf in either tree to change a value.' });
      var q = [1];
      while (q.length) {
        var n = q.shift(); cmp++;
        var same = TA[n] === TB[n], s2 = k.clone(st);
        s2[n] = 'compare';
        frames.push({ st: s2, cmp: cmp, at: n, note: 'Compare node ' + (n >= 8 ? 'k' + (n - 8) : (n === 1 ? 'root' : '#' + n)) + ': A has <b>' + hx(TA[n]).slice(0, 4) + '</b>, B has <b>' + hx(TB[n]).slice(0, 4) + '</b>. ' + (same ? 'Equal, so everything below is equal too: skip it.' : n >= 8 ? 'Different, and this is a leaf: key range k' + (n - 8) + ' must be synced.' : 'Different: compare its two children next.') });
        st[n] = same ? 'done' : 'bad';
        if (same) { (function dim(c) { if (c >= 16) return; if (c !== n) st[c] = 'dim'; dim(2 * c); dim(2 * c + 1); })(n); }
        else if (n >= 8) diffs.push(n - 8);
        else { q.push(2 * n, 2 * n + 1); }
      }
      frames.push({ st: k.clone(st), cmp: cmp, fin: true, note: (diffs.length ? 'Done: ' + cmp + ' hash comparisons found ' + diffs.length + ' differing range' + (diffs.length > 1 ? 's' : '') + ' (k' + diffs.join(', k') + '). Only those ranges are sent over the network.' : 'The roots match: nothing to send.') + ' With 2²⁰ ranges and one difference, the same descent compares about 2 × 20 hashes instead of a million.' });
      player.set(frames);
    }
    function drawTree(T, vals, oy, title, which, st) {
      svg.appendChild(k.s('text', { x: 6, y: oy + 24, class: 'p39-txt ink', text: title }));
      for (var i = 2; i < 16; i++) {
        var p = i >> 1;
        svg.appendChild(k.s('line', { x1: nodeX(p), y1: nodeY(p, oy) + 12, x2: nodeX(i), y2: nodeY(i, oy) - 12, class: 'p39-medge' }));
      }
      for (var j = 1; j < 16; j++) (function (j) {
        var leaf = j >= 8, w = 48, x = nodeX(j), y = nodeY(j, oy);
        var r = k.s('rect', { x: x - w / 2, y: y - 12, width: w, height: 24, rx: 6, class: 'p39-mrect' + (leaf ? ' leaf' : '') + (st[j] ? ' s-' + st[j] : '') });
        svg.appendChild(r);
        svg.appendChild(k.s('text', { x: x, y: y, class: 'p39-mono', 'text-anchor': 'middle', text: hx(T[j]).slice(0, 4) }));
        if (leaf) {
          var idx = j - 8;
          svg.appendChild(k.s('text', { x: x, y: y + 26, class: 'p39-txt', 'text-anchor': 'middle', text: 'k' + idx }));
          svg.appendChild(k.s('text', { x: x, y: y + 42, class: 'p39-mono', 'text-anchor': 'middle', text: 'v' + vals[idx] }));
          var hit = k.s('rect', { x: x - w / 2, y: y - 14, width: w, height: 64, class: 'p39-hit', style: { cursor: 'pointer' } });
          hit.addEventListener('click', function () { if (which === 'A') A[idx]++; else B[idx]++; rebuild(); });
          svg.appendChild(hit);
        }
      })(j);
    }
    function draw(f) {
      svg.textContent = '';
      drawTree(TA, A, 0, 'Replica A', 'A', f.st);
      svg.appendChild(k.s('line', { x1: 10, x2: 430, y1: 208, y2: 208, class: 'p39-axis', 'stroke-dasharray': '4 5' }));
      drawTree(TB, B, 214, 'Replica B', 'B', f.st);
      var d = 0; for (var i = 0; i < 8; i++) if (A[i] !== B[i]) d++;
      vars.set({ 'hashes compared': f.cmp, 'ranges that differ': d, 'leaves (key ranges)': 8 });
    }
    var player = k.player({ frames: [], draw: draw, interval: 1000 });
    rebuild();
  });

  /* ==================================================================
     5. Raft: a live five-node cluster
     ================================================================== */
  DSA.viz('p39-raft', function (body, k) {
    css();
    var NN = 5, HB = 110, ET0 = 320, ET1 = 620, LAT0 = 45, LAT1 = 85, MAXLOG = 40, COLS = 8;
    var SPEED = 0.4, running = true;   // simulated ms per real ms
    var rnd, now, nodes, msgs, part, events, elections, writes;
    var POS = [];
    for (var i = 0; i < NN; i++) { var a = -Math.PI / 2 + i * 2 * Math.PI / NN; POS.push({ x: 220 + 112 * Math.cos(a), y: 140 + 104 * Math.sin(a) }); }
    var svg = k.s('svg', { viewBox: '0 0 440 290', class: 'p39-tap p39-clip', role: 'img', 'aria-label': 'Five servers in a ring exchanging Raft messages; tap a server to stop or restart it' });
    var gIsland = k.s('g'), gMsg = k.s('g'), gNodes = k.s('g');
    svg.appendChild(gIsland); svg.appendChild(gMsg); svg.appendChild(gNodes);
    var vars = k.vars(), out = note(k);
    var bWrite = k.button('Client write', function () { clientWrite(); }, 'primary',
      'Sends one write to the leader. Watch the new log column: it shows as not yet committed until 3 of the 5 servers store it, then turns committed, because a majority copy is what makes an entry safe from any future election.');
    var bSplit = k.button('Split network', function () { togglePart(); }, null,
      'Cuts two servers off from the other three (press again to heal). Only the side with 3 servers can elect a leader or commit. A write sent to a leader on the 2-server side stays uncommitted and is thrown away when the network heals.');
    var bRun = k.button('Pause', function () { running = !running; bRun.textContent = running ? 'Pause' : 'Run'; }, null,
      'Freezes the simulation so you can read the timers, the messages in flight and the logs. Press Run to continue.');
    k.explain('Tap a server', 'Stops that server, or restarts it. Stop the leader and its heartbeats end: the follower whose ring (election timer) empties first becomes a candidate in a higher term. Stop three servers and no leader can be elected at all.');
    body.appendChild(k.tools(bWrite, bSplit, bRun, k.button('Reset', function () { reset(); })));
    body.appendChild(k.stage(svg));
    var grid = k.grid({ rows: NN, cols: COLS, rowHead: ['S1', 'S2', 'S3', 'S4', 'S5'], colHead: [1, 2, 3, 4, 5, 6, 7, 8], corner: 'log' });
    var logBox = k.h('div', { class: 'p39-raftlog' }, k.label('Each server\'s log (number = term of the entry)'), grid.el);
    body.appendChild(logBox);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'leader'], ['compare', 'candidate'], [null, 'follower'], ['bad', 'stopped'], ['done', 'committed entry'], ['frontier', 'not yet committed']]));
    body.appendChild(out);

    // node drawings
    var nodeEls = [];
    for (var j = 0; j < NN; j++) (function (j) {
      var P = POS[j];
      var timer = k.s('circle', { cx: P.x, cy: P.y, r: 31, class: 'p39-timer', transform: 'rotate(-90 ' + P.x + ' ' + P.y + ')' });
      var c = k.s('circle', { cx: P.x, cy: P.y, r: 25 });
      var t1 = k.s('text', { x: P.x, y: P.y - 6, class: 'p39-lab', style: { fontSize: '13px' }, text: 'S' + (j + 1) });
      var t2 = k.s('text', { x: P.x, y: P.y + 10, class: 'p39-lab', style: { fontSize: '12px', fontWeight: 600 } });
      var role = k.s('text', { x: P.x, y: P.y + (P.y > 140 ? 46 : -44), class: 'p39-txt ink', 'text-anchor': 'middle' });
      var g = k.s('g', { class: 'g-node p39-rn' }, timer, c, t1, t2, role);
      g.addEventListener('click', function (e) { e.stopPropagation(); toggleNode(j); });
      gNodes.appendChild(g);
      nodeEls.push({ g: g, timer: timer, t1: t1, t2: t2, role: role });
    })(j);

    function log(s) { events.unshift(s); events.length = Math.min(events.length, 2); }
    function resetTimer(n) { n.deadline = now + ET0 + rnd() * (ET1 - ET0); n.span = n.deadline - now; }
    function cut(a, b) { return part && part[a] !== part[b]; }
    function send(from, to, type, data) {
      msgs.push({ from: from, to: to, type: type, d: data, t0: now, t1: now + LAT0 + rnd() * (LAT1 - LAT0), cut: cut(from, to) });
    }
    function lastTerm(n) { return n.log.length ? n.log[n.log.length - 1].term : 0; }
    function reset() {
      rnd = k.rng(2014); now = 0; msgs = []; part = null; events = []; elections = 0; writes = 0;
      nodes = [];
      for (var i = 0; i < NN; i++) { var n = { id: i, alive: true, role: 'F', term: 0, voted: null, log: [], commit: 0, votes: {}, next: [], match: [], hbAt: 0 }; resetTimer(n); nodes.push(n); }
      nodes[2].deadline = 260; nodes[2].span = 260;
      bSplit.textContent = 'Split network';
      log('All five servers start as followers in term 0. Each waits a random time (its ring) for a message from a leader.');
      render();
    }
    function startElection(n) {
      n.role = 'C'; n.term++; n.voted = n.id; n.votes = {}; n.votes[n.id] = 1; elections++;
      resetTimer(n);
      log('S' + (n.id + 1) + ' heard nothing before its timer ran out. It becomes a <b>candidate</b> for term ' + n.term + ', votes for itself and asks the others for votes.');
      for (var i = 0; i < NN; i++) if (i !== n.id) send(n.id, i, 'RV', { term: n.term, li: n.log.length, lt: lastTerm(n) });
    }
    function becomeLeader(n) {
      n.role = 'L'; n.next = []; n.match = [];
      for (var i = 0; i < NN; i++) { n.next[i] = n.log.length + 1; n.match[i] = 0; }
      if (n.log.length < MAXLOG) n.log.push({ term: n.term });   // an empty entry, as etcd's leader appends
      n.match[n.id] = n.log.length;
      log('S' + (n.id + 1) + ' has votes from a majority (3 of 5) and is <b>leader for term ' + n.term + '</b>. It appends an empty entry and starts sending heartbeats.');
      broadcast(n); n.hbAt = now + HB;
    }
    function broadcast(n) {
      for (var i = 0; i < NN; i++) {
        if (i === n.id) continue;
        var prev = n.next[i] - 1, ents = n.log.slice(prev, prev + 6).map(function (e) { return { term: e.term }; });
        send(n.id, i, 'AE', { term: n.term, pi: prev, pt: prev ? n.log[prev - 1].term : 0, ents: ents, lc: n.commit });
      }
    }
    function advance(n) {
      for (var N = n.log.length; N > n.commit; N--) {
        if (n.log[N - 1].term !== n.term) break;
        var c = 0; for (var i = 0; i < NN; i++) if (n.match[i] >= N) c++;
        if (c >= 3) { var old = n.commit; n.commit = N; if (N - old > 0 && N > 1) log('Entry ' + N + ' is stored on ' + c + ' of 5 servers, a majority, so leader S' + (n.id + 1) + ' marks entries up to ' + N + ' <b>committed</b>. They can never be lost now.'); break; }
      }
    }
    function stepDown(n, term) { if (n.role === 'L') log('S' + (n.id + 1) + ' saw term ' + term + ', newer than its own ' + n.term + ', so it stops being leader and becomes a follower.'); n.term = term; n.role = 'F'; n.voted = null; }
    function deliver(m) {
      var n = nodes[m.to], d = m.d;
      if (d.term > n.term) stepDown(n, d.term);
      if (m.type === 'RV') {
        var upToDate = d.lt > lastTerm(n) || (d.lt === lastTerm(n) && d.li >= n.log.length);
        var grant = d.term === n.term && (n.voted === null || n.voted === m.from) && upToDate;
        if (grant) { n.voted = m.from; resetTimer(n); }
        else if (d.term === n.term && !upToDate && n.voted === null) log('S' + (n.id + 1) + ' refuses its vote to S' + (m.from + 1) + ': the candidate\'s log is behind its own, and a leader must hold every committed entry.');
        send(n.id, m.from, 'RVR', { term: n.term, ok: grant });
      } else if (m.type === 'RVR') {
        if (n.role === 'C' && d.term === n.term && d.ok) {
          n.votes[m.from] = 1;
          if (Object.keys(n.votes).length >= 3) becomeLeader(n);
        }
      } else if (m.type === 'AE') {
        if (d.term < n.term) { send(n.id, m.from, 'AER', { term: n.term, ok: false, len: n.log.length }); return; }
        if (n.role !== 'F') n.role = 'F';
        resetTimer(n);
        if (d.pi > n.log.length || (d.pi > 0 && n.log[d.pi - 1].term !== d.pt)) { send(n.id, m.from, 'AER', { term: n.term, ok: false, len: n.log.length }); return; }
        var lost = 0;
        d.ents.forEach(function (e, j) {
          var idx = d.pi + j;
          if (idx < n.log.length && n.log[idx].term !== e.term) { lost += n.log.length - idx; n.log.length = idx; }
          if (idx >= n.log.length) n.log.push({ term: e.term });
        });
        if (lost) log('S' + (n.id + 1) + ' had ' + lost + ' uncommitted entr' + (lost > 1 ? 'ies' : 'y') + ' that the new leader does not have. It deletes them and copies the leader\'s log instead.');
        var last = d.pi + d.ents.length;
        if (d.lc > n.commit) n.commit = Math.min(d.lc, last);
        send(n.id, m.from, 'AER', { term: n.term, ok: true, match: last });
      } else if (m.type === 'AER') {
        if (n.role !== 'L' || d.term !== n.term) return;
        if (d.ok) { n.match[m.from] = Math.max(n.match[m.from], d.match); n.next[m.from] = n.match[m.from] + 1; advance(n); }
        else n.next[m.from] = Math.max(1, Math.min(n.next[m.from] - 1, d.len + 1));
      }
    }
    function step(dt) {
      now += dt;
      nodes.forEach(function (n) {
        if (!n.alive) return;
        if (n.role === 'L') { if (now >= n.hbAt) { broadcast(n); n.hbAt = now + HB; } }
        else if (now >= n.deadline) startElection(n);
      });
      var keep = [], due = [];
      msgs.forEach(function (m) { (now < m.t1 ? keep : due).push(m); });
      msgs = keep;                                   // replies sent while delivering are added to this list
      due.forEach(function (m) {
        if (m.cut || cut(m.from, m.to) || !nodes[m.to].alive) return;
        deliver(m);
      });
    }
    function leaders() { return nodes.filter(function (n) { return n.alive && n.role === 'L'; }); }
    function clientWrite() {
      var L = leaders();
      if (!L.length) { log('No server is leader right now, so the write cannot be accepted. A real client waits and retries.'); render(); return; }
      L.forEach(function (n) {
        if (n.log.length >= MAXLOG) return;
        n.log.push({ term: n.term }); n.match[n.id] = n.log.length; writes++; broadcast(n); n.hbAt = now + HB;
      });
      log(L.length > 1 ? 'Clients on both sides of the split sent a write to the leader they can see. Only a leader that reaches a majority can commit; watch which entry stays uncommitted.'
        : 'A client sent a write to leader S' + (L[0].id + 1) + '. It appends entry ' + L[0].log.length + ' (term ' + L[0].term + ') and sends it to the followers. It commits once 3 servers store it.');
      render();
    }
    function toggleNode(i) {
      var n = nodes[i];
      n.alive = !n.alive;
      if (n.alive) { n.role = 'F'; resetTimer(n); log('S' + (i + 1) + ' restarts as a follower. It kept its term, vote and log on disk, so it rejoins safely.'); }
      else log('S' + (i + 1) + ' stopped' + (n.role === 'L' ? '. It was the leader, so heartbeats stop; the first follower whose timer runs out starts an election.' : '.') + ' Tap it again to restart it.');
      render();
    }
    function togglePart() {
      if (part) { part = null; bSplit.textContent = 'Split network'; log('The network is whole again. Any old leader sees the higher term and steps down; lagging logs are repaired.'); render(); return; }
      var L = leaders(), a = L.length ? L[0].id : 0, b = (a + 1) % NN;
      part = []; for (var i = 0; i < NN; i++) part[i] = (i === a || i === b) ? 1 : 0;
      bSplit.textContent = 'Heal network';
      log('The network split: S' + (a + 1) + ' and S' + (b + 1) + ' are cut off from the other three. A side needs 3 votes to elect a leader, so only the bigger side can.');
      render();
    }
    function render() {
      // island
      gIsland.textContent = '';
      if (part) {
        var mem = []; for (var i = 0; i < NN; i++) if (part[i]) mem.push(POS[i]);
        var cx = (mem[0].x + mem[1].x) / 2, cy = (mem[0].y + mem[1].y) / 2, dx = mem[1].x - mem[0].x, dy = mem[1].y - mem[0].y;
        var ang = Math.atan2(dy, dx) * 180 / Math.PI, rx = Math.sqrt(dx * dx + dy * dy) / 2 + 44;
        gIsland.appendChild(k.s('ellipse', { cx: cx, cy: cy, rx: rx, ry: 50, class: 'p39-island', transform: 'rotate(' + ang + ' ' + cx + ' ' + cy + ')' }));
      }
      // messages
      gMsg.textContent = '';
      msgs.forEach(function (m) {
        var t = (now - m.t0) / (m.t1 - m.t0);
        if (m.cut && t > 0.5) return;
        var A = POS[m.from], B = POS[m.to], x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t;
        var cls = m.cut ? 'cut' : (m.type === 'RV' || m.type === 'RVR') ? 'vote' : (m.type === 'AE' && m.d.ents.length) ? 'app' : 'hb';
        gMsg.appendChild(k.s('circle', { cx: x, cy: y, r: cls === 'hb' ? 3.5 : 5.5, class: 'p39-msgdot ' + cls }));
      });
      // nodes
      var maxLen = 0;
      nodes.forEach(function (n, i) {
        var el = nodeEls[i], st = !n.alive ? 'bad' : n.role === 'L' ? 'active' : n.role === 'C' ? 'compare' : null;
        el.g.setAttribute('class', 'g-node p39-rn' + (st ? ' s-' + st : ''));
        el.t2.textContent = 't' + n.term;
        el.role.textContent = !n.alive ? 'stopped' : n.role === 'L' ? 'leader' : n.role === 'C' ? 'candidate' : '';
        var frac = n.alive && n.role !== 'L' ? k.clamp((n.deadline - now) / n.span, 0, 1) : 0, C = 2 * Math.PI * 31;
        el.timer.setAttribute('stroke-dasharray', (C * frac) + ' ' + C);
        el.timer.style.opacity = frac > 0 ? 1 : 0;
        maxLen = Math.max(maxLen, n.log.length);
      });
      // logs
      var from = Math.max(1, maxLen - COLS + 1);
      var heads = grid.el.querySelectorAll('tr:first-child th');
      for (var c = 0; c < COLS; c++) if (heads[c + 1]) heads[c + 1].textContent = from + c;
      grid.set({
        v: function (r, c) { var e = nodes[r].log[from - 1 + c]; return e ? e.term : null; },
        cls: function (r, c) { var n = nodes[r], idx = from + c, e = n.log[idx - 1]; if (!e) return null; return (idx <= n.commit ? 'done' : 'frontier') + (n.alive ? '' : ' dim'); }
      });
      var L = leaders(), term = Math.max.apply(null, nodes.map(function (n) { return n.term; }));
      var commit = Math.max.apply(null, nodes.map(function (n) { return n.commit; }));
      vars.set({ 'highest term': term, leader: L.length ? L.map(function (n) { return 'S' + (n.id + 1) + ' (t' + n.term + ')'; }).join(', ') : 'none', 'committed entries': commit, elections: elections });
      out.firstChild.innerHTML = events.join('<br>');
    }
    reset();
    var acc = 0;
    k.loop(function (dt) {
      if (!running) { render(); return; }
      var sim = dt * SPEED;
      while (sim > 0) { var s = Math.min(8, sim); step(s); sim -= s; }
      acc += dt;
      render();
    });
  });

  /* ==================================================================
     6. CRDTs: two replicas that merge without conflicts
     ================================================================== */
  DSA.viz('p39-crdt', function (body, k) {
    css();
    var type = 'g', item = 'milk', reps, naive, out = note(k);   // the OR-set works on one item, milk
    var typeSeg = k.seg([['g', 'G-counter'], ['pn', 'PN-counter'], ['or', 'OR-set']], type, function (v) { type = v; reset(); }, { name: 'CRDT type',
      help: '<b>G-counter</b> only counts up: one slot per replica. <b>PN-counter</b> adds a second set of slots for decrements, so it can go down. <b>OR-set</b> is a set of items where each add gets a unique tag. All three merge the same way, by keeping the larger or the union, so the order of syncs never matters.' });
    var REP_HELP = 'Each card\'s buttons change only that replica, as if the network between A and B were down: <b>+1</b> and <b>−1</b> raise that replica\'s own slot in P or in N, <b>Add milk</b> and <b>Remove milk</b> add a new tag or mark the seen tags removed. Act on both sides before syncing to create concurrent updates.';
    k.explain('Replica buttons', REP_HELP);
    body.appendChild(k.tools(typeSeg));
    var cards = k.h('div', { class: 'p39-reps' });
    body.appendChild(k.stage(cards,
      k.tools(k.button('Sync both ways', sync, 'primary',
        'Each replica merges the other\'s state: the larger number in every slot, or the union of tags and removed tags. Both cards then show the same value, and no update from either side is lost. The line below compares this with a plain number synced by "keep the larger".'), k.button('Reset', reset)),
      k.h('div', { class: 'p39-naive' })));
    body.appendChild(out);
    var naiveEl = body.querySelector('.p39-naive');
    var NAMES = ['A', 'B'];

    function fresh(i) { return { P: [0, 0], Nn: [0, 0], adds: [], rem: {}, ctr: 0, id: i }; }
    function reset() {
      reps = [fresh(0), fresh(1)]; naive = [0, 0];
      out.firstChild.innerHTML = type === 'g' ? 'A <dfn>G-counter</dfn> (grow-only counter) keeps one number per replica. A replica only increases its own number. The value is the sum. Add on both sides, then sync.'
        : type === 'pn' ? 'A <dfn>PN-counter</dfn> is two G-counters: P counts increments, N counts decrements, and the value is P − N.'
        : 'An <dfn>OR-set</dfn> (observed-remove set) tags every add with a unique id. A remove deletes only the tags that replica has seen. Try: add milk on A, sync, then remove milk on A while B adds milk again. Sync again.';
      paint();
    }
    function value(r) {
      if (type === 'g') return r.P[0] + r.P[1];
      if (type === 'pn') return (r.P[0] + r.P[1]) - (r.Nn[0] + r.Nn[1]);
      var s = {}; r.adds.forEach(function (a) { if (!r.rem[a.tag]) s[a.e] = 1; }); return Object.keys(s).sort();
    }
    function act(i, op) {
      var r = reps[i], nm = NAMES[i];
      if (op === 'inc') { r.P[i]++; naive[i]++; out.firstChild.innerHTML = 'Replica ' + nm + ' added 1 to <b>its own</b> slot: P[' + nm + '] = ' + r.P[i] + '. It never touches the other replica\'s slot, so two replicas never overwrite each other.'; }
      else if (op === 'dec') { r.Nn[i]++; naive[i]--; out.firstChild.innerHTML = 'Replica ' + nm + ' added 1 to its own slot of N, the decrement counter: N[' + nm + '] = ' + r.Nn[i] + '. Nothing ever goes down, which is why merging by "larger wins" stays correct.'; }
      else if (op === 'add') { r.ctr++; var t = nm + r.ctr; r.adds.push({ e: item, tag: t }); out.firstChild.innerHTML = 'Replica ' + nm + ' added <b>' + item + '</b> with the new tag <b>' + t + '</b>.'; }
      else if (op === 'rem') {
        var tags = r.adds.filter(function (a) { return a.e === item && !r.rem[a.tag]; }).map(function (a) { return a.tag; });
        tags.forEach(function (t) { r.rem[t] = 1; });
        out.firstChild.innerHTML = tags.length ? 'Replica ' + nm + ' removed <b>' + item + '</b> by marking the tags it has seen as removed: ' + tags.join(', ') + '. A tag added elsewhere that ' + nm + ' has not seen yet is not affected.' : 'Replica ' + nm + ' has no live <b>' + item + '</b> to remove.';
      }
      paint();
    }
    function merge(to, from) {
      var a = reps[to], b = reps[from];
      for (var i = 0; i < 2; i++) { a.P[i] = Math.max(a.P[i], b.P[i]); a.Nn[i] = Math.max(a.Nn[i], b.Nn[i]); }
      var have = {}; a.adds.forEach(function (x) { have[x.tag] = 1; });
      b.adds.forEach(function (x) { if (!have[x.tag]) a.adds.push({ e: x.e, tag: x.tag }); });
      Object.keys(b.rem).forEach(function (t) { a.rem[t] = 1; });
      naive[to] = Math.max(naive[to], naive[from]);
    }
    function sync() {
      merge(1, 0); merge(0, 1);
      out.firstChild.innerHTML = 'Each replica merged the other\'s state: ' + (type === 'or' ? 'the union of both tag lists and both removed lists' : 'the larger number in every slot') + '. Both replicas now show the same value, whatever order the updates happened in.';
      paint();
    }
    function stateHtml(r) {
      if (type === 'g') return 'P = [A:<b>' + r.P[0] + '</b>, B:<b>' + r.P[1] + '</b>]';
      if (type === 'pn') return 'P = [A:<b>' + r.P[0] + '</b>, B:<b>' + r.P[1] + '</b>]<br>N = [A:<b>' + r.Nn[0] + '</b>, B:<b>' + r.Nn[1] + '</b>]';
      if (!r.adds.length) return 'no tags yet';
      return r.adds.map(function (a) { return r.rem[a.tag] ? '<s>' + a.e + ' ' + a.tag + '</s>' : '<b>' + a.e + '</b> ' + a.tag; }).join(' · ');
    }
    function paint() {
      cards.textContent = '';
      reps.forEach(function (r, i) {
        var v = value(r);
        var btns = type === 'g' ? [k.button('+1', function () { act(i, 'inc'); })]
          : type === 'pn' ? [k.button('+1', function () { act(i, 'inc'); }), k.button('−1', function () { act(i, 'dec'); })]
          : [k.button('Add milk', function () { act(i, 'add'); }), k.button('Remove milk', function () { act(i, 'rem'); })];
        var st = k.h('div', { class: 'st' }); st.innerHTML = stateHtml(r);
        var row = k.tools.apply(null, btns);
        k.explain('Replica buttons', REP_HELP, row);
        cards.appendChild(k.h('div', { class: 'p39-rep' }, k.h('h5', { text: 'Replica ' + NAMES[i] }),
          k.h('div', { class: 'big', text: type === 'or' ? '{' + v.join(', ') + '}' : String(v) }), st, row));
      });
      if (type === 'or') naiveEl.innerHTML = 'Rule: an item is in the set if it has at least one tag that is not removed. When an add and a remove of the same item happen concurrently, the add\'s new tag survives: <b>add wins</b>.';
      else {
        var truth = type === 'g' ? reps[0].P[0] + reps[1].P[1] : (reps[0].P[0] + reps[1].P[1]) - (reps[0].Nn[0] + reps[1].Nn[1]);
        naiveEl.innerHTML = 'Operations so far add up to <b>' + truth + '</b>. A plain integer that replicas sync by "keep the larger" would show <b>' + Math.max(naive[0], naive[1]) + '</b>' + (Math.max(naive[0], naive[1]) !== truth ? ': updates made on both sides at once were lost.' : '.');
      }
    }
    reset();
  });

  /* ==================================================================
     7. Snowflake ids: 41 + 10 + 12 bits
     ================================================================== */
  DSA.viz('p39-snowflake', function (body, k) {
    css();
    var EPOCH = 1288834974657n;                 // Twitter's epoch: 4 Nov 2010, 01:42:54.657 UTC
    var START = 1797638400000;                  // 2026-12-19 00:00:00 UTC, the clock this widget starts from
    var clock, lastTs, seq, machine = 37, onBack = 'refuse', ids;   // this generator is machine 37
    var svg = k.s('svg', { viewBox: '0 0 440 176', role: 'img', 'aria-label': 'The 64 bits of the newest id in four rows of sixteen, coloured by field' });
    var vars = k.vars(), out = note(k), list = k.h('div', { class: 'p39-ids' });
    var bNext = k.button('Next id', function () { gen(); }, 'primary', 'Makes one id from the current clock. Press it again without moving the clock and only the 12-bit sequence (the last bits) goes up by 1, because both ids fall in the same millisecond.');
    var seg = k.seg([['refuse', 'Clock back: refuse'], ['wait', 'Clock back: wait']], onBack, function (v) { onBack = v; }, { name: 'Clock goes back',
      help: 'What the generator does when the clock reads earlier than its last id. <b>Refuse</b> throws an error and makes no id. <b>Wait</b> holds until the clock reaches the last timestamp again, then goes on. Both avoid issuing an id that could repeat one already given out.' });
    var clk = k.tools(k.button('Clock +1 ms', function () { clock += 1; say('The clock moved forward 1 ms. The next id starts a new millisecond, so its sequence goes back to 0.'); }),
      k.button('Clock jumps back 3 ms', function () { clock -= 3; say('An NTP correction moved the clock <b>back 3 ms</b>. Ids made now would carry an older timestamp than ids already issued. Press Next id.'); }));
    k.explain('Clock buttons', 'The widget\'s clock only moves when you press these. <b>+1 ms</b> starts a new millisecond, so the next id\'s sequence is back at 0. <b>Jumps back 3 ms</b> imitates an NTP correction; the next id then hits the "Clock goes back" rule.', clk);
    body.appendChild(k.tools(bNext, seg));
    body.appendChild(clk);
    body.appendChild(k.stage(svg, list));
    body.appendChild(vars.el);
    body.appendChild(k.legend([[null, 'sign bit (always 0)'], ['frontier', '41-bit timestamp'], ['compare', '10-bit machine'], ['done', '12-bit sequence']]));
    body.appendChild(out);

    function reset() { clock = START; lastTs = -1; seq = 0; ids = []; }
    function say(h) { out.firstChild.innerHTML = h; paint(); }
    function make() {
      var ts = clock;
      if (ts < lastTs) {
        if (onBack === 'refuse') return { err: 'Refused: the clock reads ' + (lastTs - ts) + ' ms earlier than the last id. Issuing an id now could repeat one, so the generator throws an error (Twitter\'s original did this).' };
        var waited = lastTs - ts; clock = lastTs; ts = clock;
        var w = 'Waited ' + waited + ' ms for the clock to catch up. ';
      }
      if (ts === lastTs) {
        seq = (seq + 1) & 4095;
        if (seq === 0) { clock++; ts = clock; }
      } else seq = 0;
      lastTs = ts;
      var id = (BigInt(ts) - EPOCH) << 22n | BigInt(machine) << 12n | BigInt(seq);
      return { id: id, ts: ts, seq: seq, m: machine, pre: w || '' };
    }
    function gen() {
      var r = make(), msg;
      if (r.err) { ids.unshift({ bad: true, text: 'error: clock moved backwards' }); msg = r.err; }
      else {
        ids.unshift({ id: r.id, text: r.id.toString() + '  (seq ' + r.seq + ')' });
        msg = (r.pre || '') + 'New id: timestamp ' + (BigInt(r.ts) - EPOCH) + ' ms since the epoch, machine ' + r.m + ', sequence ' + r.seq + '.' + (r.seq > 0 ? ' Same millisecond as the id before, so only the sequence went up (12 bits allow 4,096 ids per ms).' : '') + ' Each id is larger than the one before, so they sort by creation time.';
      }
      ids.length = Math.min(ids.length, 6);
      say(msg);
    }
    function paint() {
      svg.textContent = '';
      var cur = ids.filter(function (x) { return !x.bad; })[0], id = cur ? cur.id : 0n;
      var bits = id.toString(2); while (bits.length < 64) bits = '0' + bits;
      var CW = 24, X0 = 48;
      for (var r = 0; r < 4; r++) {
        svg.appendChild(k.s('text', { x: X0 - 8, y: 30 + r * 40, class: 'p39-txt', 'text-anchor': 'end', text: String(63 - r * 16) }));
        for (var c = 0; c < 16; c++) {
          var b = r * 16 + c, f = b === 0 ? 0 : b <= 41 ? 1 : b <= 51 ? 2 : 3;
          svg.appendChild(k.s('rect', { x: X0 + c * CW, y: 16 + r * 40, width: CW, height: 28, rx: 4, class: 'p39-bit f' + f }));
          svg.appendChild(k.s('text', { x: X0 + c * CW + CW / 2, y: 30 + r * 40, class: 'p39-bitt', text: bits[b] }));
        }
      }
      var tsMs = cur ? Number(id >> 22n) : 0;
      vars.set({ timestamp: cur ? tsMs + ' ms' : '-', date: cur ? new Date(tsMs + Number(EPOCH)).toISOString().replace('T', ' ').slice(0, 23) : '-', machine: cur ? Number((id >> 12n) & 1023n) : '-', sequence: cur ? Number(id & 4095n) : '-', 'clock now': new Date(clock).toISOString().slice(11, 23) });
      list.textContent = '';
      list.appendChild(k.h('span', { text: 'newest ids, newest first:' }));
      ids.forEach(function (x, i) { list.appendChild(k.h('span', { class: x.bad ? 'bad' : i === 0 ? 'new' : '', text: x.text })); });
    }
    reset();
    gen();
    out.firstChild.innerHTML = 'Press <b>Next id</b>. Bits 62 to 22 hold milliseconds since a chosen epoch, bits 21 to 12 the machine, bits 11 to 0 a counter within the millisecond.';
  });
})();
