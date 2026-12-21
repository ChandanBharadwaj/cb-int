/* Widgets for pages/33-splitwise.html
   p33-classes   the class diagram of the app (k.classDiagram); tap a class for its job
   p33-split     split a bill equally, by exact amounts, by percent or by shares; the reader types the amount and
                 the values; shows the rounded-down shares, who gets the leftover paise (largest remainder, ties
                 by list order), refusals, and what doubles would have stored (same rules as Splitwise.java)
   p33-flows     four flows as sequence diagrams (k.sequence + k.player): add, settle up, edit, leave refused
   p33-simplify  pairwise debts, then net balances, then greedy biggest-debtor-pays-biggest-creditor with two
                 heaps, step by step (custom SVG + k.player); a trip, a case where greedy is not minimal, random
   p33-states    an expense (active / deleted) and an in-app payment (k.stateMachine + k.stateButtons)
   p33-race      two expenses at once: a lost update, then three fixes, as sequence diagrams
   p33-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p33-style')) return;
  var st = document.createElement('style');
  st.id = 'p33-style';
  st.textContent =
    '.p33-lbl{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p33-lblb{fill:var(--text);font:700 13px var(--mono)}' +
    '.p33-seg{fill:color-mix(in srgb,var(--f,var(--v-idle)) 55%,var(--bg-card));stroke:var(--bg-card);stroke-width:1.5}' +
    '.p33-seg.s-active{--f:var(--v-active)}.p33-seg.s-done{--f:var(--v-done)}.p33-seg.s-compare{--f:var(--v-compare)}' +
    '.p33-segt{fill:var(--text);font:700 13px var(--mono)}' +
    '.p33-ah{fill:var(--l,var(--svg-stroke));opacity:.75;transition:opacity .3s}' +
    '.p33-ah.s-path,.p33-ah.s-active{opacity:1}.p33-ah.s-dim{opacity:.18}' +
    '.p33-net{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}' +
    '.p33-net.s-done{fill:var(--v-done)}.p33-net.s-compare{fill:var(--v-compare)}.p33-net.s-dim{fill:var(--text-soft)}' +
    '.p33-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin-top:8px}' +
    '.p33-card{border:1px solid var(--border);border-left:4px solid var(--l,var(--border-strong));border-radius:8px;padding:8px 10px;background:var(--bg-card);font-size:14px;line-height:1.4}' +
    '.p33-card.s-done{--l:var(--v-done)}.p33-card.s-bad{--l:var(--v-bad)}.p33-card.s-active{--l:var(--v-active)}.p33-card.s-compare{--l:var(--v-compare)}' +
    '.p33-card h5{margin:0 0 2px;font-size:14px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}' +
    '.p33-chip{font-size:12px;font-weight:700;padding:1px 7px;border-radius:10px;background:color-mix(in srgb,var(--l,var(--v-idle)) 22%,var(--bg-card));white-space:nowrap}' +
    '.p33-why{color:var(--text-soft);font-size:13px}' +
    '.p33-hide{display:none}';
  document.head.appendChild(st);
})();

function p33Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p33Text(k, parent, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
  t.textContent = s; parent.appendChild(t); return t;
}
function p33Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
/* paise -> "₹1,234.56" */
function p33Rs(p) {
  var a = Math.abs(p), r = Math.floor(a / 100), c = a % 100;
  return (p < 0 ? '−' : '') + '₹' + r.toLocaleString('en-IN') + '.' + (c < 10 ? '0' : '') + c;
}
/* whole rupees -> "₹1,234" */
function p33R(v) { return (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN'); }

/* ================= class diagram ================= */
var P33_ROLE = {
  Service: ['SplitService', 'The entry point. It holds users and groups, hands each call to the right <b>Group</b>, adds up a person\'s balances across groups for the overall view, and asks the <b>DebtSimplifier</b> for suggested payments.', ['Group', 'Simplifier']],
  Simplifier: ['DebtSimplifier', 'Turns <b>net balances</b> into a short list of payments: the biggest debtor pays the biggest creditor, repeat, with two heaps. It reads the nets only; it never changes the ledger.', ['Service', 'Balances']],
  Group: ['Group', 'Members, the <b>Ledger</b>, the <b>BalanceSheet</b> and the live version of each expense. Every change (add, edit, delete, settle, leave) runs under this group\'s one lock: validate first, then append to the ledger and apply the debts.', ['Service', 'User', 'Ledger', 'Balances']],
  User: ['User', 'A <b>record</b>: id and name. Everything else refers to users by id.', ['Group']],
  Ledger: ['Ledger', 'An <b>append-only</b> list of entries: expense recorded, expense reversed, payment recorded. Nothing is edited or removed. <code>fold()</code> replays it into a fresh BalanceSheet, which must equal the cache.', ['Group', 'Expense', 'Payment']],
  Balances: ['BalanceSheet', 'A <b>cache</b> built from the ledger: one signed balance per pair of people ("Ben owes Asha ₹900") and one net balance per person. The nets always sum to zero.', ['Group', 'Simplifier']],
  Expense: ['Expense', 'A <b>record</b>: one version of an expense. Payer, amount in paise, the split rule, the computed shares. <code>debts()</code> says "each participant owes the payer their share"; the payer\'s own share is not a debt.', ['Ledger', 'Strategy']],
  Payment: ['Payment', 'A <b>record</b> in the ledger: "Dev paid Asha ₹1,500". It is applied as "Asha owes Dev ₹1,500", which cancels that much of Dev\'s debt.', ['Ledger']],
  Strategy: ['SplitStrategy', 'A sealed <b>strategy</b> interface: <code>shares(total)</code> returns one share per person, in paise, adding up to the total exactly, or throws InvalidSplit with the reason.', ['Expense', 'Equal', 'Exact', 'Percent', 'Shares']],
  Equal: ['EqualSplit', 'Weights 1, 1, 1. The leftover paise go to the people earlier in the list: ₹100 / 3 is 33.34 + 33.33 + 33.33.', ['Strategy']],
  Exact: ['ExactSplit', 'An amount per person. Refused unless the amounts add up to the total exactly.', ['Strategy']],
  Percent: ['PercentSplit', 'Percents in basis points (33.33% is 3333). Refused unless they add up to 10000; leftover paise by largest remainder.', ['Strategy']],
  Shares: ['ShareSplit', 'Whole-number shares ("Asha 2, Ben 1"). Refused if they add up to 0; leftover paise by largest remainder.', ['Strategy']]
};
var P33_POS = {
  Service: [110, 40], Simplifier: [335, 50],
  Group: [110, 165], User: [335, 165],
  Ledger: [110, 290], Balances: [335, 290],
  Expense: [110, 410], Payment: [335, 410],
  Strategy: [220, 520],
  Equal: [80, 620], Exact: [360, 620],
  Percent: [120, 715], Shares: [320, 715]
};

DSA.viz('p33-classes', function (body, k) {
  var P = P33_POS;
  var classes = [
    p33Cls(P, 'Service', 'SplitService', null, ['- groups'], ['+ addExpense(...)']),
    p33Cls(P, 'Simplifier', 'DebtSimplifier', null, null, ['+ simplify(nets)']),
    p33Cls(P, 'Group', 'Group', null, ['- members'], ['+ add(...)', '+ leave(user)']),
    p33Cls(P, 'User', 'User', 'record', ['id, name']),
    p33Cls(P, 'Ledger', 'Ledger', null, ['- entries'], ['+ append(e)', '+ fold()']),
    p33Cls(P, 'Balances', 'BalanceSheet', null, ['- pair, net'], ['+ apply(debt)']),
    p33Cls(P, 'Expense', 'Expense', 'record', ['payer, amount', 'rule, shares']),
    p33Cls(P, 'Payment', 'Payment', 'record', ['from, to, amount']),
    p33Cls(P, 'Strategy', 'SplitStrategy', 'interface', null, ['+ shares(total)']),
    p33Cls(P, 'Equal', 'EqualSplit', 'record'),
    p33Cls(P, 'Exact', 'ExactSplit', 'record'),
    p33Cls(P, 'Percent', 'PercentSplit', 'record'),
    p33Cls(P, 'Shares', 'ShareSplit', 'record')
  ];
  var rels = [
    { from: 'Service', to: 'Group', type: 'association', directed: true, toMult: '*' },
    { from: 'Service', to: 'Simplifier', type: 'dependency' },
    { from: 'Group', to: 'User', type: 'association', toMult: '*' },
    { from: 'Group', to: 'Ledger', type: 'composition' },
    { from: 'Group', to: 'Balances', type: 'composition' },
    { from: 'Ledger', to: 'Expense', type: 'composition', toMult: '*' },
    { from: 'Ledger', to: 'Payment', type: 'composition', toMult: '*' },
    { from: 'Expense', to: 'Strategy', type: 'association', directed: true },
    { from: 'Equal', to: 'Strategy', type: 'implements' },
    { from: 'Exact', to: 'Strategy', type: 'implements' },
    { from: 'Percent', to: 'Strategy', type: 'implements' },
    { from: 'Shares', to: 'Strategy', type: 'implements' }
  ];
  var cd = k.classDiagram({ label: 'expense-sharing classes', classes: classes, relations: rels, maxBox: 200 });
  var note = p33Note(k);
  cd.onClass(function (id) {
    var r = P33_ROLE[id], m = {};
    Object.keys(P33_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Thirteen classes. <b>SplitService</b> holds the groups; each <b>Group</b> owns a <b>Ledger</b> of expenses and payments and a <b>BalanceSheet</b> built from it. Each <b>Expense</b> keeps its <b>SplitStrategy</b>, one of four records. <b>DebtSimplifier</b> reads net balances only. Tap a class.');
});

/* ================= split a bill (same rules as Splitwise.java) ================= */
var P33_PEOPLE = ['Asha', 'Ben', 'Chen'];
var P33_DEF = { equal: '', exact: '50 30 20', percent: '33.33 33.33 33.34', shares: '1 2 3' };

/* "100", "100.5", "100.50" -> paise, or null */
function p33Paise(str) {
  var m = /^\s*(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(String(str));
  if (!m) return null;
  return +m[1] * 100 + (m[2] ? +(m[2] + '0').slice(0, 2) : 0);
}
/* largest remainder: floor shares, leftover paise to the largest remainders, ties to the earlier name */
function p33ByWeights(total, w) {
  var W = w.reduce(function (a, b) { return a + b; }, 0), n = w.length, base = [], rem = [], given = 0;
  for (var i = 0; i < n; i++) { base.push(Math.floor(total * w[i] / W)); rem.push(total * w[i] % W); given += base[i]; }
  var order = w.map(function (_, i) { return i; }).sort(function (a, b) { return rem[b] - rem[a] || a - b; });
  var extra = w.map(function () { return 0; }), rank = w.map(function () { return 0; });
  order.forEach(function (i, r) { rank[i] = r + 1; });
  for (var j = 0; j < total - given; j++) extra[order[j]] = 1;
  return { W: W, base: base, rem: rem, extra: extra, rank: rank, left: total - given, share: base.map(function (b, i) { return b + extra[i]; }) };
}
/* returns { err } or { rows, res, weights } */
function p33DoSplit(type, total, text) {
  if (type === 'equal') return { res: p33ByWeights(total, [1, 1, 1]), weights: [1, 1, 1], inputs: ['1 part', '1 part', '1 part'] };
  var parts = String(text).split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 3) return { err: 'Type three values, one each for Asha, Ben and Chen.' };
  if (type === 'exact') {
    var am = parts.map(p33Paise);
    if (am.some(function (x) { return x == null; })) return { err: 'Exact amounts are rupees with at most two decimals, such as 50 or 33.34.' };
    var sum = am.reduce(function (a, b) { return a + b; }, 0);
    if (sum !== total) return { err: 'Refused: exact amounts add up to ' + p33Rs(sum) + ', not ' + p33Rs(total) + '. Nothing is recorded; the app asks the person to fix the numbers.' };
    return { exact: am, inputs: am.map(p33Rs) };
  }
  if (type === 'percent') {
    var bp = parts.map(function (p) { var v = p33Paise(p); return v; });
    if (bp.some(function (x) { return x == null || x > 10000; })) return { err: 'Percents are numbers from 0 to 100 with at most two decimals, such as 33.33.' };
    var s = bp.reduce(function (a, b) { return a + b; }, 0);
    if (s !== 10000) return { err: 'Refused: percents add up to ' + (s / 100).toFixed(2) + '%, not 100%. Stored as basis points, that is ' + s + ' instead of 10000.' };
    return { res: p33ByWeights(total, bp), weights: bp, inputs: bp.map(function (b) { return (b / 100).toFixed(2) + '%'; }) };
  }
  var sh = parts.map(function (p) { return /^\d{1,3}$/.test(p) ? +p : null; });
  if (sh.some(function (x) { return x == null; })) return { err: 'Shares are whole numbers from 0 to 999, such as 2 1 1.' };
  if (sh[0] + sh[1] + sh[2] === 0) return { err: 'Refused: the shares add up to 0, so nobody would pay anything.' };
  return { res: p33ByWeights(total, sh), weights: sh, inputs: sh.map(function (x) { return x + (x === 1 ? ' share' : ' shares'); }) };
}

DSA.viz('p33-split', function (body, k) {
  var type = 'equal', amountText = '100.00', valText = '';
  var svg = k.s('svg', { viewBox: '0 0 440 64', role: 'img', 'aria-label': 'the bill split into three shares' });
  var cards = k.h('div', { class: 'p33-cards' });
  var vars = k.vars();
  var note = p33Note(k);
  var fAmount = k.input({ label: 'Amount (₹)', value: amountText, width: 120, help: 'The bill, in rupees with up to two decimals. The code turns it into whole paise at once (₹100.00 is 10000). Try 100.01 or 0.20 to see more than one leftover paisa.', on: function (v) { amountText = v; draw(); } });
  var fVals = k.input({ label: 'Values for Asha, Ben, Chen', value: valText, width: 200, help: 'One value per person: rupees for exact, percents for percent, whole numbers for shares. Make them not add up (exact 50 30 10, percent 30 30 30) to see the split refused before anything is recorded.', on: function (v) { valText = v; draw(); } });
  var seg = k.seg([['equal', 'Equal'], ['exact', 'Exact'], ['percent', 'Percent'], ['shares', 'Shares']], type, function (v) {
    type = v; valText = P33_DEF[v]; fVals.input.value = valText; draw();
  }, { name: 'Split type', help: 'Which split strategy the expense uses. Each one reads different values and has its own checks. Equal, percent and shares divide, so they use the same largest-remainder method; exact divides nothing, so it only checks the sum.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(fAmount, fVals));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(cards);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'got a leftover paisa'], ['done', 'rounded-down share only'], ['bad', 'refused']]));

  function bar(shares, extra) {
    svg.textContent = '';
    var total = shares.reduce(function (a, b) { return a + b; }, 0), x = 4, W = 432;
    shares.forEach(function (sh, i) {
      var w = total ? sh / total * W : W / 3;
      svg.appendChild(k.s('rect', { class: 'p33-seg ' + (extra[i] ? 's-active' : 's-done'), x: x, y: 6, width: Math.max(0, w), height: 34, rx: 4 }));
      if (w > 28) p33Text(k, svg, 'p33-segt', x + w / 2, 23, P33_PEOPLE[i][0]);
      x += w;
    });
    p33Text(k, svg, 'p33-lbl', 4, 54, '0', 'start');
    p33Text(k, svg, 'p33-lbl', 436, 54, p33Rs(total), 'end');
  }
  function draw() {
    var total = p33Paise(amountText);
    fVals.classList.toggle('p33-hide', type === 'equal');
    fAmount.bad(total == null || total === 0);
    cards.textContent = '';
    if (total == null || total === 0) {
      svg.textContent = ''; vars.set({ total: '?' });
      note.say('Type an amount above zero, in rupees with at most two decimals, such as <code>100</code> or <code>99.99</code>.');
      return;
    }
    var r = p33DoSplit(type, total, valText);
    fVals.bad(!!r.err);
    if (r.err) {
      svg.textContent = '';
      vars.set({ 'total (paise)': total, 'shares (paise)': 'none' });
      cards.appendChild(k.h('div', { class: 'p33-card s-bad', html: '<h5><span>InvalidSplit</span><span class="p33-chip">nothing recorded</span></h5><div class="p33-why">' + r.err + '</div>' }));
      note.say('<b>Validation happens before anything changes.</b> The split rule checks its own input; a refused expense never reaches the ledger, so there is nothing to undo.');
      return;
    }
    if (r.exact) {
      bar(r.exact, [0, 0, 0]);
      vars.set({ 'total (paise)': total, 'shares (paise)': r.exact.join(' + '), 'leftover paise': 0 });
      r.exact.forEach(function (a, i) {
        cards.appendChild(k.h('div', { class: 'p33-card s-done', html: '<h5><span>' + P33_PEOPLE[i] + '</span><span class="p33-chip">' + p33Rs(a) + '</span></h5><div class="p33-why">Typed as ' + r.inputs[i] + '. Exact splits divide nothing, so there is no remainder.</div>' }));
      });
      note.say('<b>Exact.</b> The amounts add up to ' + p33Rs(total) + ', so the split is accepted as typed. ' + (r.exact[0] ? 'Asha paid, so her own ' + p33Rs(r.exact[0]) + ' is not a debt; Ben owes her ' + p33Rs(r.exact[1]) + ' and Chen ' + p33Rs(r.exact[2]) + '.' : ''));
      return;
    }
    var s = r.res;
    bar(s.share, s.extra);
    vars.set({ 'total (paise)': total, 'shares (paise)': s.share.join(' + '), 'leftover paise': s.left });
    s.share.forEach(function (sh, i) {
      var exactP = total * r.weights[i] / s.W;
      var why = 'Weight ' + r.inputs[i] + ' of ' + (type === 'percent' ? '100%' : s.W) + '. Exact share ' + (exactP / 100).toFixed(4) + ', rounded down ' + p33Rs(s.base[i]) + '. Remainder ranks ' + ordinal(s.rank[i]) + '.' + (s.extra[i] ? ' Gets 1 leftover paisa.' : '');
      cards.appendChild(k.h('div', { class: 'p33-card ' + (s.extra[i] ? 's-active' : 's-done'), html: '<h5><span>' + P33_PEOPLE[i] + '</span><span class="p33-chip">' + p33Rs(sh) + '</span></h5><div class="p33-why">' + why + '</div>' }));
    });
    /* what an app using doubles and rounding each share would store */
    var dbl = r.weights.map(function (w) { return Math.round(total / 100 * w / s.W * 100) / 100; });
    var dsum = Math.round(dbl.reduce(function (a, b) { return a + b; }, 0) * 100);
    var tie = type === 'equal' || (s.left && s.rem.filter(function (x) { return x === s.rem[s.rank.indexOf(1)]; }).length > 1);
    var who = s.extra.map(function (e, i) { return e ? P33_PEOPLE[i] : null; }).filter(Boolean);
    note.say('Rounded down, the shares add up to ' + p33Rs(total - s.left) + ', so <b>' + s.left + (s.left === 1 ? ' paisa' : ' paise') + '</b> ' + (s.left === 1 ? 'is' : 'are') + ' left over' +
      (s.left ? ' and go' + (s.left === 1 ? 'es' : '') + ' to ' + who.join(' and ') + (tie ? ': the remainders tie, so the earlier name wins.' : ': the largest remainder' + (s.left > 1 ? 's' : '') + ' first.') : '.') +
      ' Total: ' + p33Rs(s.share[0] + s.share[1] + s.share[2]) + ', exact. ' +
      (dsum !== total ? 'With doubles rounded to two places each, the shares would be ' + dbl.map(function (d) { return d.toFixed(2); }).join(' + ') + ' = <b>' + (dsum / 100).toFixed(2) + '</b>: ' + p33Rs(Math.abs(total - dsum)) + (dsum < total ? ' lost.' : ' invented.') : 'Here doubles rounded to two places happen to add up too, but not for every amount: try ₹100 equally.'));
  }
  function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : 'rd'); }
  draw();
});

/* ================= flows ================= */
DSA.viz('p33-flows', function (body, k) {
  var A = [{ id: 'a', name: 'App' }, { id: 's', name: 'SplitService', short: 'Service' }, { id: 'g', name: 'Group' }, { id: 'r', name: 'SplitStrategy', short: 'Rule' }, { id: 'l', name: 'Ledger' }];
  var FLOWS = {
    add: { intro: 'Add an expense: Asha paid ₹6,000 for the hotel, split equally between Asha, Ben, Chen and Dev.', msgs: [
      { from: 'a', to: 's', text: 'addExpense(goa)', note: 'The request: group Goa trip, payer Asha, amount 600000 paise, an EqualSplit of the four, and an idempotency key from the phone.' },
      { from: 's', to: 'g', text: 'add(id 1, ...)', note: 'The service gives the expense an id and hands it to the group. The group method is synchronized: it now holds the group\'s lock.' },
      { from: 'g', to: 'g', text: 'check members', kind: 'self', note: 'Asha and all four participants are members. A non-member would be refused here, before anything changes.' },
      { from: 'g', to: 'r', text: 'shares(600000)', note: 'The split rule works out the shares and validates its own input.' },
      { from: 'r', to: 'g', text: '150000 x 4', kind: 'return', note: '₹1,500 each, adding up to the total exactly. No leftover paise this time.' },
      { from: 'g', to: 'l', text: 'append(Recorded)', note: 'One ledger entry: "expense 1, version 1, recorded". The ledger is append-only.' },
      { from: 'g', to: 'g', text: 'apply 3 debts', kind: 'self', note: 'Ben, Chen and Dev each owe Asha ₹1,500. Asha\'s own share is not a debt. Pairwise and net balances move together; the nets still sum to zero.' },
      { from: 'g', to: 's', text: 'Expense v1', kind: 'return', note: 'The lock is released when the method returns.' },
      { from: 's', to: 'a', text: '201 Created', kind: 'return', note: 'The app shows "you lent ₹4,500". A repeat of the same request key would return the same expense, not add a second one.' }
    ] },
    settle: { intro: 'Settle up: Dev paid Asha ₹1,500 in cash and records it.', msgs: [
      { from: 'a', to: 's', text: 'settleUp(dev, asha)', note: 'A payment of 150000 paise from Dev to Asha, in the Goa group.' },
      { from: 's', to: 'g', text: 'settle(...)', note: 'Under the group lock.' },
      { from: 'g', to: 'g', text: 'amount > 0, members', kind: 'self', note: 'A zero or negative payment is refused, and so is paying yourself or a non-member.' },
      { from: 'g', to: 'l', text: 'append(Payment)', note: 'A PaymentRecorded entry. It is applied as "Asha owes Dev ₹1,500", which cancels that much of Dev\'s debt to Asha.' },
      { from: 'g', to: 'g', text: 'dev owes asha: 0', kind: 'self', note: 'Dev owed Asha ₹1,500 for the hotel; now that pair is zero. Dev still owes Ben and Chen.' },
      { from: 'g', to: 's', text: 'ok', kind: 'return', note: 'Done. A cash payment needs no states: the app only writes down what already happened.' },
      { from: 's', to: 'a', text: '201', kind: 'return', note: 'Paying more than you owe is allowed: the pair flips, and the other person now owes you.' }
    ] },
    edit: { intro: 'Edit: the hotel was really ₹6,400. Version 1 must be undone exactly and version 2 recorded.', msgs: [
      { from: 'a', to: 's', text: 'edit(1, 640000)', note: 'The request carries the version the editor saw (If-Match: 1), so an edit of a stale version could be refused.' },
      { from: 's', to: 'g', text: 'edit(1, ...)', note: 'Under the group lock.' },
      { from: 'g', to: 'r', text: 'shares(640000)', note: 'The new version is built and validated first. If the split were invalid, the edit would stop here with nothing changed.' },
      { from: 'r', to: 'g', text: '160000 x 4', kind: 'return', note: '₹1,600 each.' },
      { from: 'g', to: 'l', text: 'append(Reversed v1)', note: 'A reversal adds version 1\'s debts the other way round: Asha owes Ben, Chen and Dev ₹1,500 each, which cancels them.' },
      { from: 'g', to: 'l', text: 'append(Recorded v2)', note: 'Then version 2: Ben, Chen and Dev each owe Asha ₹1,600.' },
      { from: 'g', to: 'g', text: 'net: +100 each', kind: 'self', note: 'The net effect is ₹100 more owed by each of the three. Version 1 is still in the ledger, so "what changed?" has an answer.' },
      { from: 'g', to: 'a', text: 'Expense v2', kind: 'return', note: 'Delete works the same way with only the reversal; restore appends the last version again.' }
    ] },
    leave: { intro: 'Leave with a balance: Dev taps "leave group" while he still owes Chen ₹2,000 for scuba.', msgs: [
      { from: 'a', to: 's', text: 'leave(goa, dev)', note: 'Dev asks to leave the Goa trip group.' },
      { from: 's', to: 'g', text: 'leave(dev)', note: 'Under the group lock, so no expense can be added between the check and the removal.' },
      { from: 'g', to: 'g', text: 'pairs with dev', kind: 'self', note: 'The check is every pairwise balance involving Dev, not only his net. Even a net of zero is not enough if he owes one person and is owed by another.' },
      { from: 'g', to: 's', text: 'Refused', kind: 'return', note: '"dev still has balances in Goa trip: settle up first". The members list is unchanged.' },
      { from: 's', to: 'a', text: '409 Conflict', kind: 'return', note: 'The app shows the open balances: Dev owes Chen ₹2,000, and offers "record a payment".' }
    ] }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['add', 'Add expense'], ['settle', 'Settle up'], ['edit', 'Edit'], ['leave', 'Leave, refused']], 'add', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Add shows the split rule and the ledger; settle up shows a payment as one more entry; edit shows a reversal plus a new version; leave shows a refusal because a balance is still open.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'expense flow', actors: A, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('add');
});

/* ================= debt simplification ================= */
var P33_NAMES = ['Asha', 'Ben', 'Chen', 'Dev', 'Esha'];
var P33_SCEN = {
  trip: { expenses: [
    { by: 0, amt: 4000, among: [0, 1, 2, 3], what: 'hotel' },
    { by: 1, amt: 1500, among: [1, 2, 4], what: 'dinner' },
    { by: 2, amt: 600, among: [2, 3], what: 'taxi' },
    { by: 3, amt: 3000, among: [3, 4], what: 'scuba' },
    { by: 4, amt: 800, among: [0, 4], what: 'drinks' }
  ] },
  notmin: { pairs: [[0, 4, 50], [0, 3, 40], [1, 4, 30], [1, 3, 30], [1, 2, 20]] }
};
/* pairwise balances from expenses (whole rupees, amounts chosen to divide evenly): [[from, to, amount]] */
function p33Pairs(expenses) {
  var M = {};
  expenses.forEach(function (e) {
    var sh = e.amt / e.among.length;
    e.among.forEach(function (u) {
      if (u === e.by) return;
      var a = Math.min(u, e.by), b = Math.max(u, e.by), key = a + '-' + b;
      M[key] = (M[key] || 0) + (u === a ? sh : -sh);   // + means a owes b
    });
  });
  var out = [];
  Object.keys(M).forEach(function (key) {
    var ab = key.split('-').map(Number), v = M[key];
    if (v > 0) out.push([ab[0], ab[1], v]); else if (v < 0) out.push([ab[1], ab[0], -v]);
  });
  return out;
}
function p33Nets(pairs) {
  var n = [0, 0, 0, 0, 0];
  pairs.forEach(function (p) { n[p[0]] -= p[2]; n[p[1]] += p[2]; });
  return n;
}
/* greedy with two heaps (sorted arrays stand in for heaps: same pop order, ties by name) */
function p33Greedy(net) {
  var steps = [], cr = [], db = [];
  net.forEach(function (v, i) { if (v > 0) cr.push([v, i]); else if (v < 0) db.push([-v, i]); });
  function top(h) { h.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }); return h.shift(); }
  var left = net.slice();
  while (cr.length && db.length) {
    var before = { cr: cr.slice().sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }), db: db.slice().sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }) };
    var c = top(cr), d = top(db), m = Math.min(c[0], d[0]);
    if (c[0] > m) cr.push([c[0] - m, c[1]]);
    if (d[0] > m) db.push([d[0] - m, d[1]]);
    left[c[1]] -= m; left[d[1]] += m;
    steps.push({ from: d[1], to: c[1], amt: m, heaps: before, left: left.slice() });
  }
  return steps;
}
/* exact minimum: people with a balance minus the most zero-sum groups (tries every subset) */
function p33Fewest(net) {
  var v = net.filter(function (x) { return x; }), n = v.length, full = (1 << n) - 1, sum = [0], g = [0];
  for (var m = 1; m <= full; m++) {
    var low = 31 - Math.clz32(m & -m);
    sum[m] = sum[m & (m - 1)] + v[low];
    var best = 0;
    for (var i = 0; i < n; i++) if (m >> i & 1) best = Math.max(best, g[m ^ (1 << i)]);
    g[m] = best + (sum[m] === 0 ? 1 : 0);
  }
  return n - g[full];
}

