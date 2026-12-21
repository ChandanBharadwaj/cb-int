/* Widgets for pages/09-modern-patterns.html
   p09-wiring       dependency injection: swap the store, the notifier and the clock at the
                    composition root; only the root changes, OrderService never does
   p09-inject       constructor vs setter vs field injection: the test code each needs, and what
                    happens when the test forgets the notifier
   p09-uml-repo     repository structure; tap a class for its role
   p09-uml-spec     specification structure; tap a class
   p09-spec         specification builder: rule A and/or (not) rule B over eight orders, with the
                    SQL WHERE clause the same rule builds
   p09-uml-null     null object structure; tap a class
   p09-uml-events   domain events structure; tap a class
   p09-seq-events   placing an order: record, save, commit, pull events, publish, handle
   p09-events       an in-process bus: publish before commit / after commit / outbox, with a
                    failed commit or a crash, and handlers switched on or off
   p09-layers       one POST /orders through controller, service, domain and data; layered or
                    ports and adapters; bad imports flagged
   p09-smells       spot the smell: ten snippets, pick the smell, see the fix
   Names, data and results match code/09-modern-patterns/*.java and
   code-py/09-modern-patterns/*.py. */

(function () {
  if (document.getElementById('p09-style')) return;
  var st = document.createElement('style');
  st.id = 'p09-style';
  st.textContent =
    '.p09-out{margin-top:10px;border-radius:10px;border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));padding:8px 12px;font-size:.95rem;line-height:1.5}' +
    '.p09-out b.h{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block;margin-bottom:2px}' +
    '.p09-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    /* order table for the specification builder */
    '.p09-tbl{width:100%;border-collapse:separate;border-spacing:0 4px;font:500 .84rem/1.3 var(--mono);margin-top:6px}' +
    '.p09-tbl th{font:700 .7rem var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft);text-align:left;padding:0 6px}' +
    '.p09-tbl td{padding:5px 6px;background:var(--bg-inset);border-top:1.5px solid transparent;border-bottom:1.5px solid transparent;transition:background .25s,opacity .25s}' +
    '.p09-tbl td:first-child{border-radius:8px 0 0 8px;border-left:1.5px solid transparent}' +
    '.p09-tbl td:last-child{border-radius:0 8px 8px 0;border-right:1.5px solid transparent}' +
    '.p09-tbl tr.s-done td{background:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));border-color:var(--v-done)}' +
    '.p09-tbl tr.s-dim td{opacity:.45}' +
    '.p09-expr{margin-top:8px;font:600 .9rem/1.5 var(--mono);overflow-wrap:anywhere}' +
    '.p09-sql{margin-top:4px;padding:6px 10px;border-radius:8px;background:var(--bg-inset);font:500 .82rem/1.5 var(--mono);overflow-wrap:anywhere}' +
    /* event log */
    '.p09-log{display:flex;flex-direction:column;gap:5px;margin-top:10px}' +
    '.p09-log .st{border:1.5px solid var(--l,var(--border));background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));border-radius:8px;padding:4px 10px;font-size:.9rem;line-height:1.4}' +
    '.p09-log .st i{font-style:normal;font:700 .7rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:6px}' +
    '.p09-toggles .viz-btn.on{background:var(--v-active);color:var(--v-active-ink);border-color:var(--v-active)}' +
    /* layers */
    '.p09-band{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p09-band.ring{fill:color-mix(in srgb,var(--v-active) 9%,var(--bg-inset))}' +
    '.p09-bl{fill:var(--text-soft);font:700 12px var(--sans);letter-spacing:.04em}' +
    '.p09-box rect{fill:var(--f,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.5;transition:fill .25s,stroke .25s}' +
    '.p09-box text{fill:var(--i,var(--text));font:600 13px var(--sans);text-anchor:middle;dominant-baseline:central}' +
    '.p09-box.s-dim{opacity:.35}' +
    '.p09-imp{stroke:var(--l,var(--svg-stroke));stroke-width:1.8;fill:none;transition:stroke .25s,stroke-width .25s}' +
    '.p09-imp.dash{stroke-dasharray:5 4}' +
    '.p09-imp.s-active,.p09-imp.s-done,.p09-imp.s-bad,.p09-imp.s-compare{stroke-width:3}' +
    '.p09-head{fill:var(--l,var(--svg-stroke))}' +
    '.p09-x{fill:var(--v-bad);font:800 15px var(--sans);text-anchor:middle;dominant-baseline:central}' +
    /* quiz */
    '.p09-ans .viz-btn.s-done{background:var(--v-done);color:var(--v-done-ink);border-color:var(--v-done)}' +
    '.p09-ans .viz-btn.s-bad{background:var(--v-bad);color:var(--v-bad-ink);border-color:var(--v-bad)}' +
    '.p09-q{margin-top:6px;font-size:.95rem;line-height:1.5}';
  document.head.appendChild(st);
})();

function p09Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ---------- structure diagrams: tap a class for its role ---------- */
function p09Uml(id, spec) {
  DSA.viz(id, function (body, k) {
    var note = p09Note(k);
    var cd = k.classDiagram({ label: spec.label, classes: spec.classes, relations: spec.relations, maxBox: spec.maxBox || 200 });
    cd.onClass(function (cid) {
      var r = spec.roles[cid];
      if (!r) return;
      var s = {};
      (r.with || []).forEach(function (x) { s[x] = 'done'; });
      s[cid] = 'active';
      cd.set(s);
      note.say('<b>' + r.t + '.</b> ' + r.d);
    });
    k.explain('Tap a class', 'Selects that box (purple) and says what it does in the pattern, using the class from this page\'s code. Green boxes are the ones it works with directly. On a phone the boxes show names only; the caption carries the members that matter.');
    body.appendChild(k.stage(cd.el));
    body.appendChild(k.legend([['active', 'selected'], ['done', 'works with it']]));
    body.appendChild(note);
    note.say(spec.intro);
  });
}

