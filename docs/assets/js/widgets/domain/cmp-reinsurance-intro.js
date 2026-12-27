/* Beginner intro: an Indian risk walks down the ladder: obligatory 4%, retention, then categories 1-4 in order. */
IA.widget('cmp-reinsurance-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmprii-style')) document.head.append(el('style', { id: 'w-cmprii-style', html: `
.w-cmprii-r { display: grid; grid-template-columns: 1fr 52px 58px; gap: 8px; align-items: center; border: 1px solid var(--border); border-radius: 10px; padding: 6px 10px; margin: 5px 0; background: var(--surface-2); font-size: 13px; opacity: .5; }
.w-cmprii-r.done { opacity: 1; }
.w-cmprii-r.now { opacity: 1; border-color: var(--accent); background: var(--accent-soft); }
.w-cmprii-r b { font-family: var(--mono); text-align: right; }
.w-cmprii-r span.tiny { text-align: right; }
` }));
  // [who, share taken (% of the risk), explanation]
  const L = [
    ['GIC Re, obligatory cession', 4, 'By law 4% of the policy goes to GIC Re first (FY2026-27). The cedent has no choice here.'],
    ['Cedent keeps (retention)', 46, 'The insurer keeps what its own capital can carry: 46% in this example. 50% is left to place.'],
    ['1 · Indian reinsurers', 10, 'Category 1 is offered the terms first. It accepts 10%. 40% is left.'],
    ['2 · Foreign branches, qualifying GIFT City offices', 25, 'Category 2 accepts 25%. 15% is left.'],
    ['3 · Other GIFT City offices', 5, 'Category 3 accepts 5%. 10% is left.'],
    ['4 · Cross-border reinsurers', 10, 'Only now may reinsurers outside India take a share: the last 10%. The risk is fully placed.']
  ];
  let n = ctx.reduced ? L.length : 0;
  const rows = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary' });
  function draw() {
    rows.innerHTML = '';
    let left = 100;
    L.forEach(([who, pct], i) => {
      if (i < n) left -= pct;
      rows.append(el('div', { class: 'w-cmprii-r' + (i < n - 1 ? ' done' : i === n - 1 ? ' now' : '') },
        el('span', { text: who }), el('b', { text: i < n ? pct + '%' : '' }), el('span', { class: 'tiny', text: i < n ? left + '% left' : '' })));
    });
    cap.firstChild.textContent = n === 0 ? 'A factory in India is insured for 100%. Press the button to place it step by step.' : L[n - 1][2];
    btn.textContent = n >= L.length ? '↺ Start again' : n === 0 ? 'Place the risk ›' : 'Next ›';
  }
  btn.addEventListener('click', () => { n = n >= L.length ? 0 : n + 1; draw(); });
  root.append(rows, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, btn), cap); draw();
});