DSA.viz('p33-simplify', function (body, k) {
  var CX = 220, CY = 168, R = 128, NR = 20;
  var POS = P33_NAMES.map(function (_, i) { var a = (-90 + 72 * i) * Math.PI / 180; return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a), ux: Math.cos(a), uy: Math.sin(a) }; });
  var svg = k.s('svg', { viewBox: '0 0 440 336', role: 'img', 'aria-label': 'five friends with debts between them' });
  var vars = k.vars();
  var scen = 'trip', seed = 7, rnd = null;
  function heapText(h) { return h.length ? h.map(function (x) { return P33_NAMES[x[1]][0] + ' ' + x[0]; }).join(', ') : 'empty'; }

  function edge(g, f, t, amt, state, label) {
    var A = POS[f], B = POS[t], dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy), ux = dx / d, uy = dy / d;
    var x1 = A.x + ux * (NR + 2), y1 = A.y + uy * (NR + 2), x2 = B.x - ux * (NR + 3), y2 = B.y - uy * (NR + 3);
    var cls = state ? ' s-' + state : '';
    g.appendChild(k.s('path', { class: 'g-edge' + cls, d: 'M' + x1 + ',' + y1 + 'L' + (x2 - ux * 8) + ',' + (y2 - uy * 8) }));
    var px = -uy, py = ux;
    g.appendChild(k.s('path', { class: 'p33-ah' + cls, d: 'M' + x2 + ',' + y2 + 'L' + (x2 - ux * 11 + px * 5.5) + ',' + (y2 - uy * 11 + py * 5.5) + 'L' + (x2 - ux * 11 - px * 5.5) + ',' + (y2 - uy * 11 - py * 5.5) + 'Z' }));
    if (label) {
      var mx = x1 + (x2 - x1) * 0.5 + px * 10, my = y1 + (y2 - y1) * 0.5 + py * 10;
      var t = k.s('text', { class: 'g-wt', x: mx, y: my });
      t.textContent = amt; g.appendChild(t);
    }
  }
  function draw(f, i, frames, say) {
    svg.textContent = '';
    var gE = k.s('g'), gN = k.s('g');
    svg.appendChild(gE); svg.appendChild(gN);
    f.pairs.forEach(function (p) { edge(gE, p[0], p[1], p[2], f.pairState, f.pairState !== 'dim'); });
    f.pays.forEach(function (p, j) { edge(gE, p.from, p.to, p.amt, j === f.pays.length - 1 && f.newPay ? 'active' : 'path', true); });
    P33_NAMES.forEach(function (nm, u) {
      var P = POS[u], st = f.node[u];
      var g = k.s('g', { class: 'g-node' + (st ? ' s-' + st : ''), transform: 'translate(' + P.x + ',' + P.y + ')' });
      g.appendChild(k.s('circle', { r: NR }));
      var t = k.s('text'); t.textContent = nm[0]; g.appendChild(t);
      gN.appendChild(g);
      if (f.net) {
        var v = f.net[u], bx = P.x + P.ux * (NR + 28), by = P.y + P.uy * (NR + 13);
        var cls = v > 0 ? 's-done' : v < 0 ? 's-compare' : 's-dim';
        p33Text(k, gN, 'p33-net ' + cls, bx, by, (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v));
      }
    });
    vars.set(f.vars);
  }
  var player;
  function build() {
    var pairs, expenses = null, story;
    if (scen === 'trip') { expenses = P33_SCEN.trip.expenses; story = 'Five friends, five expenses'; }
    else if (scen === 'notmin') { pairs = P33_SCEN.notmin.pairs; story = 'Five pairwise debts'; }
    else {
      for (var tries = 0; tries < 80; tries++) {
        var r = k.rng(seed + tries * 101), ex = [];
        var nE = 4 + Math.floor(r() * 2);
        for (var e = 0; e < nE; e++) {
          var by = Math.floor(r() * 5), among = [by];
          P33_NAMES.forEach(function (_, u) { if (u !== by && r() < 0.5) among.push(u); });
          if (among.length < 2) among.push((by + 1 + Math.floor(r() * 4)) % 5);
          ex.push({ by: by, amt: 60 * (2 + Math.floor(r() * 30)), among: among.sort(), what: 'expense ' + (e + 1) });
        }
        var pp = p33Pairs(ex);
        var gs = p33Greedy(p33Nets(pp)).length;
        if (pp.length >= 4 && pp.length <= 6 && gs >= 2 && gs < pp.length) { expenses = ex; break; }
      }
      story = 'A random trip with ' + expenses.length + ' expenses';
    }
    if (expenses) pairs = p33Pairs(expenses);
    var net = p33Nets(pairs), steps = p33Greedy(net), best = p33Fewest(net);
    var people = net.filter(function (v) { return v; }).length;
    var frames = [], none = [null, null, null, null, null];
    function nodeStates(nt, act) { return nt.map(function (v, u) { return act && act.indexOf(u) >= 0 ? 'active' : v > 0 ? 'done' : v < 0 ? 'compare' : null; }); }
    var exText = expenses ? expenses.map(function (e) { return P33_NAMES[e.by] + ' paid ' + p33R(e.amt) + ' for ' + e.among.map(function (u) { return P33_NAMES[u]; }).join(', '); }).join('; ') + '.' : '';
    frames.push({ pairs: pairs, pairState: null, pays: [], node: none, net: null,
      vars: { 'pairwise debts': pairs.length, payments: 0 },
      note: '<b>' + story + '.</b> ' + exText + ' Each arrow is a <b>pairwise balance</b> after both directions cancel: "the tail owes the head this many rupees". Settling them as they are would take <b>' + pairs.length + ' payments</b>.' });
    frames.push({ pairs: pairs, pairState: 'dim', pays: [], node: nodeStates(net), net: net,
      vars: { 'pairwise debts': pairs.length, 'creditors (heap)': heapText(steps.length ? steps[0].heaps.cr : []), 'debtors (heap)': heapText(steps.length ? steps[0].heaps.db : []), payments: 0 },
      note: '<b>Net balances.</b> Add up each person\'s arrows: owed minus owing. Green is owed money, orange owes money' + (net.indexOf(0) >= 0 ? '; ' + net.map(function (v, u) { return v ? null : P33_NAMES[u]; }).filter(Boolean).join(' and ') + ' paid exactly their share, so they drop out' : '') + '. The nets sum to zero. Creditors go into one max-heap, debtors into another.' });
    var pays = [];
    steps.forEach(function (s, j) {
      pays = pays.concat([{ from: s.from, to: s.to, amt: s.amt }]);
      var last = j === steps.length - 1;
      frames.push({ pairs: pairs, pairState: 'dim', pays: pays, newPay: true, node: nodeStates(s.left, [s.from, s.to]), net: s.left,
        vars: { 'pairwise debts': pairs.length, 'creditors (heap)': heapText(last ? [] : steps[j + 1].heaps.cr), 'debtors (heap)': heapText(last ? [] : steps[j + 1].heaps.db), payments: j + 1 },
        note: 'Step ' + (j + 1) + ': pop the biggest debtor, <b>' + P33_NAMES[s.from] + '</b> (owes ' + s.heaps.db[0][0] + '), and the biggest creditor, <b>' + P33_NAMES[s.to] + '</b> (owed ' + s.heaps.cr[0][0] + '). ' + P33_NAMES[s.from] + ' pays ' + P33_NAMES[s.to] + ' <b>' + p33R(s.amt) + '</b>, the smaller of the two, which settles ' +
          (s.heaps.db[0][0] === s.heaps.cr[0][0] ? 'both.' : (s.heaps.db[0][0] < s.heaps.cr[0][0] ? P33_NAMES[s.from] : P33_NAMES[s.to]) + '; the other goes back into its heap with what is left.') });
    });
    var verdict = steps.length === best ? 'Here greedy found the minimum: <b>' + best + '</b>, checked by trying every subset.' :
      'But the minimum is <b>' + best + '</b>: some people\'s balances cancel within a smaller group' + (scen === 'notmin' ? ' (here {Ben, Esha} and {Asha, Chen, Dev})' : '') + ', and greedy, always taking the biggest pair, splits those groups. Finding the true minimum is NP-hard in general.';
    frames.push({ pairs: pairs, pairState: 'dim', pays: pays, newPay: false, node: nodeStates(net.map(function () { return 0; })), net: null,
      vars: { 'pairwise debts': pairs.length, payments: steps.length, minimum: best },
      note: '<b>' + pairs.length + ' debts became ' + steps.length + ' payments</b>, and every net is now zero. ' + people + ' people had a balance, so greedy could need at most ' + (people - 1) + '. ' + verdict });
    player.set(frames);
  }
  var segEl = k.seg([['trip', 'Trip'], ['notmin', 'Greedy is not minimal'], ['random', 'Random trip']], scen, function (v) { scen = v; build(); }, {
    name: 'Example',
    help: 'Which debts to simplify. Trip is five friends and five expenses: eight pairwise debts become three payments. "Greedy is not minimal" is a case where greedy makes four payments though three are enough. Random trip makes up new expenses each time you press Random.'
  });
  body.appendChild(k.tools(segEl, k.button('Random', function () { seed += 1; scen = 'random'; segEl.set('random'); build(); })));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.legend([['done', 'owed money'], ['compare', 'owes money'], ['active', 'picked this step'], ['path', 'suggested payment'], ['', 'settled (net 0)']]));
  player = k.player({ frames: [], interval: 1800, draw: draw });
  build();
});

