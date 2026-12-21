/* Widgets for pages/07-structural-patterns.html
   p07-uml-adapter     adapter structure; object adapter vs class adapter; tap a class for its role
   p07-uml-decorator   decorator structure; tap a class
   p07-stack           decorator stack builder: switch logging / retry / cache layers on and off,
                       pick their order, send price(tea); a sequence diagram plays the call through
                       every layer and back. A small simulation runs the real layers.
   p07-uml-proxy       proxy structure; tap a class
   p07-selfcall        a Spring-style transaction proxy: an outside call goes through the proxy,
                       a call on `this` skips it; with "audit fails", see what is left in the table
   p07-shapes          adapter, decorator, proxy, facade: the same wrapping shape, different intent
   p07-uml-composite   composite structure; tap a class
   p07-tree            build a folder tree; size() runs recursively from the selected folder
   p07-uml-facade      facade structure; tap a class
   p07-uml-flyweight   flyweight structure; tap a class
   p07-flyweight       memory picture: one texture per tree vs one shared TreeType per species
   p07-uml-bridge      bridge structure; tap a class
   p07-bridge          types x channels: subclass per pair vs a bridge, counted as you add rows
   p07-quiz            which structural pattern? scenario quiz
   Classes, names and results match code/07-structural-patterns/*.java and
   code-py/07-structural-patterns/*.py. */

(function () {
  if (document.getElementById('p07-style')) return;
  var st = document.createElement('style');
  st.id = 'p07-style';
  st.textContent =
    '.p07-toggles .viz-btn.on{background:var(--v-active);color:var(--v-active-ink);border-color:var(--v-active)}' +
    '.p07-log{margin-top:8px;border-radius:10px;background:var(--bg-inset);padding:6px 10px;font:500 .84rem/1.5 var(--mono);min-height:1.6em;overflow-wrap:anywhere}' +
    '.p07-log b{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block}' +
    '.p07-req{margin:10px 0 0;padding:7px 12px;border-radius:9px;border:1px dashed var(--border);background:var(--bg-inset);font-size:.92rem;line-height:1.45}' +
    '.p07-req b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-right:6px}' +
    '.p07-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px;margin-top:10px}' +
    '.p07-card{border:1.5px solid var(--border);border-radius:10px;padding:7px 10px;background:var(--bg-card);font-size:.9rem;line-height:1.4;min-width:0}' +
    '.p07-card h5{margin:0 0 3px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    /* tree rows */
    '.p07-row rect.bg{fill:color-mix(in srgb,var(--f,var(--bg-card)) 16%,var(--bg-card));stroke:var(--l,var(--border));stroke-width:1.4;transition:fill .25s,stroke .25s}' +
    '.p07-row.sel rect.bg{stroke:var(--accent);stroke-width:2.4;stroke-dasharray:5 3}' +
    '.p07-row text{fill:var(--text);font:600 14px var(--mono);dominant-baseline:central}' +
    '.p07-row text.sz{font:700 14px var(--mono);text-anchor:end}' +
    '.p07-row text.sz.q{fill:var(--text-soft);font-weight:500}' +
    '.p07-row{cursor:pointer}' +
    '.p07-ico{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1.2}' +
    '.p07-ico.dir{fill:color-mix(in srgb,var(--v-compare) 45%,var(--bg-card));stroke:var(--v-compare)}' +
    '.p07-guide{stroke:var(--border);stroke-width:1.2;fill:none}' +
    /* flyweight + bridge drawings */
    '.p07-box rect{fill:color-mix(in srgb,var(--f,var(--bg-card)) 18%,var(--bg-card));stroke:var(--l,var(--border));stroke-width:1.5}' +
    '.p07-box text{fill:var(--text);font:600 12px var(--sans);text-anchor:middle;dominant-baseline:central}' +
    '.p07-box text.m{font:600 12px var(--mono)}' +
    '.p07-box rect.p07-tex{fill:var(--f);stroke:var(--l);stroke-width:1;opacity:.85}' +
    '.p07-link{stroke:var(--l,var(--text-soft));stroke-width:1.1;fill:none;opacity:.45}' +
    '.p07-hd{fill:var(--text-soft);font:700 12.5px var(--sans);text-anchor:start;dominant-baseline:central}' +
    '.p07-bridge-line{stroke:var(--v-active);stroke-width:3;fill:none}' +
    '.p07-box.s-done rect{stroke-width:2.4}' +
    /* quiz */
    '.p07-scn{margin-top:10px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg-inset);font-size:.98rem;line-height:1.5}' +
    '.p07-scn b{font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);display:block;margin-bottom:2px}' +
    '.p07-ans .viz-btn.s-done{background:var(--v-done);color:var(--v-done-ink);border-color:var(--v-done)}' +
    '.p07-ans .viz-btn.s-bad{background:var(--v-bad);color:var(--v-bad-ink);border-color:var(--v-bad)}';
  document.head.appendChild(st);
})();

function p07Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ---------- structure diagrams: tap a class for its role (optional variants) ---------- */
function p07Uml(id, spec) {
  DSA.viz(id, function (body, k) {
    var variant = spec.variants ? Object.keys(spec.variants)[0] : null;
    var holder = k.h('div'), note = p07Note(k), cd = null;
    function cur() { return variant ? spec.variants[variant] : spec; }
    function build() {
      var v = cur();
      cd = k.classDiagram({ label: v.label || spec.label, classes: v.classes, relations: v.relations, maxBox: spec.maxBox || 200 });
      cd.onClass(pick);
      holder.textContent = '';
      holder.appendChild(k.stage(cd.el));
      if (v.start) cd.set(v.start);
      note.say(v.intro);
    }
    function pick(cid) {
      var r = cur().roles[cid];
      if (!r) return;
      var s = {};
      (r.with || []).forEach(function (x) { s[x] = 'done'; });
      s[cid] = 'active';
      cd.set(s);
      note.say('<b>' + r.t + '.</b> ' + r.d);
    }
    if (spec.variants) {
      body.appendChild(k.tools(k.seg(Object.keys(spec.variants).map(function (key) { return [key, spec.variants[key].name]; }), variant,
        function (v) { variant = v; build(); }, { name: spec.segName, help: spec.segHelp })));
    }
    k.explain('Tap a class', 'Selects that box (purple) and names the part it plays in the pattern, using the book\'s role name and the class from this page\'s code. Green boxes are the ones that work with it. ' + (spec.tapHelp || ''));
    body.appendChild(holder);
    body.appendChild(k.legend([['active', 'selected'], ['done', 'works with it']]));
    body.appendChild(note);
    build();
  });
}

