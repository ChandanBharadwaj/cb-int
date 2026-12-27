/* Beginner intro: step through the life of a treaty, from submission to run-off. */
IA.widget('re-contract-lifecycle-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-recli-style')) document.head.append(el('style', { id: 'w-recli-style', html: `
.w-recli-g { display: flex; flex-wrap: wrap; gap: 6px; }
.w-recli-s { border: 1px solid var(--border); border-radius: 99px; padding: 4px 10px; font-size: 12.5px; background: var(--surface-2); color: var(--text-3); cursor: pointer; }
.w-recli-s.done { color: var(--text); }
.w-recli-s.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-recli-w { font-family: var(--mono); font-size: 12px; color: var(--text-3); margin-top: 8px; }
` }));
  const ST = [
    ['Submission', 'Sep – Oct', 'The broker sends the cedent’s premium and loss history, exposure data and the proposed structure to reinsurers.'],
    ['Quote', 'Oct – Nov', 'Reinsurers price the cover. Lead reinsurers quote terms; the cedent and broker choose the terms to go firm on.'],
    ['Placement', 'Nov – Dec', 'A lead accepts a share, followers add theirs. Written lines total 125%, so each is signed down by 0.8: a 20% line signs at 16%.'],
    ['Bound', 'December', 'Each reinsurer signs the slip. The cover is bound; the full wording follows and later changes are endorsements.'],
    ['In force', '1 Jan – 31 Dec', 'The treaty incepts. The cedent sends quarterly accounts and advises large losses. Balances are settled in cash.'],
    ['Renewal', 'next 1 Jan', 'The treaty expires and is renegotiated as a new underwriting year, maybe with a new price, share or panel.'],
    ['Run-off', 'years after', 'The expired year still receives accounts and claims until the last loss is paid or the contract is commuted.']
  ];
  let i = 0;
  const g = el('div', { class: 'w-recli-g', role: 'group', 'aria-label': 'Treaty stages' }), when = el('div', { class: 'w-recli-w' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary', text: 'Next stage ›' });
  function draw() {
    g.innerHTML = '';
    ST.forEach(([name], k) => { const b = el('button', { class: 'w-recli-s' + (k === i ? ' on' : k < i ? ' done' : ''), text: (k + 1) + ' ' + name }); b.addEventListener('click', () => { i = k; draw(); }); g.append(b); });
    when.textContent = 'When (for a 1 January renewal): ' + ST[i][1];
    cap.firstChild.textContent = ST[i][2];
    btn.textContent = i === ST.length - 1 ? '↺ Start again' : 'Next stage ›';
  }
  btn.addEventListener('click', () => { i = (i + 1) % ST.length; draw(); });
  root.append(g, when, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
