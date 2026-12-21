/* Widgets for pages/12-contracts-testing.html
   p12-contract  contract checker: the reader types an amount and picks a payee; the request
                 passes four gates (API edge, service rules, Wallet.debit precondition,
                 invariant after the change) with checks at the edges or only deep inside
   p12-result    exception or result: the same "insufficient funds" outcome, a careful caller,
                 a forgetful caller and a careless one; what compiles and what Asha sees
   p12-ext       "add a new channel / a new operation": three designs on a class diagram,
                 with changed, new and untouched classes counted
   p12-doubles   the same receipt test with a stub, a fake, a mock and a spy, against no bug,
                 a receipt sent twice, or a receipt with the wrong text
   p12-clock     the clock seam: a daily-limit test with the real clock or a fake one, started
                 at any time of day; what it costs and when it fails
   p12-pkg       package by layer or by feature: which folders a change touches and how many
                 classes must be public
   Names and behaviour match code/12-contracts-testing/*.java and code-py/12-contracts-testing/*.py. */

(function () {
  if (document.getElementById('p12-style')) return;
  var st = document.createElement('style');
  st.id = 'p12-style';
  st.textContent =
    '.p12-gates{display:grid;gap:8px;margin-top:8px}' +
    '.p12-gate{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:7px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));min-width:0;transition:background .25s,border-color .25s}' +
    '.p12-gate.s-dim{opacity:.45}' +
    '.p12-gate h5{margin:0 0 3px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
    '.p12-gate h5 span{color:var(--l,var(--text-soft))}' +
    '.p12-gate code{font-size:.8rem}' +
    '.p12-gate p{margin:3px 0 0;font:500 .86rem/1.45 var(--sans)}' +
    '.p12-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-top:8px}' +
    '.p12-pane{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:8px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));min-width:0}' +
    '.p12-pane h5{margin:0 0 6px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p12-pane .codepanel{font-size:.78rem}' +
    '.p12-pane ul{margin:0;padding-left:18px;font:500 .85rem/1.5 var(--sans)}' +
    '.p12-pane p{margin:0;font:500 .86rem/1.5 var(--sans)}' +
    '.p12-out{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px}' +
    '.p12-cell{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));font:500 .85rem/1.45 var(--sans);min-width:0}' +
    '.p12-cell b{display:block;font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-bottom:2px}' +
    '.p12-mx{border-collapse:collapse;margin-top:8px;font:500 .84rem var(--sans);width:100%}' +
    '.p12-mx th,.p12-mx td{border:1px solid var(--border);padding:4px 6px;text-align:center}' +
    '.p12-mx th{font-weight:700;color:var(--text-soft)}' +
    '.p12-mx td.s-done,.p12-mx td.s-bad{background:color-mix(in srgb,var(--f) 16%,var(--bg-card))}' +
    '.p12-mx td.on{outline:2.5px solid var(--accent);outline-offset:-2px;font-weight:700}' +
    '.p12-box{fill:color-mix(in srgb,var(--f,var(--bg-card)) 18%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.6;transition:fill .25s,stroke .25s}' +
    '.p12-box.s-dim{opacity:.35}' +
    '.p12-t{fill:var(--text);font:600 13px var(--sans)}' +
    '.p12-ts{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p12-edge{stroke:var(--l,var(--border-strong));stroke-width:2.2;fill:none}' +
    '.p12-edge.dash{stroke-dasharray:6 4}' +
    '.p12-edge.s-dim{opacity:.3}' +
    '.p12-head{fill:var(--l,var(--border-strong))}' +
    '.p12-bar{fill:var(--f,var(--border));opacity:.85}' +
    '.p12-ax{stroke:var(--border-strong);stroke-width:1}' +
    '.p12-dot{fill:var(--f,var(--text));stroke:var(--bg-card);stroke-width:1.5}' +
    '.p12-tree{font:500 .86rem/1.6 var(--mono);margin-top:8px;border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-inset);overflow-x:auto}' +
    '.p12-tree div{white-space:nowrap;border-radius:6px;padding:0 6px;transition:background .25s}' +
    '.p12-tree .dir{font-weight:700;color:var(--text)}' +
    '.p12-tree .f.s-active,.p12-tree .f.s-done,.p12-tree .dir.s-active{background:color-mix(in srgb,var(--f) 20%,transparent)}' +
    '.p12-tree .f.s-dim{opacity:.5}' +
    '.p12-tree i{font-style:normal;display:inline-block;width:1.3em;color:var(--text-soft)}' +
    '.p12-tree em{font-style:normal;font-size:.76rem;color:var(--text-soft);margin-left:6px}';
  document.head.appendChild(st);
})();