/* ================= states ================= */
DSA.viz('p33-states', function (body, k) {
  var holder = k.h('div'), vars = k.vars(), noteHolder = k.h('div'), rowHolder = k.h('div');
  var MACHINES = {
    expense: function () {
      var version = 1, entries = 1;
      var sm = k.stateMachine({
        label: 'the life of an expense',
        states: [{ id: 'active', name: 'Active', x: 110, y: 70, initial: true }, { id: 'deleted', name: 'Deleted', x: 330, y: 70, final: false }],
        transitions: [
          { from: 'active', to: 'active', event: 'edit', guard: 'split valid', side: 'bottom', action: function () { version++; entries += 2; }, note: 'A new version: the ledger gets a reversal of the old version and the new version (2 entries). An invalid split is refused before either is written.' },
          { from: 'active', to: 'deleted', event: 'delete', action: function () { entries += 1; }, note: 'One reversal entry. The expense stops counting in the balances, but its versions stay in the ledger.' },
          { from: 'deleted', to: 'active', event: 'restore', action: function () { entries += 1; }, note: 'The last version is recorded again (1 entry), so undo is one more append.' }
        ]
      });
      function sync() { vars.set({ version: version, 'ledger entries': entries }); }
      sm.on(function (res) { if (res.reset) { version = 1; entries = 1; } sync(); });
      sync();
      return { sm: sm, events: ['edit', 'delete', 'restore'],
        say: function (res) { if (!res.ok && res.from === 'deleted' && res.event === 'delete') return '<b>Refused.</b> It is already deleted. A second delete (a double tap, a retried request) must not append a second reversal, or the balances would move twice.'; if (!res.ok && res.event === 'edit') return '<b>Refused.</b> A deleted expense cannot be edited: restore it first. Nothing is written to the ledger.'; return null; } };
    },
    payment: function () {
      var entries = 0;
      var sm = k.stateMachine({
        label: 'the life of a payment made in the app',
        states: [
          { id: 'created', name: 'Created', x: 90, y: 50, initial: true },
          { id: 'pending', name: 'Pending', x: 320, y: 50 },
          { id: 'failed', name: 'Failed', x: 90, y: 200, final: true },
          { id: 'done', name: 'Completed', x: 320, y: 200, final: true }
        ],
        transitions: [
          { from: 'created', to: 'pending', event: 'submit', note: 'Sent to the payment provider with the payment id as its idempotency key. Nothing is in the ledger yet.' },
          { from: 'created', to: 'failed', event: 'cancel', note: 'The payer changed their mind before sending. Nothing to undo.' },
          { from: 'pending', to: 'done', event: 'succeed', action: function () { entries++; }, note: 'The provider confirms. Now, and only now, a PaymentRecorded entry goes into the ledger and the debt shrinks.' },
          { from: 'pending', to: 'failed', event: 'fail', note: 'Declined or timed out with a definite failure. The balances never changed, so there is nothing to reverse.' }
        ]
      });
      function sync() { vars.set({ 'ledger entries': entries }); }
      sm.on(function (res) { if (res.reset) entries = 0; sync(); });
      sync();
      return { sm: sm, events: ['submit', 'succeed', 'fail', 'cancel'],
        say: function (res) { if (!res.ok && res.event === 'succeed' && res.from === 'done') return '<b>Refused.</b> Already completed. The provider sent the same confirmation twice; recording it again would count the payment twice. Ledger entries stay at ' + entries + '.'; if (!res.ok && res.event === 'succeed' && res.from === 'failed') return '<b>Refused.</b> Failed is final. A late "success" for a payment already marked failed needs a person to look at it, not a silent change.'; return null; } };
    }
  };
  var HELP = 'Each button sends one event to the lifecycle you picked; Reset starts again. An event with no arrow from the current state is refused and the state flashes red. Expense: edit keeps it Active with a new version, delete and restore move between the two states, and edit or delete on a deleted expense is refused; watch the ledger only grow. Payment: only succeed writes to the ledger; try succeed twice, or succeed after fail, as a repeated or late message from the provider would.';
  function load(key) {
    var m = MACHINES[key]();
    var btns = k.stateButtons(m.sm, m.events, { name: 'Event buttons', help: HELP, say: m.say });
    rowHolder.textContent = ''; rowHolder.appendChild(btns.row);
    holder.textContent = ''; holder.appendChild(m.sm.el);
    noteHolder.textContent = ''; noteHolder.appendChild(btns.note);
  }
  body.appendChild(k.tools(k.seg([['expense', 'An expense'], ['payment', 'A payment in the app']], 'expense', load, {
    name: 'Which lifecycle',
    help: 'An expense has a small lifecycle: active or deleted, with edits as new versions. A payment made inside the app (an extension) waits for a payment provider, so it has a real one: created, pending, then completed or failed.'
  })));
  body.appendChild(rowHolder);
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  body.appendChild(noteHolder);
  load('expense');
});

