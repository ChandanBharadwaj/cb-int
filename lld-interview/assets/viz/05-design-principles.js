/* Widgets for pages/05-design-principles.html
   p05-solid    SOLID stepper: one checkout, five requirements; class diagram coloured by what you edit / add
   p05-lsp      substitution tester: payment subtype x caller x design; contract checks and a verdict
   p05-demeter  ask vs tell: sequence diagram of paying an order from the wallet (train wreck vs tell)
   p05-meter    move seven checkout jobs between classes; cohesion, coupling, files to read, worked out live
   p05-grasp    GRASP on the final checkout: tap a rule, see who gets the job and the tempting wrong home
   p05-tension  principles in tension: a toy cost model per tension, a slider for your situation, a verdict
   The classes and results shown here are the ones in code/05-design-principles/SolidCheckout.java and
   MorePrinciples.java (and the Python mirrors). The cost curves in p05-tension are a labelled toy model. */

(function () {
  if (document.getElementById('p05-style')) return;
  var st = document.createElement('style');
  st.id = 'p05-style';
  st.textContent =
    '.p05-req{margin:10px 0 0;padding:7px 12px;border-radius:9px;border:1px dashed var(--border);background:var(--bg-inset);font-size:.92rem;line-height:1.45}' +
    '.p05-req b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:6px}' +
    /* LSP tester */
    '.p05-call{font:600 .86rem var(--mono);padding:6px 10px;border-radius:8px;background:var(--bg-inset);color:var(--text);overflow-wrap:anywhere;margin-top:10px}' +
    '.p05-checks{display:grid;gap:6px;margin-top:8px}' +
    '.p05-chk{display:grid;grid-template-columns:8.2em minmax(0,1fr);gap:4px 10px;border:1.5px solid var(--l,var(--border));border-radius:9px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));font-size:.9rem;line-height:1.42}' +
    '.p05-chk > b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);padding-top:2px}' +
    '.p05-chk.s-dim{opacity:.6}' +
    '@media (max-width:560px){.p05-chk{grid-template-columns:minmax(0,1fr)}}' +
    '.p05-verdict{margin-top:8px;border:2px solid var(--l,var(--border));border-radius:10px;padding:8px 12px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));font-size:.95rem}' +
    '.p05-verdict h5{margin:0 0 3px;font:700 1rem var(--sans);color:var(--text)}' +
    '.p05-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;align-items:start}' +
    '@media (max-width:620px){.p05-grid{grid-template-columns:minmax(0,1fr)}}' +
    /* cohesion / coupling meter */
    '.p05-classes{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-top:10px}' +
    '.p05-cls{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:6px 9px 8px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));cursor:pointer;text-align:left;font:inherit;color:var(--text);display:block;width:100%;min-height:78px}' +
    '.p05-cls.empty{border-style:dashed;background:transparent;color:var(--text-soft)}' +
    '.p05-cls.target{box-shadow:0 0 0 2px color-mix(in srgb,var(--v-active) 35%,transparent)}' +
    '.p05-cls .nm{font:700 .86rem var(--mono);margin-bottom:2px;overflow-wrap:anywhere}' +
    '.p05-cls .sub{font:500 .76rem var(--sans);color:var(--text-soft);margin-bottom:5px}' +
    '.p05-jobs{display:flex;flex-wrap:wrap;gap:4px}' +
    '.p05-job{font:600 .78rem var(--sans);padding:3px 8px;border-radius:7px;border:1.5px solid var(--l,var(--v-idle-line));background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));cursor:pointer;text-align:left;line-height:1.25}' +
    '.p05-job small{display:block;font:500 .68rem var(--sans);opacity:.85}' +
    '.p05-meters{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 14px;margin-top:10px}' +
    '.p05-meters .lbl{display:flex;justify-content:space-between;font:650 .8rem var(--sans);color:var(--text-soft);margin-bottom:3px}' +
    '.p05-meters .lbl b{color:var(--text);font-family:var(--mono)}' +
    /* chart */
    '.p05-ax{stroke:var(--border-strong,var(--border));stroke-width:1.2}' +
    '.p05-grid-l{stroke:var(--border);stroke-width:1;stroke-dasharray:3 4}' +
    '.p05-tick{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p05-axt{fill:var(--text-soft);font:650 13px var(--sans)}' +
    '.p05-ser{fill:none;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}' +
    '.p05-ser.a{stroke:var(--v-frontier)}' +
    '.p05-ser.b{stroke:var(--v-compare)}' +
    '.p05-ser.c{stroke:var(--v-active);stroke-width:3.4}' +
    '.p05-dot{stroke:var(--bg-card);stroke-width:2}' +
    '.p05-dot.a{fill:var(--v-frontier)}.p05-dot.b{fill:var(--v-compare)}.p05-dot.c{fill:var(--v-active)}' +
    '.p05-now{stroke:var(--text);stroke-width:1.4;stroke-dasharray:4 3;opacity:.7}' +
    '.p05-cross{stroke:var(--v-done);stroke-width:2;stroke-dasharray:6 4}' +
    '.p05-crosst{fill:var(--text);font:700 13px var(--sans)}' +
    '.p05-rules .viz-btn.on{background:var(--v-active);color:var(--v-active-ink);border-color:var(--v-active)}';
  document.head.appendChild(st);
})();

