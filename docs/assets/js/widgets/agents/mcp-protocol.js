/* Message-level simulator: one MCP tool call, session protocol (2025-11-25) vs stateless (2026-07-28), N replicas. */
IA.widget('mcp-protocol', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-mcpp-style')) document.head.append(el('style', { id: 'w-mcpp-style', html: `
.w-mcpp-o { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-bottom: 10px; }
.w-mcpp-o > div > .tiny { margin-bottom: 4px; }
.w-mcpp-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 12px; margin-top: 10px; }
.w-mcpp-g > * { min-width: 0; }
.w-mcpp-l { display: grid; gap: 5px; align-content: start; }
.w-mcpp-r { display: flex; gap: 8px; align-items: center; width: 100%; text-align: left; font: inherit; font-size: 12.5px; color: var(--text); padding: 7px 9px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface-2); cursor: pointer; }
.w-mcpp-r.on { border-color: var(--accent); background: var(--accent-soft); }
.w-mcpp-r code { flex: 1; min-width: 0; overflow-wrap: anywhere; background: none; border: 0; padding: 0; }
.w-mcpp-s { font-family: var(--mono); font-weight: 700; }
.w-mcpp-s.ok { color: var(--ok); } .w-mcpp-s.err { color: var(--err); }
.w-mcpp-p { margin: 0; font-family: var(--mono); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; border: 1px solid var(--border); border-radius: 10px; padding: 10px; background: var(--surface-2); color: var(--text); min-height: 190px; }
` }));
  const S = { client: 'new', server: 'both', lb: 'rr', n: 2, ask: false, restart: false, shared: false };
  const NAME = ['A', 'B', 'C'];
  let msgs = [], at = -1, playing = false, run = 0;
  const J = (o) => JSON.stringify(o, null, 1).replace(/\n\s*/g, ' ');

  /* Everything the widget shows comes from this function. */
  function simulate() {
    const reps = NAME.slice(0, S.n).map((name, i) => ({ name, sessions: [], key: S.shared ? 'shared' : 'own-' + (i + 1) }));
    const out = [];
    let turn = 0, id = 0;
    const pick = () => (S.lb === 'sticky' ? reps[0] : reps[turn++ % reps.length]);
    const push = (r, m) => out.push({ rep: r.name, mem: reps.map((x) => ({ s: [...x.sessions], k: x.key })), ...m });
    const restart = (r) => { r.sessions = []; if (!S.shared) r.key = r.key + '′'; out.push({ note: true, rep: r.name, method: `pod ${r.name} restarts`, ok: true, mem: reps.map((x) => ({ s: [...x.sessions], k: x.key })), req: '', res: '', why: `Pod ${r.name} comes back empty: sessions in memory are gone${S.shared ? '. The state key is the same as before, because it comes from the secret store' : ', and it has made a new random state key'}.` }); };
    const V = S.client === 'new' ? '2026-07-28' : '2025-11-25';

    if (S.client === 'old' && S.server === 'new') {
      push(pick(), { method: 'initialize', status: 400, ok: false, req: 'POST /mcp\n' + J({ id: 1, method: 'initialize', params: { protocolVersion: V } }), res: 'HTTP 400\nerror: the request does not carry a supported 2026-07-28 version', why: 'The old client opens with a handshake that this server no longer knows. An old client has no way to move forward on its own. Serve both generations until such clients are gone.' });
      return out;
    }
    if (S.client === 'new' && S.server === 'old') {
      push(pick(), { method: 'tools/call', status: 400, ok: false, req: `POST /mcp\nMCP-Protocol-Version: ${V}\n` + J({ id: 1, method: 'tools/call' }), res: 'HTTP 400\n(no modern error code in the body)', why: 'The old server expects initialize first. The body is not a recognised modern error, so a client that speaks both generations would now fall back to initialize. A new-only client has to stop.' });
      return out;
    }

    if (V === '2026-07-28') {
      const call = (r, extra, m) => push(r, { method: 'tools/call', req: `POST /mcp\nMCP-Protocol-Version: ${V}\nMcp-Method: tools/call\nMcp-Name: release_payment\n` + J({ id: ++id, method: 'tools/call', params: { name: 'release_payment', arguments: { case_id: 'PC-1042' }, ...extra, _meta: { '…/protocolVersion': V, '…/clientCapabilities': { elicitation: {} } } } }), ...m });
      const done = 'HTTP 200\n' + J({ result: { resultType: 'complete', content: [{ type: 'text', text: 'PC-1042 released' }], isError: false } });
      if (!S.ask) {
        call(pick(), {}, { status: 200, ok: true, res: done, why: 'Version, capabilities and token are all in the request. This replica needs to remember nothing.' });
        if (S.restart) restart(reps[0]);
        call(pick(), {}, { status: 200, ok: true, res: done, why: 'A second, independent call. It does not matter which replica gets it, or whether a pod was restarted in between.' });
        return out;
      }
      const r1 = pick(), key = r1.key;
      call(r1, {}, { status: 200, ok: true, label: 'input_required', res: 'HTTP 200\n' + J({ result: { resultType: 'input_required', inputRequests: { ok: { method: 'elicitation/create', params: { message: 'Release PC-1042: EUR 48,200?' } } }, requestState: `sealed with key “${key}”` } }), why: `Replica ${r1.name} needs an answer from the user. It ends the request and packs its context into requestState, sealed with key “${key}”. It keeps nothing itself.` });
      if (S.restart) restart(r1);
      const r2 = pick(), good = r2.key === key;
      call(r2, { inputResponses: { ok: { action: 'accept', content: { release: true } } }, requestState: `sealed with key “${key}”` }, good
        ? { status: 200, ok: true, res: done, why: `The client sent the same call again with a new id and the answer. Replica ${r2.name} opens the state, checks that it belongs to this user and call, and finishes.` }
        : { status: 200, ok: false, label: '-32602', res: J({ error: { code: -32602, message: 'Invalid or expired requestState' } }), why: `Replica ${r2.name} has key “${r2.key}” and cannot open a state sealed with “${key}”. The user already said yes and has to start again. Give all replicas one shared key.` });
      return out;
    }

    /* 2025-11-25: handshake, session in the memory of one replica */
    const first = pick();
    first.sessions.push('s-7f');
    push(first, { method: 'initialize', status: 200, ok: true, req: 'POST /mcp\n' + J({ id: ++id, method: 'initialize', params: { protocolVersion: V, capabilities: { elicitation: {} } } }), res: 'HTTP 200\nMcp-Session-Id: s-7f\n' + J({ result: { protocolVersion: V, capabilities: { tools: {} } } }), why: `Replica ${first.name} creates session s-7f in its own memory. The other replicas do not know about it.` });
    const legacy = (method, body, okMsg, status, res, extra) => {
      const r = pick(), hit = r.sessions.includes('s-7f');
      push(r, { method, req: `POST /mcp\nMcp-Session-Id: s-7f\nMCP-Protocol-Version: ${V}\n` + J(body), ...(hit ? { status, ok: true, res, why: okMsg, ...extra } : { status: 404, ok: false, res: 'HTTP 404\n' + J({ error: { code: -32600, message: 'Session not found' } }), why: `Replica ${r.name} has no session s-7f in its memory. By the specification the client must now start again with initialize, and may land on another replica again.` }) });
      return hit ? r : null;
    };
    const okText = 'HTTP 200\n' + J({ result: { content: [{ type: 'text', text: 'PC-1042 released' }], isError: false } });
    legacy('notifications/initialized', { method: 'notifications/initialized' }, 'The handshake is complete.', 202, 'HTTP 202 (no body)');
    const callBody = () => ({ id: ++id, method: 'tools/call', params: { name: 'release_payment', arguments: { case_id: 'PC-1042' } } });
    if (!S.ask) {
      if (S.restart) restart(first);
      for (let i = 0; i < 2; i++) legacy('tools/call', callBody(), 'The request reached the replica that holds the session. This is why the error looks random: some calls work.', 200, okText);
      return out;
    }
    const r = legacy('tools/call', callBody(), 'The server sends its question down the open stream and waits. The call, the stream and the session all live in this one pod.', 200, 'HTTP 200, text/event-stream (stays open)\n' + J({ id: 91, method: 'elicitation/create', params: { message: 'Release PC-1042: EUR 48,200?' } }), { label: 'asks user' });
    if (!r) return out;
    if (S.restart) restart(r);
    legacy('answer to id 91', { id: 91, result: { action: 'accept', content: { release: true } } }, 'The answer reached the waiting pod. The result comes back on the stream that was open all the time.', 202, 'HTTP 202, then on the open stream:\n' + okText);
    return out;
  }

  /* ---- drawing ---- */
  const opts = el('div', { class: 'w-mcpp-o' });
  const seg = (label, key, items) => {
    const box = el('div', { class: 'seg', role: 'group', 'aria-label': label }, items.map(([t, v]) => el('button', { text: t, class: S[key] === v ? 'on' : '', 'aria-pressed': String(S[key] === v), onclick: (e) => { S[key] = v; [...box.children].forEach((c) => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); reset(); } })));
    return el('div', {}, el('div', { class: 'tiny', text: label }), box);
  };
  opts.append(
    seg('Client speaks', 'client', [['2025-11-25', 'old'], ['2026-07-28', 'new']]),
    seg('Server speaks', 'server', [['old only', 'old'], ['new only', 'new'], ['both', 'both']]),
    seg('Replicas', 'n', [['1', 1], ['2', 2], ['3', 3]]),
    seg('Load balancer', 'lb', [['round robin', 'rr'], ['sticky', 'sticky']]),
    seg('The tool', 'ask', [['just runs', false], ['asks the user', true]]),
    seg('A pod restarts midway', 'restart', [['no', false], ['yes', true]]),
    seg('State key', 'shared', [['one per pod', false], ['shared', true]]));
  const pic = el('div', { style: { maxWidth: '560px', margin: '0 auto' } });
  const list = el('div', { class: 'w-mcpp-l' }), raw = el('pre', { class: 'w-mcpp-p', tabindex: '0', 'aria-label': 'Message text' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const step = el('button', { class: 'btn primary', text: 'Step ›', onclick: () => { stop(); go(at + 1 >= msgs.length ? -1 : at + 1); } });
  const play = el('button', { class: 'btn', text: '▶ Play', onclick: async () => {
    if (playing) return stop();
    playing = true; play.textContent = '❚❚ Pause'; const me = ++run;
    if (at >= msgs.length - 1) go(-1);
    while (playing && me === run && at < msgs.length - 1) { go(at + 1); await sleep(reduced ? 2200 : 1700); }
    if (me === run) stop();
  } });
  const stop = () => { playing = false; run++; play.textContent = '▶ Play'; };

  function picture() {
    const m = msgs[at], mem = m ? m.mem : NAME.slice(0, S.n).map((_, i) => ({ s: [], k: S.shared ? 'shared' : 'own-' + (i + 1) }));
    const s = svg('svg', { viewBox: '0 0 380 176', width: '100%', role: 'img', 'aria-label': m ? `${m.method}, replica ${m.rep}, ${m.ok ? 'works' : 'fails'}` : 'Client, load balancer and replicas' });
    const text = (x, y, t, o = {}) => { const n = svg('text', { x, y, 'font-size': 10.5, fill: 'var(--text)', ...o }); n.textContent = t; s.append(n); };
    const box = (x, y, w, h, hot, col) => s.append(svg('rect', { x, y, width: w, height: h, rx: 8, fill: hot ? 'var(--accent-soft)' : 'var(--surface-2)', stroke: hot ? col : 'var(--border)', 'stroke-width': hot ? 2 : 1 }));
    const col = m && !m.ok ? 'var(--err)' : 'var(--accent)';
    const ry = (i) => 88 + (i - (S.n - 1) / 2) * 56;
    const target = m ? NAME.indexOf(m.rep) : -1, wire = m && !m.note;
    s.append(svg('path', { d: 'M78 88 H132', stroke: wire ? col : 'var(--edge)', 'stroke-width': wire ? 2.5 : 1.5, fill: 'none' }));
    for (let i = 0; i < S.n; i++) s.append(svg('path', { d: `M196 88 C 220 88 214 ${ry(i)} 240 ${ry(i)}`, stroke: wire && i === target ? col : 'var(--edge)', 'stroke-width': wire && i === target ? 2.5 : 1.5, fill: 'none' }));
    box(4, 66, 74, 44); text(41, 85, 'Client', { 'text-anchor': 'middle', 'font-weight': 700 }); text(41, 100, S.client === 'new' ? '2026-07-28' : '2025-11-25', { 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--text-2)' });
    box(132, 66, 64, 44); text(164, 85, 'Balancer', { 'text-anchor': 'middle', 'font-weight': 700 }); text(164, 100, S.lb === 'rr' ? 'next one' : 'sticky', { 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--text-2)' });
    for (let i = 0; i < S.n; i++) {
      box(240, ry(i) - 24, 136, 48, i === target, col);
      text(250, ry(i) - 8, 'Replica ' + NAME[i], { 'font-weight': 700 });
      text(250, ry(i) + 5, 'sessions: ' + (mem[i].s.join(', ') || 'none'), { 'font-size': 9.5, fill: 'var(--text-2)' });
      text(250, ry(i) + 17, 'state key: ' + mem[i].k, { 'font-size': 9.5, fill: 'var(--text-2)' });
    }
    if (m && !m.note) text(105, 58, m.ok ? '✓' : '✕', { 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: m.ok ? 'var(--ok)' : 'var(--err)' });
    pic.innerHTML = ''; pic.append(s);
  }
  function go(i) {
    at = i; const m = msgs[at];
    list.innerHTML = '';
    msgs.forEach((x, k) => {
      if (k > at) return;
      list.append(el('button', { class: 'w-mcpp-r' + (k === at ? ' on' : ''), onclick: () => { stop(); go2(k); }, 'aria-label': `Message ${k + 1}: ${x.method}` }, el('span', { class: 'pill', text: x.rep }), el('code', { text: x.method }), x.note ? null : el('span', { class: 'w-mcpp-s ' + (x.ok ? 'ok' : 'err'), text: x.label || String(x.status) })));
    });
    if (at < 0) list.append(el('div', { class: 'tiny', text: `${msgs.length} step${msgs.length === 1 ? '' : 's'} in this set-up. Press “Step”.` }));
    show(m);
    step.textContent = at >= msgs.length - 1 ? '↺ Again' : 'Step ›';
  }
  function go2(k) { const keep = at; at = k; [...list.children].forEach((c, i) => c.classList.toggle('on', i === k)); show(msgs[k]); at = keep; }
  function show(m) {
    picture();
    raw.textContent = m ? (m.note ? '(no message: this happens inside the cluster)' : `→ request\n${m.req}\n\n← reply\n${m.res}`) : 'The message text appears here.';
    const last = at === msgs.length - 1 && m === msgs[at], bad = msgs.filter((x) => !x.ok).length;
    cap.className = 'caption' + (m ? (m.ok ? (last && bad ? ' warn' : ' ok') : ' err') : '');
    cap.children[0].textContent = m ? `Step ${msgs.indexOf(m) + 1} of ${msgs.length}` : 'Ready';
    cap.children[1].textContent = (m ? m.why : 'One user wants to release a held payment. Try the same set-up with both protocol versions.') + (last ? (bad ? ` Result: ${bad} failed request${bad > 1 ? 's' : ''} in this run.` : ' Result: everything worked.') : '');
  }
  function reset() { stop(); msgs = simulate(); go(-1); }
  root.append(opts, pic, el('div', { class: 'w-controls', style: { justifyContent: 'center' } }, step, play), cap, el('div', { class: 'w-mcpp-g' }, list, raw));
  reset();
});
