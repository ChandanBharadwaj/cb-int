/* Widgets for pages/01-topic-guide.html
   p01-path     the study path as a map: tap a topic to see what it needs first, what it opens up, and its card
   p01-family   pattern chooser: pick what you want to vary, then a need; shows the pattern's class diagram
   p01-worth    is the pattern worth it? edits to working code with an if/else chain vs an interface
   p01-symptom  symptom finder: pick where you noticed a problem and the symptom; lights the topics that fix it
   Also: card styles, and opening a topic card when a link points at it (#t-NN). */

(function () {
  if (document.getElementById('p01-style')) return;
  var st = document.createElement('style');
  st.id = 'p01-style';
  st.textContent =
    'details.p01-c > summary{gap:6px 10px}' +
    'details.p01-c .p01-t{font-weight:680}' +
    'details.p01-c > summary::after{order:2}' +
    'details.p01-c .p01-s{order:3;flex:1 1 100%;font-weight:400;font-size:.92rem;color:var(--text-soft);line-height:1.45}' +
    '.p01-f{display:grid;grid-template-columns:10.5em minmax(0,1fr);gap:8px 16px;margin:12px 0}' +
    '.p01-f dt{font-weight:680;font-size:.86rem;color:var(--text-soft);padding-top:2px}' +
    '.p01-f dd{margin:0}' +
    '.p01-go{margin:10px 0 2px;font-weight:620}' +
    '.p01-pt td:first-child{white-space:nowrap}' +
    '@media (max-width:560px){.p01-f{grid-template-columns:minmax(0,1fr);gap:2px}.p01-f dd{margin-bottom:10px}}' +
    /* study map */
    '.p01-map .g-node text{font:600 12.5px var(--sans)}' +
    '.p01-map .g-node text.nn{font:700 12px var(--mono)}' +
    '.p01-map .g-node{cursor:pointer}' +
    '.p01-map .g-node.s-active rect{stroke:color-mix(in srgb,var(--v-active) 35%,transparent);stroke-width:6;paint-order:stroke}' +
    '.p01-sum h4{margin:0 0 6px;font-size:1rem}' +
    '.p01-sum p{margin:4px 0}' +
    /* lists of tappable choices */
    '.p01-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:6px;margin:6px 0 10px}' +
    '.p01-pick{width:100%;text-align:left;font:560 .9rem var(--sans);color:var(--text);background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:8px 12px;cursor:pointer;line-height:1.35}' +
    '.p01-pick:hover{border-color:var(--accent)}' +
    '.p01-pick.on{border-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 12%,var(--bg-card));font-weight:650}' +
    '.p01-pick small{display:block;color:var(--text-soft);font-weight:500;font-size:.8rem}' +
    /* topic tiles */
    '.p01-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin:8px 0}' +
    '.p01-tile{border:1px solid var(--border);border-radius:9px;padding:6px 8px;background:var(--bg-card);font:500 .8rem var(--sans);color:var(--text-soft);opacity:.55;transition:opacity .3s,background .3s,border-color .3s}' +
    '.p01-tile b{display:block;font:700 .82rem var(--mono);color:var(--text)}' +
    '.p01-tile.s-active,.p01-tile.s-compare{opacity:1;color:var(--i);background:var(--f);border-color:var(--f)}' +
    '.p01-tile.s-active b,.p01-tile.s-compare b{color:var(--i)}' +
    '.p01-pat{font:700 1.02rem var(--sans);margin:2px 0 4px}' +
    '.p01-bar-lbl{fill:var(--text);font:600 12px var(--sans)}' +
    '.p01-bar-val{fill:var(--text);font:700 12px var(--mono)}' +
    '.p01-bar-head{fill:var(--text-soft);font:650 12px var(--sans)}' +
    '.p01-bar{transition:width .35s}' +
    '.p01-bar.a{fill:var(--v-compare)}.p01-bar.b{fill:var(--v-active)}' +
    '.p01-track{fill:none;stroke:var(--border);stroke-dasharray:3 4}';
  document.head.appendChild(st);

  /* Open a topic card when a link or the address points at it. */
  function openCard(hash) {
    if (!hash || hash.length < 2) return;
    var el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el && el.tagName === 'DETAILS') { el.open = true; setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 30); }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#t-"]');
    if (a) openCard(a.getAttribute('href'));
  });
  window.addEventListener('hashchange', function () { openCard(location.hash); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { openCard(location.hash); });
  else openCard(location.hash);
})();

/* read a field of a topic card from the page, so the widgets never repeat the card text */
function p01Card(id) {
  var d = document.getElementById('t-' + id);
  if (!d) return null;
  function f(sel) { var n = d.querySelector(sel); return n ? n.innerHTML : ''; }
  return {
    title: f('.p01-t'),
    solves: f('.p01-s').replace(/^Solves:\s*/, ''),
    when: f('[data-f="when"]'),
    href: (d.querySelector('.p01-go a') || {}).getAttribute ? d.querySelector('.p01-go a').getAttribute('href') : '#'
  };
}

