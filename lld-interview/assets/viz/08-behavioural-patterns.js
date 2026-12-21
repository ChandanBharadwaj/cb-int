/* Widgets for pages/08-behavioural-patterns.html
   p08-uml-strategy    strategy structure (checkout, registry, rules); tap a class for its role
   p08-uml-observer    observer structure (order service, event bus, listeners); tap a class
   p08-seq-observer    one OrderPlaced event delivered to three listeners, played message by message
   p08-observer        sync vs async delivery on a timeline: subscribe listeners, make SMS slow or
                       failing, publish, and see how long the publisher waits and who runs
   p08-uml-state       state structure (order and its state classes); tap a class
   p08-svs             strategy vs state: the caller picks a discount rule; an order's own state
                       picks the next state when events arrive
   p08-uml-command     command structure (history, commands, document); tap a class
   p08-undo            an editor with visible undo and redo stacks; command mode or memento mode
   p08-uml-chain       chain structure (filter chain, filters); tap a class
   p08-chain           one request through Auth, RateLimit, Validate and the controller as a
                       sequence diagram; pick the request, or make Validate forget chain.next()
   p08-uml-template    template method structure; tap a class
   p08-uml-iterator    iterator structure; tap a class
   p08-failfast        an ArrayList iterator: next(), list.remove, it.remove; watch modCount and
                       ConcurrentModificationException; or a copy-on-write list's snapshot
   p08-uml-mediator    mediator structure; tap a class
   p08-seq-mediator    picking COD in the payment picker, routed through the form
   p08-links           how many links n parts need: every pair, or one hub
   p08-uml-memento     memento structure; tap a class
   p08-uml-visitor     visitor structure; tap a class
   p08-seq-visitor     double dispatch: accept, then visitFolder / visitFile
   p08-expr            the expression problem: add an operation or a type to three designs and see
                       which classes change
   p08-quiz            which behavioural pattern? scenario quiz
   Classes, names and results match code/08-behavioural-patterns/*.java and
   code-py/08-behavioural-patterns/*.py. */

(function () {
  if (document.getElementById('p08-style')) return;
  var st = document.createElement('style');
  st.id = 'p08-style';
  st.textContent =
    '.p08-toggles .viz-btn.on{background:var(--v-active);color:var(--v-active-ink);border-color:var(--v-active)}' +
    '.p08-box{margin-top:8px;border-radius:10px;background:var(--bg-inset);padding:6px 10px;font:500 .86rem/1.5 var(--mono);min-height:1.6em;overflow-wrap:anywhere}' +
    '.p08-box b.h{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block}' +
    '.p08-card{border:1.5px solid var(--border);border-radius:10px;padding:8px 12px;background:var(--bg-card);margin-top:10px}' +
    '.p08-card h5{margin:0 0 4px;font:700 .76rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    /* undo widget */
    '.p08-doc{font:600 1.05rem/1.4 var(--mono);padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg-card);min-height:1.5em;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.p08-doc i{display:inline-block;width:2px;height:1.1em;background:var(--accent);vertical-align:text-bottom;margin-left:1px}' +
    '.p08-stacks{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}' +
    '.p08-stack{border:1.5px dashed var(--border);border-radius:10px;padding:6px;min-height:150px;display:flex;flex-direction:column;gap:5px}' +
    '.p08-stack h5{margin:0 0 2px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);text-align:center}' +
    '.p08-stack .it{border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 16%,var(--bg-card));border-radius:8px;padding:4px 8px;font:500 .82rem/1.35 var(--mono);overflow-wrap:anywhere}' +
    '.p08-stack .it.top{border-width:2.4px}' +
    '.p08-stack .empty{color:var(--text-soft);font:italic .85rem var(--sans);text-align:center;margin-top:8px}' +
    '@media (prefers-reduced-motion:no-preference){.p08-stack .it.new{animation:p08pop .35s ease-out}}' +
    '@keyframes p08pop{from{transform:translateY(-8px);opacity:0}to{transform:none;opacity:1}}' +
    /* observer timeline */
    '.p08-lane text{fill:var(--text);font:600 13px var(--sans);dominant-baseline:central}' +
    '.p08-lane text.t{font:600 12px var(--mono);fill:var(--v-active-ink)}' +
    '.p08-lane line{stroke:var(--border);stroke-width:1}' +
    '.p08-bar{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.2}' +
    '.p08-axis{stroke:var(--text-soft);stroke-width:1}' +
    '.p08-tick{fill:var(--text-soft);font:500 12px var(--mono);text-anchor:middle}' +
    '.p08-now{stroke:var(--accent);stroke-width:2;stroke-dasharray:4 3}' +
    '.p08-mark{fill:var(--text);font:700 12px var(--sans);text-anchor:middle}' +
    /* quiz */
    '.p08-scn{margin-top:10px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg-inset);font-size:.98rem;line-height:1.5}' +
    '.p08-scn b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block;margin-bottom:2px}' +
    '.p08-ans .viz-btn.s-done{background:var(--v-done);color:var(--v-done-ink);border-color:var(--v-done)}' +
    '.p08-ans .viz-btn.s-bad{background:var(--v-bad);color:var(--v-bad-ink);border-color:var(--v-bad)}';
  document.head.appendChild(st);
})();

function p08Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ---------- structure diagrams: tap a class for its role ---------- */
function p08Uml(id, spec) {
  DSA.viz(id, function (body, k) {
    var note = p08Note(k);
    var cd = k.classDiagram({ label: spec.label, classes: spec.classes, relations: spec.relations, maxBox: spec.maxBox || 200 });
    cd.onClass(function (cid) {
      var r = spec.roles[cid];
      if (!r) return;
      var s = {};
      (r.with || []).forEach(function (x) { s[x] = 'done'; });
      s[cid] = 'active';
      cd.set(s);
      note.say('<b>' + r.t + '.</b> ' + r.d);
    });
    k.explain('Tap a class', 'Selects that box (purple) and names the part it plays in the pattern, using the usual role name and the class from this page\'s code. Green boxes are the ones it works with directly. On a phone the boxes show names only; the caption carries the members that matter.');
    body.appendChild(k.stage(cd.el));
    body.appendChild(k.legend([['active', 'selected'], ['done', 'works with it']]));
    body.appendChild(note);
    note.say(spec.intro);
  });
}

p08Uml('p08-uml-strategy', {
  label: 'strategy structure',
  classes: [
    { id: 'C', name: 'Checkout', fields: ['- registry'], methods: ['+ total(sub, code)'], x: 110, y: 45 },
    { id: 'G', name: 'DiscountRegistry', fields: ['- rules: Map'], methods: ['+ register(code, r)', '+ find(code)'], x: 320, y: 55 },
    { id: 'I', name: 'DiscountRule', kind: 'interface', methods: ['+ discount(sub): long'], x: 220, y: 195 },
    { id: 'F', name: 'FlatOff', kind: 'record', x: 80, y: 320 },
    { id: 'P', name: 'PercentOff', kind: 'record', x: 220, y: 320 },
    { id: 'L', name: 'lambda s -> 0', x: 365, y: 320 }
  ],
  relations: [
    { from: 'C', to: 'G', type: 'dependency', label: 'find' },
    { from: 'G', to: 'I', type: 'aggregation', toMult: '0..*' },
    { from: 'F', to: 'I', type: 'implements' }, { from: 'P', to: 'I', type: 'implements' }, { from: 'L', to: 'I', type: 'implements' }
  ],
  intro: '<code>Checkout</code> asks the registry for the rule named by the code and calls <code>discount(subtotal)</code>. It never sees which rule it got. Tap a class to see its role.',
  roles: {
    C: { t: 'Context', d: '<code>Checkout</code> uses a strategy but holds no discount logic: <code>registry.find(code).discount(subtotal)</code>, then it keeps the total from going below zero. A new discount never edits it.', with: ['G', 'I'] },
    G: { t: 'Registry (a map of strategies)', d: '<code>DiscountRegistry</code> maps a code such as "FESTIVE" to a rule. It replaces the <code>switch</code>: adding a discount is one <code>register(code, rule)</code> call, usually at start-up or from configuration.', with: ['C', 'I'] },
    I: { t: 'Strategy', d: '<code>DiscountRule</code> is the interface every way of computing a discount implements. It has one method, so in Java it is a functional interface and a lambda fits it.', with: ['F', 'P', 'L', 'G'] },
    F: { t: 'Concrete strategy', d: '<code>FlatOff(10_000)</code> takes ₹100 off, never more than the subtotal.', with: ['I'] },
    P: { t: 'Concrete strategy', d: '<code>PercentOff(15, 30_000)</code> takes 15% off, capped at ₹300. Its data (percent, cap) lives in the strategy, not in <code>Checkout</code>.', with: ['I'] },
    L: { t: 'A lambda as a strategy', d: '<code>subtotal -&gt; 0</code> is the rule for "NONE". A rule with no data and one line does not need a named class.', with: ['I'] }
  }
});

p08Uml('p08-uml-observer', {
  label: 'observer structure',
  classes: [
    { id: 'S', name: 'OrderService', methods: ['+ place(id, total)'], x: 105, y: 45 },
    { id: 'B', name: 'EventBus', fields: ['- listeners: List'], methods: ['+ subscribe(l)', '+ publish(e)'], x: 330, y: 55 },
    { id: 'E', name: 'OrderPlaced', kind: 'record', fields: ['orderId', 'totalPaise'], x: 105, y: 195 },
    { id: 'L', name: 'Listener', kind: 'interface', methods: ['+ accept(e)'], x: 330, y: 195 },
    { id: 'M', name: 'EmailSender', x: 95, y: 330 },
    { id: 'P', name: 'Loyalty', x: 235, y: 330 },
    { id: 'O', name: 'OrderScreen', x: 365, y: 330 }
  ],
  relations: [
    { from: 'S', to: 'B', type: 'dependency', label: 'publish' },
    { from: 'B', to: 'L', type: 'aggregation', toMult: '0..*' },
    { from: 'L', to: 'E', type: 'dependency', label: 'gets' },
    { from: 'M', to: 'L', type: 'implements' }, { from: 'P', to: 'L', type: 'implements' }, { from: 'O', to: 'L', type: 'implements' }
  ],
  maxBox: 170,
  intro: 'The publisher, <code>OrderService</code>, knows only the bus. The bus holds a list of listeners it knows only by their interface. Tap a class.',
  roles: {
    S: { t: 'Publisher (the code where things happen)', d: '<code>OrderService.place</code> saves the order and calls <code>bus.publish(new OrderPlaced(id, total))</code>. It does not know that email, loyalty or a screen exist.', with: ['B', 'E'] },
    B: { t: 'Subject', d: '<code>EventBus</code> keeps the list of listeners. <code>subscribe</code> adds one and returns a handle to remove it; <code>publish</code> calls each listener. In the book the publisher and the subject are often one class; a separate bus lets many publishers share it.', with: ['S', 'L'] },
    E: { t: 'Event', d: '<code>OrderPlaced</code> is an immutable record of what happened, named in the past tense. Here it carries the data the listeners need: the push model.', with: ['L', 'S'] },
    L: { t: 'Observer', d: 'The listener interface has one method. In the Java code it is <code>Consumer&lt;OrderPlaced&gt;</code>, so a lambda can listen.', with: ['B', 'M', 'P', 'O', 'E'] },
    M: { t: 'Concrete observer', d: 'Sends the thank-you email. Adding SMS later is one more class like this one and one <code>subscribe</code> call; <code>OrderService</code> is not edited.', with: ['L'] },
    P: { t: 'Concrete observer', d: 'Adds loyalty points: one point per ₹100.', with: ['L'] },
    O: { t: 'Concrete observer with a lifetime', d: '<code>OrderScreen</code> subscribes when it opens. If it closes without unsubscribing, the bus still holds it: the memory leak the page shows below.', with: ['L'] }
  }
});

