/* Agent frameworks: the same refund task drawn as a plain loop (code lines light up) and as a state graph
   (nodes, conditional edge, checkpoints, interrupt for approval, process restart, resume). */
(function () {
  function style(el) {
    if (document.getElementById('w-pyagf-style')) return;
    document.head.append(el('style', { id: 'w-pyagf-style', text: `
.w-pyagf .nd{fill:var(--surface);stroke:var(--border);stroke-width:1.5;transition:all .3s}
.w-pyagf .nd.on{stroke:var(--accent);stroke-width:3;fill:var(--accent-soft)}
.w-pyagf .nd.wait{stroke:var(--warn);stroke-width:3;stroke-dasharray:6 4}
.w-pyagf .ed{stroke:var(--border);stroke-width:2;fill:none}
.w-pyagf .ed.on{stroke:var(--accent);stroke-width:3.5}
.w-pyagf .ck{fill:var(--ok);transition:opacity .3s}
.w-pyagf .code{font-family:var(--mono);font-size:12px;line-height:1.6;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);padding:6px 0;overflow-x:auto}
.w-pyagf .code>div{padding:0 10px;white-space:pre;border-left:3px solid transparent}
.w-pyagf .code>div.on{background:var(--accent-soft);border-left-color:var(--accent)}
.w-pyagf .code>div.bad{background:color-mix(in srgb,var(--err) 14%,transparent);border-left-color:var(--err)}
.w-pyagf .st{font-family:var(--mono);font-size:12px;border:1px dashed var(--border);border-radius:10px;padding:6px 10px;margin-top:8px;white-space:pre-wrap;background:var(--surface)}
` }));
  }
  function seg(el, opts, cur, on, label) { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }); opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; }

  IA.widget('agent-frameworks', (root, ctx) => {
    const { el, svg, sleep, reduced } = ctx;
    style(el); root.classList.add('w-pyagf');
    let mode = 'loop', k = 0, gen = 0, running = false;
    const LOOP = ['messages = [user("Refund order A17")]', 'for turn in range(MAX_TURNS):', '    resp = client.messages.create(...)', '    messages.append(assistant(resp.content))', '    if resp.stop_reason == "end_turn": break', '    if wants_refund(resp):', '        ok = await ask_human(resp)   # in memory!', '    results = run_tools(resp)', '    messages.append(user(results))'];
    const PL = {
      loop: [
        { l: [0], st: 'messages: 1', cap: 'The plain loop: the state is a local list. Simple and transparent.' },
        { l: [2, 3], st: 'messages: 2  (tool_use get_order)', cap: 'The model asks for a <code>get_order</code> tool call.' },
        { l: [7, 8], st: 'messages: 3', cap: 'Run the tool, append the result. All of this lives in process memory.' },
        { l: [2, 3], st: 'messages: 4  (tool_use refund 42.50)', cap: 'The model asks for a <code>refund</code> tool call.' },
        { l: [5, 6], st: 'waiting for a human… (an awaited Future)', cap: 'Approval needed. The loop <code>await</code>s a Slack click. That works for seconds. Over hours, a restart loses the wait.' },
        { l: [6], bad: true, st: 'pod restarted → messages lost', err: true, cap: 'A deploy restarts the pod. The pending run and its messages are gone. To survive this, you would need persistence, a resume path and idempotency. A checkpointer gives you these.' }
      ],
      graph: [
        { n: 'start', ck: 0, st: 'thread_id = "ticket-981"', cap: 'The same task as a <b>state graph</b>. Every run has a <code>thread_id</code>.' },
        { n: 'agent', e: 'e0', ck: 1, st: 'state.messages: 2 (tool_use get_order)', cap: 'The <code>agent</code> node calls the model and returns an update. A checkpoint is written after the step.' },
        { n: 'tools', e: 'e1', ck: 2, st: 'state.messages: 3', cap: 'The conditional edge routes to <code>tools</code>. It skips the gate because this tool only reads. Checkpoint.' },
        { n: 'agent', e: 'e3', ck: 3, st: 'state.messages: 4 (tool_use refund)', cap: 'Back to <code>agent</code>: it now wants <code>refund</code>.' },
        { n: 'gate', e: 'e1', wait: true, ck: 4, st: 'interrupt({"approve?": {"order":"A17","amount":42.5}})', cap: '<code>gate</code> calls <code>interrupt()</code>. The run <b>stops</b>; the state is safe in Postgres. No process is waiting.' },
        { n: 'gate', wait: true, ck: 4, st: 'pod restarted… checkpoints still in Postgres', cap: 'A deploy restarts every pod. Nothing is lost: the run is stored as rows keyed by <code>thread_id</code>.' },
        { n: 'gate', ck: 5, st: 'invoke(Command(resume="approve"), thread_id="ticket-981")', cap: 'Hours later the manager clicks Approve, and the handler resumes the run. <code>gate</code> re-runs from its start, and <code>interrupt()</code> returns <code>"approve"</code>.' },
        { n: 'tools', e: 'e2', ck: 6, st: 'refund(A17, 42.50, idempotency_key=…)', cap: '<code>tools</code> runs the refund with an idempotency key, so a retry cannot refund twice.' },
        { n: 'end', e: 'e4', ck: 7, st: 'state.messages: 6 → "Refunded 42.50"', cap: 'The agent answers, and the conditional edge goes to <code>END</code>. The cost: more concepts, a database and a dependency to upgrade.' }
      ]
    };
    const code = el('div', { class: 'code' }, LOOP.map((t) => el('div', { text: t })));
    const sv = svg('svg', { viewBox: '0 0 520 200', role: 'img', 'aria-label': 'State graph: start, agent, gate, tools, end, with checkpoints' });
    const NP = { start: [10, 80, 70, 'START'], agent: [120, 80, 90, 'agent'], gate: [260, 20, 90, 'gate'], tools: [260, 140, 90, 'tools'], end: [420, 80, 90, 'END'] };
    sv.append(svg('defs', {}, svg('marker', { id: 'agf-h', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: 'var(--text-3)' }))));
    const E = { e0: 'M80 100 L118 100', e1: 'M210 92 L258 48', e2: 'M305 62 L305 138', e3: 'M258 162 L210 112', e4: 'M210 100 L418 100' };
    const eds = {};
    for (const [id, d] of Object.entries(E)) { eds[id] = svg('path', { class: 'ed', d, 'marker-end': 'url(#agf-h)' }); sv.append(eds[id]); }
    sv.append(svg('text', { x: 300, y: 94, 'font-size': 10, fill: 'var(--text-3)', text: 'tools_condition' }));
    const nds = {};
    for (const [id, [x, y, w, t]] of Object.entries(NP)) { nds[id] = svg('rect', { class: 'nd', x, y, width: w, height: 40, rx: 10 }); sv.append(nds[id], svg('text', { x: x + w / 2, y: y + 25, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--text)', text: t })); }
    const cks = [];
    sv.append(svg('text', { x: 10, y: 194, 'font-size': 10.5, fill: 'var(--text-3)', text: 'checkpoints:' }));
    for (let i = 0; i < 8; i++) { const c = svg('circle', { class: 'ck', cx: 90 + i * 18, cy: 190, r: 6 }); cks.push(c); sv.append(c); }
    const st = el('div', { class: 'st' });
    const view = el('div', {});
    const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
    const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
    root.append(el('div', { class: 'w-controls' }, seg(el, [['loop', 'plain loop'], ['graph', 'state graph (LangGraph-style)']], mode, (v) => { mode = v; reset(); }, 'Implementation')),
      el('div', { class: 'w-stage' }, view), st, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);
    function render() {
      const S = PL[mode], cur = k ? S[k - 1] : null;
      view.innerHTML = ''; view.append(mode === 'loop' ? code : sv);
      if (mode === 'loop') [...code.children].forEach((d, i) => { d.className = cur && cur.l.includes(i) ? (cur.bad ? 'bad' : 'on') : ''; });
      else {
        for (const [id, r] of Object.entries(nds)) r.setAttribute('class', 'nd' + (cur && cur.n === id ? (cur.wait ? ' wait' : ' on') : ''));
        for (const [id, p] of Object.entries(eds)) p.setAttribute('class', 'ed' + (cur && cur.e === id ? ' on' : ''));
        cks.forEach((c, i) => c.style.opacity = cur && i < cur.ck ? 1 : 0.12);
      }
      st.textContent = cur ? cur.st : (mode === 'loop' ? 'state: a Python list in this process' : 'state: rows in a checkpointer, keyed by thread_id');
      st.style.borderColor = cur && cur.err ? 'var(--err)' : '';
      narr.innerHTML = ''; narr.className = 'caption' + (cur && cur.err ? ' err' : '');
      narr.append(el('div', { class: 'n', text: `${k}/${S.length}` }), el('div', { class: 't', html: cur ? cur.cap : 'Pick an implementation and press <b>Play</b>.' }));
      bStep.disabled = k >= S.length;
    }
    const stop = () => { running = false; bPlay.textContent = '▶ Play'; };
    function reset() { gen++; stop(); k = reduced ? PL[mode].length : 0; render(); }
    function step() { if (k >= PL[mode].length) return false; k++; render(); return k < PL[mode].length; }
    bStep.addEventListener('click', () => { stop(); step(); });
    bReset.addEventListener('click', () => { gen++; stop(); k = 0; render(); });
    bPlay.addEventListener('click', async () => {
      if (running) { stop(); return; }
      if (k >= PL[mode].length) { k = 0; render(); }
      running = true; bPlay.textContent = '⏸ Pause'; const g = ++gen;
      while (running && g === gen) { if (!step()) break; await sleep(reduced ? 700 : 2200); }
      if (g === gen) stop();
    });
    reset();
  });

  /* Start-here widget: answer three questions, get a suggestion. */
  IA.widget('agent-frameworks-intro', (root, ctx) => {
    const { el } = ctx;
    style(el); root.classList.add('w-pyagf');
    const q = { pause: false, harness: false, typed: false };
    const out = el('div', { class: 'st' });
    function upd() {
      const r = [];
      if (q.pause) r.push('a graph runtime with a checkpointer (LangGraph) for a durable pause and resume');
      if (q.harness) r.push('the Claude Agent SDK for its built-in file and shell tools, subagents and permissions');
      if (q.typed) r.push('Pydantic AI (or Pydantic models in your own loop) for typed tools and outputs');
      out.textContent = r.length ? 'Consider: ' + r.join('; ') + '.' : 'A plain loop you own (~40 lines) is the best start.';
    }
    const box = (key, label) => { const i = el('input', { type: 'checkbox' }); i.addEventListener('change', () => { q[key] = i.checked; upd(); }); return el('label', { style: { display: 'block', margin: '4px 0' } }, i, ' ', label); };
    root.append(box('pause', 'Runs must pause for a human and survive restarts'), box('harness', 'The agent edits files or runs commands, like a coding agent'), box('typed', 'I mostly want validated, typed tool inputs and outputs'), out);
    upd();
  });
})();
