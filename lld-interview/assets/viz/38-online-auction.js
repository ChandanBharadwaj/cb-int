/* Widgets for pages/38-online-auction.html
   p38-classes   the class diagram of the design (k.classDiagram); tap a class for its job and its partners
   p38-flows     three flows as sequence diagrams: a bid with an outbid notice, a proxy bid, closing and payment
   p38-chain     the bid rules as a chain (custom HTML): pick the bidder, the amount and the time; the first rule
                 that fails stops the bid; the increment table shows where the minimum comes from
   p38-race      two bids read the same highest bid (custom HTML timeline): no lock, then each fix (lock,
                 compare-and-set, single writer, conditional UPDATE) and the tie rule
   p38-close     the end of an auction on a timeline (custom SVG): a late bid against a late timer, hard close
                 against soft close (anti-sniping)
   p38-proxy     automatic (proxy) bidding worked step by step from two hidden maximums (k.player + custom HTML)
   p38-states    the auction lifecycle (k.stateMachine + k.stateButtons) with an actor picker and a bid button
   p38-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p38-style')) return;
  var st = document.createElement('style');
  st.id = 'p38-style';
  st.textContent =
    '.p38-grid2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:8px}' +
    '@media (max-width:520px){.p38-grid2{grid-template-columns:1fr}}' +
    '.p38-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px;min-width:0}' +
    '.p38-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p38-list{list-style:none;margin:0;padding:0}' +
    '.p38-list li{display:flex;gap:8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13px}' +
    '.p38-list li b{font:700 11.5px var(--mono);min-width:3.8em;color:var(--text-soft)}' +
    '.p38-list li em{margin-left:auto;font-style:normal;font:600 12px var(--mono);white-space:nowrap}' +
    '.p38-list li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p38-list li.s-done{border-left-color:var(--v-done)}' +
    '.p38-list li.s-done em{color:var(--v-done)}' +
    '.p38-list li.s-bad{border-left-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 8%,var(--bg-card))}' +
    '.p38-list li.s-bad em{color:var(--v-bad)}' +
    '.p38-list li.s-compare{border-left-color:var(--v-compare)}' +
    '.p38-list li.p38-future,.p38-list li.s-dim{opacity:.4}' +
    '.p38-chips{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}' +
    '.p38-chips span{font:600 12.5px var(--mono);border:2px solid var(--border);border-radius:8px;padding:2px 8px}' +
    '.p38-chips span.s-active{border-color:var(--v-active)}' +
    '.p38-chips span.s-bad{border-color:var(--v-bad);color:var(--v-bad)}' +
    '.p38-chips span.s-done{border-color:var(--v-done)}' +
    '.p38-chips span.s-dim{border-style:dashed;color:var(--text-soft)}' +
    '.p38-tl{display:block;width:100%;max-width:600px;margin:0 auto}' +
    '.p38-tl .p38-axis{stroke:var(--text-soft);stroke-width:1.5}' +
    '.p38-tl .p38-tick{stroke:var(--text-soft);stroke-width:1}' +
    '.p38-tl .p38-t{font:500 13px var(--mono);fill:var(--text-soft)}' +
    '.p38-tl .p38-l{font:700 13px var(--mono);fill:var(--text)}' +
    '.p38-tl .p38-win{fill:color-mix(in srgb,var(--v-frontier) 22%,transparent)}' +
    '.p38-tl .p38-end{stroke:var(--v-active);stroke-width:2.5}' +
    '.p38-tl .p38-newend{stroke:var(--v-done);stroke-width:2.5;stroke-dasharray:6 4}' +
    '.p38-tl .p38-timer{fill:var(--v-compare)}' +
    '.p38-tl .p38-bid{stroke:var(--bg-card);stroke-width:2}' +
    '.p38-tl .p38-bid.s-done{fill:var(--v-done)}' +
    '.p38-tl .p38-bid.s-bad{fill:var(--v-bad)}' +
    '.p38-tl .p38-zoom{fill:none;stroke:var(--border);stroke-dasharray:4 4}';
  document.head.appendChild(st);
})();

function p38Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p38Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
function p38Rs(r) { return '₹' + Number(r).toLocaleString('en-IN'); }
/* the EXAMPLE increment table, the same as TIERED in the code */
function p38Step(p) { return p < 1000 ? 50 : p < 5000 ? 100 : p < 20000 ? 250 : 500; }

/* ================= class diagram ================= */
var P38_ROLE = {
  Service: ['AuctionService', 'The front door. <code>placeBid</code> takes the auction\'s lock, runs the <b>BidRule</b>s, lets the <b>BiddingStrategy</b> record the bid, extends the end on a late bid, and releases the lock; only then does it tell the <b>AuctionListener</b>s. <code>tick</code> is the timer: open, ending soon, close, payment deadline. <code>cancel</code>, <code>pay</code> and <code>paymentFailed</code> move the lifecycle.', ['Rule', 'Listener', 'Auction']],
  Rule: ['BidRule', 'An <b>interface</b> with one method: return null if the bid passes, or the reason it fails. The service keeps a list: open and before the end time, not the seller, not banned, at least the minimum, funds (optional). The first failure stops the bid.', ['Service']],
  Listener: ['AuctionListener', 'An <b>interface</b> (an observer): <code>on(event)</code>. Events: outbid, ending soon, extended, won, sold, unsold, cancelled. A notification service implements it. Events are collected under the lock and sent after it is released.', ['Service']],
  Auction: ['Auction', 'One auction: the item, start time, end time (it moves on a soft close), starting price, reserve, the <b>Status</b>, the current price and leader, every accepted <b>Bid</b>, the watchers, and <b>one lock</b>. Every change to it happens under that lock.', ['Service', 'Item', 'Status', 'Bid', 'Strategy']],
  Item: ['Item', 'A <b>record</b>: what is sold and who sells it. Kept apart from the auction so an unsold item can be listed again in a new auction.', ['Auction']],
  Status: ['Status', 'An <b>enum</b>: DRAFT, SCHEDULED, OPEN, CLOSED, SOLD, UNSOLD, PAID, CANCELLED, with a table of the legal moves. Any other move is refused.', ['Auction']],
  Bid: ['Bid', 'A <b>record</b>, immutable: sequence number, bidder, amount, hidden maximum, time, and whether the system placed it. A bid is a fact about the past, so it never changes; a new price is a new Bid.', ['Auction']],
  Strategy: ['BiddingStrategy', 'An <b>interface</b> (a strategy): <code>minimum(auction, bidder)</code> and <code>place(...)</code>. <b>Manual</b>: the bid is the new price. <b>Proxy</b>: each bidder gives a hidden maximum and the system bids for them. It reads the <b>IncrementRule</b>.', ['Auction', 'Proxy', 'Increment']],
  Proxy: ['Proxy', 'Automatic bidding: implements <b>BiddingStrategy</b>. The leader pays one increment above the best rival\'s maximum, never more than their own maximum; a tie goes to whoever reached that maximum first.', ['Strategy', 'Increment']],
  Increment: ['IncrementRule', 'An <b>interface</b>: <code>step(price)</code>. The example table: below ₹1,000 the next bid must be ₹50 more; up to ₹4,999, ₹100; up to ₹19,999, ₹250; above that, ₹500.', ['Strategy', 'Proxy']]
};
var P38_POS = {
  Service: [220, 30],
  Rule: [62, 100], Listener: [370, 100],
  Item: [52, 190], Auction: [220, 190], Status: [384, 190],
  Bid: [50, 300], Strategy: [196, 300],
  Proxy: [118, 410], Increment: [330, 410],
  /* extension boxes, hidden until an extension shows them (never two at once) */
  BuyNow: [384, 300], Sealed: [384, 300], Allocation: [384, 300], Descending: [118, 410]
};
function p38Classes() {
  var P = P38_POS;
  return [
    p38Cls(P, 'Rule', 'BidRule', 'interface', null, ['+ check(req)']),
    p38Cls(P, 'Service', 'AuctionService', null, null, ['+ placeBid(...)', '+ tick(now)']),
    p38Cls(P, 'Listener', 'AuctionListener', 'interface', null, ['+ on(event)']),
    p38Cls(P, 'Item', 'Item', 'record', ['title, sellerId']),
    p38Cls(P, 'Auction', 'Auction', null, ['status, endAt', 'price, leader', 'lock']),
    p38Cls(P, 'Status', 'Status', 'enum', ['OPEN, SOLD, …']),
    p38Cls(P, 'Bid', 'Bid', 'record', ['seq, bidder', 'amount, max']),
    p38Cls(P, 'Strategy', 'BiddingStrategy', 'interface', null, ['+ minimum(a, who)', '+ place(...)']),
    p38Cls(P, 'Proxy', 'Proxy', null, ['(hidden maxes)']),
    p38Cls(P, 'Increment', 'IncrementRule', 'interface', null, ['+ step(price)'])
  ];
}
function p38Rels() {
  return [
    { from: 'Service', to: 'Rule', type: 'dependency' },
    { from: 'Service', to: 'Listener', type: 'dependency' },
    { from: 'Service', to: 'Auction', type: 'association', directed: true, toMult: '*' },
    { from: 'Auction', to: 'Item', type: 'association', directed: true },
    { from: 'Auction', to: 'Status', type: 'association', directed: true },
    { from: 'Auction', to: 'Bid', type: 'composition', toMult: '*' },
    { from: 'Auction', to: 'Strategy', type: 'association', directed: true },
    { from: 'Proxy', to: 'Strategy', type: 'implements' },
    { from: 'Proxy', to: 'Increment', type: 'dependency' }
  ];
}

