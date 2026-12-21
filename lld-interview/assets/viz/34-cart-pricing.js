/* Widgets for pages/34-cart-pricing.html
   p34-classes   the class diagram of the cart, pricing and checkout (k.classDiagram); tap a class for its job
   p34-spec      two rule conditions as and / or / not trees (custom SVG); the reader flips facts about the cart
                 and sees which parts are true, false, or never checked (short-circuit)
   p34-order     percent then fixed against fixed then percent (custom SVG, three sliders); the difference is
                 percent × fixed amount, and a floor at zero
   p34-bill      the full price breakdown of one cart, step by step (k.player): item offers, coupons, the
                 exclusive-coupon decision, shipping, tax added or included; the same engine as CartPricing.java
   p34-flows     four flows as sequence diagrams: add to cart, checkout, price changed, coupon used up
   p34-states    the cart's lifecycle (k.stateMachine + k.stateButtons)
   p34-race      a single-use coupon and a cart edited from two devices: the race, then the fix
   p34-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p34-style')) return;
  var st = document.createElement('style');
  st.id = 'p34-style';
  st.textContent =
    '.p34-n rect{fill:color-mix(in srgb,var(--f,var(--v-idle)) 30%,var(--bg-card));stroke:var(--l,var(--v-idle-line));stroke-width:1.6;transition:fill .3s,stroke .3s}' +
    '.p34-n text{fill:var(--text);font:700 12.5px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p34-n.s-dim{opacity:.35}.p34-n.s-dim rect{stroke-dasharray:4 3}' +
    '.p34-e{stroke:var(--svg-stroke,var(--border-strong));stroke-width:1.6;fill:none}.p34-e.s-dim{opacity:.3}' +
    '.p34-lbl{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p34-lblb{fill:var(--text);font:700 13px var(--mono)}' +
    '.p34-bar{fill:color-mix(in srgb,var(--f,var(--v-idle)) 60%,var(--bg-card));stroke:var(--l,var(--v-idle-line));stroke-width:1.2;transition:width .3s}' +
    '.p34-off{fill:none;stroke:var(--v-bad);stroke-width:1.4;stroke-dasharray:4 3}' +
    '.p34-facts{display:flex;flex-wrap:wrap;gap:6px}' +
    '.p34-fact{font:600 13px var(--sans,inherit);padding:5px 10px;border-radius:16px;border:1.5px solid var(--border-strong,var(--border));background:var(--bg-card);color:var(--text);cursor:pointer}' +
    '.p34-fact[aria-pressed="true"]{background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));border-color:var(--v-done)}' +
    '.p34-fact[aria-pressed="false"]{text-decoration:line-through;text-decoration-color:var(--v-bad);color:var(--text-soft)}' +
    '.p34-rcpt{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 10px;font-size:14px;margin-top:8px}' +
    '.p34-row{display:flex;justify-content:space-between;gap:10px;padding:4px 6px;border-left:4px solid transparent;border-radius:4px}' +
    '.p34-row b{white-space:nowrap;font-family:var(--mono)}' +
    '.p34-row.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p34-row.s-bad{border-left-color:var(--v-bad);color:var(--text-soft)}' +
    '.p34-row.s-done{border-left-color:var(--v-done);font-weight:700;border-top:1px solid var(--border);margin-top:4px}' +
    '.p34-row.p34-sub{font-size:13px;color:var(--text-soft);padding-left:16px}' +
    '.p34-lines{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}' +
    '.p34-lines th,.p34-lines td{padding:3px 6px;text-align:right;border-bottom:1px solid var(--border);font-family:var(--mono)}' +
    '.p34-lines th:first-child,.p34-lines td:first-child{text-align:left;font-family:inherit}' +
    '.p34-lines td.p34-chg{color:var(--v-active);font-weight:700}';
  document.head.appendChild(st);
})();

function p34Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p34Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
function p34Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
/* paise -> "₹1,234.56" */
function p34Rs(p) {
  var a = Math.abs(Math.round(p)), r = Math.floor(a / 100), c = a % 100;
  return (p < 0 ? '−' : '') + '₹' + r.toLocaleString('en-IN') + '.' + (c < 10 ? '0' : '') + c;
}

