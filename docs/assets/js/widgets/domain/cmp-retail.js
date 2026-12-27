/* Side-by-side market comparison (US / India / EU, same ten rows) + "same phone sale, three tax systems" calculator.
   All money maths is done in integer minor units (cents / paise) with half-up rounding. */
IA.widget('cmp-retail', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpr-style')) document.head.append(el('style', { id: 'w-cmpr-style', html: `
.w-cmpr-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.w-cmpr-pick .seg button { padding: 3px 8px; font-size: 12px; }
.w-cmpr-pick .tiny { margin-bottom: 3px; }
.w-cmpr-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid var(--border); padding: 7px 0; font-size: 13px; }
.w-cmpr-row h6 { grid-column: 1 / -1; margin: 0; font-size: 11.5px; text-transform: uppercase; letter-spacing: .06em; color: var(--text-3); }
.w-cmpr-row div { min-width: 0; overflow-wrap: anywhere; }
.w-cmpr-calc { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; margin-top: 14px; }
.w-cmpr-calc label { display: block; font-size: 12.5px; margin: 8px 0 2px; }
.w-cmpr-calc input[type=range] { width: 100%; }
.w-cmpr-calc .seg button { padding: 3px 8px; font-size: 12px; }
.w-cmpr-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; margin-top: 10px; }
.w-cmpr-card { border: 1px solid var(--border); border-radius: 10px; background: var(--surface); padding: 8px 10px; min-width: 0; }
.w-cmpr-card h5 { margin: 0 0 4px; font-size: 12.5px; }
.w-cmpr-card table { width: 100%; border-collapse: collapse; font-family: var(--mono); font-size: 12px; }
.w-cmpr-card td { padding: 1px 0; overflow-wrap: anywhere; }
.w-cmpr-card td:last-child { text-align: right; white-space: nowrap; }
.w-cmpr-card tr.tot td { border-top: 1px solid var(--border); font-weight: 700; color: var(--accent); }
.w-cmpr-card tr.ro td { color: var(--err); }
.w-cmpr-card p { margin: 5px 0 0; font-size: 11.5px; color: var(--text-3); }
@media (max-width: 480px) { .w-cmpr-row { font-size: 12px; } }
` }));
  const M = ['US', 'India', 'EU'];
  // rows: [dimension, [US, India, EU]]
  const R = [
    ['Tax model', ['State and local sales tax, added at checkout. No federal VAT. 45 states + DC levy it; rate depends on the exact location', 'GST inside the price. In-state: CGST + SGST. Across states: IGST. Mainly 5% and 18% slabs (plus 40%) since 22 Sep 2025; phones 18%', 'VAT inside the price. One standard rate per member state, 17% to 27%']],
    ['What the sticker means', ['MSRP or list price: a suggestion. The store sets the price; tax comes on top', 'MRP: legal maximum, printed on the pack, includes all taxes. Selling above it is an offence; below is normal', 'Shelf price must include VAT (price-indication rules). No legal ceiling']],
    ['Dominant payment at the counter', ['Credit and debit cards, wallets on card rails. Merchant pays interchange; PCI DSS for card data', 'UPI QR scan, then cards and cash. UPI and RuPay debit carry no merchant fee (a 0.4% fee on larger payments was announced for Oct 2026, then deferred)', 'Debit cards and contactless; interchange capped at 0.2% debit and 0.3% credit; strong customer authentication']],
    ['Phone financing', ['Operator instalment plan on the monthly bill, usually 0% over 24 to 36 months, often with bill credits', 'EMI from a finance company or card issuer at the counter, often “no-cost” (brand pays the interest). Operator not involved; phones are unlocked', 'Mixed: operator contracts with a device, or SIM-only plus retailer or bank credit under consumer-credit rules']],
    ['Invoice rule', ['Receipt with tax as a line. No national format or numbering rule', 'Tax invoice with seller GSTIN, HSN code, serial number unique per financial year. B2B e-invoice with IRN above ₹5 crore turnover. E-way bill for goods over ₹50,000 in transit', 'VAT invoice rules; simplified receipts for small consumer sales; certified tills in some countries']],
    ['Product code', ['UPC-A, 12 digits, on the pack. IMEI (15 digits) per phone', 'EAN-13 on the pack (GS1 prefix 890), plus HSN for tax. IMEI registered with the telecom department before first sale', 'EAN-13 on the pack. IMEI per phone. CN customs code for cross-border trade']],
    ['Address code', ['ZIP code: 5 digits, or 9 with ZIP+4. Structured street addresses', 'PIN code: 6 digits, first digit 1 to 9. Free-text addresses with landmarks', 'National postcodes, different format per country (5 digits in Germany and France)']],
    ['Fiscal year', ['Retailers: 52 or 53 weeks ending near 31 January, on a 4-5-4 week calendar', '1 April to 31 March for tax and almost all companies. “FY26” ended 31 March 2026', 'Mostly the calendar year; companies may choose another']],
    ['Peak season', ['Black Friday (day after Thanksgiving), Cyber Monday, then to Christmas', 'Festive season, Navratri to Diwali (September to November; the dates move each year): Big Billion Days, Great Indian Festival', 'Black Friday, Christmas, and regulated winter and summer sales in some countries']],
    ['Data law', ['No general federal law. California CCPA/CPRA and similar laws in a growing number of states', 'Digital Personal Data Protection Act, 2023; rules notified Nov 2025, main duties from about May 2027', 'GDPR, since 25 May 2018']]
  ];
  let a = 0, b = 1;
  const segA = el('div', { class: 'seg', role: 'group', 'aria-label': 'Left market' }), segB = el('div', { class: 'seg', role: 'group', 'aria-label': 'Right market' });
  const table = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function seg(node, get, set) { M.forEach((m, i) => { const bt = el('button', { text: m }); bt.addEventListener('click', () => { set(i); render(); }); node.append(bt); }); node._get = get; }
  seg(segA, () => a, (i) => { a = i; }); seg(segB, () => b, (i) => { b = i; });
  function render() {
    [segA, segB].forEach((s) => [...s.children].forEach((c, i) => { const on = i === s._get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }));
    table.innerHTML = '';
    R.forEach(([dim, v]) => table.append(el('div', { class: 'w-cmpr-row' }, el('h6', { text: dim }), el('div', { text: v[a] }), el('div', { text: v[b] }))));
    cap.firstChild.textContent = a === b ? 'Pick two different markets to compare.'
      : `${M[a]} on the left, ${M[b]} on the right, same ten rows. The first five rows change how a sale is priced, paid and invoiced; the last five change the identifiers, calendars and laws your code must look up.`;
  }

  // ---- calculator: one tag price, three tax systems ----
  const TAGS = [9999, 19999, 49900, 59999, 79999, 99900, 119999, 1499900, 5999900, 7999900];   // minor units
  const EU = [['Germany', 19], ['France', 20], ['Ireland', 23], ['Hungary', 27]];
  let ti = 4, usRate = 8875, inMode = 0, eu = 0;                 // usRate in thousandths of a percent
  const mulRate = (base, thou) => Math.floor((base * thou + 50000) / 100000);          // half-up, integers only
  const backOut = (gross, pctWhole) => Math.floor((gross * 100 * 2 + (100 + pctWhole)) / (2 * (100 + pctWhole)));
  const f = (n, loc) => (n < 0 ? '−' : '') + (Math.abs(n) / 100).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tagR = el('input', { type: 'range', min: '0', max: String(TAGS.length - 1), step: '1', value: String(ti), 'aria-label': 'Tag price' });
  const usR = el('input', { type: 'range', min: '0', max: '10500', step: '125', value: String(usRate), 'aria-label': 'US combined sales tax rate' });
  const tagL = el('label'), usL = el('label');
  const inSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Indian sale type' }), euSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'EU country' });
  ['In-state (counter sale)', 'Shipped to another state'].forEach((t, i) => { const bt = el('button', { text: t }); bt.addEventListener('click', () => { inMode = i; calc(); }); inSeg.append(bt); });
  EU.forEach((c, i) => { const bt = el('button', { text: `${c[0]} ${c[1]}%` }); bt.addEventListener('click', () => { eu = i; calc(); }); euSeg.append(bt); });
  tagR.addEventListener('input', () => { ti = +tagR.value; calc(); });
  usR.addEventListener('input', () => { usRate = +usR.value; calc(); });
  const cards = el('div', { class: 'w-cmpr-cards' });
  const calcCap = el('div', { class: 'tiny', 'aria-live': 'polite', style: 'margin-top:8px' });
  function card(title, rows, note) {
    const t = el('table');
    rows.forEach(([k, v, cls]) => t.append(el('tr', cls ? { class: cls } : {}, el('td', { text: k }), el('td', { text: v }))));
    return el('div', { class: 'w-cmpr-card' }, el('h5', { text: title }), t, el('p', { text: note }));
  }
  function calc() {
    [...inSeg.children].forEach((c, i) => { c.classList.toggle('on', i === inMode); c.setAttribute('aria-pressed', String(i === inMode)); });
    [...euSeg.children].forEach((c, i) => { c.classList.toggle('on', i === eu); c.setAttribute('aria-pressed', String(i === eu)); });
    const tag = TAGS[ti];
    tagL.textContent = `Number on the price tag: ${f(tag, 'en-US')} (read as $, ₹ or €; no currency conversion)`;
    usL.textContent = `US combined state + local rate: ${(usRate / 1000).toFixed(3)}%` + (usRate === 0 ? ' (for example Oregon)' : usRate === 8875 ? ' (New York City)' : '');
    // US: add on top
    const usTax = mulRate(tag, usRate);
    // India: back out 18%, then heads
    const taxable = backOut(tag, 18);
    const rows = [['MRP on the box', '₹' + f(tag, 'en-IN')], ['Taxable value', '₹' + f(taxable, 'en-IN')]];
    let sum = taxable;
    if (inMode === 0) { const h = mulRate(taxable, 9000); sum += 2 * h; rows.push(['CGST 9%', '₹' + f(h, 'en-IN')], ['SGST 9%', '₹' + f(h, 'en-IN')]); }
    else { const g = mulRate(taxable, 18000); sum += g; rows.push(['IGST 18%', '₹' + f(g, 'en-IN')]); }
    const ro = tag - sum;
    if (ro !== 0) rows.push(['Round-off', '₹' + f(ro, 'en-IN'), 'ro']);
    rows.push(['Customer pays', '₹' + f(tag, 'en-IN'), 'tot']);
    // EU: back out VAT, one head as the remainder
    const r = EU[eu][1], net = backOut(tag, r);
    cards.innerHTML = '';
    cards.append(
      card('US: tax added on top', [['Shelf price', '$' + f(tag, 'en-US')], [`Sales tax ${(usRate / 1000).toFixed(3)}%`, '$' + f(usTax, 'en-US')], ['Customer pays', '$' + f(tag + usTax, 'en-US'), 'tot']], 'tax = price × rate. The total is not on the tag.'),
      card('India: GST inside the MRP', rows, 'taxable = MRP × 100 ÷ 118. Each head is rounded to the paisa.'),
      card(`EU (${EU[eu][0]}): VAT inside`, [['Shelf price', '€' + f(tag, 'de-DE')], ['Net of VAT', '€' + f(net, 'de-DE')], [`VAT ${r}%`, '€' + f(tag - net, 'de-DE')], ['Customer pays', '€' + f(tag, 'de-DE'), 'tot']], `net = price × 100 ÷ ${100 + r}. VAT is the remainder.`));
    calcCap.textContent = `Same number on the tag, three outcomes. The US customer pays ${f(usTax, 'en-US')} more than the tag; the Indian and EU customers pay exactly the tag, and the seller keeps ${f(taxable, 'en-IN')} and ${f(net, 'en-US')} of it. `
      + (ro !== 0 ? `In India the separately rounded tax heads miss the MRP by ${f(Math.abs(ro), 'en-IN')}: that is the round-off line on a real invoice. Switch the Indian sale type to see it appear or vanish.` : 'Here the Indian tax heads add back to the MRP exactly; try a tag ending in 99 with the in-state split to see a one-paisa round-off.');
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Pick two markets' }),
    el('div', { class: 'w-cmpr-pick' }, el('div', {}, el('div', { class: 'tiny', text: 'Left' }), segA), el('div', {}, el('div', { class: 'tiny', text: 'Right' }), segB)),
    table,
    el('div', { class: 'w-cmpr-calc' }, el('div', { class: 'kicker', text: 'Same phone sale, three tax systems. Move the sliders, pick the sale type and country' }),
      tagL, tagR, usL, usR, el('label', { text: 'India: where does the phone go?' }), inSeg, el('label', { text: 'EU: which member state?' }), euSeg, cards, calcCap)), cap);
  render(); calc();
});