DSA.viz('p38-classes', function (body, k) {
  var note = p38Note(k);
  var cd = k.classDiagram({ label: 'online auction classes', classes: p38Classes(), relations: p38Rels(), maxBox: 200 });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  cd.onClass(function (id) {
    var r = P38_ROLE[id], m = {};
    Object.keys(P38_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Ten classes. At the top, <b>AuctionService</b>, the front door, with the two lists it runs: <b>BidRule</b>s before a bid and <b>AuctionListener</b>s after it. In the middle, the <b>Auction</b> with its <b>Item</b>, its <b>Status</b> and its <b>Bid</b>s. At the bottom, the swappable part: a <b>BiddingStrategy</b> (plain or <b>Proxy</b>) that reads an <b>IncrementRule</b>. Tap a class.');
});

/* ================= key flows ================= */
DSA.viz('p38-flows', function (body, k) {
  var B = { id: 'b', name: 'Ben (bidder)', short: 'Ben' }, S = { id: 's', name: 'AuctionService', short: 'Service' },
    A = { id: 'a', name: 'Auction a1', short: 'Auction' }, N = { id: 'n', name: 'Notifier', short: 'Notifier' },
    H = { id: 'h', name: 'Asha (bidder)', short: 'Asha' }, T = { id: 't', name: 'Timer', short: 'Timer' };
  var FLOWS = {
    bid: { actors: [B, S, A, N, H], intro: 'Asha leads auction a1 at ₹1,000. Ben bids ₹1,100. Every number is an example.', msgs: [
      { from: 'b', to: 's', text: 'bid ₹1,100', note: 'Ben\'s app sends <code>placeBid(a1, ben, 1100)</code>. The server, not the phone, decides the time: 11:42:07.' },
      { from: 's', to: 'a', text: 'lock()', note: 'The service takes <b>a1\'s lock</b>. Bids on other auctions do not wait; another bid on a1 would wait here.' },
      { from: 's', to: 's', text: 'run the rules', kind: 'self', note: 'Under the lock: a1 is OPEN and 11:42:07 is before the end; Ben is not the seller and not banned; ₹1,100 ≥ ₹1,000 + ₹100 (the increment at ₹1,000).' },
      { from: 's', to: 'a', text: 'record bid #8', note: 'A new immutable <b>Bid</b> with server sequence number #8 is appended. Price ₹1,100, leader Ben. The end is more than 2 minutes away, so no extension.' },
      { from: 's', to: 'a', text: 'unlock()', note: 'The change is complete, so the lock is released. The next bid on a1 can start now.' },
      { from: 's', to: 'n', text: 'OUTBID asha', kind: 'async', note: 'Only now, after the unlock, the service hands the event to the observers. A slow email or push never holds the auction\'s lock.' },
      { from: 'n', to: 'h', text: 'you were outbid', kind: 'async', note: 'Asha\'s phone says "You were outbid: ₹1,100". If sending fails, the notifier retries; the bid is already safe.' },
      { from: 's', to: 'b', text: 'you lead ₹1,100', kind: 'return', note: 'Ben gets his answer: accepted, highest bidder at ₹1,100, with sequence number #8.' }
    ] },
    proxy: { actors: [B, S, A, N], intro: 'A proxy auction. Asha has set a hidden maximum of ₹1,500; the price is ₹1,000. Ben enters a maximum of ₹1,250.', msgs: [
      { from: 'b', to: 's', text: 'max ₹1,250', note: 'Ben enters the most he will pay: ₹1,250. The system will bid for him, as little as needed.' },
      { from: 's', to: 'a', text: 'lock()', note: 'The same lock as a plain bid. The rules pass: ₹1,250 ≥ ₹1,000 + ₹100.' },
      { from: 's', to: 's', text: 'compare maxes', kind: 'self', note: 'The <b>Proxy</b> strategy compares the two hidden maximums: Asha ₹1,500, Ben ₹1,250. Asha\'s covers Ben\'s.' },
      { from: 's', to: 'a', text: '#9 Ben ₹1,250', note: 'Ben\'s bid is recorded at his full maximum: ₹1,250.' },
      { from: 's', to: 'a', text: '#10 Asha ₹1,350', note: 'The system bids for Asha: one increment above Ben\'s maximum, ₹1,250 + ₹100 = ₹1,350, which is below her ₹1,500. Marked as an automatic bid.' },
      { from: 's', to: 'a', text: 'unlock()', note: 'Both bids went in under one lock, so no other bid could land between them.' },
      { from: 's', to: 'n', text: 'OUTBID ben', kind: 'async', note: 'Ben is outbid at once, by a bid he never saw coming. Asha is not told anything: she is still in front.' },
      { from: 's', to: 'b', text: 'outbid at once', kind: 'return', note: 'Ben\'s answer: accepted, but another bidder\'s maximum is higher. Price ₹1,350.' }
    ] },
    close: { actors: [T, S, A, N, H], intro: 'Auction a1 ends at 12:00:00. Asha leads at ₹1,200; the reserve is ₹1,100.', msgs: [
      { from: 't', to: 's', text: 'tick 12:00:01', note: 'The timer (a scheduler, page 31) wakes up a second late. That is normal; the design must not depend on it being exact.' },
      { from: 's', to: 'a', text: 'lock()', note: 'The close takes the <b>same lock</b> as a bid. A bid either got the lock before this moment, or it will find the auction closed.' },
      { from: 's', to: 's', text: 'end still 12:00?', kind: 'self', note: 'The service re-checks the end time under the lock. With soft close a late bid may have moved it; then it re-arms the timer and stops here.' },
      { from: 's', to: 'a', text: 'CLOSED #12', note: 'Status OPEN → <b>CLOSED</b>, and the close gets sequence number #12. Every accepted bid has a smaller number.' },
      { from: 's', to: 'a', text: 'settle: SOLD', note: '₹1,200 ≥ the ₹1,100 reserve, so CLOSED → <b>SOLD</b> to Asha at ₹1,200, with a payment deadline (2 days, an example).' },
      { from: 's', to: 'a', text: 'unlock()', note: 'Close and settle were one locked step.' },
      { from: 's', to: 'n', text: 'WON, SOLD, ENDED', kind: 'async', note: 'After the unlock: "you won" to Asha, "sold" to the seller, "ended" to the other bidders and the watchers.' },
      { from: 'n', to: 'h', text: 'you won ₹1,200', kind: 'async', note: 'Asha gets the result and a link to pay.' },
      { from: 'h', to: 's', text: 'pay()', note: 'Asha pays (page 35 covers holds and payments). SOLD → <b>PAID</b>. If she does not pay by the deadline, the timer starts the payment-failed path instead.' }
    ] }
  };
  var holder = k.h('div'), seq;
  body.appendChild(k.tools(k.seg([['bid', 'Bid and outbid'], ['proxy', 'Proxy bid'], ['close', 'Close and pay']], 'bid', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Bid and outbid: one bid under the auction\'s lock, then the notice to the old leader after the lock is released. Proxy bid: a bid that is beaten at once by a hidden maximum. Close and pay: the timer closes the auction under the same lock, settles it, and the winner pays.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1900, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'online auction flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('bid');
});

/* ================= the bid rules ================= */
DSA.viz('p38-chain', function (body, k) {
  var PRICE = 1200, LEADER = 'Asha', HOLD = { ben: 1450, sara: 99999, bob: 99999 };
  var who = 'ben', amount = 1300, ended = false;
  var NAMES = { ben: 'Ben', sara: 'Sara (the seller)', bob: 'Bob (banned)' };
  var rulesEl = k.h('ol', { class: 'p38-list' }), incEl = k.h('ol', { class: 'p38-list' }), note = p38Note(k);
  var BANDS = [[0, 999, 50], [1000, 4999, 100], [5000, 19999, 250], [20000, null, 500]];
  function rules() {
    var min = PRICE + p38Step(PRICE);
    return [
      ['open', 'Open and before the end time', function () { return ended ? 'the end time has passed' : null; }],
      ['seller', 'Not the seller', function () { return who === 'sara' ? 'Sara listed this item' : null; }],
      ['banned', 'Not banned', function () { return who === 'bob' ? 'Bob is banned' : null; }],
      ['min', 'At least ' + p38Rs(PRICE) + ' + ' + p38Rs(p38Step(PRICE)) + ' = ' + p38Rs(min), function () { return amount < min ? 'needs ' + p38Rs(min) : null; }],
      ['funds', 'Funds can be held (optional)', function () { return amount > HOLD[who] ? 'can hold ' + p38Rs(HOLD[who]) : null; }]
    ];
  }
  function draw() {
    var rs = rules(), failed = -1, why = '';
    rulesEl.textContent = '';
    rs.forEach(function (r, i) {
      var res = failed >= 0 ? null : r[2]();
      if (failed < 0 && res) { failed = i; why = res; }
      var cls = failed >= 0 && i > failed ? 's-dim' : (failed === i ? 's-bad' : 's-done');
      rulesEl.appendChild(k.h('li', { class: cls }, k.h('b', { text: String(i + 1) }), k.h('span', { text: r[1] }),
        k.h('em', { text: failed >= 0 && i > failed ? 'not run' : failed === i ? 'fails' : 'passes' })));
    });
    var ok = failed < 0;
    rulesEl.appendChild(k.h('li', { class: ok ? 's-active' : 's-bad' }, k.h('b', { text: '→' }),
      k.h('span', { text: ok ? 'Accepted: ' + NAMES[who].split(' ')[0] + ' leads at ' + p38Rs(amount) : 'Refused: ' + why }), k.h('em', { text: ok ? 'commit' : 'no change' })));
    incEl.textContent = '';
    BANDS.forEach(function (b) {
      var on = PRICE >= b[0] && (b[1] == null || PRICE <= b[1]);
      incEl.appendChild(k.h('li', { class: on ? 's-active' : '' }, k.h('span', { text: b[1] == null ? p38Rs(b[0]) + ' and up' : p38Rs(b[0]) + ' to ' + p38Rs(b[1]) }), k.h('em', { text: '+' + p38Rs(b[2]) })));
    });
    var name = NAMES[who].split(' ')[0];
    if (ok) note.say('<b>Accepted.</b> All five rules pass, so under the auction\'s lock the service records ' + name + '\'s bid of ' + p38Rs(amount) + ' with the next sequence number. After the lock is released, ' + LEADER + ' is told she was outbid.');
    else note.say('<b>Refused at rule ' + (failed + 1) + ':</b> ' + why + '. The rules after it do not run, nothing is written, and ' + LEADER + ' still leads at ' + p38Rs(PRICE) + '. ' +
      (failed === 3 ? 'The minimum comes from the increment table: the price ' + p38Rs(PRICE) + ' is in the ₹1,000 to ₹4,999 band, so the step is ₹100.' :
        failed === 4 ? 'This optional rule asks the wallet (page 35) to hold the amount; ' + name + '\'s wallet can hold ' + p38Rs(HOLD[who]) + ' in this example.' :
          failed === 0 ? 'The time check uses the server\'s clock, not the phone\'s, and it runs even if the timer has not closed the auction yet.' : 'This rule does not depend on the price, so a real service can run it before taking the lock.'));
  }
  var bidder = k.seg([['ben', 'Ben'], ['sara', 'Sara (seller)'], ['bob', 'Bob (banned)']], who, function (v) { who = v; draw(); }, {
    name: 'Bidder',
    help: 'Picks who bids. Ben is an ordinary bidder; Sara listed the item; Bob is banned. Watch which rule stops Sara and Bob, and that the rules after it never run.'
  });
  var amt = k.slider({ label: 'Amount', min: 1000, max: 1600, step: 50, value: amount, fmt: p38Rs,
    help: 'Sets the bid. Below ₹1,300 rule 4 fails (₹1,200 + the ₹100 step). Above ₹1,450 Ben fails rule 5, because his wallet can hold only ₹1,450 in this example.',
    on: function (v) { amount = v; draw(); } });
  var time = k.seg([['open', 'Before the end'], ['ended', 'After the end']], 'open', function (v) { ended = v === 'ended'; draw(); }, {
    name: 'Before / after the end',
    help: 'Moves the bid to just after the end time, before the timer has closed the auction. Rule 1 still refuses it, because it compares the time, not only the status.'
  });
  body.appendChild(k.tools(bidder, time));
  body.appendChild(k.tools(amt));
  body.appendChild(k.stage(k.h('div', { class: 'p38-grid2' },
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'The rules, in order (Asha leads at ₹1,200)' }), rulesEl),
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'Increment table (example)' }), incEl))));
  body.appendChild(note);
  draw();
});

