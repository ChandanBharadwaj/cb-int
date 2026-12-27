/* Beginner intro: one booking name walks through the pipeline stages. */
IA.widget('sanc-screening-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ssi-style')) document.head.append(el('style', { id: 'w-ssi-style', html: `
.w-ssi-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px; }
.w-ssi-s { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; font-size: 12px; background: var(--surface-2); color: var(--text-3); }
.w-ssi-s.done { color: var(--text); }
.w-ssi-s.cur { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-ssi-box { margin-top: 8px; padding: 8px 10px; border: 1px dashed var(--border); border-radius: 10px; font-family: var(--mono); font-size: 12.5px; overflow-wrap: anywhere; min-height: 2.6em; }
` }));
  const S = [
    ['Input', 'consignee = "Société ZORVANEK-Shipping Co., Ltd."', 'The name exactly as typed on the booking.'],
    ['Normalise', 'SOCIETE ZORVANEK SHIPPING', 'Upper-case, accents and punctuation removed, legal forms CO and LTD dropped. The list was cleaned the same way.'],
    ['Candidates', '3 of 18 000 entries share trigrams: ZORVANEK SHIPPING · ZORVAN SHIP MANAGEMENT · SOCIETE ZORA', 'An index picks a few plausible entries. Cheap and deliberately loose.'],
    ['Score', 'ZORVANEK SHIPPING 0.93 · ZORVAN SHIP MANAGEMENT 0.81 · SOCIETE ZORA 0.74', 'Only the candidates get the expensive fuzzy comparison.'],
    ['Decide', '0.93 ≥ threshold 0.88  →  ALERT, booking on hold', 'One candidate is above the threshold. A person now checks address, registration number and owners.']
  ];
  let i = 0;
  const steps = el('div', { class: 'w-ssi-steps' }, S.map(([n]) => el('div', { class: 'w-ssi-s', text: n })));
  const box = el('div', { class: 'w-ssi-box' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary' });
  function draw() {
    [...steps.children].forEach((d, j) => { d.className = 'w-ssi-s' + (j === i ? ' cur' : j < i ? ' done' : ''); });
    box.textContent = S[i][1]; cap.firstChild.textContent = S[i][2];
    btn.textContent = i === S.length - 1 ? '↺ Start again' : 'Next stage ›';
  }
  btn.addEventListener('click', () => { i = i === S.length - 1 ? 0 : i + 1; draw(); });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Press “Next stage” to follow one name through the pipeline (example values).' }), steps, box, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