p07Uml('p07-uml-adapter', {
  label: 'adapter structure',
  segName: 'Object adapter / Class adapter',
  segHelp: 'Switches between the two ways to build an adapter. The object adapter <b>holds</b> the SDK object (the "wraps" arrow); the class adapter <b>extends</b> the SDK class (the solid triangle), so it is an SDK itself and shows every SDK method to its callers.',
  variants: {
    object: {
      name: 'Object adapter',
      classes: [
        { id: 'C', name: 'Checkout', methods: ['+ placeOrder(id, paise)'], x: 105, y: 40 },
        { id: 'T', name: 'PaymentGateway', kind: 'interface', methods: ['+ pay(id, paise)'], x: 335, y: 40 },
        { id: 'Z', name: 'ZetaAdapter', methods: ['+ pay(id, paise)'], x: 105, y: 175 },
        { id: 'A', name: 'AcmePayAdapter', fields: ['- sdk: AcmePaySdk'], methods: ['+ pay(id, paise)'], x: 335, y: 175 },
        { id: 'ZC', name: 'ZetaClient', methods: ['+ submit(int, ref): int'], x: 105, y: 315 },
        { id: 'S', name: 'AcmePaySdk', methods: ['+ createCharge(map)'], x: 335, y: 315 }
      ],
      relations: [
        { from: 'C', to: 'T', type: 'dependency' },
        { from: 'A', to: 'T', type: 'implements' }, { from: 'Z', to: 'T', type: 'implements' },
        { from: 'A', to: 'S', type: 'association', directed: true, label: 'wraps' },
        { from: 'Z', to: 'ZC', type: 'association', directed: true, label: 'wraps' }
      ],
      intro: '<code>Checkout</code> knows only <code>PaymentGateway</code>. Each provider gets one small adapter that holds the provider\'s own object and translates every call. Tap a class to see its role.',
      roles: {
        C: { t: 'Client', d: '<code>Checkout</code> calls <code>pay(orderId, paise)</code> and nothing else. It never sees a map of parameters, a rupee string or an <code>AcmeException</code>.', with: ['T'] },
        T: { t: 'Target', d: '<code>PaymentGateway</code> is the interface <em>your</em> code wants. It is written in your words: paise as a <code>long</code>, a result object instead of an exception.', with: ['C', 'A', 'Z'] },
        A: { t: 'Adapter', d: '<code>AcmePayAdapter</code> implements the target and holds an <code>AcmePaySdk</code>. Its <code>pay()</code> turns paise into "499.00", builds the map, calls <code>createCharge</code>, maps "succeeded" or "declined", and turns the SDK\'s checked exception into a failed result.', with: ['T', 'S'] },
        S: { t: 'Adaptee', d: '<code>AcmePaySdk</code> is the third-party class you cannot edit. It works; it only has the wrong shape for your code.', with: ['A'] },
        Z: { t: 'Adapter', d: '<code>ZetaAdapter</code> does the same job for a second provider with yet another shape. Swapping providers means passing a different adapter to <code>Checkout</code>; <code>Checkout</code> is not edited.', with: ['T', 'ZC'] },
        ZC: { t: 'Adaptee', d: '<code>ZetaClient</code> wants an <code>int</code> and answers with a code number. Its adapter turns code 0 into a paid result and anything else into a failure.', with: ['Z'] }
      }
    },
    klass: {
      name: 'Class adapter',
      classes: [
        { id: 'C', name: 'Checkout', methods: ['+ placeOrder(id, paise)'], x: 105, y: 40 },
        { id: 'T', name: 'PaymentGateway', kind: 'interface', methods: ['+ pay(id, paise)'], x: 335, y: 40 },
        { id: 'S', name: 'AcmePaySdk', methods: ['+ createCharge(map)', '+ deleteAllCustomers()'], x: 105, y: 185 },
        { id: 'A', name: 'AcmePayClassAdapter', methods: ['+ pay(id, paise)'], x: 320, y: 315 }
      ],
      relations: [
        { from: 'C', to: 'T', type: 'dependency' },
        { from: 'A', to: 'T', type: 'implements' },
        { from: 'A', to: 'S', type: 'inherits' }
      ],
      start: { S: 'compare' },
      intro: 'The class adapter <b>extends</b> the SDK class and implements the target. It needs no field, but it <b>is</b> an <code>AcmePaySdk</code>: every public SDK method, even <code>deleteAllCustomers()</code> (amber), is callable on it. Tap a class.',
      roles: {
        C: { t: 'Client', d: '<code>Checkout</code> is the same as before. It holds a <code>PaymentGateway</code> and cannot tell which kind of adapter it got.', with: ['T'] },
        T: { t: 'Target', d: '<code>PaymentGateway</code>, unchanged. In Java it must be an interface here, because the adapter\'s one superclass is already taken by the SDK.', with: ['A'] },
        S: { t: 'Adaptee (superclass)', d: '<code>AcmePaySdk</code> is now the adapter\'s parent class. If the SDK class were <code>final</code>, or if you got the SDK object from a factory, a class adapter would be impossible.', with: ['A'] },
        A: { t: 'Class adapter', d: '<code>AcmePayClassAdapter extends AcmePaySdk implements PaymentGateway</code>. It calls the inherited <code>createCharge</code> on itself. The code file shows <code>deleteAllCustomers()</code> compiling on it: the adapter leaks the whole SDK. Prefer the object adapter.', with: ['S', 'T'] }
      }
    }
  }
});

p07Uml('p07-uml-decorator', {
  label: 'decorator structure',
  classes: [
    { id: 'I', name: 'PriceClient', kind: 'interface', methods: ['+ price(sku): long'], x: 215, y: 35 },
    { id: 'R', name: 'RemotePriceClient', methods: ['+ price(sku): long'], x: 100, y: 160 },
    { id: 'D', name: 'ClientDecorator', kind: 'abstract', fields: ['# inner: PriceClient'], x: 330, y: 160 },
    { id: 'L', name: 'LoggingClient', fields: ['- log'], x: 95, y: 285 },
    { id: 'T', name: 'RetryingClient', fields: ['- maxAttempts'], x: 335, y: 285 },
    { id: 'C', name: 'CachingClient', fields: ['- cache: Map'], x: 160, y: 390 }
  ],
  relations: [
    { from: 'R', to: 'I', type: 'implements' },
    { from: 'D', to: 'I', type: 'implements' },
    { from: 'D', to: 'I', type: 'aggregation', label: 'inner', via: 'vh', id: 'agg' },
    { from: 'L', to: 'D', type: 'inherits' }, { from: 'T', to: 'D', type: 'inherits' }, { from: 'C', to: 'D', type: 'inherits' }
  ],
  intro: 'Every box is a <code>PriceClient</code>. A decorator also <b>holds</b> a <code>PriceClient</code> (the diamond), so it can hold the real client or another decorator. That is why decorators stack. Tap a class.',
  roles: {
    I: { t: 'Component', d: '<code>PriceClient</code> is the one interface the caller knows. Both the real client and every decorator implement it, so a caller cannot tell how many layers it is talking to.', with: ['R', 'D'] },
    R: { t: 'Concrete component', d: '<code>RemotePriceClient</code> does the real work: it asks the remote price service. It knows nothing about logging, retries or caching.', with: ['I'] },
    D: { t: 'Decorator (base)', d: '<code>ClientDecorator</code> implements <code>PriceClient</code> and holds an <code>inner</code> <code>PriceClient</code>. The base class is optional; it saves each decorator from declaring the field. The key is the type of <code>inner</code>: the interface, not a concrete class.', with: ['I', 'L', 'T', 'C'] },
    L: { t: 'Concrete decorator', d: '<code>LoggingClient</code> calls <code>inner.price(sku)</code> and writes one log line with the result or the failure.', with: ['D'] },
    T: { t: 'Concrete decorator', d: '<code>RetryingClient</code> calls <code>inner.price(sku)</code> again after a timeout, up to <code>maxAttempts</code> times.', with: ['D'] },
    C: { t: 'Concrete decorator', d: '<code>CachingClient</code> answers from its map when it can and only calls <code>inner</code> on a miss. A failure is not stored.', with: ['D'] }
  }
});