function p12Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p12Rs(paise) {
  var neg = paise < 0, p = Math.abs(paise);
  var s = '₹' + Math.floor(p / 100).toLocaleString('en-IN') + (p % 100 ? '.' + String(p % 100).padStart(2, '0') : '');
  return neg ? '−' + s : s;
}
function p12Esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ================= contract checker: where does a bad input get caught? ================= */
DSA.viz('p12-contract', function (body, k) {
  var text = '250', to = 'ravi', mode = 'edge';
  var START = 100000; // Asha starts with Rs 1,000 (paise), Ravi with 0
  var GATES = {
    edge: [
      ['1 · API edge', 'Money.parse(text), new AccountId(to)'],
      ['2 · Service rules', 'same account? account exists? enough balance?'],
      ['3 · Wallet.debit precondition', 'amount > 0 and canDebit(amount)'],
      ['4 · After the change', 'invariant: balance ≥ 0 and = ledger sum']],
    deep: [
      ['1 · API edge', 'Double.parseDouble(text) * 100'],
      ['2 · Service rules', 'no checks: trusts whatever arrives'],
      ['3 · Wallet.debit', 'balance -= amount, no precondition'],
      ['4 · After the change', 'invariant: balance ≥ 0 and = ledger sum']]
  };
  function run() {
    var g = [0, 1, 2, 3].map(function () { return { st: 'dim', msg: 'not reached' }; });
    var r = { g: g, http: '', asha: START, ravi: 0, at: '-', note: '' };
    var t = String(text);
    var self = to === 'self', unknown = to === 'unknown';
    var payee = self ? 'Asha herself' : unknown ? 'AC-0009 (no such account)' : 'Ravi';
    if (mode === 'edge') {
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(t.trim())) {
        g[0] = { st: 'bad', msg: '<code>Money.parse</code> refuses <code>' + p12Esc(t || '(empty)') + '</code>: not an amount in rupees. A <code>Money</code> is never built.' };
        r.http = '400 Bad Request'; r.at = 'gate 1';
        r.note = 'Caught at the <b>edge</b>, before any code ran on it. Asha gets a precise message, and no class deeper in can ever see this value, because only a valid <code>Money</code> can exist.';
        return r;
      }
      var parts = t.trim().split('.'), p = +parts[0] * 100 + (parts[1] ? +(parts[1] + '0').slice(0, 2) : 0);
      g[0] = { st: 'done', msg: 'Parsed to <b>' + p12Rs(p) + '</b> and a valid <code>AccountId</code>. From here on the types guarantee the format.' };
      if (self) { g[1] = { st: 'bad', msg: '<code>Rejected(SAME_ACCOUNT)</code>: a normal business answer, not a crash.' }; r.http = '409 Conflict'; r.at = 'gate 2'; r.note = 'A business rule said no. The service returns a <b>result</b>, the API maps it to 409, and nothing changed.'; return r; }
      if (unknown) { g[1] = { st: 'bad', msg: '<code>wallets.find</code> is empty, so <code>AccountNotFoundException</code>.' }; r.http = '404 Not Found'; r.at = 'gate 2'; r.note = 'The account does not exist. The service throws a <b>domain exception</b> before touching any balance, and the API maps it to 404.'; return r; }
      if (p > START) { g[1] = { st: 'bad', msg: '<code>Rejected(INSUFFICIENT_FUNDS)</code>: balance ' + p12Rs(START) + ' is less than ' + p12Rs(p) + '.' }; r.http = '422 Unprocessable'; r.at = 'gate 2'; r.note = 'An <b>expected outcome</b>: people try to send more than they have every day. It is a result, not an exception, and nothing changed.'; return r; }
      g[1] = { st: 'done', msg: 'Different accounts, both exist, ' + p12Rs(START) + ' covers ' + p12Rs(p) + '.' };
      if (p === 0) { g[2] = { st: 'bad', msg: 'Precondition fails: <code>amount must be more than zero</code>. Thrown before any field changes.' }; r.http = '400 Bad Request'; r.at = 'gate 3'; r.note = 'A ₹0 transfer is valid <code>Money</code> but not a valid debit. The <b>precondition</b> inside <code>Wallet</code> stops it before any change, so a mistake in the service cannot corrupt a wallet.'; return r; }
      g[2] = { st: 'done', msg: 'Precondition holds. Asha −' + p12Rs(p) + ', Ravi +' + p12Rs(p) + '.' };
      r.asha -= p; r.ravi += p;
      g[3] = { st: 'done', msg: 'Postcondition: Asha went down by exactly ' + p12Rs(p) + '. Invariant holds for both wallets.' };
      r.http = '200 OK'; r.at = 'none needed';
      r.note = 'A good request passes every gate. The checks cost a few comparisons, and each one guards a different promise.';
      return r;
    }
    /* deep: no edge parsing, no preconditions; only the invariant after the change */
    if (!/^\s*[-+]?(\d+\.?\d*|\.\d+)\s*$/.test(t)) {
      g[0] = { st: 'bad', msg: '<code>NumberFormatException</code> escapes. Nothing catches it.' };
      r.http = '500 Server Error'; r.at = 'gate 1 (as a crash)';
      r.note = 'The bad text is still stopped, but as a <b>crash</b>: a stack trace in the logs and "something went wrong" for Asha, instead of a clear 400 that says what was wrong.';
      return r;
    }
    var q = Math.round(parseFloat(t) * 100);
    g[0] = { st: 'compare', msg: 'Parsed to ' + p12Rs(q) + '. Nothing checks the sign or the size.' };
    g[1] = { st: 'compare', msg: 'No rules checked. ' + (self ? 'Asha pays herself.' : unknown ? 'Nobody looks for AC-0009 yet.' : 'The balance is not compared.') };
    r.asha -= q;
    if (unknown) {
      g[2] = { st: 'bad', msg: 'Asha is debited ' + p12Rs(q) + ', then <code>credit</code> is called on a missing wallet: <code>NullPointerException</code>.' };
      r.http = '500 Server Error'; r.at = 'gate 3, half-done';
      r.note = 'Caught <b>deep inside, half-way through</b>: Asha\'s balance already changed when the crash came. Only a database rollback saves the money; in memory it is simply lost.';
      return r;
    }
    if (self) r.asha += q; else r.ravi += q;
    g[2] = { st: 'compare', msg: 'Asha ' + (q < 0 ? '+' + p12Rs(-q) : '−' + p12Rs(q)) + ', ' + (self ? 'Asha' : 'Ravi') + ' ' + (q < 0 ? '−' + p12Rs(-q) : '+' + p12Rs(q)) + '. No precondition looked.' };
    var who = r.asha < 0 ? 'Asha' : r.ravi < 0 ? 'Ravi' : null;
    if (who) {
      g[3] = { st: 'bad', msg: 'Invariant broken: ' + who + '\'s balance is ' + p12Rs(who === 'Asha' ? r.asha : r.ravi) + '. <code>IllegalStateException</code>.' };
      r.http = '500 Server Error'; r.at = 'gate 4, after both changes';
      r.note = 'The invariant catches it, but <b>last</b>: both balances already changed, so the whole transfer must be rolled back. ' + (q < 0 ? 'A negative amount sent money backwards, from Ravi to Asha.' : 'An overdraft got all the way into the wallet.') + ' With checks at the edges it would have stopped at gate ' + (q < 0 ? '1' : '2') + '.';
      return r;
    }
    g[3] = { st: 'compare', msg: 'Invariant holds, so nothing complains.' };
    r.http = '200 OK'; r.at = 'nowhere';
    r.note = q === 0 ? 'Nothing caught it: a <b>₹0 transfer</b> was recorded and a receipt sent. No rule is broken by the numbers, so only a precondition could have refused it.'
      : self ? 'Nothing caught it: Asha <b>paid herself</b>. The balance is unchanged, but a transfer row and a receipt exist for nonsense.'
      : 'A valid request passes either way. The difference shows only on bad input.';
    return r;
  }
  var inp = k.input({ label: 'Amount (₹)', value: text, width: 110, name: 'Amount',
    on: function (v) { text = v; draw(); },
    help: 'The raw text the client sent, as an API receives it. Type anything, then press Enter: a number, a negative, letters, more than ₹1,000. The gates below show where it is stopped, and what changed by then.' });
  var presets = k.tools();
  ['250', '-50', 'abc', '0', '5000'].forEach(function (v) {
    presets.appendChild(k.button(v, function () { text = v; inp.input.value = v; draw(); }));
  });
  k.explain('Try: 250 / -50 / abc / 0 / 5000', 'Quick inputs that each break a different promise: a good amount, a negative one, text that is not a number, zero, and more than Asha has. Each one puts the same value in the Amount box.', presets);
  var toSeg = k.seg([['ravi', 'To Ravi'], ['self', 'To herself'], ['unknown', 'To AC-0009']], to, function (v) { to = v; draw(); }, {
    name: 'Payee',
    help: '<b>To Ravi</b> is a normal transfer. <b>To herself</b> breaks the rule "from and to differ". <b>To AC-0009</b> names an account that does not exist. Watch which gate notices, and whether any money moved first.'
  });
  var modeSeg = k.seg([['edge', 'Checks at the edges'], ['deep', 'Only deep inside']], mode, function (v) { mode = v; draw(); }, {
    name: 'Where the checks are',
    help: '<b>Checks at the edges</b> is the design on this page: parse at the API, rules at the start of the service, preconditions at the start of <code>debit</code>. <b>Only deep inside</b> removes all of them and keeps only the invariant check after the change, so bad input is found late, after money moved, or never.'
  });
  var vars = k.vars(), note = p12Note(k), gatesEl = k.h('div', { class: 'p12-gates' });
  function draw() {
    var r = run();
    gatesEl.textContent = '';
    GATES[mode].forEach(function (gd, i) {
      var gg = r.g[i];
      var tag = { done: 'passed', bad: 'caught here', compare: 'passed, unchecked', dim: 'not reached' }[gg.st];
      gatesEl.appendChild(k.h('div', { class: 'p12-gate s-' + gg.st },
        k.h('h5', null, gd[0], k.h('span', { text: tag })),
        k.h('code', { text: gd[1] }),
        k.h('p', { html: gg.msg })));
    });
    vars.set({ HTTP: r.http, Asha: p12Rs(r.asha), Ravi: p12Rs(r.ravi), 'caught at': r.at });
    note.say('<b>Asha sends ' + p12Esc(text || '(empty)') + ' to ' + (to === 'ravi' ? 'Ravi' : to === 'self' ? 'herself' : 'AC-0009') + '.</b> ' + r.note);
  }
  body.appendChild(k.tools(inp, toSeg));
  body.appendChild(presets);
  body.appendChild(k.tools(modeSeg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(gatesEl);
  body.appendChild(k.legend([['done', 'passed a check'], ['compare', 'passed with no check'], ['bad', 'caught here']]));
  draw();
});

/* ================= exception or result: what happens when the caller forgets? ================= */
DSA.viz('p12-result', function (body, k) {
  var style = 'exc', caller = 'handles';
  var SERVICE = {
    exc: [
      'Done transfer(from, to, amt) {',
      '  if (balance < amt)',
      '    throw new InsufficientFunds(',
      '        balance, amt);',
      '  // ... move the money',
      '  return new Done(newBalance);',
      '}'],
    res: [
      'TransferResult transfer(',
      '    from, to, amt) {',
      '  if (balance < amt)',
      '    return new Rejected(',
      '        INSUFFICIENT_FUNDS);',
      '  // ... move the money',
      '  return new Done(newBalance);',
      '}']
  };
  var CALLER = {
    exc: {
      handles: ['try {', '  svc.transfer(a, r, amt);', '  ok("Sent");', '} catch (InsufficientFunds e) {', '  fail("Not enough balance");', '}'],
      forgets: ['svc.transfer(a, r, amt);', 'ok("Sent");', '// no try/catch: the exception', '// climbs to the framework'],
      ignores: ['try {', '  svc.transfer(a, r, amt);', '} catch (Exception e) {', '  // ignored', '}', 'ok("Sent");']
    },
    res: {
      handles: ['switch (svc.transfer(a, r, amt)) {', '  case Done d ->', '    ok("Sent");', '  case Rejected x ->', '    fail(x.reason());', '}'],
      forgets: ['switch (svc.transfer(a, r, amt)) {', '  case Done d ->', '    ok("Sent");', '}  // Rejected not handled'],
      ignores: ['svc.transfer(a, r, amt);', 'ok("Sent");', '// the result is dropped']
    }
  };
  var OUT = {
    'exc-handles': { mark: [4, 5], compiles: 'Yes', sees: '"Not enough balance (₹1,000 available)"', money: 'unchanged', st: 'done',
      v: 'Works. The <code>catch</code> turns the exception into a clear message. The cost: nothing in the method\'s return type told the caller to write it, unless the exception is checked.' },
    'exc-forgets': { mark: [1], compiles: 'Yes (unchecked). A checked exception would not compile: "unreported exception InsufficientFunds"', sees: '"500: Something went wrong"', money: 'unchanged', st: 'compare',
      v: 'Loud but unhelpful. The exception climbs to the framework, which answers 500. No money is lost, because the method stopped before moving it, but an ordinary event now logs a stack trace and may page someone at night.' },
    'exc-ignores': { mark: [3, 4, 6], compiles: 'Yes', sees: '"Sent ✓"', money: 'unchanged', st: 'bad',
      v: '<b>The worst case.</b> The empty <code>catch</code> swallows the exception, and Asha is told the money went. It did not. Nobody finds out until she complains.' },
    'res-handles': { mark: [4, 5], compiles: 'Yes', sees: '"INSUFFICIENT_FUNDS: balance ₹1,000"', money: 'unchanged', st: 'done',
      v: 'Works. The return type <code>TransferResult</code> says "this can be refused", and the <code>switch</code> names every case.' },
    'res-forgets': { mark: [1, 4], compiles: 'No: "the switch statement does not cover all possible input values"', sees: 'nothing: it never ships', money: 'unchanged', st: 'done',
      v: 'The <b>compiler</b> catches it. Because <code>TransferResult</code> is sealed, a pattern <code>switch</code> must cover <code>Rejected</code> too. This is the strongest reason to use a sealed result for expected outcomes.' },
    'res-ignores': { mark: [1, 2], compiles: 'Yes', sees: '"Sent ✓"', money: 'unchanged', st: 'bad',
      v: '<b>Silent failure again.</b> Java lets you drop a return value. A static checker can flag it (Error Prone\'s <code>@CheckReturnValue</code>, for example), but the language does not. So results protect a caller who looks at them, and exceptions protect one who does not.' }
  };
  var styleSeg = k.seg([['exc', 'Throw an exception'], ['res', 'Return a result']], style, function (v) { style = v; draw(); }, {
    name: 'Service style',
    help: 'How <code>transfer</code> reports "not enough balance". <b>Throw</b> stops the method and jumps to the nearest matching <code>catch</code>. <b>Return a result</b> hands back a <code>Rejected</code> value the caller must look at. The service code on the left changes.'
  });
  var callSeg = k.seg([['handles', 'Handles it'], ['forgets', 'Forgets it'], ['ignores', 'Ignores it']], caller, function (v) { caller = v; draw(); }, {
    name: 'Caller',
    help: '<b>Handles it</b> is a careful caller. <b>Forgets it</b> writes only the happy path. <b>Ignores it</b> actively throws the information away (an empty catch, or a dropped return value). Compare what compiles and what Asha sees in each style.'
  });
  var two = k.h('div', { class: 'p12-two' }), out = k.h('div', { class: 'p12-out' }), note = p12Note(k);
  function draw() {
    var o = OUT[style + '-' + caller];
    two.textContent = '';
    var sc = k.code(SERVICE[style].join('\n')); sc.line(style === 'exc' ? [3, 4] : [4, 5]);
    var cc = k.code(CALLER[style][caller].join('\n')); cc.line(o.mark);
    two.appendChild(k.h('div', { class: 'p12-pane' }, k.h('h5', { text: 'The service' }), sc.el));
    two.appendChild(k.h('div', { class: 'p12-pane s-' + o.st }, k.h('h5', { text: 'The caller' }), cc.el));
    out.textContent = '';
    [['Compiles?', o.compiles, /^No/.test(o.compiles) ? 'done' : ''], ['Asha sees', o.sees, o.st === 'bad' ? 'bad' : ''], ['Her balance', o.money, '']].forEach(function (c) {
      out.appendChild(k.h('div', { class: 'p12-cell' + (c[2] ? ' s-' + c[2] : '') }, k.h('b', { text: c[0] }), c[1]));
    });
    note.say('<b>Asha has ₹1,000 and sends ₹5,000.</b> ' + o.v);
  }
  body.appendChild(k.tools(styleSeg));
  body.appendChild(k.tools(callSeg));
  body.appendChild(two);
  body.appendChild(out);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'handled, or refused at compile time'], ['compare', 'fails loudly'], ['bad', 'fails silently']]));
  draw();
});

