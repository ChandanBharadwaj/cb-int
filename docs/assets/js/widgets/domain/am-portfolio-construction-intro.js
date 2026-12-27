/* Beginner intro: two assets, a correlation slider, and the portfolio's volatility against the plain average. */
IA.widget('am-portfolio-construction-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ampci-style')) document.head.append(el('style', { id: 'w-ampci-style', html: `
.w-ampci-l { display: block; font-size: 12.5px; color: var(--text-3); margin-top: 6px; } .w-ampci-l b { color: var(--text); font-family: var(--mono); }
.w-ampci-l input { width: 100%; }
.w-ampci-r { display: grid; grid-template-columns: 104px 1fr 56px; gap: 8px; align-items: center; font-size: 12.5px; margin: 7px 0; }
.w-ampci-t { height: 16px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
.w-ampci-t i { display: block; height: 100%; background: var(--text-3); }
.w-ampci-r.me i { background: var(--accent); } .w-ampci-r.me b { color: var(--accent); }
.w-ampci-r span { font-family: var(--mono); text-align: right; }
` }));
  const S = { w: 60, r: 20 };
  const mk = (k, l, min, max, step, f) => { const b = el('b'), i = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': l }); const sh = () => { b.textContent = f(S[k]); }; i.addEventListener('input', () => { S[k] = +i.value; sh(); draw(); }); sh(); return el('label', { class: 'w-ampci-l' }, l + ' ', b, i); };
  const row = (l, me) => { const i = el('i'), s = el('span'); return { box: el('div', { class: 'w-ampci-r' + (me ? ' me' : '') }, el('b', { text: l }), el('div', { class: 'w-ampci-t' }, i), s), set: (v) => { i.style.width = v / 16 * 100 + '%'; s.textContent = v.toFixed(2) + '%'; } }; };
  const A = row('Plain average'), P = row('Portfolio risk', true), res = el('div', { style: { fontSize: '13.5px', marginTop: '6px' }, 'aria-live': 'polite' });
  function draw() {
    const x = S.w / 100 * 16, y = (1 - S.w / 100) * 6, r = S.r / 100, avg = x + y, v = Math.sqrt(Math.max(0, x * x + y * y + 2 * x * y * r));
    A.set(avg); P.set(v);
    res.textContent = r === 1 ? 'Correlation 1: the two always move together, so mixing them gives no diversification.' : `Mixing removes ${(avg - v).toFixed(2)} points of volatility, because the two do not fall at the same moments. ${r < 0 ? 'A negative correlation means one tends to rise when the other falls.' : 'Lower the correlation to remove more.'}`;
  }
  root.append(el('div', { class: 'tiny', text: 'Equities swing 16% a year, bonds 6%. Drag the mix and how closely they move together.' }), mk('w', 'Equity share', 0, 100, 5, (v) => v + '%'), mk('r', 'Correlation', -100, 100, 10, (v) => (v / 100).toFixed(1)), A.box, P.box, res); draw();
});