/* ================= the lost update, and three fixes ================= */
DSA.viz('p33-race', function (body, k) {
  var T = [{ id: 'a', name: 'Thread 1 (Ben)', short: 'Thread 1' }, { id: 'b', name: 'Thread 2 (Chen)', short: 'Thread 2' }];
  var RUNS = {
    nolock: { actors: T.concat([{ id: 'm', name: 'Balances' }]), intro: 'Asha\'s net is ₹0. Ben adds "Lunch ₹300, Ben and Asha" (Asha owes ₹150) and Chen adds "Cab ₹200, Chen and Asha" (Asha owes ₹100), at the same moment. Each thread updates Asha\'s net by read, add, write.', msgs: [
      { from: 'a', to: 'm', text: 'get(asha)', note: 'Thread 1 reads Asha\'s net.' },
      { from: 'm', to: 'a', text: '0', kind: 'return', note: '₹0.' },
      { from: 'b', to: 'm', text: 'get(asha)', note: 'Thread 2 reads it too, before thread 1 has written.' },
      { from: 'm', to: 'b', text: '0', kind: 'return', note: 'Also ₹0. Both threads now hold an old value.' },
      { from: 'a', to: 'm', text: 'put(asha, -150)', note: 'Thread 1 writes 0 − 150. It also adds +150 to Ben.', v: { asha: -150, sum: 0 } },
      { from: 'b', to: 'm', text: 'put(asha, -100)', note: 'Thread 2 writes 0 − 100 over it, and adds +100 to Chen. Thread 1\'s −150 is lost: a <b>lost update</b>. Asha\'s net should be −₹250, and the nets now sum to +₹150: money from nowhere.', v: { asha: -100, sum: 150 } }
    ] },
    lock: { actors: T.concat([{ id: 'l', name: 'Group lock', short: 'Lock' }, { id: 'm', name: 'Balances' }]), intro: 'The same two expenses, with one lock per group. Every change to the Goa group holds its lock.', msgs: [
      { from: 'a', to: 'l', text: 'lock(goa)', note: 'Thread 1 takes the group lock.' },
      { from: 'b', to: 'l', text: 'lock(goa)', note: 'Thread 2 asks for the same lock and waits. A thread adding to another group would not wait.' },
      { from: 'a', to: 'm', text: 'get(asha): 0', note: 'Thread 1 reads ₹0.' },
      { from: 'a', to: 'm', text: 'put(asha, -150)', note: 'And writes −150 (and +150 to Ben), with nobody in between.', v: { asha: -150, sum: 0 } },
      { from: 'a', to: 'l', text: 'unlock', note: 'Thread 1 is done.' },
      { from: 'l', to: 'b', text: 'you have it', kind: 'return', note: 'Now thread 2 gets the lock.' },
      { from: 'b', to: 'm', text: 'get(asha): -150', note: 'It reads the up-to-date −150.' },
      { from: 'b', to: 'm', text: 'put(asha, -250)', note: '−150 − 100 = −250, and +100 to Chen. Correct, and the nets sum to zero.', v: { asha: -250, sum: 0 } },
      { from: 'b', to: 'l', text: 'unlock', note: 'In a database the same lock is <code>SELECT … FROM groups WHERE id = ? FOR UPDATE</code> at the start of the transaction.' }
    ] },
    atomic: { actors: T.concat([{ id: 'm', name: 'Balances' }]), intro: 'The same two expenses, with atomic updates: each change to a number is one step that nothing can split, such as ConcurrentHashMap.merge or UPDATE … SET amount = amount + d.', msgs: [
      { from: 'a', to: 'm', text: 'merge(asha, -150)', note: 'Read, add and write happen as one step inside the map.', v: { asha: -150, sum: -150 } },
      { from: 'b', to: 'm', text: 'merge(asha, -100)', note: 'Thread 2\'s step starts from −150, so the result is −250. No update is lost.', v: { asha: -250, sum: -250 } },
      { from: 'a', to: 'm', text: 'merge(ben, +150)', note: 'But an expense changes several numbers. Between thread 1\'s two merges, a reader saw Asha changed and Ben not: the nets summed to −₹150 for a moment.', v: { asha: -250, sum: -100 } },
      { from: 'b', to: 'm', text: 'merge(chen, +100)', note: 'Now they sum to zero again. So the numbers of one expense must still change together: in one database transaction, or under the group lock.', v: { asha: -250, sum: 0 } }
    ] },
    ledger: { actors: T.concat([{ id: 'l', name: 'Ledger' }, { id: 'r', name: 'Reader' }]), intro: 'The same two expenses, appended to a ledger. Nobody reads and rewrites a balance; balances are sums over the ledger.', msgs: [
      { from: 'a', to: 'l', text: 'append(Lunch)', note: 'Thread 1 appends its entry (an INSERT). Appends never overwrite each other.' },
      { from: 'b', to: 'l', text: 'append(Cab)', note: 'Thread 2 appends its own. Both entries are there, in some order.' },
      { from: 'r', to: 'l', text: 'sum for asha', note: 'A reader adds up Asha\'s entries.' },
      { from: 'l', to: 'r', text: '-250', kind: 'return', note: 'Nothing can be lost, because nothing was overwritten.', v: { asha: -250, sum: 0 } },
      { from: 'r', to: 'r', text: 'cache it', kind: 'self', note: 'Summing a long ledger on every screen is slow, so real systems keep a balance cache too, updated in the same transaction as the append (or by one thread reading the ledger in order). The ledger stays the truth; the cache can always be rebuilt.' }
    ] }
  };
  var holder = k.h('div'), seq, msgs, vars = k.vars();
  body.appendChild(k.tools(k.seg([['nolock', 'No lock'], ['lock', 'Per-group lock'], ['atomic', 'Atomic updates'], ['ledger', 'Append to a ledger']], 'nolock', function (v) { load(v); }, {
    name: 'Version',
    help: 'The same two expenses, four ways. No lock shows the lost update; the other three are the fixes. Watch Asha\'s net (it should end at −₹250) and the sum of all nets (it should be ₹0) under the diagram.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var v = { asha: 0, sum: 0 };
    for (var j = 0; j <= f.i; j++) if (msgs[j].v) v = msgs[j].v;
    vars.set({ 'Asha\'s net (should be −₹250)': (v.asha < 0 ? '−₹' : '₹') + Math.abs(v.asha), 'sum of all nets': (v.sum < 0 ? '−₹' : '₹') + Math.abs(v.sum) });
  } });
  function load(key) {
    msgs = RUNS[key].msgs;
    seq = k.sequence({ label: 'two expenses at once', actors: RUNS[key].actors, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: RUNS[key].intro }].concat(msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('nolock');
});

/* ================= extensions ================= */
DSA.viz('p33-ext', function (body, k) {
  var POS = {
    Service: [110, 40], Recurring: [335, 40],
    Group: [110, 140], Feed: [335, 140],
    Ledger: [110, 240], Balances: [335, 240],
    Expense: [110, 340], Money: [335, 340],
    Strategy: [110, 440], Fx: [335, 440],
    Itemized: [110, 540]
  };
  var classes = [
    p33Cls(POS, 'Service', 'SplitService'),
    p33Cls(POS, 'Group', 'Group', null, ['- members']),
    p33Cls(POS, 'Ledger', 'Ledger', null, ['- entries']),
    p33Cls(POS, 'Balances', 'BalanceSheet', null, ['- pair, net']),
    p33Cls(POS, 'Expense', 'Expense', 'record', ['payer, amount']),
    p33Cls(POS, 'Strategy', 'SplitStrategy', 'interface', null, ['+ shares(total)']),
    p33Cls(POS, 'Recurring', 'RecurringExpense', null, ['- rule, nextRun']),
    p33Cls(POS, 'Feed', 'ActivityFeed', 'interface', null, ['+ onEntry(e)']),
    p33Cls(POS, 'Money', 'Money', 'record', ['minor, currency']),
    p33Cls(POS, 'Fx', 'FxRates', 'interface', null, ['+ rate(a, b, day)']),
    p33Cls(POS, 'Itemized', 'ItemizedSplit', 'record', ['items'])
  ];
  var rels = [
    { from: 'Service', to: 'Group', type: 'association', directed: true },
    { from: 'Group', to: 'Ledger', type: 'composition' },
    { from: 'Group', to: 'Balances', type: 'composition' },
    { from: 'Ledger', to: 'Expense', type: 'composition' },
    { from: 'Expense', to: 'Strategy', type: 'association', directed: true },
    { from: 'Itemized', to: 'Strategy', type: 'implements' },
    { from: 'Recurring', to: 'Service', type: 'dependency' },
    { from: 'Group', to: 'Feed', type: 'association', directed: true },
    { from: 'Expense', to: 'Money', type: 'association', directed: true },
    { from: 'Money', to: 'Fx', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'expense-sharing classes with extensions', classes: classes, relations: rels, maxBox: 210 });
  var CORE = ['Service', 'Group', 'Ledger', 'Balances', 'Expense', 'Strategy'], EXT = ['Recurring', 'Feed', 'Money', 'Fx', 'Itemized'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the service, the group with its ledger and balance sheet, the expense and its split strategy. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    currency: { changed: ['Expense', 'Balances'], added: ['Money', 'Fx'], say: '<b>Several currencies.</b> New: <b>Money</b> (minor units plus a currency code; not every currency has two decimals) and <b>FxRates</b>. Changed: <b>Expense</b> carries a currency, and <b>BalanceSheet</b> keeps balances per currency, because adding euros to rupees is meaningless. Convert only when someone settles, at a rate recorded with that payment.' },
    items: { changed: [], added: ['Itemized'], say: '<b>Split by items.</b> New: <b>ItemizedSplit</b>, a fifth strategy that splits each item among the people who had it and adds the results, with tax and tip shared by everyone. Nothing else changes: this is what the strategy bought.' },
    payers: { changed: ['Expense'], added: [], say: '<b>Several payers.</b> Changed: <b>Expense</b> holds a map of payers. Each person\'s net change is "paid minus share", which is exact. Turning it into pairwise debts needs a rule, for example each person who underpaid owes each payer in proportion to what the payer overpaid. The ledger and balance sheet do not change: they still receive debts.' },
    recurring: { changed: [], added: ['Recurring'], say: '<b>Recurring expenses.</b> New: <b>RecurringExpense</b>, a template the task scheduler (page 31) turns into a normal addExpense call each month, with a key such as <code>rent-2026-12</code> so a repeated run adds rent once. No core class changes.' },
    feed: { changed: ['Group'], added: ['Feed'], say: '<b>Activity feed and notifications.</b> New: <b>ActivityFeed</b>, an observer that the group calls with each committed entry and that passes it on to the notification service (page 32). Changed: <b>Group</b> publishes each entry after releasing its lock, so a slow listener never blocks the group.' }
  };
  var note = p33Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['currency', 'Currencies'], ['items', 'By items'], ['payers', 'Several payers'], ['recurring', 'Recurring'], ['feed', 'Activity feed']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
