/* Widgets for pages/35-digital-wallet.html
   p35-classes   the class diagram of the wallet (k.classDiagram); tap a class for its job and its partners
   p35-journal   a live double-entry journal (custom HTML): top up, send, pay a café, refund, withdraw; every
                 entry adds to zero, the accounts add to zero; a refund as a new entry or as an edit (the bug)
   p35-idem      a client that retries (custom HTML): the same request with and without idempotency keys,
                 a reused key with a different amount, and a key that has expired
   p35-flows     four flows as sequence diagrams: transfer, top-up with its webhook, a failed withdrawal,
                 webhooks that arrive twice, late and out of order
   p35-states    the payment state machine (k.stateMachine + k.stateButtons), with webhook-style refusals
   p35-race      two overdraw races and two lock orders as sequence diagrams: check-then-act, one conditional
                 step, a version check, A->B / B->A deadlock, lock in id order
   p35-ext       the class diagram with "what changes?" for four extensions */

(function () {
  if (document.getElementById('p35-style')) return;
  var st = document.createElement('style');
  st.id = 'p35-style';
  st.textContent =
    '.p35-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px}' +
    '.p35-box + .p35-box{margin-top:8px}' +
    '.p35-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p35-acc{width:100%;border-collapse:collapse}' +
    '.p35-acc td{padding:3px 6px;border-bottom:1px solid var(--border)}' +
    '.p35-acc td:last-child{text-align:right;font-family:var(--mono);white-space:nowrap}' +
    '.p35-acc td.p35-k{color:var(--text-soft);font-size:12px}' +
    '.p35-acc tr.p35-sum td{font-weight:700;border-bottom:0;border-top:2px solid var(--border-strong,var(--border))}' +
    '.p35-acc tr.s-active td{background:color-mix(in srgb,var(--v-active) 12%,var(--bg-card))}' +
    '.p35-ok{color:var(--v-done);font-weight:700}.p35-no{color:var(--v-bad);font-weight:700}' +
    '.p35-ent{border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:4px 0}' +
    '.p35-ent.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 9%,var(--bg-card))}' +
    '.p35-ent.s-bad{border-left-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 9%,var(--bg-card))}' +
    '.p35-ent.s-compare{border-left-color:var(--v-compare,var(--v-active))}' +
    '.p35-et{display:flex;justify-content:space-between;gap:8px;font-weight:600}' +
    '.p35-et span:last-child{font:600 12px var(--mono);color:var(--text-soft);white-space:nowrap}' +
    '.p35-leg{display:flex;justify-content:space-between;gap:8px;font:500 12.5px var(--mono);padding-left:10px}' +
    '.p35-leg s{color:var(--text-soft)}' +
    '.p35-more{font-size:12px;color:var(--text-soft);padding:2px 4px}' +
    '.p35-log{list-style:none;margin:0;padding:0}' +
    '.p35-log li{border-left:4px solid var(--border);border-radius:4px;padding:4px 8px;margin:4px 0;font-size:13px}' +
    '.p35-log li.s-active{border-left-color:var(--v-active)}' +
    '.p35-log li.s-done{border-left-color:var(--v-done)}' +
    '.p35-log li.s-bad{border-left-color:var(--v-bad)}' +
    '.p35-log code{font-size:12px}' +
    '.p35-log .p35-res{display:block;font:600 12px var(--mono);color:var(--text-soft)}' +
    '.p35-empty{font-size:13px;color:var(--text-soft);padding:4px}';
  document.head.appendChild(st);
})();

function p35Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p35Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
/* paise -> "₹1,234.56", with a real minus sign */
function p35Rs(p, plus) {
  var a = Math.abs(Math.round(p)), r = Math.floor(a / 100), c = a % 100;
  return (p < 0 ? '−' : plus && p > 0 ? '+' : '') + '₹' + r.toLocaleString('en-IN') + '.' + (c < 10 ? '0' : '') + c;
}

/* ================= class diagram ================= */
var P35_ROLE = {
  Wallet: ['WalletService', 'The front door for the app: <code>topUp</code>, <code>transfer</code>, <code>pay</code>, <code>refund</code>, <code>withdraw</code>. Every call runs inside the <b>IdempotencyStore</b>, checks the <b>LimitPolicy</b>, and moves money only by posting an entry to the <b>Ledger</b>. It never changes a balance itself.', ['Keys', 'Limits', 'Ledger', 'Payment', 'Provider']],
  Keys: ['IdempotencyStore', 'Remembers each idempotency key with a fingerprint of the request and its result. A retry gets the stored result; the same key with a different request is refused; a key still running answers "in progress". Keys expire after a window (24 hours on this page).', ['Wallet']],
  Limits: ['LimitPolicy', 'How much a user may send per day, by verification tier. It checks and records the amount <b>under the sender\'s account lock</b>, so two payments cannot both squeeze under the limit.', ['Wallet']],
  Ledger: ['Ledger', 'The book of record. <code>post(entry)</code> locks every account in the entry in id order, refuses an overdraft, appends the entry and updates the cached balances, all in one step. It refuses an entry whose postings do not add to zero.', ['Wallet', 'Hooks', 'Account', 'Entry']],
  Account: ['Account', 'One balance in one currency: a user\'s wallet, a merchant, or a <b>system account</b> (top-up clearing, fees, payouts) that records where money came from or went. Only system accounts may go below zero.', ['Ledger']],
  Entry: ['JournalEntry', 'A <b>record</b>: one money movement, two or more postings that add to zero, in one currency. Never edited and never deleted; a refund or a failed payout is a new entry that points at the one it reverses.', ['Ledger', 'Posting']],
  Posting: ['Posting', 'A <b>record</b>: one line of an entry, "this account goes up or down by this amount". The amount is a <code>Money</code>: whole paise plus a currency.', ['Entry']],
  Payment: ['Payment', 'The request and its lifecycle: Created, Pending, Succeeded, Failed, Refunded. It holds the provider\'s reference, so a webhook can find it, and refuses an illegal move.', ['Wallet', 'Hooks']],
  Provider: ['PaymentProvider', 'An <b>interface</b> to the card and bank side: <code>charge</code> and <code>payout</code> start work that finishes later. The answer comes back as a webhook. Tests use a fake.', ['Wallet']],
  Hooks: ['WebhookHandler', 'Receives the provider\'s callbacks. Each event is applied at most once: a repeat is ignored, a stale one is ignored, a conflicting one goes to a person. It posts the top-up entry, or the reversal of a failed payout.', ['Payment', 'Ledger']]
};
var P35_POS = {
  Keys: [100, 40], Limits: [345, 40],
  Wallet: [220, 150],
  Provider: [92, 265], Payment: [350, 265],
  Ledger: [200, 380], Hooks: [362, 380],
  Account: [80, 495], Entry: [300, 495],
  Posting: [300, 605]
};

