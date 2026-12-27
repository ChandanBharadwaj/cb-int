/* Beginner intro: read "10m xs 5m" on a number line; pick a loss and see which slice the reinsurer pays. */
IA.widget('re-treaty-types-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-retti-style')) document.head.append(el('style', { id: 'w-retti-style', html: `
.w-retti svg { display: block; width: 100%; height: auto; max-width: 560px; }
.w-retti text { font-size: 11px; fill: var(--text-3); font-family: var(--mono); }
.w-retti .z { fill: var(--surface-2); stroke: var(--border); }
.w-retti .zr { fill: var(--accent-soft); stroke: var(--accent); }
.w-retti .l0 { fill: var(--text-3); }
.w-retti .l1 { fill: var(--accent); }
` }));
  const RET = 5, LIM = 10, MAX = 25, X0 = 10, W = 300;
  const x = (m) => X0 + m / MAX * W;
  let loss = 8;
  const s = svg('svg', { viewBox: '0 0 320 96', role: 'img', 'aria-label': 'Layer 10m xs 5m on a scale from 0 to 25m' });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Loss amount' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [3, 8, 12, 20].forEach((v) => { const b = el('button', { text: 'Loss ' + v + 'm', class: v === loss ? 'on' : '' }); b.addEventListener('click', () => { loss = v; [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); draw(); }); seg.append(b); });
  function draw() {
    const rec = Math.min(Math.max(loss - RET, 0), LIM), above = Math.max(loss - RET - LIM, 0);
    s.innerHTML = '';
    s.append(
      svg('rect', { class: 'z', x: x(0), y: 22, width: x(RET) - x(0), height: 30 }),
      svg('rect', { class: 'zr', x: x(RET), y: 22, width: x(RET + LIM) - x(RET), height: 30 }),
      svg('rect', { class: 'z', x: x(RET + LIM), y: 22, width: x(MAX) - x(RET + LIM), height: 30 }),
      svg('text', { x: x(2.5), y: 15, 'text-anchor': 'middle', text: 'cedent' }),
      svg('text', { x: x(10), y: 15, 'text-anchor': 'middle', text: '10m xs 5m' }),
      svg('text', { x: x(20), y: 15, 'text-anchor': 'middle', text: 'cedent again' }),
      svg('rect', { class: 'l0', x: x(0), y: 30, width: x(Math.min(loss, RET)) - x(0), height: 14 }));
    if (rec > 0) s.append(svg('rect', { class: 'l1', x: x(RET), y: 30, width: x(RET + rec) - x(RET), height: 14 }));
    if (above > 0) s.append(svg('rect', { class: 'l0', x: x(RET + LIM), y: 30, width: x(loss) - x(RET + LIM), height: 14 }));
    [0, 5, 15, 25].forEach((m) => s.append(svg('text', { x: x(m), y: 68, 'text-anchor': m === 0 ? 'start' : m === 25 ? 'end' : 'middle', text: m + 'm' })));
    s.append(svg('text', { x: x(RET), y: 84, 'text-anchor': 'middle', text: 'attach' }), svg('text', { x: x(RET + LIM), y: 84, 'text-anchor': 'middle', text: 'exhaust' }));
    cap.firstChild.textContent = rec === 0 ? `A ${loss}m loss stays below the 5m retention. The reinsurer pays nothing.`
      : above > 0 ? `A ${loss}m loss: cedent 5m, reinsurer the full 10m limit, and the ${above}m above 15m falls back to the cedent. Net ${5 + above}m.`
      : `A ${loss}m loss: the cedent pays the first 5m, the reinsurer pays ${loss} − 5 = ${rec}m.`;
  }
  root.append(el('div', { class: 'w-retti' }, el('div', { class: 'w-controls' }, seg), s), cap); draw();
});
