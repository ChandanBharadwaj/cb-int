/* pgvector: the same top-5 query answered by an exact scan, IVFFlat (probes 1 or 3) and an HNSW graph walk, with an optional WHERE filter.
   Everything is computed live from a fixed 2-D data set, so the recall numbers are real for this toy data. */
IA.widget('pgvector-similarity-search', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  /*MODEL*/
  const K = 5; const EF = 8; const M = 3;
  const CENT = [[95, 70], [260, 60], [425, 75], [100, 215], [265, 225], [430, 215]];
  const Q = [330, 130];
  let seed = 78; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const P = [];
  CENT.forEach((c) => { for (let i = 0; i < 11; i++) P.push({ x: Math.round(c[0] + (rnd() + rnd() + rnd() - 1.5) * 70), y: Math.round(c[1] + (rnd() + rnd() + rnd() - 1.5) * 60) }); });
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const q = { x: Q[0], y: Q[1] };
  P.forEach((p, i) => { p.i = i; p.d = Math.sqrt(d2(p, q)); p.cat = i % 4 === 0; p.list = CENT.map((c, j) => [d2(p, { x: c[0], y: c[1] }), j]).sort((a, b) => a[0] - b[0])[0][1]; });
  // HNSW-like graph (one layer): link every point to its M nearest, both ways
  P.forEach((p) => { p.nb = new Set(); });
  P.forEach((p) => { P.filter((o) => o !== p).sort((a, b) => d2(a, p) - d2(b, p)).slice(0, M).forEach((o) => { p.nb.add(o.i); o.nb.add(p.i); }); });
  const ENTRY = P.reduce((a, b) => (b.d > a.d ? b : a)).i;
  const byDist = (ids) => ids.slice().sort((a, b) => P[a].d - P[b].d);
  const listOrder = CENT.map((c, j) => [d2(q, { x: c[0], y: c[1] }), j]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  function hnsw() {
    const visited = new Set([ENTRY]); let C = [ENTRY]; let W = [ENTRY]; const hops = [];
    while (C.length) {
      C = byDist(C); const c = C.shift(); W = byDist(W);
      if (P[c].d > P[W[W.length - 1]].d && W.length >= EF) break;
      hops.push(c);
      P[c].nb.forEach((e) => { if (visited.has(e)) return; visited.add(e); W = byDist(W);
        if (W.length < EF || P[e].d < P[W[W.length - 1]].d) { C.push(e); W.push(e); W = byDist(W); if (W.length > EF) W.pop(); } });
    }
    return { visited: [...visited], cand: byDist(W), hops };
  }
  function solve(mode, filter) {
    const ok = (i) => !filter || P[i].cat;
    const all = P.map((p) => p.i);
    const truth = byDist(all.filter(ok)).slice(0, K);
    let scanned; let cand; let hops = []; let lists = [];
    if (mode === 'exact') { scanned = all; cand = all; }
    else if (mode === 'hnsw') { const h = hnsw(); scanned = h.visited; cand = h.cand; hops = h.hops; }
    else { lists = listOrder.slice(0, mode === 'ivf1' ? 1 : 3); scanned = all.filter((i) => lists.includes(P[i].list)); cand = scanned; }
    const result = byDist(cand.filter(ok)).slice(0, K);
    return { truth, scanned, cand, hops, lists, result, hit: result.filter((i) => truth.includes(i)).length };
  }
  /*END*/
  let mode = 'exact'; let filter = false; let gen = 0; let running = false; let k = 0; let steps = []; let V;
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['exact', 'Exact scan'], ['ivf1', 'IVFFlat probes=1'], ['ivf3', 'IVFFlat probes=3'], ['hnsw', 'HNSW']], () => mode, (v) => { mode = v; reset(); }, 'Search method');
  const segF = seg([[false, 'no filter'], [true, 'WHERE category = ‘A’']], () => filter, (v) => { filter = v; reset(); }, 'Filter');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }); const bStep = el('button', { class: 'btn', text: 'Step ›' }); const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const st = svg('svg', { viewBox: '0 0 520 290', role: 'img', 'aria-label': 'Sixty-six vectors drawn as points in two dimensions, a query point, and the points each search method visits' });
  const stats = el('div', { class: 'w-controls', style: { marginTop: '6px' } });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, segM), el('div', { class: 'w-controls', style: { marginTop: '6px' } }, segF), el('div', { class: 'w-stage' }, st), stats,
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), narr);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  function draw() {
    const R = V.R; st.innerHTML = '';
    if (V.edges) P.forEach((p) => p.nb.forEach((j) => { if (j > p.i) st.append(svg('line', { x1: p.x, y1: p.y, x2: P[j].x, y2: P[j].y, stroke: 'var(--border)', 'stroke-width': 1 })); }));
    if (V.cells) CENT.forEach((c, j) => { const on = V.lists && R.lists.includes(j);
      st.append(svg('rect', { x: c[0] - 9, y: c[1] - 9, width: 18, height: 18, rx: 3, fill: on ? 'var(--accent-soft)' : 'none', stroke: on ? 'var(--accent)' : 'var(--text-3)', 'stroke-width': on ? 2.5 : 1.5, 'stroke-dasharray': on ? '' : '3 3' }),
        svg('text', { x: c[0], y: c[1] + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: on ? 'var(--accent)' : 'var(--text-3)', text: 'L' + (j + 1) }));
      if (V.lists) st.append(svg('line', { x1: q.x, y1: q.y, x2: c[0], y2: c[1], stroke: on ? 'var(--accent)' : 'var(--border)', 'stroke-width': on ? 1.8 : 1, 'stroke-dasharray': '4 4' })); });
    if (V.path) { let prev = null; R.hops.forEach((h) => { if (prev !== null) st.append(svg('line', { x1: P[prev].x, y1: P[prev].y, x2: P[h].x, y2: P[h].y, stroke: 'var(--accent)', 'stroke-width': 2.5 })); prev = h; }); }
    P.forEach((p) => {
      const scanned = V.scanned && R.scanned.includes(p.i); const dim = filter && !p.cat;
      st.append(svg('circle', { cx: p.x, cy: p.y, r: 4.5, fill: dim ? 'none' : scanned ? 'var(--accent)' : 'var(--text-3)', stroke: scanned ? 'var(--accent)' : 'var(--text-3)', 'stroke-width': 1.5, opacity: dim && !scanned ? 0.45 : 1 }));
      if (V.cand && mode === 'hnsw' && R.cand.includes(p.i)) st.append(svg('circle', { cx: p.x, cy: p.y, r: 8, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      if (V.result && R.result.includes(p.i)) st.append(svg('circle', { cx: p.x, cy: p.y, r: 9, fill: 'none', stroke: 'var(--ok)', 'stroke-width': 2.5 }));
      else if (V.result && R.truth.includes(p.i)) st.append(svg('circle', { cx: p.x, cy: p.y, r: 9, fill: 'none', stroke: 'var(--err)', 'stroke-width': 2.5 }));
    });
    if (V.path) st.append(svg('text', { x: P[ENTRY].x + 8, y: P[ENTRY].y - 8, 'font-size': 11, fill: 'var(--accent)', text: 'entry' }));
    st.append(svg('rect', { x: q.x - 6, y: q.y - 6, width: 12, height: 12, fill: 'var(--warn)', transform: `rotate(45 ${q.x} ${q.y})` }), svg('text', { x: q.x + 11, y: q.y + 4, 'font-size': 13, 'font-weight': 700, fill: 'var(--warn)', text: 'query' }));
    stats.innerHTML = '';
    const pill = (t, cls) => el('span', { class: 'pill' + (cls ? ' ' + cls : ''), text: t });
    stats.append(pill('distances computed: ' + (V.scanned ? R.scanned.length + (mode.startsWith('ivf') ? ' + ' + CENT.length + ' centroids' : '') : '–') + ' of ' + P.length));
    if (V.result) stats.append(pill('rows returned: ' + R.result.length + ' of ' + K), pill('recall: ' + R.hit + ' / ' + K, R.hit === K ? 'accent' : ''));
  }
  function plan() {
    const R = solve(mode, filter); V = { R }; const s = []; const f = filter;
    const tail = () => { const miss = K - R.hit; if (R.result.length < K) return ` Only <b>${R.result.length} of ${K}</b> rows come back, although the table has plenty that match. Red rings are true neighbors the index never offered.`;
      return miss ? ` Green rings are returned rows. <b>Red rings are the ${miss} true neighbor${miss > 1 ? 's' : ''} it missed</b>: recall ${R.hit}/${K}. Postgres raises no error and no warning.` : ` Recall is ${R.hit}/${K} on this query: the same rows as the exact scan, for a fraction of the work.`; };
    if (mode === 'exact') {
      s.push({ run: () => { V.scanned = true; }, t: `With no vector index, Postgres reads every row and computes <code>embedding &lt;=&gt; $1</code> for all ${P.length} points${f ? ', after discarding rows that fail the WHERE clause (hollow points)' : ''}. Cost grows linearly with the table.` });
      s.push({ run: () => { V.result = true; }, t: `It sorts by distance and keeps the top ${K}. This is <b>exact</b>, so recall is 100%${f ? '. The filter runs before the LIMIT, so you always get 5 rows if 5 exist' : ''}. This works well for thousands of rows, or when a filter leaves few candidates.` });
    } else if (mode === 'hnsw') {
      s.push({ run: () => { V.edges = true; }, t: 'HNSW stores a <b>graph</b>. Each vector links to a few near neighbors: <code>m</code> of them (default 16, 3 here). The real index has several layers. Sparse upper layers allow long jumps. Building this graph is the expensive part.' });
      s.push({ run: () => { V.path = true; V.scanned = true; }, t: `The search starts at an entry point and walks toward the query. At each step it expands the closest node it has not explored yet. It touched ${R.scanned.length} of ${P.length} vectors. On a toy set that is a large share. On millions of rows it is a tiny one, because the walk grows roughly with the logarithm of the table size.` });
      s.push({ run: () => { V.cand = true; }, t: `It keeps a candidate list of size <code>hnsw.ef_search</code> (default 40, ${EF} here), shown as dashed rings. The index scan returns <b>only these</b> to the executor, nearest first.` });
      s.push({ run: () => { V.result = true; }, t: (f ? `The WHERE clause runs <b>after</b> the index scan. Of ${EF} candidates, only those with category A survive.` : `LIMIT ${K} takes the first ${K} candidates.`) + tail() + (f && R.result.length < K ? ' Fixes: <code>hnsw.iterative_scan</code> (pgvector 0.8+, on by default since 1.0), a larger <code>ef_search</code>, or a partial index per category.' : '') });
    } else {
      s.push({ run: () => { V.cells = true; }, t: `At build time, IVFFlat ran k-means clustering to pick <code>lists</code> center points (centroids): ${CENT.length} here, squares L1–L${CENT.length}. It assigned every vector to its nearest centroid. That is why it needs data <b>before</b> you create the index.` });
      s.push({ run: () => { V.lists = true; }, t: `At query time, Postgres compares the query with the ${CENT.length} centroids. It picks the nearest <code>ivfflat.probes</code> list${R.lists.length > 1 ? 's' : ''} (${R.lists.map((j) => 'L' + (j + 1)).join(', ')}). The default was <b>1</b> before pgvector 1.0. Since 1.0 it is √lists.` });
      s.push({ run: () => { V.scanned = true; }, t: `Postgres compares only the ${R.scanned.length} vectors in ${R.lists.length > 1 ? 'those lists' : 'that list'}. It skips everything else, including true neighbors right across a cell boundary.` });
      s.push({ run: () => { V.result = true; }, t: (f ? 'The filter runs on the rows the index returns.' : '') + tail() + (mode === 'ivf1' ? ' More probes buy recall at the cost of speed: try probes=3.' : '') });
    }
    return s;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; steps = plan(); bStep.disabled = false; draw();
    say(`${P.length} embeddings, flattened to 2-D. The query asks for the ${K} nearest${filter ? ' <b>with category = ‘A’</b> (solid points, a quarter of the table)' : ''}. Pick a method and press Play.`); }
  function step() { if (k >= steps.length) return false; const x = steps[k++]; x.run(); draw(); say(x.t); if (k >= steps.length) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => { if (running) { running = false; bPlay.textContent = '▶ Play'; return; } if (k >= steps.length) reset(); running = true; bPlay.textContent = '⏸ Pause'; const g = gen; while (running && g === gen && step()) await sleep(reduced ? 700 : 2600); if (g === gen) { running = false; bPlay.textContent = '▶ Play'; } });
  reset();
});