/* ---------- decorator stack builder ---------- */
DSA.viz('p07-stack', function (body, k) {
  var ORDERS = {
    LRC: ['log', 'retry', 'cache'],
    RLC: ['retry', 'log', 'cache'],
    CLR: ['cache', 'log', 'retry']
  };
  var NAME = { caller: 'Caller', log: 'Logging', retry: 'Retry', cache: 'Cache', remote: 'Remote' };
  var JAVA = { log: 'new LoggingClient(', retry: 'new RetryingClient(', cache: 'new CachingClient(' };
  var on = { log: true, retry: true, cache: true }, order = 'LRC';
  var S;                                     // remote and cache state, kept across requests
  function fresh() { S = { failed: false, cache: null, remoteCalls: 0, log: [], requests: 0 }; }
  fresh();

  function chain() { return ORDERS[order].filter(function (l) { return on[l]; }); }

  /* run one request through the real layers, recording every message */
  function send() {
    var ids = ['caller'].concat(chain(), ['remote']), msgs = [];
    S.requests++;
    function call(i, from) {
      var me = ids[i], r;
      msgs.push({ from: from, to: me, text: 'price(tea)', note: callNote(me, from) });
      if (me === 'remote') {
        S.remoteCalls++;
        if (!S.failed) { S.failed = true; r = { ok: false }; } else r = { ok: true, v: 25000 };
      } else if (me === 'log') {
        r = call(i + 1, me);
        var line = r.ok ? 'price(tea) = 25000' : 'price(tea) failed: timeout';
        S.log.push(line);
        msgs.push({ from: me, to: me, kind: 'self', text: 'log', note: '<b>Logging</b> writes one line: <code>' + line + '</code>. It logs whatever comes back from the layer below it, ' + (r.ok ? 'here a price.' : 'here a failure.') });
      } else if (me === 'retry') {
        for (var a = 1; a <= 3; a++) {
          r = call(i + 1, me);
          if (r.ok) break;
          msgs.push({ from: me, to: me, kind: 'self', text: 'try again (' + (a + 1) + ')', note: '<b>Retry</b> caught the timeout from the layer below. A timeout is worth retrying, so it calls again: attempt ' + (a + 1) + ' of 3.' });
        }
      } else if (me === 'cache') {
        if (S.cache != null) {
          msgs.push({ from: me, to: me, kind: 'self', text: 'hit', note: '<b>Cache</b> already holds tea = 25000, so it answers at once. Nothing below this layer runs: no remote call' + (ids.indexOf('log') > i ? ', and no log line, because Logging is below the cache' : '') + '.' });
          r = { ok: true, v: S.cache };
        } else {
          msgs.push({ from: me, to: me, kind: 'self', text: 'miss', note: '<b>Cache</b> has no entry for tea yet, so it passes the call down.' });
          r = call(i + 1, me);
          if (r.ok) {
            S.cache = r.v;
            msgs.push({ from: me, to: me, kind: 'self', text: 'store', note: '<b>Cache</b> stores tea = 25000 for next time. It stores only successes; a timeout passing through is not cached.' });
          }
        }
      }
      msgs.push({ from: me, to: from, kind: 'return', text: r.ok ? '25000' : 'timeout', note: retNote(me, from, r) });
      return r;
    }
    var res = call(1, 'caller');
    return { ids: ids, msgs: msgs, res: res };
  }
  function callNote(me, from) {
    if (me === 'remote') return '<b>' + NAME[from] + '</b> calls the real <b>Remote</b> price service. ' + (S.failed ? 'This time it answers.' : 'The first call for a product times out (the network in this demo is flaky on purpose).');
    if (from === 'caller') return 'The caller holds one <code>PriceClient</code>. It does not know it is <b>' + NAME[me] + '</b>, the outermost layer.';
    return '<b>' + NAME[from] + '</b> passes the same call, <code>price(tea)</code>, to the object it wraps: <b>' + NAME[me] + '</b>.';
  }
  function retNote(me, from, r) {
    if (me === 'remote') return r.ok ? '<b>Remote</b> returns 25000 paise.' : '<b>Remote</b> fails with a timeout. The exception travels back up through the layers.';
    if (from === 'caller') return r.ok ? 'The caller gets 25000. It made one call, and cannot see what the layers did on the way.' : 'The timeout reaches the caller: no layer below caught it. Switch on Retry to absorb it.';
    return '<b>' + NAME[me] + '</b> returns ' + (r.ok ? '25000' : 'the timeout') + ' to <b>' + NAME[from] + '</b>.';
  }

  var tog = k.tools();
  tog.classList.add('p07-toggles');
  var tb = {};
  ['log', 'retry', 'cache'].forEach(function (l) {
    var b = k.h('button', { type: 'button', class: 'viz-btn on', text: NAME[l], onclick: function () { on[l] = !on[l]; b.classList.toggle('on', on[l]); fresh(); idle(); } });
    tb[l] = b; tog.appendChild(b);
  });
  k.explain('Logging / Retry / Cache', 'Switches a layer on (filled) or off. The stack is rebuilt and the remote and cache start fresh, so the next request times out once again. With Retry off, that timeout reaches the caller; with Cache off, every request goes to the remote.', tog);
  var seg = k.seg([['LRC', 'Log, Retry, Cache'], ['RLC', 'Retry, Log, Cache'], ['CLR', 'Cache, Log, Retry']], order, function (v) { order = v; fresh(); idle(); }, {
    name: 'Order',
    help: 'Picks the order of the layers, outermost first, and starts fresh. Send two or three requests in each order and compare the log: Logging outside Retry writes one line per request; inside Retry it writes one per attempt, failures included; below the Cache, cache hits are never logged.'
  });
  var sendBtn = k.button('Send price(tea)', function () { run(); }, 'primary', 'Sends one request through the current stack and plays it as a sequence diagram, one message per step. Send again to see the second request: with Cache on, it stops at the cache.');
  var resetBtn = k.button('Reset', function () { fresh(); idle(); });
  body.appendChild(tog);
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sendBtn, resetBtn));
  var javaBox = k.h('div', { class: 'p07-log' });
  var stage = k.stage(), seqHolder = k.h('div');
  stage.appendChild(seqHolder);
  body.appendChild(javaBox);
  body.appendChild(stage);
  var seq = null, frames = [];
  var player = k.player({
    frames: [{ i: -1, note: '' }],
    draw: function (f, i, all, say) {
      if (seq) seq.show(f.i);
      if (f.end) say(f.end);
    },
    interval: 1300
  });
  var vars = k.vars(), logBox = k.h('div', { class: 'p07-log' });
  body.appendChild(vars.el);
  body.appendChild(logBox);

  function code() {
    var c = chain(), open = c.map(function (l) { return JAVA[l]; }).join('') + 'remote' + c.map(function (l) { return l === 'log' ? ', log)' : l === 'retry' ? ', 3)' : ')'; }).reverse().join('');
    javaBox.innerHTML = '<b>The stack, in Java</b>PriceClient client = ' + k.esc(open) + ';';
  }
  function showVars() {
    vars.set({ requests: S.requests, 'remote calls': S.remoteCalls, 'log lines': S.log.length, 'cache entries': S.cache == null ? 0 : 1 });
    logBox.innerHTML = '<b>The log</b>' + (S.log.length ? S.log.map(function (l) { return k.esc(l); }).join('<br>') : '(empty)');
  }
  function drawSeq(ids, msgs) {
    seq = k.sequence({ actors: ids.map(function (id) { return { id: id, name: NAME[id] }; }), messages: msgs, label: 'one request through the stack' });
    seqHolder.textContent = '';
    seqHolder.appendChild(seq.el);
  }
  function idle() {
    code();
    var ids = ['caller'].concat(chain(), ['remote']);
    drawSeq(ids, []);
    showVars();
    player.set([{ i: -1, note: 'The stack is ready: ' + ids.map(function (x) { return '<b>' + NAME[x] + '</b>'; }).join(' → ') + '. Press <b>Send price(tea)</b>.' }]);
  }
  function summary(res) {
    var c = chain(), li = c.indexOf('log'), ri = c.indexOf('retry'), ci = c.indexOf('cache');
    var s = res.ok ? 'Done: the caller got 25000. ' : 'Done: the caller got a timeout. ';
    if (li >= 0 && ri >= 0) s += li < ri ? 'Logging sits outside Retry, so it writes one line per request and never sees the failed attempt. ' : 'Logging sits inside Retry, so it writes a line for every attempt, the failed one included. ';
    if (li >= 0 && ci >= 0 && ci < li) s += 'The cache sits outside Logging, so cache hits are not logged: the log undercounts real traffic. ';
    if (ci < 0) s += 'With no cache, every request reaches the remote. ';
    return s + 'Totals so far are in the chips.';
  }
  function run() {
    var r = send();
    drawSeq(r.ids, r.msgs);
    frames = r.msgs.map(function (m, i) { return { i: i, note: m.note }; });
    frames.push({ i: r.msgs.length - 1, end: summary(r.res) });
    showVars();
    player.set(frames);
    player.play();
  }
  idle();
  /* load the first request so the player has frames; the reader presses Play */
  (function () {
    var r = send();
    drawSeq(r.ids, r.msgs);
    frames = [{ i: -1, note: 'The first request is loaded: ' + r.ids.map(function (x) { return '<b>' + NAME[x] + '</b>'; }).join(' → ') + '. Press <b>Play</b> or step through it.' }]
      .concat(r.msgs.map(function (m, i) { return { i: i, note: m.note }; }));
    frames.push({ i: r.msgs.length - 1, end: summary(r.res) });
    showVars();
    player.set(frames);
  })();
});

/* ---------- proxy structure ---------- */
p07Uml('p07-uml-proxy', {
  label: 'proxy structure',
  classes: [
    { id: 'C', name: 'OrderController', methods: ['+ post(order)'], x: 105, y: 40 },
    { id: 'I', name: 'OrderService', kind: 'interface', methods: ['+ saveOrder(id)'], x: 335, y: 40 },
    { id: 'R', name: 'OrderServiceImpl', methods: ['+ saveOrder(id)'], x: 105, y: 185 },
    { id: 'P', name: 'TxProxy', fields: ['- target: OrderService'], methods: ['+ saveOrder(id)'], x: 335, y: 185 },
    { id: 'M', name: 'TxManager', methods: ['+ begin()', '+ commit()'], x: 335, y: 320 }
  ],
  relations: [
    { from: 'C', to: 'I', type: 'dependency' },
    { from: 'R', to: 'I', type: 'implements' }, { from: 'P', to: 'I', type: 'implements' },
    { from: 'P', to: 'R', type: 'association', directed: true, label: 'calls' },
    { from: 'P', to: 'M', type: 'dependency' }
  ],
  intro: 'The proxy and the real service implement the same interface. The controller is given the proxy, so every outside call passes through it first. Tap a class.',
  roles: {
    C: { t: 'Client', d: '<code>OrderController</code> holds an <code>OrderService</code>. In Spring it was injected; what it actually holds is the proxy.', with: ['I', 'P'] },
    I: { t: 'Subject', d: '<code>OrderService</code> is the shared interface. Because the proxy has the same type, the client needs no change when a proxy is put in front.', with: ['R', 'P'] },
    R: { t: 'Real subject', d: '<code>OrderServiceImpl</code> does the real work: it writes the order and the audit row. It has no transaction code at all.', with: ['I'] },
    P: { t: 'Proxy', d: '<code>TxProxy</code> decides what happens around the real call: it begins a transaction, calls <code>target.saveOrder(id)</code>, then commits, or rolls back if the call threw. Other proxies check a role, create the real object late, cache answers or send the call over the network.', with: ['R', 'M', 'I'] },
    M: { t: 'Helper used by the proxy', d: '<code>TxManager</code> opens and closes transactions. Only the proxy talks to it, which keeps transaction code out of every service class.', with: ['P'] }
  }
});