/* ================= the race between two bids ================= */
DSA.viz('p38-race', function (body, k) {
  /* each mode runs its steps on a small state and records a snapshot per step */
  function told(s, who) { if (s.told.indexOf(who) < 0) s.told.push(who); }
  var SC = {
    none: { title: 'No lock', intro: 'Chen leads at ₹1,000; the next bid must be at least ₹1,100. Asha bids ₹1,100 and Ben bids ₹1,200 in the same millisecond, on two threads, with no lock.', steps: [
      ['Asha', 'reads highest: ₹1,000', function (s) { s.seenA = s.high; }],
      ['Ben', 'reads highest: ₹1,000', function (s) { s.seenB = s.high; }],
      ['both', 'check: 1,100 ≥ 1,100 ✓ and 1,200 ≥ 1,100 ✓', function () {}],
      ['Ben', 'writes highest = ₹1,200 (Ben)', function (s) { s.high = 1200; s.leader = 'Ben'; s.acc.push(1200); told(s, 'Ben'); }],
      ['Asha', 'writes highest = ₹1,100 (Asha)', function (s) { s.high = 1100; s.leader = 'Asha'; s.acc.push(1100); told(s, 'Asha'); }],
      ['result', 'the lower bid leads', function () {}]
    ], notes: [
      'Asha\'s thread reads the highest bid: ₹1,000.',
      'Before Asha writes anything, Ben\'s thread reads it too: still ₹1,000. Both threads now hold the same, soon stale, value.',
      'Each thread checks its bid against the value it read. Both checks pass, because both compare with ₹1,000.',
      'Ben\'s thread writes first: highest = ₹1,200. Ben is told he leads.',
      'Asha\'s thread writes its result over Ben\'s: highest = ₹1,100. Asha is told she leads. This is a <b>lost update</b>: Ben\'s write is gone.',
      '<b>Broken.</b> ₹1,200 was accepted, yet ₹1,100 is the highest bid. Both bidders were told they lead. If the auction closes now, Asha wins with the smaller bid. The code\'s comparison run reproduces this every time.'
    ] },
    lock: { title: 'Lock', intro: 'The same two bids. Now each bid takes the auction\'s lock before it reads, and holds it until it has written.', steps: [
      ['Asha', 'takes the lock of a1', function (s) { s.lock = 'Asha'; }],
      ['Ben', 'waits for the lock', function (s) { s.wait = 'Ben'; }],
      ['Asha', 'reads ₹1,000, 1,100 ≥ 1,100 ✓, writes #8', function (s) { s.high = 1100; s.leader = 'Asha'; s.acc.push(1100); s.seq = 8; }],
      ['Asha', 'unlocks', function (s) { s.lock = 'Ben'; s.wait = '–'; }],
      ['Ben', 'reads ₹1,100, 1,200 ≥ 1,200 ✓, writes #9', function (s) { s.high = 1200; s.leader = 'Ben'; s.acc.push(1200); s.seq = 9; }],
      ['Ben', 'unlocks; Asha told "outbid"', function (s) { s.lock = '–'; told(s, 'Ben'); }],
      ['result', 'highest = the larger bid', function () {}]
    ], notes: [
      'Asha\'s thread gets <b>a1\'s lock</b> first. Each auction has its own lock, so bids on other auctions are not slowed down.',
      'Ben\'s thread asks for the same lock and waits. Waiting here costs microseconds.',
      'Asha reads ₹1,000, checks, and writes ₹1,100 with sequence number #8. Nobody else can read the highest bid in between.',
      'Asha\'s thread releases the lock; Ben\'s thread gets it.',
      'Ben reads the <b>new</b> value, ₹1,100. ₹1,200 ≥ ₹1,100 + ₹100, so it passes, and he writes ₹1,200 with #9.',
      'Ben\'s thread releases the lock. Then, outside the lock, Asha gets "you were outbid".',
      '<b>Fixed.</b> The read, the check and the write are one step for each bid. Sequence numbers follow the order of the writes, and the larger bid leads.'
    ] },
    cas: { title: 'Compare-and-set', intro: 'No lock. The highest bid is one immutable record (amount, bidder, sequence number) behind an atomic reference.', steps: [
      ['both', 'read top = (₹1,000, Chen, #7)', function (s) { s.seenA = s.seenB = 1000; }],
      ['both', 'build (₹1,100, Asha, #8) and (₹1,200, Ben, #9)', function () {}],
      ['Ben', 'CAS(#7 → #9): true', function (s) { s.high = 1200; s.leader = 'Ben'; s.acc.push(1200); s.seq = 9; told(s, 'Ben'); }],
      ['Asha', 'CAS(#7 → #8): false', function (s) { s.retry = true; }],
      ['Asha', 'reads again: ₹1,200; 1,100 < 1,300 ✗', function (s) { s.refused.push('Asha ₹1,100'); }],
      ['result', 'highest = the larger bid', function () {}]
    ], notes: [
      'Both threads read the current top record: ₹1,000 by Chen, #7.',
      'Each builds the record it wants to put in its place. Nothing shared has changed yet.',
      'Ben\'s thread calls <code>compareAndSet(top #7, new #9)</code>: "swap only if the top is still #7". It is, so the swap happens in one atomic step.',
      'Asha\'s thread tries the same swap. The top is #9 now, not #7, so the compare fails and nothing is written. No thread waited.',
      'Asha\'s thread starts again from the new top: ₹1,200. Her ₹1,100 is below ₹1,300 now, so her bid is refused with "outbid, at least ₹1,300".',
      '<b>Fixed.</b> One swap decides. This fits when the whole change is one value; with proxy bids, an end time and a status to change together, a lock is simpler.'
    ] },
    queue: { title: 'Single writer', intro: 'No lock on the bid path. Every bid for a1 goes into a1\'s queue, and one thread applies them in turn.', steps: [
      ['both', 'put their bids in a1\'s queue', function (s) { s.queue = ['Asha ₹1,100', 'Ben ₹1,200']; }],
      ['writer', 'takes Asha ₹1,100: ✓, #8', function (s) { s.queue.shift(); s.high = 1100; s.leader = 'Asha'; s.acc.push(1100); s.seq = 8; }],
      ['writer', 'takes Ben ₹1,200: ✓, #9', function (s) { s.queue.shift(); s.high = 1200; s.leader = 'Ben'; s.acc.push(1200); s.seq = 9; told(s, 'Ben'); }],
      ['result', 'answers go back to both', function () {}]
    ], notes: [
      'Both request threads put their bid into the auction\'s queue and wait for an answer (a future). The queue keeps the order they arrived in.',
      'The writer, the only thread that changes a1, takes Asha\'s bid: ₹1,100 ≥ ₹1,100. Highest = ₹1,100, #8.',
      'Then Ben\'s bid: ₹1,200 ≥ ₹1,200. Highest = ₹1,200, #9. No other thread ever touches a1, so there is nothing to race.',
      '<b>Fixed.</b> This is the "actor" style: one owner per auction (or per group of auctions). It also gives a natural order for a log. The cost: one hot auction is limited to one thread.'
    ] },
    db: { title: 'Conditional UPDATE', intro: 'The highest bid lives in a database row. Each bid is one UPDATE whose WHERE clause is the check.', steps: [
      ['Asha', 'UPDATE … WHERE min_next <= 1100', function (s) { s.high = 1100; s.leader = 'Asha'; s.acc.push(1100); s.row = 'locked by Asha'; }],
      ['Ben', 'UPDATE … WHERE min_next <= 1200: waits for the row', function (s) { s.wait = 'Ben'; }],
      ['Asha', 'COMMIT: 1 row updated', function (s) { s.row = 'min_next = 1,200'; s.wait = '–'; }],
      ['Ben', 're-checks 1,200 <= 1,200: 1 row updated', function (s) { s.high = 1200; s.leader = 'Ben'; s.acc.push(1200); s.row = 'min_next = 1,300'; told(s, 'Ben'); }],
      ['result', 'the database did the locking', function () {}]
    ], notes: [
      'Asha\'s request runs <code>UPDATE auctions SET high = 1100, leader = \'asha\', min_next = 1200 WHERE id = \'a1\' AND status = \'OPEN\' AND min_next &lt;= 1100</code>. The database locks the row while it changes it.',
      'Ben\'s UPDATE needs the same row and waits for Asha\'s transaction to finish.',
      'Asha\'s transaction commits: 1 row updated, so her bid is accepted. <code>min_next</code> is now ₹1,200.',
      'Ben\'s UPDATE continues. In PostgreSQL\'s default isolation level it checks its WHERE again against the new row: 1,200 &lt;= 1,200, so 1 row is updated. Had Ben bid ₹1,150, the answer would be 0 rows: refused.',
      '<b>Fixed.</b> "0 rows updated" means "someone got there first". This works across many app servers with no lock in the app; the row lock is held only for one short statement.'
    ] },
    tie: { title: 'Same amount', intro: 'A proxy auction: Asha and Ben both set a maximum of ₹1,500. Ben\'s phone clock is 3 seconds slow.', steps: [
      ['Asha', 'arrives 11:42:07.120, gets #8', function (s) { s.seq = 8; s.high = 1500; s.leader = 'Asha'; s.acc.push(1500); }],
      ['Ben', 'arrives 11:42:07.135, gets #9', function (s) { s.seq = 9; s.acc.push(1500); }],
      ['auction', 'equal maximum: #8 came first', function () {}],
      ['result', 'Asha leads at ₹1,500', function () {}]
    ], notes: [
      'Asha\'s bid reaches the server first. Under the lock it gets sequence number <b>#8</b>.',
      'Ben\'s bid arrives 15 ms later and gets <b>#9</b>. His app says he tapped at 11:42:04, earlier than Asha, but that time comes from his phone, which is 3 seconds slow. The server ignores it.',
      'The two maximums are equal. The tie rule: the bid with the smaller server sequence number wins.',
      '<b>Asha leads at ₹1,500.</b> Ordering by the server\'s sequence number is fair and cannot be faked. A time sent by the client can be wrong by seconds, or changed on purpose.'
    ] }
  };
  function build(key) {
    var c = SC[key], s = { high: 1000, leader: 'Chen', acc: [], told: [], refused: [], seq: 7, lock: '–', wait: '–', queue: [], row: 'min_next = 1,100' }, frames = [];
    frames.push({ i: -1, s: JSON.parse(JSON.stringify(s)), note: c.intro + ' Press Play, or step with the arrows.' });
    c.steps.forEach(function (st, i) { st[2](s); frames.push({ i: i, s: JSON.parse(JSON.stringify(s)), note: c.notes[i] }); });
    return frames;
  }
  var key = 'none';
  var stateEl = k.h('div', { class: 'p38-chips' }), stepsEl = k.h('ol', { class: 'p38-list' });
  var grid = k.h('div', { class: 'p38-grid2' },
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'What each thread does, in time order' }), stepsEl),
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'Shared state' }), stateEl));
  function chip(label, val, st) { return k.h('span', { class: st ? 's-' + st : '', text: label + ': ' + val }); }
  function draw(f) {
    var s = f.s, c = SC[key], last = f.i === c.steps.length - 1;
    stateEl.textContent = '';
    var wrong = s.acc.length && s.high < Math.max.apply(null, s.acc);
    stateEl.appendChild(chip('highest', p38Rs(s.high) + ' ' + s.leader, wrong ? 'bad' : last ? 'done' : 'active'));
    stateEl.appendChild(chip('accepted', s.acc.length ? s.acc.map(p38Rs).join(', ') : 'none', ''));
    if (key === 'none') stateEl.appendChild(chip('told "you lead"', s.told.length ? s.told.join(', ') : 'nobody', s.told.length > 1 ? 'bad' : ''));
    if (key !== 'none' && key !== 'db') stateEl.appendChild(chip('last seq', '#' + s.seq, ''));
    if (key === 'lock') { stateEl.appendChild(chip('lock held by', s.lock, s.lock !== '–' ? 'active' : '')); stateEl.appendChild(chip('waiting', s.wait, s.wait !== '–' ? 'dim' : '')); }
    if (key === 'cas' && s.refused.length) stateEl.appendChild(chip('refused', s.refused.join(', '), 'dim'));
    if (key === 'queue') stateEl.appendChild(chip('queue', s.queue.length ? s.queue.join(' | ') : 'empty', ''));
    if (key === 'db') { stateEl.appendChild(chip('row', s.row, '')); stateEl.appendChild(chip('waiting', s.wait, s.wait !== '–' ? 'dim' : '')); }
    stepsEl.textContent = '';
    c.steps.forEach(function (st, i) {
      var cls = i > f.i ? 'p38-future' : i === f.i ? (st[0] === 'result' ? (key === 'none' ? 's-bad' : 's-done') : 's-active') : '';
      stepsEl.appendChild(k.h('li', { class: cls }, k.h('b', { text: st[0] }), k.h('span', { text: st[1] })));
    });
  }
  var opts = Object.keys(SC).map(function (x) { return [x, SC[x].title]; });
  body.appendChild(k.tools(k.seg(opts, key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Race and fixes',
    help: 'Picks how the two bids are handled, then replays them step by step. No lock shows the bug: both read ₹1,000 and the lower bid ends up highest. Lock, Compare-and-set, Single writer and Conditional UPDATE are four fixes; Same amount shows the tie rule. The shared-state box changes as each step runs.'
  })));
  body.appendChild(k.stage(grid));
  var player = k.player({ frames: build(key), interval: 1800, draw: draw });
});