DSA.viz('p35-classes', function (body, k) {
  var P = P35_POS;
  var classes = [
    p35Cls(P, 'Keys', 'IdempotencyStore', null, ['- key -> result'], ['+ run(key, req, work)']),
    p35Cls(P, 'Limits', 'LimitPolicy', null, ['- tier per user'], ['+ checkAndRecord(u, amt)']),
    p35Cls(P, 'Wallet', 'WalletService', null, null, ['+ transfer(from, to, amt)', '+ pay(u, merchant, amt)']),
    p35Cls(P, 'Provider', 'PaymentProvider', 'interface', null, ['+ charge(card, amt)']),
    p35Cls(P, 'Payment', 'Payment', null, ['state, providerRef'], ['+ move(next)']),
    p35Cls(P, 'Ledger', 'Ledger', null, ['- journal'], ['+ post(entry)']),
    p35Cls(P, 'Hooks', 'WebhookHandler', null, null, ['+ onEvent(ev)']),
    p35Cls(P, 'Account', 'Account', null, ['id, kind, currency', 'balance (cached)']),
    p35Cls(P, 'Entry', 'JournalEntry', 'record', ['txnId, type', 'reverses']),
    p35Cls(P, 'Posting', 'Posting', 'record', ['account, amount'])
  ];
  var rels = [
    { from: 'Wallet', to: 'Keys', type: 'dependency' },
    { from: 'Wallet', to: 'Limits', type: 'dependency' },
    { from: 'Wallet', to: 'Provider', type: 'dependency' },
    { from: 'Wallet', to: 'Payment', type: 'association', directed: true, toMult: '*' },
    { from: 'Wallet', to: 'Ledger', type: 'dependency' },
    { from: 'Hooks', to: 'Payment', type: 'dependency' },
    { from: 'Hooks', to: 'Ledger', type: 'dependency' },
    { from: 'Ledger', to: 'Account', type: 'composition', toMult: '*' },
    { from: 'Ledger', to: 'Entry', type: 'composition', toMult: '*' },
    { from: 'Entry', to: 'Posting', type: 'composition', toMult: '2..*' }
  ];
  var cd = k.classDiagram({ label: 'digital wallet classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p35Note(k);
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  cd.onClass(function (id) {
    var r = P35_ROLE[id], m = {};
    Object.keys(P35_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Ten classes. At the top, the <b>WalletService</b> takes requests, guarded by idempotency keys and limits. In the middle, <b>Payment</b> tracks a request through its states, and the <b>PaymentProvider</b> and <b>WebhookHandler</b> talk to the card and bank side. At the bottom, the <b>Ledger</b> owns the accounts and the journal of entries, each made of postings. Tap a class.');
});

/* ================= the journal ================= */
var P35_ACCTS = [
  ['asha', 'Asha', 'wallet'], ['ravi', 'Ravi', 'wallet'], ['cafe', 'Café', 'merchant'],
  ['clear', 'Top-up clearing', 'system'], ['fees', 'Fees', 'system'], ['pay', 'Payouts', 'system']
];
var P35_NAME = {}; P35_ACCTS.forEach(function (a) { P35_NAME[a[0]] = a[1]; });

DSA.viz('p35-journal', function (body, k) {
  var mode = 'rev', entries, last, flashAcct;
  function reset() { entries = []; last = null; flashAcct = {}; }
  function balances() {
    var b = {};
    P35_ACCTS.forEach(function (a) { b[a[0]] = 0; });
    entries.forEach(function (e) { e.legs.forEach(function (l) { b[l[0]] += l[1]; }); });
    return b;
  }
  function add(label, legs, extra) {
    var e = { n: entries.length + 1, label: label, legs: legs };
    Object.keys(extra || {}).forEach(function (x) { e[x] = extra[x]; });
    entries.push(e); last = e;
    flashAcct = {}; legs.forEach(function (l) { flashAcct[l[0]] = true; });
    return e;
  }
  function refuse(html) { last = null; flashAcct = {}; draw(); note.say('<b>Refused.</b> ' + html + ' Nothing was posted: an entry is all or nothing.'); }

  var OPS = {
    topup: function () {
      add('Asha tops up ₹500 by card', [['clear', -50000], ['asha', 50000]]);
      return '<b>Top-up.</b> The card provider confirmed ₹500, so one entry moves it from <b>Top-up clearing</b> to Asha. Clearing goes to −₹500: it records that the provider holds ₹500 it will pay into the company\'s bank. Two postings, −500 and +500, add to zero.';
    },
    send: function () {
      var b = balances();
      if (b.asha < 20000) return refuse('Asha has ' + p35Rs(b.asha) + ' and wants to send ₹200. The ledger checks the balance under the account lock and posts nothing.');
      add('Asha sends Ravi ₹200', [['asha', -20000], ['ravi', 20000]]);
      return '<b>Transfer.</b> One entry: Asha −₹200, Ravi +₹200. Money moved inside the wallet, so no outside system was involved and it succeeds at once. Nothing was created or destroyed: the sum of all accounts is still zero.';
    },
    pay: function () {
      var b = balances();
      if (b.asha < 10000) return refuse('Asha has ' + p35Rs(b.asha) + ', less than ₹100.');
      add('Asha pays the café ₹100', [['asha', -10000], ['cafe', 9800], ['fees', 200]], { pay: true });
      return '<b>Merchant payment with a fee.</b> One entry with three postings: Asha −₹100, café +₹98, Fees +₹2 (a 2% fee the merchant pays, an example rate). Three lines, still adding to zero. A fee is not a special case; it is one more posting.';
    },
    refund: function () {
      var p = null;
      entries.forEach(function (e) { if (e.pay && !e.refunded && !e.edited) p = e; });
      if (!p) return refuse('There is no café payment left to refund. Pay the café first.');
      if (mode === 'rev') {
        p.refunded = true;
        add('Café refunds payment #' + p.n, [['cafe', -9800], ['fees', -200], ['asha', 10000]], { rev: p.n });
        return '<b>Refund as a new entry.</b> Entry #' + p.n + ' stays exactly as it was. Entry #' + entries.length + ' reverses it: café −₹98, Fees −₹2, Asha +₹100. Anyone can read the story: paid, then refunded. The receipt, the fee report and the provider\'s records all still match an entry. (Giving the fee back is this page\'s policy; real fee policies vary.)';
      }
      p.edited = true; p.oldLegs = p.legs; p.legs = [['asha', 0], ['cafe', 0], ['fees', 0]];
      last = p; flashAcct = { asha: true, cafe: true, fees: true };
      return '<b>Refund by editing entry #' + p.n + '.</b> The balances come out the same, and the accounts still add to zero, so no check catches it. But the books now say Asha never paid the café. The receipt Asha got, yesterday\'s fee report that counted ₹2, and the café\'s sales report all disagree with the ledger, and nothing in it explains why. That is why entries are never edited.';
    },
    withdraw: function () {
      var b = balances();
      if (b.ravi < 15000) return refuse('Ravi has ' + p35Rs(b.ravi) + ' and wants to withdraw ₹150. Send him money first.');
      add('Ravi withdraws ₹150 to his bank', [['ravi', -15000], ['pay', 15000]]);
      return '<b>Withdrawal.</b> The money leaves Ravi\'s wallet now, into <b>Payouts</b>, so he cannot spend it again while the bank transfer runs. If the bank later reports the payout failed, a reversing entry puts it back; if it succeeds, Payouts is matched against the bank statement.';
    }
  };

  var acc = k.h('div', { class: 'p35-box' }), jour = k.h('div', { class: 'p35-box' }), vars = k.vars(), note = p35Note(k);
  var seg = k.seg([['rev', 'Refund: new entry'], ['edit', 'Refund: edit old entry']], mode, function (v) { mode = v; }, {
    name: 'How a refund is recorded',
    help: 'Changes what "Café refunds" does. New entry: a second entry reverses the payment and the first stays as it was. Edit old entry: the payment\'s entry is changed in place, the bug. Both give the same balances; watch the journal to see which one still tells you what happened.'
  });
  var row = k.tools();
  [['topup', 'Top up ₹500'], ['send', 'Send Ravi ₹200'], ['pay', 'Pay café ₹100'], ['refund', 'Café refunds'], ['withdraw', 'Ravi withdraws ₹150']].forEach(function (b) {
    row.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: b[1], onclick: function () { var msg = OPS[b[0]](); if (msg) { draw(); note.say(msg); } } }));
  });
  row.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { reset(); draw(); note.say(INTRO); } }));
  k.explain('Money buttons', 'Each button asks the ledger to post one entry. Its postings appear in the journal (right or below) and the balances change. A request that would take Asha or Ravi below zero is refused and posts nothing. Watch the two checks: every entry adds to zero, and all accounts together add to zero.', row);
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(k.stage(k.row(acc, jour)));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'the entry posted last'], ['bad', 'an entry that was edited'], ['done', 'checks that hold']]));
  var INTRO = 'An empty ledger: six accounts, all at ₹0, and no entries. Asha and Ravi have wallets, the café is a merchant, and three <b>system accounts</b> record money arriving from cards, fees earned, and money on its way to banks. Start with <b>Top up ₹500</b>.';

  function draw() {
    var b = balances(), sum = 0, rows = '';
    P35_ACCTS.forEach(function (a) {
      sum += b[a[0]];
      rows += '<tr' + (flashAcct[a[0]] ? ' class="s-active"' : '') + '><td>' + a[1] + '</td><td class="p35-k">' + a[2] + '</td><td>' + p35Rs(b[a[0]]) + '</td></tr>';
    });
    rows += '<tr class="p35-sum"><td colspan="2">Sum of all accounts</td><td>' + p35Rs(sum) + ' <span class="' + (sum === 0 ? 'p35-ok">✓' : 'p35-no">✗') + '</span></td></tr>';
    acc.innerHTML = '<div class="p35-h">Accounts (balance = sum of its postings)</div><table class="p35-acc">' + rows + '</table>';
    var h = '<div class="p35-h">Journal (append-only)</div>';
    if (!entries.length) h += '<div class="p35-empty">No entries yet.</div>';
    var show = entries.slice(-5);
    if (entries.length > 5) h += '<div class="p35-more">… ' + (entries.length - 5) + ' earlier entr' + (entries.length - 5 === 1 ? 'y' : 'ies') + '</div>';
    show.forEach(function (e) {
      var s = 0; e.legs.forEach(function (l) { s += l[1]; });
      var cls = e.edited ? ' s-bad' : e === last ? ' s-active' : '';
      h += '<div class="p35-ent' + cls + '"><div class="p35-et"><span>#' + e.n + ' ' + e.label + (e.edited ? ' (edited)' : '') + '</span><span>sum ' + p35Rs(s) + ' ' + (s === 0 ? '✓' : '✗') + '</span></div>';
      e.legs.forEach(function (l, i) {
        var old = e.edited ? ' <s>' + p35Rs(e.oldLegs[i][1], true) + '</s>' : '';
        h += '<div class="p35-leg"><span>' + P35_NAME[l[0]] + '</span><span>' + old + ' ' + p35Rs(l[1], true) + '</span></div>';
      });
      if (e.rev) h += '<div class="p35-leg"><span>reverses #' + e.rev + '</span><span></span></div>';
      h += '</div>';
    });
    jour.innerHTML = h;
    var edited = entries.some(function (e) { return e.edited; });
    vars.set({ entries: entries.length, 'all accounts add to': p35Rs(sum), 'history intact': edited ? 'no: an entry was edited' : 'yes' });
  }
  reset();
  draw();
  note.say(INTRO);
});

