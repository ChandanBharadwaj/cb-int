/* Widgets for pages/06-creational-patterns.html
   p06-factory          add XML to a report exporter: class diagram coloured by what you edit / add,
                        for four designs (callers choose, simple factory, factory method, registry)
   p06-uml-af           abstract factory structure; tap a class to see its role and its family
   p06-uml-builder      builder structure; tap a class
   p06-builder          builder playground: toggle optional parts, compare telescoping vs builder vs
                        Python keyword arguments; build() refuses bad mixes
   p06-uml-singleton    singleton (holder idiom) structure; tap a class
   p06-race             two threads call getInstance(): naive lazy, double-checked with and without
                        volatile, holder idiom; an interpreter runs each step and records the frames
   p06-uml-proto        prototype structure; tap a class
   p06-copy             shallow vs deep copy of a group of shapes; mutate the copy, see what the
                        original shares
   p06-uml-pool         object pool structure; tap a class
   p06-chooser          which creational pattern? scenario quiz
   Classes, names and results match code/06-creational-patterns/*.java and code-py/06-creational-patterns. */

(function () {
  if (document.getElementById('p06-style')) return;
  var st = document.createElement('style');
  st.id = 'p06-style';
  st.textContent =
    '.p06-req{margin:10px 0 0;padding:7px 12px;border-radius:9px;border:1px dashed var(--border);background:var(--bg-inset);font-size:.92rem;line-height:1.45}' +
    '.p06-req b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:6px}' +
    '.p06-toggles .viz-btn.on{background:var(--v-active);color:var(--v-active-ink);border-color:var(--v-active)}' +
    '.p06-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:10px;margin-top:10px}' +
    '.p06-col > .viz-label{margin-bottom:4px}' +
    '.p06-verdict{margin-top:10px;border:2px solid var(--l,var(--border));border-radius:10px;padding:8px 12px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));font-size:.93rem;line-height:1.45}' +
    '.p06-verdict h5{margin:0 0 3px;font:700 .98rem var(--sans);color:var(--text)}' +
    /* race */
    '.p06-race{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px;margin-top:10px}' +
    '.p06-card{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:7px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));font-size:.88rem;line-height:1.4;min-width:0}' +
    '.p06-card h5{margin:0 0 4px;font:700 .78rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p06-card .ln{font:600 .84rem var(--mono);overflow-wrap:anywhere}' +
    '.p06-card .sm{color:var(--text-soft);font-size:.82rem}' +
    '.p06-objs{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}' +
    '.p06-obj{font:650 .78rem var(--mono);padding:2px 7px;border-radius:7px;border:1.5px solid var(--l,var(--v-idle-line));background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink))}' +
    '.p06-code{margin-top:10px;border-radius:10px;background:var(--bg-inset);padding:6px 0;font:500 .84rem/1.55 var(--mono);overflow-x:auto}' +
    '.p06-code > div{display:flex;gap:8px;padding:0 10px;white-space:pre;min-height:1.55em}' +
    '.p06-code > div > span:first-child{flex:1 1 auto}' +
    '.p06-code > div.on{background:color-mix(in srgb,var(--v-active) 16%,transparent)}' +
    '.p06-tag{font:700 .7rem var(--sans);padding:1px 6px;border-radius:6px;background:var(--f);color:var(--i);align-self:center}' +
    /* copy picture */
    '.p06-ob rect{fill:color-mix(in srgb,var(--f,var(--bg-card)) 20%,var(--bg-card));stroke:var(--l,var(--border-strong,var(--border)));stroke-width:1.6;transition:fill .3s,stroke .3s}' +
    '.p06-ob text{fill:var(--text);font:600 13px var(--mono);dominant-baseline:central}' +
    '.p06-ob text.k{font:700 12px var(--sans);fill:var(--text-soft)}' +
    '.p06-ar{fill:none;stroke:var(--text-soft);stroke-width:1.5}' +
    '.p06-ar.x{stroke:var(--v-compare);stroke-width:2.2;stroke-dasharray:6 4}' +
    '.p06-ah{fill:var(--text-soft)}' +
    '.p06-hd{fill:var(--text-soft);font:700 13px var(--sans);text-anchor:middle}' +
    /* chooser */
    '.p06-scn{margin-top:10px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg-inset);font-size:.98rem;line-height:1.5}' +
    '.p06-scn b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block;margin-bottom:2px}' +
    '.p06-ans .viz-btn.s-done{background:var(--v-done);color:var(--v-done-ink);border-color:var(--v-done)}' +
    '.p06-ans .viz-btn.s-bad{background:var(--v-bad);color:var(--v-bad-ink);border-color:var(--v-bad)}';
  document.head.appendChild(st);
})();

