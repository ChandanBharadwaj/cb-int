/* Widgets for pages/36-compression-encoding.html
   p36-entropy  surprise per symbol and the entropy of the reader's text (live meter)
   p36-huffman  Huffman tree built merge by merge from the reader's text, then the codes and the bit string (played)
   p36-lz77     LZ77 over the reader's text: search window, back-references drawn as arcs (played)
   p36-ints     one integer column, ten encodings: bytes for each (trade-off bar chart)
   p36-roaring  which Roaring container a 65,536-value chunk picks: array, bitmap or runs (slider)
   p36-gorilla  Gorilla XOR compression of doubles: the 64 bits of each XOR, and the bits actually written (click a row) */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p36-style')) return;
    var st = document.createElement('style');
    st.id = 'p36-style';
    st.textContent = [
      '.p36-txt{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p36-txt.ink{fill:var(--text)}',
      '.p36-txt.big{font-size:16px}',
      '.p36-ch.big{font-size:20px}',
      '.p36-mono{font:600 13px var(--mono);fill:var(--text)}',
      '.p36-mid{text-anchor:middle;dominant-baseline:central}',
      '.p36-bar{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1}',
      '.p36-bar.best{fill:var(--v-done);stroke:var(--v-done)}',
      '.p36-bar.acc{fill:var(--accent);stroke:var(--accent);opacity:.85}',
      '.p36-ta{width:100%;min-height:4.2em;font:500 .85rem/1.45 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:8px 10px;resize:vertical;text-transform:none;letter-spacing:0;box-sizing:border-box}',
      '.p36-ta:focus{outline:2px solid var(--accent);border-color:var(--accent)}',
      '.p36-meters{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 18px;margin:12px 0 0}',
      '.p36-meter-l{display:flex;justify-content:space-between;gap:8px;font-size:.8rem;color:var(--text-soft);margin-bottom:4px}',
      '.p36-meter-l b{color:var(--text);font-family:var(--mono);white-space:nowrap}',
      '.p36-meter.on .p36-meter-l span{color:var(--text);font-weight:700}',
      '.p36-chips{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0 0;font:600 .8rem var(--mono);align-items:center}',
      '.p36-chips .k{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:4px}',
      '.p36-chip{padding:3px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text);white-space:nowrap}',
      '.p36-chip b{color:var(--accent-ink);margin-left:4px}',
      '.p36-chip.s-compare{background:color-mix(in srgb,var(--v-compare) 26%,var(--bg-card));border-color:var(--v-compare)}',
      '.p36-chip.s-active{background:color-mix(in srgb,var(--v-active) 22%,var(--bg-card));border-color:var(--v-active)}',
      '.p36-chip.s-path{background:color-mix(in srgb,var(--v-path) 20%,var(--bg-card));border-color:var(--v-path)}',
      '.p36-chip.s-done{background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));border-color:var(--v-done)}',
      '.p36-enc{display:flex;flex-wrap:wrap;gap:3px 2px;margin:8px 0 0}',
      '.p36-enc span{display:inline-flex;flex-direction:column;align-items:center;border-radius:6px;padding:2px 4px;background:var(--bg-inset);font:600 .78rem var(--mono);color:var(--text)}',
      '.p36-enc span i{font-style:normal;font-size:.72rem;color:var(--accent-ink);letter-spacing:.02em}',
      '.p36-seq{font:500 .78rem/1.6 var(--mono);color:var(--text);margin:4px 0 0;word-break:break-word}',
      '.p36-seq span{color:var(--text-soft);font-family:var(--sans);font-weight:700;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;margin-right:6px}',
      '.p36-cell{stroke:var(--v-stage);stroke-width:1}',
      '.p36-cell.idle{fill:var(--v-idle)}',
      '.p36-cell.win{fill:color-mix(in srgb,var(--v-frontier) 35%,var(--v-idle))}',
      '.p36-cell.src{fill:var(--v-compare)}',
      '.p36-cell.dst{fill:var(--v-active)}',
      '.p36-cell.cov{fill:color-mix(in srgb,var(--v-path) 30%,var(--v-idle))}',
      '.p36-cell.fut{fill:var(--v-idle);opacity:.45}',
      '.p36-ch{font:600 14px var(--mono);fill:var(--v-idle-ink);text-anchor:middle;dominant-baseline:central}',
      '.p36-ch.on{fill:var(--v-active-ink)}',
      '.p36-ch.cmp{fill:var(--v-compare-ink)}',
      '.p36-arc{fill:none;stroke:var(--v-path);stroke-width:2;opacity:.75}',
      '.p36-arc.on{stroke:var(--v-active);stroke-width:3;opacity:1}',
      '.p36-ah{fill:var(--v-path)}','.p36-aha{fill:var(--v-active)}',
      '.p36-bit{stroke:var(--v-stage);stroke-width:.5}',
      '.p36-bit.z{fill:var(--v-idle);opacity:.55}',
      '.p36-bit.m0{fill:color-mix(in srgb,var(--v-active) 25%,var(--v-idle))}',
      '.p36-bit.m1{fill:var(--v-active)}',
      '.p36-bit.r0{fill:var(--v-idle)}',
      '.p36-bit.r1{fill:var(--text-soft)}',
      '.p36-row{cursor:pointer}',
      '.p36-row .p36-sel{fill:transparent;stroke:none}',
      '.p36-row.on .p36-sel{fill:color-mix(in srgb,var(--accent) 10%,transparent);stroke:var(--accent);stroke-width:1.2}',
      '.p36-heat{fill:var(--accent)}',
      '.p36-heat0{fill:var(--v-idle)}',
      '.p36-err{color:var(--red);font-size:.85rem;margin:6px 0 0;min-height:1.2em}',
      '@media (max-width:560px){.p36-meters{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- shared helpers ---------- */
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function show(c) { return c === ' ' ? '␣' : c === '\n' ? '↵' : c; }
  function q(c) { return '<b>' + esc(show(c)) + '</b>'; }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function log2(x) { return Math.log(x) / Math.LN2; }
  function narrow() { return (window.innerWidth || 1000) < 560; }
  function meter(k, label, color) {
    var val = k.h('b'), bar = k.h('div', { class: 'viz-meter', style: { '--pct': '0%', '--mc': color } }, k.h('i'));
    var el = k.h('div', { class: 'p36-meter' }, k.h('div', { class: 'p36-meter-l' }, k.h('span', label), val), bar);
    return { el: el, set: function (p, t, on) { bar.style.setProperty('--pct', Math.max(0, Math.min(100, p)) + '%'); val.textContent = t; el.classList.toggle('on', !!on); } };
  }
  function textarea(k, value, label, on) {
    var ta = k.h('textarea', { class: 'p36-ta', spellcheck: 'false', 'aria-label': label });
    ta.value = value;
    ta.addEventListener('input', function () { on(ta.value); });
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
    var f = k.h('label', { class: 'viz-field', style: { flex: '1 1 260px' } }, label, ta);
    f.ta = ta;
    f.bad = function (yes) { ta.style.borderColor = yes ? 'var(--red)' : ''; };
    return f;
  }
  function counts(chars) {
    var c = {};
    chars.forEach(function (ch) { c[ch] = (c[ch] || 0) + 1; });
    return c;
  }
  function entropy(chars) {
    var c = counts(chars), n = chars.length, h = 0;
    Object.keys(c).forEach(function (s) { var p = c[s] / n; h += p * log2(1 / p); });
    return h;
  }

  /* ==================================================================
     1. Entropy: surprise per symbol, live
     ================================================================== */
  DSA.viz('p36-entropy', function (body, k) {
    css();
    var texts = {
      eng: 'she sells sea shells by the sea shore',
      skew: 'aaaaaaaaaaaaaaab',
      flat: 'abcdefghijklmnop',
      dna: 'ACGTTGCAACGTAGCTTACGGATC'
    };
    var field = textarea(k, texts.eng, 'Your text', function (v) { seg.set(null); render(v); });
    var seg = k.seg([['eng', 'English'], ['skew', 'One letter'], ['flat', 'All different'], ['dna', 'DNA']], 'eng', function (v) { field.ta.value = texts[v]; render(texts[v]); }, { name: 'Example',
      help: 'Loads a sample text. <b>One letter</b> is almost all a, so the entropy falls to 0.34 bits per character: a near-certain symbol carries little news. <b>All different</b> has 16 equally common letters, so entropy and the fixed-width code meet at 4 bits and there is nothing to squeeze.' });
    k.explain('Your text', 'Type anything; the meters follow as you type. The more unequal the letter counts, the further the green entropy meter falls below the fixed-width code, and that gap is what a compressor can win.', field);
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(field));
    var svg = k.s('svg', { viewBox: '0 0 340 100', role: 'img', 'aria-label': 'How often each symbol appears and how surprising it is', style: { maxWidth: '520px' } });
    body.appendChild(k.stage(svg));
    var mH = meter(k, 'entropy: the minimum', 'var(--v-done)'), mF = meter(k, 'fixed-width code', 'var(--v-compare)'), mA = meter(k, 'one byte per character', 'var(--v-bad)');
    body.appendChild(k.h('div', { class: 'p36-meters' }, mH.el, mF.el, mA.el));
    var out = note(k);
    body.appendChild(out);

    function render(text) {
      var chars = Array.from(text).slice(0, 400);
      svg.textContent = '';
      if (chars.length < 2) {
        field.bad(true);
        svg.setAttribute('viewBox', '0 0 340 40');
        svg.appendChild(k.s('text', { class: 'p36-txt', x: 10, y: 24, text: 'Type at least two characters.' }));
        out.firstChild.innerHTML = 'Entropy needs a few characters to count.';
        [mH, mF, mA].forEach(function (m) { m.set(0, '-'); });
        return;
      }
      field.bad(false);
      var c = counts(chars), n = chars.length, syms = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); });
      var H = entropy(chars), kk = syms.length, fixed = kk <= 1 ? 0 : Math.ceil(log2(kk));
      var rows = syms.slice(0, 9), rest = syms.slice(9), ROW = 26, top = 26;
      var maxP = c[syms[0]] / n;
      svg.setAttribute('viewBox', '0 0 340 ' + (top + (rows.length + (rest.length ? 1 : 0)) * ROW + 6));
      svg.appendChild(k.s('text', { class: 'p36-txt', x: 4, y: 14, text: 'char' }));
      svg.appendChild(k.s('text', { class: 'p36-txt', x: 40, y: 14, text: 'how often' }));
      svg.appendChild(k.s('text', { class: 'p36-txt', x: 190, y: 14, text: 'count · surprise' }));
      rows.forEach(function (s, i) {
        var p = c[s] / n, y = top + i * ROW, w = Math.max(3, p / maxP * 140);
        svg.appendChild(k.s('text', { class: 'p36-mono p36-mid', x: 16, y: y + 10, text: show(s) }));
        svg.appendChild(k.s('rect', { class: 'p36-bar acc', x: 40, y: y + 2, width: w, height: 16, rx: 3 }));
        svg.appendChild(k.s('text', { class: 'p36-txt ink', x: 190, y: y + 14, text: c[s] + ' of ' + n + ' · ' + log2(1 / p).toFixed(2) + ' bits' }));
      });
      if (rest.length) {
        var restN = rest.reduce(function (a, s) { return a + c[s]; }, 0);
        svg.appendChild(k.s('text', { class: 'p36-txt', x: 4, y: top + rows.length * ROW + 14, text: '+ ' + rest.length + ' more symbols, ' + restN + ' characters in all' }));
      }
      mH.set(H / 8 * 100, H.toFixed(2) + ' bits', true);
      mF.set(fixed / 8 * 100, fixed + ' bits');
      mA.set(100, '8 bits');
      var top1 = syms[0], rare = syms[syms.length - 1];
      out.firstChild.innerHTML = 'Your text has <b>' + n + '</b> characters and <b>' + kk + '</b> different symbols. ' +
        (kk === 1 ? 'Only one symbol appears, so nothing is surprising: entropy is 0 and the only information is the length. ' :
        'The most common, ' + q(top1) + ', has probability ' + (c[top1] / n).toFixed(2) + ', so seeing it is worth only ' + log2(n / c[top1]).toFixed(2) + ' bits. The rarest, ' + q(rare) + ', is worth ' + log2(n / c[rare]).toFixed(2) + ' bits. ') +
        'The average surprise is the entropy, <b>' + H.toFixed(2) + ' bits per character</b>. Any code that writes each character on its own needs at least ' + n + ' × ' + H.toFixed(2) + ' ≈ <b>' + Math.ceil(H * n) + ' bits</b>, against ' + (8 * n) + ' as bytes' + (kk > 1 ? ' and ' + fixed * n + ' with a ' + fixed + '-bit fixed-width code.' : '.');
    }
    render(texts.eng);
  });

  /* ==================================================================
     2. Huffman tree, merge by merge
     ================================================================== */
  DSA.viz('p36-huffman', function (body, k) {
    css();
    var text = 'abracadabra';
    var inp = k.input({ label: 'Text (2 to 32 characters, at most 8 different)', value: text, width: 260, on: function (v) {
      var ch = Array.from(v);
      var ok = ch.length >= 2 && ch.length <= 32 && Object.keys(counts(ch)).length <= 8;
      inp.bad(!ok);
      if (ok) { text = v; reset(); player.set(build()); }
    } });
    var presets = k.seg([['abracadabra', 'abracadabra'], ['mississippi', 'mississippi'], ['aaaaaaab', 'aaaaaaab'], ['abcdefgh', 'abcdefgh']], text, function (v) { inp.input.value = v; inp.bad(false); text = v; reset(); player.set(build()); }, { name: 'Example',
      help: 'Loads a text and rebuilds the tree. In <b>aaaaaaab</b> the common a gets a 1-bit code and the tree is lopsided; in <b>abcdefgh</b> all counts are equal, so the tree is balanced and every code is 3 bits, no better than a fixed-width code.' });
    k.explain('Text', 'Your own text, 2 to 32 characters with at most 8 different ones. Characters you repeat more often end up nearer the root, so they get shorter codes.', inp);
    body.appendChild(k.tools(presets));
    body.appendChild(k.tools(inp));
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'The Huffman forest as it is merged into one tree' });
    var gE = k.s('g'), gN = k.s('g'), root = k.s('g', { class: 'viz-glide' }, gE, gN);
    svg.appendChild(root);
    var queue = k.h('div', { class: 'p36-chips' });
    var codes = k.h('div', { class: 'p36-chips' });
    var enc = k.h('div', { class: 'p36-enc' });
    var vars = k.vars();
    body.appendChild(k.stage(svg, queue, codes, enc, vars.el));
    body.appendChild(k.legend([['compare', 'the two lightest trees'], ['active', 'their new parent'], ['done', 'finished code']]));
    var els = {};
    function reset() { gE.textContent = ''; gN.textContent = ''; els = {}; }

    var SLOT = 46, GAP = 6, DY = 50, TOP = 28;
    function name(n) { var s = n.syms.map(show).join(''); return s.length > 4 ? s.slice(0, 3) + '…' : s; }

    function build() {
      var ch = Array.from(text), c = counts(ch), order = 0, f = [];
      var heap = Object.keys(c).sort().map(function (s) { return { id: 'L' + s.codePointAt(0), sym: s, syms: [s], w: c[s], order: order++ }; });
      function cmp(a, b) { return a.w - b.w || a.order - b.order; }
      heap.sort(cmp);
      f.push({ trees: heap.slice(), note: 'Count each symbol: ' + heap.slice().reverse().map(function (n) { return q(n.sym) + ' ×' + n.w; }).join(', ') + '. Each symbol starts as a one-node tree whose weight is its count. The queue keeps the lightest first.' });
      while (heap.length > 1) {
        var a = heap[0], b = heap[1];
        f.push({ trees: heap.slice(), pick: [a.id, b.id], note: 'Take the two lightest trees: <b>' + esc(name(a)) + '</b> (' + a.w + ') and <b>' + esc(name(b)) + '</b> (' + b.w + '). Rare symbols are merged first, so they end up deepest, with the longest codes.' });
        var m = { id: 'N' + order, syms: a.syms.concat(b.syms), w: a.w + b.w, order: order++, l: a, r: b };
        heap = heap.slice(2).concat([m]).sort(cmp);
        f.push({ trees: heap.slice(), made: m.id, note: 'Join them under a new parent of weight ' + a.w + ' + ' + b.w + ' = <b>' + m.w + '</b>, and put it back in the queue. Left edges will mean 0, right edges 1. ' + (heap.length > 1 ? heap.length + ' trees left.' : 'One tree left: it is the code.') });
      }
      var codesOf = {};
      (function walk(n, path) {
        if (!n.l) { codesOf[n.sym] = path || '0'; return; }
        walk(n.l, path + '0'); walk(n.r, path + '1');
      })(heap[0], '');
      var bits = ch.reduce(function (s, x) { return s + codesOf[x].length; }, 0), kk = Object.keys(c).length, fixed = kk <= 1 ? 1 : Math.ceil(log2(kk));
      var H = entropy(ch);
      f.push({ trees: heap.slice(), codes: codesOf, final: true, bits: bits, note: 'Read each code off the path from the root: ' + Object.keys(codesOf).sort(function (x, y) { return codesOf[x].length - codesOf[y].length || (x < y ? -1 : 1); }).map(function (s) { return q(s) + ' = ' + codesOf[s]; }).join(', ') + '. The whole text takes <b>' + bits + ' bits</b>: ' + (bits / ch.length).toFixed(2) + ' per character, against ' + fixed + ' for a fixed-width code, 8 for a byte, and an entropy floor of ' + H.toFixed(2) + '. Savings over bytes: <b>' + Math.round(100 - bits / (8 * ch.length) * 100) + '%</b>.' });
      return f;
    }

    function layout(trees) {
      var pos = {}, edges = [], x = 0, maxD = 0;
      trees.forEach(function (t, ti) {
        if (ti) x += GAP;
        (function walk(n, d) {
          maxD = Math.max(maxD, d);
          if (!n.l) { pos[n.id] = { x: x + SLOT / 2, y: TOP + d * DY }; x += SLOT; return; }
          walk(n.l, d + 1); walk(n.r, d + 1);
          pos[n.id] = { x: (pos[n.l.id].x + pos[n.r.id].x) / 2, y: TOP + d * DY };
          edges.push([n.id, n.l.id, '0'], [n.id, n.r.id, '1']);
        })(t, 0);
      });
      return { pos: pos, edges: edges, w: x, maxD: maxD };
    }
    function nodeEl(n) {
      if (els[n.id]) return els[n.id];
      var g;
      if (!n.l) g = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: -19, y: -20, width: 38, height: 40, rx: 8 }),
        k.s('text', { y: -7, text: show(n.sym) }), k.s('text', { y: 11, style: { fontSize: '12px' }, text: '×' + n.w }));
      else g = k.s('g', { class: 'g-node viz-glide' }, k.s('circle', { r: 16 }), k.s('text', { style: { fontSize: '13px' }, text: n.w }));
      g.style.opacity = '0';
      gN.appendChild(g);
      els[n.id] = g;
      return g;
    }
    function draw(fr, i, frames) {
      var last = frames[frames.length - 1], L = layout(fr.trees), maxD = layout(last.trees).maxD;
      var H = TOP + maxD * DY + 26, W = Math.max(240, layout(frames[0].trees).w + 24);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.style.maxWidth = Math.round(W * 1.45) + 'px';
      var ox = (W - L.w) / 2;
      root.style.transform = 'translate(' + ox + 'px,0px)';
      var live = {};
      gE.textContent = '';
      L.edges.forEach(function (e) {
        var a = L.pos[e[0]], b = L.pos[e[1]];
        var st = fr.final ? 'done' : (fr.made === e[0] ? 'active' : null);
        gE.appendChild(k.s('path', { class: 'g-edge' + (st ? ' s-' + st : ''), d: 'M' + a.x + ',' + (a.y + 16) + ' L' + b.x + ',' + (b.y - 20) }));
        var mx = (a.x + b.x) / 2 + (e[2] === '0' ? -9 : 9), my = (a.y + b.y) / 2;
        gE.appendChild(k.s('text', { class: 'g-wt', x: mx, y: my, text: e[2] }));
      });
      (function all(list) {
        list.forEach(function (n) {
          live[n.id] = 1;
          var g = nodeEl(n), p = L.pos[n.id];
          g.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
          g.style.opacity = '1';
          var st = fr.pick && fr.pick.indexOf(n.id) >= 0 ? 'compare' : fr.made === n.id ? 'active' : fr.final && !n.l ? 'done' : null;
          g.setAttribute('class', 'g-node viz-glide' + (st ? ' s-' + st : ''));
          if (n.l) all([n.l, n.r]);
        });
      })(fr.trees);
      Object.keys(els).forEach(function (id) { if (!live[id]) els[id].style.opacity = '0'; });

      queue.textContent = '';
      queue.appendChild(k.h('span', { class: 'k', text: fr.final ? 'Codes' : 'Queue, lightest first' }));
      if (!fr.final) fr.trees.forEach(function (n) {
        var st = fr.pick && fr.pick.indexOf(n.id) >= 0 ? 'compare' : fr.made === n.id ? 'active' : '';
        queue.appendChild(k.h('span', { class: 'p36-chip' + (st ? ' s-' + st : '') }, name(n), k.h('b', { text: n.w })));
      });
      else Object.keys(fr.codes).sort(function (x, y) { return fr.codes[x].length - fr.codes[y].length || (x < y ? -1 : 1); }).forEach(function (s) {
        queue.appendChild(k.h('span', { class: 'p36-chip s-done' }, show(s), k.h('b', { text: fr.codes[s] })));
      });
      codes.textContent = ''; enc.textContent = '';
      var ch = Array.from(text);
      if (fr.final) {
        codes.appendChild(k.h('span', { class: 'k', text: 'The text as bits' }));
        ch.forEach(function (x) { enc.appendChild(k.h('span', show(x), k.h('i', { text: fr.codes[x] }))); });
        vars.set({ 'Huffman bits': fr.bits, 'bytes (8 bits each)': 8 * ch.length, 'saved': Math.round(100 - fr.bits / (8 * ch.length) * 100) + '%' });
      } else vars.set({ characters: ch.length, 'trees in the queue': fr.trees.length });
    }
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ==================================================================
     3. LZ77: a search window and back-references as arcs
     ================================================================== */
  function lz77(s, window, maxLen) {
    var out = [], pos = 0;
    while (pos < s.length) {
      var bestLen = 0, bestDist = 0;
      for (var start = Math.max(0, pos - window); start < pos; start++) {
        var len = 0;
        while (len < maxLen && pos + len < s.length && s[start + len] === s[pos + len]) len++;
        if (len >= bestLen && len > 0) { bestLen = len; bestDist = pos - start; }
      }
      if (bestLen >= 3) { out.push({ pos: pos, dist: bestDist, len: bestLen }); pos += bestLen; }
      else { out.push({ pos: pos, dist: 0, len: 1, short: bestLen, sdist: bestDist }); pos++; }
    }
    return out;
  }

  DSA.viz('p36-lz77', function (body, k) {
    css();
    var text = 'to be or not to be', window = 16;
    var inp = k.input({ label: 'Text (2 to 36 characters)', value: text, width: 240, on: function (v) {
      var ok = v.length >= 2 && v.length <= 36; inp.bad(!ok);
      if (ok) { text = v; player.set(build()); }
    } });
    var presets = k.seg([['to be or not to be', 'to be or not'], ['aaaaaaaaaaaa', 'aaaaaaaaaaaa'], ['GET /a GET /b GET /a', 'GET /a GET /b'], ['abcabcabcabcabc', 'abcabc…']], text, function (v) { inp.input.value = v; inp.bad(false); text = v; player.set(build()); });
    k.explain('Example', 'Loads a text. <b>aaaaaaaaaaaa</b> becomes one literal plus one long copy that overlaps itself; <b>GET /a GET /b</b> shows the repeated prefixes a log or HTTP stream is full of.', presets);
    k.explain('Text', 'Your own text, 2 to 36 characters. Every stretch of 3 or more characters seen earlier within the window becomes a back-reference (an arc) in place of literals.', inp);
    var win = k.slider({ label: 'Window size', min: 2, max: 32, value: window, width: 150, on: function (v) { window = v; player.set(build()); },
      help: 'How far back the encoder may look for a copy. In <code>to be or not to be</code> the repeat starts 13 characters back, so at 12 or less the arc vanishes and every character is a literal. Real DEFLATE uses a 32 KB window.' });
    body.appendChild(k.tools(presets));
    body.appendChild(k.tools(inp, win));
    var svg = k.s('svg', { viewBox: '0 0 440 120', role: 'img', 'aria-label': 'The text as cells, with arcs from each repeated stretch back to its earlier copy' });
    var defs = k.s('defs',
      k.s('marker', { id: 'p36-ah', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p36-ah' })),
      k.s('marker', { id: 'p36-aha', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p36-aha' })));
    var toks = k.h('div', { class: 'p36-chips' });
    var vars = k.vars();
    body.appendChild(k.stage(svg, toks, vars.el));
    body.appendChild(k.legend([['frontier', 'search window'], ['compare', 'earlier copy'], ['active', 'being encoded'], ['path', 'covered by a match']]));

    var COLS = 12, CW = 34, CH = 30, ROWH = 76, X0 = 16, TOP = 46, BIG = false;
    function geom() {
      BIG = narrow();
      COLS = BIG ? 8 : 12; CW = BIG ? 52 : 34; CH = BIG ? 40 : 30; ROWH = BIG ? 92 : 76; X0 = (440 - COLS * CW) / 2;
    }
    function cx(i) { return X0 + (i % COLS) * CW + CW / 2; }
    function cy(i) { return TOP + Math.floor(i / COLS) * ROWH; }

    function build() {
      var t = lz77(text, window, 258), f = [];
      f.push({ upto: 0, cur: null, done: [], note: 'LZ77 reads the text left to right. At each position it looks back through the last <b>' + window + '</b> characters (the window) for the longest earlier copy of what comes next.' });
      t.forEach(function (tk, i) {
        var nt;
        if (tk.dist) {
          var piece = text.substr(tk.pos, tk.len);
          nt = 'At position ' + tk.pos + ', the next ' + tk.len + ' characters <b>' + esc(piece.replace(/ /g, '␣')) + '</b> also start ' + tk.dist + ' character' + (tk.dist === 1 ? '' : 's') + ' back. Emit the pair <b>(' + tk.dist + ', ' + tk.len + ')</b>: go back ' + tk.dist + ', copy ' + tk.len + '.';
          if (tk.dist < tk.len) nt += ' The copy overlaps the part it is writing, so it repeats what it has just produced. This is how a run is stored in one token.';
        } else if (tk.short) nt = 'At position ' + tk.pos + ', the best earlier copy is only ' + tk.short + ' character' + (tk.short > 1 ? 's' : '') + ' long. A pair costs more than that, so emit the literal ' + q(text[tk.pos]) + '.';
        else nt = 'At position ' + tk.pos + ', ' + q(text[tk.pos]) + ' does not appear in the window, so emit it as a literal.';
        f.push({ upto: tk.pos, cur: tk, done: t.slice(0, i), note: nt });
      });
      var m = t.filter(function (x) { return x.dist; }), cov = m.reduce(function (a, x) { return a + x.len; }, 0);
      f.push({ upto: text.length, cur: null, done: t, final: true, note: 'Done: ' + text.length + ' characters became <b>' + t.length + ' tokens</b>, ' + (t.length - m.length) + ' literals and ' + m.length + ' back-reference' + (m.length === 1 ? '' : 's') + ' covering ' + cov + ' characters. ' + (m.length ? 'Each arc is one back-reference. ' : 'Nothing repeated within the window. ') + 'DEFLATE then gives the tokens Huffman codes, so common literals and common lengths cost fewer bits.' });
      return f;
    }
    function draw(fr) {
      geom();
      var rows = Math.ceil(text.length / COLS);
      svg.setAttribute('viewBox', '0 0 440 ' + (TOP + (rows - 1) * ROWH + CH + 22));
      svg.textContent = '';
      svg.appendChild(defs);
      var cls = [], cur = fr.cur;
      for (var i = 0; i < text.length; i++) cls.push(i < fr.upto ? 'idle' : 'fut');
      fr.done.forEach(function (tk) { if (tk.dist) for (var j = tk.pos; j < tk.pos + tk.len; j++) cls[j] = 'cov'; });
      if (fr.final) fr.done.forEach(function (tk) { if (!tk.dist) cls[tk.pos] = 'idle'; });
      if (cur) {
        for (var w = Math.max(0, cur.pos - window); w < cur.pos; w++) cls[w] = 'win';
        if (cur.dist) for (var s = cur.pos - cur.dist; s < cur.pos - cur.dist + cur.len; s++) cls[s] = 'src';
        for (var d = cur.pos; d < cur.pos + cur.len; d++) cls[d] = 'dst';
      }
      for (var c = 0; c < text.length; c++) {
        var x = cx(c) - CW / 2 + 1, y = cy(c);
        svg.appendChild(k.s('rect', { class: 'p36-cell ' + cls[c], x: x, y: y, width: CW - 2, height: CH, rx: 5 }));
        svg.appendChild(k.s('text', { class: 'p36-ch' + (BIG ? ' big' : '') + (cls[c] === 'dst' ? ' on' : cls[c] === 'src' ? ' cmp' : ''), x: cx(c), y: y + CH / 2, text: show(text[c]) }));
        if (c % COLS === 0 || c === text.length - 1 || (cur && c === cur.pos)) svg.appendChild(k.s('text', { class: 'p36-txt p36-mid' + (BIG ? ' big' : ''), x: cx(c), y: y + CH + 12, text: c }));
      }
      var arcs = fr.done.filter(function (tk) { return tk.dist; });
      if (cur && cur.dist) arcs = arcs.concat([cur]);
      arcs.forEach(function (tk) {
        var on = tk === cur, s0 = tk.pos - tk.dist, sx = cx(s0), sy = cy(s0), tx = cx(tk.pos), ty = cy(tk.pos), d;
        if (sy === ty) { var hgt = Math.min(BIG ? 46 : 40, 14 + tk.dist * 3); d = 'M' + sx + ',' + (sy - 2) + ' C' + sx + ',' + (sy - hgt) + ' ' + tx + ',' + (ty - hgt) + ' ' + tx + ',' + (ty - 3); }
        else d = 'M' + sx + ',' + (sy + CH + 2) + ' C' + sx + ',' + (sy + CH + 40) + ' ' + tx + ',' + (ty - 40) + ' ' + tx + ',' + (ty - 3);
        svg.appendChild(k.s('path', { class: 'p36-arc' + (on ? ' on' : ''), d: d, 'marker-end': 'url(#' + (on ? 'p36-aha' : 'p36-ah') + ')' }));
      });
      toks.textContent = '';
      toks.appendChild(k.h('span', { class: 'k', text: 'Output' }));
      var list = fr.done.concat(cur ? [cur] : []);
      list.forEach(function (tk) {
        toks.appendChild(k.h('span', { class: 'p36-chip' + (tk === cur ? ' s-active' : tk.dist ? ' s-path' : ''), text: tk.dist ? '(' + tk.dist + ',' + tk.len + ')' : show(text[tk.pos]) }));
      });
      var m = list.filter(function (x) { return x.dist; });
      vars.set({ position: cur ? cur.pos : (fr.final ? text.length : 0), window: window, tokens: list.length, 'characters copied': m.reduce(function (a, x) { return a + x.len; }, 0) });
    }
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ==================================================================
     4. Integer column: ten encodings, bytes for each
     ================================================================== */
  function bitsOf(x) { var b = 0; while (x >= 1) { x = Math.floor(x / 2); b++; } return b; }      // x >= 0, exact up to 2^53
  function zz(v) { return v >= 0 ? 2 * v : -2 * v - 1; }
  function vlen(u) { return Math.max(1, Math.ceil(bitsOf(u) / 7)); }                            // varint bytes of u >= 0
  function deltas(a) { return a.map(function (v, i) { return i ? v - a[i - 1] : v; }); }

  DSA.viz('p36-ints', function (body, k) {
    css();
    var presets = {
      ts: [1700000000, 1700000010, 1700000020, 1700000030, 1700000040, 1700000051, 1700000060, 1700000070, 1700000080, 1700000090, 1700000100, 1700000110],
      ids: [1000001, 1000002, 1000004, 1000009, 1000010, 1000017, 1000018, 1000020, 1000025, 1000031, 1000032, 1000040],
      status: [200, 200, 200, 200, 404, 200, 200, 500, 200, 200, 200, 200],
      price: [1999, 2049, 1999, 2499, 1999, 2049, 2049, 1999, 2499, 1999, 1999, 2049],
      signed: [-3, 5, -1, 0, 2, -4, 7, -2, 1, -1, 3, 0]
    };
    var vals = presets.ts;
    var seg = k.seg([['ts', 'Timestamps'], ['ids', 'Sorted ids'], ['status', 'Status codes'], ['price', 'Prices'], ['signed', 'Small signed']], 'ts', function (v) { vals = presets[v]; inp.input.value = vals.join(' '); inp.bad(false); render(); }, { name: 'Column type',
      help: 'Loads a typical column. Each shape has a different winner: <b>Timestamps</b> and <b>Sorted ids</b> grow steadily, so delta codes win; <b>Status codes</b> and <b>Prices</b> repeat a few values, so the dictionary wins; <b>Small signed</b> needs zigzag, because a plain varint spends 10 bytes on every negative number.' });
    var inp = k.input({ label: 'Your column (2 to 16 integers)', name: 'Your column', value: vals.join(' '), width: 300,
      help: 'Your own integers, encoded every way at once. Change one value in the timestamps to a jump and the delta bars grow; repeat one value many times and run-length drops.', on: function (v) {
      var a = k.ints(v, { min: -2000000000, max: 2000000000, minLen: 2, maxLen: 16 }); inp.bad(!a);
      if (a) { vals = a; seg.set(null); render(); }
    } });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(inp));
    var seqs = k.h('div');
    var svg = k.s('svg', { viewBox: '0 0 440 280', role: 'img', 'aria-label': 'Size of the column in bytes under each encoding' });
    var out = note(k);
    body.appendChild(k.stage(seqs, svg));
    body.appendChild(out);
    body.appendChild(k.legend([['done', 'smallest for this column'], [null, 'other encodings']]));

    function encodings(a) {
      var n = a.length, d = deltas(a), dd = deltas(d.slice(1)), min = Math.min.apply(null, a), max = Math.max.apply(null, a);
      var runs = [];
      a.forEach(function (v) { if (runs.length && runs[runs.length - 1][0] === v) runs[runs.length - 1][1]++; else runs.push([v, 1]); });
      var dict = [], seen = {};
      a.forEach(function (v) { if (!(v in seen)) { seen[v] = dict.length; dict.push(v); } });
      var idxBits = dict.length <= 1 ? 0 : bitsOf(dict.length - 1);
      var dmin = n > 1 ? Math.min.apply(null, d.slice(1)) : 0, dmax = n > 1 ? Math.max.apply(null, d.slice(1)) : 0;
      function sum(arr, f) { return arr.reduce(function (s, x) { return s + f(x); }, 0); }
      return [
        { name: 'Fixed 8 bytes (long)', b: 8 * n, why: 'every value takes 8 bytes whatever its size' },
        { name: 'Fixed 4 bytes (int)', b: 4 * n, why: 'every value takes 4 bytes' },
        { name: 'Varint', b: sum(a, function (v) { return v < 0 ? 10 : vlen(v); }), why: 'small values take fewer bytes, but a negative value costs 10 bytes, as in a protobuf int64' },
        { name: 'Zigzag + varint', b: sum(a, function (v) { return vlen(zz(v)); }), why: 'values close to zero, of either sign, take one byte each' },
        { name: 'Delta + varint', b: sum(d, function (v) { return vlen(zz(v)); }), why: 'neighbouring values are close, so the differences are small numbers' },
        { name: 'Delta of delta + varint', b: vlen(zz(a[0])) + sum(dd, function (v) { return vlen(zz(v)); }), why: 'the step between values is almost constant, so the change in the step is usually 0' },
        { name: 'Run-length', b: sum(runs, function (r) { return vlen(zz(r[0])) + vlen(r[1]); }), why: 'long runs of one repeated value become one (value, count) pair each' },
        { name: 'Dictionary + bit packing', b: sum(dict, function (v) { return vlen(zz(v)); }) + 1 + Math.ceil(n * idxBits / 8), why: 'only ' + dict.length + ' distinct values, so each row stores a ' + idxBits + '-bit index into a small table' },
        { name: 'Frame of reference', b: 8 + 1 + Math.ceil(n * bitsOf(max - min) / 8), why: 'all values sit within ' + (max - min) + ' of the minimum, so each needs only ' + bitsOf(max - min) + ' bits after subtracting it' },
        { name: 'Delta + frame of reference', b: 8 + 8 + 1 + Math.ceil((n - 1) * bitsOf(dmax - dmin) / 8), why: 'the differences all sit within ' + (dmax - dmin) + ' of the smallest difference, so each needs ' + bitsOf(dmax - dmin) + ' bits' }
      ];
    }
    function render() {
      var a = vals, d = deltas(a), dd = deltas(d.slice(1));
      seqs.textContent = '';
      seqs.appendChild(k.h('div', { class: 'p36-seq' }, k.h('span', 'values'), a.join(', ')));
      seqs.appendChild(k.h('div', { class: 'p36-seq' }, k.h('span', 'deltas'), d[0] + ', ' + d.slice(1).map(function (v) { return v >= 0 ? '+' + v : v; }).join(', ')));
      seqs.appendChild(k.h('div', { class: 'p36-seq' }, k.h('span', 'delta of delta'), d[0] + ', ' + dd.map(function (v) { return v >= 0 ? '+' + v : v; }).join(', ')));
      var e = encodings(a), best = e.reduce(function (m, x) { return x.b < m.b ? x : m; }, e[0]), maxB = Math.max.apply(null, e.map(function (x) { return x.b; }));
      var BIG = narrow(), ROW = BIG ? 46 : 26, top = BIG ? 4 : 12, bx = BIG ? 4 : 186, bmax = BIG ? 330 : 170, big = BIG ? ' big' : '';
      svg.setAttribute('viewBox', '0 0 440 ' + (top + e.length * ROW + 4));
      svg.textContent = '';
      e.forEach(function (x, i) {
        var y = top + i * ROW, w = Math.max(2, x.b / maxB * bmax), by = BIG ? y + 22 : y + 1;
        svg.appendChild(k.s('text', { class: 'p36-txt' + big + (x === best ? ' ink' : ''), x: 4, y: y + (BIG ? 16 : 13), text: x.name }));
        svg.appendChild(k.s('rect', { class: 'p36-bar' + (x === best ? ' best' : ''), x: bx, y: by, width: w, height: BIG ? 16 : 17, rx: 3 }));
        svg.appendChild(k.s('text', { class: 'p36-txt ink' + big, x: bx + w + 6, y: by + (BIG ? 15 : 13), text: x.b + ' B' }));
      });
      out.firstChild.innerHTML = 'Smallest here: <b>' + best.name + '</b> at <b>' + best.b + ' bytes</b>, ' + (8 * a.length / best.b).toFixed(1) + '× smaller than ' + a.length + ' plain longs, because ' + best.why + '. The sizes include simple headers (a base value, a bit width, the dictionary), so on 12 values the headers matter; on a real page of thousands of values they almost vanish. A column store tries several encodings per page and keeps the smallest.';
    }
    render();
  });

  /* ==================================================================
     5. Roaring: which container does a chunk pick?
     ================================================================== */
  DSA.viz('p36-roaring', function (body, k) {
    css();
    var SIZES = [1, 10, 100, 1000, 2000, 4000, 4096, 4097, 6000, 10000, 20000, 32768, 50000, 65536];
    var pattern = 'rand', si = 3, ranges = '0-999, 5000, 20000-29999';
    var seg = k.seg([['rand', 'Random values'], ['alt', 'Every 2nd value'], ['runs', 'Three long runs'], ['mine', 'Your ranges']], pattern, function (v) { pattern = v; render(); }, { name: 'Pattern',
      help: 'How the values are spread over the chunk. <b>Random</b> and <b>every 2nd value</b> make thousands of short runs, so the run container is the worst. <b>Three long runs</b> costs 14 bytes as runs whatever the count, because only the start and length of each run are stored.' });
    var sl = k.slider({ label: 'How many values', name: 'How many values', min: 0, max: SIZES.length - 1, value: si, width: 200, fmt: function (v) { return commas(SIZES[v]); }, on: function (v) { si = v; render(); },
      help: 'How many of the 65,536 positions are set. The array grows by 2 bytes per value while the bitmap stays at 8,192 bytes, so they cross at 4,096 values: above that Roaring switches to the bitmap.' });
    var inp = k.input({ label: 'Your ranges, from 0 to 65535', name: 'Your ranges', value: ranges, width: 220, on: function (v) { ranges = v; seg.set('mine'); pattern = 'mine'; render(); },
      help: 'Single values or ranges such as <code>0-999, 5000</code>. Typing here selects <b>Your ranges</b>. Few wide ranges make the run container tiny; many single values make it the largest.' });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(sl, inp));
    var svg = k.s('svg', { viewBox: '0 0 440 182', role: 'img', 'aria-label': 'The 65,536 positions of one chunk as a grid; darker cells hold more values' });
    var mA = meter(k, 'Array: 2 bytes per value', 'var(--v-compare)'), mB = meter(k, 'Bitmap: 1 bit per position', 'var(--v-frontier)'), mR = meter(k, 'Runs: 4 bytes per run', 'var(--v-path)');
    var vars = k.vars();
    var out = note(k);
    body.appendChild(k.stage(svg, k.h('div', { class: 'p36-meters' }, mA.el, mB.el, mR.el), vars.el));
    body.appendChild(out);
    var rnd0 = 36;

    function parse(str) {
      var set = new Uint8Array(65536), parts = String(str).split(/[\s,]+/).filter(Boolean);
      if (!parts.length || parts.length > 24) return null;
      for (var i = 0; i < parts.length; i++) {
        var m = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(parts[i]);
        if (!m) return null;
        var a = +m[1], b = m[2] == null ? a : +m[2];
        if (a > 65535 || b > 65535 || b < a) return null;
        for (var x = a; x <= b; x++) set[x] = 1;
      }
      return set;
    }
    function make() {
      var n = SIZES[si], set = new Uint8Array(65536), i;
      if (pattern === 'rand') {
        var rnd = k.rng(rnd0), perm = new Uint16Array(65536);
        for (i = 0; i < 65536; i++) perm[i] = i;
        for (i = 0; i < n; i++) { var j = i + Math.floor(rnd() * (65536 - i)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; set[perm[i]] = 1; }
      } else if (pattern === 'alt') { for (i = 0; i < Math.min(n, 32768); i++) set[2 * i] = 1; }
      else if (pattern === 'runs') {
        var per = Math.floor(n / 3), extra = n - 3 * per, gap = Math.floor((65536 - n) / 3), at = 0;
        for (var r = 0; r < 3; r++) { var len = per + (r < extra ? 1 : 0); at += r ? gap : Math.floor(gap / 2); for (i = 0; i < len; i++) set[at + i] = 1; at += len; }
      } else return parse(ranges);
      return set;
    }
    function render() {
      inp.bad(false);
      var set = make();
      if (!set) { inp.bad(true); out.firstChild.innerHTML = 'Write ranges like <b>0-999, 5000, 20000-29999</b>: numbers from 0 to 65535, at most 24 pieces.'; return; }
      var n = 0, runs = 0, i;
      for (i = 0; i < 65536; i++) if (set[i]) { n++; if (!i || !set[i - 1]) runs++; }
      sl.input.disabled = pattern === 'mine';
      svg.textContent = '';
      var BIG = narrow(), VW = BIG ? 300 : 440, COLS = BIG ? 32 : 64, ROWS = BIG ? 32 : 16, BIN = 64, cw = BIG ? 8.8 : 6.5, ch = BIG ? 6.5 : 8.5, X0 = BIG ? 9 : 12, Y0 = 22;
      svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + (Y0 + ROWS * ch + 24));
      svg.appendChild(k.s('text', { class: 'p36-txt', x: X0, y: 13, text: 'positions 0 to 65,535 · one cell = 64 positions' }));
      for (var b = 0; b < COLS * ROWS; b++) {
        var cnt = 0;
        for (i = b * BIN; i < (b + 1) * BIN; i++) cnt += set[i];
        var x = X0 + (b % COLS) * cw, y = Y0 + Math.floor(b / COLS) * ch;
        svg.appendChild(k.s('rect', { class: cnt ? 'p36-heat' : 'p36-heat0', x: x, y: y, width: cw - 0.8, height: ch - 0.8, style: cnt ? { opacity: (0.25 + 0.75 * cnt / BIN).toFixed(2) } : null }));
      }
      svg.appendChild(k.s('text', { class: 'p36-txt', x: X0, y: Y0 + ROWS * ch + 16, text: n ? commas(n) + ' values in ' + commas(runs) + ' run' + (runs === 1 ? '' : 's') + ' of consecutive positions' : 'empty chunk' }));
      var arr = 2 * n, bmp = 8192, run = 2 + 4 * runs;
      var base = n <= 4096 ? { k: 'array', b: arr } : { k: 'bitmap', b: bmp };
      var pick = run < base.b ? { k: 'run', b: run } : base;
      var top = Math.max(arr, bmp, run);
      mA.set(arr / top * 100, commas(arr) + ' B' + (n > 4096 ? ' (not used above 4,096)' : ''), pick.k === 'array');
      mB.set(bmp / top * 100, '8,192 B', pick.k === 'bitmap');
      mR.set(run / top * 100, commas(run) + ' B', pick.k === 'run');
      vars.set({ values: commas(n), runs: commas(runs), container: n ? pick.k : 'none', 'bits per value': n ? (pick.b * 8 / n).toFixed(2) : '-' });
      var why;
      if (!n) why = 'No values: Roaring stores no container at all for an empty chunk.';
      else if (pick.k === 'array') why = 'With ' + commas(n) + ' values, a sorted array of 16-bit numbers takes ' + commas(arr) + ' bytes, less than the 8,192-byte bitmap. Lookups binary-search the array.';
      else if (pick.k === 'bitmap') why = 'With ' + commas(n) + ' values an array would need ' + commas(arr) + ' bytes, more than the fixed 8,192 of a bitmap, and the ' + commas(runs) + ' runs would need ' + commas(run) + '. The bitmap wins: one bit per position, and a lookup is a single bit test.';
      else why = 'The values form only ' + commas(runs) + ' run' + (runs === 1 ? '' : 's') + ', so a list of (start, length) pairs takes ' + commas(run) + ' bytes, against ' + commas(Math.min(arr, bmp)) + ' for the ' + (n <= 4096 ? 'array' : 'bitmap') + '. Roaring switches to runs only when you call runOptimize, because finding runs costs a scan.';
      if (n === 4096 || n === 4097) why += ' This is the boundary: at 4,096 values the array is exactly 8,192 bytes, the size of the bitmap, so value 4,097 turns it into a bitmap.';
      out.firstChild.innerHTML = why;
    }
    render();
  });

  /* ==================================================================
     6. Gorilla: XOR of doubles
     ================================================================== */
  function bits64(v) {
    var dv = new DataView(new ArrayBuffer(8));
    dv.setFloat64(0, v);
    var hi = dv.getUint32(0), lo = dv.getUint32(4), out = [];
    for (var i = 31; i >= 0; i--) out.push((hi >>> i) & 1);
    for (i = 31; i >= 0; i--) out.push((lo >>> i) & 1);
    return out;
  }
  function gorilla(values) {
    var rows = [], prev = null, pLead = -1, pTrail = 0;
    values.forEach(function (v, i) {
      var b = bits64(v);
      if (!i) { rows.push({ v: v, raw: b, cost: 64, kind: 'first' }); prev = b; return; }
      var x = b.map(function (bit, j) { return bit ^ prev[j]; });
      prev = b;
      var first = x.indexOf(1);
      if (first < 0) { rows.push({ v: v, x: x, cost: 1, kind: 'same' }); return; }
      var lead = Math.min(31, first), trail = 63 - x.lastIndexOf(1);
      if (pLead >= 0 && lead >= pLead && trail >= pTrail) rows.push({ v: v, x: x, lead: pLead, trail: pTrail, cost: 2 + 64 - pLead - pTrail, kind: 'reuse', tl: lead, tt: trail });
      else { rows.push({ v: v, x: x, lead: lead, trail: trail, cost: 2 + 5 + 6 + 64 - lead - trail, kind: 'new' }); pLead = lead; pTrail = trail; }
    });
    return rows;
  }
  function fmtNum(v) { var s = String(v); return s.length > 12 ? v.toPrecision(8) : s; }

  DSA.viz('p36-gorilla', function (body, k) {
    css();
    var presets = {
      gauge: [12, 12, 12.5, 12.5, 13, 12.5, 12.5, 12],
      counter: [1000, 1001, 1002, 1003, 1005, 1006, 1008, 1009],
      cpu: [0.25, 0.25, 0.5, 0.25, 0.75, 0.5, 0.25, 0.25],
      noisy: [0.731, 0.264, 0.958, 0.112, 0.487, 0.603, 0.349, 0.876]
    };
    var vals = presets.gauge, sel = 2;
    var seg = k.seg([['gauge', 'Temperature'], ['counter', 'Counter'], ['cpu', 'CPU share'], ['noisy', 'Random']], 'gauge', function (v) { vals = presets[v]; inp.input.value = vals.join(' '); inp.bad(false); sel = 2; render(); }, { name: 'Series',
      help: 'Loads 8 readings. <b>Temperature</b> repeats or barely changes, so a repeated reading stores a single 0 bit, the others store only a few middle bits, and the series takes 104 bits instead of 512. <b>Random</b> shares almost no bits between neighbours, so the XOR is mostly 1s and Gorilla saves almost nothing.' });
    var inp = k.input({ label: 'Your values (2 to 8 numbers)', name: 'Your values', value: vals.join(' '), width: 260,
      help: 'Your own readings. A value equal to the one before costs 1 bit; a nearby value shares the sign, exponent and top of the mantissa, so its XOR has long runs of zeros that are not stored.', on: function (v) {
      var parts = String(v).split(/[\s,]+/).filter(Boolean), a = parts.map(Number);
      var ok = parts.length >= 2 && parts.length <= 8 && parts.every(function (p) { return /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(p); }) && a.every(isFinite);
      inp.bad(!ok);
      if (ok) { vals = a; seg.set(null); sel = Math.min(sel, a.length - 1); render(); }
    } });
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(inp));
    k.explain('Click a row', 'Selects that reading; the note spells out the bits written for it: a single 0 for the same value; otherwise 2 control bits and the middle bits of the XOR that are not zero, plus their position when the previous window does not fit.');
    var svg = k.s('svg', { viewBox: '0 0 440 400', role: 'img', 'aria-label': 'The 64 bits of each value XOR the previous one; leading and trailing zeros are not stored' });
    var mG = meter(k, 'Gorilla', 'var(--v-done)'), mP = meter(k, 'plain doubles', 'var(--v-bad)');
    var out = note(k);
    body.appendChild(k.stage(svg, k.h('div', { class: 'p36-meters' }, mG.el, mP.el)));
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'meaningful bits: written'], [null, 'zeros at either end: not written']]));

    var X0 = 12, BW = 6.5, ROWH = 46, TOP = 36;
    function render() {
      var rows = gorilla(vals);
      svg.setAttribute('viewBox', '0 0 440 ' + (TOP + rows.length * ROWH + 4));
      svg.textContent = '';
      var big = narrow() ? ' big' : '';
      [[0, 12, 'sign, exponent'], [12, 64, '52 fraction bits']].forEach(function (p, i) {
        var a = X0 + p[0] * BW + 1, b = X0 + p[1] * BW - 1;
        svg.appendChild(k.s('path', { d: 'M' + a + ',' + (TOP - 4) + ' V' + (TOP - 9) + ' H' + b + ' V' + (TOP - 4), style: { fill: 'none', stroke: 'var(--text-soft)', strokeWidth: '1.2' } }));
        svg.appendChild(k.s('text', { class: 'p36-txt' + big + (i ? ' p36-mid' : ''), x: i ? (a + b) / 2 : X0, y: TOP - 16, text: p[2] }));
      });
      rows.forEach(function (r, i) {
        var y = TOP + i * ROWH, g = k.s('g', { class: 'p36-row' + (i === sel ? ' on' : '') });
        g.appendChild(k.s('rect', { class: 'p36-sel', x: 2, y: y, width: 436, height: ROWH - 4, rx: 6 }));
        var label = i ? fmtNum(r.v) + ' XOR previous' : fmtNum(r.v) + ' stored whole';
        g.appendChild(k.s('text', { class: 'p36-txt ink' + big, x: X0, y: y + 16, text: label }));
        g.appendChild(k.s('text', { class: 'p36-txt ink' + big, x: 428, y: y + 16, 'text-anchor': 'end', text: r.cost + ' bit' + (r.cost === 1 ? '' : 's') }));
        var bitsArr = i ? r.x : r.raw;
        for (var j = 0; j < 64; j++) {
          var c;
          if (!i) c = bitsArr[j] ? 'r1' : 'r0';
          else if (r.kind === 'same') c = 'z';
          else c = j < r.lead || j > 63 - r.trail ? 'z' : (bitsArr[j] ? 'm1' : 'm0');
          g.appendChild(k.s('rect', { class: 'p36-bit ' + c, x: X0 + j * BW, y: y + 23, width: BW, height: 16 }));
        }
        g.addEventListener('click', function () { sel = i; render(); });
        svg.appendChild(g);
      });
      var total = rows.reduce(function (s, r) { return s + r.cost; }, 0), plain = 64 * rows.length;
      mG.set(total / plain * 100, total + ' bits', true);
      mP.set(100, plain + ' bits');
      var r = rows[sel], t;
      if (r.kind === 'first') t = 'The first value, ' + fmtNum(r.v) + ', has nothing to compare with, so all 64 bits are written. Click another row.';
      else if (r.kind === 'same') t = fmtNum(r.v) + ' equals the value before it, so the XOR is all zeros and Gorilla writes a single <b>0</b> bit.';
      else if (r.kind === 'reuse') t = fmtNum(r.v) + ' XOR ' + fmtNum(vals[sel - 1]) + ' has ' + r.tl + ' leading and ' + r.tt + ' trailing zeros. The changed bits fit inside the window the previous value described, so Gorilla writes control bits <b>10</b> and the ' + (64 - r.lead - r.trail) + ' bit' + (64 - r.lead - r.trail === 1 ? '' : 's') + ' of that window: <b>' + r.cost + ' bits</b> in total.';
      else t = fmtNum(r.v) + ' XOR ' + fmtNum(vals[sel - 1]) + ' has ' + r.lead + ' leading and ' + r.trail + ' trailing zeros. Gorilla writes control bits <b>11</b>, the leading-zero count in 5 bits, the length of the meaningful part in 6 bits, then ' + (64 - r.lead - r.trail === 1 ? 'that 1 bit' : 'those ' + (64 - r.lead - r.trail) + ' bits') + ': <b>' + r.cost + ' bits</b>. Later values can reuse this window.';
      out.firstChild.innerHTML = t + ' The whole series: <b>' + total + ' bits</b> against ' + plain + ' for plain doubles (' + (total / rows.length).toFixed(1) + ' bits per value).';
    }
    render();
  });
})();