/* ================= the end of an auction ================= */
DSA.viz('p38-close', function (body, k) {
  var mode = 'hard', bidAt = -30, delay = 1.5, WIN = 120;
  var W = 440, X0 = 34, X1 = 410, svg = k.s('svg', { viewBox: '0 0 ' + W + ' 256', class: 'p38-tl', role: 'img', 'aria-label': 'timeline of the end of an auction' });
  var vars = k.vars(), note = p38Note(k);
  function clock(t) {
    var tt = 43200 + t, h = Math.floor(tt / 3600), m = Math.floor((tt % 3600) / 60), sec = tt - h * 3600 - m * 60;
    var ss = sec.toFixed(1); if (sec < 10) ss = '0' + ss;
    return h + ':' + String(m).padStart(2, '0') + ':' + ss.replace(/\.0$/, '');
  }
  function run() {
    var end = 0, out = { accepted: false, why: '', newEnd: null, closeAt: null, rearm: false, order: '' };
    var timer = end + delay;
    if (bidAt < timer) {                                   // the bid takes the lock first
      out.order = 'bid first';
      if (bidAt >= end) out.why = 'its time ' + clock(bidAt) + ' is not before the end ' + clock(end) + ', although the status is still OPEN';
      else {
        out.accepted = true;
        if (mode === 'soft' && end - bidAt < WIN) { end = bidAt + WIN; out.newEnd = end; }
      }
    } else {
      out.order = 'timer first';
      out.why = 'the timer closed the auction at ' + clock(timer) + ', before the bid arrived; it finds status CLOSED';
    }
    if (out.newEnd != null) { out.rearm = true; out.closeAt = end + delay; } else out.closeAt = timer;
    out.end = end;
    return out;
  }
  function xBig(t) { return X0 + (k.clamp(t, -180, 180) + 180) / 360 * (X1 - X0); }
  function xZoom(t) { return X0 + (k.clamp(t, -5, 5) + 5) / 10 * (X1 - X0); }
  function txt(x, y, t, cls, anchor) { svg.appendChild(k.s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', text: t })); }
  function draw() {
    var o = run();
    svg.textContent = '';
    /* the whole view: 11:57 to 12:03 */
    var Y = 82;
    txt(X0 - 4, 18, 'Last 3 minutes and after', 'p38-l', 'start');
    if (mode === 'soft') svg.appendChild(k.s('rect', { x: xBig(-WIN), y: Y - 22, width: xBig(0) - xBig(-WIN), height: 22, class: 'p38-win' }));
    svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: Y, y2: Y, class: 'p38-axis' }));
    [-180, -120, -60, 0, 60, 120, 180].forEach(function (t) {
      svg.appendChild(k.s('line', { x1: xBig(t), x2: xBig(t), y1: Y - 4, y2: Y + 4, class: 'p38-tick' }));
      if (t % 120 === 0 || t === 180 || t === -180) txt(xBig(t), Y + 20, clock(t).slice(0, 5), 'p38-t');
    });
    svg.appendChild(k.s('line', { x1: xBig(0), x2: xBig(0), y1: Y - 26, y2: Y + 6, class: 'p38-end' }));
    if (o.newEnd != null) {
      svg.appendChild(k.s('line', { x1: xBig(o.newEnd), x2: xBig(o.newEnd), y1: Y - 26, y2: Y + 6, class: 'p38-newend' }));
      txt(xBig(o.newEnd) + 5, Y - 30, 'new end', 'p38-l', 'start');
    }
    svg.appendChild(k.s('circle', { cx: xBig(bidAt), cy: Y, r: 7, class: 'p38-bid ' + (o.accepted ? 's-done' : 's-bad') }));
    txt(xBig(0) - 5, Y - 30, 'end', 'p38-l', 'end');
    /* the zoom: 5 seconds either side of the original end */
    var Z = 190;
    txt(X0 - 4, Z - 50, 'Zoom: 5 s either side of 12:00', 'p38-l', 'start');
    svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: Z, y2: Z, class: 'p38-axis' }));
    [-4, -2, 0, 2, 4].forEach(function (t) {
      svg.appendChild(k.s('line', { x1: xZoom(t), x2: xZoom(t), y1: Z - 4, y2: Z + 4, class: 'p38-tick' }));
      txt(xZoom(t), Z + 20, t === 0 ? '12:00:00' : (t > 0 ? '+' : '−') + Math.abs(t) + ' s', 'p38-t');
    });
    svg.appendChild(k.s('line', { x1: xZoom(0), x2: xZoom(0), y1: Z - 22, y2: Z + 6, class: 'p38-end' }));
    var tx = xZoom(delay);
    svg.appendChild(k.s('path', { d: 'M' + (tx - 8) + ',' + (Z - 22) + 'L' + (tx + 8) + ',' + (Z - 22) + 'L' + tx + ',' + (Z - 8) + 'Z', class: 'p38-timer' }));
    txt(tx, Z + 40, 'timer', 'p38-l');
    if (bidAt >= -5) {
      svg.appendChild(k.s('circle', { cx: xZoom(bidAt), cy: Z, r: 7, class: 'p38-bid ' + (o.accepted ? 's-done' : 's-bad') }));
      txt(k.clamp(xZoom(bidAt), X0 + 14, X1 - 14), Z - 28, 'bid', 'p38-l');
    } else txt(X0 + 2, Z - 28, '← bid', 'p38-l', 'start');
    vars.set({ 'bid arrives': clock(bidAt), 'timer fires': clock(delay), 'bid': o.accepted ? 'accepted' : 'refused', 'end': clock(o.end), 'closes at': clock(o.closeAt) });
    var s;
    if (o.accepted && o.newEnd != null) s = '<b>Accepted, and the end moves.</b> The bid came ' + (-bidAt) + ' s before the end, inside the last 2 minutes, so the end becomes ' + clock(o.newEnd) + ' (bid time + 2 minutes). When the timer fires at ' + clock(delay) + ' it re-checks the end under the lock, finds it later, and re-arms itself. Rivals get 2 minutes to answer: no last-second "sniping".';
    else if (o.accepted) s = '<b>Accepted.</b> The bid took the lock before the timer and its time is before the end, so it gets a sequence number smaller than the close. ' + (mode === 'hard' ? 'With a hard close the end never moves: if this was the last second, rivals had no time to answer.' : 'It came more than 2 minutes before the end, so the end does not move.');
    else s = '<b>Refused.</b> The bid is refused because ' + o.why + '. ' + (o.order === 'bid first' ? 'A rule that looked only at the status would have let it in; the timer is late by ' + delay + ' s, and timers often are.' : 'Close and bid take the same lock, so one of them is first; the bid never sees a half-closed auction.');
    note.say(s);
  }
  var seg = k.seg([['hard', 'Hard close'], ['soft', 'Soft close']], mode, function (v) { mode = v; draw(); }, {
    name: 'Hard / soft close',
    help: 'Hard close: the auction ends at the end time, whatever happens. Soft close (anti-sniping): an accepted bid in the last 2 minutes moves the end to the bid time + 2 minutes. The shaded band on the timeline is that window.'
  });
  var sBid = k.slider({ label: 'Bid arrives', min: -150, max: 4, step: 0.5, value: bidAt, fmt: function (v) { return v < 0 ? (-v) + ' s before' : v === 0 ? 'at the end' : v + ' s after'; },
    help: 'Moves the bid along the time line. Try 30 s before with each close mode, then 0.5 s after the end: refused even while the timer has not fired yet.',
    on: function (v) { bidAt = v; draw(); } });
  var sDelay = k.slider({ label: 'Timer late by', min: 0, max: 4, step: 0.5, value: delay, fmt: function (v) { return v + ' s'; },
    help: 'How late the scheduler wakes up after the end time. A bid that arrives after the end but before the timer still finds status OPEN; the time check refuses it. A bid after the timer finds status CLOSED.',
    on: function (v) { delay = v; draw(); } });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sBid, sDelay));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ================= proxy bidding ================= */