DSA.viz('p08-seq-observer', function (body, k) {
  k.sequencePlayer({
    label: 'one event, three listeners',
    actors: [{ id: 's', name: 'OrderService' }, { id: 'b', name: 'EventBus' }, { id: 'e', name: 'Email' }, { id: 'p', name: 'Points' }, { id: 'm', name: 'SMS' }],
    messages: [
      { from: 's', to: 'b', text: 'publish(e)', note: '<b>OrderService</b> has saved order O-3 and calls <code>publish(new OrderPlaced("O-3", 120000))</code>. It waits, because this bus is synchronous.' },
      { from: 'b', to: 'e', text: 'accept(e)', note: 'The bus walks its list in the order listeners subscribed. First <b>Email</b>, on the same thread.' },
      { from: 'e', to: 'b', kind: 'return', text: 'done', note: '<b>Email</b> returns. Only now can the bus move on.' },
      { from: 'b', to: 'p', text: 'accept(e)', note: '<b>Points</b> gets the same event object and adds 12 points (one per ₹100 of ₹1200).' },
      { from: 'p', to: 'b', kind: 'return', text: 'done', note: '<b>Points</b> returns.' },
      { from: 'b', to: 'm', text: 'accept(e)', note: '<b>SMS</b> subscribed last, so it runs last. If it were slow, the customer would wait for it; if it threw, the exception would travel back to <b>OrderService</b>.' },
      { from: 'm', to: 'b', kind: 'return', text: 'done', note: '<b>SMS</b> returns.' },
      { from: 'b', to: 's', kind: 'return', text: 'publish returns', note: 'Only after all three listeners finish does <code>publish</code> return to <b>OrderService</b>. The service named none of them.' }
    ]
  }, { intro: 'Press Play to follow one <code>OrderPlaced</code> event through a synchronous bus with three listeners.' });
});

p08Uml('p08-uml-state', {
  label: 'state structure',
  classes: [
    { id: 'O', name: 'Order', fields: ['- state: OrderState'], methods: ['+ pay()', '+ ship(trk)', '+ cancel()'], x: 110, y: 55 },
    { id: 'I', name: 'OrderState', kind: 'interface', methods: ['+ pay(o): OrderState', '+ cancel(o): OrderState'], x: 320, y: 55 },
    { id: 'A', name: 'Placed', x: 60, y: 215 },
    { id: 'B', name: 'Paid', x: 170, y: 215 },
    { id: 'C', name: 'Shipped', fields: ['- tracking'], x: 280, y: 215 },
    { id: 'D', name: 'Cancelled', kind: 'record', x: 390, y: 215 }
  ],
  relations: [
    { from: 'O', to: 'I', type: 'association', directed: true, label: 'state' },
    { from: 'A', to: 'I', type: 'implements' }, { from: 'B', to: 'I', type: 'implements' },
    { from: 'C', to: 'I', type: 'implements' }, { from: 'D', to: 'I', type: 'implements' }
  ],
  maxBox: 170,
  intro: '<code>Order</code> holds one <code>OrderState</code> and hands every call to it: <code>state = state.pay(this)</code>. Each state class allows some moves and refuses the rest. (<code>Delivered</code> is left out to save space.) Tap a class.',
  roles: {
    O: { t: 'Context', d: '<code>Order</code> holds the current state and the data every state needs (the total, the history). Each public method is one line: ask the state, keep the state it returns.', with: ['I'] },
    I: { t: 'State', d: '<code>OrderState</code> has one method per event. Its default versions throw <code>IllegalStateException("cannot ship when Placed")</code>, so a state overrides only the moves it allows.', with: ['O', 'A', 'B', 'C', 'D'] },
    A: { t: 'Concrete state', d: '<code>Placed</code> allows <code>pay</code> (it charges and returns <code>new Paid()</code>) and <code>cancel</code> (no refund needed).', with: ['I'] },
    B: { t: 'Concrete state', d: '<code>Paid</code> allows <code>ship</code> and <code>cancel</code>. Its <code>cancel</code> refunds the customer, which <code>Placed</code>\'s does not: same event, different behaviour.', with: ['I'] },
    C: { t: 'Concrete state with its own data', d: '<code>Shipped</code> holds the tracking id; no other state has one. That is the case where state classes beat an enum. It allows only <code>deliver</code>.', with: ['I'] },
    D: { t: 'Final state', d: '<code>Cancelled</code> allows nothing: every method keeps the default that throws. It records whether a refund was made.', with: ['I'] }
  }
});

/* ---------- strategy vs state ---------- */
DSA.viz('p08-svs', function (body, k) {
  var RULES = {
    FLAT100: { d: function (s) { return Math.min(10000, s); }, java: 'new FlatOff(10_000)' },
    PCT10: { d: function (s) { return Math.floor(s * 10 / 100); }, java: 'new PercentOff(10, ∞)' },
    FESTIVE: { d: function (s) { return Math.min(Math.floor(s * 15 / 100), 30000); }, java: 'new PercentOff(15, 30_000)' }
  };
  var sub = 250000, code = 'FLAT100';
  function rs(p) { return '₹' + (p / 100).toLocaleString('en-IN'); }
  var left = k.h('div', { class: 'p08-card' }), right = k.h('div', { class: 'p08-card' });
  var lNote = p08Note(k), lVars = k.vars();
  var seg = k.seg([['FLAT100', 'FLAT100'], ['PCT10', 'PCT10'], ['FESTIVE', 'FESTIVE']], code, function (v) { code = v; drawLeft(true); }, {
    name: 'Discount code (strategy)',
    help: 'You are the caller here: you pick which rule <code>Checkout</code> uses for a ₹2,500 cart. The total changes at once, and <code>Checkout</code> itself never switches to another rule on its own. That is a strategy: chosen from outside, and it does not know the other rules exist.'
  });
  function drawLeft(changed) {
    var r = RULES[code], d = r.d(sub);
    lVars.set({ 'chosen by': 'the caller', rule: code, total: rs(sub - d) });
    lNote.say((changed ? 'You swapped the rule. ' : '') + '<code>checkout.total(250000, "' + code + '")</code> runs <code>' + k.esc(r.java) + '</code>: ' + rs(sub) + ' − ' + rs(d) + ' = <b>' + rs(sub - d) + '</b>. Call it again with the same code and you get the same rule: a strategy never replaces itself.');
  }
  left.appendChild(k.h('h5', { text: 'Strategy: the caller picks the behaviour' }));
  left.appendChild(k.tools(seg));
  left.appendChild(lVars.el);
  left.appendChild(lNote);

  var sm = k.stateMachine({
    label: 'order states',
    states: [
      { id: 'placed', name: 'Placed', x: 70, y: 50, initial: true },
      { id: 'paid', name: 'Paid', x: 220, y: 50 },
      { id: 'shipped', name: 'Shipped', x: 370, y: 50 },
      { id: 'cancelled', name: 'Cancelled', x: 145, y: 175, final: true },
      { id: 'delivered', name: 'Delivered', x: 370, y: 175, final: true }
    ],
    transitions: [
      { from: 'placed', to: 'paid', event: 'pay', note: '<code>Placed.pay</code> charged the card and returned <code>new Paid()</code>. The order replaced its own state.' },
      { from: 'paid', to: 'shipped', event: 'ship', note: '<code>Paid.ship</code> returned <code>new Shipped("TRK-7")</code>.' },
      { from: 'shipped', to: 'delivered', event: 'deliver', note: '<code>Shipped.deliver</code> returned <code>new Delivered()</code>, which allows nothing more.' },
      { from: 'placed', to: 'cancelled', event: 'cancel', note: '<code>Placed.cancel</code>: nothing was charged, so no refund.' },
      { from: 'paid', to: 'cancelled', event: 'cancel', note: '<code>Paid.cancel</code> refunded the customer first. Same event as from Placed, different behaviour.' }
    ]
  });
  var sVars = k.vars();
  var btns = k.stateButtons(sm, [['pay', 'pay()'], ['ship', 'ship()'], ['deliver', 'deliver()'], ['cancel', 'cancel()']], {
    name: 'Order events (state)',
    help: 'Sends that call to the <code>Order</code>. You choose the <em>event</em>, but the order\'s current state decides what happens and which state comes next. Try <b>cancel()</b> in Placed, in Paid and in Shipped: the same call cancels without a refund, refunds first, or is refused. Reset starts a new order.'
  });
  function drawRight() { sVars.set({ 'chosen by': 'the current state', state: sm.name(sm.current()) }); }
  sm.on(drawRight);
  right.appendChild(k.h('h5', { text: 'State: the object picks its next behaviour' }));
  right.appendChild(btns.row);
  right.appendChild(k.stage(sm.el));
  right.appendChild(sVars.el);
  right.appendChild(btns.note);
  body.appendChild(left);
  body.appendChild(right);
  drawLeft(false);
  drawRight();
});