/* ================= idempotency keys ================= */
DSA.viz('p35-idem', function (body, k) {
  var useKeys = true, s;
  var TTL = 24;
  function reset() { s = { asha: 50000, ravi: 0, moved: 0, store: {}, hour: 0, n: 0, last: null, log: [] }; }
  function send(key, amount) {
    var fp = 'send Ravi ' + amount, res, cls;
    var old = useKeys ? s.store[key] : null;
    if (old && s.hour - old.at >= TTL) { delete s.store[key]; old = null; }
    if (old && old.fp !== fp) { res = '422: this key was used for a different request'; cls = 'bad'; }
    else if (old) { res = 'stored answer replayed: ' + old.res; cls = 'done'; }
    else {
      if (s.asha < amount) { res = 'refused: Asha has ' + p35Rs(s.asha); cls = 'bad'; }
      else { s.asha -= amount; s.ravi += amount; s.moved++; res = '201: transfer t' + s.moved + ', ' + p35Rs(amount) + ' moved'; cls = 'active'; }
      if (useKeys) s.store[key] = { fp: fp, res: res, at: s.hour };
    }
    s.log.push({ key: useKeys ? key : 'no key', amount: amount, hour: s.hour, res: res, cls: cls });
    return { res: res, cls: cls };
  }
  var log = k.h('div', { class: 'p35-box' }), vars = k.vars(), note = p35Note(k);
  var seg = k.seg([['keys', 'With idempotency keys'], ['none', 'Without keys']], 'keys', function (v) { useKeys = v === 'keys'; reset(); draw(); note.say(INTRO()); }, {
    name: 'Server',
    help: 'Whether the server remembers idempotency keys. With keys, a retry of the same request returns the stored answer and moves no money. Without keys, every request that arrives is a new payment. Switching starts again from ₹500.'
  });
  function needLast() { if (!s.last) { note.say('Tap <b>Send ₹200</b> first: there is no earlier request to retry.'); return false; } return true; }
  var row = k.tools();
  function btn(label, fn) { row.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: label, onclick: fn })); }
  btn('Send ₹200', function () {
    s.n++; var key = 'k' + s.n; s.last = { key: key, amount: 20000 };
    var r = send(key, 20000);
    draw();
    note.say('<b>A new tap.</b> The app makes a fresh key <code>' + key + '</code> for this tap' + (useKeys ? ' and the server stores it with the result' : '') + ': ' + r.res + '.');
  });
  btn('Retry (reply lost)', function () {
    if (!needLast()) return;
    var r = send(s.last.key, s.last.amount);
    draw();
    note.say(useKeys ? (r.cls === 'done' ? '<b>Retry.</b> The first reply was lost in a tunnel, so the app sent the same request with the same key <code>' + s.last.key + '</code>. The server found the key and returned the stored answer. <b>No money moved.</b> The user sees one payment.' : '<b>Retry.</b> ' + r.res + '.') :
      '<b>Retry without keys.</b> The server cannot tell a retry from a new tap, so it ' + (r.cls === 'active' ? 'paid <b>again</b>. Ravi got ' + p35Rs(s.ravi) + ' for one tap.' : 'tried to pay again and was refused only because Asha ran out of money.'));
  });
  btn('Same key, ₹300', function () {
    if (!needLast()) return;
    var r = send(s.last.key, 30000);
    draw();
    note.say(useKeys ? '<b>Same key, different request.</b> The stored fingerprint says "send Ravi ₹200"; this one says ₹300. Replaying the ₹200 answer would be a lie and doing the ₹300 would break "one key, one action", so the server refuses with 422. This is a client bug; nothing moves.' :
      '<b>Without keys</b> this is a new ₹300 payment: ' + r.res + '.');
  });
  btn('Retry after 25 h', function () {
    if (!needLast()) return;
    s.hour += 25;
    var r = send(s.last.key, s.last.amount);
    draw();
    note.say(useKeys ? '<b>The key expired.</b> Keys are kept for 24 hours on this page, so after 25 hours <code>' + s.last.key + '</code> is unknown and the request runs as new: ' + r.res + '. The lesson: keep keys longer than any client keeps retrying, and make clients give up on a request that old.' :
      '<b>Without keys</b> the age does not matter: ' + r.res + '.');
  });
  row.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { reset(); draw(); note.say(INTRO()); } }));
  k.explain('Request buttons', 'Send ₹200 is a new tap with a new key. Retry sends the last request again with the same key, as an app does when the reply is lost. Same key, ₹300 reuses the key for a different amount. Retry after 25 h moves the clock past the 24-hour key window first. Watch Ravi\'s balance and the number of transfers.', row);
  body.appendChild(k.tools(seg));
  body.appendChild(row);
  body.appendChild(k.stage(log));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'money moved'], ['done', 'stored answer, nothing moved'], ['bad', 'refused']]));
  function INTRO() {
    return useKeys ? 'Asha has ₹500 and sends Ravi ₹200. Each tap of <b>Send</b> carries a new idempotency key; every retry of that tap carries the same key. Tap Send, then Retry.' :
      'The same app, but the server keeps no keys. Tap Send, then Retry, and count the transfers.';
  }
  function draw() {
    var h = '<div class="p35-h">Requests the server received</div>';
    if (!s.log.length) h += '<div class="p35-empty">None yet.</div>';
    else {
      h += '<ol class="p35-log">';
      s.log.slice(-6).forEach(function (l) {
        h += '<li class="s-' + l.cls + '"><code>' + l.key + '</code> send Ravi ' + p35Rs(l.amount) + (l.hour ? ' (hour ' + l.hour + ')' : '') + '<span class="p35-res">' + l.res + '</span></li>';
      });
      h += '</ol>';
    }
    log.innerHTML = h;
    vars.set({ Asha: p35Rs(s.asha), Ravi: p35Rs(s.ravi), 'transfers made': s.moved, 'keys stored': useKeys ? Object.keys(s.store).length : '–' });
  }
  reset();
  draw();
  note.say(INTRO());
});

