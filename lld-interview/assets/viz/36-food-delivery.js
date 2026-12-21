/* Widgets for pages/36-food-delivery.html
   p36-classes   the class diagram of the design (k.classDiagram); tap a class for its job and its partners
   p36-states    the order state machine with an actor picker (k.stateMachine + k.stateButtons): the same
                 event is accepted or refused depending on WHO sends it; cancel refunds by status
   p36-flows     four flows as sequence diagrams: the happy path, the restaurant never answers, finding a
                 rider (decline, timeout, accept), a cancel while cooking
   p36-assign    rider assignment on a small map (custom SVG): nearest, best ETA, batching; offers that are
                 accepted, declined or time out and fall through to the next rider
   p36-events    domain events that arrive late and twice (custom HTML): apply everything vs check the
                 sequence number; the tracking screen and the customer's messages
   p36-race      two races and their fixes as sequence diagrams: cancel vs accept (no lock, a per-order lock,
                 a version check), two orders taking one rider (check-then-set vs compare-and-set)
   p36-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p36-style')) return;
  var st = document.createElement('style');
  st.id = 'p36-style';
  st.textContent =
    '.p36-map{display:block;width:100%;max-width:640px;margin:0 auto;overflow:hidden}' +
    '.p36-map .p36-road{stroke:var(--border);stroke-width:7;stroke-linecap:round;fill:none;opacity:.7}' +
    '.p36-map .p36-ring{fill:none;stroke:var(--border);stroke-dasharray:3 4}' +
    '.p36-map .p36-lbl{font:600 12.5px var(--mono);fill:var(--text)}' +
    '.p36-map .p36-sub{font:500 12px var(--mono);fill:var(--text-soft)}' +
    '.p36-map .p36-pin{fill:var(--accent);stroke:var(--bg-card);stroke-width:2}' +
    '.p36-map .p36-home{fill:var(--text-soft);stroke:var(--bg-card);stroke-width:2}' +
    '.p36-map .p36-rider{fill:var(--bg-card);stroke:var(--text-soft);stroke-width:2.5}' +
    '.p36-map .p36-rider.s-active{fill:var(--v-active);stroke:var(--v-active)}' +
    '.p36-map .p36-rider.s-done{fill:var(--v-done);stroke:var(--v-done)}' +
    '.p36-map .p36-rider.s-bad{stroke:var(--v-bad)}' +
    '.p36-map .p36-rider.s-dim{opacity:.45}' +
    '.p36-map .p36-x{stroke:var(--v-bad);stroke-width:2.5}' +
    '.p36-map .p36-link{stroke:var(--v-active);stroke-width:2.5;stroke-dasharray:6 5;fill:none}' +
    '.p36-map .p36-link.s-done{stroke:var(--v-done);stroke-dasharray:none}' +
    '.p36-rank{list-style:none;margin:6px 0 0;padding:0;font-size:13.5px}' +
    '.p36-rank li{display:flex;gap:8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0}' +
    '.p36-rank li b{min-width:4.2em}' +
    '.p36-rank li span{font:500 12.5px var(--mono);color:var(--text-soft)}' +
    '.p36-rank li em{margin-left:auto;font-style:normal;font:600 12px var(--mono);white-space:nowrap}' +
    '.p36-rank li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p36-rank li.s-done{border-left-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 10%,var(--bg-card))}' +
    '.p36-rank li.s-bad{border-left-color:var(--v-bad)}' +
    '.p36-rank li.s-bad b{text-decoration:line-through}' +
    '.p36-ev{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '@media (max-width:520px){.p36-ev{grid-template-columns:1fr}}' +
    '.p36-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px;min-width:0}' +
    '.p36-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p36-q{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}' +
    '.p36-q span{font:600 12px var(--mono);border:1px solid var(--border);border-radius:6px;padding:1px 6px;color:var(--text-soft)}' +
    '.p36-q span.s-active{border-color:var(--v-active);color:var(--text)}' +
    '.p36-log{list-style:none;margin:0;padding:0}' +
    '.p36-log li{border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13px}' +
    '.p36-log li.s-done{border-left-color:var(--v-done)}' +
    '.p36-log li.s-bad{border-left-color:var(--v-bad)}' +
    '.p36-log li.s-dim{opacity:.7}' +
    '.p36-log li i{display:block;font:500 12px var(--mono);font-style:normal;color:var(--text-soft)}' +
    '.p36-screen{font-size:20px;font-weight:700;padding:6px 4px}' +
    '.p36-screen small{display:block;font:500 12px var(--mono);color:var(--text-soft)}' +
    '.p36-empty{font-size:13px;color:var(--text-soft);padding:4px}';
  document.head.appendChild(st);
})();

function p36Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p36Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

/* ================= class diagram ================= */
var P36_ROLE = {
  Service: ['OrderService', 'The front door: <code>place</code>, <code>fire(order, event, actor)</code>, <code>attachRider</code>, and the timers in <code>tick</code>. Every change to an order goes through <code>fire</code>, under that order\'s lock. It asks the <b>CancellationPolicy</b> about cancels, publishes every change on the <b>EventBus</b>, and asks the payment side for refunds.', ['Order', 'Policy', 'Bus', 'Dispatcher']],
  Order: ['Order', 'One order: customer, restaurant, lines, drop address, total, and the parts that change: <b>status</b>, rider, version number and history. Its lock lets only one change happen at a time.', ['Service', 'Item', 'Restaurant']],
  Item: ['OrderItem', 'A <b>record</b>: one line of the order. It <b>copies</b> the name and price from the menu, so a later price change does not alter an order already placed.', ['Order']],
  Restaurant: ['Restaurant', 'Name, location, open or closed, and its menu. Placing an order checks it is open.', ['Order', 'Menu']],
  Menu: ['MenuItem', 'One dish and its price, with an <b>available</b> switch the restaurant turns off when it runs out. Placing an order checks every item is available.', ['Restaurant']],
  Policy: ['CancellationPolicy', 'An <b>interface</b> (a strategy): "may this actor cancel in this status, and what is refunded?" Swap it for a different policy without touching the order code.', ['Service']],
  Bus: ['EventBus', 'Publishes each change as an <b>OrderEvent</b> with a sequence number. Its listeners are the <b>Notifier</b> (messages to customer, restaurant, rider), the <b>TrackingView</b> (the "track your order" screen) and the <b>Dispatcher</b>.', ['Service', 'Dispatcher']],
  Dispatcher: ['Dispatcher', 'Finds a rider. When an order is accepted it asks the <b>AssignmentStrategy</b> for a ranked list, claims the first free rider with one atomic step, and sends an <b>Offer</b> with a timeout. A decline or a timeout moves on to the next rider.', ['Service', 'Strategy', 'Offer', 'Bus']],
  Strategy: ['AssignmentStrategy', 'An <b>interface</b> (a strategy): ranks free riders for one pickup. Nearest rider and best ETA are two versions; batching is an extension.', ['Dispatcher']],
  Offer: ['Offer', 'A <b>record</b>: the assignment in progress, "order o7 offered to Ravi, expires at 12:00:30". One open offer per order.', ['Dispatcher', 'Rider']],
  Rider: ['Rider', 'Location, speed, and a state: offline, available, offered, busy. The state changes only by compare-and-set, so two orders cannot both take the same rider.', ['Offer']]
};
var P36_POS = {
  Restaurant: [55, 40], Menu: [198, 40], Policy: [345, 40],
  Order: [62, 150], Service: [220, 150], Dispatcher: [372, 150],
  Item: [62, 265], Bus: [218, 265], Offer: [378, 265],
  Strategy: [222, 380], Rider: [378, 380]
};

