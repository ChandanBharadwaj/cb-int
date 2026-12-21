/* Widgets for pages/04-modelling-a-domain.html
   p04-nouns      the library requirement text: tap a word, pick entity / value object / service / method / not a class
   p04-crc        CRC cards, first draft (god class) vs jobs moved; the same cards as a class diagram
   p04-kinds      enum, sealed subtypes or strategy: three questions, a lit path, the shape and its code
   p04-rich       anaemic vs rich model: add the "no borrowing while overdue" rule, count edits, see who forgets
   p04-aggregate  go around the aggregate root (leaky vs guarded root); invariants and domain events
   p04-relations  the six UML relation kinds, each on library classes with the code it stands for
   p04-borrow     sequence diagram of "Asha borrows copy C-4" through the application service
   The rules shown here are the ones checked in code/04-modelling-a-domain/LibraryModel.java. */

(function () {
  if (document.getElementById('p04-style')) return;
  var st = document.createElement('style');
  st.id = 'p04-style';
  st.textContent =
    /* requirement text with tappable words */
    '.p04-text{margin:6px 0 0;padding:0 0 0 1.6em;font-size:.97rem;line-height:2.05}' +
    '.p04-text li{margin:0}' +
    '.p04-tok{font:inherit;color:var(--text);background:none;border:0;padding:0 2px;margin:0;cursor:pointer;border-radius:5px;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px;text-decoration-color:var(--accent)}' +
    '.p04-tok.v{text-decoration-style:dashed}' +
    '.p04-tok:hover{background:var(--bg-inset)}' +
    '.p04-tok.s-active,.p04-tok.s-done,.p04-tok.s-bad{background:var(--f);color:var(--i);text-decoration:none}' +
    '.p04-tok.s-done,.p04-tok.s-bad{opacity:.75}' +
    '.p04-bins{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px}' +
    '.p04-bin{border:1.5px solid var(--border);border-radius:10px;padding:6px 9px;background:var(--bg-card);min-height:62px}' +
    '.p04-bin h5{margin:0 0 5px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p04-chips{display:flex;flex-wrap:wrap;gap:4px}' +
    '.p04-chip{font:600 .8rem var(--sans);padding:2px 8px;border-radius:999px;border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-inset)) 18%,var(--bg-card));color:var(--text)}' +
    /* CRC cards */
    '.p04-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-top:10px;align-items:start}' +
    '.p04-card{border:1.5px solid var(--l,var(--border));border-radius:8px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));cursor:pointer;transition:border-color .25s,background .25s,opacity .25s;text-align:left;font:inherit;color:var(--text);padding:0;display:block;width:100%;align-self:start}' +
    '.p04-card.s-dim{opacity:.45}' +
    '.p04-card .nm{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:700 .92rem var(--mono);padding:6px 10px;border-bottom:1.5px solid var(--l,var(--border))}' +
    '.p04-card .rc{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}' +
    '.p04-card .rc > div{padding:5px 10px 7px;font-size:.84rem;line-height:1.4}' +
    '.p04-card .rc > div + div{border-left:1px dashed var(--border)}' +
    '.p04-card .rc b{display:block;font:700 .74rem var(--sans);text-transform:none;letter-spacing:0;color:var(--text-soft);margin-bottom:2px}' +
    '.p04-card ul{margin:0;padding-left:1.05em}' +
    '.p04-card li{margin:0}' +
    '.p04-tag{font:650 .7rem var(--sans);padding:1px 7px;border-radius:999px;background:var(--f,var(--bg-inset));color:var(--i,var(--text-soft))}' +
    /* decision path and result */
    '.p04-path{display:grid;gap:6px;margin-top:10px}' +
    '.p04-step{display:grid;grid-template-columns:1.6em minmax(0,1fr);gap:8px;align-items:start;border:1.5px solid var(--l,var(--border));border-radius:9px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));font-size:.9rem}' +
    '.p04-step.s-dim{opacity:.5}' +
    '.p04-step > span{font:700 .8rem var(--mono);color:var(--text-soft)}' +
    '.p04-res{margin-top:10px;border:2px solid var(--v-done);border-radius:10px;padding:8px 12px;background:color-mix(in srgb,var(--v-done) 10%,var(--bg-card))}' +
    '.p04-res h5{margin:0 0 4px;font:700 1rem var(--sans);color:var(--text)}' +
    '.p04-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:start;margin-top:10px}' +
    '@media (max-width:620px){.p04-grid{grid-template-columns:minmax(0,1fr)}}' +
    /* code-ish class cards (anaemic vs rich) */
    '.p04-cls{border:1.5px solid var(--l,var(--border));border-radius:9px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card))}' +
    '.p04-cls.s-dim{opacity:.55}' +
    '.p04-cls .nm{font:700 .86rem var(--mono);margin-bottom:3px}' +
    '.p04-ln{font:500 .8rem var(--mono);padding:2px 6px;margin:2px 0;border-radius:5px;border:1px solid transparent;overflow-wrap:anywhere;color:var(--text)}' +
    '.p04-ln.s-active,.p04-ln.s-bad,.p04-ln.s-done{border-color:var(--l);background:color-mix(in srgb,var(--f) 20%,transparent)}' +
    '.p04-ln.s-bad{font-style:italic}' +
    '.p04-tbl{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:6px;font-size:.88rem}' + '.p04-tbl th:first-child{width:34%}' +
    '.p04-tbl th,.p04-tbl td{border:1px solid var(--border);padding:4px 8px;text-align:left;vertical-align:top}' +
    '.p04-tbl td.s-bad{background:color-mix(in srgb,var(--v-bad) 18%,transparent)}' +
    '.p04-tbl td.s-done{background:color-mix(in srgb,var(--v-done) 16%,transparent)}' +
    /* aggregate boundary */
    '.p04-agg{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.4fr);gap:10px;margin-top:10px;align-items:start}' +
    '@media (max-width:620px){.p04-agg{grid-template-columns:minmax(0,1fr)}}' +
    '.p04-out{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-inset);font-size:.86rem}' +
    '.p04-out b{display:block;font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-bottom:4px}' +
    '.p04-bound{border:2.5px dashed var(--l,var(--accent));border-radius:14px;padding:8px 10px;position:relative;background:color-mix(in srgb,var(--f,var(--accent)) 6%,var(--bg-card))}' +
    '.p04-bound > .cap{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-bottom:6px}' +
    '.p04-root{border:2px solid var(--v-active);border-radius:9px;padding:5px 9px;background:color-mix(in srgb,var(--v-active) 12%,var(--bg-card));font:600 .85rem var(--mono);color:var(--text)}' +
    '.p04-loans{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '.p04-loan{font:600 .8rem var(--mono);padding:4px 8px;border-radius:7px;border:1.5px solid var(--border);background:var(--bg-card);color:var(--text)}' +
    '.p04-loan.s-bad,.p04-loan.s-frontier{border-color:var(--l);background:color-mix(in srgb,var(--f) 16%,var(--bg-card))}' +
    '.p04-evts{margin-top:8px;font-size:.84rem}' +
    '.p04-evts span{display:inline-block;font:600 .78rem var(--mono);padding:2px 7px;margin:2px 4px 2px 0;border-radius:6px;background:var(--bg-inset);color:var(--text)}';
  document.head.appendChild(st);
})();

