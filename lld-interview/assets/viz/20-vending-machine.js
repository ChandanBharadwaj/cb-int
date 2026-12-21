/* Widgets for pages/20-vending-machine.html
   p20-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p20-flows    four key flows as a sequence diagram (k.sequence + k.player): exact money,
                with change, sold out then cancel, cannot make change
   p20-change   change-making: coin system, price, money paid and the coin tubes; greedy on
                paper, greedy with the real tubes, and fewest coins with the real tubes
                (bounded coin change), side by side
   p20-sim      a working machine: coins, slot buttons, cancel, a 30-second timeout and the
                service door drive a k.stateMachine; refusals, change and refunds shown
   p20-race     a sale and a remote price change on two threads (k.sequence): without a lock
                the sale reads two different prices; with one lock it cannot
   p20-ext      the class diagram with "what changes?" for four extensions
   The widgets count in whole rupees; the code stores paise. Names, prices and results match
   code/20-vending-machine/VendingMachine.java and code-py/20-vending-machine/vending_machine.py. */

(function () {
  if (document.getElementById('p20-style')) return;
  var st = document.createElement('style');
  st.id = 'p20-style';
  st.textContent =
    '.p20-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    '.p20-sub code{text-transform:none;font-size:.8rem}' +
    '.p20-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%}' +
    '.p20-slots button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;border:1.5px solid var(--border);background:var(--bg-inset);color:var(--text);border-radius:9px;padding:5px 8px;font:600 .84rem/1.25 var(--sans);cursor:pointer;min-width:0}' +
    '.p20-slots button span{font:500 .76rem var(--sans);color:var(--text-soft)}' +
    '.p20-slots button.empty{border-style:dashed;opacity:.75}' +
    '.p20-slots button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
    /* change widget */
    '.p20-tube{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.5}' +
    '.p20-tube-g{cursor:pointer}' +
    '.p20-tube-g:focus-visible .p20-tube{stroke:var(--accent);stroke-width:2.5}' +
    '.p20-coin{fill:color-mix(in srgb,var(--v-compare) 30%,var(--bg-card));stroke:var(--v-compare);stroke-width:1.5}' +
    '.p20-coin.paid{fill:color-mix(in srgb,var(--v-frontier) 35%,var(--bg-card));stroke:var(--v-frontier);stroke-dasharray:3 2}' +
    '.p20-ct{fill:var(--text);font:700 12px var(--sans)}' +
    '.p20-cl{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p20-res{display:flex;flex-direction:column;gap:6px;margin-top:6px}' +
    '.p20-res .row{border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));border-radius:9px;padding:6px 10px;font-size:.9rem;line-height:1.45}' +
    '.p20-res .row b.h{display:block;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft)}' +
    '.p20-chip{display:inline-block;min-width:1.9em;text-align:center;padding:0 6px;margin:1px 2px 1px 0;border-radius:999px;border:1.5px solid var(--l,var(--border-strong));background:color-mix(in srgb,var(--f,var(--bg-inset)) 22%,var(--bg-inset));font:700 .8rem/1.5 var(--mono)}' +
    '.p20-dp{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}' +
    '.p20-dp div{min-width:2.1em;text-align:center;border:1px solid var(--border);border-radius:6px;padding:1px 3px;font:600 .74rem/1.3 var(--mono);background:var(--bg-inset)}' +
    '.p20-dp div i{display:block;font-style:normal;color:var(--text-soft);font-size:.66rem}' +
    '.p20-dp div.s-path{border-color:var(--v-path);background:color-mix(in srgb,var(--v-path) 18%,var(--bg-inset))}';
  document.head.appendChild(st);
})();

function p20Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p20Coins(list) { return list.length ? list.map(function (c) { return '₹' + c; }).join(' + ') : 'none'; }

/* largest coin first, as many as fit and as the tube holds (values largest first) */
function p20Greedy(amount, values, counts) {
  var used = [];
  for (var i = 0; i < values.length; i++) {
    var n = Math.min(Math.floor(amount / values[i]), counts[i]);
    used.push(n); amount -= n * values[i];
  }
  return amount === 0 ? used : null;
}
/* fewest coins with limited counts (bounded coin change); returns { used, best } */
function p20Fewest(amount, values, counts) {
  var INF = 1e9, best = [0], take = [];
  for (var a = 1; a <= amount; a++) best.push(INF);
  for (var i = 0; i < values.length; i++) {
    take.push([]);
    for (var a2 = 0; a2 <= amount; a2++) take[i].push(0);
    for (var a3 = amount; a3 >= 1; a3--)
      for (var kk = 1; kk <= counts[i] && kk * values[i] <= a3; kk++)
        if (best[a3 - kk * values[i]] + kk < best[a3]) { best[a3] = best[a3 - kk * values[i]] + kk; take[i][a3] = kk; }
  }
  if (best[amount] >= INF) return { used: null, best: best };
  var used = values.map(function () { return 0; }), left = amount;
  for (var j = values.length - 1; j >= 0; j--) { used[j] = take[j][left]; left -= used[j] * values[j]; }
  return { used: used, best: best };
}
function p20Expand(values, used) { var out = []; values.forEach(function (v, i) { for (var n = 0; n < used[i]; n++) out.push(v); }); return out; }

