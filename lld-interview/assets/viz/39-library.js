/* Widgets for pages/39-library.html
   p39-classes   the class diagram of the design (k.classDiagram); tap a class for its job and its partners
   p39-search    the catalogue's index maps (custom HTML): type words, pick the field, see the rows read and kept
   p39-flows     three flows as sequence diagrams: borrow, return to the hold shelf, a hold that expires
   p39-desk      a live library desk (custom HTML): one title with two copies, three members, a clock moved
                 by buttons; borrow, return, reserve, renew, cancel, pay, with the real rules and example numbers
   p39-fines     the fine for a late return (custom SVG chart): days late, book or DVD, capped / no cap / amnesty
   p39-states    the copy lifecycle (k.stateMachine + k.stateButtons) with a "someone is waiting" switch
   p39-race      three races played step by step (custom HTML timeline): the last copy, a return against a walk-in,
                 one member at two desks; each without a lock and with one
   p39-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p39-style')) return;
  var st = document.createElement('style');
  st.id = 'p39-style';
  st.textContent =
    '.p39-grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}' +
    '@media (max-width:560px){.p39-grid2{grid-template-columns:1fr}}' +
    '.p39-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px;min-width:0}' +
    '.p39-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p39-list{list-style:none;margin:0 0 4px;padding:0}' +
    '.p39-list li{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13px}' +
    '.p39-list li b{font:700 12px var(--mono);min-width:3.6em}' +
    '.p39-list li em{margin-left:auto;font-style:normal;font:600 12px var(--mono);color:var(--text-soft)}' +
    '.p39-list li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p39-list li.s-done{border-left-color:var(--v-done)}' +
    '.p39-list li.s-frontier{border-left-color:var(--v-frontier);background:color-mix(in srgb,var(--v-frontier) 12%,var(--bg-card))}' +
    '.p39-list li.s-compare{border-left-color:var(--v-compare)}' +
    '.p39-list li.s-bad{border-left-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 8%,var(--bg-card))}' +
    '.p39-list li.s-bad em{color:var(--v-bad)}' +
    '.p39-list li.s-dim,.p39-list li.p39-future{opacity:.42}' +
    '.p39-chips{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 4px}' +
    '.p39-chips span{font:600 12.5px var(--mono);border:2px solid var(--border);border-radius:8px;padding:1px 7px}' +
    '.p39-chips span.s-active{border-color:var(--v-active)}' +
    '.p39-chips span.s-done{border-color:var(--v-done)}' +
    '.p39-chips span.s-bad{border-color:var(--v-bad);color:var(--v-bad)}' +
    '.p39-chips span.s-frontier{border-color:var(--v-frontier)}' +
    '.p39-chips span.s-dim{border-style:dashed;color:var(--text-soft)}' +
    '.p39-muted{color:var(--text-soft);font-size:12.5px;margin:2px 2px}' +
    '.p39-chart{display:block;width:100%;max-width:600px;margin:0 auto}' +
    '.p39-chart .p39-axis{stroke:var(--text-soft);stroke-width:1.5}' +
    '.p39-chart .p39-grid{stroke:var(--border);stroke-width:1}' +
    '.p39-chart .p39-t{font:500 13px var(--mono);fill:var(--text-soft)}' +
    '.p39-chart .p39-l{font:700 13px var(--mono);fill:var(--text)}' +
    '.p39-chart .p39-raw{fill:none;stroke:var(--text-soft);stroke-width:2;stroke-dasharray:6 5}' +
    '.p39-chart .p39-fine{fill:none;stroke:var(--v-active);stroke-width:3}' +
    '.p39-chart .p39-cap{stroke:var(--v-bad);stroke-width:1.5;stroke-dasharray:3 4}' +
    '.p39-chart .p39-dot{fill:var(--v-active);stroke:var(--bg-card);stroke-width:2}' +
    '.p39-chart .p39-cursor{stroke:var(--v-compare);stroke-width:1.5}';
  document.head.appendChild(st);
})();

function p39Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p39Rs(r) { return '₹' + Number(r).toLocaleString('en-IN'); }
function p39Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}

/* ================= class diagram ================= */
var P39_ROLE = {
  Service: ['LibraryService', 'The front door: <code>borrow</code>, <code>giveBack</code>, <code>renew</code>, <code>reserve</code>, <code>cancel</code>, <code>pay</code> and the daily <code>tick</code>. It finds the <b>Title</b> and the <b>Member</b>, takes their locks (title first), asks them to do their part, and after unlocking tells the <b>LibraryListener</b>s. It holds the clock, the example rules and the current <b>FinePolicy</b>.', ['Catalogue', 'Listener', 'Member']],
  Listener: ['LibraryListener', 'An <b>interface</b> (an observer): <code>on(event)</code>. Events: borrowed, hold ready, hold expired, due soon, overdue. A notification service implements it (page 32).', ['Service']],
  Catalogue: ['Catalogue', 'All <b>Title</b>s by ISBN, plus index maps from a title word, an author word or a subject to the set of ISBNs. A search is one map lookup per word.', ['Service', 'Title']],
  Title: ['Title', 'The catalogue entry: ISBN, name, authors, subjects and a media type (book, DVD, reference). It <b>composes</b> its <b>Copy</b> objects and its FIFO <b>Reservation</b> queue, and has <b>one lock</b> that guards both, so "who gets a free copy" is decided in one step.', ['Catalogue', 'Copy', 'Reservation']],
  Reservation: ['Reservation', 'One member\'s place in one title\'s line: Waiting, Ready (a copy is on the hold shelf, with a pickup deadline), Fulfilled, Expired or Cancelled. It refers to the member by id.', ['Title', 'Member']],
  Member: ['Member', 'The member aggregate (page 04): a <b>MemberType</b> (student 3 loans, staff 5), the open <b>Loan</b>s, the <b>Fine</b>s and the payments, and its own lock. <code>whyNotBorrow</code> checks the limit, what is owed (₹100 blocks), and overdue loans.', ['Service', 'Loan', 'Fine', 'Reservation']],
  Copy: ['Copy', 'One physical object: barcode, shelf, and a status that moves only along the table (Available, On loan, On hold shelf, In repair, Lost, Withdrawn). While on loan it knows its borrower; while on the hold shelf, its reservation.', ['Title', 'Loan']],
  Loan: ['Loan', 'One copy lent to one member: borrowed on, due date, renewals, returned on. <code>renew</code> holds the renewal rule; <code>overdue(today)</code> is worked out from dates, never stored. It points at its copy by barcode.', ['Member', 'Copy', 'Policy']],
  Policy: ['FinePolicy', 'An <b>interface</b> (a strategy): <code>fineFor(media, due, returned)</code>. <b>CappedDailyFine</b>: the media type\'s rate per day late, at most ₹200 per loan. <b>Amnesty</b>: always zero.', ['Loan', 'Fine']],
  Fine: ['Fine', 'A <b>record</b>, immutable: member, loan, amount, reason (late or lost), date. Made once, at return. What a member owes is the sum of fines minus the sum of payments.', ['Member', 'Policy']]
};
var P39_POS = {
  Listener: [95, 30], Service: [300, 30],
  Catalogue: [66, 140],
  Title: [66, 260], Reservation: [220, 260], Member: [374, 260],
  Copy: [66, 380], Loan: [385, 380],
  Policy: [80, 500], Fine: [232, 500],
  /* extension boxes, hidden until an extension shows one (never two at once) */
  Media: [190, 140], Licence: [190, 140], Branch: [190, 140], Transfer: [190, 140]
};
function p39Classes() {
  var P = P39_POS;
  return [
    p39Cls(P, 'Service', 'LibraryService', null, null, ['+ borrow(m, barcode)', '+ giveBack(barcode)', '+ tick()']),
    p39Cls(P, 'Listener', 'LibraryListener', 'interface', null, ['+ on(event)']),
    p39Cls(P, 'Catalogue', 'Catalogue', null, ['index by word'], ['+ search(field, q)']),
    p39Cls(P, 'Title', 'Title', null, ['isbn, media', 'queue, lock']),
    p39Cls(P, 'Reservation', 'Reservation', null, ['member, status', 'pickupBy']),
    p39Cls(P, 'Member', 'Member', null, ['type, loans', 'fines, lock'], ['+ whyNotBorrow()']),
    p39Cls(P, 'Copy', 'Copy', null, ['barcode, shelf', 'status'], ['+ move(to)']),
    p39Cls(P, 'Loan', 'Loan', null, ['barcode, due', 'renewals'], ['+ renew(...)']),
    p39Cls(P, 'Policy', 'FinePolicy', 'interface', null, ['+ fineFor(...)']),
    p39Cls(P, 'Fine', 'Fine', 'record', ['loanId, rupees', 'reason, on'])
  ];
}
function p39Rels() {
  return [
    { from: 'Service', to: 'Catalogue', type: 'association', directed: true },
    { from: 'Service', to: 'Listener', type: 'dependency' },
    { from: 'Service', to: 'Member', type: 'association', directed: true, toMult: '*' },
    { from: 'Catalogue', to: 'Title', type: 'association', directed: true, toMult: '*' },
    { from: 'Title', to: 'Copy', type: 'composition', toMult: '*' },
    { from: 'Title', to: 'Reservation', type: 'composition', toMult: '*' },
    { from: 'Reservation', to: 'Member', type: 'association', directed: true, label: 'id' },
    { from: 'Member', to: 'Loan', type: 'composition', toMult: '*' },
    { from: 'Loan', to: 'Copy', type: 'association', directed: true, label: 'barcode' },
    { from: 'Member', to: 'Fine', type: 'composition', toMult: '*' },
    { from: 'Loan', to: 'Policy', type: 'dependency' },
    { from: 'Policy', to: 'Fine', type: 'dependency' }
  ];
}