/* ================= the pricing engine (same rules and rounding as CartPricing.java) ================= */
function p34Pct(a, bp) { return Math.floor((a * bp * 2 + 10000) / 20000); }
function p34Alloc(total, w) {
  var n = w.length, W = 0, i;
  for (i = 0; i < n; i++) W += w[i];
  var share = w.map(function () { return 0; });
  if (!W || !total) return share;
  var rem = [], given = 0;
  for (i = 0; i < n; i++) { share[i] = Math.floor(total * w[i] / W); rem.push(total * w[i] - share[i] * W); given += share[i]; }
  var order = w.map(function (_, j) { return j; }).sort(function (a, b) { return rem[b] - rem[a] || a - b; });
  for (i = 0; i < total - given; i++) share[order[i]]++;
  return share;
}
var P34_LINES = [
  { sku: 'TSHIRT', name: 'T-shirt', cat: 'APPAREL', qty: 3, unit: 40000 },
  { sku: 'PHONES', name: 'Headphones', cat: 'ELECTRONICS', qty: 1, unit: 200000 },
  { sku: 'CASE', name: 'Headphone case', cat: 'ELECTRONICS', qty: 1, unit: 30000 }
];
var P34_TAX = { APPAREL: 500, ELECTRONICS: 1800 };
function p34Qty(sku) { var q = 0; P34_LINES.forEach(function (l) { if (l.sku === sku) q += l.qty; }); return q; }
function p34Sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
var P34_SUBTOTAL = p34Sum(P34_LINES.map(function (l) { return l.qty * l.unit; }));
var P34_RULES = [
  { id: 'B2G1', label: 'Buy 2 T-shirts, get 1 free', stage: 0, pri: 10, when: function () { return p34Qty('TSHIRT') >= 3; },
    disc: function (net) { return P34_LINES.map(function (l, i) { return l.sku === 'TSHIRT' ? Math.floor(net[i] * Math.floor(l.qty / 3) / l.qty) : 0; }); } },
  { id: 'BUNDLE', label: 'Headphones + case: ₹150 off', stage: 0, pri: 20, when: function () { return p34Qty('PHONES') >= 1 && p34Qty('CASE') >= 1; },
    disc: function (net) { var sets = Math.min(p34Qty('PHONES'), p34Qty('CASE')); return p34Alloc(15000 * sets, P34_LINES.map(function (l, i) { return l.sku === 'PHONES' || l.sku === 'CASE' ? net[i] : 0; })); } },
  { id: 'SAVE10', label: 'SAVE10: 10% off', stage: 1, pri: 30, coupon: 'SAVE10', when: function (c) { return c.coupons.indexOf('SAVE10') >= 0; },
    disc: function (net) { return p34Alloc(p34Pct(p34Sum(net), 1000), net.slice()); } },
  { id: 'TIERED', label: 'Spend ₹5,000: 5% off', stage: 1, pri: 35, when: function () { return P34_SUBTOTAL >= 500000; },
    disc: function (net) { return p34Alloc(p34Pct(p34Sum(net), 500), net.slice()); } },
  { id: 'FLAT200', label: 'FLAT200: ₹200 off', stage: 1, pri: 40, coupon: 'FLAT200', when: function (c) { return c.coupons.indexOf('FLAT200') >= 0 && P34_SUBTOTAL >= 200000; },
    disc: function (net) { return p34Alloc(Math.min(20000, p34Sum(net)), net.slice()); } },
  { id: 'WELCOME20', label: 'WELCOME20: 20% off, up to ₹600', stage: 1, pri: 60, coupon: 'WELCOME20', excl: true, cap: 60000, when: function (c) { return c.coupons.indexOf('WELCOME20') >= 0 && c.first; },
    disc: function (net) { return p34Alloc(p34Pct(p34Sum(net), 2000), net.slice()); } }
];
/* applies one rule to net (in place); returns the per-line discounts, or null if it did not apply */
function p34Apply(r, net, ctx) {
  if (!r.when(ctx)) return null;
  var d = r.disc(net, ctx).map(function (x, i) { return Math.max(0, Math.min(x, net[i])); });
  if (r.cap && p34Sum(d) > r.cap) d = p34Alloc(r.cap, d);
  if (!p34Sum(d)) return null;
  d.forEach(function (x, i) { net[i] -= x; });
  return d;
}
/* policy: 'stack' | 'single' | 'all'. Returns the options tried, the chosen one, and a frame per step. */
function p34Price(coupons, policy, inclusive) {
  var ctx = { coupons: coupons, first: true };
  var rules = P34_RULES.slice().sort(function (a, b) { return a.stage - b.stage || a.pri - b.pri; });
  var options;
  if (policy === 'all') options = [{ name: 'everything', rules: rules }];
  else if (policy === 'single') options = rules.map(function (r) { return { name: r.id + ' alone', rules: [r] }; });
  else {
    options = [{ name: 'all stackable offers', rules: rules.filter(function (r) { return !r.excl; }) }];
    rules.forEach(function (r) { if (r.excl) options.push({ name: r.id + ' alone', rules: [r] }); });
  }
  options.forEach(function (o) {
    var net = P34_LINES.map(function (l) { return l.qty * l.unit; });
    o.saves = 0; o.applied = [];
    o.rules.forEach(function (r) { var d = p34Apply(r, net, ctx); if (d) { o.saves += p34Sum(d); o.applied.push(r.id); } });
  });
  var best = options[0];
  options.forEach(function (o) { if (o.saves > best.saves) best = o; });
  /* replay the chosen option, one frame per rule that applied */
  var net = P34_LINES.map(function (l) { return l.qty * l.unit; });
  var steps = [{ kind: 'sub', net: net.slice() }];
  best.rules.forEach(function (r) {
    var before = net.slice(), d = p34Apply(r, net, ctx);
    if (d) steps.push({ kind: 'rule', rule: r, d: d, before: before, net: net.slice() });
  });
  var after = p34Sum(net), ship = after >= 99900 ? 0 : 4900;
  var tax = P34_LINES.map(function (l, i) { var r = P34_TAX[l.cat]; return inclusive ? Math.floor((net[i] * r * 2 + 10000 + r) / (2 * (10000 + r))) : p34Pct(net[i], r); });
  var taxSum = p34Sum(tax);
  var total = after + ship + (inclusive ? 0 : taxSum);
  var unused = coupons.filter(function (c) { return best.applied.indexOf(c) < 0; });
  return { options: options, best: best, steps: steps, net: net, after: after, ship: ship, tax: tax, taxSum: taxSum, total: total, unused: unused, discount: P34_SUBTOTAL - after };
}

/* ================= class diagram ================= */
var P34_ROLE = {
  CartService: ['CartService', 'Adds, changes and removes lines, and attaches coupon codes. It checks that the product exists, but it does <b>not</b> reserve stock. Every change goes through <b>CartStore.update(id, version, change)</b>, which refuses a stale version.', ['Cart', 'Catalog']],
  Catalog: ['Catalog', 'Products with their <b>live</b> prices and categories. Pricing reads it every time, so a price change shows up in every cart at once; only an <b>Order</b> keeps an old price.', ['CartService', 'Pricing']],
  Cart: ['Cart', 'A <b>record</b>: lines (product, quantity, the price when added), coupon codes, a <b>version</b> number and a status (Active, CheckingOut, Ordered). Each change makes a new Cart with version + 1.', ['CartService', 'Checkout']],
  Inventory: ['Inventory', 'Stock per product. <code>reserve(lines)</code> is all or nothing, and only checkout calls it; <code>release</code> gives stock back if a later step fails.', ['Checkout']],
  Checkout: ['CheckoutService', 'Turns a cart into an order: lock the cart (Active to CheckingOut), reprice with live prices, compare with the total the shopper accepted, reserve stock, redeem coupons, write the <b>Order</b>. Any refusal undoes the earlier steps.', ['Cart', 'Inventory', 'Order', 'Coupons', 'Pricing']],
  Order: ['Order', 'A <b>record</b> and a snapshot: every line, price, discount and tax as charged, and the coupons used. Later price changes never touch it.', ['Checkout']],
  Coupons: ['CouponLedger', 'Who used which coupon on which order. <code>redeem</code> checks the limits and records the use in <b>one atomic step</b>, so a single-use code cannot be used twice by two checkouts at once.', ['Checkout']],
  Pricing: ['PricingEngine', 'Runs the <b>pricing steps</b> in a fixed order (promotions, shipping, tax) on the cart\'s lines at live prices, and returns a <b>PriceBreakdown</b>: every line, every adjustment with its reason, the totals.', ['Checkout', 'Step', 'Promotion', 'Catalog']],
  Step: ['PricingStep', 'One stage of the pipeline: <code>apply(work, ctx)</code>. PromotionStep, ShippingStep and TaxStep implement it; a new stage (gift wrap, a service fee) is one more class in the list.', ['Pricing']],
  Promotion: ['Promotion', 'The <b>composite</b> interface: <code>apply(work, ctx)</code> returns how much it took off. A <b>Rule</b> is a leaf; a <b>RuleGroup</b> holds other promotions.', ['Pricing', 'Rule', 'Group']],
  Rule: ['Rule', 'A leaf: a <b>Condition</b> (when it applies), an <b>Action</b> (what it takes off), a priority, exclusive or stackable, a coupon code or none, and a cap. It clamps every line at zero.', ['Promotion', 'Condition', 'Action']],
  Group: ['RuleGroup', 'A <b>composite</b>: ALL applies every child in order; BEST tries each child on a copy and keeps the one that saves the most. The stacking policy is a small tree of these.', ['Promotion']],
  Condition: ['Condition', 'The <b>specification</b>: <code>test(ctx)</code>, combined with <code>and</code>, <code>or</code>, <code>not</code>. "Coupon WELCOME20 and first order and not a gift card" is three small conditions joined.', ['Rule']],
  Action: ['Action', 'The <b>strategy</b>: how much to take off each line. Percent off items, percent or fixed off the order, buy X get Y, bundle, tiered, free shipping: one record each.', ['Rule']]
};
var P34_POS = {
  CartService: [100, 40], Catalog: [340, 40],
  Cart: [100, 150], Inventory: [340, 150],
  Checkout: [220, 260],
  Order: [100, 370], Coupons: [340, 370],
  Pricing: [220, 480],
  Step: [100, 590], Promotion: [280, 590],
  Rule: [110, 720], Group: [385, 720],
  Condition: [100, 850], Action: [330, 850]
};