/* ---------- observer: synchronous vs asynchronous delivery on a timeline ---------- */
DSA.viz('p08-observer', function (body, k) {
  var L = [{ id: 'email', name: 'Email', dur: 200 }, { id: 'sms', name: 'SMS', dur: 200 }, { id: 'points', name: 'Points', dur: 100 }];
  var SAVE = 100, TMAX = 2000, X0 = 92, X1 = 428;
  var mode = 'sync', smsMode = 'slow', subs = { email: true, sms: true, points: true };
  var plan = null, now = 0, loop = null;
  function x(t) { return X0 + (X1 - X0) * Math.min(t, TMAX) / TMAX; }
  function dur(l) { return l.id === 'sms' ? (smsMode === 'slow' ? 1500 : smsMode === 'fails' ? 150 : 200) : l.dur; }

  /* work out who runs when, the way each bus would */
  function schedule() {
    var p = { bars: {}, ret: 0, threw: false, skipped: {}, end: SAVE };
    var t = SAVE, i = 0, stop = false;
    L.forEach(function (l) {
      if (!subs[l.id]) return;
      if (mode === 'sync') {
        if (stop) { p.skipped[l.id] = true; return; }
        var bad = l.id === 'sms' && smsMode === 'fails';
        p.bars[l.id] = { s: t, e: t + dur(l), bad: bad };
        t += dur(l);
        if (bad) { stop = true; p.threw = true; }
      } else {
        var s0 = SAVE + 8 + 6 * i++;
        p.bars[l.id] = { s: s0, e: s0 + dur(l), bad: l.id === 'sms' && smsMode === 'fails' };
      }
    });
    p.ret = mode === 'sync' ? t : SAVE + 10;
    p.end = Math.max(p.ret, Math.max.apply(null, Object.keys(p.bars).map(function (id) { return p.bars[id].e; }).concat([0])));
    return p;
  }

  var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'timeline of one publish' });
  var stage = k.stage(svg), vars = k.vars({ flash: false }), note = p08Note(k);
  function draw() {
    svg.textContent = '';
    var lanes = [{ id: 'pub', name: 'Publisher' }].concat(L), LH = 44, top = 30;
    lanes.forEach(function (ln, r) {
      var y = top + r * LH;
      var g = k.s('g', { class: 'p08-lane' });
      g.appendChild(k.s('text', { x: 4, y: y + 11, text: ln.name }));
      g.appendChild(k.s('line', { x1: X0, x2: X1, y1: y + 24, y2: y + 24 }));
      svg.appendChild(g);
      if (ln.id === 'pub') {
        bar(0, SAVE, y, 'done', 'save');
        var blockEnd = plan.ret;
        bar(SAVE, blockEnd, y, plan.threw ? 'bad' : 'compare', mode === 'sync' ? 'in publish()' : '');
        return;
      }
      if (!subs[ln.id]) { svg.appendChild(k.s('text', { x: X0 + 4, y: y + 11, class: 'p08-tick', 'text-anchor': 'start', style: 'text-anchor:start', text: 'not subscribed' })); return; }
      if (plan.skipped[ln.id]) { if (now >= plan.ret) svg.appendChild(k.s('text', { x: X0 + 4, y: y + 11, class: 'p08-tick', style: 'text-anchor:start', text: 'never ran' })); return; }
      var b = plan.bars[ln.id];
      bar(b.s, b.e, y, b.bad ? 'bad' : 'active', b.bad ? 'throws' : (b.e - b.s) + ' ms');
    });
    // time axis
    var ay = top + lanes.length * LH + 4;
    svg.appendChild(k.s('line', { class: 'p08-axis', x1: X0, x2: X1, y1: ay, y2: ay }));
    [0, 500, 1000, 1500, 2000].forEach(function (t) {
      svg.appendChild(k.s('line', { class: 'p08-axis', x1: x(t), x2: x(t), y1: ay, y2: ay + 4 }));
      svg.appendChild(k.s('text', { class: 'p08-tick', x: x(t), y: ay + 16, text: t === 2000 ? '2 s' : t }));
    });
    // when publish() returned
    if (now >= plan.ret) {
      svg.appendChild(k.s('line', { class: 'p08-now', x1: x(plan.ret), x2: x(plan.ret), y1: 16, y2: ay }));
      svg.appendChild(k.s('text', { class: 'p08-mark', x: Math.min(Math.max(x(plan.ret), 130), 380), y: 10, text: plan.threw ? 'exception reaches the publisher' : 'publish() returns' }));
    }
    if (now < plan.end + 1) svg.appendChild(k.s('line', { x1: x(now), x2: x(now), y1: 16, y2: ay, stroke: 'var(--text-soft)', 'stroke-width': 1 }));
  }
  function bar(s, e, y, state, label) {
    if (now <= s) return;
    var w = Math.max(2, x(Math.min(e, now)) - x(s));
    var g = k.s('g', { class: 's-' + state });
    g.appendChild(k.s('rect', { class: 'p08-bar', x: x(s), y: y + 2, width: w, height: 20, rx: 4 }));
    svg.appendChild(g);
    if (label && now >= e) {
      var wide = x(e) - x(s) > label.length * 7.5 + 8;
      var t = k.s('text', { x: wide ? (x(s) + x(e)) / 2 : x(e) + 4, y: y + 12, style: 'font:600 12px var(--mono);dominant-baseline:central;text-anchor:' + (wide ? 'middle' : 'start') + ';fill:' + (wide ? 'var(--v-' + state + '-ink)' : 'var(--text)'), text: label });
      if (!wide && x(e) + 4 + label.length * 7.5 > 440) { t.setAttribute('x', x(s) - 4); t.style.textAnchor = 'end'; }
      svg.appendChild(t);
    }
  }
  function report() {
    var ran = Object.keys(plan.bars).filter(function (id) { return !plan.bars[id].bad; }).length;
    vars.set({ 'publish() returned after': plan.ret + ' ms', 'listeners that finished': ran, 'exception reached publisher': plan.threw ? 'yes' : 'no' });
    var n = Object.keys(plan.bars).length + Object.keys(plan.skipped).length, s;
    if (!n) s = 'Nobody is subscribed, so <code>publish</code> loops over an empty list and returns at once. The order is still saved; nothing reacts.';
    else if (mode === 'sync') {
      s = 'Synchronous: the bus calls each listener on the publisher\'s own thread, one after another, so <code>publish()</code> returns only after the last one, at ' + plan.ret + ' ms. ';
      if (plan.threw) s += 'SMS threw. The loop stopped, so ' + (plan.skipped.points ? '<b>Points never ran</b>, and ' : '') + 'the exception travelled back into <code>place()</code>: an SMS outage now fails the order request. ';
      else if (subs.sms && smsMode === 'slow') s += 'The slow SMS gateway (1.5 s) is paid for by the customer, who waits for it. ';
      s += 'This is Spring\'s default for <code>@EventListener</code>.';
    } else {
      s = 'Asynchronous: <code>publish()</code> hands each listener to a thread pool and returns after about 10 ms. The listeners run in parallel on other threads. ';
      if (subs.sms && smsMode === 'fails') s += 'SMS still fails, but on a pool thread: the publisher never hears about it, and Points runs anyway. Someone must log and retry that failure. ';
      else if (subs.sms && smsMode === 'slow') s += 'The slow SMS no longer delays the customer. ';
      s += 'The price: listeners finish after the request has returned, and they no longer share its transaction.';
    }
    note.say(s);
  }
  function publish() {
    plan = schedule();
    if (loop) loop.stop();
    if (k.reduced) { now = plan.end + 1; draw(); report(); return; }
    now = 0;
    vars.set({ 'publish() returned after': '…', 'listeners that finished': '…', 'exception reached publisher': '…' });
    note.say('Playing: the publisher saves the order (100 ms), then publishes <code>OrderPlaced</code>.');
    loop = k.loop(function (dt) {
      now += dt * 1.1;
      if (now > plan.end + 1) { now = plan.end + 1; loop.stop(); draw(); report(); return; }
      draw();
    });
  }
  function idle() { if (loop) loop.stop(); plan = schedule(); now = plan.end + 1; draw(); report(); }

  var seg = k.seg([['sync', 'Synchronous'], ['async', 'Asynchronous']], mode, function (v) { mode = v; idle(); }, {
    name: 'Delivery',
    help: '<b>Synchronous</b>: the bus calls each listener in turn on the publisher\'s thread, so the publisher waits for all of them. <b>Asynchronous</b>: each call goes to a thread pool and <code>publish()</code> returns at once. Watch the amber "in publish()" bar on the Publisher lane shrink.'
  });
  var tog = k.tools();
  tog.classList.add('p08-toggles');
  L.forEach(function (l) {
    var b = k.h('button', { type: 'button', class: 'viz-btn on', text: l.name, onclick: function () { subs[l.id] = !subs[l.id]; b.classList.toggle('on', subs[l.id]); idle(); } });
    tog.appendChild(b);
  });
  k.explain('Email / SMS / Points', 'Subscribes (filled) or unsubscribes that listener. The publisher\'s code does not change either way; only the bus\'s list does. Listeners run in the order they subscribed: Email, SMS, Points.', tog);
  var smsSeg = k.seg([['fast', 'SMS fast'], ['slow', 'SMS slow'], ['fails', 'SMS fails']], smsMode, function (v) { smsMode = v; idle(); }, {
    name: 'SMS gateway',
    help: 'Makes the SMS listener take 200 ms, take 1.5 s, or throw an exception. In synchronous mode a slow listener delays the publisher and a failing one stops Points and reaches the publisher; in asynchronous mode neither does.'
  });
  var pub = k.button('Publish OrderPlaced', publish, 'primary', 'Places one order and plays the timeline: the publisher saves the order, publishes the event, and each listener runs. The chips report when <code>publish()</code> returned.');
  body.appendChild(k.tools(seg, smsSeg));
  body.appendChild(tog);
  body.appendChild(k.tools(pub));
  body.appendChild(stage);
  body.appendChild(k.legend([['done', 'save order'], ['compare', 'publisher waiting'], ['active', 'listener running'], ['bad', 'threw']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  idle();
});

/* ---------- command ---------- */
p08Uml('p08-uml-command', {
  label: 'command structure',
  classes: [
    { id: 'H', name: 'History', fields: ['- undo: Deque', '- redo: Deque'], methods: ['+ run(c)', '+ undo()', '+ redo()'], x: 105, y: 60 },
    { id: 'C', name: 'Command', kind: 'interface', methods: ['+ execute()', '+ undo()'], x: 320, y: 50 },
    { id: 'I', name: 'InsertText', fields: ['- pos, s'], x: 80, y: 215 },
    { id: 'D', name: 'DeleteText', fields: ['- removed'], x: 225, y: 215 },
    { id: 'M', name: 'Macro', fields: ['- steps: List'], x: 370, y: 215 },
    { id: 'R', name: 'Document', methods: ['+ insert(pos, s)', '+ delete(pos, n)'], x: 150, y: 345 }
  ],
  relations: [
    { from: 'H', to: 'C', type: 'aggregation', toMult: '0..*' },
    { from: 'I', to: 'C', type: 'implements' }, { from: 'D', to: 'C', type: 'implements' }, { from: 'M', to: 'C', type: 'implements' },
    { from: 'I', to: 'R', type: 'dependency' }, { from: 'D', to: 'R', type: 'dependency' }
  ],
  maxBox: 170,
  intro: 'Each edit is an object. <code>History</code> runs it and keeps it on a stack, so it can be undone later. Tap a class.',
  roles: {
    H: { t: 'Invoker', d: '<code>History</code> runs commands and keeps two stacks: <code>undo</code> (edits done) and <code>redo</code> (edits undone). It knows only the <code>Command</code> interface, not what any edit does.', with: ['C'] },
    C: { t: 'Command', d: '<code>Command</code> has <code>execute()</code> and <code>undo()</code>. A request turned into an object can be stored, queued, logged, sent elsewhere or reversed.', with: ['H', 'I', 'D', 'M'] },
    I: { t: 'Concrete command', d: '<code>InsertText(doc, pos, s)</code>: execute inserts <code>s</code>; undo deletes the same number of characters at <code>pos</code>. It stores the change, not the whole document.', with: ['C', 'R'] },
    D: { t: 'Concrete command that remembers', d: '<code>DeleteText</code> saves the text it removed in <code>execute()</code>, because <code>undo()</code> must put it back and the document no longer has it.', with: ['C', 'R'] },
    M: { t: 'Macro command', d: '<code>Macro</code> holds a list of commands. Execute runs them in order; undo runs their undos backwards. It is itself a <code>Command</code>, so History treats it as one step.', with: ['C'] },
    R: { t: 'Receiver', d: '<code>Document</code> is the object the commands change. It knows nothing about undo; it only inserts and deletes.', with: ['I', 'D'] }
  }
});

/* ---------- undo / redo with visible stacks (command mode or memento mode) ---------- */
DSA.viz('p08-undo', function (body, k) {
  var mode = 'command', doc = '', undo = [], redo = [], last = null, fresh = null;
  var EDITS = [['hello', 'Type "hello"'], [' world', 'Type " world"'], ['!', 'Type "!"']];
  function lastWord() { var m = doc.match(/\s*\S+$/); return m ? m[0] : ''; }
  function apply(c, dir) {   // dir 1 = execute, -1 = undo (command mode)
    if (c.kind === 'ins') doc = dir > 0 ? doc + c.s : doc.slice(0, doc.length - c.s.length);
    else doc = dir > 0 ? doc.slice(0, doc.length - c.s.length) : doc + c.s;
  }
  function label(c) { return mode === 'command' ? (c.kind === 'ins' ? 'Insert ' : 'Delete ') + JSON.stringify(c.s) : 'snapshot ' + JSON.stringify(c.snap); }
  function chars() { return undo.concat(redo).reduce(function (n, c) { return n + (mode === 'command' ? c.s.length : c.snap.length); }, 0); }
  function run(c) {
    if (mode === 'memento') c.snap = doc;                 // the state before the change
    apply(c, 1);
    undo.push(c); var cleared = redo.length; redo = [];
    fresh = 'u';
    last = (cleared ? 'A new edit: the ' + cleared + ' item' + (cleared > 1 ? 's' : '') + ' on the redo stack ' + (cleared > 1 ? 'are' : 'is') + ' gone. Redo would replay edits that assumed the old text, so <code>run()</code> clears the stack. ' : '') +
      (mode === 'command' ? '<code>run(' + label(c) + ')</code>: execute, then push it on the undo stack.' : '<code>beforeChange()</code> pushed a snapshot of the text as it was, ' + JSON.stringify(c.snap) + ', then the edit ran.');
    draw();
  }
  function doUndo() {
    if (!undo.length) { last = 'The undo stack is empty: there is nothing to undo, so <code>undo()</code> returns false.'; fresh = null; draw(); return; }
    var c = undo.pop();
    if (mode === 'command') { apply(c, -1); last = 'Popped <code>' + k.esc(label(c)) + '</code>, called its <code>undo()</code>, and pushed it on the redo stack.'; }
    else { var cur = doc; doc = c.snap; c.snap = cur; last = 'Restored the snapshot, and pushed a snapshot of the text before undo, ' + JSON.stringify(cur) + ', on the redo stack so redo can return to it.'; }
    redo.push(c); fresh = 'r'; draw();
  }
  function doRedo() {
    if (!redo.length) { last = 'The redo stack is empty. It fills only when you undo, and empties when you make a new edit.'; fresh = null; draw(); return; }
    var c = redo.pop();
    if (mode === 'command') { apply(c, 1); last = 'Popped <code>' + k.esc(label(c)) + '</code>, called <code>execute()</code> again, and pushed it back on the undo stack.'; }
    else { var cur = doc; doc = c.snap; c.snap = cur; last = 'Restored the snapshot from the redo stack and pushed the current text back on the undo stack.'; }
    undo.push(c); fresh = 'u'; draw();
  }
  var docEl = k.h('div', { class: 'p08-doc' });
  var uCol = k.h('div', { class: 'p08-stack' }), rCol = k.h('div', { class: 'p08-stack' });
  var vars = k.vars(), note = p08Note(k);
  function col(el, title, items, isFresh, st) {
    el.textContent = '';
    el.appendChild(k.h('h5', { text: title }));
    if (!items.length) { el.appendChild(k.h('div', { class: 'empty', text: 'empty' })); return; }
    items.slice().reverse().forEach(function (c, i) {
      el.appendChild(k.h('div', { class: 'it s-' + st + (i === 0 ? ' top' : '') + (i === 0 && isFresh ? ' new' : ''), text: (i === 0 ? '▸ ' : '') + label(c) }));
    });
  }
  function draw() {
    docEl.innerHTML = k.esc(doc) + '<i></i>';
    col(uCol, 'Undo stack (top first)', undo, fresh === 'u', 'active');
    col(rCol, 'Redo stack (top first)', redo, fresh === 'r', 'frontier');
    vars.set({ text: JSON.stringify(doc), 'undo size': undo.length, 'redo size': redo.length, 'characters stored': chars() });
    note.say(last || 'Type a few words, then press Undo twice and Redo once. Then type again and watch the redo stack.');
  }
  var editRow = k.tools();
  EDITS.forEach(function (e) { editRow.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: e[1], onclick: function () { run({ kind: 'ins', s: e[0] }); } })); });
  editRow.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: 'Delete last word', onclick: function () {
    var w = lastWord();
    if (!w) { last = 'There is no word to delete.'; fresh = null; draw(); return; }
    run({ kind: 'del', s: w });
  } }));
  k.explain('Edit buttons', 'Each button is one edit, run through <code>History.run()</code>: it changes the text, is pushed on the undo stack, and empties the redo stack. "Delete last word" remembers the word it removed, so undo can put it back.', editRow);
  var urRow = k.tools(k.h('button', { type: 'button', class: 'viz-btn primary', text: 'Undo', onclick: doUndo }), k.h('button', { type: 'button', class: 'viz-btn primary', text: 'Redo', onclick: doRedo }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { doc = ''; undo = []; redo = []; last = null; fresh = null; draw(); } }));
  k.explain('Undo / Redo', '<b>Undo</b> pops the top of the undo stack, reverses it, and pushes it on the redo stack. <b>Redo</b> does the opposite. The ▸ marks each stack\'s top, the item the next press will use. Reset clears the text and both stacks.', urRow);
  var seg = k.seg([['command', 'Command undo'], ['memento', 'Memento undo']], mode, function (v) { mode = v; doc = ''; undo = []; redo = []; fresh = null; last = v === 'command' ? 'Command mode: each stack item is an edit that knows how to reverse itself. Start typing.' : 'Memento mode: each stack item is a full copy of the text before a change. Start typing and compare "characters stored" with command mode.'; draw(); }, {
    name: 'Command undo / Memento undo',
    help: 'Switches what the stacks hold, and starts again. <b>Command</b>: the edit itself (Insert " world"), which can reverse itself. <b>Memento</b>: a snapshot of the whole text before the edit. Make the same edits in both and compare the "characters stored" chip: snapshots grow with the document, commands with the change.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(editRow);
  body.appendChild(urRow);
  body.appendChild(docEl);
  body.appendChild(k.h('div', { class: 'p08-stacks' }, uCol, rCol));
  body.appendChild(vars.el);
  body.appendChild(note);
  run({ kind: 'ins', s: 'hello' });
  run({ kind: 'ins', s: ' world' });
  last = 'Two edits are done: both commands sit on the undo stack, newest on top. Press Undo twice and Redo once, then type again and watch the redo stack.';
  fresh = null;
  draw();
});