/* after a tap in a long list, bring the result into view if it is below the screen */
function p01Reveal(el) {
  var r = el.getBoundingClientRect();
  if (r.bottom > window.innerHeight) el.scrollIntoView({ block: 'nearest', behavior: DSA && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- 1. The study path ---------- */
DSA.viz('p01-path', function (body, k) {
  var W = 96, H = 42;
  var N = {
    '00': { x: 110, y: 28, nm: 'What LLD is' }, '01': { x: 220, y: 28, nm: 'This guide' }, '02': { x: 330, y: 28, nm: 'The round' },
    '03': { x: 220, y: 98, nm: 'OOP basics' },
    '04': { x: 160, y: 168, nm: 'Modelling' }, '05': { x: 280, y: 168, nm: 'Principles' },
    '06': { x: 61, y: 238, nm: 'Creating' }, '07': { x: 167, y: 238, nm: 'Composing' }, '08': { x: 273, y: 238, nm: 'Behaviour' }, '09': { x: 379, y: 238, nm: 'Modern' },
    '11': { x: 61, y: 308, nm: 'Concurrency' }, '10': { x: 167, y: 308, nm: 'State' }, '12': { x: 273, y: 308, nm: 'Testing' }, '13': { x: 379, y: 308, nm: 'Storage' },
    'G2': { x: 50, y: 390, nm: 'Allocation', num: '23–25', w: 80 }, 'G3': { x: 135, y: 390, nm: 'Infra', num: '26–32', w: 80 },
    'G1': { x: 220, y: 390, nm: 'Lifecycles', num: '20–22', w: 80 }, 'G5': { x: 305, y: 390, nm: 'Games', num: '40–44', w: 80 },
    'G4': { x: 390, y: 390, nm: 'Business', num: '33–39', w: 80 }
  };
  var E = [
    ['00', '03'], ['01', '03'], ['02', '03'],
    ['03', '04'], ['03', '05'],
    ['05', '06'], ['05', '07'], ['05', '08'], ['05', '09'], ['04', '09'],
    ['06', '11'], ['08', '10'], ['09', '12'], ['09', '13'],
    ['11', 'G2'], ['10', 'G1'], ['11', 'G3'], ['12', 'G5'], ['10', 'G4'], ['13', 'G4']
  ];
  var WHY = {
    '00': 'The starting point: what low-level design is and where it shows up.',
    '01': 'This page. A map you can come back to at any point.',
    '02': 'How a design round is run, so you can plan your time from the first minute.',
    '03': 'Needs the orientation pages. Everything below assumes classes, interfaces and polymorphism.',
    '04': 'Builds on OOP: you turn a problem statement into classes.',
    '05': 'Builds on OOP: rules for judging whether those classes are well split.',
    '06': 'Patterns serve the principles of page 05. Creational patterns put "which object, built how" in one place.',
    '07': 'Builds on the principles: wrapping objects instead of editing them is open/closed in practice.',
    '08': 'Builds on the principles: behaviour as swappable objects removes if/else chains.',
    '09': 'Needs principles and modelling: repositories and domain events are about the domain model.',
    '10': 'The state pattern of page 08 is one way to build a lifecycle.',
    '11': 'Shared objects (singletons, pools, caches) from page 06 are where races first appear.',
    '12': 'Dependency injection from page 09 is what makes code testable with fakes.',
    '13': 'Repositories from page 09 are the bridge from classes to tables.'
  };
  var GROUPS = {
    G1: { t: 'State machines: problems 20 to 22', h: '#g-state', s: 'Vending machine, ATM, elevator. Each is an object that moves through steps and must refuse illegal ones.', n: 'Uses page 10 (state and lifecycles) most, with the state and chain-of-responsibility patterns from page 08.' },
    G2: { t: 'Allocation under concurrency: problems 23 to 25', h: '#g-alloc', s: 'Parking lot, movie booking, room booking. Many users compete for a few resources.', n: 'Uses page 11 (concurrency) most, plus strategies for choosing a spot and a price.' },
    G3: { t: 'Infrastructure components: problems 26 to 32', h: '#g-infra', s: 'Cache, rate limiter, logger, pub-sub, key-value store, scheduler, notifications. Libraries other code calls.', n: 'Uses page 11 (thread-safe hot paths) and page 12 (clean interfaces and tests).' },
    G4: { t: 'Business domains: problems 33 to 39', h: '#g-business', s: 'Splitwise, cart pricing, wallet, food delivery, ride matching, auction, library. Rules, money and lifecycles.', n: 'Uses page 10 (lifecycles) and page 13 (tables and endpoints) most, on top of modelling.' },
    G5: { t: 'Games and tools: problems 40 to 44', h: '#g-games', s: 'Chess, snake and ladder, file system, text editor, spreadsheet. Extensible rules, trees and undo.', n: 'Uses page 12 (testable design, injected dice) with composite and command from pages 07 and 08.' }
  };
  var svg = k.s('svg', { viewBox: '0 0 440 416', class: 'p01-map', role: 'img', 'aria-label': 'map of which topic builds on which' });
  var mid = 'p01arr' + Math.floor(Math.random() * 1e6);
  svg.appendChild(k.s('defs', k.s('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' }))));
  var gE = k.s('g'), gN = k.s('g');
  svg.appendChild(gE); svg.appendChild(gN);
  var lines = E.map(function (e) {
    var a = N[e[0]], b = N[e[1]];
    var l = k.s('path', { class: 'g-edge', d: 'M' + a.x + ',' + (a.y + H / 2) + ' L' + b.x + ',' + (b.y - H / 2 - 2), 'marker-end': 'url(#' + mid + ')' });
    gE.appendChild(l);
    return l;
  });
  var G = {};
  Object.keys(N).forEach(function (id) {
    var n = N[id], w = n.w || W;
    var g = k.s('g', { class: 'g-node', role: 'button', tabindex: '0', 'aria-label': (n.num || id) + ' ' + n.nm });
    g.appendChild(k.s('rect', { x: n.x - w / 2, y: n.y - H / 2, width: w, height: H, rx: 9 }));
    g.appendChild(k.s('text', { class: 'nn', x: n.x, y: n.y - 8, text: n.num || id }));
    g.appendChild(k.s('text', { x: n.x, y: n.y + 9, text: n.nm }));
    g.addEventListener('click', function () { pick(id); });
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(id); } });
    gN.appendChild(g);
    G[id] = g;
  });
  var note = k.h('div', { class: 'viz-note p01-sum', 'aria-live': 'polite' }, k.h('div'));

  function ancestors(id) {
    var out = {}, stack = [id];
    while (stack.length) { var c = stack.pop(); E.forEach(function (e) { if (e[1] === c && !out[e[0]]) { out[e[0]] = 1; stack.push(e[0]); } }); }
    return out;
  }
  function label(id) { return N[id].num ? 'problems ' + N[id].num : id + ' ' + N[id].nm; }

  function pick(id) {
    var anc = ancestors(id), kids = {};
    E.forEach(function (e) { if (e[0] === id) kids[e[1]] = 1; });
    Object.keys(G).forEach(function (n) {
      var stt = n === id ? 'active' : anc[n] ? 'done' : kids[n] ? 'compare' : 'dim';
      G[n].setAttribute('class', 'g-node s-' + stt);
    });
    E.forEach(function (e, i) {
      var stt = (e[1] === id || (anc[e[0]] && anc[e[1]])) ? 'done' : e[0] === id ? 'compare' : 'dim';
      lines[i].setAttribute('class', 'g-edge s-' + stt);
    });
    var needs = Object.keys(anc).sort().map(label), opens = Object.keys(kids).sort().map(label);
    var html;
    if (GROUPS[id]) {
      var gr = GROUPS[id];
      html = '<h4>' + gr.t + '</h4><p>' + gr.s + '</p><p>' + gr.n + '</p>' +
        '<p><b>Read first:</b> ' + (needs.length ? needs.join(', ') : 'nothing') + '.</p>' +
        '<p><a href="' + gr.h + '">Jump to these cards ↓</a></p>';
    } else {
      var c = p01Card(id);
      var head = c ? id + ' · ' + c.title : id + ' · ' + N[id].nm;
      html = '<h4>' + head + '</h4>' +
        (c ? '<p><b>Solves:</b> ' + c.solves + '</p><p><b>Reach for it when:</b> ' + c.when + '</p>' : '') +
        '<p><b>Why it sits here:</b> ' + WHY[id] + '</p>' +
        '<p><b>Needs first:</b> ' + (needs.length ? needs.join(', ') : 'nothing, start here') + '. <b>Opens up:</b> ' + (opens.length ? opens.join(', ') : 'the problems below it') + '.</p>' +
        (c ? '<p><a href="#t-' + id + '">Open the full card ↓</a> · <a href="' + c.href + '">Go to page ' + id + ' →</a></p>'
           : id === '00' ? '<p><a href="00-what-is-lld.html">Go to page 00 →</a></p>' : '');
    }
    note.firstChild.innerHTML = html;
  }

  function reset() {
    Object.keys(G).forEach(function (n) { G[n].setAttribute('class', 'g-node'); });
    lines.forEach(function (l) { l.setAttribute('class', 'g-edge'); });
    note.firstChild.innerHTML = 'Each box is a page; the bottom row is the five groups of problems. An arrow means "read this before that". <b>Tap a box</b> to light up its path and read its card in short. Try <b>11 Concurrency</b> or <b>23–25 Allocation</b>.';
  }
  body.appendChild(k.tools(k.button('Reset', reset)));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['active', 'the topic you tapped'], ['done', 'needs these first'], ['compare', 'opens these up']]));
  body.appendChild(note);
  k.explain('Tap a box', 'Picks a topic. Its box turns purple, everything you should read before it turns green (following the arrows back up), and the pages it leads to turn amber. The caption shows the card in short, with links to the full card and the page. Reset clears the colours.', svg);
  reset();
});