/* ---------- self-invocation ---------- */
DSA.viz('p07-selfcall', function (body, k) {
  var scen = 'outside', fails = false;
  var ACT = {
    outside: [{ id: 'c', name: 'Controller', short: 'Caller' }, { id: 'p', name: 'Proxy' }, { id: 'r', name: 'OrderServiceImpl', short: 'Impl' }, { id: 't', name: 'TxManager' }],
    inside: [{ id: 'c', name: 'Controller', short: 'Caller' }, { id: 'p', name: 'Proxy' }, { id: 'r', name: 'OrderServiceImpl', short: 'Impl' }, { id: 't', name: 'TxManager' }],
    fix: [{ id: 'c', name: 'Checkout' }, { id: 'p', name: 'Proxy' }, { id: 'r', name: 'OrderWriter' }, { id: 't', name: 'TxManager' }]
  };
  /* a tiny transaction manager, run step by step to record each frame */
  function build() {
    var tx = { open: false, buf: [], table: [] }, M = [], id = scen === 'inside' ? 'O-4' : 'O-1';
    function snap(m) { m.tx = tx.open ? 'open' : 'none'; m.rows = tx.table.slice(); m.buf = tx.buf.slice(); M.push(m); }
    function write(row) { if (tx.open) tx.buf.push(row); else tx.table.push(row); }
    var external = scen !== 'inside';
    var method = external ? 'saveOrder' : 'placeOrder';
    snap({ from: 'c', to: 'p', text: method + '("' + id + '")', note: scen === 'fix'
      ? '<code>CheckoutService</code> calls <code>saveOrder</code> on the <code>OrderWriter</code> it was given. The container injected the <b>proxy</b>, so the call enters the proxy.'
      : 'The controller calls <code>' + method + '</code>. It holds the <b>proxy</b> (the container injected it), so the call enters the proxy first.' });
    snap({ from: 'p', to: 'p', kind: 'self', text: external ? '@Transactional? yes' : '@Transactional? no', note: external
      ? 'The proxy looks at the real class\'s <code>saveOrder</code> and finds <code>@Transactional</code>.'
      : 'The proxy looks at <code>placeOrder</code>: no <code>@Transactional</code> on it. So the proxy forwards the call untouched.' });
    if (external) {
      snap({ from: 'p', to: 't', text: 'begin()', note: 'The proxy asks the transaction manager to begin. From now on, writes are held until commit.' });
      tx.open = true;
      snap({ from: 't', to: 'p', kind: 'return', text: 'tx open', note: 'A transaction is open.' });
      snap({ from: 'p', to: 'r', text: 'saveOrder("' + id + '")', note: 'Only now does the proxy call the real object.' });
    } else {
      snap({ from: 'p', to: 'r', text: 'placeOrder("' + id + '")', note: 'The proxy calls the real <code>placeOrder</code>. No transaction was started, because this method has no annotation.' });
      snap({ from: 'r', to: 'r', kind: 'self', text: 'this.saveOrder()', note: '<b>The pitfall.</b> <code>placeOrder</code> calls <code>saveOrder()</code>, which means <code>this.saveOrder()</code>. <code>this</code> is the real object, not the proxy, so the call never passes the proxy and its <code>@Transactional</code> is ignored.' });
    }
    write('order ' + id);
    snap({ from: 'r', to: 'r', kind: 'self', text: 'write order', note: tx.open ? 'The order row is written <b>inside</b> the transaction: held, not yet in the table.' : 'The order row is written with <b>no</b> transaction: it goes into the table at once.' });
    if (fails) {
      snap({ from: 'r', to: 'r', kind: 'self', text: 'write audit: fails', note: 'Writing the audit row throws <code>IllegalStateException("audit table is full")</code>.' });
      snap({ from: 'r', to: 'p', kind: 'return', text: 'exception', note: 'The exception leaves the real object and reaches the proxy.' });
      if (tx.open) {
        snap({ from: 'p', to: 't', text: 'rollback()', note: 'The proxy saw an exception inside its transaction, so it rolls back.' });
        tx.open = false; tx.buf = [];
        snap({ from: 't', to: 'p', kind: 'return', text: 'rows dropped', note: 'The held order row is thrown away. The table is exactly as it was: no half order.' });
      }
      snap({ from: 'p', to: 'c', kind: 'return', text: 'exception', note: tx.table.length
        ? '<b>Half an order is saved:</b> the table holds <code>order ' + id + '</code> with no audit row, because there was never a transaction to roll back. Tests that only check the happy path do not notice this.'
        : 'The caller gets the exception, and the table holds nothing from this order. That is what <code>@Transactional</code> promises.' });
    } else {
      write('audit ' + id);
      snap({ from: 'r', to: 'r', kind: 'self', text: 'write audit', note: tx.open ? 'The audit row is held in the same transaction.' : 'The audit row also goes straight in. It looks fine, but only because nothing failed.' });
      snap({ from: 'r', to: 'p', kind: 'return', text: 'done', note: 'The real method returns to the proxy.' });
      if (tx.open) {
        snap({ from: 'p', to: 't', text: 'commit()', note: 'No exception, so the proxy commits.' });
        tx.open = false; tx.table = tx.table.concat(tx.buf); tx.buf = [];
        snap({ from: 't', to: 'p', kind: 'return', text: 'rows saved', note: 'Both rows reach the table together.' });
      }
      snap({ from: 'p', to: 'c', kind: 'return', text: 'done', note: external ? 'Done, inside one transaction.' : 'Done, but no transaction ever ran. Switch on <b>Audit write fails</b> to see the damage.' });
    }
    return M;
  }
  var holder = k.h('div'), vars = k.vars(), seq;
  var player;
  function rebuild() {
    var M = build();
    seq = k.sequence({ actors: ACT[scen], messages: M, label: 'transaction proxy sequence' });
    holder.textContent = '';
    holder.appendChild(seq.el);
    player.set([{ i: -1, intro: true }].concat(M.map(function (m, i) { return { i: i, m: m }; })));
  }
  body.appendChild(k.tools(k.seg([['outside', 'Call from outside'], ['inside', 'Call on this'], ['fix', 'Fix: another bean']], scen, function (v) { scen = v; rebuild(); }, {
    name: 'Who calls saveOrder',
    help: '<b>Call from outside</b>: another bean calls <code>saveOrder</code> through the proxy. <b>Call on this</b>: the outside call is <code>placeOrder</code>, which calls <code>saveOrder</code> on itself. <b>Fix</b>: <code>saveOrder</code> lives in another bean, reached through that bean\'s proxy. Watch whether <code>begin()</code> ever happens.'
  }), k.seg([['ok', 'Audit write works'], ['fail', 'Audit write fails']], 'ok', function (v) { fails = v === 'fail'; rebuild(); }, {
    name: 'Audit write works / fails',
    help: 'Makes the second write throw. With a transaction, the first row is rolled back and the table is unchanged. Without one, the order row stays in the table alone: the bug that self-invocation causes.'
  })));
  body.appendChild(k.stage(holder));
  player = k.player({
    frames: [{ i: -1, intro: true }],
    draw: function (f, i, all, say) {
      if (!seq) return;
      seq.show(f.i);
      if (f.intro) { say('The proxy stands between callers and <code>' + (scen === 'fix' ? 'OrderWriter' : 'OrderServiceImpl') + '</code>. Press Play, or step, to follow one call.'); vars.set({ transaction: 'none', 'rows in the table': '(none)' }); return; }
      var m = f.m;
      vars.set({ transaction: m.tx === 'open' ? 'open' + (m.buf.length ? ', holding ' + m.buf.length + ' row' + (m.buf.length > 1 ? 's' : '') : '') : 'none', 'rows in the table': m.rows.length ? m.rows.join(', ') : '(none)' });
      say(m.note);
    },
    interval: 1500
  });
  body.appendChild(vars.el);
  rebuild();
});