function p05Set(el, base, state) { el.className = base + (state ? ' s-' + state : ''); }
function p05Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ---------- 1. SOLID stepper ---------- */
DSA.viz('p05-solid', function (body, k) {
  var letter = 'S', phase = 'before';
  var S = {
    S: {
      name: 'Single responsibility',
      req: 'Support: "Add the tax line to the receipt."',
      before: {
        classes: [
          { id: 'V0', name: 'OrderServiceV0', fields: ['- rows', '- outbox'], methods: ['+ placeOrder(cart, c, e)'], x: 220, y: 50 },
          { id: 'Cart', name: 'Cart', kind: 'record', methods: ['+ lines()'], x: 220, y: 185 }
        ],
        relations: [{ from: 'V0', to: 'Cart', type: 'dependency' }],
        states: { V0: 'bad' },
        code: 'String placeOrder(Cart cart,\n    String coupon, String email) {\n  long total = 0;      // pricing\n  for (Line l : cart.lines())\n    total += l.unitRupees() * l.qty();\n  if ("SAVE10".equals(coupon)) ...\n  String id = "O-" + (rows.size() + 1);\n  rows.add(id + ";" + email + ";"\n      + total);        // storage\n  outbox.add(email + " | Order " + id\n      + ": Rs " + total); // receipt\n  return id;\n}',
        mark: [10, 11],
        vars: { 'classes to edit': 1, 'new classes': 0, 'reasons to change in it': 3 },
        note: '<b>Smell:</b> "to add the tax line to the receipt, I must edit the class that also prices and saves orders." The receipt line (marked) sits in one method with marketing\'s pricing and the ops team\'s storage format, so three groups of people edit this one class, and a receipt test needs a cart and a store.'
      },
      after: {
        classes: [
          { id: 'C1', name: 'CheckoutV1', methods: ['+ placeOrder(...)'], x: 220, y: 40 },
          { id: 'PC', name: 'PriceCalculator', methods: ['+ total(cart, c)'], x: 85, y: 165 },
          { id: 'OS', name: 'OrderStore', methods: ['+ save(e, t)'], x: 220, y: 280 },
          { id: 'RM', name: 'ReceiptMailer', methods: ['+ send(e, id, t)'], x: 355, y: 165 }
        ],
        relations: [
          { from: 'C1', to: 'PC', type: 'association', directed: true },
          { from: 'C1', to: 'OS', type: 'association', directed: true },
          { from: 'C1', to: 'RM', type: 'association', directed: true }
        ],
        states: { RM: 'bad' },
        code: 'static final class ReceiptMailer {\n  final List<String> outbox =\n      new ArrayList<>();\n  void send(String email,\n      String orderId, long total) {\n    outbox.add(email + " | Order "\n        + orderId + ": Rs " + total);\n  }\n}',
        mark: [6, 7],
        vars: { 'classes to edit': 1, 'new classes': 0, 'reasons to change in it': 1 },
        note: '<b>After:</b> the tax line is an edit to <code>ReceiptMailer</code> alone (marked). Pricing and storage are in classes nobody opens for this change, and the receipt can be tested with one call: <code>new ReceiptMailer().send("a@x.in", "O-7", 99)</code>. <code>CheckoutV1</code> only runs the steps.'
      }
    },
    O: {
      name: 'Open/closed',
      req: 'Marketing: "Add buy-two-get-one-free. More coupon types are coming."',
      before: {
        classes: [
          { id: 'C1', name: 'CheckoutV1', methods: ['+ placeOrder(...)'], x: 220, y: 40 },
          { id: 'PC', name: 'PriceCalculator', methods: ['+ total(cart, coupon)'], x: 220, y: 165 }
        ],
        relations: [{ from: 'C1', to: 'PC', type: 'association', directed: true }],
        states: { PC: 'bad' },
        code: 'long total(Cart cart, String coupon) {\n  long subtotal = cart.subtotal();\n  if ("SAVE10".equals(coupon))\n    return subtotal * 90 / 100;\n  if ("FLAT50".equals(coupon))\n    return Math.max(0, subtotal - 50);\n  // B2G1 would be a third if, here\n  return subtotal;\n}',
        mark: [3, 4, 5, 6, 7],
        vars: { 'classes to edit': 1, 'new classes': 0, 'working coupons to retest': 2 },
        note: '<b>Smell:</b> "to add a coupon type, I must edit <code>PriceCalculator</code> and retest every coupon that already works." Each type is one more branch in one growing method (marked), and every branch is a chance to break the others.'
      },
      after: {
        classes: [
          { id: 'PC2', name: 'PriceCalculatorV2', fields: ['- byCode: Map'], x: 105, y: 45 },
          { id: 'D', name: 'Discount', kind: 'interface', methods: ['+ apply(cart, sub)'], x: 330, y: 45 },
          { id: 'P', name: 'PercentOff', x: 75, y: 185 },
          { id: 'F', name: 'FlatOff', x: 220, y: 185 },
          { id: 'B', name: 'BuyTwoGetOne', x: 365, y: 185 }
        ],
        relations: [
          { from: 'PC2', to: 'D', type: 'association', directed: true, toMult: '*' },
          { from: 'P', to: 'D', type: 'implements' },
          { from: 'F', to: 'D', type: 'implements' },
          { from: 'B', to: 'D', type: 'implements' }
        ],
        states: { B: 'done' },
        code: 'record BuyTwoGetOne()\n    implements Discount {\n  public long apply(Cart cart,\n                    long subtotal) {\n    long free = 0;\n    for (Line l : cart.lines())\n      free += (l.qty() / 3)\n              * l.unitRupees();\n    return subtotal - free;\n  }\n}',
        mark: [1, 2],
        vars: { 'classes to edit': 0, 'new classes': 1, 'lines of wiring': 1 },
        note: '<b>After:</b> buy-two-get-one is a new class behind <code>Discount</code> (green). <code>PercentOff</code>, <code>FlatOff</code> and the calculator are not opened, so they cannot break. The only other change is one entry in the map built at start-up. For the cart in the code files (3 teas at Rs 200, a mug at Rs 150), the total is Rs 550.'
      }
    },
    L: {
      name: 'Liskov substitution',
      req: 'Finance: "A customer returns one item: refund Rs 200 of a Rs 500 charge."',
      before: {
        classes: [
          { id: 'RD', name: 'ReturnsDesk', methods: ['+ refundItem(p, id, rs)'], x: 105, y: 45 },
          { id: 'PM', name: 'PaymentMethod', kind: 'interface', methods: ['+ charge(rs)', '+ refund(id, rs)'], x: 330, y: 45 },
          { id: 'CP', name: 'CardPayment', x: 105, y: 185 },
          { id: 'COD', name: 'CashOnDelivery', x: 330, y: 185 },
          { id: 'GC', name: 'GiftCardPayment', x: 105, y: 300 },
          { id: 'WP', name: 'WalletPayment', x: 330, y: 300 }
        ],
        relations: [
          { from: 'RD', to: 'PM', type: 'dependency' },
          { from: 'CP', to: 'PM', type: 'implements' },
          { from: 'COD', to: 'PM', type: 'implements' },
          { from: 'GC', to: 'CP', type: 'inherits' },
          { from: 'WP', to: 'CP', type: 'inherits' }
        ],
        states: { RD: 'bad', COD: 'bad', GC: 'bad', WP: 'bad' },
        code: 'static final class CashOnDelivery\n    implements PaymentMethod {\n  public long refund(String chargeId,\n                     long rupees) {\n    throw new\n      UnsupportedOperationException(\n        "cash cannot be refunded online");\n  }\n}',
        mark: [5, 6, 7],
        vars: { 'subtypes that break the contract': 3, 'instanceof checks the desk needs': 3 },
        note: '<b>Smell:</b> "the returns desk works for cards and fails for three other types; to fix it I must add <code>instanceof</code> checks to a class meant to work with any <code>PaymentMethod</code>." Cash throws, the gift card refuses a partial refund, the wallet keeps a fee. Each one breaks a promise of the interface. The substitution tester below runs each case.'
      },
      after: {
        classes: [
          { id: 'PAY', name: 'Payment', kind: 'interface', methods: ['+ charge(rs)'], x: 220, y: 40 },
          { id: 'CASH', name: 'Cash', x: 75, y: 165 },
          { id: 'REF', name: 'Refundable', kind: 'interface', methods: ['+ refund(id, rs)'], x: 330, y: 165 },
          { id: 'RD2', name: 'ReturnsDeskV2', x: 90, y: 290 },
          { id: 'CARD', name: 'Card', x: 250, y: 290 },
          { id: 'GIFT', name: 'GiftCard', x: 375, y: 290 }
        ],
        relations: [
          { from: 'CASH', to: 'PAY', type: 'implements' },
          { from: 'REF', to: 'PAY', type: 'inherits' },
          { from: 'RD2', to: 'REF', type: 'dependency' },
          { from: 'CARD', to: 'REF', type: 'implements' },
          { from: 'GIFT', to: 'REF', type: 'implements' }
        ],
        states: { PAY: 'done', REF: 'done' },
        code: 'interface Payment {\n  String charge(long rupees);\n}\n/* pre: 1 <= rupees <= what is left\n   post: exactly rupees go back */\ninterface Refundable extends Payment {\n  long refund(String chargeId,\n              long rupees);\n}\nstatic final class Cash\n    implements Payment { ... }',
        mark: [6, 7, 8],
        vars: { 'subtypes that break the contract': 0, 'instanceof checks the desk needs': 0 },
        note: '<b>After:</b> two new interfaces (green). Only types that can keep the refund promise implement <code>Refundable</code>. <code>Cash</code> has no refund method to throw from, so handing it to the desk is a compile error, not a crash at the till. <code>GiftCard</code> now puts a partial refund back on the card. The desk needs no <code>instanceof</code>.'
      }
    },
    I: {
      name: 'Interface segregation',
      req: 'Finance: "Add exportCsv() for the monthly report."',
      before: {
        classes: [
          { id: 'CO', name: 'Checkout', x: 70, y: 40 },
          { id: 'SR', name: 'SalesReport', x: 220, y: 40 },
          { id: 'CJ', name: 'CleanupJob', x: 370, y: 40 },
          { id: 'FAT', name: 'OrderRepositoryFat', kind: 'interface', methods: ['+ save(e, t)', '+ find(id)', '+ byCustomer(e)', '+ salesFor(month)', '+ purgeBefore(day)'], x: 220, y: 175 },
          { id: 'IMO', name: 'InMemoryOrders', x: 105, y: 320 },
          { id: 'FK', name: 'FakeOrdersFat', x: 335, y: 320 }
        ],
        relations: [
          { from: 'CO', to: 'FAT', type: 'dependency' },
          { from: 'SR', to: 'FAT', type: 'dependency' },
          { from: 'CJ', to: 'FAT', type: 'dependency' },
          { from: 'IMO', to: 'FAT', type: 'implements' },
          { from: 'FK', to: 'FAT', type: 'implements' }
        ],
        states: { FAT: 'bad', IMO: 'bad', FK: 'bad' },
        code: 'class FakeOrdersFat\n    implements OrderRepositoryFat {\n  public String save(String e, long t)\n    { saved.add(e); return "O-1"; }\n  public Optional<OrderRow> find(..)\n    { throw new Unsupported...(); }\n  public List<OrderRow> byCustomer(..)\n    { throw new Unsupported...(); }\n  public long salesFor(..)\n    { throw new Unsupported...(); }\n  public int purgeBefore(..)\n    { throw new Unsupported...(); }\n}',
        mark: [5, 6, 7, 8, 9, 10, 11, 12],
        vars: { 'files to edit': 3, 'of them used by checkout': 2, 'stub methods in its fake': 4 },
        note: '<b>Smell:</b> "the checkout uses one method, yet its test fake has four methods that only throw (marked), and finance\'s new <code>exportCsv()</code> forces an edit to that fake." Every caller depends on all five methods, so a change for one caller reaches all of them.'
      },
      after: {
        classes: [
          { id: 'CO', name: 'Checkout', x: 70, y: 40 },
          { id: 'SP', name: 'SupportScreen', x: 220, y: 40 },
          { id: 'SR', name: 'SalesReport', x: 370, y: 40 },
          { id: 'OW', name: 'OrderWriter', kind: 'interface', x: 70, y: 160 },
          { id: 'OR', name: 'OrderReader', kind: 'interface', x: 220, y: 160 },
          { id: 'OA', name: 'OrderAdmin', kind: 'interface', x: 370, y: 160 },
          { id: 'IMO', name: 'InMemoryOrders', x: 290, y: 285 },
          { id: 'FK', name: 'fake (lambda)', x: 70, y: 285 }
        ],
        relations: [
          { from: 'CO', to: 'OW', type: 'dependency' },
          { from: 'SP', to: 'OR', type: 'dependency' },
          { from: 'SR', to: 'OA', type: 'dependency' },
          { from: 'IMO', to: 'OW', type: 'implements' },
          { from: 'IMO', to: 'OR', type: 'implements' },
          { from: 'IMO', to: 'OA', type: 'implements' },
          { from: 'FK', to: 'OW', type: 'implements' }
        ],
        states: { OA: 'bad', IMO: 'bad' },
        code: 'interface OrderWriter {\n  String save(String email,\n              long total);\n}\ninterface OrderAdmin {\n  long salesFor(YearMonth month);\n  int purgeBefore(LocalDate day);\n  // exportCsv() goes here\n}\n// the checkout\'s fake:\nOrderWriter fake = (e, t) -> "O-1";',
        mark: [5, 6, 7, 8, 9],
        vars: { 'files to edit': 2, 'of them used by checkout': 0, 'stub methods in its fake': 0 },
        note: '<b>After:</b> one interface per kind of caller. <code>exportCsv()</code> goes into <code>OrderAdmin</code> and its one implementation (red). The checkout, its one-line fake and the support screen are not touched. <code>InMemoryOrders</code> still implements all three, so nothing was lost.'
      }
    },
    D: {
      name: 'Dependency inversion',
      req: 'Product: "Send receipts by SMS too." Team: "Test checkout without a database."',
      before: {
        classes: [
          { id: 'C1', name: 'CheckoutV1', methods: ['+ placeOrder(...)'], x: 220, y: 40 },
          { id: 'OS', name: 'OrderStore', x: 90, y: 170 },
          { id: 'RM', name: 'ReceiptMailer', x: 350, y: 170 },
          { id: 'SMS', name: 'SmsSender', x: 350, y: 285 }
        ],
        relations: [
          { from: 'C1', to: 'OS', type: 'association', directed: true, label: 'new' },
          { from: 'C1', to: 'RM', type: 'association', directed: true, label: 'new' },
          { from: 'C1', to: 'SMS', type: 'association', directed: true }
        ],
        states: { C1: 'bad', SMS: 'done' },
        code: 'static final class CheckoutV1 {\n  private final PriceCalculator prices\n      = new PriceCalculator();\n  final OrderStore store\n      = new OrderStore();\n  final ReceiptMailer mailer\n      = new ReceiptMailer();\n  ...\n}',
        mark: [4, 5, 6, 7],
        vars: { 'classes to edit': 1, 'new classes': 1, 'test without a database': 'no' },
        note: '<b>Smell:</b> "to send SMS I must edit the checkout, and to test it I need a real store and mailer." The business steps create their own details with <code>new</code> (marked), so the arrows point from the policy down to the details, and every new detail is an edit to the policy.'
      },
      after: {
        classes: [
          { id: 'CO', name: 'Checkout', methods: ['+ placeOrder(...)'], x: 220, y: 40 },
          { id: 'OW', name: 'OrderWriter', kind: 'interface', x: 90, y: 165 },
          { id: 'RS', name: 'ReceiptSender', kind: 'interface', x: 340, y: 165 },
          { id: 'IMO', name: 'InMemoryOrders', x: 80, y: 290 },
          { id: 'ER', name: 'EmailReceipts', x: 258, y: 290 },
          { id: 'SR', name: 'SmsReceipts', x: 375, y: 395 }
        ],
        relations: [
          { from: 'CO', to: 'OW', type: 'association', directed: true },
          { from: 'CO', to: 'RS', type: 'association', directed: true },
          { from: 'IMO', to: 'OW', type: 'implements' },
          { from: 'ER', to: 'RS', type: 'implements' },
          { from: 'SR', to: 'RS', type: 'implements' }
        ],
        states: { SR: 'done' },
        code: 'interface ReceiptSender {\n  void send(String email,\n      String orderId, long total);\n}\nCheckout(PriceCalculatorV2 prices,\n         OrderWriter orders,\n         ReceiptSender receipts) {...}\n// wiring, in main:\nnew Checkout(prices, orders,\n             new SmsReceipts());',
        mark: [9, 10],
        vars: { 'classes to edit': 0, 'new classes': 1, 'test without a database': 'yes, a lambda' },
        note: '<b>After:</b> the checkout owns two interfaces and receives the objects behind them. <code>SmsReceipts</code> is a new class (green) that points <em>up</em> at <code>ReceiptSender</code>: the arrow flipped, which is the inversion. Choosing SMS is one line in the wiring (marked), and a test passes lambdas instead of a database.'
      }
    }
  };

  var reqEl = k.h('div', { class: 'p05-req' });
  var diag = k.h('div');
  var codeBox = k.h('div');
  var vars = k.vars();
  var note = p05Note(k);

  function show() {
    var p = S[letter], s = p[phase];
    reqEl.innerHTML = '<b>' + letter + ' · ' + p.name + '</b> Next requirement: ' + p.req;
    var cd = k.classDiagram({ label: p.name + ', ' + phase, classes: s.classes, relations: s.relations, maxBox: 200 });
    cd.set(s.states);
    diag.textContent = '';
    diag.appendChild(k.stage(cd.el));
    var c = k.code(s.code);
    c.line(s.mark);
    codeBox.textContent = '';
    codeBox.appendChild(c.el);
    vars.set(s.vars);
    note.say(s.note);
  }

  body.appendChild(k.tools(
    k.seg([['S', 'S'], ['O', 'O'], ['L', 'L'], ['I', 'I'], ['D', 'D']], letter, function (v) { letter = v; show(); }, {
      name: 'S / O / L / I / D',
      help: 'Picks the principle, and with it the next requirement that arrives for the checkout. The diagram, the code and the chips switch to that step of the same growing codebase, so you can follow it from S to D.'
    }),
    k.seg([['before', 'Before'], ['after', 'After']], phase, function (v) { phase = v; show(); }, {
      name: 'Before / After',
      help: 'Shows the design before and after applying the principle. Watch the red boxes (classes you must edit for the requirement): the after version should need fewer edits to old code, often none, and add green new classes instead.'
    })
  ));
  body.appendChild(reqEl);
  body.appendChild(diag);
  body.appendChild(k.legend([['bad', 'must edit (or breaks)'], ['done', 'new class you add'], ['', 'untouched']]));
  body.appendChild(vars.el);
  body.appendChild(codeBox);
  body.appendChild(note);
  show();
});

