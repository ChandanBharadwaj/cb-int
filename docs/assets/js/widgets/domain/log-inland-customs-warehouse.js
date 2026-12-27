/* Incoterm and landed cost explorer: who pays each block, where risk passes, duty on US or EU basis. Illustrative amounts. */
IA.widget('log-inland-customs-warehouse', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-licw-style')) document.head.append(el('style', { id: 'w-licw-style', html: `
.w-licw-t { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 10px; }
.w-licw-t button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 8px; padding: 5px 9px; font: 600 12.5px var(--mono); cursor: pointer; }
.w-licw-t button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.w-licw-r { display: grid; grid-template-columns: 1fr 74px 64px; gap: 8px; align-items: center; padding: 4px 8px; font-size: 13px; border-left: 4px solid var(--border); margin: 2px 0; background: var(--surface-2); border-radius: 0 7px 7px 0; }
.w-licw-r.s { border-left-color: var(--accent); } .w-licw-r.b { border-left-color: var(--accent-2); }
.w-licw-r .n { font-family: var(--mono); text-align: right; } .w-licw-r .p { font-size: 11.5px; font-weight: 700; text-align: right; }
.w-licw-r.s .p { color: var(--accent); } .w-licw-r.b .p { color: var(--accent-2); }
.w-licw-risk { display: flex; align-items: center; gap: 8px; color: var(--err); font-size: 11.5px; font-weight: 700; margin: 3px 0; }
.w-licw-risk::before, .w-licw-risk::after { content: ''; flex: 1; border-top: 2px dashed var(--err); }
.w-licw-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 8px; margin-top: 10px; }
.w-licw-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 9px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-licw-k b { display: block; font-family: var(--mono); font-size: 16.5px; color: var(--text); }
` }));
  const UNITS = 2000;
  // id, label, amount (duty is calculated)
  const B = [['goods', 'Goods at the factory', 40000], ['haul', 'Truck to the port', 700], ['exp', 'Export clearance', 100], ['oth', 'Origin terminal', 250], ['load', 'Loading on board', 150],
    ['sea', 'Ocean freight', 3000], ['ins', 'Cargo insurance', 100], ['dth', 'Destination terminal', 600], ['brk', 'Import clearance (broker)', 150], ['duty', 'Import duty', 0], ['del', 'Delivery to the warehouse', 750], ['unl', 'Unloading', 100]];
  const upTo = (id) => B.slice(1, B.findIndex((b) => b[0] === id) + 1).map((b) => b[0]);
  const fob = upTo('load'), sea = [...fob, 'sea'];
  // seller pays, risk passes after block, remark
  const T = {
    EXW: [[], 'goods', 'The seller only makes the goods available. The buyer even has to load them and clear the export in a foreign country, which is often impractical.'],
    FCA: [upTo('exp'), 'exp', 'The seller hands the cleared goods to the buyer’s carrier, here at the port terminal. Cost and risk change at the same point. The usual choice for containers.'],
    FAS: [upTo('oth'), 'oth', 'The seller brings the goods alongside the ship. Made for bulk and project cargo, not for containers.'],
    FOB: [fob, 'load', 'Cost and risk change when the goods are on board. For a container this is late: the seller gave it away at the terminal days before.'],
    CFR: [sea, 'load', 'The seller pays the ocean freight, but the risk passed on board in the origin port. At sea the buyer has the risk on a voyage it did not book.'],
    CIF: [[...sea, 'ins'], 'load', 'As CFR, plus insurance bought by the seller for the buyer. The default cover is basic (Clauses C). The risk still passes at origin.'],
    CPT: [sea, 'exp', 'The container version of CFR: the seller pays carriage to the named place, here the destination port. Risk passes to the buyer at hand-over to the first carrier.'],
    CIP: [[...sea, 'ins'], 'exp', 'As CPT, plus insurance with broad cover by default (Clauses A).'],
    DAP: [[...sea, 'ins', 'dth', 'del'], 'del', 'The seller carries cost and risk to the buyer’s door. The buyer clears import and pays duty. If the buyer is slow with customs, the truck waits, and the contract must say who pays.'],
    DPU: [[...sea, 'ins', 'dth', 'del', 'unl'], 'unl', 'The only rule in which the seller also unloads at destination.'],
    DDP: [[...sea, 'ins', 'dth', 'brk', 'duty', 'del'], 'del', 'The seller pays everything including duty and must be able to act as importer in the buyer’s country. Easy for the buyer, risky for a seller without a registration there.']
  };
  let term = 'CIF', dest = 'EU', rate = 5;
  const usd = (n) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  const bar = el('div', { class: 'w-licw-t', role: 'group', 'aria-label': 'Incoterms rule' }), list = el('div'), k = el('div', { class: 'w-licw-k' });
  Object.keys(T).forEach((t) => bar.append(el('button', { text: t, onclick: () => { term = t; draw(); } })));
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Destination' });
  [['US', 'United States'], ['EU', 'EU (21% VAT)']].forEach(([id, l]) => seg.append(el('button', { text: l, 'data-id': id, onclick: () => { dest = id; draw(); } })));
  const r = el('input', { type: 'range', min: '0', max: '20', step: '1', value: '5', 'aria-label': 'Duty rate' }), rv = el('b');
  r.addEventListener('input', () => { rate = +r.value; draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Click an Incoterms rule, choose the destination, move the duty rate. One container with 2,000 units. The seller adds its costs to the price without a margin.' }),
    bar, el('div', { class: 'w-controls' }, seg, el('label', {}, 'Duty rate ', r, rv)), list, k), cap);
  function draw() {
    const [pays, risk, text] = T[term];
    const amt = Object.fromEntries(B.map((b) => [b[0], b[2]]));
    const atPort = ['goods', 'haul', 'exp', 'oth', 'load'].reduce((s, id) => s + amt[id], 0);
    const value = dest === 'US' ? atPort : atPort + amt.sea + amt.ins;
    amt.duty = Math.round(value * rate) / 100;
    const total = Object.values(amt).reduce((s, v) => s + v, 0), vat = dest === 'EU' ? total * 0.21 : 0;
    const price = amt.goods + pays.reduce((s, id) => s + amt[id], 0);
    rv.textContent = rate + '%';
    [...bar.children].forEach((b) => { const on = b.textContent === term; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [...seg.children].forEach((b) => { const on = b.getAttribute('data-id') === dest; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    list.innerHTML = '';
    B.forEach(([id, l]) => {
      const s = id === 'goods' || pays.includes(id);
      list.append(el('div', { class: 'w-licw-r ' + (s ? 's' : 'b') }, el('span', { text: l }), el('span', { class: 'n', text: usd(amt[id]) }), el('span', { class: 'p', text: s ? 'seller' : 'buyer' })));
      if (id === risk) list.append(el('div', { class: 'w-licw-risk', text: 'risk passes to the buyer' }));
    });
    k.innerHTML = '';
    [[usd(price), `price on the invoice (${term})`], [usd(total - price), 'paid by the buyer on top'], [usd(total), 'landed cost'], ['$' + (total / UNITS).toFixed(2), 'per unit'], [usd(value), `customs value (${dest} basis)`], [vat ? usd(vat) : 'none', vat ? 'import VAT, normally recovered' : 'import VAT in the US']].forEach(([v, t]) => k.append(el('div', {}, el('b', { text: v }), t)));
    cap.firstChild.textContent = `${term}: ${text} ` + (dest === 'US'
      ? `US duty is taken on the value without ocean freight and insurance: ${rate}% of ${usd(value)} = ${usd(amt.duty)}. Processing and harbor fees are left out here.`
      : `EU duty is taken on the value including ocean freight and insurance: ${rate}% of ${usd(value)} = ${usd(amt.duty)}.`) + ' Try another rule: the invoice price moves, the landed cost does not.';
  }
  draw();
});
