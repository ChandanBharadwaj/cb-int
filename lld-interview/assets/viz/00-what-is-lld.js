/* Widgets for pages/00-what-is-lld.html
   p00-zoom     one food-ordering app at three zoom levels: HLD boxes, LLD class diagram, one method
   p00-change   a new requirement in a tangled design vs a designed one: which classes change
   p00-rounds   how an LLD round and a machine-coding round spend their time (played timeline)
   p00-rubric   tap-to-score self-assessment on the six things an LLD answer is judged by       */

(function () {
  if (document.getElementById('p00-style')) return;
  var st = document.createElement('style');
  st.id = 'p00-style';
  st.textContent =
    '.p00-hld text{font-size:13px}' +
    '.p00-hld .g-node.click rect{cursor:pointer}' +
    '.p00-tl-name{fill:var(--text);font:600 13px var(--sans)}' +
    '.p00-tl-time{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p00-tl-bar{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1.2;transition:fill .3s,opacity .3s}' +
    '.p00-tl-bar.s-active{fill:var(--v-active);stroke:var(--v-active)}' +
    '.p00-tl-bar.s-done{fill:var(--v-done);stroke:var(--v-done)}' +
    '.p00-tl-track{fill:none;stroke:var(--border);stroke-width:1;stroke-dasharray:3 4}' +
    '.p00-rows{display:flex;flex-direction:column;gap:8px}' +
    '.p00-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font:600 .92rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:8px 12px;cursor:pointer}' +
    '.p00-row:hover{border-color:var(--accent)}' +
    '.p00-row .nm{flex:1 1 auto;min-width:0}' +
    '.p00-row .dots{display:flex;gap:4px;flex:none}' +
    '.p00-row .dots i{width:14px;height:14px;border-radius:4px;background:var(--v-idle);border:1px solid var(--v-idle-line)}' +
    '.p00-row .sc{flex:none;width:4.6em;text-align:right;font:650 .82rem var(--mono);color:var(--text-soft)}' +
    '.p00-row[data-s="0"] .dots i:nth-child(1){background:var(--v-bad);border-color:var(--v-bad)}' +
    '.p00-row[data-s="1"] .dots i:nth-child(-n+2){background:var(--v-compare);border-color:var(--v-compare)}' +
    '.p00-row[data-s="2"] .dots i{background:var(--v-done);border-color:var(--v-done)}' +
    '.p00-total{margin:12px 0 4px;font:650 .9rem var(--sans);color:var(--text)}';
  document.head.appendChild(st);
})();