DSA.viz('p34-classes', function (body, k) {
  var P = P34_POS;
  var classes = [
    p34Cls(P, 'CartService', 'CartService', null, null, ['+ add(id, v, sku, n)']),
    p34Cls(P, 'Catalog', 'Catalog', null, ['- products'], ['+ get(sku)']),
    p34Cls(P, 'Cart', 'Cart', 'record', ['lines, coupons', 'version, status']),
    p34Cls(P, 'Inventory', 'Inventory', null, ['- stock'], ['+ reserve(lines)']),
    p34Cls(P, 'Checkout', 'CheckoutService', null, null, ['+ checkout(id, v, total)']),
    p34Cls(P, 'Order', 'Order', 'record', ['lines, breakdown']),
    p34Cls(P, 'Coupons', 'CouponLedger', null, ['- uses'], ['+ redeem(code, user)']),
    p34Cls(P, 'Pricing', 'PricingEngine', null, ['- steps'], ['+ price(cart, shopper)']),
    p34Cls(P, 'Step', 'PricingStep', 'interface', null, ['+ apply(work, ctx)']),
    p34Cls(P, 'Promotion', 'Promotion', 'interface', null, ['+ apply(work, ctx)']),
    p34Cls(P, 'Rule', 'Rule', 'record', ['priority, exclusive', 'coupon, cap']),
    p34Cls(P, 'Group', 'RuleGroup', 'record', ['ALL or BEST']),
    p34Cls(P, 'Condition', 'Condition', 'interface', null, ['+ test(ctx)']),
    p34Cls(P, 'Action', 'Action', 'interface', null, ['+ discounts(work)'])
  ];
  var rels = [
    { from: 'CartService', to: 'Cart', type: 'association', directed: true, toMult: '*' },
    { from: 'CartService', to: 'Catalog', type: 'dependency' },
    { from: 'Checkout', to: 'Cart', type: 'dependency' },
    { from: 'Checkout', to: 'Inventory', type: 'dependency' },
    { from: 'Checkout', to: 'Order', type: 'dependency' },
    { from: 'Checkout', to: 'Coupons', type: 'dependency' },
    { from: 'Checkout', to: 'Pricing', type: 'dependency' },
    { from: 'Pricing', to: 'Step', type: 'composition', toMult: '*' },
    { from: 'Pricing', to: 'Promotion', type: 'association', directed: true },
    { from: 'Rule', to: 'Promotion', type: 'implements' },
    { from: 'Group', to: 'Promotion', type: 'implements' },
    { id: 'kids', from: 'Group', to: 'Promotion', type: 'aggregation', toMult: '*', via: 'vh' },
    { from: 'Rule', to: 'Condition', type: 'association', directed: true },
    { from: 'Rule', to: 'Action', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'cart and pricing classes', classes: classes, relations: rels, maxBox: 200 });
  var note = p34Note(k);
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  cd.onClass(function (id) {
    var r = P34_ROLE[id], m = {};
    Object.keys(P34_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Fourteen classes in three groups. The <b>cart</b> (top): CartService changes a versioned <b>Cart</b>; <b>Catalog</b> holds live prices. <b>Checkout</b> (middle) turns a cart into an <b>Order</b>, using Inventory and the CouponLedger. <b>Pricing</b> (bottom) runs steps; promotions are a tree of <b>Rules</b> (condition + action) and <b>RuleGroups</b>. Tap a class.');
});

/* ================= specification trees ================= */
var P34_FACTS = [['coupon', 'coupon WELCOME20 entered'], ['first', 'first order'], ['gift', 'gift card in cart'], ['member', 'member'], ['big', 'cart ≥ ₹999']];
var P34_TREES = {
  welcome: { title: 'WELCOME20 applies when', code: 'entered("WELCOME20")\n  .and(firstOrder())\n  .and(has(GIFT_CARD).negate())',
    root: { op: 'and', x: 220, y: 30, kids: [
      { fact: 'coupon', text: 'coupon', x: 75, y: 120 },
      { fact: 'first', text: 'first order', x: 220, y: 120 },
      { op: 'not', x: 365, y: 120, kids: [{ fact: 'gift', text: 'gift card', x: 365, y: 210 }] }
    ] } },
  ship: { title: 'Free shipping applies when', code: 'member().or(firstOrder())\n  .and(minSubtotal(99_900))',
    root: { op: 'and', x: 220, y: 30, kids: [
      { op: 'or', x: 125, y: 120, kids: [{ fact: 'member', text: 'member', x: 60, y: 210 }, { fact: 'first', text: 'first order', x: 200, y: 210 }] },
      { fact: 'big', text: 'cart ≥ ₹999', x: 335, y: 120 }
    ] } }
};

DSA.viz('p34-spec', function (body, k) {
  var which = 'welcome', facts = { coupon: true, first: true, gift: false, member: false, big: true };
  var svg = k.s('svg', { viewBox: '0 0 440 240', role: 'img', 'aria-label': 'a rule condition as a tree of and, or and not' });
  var codeHolder = k.h('div'), note = p34Note(k);
  var seg = k.seg([['welcome', 'WELCOME20 coupon'], ['ship', 'Free shipping']], which, function (v) { which = v; draw(); }, {
    name: 'Rule',
    help: 'Which rule\'s condition to show. WELCOME20 is an AND with a NOT inside (no gift cards). Free shipping is an AND with an OR inside (members or first-time buyers). Both are built from the same small conditions.'
  });
  var factRow = k.h('div', { class: 'p34-facts' });
  P34_FACTS.forEach(function (f) {
    var b = k.h('button', { type: 'button', class: 'p34-fact', text: f[1] });
    b.setAttribute('aria-pressed', String(facts[f[0]]));
    b.addEventListener('click', function () { facts[f[0]] = !facts[f[0]]; b.setAttribute('aria-pressed', String(facts[f[0]])); draw(); });
    factRow.appendChild(b);
  });
  k.explain('Facts about this cart', 'Each button turns one fact about the cart or the shopper on (green) or off (struck through). The tree re-evaluates: a green box is true, a red box is false, and a faded box was never checked, because AND stops at the first false part and OR stops at the first true part.', factRow);
  body.appendChild(k.tools(seg));
  body.appendChild(factRow);
  body.appendChild(k.stage(svg));
  body.appendChild(codeHolder);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'true'], ['bad', 'false'], ['dim', 'not checked (short-circuit)']]));

  function evalNode(n, out) {
    var v;
    if (n.fact) v = !!facts[n.fact];
    else if (n.op === 'not') v = !evalNode(n.kids[0], out);
    else {
      v = n.op === 'and';
      for (var i = 0; i < n.kids.length; i++) {
        var c = evalNode(n.kids[i], out);
        if (n.op === 'and' && !c) { v = false; skip(n.kids.slice(i + 1), out); break; }
        if (n.op === 'or' && c) { v = true; skip(n.kids.slice(i + 1), out); break; }
      }
    }
    out.push([n, v]); n._v = v; n._seen = true;
    return v;
  }
  function skip(list, out) { list.forEach(function (n) { n._seen = false; if (n.kids) skip(n.kids, out); }); }
  function clear(n) { n._seen = false; n._v = null; if (n.kids) n.kids.forEach(clear); }
  function label(n) { return n.fact ? n.text : n.op.toUpperCase(); }
  function drawNode(n) {
    if (n.kids) n.kids.forEach(function (c) { svg.appendChild(k.s('line', { class: 'p34-e' + (c._seen ? '' : ' s-dim'), x1: n.x, y1: n.y + 16, x2: c.x, y2: c.y - 16 })); drawNode(c); });
    var t = label(n) + (n._seen ? ' ✓' : ''), w = Math.max(60, t.length * 9.5 + 24);
    var g = k.s('g', { class: 'p34-n ' + (!n._seen ? 's-dim' : n._v ? 's-done' : 's-bad') });
    g.appendChild(k.s('rect', { x: n.x - w / 2, y: n.y - 16, width: w, height: 32, rx: n.fact ? 6 : 16 }));
    p34Text(k, g, '', n.x, n.y, label(n) + (n._seen ? (n._v ? ' ✓' : ' ✗') : ''));
    svg.appendChild(g);
  }
  function draw() {
    var T = P34_TREES[which];
    clear(T.root);
    var out = [], v = evalNode(T.root, out);
    svg.textContent = '';
    drawNode(T.root);
    codeHolder.textContent = '';
    codeHolder.appendChild(k.code(T.code).el);
    var unseen = [];
    (function walk(n) { if (n.fact && !n._seen) unseen.push(n.text); if (n.kids) n.kids.forEach(walk); })(T.root);
    var firstFalse = null;
    if (!v) out.forEach(function (p) { if (!firstFalse && p[0].fact && !p[1] && p[0]._seen) firstFalse = p[0].text; });
    var used = [];
    (function walk(n) { if (n.fact) used.push(n.fact); if (n.kids) n.kids.forEach(walk); })(T.root);
    var ignored = P34_FACTS.filter(function (f) { return used.indexOf(f[0]) < 0; }).map(function (f) { return f[1]; });
    note.say((v ? '<b>' + T.title.replace(' when', '') + ':</b> the root is true. ' : '<b>Does not apply.</b> ' + (which === 'welcome' && facts.gift && facts.coupon && facts.first ? 'The NOT turns "gift card in cart" into false, so the AND fails. ' : firstFalse ? '"' + firstFalse + '" is false, so the AND above it fails. ' : 'Neither side of the OR is true. ')) +
      (unseen.length ? 'Never checked: ' + unseen.join(', ') + ' (short-circuit). ' : '') +
      'This rule ignores ' + ignored.join(', ') + '. Each box is one small object; the rule only joins them.');
  }
  draw();
});

