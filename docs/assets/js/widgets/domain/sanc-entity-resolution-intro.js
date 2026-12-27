/* Beginner intro: move the link threshold and watch six records fall into clusters. */
IA.widget('sanc-entity-resolution-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-seri-style')) document.head.append(el('style', { id: 'w-seri-style', html: `
.w-seri-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; margin: 8px 0 10px; }
.w-seri-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); font-size: 12.5px; }
.w-seri-c.bad { border-color: var(--err); } .w-seri-c.good { border-color: var(--ok); }
.w-seri-c h5 { margin: 0 0 5px; font-size: 12px; color: var(--text-3); }
.w-seri-r { border: 1px solid var(--border); background: var(--surface); border-radius: 8px; padding: 4px 7px; margin: 4px 0; overflow-wrap: anywhere; }
.w-seri-r b { display: block; } .w-seri-r .tiny { display: block; }
` }));
  // truth: 0-2 Blue Heron, 3-4 Blue Harbor, 5 stands alone
  const R = [['Blue Heron Trading Ltd', 'reg. 77120 · Port Alba', 0], ['BLUE HERON TRDG', 'reg. 77120 · no address', 0], ['Blue Heron Trading', 'no reg. · Port Alba', 0], ['Blue Harbor Trading Ltd', 'reg. 80456 · Port Alba', 1], ['Blue Harbor Trdg Limited', 'reg. 80456 · Port Alba', 1], ['Redwood Marine SA', 'reg. 1503 · Lindholm', 2]];
  const S = [[0, 1, 0.94], [0, 2, 0.88], [3, 4, 0.95], [2, 3, 0.79], [1, 2, 0.74], [2, 4, 0.71], [0, 3, 0.35], [1, 3, 0.20]];
  let t = 0.85;
  const out = el('output', { text: '0.85' });
  const r = el('input', { type: 'range', min: '0.70', max: '0.99', step: '0.01', value: '0.85', 'aria-label': 'Link threshold' });
  r.addEventListener('input', () => { t = +r.value; out.textContent = t.toFixed(2); draw(); });
  const grid = el('div', { class: 'w-seri-g' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    const p = R.map((_, i) => i), f = (x) => (p[x] === x ? x : f(p[x]));
    S.forEach(([a, b, s]) => { if (s >= t) { const x = f(a), y = f(b); p[Math.max(x, y)] = Math.min(x, y); } });
    const m = new Map(); R.forEach((_, i) => { const k = f(i); m.set(k, [...(m.get(k) || []), i]); });
    let over = false, under = false; grid.innerHTML = '';
    [...m.values()].forEach((ids, j) => {
      const mixed = new Set(ids.map((i) => R[i][2])).size > 1, split = !mixed && R.filter((x) => x[2] === R[ids[0]][2]).length > ids.length;
      over = over || mixed; under = under || split;
      grid.append(el('div', { class: 'w-seri-c ' + (mixed ? 'bad' : split ? '' : 'good') }, el('h5', { text: `Party ${j + 1}${mixed ? ': two companies mixed' : split ? ': incomplete' : ''}` }), ids.map((i) => el('div', { class: 'w-seri-r' }, el('b', { text: R[i][0] }), el('span', { class: 'tiny', text: R[i][1] })))));
    });
    cap.className = 'caption ' + (over ? 'err' : under ? 'warn' : 'ok');
    cap.firstChild.textContent = over ? 'Over-merge. One weak link (0.79) chained Heron and Harbor together, although their registration numbers differ. A hit on one would freeze both.' : under ? 'Under-merge. Records of the same company stay apart, so a hit on one does not stop the other.' : 'Six records, three real parties. The strong links share a registration number or a full name plus address.';
  }
  root.append(el('div', { class: 'tiny', text: 'Six records from different systems. Move the threshold: pairs that score at least this much are linked.' }), el('div', { class: 'w-controls', style: { margin: '8px 0 0' } }, el('label', {}, 'Link at', r, out)), grid, cap); draw();
});
