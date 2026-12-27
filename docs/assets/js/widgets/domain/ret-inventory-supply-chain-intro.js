/* Beginner intro: the three identifiers on one phone box - SKU, GTIN (barcode) and IMEI (serial). */
IA.widget('ret-inventory-supply-chain-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-risi-style')) document.head.append(el('style', { id: 'w-risi-style', html: `
.w-risi-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface-2); margin-top: 10px; }
.w-risi-id { font-family: var(--mono); font-size: 17px; color: var(--accent); font-weight: 700; overflow-wrap: anywhere; }
.w-risi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 8px; }
.w-risi-g div { font-size: 12px; color: var(--text-3); }
.w-risi-g b { display: block; color: var(--text); font-size: 13px; }
` }));
  const D = {
    sku: ['PHONE-128-BLK', 'The retailer', 'One sellable variant: model, storage, colour', 'Every unit of this variant', 'Pricing, replenishment, reporting',
      'The SKU is the retailer’s own name for the product. Two retailers selling the same phone use different SKUs. Stock of accessories is kept as a quantity per SKU and location.'],
    gtin: ['0 36000 29145 2', 'The brand owner (via GS1)', 'The product, worldwide', 'Every unit of this product', 'Scanning at receiving and at the till',
      'The barcode carries a GTIN: here a 12-digit UPC-A whose last digit, 2, is a check digit. It tells the scanner what kind of thing this is, not which one. The retailer maps GTIN to SKU.'],
    imei: ['35 693410 123456 5', 'The manufacturer', 'This one physical device', 'Exactly one unit', 'Activation, returns, theft blocklist, trade-in',
      'The IMEI is unique to one handset: 8 digits for the model, 6 for the unit, 1 check digit (the number shown is made up for illustration). Scanning it at every hand-off is how a phone is tracked from carton to customer.']
  };
  let cur = 'sku';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Identifier' });
  const card = el('div', { class: 'w-risi-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['sku', 'SKU'], ['gtin', 'Barcode (GTIN)'], ['imei', 'Serial (IMEI)']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === cur ? 'on' : '', 'aria-pressed': String(id === cur) });
    b.addEventListener('click', () => { cur = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const [v, who, what, share, use, text] = D[cur];
    card.innerHTML = '';
    const g = el('div', { class: 'w-risi-g' });
    [['Assigned by', who], ['Identifies', what], ['Shared by', share], ['Used for', use]].forEach(([l, t]) => g.append(el('div', {}, el('b', { text: l }), t)));
    card.append(el('div', { class: 'w-risi-id', text: v }), g);
    cap.firstChild.textContent = text;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'One phone box carries three different numbers. Click each one.' }), seg, card, cap);
  draw();
});
