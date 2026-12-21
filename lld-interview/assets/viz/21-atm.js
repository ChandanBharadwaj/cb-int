/* Widgets for pages/21-atm.html
   p21-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p21-flows    three sessions as a sequence diagram (k.sequence + k.player): withdraw ₹2,500,
                balance enquiry, three wrong PINs
   p21-fail     a withdrawal that fails at a point the reader picks (k.sequence + k.player), with
                the account and the journal shown under it: works, before the hold, after the
                hold but before cash, after cash with the reply lost
   p21-chain    the cash dispenser as a chain of note handlers: amount, cassette counts and
                plain or backing-off chain; each handler's turn is one frame, worked out by
                running the same plan() as the code
   p21-sim      a working ATM driving a k.stateMachine: card, right or wrong PIN, balance,
                withdraw, amounts, take cash, service; refusals, limits and card retention
   p21-race     two withdrawals from one account at the bank (k.sequence): no lock, then a lock
                per account
   p21-ext      the class diagram with "what changes?" for five extensions
   The widgets count in whole rupees; the code stores paise. Names, rules and results match
   code/21-atm/Atm.java and code-py/21-atm/atm.py. */

(function () {
  if (document.getElementById('p21-style')) return;
  var st = document.createElement('style');
  st.id = 'p21-style';
  st.textContent =
    '.p21-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    '.p21-h{fill:var(--text);font:700 15px var(--sans)}' +
    '.p21-t{fill:var(--text-soft);font:600 14px var(--sans)}' +
    '.p21-k{fill:var(--text);font:700 15px var(--sans)}' +
    '.p21-a{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p21-res{fill:var(--text);font:700 16px var(--sans)}' +
    '.p21-res.bad{fill:var(--v-bad)}' +
    '.p21-res.ok{fill:var(--v-done)}' +
    '.p21-arrow{stroke:var(--border-strong);stroke-width:2;fill:none}' +
    '.p21-arrow.on{stroke:var(--v-active)}' +
    '.p21-head{fill:var(--border-strong)}' +
    '.p21-head.on{fill:var(--v-active)}' +
    '.p21-box{fill:color-mix(in srgb,var(--f,var(--bg-card)) 18%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.8;transition:fill .3s,stroke .3s}' +
    '.p21-box.s-active,.p21-box.s-bad,.p21-box.s-done{stroke-width:3}' +
    '.p21-box.s-dim{opacity:.5}' +
    '.p21-hg{cursor:pointer}' +
    '.p21-hg:focus-visible rect{stroke:var(--accent);stroke-width:3}';
  document.head.appendChild(st);
})();

function p21Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p21Rs(n) { return '₹' + Number(n).toLocaleString('en-IN'); }

/* The same plan as NoteHandler.plan in Atm.java: each handler takes the most notes it can and
   passes the rest on; with backOff it tries one note fewer when the rest of the chain fails.
   Records one step per handler turn. Returns { used, steps, cut }. */
function p21Plan(amount, notes, counts, backOff, maxSteps) {
  var steps = [], cut = 0, picks = notes.map(function () { return null; }), asked = notes.map(function () { return null; });
  function rec(kind, i, extra) {
    if (steps.length >= maxSteps) { cut++; return; }
    steps.push(Object.assign({ kind: kind, h: i, picks: picks.slice(), asked: asked.slice() }, extra || {}));
  }
  function plan(i, amt) {
    for (var j = i; j < notes.length; j++) { picks[j] = null; asked[j] = null; }
    asked[i] = amt;
    var most = Math.min(Math.floor(amt / notes[i]), counts[i]);
    var lowest = backOff ? 0 : most;
    for (var k = most; k >= lowest; k--) {
      picks[i] = k;
      for (var j2 = i + 1; j2 < notes.length; j2++) { picks[j2] = null; asked[j2] = null; }
      var rest = amt - k * notes[i];
      rec(k === most ? 'take' : 'fewer', i, { k: k, most: most, rest: rest });
      if (rest === 0) return true;
      if (i === notes.length - 1) { rec('stuck', i, { rest: rest }); picks[i] = null; return false; }
      if (plan(i + 1, rest)) return true;
      if (backOff && k > 0) rec('back', i, { k: k, rest: rest });
    }
    picks[i] = null;
    if (i > 0 && backOff) rec('fail', i, { amt: amt });
    return false;
  }
  var ok = plan(0, amount);
  return { used: ok ? picks.slice() : null, steps: steps, cut: cut };
}