/* ---------- 1. Three zoom levels of one app ---------- */
DSA.viz('p00-zoom', function (body, k) {
  var holder = k.h('div'), note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var seg;

  function hld() {
    var svg = k.s('svg', { viewBox: '0 0 440 262', class: 'p00-hld', role: 'img', 'aria-label': 'services of a food-ordering app' });
    var N = {
      app: { x: 220, y: 26, t: 'Customer app' },
      gw: { x: 220, y: 94, t: 'API gateway' },
      ord: { x: 78, y: 164, t: 'Orders' },
      res: { x: 220, y: 164, t: 'Restaurants' },
      rid: { x: 362, y: 164, t: 'Riders' },
      db: { x: 78, y: 234, t: 'PostgreSQL' },
      q: { x: 220, y: 234, t: 'Event queue' },
      nt: { x: 362, y: 234, t: 'Notify' }
    };
    var E = [['app', 'gw'], ['gw', 'ord'], ['gw', 'res'], ['gw', 'rid'], ['ord', 'db'], ['ord', 'q'], ['q', 'nt']];
    E.forEach(function (e) {
      var a = N[e[0]], b = N[e[1]];
      var on = e[0] === 'ord' || e[1] === 'ord';
      svg.appendChild(k.s('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'g-edge' + (on ? ' s-active' : '') }));
    });
    Object.keys(N).forEach(function (id) {
      var n = N[id], w = 124, hh = 38;
      var g = k.s('g', { class: 'g-node' + (id === 'ord' ? ' s-active click' : '') });
      g.appendChild(k.s('rect', { x: n.x - w / 2, y: n.y - hh / 2, width: w, height: hh, rx: 9 }));
      g.appendChild(k.s('text', { x: n.x, y: n.y, text: n.t }));
      if (id === 'ord') g.addEventListener('click', function () { go('lld'); });
      svg.appendChild(g);
    });
    holder.textContent = '';
    holder.appendChild(k.stage(svg));
    note.firstChild.innerHTML = '<b>High-level design.</b> The whole app as services and storage. The questions here are about machines: which service owns orders, where the data lives, what happens when a service is slow. The <b>Orders</b> service is one box. Its inside is not decided yet.';
  }

  function lld() {
    var cd = k.classDiagram({
      label: 'classes inside the order service',
      classes: [
        { id: 'Rule', name: 'PricingRule', kind: 'interface', methods: ['+ apply(sub): long'], x: 110, y: 50 },
        { id: 'Order', name: 'Order', fields: ['- items: List<Item>', '- status: Status'], methods: ['+ cancel()'], x: 330, y: 58 },
        { id: 'Svc', name: 'OrderService', methods: ['+ place(cart): Order', '+ bestTotal(o): long'], x: 110, y: 190 },
        { id: 'Item', name: 'OrderItem', kind: 'record', fields: ['- dish: String', '- qty: int'], x: 330, y: 200 },
        { id: 'Pay', name: 'PaymentMethod', kind: 'interface', methods: ['+ charge(amt): long'], x: 110, y: 318 }
      ],
      relations: [
        { from: 'Svc', to: 'Rule', type: 'dependency' },
        { from: 'Svc', to: 'Pay', type: 'dependency' },
        { from: 'Svc', to: 'Order', type: 'association', directed: true, label: 'creates' },
        { from: 'Order', to: 'Item', type: 'composition', toMult: '1..*' }
      ]
    });
    cd.set({ Svc: 'active' });
    cd.onClass(function (id) { if (id === 'Svc') go('dsa'); });
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    note.firstChild.innerHTML = '<b>Low-level design.</b> The inside of the Orders box. <b>OrderService</b> creates an <b>Order</b>, which owns one or more <b>OrderItem</b>s and a status. Two interfaces, <b>PricingRule</b> and <b>PaymentMethod</b>, hide the parts that change often (coupons, ways to pay). No machines appear here, only types and who uses whom.';
  }

  function dsa() {
    var code = k.code([
      'long bestTotal(long sub,',
      '               List<PricingRule> rules) {',
      '  long best = sub;',
      '  for (PricingRule r : rules)',
      '    best = Math.min(best, r.apply(sub));',
      '  return Math.max(best, 0);',
      '}'
    ].join('\n'));
    code.line([4, 5]);
    var vars = k.vars({ flash: false });
    vars.set({ 'subtotal': '₹500', 'FLAT50 →': '₹450', 'PCT15 →': '₹425', 'FREEDEL →': '₹470', 'best': '₹425' });
    holder.textContent = '';
    holder.appendChild(k.stage(code.el, vars.el));
    note.firstChild.innerHTML = '<b>One method.</b> Inside <code>OrderService.bestTotal</code>: try each coupon rule once and keep the lowest total. On a ₹500 cart, 15% off (₹425) beats ₹50 off (₹450) and free delivery (₹470). This is a DSA question: one loop, O(n) for n rules, because each rule is tried once. The LLD level decided that rules are objects behind one interface; this level decides the loop.';
  }

  function go(level) {
    seg.set(level);
    ({ hld: hld, lld: lld, dsa: dsa })[level]();
  }

  seg = k.seg([['hld', 'Whole system'], ['lld', 'One service'], ['dsa', 'One method']], 'hld', function (v) { go(v); }, {
    name: 'Whole system / One service / One method',
    help: 'Changes the zoom level. Whole system shows the services of the app (high-level design). One service opens the Orders service and shows its classes (low-level design). One method opens one function inside it (an algorithm). Watch how the questions change from machines, to types, to steps.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(holder);
  body.appendChild(note);
  k.explain('Tap the highlighted box', 'Zooms in one level from where you are: tap <b>Orders</b> in the system view to open its classes, or tap <b>OrderService</b> in the class view to open one of its methods.', holder);
  hld();
});

/* ---------- 2. One new requirement: tangled vs designed ---------- */
DSA.viz('p00-change', function (body, k) {
  var mode = 'tangled', req = 'upi';
  var holder = k.h('div'), note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var vars = k.vars();

  var TANGLED = {
    classes: [
      { id: 'OM', name: 'OrderManager', methods: ['+ pay(type, amt)', '+ total(coupon)', '+ notify(channel)', '+ cancel(id)'], x: 112, y: 62 },
      { id: 'Order', name: 'Order', fields: ['- items: List<Item>', '- payType: String'], x: 330, y: 62 },
      { id: 'Receipt', name: 'Receipt', methods: ['+ print(order)'], x: 112, y: 200 },
      { id: 'Refunds', name: 'Refunds', methods: ['+ refund(order)'], x: 330, y: 200 },
      { id: 'Reports', name: 'Reports', methods: ['+ daily()'], x: 112, y: 290 }
    ],
    relations: [
      { from: 'OM', to: 'Order', type: 'association', directed: true },
      { from: 'Receipt', to: 'Order', type: 'dependency' },
      { from: 'Refunds', to: 'Order', type: 'dependency' },
      { from: 'Reports', to: 'Receipt', type: 'dependency' }
    ],
    change: {
      upi: { edit: ['OM', 'Receipt', 'Refunds', 'Reports'], chains: 4,
        note: 'Four classes branch on the payment type: <b>OrderManager.pay</b> charges by type, <b>Receipt</b> prints a line by type, <b>Refunds</b> decides by type, <b>Reports</b> groups by type. UPI means editing all four, each one code that already works and is already tested. Miss one and nothing warns you.' },
      fest: { edit: ['OM', 'Receipt', 'Reports'], chains: 3,
        note: 'Coupons are a string checked in three places: <b>OrderManager.total</b> works out the discount, <b>Receipt</b> prints it, <b>Reports</b> adds it up. A festival discount means a new branch in each, and the three must agree on the same maths.' },
      wa: { edit: ['OM', 'Refunds'], chains: 2,
        note: 'Messages are sent from two places, <b>OrderManager.notify</b> and <b>Refunds</b>, each with its own if/else on the channel. Fewer classes change this time, but both edits land in the biggest and busiest class again.' }
    }
  };

  function designed(r) {
    var D = {
      upi: { iface: ['PaymentMethod', ['+ charge(amt): long', '+ receiptLine()', '+ refundable()']], kids: ['Card', 'Wallet', 'Upi'], m: '+ charge(amt)', svc: '+ checkout(o, m)',
        note: 'One new class, <b>Upi</b>, keeps the <b>PaymentMethod</b> promise. <b>OrderService</b>, <b>Card</b> and <b>Wallet</b> are not opened, so they cannot break. The only other edit is the one line that lists which payment methods the app offers.' },
      fest: { iface: ['PricingRule', ['+ apply(sub): long']], kids: ['FlatOff', 'PercentOff', 'FestivalOff'], m: '+ apply(sub)', svc: '+ bestTotal(o)',
        note: 'One new class, <b>FestivalOff</b>, is one more <b>PricingRule</b>. The receipt and the reports ask each rule for its result, so they need no edit. The discount maths lives in exactly one place.' },
      wa: { iface: ['Notifier', ['+ send(user, msg)']], kids: ['SmsNotifier', 'EmailNotifier', 'WhatsAppNotifier'], m: '+ send(…)', svc: '+ notifyAll(o)',
        note: 'One new class, <b>WhatsAppNotifier</b>. Everything that sends a message talks to the <b>Notifier</b> interface, so it picks up the new channel without being edited.' }
    }[r];
    var xs = [78, 220, 362];
    return {
      classes: [
        { id: 'Svc', name: 'OrderService', methods: [D.svc], x: 112, y: 56 },
        { id: 'I', name: D.iface[0], kind: 'interface', methods: D.iface[1], x: 330, y: 62 }
      ].concat(D.kids.map(function (n, i) { return { id: 'K' + i, name: n, methods: [D.m], x: xs[i], y: 222 }; })),
      relations: [{ from: 'Svc', to: 'I', type: 'dependency' }].concat(D.kids.map(function (n, i) { return { from: 'K' + i, to: 'I', type: 'implements' }; })),
      note: D.note
    };
  }

  function show() {
    var spec, states = {}, edited = 0, added = 0, chains = 0, text;
    if (mode === 'tangled') {
      spec = TANGLED;
      var c = TANGLED.change[req];
      TANGLED.classes.forEach(function (cl) { states[cl.id] = c.edit.indexOf(cl.id) >= 0 ? 'active' : 'dim'; });
      edited = c.edit.length; chains = c.chains; text = c.note;
    } else {
      spec = designed(req);
      states = { Svc: 'dim', I: 'dim', K0: 'dim', K1: 'dim', K2: 'done', 'K2-I': 'done' };
      added = 1; text = spec.note;
    }
    var cd = k.classDiagram({ label: mode + ' design', classes: spec.classes, relations: spec.relations });
    cd.set(states);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    vars.set({ 'classes edited': edited, 'classes added': added, 'if/else chains edited': chains });
    note.firstChild.innerHTML = text;
  }

  body.appendChild(k.tools(
    k.seg([['tangled', 'Tangled'], ['designed', 'Designed']], mode, function (v) { mode = v; show(); }, {
      name: 'Tangled / Designed',
      help: 'Switches between two designs of the same app. Tangled branches on a type string in many classes. Designed puts each thing that varies behind an interface. Keep the same requirement and switch back and forth to compare how many boxes turn purple.'
    }),
    k.seg([['upi', 'Add UPI'], ['fest', 'Add a discount'], ['wa', 'Add WhatsApp']], req, function (v) { req = v; show(); }, {
      name: 'Add UPI / Add a discount / Add WhatsApp',
      help: 'Picks the new requirement the product team asks for: pay by UPI, a festival discount, or order alerts on WhatsApp. The diagram colours what it costs: purple classes must be edited, green classes are new, faded classes are not touched. The chips count the edits.'
    })
  ));
  body.appendChild(vars.el);
  body.appendChild(holder);
  body.appendChild(k.legend([['active', 'edited (old code re-opened)'], ['done', 'new class'], ['dim', 'not touched']]));
  body.appendChild(note);
  show();
});

/* ---------- 3. How a round spends its time ---------- */
DSA.viz('p00-rounds', function (body, k) {
  var ROUNDS = {
    lld: { total: 45, label: 'LLD round, about 45 min', phases: [
      { a: 0, b: 5, name: 'Clarify scope', note: '<b>Minutes 0 to 5: clarify.</b> Ask what is in and out of scope, who the users are, and which use cases matter most. Write them down. The interviewer is checking that you do not design the wrong thing.' },
      { a: 5, b: 10, name: 'Classes', note: '<b>Minutes 5 to 10: model.</b> Name the main things in the problem, sketch the classes and how they relate. A rough diagram is enough. The interviewer is checking modelling and responsibilities.' },
      { a: 10, b: 35, name: 'Core code', note: '<b>Minutes 10 to 35: the core.</b> Write the interfaces and the main classes, and walk through one key flow, for example placing an order. Think aloud. The interviewer is checking code quality and correctness.' },
      { a: 35, b: 45, name: 'Extend', note: '<b>Minutes 35 to 45: extend.</b> The interviewer adds a requirement or asks "what if two users do this at once?". Show which classes change and which do not. This is where extensibility and concurrency are judged.' }
    ] },
    mc: { total: 90, label: 'Machine coding, about 90 min', phases: [
      { a: 0, b: 10, name: 'Read, clarify', note: '<b>Minutes 0 to 10: read and clarify.</b> The problem is written out, often with sample input and output. Ask your questions now; later you will be heads-down coding.' },
      { a: 10, b: 20, name: 'Model', note: '<b>Minutes 10 to 20: model.</b> Decide the classes, the interfaces and the package layout before typing. Ten minutes here saves a rewrite at minute 60.' },
      { a: 20, b: 65, name: 'Build core', note: '<b>Minutes 20 to 65: build.</b> Get the main flows working end to end first, with simple storage in memory. Leave the optional extras for later.' },
      { a: 65, b: 80, name: 'Run, test', note: '<b>Minutes 65 to 80: run and test.</b> The code must run. Add a small demo or a few tests for the main flows and the edge cases. Code that does not run usually fails the round, however clean it looks.' },
      { a: 80, b: 90, name: 'Review', note: '<b>Minutes 80 to 90: review.</b> The interviewer reads your code and asks for an extension or a change. Clear names and small classes make this part short.' }
    ] }
  };
  var which = 'lld';
  var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'interview round timeline' });

  function draw(f) {
    var R = ROUNDS[which], P = R.phases, x0 = 84, x1 = 280, sc = (x1 - x0) / R.total, rowH = 36, y0 = 18;
    svg.setAttribute('viewBox', '0 0 440 ' + (y0 + P.length * rowH + 6));
    svg.textContent = '';
    svg.appendChild(k.s('text', { class: 'p00-tl-time', x: 4, y: 10, text: 'min' }));
    P.forEach(function (p, i) {
      var y = y0 + i * rowH, st = f.i === i ? 'active' : (f.i > i || f.i === P.length ? 'done' : '');
      svg.appendChild(k.s('rect', { class: 'p00-tl-track', x: x0, y: y + 4, width: x1 - x0, height: 20, rx: 5 }));
      svg.appendChild(k.s('rect', { class: 'p00-tl-bar' + (st ? ' s-' + st : ''), x: x0 + p.a * sc, y: y + 4, width: Math.max(4, (p.b - p.a) * sc), height: 20, rx: 5, style: f.i === -1 || st || f.i === P.length ? '' : 'opacity:.55' }));
      svg.appendChild(k.s('text', { class: 'p00-tl-time', x: 4, y: y + 19, text: p.a + '–' + p.b }));
      svg.appendChild(k.s('text', { class: 'p00-tl-name', x: x1 + 10, y: y + 19, text: p.name }));
    });
  }
  function frames() {
    var R = ROUNDS[which], f = [{ i: -1, note: '<b>' + R.label + '.</b> Each row is one part of the round; the bar shows when it happens and how long it takes. These are typical times, not rules: companies differ, so ask your recruiter. Press Play.' }];
    R.phases.forEach(function (p, i) { f.push({ i: i, note: p.note }); });
    f.push({ i: R.phases.length, note: which === 'lld'
      ? 'Done. About two thirds of the time goes to classes and code, and the last part is always a change to your design. Plan to finish the core early enough to have that time.'
      : 'Done. Half the slot is building, but the round is lost most often at the two ends: no model before coding, or code that does not run at the end.' });
    return f;
  }
  var player;
  body.appendChild(k.tools(k.seg([['lld', 'LLD round'], ['mc', 'Machine coding']], which, function (v) { which = v; player.set(frames()); }, {
    name: 'LLD round / Machine coding',
    help: 'Picks the kind of round. LLD round shows a typical 45-minute design discussion; Machine coding shows a typical 90-minute slot where the code must run. Compare where the time goes and what is judged in each part.'
  })));
  body.appendChild(k.stage(svg));
  player = k.player({ frames: frames(), draw: draw, interval: 2200 });
});

/* ---------- 4. Self-scoring rubric ---------- */
DSA.viz('p00-rubric', function (body, k) {
  var LABEL = ['weak', 'fair', 'strong'];
  var AREAS = [
    { n: 'Modelling', tip: 'Before drawing, list the use cases and the nouns in the problem. Page <a href="04-modelling-a-domain.html">04</a> shows how.' },
    { n: 'Responsibilities', tip: 'Give each class one job, and let the class that owns the data enforce its rules. Page <a href="05-design-principles.html">05</a> covers this.' },
    { n: 'Extensibility', tip: 'Find the thing most likely to change and put it behind an interface. Pages <a href="08-behavioural-patterns.html">08</a> and <a href="12-contracts-testing.html">12</a> help.' },
    { n: 'Correctness', tip: 'Write down the invariants and the illegal moves, and ask "what if two users do this at once?". Pages <a href="10-state-lifecycles.html">10</a> and <a href="11-concurrency.html">11</a> cover it.' },
    { n: 'Code quality', tip: 'Short methods, clear names, input checks, and one small test that runs. Page <a href="12-contracts-testing.html">12</a> covers it.' },
    { n: 'Communication', tip: 'Think aloud, say each trade-off, and give the interviewer a plan at the start. Page <a href="02-lld-round.html">02</a> has scripts.' }
  ];
  var score = AREAS.map(function () { return 1; });
  var rows = k.h('div', { class: 'p00-rows' });
  var total = k.h('div', { class: 'p00-total' });
  var meter = k.h('div', { class: 'viz-meter' }, k.h('i'));
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var els = AREAS.map(function (a, i) {
    var b = k.h('button', { type: 'button', class: 'p00-row', 'aria-label': a.n + ': tap to change the score' },
      k.h('span', { class: 'nm', text: a.n }), k.h('span', { class: 'dots' }, k.h('i'), k.h('i'), k.h('i')), k.h('span', { class: 'sc' }));
    b.addEventListener('click', function () { score[i] = (score[i] + 1) % 3; paint(); });
    rows.appendChild(b);
    return b;
  });
  function paint() {
    var sum = 0, low = 0;
    els.forEach(function (b, i) { b.setAttribute('data-s', score[i]); b.lastChild.textContent = LABEL[score[i]]; sum += score[i]; if (score[i] < score[low]) low = i; });
    var max = AREAS.length * 2, pct = Math.round(sum / max * 100);
    total.textContent = 'Total: ' + sum + ' of ' + max;
    meter.style.setProperty('--pct', pct + '%');
    meter.style.setProperty('--mc', sum >= 10 ? 'var(--v-done)' : sum >= 6 ? 'var(--v-compare)' : 'var(--v-bad)');
    var verdict = sum >= 10 && score[low] >= 1 ? '<b>Ready for a real round.</b> ' : score[low] === 0 ? '<b>One weak area can sink a round,</b> even with a good total. ' : '<b>Getting there.</b> ';
    var all = score.every(function (s) { return s === 2; });
    note.firstChild.innerHTML = all ? '<b>Strong everywhere.</b> Try a harder problem, or ask a friend to score you instead: people tend to score themselves kindly.'
      : verdict + 'Work on <b>' + AREAS[low].n + '</b> next. ' + AREAS[low].tip;
  }
  var reset = k.button('Reset', function () { score = AREAS.map(function () { return 1; }); paint(); });
  body.appendChild(k.tools(reset));
  body.appendChild(rows);
  body.appendChild(total);
  body.appendChild(meter);
  body.appendChild(note);
  k.explain('Tap a row', 'Each tap moves that area one step: weak, fair, strong, then back to weak. The total and the bar update, and the caption names your weakest area with the page that helps. Reset puts every area back to fair.', rows);
  paint();
});
