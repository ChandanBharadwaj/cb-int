/* Beginner intro: the same three payments settled gross (RTGS) or net (one movement at the end of the cycle). */
IA.widget('bank-payments-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bpayi-style')) document.head.append(el('style', { id: 'w-bpayi-style', html: `
.w-bpayi-p { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.w-bpayi-p span { font-family: var(--mono); font-size: 12.5px; padding: 4px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }
.w-bpayi-p span.s { border-color: var(--accent); color: var(--accent); font-weight: 700; }
.w-bpayi-k { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.w-bpayi-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); text-align: center; }
.w-bpayi-k b { display: block; font-family: var(--mono); font-size: 17px; color: var(--text); }
` }));
  const P = [['A', 'B', 100], ['B', 'A', 70], ['A', 'B', 20]];
  let mode = 'gross';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Settlement mode' });
  const list = el('div', { class: 'w-bpayi-p' }), k = el('div', { class: 'w-bpayi-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['gross', 'Gross, real time (RTGS)'], ['net', 'Net, end of cycle']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === mode ? 'on' : '', 'aria-pressed': String(id === mode) });
    b.addEventListener('click', () => { mode = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const gross = P.reduce((s, p) => s + p[2], 0);
    const netA = P.reduce((s, p) => s + (p[0] === 'A' ? -p[2] : p[2]), 0); // A's position
    list.innerHTML = '';
    P.forEach(([f, t, v]) => list.append(el('span', { class: mode === 'gross' ? 's' : '', text: `${f} → ${t} ${v}` })));
    if (mode === 'net') list.append(el('span', { class: 's', text: `net: A → B ${-netA}` }));
    k.innerHTML = '';
    const rows = mode === 'gross' ? [['3', 'settlements'], [String(gross), 'money moved'], ['at once', 'finality']] : [['1', 'settlement'], [String(-netA), 'money moved'], ['end of cycle', 'finality']];
    rows.forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    cap.firstChild.textContent = mode === 'gross'
      ? 'Each payment settles on its own across the central bank accounts: 100 + 70 + 20 = 190 moved, and bank A needs 100 ready for the first one. Every payment is final the moment it settles.'
      : 'The operator adds up the cycle: A owes B 120, B owes A 70. Only the difference of 50 moves. Far less liquidity is needed, but until the cycle settles each bank is exposed to the other.';
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Three payments between bank A and bank B. Switch the settlement mode.' }), seg, list, k, cap); draw();
});
