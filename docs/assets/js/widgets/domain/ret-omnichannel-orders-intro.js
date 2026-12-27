/* Beginner intro: one unit left, a web customer and a walk-in customer. With and without a reservation. */
IA.widget('ret-omnichannel-orders-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rooi-style')) document.head.append(el('style', { id: 'w-rooi-style', html: `
.w-rooi-k { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 10px 0; }
.w-rooi-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rooi-k b { display: block; font-family: var(--mono); font-size: 17px; color: var(--text); }
.w-rooi-k div.bad { border-color: var(--err); } .w-rooi-k div.bad b { color: var(--err); }
.w-rooi-opt { font-size: 12.5px; color: var(--text-3); display: inline-flex; align-items: center; gap: 6px; }
` }));
  let S, reserve = false;
  const k = el('div', { class: 'w-rooi-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const cb = el('input', { type: 'checkbox', 'aria-label': 'Reserve stock when the web order is paid' });
  cb.addEventListener('change', () => { reserve = cb.checked; reset(); });
  const web = el('button', { class: 'btn', text: 'Web customer pays', onclick: () => {
    if (S.onHand - S.reserved < 1) { S.msg = 'The website shows “out of stock”: the only unit is gone. No order is taken, nobody is disappointed later.'; S.webDone = true; return draw(); }
    S.webOrder = true; S.webDone = true;
    if (reserve) { S.reserved = 1; S.msg = 'The web order is paid and the unit is reserved. It is still in the drawer (on hand 1), but available to sell is now 0, in every channel.'; }
    else S.msg = 'The web order is paid and confirmed. Nothing marks the unit as taken: on hand 1, available 1. The store has no idea yet.';
    draw();
  } });
  const walk = el('button', { class: 'btn', text: 'Walk-in customer buys', onclick: () => {
    S.walkDone = true;
    if (S.onHand - S.reserved < 1) { S.msg = 'The store POS refuses: the unit is reserved for an order. The walk-in customer is offered another colour or home delivery. One unit, one promise.'; return draw(); }
    S.onHand = 0;
    if (S.webOrder) { S.oversold = true; S.msg = 'The store sells the unit. The web order now points at stock that does not exist: an oversell. Someone must call the web customer, and the card hold must be voided.'; }
    else S.msg = 'The store sells the last unit. On hand is 0 and the website will show out of stock.';
    draw();
  } });
  const again = el('button', { class: 'btn primary', text: '↺ Reset', onclick: () => reset() });
  function reset() { S = { onHand: 1, reserved: 0, webOrder: false, oversold: false, webDone: false, walkDone: false, msg: 'One unit of the phone is left in the store. Two customers want it. Press the buttons in either order, then tick the box and try again.' }; draw(); }
  function draw() {
    k.innerHTML = '';
    k.append(el('div', {}, el('b', { text: String(S.onHand) }), 'on hand'), el('div', {}, el('b', { text: String(S.reserved) }), 'reserved'),
      el('div', { class: S.oversold ? 'bad' : '' }, el('b', { text: S.oversold ? '−1' : String(Math.max(0, S.onHand - S.reserved)) }), S.oversold ? 'oversold' : 'available'));
    web.disabled = S.webDone; walk.disabled = S.walkDone;
    cap.className = 'caption' + (S.oversold ? ' err' : '');
    cap.firstChild.textContent = S.msg;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Press the two customer buttons in any order. Then switch reservations on and repeat.' }),
    el('div', { class: 'w-controls' }, web, walk, again, el('label', { class: 'w-rooi-opt' }, cb, 'reserve at payment')), k, cap);
  reset();
});
