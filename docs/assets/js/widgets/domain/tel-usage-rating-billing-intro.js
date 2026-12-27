/* Beginner intro: the same 30 MB of data charged postpaid (record, rate later) or prepaid (reserve quota first). */
IA.widget('tel-usage-rating-billing-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tubi-style')) document.head.append(el('style', { id: 'w-tubi-style', html: `
.w-tubi-f { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; align-items: center; }
.w-tubi-f span { font-size: 12px; padding: 5px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text-3); }
.w-tubi-f span.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); font-weight: 700; }
.w-tubi-f span.done { color: var(--text); }
.w-tubi-k { font-family: var(--mono); font-size: 13px; }
` }));
  const M = {
    post: [['Use data', 'The session runs. Nothing is checked first: the customer passed a credit check when they joined.', 'bill so far: $0.00'],
      ['Record', 'The gateway writes a charging record: who, when, 30 MB.', 'bill so far: $0.00'],
      ['Mediate', 'Mediation removes duplicates and attaches the subscriber and plan.', 'bill so far: $0.00'],
      ['Rate', 'Rating finds the 30 MB is inside the plan allowance: priced at zero, counter +30 MB.', 'counter: 30 MB'],
      ['Bill', 'At the end of the cycle the bill run adds plan charges and any priced usage into one invoice.', 'invoice: plan price']],
    pre: [['Ask', 'Before any traffic flows the gateway asks the charging system for quota.', 'balance $2.50 · reserved $0.00'],
      ['Reserve', 'The charging system reserves $1.00 and grants 100 MB.', 'balance $2.50 · reserved $1.00'],
      ['Use data', 'The session runs inside the granted 100 MB. The customer uses 30 MB and stops.', 'balance $2.50 · reserved $1.00'],
      ['Settle', 'The gateway reports 30 MB. $0.30 is debited and the unused $0.70 of the reservation is released.', 'balance $2.20 · reserved $0.00'],
      ['No bill', 'There is no invoice. If the balance had reached zero, the next quota request would have been refused and the session cut.', 'balance $2.20']]
  };
  let mode = 'post', step = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Charging model' });
  const flow = el('div', { class: 'w-tubi-f' }), k = el('div', { class: 'w-tubi-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary', text: 'Next ›', onclick: () => { step = (step + 1) % M[mode].length; draw(); } });
  [['post', 'Postpaid (offline)'], ['pre', 'Prepaid (online)']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === mode ? 'on' : '', 'aria-pressed': String(id === mode) });
    b.addEventListener('click', () => { mode = id; step = 0; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    flow.innerHTML = '';
    M[mode].forEach(([t], i) => flow.append(el('span', { class: i === step ? 'on' : i < step ? 'done' : '', text: (i + 1) + ' ' + t })));
    k.textContent = M[mode][step][2];
    cap.firstChild.textContent = M[mode][step][1];
    next.textContent = step === M[mode].length - 1 ? '↺ Again' : 'Next ›';
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'A customer uses 30 MB at $0.01 per MB. Pick a model and step through.' }), seg, flow, k, el('div', { style: { margin: '8px 0' } }, next), cap); draw();
});