/* ---------- adapter, decorator, proxy, facade: same shape, different intent ---------- */
DSA.viz('p07-shapes', function (body, k) {
  var P = {
    adapter: {
      classes: [
        { id: 'C', name: 'Checkout', x: 95, y: 40 },
        { id: 'I', name: 'PaymentGateway', kind: 'interface', x: 320, y: 40 },
        { id: 'W', name: 'AcmePayAdapter', x: 210, y: 165 },
        { id: 'X', name: 'AcmePaySdk', x: 345, y: 290 }
      ],
      relations: [{ from: 'C', to: 'I', type: 'dependency' }, { from: 'W', to: 'I', type: 'implements' }, { from: 'W', to: 'X', type: 'association', directed: true, label: 'translates' }],
      states: { W: 'active', X: 'compare' },
      vars: { 'client sees': 'a different interface', 'wraps': '1 object', 'stacks?': 'rarely' },
      code: 'PaymentGateway g =\n    new AcmePayAdapter(acmeSdk);\ng.pay("O-1", 49_900);\n// pay() -> createCharge(map)',
      note: '<b>Adapter: change the shape.</b> The wrapped object (amber) has a <em>different</em> interface from the one the client uses. The adapter translates names, units and errors. It adds no new behaviour.'
    },
    decorator: {
      classes: [
        { id: 'C', name: 'PriceService', x: 95, y: 40 },
        { id: 'I', name: 'PriceClient', kind: 'interface', x: 320, y: 40 },
        { id: 'W', name: 'CachingClient', x: 210, y: 165 },
        { id: 'X', name: 'RemotePriceClient', x: 345, y: 290 }
      ],
      relations: [{ from: 'C', to: 'I', type: 'dependency' }, { from: 'W', to: 'I', type: 'implements' }, { from: 'X', to: 'I', type: 'implements', via: 'vh' }, { from: 'W', to: 'X', type: 'association', directed: true, label: 'inner' }],
      states: { W: 'active', X: 'done' },
      vars: { 'client sees': 'the same interface', 'wraps': '1 object, often another decorator', 'stacks?': 'yes, that is the point' },
      code: 'PriceClient c = new LoggingClient(\n    new CachingClient(remote), log);\nc.price("tea");\n// each layer adds one behaviour',
      note: '<b>Decorator: add behaviour.</b> Wrapper and wrapped (green) share one interface, and the wrapper accepts <em>any</em> object of that interface, so layers stack in any order. The caller usually builds the stack itself.'
    },
    proxy: {
      classes: [
        { id: 'C', name: 'OrderController', x: 95, y: 40 },
        { id: 'I', name: 'OrderService', kind: 'interface', x: 320, y: 40 },
        { id: 'W', name: 'TxProxy', x: 210, y: 165 },
        { id: 'X', name: 'OrderServiceImpl', x: 345, y: 290 }
      ],
      relations: [{ from: 'C', to: 'I', type: 'dependency' }, { from: 'W', to: 'I', type: 'implements' }, { from: 'X', to: 'I', type: 'implements', via: 'vh' }, { from: 'W', to: 'X', type: 'association', directed: true, label: 'controls' }],
      states: { W: 'active', X: 'done' },
      vars: { 'client sees': 'the same interface', 'wraps': '1 particular object', 'stacks?': 'not the aim' },
      code: 'OrderService s = txProxy(realService);\ns.saveOrder("O-1");\n// begin, real call, commit',
      note: '<b>Proxy: control access.</b> The shape is the decorator\'s, but the intent differs: the proxy stands in for one particular object and decides whether, when and how the call reaches it. Often a framework or factory creates it, and the client never knows.'
    },
    facade: {
      classes: [
        { id: 'C', name: 'WebController', x: 95, y: 40 },
        { id: 'W', name: 'CheckoutFacade', x: 320, y: 40 },
        { id: 'A', name: 'Inventory', x: 75, y: 190 },
        { id: 'B', name: 'Payments', x: 220, y: 190 },
        { id: 'D', name: 'Shipping', x: 365, y: 190 }
      ],
      relations: [{ from: 'C', to: 'W', type: 'dependency' }, { from: 'W', to: 'A', type: 'dependency' }, { from: 'W', to: 'B', type: 'dependency' }, { from: 'W', to: 'D', type: 'dependency' }],
      states: { W: 'active', A: 'compare', B: 'compare', D: 'compare' },
      vars: { 'client sees': 'one new, simpler interface', 'wraps': 'many objects', 'stacks?': 'no' },
      code: 'checkout.placeOrder(id, sku, qty,\n    card, address);\n// reserve, charge, label, notify',
      note: '<b>Facade: simplify.</b> It wraps a whole group of classes (amber), not one object, and offers a new, smaller interface that runs their steps in the right order. Unlike an adapter, nobody expected a particular interface before it existed.'
    }
  };
  var which = 'adapter', holder = k.h('div'), codeBox = k.h('div'), vars = k.vars(), note = p07Note(k);
  function show() {
    var p = P[which];
    var cd = k.classDiagram({ label: which + ' shape', classes: p.classes, relations: p.relations, maxBox: 190 });
    cd.set(p.states);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    codeBox.textContent = '';
    codeBox.appendChild(k.code(p.code).el);
    vars.set(p.vars);
    note.say(p.note);
  }
  body.appendChild(k.tools(k.seg([['adapter', 'Adapter'], ['decorator', 'Decorator'], ['proxy', 'Proxy'], ['facade', 'Facade']], which, function (v) { which = v; show(); }, {
    name: 'Pattern',
    help: 'Shows one pattern on the same layout: client at top left, the type it uses at top right, the wrapper in the middle (purple). Compare the boxes the wrapper points at: a different interface (adapter), the same interface (decorator and proxy), or many classes (facade). The chips sum up the difference.'
  })));
  body.appendChild(holder);
  body.appendChild(k.legend([['active', 'the wrapper'], ['done', 'same interface as the wrapper'], ['compare', 'a different interface']]));
  body.appendChild(vars.el);
  body.appendChild(codeBox);
  body.appendChild(note);
  show();
});

/* ---------- composite structure ---------- */
p07Uml('p07-uml-composite', {
  label: 'composite structure',
  classes: [
    { id: 'U', name: 'DiskUsage', methods: ['+ report(node)'], x: 95, y: 40 },
    { id: 'I', name: 'FsNode', kind: 'interface', methods: ['+ name()', '+ size(): long'], x: 320, y: 40 },
    { id: 'F', name: 'FileNode', kind: 'record', fields: ['- bytes: long'], methods: ['+ size()'], x: 95, y: 200 },
    { id: 'D', name: 'Folder', fields: ['- children: List'], methods: ['+ add(node)', '+ size()'], x: 320, y: 200 }
  ],
  relations: [
    { from: 'U', to: 'I', type: 'dependency' },
    { from: 'F', to: 'I', type: 'implements' },
    { from: 'D', to: 'I', type: 'implements', via: 'vh' },
    { from: 'D', to: 'I', type: 'aggregation', label: 'children', toMult: '0..*', via: 'hv', id: 'agg' }
  ],
  intro: 'A <code>Folder</code> <b>is</b> an <code>FsNode</code> (the triangle) and <b>holds</b> <code>FsNode</code>s (the diamond). Because the children are typed as the interface, a folder can hold files and folders alike, at any depth. Tap a class.',
  roles: {
    U: { t: 'Client', d: '<code>DiskUsage</code> calls <code>size()</code> on whatever node it is given: one file or the root of a whole drive. It has no <code>if</code> for "is this a folder?".', with: ['I'] },
    I: { t: 'Component', d: '<code>FsNode</code> is the one interface for a single item and a group. Operations that make sense for both (<code>size()</code>, <code>name()</code>) live here.', with: ['F', 'D', 'U'] },
    F: { t: 'Leaf', d: '<code>FileNode</code> has no children. Its <code>size()</code> returns its own bytes; the recursion stops here.', with: ['I'] },
    D: { t: 'Composite', d: '<code>Folder</code> keeps a list of <code>FsNode</code> children and answers <code>size()</code> by adding up its children\'s <code>size()</code>. A child that is a folder does the same, so the call runs down the tree and the sums come back up.', with: ['I', 'F'] }
  }
});

