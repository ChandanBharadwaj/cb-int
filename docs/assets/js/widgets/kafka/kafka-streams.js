/* Kafka Streams: windowed count for one key. Tumbling / hopping / session windows, grace period, stream time, dropped late records. */
IA.widget('kafka-streams', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-kst-style')) document.head.append(el('style', { id: 'w-kst-style', html: `
.w-kst svg { width: 100%; height: auto; display: block; }
.w-kst .ax { stroke: var(--border); }
.w-kst .tk { fill: var(--text-3); font-size: 10px; font-family: var(--mono); text-anchor: middle; }
.w-kst .win { fill: var(--surface); stroke: var(--accent); stroke-width: 1.5; }
.w-kst .win.closed { stroke: var(--border); fill: var(--surface-2); }
.w-kst .wt { fill: var(--text); font-size: 11px; font-family: var(--mono); text-anchor: middle; }
.w-kst .win.closed + .wt { fill: var(--text-3); }
.w-kst .rec { fill: var(--accent); }
.w-kst .rec.drop { fill: var(--err); }
.w-kst .rec.wait { fill: var(--surface-2); stroke: var(--border); }
.w-kst .now { stroke: var(--ok); stroke-width: 2; stroke-dasharray: 4 3; }
.w-kst .nowt { fill: var(--ok); font-size: 10px; font-family: var(--mono); }
.w-kst-log { font-family: var(--mono); font-size: 12px; margin-top: 6px; color: var(--text-3); min-height: 18px; }
` }));
  const RECS = [2, 7, 11, 4, 16, 23, 9, 27, 31, 14, 33];   // event times (s), in arrival order
  const SIZE = 10, ADV = 5, GAP = 4, MAXT = 40;
  let type = 'tumbling', grace = 0, gen = 0;
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const S = svg('svg', { viewBox: '0 0 700 210', role: 'img', 'aria-label': 'Window timeline' });
  const X = (t) => 30 + t * 16;
  const log = el('div', { class: 'w-kst-log', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
  root.append(el('div', { class: 'w-controls' }, mkSeg('Window type', [['tumbling', 'Tumbling 10s'], ['hopping', 'Hopping 10s/5s'], ['session', 'Session gap 4s']], type, (v) => { type = v; reset(); })),
    el('div', { class: 'w-controls' }, el('span', { class: 'tiny', text: 'grace' }), mkSeg('Grace', [[0, '0 s'], [5, '5 s'], [10, '10 s']], grace, (v) => { grace = v; reset(); })),
    el('div', { class: 'w-stage w-kst' }, S, log), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), cap);
  let k, st, wins, sess, status, dropped;
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function reset() { gen++; k = 0; st = -1; wins = new Map(); sess = []; status = RECS.map(() => 'wait'); dropped = 0; bStep.disabled = false; bPlay.textContent = '▶ Play'; draw(); log.textContent = ''; say('Records arrive left to right in <i>arrival</i> order; dots sit at their <i>event</i> time. Press Step or Play.'); }
  function step() {
    if (k >= RECS.length) return false;
    const t = RECS[k]; st = Math.max(st, t); let msg;
    if (type === 'session') {
      const close = st - grace - GAP;
      const hit = sess.filter((s) => t >= s.s - GAP && t <= s.e + GAP);
      const ns = hit.length ? { s: Math.min(t, ...hit.map((h) => h.s)), e: Math.max(t, ...hit.map((h) => h.e)), n: 1 + hit.reduce((a, h) => a + h.n, 0) } : { s: t, e: t, n: 1 };
      if (ns.e < close) { status[k] = 'drop'; dropped++; msg = `t=${t}: session would end at ${ns.e} < stream time ${st} − gap − grace = ${close} → <b>dropped</b>`; }
      else { sess = sess.filter((s) => !hit.includes(s)); sess.push(ns); status[k] = 'ok'; msg = hit.length ? `t=${t}: merged into session [${ns.s}, ${ns.e}] count=${ns.n}${hit.length > 1 ? ' (<b>bridged two sessions</b>)' : ''}` : `t=${t}: new session [${t}, ${t}]`; }
    } else {
      const adv = type === 'tumbling' ? SIZE : ADV, starts = [];
      for (let s = t - (t % adv); s > t - SIZE; s -= adv) if (s >= 0) starts.push(s);
      const acc = [], late = [];
      starts.forEach((s) => { if (s + SIZE + grace <= st) late.push(s); else { acc.push(s); wins.set(s, (wins.get(s) || 0) + 1); } });
      status[k] = acc.length ? 'ok' : 'drop'; if (!acc.length) dropped++;
      msg = `t=${t} (stream time ${st}): ` + (acc.length ? 'counted in ' + acc.sort((a, b) => a - b).map((s) => `[${s},${s + SIZE})`).join(' ') : '') + (late.length ? ` <b>dropped for</b> ${late.map((s) => `[${s},${s + SIZE})`).join(' ')} (end + grace ≤ ${st})` : '');
    }
    k++; draw(); log.innerHTML = msg;
    if (k >= RECS.length) { bStep.disabled = true; say(`Done. Dropped records: <b>${dropped}</b> (the <code>dropped-records</code> metric). ${grace ? 'More grace keeps late data but delays final results.' : 'Try a 5 s or 10 s grace.'}`); }
    else say(t < st ? 'This record is <b>out of order</b>: its event time is behind stream time.' : 'Stream time advances to the newest event time seen.');
    return true;
  }
  function draw() {
    S.innerHTML = '';
    S.append(svg('line', { class: 'ax', x1: 30, y1: 40, x2: X(MAXT), y2: 40 }));
    for (let t = 0; t <= MAXT; t += 5) S.append(svg('text', { class: 'tk', x: X(t), y: 205, text: t + 's' }), svg('line', { class: 'ax', x1: X(t), y1: 36, x2: X(t), y2: 44 }));
    RECS.forEach((t, i) => { const c = svg('circle', { class: 'rec ' + (status[i] === 'drop' ? 'drop' : status[i] === 'wait' ? 'wait' : ''), cx: X(t), cy: 40 - (i % 2) * 14, r: 6 }); c.append(svg('title', { text: `#${i + 1} t=${t}` })); S.append(c); if (i === k - 1) S.append(svg('circle', { cx: X(t), cy: 40 - (i % 2) * 14, r: 10, fill: 'none', stroke: 'var(--accent)' })); });
    if (st >= 0) S.append(svg('line', { class: 'now', x1: X(st), y1: 10, x2: X(st), y2: 192 }), svg('text', { class: 'nowt', x: Math.min(X(st) + 4, 620), y: 20, text: 'stream time ' + st }));
    if (type === 'session') sess.slice().sort((a, b) => a.s - b.s).forEach((s, i) => { const closed = s.e + GAP + grace <= st; S.append(svg('rect', { class: 'win' + (closed ? ' closed' : ''), x: X(s.s) - 6, y: 70 + (i % 3) * 38, width: X(s.e) - X(s.s) + 12, height: 28, rx: 6 }), svg('text', { class: 'wt', x: (X(s.s) + X(s.e)) / 2, y: 88 + (i % 3) * 38, text: String(s.n) })); });
    else [...wins.entries()].sort((a, b) => a[0] - b[0]).forEach(([s, n]) => { const row = type === 'tumbling' ? 0 : (s / ADV) % 2; const closed = s + SIZE + grace <= st; S.append(svg('rect', { class: 'win' + (closed ? ' closed' : ''), x: X(s) + 1, y: 70 + row * 50, width: SIZE * 16 - 2, height: 36, rx: 6 }), svg('text', { class: 'wt', x: X(s) + SIZE * 8, y: 92 + row * 50, text: `[${s},${s + SIZE}) n=${n}${closed ? ' ✓closed' : ''}` })); });
  }
  bStep.addEventListener('click', () => step());
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => { if (k >= RECS.length) reset(); const g = ++gen; bPlay.textContent = '…'; while (g === gen && step()) await sleep(reduced ? 50 : 1300); if (g === gen) bPlay.textContent = '▶ Play'; });
  reset();
});