function p06Set(el, base, state) { el.className = base + (state ? ' s-' + state : ''); }
function p06Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ---------- 1. Add a new format: what changes, per design ---------- */
DSA.viz('p06-factory', function (body, k) {
  var design = 'callers', phase = 'before';
  var W = {
    callers: {
      name: 'Callers choose',
      classes: [
        { id: 'N1', name: 'NightlyJob', methods: ['+ run(format)'], x: 75, y: 40 },
        { id: 'N2', name: 'DownloadReport', methods: ['+ get(format)'], x: 220, y: 40 },
        { id: 'N3', name: 'EmailDigest', methods: ['+ send(format)'], x: 365, y: 40 },
        { id: 'C', name: 'CsvWriter', methods: ['+ write(rows)'], x: 75, y: 190 },
        { id: 'J', name: 'JsonWriter', methods: ['+ write(rows)'], x: 220, y: 190 },
        { id: 'X', name: 'XmlWriter', methods: ['+ write(rows)'], x: 365, y: 190 }
      ],
      relations: [
        { from: 'N1', to: 'C', type: 'dependency' }, { from: 'N1', to: 'J', type: 'dependency' }, { from: 'N1', to: 'X', type: 'dependency' },
        { from: 'N2', to: 'C', type: 'dependency' }, { from: 'N2', to: 'J', type: 'dependency' }, { from: 'N2', to: 'X', type: 'dependency' },
        { from: 'N3', to: 'C', type: 'dependency' }, { from: 'N3', to: 'J', type: 'dependency' }, { from: 'N3', to: 'X', type: 'dependency' }
      ],
      before: { states: { X: 'gone' }, vars: { 'classes you edit': 0, 'new classes': 0, 'places that name a format': 3 },
        code: '// NightlyJob, DownloadReport and\n// EmailDigest each hold a copy:\nRowWriter w;\nif (format.equals("csv"))\n  w = new CsvWriter();\nelse if (format.equals("json"))\n  w = new JsonWriter();\nelse throw new\n  IllegalArgumentException(format);', mark: [3, 4, 5, 6, 7],
        note: '<b>Today:</b> three classes each pick the writer with their own <code>if</code> chain, so each one depends on every writer class (the nine dashed arrows, once XML exists). The copies have already drifted: in the code file, <code>downloadReport</code> quietly returns CSV for a format it does not know.' },
      after: { states: { X: 'done', N1: 'bad', N2: 'bad', N3: 'bad' }, vars: { 'classes you edit': 3, 'new classes': 1, 'places that name a format': 3 },
        code: '// in all three callers:\nif (format.equals("csv"))\n  w = new CsvWriter();\nelse if (format.equals("json"))\n  w = new JsonWriter();\nelse if (format.equals("xml"))  // new\n  w = new XmlWriter();          // new\nelse throw new\n  IllegalArgumentException(format);', mark: [6, 7],
        note: '<b>Add XML:</b> one new class (green), and an edit in all three callers (red). Miss one and that screen still says "unknown format", or worse, quietly sends CSV. Every new format repeats this, and every caller that tests the format needs retesting.' }
    },
    simple: {
      name: 'Simple factory',
      classes: [
        { id: 'N1', name: 'NightlyJob', methods: ['+ run(format)'], x: 75, y: 40 },
        { id: 'N2', name: 'DownloadReport', methods: ['+ get(format)'], x: 220, y: 40 },
        { id: 'N3', name: 'EmailDigest', methods: ['+ send(format)'], x: 365, y: 40 },
        { id: 'F', name: 'Writers', methods: ['+ create(format)'], x: 220, y: 160 },
        { id: 'C', name: 'CsvWriter', methods: ['+ write(rows)'], x: 75, y: 285 },
        { id: 'J', name: 'JsonWriter', methods: ['+ write(rows)'], x: 220, y: 285 },
        { id: 'X', name: 'XmlWriter', methods: ['+ write(rows)'], x: 365, y: 285 }
      ],
      relations: [
        { from: 'N1', to: 'F', type: 'dependency' }, { from: 'N2', to: 'F', type: 'dependency' }, { from: 'N3', to: 'F', type: 'dependency' },
        { from: 'F', to: 'C', type: 'dependency' }, { from: 'F', to: 'J', type: 'dependency' }, { from: 'F', to: 'X', type: 'dependency' }
      ],
      before: { states: { X: 'gone' }, vars: { 'classes you edit': 0, 'new classes': 0, 'places that name a format': 1 },
        code: 'static RowWriter create(String f) {\n  return switch (f) {\n    case "csv" -> new CsvWriter();\n    case "json" -> new JsonWriter();\n    default -> throw new\n      IllegalArgumentException(f);\n  };\n}\n// callers: Writers.create(format)', mark: [2, 3, 4],
        note: '<b>Today:</b> the three callers ask <code>Writers.create(format)</code> and only see the <code>RowWriter</code> interface. One switch is now the only place that knows the writer classes.' },
      after: { states: { X: 'done', F: 'bad' }, vars: { 'classes you edit': 1, 'new classes': 1, 'places that name a format': 1 },
        code: 'static RowWriter create(String f) {\n  return switch (f) {\n    case "csv" -> new CsvWriter();\n    case "json" -> new JsonWriter();\n    case "xml" -> new XmlWriter(); // new\n    default -> throw new\n      IllegalArgumentException(f);\n  };\n}', mark: [5],
        note: '<b>Add XML:</b> one new class and <b>one line</b> in the switch. The callers are not opened. This is the everyday "simple factory": not one of the 23 book patterns, and often all you need. The cost: the factory is still edited for every new format.' }
    },
    method: {
      name: 'Factory method',
      classes: [
        { id: 'B', name: 'ReportExporter', kind: 'abstract', methods: ['+ export(rows)', '# createWriter()'], x: 220, y: 45 },
        { id: 'EC', name: 'CsvExporter', methods: ['# createWriter()'], x: 75, y: 175 },
        { id: 'EJ', name: 'JsonExporter', methods: ['# createWriter()'], x: 220, y: 175 },
        { id: 'EX', name: 'XmlExporter', methods: ['# createWriter()'], x: 365, y: 175 },
        { id: 'C', name: 'CsvWriter', x: 75, y: 285 },
        { id: 'J', name: 'JsonWriter', x: 220, y: 285 },
        { id: 'X', name: 'XmlWriter', x: 365, y: 285 }
      ],
      relations: [
        { from: 'EC', to: 'B', type: 'inherits' }, { from: 'EJ', to: 'B', type: 'inherits' }, { from: 'EX', to: 'B', type: 'inherits' },
        { from: 'EC', to: 'C', type: 'dependency' }, { from: 'EJ', to: 'J', type: 'dependency' }, { from: 'EX', to: 'X', type: 'dependency' }
      ],
      before: { states: { EX: 'gone', X: 'gone' }, vars: { 'classes you edit': 0, 'new classes': 0, 'places that name a format': 2 },
        code: 'abstract class ReportExporter {\n  protected abstract RowWriter\n      createWriter();\n  public final String export(\n      List<Row> rows) {\n    // filter, sort, audit...\n    RowWriter w = createWriter();\n    return w.write(kept);\n  }\n}', mark: [2, 3, 7],
        note: '<b>Today:</b> the base class owns the steps every export shares (drop empty rows, sort, audit) and calls an abstract <code>createWriter()</code>. Each subclass answers that one question. The base class never names a writer.' },
      after: { states: { EX: 'done', X: 'done' }, vars: { 'classes you edit': 0, 'new classes': 2, 'places that name a format': 3 },
        code: 'class XmlExporter\n    extends ReportExporter {\n  protected RowWriter createWriter() {\n    return new XmlWriter();\n  }\n}\n// ReportExporter.export() and the\n// other exporters are not opened.', mark: [3, 4],
        note: '<b>Add XML:</b> two new classes, <b>no edits</b> to old code. The shared steps in <code>export()</code> run for XML without being copied. The cost is one subclass per format, and someone still decides which exporter to use (often a config value or the dependency injection container).' }
    },
    registry: {
      name: 'Registry',
      classes: [
        { id: 'S', name: 'Startup', methods: ['+ main()'], x: 75, y: 40 },
        { id: 'N1', name: 'NightlyJob', methods: ['+ run(format)'], x: 365, y: 40 },
        { id: 'R', name: 'WriterRegistry', fields: ['- makers: Map'], methods: ['+ register(f, maker)', '+ create(f)'], x: 220, y: 165 },
        { id: 'RW', name: 'RowWriter', kind: 'interface', methods: ['+ write(rows)'], x: 220, y: 290 },
        { id: 'C', name: 'CsvWriter', x: 75, y: 390 },
        { id: 'J', name: 'JsonWriter', x: 220, y: 390 },
        { id: 'X', name: 'XmlWriter', x: 365, y: 390 }
      ],
      relations: [
        { from: 'S', to: 'R', type: 'dependency', label: 'register' }, { from: 'N1', to: 'R', type: 'dependency', label: 'create' },
        { from: 'R', to: 'RW', type: 'association', directed: true, toMult: '*' },
        { from: 'C', to: 'RW', type: 'implements' }, { from: 'J', to: 'RW', type: 'implements' }, { from: 'X', to: 'RW', type: 'implements' }
      ],
      before: { states: { X: 'gone' }, vars: { 'classes you edit': 0, 'new classes': 0, 'places that name a format': 1 },
        code: '// at start-up:\nreg.register("csv", CsvWriter::new);\nreg.register("json", JsonWriter::new);\n// anywhere later:\nRowWriter w = reg.create(format);', mark: [2, 3],
        note: '<b>Today:</b> the registry is a map from a format name to a constructor reference. It knows no writer class itself. Start-up code fills it once; every caller asks <code>reg.create(format)</code>.' },
      after: { states: { X: 'done', S: 'compare' }, vars: { 'classes you edit': 0, 'new classes': 1, 'lines of wiring': 1 },
        code: '// at start-up, the only edit:\nreg.register("csv", CsvWriter::new);\nreg.register("json", JsonWriter::new);\nreg.register("xml", XmlWriter::new);\n// anywhere later:\nRowWriter w = reg.create(format);', mark: [4],
        note: '<b>Add XML:</b> one new class and <b>one line of wiring</b> (amber). No class with logic is opened. A plugin can even register itself, which is how the JDK\'s <code>ServiceLoader</code> finds JDBC drivers. The cost: a typo in a format name fails at run time, not at compile time.' }
    }
  };
  var reqEl = k.h('div', { class: 'p06-req' });
  var diag = k.h('div'), codeBox = k.h('div'), vars = k.vars(), note = p06Note(k);
  function show() {
    var d = W[design], s = d[phase];
    reqEl.innerHTML = '<b>' + d.name + '</b> ' + (phase === 'before' ? 'Two formats today: CSV and JSON.' : 'New requirement: "Finance wants XML."');
    var cd = k.classDiagram({ label: d.name + ', ' + phase, classes: d.classes, relations: d.relations, maxBox: 200 });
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
    k.seg([['callers', 'Callers choose'], ['simple', 'Simple factory'], ['method', 'Factory method'], ['registry', 'Registry']], design, function (v) { design = v; show(); }, {
      name: 'Design',
      help: 'Picks how the code decides which writer class to create. The diagram, code and chips switch to that design, so you can compare what the same new format costs in each.'
    }),
    k.seg([['before', 'CSV + JSON'], ['after', 'Add XML']], phase, function (v) { phase = v; show(); }, {
      name: 'CSV + JSON / Add XML',
      help: 'Shows the design before and after the new format arrives. Red boxes are classes you must open and edit, green are new classes, amber is one line of start-up wiring. Fewer red boxes means the old code is safer from the change.'
    })
  ));
  body.appendChild(reqEl);
  body.appendChild(diag);
  body.appendChild(k.legend([['bad', 'must edit'], ['done', 'new class'], ['compare', 'one line of wiring'], ['', 'untouched']]));
  body.appendChild(vars.el);
  body.appendChild(codeBox);
  body.appendChild(note);
  show();
});

