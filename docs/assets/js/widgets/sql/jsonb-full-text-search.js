/* GIN in action: how four rows become index entries with posting lists, and how a containment or text query is answered.
   Three modes: jsonb_ops, jsonb_path_ops, tsvector. */
IA.widget('jsonb-full-text-search', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  const JDOCS = [[1, '{"brand":"Acme","color":"red"}'], [2, '{"brand":"Acme","color":"blue"}'], [3, '{"brand":"Borealis","color":"red"}'], [4, '{"brand":"red","color":"Acme"}']];
  const TDOCS = [[1, 'Running shoes for trails'], [2, 'Trail running tips'], [3, 'Shoe care guide'], [4, 'The runner’s guide to trails']];
  const MODES = {
    ops: { docs: JDOCS, col: 'attrs jsonb', ddl: 'CREATE INDEX … USING gin (attrs)', query: 'WHERE attrs @> \'{"brand":"Acme","color":"red"}\'',
      entries: [['key brand', [1, 2, 3, 4]], ['key color', [1, 2, 3, 4]], ['value "Acme"', [1, 2, 4]], ['value "Borealis"', [3]], ['value "blue"', [2]], ['value "red"', [1, 3, 4]]],
      need: [0, 1, 2, 5], cand: [1, 4], result: [1] },
    path: { docs: JDOCS, col: 'attrs jsonb', ddl: 'CREATE INDEX … USING gin (attrs jsonb_path_ops)', query: 'WHERE attrs @> \'{"brand":"Acme","color":"red"}\'',
      entries: [['hash(brand → "Acme")', [1, 2]], ['hash(brand → "Borealis")', [3]], ['hash(brand → "red")', [4]], ['hash(color → "Acme")', [4]], ['hash(color → "blue")', [2]], ['hash(color → "red")', [1, 3]]],
      need: [0, 5], cand: [1], result: [1] },
    fts: { docs: TDOCS, col: 'title text → tsv tsvector', ddl: 'CREATE INDEX … USING gin (tsv)', query: 'WHERE tsv @@ to_tsquery(\'english\', \'running & trails\')',
      entries: [['care', [3]], ['guid', [3, 4]], ['run', [1, 2]], ['runner', [4]], ['shoe', [1, 3]], ['tip', [2]], ['trail', [1, 2, 4]]],
      need: [2, 6], cand: [1, 2], result: [1, 2] }
  };
  let mode = 'ops'; let gen = 0; let running = false; let k = 0; let V = {};
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['ops', 'jsonb_ops (default)'], ['path', 'jsonb_path_ops'], ['fts', 'tsvector']], () => mode, (v) => { mode = v; reset(); }, 'Index kind');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }); const bStep = el('button', { class: 'btn', text: 'Step ›' }); const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const stage = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px', marginTop: '10px' } });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, segM), stage, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const mono = { fontFamily: 'var(--mono)', fontSize: '12.5px', overflowWrap: 'anywhere' };
  const idPill = (id, state) => el('span', { text: String(id), style: { display: 'inline-block', minWidth: '22px', textAlign: 'center', padding: '1px 5px', margin: '0 3px 0 0', borderRadius: '6px', fontFamily: 'var(--mono)', fontSize: '12px',
    border: '1.5px solid ' + (state === 'ok' ? 'var(--ok)' : state === 'bad' ? 'var(--err)' : state === 'on' ? 'var(--accent)' : 'var(--border)'), color: state === 'bad' ? 'var(--err)' : 'var(--text)', background: state === 'on' || state === 'ok' ? 'var(--accent-soft)' : 'transparent', textDecoration: state === 'bad' ? 'line-through' : 'none' } });
  function draw() {
    const M = MODES[mode]; stage.innerHTML = '';
    const heap = el('div', { class: 'card', style: { padding: '12px' } }, el('div', { class: 'tiny', text: 'TABLE (heap) · ' + M.col }));
    M.docs.forEach(([id, txt]) => { const st = V.result ? (M.result.includes(id) ? 'ok' : M.cand.includes(id) ? 'bad' : '') : V.cand && M.cand.includes(id) ? 'on' : '';
      heap.append(el('div', { style: { display: 'flex', gap: '6px', alignItems: 'baseline', padding: '5px 0', borderTop: '1px solid var(--border)', opacity: V.cand && !M.cand.includes(id) ? 0.45 : 1 } }, idPill(id, st), el('span', { text: txt, style: mono }))); });
    const idx = el('div', { class: 'card', style: { padding: '12px' } }, el('div', { class: 'tiny', text: 'GIN INDEX · entry → posting list of row ids' }));
    if (!V.entries) idx.append(el('div', { class: 'tiny', style: { padding: '14px 0' }, text: M.ddl })); else {
      M.entries.forEach(([key, ids], i) => { const hot = V.need && M.need.includes(i);
        idx.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline', padding: '4px 6px', borderTop: '1px solid var(--border)', borderRadius: '6px', background: hot ? 'var(--accent-soft)' : 'transparent', opacity: V.need && !hot ? 0.45 : 1 } },
          el('span', { text: key, style: Object.assign({ fontWeight: hot ? 700 : 400 }, mono) }), el('span', { style: { whiteSpace: 'nowrap' } }, ids.map((id) => idPill(id, hot && V.cand && M.cand.includes(id) ? 'on' : ''))))); }); }
    stage.append(heap, idx);
    if (V.query) stage.append(el('div', { class: 'card', style: { padding: '12px', gridColumn: '1 / -1' } }, el('div', { class: 'tiny', text: 'QUERY' }), el('div', { text: M.query, style: mono }),
      V.cand ? el('div', { style: { marginTop: '6px' } }, el('span', { class: 'tiny', text: (V.result ? 'result: ' : 'candidates: ') }), (V.result ? M.cand : M.cand).map((id) => idPill(id, V.result ? (M.result.includes(id) ? 'ok' : 'bad') : 'on'))) : null));
  }
  const STEPS = {
    ops: [
      [{ entries: true }, 'The default operator class, <b>jsonb_ops</b>, breaks every document into separate items: one per <b>key</b> and one per <b>value</b>. Each item points to the rows that contain it (a posting list). Row 4 is the odd one: its brand is "red" and its color is "Acme".'],
      [{ query: true, need: true }, 'Postgres breaks the containment query (<code>@&gt;</code>) up the same way. The row must have key brand, key color, value "Acme" and value "red". GIN looks up four posting lists.'],
      [{ cand: true }, 'GIN intersects the lists: rows <b>1 and 4</b> appear in all four. The index knows the pieces exist in the row, but not <i>which value belongs to which key</i>.'],
      [{ result: true }, 'So the executor <b>rechecks</b> each candidate against the table row. Row 4 fails and is dropped (“Rows Removed by Index Recheck” in EXPLAIN). The upside of this layout: it also answers key-exists queries (<code>?</code>, <code>?|</code>, <code>?&amp;</code>).']
    ],
    path: [
      [{ entries: true }, '<b>jsonb_path_ops</b> indexes one item per <b>value</b>: a hash of the value plus the path of keys that leads to it. That means fewer items and a smaller index, and each item is more specific.'],
      [{ query: true, need: true }, 'The query needs two hashes: (brand → "Acme") and (color → "red"). Two lookups instead of four.'],
      [{ cand: true }, 'Intersection: only row <b>1</b>. Row 4 never becomes a candidate, because its hashes are (brand → "red") and (color → "Acme").'],
      [{ result: true }, 'The recheck still runs, because two values can share a hash. But it has almost nothing to throw away. The cost: no key-exists operators. <code>jsonb_path_ops</code> supports only <code>@&gt;</code> and the jsonpath operators <code>@?</code> and <code>@@</code>. It also stores no entry for an empty object or array.']
    ],
    fts: [
      [{ entries: true }, '<code>to_tsvector(\'english\', title)</code> lower-cases and drops stop words (“for”, “the”, “to”). Then it reduces each word to a stem: “Running” → <b>run</b>, “trails” → <b>trail</b>, “guide” → <b>guid</b>. GIN stores one entry per normalized word (lexeme). Note that “runner’s” became <b>runner</b>, not run.'],
      [{ query: true, need: true }, 'The query text goes through the <b>same</b> configuration. <code>running &amp; trails</code> becomes <code>\'run\' &amp; \'trail\'</code>: two posting lists.'],
      [{ cand: true }, 'AND means intersect: rows <b>1 and 2</b>. Row 4 has trail but not run. A stemmer does not know synonyms, so “runner” does not match “running”.'],
      [{ result: true }, 'Here the index answer is final. Ranking is a separate step. <code>ts_rank</code> needs each matching row’s tsvector (positions and weights). So a query that matches a million rows reads a million rows before it can sort them.']
    ]
  };
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; V = {}; bStep.disabled = false; draw();
    say(mode === 'fts' ? 'Four titles and an empty GIN index on their tsvector. Press Play or Step.' : 'Four JSONB documents and an empty GIN index. Press Play or Step, then compare the two operator classes.'); }
  function step() { const S = STEPS[mode]; if (k >= S.length) return false; const [patch, t] = S[k++]; Object.assign(V, patch); draw(); say(t); if (k >= S.length) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => { if (running) { running = false; bPlay.textContent = '▶ Play'; return; } if (k >= STEPS[mode].length) reset(); running = true; bPlay.textContent = '⏸ Pause'; const g = gen; while (running && g === gen && step()) await sleep(reduced ? 700 : 2800); if (g === gen) { running = false; bPlay.textContent = '▶ Play'; } });
  reset();
});
