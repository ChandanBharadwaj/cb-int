/* Beginner intro: a lent position is re-marked; collateral must follow at 102% or 105%. */
IA.widget('am-regulatory-stewardship-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amrsi-style')) document.head.append(el('style', { id: 'w-amrsi-style', html: `
.w-amrsi-r { display: grid; grid-template-columns: 112px 1fr 84px; gap: 8px; align-items: center; font-size: 12.5px; margin: 7px 0; }
.w-amrsi-t { height: 16px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
.w-amrsi-t i { display: block; height: 100%; background: var(--text-3); }
.w-amrsi-r.n i { background: var(--accent); }
.w-amrsi-r span { font-family: var(--mono); text-align: right; }
.w-amrsi-m { font-size: 13.5px; margin-top: 8px; } .w-amrsi-m b { font-family: var(--mono); }
@media (max-width: 480px) { .w-amrsi-r { grid-template-columns: 88px 1fr 78px; font-size: 12px; } }
` }));
  let m = 102;
  const inp = el('input', { type: 'range', min: 40, max: 65, step: 1, value: 53, 'aria-label': 'Share price today', style: { width: '100%' } });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Margin' });
  const bs = [[102, 'US share, 102%'], [105, 'foreign share, 105%']].map(([v, t]) => { const b = el('button', { text: t }); b.addEventListener('click', () => { m = v; draw(); }); seg.append(b); return [v, b]; });
  const row = (l, c) => { const i = el('i'), s = el('span'); return { box: el('div', { class: 'w-amrsi-r ' + (c || '') }, el('b', { text: l }), el('div', { class: 'w-amrsi-t' }, i), s), set: (v) => { i.style.width = v / 7000000 * 100 + '%'; s.textContent = '$' + v.toLocaleString('en-US'); } }; };
  const A = row('Shares on loan'), B = row('Collateral held'), C = row('Needed today', 'n'), msg = el('div', { class: 'w-amrsi-m', 'aria-live': 'polite' }), lab = el('div', { class: 'tiny' });
  function draw() {
    bs.forEach(([v, b]) => { b.classList.toggle('on', v === m); b.setAttribute('aria-pressed', String(v === m)); });
    const p = +inp.value, held = 5000000 * m / 100, need = 100000 * p * m / 100, d = need - held;
    A.set(100000 * p); B.set(held); C.set(need); lab.textContent = `Share price today: $${p} (it was $50 when the loan started)`;
    msg.innerHTML = d > 0 ? `The shares became more valuable, so the borrower must deliver <b>$${d.toLocaleString('en-US')}</b> more. If it fails, the fund can use the collateral to buy the shares back.` : d < 0 ? `The shares are worth less, so the fund returns <b>$${(-d).toLocaleString('en-US')}</b> of collateral to the borrower.` : 'Nothing changed: the collateral is exactly right.';
  }
  inp.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', text: 'A fund lent 100,000 shares at $50. Move today’s price and see the daily collateral adjustment.' }), el('div', { style: { margin: '8px 0' } }, seg), lab, inp, A.box, B.box, C.box, msg); draw();
});
