/* Step an order from PM decision to settled position: fills arrive, average price and pro-rata allocation recompute. */
IA.widget('am-order-lifecycle', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amo-style')) document.head.append(el('style', { id: 'w-amo-style', html: `
.w-amo-st { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 10px; }
.w-amo-st span { font-size: 11.5px; padding: 3px 8px; border-radius: 99px; border: 1px solid var(--border); background: var(--surface); color: var(--text-3); }
.w-amo-st span.done { color: var(--text); border-color: var(--text-3); }
.w-amo-st span.cur { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); font-weight: 600; }
.w-amo-msg { font-family: var(--mono); font-size: 11.5px; padding: 7px 9px; border: 1px dashed var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text); overflow-wrap: anywhere; min-height: 2.6em; }
.w-amo-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 10px; }
.w-amo-tb th, .w-amo-tb td { padding: 5px 4px; border-bottom: 1px solid var(--border); text-align: right; }
.w-amo-tb th:first-child, .w-amo-tb td:first-child { text-align: left; }
.w-amo-tb th { font-weight: 600; color: var(--text-3); font-size: 11.5px; }
.w-amo-tb td { font-family: var(--mono); }
.w-amo-tb td.hi { color: var(--accent); font-weight: 600; }
.w-amo-sum { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; margin-top: 8px; color: var(--text-3); }
.w-amo-sum b { color: var(--text); font-family: var(--mono); }
@media (max-width: 480px) { .w-amo-tb { font-size: 11px; } .w-amo-tb th { font-size: 10.5px; } }
` }));
  const FUNDS = [['Growth', 5000], ['Balanced', 3000], ['Income', 2000]];
  const TOTAL = 10000, LOT = 100;
  const FILLS = [[2000, 50.10], [3000, 50.20], [2300, 50.34], [2700, 50.40]];
  const STAGES = ['Decision', 'Compliance', 'Block sent', 'Fill 1', 'Fill 2', 'Fill 3', 'Fill 4', 'Allocated', 'Affirmed', 'Settled T+1'];
  const TXT = [
    ['PM raises the ACME target in three funds. The OMS turns target weights into share orders per fund.', 'OMS: 3 orders created · BUY ACME · 5,000 / 3,000 / 2,000'],
    ['Each order is checked on the pro-forma portfolio. Growth and Income pass. Balanced hits a soft rule (4.6% of net assets vs a 4.5% warning level) and the PM overrides it with a reason. A hard rule would have blocked it.', 'COMPLIANCE: PASS · WARN(override: "within 5% limit, model weight") · PASS'],
    ['The trader merges the three orders into one block so the funds do not compete, and sends it to a broker algorithm over FIX.', '35=D | 11=BLK-7001 | 55=ACME | 54=1 (buy) | 38=10000 | 40=1 (market, VWAP algo)'],
    ['First partial fill. If trading stopped now, each fund would get its pro-rata share of 2,000 shares at the same price.', '35=8 | 17=E1 | 39=1 | 32=2000 | 31=50.10 | 14=2000 | 151=8000'],
    ['Second partial fill at a higher price. The average price is weighted by quantity, not a simple average of the two prices.', '35=8 | 17=E2 | 39=1 | 32=3000 | 31=50.20 | 14=5000 | 151=5000'],
    ['Third fill: 7,300 done. Exact pro-rata would be 3,650 / 2,190 / 1,460, which are not round lots. Round down to 100s and give the 200 left over to the largest order.', '35=8 | 17=E3 | 39=1 | 32=2300 | 31=50.34 | 14=7300 | 151=2700'],
    ['Final fill: the block is complete. Every fund will receive its full order at the block average price.', '35=8 | 17=E4 | 39=2 (filled) | 32=2700 | 31=50.40 | 14=10000 | 151=0'],
    ['Allocation is booked and sent to the broker: each fund gets its shares at the same average price. The IBOR positions (trade-date view) already show the shares.', 'ALLOC: Growth 5,000 · Balanced 3,000 · Income 2,000 @ avg price'],
    ['Broker and manager match the trade details electronically and the trade is affirmed on trade date. Settlement instructions go to each fund’s custodian.', 'CTM: MATCH AGREED → affirmed · SSI enriched · custodians instructed'],
    ['Next business day: shares and cash swap at the depository. Only now does the custodian position change. IBOR, ABOR and custodian agree.', 'SETTLED DvP · custodian positions updated · reconciliation clean']
  ];
  let step = 0;
  const st = el('div', { class: 'w-amo-st' }), msg = el('div', { class: 'w-amo-msg' }), tb = el('table', { class: 'w-amo-tb' }), sum = el('div', { class: 'w-amo-sum' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary', text: 'Next step ›' }), back = el('button', { class: 'btn', text: '‹ Back' }), reset = el('button', { class: 'btn', text: '↺ Reset' });
  next.addEventListener('click', () => { if (step < STAGES.length - 1) step++; draw(); });
  back.addEventListener('click', () => { if (step > 0) step--; draw(); });
  reset.addEventListener('click', () => { step = 0; draw(); });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Press “Next step” to move the order forward. The table recomputes at every fill.' }),
    el('div', { class: 'w-controls' }, back, next, reset), st, msg, sum, tb), cap);
  const n = (v) => v.toLocaleString('en-US');
  function draw() {
    st.innerHTML = ''; STAGES.forEach((s, i) => st.append(el('span', { class: i < step ? 'done' : i === step ? 'cur' : '', text: s })));
    const nf = Math.max(0, Math.min(4, step - 2));
    let filled = 0, notional = 0;
    for (let i = 0; i < nf; i++) { filled += FILLS[i][0]; notional += FILLS[i][0] * FILLS[i][1]; }
    const avg = filled ? notional / filled : 0;
    const alloc = FUNDS.map(([, q]) => Math.floor(filled * q / TOTAL / LOT) * LOT);
    const left = filled - alloc.reduce((a, b) => a + b, 0); alloc[0] += left;
    const booked = step >= 7, settled = step >= 9;
    msg.textContent = TXT[step][1];
    sum.innerHTML = ''; sum.append(
      el('span', {}, 'Filled ', el('b', { text: n(filled) + ' / ' + n(TOTAL) })),
      el('span', {}, 'Average price ', el('b', { text: filled ? avg.toFixed(4) : '–' })),
      el('span', {}, 'Leftover lots to Growth ', el('b', { text: n(left) })));
    tb.innerHTML = '';
    tb.append(el('tr', {}, ['Fund', 'Ordered', booked ? 'Allocated' : 'Pro-rata now', 'IBOR', 'Custodian'].map((h) => el('th', { text: h }))));
    FUNDS.forEach(([name, q], i) => tb.append(el('tr', {},
      el('td', { text: name }), el('td', { text: n(q) }),
      el('td', { class: nf ? 'hi' : '', text: nf ? n(alloc[i]) : '–' }),
      el('td', { text: booked ? '+' + n(alloc[i]) : nf ? 'working' : '0' }),
      el('td', { text: settled ? '+' + n(alloc[i]) : '0' }))));
    cap.firstChild.textContent = TXT[step][0] + (nf && !booked ? ` Average so far: ${avg.toFixed(4)}.` : booked ? ` Block average price: ${avg.toFixed(4)}, notional $${n(Math.round(notional))}.` : '');
    back.disabled = step === 0; next.disabled = step === STAGES.length - 1;
  }
  draw();
});