/* ================= add a new channel, or a new operation: which classes change? ================= */
DSA.viz('p12-ext', function (body, k) {
  var design = 'reg', change = 'today';
  var SPECS = {
    sw: {
      classes: [
        { id: 'Svc', name: 'TransferService', methods: ['+ transfer(...)'], x: 110, y: 50 },
        { id: 'Notifier', name: 'Notifier', methods: ['+ send(ch, r): switch'], x: 330, y: 50 },
        { id: 'Cost', name: 'CostReport', methods: ['+ cost(ch): switch'], x: 330, y: 190 },
        { id: 'Preview', name: 'Preview', methods: ['+ preview(ch): switch'], x: 110, y: 190 }
      ],
      relations: [{ from: 'Svc', to: 'Notifier', type: 'dependency' }],
      states: {
        today: { Preview: 'gone' },
        add: { Notifier: 'active', Cost: 'active', Svc: 'dim', Preview: 'gone' },
        op: { Preview: 'done', Svc: 'dim', Notifier: 'dim', Cost: 'dim' }
      },
      notes: {
        today: 'Two classes each hold a <code>switch</code> on the channel name: <code>Notifier.send</code> and <code>CostReport.cost</code>. Every place that cares about channels has one.',
        add: 'Adding WhatsApp means <b>editing both switches</b>. Miss one and the code still compiles: the gap shows up as "unknown channel" at run time. With ten switches spread over the code base this is shotgun surgery.',
        op: 'A new operation (a preview of the message) is <b>one new class</b> with one more switch. Nothing else changes, so a switch is cheap for new operations and expensive for new kinds.'
      }
    },
    reg: {
      classes: [
        { id: 'Svc', name: 'TransferService', methods: ['+ transfer(...)'], x: 100, y: 45 },
        { id: 'Reg', name: 'ChannelRegistry', methods: ['+ send(name, r)'], x: 330, y: 45 },
        { id: 'Root', name: 'AppConfig', methods: ['+ channels()'], x: 100, y: 165 },
        { id: 'Ch', name: 'Channel', kind: 'interface', methods: ['+ send(r)', '+ cost()'], x: 330, y: 165 },
        { id: 'Email', name: 'Email', x: 205, y: 290 },
        { id: 'Sms', name: 'Sms', x: 305, y: 290 },
        { id: 'Wa', name: 'WhatsApp', x: 400, y: 290 }
      ],
      relations: [
        { from: 'Svc', to: 'Reg', type: 'dependency' },
        { from: 'Reg', to: 'Ch', type: 'aggregation', toMult: '*' },
        { from: 'Root', to: 'Reg', type: 'dependency' },
        { from: 'Email', to: 'Ch', type: 'implements' },
        { from: 'Sms', to: 'Ch', type: 'implements' },
        { from: 'Wa', to: 'Ch', type: 'implements' }
      ],
      states: {
        today: { Wa: 'gone' },
        add: { Wa: 'done', 'Wa-Ch': 'done', Root: 'active', Svc: 'dim', Reg: 'dim', Ch: 'dim', Email: 'dim', Sms: 'dim' },
        op: { Ch: 'active', Email: 'active', Sms: 'active', Wa: 'gone', Svc: 'dim', Reg: 'dim', Root: 'dim' }
      },
      notes: {
        today: 'Each channel is a class behind the <code>Channel</code> interface. The registry maps a name to a channel. Only <code>AppConfig</code>, the composition root, knows the list.',
        add: 'WhatsApp is <b>one new class</b> plus one <code>register(...)</code> line in <code>AppConfig</code>. The registry, the service and the old channels are not opened. This is the open/closed principle at work.',
        op: 'The price of this design: a new <b>operation</b> (preview) changes the <code>Channel</code> interface and <b>every</b> implementation. A default method on the interface can soften that, but each channel may still need its own version.'
      }
    },
    sealed: {
      classes: [
        { id: 'Svc', name: 'TransferService', methods: ['+ transfer(...)'], x: 100, y: 45 },
        { id: 'Notifier', name: 'Notifier', methods: ['+ send(ch, r): switch'], x: 330, y: 45 },
        { id: 'Cost', name: 'CostReport', methods: ['+ cost(ch): switch'], x: 100, y: 165 },
        { id: 'Ch', name: 'Channel', kind: 'interface', fields: ['sealed: permits ...'], x: 330, y: 165 },
        { id: 'Preview', name: 'Preview', methods: ['+ preview(ch)'], x: 62, y: 290 },
        { id: 'Email', name: 'Email', kind: 'record', x: 178, y: 290 },
        { id: 'Sms', name: 'Sms', kind: 'record', x: 290, y: 290 },
        { id: 'Wa', name: 'WhatsApp', kind: 'record', x: 396, y: 290 }
      ],
      relations: [
        { from: 'Svc', to: 'Notifier', type: 'dependency' },
        { from: 'Notifier', to: 'Ch', type: 'dependency' },
        { from: 'Cost', to: 'Ch', type: 'dependency' },
        { from: 'Email', to: 'Ch', type: 'implements' },
        { from: 'Sms', to: 'Ch', type: 'implements' },
        { from: 'Wa', to: 'Ch', type: 'implements' }
      ],
      states: {
        today: { Wa: 'gone', Preview: 'gone' },
        add: { Wa: 'done', 'Wa-Ch': 'done', Ch: 'active', Notifier: 'active', Cost: 'active', Svc: 'dim', Email: 'dim', Sms: 'dim', Preview: 'gone' },
        op: { Preview: 'done', Wa: 'gone', Svc: 'dim', Notifier: 'dim', Cost: 'dim', Ch: 'dim', Email: 'dim', Sms: 'dim' }
      },
      notes: {
        today: 'The channels are a <b>closed</b> set: <code>sealed interface Channel permits Email, Sms</code>. Each operation is a <code>switch</code> with no <code>default</code>, so the compiler knows every case is covered.',
        add: 'WhatsApp is a new record, and <code>Channel</code>, <code>Notifier</code> and <code>CostReport</code> all change. The difference from the plain switch: the <b>compiler lists every switch</b> that must handle the new kind, so none is missed.',
        op: 'A new operation is <b>one new class</b> with an exhaustive switch; no existing class changes. Sealed types make new operations cheap and new kinds checked. Pick them when the kinds rarely change.'
      }
    }
  };
  var holder = k.h('div'), vars = k.vars(), note = p12Note(k);
  function draw() {
    var sp = SPECS[design];
    var cd = k.classDiagram({ label: 'notification design', classes: sp.classes, relations: sp.relations, maxBox: 190 });
    var stt = sp.states[change === 'today' ? 'today' : change];
    cd.set(stt);
    holder.textContent = ''; holder.appendChild(cd.el);
    var n = { changed: 0, added: 0, untouched: 0 };
    sp.classes.forEach(function (c) {
      var s = stt[c.id];
      if (s === 'gone') return;
      if (s === 'active') n.changed++; else if (s === 'done') n.added++; else n.untouched++;
    });
    vars.set(change === 'today' ? { classes: n.untouched } : { changed: n.changed, 'new': n.added, untouched: n.untouched });
    note.say(sp.notes[change]);
  }
  var dSeg = k.seg([['sw', 'Switch'], ['reg', 'Interface + registry'], ['sealed', 'Sealed + switch']], design, function (v) { design = v; draw(); }, {
    name: 'Design',
    help: 'Three ways to support several notification channels. <b>Switch</b>: string cases in each class that cares. <b>Interface + registry</b>: one class per channel, looked up by name. <b>Sealed + switch</b>: a closed set of channel types, with switches the compiler checks.'
  });
  var cSeg = k.seg([['today', 'Today'], ['add', '+ WhatsApp'], ['op', '+ an operation']], change, function (v) { change = v; draw(); }, {
    name: 'Change',
    help: '<b>Today</b> is the design as it stands. <b>+ WhatsApp</b> adds a new kind of channel. <b>+ an operation</b> adds a new thing to do with every channel (a message preview). Purple boxes change, green boxes are new, faded ones are untouched.'
  });
  body.appendChild(k.tools(dSeg));
  body.appendChild(k.tools(cSeg));
  body.appendChild(vars.el);
  body.appendChild(k.stage(holder));
  body.appendChild(k.legend([['active', 'class that changes'], ['done', 'new class'], ['dim', 'untouched']]));
  body.appendChild(note);
  draw();
});