/* ================= class diagrams ================= */
DSA.viz('p21-classes', function (body, k) {
  var classes = [
    { id: 'Jr', name: 'Journal', fields: ['- entries'], methods: ['+ add(txn, step)', '+ unfinished()'], x: 70, y: 50 },
    { id: 'Atm', name: 'Atm', fields: ['- state'], methods: ['+ insertCard(no)', '+ enterPin(pin)', '+ enterAmount(a)'], x: 220, y: 50 },
    { id: 'CD', name: 'CashDispenser', fields: ['- cassettes'], methods: ['+ plan(a)', '+ dispense(plan)'], x: 370, y: 50 },
    { id: 'St', name: 'AtmState', kind: 'interface', methods: ['+ insertCard(m, c)', '+ enterPin(m, p)', '+ cancel(m)'], x: 64, y: 215 },
    { id: 'Bank', name: 'Bank', kind: 'interface', methods: ['+ verifyPin(c, b)', '+ hold(t, c, a)', '+ confirm(t)', '+ reverse(t, c, a)'], x: 222, y: 215 },
    { id: 'NH', name: 'NoteHandler', fields: ['- cassette', '- next'], methods: ['+ plan(a)'], x: 376, y: 215 },
    { id: 'Card', name: 'Card', fields: ['- wrongTries', '- blocked'], x: 70, y: 370 },
    { id: 'Acc', name: 'Account', fields: ['- balance', '- held', '- dailyLimit'], x: 220, y: 370 },
    { id: 'Cas', name: 'Cassette', fields: ['- note', '- count'], x: 370, y: 370 }
  ];
  var rels = [
    { from: 'Atm', to: 'Jr', type: 'composition' },
    { from: 'Atm', to: 'CD', type: 'composition' },
    { from: 'Atm', to: 'St', type: 'association', directed: true },
    { from: 'Atm', to: 'Bank', type: 'association', directed: true },
    { from: 'CD', to: 'NH', type: 'composition', toMult: '*' },
    { from: 'NH', to: 'Cas', type: 'association', directed: true },
    { from: 'Bank', to: 'Card', type: 'dependency' },
    { from: 'Bank', to: 'Acc', type: 'dependency' },
    { from: 'Card', to: 'Acc', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'ATM classes', classes: classes, relations: rels, maxBox: 150 });
  var ROLE = {
    Atm: ['Atm', 'The <b>context</b> and the only class the card reader, PIN pad and dispenser talk to. It owns the journal and the dispenser, keeps the current state object, and hands every event to it. It reaches the bank only through the <b>Bank</b> interface.', ['St', 'Jr', 'CD', 'Bank']],
    Jr: ['Journal', 'An append-only list of steps per transaction id: STARTED, HELD, DISPENSING, DISPENSED, CONFIRMED or REVERSED. It is written <b>before</b> each step, so after a lost reply or a restart <code>recover()</code> knows what to confirm and what to reverse.', ['Atm']],
    CD: ['CashDispenser', 'Plans which notes pay an amount (without moving any), then counts them out. The plan comes from a chain of note handlers, one per cassette.', ['NH', 'Atm']],
    NH: ['NoteHandler', 'One link of the <b>chain of responsibility</b>. It takes as many of its notes as fit, passes the rest to <code>next</code>, and tries one note fewer if the rest of the chain cannot finish.', ['CD', 'Cas']],
    Cas: ['Cassette', 'A box of one kind of note: its value in paise and how many are left. Counts change only in <code>dispense</code>, after the bank has held the money.', ['NH']],
    St: ['AtmState', 'The <b>state pattern</b>: one method per event (insert card, PIN, balance, withdraw, amount, cash taken, cancel, service, restore). The default for each refuses it. Six records implement it: Idle, CardInserted, PinVerified, WithdrawSelected, Dispensing, OutOfService. They also carry the session data, such as the card number.', ['Atm']],
    Bank: ['Bank', 'The host system, behind an interface. <code>verifyPin</code> takes a PIN block, never digits. <code>hold</code>, <code>confirm</code> and <code>reverse</code> each carry the ATM\'s transaction id, so a repeat changes nothing twice. A test passes an in-memory bank, or a link that loses messages.', ['Card', 'Acc', 'Atm']],
    Card: ['Card (bank side)', 'The wrong-PIN counter and the blocked flag live here, at the bank, so every ATM sees the same count. The third miss blocks the card.', ['Bank', 'Acc']],
    Acc: ['Account (bank side)', 'Balance, the amount on hold, the daily limit and today\'s withdrawals, in paise. Available = balance − held. One lock per account serialises two ATMs and an online transfer.', ['Bank', 'Card']]
  };
  var note = p21Note(k);
  cd.onClass(function (id) {
    var r = ROLE[id], m = {};
    Object.keys(ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  note.say('Nine classes. The top two rows are the ATM: <b>Atm</b> owns the <b>Journal</b> and the <b>CashDispenser</b> (filled diamonds), points to its current <b>AtmState</b> and talks to the <b>Bank</b> interface. The dispenser holds a chain of <b>NoteHandler</b>s, one per <b>Cassette</b>. <b>Card</b> and <b>Account</b> are on the bank\'s side of the line. Tap a class to see its job.');
});

DSA.viz('p21-ext', function (body, k) {
  var classes = [
    { id: 'Auth', name: 'Authenticator', kind: 'interface', methods: ['+ identify()'], x: 70, y: 50 },
    { id: 'Prn', name: 'ReceiptPrinter', methods: ['+ print(txn)'], x: 220, y: 50 },
    { id: 'Acc2', name: 'CashAcceptor', methods: ['+ count()'], x: 370, y: 50 },
    { id: 'Jr', name: 'Journal', fields: ['- entries'], x: 70, y: 185 },
    { id: 'Atm', name: 'Atm', fields: ['- state'], x: 220, y: 185 },
    { id: 'CD', name: 'CashDispenser', methods: ['+ plan(a)'], x: 370, y: 185 },
    { id: 'St', name: 'AtmState', kind: 'interface', x: 70, y: 320 },
    { id: 'Bank', name: 'Bank', kind: 'interface', methods: ['+ hold(txn, ..)'], x: 220, y: 320 },
    { id: 'Cas', name: 'Cassette', fields: ['- note', '- count'], x: 370, y: 320 },
    { id: 'Stm', name: 'Statement', fields: ['- lines'], x: 70, y: 455 },
    { id: 'Ac', name: 'Account', fields: ['- balance'], x: 220, y: 455 },
    { id: 'Fx', name: 'FxRates', methods: ['+ convert(a)'], x: 370, y: 455 }
  ];
  var rels = [
    { from: 'Atm', to: 'Auth', type: 'association', directed: true },
    { from: 'Atm', to: 'Prn', type: 'association', directed: true },
    { from: 'Atm', to: 'Acc2', type: 'composition' },
    { from: 'Atm', to: 'Jr', type: 'composition' },
    { from: 'Atm', to: 'CD', type: 'composition' },
    { from: 'Atm', to: 'St', type: 'association', directed: true },
    { from: 'Atm', to: 'Bank', type: 'association', directed: true },
    { from: 'CD', to: 'Cas', type: 'composition', toMult: '*' },
    { from: 'Bank', to: 'Ac', type: 'dependency' },
    { from: 'Bank', to: 'Stm', type: 'dependency' },
    { from: 'Bank', to: 'Fx', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'ATM classes with extensions', classes: classes, relations: rels, maxBox: 150 });
  var CORE = ['Jr', 'Atm', 'CD', 'St', 'Bank', 'Cas', 'Ac'], EXT = ['Auth', 'Prn', 'Acc2', 'Stm', 'Fx'];
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s design, with the note handlers folded into <b>CashDispenser</b> and the card into <b>Account</b> to make room. Pick an extension to see which classes change (purple), which are new (green) and which stay as they are (faded). Fewer purple boxes means a cheaper feature.' },
    dep: { changed: ['St', 'Bank', 'Jr'], added: ['Acc2'], say: '<b>Cash deposit.</b> New: a <b>CashAcceptor</b> that counts notes into an escrow and can hand them back. Changed: the <b>states</b> (DepositSelected and Counting), the <b>Bank</b> (a <code>credit</code> call with its own transaction id) and the <b>Journal</b> (new steps, because "notes taken in, bank not told" is the mirror of the withdrawal failure). Untouched: the dispenser and the cassettes.' },
    upi: { changed: ['Atm', 'St', 'Bank'], added: ['Auth'], say: '<b>Cardless or UPI withdrawal.</b> New: an <b>Authenticator</b> interface with a card-and-PIN version and a one-time-code version. Changed: <b>Atm</b> holds the authenticators, the first <b>state</b> becomes "identifying" instead of "card inserted", and the <b>Bank</b> learns to check a code. Untouched: hold, dispense, confirm, the journal and the dispenser.' },
    fx: { changed: ['Cas', 'CD', 'Bank'], added: ['Fx'], say: '<b>Several currencies.</b> New: an <b>FxRates</b> source. Changed: <b>Cassette</b> gets a currency, <b>CashDispenser</b> keeps one chain per currency, and the <b>Bank</b> holds the converted amount and stores the rate with the transaction, so confirm and reverse use the same one. Untouched: the states and the journal.' },
    rcpt: { changed: ['Atm'], added: ['Prn'], say: '<b>Receipts.</b> New: a <b>ReceiptPrinter</b> that listens for finished transactions (the observer pattern). Changed: only <b>Atm</b>, which tells its listeners after each transaction and offers a receipt only when the printer has paper. Untouched: everything about money.' },
    stmt: { changed: ['St', 'Bank'], added: ['Stm', 'Prn'], say: '<b>Mini statement.</b> New: a <b>Statement</b> of the last few transactions, printed by the <b>ReceiptPrinter</b>. Changed: <b>PinVerified</b> gets a "statement" event, and the <b>Bank</b> gets <code>statement(card, n)</code>. Untouched: the withdrawal path, the dispenser and the journal.' }
  };
  var note = p21Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['dep', 'Deposit'], ['upi', 'Cardless / UPI'], ['fx', 'Currencies'], ['rcpt', 'Receipts'], ['stmt', 'Mini statement']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= key flows ================= */
DSA.viz('p21-flows', function (body, k) {
  var ACTORS = [
    { id: 'c', name: 'Customer', short: 'User' },
    { id: 'atm', name: 'Atm' },
    { id: 'jr', name: 'Journal' },
    { id: 'cd', name: 'Dispenser', short: 'Notes' },
    { id: 'bank', name: 'Bank' }
  ];
  function login(pinOk) {
    var m = [
      { from: 'c', to: 'atm', text: 'insertCard', note: 'The card reader reports a card. <b>Idle</b> allows it: the state becomes <b>CardInserted("4111")</b>, which carries the card number for this session only.' },
      { from: 'atm', to: 'c', text: 'enter PIN', kind: 'return', note: 'The screen asks for the PIN.' }
    ];
    if (pinOk) m = m.concat([
      { from: 'c', to: 'atm', text: 'PIN ••••', note: 'The customer types the PIN on the <b>PIN pad</b>, which encrypts it as it is typed. The ATM software receives only a <b>PIN block</b>, never the digits.' },
      { from: 'atm', to: 'bank', text: 'verifyPin', note: 'The ATM forwards the card number and the PIN block. Only the bank can check it.' },
      { from: 'bank', to: 'atm', text: 'OK', kind: 'return', note: 'Match. The bank resets the card\'s wrong-try counter to 0. The ATM moves to <b>PinVerified</b>.' }
    ]);
    return m;
  }
  var FLOWS = {
    withdraw: login(true).concat([
      { from: 'c', to: 'atm', text: 'withdraw 2,500', note: 'The customer picks Withdraw and types ₹2,500. The state is now <b>WithdrawSelected</b>, which runs the whole withdrawal. First local check: ₹2,500 is under the ₹10,000 per-withdrawal cap.' },
      { from: 'atm', to: 'cd', text: 'plan(2,500)', note: 'Second check, still local: can my notes make ₹2,500? The chain of note handlers works it out <b>without moving a note</b>.' },
      { from: 'cd', to: 'atm', text: '₹500 × 5', kind: 'return', note: 'The ₹500 handler takes five notes and nothing is left for the others. If no mix worked, the ATM would refuse here, and the bank would never have been asked.' },
      { from: 'atm', to: 'jr', text: 'STARTED T41', kind: 'async', note: 'The ATM makes a <b>transaction id</b>, T41, and writes it to the journal <b>before</b> sending anything. Every later message about this withdrawal carries T41.' },
      { from: 'atm', to: 'bank', text: 'hold(T41)', note: 'Step 1 at the bank: <b>hold</b> ₹2,500. Under the account\'s lock the bank checks available balance (₹14,000) and today\'s total against the ₹10,000 daily limit.' },
      { from: 'bank', to: 'atm', text: 'held', kind: 'return', note: 'Both pass. Available balance drops by ₹2,500; the balance itself does not change yet.' },
      { from: 'atm', to: 'jr', text: 'DISPENSING', kind: 'async', note: 'The journal gets HELD and then DISPENSING: from here on, a power cut leaves a record that notes may be moving.' },
      { from: 'atm', to: 'cd', text: 'dispense', note: 'Only now do notes move: five ₹500 notes are counted out and presented.' },
      { from: 'cd', to: 'atm', text: 'presented', kind: 'return', note: 'The dispenser reports the notes are in the slot.' },
      { from: 'atm', to: 'jr', text: 'DISPENSED', kind: 'async', note: 'Written before telling the bank, so a lost reply can be repaired by sending confirm again.' },
      { from: 'atm', to: 'bank', text: 'confirm(T41)', note: 'Step 2 at the bank: turn the hold into a debit.' },
      { from: 'bank', to: 'atm', text: 'debited', kind: 'return', note: 'Balance ₹14,000 → ₹11,500, nothing on hold. A second confirm(T41) would answer "already confirmed" and change nothing.' },
      { from: 'atm', to: 'jr', text: 'CONFIRMED', kind: 'async', note: 'The withdrawal is finished in the journal. The state is <b>Dispensing</b>, waiting for the customer to take the cash.' },
      { from: 'atm', to: 'c', text: 'card + cash', kind: 'return', note: 'The customer takes the notes and the card; "cash taken" moves the ATM back to <b>Idle</b> and the card number is gone with the state.' }
    ]),
    balance: login(true).concat([
      { from: 'c', to: 'atm', text: 'balance', note: 'In <b>PinVerified</b> the balance event is allowed. It does not change state.' },
      { from: 'atm', to: 'bank', text: 'available', note: 'The ATM asks every time. It keeps no balances, because a cached number would be wrong as soon as an online payment went through.' },
      { from: 'bank', to: 'atm', text: '₹11,500', kind: 'return', note: 'The available balance: balance minus anything on hold.' },
      { from: 'atm', to: 'c', text: '₹11,500', kind: 'return', note: 'Shown on screen. The state is still PinVerified, so the customer can withdraw next.' },
      { from: 'c', to: 'atm', text: 'cancel', note: 'Cancel in PinVerified ends the session.' },
      { from: 'atm', to: 'c', text: 'card back', kind: 'return', note: 'The card comes out and the state is <b>Idle</b>. No journal entry: nothing about money happened.' }
    ]),
    wrong: login(false).concat([
      { from: 'c', to: 'atm', text: 'PIN (wrong)', note: 'First try, wrong digits.' },
      { from: 'atm', to: 'bank', text: 'verifyPin', note: 'The ATM forwards the PIN block. It does not count tries itself.' },
      { from: 'bank', to: 'atm', text: '2 tries left', kind: 'return', note: 'No match. The bank adds 1 to the card\'s counter: 1 of 3.' },
      { from: 'atm', to: 'c', text: 'wrong PIN', kind: 'return', note: 'The state stays <b>CardInserted</b>.' },
      { from: 'c', to: 'atm', text: 'PIN (wrong)', note: 'Second try, wrong again.' },
      { from: 'atm', to: 'bank', text: 'verifyPin', note: 'Same call.' },
      { from: 'bank', to: 'atm', text: '1 try left', kind: 'return', note: 'Counter 2 of 3. The counter is on the card\'s record at the bank, so trying another ATM would not reset it.' },
      { from: 'atm', to: 'c', text: 'wrong PIN', kind: 'return', note: 'Still CardInserted.' },
      { from: 'c', to: 'atm', text: 'PIN (wrong)', note: 'Third try.' },
      { from: 'atm', to: 'bank', text: 'verifyPin', note: 'Same call.' },
      { from: 'bank', to: 'bank', text: 'block card', kind: 'self', note: 'Counter 3 of 3: the bank marks the card <b>blocked</b>. From now on every PIN check for this card answers "blocked", at any ATM.' },
      { from: 'bank', to: 'atm', text: 'blocked', kind: 'return', note: 'The answer is not "wrong" but "blocked".' },
      { from: 'atm', to: 'atm', text: 'keep card', kind: 'self', note: 'The ATM moves the card into its capture bin instead of returning it (<b>card retention</b>). An engineer collects retained cards later.' },
      { from: 'atm', to: 'jr', text: 'CARD_RETAINED', kind: 'async', note: 'Written to the journal, so the bank and the engineer can match the card to this event.' },
      { from: 'atm', to: 'c', text: 'card kept', kind: 'return', note: 'The screen says to call the bank. The state is <b>Idle</b>, ready for the next customer.' }
    ])
  };
  var INTRO = {
    withdraw: 'Withdraw ₹2,500 from an account with ₹14,000. Press play, or step with the arrows.',
    balance: 'A balance enquiry after a correct PIN.',
    wrong: 'Three wrong PINs in a row. Watch who counts them.'
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['withdraw', 'Withdraw'], ['balance', 'Balance'], ['wrong', 'Wrong PIN × 3']], 'withdraw', function (v) { load(v); }, {
    name: 'Withdraw / Balance / Wrong PIN × 3',
    help: 'Picks which session the diagram plays. All three start with the card and the PIN check, so you can compare where they split: the bank says OK, or counts a wrong try.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    seq = k.sequence({ label: 'ATM flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('withdraw');
});

/* ================= failure mid-withdrawal ================= */
DSA.viz('p21-fail', function (body, k) {
  var ACT = [{ id: 'atm', name: 'Atm' }, { id: 'jr', name: 'Journal' }, { id: 'cd', name: 'Dispenser' }, { id: 'bank', name: 'Bank' }];
  var S0 = { bal: 14000, held: 0, j: '(none)', cash: 'in the ATM' };
  function m(from, to, text, kind, note, ch) { return { from: from, to: to, text: text, kind: kind, note: note, ch: ch || {} }; }
  var START = [m('atm', 'jr', 'STARTED T41', 'async', 'The customer asked for ₹2,500 and the notes can make it. The ATM writes <b>STARTED</b> with transaction id T41 before it sends anything.', { j: 'STARTED' })];
  var HOLD = [
    m('atm', 'bank', 'hold(T41, 2,500)', 'call', 'Step 1: hold ₹2,500. The bank checks balance and daily limit under the account\'s lock.', { held: 2500 }),
    m('bank', 'atm', 'held', 'return', 'The hold is placed: available balance is ₹11,500, the balance is still ₹14,000.'),
    m('atm', 'jr', 'HELD, DISPENSING', 'async', 'Two journal lines: the bank said yes, and the notes are about to move.', { j: 'DISPENSING' }),
    m('atm', 'cd', 'dispense', 'call', 'The dispenser starts counting out five ₹500 notes.')
  ];
  var CASH = [
    m('cd', 'atm', 'presented', 'return', 'The notes are in the slot.', { cash: 'with the customer' }),
    m('atm', 'jr', 'DISPENSED', 'async', 'Written before telling the bank.', { j: 'DISPENSED' })
  ];
  var RUNS = {
    ok: START.concat(HOLD, CASH, [
      m('atm', 'bank', 'confirm(T41)', 'call', 'Step 2: turn the hold into a debit.', { bal: 11500, held: 0 }),
      m('bank', 'atm', 'debited', 'return', 'Balance ₹11,500, nothing on hold.'),
      m('atm', 'jr', 'CONFIRMED', 'async', 'Finished. Bank, journal and cash agree: ₹2,500 left the account and ₹2,500 left the ATM.', { j: 'CONFIRMED' })
    ]),
    before: START.concat([
      m('atm', 'atm', 'hold(T41): no reply', 'self', 'The hold request is lost on the network, or the reply is. The ATM waits, then times out. It <b>does not know</b> whether the bank placed the hold. A timeout means "unknown", not "no".'),
      m('atm', 'bank', 'reverse(T41)', 'call', 'So it sends a reversal for T41 anyway. That is safe because a reversal is idempotent: it releases a hold if there is one, and does nothing twice.'),
      m('bank', 'bank', 'no hold: mark T41', 'self', 'In this run the request never arrived, so there is no hold. The bank records T41 as <b>reversed</b> anyway.'),
      m('bank', 'atm', 'ok', 'return', 'Reversal acknowledged.'),
      m('atm', 'jr', 'REVERSED', 'async', 'The journal shows T41 finished, with no money moved. The customer sees "no reply from the bank: nothing was taken" and can try again, which makes a new id.', { j: 'REVERSED' }),
      m('atm', 'bank', 'hold(T41) late', 'call', 'Now the lost request turns up at the bank after all, as delayed network packets sometimes do.'),
      m('bank', 'atm', 'T41 was reversed', 'return', 'Refused, because T41 is already marked reversed. Without that mark, this late hold would freeze ₹2,500 of the customer\'s money with no cash given.')
    ]),
    jam: START.concat(HOLD, [
      m('cd', 'atm', 'jammed', 'return', 'The notes jam inside the machine. No cash reached the customer, but the bank is holding ₹2,500.'),
      m('atm', 'jr', 'DISPENSE_FAILED', 'async', 'The journal says the dispenser failed.', { j: 'DISPENSE_FAILED' }),
      m('atm', 'bank', 'reverse(T41)', 'call', 'Release the hold, by id.', { held: 0 }),
      m('bank', 'atm', 'released', 'return', 'Available balance is back to ₹14,000. Because the money was only held, nothing was ever debited, and no refund is needed. If this reply had been lost too, <code>recover()</code> would send the reversal again and get "already reversed".'),
      m('atm', 'jr', 'REVERSED', 'async', 'Finished, with no money moved.', { j: 'REVERSED' }),
      m('atm', 'atm', 'OutOfService', 'self', 'A jammed dispenser must not serve the next customer: the card comes back and the ATM goes <b>OutOfService</b> until an engineer clears it. The jammed notes are counted in the reject bin at reconciliation.')
    ]),
    reply: START.concat(HOLD, CASH, [
      m('atm', 'bank', 'confirm(T41)', 'call', 'Step 2: confirm.', { bal: 11500, held: 0 }),
      m('bank', 'atm', 'reply lost', 'return', 'The bank <b>did</b> debit the account, but its reply is lost. The customer has the cash and the account is right; only the ATM does not know it.'),
      m('atm', 'atm', 'timeout', 'self', 'The ATM gives up waiting. Its journal still says DISPENSED, which means "cash out, not yet confirmed".'),
      m('atm', 'atm', 'recover()', 'self', 'A timer (or the next start-up) runs <code>recover()</code>. It reads the journal: DISPENSED → send confirm again. The rule: never reverse a withdrawal whose cash went out.'),
      m('atm', 'bank', 'confirm(T41)', 'call', 'The same confirm, with the same id.'),
      m('bank', 'atm', 'already confirmed', 'return', 'The bank finds T41 already CONFIRMED and changes nothing. The balance stays ₹11,500: <b>one debit, not two</b>. This is the transaction id working as an idempotency key.'),
      m('atm', 'jr', 'CONFIRMED', 'async', 'Finished. If the ATM could never reach the bank, the hold would stay open and end-of-day reconciliation would match it to the journal\'s DISPENSED line and confirm it.', { j: 'CONFIRMED' })
    ])
  };
  var INTRO = {
    ok: 'The withdrawal with nothing going wrong: hold, dispense, confirm. Account ₹14,000, withdrawing ₹2,500.',
    before: 'It fails <b>before the hold</b> is known: the hold request gets no reply.',
    jam: 'It fails <b>after the hold, before the cash</b>: the notes jam.',
    reply: 'It fails <b>after the cash</b>: the confirm reply is lost.'
  };
  var holder = k.h('div'), seq, msgs, vars = k.vars();
  body.appendChild(k.tools(k.seg([['ok', 'Works'], ['before', 'Before the hold'], ['jam', 'After hold, before cash'], ['reply', 'After cash, reply lost']], 'ok', function (v) { load(v); }, {
    name: 'Works / failure points',
    help: 'Picks where the withdrawal breaks. The diagram shows how the ATM and the bank put it right, and the chips below track the account, the journal\'s last line for T41 and where the cash is, so you can check that money is never lost or taken twice.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  function stateAt(i) {
    var s = Object.assign({}, S0);
    for (var j = 0; j <= i; j++) Object.assign(s, msgs[j].ch);
    return s;
  }
  var player = k.player({ frames: [], interval: 1900, draw: function (f) {
    seq.show(f.i);
    var s = stateAt(f.i);
    vars.set({ balance: p21Rs(s.bal), 'on hold': p21Rs(s.held), available: p21Rs(s.bal - s.held), 'journal T41': s.j, cash: s.cash });
  } });
  function load(key) {
    msgs = RUNS[key];
    seq = k.sequence({ label: 'withdrawal failure', actors: ACT, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(msgs.map(function (mm, i) { return { i: i, note: mm.note }; })));
  }
  load('ok');
});

/* ================= the dispenser chain ================= */
DSA.viz('p21-chain', function (body, k) {
  var NOTES = [500, 200, 100], CYCLE = [0, 1, 2, 3, 4, 5, 10];
  var counts = [1, 3, 0], amount = 600, backOff = true;
  var Y = function (i) { return 10 + i * 84; };
  var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'note handlers' });
  var vars = k.vars();
  var groups = [];
  function cyc(i) {
    var p = CYCLE.indexOf(counts[i]);
    counts[i] = CYCLE[(p + 1) % CYCLE.length];
    rebuild();
  }
  NOTES.forEach(function (n, i) {
    var y = Y(i), g = k.s('g', { class: 'p21-hg', tabindex: 0, role: 'button', 'aria-label': '₹' + n + ' cassette. Tap to change its count.' });
    var box = k.s('rect', { class: 'p21-box', x: 8, y: y, width: 292, height: 58, rx: 10 });
    var t1 = k.s('text', { class: 'p21-h', x: 22, y: y + 24 }), t2 = k.s('text', { class: 'p21-t', x: 22, y: y + 46 });
    var tk = k.s('text', { class: 'p21-k', x: 288, y: y + 36, 'text-anchor': 'end' });
    var a1 = k.s('text', { class: 'p21-a', x: 372, y: y + 24, 'text-anchor': 'middle' }), a2 = k.s('text', { class: 'p21-k', x: 372, y: y + 46, 'text-anchor': 'middle' });
    t1.textContent = '₹' + n + ' handler';
    a1.textContent = 'asked';
    [box, t1, t2, tk].forEach(function (e) { g.appendChild(e); });
    g.addEventListener('click', function () { cyc(i); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); cyc(i); } });
    svg.appendChild(g); svg.appendChild(a1); svg.appendChild(a2);
    var line = null, head = null, pass = null;
    if (i < NOTES.length - 1) {
      line = k.s('path', { class: 'p21-arrow', d: 'M154,' + (y + 58) + 'L154,' + (y + 78) });
      head = k.s('path', { class: 'p21-head', d: 'M154,' + (y + 84) + 'L148,' + (y + 75) + 'L160,' + (y + 75) + 'Z' });
      pass = k.s('text', { class: 'p21-a', x: 166, y: y + 76 });
      svg.appendChild(line); svg.appendChild(head); svg.appendChild(pass);
    }
    groups.push({ g: g, box: box, t2: t2, tk: tk, a1: a1, a2: a2, line: line, head: head, pass: pass });
  });
  var resT = k.s('text', { class: 'p21-res', x: 154, y: Y(3) + 14, 'text-anchor': 'middle' });
  svg.appendChild(resT);

  function draw(f) {
    groups.forEach(function (G, i) {
      var st = f.status[i];
      G.box.setAttribute('class', 'p21-box' + (st ? ' s-' + st : ''));
      G.t2.textContent = 'cassette: ' + counts[i] + ' note' + (counts[i] === 1 ? '' : 's');
      G.tk.textContent = f.picks[i] == null ? '' : 'takes ' + f.picks[i];
      G.a1.style.opacity = f.asked[i] == null ? 0.35 : 1;
      G.a2.textContent = f.asked[i] == null ? '–' : '₹' + f.asked[i].toLocaleString('en-IN');
      if (G.pass) {
        var on = f.asked[i + 1] != null;
        G.line.setAttribute('class', 'p21-arrow' + (on ? ' on' : ''));
        G.head.setAttribute('class', 'p21-head' + (on ? ' on' : ''));
        G.pass.textContent = on ? 'passes ₹' + f.asked[i + 1].toLocaleString('en-IN') : '';
      }
    });
    resT.textContent = f.result || '';
    resT.setAttribute('class', 'p21-res' + (f.result ? (f.ok ? ' ok' : ' bad') : ''));
    var took = f.picks.reduce(function (s, p, i) { return s + (p ? p * NOTES[i] : 0); }, 0);
    vars.set({ amount: p21Rs(amount), 'in notes so far': p21Rs(took), 'still to pay': p21Rs(amount - took), 'cash in ATM': p21Rs(counts.reduce(function (s, c, i) { return s + c * NOTES[i]; }, 0)) });
  }
  function nm(i) { return 'The ₹' + NOTES[i] + ' handler'; }
  function frames() {
    var r = p21Plan(amount, NOTES, counts, backOff, 90);
    var out = [{ picks: [null, null, null], asked: [null, null, null], status: ['', '', ''], note: 'The dispenser asks the first handler for ' + p21Rs(amount) + '. Each handler knows only its own cassette and the next handler. ' + (backOff ? 'This chain <b>backs off</b>: a handler that hears "cannot finish" tries one note fewer.' : 'This is the <b>plain chain</b>: each handler takes the most it can and never looks back.') }];
    r.steps.forEach(function (s) {
      var status = [0, 1, 2].map(function (i) { return i < s.h ? (s.picks[i] ? 'done' : 'dim') : i === s.h ? 'active' : ''; });
      var n, i = s.h, note = NOTES[i];
      if (s.kind === 'take') {
        n = nm(i) + ' is asked ' + p21Rs(s.asked[i]) + '. ' + (s.most === 0 ? (counts[i] === 0 ? 'Its cassette is empty' : 'A ₹' + note + ' note is too big') + ', so it takes none' : 'It takes ' + s.k + ' note' + (s.k === 1 ? '' : 's') + ' (the most that fit' + (Math.floor(s.asked[i] / note) > counts[i] ? ', limited by the ' + counts[i] + ' it has' : '') + ')') + (s.rest ? ' and passes ' + p21Rs(s.rest) + ' on.' : '. Nothing is left to pay.');
      } else if (s.kind === 'fewer') {
        n = nm(i) + ' tries <b>one note fewer</b>: ' + s.k + ' note' + (s.k === 1 ? '' : 's') + ', so ' + p21Rs(s.rest) + ' goes on' + (s.rest ? '.' : ' and nothing is left.');
      } else if (s.kind === 'stuck') {
        status[i] = 'bad';
        n = nm(i) + ' is the last one and ' + p21Rs(s.rest) + ' is still unpaid. ' + (counts[i] === 0 ? 'Its cassette is empty.' : 'It has too few notes.') + ' It answers "cannot finish". Taking fewer of its own notes would only leave more unpaid.';
      } else if (s.kind === 'back') {
        status[i] = 'active';
        n = 'The rest of the chain could not pay ' + p21Rs(s.rest) + '. ' + nm(i) + ' hears "cannot finish" and will try with one note fewer than ' + s.k + '.';
      } else {
        status[i] = 'bad';
        n = nm(i) + ' tried every count down to zero for ' + p21Rs(s.amt) + ' and none worked. It answers "cannot finish" to the handler before it.';
      }
      out.push({ picks: s.picks, asked: s.asked, status: status, note: n });
    });
    var last = out[out.length - 1];
    var fin = { picks: r.used || [null, null, null], asked: last.asked, status: [0, 1, 2].map(function (i) { return r.used ? (r.used[i] ? 'done' : 'dim') : 'bad'; }), ok: !!r.used };
    if (r.used) {
      var parts = r.used.map(function (c, i) { return c ? '₹' + NOTES[i] + ' × ' + c : null; }).filter(Boolean);
      fin.result = 'Pays ' + parts.join(' + ');
      fin.note = '<b>Plan found: ' + parts.join(' + ') + '.</b> No note has moved yet. The ATM asks the bank to hold ' + p21Rs(amount) + ' and only then dispenses this plan.' + (r.cut ? ' (' + r.cut + ' more tries were skipped in this replay.)' : '');
    } else {
      fin.result = 'Cannot dispense ' + p21Rs(amount);
      var greedyNote = '';
      if (!backOff && p21Plan(amount, NOTES, counts, true, 1).used !== null) {
        var b = p21Plan(amount, NOTES, counts, true, 400).used;
        greedyNote = ' Yet a mix exists: ' + b.map(function (c, i) { return c ? '₹' + NOTES[i] + ' × ' + c : null; }).filter(Boolean).join(' + ') + '. The plain chain grabbed a big note it should have left. Switch to "Backs off".';
      } else greedyNote = ' No mix of these notes makes ' + p21Rs(amount) + ', so the ATM refuses before asking the bank, and nothing needs undoing.';
      fin.note = '<b>Cannot dispense.</b>' + greedyNote;
    }
    out.push(fin);
    return out;
  }
  var seg = k.seg([['back', 'Backs off'], ['plain', 'Plain chain']], 'back', function (v) { backOff = v === 'back'; rebuild(); }, {
    name: 'Backs off / Plain chain',
    help: 'Switches between the chain in the code, where a handler tries one note fewer when the rest of the chain cannot finish, and a plain greedy chain that never looks back. On the example (₹600 from one ₹500 and three ₹200) the plain chain gets stuck.'
  });
  var sl = k.slider({ label: 'Amount', min: 100, max: 5000, step: 100, value: amount, fmt: function (v) { return p21Rs(v); }, on: function (v) { amount = v; rebuild(); },
    help: 'Sets the amount the customer asked for, in steps of ₹100. The replay restarts: watch which handlers take notes and what each passes on.' });
  k.explain('Tap a handler', 'Changes how many notes are in that cassette: 0, 1, 2, 3, 4, 5, 10, then 0 again. Empty the ₹100 cassette to see why the chain must back off, or leave only ₹500 notes and ask for ₹300 to see "cannot dispense".', null);
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sl));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1500, draw: function (f) { draw(f); } });
  body.appendChild(k.legend([['active', 'handler working now'], ['done', 'took notes'], ['bad', 'cannot finish'], ['dim', 'took none']]));
  function rebuild() { player.set(frames()); }
  rebuild();
});

/* ================= the ATM itself ================= */
DSA.viz('p21-sim', function (body, k) {
  var NOTES = [500, 200, 100], CASS0 = [20, 10, 0], LIMIT = 10000, CAP = 10000;
  var b, a;
  function fresh() {
    b = { balance: 14000, held: 0, used: 0, wrong: 0, blocked: false, journal: '(empty)', seq: 0 };
    a = { cass: CASS0.slice(), card: 'with the customer', cashOut: 0 };
  }
  fresh();
  function legalGuard(want) { return function (x) { return !!x && x.res === want; }; }
  var sm = k.stateMachine({
    label: 'ATM states',
    states: [
      { id: 'oos', name: 'OutOfService', x: 92, y: -95 },
      { id: 'idle', name: 'Idle', x: 92, y: 60, initial: true },
      { id: 'card', name: 'CardInserted', x: 325, y: 60 },
      { id: 'pin', name: 'PinVerified', x: 325, y: 290 },
      { id: 'txn', name: 'WithdrawSelected', x: 325, y: 470 },
      { id: 'disp', name: 'Dispensing', x: 92, y: 470 }
    ],
    transitions: [
      { from: 'idle', to: 'card', event: 'insert' },
      { from: 'card', to: 'card', event: 'pin', guard: legalGuard('wrong'), guardText: 'wrong', side: 'top' },
      { from: 'card', to: 'pin', event: 'pin', guard: legalGuard('ok'), guardText: 'right' },
      { from: 'card', to: 'idle', event: 'pin', guard: legalGuard('blocked'), guardText: '3rd wrong' },
      { from: 'card', to: 'idle', event: 'cancel' },
      { from: 'pin', to: 'pin', event: 'balance', side: 'left' },
      { from: 'pin', to: 'txn', event: 'withdraw' },
      { from: 'pin', to: 'idle', event: 'cancel' },
      { from: 'txn', to: 'pin', event: 'cancel' },
      { from: 'txn', to: 'txn', event: 'amount', guard: function (x) { return !!x && !x.ok; }, guardText: 'refused', side: 'bottom' },
      { from: 'txn', to: 'disp', event: 'amount', guard: function (x) { return !!x && x.ok; }, guardText: 'paid' },
      { from: 'disp', to: 'idle', event: 'take cash' },
      { from: 'idle', to: 'oos', event: 'service' },
      { from: 'oos', to: 'idle', event: 'restore' }
    ]
  });
  var vars = k.vars(), note = p21Note(k);
  function cur() { return sm.current(); }
  function nm() { return sm.name(cur()); }
  var LBL = { insert: 'Insert card', pin: 'Right or wrong PIN', cancel: 'Cancel', balance: 'Balance', withdraw: 'Withdraw', amount: 'an amount', 'take cash': 'Take cash', service: 'Service', restore: 'Load cash and restore' };
  function legal() { return ' Allowed now: ' + sm.legal().map(function (e) { return LBL[e]; }).join(', ') + '.'; }
  function cassText() { return NOTES.map(function (n, i) { return '₹' + n + '×' + a.cass[i]; }).join(' '); }
  function upd() {
    vars.set({
      state: nm(),
      card: a.card,
      'wrong PINs (bank)': b.blocked ? 'card blocked' : b.wrong + ' of 3',
      balance: p21Rs(b.balance),
      'used today': p21Rs(b.used) + ' of ' + p21Rs(LIMIT),
      notes: cassText(),
      journal: b.journal
    });
    svcBtn.textContent = cur() === 'oos' ? 'Load cash, restore' : 'Service';
  }
  function refused(ev) {
    var from = nm();
    sm.fire(ev);
    upd();
    note.say('<b>Refused.</b> There is no "' + ev + '" arrow from ' + from + ', so the ATM says why and stays where it is.' + legal());
  }
  function insert() {
    if (a.card === 'kept by the ATM') { note.say('<b>No card.</b> The card is in the ATM\'s capture bin after three wrong PINs, and the bank has blocked it. Press Reset to start over with a new card.'); return; }
    if (cur() !== 'idle') { refused('insert'); return; }
    sm.fire('insert'); a.card = 'in the slot'; a.cashOut = 0; upd();
    note.say('<b>Card in.</b> Idle → <b>CardInserted</b>. The state now carries the card number for this session.' + legal());
  }
  function pin(right) {
    if (cur() !== 'card') { refused('pin'); return; }
    var res;
    if (b.blocked) res = 'blocked';
    else if (right) { b.wrong = 0; res = 'ok'; }
    else { b.wrong++; if (b.wrong >= 3) { b.blocked = true; res = 'blocked'; } else res = 'wrong'; }
    sm.fire('pin', { res: res });
    if (res === 'ok') { upd(); note.say('<b>PIN accepted by the bank.</b> The PIN pad sent a scrambled PIN block; the bank matched it and reset the wrong-try counter to 0. CardInserted → <b>PinVerified</b>.' + legal()); return; }
    if (res === 'wrong') { upd(); note.say('<b>Wrong PIN.</b> The bank counted it: ' + b.wrong + ' of 3, so ' + (3 - b.wrong) + ' ' + (3 - b.wrong === 1 ? 'try' : 'tries') + ' left. The guard [wrong] keeps the ATM in CardInserted. The counter is on the card at the bank, not in this ATM.' + legal()); return; }
    a.card = 'kept by the ATM'; b.journal = 'CARD_RETAINED';
    upd();
    note.say('<b>Third wrong PIN: card blocked.</b> The bank marked the card blocked; the ATM moved it into its capture bin, wrote CARD_RETAINED to the journal and went back to <b>Idle</b>. Any ATM will now refuse this card.');
  }
  function cancel() {
    var from = cur();
    if (from !== 'card' && from !== 'pin' && from !== 'txn') { refused('cancel'); return; }
    sm.fire('cancel');
    if (from === 'txn') { upd(); note.say('<b>Back to the menu.</b> Cancel in WithdrawSelected goes back to <b>PinVerified</b>; the card stays in.' + legal()); return; }
    a.card = 'returned'; upd();
    note.say('<b>Cancelled.</b> ' + sm.name(from) + ' → <b>Idle</b> and the card comes back. No money was involved, so there is nothing to undo.');
  }
  function balance() {
    if (cur() !== 'pin') { refused('balance'); return; }
    sm.fire('balance'); upd();
    note.say('<b>Available: ' + p21Rs(b.balance - b.held) + '.</b> The ATM asked the bank; it keeps no balances of its own. The state stays PinVerified.' + legal());
  }
  function withdraw() {
    if (cur() !== 'pin') { refused('withdraw'); return; }
    sm.fire('withdraw'); upd();
    note.say('<b>Withdraw.</b> PinVerified → <b>WithdrawSelected</b>. Pick an amount.' + legal());
  }
  function amount(x) {
    if (cur() !== 'txn') { refused('amount'); return; }
    var plan = p21Plan(x, NOTES, a.cass, true, 1).used;
    if (x > CAP) { sm.fire('amount', { ok: false }); upd(); note.say('<b>Refused by the ATM.</b> The cap is ' + p21Rs(CAP) + ' per withdrawal.' + legal()); return; }
    if (!plan) {
      sm.fire('amount', { ok: false }); upd();
      note.say('<b>Refused by the ATM: it cannot pay ' + p21Rs(x) + ' with its notes</b> (' + cassText() + '). The dispenser checked before anything else, so the bank was never asked and nothing needs undoing. The state stays WithdrawSelected: try another amount.' + legal());
      return;
    }
    b.seq++;
    var id = 'T' + b.seq;
    var why = x > b.balance - b.held ? 'insufficient funds' : b.used + x > LIMIT ? 'daily limit ' + p21Rs(LIMIT) + ': ' + p21Rs(LIMIT - b.used) + ' left today' : null;
    if (why) {
      b.journal = id + ' REFUSED';
      sm.fire('amount', { ok: false }); upd();
      note.say('<b>Refused by the bank: ' + why + '.</b> The notes could pay it, so the ATM wrote ' + id + ' STARTED and asked for a hold; the bank checked under the account\'s lock and said no. No hold was placed. The state stays WithdrawSelected.' + legal());
      return;
    }
    b.used += x; b.balance -= x;
    plan.forEach(function (c, i) { a.cass[i] -= c || 0; });
    a.cashOut = x; b.journal = id + ' CONFIRMED';
    sm.fire('amount', { ok: true }); upd();
    var parts = plan.map(function (c, i) { return c ? '₹' + NOTES[i] + ' × ' + c : null; }).filter(Boolean).join(' + ');
    note.say('<b>' + p21Rs(x) + ' paid as ' + parts + '.</b> Plan, hold ' + id + ', dispense, confirm: the journal went STARTED, HELD, DISPENSING, DISPENSED, CONFIRMED. WithdrawSelected → <b>Dispensing</b>. Take the cash.' + legal());
  }
  function take() {
    if (cur() !== 'disp') { refused('take cash'); return; }
    sm.fire('take cash'); a.card = 'returned'; upd();
    note.say('<b>Cash and card taken.</b> Dispensing → <b>Idle</b>. The card number left with the state object, so the next customer starts clean.');
  }
  function service() {
    if (cur() === 'oos') {
      a.cass = [20, 10, 10];
      sm.fire('restore'); upd();
      note.say('<b>Cash loaded, back in service.</b> The operator loaded full cassettes, including ₹100 notes, and counted what was left for reconciliation. OutOfService → <b>Idle</b>.' + legal());
      return;
    }
    if (cur() !== 'idle') { refused('service'); return; }
    sm.fire('service'); upd();
    note.say('<b>Out of service.</b> Idle → <b>OutOfService</b>. Cards are refused while the operator works. Only an Idle ATM can be taken out of service, so no customer is cut off mid-session.' + legal());
  }
  var rowA = k.tools(), rowB = k.tools(), rowC = k.tools(), rowD = k.tools();
  rowA.appendChild(k.button('Insert card', insert));
  rowA.appendChild(k.button('Right PIN', function () { pin(true); }));
  rowA.appendChild(k.button('Wrong PIN', function () { pin(false); }));
  rowA.appendChild(k.button('Cancel', cancel));
  rowB.appendChild(k.button('Balance', balance));
  rowB.appendChild(k.button('Withdraw', withdraw));
  [300, 2500, 5000, 9000].forEach(function (x) { rowC.appendChild(k.button(p21Rs(x), function () { amount(x); })); });
  rowD.appendChild(k.button('Take cash', take));
  var svcBtn = k.button('Service', service);
  rowD.appendChild(svcBtn);
  rowD.appendChild(k.button('Reset', function () { fresh(); sm.reset(); upd(); note.say(START); }));
  k.explain('Insert card / Right PIN / Wrong PIN / Cancel', 'The customer\'s session. Right PIN is 1234; Wrong PIN types something else. The bank counts wrong tries, and the third one blocks the card and the ATM keeps it. Cancel returns the card, or goes back to the menu from WithdrawSelected.', rowA);
  k.explain('Balance / Withdraw', 'The menu, allowed only in PinVerified. Balance asks the bank and stays; Withdraw moves to WithdrawSelected.', rowB);
  k.explain('₹300 / ₹2,500 / ₹5,000 / ₹9,000', 'An amount, allowed only in WithdrawSelected. The ATM first checks its notes (₹300 fails: the ₹100 cassette is empty), then the bank checks balance and the ₹10,000 daily limit (₹2,500 then ₹9,000 fails).', rowC);
  k.explain('Take cash / Service', 'Take cash ends a withdrawal and returns the card. Service takes an Idle ATM out of service; pressed again it loads cash (₹100 notes too) and restores it. Reset starts over with a new card.', rowD);
  var START = 'The ATM is <b>Idle</b>. Things to try: withdraw ₹2,500 and take the cash; then try ₹9,000 (daily limit) and ₹300 (no ₹100 notes); press Withdraw before the PIN; enter three wrong PINs.';
  body.appendChild(k.h('div', { class: 'p21-sub', text: 'Card and PIN' }));
  body.appendChild(rowA);
  body.appendChild(k.h('div', { class: 'p21-sub', text: 'Menu and amount' }));
  body.appendChild(rowB);
  body.appendChild(rowC);
  body.appendChild(rowD);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused']]));
  upd();
  note.say(START);
});

/* ================= the race at the bank ================= */
DSA.viz('p21-race', function (body, k) {
  var ACT = [{ id: 'a', name: 'ATM A' }, { id: 'bk', name: 'Bank (account)', short: 'Bank' }, { id: 'b', name: 'ATM B' }];
  function m(from, to, text, kind, note, ch) { return { from: from, to: to, text: text, kind: kind, note: note, ch: ch || {} }; }
  var RUNS = {
    none: [
      m('a', 'bk', 'hold(A1, 2,000)', 'call', 'A customer at ATM A asks for ₹2,000. The account has ₹3,000. There is no lock on the account.'),
      m('bk', 'bk', 'A: 3,000 ≥ 2,000 ✓', 'self', 'Thread A reads available = ₹3,000 − ₹0 held. Enough.'),
      m('b', 'bk', 'hold(B1, 2,000)', 'call', 'At the same moment, the second card on this joint account asks ATM B for ₹2,000.'),
      m('bk', 'bk', 'B: 3,000 ≥ 2,000 ✓', 'self', 'Thread B reads available too. Thread A has not written its hold yet, so B also sees ₹3,000. Enough.'),
      m('bk', 'bk', 'A: held = 2,000', 'self', 'Thread A writes its hold.', { held: 2000 }),
      m('bk', 'a', 'held', 'return', 'ATM A starts dispensing.'),
      m('bk', 'bk', 'B: held = 4,000', 'self', 'Thread B writes its hold, on top of A\'s: ₹4,000 held against ₹3,000.', { held: 4000 }),
      m('bk', 'b', 'held', 'return', 'ATM B starts dispensing too. Both checks passed, but they read the same old value: a <b>check-then-act race</b>.'),
      m('a', 'bk', 'confirm(A1)', 'call', 'A\'s cash is out; confirm.', { bal: 1000, held: 2000 }),
      m('b', 'bk', 'confirm(B1)', 'call', 'B\'s cash is out; confirm. ₹4,000 left the account, which had ₹3,000.', { bal: -1000, held: 0 })
    ],
    lock: [
      m('a', 'bk', 'hold(A1, 2,000)', 'call', 'The same two requests, now with one lock per account.'),
      m('bk', 'bk', 'A: lock account', 'self', 'Thread A takes the account\'s lock before reading anything.'),
      m('b', 'bk', 'hold(B1, 2,000)', 'call', 'ATM B\'s request arrives.'),
      m('bk', 'bk', 'B: waits for lock', 'self', 'Thread B tries to take the same lock and waits. It has read nothing yet.'),
      m('bk', 'bk', 'A: 3,000 ≥ 2,000, hold', 'self', 'A checks and writes its hold while holding the lock: available is now ₹1,000.', { held: 2000 }),
      m('bk', 'a', 'held, unlock', 'return', 'A releases the lock. ATM A dispenses.'),
      m('bk', 'bk', 'B: 1,000 < 2,000', 'self', 'B gets the lock and reads available = ₹3,000 − ₹2,000 = ₹1,000. Not enough.'),
      m('bk', 'b', 'insufficient funds', 'return', 'ATM B refuses before dispensing anything. The customer can try ₹1,000.'),
      m('a', 'bk', 'confirm(A1)', 'call', 'A\'s cash is out; confirm, also under the lock.', { bal: 1000, held: 0 }),
      m('bk', 'a', 'debited', 'return', 'Balance ₹1,000. The account never went below zero. Withdrawals on <b>other</b> accounts never waited: the lock is per account.')
    ]
  };
  var holder = k.h('div'), seq, msgs, vars = k.vars();
  body.appendChild(k.tools(k.seg([['none', 'No lock'], ['lock', 'Account lock']], 'none', function (v) { load(v); }, {
    name: 'No lock / Account lock',
    help: 'Plays the same two withdrawals with and without a lock on the account. Without it both holds read ₹3,000 before either writes; with it the second waits, then sees ₹1,000 and is refused.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var s = { bal: 3000, held: 0 };
    for (var j = 0; j <= f.i; j++) Object.assign(s, msgs[j].ch);
    vars.set({ balance: (s.bal < 0 ? '−' : '') + p21Rs(Math.abs(s.bal)), 'on hold': p21Rs(s.held), available: (s.bal - s.held < 0 ? '−' : '') + p21Rs(Math.abs(s.bal - s.held)), 'overdrawn': s.bal < 0 || s.bal - s.held < 0 ? 'yes' : 'no' });
  } });
  function load(key) {
    msgs = RUNS[key];
    seq = k.sequence({ label: 'two withdrawals on one account', actors: ACT, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: key === 'none' ? 'One account with ₹3,000. Two ATMs each ask for ₹2,000 at the same moment. The bank handles each request on its own thread.' : 'The same two requests, each inside the account\'s lock (a ReentrantLock in Java, a threading.Lock in Python, SELECT … FOR UPDATE in a database).' }]
      .concat(msgs.map(function (mm, i) { return { i: i, note: mm.note }; })));
  }
  load('none');
});
