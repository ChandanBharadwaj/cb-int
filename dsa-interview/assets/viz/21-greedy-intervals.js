/* Widgets for pages/21-greedy-intervals.html
   p21-coins   greedy against the true fewest coins, with a strip of every target where greedy loses
   p21-rules   one room, many meetings: pick a greedy rule and compare it with the best possible
   p21-merge   merge intervals: sort by start, then one block that grows or closes
   p21-rooms   meeting rooms: a sweep line, room lanes, a live "in use" chart and the min-heap of end times
   p21-jump    jump game: the farthest-reach frontier on a tape (can you reach / fewest jumps)      */
(function () {
  'use strict';
  if (!document.getElementById('p21-style')) {
    var st = document.createElement('style');
    st.id = 'p21-style';
    st.textContent =
      '.p21-bar{transition:transform .45s cubic-bezier(.3,1.1,.4,1),opacity .3s}' +
      '.p21-bar rect{transition:fill .3s,stroke .3s,width .35s}' +
      '.p21-bar.s-dim{opacity:.5}.p21-bar.p21-wait{opacity:.62}.p21-bar.p21-wait rect{stroke-dasharray:4 3}' +
      '.p21-bar.s-path rect{fill:var(--v-idle);stroke:var(--v-path);stroke-width:3}.p21-bar.s-path text{fill:var(--v-idle-ink)}' +
      '.p21-bar.p21-click{cursor:pointer}' +
      '.p21-ax{font:600 13px var(--mono);fill:var(--text-soft);text-anchor:middle}' +
      '.p21-cap{font:650 13px var(--sans);fill:var(--text);paint-order:stroke;stroke:var(--v-stage);stroke-width:4px}' +
      '.p21-tick{stroke:var(--border-strong);stroke-width:1}' +
      '.p21-line{stroke:var(--svg-stroke);stroke-width:1.5}' +
      '.p21-guide{stroke:var(--v-active);stroke-width:2;stroke-dasharray:5 4;transition:transform .45s ease,opacity .3s}' +
      '.p21-sweep{stroke:var(--v-compare);stroke-width:2.5;transition:transform .5s ease,opacity .3s}' +
      '.p21-area{fill:var(--v-frontier);opacity:.35}' +
      '.p21-step{fill:none;stroke:var(--v-frontier);stroke-width:2}' +
      '.p21-peak{stroke:var(--v-bad);stroke-width:1.5;stroke-dasharray:4 3}' +
      '.p21-reach{fill:var(--v-frontier);transition:width .4s ease}' +
      '.p21-arc{fill:none;stroke:var(--v-active);stroke-width:2.2;stroke-dasharray:5 4}' +
      '.p21-sq{stroke:var(--v-stage);stroke-width:1.5;cursor:pointer}' +
      '.p21-sq.on{stroke:var(--text);stroke-width:2.5}' +
      '@media (prefers-reduced-motion: reduce){.p21-bar,.p21-bar rect,.p21-guide,.p21-sweep,.p21-reach{transition:none}}';
    document.head.appendChild(st);
  }

  var W = 440, IDS = 'ABCDEFGHIJKLMNOP';

  /* "1-4 2-6" -> [{id:'A', s:1, e:4}, ...]; null when the text is not a valid list */
  function parseIv(str, maxN, maxT) {
    var parts = String(str).trim().split(/[\s,;]+/).filter(Boolean), out = [];
    if (!parts.length || parts.length > maxN) return null;
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d{1,2})-(\d{1,2})$/.exec(parts[i]);
      if (!m) return null;
      var s = +m[1], e = +m[2];
      if (s >= e || e > maxT) return null;
      out.push({ id: IDS[i], s: s, e: e });
    }
    return out;
  }
  function fmtSet(set) { return set.map(function (m) { return m.s + '-' + m.e; }).join(' '); }
  function iv(m) { return '[' + m.s + ',' + m.e + ']'; }
  function spanOf(set) { var T = 12; set.forEach(function (m) { T = Math.max(T, m.e); }); return T + (T % 2); }
  function scaleOf(T, left) { left = left == null ? 16 : left; return function (t) { return left + t * (W - left - 16) / T; }; }
  function names(list) {
    var a = list.map(function (m) { return m.id; });
    return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  }
  /* pack intervals into rows so that no two in a row overlap */
  function lanesOf(set) {
    var ends = [], lane = {};
    set.slice().sort(function (a, b) { return a.s - b.s || a.e - b.e; }).forEach(function (m) {
      var r = 0;
      while (r < ends.length && ends[r] > m.s) r++;
      ends[r] = m.e; lane[m.id] = r;
    });
    return { lane: lane, n: ends.length };
  }
  function axis(k, svg, T, y, X) {
    svg.appendChild(k.s('line', { class: 'p21-line', x1: X(0), x2: X(T), y1: y, y2: y }));
    var step = T <= 16 ? 2 : 4;
    for (var t = 0; t <= T; t++) {
      svg.appendChild(k.s('line', { class: 'p21-tick', x1: X(t), x2: X(t), y1: y, y2: y + (t % step ? 4 : 7) }));
      if (t % step === 0) svg.appendChild(k.s('text', { class: 'p21-ax', x: X(t), y: y + 21, text: t }));
    }
  }
  /* one interval drawn as a bar; moved with a transform so it glides */
  function makeBar(k, label, h) {
    h = h || 18;
    var rect = k.s('rect', { x: 0, y: 0, height: h, rx: 6 });
    var txt = k.s('text', { y: h / 2, text: label });
    var g = k.s('g', { class: 'g-node p21-bar' }, rect, txt);
    return {
      g: g,
      place: function (x0, x1, y) {
        var w = Math.max(4, x1 - x0 - 2);
        rect.setAttribute('width', w); txt.setAttribute('x', w / 2);
        g.style.transform = 'translate(' + (x0 + 1) + 'px,' + y + 'px)';
      },
      text: function (t) { txt.textContent = t; },
      state: function (stt, extra) { g.setAttribute('class', 'g-node p21-bar' + (stt ? ' s-' + stt : '') + (extra ? ' ' + extra : '')); }
    };
  }
  function clash(a, b) { return a.s < b.e && b.s < a.e; }

  /* ---------- 1. Coins: greedy against the true fewest coins ---------- */
  DSA.viz('p21-coins', function (body, k) {
    var coins = [1, 3, 4], target = 6, MAXT = 30;
    var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'coins chosen by greedy and by the best answer' });
    var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var vars = k.vars();

    function greedy(t) {
      var rem = t, used = [];
      coins.slice().sort(function (a, b) { return b - a; }).forEach(function (c) { while (rem >= c) { used.push(c); rem -= c; } });
      return { used: used, rem: rem };
    }
    function best(t) {
      var dp = [0], from = [0];
      for (var a = 1; a <= t; a++) {
        dp[a] = Infinity; from[a] = 0;
        for (var j = 0; j < coins.length; j++) if (coins[j] <= a && dp[a - coins[j]] + 1 < dp[a]) { dp[a] = dp[a - coins[j]] + 1; from[a] = coins[j]; }
      }
      if (dp[t] === Infinity) return null;
      var used = [];
      for (var x = t; x > 0; x -= from[x]) used.push(from[x]);
      return used.sort(function (p, q) { return q - p; });
    }
    function verdict(t) { var g = greedy(t), b = best(t); return !b ? 'none' : g.rem > 0 ? 'stuck' : g.used.length > b.length ? 'worse' : 'same'; }
    function row(y, title, used, stt, tail) {
      svg.appendChild(k.s('text', { class: 'p21-cap', x: 16, y: y, text: title }));
      var show = used.length > 12 ? used.slice(0, 11) : used;
      show.forEach(function (c, i) {
        svg.appendChild(k.s('g', { class: 'g-node s-' + stt, transform: 'translate(' + (32 + i * 33) + ',' + (y + 28) + ')' },
          k.s('circle', { r: 14 }), k.s('text', { text: c })));
      });
      var extra = used.length > 12 ? '+' + (used.length - 11) + ' more' : (tail || '');
      if (extra) svg.appendChild(k.s('text', { class: 'p21-cap', x: 32 + show.length * 33 - 8, y: y + 32, text: extra }));
    }
    function sum(a) { return a.join(' + '); }
    function render() {
      svg.textContent = '';
      var g = greedy(target), b = best(target), v = verdict(target);
      row(16, 'Greedy, biggest coin first: ' + (g.rem ? 'stuck' : g.used.length + (g.used.length === 1 ? ' coin' : ' coins')),
        g.used, v === 'same' ? 'done' : 'bad', g.rem ? '… ' + g.rem + ' left, no coin fits' : '');
      row(88, 'Fewest coins possible: ' + (b ? b.length + (b.length === 1 ? ' coin' : ' coins') : 'none'), b || [], 'done', b ? '' : 'this amount cannot be made');
      svg.appendChild(k.s('text', { class: 'p21-cap', x: 16, y: 168, text: 'Every amount from 1 to ' + MAXT + ' (tap one):' }));
      var cw = 408 / MAXT, lose = 0;
      for (var t = 1; t <= MAXT; t++) {
        var vt = verdict(t);
        if (vt === 'worse' || vt === 'stuck') lose++;
        (function (tt) {
          var r = k.s('rect', { class: 'p21-sq' + (tt === target ? ' on' : ''), x: 16 + (tt - 1) * cw, y: 178, width: cw, height: 24, rx: 4,
            fill: vt === 'same' ? 'var(--v-done)' : vt === 'none' ? 'var(--v-idle)' : 'var(--v-bad)' });
          r.addEventListener('click', function () { target = tt; slider.set(tt); render(); });
          svg.appendChild(r);
        })(t);
        if (t === 1 || t % 5 === 0) svg.appendChild(k.s('text', { class: 'p21-ax', x: 16 + (t - 0.5) * cw, y: 222, text: t }));
      }
      vars.set({ coins: coins.join(', '), amount: target, greedy: g.rem ? 'stuck' : g.used.length, fewest: b ? b.length : 'none', 'amounts where greedy loses': lose + ' of ' + MAXT });
      var msg;
      if (v === 'none') msg = 'No combination of these coins adds up to <b>' + target + '</b>. Greedy and every other method fail here.';
      else if (v === 'stuck') msg = 'Greedy takes ' + (g.used.length ? sum(g.used) : 'nothing') + ', then has <b>' + g.rem + '</b> left and no coin that fits. It never goes back, so it gives up. Yet ' + sum(b) + ' = ' + target + ' works.';
      else if (v === 'worse') msg = 'Greedy takes <b>' + g.used[0] + '</b> first because it is the biggest coin that fits. The rest then costs ' + (g.used.length - 1) + ' more, for <b>' + g.used.length + '</b> coins: ' + sum(g.used) + '. The best answer is ' + sum(b) + ', only <b>' + b.length + '</b>. The first choice ruled out the best answer.';
      else msg = 'For ' + target + ' greedy takes ' + sum(g.used) + ': <b>' + g.used.length + '</b> ' + (g.used.length === 1 ? 'coin' : 'coins') + ', and nothing uses fewer. ' +
        (lose ? 'But these coins fool greedy on ' + lose + ' of the ' + MAXT + ' amounts (red). Tap a red square.' : 'With these coins greedy is right for every amount up to ' + MAXT + '.');
      note.firstChild.innerHTML = msg;
    }
    var field = k.input({ label: 'coin values (1 to 6 coins, each 1 to 30)', name: 'Coin values', value: coins.join(' '), width: 230,
      help: 'Your own coin set. The strip below is redrawn for every amount from 1 to 30, so you see at once whether greedy is safe for these coins. Add a 2 to 1 3 4 and the red squares disappear.', on: function (v) {
      var a = k.ints(v, { min: 1, max: 30, minLen: 1, maxLen: 6 }); field.bad(!a);
      if (a) { coins = a.filter(function (c, i) { return a.indexOf(c) === i; }).sort(function (p, q) { return p - q; }); render(); }
    } });
    var slider = k.slider({ label: 'amount to pay', name: 'Amount to pay', min: 1, max: MAXT, value: target, width: 170,
      help: 'The amount shown in the two coin rows. Slide onto a red amount and greedy\'s first, biggest coin is the mistake: the fewest-coins row starts with a smaller coin.', on: function (v) { target = v; render(); } });
    function preset(list, t) { return k.button(list.join(', '), function () { coins = list.slice(); target = t; field.input.value = list.join(' '); field.bad(false); slider.set(t); render(); }); }
    body.appendChild(k.tools(field, slider));
    var exRow = k.tools(preset([1, 3, 4], 6), preset([1, 5, 10, 25], 30), preset([3, 5], 9));
    k.explain('Example coin sets', '<b>1, 3, 4</b>: greedy pays 6 as 4 + 1 + 1, the best is 3 + 3, and 7 of the 30 amounts are red. <b>1, 5, 10, 25</b>: everyday coins, where greedy is right for every amount. <b>3, 5</b>: no coin 1, so greedy can get stuck: for 9 it takes 5 + 3 and has 1 left, yet 3 + 3 + 3 works.', exRow);
    k.explain('Tap an amount', 'Tap a square in the strip to pay that amount; the slider follows. Green: greedy uses as few coins as possible. Red: greedy uses more coins or gets stuck. Grey: no mix of these coins makes it.');
    body.appendChild(exRow);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'greedy matches the fewest coins'], ['bad', 'greedy uses more coins, or gets stuck'], ['', 'amount cannot be made at all']]));
    render();
  });

  /* ---------- 2. One room, many meetings: which greedy rule books the most? ---------- */
  DSA.viz('p21-rules', function (body, k) {
    var RULES = [['start', 'Earliest start'], ['short', 'Shortest'], ['conf', 'Fewest clashes'], ['end', 'Earliest end']];
    var BREAK = {
      start: '0-15 1-3 4-6 7-9 10-12',
      short: '0-5 4-7 6-11 10-13 12-17',
      conf: '0-3 4-7 8-11 12-15 6-9 1-5 2-5 2-6 10-13 10-14 9-13'
    };
    var set = parseIv('0-7 1-3 2-6 4-6 5-9 7-9 8-13 10-12', 11, 18), rule = 'start', prefix = '';
    var svg = k.s('svg', { viewBox: '0 0 440 120', role: 'img', 'aria-label': 'meetings on a timeline' });
    var bars = {}, vars = k.vars(), seed = 3;

    function run(r, list) {
      var rem = list.slice(), steps = [];
      while (rem.length) {
        var bestM = null, bk = null, bc = 0;
        rem.forEach(function (m) {
          var c = rem.filter(function (o) { return o !== m && clash(o, m); }).length;
          var key = r === 'start' ? [m.s, m.e] : r === 'short' ? [m.e - m.s, m.e] : r === 'conf' ? [c, m.e] : [m.e, m.s];
          if (!bestM || key[0] < bk[0] || (key[0] === bk[0] && key[1] < bk[1])) { bestM = m; bk = key; bc = c; }
        });
        var rej = rem.filter(function (o) { return o !== bestM && clash(o, bestM); });
        rem = rem.filter(function (o) { return o !== bestM && rej.indexOf(o) < 0; });
        steps.push({ pick: bestM, rej: rej, c: bc });
      }
      return steps;
    }
    function count(r) { return run(r, set).length; }
    function why(r, s) {
      var m = s.pick;
      return r === 'start' ? '<b>' + m.id + '</b> ' + iv(m) + ' starts earliest of the meetings still free.'
        : r === 'short' ? '<b>' + m.id + '</b> ' + iv(m) + ' is the shortest meeting still free (' + (m.e - m.s) + ' long).'
        : r === 'conf' ? '<b>' + m.id + '</b> ' + iv(m) + ' overlaps ' + s.c + ' of the meetings still free, fewer than any other.'
        : '<b>' + m.id + '</b> ' + iv(m) + ' ends earliest (at ' + m.e + ') of the meetings still free.';
    }
    function build() {
      var steps = run(rule, set), opt = run('end', set), f = [], picked = [], gone = [];
      var label = RULES.filter(function (x) { return x[0] === rule; })[0][1].toLowerCase();
      f.push({ picked: [], gone: [], note: prefix + 'One room, ' + set.length + ' meeting requests. Rule: always book the <b>' + label + '</b> meeting that still fits. Two meetings clash when they overlap. One may start at the moment another ends.' });
      steps.forEach(function (s) {
        f.push({ picked: picked.slice(), gone: gone.slice(), now: s.pick.id, out: s.rej.map(function (m) { return m.id; }),
          note: why(rule, s) + ' Book it. ' + (s.rej.length ? 'It overlaps ' + names(s.rej) + ', so ' + (s.rej.length === 1 ? 'that one is' : 'those are') + ' ruled out for good.' : 'Nothing that is left overlaps it.') });
        picked.push(s.pick.id); s.rej.forEach(function (m) { gone.push(m.id); });
      });
      var n = steps.length, m = opt.length, optIds = opt.map(function (s) { return s.pick.id; });
      f.push({ picked: picked.slice(), gone: gone.slice(), fin: true, miss: n < m ? optIds.filter(function (id) { return picked.indexOf(id) < 0; }) : [],
        note: n < m ? 'This rule booked <b>' + n + '</b>, but <b>' + m + '</b> meetings fit: ' + optIds.join(', ') + ' (the ones it missed are outlined). The rule looked at the wrong thing.'
          : rule === 'end' ? 'Booked <b>' + n + '</b>, and no schedule fits more. Earliest end is never beaten, on any set. The next section proves it.'
          : 'This rule booked <b>' + n + '</b>, which is the most that fit. It was right on this set, but not on every set. Press “Break this rule”.' });
      return f;
    }
    function mk() {
      var T = spanOf(set), X = scaleOf(T), L = lanesOf(set), top = 6, rowH = 24;
      svg.textContent = ''; bars = {};
      svg.setAttribute('viewBox', '0 0 440 ' + (top + L.n * rowH + 34));
      axis(k, svg, T, top + L.n * rowH + 4, X);
      set.forEach(function (m) {
        var b = bars[m.id] = makeBar(k, m.id);
        b.place(X(m.s), X(m.e), top + L.lane[m.id] * rowH);
        svg.appendChild(b.g);
      });
      var best = count('end'), o = {};
      RULES.forEach(function (r) { var c = count(r[0]); o[r[1].toLowerCase()] = c + (c < best ? ' of ' + best + ' ✗' : ' of ' + best + ' ✓'); });
      vars.set(o);
    }
    function draw(fr) {
      set.forEach(function (m) {
        var id = m.id;
        bars[id].state(fr.now === id ? 'active' : fr.out && fr.out.indexOf(id) >= 0 ? 'bad' : fr.picked.indexOf(id) >= 0 ? 'done'
          : fr.miss && fr.miss.indexOf(id) >= 0 ? 'path' : fr.gone.indexOf(id) >= 0 ? 'dim' : null);
      });
    }
    function reload(p) { prefix = p || ''; mk(); player.set(build()); field.input.value = fmtSet(set); field.bad(false); }
    function randomSet() {
      var rnd = k.rng(seed++), n = 7 + Math.floor(rnd() * 2), out = [];
      for (var i = 0; i < n; i++) {
        var s = Math.floor(rnd() * 14), len = 1 + Math.floor(rnd() * rnd() * 7);
        out.push({ id: IDS[i], s: s, e: Math.min(16, s + len) });
      }
      return out;
    }
    var seg = k.seg(RULES, rule, function (v) { rule = v; reload(); }, { name: 'Rule',
      help: 'What the room books next among the meetings that still fit. <b>Earliest start</b>, <b>Shortest</b> and <b>Fewest clashes</b> each look sensible and each can lose. <b>Earliest end</b> always books the most, because finishing first leaves the most time for the rest. On this set earliest start books 3 and the others 4.' });
    var field = k.input({ label: 'your meetings as start-end (up to 11, times 0 to 18)', name: 'Your meetings', value: fmtSet(set), width: 260,
      help: 'Your own meetings, such as 0-15 1-3. The chips under the timeline count what each rule books on them, so you can hunt for a set that fools a rule.', on: function (v) {
      var a = parseIv(v, 11, 18); field.bad(!a); if (a) { set = a; prefix = ''; mk(); player.set(build()); }
    } });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(field,
      k.button('Break this rule', function () {
        if (BREAK[rule]) { set = parseIv(BREAK[rule], 11, 18); reload('This set was built to defeat the rule. '); }
        else { set = randomSet(); reload('No set can break this rule, so here is a random one. '); }
      }, 'primary', 'Loads a set made to beat the chosen rule. Earliest start is fooled by one long early meeting (1 of 4), shortest by short meetings that each overlap two longer ones. For earliest end no such set exists, so you get a random set and it still books the most.')));
    body.appendChild(k.stage(svg));
    body.appendChild(k.label('meetings booked by each rule on this set'));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'booked now'], ['done', 'booked'], ['bad', 'ruled out by this booking'], ['dim', 'ruled out earlier'], ['path', 'in a best answer, missed by the rule']]));
    mk();
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 3. Merge intervals: sort by start, then one block grows or closes ---------- */
  DSA.viz('p21-merge', function (body, k) {
    var set = parseIv('8-10 1-4 13-14 2-6 9-11 3-5', 8, 20), touch = true;
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'intervals being merged on a timeline' });
    var bars = {}, pool = [], guide, X, rowsTop = 4, rowH = 23, resY = 0, vars = k.vars();

    function build() {
      var f = [], sorted = set.slice().sort(function (a, b) { return a.s - b.s; });
      var ord0 = set.map(function (m) { return m.id; }), ord = sorted.map(function (m) { return m.id; });
      var out = [], cur = null, used = [], op = touch ? '≤' : '<';
      function snap(o) { o.out = k.clone(out); o.cur = cur ? { s: cur.s, e: cur.e } : null; o.used = used.slice(); f.push(o); }
      snap({ ord: ord0, note: set.length + ' intervals in the order they arrived. Two that overlap can be anywhere in the list, so checking every pair would take about n² comparisons.' });
      snap({ ord: ord, note: 'Sort by start time. Now every interval that can overlap the block you are building arrives before the first gap after it.' });
      cur = { s: sorted[0].s, e: sorted[0].e }; used.push(sorted[0].id);
      snap({ ord: ord, at: sorted[0].id, note: 'Open a block with <b>' + sorted[0].id + '</b> ' + iv(sorted[0]) + '. It may still grow, so nothing is written to the answer yet. The dashed line marks where the block ends.' });
      for (var i = 1; i < sorted.length; i++) {
        var m = sorted[i];
        if (touch ? m.s <= cur.e : m.s < cur.e) {
          var old = cur.e; cur.e = Math.max(cur.e, m.e); used.push(m.id);
          snap({ ord: ord, at: m.id, note: '<b>' + m.id + '</b> starts at ' + m.s + ', and ' + m.s + ' ' + op + ' ' + old + ' (the block end): overlap. New end = max(' + old + ', ' + m.e + ') = <b>' + cur.e + '</b>.' +
            (m.e <= old ? ' ' + m.id + ' sits inside the block, so the end stays put. Without max the block would shrink.' : '') });
        } else {
          out.push(cur); var closed = cur; cur = { s: m.s, e: m.e }; used.push(m.id);
          snap({ ord: ord, at: m.id, note: '<b>' + m.id + '</b> starts at ' + m.s + ', after the block end ' + closed.e + ': a gap. Later intervals start even later, so nothing can touch ' + iv(closed) + ' again. Close it and open a new block at ' + m.id + '.' });
        }
      }
      out.push(cur); cur = null;
      snap({ ord: ord, fin: true, note: 'No intervals left, so close the last block. Answer: <b>' + out.map(iv).join(' ') + '</b>. The sort cost O(n log n). The sweep read each interval once.' });
      return f;
    }
    function mk() {
      var T = spanOf(set); X = scaleOf(T);
      svg.textContent = ''; bars = {}; pool = [];
      var axY = rowsTop + set.length * rowH + 4; resY = axY + 44;
      svg.setAttribute('viewBox', '0 0 440 ' + (resY + 26));
      axis(k, svg, T, axY, X);
      svg.appendChild(k.s('text', { class: 'p21-cap', x: 16, y: resY - 6, text: 'merged result' }));
      guide = k.s('line', { class: 'p21-guide', x1: 0, x2: 0, y1: 0, y2: resY + 22 });
      svg.appendChild(guide);
      set.forEach(function (m) { var b = bars[m.id] = makeBar(k, m.id); svg.appendChild(b.g); });
      for (var i = 0; i < set.length; i++) { var p = makeBar(k, '', 20); p.g.style.opacity = 0; pool.push(p); svg.appendChild(p.g); }
    }
    function draw(fr) {
      set.forEach(function (m) {
        bars[m.id].place(X(m.s), X(m.e), rowsTop + fr.ord.indexOf(m.id) * rowH);
        bars[m.id].state(fr.fin ? 'dim' : fr.at === m.id ? 'compare' : fr.used.indexOf(m.id) >= 0 ? 'dim' : null);
      });
      var blocks = fr.out.map(function (b) { return { b: b, st: 'done' }; });
      if (fr.cur) blocks.push({ b: fr.cur, st: 'active' });
      pool.forEach(function (p, i) {
        var bl = blocks[i];
        if (!bl) { p.g.style.opacity = 0; return; }
        p.g.style.opacity = 1;
        p.place(X(bl.b.s), X(bl.b.e), resY);
        p.text(X(bl.b.e) - X(bl.b.s) >= 50 ? iv(bl.b) : '');
        p.state(bl.st);
      });
      if (fr.cur) { guide.style.opacity = 1; guide.style.transform = 'translateX(' + X(fr.cur.e) + 'px)'; } else guide.style.opacity = 0;
      vars.set({ 'open block': fr.cur ? iv(fr.cur) : 'none', 'closed blocks': fr.out.length ? fr.out.map(iv).join(' ') : 'none' });
    }
    var field = k.input({ label: 'intervals as start-end (1 to 8, times 0 to 20)', name: 'Intervals', value: fmtSet(set), width: 250,
      help: 'Your own ranges, in any order. They are sorted by start first, so a nested range such as 2-3 inside 1-9 is simply absorbed: the block\'s end stays at 9.', on: function (v) {
      var a = parseIv(v, 8, 20); field.bad(!a); if (a) { set = a; mk(); player.set(build()); }
    } });
    var seg = k.seg([[true, '[1,4] and [4,6] merge'], [false, 'they stay apart']], touch, function (v) { touch = v; player.set(build()); }, { name: 'Touching ends',
      help: 'Whether two ranges that only touch count as overlapping. The code changes only <code>≤</code> to <code>&lt;</code>. Type 1-4 4-6: one block [1,6] when they merge, two blocks when they stay apart. The default set has no touching ends, so it gives the same answer both ways.' });
    body.appendChild(k.tools(field, seg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'interval being read'], ['active', 'open block, may still grow'], ['done', 'closed block, final'], ['dim', 'already absorbed']]));
    mk();
    var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* ---------- 4. Meeting rooms: sweep line + room lanes + in-use chart + min-heap of end times ---------- */
  DSA.viz('p21-rooms', function (body, k) {
    var set = parseIv('0-6 1-4 3-8 4-7 6-10 8-12 9-11', 8, 20), share = true;
    var svg = k.s('svg', { viewBox: '0 0 440 220', role: 'img', 'aria-label': 'meetings placed into rooms as a line sweeps across time' });
    var heapTape = k.tape({ n: 6, index: false, ptrs: false, name: 'min-heap of end times, smallest first (one entry per room opened)' });
    var vars = k.vars(), bars = {}, X, sweep, area, stepLine, peakLine, peakTxt, geo = {}, plan = null;

    function simulate() {
      var sorted = set.slice().sort(function (a, b) { return a.s - b.s || a.e - b.e; });
      var heap = [], rooms = 0, room = {}, f = [], placed = [];
      function top() { heap.sort(function (a, b) { return a.e - b.e || a.room - b.room; }); return heap[0]; }
      function snap(o) { top(); o.heap = k.clone(heap); o.placed = placed.slice(); o.rooms = rooms; f.push(o); }
      snap({ note: 'Take the meetings in order of start time. The heap will hold one end time for each room opened so far, with the earliest on top. It is empty now.' });
      sorted.forEach(function (m) {
        var t = top();
        if (t) snap({ now: m.s, cur: m.id, look: true, note: '<b>' + m.id + '</b> ' + iv(m) + ' starts at ' + m.s + '. Only one question matters: is the room that frees up first free yet? The top of the heap says it frees at <b>' + t.e + '</b> (room ' + (t.room + 1) + ').' });
        if (t && (share ? t.e <= m.s : t.e < m.s)) {
          heap.shift(); room[m.id] = t.room; heap.push({ e: m.e, room: t.room, id: m.id }); placed.push(m.id);
          snap({ now: m.s, cur: m.id, note: t.e + (share ? ' ≤ ' : ' &lt; ') + m.s + ', so room ' + (t.room + 1) + ' is free. Remove ' + t.e + ' from the heap, put <b>' + m.id + '</b> in room ' + (t.room + 1) + ' and add its end time ' + m.e + '. No new room.' });
        } else {
          room[m.id] = rooms; heap.push({ e: m.e, room: rooms, id: m.id }); rooms++; placed.push(m.id);
          snap({ now: m.s, cur: m.id, note: (t ? t.e + (share ? ' &gt; ' : ' ≥ ') + m.s + ': even the first room to free up is still busy, so all ' + (rooms - 1) + ' are busy. ' : '<b>' + m.id + '</b> ' + iv(m) + ' starts at ' + m.s + ' and no room exists yet. ') +
            'Open <b>room ' + rooms + '</b> for ' + m.id + ' and add its end time ' + m.e + ' to the heap.' });
        }
      });
      snap({ fin: true, note: 'All meetings are placed. Heap size: <b>' + rooms + '</b>, one entry per room opened, so the answer is ' + rooms + '. The chart agrees: its peak is ' + rooms + ', the number of meetings in progress at the busiest moment. No plan can use fewer rooms than that.' });
      return { frames: f, room: room, rooms: rooms };
    }
    function inUse(t) { return set.filter(function (m) { return m.s <= t && t < m.e; }).length; }
    /* with closed ends, a meeting that ends at t still holds its room at the instant t */
    function atInstant(t) { return set.filter(function (m) { return m.s <= t && (share ? t < m.e : t <= m.e); }).length; }
    function mk() {
      plan = simulate();
      var T = spanOf(set), R = plan.rooms, top = 4, rowH = 24;
      X = scaleOf(T, 34);
      svg.textContent = ''; bars = {};
      var axY = top + R * rowH + 4, chH = Math.max(30, R * 12), chTop = axY + 46, chBase = chTop + chH;
      geo = { T: T, axY: axY, chBase: chBase, unit: chH / Math.max(1, R), top: top };
      svg.setAttribute('viewBox', '0 0 440 ' + (chBase + 8));
      for (var r = 0; r < R; r++) svg.appendChild(k.s('text', { class: 'p21-ax', x: 16, y: top + r * rowH + 13, text: 'R' + (r + 1) }));
      axis(k, svg, T, axY, X);
      svg.appendChild(k.s('line', { class: 'p21-line', x1: X(0), x2: X(T), y1: chBase, y2: chBase }));
      area = k.s('path', { class: 'p21-area' }); stepLine = k.s('path', { class: 'p21-step' });
      peakLine = k.s('line', { class: 'p21-peak', x1: X(0), x2: X(T) }); peakTxt = k.s('text', { class: 'p21-ax', x: 16 });
      svg.appendChild(area); svg.appendChild(stepLine); svg.appendChild(peakLine); svg.appendChild(peakTxt);
      set.forEach(function (m) {
        var b = bars[m.id] = makeBar(k, m.id);
        b.place(X(m.s), X(m.e), top + plan.room[m.id] * rowH);
        svg.appendChild(b.g);
      });
      sweep = k.s('line', { class: 'p21-sweep', x1: 0, x2: 0, y1: 0, y2: chBase });
      svg.appendChild(sweep);
      svg.appendChild(k.s('text', { class: 'p21-cap', x: 34, y: chTop - 8, text: 'rooms in use at each moment' }));
    }
    function draw(fr) {
      var now = fr.fin ? geo.T : fr.now;
      set.forEach(function (m) {
        var on = fr.placed.indexOf(m.id) >= 0;
        if (fr.cur === m.id) bars[m.id].state(fr.look ? 'compare' : 'active', on ? '' : 'p21-wait');
        else if (!on) bars[m.id].state(null, 'p21-wait');
        else bars[m.id].state((share ? m.e <= now : m.e < now) || fr.fin ? 'done' : 'frontier');
      });
      if (now == null) { sweep.style.opacity = 0; } else { sweep.style.opacity = fr.fin ? 0 : 1; sweep.style.transform = 'translateX(' + X(now) + 'px)'; }
      var d = '', peak = 0, upTo = now == null ? 0 : Math.min(geo.T, now + (fr.look || fr.fin ? 0 : 1));
      if (upTo > 0) {
        d = 'M' + X(0) + ',' + geo.chBase;
        for (var t = 0; t < upTo; t++) {
          var c = inUse(t), ci = atInstant(t); peak = Math.max(peak, ci);
          var y = geo.chBase - c * geo.unit;
          if (ci > c) d += ' L' + X(t) + ',' + (geo.chBase - ci * geo.unit);
          d += ' L' + X(t) + ',' + y + ' L' + X(t + 1) + ',' + y;
        }
        d += ' L' + X(upTo) + ',' + geo.chBase;
      }
      area.setAttribute('d', d ? d + ' Z' : ''); stepLine.setAttribute('d', d);
      var show = peak > 0;
      peakLine.style.opacity = peakTxt.style.opacity = show ? 1 : 0;
      if (show) { var py = geo.chBase - peak * geo.unit; peakLine.setAttribute('y1', py); peakLine.setAttribute('y2', py); peakTxt.setAttribute('y', py + 4); peakTxt.textContent = peak; }
      var items = fr.heap.slice(0, 6).map(function (hp) { return { id: hp.id, label: hp.e + '·R' + (hp.room + 1) }; });
      heapTape.set({ items: items, cls: items.map(function (_, i) { return i === 0 ? (fr.look ? 'compare' : 'frontier') : null; }) });
      vars.set({ time: now == null ? 'start' : fr.fin ? 'end' : now, 'rooms opened (heap size)': fr.rooms, 'peak in use so far': peak });
    }
    function reload() { mk(); player.set(plan.frames); }
    var field = k.input({ label: 'meetings as start-end (1 to 8, times 0 to 20)', name: 'Meetings', value: fmtSet(set), width: 250,
      help: 'Your own meetings. The rooms needed always equal the peak of the chart under the axis, the most meetings in progress at one moment. Make all meetings overlap and you need one room each.', on: function (v) {
      var a = parseIv(v, 8, 20); field.bad(!a); if (a) { set = a; reload(); }
    } });
    var seg = k.seg([[true, 'end 4 and start 4 can share'], [false, 'they need two rooms']], share, function (v) { share = v; reload(); }, { name: 'Back-to-back meetings',
      help: 'Whether a meeting may take a room at the very moment another leaves it. When they can share, the room at the top of the heap is reused if its end time is ≤ the new start; when not, it must be strictly smaller. Here that changes the answer from 3 rooms to 4.' });
    body.appendChild(k.tools(field, seg));
    body.appendChild(k.stage(svg));
    body.appendChild(heapTape.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'being checked'], ['active', 'just placed'], ['frontier', 'meeting in progress'], ['done', 'meeting over']]));
    mk();
    var player = k.player({ frames: plan.frames, draw: draw, interval: 1700 });
  });

  /* ---------- 5. Jump game: the farthest index you can reach ---------- */
  DSA.viz('p21-jump', function (body, k) {
    var nums = [2, 3, 1, 1, 2, 0, 1, 4], mode = 'reach';
    var CODE = {
      reach: ['int far = 0;', 'for (int i = 0; i < n; i++) {', '  if (i > far) return false;', '  far = Math.max(far, i + nums[i]);', '  if (far >= n - 1) return true;', '}'],
      jumps: ['int jumps = 0, right = 0, far = 0;', 'for (int i = 0; i < n - 1; i++) {', '  far = Math.max(far, i + nums[i]);', '  if (i == right) {  // layer used up', '    jumps++;', '    right = far;', '  }', '}', 'return jumps;']
    };
    var svg = k.s('svg', { viewBox: '0 0 440 158', role: 'img', 'aria-label': 'array cells with the farthest reachable index' });
    var vars = k.vars(), codeHolder = k.h('div'), code;

    function buildReach() {
      var n = nums.length, far = 0, f = [];
      function snap(o) { o.far = far; f.push(o); }
      snap({ i: -1, line: 1, note: 'You stand on index 0. Each cell says how far you may jump from it, at most. Keep one number, <b>far</b>: the farthest index you can reach using the cells seen so far. It starts at 0.' });
      for (var i = 0; i < n; i++) {
        if (i > far) { snap({ i: i, stuck: true, line: 3, note: 'Index ' + i + ' lies beyond far = ' + far + '. No cell from 0 to ' + far + ' can jump past ' + far + ', so nothing reaches index ' + i + ' or anything after it. Answer: <b>false</b>.' }); return f; }
        var old = far, to = i + nums[i]; far = Math.max(far, to);
        snap({ i: i, arc: to, line: 4, note: 'Index ' + i + ' is reachable (' + i + ' ≤ ' + old + '). From here a jump covers up to ' + i + ' + ' + nums[i] + ' = ' + to + '. ' + (far > old ? 'That beats ' + old + ', so far becomes <b>' + far + '</b>.' : 'That does not beat ' + old + ', so far stays ' + far + '.') });
        if (far >= n - 1) { snap({ i: i, win: true, line: 5, note: 'far = ' + far + ' covers the last index, ' + (n - 1) + '. Answer: <b>true</b>. The loop never needed to know which jumps were taken, only how far they could get.' }); return f; }
      }
      return f;
    }
    function buildJumps() {
      var n = nums.length, far = 0, right = 0, jumps = 0, need = [0], f = [];
      function snap(o) { o.far = far; o.right = right; o.jumps = jumps; o.need = need.slice(); f.push(o); }
      snap({ i: -1, line: 1, note: 'Now count the fewest jumps. Index 0 costs 0 jumps. <b>right</b> marks the last index you can reach with the jumps counted so far. <b>far</b> is the farthest index one more jump could reach.' });
      for (var i = 0; i < n - 1; i++) {
        var old = far, to = i + nums[i]; far = Math.max(far, to);
        snap({ i: i, arc: to, line: 3, note: 'Index ' + i + ' can jump as far as ' + to + '. ' + (far > old ? 'far grows to <b>' + far + '</b>.' : 'far stays ' + far + '.') });
        if (i === right) {
          if (far <= i) { snap({ i: i, stuck: true, line: 4, note: 'Index ' + i + ' is the last one reachable, and no cell so far jumps past it. The end cannot be reached. LeetCode 45 promises this never happens, so the real code skips this check.' }); return f; }
          jumps++;
          for (var j = right + 1; j <= Math.min(far, n - 1); j++) need[j] = jumps;
          right = far;
          snap({ i: i, line: [5, 6], note: 'Index ' + i + ' is the last cell reachable with ' + (jumps - 1) + (jumps - 1 === 1 ? ' jump' : ' jumps') + '. To go on you must jump once more. Jump number <b>' + jumps + '</b> covers every index up to ' + Math.min(far, n - 1) + ', so right moves there.' });
        }
      }
      snap({ i: -1, win: true, line: 9, note: 'The last index needs <b>' + jumps + '</b> ' + (jumps === 1 ? 'jump' : 'jumps') + '. The numbers under the cells are the fewest jumps to each index. They form blocks, which is why two integers are enough.' });
      return f;
    }
    function draw(fr) {
      var n = nums.length, cw = Math.min(46, 408 / n), x0 = (W - cw * n) / 2, top = 56;
      var base = mode === 'jumps' ? 152 : 134;
      svg.textContent = ''; svg.setAttribute('viewBox', '0 0 440 ' + (base + 20));
      function cx(i) { return x0 + i * cw + cw / 2; }
      var farC = Math.min(fr.far, n - 1);
      svg.appendChild(k.s('text', { class: 'p21-cap', x: x0, y: base, text: 'far = ' + fr.far }));
      svg.appendChild(k.s('rect', { class: 'p21-reach', x: x0 + 2, y: base + 6, height: 8, rx: 4, width: Math.max(6, (farC + 1) * cw - 4) }));
      for (var i = 0; i < n; i++) {
        var stt = fr.stuck && i === fr.i ? 'bad' : i === fr.i ? 'active' : fr.win && i === n - 1 ? 'done' : i <= farC ? 'frontier' : null;
        svg.appendChild(k.s('g', { class: 'g-node' + (stt ? ' s-' + stt : '') },
          k.s('rect', { x: x0 + i * cw + 2, y: top, width: cw - 4, height: 36, rx: 8 }),
          k.s('text', { x: cx(i), y: top + 18, text: nums[i] })));
        svg.appendChild(k.s('text', { class: 'p21-ax', x: cx(i), y: top + 51, text: i }));
        if (fr.need && fr.need[i] != null) svg.appendChild(k.s('g', { class: 'g-badge', transform: 'translate(' + cx(i) + ',' + (top + 70) + ')' },
          k.s('rect', { x: -11, y: -9, width: 22, height: 18, rx: 9 }), k.s('text', { text: fr.need[i], style: { fontSize: '12px' } })));
      }
      svg.appendChild(k.s('text', { class: 'p21-ax', x: cx(n - 1), y: base, text: 'goal' }));
      if (fr.arc != null && fr.arc > fr.i) {
        var a = cx(fr.i), b = cx(Math.min(fr.arc, n - 1)), hgt = Math.min(44, 14 + (b - a) * 0.22);
        svg.appendChild(k.s('path', { class: 'p21-arc', d: 'M' + a + ',' + (top - 3) + ' Q' + (a + b) / 2 + ',' + (top - 3 - hgt * 2) + ' ' + b + ',' + (top - 3) }));
        svg.appendChild(k.s('text', { class: 'p21-ax', x: (a + b) / 2, y: top - 8 - hgt, text: 'up to ' + nums[fr.i] }));
      }
      var v = { i: fr.i < 0 ? '–' : fr.i, far: fr.far };
      if (mode === 'jumps') { v.right = fr.right; v.jumps = fr.jumps; }
      vars.set(v);
      code.line(fr.line);
    }
    function mkCode() { code = k.code(CODE[mode].join('\n')); codeHolder.textContent = ''; codeHolder.appendChild(code.el); }
    function reload() { mkCode(); player.set(mode === 'reach' ? buildReach() : buildJumps()); }
    var field = k.input({ label: 'nums (2 to 10 numbers, each 0 to 9)', name: 'Nums', value: nums.join(' '), width: 220,
      help: 'Your own array: each number is the longest jump allowed from that cell. A 0 is only a trap if no earlier cell can jump past it.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 9, minLen: 2, maxLen: 10 }); field.bad(!a); if (a) { nums = a; reload(); }
    } });
    function preset(label, list) { return k.button(label, function () { nums = list.slice(); field.input.value = list.join(' '); field.bad(false); reload(); }, null,
      'Loads 3 2 1 0 4. Every cell before index 3 can reach index 3 at most, and index 3 holds 0, so far stops at 3 and index 4 is never reached.'); }
    var seg = k.seg([['reach', 'Can I reach the end?'], ['jumps', 'Fewest jumps']], mode, function (v) { mode = v; reload(); }, { name: 'Question',
      help: '<b>Can I reach the end?</b> keeps one number, far, and stops as soon as far covers the last index. <b>Fewest jumps</b> runs the same scan with a second marker, right: each time i reaches right, one more jump is counted and right moves to far.' });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(field, preset('A trap at index 3', [3, 2, 1, 0, 4])));
    mkCode();
    body.appendChild(k.split(k.h('div', k.stage(svg), vars.el), codeHolder));
    body.appendChild(k.legend([['active', 'cell being read'], ['frontier', 'reachable so far'], ['', 'not reachable yet'], ['bad', 'cannot be reached'], ['done', 'goal reached']]));
    var player = k.player({ frames: buildReach(), draw: draw, interval: 1500 });
  });
})();
