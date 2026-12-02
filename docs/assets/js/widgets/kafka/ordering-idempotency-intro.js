/* Beginner intro: events routed to counters (partitions) by key; a repeated receipt number is rejected. */
IA.widget('ordering-idempotency-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-ordii-style')) document.head.append(el('style', { id: 'w-ordii-style', html: `
.w-ordii-g { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.w-ordii-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-height: 96px; }
.w-ordii-c h5 { margin: 0 0 6px; font-size: 12px; font-family: var(--mono); }
.w-ordii-m { display: inline-block; font-family: var(--mono); font-size: 11.5px; border: 1.5px solid var(--accent); border-radius: 6px; padding: 2px 6px; margin: 2px; background: var(--surface); animation: capin .3s ease both; }
.w-ordii-m.dup { border-color: var(--err); color: var(--err); text-decoration: line-through; }
.w-ordii-q { text-align: center; font-family: var(--mono); font-size: 13px; min-height: 22px; margin-bottom: 8px; }
` }));
  const cs = ['partition 0', 'partition 1', 'partition 2'].map((t) => el('div', { class: 'w-ordii-c' }, el('h5', { text: t }), el('div', {})));
  const q = el('div', { class: 'w-ordii-q', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press “Show me” to route events by key.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(q, el('div', { class: 'w-ordii-g' }, cs), el('div', { class: 'w-controls', style: { marginTop: '12px', justifyContent: 'center' } }, btn), cap);
  const EV = [['ana: created', 0], ['ben: created', 2], ['ana: paid', 0], ['cy: created', 1], ['ben: paid', 2], ['ana: shipped', 0], ['ana: paid', 0, 1]];
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen; cs.forEach((c) => { c.lastChild.innerHTML = ''; });
    for (const [t, p, dup] of EV) {
      q.textContent = 'key “' + t.split(':')[0] + '” → partition ' + p;
      cs[p].lastChild.append(el('span', { class: 'w-ordii-m' + (dup ? ' dup' : ''), text: t }));
      cap.firstChild.textContent = dup ? 'A replay delivers “ana: paid” again. The consumer has already seen that event id, so it skips it: idempotent.' : 'Same key, same partition: ana’s events line up in order, while ben and cy are handled in parallel.';
      if (!reduced) { await sleep(1300); if (g !== gen) return; }
    }
  });
});