/* ---------- 2. LSP substitution tester ---------- */
DSA.viz('p05-lsp', function (body, k) {
  var sub = 'gift', caller = 'part', design = 'before';
  var NAMES = {
    before: { card: 'CardPayment', cod: 'CashOnDelivery', gift: 'GiftCardPayment', wallet: 'WalletPayment' },
    after: { card: 'Card', cod: 'Cash', gift: 'GiftCard', wallet: 'Wallet' }
  };
  var CODE = {
    before: {
      card: 'public long refund(String id,\n                   long rupees) {\n  long rest = left.getOrDefault(id, 0L);\n  if (rupees < 1 || rupees > rest)\n    throw new IllegalArgument...();\n  left.put(id, rest - rupees);\n  return rupees;\n}',
      cod: 'public long refund(String id,\n                   long rupees) {\n  throw new\n    UnsupportedOperationException(\n      "cash cannot be refunded online");\n}',
      gift: '@Override\npublic long refund(String id,\n                   long rupees) {\n  if (rupees != left.getOrDefault(id, 0L))\n    throw new IllegalArgumentException(\n      "full amount only");\n  return super.refund(id, rupees);\n}',
      wallet: '@Override\npublic long refund(String id,\n                   long rupees) {\n  super.refund(id, rupees);\n  return Math.max(0, rupees - 10);\n  // a Rs 10 fee nobody asked for\n}'
    },
    after: {
      card: 'final class Card implements Refundable {\n  public long refund(String id,\n                     long rupees) {\n    // same checks as before\n    left.put(id, rest - rupees);\n    return rupees;\n  }\n}',
      cod: 'final class Cash implements Payment {\n  public String charge(long rupees) {\n    return "cod-1";\n  }\n  // no refund method at all\n}\n\ndesk2.refundItem(cash, id, 200);\n// error: Cash cannot be converted\n//        to Refundable',
      gift: 'public long refund(String id,\n                   long rupees) {\n  long rest = left.getOrDefault(id, 0L);\n  if (rupees < 1 || rupees > rest)\n    throw new IllegalArgument...();\n  left.put(id, rest - rupees);\n  balance += rupees;  // back on card\n  return rupees;\n}',
      wallet: '// the fee is no longer hidden in\n// refund: if the business wants one,\n// it is its own line at checkout.\npublic long refund(String id,\n                   long rupees) {\n  // same checks as Card\n  return rupees;\n}'
    }
  };

  var callEl = k.h('div', { class: 'p05-call' });
  var checks = k.h('div', { class: 'p05-checks' });
  var verdict = k.h('div');
  var codeBox = k.h('div');
  var vars = k.vars();
  var note = p05Note(k);

  function row(label, state, html) {
    var d = k.h('div', {}, k.h('b', { text: label }), k.h('div', { html: html }));
    p05Set(d, 'p05-chk', state);
    return d;
  }

  /* run the call the way the code files do and report each contract check */
  function run() {
    var ask = caller === 'part' ? 200 : 500, charged = 500;
    var r = { ask: ask, back: null, threw: null, compile: true, pre: 'done', post: 'done', exc: 'done', notes: {} };
    r.notes.pre = 'The caller sends Rs ' + ask + ' of a Rs ' + charged + ' charge. The contract allows 1 to ' + charged + ', so the subtype must accept it.';
    r.notes.post = 'The contract promises exactly Rs ' + ask + ' back.';
    r.notes.exc = 'The contract names one exception: an amount out of range. Nothing else may be thrown.';
    if (design === 'before') {
      if (sub === 'card') { r.back = ask; }
      else if (sub === 'cod') { r.threw = 'UnsupportedOperationException'; }
      else if (sub === 'gift') { if (ask !== charged) r.threw = 'IllegalArgumentException: full amount only'; else r.back = ask; }
      else { r.back = Math.max(0, ask - 10); }
    } else {
      if (sub === 'cod') r.compile = false;
      else r.back = ask;
    }
    if (!r.compile) {
      r.pre = r.post = r.exc = 'dim';
      r.notes.pre = 'Not reached: <code>Cash</code> is a <code>Payment</code>, not a <code>Refundable</code>.';
      r.notes.post = 'Not reached.';
      r.notes.exc = 'Not reached. The mistake is caught by <code>javac</code>, before any customer sees it.';
      return r;
    }
    if (r.threw) {
      var isPre = /full amount/.test(r.threw);
      r.pre = isPre ? 'bad' : 'done';
      if (isPre) r.notes.pre += ' <b>Refused:</b> this subtype demands the full amount. A stronger precondition.';
      r.post = 'dim'; r.notes.post = 'Not reached: the call threw.';
      r.exc = 'bad'; r.notes.exc = '<b>Threw <code>' + r.threw.split(':')[0] + '</code></b> for a call the contract allows.';
      return r;
    }
    if (r.back !== ask) { r.post = 'bad'; r.notes.post += ' <b>Got Rs ' + r.back + '.</b> The subtype promises less: a weaker postcondition.'; }
    else r.notes.post += ' Got Rs ' + r.back + '.';
    return r;
  }

  function show() {
    var r = run(), nm = NAMES[design][sub];
    callEl.textContent = (design === 'before' ? 'desk' : 'desk2') + '.refundItem(new ' + nm + '(), "ch-1", ' + r.ask + ')';
    checks.textContent = '';
    checks.appendChild(row('Precondition', r.pre, r.notes.pre));
    checks.appendChild(row('Postcondition', r.post, r.notes.post));
    checks.appendChild(row('Exceptions', r.exc, r.notes.exc));
    var ok = r.compile && r.pre === 'done' && r.post === 'done' && r.exc === 'done';
    var title, text, state;
    if (!r.compile) {
      title = 'Caught by the compiler'; state = 'compare';
      text = 'The returns desk now asks for a <code>Refundable</code>, and cash is not one. Cash returns go another way (a bank transfer, outside this code). The type system stops the wrong substitution instead of the till.';
    } else if (ok) {
      var lucky = design === 'before' && sub === 'gift';
      title = lucky ? 'Passes, for this caller only' : nm + ' is a real substitute'; state = lucky ? 'compare' : 'done';
      text = lucky
        ? 'It passes, but only because this caller refunds the whole charge. Switch the caller to "Refund Rs 200 of 500" and it breaks. A subtype can pass every test you happened to write and still break LSP.'
        : design === 'before' && sub === 'card'
          ? 'It does exactly what the interface promises, for any amount the contract allows.'
          : 'It keeps the contract for any amount from 1 to the charge.' + (sub === 'gift' ? ' The refunded part goes back on the card as balance.' : sub === 'wallet' ? ' The wallet no longer keeps a hidden fee.' : '');
    } else {
      state = 'bad';
      title = 'LSP broken: ' + (r.pre === 'bad' ? 'stronger precondition' : r.post === 'bad' ? 'weaker postcondition' : 'new exception');
      text = r.pre === 'bad' ? 'A caller that follows the parent\'s rules is refused. The desk would need <code>if (p instanceof GiftCardPayment)</code>.'
        : r.post === 'bad' ? 'The call "works", returns normally and quietly gives the customer less. This is the hardest kind to notice: no exception, no log line.'
        : 'A method the interface offers is not really there. The interface promised more than this type can do; split it.';
    }
    verdict.textContent = '';
    var v = k.h('div', {}, k.h('h5', { text: title }), k.h('div', { html: text }));
    p05Set(v, 'p05-verdict', state);
    verdict.appendChild(v);
    var c = k.code(CODE[design][sub]);
    codeBox.textContent = '';
    codeBox.appendChild(c.el);
    vars.set({ charged: 'Rs 500', asked: 'Rs ' + r.ask, 'came back': !r.compile ? 'does not compile' : r.threw ? 'exception' : 'Rs ' + r.back });
    note.say(design === 'before'
      ? 'Before: every type implements <code>PaymentMethod</code>, so the compiler accepts all four. Only running the call shows which ones keep the contract.'
      : 'After: <code>Payment</code> for charging, <code>Refundable</code> for refunding. Every type that claims <code>Refundable</code> keeps its contract; the one that cannot does not claim it.');
  }

  body.appendChild(k.tools(
    k.seg([['card', 'Card'], ['cod', 'Cash on delivery'], ['gift', 'Gift card'], ['wallet', 'Wallet']], sub, function (v) { sub = v; show(); }, {
      name: 'Payment type',
      help: 'Picks the subtype handed to the returns desk in place of the interface. The checks below re-run the call; each before-version breaks the contract in a different way (throws, demands more, gives back less).'
    }),
    k.seg([['part', 'Refund Rs 200 of 500'], ['full', 'Refund all Rs 500']], caller, function (v) { caller = v; show(); }, {
      name: 'Caller',
      help: 'Picks what the caller asks for. Both requests are allowed by the contract. Compare the gift card under both: it passes the full refund and fails the partial one, which is why a few passing tests do not prove a subtype is safe.'
    }),
    k.seg([['before', 'Before'], ['after', 'After the split']], design, function (v) { design = v; show(); }, {
      name: 'Before / After the split',
      help: 'Switches from one PaymentMethod interface to Payment plus Refundable. After the split every refundable type keeps the contract, and cash no longer compiles at the desk, so the error moves from the till to the compiler.'
    })
  ));
  body.appendChild(callEl);
  var grid = k.h('div', { class: 'p05-grid' }, k.h('div', {}, checks, verdict), k.h('div', {}, codeBox));
  body.appendChild(grid);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['done', 'contract kept'], ['bad', 'contract broken'], ['compare', 'needs a closer look']]));
  body.appendChild(note);
  show();
});

