/* Beginner intro: how one card purchase is split between merchant, acquirer, scheme and issuer. */
IA.widget('bank-cards-open-banking-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bobi-style')) document.head.append(el('style', { id: 'w-bobi-style', html: `
.w-bobi-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-bobi-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-bobi-s input[type=range] { width: 100%; }
.w-bobi-r { display: grid; gap: 6px; margin-top: 10px; }
.w-bobi-r div { display: flex; justify-content: space-between; gap: 10px; border: 1px solid var(--border); border-left: 5px solid var(--c); border-radius: 8px; padding: 6px 10px; font-size: 13px; background: var(--surface-2); color: var(--text-2); }
.w-bobi-r b { font-family: var(--mono); color: var(--text); white-space: nowrap; }
` }));
  const S = { amt: 100, ic: 0.3, acq: 0.25 }, SCHEME = 0.05;
  const box = el('div', { class: 'w-bobi-s' }), out = el('div', { class: 'w-bobi-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['amt', 'Purchase amount', 10, 500, 10, (v) => v.toFixed(2)], ['ic', 'Interchange (EU cap: debit 0.2%, credit 0.3%)', 0.1, 2, 0.05, (v) => v.toFixed(2) + '%'], ['acq', 'Acquirer margin (example)', 0.05, 1.5, 0.05, (v) => v.toFixed(2) + '%']].forEach(([k, label, min, max, step, f]) => {
    const val = el('b', { text: f(S[k]) }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = f(S[k]); draw(); });
    box.append(el('label', {}, label, val), inp);
  });
  function draw() {
    const r = (p) => Math.round(S.amt * p) / 100, ic = r(S.ic), sch = r(SCHEME), acq = r(S.acq), m = S.amt - ic - sch - acq;
    out.innerHTML = '';
    [['Merchant receives', m, '--ok'], ['Issuer keeps the interchange', ic, '--accent'], ['Scheme fee (example 0.05%)', sch, '--text-3'], ['Acquirer keeps its margin', acq, '--accent-2']].forEach(([l, v, c]) => out.append(el('div', { style: `--c: var(${c})` }, el('span', { text: l }), el('b', { text: v.toFixed(2) }))));
    cap.className = 'caption' + (S.ic > 0.3 ? ' warn' : '');
    cap.firstChild.textContent = `The cardholder pays ${S.amt.toFixed(2)}. The shop pays ${(ic + sch + acq).toFixed(2)} in fees. ` + (S.ic > 0.3 ? 'This interchange is above the EU cap for consumer cards. Such levels exist for commercial cards and in markets without a cap, and they pay for rewards.' : 'With a low, capped interchange the issuer earns little per purchase, so it depends more on interest and account fees.');
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Drag the sliders to split one purchase between the four parties.' }), box, out, cap); draw();
});