DSA.viz('p38-proxy', function (body, k) {
  var START = 1000, CHEN = 1700, aMax = 1500, bMax = 1250;
  /* the same algorithm as Proxy.place in the code (reserve 0 here) */
  function place(st, who, max) {
    var out = [], min = st.leader == null ? START : st.leader === who ? st.max[who] + 1 : st.price + p38Step(st.price);
    if (max < min) return { ok: false, why: who + '\'s ' + p38Rs(max) + ' is below the minimum ' + p38Rs(min), bids: [] };
    if (st.leader == null) { st.leader = who; st.max[who] = max; st.price = START; out.push([who, START, false]); }
    else {
      var lm = st.max[st.leader], old = st.leader;
      st.max[who] = Math.max(st.max[who] || 0, max);
      if (max > lm) {
        if (lm > st.price) out.push([old, lm, true]);
        st.price = Math.min(max, lm + p38Step(lm)); st.leader = who; out.push([who, st.price, true]);
      } else {
        out.push([who, max, false]);
        var p = Math.min(lm, max + p38Step(max));
        if (p > max) out.push([old, p, true]);
        st.price = p;
      }
    }
    st.hist = st.hist.concat(out);
    return { ok: true, bids: out };
  }
  function build() {
    var st = { price: START, leader: null, max: {}, hist: [] }, fr = [];
    function snap(i, note) { fr.push({ i: i, st: JSON.parse(JSON.stringify(st)), note: note }); }
    snap(0, 'The auction opens at ' + p38Rs(START) + '. In a proxy auction each bidder enters the <b>most</b> they will pay; it stays hidden, and the system bids for them, only as much as needed.');
    place(st, 'Asha', aMax);
    snap(1, 'Asha enters a maximum of ' + p38Rs(aMax) + '. She is the only bidder, so the price stays at the starting price, ' + p38Rs(START) + '. Nobody can see her maximum.');
    var lead1 = st.leader, r2 = place(st, 'Ben', bMax);
    if (!r2.ok) snap(2, 'Ben enters ' + p38Rs(bMax) + ': refused, ' + r2.why + '.');
    else if (st.leader === lead1) snap(2, 'Ben enters ' + p38Rs(bMax) + (bMax === aMax ? ', the same as Asha. A tie goes to whoever reached that maximum first: Asha. The price is ' + p38Rs(st.price) + '.' :
      '. Asha\'s hidden maximum covers it, so the system bids for her at once: ' + p38Rs(bMax) + ' + ' + p38Rs(p38Step(bMax)) + (st.price < bMax + p38Step(bMax) ? ', capped at her maximum, = ' : ' = ') + p38Rs(st.price) + '. Ben is outbid the moment he bids.'));
    else snap(2, 'Ben enters ' + p38Rs(bMax) + ', more than Asha\'s ' + p38Rs(aMax) + '. The system first bids Asha up to her full maximum, then Ben takes the lead one step above it: ' + p38Rs(st.price) + '. Asha is told she was outbid.');
    var lead2 = st.leader, r3 = place(st, 'Chen', CHEN);
    if (!r3.ok) snap(3, 'Chen bids ' + p38Rs(CHEN) + ': refused, ' + r3.why + '.');
    else if (st.leader === 'Chen') snap(3, 'Chen bids ' + p38Rs(CHEN) + '. In a proxy auction every bid counts as a maximum. ' + lead2 + '\'s maximum (' + p38Rs(st.max[lead2]) + ') is lower, so Chen leads at ' + p38Rs(st.price) + ', not at the full ' + p38Rs(CHEN) + '.');
    else snap(3, 'Chen bids ' + p38Rs(CHEN) + ', but ' + st.leader + '\'s hidden maximum is higher, so the system answers for ' + st.leader + ' at ' + p38Rs(st.price) + '.');
    var w = st.leader;
    snap(4, '<b>The auction ends.</b> ' + w + ' wins and pays ' + p38Rs(st.price) + ', ' + (st.max[w] > st.price ? p38Rs(st.max[w] - st.price) + ' less than ' + (w === 'Chen' ? 'his' : w === 'Ben' ? 'his' : 'her') + ' maximum of ' + p38Rs(st.max[w]) + '. ' : 'exactly ' + (w === 'Asha' ? 'her' : 'his') + ' maximum. ') + 'The winner pays about the best rival\'s maximum plus one step, never more than their own maximum. That is close to a second-price auction, and nobody had to watch the clock.');
    return fr;
  }
  var histEl = k.h('ol', { class: 'p38-list' }), maxEl = k.h('div', { class: 'p38-chips' }), vars = k.vars();
  function draw(f) {
    var st = f.st;
    vars.set({ price: p38Rs(st.price), leader: st.leader || '–', 'next bid ≥': st.leader ? p38Rs(st.price + p38Step(st.price)) : p38Rs(START) });
    maxEl.textContent = '';
    ['Asha', 'Ben', 'Chen'].forEach(function (n) {
      maxEl.appendChild(k.h('span', { class: st.max[n] == null ? 's-dim' : n === st.leader ? 's-done' : '', text: n + ': ' + (st.max[n] == null ? 'no bid' : p38Rs(st.max[n])) }));
    });
    histEl.textContent = '';
    if (!st.hist.length) histEl.appendChild(k.h('li', { class: 's-dim' }, k.h('span', { text: 'no bids yet' })));
    st.hist.forEach(function (b, i) {
      histEl.appendChild(k.h('li', { class: i >= st.hist.length - 2 && f.i > 0 && f.i < 4 ? 's-active' : '' }, k.h('b', { text: '#' + (i + 1) }), k.h('span', { text: b[0] }), k.h('em', { text: p38Rs(b[1]) + (b[2] ? ' auto' : '') })));
    });
  }
  var fmt = function (v) { return p38Rs(v); };
  var sA = k.slider({ label: 'Asha\'s max', min: 1000, max: 2500, step: 50, value: aMax, fmt: fmt,
    help: 'Asha\'s hidden maximum. She bids first. Raise it above ₹1,700 and she beats Chen too; set it equal to Ben\'s to see the tie rule.',
    on: function (v) { aMax = v; player.set(build()); } });
  var sB = k.slider({ label: 'Ben\'s max', min: 1000, max: 2500, step: 50, value: bMax, fmt: fmt,
    help: 'Ben\'s hidden maximum. He bids second, so it must be at least ₹1,100. Below Asha\'s maximum he is outbid at once; above it he takes the lead one step above her maximum.',
    on: function (v) { bMax = v; player.set(build()); } });
  body.appendChild(k.tools(sA, sB));
  body.appendChild(k.stage(k.h('div', { class: 'p38-grid2' },
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'Public bid history' }), histEl),
    k.h('div', { class: 'p38-box' }, k.h('div', { class: 'p38-h', text: 'Hidden maximums (only the system sees)' }), maxEl, vars.el))));
  var player = k.player({ frames: build(), interval: 2200, draw: draw });
});

