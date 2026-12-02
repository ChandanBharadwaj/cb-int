/* Storage & retention: segments roll; closed segments are deleted by retention or compacted by key. The active segment is never touched. */
IA.widget('storage-retention', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-stret-style')) document.head.append(el('style', { id: 'w-stret-style', html: `
.w-stret-segs { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; min-height: 150px; }
.w-stret-seg { border: 1.5px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-width: 0; transition: all .35s; }
.w-stret-seg.active { border-style: dashed; border-color: var(--accent); }
.w-stret-seg.gone { opacity: .3; border-color: var(--err); text-decoration: line-through; }
.w-stret-seg h5 { margin: 0 0 6px; font-family: var(--mono); font-size: 11px; color: var(--text-3); word-break: break-all; font-weight: 600; }
.w-stret-r { display: flex; gap: 6px; font-family: var(--mono); font-size: 12px; border: 1px solid var(--border); border-radius: 7px; padding: 3px 7px; margin-bottom: 4px; background: var(--surface); transition: all .3s; animation: capin .3s ease both; }
.w-stret-r b { color: var(--text-3); font-weight: 500; min-width: 18px; }
.w-stret-r.stale { border-color: var(--err); color: var(--err); text-decoration: line-through; opacity: .7; }
.w-stret-r.tomb { border-color: var(--text-3); border-style: dashed; }
.w-stret-r.hot { border-color: var(--accent); background: var(--accent-soft); }
.w-stret-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
` }));
  const R = (o, k, v, c) => [o, k, v, c || ''];
  const M = {
    del: { name: 'cleanup.policy=delete', steps: [
      { segs: [{ b: 0, a: 1, r: [R(0, 'k1', 'a'), R(1, 'k2', 'b')] }], n: 'Records append to the <b>active segment</b> (dashed). Its file is named after its first offset.' },
      { segs: [{ b: 0, r: [R(0, 'k1', 'a'), R(1, 'k2', 'b'), R(2, 'k3', 'c')] }, { b: 3, a: 1, r: [R(3, 'k1', 'd', 'hot')] }], n: 'The segment reached <code>segment.bytes</code> (here: 3 records): it is <b>closed</b> and a new active segment starts at offset 3.' },
      { segs: [{ b: 0, r: [R(0, 'k1', 'a'), R(1, 'k2', 'b'), R(2, 'k3', 'c')] }, { b: 3, r: [R(3, 'k1', 'd'), R(4, 'k4', 'e'), R(5, 'k2', 'f')] }, { b: 6, a: 1, r: [R(6, 'k5', 'g'), R(7, 'k1', 'h')] }], n: 'Another roll. Old segments are immutable from now on.' },
      { segs: [{ b: 0, g: 1, r: [R(0, 'k1', 'a'), R(1, 'k2', 'b'), R(2, 'k3', 'c')] }, { b: 3, r: [R(3, 'k1', 'd'), R(4, 'k4', 'e'), R(5, 'k2', 'f')] }, { b: 6, a: 1, r: [R(6, 'k5', 'g'), R(7, 'k1', 'h')] }], n: 'The retention check (every 5 min) finds segment 0’s <b>newest</b> timestamp older than <code>retention.ms</code>. The <b>whole file</b> is deleted, all three records at once.' },
      { segs: [{ b: 3, r: [R(3, 'k1', 'd'), R(4, 'k4', 'e'), R(5, 'k2', 'f')] }, { b: 6, a: 1, r: [R(6, 'k5', 'g'), R(7, 'k1', 'h'), R(8, 'k6', 'i')] }], n: 'The <b>log start offset</b> is now 3. A consumer with committed offset 1 gets <code>OFFSET_OUT_OF_RANGE</code> and falls back to <code>auto.offset.reset</code>.' },
      { segs: [{ b: 3, r: [R(3, 'k1', 'd'), R(4, 'k4', 'e'), R(5, 'k2', 'f')] }, { b: 6, a: 1, r: [R(6, 'k5', 'g'), R(7, 'k1', 'h'), R(8, 'k6', 'i')] }], n: 'Keys play no role here: k1 has three versions (d, h, and a deleted one). The active segment is never deleted, however old, until it rolls.' }
    ] },
    cmp: { name: 'cleanup.policy=compact', steps: [
      { segs: [{ b: 0, r: [R(0, 'k1', 'a'), R(1, 'k2', 'b'), R(2, 'k1', 'c')] }, { b: 3, r: [R(3, 'k3', 'x'), R(4, 'k2', 'd'), R(5, 'k3', '∅', 'tomb')] }, { b: 6, a: 1, r: [R(6, 'k1', 'e'), R(7, 'k4', 'f')] }], n: 'A compacted topic. Offset 5 is a <b>tombstone</b> (k3 = null: “k3 deleted”). Closed segments 0 and 3 are “dirty”: never cleaned.' },
      { segs: [{ b: 0, r: [R(0, 'k1', 'a', 'stale'), R(1, 'k2', 'b', 'stale'), R(2, 'k1', 'c', 'hot')] }, { b: 3, r: [R(3, 'k3', 'x', 'stale'), R(4, 'k2', 'd', 'hot'), R(5, 'k3', '∅', 'tomb')] }, { b: 6, a: 1, r: [R(6, 'k1', 'e'), R(7, 'k4', 'f')] }], n: 'The log cleaner builds a map key → latest offset over the <b>closed</b> segments, then marks superseded records. k1@2 survives: its newer version (k1@6) is in the active segment, which the cleaner does not look at yet.' },
      { segs: [{ b: 0, r: [R(2, 'k1', 'c'), R(4, 'k2', 'd'), R(5, 'k3', '∅', 'tomb')] }, { b: 6, a: 1, r: [R(6, 'k1', 'e'), R(7, 'k4', 'f')] }], n: 'It writes a new, smaller segment and swaps it in. <b>Offsets are kept</b> (2, 4, 5): the log now has gaps. Consumers skip them transparently.' },
      { segs: [{ b: 0, r: [R(2, 'k1', 'c'), R(4, 'k2', 'd')] }, { b: 6, a: 1, r: [R(6, 'k1', 'e'), R(7, 'k4', 'f')] }], n: 'After <code>delete.retention.ms</code> (default 1 day) the tombstone is removed too. A consumer that bootstraps later never sees k3 at all.' },
      { segs: [{ b: 0, r: [R(2, 'k1', 'c', 'hot'), R(4, 'k2', 'd', 'hot')] }, { b: 6, a: 1, r: [R(6, 'k1', 'e', 'hot'), R(7, 'k4', 'f', 'hot')] }], n: 'Reading from the start still gives k1 twice (c, then e). The guarantee is “<b>at least</b> the latest value per key”, so consumers must upsert.' }
    ] }
  };
  let mode = 'del', k = 0, gen = 0, running = false;
  const segs = el('div', { class: 'w-stret-segs' });
  const meta = el('div', { class: 'w-stret-meta' });
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-controls' }, mkSeg('Cleanup policy', Object.entries(M).map(([v, m]) => [v, m.name]), mode, (v) => { mode = v; reset(); })),
    el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'partition orders-0 on disk' }), segs, meta),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), cap);
  function draw(s) {
    segs.innerHTML = '';
    s.segs.forEach((g) => segs.append(el('div', { class: 'w-stret-seg' + (g.a ? ' active' : '') + (g.g ? ' gone' : '') },
      el('h5', { text: String(g.b).padStart(20, '0') + '.log' + (g.a ? ' (active)' : '') }),
      g.r.map(([o, kk, v, c]) => el('div', { class: 'w-stret-r ' + c }, el('b', { text: o }), kk + ' = ' + v)))));
    const live = s.segs.filter((g) => !g.g);
    const first = live[0].r[0][0], last = live[live.length - 1].r.slice(-1)[0][0];
    meta.innerHTML = '';
    meta.append(el('span', { class: 'pill', text: 'log start offset ' + first }), el('span', { class: 'pill', text: 'log end offset ' + (last + 1) }), el('span', { class: 'pill', text: live.length + ' segment' + (live.length > 1 ? 's' : '') }));
    cap.firstChild.innerHTML = s.n;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; bStep.disabled = false; draw(M[mode].steps[0]); }
  function step() { const st = M[mode].steps; if (k >= st.length - 1) return false; k++; draw(st[k]); if (k >= st.length - 1) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= M[mode].steps.length - 1) reset();
    if (reduced) { k = M[mode].steps.length - 1; draw(M[mode].steps[k]); bStep.disabled = true; return; }
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen) { await sleep(2600); if (!running || g !== gen || !step()) break; }
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
