/* Beginner intro: open-to-buy as a simple budget sum with a bar. Values in thousands at retail. */
IA.widget('ret-merchandising-forecasting-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rmfi-style')) document.head.append(el('style', { id: 'w-rmfi-style', html: `
.w-rmfi-s { display: block; font-size: 12.5px; color: var(--text-3); max-width: 420px; margin-bottom: 4px; }
.w-rmfi-s b { font-family: var(--mono); color: var(--text); }
.w-rmfi-s input { width: 100%; }
.w-rmfi-b { display: flex; height: 26px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--surface-2); font-family: var(--mono); font-size: 11px; margin: 8px 0 4px; }
.w-rmfi-b div { display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; min-width: 0; color: var(--on-accent); }
.w-rmfi-e { font-family: var(--mono); font-size: 12px; color: var(--text-3); overflow-wrap: anywhere; }
.w-rmfi-e b { color: var(--accent); }
` }));
  const V = { sales: 500, mark: 40, close: 900, open: 850, order: 380 }, out = {};
  const box = el('div');
  [['sales', 'Planned sales', 300, 700], ['mark', 'Planned markdowns', 0, 120], ['close', 'Stock wanted at month end', 700, 1100], ['order', 'Already on order', 0, 800]].forEach(([k, l, a, b]) => {
    out[k] = el('b'); const i = el('input', { type: 'range', min: a, max: b, step: 10, value: V[k], 'aria-label': l });
    i.addEventListener('input', () => { V[k] = +i.value; draw(); }); box.append(el('label', { class: 'w-rmfi-s' }, l + ' ', out[k], i));
  });
  const bar = el('div', { class: 'w-rmfi-b', role: 'img' }), eq = el('div', { class: 'w-rmfi-e' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    Object.keys(out).forEach((k) => { out[k].textContent = V[k]; });
    const need = V.sales + V.mark + V.close - V.open, otb = need - V.order, full = Math.max(need, V.order, 1);
    bar.innerHTML = '';
    const seg = (v, c, t) => { if (v > 0) bar.append(el('div', { style: { width: 100 * v / full + '%', background: c }, text: t + ' ' + v })); };
    seg(Math.min(V.order, Math.max(0, need)), 'var(--accent)', 'on order'); if (otb > 0) seg(otb, 'var(--ok)', 'open'); else seg(-otb, 'var(--err)', 'over');
    bar.setAttribute('aria-label', `receipts needed ${need}, on order ${V.order}, open to buy ${otb}`);
    eq.innerHTML = `${V.sales} + ${V.mark} + ${V.close} − ${V.open} − ${V.order} = <b>${otb < 0 ? '−' + -otb : otb}</b>`;
    cap.className = 'caption' + (otb < 0 ? ' warn' : '');
    cap.firstChild.textContent = otb > 0 ? `Stock starts at ${V.open} and must cover sales, markdowns and the closing level, so ${need} must arrive. ${V.order} is already ordered. The buyer may still spend ${otb} thousand (at retail value).`
      : otb === 0 ? 'The budget is fully used: a new order needs a cancellation or a higher plan.'
        : `Overbought by ${-otb} thousand: more is coming than the plan needs. The buyer must cancel, delay or mark down before ordering anything new.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Move the sliders. Opening stock is fixed at 850. All values in thousands.' }), box, bar, eq, cap);
  draw();
});
