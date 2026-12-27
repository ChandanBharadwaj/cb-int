/* Beginner intro: covered interest parity. Two routes for the same euros must end with the same dollars. */
IA.widget('bank-fx-rates-derivatives-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bfxi-style')) document.head.append(el('style', { id: 'w-bfxi-style', html: `
.w-bfxi-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-bfxi-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-bfxi-s input[type=range] { width: 100%; }
.w-bfxi-r { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.w-bfxi-r div { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-size: 12.5px; color: var(--text-2); }
.w-bfxi-r b { display: block; font-size: 13px; color: var(--text); margin-bottom: 4px; } .w-bfxi-r code { display: block; font-family: var(--mono); font-size: 12px; overflow-wrap: anywhere; }
.w-bfxi-f { text-align: center; font-family: var(--mono); font-size: 14px; border: 1px solid var(--accent); background: var(--accent-soft); border-radius: 10px; padding: 8px; margin-top: 8px; color: var(--text); }
@media (max-width: 460px) { .w-bfxi-r { grid-template-columns: 1fr; } }
` }));
  const S = { spot: 1.1, usd: 4, eur: 2 };
  const box = el('div', { class: 'w-bfxi-s' }), r = el('div', { class: 'w-bfxi-r' }), f = el('div', { class: 'w-bfxi-f' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['spot', 'Spot EUR/USD (dollars for 1 euro)', 0.9, 1.3, 0.01, (v) => v.toFixed(2)], ['usd', 'One-year dollar rate', 0, 8, 0.25, (v) => v.toFixed(2) + '%'], ['eur', 'One-year euro rate', 0, 8, 0.25, (v) => v.toFixed(2) + '%']].forEach(([k, label, min, max, step, fm]) => {
    const val = el('b', { text: fm(S[k]) }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = fm(S[k]); draw(); });
    box.append(el('label', {}, label, val), inp);
  });
  const n = (x) => Math.round(x).toLocaleString('en-US');
  function draw() {
    const eur1 = 1e6 * (1 + S.eur / 100), usd0 = 1e6 * S.spot, usd1 = usd0 * (1 + S.usd / 100), fwd = usd1 / eur1;
    r.innerHTML = '';
    r.append(el('div', {}, el('b', { text: 'Route A: stay in euros' }), el('code', { text: '€1,000,000' }), el('code', { text: `+ ${S.eur.toFixed(2)}% → €${n(eur1)}` })),
      el('div', {}, el('b', { text: 'Route B: go through dollars' }), el('code', { text: `€1,000,000 → $${n(usd0)}` }), el('code', { text: `+ ${S.usd.toFixed(2)}% → $${n(usd1)}` })));
    f.textContent = `Fair forward = ${n(usd1)} / ${n(eur1)} = ${fwd.toFixed(4)}`;
    const p = Math.round((fwd - S.spot) * 10000);
    cap.firstChild.textContent = p === 0 ? 'Equal interest rates: the forward equals the spot rate.'
      : `The forward is ${Math.abs(p)} pips ${p > 0 ? 'above' : 'below'} spot because the ${p > 0 ? 'dollar' : 'euro'} pays more interest. At any other rate one route would beat the other without risk. Notice that no opinion about the future exchange rate was needed.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Change the two interest rates and watch the one-year forward rate move.' }), box, r, f, cap); draw();
});
