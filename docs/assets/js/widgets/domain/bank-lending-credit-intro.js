/* Beginner intro: a tiny decision engine with hard rules, affordability and score, always giving reasons. */
IA.widget('bank-lending-credit-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-blci-style')) document.head.append(el('style', { id: 'w-blci-style', html: `
.w-blci-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-blci-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-blci-s input[type=range] { width: 100%; }
.w-blci-r { display: grid; gap: 6px; margin-top: 10px; }
.w-blci-r div { border: 1px solid var(--border); border-left: 4px solid var(--ok); border-radius: 8px; padding: 6px 9px; font-size: 13px; background: var(--surface-2); color: var(--text); }
.w-blci-r div.bad { border-left-color: var(--err); } .w-blci-r div.mid { border-left-color: var(--warn); }
` }));
  const S = { income: 4000, debt: 900, inst: 500, score: 640 };
  const D = [['income', 'Net monthly income', 1500, 8000, 100], ['debt', 'Existing debt payments per month', 0, 3000, 50], ['inst', 'Instalment of the new loan', 100, 2000, 50], ['score', 'Credit score (higher is safer)', 450, 800, 10]];
  const box = el('div', { class: 'w-blci-s' }), out = el('div', { class: 'w-blci-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  D.forEach(([k, label, min, max, step]) => {
    const val = el('b', { text: S[k].toLocaleString('en-US') });
    const inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = S[k].toLocaleString('en-US'); draw(); });
    box.append(el('label', {}, label, val), inp);
  });
  function draw() {
    const dti = (S.debt + S.inst) / S.income * 100, affordable = dti <= 40;
    const sc = S.score < 540 ? 'bad' : S.score < 600 ? 'mid' : '';
    out.innerHTML = '';
    out.append(el('div', { class: affordable ? '' : 'bad', text: `Affordability: (${S.debt} + ${S.inst}) / ${S.income} = ${dti.toFixed(1)}% of income. Limit 40%. ${affordable ? 'Pass' : 'Fail'}` }),
      el('div', { class: sc, text: `Score ${S.score}: ${sc === 'bad' ? 'below the cut-off of 540. Fail' : sc === 'mid' ? 'between 540 and 600. A person must look' : '600 or more. Pass'}` }));
    const reasons = [];
    if (!affordable) reasons.push('debt payments would be too high for the income');
    if (sc === 'bad') reasons.push('the credit score is below the cut-off');
    const r = reasons.length ? ['err', 'DECLINED. Reasons: ' + reasons.join('; ') + '. Both checks always run, so the customer gets every reason, not only the first.']
      : sc === 'mid' ? ['warn', 'REFERRED to an underwriter. The loan is affordable but the score is in the grey zone, so a person decides and writes down why.']
        : ['ok', 'APPROVED. Notice that the score alone was not enough: raise the instalment and the same good score is declined.'];
    cap.className = 'caption ' + r[0]; cap.firstChild.textContent = r[1];
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'You are the decision engine. Drag the sliders and read the reasons. The limits are examples.' }), box, out, cap); draw();
});