/* ================= percent first or fixed first ================= */
DSA.viz('p34-order', function (body, k) {
  var S = 1000, P = 10, F = 100;
  var svg = k.s('svg', { viewBox: '0 0 440 170', role: 'img', 'aria-label': 'two orders of applying a percent and a fixed discount' });
  var vars = k.vars(), note = p34Note(k);
  var fs = k.slider({ label: 'Cart (₹)', min: 100, max: 3000, step: 50, value: S, width: 150, help: 'The amount before either discount. Watch the gap between the two bars stay the same as you move it: the difference does not depend on the cart, only on the percent and the fixed amount. Drag it below the fixed amount to see the floor at zero.', on: function (v) { S = v; draw(); } });
  var fp = k.slider({ label: 'Percent off', min: 5, max: 50, step: 5, value: P, width: 130, fmt: function (v) { return v + '%'; }, help: 'The percentage coupon. A bigger percent makes the order matter more, because the gap is percent × fixed amount.', on: function (v) { P = v; draw(); } });
  var ff = k.slider({ label: 'Fixed off (₹)', min: 50, max: 1000, step: 50, value: F, width: 130, help: 'The fixed-amount coupon. When it is applied first, the percent is taken from a smaller amount, so the shopper saves percent × fixed amount more.', on: function (v) { F = v; draw(); } });
  body.appendChild(k.tools(fs, fp, ff));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'percent first'], ['compare', 'fixed first'], ['bad', 'taken off (dashed)']]));
  function r2(x) { return Math.round(x * 100); }
  function draw() {
    var s = r2(S), f = r2(F);
    var a1 = s - Math.round(s * P / 100), a = Math.max(0, a1 - f);
    var b1 = Math.max(0, s - f), b = b1 - Math.round(b1 * P / 100);
    svg.textContent = '';
    var X0 = 10, W = 420, sc = W / s;
    function row(y, cls, title, pay, steps) {
      p34Text(k, svg, 'p34-lblb', X0, y - 14, title, 'start');
      p34Text(k, svg, 'p34-lblb', X0 + W, y - 14, 'pays ' + p34Rs(pay), 'end');
      svg.appendChild(k.s('rect', { class: 'p34-off', x: X0, y: y, width: W, height: 26, rx: 4 }));
      svg.appendChild(k.s('rect', { class: 'p34-bar ' + cls, x: X0, y: y, width: Math.max(0, pay * sc), height: 26, rx: 4 }));
      p34Text(k, svg, 'p34-lbl', X0, y + 42, steps, 'start');
    }
    row(26, 's-active', 'Percent first', a, '₹' + S + ' − ' + P + '% = ' + p34Rs(a1) + ', − ₹' + F + ' = ' + p34Rs(a));
    row(110, 's-compare', 'Fixed first', b, '₹' + S + ' − ₹' + F + ' = ' + p34Rs(b1) + ', − ' + P + '% = ' + p34Rs(b));
    vars.set({ 'percent first pays': p34Rs(a), 'fixed first pays': p34Rs(b), 'fixed first costs more by': p34Rs(b - a) });
    var floor = s <= f;
    note.say(floor ? '<b>The fixed amount is bigger than the cart.</b> Fixed first takes the cart to ₹0, so the percent has nothing left; percent first also ends at ₹0, because the engine clamps every line at zero. A discount never makes the shopper owed money.' :
      a1 < f ? '<b>Percent first hits the floor:</b> after ' + P + '% off only ' + p34Rs(a1) + ' is left, less than the ₹' + F + ' coupon, so the line stops at ₹0. Fixed first pays ' + p34Rs(b) + '. The engine clamps at zero and the coupon is worth less than its face value.' :
      'Percent first: the shopper pays <b>' + p34Rs(a) + '</b>. Fixed first: <b>' + p34Rs(b) + '</b>. The gap is ' + P + '% of ₹' + F + ' = <b>' + p34Rs(b - a) + '</b>, whatever the cart, because applying the fixed amount first shrinks the base the percent is taken from. Neither order is wrong; pick one, write it down, and show it on the bill.');
  }
  draw();
});

