/* Widgets for pages/03-oop-essentials.html
   p03-fragile   composition vs inheritance: change how the parent's addAll works, see which design breaks
                 (class diagram + a sequence of the calls for addAll of 3 items)
   p03-dispatch  dispatch tracer: declared type x runtime object x call; what the compiler fixes, what runs
   p03-hashset   HashSet buckets with equals / hashCode on or off; add, look up, mutate a key
   p03-copy      defensive copies: a getter that leaks, a read-only view, a real copy; caller vs owner changes
   p03-sealed    sealed interface + switch: add a permitted type, see what javac 21 says and what runs
   All behaviour shown here is checked in code/03-oop-essentials/OopToolkit.java (and the javac messages
   were captured from javac 21). */

(function () {
  if (document.getElementById('p03-style')) return;
  var st = document.createElement('style');
  st.id = 'p03-style';
  st.textContent =
    /* generic state-coloured card and chip (uses --f / --i / --l from the shared .s-* classes) */
    '.p03-card{border:1.5px solid var(--l,var(--border));border-radius:10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 13%,var(--bg-card));padding:8px 12px;transition:border-color .25s,background .25s}' +
    '.p03-card.s-dim{opacity:.5}' +
    '.p03-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font:700 .95rem var(--mono);color:var(--text)}' +
    '.p03-tag{font:650 .72rem var(--sans);padding:2px 8px;border-radius:999px;border:1px solid var(--l,var(--border));background:var(--f,var(--bg-inset));color:var(--i,var(--text-soft));text-transform:none}' +
    '.p03-m{font:500 .86rem var(--mono);padding:3px 8px;margin:4px 0 0;border-radius:6px;border:1px solid transparent;color:var(--text);overflow-wrap:anywhere}' +
    '.p03-m.s-done,.p03-m.s-frontier,.p03-m.s-bad,.p03-m.s-compare,.p03-m.s-active{border-color:var(--l);background:color-mix(in srgb,var(--f) 22%,transparent)}' +
    '.p03-m.s-dim{opacity:.45}' +
    '.p03-ext{font:600 .78rem var(--sans);color:var(--text-soft);text-align:center;margin:3px 0}' +
    '.p03-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:12px;align-items:start;margin-top:10px}' +
    '@media (max-width:560px){.p03-grid{grid-template-columns:minmax(0,1fr)}}' +
    /* decision rows (compile time / run time / javac output) */
    '.p03-rows{display:grid;gap:8px;margin-top:10px}' +
    '.p03-row{display:grid;grid-template-columns:8.5em minmax(0,1fr);gap:4px 12px;border:1.5px solid var(--l,var(--border));border-radius:10px;padding:8px 12px;background:color-mix(in srgb,var(--f,var(--bg-card)) 12%,var(--bg-card));font-size:.92rem;line-height:1.45}' +
    '.p03-row > b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);padding-top:2px}' +
    '.p03-row.s-dim{opacity:.6}' +
    '@media (max-width:560px){.p03-row{grid-template-columns:minmax(0,1fr)}}' +
    '.p03-err{font:500 .82rem var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 0}' +
    /* hash buckets */
    '.p03-buckets{display:grid;gap:5px;margin-top:10px}' +
    '.p03-bucket{display:flex;align-items:center;gap:6px;min-height:36px;border:1px solid var(--border);border-radius:8px;padding:3px 6px;background:var(--bg-card)}' +
    '.p03-bucket.s-compare{border-color:var(--v-compare);box-shadow:0 0 0 2px color-mix(in srgb,var(--v-compare) 30%,transparent)}' +
    '.p03-bi{flex:0 0 auto;width:2.1em;font:700 .8rem var(--mono);color:var(--text-soft);text-align:center}' +
    '.p03-chips{display:flex;flex-wrap:wrap;gap:5px;min-width:0}' +
    '.p03-chip{font:600 .8rem var(--mono);padding:3px 8px;border-radius:7px;border:1.5px solid var(--l,var(--v-idle-line));background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));transition:background .25s,border-color .25s}' +
    '.p03-probe{margin-top:10px;font-size:.92rem}' +
    /* defensive copy picture */
    '.p03-heap{display:grid;gap:10px;margin-top:10px}' +
    '.p03-ref{display:flex;flex-wrap:wrap;align-items:center;gap:8px}' +
    '.p03-var{font:700 .86rem var(--mono);padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-inset);color:var(--text)}' +
    '.p03-arrow{font:700 1.1rem var(--sans);color:var(--text-soft)}' +
    '.p03-list{border:2px solid var(--l,var(--border));border-radius:10px;padding:6px 10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));min-width:0}' +
    '.p03-list .nm{font:700 .76rem var(--sans);color:var(--text-soft);text-transform:uppercase;letter-spacing:.04em}' +
    '.p03-list .it{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}' +
    '.p03-list .it span{font:600 .84rem var(--mono);padding:2px 8px;border-radius:6px;background:var(--bg-inset);color:var(--text)}' +
    '.p03-list .it span.new{background:var(--v-active);color:var(--v-active-ink)}' +
    '.p03-list .it span.bad{background:var(--v-bad);color:var(--v-bad-ink)}';
  document.head.appendChild(st);
})();

/* small DOM helper: a card with a state */
function p03Set(el, base, state) { el.className = base + (state ? ' s-' + state : ''); }

