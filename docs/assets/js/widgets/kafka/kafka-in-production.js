/* Lag dashboard: 6 partitions, producer rate vs consumers (fixed capacity each), optional hot key. Extra consumers beyond partitions idle. */
IA.widget('kafka-in-production', (root, ctx) => {
  const { el, svg, reduced } = ctx;
  if (!document.getElementById('w-kip-style')) document.head.append(el('style', { id: 'w-kip-style', html: `
.w-kip svg { width: 100%; height: auto; display: block; }
.w-kip .bar { fill: var(--accent); transition: height .3s, y .3s; }
.w-kip .bar.hot { fill: var(--err); }
.w-kip .lbl { fill: var(--text-3); font-size: 11px; font-family: var(--mono); text-anchor: middle; }
.w-kip .val { fill: var(--text); font-size: 11px; font-family: var(--mono); text-anchor: middle; }
.w-kip .ax { stroke: var(--border); }
.w-kip .spark { fill: none; stroke: var(--accent); stroke-width: 2; }
.w-kip-cons { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
.w-kip-cons span { font-family: var(--mono); font-size: 11.5px; padding: 3px 7px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); }
.w-kip-cons span.idle { color: var(--text-3); border-style: dashed; }
.w-kip-cons span.busy { border-color: var(--err); }
.w-kip-stats { display: flex; flex-wrap: wrap; gap: 14px; font-size: 13px; margin-top: 6px; }
.w-kip-stats b.up { color: var(--err); } .w-kip-stats b.dn { color: var(--ok); }
.w-kip input[type=range] { width: 140px; }
` }));
  const P = 6, CAP = 100;               // msg/s one consumer can process
  let rate = 450, cons = 3, hot = false, running = false, simT = 0, acc = 0;
  let lag = new Array(P).fill(0), hist = [];
  const rRate = el('input', { type: 'range', min: 0, max: 1000, step: 50, value: rate, 'aria-label': 'Producer rate' });
  const rCons = el('input', { type: 'range', min: 1, max: 9, step: 1, value: cons, 'aria-label': 'Consumers' });
  const tRate = el('b', { text: rate + ' msg/s' }), tCons = el('b', { text: String(cons) });
  const cbHot = el('input', { type: 'checkbox', 'aria-label': 'Hot key' });
  const bPlay = el('button', { class: 'btn primary', text: '▶ Run' }), bReset = el('button', { class: 'btn', text: '↺ Reset lag' });
  const S = svg('svg', { viewBox: '0 0 640 220', role: 'img', 'aria-label': 'Lag per partition' });
  const consRow = el('div', { class: 'w-kip-cons' }), stats = el('div', { class: 'w-kip-stats', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  rRate.addEventListener('input', () => { rate = +rRate.value; tRate.textContent = rate + ' msg/s'; draw(); });
  rCons.addEventListener('input', () => { cons = +rCons.value; tCons.textContent = String(cons); draw(); });
  cbHot.addEventListener('change', () => { hot = cbHot.checked; draw(); });
  bReset.addEventListener('click', () => { lag.fill(0); hist = []; simT = 0; draw(); });
  bPlay.addEventListener('click', () => {
    if (reduced) { for (let i = 0; i < 60; i++) tick(); draw(); return; }
    running = !running; bPlay.textContent = running ? '⏸ Pause' : '▶ Run';
  });
  if (reduced) bPlay.textContent = '⏩ +60 s';
  root.append(el('div', { class: 'w-controls' }, el('label', { class: 'tiny' }, 'producer ', rRate, ' ', tRate), el('label', { class: 'tiny' }, 'consumers ', rCons, ' ', tCons), el('label', { class: 'tiny' }, cbHot, ' hot key (50% → p0)')),
    el('div', { class: 'w-stage w-kip' }, S, consRow, stats), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bReset), cap);
  const share = () => Array.from({ length: P }, (_, p) => hot ? (p === 0 ? 0.5 : 0.1) : 1 / P);
  const assign = () => { const a = Array.from({ length: cons }, () => []); for (let p = 0; p < P; p++) a[p % cons].push(p); return a; };   // round-robin-like
  function tick() {
    const sh = share(), A = assign();
    for (let p = 0; p < P; p++) lag[p] += rate * sh[p];
    A.forEach((ps) => { let budget = CAP; let open = ps.filter((p) => lag[p] > 0);
      while (budget > 0.01 && open.length) { const each = budget / open.length; open.forEach((p) => { const take = Math.min(each, lag[p]); lag[p] -= take; budget -= take; }); open = open.filter((p) => lag[p] > 0.01); } });
    simT++; hist.push(lag.reduce((a, b) => a + b, 0)); if (hist.length > 120) hist.shift();
  }
  function draw() {
    S.innerHTML = '';
    const total = lag.reduce((a, b) => a + b, 0), max = Math.max(500, ...lag);
    const A = assign(), owner = []; A.forEach((ps, c) => ps.forEach((p) => { owner[p] = c; }));
    for (let p = 0; p < P; p++) { const h = lag[p] / max * 140, x = 20 + p * 52; S.append(svg('rect', { class: 'bar' + (hot && p === 0 ? ' hot' : ''), x, y: 170 - h, width: 38, height: Math.max(h, 1), rx: 3 }), svg('text', { class: 'val', x: x + 19, y: 165 - h, text: Math.round(lag[p]) }), svg('text', { class: 'lbl', x: x + 19, y: 186, text: 'p' + p }), svg('text', { class: 'lbl', x: x + 19, y: 200, text: 'c' + owner[p] })); }
    S.append(svg('line', { class: 'ax', x1: 14, y1: 170, x2: 330, y2: 170 }), svg('text', { class: 'lbl', x: 170, y: 216, text: 'lag per partition (owner consumer)' }));
    S.append(svg('rect', { x: 360, y: 20, width: 270, height: 150, fill: 'var(--surface-2)', stroke: 'var(--border)', rx: 6 }), svg('text', { class: 'lbl', x: 495, y: 186, text: 'total lag, last 120 s' }));
    if (hist.length > 1) { const hm = Math.max(500, ...hist); S.append(svg('polyline', { class: 'spark', points: hist.map((v, i) => `${365 + i * (260 / 119)},${165 - v / hm * 140}`).join(' ') })); }
    consRow.innerHTML = '';
    for (let c = 0; c < cons; c++) { const n = A[c].length; const demand = A[c].reduce((s, p) => s + rate * share()[p], 0); consRow.append(el('span', { class: n === 0 ? 'idle' : demand > CAP ? 'busy' : '', text: `c${c}: ${n ? A[c].map((p) => 'p' + p).join(',') : 'idle'}` })); }
    const capTotal = A.filter((x) => x.length).length * CAP;
    const prev = hist.length > 5 ? hist[hist.length - 6] : 0, trend = total - prev;
    stats.innerHTML = '';
    stats.append(el('span', { html: `t = ${simT}s` }), el('span', { html: `capacity <b>${capTotal}</b> msg/s vs produce <b>${rate}</b>` }), el('span', { html: `total lag <b class="${trend > 1 ? 'up' : trend < -1 ? 'dn' : ''}">${Math.round(total)}</b> ${trend > 1 ? '↑' : trend < -1 ? '↓' : '→'}` }));
    const idle = Math.max(0, cons - P);
    cap.firstChild.innerHTML = idle ? `<b>${idle} consumer(s) idle</b>: a group never uses more consumers than partitions (${P}).`
      : hot && A[owner[0]].length && rate * 0.5 > CAP ? `Partition p0 receives ${rate * 0.5} msg/s but one consumer handles ${CAP}. <b>No number of consumers fixes a hot key.</b>`
      : rate > capTotal ? `Producers outpace the group by ${rate - capTotal} msg/s: lag grows linearly. Add consumers (up to ${P}) or speed up processing.`
      : 'The group keeps up; any backlog drains at (capacity − produce rate).';
  }
  ctx.loop((dt) => { if (!running) return; acc += dt; if (acc >= 350) { acc = 0; tick(); draw(); } });
  draw();
});