/* ================= the same test with four kinds of test double ================= */
DSA.viz('p12-doubles', function (body, k) {
  var dbl = 'mock', bug = 'none';
  var GOOD = 'asha: Sent Rs 250 to ravi, ref TX-1', NOREF = 'asha: Sent Rs 250 to ravi';
  var CODE = {
    stub: ['Notifier silent = (u, t) -> { };', 'var svc = service(silent);', 'svc.transfer("asha", "ravi", 250_00);', 'assert store.balance("ravi")', '    == 250_00;'],
    fake: ['Outbox outbox = new Outbox();', 'var svc = service(outbox);', 'svc.transfer("asha", "ravi", 250_00);', 'assert outbox.messages.equals(List.of(', '  "asha: Sent Rs 250 to ravi, ref TX-1"', '));'],
    mock: ['var mock = new MockNotifier().expect(', '  "asha", "Sent Rs 250 to ravi, ref TX-1");', 'var svc = service(mock);', 'svc.transfer("asha", "ravi", 250_00);', 'mock.verify();'],
    spy: ['Outbox real = new Outbox();', 'var spy = new SpyNotifier(real);', 'var svc = service(spy);', 'svc.transfer("asha", "ravi", 250_00);', 'assert spy.calls.size() == 1;']
  };
  var CHECK = { stub: [4, 5], fake: [4, 5, 6], mock: [1, 2, 5], spy: [5] };
  var WHAT = {
    stub: 'A <b>stub</b> stands in so the code can run, and gives canned answers. This one returns nothing and remembers nothing.',
    fake: 'A <b>fake</b> is a small working version: <code>Outbox</code> keeps messages in a list instead of sending them. The test reads its state afterwards.',
    mock: 'A <b>mock</b> is told in advance which calls to expect. It fails on the first wrong call, and <code>verify()</code> fails if an expected call never came.',
    spy: 'A <b>spy</b> wraps a real object, records every call, then passes it on. The test decides afterwards what to assert about the record.'
  };
  function sent() { return bug === 'twice' ? [GOOD, GOOD] : bug === 'text' ? [NOREF] : [GOOD]; }
  function outcome() {
    var s = sent();
    if (dbl === 'stub') return { pass: true, holds: 'nothing', why: 'The test only checks Ravi\'s balance, which is right in every case. ' + (bug === 'none' ? 'Fine here.' : '<b>The bug slips through.</b>') };
    if (dbl === 'fake') { var ok = s.length === 1 && s[0] === GOOD; return { pass: ok, holds: 'outbox.messages = ' + s.length + ' message' + (s.length > 1 ? 's' : ''), why: ok ? 'The outbox holds exactly the one expected receipt.' : 'The outbox does not equal the expected list' + (bug === 'twice' ? ': it holds two receipts.' : ': the text lacks the reference.') + ' <b>Caught.</b>' }; }
    if (dbl === 'mock') {
      if (bug === 'twice') return { pass: false, holds: 'expected 1 call; call 2 arrived', why: 'The mock throws <code>unexpected call 2</code> inside <code>transfer</code>, at the moment of the second send. <b>Caught</b>, and the failure points at the exact call.' };
      if (bug === 'text') return { pass: false, holds: 'expected "…ref TX-1"', why: 'The first call has the wrong text, so the mock throws <code>expected … but got …</code>. <b>Caught.</b>' };
      return { pass: true, holds: 'expected 1 call, got 1', why: 'One call with exactly the expected arguments, and <code>verify()</code> confirms nothing is missing.' };
    }
    var okc = s.length === 1;
    return { pass: okc, holds: 'spy.calls = ' + s.length + ' call' + (s.length > 1 ? 's' : '') + '; real outbox the same', why: okc ? (bug === 'text' ? 'The spy <b>recorded</b> the wrong text, but this test asserts only the number of calls. <b>Missed.</b> A spy catches only what you assert: add <code>assert spy.calls.get(0).endsWith("TX-1")</code>.' : 'One call recorded, and the real outbox got it too.') : 'Two calls recorded, the assert on the count fails. <b>Caught.</b>' };
  }
  var dSeg = k.seg([['stub', 'Stub'], ['fake', 'Fake'], ['mock', 'Mock'], ['spy', 'Spy']], dbl, function (v) { dbl = v; draw(); }, {
    name: 'Test double',
    help: 'Which stand-in the test passes to <code>TransferService</code> as its <code>Notifier</code>. The test code, what the double holds afterwards, and what the test checks all change. The matrix shows all sixteen combinations.'
  });
  var bSeg = k.seg([['none', 'No bug'], ['twice', 'Sent twice'], ['text', 'Wrong text']], bug, function (v) { bug = v; draw(); }, {
    name: 'Bug in the service',
    help: '<b>No bug</b>: one correct receipt. <b>Sent twice</b>: a refactor calls the notifier two times. <b>Wrong text</b>: the receipt loses its reference number. Watch which doubles notice each bug.'
  });
  var two = k.h('div', { class: 'p12-two' }), out = k.h('div', { class: 'p12-out' }), note = p12Note(k);
  var mx = k.h('table', { class: 'p12-mx' });
  function cell(d, b) {
    var save = [dbl, bug]; dbl = d; bug = b; var o = outcome(); dbl = save[0]; bug = save[1];
    if (b === 'none') return { t: o.pass ? 'pass' : 'fail', st: o.pass ? '' : 'bad' };
    return { t: o.pass ? 'missed' : 'caught', st: o.pass ? 'bad' : 'done' };
  }
  function draw() {
    var o = outcome();
    two.textContent = '';
    var c = k.code(CODE[dbl].join('\n')); c.line(CHECK[dbl]);
    var s = sent();
    two.appendChild(k.h('div', { class: 'p12-pane' }, k.h('h5', { text: 'The test' }), c.el));
    two.appendChild(k.h('div', { class: 'p12-pane' }, k.h('h5', { text: 'The service called send()' }),
      k.h('ul', null, s.map(function (m) { return k.h('li', null, k.h('code', { text: m.replace('asha: ', '') })); })),
      k.h('p', { html: WHAT[dbl], style: { marginTop: '6px' } })));
    out.textContent = '';
    out.appendChild(k.h('div', { class: 'p12-cell' }, k.h('b', { text: 'The double holds' }), o.holds));
    out.appendChild(k.h('div', { class: 'p12-cell s-' + (o.pass ? (bug === 'none' ? 'done' : 'bad') : (bug === 'none' ? 'bad' : 'done')) }, k.h('b', { text: 'Test result' }), o.pass ? 'passes' : 'fails'));
    mx.textContent = '';
    mx.appendChild(k.h('tr', null, k.h('th', { text: '' }), [['none', 'no bug'], ['twice', 'twice'], ['text', 'wrong text']].map(function (b) { return k.h('th', { text: b[1] }); })));
    ['stub', 'fake', 'mock', 'spy'].forEach(function (d) {
      mx.appendChild(k.h('tr', null, k.h('th', { text: d }), ['none', 'twice', 'text'].map(function (b) {
        var cc = cell(d, b);
        return k.h('td', { class: (cc.st ? 's-' + cc.st : '') + (d === dbl && b === bug ? ' on' : ''), text: cc.t });
      })));
    });
    note.say(o.why);
  }
  body.appendChild(k.tools(dSeg));
  body.appendChild(k.tools(bSeg));
  body.appendChild(two);
  body.appendChild(out);
  body.appendChild(note);
  body.appendChild(mx);
  body.appendChild(k.legend([['done', 'the bug is caught'], ['bad', 'the bug slips through']]));
  draw();
});