/* ================= dependency injection: the composition root ================= */
DSA.viz('p09-wiring', function (body, k) {
  var PROD = { store: 'db', notify: 'sms', clock: 'system' };
  var pick = { store: 'db', notify: 'sms', clock: 'system' };
  var NAMES = {
    store: { db: 'SqlOrderRepo', mem: 'InMemoryRepo' },
    notify: { sms: 'SmsNotifier', email: 'EmailNotifier' },
    clock: { system: 'SystemClock', fixed: 'FixedClock' }
  };
  var LINES = {
    store: { db: 'var r = new SqlOrderRepository(url);', mem: 'var r = new InMemoryOrderRepository();' },
    notify: { sms: 'var n = new SmsNotifier();', email: 'var n = new EmailNotifier();' },
    clock: { system: 'var c = Clock.systemUTC();', fixed: 'var c = Clock.fixed(t, UTC);' }
  };
  var holder = k.h('div'), codeHolder = k.h('div'), vars = k.vars(), note = p09Note(k);
  function draw() {
    var changed = ['store', 'notify', 'clock'].filter(function (s) { return pick[s] !== PROD[s]; });
    var classes = [
      { id: 'S', name: 'OrderService', fields: ['- repo: OrderRepository', '- notifier: Notifier', '- clock: Clock'], methods: ['+ place(c, paise)'], x: 220, y: 50 },
      { id: 'R', name: 'OrderRepository', kind: 'interface', x: 80, y: 190 },
      { id: 'N', name: 'Notifier', kind: 'interface', x: 232, y: 190 },
      { id: 'C', name: 'Clock', kind: 'abstract', x: 368, y: 190 },
      { id: 'r', name: NAMES.store[pick.store], x: 80, y: 290 },
      { id: 'n', name: NAMES.notify[pick.notify], x: 232, y: 290 },
      { id: 'c', name: NAMES.clock[pick.clock], x: 368, y: 290 },
      { id: 'M', name: 'CompositionRoot', methods: ['+ main()'], x: 220, y: 395 }
    ];
    var rel = [
      { from: 'S', to: 'R', type: 'dependency' }, { from: 'S', to: 'N', type: 'dependency' }, { from: 'S', to: 'C', type: 'dependency' },
      { from: 'r', to: 'R', type: 'implements' }, { from: 'n', to: 'N', type: 'implements' }, { from: 'c', to: 'C', type: 'implements' },
      { from: 'M', to: 'r', type: 'dependency' }, { from: 'M', to: 'n', type: 'dependency' }, { from: 'M', to: 'c', type: 'dependency' }
    ];
    var cd = k.classDiagram({ label: 'dependency injection wiring', classes: classes, relations: rel, maxBox: 190 });
    var s = {}, ids = { store: 'r', notify: 'n', clock: 'c' };
    changed.forEach(function (x) { s[ids[x]] = 'done'; s['M-' + ids[x]] = 'done'; });
    if (changed.length) s.M = 'compare';
    cd.set(s);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    var code = k.code(['// CompositionRoot.main()', LINES.store[pick.store], LINES.notify[pick.notify], LINES.clock[pick.clock], 'var s = new OrderService(r, n, c);'].join('\n'));
    code.line(changed.map(function (x) { return { store: 2, notify: 3, clock: 4 }[x]; }));
    codeHolder.textContent = '';
    codeHolder.appendChild(code.el);
    vars.set({
      'classes edited': changed.length ? '1 (the root)' : '0',
      'OrderService edited': 'no',
      'needs a database': pick.store === 'db' ? 'yes' : 'no',
      'same time every run': pick.clock === 'fixed' ? 'yes' : 'no'
    });
    var msg;
    if (!changed.length) msg = 'Production wiring: a SQL repository, SMS and the system clock. <code>OrderService</code> holds three fields typed by interfaces and never names a concrete class. Change any choice above.';
    else {
      msg = 'You changed ' + changed.length + ' line' + (changed.length > 1 ? 's' : '') + ' in <code>main</code> (amber box, highlighted lines). The green box' + (changed.length > 1 ? 'es are' : ' is') + ' what you swapped in. <code>OrderService</code> and the three interfaces are untouched: its constructor still takes <code>(OrderRepository, Notifier, Clock)</code>.';
      if (pick.store === 'mem' && pick.clock === 'fixed') msg += ' This is the test wiring: no database, and <code>place()</code> stamps the same instant on every run, so a test can assert on it.';
      else if (pick.store === 'mem') msg += ' A test with this wiring needs no database, but the timestamp still changes on every run.';
      if (pick.notify === 'email') msg += ' SMS to email is a business change, and it did not touch the class that takes orders.';
    }
    note.say(msg);
  }
  var segS = k.seg([['db', 'Database'], ['mem', 'In-memory fake']], pick.store, function (v) { pick.store = v; draw(); }, {
    name: 'Store', help: 'Chooses which <code>OrderRepository</code> the composition root creates. The swapped class turns green and <code>main</code> turns amber; <code>OrderService</code> stays grey, because it only knows the interface.'
  });
  var segN = k.seg([['sms', 'SMS'], ['email', 'Email']], pick.notify, function (v) { pick.notify = v; draw(); }, {
    name: 'Notifier', help: 'Switches customer messages between SMS and email. Watch the code panel: one <code>new</code> changes in <code>main</code>, and nothing else does.'
  });
  var segC = k.seg([['system', 'System clock'], ['fixed', 'Fixed clock']], pick.clock, function (v) { pick.clock = v; draw(); }, {
    name: 'Clock', help: 'Picks <code>Clock.systemUTC()</code> or <code>Clock.fixed(...)</code>. With a fixed clock every run stamps the same time, which is what lets a test check time rules; the "same time every run" chip shows it.'
  });
  body.appendChild(k.tools(segS, segN));
  body.appendChild(k.tools(segC));
  body.appendChild(holder);
  body.appendChild(k.legend([['compare', 'the one class you edit'], ['done', 'swapped in']]));
  body.appendChild(codeHolder);
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ================= constructor vs setter vs field injection ================= */
DSA.viz('p09-inject', function (body, k) {
  var style = 'ctor', forget = false;
  var TEST = {
    ctor: {
      ok: ['var repo = new InMemoryOrderRepository();', 'var sms = new SmsNotifier();', 'var svc = new OrderService(repo, sms, c);', 'svc.place("asha", 49_900);'],
      bad: ['var repo = new InMemoryOrderRepository();', '', 'var svc = new OrderService(repo, c);', 'svc.place("asha", 49_900);'],
      badLine: 3
    },
    setter: {
      ok: ['var repo = new InMemoryOrderRepository();', 'var sms = new SmsNotifier();', 'var svc = new SetterInjectedService();', 'svc.setRepo(repo);', 'svc.setNotifier(sms);', 'svc.place("asha");'],
      bad: ['var repo = new InMemoryOrderRepository();', '', 'var svc = new SetterInjectedService();', 'svc.setRepo(repo);', '// setNotifier never called', 'svc.place("asha");'],
      badLine: 6
    },
    field: {
      ok: ['var repo = new InMemoryOrderRepository();', 'var sms = new SmsNotifier();', 'var svc = new FieldInjectedService();', '// private fields: no setter, no', '// constructor, so use reflection', 'injectFields(svc, Map.of(', '    OrderRepository.class, repo,', '    Notifier.class, sms));', 'svc.place("asha");'],
      bad: ['var repo = new InMemoryOrderRepository();', '', 'var svc = new FieldInjectedService();', '// private fields: no setter, no', '// constructor, so use reflection', 'injectFields(svc, Map.of(', '    OrderRepository.class, repo));', '', 'svc.place("asha");'],
      badLine: 9
    }
  };
  var OUT = {
    ctor: {
      ok: ['done', 'Works.', 'One line builds a complete object. The fields are <code>final</code>, and the constructor lists exactly what the class needs.'],
      bad: ['bad', 'Does not compile.', '<code>OrderService(OrderRepository, Notifier, Clock)</code> cannot be called with 2 arguments. The mistake is found before anything runs. Passing <code>null</code> instead fails at once in the constructor\'s <code>requireNonNull</code>.']
    },
    setter: {
      ok: ['done', 'Works.', 'But the test had to know that this class needs two setter calls; nothing in the type says so.'],
      bad: ['bad', 'Compiles, then fails halfway.', '<code>place()</code> saves order S-1, then throws <code>NullPointerException</code> on <code>notifier.send</code>. The test sees an exception <em>and</em> a saved order: the object was half-built and did half the job.']
    },
    field: {
      ok: ['done', 'Works, with reflection.', 'Without a container the test must call <code>setAccessible(true)</code> on private fields. In Spring code the usual answer is to start a container for the test, which is slower and hides the wiring.']
      , bad: ['bad', 'Compiles, then fails at run time.', '<code>place()</code> throws <code>NullPointerException</code>: nobody wrote the notifier field. A new <code>@Autowired</code> field costs one line, so classes collect them and nobody notices the count.']
    }
  };
  var VARS = {
    ctor: { 'test builds it with': 'new + 3 args', 'fields final': 'yes', 'forgotten one shows up': 'at compile time' },
    setter: { 'test builds it with': 'new + 2 setters', 'fields final': 'no', 'forgotten one shows up': 'mid-method' },
    field: { 'test builds it with': 'reflection', 'fields final': 'no', 'forgotten one shows up': 'mid-method' }
  };
  var codeHolder = k.h('div'), out = k.h('div', { class: 'p09-out' }), vars = k.vars();
  function draw() {
    var t = TEST[style], lines = forget ? t.bad : t.ok;
    var c = k.code(['// the test', '// (c is a fixed Clock)'].concat(lines).join('\n'));
    if (forget) c.line(t.badLine + 2);
    codeHolder.textContent = '';
    codeHolder.appendChild(c.el);
    var o = OUT[style][forget ? 'bad' : 'ok'];
    out.className = 'p09-out s-' + o[0];
    out.innerHTML = '<b class="h">Result</b><b>' + o[1] + '</b> ' + o[2];
    vars.set(VARS[style]);
  }
  var segS = k.seg([['ctor', 'Constructor'], ['setter', 'Setter'], ['field', 'Field']], style, function (v) { style = v; draw(); }, {
    name: 'Injection style', help: 'Switches the class under test between constructor, setter and field injection. The code panel shows the test you must write for that style, and the chips sum up what it costs.'
  });
  var segF = k.seg([['no', 'Test is complete'], ['yes', 'Test forgets the notifier']], 'no', function (v) { forget = v === 'yes'; draw(); }, {
    name: 'Forget a dependency', help: 'Removes the notifier from the test. The highlighted line is where the mistake shows up: at compile time for a constructor, and in the middle of <code>place()</code> for the other two.'
  });
  body.appendChild(k.tools(segS));
  body.appendChild(k.tools(segF));
  body.appendChild(codeHolder);
  body.appendChild(out);
  body.appendChild(vars.el);
  draw();
});

/* ================= repository structure ================= */
p09Uml('p09-uml-repo', {
  label: 'repository structure',
  classes: [
    { id: 'S', name: 'OrderService', fields: ['- orders'], methods: ['+ pay(id)'], x: 115, y: 50 },
    { id: 'R', name: 'OrderRepository', kind: 'interface', methods: ['+ findById(id): Optional', '+ save(order)', '+ findByCustomer(c)'], x: 320, y: 60 },
    { id: 'O', name: 'Order', fields: ['- status', '- lines'], methods: ['+ pay()'], x: 100, y: 215 },
    { id: 'M', name: 'InMemoryRepo', fields: ['- rows: Map'], x: 250, y: 330 },
    { id: 'J', name: 'JpaOrderRepo', x: 380, y: 330 }
  ],
  relations: [
    { from: 'S', to: 'R', type: 'dependency', label: 'uses' },
    { from: 'S', to: 'O', type: 'dependency' },
    { from: 'R', to: 'O', type: 'association', directed: true, toMult: '*' },
    { from: 'M', to: 'R', type: 'implements' }, { from: 'J', to: 'R', type: 'implements' }
  ],
  maxBox: 190,
  intro: '<code>OrderService</code> sees only <code>OrderRepository</code>, an interface shaped like a collection of orders. Production plugs in a database-backed class, tests plug in a map. Tap a class.',
  roles: {
    S: { t: 'Application service', d: '<code>OrderService.pay(id)</code> is three plain steps: <code>findById</code>, <code>order.pay()</code>, <code>save</code>. It has no SQL and no idea which store it got.', with: ['R', 'O'] },
    R: { t: 'Repository (the interface)', d: 'Methods in business words: <code>findById</code> returns an <code>Optional&lt;Order&gt;</code>, <code>save</code> inserts or updates, <code>findByCustomer</code> is a finder. One repository per aggregate root, so there is no <code>OrderLineRepository</code>. The domain owns this interface.', with: ['S', 'O', 'M', 'J'] },
    O: { t: 'Aggregate root', d: '<code>Order</code> keeps its own rules: <code>pay()</code> refuses anything but a PLACED order. The repository loads and saves it whole, lines included.', with: ['R', 'S'] },
    M: { t: 'In-memory fake', d: '<code>InMemoryOrderRepository</code> keeps a <code>HashMap</code> and stores <b>copies</b>, as a database would, so a test that forgets <code>save</code> fails. Unit tests use it; they run with no database.', with: ['R'] },
    J: { t: 'Production implementation', d: 'A JPA or JDBC class, or one Spring Data generates from <code>extends JpaRepository&lt;Order, String&gt;</code>. One contract test runs against it and the fake, so they cannot drift.', with: ['R'] }
  }
});

/* ================= specification structure ================= */
p09Uml('p09-uml-spec', {
  label: 'specification structure',
  classes: [
    { id: 'Q', name: 'ShopOrders', methods: ['+ findAll(spec)'], x: 105, y: 50 },
    { id: 'S', name: 'Spec<T>', kind: 'interface', methods: ['+ isSatisfiedBy(t)', '+ where(): Where', '+ and / or / not'], x: 315, y: 60 },
    { id: 'F', name: 'OrderSpecs', methods: ['+ paid()', '+ totalAtLeast(p)', '+ inCity(c)'], x: 90, y: 230 },
    { id: 'L', name: 'Leaf', x: 210, y: 340 },
    { id: 'A', name: 'And', x: 276, y: 340 },
    { id: 'O', name: 'Or', x: 340, y: 340 },
    { id: 'N', name: 'Not', x: 404, y: 340 }
  ],
  relations: [
    { from: 'Q', to: 'S', type: 'dependency' },
    { from: 'F', to: 'L', type: 'dependency', label: 'makes' },
    { from: 'L', to: 'S', type: 'implements' }, { from: 'A', to: 'S', type: 'implements' },
    { from: 'O', to: 'S', type: 'implements' }, { from: 'N', to: 'S', type: 'implements' }
  ],
  maxBox: 180,
  intro: 'Every box at the bottom is a <code>Spec</code>. Leaves hold one rule; <code>And</code>, <code>Or</code> and <code>Not</code> hold other specs, so rules nest. (In the code the combinators are anonymous classes made by <code>and()</code>, <code>or()</code>, <code>not()</code>.) Tap a class.',
  roles: {
    Q: { t: 'A user of specifications', d: 'The in-memory repository has one method, <code>findAll(spec)</code>, instead of a method per combination. A SQL repository runs <code>"SELECT ... WHERE " + spec.where().sql()</code> with the spec\'s parameters.', with: ['S'] },
    S: { t: 'Specification', d: '<code>isSatisfiedBy(order)</code> answers for one order in memory; <code>where()</code> gives the same rule as a SQL fragment with <code>?</code> parameters. <code>and</code>, <code>or</code> and <code>not</code> are default methods that return new specs.', with: ['Q', 'L', 'A', 'O', 'N'] },
    F: { t: 'The business vocabulary', d: '<code>OrderSpecs.paid()</code>, <code>totalAtLeast(100_000)</code>, <code>cashOnDelivery()</code>, <code>inCity("Pune")</code>: each rule written once, in business words, and combined where it is used.', with: ['L'] },
    L: { t: 'Leaf specification', d: 'Holds one test (a lambda such as <code>o -&gt; o.status() == PAID</code>) and its SQL (<code>status = ?</code> with the parameter <code>"PAID"</code>).', with: ['S', 'F'] },
    A: { t: 'Composite: and', d: 'Holds two specs. Matches when both do; its SQL is <code>(left AND right)</code> with both parameter lists joined.', with: ['S'] },
    O: { t: 'Composite: or', d: 'Holds two specs. Matches when either does; SQL <code>(left OR right)</code>.', with: ['S'] },
    N: { t: 'Composite: not', d: 'Holds one spec and flips it; SQL <code>NOT inner</code>. <code>totalAtLeast(100_000).and(paid().not())</code> is "big and unpaid".', with: ['S'] }
  }
});

/* ================= specification builder ================= */
DSA.viz('p09-spec', function (body, k) {
  var DATA = [
    ['O-1', 'PAID', 120000, 'CARD', 'Pune'], ['O-2', 'PENDING', 45000, 'COD', 'Pune'],
    ['O-3', 'PAID', 30000, 'UPI', 'Mumbai'], ['O-4', 'CANCELLED', 150000, 'CARD', 'Delhi'],
    ['O-5', 'PAID', 99900, 'COD', 'Mumbai'], ['O-6', 'PENDING', 210000, 'UPI', 'Pune'],
    ['O-7', 'PAID', 250000, 'COD', 'Delhi'], ['O-8', 'PENDING', 15000, 'CARD', 'Mumbai']
  ].map(function (r) { return { id: r[0], status: r[1], total: r[2], pay: r[3], city: r[4] }; });
  var RULES = {
    paid: { java: 'paid()', sql: 'status = ?', p: '"PAID"', t: function (o) { return o.status === 'PAID'; } },
    big: { java: 'totalAtLeast(100_000)', sql: 'total_paise >= ?', p: '100000', t: function (o) { return o.total >= 100000; } },
    cod: { java: 'cashOnDelivery()', sql: 'payment = ?', p: '"COD"', t: function (o) { return o.pay === 'COD'; } },
    pune: { java: 'inCity("Pune")', sql: 'city = ?', p: '"Pune"', t: function (o) { return o.city === 'Pune'; } }
  };
  var OPTS = [['paid', 'Paid'], ['big', '≥ ₹1,000'], ['cod', 'Cash on delivery'], ['pune', 'Pune']];
  var a = 'big', op = 'and', b = 'paid', neg = true;
  function rupees(p) { var r = p / 100; return '₹' + (r % 1 ? r.toFixed(2) : r.toLocaleString('en-IN')); }
  var tbl = k.h('table', { class: 'p09-tbl' }), rows = [];
  tbl.appendChild(k.h('tr', ['Id', 'Status', 'Total', 'Pay', 'City'].map(function (t) { return k.h('th', { text: t }); })));
  DATA.forEach(function (o) {
    var tr = k.h('tr', [o.id, o.status, rupees(o.total), o.pay, o.city].map(function (t) { return k.h('td', { text: t }); }));
    rows.push(tr); tbl.appendChild(tr);
  });
  var expr = k.h('div', { class: 'p09-expr' }), sql = k.h('div', { class: 'p09-sql' }), vars = k.vars(), note = p09Note(k);
  function draw() {
    var A = RULES[a], B = RULES[b];
    var test = function (o) { var y = neg ? !B.t(o) : B.t(o); return op === 'and' ? A.t(o) && y : A.t(o) || y; };
    var hit = [];
    DATA.forEach(function (o, i) { var m = test(o); rows[i].className = m ? 's-done' : 's-dim'; if (m) hit.push(o.id); });
    var bj = neg ? B.java + '.not()' : B.java, bs = neg ? 'NOT ' + B.sql : B.sql;
    expr.innerHTML = k.esc(A.java + '.' + op + '(' + bj + ')');
    sql.innerHTML = 'WHERE (' + k.esc(A.sql) + ' ' + op.toUpperCase() + ' ' + k.esc(bs) + ')<br>params: [' + k.esc(A.p) + ', ' + k.esc(B.p) + ']';
    vars.set({ matches: hit.length + ' of 8', ids: hit.length ? hit.join(' ') : 'none' });
    var msg = 'The same rule object answers <code>isSatisfiedBy</code> for each row (green rows match) and builds the WHERE clause below. ';
    if (a === b) msg += 'Rule A and rule B are the same rule here: ' + (neg ? (op === 'and' ? 'a rule <b>and</b> its opposite matches nothing.' : 'a rule <b>or</b> its opposite matches everything.') : 'combining a rule with itself changes nothing.');
    else if (a === 'big' && b === 'paid' && neg && op === 'and') msg += 'This is the support team\'s list from the text: big orders that are not paid, O-4 and O-6.';
    else msg += 'Change one part and only the rule object changes; no repository method is added for the new combination.';
    note.say(msg);
  }
  var segA = k.seg(OPTS, a, function (v) { a = v; draw(); }, { name: 'Rule A', help: 'The first rule. Each one is a leaf specification from <code>OrderSpecs</code>; the green rows are the orders the combined rule matches.' });
  var segO = k.seg([['and', 'and'], ['or', 'or']], op, function (v) { op = v; draw(); }, { name: 'and / or', help: 'How A and B combine. <b>and</b> keeps rows that match both, so the green set shrinks; <b>or</b> keeps rows that match either, so it grows. The SQL shows AND or OR in the same place.' });
  var segB = k.seg(OPTS, b, function (v) { b = v; draw(); }, { name: 'Rule B', help: 'The second rule, combined with A by the and / or choice.' });
  var segN = k.seg([['pos', 'B'], ['neg', 'not B']], 'neg', function (v) { neg = v === 'neg'; draw(); }, { name: 'B or not B', help: 'Negates rule B with <code>not()</code>. Watch the SQL gain <code>NOT</code> and the green rows flip for B\'s part of the rule.' });
  body.appendChild(k.tools(segA));
  body.appendChild(k.tools(segO, segN));
  body.appendChild(k.tools(segB));
  body.appendChild(expr);
  body.appendChild(sql);
  body.appendChild(tbl);
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ================= null object structure ================= */
p09Uml('p09-uml-null', {
  label: 'null object structure',
  classes: [
    { id: 'C', name: 'Checkout', fields: ['- discount: Discount', '- notifier: Notifier'], methods: ['+ total(sub)'], x: 115, y: 50 },
    { id: 'D', name: 'Discount', kind: 'interface', methods: ['+ off(sub): long', '+ label(): String'], x: 320, y: 55 },
    { id: 'P', name: 'PercentOff', kind: 'record', methods: ['+ off: sub * p / 100'], x: 175, y: 215 },
    { id: 'N', name: 'NoDiscount', kind: 'enum', methods: ['+ off: 0', '+ label: "no discount"'], x: 345, y: 215 }
  ],
  relations: [
    { from: 'C', to: 'D', type: 'association', directed: true },
    { from: 'P', to: 'D', type: 'implements' }, { from: 'N', to: 'D', type: 'implements' }
  ],
  maxBox: 190,
  intro: '<code>Checkout</code> always has a <code>Discount</code>. When there is no coupon it holds <code>NoDiscount.INSTANCE</code>, so <code>total</code> has one path and no null checks. Tap a class.',
  roles: {
    C: { t: 'Client', d: '<code>Checkout.total</code> is <code>subtotal - discount.off(subtotal)</code>, then <code>notifier.send(...)</code>. No <code>if (discount != null)</code>, so there is no check to forget.', with: ['D'] },
    D: { t: 'The interface', d: '<code>Discount</code> is what the client needs. A null object is only possible because there is an interface to implement.', with: ['C', 'P', 'N'] },
    P: { t: 'A real implementation', d: '<code>PercentOff(10)</code> takes 10% off ₹500, leaving ₹450, and labels itself "10% off".', with: ['D'] },
    N: { t: 'Null object', d: '<code>NoDiscount</code> takes nothing off and labels itself "no discount". It has no state, so one shared instance (an enum constant) is enough. The notifier\'s null object is a lambda that does nothing: <code>text -&gt; { }</code>.', with: ['D'] }
  }
});

/* ================= domain events structure ================= */
p09Uml('p09-uml-events', {
  label: 'domain events structure',
  classes: [
    { id: 'S', name: 'OrderService', methods: ['+ place(order)'], x: 105, y: 50 },
    { id: 'B', name: 'EventBus', fields: ['- handlers: Map'], methods: ['+ subscribe(type, h)', '+ publish(e)'], x: 320, y: 60 },
    { id: 'O', name: 'Order', fields: ['- events: List'], methods: ['+ place()', '+ pullEvents()'], x: 105, y: 215 },
    { id: 'E', name: 'OrderPlaced', kind: 'record', fields: ['eventId, orderId'], x: 320, y: 215 },
    { id: 'H', name: 'EmailHandler', x: 245, y: 345 },
    { id: 'P', name: 'PointsHandler', x: 385, y: 345 }
  ],
  relations: [
    { from: 'S', to: 'B', type: 'dependency', label: 'publish' },
    { from: 'S', to: 'O', type: 'dependency' },
    { from: 'O', to: 'E', type: 'dependency', label: 'records' },
    { from: 'H', to: 'E', type: 'dependency' }, { from: 'P', to: 'E', type: 'dependency' }
  ],
  maxBox: 180,
  intro: '<code>Order</code> records an <code>OrderPlaced</code> while it changes; <code>OrderService</code> saves the order, then hands the recorded events to the bus; handlers subscribed to that type react. Tap a class.',
  roles: {
    S: { t: 'Application service', d: 'Runs the use case: <code>order.place()</code>, <code>save</code>, commit, then <code>pullEvents()</code> and <code>bus.publish(e)</code> for each. It decides <em>when</em> to publish, which is the hard part (see the widget below).', with: ['O', 'B'] },
    B: { t: 'Event bus', d: 'Keeps a list of handlers per event class. <code>subscribe(OrderPlaced.class, h)</code> returns a handle that unsubscribes; <code>publish(e)</code> calls every handler for <code>e</code>\'s class, on the same thread in this version.', with: ['S', 'H', 'P'] },
    O: { t: 'Aggregate that records events', d: '<code>place()</code> changes the status and appends an <code>OrderPlaced</code> to a private list. <code>Order</code> does not know the bus exists, so a unit test reads <code>pullEvents()</code> directly.', with: ['E', 'S'] },
    E: { t: 'Domain event', d: 'An immutable record named in the past tense. It carries an <code>eventId</code> so that handlers can skip a repeat when delivery is at least once.', with: ['O', 'H', 'P'] },
    H: { t: 'Handler', d: 'Sends the confirmation email. It knows the event type, not the order service. Adding SMS is one more handler, with no change to <code>Order</code> or the service.', with: ['E', 'B'] },
    P: { t: 'Handler', d: 'Adds loyalty points. To be safe under repeated delivery, it remembers the event ids it has handled and skips a repeat.', with: ['E', 'B'] }
  }
});

DSA.viz('p09-seq-events', function (body, k) {
  k.sequencePlayer({
    label: 'placing an order with domain events',
    actors: [{ id: 's', name: 'OrderService', short: 'Service' }, { id: 'o', name: 'Order' }, { id: 'r', name: 'Repository' }, { id: 'b', name: 'EventBus' }, { id: 'h', name: 'Email handler', short: 'Email' }],
    messages: [
      { from: 's', to: 'o', text: 'place()', note: '<b>OrderService</b> has opened a transaction and calls <code>order.place()</code>. The order checks it is NEW and moves to PLACED.' },
      { from: 'o', to: 'o', text: 'record event', note: 'While it changes, <b>Order</b> appends <code>OrderPlaced("E-O-1-placed", "O-1", "asha", 49900)</code> to its own list. Nothing is sent yet.' },
      { from: 'o', to: 's', kind: 'return', text: 'ok', note: '<b>Order</b> returns. The event exists only in memory.' },
      { from: 's', to: 'r', text: 'save(order)', note: '<b>OrderService</b> saves the order through the repository; the row is written inside the open transaction.' },
      { from: 'r', to: 's', kind: 'return', text: 'saved', note: 'Saved, but not yet committed: another transaction cannot see it, and a failure now would still roll it back.' },
      { from: 's', to: 's', text: 'commit', note: '<b>OrderService</b> commits. Only now is O-1 real. This is the line that decides everything: publish before it and a failed commit leaves an email for nothing; publish after it and a crash here loses the email.' },
      { from: 's', to: 'o', text: 'pullEvents()', note: 'After the commit, the service takes the recorded events; the order\'s list is now empty.' },
      { from: 'o', to: 's', kind: 'return', text: '[OrderPlaced]', note: 'One event comes back.' },
      { from: 's', to: 'b', text: 'publish(e)', note: '<b>OrderService</b> publishes it. This bus is synchronous, so the service waits for every handler.' },
      { from: 'b', to: 'h', text: 'on(OrderPlaced)', note: 'The bus calls each handler subscribed to <code>OrderPlaced</code>; here the email handler sends "Order O-1 placed".' },
      { from: 'h', to: 'b', kind: 'return', text: 'done', note: 'The handler returns. If it had thrown, the order would still be committed; the exception would reach the service after the fact.' },
      { from: 'b', to: 's', kind: 'return', text: 'done', note: '<code>publish</code> returns. The service never named the email handler. An outbox would replace the last four messages with "insert outbox row" before the commit and a relay later.' }
    ]
  }, { intro: 'Press Play to follow one order from <code>place()</code> to the email, and see where the commit sits.' });
});

/* ================= event bus: timing and failures ================= */
DSA.viz('p09-events', function (body, k) {
  var timing = 'after', fail = 'none', on = { email: true, points: true, analytics: false };
  var H = {
    email: ['Email', 'email asha: "Order O-1 placed"'],
    points: ['Points', 'add 4 loyalty points to asha'],
    analytics: ['Analytics', 'count one order in today\'s dashboard']
  };
  var log = k.h('div', { class: 'p09-log' }), out = k.h('div', { class: 'p09-out' }), vars = k.vars();
  function run() {
    var steps = [], saved = false, ran = 0, lost = false, phantom = false, delayed = false, dup = false;
    function step(kind, t, s) { steps.push([kind, t, s || 'idle']); }
    function handlers(tag) {
      Object.keys(H).forEach(function (h) { if (on[h]) { step(tag || 'handler', H[h][0] + ': ' + H[h][1], 'done'); ran++; } });
      if (!ran && !Object.keys(H).some(function (h) { return on[h]; })) step('bus', 'publish(OrderPlaced): no handler is subscribed, so nothing runs', 'idle');
    }
    step('tx', 'BEGIN transaction');
    step('domain', 'order.place(): O-1 is PLACED and records OrderPlaced');
    step('tx', 'INSERT order O-1 (not committed yet)');
    if (timing === 'outbox') step('tx', 'INSERT outbox row E-O-1-placed, in the same transaction');
    if (timing === 'before') { step('bus', 'publish(OrderPlaced), before the commit', 'compare'); handlers(); }
    if (fail === 'commit') {
      step('tx', 'COMMIT fails (say, a deadlock): everything in the transaction is rolled back', 'bad');
      if (timing === 'before' && ran) phantom = true;
    } else {
      step('tx', 'COMMIT: O-1 is saved' + (timing === 'outbox' ? ', and so is its outbox row' : ''), 'done');
      saved = true;
      if (fail === 'crash') {
        step('crash', 'the process dies (a deploy, an out-of-memory kill)', 'bad');
        if (timing === 'after') lost = true;
        if (timing === 'outbox') {
          step('relay', 'after restart, the relay finds the unsent outbox row and publishes it', 'compare');
          handlers(); delayed = true;
          step('relay', 'the relay marks the row sent', 'done');
        }
      } else if (timing === 'after') { step('bus', 'publish(OrderPlaced), after the commit', 'compare'); handlers(); }
      else if (timing === 'outbox') { step('relay', 'the relay reads the outbox row a moment later and publishes it', 'compare'); handlers(); step('relay', 'the relay marks the row sent', 'done'); }
    }
    log.textContent = '';
    steps.forEach(function (s) { log.appendChild(k.h('div', { class: 'st s-' + s[2] }, k.h('i', { text: s[0] }), s[1])); });
    var any = Object.keys(H).some(function (h) { return on[h]; });
    var verdict, st;
    if (phantom) { st = 'bad'; verdict = '<b>Inconsistent: reactions for an order that does not exist.</b> The handlers ran before the commit, and the commit then failed. The customer has an email and points for O-1, which was rolled back.'; }
    else if (lost && any) { st = 'bad'; verdict = '<b>Inconsistent: the reactions are lost.</b> O-1 is saved, but the event lived only in memory and died with the process. No email, no points, and nothing will retry.'; }
    else if (lost) { st = 'done'; verdict = '<b>Nothing to lose this time.</b> No handler is subscribed, so the event that died with the process had no reactions. Switch a handler on to see it lost.'; }
    else if (fail === 'commit' && timing === 'before') { st = 'compare'; verdict = '<b>Consistent, but only because no handler is subscribed.</b> The event was published before the commit; with a handler on, it would have reacted to an order that was then rolled back.'; }
    else if (fail === 'commit') { st = 'done'; verdict = '<b>Consistent.</b> The commit failed and ' + (timing === 'outbox' ? 'the outbox row was rolled back with the order, so the relay never sees it.' : 'nothing had been published, so no handler ran. The caller gets an error and can retry.'); }
    else if (delayed) { st = 'done'; verdict = '<b>Consistent, a little late.</b> The event was a row in the same transaction as the order, so the crash only delayed it. If the relay had died after publishing and before marking, the event would go out twice: handlers must skip repeated event ids.'; }
    else if (timing === 'before' && fail === 'crash') { st = 'compare'; verdict = '<b>Consistent this time, by luck.</b> The handlers ran before the commit and the commit succeeded. Try "Commit fails" to see the risk of publishing first.'; }
    else { st = 'done'; verdict = '<b>Consistent.</b> ' + (timing === 'before' ? 'It worked, but only because the commit succeeded. Publishing before the commit is a bet that it will.' : timing === 'after' ? 'The happy path. Try "Crash after commit" to see what an in-memory event can lose.' : 'The outbox costs a table and a relay, and delivery becomes at least once.'); }
    out.className = 'p09-out s-' + st;
    out.innerHTML = '<b class="h">Outcome</b>' + verdict;
    vars.set({ 'O-1 saved': saved ? 'yes' : 'no', 'handlers that ran': ran, 'event lost': lost && any ? 'yes' : 'no' });
  }
  var segT = k.seg([['before', 'Before commit'], ['after', 'After commit'], ['outbox', 'Outbox']], timing, function (v) { timing = v; run(); }, {
    name: 'When to publish', help: 'Where <code>publish</code> sits relative to the database commit. With <b>Outbox</b>, the event is written as a row in the same transaction and a relay publishes it later. The step list replays at once.'
  });
  var segF = k.seg([['none', 'Nothing fails'], ['commit', 'Commit fails'], ['crash', 'Crash after commit']], fail, function (v) { fail = v; run(); }, {
    name: 'What goes wrong', help: 'Injects one failure: the commit is rolled back, or the process dies right after a successful commit. Red steps are the failure; the outcome box says whether the order and its reactions still agree.'
  });
  var tog = k.tools(); tog.classList.add('p09-toggles');
  Object.keys(H).forEach(function (h) {
    var b = k.h('button', { type: 'button', class: 'viz-btn' + (on[h] ? ' on' : ''), text: H[h][0] });
    b.addEventListener('click', function () { on[h] = !on[h]; b.classList.toggle('on', on[h]); run(); });
    tog.appendChild(b);
  });
  k.explain('Handler buttons', 'Subscribe or unsubscribe a handler (purple = subscribed). The service and the order do not change when you do; only the list of reactions in the steps does. With no handler subscribed, nothing can be lost.', tog);
  body.appendChild(k.tools(segT));
  body.appendChild(k.tools(segF));
  body.appendChild(k.h('div', { class: 'p09-sub', text: 'Subscribed handlers' }));
  body.appendChild(tog);
  body.appendChild(log);
  body.appendChild(out);
  body.appendChild(vars.el);
  run();
});

/* ================= layers ================= */
DSA.viz('p09-layers', function (body, k) {
  var arch = 'layered', bad = 'none';
  var W = 440, BAND = [[8, 'WEB'], [78, 'SERVICE'], [148, 'DOMAIN'], [218, 'DATA']];
  var BANDH = [[8, 'WEB ADAPTER'], [78, 'APPLICATION'], [148, 'DOMAIN'], [218, 'DATA ADAPTER']];
  function boxes() {
    if (arch === 'layered') return {
      C: { x: 268, y: 38, w: 176, t: 'OrderController' },
      S: { x: 268, y: 108, w: 176, t: 'OrderService' },
      D: { x: 190, y: 178, w: 120, t: 'Order' },
      R: { x: 300, y: 248, w: 176, t: 'JpaOrderRepository' }
    };
    return {
      C: { x: 268, y: 38, w: 176, t: 'OrderController' },
      S: { x: 268, y: 108, w: 176, t: 'OrderService' },
      D: { x: 182, y: 178, w: 100, t: 'Order' },
      P: { x: 336, y: 178, w: 152, t: 'OrderRepository' },
      R: { x: 336, y: 248, w: 152, t: 'JpaOrderRepo' }
    };
  }
  function imports() {   // [id, from, to, dashed]
    if (arch === 'layered') return [['CS', 'C', 'S'], ['SD', 'S', 'D'], ['SR', 'S', 'R']];
    return [['CS', 'C', 'S'], ['SD', 'S', 'D'], ['SP', 'S', 'P'], ['RP', 'R', 'P', true]];
  }
  var BAD = {
    dw: { from: 'D', to: 'C', label: 'Domain imports web', why: '<code>Order.toResponse()</code> returns the controller\'s <code>Response</code>. The arrow points up, out of the domain: a batch job or a test that uses <code>Order</code> now pulls in web classes. The code file\'s architecture test reports <code>BadOrderView (domain) -&gt; Response (controller)</code>.' },
    wr: { from: 'C', to: 'R', label: 'Controller calls the repository', why: 'The controller skips the service and saves directly. The transaction, the domain rules (cash on delivery up to ₹5,000) and the events are all skipped for this one endpoint.' },
    dj: { from: 'D', to: 'R', label: 'Domain imports JPA', why: null }
  };
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 290', role: 'img', 'aria-label': 'layers and imports' });
  var defs = k.s('defs');
  ['idle', 'active', 'done', 'bad', 'compare'].forEach(function (s) {
    var m = k.s('marker', { id: 'p09ah-' + s, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    m.appendChild(k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p09-head' + (s === 'idle' ? '' : ' s-' + s) }));
    defs.appendChild(m);
  });
  svg.appendChild(defs);
  var gB = k.s('g'), gE = k.s('g'), gN = k.s('g');
  svg.appendChild(gB); svg.appendChild(gE); svg.appendChild(gN);
  var vars = k.vars(), out = k.h('div', { class: 'p09-out' });
  var B = {}, E = {};
  function edge(id, a, b, st, dashed, label) {
    var A = B[a], Z = B[b], p;
    if (id === 'bad-wr') {   // route down the right side, around the service and domain boxes
      var x = 432;
      p = 'M' + (A.x + A.w / 2) + ',' + A.y + ' H' + x + ' V' + Z.y + ' H' + (Z.x + Z.w / 2 + 2);
    } else if (id === 'bad-dw') {
      var x2 = A.x - A.w / 2 - 14;
      p = 'M' + (A.x - A.w / 2) + ',' + A.y + ' H' + x2 + ' V' + Z.y + ' H' + (Z.x - Z.w / 2 - 2);
    } else {
      var y1 = A.y + (Z.y > A.y ? 18 : -18), y2 = Z.y + (Z.y > A.y ? -20 : 20);
      var x1 = A.x, x3 = Z.x;
      if (Math.abs(A.x - Z.x) > 40) { x1 = A.x + (Z.x > A.x ? 30 : -30); x3 = Z.x + (Z.x > A.x ? -30 : 30); }
      p = 'M' + x1 + ',' + y1 + ' L' + x3 + ',' + y2;
    }
    var s0 = st || 'idle';
    var el = k.s('path', { d: p, class: 'p09-imp' + (dashed ? ' dash' : '') + (st ? ' s-' + st : ''), 'marker-end': 'url(#p09ah-' + s0 + ')' });
    gE.appendChild(el);
    E[id] = el;
    return el;
  }
  function render(fr) {
    fr = fr || {};
    gB.textContent = ''; gE.textContent = ''; gN.textContent = ''; B = boxes(); E = {};
    (arch === 'layered' ? BAND : BANDH).forEach(function (b, i) {
      gB.appendChild(k.s('rect', { x: 2, y: b[0], width: W - 4, height: 62, rx: 8, class: 'p09-band' + (arch === 'hex' && i === 2 ? ' ring' : '') }));
      gB.appendChild(k.s('text', { x: 10, y: b[0] + 15, class: 'p09-bl' }, b[1]));
    });
    imports().forEach(function (e) {
      var st = (fr.edge === e[0]) ? fr.est : null;
      edge(e[0], e[1], e[2], st, e[3]);
    });
    var b = BAD[bad], badSt = null;
    if (b) {
      var from = b.from, to = b.to;
      if (bad === 'dj') badSt = arch === 'layered' ? 'compare' : 'bad';
      else badSt = 'bad';
      edge('bad-' + bad, from, to, badSt, true);
    }
    Object.keys(B).forEach(function (id) {
      var bx = B[id], s = fr.box && fr.box.indexOf(id) >= 0 ? 'active' : (b && (id === b.from || id === b.to) ? badSt : null);
      var g = k.s('g', { class: 'p09-box' + (s ? ' s-' + s : '') });
      g.appendChild(k.s('rect', { x: bx.x - bx.w / 2, y: bx.y - 17, width: bx.w, height: 34, rx: 8 }));
      g.appendChild(k.s('text', { x: bx.x, y: bx.y }, bx.t));
      gN.appendChild(g);
    });
    if (b) {
      var A = B[b.from], Z = B[b.to];
      var mx = bad === 'wr' ? 432 : bad === 'dw' ? A.x - A.w / 2 - 14 : (A.x + Z.x) / 2 + 14, my = bad === 'wr' ? 150 : bad === 'dw' ? 108 : (A.y + Z.y) / 2;
      if (badSt === 'bad') gN.appendChild(k.s('text', { x: mx - (bad === 'wr' ? 0 : 0), y: my, class: 'p09-x' }, '✗'));
    }
  }
  function frames() {
    var hex = arch === 'hex', R = hex ? 'P' : 'R', SR = hex ? 'SP' : 'SR';
    var f = [
      { box: ['C'], note: '<b>POST /orders</b> arrives with <code>{"customer": "asha", "totalPaise": "49900", "payment": "UPI"}</code>. The controller is the only class that knows this is HTTP.' },
      { box: ['C', 'S'], edge: 'CS', est: 'active', note: 'The controller checks the request\'s <em>shape</em> (every field present, the number parses) and calls <code>service.place(new PlaceOrder(...))</code>. A missing field is a 400 here; no business rule is checked yet.' },
      { box: ['S', R], edge: SR, est: 'active', note: 'The service starts the use case (and the transaction) and asks the repository' + (hex ? ' port' : '') + ' for <code>nextId()</code>.' },
      { box: ['S', 'D'], edge: 'SD', est: 'active', note: 'The service creates <code>new Order(...)</code>. The domain checks its own rule: cash on delivery only up to ₹5,000. Broken, it throws, and the controller turns that into a 422.' },
      { box: ['S', R], edge: SR, est: 'active', note: 'The service calls <code>orders.save(order)</code>.' + (hex ? ' It calls the <b>port</b>, the interface the domain owns.' : '') }
    ];
    if (hex) f.push({ box: ['R', 'P'], edge: 'RP', est: 'active', note: 'At run time the port is the JPA adapter, which runs the INSERT. Its import arrow points <b>up</b>, into the domain: the adapter depends on the port, never the other way round.' });
    f.push({ box: ['S'], note: 'The save returns; the service commits and returns the new id, <code>O-1</code>.' });
    f.push({ box: ['C', 'S'], edge: 'CS', est: 'done', note: 'The controller turns the id into <b>201 Created</b>. The call went down the layers and came back up; every import arrow in the picture still points ' + (hex ? 'towards the domain.' : 'down.') });
    return f;
  }
  var player;
  function describe() {
    var b = BAD[bad];
    if (!b) {
      out.className = 'p09-out s-done';
      out.innerHTML = '<b class="h">Imports</b>' + (arch === 'layered'
        ? 'Every arrow points down: web → service → domain, service → data. The domain depends on nothing above it.'
        : 'Every arrow points towards the domain. The repository <b>interface</b> moved into the domain (a port); the JPA class is an adapter that implements it, so its arrow points up.');
    } else if (bad === 'dj') {
      out.className = 'p09-out s-' + (arch === 'layered' ? 'compare' : 'bad');
      out.innerHTML = '<b class="h">' + b.label + '</b>' + (arch === 'layered'
        ? 'Classic layering allows this arrow, because it points down: <code>Order</code> may use the data layer. That is exactly the weakness ports and adapters fixes. Switch to it and the same import is flagged.'
        : 'Here it breaks the one rule: the domain must not point outwards. <code>Order</code> would depend on JPA\'s <code>EntityManager</code>, so its rules cannot run without a database. The domain should call its own port instead.');
    } else {
      out.className = 'p09-out s-bad';
      out.innerHTML = '<b class="h">' + b.label + '</b>' + b.why;
    }
    vars.set({ style: arch === 'layered' ? 'layered' : 'ports and adapters', 'bad imports': bad === 'none' || (bad === 'dj' && arch === 'layered') ? 0 : 1 });
  }
  function rebuild() {
    describe();
    player.set(frames());
  }
  var segA = k.seg([['layered', 'Layered'], ['hex', 'Ports and adapters']], arch, function (v) { arch = v; rebuild(); }, {
    name: 'Architecture', help: 'Classic layers, or ports and adapters. In the second, the repository interface moves into the domain band and the JPA class becomes an adapter whose arrow points up. The call steps replay for the new picture.'
  });
  var segB = k.seg([['none', 'No bad import'], ['dw', 'Domain → web'], ['wr', 'Web → data'], ['dj', 'Domain → JPA']], bad, function (v) { bad = v; rebuild(); }, {
    name: 'Add an import', help: 'Adds one import that breaks a layering rule, drawn dashed. Red means forbidden in this architecture; amber means the classic layered style allows it but ports and adapters does not. The box below says what goes wrong.'
  });
  body.appendChild(k.tools(segA));
  body.appendChild(k.tools(segB));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'the call now'], ['bad', 'forbidden import'], ['compare', 'allowed only in classic layers']]));
  player = k.player({ frames: frames(), draw: function (f) { render(f); }, interval: 1600 });
  body.appendChild(out);
  body.appendChild(vars.el);
  describe();
});

/* ================= spot the smell ================= */
DSA.viz('p09-smells', function (body, k) {
  var OPTS = [['god', 'God class'], ['envy', 'Feature envy'], ['prim', 'Primitive obsession'], ['shot', 'Shotgun surgery'],
    ['long', 'Long parameter list'], ['switch', 'Switch on type'], ['clump', 'Data clumps'], ['div', 'Divergent change']];
  var Q = [
    { a: 'god', code: ['class OrderManager {', '  Map<String, Integer> stock;', '  List<String> outbox;', '  long price(Cart c) { ... }', '  void reserve(Cart c) { ... }', '  void save(Order o) { ... }', '  String emailText(Order o) {...}', '  byte[] invoicePdf(Order o) {...}', '}  // 2,400 lines'],
      why: 'Pricing, stock, storage, email and PDFs in one class: five reasons to change, and no way to test one without the others.',
      fix: ['// Extract Class, then inject', 'class Checkout {', '  Checkout(Pricing p, Inventory i,', '    OrderRepository r, Receipts m)', '  { ... }', '}'] },
    { a: 'envy', code: ['class ShippingCalc {', '  long chargeableKg(Parcel p) {', '    long kg = p.grams() / 1000;', '    long vol = p.l() * p.w() * p.h();', '    return Math.max(kg, vol / 5000);', '  }', '}'],
      why: 'The method reads four of the parcel\'s fields and none of its own class\'s. The knowledge belongs to <code>Parcel</code>.',
      fix: ['// Move Method', 'record Parcel(long grams,', '    long l, long w, long h) {', '  long chargeableKg() {', '    return Math.max(grams / 1000,', '        l * w * h / 5000);', '  }', '}'] },
    { a: 'prim', code: ['void transfer(String fromAcct,', '              String toAcct,', '              double amount,', '              String currency) { ... }', '', '// a caller, with the ids swapped:', 'transfer(to, from, 99.99, "inr");'],
      why: 'Money as <code>double</code> (0.1 + 0.2 is not 0.3), ids as interchangeable strings, currency as free text. Every mistake compiles.',
      fix: ['// Replace Primitive with Object', 'record AccountId(String value) {}', 'record Money(long paise) { ... }', '', 'void transfer(AccountId from,', '    AccountId to, Money amount)'] },
    { a: 'shot', code: ['// one change: phone numbers get +91', '// UserForm.java  "+91" + phone', '// SmsSender.java "91" + phone', '// Invoice.java   phone.substring(3)', '// Kyc.java       phone.length()==10', '// Export.java    "+91-" + phone'],
      why: 'One small change edits five files, and each one formats the phone a little differently. (A bare <code>String</code> phone is also primitive obsession; the symptom here is the change spreading.)',
      fix: ['// gather the knowledge in one place', 'record Phone(String digits) {', '  Phone { /* validate 10 digits */ }', '  String e164() {', '    return "+91" + digits;', '  }', '}'] },
    { a: 'long', code: ['Booking book(String name,', '    String email, String phone,', '    LocalDate from, LocalDate to,', '    int adults, int kids,', '    boolean breakfast,', '    String roomType, String coupon)'],
      why: 'Ten parameters, two dates and two ints that are easy to swap, and every caller repeats the same groups.',
      fix: ['// Introduce Parameter Object', 'Booking book(Guest guest,', '    DateRange stay, Party party,', '    RoomRequest room)'] },
    { a: 'switch', code: ['double area(Shape s) {', '  switch (s.kind) {', '    case "circle": return PI*s.r*s.r;', '    case "square": return s.a * s.a;', '  }', '}', 'String svg(Shape s) {', '  switch (s.kind) { ... } // again', '}'],
      why: 'The same switch on a kind string in every operation. A triangle edits every one of them, and a missed one falls through.',
      fix: ['// Replace Conditional', '// with Polymorphism', 'sealed interface Shape', '    permits Circle, Square {', '  double area();', '  String svg();', '}'] },
    { a: 'clump', code: ['void ship(String street,', '    String city, String pin) {..}', 'void bill(String street,', '    String city, String pin) {..}', 'boolean serviceable(String street,', '    String city, String pin) {..}'],
      why: 'The same three values travel together everywhere; each method re-checks the PIN, or forgets to.',
      fix: ['// Extract Class for the clump', 'record Address(String street,', '    String city, String pin) {', '  Address { /* 6-digit PIN */ }', '}', 'void ship(Address to) { ... }'] },
    { a: 'div', code: ['class PayrollReport {', '  // edited when tax slabs change', '  long tax(long salary) { ... }', '  // edited when HR wants columns', '  String toCsv(List<Row> r) {...}', '  // edited when the DB moves', '  List<Row> load() { ... }', '}'],
      why: 'One class, three unrelated reasons to change. Three teams edit the same file. It is the mirror image of shotgun surgery.',
      fix: ['// Extract Class by reason to change', 'class TaxCalculator { ... }', 'class PayrollCsv { ... }', 'class PayrollRepository { ... }'] },
    { a: 'prim', code: ['order.setStatus("PAYED");', '', '// elsewhere', 'if (order.getStatus()', '        .equals("PAID")) {', '  ship(order);   // never runs', '}'],
      why: 'A status as a free string: a typo compiles and silently breaks a rule. The set of statuses is fixed, so it should be a type.',
      fix: ['// Replace Primitive with Object', 'enum Status { PLACED, PAID, ... }', '', 'order.pay();   // the order sets', '               // its own status'] },
    { a: 'envy', code: ['// in DeskService', 'boolean canBorrow(Member m) {', '  return m.getLoans().size() < 3', '      && m.getFinesPaise() < 10_000', '      && !m.isBlocked();', '}'],
      why: 'Every value comes from <code>Member</code>, through getters. The rule belongs on the member; left here, the kiosk service will copy it (page 04\'s anaemic model).',
      fix: ['// Move Method', 'class Member {', '  boolean canBorrow() {', '    return loans.size() < 3', '        && fines < 10_000', '        && !blocked;', '  }', '}'] }
  ];
  var idx = 0, picked = null, score = 0, tried = 0, seen = {};
  var codeHolder = k.h('div'), fixHolder = k.h('div'), ans = k.tools(), btns = {}, vars = k.vars(), note = p09Note(k);
  ans.classList.add('p09-ans');
  OPTS.forEach(function (o) {
    var b = k.h('button', { type: 'button', class: 'viz-btn', text: o[1], onclick: function () { choose(o[0]); } });
    btns[o[0]] = b; ans.appendChild(b);
  });
  k.explain('Answer buttons', 'Pick the smell the snippet shows. The right answer turns green and, if you picked another, yours turns red; the caption says why and the fix appears below the snippet.', ans);
  var next = k.button('Next snippet', function () { idx = (idx + 1) % Q.length; picked = null; draw(); }, 'primary',
    'Moves to the next of ' + Q.length + ' snippets (it wraps around to the first). The score counts each snippet once, on your first answer.');
  function choose(a) {
    if (picked) return;
    picked = a;
    if (!seen[idx]) { seen[idx] = 1; tried++; if (a === Q[idx].a) score++; }
    draw();
  }
  function draw() {
    var q = Q[idx];
    codeHolder.textContent = '';
    codeHolder.appendChild(k.h('div', { class: 'p09-sub', text: 'Snippet ' + (idx + 1) + ' of ' + Q.length }));
    codeHolder.appendChild(k.code(q.code.join('\n')).el);
    fixHolder.textContent = '';
    if (picked) {
      fixHolder.appendChild(k.h('div', { class: 'p09-sub', text: 'The fix' }));
      fixHolder.appendChild(k.code(q.fix.join('\n')).el);
    }
    OPTS.forEach(function (o) {
      var s = '';
      if (picked) { if (o[0] === q.a) s = ' s-done'; else if (o[0] === picked) s = ' s-bad'; }
      btns[o[0]].className = 'viz-btn' + s;
    });
    vars.set({ score: score + ' / ' + tried });
    if (!picked) note.say('What is the main smell? Look at who owns the data, how many reasons the code has to change, and what one small change would touch.');
    else {
      var name = OPTS.filter(function (o) { return o[0] === q.a; })[0][1];
      note.say((picked === q.a ? '<b>Right: ' + name + '.</b> ' : '<b>Mainly ' + name + '.</b> ') + q.why);
    }
  }
  body.appendChild(codeHolder);
  body.appendChild(ans);
  body.appendChild(fixHolder);
  body.appendChild(k.tools(next));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});
