/* Order state machine: step through ship / pickup / ship-from-store, inject a failure, and see the compensating actions. */
IA.widget('ret-omnichannel-orders', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-roo-style')) document.head.append(el('style', { id: 'w-roo-style', html: `
.w-roo-row { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin-bottom: 8px; }
.w-roo-row > span { font-size: 12px; color: var(--text-3); }
.w-roo-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 10px 0; }
.w-roo-chips span { font-family: var(--mono); font-size: 10.5px; padding: 4px 7px; border-radius: 7px; border: 1px solid var(--border); color: var(--text-3); background: var(--surface); }
.w-roo-chips span.done { color: var(--text); background: var(--surface-2); }
.w-roo-chips span.cur { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); font-weight: 700; }
.w-roo-chips span.fail { border-style: dashed; }
.w-roo-chips span.fail.cur, .w-roo-chips span.fail.done { border-color: var(--err); color: var(--err); background: transparent; }
.w-roo-chips span.comp.cur, .w-roo-chips span.comp.done { border-color: var(--warn); color: var(--warn); background: transparent; }
.w-roo-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.w-roo-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); }
.w-roo-k b { display: block; font-size: 13px; color: var(--text); font-weight: 600; min-height: 2.6em; }
` }));
  const NODE = { ship: 'DC1', pickup: 'store S0412', sfs: 'store S0412' };
  const ALT = { ship: 'store S0412', pickup: 'DC1', sfs: 'DC1' };
  // step: [label, kind, inventory, payment, customer, caption]
  function flow(mode, fail) {
    const n = NODE[mode], alt = ALT[mode], s = [];
    s.push(['CREATED', 'fwd', 'soft hold, 10 minutes', 'nothing yet', 'sees the order summary',
      'The cart becomes an order. A soft hold keeps one unit aside for a few minutes while the customer checks out.']);
    s.push(['VALIDATED', 'fwd', 'soft hold, 10 minutes', 'nothing yet', 'waiting',
      'Address and fraud checks pass. For a financed phone the credit decision and identity verification run here, before any money is held, because they fail often and cost nothing to undo.']);
    s.push(['PAYMENT AUTHORISED', 'fwd', 'soft hold, 10 minutes', 'authorised 849.00', 'waiting',
      'The card is authorised for 849.00. That is a hold, not a charge.']);
    s.push(['RESERVED', 'fwd', 'hard reservation, 1 unit', 'authorised 849.00', 'order confirmation email',
      'The soft hold becomes a hard reservation tied to the paid order. Only now is the order confirmed to the customer.']);
    s.push(['SOURCED', 'fwd', 'reserved at ' + n, 'authorised 849.00', 'order confirmation email',
      mode === 'ship' ? 'Sourcing chooses the distribution centre: it has stock and the cheapest parcel rate to this address.'
        : mode === 'pickup' ? 'The customer chose pickup, so the node is the store they selected. Its stock, less the safety buffer, had to be available.'
          : 'The distribution centre is out, so sourcing uses a store near the customer as a small warehouse: ship from store.']);
    s.push(['RELEASED', 'fwd', 'reserved at ' + n, 'authorised 849.00', 'order confirmation email',
      'A fulfilment order is released to ' + n + ': a pick task with a deadline.']);
    const tail = (node, fromAlt) => {
      if (mode === 'pickup' && !fromAlt) {
        s.push(['PICKED', 'fwd', 'IMEI scanned, staged in the back room', 'authorised 849.00', 'order confirmation email',
          'An associate picks the phone, scans its IMEI (now bound to the order line) and puts it in a staging location.']);
        s.push(['READY FOR PICKUP', 'fwd', 'staged, still reserved', 'authorised 849.00', '“ready for pickup”, window 3 days',
          'The customer is told the order is ready. A pickup window starts: the reservation and the authorisation must not wait for ever.']);
        if (fail === 'noshow') {
          s.push(['PICKUP WINDOW EXPIRED', 'fail', 'staged, still reserved', 'authorised 849.00', 'two reminders, no collection',
            'Three days pass and nobody comes. A timer in the OMS fires the no-show flow. Without it the unit would stay locked in a bag.']);
          s.push(['AUTHORISATION VOIDED', 'comp', 'staged, still reserved', 'voided: hold released', 'two reminders, no collection',
            'Compensation 1: void the authorisation so the customer’s funds are released at once.']);
          s.push(['RESERVATION RELEASED', 'comp', 'restock task: back on the shelf, available', 'voided: hold released', 'two reminders, no collection',
            'Compensation 2: release the reservation and create a restock task so the unit is physically returned to sellable stock.']);
          s.push(['CANCELLED', 'comp', 'available again', 'voided: hold released', 'cancellation notice',
            'The order ends cancelled and the customer is told. Inventory, payment and the customer agree again: nothing reserved, nothing held, nothing owed.']);
          return;
        }
        if (fail === 'auth') authFail('The customer comes on day 9. ');
        s.push(['PICKED UP', 'fwd', 'on hand −1, reservation consumed', 'captured 849.00', 'ID checked, receipt, line activated',
          'The associate verifies ID against the order and hands over. Payment is captured at this moment and the line is activated.']);
      } else {
        s.push(['PICKED', 'fwd', 'IMEI scanned at ' + node, 'authorised 849.00', fromAlt ? 'told about the change' : 'order confirmation email',
          'A picker at ' + node + ' takes one unit and scans its IMEI. From here the order line refers to one specific phone.']);
        s.push(['PACKED', 'fwd', 'packed, label printed', 'authorised 849.00', fromAlt ? 'told about the change' : 'order confirmation email',
          'The parcel is packed and labelled. The device is shipped inactive, so a stolen parcel is not a working phone.']);
        if (fail === 'auth') authFail('The phone was backordered and ships on day 9. ');
        s.push(['SHIPPED', 'fwd', 'on hand −1, reservation consumed', 'captured 849.00', 'shipping email with tracking',
          'The carrier scans the parcel. This event captures the payment, removes the unit from stock and sends the tracking number.']);
        s.push(['DELIVERED', 'fwd', 'on hand −1, reservation consumed', 'captured 849.00', 'delivery notice, activates the phone',
          'Delivered. The customer activates the line on receipt and billing starts from then.']);
      }
      s.push(['CLOSED', 'fwd', 'on hand −1', 'captured 849.00', 'return window open, then closed',
        'After the return window the order closes. Until then a return would reverse stock, payment, activation and commission.']);
    };
    const authFail = (why) => {
      s.push(['CAPTURE REFUSED', 'fail', 'reserved, ready to go', 'authorisation expired', 'waiting',
        why + 'The capture is refused: the hold from day 0 has expired. Goods are ready and the money is not.']);
      s.push(['RE-AUTHORISED', 'comp', 'reserved, ready to go', 'new authorisation 849.00', 'waiting',
        'The OMS holds the hand-over and requests a fresh authorisation. Only when it is approved does the flow continue. Better still: check the age of the authorisation before releasing the order.']);
    };
    if (fail === 'notfound') {
      s.push(['SHORT PICK', 'fail', 'book says 1, shelf has 0', 'authorised 849.00', 'order confirmation email',
        'The picker at ' + n + ' cannot find the unit. The stock record was wrong: phantom inventory.']);
      s.push(['RESERVATION RELEASED', 'comp', n + ' corrected to 0', 'authorised 849.00', 'order confirmation email',
        'Compensation 1: release the reservation at ' + n + ' and post a stock adjustment, so the same missing unit is not promised to the next customer.']);
      s.push(['RE-SOURCED', 'comp', 'reserved at ' + alt, 'authorised 849.00', mode === 'pickup' ? 'offered home delivery instead' : 'told about the new date',
        'Compensation 2: sourcing runs again without ' + n + ' and reserves a unit at ' + alt + '. The customer’s order is unchanged; only the fulfilment order is replaced.']);
      s.push(['RELEASED', 'fwd', 'reserved at ' + alt, 'authorised 849.00', mode === 'pickup' ? 'accepted home delivery' : 'told about the new date',
        'A new fulfilment order is released to ' + alt + '.']);
      tail(alt, true);
    } else tail(n, false);
    return s;
  }
  let mode = 'ship', fail = 'none', step = 0, ST = flow(mode, fail);
  const mk = (items, get, set, label) => {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    items.forEach(([id, text]) => { const b = el('button', { text }); b.dataset.id = id; b.addEventListener('click', () => { if (!b.disabled) { set(id); reset(); } }); seg.append(b); });
    seg.sync = () => [...seg.children].forEach((b) => { const on = b.dataset.id === get(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    return seg;
  };
  const segM = mk([['ship', 'Ship to home'], ['pickup', 'Pick up in store'], ['sfs', 'Ship from store']], () => mode, (v) => { mode = v; if (fail === 'noshow' && v !== 'pickup') fail = 'none'; }, 'Fulfilment mode');
  const segF = mk([['none', 'No failure'], ['auth', 'Authorisation expired'], ['notfound', 'Unit not found'], ['noshow', 'Customer no-show']], () => fail, (v) => { fail = v; }, 'Failure to inject');
  const chips = el('div', { class: 'w-roo-chips' }), k = el('div', { class: 'w-roo-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { if (step > 0) { step--; draw(); } } });
  const next = el('button', { class: 'btn primary', text: 'Next state ›', onclick: () => { step = step >= ST.length - 1 ? 0 : step + 1; draw(); } });
  const all = el('button', { class: 'btn', text: 'Run to end', onclick: () => { step = ST.length - 1; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Pick a fulfilment mode and a failure, then press Next state. No-show applies to pickup only.' }),
    el('div', { class: 'w-roo-row' }, el('span', { text: 'Mode' }), segM),
    el('div', { class: 'w-roo-row' }, el('span', { text: 'Inject' }), segF),
    el('div', { class: 'w-controls' }, prev, next, all),
    chips, k), cap);
  function reset() { ST = flow(mode, fail); step = 0; draw(); }
  function draw() {
    segM.sync(); segF.sync();
    [...segF.children].forEach((b) => { b.disabled = b.dataset.id === 'noshow' && mode !== 'pickup'; b.style.opacity = b.disabled ? '.45' : ''; });
    chips.innerHTML = '';
    ST.forEach(([label, kind], i) => chips.append(el('span', { class: (kind === 'fwd' ? '' : kind + ' ') + (i === step ? 'cur' : i < step ? 'done' : ''), text: (i < step ? '✓ ' : '') + label })));
    const [label, kind, inv, pay, cust, c] = ST[step];
    k.innerHTML = '';
    k.append(el('div', {}, el('b', { text: inv }), 'Inventory'), el('div', {}, el('b', { text: pay }), 'Payment'), el('div', {}, el('b', { text: cust }), 'Customer'));
    cap.className = 'caption' + (kind === 'fail' ? ' err' : kind === 'comp' ? ' warn' : step === ST.length - 1 ? ' ok' : '');
    cap.children[0].textContent = (step + 1) + '/' + ST.length;
    cap.children[1].textContent = label + ': ' + c;
    prev.disabled = step === 0;
    next.textContent = step >= ST.length - 1 ? '↺ Restart' : 'Next state ›';
  }
  step = 0; draw();
});
