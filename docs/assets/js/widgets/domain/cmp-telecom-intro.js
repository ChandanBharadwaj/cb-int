/* Beginner intro: a prepaid pack's validity decides how often the customer pays. 28 days is not a month. */
IA.widget('cmp-telecom-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpti-style')) document.head.append(el('style', { id: 'w-cmpti-style', html: `
.w-cmpti-yr { display: flex; height: 22px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin: 10px 0 4px; background: var(--surface-2); }
.w-cmpti-yr i { display: block; height: 100%; border-right: 1px solid var(--surface); background: var(--accent); min-width: 0; }
.w-cmpti-yr i:nth-child(even) { background: var(--accent-soft); }
.w-cmpti-yr i.last { background: var(--err); }
.w-cmpti-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin-top: 8px; }
.w-cmpti-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); min-width: 0; }
.w-cmpti-c h5 { margin: 0 0 3px; font-size: 11.5px; color: var(--text-3); font-weight: 600; }
.w-cmpti-c div { font-family: var(--mono); font-size: 15px; overflow-wrap: anywhere; }
` }));
  // [label, validity days (0 = calendar month, postpaid-style), note]
  const V = [['28 days', 28], ['30 days', 30], ['84 days', 84], ['365 days', 365], ['Calendar month', 0]];
  let i = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Validity' });
  const year = el('div', { class: 'w-cmpti-yr', role: 'img', 'aria-label': 'One year divided into payment periods' });
  const grid = el('div', { class: 'w-cmpti-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  V.forEach((v, j) => { const b = el('button', { text: v[0] }); b.addEventListener('click', () => { i = j; draw(); }); seg.append(b); });
  const card = (t, v) => el('div', { class: 'w-cmpti-c' }, el('h5', { text: t }), el('div', { text: v }));
  function draw() {
    [...seg.children].forEach((c, j) => { c.classList.toggle('on', j === i); c.setAttribute('aria-pressed', String(j === i)); });
    const d = V[i][1];
    const n = d === 0 ? 12 : Math.ceil(365 / d);
    const avg = d === 0 ? 12 : 365 / d;
    year.innerHTML = '';
    for (let k = 0; k < n; k++) {
      const len = d === 0 ? 365 / 12 : Math.min(d, 365 - k * d);
      year.append(el('i', { class: d !== 0 && len < d ? 'last' : '', style: { width: (len / 365 * 100) + '%' } }));
    }
    grid.innerHTML = '';
    grid.append(card('Payments in 365 days', String(n)), card('Average per year', avg.toFixed(2)), card('vs 12 monthly bills', (avg >= 12 ? '+' : '−') + Math.abs((avg / 12 - 1) * 100).toFixed(1) + '%'));
    cap.firstChild.textContent = d === 0
      ? 'A postpaid bill, or a pack renewed on the same date each month: exactly 12 payments a year. This is the US default and what most billing code assumes.'
      : d === 28 ? '28-day packs: 13 recharges cover 364 days and a 14th starts on the last day (red sliver). On average 13.04 payments a year, 8.6% more than 12 monthly bills at the same price. Treating “28 days” as “monthly” is the classic bug.'
      : d === 30 ? '30-day packs: 12 recharges cover 360 days, a 13th starts on day 361. TRAI has required operators since 2022 to offer at least one 30-day plan and one that renews on the same date each month.'
      : d === 84 ? '84 days is three 28-day cycles sold together: 4 recharges cover 336 days and a 5th starts on day 337. Operators discount longer packs because one sale replaces three.'
      : 'An annual pack: one payment, one activation, no renewal risk for a year. Revenue must still be recognised over the 365 days, not on the day of purchase.';
  }
  root.append(el('div', { class: 'tiny', text: 'Pick a validity. The bar is one year; each block is one payment. A red block is a period that starts but does not fit in the year.' }), seg, year, grid, cap);
  draw();
});