function p04Set(el, base, state) { el.className = base + (state ? ' s-' + state : ''); }

/* ---------- 1. Nouns and verbs into bins ---------- */
DSA.viz('p04-nouns', function (body, k) {
  var BINS = [['E', 'Entity'], ['V', 'Value object'], ['S', 'Service'], ['M', 'Method of a class'], ['X', 'Not a class']];
  var BN = {}; BINS.forEach(function (b) { BN[b[0]] = b[1]; });
  function T(w, bin, why, verb) { return { w: w, bin: bin, why: why, v: !!verb }; }
  var X1 = 'An attribute in disguise. ';
  var S = [
    ['The ', T('catalogue', 'X', 'A collection of titles. It becomes a repository that finds a title by its ISBN, not a class in the model.'), ' lists each ', T('title', 'E', 'A catalogue entry known by its ISBN. If its description is corrected, it is still the same title.'), ' once, and the ', T('library', 'X', 'The whole system you are building. A class named Library tends to collect every rule and become a god class.'), ' owns one or more ', T('copies', 'E', 'Each physical copy has its own barcode. C-17 can be on loan while C-18 of the same title is on the shelf, so the two must be told apart.'), ' of each title.'],
    ['A title is a ', T('book', 'X', X1 + 'It is a value of the <code>MediaType</code> enum. Every book follows the same fixed rules (14 days, ₹5 a day), so it needs no class of its own.'), ', a ', T('DVD', 'X', X1 + '<code>MediaType.DVD</code>: 7 days, ₹20 a day, the same for every DVD.'), ' or a ', T('reference book', 'X', X1 + '<code>MediaType.REFERENCE</code>, with one more fixed rule: it is never lent.'), '.'],
    [T('Members', 'E', 'Member M-1 stays M-1 while her loans and fines change. Two members with the same name are still two people.'), ' ', T('borrow', 'M', 'A method on <code>Member</code>, which holds the loans, fines and limit the rules need. A thin <code>LendingService</code> coordinates the member and the copy.', true), ' copies: a ', T('student', 'X', X1 + 'Students follow the same rules as staff; only the loan limit differs. So it is <code>MemberType.STUDENT(3)</code>, not a subclass.'), ' may have 3 copies out at a time, ', T('staff', 'X', X1 + '<code>MemberType.STAFF(5)</code>: the same rules, a different number.'), ' may have 5.'],
    ['A book is lent for ', T('14 days', 'V', 'A loan period: a value with no identity. Any 14 days is the same as any other. Java has <code>java.time.Period</code>; a number of days on the enum is enough here.'), ' and a DVD for 7 days; reference books never leave the ', T('building', 'X', 'Noise: a word that only supports the sentence. Nothing in the system needs it.'), '.'],
    ['A member may ', T('renew', 'M', 'A method on <code>Member</code>: <code>member.renew(copy)</code>. The member checks "at most twice" and "not overdue" for one of its own loans.', true), ' a ', T('loan', 'E', 'A loan starts, is renewed and ends: it has a life, so it is an entity. It links one member to one copy, which makes it an association class, and it lives inside the member.'), ' twice.'],
    ['A copy ', T('returned', 'M', 'Two owners, each for its own data: <code>Member.giveBack</code> closes the loan and adds any fine; <code>Copy.returned</code> puts the copy back on the shelf. The service calls both.', true), ' late earns a ', T('fine', 'V', 'An amount of money added to what the member owes. Two ₹20 fines are interchangeable, so it is a <code>Money</code> value. If each fine had its own history (issued, part paid, written off), it would become an entity.'), ': ₹5 a day for a book, ₹20 a day for a DVD.'],
    ['A member who owes ', T('₹100', 'V', 'A <code>Money</code> value object. It checks once that it is not negative, and adds in whole paise so sums are exact.'), ' or more, or has an overdue loan, cannot borrow.'],
    ['During an amnesty week the ', T('librarian', 'X', 'An actor: a person who uses the system. It is not a class unless the system must store facts about librarians.'), ' ', T('waives', 'S', 'Fines are not waived one by one. The fine calculation is a <code>FinePolicy</code>, a domain service, and the librarian swaps in a policy that charges nothing.', true), ' all fines.'],
    ['When a copy comes back, the next member on the ', T('waiting list', 'E', 'It changes over time (members join, the first is served) and belongs to one title. It is an entity inside the Title aggregate.'), ' gets an ', T('email', 'S', 'Sending email is a job for a notifier service at the edge of the system. A listener for the <code>BookReturned</code> event calls it; the model never sends mail itself.'), '.']
  ];
  var toks = [];
  S.forEach(function (s) { s.forEach(function (p) { if (typeof p === 'object') toks.push(p); }); });

  var sel = null, placed, firstTry;
  var text = k.h('ol', { class: 'p04-text' });
  var binsEl = k.h('div', { class: 'p04-bins' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function say(h) { note.firstChild.innerHTML = h; }

  S.forEach(function (s) {
    var li = k.h('li');
    s.forEach(function (p) {
      if (typeof p === 'string') { li.appendChild(document.createTextNode(p)); return; }
      p.el = k.h('button', { type: 'button', class: 'p04-tok' + (p.v ? ' v' : ''), text: p.w, onclick: function () { pick(p); } });
      li.appendChild(p.el);
    });
    text.appendChild(li);
  });

  function pick(p) {
    if (placed[p.w]) {
      say('<b>' + p.w + '</b> is already in <b>' + BN[p.bin] + '</b>. ' + p.why);
      return;
    }
    sel = p;
    render();
    say('<b>' + p.w + '</b> is a ' + (p.v ? 'verb: it may become a method, or a service if no single class owns the data it needs.' : 'noun: it may become an entity, a value object or a service, or it may not be a class at all.') + ' Now tap the bin you think it belongs in.');
  }
  function file(bin) {
    if (!sel) { say('Tap an underlined word in the text first.'); return; }
    var p = sel, ok = p.bin === bin;
    placed[p.w] = ok ? 'done' : 'bad';
    firstTry += ok ? 1 : 0;
    sel = null;
    render();
    say(ok
      ? '<b>Right: ' + p.w + ' → ' + BN[p.bin] + '.</b> ' + p.why
      : '<b>Not ' + BN[bin] + ': ' + p.w + ' goes in ' + BN[p.bin] + '.</b> ' + p.why + ' It is filed there in red.');
  }
  function rest() {
    var n = 0;
    toks.forEach(function (p) { if (!placed[p.w]) { placed[p.w] = 'done'; n++; } });
    sel = null; render();
    say(n ? '<b>Filed the remaining ' + n + ' words.</b> Read the bins: five entities, three value objects, two services, three methods, and nine words that are not classes. Most nouns do not become classes. Tap any word to read its reason.' : 'Every word is already sorted. Tap any word to read its reason, or Reset to try again.');
  }
  function reset() {
    placed = {}; firstTry = 0; sel = null; render();
    say('Twenty-two words are underlined: solid for nouns, dashed for verbs. Tap one, then pick its bin. Start with <b>copies</b> and <b>book</b>: they look alike, and they land in different bins.');
  }
  function render() {
    toks.forEach(function (p) { p.el.className = 'p04-tok' + (p.v ? ' v' : '') + (sel === p ? ' s-active' : placed[p.w] ? ' s-' + placed[p.w] : ''); });
    binsEl.textContent = '';
    BINS.forEach(function (b) {
      var chips = k.h('div', { class: 'p04-chips' });
      toks.forEach(function (p) {
        if (p.bin === b[0] && placed[p.w]) { var c = k.h('span', { text: p.w }); p04Set(c, 'p04-chip', placed[p.w]); chips.appendChild(c); }
      });
      binsEl.appendChild(k.h('div', { class: 'p04-bin' }, k.h('h5', { text: b[1] }), chips));
    });
    var n = Object.keys(placed).length;
    vars.set({ sorted: n + ' / ' + toks.length, 'right first time': firstTry, 'not a class so far': toks.filter(function (p) { return placed[p.w] && p.bin === 'X'; }).length });
  }

  body.appendChild(k.stage(text));
  var row = k.tools.apply(null, BINS.map(function (b) {
    return k.h('button', { type: 'button', class: 'viz-btn', text: b[1], onclick: function () { file(b[0]); } });
  }));
  k.explain('Tap a word', 'Selects that word in the requirement (it turns purple). A solid underline is a noun, a dashed one a verb. Tapping a word you already sorted shows its reason again.');
  k.explain('Bin buttons', 'Files the selected word in that bin. Green means you agreed with the page; red means it belongs in another bin, and the caption gives the rule of thumb that decides it.', row);
  body.appendChild(row);
  body.appendChild(k.tools(
    k.button('Sort the rest for me', rest, null, 'Files every word you have not sorted into its bin, so you can read the finished result: how few nouns become classes.'),
    k.button('Reset', reset)
  ));
  body.appendChild(binsEl);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'selected'], ['done', 'sorted as the page does'], ['bad', 'your first pick differed']]));
  body.appendChild(note);
  reset();
});