/* ================= the auction lifecycle ================= */
DSA.viz('p38-states', function (body, k) {
  var actor = 'seller', bids = [], STEP = 100, START = 800, RESERVE = 1000, failed = [], winner = null;
  var WHO = { publish: 'seller', start: 'system', close: 'system', settle: 'system', 'pay fails': 'system', pay: 'bidder' };
  var ACT = { seller: 'Seller', bidder: 'Bidder', system: 'System (timer)', admin: 'Admin' };
  function by(ev) { return function () { return actor === WHO[ev]; }; }
  function high() { return bids.length ? bids[bids.length - 1] : null; }
  function runnerUp() {
    var best = null;
    bids.forEach(function (b) { if (failed.indexOf(b.who) < 0 && b.amt >= RESERVE && (!best || b.amt > best.amt)) best = b; });
    return best;
  }
  /* the explanation must be registered before the first draw */
  k.explain('Acting as', 'Picks who sends the next event. Each event has an owner: the seller publishes, the timer (System) starts, closes and settles, the winning bidder pays. A right event from the wrong actor is refused by its guard.');
  var sm = k.stateMachine({
    label: 'the life of an auction',
    states: [
      { id: 'draft', name: 'Draft', x: 70, y: 30, initial: true },
      { id: 'sched', name: 'Scheduled', x: 70, y: 130 },
      { id: 'open', name: 'Open', x: 70, y: 230 },
      { id: 'closed', name: 'Closed', x: 70, y: 355 },
      { id: 'unsold', name: 'Unsold', x: 70, y: 470, final: true },
      { id: 'cancelled', name: 'Cancelled', x: 350, y: 230, final: true },
      { id: 'sold', name: 'Sold', x: 350, y: 355 },
      { id: 'paid', name: 'Paid', x: 350, y: 470, final: true }
    ],
    transitions: [
      { from: 'draft', to: 'sched', event: 'publish', guard: by('publish'), note: 'The listing is public and waits for its start time. The seller can still cancel.' },
      { from: 'sched', to: 'open', event: 'start', guard: by('start'), note: 'The timer reached the start time. Bids are accepted from now until the end time.' },
      { from: 'sched', to: 'cancelled', event: 'cancel', guard: function () { return actor === 'seller' || actor === 'admin'; }, note: 'Cancelled before it opened. Nobody has bid, so nobody is affected.' },
      { from: 'open', to: 'cancelled', event: 'cancel', guardText: 'no bids', guard: function () { return actor === 'admin' || (actor === 'seller' && !bids.length); }, note: 'Cancelled while open. Every bidder is told; nothing is charged.' },
      { from: 'open', to: 'closed', event: 'close', guard: by('close'), note: 'The end time has passed. Under the lock: status CLOSED and a sequence number for the close. No bid is accepted from now on.' },
      { from: 'closed', to: 'sold', event: 'settle', guardText: '≥ reserve', guard: function () { return actor === 'system' && high() && high().amt >= RESERVE; }, action: function () { winner = high(); }, note: 'The highest bid meets the reserve, so the item is sold to its bidder, who must pay by a deadline.' },
      { from: 'closed', to: 'unsold', event: 'settle', guard: function () { return actor === 'system' && !(high() && high().amt >= RESERVE); }, note: 'No bids, or the highest is below the reserve: the item is not sold. The seller can list it again.' },
      { from: 'sold', to: 'paid', event: 'pay', guard: by('pay'), note: 'The winner paid. The seller ships; the auction is done.' },
      { from: 'sold', to: 'sold', event: 'pay fails', guardText: 'has 2nd', side: 'top', guard: function () { return actor === 'system' && !!runnerUpAfter(); }, action: function () { failed.push(winner.who); winner = runnerUp(); }, note: 'Example policy: the winner did not pay, so the item is offered to the runner-up at their own highest bid. The status stays Sold; the winner changes.' },
      { from: 'sold', to: 'unsold', event: 'pay fails', guardText: 'no 2nd', guard: function () { return actor === 'system' && !runnerUpAfter(); }, action: function () { failed.push(winner.who); winner = null; }, note: 'The winner did not pay and nobody else bid at least the reserve, so the auction ends unsold.' }
    ]
  });
  function runnerUpAfter() { var f = failed.concat(winner ? [winner.who] : []), best = null; bids.forEach(function (b) { if (f.indexOf(b.who) < 0 && b.amt >= RESERVE && (!best || b.amt > best.amt)) best = b; }); return best; }
  var vars = k.vars();
  var actSeg = k.seg([['seller', 'Seller'], ['bidder', 'Bidder'], ['system', 'System'], ['admin', 'Admin']], actor, function (v) { actor = v; sync(); });
  actSeg.setAttribute('data-help', '');
  var ctl = k.stateButtons(sm, ['publish', 'start', 'close', 'settle', 'pay', 'pay fails', 'cancel'], {
    name: 'Event buttons',
    help: 'Each button sends that event as the actor you picked. If the current state has an arrow for it and its guard passes, the auction moves; if not, the state flashes red and the caption says why. Reset starts a new draft.',
    say: function (res) {
      if (res.reset) { bids = []; failed = []; winner = null; sync(); return 'A new auction in <b>Draft</b>: starting price ' + p38Rs(START) + ', reserve ' + p38Rs(RESERVE) + ', increment ' + p38Rs(STEP) + '. As Seller, press publish. Then switch to System and start it.'; }
      sync();
      if (!res.ok && res.reason.indexOf('Guard') === 0) {
        var w = WHO[res.event];
        if (res.event === 'cancel') return '<b>Refused.</b> ' + (actor === 'seller' ? 'Example rule: the seller may cancel only before the first bid; there are ' + bids.length + ' bids. An admin may still cancel, for example a listing that breaks the rules.' : 'Only the seller or an admin may cancel.');
        if (w && actor !== w) return '<b>Refused.</b> <b>' + res.event + '</b> belongs to the ' + ACT[w] + ', not the ' + ACT[actor] + '. The guard checks who is asking.';
      }
      return null;
    }
  });
  function bid() {
    var cur = sm.current(), h = high(), amt = h ? h.amt + STEP : START, who = h && h.who === 'Asha' ? 'Ben' : 'Asha';
    if (actor !== 'bidder') { ctl.note.firstChild.innerHTML = '<b>Refused.</b> Only a bidder places bids; switch "Acting as" to Bidder.'; return; }
    if (cur !== 'open') { ctl.note.firstChild.innerHTML = '<b>Bid refused:</b> the auction is ' + sm.name(cur) + '. Bids are accepted only while it is Open; the state does not change.'; return; }
    bids.push({ who: who, amt: amt });
    sync();
    ctl.note.firstChild.innerHTML = '<b>' + who + ' bids ' + p38Rs(amt) + '.</b> Accepted: the auction stays Open; bids change the price, not the state. ' + (amt >= RESERVE ? 'The reserve is met.' : 'Still below the ' + p38Rs(RESERVE) + ' reserve.');
  }
  var bidBtn = k.button('Place a bid', bid, null, 'As a Bidder, places the next bid (Asha and Ben take turns, ₹100 more each time). It is accepted only in Open; anywhere else it is refused and the state does not move. The number of bids decides the seller\'s cancel and whether the reserve is met.');
  function sync() {
    var h = high();
    vars.set({ 'acting as': ACT[actor], bids: bids.length, highest: h ? p38Rs(h.amt) + ' ' + h.who : '–', reserve: p38Rs(RESERVE), winner: sm.current() === 'sold' || sm.current() === 'paid' ? (winner ? winner.who + ' ' + p38Rs(winner.amt) : '–') : '–' });
  }
  body.appendChild(k.tools(k.h('span', { class: 'viz-label', text: 'Acting as' }), actSeg));
  body.appendChild(ctl.row);
  body.appendChild(k.tools(bidBtn));
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(ctl.note);
  sync();
});

