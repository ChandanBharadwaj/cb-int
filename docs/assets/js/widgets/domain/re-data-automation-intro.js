/* Beginner intro: extracted terms with evidence spans and a review threshold. */
IA.widget('re-data-automation-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-redai-style')) document.head.append(el('style', { id: 'w-redai-style', html: `
.w-redai-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; margin: 8px 0; }
.w-redai-d { border: 1px solid var(--border); border-radius: 10px; background: var(--surface); padding: 10px 12px; font-size: 13.5px; line-height: 1.65; }
.w-redai-d mark { background: transparent; color: inherit; border-bottom: 1px dotted var(--text-3); }
.w-redai-d mark.on { background: var(--accent-soft); outline: 2px solid var(--accent); border-radius: 3px; }
.w-redai-f button { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; width: 100%; text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--ok); border-radius: 8px; background: var(--surface-2); color: var(--text); padding: 6px 9px; margin-bottom: 5px; font-size: 12.5px; cursor: pointer; }
.w-redai-f button.rev { border-left-color: var(--warn); } .w-redai-f button.on { border-color: var(--accent); }
.w-redai-f em { font-style: normal; font-family: var(--mono); color: var(--text-3); }
.w-redai label { font-size: 12.5px; color: var(--text-3); } .w-redai label b { color: var(--text); font-family: var(--mono); }
` }));
  const X = [['Share', '20%', 0.99, 's'], ['Period', '1 Jul 2026 to 30 Jun 2027', 0.96, 'p'], ['Commission', '27.5%', 0.93, 'c'], ['Limit per risk', 'EUR 5 000 000', 0.88, 'l'], ['Cyber', 'not found', 0.72, '']];
  const doc = el('div', { class: 'w-redai-d', html: 'Art. 1: The Reinsurer accepts a <mark data-k="s">20% quota share</mark> of all fire policies incepting <mark data-k="p">from 1 July 2026 to 30 June 2027</mark>. Art. 2: The maximum sum insured is <mark data-k="l">EUR 5,000,000 any one risk</mark>. Art. 3: The Reinsurer allows a <mark data-k="c">commission of 27.5%</mark> on ceded premium. Art. 4: Terrorism and nuclear risks are excluded.' });
  let sel = 0, th = 90;
  const out = el('b'), fs = el('div', { class: 'w-redai-f' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const inp = el('input', { type: 'range', min: 60, max: 100, step: 5, value: th, 'aria-label': 'Review below confidence' });
  inp.addEventListener('input', () => { th = +inp.value; draw(); });
  function draw() {
    out.textContent = (th / 100).toFixed(2); fs.innerHTML = '';
    const rev = X.filter((x) => x[2] * 100 < th || !x[3]);
    X.forEach((x, i) => { const r = rev.includes(x), b = el('button', { class: (r ? 'rev' : '') + (i === sel ? ' on' : ''), html: `<b>${x[0]}: ${x[1]}</b><em>${x[2].toFixed(2)}</em><span>${r ? 'to a person' : 'accepted, evidence stored'}</span>` }); b.addEventListener('click', () => { sel = i; draw(); }); fs.append(b); });
    doc.querySelectorAll('mark').forEach((m) => m.classList.toggle('on', m.dataset.k === X[sel][3]));
    cap.firstChild.textContent = !X[sel][3] ? 'The document says nothing about cyber, so there is no sentence to show. A missing clause always goes to a person: silence may mean unintended cover.'
      : `The highlighted words are the evidence for “${X[sel][0]}”. A reviewer checks it in seconds. At this threshold ${rev.length} of 5 fields need a person.`;
  }
  root.append(el('div', { class: 'w-redai' }, el('div', { class: 'tiny', text: 'A short treaty text and what a model read from it. Click a field, move the threshold.' }), el('label', {}, 'Review below confidence ', out, inp), el('div', { class: 'w-redai-g' }, doc, fs)), cap); draw();
});