/* ---------- 2. CRC cards and the class diagram ---------- */
DSA.viz('p04-crc', function (body, k) {
  var stage = 'draft', view = 'cards', focus = null;
  var CARDS = {
    draft: [
      { id: 'LibraryManager', r: ['stores members, copies, titles', 'checks the loan limit', 'checks fines and overdue loans', 'works out each fine', 'renews loans (twice at most)', 'marks copies lent and returned', 'keeps the waiting lists', 'sends emails', 'finds titles by ISBN'], c: ['Member', 'Copy', 'Loan', 'Title'], tag: ['bad', 'god class: 9 jobs'] },
      { id: 'Member', r: ['knows name, type, fines'], c: [], tag: ['', 'data only'] },
      { id: 'Copy', r: ['knows barcode, status'], c: [], tag: ['', 'data only'] },
      { id: 'Loan', r: ['knows copy, dates'], c: [], tag: ['', 'data only'] },
      { id: 'Title', r: ['knows ISBN, name'], c: [], tag: ['', 'data only'] }
    ],
    refined: [
      { id: 'LendingService', r: ['runs one use case: load, ask, save, publish events'], c: ['Member', 'Copy'], tag: ['compare', 'application service'] },
      { id: 'Member', r: ['knows its type, loans, fines', 'borrows: limit, fines, overdue', 'renews: twice, not overdue', 'takes a copy back, adds the fine'], c: ['Loan', 'FinePolicy'], tag: ['done', 'aggregate root'] },
      { id: 'Copy', r: ['knows its title (by id) and status', 'refuses a second borrower', 'refuses if reference'], c: ['Title'], tag: ['done', 'aggregate root'] },
      { id: 'Loan', r: ['knows copy id, due date, renewals', 'knows if it is overdue', 'counts days late'], c: [] },
      { id: 'FinePolicy', r: ['works out a fine from media type and days late'], c: [], tag: ['compare', 'strategy'] },
      { id: 'Title', r: ['knows ISBN, name, media type', 'keeps the waiting list'], c: [], tag: ['done', 'aggregate root'] }
    ]
  };
  var DIAG = {
    draft: {
      label: 'first draft: one manager class and four data classes',
      classes: [
        { id: 'LibraryManager', name: 'LibraryManager', methods: ['+ borrow(m, c)', '+ renew(m, c)', '+ giveBack(m, c)', '+ notify(...)'], x: 220, y: 50 },
        { id: 'Member', name: 'Member', fields: ['+ type', '+ fines'], x: 95, y: 200 },
        { id: 'Copy', name: 'Copy', fields: ['+ status'], x: 345, y: 200 },
        { id: 'Loan', name: 'Loan', fields: ['+ due'], x: 95, y: 320 },
        { id: 'Title', name: 'Title', fields: ['+ isbn'], x: 345, y: 320 }
      ],
      relations: [
        { from: 'LibraryManager', to: 'Member', type: 'association', directed: true },
        { from: 'LibraryManager', to: 'Copy', type: 'association', directed: true },
        { from: 'LibraryManager', to: 'Loan', type: 'association', directed: true },
        { from: 'LibraryManager', to: 'Title', type: 'association', directed: true }
      ]
    },
    refined: {
      label: 'after moving each job to the class with the data',
      classes: [
        { id: 'LendingService', name: 'LendingService', methods: ['+ borrow(m, c)'], x: 220, y: 40 },
        { id: 'Member', name: 'Member', fields: ['- loans', '- finesOwed'], methods: ['+ borrow(c)', '+ renew(c)'], x: 95, y: 175 },
        { id: 'Copy', name: 'Copy', fields: ['- title: Isbn'], methods: ['+ lendTo(m)'], x: 345, y: 175 },
        { id: 'Loan', name: 'Loan', fields: ['- due', '- renewals'], x: 70, y: 320 },
        { id: 'FinePolicy', name: 'FinePolicy', kind: 'interface', methods: ['+ fineFor(t, d)'], x: 215, y: 320 },
        { id: 'Title', name: 'Title', fields: ['- waitingList'], x: 370, y: 320 }
      ],
      relations: [
        { from: 'LendingService', to: 'Member', type: 'association', directed: true },
        { from: 'LendingService', to: 'Copy', type: 'association', directed: true },
        { from: 'Member', to: 'Loan', type: 'composition', toMult: '0..5' },
        { from: 'Member', to: 'FinePolicy', type: 'dependency' },
        { from: 'Copy', to: 'Title', type: 'association', directed: true, fromMult: '1..*', toMult: '1' }
      ]
    }
  };
  var holder = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function say(h) { note.firstChild.innerHTML = h; }
  function card(id) { var c = null; CARDS[stage].forEach(function (x) { if (x.id === id) c = x; }); return c; }
  function talksTo(id) {
    var c = card(id), out = c ? c.c.slice() : [];
    CARDS[stage].forEach(function (x) { if (x.c.indexOf(id) >= 0 && out.indexOf(x.id) < 0) out.push(x.id); });
    return out;
  }
  function stateOf(id) {
    if (!focus) return null;
    if (id === focus) return 'active';
    return talksTo(focus).indexOf(id) >= 0 ? 'frontier' : 'dim';
  }
  function tap(id) {
    focus = focus === id ? null : id;
    render();
    if (!focus) { intro(); return; }
    var c = card(id), t = talksTo(id);
    var msg = '<b>' + id + '</b> has ' + c.r.length + ' responsibilit' + (c.r.length === 1 ? 'y' : 'ies') + ' and talks to ' + (t.length ? t.join(', ') : 'nobody') + '. ';
    if (stage === 'draft') {
      msg += id === 'LibraryManager'
        ? 'Every rule in the library is on this one card, and it talks to every other class. Any new rule, about fines, loans or emails, means editing it. That is a god class.'
        : 'Its whole card is "knows" lines: it holds data and does nothing with it. Its rules (' + (id === 'Member' ? 'the loan limit, fines' : id === 'Copy' ? 'one borrower at a time' : id === 'Loan' ? 'is it overdue?' : 'the waiting list') + ') sit on the manager\'s card instead, far from the data.';
    } else {
      msg += id === 'LendingService' ? 'It holds no business rule. It loads the member and the copy, asks each to do its part, and saves them. If an <code>if</code> about a rule appears here, it belongs on another card.'
        : id === 'Member' ? 'Each rule that needs the member\'s loans and fines is here, next to that data. It uses the fine policy only while taking a copy back.'
        : id === 'Copy' ? 'It owns the one rule about a copy: one borrower at a time. It knows its title by ISBN only.'
        : id === 'Loan' ? 'A small job, but a real one: it answers questions about its own dates. Only Member creates or changes it.'
        : id === 'FinePolicy' ? 'One job, kept apart because the librarian swaps it during an amnesty week.'
        : 'It keeps its own waiting list. A listener for the return event reads it; Title does not send mail.';
    }
    say(msg);
  }
  function intro() {
    say(stage === 'draft'
      ? '<b>First draft.</b> One card overflows and four cards have no job: the rules sit far from the data they use. Tap a card to see whom it talks to, then switch to "After moving jobs".'
      : '<b>After moving jobs.</b> Each rule moved to the class that holds its data (information expert). No card has more than four lines, none is empty, and the manager became a thin <code>LendingService</code>. Tap a card, or switch to the class diagram.');
  }
  function render() {
    holder.textContent = '';
    if (view === 'cards') {
      var grid = k.h('div', { class: 'p04-cards' });
      CARDS[stage].forEach(function (c) {
        var head = k.h('div', { class: 'nm' }, k.h('span', { text: c.id }), c.tag ? k.h('span', { class: 'p04-tag' + (c.tag[0] ? ' s-' + c.tag[0] : ''), text: c.tag[1] }) : null);
        var b = k.h('button', { type: 'button', onclick: function () { tap(c.id); } }, head,
          k.h('div', { class: 'rc' },
            k.h('div', {}, k.h('b', { text: 'Responsibilities' }), k.h('ul', {}, c.r.map(function (r) { return k.h('li', { text: r }); }))),
            k.h('div', {}, k.h('b', { text: 'Collaborators' }), c.c.length ? k.h('ul', {}, c.c.map(function (x) { return k.h('li', { text: x }); })) : k.h('span', { class: 'muted', text: 'none' }))));
        var s = stateOf(c.id) || (c.tag && c.tag[0] === 'bad' ? 'bad' : null);
        p04Set(b, 'p04-card', s);
        grid.appendChild(b);
      });
      holder.appendChild(grid);
    } else {
      var cd = k.classDiagram(DIAG[stage]);
      cd.onClass(tap);
      var st = {};
      DIAG[stage].classes.forEach(function (c) { var s = stateOf(c.id); if (s) st[c.id] = s; });
      if (!focus && stage === 'draft') st.LibraryManager = 'bad';
      cd.set(st);
      holder.appendChild(k.stage(cd.el));
    }
    var cs = CARDS[stage], most = 0, empty = 0;
    cs.forEach(function (c) { most = Math.max(most, c.r.length); if (c.r.every(function (r) { return /^knows/.test(r); })) empty++; });
    vars.set({ cards: cs.length, 'most jobs on one card': most, 'cards that only know data': empty });
  }

  body.appendChild(k.tools(
    k.seg([['draft', 'First draft'], ['refined', 'After moving jobs']], stage, function (v) { stage = v; focus = null; render(); intro(); }, {
      name: 'First draft / After moving jobs',
      help: 'Switches between a first attempt, where one manager class holds every rule, and the version where each rule moved to the class that holds its data. Watch the "most jobs on one card" chip drop and the empty cards disappear.'
    }),
    k.seg([['cards', 'Cards'], ['diagram', 'Class diagram']], view, function (v) { view = v; render(); }, {
      name: 'Cards / Class diagram',
      help: 'Shows the same design as CRC cards or as a UML class diagram. Each collaborator on a card becomes a line in the diagram, so a god class shows up as one box with lines to every other box.'
    })
  ));
  k.explain('Tap a card or a box', 'Lights the class (purple) and every class it talks to (blue), and fades the rest. The caption says whether the class has a real job. Tap it again to clear.');
  body.appendChild(holder);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'tapped class'], ['frontier', 'a collaborator'], ['bad', 'god class']]));
  body.appendChild(note);
  render(); intro();
});

