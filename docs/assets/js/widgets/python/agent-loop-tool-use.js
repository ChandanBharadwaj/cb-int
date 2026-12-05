/* Agent loop: the trace of one question through call model → tool_use → run tools → tool_result → repeat,
   with the message list growing on the right. Runs: single tool, parallel tools, failing tool, runaway model (guard). */
(function () {
  function player(root, ctx, o) {
    const { el, sleep, reduced } = ctx;
    let scen = o.scen[0][0], S = o.plan(scen), k = 0, gen = 0, running = false;
    const seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Scenario' });
    o.scen.forEach(([v, l]) => { const b = el('button', { text: l, class: v === scen ? 'on' : '' }); b.addEventListener('click', () => { [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); scen = v; reset(); }); seg.append(b); });
    const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
    const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
    if (o.scen.length > 1) root.append(el('div', { class: 'w-controls' }, seg));
    root.append(o.stage, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);
    function render() {
      const cur = k ? S[k - 1] : null;
      o.draw(cur, S, k, scen);
      narr.innerHTML = ''; narr.className = 'caption' + (cur && cur.err ? ' err' : '');
      narr.append(el('div', { class: 'n', text: `${k}/${S.length}` }), el('div', { class: 't', html: cur ? cur.cap : o.idle }));
      bStep.disabled = k >= S.length;
    }
    const stop = () => { running = false; bPlay.textContent = '▶ Play'; };
    function reset() { gen++; stop(); S = o.plan(scen); k = reduced ? S.length : 0; render(); }
    function step() { if (k >= S.length) return false; k++; render(); return k < S.length; }
    bStep.addEventListener('click', () => { stop(); step(); });
    bReset.addEventListener('click', () => { gen++; stop(); S = o.plan(scen); k = 0; render(); });
    bPlay.addEventListener('click', async () => {
      if (running) { stop(); return; }
      if (k >= S.length) { k = 0; render(); }
      running = true; bPlay.textContent = '⏸ Pause'; const g = ++gen;
      while (running && g === gen) { if (!step()) break; await sleep(reduced ? 700 : 2000); }
      if (g === gen) stop();
    });
    reset();
  }

  function style(el) {
    if (document.getElementById('w-pyagl-style')) return;
    document.head.append(el('style', { id: 'w-pyagl-style', text: `
.w-pyagl .nd{fill:var(--surface);stroke:var(--border);stroke-width:1.5;transition:all .3s}
.w-pyagl .nd.on{stroke:var(--accent);stroke-width:3;fill:var(--accent-soft)}
.w-pyagl .nd.err{stroke:var(--err);stroke-width:3}
.w-pyagl .ar{stroke:var(--border);stroke-width:2;fill:none;transition:all .3s}
.w-pyagl .ar.on{stroke:var(--accent);stroke-width:3.5}
.w-pyagl .grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
@media (max-width:720px){.w-pyagl .grid{grid-template-columns:1fr}}
.w-pyagl .msgs{display:flex;flex-direction:column;gap:6px;font-family:var(--mono);font-size:12px}
.w-pyagl .m{border:1px solid var(--border);border-radius:8px;padding:5px 8px;background:var(--surface);overflow-wrap:anywhere}
.w-pyagl .m b{color:var(--text-3);font-weight:700;margin-right:6px}
.w-pyagl .m.as{background:var(--surface-2)}
.w-pyagl .m.new{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.w-pyagl .m.er{border-color:var(--err)}
.w-pyagl .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3);margin:0 0 4px}
` }));
  }

  IA.widget('agent-loop-tool-use', (root, ctx) => {
    const { el, svg } = ctx;
    style(el); root.classList.add('w-pyagl');
    const sv = svg('svg', { viewBox: '0 0 320 250', role: 'img', 'aria-label': 'Agent loop: your code, the model and the tools, connected in a cycle' });
    const N = { code: [110, 20, 'your loop', 'messages[]'], model: [10, 160, 'model', 'messages.create'], tools: [210, 160, 'tools', 'your functions'] };
    const nodes = {};
    const A = {
      call: svg('path', { class: 'ar', d: 'M120 78 L70 155', 'marker-end': 'url(#agl-h)' }),
      back: svg('path', { class: 'ar', d: 'M95 158 L140 80', 'marker-end': 'url(#agl-h)' }),
      run: svg('path', { class: 'ar', d: 'M200 78 L250 155', 'marker-end': 'url(#agl-h)' }),
      res: svg('path', { class: 'ar', d: 'M225 158 L180 80', 'marker-end': 'url(#agl-h)' })
    };
    sv.append(svg('defs', {}, svg('marker', { id: 'agl-h', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: 'var(--text-3)' }))));
    Object.values(A).forEach((a) => sv.append(a));
    for (const [id, [x, y, t, s]] of Object.entries(N)) {
      nodes[id] = svg('rect', { class: 'nd', x, y, width: 100, height: 54, rx: 10 });
      sv.append(nodes[id], svg('text', { x: x + 50, y: y + 24, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--text)', text: t }), svg('text', { x: x + 50, y: y + 42, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--text-3)', 'font-family': 'var(--mono)', text: s }));
    }
    const turnT = svg('text', { x: 160, y: 128, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--text-3)', text: '' });
    const stopT = svg('text', { x: 160, y: 245, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'var(--mono)', 'font-weight': 700, fill: 'var(--text)', text: '' });
    sv.append(turnT, stopT);
    const msgs = el('div', { class: 'msgs' });
    const stage = el('div', { class: 'grid' }, el('div', { class: 'w-stage' }, sv), el('div', {}, el('div', { class: 'lbl', text: 'messages[] sent on the next call' }), msgs));

    const U = (t) => ({ r: 'user', t }), AS = (t) => ({ r: 'assistant', t, as: true });
    function plan(s) {
      const P = [], M = [];
      const push = (o) => P.push(Object.assign({ msgs: M.slice() }, o));
      M.push(U('"Where is order A17, and is it insured?"'));
      push({ on: ['code'], turn: 'turn 0', cap: 'The conversation starts as one user message. The tool list (name, description, <code>input_schema</code>) is sent with every request.' });
      const turns = s === 'loop' ? 6 : 1;
      for (let i = 0; i < turns; i++) {
        push({ on: ['code', 'model'], ar: 'call', turn: `turn ${i}`, cap: `<code>client.messages.create(model="claude-sonnet-5-5", tools=tools, messages=messages)</code>: the <b>whole</b> list (${M.length} messages) is re-sent. The model is stateless.` });
        if (s === 'parallel') {
          M.push(AS('tool_use get_order{A17} id=t1 · tool_use get_policy{A17} id=t2'));
          push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "tool_use"', cap: 'Two <code>tool_use</code> blocks in one turn: <b>parallel tool use</b>. Append the assistant content unchanged.' });
          push({ on: ['code', 'tools'], ar: 'run', cap: 'Your loop runs both tools concurrently (e.g. an <code>asyncio.TaskGroup</code>): ~1 round trip instead of 2.' });
          M.push(U('tool_result t1: {"status":"shipped"} · tool_result t2: {"insured":true}'));
          push({ on: ['tools', 'code'], ar: 'res', cap: 'Both results go back in <b>one</b> user message, each tagged with its <code>tool_use_id</code>.' });
        } else if (s === 'error') {
          M.push(AS('tool_use get_order{"order_id":"17"} id=t1'));
          push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "tool_use"', cap: 'The model asks for <code>get_order</code> but drops the “A” prefix.' });
          push({ on: ['code', 'tools'], ar: 'run', err: true, nerr: 'tools', cap: 'The tool raises <code>LookupError</code>. Your loop catches it instead of crashing the run.' });
          M.push(Object.assign(U('tool_result t1 is_error:true "order 17 not found; ids look like A123"'), { er: true }));
          push({ on: ['tools', 'code'], ar: 'res', cap: 'The error goes back as a <code>tool_result</code> with <code>is_error: true</code> and a helpful message.' });
          push({ on: ['code', 'model'], ar: 'call', turn: 'turn 1', cap: 'Call again with the error in context.' });
          M.push(AS('tool_use get_order{"order_id":"A17"} id=t2'));
          push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "tool_use"', cap: 'The model corrects its own input.' });
          push({ on: ['code', 'tools'], ar: 'run', cap: 'This time the lookup succeeds.' });
          M.push(U('tool_result t2: {"status":"shipped","insured":true}'));
          push({ on: ['tools', 'code'], ar: 'res', cap: 'Result appended.' });
        } else if (s === 'single') {
          M.push(AS('text "Let me check." · tool_use get_order{A17} id=t1'));
          push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "tool_use"', cap: 'The model answers with a <code>tool_use</code> block: a tool call request. Nothing has run yet.' });
          push({ on: ['code', 'tools'], ar: 'run', cap: 'Your code looks up <code>get_order</code> and calls it with <code>block.input</code>.' });
          M.push(U('tool_result t1: {"status":"shipped","insured":true}'));
          push({ on: ['tools', 'code'], ar: 'res', cap: 'Append the assistant turn, then a user message with the <code>tool_result</code> for id <code>t1</code>.' });
        } else {
          M.push(AS(`tool_use search{"q":"A17 insurance v${i}"} id=t${i}`));
          push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "tool_use"', cap: i ? `Turn ${i}: another search with a slightly different query. Input tokens keep growing.` : 'The model searches…' });
          M.push(U(`tool_result t${i}: "0 results"`));
          push({ on: ['tools', 'code'], ar: 'res', cap: 'An unhelpful result leads the model to rephrase and search again.' });
        }
      }
      if (s === 'loop') {
        push({ on: ['code'], err: true, nerr: 'code', stop: 'MAX_TURNS=6 reached', cap: 'The <b>max-iteration guard</b> trips. Return a clear partial answer, log it and alert. Without the guard, this run would keep spending tokens until the deadline.' });
        return P;
      }
      push({ on: ['code', 'model'], ar: 'call', turn: 'final call', cap: 'Call the model again with the results in context.' });
      M.push(AS('text "Order A17 has shipped and is insured."'));
      push({ on: ['model', 'code'], ar: 'back', stop: 'stop_reason: "end_turn"', cap: '<code>end_turn</code>: the content is a final answer. The loop exits and returns the text.' });
      return P;
    }
    function draw(cur) {
      for (const [id, r] of Object.entries(nodes)) r.setAttribute('class', 'nd' + (cur && cur.on.includes(id) ? (cur.nerr === id ? ' err' : ' on') : ''));
      for (const [id, a] of Object.entries(A)) a.setAttribute('class', 'ar' + (cur && cur.ar === id ? ' on' : ''));
      turnT.textContent = cur && cur.turn ? cur.turn : '';
      stopT.textContent = cur && cur.stop ? cur.stop : '';
      stopT.setAttribute('fill', cur && cur.err ? 'var(--err)' : 'var(--text)');
      msgs.innerHTML = '';
      const list = cur ? cur.msgs : [U('"Where is order A17, and is it insured?"')];
      const prev = cur && cur.prevLen;
      list.forEach((m, i) => msgs.append(el('div', { class: 'm' + (m.as ? ' as' : '') + (m.er ? ' er' : '') + (cur && i === list.length - 1 && list.length > 1 ? ' new' : '') }, el('b', { text: m.r }), m.t)));
      void prev;
    }
    player(root, ctx, { scen: [['single', 'one tool'], ['parallel', 'parallel tools'], ['error', 'tool error'], ['loop', 'runaway → guard']], plan, draw, stage, idle: 'Pick a run, then press <b>Play</b> or <b>Step</b>.' });
  });

  /* Start-here widget: click a block type to see its JSON shape. */
  IA.widget('agent-loop-tool-use-intro', (root, ctx) => {
    const { el } = ctx;
    style(el); root.classList.add('w-pyagl');
    const SH = {
      'tool schema': '{"name": "get_order",\n "description": "Look up an order by id",\n "input_schema": {"type": "object",\n   "properties": {"order_id": {"type": "string"}},\n   "required": ["order_id"]}}',
      'tool_use (from model)': '{"type": "tool_use",\n "id": "toolu_01A...",\n "name": "get_order",\n "input": {"order_id": "A17"}}',
      'tool_result (from you)': '{"role": "user", "content": [\n  {"type": "tool_result",\n   "tool_use_id": "toolu_01A...",\n   "content": "{\\"status\\": \\"shipped\\"}"}]}',
      'final answer': '{"stop_reason": "end_turn",\n "content": [{"type": "text",\n   "text": "Order A17 has shipped."}]}'
    };
    const out = el('pre', { class: 'm', style: { margin: '8px 0 0', whiteSpace: 'pre-wrap', fontFamily: 'var(--mono)', fontSize: '12px' } });
    const seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Block type' });
    Object.keys(SH).forEach((k, i) => { const b = el('button', { text: k, class: i ? '' : 'on' }); b.addEventListener('click', () => { [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); out.textContent = SH[k]; }); seg.append(b); });
    out.textContent = SH['tool schema'];
    root.append(el('div', { class: 'w-controls' }, seg), out, el('div', { class: 'tiny', style: { marginTop: '6px', color: 'var(--text-3)' }, text: 'The id links each result to its tool call. The model reads the schema; your code does the work.' }));
  });
})();