DSA.viz('p39-classes', function (body, k) {
  var note = p39Note(k);
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.');
  var cd = k.classDiagram({ label: 'library classes', classes: p39Classes(), relations: p39Rels(), maxBox: 200 });
  cd.el.setAttribute('data-help', '');
  cd.onClass(function (id) {
    var r = P39_ROLE[id], m = {};
    if (!r) return;
    Object.keys(P39_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Ten classes. On the left, a <b>Title</b> with its <b>Copy</b> objects and its line of <b>Reservation</b>s; on the right, a <b>Member</b> with its <b>Loan</b>s and <b>Fine</b>s. A loan points at a copy by barcode, and a reservation at a member by id. At the top, the <b>LibraryService</b> and the two things it talks to: the <b>Catalogue</b> and the listeners. Tap a class.');
});

/* ================= catalogue search ================= */
var P39_BOOKS = [
  { id: 'T1', name: 'The Hobbit', by: 'J. R. R. Tolkien', subj: ['fantasy', 'classics'] },
  { id: 'T2', name: 'The Lord of the Rings', by: 'J. R. R. Tolkien', subj: ['fantasy', 'classics'] },
  { id: 'T3', name: 'The Silmarillion', by: 'J. R. R. Tolkien', subj: ['fantasy'] },
  { id: 'T4', name: 'Dune', by: 'Frank Herbert', subj: ['science fiction', 'classics'] },
  { id: 'T5', name: 'Children of Dune', by: 'Frank Herbert', subj: ['science fiction'] },
  { id: 'T6', name: 'A Brief History of Time', by: 'Stephen Hawking', subj: ['physics'] },
  { id: 'T7', name: 'The Hound of the Baskervilles', by: 'Arthur Conan Doyle', subj: ['mystery', 'classics'] }
];
function p39Words(s) { return String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }

DSA.viz('p39-search', function (body, k) {
  var IDX = { title: {}, author: {}, subject: {} };
  function put(f, w, id) { (IDX[f][w] = IDX[f][w] || []).indexOf(id) < 0 && IDX[f][w].push(id); }
  P39_BOOKS.forEach(function (b) {
    p39Words(b.name).forEach(function (w) { put('title', w, b.id); });
    p39Words(b.by).forEach(function (w) { put('author', w, b.id); });
    b.subj.forEach(function (s) { put('subject', s, b.id); });
  });
  var field = 'title', query = 'the hobbit';
  var rowsEl = k.h('ol', { class: 'p39-list' }), outEl = k.h('ol', { class: 'p39-list' }), sizeEl = k.h('div', { class: 'p39-muted' }), note = p39Note(k);
  var inp = k.input({ label: 'Search for', value: query, width: 200, name: 'Search words',
    help: 'Type one or more words and press Enter. Each word is one lookup in the index map for the chosen field; a title is kept only if it is found under every word. Try <code>the</code>, then <code>the hobbit</code>, then <code>tolkien</code> with Author.',
    on: function (v) { query = v; draw(); } });
  var seg = k.seg([['title', 'Title words'], ['author', 'Author'], ['subject', 'Subject']], field, function (v) { field = v; draw(); }, {
    name: 'Field',
    help: 'Picks which index map is read: words of the title, words of the author\'s name, or a whole subject (such as <code>science fiction</code>). Each field has its own map, built when a title is added.'
  });
  function byId(id) { return P39_BOOKS.filter(function (b) { return b.id === id; })[0]; }
  function draw() {
    var ws = field === 'subject' ? [String(query).toLowerCase().trim()].filter(Boolean) : p39Words(query);
    rowsEl.textContent = ''; outEl.textContent = '';
    sizeEl.textContent = 'The ' + (field === 'title' ? 'title-word' : field) + ' map has ' + Object.keys(IDX[field]).length + ' keys for ' + P39_BOOKS.length + ' titles.';
    if (!ws.length) { inp.bad(true); note.say('Type at least one word.'); return; }
    inp.bad(false);
    var hits = null;
    ws.forEach(function (w) {
      var ids = IDX[field][w] || [];
      hits = hits == null ? ids.slice() : hits.filter(function (x) { return ids.indexOf(x) >= 0; });
      rowsEl.appendChild(k.h('li', { class: ids.length ? 's-compare' : 's-bad' }, k.h('b', { text: '"' + w + '"' }), k.h('span', { text: ids.length ? '→ ' + ids.join(', ') : '→ no row' })));
    });
    if (!hits.length) outEl.appendChild(k.h('li', { class: 's-bad' }, k.h('span', { text: 'No title is in every row.' })));
    hits.forEach(function (id) { var b = byId(id); outEl.appendChild(k.h('li', { class: 's-done' }, k.h('b', { text: id }), k.h('span', { text: b.name }), k.h('em', { text: b.by }))); });
    note.say(ws.length + ' lookup' + (ws.length > 1 ? 's' : '') + ' in the ' + (field === 'title' ? 'title-word' : field) + ' map' +
      (ws.length > 1 ? ', then keep only the titles found under <b>every</b> word (an intersection)' : '') + ': ' +
      (hits.length ? '<b>' + hits.length + '</b> title' + (hits.length > 1 ? 's' : '') + ' found.' : 'nothing found.') +
      ' The search never reads the ' + P39_BOOKS.length + ' titles themselves; with two million titles it would still read only these rows.' +
      (field === 'title' && ws.indexOf('the') >= 0 && ws.length === 1 ? ' A common word such as "the" has a long row; real search engines often skip such words or rank by rarer ones.' : ''));
  }
  body.appendChild(k.tools(inp, seg));
  body.appendChild(k.stage(k.h('div', { class: 'p39-grid2' },
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'Index rows read' }), rowsEl, sizeEl),
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'Kept: in every row' }), outEl))));
  body.appendChild(note);
  draw();
});

