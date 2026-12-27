/* Beginner intro: each promised payment shrinks to its value today; the sum is the price. */
IA.widget('am-fixed-income-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amfi-style')) document.head.append(el('style', { id: 'w-amfi-style', html: `
.w-amfi-g { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; height: 132px; align-items: end; margin-top: 8px; }
.w-amfi-c { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; font-size: 11.5px; color: var(--text-3); }
.w-amfi-b { position: relative; width: 62%; border: 1px dashed var(--text-3); border-bottom: 0; border-radius: 4px 4px 0 0; }
.w-amfi-b i { position: absolute; left: 0; right: 0; bottom: 0; background: var(--accent); border-radius: 3px 3px 0 0; }
.w-amfi-c b { font-family: var(--mono); color: var(--text); font-size: 12px; }
.w-amfi-r { font-size: 13.5px; margin-top: 10px; } .w-amfi-r b { font-family: var(--mono); }
` }));
  const inp = el('input', { type: 'range', min: 1, max: 12, step: 0.5, value: 6, 'aria-label': 'Market yield in percent', style: { width: '100%' } });
  const cf = [5, 5, 5, 5, 105], px = (v) => Math.max(4, v / 105 * 88);
  const cols = cf.map((c, i) => { const f = el('i'), b = el('div', { class: 'w-amfi-b', style: { height: px(c) + 'px' } }, f), v = el('b'); return { box: el('div', { class: 'w-amfi-c' }, v, b, el('span', { text: 'year ' + (i + 1) })), f, v }; });
  const res = el('div', { class: 'w-amfi-r', 'aria-live': 'polite' });
  function draw() {
    const y = +inp.value / 100; let p = 0;
    cf.forEach((c, i) => { const pv = c / Math.pow(1 + y, i + 1); p += pv; cols[i].f.style.height = (pv / c * 100) + '%'; cols[i].v.textContent = pv.toFixed(2); });
    const word = Math.abs(p - 100) < 0.005 ? 'exactly face value (par), because the coupon equals the market yield' : p < 100 ? 'below 100 (a discount), because new bonds pay more than this one’s 5%' : 'above 100 (a premium), because this bond’s 5% beats what new bonds pay';
    res.innerHTML = `Market yield ${(+inp.value).toFixed(1)}%: the five payments are worth <b>${p.toFixed(2)}</b> today, ${word}.`;
  }
  inp.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', text: 'A 5-year bond pays 5 each year and 100 at the end. Drag the market yield. Dashed box: the payment. Filled part: what it is worth today.' }), inp, el('div', { class: 'w-amfi-g' }, cols.map((c) => c.box)), res); draw();
});