/* ---------- 3. Law of Demeter: ask vs tell ---------- */
DSA.viz('p05-demeter', function (body, k) {
  var mode = 'ask', seq, player;
  var stage = k.stage();
  var vars = k.vars();
  var ACT = [{ id: 'co', name: 'Checkout' }, { id: 'or', name: 'Order' }, { id: 'cu', name: 'Customer' }, { id: 'wa', name: 'Wallet' }];
  var M = {
    ask: [
      { from: 'co', to: 'or', text: 'getCustomer()', note: 'The checkout asks the order for its customer. So far it knows one class: <code>Order</code>.' },
      { from: 'or', to: 'co', text: 'customer', kind: 'return', note: 'It gets a <code>Customer</code> back, and now depends on that class too.' },
      { from: 'co', to: 'cu', text: 'getWallet()', note: 'It reaches through the customer for the wallet: a second carriage of the train wreck <code>order.getCustomer().getWallet()</code>.' },
      { from: 'cu', to: 'co', text: 'wallet', kind: 'return', note: 'Now the checkout depends on <code>Wallet</code> as well: three classes for one payment.' },
      { from: 'co', to: 'wa', text: 'getBalance()', note: 'It asks for the balance, to decide for the wallet whether the payment is allowed.' },
      { from: 'wa', to: 'co', text: '500', kind: 'return', note: 'The wallet hands over its data: Rs 500.' },
      { from: 'co', to: 'co', text: '500 >= 300?', kind: 'self', note: 'The rule "never go below zero" runs in the <b>checkout</b>. Any other caller (a refund job, an admin screen) must copy it, and one will forget.' },
      { from: 'co', to: 'wa', text: 'setBalance(200)', note: 'The checkout writes the new balance itself. <code>setBalance</code> is open to every caller, so <code>setBalance(-1000)</code> also works.' },
      { from: 'wa', to: 'co', text: 'ok', kind: 'return', note: '<b>Done, with three dependencies.</b> If wallets move into a ledger service, this caller and every other train wreck like it must change.' }
    ],
    tell: [
      { from: 'co', to: 'or', text: 'payFromWallet()', note: 'The checkout tells the order what it wants. It knows one class: <code>Order</code>.' },
      { from: 'or', to: 'cu', text: 'pay(300)', note: 'The order knows its customer (its own field) and tells it to pay the total.' },
      { from: 'cu', to: 'wa', text: 'debit(300)', note: 'The customer knows its wallet (its own field) and tells it to debit Rs 300.' },
      { from: 'wa', to: 'wa', text: '300 <= 500?', kind: 'self', note: 'The rule "never go below zero" runs <b>inside the wallet</b>, next to the balance. No caller can skip it, because there is no setter.' },
      { from: 'wa', to: 'cu', text: 'ok', kind: 'return', note: 'Balance is now Rs 200. Paying again for Rs 300 would be refused here, and the code files assert that the balance stays at 200.' },
      { from: 'cu', to: 'or', text: 'ok', kind: 'return', note: 'Each object talked only to its own field: no reaching through.' },
      { from: 'or', to: 'co', text: 'paid', kind: 'return', note: '<b>Done, with one dependency.</b> If wallets move into a ledger service, only <code>Customer</code> changes; the checkout does not.' }
    ]
  };

  function build() {
    var msgs = M[mode];
    seq = k.sequence({ label: mode === 'ask' ? 'ask: the checkout reaches through to the wallet' : 'tell: each object tells its neighbour', actors: ACT, messages: msgs });
    stage.textContent = '';
    stage.appendChild(seq.el);
    var frames = [{ i: -1, note: mode === 'ask' ? '<b>Ask.</b> The checkout pays a Rs 300 order from a wallet holding Rs 500 by asking each object for the next one. Step through it.' : '<b>Tell.</b> The same payment, but each object tells its neighbour what to do. Step through it.', known: [], bal: 500, rule: '…' }];
    var known = [], bal = 500, rule = '…';
    msgs.forEach(function (m, i) {
      if (m.from === 'co' && m.to !== 'co' && m.kind !== 'return' && known.indexOf(m.to) < 0) known.push(m.to);
      if (/setBalance|debit/.test(m.text)) bal = 200;
      if (m.kind === 'self') rule = m.from === 'co' ? 'Checkout' : 'Wallet';
      frames.push({ i: i, note: m.note, known: known.slice(), bal: bal, rule: rule });
    });
    return frames;
  }
  function draw(f) {
    seq.show(f.i);
    var nm = { or: 'Order', cu: 'Customer', wa: 'Wallet' };
    vars.set({ 'classes Checkout calls': f.known.length ? f.known.map(function (x) { return nm[x]; }).join(', ') : 'none yet', balance: 'Rs ' + f.bal, 'balance rule runs in': f.rule });
  }
  body.appendChild(k.tools(
    k.seg([['ask', 'Ask (train wreck)'], ['tell', 'Tell, don\'t ask']], mode, function (v) { mode = v; player.set(build()); }, {
      name: 'Ask / Tell',
      help: 'Switches between the checkout reaching through order, customer and wallet, and the version where each object tells its neighbour. Watch the "classes Checkout calls" chip: three against one, and where the balance rule runs.'
    })
  ));
  body.appendChild(vars.el);
  body.appendChild(stage);
  player = k.player({ frames: build(), draw: draw, interval: 2000 });
});