DSA.viz('p36-classes', function (body, k) {
  var P = P36_POS;
  var classes = [
    p36Cls(P, 'Restaurant', 'Restaurant', null, ['name, open']),
    p36Cls(P, 'Menu', 'MenuItem', null, ['price', 'available']),
    p36Cls(P, 'Policy', 'CancellationPolicy', 'interface', null, ['+ decide(who, at)']),
    p36Cls(P, 'Order', 'Order', null, ['status, riderId', 'seq, history']),
    p36Cls(P, 'Service', 'OrderService', null, null, ['+ place(...)', '+ fire(...)']),
    p36Cls(P, 'Dispatcher', 'Dispatcher', null, null, ['+ offerNext(o)', '+ respond(r, ok)']),
    p36Cls(P, 'Item', 'OrderItem', 'record', ['qty, unitPrice']),
    p36Cls(P, 'Bus', 'EventBus', null, null, ['+ publish(e)']),
    p36Cls(P, 'Offer', 'Offer', 'record', ['riderId', 'expiresAt']),
    p36Cls(P, 'Strategy', 'AssignmentStrategy', 'interface', null, ['+ rank(at, riders)']),
    p36Cls(P, 'Rider', 'Rider', null, ['state (atomic)'], ['+ claim()'])
  ];
  var rels = [
    { from: 'Service', to: 'Order', type: 'association', directed: true, toMult: '*' },
    { from: 'Service', to: 'Policy', type: 'dependency' },
    { from: 'Service', to: 'Bus', type: 'dependency' },
    { from: 'Service', to: 'Dispatcher', type: 'dependency' },
    { from: 'Order', to: 'Item', type: 'composition', toMult: '1..*' },
    { from: 'Order', to: 'Restaurant', type: 'association', directed: true },
    { from: 'Restaurant', to: 'Menu', type: 'composition', toMult: '*' },
    { from: 'Dispatcher', to: 'Strategy', type: 'dependency' },
    { from: 'Dispatcher', to: 'Offer', type: 'composition', toMult: '*' },
    { from: 'Offer', to: 'Rider', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'food delivery classes', classes: classes, relations: rels, maxBox: 200 });
  var note = p36Note(k);
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  cd.onClass(function (id) {
    var r = P36_ROLE[id], m = {};
    Object.keys(P36_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Eleven classes in three groups. On the left, what was ordered: <b>Restaurant</b>, <b>MenuItem</b>, <b>Order</b>, <b>OrderItem</b>. In the middle, <b>OrderService</b> changes orders and tells the world through the <b>EventBus</b>, asking the <b>CancellationPolicy</b> about cancels. On the right, who carries it: the <b>Dispatcher</b> ranks riders with an <b>AssignmentStrategy</b> and sends <b>Offers</b> to <b>Riders</b>. Tap a class.');
});

/* ================= the state machine ================= */
var P36_ACT = { customer: 'Customer', restaurant: 'Restaurant', rider: 'Rider', support: 'Support agent', system: 'System timer' };
/* the example cancellation policy, the same as StandardCancellation in the code */
function p36Cancel(who, at) {
  var before = { placed: 1, accepted: 1 }, cooking = { preparing: 1, ready: 1 };
  if (who === 'customer') {
    if (before[at]) return { ok: true, pct: 100, why: 'cooking has not started, so the customer gets everything back' };
    if (cooking[at]) return { ok: true, pct: 50, why: 'the food is being made, so the example policy refunds half' };
    return { ok: false, why: 'the food is on its way. The customer must ask support' };
  }
  if (who === 'restaurant') {
    if (at === 'accepted' || at === 'preparing') return { ok: true, pct: 100, why: 'the restaurant cannot make it (an item ran out), so the customer gets everything back' };
    if (at === 'placed') return { ok: false, why: 'in Placed the restaurant uses <b>reject</b>, not cancel' };
    return { ok: false, why: 'the food is ready or gone; only support can cancel now' };
  }
  if (who === 'system') {
    if (at === 'placed') return { ok: true, pct: 100, why: 'the accept timer ran out: the restaurant did not answer in 5 minutes (an example value)' };
    if (at === 'accepted' || cooking[at]) return { ok: true, pct: 100, why: 'the no-rider timer ran out: no rider accepted in 20 minutes (an example value)' };
    return { ok: false, why: 'timers do not cancel food that is already on its way' };
  }
  if (who === 'support') return { ok: true, pct: at === 'picked' ? 0 : 100, why: at === 'picked' ? 'support cancels; after pickup the example policy refunds nothing (support may still give a goodwill credit)' : 'support cancels, with a full refund before pickup' };
  return { ok: false, why: 'a rider never cancels an order. A rider declines the offer, or calls support' };
}

DSA.viz('p36-states', function (body, k) {
  var actor = 'restaurant', TOTAL = 32000, vars = k.vars(), last = { who: '–', refund: 0 };
  var WHO = { accept: 'restaurant', reject: 'restaurant', 'start cooking': 'restaurant', 'mark ready': 'restaurant', 'pick up': 'rider', deliver: 'rider' };
  function by(ev) { return function () { return actor === WHO[ev]; }; }
  function cancelFrom(at) {
    return { from: at, to: 'cancelled', event: 'cancel', guard: function () { return p36Cancel(actor, at).ok; },
      action: function () { var d = p36Cancel(actor, at); last.refund = TOTAL * d.pct / 100; last.why = d.why; last.pct = d.pct; } };
  }
  var sm = k.stateMachine({
    label: 'the life of a food order',
    states: [
      { id: 'placed', name: 'Placed', x: 70, y: 40, initial: true },
      { id: 'rejected', name: 'Rejected', x: 345, y: 40, final: true },
      { id: 'accepted', name: 'Accepted', x: 70, y: 130 },
      { id: 'preparing', name: 'Preparing', x: 70, y: 220 },
      { id: 'cancelled', name: 'Cancelled', x: 345, y: 265, final: true },
      { id: 'ready', name: 'Ready for pickup', x: 70, y: 310 },
      { id: 'picked', name: 'Picked up', x: 70, y: 400 },
      { id: 'delivered', name: 'Delivered', x: 70, y: 490, final: true }
    ],
    transitions: [
      { from: 'placed', to: 'accepted', event: 'accept', guard: by('accept'), note: 'The restaurant said yes. The dispatcher starts looking for a rider now, so one arrives about when the food is ready.' },
      { from: 'placed', to: 'rejected', event: 'reject', guard: by('reject'), note: 'The restaurant said no (closed, too busy). The customer gets everything back and no rider is looked for.' },
      { from: 'accepted', to: 'preparing', event: 'start cooking', guard: by('start cooking'), note: 'Cooking has started. From here a customer cancel refunds only half, in the example policy.' },
      { from: 'preparing', to: 'ready', event: 'mark ready', guard: by('mark ready'), note: 'The food is packed. The rider is told.' },
      { from: 'ready', to: 'picked', event: 'pick up', guard: by('pick up'), note: 'Only the rider assigned to this order may pick it up. The customer gets "on the way" and an ETA.' },
      { from: 'picked', to: 'delivered', event: 'deliver', guard: by('deliver'), note: 'Done. The rider becomes available again, at the customer\'s address.' },
      cancelFrom('placed'), cancelFrom('accepted'), cancelFrom('preparing'), cancelFrom('ready'), cancelFrom('picked')
    ]
  });
  function sync() {
    var c = sm.current();
    vars.set({ 'last change by': last.who, refund: c === 'cancelled' ? '₹' + (last.refund / 100) + ' of ₹320' : c === 'rejected' ? '₹320 of ₹320' : '–' });
  }
  var actorSeg = k.seg([['customer', 'Customer'], ['restaurant', 'Restaurant'], ['rider', 'Rider'], ['support', 'Support'], ['system', 'System']], actor, function (v) {
    actor = v;
    btns.note.firstChild.innerHTML = 'Now acting as <b>' + P36_ACT[v] + '</b>' + (v === 'system' ? ' (a timer: "cancel" means a timer ran out)' : '') + '. The order is in <b>' + sm.name(sm.current()) + '</b>. Press an event.';
  }, {
    name: 'Who acts',
    help: 'Chooses who sends the next event: the customer, the restaurant, the rider assigned to this order, a support agent, or the system\'s timers. The same event can be allowed for one actor and refused for another; the caption says why.'
  });
  var btns = k.stateButtons(sm, ['accept', 'reject', 'start cooking', 'mark ready', 'pick up', 'deliver', 'cancel'], {
    name: 'Event buttons',
    help: 'Each button sends one event, from the actor chosen above. If the current status has no arrow for it, or the arrow is not for this actor, the order refuses, the status flashes red, and the caption gives the reason. Cancel asks the cancellation policy, which decides the refund. Reset starts a new ₹320 order.',
    intro: 'A new order for ₹320 is <b>Placed</b>. You are acting as the <b>Restaurant</b>. Accept it, or switch actor and try something that should be refused.',
    say: function (res) {
      if (res.reset) return null;
      var who = P36_ACT[actor], ev = res.event;
      if (res.ok) {
        last.who = who;
        if (res.event === 'cancel') return '<b>' + who + ' cancelled</b> in ' + sm.name(res.from) + ': ' + last.why + '. Refund: <b>' + last.pct + '%</b> of ₹320. The restaurant and any rider are told at once.';
        last.refund = 0;
        return '<b>' + who + ': ' + ev + '.</b> ' + sm.name(res.from) + ' → <b>' + sm.name(res.to) + '</b>. ' + (res.transition && res.transition.note || '');
      }
      var cur = res.from;
      if (cur === 'delivered' || cur === 'cancelled' || cur === 'rejected') return '<b>Refused.</b> ' + sm.name(cur) + ' is a final status: nothing leaves it. A late "' + ev + '" is answered with an error, not applied.';
      if (res.event === 'cancel') return '<b>Refused.</b> ' + who + ' cannot cancel in ' + sm.name(cur) + ': ' + p36Cancel(actor, cur).why + '.';
      var has = sm.legal().indexOf(res.event) >= 0;
      if (has) return '<b>Refused.</b> "' + ev + '" is a legal step from ' + sm.name(cur) + ', but only the <b>' + P36_ACT[WHO[res.event]] + '</b> may send it, and you are acting as the ' + who + '. Apps hide buttons an actor may not use, but the server checks anyway, because anyone can call the API directly.';
      return '<b>Refused.</b> No "' + ev + '" arrow leaves ' + sm.name(cur) + '. ' + (res.event === 'pick up' && cur !== 'picked' ? 'Food is picked up only when it is Ready for pickup.' : res.event === 'deliver' ? 'Only food that was picked up can be delivered.' : 'That step is not next.') ;
    }
  });
  sm.on(function (res) { if (res.reset) { last = { who: '–', refund: 0 }; } sync(); });
  sync();
  body.appendChild(k.tools(actorSeg));
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
});

/* ================= key flows ================= */
DSA.viz('p36-flows', function (body, k) {
  var A5 = [{ id: 'c', name: 'Customer app', short: 'App' }, { id: 'o', name: 'OrderService', short: 'Orders' }, { id: 'r', name: 'Restaurant', short: 'Kitchen' }, { id: 'd', name: 'Dispatcher', short: 'Dispatch' }, { id: 'v', name: 'Rider' }];
  var FLOWS = {
    happy: { actors: A5, intro: 'The happy path. Asha orders a biryani and two naans, ₹320, already paid (page 35 covers the payment).', msgs: [
      { from: 'c', to: 'o', text: 'place order', note: 'The service checks the restaurant is open and each item is available, copies the prices into the order, and saves it as <b>Placed</b>, version 1.' },
      { from: 'o', to: 'r', text: 'new order', kind: 'async', note: 'An event: the restaurant\'s tablet rings. A 5-minute accept timer starts (an example value).' },
      { from: 'r', to: 'o', text: 'accept (v1)', note: 'The restaurant accepts the version it saw. Placed → <b>Accepted</b>, version 2.' },
      { from: 'o', to: 'd', text: 'OrderAccepted', kind: 'async', note: 'The dispatcher is a listener. It starts looking for a rider now, so one can arrive about when the food is ready.' },
      { from: 'd', to: 'v', text: 'offer, 30 s', kind: 'async', note: 'The strategy ranks free riders. Ravi is claimed in one atomic step (available → offered) and gets 30 seconds to answer.' },
      { from: 'v', to: 'd', text: 'accept', note: 'Ravi taps Accept within the 30 seconds.' },
      { from: 'd', to: 'o', text: 'attachRider', note: 'Under the order\'s lock: the order has no rider and still needs one, so Ravi is attached. Version 3.' },
      { from: 'o', to: 'c', text: 'rider assigned', kind: 'async', note: 'The customer sees "Ravi is on the way to the restaurant".' },
      { from: 'r', to: 'o', text: 'cooking, ready', note: 'Two events from the restaurant: Accepted → Preparing → <b>Ready</b>. Ravi is told the food is ready.' },
      { from: 'v', to: 'o', text: 'picked up', note: 'Only the assigned rider may send this. Ready → <b>Picked up</b>.' },
      { from: 'o', to: 'c', text: 'on the way', kind: 'async', note: 'With an ETA from the maps service. Live location is an extension.' },
      { from: 'v', to: 'o', text: 'delivered', note: 'Picked up → <b>Delivered</b>, a final status. Ravi becomes available again at Asha\'s address.' }
    ] },
    silent: { actors: [A5[0], A5[1], A5[2]], intro: 'The restaurant never answers. Maybe the tablet is off. The customer must not wait for ever.', msgs: [
      { from: 'c', to: 'o', text: 'place order', note: 'Saved as <b>Placed</b>, version 1.' },
      { from: 'o', to: 'r', text: 'new order', kind: 'async', note: 'The tablet should ring, but nobody looks at it.' },
      { from: 'o', to: 'o', text: 'timer: 5 min', kind: 'self', note: 'A scheduled job (page 31) fires 5 minutes later. It asks: <b>cancel only if the order is still version 1</b>.' },
      { from: 'o', to: 'o', text: 'Cancelled, 100%', kind: 'self', note: 'Still version 1, so the system cancels with a full refund: the customer did nothing wrong. Version 2.' },
      { from: 'o', to: 'c', text: 'cancelled, refund', kind: 'async', note: '"The restaurant did not confirm your order. ₹320 is on its way back." Many apps also suggest a similar restaurant here.' },
      { from: 'r', to: 'o', text: 'accept (v1)', note: 'Ten seconds later someone finally presses Accept, on the old screen.' },
      { from: 'o', to: 'r', text: '409: cancelled', kind: 'return', note: 'Refused: the order changed since version 1 and is <b>Cancelled</b>, which is final. The tablet says "do not cook". Without this check, the kitchen would cook a refunded order.' }
    ] },
    rider: { actors: [{ id: 'o', name: 'OrderService', short: 'Orders' }, { id: 'd', name: 'Dispatcher' }, { id: 'a', name: 'Ravi' }, { id: 'b', name: 'Meena' }, { id: 'e', name: 'Arjun' }], intro: 'Finding a rider. The ranked list is Ravi, Meena, Arjun. One offer at a time, each with a 30-second timeout.', msgs: [
      { from: 'o', to: 'd', text: 'OrderAccepted', kind: 'async', note: 'The order was accepted; the dispatcher starts.' },
      { from: 'd', to: 'd', text: 'rank riders', kind: 'self', note: 'The strategy returns free riders, best first: Ravi, Meena, Arjun.' },
      { from: 'd', to: 'a', text: 'offer, 30 s', kind: 'async', note: 'Claim Ravi (available → offered) and send the offer.' },
      { from: 'a', to: 'd', text: 'decline', note: 'Ravi declines. He goes back to available, and is remembered as "asked" for this order.' },
      { from: 'd', to: 'b', text: 'offer, 30 s', kind: 'async', note: 'Next: claim Meena and offer.' },
      { from: 'd', to: 'd', text: '30 s: expire', kind: 'self', note: 'Meena does not answer (no signal, or she is riding). The timer withdraws the offer and frees her.' },
      { from: 'b', to: 'd', text: 'accept (late)', note: 'Her accept arrives after the timeout. Refused: there is no open offer for her any more.' },
      { from: 'd', to: 'e', text: 'offer, 30 s', kind: 'async', note: 'Next: claim Arjun and offer.' },
      { from: 'e', to: 'd', text: 'accept', note: 'Arjun accepts in time.' },
      { from: 'd', to: 'o', text: 'attachRider', note: 'The order gets Arjun, once. If nobody had been left, the dispatcher would retry on each tick, and after 20 minutes (example) the no-rider timer would cancel the order with a full refund.' }
    ] },
    cancel: { actors: A5, intro: 'Asha cancels while the food is cooking. The app showed "Preparing, version 4: cancelling refunds ₹160".', msgs: [
      { from: 'c', to: 'o', text: 'cancel (v4)', note: 'The request carries the version the app showed, so the refund Asha agreed to is the refund she gets.' },
      { from: 'o', to: 'o', text: 'lock, check', kind: 'self', note: 'Under the order\'s lock: still version 4? Yes. The policy says a customer cancel while Preparing refunds 50% (an example policy). Preparing → <b>Cancelled</b>.' },
      { from: 'o', to: 'c', text: 'cancelled, ₹160', kind: 'return', note: 'The refund is asked of the payment side with the key <code>refund-o7</code>, so a retry cannot refund twice (page 35).' },
      { from: 'o', to: 'r', text: 'stop cooking', kind: 'async', note: 'An event to the restaurant. Whether the restaurant is paid for food already made is a business rule; the order history shows exactly when the cancel happened.' },
      { from: 'o', to: 'd', text: 'OrderCancelled', kind: 'async', note: 'The dispatcher withdraws any open offer and frees the assigned rider.' },
      { from: 'd', to: 'v', text: 'order cancelled', kind: 'async', note: 'Ravi is told, and is available for the next order.' }
    ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['happy', 'Happy path'], ['silent', 'No answer'], ['rider', 'Finding a rider'], ['cancel', 'Cancel while cooking']], 'happy', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Happy path: place to delivered. No answer: the restaurant is silent and a timer cancels. Finding a rider: a decline, a timeout, an accept. Cancel while cooking: a partial refund and who is told.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1900, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'food delivery flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('happy');
});

/* ================= rider assignment on a map ================= */
DSA.viz('p36-assign', function (body, k) {
  var REST = { x: 200, y: 125 }, HOME = { x: 395, y: 42 }, PX = 100;   // 100 units = 1 km
  var R = [
    { id: 'ravi', name: 'Ravi', x: 260, y: 125, kmpm: 0.2, how: 'bicycle' },
    { id: 'meena', name: 'Meena', x: 104, y: 55, kmpm: 0.5, how: 'motorbike' },
    { id: 'arjun', name: 'Arjun', x: 360, y: 205, kmpm: 0.5, how: 'motorbike' },
    { id: 'sara', name: 'Sara', x: 196, y: 160, kmpm: 0.5, how: 'motorbike', busy: true },
    { id: 'kiran', name: 'Kiran', x: 55, y: 205, kmpm: 0.5, how: 'motorbike', off: true }
  ];
  R.forEach(function (r) { r.km = Math.hypot(r.x - REST.x, r.y - REST.y) / PX; r.min = r.km / r.kmpm; });
  var mode = 'near', list, at, outcome, tried;
  function rank() {
    var free = R.filter(function (r) { return !r.busy && !r.off; });
    if (mode === 'near') free.sort(function (a, b) { return a.km - b.km; });
    else free.sort(function (a, b) { return a.min - b.min; });
    if (mode === 'batch') free.unshift(R[3]);
    return free;
  }
  function reset() { list = rank(); at = 0; outcome = null; tried = {}; }
  var svg = k.s('svg', { viewBox: '0 0 440 250', class: 'p36-map', role: 'img', 'aria-label': 'riders around a restaurant' });
  var rankEl = k.h('ol', { class: 'p36-rank' }), note = p36Note(k);
  function txt(x, y, t, cls, anchor) { return k.s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', text: t }); }
  function draw() {
    svg.textContent = '';
    [['M10 125H430'], ['M200 10V240'], ['M10 205H430'], ['M110 10V240'], ['M360 10V240'], ['M10 42H430']].forEach(function (d) { svg.appendChild(k.s('path', { d: d[0], class: 'p36-road' })); });
    svg.appendChild(k.s('circle', { cx: REST.x, cy: REST.y, r: PX, class: 'p36-ring' }));
    svg.appendChild(txt(REST.x + 3, 21, '1 km', 'p36-sub', 'start'));
    var cur = outcome === 'done' ? list[at] : (outcome === 'none' ? null : list[at]);
    if (cur) svg.appendChild(k.s('line', { x1: cur.x, y1: cur.y, x2: REST.x, y2: REST.y, class: 'p36-link' + (outcome === 'done' ? ' s-done' : '') }));
    if (mode === 'batch') svg.appendChild(k.s('path', { d: 'M' + REST.x + ' ' + REST.y + ' Q 330 70 ' + HOME.x + ' ' + HOME.y, class: 'p36-link', style: 'opacity:.5' }));
    svg.appendChild(k.s('rect', { x: REST.x - 11, y: REST.y - 11, width: 22, height: 22, rx: 4, class: 'p36-pin' }));
    svg.appendChild(txt(REST.x - 16, REST.y - 15, 'Spice Route', 'p36-lbl', 'end'));
    svg.appendChild(k.s('circle', { cx: HOME.x, cy: HOME.y, r: 9, class: 'p36-home' }));
    svg.appendChild(txt(HOME.x - 14, HOME.y + 22, 'Asha', 'p36-lbl', 'middle'));
    R.forEach(function (r) {
      var st = r.off ? 'dim' : tried[r.id] ? 'bad' : (cur === r ? (outcome === 'done' ? 'done' : 'active') : (r.busy && mode !== 'batch' ? 'dim' : ''));
      svg.appendChild(k.s('circle', { cx: r.x, cy: r.y, r: 9, class: 'p36-rider' + (st ? ' s-' + st : '') }));
      if (tried[r.id]) svg.appendChild(k.s('path', { d: 'M' + (r.x - 6) + ' ' + (r.y - 6) + 'l12 12m0 -12l-12 12', class: 'p36-x' }));
      var below = r.id === 'sara' || r.id === 'arjun' || r.id === 'kiran';
      svg.appendChild(txt(r.x, below ? r.y + 25 : r.y - 15, r.name, 'p36-lbl'));
    });
    rankEl.textContent = '';
    list.forEach(function (r, i) {
      var st = tried[r.id] ? 'bad' : (i === at && outcome !== 'none' ? (outcome === 'done' ? 'done' : 'active') : '');
      var info = r.busy ? 'at the restaurant for order #41' : r.km.toFixed(1) + ' km, ' + r.how;
      var score = mode === 'near' ? r.km.toFixed(1) + ' km' : r.busy ? '+3 min to #41' : r.min.toFixed(1) + ' min';
      rankEl.appendChild(k.h('li', { class: st ? 's-' + st : '' }, k.h('b', { text: (i + 1) + '. ' + r.name }), k.h('span', { text: info }), k.h('em', { text: tried[r.id] ? tried[r.id] : score })));
    });
  }
  var INTRO = {
    near: '<b>Nearest rider.</b> The strategy ranks free riders by straight-line distance to the restaurant. Sara is busy and Kiran is offline, so neither is in the list. Ravi is closest, so he is claimed first (available → offered) and gets 30 seconds to answer.',
    eta: '<b>Best ETA.</b> Same free riders, ranked by how soon each can reach the restaurant: distance ÷ speed here, traffic and roads in a real system. Meena is twice as far as Ravi but on a motorbike, so she arrives first (2.4 min against 3.0). Only the ranking changed; the dispatcher code did not.',
    batch: '<b>Batching (an extension).</b> Sara is already at Spice Route waiting for order #41, which goes the same way as Asha\'s. The batching strategy offers Asha\'s order to her first: one trip, two drops. The price: order #41 arrives about 3 minutes later (an example number), so a real system caps that delay.'
  };
  function respond(kind) {
    if (outcome === 'done') { note.say('Already assigned to <b>' + list[at].name + '</b>. Press Reset to try again.'); return; }
    if (outcome === 'none') { note.say('Nobody is left to ask. Press Reset.'); return; }
    var r = list[at];
    if (kind === 'yes') {
      outcome = 'done';
      note.say('<b>' + r.name + ' accepts.</b> The dispatcher calls <code>attachRider</code>, which gives the order its rider once, under the order\'s lock; ' + r.name + ' goes from offered to busy. Asha sees "' + r.name + ' is on the way to the restaurant".');
    } else {
      tried[r.id] = kind === 'no' ? 'declined' : 'no answer';
      at++;
      var nx = list[at];
      if (!nx) { outcome = 'none'; note.say((kind === 'no' ? r.name + ' declines' : r.name + ' does not answer in 30 s') + '. <b>Nobody is left.</b> The order waits; on each tick the dispatcher looks again (riders finish deliveries all the time). If nobody accepts within 20 minutes (an example value), the no-rider timer cancels the order with a full refund, or hands it to support.'); }
      else note.say((kind === 'no' ? '<b>' + r.name + ' declines.</b> ' + r.name + ' goes back to available and is marked as asked for this order.' : '<b>No answer in 30 s.</b> The timer withdraws the offer and frees ' + r.name + '; a late accept will be refused.') + ' The dispatcher claims the next rider, <b>' + nx.name + '</b>, and sends a new 30-second offer.');
    }
    draw();
  }
  var seg = k.seg([['near', 'Nearest'], ['eta', 'Best ETA'], ['batch', 'Batching']], mode, function (v) { mode = v; reset(); draw(); note.say(INTRO[v]); }, {
    name: 'Strategy',
    help: 'Swaps the AssignmentStrategy. Nearest ranks by distance, Best ETA by time to reach the restaurant, Batching first tries a rider already at the restaurant going the same way. Watch the list reorder while the offer rules below stay the same.'
  });
  var row = k.tools(
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Rider accepts', onclick: function () { respond('yes'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Rider declines', onclick: function () { respond('no'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'No answer in 30 s', onclick: function () { respond('late'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { reset(); draw(); note.say(INTRO[mode]); } }));
  k.explain('Rider answers', 'Answers the open offer for the highlighted rider. Accept assigns the order. Decline or no answer marks that rider as asked, frees them, and offers the order to the next rider in the list. Reset starts again with the same strategy.', row);
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(k.stage(svg));
  body.appendChild(rankEl);
  body.appendChild(note);
  reset(); draw(); note.say(INTRO[mode]);
});

/* ================= events that arrive late and twice ================= */
DSA.viz('p36-events', function (body, k) {
  var EV = [null,
    { s: 'Placed', msg: null },
    { s: 'Accepted', msg: 'Your order was accepted' },
    { s: 'Accepted', rider: 'Ravi', msg: 'Ravi is on the way to the restaurant' },
    { s: 'Preparing', rider: 'Ravi', msg: 'Your food is being prepared' },
    { s: 'Ready', rider: 'Ravi', msg: null },
    { s: 'Picked up', rider: 'Ravi', msg: 'On the way, about 12 min' },
    { s: 'Delivered', rider: 'Ravi', msg: 'Delivered. Enjoy!' }];
  var ARRIVE = [1, 2, 4, 3, 4, 5, 7, 7, 6];
  var mode = 'seq', i, screen, phone, log, sent;
  function reset() { i = 0; screen = null; phone = []; log = []; sent = {}; }
  var q = k.h('div', { class: 'p36-q' }), logEl = k.h('ul', { class: 'p36-log' }), scr = k.h('div', { class: 'p36-screen' }), ph = k.h('ul', { class: 'p36-log' });
  var note = p36Note(k);
  var grid = k.h('div', { class: 'p36-ev' },
    k.h('div', { class: 'p36-box' }, k.h('div', { class: 'p36-h', text: 'Arriving at the listeners' }), q, logEl),
    k.h('div', { class: 'p36-box' }, k.h('div', { class: 'p36-h', text: 'Track-your-order screen' }), scr, k.h('div', { class: 'p36-h', text: 'Messages on Asha\'s phone' }), ph));
  function draw() {
    q.textContent = '';
    ARRIVE.forEach(function (n, j) { q.appendChild(k.h('span', { class: j === i ? 's-active' : '', text: '#' + n, style: j < i ? 'opacity:.45' : '' })); });
    logEl.textContent = '';
    if (!log.length) logEl.appendChild(k.h('li', { class: 'p36-empty', text: 'Nothing delivered yet.' }));
    log.slice(-5).forEach(function (l) { logEl.appendChild(k.h('li', { class: 's-' + l.st }, k.h('span', { html: l.head }), k.h('i', { text: l.res }))); });
    scr.innerHTML = screen ? esc(EV[screen.n].s) + '<small>from event #' + screen.n + (EV[screen.n].rider ? ' · rider ' + EV[screen.n].rider : '') + '</small>' : '<small>empty</small>';
    ph.textContent = '';
    if (!phone.length) ph.appendChild(k.h('li', { class: 'p36-empty', text: 'No messages yet.' }));
    phone.slice(-5).forEach(function (m) { ph.appendChild(k.h('li', { class: m.dup ? 's-bad' : 's-done', text: m.t + (m.dup ? '  (again)' : '') })); });
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function next() {
    if (i >= ARRIVE.length) { note.say('All nine deliveries are in. Press Reset, switch the mode, and run them again.'); return; }
    var n = ARRIVE[i], e = EV[n], first = !sent[n], res, st, say;
    if (mode === 'seq') {
      if (screen && n <= screen.n) {
        res = (first ? 'older than #' : 'repeat; newest is #') + screen.n + ': ignored'; st = 'dim'; sent[n] = true;
        say = first
          ? 'Event #' + n + ' arrives <b>late</b>, after #' + screen.n + '. Its sequence number is lower than the newest one applied, so the screen keeps <b>' + EV[screen.n].s + '</b> and no message is sent: Asha already has newer news. Nothing is lost, because event #' + screen.n + ' carried the whole picture (status and rider).'
          : 'Event #' + n + ' arrives <b>again</b>: the bus delivered it twice. Its number is not newer than #' + screen.n + ', so nothing changes and no message is sent a second time.';
      } else {
        res = 'applied'; st = 'done'; sent[n] = true; screen = { n: n }; if (e.msg) phone.push({ t: e.msg });
        say = 'Event #' + n + ' is newer than anything applied, so the screen shows <b>' + e.s + '</b>' + (e.msg ? ' and Asha gets one message' : ' (this event has no message for Asha)') + '.';
      }
    } else {
      res = 'applied'; st = first ? 'done' : 'bad';
      var back = screen && n < screen.n;
      screen = { n: n };
      if (e.msg) phone.push({ t: e.msg, dup: !first });
      sent[n] = true;
      say = 'Applied as it came. ' + (back ? '<b>The screen went backwards</b> to ' + e.s + ', because an older event arrived after a newer one. ' : '') + (!first && e.msg ? '<b>Asha gets the same message twice.</b> ' : '') + (!first ? 'The bus delivered #' + n + ' twice.' : '');
      if (st === 'done' && back) st = 'bad';
    }
    log.push({ head: '<b>#' + n + '</b> ' + e.s + (n === 3 ? ' + rider' : ''), res: res, st: st });
    i++;
    draw();
    note.say(say.trim() + (i === ARRIVE.length ? (mode === 'seq' ? ' <b>Done:</b> the screen shows Delivered and every message arrived once.' : ' <b>Done:</b> the screen ' + (screen && screen.n === 7 ? 'shows Delivered' : 'is stuck on ' + EV[screen.n].s + ', although the food was delivered') + '.') : ''));
  }
  var seg = k.seg([['seq', 'Check the sequence number'], ['naive', 'Apply as they come']], mode, function (v) { mode = v; reset(); draw(); note.say(v === 'seq' ? 'Each event carries the order\'s sequence number. The listeners skip repeats and never let an older event overwrite a newer one. Press Deliver next.' : 'The listeners apply every event in the order it arrives. Press Deliver next and watch the screen and the phone.'); }, {
    name: 'How listeners apply events',
    help: 'Check the sequence number: an event that is not newer than the newest one applied changes nothing and sends nothing. Apply as they come: every delivery is applied, so repeats send messages twice and a late event moves the screen backwards. The same nine deliveries arrive either way.'
  });
  var bNext = k.button('Deliver next', next, 'primary', 'Delivers the next event in the queue to the listeners: the tracking screen and the notifier. The queue holds seven events: two arrive twice and two arrive late, the way a real message bus can deliver them.');
  var bReset = k.button('Reset', function () { reset(); draw(); note.say('Nine deliveries of seven events are waiting. Press Deliver next.'); });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(bNext, bReset));
  body.appendChild(k.stage(grid));
  body.appendChild(note);
  reset(); draw();
  note.say('Seven events of one order, #1 to #7, arrive as nine deliveries: #3 after #4, #4 and #7 twice, and #6 last of all, after #7. Press <b>Deliver next</b>.');
});

/* ================= races ================= */
DSA.viz('p36-race', function (body, k) {
  var O3 = [{ id: 'c', name: 'Customer cancel', short: 'Cancel' }, { id: 'r', name: 'Restaurant accept', short: 'Accept' }, { id: 'o', name: 'Order o7' }];
  var D3 = [{ id: 'a', name: 'Order A', short: 'Order A' }, { id: 'b', name: 'Order B', short: 'Order B' }, { id: 'v', name: 'Ravi (rider)', short: 'Ravi' }];
  var RUNS = {
    nolock: { actors: O3, kind: 'order', intro: 'Order o7 is Placed. At the same moment, Asha taps Cancel and the restaurant taps Accept. Each request reads the status, decides, then writes, as separate steps.', msgs: [
      { from: 'c', to: 'o', text: 'status?', note: 'The cancel request reads the status.' },
      { from: 'o', to: 'c', text: 'Placed', kind: 'return', note: 'Placed: a customer may cancel, full refund.' },
      { from: 'r', to: 'o', text: 'status?', note: 'The accept request reads it too, before the cancel has written anything.' },
      { from: 'o', to: 'r', text: 'Placed', kind: 'return', note: 'Placed: a restaurant may accept. Both have decided.' },
      { from: 'c', to: 'o', text: 'set Cancelled', note: 'The cancel writes Cancelled and refunds ₹320.', v: ['Cancelled', '₹320'] },
      { from: 'r', to: 'o', text: 'set Accepted', note: 'The accept writes Accepted, over Cancelled, on a check that is out of date. The order is <b>Accepted and refunded</b>: the kitchen cooks, a rider is sent, and Asha pays nothing. A check-then-act race.', v: ['Accepted', '₹320'] }
    ] },
    lock: { actors: O3, kind: 'order', intro: 'Fix one: a lock per order. Reading the status, checking the rule and writing happen while holding the order\'s lock, so they cannot interleave.', msgs: [
      { from: 'c', to: 'o', text: 'lock', note: 'The cancel takes order o7\'s lock.' },
      { from: 'r', to: 'o', text: 'lock (waits)', note: 'The accept wants the same lock and waits. Other orders are not affected: each order has its own lock.' },
      { from: 'c', to: 'c', text: 'check, write', kind: 'self', note: 'Under the lock: Placed, customer, policy says yes. Write Cancelled, record the change, decide the ₹320 refund. Then unlock.', v: ['Cancelled', '₹320'] },
      { from: 'o', to: 'r', text: 'lock held', kind: 'return', note: 'Now the accept gets the lock.' },
      { from: 'r', to: 'r', text: 'check: Cancelled', kind: 'self', note: 'It reads the status <b>now</b>: Cancelled. There is no accept arrow from Cancelled, so it is refused. The tablet shows "cancelled, do not cook".', v: ['Cancelled', '₹320'] }
    ] },
    version: { actors: O3, kind: 'order', intro: 'Fix two: a version check (compare-and-set). Each screen sends the version it showed; the write happens only if the order is still at that version. In SQL: UPDATE … WHERE id = 7 AND version = 1.', msgs: [
      { from: 'r', to: 'o', text: 'accept if v1', note: 'The restaurant\'s tablet showed version 1. The order is at version 1, so Accepted is written, version 2.', v: ['Accepted (v2)', '–'] },
      { from: 'o', to: 'r', text: 'ok, v2', kind: 'return', note: 'One row changed.' },
      { from: 'c', to: 'o', text: 'cancel if v1', note: 'Asha\'s app also showed version 1.' },
      { from: 'o', to: 'c', text: 'changed: v2', kind: 'return', note: 'Refused: 0 rows, because the order is at version 2 now. Nothing was overwritten.' },
      { from: 'c', to: 'o', text: 'cancel if v2', note: 'The app shows "The restaurant has accepted. Cancel anyway? Full refund." Asha confirms, with version 2.', v: ['Cancelled (v3)', '₹320'] },
      { from: 'o', to: 'c', text: 'ok, v3', kind: 'return', note: 'Cancelled, with the refund the policy gives in Accepted. The restaurant is told. Every step saw the order as it really was.' }
    ] },
    rider: { actors: D3, kind: 'rider', intro: 'Two orders are accepted at the same moment, and both rank Ravi first. Each checks whether he is free, then takes him, as two steps.', msgs: [
      { from: 'a', to: 'v', text: 'free?', note: 'Order A\'s dispatch thread reads Ravi\'s state.' },
      { from: 'v', to: 'a', text: 'available', kind: 'return', note: 'Available.' },
      { from: 'b', to: 'v', text: 'free?', note: 'Order B reads it too.' },
      { from: 'v', to: 'b', text: 'available', kind: 'return', note: 'Also available.' },
      { from: 'a', to: 'v', text: 'offer A', note: 'A sets Ravi to offered and sends him order A.', v: 'A' },
      { from: 'b', to: 'v', text: 'offer B', note: 'B does the same. Ravi has <b>two offers</b>, and if he accepts both, two orders. One customer waits for a rider who is busy elsewhere.', v: 'A and B' }
    ] },
    cas: { actors: D3, kind: 'rider', intro: 'The fix: claim the rider with one compare-and-set. state.compareAndSet(AVAILABLE, OFFERED) checks and changes in one atomic step.', msgs: [
      { from: 'a', to: 'v', text: 'CAS free→offered', note: 'Order A tries the compare-and-set.', v: 'A' },
      { from: 'v', to: 'a', text: 'true', kind: 'return', note: 'It succeeds: Ravi was available, and now he is offered to A.' },
      { from: 'b', to: 'v', text: 'CAS free→offered', note: 'Order B tries the same compare-and-set a moment later.' },
      { from: 'v', to: 'b', text: 'false', kind: 'return', note: 'It fails: Ravi is no longer available. Nothing was changed.' },
      { from: 'b', to: 'b', text: 'next: Meena', kind: 'self', note: 'Order B moves to the next rider in its list. On the order side, <code>attachRider</code> under the order\'s lock makes sure an order also gets <b>at most one</b> rider.', v: 'A' }
    ] }
  };
  var holder = k.h('div'), seq, msgs, cur, vars = k.vars();
  body.appendChild(k.tools(k.seg([['nolock', 'Cancel vs accept'], ['lock', 'Per-order lock'], ['version', 'Version check'], ['rider', 'Same rider twice'], ['cas', 'Compare-and-set']], 'nolock', function (v) { load(v); }, {
    name: 'Race',
    help: 'The first three: a customer cancel and a restaurant accept on the same order at the same moment, broken and then two fixes; watch the status and the refund. The last two: two orders taking the same rider, broken and fixed; watch whom Ravi is offered to.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1900, draw: function (f) {
    seq.show(f.i);
    var Rn = RUNS[cur], v = Rn.kind === 'order' ? ['Placed', '–'] : 'nobody';
    for (var j = 0; j <= f.i; j++) if (msgs[j].v !== undefined) v = msgs[j].v;
    vars.set(Rn.kind === 'order' ? { 'order o7': v[0], refunded: v[1] } : { 'Ravi offered to': v });
  } });
  function load(key) {
    cur = key; msgs = RUNS[key].msgs;
    seq = k.sequence({ label: 'a race', actors: RUNS[key].actors, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: RUNS[key].intro }].concat(msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('nolock');
});

/* ================= extensions ================= */
DSA.viz('p36-ext', function (body, k) {
  var POS = {
    Scheduler: [80, 40], Service: [250, 40],
    Order: [105, 150], Bus: [250, 150], Dispatcher: [378, 150],
    Sub: [48, 265], Tip: [172, 265], Tracker: [290, 265], Rider: [400, 265],
    Rating: [105, 380]
  };
  var classes = [
    p36Cls(POS, 'Scheduler', 'Scheduler'),
    p36Cls(POS, 'Service', 'OrderService'),
    p36Cls(POS, 'Order', 'Order'),
    p36Cls(POS, 'Bus', 'EventBus'),
    p36Cls(POS, 'Dispatcher', 'Dispatcher'),
    p36Cls(POS, 'Sub', 'SubOrder'),
    p36Cls(POS, 'Tip', 'Tip', 'record'),
    p36Cls(POS, 'Tracker', 'LiveTracker'),
    p36Cls(POS, 'Rider', 'Rider'),
    p36Cls(POS, 'Rating', 'Rating', 'record')
  ];
  var rels = [
    { from: 'Service', to: 'Scheduler', type: 'dependency' },
    { from: 'Service', to: 'Order', type: 'association', directed: true },
    { from: 'Service', to: 'Bus', type: 'dependency' },
    { from: 'Service', to: 'Dispatcher', type: 'dependency' },
    { from: 'Dispatcher', to: 'Rider', type: 'association', directed: true },
    { from: 'Order', to: 'Sub', type: 'composition', toMult: '1..*' },
    { from: 'Order', to: 'Tip', type: 'composition' },
    { from: 'Order', to: 'Rating', type: 'composition' },
    { from: 'Tracker', to: 'Rider', type: 'dependency' },
    { from: 'Tracker', to: 'Bus', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'food delivery classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Service', 'Order', 'Bus', 'Dispatcher', 'Rider'], EXT = ['Scheduler', 'Sub', 'Tip', 'Tracker', 'Rating'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the order service, orders, the event bus, the dispatcher and riders. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    sched: { changed: ['Service', 'Order'], added: ['Scheduler'], say: '<b>Scheduled orders</b> ("deliver at 8 pm"). New: a <b>Scheduler</b> job (page 31) that releases the order to the restaurant at the right time, for example 45 minutes before (an example lead time). Changed: <b>Order</b> gets a new first status, Scheduled, with its own cancel rule (free until it is released); <b>OrderService</b> checks the restaurant will be open then. The dispatcher, the bus and the rider code do not change: from the release on, it is an ordinary order.' },
    multi: { changed: ['Order', 'Dispatcher'], added: ['Sub'], say: '<b>Several restaurants in one order.</b> New: <b>SubOrder</b>, one per restaurant, each with the same state machine as today\'s order. Changed: <b>Order</b> becomes the parent the customer sees; its status is worked out from its sub-orders (picked up when all are picked up), and a cancel or refund can be per sub-order. <b>Dispatcher</b> either sends one rider to several pickups (a route) or one rider per sub-order. Ask the interviewer which; it is a product decision.' },
    track: { changed: ['Rider', 'Bus'], added: ['Tracker'], say: '<b>Live tracking.</b> New: <b>LiveTracker</b>, which takes the rider app\'s location pings (every few seconds), keeps only the latest per rider, and recomputes the ETA. Changed: <b>Rider</b> sends pings; the <b>EventBus</b> carries a new, high-volume event type that is not a status change and can be dropped or thinned when late. The order state machine does not change. The system-design pages cover doing this for many riders at once.' },
    tips: { changed: ['Order'], added: ['Tip'], say: '<b>Tips.</b> New: <b>Tip</b> (amount, when, to which rider). Changed: <b>Order</b> holds it, and the payment side charges it and later pays it to the rider. Decide when a tip may be added or changed (before placing, until some time after delivery) and say the whole tip goes to the rider if that is the product promise. The state machine does not change.' },
    rate: { changed: ['Order', 'Rider'], added: ['Rating'], say: '<b>Ratings.</b> New: <b>Rating</b> (stars, comment), one for the restaurant and one for the rider, allowed only when the order is Delivered and only once (a guard, like any transition). Changed: <b>Rider</b> (and the restaurant) keep an average, which a strategy may use when ranking. Keep the average as a sum and a count, so adding a rating is one atomic update.' }
  };
  var note = p36Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['sched', 'Scheduled'], ['multi', 'Two restaurants'], ['track', 'Live tracking'], ['tips', 'Tips'], ['rate', 'Ratings']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
