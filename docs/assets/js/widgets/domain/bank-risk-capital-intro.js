/* Beginner intro: three sliders for PD, LGD and EAD; expected loss = PD x LGD x EAD updates live. */
IA.widget('bank-risk-capital-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-brci-style')) document.head.append(el('style', { id: 'w-brci-style', html: `
.w-brci-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-brci-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-brci-f { font-family: var(--mono); font-size: 14px; text-align: center; padding: 10px 6px; margin-top: 10px; border: 1px solid var(--accent); border-radius: 12px; background: var(--accent-soft); overflow-wrap: anywhere; }
.w-brci-f b { color: var(--accent); }
` }));
  const S = { pd: 2, lgd: 45, ead: 1000 };
  const D = [['pd', 'PD: chance the borrower defaults this year', 0.1, 20, 0.1, (v) => v.toFixed(1) + '%'], ['lgd', 'LGD: share lost if they default', 5, 100, 5, (v) => v + '%'], ['ead', 'EAD: amount owed at default', 100, 5000, 100, (v) => v.toLocaleString('en-US') + 'k']];
  const box = el('div', { class: 'w-brci-s' }), out = el('div', { class: 'w-brci-f' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  D.forEach(([k, label, min, max, step, fmt]) => {
    const val = el('b', { text: fmt(S[k]) });
    const inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = fmt(S[k]); draw(); });
    box.append(el('label', {}, label, val), inp);
  });
  function draw() {
    const el1 = S.pd / 100 * S.lgd / 100 * S.ead * 1000;
    const loss = S.lgd / 100 * S.ead * 1000;
    const n = (x) => Math.round(x).toLocaleString('en-US');
    out.innerHTML = `${S.pd.toFixed(1)}% × ${S.lgd}% × ${n(S.ead * 1000)} = <b>${n(el1)}</b>`;
    cap.firstChild.textContent = `On average this loan costs ${n(el1)} a year. That is the expected loss: the interest margin and provisions must cover it. But averages hide the real shape: most years the loss is 0, and in a default year it is ${n(loss)}. Capital exists for that gap.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Drag the three sliders. Expected loss = PD × LGD × EAD.' }), box, out, cap); draw();
});
