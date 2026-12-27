/* Beginner intro: how much of a cohort is left after a year at different monthly churn rates. */
IA.widget('tel-how-telecom-works-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-thwi-style')) document.head.append(el('style', { id: 'w-thwi-style', html: `
.w-thwi-g { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 3px; max-width: 320px; margin: 10px 0; }
.w-thwi-g i { display: block; aspect-ratio: 1; border-radius: 4px; background: var(--accent); }
.w-thwi-g i.x { background: var(--surface-2); border: 1px solid var(--border); }
.w-thwi-k { font-family: var(--mono); font-size: 13px; color: var(--text); }
` }));
  let churn = 1;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Monthly churn' });
  const grid = el('div', { class: 'w-thwi-g' }), k = el('div', { class: 'w-thwi-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [0.8, 1, 2, 4].forEach((c) => {
    const b = el('button', { text: c + '% a month', class: c === churn ? 'on' : '', 'aria-pressed': String(c === churn) });
    b.addEventListener('click', () => { churn = c; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const left = Math.round(100 * Math.pow(1 - churn / 100, 12));
    grid.innerHTML = '';
    for (let i = 0; i < 100; i++) grid.append(el('i', { class: i < left ? '' : 'x' }));
    k.textContent = `${left} of 100 still here after 12 months · average lifetime ${Math.round(100 / churn)} months`;
    cap.firstChild.textContent = churn <= 1
      ? `At ${churn}% a month, ${100 - left} of every 100 subscribers are gone within a year. This is the range of a healthy postpaid base.`
      : `At ${churn}% a month, ${100 - left} of every 100 are gone within a year and must be replaced, each at full acquisition cost, before the base grows at all. Prepaid bases typically live in this range.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: '100 subscribers join today and nobody else does. Pick a monthly churn rate.' }), seg, grid, k, cap); draw();
});