/* ---------- structure diagrams: tap a class for its role ---------- */
function p06Uml(id, spec) {
  DSA.viz(id, function (body, k) {
    var cd = k.classDiagram({ label: spec.label, classes: spec.classes, relations: spec.relations, maxBox: spec.maxBox || 200 });
    var note = p06Note(k);
    function pick(cid) {
      var r = spec.roles[cid];
      var st = {};
      (r.with || []).forEach(function (x) { st[x] = 'done'; });
      st[cid] = 'active';
      cd.set(st);
      note.say('<b>' + r.t + '.</b> ' + r.d);
    }
    cd.onClass(pick);
    k.explain('Tap a class', 'Selects that box (purple) and says which part of the pattern it plays, using the book\'s role name and the class from this page\'s code. Green boxes are the ones that work together with it. ' + (spec.tapHelp || ''));
    body.appendChild(k.stage(cd.el));
    if (spec.legend) body.appendChild(k.legend(spec.legend));
    body.appendChild(note);
    note.say(spec.intro);
  });
}

p06Uml('p06-uml-af', {
  label: 'abstract factory structure',
  classes: [
    { id: 'Shop', name: 'Shop', methods: ['+ chargeThenRefund()'], x: 220, y: 30 },
    { id: 'AP', name: 'AcmeProvider', x: 62, y: 140 },
    { id: 'PP', name: 'PaymentProvider', kind: 'interface', methods: ['+ charger()', '+ refunder()'], x: 220, y: 140 },
    { id: 'ZP', name: 'ZetaProvider', x: 378, y: 140 },
    { id: 'AC', name: 'AcmeCharger', x: 62, y: 260 },
    { id: 'CH', name: 'Charger', kind: 'interface', methods: ['+ charge(id, amt)'], x: 220, y: 260 },
    { id: 'ZC', name: 'ZetaCharger', x: 378, y: 260 },
    { id: 'AR', name: 'AcmeRefunder', x: 62, y: 360 },
    { id: 'RF', name: 'Refunder', kind: 'interface', methods: ['+ refund(id, amt)'], x: 220, y: 360 },
    { id: 'ZR', name: 'ZetaRefunder', x: 378, y: 360 }
  ],
  relations: [
    { from: 'Shop', to: 'PP', type: 'dependency' },
    { from: 'AP', to: 'PP', type: 'implements' }, { from: 'ZP', to: 'PP', type: 'implements' },
    { from: 'AC', to: 'CH', type: 'implements' }, { from: 'ZC', to: 'CH', type: 'implements' },
    { from: 'AR', to: 'RF', type: 'implements' }, { from: 'ZR', to: 'RF', type: 'implements' },
    { from: 'AP', to: 'AC', type: 'dependency', label: 'creates' }, { from: 'ZP', to: 'ZC', type: 'dependency', label: 'creates' }
  ],
  intro: 'The middle column is all interfaces: the shop sees only these. The left column is the Acme family, the right column the Zeta family. Tap a provider to light up everything it makes. (The code has a third product, <code>WebhookVerifier</code>, left out here to keep the picture readable.)',
  roles: {
    Shop: { t: 'Client', d: '<code>Shop</code> receives one <code>PaymentProvider</code> and asks it for a charger and a refunder. It names no Acme or Zeta class, so it can never hold a mixed set.', with: ['PP', 'CH', 'RF'] },
    PP: { t: 'Abstract factory', d: '<code>PaymentProvider</code> has one creation method per kind of product. Choosing the provider is one decision, made once at start-up.', with: ['CH', 'RF'] },
    AP: { t: 'Concrete factory', d: '<code>AcmeProvider</code> makes the whole Acme family. Every object it returns understands Acme\'s charge ids, so a refund always finds its charge.', with: ['AC', 'AR'] },
    ZP: { t: 'Concrete factory', d: '<code>ZetaProvider</code> makes the Zeta family. Adding a third provider is one new factory plus its products; the shop is not opened.', with: ['ZC', 'ZR'] },
    CH: { t: 'Abstract product', d: '<code>Charger</code> is one kind of product. Each family has its own class for it.', with: ['AC', 'ZC'] },
    RF: { t: 'Abstract product', d: '<code>Refunder</code> is another kind. Its Acme version refuses a Zeta charge id, which is the bug the pattern prevents.', with: ['AR', 'ZR'] },
    AC: { t: 'Concrete product', d: '<code>AcmeCharger</code> returns ids like <code>acme_ch_1</code>. Only <code>AcmeRefunder</code> knows what to do with them.', with: ['AP', 'AR'] },
    ZC: { t: 'Concrete product', d: '<code>ZetaCharger</code> returns ids like <code>zt-O-1-1</code>.', with: ['ZP', 'ZR'] },
    AR: { t: 'Concrete product', d: '<code>AcmeRefunder</code> belongs with <code>AcmeCharger</code>. Paired with a Zeta charger it throws "unknown charge" at the first refund.', with: ['AP', 'AC'] },
    ZR: { t: 'Concrete product', d: '<code>ZetaRefunder</code> belongs with <code>ZetaCharger</code>.', with: ['ZP', 'ZC'] }
  },
  legend: [['active', 'selected'], ['done', 'works with it']]
});

p06Uml('p06-uml-builder', {
  label: 'builder structure',
  classes: [
    { id: 'CL', name: 'OrderClient', methods: ['+ fetch()'], x: 400, y: 20 },
    { id: 'B', name: 'ApiRequest.Builder', fields: ['- url', '- method = "GET"', '- timeout', '- retries'], methods: ['+ timeout(d): Builder', '+ retries(n): Builder', '+ build(): ApiRequest'], x: 110, y: 140 },
    { id: 'R', name: 'ApiRequest', fields: ['- url', '- method', '- timeout', '- retries', '- headers'], methods: ['+ url()', '+ retries()'], x: 110, y: 365 }
  ],
  relations: [
    { from: 'CL', to: 'B', type: 'dependency', label: '1. builder(url)' },
    { from: 'B', to: 'R', type: 'dependency', label: '2. build()' },
    { from: 'CL', to: 'R', type: 'dependency', label: '3. uses' }
  ],
  intro: 'The client talks to the builder first and to the finished request last. Tap each box for its job.',
  roles: {
    CL: { t: 'Client', d: '<code>OrderClient</code> starts with the one required part, <code>ApiRequest.builder(url)</code>, sets only the optional parts it needs, by name, and calls <code>build()</code>.', with: ['B'] },
    B: { t: 'Builder', d: 'A nested class with the same fields as the request, but changeable, and with the defaults (method "GET", retries 0). Each setter returns <code>this</code>, so calls chain. <code>build()</code> checks the rules that join two fields and refuses a bad mix before any request exists.', with: ['R'] },
    R: { t: 'Product', d: '<code>ApiRequest</code> has only <code>private final</code> fields and a private constructor that takes the builder. Once built it cannot change, so it is safe to share between threads.', with: ['CL'] }
  },
  legend: [['active', 'selected'], ['done', 'works with it']]
});

p06Uml('p06-uml-singleton', {
  label: 'singleton structure',
  classes: [
    { id: 'OS', name: 'OrderService', methods: ['+ place()'], x: 75, y: 40 },
    { id: 'BJ', name: 'BillingJob', methods: ['+ run()'], x: 365, y: 40 },
    { id: 'IG', name: 'IdGen', fields: ['- next: AtomicLong'], methods: ['- IdGen()', '+ static getInstance()', '+ nextId(): String'], x: 220, y: 170 },
    { id: 'H', name: 'IdGen.Holder', fields: ['+ static final INSTANCE'], x: 220, y: 310 }
  ],
  relations: [
    { from: 'OS', to: 'IG', type: 'dependency', label: 'getInstance()' },
    { from: 'BJ', to: 'IG', type: 'dependency' },
    { from: 'H', to: 'IG', type: 'association', directed: true, toMult: '1' }
  ],
  intro: 'Two callers reach the same object through a static method. Tap a box to see how the holder idiom keeps it to one.',
  roles: {
    OS: { t: 'Client', d: '<code>OrderService</code> calls <code>IdGen.getInstance()</code> by name. That hidden dependency is the main complaint against singletons: you cannot hand this service a different generator in a test.', with: ['IG'] },
    BJ: { t: 'Client', d: '<code>BillingJob</code> gets the same object. Any state it changes, the order service sees.', with: ['IG'] },
    IG: { t: 'Singleton', d: 'The constructor is <code>private</code>, so no one else can call <code>new IdGen()</code>. <code>getInstance()</code> is <code>static</code> and returns <code>Holder.INSTANCE</code>.', with: ['H'] },
    H: { t: 'Holder (nested class)', d: 'The JVM initialises a class the first time it is used, exactly once, and makes other threads wait while it does. So the first <code>getInstance()</code> call creates the object, lazily, with no lock in your code.', with: ['IG'] }
  },
  legend: [['active', 'selected'], ['done', 'works with it']]
});

