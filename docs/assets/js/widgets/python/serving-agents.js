/* Serving agents: a request timeline with lanes (client, FastAPI, model API, tool). Bars appear over time:
   streamed tokens, a tool call, a 429 with backoff, a tool timeout, and a long run moved to a background job. */
(function () {
  function style(el) {
    if (document.getElementById('w-pysrv-style')) return;
    document.head.append(el('style', { id: 'w-pysrv-style', text: `
.w-pysrv .lane{fill:var(--surface-2);stroke:var(--border)}
.w-pysrv .b{transition:opacity .3s}
.w-pysrv .b.model{fill:color-mix(in srgb,var(--accent) 40%,var(--surface))}
.w-pysrv .b.tool{fill:color-mix(in srgb,var(--ok) 40%,var(--surface))}
.w-pysrv .b.err{fill:color-mix(in srgb,var(--err) 35%,var(--surface));stroke:var(--err);stroke-width:1.5}
.w-pysrv .b.wait{fill:none;stroke:var(--warn);stroke-width:2;stroke-dasharray:5 4}
.w-pysrv .b.job{fill:color-mix(in srgb,var(--text-3) 30%,var(--surface))}
.w-pysrv .tk{fill:var(--accent)}
.w-pysrv .now{stroke:var(--text);stroke-width:1.5;stroke-dasharray:3 3}
.w-pysrv .log{font-family:var(--mono);font-size:12px;border:1px dashed var(--border);border-radius:10px;padding:8px 10px;white-space:pre-wrap;background:var(--surface);margin-top:8px;min-height:3.2em;overflow-wrap:anywhere}
.w-pysrv .rows{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px}
.w-pysrv .rows b{font-family:var(--mono)}
` }));
  }
  function seg(el, opts, cur, on, label) { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }); opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; }

  IA.widget('serving-agents', (root, ctx) => {
    const { el, svg, sleep, reduced } = ctx;
    style(el); root.classList.add('w-pysrv');
    const LANES = ['client', 'FastAPI', 'model API', 'tool'];
    const LY = (i) => 22 + i * 46, X0 = 92, W = 520;
    let scen = 'stream', k = 0, gen = 0, running = false;
    // each step: t (seconds, timeline now), add: [{lane, a, b, cls, label}], tokens: [lane, t...], log, cap
    const T = (lane, a, b, cls, label) => ({ lane, a, b, cls, label });
    const PLAN = {
      stream: { max: 10, steps: [
        { t: 0.2, add: [T(0, 0, 0.2, 'model', 'POST /chat')], log: 'POST /chat  →  200 text/event-stream', cap: 'The client posts and immediately gets a <code>200</code> with <code>text/event-stream</code>. The response stays open.' },
        { t: 1.6, add: [T(1, 0.2, 10, 'job', 'agent loop (async generator)'), T(2, 0.3, 1.6, 'model', 'messages.stream')], tok: [0.9, 1.1, 1.3, 1.5], log: 'event: token  data: {"text":"Let me check"}', cap: 'The loop calls <code>client.messages.stream</code>. Time to first token is under a second. Each text delta is yielded as an SSE frame.' },
        { t: 4.2, add: [T(3, 1.7, 4.0, 'tool', 'get_order (2.3 s)')], log: 'event: tool   data: {"name":"get_order","state":"running"}\n…\nevent: tool   data: {"name":"get_order","state":"done"}', cap: '<code>stop_reason: "tool_use"</code>. The server emits a <b>tool status event</b> so the UI shows “Looking up your order…” instead of a frozen cursor.' },
        { t: 7.0, add: [T(2, 4.1, 6.8, 'model', 'messages.stream')], tok: [4.9, 5.3, 5.7, 6.1, 6.5], log: 'event: token  data: {"text":"Order A17 shipped on…"}', cap: 'The second model call includes the tool result, and more tokens stream. Input tokens are higher now, because the whole conversation is re-sent. The cached prefix keeps that cheap.' },
        { t: 7.2, add: [], log: 'event: done   data: {}\nusage: in=6,120 (cache_read=4,800) out=310  ·  7.2 s  ·  $0.006', cap: 'Done in 7 s, well under the 55 s deadline. Tokens, cache hits and cost are logged per run.' }
      ] },
      retry: { max: 10, steps: [
        { t: 0.4, add: [T(0, 0, 0.2, 'model', 'POST /chat'), T(1, 0.2, 10, 'job', 'agent loop'), T(2, 0.2, 0.4, 'err', '429')], log: 'HTTP 429 rate_limit_error  retry-after: 2', cap: 'The model API answers <code>429</code>: this organization is over its rate limit. A tight retry loop would add even more load.' },
        { t: 2.4, add: [T(2, 0.4, 2.4, 'wait', 'backoff 2 s (retry-after)')], log: 'sleep 2.0 s (honoring retry-after)', cap: 'Back off. Honor <code>retry-after</code> if present; otherwise use exponential backoff with jitter. Meanwhile the client gets a <code>status</code> event: “busy, retrying…”.' },
        { t: 2.6, add: [T(2, 2.4, 2.6, 'err', '529')], log: 'HTTP 529 overloaded_error', cap: 'Next attempt: <code>529</code> (API overloaded). Also retryable.' },
        { t: 4.6, add: [T(2, 2.6, 4.6, 'wait', 'backoff ~2 s ± jitter')], log: 'sleep 1.9 s (base·2^n · jitter)', cap: 'Exponential backoff with random jitter, so thousands of clients don’t all retry at the same moment.' },
        { t: 6.8, add: [T(2, 4.6, 6.8, 'model', 'messages.stream ✓')], tok: [5.3, 5.7, 6.1, 6.5], log: '200 OK, streaming', cap: 'Third attempt succeeds. A retry <b>budget</b> (max attempts, max total wait) bounds the retries. Past it, fail the run with a clear error or fall back to another model.' }
      ] },
      timeout: { max: 10, steps: [
        { t: 1.5, add: [T(0, 0, 0.2, 'model', 'POST /chat'), T(1, 0.2, 10, 'job', 'agent loop'), T(2, 0.3, 1.5, 'model', 'messages.stream')], tok: [0.9, 1.2], log: 'stop_reason: tool_use  →  search_inventory', cap: 'The model asks for <code>search_inventory</code>, a slow legacy service.' },
        { t: 4.0, add: [T(3, 1.6, 4.0, 'wait', 'search_inventory … no reply')], log: 'tool running… (timeout 2.5 s)', cap: 'The tool hangs. Without a timeout, the whole run (and the user) waits until a proxy kills the connection.' },
        { t: 4.2, add: [T(3, 4.0, 4.2, 'err', 'timeout')], log: 'asyncio.timeout(2.5) → TimeoutError\ntool_result is_error: "inventory service timed out; try get_stock_cache"', cap: '<code>asyncio.timeout</code> cancels the call. The loop sends an <code>is_error</code> tool result instead of crashing.' },
        { t: 6.5, add: [T(2, 4.3, 5.4, 'model', 'messages.stream'), T(3, 5.5, 5.9, 'tool', 'get_stock_cache'), T(2, 6.0, 6.5, 'model', '…')], tok: [6.2, 6.4], log: 'model switched to get_stock_cache → answer', cap: 'The model adapts and uses the cached tool. The run deadline (55 s) still bounds the total.' }
      ] },
      job: { max: 10, steps: [
        { t: 0.3, add: [T(0, 0, 0.3, 'model', 'POST /research'), T(1, 0.1, 0.3, 'tool', 'enqueue')], log: '202 Accepted  {"job_id":"j_81f2","events":"/jobs/j_81f2/events"}', cap: 'Expected to take minutes, so the API enqueues a job and returns <code>202</code> and a job id. An <code>Idempotency-Key</code> header stops double submits.' },
        { t: 3.0, add: [T(1, 0.4, 10, 'job', 'worker: research job (checkpoint per step)'), T(2, 0.5, 2.0, 'model', 'step 1'), T(3, 2.1, 3.0, 'tool', 'search')], log: 'GET /jobs/j_81f2/events  →  id: 1..4', cap: 'A <b>worker</b> runs the loop. It saves a checkpoint after each step and appends events, which the client streams.' },
        { t: 4.5, add: [T(0, 3.2, 4.5, 'err', 'tab closed')], log: 'client disconnected (laptop lid closed)', cap: 'The user closes the laptop. The job keeps running, because it isn’t tied to the HTTP connection.' },
        { t: 8.0, add: [T(2, 3.1, 5.0, 'model', 'step 2'), T(3, 5.1, 6.0, 'tool', 'fetch'), T(2, 6.1, 8.0, 'model', 'step 3')], log: 'worker: steps 2–3 done; cost $0.21 of $1.00 budget', cap: 'The run continues under its budget (turns, tokens, dollars).' },
        { t: 9.5, add: [T(0, 8.4, 9.5, 'model', 'reconnect')], log: 'GET /jobs/j_81f2/events  Last-Event-ID: 4\n→ replays events 5..9, then live', cap: 'The client reconnects with <code>Last-Event-ID</code>. The server replays the missed events and continues live. After a worker crash, the job resumes from the last checkpoint. Idempotency keys make sure each tool side effect happens once.' }
      ] }
    };
    const sv = svg('svg', { viewBox: '0 0 620 210', role: 'img', 'aria-label': 'Timeline with lanes for client, FastAPI, model API and tool' });
    LANES.forEach((l, i) => sv.append(svg('rect', { class: 'lane', x: X0, y: LY(i), width: W, height: 36, rx: 6 }), svg('text', { x: X0 - 8, y: LY(i) + 22, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: 'var(--text-3)', text: l })));
    const axis = svg('g'); sv.append(axis);
    for (let s = 0; s <= 10; s += 2) axis.append(svg('text', { x: X0 + (s / 10) * W, y: 205, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--text-3)', text: s + 's' }));
    const dyn = svg('g'); sv.append(dyn);
    const now = svg('line', { class: 'now', y1: 14, y2: 194 }); sv.append(now);
    const log = el('div', { class: 'log' });
    const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
    const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
    root.append(el('div', { class: 'w-controls' }, seg(el, [['stream', 'stream + tool'], ['retry', '429 / 529 backoff'], ['timeout', 'tool timeout'], ['job', 'long run → job']], scen, (v) => { scen = v; reset(); }, 'Case')),
      el('div', { class: 'w-stage' }, sv), log, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);
    const X = (t) => X0 + (t / PLAN[scen].max) * W;
    function render() {
      const S = PLAN[scen].steps, cur = k ? S[k - 1] : null;
      dyn.innerHTML = '';
      S.slice(0, k).forEach((st) => {
        st.add.forEach((b) => {
          const w = Math.max(6, X(b.b) - X(b.a));
          dyn.append(svg('rect', { class: 'b ' + b.cls, x: X(b.a), y: LY(b.lane) + 6, width: w, height: 24, rx: 5 }));
          if (w > 40) dyn.append(svg('text', { x: X(b.a) + 6, y: LY(b.lane) + 22, 'font-size': 10.5, fill: b.cls === 'err' ? 'var(--err)' : 'var(--text)', text: b.label.length * 5.6 > w ? b.label.slice(0, Math.max(3, Math.floor(w / 5.8))) : b.label }));
        });
        (st.tok || []).forEach((t) => dyn.append(svg('circle', { class: 'tk', cx: X(t), cy: LY(0) + 18, r: 4 })));
      });
      const t = cur ? cur.t : 0;
      now.setAttribute('x1', X(t)); now.setAttribute('x2', X(t));
      log.textContent = cur ? cur.log : '(no request yet)';
      narr.innerHTML = ''; narr.className = 'caption';
      narr.append(el('div', { class: 'n', text: `${k}/${S.length}` }), el('div', { class: 't', html: cur ? cur.cap : 'Pick a case and press <b>Play</b>. Dots on the client lane are streamed tokens arriving.' }));
      bStep.disabled = k >= S.length;
    }
    const stop = () => { running = false; bPlay.textContent = '▶ Play'; };
    function reset() { gen++; stop(); k = reduced ? PLAN[scen].steps.length : 0; render(); }
    function step() { const n = PLAN[scen].steps.length; if (k >= n) return false; k++; render(); return k < n; }
    bStep.addEventListener('click', () => { stop(); step(); });
    bReset.addEventListener('click', () => { gen++; stop(); k = 0; render(); });
    bPlay.addEventListener('click', async () => {
      if (running) { stop(); return; }
      if (k >= PLAN[scen].steps.length) { k = 0; render(); }
      running = true; bPlay.textContent = '⏸ Pause'; const g = ++gen;
      while (running && g === gen) { if (!step()) break; await sleep(reduced ? 700 : 2200); }
      if (g === gen) stop();
    });
    reset();
  });

  /* Start-here widget: pick an expected run duration, see the recommended serving shape. */
  IA.widget('serving-agents-intro', (root, ctx) => {
    const { el } = ctx;
    style(el); root.classList.add('w-pysrv');
    const R = {
      s: ['< 10 s', 'Plain request/response or SSE', 'One model call or a short loop. A per-call timeout and retries on 429/529 are enough.'],
      m: ['10–60 s', 'Stream over SSE', 'Run the loop in the request and stream tokens and tool status. Set a deadline under the proxy timeout. Stop when the client disconnects.'],
      l: ['minutes+', 'Background job', 'Return 202 and a job id. A worker runs with checkpoints. Clients read an event stream that resumes with Last-Event-ID. Use idempotent tools and budgets.']
    };
    const out = el('div', { class: 'rows' });
    function show(v) { const [d, h, x] = R[v]; out.innerHTML = ''; out.append(el('b', { text: 'duration' }), el('span', { text: d }), el('b', { text: 'serve as' }), el('span', { text: h }), el('b', { text: 'why' }), el('span', { text: x })); }
    root.append(el('div', { class: 'w-controls' }, seg(el, [['s', 'seconds'], ['m', 'under a minute'], ['l', 'minutes']], 's', show, 'Expected run time')), out);
    show('s');
  });
})();
