/* Trade lifecycle state machine: step through 8 stages on a T+1 market; inject a failure and repair it. */
IA.widget('bank-trade-lifecycle', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-btl-style')) document.head.append(el('style', { id: 'w-btl-style', html: `
.w-btl-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); gap: 8px; margin-top: 4px; }
.w-btl-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); font-size: 12px; opacity: .5; transition: opacity .3s, border-color .3s; }
.w-btl-c b { display: block; font-size: 13px; color: var(--text); }
.w-btl-c .d { font-family: var(--mono); font-size: 11px; color: var(--text-3); display: flex; justify-content: space-between; }
.w-btl-c .o { color: var(--text-3); }
.w-btl-c.done { opacity: 1; border-color: var(--ok); } .w-btl-c.done .st { color: var(--ok); }
.w-btl-c.cur { opacity: 1; border-color: var(--accent); background: var(--accent-soft); } .w-btl-c.cur .st { color: var(--accent); }
.w-btl-c.bad { opacity: 1; border-color: var(--err); } .w-btl-c.bad .st { color: var(--err); }
.w-btl-c.fixed { opacity: 1; border-color: var(--warn); } .w-btl-c.fixed .st { color: var(--warn); }
.w-btl-c .st { font-weight: 700; font-size: 11.5px; margin-top: 3px; min-height: 15px; }
.w-btl-k { display: flex; flex-wrap: wrap; gap: 6px 16px; font-family: var(--mono); font-size: 12.5px; margin-top: 10px; }
` }));
  // [name, day, owner/system, what happens]
  const ST = [
    ['Order', 'T 10:02', 'Front · OMS', 'The portfolio manager orders BUY 1,000 shares. Pre-trade checks pass. The order goes to the broker as FIX NewOrderSingle (35=D).'],
    ['Execution', 'T 10:02', 'Front · venue', 'The broker fills 1,000 at 50.00 on the exchange and returns FIX ExecutionReports (35=8). Price and risk are now fixed: this is trade date.'],
    ['Capture', 'T 10:03', 'Front / middle', 'The fill is booked as a trade: ISIN, side, quantity, price, counterparty, trade date. The traded position and P&L update immediately.'],
    ['Enrichment', 'T 10:03', 'Middle · ref data', 'The trade gets its settlement date (T+1), fees and the standing settlement instructions (SSI) of both parties: custodian, account, depository.'],
    ['Confirm / affirm', 'T by 21:00', 'Middle office', 'Broker and client compare economics and allocations. The client’s side affirms the confirmation on trade date. Settlement instructions go to the custodians.'],
    ['Clearing', 'T night', 'CCP', 'The central counterparty has novated the exchange trade and nets it with the member’s other trades in this share. Margin is called.'],
    ['Settlement', 'T+1', 'Back office · CSD', 'The depository checks that both instructions match and that seller has the shares and buyer the cash, then moves 1,000 shares against 50,000 in one step: delivery versus payment.'],
    ['Custody', 'T+1 →', 'Custodian', 'The shares sit in the buyer’s custody account. The settled position now equals the traded position. Dividends and corporate actions are serviced from here on; positions and cash are reconciled daily.']
  ];
  const FAIL = {
    none: null,
    ssi: { at: 3, label: 'SSI missing', bad: 'No settlement instruction is on file for this counterparty and market. The trade cannot be instructed and drops into the repair queue. Straight-through processing is broken.', fix: 'Operations obtains and verifies the SSI (four-eyes check) and re-enriches the trade. Cost: a manual touch and lost time. If this happens late in the day the affirmation deadline is at risk.', days: 0 },
    mismatch: { at: 4, label: 'Price mismatch', bad: 'The broker’s confirmation says 50.10, the client booked 50.00. The trade is unmatched and cannot be affirmed. Under T+1 only hours remain to sort it out.', fix: 'The two sides compare execution records, the wrong booking is cancelled and rebooked at the agreed price, and the trade is affirmed. Nothing is updated in place: cancel and correct.', days: 0 },
    short: { at: 6, label: 'Seller short of securities', bad: 'The instructions match, the buyer’s cash is ready, but the seller’s account holds only 400 shares (the rest is out on loan). The depository cannot deliver: the trade FAILS on its intended settlement date.', fix: 'The seller recalls the loan or borrows shares; the trade settles on T+2, one day late. The buyer was missing the shares for a day, and in the EU the seller would pay a CSDR cash penalty: 50,000 × 1 bp × 1 day = 5.00.', days: 1 }
  };
  let mode = 'none', step = -1, broken = false, repaired = false;
  const grid = el('div', { class: 'w-btl-g' }), kpi = el('div', { class: 'w-btl-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Failure to inject' });
  [['none', 'No failure'], ['ssi', 'Missing SSI'], ['mismatch', 'Price mismatch'], ['short', 'Seller short']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === mode ? 'on' : '', 'aria-pressed': String(id === mode) });
    b.addEventListener('click', () => { mode = id; step = -1; broken = false; repaired = false; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  const next = el('button', { class: 'btn primary', onclick: () => {
    const f = FAIL[mode];
    if (broken) { broken = false; repaired = true; return draw(); }
    if (step >= ST.length - 1) { step = -1; repaired = false; return draw(); }
    step++;
    if (f && step === f.at && !repaired) broken = true;
    draw();
  } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-controls' }, next, seg),
    el('div', { class: 'tiny', text: 'Pick a failure (or none), then press the button to move the trade one stage at a time.' }),
    grid, kpi), cap);

  function draw() {
    const f = FAIL[mode];
    grid.innerHTML = '';
    ST.forEach(([name, day, owner], i) => {
      let cls = '', st = '';
      if (i < step) { cls = 'done'; st = '✓ done'; }
      if (i === step) { cls = 'cur'; st = '● in progress'; }
      if (f && i === f.at && i <= step) {
        if (broken) { cls = 'bad'; st = '✗ ' + f.label; }
        else if (repaired) { cls = i === step ? 'fixed cur' : 'fixed'; st = '⚠ repaired by hand'; }
      }
      grid.append(el('div', { class: 'w-btl-c ' + cls }, el('div', { class: 'd' }, el('span', { text: String(i + 1) }), el('span', { text: day })), el('b', { text: name }), el('div', { class: 'o', text: owner }), el('div', { class: 'st', text: st })));
    });
    const settled = step >= 6 && !(broken && f && f.at === 6);
    const late = f && repaired && step >= 6 ? f.days : 0;
    kpi.innerHTML = '';
    [['traded position', step >= 2 ? '+1,000' : '0'], ['settled position', settled ? '+1,000' : '0'], ['settles', step < 6 ? '—' : settled ? (late ? 'T+2 (1 day late)' : 'T+1 on time') : 'FAILING'], ['STP', f && (broken || repaired) && step >= f.at ? 'no (manual touch)' : 'yes']].forEach(([l, v]) => kpi.append(el('span', {}, l + ': ', el('b', { text: v }))));
    let t, cls = 'caption', n = step < 0 ? '0/8' : (step + 1) + '/8';
    if (step < 0) t = 'A buy of 1,000 shares at 50.00 on a T+1 market. Press “Start” to send the order.';
    else if (broken) { t = f.bad; cls += ' err'; }
    else if (f && repaired && step === f.at) { t = f.fix; cls += ' warn'; }
    else t = ST[step][3];
    cap.className = cls; cap.children[0].textContent = n; cap.children[1].textContent = t;
    next.textContent = step < 0 ? 'Start ›' : broken ? '🔧 Repair' : step >= ST.length - 1 ? '↺ Restart' : 'Next stage ›';
  }
  draw();
});