/* ---------- composite tree builder ---------- */
DSA.viz('p07-tree', function (body, k) {
  var FILES = [['c.txt', 4], ['d.png', 9], ['e.md', 2], ['f.pdf', 6], ['g.csv', 1], ['h.zip', 8], ['i.log', 3]];
  var DIRS = ['docs', 'music', 'old', 'tmp', 'misc'];
  var root, byId, nid, nf, nd, sel, MAX = 14;
  function reset() {
    nid = 0; nf = 0; nd = 0; byId = {};
    root = mk('home', 'dir');
    add(root, mk('notes.txt', 'file', 3));
    var ph = mk('photos', 'dir'); add(root, ph);
    add(ph, mk('a.jpg', 'file', 5)); add(ph, mk('b.jpg', 'file', 7));
    add(root, mk('empty', 'dir'));
    sel = root.id;
  }
  function mk(name, kind, size) { var n = { id: 'n' + (nid++), name: name, kind: kind, size: size || 0, kids: [], parent: null }; byId[n.id] = n; return n; }
  function add(p, c) { c.parent = p; p.kids.push(c); }
  function count() { return Object.keys(byId).length; }
  function depth(n) { var d = 0; while (n.parent) { d++; n = n.parent; } return d; }
  function rows() { var out = []; (function walk(n, d) { out.push({ n: n, d: d }); n.kids.forEach(function (c) { walk(c, d + 1); }); })(root, 0); return out; }

  function frames() {
    var F = [], done = {}, calls = 0, start = byId[sel];
    function rec(n, stack) {
      calls++;
      var st = stack.concat([n.id]);
      F.push({ act: n.id, stack: st, done: Object.assign({}, done), calls: calls, note: '<code>size()</code> is called on <b>' + n.name + (n.kind === 'dir' ? '/' : '') + '</b>' + (stack.length ? ', by its parent folder' : ', the node you selected') + '. Calls waiting for an answer: ' + st.length + '.' });
      var v;
      if (n.kind === 'file') v = n.size;
      else { v = 0; n.kids.forEach(function (c) { v += rec(c, st); }); }
      done[n.id] = v;
      var how = n.kind === 'file'
        ? '<b>' + n.name + '</b> is a file (a leaf): it returns its own size, <b>' + v + '</b>.'
        : n.kids.length
          ? '<b>' + n.name + '/</b> adds its children\'s answers: ' + n.kids.map(function (c) { return done[c.id]; }).join(' + ') + ' = <b>' + v + '</b>, and returns it.'
          : '<b>' + n.name + '/</b> has no children, so it returns <b>0</b>.';
      F.push({ act: n.id, ret: true, stack: stack, done: Object.assign({}, done), calls: calls, note: how });
      return v;
    }
    var total = rec(start, []);
    F.push({ act: null, stack: [], done: Object.assign({}, done), calls: calls, end: true, note: '<code>size()</code> on <b>' + start.name + '/</b> returned <b>' + total + '</b>, after ' + calls + ' calls of <code>size()</code>: one per node under it. The caller made one call and never asked whether a node was a file or a folder.' });
    return F;
  }

  var svgBox = k.h('div'), vars = k.vars(), player;
  function draw(f) {
    var s = k.s, R = rows(), H = 34, svg = s('svg', { viewBox: '0 0 440 ' + (R.length * H + 8), role: 'img', 'aria-label': 'folder tree with sizes' });
    R.forEach(function (r, i) {
      var n = r.n, y = 4 + i * H, x0 = 6 + r.d * 22;
      var state = null;
      if (f) {
        if (f.act === n.id) state = f.ret ? 'done' : 'active';
        else if (f.stack.indexOf(n.id) >= 0) state = 'frontier';
        else if (n.id in f.done) state = 'done';
      }
      var g = s('g', { class: 'p07-row' + (state ? ' s-' + state : '') + (n.id === sel ? ' sel' : '') });
      g.appendChild(s('rect', { class: 'bg', x: x0, y: y, width: 434 - x0, height: H - 5, rx: 6 }));
      if (n.kind === 'dir') g.appendChild(s('path', { class: 'p07-ico dir', d: 'M' + (x0 + 8) + ',' + (y + 9) + ' h6 l2,2 h8 v11 h-16 z' }));
      else g.appendChild(s('path', { class: 'p07-ico', d: 'M' + (x0 + 9) + ',' + (y + 7) + ' h9 l4,4 v14 h-13 z' }));
      g.appendChild(s('text', { x: x0 + 30, y: y + (H - 5) / 2, text: n.name + (n.kind === 'dir' ? '/' : '') }));
      var known = f && (n.id in f.done);
      var label = n.kind === 'file' ? String(n.size) : known ? String(f.done[n.id]) : '?';
      g.appendChild(s('text', { class: 'sz' + (n.kind === 'dir' && !known ? ' q' : ''), x: 426, y: y + (H - 5) / 2, text: label }));
      g.addEventListener('click', function () { sel = n.kind === 'dir' ? n.id : n.parent.id; refresh(); });
      svg.appendChild(g);
    });
    svgBox.textContent = '';
    svgBox.appendChild(svg);
  }
  function refresh() {
    var fs = frames();
    player.set(fs);
  }
  var addF = k.button('Add file', function () {
    if (count() >= MAX) return;
    var p = byId[sel], f = FILES[nf % FILES.length]; nf++;
    add(p, mk(f[0], 'file', f[1])); refresh();
  }, null, 'Adds a file to the selected folder (dashed outline), with the size shown on its right. The size() run below restarts from the selected folder, so you can see the new file\'s size reach every folder above it.');
  var addD = k.button('Add folder', function () {
    if (count() >= MAX) return;
    var p = byId[sel];
    if (depth(p) >= 3) return;
    var d = mk(DIRS[nd % DIRS.length] + (nd >= DIRS.length ? nd : ''), 'dir'); nd++;
    add(p, d); sel = d.id; refresh();
  }, null, 'Adds an empty folder inside the selected one and selects it, so the next file goes into it. An empty folder answers size() with 0. The tree stops at ' + MAX + ' nodes and 4 levels so it fits a phone.');
  var rs = k.button('Reset', function () { reset(); refresh(); });
  k.explain('Tap a row', 'Selects that folder (tapping a file selects its folder). New files and folders go there, and size() is called on it: try a sub-folder, then the root, and compare the number of calls.');
  body.appendChild(k.tools(addF, addD, rs));
  body.appendChild(k.stage(svgBox));
  body.appendChild(k.legend([['active', 'size() running'], ['frontier', 'waiting for its children'], ['done', 'answered']]));
  player = k.player({
    frames: [],
    draw: function (f) {
      draw(f);
      vars.set({ 'size() on': byId[sel].name + '/', 'calls so far': f.calls, 'waiting calls': f.stack.length, nodes: count() + ' / ' + MAX });
    },
    interval: 900
  });
  body.appendChild(vars.el);
  reset(); refresh();
});

/* ---------- facade structure ---------- */
p07Uml('p07-uml-facade', {
  label: 'facade structure',
  classes: [
    { id: 'W', name: 'WebController', x: 95, y: 35 },
    { id: 'M', name: 'MobileController', x: 335, y: 35 },
    { id: 'F', name: 'CheckoutFacade', methods: ['+ placeOrder(...)'], x: 215, y: 140 },
    { id: 'I', name: 'Inventory', methods: ['+ reserve()'], x: 60, y: 275 },
    { id: 'P', name: 'Payments', methods: ['+ charge()'], x: 170, y: 275 },
    { id: 'S', name: 'Shipping', methods: ['+ label()'], x: 280, y: 275 },
    { id: 'N', name: 'Notifier', methods: ['+ send()'], x: 385, y: 275 }
  ],
  relations: [
    { from: 'W', to: 'F', type: 'dependency' }, { from: 'M', to: 'F', type: 'dependency' },
    { from: 'F', to: 'I', type: 'dependency' }, { from: 'F', to: 'P', type: 'dependency' },
    { from: 'F', to: 'S', type: 'dependency' }, { from: 'F', to: 'N', type: 'dependency' }
  ],
  intro: 'Two callers, one entry point. Only the facade knows the order of the four steps and the clean-up when one fails. Tap a class.',
  roles: {
    W: { t: 'Client', d: '<code>WebController</code> makes one call, <code>placeOrder(...)</code>. It no longer reserves, charges, labels and notifies by itself.', with: ['F'] },
    M: { t: 'Client', d: '<code>MobileController</code> makes the same call. Before the facade, its own copy of the steps forgot to release stock when a card was declined.', with: ['F'] },
    F: { t: 'Facade', d: '<code>CheckoutFacade</code> runs the steps in order: reserve stock, charge, create a label, notify; and releases the stock if the charge fails. It adds no new ability: everything it does, the four classes could already do.', with: ['I', 'P', 'S', 'N'] },
    I: { t: 'Subsystem class', d: '<code>Inventory</code> is unchanged and still public. A warehouse restock job keeps calling it directly; a facade is a shortcut, not a wall.', with: ['F'] },
    P: { t: 'Subsystem class', d: '<code>Payments</code> charges a card and throws when it is declined.', with: ['F'] },
    S: { t: 'Subsystem class', d: '<code>Shipping</code> creates a shipping label.', with: ['F'] },
    N: { t: 'Subsystem class', d: '<code>Notifier</code> sends the "order placed" message.', with: ['F'] }
  }
});

/* ---------- flyweight structure ---------- */
p07Uml('p07-uml-flyweight', {
  label: 'flyweight structure',
  classes: [
    { id: 'Fo', name: 'Forest', fields: ['- trees: List<Tree>'], methods: ['+ plant(x, y, sp)'], x: 105, y: 40 },
    { id: 'F', name: 'TreeTypes', fields: ['- cache: Map'], methods: ['+ of(species, colour)'], x: 335, y: 40 },
    { id: 'T', name: 'Tree', kind: 'record', fields: ['- x, y: int', '- type: TreeType'], x: 105, y: 200 },
    { id: 'G', name: 'TreeType', kind: 'record', fields: ['- species, colour', '- texture: byte[]'], methods: ['+ draw(x, y)'], x: 335, y: 200 }
  ],
  relations: [
    { from: 'Fo', to: 'T', type: 'composition', toMult: '*' },
    { from: 'Fo', to: 'F', type: 'dependency', label: 'asks' },
    { from: 'F', to: 'G', type: 'aggregation', label: 'caches', toMult: '1 per species' },
    { from: 'T', to: 'G', type: 'association', directed: true, label: 'shares', fromMult: '*', toMult: '1' }
  ],
  intro: 'Many <code>Tree</code>s point at few <code>TreeType</code>s (the "* to 1" arrow). The heavy, unchanging data lives once in <code>TreeType</code>; each <code>Tree</code> keeps only its position. Tap a class.',
  roles: {
    Fo: { t: 'Client', d: '<code>Forest</code> plants trees. For each one it asks the factory for the species\' <code>TreeType</code> and stores a small <code>Tree</code> with the position.', with: ['T', 'F'] },
    F: { t: 'Flyweight factory', d: '<code>TreeTypes.of(species, colour)</code> returns the cached object if it exists and creates it only the first time. Without this, callers would make a new one each time and nothing would be shared.', with: ['G'] },
    G: { t: 'Flyweight', d: '<code>TreeType</code> holds the <b>intrinsic</b> state: the same for every oak (name, colour, the 4 KB texture). It must be immutable, because thousands of trees share it. <code>draw(x, y)</code> takes the position as a parameter instead of storing it.', with: ['F', 'T'] },
    T: { t: 'Context (extrinsic state)', d: '<code>Tree</code> keeps what differs per tree: <code>x</code> and <code>y</code>, plus a reference to its shared type. With 10,000 trees and 3 species, the code file counts 3 <code>TreeType</code> objects.', with: ['G'] }
  }
});

