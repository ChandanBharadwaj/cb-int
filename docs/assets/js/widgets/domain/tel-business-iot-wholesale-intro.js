/* Beginner intro: click a node of a company tree; see price, payer and tax status resolved by walking up. */
IA.widget('tel-business-iot-wholesale-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tbwi-style')) document.head.append(el('style', { id: 'w-tbwi-style', html: `
.w-tbwi-t { display: grid; gap: 4px; }
.w-tbwi-t button { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; text-align: left; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); border-radius: 9px; padding: 6px 10px; font-size: 13px; cursor: pointer; font-family: inherit; }
.w-tbwi-t button small { color: var(--text-3); font-size: 11.5px; }
.w-tbwi-t button.path { border-color: var(--accent); }
.w-tbwi-t button.on { border-color: var(--accent); background: var(--accent-soft); font-weight: 600; }
.w-tbwi-r { margin-top: 10px; font-size: 13px; color: var(--text-2); display: grid; gap: 4px; }
.w-tbwi-r b { font-family: var(--mono); color: var(--text); }
` }));
  // id: [parent, depth, name, what is defined here, price, invoice?, tax]
  const N = {
    G: [null, 0, 'Harbour Group', 'contract: 30 a line, taxed', 30, true, 'taxed'],
    L: ['G', 1, 'Harbour Logistics Ltd', 'own invoice', null, true, null],
    W: ['L', 2, 'Warehouse', 'nothing', null, false, null],
    D: ['L', 2, 'Drivers', 'special price 22', 22, false, null],
    F: ['G', 1, 'Harbour Foundation', 'own invoice, tax-exempt', null, true, 'exempt'],
    S: ['F', 2, 'School programme', 'nothing', null, false, null]
  };
  let cur = 'D';
  const tree = el('div', { class: 'w-tbwi-t' }), res = el('div', { class: 'w-tbwi-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btns = {};
  Object.entries(N).forEach(([id, [, d, name, def]]) => {
    const b = el('button', { style: { marginLeft: d * 18 + 'px' } }, el('span', { text: name }), el('small', { text: 'set here: ' + def }));
    b.addEventListener('click', () => { cur = id; draw(); }); btns[id] = b; tree.append(b);
  });
  function find(id, i, ok) { for (let k = id; k; k = N[k][0]) if (ok(N[k][i])) return k; return null; }
  function draw() {
    const path = []; for (let k = cur; k; k = N[k][0]) path.push(k);
    Object.entries(btns).forEach(([id, b]) => { b.className = id === cur ? 'on' : path.includes(id) ? 'path' : ''; b.setAttribute('aria-pressed', String(id === cur)); });
    const p = find(cur, 4, (x) => x !== null), inv = find(cur, 5, (x) => x), tax = find(cur, 6, (x) => x !== null);
    const row = (l, v, from) => el('div', {}, l + ' ', el('b', { text: v }), from === cur ? ' (set here)' : ` (from ${N[from][2]})`);
    res.innerHTML = '';
    res.append(row('Price per line:', N[p][4], p), row('Invoice goes to:', N[inv][2], inv), row('Tax:', N[tax][6], tax));
    cap.firstChild.textContent = p === cur && inv === cur && tax === cur
      ? 'The top of the tree. The contract is signed here, and everything below inherits from it unless a lower level says otherwise.'
      : `For a new line in ${N[cur][2]} the system climbs the highlighted path and takes the first value it meets for each question. Three answers can come from three different levels.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Click a department: who sets its price, who gets the invoice, is it taxed?' }), tree, res, cap); draw();
});
