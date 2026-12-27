/* Beginner intro: written premium vs insurance revenue over a 3-year contract, profitable or loss-making. */
IA.widget('re-ifrs17-finance-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reifi-style')) document.head.append(el('style', { id: 'w-reifi-style', html: `
.w-reifi label { display: block; font-size: 12.5px; color: var(--text-3); max-width: 420px; margin: 8px 0; }
.w-reifi label b { color: var(--text); font-family: var(--mono); } .w-reifi input { width: 100%; }
.w-reifi-r { display: grid; grid-template-columns: 150px 1fr 56px; gap: 8px; align-items: center; font-size: 13px; margin: 5px 0; }
.w-reifi-r span:last-child { font-family: var(--mono); text-align: right; }
.w-reifi-b { height: 16px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); overflow: hidden; }
.w-reifi-b i { display: block; height: 100%; background: var(--accent); transition: width .25s; }
.w-reifi-b i.g { background: var(--text-3); } .w-reifi-b i.r { background: var(--err); }
@media (max-width: 480px) { .w-reifi-r { grid-template-columns: 112px 1fr 50px; font-size: 12px; } }
` }));
  let m = 0, cost = 900;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Expected cost' }), out = el('b'), rows = el('div');
  [[900, 'Expected cost 900'], [1320, 'Expected cost 1 320']].forEach(([c, t]) => { const b = el('button', { text: t, class: c === cost ? 'on' : '' }); b.addEventListener('click', () => { cost = c; [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); draw(); }); seg.append(b); });
  const inp = el('input', { type: 'range', min: 0, max: 36, step: 1, value: 0, 'aria-label': 'Months since the start' });
  inp.addEventListener('input', () => { m = +inp.value; draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    const p = m / 36, profit = cost < 1200 ? (1200 - cost) * p : 1200 - cost;
    out.textContent = m + (m === 1 ? ' month' : ' months'); rows.innerHTML = '';
    [['Written premium', 1200, 'g'], ['Service given so far', 1200 * p, ''], ['Still owed to customer', 1200 * (1 - p), 'g'], [profit < 0 ? 'Loss shown so far' : 'Profit shown so far', profit, profit < 0 ? 'r' : '']].forEach(([n, v, c]) =>
      rows.append(el('div', { class: 'w-reifi-r' }, el('span', { text: n }), el('div', { class: 'w-reifi-b' }, el('i', { class: c, style: { width: Math.abs(v) / 1200 * 100 + '%' } })), el('span', { text: (v < 0 ? '−' : '') + Math.round(Math.abs(v)) }))));
    cap.firstChild.textContent = cost < 1200 ? (m === 0 ? 'The money is in the bank, but no service has been given: profit 0. Drag the months.' : `After ${m} of 36 months, ${Math.round(p * 100)}% of the service is given, so the same share of the expected profit of 300 is shown.`)
      : 'This contract is expected to cost 120 more than it brings. The full loss is shown on day one and does not wait. Moving the months changes nothing.';
  }
  root.append(el('div', { class: 'w-reifi' }, el('div', { class: 'tiny', text: 'A three-year contract, 1 200 paid at the start. Interest and the risk adjustment are left out.' }), seg, el('label', {}, 'Time passed ', out, inp), rows), cap); draw();
});