/* ================= flows ================= */
DSA.viz('p35-flows', function (body, k) {
  var FLOWS = {
    transfer: { actors: [{ id: 'a', name: 'App' }, { id: 'w', name: 'WalletService', short: 'Wallet' }, { id: 'k', name: 'IdempotencyStore', short: 'Keys' }, { id: 'l', name: 'Ledger' }],
      intro: 'Transfer: Asha sends Ravi ₹200. Her app makes a key, k7, for this tap and sends it in an Idempotency-Key header.', msgs: [
        { from: 'a', to: 'w', text: 'POST /transfers', note: 'Body: to Ravi, ₹200, INR. Header: <code>Idempotency-Key: k7</code>.' },
        { from: 'w', to: 'k', text: 'claim(asha:k7)', note: 'The key is stored with the caller\'s id and a fingerprint of the request, marked "in progress".' },
        { from: 'k', to: 'w', text: 'new', kind: 'return', note: 'Never seen before, so this request does the work.' },
        { from: 'w', to: 'l', text: 'post(entry)', note: 'One entry: Asha −₹200, Ravi +₹200. The Ledger refuses it if the postings do not add to zero.' },
        { from: 'l', to: 'l', text: 'lock, check', kind: 'self', note: 'Lock Asha\'s and Ravi\'s accounts in id order. Check Asha has ₹200 and is under her daily limit, all while holding the locks.' },
        { from: 'l', to: 'w', text: 'entry #2', kind: 'return', note: 'The entry is appended and both cached balances change in the same step. Then the locks are released.' },
        { from: 'w', to: 'k', text: 'save(k7, receipt)', note: 'The result goes next to the key. In a database, in the same transaction as the entry.' },
        { from: 'w', to: 'a', text: '201 receipt', kind: 'return', note: 'If this reply is lost and the app retries with k7, step 2 finds the key and returns this same receipt.' }
      ] },
    topup: { actors: [{ id: 'a', name: 'App' }, { id: 'w', name: 'WalletService', short: 'Wallet' }, { id: 'p', name: 'Provider' }, { id: 'l', name: 'Ledger' }],
      intro: 'Top-up: Asha adds ₹500 from her card. The card side belongs to a payment provider, and its answer comes later.', msgs: [
        { from: 'a', to: 'w', text: 'top up ₹500', note: 'With an idempotency key, like every request that moves money.' },
        { from: 'w', to: 'w', text: 'Payment CREATED', kind: 'self', note: 'A Payment record is saved first, so there is something to match the provider\'s answer to.' },
        { from: 'w', to: 'p', text: 'charge(₹500)', note: 'Ask the provider to charge the card. Our payment id goes with it, often as the provider\'s own idempotency key.' },
        { from: 'p', to: 'w', text: 'pr_1, pending', kind: 'return', note: 'The provider accepted the request but has not finished. The Payment moves to PENDING and stores pr_1.' },
        { from: 'w', to: 'a', text: '202 pending', kind: 'return', note: '<b>No ledger entry yet</b>: no money has arrived. The app shows "adding money…".' },
        { from: 'p', to: 'w', text: 'webhook: succeeded', kind: 'async', note: 'Seconds or minutes later the provider calls our webhook URL, which the wallet\'s webhook handler serves. It first checks the message really came from the provider (providers sign their webhooks).' },
        { from: 'w', to: 'l', text: 'post(top-up)', note: 'Top-up clearing −₹500, Asha +₹500, with transaction id <code>topup-pay1</code>, which the ledger posts at most once.' },
        { from: 'l', to: 'w', text: 'entry #1', kind: 'return', note: 'Posted; the Payment moves to SUCCEEDED in the same step.' },
        { from: 'w', to: 'p', text: '200 OK', kind: 'return', note: 'Only after the entry is saved. If we crash first, the provider sends the event again, and the second copy is harmless.' }
      ] },
    withdraw: { actors: [{ id: 'a', name: 'App' }, { id: 'w', name: 'WalletService', short: 'Wallet' }, { id: 'l', name: 'Ledger' }, { id: 'p', name: 'Provider' }],
      intro: 'Withdrawal: Ravi moves ₹150 to his bank account. The bank later says the account is closed.', msgs: [
        { from: 'a', to: 'w', text: 'withdraw ₹150', note: 'With an idempotency key.' },
        { from: 'w', to: 'l', text: 'post(withdraw)', note: 'Ravi −₹150, Payouts +₹150, <b>now</b>, before the bank is asked. Otherwise Ravi could spend the same ₹150 while the payout runs.' },
        { from: 'l', to: 'w', text: 'entry #5', kind: 'return', note: 'Ravi\'s wallet shows ₹150 less at once.' },
        { from: 'w', to: 'p', text: 'payout(₹150)', note: 'Ask the provider to pay Ravi\'s bank account. No account lock is held during this call.' },
        { from: 'p', to: 'w', text: 'po_2, pending', kind: 'return', note: 'The Payment moves to PENDING.' },
        { from: 'w', to: 'a', text: '202 pending', kind: 'return', note: '"On its way to your bank."' },
        { from: 'p', to: 'w', text: 'webhook: failed', kind: 'async', note: 'A day later the webhook handler hears that the bank returned the money: the account is closed.' },
        { from: 'w', to: 'l', text: 'post(reversal)', note: 'A <b>new</b> entry: Payouts −₹150, Ravi +₹150, marked "reverses entry #5". Entry #5 stays as it was; together they tell the story.' },
        { from: 'w', to: 'p', text: '200 OK', kind: 'return', note: 'The Payment moves to FAILED and Ravi is told his money is back.' }
      ] },
    hooks: { actors: [{ id: 'p', name: 'Provider' }, { id: 'h', name: 'WebhookHandler', short: 'Webhooks' }, { id: 'y', name: 'Payment' }, { id: 'l', name: 'Ledger' }],
      intro: 'Webhooks arrive twice, late, and out of order. The provider retries until it gets a 2xx, and it does not promise the order of events.', msgs: [
        { from: 'p', to: 'h', text: 'ev1 succeeded', kind: 'async', note: 'The first "succeeded" for top-up pay1.' },
        { from: 'h', to: 'y', text: 'PENDING → SUCCEEDED', note: 'A legal move. The handler remembers event id ev1.' },
        { from: 'h', to: 'l', text: 'post(top-up)', note: 'Asha gets ₹500, once.' },
        { from: 'p', to: 'h', text: 'ev1 again', kind: 'async', note: 'Our 200 was lost, so the provider sends ev1 again. The event id is known: answer 200, do nothing.' },
        { from: 'p', to: 'h', text: 'ev0 pending', kind: 'async', note: 'An older event, delivered late. The Payment is already SUCCEEDED, further along than PENDING, so it is stale: ignored, 200.' },
        { from: 'p', to: 'h', text: 'ev3 failed', kind: 'async', note: 'A conflicting event: SUCCEEDED cannot become FAILED.' },
        { from: 'h', to: 'y', text: 'flag for review', note: 'No money moves automatically. A person, helped by the next reconciliation with the provider\'s statement, decides what happened.' },
        { from: 'h', to: 'p', text: '200 OK', kind: 'return', note: 'Answer 2xx so the provider stops retrying; the problem is now ours to resolve.' }
      ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['transfer', 'Transfer'], ['topup', 'Top-up'], ['withdraw', 'Failed withdrawal'], ['hooks', 'Messy webhooks']], 'transfer', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Transfer shows the key and the ledger post. Top-up shows that money is credited only when the provider\'s webhook arrives. Failed withdrawal shows a reversing entry. Messy webhooks shows a repeat, a stale event and a conflict.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1900, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'wallet flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('transfer');
});

/* ================= payment states ================= */
DSA.viz('p35-states', function (body, k) {
  var vars = k.vars(), posted = 0, money = 'none yet';
  var sm = k.stateMachine({
    label: 'the life of a payment',
    states: [
      { id: 'created', name: 'Created', x: 56, y: 135, initial: true },
      { id: 'pending', name: 'Pending', x: 200, y: 45 },
      { id: 'failed', name: 'Failed', x: 382, y: 45, final: true },
      { id: 'succeeded', name: 'Succeeded', x: 200, y: 225 },
      { id: 'refunded', name: 'Refunded', x: 380, y: 225, final: true }
    ],
    transitions: [
      { from: 'created', to: 'pending', event: 'send', action: function () { money = 'waiting for the provider'; }, note: 'A top-up or a withdrawal is handed to the provider. The answer will come later, as a webhook.' },
      { from: 'created', to: 'succeeded', event: 'post', action: function () { posted++; money = 'moved (one entry)'; }, note: 'A transfer or merchant payment inside the wallet: one ledger entry, done at once.' },
      { from: 'pending', to: 'succeeded', event: 'succeeded', action: function () { posted++; money = 'moved (one entry)'; }, note: 'The provider\'s webhook says it worked. For a top-up, this is when the entry is posted and Asha sees the money.' },
      { from: 'pending', to: 'failed', event: 'failed', action: function () { money = 'never moved, or put back'; }, note: 'The provider says it did not work. A failed top-up posts nothing; a failed withdrawal posts a reversing entry.' },
      { from: 'succeeded', to: 'succeeded', event: 'part refund', side: 'bottom', action: function () { posted++; money = 'part returned (new entry)'; }, note: 'A partial refund: a new entry returns part of the money; the payment stays Succeeded until it is all returned.' },
      { from: 'succeeded', to: 'refunded', event: 'refund', action: function () { posted++; money = 'returned (new entry)'; }, note: 'The rest is returned with a new reversing entry. The original entry is never edited.' }
    ]
  });
  function sync() { vars.set({ 'entries posted': posted, money: money }); }
  sm.on(function (res) { if (res.reset) { posted = 0; money = 'none yet'; } sync(); });
  sync();
  var btns = k.stateButtons(sm, [['send', 'send'], ['post', 'post'], ['succeeded', 'webhook: succeeded'], ['failed', 'webhook: failed'], ['part refund', 'part refund'], ['refund', 'refund']], {
    name: 'Event buttons',
    help: 'Each button sends one event to a payment; Reset starts a new one. An event with no arrow from the current state is refused and the state flashes red. Try a second "webhook: succeeded" after Succeeded, "webhook: failed" after Succeeded, or a refund while Pending.',
    say: function (res) {
      if (res.ok || res.reset) return null;
      var at = sm.name(res.from);
      if (res.event === 'succeeded' && res.from === 'succeeded') return '<b>A repeated "succeeded" webhook.</b> There is no arrow, and that is right: the handler sees the payment is already Succeeded, answers 200 so the provider stops retrying, and posts nothing. The top-up is credited once.';
      if (res.event === 'failed' && (res.from === 'succeeded' || res.from === 'refunded')) return '<b>Refused: "failed" after ' + at + '.</b> A late or conflicting event must never move money back on its own. The handler answers 200, flags the payment for a person, and reconciliation with the provider\'s statement settles it.';
      if (res.event === 'succeeded' && (res.from === 'failed' || res.from === 'refunded')) return '<b>Refused: "succeeded" after ' + at + '.</b> ' + at + ' is final. The event is flagged for review, not applied.';
      if ((res.event === 'refund' || res.event === 'part refund') && res.from !== 'succeeded') return '<b>Refused.</b> Only a Succeeded payment can be refunded; this one is ' + at + '. ' + (res.from === 'pending' ? 'Money has not arrived yet, so there is nothing to give back. Cancel it with the provider instead.' : '');
      return null;
    }
  });
  body.appendChild(btns.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
});

/* ================= races ================= */
DSA.viz('p35-race', function (body, k) {
  var W3 = [{ id: 'a', name: 'Payment 1', short: 'Pay 1' }, { id: 'b', name: 'Payment 2', short: 'Pay 2' }, { id: 'w', name: 'Asha\'s account', short: 'Account' }];
  var L4 = [{ id: 't', name: 'A→B thread', short: 'A→B' }, { id: 'u', name: 'B→A thread', short: 'B→A' }, { id: 'x', name: 'lock A' }, { id: 'y', name: 'lock B' }];
  var RUNS = {
    check: { actors: W3, kind: 'bal', intro: 'Asha has ₹500. Two payments of ₹400 arrive at the same moment, from her phone and her watch. Each one first checks the balance, then takes the money, as two separate steps.', msgs: [
      { from: 'a', to: 'w', text: 'balance?', note: 'Payment 1 reads the balance.' },
      { from: 'w', to: 'a', text: '₹500', kind: 'return', note: '₹500 ≥ ₹400, so Payment 1 decides to go ahead.' },
      { from: 'b', to: 'w', text: 'balance?', note: 'Payment 2 reads it too, before Payment 1 has taken anything.' },
      { from: 'w', to: 'b', text: '₹500', kind: 'return', note: 'Also ₹500. Both have now checked; both believe there is enough.' },
      { from: 'a', to: 'w', text: 'take ₹400', note: 'Payment 1 takes its ₹400.', v: 10000 },
      { from: 'b', to: 'w', text: 'take ₹400', note: 'Payment 2 takes ₹400 as well, acting on an answer that is now out of date. The balance is <b>−₹300</b>: Asha spent money she did not have. This is a check-then-act race.', v: -30000 }
    ] },
    cond: { actors: W3, kind: 'bal', intro: 'Fix one: make the check and the change one step. In SQL, one conditional UPDATE. The database runs each one whole; the second sees the result of the first.', msgs: [
      { from: 'a', to: 'w', text: 'take 400 if ≥ 400', note: '<code>UPDATE accounts SET balance = balance - 400 WHERE id = :asha AND balance &gt;= 400</code>.', v: 10000 },
      { from: 'w', to: 'a', text: '1 row', kind: 'return', note: 'One row changed: Payment 1 succeeded. The balance is ₹100.' },
      { from: 'b', to: 'w', text: 'take 400 if ≥ 400', note: 'The same statement for Payment 2. The row is locked by the first update until it commits, then the condition is checked against ₹100.' },
      { from: 'w', to: 'b', text: '0 rows', kind: 'return', note: 'Zero rows changed, which is how the code learns "not enough money". It refuses Payment 2 and posts no entry. The balance stays <b>₹100</b>.', v: 10000 }
    ] },
    version: { actors: W3, kind: 'bal', intro: 'Fix two: optimistic locking. Each write says which version of the account it read; the write is refused if the version has moved on.', msgs: [
      { from: 'a', to: 'w', text: 'read', note: 'Payment 1 reads the account.' },
      { from: 'w', to: 'a', text: '₹500, v7', kind: 'return', note: 'Balance ₹500 at version 7.' },
      { from: 'b', to: 'w', text: 'read', note: 'Payment 2 reads it too.' },
      { from: 'w', to: 'b', text: '₹500, v7', kind: 'return', note: 'Same version.' },
      { from: 'a', to: 'w', text: 'set 100 if v7', note: 'Payment 1 writes ₹100 "if the version is still 7". It is, so the account is now ₹100 at version 8.', v: 10000 },
      { from: 'b', to: 'w', text: 'set 100 if v7', note: 'Payment 2 also writes "if version 7". The account is at version 8.' },
      { from: 'w', to: 'b', text: 'stale', kind: 'return', note: 'Refused: 0 rows. Nothing is overwritten.' },
      { from: 'b', to: 'w', text: 'read again', note: 'Payment 2 retries from the start.' },
      { from: 'w', to: 'b', text: '₹100, v8', kind: 'return', note: '₹100 is less than ₹400, so Payment 2 is refused. The balance stays <b>₹100</b>.', v: 10000 }
    ] },
    deadlock: { actors: L4, kind: 'lock', intro: 'Now the locks of a transfer. A→B and B→A run at the same moment. Each locks the account money leaves first, then the account it goes to.', msgs: [
      { from: 't', to: 'x', text: 'lock', note: 'The A→B thread locks A, the account money leaves.', v: ['A→B', '–'] },
      { from: 'x', to: 't', text: 'held', kind: 'return', note: 'It holds A.' },
      { from: 'u', to: 'y', text: 'lock', note: 'At the same moment, the B→A thread locks B, its "from" account.', v: ['A→B', 'B→A'] },
      { from: 'y', to: 'u', text: 'held', kind: 'return', note: 'It holds B.' },
      { from: 't', to: 'y', text: 'lock (waits)', note: 'A→B now wants B. B is held, so it waits.' },
      { from: 'u', to: 'x', text: 'lock (waits)', note: 'B→A wants A. A is held by A→B, which is waiting for B. Each waits for the other, for ever: a <b>deadlock</b>. Both users\' money is stuck, and every later transfer touching A or B queues behind them.', v: ['A→B (waiting for B)', 'B→A (waiting for A)'] }
    ] },
    ordered: { actors: L4, kind: 'lock', intro: 'The fix: every transfer locks its two accounts in one global order, the smaller id first, whichever way the money goes.', msgs: [
      { from: 't', to: 'x', text: 'lock', note: 'A→B locks A first (A has the smaller id).', v: ['A→B', '–'] },
      { from: 'x', to: 't', text: 'held', kind: 'return', note: 'It holds A.' },
      { from: 'u', to: 'x', text: 'lock (waits)', note: 'B→A also reaches for <b>A</b> first, not B. A is held, so it waits, <b>holding nothing</b>.' },
      { from: 't', to: 'y', text: 'lock', note: 'A→B locks B. Nobody holds it.', v: ['A→B', 'A→B'] },
      { from: 'y', to: 't', text: 'held', kind: 'return', note: 'A→B holds both.' },
      { from: 't', to: 't', text: 'move, unlock', kind: 'self', note: 'It checks the balance, posts the entry, and releases B, then A.', v: ['–', '–'] },
      { from: 'x', to: 'u', text: 'held', kind: 'return', note: 'B→A gets A.', v: ['B→A', '–'] },
      { from: 'u', to: 'y', text: 'lock', note: 'Then B.', v: ['B→A', 'B→A'] },
      { from: 'u', to: 'u', text: 'move, unlock', kind: 'self', note: 'Both transfers finished. A waiting circle cannot form, because nobody ever holds the larger lock while waiting for the smaller.', v: ['–', '–'] }
    ] }
  };
  var holder = k.h('div'), seq, msgs, cur, vars = k.vars();
  body.appendChild(k.tools(k.seg([['check', 'Check, then pay'], ['cond', 'One conditional step'], ['version', 'Version check'], ['deadlock', 'Opposite lock order'], ['ordered', 'Lock in id order']], 'check', function (v) { load(v); }, {
    name: 'Race',
    help: 'The first three are two payments from one wallet: broken, then two fixes; watch the balance. The last two are transfers A→B and B→A: the lock order that deadlocks, and the order that cannot; watch who holds each lock.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1900, draw: function (f) {
    seq.show(f.i);
    var R = RUNS[cur], v = R.kind === 'bal' ? 50000 : ['–', '–'];
    for (var j = 0; j <= f.i; j++) if (msgs[j].v !== undefined) v = msgs[j].v;
    vars.set(R.kind === 'bal' ? { 'Asha\'s balance': p35Rs(v) } : { 'lock A held by': v[0], 'lock B held by': v[1] });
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
DSA.viz('p35-ext', function (body, k) {
  var POS = {
    Wallet: [220, 40],
    Limits: [82, 140], Fx: [372, 140],
    Kyc: [82, 255], Ledger: [220, 255], Payment: [360, 255],
    Account: [110, 370], Dispute: [360, 370],
    Hold: [110, 480]
  };
  var classes = [
    p35Cls(POS, 'Wallet', 'WalletService'),
    p35Cls(POS, 'Limits', 'LimitPolicy'),
    p35Cls(POS, 'Ledger', 'Ledger'),
    p35Cls(POS, 'Account', 'Account'),
    p35Cls(POS, 'Payment', 'Payment'),
    p35Cls(POS, 'Fx', 'FxService'),
    p35Cls(POS, 'Kyc', 'KycProfile', 'record'),
    p35Cls(POS, 'Hold', 'Hold', 'record'),
    p35Cls(POS, 'Dispute', 'Dispute')
  ];
  var rels = [
    { from: 'Wallet', to: 'Limits', type: 'dependency' },
    { from: 'Wallet', to: 'Ledger', type: 'dependency' },
    { from: 'Wallet', to: 'Payment', type: 'association', directed: true },
    { from: 'Ledger', to: 'Account', type: 'composition' },
    { from: 'Wallet', to: 'Fx', type: 'dependency' },
    { from: 'Limits', to: 'Kyc', type: 'dependency' },
    { from: 'Account', to: 'Hold', type: 'composition', toMult: '*' },
    { from: 'Dispute', to: 'Payment', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'wallet classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Wallet', 'Limits', 'Ledger', 'Account', 'Payment'], EXT = ['Fx', 'Kyc', 'Hold', 'Dispute'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the wallet service, limits, the ledger with its accounts, and payments. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    holds: { changed: ['Ledger', 'Wallet'], added: ['Hold'], say: '<b>Holds (a reserved balance).</b> A hotel or a fuel pump reserves ₹2,000 now and charges the real amount later. New: <b>Hold</b> (account, amount, expiry). Changed: <b>Ledger</b> checks the <em>available</em> balance, which is the balance minus open holds, under the same lock; <b>WalletService</b> gets <code>authorize</code>, <code>capture</code> and <code>release</code>. A hold moves no money, so it is not a journal entry; capture is. Expired holds are released by a scheduled job.' },
    fx: { changed: ['Wallet'], added: ['Fx'], say: '<b>Several currencies.</b> New: <b>FxService</b>, which gives a quote (rate, expiry) that the user accepts. Changed: <b>WalletService</b> converts with <b>two entries</b>, one per currency, through a system account for each currency: rupees from Asha\'s INR wallet to FX-INR, and dollars from FX-USD to her USD wallet, at the quoted rate. Each entry still adds to zero in its own currency. <b>Account</b> and <b>Ledger</b> do not change: they already carry a currency and refuse to mix them.' },
    kyc: { changed: ['Limits'], added: ['Kyc'], say: '<b>Limits by verification tier.</b> New: <b>KycProfile</b> (tier, verified on, documents checked). Changed: <b>LimitPolicy</b> reads the tier and the rules for it: how much a wallet may hold, receive and send per day or month. The real numbers come from the regulator and the company\'s risk team, so keep them in configuration, not in code, and record which rule refused a payment.' },
    dispute: { changed: ['Payment'], added: ['Dispute'], say: '<b>Disputes (chargebacks).</b> A user tells their bank a card top-up was not theirs, and the bank takes the money back. New: <b>Dispute</b>, with its own lifecycle (opened, evidence sent, won, lost). Changed: <b>Payment</b> gets a Disputed state. Money taken back is a new entry, not an edit, and if the wallet balance was already spent the loss goes to a system account for losses. No ledger code changes.' }
  };
  var note = p35Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['holds', 'Holds'], ['fx', 'Currencies'], ['kyc', 'KYC limits'], ['dispute', 'Disputes']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
