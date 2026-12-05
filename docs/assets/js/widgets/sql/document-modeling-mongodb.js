/* Embed vs reference: pick a model and an operation; highlight which documents are read or written. */
IA.widget('document-modeling-mongodb', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-dmm-style')) document.head.append(el('style', { id: 'w-dmm-style', html: `
.w-dmm-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin-top: 10px; }
.w-dmm-col { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-width: 0; }
.w-dmm-col h5 { margin: 0 0 6px; font-size: 12.5px; font-family: var(--mono); }
.w-dmm-d { border: 1px solid var(--border); background: var(--surface); border-radius: 8px; padding: 5px 7px; font-family: var(--mono); font-size: 11.5px; margin-bottom: 5px; white-space: pre-wrap; word-break: break-word; transition: all .3s; }
.w-dmm-d.r { border-color: var(--accent); background: var(--accent-soft); }
.w-dmm-d.w { border-color: var(--err); background: color-mix(in srgb, var(--err) 12%, var(--surface)); }
.w-dmm-stat { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.w-dmm-stat span { font-size: 12px; padding: 2px 8px; border-radius: 99px; border: 1px solid var(--border); }
.w-dmm-stat .rd { border-color: var(--accent); color: var(--accent); }
.w-dmm-stat .wr { border-color: var(--err); color: var(--err); }
` }));
  const MODELS = {
    embed: { label: 'Embedded customer', cols: [['orders', [
      ['o1', '{_id: 1001,\n customer: {id: 7, name: "Asha",\n   email: "asha@…"},\n items: [A1×2, B2×1]}'],
      ['o2', '{_id: 1002,\n customer: {id: 7, name: "Asha",\n   email: "asha@…"},\n items: [C3×1]}'],
      ['o3', '{_id: 1003,\n customer: {id: 7, name: "Asha",\n   email: "asha@…"},\n items: [A1×5]}']]]] },
    ref: { label: 'Referenced customer', cols: [['orders', [
      ['o1', '{_id: 1001, customerId: 7,\n items: [A1×2, B2×1]}'],
      ['o2', '{_id: 1002, customerId: 7,\n items: [C3×1]}'],
      ['o3', '{_id: 1003, customerId: 7,\n items: [A1×5]}']]], ['customers', [['c7', '{_id: 7, name: "Asha",\n email: "asha@…"}']]]] }
  };
  const OPS = {
    read: { label: 'Read order 1001 with customer', embed: { r: ['o1'], w: [], t: 'One document read. Everything needed is inside order 1001.' },
      ref: { r: ['o1', 'c7'], w: [], t: 'Two reads: the order, then the customer by id (a second query or a $lookup).' } },
    email: { label: 'Customer changes email', embed: { r: ['o1', 'o2', 'o3'], w: ['o1', 'o2', 'o3'], t: 'Every order that copied the email must be rewritten. updateMany is atomic per document only, so readers can see a mix of old and new emails. 1,000 orders means 1,000 writes.' },
      ref: { r: ['c7'], w: ['c7'], t: 'One document write. All orders see the new email on their next lookup.' } },
    item: { label: 'Add item to order 1003', embed: { r: [], w: ['o3'], t: 'One atomic $push into order 1003. Same in both models: line items are owned and bounded, so embed them.' },
      ref: { r: [], w: ['o3'], t: 'One atomic $push into order 1003. Same in both models: line items are owned and bounded, so embed them.' } }
  };
  let model = 'embed', op = 'read', gen = 0;
  const seg1 = el('div', { class: 'seg', role: 'group', 'aria-label': 'Model' });
  const seg2 = el('div', { class: 'seg', role: 'group', 'aria-label': 'Operation' });
  const cols = el('div', { class: 'w-dmm-cols' });
  const stat = el('div', { class: 'w-dmm-stat' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', 'aria-live': 'polite' }));
  function mk(seg, obj, get, set) {
    seg.innerHTML = '';
    for (const k in obj) { const b = el('button', { text: obj[k].label, class: get() === k ? 'on' : '', 'aria-pressed': String(get() === k) }); b.addEventListener('click', () => { set(k); render(); }); seg.append(b); }
  }
  const docs = {};
  async function render() {
    const g = ++gen;
    mk(seg1, MODELS, () => model, (k) => { model = k; });
    mk(seg2, OPS, () => op, (k) => { op = k; });
    cols.innerHTML = '';
    for (const [name, list] of MODELS[model].cols) {
      const c = el('div', { class: 'w-dmm-col' }, el('h5', { text: name }));
      for (const [id, txt] of list) { docs[id] = el('div', { class: 'w-dmm-d', text: txt }); c.append(docs[id]); }
      cols.append(c);
    }
    const o = OPS[op][model];
    cap.firstChild.textContent = '…'; stat.innerHTML = '';
    if (!reduced) { await sleep(250); if (g !== gen) return; }
    for (const id of o.r) { docs[id].classList.add('r'); if (!reduced) { await sleep(300); if (g !== gen) return; } }
    for (const id of o.w) { docs[id].classList.remove('r'); docs[id].classList.add('w'); if (!reduced) { await sleep(300); if (g !== gen) return; } }
    stat.append(el('span', { class: 'rd', text: `documents read: ${o.r.length}` }), el('span', { class: 'wr', text: `documents written: ${o.w.length}` }));
    cap.firstChild.textContent = o.t;
  }
  root.append(el('div', { class: 'w-controls' }, seg1), el('div', { class: 'w-controls', style: { marginTop: '6px' } }, seg2), cols, stat, cap);
  render();
});