/* ================= class diagrams ================= */
function p20CoreClasses() {
  return [
    { id: 'Inv', name: 'Inventory', fields: ['- slots: by code'], methods: ['+ get(code): Slot'], x: 70, y: 50 },
    { id: 'VM', name: 'VendingMachine', fields: ['- state', '- escrow: coins'], methods: ['+ insert(coin)', '+ select(code)', '+ cancel()'], x: 220, y: 50 },
    { id: 'Cash', name: 'CashBox', fields: ['- tubes: per coin'], methods: ['+ take(coins)'], x: 370, y: 50 },
    { id: 'Slot', name: 'Slot', fields: ['- product', '- price: paise', '- count: int'], x: 70, y: 185 },
    { id: 'St', name: 'MachineState', kind: 'interface', methods: ['+ insert(m, coin)', '+ select(m, code)', '+ cancel(m)', '+ dropped(m)'], x: 220, y: 185 },
    { id: 'CM', name: 'ChangeMaker', kind: 'interface', methods: ['+ change(due)'], x: 370, y: 185 }
  ];
}
function p20CoreRelations() {
  return [
    { from: 'VM', to: 'Inv', type: 'composition' },
    { from: 'VM', to: 'Cash', type: 'composition' },
    { from: 'VM', to: 'St', type: 'association', directed: true },
    { from: 'VM', to: 'CM', type: 'association', directed: true },
    { from: 'Inv', to: 'Slot', type: 'composition', toMult: '*' }
  ];
}