/* ---------- chain of responsibility ---------- */
p08Uml('p08-uml-chain', {
  label: 'chain of responsibility structure',
  classes: [
    { id: 'C', name: 'FilterChain', fields: ['- filters: List', '- pos: int'], methods: ['+ next(req)'], x: 105, y: 60 },
    { id: 'F', name: 'Filter', kind: 'interface', methods: ['+ doFilter(req, chain)'], x: 320, y: 55 },
    { id: 'A', name: 'AuthFilter', x: 75, y: 210 },
    { id: 'R', name: 'RateLimitFilter', fields: ['- hits: Map'], x: 220, y: 210 },
    { id: 'V', name: 'ValidationFilter', x: 365, y: 210 },
    { id: 'E', name: 'Controller', methods: ['+ create order'], x: 105, y: 330 }
  ],
  relations: [
    { from: 'C', to: 'F', type: 'aggregation', toMult: '0..*' },
    { from: 'A', to: 'F', type: 'implements' }, { from: 'R', to: 'F', type: 'implements' }, { from: 'V', to: 'F', type: 'implements' },
    { from: 'C', to: 'E', type: 'dependency', label: 'at the end' }
  ],
  maxBox: 150,
  intro: 'Each check is a <code>Filter</code>. The <code>FilterChain</code> holds them in order and remembers how far the request has got. Tap a class.',
  roles: {
    C: { t: 'The chain', d: '<code>FilterChain</code> holds the filters in order and a position. <code>next(req)</code> calls the filter at that position, or the controller when none are left. This is the servlet style; in the book\'s style each handler holds a <code>next</code> field instead.', with: ['F', 'E'] },
    F: { t: 'Handler', d: '<code>Filter.doFilter(req, chain)</code> gets the request <em>and</em> the chain. A filter passes the request on by calling <code>chain.next(req)</code>, and stops it by returning a response without that call.', with: ['C', 'A', 'R', 'V'] },
    A: { t: 'Concrete handler', d: '<code>AuthFilter</code> answers 401 when there is no token and does not call the chain. Otherwise it passes on.', with: ['F'] },
    R: { t: 'Concrete handler', d: '<code>RateLimitFilter</code> counts requests per client address and answers 429 above the limit.', with: ['F'] },
    V: { t: 'Concrete handler', d: '<code>ValidationFilter</code> answers 400 for an empty body. Adding a fraud check is one more class in the list; no other filter changes.', with: ['F'] },
    E: { t: 'The end of the chain', d: 'The controller does the real work, here creating the order. It runs only if every filter passed the request on.', with: ['C'] }
  }
});

