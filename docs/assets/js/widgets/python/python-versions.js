/* Python 3.9 → 3.15 tour: a clickable release timeline (what an interviewer asks per version)
   and an upgrade walk, hop by hop: what breaks, then the fix. Details live in HTML so they stay readable at 390px. */
IA.widget('python-versions', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  let mode = 'timeline', gen = 0, running = false, speed = 3000, k = 0, steps = [], S;
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['timeline', 'timeline'], ['hops', 'upgrade hops']], () => mode, (v) => { mode = v; reset(); }, 'View');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
  const bStep = el('button', { class: 'btn', text: 'Step ›' });
  const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const segS = seg([[4200, 'Slow'], [3000, 'Normal'], [1600, 'Fast']], () => speed, (v) => { speed = v; }, 'Speed');

  const REL = [
    { v: '3.9', date: 'Oct 2020', h: 'dict merge and builtin generics', f: ['<code>d1 | d2</code> and <code>|=</code> for dicts (PEP 584)', '<code>str.removeprefix / removesuffix</code> (PEP 616)', '<code>list[int]</code>, <code>dict[str, int]</code> in annotations (PEP 585)', '<code>zoneinfo</code>: IANA time zones in the stdlib (PEP 615)', 'New PEG parser (PEP 617)'] },
    { v: '3.10', date: 'Oct 2021', h: 'structural pattern matching', f: ['<code>match</code> / <code>case</code> (PEP 634–636)', '<code>int | None</code> union syntax (PEP 604)', '<code>zip(..., strict=True)</code> (PEP 618)', 'Often asked: a bare name in <code>case</code> captures; a dotted name compares'] },
    { v: '3.11', date: 'Oct 2022', h: 'faster, exception groups, TaskGroup', f: ['10–60% faster than 3.10, 1.25× on average', '<code>ExceptionGroup</code> and <code>except*</code> (PEP 654)', '<code>asyncio.TaskGroup</code>: tasks cannot outlive their block (structured concurrency)', '<code>typing.Self</code> (PEP 673)', '<code>tomllib</code>: read TOML (PEP 680)'] },
    { v: '3.12', date: 'Oct 2023', h: 'new generics syntax, f-string grammar', f: ['<code>def f[T](x: T)</code>, <code>class Box[T]</code>, <code>type A = …</code> (PEP 695)', 'f-strings join the grammar: they can reuse quotes, span lines and hold comments (PEP 701)', '<code>@typing.override</code> (PEP 698)', 'Removed: <code>distutils</code> (PEP 632)'] },
    { v: '3.13', date: 'Oct 2024', h: 'experimental free-threading and JIT', f: ['Free-threaded build, experimental, separate <code>python3.13t</code> (PEP 703)', 'Experimental just-in-time (JIT) compiler, off by default (PEP 744)', 'Defined behavior for <code>locals()</code> (PEP 667)', 'Removed: 19 “dead batteries” such as cgi, crypt, aifc (PEP 594)'] },
    { v: '3.14', date: 'Oct 2025', h: 'deferred annotations and t-strings', f: ['Annotations evaluated only when read; new <code>annotationlib</code> (PEP 649/749)', 'Template strings <code>t"…"</code> return a Template, not str (PEP 750)', 'Free-threaded build officially supported, still separate (PEP 779)', '<code>except A, B:</code> without brackets (PEP 758)', 'Default multiprocessing start method on Linux: <code>forkserver</code>'] },
    { v: '3.15', date: 'Oct 2026', h: 'UTF-8 default, lazy imports, frozendict', f: ['UTF-8 mode on by default (PEP 686)', '<code>lazy import json</code>, module scope only (PEP 810)', 'Built-in <code>frozendict</code>, not a dict subclass (PEP 814)', '<code>profiling</code> package with a sampling profiler (PEP 799)', 'Stable ABI for free-threaded builds (PEP 803)'] }
  ];
  const HOPS = [
    { from: 0, to: 2, t: '3.9 → 3.11', breaks: ['New syntax (<code>match</code>, <code>except*</code>) raises SyntaxError on old interpreters', '<code>int | None</code> annotations raise TypeError on 3.9 when the def runs', 'TaskGroup failures arrive as an ExceptionGroup'], fixes: ['Raise <code>requires-python</code> before you use new syntax', 'Use <code>Optional[...]</code>. <code>from __future__ import annotations</code> fixes only the def line, not <code>isinstance</code> or Pydantic on 3.9', 'Catch with <code>except*</code> or <code>except ExceptionGroup</code>'] },
    { from: 2, to: 3, t: '3.11 → 3.12', breaks: ['<code>ModuleNotFoundError: distutils</code> in an old setup.py', 'Tools that parsed f-strings themselves'], fixes: ['Upgrade packages. Use pyproject.toml with setuptools or another build backend', 'Upgrade linters, formatters and parsers'] },
    { from: 3, to: 4, t: '3.12 → 3.13', breaks: ['Imports of removed modules (cgi, crypt, aifc, audioop…) raise ModuleNotFoundError', 'Expecting “no GIL” from the default build'], fixes: ['Replace them with maintained libraries', 'Use the separate <code>t</code> build. Check <code>sys._is_gil_enabled()</code>'] },
    { from: 4, to: 5, t: '3.13 → 3.14', breaks: ['Code that evaluates <code>__annotations__</code> by hand', 'Workers on Linux start via forkserver and miss runtime globals', 'Unpicklable Pool targets and arguments fail'], fixes: ['Use <code>annotationlib.get_annotations()</code> or <code>get_type_hints()</code>', 'Pass state via <code>initializer</code>. Guard <code>__main__</code>', 'Or choose a start method with <code>get_context()</code>'] },
    { from: 5, to: 6, t: '3.14 → 3.15', breaks: ['<code>open()</code> without encoding reads UTF-8 on Windows too', 'A failing lazy import raises at first use, not on the import line'], fixes: ['Always pass <code>encoding=</code>. Use <code>PYTHONUTF8=0</code> only as a rollback', 'Test the code paths that first use each lazy name'] }
  ];

  // SVG timeline: 360-unit viewBox with 15-unit labels, so it stays readable on phones
  const W = 360, H = 86, X0 = 26, X1 = 334, AY = 46;
  const stage = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Timeline of Python releases 3.9 to 3.15', style: 'max-width:640px;display:block;margin:0 auto' });
  const panel = el('div', { class: 'card', style: { marginTop: '8px', padding: '12px 14px' } });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  const stats = el('div', { class: 'w-stats' });
  root.append(el('div', { class: 'w-controls' }, segM), el('div', { class: 'w-stage' }, stage), panel,
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset, el('span', { class: 'tiny', text: 'speed' }), segS), narr, stats);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const xOf = (i) => X0 + i * (X1 - X0) / (REL.length - 1);

  function drawAxis() {
    stage.innerHTML = '';
    stage.append(svg('line', { x1: X0, y1: AY, x2: X1, y2: AY, stroke: 'var(--border)', 'stroke-width': 2 }));
    if (mode === 'hops' && S.hop != null) {
      const h = HOPS[S.hop];
      stage.append(svg('line', { x1: xOf(h.from), y1: AY, x2: xOf(h.to), y2: AY, stroke: S.fixed ? 'var(--ok)' : 'var(--err)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
    }
    REL.forEach((r, i) => {
      const x = xOf(i), sel = mode === 'timeline' ? S.sel === i : (S.hop != null && i >= HOPS[S.hop].from && i <= HOPS[S.hop].to), seen = S.seen.has(i);
      const c = svg('circle', { cx: x, cy: AY, r: sel ? 10 : 8, fill: sel ? 'var(--accent)' : seen ? 'var(--accent-soft)' : 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 2, style: 'cursor:pointer' });
      c.addEventListener('click', () => jump(i));
      const lbl = svg('text', { x, y: AY - 17, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': sel ? 700 : 500, fill: sel ? 'var(--accent)' : 'var(--text)', style: 'cursor:pointer', text: r.v });
      lbl.addEventListener('click', () => jump(i));
      stage.append(c, lbl);
      if (i % 2 === 0) stage.append(svg('text', { x, y: AY + 30, 'text-anchor': 'middle', 'font-size': 13, fill: 'var(--text-3)', text: r.date.slice(-4) }));
    });
  }
  const list = (items, mark) => el('ul', { style: { margin: '6px 0 0', paddingLeft: '18px', lineHeight: '1.55' } }, ...items.map((t) => el('li', { html: (mark ? mark + ' ' : '') + t })));
  function drawPanel() {
    panel.innerHTML = '';
    if (mode === 'timeline') {
      if (S.sel == null) { panel.append(el('div', { class: 'tiny', text: 'Tap a version, or press Play.' })); return; }
      const r = REL[S.sel];
      panel.append(el('div', { html: '<b>Python ' + r.v + '</b> · ' + r.date + ' · <span style="color:var(--accent)">' + r.h + '</span>' }), list(r.f));
    } else if (S.done) {
      panel.append(el('div', { html: '<b>The playbook</b>' }), list(['Add the new version to the CI matrix first. Treat warnings as errors.', 'Read “Removed” and “Porting” for <b>every</b> version you skip.', 'Upgrade dependencies before the interpreter. C extensions need wheels for the new version.', 'Raise <code>requires-python</code>, then adopt new syntax.']));
    } else if (S.hop != null) {
      const h = HOPS[S.hop];
      panel.append(el('div', { html: '<b>Hop ' + (S.hop + 1) + ': ' + h.t + '</b>' }),
        el('div', { style: { color: 'var(--err)', marginTop: '6px', fontWeight: 600 }, text: 'What breaks' }), list(h.breaks, '✗'));
      if (S.fixed) panel.append(el('div', { style: { color: 'var(--ok)', marginTop: '8px', fontWeight: 600 }, text: 'Fix' }), list(h.fixes, '✓'));
    } else panel.append(el('div', { class: 'tiny', text: 'Press Play or Step to walk the hops.' }));
  }
  function render() {
    drawAxis(); drawPanel();
    stats.innerHTML = ''; const add = (h) => stats.append(el('span', { class: 'w-stat', html: h }));
    if (mode === 'timeline') { add('selected <b>' + (S.sel == null ? '—' : 'Python ' + REL[S.sel].v) + '</b>'); add('seen <b>' + S.seen.size + ' / ' + REL.length + '</b>'); }
    else add('hop <b>' + (S.hop == null ? '—' : (S.hop + 1) + ' / ' + HOPS.length) + '</b>');
  }
  function plan() {
    const st = [];
    if (mode === 'timeline') REL.forEach((r, i) => st.push({ run: () => { S.sel = i; S.seen.add(i); }, t: '<b>Python ' + r.v + '</b> (' + r.date + '): ' + r.h + '.' + (r.v === '3.15' ? ' The current release.' : '') }));
    else {
      HOPS.forEach((h, i) => {
        st.push({ run: () => { S.hop = i; S.fixed = false; S.done = false; for (let j = h.from; j <= h.to; j++) S.seen.add(j); }, t: 'Hop ' + (i + 1) + ': <b>' + h.t + '</b>. This is what typically breaks. Step again for the fix.' });
        st.push({ run: () => { S.fixed = true; }, t: 'Fixes for ' + h.t + '. Mostly dependency upgrades and explicit settings, not rewrites.' });
      });
      st.push({ run: () => { S.hop = null; S.done = true; }, t: 'You can jump from 3.9 to 3.15 in one go. You then hit every hop’s traps at the same time.' });
    }
    return st;
  }
  function jump(i) {
    if (mode !== 'timeline') { mode = 'timeline'; [...segM.children].forEach((b, j) => b.classList.toggle('on', j === 0)); reset(); }
    running = false; bPlay.textContent = '▶ Play'; k = i; step();
  }
  function reset() {
    gen++; running = false; bPlay.textContent = '▶ Play'; k = 0;
    S = { sel: null, seen: new Set(), hop: null, fixed: false, done: false };
    steps = plan(); render(); bStep.disabled = false;
    say(mode === 'timeline' ? 'Press Play or Step to walk 3.9 → 3.15, or tap a version.' : 'Five upgrade hops from 3.9 to 3.15. Press Play or Step.');
  }
  function step() {
    if (k >= steps.length) return false; const s = steps[k++]; s.run(); render(); say(s.t);
    bStep.disabled = k >= steps.length; return true;
  }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= steps.length) reset();
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen && step()) await sleep(reduced ? 900 : speed);
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
