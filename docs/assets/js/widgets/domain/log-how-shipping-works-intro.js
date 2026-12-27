/* Who is who: pick a party, see what it sells, whom it bills, its document and the first event it knows. */
IA.widget('log-how-shipping-works-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lgai-style')) document.head.append(el('style', { id: 'w-lgai-style', html: `
.w-lgai-c { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
.w-lgai-c div { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-size: 13px; color: var(--text); }
.w-lgai-c b { display: block; font-size: 11.5px; color: var(--accent); margin-bottom: 3px; }
` }));
  // name, sells, paid by, document, first event it sees, caption
  const P = [
    ['Shipper / BCO', 'The goods, not transport', 'Its own buyer', 'Commercial invoice, packing list', 'Goods ready', 'The cargo owner starts everything. A BCO buys transport for its own goods, directly from a carrier or through a forwarder.'],
    ['Forwarder', 'Organising the transport, as an agent', 'The cargo owner (fee and pass-through costs)', 'Forwarding instructions', 'Order received', 'A forwarder arranges. On a pure forwarding job the contract of carriage is between the cargo owner and the ocean carrier.'],
    ['NVOCC', 'Transport in its own name, without ships', 'Its customer, at its own price', 'House bill of lading', 'Order received', 'An NVOCC is a carrier to its customer and a shipper to the ocean carrier. It lives on the difference between the two prices.'],
    ['Ocean carrier', 'A slot, a box and the sea leg', 'The booking party (a BCO, forwarder or NVOCC)', 'Booking confirmation, master bill of lading', 'Booking', 'The carrier runs the schedule and carries the fixed cost of the ship. Its boxes may sail on a partner’s ship.'],
    ['Terminal', 'Lifts and yard space', 'Mostly the ocean carrier; storage sometimes the cargo side', 'Load, discharge and gate reports', 'Gate-in', 'The terminal sees the box first at the port. Its messages are the best source for gate, load and discharge times.'],
    ['Haulier', 'The truck move', 'The carrier (carrier haulage) or the customer (merchant haulage)', 'Delivery note, gate appointment', 'Pickup order', 'Who hired the haulier decides who gets its data. With merchant haulage the carrier may only see the gate event.'],
    ['Depot', 'Storage, checks and repair of empties', 'The ocean carrier or the leasing company', 'Interchange (damage) report', 'Empty release', 'The first and the last event of a journey happen here: empty out, empty back.'],
    ['Port authority', 'Use of the harbour and the land', 'Ships (port dues) and terminals (rent)', 'Port call record', 'Ship’s arrival notice', 'It usually does not touch your box. It decides on channel, berth access and safety, and it can close the port.']
  ];
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Parties' }), card = el('div', { class: 'w-lgai-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function show(i) {
    [...seg.children].forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-pressed', String(i === j)); });
    card.innerHTML = '';
    [['Sells', 1], ['Is paid by', 2], ['Typical document', 3], ['First thing it sees', 4]].forEach(([l, k]) => card.append(el('div', {}, el('b', { text: l }), P[i][k])));
    cap.firstChild.textContent = P[i][5];
  }
  P.forEach((p, i) => seg.append(el('button', { text: p[0], onclick: () => show(i) })));
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Click a party to see what it sells and who pays it.' }), seg, card, el('div', { style: { height: '10px' } }), cap);
  show(3);
});