p06Uml('p06-uml-proto', {
  label: 'prototype structure',
  classes: [
    { id: 'ED', name: 'Editor', methods: ['+ duplicate(s)'], x: 75, y: 40 },
    { id: 'PL', name: 'Palette', methods: ['+ make(name)'], x: 365, y: 40 },
    { id: 'SH', name: 'Shape', kind: 'interface', methods: ['+ copy(): Shape', '+ moveBy(dx)'], x: 220, y: 150 },
    { id: 'CI', name: 'Circle', methods: ['+ copy()'], x: 70, y: 290 },
    { id: 'LB', name: 'Label', methods: ['+ copy()'], x: 205, y: 290 },
    { id: 'GR', name: 'Group', fields: ['- children: List'], methods: ['+ copy()'], x: 355, y: 290 }
  ],
  relations: [
    { from: 'ED', to: 'SH', type: 'dependency', label: 'copy()' },
    { from: 'PL', to: 'SH', type: 'aggregation', toMult: '*' },
    { from: 'CI', to: 'SH', type: 'implements' }, { from: 'LB', to: 'SH', type: 'implements' }, { from: 'GR', to: 'SH', type: 'implements' }
  ],
  intro: 'The editor only knows <code>Shape</code>. Tap a box: the copying knowledge lives in each shape, not in the editor.',
  roles: {
    ED: { t: 'Client', d: '<code>Editor.duplicate(s)</code> is <code>s.copy()</code>. It has no <code>instanceof</code> chain, so a new shape class needs no edit here.', with: ['SH'] },
    PL: { t: 'Prototype registry', d: '<code>Palette</code> keeps ready-made, configured shapes by name ("red dot"). <code>make(name)</code> returns a copy, so the stored one never changes.', with: ['SH'] },
    SH: { t: 'Prototype', d: '<code>Shape</code> declares <code>copy()</code>. Every shape promises it can make an independent copy of itself.', with: ['CI', 'LB', 'GR'] },
    CI: { t: 'Concrete prototype', d: '<code>Circle.copy()</code> calls its copy constructor. Its fields are numbers and a string, so a field-by-field copy is already deep enough.', with: ['SH'] },
    LB: { t: 'Concrete prototype', d: '<code>Label.copy()</code> makes a new label with the same position and text.', with: ['SH'] },
    GR: { t: 'Concrete prototype', d: '<code>Group.copy()</code> must make a new list and ask every child to copy itself. If it shared the list, moving the copy would move the original: the next widget shows it.', with: ['SH'] }
  },
  legend: [['active', 'selected'], ['done', 'works with it']]
});

p06Uml('p06-uml-pool', {
  label: 'object pool structure',
  classes: [
    { id: 'RP', name: 'OrderRepo', methods: ['+ find(id)'], x: 75, y: 40 },
    { id: 'PO', name: 'Pool<Connection>', fields: ['- idle: Queue', '- permits: Semaphore'], methods: ['+ borrow(wait)', '+ release(c)'], x: 300, y: 60 },
    { id: 'LE', name: 'Lease', kind: 'record', methods: ['+ close()'], x: 75, y: 220 },
    { id: 'CO', name: 'Connection', fields: ['- inTransaction'], methods: ['+ rollback()'], x: 300, y: 230 }
  ],
  relations: [
    { from: 'RP', to: 'PO', type: 'dependency', label: 'lease()' },
    { from: 'RP', to: 'LE', type: 'dependency' },
    { from: 'PO', to: 'CO', type: 'aggregation', toMult: '0..3' },
    { from: 'LE', to: 'CO', type: 'association', directed: true }
  ],
  intro: 'The repository never opens a connection itself. Tap a box to see who owns what.',
  roles: {
    RP: { t: 'Client', d: '<code>OrderRepo</code> borrows a connection for one query: <code>try (var l = pool.lease(wait)) { ... }</code>. It never closes the real connection.', with: ['PO', 'LE'] },
    PO: { t: 'Pool', d: 'Holds the idle connections and one permit per connection that may be lent out (3 here). <code>borrow</code> waits up to a time limit when all are out; <code>release</code> resets the connection and puts it back.', with: ['CO'] },
    LE: { t: 'Lease', d: 'A small <code>AutoCloseable</code> record. Its <code>close()</code> calls <code>release</code>, so try-with-resources returns the connection even when the query throws. Forgetting to return is the classic pool leak.', with: ['PO', 'CO'] },
    CO: { t: 'Pooled object', d: 'Expensive to make (a network handshake), cheap to reuse. It must be reset between users: an open transaction left behind would leak into the next borrower\'s work.', with: ['PO'] }
  },
  legend: [['active', 'selected'], ['done', 'works with it']]
});

/* ---------- 2. Builder playground ---------- */
DSA.viz('p06-builder', function (body, k) {
  var on = { post: false, body: false, timeout: true, retries: true, header: false };
  var PARTS = [['post', 'method POST'], ['body', 'body'], ['timeout', 'timeout'], ['retries', 'retries'], ['header', 'header']];
  var row = k.tools(), btns = {};
  row.classList.add('p06-toggles');
  PARTS.forEach(function (p) {
    var b = k.h('button', { type: 'button', class: 'viz-btn', text: p[1], onclick: function () { on[p[0]] = !on[p[0]]; draw(); } });
    btns[p[0]] = b; row.appendChild(b);
  });
  row.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { on = { post: false, body: false, timeout: true, retries: true, header: false }; draw(); } }));
  k.explain('Optional parts', 'Each button switches one optional part of the request on or off (purple = set). The three panels rewrite the same request as telescoping constructors, as a fluent builder and as Python keyword arguments, and the chips count what each costs. Two mixes break a rule: a <b>body</b> without <b>method POST</b>, and <b>retries</b> without a <b>timeout</b>; watch the verdict.', row);

  var vars = k.vars(), cols = k.h('div', { class: 'p06-cols' }), verdict = k.h('div'), note = p06Note(k);
  function panel(title, src, marks) {
    var c = k.code(src); c.line(marks);
    return k.h('div', { class: 'p06-col' }, k.label(title), c.el);
  }
  function draw() {
    PARTS.forEach(function (p) { btns[p[0]].classList.toggle('on', on[p[0]]); });
    var method = on.post ? 'POST' : 'GET';
    // telescoping: url, method, body, timeout, retries (by position); headers: no constructor takes them
    var order = [['method', on.post, '"' + method + '"', '"GET"'], ['body', on.body, '"{...}"', 'null'], ['timeout', on.timeout, 'Duration.ofSeconds(2)', 'null'], ['retries', on.retries, '3', '0']];
    var last = -1; order.forEach(function (o, i) { if (o[1]) last = i; });
    var tl = ['new ApiRequestT("/orders"' + (last < 0 ? ');' : ',')], tMark = [], filler = 0;
    for (var i = 0; i <= last; i++) {
      var o = order[i], val = o[1] ? o[2] : o[3], end = i === last ? ');' : ',';
      var line = '    ' + val + end;
      if (!o[1]) { filler++; line = (line + '            ').slice(0, 26) + '// ' + o[0] + ': filler'; tMark.push(tl.length + 1); }
      tl.push(line);
    }
    if (on.header) { tl.push('// headers: no constructor takes'); tl.push('// them; add a 6th parameter'); tl.push('// to every constructor'); }
    var nSet = PARTS.filter(function (p) { return on[p[0]]; }).length;
    var bl = ['ApiRequest.builder("/orders")'];
    if (on.post) bl.push('    .method("POST")');
    if (on.body) bl.push('    .body("{...}")');
    if (on.timeout) bl.push('    .timeout(Duration.ofSeconds(2))');
    if (on.retries) bl.push('    .retries(3)');
    if (on.header) bl.push('    .header("Accept", "json")');
    bl.push('    .build();');
    var py = ['ApiRequest(url="/orders"'];
    if (on.post) py.push('           method="POST"');
    if (on.body) py.push('           body="{...}"');
    if (on.timeout) py.push('           timeout=2.0');
    if (on.retries) py.push('           retries=3');
    if (on.header) py.push('           headers={"Accept": "json"}');
    py = py.map(function (l, j) { return l + (j === py.length - 1 ? ')' : ','); });

    var errs = [];
    if (on.body && !on.post) errs.push('a GET request has no body');
    if (on.retries && !on.timeout) errs.push('retries need a timeout');
    var bMarks = errs.length ? [bl.length] : [];
    cols.textContent = '';
    cols.appendChild(panel('Telescoping constructors (Java)', tl.join('\n'), tMark));
    cols.appendChild(panel('Fluent builder (Java)', bl.join('\n'), bMarks));
    cols.appendChild(panel('Keyword arguments (Python)', py.join('\n'), errs.length ? [py.length] : []));
    vars.set({
      'optional parts set': nSet,
      'telescoping: values typed': (last + 2) + (filler ? ' (' + filler + ' filler)' : ''),
      'builder: calls': nSet + 2,
      'constructors for every mix': '16 (2×2×2×2)'
    });
    verdict.textContent = '';
    if (errs.length) {
      p06Set(verdict, 'p06-verdict', 'bad');
      verdict.appendChild(k.h('h5', { text: 'build() refuses: ' + errs.join('; ') }));
      verdict.appendChild(k.h('div', { html: 'The builder throws <code>IllegalStateException</code> and Python\'s <code>__post_init__</code> raises <code>ValueError</code>, so no broken request ever exists. The telescoping constructor, as written, accepts it, and the problem shows up later, when a call hangs or a server rejects the body.' }));
    } else {
      p06Set(verdict, 'p06-verdict', 'done');
      verdict.appendChild(k.h('h5', { text: 'build() returns an immutable ApiRequest' }));
      verdict.appendChild(k.h('div', { html: 'Method <code>' + method + '</code>' + (on.body ? ', a body' : '') + (on.timeout ? ', a 2 second timeout' : ', no timeout') + (on.retries ? ', 3 retries' : '') + (on.header ? ', one header' : '') + '. The same request in all three panels.' }));
    }
    var say = filler
      ? 'To set <b>' + order[last][0] + '</b>, the telescoping call must also pass ' + filler + ' value' + (filler > 1 ? 's' : '') + ' it does not care about (marked), in the right order. Two <code>null</code>s in a row are easy to swap, and the compiler cannot tell. The builder names each part it sets and skips the rest.'
      : (nSet === 0 ? 'With no optional parts the telescoping call is one argument, as short as it gets. A builder earns its place when there are many optional parts, not when there are none.'
        : 'Every value up to the last one is set, so the telescoping call has no filler. It is still positional: the reader must count commas to know which value is the timeout.');
    if (on.header) say += ' Headers do not fit a telescoping chain at all: the class would need a new parameter in every constructor.';
    note.say(say);
  }
  body.appendChild(row);
  body.appendChild(vars.el);
  body.appendChild(cols);
  body.appendChild(verdict);
  body.appendChild(note);
  draw();
});