/* ---------- 2. Pattern chooser ---------- */
DSA.viz('p01-family', function (body, k) {
  function C(id, name, x, y, o) { o = o || {}; return { id: id, name: name, x: x, y: y, kind: o.k, fields: o.f, methods: o.m }; }
  function R(from, to, type, label, extra) { var r = { from: from, to: to, type: type, label: label }; if (extra) for (var key in extra) r[key] = extra[key]; return r; }
  var FAM = {
    create: { label: 'How objects are made', page: '06', list: [
      { need: 'Which class to create depends on input, like "card" or "upi".', n: 'Factory method', idea: 'One method decides which class to build; callers only see the interface.', real: '<code>Iterable.iterator()</code>, <code>List.of</code>, <code>NumberFormat.getInstance()</code>; Python class methods such as <code>datetime.fromtimestamp</code>.', not: 'There is only one class to build.',
        cd: [[C('C', 'Checkout', 100, 50, { m: ['+ pay(kind, amt)'] }), C('F', 'PaymentFactory', 330, 50, { m: ['+ create(kind)'] }), C('I', 'PaymentMethod', 300, 170, { k: 'interface', m: ['+ charge(amt)'] }), C('A', 'Card', 230, 290), C('B', 'Upi', 370, 290)],
          [R('C', 'F', 'dependency'), R('F', 'I', 'dependency', 'creates'), R('C', 'I', 'dependency'), R('A', 'I', 'implements'), R('B', 'I', 'implements')], 'F', 'B'] },
      { need: 'Several objects must match each other, like a light or dark theme.', n: 'Abstract factory', idea: 'One factory per family; pick the factory once and every object it makes matches.', real: '<code>DocumentBuilderFactory.newInstance()</code> in the JDK XML API; UI themes.', not: 'There is one family and no plan for a second.',
        cd: [[C('S', 'Screen', 100, 50), C('F', 'WidgetFactory', 330, 50, { k: 'interface', m: ['+ button()', '+ menu()'] }), C('L', 'LightFactory', 230, 190), C('D', 'DarkFactory', 375, 190)],
          [R('S', 'F', 'dependency'), R('L', 'F', 'implements'), R('D', 'F', 'implements')], 'F', 'D'] },
      { need: 'The constructor has many settings, most of them optional.', n: 'Builder', idea: 'Set only the parts you need, by name, then call build() to get a finished, unchangeable object.', real: '<code>StringBuilder</code>, <code>HttpRequest.newBuilder()</code>, Spring\'s <code>UriComponentsBuilder</code>. Python uses keyword arguments with defaults.', not: 'The object has two or three required fields.',
        cd: [[C('C', 'Client', 100, 50), C('B', 'RequestBuilder', 320, 60, { m: ['+ header(k, v)', '+ timeout(d)', '+ build()'] }), C('P', 'Request', 320, 210, { k: 'record', f: ['- uri', '- headers', '- timeout'] })],
          [R('C', 'B', 'dependency'), R('B', 'P', 'dependency', 'build()')], 'B', null] },
      { need: 'There must be exactly one of something, shared by all.', n: 'Singleton', idea: 'The class hands out the same single instance to everyone who asks.', real: '<code>Runtime.getRuntime()</code>; Spring beans are single instances per container by default; a Python module is loaded once.', not: 'You only want "one" for convenience. Create one at startup and pass it in instead; a global hides who depends on it.',
        cd: [[C('S', 'Config', 220, 55, { m: ['+ get(): Config'] }), C('A', 'OrderService', 100, 190), C('B', 'PriceService', 340, 190)],
          [R('A', 'S', 'dependency'), R('B', 'S', 'dependency')], 'S', null] },
      { need: 'I want a new object that is a copy of a ready-made one.', n: 'Prototype', idea: 'Ask an object to copy itself, then change what differs.', real: '<code>Object.clone()</code>, copy constructors such as <code>new ArrayList&lt;&gt;(other)</code>; Python\'s <code>copy.deepcopy</code>.', not: 'Building from scratch is cheap and clear.',
        cd: [[C('I', 'Shape', 220, 50, { k: 'interface', m: ['+ copy(): Shape'] }), C('A', 'Circle', 110, 180, { m: ['+ copy()'] }), C('B', 'Label', 330, 180, { m: ['+ copy()'] })],
          [R('A', 'I', 'implements'), R('B', 'I', 'implements')], 'I', null] },
      { need: 'Making the object is slow, and I need many of them for a short time.', n: 'Object pool', idea: 'Keep a set of ready objects; borrow one, use it, give it back.', real: 'Database connection pools such as HikariCP; <code>Executors.newFixedThreadPool</code>; Python\'s <code>ThreadPoolExecutor</code>.', not: 'Objects are cheap to create; a pool then only adds bugs (objects returned in a dirty state).',
        cd: [[C('C', 'OrderRepo', 100, 50), C('P', 'ConnectionPool', 320, 55, { m: ['+ borrow()', '+ release(c)'] }), C('X', 'Connection', 320, 200)],
          [R('C', 'P', 'dependency'), R('P', 'X', 'aggregation', null, { toMult: '0..*' })], 'P', null] }
    ] },
    compose: { label: 'How objects fit together', page: '07', list: [
      { need: 'A library almost fits, but its methods have the wrong shape.', n: 'Adapter', idea: 'A small class translates your interface into the library\'s calls.', real: '<code>Arrays.asList</code>, <code>InputStreamReader</code>; Python\'s <code>io.TextIOWrapper</code>.', not: 'You own both sides and can change one.',
        cd: [[C('C', 'Checkout', 100, 50), C('T', 'PaymentGateway', 320, 50, { k: 'interface', m: ['+ pay(amt)'] }), C('A', 'BankAdapter', 320, 170), C('L', 'LegacyBankApi', 320, 290, { m: ['+ sendMoney(p)'] })],
          [R('C', 'T', 'dependency'), R('A', 'T', 'implements'), R('A', 'L', 'association', 'wraps', { directed: true })], 'T', 'A'] },
      { need: 'Add logging, retries or caching around calls, without editing the class.', n: 'Decorator', idea: 'A wrapper with the same interface does its extra work and then calls the object inside.', real: '<code>new BufferedReader(new FileReader(f))</code>, <code>Collections.synchronizedList</code>; Python\'s <code>@functools.lru_cache</code>.', not: 'The extra behaviour is always on; put it in the class.',
        cd: [[C('I', 'Notifier', 220, 50, { k: 'interface', m: ['+ send(msg)'] }), C('E', 'EmailNotifier', 100, 185), C('D', 'RetryNotifier', 340, 185, { f: ['- inner: Notifier'] })],
          [R('E', 'I', 'implements'), R('D', 'I', 'implements')], 'I', 'D'] },
      { need: 'Check, count or start a transaction before the real call happens.', n: 'Proxy', idea: 'A stand-in with the same interface controls access to the real object.', real: 'Spring\'s proxies for <code>@Transactional</code>; <code>java.lang.reflect.Proxy</code>; Hibernate lazy loading.', not: 'A plain method call does the job; proxies make stack traces longer.',
        cd: [[C('C', 'Controller', 100, 50), C('I', 'OrderService', 320, 50, { k: 'interface', m: ['+ place(o)'] }), C('R', 'RealService', 195, 190), C('P', 'TxProxy', 385, 190)],
          [R('C', 'I', 'dependency'), R('R', 'I', 'implements'), R('P', 'I', 'implements'), R('P', 'R', 'association', 'calls', { directed: true })], 'I', 'P'] },
      { need: 'Things contain things of the same kind, like folders and files.', n: 'Composite', idea: 'A group and a single item share one interface, so callers treat both alike.', real: 'AWT\'s <code>Container</code> holds <code>Component</code>s; Python\'s <code>ElementTree.Element</code>.', not: 'There is no nesting; a list is enough.',
        cd: [[C('I', 'Node', 220, 50, { k: 'interface', m: ['+ size()'] }), C('F', 'File', 100, 190), C('D', 'Folder', 340, 190, { f: ['- children'] })],
          [R('F', 'I', 'implements'), R('D', 'I', 'aggregation', 'holds', { via: 'hv', toMult: '0..*' })], 'D', null] },
      { need: 'Callers repeat the same ten setup calls to use a subsystem.', n: 'Facade', idea: 'One simple method in front of many classes runs the steps in the right order.', real: 'Spring\'s <code>JdbcTemplate</code>; Python\'s <code>subprocess.run</code>.', not: 'Callers need the fine control the subsystem offers.',
        cd: [[C('C', 'Client', 100, 50), C('F', 'CheckoutFacade', 320, 55, { m: ['+ placeOrder()'] }), C('A', 'Inventory', 80, 200), C('B', 'Payment', 220, 200), C('D', 'Shipping', 360, 200)],
          [R('C', 'F', 'dependency'), R('F', 'A', 'dependency'), R('F', 'B', 'dependency'), R('F', 'D', 'dependency')], 'F', null] },
      { need: 'Millions of near-identical small objects use too much memory.', n: 'Flyweight', idea: 'Share the identical part between all users; keep only what differs per use.', real: '<code>Integer.valueOf</code> caches -128 to 127; Java\'s string pool.', not: 'You have thousands of objects, not millions; memory is not the problem.',
        cd: [[C('F', 'GlyphCache', 100, 55, { m: ['+ get(ch)'] }), C('G', 'Glyph', 330, 55, { f: ['- ch: char'] }), C('P', 'CharOnPage', 330, 195, { f: ['- x, y'] })],
          [R('F', 'G', 'aggregation', 'caches'), R('P', 'G', 'association', 'uses', { directed: true })], 'G', null] },
      { need: 'Two things vary independently, like message type and channel.', n: 'Bridge', idea: 'Split "what" and "how" into two hierarchies joined by one reference.', real: 'JDBC: the API you call and each database driver vary independently.', not: 'Only one side varies; strategy is enough.',
        cd: [[C('N', 'Message', 100, 50, { k: 'abstract' }), C('C', 'Channel', 330, 50, { k: 'interface', m: ['+ deliver(t)'] }), C('A', 'Alert', 100, 185), C('S', 'Sms', 270, 185), C('E', 'Email', 390, 185)],
          [R('N', 'C', 'association', 'uses', { directed: true }), R('A', 'N', 'inherits'), R('S', 'C', 'implements'), R('E', 'C', 'implements')], 'C', 'E'] }
    ] },
    behave: { label: 'How objects behave', page: '08', list: [
      { need: 'I keep adding if (type == …) branches about how to do one job.', n: 'Strategy', idea: 'Each way of doing the job is a class behind one interface; the caller holds one and calls it.', real: '<code>Comparator</code>; Spring Security\'s <code>PasswordEncoder</code>; Python\'s <code>sorted(key=…)</code>.', not: 'Two variants that will never become three.',
        cd: [[C('C', 'Checkout', 100, 50), C('I', 'PricingRule', 320, 50, { k: 'interface', m: ['+ apply(sub)'] }), C('A', 'FlatOff', 240, 185), C('B', 'PercentOff', 380, 185)],
          [R('C', 'I', 'dependency'), R('A', 'I', 'implements'), R('B', 'I', 'implements')], 'I', 'B'] },
      { need: 'When something happens, several other parts must react.', n: 'Observer', idea: 'Listeners sign up; the subject tells every listener, without knowing what they do.', real: 'Spring\'s <code>@EventListener</code>; Swing\'s <code>ActionListener</code>; tkinter\'s <code>command=</code>.', not: 'There is one fixed reaction; call it directly.',
        cd: [[C('S', 'EventBus', 100, 55, { m: ['+ publish(e)', '+ subscribe(l)'] }), C('L', 'Listener', 330, 50, { k: 'interface', m: ['+ on(e)'] }), C('A', 'EmailSender', 240, 190), C('B', 'Loyalty', 380, 190)],
          [R('S', 'L', 'aggregation', null, { toMult: '0..*' }), R('A', 'L', 'implements'), R('B', 'L', 'implements')], 'L', 'B'] },
      { need: 'What an object may do depends on its status.', n: 'State', idea: 'Each status is a class that knows which actions are legal; the object hands calls to its current state.', real: 'Order, payment and booking lifecycles; vending machines.', not: 'Two states and one move; a boolean or an enum check is clearer.',
        cd: [[C('O', 'Order', 100, 55, { f: ['- state'], m: ['+ cancel()'] }), C('I', 'OrderState', 330, 50, { k: 'interface', m: ['+ cancel(o)'] }), C('A', 'Placed', 250, 190), C('B', 'Shipped', 390, 190)],
          [R('O', 'I', 'association', 'has', { directed: true }), R('A', 'I', 'implements'), R('B', 'I', 'implements')], 'I', null] },
      { need: 'Users want undo, or jobs must be queued to run later.', n: 'Command', idea: 'Each action is an object with run() and undo(), so it can be stored, queued or reversed.', real: '<code>Runnable</code> in an executor; Swing\'s <code>UndoManager</code>; <code>functools.partial</code>.', not: 'Actions are never stored, queued or undone.',
        cd: [[C('E', 'Editor', 100, 55, { f: ['- history'] }), C('I', 'Command', 330, 55, { k: 'interface', m: ['+ run()', '+ undo()'] }), C('A', 'InsertText', 240, 195), C('B', 'DeleteText', 380, 195)],
          [R('E', 'I', 'aggregation', null, { toMult: '0..*' }), R('A', 'I', 'implements'), R('B', 'I', 'implements')], 'I', null] },
      { need: 'A request passes several checks, and any one can stop it.', n: 'Chain of responsibility', idea: 'Handlers in a line; each one handles the request or passes it to the next.', real: 'Servlet <code>FilterChain</code>; Spring Security\'s filter chain; Django middleware.', not: 'There is one check, or the order never changes and is short.',
        cd: [[C('H', 'Handler', 220, 55, { k: 'abstract', f: ['- next: Handler'], m: ['+ handle(r)'] }), C('A', 'AuthCheck', 80, 200), C('B', 'LimitCheck', 220, 200), C('D', 'FraudCheck', 360, 200)],
          [R('A', 'H', 'inherits'), R('B', 'H', 'inherits'), R('D', 'H', 'inherits')], 'H', 'D'] },
      { need: 'The steps of a process are fixed, but a few steps differ by type.', n: 'Template method', idea: 'The base class runs the steps in order; subclasses fill in the steps that differ.', real: '<code>AbstractList</code>; Python\'s <code>unittest.TestCase</code> with <code>setUp</code>.', not: 'The subclasses differ in almost every step; use separate classes or a strategy.',
        cd: [[C('B', 'Report', 220, 60, { k: 'abstract', m: ['+ export()', '# header()', '# rows()'] }), C('A', 'CsvReport', 110, 205), C('P', 'PdfReport', 330, 205)],
          [R('A', 'B', 'inherits'), R('P', 'B', 'inherits')], 'B', 'P'] },
      { need: 'Callers need "the next item" without knowing how items are stored.', n: 'Iterator', idea: 'An object that walks the collection one item at a time.', real: '<code>java.util.Iterator</code> and for-each; Python\'s <code>__iter__</code> and generators.', not: 'A plain list is returned anyway; the language already gives you an iterator.',
        cd: [[C('C', 'Playlist', 100, 50, { m: ['+ iterator()'] }), C('I', 'Iterator', 330, 55, { k: 'interface', m: ['+ hasNext()', '+ next()'] }), C('A', 'PlaylistIter', 330, 195)],
          [R('C', 'A', 'dependency', 'creates'), R('A', 'I', 'implements')], 'I', null] },
      { need: 'A fixed set of node types, and a growing list of operations over them.', n: 'Visitor', idea: 'Each operation is one visitor class with a method per node type; nodes only accept visitors.', real: '<code>Files.walkFileTree</code> with a <code>FileVisitor</code>; Python\'s <code>ast.NodeVisitor</code>.', not: 'Node types change often; every new type means editing every visitor.',
        cd: [[C('N', 'Node', 100, 50, { k: 'interface', m: ['+ accept(v)'] }), C('V', 'Visitor', 330, 55, { k: 'interface', m: ['+ file(f)', '+ folder(d)'] }), C('S', 'SizeVisitor', 250, 195), C('Z', 'ZipVisitor', 385, 195)],
          [R('N', 'V', 'dependency'), R('S', 'V', 'implements'), R('Z', 'V', 'implements')], 'V', 'Z'] },
      { need: 'I must save an object\'s state and restore it later.', n: 'Memento', idea: 'The object hands out a sealed snapshot of itself and can restore from it.', real: 'Editor undo history; game save points; often paired with command.', not: 'The state is huge and changes rarely; store the changes instead.',
        cd: [[C('E', 'Editor', 100, 55, { m: ['+ save()', '+ restore(m)'] }), C('M', 'Snapshot', 330, 55, { k: 'record', f: ['- text', '- cursor'] }), C('H', 'History', 330, 195)],
          [R('E', 'M', 'dependency', 'creates'), R('H', 'M', 'aggregation', null, { toMult: '0..*' })], 'M', null] },
      { need: 'Many objects all call each other, like form fields that enable each other.', n: 'Mediator', idea: 'Objects talk only to one middle object, which decides who reacts.', real: 'An air-traffic tower is the usual picture; form controllers and chat rooms in UI code.', not: 'Two objects talk; a direct call is clearer.',
        cd: [[C('M', 'CheckoutForm', 220, 55), C('A', 'AddressField', 80, 195), C('B', 'PayButton', 220, 195), C('D', 'CouponBox', 360, 195)],
          [R('A', 'M', 'association'), R('B', 'M', 'association'), R('D', 'M', 'association')], 'M', null] }
    ] },
    modern: { label: 'How code is wired (modern)', page: '09', list: [
      { need: 'My class creates its own database client, so tests need a real database.', n: 'Dependency injection', idea: 'The class receives its helpers in the constructor; a test hands it fakes.', real: 'Spring constructor injection; FastAPI\'s <code>Depends</code>; plain constructor arguments.', not: 'A tiny script; passing objects by hand is already DI, no framework needed.',
        cd: [[C('S', 'OrderService', 110, 55, { f: ['- repo: OrderRepo'] }), C('R', 'OrderRepo', 330, 50, { k: 'interface' }), C('P', 'SqlRepo', 240, 185), C('F', 'MemoryRepo', 385, 185)],
          [R('S', 'R', 'dependency'), R('P', 'R', 'implements'), R('F', 'R', 'implements')], 'R', 'F'] },
      { need: 'SQL or database calls are mixed into business rules.', n: 'Repository', idea: 'A collection-like interface (find, save) hides how entities are stored.', real: 'Spring Data\'s <code>CrudRepository</code> and <code>JpaRepository</code>.', not: 'One map in a short script; the interface adds nothing.',
        cd: [[C('S', 'BookingService', 100, 50), C('R', 'BookingRepo', 330, 55, { k: 'interface', m: ['+ findById(id)', '+ save(b)'] }), C('J', 'JpaBookingRepo', 330, 200)],
          [R('S', 'R', 'dependency'), R('J', 'R', 'implements')], 'R', null] },
      { need: 'Filters like "active and premium and not blocked" are rebuilt in many places.', n: 'Specification', idea: 'Each rule is an object you can combine with and, or, not.', real: 'Spring Data JPA\'s <code>Specification</code>; Java\'s <code>Predicate.and</code> is the same idea.', not: 'One filter used in one place.',
        cd: [[C('Q', 'UserQuery', 100, 50), C('S', 'Spec', 330, 55, { k: 'interface', m: ['+ test(u)', '+ and(s)'] }), C('A', 'IsActive', 250, 195), C('P', 'IsPremium', 385, 195)],
          [R('Q', 'S', 'dependency'), R('A', 'S', 'implements'), R('P', 'S', 'implements')], 'S', 'P'] },
      { need: 'Every call is wrapped in if (x != null).', n: 'Null object', idea: 'An object that does nothing stands in for "none", so callers never check for null.', real: '<code>Collections.emptyList()</code>, <code>OutputStream.nullOutputStream()</code>; Python\'s <code>logging.NullHandler</code>.', not: '"Missing" must be handled differently by callers; use <code>Optional</code> instead.',
        cd: [[C('I', 'Discount', 220, 50, { k: 'interface', m: ['+ apply(sub)'] }), C('A', 'Coupon', 110, 185), C('N', 'NoDiscount', 330, 185)],
          [R('A', 'I', 'implements'), R('N', 'I', 'implements')], 'I', 'N'] },
      { need: 'Placing an order also emails, bills and updates stock, all in one method.', n: 'Domain events', idea: 'The order records "OrderPlaced"; separate handlers react to it.', real: 'Spring\'s <code>ApplicationEventPublisher</code>; Spring Data\'s <code>@DomainEvents</code>.', not: 'One reaction that must happen in the same step; call it directly.',
        cd: [[C('O', 'Order', 100, 50, { m: ['+ place()'] }), C('E', 'OrderPlaced', 330, 55, { k: 'record', f: ['- orderId'] }), C('P', 'Publisher', 100, 195), C('L', 'StockHandler', 330, 195)],
          [R('O', 'E', 'dependency', 'raises'), R('P', 'L', 'dependency', 'delivers'), R('L', 'E', 'dependency')], 'E', 'L'] }
    ] }
  };
  var fam = 'behave', idx = 0;
  var list = k.h('div', { class: 'p01-list' });
  var holder = k.h('div');
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function drawList() {
    list.textContent = '';
    FAM[fam].list.forEach(function (p, i) {
      var b = k.h('button', { type: 'button', class: 'p01-pick' + (i === idx ? ' on' : ''), text: p.need });
      b.addEventListener('click', function () { idx = i; drawList(); show(); p01Reveal(note); });
      list.appendChild(b);
    });
  }
  function show() {
    var p = FAM[fam].list[idx], spec = p.cd;
    var cd = k.classDiagram({ label: p.n + ' pattern', classes: spec[0], relations: spec[1] });
    var states = {};
    spec[0].forEach(function (c) { states[c.id] = c.id === spec[2] ? 'active' : c.id === spec[3] ? 'done' : ''; });
    cd.set(states);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    note.firstChild.innerHTML = '<div class="p01-pat">' + p.n + '</div>' +
      '<b>The idea:</b> ' + p.idea + ' <br><b>Real use:</b> ' + p.real + ' <br><b>Skip it when:</b> ' + p.not +
      (spec[3] ? ' <br><span class="muted">The green box is what you add for a new case; nothing else is edited.</span>' : '') +
      ' <br><a href="#t-' + FAM[fam].page + '">Card ' + FAM[fam].page + ' ↓</a>';
  }
  var seg = k.seg([['create', 'Made'], ['compose', 'Fitted together'], ['behave', 'Behaviour'], ['modern', 'Wiring']], fam, function (v) { fam = v; idx = 0; drawList(); show(); }, {
    name: 'Made / Fitted together / Behaviour / Wiring',
    help: 'Picks the family, by what you want to vary: how objects are <b>made</b> (creational, page 06), how they are <b>fitted together</b> (structural, page 07), how they <b>behave</b> (behavioural, page 08), or how everyday service code is <b>wired</b> (modern patterns, page 09). The list below changes to the needs that family answers.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(list);
  body.appendChild(holder);
  body.appendChild(k.legend([['active', 'the heart of the pattern'], ['done', 'added for a new case']]));
  body.appendChild(note);
  k.explain('Tap a need', 'Each row is a need in plain words. Tapping it shows the pattern that answers it: its class diagram (purple is the heart of the pattern, green is the class you add for a new case), the idea in one line, where the JDK, Spring or Python use it, and when to skip it.', list);
  drawList();
  show();
});

/* ---------- 3. Is the pattern worth it? ---------- */
DSA.viz('p01-worth', function (body, k) {
  var kinds = 3, places = 3, future = 2;
  var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'cost of an if/else chain against an interface' });
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function bar(y, label, val, max, cls) {
    var x0 = 120, x1 = 380, w = max ? Math.max(val ? 4 : 0, (x1 - x0) * val / max) : 0;
    svg.appendChild(k.s('text', { class: 'p01-bar-lbl', x: 4, y: y + 14, text: label }));
    svg.appendChild(k.s('rect', { class: 'p01-track', x: x0, y: y, width: x1 - x0, height: 20, rx: 5 }));
    svg.appendChild(k.s('rect', { class: 'p01-bar ' + cls, x: x0, y: y, width: w, height: 20, rx: 5 }));
    svg.appendChild(k.s('text', { class: 'p01-bar-val', x: x0 + w + 8, y: y + 14, text: String(val) }));
  }
  function draw() {
    var ifEdits = future * places, patEdits = places + future;
    var ifTypes = 0, patTypes = 1 + kinds + future;
    var max1 = Math.max(ifEdits, patEdits, 1), max2 = Math.max(patTypes, 1);
    svg.textContent = '';
    svg.appendChild(k.s('text', { class: 'p01-bar-head', x: 4, y: 14, text: 'Edits to code that already works' }));
    bar(24, 'if/else chain', ifEdits, max1, 'a');
    bar(52, 'interface', patEdits, max1, 'b');
    svg.appendChild(k.s('text', { class: 'p01-bar-head', x: 4, y: 110, text: 'Extra types to read' }));
    bar(120, 'if/else chain', ifTypes, max2, 'a');
    bar(148, 'interface', patTypes, max2, 'b');
    var msg;
    if (future === 0) msg = '<b>Keep the if/else.</b> No new kinds are coming, so the interface only adds ' + patTypes + ' types to read and a refactor of ' + places + ' places, and saves nothing. This is the over-engineering case.';
    else if (ifEdits <= patEdits) msg = '<b>Keep the if/else for now.</b> ' + future + ' new kind' + (future > 1 ? 's' : '') + ' × ' + places + ' place' + (places > 1 ? 's' : '') + ' = ' + ifEdits + ' edits, no more than the ' + patEdits + ' the interface costs (' + places + ' to refactor once, then 1 line per new kind). Switch when a second place starts to branch or more kinds arrive.';
    else msg = '<b>The interface pays off.</b> With the if/else, each new kind re-opens all ' + places + ' places: ' + ifEdits + ' edits to working code, and each one can break an old kind. With the interface you refactor ' + places + ' places once, then each new kind is a new class plus 1 line: ' + patEdits + ' edits. The price is ' + patTypes + ' small types to read.';
    note.firstChild.innerHTML = msg;
  }
  body.appendChild(k.tools(
    k.slider({ label: 'Kinds today', min: 1, max: 6, value: kinds, on: function (v) { kinds = v; draw(); },
      help: 'How many kinds exist now (payment methods, vehicle types). It changes only the second chart: with the interface, each kind becomes its own class to read.' }),
    k.slider({ label: 'Places that branch', min: 1, max: 6, value: places, on: function (v) { places = v; draw(); },
      help: 'How many methods or classes contain an if/else on the kind (price, receipt, refund…). Each new kind must edit every one of them with the if/else design, so watch the amber bar grow fast.' }),
    k.slider({ label: 'New kinds coming', min: 0, max: 6, value: future, on: function (v) { future = v; draw(); },
      help: 'How many new kinds you expect. At 0 the interface never pays back, which is the over-engineering warning on every card. Each new kind adds a row of edits to the if/else design and one line to the interface design.' })
  ));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['compare', 'if/else chain'], ['active', 'interface (strategy)']]));
  body.appendChild(note);
  draw();
});