/* ================= the price breakdown, step by step ================= */
DSA.viz('p34-bill', function (body, k) {
  var coupons = ['SAVE10', 'FLAT200'], policy = 'stack', inclusive = false, R;
  var COUP = { none: [], two: ['SAVE10', 'FLAT200'], welcome: ['WELCOME20'], three: ['SAVE10', 'FLAT200', 'WELCOME20'] };
  var segC = k.seg([['none', 'No coupon'], ['two', 'SAVE10 + FLAT200'], ['welcome', 'WELCOME20'], ['three', 'All three']], 'two', function (v) { coupons = COUP[v]; build(); }, {
    name: 'Coupons entered',
    help: 'The codes the shopper typed. SAVE10 (10% off) and FLAT200 (₹200 off) stack with the automatic offers. WELCOME20 (20% off up to ₹600, first order) is exclusive: it cannot combine with any other discount, so the engine compares it with the stack and keeps whichever saves more.'
  });
  var segP = k.seg([['stack', 'Stack, exclusive alone'], ['single', 'Best single rule'], ['all', 'Apply everything']], policy, function (v) { policy = v; build(); }, {
    name: 'Stacking policy',
    help: 'How rules combine. "Stack, exclusive alone" is this page\'s policy: stackable rules all apply, each exclusive rule is tried alone, the best option wins. "Best single rule" allows one discount only. "Apply everything" ignores the exclusive flag: it is the bug, shown so you can see what it gives away.'
  });
  var segT = k.seg([['ex', 'Tax added'], ['in', 'Tax included']], 'ex', function (v) { inclusive = v === 'in'; build(); }, {
    name: 'Tax',
    help: 'Whether shelf prices include tax. Added: tax is worked out on each line after its discounts and added at the end, so the total grows. Included: the prices already contain tax, so the total does not change and the bill shows the tax inside it. The 5% and 18% rates are example rates.'
  });
  body.appendChild(k.tools(segC));
  body.appendChild(k.tools(segP, segT));
  var rcpt = k.h('div', { class: 'p34-rcpt' }), tbl = k.h('div');
  body.appendChild(k.stage(rcpt));
  body.appendChild(tbl);
  var vars = k.vars();
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'this step'], ['bad', 'not applied'], ['done', 'total']]));
  var player = k.player({ frames: [], interval: 1900, draw: draw });

  function build() {
    R = p34Price(coupons, policy, inclusive);
    var frames = [];
    frames.push({ k: 'sub' });
    var decide = policy !== 'all' && R.options.length > 1;
    if (decide) frames.push({ k: 'decide' });
    R.steps.forEach(function (s, i) { if (s.kind === 'rule') frames.push({ k: 'rule', i: i }); });
    frames.push({ k: 'ship' }, { k: 'tax' }, { k: 'total' });
    player.set(frames);
  }
  function rowsUpTo(fi, frames) {
    var out = [], cur = frames[fi];
    function add(label, amt, cls, sub) { out.push('<div class="p34-row ' + (cls || '') + (sub ? ' p34-sub' : '') + '"><span>' + label + '</span><b>' + amt + '</b></div>'); }
    add('Subtotal (3 lines, live prices)', p34Rs(P34_SUBTOTAL), cur.k === 'sub' ? 's-active' : '');
    var running = P34_SUBTOTAL;
    frames.slice(0, fi + 1).forEach(function (f) {
      if (f.k === 'rule') {
        var s = R.steps[f.i], d = p34Sum(s.d); running -= d;
        add(s.rule.label, '−' + p34Rs(d), f === cur ? 's-active' : '');
      }
    });
    if (fi >= frames.findIndex(function (f) { return f.k === 'ship'; })) {
      R.unused.forEach(function (c) { add(c + ': not applied', '', 's-bad', true); });
      add('Shipping', R.ship ? p34Rs(R.ship) : 'free', cur.k === 'ship' ? 's-active' : '');
    }
    if (fi >= frames.findIndex(function (f) { return f.k === 'tax'; })) add(inclusive ? 'Tax included in the prices' : 'Tax (5% clothes, 18% electronics)', (inclusive ? '' : '+') + p34Rs(R.taxSum), cur.k === 'tax' ? 's-active' : '', inclusive);
    if (cur.k === 'total') add('Total', p34Rs(R.total), 's-done');
    return out.join('');
  }
  function lineTable(net, showTax, changed) {
    var h = '<table class="p34-lines"><tr><th>Line</th><th>Price</th><th>After offers</th>' + (showTax ? '<th>Tax</th>' : '') + '</tr>';
    P34_LINES.forEach(function (l, i) {
      h += '<tr><td>' + l.qty + ' × ' + l.name + '</td><td>' + p34Rs(l.qty * l.unit) + '</td><td' + (changed && changed[i] ? ' class="p34-chg"' : '') + '>' + p34Rs(net[i]) + '</td>' + (showTax ? '<td>' + p34Rs(R.tax[i]) + '</td>' : '') + '</tr>';
    });
    return h + '</table>';
  }
  function draw(f, i, frames, say) {
    rcpt.innerHTML = rowsUpTo(i, frames);
    var net = R.steps[0].net, changed = null;
    frames.slice(0, i + 1).forEach(function (x) { if (x.k === 'rule') { net = R.steps[x.i].net; changed = x === f ? R.steps[x.i].d : null; } });
    tbl.innerHTML = lineTable(net, f.k === 'tax' || f.k === 'total', changed);
    var running = p34Sum(net);
    vars.set({ 'after offers': p34Rs(running), saved: p34Rs(P34_SUBTOTAL - running), total: f.k === 'total' ? p34Rs(R.total) : 'at the end' });
    if (f.k === 'sub') say('<b>Start from the live prices:</b> 3 T-shirts at ₹400, headphones at ₹2,000 and a case at ₹300, ₹3,500 in all. The shopper is on a first order. Coupons entered: ' + (coupons.length ? coupons.join(', ') : 'none') + '. Each step below takes something off one or more lines.');
    else if (f.k === 'decide') {
      var parts = R.options.filter(function (o) { return o.saves > 0 || o === R.best; }).map(function (o) { return o.name + ' saves ' + p34Rs(o.saves); });
      say('<b>Choose between options first.</b> ' + (policy === 'single' ? 'Only one rule may apply. ' : 'WELCOME20 is exclusive, so it cannot join the others. ') + parts.join('; ') + '. The engine keeps <b>' + R.best.name + '</b>, the one that saves the most' + (R.unused.length ? ', and tells the shopper why ' + R.unused.join(' and ') + ' did not apply.' : '.'));
    } else if (f.k === 'rule') {
      var s = R.steps[f.i], d = s.d, who = [];
      d.forEach(function (x, j) { if (x) who.push(P34_LINES[j].name + ' ' + p34Rs(x)); });
      var why = { B2G1: 'Three T-shirts: the third is free. An item offer, so it runs before order offers.', BUNDLE: '₹150 for the pair, shared between the two lines in proportion to their prices, by largest remainder so the parts add up to exactly ₹150.',
        SAVE10: '10% of ' + p34Rs(p34Sum(s.before)) + ', the amount left after the earlier steps, rounded once, then shared across lines.', FLAT200: '₹200, shared across lines in proportion to what is left on each. It comes after the percent, so it is worth exactly ₹200.',
        WELCOME20: (policy === 'all' ? 'Applied on top of everything else, though it is marked exclusive: this is the money the "Apply everything" bug gives away. ' : '') + '20% of ' + p34Rs(p34Sum(s.before)) + ' is ' + p34Rs(p34Pct(p34Sum(s.before), 2000)) + (p34Pct(p34Sum(s.before), 2000) > 60000 ? ', above the ₹600 cap, so ₹600.' : ', under the ₹600 cap.') };
      say('<b>' + s.rule.label + ':</b> −' + p34Rs(p34Sum(d)) + ' (' + who.join(', ') + '). ' + (why[s.rule.id] || ''));
    } else if (f.k === 'ship') say('<b>Shipping:</b> ' + (R.ship ? '₹49, because the order is under ₹999 after discounts.' : 'free, because ' + p34Rs(R.after) + ' after discounts is ₹999 or more. Shipping is worked out after discounts, so the threshold uses what the shopper really pays.'));
    else if (f.k === 'tax') say(inclusive ? '<b>Tax included:</b> the shelf prices already contain tax, so each line\'s tax is worked out from inside its discounted amount (net × rate ÷ (1 + rate)), rounded per line. The total does not grow; the bill shows ' + p34Rs(R.taxSum) + ' of tax inside it.' :
      '<b>Tax added:</b> each line is taxed on its amount <em>after</em> discounts, at its own rate, rounded to the paisa per line: ' + P34_LINES.map(function (l, j) { return p34Rs(R.tax[j]); }).join(' + ') + ' = ' + p34Rs(R.taxSum) + '. That is why order discounts are shared across lines: tax needs a discounted amount per line.');
    else say('<b>Total ' + p34Rs(R.total) + '.</b> Saved ' + p34Rs(R.discount) + ' on ' + p34Rs(P34_SUBTOTAL) + '. Every row above is what the shopper sees, and the same rows go into the order as a snapshot.' + (policy === 'all' && coupons.indexOf('WELCOME20') >= 0 ? ' Compare with "Stack, exclusive alone": the bug gave away ' + p34Rs(R.discount - p34Price(coupons, 'stack', inclusive).discount) + '.' : ''));
  }
  build();
});