/* ---------- 3. Singleton race: two threads, one getInstance() ---------- */
DSA.viz('p06-race', function (body, k) {
  var version = 'naive', timing = 'unlucky';
  var CODE = {
    naive: ['static IdGen getInstance() {', '  if (instance == null)', '    instance = new IdGen();', '  return instance;', '}', '// caller: getInstance().nextId()'],
    dcl: ['static IdGen getInstance() {', '  if (instance == null) {', '    synchronized (IdGen.class) {', '      if (instance == null)', '        instance = new IdGen();', '    }', '  }', '  return instance;', '}'],
    holder: ['private static class Holder {', '  static final IdGen INSTANCE =', '      new IdGen();', '}', 'static IdGen getInstance() {', '  return Holder.INSTANCE;', '}']
  };
  var LABEL = { naive: 'Naive lazy', dclnv: 'Double-checked, no volatile', dcl: 'Double-checked + volatile', holder: 'Holder idiom' };
  var FIELD = { naive: 'private static IdGen instance;', dclnv: 'private static IdGen instance;', dcl: 'private static volatile IdGen instance;', holder: '(no field: the JVM holds it)' };

  /* Each step: run(S, me) changes the shared state and returns { say, line, next } (next: step name,
     'wait' to stay blocked, or null when the thread is finished). */
  function prog(v, reorder) {
    var P = {};
    function make(S, me, ready) {
      var o = { n: S.objs.length + 1, next: ready ? 1 : null };
      S.objs.push(o); return o;
    }
    P.use = function (S, me) {
      var o = me.got;
      if (o.next == null) { me.out = 'NPE'; return { say: '<b>' + me.id + '</b> calls <code>nextId()</code> on object #' + o.n + ', whose constructor has not run yet: its counter field is still <code>null</code>. <b>NullPointerException.</b>', line: -1, next: null, bad: true }; }
      me.out = 'O-' + o.next; o.next++;
      return { say: '<b>' + me.id + '</b> calls <code>nextId()</code> on object #' + o.n + ' and gets <b>' + me.out + '</b>.', line: -1, next: null };
    };
    if (v === 'naive') {
      P.start = function (S, me) {
        if (S.instance == null) return { say: '<b>' + me.id + '</b> reads <code>instance</code>: <code>null</code>, so it goes on to create one.', line: 2, next: 'create' };
        return { say: '<b>' + me.id + '</b> reads <code>instance</code>: object #' + S.instance.n + ' already exists, so it skips the create.', line: 2, next: 'ret' };
      };
      P.create = function (S, me) { me.local = make(S, me, true); return { say: '<b>' + me.id + '</b> runs <code>new IdGen()</code>: object #' + me.local.n + ' is built.' + (S.objs.length > 1 ? ' <b>That is a second instance.</b> Its null check passed before anyone had written the field.' : ''), line: 3, next: 'write', bad: S.objs.length > 1 }; };
      P.write = function (S, me) { var was = S.instance; S.instance = me.local; return { say: '<b>' + me.id + '</b> writes <code>instance = #' + me.local.n + '</code>' + (was ? ', overwriting #' + was.n + '.' : '.'), line: 3, next: 'ret' }; };
      P.ret = function (S, me) { me.got = S.instance; return { say: '<b>' + me.id + '</b> returns <code>instance</code>, which is object #' + me.got.n + '.', line: 4, next: 'use' }; };
    } else if (v === 'dcl' || v === 'dclnv') {
      P.start = function (S, me) {
        if (S.instance == null) return { say: '<b>' + me.id + '</b> first check, no lock: <code>instance</code> is <code>null</code>.', line: 2, next: 'lock' };
        return { say: '<b>' + me.id + '</b> first check, no lock: <code>instance</code> is object #' + S.instance.n + ', so it skips the lock entirely.' + (S.instance.next == null ? ' <b>But that object is not built yet.</b>' : ''), line: 2, next: 'ret', bad: S.instance.next == null };
      };
      P.lock = function (S, me) {
        if (S.lock && S.lock !== me.id) return { say: '<b>' + me.id + '</b> tries to enter <code>synchronized</code>, but ' + S.lock + ' holds the lock: it waits.', line: 3, next: 'wait' };
        S.lock = me.id; return { say: '<b>' + me.id + '</b> takes the lock.', line: 3, next: 'check2' };
      };
      P.check2 = function (S, me) {
        if (S.instance == null) return { say: '<b>' + me.id + '</b> second check, inside the lock: still <code>null</code>.', line: 4, next: 'alloc' };
        return { say: '<b>' + me.id + '</b> second check, inside the lock: object #' + S.instance.n + ' exists now, so it does not create another. This second check is what stops the duplicate.', line: 4, next: 'unlock' };
      };
      P.alloc = function (S, me) { me.local = make(S, me, false); return { say: '<b>' + me.id + '</b> starts <code>new IdGen()</code>: memory for object #' + me.local.n + ' is reserved, every field still at its default (<code>null</code>).', line: 5, next: reorder ? 'publish' : 'init' }; };
      P.init = function (S, me) { me.local.next = 1; return { say: '<b>' + me.id + '</b> runs the constructor: object #' + me.local.n + '\'s counter is set. The object is complete.', line: 5, next: reorder ? 'unlock' : 'publish' }; };
      P.publish = function (S, me) {
        S.instance = me.local;
        if (reorder) return { say: '<b>' + me.id + '</b>\'s write <code>instance = #' + me.local.n + '</code> becomes visible to other threads <b>before</b> the constructor\'s writes. Without <code>volatile</code>, the Java memory model allows this reordering.', line: 5, next: 'init', bad: true };
        return { say: '<b>' + me.id + '</b> writes <code>instance = #' + me.local.n + '</code>.' + (v === 'dcl' ? ' Because the field is <code>volatile</code>, any thread that reads this reference also sees everything written before it, so it sees a complete object.' : ''), line: 5, next: 'unlock' };
      };
      P.unlock = function (S, me) { S.lock = null; return { say: '<b>' + me.id + '</b> leaves the <code>synchronized</code> block and releases the lock.', line: 6, next: 'ret' }; };
      P.ret = function (S, me) { me.got = S.instance; return { say: '<b>' + me.id + '</b> returns object #' + me.got.n + '.', line: 8, next: 'use' }; };
    } else {
      P.start = function (S, me) {
        if (S.holder === 'none') { S.holder = me.id; return { say: '<b>' + me.id + '</b> touches <code>Holder</code> for the first time. The JVM starts initialising the class and notes that ' + me.id + ' is doing it.', line: 6, next: 'create' }; }
        if (S.holder === 'ready') return { say: '<b>' + me.id + '</b> reads <code>Holder.INSTANCE</code>: the class is already initialised, so this is a plain field read, no lock.', line: 6, next: 'ret' };
        if (S.holder !== me.id) return { say: '<b>' + me.id + '</b> touches <code>Holder</code>, but ' + S.holder + ' is initialising it. The JVM makes ' + me.id + ' wait until that finishes.', line: 6, next: 'wait' };
        return { say: '', line: 6, next: 'create' };
      };
      P.create = function (S, me) { me.local = make(S, me, true); return { say: '<b>' + me.id + '</b> runs the static initialiser: <code>new IdGen()</code> builds object #' + me.local.n + '.', line: 3, next: 'assign' }; };
      P.assign = function (S, me) { S.instance = me.local; S.holder = 'ready'; return { say: '<b>' + me.id + '</b> stores it in <code>INSTANCE</code>. Class initialisation is complete, and the JVM wakes any thread that was waiting.', line: 2, next: 'ret' }; };
      P.ret = function (S, me) { me.got = S.instance; return { say: '<b>' + me.id + '</b> returns <code>Holder.INSTANCE</code>, object #' + me.got.n + '.', line: 6, next: 'use' }; };
    }
    return P;
  }
  var SCHED = {
    naive: { unlucky: 'AB' + 'AAAA' + 'BBBB', lucky: 'AAAAA' + 'BBB' },
    dclnv: { unlucky: 'AAAAA' + 'BBB' + 'AAAA', lucky: 'AAAAAAAAA' + 'BBB' },
    dcl: { unlucky: 'AB' + 'AB' + 'AAAAAA' + 'BBBB' + 'AB', lucky: 'AAAAAAAAA' + 'BBB' },
    holder: { unlucky: 'AB' + 'AA' + 'B' + 'AA' + 'BB', lucky: 'AAAAA' + 'BBB' }
  };
  function run() {
    var v = version === 'dclnv' ? 'dcl' : version;
    var P = prog(version === 'dclnv' ? 'dclnv' : v, version === 'dclnv' && timing === 'unlucky');
    var S = { instance: null, objs: [], lock: null, holder: 'none' };
    var T = { A: { id: 'T1', pc: 'start', line: 0 }, B: { id: 'T2', pc: 'start', line: 0 } };
    function snap(say, bad) {
      return {
        say: say, bad: !!bad, inst: S.instance ? S.instance.n : null, lock: S.lock, holder: S.holder,
        objs: S.objs.map(function (o) { return { n: o.n, next: o.next }; }),
        th: ['A', 'B'].map(function (x) { var t = T[x]; return { id: t.id, line: t.line, got: t.got ? t.got.n : null, out: t.out || null, done: t.pc == null, wait: t.pc === 'wait' || t.waiting }; })
      };
    }
    var frames = [snap('Two threads, <b>T1</b> and <b>T2</b>, are about to call <code>getInstance()</code> for the first time. ' + (timing === 'unlucky' ? 'The scheduler will switch between them at the worst moments.' : 'T1 will finish before T2 starts.'))];
    var order = SCHED[version][timing].split(''), guard = 0;
    for (var i = 0; i < order.length || (T.A.pc || T.B.pc); i++) {
      if (++guard > 60) break;
      var x = i < order.length ? order[i] : (T.A.pc ? 'A' : 'B');
      var t = T[x];
      if (!t.pc) continue;
      var step = t.pc === 'wait' ? t.resume : t.pc;
      var r = P[step](S, t);
      if (r.next === 'wait') { t.resume = step; t.pc = 'wait'; t.waiting = true; }
      else { t.pc = r.next; t.waiting = false; }
      t.line = r.line;
      if (r.say) frames.push(snap(r.say, r.bad));
    }
    var outs = [T.A.out, T.B.out], n = S.objs.length;
    var dup = outs[0] && outs[0] === outs[1];
    var verdict = n > 1 ? '<b>Broken: ' + n + ' instances were created.</b> ' + (dup ? 'Each thread kept its own generator, and both handed out <b>' + outs[0] + '</b>: a duplicate order number.' : '')
      : (outs.indexOf('NPE') >= 0 ? '<b>Broken: one instance, but T2 used it before it was built.</b> That is why the field in double-checked locking must be <code>volatile</code>.'
        : (version === 'naive' || version === 'dclnv')
          ? '<b>One instance, this time.</b> T1 got ' + outs[0] + ' and T2 got ' + outs[1] + '. The code is still broken: switch to the unlucky timing. A test that never hits that order passes, which is how this bug reaches production.'
          : '<b>Correct: exactly one instance.</b> T1 got ' + outs[0] + ' and T2 got ' + outs[1] + ' from the same counter.');
    frames.push(Object.assign(snap(verdict, n > 1 || outs.indexOf('NPE') >= 0), { end: true }));
    return frames;
  }

  var field = k.h('div', { class: 'p06-req' });
  var codeEl = k.h('div', { class: 'p06-code' });
  var cards = k.h('div', { class: 'p06-race' });
  var vars = k.vars();
  function card(title) { var c = k.h('div', { class: 'p06-card' }, k.h('h5', { text: title }), k.h('div')); cards.appendChild(c); return c; }
  var cT1 = card('Thread T1'), cMem = card('Shared memory'), cT2 = card('Thread T2');
  function draw(f) {
    var src = CODE[version === 'dclnv' ? 'dcl' : version];
    codeEl.textContent = '';
    src.forEach(function (ln, i) {
      var tags = f.th.filter(function (t) { return !t.done && t.line === i + 1; });
      var row = k.h('div', { class: tags.length ? 'on' : '' }, k.h('span', { html: (window.DSAHighlight || k.esc)(ln) }));
      tags.forEach(function (t) { var tg = k.h('span', { class: 'p06-tag', text: t.id + (t.wait ? ' waits' : '') }); p06Set(tg, 'p06-tag', t.id === 'T1' ? 'active' : 'compare'); row.appendChild(tg); });
      codeEl.appendChild(row);
    });
    [[cT1, f.th[0]], [cT2, f.th[1]]].forEach(function (p) {
      var t = p[1], c = p[0].lastChild;
      c.innerHTML = '<div class="ln">' + (t.done ? 'finished' : t.wait ? 'waiting' : t.line > 0 ? 'at line ' + t.line : t.got ? 'calls nextId()' : 'not started') + '</div>' +
        '<div class="sm">holds: ' + (t.got ? 'object #' + t.got : 'nothing yet') + '</div>' +
        '<div class="sm">got id: ' + (t.out ? '<b>' + t.out + '</b>' : '-') + '</div>';
      p06Set(p[0], 'p06-card', t.out === 'NPE' ? 'bad' : t.wait ? 'compare' : null);
    });
    var m = cMem.lastChild;
    m.innerHTML = '';
    m.appendChild(k.h('div', { class: 'ln', text: version === 'holder' ? 'Holder: ' + (f.holder === 'none' ? 'not initialised' : f.holder === 'ready' ? 'initialised' : 'being initialised by ' + f.holder) : 'instance = ' + (f.inst ? '#' + f.inst : 'null') }));
    if (version !== 'naive' && version !== 'holder') m.appendChild(k.h('div', { class: 'sm', text: 'lock: ' + (f.lock ? 'held by ' + f.lock : 'free') }));
    var objs = k.h('div', { class: 'p06-objs' });
    if (!f.objs.length) objs.appendChild(k.h('span', { class: 'sm', text: 'no IdGen objects yet' }));
    f.objs.forEach(function (o) {
      var ob = k.h('span', { text: '#' + o.n + (o.next == null ? ' half-built' : ' next=' + o.next) });
      p06Set(ob, 'p06-obj', o.next == null ? 'bad' : f.objs.length > 1 ? 'bad' : 'done');
      objs.appendChild(ob);
    });
    m.appendChild(objs);
    p06Set(cMem, 'p06-card', f.objs.length > 1 ? 'bad' : null);
    vars.set({ 'objects created': f.objs.length, 'T1 id': f.th[0].out || '-', 'T2 id': f.th[1].out || '-' });
  }
  var stage = k.stage(field, codeEl, cards);
  var player;
  function rebuild() {
    field.innerHTML = '<b>' + LABEL[version] + '</b> <code>' + k.esc(FIELD[version]) + '</code>';
    player.set(run());
  }
  body.appendChild(k.tools(
    k.seg([['naive', 'Naive lazy'], ['dclnv', 'DCL, no volatile'], ['dcl', 'DCL + volatile'], ['holder', 'Holder idiom']], version, function (v) { version = v; rebuild(); }, {
      name: 'Version',
      help: 'Picks the <code>getInstance()</code> code both threads run. DCL is double-checked locking. The steps are worked out by running that code one statement at a time in the order the timing control sets, so you see where each version breaks or holds.'
    }),
    k.seg([['unlucky', 'Unlucky timing'], ['lucky', 'Lucky timing']], timing, function (v) { timing = v; rebuild(); }, {
      name: 'Timing',
      help: 'Lucky: T1 finishes before T2 starts, which is what usually happens, so every version looks fine. Unlucky: the scheduler switches threads at the worst point. A version is only correct if it survives the unlucky order, which is why races slip through tests.'
    })
  ));
  body.appendChild(vars.el);
  body.appendChild(stage);
  player = k.player({ frames: [], draw: function (f, i, all, say) { draw(f); say(f.say); }, interval: 1400 });
  rebuild();
});