/* ---------- 4. Cohesion and coupling meter ---------- */
DSA.viz('p05-meter', function (body, k) {
  var JOBS = [
    { id: 'place', t: 'placeOrder', s: 'runs the use case', g: 'flow', needs: ['coupon', 'write', 'send'], solo: 'CheckoutService' },
    { id: 'sum', t: 'add up the lines', s: 'pricing', g: 'pricing', needs: [], solo: 'LineAdder' },
    { id: 'coupon', t: 'apply the coupon', s: 'pricing', g: 'pricing', needs: ['sum'], solo: 'CouponApplier' },
    { id: 'nextId', t: 'pick the next id', s: 'storage', g: 'storage', needs: [], solo: 'IdGenerator' },
    { id: 'write', t: 'write the order row', s: 'storage', g: 'storage', needs: ['nextId'], solo: 'RowWriter' },
    { id: 'format', t: 'format the receipt', s: 'receipt', g: 'receipt', needs: [], solo: 'ReceiptFormatter' },
    { id: 'send', t: 'send the email', s: 'receipt', g: 'receipt', needs: ['format'], solo: 'EmailSender' }
  ];
  var GROUPNAME = { flow: 'CheckoutService', pricing: 'PriceCalculator', storage: 'OrderStore', receipt: 'ReceiptMailer' };
  var PRESETS = {
    one: { place: 0, sum: 0, coupon: 0, nextId: 0, write: 0, format: 0, send: 0 },
    reason: { place: 0, sum: 1, coupon: 1, nextId: 2, write: 2, format: 3, send: 3 },
    tiny: { place: 0, sum: 1, coupon: 2, nextId: 3, write: 4, format: 5, send: 6 }
  };
  var at, sel = null, preset = 'one';
  var byId = {}; JOBS.forEach(function (j) { byId[j.id] = j; });
  var grid = k.h('div', { class: 'p05-classes' });
  var meters = k.h('div', { class: 'p05-meters' });
  var note = p05Note(k);

  function classes() {
    var m = {};
    JOBS.forEach(function (j) { (m[at[j.id]] = m[at[j.id]] || []).push(j); });
    return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return { c: c, jobs: m[c] }; });
  }
  function nameOf(cl, all) {
    var gs = {}; cl.jobs.forEach(function (j) { gs[j.g] = 1; });
    var keys = Object.keys(gs);
    if (keys.length === 1) {
      var g = keys[0], total = JOBS.filter(function (j) { return j.g === g; }).length;
      return cl.jobs.length === total ? GROUPNAME[g] : cl.jobs[0].solo;
    }
    if (cl.jobs.some(function (j) { return j.g === 'flow'; })) return 'OrderService';
    return 'Helper' + (all.indexOf(cl) + 1);
  }
  function cohesion(cl) {
    var n = cl.jobs.length; if (n < 2) return 1;
    var same = 0, pairs = 0;
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) { pairs++; if (cl.jobs[a].g === cl.jobs[b].g && cl.jobs[a].g !== 'flow') same++; }
    return same / pairs;
  }
  function reasons(cl) {
    var gs = {}; cl.jobs.forEach(function (j) { if (j.g !== 'flow') gs[j.g] = 1; });
    return Math.max(1, Object.keys(gs).length);
  }
  function metrics(cls) {
    var coh = 0; cls.forEach(function (c) { coh += cohesion(c); });
    coh = coh / cls.length;
    var deps = {};
    JOBS.forEach(function (j) { j.needs.forEach(function (n) { if (at[j.id] !== at[n]) deps[at[j.id] + '>' + at[n]] = 1; }); });
    var maxR = 0; cls.forEach(function (c) { maxR = Math.max(maxR, reasons(c)); });
    return { coh: coh, coup: Object.keys(deps).length, files: cls.length, reasons: maxR };
  }
  function meter(label, val, pct, good) {
    return k.h('div', {},
      k.h('div', { class: 'lbl' }, k.h('span', { text: label }), k.h('b', { text: val })),
      k.h('div', { class: 'viz-meter', style: { '--pct': Math.round(pct * 100) + '%', '--mc': good ? 'var(--v-done)' : 'var(--v-bad)' } }, k.h('i')));
  }
  function render() {
    var cls = classes();
    grid.textContent = '';
    var used = cls.map(function (c) { return c.c; }), free = 0;
    while (used.indexOf(free) >= 0) free++;
    var cards = cls.concat(cls.length < 7 ? [{ c: free, jobs: [], empty: true }] : []);
    cards.forEach(function (cl) {
      var card = k.h('button', { type: 'button', onclick: function () { drop(cl.c); } });
      if (cl.empty) {
        card.appendChild(k.h('div', { class: 'nm', text: '+ new class' }));
        card.appendChild(k.h('div', { class: 'sub', text: 'tap here to move the selected job into a class of its own' }));
        card.className = 'p05-cls empty' + (sel ? ' target' : '');
      } else {
        var c = cohesion(cl);
        card.appendChild(k.h('div', { class: 'nm', text: nameOf(cl, cls) }));
        card.appendChild(k.h('div', { class: 'sub', text: 'cohesion ' + Math.round(c * 100) + '% · ' + reasons(cl) + ' reason' + (reasons(cl) > 1 ? 's' : '') + ' to change' }));
        var jobs = k.h('div', { class: 'p05-jobs' });
        cl.jobs.forEach(function (j) {
          var b = k.h('span', { class: 'p05-job', role: 'button', tabindex: '0', onclick: function (e) { e.stopPropagation(); pick(j.id); } }, j.t, k.h('small', { text: j.s }));
          p05Set(b, 'p05-job', sel === j.id ? 'active' : null);
          jobs.appendChild(b);
        });
        card.appendChild(jobs);
        p05Set(card, 'p05-cls' + (sel && at[sel] !== cl.c ? ' target' : ''), c < 0.5 ? 'bad' : null);
      }
      grid.appendChild(card);
    });
    var m = metrics(cls);
    meters.textContent = '';
    meters.appendChild(meter('Cohesion (higher is better)', Math.round(m.coh * 100) + '%', m.coh, m.coh >= 0.75));
    meters.appendChild(meter('Coupling: class-to-class calls', String(m.coup), m.coup / 6, m.coup <= 3));
    meters.appendChild(meter('Files to read placeOrder', String(m.files), m.files / 7, m.files <= 4));
    meters.appendChild(meter('Most reasons to change in one class', String(m.reasons), m.reasons / 3, m.reasons <= 1));
    return m;
  }
  function verdict(m) {
    if (sel) return 'Selected <b>' + byId[sel].t + '</b>. Tap the class you want to move it to, or the dashed box for a class of its own.';
    if (m.files === 1) return '<b>Everything in one class.</b> Coupling is 0, because nothing crosses a class line. But only 3 of the 21 pairs of jobs share data, so cohesion is ' + Math.round(m.coh * 100) + '%, and the class answers to 3 groups of people. Try the "by reason to change" preset.';
    if (m.coh === 1 && m.coup === 3 && m.files === 4) return '<b>Split by reason to change.</b> Every class is fully cohesive and answers to one group, and only the use case talks to the other three (coupling 3). This is the SRP split, and it scores best on both numbers at once.';
    if (m.files === 7) return '<b>One class per job.</b> Cohesion is still 100%, so it looks perfect, but coupling doubled to 6 and reading one checkout means 7 files. The extra classes bought nothing: <code>LineAdder</code> and <code>CouponApplier</code> always change together, for marketing.';
    var worst = null; classes().forEach(function (c) { if (!worst || cohesion(c) < cohesion(worst)) worst = c; });
    var mixed = worst && cohesion(worst) < 1 ? ' The weakest class mixes ' + worst.jobs.map(function (j) { return j.s; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' and ') + ' (cohesion ' + Math.round(cohesion(worst) * 100) + '%).' : '';
    return 'Your split: cohesion ' + Math.round(m.coh * 100) + '%, coupling ' + m.coup + ', ' + m.files + ' files.' + mixed + ' Jobs that use the same data belong together; jobs that only call each other can live apart.';
  }
  function update() { var m = render(); note.say(verdict(m)); }
  function pick(id) {
    if (sel && sel !== id && at[sel] !== at[id]) { drop(at[id]); return; }   // tapping a chip in another class moves there
    sel = sel === id ? null : id; update();
  }
  function drop(c) {
    if (!sel) { note.say('Tap a job first (a grey chip), then tap the class to move it into.'); return; }
    at[sel] = c; sel = null; preset = null; seg.set(null); update();
  }
  function load(p) { preset = p; at = Object.assign({}, PRESETS[p]); sel = null; update(); }

  var seg = k.seg([['one', 'All in one'], ['reason', 'By reason to change'], ['tiny', 'One per job']], preset, load, {
    name: 'Preset',
    help: 'Starts from a ready-made split of the seven jobs: one class, one class per reason to change (the SRP split), or one class per job. Compare the four meters across the three; the middle one is the only one that is good on all of them.'
  });
  body.appendChild(k.tools(seg));
  k.explain('Tap a job, then a class', 'Moves that job into the class you tap (tapping any job chip in that class works too), or into a new class if you tap the dashed box. The meters recompute: cohesion counts pairs of jobs in a class that use the same data, coupling counts class-to-class calls the jobs need.');
  body.appendChild(grid);
  body.appendChild(meters);
  body.appendChild(k.legend([['active', 'selected job'], ['bad', 'class with cohesion under 50%']]));
  body.appendChild(note);
  load('one');
});

