/* SOLID & design patterns: DIP wiring, Singleton (double-checked locking), Decorator chain, Observer notify. */
(function () {
  /* Shared step-through shell for the Java Basics widgets (copied per file so each file stands alone).
     S = [{ label, code: [lines], intro?, steps: [{ line: n | [n], cap, out?, err?, st }] }]
     st = { boxes: [{ name, kv: [[k, v]], hot?, miss?, bad?, hotKey? }], frame?, note? } */
  function jbStepper(root, ctx, S, opt) {
    const { el, sleep, reduced, esc: e } = ctx;
    opt = opt || {};
    if (!document.getElementById('w-jb-base')) {
      document.head.append(el('style', { id: 'w-jb-base', text: `
.jb .code{font-family:var(--mono);font-size:12.5px;line-height:1.55;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:8px 0;overflow-x:auto}
.jb .code>div{padding:0 12px;white-space:pre;border-left:3px solid transparent;min-height:1.55em}
.jb .code>div.on{background:var(--accent-soft);border-left-color:var(--accent)}
.jb .out{font-family:var(--mono);font-size:12.5px;border:1px dashed var(--border);border-radius:10px;padding:8px 12px;min-height:2.4em;white-space:pre-wrap;color:var(--text);background:var(--surface)}
.jb .out .err{color:var(--err)}
.jb .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3);margin:8px 0 4px}
.jb .grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px;align-items:start}
@media (max-width:720px){.jb .grid{grid-template-columns:1fr}}
.jb .box{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--surface-2);margin-bottom:8px}
.jb .box.hot{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.jb .box.miss{border-style:dashed;opacity:.75}
.jb .box.bad{border-color:var(--err)}
.jb .box h5{margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3)}
.jb .kv{font-family:var(--mono);font-size:12.5px;color:var(--text);padding:1px 0;overflow-wrap:anywhere}
.jb .kv b{color:var(--accent)}
.jb .kv.hot{background:var(--accent-soft);border-radius:4px}
.jb .note{font-size:12.5px;color:var(--text-2)}
.jb .arrow{color:var(--text-3);font-family:var(--mono);text-align:center;font-size:12px}
` }));
    }
    root.classList.add('jb');
    let si = 0; let k = 0; let running = false; let gen = 0;
    const seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': opt.segLabel || 'Scenario' });
    S.forEach((s, i) => { const b = el('button', { text: s.label, class: i === 0 ? 'on' : '' }); b.addEventListener('click', () => { si = i; [...seg.children].forEach((x, j) => x.classList.toggle('on', j === i)); reset(); }); seg.append(b); });
    const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
    const bStep = el('button', { class: 'btn', text: 'Step ›' });
    const bReset = el('button', { class: 'btn', text: '↺ Reset' });
    const counter = el('span', { class: 'tiny' });
    const codeHost = el('div', { class: 'code' });
    const stateHost = el('div');
    const outHost = el('div', { class: 'out', 'aria-live': 'polite' });
    const narr = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
    root.append(el('div', { class: 'w-controls' }, seg),
      el('div', { class: 'grid' },
        el('div', null, el('div', { class: 'lbl', text: 'code' }), codeHost, el('div', { class: 'lbl', text: 'output (System.out)' }), outHost),
        el('div', null, el('div', { class: 'lbl', text: opt.stateLabel || 'what the JVM holds' }), stateHost)),
      el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset, counter), narr);
    function renderState(st) {
      let h = '';
      if (st.frame) h += `<div class="box"><h5>running call</h5><div class="kv">${e(st.frame)}</div></div>`;
      (st.boxes || []).forEach((b, i) => {
        if (i && opt.arrow) h += `<div class="arrow">${e(opt.arrow)}</div>`;
        h += `<div class="box ${b.hot ? 'hot' : ''} ${b.miss ? 'miss' : ''} ${b.bad ? 'bad' : ''}"><h5>${e(b.name)}</h5>` +
          (b.kv.length ? b.kv.map(([kk, v]) => `<div class="kv ${kk === b.hotKey ? 'hot' : ''}">${e(kk)}${v === '' ? '' : ': <b>' + e(v) + '</b>'}</div>`).join('') : '<div class="note">(empty)</div>') + '</div>';
      });
      if (st.note) h += `<div class="note">${st.note}</div>`;
      return h || '<div class="note">Press Step.</div>';
    }
    function render() {
      const s = S[si]; const st = k ? s.steps[k - 1] : null;
      const on = st ? [].concat(st.line == null ? [] : st.line) : [];
      codeHost.innerHTML = '';
      s.code.forEach((ln, i) => codeHost.append(el('div', { class: on.includes(i) ? 'on' : '', html: ln ? IA.highlight(ln, 'java') : ' ' })));
      const outs = []; for (let i = 0; i < k; i++) if (s.steps[i].out != null) outs.push(s.steps[i]);
      outHost.innerHTML = outs.map((o) => o.err ? '<span class="err">' + e(o.out) + '</span>' : e(o.out)).join('\n');
      stateHost.innerHTML = renderState(st ? st.st : (s.init || {}));
      narr.firstChild.innerHTML = st ? st.cap : (s.intro || 'Press <b>Play</b> or <b>Step</b> to run the code one line at a time.');
      counter.textContent = `step ${k} / ${s.steps.length}`;
      bStep.disabled = k >= s.steps.length;
    }
    function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; render(); }
    function step() { if (k >= S[si].steps.length) return false; k++; render(); return true; }
    bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
    bReset.addEventListener('click', reset);
    bPlay.addEventListener('click', async () => {
      if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
      if (reduced) { k = S[si].steps.length; render(); return; }
      if (k >= S[si].steps.length) reset();
      running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
      while (running && g === gen && step()) await sleep(1900);
      if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
    });
    reset();
  }
  IA.widget('oop-solid-patterns', (root, ctx) => {
    const S = [
      { label: 'DIP + OCP', code: [
        'interface Notifier { String notify(String to); }',
        'class SmtpNotifier implements Notifier { ... }',
        'class SmsNotifier  implements Notifier { ... }',
        'class SignupService {',
        '    private final Notifier notifier;',
        '    SignupService(Notifier n) { notifier = n; }',
        '    String signup(String e) { return notifier.notify(e); }',
        '}',
        'new SignupService(new SmtpNotifier()).signup("ann");',
        'new SignupService(new SmsNotifier()).signup("bob");'],
      steps: [
        { line: 0, cap: 'The <b>high-level</b> policy (signing users up) owns a small abstraction: <code>Notifier</code>. This is the “inversion” in the Dependency Inversion Principle (DIP). Details depend on the policy’s interface, not the other way around.', st: { boxes: [{ name: 'interface Notifier', kv: [['notify(to)', 'abstract']], hot: true }] } },
        { line: [1, 2], cap: 'Low-level <b>details</b> implement it. Adding SMS later means adding a class, not editing old ones. That is the Open/Closed Principle (<b>OCP</b>).', st: { boxes: [{ name: 'SmtpNotifier', kv: [['implements', 'Notifier']] }, { name: 'SmsNotifier (new)', kv: [['implements', 'Notifier']], hot: true }] } },
        { line: [3, 4, 5], cap: 'The service never calls <code>new SmtpNotifier()</code>. It receives a <code>Notifier</code> through its constructor. Spring does exactly this with constructor injection.', st: { boxes: [{ name: 'SignupService', kv: [['notifier', 'Notifier (interface)']], hot: true, hotKey: 'notifier' }] } },
        { line: [8, 6], cap: 'Wiring happens <b>outside</b> the service: in <code>main</code>, a <code>@Configuration</code> class, or the container. Here the service gets the SMTP (email) notifier.', out: 'SMTP -> ann', st: { boxes: [{ name: 'SignupService#1', kv: [['notifier', '→ SmtpNotifier']], hot: true, hotKey: 'notifier' }] } },
        { line: [9, 6], cap: 'Same service class, different detail. A test can pass a fake or a lambda the same way, with no mocking library.', out: 'SMS -> bob', st: { boxes: [{ name: 'SignupService#2', kv: [['notifier', '→ SmsNotifier']], hot: true, hotKey: 'notifier' }], note: 'Rule of thumb: <code>new</code> for values and data transfer objects (DTOs) is fine. A service that calls <code>new</code> on another service doing I/O (network, disk) violates DIP.' } }
      ] },
      { label: 'Singleton (DCL)', code: [
        'private static volatile Config instance;',
        'static Config getInstance() {',
        '    Config local = instance;',
        '    if (local == null) {',
        '        synchronized (Config.class) {',
        '            local = instance;',
        '            if (local == null) instance = local = new Config();',
        '        }',
        '    }',
        '    return local;',
        '}'],
      steps: [
        { line: [1, 2, 3], cap: 'Thread A calls first. It reads <code>instance</code>: <b>null</b>. It goes for the lock.', st: { frame: 'Thread A: getInstance()', boxes: [{ name: 'static field', kv: [['instance', 'null']], hot: true, hotKey: 'instance' }, { name: 'lock Config.class', kv: [['owner', 'A']] }] } },
        { line: [2, 3, 4], cap: 'Thread B arrives at the same moment and also sees null. It <b>blocks</b> on the lock that A holds.', st: { frame: 'Thread B: getInstance()', boxes: [{ name: 'static field', kv: [['instance', 'null']] }, { name: 'lock Config.class', kv: [['owner', 'A'], ['waiting', 'B']], hot: true }] } },
        { line: [5, 6], cap: 'Inside the lock, A checks <b>again</b> (the second check), creates the object and publishes it. <code>volatile</code> guarantees that other threads see the constructor’s writes before they see the reference.', out: 'Config created', st: { frame: 'Thread A', boxes: [{ name: 'static field', kv: [['instance', '→ Config#1']], hot: true, hotKey: 'instance' }, { name: 'heap: Config#1', kv: [['fully built', 'yes']] }] } },
        { line: [5, 6], cap: 'A releases the lock. B enters and re-reads <code>instance</code>. It is not null, so B does <b>not</b> create a second object. Without the second check, B would create one.', st: { frame: 'Thread B', boxes: [{ name: 'static field', kv: [['instance', '→ Config#1']], hot: true, hotKey: 'instance' }, { name: 'lock Config.class', kv: [['owner', 'B']] }] } },
        { line: [2, 3, 9], cap: 'Every later call takes the <b>fast path</b>: one volatile read, no lock.', st: { frame: 'Thread C', boxes: [{ name: 'static field', kv: [['instance', '→ Config#1']], hot: true }], note: 'Simpler alternatives: the holder idiom (lazy, no lock) or an <code>enum</code> (also safe against reflection and serialization). In Spring, a bean is already one per container.' } }
      ] },
      { label: 'Decorator chain', code: [
        'interface PriceService { long price(String sku); }',
        'PriceService svc =',
        '    new LoggingPriceService(',
        '        new CachingPriceService(',
        '            new DbPriceService()));',
        'svc.price("apple");',
        'svc.price("apple");'],
      steps: [
        { line: [2, 3, 4], cap: 'Each wrapper <b>is a</b> PriceService and <b>has a</b> PriceService. Callers only see the outer interface.', st: { boxes: [{ name: 'Logging', kv: [['inner', '→ Caching']], hot: true }, { name: 'Caching', kv: [['inner', '→ Db'], ['cache', '{}']] }, { name: 'Db', kv: [['calls', '0']] }] } },
        { line: 5, cap: 'First call goes down the chain: Logging → Caching (miss) → Db.', st: { boxes: [{ name: 'Logging', kv: [['inner', '→ Caching']] }, { name: 'Caching', kv: [['cache', 'miss apple']], hot: true }, { name: 'Db', kv: [['calls', '1']], hot: true, hotKey: 'calls' }] } },
        { line: 5, cap: 'The result flows back up. Caching stores it. Logging prints it.', out: 'price(apple)=500', st: { boxes: [{ name: 'Logging', kv: [['logged', 'apple=500']], hot: true }, { name: 'Caching', kv: [['cache', '{apple=500}']], hot: true, hotKey: 'cache' }, { name: 'Db', kv: [['calls', '1']] }] } },
        { line: 6, cap: 'Second call: Logging still runs (it’s outside), but Caching answers. Db is not touched.', out: 'price(apple)=500', st: { boxes: [{ name: 'Logging', kv: [['logged', 'apple=500']], hot: true }, { name: 'Caching', kv: [['cache', 'hit apple ✓']], hot: true, hotKey: 'cache' }, { name: 'Db', kv: [['calls', '1']], miss: true }], note: 'Swap the order (Caching outside Logging), and cached calls are no longer logged. Spring proxies for <code>@Cacheable</code> and <code>@Transactional</code> stack the same way. You set their order with <code>@Order</code> or the advisor order.' } }
      ] },
      { label: 'Observer', code: [
        'List<OrderListener> listeners = new CopyOnWriteArrayList<>();',
        'svc.subscribe(new EmailListener());',
        'svc.subscribe(e -> audit(e));',
        'svc.subscribe(e -> { throw new IllegalStateException(); });',
        'svc.place("o-1");',
        '// for (l : listeners) try { l.on(e) } catch (...) { log }'],
      steps: [
        { line: [0, 1, 2, 3], cap: 'The subject (OrderService) keeps a list of listeners. It knows only the <code>OrderListener</code> interface, not the email, audit or metrics code.', st: { boxes: [{ name: 'OrderService.listeners', kv: [['[0]', 'EmailListener'], ['[1]', 'audit lambda'], ['[2]', 'metrics lambda']], hot: true }] } },
        { line: [4, 5], cap: 'An event happens. The subject loops over a <b>snapshot</b> (CopyOnWriteArrayList). A listener that unsubscribes mid-loop can’t cause a <code>ConcurrentModificationException</code>.', out: 'email for o-1', st: { boxes: [{ name: 'notify', kv: [['[0] Email', '✓'], ['[1] audit', '…'], ['[2] metrics', '…']], hot: true, hotKey: '[0] Email' }] } },
        { line: 5, cap: 'Next listener runs.', out: 'audit OrderPlaced[o-1]', st: { boxes: [{ name: 'notify', kv: [['[0] Email', '✓'], ['[1] audit', '✓'], ['[2] metrics', '…']], hot: true, hotKey: '[1] audit' }] } },
        { line: 5, cap: 'One listener throws. The subject catches and logs the exception, so a broken metrics hook can’t stop the order flow.', err: true, out: 'listener failed: metrics down', st: { boxes: [{ name: 'notify', kv: [['[0] Email', '✓'], ['[1] audit', '✓'], ['[2] metrics', '✗ caught']], bad: true, hotKey: '[2] metrics' }], note: 'Spring: <code>ApplicationEventPublisher.publishEvent</code> + <code>@EventListener</code>. Listeners run synchronously in the caller’s thread unless you add <code>@Async</code>. Use <code>@TransactionalEventListener</code> to react only after commit.' } }
      ] }
    ];
    jbStepper(root, ctx, S, { segLabel: 'Pattern', stateLabel: 'objects and references' });
  });
})();