/* ================= the clock seam: a daily-limit test, real clock or fake ================= */
DSA.viz('p12-clock', function (body, k) {
  var clock = 'real', start = 600; // minutes after midnight; 1440 = 23:59:59.7
  var seam = k.s('svg', { viewBox: '0 0 440 150', role: 'img', 'aria-label': 'the clock seam: a service, the Clock interface, and two implementations' });
  var line = k.s('svg', { viewBox: '0 0 440 96', role: 'img', 'aria-label': 'a day from midnight to midnight, with the test steps' });
  function box(svg, x, y, w, hgt, t1, t2, cls) {
    var g = k.s('g', { class: cls || '' });
    g.appendChild(k.s('rect', { x: x, y: y, width: w, height: hgt, rx: 8, class: 'p12-box' }));
    g.appendChild(k.s('text', { x: x + w / 2, y: y + (t2 ? 20 : hgt / 2 + 5), 'text-anchor': 'middle', class: 'p12-t', text: t1 }));
    if (t2) g.appendChild(k.s('text', { x: x + w / 2, y: y + 38, 'text-anchor': 'middle', class: 'p12-ts', text: t2 }));
    svg.appendChild(g);
    return g;
  }
  function arrow(svg, x1, y1, x2, y2, cls, dash) {
    var g = k.s('g', { class: cls || '' });
    g.appendChild(k.s('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'p12-edge' + (dash ? ' dash' : '') }));
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy), ux = dx / d, uy = dy / d;
    g.appendChild(k.s('path', { d: 'M' + x2 + ',' + y2 + 'L' + (x2 - ux * 9 - uy * 5) + ',' + (y2 - uy * 9 + ux * 5) + 'L' + (x2 - ux * 9 + uy * 5) + ',' + (y2 - uy * 9 - ux * 5) + 'Z', class: 'p12-head' }));
    svg.appendChild(g);
    return g;
  }
  function hm(min) { var m = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function label(v) { return v >= 1440 ? '23:59:59.7' : hm(v); }
  function result() {
    if (clock === 'fake') return { pass: true, wall: 'about 1 ms', steps: '3 of 3', st: 'done',
      note: 'The test sets the fake clock to <b>23:59</b>, sends ₹9,000 (allowed) and ₹2,000 (refused: ₹11,000 in one day), then calls <code>clock.advance(1 minute)</code>. It is now 00:00 on the next day <b>without waiting</b>, and ₹2,000 is allowed. Move the slider: the wall-clock time no longer matters.' };
    if (start >= 1440) return { pass: false, wall: '0.6 s', steps: 'failed at 2', st: 'bad',
      note: 'The suite started 0.3 s before midnight. The first transfer lands on Monday and the second on Tuesday, so ₹2,000 is <b>allowed</b> and the assert "refused" fails. Started a few seconds earlier, the same test gets past this step. A failure that depends on the exact second the build started is a <b>flaky test</b>, the kind nobody can reproduce.' };
    var wait = 1440 - start;
    if (wait <= 10) return { pass: true, wall: wait + ' min', steps: '3 of 3', st: 'compare',
      note: 'Started at ' + hm(start) + ', the test sleeps ' + wait + ' minutes until midnight, then passes. Correct, but every run of the suite now waits for midnight.' };
    return { pass: false, wall: 'stopped at 10 min', steps: 'stuck at 3', st: 'bad',
      note: 'Started at ' + hm(start) + ', the test must <code>sleep</code> ' + Math.floor(wait / 60) + ' h ' + (wait % 60) + ' min until midnight to check the reset. The build gives a test 10 minutes, so it is <b>killed</b>. With the real clock you cannot test the midnight rule at all in normal working hours.' };
  }
  var sl = k.slider({ label: 'Suite starts at:', min: 0, max: 1440, step: 10, value: start, fmt: label, width: 180,
    on: function (v) { start = v; draw(); },
    help: 'The wall-clock time when the build runs the test. With the real clock it decides everything: how long the test waits for midnight, and whether it fails. The last stop is 0.3 seconds before midnight. With the fake clock it changes nothing, which is the point.' });
  var cSeg = k.seg([['real', 'Real clock'], ['fake', 'Fake clock']], clock, function (v) { clock = v; draw(); }, {
    name: 'Clock passed in',
    help: '<b>Real clock</b> gives the service <code>Clock.systemUTC()</code>: the time is whatever the machine says. <b>Fake clock</b> gives it a <code>FakeClock</code> the test sets and moves. The service code is the same in both; only the object at the seam differs.'
  });
  var vars = k.vars(), note = p12Note(k);
  function draw() {
    seam.textContent = ''; line.textContent = '';
    var real = clock === 'real';
    box(seam, 6, 50, 132, 50, 'TransferService', 'clock.instant()', 's-active');
    box(seam, 170, 50, 110, 50, '«interface»', 'Clock', '');
    seam.lastChild.lastChild.setAttribute('class', 'p12-t');
    box(seam, 312, 8, 122, 50, 'SystemClock', 'machine time', real ? 's-compare' : 's-dim');
    box(seam, 312, 92, 122, 50, 'FakeClock', 'set by the test', real ? 's-dim' : 's-done');
    arrow(seam, 138, 75, 168, 75, '', true);
    arrow(seam, 312, 40, 282, 64, real ? 's-compare' : 's-dim', true);
    arrow(seam, 312, 110, 282, 86, real ? 's-dim' : 's-done', true);
    seam.appendChild(k.s('text', { x: 225, y: 128, 'text-anchor': 'middle', class: 'p12-ts', text: 'the seam' }));
    /* the day */
    var X0 = 20, X1 = 420, W = X1 - X0;
    function x(min) { return X0 + W * Math.min(min, 1440) / 1440; }
    line.appendChild(k.s('line', { x1: X0, y1: 50, x2: X1, y2: 50, class: 'p12-ax' }));
    [0, 360, 720, 1080, 1440].forEach(function (m) {
      line.appendChild(k.s('line', { x1: x(m), y1: 45, x2: x(m), y2: 55, class: 'p12-ax' }));
      line.appendChild(k.s('text', { x: x(m), y: 72, 'text-anchor': m === 0 ? 'start' : m === 1440 ? 'end' : 'middle', class: 'p12-ts', text: m === 1440 ? '24:00' : hm(m) }));
    });
    var r = result();
    if (real) {
      var s0 = Math.min(start, 1439.99);
      var g = k.s('g', { class: 's-' + r.st });
      g.appendChild(k.s('rect', { x: x(s0), y: 42, width: Math.max(3, x(1440) - x(s0)), height: 16, rx: 3, class: 'p12-bar' }));
      g.appendChild(k.s('circle', { cx: x(s0), cy: 50, r: 6, class: 'p12-dot' }));
      line.appendChild(g);
      line.appendChild(k.s('text', { x: Math.min(Math.max(x(s0), 60), 380), y: 30, 'text-anchor': 'middle', class: 'p12-t', text: start >= 1440 ? 'start 23:59:59.7' : 'start ' + hm(start) + ', wait to 24:00' }));
    } else {
      var gf = k.s('g', { class: 's-done' });
      gf.appendChild(k.s('circle', { cx: x(1439), cy: 50, r: 6, class: 'p12-dot' }));
      line.appendChild(gf);
      line.appendChild(k.s('text', { x: 300, y: 30, 'text-anchor': 'middle', class: 'p12-t', text: 'fake 23:59 → 00:00, no waiting' }));
    }
    line.appendChild(k.s('text', { x: 220, y: 92, 'text-anchor': 'middle', class: 'p12-ts', text: 'one day of wall-clock time' }));
    vars.set({ 'test': r.pass ? 'passes' : 'fails', 'wall time': r.wall, 'steps passed': r.steps });
    note.say(r.note);
  }
  body.appendChild(k.tools(cSeg, sl));
  body.appendChild(k.stage(seam));
  body.appendChild(vars.el);
  body.appendChild(k.stage(line));
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'deterministic'], ['compare', 'correct but slow'], ['bad', 'killed or flaky']]));
  draw();
});