/* ---------- 5. GRASP ---------- */
DSA.viz('p05-grasp', function (body, k) {
  var CLASSES = [
    { id: 'CC', name: 'CheckoutController', methods: ['+ placeOrder(id)'], x: 220, y: 40 },
    { id: 'Repo', name: 'OrderRepository', kind: 'interface', x: 100, y: 150 },
    { id: 'GW', name: 'PaymentGateway', kind: 'interface', x: 340, y: 150 },
    { id: 'Order', name: 'Order', methods: ['+ add(p, qty)', '+ total()'], x: 100, y: 270 },
    { id: 'Acme', name: 'AcmePayGateway', x: 340, y: 270 },
    { id: 'Line', name: 'OrderLine', kind: 'record', x: 55, y: 385 },
    { id: 'Disc', name: 'Discount', kind: 'interface', x: 180, y: 385 },
    { id: 'Client', name: 'AcmePayClient', x: 350, y: 385 },
    { id: 'Pct', name: 'PercentOff', kind: 'record', x: 180, y: 480 }
  ];
  var RELS = [
    { from: 'CC', to: 'Repo', type: 'association', directed: true },
    { from: 'CC', to: 'GW', type: 'association', directed: true },
    { from: 'Order', to: 'Line', type: 'composition', toMult: '*' },
    { from: 'Order', to: 'Disc', type: 'association', directed: true },
    { from: 'Pct', to: 'Disc', type: 'implements' },
    { from: 'Acme', to: 'GW', type: 'implements' },
    { from: 'Acme', to: 'Client', type: 'association', directed: true }
  ];
  var R = [
    { id: 'expert', n: 'Information expert', job: 'work out the order total', st: { Order: 'done', CC: 'bad', 'Order-Line': 'done' },
      why: '<code>Order</code> has the lines and the discount, so it does the sum. The tempting wrong home is the controller, which would have to reach into the order\'s lines (and break the Law of Demeter).', rel: 'Encapsulation and SRP: the rule lives with its data.' },
    { id: 'creator', n: 'Creator', job: 'create an OrderLine', st: { Order: 'done', Line: 'done', 'Order-Line': 'done', CC: 'bad' },
      why: '<code>Order</code> contains its lines, so <code>order.add(product, qty)</code> creates them and can check the quantity. If the controller built lines and pushed them in, the order could not guard its own contents.', rel: 'A factory (page 06) takes over when creating gets complicated.' },
    { id: 'controller', n: 'Controller', job: 'receive "place order" from the web page', st: { CC: 'done', Order: 'bad' },
      why: '<code>CheckoutController</code> is the first object behind the HTTP layer. It loads, delegates and saves, and holds no business rule. Putting this on <code>Order</code> would tie a domain class to web requests.', rel: 'The application service of page 04; a facade over the use case.' },
    { id: 'lowcoupling', n: 'Low coupling', job: 'charge the customer\'s card', st: { CC: 'active', GW: 'done', Client: 'bad', 'CC-GW': 'done' },
      why: 'The controller already depends on <code>PaymentGateway</code>; calling it adds no new dependency. Calling <code>AcmePayClient</code> directly would tie the controller to one provider\'s classes and units.', rel: 'DIP, ISP and the Law of Demeter are all ways to keep coupling low.' },
    { id: 'cohesion', n: 'High cohesion', job: 'turn rupees into AcmePay\'s paise', st: { Acme: 'done', CC: 'bad' },
      why: '<code>AcmePayGateway</code> already holds everything about AcmePay\'s format, so <code>rupees * 100</code> fits there. In the controller it would mix one provider\'s details into the checkout flow.', rel: 'SRP: one class, one reason to change (here, "AcmePay changed its API").' },
    { id: 'poly', n: 'Polymorphism', job: 'apply the coupon\'s discount', st: { Disc: 'done', Pct: 'done', Order: 'bad', 'Pct-Disc': 'done' },
      why: 'Each kind of discount answers <code>apply</code> in its own class. The wrong home is a <code>switch</code> on the coupon type inside <code>Order</code>, which every new type would reopen.', rel: 'Open/closed; the strategy pattern of page 08.' },
    { id: 'fabrication', n: 'Pure fabrication', job: 'save and load orders', st: { Repo: 'done', Order: 'bad' },
      why: 'No shop has a "repository". It is invented so that <code>Order</code> keeps only business rules and storage stays in one place. <code>Order</code> has the data (expert says "Order"), but SQL there would wreck its cohesion.', rel: 'SRP; the repository of page 04.' },
    { id: 'indirection', n: 'Indirection', job: 'keep the controller apart from the provider\'s SDK', st: { GW: 'done', Acme: 'done', CC: 'active', Client: 'compare', 'Acme-GW': 'done' },
      why: '<code>AcmePayGateway</code> sits in the middle: the controller talks to the gateway interface, the adapter talks to <code>AcmePayClient</code>. Neither end knows the other.', rel: 'DIP; the adapter pattern of page 07.' },
    { id: 'protected', n: 'Protected variations', job: 'survive a change of payment provider', st: { GW: 'done', CC: 'active', Acme: 'compare', Client: 'compare' },
      why: 'The provider is the point most likely to change, so it is wrapped in a stable interface. Swap AcmePay for another provider and only the amber classes change; the controller and its tests do not.', rel: 'The goal behind open/closed; the other GRASP rules are tools for it.' }
  ];
  var cur = 'expert';
  var cd = k.classDiagram({ label: 'the final checkout', classes: CLASSES, relations: RELS, maxBox: 200 });
  var vars = k.vars();
  var note = p05Note(k);
  var btns = {};
  var row = k.tools.apply(null, R.map(function (r) {
    var b = k.button(r.n, function () { cur = r.id; show(); });
    btns[r.id] = b;
    return b;
  }));
  row.classList.add('p05-rules');
  k.explain('Rule buttons', 'Each button applies one GRASP rule to one job in the checkout. The diagram turns the class that gets the job green and the tempting wrong home red; amber marks the classes that would change if the thing being protected changes.', row);
  function show() {
    var r = R.filter(function (x) { return x.id === cur; })[0];
    Object.keys(btns).forEach(function (id) { btns[id].classList.toggle('on', id === cur); });
    cd.set(r.st);
    var picked = Object.keys(r.st).filter(function (key) { return r.st[key] === 'done' && key.indexOf('-') < 0; });
    var nm = {}; CLASSES.forEach(function (c) { nm[c.id] = c.name; });
    vars.set({ rule: r.n, job: r.job, 'goes to': picked.map(function (id) { return nm[id]; }).join(' + ') });
    note.say('<b>' + r.n + ': who should ' + r.job + '?</b> ' + r.why + ' <i>Related: ' + r.rel + '</i>');
  }
  body.appendChild(row);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['done', 'gets the job'], ['bad', 'tempting wrong home'], ['compare', 'changes if the provider changes'], ['active', 'the caller']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  show();
});