/* ================= key flows ================= */
DSA.viz('p39-flows', function (body, k) {
  var A = { id: 'a', name: 'Asha', short: 'Asha' }, B = { id: 'b', name: 'Ben', short: 'Ben' },
    S = { id: 's', name: 'LibraryService', short: 'Service' }, T = { id: 't', name: 'Title (Hobbit)', short: 'Title' },
    M = { id: 'm', name: 'Member (Asha)', short: 'Member' }, MB = { id: 'm', name: 'Member (Ben)', short: 'Member' },
    N = { id: 'n', name: 'Notifier', short: 'Notify' }, J = { id: 'j', name: 'Daily job', short: 'Job' };
  var FLOWS = {
    borrow: { actors: [A, S, T, M], intro: 'Asha (a student, limit 3) brings copy C-17 of The Hobbit to the desk on 2 March. Every number is an example.', msgs: [
      { from: 'a', to: 's', text: 'borrow C-17', note: 'The desk scans Asha\'s card and the barcode: <code>borrow("M-1", "C-17")</code>.' },
      { from: 's', to: 't', text: 'lock()', note: 'The service takes <b>The Hobbit\'s lock</b> first. A return or a reservation of The Hobbit at another desk now waits; desks serving other titles do not.' },
      { from: 's', to: 'm', text: 'lock()', note: 'Then <b>Asha\'s lock</b>, always in this order (title, then member), so two threads can never wait for each other in a circle.' },
      { from: 's', to: 't', text: 'C-17 free?', note: 'The copy\'s status is Available. (On the hold shelf for Asha would also do; for anyone else, refused.)' },
      { from: 's', to: 'm', text: 'whyNotBorrow()', note: 'Asha\'s own rules, on the Member object: 0 of 3 loans, owes ₹0, nothing overdue. The answer is null: she may borrow.' },
      { from: 'm', to: 's', text: 'ok', kind: 'return', note: 'The member passes. Nothing has been changed yet, so a refusal here would leave no trace.' },
      { from: 's', to: 't', text: 'C-17 → ON_LOAN', note: 'The copy moves Available → On loan, a move the table allows, and records its borrower.' },
      { from: 's', to: 'm', text: 'add loan', note: 'A new <b>Loan</b>: borrowed 2 March, due 16 March (14 days for a book).' },
      { from: 's', to: 's', text: 'unlock both', kind: 'self', note: 'Both locks are released, member first, then title. Only now would any listener be told.' },
      { from: 's', to: 'a', text: 'due 16 Mar', kind: 'return', note: 'Asha gets her answer and a receipt with the due date.' }
    ] },
    ret: { actors: [B, S, T, MB, N], intro: 'Ben returns copy C-18 of The Hobbit on 12 March, on time. Chen is first in the line for this title.', msgs: [
      { from: 'b', to: 's', text: 'return C-18', note: 'Ben drops C-18 at the desk: <code>giveBack("C-18", false)</code>.' },
      { from: 's', to: 't', text: 'lock()', note: 'The Hobbit\'s lock first. From now until the unlock, no other desk can lend, reserve or shelve a copy of The Hobbit.' },
      { from: 's', to: 'm', text: 'close loan', note: 'Under Ben\'s lock: the loan gets its return date. 12 March is before the due date, so the fine policy returns ₹0 and no Fine record is made.' },
      { from: 'm', to: 's', text: 'fine ₹0', kind: 'return', note: 'Ben\'s part is done; his lock is released.' },
      { from: 's', to: 't', text: 'shelve C-18', note: 'Still under the title\'s lock: who gets this copy? The line is not empty: Chen is first.' },
      { from: 't', to: 't', text: 'hold for Chen', kind: 'self', note: 'C-18 moves On loan → <b>On hold shelf</b>, held for Chen, pickup by 15 March (3 days). Chen\'s reservation is now Ready. A walk-in at the next desk cannot take it.' },
      { from: 's', to: 't', text: 'unlock()', note: 'The return and the decision were one step, so nobody could take the copy in between.' },
      { from: 's', to: 'n', text: 'HOLD_READY chen', kind: 'async', note: 'After the unlock, the event goes to the listeners. A slow email never holds the title\'s lock.' },
      { from: 's', to: 'b', text: 'on time', kind: 'return', note: 'Ben\'s receipt: returned on time. The desk screen tells the librarian to put C-18 on the hold shelf.' }
    ] },
    expire: { actors: [J, S, T, N], intro: 'C-18 has been on the hold shelf for Chen since 12 March, pickup by 15 March. Dev is next in line. It is now 16 March.', msgs: [
      { from: 'j', to: 's', text: 'tick() 16 Mar', note: 'The daily job runs. It reads the date from the clock, so a test can run it for any day.' },
      { from: 's', to: 't', text: 'lock()', note: 'Title by title, it takes each title\'s lock in turn, never two at once.' },
      { from: 's', to: 't', text: 'C-18 past 15 Mar?', note: '16 March is after the pickup deadline, 15 March. (On the 15th itself the hold would still be valid.)' },
      { from: 't', to: 't', text: 'Chen: EXPIRED', kind: 'self', note: 'Chen\'s reservation becomes Expired. She is not put back in the line; she can reserve again.' },
      { from: 't', to: 't', text: 'hold for Dev', kind: 'self', note: 'The same <code>shelveLocked</code> as a return: Dev is next, so C-18 stays On hold shelf (a move from the state to itself), now for Dev, pickup by 19 March.' },
      { from: 's', to: 't', text: 'unlock()', note: 'Done for The Hobbit; the job moves to the next title, then sends "due soon" and "overdue" notices.' },
      { from: 's', to: 'n', text: 'EXPIRED, READY', kind: 'async', note: 'After the unlock: "your hold expired" to Chen, "ready to collect" to Dev.' }
    ] }
  };
  var holder = k.h('div'), seq;
  body.appendChild(k.tools(k.seg([['borrow', 'Borrow'], ['ret', 'Return → hold'], ['expire', 'Hold expires']], 'borrow', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Borrow: the two locks, the member\'s rules and the new loan. Return → hold: the returned copy goes to the first member in line, in the same locked step. Hold expires: the daily job passes an uncollected copy to the next member.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1900, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'library flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('borrow');
});

/* ================= the desk simulation ================= */
DSA.viz('p39-desk', function (body, k) {
  var RATE = 5, CAP = 200, LOAN = 14, HOLD = 3, BLOCK = 100, MAXREN = 2, SOON = 2;
  var S;
  var NAMES = { asha: 'Asha', ben: 'Ben', chen: 'Chen' };
  function reset() {
    S = {
      day: 1, who: S ? S.who : 'asha', log: [],
      copies: [{ id: 'C-17', st: 'AVAILABLE', by: null, hold: null, pick: 0 }, { id: 'C-18', st: 'AVAILABLE', by: null, hold: null, pick: 0 }],
      queue: [],
      mem: {
        asha: { type: 'student', limit: 3, loans: [], fines: 0, paid: 0 },
        ben: { type: 'staff', limit: 5, loans: [], fines: 0, paid: 0 },
        chen: { type: 'student', limit: 3, loans: [], fines: 0, paid: 0 }
      }
    };
  }
  function owes(m) { return m.fines - m.paid; }
  function copy(id) { return S.copies.filter(function (c) { return c.id === id; })[0]; }
  function msg(to, text) { S.log.unshift({ day: S.day, to: to, text: text }); S.log = S.log.slice(0, 4); }
  function whyNot(m) {
    if (m.loans.length >= m.limit) return 'loan limit ' + m.limit + ' reached';
    if (owes(m) >= BLOCK) return 'fines of ' + p39Rs(owes(m)) + ' unpaid (blocked at ' + p39Rs(BLOCK) + ')';
    for (var i = 0; i < m.loans.length; i++) if (S.day > m.loans[i].due) return 'an overdue loan (' + m.loans[i].copy + ') must come back first';
    return null;
  }
  function shelve(c) {
    if (!S.queue.length) { c.st = 'AVAILABLE'; c.hold = null; return null; }
    var next = S.queue.shift();
    c.st = 'HOLD'; c.hold = next; c.pick = S.day + HOLD;
    msg(next, 'The Hobbit (' + c.id + ') is ready; pick up by day ' + c.pick);
    return next;
  }
  function borrow(who) {
    var m = S.mem[who], name = NAMES[who];
    var mine = S.copies.filter(function (c) { return c.st === 'HOLD' && c.hold === who; })[0];
    var c = mine || S.copies.filter(function (c) { return c.st === 'AVAILABLE'; })[0];
    if (!c) {
      var held = S.copies.filter(function (x) { return x.st === 'HOLD'; })[0];
      return '<b>Refused.</b> No copy for ' + name + ': ' + (held ? held.id + ' is on the hold shelf for ' + NAMES[held.hold] + ', and the other is out. ' : 'both copies are out. ') + 'Reserve the title to join the line.';
    }
    if (mine && S.day > c.pick) return '<b>Refused.</b> ' + name + '\'s hold on ' + c.id + ' ended on day ' + c.pick + '. The daily job will pass it on; the date decides, not the job.';
    var why = whyNot(m);
    if (why) return '<b>Refused:</b> ' + why + '. The rule lives on the Member object, so the desk, the kiosk and the app all refuse the same way.';
    c.st = 'LOAN'; c.by = who; c.hold = null;
    m.loans.push({ copy: c.id, due: S.day + LOAN, ren: 0, sent: false });
    return '<b>' + name + ' borrows ' + c.id + '</b>' + (mine ? ' from the hold shelf (her reservation is fulfilled)' : '') + ', due day ' + (S.day + LOAN) + ' (14 days for a book). ' + name + ' has ' + m.loans.length + ' of ' + m.limit + ' loans.';
  }
  function giveBack(who) {
    var m = S.mem[who], name = NAMES[who];
    if (!m.loans.length) return '<b>Nothing to return:</b> ' + name + ' has no copy out.';
    var l = m.loans.shift(), c = copy(l.copy), late = Math.max(0, S.day - l.due), fine = Math.min(late * RATE, CAP);
    if (fine) m.fines += fine;
    c.by = null;
    var next = shelve(c);
    var f = late ? 'It is ' + late + ' day' + (late > 1 ? 's' : '') + ' late: ' + late + ' × ₹5 = ' + p39Rs(late * RATE) + (late * RATE > CAP ? ', capped at ' + p39Rs(CAP) : '') + ', recorded as a Fine. ' : 'It is on time: no fine. ';
    return '<b>' + name + ' returns ' + c.id + '.</b> ' + f + (next ? 'Someone is waiting, so in the same locked step ' + c.id + ' goes to the <b>hold shelf</b> for ' + NAMES[next] + ', pickup by day ' + c.pick + '. A walk-in cannot take it.' : 'Nobody is waiting, so it goes back on the open shelf.');
  }
  function reserve(who) {
    var name = NAMES[who];
    if (S.queue.indexOf(who) >= 0) return '<b>Refused:</b> ' + name + ' is already in the line.';
    if (S.copies.some(function (c) { return c.st === 'HOLD' && c.hold === who; })) return '<b>Refused:</b> a copy is already waiting for ' + name + '.';
    if (S.mem[who].loans.length) return '<b>Refused:</b> ' + name + ' already has a copy of this title.';
    S.queue.push(who);
    var free = S.copies.filter(function (c) { return c.st === 'AVAILABLE'; })[0];
    if (free) { shelve(free); return '<b>' + name + ' reserves The Hobbit.</b> ' + free.id + ' is on the open shelf, so it goes to the hold shelf for ' + name + ' at once, pickup by day ' + free.pick + '.'; }
    return '<b>' + name + ' reserves The Hobbit</b> and is number ' + S.queue.length + ' in the line. The reservation is for the <b>title</b>: whichever copy comes back first is ' + name + '\'s.';
  }
  function renew(who) {
    var m = S.mem[who], name = NAMES[who];
    if (!m.loans.length) return '<b>Nothing to renew:</b> ' + name + ' has no copy out.';
    var l = m.loans[0];
    if (S.day > l.due) return '<b>Refused:</b> ' + l.copy + ' is overdue (due day ' + l.due + '); return it first.';
    if (l.ren >= MAXREN) return '<b>Refused:</b> already renewed ' + l.ren + ' times (the limit).';
    if (S.queue.length) return '<b>Refused:</b> ' + NAMES[S.queue[0]] + ' is waiting for this title. The rule is in <code>Loan.renew</code>, so no way in can forget it.';
    l.ren++; l.due += LOAN;
    return '<b>Renewed.</b> ' + l.copy + ' is now due day ' + l.due + ' (renewal ' + l.ren + ' of ' + MAXREN + ').';
  }
  function cancel(who) {
    var name = NAMES[who], i = S.queue.indexOf(who);
    if (i >= 0) { S.queue.splice(i, 1); return '<b>' + name + ' cancels</b> and leaves the line. Nobody else moves except up.'; }
    var c = S.copies.filter(function (x) { return x.st === 'HOLD' && x.hold === who; })[0];
    if (!c) return '<b>Nothing to cancel:</b> ' + name + ' has no reservation.';
    c.hold = null;
    var next = shelve(c);
    return '<b>' + name + ' cancels</b> the ready hold on ' + c.id + '. ' + (next ? 'It passes to ' + NAMES[next] + ', pickup by day ' + c.pick + '.' : 'Nobody else is waiting, so it goes back on the open shelf.');
  }
  function pay(who) {
    var m = S.mem[who], name = NAMES[who], o = owes(m);
    if (o <= 0) return '<b>Nothing to pay:</b> ' + name + ' owes ₹0.';
    m.paid += o;
    return '<b>' + name + ' pays ' + p39Rs(o) + '.</b> The Fine records stay; a Payment record is added, so what is owed (fines minus payments) is now ₹0.';
  }
  function tickDay() {
    S.day++;
    var out = [];
    S.copies.forEach(function (c) {
      if (c.st === 'HOLD' && S.day > c.pick) {
        var gone = c.hold; msg(gone, 'Your hold on The Hobbit expired');
        c.hold = null;
        var next = shelve(c);
        out.push(NAMES[gone] + '\'s hold on ' + c.id + ' expired' + (next ? '; it passes to ' + NAMES[next] : '; it goes back on the open shelf'));
      }
    });
    Object.keys(S.mem).forEach(function (w) {
      S.mem[w].loans.forEach(function (l) {
        if (l.due - SOON === S.day) { msg(w, l.copy + ' is due on day ' + l.due); out.push(NAMES[w] + ' is told ' + l.copy + ' is due soon'); }
        if (S.day > l.due && !l.sent) { l.sent = true; msg(w, l.copy + ' is overdue'); out.push(NAMES[w] + '\'s ' + l.copy + ' is now overdue'); }
      });
    });
    return out;
  }
  function advance(n) {
    var all = [];
    for (var i = 0; i < n; i++) all = all.concat(tickDay());
    return '<b>Day ' + S.day + '.</b> ' + (all.length ? 'The daily job: ' + all.join('; ') + '.' : 'The daily job found nothing to do.') +
      ' Overdue is worked out from the due date and today; it is never a stored state.';
  }
  var copiesEl = k.h('ol', { class: 'p39-list' }), queueEl = k.h('ol', { class: 'p39-list' }), memEl = k.h('ol', { class: 'p39-list' }), logEl = k.h('ol', { class: 'p39-list' });
  var vars = k.vars(), note = p39Note(k);
  var ST = { AVAILABLE: ['On the shelf', 's-done'], LOAN: ['On loan', 's-active'], HOLD: ['On hold shelf', 's-frontier'] };
  function draw(say) {
    copiesEl.textContent = '';
    S.copies.forEach(function (c) {
      var m = ST[c.st], extra = '';
      if (c.st === 'LOAN') { var l = S.mem[c.by].loans.filter(function (x) { return x.copy === c.id; })[0]; extra = NAMES[c.by] + ', due day ' + l.due; }
      if (c.st === 'HOLD') extra = 'for ' + NAMES[c.hold] + ', until day ' + c.pick;
      copiesEl.appendChild(k.h('li', { class: m[1] + (c.st === 'LOAN' && S.day > S.mem[c.by].loans.filter(function (x) { return x.copy === c.id; })[0].due ? ' s-bad' : '') },
        k.h('b', { text: c.id }), k.h('span', { text: m[0] }), k.h('em', { text: extra })));
    });
    queueEl.textContent = '';
    if (!S.queue.length) queueEl.appendChild(k.h('li', { class: 's-dim' }, k.h('span', { text: 'nobody waiting' })));
    S.queue.forEach(function (w, i) { queueEl.appendChild(k.h('li', { class: 's-compare' }, k.h('b', { text: String(i + 1) }), k.h('span', { text: NAMES[w] }))); });
    memEl.textContent = '';
    Object.keys(S.mem).forEach(function (w) {
      var m = S.mem[w], why = whyNot(m), acc = 0;
      m.loans.forEach(function (l) { acc += Math.min(Math.max(0, S.day - l.due) * RATE, CAP); });
      memEl.appendChild(k.h('li', { class: (w === S.who ? 's-active' : '') + (why ? ' s-bad' : '') },
        k.h('b', { text: NAMES[w] }), k.h('span', { text: m.type + ', ' + m.loans.length + '/' + m.limit + ' out, owes ' + p39Rs(owes(m)) + (acc ? ' (+' + p39Rs(acc) + ' growing)' : '') }),
        k.h('em', { text: why ? 'blocked' : 'may borrow' })));
    });
    logEl.textContent = '';
    if (!S.log.length) logEl.appendChild(k.h('li', { class: 's-dim' }, k.h('span', { text: 'none yet' })));
    S.log.forEach(function (x) { logEl.appendChild(k.h('li', {}, k.h('b', { text: 'day ' + x.day }), k.h('span', { text: NAMES[x.to] + ': ' + x.text }))); });
    vars.set({ today: 'day ' + S.day, desk: NAMES[S.who] });
    if (say) note.say(say);
  }
  function act(fn) { return function () { draw(fn(S.who)); }; }
  reset();
  var whoSeg = k.seg([['asha', 'Asha (student)'], ['ben', 'Ben (staff)'], ['chen', 'Chen (student)']], S.who, function (v) { S.who = v; draw('At the desk: <b>' + NAMES[v] + '</b>. The buttons now act for ' + NAMES[v] + '.'); }, {
    name: 'Member at the desk',
    help: 'Picks who the action buttons act for. Asha and Chen are students (3 loans at most), Ben is staff (5). The member\'s row is outlined in the list.'
  });
  var acts = k.tools(
    k.button('Borrow', act(borrow)), k.button('Return', act(giveBack)), k.button('Reserve', act(reserve)),
    k.button('Renew', act(renew)), k.button('Cancel hold', act(cancel)), k.button('Pay fines', act(pay)));
  k.explain('Action buttons', 'Each button runs one use case for the member at the desk, with the page\'s example rules: 14-day loans, 2 renewals, refused if someone is waiting; ₹5 a day late, at most ₹200; blocked at ₹100 owed or any overdue loan; holds wait 3 days. A refusal changes nothing, and the caption says which rule refused.', acts);
  var clock = k.tools(
    k.button('+1 day', function () { draw(advance(1)); }), k.button('+7 days', function () { draw(advance(7)); }),
    k.button('Reset', function () { reset(); draw('A new day 1: both copies on the shelf, nobody waiting, nobody owes anything.'); }));
  k.explain('+1 day / +7 days', 'Moves the clock forward and runs the daily job once per day: it expires holds past their pickup day (the copy passes to the next member), and sends "due soon" 2 days before the due date and "overdue" once. The real code does the same with a test clock.', clock);
  body.appendChild(k.tools(whoSeg));
  body.appendChild(acts);
  body.appendChild(clock);
  body.appendChild(vars.el);
  body.appendChild(k.stage(k.h('div', { class: 'p39-grid2' },
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'The Hobbit: 2 copies' }), copiesEl, k.h('div', { class: 'p39-h', text: 'Line for this title (FIFO)' }), queueEl),
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'Members' }), memEl, k.h('div', { class: 'p39-h', text: 'Messages sent (newest first)' }), logEl))));
  body.appendChild(note);
  draw('Day 1. Two copies of The Hobbit on the shelf. Pick a member, then press an action. Try the hint above the widget.');
});