/* ---------- 3. Enum, subclasses or strategy ---------- */
DSA.viz('p04-kinds', function (body, k) {
  var what = 'data', when = 'fixed', fields = 'same';
  var R = {
    enumData: { t: 'An enum with fields', ex: 'Library: <code>MemberType</code>. Students and staff follow the same rules; only the loan limit differs.',
      code: 'enum MemberType {\n  STUDENT(3), STAFF(5);\n  final int maxLoans;\n  MemberType(int maxLoans) {\n    this.maxLoans = maxLoans;\n  }\n}',
      why: 'Only numbers or labels differ, and the list of kinds is fixed in the code. One enum keeps the whole list in one place, and the compiler knows every value.' },
    sealedData: { t: 'A sealed interface with one record per kind', ex: 'Library: a member card is a plastic card with a barcode, or a phone card with a number. Different fields, no different behaviour.',
      code: 'sealed interface Card\n    permits PlasticCard, PhoneCard {}\nrecord PlasticCard(String barcode)\n    implements Card {}\nrecord PhoneCard(String number)\n    implements Card {}',
      why: 'An enum constant cannot hold different fields for each object. A sealed interface keeps the list of kinds closed, and each record carries its own data.' },
    rows: { t: 'Not a type: a record loaded from storage', ex: 'Library: membership plans. The library adds a "Senior" plan with 4 loans, without a new release.',
      code: 'record Plan(String name,\n            int maxLoans) {}\n\n// rows in a table; the library\n// adds "Senior" without a release\nPlan p = plans.find("Senior");',
      why: 'If the business adds kinds while the program runs, they cannot be enum constants or classes, which are fixed when you compile. They are data: rows in a table, read into a value object or an entity.' },
    enumBehaviour: { t: 'An enum with a method body per constant', ex: 'Library: <code>MediaType</code>. A book is lent for 14 days, a DVD for 7, a reference book never. Every book always follows book rules.',
      code: 'enum MediaType {\n  BOOK {\n    int loanDays() { return 14; }\n  },\n  DVD {\n    int loanDays() { return 7; }\n  };\n  abstract int loanDays();\n}',
      why: 'The behaviour differs, but it is fixed per kind, and the kinds share their fields. An abstract method makes the compiler refuse a new constant without its own rule.' },
    sealedBehaviour: { t: 'Sealed subtypes, with an exhaustive switch or a method each', ex: 'Library: catalogue items. A book has a page count, a DVD a region code and a running time, and each has its own loan rule.',
      code: 'sealed interface Item\n    permits Book, Dvd {}\nrecord Book(int pages)\n    implements Item {}\nrecord Dvd(String region, int mins)\n    implements Item {}\n\nint loanDays(Item i) {\n  return switch (i) {\n    case Book b -> 14;\n    case Dvd d -> 7;\n  };\n}',
      why: 'Each kind has its own fields and its own fixed behaviour, and the list is closed. The switch has no default, so a new kind is a compile error everywhere it is not handled.' },
    plugin: { t: 'An open interface, one class per kind, found at start-up', ex: 'Library: catalogue import formats. A new file format arrives as a new class in a new jar.',
      code: 'interface CatalogueImporter {\n  String format();\n  List<Title> read(Path file);\n}\n// each format is a class; found at\n// start-up with java.util.ServiceLoader\nServiceLoader.load(\n    CatalogueImporter.class)',
      why: 'The behaviour of each kind is fixed, but the set of kinds is open: new ones are added without editing the old code. That is plain polymorphism behind an interface, the open/closed principle of page 05.' },
    strategy: { t: 'A strategy object', ex: 'Library: <code>FinePolicy</code>. During an amnesty week the librarian swaps the standard fines for a policy that charges nothing.',
      code: 'interface FinePolicy {\n  Money fineFor(MediaType t,\n                long daysLate);\n}\nclass AmnestyWeek\n    implements FinePolicy { ... }\n\ndesk.useFinePolicy(new AmnestyWeek());',
      why: 'The behaviour changes while the program runs. Enums and subclasses are fixed when you compile, so the rule must be an object you can replace. The code that uses it does not change.' },
    strategyMap: { t: 'Strategies chosen by name from configuration', ex: 'Library: each branch picks its fine policy in a settings file, and an admin can change it without a release.',
      code: 'Map<String, FinePolicy> byName =\n  Map.of("standard", new StandardFines(),\n         "amnesty", new AmnestyWeek());\ndesk.useFinePolicy(\n  byName.get(config.finePolicy()));',
      why: 'The behaviour is swapped, and which one is used comes from data. Keep a map from name to strategy object; the setting picks one at run time.' }
  };
  function pickKey() {
    if (what === 'swap') return when === 'fixed' ? 'strategy' : 'strategyMap';
    if (what === 'data') return when === 'runtime' ? 'rows' : fields === 'same' ? 'enumData' : 'sealedData';
    return when === 'runtime' ? 'plugin' : fields === 'same' ? 'enumBehaviour' : 'sealedBehaviour';
  }
  var path = k.h('div', { class: 'p04-path' });
  var res = k.h('div', { class: 'p04-res' });
  var codeBox = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function step(n, q, a, state) { var d = k.h('div', {}, k.h('span', { text: n }), k.h('div', { html: q + ' <b>' + a + '</b>' })); p04Set(d, 'p04-step', state); return d; }
  function show() {
    var key = pickKey(), r = R[key];
    path.textContent = '';
    var A1 = { data: 'only data (numbers, labels)', fixed: 'behaviour, fixed per kind', swap: 'behaviour, swapped at run time' };
    path.appendChild(step('1', 'What differs between the kinds?', A1[what], 'done'));
    path.appendChild(step('2', 'When are the kinds known?', when === 'fixed' ? 'fixed in the code' : 'added while the program runs', 'done'));
    var q3moot = what === 'swap' || when === 'runtime';
    path.appendChild(step('3', 'Does each kind carry its own fields?', q3moot ? 'does not change the answer here' : (fields === 'same' ? 'same fields' : 'different fields'), q3moot ? 'dim' : 'done'));
    res.textContent = '';
    res.appendChild(k.h('h5', { text: '→ ' + r.t }));
    res.appendChild(k.h('div', { html: r.ex }));
    var c = k.code(r.code);
    codeBox.textContent = ''; codeBox.appendChild(k.stage(c.el));
    vars.set({ shape: { enumData: 'enum + fields', sealedData: 'sealed + records', rows: 'data rows', enumBehaviour: 'enum + methods', sealedBehaviour: 'sealed + records', plugin: 'open interface', strategy: 'strategy', strategyMap: 'strategy by name' }[key], 'fixed when you compile': (when === 'fixed' && what !== 'swap') ? 'yes' : 'no' });
    note.firstChild.innerHTML = '<b>Why.</b> ' + r.why;
  }
  body.appendChild(k.tools(
    k.seg([['data', 'Only data'], ['fixed', 'Behaviour, fixed'], ['swap', 'Behaviour, swapped']], what, function (v) { what = v; show(); }, {
      name: 'What differs',
      help: 'The first and deciding question. "Only data" means numbers or labels differ; "behaviour, fixed" means the rules differ but a kind always follows its own; "behaviour, swapped" means the rule changes while the program runs. Swapped always ends at a strategy.'
    }),
    k.seg([['fixed', 'Fixed in code'], ['runtime', 'Added at run time']], when, function (v) { when = v; show(); }, {
      name: 'When the kinds are known',
      help: 'Whether the list of kinds is known when you compile, or grows while the program runs (loaded from a table or a plugin). Kinds added at run time can never be enum constants, so the answer moves to data rows or an open interface.'
    }),
    k.seg([['same', 'Same fields'], ['different', 'Different fields']], fields, function (v) { fields = v; show(); }, {
      name: 'Fields per kind',
      help: 'Whether every kind holds the same fields. An enum constant cannot hold different data per object, so different fields move the answer from an enum to sealed records. It only matters when the kinds are fixed and not swapped; otherwise step 3 fades.'
    })
  ));
  body.appendChild(path);
  body.appendChild(res);
  body.appendChild(codeBox);
  body.appendChild(vars.el);
  body.appendChild(note);
  show();
});

