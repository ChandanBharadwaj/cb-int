/* Widgets for pages/33-search-engines.html
   p33-analyze    text -> tokens -> lower case -> stop words -> stems, one row per token
   p33-index      edit four documents, watch the inverted index, run AND / OR / phrase queries
   p33-intersect  two-pointer intersection, plain or with skip pointers, comparisons counted
   p33-vbyte      delta + variable-byte encoding of a postings list the reader types
   p33-bm25       k1 and b sliders, saturation chart, per-document score breakdown
   p33-segments   indexing buffer, refresh, delete markers and merges                        */
(function () {
  'use strict';

  var STOP = {};
  ('a an and are as at be but by for if in into is it no not of on or that the their then there these they this to was were will with')
    .split(' ').forEach(function (w) { STOP[w] = 1; });

  function ends(w, s) { return w.slice(-s.length) === s; }
  function undouble(w) {
    var n = w.length;
    return n > 2 && w[n - 1] === w[n - 2] && 'lsz'.indexOf(w[n - 1]) < 0 ? w.slice(0, n - 1) : w;
  }
  /* The same small stemmer as code/33-search-engines/InvertedIndex.java */
  function stem(w) {
    if (ends(w, "'s")) w = w.slice(0, -2);
    w = w.replace(/'/g, '');
    var n = w.length;
    if (n > 4 && ends(w, 'ies')) return w.slice(0, n - 3) + 'y';
    if (n > 6 && ends(w, 'ing')) return undouble(w.slice(0, n - 3));
    if (n > 4 && (ends(w, 'sses') || ends(w, 'xes') || ends(w, 'ches') || ends(w, 'shes'))) return w.slice(0, n - 2);
    if (n > 3 && ends(w, 's') && !ends(w, 'ss') && !ends(w, 'us') && !ends(w, 'is')) return w.slice(0, n - 1);
    return w;
  }
  /* [{ raw, low, stop, term, pos }] ; term is null for a stop word, positions keep their gaps */
  function analyze(text, o) {
    o = o || {};
    var out = [], re = /[A-Za-z0-9']+/g, m;
    while ((m = re.exec(String(text)))) {
      var raw = m[0], low = raw.toLowerCase();
      if (!/[a-z0-9]/.test(low)) continue;
      var stop = o.stop !== false && STOP[low] === 1;
      var term = stop ? null : (o.stem === false ? low.replace(/'/g, '') : stem(low));
      if (term === '') continue;
      out.push({ raw: raw, low: low, stop: stop, term: term, pos: out.length });
    }
    return out;
  }
  function intersect(a, b) {
    var out = [], i = 0, j = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { out.push(a[i]); i++; j++; } else if (a[i] < b[j]) i++; else j++; }
    return out;
  }
  function fix(v, d) { return v.toFixed(d == null ? 2 : d); }

  function css() {
    if (document.getElementById('p33-style')) return;
    var st = document.createElement('style');
    st.id = 'p33-style';
    st.textContent = [
      '.p33-chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center}',
      '.p33-chip{display:inline-flex;align-items:baseline;gap:4px;font:600 .8rem var(--mono);padding:3px 8px;border-radius:8px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.5px solid var(--l,var(--v-idle-line));transition:background .3s,border-color .3s,color .3s,opacity .3s;max-width:100%;overflow-wrap:anywhere}',
      '.p33-chip small{font:500 .68rem var(--mono);opacity:.75}',
      '.p33-chip.gone{text-decoration:line-through;opacity:.45}',
      '.p33-chip.plain{background:transparent;border-color:transparent;color:var(--text-soft);padding-left:0;padding-right:0}',
      '.p33-tbl{border-collapse:collapse;width:100%;font-size:.82rem}',
      '.p33-tbl th{font:750 .66rem var(--sans);text-transform:uppercase;letter-spacing:.06em;color:var(--text-soft);text-align:left;padding:4px 6px 6px}',
      '.p33-tbl td{padding:4px 6px;border-top:1px solid var(--border);vertical-align:middle}',
      '.p33-tbl td.n{font:600 .8rem var(--mono);color:var(--text-soft);white-space:nowrap}',
      '.p33-tight .p33-chip{white-space:nowrap;font-size:.74rem;padding:2px 6px}',
      '.p33-tight td,.p33-tight th{padding-left:3px;padding-right:3px}',
      '.p33-panel{background:var(--v-stage);border:1px solid var(--border);border-radius:14px;padding:12px;min-width:0}',
      '.p33-doc{display:flex;gap:8px;align-items:flex-start;padding:7px 8px;border:1.5px solid var(--border);border-radius:10px;margin-bottom:6px;background:var(--bg-card);transition:border-color .3s}',
      '.p33-doc.hit{border-color:var(--v-done)}',
      '.p33-doc.miss{opacity:.55}',
      '.p33-id{flex:0 0 auto;min-width:24px;height:24px;border-radius:7px;background:var(--bg-inset);color:var(--text);font:700 .78rem var(--mono);display:inline-flex;align-items:center;justify-content:center}',
      '.p33-doc.hit .p33-id{background:var(--v-done);color:var(--v-done-ink)}',
      '.p33-term{font:700 .82rem var(--mono);color:var(--text);white-space:nowrap}',
      '.p33-term.on{color:var(--accent-ink)}',
      '.p33-bytes{display:flex;flex-wrap:wrap;gap:6px}',
      '.p33-byte{display:inline-flex;border-radius:6px;overflow:hidden;border:1.5px solid var(--v-idle-line)}',
      '.p33-byte i{font:600 .72rem var(--mono);font-style:normal;width:13px;text-align:center;padding:3px 0;background:var(--v-idle);color:var(--v-idle-ink)}',
      '.p33-byte i.flag{background:var(--v-compare);color:var(--v-compare-ink)}',
      '.p33-byte i.pad{opacity:.45}',
      '.p33-rank{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:7px 0;border-top:1px solid var(--border);font-size:.82rem}',
      '.p33-rank:first-child{border-top:0}',
      '.p33-rank .t{color:var(--text);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.p33-rank .b{font:500 .74rem var(--mono);color:var(--text-soft);overflow-wrap:anywhere}',
      '.p33-rank .b b{color:var(--text)}',
      '.p33-flash{animation:p33flash .8s ease-out}',
      '@keyframes p33flash{0%{background:var(--v-compare)}100%{background:transparent}}',
      '@media (prefers-reduced-motion: reduce){.p33-flash{animation:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function chip(k, text, state, small) {
    return k.h('span', { class: 'p33-chip' + (state ? ' ' + state.split(' ').map(function (s) { return s === 'gone' || s === 'plain' ? s : 's-' + s; }).join(' ') : '') }, text, small != null ? k.h('small', { text: small }) : null);
  }

  /* ------------------------------------------------------------------
     1. Analysis: one row per token, one column per stage
     ------------------------------------------------------------------ */
  DSA.viz('p33-analyze', function (body, k) {
    css();
    var holder = k.h('div', { style: { overflowX: 'auto' } });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var terms = k.h('div', { class: 'p33-chips' });
    function render(text) {
      var toks = analyze(text).slice(0, 10);
      holder.textContent = '';
      var tb = k.h('table', { class: 'p33-tbl p33-tight' }, k.h('tr', ['pos', '1 split', '2 lower', '3 stop?', '4 stem'].map(function (t) { return k.h('th', { text: t }); })));
      var lowered = 0, stopped = 0, stemmed = 0;
      toks.forEach(function (t) {
        var changedLow = t.raw !== t.low, st = t.stop ? null : stem(t.low), changedStem = !t.stop && st !== t.low;
        if (changedLow) lowered++; if (t.stop) stopped++; if (changedStem) stemmed++;
        tb.appendChild(k.h('tr',
          k.h('td', { class: 'n', text: t.pos }),
          k.h('td', chip(k, t.raw, 'plain')),
          k.h('td', chip(k, t.low, changedLow ? 'compare' : null)),
          k.h('td', t.stop ? chip(k, 'drop', 'bad') : chip(k, 'keep', 'plain')),
          k.h('td', t.stop ? chip(k, t.low, 'gone') : chip(k, st, changedStem ? 'active' : 'done'))));
      });
      holder.appendChild(tb);
      terms.textContent = '';
      var kept = toks.filter(function (t) { return !t.stop; });
      kept.forEach(function (t) { terms.appendChild(chip(k, t.term, 'done', '@' + t.pos)); });
      if (!toks.length) { out.firstChild.innerHTML = 'Nothing to index: the text has no letters or digits.'; return; }
      out.firstChild.innerHTML = toks.length + ' tokens came out of the splitter. Lower-casing changed <b>' + lowered + '</b>, the stop list removed <b>' + stopped +
        '</b>, and stemming shortened <b>' + stemmed + '</b>. ' + (kept.length ? 'The index stores <b>' + kept.length + '</b> terms. Each keeps its original position, so a removed word leaves a gap.' : 'Every token was a stop word, so this text adds nothing to the index.');
    }
    var field = k.input({ label: 'text to analyse (up to 10 words)', name: 'Text to analyse', value: "The Runner's SHOES were running fast", width: 280, on: function (v) { field.bad(!analyze(v).length); render(v); },
      help: 'Your own sentence; each word becomes one row. Type <code>glasses in cities</code>: <code>in</code> is dropped as a stop word, and the stemmer turns <code>glasses</code> into <code>glass</code> and <code>cities</code> into <code>city</code>, because it removes fixed endings.' });
    field.input.maxLength = 90;
    body.appendChild(k.tools(field));
    body.appendChild(k.stage(holder));
    body.appendChild(k.label('What the index stores: term @ position'));
    body.appendChild(terms);
    body.appendChild(out);
    body.appendChild(k.legend([['compare', 'changed by lower-casing'], ['bad', 'stop word, dropped'], ['active', 'changed by the stemmer'], ['done', 'final term']]));
    render(field.input.value);
  });

  /* ------------------------------------------------------------------
     2. Index builder + boolean / phrase queries
     ------------------------------------------------------------------ */
  DSA.viz('p33-index', function (body, k) {
    css();
    var docs = ['Red running shoes for men', 'Running shorts, red and blue', 'Blue trail running shoes', "The runner's guide to shoes"];
    var query = 'running shoes', mode = 'and', sameAnalysis = true, prevTerms = {};
    var docsEl = k.h('div', { class: 'p33-panel' }), ixEl = k.h('div', { class: 'p33-panel' });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var vars = k.vars();

    function build() {
      var ix = {}, toks = docs.map(function (d) { return analyze(d).slice(0, 9); });
      toks.forEach(function (ts, d) {
        ts.forEach(function (t) { if (t.term == null) return; (ix[t.term] = ix[t.term] || {}); (ix[t.term][d + 1] = ix[t.term][d + 1] || []).push(t.pos); });
      });
      return { ix: ix, toks: toks };
    }
    function ids(ix, term) { return ix[term] ? Object.keys(ix[term]).map(Number) : []; }
    function list(a) { return a.length ? a.join(', ') : 'none'; }

    function run(ix) {
      /* q: [{ term or null, typed }] */
      var q = sameAnalysis ? analyze(query) : (String(query).match(/[A-Za-z0-9']+/g) || []).map(function (w, i) { return { raw: w, term: w, pos: i }; });
      var terms = q.filter(function (t) { return t.term != null; });
      var uniq = []; terms.forEach(function (t) { if (uniq.indexOf(t.term) < 0) uniq.push(t.term); });
      if (!uniq.length) return { terms: [], hits: null, note: q.length ? 'Every word of the query is a stop word, so there is nothing to look up.' : 'Type a query. Each word is analysed, then looked up in the term column on the right.' };
      var lists = uniq.map(function (t) { return ids(ix, t); });
      var said = uniq.map(function (t, i) { return '<b>' + k.esc(t) + '</b> → ' + (lists[i].length ? 'docs ' + lists[i].join(', ') : 'not in the dictionary'); }).join('. ') + '. ';
      var pre = sameAnalysis ? '' : 'The query was not analysed, so the index is asked for the words exactly as typed. ';
      var hits, note;
      if (mode === 'or') {
        var seen = {}; lists.forEach(function (l) { l.forEach(function (d) { seen[d] = 1; }); });
        hits = Object.keys(seen).map(Number).sort(function (a, b) { return a - b; });
        note = pre + said + 'OR keeps every id that appears in at least one list: <b>' + list(hits) + '</b>.';
      } else {
        hits = lists.slice().sort(function (a, b) { return a.length - b.length; }).reduce(function (acc, l, i) { return i === 0 ? l : intersect(acc, l); }, []);
        if (mode === 'and') note = pre + said + (uniq.length === 1 ? 'One term, so its postings list is the answer: <b>' + list(hits) + '</b>.' : 'AND keeps only ids that appear in every list: <b>' + list(hits) + '</b>.');
        else {
          var first = terms[0], why = [], cand = hits;
          hits = cand.filter(function (d) {
            var ok = ix[first.term][d].some(function (start) {
              return terms.every(function (t) { return ix[t.term][d].indexOf(start + t.pos - first.pos) >= 0; });
            });
            why.push('doc ' + d + ': ' + terms.map(function (t) { return k.esc(t.term) + ' at ' + ix[t.term][d].join(','); }).join(', ') + (ok ? ' ✓' : ' ✗'));
            return ok;
          });
          var gaps = terms.map(function (t) { return t.pos - first.pos; });
          note = pre + said + (cand.length ? 'Docs with all the terms: ' + cand.join(', ') + '. A phrase also needs the positions to line up (offsets ' + gaps.join(', ') + ' from the first term). ' + why.join('; ') + '. Phrase matches: <b>' + list(hits) + '</b>.'
            : 'No document has all the terms, so no positions need checking. Phrase matches: <b>none</b>.');
        }
      }
      return { terms: uniq, hits: hits, lists: lists, note: note };
    }

    function render() {
      var b = build(), r = run(b.ix), hit = {}, qt = {};
      (r.hits || []).forEach(function (d) { hit[d] = 1; });
      r.terms.forEach(function (t) { qt[t] = 1; });
      docsEl.textContent = ''; ixEl.textContent = '';
      docsEl.appendChild(k.label('Documents after analysis'));
      b.toks.forEach(function (ts, d) {
        var row = k.h('div', { class: 'p33-chips' });
        ts.forEach(function (t) { row.appendChild(t.stop ? chip(k, t.low, 'gone') : chip(k, t.term, qt[t.term] ? (hit[d + 1] ? 'done' : 'compare') : null)); });
        if (!ts.length) row.appendChild(chip(k, 'empty document', 'plain'));
        docsEl.appendChild(k.h('div', { class: 'p33-doc' + (r.hits ? (hit[d + 1] ? ' hit' : ' miss') : '') }, k.h('span', { class: 'p33-id', text: d + 1 }), row));
      });
      ixEl.appendChild(k.label('Inverted index: term → doc id (small: positions)'));
      var names = Object.keys(b.ix).sort();
      var tb = k.h('table', { class: 'p33-tbl' });
      names.forEach(function (t) {
        var row = k.h('div', { class: 'p33-chips' });
        Object.keys(b.ix[t]).forEach(function (d) { row.appendChild(chip(k, d, qt[t] ? (hit[d] ? 'done' : 'compare') : null, b.ix[t][d].join(','))); });
        var tr = k.h('tr', k.h('td', { class: 'p33-term' + (qt[t] ? ' on' : ''), text: t }), k.h('td', row));
        if (!prevTerms[t] && Object.keys(prevTerms).length && !k.reduced) tr.firstChild.classList.add('p33-flash');
        tb.appendChild(tr);
      });
      if (!names.length) ixEl.appendChild(k.h('p', { class: 'muted small', text: 'The index is empty. Type some words into a document.' }));
      ixEl.appendChild(tb);
      prevTerms = {}; names.forEach(function (t) { prevTerms[t] = 1; });
      var postings = names.reduce(function (s, t) { return s + Object.keys(b.ix[t]).length; }, 0);
      vars.set({ 'distinct terms': names.length, 'postings': postings, 'matching docs': r.hits ? r.hits.length + ' of ' + docs.length : '-' });
      out.firstChild.innerHTML = r.note;
    }

    var fields = docs.map(function (d, i) {
      var f = k.input({ label: 'doc ' + (i + 1), value: d, width: 230, on: function (v) { docs[i] = v.slice(0, 70); render(); } });
      f.input.maxLength = 70;
      return f;
    });
    var docRow = k.tools.apply(null, fields);
    k.explain('Documents 1 to 4', 'The four texts being indexed. Add a word to one and its term appears in the index on the right (flashing), with that doc id in its postings list. Remove the last use of a word and the term leaves the dictionary, because the index is rebuilt from the analysed documents.', docRow);
    body.appendChild(docRow);
    var qf = k.input({ label: 'query', name: 'Query', value: query, width: 170, on: function (v) { query = v.slice(0, 60); render(); },
      help: 'The words to look up. Each word is analysed, then found in the term column, and only those postings lists are read: the "matching docs" chip changes without any document being scanned.' });
    qf.input.maxLength = 60;
    qf.input.addEventListener('input', function () { query = qf.input.value; render(); });
    body.appendChild(k.tools(qf,
      k.seg([['and', 'AND'], ['or', 'OR'], ['phrase', '"phrase"']], mode, function (v) { mode = v; render(); }, { name: 'AND / OR / "phrase"',
        help: '<b>AND</b> keeps doc ids found in every query term\'s list (an intersection). <b>OR</b> keeps ids found in any list (a union), so it returns more. <b>"phrase"</b> starts from the AND result and also checks the stored positions: on <code>red shoes</code> AND finds doc 1, but the phrase finds nothing, because <code>running</code> sits between the two words.' }),
      k.seg([[true, 'analyse the query'], [false, 'query as typed']], sameAnalysis, function (v) { sameAnalysis = v; render(); }, { name: 'Query analysis',
        help: 'Whether the query goes through the same analysis as the documents. With <b>query as typed</b>, <code>Running Shoes</code> finds nothing, because the dictionary only holds the analysed terms <code>run</code> and <code>shoe</code>, and no error tells you so.' })));
    body.appendChild(k.row(docsEl, ixEl));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['compare', 'query term, postings read'], ['done', 'in the result'], ['', 'not touched by this query']]));
    render();
  });

  /* ------------------------------------------------------------------
     3. Intersection: plain two-pointer walk against skip pointers
     ------------------------------------------------------------------ */
  DSA.viz('p33-intersect', function (body, k) {
    var S = 4, PER = 8, PITCH = 45, nA = 2, nB = 32, seed = 5, algo = 'skip', A = [], B = [];
    var svg = k.s('svg', { viewBox: '0 0 380 200', role: 'img', 'aria-label': 'two postings lists being intersected' });
    var vars = k.vars();

    function gen() {
      var rnd = k.rng(seed * 7919 + nA * 31 + nB), id = 0, i;
      B = [];
      for (i = 0; i < nB; i++) { id += 1 + Math.floor(rnd() * 3); B.push(id); }
      var set = {};
      for (i = 0; i < nA; i++) {
        var at = Math.min(nB - 1, Math.floor((i + 0.2 + rnd() * 0.7) * nB / nA));
        var v = B[at];
        if (rnd() < 0.45 && B.indexOf(v + 1) < 0) v = v + 1;      /* sometimes an id B does not hold */
        set[v] = 1;
      }
      A = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    }
    function hasSkip(j) { return j % S === 0 && j + S < B.length; }

    function build(withSkips) {
      var f = [], i = 0, j = 0, cmp = 0, out = [], jumped = {}, read = {};
      function snap(note, extra) {
        var fr = { i: i, j: j, cmp: cmp, out: out.slice(), jumped: k.clone(jumped), read: k.clone(read), note: note };
        if (extra) Object.keys(extra).forEach(function (key) { fr[key] = extra[key]; });
        f.push(fr);
      }
      snap('Both lists are sorted by document id. Pointer <b>i</b> walks the short list A, pointer <b>j</b> walks the long list B. ' + (withSkips ? 'Every 4th entry of B also stores the id that sits 4 entries ahead.' : 'This run uses no skip pointers.'));
      while (i < A.length && j < B.length) {
        cmp++; read[j] = 1;
        if (A[i] === B[j]) {
          out.push(A[i]);
          snap('Compare ' + A[i] + ' with ' + B[j] + ': equal. Document <b>' + A[i] + '</b> holds both terms, so it goes into the result. Move both pointers.', { match: true });
          i++; j++;
        } else if (A[i] < B[j]) {
          snap('Compare ' + A[i] + ' with ' + B[j] + ': ' + A[i] + ' is smaller, and everything later in B is bigger still. ' + A[i] + ' cannot be in B. Move <b>i</b>.');
          i++;
        } else {
          var did = false;
          if (withSkips) {
            while (hasSkip(j)) {
              cmp++;
              var tgt = B[j + S];
              if (tgt > A[i]) { snap('Compare ' + A[i] + ' with ' + B[j] + ': B is behind. Peek at the skip pointer: it leads to ' + tgt + ', which is past ' + A[i] + '. A jump could miss a match, so do not take it.', { peek: j, peekOk: false }); break; }
              snap('Compare ' + A[i] + ' with ' + B[j] + ': B is behind. Peek at the skip pointer: it leads to ' + tgt + ', which is not past ' + A[i] + '. The ' + (S - 1) + ' ids in between are all smaller than ' + tgt + ', so none can equal ' + A[i] + '. <b>Jump.</b>', { peek: j, peekOk: true });
              for (var x = j + 1; x < j + S; x++) jumped[x] = 1;
              j += S; did = true; read[j] = 1;
            }
          }
          if (!did) {
            if (!withSkips || !hasSkip(j)) snap('Compare ' + A[i] + ' with ' + B[j] + ': ' + B[j] + ' is smaller, so it cannot match anything left in A. Move <b>j</b> one step.');
            j++;
          }
        }
      }
      snap('One list is used up, so no more matches are possible. Result: <b>' + (out.length ? out.join(', ') : 'empty') + '</b>, found with <b>' + cmp + '</b> comparisons' + (withSkips ? ' and ' + Object.keys(jumped).length + ' ids of B never read.' : '.'), { fin: true });
      return f;
    }

    function cell(x, y, v, st) {
      return k.s('g', { class: 'g-node' + (st ? ' ' + st.split(' ').map(function (s) { return 's-' + s; }).join(' ') : '') },
        k.s('rect', { x: x, y: y, width: 43, height: 28, rx: 7 }), k.s('text', { x: x + 21.5, y: y + 14, style: { fontSize: '15px' }, text: v }));
    }
    function draw(fr) {
      svg.textContent = '';
      var rows = Math.ceil(B.length / PER), H = 82 + rows * 66 + 30;
      svg.setAttribute('viewBox', '0 0 380 ' + H);
      var inOut = {}; fr.out.forEach(function (v) { inOut[v] = 1; });
      svg.appendChild(k.s('text', { x: 10, y: 14, class: 'g-wt', style: { textAnchor: 'start', fontSize: '13px' }, text: 'A: a rare term, ' + A.length + ' documents' }));
      A.forEach(function (v, n) {
        var st = inOut[v] ? 'done' : n === fr.i && !fr.fin ? 'active' : n < fr.i ? 'dim' : null;
        svg.appendChild(cell(10 + n * PITCH, 24, v, st));
        if (n === fr.i && !fr.fin) svg.appendChild(k.s('text', { x: 10 + n * PITCH + 21.5, y: 64, class: 'g-wt', style: { fontSize: '14px', fill: 'var(--v-active)' }, text: '▲ i' }));
      });
      svg.appendChild(k.s('text', { x: 10, y: 90, class: 'g-wt', style: { textAnchor: 'start', fontSize: '13px' }, text: 'B: a common term, ' + B.length + ' documents' }));
      B.forEach(function (v, n) {
        var r = Math.floor(n / PER), c = n % PER, x = 10 + c * PITCH, y = 124 + r * 66;
        var st = inOut[v] ? 'done' : fr.jumped[n] ? 'dim' : n === fr.j && !fr.fin ? 'compare' : (n < fr.j && fr.read[n]) ? 'frontier' : n < fr.j ? 'dim' : null;
        if (algo === 'skip' && hasSkip(n)) {
          var on = fr.peek === n;
          svg.appendChild(k.s('path', { class: 'g-edge' + (on ? (fr.peekOk ? ' s-done' : ' s-bad') : ''), d: 'M' + (x + 4) + ',' + (y - 4) + ' v-5 h' + (S * PITCH - 10) + ' v5' }));
          svg.appendChild(k.s('text', { x: x + 8, y: y - 18, class: 'g-wt', style: { textAnchor: 'start', fontSize: '13px', fill: on ? 'var(--text)' : null }, text: 'skip to ' + B[n + S] }));
        }
        svg.appendChild(cell(x, y, v, st));
        if (n === fr.j && !fr.fin) svg.appendChild(k.s('text', { x: x + 21.5, y: y + 37, class: 'g-wt', style: { fontSize: '14px', fill: 'var(--text)' }, text: '▲ j' }));
      });
      svg.appendChild(k.s('text', { x: 10, y: H - 12, class: 'g-wt', style: { textAnchor: 'start', fontSize: '14px', fill: 'var(--text)' }, text: 'result: ' + (fr.out.length ? fr.out.join(', ') : '(nothing yet)') }));
      vars.set({ 'comparisons so far': fr.cmp, 'whole run, plain walk': totals.plain, 'whole run, with skips': totals.skip });
    }
    var totals = { plain: 0, skip: 0 }, player;
    function reset() {
      gen();
      var fp = build(false), fs = build(true);
      totals = { plain: fp[fp.length - 1].cmp, skip: fs[fs.length - 1].cmp };
      var fr = algo === 'skip' ? fs : fp;
      if (player) player.set(fr);
      return fr;
    }
    body.appendChild(k.tools(
      k.seg([['plain', 'plain walk'], ['skip', 'with skip pointers']], algo, function (v) { algo = v; reset(); }, { name: 'Method',
        help: 'How pointer <b>j</b> moves through the long list B. The <b>plain walk</b> reads B one id at a time. <b>With skip pointers</b> it peeks 4 entries ahead and jumps when that id is still not past the one it wants, so the dimmed ids of B are never read and the comparison count drops.' }),
      k.slider({ label: 'ids in A', name: 'Ids in A', min: 1, max: 8, value: nA, width: 110, on: function (v) { nA = v; reset(); },
        help: 'How many documents hold the rare term; B always holds 32. At 1 or 2 the skips save about a third of the comparisons. Raise it and the totals meet, and at 7 or 8 skips cost more, because the wanted ids sit close together in B, so few jumps are possible and every peek is one more comparison.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'current id of A'], ['compare', 'current id of B'], ['frontier', 'read and passed'], ['done', 'in both lists'], ['dim', 'never compared']]));
    player = k.player({ frames: reset(), draw: draw, interval: 1300 });
  });

  /* ------------------------------------------------------------------
     4. Delta + variable-byte encoding
     ------------------------------------------------------------------ */
  DSA.viz('p33-vbyte', function (body, k) {
    css();
    var ids = [3, 7, 130, 131, 300, 16700], gaps = true;
    var holder = k.h('div', { style: { overflowX: 'auto' } });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function vbytes(v) { var bs = []; while (v >= 128) { bs.push((v & 127) | 128); v = Math.floor(v / 128); } bs.push(v); return bs; }
    function byteEl(b, lastOfNumber, value) {
      var bits = ('00000000' + b.toString(2)).slice(-8), el = k.h('span', { class: 'p33-byte', title: 'byte value ' + b });
      for (var i = 0; i < 8; i++) el.appendChild(k.h('i', { class: i === 0 ? 'flag' : '', text: bits[i] }));
      return el;
    }
    function render() {
      holder.textContent = '';
      var tb = k.h('table', { class: 'p33-tbl' }, k.h('tr', ['doc id', gaps ? 'gap stored' : 'stored', 'bytes written'].map(function (t) { return k.h('th', { text: t }); })));
      var prev = 0, total = 0, biggest = null;
      ids.forEach(function (id) {
        var v = gaps ? id - prev : id, bs = vbytes(v), row = k.h('div', { class: 'p33-bytes' });
        prev = id; total += bs.length;
        bs.forEach(function (b) { row.appendChild(byteEl(b)); });
        if (!biggest || bs.length > biggest.bs.length) biggest = { v: v, bs: bs };
        tb.appendChild(k.h('tr', k.h('td', { class: 'n', text: id }), k.h('td', { class: 'n', text: (gaps ? '+' : '') + v }), k.h('td', row)));
      });
      holder.appendChild(tb);
      var raw = ids.length * 4;
      vars.set({ 'as int[] (4 bytes each)': raw + ' bytes', 'variable-byte': total + ' bytes', 'bits per doc id': fix(total * 8 / ids.length, 1), 'saved': Math.round((1 - total / raw) * 100) + '%' });
      var groups = biggest.bs.map(function (b) { return ('0000000' + (b & 127).toString(2)).slice(-7); });
      out.firstChild.innerHTML = (gaps ? 'Each row stores the distance from the previous id, not the id. ' : 'Each row stores the full id, so the numbers grow down the list and need more bytes. ') +
        'Take <b>' + biggest.v + '</b>: ' + (biggest.bs.length === 1 ? 'it is below 128, so it fits in the 7 data bits of one byte, and the yellow flag bit is 0 (no byte follows).'
          : 'it needs ' + biggest.bs.length + ' groups of 7 bits. They are written lowest group first: ' + groups.join(', ') + '. The yellow flag bit is 1 on every byte except the last, which tells the reader where the number ends.');
    }
    var field = k.input({ label: 'sorted doc ids (1 to 8 numbers, each bigger than the last)', name: 'Sorted doc ids', value: ids.join(' '), width: 300,
      help: 'Your own postings list. Ids that sit close together give small gaps, and a gap below 128 fits in one byte, so the "variable-byte" chip falls; ids far apart give big gaps that need 3 or 4 bytes each.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 200000000, minLen: 1, maxLen: 8 });
      var ok = !!a && a.every(function (x, i) { return i === 0 || x > a[i - 1]; });
      field.bad(!ok);
      if (ok) { ids = a; render(); } else out.firstChild.innerHTML = 'That is not a valid postings list. Type 1 to 8 whole numbers from 0 to 200,000,000, in increasing order with no repeats. The last valid list is still shown.';
    } });
    var gapSeg = k.seg([[true, 'store gaps'], [false, 'store full ids']], gaps, function (v) { gaps = v; render(); }, { name: 'Store gaps / full ids',
        help: 'What each row writes. <b>Full ids</b> grow down the list, so large ids take 3 or 4 bytes each. <b>Gaps</b> store the distance from the previous id, which stays small when ids are close, so most rows shrink to 1 byte. The list is sorted, which is why every gap is positive.' });
    var presets = k.h('span', { style: { display: 'contents' } },
      k.button('Common term', function () { ids = [1000001, 1000002, 1000004, 1000005, 1000009, 1000010, 1000012, 1000013]; field.input.value = ids.join(' '); field.bad(false); render(); }),
      k.button('Rare term', function () { ids = [912, 40551, 2300977, 2350004, 2400321]; field.input.value = ids.join(' '); field.bad(false); render(); }));
    k.explain('Common term / Rare term', 'Two ready-made lists. <b>Common term</b>: 8 ids just above one million, a few apart, so gaps save most of the space (3 bytes each as full ids, 1 byte each as gaps). <b>Rare term</b>: 5 ids tens of thousands to millions apart, so most gaps still need 3 or 4 bytes: 15 bytes as gaps against 17 as full ids (and 20 as a plain int[]). Little is saved, and that matters little, because a rare term\'s list is short.', presets);
    body.appendChild(k.tools(field, gapSeg, presets));
    body.appendChild(k.stage(holder));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['compare', 'flag bit: 1 = another byte follows'], ['', '7 data bits']]));
    render();
  });

  /* ------------------------------------------------------------------
     5. BM25 explorer
     ------------------------------------------------------------------ */
  DSA.viz('p33-bm25', function (body, k) {
    css();
    var DOCS = ['Red running shoes', 'Trail running shoes, road running shoes, running socks', 'Shoes shoes shoes! Cheap shoes, buy shoes',
      'Black leather shoes', 'Complete guide: choosing running shoes, fit, cushioning, weight, price, durability, care', 'Red wine glasses'];
    var k1 = 1.2, b = 0.75, query = 'red running shoes';
    var toks = DOCS.map(function (d) { return analyze(d).filter(function (t) { return t.term != null; }).map(function (t) { return t.term; }); });
    var avg = toks.reduce(function (s, t) { return s + t.length; }, 0) / toks.length;
    function tf(term, d) { return toks[d].filter(function (t) { return t === term; }).length; }
    function df(term) { return toks.filter(function (t) { return t.indexOf(term) >= 0; }).length; }
    function idf(term) { var n = df(term); return Math.log(1 + (DOCS.length - n + 0.5) / (n + 0.5)); }
    function part(f, rel) { return f === 0 ? 0 : f * (k1 + 1) / (f + k1 * (1 - b + b * rel)); }

    var svg = k.s('svg', { viewBox: '0 0 340 232', role: 'img', 'aria-label': 'score against term frequency' });
    var rank = k.h('div', { class: 'p33-panel' });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var X0 = 26, X1 = 268, Y0 = 190, Y1 = 12, TMAX = 10, YMAX = 4.2;
    function px(t) { return X0 + (X1 - X0) * t / TMAX; }
    function py(v) { return Y0 - (Y0 - Y1) * Math.min(v, YMAX) / YMAX; }

    function chart() {
      svg.textContent = '';
      var t, v;
      for (v = 0; v <= 4; v++) {
        svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: py(v), y2: py(v), stroke: 'var(--border)', 'stroke-width': 1 }));
        svg.appendChild(k.s('text', { x: X0 - 8, y: py(v), class: 'g-wt', style: { textAnchor: 'end', fontSize: '12px' }, text: v }));
      }
      for (t = 0; t <= TMAX; t += 2) svg.appendChild(k.s('text', { x: px(t), y: Y0 + 14, class: 'g-wt', style: { fontSize: '12px' }, text: t }));
      svg.appendChild(k.s('text', { x: (X0 + X1) / 2, y: 222, class: 'g-wt', style: { fontSize: '12px' }, text: 'times the term is in the document (tf)' }));
      /* raw tf, for contrast */
      svg.appendChild(k.s('path', { d: 'M' + px(0) + ',' + py(0) + ' L' + px(YMAX) + ',' + py(YMAX), fill: 'none', stroke: 'var(--text-soft)', 'stroke-width': 1.6, 'stroke-dasharray': '3 4' }));
      svg.appendChild(k.s('text', { x: px(YMAX) + 6, y: py(YMAX) + 8, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px' }, text: 'plain tf' }));
      /* ceiling */
      var ceil = k1 + 1;
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: py(ceil), y2: py(ceil), stroke: 'var(--v-compare)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));
      svg.appendChild(k.s('text', { x: X1 + 4, y: py(ceil), class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px', fill: 'var(--text)' }, text: 'limit ' + fix(ceil, 1) }));
      var curves = [[2, 'var(--v-bad)', 'long'], [1, 'var(--accent)', 'average'], [0.5, 'var(--v-done)', 'short']], ends = [];
      curves.forEach(function (c) {
        var d = '';
        for (t = 0; t <= TMAX; t += 0.25) d += (t ? ' L' : 'M') + px(t).toFixed(1) + ',' + py(part(t, c[0])).toFixed(1);
        svg.appendChild(k.s('path', { d: d, fill: 'none', stroke: c[1], 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
        ends.push({ y: py(part(TMAX, c[0])), c: c });
      });
      /* keep the three end labels apart */
      ends.sort(function (a, z) { return a.y - z.y; });
      var floorY = py(ceil) + 14;
      ends.forEach(function (e, i) { e.ly = Math.max(e.y, i ? ends[i - 1].ly + 13 : floorY); });
      ends.forEach(function (e) { svg.appendChild(k.s('text', { x: X1 + 4, y: e.ly, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px', fill: e.c[1] }, text: e.c[2] })); });
      svg.appendChild(k.s('line', { x1: X0, x2: X0, y1: Y0, y2: Y1, stroke: 'var(--svg-stroke)', 'stroke-width': 1.4 }));
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, stroke: 'var(--svg-stroke)', 'stroke-width': 1.4 }));
    }
    function ranking() {
      rank.textContent = '';
      var q = [];
      analyze(query).forEach(function (t) { if (t.term != null && q.indexOf(t.term) < 0 && q.length < 4) q.push(t.term); });
      rank.appendChild(k.label('Ranking of the six sample titles'));
      if (!q.length) { rank.appendChild(k.h('p', { class: 'muted small', text: 'Type a query to score the documents.' })); out.firstChild.innerHTML = 'The chart shows the term-frequency part of the score only. Type a query to see whole scores.'; return; }
      var rows = DOCS.map(function (text, d) {
        var parts = q.map(function (t) { return { t: t, f: tf(t, d), s: idf(t) * part(tf(t, d), toks[d].length / avg) }; });
        return { d: d, text: text, parts: parts, score: parts.reduce(function (s, p) { return s + p.s; }, 0) };
      }).sort(function (x, y) { return y.score - x.score || x.d - y.d; });
      var top = Math.max(rows[0].score, 0.0001), matched = rows.filter(function (r) { return r.score > 0; });
      rows.forEach(function (r, n) {
        var bd = r.score > 0 ? r.parts.filter(function (p) { return p.f > 0; }).map(function (p) { return k.esc(p.t) + '×' + p.f + ' <b>' + fix(p.s) + '</b>'; }).join(' + ') + ' = <b>' + fix(r.score) + '</b>' : 'no query term: not a match';
        rank.appendChild(k.h('div', { class: 'p33-rank', style: { opacity: r.score > 0 ? 1 : 0.5 } },
          k.h('span', { class: 'p33-id', text: r.score > 0 ? n + 1 : '-' }),
          k.h('div', { style: { minWidth: 0 } },
            k.h('div', { class: 't', text: r.text, title: r.text }),
            k.h('div', { class: 'viz-meter', style: { '--pct': (r.score / top * 100).toFixed(1) + '%', margin: '4px 0' } }, k.h('i')),
            k.h('div', { class: 'b', html: bd + ' · ' + toks[r.d].length + ' terms long' }))));
      });
      var idfs = q.map(function (t) { return k.esc(t) + ' ' + (df(t) ? fix(idf(t)) + ' (in ' + df(t) + ' of 6)' : 'matches nothing'); }).join(', ');
      out.firstChild.innerHTML = 'IDF of each query term: ' + idfs + '. ' +
        (k1 === 0 ? 'With <b>k1 = 0</b> the count is ignored: a term scores the same whether it appears once or ten times.' : k1 >= 2.5 ? 'With a large <b>k1</b> the curve keeps climbing for longer, so repeating a word pays off more.' : 'A term can add at most IDF × ' + fix(k1 + 1, 1) + ', however often it repeats.') + ' ' +
        (b === 0 ? 'With <b>b = 0</b> the three curves are one: document length is ignored.' : b >= 0.95 ? 'With <b>b = 1</b> length counts fully: the long guide is pushed down hard.' : 'The average title is ' + fix(avg, 1) + ' terms long. Shorter titles sit on the green curve, longer ones on the red.') +
        (matched.length ? '' : ' No document contains any query term.');
    }
    function render() { chart(); ranking(); }
    var sk = k.slider({ label: 'k1 (saturation) =', name: 'k1', min: 0, max: 3, step: 0.1, value: k1, fmt: function (v) { return fix(v, 1); }, on: function (v) { k1 = v; render(); },
      help: 'How fast extra mentions stop paying (Lucene default 1.2). The dashed limit line sits at k1 + 1. At 0 every curve is flat at 1, so a word counts the same once or five times: with the query <code>shoes</code>, the title that repeats it five times falls from first to third.' });
    var sb = k.slider({ label: 'b (length penalty) =', name: 'b', min: 0, max: 1, step: 0.05, value: b, fmt: function (v) { return fix(v, 2); }, on: function (v) { b = v; render(); },
      help: 'How much a long document is marked down (default 0.75). At 0 the short, average and long curves are one line, so length is ignored. At 1 they spread apart and long titles lose: the 8-term trail-running title falls below <code>Red wine glasses</code>, because the same count in more words is weaker evidence.' });
    var qf = k.input({ label: 'query', name: 'Query', value: query, width: 170, on: function (v) { query = v.slice(0, 60); render(); },
      help: 'The words scored against the six titles. A term found in few titles has a high IDF and adds most to the score; <code>shoes</code> is in five of six, so on its own it ranks titles mostly by how often and in how short a title it appears.' });
    qf.input.maxLength = 60;
    body.appendChild(k.tools(qf, sk, sb));
    body.appendChild(k.row(k.stage(k.label('Score per unit of IDF, for one term'), svg), rank));
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     6. Segments: buffer, refresh, delete markers, merge
     ------------------------------------------------------------------ */
  DSA.viz('p33-segments', function (body, k) {
    var buffer = [], segs = [], nextDoc = 1, nextSeg = 1, flash = null, MAXDOCS = 72;
    var svg = k.s('svg', { viewBox: '0 0 340 200', role: 'img', 'aria-label': 'indexing buffer and segments' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var rnd = k.rng(33);
    function live(s) { return s.docs.filter(function (d) { return !d.del; }).length; }
    function total() { return buffer.length + segs.reduce(function (n, s) { return n + s.docs.length; }, 0); }
    function say(t) { out.firstChild.innerHTML = t; }

    function addDocs(n) {
      var room = MAXDOCS - total();
      if (room <= 0) { say('The picture is full. Merge segments (which drops deleted documents) or press Reset.'); return; }
      n = Math.min(n, room);
      for (var i = 0; i < n; i++) buffer.push({ id: nextDoc++ });
      flash = null;
      say('Added <b>' + n + '</b> document' + (n > 1 ? 's' : '') + ' to the in-memory buffer. ' + (n > 1 ? 'They are' : 'It is') + ' analysed, but <b>a search cannot see ' + (n > 1 ? 'them' : 'it') + ' yet</b>: queries read segments only.');
      paint();
    }
    function refresh() {
      if (!buffer.length) { say('The buffer is empty, so a refresh has nothing to write.'); return; }
      var s = { id: nextSeg++, docs: buffer.map(function (d) { return { id: d.id, del: false }; }) };
      buffer = []; segs.push(s); flash = s.id;
      say('Refresh: the buffer became <b>segment ' + s.id + '</b>, a small complete inverted index of ' + s.docs.length + ' document' + (s.docs.length > 1 ? 's' : '') + '. It is searchable now and will never be modified. Every query must now visit ' + segs.length + ' segment' + (segs.length > 1 ? 's' : '') + '.');
      paint();
    }
    function del() {
      var all = [];
      segs.forEach(function (s) { s.docs.forEach(function (d) { if (!d.del) all.push([s, d]); }); });
      if (!all.length) { say('There is no searchable document to delete. Add some and refresh first.'); return; }
      var pick = all[Math.floor(rnd() * all.length)];
      pick[1].del = true; flash = null;
      say('Deleted document ' + pick[1].id + '. Segment ' + pick[0].id + ' cannot be changed, so the engine only sets a <b>delete marker</b> for it. Searches skip the document, but its postings still take up space until a merge rewrites the segment. An update is this delete plus a new document in the buffer.');
      paint();
    }
    function merge() {
      if (segs.length < 2) { say('A merge needs at least two segments.'); return; }
      var pick = segs.slice().sort(function (a, b) { return a.docs.length - b.docs.length || a.id - b.id; }).slice(0, 3);
      var docs = [], dropped = 0;
      pick.forEach(function (s) { s.docs.forEach(function (d) { if (d.del) dropped++; else docs.push({ id: d.id, del: false }); }); });
      docs.sort(function (a, b) { return a.id - b.id; });
      segs = segs.filter(function (s) { return pick.indexOf(s) < 0; });
      var name = pick.map(function (s) { return s.id; }).join(', ');
      if (docs.length) { var s2 = { id: nextSeg++, docs: docs }; segs.push(s2); flash = s2.id; }
      say('Merged the ' + pick.length + ' smallest segments (' + name + ') into ' + (docs.length ? '<b>segment ' + (nextSeg - 1) + '</b> with ' + docs.length + ' documents' : 'nothing, because every document in them was deleted') + '. ' +
        (dropped ? dropped + ' deleted document' + (dropped > 1 ? 's were' : ' was') + ' left out, so that space is free again. ' : '') + 'Their sorted postings lists were merged like the runs of a merge sort, then the old files were removed. Queries now visit ' + segs.length + ' segment' + (segs.length === 1 ? '' : 's') + '.');
      paint();
    }
    function paint() {
      svg.textContent = '';
      var x, y, i;
      /* buffer */
      svg.appendChild(k.s('rect', { x: 6, y: 22, width: 328, height: 44, rx: 10, fill: 'none', stroke: 'var(--v-compare)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));
      svg.appendChild(k.s('text', { x: 10, y: 11, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px' }, text: 'buffer in memory: not searchable yet' }));
      buffer.slice(0, 18).forEach(function (d, n) { svg.appendChild(k.s('rect', { x: 16 + n * 16, y: 37, width: 13, height: 13, rx: 3, fill: 'var(--v-compare)' })); });
      if (buffer.length > 18) svg.appendChild(k.s('text', { x: 326, y: 44, class: 'g-wt', style: { textAnchor: 'end', fontSize: '12px' }, text: '+' + (buffer.length - 18) }));
      if (!buffer.length) svg.appendChild(k.s('text', { x: 170, y: 44, class: 'g-wt', style: { fontSize: '12px' }, text: 'empty' }));
      svg.appendChild(k.s('text', { x: 10, y: 88, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px' }, text: 'segments on disk: immutable, searchable' }));
      /* segments, flowing left to right */
      x = 6; y = 100; var rowH = 0, COLS = 8;
      segs.forEach(function (s) {
        var cols = Math.min(COLS, s.docs.length), rows = Math.ceil(s.docs.length / COLS);
        var w = Math.max(58, cols * 16 + 13), hgt = rows * 16 + 34;
        if (x + w > 336) { x = 6; y += rowH + 8; rowH = 0; }
        var g = k.s('g', { class: 'viz-glide' });
        g.appendChild(k.s('rect', { x: x, y: y, width: w, height: hgt, rx: 9, fill: 'var(--bg-card)', stroke: s.id === flash ? 'var(--accent)' : 'var(--border-strong)', 'stroke-width': s.id === flash ? 2.6 : 1.4 }));
        g.appendChild(k.s('text', { x: x + 8, y: y + 13, class: 'g-wt', style: { textAnchor: 'start', fontSize: '12px', fill: 'var(--text)', stroke: 'none' }, text: 'seg ' + s.id }));
        s.docs.forEach(function (d, n) {
          var dx = x + 8 + (n % COLS) * 16, dy = y + 24 + Math.floor(n / COLS) * 16;
          g.appendChild(k.s('rect', { x: dx, y: dy, width: 13, height: 13, rx: 3, fill: d.del ? 'none' : 'var(--v-done)', stroke: d.del ? 'var(--v-bad)' : 'none', 'stroke-width': 1.6 }));
          if (d.del) g.appendChild(k.s('path', { d: 'M' + (dx + 3) + ',' + (dy + 3) + ' l7,7 m0,-7 l-7,7', stroke: 'var(--v-bad)', 'stroke-width': 1.8, fill: 'none' }));
        });
        svg.appendChild(g);
        x += w + 8; rowH = Math.max(rowH, hgt);
      });
      if (!segs.length) { svg.appendChild(k.s('text', { x: 170, y: 130, class: 'g-wt', style: { fontSize: '12px' }, text: 'no segments yet: press Refresh' })); rowH = 50; }
      svg.setAttribute('viewBox', '0 0 340 ' + Math.max(170, y + rowH + 10));
      var liveN = segs.reduce(function (n, s) { return n + live(s); }, 0), dead = segs.reduce(function (n, s) { return n + s.docs.length - live(s); }, 0);
      vars.set({ 'searchable docs': liveN, 'waiting in buffer': buffer.length, 'segments per query': segs.length, 'deleted, still on disk': dead });
    }
    function start() {
      buffer = []; segs = []; nextDoc = 1; nextSeg = 1; flash = null;
      [8, 3, 2].forEach(function (n) { var s = { id: nextSeg++, docs: [] }; for (var i = 0; i < n; i++) s.docs.push({ id: nextDoc++, del: false }); segs.push(s); });
      segs[0].docs[2].del = true;
      for (var i = 0; i < 2; i++) buffer.push({ id: nextDoc++ });
      paint();
      say('Three segments are on disk and two new documents sit in the buffer. Press <b>Refresh</b> to make them searchable, add and refresh a few more times, then watch what <b>Merge</b> does to the segment count.');
    }
    body.appendChild(k.tools(
      k.button('Index 1 document', function () { addDocs(1); }, 'primary', 'Adds a document to the buffer in memory. "Waiting in buffer" rises but "searchable docs" does not, because queries only read segments on disk.'),
      k.button('Refresh', refresh, null, 'Writes the buffer out as a new, small segment. Its documents become searchable at once, but "segments per query" grows by one, because every query must visit every segment.'),
      k.button('Delete a document', del, null, 'Deletes a random searchable document. A segment cannot be changed, so it only gets a red delete marker: it stops matching, but "deleted, still on disk" counts the space it still takes.'),
      k.button('Merge small segments', merge, null, 'Merges the 3 smallest segments into one new segment and leaves out every marked document. "Segments per query" falls and the deleted space is freed.'),
      k.button('Reset', start)));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['compare', 'in the buffer'], ['done', 'live document in a segment'], ['bad', 'delete marker']]));
    start();
  });
})();