/* ---------- flyweight memory picture ---------- */
DSA.viz('p07-flyweight', function (body, k) {
  var SP = [['oak', 'done'], ['pine', 'compare'], ['birch', 'frontier'], ['palm', 'path']];
  var shared = false, N = 12, S = 3;
  var svgBox = k.h('div'), vars = k.vars(), note = p07Note(k);
  function draw() {
    var s = k.s, svg, cols, cw, ch = 46, i;
    if (!shared) {
      cols = 5; cw = 86;
      var rowsN = Math.ceil(N / cols);
      svg = s('svg', { viewBox: '0 0 440 ' + (rowsN * (ch + 8) + 26), role: 'img', 'aria-label': 'each tree holds its own texture' });
      svg.appendChild(s('text', { class: 'p07-hd', x: 4, y: 10, text: N + ' trees, each with its own copy of the species data' }));
      for (i = 0; i < N; i++) {
        var sp = SP[i % S], x = 4 + (i % cols) * (cw + 1), y = 24 + Math.floor(i / cols) * (ch + 8);
        var g = s('g', { class: 'p07-box s-' + sp[1] });
        g.appendChild(s('rect', { x: x, y: y, width: cw - 4, height: ch, rx: 6 }));
        g.appendChild(s('rect', { class: 'p07-tex', x: x + 5, y: y + 5, width: 22, height: ch - 10, rx: 3 }));
        g.appendChild(s('text', { x: x + 31 + (cw - 40) / 2 - 4, y: y + 15, text: sp[0] }));
        g.appendChild(s('text', { class: 'm', x: x + 31 + (cw - 40) / 2 - 4, y: y + 32, text: (i % 10) + ',' + Math.floor(i / 10) }));
        svg.appendChild(g);
      }
    } else {
      cols = 4; cw = 62;
      var rows2 = Math.ceil(N / cols), boxH = 56, gap = 10;
      var leftH = rows2 * (ch - 8 + 8), rightH = S * (boxH + gap);
      var H = Math.max(leftH, rightH) + 26;
      svg = s('svg', { viewBox: '0 0 440 ' + H, role: 'img', 'aria-label': 'trees share one TreeType per species' });
      svg.appendChild(s('text', { class: 'p07-hd', x: 4, y: 10, text: N + ' trees' }));
      svg.appendChild(s('text', { class: 'p07-hd', x: 302, y: 10, text: S + ' shared TreeTypes' }));
      var tb = [];
      for (var j = 0; j < S; j++) {
        var by = 24 + j * (boxH + gap) + (H - 26 - rightH) / 2;
        tb.push(by + boxH / 2);
        var tg = s('g', { class: 'p07-box s-' + SP[j][1] });
        tg.appendChild(s('rect', { x: 300, y: by, width: 136, height: boxH, rx: 7 }));
        tg.appendChild(s('rect', { class: 'p07-tex', x: 306, y: by + 6, width: 30, height: boxH - 12, rx: 3 }));
        tg.appendChild(s('text', { x: 386, y: by + 18, text: SP[j][0] }));
        tg.appendChild(s('text', { class: 'm', x: 386, y: by + 37, text: '4 KB' }));
        svg.appendChild(tg);
      }
      for (i = 0; i < N; i++) {
        var k2 = i % S, x2 = 4 + (i % cols) * (cw + 2), y2 = 24 + Math.floor(i / cols) * (ch);
        svg.insertBefore(s('path', { class: 'p07-link s-' + SP[k2][1], d: 'M' + (x2 + cw - 4) + ',' + (y2 + 19) + ' C' + (x2 + cw + 40) + ',' + (y2 + 19) + ' 250,' + tb[k2] + ' 300,' + tb[k2] }), svg.firstChild);
        var g2 = s('g', { class: 'p07-box s-' + SP[k2][1] });
        g2.appendChild(s('rect', { x: x2, y: y2, width: cw - 4, height: ch - 8, rx: 6 }));
        g2.appendChild(s('text', { class: 'm', x: x2 + (cw - 4) / 2, y: y2 + 19, text: (i % 10) + ',' + Math.floor(i / 10) }));
        svg.appendChild(g2);
      }
    }
    svgBox.textContent = '';
    svgBox.appendChild(svg);
    var copies = shared ? S : N;
    vars.set({ 'texture copies': copies, 'texture bytes': (copies * 4) + ' KB', 'at 10,000 trees': shared ? (S * 4) + ' KB' : 'about 40 MB' });
    note.say(shared
      ? 'Each tree keeps only its position (<b>extrinsic</b> state) and a reference. The species data (<b>intrinsic</b> state) exists once per species, made by the factory <code>TreeTypes.of(...)</code>. Add trees: the right side does not grow. Add a species: one more box.'
      : 'Every tree carries its own name, colour and 4 KB texture, though all oaks are the same. Memory grows by 4 KB with every tree. Switch to <b>Shared TreeType</b>.');
  }
  body.appendChild(k.tools(k.seg([['copy', 'Copy per tree'], ['shared', 'Shared TreeType']], 'copy', function (v) { shared = v === 'shared'; draw(); }, {
    name: 'Copy per tree / Shared TreeType',
    help: 'Switches between every tree holding its own species data and every tree pointing at one shared <code>TreeType</code> per species. Watch the texture count: it follows the number of trees in the first picture and the number of species in the second.'
  })));
  body.appendChild(k.tools(
    k.slider({ label: 'Trees', min: 4, max: 20, value: N, on: function (v) { N = v; draw(); }, help: 'How many trees the picture shows. With copies, every tree adds a 4 KB texture; with sharing, a tree adds only its position and one reference.' }),
    k.slider({ label: 'Species', min: 1, max: 4, value: S, on: function (v) { S = v; draw(); }, help: 'How many different kinds of tree there are. With sharing, this alone decides how many textures exist.' })
  ));
  body.appendChild(k.stage(svgBox));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ---------- bridge structure ---------- */
p07Uml('p07-uml-bridge', {
  label: 'bridge structure',
  classes: [
    { id: 'N', name: 'Notification', kind: 'abstract', fields: ['# channel: Channel'], methods: ['+ send(to)', '# compose()'], x: 110, y: 45 },
    { id: 'C', name: 'Channel', kind: 'interface', methods: ['+ deliver(to, text)'], x: 335, y: 45 },
    { id: 'A', name: 'Alert', methods: ['# compose()'], x: 55, y: 180 },
    { id: 'P', name: 'Promo', methods: ['# compose()'], x: 165, y: 290 },
    { id: 'E', name: 'EmailChannel', methods: ['+ deliver()'], x: 275, y: 180 },
    { id: 'S', name: 'SmsChannel', methods: ['+ deliver()'], x: 380, y: 290 }
  ],
  relations: [
    { from: 'N', to: 'C', type: 'aggregation', label: 'bridge', directed: true },
    { from: 'A', to: 'N', type: 'inherits' }, { from: 'P', to: 'N', type: 'inherits' },
    { from: 'E', to: 'C', type: 'implements' }, { from: 'S', to: 'C', type: 'implements' }
  ],
  intro: 'Two small hierarchies side by side: <b>what</b> to say on the left, <b>how</b> to deliver it on the right, joined by one reference: the bridge. (<code>Reminder</code> and <code>PushChannel</code> are left out of the picture; they sit next to their siblings.) Tap a class.',
  roles: {
    N: { t: 'Abstraction', d: '<code>Notification</code> holds a <code>Channel</code> and owns <code>send(to)</code>: <code>channel.deliver(to, compose())</code>. It never knows which channel it has.', with: ['C', 'A', 'P'] },
    A: { t: 'Refined abstraction', d: '<code>Alert</code> decides only the words: <code>"[ALERT] " + what</code>. It works with every channel, today\'s and tomorrow\'s.', with: ['N'] },
    P: { t: 'Refined abstraction', d: '<code>Promo</code> builds a long offer text. It does not shorten it for SMS: that rule belongs to the SMS channel.', with: ['N'] },
    C: { t: 'Implementor', d: '<code>Channel</code> is the "how" side: one method, <code>deliver(to, text)</code>. Adding Slack is one new class that implements it.', with: ['N', 'E', 'S'] },
    E: { t: 'Concrete implementor', d: '<code>EmailChannel</code> sends the text as an email.', with: ['C'] },
    S: { t: 'Concrete implementor', d: '<code>SmsChannel</code> cuts text longer than its limit and adds "...". The rule lives in one class instead of one copy per notification type.', with: ['C'] }
  }
});

/* ---------- bridge vs subclass explosion ---------- */
DSA.viz('p07-bridge', function (body, k) {
  var TYPES = ['Alert', 'Remind', 'Promo', 'Receipt', 'Otp'], CH = ['Email', 'Sms', 'Push', 'Slack', 'Voice'];
  var nT = 3, nC = 3, last = null;
  var svgBox = k.h('div'), vars = k.vars(), note = p07Note(k);
  function draw() {
    var s = k.s, left = 64, cw = (436 - left) / nC, rh = 40, top = 22;
    var gridH = top + 22 + nT * rh;
    var bTop = gridH + 30, colH = Math.max(nT, nC) * 34 + 40;
    var svg = s('svg', { viewBox: '0 0 440 ' + (bTop + colH + 6), role: 'img', 'aria-label': 'classes needed: one per pair vs a bridge' });
    svg.appendChild(s('text', { class: 'p07-hd', x: 4, y: 10, text: 'Subclass per pair: ' + nT + ' × ' + nC + ' = ' + (nT * nC) + ' classes' }));
    var c, t, g;
    for (c = 0; c < nC; c++) svg.appendChild(s('text', { class: 'p07-hd', x: left + c * cw + cw / 2 - 18, y: top + 10, text: CH[c] }));
    for (t = 0; t < nT; t++) {
      svg.appendChild(s('text', { class: 'p07-hd', x: 4, y: top + 22 + t * rh + rh / 2, text: TYPES[t] }));
      for (c = 0; c < nC; c++) {
        var isNew = last && ((last === 'T' && t === nT - 1) || (last === 'C' && c === nC - 1));
        g = s('g', { class: 'p07-box' + (isNew ? ' s-done' : '') });
        var x = left + c * cw + 2, y = top + 22 + t * rh + 2;
        g.appendChild(s('rect', { x: x, y: y, width: cw - 4, height: rh - 6, rx: 5 }));
        g.appendChild(s('text', { x: x + (cw - 4) / 2, y: y + (rh - 6) / 2, text: TYPES[t].slice(0, 2) + CH[c].slice(0, 2) }));
        svg.appendChild(g);
      }
    }
    svg.appendChild(s('text', { class: 'p07-hd', x: 4, y: bTop - 8, text: 'Bridge: ' + nT + ' + ' + nC + ' = ' + (nT + nC) + ' classes (plus 2 base types)' }));
    function col(names, n, x, head, isLast, kind) {
      var gH = s('g', { class: 'p07-box s-active' });
      gH.appendChild(s('rect', { x: x, y: bTop, width: 150, height: 28, rx: 6 }));
      gH.appendChild(s('text', { x: x + 75, y: bTop + 14, text: head }));
      svg.appendChild(gH);
      for (var i = 0; i < n; i++) {
        var gg = s('g', { class: 'p07-box' + (isLast && i === n - 1 ? ' s-done' : '') });
        gg.appendChild(s('rect', { x: x + 20, y: bTop + 36 + i * 34, width: 130, height: 28, rx: 6 }));
        gg.appendChild(s('text', { x: x + 85, y: bTop + 50 + i * 34, text: names[i] + kind }));
        svg.appendChild(gg);
        svg.appendChild(s('path', { class: 'p07-guide', d: 'M' + (x + 8) + ',' + (bTop + 28) + ' V' + (bTop + 50 + i * 34) + ' H' + (x + 20) }));
      }
    }
    col(TYPES, nT, 8, 'Notification', last === 'T', '');
    col(CH, nC, 278, 'Channel', last === 'C', '');
    svg.appendChild(s('path', { class: 'p07-bridge-line', d: 'M158,' + (bTop + 14) + ' H278' }));
    svg.appendChild(s('text', { class: 'p07-hd', x: 192, y: bTop + 30, text: 'bridge' }));
    svgBox.textContent = '';
    svgBox.appendChild(svg);
    var cost = last === 'T' ? [nC, 1] : last === 'C' ? [nT, 1] : null;
    vars.set({ 'subclass per pair': nT * nC, bridge: nT + nC, 'last change cost': cost ? cost[0] + ' vs ' + cost[1] + ' new class' + (cost[0] > 1 ? 'es' : '') : '-' });
    note.say(cost
      ? 'You added a ' + (last === 'T' ? 'notification type' : 'channel') + ' (green). With a subclass per pair it costs <b>' + cost[0] + '</b> new classes, one for each ' + (last === 'T' ? 'channel' : 'type') + ', each repeating text or delivery code. With a bridge it costs <b>1</b>. The gap grows with every row and column: ' + (nT * nC) + ' against ' + (nT + nC) + '.'
      : 'Each grid box is one class such as <code>AlertSms</code> (shown as "AlSm"). Every type\'s text is copied into each channel\'s class, and every channel\'s rule into each type\'s class. Move a slider to add a type or a channel.');
  }
  body.appendChild(k.tools(
    k.slider({ label: 'Notification types', min: 1, max: 5, value: nT, on: function (v) { last = v > nT ? 'T' : null; nT = v; draw(); }, help: 'Adds or removes a kind of message (alert, reminder, promotion, receipt, one-time password). Adding one turns its new classes green: a whole row in the grid, one box in the bridge.' }),
    k.slider({ label: 'Channels', min: 1, max: 5, value: nC, on: function (v) { last = v > nC ? 'C' : null; nC = v; draw(); }, help: 'Adds or removes a way to deliver (email, SMS, push, Slack, voice). Adding one adds a whole column in the grid, but only one class in the bridge.' })
  ));
  body.appendChild(k.stage(svgBox));
  body.appendChild(k.legend([['done', 'classes the last change added'], ['active', 'base types of the bridge']]));
  body.appendChild(vars.el);
  body.appendChild(note);
  draw();
});

/* ---------- which structural pattern? ---------- */
DSA.viz('p07-quiz', function (body, k) {
  var OPTS = [['adapter', 'Adapter'], ['decorator', 'Decorator'], ['proxy', 'Proxy'], ['facade', 'Facade'], ['composite', 'Composite'], ['flyweight', 'Flyweight'], ['bridge', 'Bridge'], ['none', 'No pattern']];
  var Q = [
    { s: 'A shipping company\'s SDK has a method bookShipment(Map) that throws a checked exception. Your code wants Shipper.ship(order) that returns a result.', a: 'adapter', why: 'The SDK works; it has the wrong shape for your code. One small class implements <code>Shipper</code>, holds the SDK object and translates.' },
    { s: 'Some calls to a pricing client need logging, some need caching, some need both, in an order that differs per service.', a: 'decorator', why: 'Optional behaviours, in any combination and order, around an object with the same interface: stack decorators. Subclasses would need one class per combination.' },
    { s: 'Every call to a payroll service must check that the caller has the HR role, without editing the service.', a: 'proxy', why: 'The wrapper decides whether the call may reach the real object: a protection proxy. It adds a gate, not a feature; that is the proxy\'s intent.' },
    { s: 'Three apps each run reserve stock, charge card, create label and send email, in that order, with their own error handling.', a: 'facade', why: 'Callers repeat a sequence of calls across a subsystem. One <code>placeOrder()</code> holds the order of the steps and the clean-up.' },
    { s: 'A menu holds items and sub-menus; the UI must disable a whole sub-menu with one call.', a: 'composite', why: 'Things contain things of the same kind. A sub-menu and an item share one interface, so <code>setEnabled(false)</code> on a sub-menu passes down to everything in it.' },
    { s: 'A text editor keeps one object per character on the screen; a large file has millions of them, and most share a font and size.', a: 'flyweight', why: 'Millions of objects whose heavy part repeats: share one object per (font, size) and keep only the position per character.' },
    { s: 'Reports come in three kinds (sales, stock, tax) and can be exported as PDF, CSV or Excel; both lists keep growing.', a: 'bridge', why: 'Two dimensions that vary independently. A report holds an exporter; 3 + 3 classes instead of 3 × 3, and a new format is one class.' },
    { s: 'An image gallery shows 500 thumbnails; the full image for each should load only when the user opens it.', a: 'proxy', why: 'A virtual proxy: a cheap stand-in with the same interface creates the expensive real object on first use.' },
    { s: 'You own both PaymentGateway and the class that does not fit it, and both are three weeks old.', a: 'none', why: 'You can change one side to fit the other. An adapter is for code you cannot or should not change, such as a library or a frozen legacy module.' },
    { s: 'A data stream must be read with buffering, then decompressed, then counted, and some callers skip the counting.', a: 'decorator', why: 'This is the shape of <code>java.io</code>: <code>new CountingStream(new GZIPInputStream(new BufferedInputStream(in)))</code>. Each wrapper is a stream that holds a stream.' },
    { s: 'A pricing engine must price a single product and a bundle (which may hold bundles) with the same call.', a: 'composite', why: 'A bundle is priced from its parts, and a part can be a bundle. One <code>price()</code> interface for both.' },
    { s: 'A class wraps the JDBC calls (get connection, prepare, execute, read rows, close everything) behind query(sql, rowMapper).', a: 'facade', why: 'One simple entry point over many steps: that is how Spring\'s <code>JdbcTemplate</code> is usually described. It does not pretend to be a <code>Connection</code>, so it is not an adapter.' }
  ];
  var idx = 0, picked = null, score = 0, tried = 0, doneQ = {};
  var scn = k.h('div', { class: 'p07-scn' }), ans = k.tools(), btns = {}, vars = k.vars(), note = p07Note(k);
  ans.classList.add('p07-ans');
  OPTS.forEach(function (o) {
    var b = k.h('button', { type: 'button', class: 'viz-btn', text: o[1], onclick: function () { choose(o[0]); } });
    btns[o[0]] = b; ans.appendChild(b);
  });
  k.explain('Answer buttons', 'Pick the pattern you would use for the scenario. The right answer turns green and, if you picked another, yours turns red; the caption explains the signal. "No pattern" means plain code is the better answer.', ans);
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
      var st = '';
      if (picked) { if (o[0] === q.a) st = ' s-done'; else if (o[0] === picked) st = ' s-bad'; }
      btns[o[0]].className = 'viz-btn' + st;
    });
    vars.set({ score: score + ' / ' + tried });
    if (!picked) note.say('Look for the signal: a wrong shape, an optional behaviour, a gate in front of one object, a sequence of calls, a tree, millions of repeats, or two lists that grow on their own.');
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
