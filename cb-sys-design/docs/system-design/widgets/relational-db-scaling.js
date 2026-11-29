/* Shard-key and resharding simulator: real hashing, hash-mod-N vs logical shards vs time ranges. */
SD.widget('relational-db-scaling', function (root, ctx) {
  const { el, svg } = ctx;
  const L = 64, MAXS = 8, TENANTS = 40;
  let key = 'tenant', mapping = 'logical';
  let rows = [], N = 4, lmap = [], bounds = [], clock = 0, nextId = 1;
  let lastMoved = null, fanout = null, touched = null, narrow = ctx.narrow;

  // FNV-1a followed by a murmur-style finaliser so the low bits are well mixed
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  // Zipf-like tenant sizes: tenant 1 is the whale
  const weights = []; let wsum = 0;
  for (let i = 1; i <= TENANTS; i++) { wsum += 1 / i; weights.push(wsum); }
  function pickTenant() { const x = Math.random() * wsum; for (let i = 0; i < TENANTS; i++) if (x <= weights[i]) return i + 1; return TENANTS; }

  function shardOf(r) {
    if (key === 'time') { let s = 0; for (let i = 0; i < bounds.length; i++) if (r.ts >= bounds[i]) s = i; return s; }
    const h = hash(key === 'tenant' ? 't' + r.t : 'o' + r.id);
    return mapping === 'mod' ? h % N : lmap[h % L];
  }
  function layout() {           // fresh, even placement for the current N
    lmap = []; for (let i = 0; i < L; i++) lmap.push(i % N);
    bounds = []; for (let i = 0; i < N; i++) bounds.push(Math.floor(clock * i / N));
    rows.forEach((r) => { r.moved = false; });
    lastMoved = null; fanout = null; touched = null;
  }
  function insert(n, quiet) {
    rows.forEach((r) => { r.fresh = false; r.moved = false; });
    for (let i = 0; i < n; i++) rows.push({ id: nextId++, t: pickTenant(), ts: clock++, fresh: !quiet });
    touched = null;
  }
  function reset() { rows = []; N = 4; clock = 0; nextId = 1; insert(600, true); layout(); }

  function addShard() {
    if (N >= MAXS) { say('This demo stops at ' + MAXS + ' shards.'); return; }
    const before = rows.map(shardOf);
    N++;
    if (key === 'time') bounds.push(clock);                 // new shard owns "from now on"
    else if (mapping === 'logical') {                        // move whole logical shards to the new database
      const want = Math.floor(L / N);
      for (let got = 0; got < want; got++) {
        const cnt = new Array(N).fill(0); lmap.forEach((p) => cnt[p]++);
        let donor = 0; for (let p = 1; p < N - 1; p++) if (cnt[p] > cnt[donor]) donor = p;
        lmap[lmap.lastIndexOf(donor)] = N - 1;
      }
    }
    let moved = 0;
    rows.forEach((r, i) => { r.fresh = false; r.moved = shardOf(r) !== before[i]; if (r.moved) moved++; });
    lastMoved = moved / rows.length; touched = null; fanout = null;
    const ideal = 1 / N;
    say(key === 'time'
      ? `Added shard S${N}: <b>0 rows moved</b>. It owns only new timestamps, so it will take <b>every new write</b>.`
      : `Added shard S${N}: <b>${Math.round(lastMoved * 100)}% of rows moved</b> (the minimum possible is ${Math.round(ideal * 100)}%). ` + (mapping === 'mod' ? '<code>hash % N</code> changed for almost every key.' : 'Only whole logical shards changed owner; no key was rehashed.'));
  }
  function query() {
    const t = 1 + Math.floor(Math.random() * 5);
    const own = new Set(rows.filter((r) => r.t === t).map(shardOf));
    if (key === 'tenant') { touched = own; fanout = 1; say(`Orders of tenant ${t}: the router hashes the tenant id and asks <b>1 shard</b>.`); }
    else { touched = new Set(Array.from({ length: N }, (_, i) => i)); fanout = N; say(`Orders of tenant ${t}: the shard key is not in the filter, so the router must ask <b>all ${N} shards</b> and merge (rows were on ${own.size}).`); }
  }

  // ---- UI ----
  root.innerHTML = '';
  function seg(label, opts, get, set) {
    const wrap = el('div', { class: 'w-controls' }, el('span', { class: 'muted', text: label, style: { fontSize: '13px' } }));
    const btns = opts.map(([v, l]) => {
      const b = el('button', { class: 'btn', text: l });
      b.addEventListener('click', () => { set(v); layout(); paint(); draw(); say(explain()); });
      wrap.append(b); return [v, b];
    });
    const paint = () => btns.forEach(([v, b]) => { b.classList.toggle('primary', get() === v); b.setAttribute('aria-pressed', get() === v); });
    paint(); return wrap;
  }
  const mapSeg = seg('Mapping', [['mod', 'hash % N'], ['logical', '64 logical shards']], () => mapping, (v) => { mapping = v; });
  root.append(seg('Shard key', [['tenant', 'tenant_id'], ['order', 'order_id'], ['time', 'created_at range']], () => key, (v) => { key = v; mapSeg.style.opacity = v === 'time' ? 0.45 : 1; }), mapSeg);
  const act = el('div', { class: 'w-controls' });
  [['+ 200 writes', true, () => { insert(200); say('200 new orders written. Orange shows where they landed.'); }], ['+ Add shard', false, addShard], ['Query one tenant', false, query], ['Reset', false, () => { reset(); say('Reset to 4 shards.'); }]]
    .forEach(([t, prim, fn]) => { const b = el('button', { class: 'btn' + (prim ? ' primary' : ''), text: t }); b.addEventListener('click', () => { fn(); draw(); }); act.append(b); });
  root.append(act);
  const stage = el('div', { class: 'w-stage' });
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Bars are rows per shard. <b style="color:var(--warn)">■</b> just written · <b style="color:var(--ok)">■</b> moved in by the last reshard · outline = asked by the last query.' }), stats, log);
  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 25) log.lastChild.remove(); }
  function explain() {
    if (key === 'time') return '<b>Range on created_at</b>: old shards go cold and the newest shard takes all writes. Good for archives, bad for write scaling.';
    if (key === 'order') return '<b>order_id</b> spreads rows very evenly, but one tenant\'s orders are scattered over every shard.';
    return '<b>tenant_id</b> keeps each tenant on one shard. The price is skew: the shard holding the biggest tenant is the tallest bar.';
  }

  function draw() {
    stage.innerHTML = '';
    const W = narrow ? 360 : 560, H = 250, F = narrow ? 13.5 : 12.5, top = 26, base = H - 30, pad = 8;
    const S_ = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Rows per shard' });
    const cnt = [], fresh = [], moved = [];
    for (let i = 0; i < N; i++) { cnt.push(0); fresh.push(0); moved.push(0); }
    rows.forEach((r) => { const s = shardOf(r); cnt[s]++; if (r.fresh) fresh[s]++; if (r.moved) moved[s]++; });
    const max = Math.max.apply(null, cnt.concat([1])), colW = (W - 2 * pad) / N, bw = Math.min(colW - 8, 56);
    S_.append(svg('line', { x1: pad, y1: base, x2: W - pad, y2: base, stroke: 'var(--border)' }));
    for (let i = 0; i < N; i++) {
      const cx = pad + colW * (i + 0.5), x = cx - bw / 2, k = (base - top - 16) / max;
      const h = cnt[i] * k, hf = fresh[i] * k, hm = moved[i] * k;
      S_.append(svg('rect', { x, y: base - h, width: bw, height: Math.max(h, 0.5), rx: 3, fill: 'var(--accent)', opacity: 0.4 }));
      if (hm > 0) S_.append(svg('rect', { x, y: base - h, width: bw, height: hm, rx: 3, fill: 'var(--ok)' }));
      if (hf > 0) S_.append(svg('rect', { x, y: base - h, width: bw, height: hf, rx: 3, fill: 'var(--warn)' }));
      if (touched && touched.has(i)) S_.append(svg('rect', { x: x - 3, y: top - 22, width: bw + 6, height: base - top + 25, rx: 5, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
      S_.append(svg('text', { x: cx, y: base - h - 5, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:700 ${F}px var(--mono)`, text: cnt[i] }));
      S_.append(svg('text', { x: cx, y: base + 19, 'text-anchor': 'middle', fill: 'var(--text-3)', style: `font:600 ${F}px var(--sans)`, text: 'S' + (i + 1) }));
    }
    stage.append(S_);
    const avg = rows.length / N;
    const o = { shards: N, rows: rows.length, 'skew (max ÷ avg)': (max / avg).toFixed(2) + '×', 'moved by last reshard': lastMoved == null ? '–' : Math.round(lastMoved * 100) + '%', 'query fan-out': fanout == null ? '–' : fanout + ' of ' + N };
    if (key !== 'time' && mapping === 'logical') { const c = new Array(N).fill(0); lmap.forEach((p) => c[p]++); o['logical shards per DB'] = c.join(' · '); }
    stats.innerHTML = '';
    Object.entries(o).forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }
  reset(); draw(); say(explain());
  ctx.onResize((n) => { narrow = n; draw(); });
});
