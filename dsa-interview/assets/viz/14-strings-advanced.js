/* Widgets for pages/14-strings-advanced.html
   p14-race   naive search and KMP side by side: the pattern slides under the text, comparisons are counted
   p14-lps    building the failure table, with the matching prefix and suffix bracketed
   p14-roll   Rabin-Karp: a window of digits, the rolling arithmetic in real numbers, false matches
   p14-pal    expand around every centre (letters and gaps), with a skyline of what each centre found
   p14-z      the Z-array: click a position to see the stretch that copies the start of the string
   p14-sa     a suffix array as a sorted list, with a binary search for a pattern                    */

(function () {
  if (document.getElementById('p14-style')) return;
  var st = document.createElement('style');
  st.id = 'p14-style';
  st.textContent =
    '.p14-meter{margin:10px 0 0}' +
    '.p14-meter .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
    '.p14-meter .row b{color:var(--text)}' +
    '.p14-math{font:500 .84rem/1.75 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-top:10px;overflow-wrap:anywhere}' +
    '.p14-math div{min-height:1.75em}' +
    '.p14-math .k{color:var(--text-soft)}' +
    '.p14-math b.ok{color:var(--v-done)}.p14-math b.no{color:var(--v-bad)}' +
    '.p14-br{fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transition:opacity .25s}' +
    '.p14-cell{cursor:pointer}' +
    '.p14-bar{transition:height .3s,y .3s,fill .3s}' +
    '.p14-sawrap{overflow-x:auto}' +
    '.p14-sa{width:100%;border-collapse:separate;border-spacing:0 3px;font:500 .84rem var(--mono)}' +
    '.p14-sa th{font:650 .7rem var(--sans);color:var(--text-soft);text-align:left;padding:2px 6px;white-space:nowrap}' +
    '.p14-sa td{padding:5px 6px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border-top:1.5px solid var(--l,var(--v-idle-line));border-bottom:1.5px solid var(--l,var(--v-idle-line));transition:background .25s,opacity .25s;white-space:nowrap}' +
    '.p14-sa td:first-child{border-left:1.5px solid var(--l,var(--v-idle-line));border-radius:8px 0 0 8px}' +
    '.p14-sa td:last-child{border-right:1.5px solid var(--l,var(--v-idle-line));border-radius:0 8px 8px 0}' +
    '.p14-sa tr.s-dim td{opacity:.32}' +
    '.p14-sa u{text-decoration:none;font-weight:800;border-bottom:2px solid currentColor}' +
    '.p14-sa .pb{display:inline-block;margin-left:6px;min-width:18px;text-align:center;font:700 .72rem var(--sans);border-radius:99px;padding:1px 6px;background:var(--bg-card);color:var(--text);border:1px solid var(--border-strong)}' +
    '@media (prefers-reduced-motion: reduce){.p14-br,.p14-bar,.p14-sa td{transition:none}}';
  document.head.appendChild(st);
})();