/* ---------- 4. Symptom finder ---------- */
DSA.viz('p01-symptom', function (body, k) {
  var TOP = [['02', 'The round'], ['03', 'OOP'], ['04', 'Modelling'], ['05', 'Principles'], ['06', 'Creating'], ['07', 'Composing'],
    ['08', 'Behaviour'], ['09', 'Modern'], ['10', 'State'], ['11', 'Concurrency'], ['12', 'Testing'], ['13', 'Storage']];
  var S = [
    { w: 'code', s: 'I keep adding if (type == …) branches in several places.', main: ['08'], also: ['03', '05'], p: [], fix: 'Strategy, built on polymorphism', why: 'Each type becomes a class behind one interface. A new type is one new class, and the existing branches disappear. Principle: open/closed.' },
    { w: 'code', s: 'One class does everything, and every change touches it.', main: ['05'], also: ['04'], p: [], fix: 'Single responsibility, better modelling', why: 'Split by reason to change: pricing, storage and notification each get their own class. Finding those classes is modelling.' },
    { w: 'code', s: 'Tests need the real clock or the real database.', main: ['12'], also: ['09'], p: [], fix: 'Testable design, dependency injection', why: 'Pass the clock and the repository into the constructor. In a test, pass a fixed clock and an in-memory repository.' },
    { w: 'code', s: 'I need logging, retry or caching around calls without editing them.', main: ['07'], also: [], p: [], fix: 'Decorator or proxy', why: 'A wrapper with the same interface adds the behaviour and calls the real object. The real class is not opened.' },
    { w: 'code', s: 'A third-party library does not match the interface my code expects.', main: ['07'], also: [], p: [], fix: 'Adapter', why: 'One small class translates between the two shapes. Neither your code nor the library changes.' },
    { w: 'code', s: 'Creating this object needs ten optional settings.', main: ['06'], also: [], p: [], fix: 'Builder', why: 'Set only what you need, by name, then build a finished object. No constructor with ten parameters in a row.' },
    { w: 'code', s: 'Money is a double and ids are bare strings everywhere.', main: ['04'], also: ['09'], p: [], fix: 'Value objects (and avoiding primitive obsession)', why: 'A Money type checks its rules once (no negative amounts, one currency) and cannot be mixed up with other numbers.' },
    { w: 'code', s: 'Every call is wrapped in if (x != null).', main: ['09'], also: [], p: [], fix: 'Null object', why: 'An object that does nothing stands in for "none", so the checks disappear.' },
    { w: 'req', s: 'Two users can book the same seat at the same second.', main: ['11'], also: ['10'], p: ['24', '23'], fix: 'Concurrency: make check-and-book one step', why: 'Both requests see the seat as free, then both book it. A lock per show, or an atomic "hold if free", makes the check and the booking one step.' },
    { w: 'req', s: 'You can cancel only before the order ships.', main: ['10'], also: ['08'], p: ['36', '20'], fix: 'A state machine (or the state pattern)', why: 'List the states and the legal moves once. Any other move is refused in one place, not checked in every method.' },
    { w: 'req', s: 'A held seat must be released if not paid within 10 minutes.', main: ['10'], also: ['11'], p: ['24'], fix: 'Expiry as part of the lifecycle', why: 'The hold is a state with a deadline. An expired hold counts as free, and the release must not race with a late payment.' },
    { w: 'req', s: 'When an order is placed, send an email, an SMS and add loyalty points.', main: ['08'], also: ['09'], p: ['32', '36'], fix: 'Observer or domain events', why: 'The order announces one event. Each reaction signs up on its own, so adding a fourth reaction does not touch the order.' },
    { w: 'req', s: 'Customers can pay by card, wallet or UPI, and more are coming.', main: ['08'], also: ['06'], p: ['35'], fix: 'Strategy, created by a factory', why: 'One PaymentMethod interface with a class per method; a factory turns "upi" into the right class.' },
    { w: 'req', s: 'Users want undo and redo.', main: ['08'], also: [], p: ['43'], fix: 'Command and memento', why: 'Each action is an object that can reverse itself, kept on an undo stack and a redo stack.' },
    { w: 'req', s: 'A retried payment must not charge the customer twice.', main: ['10'], also: ['11'], p: ['35'], fix: 'Idempotency keys', why: 'The client sends a unique key; a second request with the same key returns the first result instead of paying again.' },
    { w: 'req', s: 'Show the bookings over an API and keep them in PostgreSQL.', main: ['13'], also: ['09'], p: [], fix: 'Classes to tables and endpoints', why: 'Entities become tables, "has many" becomes a foreign key, and each use case becomes an endpoint behind a repository.' },
    { w: 'req', s: 'Each user may call this API at most 100 times a minute.', main: ['11'], also: ['08'], p: ['27'], fix: 'A rate limiter', why: 'A per-user bucket of tokens refills over time; each call takes one. The algorithm is a strategy, and the bucket update must be thread-safe.' },
    { w: 'req', s: 'Folders hold files and other folders; show the total size.', main: ['07'], also: [], p: ['42'], fix: 'Composite', why: 'A file and a folder share one interface with size(); a folder adds up its children.' }
  ];
  var where = 'req', cur = 8;
  var list = k.h('div', { class: 'p01-list' });
  var tiles = k.h('div', { class: 'p01-tiles' });
  var T = {};
  TOP.forEach(function (t) {
    var el = k.h('div', { class: 'p01-tile' }, k.h('b', { text: t[0] }), t[1]);
    T[t[0]] = el; tiles.appendChild(el);
  });
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function drawList() {
    list.textContent = '';
    S.forEach(function (x, i) {
      if (x.w !== where) return;
      var b = k.h('button', { type: 'button', class: 'p01-pick' + (i === cur ? ' on' : ''), text: x.s });
      b.addEventListener('click', function () { cur = i; drawList(); show(); p01Reveal(note); });
      list.appendChild(b);
    });
  }
  function show() {
    var x = S[cur];
    Object.keys(T).forEach(function (id) {
      T[id].className = 'p01-tile' + (x.main.indexOf(id) >= 0 ? ' s-active' : x.also.indexOf(id) >= 0 ? ' s-compare' : '');
    });
    var links = x.main.concat(x.also).map(function (id) { return '<a href="#t-' + id + '">' + id + '</a>'; }).join(', ');
    var probs = x.p.length ? ' <br><b>Practise it in:</b> ' + x.p.map(function (id) { var c = p01Card(id); return '<a href="#t-' + id + '">' + id + (c ? ' ' + c.title : '') + '</a>'; }).join(', ') + '.' : '';
    note.firstChild.innerHTML = '<b>Fix:</b> ' + x.fix + '. <br><b>Why:</b> ' + x.why + ' <br><b>Cards:</b> ' + links + '.' + probs;
  }
  body.appendChild(k.tools(k.seg([['req', 'In a requirement'], ['code', 'In the code']], where, function (v) {
    where = v; for (var i = 0; i < S.length; i++) if (S[i].w === v) { cur = i; break; } drawList(); show();
  }, {
    name: 'In a requirement / In the code',
    help: 'Where you noticed the problem. <b>In a requirement</b> lists phrases from a product request or an interview prompt; <b>In the code</b> lists smells you see while reading or reviewing code. The list of symptoms below changes.'
  })));
  body.appendChild(list);
  body.appendChild(tiles);
  body.appendChild(k.legend([['active', 'main fix'], ['compare', 'also helps']]));
  body.appendChild(note);
  k.explain('Tap a symptom', 'Picks one symptom. The page tiles light up: purple is the page with the main fix, amber pages also help. The caption names the fix, says why it works, and links to the cards and to a problem where you can practise it.', list);
  drawList();
  show();
});
