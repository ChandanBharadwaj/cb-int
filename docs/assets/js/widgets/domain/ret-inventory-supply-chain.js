/* Inventory ledger simulator: post events for one SKU in one store and watch on hand / reserved / hold / available and the reorder flag. */
IA.widget('ret-inventory-supply-chain', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ris-style')) document.head.append(el('style', { id: 'w-ris-style', html: `
.w-ris-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.w-ris-btns .btn { font-size: 12.5px; padding: 5px 9px; }
.w-ris-bar { display: flex; height: 28px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); background: var(--surface-2); font-family: var(--mono); font-size: 11.5px; }
.w-ris-bar div { display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; min-width: 0; }
.w-ris-bar .res { background: var(--accent); color: var(--on-accent); }
.w-ris-bar .hold { background: var(--err); color: var(--on-accent); opacity: .8; }
.w-ris-bar .saf { background: var(--border); color: var(--text); }
.w-ris-bar .ats { background: var(--ok); color: var(--on-accent); }
.w-ris-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-3); margin: 5px 0 10px; }
.w-ris-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
.w-ris-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 8px; margin-bottom: 10px; }
.w-ris-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-ris-k b { display: block; font-family: var(--mono); font-size: 17px; color: var(--text); }
.w-ris-k div.alert { border-color: var(--err); } .w-ris-k div.alert b { color: var(--err); }
.w-ris-l { width: 100%; border-collapse: collapse; font-size: 12px; }
.w-ris-l th { text-align: left; color: var(--text-3); font-weight: 600; padding: 3px 5px; }
.w-ris-l td { padding: 3px 5px; border-top: 1px solid var(--border); }
.w-ris-l td.n, .w-ris-l th.n { font-family: var(--mono); text-align: right; white-space: nowrap; }
.w-ris-l tr:first-child td { background: var(--accent-soft); }
` }));
  const SAFETY = 2, ROP = 6, ORDER = 6;
  let S, log;
  const free = () => S.onHand - S.reserved - S.hold;            // units a walk-in customer could buy
  const ats = () => Math.max(0, free() - SAFETY);               // units the website may promise
  const position = () => free() + S.inTransit;
  // action: [label, enabled(), apply(), ledger text, dOnHand, dReserved, caption]
  const A = [
    ['Order 6 from DC', () => S.inTransit === 0, () => { S.inTransit += ORDER; }, 'Transfer ordered', 0, 0,
      'A replenishment transfer of 6 is created. Nothing changes on the shelf, but the inventory position rises, so the system will not order again while these are on the way.'],
    ['Receive delivery', () => S.inTransit > 0, () => { S.onHand += S.inTransit; S.inTransit = 0; }, 'Receipt (scan vs ASN)', ORDER, 0,
      'The cartons are scanned against the advance ship notice. In transit becomes on hand. The position is unchanged: the units were already counted in it.'],
    ['Sell at counter', () => free() >= 1, () => { S.onHand -= 1; }, 'Sale', -1, 0,
      'A walk-in sale takes a unit off the shelf at once. The counter may sell into the safety buffer; the buffer only limits what the website can promise.'],
    ['Reserve for web order', () => ats() >= 1, () => { S.reserved += 1; }, 'Reservation', 0, 1,
      'An online pickup order claims a unit. On hand is unchanged, because the phone is still in the drawer, but available to sell drops by one. This is the hold that prevents a double sale.'],
    ['Hand over pickup', () => S.reserved >= 1, () => { S.reserved -= 1; S.onHand -= 1; }, 'Pick for order', -1, -1,
      'The customer collects. The reservation is consumed and the unit leaves: on hand and reserved both fall by one, so available to sell does not move.'],
    ['Customer return', () => true, () => { S.onHand += 1; S.hold += 1; }, 'Return (to hold)', 1, 0,
      'A returned unit is physically back, so on hand rises, but it goes on hold for inspection. Available to sell does not rise until someone checks the serial and condition.'],
    ['Inspect and restock', () => S.hold >= 1, () => { S.hold -= 1; }, 'Hold released', 0, 0,
      'Inspection passed. The unit moves from hold to sellable. On hand is unchanged; availability rises by one.'],
    ['Transfer 2 out', () => free() >= 2, () => { S.onHand -= 2; }, 'Transfer out', -2, 0,
      'Two units are sent to another store. They leave this store’s on hand and travel as that store’s in-transit stock until scanned in there.'],
    ['Cycle count: 1 missing', () => free() >= 1, () => { S.onHand -= 1; }, 'Count adjustment (shrink)', -1, 0,
      'The count finds one unit fewer than the book. An adjustment movement corrects on hand, with a reason code. That one unit is shrink: stolen, lost or never received.']
  ];
  const btns = el('div', { class: 'w-ris-btns' }), bar = el('div', { class: 'w-ris-bar', role: 'img' }), k = el('div', { class: 'w-ris-k' });
  const tbl = el('table', { class: 'w-ris-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const buttons = A.map((a, i) => { const b = el('button', { class: 'btn', text: a[0], onclick: () => act(i) }); btns.append(b); return b; });
  btns.append(el('button', { class: 'btn primary', text: '↺ Reset', onclick: () => reset() }));
  const leg = el('div', { class: 'w-ris-leg' });
  [['var(--accent)', 'reserved'], ['var(--err)', 'on hold'], ['var(--border)', 'safety buffer (2)'], ['var(--ok)', 'available to sell']].forEach(([c, t]) => leg.append(el('span', {}, el('i', { style: { background: c } }), t)));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Press the buttons to post events. Greyed-out buttons are not possible in the current state. Reorder point 6, safety buffer 2.' }),
    btns, k, bar, leg, tbl), cap);

  function act(i) {
    const a = A[i]; if (!a[1]()) return;
    const dOn = i === 1 ? S.inTransit : a[4];
    a[2]();
    log.unshift([a[3], dOn, a[5], S.onHand]);
    draw(a[6]);
  }
  function reset() {
    S = { onHand: 10, reserved: 0, hold: 0, inTransit: 0 };
    log = [['Opening receipt', 10, 0, 10]];
    draw('The store starts with 10 on hand and nothing reserved. With a safety buffer of 2, the website may promise 8. Post some events.');
  }
  function draw(text) {
    const tot = Math.max(S.onHand, 1), buf = Math.min(SAFETY, Math.max(0, free())), av = ats();
    bar.innerHTML = '';
    [['res', S.reserved], ['hold', S.hold], ['saf', buf], ['ats', av]].forEach(([c, n]) => { if (n > 0) bar.append(el('div', { class: c, style: { width: 100 * n / tot + '%' }, text: String(n) })); });
    bar.setAttribute('aria-label', `On hand ${S.onHand}: reserved ${S.reserved}, on hold ${S.hold}, safety buffer ${buf}, available to sell ${av}`);
    const reorder = position() <= ROP;
    k.innerHTML = '';
    [[S.onHand, 'on hand'], [S.reserved, 'reserved'], [S.hold, 'on hold'], [av, 'available to sell'], [S.inTransit, 'in transit']].forEach(([v, l]) => k.append(el('div', {}, el('b', { text: String(v) }), l)));
    k.append(el('div', { class: reorder ? 'alert' : '' }, el('b', { text: position() + (reorder ? ' ≤ 6' : ' > 6') }), reorder ? 'position: REORDER' : 'position: ok'));
    tbl.innerHTML = '';
    tbl.append(el('tr', {}, el('th', { text: 'Movement (newest first)' }), el('th', { class: 'n', text: 'Δ on hand' }), el('th', { class: 'n', text: 'Δ reserved' }), el('th', { class: 'n', text: 'on hand' })));
    const sg = (n) => (n > 0 ? '+' + n : n === 0 ? '·' : '−' + (-n));
    log.slice(0, 6).forEach(([t, a, b, c]) => tbl.append(el('tr', {}, el('td', { text: t }), el('td', { class: 'n', text: sg(a) }), el('td', { class: 'n', text: sg(b) }), el('td', { class: 'n', text: String(c) }))));
    const sum = log.reduce((s, r) => s + r[1], 0);
    buttons.forEach((b, i) => { b.disabled = !A[i][1](); });
    cap.className = 'caption' + (reorder ? ' warn' : '');
    cap.firstChild.textContent = text + ` Sum of all on-hand movements: ${sum} = on hand ${S.onHand}.` + (reorder ? ' The position (sellable + in transit) is at or below the reorder point of 6: time to order.' : '');
  }
  reset();
});