(function () {
  /* shared: the failure table (longest proper prefix that is also a suffix) */
  function lpsOf(p) {
    var l = [0], len = 0;
    for (var i = 1; i < p.length; i++) {
      while (len > 0 && p[i] !== p[len]) len = l[len - 1];
      if (p[i] === p[len]) len++;
      l[i] = len;
    }
    return l;
  }
  function cell(k, x, y, w, h, txt, extra) {
    return k.s('g', { class: 'g-node' + (extra ? ' ' + extra : '') },
      k.s('rect', { x: x + 1.5, y: y, width: w - 3, height: h, rx: 6 }),
      k.s('text', { x: x + w / 2, y: y + h / 2, text: txt }));
  }
  function st(g, state, extra) { g.setAttribute('class', 'g-node' + (extra ? ' ' + extra : '') + (state ? ' s-' + state : '')); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : /ch$/.test(w) ? 'es' : 's'); }
  function fit(svg, W) { svg.style.maxWidth = Math.round(W * 1.45) + 'px'; return svg; }

  /* ---------- 1. Naive search and KMP, same text, same pattern ---------- */
  DSA.viz('p14-race', function (body, k) {
    var T = 'ABABABABCAB', P = 'ABABC', CW = 30, LH = 108;
    var holder = k.h('div'), vars = k.vars(), lanes = [], NE = [], KE = [];
    function meter(label, color) {
      var val = k.h('b'), m = k.h('div', { class: 'viz-meter', style: { '--mc': color } }, k.h('i'));
      return { el: k.h('div', { class: 'p14-meter' }, k.h('div', { class: 'row' }, k.h('span', { text: label }), val), m), m: m, val: val };
    }
    var mN = meter('naive search', 'var(--v-bad)'), mK = meter('KMP', 'var(--v-done)');

    function runNaive() {
      var n = T.length, m = P.length, ev = [], cmp = 0, reads = [], found = [], back = 0, prev = -1;
      for (var q = 0; q < n; q++) reads.push(0);
      for (var s = 0; s + m <= n; s++) {
        for (var j = 0; j < m; j++) {
          var i = s + j, eq = T[i] === P[j], full = eq && j === m - 1;
          cmp++; reads[i]++; if (i < prev) back++; prev = i;
          if (full) found.push(s);
          ev.push({ s: s, j: j, i: i, eq: eq, full: full, cmp: cmp, reads: reads.slice(), found: found.slice(), back: back, kept: 0 });
          if (!eq) break;
        }
      }
      return ev;
    }
    function runKmp() {
      var n = T.length, m = P.length, lps = lpsOf(P), ev = [], cmp = 0, reads = [], found = [], j = 0, kept = 0;
      for (var q = 0; q < n; q++) reads.push(0);
      for (var i = 0; i < n; i++) {
        for (;;) {
          var eq = T[i] === P[j];
          cmp++; reads[i]++;
          var e = { s: i - j, j: j, i: i, eq: eq, cmp: cmp, kept: kept, back: 0 };
          if (eq) {
            if (j === m - 1) { found.push(i - m + 1); e.full = true; e.after = lps[m - 1]; j = lps[m - 1]; kept = j; } else j++;
            e.reads = reads.slice(); e.found = found.slice(); ev.push(e);
            break;
          }
          e.reads = reads.slice(); e.found = found.slice();
          if (j === 0) { ev.push(e); kept = 0; break; }
          e.fall = { from: j, to: lps[j - 1] };
          ev.push(e); j = lps[j - 1]; kept = j;
        }
      }
      return ev;
    }

    function mk() {
      var n = T.length, m = P.length, W = Math.max(330, CW * n + 12), x0 = (W - CW * n) / 2;
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + (LH * 2 + 6), role: 'img', 'aria-label': 'the pattern sliding under the text, for naive search and for KMP' });
      lanes = ['Naive search', 'KMP'].map(function (name, li) {
        var y0 = li * (LH + 6), L = { txt: [], pat: [], reads: [] };
        svg.appendChild(k.s('text', { x: 4, y: y0 + 9, class: 'g-wt', style: { fontSize: '13px', textAnchor: 'start', fontWeight: 800 }, text: name }));
        L.info = k.s('text', { x: W - 4, y: y0 + 9, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'end' } });
        svg.appendChild(L.info);
        for (var i = 0; i < n; i++) {
          L.reads.push(k.s('text', { x: x0 + i * CW + CW / 2, y: y0 + 27, class: 'g-wt', style: { fontSize: '12px' } }));
          svg.appendChild(L.reads[i]);
          L.txt.push(cell(k, x0 + i * CW, y0 + 36, CW, 28, T[i])); svg.appendChild(L.txt[i]);
        }
        L.grp = k.s('g', { class: 'viz-glide' });
        for (var j = 0; j < m; j++) { L.pat.push(cell(k, x0 + j * CW, y0 + 70, CW, 28, P[j])); L.grp.appendChild(L.pat[j]); }
        svg.appendChild(L.grp);
        return L;
      });
      holder.textContent = ''; holder.appendChild(fit(svg, W));
    }

    function sayNaive(e) {
      var a = 'text[' + e.i + '] = ' + T[e.i], b = 'pattern[' + e.j + '] = ' + P[e.j];
      if (e.full) return a + ' equals ' + b + '. The whole pattern matches at index <b>' + e.s + '</b>. It slides one place and starts comparing again from pattern[0].';
      if (e.eq) return a + ' equals ' + b + '. ' + plural(e.j + 1, 'letter') + ' matched at this position.';
      if (e.j === 0) return a + ' differs from ' + b + '. Nothing matched, so it slides one place.';
      return a + ' differs from ' + b + ' after ' + plural(e.j, 'match') + '. It slides one place and <b>goes back to text[' + (e.s + 1) + ']</b>, forgetting what it read.';
    }
    function sayKmp(e) {
      var a = 'text[' + e.i + '] = ' + T[e.i], b = 'pattern[' + e.j + '] = ' + P[e.j];
      if (e.full) return a + ' equals ' + b + '. The whole pattern matches at index <b>' + e.s + '</b>. ' + (e.after ? 'The match ends with "' + P.slice(0, e.after) + '", which is also how the pattern starts, so those ' + plural(e.after, 'letter') + ' are kept.' : 'No ending of the match is also a start of the pattern, so it begins again from pattern[0].');
      if (e.eq) return a + ' equals ' + b + '. ' + plural(e.j + 1, 'letter') + ' matched at this position.';
      if (!e.fall) return a + ' differs from ' + b + '. Nothing matched, so it moves to the next text letter.';
      if (e.fall.to === 0) return a + ' differs from ' + b + '. No ending of "' + P.slice(0, e.j) + '" is also a start of the pattern (table value 0). The pattern jumps ' + plural(e.fall.from, 'place') + '. <b>i stays at ' + e.i + '.</b>';
      return a + ' differs from ' + b + '. The matched part "' + P.slice(0, e.j) + '" ends with "' + P.slice(0, e.fall.to) + '", which is also how the pattern starts (table value ' + e.fall.to + '). The pattern jumps ' + plural(e.fall.from - e.fall.to, 'place') + ' and keeps those ' + plural(e.fall.to, 'letter') + '. <b>i stays at ' + e.i + '.</b>';
    }

    function build() {
      NE = runNaive(); KE = runKmp();
      var f = [], n = T.length, max = Math.max(NE.length, KE.length);
      f.push({ t: 0, note: 'Both methods look for <b>' + P + '</b> inside <b>' + T + '</b>. Each step is one comparison of a text letter with a pattern letter. The small number above a text letter counts how often it has been compared.' });
      for (var t = 1; t <= max; t++) {
        var ne = NE[Math.min(t, NE.length) - 1], ke = KE[Math.min(t, KE.length) - 1];
        f.push({ t: t, note: '<b>Naive:</b> ' + (t > NE.length ? 'finished after ' + plural(NE.length, 'comparison') + '.' : sayNaive(ne)) +
          '<br><b>KMP:</b> ' + (t > KE.length ? 'finished after ' + plural(KE.length, 'comparison') + '.' : sayKmp(ke)) });
      }
      var nl = NE[NE.length - 1], found = nl.found.length ? 'The pattern occurs at index ' + nl.found.join(', ') + '.' : 'The pattern does not occur.';
      f.push({ t: max + 1, fin: true, note: found + ' Naive search used <b>' + NE.length + '</b> comparisons and moved back in the text ' + plural(nl.back, 'time') + '. KMP used <b>' + KE.length +
        '</b> and never moved back. KMP can never need more than 2 × ' + n + ' = ' + (2 * n) + ' comparisons.' + (NE.length <= KE.length * 1.25 ? ' On this input the two are close: naive search is only slow when the pattern almost matches in many places.' : '') });
      return f;
    }

    function drawLane(L, ev, t, fin) {
      var m = P.length, done = t > ev.length, e = t === 0 ? null : ev[Math.min(t, ev.length) - 1], inFound = {};
      if (e) e.found.forEach(function (s) { for (var q = 0; q < m; q++) inFound[s + q] = 1; });
      L.txt.forEach(function (g, i) {
        var state = null;
        if (inFound[i]) state = 'path';
        if (e && !done && i === e.i && !e.full) state = e.eq ? 'active' : 'bad';
        st(g, state);
        var r = e ? e.reads[i] : 0;
        L.reads[i].textContent = r ? r : '';
        L.reads[i].style.fill = r > 1 ? 'var(--v-bad)' : '';
        L.reads[i].style.fontWeight = r > 1 ? 800 : '';
      });
      L.grp.style.transform = 'translate(' + ((e ? e.s : 0) * CW) + 'px,0)';
      L.grp.style.opacity = done || fin ? 0.3 : 1;
      L.pat.forEach(function (g, j) {
        var state = null;
        if (e && !done) {
          if (e.full) state = 'path';
          else if (j < e.j) state = j < e.kept ? 'frontier' : 'done';
          else if (j === e.j) state = e.eq ? 'active' : 'bad';
        }
        st(g, state);
      });
      return e;
    }
    function draw(fr) {
      var ne = drawLane(lanes[0], NE, fr.t, fr.fin), ke = drawLane(lanes[1], KE, fr.t, fr.fin);
      var nc = ne ? ne.cmp : 0, kc = ke ? ke.cmp : 0, scale = 100 / Math.max(NE.length, KE.length, 1);
      lanes[0].info.textContent = nc + ' compared · went back ' + (ne ? ne.back : 0) + '×';
      lanes[1].info.textContent = kc + ' compared · went back 0×';
      mN.m.style.setProperty('--pct', (nc * scale) + '%'); mN.val.textContent = plural(nc, 'comparison');
      mK.m.style.setProperty('--pct', (kc * scale) + '%'); mK.val.textContent = plural(kc, 'comparison');
      vars.set({ 'text length n': T.length, 'pattern length m': P.length, 'failure table': '[' + lpsOf(P).join(', ') + ']', 'KMP limit (2n)': 2 * T.length });
    }

    function apply(t, p) {
      t = t.toUpperCase().replace(/[^A-Z]/g, ''); p = p.toUpperCase().replace(/[^A-Z]/g, '');
      var okT = t.length >= 4 && t.length <= 14, okP = p.length >= 1 && p.length <= 6 && p.length <= t.length;
      inT.bad(!okT); inP.bad(!okP);
      if (!okT || !okP) return;
      T = t; P = p; inT.input.value = t; inP.input.value = p;
      mk(); player.set(build());
    }
    var inT = k.input({ label: 'text (4 to 14 letters)', name: 'Text', value: T, width: 190,
      help: 'The text both methods search. KMP never moves backwards in it, so its comparisons stay under 2 × the text length whatever you type.', on: function (v) { apply(v, inP.input.value); } });
    var inP = k.input({ label: 'pattern (1 to 6 letters)', name: 'Pattern', value: P, width: 140,
      help: 'What to find. A pattern that repeats itself, like <code>AAAB</code> or <code>ABAB</code>, makes the naive method re-read the most, because each failed try started on letters that a later try reads again.', on: function (v) { apply(inT.input.value, v); } });
    var exRow = k.tools(
      k.button('Worst case for naive', function () { apply('AAAAAAAAAAAB', 'AAAB'); }),
      k.button('Ordinary words', function () { apply('THECATSATONMAT', 'SAT'); }));
    k.explain('Example inputs', '<b>Worst case for naive</b>: every try matches AAA and fails on the B, so the naive counter climbs to about 4 comparisons per position while KMP keeps the AAA it already read. <b>Ordinary words</b>: most tries fail on the first letter, so the two counters end up equal.', exRow);
    body.appendChild(k.tools(inT, inP));
    body.appendChild(exRow);
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(mN.el); body.appendChild(mK.el);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'compared now: equal'], ['bad', 'compared now: different'], ['done', 'matched at this position'], ['frontier', 'kept by KMP, not compared again'], ['path', 'a full match']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 2. Building the failure table ---------- */
  DSA.viz('p14-lps', function (body, k) {
    var P = 'AABAAAB', CW = 40;
    var holder = k.h('div'), vars = k.vars(), cells = [], tbl = [], brP, brS, lbP, lbS, x0 = 0, W = 440;
    var code = k.code([
      'int[] lps = new int[m];',
      'for (int i = 1, len = 0; i < m; i++) {',
      '  while (len > 0 && p[i] != p[len])',
      '    len = lps[len - 1];   // fall back',
      '  if (p[i] == p[len]) len++;',
      '  lps[i] = len;',
      '}'
    ].join('\n'));

    function mk() {
      var n = P.length; W = Math.max(320, CW * n + 44); x0 = 32 + (W - 40 - CW * n) / 2; cells = []; tbl = [];
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 150', role: 'img', 'aria-label': 'the pattern with its matching prefix and suffix bracketed, and the table below' });
      brP = k.s('path', { class: 'p14-br', stroke: 'var(--v-done)' }); brS = k.s('path', { class: 'p14-br', stroke: 'var(--v-path)' });
      lbP = k.s('text', { y: 8, class: 'g-wt', style: { fontSize: '12px' } }); lbS = k.s('text', { y: 84, class: 'g-wt', style: { fontSize: '12px' } });
      svg.appendChild(brP); svg.appendChild(brS); svg.appendChild(lbP); svg.appendChild(lbS);
      svg.appendChild(k.s('text', { x: 14, y: 43, class: 'g-wt', style: { fontSize: '12.5px' }, text: 'p' }));
      svg.appendChild(k.s('text', { x: 14, y: 113, class: 'g-wt', style: { fontSize: '12.5px' }, text: 'lps' }));
      for (var i = 0; i < n; i++) {
        cells.push(cell(k, x0 + i * CW, 28, CW, 30, P[i])); svg.appendChild(cells[i]);
        tbl.push(cell(k, x0 + i * CW, 98, CW, 30, '')); svg.appendChild(tbl[i]);
        svg.appendChild(k.s('text', { x: x0 + i * CW + CW / 2, y: 140, class: 'g-wt', style: { fontSize: '12px' }, text: i }));
      }
      holder.textContent = ''; holder.appendChild(fit(svg, W));
    }

    function build() {
      var m = P.length, lps = [], f = [], len = 0, i;
      for (i = 0; i < m; i++) lps.push(null);
      function snap(o) { o.lps = lps.slice(); f.push(o); }
      snap({ i: -1, line: 1, note: 'For every start of the pattern (its first letter, its first 2 letters, and so on) the table stores one number: the length of the longest piece that is both the beginning and the end of that start, without being all of it.' });
      lps[0] = 0;
      snap({ i: 0, len: 0, phase: 'set', line: 1, note: '"' + P[0] + '" is one letter. A piece shorter than one letter is empty, so <b>lps[0] = 0</b> always.' });
      for (i = 1; i < m; i++) {
        while (len > 0 && P[i] !== P[len]) {
          var to = lps[len - 1];
          snap({ i: i, len: len, phase: 'fall', line: [3, 4], note: '"' + P.slice(0, i) + '" starts and ends with "' + P.slice(0, len) + '". Can that grow by one? p[' + len + '] = ' + P[len] + ' differs from p[' + i + '] = ' + P[i] + ', so no. Try the next shorter piece: lps[' + (len - 1) + '] = <b>' + to + '</b>.' });
          len = to;
        }
        if (P[i] === P[len]) {
          snap({ i: i, len: len, phase: 'cmp', eq: true, line: 5, note: (len ? '"' + P.slice(0, i) + '" starts and ends with "' + P.slice(0, len) + '". ' : '') + 'p[' + len + '] = ' + P[len] + ' equals p[' + i + '] = ' + P[i] + ', so the matching piece grows to ' + (len + 1) + '.' });
          len++;
        } else snap({ i: i, len: 0, phase: 'cmp', eq: false, line: 5, note: 'p[0] = ' + P[0] + ' differs from p[' + i + '] = ' + P[i] + '. No start of the pattern ends here.' });
        lps[i] = len;
        snap({ i: i, len: len, phase: 'set', line: 6, note: len ? '"' + P.slice(0, i + 1) + '" starts with "' + P.slice(0, len) + '" and ends with "' + P.slice(i - len + 1, i + 1) + '". So <b>lps[' + i + '] = ' + len + '</b>.'
          : 'No beginning of "' + P.slice(0, i + 1) + '" is also its ending. So <b>lps[' + i + '] = 0</b>.' });
      }
      snap({ i: m, fin: true, line: 7, note: 'Table finished: [' + lps.join(', ') + ']. <b>i</b> only moved forward, and <b>len</b> can fall only as far as it rose, so the whole build costs about 2 × ' + m + ' steps.' });
      return f;
    }
    function bracket(path, label, a, b, y, up, name) {
      if (a > b) { path.style.opacity = 0; label.textContent = ''; return; }
      var x1 = x0 + a * CW + 4, x2 = x0 + (b + 1) * CW - 4, tip = up ? y + 6 : y - 6;
      path.setAttribute('d', 'M' + x1 + ',' + tip + ' V' + y + ' H' + x2 + ' V' + tip);
      path.style.opacity = 1;
      label.textContent = name;
      label.setAttribute('x', k.clamp((x1 + x2) / 2, 80, W - 70));
    }
    function draw(fr) {
      var m = P.length, a = -1, b = -1, c = -1, d = -1;
      if (fr.phase === 'set' && fr.len > 0) { a = 0; b = fr.len - 1; c = fr.i - fr.len + 1; d = fr.i; }
      else if ((fr.phase === 'cmp' || fr.phase === 'fall') && fr.len > 0) { a = 0; b = fr.len - 1; c = fr.i - fr.len; d = fr.i - 1; }
      bracket(brP, lbP, a, b, 18, true, 'beginning "' + P.slice(a, b + 1) + '"');
      bracket(brS, lbS, c, d, 70, false, 'ending "' + P.slice(c, d + 1) + '"');
      cells.forEach(function (g, i) {
        var s = null;
        if (fr.fin) s = null;
        else if (fr.i < 0) s = null;
        else if (i > fr.i) s = 'dim';
        else if (fr.phase === 'set') s = i >= c && i <= d && c >= 0 ? 'path' : (i <= b ? 'done' : null);
        else if (i === fr.i) s = fr.phase === 'fall' || fr.eq === false ? 'bad' : 'active';
        else if (i === fr.len) s = fr.phase === 'fall' || fr.eq === false ? 'bad' : 'compare';
        else if (i >= c && i <= d && c >= 0) s = 'path';
        else if (i <= b) s = 'done';
        st(g, s);
      });
      tbl.forEach(function (g, i) {
        g.lastChild.textContent = fr.lps[i] == null ? '' : fr.lps[i];
        st(g, fr.fin ? 'done' : fr.phase === 'set' && i === fr.i ? 'active' : fr.phase === 'fall' && i === fr.len - 1 ? 'compare' : null);
      });
      vars.set({ i: fr.i < 0 ? '–' : Math.min(fr.i, m - 1), len: fr.len == null ? '–' : fr.len, 'part read so far': fr.i < 0 ? '""' : '"' + P.slice(0, Math.min(fr.i + 1, m)) + '"' });
      code.line(fr.line);
    }
    var inP = k.input({ label: 'your pattern (2 to 10 letters)', name: 'Your pattern', value: P, width: 200,
      help: 'The pattern whose failure table is built. Each entry is the length of the longest beginning that is also an ending of the part read so far. Repeats in the pattern make the numbers climb; a letter that repeats nothing resets them to 0.', on: function (v) {
      v = v.toUpperCase().replace(/[^A-Z]/g, '');
      var ok = v.length >= 2 && v.length <= 10; inP.bad(!ok);
      if (ok) { P = v; inP.input.value = v; mk(); player.set(build()); }
    } });
    function preset(v) { return k.button(v, function () { P = v; inP.input.value = v; inP.bad(false); mk(); player.set(build()); }); }
    var exRow = k.tools(preset('ABABC'), preset('AAAA'), preset('ABCDE'));
    k.explain('Example patterns', '<b>ABABC</b> climbs 0, 0, 1, 2 then falls back to 0 at C. <b>AAAA</b> climbs by one at every letter, the largest a table can get. <b>ABCDE</b> has no repeats, so every entry is 0 and KMP gains nothing over the naive search.', exRow);
    body.appendChild(k.tools(inP));
    body.appendChild(exRow);
    mk();
    body.appendChild(k.split(k.stage(holder, vars.el), code.el));
    body.appendChild(k.legend([['active', 'new letter p[i]'], ['compare', 'letter it must equal, p[len]'], ['done', 'matching beginning'], ['path', 'matching ending'], ['bad', 'the two letters differ']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ---------- 3. Rolling hash over a window of digits ---------- */
  DSA.viz('p14-roll', function (body, k) {
    var T = '231415267399', P = '31415', M = 13;
    var tape = k.tape({ ptrRows: 1 });
    var hashes = k.tape({ ptrs: false, name: 'hash of the window that starts at each index' });
    var vars = k.vars();
    var math = k.h('div', { class: 'p14-math' }, k.h('div'), k.h('div'), k.h('div'), k.h('div'));

    function build() {
      var n = T.length, m = P.length, f = [], target = 0, h = 0, pow = 1, i, list = [], hits = 0, real = 0, fake = 0, checked = 0;
      for (i = 0; i < m - 1; i++) pow = pow * 10 % M;
      for (i = 0; i < m; i++) { target = (target * 10 + +P[i]) % M; h = (h * 10 + +T[i]) % M; }
      function snap(o) { o.list = list.slice(); o.hits = hits; o.real = real; o.fake = fake; o.checked = checked; o.target = target; f.push(o); }
      snap({ s: -1, lines: ['<span class="k">pattern as a number:</span> ' + (+P), '<span class="k">keep only the remainder:</span> ' + (+P) + ' mod ' + M + ' = <b>' + target + '</b>', '', ''],
        note: 'Read the pattern <b>' + P + '</b> as a number. Divide by ' + M + ' and keep only the remainder: <b>' + target + '</b>. That small number is the pattern\'s <b>hash</b>. Every window of ' + plural(m, 'digit') + ' in the text gets the same treatment.' });
      for (var s = 0; s + m <= n; s++) {
        var lines, why;
        if (s === 0) {
          lines = ['<span class="k">first window as a number:</span> ' + (+T.slice(0, m)), '<span class="k">remainder:</span> ' + (+T.slice(0, m)) + ' mod ' + M + ' = <b>' + h + '</b>', ''];
          why = 'The first window is built digit by digit, which costs ' + plural(m, 'step') + '. Its hash is <b>' + h + '</b>. ';
        } else {
          var out = +T[s - 1], inn = +T[s + m - 1], raw = h - out * pow, x = ((raw % M) + M) % M, h2 = (x * 10 + inn) % M;
          lines = ['<span class="k">drop the ' + out + ':</span> (' + h + ' − ' + out + ' × ' + pow + ') mod ' + M + ' = <b>' + x + '</b>' + (raw < 0 ? ' <span class="k">(negative, so add ' + M + ' until it is not)</span>' : ''),
            '<span class="k">shift left, add the ' + inn + ':</span> (' + x + ' × 10 + ' + inn + ') mod ' + M + ' = <b>' + h2 + '</b>',
            '<span class="k">check:</span> ' + (+T.slice(s, s + m)) + ' mod ' + M + ' = ' + h2];
          why = 'Slide one place. The <b>' + out + '</b> leaves and the <b>' + inn + '</b> enters. Three small operations turn the old hash ' + h + ' into <b>' + h2 + '</b>, whatever the window size. ';
          h = h2;
        }
        list.push(h);
        var hit = h === target, same = hit && T.slice(s, s + m) === P;
        if (hit) { hits++; checked += m; if (same) real++; else fake++; }
        lines.push(hit ? (same ? '<span class="k">hash ' + h + ' = pattern hash ' + target + ':</span> <b class="ok">digits checked, real match</b>' : '<span class="k">hash ' + h + ' = pattern hash ' + target + ':</span> <b class="no">digits differ, false match</b>')
          : '<span class="k">hash ' + h + ' ≠ pattern hash ' + target + ':</span> skip, no digits compared');
        snap({ s: s, hit: hit, same: same, lines: lines,
          note: why + (hit ? (same ? 'It equals the pattern\'s hash, so compare the digits one by one. They are the same: <b>a real match at index ' + s + '</b>.'
              : 'It equals the pattern\'s hash, so compare the digits. ' + T.slice(s, s + m) + ' is not ' + P + '. Two different numbers left the same remainder: <b>a false match</b> (a collision). The check costs ' + plural(m, 'comparison') + ' and rejects it.')
            : 'It differs from ' + target + ', so this window cannot be the pattern. No digits are compared.') });
      }
      var w = n - m + 1;
      snap({ s: n, fin: true, lines: ['<span class="k">windows hashed:</span> ' + w, '<span class="k">hash hits:</span> ' + hits + ' (' + real + ' real, ' + fake + ' false)', '<span class="k">digits compared to confirm hits:</span> ' + checked, '<span class="k">naive worst case:</span> ' + w + ' × ' + m + ' = ' + (w * m)],
        note: 'Done. ' + plural(w, 'window') + ', ' + plural(hits, 'hash hit') + ': <b>' + real + ' real</b> and <b>' + fake + ' false</b>. ' + (M < 100 ? 'With only ' + M + ' possible remainders, false matches are common. Switch the modulus to 997 and run again.' : 'With ' + M + ' possible remainders, a false match is rare. Real code uses a prime near one billion.') });
      return f;
    }
    function draw(fr) {
      var n = T.length, m = P.length, s = fr.s, live = s >= 0 && s < n;
      tape.set({ items: T.split(''), cls: T.split('').map(function (_, i) {
          if (!live) return null;
          if (i === s - 1) return 'compare';
          if (i < s || i >= s + m) return i < s ? 'dim' : null;
          if (fr.hit) return fr.same ? 'done' : 'bad';
          return i === s + m - 1 && s > 0 ? 'active' : 'frontier';
        }),
        win: live ? [s, s + m - 1] : null,
        ptrs: live && s > 0 ? { out: { at: s - 1, color: 'var(--v-compare)' }, 'in': s + m - 1 } : {} });
      var items = [];
      for (var j = 0; j + m <= n; j++) items.push({ id: 'h' + j, label: j < fr.list.length ? fr.list[j] : '' });
      hashes.set({ items: items, cls: items.map(function (_, j) {
        if (j >= fr.list.length) return 'dim';
        if (fr.list[j] === fr.target) return T.slice(j, j + m) === P ? 'done' : 'bad';
        return j === s ? 'active' : null;
      }) });
      [].forEach.call(math.children, function (d, i) { d.innerHTML = fr.lines[i] || ''; });
      vars.set({ 'pattern hash': fr.target, 'modulus M': M, 'real matches': fr.real, 'false matches': fr.fake, 'digits compared': fr.checked });
    }
    function apply(t) {
      t = t.replace(/\D/g, '');
      var okT = t.length >= P.length && t.length <= 12;
      inT.bad(!okT);
      if (!okT) return;
      T = t; inT.input.value = t;
      tape.set({ items: t.split(""), ptrs: { out: 0, "in": 0 } });   /* park hidden pointers inside the shorter tape */
      player.set(build());
    }
    var inT = k.input({ label: 'text (5 to 12 digits)', name: 'Text', value: T, width: 170,
      help: 'The digits searched for the pattern 31415. Put 31415 in a second place and you get a second real match; any other window with the same remainder is a false match.', on: function (v) { apply(v); } });
    var seg = k.seg([[7, 'M = 7'], [13, 'M = 13'], [101, 'M = 101'], [997, 'M = 997']], M, function (v) { M = v; player.set(build()); }, { name: 'Modulus M',
      help: 'The number each window is divided by; the hash is the remainder. A small M leaves only M possible remainders, so different windows collide more often: M = 7 gives 2 false matches here, M = 13 one, M = 101 none. Every false match costs a digit-by-digit check.' });
    body.appendChild(k.tools(inT, seg));
    body.appendChild(k.stage(tape.el, hashes.el));
    body.appendChild(math);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'digit that leaves'], ['active', 'digit that enters'], ['frontier', 'shared with the last window'], ['done', 'real match'], ['bad', 'false match (collision)']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* ---------- 4. Palindromes: expand around every centre ---------- */
  DSA.viz('p14-pal', function (body, k) {
    var S = 'abacabb', CW = 40, BASE = 150;
    var holder = k.h('div'), vars = k.vars(), cells = [], bars = [], nums = [], pL, pR, mark, x0 = 0, unit = 6;
    function cx(c) { return x0 + (c / 2) * CW + CW / 2; }

    function mk() {
      var n = S.length, W = Math.max(300, CW * n + 30); x0 = (W - CW * n) / 2; unit = Math.min(9, 60 / n); cells = []; bars = []; nums = [];
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 172', role: 'img', 'aria-label': 'two pointers moving outward from a centre, and the palindrome length found at each centre' });
      function ptr(name) {
        return k.s('g', { class: 'viz-glide' }, k.s('text', { y: 7, class: 'g-wt', style: { fontSize: '13px', fill: 'var(--v-active)', fontWeight: 800 }, text: name }),
          k.s('path', { d: 'M-5,15 L5,15 L0,22 z', fill: 'var(--v-active)' }));
      }
      pL = ptr('l'); pR = ptr('r');
      mark = k.s('path', { class: 'viz-glide', d: 'M-6,70 L6,70 L0,61 z', fill: 'var(--v-compare)' });
      for (var i = 0; i < n; i++) { cells.push(cell(k, x0 + i * CW, 26, CW, 30, S[i])); svg.appendChild(cells[i]); }
      svg.appendChild(k.s('line', { x1: x0 - 4, x2: x0 + n * CW + 4, y1: BASE + 0.5, y2: BASE + 0.5, class: 'g-edge' }));
      for (var c = 0; c < 2 * n - 1; c++) {
        var g = k.s('g', { class: 'g-node p14-cell' }, k.s('rect', { class: 'p14-bar', x: cx(c) - 6, y: BASE - 2, width: 12, height: 2, rx: 3 }));
        nums.push(k.s('text', { x: cx(c), class: 'g-wt', style: { fontSize: '12px' } }));
        bars.push(g); svg.appendChild(g); svg.appendChild(nums[c]);
      }
      svg.appendChild(k.s('text', { x: W / 2, y: 164, class: 'g-wt', style: { fontSize: '12px' }, text: 'longest palindrome at each centre' }));
      svg.appendChild(mark); svg.appendChild(pL); svg.appendChild(pR);
      holder.textContent = ''; holder.appendChild(fit(svg, W));
    }

    function build() {
      var n = S.length, f = [], lens = [], count = 0, cmp = 0, best = [0, 0], c;
      for (c = 0; c < 2 * n - 1; c++) lens.push(null);
      function snap(o) { o.lens = lens.slice(); o.count = count; o.cmp = cmp; o.best = best.slice(); f.push(o); }
      snap({ c: -1, note: 'A palindrome reads the same in both directions, so it is a mirror image around its middle. The middle is either a <b>letter</b> (odd length, like aba) or a <b>gap</b> between two letters (even length, like abba). "' + S + '" has ' + n + ' letters and ' + (n - 1) + ' gaps: ' + (2 * n - 1) + ' centres to try.' });
      for (c = 0; c < 2 * n - 1; c++) {
        var l = c >> 1, r = l + (c & 1), even = c & 1, where = even ? 'the gap between index ' + l + ' and ' + r : 'the letter ' + S[l] + ' at index ' + l, first = true;
        lens[c] = 0;
        while (l >= 0 && r < n) {
          if (l !== r) cmp++;
          if (S[l] !== S[r]) break;
          lens[c] = r - l + 1; count++;
          if (r - l + 1 > best[1] - best[0] + 1) best = [l, r];
          snap({ c: c, l: l, r: r, ok: true, pal: [l, r], note: (first ? 'Centre on ' + where + '. ' : '') + (l === r ? 'One letter alone is always a palindrome.' : 's[' + l + '] = ' + S[l] + ' equals s[' + r + '] = ' + S[r] + ', so "<b>' + S.slice(l, r + 1) + '</b>" is a palindrome.') + ' Count it, then move both pointers one step outward.' });
          first = false; l--; r++;
        }
        var pal = lens[c] ? [l + 1, r - 1] : null;
        snap({ c: c, l: l, r: r, ok: false, pal: pal, end: true, note: (first ? 'Centre on ' + where + '. ' : '') + (l < 0 || r >= n ? 'A pointer has left the string, so stop.' : 's[' + l + '] = ' + S[l] + ' differs from s[' + r + '] = ' + S[r] + ', so stop. A wider stretch around this centre cannot be a palindrome either.') + (lens[c] ? ' Longest here: ' + lens[c] + '.' : ' No palindrome has this centre.') });
      }
      snap({ c: -1, fin: true, note: 'Done. All ' + (2 * n - 1) + ' centres tried with ' + plural(cmp, 'comparison') + '. The string holds <b>' + count + '</b> palindromic substrings. The longest is "<b>' + S.slice(best[0], best[1] + 1) + '</b>".' });
      return f;
    }
    function put(g, i, n) { var x = i < 0 ? x0 - 10 : i >= n ? x0 + n * CW + 10 : x0 + i * CW + CW / 2; g.style.transform = 'translate(' + x + 'px,0)'; }
    function draw(fr) {
      var n = S.length, live = fr.c >= 0;
      cells.forEach(function (g, i) {
        var s = null;
        if (fr.fin) s = i >= fr.best[0] && i <= fr.best[1] ? 'path' : 'dim';
        else if (live) {
          if (fr.end && (i === fr.l || i === fr.r)) s = 'bad';
          else if (fr.pal && i >= fr.pal[0] && i <= fr.pal[1]) s = fr.end ? 'done' : 'active';
        }
        st(g, s);
      });
      pL.style.opacity = pR.style.opacity = mark.style.opacity = live ? 1 : 0;
      if (live) { put(pL, fr.l, n); put(pR, fr.r, n); mark.style.transform = 'translate(' + cx(fr.c) + 'px,0)'; }
      var bestLen = fr.best[1] - fr.best[0] + 1, bestC = fr.best[0] + fr.best[1];
      bars.forEach(function (g, c) {
        var v = fr.lens[c], hgt = v ? Math.max(4, v * unit) : 2, rect = g.firstChild;
        rect.setAttribute('y', BASE - hgt); rect.setAttribute('height', hgt);
        g.style.opacity = v == null ? 0.25 : 1;
        st(g, c === fr.c ? 'active' : (v && c === bestC && v === bestLen) ? 'path' : null, 'p14-cell');
        nums[c].textContent = v ? v : '';
        nums[c].setAttribute('y', BASE - hgt - 9);
      });
      vars.set({
        centre: !live ? '–' : (fr.c & 1 ? 'gap ' + (fr.c >> 1) + '|' + ((fr.c >> 1) + 1) : 'letter ' + (fr.c >> 1)),
        'palindromes counted': fr.count, 'longest so far': '"' + S.slice(fr.best[0], fr.best[1] + 1) + '"', comparisons: fr.cmp
      });
    }
    function use(v) { S = v; inS.input.value = v; inS.bad(false); mk(); player.set(build()); }
    var inS = k.input({ label: 'your text (2 to 10 letters)', name: 'Your text', value: S, width: 190,
      help: 'The text to scan. Every letter and every gap between two letters is a centre, and the bar above it shows how far a palindrome grows from there before a pair differs.', on: function (v) {
      v = v.toLowerCase().replace(/[^a-z]/g, '');
      var ok = v.length >= 2 && v.length <= 10; inS.bad(!ok); if (ok) use(v);
    } });
    var exRow = k.tools(k.button('abba', function () { use('abba'); }), k.button('racecar', function () { use('racecar'); }), k.button('aaaaaa', function () { use('aaaaaa'); }));
    k.explain('Example texts', '<b>abba</b> has its longest palindrome around a gap, so an even centre is needed. <b>racecar</b> grows from the middle letter. <b>aaaaaa</b> is the slow case: every centre expands until it hits an edge of the text, so the work grows with n², not n.', exRow);
    body.appendChild(k.tools(inS));
    body.appendChild(exRow);
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'palindrome confirmed so far'], ['bad', 'the pair that stopped the expansion'], ['done', 'longest for this centre'], ['path', 'longest overall']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1200 });
  });

  /* ---------- 5. Z-array: click a position ---------- */
  DSA.viz('p14-z', function (body, k) {
    var S = 'aba#abacaba', CW = 34, sel = 4;
    var holder = k.h('div'), vars = k.vars(), out = k.h('div', { class: 'viz-note' }, k.h('div'));
    var Z = [], INH = [], BOX = [], total = 0, naive = 0;

    function compute() {
      var n = S.length, l = 0, r = 0, i; Z = [n]; INH = [0]; BOX = [null]; total = 0; naive = 0;
      for (i = 1; i < n; i++) {
        var z = 0;
        BOX.push(i < r ? [l, r] : null);
        if (i < r) z = Math.min(Z[i - l], r - i);
        INH.push(z);
        while (i + z < n && S[z] === S[i + z]) { z++; total++; }
        if (i + z < n) total++;
        Z.push(z);
        if (i + z > r) { l = i; r = i + z; }
        var q = 0; while (i + q < n && S[q] === S[i + q]) q++;
        naive += q + (i + q < n ? 1 : 0);
      }
    }
    function render() {
      var n = S.length, W = Math.max(320, CW * n + 36), x0 = 26 + (W - 32 - CW * n) / 2, z = sel > 0 ? Z[sel] : 0, inh = INH[sel] || 0, m = S.indexOf('#');
      var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 138', role: 'img', 'aria-label': 'the string and its Z-array' });
      function br(a, b, y, up, color) {
        if (b < a) return;
        var x1 = x0 + a * CW + 4, x2 = x0 + (b + 1) * CW - 4, tip = up ? y + 6 : y - 6;
        svg.appendChild(k.s('path', { class: 'p14-br', stroke: color, d: 'M' + x1 + ',' + tip + ' V' + y + ' H' + x2 + ' V' + tip }));
      }
      svg.appendChild(k.s('text', { x: 12, y: 43, class: 'g-wt', style: { fontSize: '12.5px' }, text: 's' }));
      svg.appendChild(k.s('text', { x: 12, y: 103, class: 'g-wt', style: { fontSize: '12.5px' }, text: 'Z' }));
      br(0, z - 1, 14, true, 'var(--v-done)'); br(sel, sel + z - 1, 70, false, 'var(--v-active)');
      if (z) {
        svg.appendChild(k.s('text', { x: k.clamp(x0 + z * CW / 2, 74, W - 70), y: 6, class: 'g-wt', style: { fontSize: '12px' }, text: 'start of the string' }));
        svg.appendChild(k.s('text', { x: k.clamp(x0 + sel * CW + z * CW / 2, 96, W - 96), y: 80, class: 'g-wt', style: { fontSize: '12px' }, text: 'same letters, from index ' + sel }));
      }
      for (var i = 0; i < n; i++) {
        (function (i) {
          var s1 = null, s2 = null;
          if (sel > 0 && z) {
            if (i >= sel && i < sel + inh) s1 = 'frontier'; else if (i >= sel && i < sel + z) s1 = 'active'; else if (i < z) s1 = 'done';
          }
          if (sel > 0 && !z && i === sel) s1 = 'bad';
          if (i === sel) s2 = 'active'; else if (m > 0 && i > m && Z[i] === m) s2 = 'path';
          var a = cell(k, x0 + i * CW, 28, CW, 30, S[i], 'p14-cell'), b = cell(k, x0 + i * CW, 90, CW, 28, i === 0 ? '–' : Z[i], 'p14-cell');
          st(a, s1, 'p14-cell'); st(b, s2, 'p14-cell');
          a.addEventListener('click', function () { sel = Math.max(1, i); render(); });
          b.addEventListener('click', function () { sel = Math.max(1, i); render(); });
          svg.appendChild(a); svg.appendChild(b);
          svg.appendChild(k.s('text', { x: x0 + i * CW + CW / 2, y: 129, class: 'g-wt', style: { fontSize: '12px' }, text: i }));
        })(i);
      }
      holder.textContent = ''; holder.appendChild(fit(svg, W));
      var msg;
      if (!z) msg = '<b>Z[' + sel + '] = 0.</b> s[' + sel + '] = ' + k.esc(S[sel]) + ' differs from the first letter s[0] = ' + k.esc(S[0]) + ', so nothing that starts here copies the start of the string.';
      else {
        msg = '<b>Z[' + sel + '] = ' + z + '.</b> The ' + plural(z, 'letter') + ' from index ' + sel + ' ("' + k.esc(S.slice(sel, sel + z)) + '") equal the first ' + plural(z, 'letter') + ' of the string, and the next letter breaks the match. ';
        msg += inh ? 'The algorithm got ' + inh + ' of them without comparing: index ' + sel + ' lies inside the stretch [' + BOX[sel][0] + ', ' + BOX[sel][1] + ') that was already known to copy the start, so it reused Z[' + (sel - BOX[sel][0]) + '].'
          : 'No earlier match reached this far, so all ' + z + ' were compared one by one.';
      }
      if (m > 0 && sel > m && z === m) msg += ' Here ' + z + ' is the full length of the pattern before the #, so <b>the pattern occurs in the text at index ' + (sel - m - 1) + '</b>.';
      out.firstChild.innerHTML = msg;
      vars.set({ 'position i': sel, 'Z[i]': z, 'comparisons used': total, 'comparisons without reuse': naive });
    }
    function use(v) { S = v; inS.input.value = v; inS.bad(false); compute(); sel = 1; for (var i = 1; i < S.length; i++) if (Z[i] > Z[sel]) sel = i; render(); }
    var inS = k.input({ label: 'your string (2 to 12 letters, # allowed)', name: 'Your string', value: S, width: 230,
      help: 'The string the Z-array is built for. To search, type the pattern, a #, then the text: a Z value equal to the pattern length marks a match, and the # stops any match from running past the pattern.', on: function (v) {
      v = v.toLowerCase().replace(/[^a-z#]/g, '');
      var ok = v.length >= 2 && v.length <= 12; inS.bad(!ok); if (ok) use(v);
    } });
    var arrows = k.tools(
      k.button('◀', function () { sel = sel <= 1 ? S.length - 1 : sel - 1; render(); }),
      k.button('▶', function () { sel = sel >= S.length - 1 ? 1 : sel + 1; render(); }));
    k.explain('◀ ▶ and clicking a cell', 'Move to another position i. The note says how many letters from i copy the start of the string, and how many of them the algorithm knew without comparing, because i sat inside a stretch it had already matched.', arrows);
    var exRow = k.tools(
      k.button('aaaaaaa', function () { use('aaaaaaa'); }),
      k.button('pattern#text', function () { use('aba#abacaba'); }));
    k.explain('Example strings', '<b>aaaaaaa</b> shows the reuse at its strongest: after Z[1] is compared, the rest are mostly copied, so the comparisons used stay far below the comparisons without reuse. <b>pattern#text</b> brings back the search for aba in abacaba.', exRow);
    body.appendChild(k.tools(inS));
    body.appendChild(k.tools(arrows, exRow));
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['done', 'start of the string'], ['frontier', 'known without comparing'], ['active', 'compared letter by letter'], ['path', 'Z equals the pattern length: a match']]));
    compute(); render();
  });

  /* ---------- 6. Suffix array: sorted suffixes + binary search ---------- */
  DSA.viz('p14-sa', function (body, k) {
    var T = 'banana', P = 'an', rows = [], probes = [], lo = 0, shown = 0;
    var holder = k.h('div', { style: { overflowX: 'auto' } }), vars = k.vars(), out = k.h('div', { class: 'viz-note' }, k.h('div'));

    function compute() {
      var s = T + '$', n = s.length, i; rows = [];
      for (i = 0; i < n; i++) rows.push({ at: i, suf: s.slice(i), before: i === 0 ? '$' : s[i - 1], lcp: 0 });
      rows.sort(function (a, b) { return a.suf < b.suf ? -1 : a.suf > b.suf ? 1 : 0; });
      for (i = 1; i < n; i++) { var q = 0, a = rows[i - 1].suf, b = rows[i].suf; while (q < a.length && q < b.length && a[q] === b[q] && a[q] !== '$') q++; rows[i].lcp = q; }
      probes = []; var L = 0, H = n, m = P.length;
      while (L < H) {
        var mid = (L + H) >> 1, head = rows[mid].suf.slice(0, m), less = head < P;
        probes.push({ mid: mid, lo: L, hi: H, less: less, head: head });
        if (less) L = mid + 1; else H = mid;
      }
      lo = L; shown = probes.length;
    }
    function render() {
      var n = rows.length, m = P.length, hits = [], i;
      for (i = lo; i < n && rows[i].suf.slice(0, m) === P; i++) hits.push(i);
      var fin = shown >= probes.length, cur = shown > 0 ? probes[shown - 1] : null;
      var L = 0, H = n;
      if (cur) { L = cur.less ? cur.mid + 1 : cur.lo; H = cur.less ? cur.hi : cur.mid; }
      var badge = {};
      probes.slice(0, shown).forEach(function (p, pi) { badge[p.mid] = (badge[p.mid] ? badge[p.mid] + ',' : '') + (pi + 1); });
      var tb = k.h('table', { class: 'p14-sa' }, k.h('tr', k.h('th', { text: 'row' }), k.h('th', { text: 'start' }), k.h('th', { text: 'suffix' }), k.h('th', { text: 'shared' }), k.h('th', { text: 'before' })));
      rows.forEach(function (r, ri) {
        var state = '';
        if (!shown) state = '';
        else if (!fin) state = ri === cur.mid ? 's-compare' : (ri < L || ri > H ? 's-dim' : '');
        else if (hits.indexOf(ri) >= 0) state = 's-done';
        else state = badge[ri] && !hits.length ? 's-compare' : 's-dim';
        var match = fin && hits.indexOf(ri) >= 0;
        tb.appendChild(k.h('tr', { class: state },
          k.h('td', String(ri), badge[ri] ? k.h('span', { class: 'pb', text: badge[ri] }) : null), k.h('td', { text: r.at === T.length ? 'end' : r.at }),
          k.h('td', { html: match ? '<u>' + r.suf.slice(0, m) + '</u>' + r.suf.slice(m) : r.suf }),
          k.h('td', { text: ri === 0 ? '' : r.lcp }), k.h('td', { text: r.before })));
      });
      holder.textContent = ''; holder.appendChild(tb);

      var msg;
      if (!shown) msg = 'All ' + n + ' suffixes of "' + T + '$", in dictionary order. Every place where <b>' + P + '</b> occurs is the start of some suffix, so those suffixes all begin with "' + P + '" and sit next to each other in this list. Move the slider to search for them.';
      else if (!fin) msg = '<b>Probe ' + shown + ':</b> look at the middle row of what is left, row ' + cur.mid + '. Its first ' + plural(m, 'letter') + ' "' + cur.head + '" ' + (cur.less ? 'sort before "' + P + '", so the answer is below this row.' : 'do not sort before "' + P + '", so the answer is this row or above it.') + ' The rows ruled out fade.';
      else if (hits.length) msg = '<b>' + plural(probes.length, 'probe') + '</b> found the first suffix that starts with "' + P + '" among ' + n + ' rows. The block of matching rows is row ' + hits[0] + (hits.length > 1 ? ' to ' + hits[hits.length - 1] : '') + ', so "<b>' + P + '</b>" occurs ' + plural(hits.length, 'time') + ', at index ' + hits.map(function (h) { return rows[h].at; }).sort(function (a, b) { return a - b; }).join(', ') + '.';
      else msg = '<b>' + plural(probes.length, 'probe') + '</b> narrowed the list to the place where "' + P + '" would sit. No suffix there starts with it, so "<b>' + P + '</b>" does not occur in "' + T + '".';
      out.firstChild.innerHTML = msg;

      var best = 0, sum = 0; rows.forEach(function (r, ri) { sum += r.lcp; if (r.lcp > rows[best].lcp) best = ri; });
      var len = T.length;
      vars.set({
        'suffix array': '[' + rows.filter(function (r) { return r.at < len; }).map(function (r) { return r.at; }).join(', ') + ']',
        'longest repeated substring': rows[best].lcp ? '"' + rows[best].suf.slice(0, rows[best].lcp) + '"' : 'none',
        'different substrings': (len * (len + 1) / 2) + ' − ' + sum + ' = ' + (len * (len + 1) / 2 - sum),
        '"before" column read down': rows.map(function (r) { return r.before; }).join('')
      });
    }
    function apply(t, p) {
      t = t.toLowerCase().replace(/[^a-z]/g, ''); p = p.toLowerCase().replace(/[^a-z]/g, '');
      var okT = t.length >= 2 && t.length <= 10, okP = p.length >= 1 && p.length <= 5;
      inT.bad(!okT); inP.bad(!okP);
      if (!okT || !okP) return;
      T = t; P = p; inT.input.value = t; inP.input.value = p;
      compute(); sl.input.max = probes.length; sl.set(shown); render();
    }
    var inT = k.input({ label: 'text (2 to 10 letters)', name: 'Text', value: T, width: 160,
      help: 'The text whose suffixes are sorted. Every substring is the start of some suffix, so after sorting, all copies of a substring sit in one block of rows.', on: function (v) { apply(v, inP.input.value); } });
    var inP = k.input({ label: 'search for (1 to 5 letters)', name: 'Search for', value: P, width: 150,
      help: 'The pattern to find with binary search over the rows. If it occurs, its matches are one block of rows; if not, the search ends at the place it would sit. Try <code>xyz</code> to see a miss.', on: function (v) { apply(inT.input.value, v); } });
    compute();
    var sl = k.slider({ label: 'probes shown', name: 'Probes shown', min: 0, max: probes.length, value: shown, width: 150,
      help: 'Replays the binary search one probe at a time. Each probe looks at the middle row of what is left and rules out half the rows, so 7 rows need about 3 probes.', on: function (v) { shown = v; render(); } });
    body.appendChild(k.tools(inT, inP, sl));
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'row the search looked at'], ['done', 'suffix that starts with the pattern'], ['', 'still possible']]));
    body.appendChild(out);
    render();
  });
})();