/* ---------- 6. Principles in tension ---------- */
DSA.viz('p05-tension', function (body, k) {
  var T = {
    ocp: {
      x: { min: 0, max: 6, val: 1, label: 'New coupon types that arrive', fmt: function (v) { return v; } },
      axis: 'new coupon types that actually arrive',
      series: [
        { c: 'a', name: 'plain if/else', f: function (n) { var s = 0; for (var i = 1; i <= n; i++) s += 4 + 2 * (i + 1); return s; } },
        { c: 'b', name: 'interface now', f: function (n) { return 14 + 4 * n; } }
      ],
      legend: [['frontier', 'plain if/else (YAGNI)'], ['compare', 'Discount interface now (OCP)']],
      say: function (v, a, b) {
        var lead = 'With ' + v + ' new type' + (v === 1 ? '' : 's') + ': if/else costs ' + a + ', the interface ' + b + '. ';
        if (v === 0) return lead + '<b>YAGNI wins.</b> The interface is pure cost: files and indirection for a change that never came.';
        if (a <= b) return lead + '<b>Plain is still cheaper.</b> Each new type adds a branch and a retest of the old ones, but there are few of them. This is the time to wait.';
        return lead + '<b>The interface wins</b> from about the third type on: every new branch in the if/else means retesting more old branches, while a new class costs the same each time. That is the rule of three, in numbers.';
      },
      model: 'If/else: the k-th new type costs 4 units to write plus 2 for each branch already there to retest. Interface: 14 units up front, then 4 per type.'
    },
    dry: {
      x: { min: 0, max: 100, step: 10, val: 30, label: 'Changes that must hit both copies', fmt: function (v) { return v + '%'; } },
      axis: '% of changes that must hit both copies',
      series: [
        { c: 'a', name: 'keep two copies', f: function (p) { return Math.round(10 * (p / 100) * 3 + 10 * (1 - p / 100) * 1); } },
        { c: 'b', name: 'one shared helper', f: function (p) { return Math.round(10 * (p / 100) * 1 + 10 * (1 - p / 100) * 3); } }
      ],
      legend: [['frontier', 'two copies (decoupled)'], ['compare', 'one shared helper (DRY)']],
      say: function (v, a, b) {
        var lead = 'Over 10 changes, with ' + v + '% needing both: copies cost ' + a + ', the shared helper ' + b + '. ';
        if (a < b) return lead + '<b>Keep the copies.</b> They mostly change for different reasons, so they are different knowledge that only looks alike. A shared helper would grow flags for each user.';
        if (a === b) return lead + '<b>A tie.</b> Ask who asks for the changes: if it is the same person for both, share; if not, keep them apart.';
        return lead + '<b>Share it (DRY).</b> The copies change together, so they are one piece of knowledge. Two copies mean two edits and the risk of missing one, like the delivery threshold that drifted to <code>&gt;</code> and <code>&gt;=</code>.';
      },
      model: 'Two copies: a change that must hit both costs 3 (two edits and the chance of missing one), others 1. Shared: a joint change costs 1; a change only one user wants costs 3 (a flag, and retesting both users).'
    },
    srp: {
      x: { min: 1, max: 7, val: 1, label: 'Classes the checkout is split into', fmt: function (v) { return v; } },
      axis: 'classes the 7 checkout jobs are split into',
      series: [
        { c: 'a', name: 'cost of a change', f: function (n) { return Math.round(32 / n); } },
        { c: 'b', name: 'cost of reading one flow', f: function (n) { return 2 * n; } },
        { c: 'c', name: 'total', f: function (n) { return Math.round(32 / n) + 2 * n; } }
      ],
      legend: [['frontier', 'cost of a change (unrelated code in the file)'], ['compare', 'cost of reading (files, hand-offs)'], ['active', 'total']],
      say: function (v, a, b, c) {
        var lead = 'With ' + v + ' class' + (v === 1 ? '' : 'es') + ': a change costs ' + a + ', reading costs ' + b + ', total ' + c + '. ';
        if (v <= 2) return lead + '<b>Too few.</b> Each edit happens in a file full of other people\'s rules. Split by reason to change.';
        if (v <= 5) return lead + '<b>About right.</b> The total is near its lowest around 4 classes, which is the split by reason to change (pricing, storage, receipt, the use case). The exact number does not matter; the reason for each split does.';
        return lead + '<b>Too many.</b> Each class is tiny, but every flow is spread over many files and hand-offs, and classes that always change together were pulled apart.';
      },
      model: 'Cost of a change: 32 divided by the number of classes (less unrelated code next to each edit). Cost of reading: 2 per class (files to open and hand-offs to follow).'
    }
  };
  var mode = 'ocp', xv = T.ocp.x.val;
  var W = 440, H = 250, X0 = 50, X1 = 420, Y0 = 22, Y1 = 196;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'cost of each choice across the range' });
  var legendBox = k.h('div');
  var vars = k.vars();
  var note = p05Note(k);
  var modelEl = k.h('p', { class: 'muted small', style: { margin: '6px 0 0' } });

  function draw() {
    var t = T[mode], lo = t.x.min, hi = t.x.max, step = t.x.step || 1;
    var xs = []; for (var v = lo; v <= hi; v += step) xs.push(v);
    var ymax = 0; t.series.forEach(function (s) { xs.forEach(function (x) { ymax = Math.max(ymax, s.f(x)); }); });
    ymax = Math.ceil(ymax / 10) * 10;
    function px(x) { return X0 + (x - lo) / (hi - lo) * (X1 - X0); }
    function py(y) { return Y1 - y / ymax * (Y1 - Y0); }
    svg.textContent = '';
    [0, 0.5, 1].forEach(function (fr) {
      var yv = Math.round(ymax * fr), y = py(yv);
      svg.appendChild(k.s('line', { class: fr ? 'p05-grid-l' : 'p05-ax', x1: X0, x2: X1, y1: y, y2: y }));
      svg.appendChild(k.s('text', { class: 'p05-tick', x: X0 - 8, y: y + 4, 'text-anchor': 'end', text: String(yv) }));
    });
    svg.appendChild(k.s('line', { class: 'p05-ax', x1: X0, x2: X0, y1: Y0, y2: Y1 }));
    var tickXs = mode === 'dry' ? [0, 50, 100] : xs;
    tickXs.forEach(function (x) { svg.appendChild(k.s('text', { class: 'p05-tick', x: px(x), y: Y1 + 18, 'text-anchor': 'middle', text: t.x.fmt(x) })); });
    svg.appendChild(k.s('text', { class: 'p05-axt', x: (X0 + X1) / 2, y: H - 8, 'text-anchor': 'middle', text: t.axis }));
    /* crossover of the first two series, by linear interpolation between samples */
    var a = t.series[0], b = t.series[1], cross = null;
    if (mode !== 'srp') {
      for (var i = 0; i + 1 < xs.length; i++) {
        var d0 = a.f(xs[i]) - b.f(xs[i]), d1 = a.f(xs[i + 1]) - b.f(xs[i + 1]);
        if (d0 === 0) { cross = xs[i]; break; }
        if (d0 * d1 < 0) { cross = xs[i] + (xs[i + 1] - xs[i]) * d0 / (d0 - d1); break; }
      }
    } else {
      var best = xs[0]; xs.forEach(function (x) { if (t.series[2].f(x) < t.series[2].f(best)) best = x; }); cross = best;
    }
    if (cross != null) {
      svg.appendChild(k.s('line', { class: 'p05-cross', x1: px(cross), x2: px(cross), y1: Y0, y2: Y1 }));
      var lbl = mode === 'srp' ? 'lowest total' : 'choices flip';
      var cx = px(cross), anchor = cx > X1 - 60 ? 'end' : cx < X0 + 60 ? 'start' : 'middle';
      svg.appendChild(k.s('text', { class: 'p05-crosst', x: cx + (anchor === 'start' ? 4 : anchor === 'end' ? -4 : 0), y: Y0 - 6, 'text-anchor': anchor, text: lbl }));
    }
    t.series.forEach(function (s) {
      var d = xs.map(function (x, i) { return (i ? 'L' : 'M') + px(x).toFixed(1) + ',' + py(s.f(x)).toFixed(1); }).join('');
      svg.appendChild(k.s('path', { class: 'p05-ser ' + s.c, d: d }));
    });
    svg.appendChild(k.s('line', { class: 'p05-now', x1: px(xv), x2: px(xv), y1: Y0, y2: Y1 }));
    var vals = t.series.map(function (s) { var y = s.f(xv); svg.appendChild(k.s('circle', { class: 'p05-dot ' + s.c, cx: px(xv), cy: py(y), r: 6 })); return y; });
    var chip = {}; chip[t.x.label.toLowerCase()] = t.x.fmt(xv);
    t.series.forEach(function (s, i) { chip[s.name] = vals[i]; });
    vars.set(chip);
    note.say(t.say.apply(null, [xv].concat(vals)));
    modelEl.textContent = 'Toy model (units of work, not measured data): ' + t.model;
  }

  var slider;
  function buildSlider() {
    var t = T[mode];
    var s = k.slider({ label: t.x.label, min: t.x.min, max: t.x.max, step: t.x.step || 1, value: xv, fmt: t.x.fmt, width: 200,
      on: function (v) { xv = v; draw(); },
      name: 'Your situation',
      help: 'Describes your situation for the chosen tension: how many new variants arrive, how often two copies change together, or how many classes you split into. The dot moves along both cost lines and the verdict says which choice is cheaper there; the dashed green line marks where the answer flips.' });
    if (slider) slider.parentNode.replaceChild(s, slider);
    slider = s;
    legendBox.textContent = '';
    legendBox.appendChild(k.legend(t.legend));
  }
  var tools = k.tools(
    k.seg([['ocp', 'OCP vs YAGNI'], ['dry', 'DRY vs decoupling'], ['srp', 'How far to split']], mode, function (v) { mode = v; xv = T[v].x.val; buildSlider(); draw(); }, {
      name: 'Tension',
      help: 'Picks which pair of principles to weigh. Each has its own toy cost model and its own slider; read the model line under the chart to see exactly what is counted.'
    })
  );
  body.appendChild(tools);
  buildSlider();
  body.appendChild(k.tools(slider));
  body.appendChild(k.stage(svg));
  body.appendChild(legendBox);
  body.appendChild(modelEl);
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});