/* ================= fines ================= */
DSA.viz('p39-fines', function (body, k) {
  var days = 12, media = 'book', policy = 'cap';
  var RATE = { book: 5, dvd: 20 }, CAP = 200, MAXD = 40;
  var W = 440, H = 230, X0 = 52, X1 = 420, Y0 = 190, Y1 = 22;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'p39-chart', role: 'img', 'aria-label': 'fine against days late' });
  var vars = k.vars(), note = p39Note(k);
  function fine(d) { var raw = d * RATE[media]; return policy === 'none' ? raw : policy === 'amnesty' ? 0 : Math.min(raw, CAP); }
  function draw() {
    var ymax = media === 'book' ? 250 : 850, sx = function (d) { return X0 + d / MAXD * (X1 - X0); }, sy = function (v) { return Y0 - Math.min(v, ymax) / ymax * (Y0 - Y1); };
    svg.textContent = '';
    var step = media === 'book' ? 50 : 200;
    for (var v = 0; v <= ymax; v += step) {
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: sy(v), y2: sy(v), class: 'p39-grid' }));
      svg.appendChild(k.s('text', { x: X0 - 6, y: sy(v) + 4, 'text-anchor': 'end', class: 'p39-t', text: '₹' + v }));
    }
    for (var d = 0; d <= MAXD; d += 10) svg.appendChild(k.s('text', { x: sx(d), y: Y0 + 18, 'text-anchor': 'middle', class: 'p39-t', text: String(d) }));
    svg.appendChild(k.s('text', { x: X1, y: H - 2, 'text-anchor': 'end', class: 'p39-t', text: 'days late' }));
    svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, class: 'p39-axis' }));
    svg.appendChild(k.s('line', { x1: X0, x2: X0, y1: Y0, y2: Y1, class: 'p39-axis' }));
    if (policy === 'cap') {
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: sy(CAP), y2: sy(CAP), class: 'p39-cap' }));
      svg.appendChild(k.s('text', { x: X0 + 6, y: sy(CAP) - 6, class: 'p39-l', text: 'cap ₹200' }));
    }
    svg.appendChild(k.s('path', { d: 'M' + sx(0) + ',' + sy(0) + ' L' + sx(MAXD) + ',' + sy(MAXD * RATE[media]), class: 'p39-raw' }));
    var pts = [];
    for (var i = 0; i <= MAXD; i++) pts.push(sx(i) + ',' + sy(fine(i)));
    svg.appendChild(k.s('path', { d: 'M' + pts.join(' L'), class: 'p39-fine' }));
    svg.appendChild(k.s('line', { x1: sx(days), x2: sx(days), y1: Y0, y2: Y1, class: 'p39-cursor' }));
    svg.appendChild(k.s('circle', { cx: sx(days), cy: sy(fine(days)), r: 6, class: 'p39-dot' }));
    var raw = days * RATE[media], f = fine(days);
    vars.set({ 'days late': days, rate: p39Rs(RATE[media]) + '/day', 'days × rate': p39Rs(raw), fine: p39Rs(f) });
    var what = media === 'book' ? 'book' : 'DVD';
    if (policy === 'amnesty') note.say('<b>Amnesty:</b> the librarian swapped the <code>FinePolicy</code> for one that always returns ₹0. Nothing else in the design changed: same loans, same dates, same return code. ' + days + ' days late costs nothing this week.');
    else if (days === 0) note.say('Returned on or before the due date: 0 days late, so ₹0. <code>max(0, days)</code> makes an early return free, not a credit.');
    else if (policy === 'cap' && raw > CAP) note.say('A ' + what + ' ' + days + ' days late: ' + days + ' × ' + p39Rs(RATE[media]) + ' = ' + p39Rs(raw) + ', but the cap stops it at <b>' + p39Rs(CAP) + '</b>. Without a cap, a copy found after a year would owe far more than it costs; the dashed line shows that.');
    else if (policy === 'none') note.say('<b>No cap:</b> a ' + what + ' ' + days + ' days late costs ' + days + ' × ' + p39Rs(RATE[media]) + ' = <b>' + p39Rs(raw) + '</b>, and keeps growing for as long as the copy is out.');
    else note.say('A ' + what + ' ' + days + ' days late: ' + days + ' × ' + p39Rs(RATE[media]) + ' = <b>' + p39Rs(f) + '</b>. ' + (media === 'book' ? 'A book reaches the ₹200 cap after 40 days.' : 'A DVD reaches the cap after 10 days.') + ' The amount is fixed at return and stored as an immutable Fine.');
  }
  var sl = k.slider({ label: 'Days late', min: 0, max: MAXD, value: days, help: 'Sets how many days after the due date the copy comes back. The dot moves along the fine line; the chips show days × rate and the fine actually charged.', on: function (v) { days = v; draw(); } });
  var ms = k.seg([['book', 'Book (₹5/day)'], ['dvd', 'DVD (₹20/day)']], media, function (v) { media = v; draw(); }, {
    name: 'Book / DVD',
    help: 'Picks the media type, which carries the rate per day as data. A DVD costs four times as much per day, so it reaches the cap after 10 days instead of 40. The vertical scale changes with it.'
  });
  var ps = k.seg([['cap', 'Capped'], ['none', 'No cap'], ['amnesty', 'Amnesty']], policy, function (v) { policy = v; draw(); }, {
    name: 'Fine policy',
    help: 'Swaps the FinePolicy strategy. Capped: the rate per day, at most ₹200 per loan. No cap: the rate per day for ever. Amnesty: always ₹0. Only the formula changes; the rest of the library does not.'
  });
  body.appendChild(k.tools(sl));
  body.appendChild(k.tools(ms, ps));
  body.appendChild(vars.el);
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'fine charged'], ['dim', 'days × rate (dashed)'], ['bad', 'cap']]));
  body.appendChild(note);
  draw();
});