/* ================= package by layer or by feature ================= */
DSA.viz('p12-pkg', function (body, k) {
  var layout = 'layer', change = 'refund';
  /* [name, folder-by-layer, folder-by-feature, public-by-feature, touched-by: 'rule' | 'refund' (new)] */
  var FILES = [
    ['TransferController', 'web', 'transfer', true, ''],
    ['TransferService', 'service', 'transfer', true, 'rule'],
    ['LimitPolicy', 'service', 'transfer', false, 'rule'],
    ['TransferRepository', 'repository', 'transfer', false, 'rule'],
    ['Transfer', 'model', 'transfer', false, 'rule'],
    ['WalletService', 'service', 'account', true, ''],
    ['WalletRepository', 'repository', 'account', false, ''],
    ['Wallet', 'model', 'account', false, ''],
    ['Money', 'model', 'shared', true, ''],
    ['RefundController', 'web', 'refund', true, 'refund'],
    ['RefundService', 'service', 'refund', false, 'refund'],
    ['RefundRepository', 'repository', 'refund', false, 'refund'],
    ['Refund', 'model', 'refund', false, 'refund']
  ];
  var FOLDERS = { layer: ['web', 'service', 'repository', 'model'], feature: ['transfer', 'refund', 'account', 'shared'] };
  var tree = k.h('div', { class: 'p12-tree', role: 'tree' }), vars = k.vars(), note = p12Note(k);
  function draw() {
    tree.textContent = '';
    tree.appendChild(k.h('div', { class: 'dir', text: 'wallet/' }));
    var touched = {}, nFiles = 0, nPublic = 0, total = 0;
    FOLDERS[layout].forEach(function (dir) {
      var files = FILES.filter(function (f) { return (layout === 'layer' ? f[1] : f[2]) === dir && !(change === 'rule' && f[4] === 'refund'); });
      if (!files.length) return;
      var hit = files.some(function (f) { return f[4] === change; });
      if (hit) touched[dir] = 1;
      tree.appendChild(k.h('div', { class: 'dir' + (hit ? ' s-active' : '') }, k.h('i', { text: '├' }), dir + '/', hit ? k.h('em', { text: '← touched' }) : null));
      files.forEach(function (f) {
        var pub = layout === 'layer' ? true : f[3];
        total++; if (pub) nPublic++;
        var st = f[4] === change ? (change === 'refund' ? 'done' : 'active') : 'dim';
        if (f[4] === change) nFiles++;
        tree.appendChild(k.h('div', { class: 'f s-' + st }, k.h('i', { text: '│' }), k.h('i', { text: pub ? '●' : '○', title: pub ? 'public' : 'package-private' }), f[0] + '.java',
          k.h('em', { text: pub ? 'public' : 'package-private' })));
      });
    });
    var nd = Object.keys(touched).length;
    vars.set({ 'folders touched': nd, 'files touched': nFiles, 'public classes': nPublic + ' of ' + total });
    var msg;
    if (layout === 'layer') msg = (change === 'refund' ? 'Adding refunds puts one new file in <b>each of the four</b> layer folders.' : 'Changing the transfer rules touches files in <b>' + nd + ' folders</b> that also hold unrelated features.') +
      ' And because the web folder calls the service folder, which calls the repository folder, <b>every class must be public</b>: a Java class used from another package has to be public, so "public" now means "anyone in the code base".';
    else msg = (change === 'refund' ? 'Refunds are <b>one new folder</b>; nothing else is opened.' : 'The transfer rules live in <b>one folder</b>, together with everything they touch.') +
      ' Inside a feature folder, the repository, the policy and the entity can be <b>package-private</b> (no modifier), so other features cannot reach them. Only the controller and the service are the feature\'s public face.';
    note.say(msg);
  }
  var lSeg = k.seg([['layer', 'By layer'], ['feature', 'By feature']], layout, function (v) { layout = v; draw(); }, {
    name: 'Package layout',
    help: '<b>By layer</b> groups classes by their technical role (all controllers together). <b>By feature</b> groups them by what they are about (everything for transfers together). The same classes; only the folders differ.'
  });
  var cSeg = k.seg([['refund', 'Add refunds'], ['rule', 'Change transfer rules']], change, function (v) { change = v; draw(); }, {
    name: 'Change',
    help: '<b>Add refunds</b> adds a new feature (green files). <b>Change transfer rules</b> edits an existing one (purple files). Count the folders each change opens, and the classes that had to be public.'
  });
  body.appendChild(k.tools(lSeg));
  body.appendChild(k.tools(cSeg));
  body.appendChild(vars.el);
  body.appendChild(tree);
  body.appendChild(k.legend([['active', 'file that changes'], ['done', 'new file'], ['dim', 'untouched']]));
  body.appendChild(note);
  draw();
});
