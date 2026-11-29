/* Paste lifecycle: random base62 keys, lazy expiry on read, batch sweeper, atomic burn-after-read. */
SD.widget('pastebin', function (root, ctx) {
  const { el, svg } = ctx;
  const ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // Real key generation: cryptographic random bytes, rejection sampling so all 62 symbols are equally likely.
  function newKey(n) {
    let out = '';
    const buf = new Uint8Array(1);
    while (out.length < n) { crypto.getRandomValues(buf); if (buf[0] < 248) out += ALPHA[buf[0] % 62]; }
    return out;
  }
  // ---- the "backend": a metadata table and a blob store ----
  let now = 0, auto = true, lastSweep = 0;
  const meta = new Map();   // key -> { key, created, exp, burn, status, size, sweptAt }
  const blobs = new Map();  // key -> size in bytes
  const order = [];         // keys in creation order, for drawing
  const count = { ok: 0, gone: 0, swept: 0 };
  const SWEEP_EVERY = 20, BATCH = 3;

  function create(ttl, burn) {
    let key = newKey(6);
    while (meta.has(key)) key = newKey(6);                 // primary key rejects a clash
    const size = 2000 + Math.floor(Math.random() * 30000);
    blobs.set(key, size);                                  // 1. blob first
    meta.set(key, { key, created: now, exp: now + ttl, burn, status: 'ACTIVE', size, sweptAt: null }); // 2. row
    order.push(key);
    say(`POST → <code>${key}</code> ${burn ? '(burn after read, ' : '('}expires in ${ttl} s, ${ctx.fmt.bytes(size)})`);
    render();
  }
  function read(key, who) {
    const row = meta.get(key);
    const tag = who ? who + ': ' : '';
    if (!row || row.sweptAt !== null) { count.gone++; return say(`${tag}GET <code>${key}</code> → <b style="color:var(--err)">404</b> (no row)`); }
    if (row.status !== 'ACTIVE') { count.gone++; return say(`${tag}GET <code>${key}</code> → <b style="color:var(--err)">404</b> (already burned: UPDATE matched 0 rows)`); }
    if (row.exp <= now) { count.gone++; return say(`${tag}GET <code>${key}</code> → <b style="color:var(--warn)">404</b> (lazy expiry: row is ${Math.round(now - row.exp)} s past expires_at, blob still stored)`); }
    if (row.burn) { row.status = 'BURNED'; row.exp = now; count.ok++; return say(`${tag}GET <code>${key}</code> → <b style="color:var(--ok)">200</b> and burned (conditional UPDATE matched 1 row)`); }
    count.ok++; say(`${tag}GET <code>${key}</code> → <b style="color:var(--ok)">200</b> (${Math.round(row.exp - now)} s left)`);
  }
  function sweep(manual) {
    lastSweep = now;
    const batch = order.map((k) => meta.get(k)).filter((r) => r.sweptAt === null && r.exp <= now).sort((a, b) => a.exp - b.exp).slice(0, BATCH);
    batch.forEach((r) => { blobs.delete(r.key); r.sweptAt = now; count.swept++; });   // blob first, then row
    if (batch.length || manual) say(`Sweeper: ${batch.length ? 'deleted ' + batch.map((r) => '<code>' + r.key + '</code>').join(', ') + ' (blob, then row)' : 'nothing expired'}`);
    render();
  }
  function tick(sec) {
    now += sec;
    if (auto && now - lastSweep >= SWEEP_EVERY) sweep(false);
    // forget swept rows a little later so the picture stays small
    for (let i = order.length - 1; i >= 0; i--) { const r = meta.get(order[i]); if (r.sweptAt !== null && now - r.sweptAt > 6) { meta.delete(order[i]); order.splice(i, 1); } }
    render();
  }

  // ---- UI ----
  const btn = (text, fn, cls) => { const b = el('button', { class: 'btn' + (cls ? ' ' + cls : ''), text }); b.addEventListener('click', fn); return b; };
  const autoBtn = btn('Auto sweeper: on', () => { auto = !auto; autoBtn.textContent = 'Auto sweeper: ' + (auto ? 'on' : 'off'); });
  root.append(el('div', { class: 'w-controls' },
    btn('+ Paste, 15 s', () => create(15, false), 'primary'),
    btn('+ Paste, 45 s', () => create(45, false)),
    btn('+ Burn paste', () => create(45, true)),
    btn('Race 2 readers', race),
    btn('Sweep now', () => sweep(true)),
    autoBtn,
    btn('+5 s', () => tick(5))));
  const stage = el('div', { class: 'w-stage' });
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, stats, log);
  stage.after(el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: '<b style="color:var(--ok)">■</b> live · <b style="color:var(--accent)">■</b> burn-after-read · <b style="color:var(--warn)">■</b> expired, hidden, bytes still stored · <b style="color:var(--text-3)">■</b> swept. Tap a row to read it.' }));
  function say(t) { log.prepend(el('div', { html: `<span class="muted">t=${Math.round(now)}s</span> ${t}` })); while (log.children.length > 30) log.lastChild.remove(); render(); }
  function race() {
    let row = order.map((k) => meta.get(k)).find((r) => r.burn && r.status === 'ACTIVE' && r.exp > now);
    if (!row) { create(45, true); row = meta.get(order[order.length - 1]); }
    read(row.key, 'Reader A'); read(row.key, 'Reader B');
  }

  let narrow = ctx.narrow;
  function render() {
    const W = narrow ? 360 : 560, RH = narrow ? 44 : 36, MAX = narrow ? 6 : 8, F = narrow ? 14 : 13;
    const X0 = narrow ? 8 : 150, BW = W - X0 - 8, PAST = 20, SPAN = 70;
    const rows = order.slice(-MAX).map((k) => meta.get(k));
    const H = 26 + Math.max(rows.length, 3) * RH + 6;
    const x = (t) => X0 + Math.max(0, Math.min(1, (t - (now - PAST)) / SPAN)) * BW;
    const S = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Paste lifetimes on a timeline' });
    S.append(svg('line', { x1: x(now), y1: 20, x2: x(now), y2: H - 2, stroke: 'var(--text-3)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
    S.append(svg('text', { x: x(now), y: 14, 'text-anchor': 'middle', fill: 'var(--text-3)', style: `font:600 ${F}px var(--sans)`, text: 'now · t = ' + Math.round(now) + ' s' }));
    if (!rows.length) S.append(svg('text', { x: W / 2, y: 26 + RH * 1.5, 'text-anchor': 'middle', fill: 'var(--text-3)', style: `font:${F}px var(--sans)`, text: 'No pastes yet. Create one.' }));
    rows.forEach((r, i) => {
      const y = 26 + i * RH;
      const swept = r.sweptAt !== null, dead = !swept && r.exp <= now;
      const col = swept ? 'var(--text-3)' : dead ? 'var(--warn)' : r.burn ? 'var(--accent)' : 'var(--ok)';
      const label = swept ? 'swept' : r.status === 'BURNED' ? 'burned · bytes kept' : dead ? 'expired · bytes kept' : (r.burn ? 'burn · ' : 'live · ') + Math.ceil(r.exp - now) + ' s';
      const g = svg('g', { style: 'cursor:pointer' });
      const by = narrow ? y + 20 : y + 8, bh = narrow ? 14 : 18;
      g.append(svg('rect', { x: 0, y: y, width: W, height: RH - 2, fill: 'transparent' }));
      g.append(svg('rect', { x: X0, y: by, width: BW, height: bh, rx: 4, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
      const end = swept ? r.sweptAt : dead ? now : r.exp;
      if (x(end) > x(r.created)) g.append(svg('rect', { x: x(r.created), y: by, width: Math.max(2, x(Math.min(end, r.exp)) - x(r.created)), height: bh, rx: 4, fill: swept ? 'var(--text-3)' : r.burn ? 'var(--accent)' : 'var(--ok)', opacity: swept ? 0.35 : dead ? 0.45 : 0.9 }));
      if ((dead || swept) && x(end) > x(r.exp)) g.append(svg('rect', { x: x(r.exp), y: by, width: Math.max(2, x(end) - x(r.exp)), height: bh, fill: swept ? 'var(--text-3)' : 'var(--warn)', opacity: swept ? 0.35 : 0.95 }));
      g.append(svg('text', { x: narrow ? X0 : 6, y: narrow ? y + 14 : by + 14, fill: 'var(--text)', style: `font:600 ${F}px var(--mono)`, text: r.key }));
      g.append(svg('text', { x: narrow ? W - 8 : X0 - 8, y: narrow ? y + 14 : by + 14, 'text-anchor': 'end', fill: col, style: `font:600 ${narrow ? F : 12}px var(--sans)`, text: narrow ? label : label.replace(' · bytes kept', '') }));
      g.addEventListener('click', () => read(r.key));
      S.append(g);
    });
    stage.innerHTML = ''; stage.append(S);
    let live = 0, deadN = 0, liveB = 0, deadB = 0;
    meta.forEach((r) => { if (r.sweptAt !== null) return; if (r.exp > now) { live++; liveB += r.size; } else { deadN++; deadB += r.size; } });
    stats.innerHTML = '';
    [['readable', live], ['hidden, not yet deleted', deadN], ['dead bytes stored', ctx.fmt.bytes(deadB)], ['reads 200 / 404', count.ok + ' / ' + count.gone], ['swept', count.swept]]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }

  create(15, false); now = 6; create(45, false); now = 10; create(45, true);
  say('Clock runs at 1 s per second. The sweeper wakes every ' + SWEEP_EVERY + ' s and deletes at most ' + BATCH + ' pastes per run.');
  let acc = 0;
  if (!ctx.reduced) ctx.loop((dt) => { acc += dt; if (acc >= 1000) { acc = 0; tick(1); } });
  ctx.onResize((n) => { narrow = n; render(); });
});
