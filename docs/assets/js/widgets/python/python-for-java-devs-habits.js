/* Java habits that hurt in Python: clickable cards (habit → what goes wrong → do this instead), with a progress count. */
IA.widget('python-for-java-devs-habits', (root, ctx) => {
  const { el, reduced } = ctx;
  if (!document.getElementById('w-pyhb-style')) {
    document.head.append(el('style', { id: 'w-pyhb-style', text: `
.w-pyhb .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.w-pyhb .hb{border:1px solid var(--border);border-radius:12px;background:var(--surface);padding:12px;text-align:left;cursor:pointer;color:var(--text);font:inherit;transition:border-color .25s,background .25s}
.w-pyhb .hb:hover{border-color:var(--accent)}
.w-pyhb .hb .h{font-weight:700;font-size:14px;display:flex;gap:8px;align-items:baseline}
.w-pyhb .hb .h .i{color:var(--warn)}
.w-pyhb .hb .j{font-family:var(--mono);font-size:12px;color:var(--text-3);margin-top:6px;white-space:pre-wrap}
.w-pyhb .hb .b{display:none;margin-top:8px;font-size:13.5px;color:var(--text-2)}
.w-pyhb .hb .b .fix{margin-top:6px;color:var(--text)}
.w-pyhb .hb .b code{font-size:12px}
.w-pyhb .hb.open{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 6%,var(--surface))}
.w-pyhb .hb.open .b{display:block;animation:capin .3s ease both}
.w-pyhb .hb.open .h .i{color:var(--ok)}
` }));
  }
  const H = [
    ['Getters and setters', 'getBalance() / setBalance(v)', 'Python has no access control, so they protect nothing and double the API surface.', 'Use plain attributes. Add <code>@property</code> later; callers do not change.'],
    ['Field declarations in the class body', 'class Cart:\n    items = []', 'It creates one <b>class</b> attribute shared by every instance, like a <code>static</code> field.', 'Set instance state in <code>__init__</code>, or use <code>@dataclass</code> with <code>field(default_factory=list)</code>.'],
    ['Mutable default arguments', 'def f(x, acc=[])', 'Python builds the default once, when the <code>def</code> runs, and every call reuses it.', 'Default to <code>None</code> and create the list inside.'],
    ['Thread pools for CPU work', 'ThreadPoolExecutor(cores)', 'On the default build, the GIL lets one thread run bytecode at a time.', 'Use <code>ProcessPoolExecutor</code>, NumPy, or C extensions that release the GIL.'],
    ['Type hints as runtime checks', 'def charge(amount: int)', 'The interpreter ignores annotations, so <code>charge("100")</code> runs.', 'Run mypy or pyright in CI. Use Pydantic for untrusted input.'],
    ['One class per file, deep packages', 'service/impl/OrderServiceImpl.py', 'Long imports, circular-import errors at startup, and indirection with no benefit.', 'Use shallow packages by feature, with several related classes per module.'],
    ['Factories and DI containers', 'OrderServiceFactory.create()', 'A function or class is already a factory. Containers hide the wiring.', 'Pass dependencies as parameters. Wire them in one composition root.'],
    ['Index-based loops', 'for i in range(len(xs)):', 'Noisy, prone to off-by-one bugs, and slower than iterating directly.', '<code>for x in xs</code>, <code>enumerate</code>, <code>zip</code>, comprehensions.'],
    ['== for identity, equals() for values', 'if status is "paid":', '<code>is</code> compares identity; <code>==</code> compares values. Swapped, the code works only when CPython happens to reuse one object.', 'Use <code>==</code> for values. Use <code>is</code> only for <code>None</code> and sentinels.'],
    ['Catching Exception and moving on', 'except Exception: pass', 'It hides bugs. A bare <code>except:</code> even swallows Ctrl-C and <code>sys.exit()</code>.', 'Catch narrow types. At boundaries, call <code>log.exception</code>, then re-raise or count the error.'],
    ['Overloading by signature', 'def f(a) / def f(a, b)', 'The second <code>def</code> silently replaces the first.', 'Use defaults, keyword-only args, <code>@classmethod</code> constructors or <code>singledispatch</code>.'],
    ['Utility classes of static methods', 'class StringUtils:\n    @staticmethod …', 'A class used only as a namespace adds nothing: modules already are namespaces.', 'Use module-level functions: <code>from app.text import slugify</code>.'],
    ['Checked-exception thinking', 'throws IOException', 'Nothing forces handling, so “it compiles” says nothing about error paths.', 'Keep a small domain hierarchy, use <code>raise … from e</code>, and test failure paths.'],
    ['Long-lived mutable singletons', 'static Map<String, X> CACHE', 'Module globals exist once per <b>process</b>: 4 worker processes means 4 caches. Tests also leak state through them.', 'Pass explicit objects in. Use Redis for shared state, and <code>lru_cache</code> with a size limit.']
  ];
  const opened = new Set();
  const stat = el('span', { class: 'w-stat' });
  const bAll = el('button', { class: 'btn', text: 'Open all' });
  const bNone = el('button', { class: 'btn', text: '↺ Reset' });
  const grid = el('div', { class: 'grid' });
  const cards = H.map(([t, j, why, fix], i) => {
    const c = el('button', { class: 'hb', 'aria-expanded': 'false' },
      el('div', { class: 'h' }, el('span', { class: 'i', text: '⚠' }), el('span', { text: t })),
      el('div', { class: 'j', text: j }),
      el('div', { class: 'b' }, el('div', { html: '<b>What goes wrong:</b> ' + why }), el('div', { class: 'fix', html: '<b>Instead:</b> ' + fix })));
    c.addEventListener('click', () => { const on = !c.classList.contains('open'); c.classList.toggle('open', on); c.setAttribute('aria-expanded', String(on)); if (on) opened.add(i); paint(); });
    grid.append(c); return c;
  });
  function paint() { stat.innerHTML = `reviewed <b>${opened.size}</b> / ${H.length}`; }
  bAll.addEventListener('click', () => { cards.forEach((c, i) => { c.classList.add('open'); c.setAttribute('aria-expanded', 'true'); opened.add(i); }); paint(); });
  bNone.addEventListener('click', () => { cards.forEach((c) => { c.classList.remove('open'); c.setAttribute('aria-expanded', 'false'); }); opened.clear(); paint(); });
  root.classList.add('w-pyhb');
  root.append(el('div', { class: 'w-controls' }, bAll, bNone, stat), grid);
  if (reduced) cards.forEach((c) => { c.style.transition = 'none'; });
  paint();
});