/* ---------- 1. Fragile base class ---------- */
DSA.viz('p03-fragile', function (body, k) {
  var design = 'inherit', parent = 'calls';
  var diagramBox = k.h('div'), stage = k.stage();
  var vars = k.vars();
  var seq, player;

  function diagram() {
    var cd;
    if (design === 'inherit') {
      cd = k.classDiagram({
        label: 'CountingSet extends HashSet',
        classes: [
          { id: 'HS', name: 'HashSet<E>', methods: ['+ add(e)', '+ addAll(c)'], x: 220, y: 40 },
          { id: 'CS', name: 'CountingSet<E>', fields: ['- added: int'], methods: ['+ add(e)', '+ addAll(c)'], x: 220, y: 175 }
        ],
        relations: [{ from: 'CS', to: 'HS', type: 'inherits', label: 'extends' }]
      });
      cd.set({ HS: parent === 'calls' ? null : 'active', CS: result().ok ? 'done' : 'bad' });
    } else {
      cd = k.classDiagram({
        label: 'CountingSet holds a Set',
        classes: [
          { id: 'CS', name: 'CountingSet<E>', fields: ['- inner: Set<E>', '- added: int'], methods: ['+ add(e)', '+ addAll(c)'], x: 110, y: 60 },
          { id: 'Set', name: 'Set<E>', kind: 'interface', methods: ['+ add(e)', '+ addAll(c)'], x: 335, y: 60 },
          { id: 'HS', name: 'HashSet<E>', methods: ['+ add(e)', '+ addAll(c)'], x: 335, y: 200 }
        ],
        relations: [
          { from: 'CS', to: 'Set', type: 'composition', label: 'holds' },
          { from: 'HS', to: 'Set', type: 'implements' }
        ]
      });
      cd.set({ HS: parent === 'calls' ? null : 'active', CS: 'done', Set: null });
    }
    diagramBox.textContent = '';
    diagramBox.appendChild(k.stage(cd.el));
  }

  function result() {
    var added = design === 'inherit' && parent === 'calls' ? 6 : 3;
    return { added: added, ok: added === 3 };
  }

  function messages() {
    var A = 'Your counting code';
    if (design === 'inherit' && parent === 'calls') {
      var n = 3, m = [
        { from: 'c', to: 'cs', text: 'addAll([a, b, c])', note: 'The client adds three items. Your <code>addAll</code> runs first and adds 3 to the counter: <b>added = 3</b>.' },
        { from: 'cs', to: 'hs', text: 'super.addAll(c)', note: 'Then it calls the parent\'s <code>addAll</code> to store the items. This code is HashSet\'s (inherited from <code>AbstractCollection</code>), not yours.' }
      ];
      ['a', 'b', 'c'].forEach(function (x) {
        n++;
        m.push({ from: 'hs', to: 'cs', text: 'add("' + x + '")', note: 'The parent\'s <code>addAll</code> stores each item by calling <code>add</code>. But <code>add</code> is overridden on this object, so the call comes back into <b>your</b> counting <code>add</code>: <b>added = ' + n + '</b>.' });
        m.push({ from: 'cs', to: 'hs', text: 'true', kind: 'return', note: 'Your <code>add</code> counted "' + x + '", then stored it with <code>super.add</code>, and returns.' });
      });
      m.push({ from: 'hs', to: 'cs', text: 'true', kind: 'return', note: 'The parent\'s <code>addAll</code> is done.' });
      m.push({ from: 'cs', to: 'c', text: 'added = 6', kind: 'return', note: '<b>Broken:</b> 3 items, counted 6. Nothing in your class is wrong line by line. It broke because it depends on how the parent works inside: the parent calls its own overridable method (self-use).' });
      return { intro: '<b>Inheritance, parent as in the JDK today.</b> ' + A + ' extends <code>HashSet</code>. Step through <code>addAll</code> of 3 items.', msgs: m };
    }
    if (design === 'inherit') {
      return { intro: '<b>Inheritance, parent changed.</b> Suppose a new version of the parent stores the items itself in <code>addAll</code>, without calling <code>add</code>.', msgs: [
        { from: 'c', to: 'cs', text: 'addAll([a, b, c])', note: 'Your <code>addAll</code> adds 3 to the counter: <b>added = 3</b>.' },
        { from: 'cs', to: 'hs', text: 'super.addAll(c)', note: 'It calls the parent\'s <code>addAll</code>.' },
        { from: 'hs', to: 'hs', text: 'store ×3', kind: 'self', note: 'This version stores the items directly. Your <code>add</code> is never called.' },
        { from: 'hs', to: 'cs', text: 'true', kind: 'return', note: 'The parent returns.' },
        { from: 'cs', to: 'c', text: 'added = 3', kind: 'return', note: 'Correct now, by luck. And if you had "fixed" the earlier bug by not overriding <code>addAll</code>, this parent change would make your count 0 for every <code>addAll</code>. Either way, your class follows the parent\'s private habits.' }
      ] };
    }
    var inner = parent === 'calls' ? 'add ×3' : 'store ×3';
    return { intro: '<b>Composition.</b> Your class holds a <code>Set</code> in a field and forwards to it. Step through <code>addAll</code> of 3 items.', msgs: [
      { from: 'c', to: 'cs', text: 'addAll([a, b, c])', note: 'Your <code>addAll</code> adds 3 to the counter: <b>added = 3</b>.' },
      { from: 'cs', to: 'hs', text: 'inner.addAll(c)', note: 'It asks the inner set, a separate object, to add the items. It uses only the public <code>Set</code> method.' },
      { from: 'hs', to: 'hs', text: inner, kind: 'self', note: parent === 'calls'
        ? 'The inner set\'s <code>addAll</code> calls <code>add</code> three times, as in the JDK. But that is the inner set\'s own <code>add</code>; your counting <code>add</code> lives on a different object and is not reached.'
        : 'This version of the parent stores the items directly. It makes no difference to you: you never depended on how it works inside.' },
      { from: 'hs', to: 'cs', text: 'true', kind: 'return', note: 'The inner set returns.' },
      { from: 'cs', to: 'c', text: 'added = 3', kind: 'return', note: '<b>Correct with either parent.</b> Composition depends only on the public <code>Set</code> methods, so a change inside <code>HashSet</code> cannot break the count.' }
    ] };
  }

  function build() {
    var F = messages();
    seq = k.sequence({
      label: 'calls for addAll of three items',
      actors: [{ id: 'c', name: 'Client' }, { id: 'cs', name: 'CountingSet' }, { id: 'hs', name: design === 'inherit' ? 'HashSet code' : 'inner HashSet', short: 'HashSet' }],
      messages: F.msgs
    });
    stage.textContent = '';
    stage.appendChild(seq.el);
    diagram();
    // the counter after each message: +3 on the first call, +1 on each add() that comes back into your code
    var added = 0, stored = 0, fr = [{ i: -1, note: F.intro, added: 0, stored: 0 }];
    F.msgs.forEach(function (m, i) {
      if (i === 0) added = 3;
      else if (m.from === 'hs' && m.to === 'cs' && /^add\(/.test(m.text)) { added++; stored++; }
      else if (m.kind === 'self') stored = 3;
      if (i === F.msgs.length - 1) stored = 3;
      fr.push({ i: i, note: m.note, added: added, stored: stored, last: i === F.msgs.length - 1 });
    });
    return fr;
  }
  function draw(f) {
    seq.show(f.i);
    var r = result();
    vars.set({ design: design === 'inherit' ? 'extends HashSet' : 'holds a Set', 'items stored': f.stored, 'added counter': f.added, verdict: f.last ? (r.ok ? 'correct' : 'wrong') : '…' });
  }

  body.appendChild(k.tools(
    k.seg([['inherit', 'Inheritance'], ['compose', 'Composition']], design, function (v) { design = v; player.set(build()); }, {
      name: 'Inheritance / Composition',
      help: 'Switches between CountingSet extends HashSet and CountingSet holding a Set in a field. The class diagram and the call sequence redraw. With inheritance, the parent\'s code can call back into yours; with composition it never can, because your methods live on a different object.'
    }),
    k.seg([['calls', 'addAll calls add'], ['direct', 'addAll stores directly']], parent, function (v) { parent = v; player.set(build()); }, {
      name: 'addAll calls add / addAll stores directly',
      help: 'Changes how the parent\'s addAll is written inside. "Calls add" is how the JDK does it today; "stores directly" is a version that could exist. The parent turns purple when changed. Watch the counter: only the inheritance design changes its answer, because only it depends on that detail.'
    })
  ));
  body.appendChild(diagramBox);
  body.appendChild(vars.el);
  body.appendChild(stage);
  body.appendChild(k.legend([['done', 'gives the right count'], ['bad', 'wrong count'], ['active', 'parent changed']]));
  var first = build();
  player = k.player({ frames: first, draw: draw, interval: 2200 });
});

/* ---------- 2. Dispatch tracer ---------- */
DSA.viz('p03-dispatch', function (body, k) {
  var decl = 'Animal', obj = 'Dog', call = 'sound';
  var ORDER = ['Animal', 'Dog', 'Puppy'];
  var CLS = {
    Animal: { parent: null, methods: { sound: '"..."' } },
    Dog: { parent: 'Animal', methods: { sound: '"woof"', fetch: '"fetching"' } },
    Puppy: { parent: 'Dog', methods: { sound: '"yip"' } }
  };
  function isA(sub, sup) { for (var c = sub; c; c = CLS[c].parent) if (c === sup) return true; return false; }
  function has(c, m) { for (var x = c; x; x = CLS[x].parent) if (CLS[x].methods[m]) return true; return false; }

  var codeBox = k.h('div'), cards = k.h('div'), over = k.h('div'), rows = k.h('div', { class: 'p03-rows' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function show() {
    var line1 = decl + ' a = new ' + obj + '();';
    var line2 = call === 'sound' ? 'String s = a.sound();' : call === 'fetch' ? 'String s = a.fetch();' : 'String s = greet(a);';
    var assignOk = isA(obj, decl);
    var callOk = call !== 'fetch' || has(decl, 'fetch');
    var compiles = assignOk && callOk;
    var c = k.code(line1 + '\n' + line2);
    c.line(!assignOk ? 1 : 2);
    codeBox.textContent = ''; codeBox.appendChild(k.stage(c.el));

    // walk for dynamic dispatch
    var walked = [], runs = null;
    if (compiles && call !== 'greet') {
      for (var x = obj; x; x = CLS[x].parent) { if (CLS[x].methods[call]) { runs = x; break; } walked.push(x); }
    }
    var overload = decl === 'Dog' ? 'Dog' : 'Animal';

    // hierarchy cards, parent on top
    cards.textContent = '';
    ORDER.forEach(function (name, i) {
      if (i) cards.appendChild(k.h('div', { class: 'p03-ext', text: '▲ extends' }));
      var tags = [];
      if (name === decl) tags.push(k.h('span', { class: 'p03-tag s-compare', text: 'declared type' }));
      if (name === obj) tags.push(k.h('span', { class: 'p03-tag s-frontier', text: 'object\'s class' }));
      var card = k.h('div', {}, k.h('div', { class: 'p03-head' }, k.h('span', { text: name }), tags));
      Object.keys(CLS[name].methods).forEach(function (m) {
        var st = null;
        if (call !== 'greet' && m === call && compiles) {
          if (name === runs) st = 'done';
        }
        if (call !== 'greet' && compiles && walked.indexOf(name) >= 0 && m === call) st = 'frontier';
        var ln = k.h('div', { text: m + '() → ' + CLS[name].methods[m] });
        p03Set(ln, 'p03-m', st);
        card.appendChild(ln);
      });
      if (!Object.keys(CLS[name].methods).length) card.appendChild(k.h('div', { class: 'p03-m', text: '(no methods of its own)' }));
      var cst = null;
      if (compiles && call !== 'greet') cst = name === runs ? 'done' : walked.indexOf(name) >= 0 ? 'frontier' : null;
      if (call === 'fetch' && !callOk && name === decl) cst = 'bad';
      if (!assignOk && (name === decl || name === obj)) cst = 'bad';
      p03Set(card, 'p03-card', cst);
      if (call !== 'greet' && compiles && walked.indexOf(name) >= 0 && !CLS[name].methods[call]) {
        card.appendChild(k.h('div', { class: 'p03-m s-frontier', text: 'no ' + call + '() here: look in parent' }));
      }
      cards.appendChild(card);
    });

    // overload card
    over.textContent = '';
    var oc = k.h('div', {}, k.h('div', { class: 'p03-head' }, k.h('span', { text: 'static overloads' })));
    ['Animal', 'Dog'].forEach(function (t) {
      var ln = k.h('div', { text: 'greet(' + t + ' x) → "greet(' + t + ')"' });
      var st = call === 'greet' ? (compiles ? (t === overload ? 'done' : 'dim') : 'dim') : 'dim';
      p03Set(ln, 'p03-m', st);
      oc.appendChild(ln);
    });
    p03Set(oc, 'p03-card', call === 'greet' && compiles ? 'done' : null);
    over.appendChild(oc);
    over.appendChild(k.h('p', { class: 'muted small', style: { margin: '8px 2px 0' }, html: 'Dog adds <code>fetch()</code>; Animal does not have it. The overloads live outside the hierarchy, in the class that calls them.' }));

    // compile-time and run-time rows
    var comp, run, result, say;
    if (!assignOk) {
      comp = '<span class="p03-err">error: incompatible types: ' + obj + ' cannot be converted to ' + decl + '</span>';
      run = 'Nothing runs. The program does not compile.';
      result = 'compile error';
      say = '<b>Refused at compile time.</b> A variable declared <code>' + decl + '</code> must hold a ' + decl + ' or a subclass of it. An <code>' + obj + '</code> is not a ' + decl + ' (a parent is not a kind of its child), so javac stops here.';
    } else if (!callOk) {
      comp = '<span class="p03-err">error: cannot find symbol\n  symbol:   method fetch()\n  location: variable a of type Animal</span>';
      run = 'Nothing runs. The object might really be a Dog, but the compiler only knows the declared type.';
      result = 'compile error';
      say = '<b>Refused at compile time.</b> The compiler checks calls against the <b>declared</b> type. <code>Animal</code> has no <code>fetch()</code>, so <code>a.fetch()</code> does not compile, even when the object is a ' + obj + ' that has one. Declare <code>a</code> as <code>Dog</code> to call it.';
    } else if (call === 'greet') {
      comp = 'Picks the overload <code>greet(' + overload + ')</code>, because <code>a</code> is declared <code>' + decl + '</code>. This choice is written into the compiled program.';
      run = 'Runs <code>greet(' + overload + ')</code> as fixed. The object\'s class (' + obj + ') is not looked at.';
      result = '"greet(' + overload + ')"';
      say = (decl === 'Animal' && obj !== 'Animal')
        ? '<b>Overloading is decided at compile time.</b> The object is a ' + obj + ', and <code>greet(Dog)</code> exists, yet <code>greet(Animal)</code> runs, because the compiler only saw the declared type <code>Animal</code>.'
        : '<b>Overloading is decided at compile time.</b> <code>a</code> is declared <code>' + decl + '</code>, so the compiler picks <code>greet(' + overload + ')</code>, the most specific overload that accepts a ' + decl + '.';
    } else {
      comp = '<code>' + decl + '</code> has <code>' + call + '()</code>, so the call compiles. The compiler does not choose whose body runs; it leaves that to run time.';
      run = 'The object is a <b>' + obj + '</b>. ' + (walked.length ? 'Look in ' + walked.join(', then ') + ': no body. ' : '') + 'Found in <b>' + runs + '</b>, so ' + runs + '.' + call + '() runs.';
      result = CLS[runs].methods[call];
      say = call === 'sound'
        ? '<b>Overriding is decided at run time.</b> The declared type is ' + decl + ', but the object is a ' + obj + ', and dynamic dispatch starts at the object\'s class: <code>' + runs + '.sound()</code> returns ' + result + '.'
        : '<b>Dynamic dispatch walks up.</b> The object is a ' + obj + '. ' + (walked.length ? obj + ' has no <code>fetch()</code> of its own, so the lookup moves to its parent and finds it in ' + runs + '.' : obj + ' defines <code>fetch()</code> itself.');
    }
    rows.textContent = '';
    var r1 = k.h('div', {}, k.h('b', { text: 'Compile time' }), k.h('div', { html: comp }));
    p03Set(r1, 'p03-row', compiles ? 'compare' : 'bad');
    var r2 = k.h('div', {}, k.h('b', { text: 'Run time' }), k.h('div', { html: run }));
    p03Set(r2, 'p03-row', compiles ? 'done' : 'dim');
    rows.appendChild(r1); rows.appendChild(r2);
    vars.set({ 'declared type': decl, 'object': obj, 'result': result });
    note.firstChild.innerHTML = say;
  }

  body.appendChild(k.tools(
    k.seg([['Animal', 'Animal a'], ['Dog', 'Dog a']], decl, function (v) { decl = v; show(); }, {
      name: 'Declared as',
      help: 'The type written on the left of <code>a = new …</code>. It decides which methods the compiler lets you call and which overload of <code>greet</code> is chosen. Switch it with the call set to greet(a) and watch the overload change while the object stays the same.'
    }),
    k.seg([['Animal', 'new Animal()'], ['Dog', 'new Dog()'], ['Puppy', 'new Puppy()']], obj, function (v) { obj = v; show(); }, {
      name: 'Object',
      help: 'The object that is really created. It decides whose body of an overridden method runs. Change it with the call set to a.sound() and the result changes; with greet(a) it does not. Picking new Animal() for a Dog variable shows the compile error.'
    })
  ));
  body.appendChild(k.tools(
    k.seg([['sound', 'a.sound()'], ['greet', 'greet(a)'], ['fetch', 'a.fetch()']], call, function (v) { call = v; show(); }, {
      name: 'Call',
      help: 'Which call to trace. a.sound() is overriding (decided at run time), greet(a) is overloading (decided at compile time), and a.fetch() is a method only Dog has, which the compiler allows only when a is declared Dog.'
    })
  ));
  body.appendChild(codeBox);
  body.appendChild(k.h('div', { class: 'p03-grid' }, cards, over));
  body.appendChild(rows);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['compare', 'declared type / compile time'], ['frontier', 'object\'s class / looked here'], ['done', 'this code runs'], ['bad', 'compile error']]));
  body.appendChild(note);
  show();
});