DSA.viz('p08-chain', function (body, k) {
  var req = 'good', forgets = false;
  var REQ = {
    noToken: { name: 'No token', token: false, over: false, body: true },
    over: { name: 'Over the limit', token: true, over: true, body: true },
    blank: { name: 'Empty body', token: true, over: false, body: false },
    good: { name: 'Good request', token: true, over: false, body: true }
  };
  var actors = [{ id: 'c', name: 'Client' }, { id: 'a', name: 'Auth' }, { id: 'r', name: 'RateLimit' }, { id: 'v', name: 'Validate' }, { id: 'x', name: 'Controller' }];
  var NM = { c: 'Client', a: 'AuthFilter', r: 'RateLimitFilter', v: 'ValidationFilter', x: 'the controller' };
  function build() {
    var q = REQ[req], m = [], answer = null, stopAt = null;
    m.push({ from: 'c', to: 'a', text: 'doFilter(req)', note: 'The request <b>' + q.name.toLowerCase() + '</b> enters the chain at its first filter, <b>AuthFilter</b>.' });
    var path = ['a'];
    if (!q.token) { answer = '401'; stopAt = 'a'; m.push({ from: 'a', to: 'a', kind: 'self', text: 'no token: 401', note: '<b>AuthFilter</b> finds no token. It returns 401 and <b>does not call</b> <code>chain.next</code>. That is how a handler stops the chain: it answers instead of passing on.' }); }
    else {
      m.push({ from: 'a', to: 'r', text: 'chain.next(req)', note: '<b>AuthFilter</b> sees a valid token and passes the request on by calling <code>chain.next(req)</code>. It waits for the answer: the rest of the chain runs inside this call.' });
      path.push('r');
      if (q.over) { answer = '429'; stopAt = 'r'; m.push({ from: 'r', to: 'r', kind: 'self', text: '3 > 2: 429', note: '<b>RateLimitFilter</b> counts this as the third request from the address in the window; the limit is 2. It answers 429 and stops the chain. Validation never runs.' }); }
      else {
        m.push({ from: 'r', to: 'v', text: 'chain.next(req)', note: '<b>RateLimitFilter</b> counts the request (within the limit) and passes it on.' });
        path.push('v');
        if (!q.body) { answer = '400'; stopAt = 'v'; m.push({ from: 'v', to: 'v', kind: 'self', text: 'empty: 400', note: '<b>ValidationFilter</b> finds an empty body, answers 400, and stops the chain. The controller never runs.' }); }
        else if (forgets) { answer = '200 ""'; stopAt = 'v'; m.push({ from: 'v', to: 'v', kind: 'self', text: 'return 200', note: 'The bug: this <b>ValidationFilter</b> checks the body, then returns <code>new Response(200, "")</code> and <b>forgets</b> <code>chain.next(req)</code>. Nothing fails, nothing is logged, and no order is created.' }); }
        else {
          m.push({ from: 'v', to: 'x', text: 'chain.next(req)', note: '<b>ValidationFilter</b> is happy and passes on. No filters are left, so <code>chain.next</code> calls the controller.' });
          m.push({ from: 'x', to: 'x', kind: 'self', text: 'create order', note: 'The <b>controller</b> creates the order. Only a request that every filter passed on gets here.' });
          answer = '201'; path.push('x');
        }
      }
    }
    for (var i = path.length - 1; i >= 0; i--) {
      var who = path[i], to = i === 0 ? 'c' : path[i - 1];
      m.push({ from: who, to: to, kind: 'return', text: answer, note: i === 0 ? '<b>Client</b> receives ' + answer + '. ' + (answer === '201' ? 'Every filter ran and the order exists.' : forgets && stopAt === 'v' && q.body ? 'It looks like success, but the request stopped at <b>ValidationFilter</b>, which forgot to call <code>chain.next</code>: no order was created.' : 'The request stopped at <b>' + NM[stopAt] + '</b>.') : 'The answer returns through <b>' + NM[to] + '</b>. A filter can act here too, after the rest of the chain: timing, logging, adding headers.' });
    }
    return m;
  }
  var seq = null, holder = k.h('div');
  var player = k.player({ frames: [{ i: -1, note: '' }], draw: function (f) { if (seq) seq.show(f.i); }, interval: 1300 });
  function rebuild() {
    var msgs = build();
    seq = k.sequence({ actors: actors, messages: msgs, label: 'one request through the filters' });
    holder.textContent = '';
    holder.appendChild(seq.el);
    var fr = [{ i: -1, note: 'Chain order: <b>Auth</b> → <b>RateLimit</b> → <b>Validate</b> → <b>Controller</b>. Request: <b>' + REQ[req].name + '</b>' + (forgets ? ', with the forgetful Validate' : '') + '. Press Play.' }];
    msgs.forEach(function (m, i) { fr.push({ i: i, note: m.note }); });
    player.set(fr);
  }
  var seg = k.seg([['noToken', 'No token'], ['over', 'Over limit'], ['blank', 'Empty body'], ['good', 'Good']], req, function (v) { req = v; rebuild(); }, {
    name: 'Request',
    help: 'Picks the request to send. Each one stops at a different filter: no token at Auth (401), over the rate limit at RateLimit (429), an empty body at Validate (400). A good request passes every filter and reaches the controller (201).'
  });
  var bug = k.seg([['ok', 'Validate calls next'], ['bug', 'Validate forgets next']], 'ok', function (v) { forgets = v === 'bug'; rebuild(); }, {
    name: 'Validate calls next / forgets next',
    help: 'Switches in a common bug: a filter that does its check but never calls <code>chain.next(req)</code>. Send a good request with it on: the client gets 200 with an empty body, and the controller never runs. Who stops the chain is whoever does not call next, on purpose or not.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(bug));
  body.appendChild(k.stage(holder));
  // the player bar is added to the figure by k.player; its caption sits under the stage
  body.appendChild(player.note);
  rebuild();
});

/* ---------- template method ---------- */
p08Uml('p08-uml-template', {
  label: 'template method structure',
  classes: [
    { id: 'B', name: 'ReportExporter', kind: 'abstract', methods: ['+ export(rows) final', '# header()', '# row(s)', '# footer(total)'], x: 220, y: 70 },
    { id: 'C', name: 'CsvExporter', methods: ['# header()', '# row(s)', '# footer(total)'], x: 110, y: 250 },
    { id: 'M', name: 'MarkdownExporter', methods: ['# header()', '# row(s)'], x: 330, y: 250 }
  ],
  relations: [{ from: 'C', to: 'B', type: 'inherits' }, { from: 'M', to: 'B', type: 'inherits' }],
  intro: 'The base class owns the order of the steps in <code>export()</code>; the subclasses only fill in steps. Tap a class.',
  roles: {
    B: { t: 'Abstract class with the template method', d: '<code>export(rows)</code> is <code>final</code>: header, then one <code>row()</code> per sale while it adds up the total, then <code>footer(total)</code>. <code>header</code> and <code>row</code> are abstract (every subclass must write them); <code>footer</code> is a <dfn>hook</dfn>: it has a default that returns nothing, and a subclass may override it.', with: ['C', 'M'] },
    C: { t: 'Concrete class', d: '<code>CsvExporter</code> writes the three steps for CSV, including the footer hook, so its export ends with <code>total,,90000</code>.', with: ['B'] },
    M: { t: 'Concrete class', d: '<code>MarkdownExporter</code> writes only the two required steps and keeps the hook\'s default, so it has no total line. It cannot change the order of the steps or skip the loop.', with: ['B'] }
  }
});

/* ---------- iterator ---------- */
p08Uml('p08-uml-iterator', {
  label: 'iterator structure',
  classes: [
    { id: 'I', name: 'Iterable<T>', kind: 'interface', methods: ['+ iterator()'], x: 110, y: 50 },
    { id: 'T', name: 'Iterator<T>', kind: 'interface', methods: ['+ hasNext()', '+ next(): T'], x: 330, y: 55 },
    { id: 'H', name: 'OrderHistory', fields: ['- fetch'], methods: ['+ iterator()'], x: 110, y: 200 },
    { id: 'P', name: 'PageCursor', fields: ['- page, pageNo, i'], x: 330, y: 200 },
    { id: 'U', name: 'Caller (for-each)', x: 110, y: 330 },
    { id: 'A', name: 'OrdersApi', methods: ['+ page(p)'], x: 330, y: 330 }
  ],
  relations: [
    { from: 'H', to: 'I', type: 'implements' }, { from: 'P', to: 'T', type: 'implements' },
    { from: 'H', to: 'P', type: 'dependency', label: 'creates' },
    { from: 'P', to: 'A', type: 'dependency', label: 'fetch' },
    { from: 'U', to: 'H', type: 'dependency' }
  ],
  maxBox: 170,
  intro: 'The caller sees only <code>Iterable</code> and <code>Iterator</code>. How the orders are stored, in pages behind an API, stays inside <code>PageCursor</code>. Tap a class.',
  roles: {
    I: { t: 'Aggregate interface', d: '<code>Iterable&lt;T&gt;</code> has one method, <code>iterator()</code>. Anything that implements it works in a for-each loop.', with: ['H'] },
    T: { t: 'Iterator interface', d: '<code>Iterator&lt;T&gt;</code>: <code>hasNext()</code> and <code>next()</code> (and an optional <code>remove()</code>). The for-each loop is compiled into exactly these two calls.', with: ['P'] },
    H: { t: 'Concrete aggregate', d: '<code>OrderHistory</code> holds a function that fetches one page. Each <code>iterator()</code> call returns a fresh cursor, so two loops over the same history do not disturb each other.', with: ['I', 'P', 'U'] },
    P: { t: 'Concrete iterator', d: 'The cursor (an anonymous class in the Java file) remembers the current page and the position in it. It fetches the next page only when the current one is used up, so a caller that stops after 4 orders causes 2 page calls.', with: ['T', 'A', 'H'] },
    U: { t: 'Client', d: 'The caller writes <code>for (int id : history)</code>. It never sees a page number.', with: ['H'] },
    A: { t: 'The storage', d: '<code>OrdersApi.page(p)</code> returns up to three ids per page, then an empty page at the end.', with: ['P'] }
  }
});

/* ---------- fail-fast iterator ---------- */
DSA.viz('p08-failfast', function (body, k) {
  var START = ['tea', 'mug', 'pot', 'lid'];
  var kind = 'array', S;
  function fresh() {
    S = { list: START.map(function (v) { return { id: v, v: v }; }), mod: 0, cursor: 0, lastRet: -1, expected: 0, snap: null, msg: null, bad: false, returned: {} };
    if (kind === 'cow') S.snap = S.list.slice();
  }
  var tape = k.tape({ name: 'list', ptrRows: 1 }), snapTape = k.tape({ name: "iterator's snapshot", ptrRows: 1 });
  var snapWrap = k.h('div', { style: { marginTop: '6px' } }, snapTape.el);
  var vars = k.vars(), note = p08Note(k);
  function itemsOf(arr) { return arr.map(function (x) { return { id: x.id, v: x.v }; }); }
  function draw() {
    var cls = {};
    var seenArr = kind === 'cow' ? S.snap : S.list;
    if (kind === 'array') {
      if (S.lastRet >= 0 && S.lastRet < S.list.length) cls[S.lastRet] = 'active';
      for (var i = 0; i < Math.min(S.cursor, S.list.length); i++) if (i !== S.lastRet) cls[i] = 'done';
      tape.set({ items: itemsOf(S.list), cls: cls, ptrs: { cursor: S.cursor } });
      snapWrap.style.display = 'none';
      vars.set({ size: S.list.length, cursor: S.cursor, 'hasNext()': S.cursor !== S.list.length, modCount: S.mod, expectedModCount: S.expected });
    } else {
      tape.set({ items: itemsOf(S.list), cls: {}, ptrs: {} });
      for (var j = 0; j < S.cursor; j++) cls[j] = j === S.cursor - 1 ? 'active' : 'done';
      snapTape.set({ items: itemsOf(S.snap), cls: cls, ptrs: { cursor: S.cursor } });
      snapWrap.style.display = '';
      vars.set({ 'list size': S.list.length, 'snapshot size': S.snap.length, cursor: S.cursor, 'hasNext()': S.cursor < S.snap.length });
    }
    tape.el.classList.toggle('s-bad', S.bad);
    note.say(S.msg || (kind === 'array'
      ? 'An <code>ArrayList</code> of four items and a fresh iterator. Press <b>next()</b> as a for-each loop would. The iterator copied <code>modCount</code> (how many times the list\'s size has changed) into <code>expectedModCount</code> when it was created.'
      : 'A <code>CopyOnWriteArrayList</code>. Its iterator walks a snapshot: the array as it was when the loop began. Press <b>next()</b>, then <b>list.remove</b>.'));
  }
  function next() {
    if (S.bad) { S.msg = 'The loop already died with an exception. Press Reset.'; return draw(); }
    if (kind === 'array') {
      if (S.cursor === S.list.length) {
        var missed = S.list.filter(function (x) { return !S.returned[x.id]; }).map(function (x) { return '<b>' + x.v + '</b>'; });
        S.msg = '<code>hasNext()</code> is <code>cursor != size</code>: ' + S.cursor + ' == ' + S.list.length + ', so it is false and a for-each loop ends here' +
          (missed.length ? ', yet ' + missed.join(', ') + ' was never visited, and no exception was thrown. The check lives only in <code>next()</code>, which was not called again: fail-fast is best effort.' : '.');
        return draw();
      }
      if (S.mod !== S.expected) { S.bad = true; S.msg = '<b>ConcurrentModificationException.</b> <code>next()</code> first checks <code>modCount == expectedModCount</code>: ' + S.mod + ' ≠ ' + S.expected + '. The list changed behind the iterator\'s back, so it refuses to guess which item comes next.'; return draw(); }
      S.lastRet = S.cursor; S.cursor++; S.returned[S.list[S.lastRet].id] = true;
      S.msg = '<code>next()</code> returned <b>' + S.list[S.lastRet].v + '</b> and moved the cursor to ' + S.cursor + '. modCount still equals expectedModCount (' + S.mod + '), so all is well.';
    } else {
      if (S.cursor >= S.snap.length) { S.msg = 'The snapshot is used up: <code>hasNext()</code> is false and the loop ends. It visited every item that existed when it started, and none added later.'; return draw(); }
      S.cursor++;
      S.msg = '<code>next()</code> returned <b>' + S.snap[S.cursor - 1].v + '</b> from the snapshot. Changes to the list since the loop began are not visible to this iterator.';
    }
    draw();
  }
  function listRemove() {
    if (S.bad) { S.msg = 'The loop already died. Press Reset.'; return draw(); }
    if (kind === 'array') {
      if (S.lastRet < 0) { S.msg = 'Call <b>next()</b> first: in the loop body you remove the item you were just given.'; return draw(); }
      var it = S.list[S.lastRet];
      if (!it) { S.msg = 'That item is already gone.'; return draw(); }
      S.list.splice(S.lastRet, 1); S.mod++;
      S.msg = '<code>list.remove("' + it.v + '")</code> inside the loop. The list shifted every later item left by one and did <code>modCount++</code> (now ' + S.mod + '). The iterator was not told: its cursor is still ' + S.cursor + ' and it still expects ' + S.expected + '. Press <b>next()</b>.';
      S.lastRet = -1;
    } else {
      var idx = S.cursor - 1, x = S.snap[idx];
      if (idx < 0) { S.msg = 'Call <b>next()</b> first.'; return draw(); }
      var at = S.list.indexOf(x);
      if (at < 0) { S.msg = 'That item is already gone from the list.'; return draw(); }
      S.list.splice(at, 1);
      S.msg = '<code>list.remove("' + x.v + '")</code> copied the array without it. The list now has ' + S.list.length + ' items, but the iterator\'s snapshot still has ' + S.snap.length + ': no exception, and the loop carries on over the old copy.';
    }
    draw();
  }
  function itRemove() {
    if (S.bad) { S.msg = 'The loop already died. Press Reset.'; return draw(); }
    if (kind === 'cow') { S.msg = '<b>UnsupportedOperationException.</b> A copy-on-write iterator walks a snapshot, so it cannot remove from the list. Call <code>list.remove</code> or <code>removeIf</code> instead.'; return draw(); }
    if (S.lastRet < 0) { S.msg = '<b>IllegalStateException.</b> <code>it.remove()</code> removes the item the last <code>next()</code> returned, and there is none (or it was already removed).'; return draw(); }
    if (S.mod !== S.expected) { S.bad = true; S.msg = '<b>ConcurrentModificationException.</b> Even <code>it.remove()</code> checks modCount first, and the list was changed directly.'; return draw(); }
    var v = S.list[S.lastRet].v;
    S.list.splice(S.lastRet, 1); S.mod++;
    S.cursor = S.lastRet; S.lastRet = -1; S.expected = S.mod;
    S.msg = '<code>it.remove()</code> removed <b>' + v + '</b> through the iterator. The iterator moved its own cursor back to ' + S.cursor + ' and set expectedModCount to ' + S.expected + ', so it stays in step with the list. This is the safe way (or <code>list.removeIf(...)</code>).';
    draw();
  }
  var row = k.tools(k.h('button', { type: 'button', class: 'viz-btn primary', text: 'next()', onclick: next }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'list.remove(item)', onclick: listRemove }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'it.remove()', onclick: itRemove }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { fresh(); draw(); } }));
  k.explain('next() / list.remove(item) / it.remove()', '<b>next()</b> is one turn of a for-each loop. <b>list.remove(item)</b> removes the item <code>next()</code> just returned by calling the list directly, the mistake. <b>it.remove()</b> removes it through the iterator, the safe way. Watch modCount and expectedModCount. Reset starts the loop again.', row);
  var seg = k.seg([['array', 'ArrayList'], ['cow', 'CopyOnWriteArrayList']], kind, function (v) { kind = v; fresh(); draw(); }, {
    name: 'List type',
    help: '<b>ArrayList</b> has a fail-fast iterator: it notices a change it did not make and throws. <b>CopyOnWriteArrayList</b> copies its array on every change, so an iterator keeps walking the copy it started with and never throws, at the cost of a full copy per write.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(k.stage(tape.el, snapWrap));
  body.appendChild(k.legend([['done', 'already returned'], ['active', 'last returned']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  fresh(); draw();
});

/* ---------- mediator ---------- */
p08Uml('p08-uml-mediator', {
  label: 'mediator structure',
  classes: [
    { id: 'M', name: 'FormMediator', kind: 'interface', methods: ['+ changed(sender)'], x: 330, y: 50 },
    { id: 'F', name: 'CheckoutForm', fields: ['- address, payment', '- coupon, pay'], methods: ['+ changed(sender)'], x: 110, y: 60 },
    { id: 'C', name: 'Component', kind: 'abstract', fields: ['# form: FormMediator'], x: 330, y: 190 },
    { id: 'A', name: 'AddressField', x: 60, y: 330 },
    { id: 'P', name: 'PaymentPicker', x: 172, y: 330 },
    { id: 'B', name: 'CouponBox', x: 282, y: 330 },
    { id: 'Y', name: 'PayButton', x: 388, y: 330 }
  ],
  relations: [
    { from: 'F', to: 'M', type: 'implements' },
    { from: 'C', to: 'M', type: 'association', directed: true, label: 'form' },
    { from: 'F', to: 'C', type: 'composition', toMult: '4' },
    { from: 'A', to: 'C', type: 'inherits' }, { from: 'P', to: 'C', type: 'inherits' }, { from: 'B', to: 'C', type: 'inherits' }, { from: 'Y', to: 'C', type: 'inherits' }
  ],
  maxBox: 150,
  intro: 'Every part holds one reference: the form. No part holds another part. Tap a class.',
  roles: {
    M: { t: 'Mediator interface', d: '<code>FormMediator.changed(sender)</code> is the one call every part makes when something about it changes. The parts depend on this interface, not on the concrete form.', with: ['F', 'C'] },
    F: { t: 'Concrete mediator', d: '<code>CheckoutForm</code> creates and holds the four parts and is the only place that knows the rules between them: COD locks and clears the coupon, the coupon sets the total, Pay needs a valid address and a method.', with: ['M', 'C'] },
    C: { t: 'Colleague (base)', d: '<code>Component</code> stores the form. A colleague reports to the mediator and lets it decide what happens next.', with: ['M', 'A', 'P', 'B', 'Y'] },
    A: { t: 'Colleague', d: '<code>AddressField.type(t)</code> stores the text and calls <code>form.changed(this)</code>. It does not know a Pay button exists.', with: ['C'] },
    P: { t: 'Colleague', d: '<code>PaymentPicker.pick("COD")</code> stores the method and reports. Clearing the coupon is the form\'s job, not the picker\'s.', with: ['C'] },
    B: { t: 'Colleague', d: '<code>CouponBox</code> ignores input while locked. The form locks and unlocks it.', with: ['C'] },
    Y: { t: 'Colleague', d: '<code>PayButton</code> only shows <code>enabled</code>. The rule that sets it is written once, in the form.', with: ['C'] }
  }
});

DSA.viz('p08-seq-mediator', function (body, k) {
  k.sequencePlayer({
    label: 'picking cash on delivery',
    actors: [{ id: 'p', name: 'PaymentPicker' }, { id: 'f', name: 'CheckoutForm' }, { id: 'c', name: 'CouponBox' }, { id: 'b', name: 'PayButton' }],
    messages: [
      { from: 'p', to: 'f', text: 'changed(this)', note: 'The customer picks cash on delivery. <b>PaymentPicker</b> stores "COD" and tells the form it changed. That is all it does.' },
      { from: 'f', to: 'c', text: 'lock, clear code', note: 'The <b>CheckoutForm</b> knows the rule "COD orders cannot use a coupon", so it locks the <b>CouponBox</b> and clears SAVE10.' },
      { from: 'c', to: 'f', kind: 'return', text: 'ok', note: 'The coupon box is now empty and locked. It did not need to know why.' },
      { from: 'f', to: 'f', kind: 'self', text: 'total = 100000', note: 'With no coupon, the form sets the total back to the full ₹1000.' },
      { from: 'f', to: 'b', text: 'enabled = true', note: 'The address is valid and a method is picked, so the form enables <b>PayButton</b>. This Pay rule exists in one place only.' },
      { from: 'b', to: 'f', kind: 'return', text: 'ok', note: 'Done. Four parts, and none of them called another part directly.' },
      { from: 'f', to: 'p', kind: 'return', text: 'done', note: '<code>changed()</code> returns to the picker. To add a "gift wrap" box, you write the box and add its rule to the form; the other parts do not change.' }
    ]
  }, { intro: 'Press Play: the customer switches the payment method to cash on delivery (COD) while coupon SAVE10 is applied.' });
});

DSA.viz('p08-links', function (body, k) {
  var NAMES = ['addr', 'pay', 'code', 'btn', 'sum', 'ship', 'gift', 'note', 'tip', 'slot'];
  var n = 4, hub = false, CX = 220, CY = 165, R = 125;
  var g = k.graph({ w: 440, h: 330, nodes: [], edges: [], r: 24, label: 'links between form parts' });
  var vars = k.vars(), note = p08Note(k);
  function draw() {
    var nodes = [], edges = [];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + 2 * Math.PI * i / n;
      nodes.push({ id: NAMES[i], label: NAMES[i], x: Math.round(CX + R * Math.cos(a)), y: Math.round(CY + R * Math.sin(a)) });
    }
    if (hub) {
      nodes.push({ id: 'form', label: 'form', x: CX, y: CY });
      for (var j = 0; j < n; j++) edges.push([NAMES[j], 'form']);
    } else {
      for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) edges.push([NAMES[p], NAMES[q]]);
    }
    g.reshape({ nodes: nodes, edges: edges });
    var st = { node: {}, edge: {} };
    if (hub) { st.node.form = 'active'; edges.forEach(function (e) { st.edge[e[0] + '-' + e[1]] = 'done'; }); }
    else edges.forEach(function (e) { st.edge[e[0] + '-' + e[1]] = 'compare'; });
    g.set(st);
    var links = hub ? n : n * (n - 1) / 2;
    vars.set({ parts: n, links: links, 'a new part must know': hub ? '1 (the form)' : (n) + ' parts', 'formula': hub ? 'n' : 'n(n−1)/2' });
    note.say(hub
      ? 'With a mediator, each part has one link, to the form: <b>' + n + ' links</b> for ' + n + ' parts. A new part knows only the form, and only the form\'s rules change. The cost is that the form grows; keep it to rules about these parts.'
      : 'Without a mediator, any two parts that affect each other need a link. In the worst case every pair does: ' + n + ' × ' + (n - 1) + ' / 2 = <b>' + n * (n - 1) / 2 + ' links</b>. A new part may need to know all ' + n + ' others, and each of them may need editing.');
  }
  var sl = k.slider({ label: 'Parts', min: 3, max: 10, value: n, on: function (v) { n = v; draw(); },
    help: 'Sets how many form parts there are (3 to 10). Watch the links count: with direct links it grows with the square of the number of parts, with a mediator it grows by one per part.' });
  var seg = k.seg([['direct', 'Every pair linked'], ['hub', 'Through a mediator']], 'direct', function (v) { hub = v === 'hub'; draw(); }, {
    name: 'Every pair linked / Through a mediator',
    help: 'Switches between parts that call each other directly and parts that talk only to one mediator in the middle. Amber lines are part-to-part links; green lines go to the mediator.'
  });
  body.appendChild(k.tools(sl, seg));
  body.appendChild(k.stage(g.el));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ---------- memento ---------- */
p08Uml('p08-uml-memento', {
  label: 'memento structure',
  classes: [
    { id: 'E', name: 'Editor', fields: ['- text, cursor, bold'], methods: ['+ save(): Snapshot', '+ restore(s)'], x: 110, y: 60 },
    { id: 'S', name: 'Editor.Snapshot', fields: ['- text', '- cursor', '- bold'], x: 330, y: 60 },
    { id: 'H', name: 'History', fields: ['- undo: Deque'], methods: ['+ beforeChange()', '+ undo()'], x: 220, y: 230 }
  ],
  relations: [
    { from: 'E', to: 'S', type: 'dependency', label: 'creates' },
    { from: 'H', to: 'S', type: 'aggregation', toMult: '0..*' },
    { from: 'H', to: 'E', type: 'association', directed: true, label: 'editor' }
  ],
  maxBox: 180,
  intro: 'The editor makes and reads snapshots; History only keeps them. Tap a class.',
  roles: {
    E: { t: 'Originator', d: '<code>Editor</code> owns the state. <code>save()</code> returns a <code>Snapshot</code> of all of it; <code>restore(s)</code> copies it back. Add a field (say, font size) and only these two methods change.', with: ['S', 'H'] },
    S: { t: 'Memento', d: '<code>Editor.Snapshot</code> is immutable, and its fields and constructor are <code>private</code>. Because it is nested inside <code>Editor</code>, Java lets <code>Editor</code> read those private fields and nobody else. That is "a snapshot without breaking encapsulation".', with: ['E', 'H'] },
    H: { t: 'Caretaker', d: '<code>History</code> calls <code>editor.save()</code> before each change and pushes the result; <code>undo()</code> pops one and hands it to <code>editor.restore</code>. It can store a snapshot but cannot read what is inside.', with: ['S', 'E'] }
  }
});

/* ---------- visitor ---------- */
p08Uml('p08-uml-visitor', {
  label: 'visitor structure',
  classes: [
    { id: 'N', name: 'Node', kind: 'interface', methods: ['+ accept(v)'], x: 105, y: 50 },
    { id: 'V', name: 'Visitor<R>', kind: 'interface', methods: ['+ visitFile(f)', '+ visitFolder(d)'], x: 330, y: 55 },
    { id: 'F', name: 'VFile', fields: ['- bytes'], x: 50, y: 210 },
    { id: 'D', name: 'VFolder', fields: ['- children'], x: 160, y: 210 },
    { id: 'S', name: 'SizeVisitor', x: 285, y: 210 },
    { id: 'C', name: 'CountFiles', x: 395, y: 210 }
  ],
  relations: [
    { from: 'F', to: 'N', type: 'implements' }, { from: 'D', to: 'N', type: 'implements' },
    { from: 'S', to: 'V', type: 'implements' }, { from: 'C', to: 'V', type: 'implements' },
    { from: 'N', to: 'V', type: 'dependency', label: 'accepts' }
  ],
  maxBox: 160,
  intro: 'Two hierarchies: the node types on the left, the operations on the right. Each operation is a class with one method per node type. Tap a class.',
  roles: {
    N: { t: 'Element', d: '<code>Node</code> has one method, <code>accept(visitor)</code>. Nodes never learn what any operation does.', with: ['F', 'D', 'V'] },
    V: { t: 'Visitor', d: '<code>Visitor&lt;R&gt;</code> has one method per node type: <code>visitFile</code> and <code>visitFolder</code>. <code>R</code> is the result type: <code>Long</code> for size, <code>Integer</code> for a count.', with: ['S', 'C', 'N'] },
    F: { t: 'Concrete element', d: '<code>VFile.accept(v)</code> is one line: <code>return v.visitFile(this)</code>. That line is where the node\'s type picks the visitor method.', with: ['N'] },
    D: { t: 'Concrete element', d: '<code>VFolder.accept(v)</code> calls <code>v.visitFolder(this)</code>. The visitor decides whether and how to go into the children.', with: ['N'] },
    S: { t: 'Concrete visitor', d: '<code>SizeVisitor</code>: a file\'s size is its bytes; a folder\'s size is the sum of <code>child.accept(this)</code>.', with: ['V'] },
    C: { t: 'Concrete visitor (a new operation)', d: '<code>CountFiles</code> was added later as one new class. No node class was opened. Adding a node type, though, would add a method to <code>Visitor</code> and to every visitor.', with: ['V'] }
  }
});

DSA.viz('p08-seq-visitor', function (body, k) {
  k.sequencePlayer({
    label: 'double dispatch',
    actors: [{ id: 'c', name: 'Caller' }, { id: 'h', name: 'home: VFolder', short: 'home' }, { id: 'n', name: 'notes: VFile', short: 'notes' }, { id: 's', name: 'SizeVisitor' }],
    messages: [
      { from: 'c', to: 'h', text: 'accept(size)', note: 'The caller holds a <code>Node</code>; it does not know it is a folder. It calls <code>home.accept(sizeVisitor)</code>. Java picks <code>VFolder.accept</code> because of the object\'s real type: the <b>first dispatch</b>.' },
      { from: 'h', to: 's', text: 'visitFolder(this)', note: 'Inside <code>VFolder.accept</code>, <code>this</code> is known to be a folder, so it calls <code>v.visitFolder(this)</code>. Which <code>visitFolder</code> runs depends on the visitor\'s real type: the <b>second dispatch</b>. Two calls, two types, one method chosen.' },
      { from: 's', to: 'n', text: 'accept(this)', note: '<b>SizeVisitor</b> walks into the children: for each one, <code>child.accept(this)</code>. The child is the file <code>notes.txt</code>.' },
      { from: 'n', to: 's', text: 'visitFile(this)', note: '<code>VFile.accept</code> calls <code>v.visitFile(this)</code>. Again: the node picks the method name, the visitor supplies the body.' },
      { from: 's', to: 'n', kind: 'return', text: '3', note: '<code>visitFile</code> returns the file\'s 3 bytes.' },
      { from: 'n', to: 's', kind: 'return', text: '3', note: '<code>accept</code> passes the 3 back to the folder visit.' },
      { from: 's', to: 'h', kind: 'return', text: 'sum = 3', note: '<code>visitFolder</code> adds up its children (here one) and returns 3.' },
      { from: 'h', to: 'c', kind: 'return', text: '3', note: 'The caller gets the size. With a <code>CountFiles</code> visitor, the same two hops would run <code>CountFiles.visitFile</code> instead, and no node class would change.' }
    ]
  }, { intro: 'Press Play: <code>home</code> is a folder holding one file, <code>notes.txt</code> (3 bytes). Watch which method runs at each hop.' });
});

/* ---------- the expression problem: add an operation or a type ---------- */
DSA.viz('p08-expr', function (body, k) {
  var design = 'visitor', change = 'none';
  function C(id, name, x, y, o) { o = o || {}; return { id: id, name: name, kind: o.k, fields: o.f, methods: o.m || [], x: x, y: y }; }
  function spec() {
    var op = change === 'op', ty = change === 'type', cl, rel, st = {}, edited = [], added = [], safe;
    if (design === 'methods') {
      cl = [C('N', 'Node', 220, 45, { k: 'interface', m: ['+ size()', '+ count()'].concat(op ? ['+ render()'] : []) }),
        C('F', 'File', 110, 185, { m: ['+ size()', '+ count()'].concat(op ? ['+ render()'] : []) }),
        C('D', 'Folder', 330, 185, { m: ['+ size()', '+ count()'].concat(op ? ['+ render()'] : []) }),
        C('L', 'Link', 220, 300, { m: ['+ size()', '+ count()'] })];
      rel = [{ from: 'F', to: 'N', type: 'implements' }, { from: 'D', to: 'N', type: 'implements' }, { from: 'L', to: 'N', type: 'implements' }];
      if (!ty) st.L = 'gone';
      if (op) edited = ['N', 'F', 'D'];
      if (ty) added = ['L'];
      safe = op ? 'yes: a class that misses render() does not compile' : ty ? 'yes: Link must implement both methods' : '';
    } else if (design === 'visitor') {
      cl = [C('N', 'Node', 110, 45, { k: 'interface', m: ['+ accept(v)'] }),
        C('V', 'Visitor', 330, 45, { k: 'interface', m: ['+ visitFile(f)', '+ visitFolder(d)'].concat(ty ? ['+ visitLink(l)'] : []) }),
        C('F', 'VFile', 50, 170), C('D', 'VFolder', 150, 170),
        C('S', 'Size', 250, 170, { m: ty ? ['+ visitLink(l)'] : [] }), C('K', 'Count', 325, 170, { m: ty ? ['+ visitLink(l)'] : [] }),
        C('L', 'VLink', 100, 280), C('R', 'Render', 400, 170)];
      rel = [{ from: 'F', to: 'N', type: 'implements' }, { from: 'D', to: 'N', type: 'implements' }, { from: 'L', to: 'N', type: 'implements' },
        { from: 'S', to: 'V', type: 'implements' }, { from: 'K', to: 'V', type: 'implements' }, { from: 'R', to: 'V', type: 'implements' }];
      if (!ty) st.L = 'gone';
      if (!op) st.R = 'gone';
      if (op) added = ['R'];
      if (ty) { added = ['L']; edited = ['V', 'S', 'K']; }
      safe = op ? 'yes: the new visitor must write both visit methods' : ty ? 'yes: every visitor must add visitLink' : '';
    } else {
      cl = [C('E', 'Entry (sealed)', 110, 45, { k: 'interface', m: ['permits File, Dir' + (ty ? ', Link' : '')] }),
        C('F', 'File', 55, 175, { k: 'record' }), C('D', 'Dir', 165, 175, { k: 'record' }), C('L', 'Link', 110, 290, { k: 'record' }),
        C('S', 'size(e)', 335, 70, { m: ['switch: File, Dir' + (ty ? ', Link' : '')] }),
        C('K', 'count(e)', 335, 180, { m: ['switch: File, Dir' + (ty ? ', Link' : '')] }),
        C('R', 'render(e)', 335, 290, { m: ['switch: File, Dir'] })];
      rel = [{ from: 'F', to: 'E', type: 'implements' }, { from: 'D', to: 'E', type: 'implements' }, { from: 'L', to: 'E', type: 'implements' }];
      if (!ty) st.L = 'gone';
      if (!op) st.R = 'gone';
      if (op) added = ['R'];
      if (ty) { added = ['L']; edited = ['E', 'S', 'K']; }
      safe = op ? 'yes: a switch without every case does not compile' : ty ? 'yes: every switch without a Link case fails to compile' : '';
    }
    edited.forEach(function (id) { st[id] = 'compare'; });
    added.forEach(function (id) { st[id] = 'done'; });
    return { classes: cl, relations: rel, st: st, edited: edited.length, added: added.length, safe: safe };
  }
  var NOTES = {
    methods: {
      none: 'Each node class has a method per operation: <code>File.size()</code>, <code>Folder.size()</code>, and so on. This is page 07\'s composite. Add an operation or a type.',
      op: 'A new operation, <code>render()</code>, means editing the interface and <b>every</b> node class (amber). With 2 node types that is 3 files; with 30 node types, 31.',
      type: 'A new type, <code>Link</code>, is one new class (green) that writes its own <code>size()</code> and <code>count()</code>. Nothing else is opened. Types are cheap here; operations are expensive.'
    },
    visitor: {
      none: 'Nodes only <code>accept</code> visitors; each operation is a visitor class with one method per node type: <code>Size</code> and <code>Count</code> here (<code>SizeVisitor</code> and <code>CountFiles</code> in the code). Add an operation or a type.',
      op: 'A new operation is one new class, <code>Render</code> (a <code>RenderVisitor</code>, green). No node class and no other visitor is touched. This is what the visitor pattern is for.',
      type: 'A new type, <code>VLink</code>, is the expensive change: <code>Visitor</code> gains <code>visitLink</code>, so <b>every</b> visitor must be edited (amber). Visitor suits a set of types that rarely changes.'
    },
    sealed: {
      none: 'Java 21: a sealed interface lists its types, and each operation is a function with a <code>switch</code> over them. No <code>accept</code> methods. Add an operation or a type.',
      op: 'A new operation is one new function with one switch (green). No type is touched: the same benefit as a visitor, with less code.',
      type: 'A new type means adding it to <code>permits</code> and a case to every switch (amber). The trade-off is the visitor\'s, but the compiler lists every switch you must fix, because a switch over a sealed type without a <code>default</code> must cover every type.'
    }
  };
  var holder = k.h('div'), vars = k.vars(), note = p08Note(k);
  function draw() {
    var s = spec();
    var cd = k.classDiagram({ label: 'what changes', classes: s.classes, relations: s.relations, maxBox: 170, compact: true });
    cd.set(s.st);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    vars.set({ 'classes edited': change === 'none' ? 0 : s.edited, 'classes added': change === 'none' ? 0 : s.added, 'compiler finds every place?': change === 'none' ? '–' : s.safe.split(':')[0] });
    note.say(NOTES[design][change] + (change !== 'none' && s.safe ? ' Compiler check: ' + s.safe.replace(/^yes: /, '') + '.' : ''));
  }
  var segD = k.seg([['methods', 'Methods in classes'], ['visitor', 'Visitor'], ['sealed', 'Sealed + switch']], design, function (v) { design = v; draw(); }, {
    name: 'Design',
    help: 'Picks how the operations are written: as a method in every node class (page 07\'s composite), as visitor classes, or as Java 21 functions that switch over a sealed interface. The diagram redraws for that design.'
  });
  var segC = k.seg([['none', 'Today'], ['op', '+ operation (render)'], ['type', '+ type (Link)']], change, function (v) { change = v; draw(); }, {
    name: 'Change',
    help: 'Applies one change to the design. Green boxes are new files; amber boxes are existing files you must edit. Compare the two changes across the three designs: each design makes one of them cheap and the other expensive.'
  });
  body.appendChild(k.tools(segD));
  body.appendChild(k.tools(segC));
  body.appendChild(holder);
  body.appendChild(k.legend([['done', 'new class'], ['compare', 'class you must edit']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ---------- quiz ---------- */
DSA.viz('p08-quiz', function (body, k) {
  var OPTS = [['strategy', 'Strategy'], ['observer', 'Observer'], ['state', 'State'], ['command', 'Command'], ['chain', 'Chain of resp.'], ['template', 'Template method'],
    ['iterator', 'Iterator'], ['mediator', 'Mediator'], ['memento', 'Memento'], ['visitor', 'Visitor'], ['none', 'No pattern']];
  var Q = [
    { s: 'Shipping cost is worked out by weight, by distance or as a flat fee, and the seller picks one in their settings.', a: 'strategy', why: 'One job, several ways to do it, chosen from outside: a <code>ShippingRule</code> interface and a map from setting to rule. The rule never changes itself.' },
    { s: 'A ticket can be opened, assigned, resolved or closed; "reopen" is allowed only from resolved, and "assign" does different things when open and when resolved.', a: 'state', why: 'What a call does depends on the object\'s status, and the object moves itself to the next status. Each status is a state (or an enum with behaviour); page 10 covers the lifecycle in depth.' },
    { s: 'When a payment succeeds, the invoice service, the analytics service and the receipt mailer must each react; more reactions are planned.', a: 'observer', why: 'One thing happens, several independent parts react, and the list grows. Publish a <code>PaymentSucceeded</code> event; each reaction subscribes. In Spring, <code>@EventListener</code>.' },
    { s: 'A drawing app needs undo and redo for move, resize and recolour.', a: 'command', why: 'Each action becomes an object with <code>execute()</code> and <code>undo()</code>, kept on an undo stack and a redo stack. (A memento would also work, storing whole snapshots; commands store only the change.)' },
    { s: 'Every API request must pass authentication, then a rate limit, then a feature-flag check; any of them may reject it, and teams add checks over time.', a: 'chain', why: 'A request through an ordered list of handlers, each of which may stop it. Servlet filters and Spring Security\'s filter chain are this pattern.' },
    { s: 'Importing a CSV and importing an Excel file both go: open, read header, read rows, validate, save. Only reading differs.', a: 'template', why: 'A fixed sequence of steps where a few steps differ. A base class runs the steps in a <code>final</code> method; subclasses fill in the reading. (A strategy for "read" is the composition alternative.)' },
    { s: 'A search API returns 20 results per page; callers want to loop over all results and stop when they find what they need.', a: 'iterator', why: 'Hide the pages behind <code>hasNext()</code>/<code>next()</code> (or a Python generator). Pages are fetched only as the caller goes, so stopping early saves calls.' },
    { s: 'In a booking form, the date picker, room list, guest count and price label all update each other, and the rules keep changing.', a: 'mediator', why: 'Many parts that affect each other: route every change through one form object that holds the rules, instead of every part calling every other part.' },
    { s: 'A game must save the player\'s full position, inventory and health at checkpoints and load them back after a death.', a: 'memento', why: 'Take a snapshot of the object\'s whole state and restore it later, without other code reading its fields. Changes since the checkpoint are many and varied, so storing a snapshot is simpler than reversing each one.' },
    { s: 'A compiler has a fixed set of syntax-tree node types and keeps adding passes: type checking, constant folding, code generation, a linter.', a: 'visitor', why: 'Fixed types, growing operations: each pass is a visitor. In Java 21, a sealed interface with a pattern-matching switch is the lighter alternative.' },
    { s: 'A report has exactly two formats, PDF and CSV. Nobody has asked for a third in three years.', a: 'none', why: 'An <code>if</code> or two small methods are clearer. A pattern pays off when variants keep arriving; it is extra structure when they do not.' },
    { s: 'A thread pool must decide what to do with a task when its queue is full: throw, run it on the caller\'s thread, or drop it.', a: 'strategy', why: 'That is the JDK\'s <code>RejectedExecutionHandler</code>: <code>AbortPolicy</code>, <code>CallerRunsPolicy</code>, <code>DiscardPolicy</code>, passed to <code>ThreadPoolExecutor</code>.' }
  ];
  var idx = 0, picked = null, score = 0, tried = 0, doneQ = {};
  var scn = k.h('div', { class: 'p08-scn' }), ans = k.tools(), btns = {}, vars = k.vars(), note = p08Note(k);
  ans.classList.add('p08-ans');
  OPTS.forEach(function (o) {
    var b = k.h('button', { type: 'button', class: 'viz-btn', text: o[1], onclick: function () { choose(o[0]); } });
    btns[o[0]] = b; ans.appendChild(b);
  });
  k.explain('Answer buttons', 'Pick the pattern you would use for the scenario. The right answer turns green and, if you picked another, yours turns red; the caption explains the signal. "No pattern" means plain code is the better answer.', ans);
  var next = k.button('Next scenario', function () { idx = (idx + 1) % Q.length; picked = null; draw(); }, 'primary',
    'Moves to the next of ' + Q.length + ' scenarios (it wraps around to the first). The score counts each scenario once, on your first answer.');
  function choose(a) {
    if (picked) return;
    picked = a;
    if (!doneQ[idx]) { doneQ[idx] = 1; tried++; if (a === Q[idx].a) score++; }
    draw();
  }
  function draw() {
    var q = Q[idx];
    scn.innerHTML = '<b>Scenario ' + (idx + 1) + ' of ' + Q.length + '</b>' + q.s;
    OPTS.forEach(function (o) {
      var st = '';
      if (picked) { if (o[0] === q.a) st = ' s-done'; else if (o[0] === picked) st = ' s-bad'; }
      btns[o[0]].className = 'viz-btn' + st;
    });
    vars.set({ score: score + ' / ' + tried });
    if (!picked) note.say('Look for the signal: ways to do one job, a status that changes behaviour, reactions to an event, actions to undo or queue, a line of checks, fixed steps, walking a collection, parts that all affect each other, a saved state, or fixed types with growing operations.');
    else {
      var name = OPTS.filter(function (o) { return o[0] === q.a; })[0][1];
      note.say((picked === q.a ? '<b>Right: ' + name + '.</b> ' : '<b>Better: ' + name + '.</b> ') + q.why);
    }
  }
  body.appendChild(scn);
  body.appendChild(ans);
  body.appendChild(k.tools(next));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});