/* ---------- 4. Anaemic vs rich: add a rule ---------- */
DSA.viz('p04-rich', function (body, k) {
  var model = 'anaemic', rule = 'today';
  var grid = k.h('div', { class: 'p04-grid' });
  var table = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function cls(name, lines, state) {
    var d = k.h('div', {}, k.h('div', { class: 'nm', text: name }), lines.map(function (l) { var e = k.h('div', { text: l[0] }); p04Set(e, 'p04-ln', l[1] || null); return e; }));
    p04Set(d, 'p04-cls', state || null);
    return d;
  }
  function show() {
    var nw = rule === 'new';
    grid.textContent = '';
    var res;
    if (model === 'anaemic') {
      grid.appendChild(cls('MemberData', [['openLoans, fines, loans'], ['get/set for every field']], 'dim'));
      grid.appendChild(cls('DeskService.borrow', [['if (loans >= 3) refuse'], ['if (fines >= ₹100) refuse']].concat(nw ? [['if (anyOverdue) refuse', 'active']] : [])));
      grid.appendChild(cls('KioskService.borrow', [['if (loans >= 3) refuse'], ['(fines check never copied)', 'bad']].concat(nw ? [['(overdue check missed)', 'bad']] : [])));
      grid.appendChild(cls('AppService.borrow', [['if (loans >= 3) refuse'], ['if (fines >= ₹100) refuse']].concat(nw ? [['if (anyOverdue) refuse', 'active']] : [])));
      res = nw ? ['refused', 'LENT', 'refused'] : ['lent', 'lent', 'lent'];
    } else {
      grid.appendChild(cls('Member.borrow', [['if (loans >= limit) refuse'], ['if (fines >= ₹100) refuse']].concat(nw ? [['if (anyOverdue) refuse', 'active']] : [])));
      ['DeskService', 'KioskService', 'AppService'].forEach(function (s) {
        grid.appendChild(cls(s + '.borrow', [['member.borrow(copy, today)'], ['save, publish events']], 'dim'));
      });
      res = nw ? ['refused', 'refused', 'refused'] : ['lent', 'lent', 'lent'];
    }
    table.textContent = '';
    var t = k.h('table', { class: 'p04-tbl' }, k.h('tr', {}, k.h('th', { text: 'Entry point' }), k.h('th', { text: 'Asha borrows?' })));
    ['Desk', 'Kiosk', 'Mobile app'].forEach(function (e, i) {
      var bad = res[i] === 'LENT', good = nw && res[i] === 'refused';
      var td = k.h('td', { text: res[i] === 'LENT' ? 'lent: the rule was skipped' : res[i] === 'refused' ? 'refused: overdue loan' : 'lent (no such rule yet)' });
      if (bad) td.className = 's-bad'; else if (good) td.className = 's-done';
      t.appendChild(k.h('tr', {}, k.h('td', { text: e }), td));
    });
    table.appendChild(k.h('p', { class: 'muted small', style: { margin: '10px 0 0' }, text: 'Asha has one loan, no fines, and that loan is overdue.' }));
    table.appendChild(t);
    var edits = nw ? (model === 'anaemic' ? 3 : 1) : 0;
    vars.set({ 'places the rule must go': model === 'anaemic' ? 3 : 1, 'edits made': model === 'anaemic' && nw ? '2 of 3' : edits + ' of ' + edits, 'entry points that skip it': res.filter(function (x) { return x === 'LENT'; }).length, 'can a caller set loans = 99': model === 'anaemic' ? 'yes' : 'no' });
    var say;
    if (model === 'anaemic' && !nw) say = '<b>Anaemic, today.</b> The member is a data bag, and each entry point has its own copy of the checks. The kiosk team already copied only one of the two: it lends to a member who owes ₹150 (the Java file asserts this). Now add the overdue rule.';
    else if (model === 'anaemic') say = '<b>Anaemic, with the new rule.</b> The rule must be written in three services. The team found the desk and the app, and missed the kiosk: nothing lists the places that borrow, and the compiler cannot help. Asha borrows at the kiosk with an overdue book.';
    else if (!nw) say = '<b>Rich, today.</b> The checks live in <code>Member.borrow</code>, next to the loans and fines they read. Each entry point makes one call and has no rule of its own. Now add the overdue rule.';
    else say = '<b>Rich, with the new rule.</b> One line added in one method. The three entry points did not change (faded), and all three refuse Asha, because there is no other way to borrow than <code>member.borrow</code>.';
    note.firstChild.innerHTML = say;
  }
  body.appendChild(k.tools(
    k.seg([['anaemic', 'Anaemic model'], ['rich', 'Rich model']], model, function (v) { model = v; show(); }, {
      name: 'Anaemic / Rich',
      help: 'Where the borrowing rules live: in each service that borrows (anaemic), or in Member.borrow (rich). The class cards redraw. Compare how many places the new rule must go.'
    }),
    k.seg([['today', 'Rules today'], ['new', '+ "no borrowing while overdue"']], rule, function (v) { rule = v; show(); }, {
      name: 'Rule',
      help: 'Adds the new business rule. Purple lines are the edits it needs; red lines are places that should have the rule and do not. The table below shows what happens to Asha at each entry point.'
    })
  ));
  body.appendChild(grid);
  body.appendChild(table);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'edit for the new rule'], ['bad', 'missing check'], ['done', 'refused correctly']]));
  body.appendChild(note);
  show();
});