DSA.viz('p20-classes', function (body, k) {
  var classes = p20CoreClasses().concat([
    { id: 'Idle', name: 'Idle', x: 40, y: 315 },
    { id: 'Has', name: 'HasMoney', x: 130, y: 315 },
    { id: 'Disp', name: 'Dispensing', fields: ['- product'], x: 236, y: 315 },
    { id: 'Oos', name: 'OutOfService', fields: ['- reason'], x: 366, y: 315 }
  ]);
  var rels = p20CoreRelations().concat(['Idle', 'Has', 'Disp', 'Oos'].map(function (id) { return { from: id, to: 'St', type: 'implements' }; }));
  var cd = k.classDiagram({ label: 'vending machine classes', classes: classes, relations: rels, minBox: 52 });
  var ROLE = {
    VM: ['VendingMachine', 'The <b>context</b> and the only class the panel, the motor and the remote link talk to. It owns the inventory, the cash box, the coins of the current customer (the <b>escrow</b>) and the current state object. Every public method takes the machine\'s lock and hands the event to the current state.', ['St', 'Inv', 'Cash', 'CM']],
    Inv: ['Inventory', 'Finds a slot by its code and answers "is the whole machine empty?". It holds no money and no rules about states.', ['Slot']],
    Slot: ['Slot', 'One product position: code (A1), product name, price in <b>paise</b> (a whole number) and how many are left. Price lives on the slot because two slots can sell the same product at different prices.', ['Inv']],
    Cash: ['CashBox', 'The coin tubes the machine pays change from: a count per coin. <code>take</code> refuses to let any count go below zero, so a bug cannot hand out coins the machine does not have.', ['VM']],
    CM: ['ChangeMaker', 'A <b>strategy</b>: given the change due and the coins available, it returns which coins to pay, or nothing. <code>GreedyChange</code> and <code>BoundedChange</code> implement it; the machine is built with one of them.', ['VM']],
    St: ['MachineState', 'The <b>state pattern</b>: one method per event. The interface\'s default for each method refuses the event, so each state class only writes the events it allows.', ['Idle', 'Has', 'Disp', 'Oos']],
    Idle: ['Idle', 'Waiting for a customer. Allows a coin (moves to HasMoney) and opening the service door. Refuses select, cancel and dropped.', ['St']],
    Has: ['HasMoney', 'Coins are in the escrow. Allows more coins, cancel (refund) and select. Select checks stock, credit and change, then sells or refuses with a reason.', ['St']],
    Disp: ['Dispensing', 'The motor is turning. Holds the product name, data that only this state has. Refuses coins (they drop back) and cancel; allows only "product dropped".', ['St']],
    Oos: ['OutOfService', 'Door open for service, or every slot empty. Holds the reason. Refuses coins; restock and collecting coins are allowed only here.', ['St']]
  };
  var note = p20Note(k);
  function intro() {
    cd.set({});
    note.say('Ten classes. <b>VendingMachine</b> owns two parts (filled diamonds): the <b>Inventory</b> of slots and the <b>CashBox</b> of coin tubes. It points to its current <b>MachineState</b> and to a <b>ChangeMaker</b> strategy (open arrows). The four state classes implement MachineState (dashed arrows with hollow triangles). Tap a class to see its job.');
  }
  cd.onClass(function (id) {
    var r = ROLE[id], m = {};
    Object.keys(ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. Tap another class to move on. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  intro();
});

DSA.viz('p20-ext', function (body, k) {
  var classes = p20CoreClasses().concat([
    { id: 'Lis', name: 'SaleListener', kind: 'interface', methods: ['+ onSale(sale)'], x: 370, y: -80 },
    { id: 'PB', name: 'PriceBook', fields: ['- price by code'], methods: ['+ priceOf(code)'], x: 70, y: 320 },
    { id: 'Cart', name: 'Cart', fields: ['- lines'], methods: ['+ total()'], x: 205, y: 320 },
    { id: 'Pay', name: 'Payment', kind: 'interface', methods: ['+ authorise(amt)', '+ capture()', '+ release()'], x: 360, y: 320 }
  ]);
  var rels = p20CoreRelations().concat([
    { from: 'VM', to: 'Lis', type: 'association', directed: true, toMult: '*' },
    { from: 'Slot', to: 'PB', type: 'dependency' },
    { from: 'St', to: 'Cart', type: 'association', directed: true },
    { from: 'St', to: 'Pay', type: 'dependency' }
  ]);
  var cd = k.classDiagram({ label: 'vending machine classes with extensions', classes: classes, relations: rels });
  var CORE = ['Inv', 'VM', 'Cash', 'Slot', 'St', 'CM'], EXT = ['Lis', 'PB', 'Cart', 'Pay'];
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s design, with the four state classes folded into <b>MachineState</b> to make room. Pick an extension to see which classes change (purple), which are new (green) and which stay as they are (faded). Fewer purple boxes means a cheaper feature.' },
    card: { changed: ['VM', 'St'], added: ['Pay'], say: '<b>Card or UPI.</b> New: a <b>Payment</b> interface with a coin version and a card/UPI version. Changed: <b>HasMoney</b> now holds an authorised amount instead of only coins, and cancel <i>releases</i> the authorisation instead of dropping coins; <b>VendingMachine</b> gets the payment device. Untouched: Inventory, Slot, CashBox and ChangeMaker, because a card sale needs no change.' },
    cart: { changed: ['St', 'Inv'], added: ['Cart'], say: '<b>Several products in one order.</b> New: a <b>Cart</b> of lines. Changed: the states (HasMoney adds lines and gets a "checkout" event; Dispensing drops items one at a time and refunds any that jam) and <b>Inventory</b> (check every line is in stock before taking money). Untouched: CashBox and ChangeMaker, which make change once, for the cart total.' },
    price: { changed: ['Slot', 'St'], added: ['PB'], say: '<b>Price changes.</b> New: a <b>PriceBook</b>, prices by slot with a version, updated by the operator or pushed from the fleet server. Changed: <b>Slot</b> stops holding the price, and <b>HasMoney</b> reads the price once, at select, and uses that one value for the check, the change and the sales record. Untouched: everything about coins and states.' },
    mon: { changed: ['VM'], added: ['Lis'], say: '<b>Remote monitoring.</b> New: a <b>SaleListener</b> interface (the observer pattern), for example a reporter that queues each sale and sends it when the network is up. Changed: only <b>VendingMachine</b>, which keeps a list of listeners and tells them after each sale and state change. Untouched: every state, the inventory and the cash box.' }
  };
  var note = p20Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['card', 'Card / UPI'], ['cart', 'Several items'], ['price', 'Price changes'], ['mon', 'Remote monitoring']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= key flows ================= */
DSA.viz('p20-flows', function (body, k) {
  var ACTORS = [
    { id: 'c', name: 'Customer', short: 'Buyer' },
    { id: 'vm', name: 'VendingMachine', short: 'Machine' },
    { id: 'st', name: 'HasMoney' },
    { id: 'inv', name: 'Inventory', short: 'Stock' },
    { id: 'cash', name: 'ChangeMaker' }
  ];
  function coinsIn(a, b) {
    return [
      { from: 'c', to: 'vm', text: 'insert(₹' + a + ')', note: 'The machine is <b>Idle</b>. Idle.insert puts the ₹' + a + ' coin in the <b>escrow</b> (a holding area for this customer\'s coins) and switches the state to <b>HasMoney</b>.' },
      { from: 'vm', to: 'c', text: 'credit ₹' + a, kind: 'return', note: 'The display shows the credit. The coin is not the machine\'s money yet: a cancel would return this exact coin.' },
      { from: 'c', to: 'vm', text: 'insert(₹' + b + ')', note: 'A second coin. HasMoney.insert adds it to the escrow; the state stays HasMoney.' },
      { from: 'vm', to: 'c', text: 'credit ₹' + (a + b), kind: 'return', note: 'Credit is now ₹' + (a + b) + ', the sum of the escrow.' }
    ];
  }
  function selectStart(code) {
    return [
      { from: 'c', to: 'vm', text: 'select(' + code + ')', note: 'The customer presses ' + code + '. The machine does not decide anything itself: it takes its lock and hands the event to its current state object.' },
      { from: 'vm', to: 'st', text: 'select(m, ' + code + ')', note: 'The current state is <b>HasMoney</b>, so HasMoney.select runs. In Idle the same call would be refused by the default method.' }
    ];
  }
  var FLOWS = {
    exact: coinsIn(10, 2).concat(selectStart('A1'), [
      { from: 'st', to: 'inv', text: 'get(A1)', note: 'First check: is there a slot A1 with stock?' },
      { from: 'inv', to: 'st', text: 'Cola ₹12, 5', kind: 'return', note: 'Cola, ₹12, five left. Credit ₹12 is enough, so the change due is ₹0.' },
      { from: 'st', to: 'cash', text: 'change(₹0)', note: 'The state asks the ChangeMaker for ₹0 from the tubes plus the escrow. Zero is always possible: no coins.' },
      { from: 'st', to: 'st', text: 'commitSale', kind: 'self', note: 'The sale happens in one step: escrow coins move into the tubes, the cola count drops to 4, the sale is recorded, and the state becomes <b>Dispensing</b>.' },
      { from: 'st', to: 'vm', text: 'Dispensing', kind: 'return', note: 'HasMoney returns. The machine is now Dispensing: coins and cancel are refused until the motor reports the drop.' },
      { from: 'vm', to: 'c', text: 'Cola, ₹0 back', kind: 'return', note: 'The display shows the result. The motor turns.' },
      { from: 'vm', to: 'vm', text: 'dropped()', kind: 'self', note: 'The drop sensor reports the can fell. Dispensing.dropped puts it in the bin and moves to <b>Idle</b>, because the machine still has stock.' }
    ]),
    change: coinsIn(10, 10).concat(selectStart('A1'), [
      { from: 'st', to: 'inv', text: 'get(A1)', note: 'Cola, ₹12, in stock. Credit is ₹20, so ₹8 is due back.' },
      { from: 'inv', to: 'st', text: 'Cola ₹12, 4', kind: 'return', note: 'Four left. ₹20 is at least ₹12, so go on to the change.' },
      { from: 'st', to: 'cash', text: 'change(₹8)', note: 'The ChangeMaker looks at the tubes (₹5, ₹2 and ₹1 coins) plus the two ₹10 coins in the escrow, and finds the fewest coins that make ₹8.' },
      { from: 'cash', to: 'st', text: '₹5 + ₹2 + ₹1', kind: 'return', note: 'Three coins. The change is decided <b>before</b> anything is sold: if no mix of coins worked, nothing would have changed yet.' },
      { from: 'st', to: 'st', text: 'commitSale', kind: 'self', note: 'Escrow ₹10 + ₹10 go into the tubes, ₹5 + ₹2 + ₹1 come out into the coin return, the count drops to 3, the state becomes Dispensing.' },
      { from: 'st', to: 'vm', text: 'Dispensing', kind: 'return', note: 'HasMoney hands back control; the machine is Dispensing.' },
      { from: 'vm', to: 'c', text: 'Cola, ₹8 back', kind: 'return', note: 'The customer sees the product name and the change.' },
      { from: 'vm', to: 'vm', text: 'dropped()', kind: 'self', note: 'The drop sensor fires and the machine returns to Idle.' }
    ]),
    soldout: coinsIn(10, 5).concat(selectStart('A3'), [
      { from: 'st', to: 'inv', text: 'get(A3)', note: 'A3 is water, ₹10.' },
      { from: 'inv', to: 'st', text: 'Water, 0 left', kind: 'return', note: 'None left. The state checks stock before price and change, so it does not do work for a sale that cannot happen.' },
      { from: 'st', to: 'vm', text: 'sold out', kind: 'return', note: 'Refused, but the state stays <b>HasMoney</b>: the credit is kept so the customer can pick something else.' },
      { from: 'vm', to: 'c', text: 'A3 sold out', kind: 'return', note: 'The display says A3 is sold out and to pick another or cancel.' },
      { from: 'c', to: 'vm', text: 'cancel()', note: 'The customer gives up and presses cancel.' },
      { from: 'vm', to: 'st', text: 'cancel(m)', note: 'HasMoney allows cancel.' },
      { from: 'st', to: 'st', text: 'refund()', kind: 'self', note: 'The escrow coins, exactly the ₹10 and ₹5 put in, drop into the coin return. The tubes are not touched, so no change-making is needed. State: Idle.' },
      { from: 'vm', to: 'c', text: '₹10 + ₹5 back', kind: 'return', note: 'The same two coins come back. Because inserted coins wait in the escrow, a refund can never fail for lack of change.' }
    ]),
    nochange: coinsIn(10, 5).concat(selectStart('A1'), [
      { from: 'st', to: 'inv', text: 'get(A1)', note: 'Cola, ₹12. Credit ₹15, so ₹3 is due back.' },
      { from: 'inv', to: 'st', text: 'Cola ₹12, 5', kind: 'return', note: 'In stock, and ₹15 is enough.' },
      { from: 'st', to: 'cash', text: 'change(₹3)', note: 'This machine\'s tubes hold only one ₹5 coin, and the escrow has ₹10 and ₹5. There is ₹20 in total, but no ₹1 or ₹2 coins.' },
      { from: 'cash', to: 'st', text: 'impossible', kind: 'return', note: 'No mix of the coins on hand makes ₹3. Having enough money in total is not the same as being able to pay an exact amount.' },
      { from: 'st', to: 'st', text: 'refund()', kind: 'self', note: 'Nothing was sold yet, so nothing needs undoing: the escrow coins go back and the state becomes Idle. This page\'s rule is "never take money you cannot give change for".' },
      { from: 'st', to: 'vm', text: 'Idle', kind: 'return', note: 'The machine is Idle again. Many real machines also light an "exact change only" sign in this case.' },
      { from: 'vm', to: 'c', text: 'no change', kind: 'return', note: 'The display says it cannot make ₹3 change and the coins are in the return tray. Exact money (₹10 + ₹2) would still work.' }
    ])
  };
  var INTRO = {
    exact: 'Exact money: ₹10 + ₹2 for a ₹12 cola. Press play, or step with the arrows.',
    change: 'With change: ₹10 + ₹10 for a ₹12 cola, ₹8 back.',
    soldout: 'Sold out, then cancel: ₹10 + ₹5, then A3 (water), which is empty.',
    nochange: 'Cannot make change: the tubes hold one ₹5 coin, the customer pays ₹15 for ₹12.'
  };
  var holder = k.h('div'), seq = null, cur = 'exact';
  var tools = k.tools(k.seg([['exact', 'Exact money'], ['change', 'With change'], ['soldout', 'Sold out'], ['nochange', 'No change']], 'exact', function (v) { load(v); }, {
    name: 'Exact money / With change / Sold out / No change',
    help: 'Picks which flow the diagram plays. Each one starts from the same two coins and select, so you can compare where the flows split: at the stock check, or at the change check.'
  }));
  body.appendChild(tools);
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    cur = key;
    seq = k.sequence({ label: 'vending machine flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    var frames = [{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; }));
    player.set(frames);
  }
  load('exact');
});

/* ================= change-making ================= */
DSA.viz('p20-change', function (body, k) {
  var SYS = { inr: [10, 5, 2, 1], odd: [4, 3, 1] };
  var sys = 'inr', price = 14, paid = 20;
  var tubes = { inr: [0, 1, 3, 0], odd: [0, 3, 3] };
  var MAXT = 5;
  var svg = k.s('svg', { viewBox: '0 0 440 170', role: 'img', 'aria-label': 'coin tubes' });
  var res = k.h('div', { class: 'p20-res' });
  var vars = k.vars();
  var note = p20Note(k);
  function paidCoins() {
    // the customer's coins: largest first, as people usually pay
    var v = SYS[sys], left = paid, out = v.map(function () { return 0; });
    v.forEach(function (c, i) { out[i] = Math.floor(left / c); left -= out[i] * c; });
    return out;
  }
  function draw() {
    var v = SYS[sys], t = tubes[sys], pc = paidCoins(), n = v.length, w = 440 / n;
    svg.textContent = '';
    v.forEach(function (c, i) {
      var cx = w * (i + 0.5), g = k.s('g', { class: 'p20-tube-g', tabindex: 0, role: 'button', 'aria-label': '₹' + c + ' tube: ' + t[i] + ' coins. Tap to change.' });
      g.appendChild(k.s('rect', { class: 'p20-tube', x: cx - 26, y: 8, width: 52, height: 124, rx: 8 }));
      var stack = [];
      for (var a = 0; a < t[i]; a++) stack.push('');
      for (var b = 0; b < pc[i]; b++) stack.push('paid');
      stack.slice(0, 7).forEach(function (cls, j) {
        g.appendChild(k.s('rect', { class: 'p20-coin ' + cls, x: cx - 20, y: 116 - j * 16, width: 40, height: 13, rx: 6.5 }));
      });
      var txt = k.s('text', { class: 'p20-ct', x: cx, y: 152, 'text-anchor': 'middle' }); txt.textContent = '₹' + c + ' × ' + t[i];
      g.appendChild(txt);
      if (pc[i]) { var t2 = k.s('text', { class: 'p20-cl', x: cx, y: 167, 'text-anchor': 'middle' }); t2.textContent = '+' + pc[i] + ' paid'; g.appendChild(t2); }
      function bump() { t[i] = (t[i] + 1) % (MAXT + 1); update(); }
      g.addEventListener('click', bump);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); bump(); } });
      svg.appendChild(g);
    });
  }
  function chips(vals, state) {
    if (!vals.length) return '<span class="p20-chip">none</span>';
    return vals.map(function (c) { return '<span class="p20-chip s-' + state + '">₹' + c + '</span>'; }).join('');
  }
  function row(title, used, v, verdict, ok) {
    var coins = used ? p20Expand(v, used) : [];
    return '<div class="row s-' + (ok ? 'done' : 'bad') + '"><b class="h">' + title + '</b>' +
      (used ? chips(coins, ok ? 'done' : 'bad') + ' ' : '') + verdict + '</div>';
  }
  function update() {
    var v = SYS[sys], t = tubes[sys], pc = paidCoins(), due = paid - price;
    draw();
    var pool = t.map(function (n, i) { return n + pc[i]; });
    var html = '', say;
    vars.set({ price: '₹' + price, paid: '₹' + paid + ' (' + p20Coins(p20Expand(v, pc)) + ')', 'change due': due < 0 ? 'short by ₹' + (-due) : '₹' + due, 'coins on hand': '₹' + pool.reduce(function (s, n, i) { return s + n * v[i]; }, 0) });
    if (due < 0) {
      res.innerHTML = '<div class="row s-bad"><b class="h">No sale yet</b>The customer has paid ₹' + paid + ' for a ₹' + price + ' item. The machine shows "insert ₹' + (-due) + ' more" and stays in HasMoney.</div>';
      note.say('Raise <b>paid</b> above the price to see change being made.');
      return;
    }
    var paper = p20Greedy(due, v, v.map(function () { return 99; }));
    var g = p20Greedy(due, v, pool);
    var f = p20Fewest(due, v, pool);
    var nPaper = paper.reduce(function (a, b) { return a + b; }, 0);
    var nF = f.used ? f.used.reduce(function (a, b) { return a + b; }, 0) : 0;
    var nG = g ? g.reduce(function (a, b) { return a + b; }, 0) : 0;
    html += row('Greedy on paper (every tube full)', paper, v, nPaper + ' coin' + (nPaper === 1 ? '' : 's') + '. What you get if you forget the tubes can run out.', true);
    html += row('Greedy with the real tubes', g, v, g ? nG + ' coin' + (nG === 1 ? '' : 's') + '.' + (f.used && nG > nF ? ' Not the fewest.' : '') : 'Stuck: it took the big coins first and the rest cannot be made.', !!g && !(f.used && nG > nF));
    html += row('Fewest coins with the real tubes (bounded coin change)', f.used, v, f.used ? nF + ' coin' + (nF === 1 ? '' : 's') + '. The machine pays this.' : 'Impossible with these coins: the machine refunds the customer.', !!f.used);
    if (due <= 12) {
      html += '<div class="p20-sub">The table the fewest-coins method fills: <code>best[a]</code> = fewest coins for ₹a</div><div class="p20-dp">' +
        f.best.map(function (b, a) { return '<div' + (a === due ? ' class="s-path"' : '') + '><i>₹' + a + '</i>' + (b >= 1e9 ? '✗' : b) + '</div>'; }).join('') + '</div>';
    } else {
      html += '<div class="p20-sub">The fewest-coins table has ' + (due + 1) + ' cells here (₹0 to ₹' + due + '); lower the change to 12 or less to see it.</div>';
    }
    res.innerHTML = html;
    if (!f.used) say = 'The machine holds ₹' + pool.reduce(function (s, n, i) { return s + n * v[i]; }, 0) + ', far more than ₹' + due + ', yet no mix of these coins makes exactly ₹' + due + '. Enough money is not enough: the sale is refused and the coins go back.';
    else if (!g) say = 'Greedy grabbed a big coin first and then could not finish, while a mix without that coin works. With limited coins, greedy can fail even for ₹10/5/2/1, a coin system where it is always right on paper.';
    else if (nG > nF) say = 'Greedy finished but used ' + nG + ' coins where ' + nF + ' were enough. This coin system is not <b>canonical</b>: greedy is not always optimal for it, even with full tubes.';
    else say = 'Here greedy and the fewest-coins method agree. Tap a tube to empty or fill it, and watch when they stop agreeing.';
    note.say(say);
  }
  var sysSeg = k.seg([['inr', '₹10 5 2 1'], ['odd', 'Coins 4 3 1']], sys, function (x) {
    sys = x; if (x === 'odd') { price = 4; paid = 10; } else { price = 14; paid = 20; }
    sPrice.set(price); sPaid.set(paid); update();
  }, { name: 'Coin system', help: 'Switches between Indian coins (₹10, ₹5, ₹2, ₹1), for which greedy is always right when tubes are full, and a made-up set 4, 3, 1, for which greedy can use more coins than needed. Switching also loads an example price and payment.' });
  var sPrice = k.slider({ label: 'Price', min: 1, max: 30, value: price, fmt: function (x) { return '₹' + x; }, on: function (x) { price = x; update(); },
    help: 'Sets the item\'s price. The change due is paid minus price; it moves the results and the table below.' });
  var sPaid = k.slider({ label: 'Paid', min: 0, max: 40, value: paid, fmt: function (x) { return '₹' + x; }, on: function (x) { paid = x; update(); },
    help: 'Sets how much the customer put in. The coins are counted largest first and shown dashed on top of the tubes, because inserted coins can be paid back as change.' });
  k.explain('Tap a tube', 'Adds one coin to that tube; after ' + MAXT + ' it goes back to 0. Empty the small-coin tubes to see greedy get stuck, or every tube to see a refund.', null);
  body.appendChild(k.tools(sysSeg));
  body.appendChild(k.tools(sPrice, sPaid));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(res);
  body.appendChild(note);
  update();
});

/* ================= the machine itself ================= */
DSA.viz('p20-sim', function (body, k) {
  var SLOTS0 = [{ code: 'A1', name: 'Cola', price: 12, count: 3 }, { code: 'A2', name: 'Chips', price: 20, count: 1 }, { code: 'A3', name: 'Water', price: 10, count: 0 }];
  var V = [10, 5, 2, 1], TUBES0 = [0, 1, 1, 1];
  var m, dropTimer = null;
  function fresh() {
    m = { slots: SLOTS0.map(function (s) { return Object.assign({}, s); }), tubes: TUBES0.slice(), escrow: [], tray: [], pending: null };
  }
  fresh();
  function credit() { return m.escrow.reduce(function (a, b) { return a + b; }, 0); }
  function slot(code) { return m.slots.filter(function (s) { return s.code === code; })[0]; }
  function allEmpty() { return m.slots.every(function (s) { return s.count === 0; }); }
  function plan(code) {
    var s = slot(code), cr = credit();
    if (!s) return { ok: false, why: 'noslot' };
    if (s.count === 0) return { ok: false, why: 'soldout', s: s };
    if (cr < s.price) return { ok: false, why: 'short', s: s, more: s.price - cr };
    var due = cr - s.price, pool = m.tubes.slice();
    m.escrow.forEach(function (c) { pool[V.indexOf(c)]++; });
    var f = p20Fewest(due, V, pool);
    if (!f.used) return { ok: false, why: 'nochange', s: s, due: due };
    return { ok: true, s: s, due: due, used: f.used };
  }
  var sm = k.stateMachine({
    label: 'vending machine states',
    states: [
      { id: 'idle', name: 'Idle', x: 80, y: 55, initial: true },
      { id: 'has', name: 'HasMoney', x: 345, y: 55 },
      { id: 'disp', name: 'Dispensing', x: 345, y: 290 },
      { id: 'oos', name: 'OutOfService', x: 110, y: 410 }
    ],
    transitions: [
      { from: 'idle', to: 'has', event: 'coin' },
      { from: 'has', to: 'has', event: 'coin', side: 'top' },
      { from: 'has', to: 'idle', event: 'refund' },
      { from: 'has', to: 'disp', event: 'select', guard: function (p) { return !!(p && p.ok); }, guardText: 'can sell' },
      { from: 'disp', to: 'idle', event: 'dropped', guard: function () { return !allEmpty(); }, guardText: 'stock' },
      { from: 'disp', to: 'oos', event: 'dropped', guard: function () { return allEmpty(); }, guardText: 'empty' },
      { from: 'idle', to: 'oos', event: 'open' },
      { from: 'oos', to: 'idle', event: 'close' }
    ]
  });
  var vars = k.vars();
  var note = p20Note(k);
  function stName() { return sm.name(sm.current()); }
  function upd() {
    if (m.tray.length > 4) m.tray = m.tray.slice(-4);
    vars.set({
      state: stName(),
      credit: '₹' + credit(),
      escrow: p20Coins(m.escrow),
      tubes: V.map(function (c, i) { return '₹' + c + '×' + m.tubes[i]; }).join(' '),
      tray: m.tray.length ? m.tray.join(' · ') : 'empty'
    });
    [].forEach.call(slotRow.children, function (b, i) {
      var s = m.slots[i];
      b.innerHTML = s.code + ' ' + s.name + '<span>₹' + s.price + ' · ' + (s.count ? s.count + ' left' : 'sold out') + '</span>';
      b.classList.toggle('empty', s.count === 0);
    });
    doorBtn.textContent = sm.current() === 'oos' ? 'Restock and close' : 'Open door';
  }
  function legal() {
    var L = { coin: 'coins', refund: 'cancel', select: 'select', dropped: 'none (wait for the drop)', open: 'open door', close: 'restock and close' };
    var l = sm.legal().filter(function (e, i, a) { return a.indexOf(e) === i; }).map(function (e) { return L[e]; });
    return ' Allowed now: ' + l.join(', ') + '.';
  }
  function stopDrop() { if (dropTimer) { clearTimeout(dropTimer); dropTimer = null; } }
  function coin(c) {
    var from = stName(), r = sm.fire('coin');
    if (!r.ok) { m.tray.push('₹' + c + ' (refused)'); upd(); note.say('<b>Refused.</b> No "coin" arrow from ' + from + ', so the coin drops straight into the return tray. ' + (from === 'Dispensing' ? 'The motor is running; a coin now would belong to no sale.' : 'The door is open or the machine is empty.') + legal()); return; }
    if (from === 'Idle') m.tray = [];   // a new customer: the last one took their things
    m.escrow.push(c); upd();
    note.say('<b>₹' + c + ' in.</b> ' + from + ' → <b>HasMoney</b>. The coin waits in the escrow; credit is ₹' + credit() + '.' + legal());
  }
  function select(code) {
    var from = stName();
    if (sm.current() !== 'has') {
      sm.fire('select');
      note.say('<b>Refused.</b> No "select" arrow from ' + from + (from === 'Idle' ? ': no money has been put in, so the machine shows the price of ' + code + ' and does nothing.' : '.') + legal());
      return;
    }
    var p = plan(code), r = sm.fire('select', p);
    if (r.ok) {
      m.escrow.forEach(function (c) { m.tubes[V.indexOf(c)]++; });
      m.escrow = [];
      p.used.forEach(function (n, i) { m.tubes[i] -= n; });
      p.s.count--;
      m.pending = p.s.name;
      var back = p20Expand(V, p.used);
      if (back.length) m.tray.push('change ' + p20Coins(back));
      upd();
      note.say('<b>Sold ' + p.s.name + ' for ₹' + p.s.price + '.</b> HasMoney → <b>Dispensing</b>. The escrow went into the tubes and ₹' + p.due + ' came back as ' + p20Coins(back) + '. Try a coin while the motor turns.');
      stopDrop();
      dropTimer = setTimeout(function () {
        dropTimer = null;
        var r2 = sm.fire('dropped');
        if (r2.ok) {
          m.tray.unshift(p.s.name);
          upd();
          note.say('<b>' + p.s.name + ' dropped.</b> Dispensing → <b>' + stName() + '</b>' + (sm.current() === 'oos' ? ', because every slot is now empty. Open the door to restock.' : '.') + legal());
        }
      }, k.reduced ? 300 : 1300);
      return;
    }
    if (p.why === 'nochange') {
      var back2 = m.escrow.slice();
      m.escrow = [];
      sm.fire('refund');
      m.tray.push(p20Coins(back2) + ' (refund)');
      upd();
      note.say('<b>Cannot make ₹' + p.due + ' change.</b> The guard [can sell] is false, so there is no sale. The machine refunds the escrow and goes back to <b>Idle</b>. The tubes hold ' + V.map(function (c, i) { return m.tubes[i] ? '₹' + c + '×' + m.tubes[i] : null; }).filter(Boolean).join(', ') + '; exact money still works.');
      return;
    }
    upd();
    var why = p.why === 'soldout' ? code + ' is sold out. The credit stays, so pick another slot or cancel.' :
      p.why === 'short' ? p.s.name + ' costs ₹' + p.s.price + '; insert ₹' + p.more + ' more.' : 'There is no slot ' + code + '.';
    note.say('<b>Refused by the guard [can sell].</b> ' + why + ' The machine stays in HasMoney.' + legal());
  }
  function refund(reason) {
    var from = stName();
    if (sm.current() !== 'has') {
      sm.fire('refund');
      note.say('<b>Refused.</b> ' + (reason === 'timeout' ? 'The timer only acts in HasMoney; in ' + from + ' there is no money to give back.' : 'Nothing to cancel in ' + from + (from === 'Dispensing' ? ': the sale is already made.' : '.')) + legal());
      return;
    }
    var back = m.escrow.slice();
    m.escrow = [];
    sm.fire('refund');
    m.tray.push(p20Coins(back) + ' (refund)');
    upd();
    note.say('<b>' + (reason === 'timeout' ? '30 seconds with no button pressed.' : 'Cancelled.') + '</b> HasMoney → <b>Idle</b>. The escrow coins come back exactly as they went in: ' + p20Coins(back) + '. No change-making is needed for a refund.');
  }
  function door() {
    var from = stName();
    if (sm.current() === 'oos') {
      m.slots.forEach(function (s) { s.count = 3; });
      m.tubes = m.tubes.map(function (n, i) { return i === 0 ? n : Math.max(n, 2); });
      sm.fire('close');
      upd();
      note.say('<b>Restocked and closed.</b> Every slot now holds 3, and the ₹5, ₹2 and ₹1 tubes hold at least 2 coins each. OutOfService → <b>Idle</b>.' + legal());
      return;
    }
    var r = sm.fire('open');
    if (!r.ok) { note.say('<b>Refused.</b> No "open" arrow from ' + from + (from === 'HasMoney' ? ': a customer has money in the machine. Cancel first.' : ': a sale is being finished.') + legal()); return; }
    upd();
    note.say('<b>Door open.</b> Idle → <b>OutOfService</b>. Coins are refused while the operator restocks.' + legal());
  }
  var coinRow = k.tools(), slotRow = k.h('div', { class: 'p20-slots' }), actRow = k.tools();
  V.slice().reverse().forEach(function (c) { coinRow.appendChild(k.button('₹' + c, function () { coin(c); })); });
  m.slots.forEach(function (s) { slotRow.appendChild(k.h('button', { type: 'button', onclick: function () { select(s.code); } })); });
  var doorBtn = k.button('Open door', door);
  actRow.appendChild(k.button('Cancel', function () { refund('cancel'); }));
  actRow.appendChild(k.button('Wait 30 s', function () { refund('timeout'); }));
  actRow.appendChild(doorBtn);
  actRow.appendChild(k.button('Reset', function () { stopDrop(); fresh(); sm.reset(); upd(); note.say(START); }));
  k.explain('₹1 / ₹2 / ₹5 / ₹10', 'Inserts that coin. In Idle or HasMoney it goes into the escrow and the credit grows; in Dispensing or OutOfService the machine refuses it and the coin drops back into the tray.', coinRow);
  k.explain('Slot buttons', 'Selects that slot. In HasMoney the machine checks stock, credit and change in that order: it sells, or it refuses and says why. Cola is ₹12 and the ₹5, ₹2 and ₹1 tubes start with one coin each, so the second ₹20 cola cannot get its change.', slotRow);
  k.explain('Cancel / Wait 30 s / Open door', 'Cancel and the 30-second timeout both refund the escrow from HasMoney. Open door takes an Idle machine out of service; in OutOfService the same button restocks every slot, tops up the small-coin tubes and closes. Reset starts over.', actRow);
  var START = 'The machine is <b>Idle</b>. Insert coins, then press a slot. Things to try: buy a cola with ₹10 + ₹10 twice; select before paying; drop a coin while it dispenses; buy everything.';
  body.appendChild(k.h('div', { class: 'p20-sub', text: 'Coins' }));
  body.appendChild(coinRow);
  body.appendChild(k.h('div', { class: 'p20-sub', text: 'Slots' }));
  body.appendChild(slotRow);
  body.appendChild(actRow);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused']]));
  upd();
  note.say(START);
});

/* ================= the race ================= */
DSA.viz('p20-race', function (body, k) {
  var ACT = [{ id: 'p', name: 'Panel thread' }, { id: 'm', name: 'VendingMachine', short: 'Machine' }, { id: 'r', name: 'Remote thread' }];
  var RUNS = {
    none: [
      { from: 'p', to: 'm', text: 'select(A1)', rev: 0, cash: 0, note: 'The panel thread starts a sale: ₹20 is in the escrow, Cola costs ₹12. There is no lock, so nothing stops another thread from changing the slot meanwhile.' },
      { from: 'm', to: 'm', text: 'price ₹12, due ₹8', kind: 'self', rev: 0, cash: 0, note: 'First read of the price: ₹12. Credit ₹20 is enough, and the change due is worked out as ₹8.' },
      { from: 'r', to: 'm', text: 'setPrice(A1, ₹15)', rev: 0, cash: 0, note: 'The remote thread receives a new price from the fleet server and writes it at once. The sale is halfway through.' },
      { from: 'm', to: 'r', text: 'ok', kind: 'return', rev: 0, cash: 0, note: 'The price is now ₹15.' },
      { from: 'm', to: 'm', text: 'pay ₹8 change', kind: 'self', rev: 0, cash: 12, note: 'The sale goes on with its old number: ₹20 in, ₹8 out. The cash box gained ₹12.' },
      { from: 'm', to: 'm', text: 'revenue += price', kind: 'self', rev: 15, cash: 12, note: 'Second read of the price, for the sales record: it is ₹15 now. The books say ₹15 was earned, the cash box has ₹12 more. A snapshot taken now does not add up.' },
      { from: 'm', to: 'p', text: 'Cola, ₹8 back', kind: 'return', rev: 15, cash: 12, note: 'The customer is fine; the accounts are wrong by ₹3. Two reads of one value with a writer in between is a <b>check-then-act</b> race (page 11).' }
    ],
    lock: [
      { from: 'p', to: 'm', text: 'select(A1)', rev: 0, cash: 0, note: 'The panel thread calls the synchronized select, so it takes the machine\'s lock first.' },
      { from: 'm', to: 'm', text: 'price ₹12, due ₹8', kind: 'self', rev: 0, cash: 0, note: 'It reads the price, ₹12, and works out ₹8 change, holding the lock.' },
      { from: 'r', to: 'm', text: 'setPrice(A1, ₹15)', rev: 0, cash: 0, note: 'The remote thread calls the synchronized setPrice. The lock is taken, so this thread waits. Nothing changes yet.' },
      { from: 'm', to: 'm', text: 'pay ₹8, revenue ₹12', kind: 'self', rev: 12, cash: 12, note: 'The sale finishes with the one price it saw: ₹8 change, ₹12 revenue. Cash and books agree.' },
      { from: 'm', to: 'p', text: 'Cola, ₹8 back', kind: 'return', rev: 12, cash: 12, note: 'select returns and releases the lock.' },
      { from: 'm', to: 'm', text: 'price = ₹15', kind: 'self', rev: 12, cash: 12, note: 'Now the waiting setPrice runs. The next customer pays ₹15.' },
      { from: 'm', to: 'r', text: 'ok', kind: 'return', rev: 12, cash: 12, note: 'Every snapshot taken under the same lock sees either all of a sale or none of it, so cash and books always agree.' }
    ]
  };
  var holder = k.h('div'), seq, vars = k.vars(), msgs;
  body.appendChild(k.tools(k.seg([['none', 'No lock'], ['lock', 'One lock']], 'none', function (v) { load(v); }, {
    name: 'No lock / One lock',
    help: 'Plays the same two calls with and without the machine\'s lock. Without it the remote price change lands between the two reads of the price; with it the remote thread waits until the sale is finished.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var x = f.i < 0 ? { rev: 0, cash: 0 } : msgs[f.i];
    vars.set({ 'cash box gained': '₹' + x.cash, 'revenue booked': '₹' + x.rev, 'books add up': x.rev === x.cash ? 'yes' : 'no, off by ₹' + (x.rev - x.cash) });
  } });
  function load(key) {
    msgs = RUNS[key];
    seq = k.sequence({ label: 'price change during a sale', actors: ACT, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: key === 'none' ? 'Two threads share one slot: the panel sells a ₹12 cola for ₹20 while the remote link changes the price to ₹15. No lock.' : 'The same two calls, now each inside the machine\'s lock (synchronized methods in Java, one threading.Lock in Python).' }]
      .concat(msgs.map(function (mm, i) { return { i: i, note: mm.note }; })));
  }
  load('none');
});