/* ---------- 3. HashSet buckets ---------- */
DSA.viz('p03-hashset', function (body, k) {
  var eqOn = false, hashOn = false;
  var NB = 8;
  var IDH = [41873, 15562, 77029, 30588, 62215, 9934, 51200, 23443, 36817, 70659];
  function fieldHash(amount) { return 31 * (31 + amount) + 72653; } // Objects.hash(amount, "INR") for a long amount
  var objs, buckets, nextId, lastProbe, marks, mutated;

  function reset() { objs = []; buckets = []; for (var i = 0; i < NB; i++) buckets.push([]); nextId = 1; lastProbe = null; marks = {}; mutated = false; }
  function newObj(amount) { var o = { id: nextId, amount: amount, idh: IDH[(nextId - 1) % IDH.length] }; nextId++; return o; }
  function hashOf(o) { return hashOn ? fieldHash(o.amount) : o.idh; }
  function equal(a, b) { return eqOn ? a.amount === b.amount : a === b; }

  var bucketEl = k.h('div', { class: 'p03-buckets' });
  var probeEl = k.h('div', { class: 'p03-probe' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function find(o) {
    var h = hashOf(o), b = h % NB, checks = [], found = null;
    buckets[b].forEach(function (e) {
      if (found) return;
      if (e.h !== h) { checks.push([e, 'frontier']); return; }
      if (equal(e.o, o)) { checks.push([e, 'done']); found = e; } else checks.push([e, 'compare']);
    });
    return { h: h, b: b, checks: checks, found: found };
  }
  function label(o) { return 'Money#' + o.id + ' ₹' + o.amount; }
  function why(r, o) {
    var parts = [];
    if (!buckets[r.b].length || !r.checks.length) parts.push('bucket ' + r.b + ' was empty');
    r.checks.forEach(function (c) {
      var e = c[0];
      if (c[1] === 'frontier') parts.push(label(e.o) + ' has stored hash ' + e.h + ', not ' + r.h + ', so equals is never called');
      else if (c[1] === 'compare') parts.push(label(e.o) + ' has the same hash, but equals says no' + (eqOn ? ' (₹' + e.o.amount + ' ≠ ₹' + o.amount + ')' : ' (it is a different object, and equals is identity)'));
      else parts.push(label(e.o) + ' has the same hash and equals says yes');
    });
    return parts.join('; ');
  }

  function act(kind) {
    marks = {};
    if (kind === 'add') {
      var o = newObj(500), r = find(o);
      lastProbe = { o: o, r: r, kind: 'add' };
      r.checks.forEach(function (c) { marks[c[0].o.id] = c[1]; });
      if (r.found) {
        say('<b>add(new Money(500)) returned false.</b> Its hash is ' + r.h + ', so it goes to bucket ' + r.b + '. ' + cap(why(r, o)) + '. The set already holds an equal amount, so nothing is added.');
      } else {
        buckets[r.b].push({ o: o, h: r.h }); objs.push(o); marks[o.id] = 'active';
        say('<b>add(new Money(500)) returned true.</b> Its hash is ' + r.h + ', so it goes to bucket ' + r.b + '. ' + cap(why(r, o)) + '. ' + (objs.length > 1 ? 'The set now holds <b>' + objs.length + ' copies of ₹500</b>, which a set should never do.' : 'One entry stored.'));
      }
    } else if (kind === 'find') {
      var q = newObj(500), r2 = find(q);
      lastProbe = { o: q, r: r2, kind: 'find' };
      r2.checks.forEach(function (c) { marks[c[0].o.id] = c[1]; });
      say('<b>contains(new Money(500)) is ' + (r2.found ? 'true' : 'false') + '.</b> The probe hashes to ' + r2.h + ', bucket ' + r2.b + '. ' + cap(why(r2, q)) + '.' + (!r2.found && objs.length ? ' The set holds ₹500, yet the lookup cannot find it.' : '') + (mutated && hashOn ? ' A lookup with ₹600 would go to bucket ' + (fieldHash(600) % NB) + ' and find nothing there either.' : ''));
    } else {
      if (!objs.length) { say('The set is empty. Add an amount first, then change it.'); render(); return; }
      var first = objs[0];
      first.amount = 600; mutated = true; marks[first.id] = 'bad'; lastProbe = null;
      say('<b>' + label(first) + ' changed from ₹500 to ₹600 while it sits in the set.</b> Its entry stays in bucket ' + bucketOf(first) + ' with its old stored hash. ' + (hashOn ? 'Its new hash would be ' + fieldHash(600) + ', bucket ' + (fieldHash(600) % NB) + '. Now look it up: neither ₹500 nor ₹600 finds it, though <code>size()</code> still counts it.' : 'With identity hashing the hash does not depend on the amount, so this change does not move it. Turn hashCode on to see a key get lost.'));
    }
    render();
  }
  function bucketOf(o) { for (var i = 0; i < NB; i++) for (var j = 0; j < buckets[i].length; j++) if (buckets[i][j].o === o) return i; return -1; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function say(html) { note.firstChild.innerHTML = html; }

  function render() {
    bucketEl.textContent = '';
    for (var i = 0; i < NB; i++) {
      var chips = k.h('div', { class: 'p03-chips' });
      buckets[i].forEach(function (e) {
        var c = k.h('span', { text: label(e.o) + ' · h ' + e.h });
        p03Set(c, 'p03-chip', marks[e.o.id] || null);
        chips.appendChild(c);
      });
      var row = k.h('div', {}, k.h('span', { class: 'p03-bi', text: '[' + i + ']' }), chips);
      p03Set(row, 'p03-bucket', lastProbe && lastProbe.r.b === i ? 'compare' : null);
      bucketEl.appendChild(row);
    }
    probeEl.innerHTML = lastProbe
      ? 'Last probe: <code>new Money(500)</code>, object #' + lastProbe.o.id + ', hash ' + lastProbe.r.h + ' → bucket ' + lastProbe.r.b + ' (outlined).'
      : 'Each <code>new Money(500)</code> is a new object with a new number. Hash shown as <code>h</code>; bucket = hash mod 8.';
    vars.set({ 'size()': objs.length, equals: eqOn ? 'by amount' : 'identity', hashCode: hashOn ? 'from amount' : 'identity' });
  }

  function modeChanged() {
    reset(); render();
    var t = eqOn && hashOn ? 'Both overridden, from the same field. Equal amounts get the same hash, the same bucket, and equals says yes. This is the only row that works.'
      : eqOn ? 'equals compares the amount, but hashCode is the identity default. Each new object gets its own hash, usually in a different bucket, so equals is rarely even called.'
      : hashOn ? 'hashCode comes from the amount, but equals is the identity default. Equal amounts meet in one bucket, and equals still says "different object".'
      : 'Neither is overridden: equality is identity. Two new Money(500) objects are two different things to the set.';
    say('<b>The set was emptied for the new rules.</b> ' + t + ' Press "add" twice, then "contains".');
  }

  reset();
  body.appendChild(k.tools(
    k.seg([[false, 'equals: identity'], [true, 'equals: by amount']], eqOn, function (v) { eqOn = v; modeChanged(); }, {
      name: 'equals',
      help: 'Whether Money overrides equals to compare the amount, or keeps Object\'s identity check. Changing it empties the set. With hashCode also overridden, the second add is refused and contains finds the amount.'
    }),
    k.seg([[false, 'hashCode: identity'], [true, 'hashCode: by amount']], hashOn, function (v) { hashOn = v; modeChanged(); }, {
      name: 'hashCode',
      help: 'Whether Money overrides hashCode from the amount, or keeps the identity hash (a different number for every object). Changing it empties the set. Watch which bucket each new object lands in.'
    })
  ));
  var acts = k.tools(
    k.h('button', { type: 'button', class: 'viz-btn', text: 'add(new Money(500))', onclick: function () { act('add'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'contains(new Money(500))', onclick: function () { act('find'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Change first to ₹600', onclick: function () { act('mutate'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { modeChanged(); } })
  );
  k.explain('Action buttons', '<b>add</b> creates a new Money(500) object and adds it; <b>contains</b> creates another and looks it up; <b>Change first to ₹600</b> changes the amount of the first stored object while it is in the set. The caption names the bucket and every check the set made. Reset empties the set.', acts);
  body.appendChild(acts);
  body.appendChild(probeEl);
  body.appendChild(bucketEl);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['active', 'newly added'], ['frontier', 'same bucket, other hash: skipped'], ['compare', 'equals said no'], ['done', 'equals said yes'], ['bad', 'changed while stored']]));
  body.appendChild(note);
  modeChanged();
});

/* ---------- 4. Defensive copies ---------- */
DSA.viz('p03-copy', function (body, k) {
  var mode = 'leak';
  var order, caller, count, events;
  var heap = k.h('div', { class: 'p03-heap' });
  var codeBox = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var SRC = {
    leak: 'List<String> items() {\n  return items;\n}',
    view: 'List<String> items() {\n  return Collections\n    .unmodifiableList(items);\n}',
    copy: 'List<String> items() {\n  return List.copyOf(items);\n}'
  };

  function start() {
    order = { items: [{ t: 'Dosa' }] };
    count = 1; events = [];
    // the caller does: List<String> list = order.items();
    caller = mode === 'copy' ? { kind: 'copy', items: order.items.map(function (x) { return { t: x.t }; }) } : { kind: mode };
  }
  function callerItems() { return caller.kind === 'copy' ? caller.items : order.items; }

  function act(kind) {
    if (kind === 'caller') {
      if (caller.kind === 'view' || caller.kind === 'copy') {
        say('<b>list.add("Free cake") threw UnsupportedOperationException.</b> ' + (caller.kind === 'view' ? 'The view is read-only, so the order is safe from this caller.' : 'List.copyOf returns an unmodifiable list. Even if it allowed adds, it is a separate list, so the order could not be reached.'));
      } else {
        order.items.push({ t: 'Free cake', bad: true });
        say('<b>list.add("Free cake") worked, and the order changed.</b> The caller holds the order\'s own list, so it went straight in. <code>addItem</code> never ran: its checks were skipped and the order\'s item count still says ' + count + '. The order has lost control of its own data.');
      }
    } else {
      order.items.push({ t: 'Tea', fresh: true }); count++;
      var seen = callerItems().some(function (x) { return x.t === 'Tea'; });
      say('<b>order.addItem("Tea")</b> went through the order\'s own method, so its count is now ' + count + '. ' + (caller.kind === 'copy'
        ? 'The caller\'s copy still shows the old contents: it was taken at the moment of the call. Call items() again for a fresh copy.'
        : caller.kind === 'view'
          ? 'The caller sees Tea appear in its list without asking again, because a view is a window onto the same list, not a copy.'
          : (seen ? 'The caller sees it too: both names point at one list.' : '')));
    }
    render();
  }
  function say(h) { note.firstChild.innerHTML = h; }

  function listBox(title, items, state, sub) {
    var it = k.h('div', { class: 'it' }, items.map(function (x) { return k.h('span', { class: x.bad ? 'bad' : x.fresh ? 'new' : '', text: '"' + x.t + '"' }); }));
    var b = k.h('div', {}, k.h('div', { class: 'nm', text: title }), it, sub ? k.h('div', { class: 'muted small', style: { marginTop: '4px' }, text: sub }) : null);
    p03Set(b, 'p03-list', state);
    return b;
  }
  function render() {
    heap.textContent = '';
    var broken = order.items.length !== count;
    heap.appendChild(k.h('div', { class: 'p03-ref' },
      k.h('span', { class: 'p03-var', text: 'order.items' }), k.h('span', { class: 'p03-arrow', text: '→' }),
      listBox('List A (the order\'s own)', order.items, broken ? 'bad' : 'frontier')));
    if (caller.kind === 'leak') {
      heap.appendChild(k.h('div', { class: 'p03-ref' },
        k.h('span', { class: 'p03-var', text: 'caller\'s list' }), k.h('span', { class: 'p03-arrow', text: '→' }),
        listBox('List A (the same object)', order.items, broken ? 'bad' : 'frontier', 'Both names point at one list.')));
    } else if (caller.kind === 'view') {
      heap.appendChild(k.h('div', { class: 'p03-ref' },
        k.h('span', { class: 'p03-var', text: 'caller\'s list' }), k.h('span', { class: 'p03-arrow', text: '→' }),
        listBox('read-only view of List A', order.items, 'compare', 'No copy: it shows List A as it is now.')));
    } else {
      heap.appendChild(k.h('div', { class: 'p03-ref' },
        k.h('span', { class: 'p03-var', text: 'caller\'s list' }), k.h('span', { class: 'p03-arrow', text: '→' }),
        listBox('List B (an unmodifiable copy)', caller.items, 'done', 'A separate object, taken when items() was called.')));
    }
    vars.set({ 'order count field': count, 'items in List A': order.items.length, 'caller sees': callerItems().length, rule: broken ? 'broken' : 'holds' });
  }
  function modeChanged() {
    start();
    var c = k.code(SRC[mode]); c.line(mode === 'view' ? [2, 3] : 2);
    codeBox.textContent = ''; codeBox.appendChild(k.stage(c.el));
    render();
    say('The caller has run <code>List&lt;String&gt; list = order.items();</code>. ' + (mode === 'leak' ? 'It got the order\'s own list.' : mode === 'view' ? 'It got a read-only view of the order\'s list.' : 'It got its own unmodifiable copy.') + ' The order\'s rule: its count field always equals the number of items. Now press the buttons.');
  }

  body.appendChild(k.tools(
    k.seg([['leak', 'return items'], ['view', 'unmodifiable view'], ['copy', 'List.copyOf']], mode, function (v) { mode = v; modeChanged(); }, {
      name: 'How items() is written',
      help: 'Which getter the order has. The code panel shows it, and the caller calls it again. "return items" hands out the order\'s own list; "unmodifiable view" hands out a read-only window onto it; "List.copyOf" hands out a separate read-only copy. Then try both buttons on each.'
    })
  ));
  var acts = k.tools(
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Caller: list.add("Free cake")', onclick: function () { act('caller'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Order: addItem("Tea")', onclick: function () { act('owner'); } }),
    k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { modeChanged(); } })
  );
  k.explain('Action buttons', 'The first button is the caller changing the list it got from items(). The second is the order changing its own list through addItem, which also updates its count. Watch whether the caller can break the order, and whether it sees the order\'s later change. Reset starts again with one item.', acts);
  body.appendChild(acts);
  body.appendChild(codeBox);
  body.appendChild(heap);
  body.appendChild(vars.el);
  body.appendChild(k.legend([['frontier', 'the order\'s list'], ['compare', 'a view of it'], ['done', 'a separate copy'], ['bad', 'changed behind the order\'s back']]));
  body.appendChild(note);
  modeChanged();
});

/* ---------- 5. Sealed interface + switch ---------- */
DSA.viz('p03-sealed', function (body, k) {
  var nb = false, def = false, cs = false;
  var codeBox = k.h('div'), rows = k.h('div', { class: 'p03-rows' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function show() {
    var L = [];
    L.push('sealed interface Payment');
    L.push(nb ? '  permits Card, Wallet, Upi,' : '  permits Card, Wallet, Upi {}');
    if (nb) L.push('          NetBanking {}');
    if (nb) L.push('record NetBanking(...)');
    if (nb) L.push('  implements Payment {}');
    L.push('');
    var swLine = L.length + 1;
    L.push('long fee(Payment p) {');
    L.push('  return switch (p) {');
    L.push('    case Card c -> c.amount() * 2 / 100;');
    L.push('    case Wallet w -> 0;');
    L.push('    case Upi u -> 0;');
    var caseLine = -1, defLine = -1;
    if (cs) { caseLine = L.length + 1; L.push('    case NetBanking n -> 1_000;'); }
    if (def) { defLine = L.length + 1; L.push('    default -> 0;'); }
    L.push('  };');
    L.push('}');
    var c = k.code(L.join('\n'));
    var ok, msg, runs, say, hl;
    if (cs && !nb) {
      ok = false; hl = caseLine;
      msg = 'error: cannot find symbol\n  symbol:   class NetBanking';
      runs = 'Nothing runs.';
      say = '<b>javac refuses.</b> There is a case for <code>NetBanking</code>, but no such type exists yet. Add it to <code>permits</code> first.';
    } else if (nb && !cs && !def) {
      ok = false; hl = swLine + 1;
      msg = 'error: the switch expression does not cover\nall possible input values';
      runs = 'Nothing runs, and that is the point: the gap is found before release.';
      say = '<b>This is the error you want.</b> <code>NetBanking</code> is now a permitted kind of <code>Payment</code>, and this switch has no case for it. javac lists every switch like this one, so you cannot forget a place.';
    } else if (nb && !cs && def) {
      ok = true; hl = defLine;
      msg = 'compiles, no warning';
      runs = 'fee(new NetBanking("HDFC", 10_000)) = <b>0</b>, through default. The ₹10 net-banking fee is never charged.';
      say = '<b>Compiles, and is wrong.</b> The <code>default</code> branch catches the new kind silently. The compiler had the information to warn you, and the default told it not to. Avoid <code>default</code> in a switch over a sealed type.';
    } else if (nb && cs) {
      ok = true; hl = caseLine;
      msg = 'compiles';
      runs = 'fee(new NetBanking("HDFC", 10_000)) = <b>1000</b> paise (₹10).';
      say = def ? '<b>Compiles.</b> Every kind has a case, so the <code>default</code> is never used today. Remove it: it would hide the next new kind.' : '<b>Compiles, and correct.</b> Every permitted kind has its own case and there is no default, so the next new kind will be caught the same way.';
    } else {
      ok = true; hl = def ? defLine : swLine + 1;
      msg = 'compiles';
      runs = 'fee(new Card("4242", 10_000)) = <b>200</b>. There is no NetBanking type yet.';
      say = def ? '<b>Compiles.</b> The three cases already cover every permitted kind, so the <code>default</code> can never run today. It only matters when a new kind arrives: add NetBanking and see.' : '<b>Compiles.</b> Three permitted kinds, three cases, no default: the switch is exhaustive. Now add NetBanking to <code>permits</code>.';
    }
    c.line(hl);
    codeBox.textContent = ''; codeBox.appendChild(k.stage(c.el));
    rows.textContent = '';
    var r1 = k.h('div', {}, k.h('b', { text: 'javac 21' }), k.h('div', {}, k.h('div', { class: 'p03-err', text: msg })));
    p03Set(r1, 'p03-row', ok ? 'done' : 'bad');
    var r2 = k.h('div', {}, k.h('b', { text: 'At run time' }), k.h('div', { html: runs }));
    p03Set(r2, 'p03-row', !ok ? 'dim' : (nb && !cs) ? 'bad' : 'done');
    rows.appendChild(r1); rows.appendChild(r2);
    vars.set({ 'permitted kinds': nb ? 4 : 3, cases: 3 + (cs ? 1 : 0), default: def ? 'yes' : 'no', compiles: ok ? 'yes' : 'no' });
    note.firstChild.innerHTML = say;
  }

  body.appendChild(k.tools(
    k.seg([[false, '3 kinds'], [true, '+ NetBanking']], nb, function (v) { nb = v; show(); }, {
      name: 'Permitted kinds',
      help: 'Adds a fourth record, NetBanking, to the sealed interface\'s permits list. This is the new requirement arriving. With no default and no case for it, the compiler box turns red.'
    }),
    k.seg([[false, 'no default'], [true, 'default -> 0']], def, function (v) { def = v; show(); }, {
      name: 'Default branch',
      help: 'Adds a default branch at the end of the switch. With NetBanking added and no case for it, the code now compiles, and the run-time row shows the wrong fee: the default hid the new kind from the compiler.'
    }),
    k.seg([[false, 'no NetBanking case'], [true, 'case NetBanking']], cs, function (v) { cs = v; show(); }, {
      name: 'NetBanking case',
      help: 'Adds a case for NetBanking with its own fee. This is the fix the compiler error asks for. Without the type in permits, javac says it cannot find the symbol.'
    })
  ));
  body.appendChild(codeBox);
  body.appendChild(rows);
  body.appendChild(vars.el);
  body.appendChild(note);
  show();
});