/* ================= flows ================= */
DSA.viz('p34-flows', function (body, k) {
  var ADD = [{ id: 'a', name: 'App' }, { id: 's', name: 'CartService', short: 'Carts' }, { id: 'c', name: 'Catalog' }, { id: 'd', name: 'CartStore', short: 'Store' }];
  var CO = [{ id: 'a', name: 'App' }, { id: 'k', name: 'Checkout', short: 'Check out' }, { id: 'p', name: 'Pricing' }, { id: 'i', name: 'Inventory', short: 'Stock' }, { id: 'q', name: 'Coupons' }];
  var FLOWS = {
    add: { actors: ADD, intro: 'Add to cart: the shopper taps "add" on a T-shirt. The app sends the version of the cart it last saw, version 3.', msgs: [
      { from: 'a', to: 's', text: 'add(TSHIRT, v3)', note: 'The request names the cart, the version the app saw, the product and how many.' },
      { from: 's', to: 'c', text: 'get(TSHIRT)', note: 'The product must exist and be on sale. Its live price (₹400) is kept on the line only to show "price changed" later.' },
      { from: 'c', to: 's', text: 'T-shirt, ₹400', kind: 'return', note: 'Stock is <b>not</b> checked or held here: many carts are never bought, and holding stock for them would hide it from real buyers.' },
      { from: 's', to: 'd', text: 'update(c1, v3, +1)', note: 'Compare-and-set: the store writes the new cart only if the current version is still 3.' },
      { from: 'd', to: 's', text: 'cart v4', kind: 'return', note: 'It was, so the cart is now version 4. If another device had changed it first, this would be "stale version" and the app would reload.' },
      { from: 's', to: 'a', text: '200 cart v4', kind: 'return', note: 'The app then asks for a fresh price breakdown to show the totals. Prices are always computed, never stored in the cart.' }
    ] },
    checkout: { actors: CO, intro: 'Checkout: the shopper saw a total of ₹2,810.35 for cart version 4 and taps "place order". The request carries an idempotency key.', msgs: [
      { from: 'a', to: 'k', text: 'checkout(v4)', note: 'Cart id, version 4, the total the shopper accepted, and a key such as <code>chk-7f3a</code> so a retry cannot create a second order.' },
      { from: 'k', to: 'k', text: 'lock cart', kind: 'self', note: 'Compare-and-set from Active to CheckingOut. Edits from another device are refused until checkout finishes.' },
      { from: 'k', to: 'p', text: 'price(cart)', note: 'Reprice now, with live prices and the coupon rules as they are at this moment.' },
      { from: 'p', to: 'k', text: '₹2810.35', kind: 'return', note: 'Same as the accepted total, so carry on.' },
      { from: 'k', to: 'i', text: 'reserve(lines)', note: 'All or nothing: every line must have enough stock, or nothing is taken.' },
      { from: 'i', to: 'k', text: 'ok', kind: 'return', note: 'Stock is held for this order.' },
      { from: 'k', to: 'q', text: 'redeem(SAVE10, FLAT200)', note: 'Only the coupons that were actually applied. Each redemption checks its limits and records the use in one atomic step.' },
      { from: 'q', to: 'k', text: 'ok', kind: 'return', note: 'Both recorded against this order id.' },
      { from: 'k', to: 'k', text: 'save Order', kind: 'self', note: 'The order copies every line, price, discount and tax. The cart moves to Ordered and can no longer change.' },
      { from: 'k', to: 'a', text: '201 order o1', kind: 'return', note: 'Then payment starts (out of scope here; page 35 covers wallets and payments).' }
    ] },
    price: { actors: CO, intro: 'Price changed: the case went from ₹300 to ₹350 while the cart sat for a day. The app still shows the old total.', msgs: [
      { from: 'a', to: 'k', text: 'checkout(v4)', note: 'The accepted total is the one the shopper saw yesterday.' },
      { from: 'k', to: 'k', text: 'lock cart', kind: 'self', note: 'The cart is locked for checkout.' },
      { from: 'k', to: 'p', text: 'price(cart)', note: 'Pricing reads the live price of the case: ₹350.' },
      { from: 'p', to: 'k', text: 'a higher total', kind: 'return', note: 'The total is now higher, and the breakdown carries a note: "Headphone case was ₹300.00 when you added it, now ₹350.00".' },
      { from: 'k', to: 'k', text: 'unlock cart', kind: 'self', note: 'Nothing was reserved or redeemed yet, so there is nothing to undo; the cart is unlocked.' },
      { from: 'k', to: 'a', text: '409 new price', kind: 'return', note: 'The app shows the new breakdown. The shopper confirms, and the next checkout sends the new total. Never charge an amount the shopper did not see.' }
    ] },
    coupon: { actors: CO, intro: 'Coupon used up: a single-use code ONCE50 was valid when the shopper entered it, but someone else used it a moment ago.', msgs: [
      { from: 'a', to: 'k', text: 'checkout(v4)', note: 'The total matches the current price, so pricing will pass.' },
      { from: 'k', to: 'p', text: 'price(cart)', note: 'Pricing only checks the coupon\'s conditions. It does not know whether the code is still unused; that is the ledger\'s job.' },
      { from: 'p', to: 'k', text: 'same total', kind: 'return', note: 'Accepted.' },
      { from: 'k', to: 'i', text: 'reserve(lines)', note: 'Stock is held.' },
      { from: 'k', to: 'q', text: 'redeem(ONCE50)', note: 'Check and record in one step.' },
      { from: 'q', to: 'k', text: 'used up', kind: 'return', note: 'Refused: its one use is taken.' },
      { from: 'k', to: 'i', text: 'release(lines)', note: 'Undo in reverse order: give the stock back.' },
      { from: 'k', to: 'a', text: '409 coupon', kind: 'return', note: 'The cart goes back to Active. The app reprices without the coupon and asks the shopper to confirm the higher total.' }
    ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['add', 'Add to cart'], ['checkout', 'Checkout'], ['price', 'Price changed'], ['coupon', 'Coupon used up']], 'add', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Add to cart shows the version check and that stock is not held. Checkout shows the order of steps. Price changed and coupon used up show a refusal and what is undone.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1800, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'cart flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('add');
});

/* ================= the cart lifecycle ================= */
DSA.viz('p34-states', function (body, k) {
  var version = 4, stock = 0, uses = 0, vars = k.vars();
  var sm = k.stateMachine({
    label: 'the life of a cart',
    states: [
      { id: 'active', name: 'Active', x: 95, y: 60, initial: true },
      { id: 'checking', name: 'CheckingOut', x: 320, y: 60 },
      { id: 'abandoned', name: 'Abandoned', x: 95, y: 210, final: true },
      { id: 'ordered', name: 'Ordered', x: 320, y: 210, final: true }
    ],
    transitions: [
      { from: 'active', to: 'active', event: 'edit', side: 'top', action: function () { version++; }, note: 'Add, change or remove a line, or enter a coupon. The version goes up by one. Nothing is reserved.' },
      { from: 'active', to: 'checking', event: 'checkout', action: function () { version++; }, note: 'Compare-and-set to CheckingOut. From here, edits are refused until checkout succeeds or fails.' },
      { from: 'checking', to: 'active', event: 'fail', action: function () { version++; stock = 0; uses = 0; }, note: 'Price changed, out of stock, or a coupon used up. Every step already done is undone (stock released, coupons released), and the cart opens again.' },
      { from: 'checking', to: 'ordered', event: 'place', action: function () { version++; stock = 1; uses = 1; }, note: 'Stock reserved, coupons redeemed, the Order snapshot written. The cart is finished.' },
      { from: 'active', to: 'abandoned', event: 'expire', note: 'No activity for a long time (30 days, say). Nothing was reserved, so nothing needs releasing; some shops email a reminder first.' }
    ]
  });
  function sync() { vars.set({ 'cart version': version, 'stock held': stock ? 'yes' : 'no', 'coupon uses': uses }); }
  sm.on(function (res) { if (res.reset) { version = 4; stock = 0; uses = 0; } sync(); });
  sync();
  var btns = k.stateButtons(sm, ['edit', 'checkout', 'fail', 'place', 'expire'], {
    name: 'Event buttons',
    help: 'Each button sends one event to the cart; Reset starts again. An event with no arrow from the current state is refused and the state flashes red. Try edit during CheckingOut (a second device), place twice, or edit after Ordered.',
    say: function (res) {
      if (!res.ok && res.event === 'edit' && res.from === 'checking') return '<b>Refused.</b> The cart is being checked out. An edit from another device now would change what is being charged, so it waits (409) until checkout ends.';
      if (!res.ok && res.from === 'ordered') return '<b>Refused.</b> The cart became an order. Changing it now would not change the order; the shop starts a new cart instead.';
      if (!res.ok && res.event === 'place') return '<b>Refused.</b> Only a cart in CheckingOut can become an order: pricing and the stock check must run first.';
      return null;
    }
  });
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
});

/* ================= races ================= */
DSA.viz('p34-race', function (body, k) {
  var C2 = [{ id: 'a', name: 'Checkout A' }, { id: 'b', name: 'Checkout B' }, { id: 'q', name: 'Coupons' }];
  var D2 = [{ id: 'p', name: 'Phone' }, { id: 'l', name: 'Laptop' }, { id: 's', name: 'CartStore', short: 'Store' }];
  var RUNS = {
    check: { actors: C2, intro: 'ONCE50 may be used once. Two shoppers press "place order" at the same moment, and checkout first asks "is it still unused?", then records the use, as two separate steps.', msgs: [
      { from: 'a', to: 'q', text: 'uses(ONCE50)?', note: 'Checkout A asks how many times it has been used.' },
      { from: 'q', to: 'a', text: '0', kind: 'return', note: 'None. A decides it may use it.' },
      { from: 'b', to: 'q', text: 'uses(ONCE50)?', note: 'Checkout B asks too, before A has recorded anything.' },
      { from: 'q', to: 'b', text: '0', kind: 'return', note: 'Also none. Both now believe the code is free.' },
      { from: 'a', to: 'q', text: 'record(o1)', note: 'A records its use.', v: { uses: 1 } },
      { from: 'b', to: 'q', text: 'record(o2)', note: 'B records its use too. A single-use coupon has been used <b>twice</b>. This is a check-then-act race: the answer to the check was out of date by the time B acted on it.', v: { uses: 2 } }
    ] },
    atomic: { actors: C2, intro: 'The fix: check and record in one step that nothing can split. In memory, ConcurrentHashMap.compute on the coupon\'s key; in SQL, one conditional UPDATE.', msgs: [
      { from: 'a', to: 'q', text: 'redeem(ONCE50, o1)', note: 'In one step: uses is 0, the limit is 1, so record o1. In SQL: <code>UPDATE coupons SET used = used + 1 WHERE code = ? AND used &lt; max_uses</code>.', v: { uses: 1 } },
      { from: 'b', to: 'q', text: 'redeem(ONCE50, o2)', note: 'B\'s step starts after A\'s has finished. Uses is 1, the limit is 1.' },
      { from: 'q', to: 'b', text: 'used up', kind: 'return', note: 'Refused. The UPDATE changed 0 rows, which is how the code knows.', v: { uses: 1 } },
      { from: 'b', to: 'b', text: 'release stock', kind: 'self', note: 'B undoes its stock reservation and reopens its cart. The shopper sees the price without the coupon.' },
      { from: 'a', to: 'q', text: 'redeem(ONCE50, o1)', note: 'A retries after a timeout. The ledger already holds o1, so it answers "ok" again without a second use: the order id is the idempotency key.', v: { uses: 1 } }
    ] },
    lww: { actors: D2, intro: 'One cart, open on a phone and a laptop. Both read version 4: [3 T-shirts]. The phone adds socks; the laptop adds a case. Each writes back the whole cart.', msgs: [
      { from: 'p', to: 's', text: 'get(c1)', note: 'The phone reads the cart.' },
      { from: 's', to: 'p', text: 'v4: 3 T-shirts', kind: 'return', note: 'Version 4.' },
      { from: 'l', to: 's', text: 'get(c1)', note: 'The laptop reads the same version.' },
      { from: 's', to: 'l', text: 'v4: 3 T-shirts', kind: 'return', note: 'Both now hold the same old copy.' },
      { from: 'p', to: 's', text: 'put(+socks)', note: 'The phone writes "3 T-shirts, socks".', v: { lines: 'T-shirts, socks' } },
      { from: 'l', to: 's', text: 'put(+case)', note: 'The laptop writes "3 T-shirts, case" over it. The socks are gone: a <b>lost update</b>. Nobody saw an error.', v: { lines: 'T-shirts, case' } }
    ] },
    version: { actors: D2, intro: 'The fix: optimistic locking. Each write says which version it started from; the store accepts it only if that is still the current version.', msgs: [
      { from: 'p', to: 's', text: 'put(+socks, if v4)', note: 'The phone writes with "if version is 4". It is, so the cart becomes version 5.', v: { lines: 'T-shirts, socks' } },
      { from: 'l', to: 's', text: 'put(+case, if v4)', note: 'The laptop also says "if version is 4". The store is at version 5.' },
      { from: 's', to: 'l', text: '409 stale', kind: 'return', note: 'Refused, and nothing is overwritten. In HTTP this is <code>If-Match</code> and 412, or a 409 with the current cart.' },
      { from: 'l', to: 's', text: 'get(c1)', note: 'The laptop reloads.' },
      { from: 's', to: 'l', text: 'v5: T-shirts, socks', kind: 'return', note: 'It now sees the socks.' },
      { from: 'l', to: 's', text: 'put(+case, if v5)', note: 'It applies "add a case" again to the fresh cart: version 6 has all three lines. Sending the change ("add a case") rather than the whole cart makes the retry automatic.', v: { lines: 'T-shirts, socks, case' } }
    ] }
  };
  var holder = k.h('div'), seq, msgs, cur, vars = k.vars();
  body.appendChild(k.tools(k.seg([['check', 'Coupon: check, then use'], ['atomic', 'Coupon: one step'], ['lww', 'Cart: last write wins'], ['version', 'Cart: version check']], 'check', function (v) { load(v); }, {
    name: 'Race',
    help: 'Two races, each shown broken and then fixed. The coupon race is about a limit (used at most once); watch "uses" under the diagram. The cart race is about two devices overwriting each other; watch the cart lines.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var coupon = cur === 'check' || cur === 'atomic', v = coupon ? { uses: 0 } : { lines: 'T-shirts' };
    for (var j = 0; j <= f.i; j++) if (msgs[j].v) v = msgs[j].v;
    vars.set(coupon ? { 'uses of ONCE50 (limit 1)': v.uses } : { 'cart lines': v.lines });
  } });
  function load(key) {
    cur = key; msgs = RUNS[key].msgs;
    seq = k.sequence({ label: 'a race', actors: RUNS[key].actors, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: RUNS[key].intro }].concat(msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('check');
});

/* ================= extensions ================= */
DSA.viz('p34-ext', function (body, k) {
  var POS = {
    Loyalty: [75, 40], Checkout: [248, 40], Cart: [370, 40],
    Inventory: [75, 150], Pricing: [220, 150], Catalog: [365, 150],
    Action: [90, 260], Rule: [220, 260], PriceList: [365, 260],
    NthItem: [75, 420], Condition: [220, 370], Experiment: [365, 420],
    SaleWindow: [220, 500]
  };
  var classes = [
    p34Cls(POS, 'Checkout', 'Checkout'),
    p34Cls(POS, 'Cart', 'Cart', 'record'),
    p34Cls(POS, 'Inventory', 'Inventory'),
    p34Cls(POS, 'Pricing', 'PricingEngine'),
    p34Cls(POS, 'Catalog', 'Catalog'),
    p34Cls(POS, 'Rule', 'Rule', 'record'),
    p34Cls(POS, 'Action', 'Action', 'interface'),
    p34Cls(POS, 'Condition', 'Condition', 'interface'),
    p34Cls(POS, 'Loyalty', 'LoyaltyAccount'),
    p34Cls(POS, 'PriceList', 'PriceList', 'record'),
    p34Cls(POS, 'Experiment', 'Experiment'),
    p34Cls(POS, 'NthItem', 'NthHalfOff', 'record'),
    p34Cls(POS, 'SaleWindow', 'SaleWindow', 'record')
  ];
  var rels = [
    { from: 'Checkout', to: 'Cart', type: 'dependency' },
    { from: 'Checkout', to: 'Inventory', type: 'dependency' },
    { from: 'Checkout', to: 'Pricing', type: 'dependency' },
    { from: 'Pricing', to: 'Catalog', type: 'dependency' },
    { from: 'Pricing', to: 'Rule', type: 'association', directed: true },
    { from: 'Rule', to: 'Action', type: 'association', directed: true },
    { from: 'Rule', to: 'Condition', type: 'association', directed: true },
    { from: 'Checkout', to: 'Loyalty', type: 'dependency' },
    { from: 'Catalog', to: 'PriceList', type: 'composition' },
    { from: 'Experiment', to: 'PriceList', type: 'dependency' },
    { from: 'NthItem', to: 'Action', type: 'implements' },
    { from: 'SaleWindow', to: 'Condition', type: 'implements' }
  ];
  var cd = k.classDiagram({ label: 'cart and pricing classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Checkout', 'Cart', 'Inventory', 'Pricing', 'Catalog', 'Rule', 'Action', 'Condition'], EXT = ['Loyalty', 'PriceList', 'Experiment', 'NthItem', 'SaleWindow'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: checkout, the cart, stock, the pricing engine with its rules (a condition and an action each), and the catalog of live prices. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    rule: { changed: [], added: ['NthItem'], say: '<b>A new rule type</b>, such as "every second item half price". New: <b>NthHalfOff</b>, one more Action record. Nothing else changes: no engine code, no checkout code, no other rule. Its test is a few lines. This is what the strategy and the rule list bought.' },
    currency: { changed: ['Catalog', 'Pricing'], added: ['PriceList'], say: '<b>Several currencies.</b> New: <b>PriceList</b>, the prices of every product in one currency, with that currency\'s minor unit (not every currency has two decimal places). Changed: <b>Catalog</b> looks a price up in the shopper\'s price list, and <b>PricingEngine</b> rounds to that currency\'s minor unit; a fixed coupon such as ₹200 needs an amount per currency, never a converted one. The order records the currency.' },
    loyalty: { changed: ['Checkout'], added: ['Loyalty'], say: '<b>Loyalty points.</b> New: <b>LoyaltyAccount</b>, with an atomic <code>redeem(points, orderId)</code> exactly like a coupon. Changed: <b>Checkout</b> redeems points after the stock step and releases them on failure. Points are often treated as a way to pay rather than a discount, and whether they lower the taxed amount depends on local rules, so ask before choosing.' },
    ab: { changed: ['Catalog'], added: ['Experiment', 'PriceList'], say: '<b>A/B price tests.</b> New: <b>Experiment</b>, which puts each shopper in a group (from a hash of their id, so the same shopper always sees the same price), and a <b>PriceList</b> per group. Changed: <b>Catalog</b> reads the shopper\'s price list. The order records which list it used, or later support questions cannot be answered. Check local consumer law before showing different people different prices.' },
    flash: { changed: ['Inventory'], added: ['SaleWindow'], say: '<b>A flash sale.</b> New: <b>SaleWindow</b>, a condition "now is between start and end", which reads the time from the pricing context so tests can set it. Changed: <b>Inventory</b>, because a sale with 100 units and 50,000 shoppers is where holding stock at "add to cart" for a few minutes, and a queue in front of checkout, start to pay off.' }
  };
  var note = p34Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['rule', 'New rule type'], ['currency', 'Currencies'], ['loyalty', 'Loyalty points'], ['ab', 'A/B prices'], ['flash', 'Flash sale']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