/* ================= extensions ================= */
DSA.viz('p38-ext', function (body, k) {
  var P = P38_POS;
  var classes = p38Classes().concat([
    p38Cls(P, 'BuyNow', 'BuyNowOffer', null, ['price']),
    p38Cls(P, 'Sealed', 'SealedBids', null, ['bids hidden']),
    p38Cls(P, 'Descending', 'Descending', null, ['price clock']),
    p38Cls(P, 'Allocation', 'Allocation', null, ['top N win'])
  ]);
  var rels = p38Rels().concat([
    { from: 'Auction', to: 'BuyNow', type: 'composition' },
    { from: 'Sealed', to: 'Strategy', type: 'implements' },
    { from: 'Descending', to: 'Strategy', type: 'implements' },
    { from: 'Auction', to: 'Allocation', type: 'dependency' }
  ]);
  var cd = k.classDiagram({ label: 'what changes for an extension', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Rule', 'Service', 'Listener', 'Item', 'Auction', 'Status', 'Bid', 'Strategy', 'Proxy', 'Increment'];
  var EXT = ['BuyNow', 'Sealed', 'Descending', 'Allocation'];
  var CASES = {
    now: { changed: [], added: [], hide: [], say: 'The design today: plain and proxy auctions, one item each, the highest bid wins. Pick an extension to see which classes change (purple), which are new (green) and which do not move (faded).' },
    buy: { changed: ['Service', 'Auction', 'Status', 'Rule'], added: ['BuyNow'], hide: [], say: '<b>Buy it now.</b> New: a <b>BuyNowOffer</b>, a fixed price the first buyer can take. Changed: <b>Auction</b> owns the offer (0 or 1); a <b>BidRule</b>-style check removes it after the first bid (an example rule some sites use); <b>AuctionService</b> gets <code>buyNow()</code>, which takes the <b>same lock</b> as a bid, so a buy and a bid cannot both win; the <b>Status</b> table gains OPEN → SOLD on "buy now".' },
    dutch: { changed: ['Service', 'Rule'], added: ['Descending'], hide: ['Proxy'], say: '<b>Dutch (descending) auction.</b> The price starts high and drops on a schedule; the first bidder to accept wins. New: a <b>Descending</b> strategy, and the timer lowers the price on each tick. Changed: the minimum rule becomes "accept the current price", and the race becomes "two people accept the same price": the same lock and sequence number pick the first.' },
    reverse: { changed: ['Rule', 'Strategy', 'Increment', 'Auction'], added: [], hide: [], say: '<b>Reverse auction.</b> A buyer posts a request and sellers bid <b>down</b>; the lowest bid wins (common in procurement). Changed: the amount rule becomes "at most the current price minus a step", the strategy compares the other way, and the reserve becomes a ceiling. Roles swap: the "seller" rule becomes "the buyer cannot bid". The lock and the lifecycle do not change.' },
    sealed: { changed: ['Rule', 'Listener', 'Service'], added: ['Sealed'], hide: ['Proxy'], say: '<b>Sealed bids.</b> Nobody sees other bids until the close; each bidder bids once (or may replace their own bid). New: a <b>SealedBids</b> strategy that stores bids without a public price. Changed: no "you were outbid" notices, the minimum rule only checks the starting price, and <code>tick</code> reveals and ranks at the close. First-price or second-price is a policy inside the strategy.' },
    multi: { changed: ['Auction', 'Bid', 'Service'], added: ['Allocation'], hide: [], say: '<b>Several identical items.</b> Ten tickets, each bid asks for a quantity at a price. Changed: <b>Bid</b> gets a quantity, <b>Auction</b> a quantity on offer, and the close ranks bids by price, then sequence. New: an <b>Allocation</b> step, used by the auction at the close, that gives the top bids their units (a partly filled last bid is a policy), at their own price or one uniform price.' }
  };
  var note = p38Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.hide.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['buy', 'Buy it now'], ['dutch', 'Dutch'], ['reverse', 'Reverse'], ['sealed', 'Sealed'], ['multi', 'Many items']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
