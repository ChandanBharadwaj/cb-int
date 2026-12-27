/* Beginner intro: which change requests are a parameter, a new product rule, or a change to the core engine? */
IA.widget('bank-core-platforms-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bcpi-style')) document.head.append(el('style', { id: 'w-bcpi-style', html: `
.w-bcpi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 10px 0; }
.w-bcpi-g button { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.w-bcpi-g b { display: block; font-size: 14.5px; } .w-bcpi-g span { color: var(--text-3); }
.w-bcpi-g button.ok { border-color: var(--ok); box-shadow: inset 0 0 0 1px var(--ok); } .w-bcpi-g button.no { border-color: var(--err); opacity: .75; }
.w-bcpi-q { font-size: 16px; font-weight: 600; margin: 4px 0; }
` }));
  const L = [['Parameter', 'a value in the product definition'], ['Product rule', 'new logic, tested and versioned'], ['Engine', 'the core itself must change']];
  const Q = [
    ['Raise the savings rate from 1.00% to 1.25% next Monday.', 0, 'A new product version with a valid-from date. No release. Old days keep the old rate.'],
    ['Pay double interest in every month in which the customer made no withdrawal.', 1, 'No field exists for “no withdrawal”. Someone writes a rule that reads the month’s entries and returns an interest instruction. In a parameterised core this is a custom exit; in a contract-style core it is the product code.'],
    ['Launch the same account in Japanese yen.', 0, 'Currency is a parameter, if amounts carry their currency and the number of decimals comes from reference data. Yen has none. If “2 decimals” is hard-coded, it becomes an engine change.'],
    ['Accept payments while the end-of-day job is running.', 2, 'This concerns how the core separates booking date from clock time. No product setting can fix it.'],
    ['Waive the monthly fee for customers under 26.', 0, 'A common condition, usually offered as a parameter. The birthday comes from the customer master, not from the product.'],
    ['Share one overdraft limit between three accounts of a family.', 2, 'The funds check now has to lock and read several accounts at once. It touches the posting engine. Some cores have this built in, others need surgery.']
  ];
  let i = 0; const q = el('div', { class: 'w-bcpi-q', 'aria-live': 'polite' }), g = el('div', { class: 'w-bcpi-g' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary', onclick: () => { i = (i + 1) % Q.length; draw(); } });
  const bs = L.map(([t, d], k) => { const b = el('button', { type: 'button', onclick: () => { bs.forEach((x, j) => x.className = j === Q[i][1] ? 'ok' : j === k ? 'no' : ''); cap.firstChild.textContent = (k === Q[i][1] ? 'Yes. ' : 'Not quite: ' + L[Q[i][1]][0].toLowerCase() + '. ') + Q[i][2]; } }, el('b', { text: t }), el('span', { text: d })); g.append(b); return b; });
  function draw() { q.textContent = `${i + 1}/${Q.length}  ${Q[i][0]}`; bs.forEach((b) => b.className = ''); cap.firstChild.textContent = 'Where would you make this change? Pick one of the three.'; next.textContent = i === Q.length - 1 ? '↺ Start again' : 'Next request ›'; }
  root.append(el('div', { class: 'tiny', text: 'The product team sends a request. Decide where it belongs.' }), q, g, cap, el('div', { class: 'w-controls', style: { margin: '10px 0 0' } }, next)); draw();
});