/* ================= the copy state machine ================= */
DSA.viz('p39-states', function (body, k) {
  var waiting = false;
  function nobody() { return !waiting; }
  function someone() { return waiting; }
  k.explain('Someone waiting?', 'Says whether a member is in the title\'s line. It decides where a returned copy goes (open shelf or hold shelf), and whether an expired hold passes to another member or the copy goes back on the shelf.');
  var sm = k.stateMachine({
    label: 'the life of one copy',
    states: [
      { id: 'avail', name: 'Available', x: 62, y: 270, initial: true },
      { id: 'loan', name: 'On loan', x: 378, y: 270 },
      { id: 'hold', name: 'Hold shelf', x: 220, y: 40 },
      { id: 'repair', name: 'In repair', x: 62, y: 430 },
      { id: 'lost', name: 'Lost', x: 270, y: 430 },
      { id: 'gone', name: 'Withdrawn', x: 160, y: 540, final: true }
    ],
    transitions: [
      { from: 'avail', to: 'loan', event: 'lend', note: 'A member who passes their own rules borrows it. Due in 14 days (a book).' },
      { from: 'loan', to: 'avail', event: 'return', guardText: 'nobody', guard: nobody, note: 'Nobody is waiting for the title, so the copy goes back on the open shelf.' },
      { from: 'loan', to: 'hold', event: 'return', guardText: 'waiting', guard: someone, note: 'Someone is waiting, so in the same locked step the copy goes to the hold shelf for the first member in line, with a pickup deadline.' },
      { from: 'hold', to: 'loan', event: 'lend', note: 'The member it is held for collects it, by the pickup deadline. Anyone else is refused: "on the hold shelf for another member".' },
      { from: 'hold', to: 'hold', event: 'expire', guardText: 'waiting', guard: someone, side: 'top', note: 'The pickup deadline passed and another member is waiting: the copy stays on the hold shelf, now for the next member, with a new deadline.' },
      { from: 'hold', to: 'avail', event: 'expire', guardText: 'nobody', guard: nobody, note: 'The pickup deadline passed and nobody else is waiting: back on the open shelf.' },
      { from: 'avail', to: 'hold', event: 'reserve', note: 'A member reserved the title while this copy was on the open shelf, so it is taken off the shelf and held for them.' },
      { from: 'avail', to: 'repair', event: 'damaged', note: 'A librarian finds damage on the shelf.' },
      { from: 'loan', to: 'repair', event: 'damaged', note: 'Returned damaged: checked in straight to repair, never to the shelf or the hold shelf.' },
      { from: 'repair', to: 'avail', event: 'repaired', note: 'Back from repair. The code then shelves it, so if someone is waiting it moves on to the hold shelf (the reserve arrow).' },
      { from: 'loan', to: 'lost', event: 'lost', note: 'The member reports it lost. The loan closes with a replacement fee (₹500 in the example).' },
      { from: 'lost', to: 'avail', event: 'found', note: 'It turned up. Back into stock, and shelved the same way as a repaired copy.' },
      { from: 'repair', to: 'gone', event: 'withdraw', note: 'Beyond repair: withdrawn from stock, a final state.' },
      { from: 'lost', to: 'gone', event: 'withdraw', note: 'Never found: written off, a final state.' }
    ]
  });
  var ws = k.seg([['no', 'Nobody waiting'], ['yes', 'Someone waiting']], 'no', function (v) { waiting = v === 'yes'; });
  ws.setAttribute('data-help', '');
  var ctl = k.stateButtons(sm, ['lend', 'return', 'reserve', 'expire', 'damaged', 'repaired', 'lost', 'found', 'withdraw'], {
    name: 'Event buttons',
    help: 'Each button sends that event to the copy. If the current state has an arrow for it (and its guard passes), the copy moves; if not, the state flashes red and the caption says the move was refused. Reset starts with a new copy on the shelf.',
    say: function (res) {
      if (res.reset) return 'A new copy, <b>Available</b> on the open shelf. Lend it, then return it. Switch "Someone waiting" before the return to see the other arrow.';
      if (!res.ok && res.reason.indexOf('No "') === 0) return '<b>Refused.</b> ' + res.reason + '. The table <code>NEXT</code> has no such move, so <code>Copy.move</code> would throw; the service checks first and gives the member a reason instead.';
      return null;
    }
  });
  body.appendChild(k.tools(ws));
  body.appendChild(ctl.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(ctl.note);
});

/* ================= three races ================= */
DSA.viz('p39-race', function (body, k) {
  function C(s) { return JSON.parse(JSON.stringify(s)); }
  var SC = {
    lastNo: { title: 'Last copy', fix: false, intro: 'One copy of Dune, C-30, is on the shelf. Asha and Ben press "reserve for pickup" in the same second, on two threads, with no lock.', start: { c30: 'AVAILABLE', holdFor: [], told: [] }, steps: [
      ['Asha', 'reads C-30: AVAILABLE', function () {}],
      ['Ben', 'reads C-30: AVAILABLE', function () {}],
      ['Asha', 'C-30 → hold shelf for Asha', function (s) { s.c30 = 'ON_HOLD_SHELF'; s.holdFor.push('Asha'); s.told.push('Asha'); }],
      ['Ben', 'C-30 → hold shelf for Ben', function (s) { s.holdFor.push('Ben'); s.told.push('Ben'); }],
      ['result', 'one copy, two "ready" messages', function () {}]
    ], notes: [
      'Asha\'s thread reads the copy\'s status: Available.',
      'Before Asha\'s thread writes, Ben\'s thread reads it too: still Available. Both threads now act on the same, soon stale, check.',
      'Asha\'s thread puts C-30 on the hold shelf for Asha and queues "ready to collect" for her.',
      'Ben\'s thread does the same for Ben. It overwrites the holder, but Asha was already told.',
      '<b>Broken.</b> One copy, and two members were told it is waiting for them. This is a check-then-act race; <code>main</code> reproduces it every time with a barrier between the check and the write.'
    ] },
    lastLock: { title: 'Last copy + lock', fix: true, intro: 'The same two requests. Now each reservation takes Dune\'s title lock before it reads, and holds it until it has written.', start: { c30: 'AVAILABLE', holdFor: [], told: [], lock: '–', wait: '–' }, steps: [
      ['Asha', 'takes Dune\'s lock', function (s) { s.lock = 'Asha'; }],
      ['Ben', 'waits for Dune\'s lock', function (s) { s.wait = 'Ben'; }],
      ['Asha', 'C-30 AVAILABLE → hold for Asha', function (s) { s.c30 = 'ON_HOLD_SHELF'; s.holdFor.push('Asha'); }],
      ['Asha', 'unlocks; "ready" to Asha', function (s) { s.lock = 'Ben'; s.wait = '–'; s.told.push('Asha'); }],
      ['Ben', 'no copy free → joins line #1', function (s) { s.line = 'Ben'; }],
      ['result', 'one hold, one place in line', function (s) { s.lock = '–'; }]
    ], notes: [
      'Asha\'s thread gets <b>Dune\'s lock</b> first. Each title has its own lock, so reservations of other titles do not wait.',
      'Ben\'s thread asks for the same lock and waits, a few microseconds.',
      'Under the lock, Asha\'s thread reads Available and puts C-30 on the hold shelf for her. Nobody can read the status in between.',
      'The lock is released; only then is "ready to collect" sent to Asha. Ben\'s thread gets the lock.',
      'Ben\'s thread reads the <b>new</b> status: no copy is free, so Ben joins the line as number 1.',
      '<b>Fixed.</b> Read, check and write are one step per title. Ben will get the next copy of Dune that comes back.'
    ] },
    retNo: { title: 'Return vs walk-in', fix: false, intro: 'Chen is first in line for The Hobbit. Ben returns C-18 at one desk while Dev, a walk-in, is at the next desk. "Set Available" and "check the line" are two steps, with no lock.', start: { c18: 'ON_LOAN', line: 'Chen', dev: '–', chen: 'waiting' }, steps: [
      ['return', 'C-18 → AVAILABLE', function (s) { s.c18 = 'AVAILABLE'; }],
      ['Dev', 'sees C-18 AVAILABLE, borrows it', function (s) { s.c18 = 'ON_LOAN (Dev)'; s.dev = 'C-18'; }],
      ['return', 'line has Chen; C-18 is not free', function () {}],
      ['result', 'Chen skipped', function (s) { s.chen = 'still waiting'; }]
    ], notes: [
      'The return thread closes Ben\'s loan and sets C-18 to Available, planning to check the line next.',
      'In that gap, Dev\'s desk reads C-18 as Available and lends it to him.',
      'The return thread now looks at the line: Chen is first, but C-18 is gone.',
      '<b>Broken.</b> Chen was first in line, and a walk-in took the copy. The other order breaks too: the return sees an empty line just before a new reservation joins it, and the member waits while a copy sits on the open shelf.'
    ] },
    retLock: { title: 'Return + lock', fix: true, intro: 'The same moment. Now the return, the walk-in\'s borrow and any reservation all take The Hobbit\'s lock first.', start: { c18: 'ON_LOAN', line: 'Chen', dev: '–', chen: 'waiting', lock: '–' }, steps: [
      ['return', 'takes The Hobbit\'s lock', function (s) { s.lock = 'return'; }],
      ['Dev', 'waits for the lock', function () {}],
      ['return', 'close loan; line has Chen → hold', function (s) { s.c18 = 'ON_HOLD_SHELF (Chen)'; s.line = 'empty'; s.chen = 'ready'; }],
      ['return', 'unlocks', function (s) { s.lock = 'Dev'; }],
      ['Dev', 'C-18 held for Chen → refused', function (s) { s.dev = 'refused'; s.lock = '–'; }],
      ['result', 'Chen gets her copy', function () {}]
    ], notes: [
      'The return takes <b>The Hobbit\'s lock</b>.',
      'Dev\'s borrow needs the same lock and waits.',
      'Under the lock the return closes the loan, sees Chen first in line, and moves C-18 straight from On loan to On hold shelf. There is no moment when it is Available.',
      'The lock is released; "ready to collect" goes to Chen.',
      'Dev\'s borrow runs, sees C-18 on the hold shelf for another member, and is refused with that reason.',
      '<b>Fixed.</b> "Return" and "who gets it" are one step. The real-thread test runs 4 returns, 6 reservations and a walk-in at once, 150 times, and checks that nobody waits while a copy is on the open shelf.'
    ] },
    memNo: { title: 'Two desks, one member', fix: false, intro: 'Asha, a student (limit 3), has 2 books out. She borrows Dune at the desk while her friend scans Emma for her at the kiosk. Two different titles, so two different title locks: they do not protect her limit.', start: { loans: 2, seen: '–' }, steps: [
      ['desk', 'Asha has 2 < 3 ✓', function (s) { s.seen = '2, 2'; }],
      ['kiosk', 'Asha has 2 < 3 ✓', function () {}],
      ['desk', 'adds Dune loan', function (s) { s.loans = 3; }],
      ['kiosk', 'adds Emma loan', function (s) { s.loans = 4; }],
      ['result', '4 loans, limit 3', function () {}]
    ], notes: [
      'The desk thread (holding Dune\'s lock) counts Asha\'s loans: 2, under the limit.',
      'The kiosk thread (holding Emma\'s lock) counts them too: still 2.',
      'The desk adds the Dune loan: 3.',
      'The kiosk adds the Emma loan: 4.',
      '<b>Broken.</b> The rule is about Asha, and no lock covered Asha. Title locks protect copies, not members.'
    ] },
    memLock: { title: 'Member lock + order', fix: true, intro: 'The same two scans. Each borrow takes its title\'s lock, then Asha\'s lock: always title first, member second.', start: { loans: 2, seen: '–', lock: '–' }, steps: [
      ['desk', 'Dune lock, then Asha lock', function (s) { s.lock = 'desk'; }],
      ['kiosk', 'Emma lock, waits for Asha', function () {}],
      ['desk', '2 < 3 ✓, adds Dune: 3', function (s) { s.loans = 3; }],
      ['desk', 'unlocks Asha, then Dune', function (s) { s.lock = 'kiosk'; }],
      ['kiosk', '3 < 3 ✗ refused', function (s) { s.lock = '–'; }],
      ['result', '3 loans: the limit holds', function () {}]
    ], notes: [
      'The desk thread takes Dune\'s lock, then <b>Asha\'s lock</b>.',
      'The kiosk thread takes Emma\'s lock (a different title), then waits for Asha\'s lock.',
      'The desk counts 2, adds the Dune loan: 3.',
      'The desk releases Asha\'s lock and Dune\'s.',
      'The kiosk gets Asha\'s lock and counts 3: "loan limit 3 reached". Nothing changes.',
      '<b>Fixed.</b> Because every method takes the title\'s lock before the member\'s, no thread can hold a member and wait for a title, so a deadlock circle cannot form. The test runs one student at 8 desks, 100 times: never more than 3 loans.'
    ] }
  };
  function build(key) {
    var c = SC[key], s = C(c.start), frames = [];
    frames.push({ i: -1, s: C(s), note: c.intro + ' Press Play, or step with the arrows.' });
    c.steps.forEach(function (st, i) { st[2](s); frames.push({ i: i, s: C(s), note: c.notes[i] }); });
    return frames;
  }
  var key = 'lastNo';
  var stateEl = k.h('div', { class: 'p39-chips' }), stepsEl = k.h('ol', { class: 'p39-list' });
  var grid = k.h('div', { class: 'p39-grid2' },
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'What each thread does, in order' }), stepsEl),
    k.h('div', { class: 'p39-box' }, k.h('div', { class: 'p39-h', text: 'Shared state' }), stateEl));
  function chip(label, val, st) { return k.h('span', { class: st ? 's-' + st : '', text: label + ': ' + val }); }
  function draw(f) {
    var s = f.s, c = SC[key], last = f.i === c.steps.length - 1, bad = last && !c.fix;
    stateEl.textContent = '';
    if ('c30' in s) {
      stateEl.appendChild(chip('C-30', s.c30, s.c30 === 'AVAILABLE' ? 'done' : 'frontier'));
      stateEl.appendChild(chip('held for', s.holdFor.length ? s.holdFor.join(' + ') : 'nobody', s.holdFor.length > 1 ? 'bad' : ''));
      stateEl.appendChild(chip('told "ready"', s.told.length ? s.told.join(', ') : 'nobody', s.told.length > 1 ? 'bad' : ''));
      if (s.line) stateEl.appendChild(chip('line', s.line, 'compare'));
    }
    if ('c18' in s) {
      stateEl.appendChild(chip('C-18', s.c18, /Dev/.test(s.c18) ? 'bad' : s.c18 === 'AVAILABLE' ? 'done' : 'frontier'));
      stateEl.appendChild(chip('line', s.line, ''));
      stateEl.appendChild(chip('Chen', s.chen, s.chen === 'still waiting' ? 'bad' : s.chen === 'ready' ? 'done' : ''));
      stateEl.appendChild(chip('Dev', s.dev, s.dev === 'C-18' ? 'bad' : ''));
    }
    if ('loans' in s) stateEl.appendChild(chip('Asha\'s loans', s.loans + ' of 3', s.loans > 3 ? 'bad' : s.loans === 3 ? 'done' : 'active'));
    if ('lock' in s) stateEl.appendChild(chip(key === 'memLock' ? 'Asha\'s lock' : 'title lock', s.lock, s.lock !== '–' ? 'active' : 'dim'));
    if ('wait' in s && s.wait !== '–') stateEl.appendChild(chip('waiting', s.wait, 'dim'));
    stepsEl.textContent = '';
    c.steps.forEach(function (st, i) {
      var cls = i > f.i ? 'p39-future' : i === f.i ? (st[0] === 'result' ? (bad ? 's-bad' : 's-done') : 's-active') : '';
      stepsEl.appendChild(k.h('li', { class: cls }, k.h('b', { text: st[0] }), k.h('span', { text: st[1] })));
    });
  }
  var opts = Object.keys(SC).map(function (x) { return [x, SC[x].title]; });
  body.appendChild(k.tools(k.seg(opts, key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Race',
    help: 'Picks one of three races, first without the fix and then with it. Last copy: two reservations for one copy. Return vs walk-in: a returned copy that someone in line should get. Two desks, one member: two loans that together break the member\'s limit. The steps replay in order and the shared-state chips turn red when an invariant breaks.'
  })));
  body.appendChild(k.stage(grid));
  var player = k.player({ frames: build(key), interval: 1800, draw: draw });
});