/* ---------- 4. Shallow vs deep copy ---------- */
DSA.viz('p06-copy', function (body, k) {
  var kind = 'shallow', O, last = null, lastWhat = null, starN = 0;
  function reset() {
    O = {};
    O.C0 = { id: 'C0', t: 'Circle', x: 10, col: 0 };
    O.B0 = { id: 'B0', t: 'Label', x: 20, text: 'Tea', col: 0 };
    O.L0 = { id: 'L0', t: 'list', items: ['C0', 'B0'], col: 0 };
    O.G0 = { id: 'G0', t: 'Group', name: 'logo', list: 'L0', col: 0 };
    starN = 0; last = null; lastWhat = null;
    if (kind === 'shallow') {
      O.G1 = { id: 'G1', t: 'Group', name: 'logo', list: 'L0', col: 1 };       // copy.copy(g): same list
    } else {
      O.C1 = { id: 'C1', t: 'Circle', x: 10, col: 1 };
      O.B1 = { id: 'B1', t: 'Label', x: 20, text: 'Tea', col: 1 };
      O.L1 = { id: 'L1', t: 'list', items: ['C1', 'B1'], col: 1 };
      O.G1 = { id: 'G1', t: 'Group', name: 'logo', list: 'L1', col: 1 };       // copy.deepcopy(g)
    }
  }
  function reach(root) {
    var seen = {}, st = [root];
    while (st.length) {
      var id = st.pop(); if (seen[id]) continue; seen[id] = 1;
      var o = O[id];
      if (o.list) st.push(o.list);
      if (o.items) o.items.forEach(function (x) { st.push(x); });
    }
    return seen;
  }
  function act(what) {
    var g = O.G1, ch = [];
    if (what === 'move') { O[g.list].items.forEach(function (id) { O[id].x += 100; ch.push(id); }); }
    else if (what === 'rename') { g.name = 'copy'; ch.push('G1'); }
    else {
      starN++;
      var sid = 'S' + starN, L = O[g.list];
      O[sid] = { id: sid, t: 'Star', x: 0, col: L.col };
      L.items.push(sid); ch.push(g.list, sid);
    }
    last = ch; lastWhat = what; draw();
  }
  var svgBox = k.h('div'), vars = k.vars(), note = p06Note(k);
  function draw() {
    var fromO = reach('G0'), fromC = reach('G1');
    var colX = [14, 270], BW = 156, pos = {};
    var s = k.s, svg = s('svg', { viewBox: '0 0 440 360', role: 'img', 'aria-label': 'objects reachable from the original and from the copy' });
    svg.appendChild(s('defs', s('marker', { id: 'p06ah', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' }, s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'p06-ah' }))));
    svg.appendChild(s('text', { x: colX[0] + BW / 2, y: 14, class: 'p06-hd', text: 'original' }));
    svg.appendChild(s('text', { x: colX[1] + BW / 2, y: 14, class: 'p06-hd', text: 'copy' }));
    // place: groups row 0, lists row 1, items below their list
    [0, 1].forEach(function (c) {
      Object.keys(O).forEach(function (id) {
        var o = O[id]; if (o.col !== c) return;
        if (o.t === 'Group') pos[id] = { x: colX[c], y: 28, w: BW, h: 44 };
        if (o.t === 'list') pos[id] = { x: colX[c], y: 104, w: BW, h: 36 };
      });
    });
    Object.keys(O).forEach(function (id) {
      var o = O[id]; if (o.t !== 'list') return;
      o.items.forEach(function (it, j) { if (!pos[it]) pos[it] = { x: colX[O[it].col] + 22, y: 166 + j * 46, w: BW - 22, h: 36 }; });
    });
    function arrow(a, b, cross) {
      var A = pos[a], B = pos[b], d;
      if (cross) d = 'M' + A.x + ',' + (A.y + A.h / 2) + ' C' + (A.x - 50) + ',' + (A.y + A.h / 2 + 10) + ' ' + (B.x + B.w + 50) + ',' + (B.y + B.h / 2 - 10) + ' ' + (B.x + B.w + 2) + ',' + (B.y + B.h / 2);
      else d = 'M' + (A.x + 30) + ',' + (A.y + A.h) + ' V' + (B.y - 2);
      svg.appendChild(s('path', { d: d, class: 'p06-ar' + (cross ? ' x' : ''), 'marker-end': 'url(#p06ah)' }));
    }
    function spine(L) {
      var A = pos[L], items = O[L].items; if (!items.length) return;
      var x = A.x + 10, yEnd = pos[items[items.length - 1]].y + 18;
      var d = 'M' + x + ',' + (A.y + A.h) + ' V' + yEnd;
      items.forEach(function (it) { d += ' M' + x + ',' + (pos[it].y + 18) + ' H' + (pos[it].x - 2); });
      svg.appendChild(s('path', { d: d, class: 'p06-ar' }));
    }
    ['G0', 'G1'].forEach(function (g) { arrow(g, O[g].list, O[O[g].list].col !== O[g].col); });
    Object.keys(O).forEach(function (id) { if (O[id].t === 'list') spine(id); });
    Object.keys(O).forEach(function (id) {
      var o = O[id], p = pos[id]; if (!p) return;
      var st = null;
      if (last && last.indexOf(id) >= 0) st = fromO[id] ? 'bad' : 'done';
      else if (fromO[id] && fromC[id]) st = 'compare';
      var g = s('g');
      g.setAttribute('class', 'p06-ob' + (st ? ' s-' + st : ''));
      g.appendChild(s('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 8 }));
      var label = o.t === 'Group' ? 'Group ' + o.name : o.t === 'list' ? 'list, ' + o.items.length + ' item' + (o.items.length === 1 ? '' : 's') : o.t + ' x=' + o.x;
      if (o.t === 'Group') {
        g.appendChild(s('text', { x: p.x + 10, y: p.y + 14, class: 'k', text: 'Group' }));
        g.appendChild(s('text', { x: p.x + 10, y: p.y + 31, text: 'name=' + o.name }));
      } else g.appendChild(s('text', { x: p.x + 10, y: p.y + p.h / 2, text: label }));
      svg.appendChild(g);
    });
    var maxY = 0;
    Object.keys(pos).forEach(function (id) { maxY = Math.max(maxY, pos[id].y + pos[id].h); });
    svg.setAttribute('viewBox', '0 0 440 ' + (maxY + 10));
    svgBox.textContent = '';
    svgBox.appendChild(svg);
    var shared = Object.keys(O).filter(function (id) { return fromO[id] && fromC[id]; }).length;
    var hitO = last ? last.filter(function (id) { return fromO[id]; }).length : 0;
    vars.set({ 'objects shared by both': shared, 'original objects changed': hitO, 'original circle x': O.C0.x });
    var how = kind === 'shallow'
      ? 'Java <code>new Group(name, children)</code>, Python <code>copy.copy(g)</code>'
      : 'Java <code>g.copy()</code> that copies each child, Python <code>copy.deepcopy(g)</code>';
    if (!last) {
      note.say(kind === 'shallow'
        ? '<b>Shallow copy</b> (' + how + '): a new <code>Group</code> object whose <code>children</code> field points at the <b>same</b> list as the original (the dashed arrow). Amber boxes are reachable from both. Now change the copy.'
        : '<b>Deep copy</b> (' + how + '): a new group, a new list and new shapes. Nothing is shared, so nothing is amber. Now change the copy.');
    } else {
      var what = { move: 'moved every child of the copy by 100', rename: 'renamed the copy', add: 'added a Star to the copy' }[lastWhat];
      note.say('You ' + what + '. ' + (hitO
        ? '<b>The original changed too</b> (red): those objects are shared, so "the copy\'s children" and "the original\'s children" are the same objects. This is the bug a shallow copy hides until someone edits it.'
        : (lastWhat === 'rename' ? '<b>The original did not change</b> (green): the name is a field of the new group object itself, and a shallow copy does give each copy its own top-level fields.' : '<b>The original did not change</b> (green): the copy owns its own list and shapes.')));
    }
  }
  var acts = k.tools(
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Move children', onclick: function () { act('move'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Rename copy', onclick: function () { act('rename'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Add a child', onclick: function () { act('add'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { reset(); draw(); } })
  );
  k.explain('Change the copy', 'Each button changes the <b>copy</b> only: move its children 100 to the right, rename it, or add a Star to its list. Boxes that change turn red if the original can reach them (the original changed too) or green if only the copy can. Press them more than once; Reset starts over.', acts);
  body.appendChild(k.tools(k.seg([['shallow', 'Shallow copy'], ['deep', 'Deep copy']], kind, function (v) { kind = v; reset(); draw(); }, {
    name: 'Shallow copy / Deep copy',
    help: 'Picks how the copy was made, and starts again from a fresh original. Shallow copies only the top object, so its list is shared (amber). Deep copies everything it holds, so nothing is shared.'
  })));
  body.appendChild(acts);
  body.appendChild(k.stage(svgBox));
  body.appendChild(k.legend([['compare', 'shared by original and copy'], ['bad', 'changed, and the original sees it'], ['done', 'changed, copy only']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  reset(); draw();
});

/* ---------- 5. Which creational pattern? ---------- */
DSA.viz('p06-chooser', function (body, k) {
  var OPTS = [['simple', 'Simple factory'], ['static', 'Static factory method'], ['method', 'Factory method'], ['abstract', 'Abstract factory'], ['builder', 'Builder'], ['single', 'One shared instance'], ['proto', 'Prototype'], ['pool', 'Object pool'], ['none', 'Plain new']];
  var Q = [
    { s: 'Three jobs turn the word "csv", "json" or "xml" from a config file into a writer object. Each has its own if-chain today.', a: 'simple', why: 'The choice depends on input, and three places repeat it. One function or class that maps the name to a class removes the copies. If formats come from plugins, use a registry (a map filled at start-up).' },
    { s: 'A base Exporter class runs filter, sort and audit for every report; only the writer it uses differs per subclass.', a: 'method', why: 'The base class owns the steps and leaves one creation step to subclasses: an abstract <code>createWriter()</code>. That is the factory method.' },
    { s: 'The shop can run on AcmePay or ZetaPay. The charger, the refunder and the webhook checker must all come from the same provider.', a: 'abstract', why: 'Several kinds of object must match each other. One factory per family makes a mixed set impossible.' },
    { s: 'A search query has twelve optional filters. Most calls set two or three, and "price from" must not be above "price to".', a: 'builder', why: 'Many optional parts plus a rule that joins two of them: a builder names each part and checks the rule in <code>build()</code>. In Python, keyword arguments and <code>__post_init__</code> do the same.' },
    { s: 'An order-number generator. Two of them would hand out the same number.', a: 'single', why: 'There must be exactly one. Prefer one instance created at start-up and passed in (Spring\'s default singleton scope does this) over a class that enforces it with a static <code>getInstance()</code>.' },
    { s: 'A user selects a group of shapes on a slide and presses Duplicate.', a: 'proto', why: 'The editor does not know the concrete classes, and the group holds other shapes. Each shape copies itself; the group makes a deep copy.' },
    { s: 'Every web request runs a few SQL queries. Opening a database connection takes several network round trips.', a: 'pool', why: 'Expensive to create, needed briefly and often, and limited by the database: a connection pool such as HikariCP.' },
    { s: 'A Point has two fields, x and y, both required, and nothing else.', a: 'none', why: 'Two required fields: <code>new Point(3, 4)</code>, or a record. Any pattern here adds a file and teaches the reader nothing.' },
    { s: 'A request handler allocates a small DTO per request. Someone suggests pooling the DTOs to save garbage collection.', a: 'none', why: 'Modern JVMs allocate small short-lived objects very cheaply and collect them cheaply too. Pooling them adds reset bugs and thread-safety work for no gain.' },
    { s: 'Money should be made as Money.ofRupees(5) or Money.ofPaise(500), and every zero amount can be one shared object.', a: 'static', why: 'Two constructors cannot both take one <code>long</code>; named static methods can, and they may return a cached object. That is a static factory method, like <code>Integer.valueOf</code>.' },
    { s: 'A game spawns 500 enemies from one configured template; each copy then gets its own position.', a: 'proto', why: 'Configure one prototype, then copy it and change what differs. Copying a ready object is simpler than repeating thirty settings.' },
    { s: 'A test suite passes alone and fails in a different order, because Config.getInstance() keeps values set by an earlier test.', a: 'single', why: 'The need for one instance is real, but the hand-made global is the problem. Create one at start-up and inject it, so each test can make its own.' }
  ];
  var idx = 0, picked = null, score = 0, tried = 0, doneQ = {};
  var scn = k.h('div', { class: 'p06-scn' }), ans = k.tools(), btns = {}, vars = k.vars(), note = p06Note(k);
  ans.classList.add('p06-ans');
  OPTS.forEach(function (o) {
    var b = k.h('button', { type: 'button', class: 'viz-btn', text: o[1], onclick: function () { choose(o[0]); } });
    btns[o[0]] = b; ans.appendChild(b);
  });
  k.explain('Answer buttons', 'Pick the pattern you would use for the scenario above. The right answer turns green and, if you picked another, yours turns red; the caption explains why. "One shared instance" means the singleton idea, whether a class enforces it or a container does. "Plain new" means no pattern is needed.', ans);
  var next = k.button('Next scenario', function () { idx = (idx + 1) % Q.length; picked = null; draw(); }, 'primary',
    'Moves to the next of ' + Q.length + ' scenarios (it wraps around to the first). The score counts each scenario once, on your first answer.');
  function choose(a) {
    if (picked) return;
    picked = a;
    if (!doneQ[idx]) { doneQ[idx] = 1; tried++; if (a === Q[idx].a) score++; }
    draw();
  }
  function draw() {
    var q = Q[idx];
    scn.innerHTML = '<b>Scenario ' + (idx + 1) + ' of ' + Q.length + '</b>' + q.s;
    OPTS.forEach(function (o) {
      var st = null;
      if (picked) { if (o[0] === q.a) st = 'done'; else if (o[0] === picked) st = 'bad'; }
      p06Set(btns[o[0]], 'viz-btn', st);
    });
    vars.set({ score: score + ' / ' + tried });
    if (!picked) note.say('Read the scenario and pick the pattern that fits. Look for the signal: what varies, what must match, what is expensive, or what must be one.');
    else {
      var name = OPTS.filter(function (o) { return o[0] === q.a; })[0][1];
      note.say((picked === q.a ? '<b>Right: ' + name + '.</b> ' : '<b>Better: ' + name + '.</b> ') + q.why);
    }
  }
  body.appendChild(scn);
  body.appendChild(ans);
  body.appendChild(k.tools(next));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});