/* ---------- 5. The aggregate boundary ---------- */
DSA.viz('p04-aggregate', function (body, k) {
  var design = 'guarded', LIMIT = 3, MAXR = 2;
  var loans, events, next, lastBad;
  var out = k.h('div', { class: 'p04-out' });
  var bound = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function say(h) { note.firstChild.innerHTML = h; }
  function reset() {
    loans = [{ copy: 'C-1', ren: 0 }, { copy: 'C-2', ren: 0 }];
    events = []; next = 3; lastBad = null;
    render();
    say(design === 'guarded'
      ? '<b>Guarded root.</b> Asha, a student (limit 3), has two loans. <code>loans()</code> returns read-only <code>LoanView</code> snapshots, so the only way to change a loan is a method on <code>Member</code>. Try all four operations, then press the direct ones again.'
      : '<b>Leaky root.</b> Same member, but <code>loans()</code> returns the real list and <code>Loan</code> has a public <code>renew()</code>. Outside code can reach inside the boundary. Try the direct operations a few times.');
  }
  function c1() { return loans.filter(function (l) { return l.copy === 'C-1'; })[0]; }
  function act(op) {
    lastBad = null;
    if (op === 'borrow') {
      if (loans.length >= LIMIT) { say('<b>member.borrow(C-' + next + ') refused:</b> "loan limit 3 reached". The root counted the loans it holds and said no. Nothing changed, and no event was recorded.'); render(); return; }
      var c = 'C-' + next++; loans.push({ copy: c, ren: 0 }); events.push('BookBorrowed ' + c);
      say('<b>member.borrow(' + c + ') worked.</b> The root checked the limit (' + (loans.length - 1) + ' &lt; 3), fines and overdue loans, added the loan, and recorded <code>BookBorrowed</code>, so the rest of the system will hear about it.');
    } else if (op === 'renew') {
      var l = c1();
      if (!l) { say('C-1 is not on loan.'); render(); return; }
      if (l.ren >= MAXR) { say('<b>member.renew(C-1) refused:</b> "renewed twice already". The root knows the rule and the count, and refuses.'); render(); return; }
      l.ren++; say('<b>member.renew(C-1) worked.</b> The root checked "at most twice" and "not overdue", then moved the due date on. Renewals on C-1: ' + l.ren + ' of 2.');
    } else if (op === 'add') {
      if (design === 'guarded') { say('<b>loans().add(...) threw UnsupportedOperationException.</b> <code>loans()</code> built a new unmodifiable list of snapshots. Even if the add worked, it would change a copy, not the member. The limit is safe.'); render(); return; }
      var c2 = 'C-' + next++; loans.push({ copy: c2, ren: 0, sneak: true }); lastBad = c2;
      say(loans.length > LIMIT
        ? '<b>loans().add(' + c2 + ') worked, and the invariant is broken:</b> ' + loans.length + ' loans on a limit of 3. The root never ran. Also no <code>BookBorrowed</code> event: the copy\'s status and the waiting list never hear of this loan.'
        : '<b>loans().add(' + c2 + ') worked.</b> The count is still within the limit, by luck, but the root never checked fines or overdue loans, and recorded no event. Press it again.');
    } else {
      var l2 = c1();
      if (design === 'guarded') { say('<b>loan.renew() does not compile.</b> Outside code only ever gets a <code>LoanView</code> record, which has no <code>renew</code> method. To renew, you must ask the member, which checks the rules.'); render(); return; }
      if (!l2) { say('C-1 is not on loan.'); render(); return; }
      l2.ren++; lastBad = l2.ren > MAXR ? 'C-1' : null;
      say(l2.ren > MAXR
        ? '<b>loan.renew() worked on C-1, and the invariant is broken:</b> renewed ' + l2.ren + ' times, on a limit of 2. The public <code>Loan.renew()</code> has no check of its own: the rule lives in the member, and this call skipped it.'
        : '<b>loan.renew() worked on C-1</b> (' + l2.ren + ' of 2). It went around the member, so the "not overdue" check never ran. Press it again.');
    }
    render();
  }
  function render() {
    var over = loans.length > LIMIT, renBad = loans.some(function (l) { return l.ren > MAXR; });
    out.textContent = '';
    out.appendChild(k.h('b', { text: 'Outside code holds' }));
    out.appendChild(k.h('div', { html: design === 'guarded'
      ? '<code>Member</code> (the root)<br><code>List&lt;LoanView&gt;</code> snapshots: read only, no methods that change anything'
      : '<code>Member</code> (the root)<br>the real <code>List&lt;Loan&gt;</code><br>real <code>Loan</code> objects with a public <code>renew()</code>' }));
    bound.textContent = '';
    p04Set(bound, 'p04-bound', over || renBad ? 'bad' : null);
    bound.appendChild(k.h('div', { class: 'cap', text: 'Member aggregate: the consistency boundary' }));
    bound.appendChild(k.h('div', { class: 'p04-root', text: 'Member M-1 (root) · STUDENT · limit 3 · fines ₹0' }));
    var lw = k.h('div', { class: 'p04-loans' });
    loans.forEach(function (l) {
      var e = k.h('span', { text: 'Loan ' + l.copy + ' · renewed ' + l.ren + '/2' + (l.sneak ? ' · no check' : '') });
      p04Set(e, 'p04-loan', l.ren > MAXR || (l.sneak && over) ? 'bad' : l.sneak ? 'frontier' : (lastBad === l.copy ? 'bad' : null));
      lw.appendChild(e);
    });
    bound.appendChild(lw);
    bound.appendChild(k.h('div', { class: 'p04-evts' }, k.h('span', { class: 'muted', style: { background: 'none', padding: 0 }, text: 'Events recorded:' }),
      events.length ? events.map(function (e) { return k.h('span', { text: e }); }) : k.h('span', { text: 'none yet' })));
    var most = Math.max.apply(null, loans.map(function (l) { return l.ren; }).concat([0]));
    vars.set({ 'open loans (limit 3)': loans.length + (over ? ', broken' : ', ok'), 'most renewals (limit 2)': most + (renBad ? ', broken' : ', ok'), 'loans with no event': loans.filter(function (l) { return l.sneak; }).length });
  }
  body.appendChild(k.tools(
    k.seg([['guarded', 'Root hands out snapshots'], ['leaky', 'Root hands out its list']], design, function (v) { design = v; reset(); }, {
      name: 'Design',
      help: 'How Member exposes its loans. "Snapshots" returns new read-only LoanView records, as in LibraryModel.java. "Its list" returns the real list of real Loan objects. Switching starts again with two loans.'
    })
  ));
  var ops = k.tools(
    k.h('button', { type: 'button', class: 'viz-btn', text: 'member.borrow(next copy)', onclick: function () { act('borrow'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'member.renew(C-1)', onclick: function () { act('renew'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'member.loans().add(loan)', onclick: function () { act('add'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'loan C-1 .renew() directly', onclick: function () { act('direct'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: reset })
  );
  k.explain('Operation buttons', 'The first two go through the root, so the rules are checked every time: the 2nd borrow and the 3rd renewal are refused. The last two try to change a loan without asking the member. With snapshots they are refused; with the real list they work and break an invariant (red). Reset starts again.', ops);
  body.appendChild(ops);
  body.appendChild(k.h('div', { class: 'p04-agg' }, out, bound));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['frontier', 'loan added around the root'], ['bad', 'invariant broken']]));
  body.appendChild(note);
  reset();
});

/* ---------- 6. Six kinds of line ---------- */
DSA.viz('p04-relations', function (body, k) {
  var kind = 'association';
  var K = {
    association: {
      classes: [{ id: 'Copy', name: 'Copy', fields: ['- title: Isbn'], x: 100, y: 60 }, { id: 'Title', name: 'Title', fields: ['- isbn: Isbn'], x: 340, y: 60 }],
      rel: { from: 'Copy', to: 'Title', type: 'association', directed: true, label: 'copy of', fromMult: '1..*', toMult: '1' },
      code: 'final class Copy {\n  private final Isbn title;\n  ...\n}',
      say: '<b>Association: a lasting link.</b> Read it "a copy is a copy of one title; a title has one or more copies". The arrow is navigability: Copy knows its title, Title does not hold a list of copies. In code it is a field, here the title\'s id.' },
    aggregation: {
      classes: [{ id: 'Shelf', name: 'Shelf', fields: ['- copies'], x: 100, y: 60 }, { id: 'Copy', name: 'Copy', x: 340, y: 60 }],
      rel: { from: 'Shelf', to: 'Copy', type: 'aggregation', toMult: '*', fromMult: '0..1' },
      code: 'final class Shelf {\n  // copies come and go; they\n  // exist before and after\n  private final List<CopyId> copies\n      = new ArrayList<>();\n}',
      say: '<b>Aggregation: a whole that groups parts with their own life.</b> The hollow diamond sits at the whole. Take a shelf down and its copies still exist; a copy can move to another shelf. In code it looks like any list field, so many teams draw a plain association instead.' },
    composition: {
      classes: [{ id: 'Member', name: 'Member', fields: ['- loans'], x: 100, y: 60 }, { id: 'Loan', name: 'Loan', fields: ['- due', '- renewals'], x: 340, y: 60 }],
      rel: { from: 'Member', to: 'Loan', type: 'composition', fromMult: '1', toMult: '0..5' },
      code: 'final class Member {\n  // only Member creates loans,\n  // and they go when it goes\n  private final Map<CopyId, Loan>\n      loans = new HashMap<>();\n}',
      say: '<b>Composition: parts that live and die with the whole.</b> The filled diamond sits at the whole. A loan belongs to exactly one member, is created only by <code>Member.borrow</code>, and has no meaning without its member. This is the line that marks an aggregate.' },
    inherits: {
      classes: [{ id: 'Notifier', name: 'Notifier', kind: 'abstract', methods: ['+ send(to, msg)'], x: 220, y: 50 }, { id: 'Email', name: 'EmailNotifier', x: 105, y: 190 }, { id: 'Sms', name: 'SmsNotifier', x: 335, y: 190 }],
      rels: [{ from: 'Email', to: 'Notifier', type: 'inherits' }, { from: 'Sms', to: 'Notifier', type: 'inherits' }],
      code: 'abstract class Notifier {\n  abstract void send(String to,\n                     String msg);\n}\nclass EmailNotifier\n    extends Notifier { ... }',
      say: '<b>Inheritance (generalisation): "is a kind of".</b> A solid line with a hollow triangle at the parent. An email notifier is a kind of notifier and can be used wherever one is expected. In code: <code>extends</code>. No multiplicities on this line.' },
    implements: {
      classes: [{ id: 'FinePolicy', name: 'FinePolicy', kind: 'interface', methods: ['+ fineFor(t, days)'], x: 220, y: 50 }, { id: 'Std', name: 'StandardFines', x: 105, y: 190 }, { id: 'Am', name: 'AmnestyWeek', x: 335, y: 190 }],
      rels: [{ from: 'Std', to: 'FinePolicy', type: 'implements' }, { from: 'Am', to: 'FinePolicy', type: 'implements' }],
      code: 'interface FinePolicy {\n  Money fineFor(MediaType t,\n                long daysLate);\n}\nclass AmnestyWeek\n    implements FinePolicy { ... }',
      say: '<b>Realisation: implements an interface.</b> A dashed line with a hollow triangle at the interface, which is marked «interface». Both policies keep the promise "give me a fine", so the desk can use either one.' },
    dependency: {
      classes: [{ id: 'Member', name: 'Member', methods: ['+ giveBack(c, d, p)'], x: 110, y: 60 }, { id: 'FinePolicy', name: 'FinePolicy', kind: 'interface', x: 340, y: 60 }],
      rel: { from: 'Member', to: 'FinePolicy', type: 'dependency', label: 'uses' },
      code: 'Money giveBack(CopyId copy,\n               LocalDate today,\n               FinePolicy policy) {\n  // uses policy, does not keep it\n}',
      say: '<b>Dependency: uses for a moment, does not keep.</b> A dashed line with an open arrow at the class being used. <code>Member</code> receives a fine policy as a parameter while taking a copy back, and forgets it afterwards. A change to <code>FinePolicy</code> may affect <code>Member</code>, which is what the line warns about.' }
  };
  var holder = k.h('div'), codeBox = k.h('div');
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function show() {
    var s = K[kind];
    var cd = k.classDiagram({ label: kind + ' between library classes', classes: s.classes, relations: s.rels || [s.rel] });
    var st = {}; (s.rels || [s.rel]).forEach(function (r) { st[r.from + '-' + r.to] = 'active'; });
    cd.set(st);
    holder.textContent = ''; holder.appendChild(k.stage(cd.el));
    codeBox.textContent = ''; codeBox.appendChild(k.stage(k.code(s.code).el));
    note.firstChild.innerHTML = s.say;
  }
  body.appendChild(k.tools(k.seg([['association', 'Association'], ['aggregation', 'Aggregation'], ['composition', 'Composition'], ['inherits', 'Inheritance'], ['implements', 'Realisation'], ['dependency', 'Dependency']], kind, function (v) { kind = v; show(); }, {
    name: 'Relation kind',
    help: 'Picks one of the six kinds of line in a UML class diagram. The diagram redraws with library classes, the line drawn in purple, and the code panel shows what that line is in Java. Compare the line ends: diamonds, triangles and arrows each mean something different.'
  })));
  body.appendChild(holder);
  body.appendChild(codeBox);
  body.appendChild(note);
  show();
});

/* ---------- 7. Sequence: Asha borrows copy C-4 ---------- */
DSA.viz('p04-borrow', function (body, k) {
  k.sequencePlayer({
    label: 'Asha borrows copy C-4',
    actors: [{ id: 'd', name: 'Desk' }, { id: 's', name: 'LendingService', short: 'Lending' }, { id: 'r', name: 'Repositories', short: 'Repos' }, { id: 'm', name: 'Member' }, { id: 'c', name: 'Copy' }],
    messages: [
      { from: 'd', to: 's', text: 'borrow(M1, C4)', note: 'The librarian scans Asha\'s card (M-1) and copy C-4. The desk calls the application service with two <b>ids</b>, not objects, and waits.' },
      { from: 's', to: 'r', text: 'find(M-1)', note: 'The service loads the <b>Member aggregate</b> from its repository: the member with all her loans, as one unit.' },
      { from: 'r', to: 's', text: 'member', kind: 'return', note: 'The repository returns the root. There is no loan repository: loans come inside their member.' },
      { from: 's', to: 'r', text: 'find(C-4)', note: 'It loads the second aggregate, the copy, from the copy repository.' },
      { from: 'r', to: 's', text: 'copy', kind: 'return', note: 'Copy C-4 comes back. It knows its title only by ISBN.' },
      { from: 's', to: 'c', text: 'available()', note: 'The service asks the copy whether it can go out. Copy owns that answer: it knows its status and that it is not a reference copy.' },
      { from: 'c', to: 's', text: 'true', kind: 'return', note: 'C-4 is on the shelf and lendable.' },
      { from: 's', to: 'm', text: 'borrow(C-4)', note: 'Now the member\'s rules. The service passes the copy id and its media type (BOOK) and today\'s date.' },
      { from: 'm', to: 'm', text: 'check rules', kind: 'self', note: 'Inside the root: fewer than 3 loans, fines under ₹100, nothing overdue, not already borrowed. All pass. Member adds a Loan due 14 days later and records a <code>BookBorrowed</code> event.' },
      { from: 'm', to: 's', text: 'Loan, due 15 Jan', kind: 'return', note: 'The member returns the new loan. Had any rule failed, it would have thrown here and nothing would have changed.' },
      { from: 's', to: 'c', text: 'lendTo(M-1)', note: 'The copy\'s own rule: mark it on loan to M-1. A second borrower would be refused here.' },
      { from: 'c', to: 's', text: 'ok', kind: 'return', note: 'C-4 is now on loan.' },
      { from: 's', to: 'r', text: 'save(m, c)', note: 'Both aggregates are saved. In a database this would be one transaction.' },
      { from: 'r', to: 's', text: 'saved', kind: 'return', note: 'Saved.' },
      { from: 's', to: 's', text: 'publish event', kind: 'self', note: 'Only after saving, the service hands <code>BookBorrowed</code> to its listeners (for example, statistics or a reminder email). Member never knew who listens.' },
      { from: 's', to: 'd', text: 'due 15 Jan', kind: 'return', note: 'The desk shows the due date. Notice where the rules ran: inside Member and Copy. The service only loaded, asked, saved and published.' }
    ]
  }, { interval: 1800, intro: 'One use case, five objects. Time runs down. Press Play, or step with the arrows.' });
});