/* ================= extensions ================= */
DSA.viz('p39-ext', function (body, k) {
  var CORE = ['Service', 'Listener', 'Catalogue', 'Title', 'Reservation', 'Member', 'Copy', 'Loan', 'Policy', 'Fine'];
  var EXT = ['Media', 'Licence', 'Branch', 'Transfer'];
  var classes = p39Classes().concat([
    p39Cls(P39_POS, 'Media', 'MediaType', 'enum', ['BOOK, DVD, …', '+ AUDIOBOOK']),
    p39Cls(P39_POS, 'Licence', 'Licence', null, ['seats, inUse', 'expiresOn']),
    p39Cls(P39_POS, 'Branch', 'Branch', null, ['id, name']),
    p39Cls(P39_POS, 'Transfer', 'Transfer', null, ['copy, from, to', 'sent, received'])
  ]);
  var rels = p39Rels().concat([
    { from: 'Title', to: 'Media', type: 'association', directed: true },
    { from: 'Title', to: 'Licence', type: 'composition', toMult: '*' },
    { from: 'Copy', to: 'Branch', type: 'association', directed: true },
    { from: 'Reservation', to: 'Branch', type: 'association', directed: true },
    { from: 'Transfer', to: 'Copy', type: 'association', directed: true }
  ]);
  var cd = k.classDiagram({ label: 'library classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s design. Pick an extension to see which classes it touches.' },
    audio: { changed: ['Media'], added: [], say: '<b>Audiobooks.</b> One new constant in the <b>MediaType</b> enum, with its own loan days and rate per day. No class changes, because the kinds were kept as data. (MediaType is drawn only here; the other views fold it into Title.)' },
    ebook: { changed: ['Title', 'Service', 'Loan'], added: ['Licence'], say: '<b>E-books with licences.</b> A new <b>Licence</b> per title (seats, seats in use, expiry). Borrowing takes a free seat instead of a copy, and a loan ends by itself on its due date. The reservation line and the title\'s lock are unchanged: the race for the last seat is the race for the last copy.' },
    branch: { changed: ['Copy', 'Reservation', 'Title', 'Catalogue'], added: ['Branch'], say: '<b>Several branches.</b> A new <b>Branch</b>. A copy has a home branch and a current one; a reservation names a pickup branch; search shows copies per branch. Shelving needs a policy: strictly first in line, or first in line at this branch.' },
    transfer: { changed: ['Copy', 'Service'], added: ['Transfer'], say: '<b>Transfers between branches.</b> A new <b>Transfer</b> record (copy, from, to, sent, received) and a new copy state, In transit, between a return and the hold shelf at the other branch. The pickup deadline starts when the copy arrives.' },
    expiry: { changed: ['Member', 'Service'], added: [], say: '<b>Membership expiry.</b> <b>Member</b> gets an expiry date and <code>whyNotBorrow</code> one more check. The daily job sends "your membership ends in 30 days". Decide what an expired member may still do: return and pay, yes; reserve, no.' }
  };
  var note = p39Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['audio', 'Audiobooks'], ['ebook', 'E-books'], ['branch', 'Branches'], ['transfer', 'Transfers'], ['expiry', 'Expiry']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
