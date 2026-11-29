/* A real, tiny LSM-tree: memtable, SSTables with Bloom filters, levelled and size-tiered compaction. */
SD.widget('storage-engines', function (root, ctx) {
  const { el, svg } = ctx;
  const MEM = 4, FILE = 4, KEYS = 100, LV = 4, BITS = 10;
  let mode = 'level', narrow = ctx.narrow;
  let mem, levels, seq, userWrites, diskWrites, tid, ptr, lastGet;

  function h32(x, seed) { let h = (x + seed) | 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }
  // SSTable: sorted entries + min/max + a real Bloom filter (double hashing, 3 probes)
  function table(entries, fresh) {
    const m = Math.max(16, entries.length * BITS), bits = new Uint8Array(m);
    entries.forEach((e) => { const a = h32(e.k, 17), b = h32(e.k, 91) | 1; for (let i = 0; i < 3; i++) bits[(a + i * b) % m] = 1; });
    diskWrites += entries.length;
    return { id: ++tid, entries, min: entries[0].k, max: entries[entries.length - 1].k, bits, m, maxSeq: Math.max.apply(null, entries.map((e) => e.seq)), fresh, mark: null };
  }
  function maybe(t, k) { const a = h32(k, 17), b = h32(k, 91) | 1; for (let i = 0; i < 3; i++) if (!t.bits[(a + i * b) % t.m]) return false; return true; }
  function merge(tables, dropTombs) {              // newest version of each key wins
    const best = new Map();
    tables.forEach((t) => t.entries.forEach((e) => { const o = best.get(e.k); if (!o || e.seq > o.seq) best.set(e.k, e); }));
    let out = Array.from(best.values()).sort((a, b) => a.k - b.k);
    if (dropTombs) out = out.filter((e) => !e.del);
    return out;
  }
  const size = (lv) => lv.reduce((n, t) => n + t.entries.length, 0);
  const emptyBelow = (i) => levels.slice(i + 1).every((lv) => !lv.length);
  function chunk(entries) { const out = []; for (let i = 0; i < entries.length; i += FILE) out.push(table(entries.slice(i, i + FILE), true)); return out; }

  function flush() {
    const entries = Array.from(mem.values()).sort((a, b) => a.k - b.k);
    mem = new Map(); levels[0].push(table(entries, true));
    say(`Memtable full → flushed as one sorted SSTable (keys ${entries[0].k}–${entries[entries.length - 1].k}).`);
    compact();
  }
  function compact() {
    let guard = 0;
    if (mode === 'tier') {
      for (let i = 0; i < LV && guard++ < 20; i++) {
        if (levels[i].length < 3) continue;
        const last = i === LV - 1, out = merge(levels[i], emptyBelow(i)), n = size(levels[i]);
        levels[i] = [];
        if (out.length) levels[last ? i : i + 1].push(table(out, true));
        say(`Size-tiered: 3 files in tier ${i} (${n} entries) merged into one file of ${out.length}` + (last ? '.' : ` in tier ${i + 1}.`));
        if (last) break;
      }
      return;
    }
    const target = [0, 8, 24, Infinity];
    while (guard++ < 40) {
      if (levels[0].length >= 3) { push(0, levels[0].slice()); continue; }
      const i = [1, 2].find((j) => size(levels[j]) > target[j]);
      if (!i) break;
      push(i, [levels[i][ptr[i]++ % levels[i].length]]);
    }
    function push(i, picked) {       // merge picked files with the overlapping files one level down
      const lo = Math.min.apply(null, picked.map((t) => t.min)), hi = Math.max.apply(null, picked.map((t) => t.max));
      const over = levels[i + 1].filter((t) => t.max >= lo && t.min <= hi);
      const out = merge(picked.concat(over), emptyBelow(i + 1));
      levels[i] = levels[i].filter((t) => !picked.includes(t));
      levels[i + 1] = levels[i + 1].filter((t) => !over.includes(t)).concat(chunk(out)).sort((a, b) => a.min - b.min);
      say(`Levelled: ${picked.length} file(s) from L${i} + ${over.length} overlapping in L${i + 1} → rewrote ${out.length} entries.`);
    }
  }
  function clearMarks() { levels.forEach((lv) => lv.forEach((t) => { t.fresh = false; t.mark = null; })); lastGet = null; }
  function put(k, del) {
    mem.set(k, { k, seq: ++seq, del: !!del }); userWrites++;
    if (mem.size >= MEM) flush();
  }
  function live() { const all = levels.flat().concat([{ entries: Array.from(mem.values()) }]); return merge(all, true); }
  function get(k) {
    clearMarks();
    const r = { k, reads: 0, bloom: 0, range: 0, found: null };
    const m = mem.get(k);
    if (m) { r.found = m; r.where = 'memtable'; lastGet = r; return r; }
    const order = levels.flat().sort((a, b) => b.maxSeq - a.maxSeq);    // newest data first
    const lvlOf = (t) => levels.findIndex((lv) => lv.includes(t));
    for (const t of order) {
      if (k < t.min || k > t.max) { r.range++; continue; }
      if (!maybe(t, k)) { r.bloom++; t.mark = 'skip'; continue; }
      r.reads++;
      const e = t.entries.find((x) => x.k === k);
      if (e) { t.mark = 'hit'; r.found = e; r.where = (mode === 'tier' ? 'tier ' : 'L') + lvlOf(t); break; }
      t.mark = 'fp';
    }
    lastGet = r; return r;
  }
  function reset() { mem = new Map(); levels = []; for (let i = 0; i < LV; i++) levels.push([]); seq = 0; userWrites = 0; diskWrites = 0; tid = 0; ptr = [0, 0, 0, 0]; lastGet = null; }

  // ---- UI ----
  root.innerHTML = '';
  const modeRow = el('div', { class: 'w-controls' }, el('span', { class: 'muted', text: 'Compaction', style: { fontSize: '13px' } }));
  const mb = [['level', 'Levelled'], ['tier', 'Size-tiered']].map(([v, l]) => {
    const b = el('button', { class: 'btn', text: l });
    b.addEventListener('click', () => { mode = v; reset(); paintMode(); say('Switched to <b>' + l.toLowerCase() + '</b> compaction. Tree cleared.'); draw(); });
    modeRow.append(b); return [v, b];
  });
  function paintMode() { mb.forEach(([v, b]) => { b.classList.toggle('primary', v === mode); b.setAttribute('aria-pressed', v === mode); }); }
  const act = el('div', { class: 'w-controls' });
  const rnd = () => Math.floor(Math.random() * KEYS);
  const ops = [
    ['Put 1 key', true, () => { clearMarks(); const k = rnd(); put(k); say(`put(${k}) → WAL + memtable.`); }],
    ['Put ×16', false, () => { clearMarks(); for (let i = 0; i < 16; i++) put(rnd()); }],
    ['Get existing', false, () => { const l = live(); if (!l.length) { say('Nothing stored yet.'); return; } report(get(l[Math.floor(Math.random() * l.length)].k)); }],
    ['Get missing', false, () => { const have = new Set(live().map((e) => e.k)); let k = rnd(), n = 0; while (have.has(k) && n++ < 300) k = rnd(); report(get(k)); }],
    ['Delete 1', false, () => { clearMarks(); const l = live(); if (!l.length) return; const k = l[Math.floor(Math.random() * l.length)].k; put(k, true); say(`delete(${k}) → a <b>tombstone</b> is written. The old value stays on disk until compaction reaches the bottom.`); }],
    ['Reset', false, () => { reset(); say('Cleared.'); }]
  ];
  ops.forEach(([t, prim, fn]) => { const b = el('button', { class: 'btn' + (prim ? ' primary' : ''), text: t }); b.addEventListener('click', () => { fn(); draw(); }); act.append(b); });
  const stage = el('div', { class: 'w-stage' });
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(modeRow, act, stage, el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Left to right is the key space 0–99. <b style="color:var(--ok)">■</b> just written · <b style="color:var(--accent)">■</b> read by the last get · <b style="color:var(--err)">■</b> Bloom false positive · dashed = skipped by its Bloom filter.' }), stats, log);
  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 30) log.lastChild.remove(); }
  function report(r) {
    const cost = `${r.reads} file read(s), ${r.bloom} skipped by Bloom filter, ${r.range} skipped by key range`;
    if (r.where === 'memtable') say(`get(${r.k}) → ${r.found.del ? 'deleted (tombstone)' : 'found'} in the <b>memtable</b>. No disk read.`);
    else if (r.found) say(`get(${r.k}) → ${r.found.del ? 'tombstone: key is deleted' : 'found'} in ${r.where}. ${cost}.`);
    else say(`get(${r.k}) → not found. ${cost}.`);
  }

  function draw() {
    stage.innerHTML = '';
    const W = narrow ? 360 : 560, F = narrow ? 14 : 12.5, gut = narrow ? 46 : 52, lane = 13, rowH = 3 * lane + 14, top = 34;
    const H = top + 30 + LV * rowH + 6;
    const x = (k) => gut + (k / KEYS) * (W - gut - 8);
    const S_ = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'LSM tree levels' });
    const txt = (s, tx, ty, o) => S_.append(svg('text', Object.assign({ x: tx, y: ty, fill: 'var(--text-3)', style: `font:600 ${F}px var(--sans)`, text: s }, o || {})));
    txt('0', gut, 13); txt('key →', (gut + W) / 2, 13, { 'text-anchor': 'middle' }); txt('99', W - 8, 13, { 'text-anchor': 'end' });
    // memtable
    txt('mem', 4, top + 12, { fill: 'var(--text)' });
    S_.append(svg('rect', { x: gut - 3, y: top - 6, width: W - gut - 5, height: 26, rx: 5, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
    mem.forEach((e) => S_.append(svg('rect', { x: x(e.k), y: top - 1, width: 6, height: 16, rx: 2, fill: e.del ? 'var(--err)' : 'var(--warn)' })));
    levels.forEach((lv, i) => {
      const y0 = top + 34 + i * rowH;
      txt((mode === 'tier' ? 'T' : 'L') + i, 4, y0 + lane * 1.5 + 4, { fill: 'var(--text)' });
      S_.append(svg('line', { x1: gut - 3, y1: y0 + 3 * lane + 5, x2: W - 8, y2: y0 + 3 * lane + 5, stroke: 'var(--border)' }));
      const ends = [];                                   // greedy lane assignment so overlapping files stack
      lv.slice().sort((a, b) => a.min - b.min).forEach((t) => {
        let ln = ends.findIndex((e) => e < t.min); if (ln < 0) ln = ends.length; ends[ln] = t.max; ln = Math.min(ln, 2);
        const x1 = x(t.min), w = Math.max(7, x(t.max) - x1 + 6);
        const fill = t.mark === 'hit' ? 'var(--accent)' : t.mark === 'fp' ? 'var(--err)' : t.fresh ? 'var(--ok)' : 'var(--accent)';
        S_.append(svg('rect', { x: x1, y: y0 + ln * lane, width: w, height: lane - 3, rx: 3, fill, opacity: t.mark === 'hit' || t.mark === 'fp' || t.fresh ? 1 : 0.35,
          stroke: t.mark === 'skip' ? 'var(--text)' : 'none', 'stroke-width': 1.5, 'stroke-dasharray': t.mark === 'skip' ? '3 2' : '' }));
      });
    });
    if (lastGet) { const gx = x(lastGet.k) + 3; S_.append(svg('line', { x1: gx, y1: 18, x2: gx, y2: H - 4, stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' })); }
    stage.append(S_);
    const stored = size(levels.flat()) + mem.size, lv = live().length, files = levels.flat().length;
    const o = {
      'user writes': userWrites, 'entries written to disk': diskWrites,
      'write amp': userWrites ? (diskWrites / userWrites).toFixed(2) + '×' : '–',
      'SSTables': files, 'live keys': lv,
      'space amp': lv ? (stored / lv).toFixed(2) + '×' : '–',
      'last get': lastGet ? (lastGet.where === 'memtable' ? 'memtable' : lastGet.reads + ' read · ' + lastGet.bloom + ' Bloom skip') : '–'
    };
    stats.innerHTML = '';
    Object.entries(o).forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }
  reset(); paintMode();
  for (let i = 0; i < 30; i++) put(rnd());
  log.innerHTML = ''; clearMarks();
  say('30 random keys loaded. Press <b>Put ×16</b> a few times and compare the <b>write amp</b> of the two strategies, then try <b>Get missing</b>.');
  draw();
  ctx.onResize((n) => { narrow = n; draw(); });
});
