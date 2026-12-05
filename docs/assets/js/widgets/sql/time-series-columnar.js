/* Row store vs column store: which bytes an aggregate query reads, with optional compression and time pruning. */
IA.widget('time-series-columnar', (root, ctx) => {
  const { el, reduced, sleep } = ctx;
  if (!document.getElementById('w-tsc-style')) document.head.append(el('style', { id: 'w-tsc-style', html: `
.w-tsc-svg { width: 100%; height: auto; display: block; }
.w-tsc-svg text { font-family: var(--mono); font-size: 10px; fill: var(--text-3); }
.w-tsc-cell { fill: var(--surface); stroke: var(--border); transition: fill .25s; }
.w-tsc-cell.read { fill: var(--accent); }
.w-tsc-cell.skip { fill: var(--surface-2); opacity: .5; }
.w-tsc-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 8px; }
.w-tsc-stat { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); }
.w-tsc-stat b { display: block; font-size: 18px; }
.w-tsc-stat.good b { color: var(--ok); } .w-tsc-stat.bad b { color: var(--err); }
` }));
  const COLS = ['ts', 'host', 'region', 'cpu', 'mem', 'disk', 'net_in', 'net_out'];
  const BYTES = [8, 16, 8, 8, 8, 8, 8, 8]; // bytes per value, raw
  const RATIO = [12, 40, 60, 4, 4, 5, 3, 3]; // compression ratio when stored sorted by column
  const ROWS = 12, TOTAL = 100e6; // drawn rows vs modelled rows
  const Q = {
    avg: { sql: 'SELECT avg(cpu) FROM metrics WHERE ts > now() - 1 day', cols: ['ts', 'cpu'], range: [9, 12] },
    group: { sql: 'SELECT region, max(mem) FROM metrics GROUP BY region', cols: ['region', 'mem'], range: [0, 12] },
    point: { sql: 'SELECT * FROM metrics WHERE host = \'h7\' AND ts = …', cols: COLS, range: [6, 7] }
  };
  let qk = 'avg', layout = 'col', comp = false, prune = true;
  const seg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const NS = 'http://www.w3.org/2000/svg';
  const W = 520, H = 250, x0 = 40, y0 = 26, cw = 58, ch = 17;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'w-tsc-svg');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Table grid; highlighted cells are read from disk');
  const mk = (tag, a) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); svg.append(n); return n; };
  const cells = [];
  COLS.forEach((c, j) => { const t = mk('text', { x: x0 + j * cw + cw / 2, y: y0 - 8, 'text-anchor': 'middle' }); t.textContent = c; });
  for (let i = 0; i < ROWS; i++) { const t = mk('text', { x: x0 - 6, y: y0 + i * ch + 12, 'text-anchor': 'end' }); t.textContent = 'r' + (i + 1);
    cells.push(COLS.map((_, j) => mk('rect', { x: x0 + j * cw + 1, y: y0 + i * ch + 1, width: cw - 2, height: ch - 2, rx: 3, class: 'w-tsc-cell' }))); }
  const note = mk('text', { x: x0, y: H - 10 }); 
  const sqlBox = el('div', { class: 'tiny', style: { fontFamily: 'var(--mono)', margin: '6px 0' } });
  const stats = el('div', { class: 'w-tsc-stats' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const compBtn = el('button', { class: 'btn', text: 'Compression: off' }), pruneBtn = el('button', { class: 'btn', text: 'Time pruning: on' });
  compBtn.addEventListener('click', () => { comp = !comp; compBtn.textContent = 'Compression: ' + (comp ? 'on' : 'off'); draw(); });
  pruneBtn.addEventListener('click', () => { prune = !prune; pruneBtn.textContent = 'Time pruning: ' + (prune ? 'on' : 'off'); draw(); });
  root.append(el('div', { class: 'w-controls' }, seg('Query', [['avg', 'avg(cpu) last day'], ['group', 'GROUP BY region'], ['point', 'SELECT * one row']], qk, (v) => { qk = v; draw(); })),
    el('div', { class: 'w-controls', style: { marginTop: '6px' } }, seg('Layout', [['row', 'Row store'], ['col', 'Column store']], layout, (v) => { layout = v; draw(); }), compBtn, pruneBtn),
    sqlBox, el('div', { class: 'w-stage' }, svg), stats, cap);
  const fmt = (b) => (b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB');
  let gen = 0;
  async function draw() {
    const g = ++gen; const q = Q[qk];
    const [r0, r1] = prune ? q.range : [0, ROWS];
    sqlBox.textContent = q.sql;
    const rowFrac = (r1 - r0) / ROWS;
    const rowBytes = BYTES.reduce((s, b) => s + b, 0);
    let readBytes;
    if (layout === 'row') readBytes = TOTAL * rowFrac * rowBytes / (comp ? 2.5 : 1);
    else readBytes = TOTAL * rowFrac * COLS.reduce((s, c, j) => s + (q.cols.includes(c) ? BYTES[j] / (comp ? RATIO[j] : 1) : 0), 0);
    if (qk === 'point') readBytes = layout === 'row' ? 8192 : COLS.length * 8192 * 8; // one page vs one granule per column
    const full = TOTAL * rowBytes;
    cells.forEach((row) => row.forEach((c) => c.setAttribute('class', 'w-tsc-cell')));
    const targets = [];
    for (let i = 0; i < ROWS; i++) COLS.forEach((c, j) => {
      const inRange = qk === 'point' ? i === q.range[0] : i >= r0 && i < r1;
      const needed = layout === 'row' ? inRange : inRange && q.cols.includes(c);
      if (needed) targets.push([i, j]); else if (!inRange || layout === 'col') cells[i][j].setAttribute('class', 'w-tsc-cell skip');
    });
    if (layout === 'row') targets.sort((a, b) => a[0] - b[0] || a[1] - b[1]); else targets.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [k, [i, j]] of targets.entries()) { cells[i][j].setAttribute('class', 'w-tsc-cell read'); if (!reduced && k % 4 === 3) { await sleep(25); if (g !== gen) return; } }
    note.textContent = layout === 'row' ? 'row store: pages hold whole rows → read every column of each row' : 'column store: one file per column → read only needed columns';
    const pct = 100 * readBytes / full;
    stats.replaceChildren(
      el('div', { class: 'w-tsc-stat ' + (pct < 5 ? 'good' : pct > 30 ? 'bad' : '') }, el('span', { class: 'tiny', text: 'bytes read (100M rows)' }), el('b', { text: fmt(readBytes) })),
      el('div', { class: 'w-tsc-stat' }, el('span', { class: 'tiny', text: 'share of raw table' }), el('b', { text: pct < 0.01 ? '< 0.01%' : pct.toFixed(pct < 1 ? 2 : 1) + '%' })),
      el('div', { class: 'w-tsc-stat' }, el('span', { class: 'tiny', text: 'columns touched' }), el('b', { text: (layout === 'row' ? COLS.length : q.cols.length) + ' / ' + COLS.length })));
    const msg = {
      avg: layout === 'row' ? 'The row store must read every column of every row in range, even though the query needs only <code>ts</code> and <code>cpu</code>.' : 'The column store reads two column files. ' + (comp ? 'Sorted timestamps (stored as delta-of-delta) and floats (Gorilla encoding, then ZSTD) compress well, so the bytes shrink again.' : 'Turn compression on: runs of similar neighboring values compress 4–60×.'),
      group: 'No time filter: every row is in range. ' + (layout === 'row' ? 'The row store reads the whole table.' : 'The column store still reads only <code>region</code> and <code>mem</code>. The <code>region</code> column has few distinct values, so it compresses to almost nothing.'),
      point: layout === 'row' ? 'Point lookup: a B-tree finds one 8 KB page holding the whole row. Row stores are built for this (online transaction processing, OLTP).' : 'Point lookup: the column store must open one granule (8192 rows) in <b>every</b> column file and reassemble the row. Fine occasionally, bad as a hot path.'
    }[qk];
    cap.firstChild.innerHTML = msg + (prune && qk === 'avg' ? ' Time pruning (chunks / partitions / sparse index) skips rows outside the last day.' : '');
  }
  draw();
});
