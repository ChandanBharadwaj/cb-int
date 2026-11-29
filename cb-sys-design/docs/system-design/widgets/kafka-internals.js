/* Consumer group over 4 partitions: real Kafka murmur2 key partitioning, per-partition
   committed offset / position / log end, periodic commits, crash replay (duplicates),
   and eager vs cooperative (sticky) rebalancing. */
SD.widget('kafka-internals', function (root, ctx) {
  const { el, svg } = ctx;
  const P = 4, WIN = 40, PRODUCE = 6, RATE = 2.5, COMMIT_EVERY = 3, PAUSE = 2.5, SESSION = 4, MAXC = 4;
  const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ec4899'];

  // Kafka's murmur2 (org.apache.kafka.common.utils.Utils.murmur2), 32-bit.
  function murmur2(str) {
    const d = new TextEncoder().encode(str), len = d.length, m = 0x5bd1e995;
    let h = 0x9747b28c ^ len, i = 0;
    for (; i + 4 <= len; i += 4) {
      let k = d[i] | (d[i + 1] << 8) | (d[i + 2] << 16) | (d[i + 3] << 24);
      k = Math.imul(k, m); k ^= k >>> 24; k = Math.imul(k, m);
      h = Math.imul(h, m) ^ k;
    }
    const rem = len & 3;
    if (rem === 3) h ^= d[i + 2] << 16;
    if (rem >= 2) h ^= d[i + 1] << 8;
    if (rem >= 1) { h ^= d[i]; h = Math.imul(h, m); }
    h ^= h >>> 13; h = Math.imul(h, m); h ^= h >>> 15;
    return h;
  }
  const partitionOf = (key) => (murmur2(key) & 0x7fffffff) % P;
  const KEYS = Array.from({ length: 12 }, (_, i) => 'user-' + i);

  // ---- simulation state (survives layout rebuilds)
  const parts = Array.from({ length: P }, (_, i) => ({ id: i, leo: 0, pos: 0, committed: 0, maxDone: 0, owner: null, pausedUntil: 0 }));
  let members = [], nextId = 1, now = 0, prodAcc = 0, mode = 'coop', hot = false;
  const st = { produced: 0, processed: 0, dup: 0, rebalances: 0, idle: 0, lastKey: '—' };
  let logBox = null;
  function say(t) { if (!logBox) return; logBox.prepend(el('div', { html: t })); while (logBox.children.length > 30) logBox.lastChild.remove(); }
  const alive = () => members.filter((m) => !m.dead);
  const name = (m) => 'C' + m.id;

  function target() { // sticky: keep current owners up to their quota, hand out the rest
    const ms = alive(); const out = new Array(P).fill(null);
    if (!ms.length) return out;
    const cnt = new Map(ms.map((m) => [m, parts.filter((p) => p.owner === m).length]));
    const order = ms.slice().sort((a, b) => cnt.get(b) - cnt.get(a));
    const quota = new Map(order.map((m, i) => [m, Math.floor(P / ms.length) + (i < P % ms.length ? 1 : 0)]));
    const kept = new Map(ms.map((m) => [m, 0]));
    parts.forEach((p) => { if (p.owner && !p.owner.dead && kept.get(p.owner) < quota.get(p.owner)) { out[p.id] = p.owner; kept.set(p.owner, kept.get(p.owner) + 1); } });
    parts.forEach((p) => { if (!out[p.id]) { const m = order.find((x) => kept.get(x) < quota.get(x)); out[p.id] = m; kept.set(m, kept.get(m) + 1); } });
    return out;
  }
  function rebalance(why) {
    const t = target(); let moved = 0, paused = 0;
    parts.forEach((p) => {
      const moves = t[p.id] !== p.owner;
      if (moves) moved++;
      if (moves || mode === 'eager') {
        if (p.owner && !p.owner.dead) p.committed = p.pos;   // commit in onPartitionsRevoked
        p.pos = p.committed;                                 // new owner starts at the committed offset
        if (t[p.id]) { p.pausedUntil = now + PAUSE; paused++; }
      }
      p.owner = t[p.id];
    });
    st.rebalances++;
    say('<b>Rebalance</b> (' + (mode === 'eager' ? 'eager' : 'cooperative') + ', ' + why + '): ' + moved + ' partition(s) change owner, <b>' + paused + ' of ' + P + ' paused</b> for ' + PAUSE + ' s.');
  }
  function addMember() { if (alive().length >= MAXC) return; const m = { id: nextId++, acc: 0, rr: 0, commitAt: now + COMMIT_EVERY, dead: false }; m.color = COLORS[(m.id - 1) % COLORS.length]; members.push(m); rebalance(name(m) + ' joined'); }
  function leave() { const ms = alive(); if (!ms.length) return; const m = ms[ms.length - 1]; parts.forEach((p) => { if (p.owner === m) { p.committed = p.pos; } }); m.dead = true; members = members.filter((x) => x !== m); rebalance(name(m) + ' left cleanly'); }
  function crash() {
    const ms = alive(); if (!ms.length) return; const m = ms[Math.floor(Math.random() * ms.length)];
    m.dead = true; m.deadAt = now;
    const lost = parts.filter((p) => p.owner === m).reduce((a, p) => a + (p.pos - p.committed), 0);
    say('✖ <b>' + name(m) + ' crashed</b> with ' + lost + ' processed-but-uncommitted record(s). Its partitions stall until the session timeout (' + SESSION + ' s).');
  }
  function tick(dt) {
    now += dt;
    prodAcc += dt * PRODUCE;
    while (prodAcc >= 1) {
      prodAcc -= 1;
      const key = hot && Math.random() < 0.7 ? KEYS[0] : KEYS[Math.floor(Math.random() * KEYS.length)];
      const p = parts[partitionOf(key)]; p.leo++; st.produced++; st.lastKey = key + ' → P' + p.id;
    }
    members.slice().forEach((m) => {
      if (m.dead) { if (now - m.deadAt >= SESSION) { members = members.filter((x) => x !== m); rebalance(name(m) + ' timed out'); } return; }
      m.acc += dt * RATE;
      while (m.acc >= 1) {
        m.acc -= 1;
        const mine = parts.filter((p) => p.owner === m && p.pausedUntil <= now && p.pos < p.leo);
        if (!mine.length) { m.acc = 0; break; }
        const p = mine[m.rr++ % mine.length];
        if (p.pos < p.maxDone) st.dup++; else p.maxDone = p.pos + 1;   // offset seen before => duplicate work
        p.pos++; st.processed++;
      }
      if (now >= m.commitAt) { m.commitAt = now + COMMIT_EVERY; parts.forEach((p) => { if (p.owner === m && p.pausedUntil <= now) p.committed = p.pos; }); }
    });
    parts.forEach((p) => { if (!p.owner || p.owner.dead || p.pausedUntil > now) st.idle += dt; });
  }

  // ---- view
  let loopH = null, update = null;
  function build(narrow) {
    if (loopH) loopH.stop();
    root.innerHTML = '';
    const W = narrow ? 360 : 560, F = narrow ? 14 : 12.5, ROW = narrow ? 36 : 32, X0 = narrow ? 34 : 40, X1 = narrow ? 258 : 430, BH = narrow ? 18 : 16;
    const CY = 10 + P * ROW + 8, CH = narrow ? 48 : 44, H = CY + CH + 6;
    const modeBtn = el('button', { class: 'btn', text: '' });
    const hotBtn = el('button', { class: 'btn', text: '' });
    const paint = () => { modeBtn.textContent = 'Rebalance: ' + (mode === 'eager' ? 'eager' : 'cooperative'); hotBtn.textContent = 'Hot key: ' + (hot ? 'on' : 'off'); };
    modeBtn.addEventListener('click', () => { mode = mode === 'eager' ? 'coop' : 'eager'; paint(); say('Protocol set to <b>' + (mode === 'eager' ? 'eager: every partition is revoked on each rebalance' : 'cooperative: only partitions that move are revoked') + '</b>.'); });
    hotBtn.addEventListener('click', () => { hot = !hot; paint(); say(hot ? '70% of records now use key <b>user-0</b> → P' + partitionOf('user-0') + '. Adding consumers will not help that partition.' : 'Keys are uniform again.'); });
    const mk = (t, f, cls) => { const b = el('button', { class: 'btn' + (cls ? ' ' + cls : ''), text: t }); b.addEventListener('click', () => { f(); if (update) update(); }); return b; };
    const controls = el('div', { class: 'w-controls' }, mk('+ Consumer', addMember, 'primary'), mk('− Leave', leave), mk('✖ Crash one', crash), modeBtn, hotBtn);
    if (ctx.reduced) controls.append(mk('Step 1 s', () => { for (let i = 0; i < 10; i++) tick(0.1); }));
    paint();
    const S = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Four partitions with committed offset, position and lag, and the consumers that own them' });
    const font = (w) => 'font:' + (w || 600) + ' ' + F + 'px var(--mono)';
    const rows = parts.map((p, i) => {
      const y = 10 + i * ROW;
      const g = { own: svg('text', { x: X1 + 8, y: y + BH - 4, style: font(700) }) };
      S.append(svg('text', { x: 2, y: y + BH - 4, fill: 'var(--text-2)', style: font(700), text: 'P' + i }),
        svg('rect', { x: X0, y, width: X1 - X0, height: BH, rx: 4, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
      ['ok', 'warn', 'accent'].forEach((c) => { g[c] = svg('rect', { y: y + 1, height: BH - 2, fill: 'var(--' + c + ')', opacity: c === 'accent' ? 0.55 : 0.85 }); S.append(g[c]); });
      S.append(g.own);
      return g;
    });
    const gC = svg('g'); S.append(gC);
    const stage = el('div', { class: 'w-stage' }, S);
    stage.append(el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Each bar is the last ' + WIN + ' offsets of one partition: <b style="color:var(--ok)">■</b> committed · <b style="color:var(--warn)">■</b> processed, not yet committed · <b style="color:var(--accent)">■</b> lag. Right: owner and lag.' }));
    const stats = el('div', { class: 'w-stats' });
    logBox = el('div', { class: 'w-log', 'aria-live': 'polite' });
    root.append(controls, stage, stats, logBox);

    update = function () {
      parts.forEach((p, i) => {
        const g = rows[i], base = Math.max(0, p.leo - WIN), span = Math.max(WIN, 1);
        const x = (o) => X0 + Math.max(0, Math.min(1, (o - base) / span)) * (X1 - X0);
        const a = x(p.committed), b = x(p.pos), c = x(p.leo);
        g.ok.setAttribute('x', X0); g.ok.setAttribute('width', Math.max(0, a - X0));
        g.warn.setAttribute('x', a); g.warn.setAttribute('width', Math.max(0, b - a));
        g.accent.setAttribute('x', b); g.accent.setAttribute('width', Math.max(0, c - b));
        const lag = p.leo - p.pos;
        let t, col = 'var(--text-3)';
        if (!p.owner) t = 'no owner';
        else if (p.owner.dead) { t = '☠ ' + name(p.owner); col = 'var(--err)'; }
        else if (p.pausedUntil > now) { t = '⏸ → ' + name(p.owner); col = 'var(--warn)'; }
        else { t = name(p.owner) + ' lag ' + lag; col = p.owner.color; }
        g.own.textContent = t; g.own.setAttribute('fill', col);
      });
      gC.innerHTML = '';
      const bw = (W - 8) / MAXC - 6;
      members.forEach((m, i) => {
        const x = 4 + i * (bw + 6), own = parts.filter((p) => p.owner === m).map((p) => p.id);
        gC.append(svg('rect', { x, y: CY, width: bw, height: CH, rx: 8, fill: 'var(--surface-2)', stroke: m.dead ? 'var(--err)' : m.color, 'stroke-width': 2, 'stroke-dasharray': m.dead ? '5 4' : '' }),
          svg('text', { x: x + bw / 2, y: CY + CH * 0.42, 'text-anchor': 'middle', fill: m.dead ? 'var(--err)' : m.color, style: font(700), text: (m.dead ? '☠ ' : '') + name(m) }),
          svg('text', { x: x + bw / 2, y: CY + CH * 0.82, 'text-anchor': 'middle', fill: 'var(--text-2)', style: font(500), text: own.length ? 'P ' + own.join(',') : '—' }));
      });
      if (!members.length) gC.append(svg('text', { x: W / 2, y: CY + CH * 0.6, 'text-anchor': 'middle', fill: 'var(--text-3)', style: font(600), text: 'no consumers: lag only grows' }));
      const maxLag = Math.max.apply(null, parts.map((p) => p.leo - p.pos));
      const o = { produced: st.produced, processed: st.processed, duplicates: st.dup, 'max lag': maxLag, rebalances: st.rebalances, 'idle partition-seconds': st.idle.toFixed(1), 'last key': st.lastKey };
      stats.innerHTML = '';
      Object.keys(o).forEach((k) => stats.append(el('span', { class: 'w-stat', html: k + ': <b>' + o[k] + '</b>' })));
    };
    update();
    if (!ctx.reduced) loopH = ctx.loop((dt) => { tick(Math.min(dt, 100) / 1000); update(); });
  }

  build(ctx.narrow);
  ctx.onResize(build);
  addMember(); addMember();
  parts.forEach((p) => { p.pausedUntil = 0; }); st.rebalances = 0; st.idle = 0; if (logBox) logBox.innerHTML = '';
  say('Keys map to partitions with murmur2: ' + KEYS.slice(0, 6).map((k) => k + '→P' + partitionOf(k)).join(', ') + ' …');
  say('Tip: crash a consumer just before it commits, then switch to eager and add a consumer. Compare <b>duplicates</b> and <b>idle partition-seconds</b>.');
  if (update) update();
});
