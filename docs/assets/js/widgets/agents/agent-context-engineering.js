/* Context window over 14 turns. The request is a list of blocks; the cache reuses the common start of two requests in a row. All numbers illustrative. */
IA.widget('agent-context-engineering', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ace-style')) document.head.append(el('style', { id: 'w-ace-style', html: `
.w-ace-p { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px 14px; margin-bottom: 12px; }
.w-ace-p > div > .tiny { margin-bottom: 4px; } .w-ace-p .seg button { font-size: 12.5px; }
.w-ace-ch { position: relative; height: 190px; display: flex; align-items: flex-end; gap: 3px; border-bottom: 1px solid var(--border); }
.w-ace-ch button { flex: 1 1 0; min-width: 0; height: 100%; padding: 0; border: 0; background: none; display: flex; flex-direction: column; justify-content: flex-end; cursor: pointer; border-radius: 5px 5px 0 0; }
.w-ace-ch button.on { background: var(--accent-soft); } .w-ace-ch button:focus-visible { outline: 2px solid var(--accent); }
.w-ace-ch i { display: block; width: 100%; } .w-ace-ch .f { background: var(--accent-2); border-radius: 3px 3px 0 0; } .w-ace-ch .c { background: var(--accent); opacity: .55; } .w-ace-ch .x { background: var(--err); }
.w-ace-ln { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--text-3); pointer-events: none; } .w-ace-ln span { position: absolute; left: 0; bottom: 1px; font-size: 11px; color: var(--text-3); background: var(--surface); padding: 0 3px; }
.w-ace-n { display: flex; gap: 3px; margin-bottom: 10px; } .w-ace-n span { flex: 1 1 0; text-align: center; font-size: 11px; color: var(--text-3); } .w-ace-n .on { color: var(--accent); font-weight: 700; }
.w-ace-k { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--text-2); margin-bottom: 10px; } .w-ace-k i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
.w-ace-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; margin-top: 12px; } @media (max-width: 760px) { .w-ace-g { grid-template-columns: minmax(0, 1fr); } }
.w-ace-r { display: grid; grid-template-columns: 116px minmax(0, 1fr) 54px; gap: 8px; align-items: center; font-size: 12.5px; color: var(--text-2); padding: 3px 0; } .w-ace-r b { font-family: var(--mono); font-weight: 500; text-align: right; } .w-ace-r i { display: block; height: 11px; border-radius: 4px; background: var(--accent); opacity: .75; min-width: 2px; }
.w-ace-f { border: 1px solid var(--border); border-left: 4px solid var(--text-3); border-radius: 9px; padding: 7px 10px; font-size: 13px; color: var(--text-2); margin-bottom: 7px; background: var(--surface); } .w-ace-f b { color: var(--text); } .w-ace-f.ok { border-left-color: var(--ok); } .w-ace-f.bad { border-left-color: var(--err); } .w-ace-f.mid { border-left-color: var(--warn); }
` }));
  const N = 14, WINDOW = 40000, BUDGET = 24000, TOP = 46000, RATE = 0.1;
  const S = { clock: 'front', res: 'full', over: 'compact', notes: 'no', t: 12 };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  function simulate(p) {
    const R = p.res === 'full' ? 3000 : 500, out = [];
    let hist = [{ id: 'user', k: 'User message', tok: 200, facts: ['rule'] }], prev = [], paid = 0, gen = 0;
    const sum = (a) => a.reduce((s, b) => s + b.tok, 0);
    for (let t = 1; t <= N; t++) {
      const clock = { id: 'clock' + t, k: 'Time', tok: 20, facts: [] };
      const build = () => {
        const a = [{ id: 'tools', k: 'Tool definitions', tok: 3000, facts: [] }];
        if (p.clock === 'front') a.push(clock);
        a.push({ id: 'sys', k: 'System prompt', tok: 1500, facts: [] }, ...hist);
        if (p.notes === 'yes') a.push({ id: 'notes' + t, k: 'Pinned facts', tok: 120, facts: ['rule'].concat(t > 2 ? ['find'] : [], t > 8 ? ['new'] : t > 3 ? ['old'] : []) });
        if (p.clock === 'end') a.push(clock);
        return a;
      };
      let req = build(), event = '';
      if (sum(req) > BUDGET && p.over === 'clear') {
        const res = hist.filter((b) => b.k === 'Tool results' && !b.cleared);
        res.slice(0, -3).forEach((b) => { const i = hist.indexOf(b); hist[i] = { id: b.id + 'x', k: 'Tool results', tok: 30, facts: [], gone: b.facts, cleared: true }; });
        event = 'clear'; req = build();
      } else if (sum(req) > BUDGET && p.over === 'compact') {
        paid += sum(req) * RATE;                                    // the extra call that writes the summary reads the cached context once
        const cut = Math.max(0, hist.length - 4), old = hist.slice(0, cut), seen = old.flatMap((b) => b.facts);
        hist = [{ id: 'sum' + (++gen), k: 'Summary', tok: 500, facts: seen.includes('new') ? ['new'] : seen.includes('old') ? ['old'] : [] }, ...hist.slice(cut)];
        event = 'compact'; req = build();
      }
      const total = sum(req);
      let cached = 0;
      for (let i = 0; i < req.length && prev[i] && prev[i].id === req[i].id; i++) cached += req[i].tok;
      const dead = total > WINDOW;
      if (!dead) paid += total - cached + cached * RATE;
      const has = (f) => req.some((b) => b.facts.includes(f)), gone = (f) => req.some((b) => (b.gone || []).includes(f));
      out.push({ t, total, cached, event, dead, paid, req, facts: {
        rule: has('rule') ? 'ok' : 'lost',
        find: t < 3 ? 'none' : has('find') ? 'ok' : gone('find') ? 'refetch' : 'lost',
        status: t < 4 ? 'none' : p.notes === 'yes' ? 'ok' : has('old') && has('new') ? 'two' : t > 8 && !has('new') ? (gone('new') ? 'refetch' : 'lost') : has('new') || has('old') ? 'ok' : gone('old') ? 'refetch' : 'lost' } });
      if (dead) { for (let u = t + 1; u <= N; u++) out.push({ t: u, total: 0, cached: 0, dead: true, after: true, paid, req: [], facts: {} }); break; }
      prev = req;
      hist = hist.concat({ id: 'a' + t, k: 'Model replies', tok: 150, facts: [] }, { id: 'r' + t, k: 'Tool results', tok: R, facts: t === 2 ? ['find'] : t === 3 ? ['old'] : t === 8 ? ['new'] : [] });
    }
    return out;
  }

  const seg = (label, key, opts) => {
    const box = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, text]) => { const b = el('button', { type: 'button', text }); b.dataset.v = v; b.addEventListener('click', () => { S[key] = v; draw(); }); box.append(b); });
    box.sync = () => [...box.children].forEach((b) => { const on = b.dataset.v === S[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    return [el('div', {}, el('div', { class: 'tiny', text: label }), box), box];
  };
  const ctl = [seg('Where is the current time?', 'clock', [['front', 'Near the start'], ['end', 'At the end']]), seg('Size of a tool result', 'res', [['full', 'Everything: 3,000'], ['small', 'Needed fields: 500']]),
    seg('When the budget is reached', 'over', [['none', 'Do nothing'], ['clear', 'Clear old results'], ['compact', 'Summarise']]), seg('Pin facts in code?', 'notes', [['no', 'No'], ['yes', 'Yes']])];
  const chart = el('div', { class: 'w-ace-ch', role: 'group', 'aria-label': 'Tokens sent per turn' }), nums = el('div', { class: 'w-ace-n', 'aria-hidden': 'true' }), parts = el('div'), facts = el('div'), stat = el('div', { class: 'tiny' });
  const back = el('button', { type: 'button', class: 'btn', text: '← Turn' }), next = el('button', { type: 'button', class: 'btn primary', text: 'Turn →' }), best = el('button', { type: 'button', class: 'btn', text: 'Set all good choices' });
  back.addEventListener('click', () => { S.t = Math.max(1, S.t - 1); draw(); }); next.addEventListener('click', () => { S.t = S.t === N ? 1 : S.t + 1; draw(); });
  best.addEventListener('click', () => { Object.assign(S, { clock: 'end', res: 'small', over: 'clear', notes: 'yes' }); draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Choose the four policies, then click a column or step through the turns.' }), el('div', { class: 'w-ace-p' }, ctl.map((c) => c[0])),
    chart, nums, el('div', { class: 'w-ace-k' }, el('span', { html: '<i style="background:var(--accent);opacity:.55"></i>reused from the cache' }), el('span', { html: '<i style="background:var(--accent-2)"></i>processed as new' }), el('span', { text: 'Height = tokens sent in that turn' })),
    el('div', { class: 'w-controls', style: { margin: 0 } }, back, next, best, stat), el('div', { class: 'w-ace-g' }, el('div', {}, el('div', { class: 'tiny', text: 'What this request contains' }), parts), el('div', {}, el('div', { class: 'tiny', style: { marginBottom: '4px' }, text: 'Can the model still see it?' }), facts))), cap);

  const TXT = {
    rule: ['“Do not contact the beneficiary” (user, turn 1)', { ok: 'Visible.', lost: 'Gone. Nothing in the request shows that there ever was a rule.' }],
    find: ['“Account number differs in one digit” (tool, turn 2)', { none: 'Not found yet.', ok: 'Visible.', refetch: 'Removed, but the marker says how to fetch it again. Costs one more call.', lost: 'Gone. The agent will search again or guess.' }],
    status: ['Payment status (PENDING in turn 3, RETURNED in turn 8)', { none: 'Not read yet.', ok: 'One current value.', two: 'Two versions in the window. The model has to guess which one is current.', refetch: 'Removed, can be read again. For a status that is even better.', lost: 'Gone.' }]
  };
  function draw() {
    ctl.forEach((c) => c[1].sync());
    const sim = simulate(S), cur = sim[S.t - 1];
    chart.innerHTML = ''; nums.innerHTML = '';
    [[WINDOW, 'window 40,000'], [BUDGET, 'working budget 24,000']].forEach(([v, l]) => chart.append(el('div', { class: 'w-ace-ln', style: { bottom: (v / TOP * 100) + '%' } }, el('span', { text: l }))));
    sim.forEach((r) => {
      const h = (v) => (v / TOP * 100) + '%';
      const b = el('button', { type: 'button', class: r.t === S.t ? 'on' : '', 'aria-label': `Turn ${r.t}: ${r.after ? 'not reached' : fmt(r.total) + ' tokens, ' + fmt(r.cached) + ' from cache'}` },
        r.after ? null : r.dead ? el('i', { class: 'x', style: { height: h(r.total) } }) : [el('i', { class: 'f', style: { height: h(r.total - r.cached) } }), el('i', { class: 'c', style: { height: h(r.cached) } })]);
      b.addEventListener('click', () => { S.t = r.t; draw(); });
      chart.append(b); nums.append(el('span', { class: r.t === S.t ? 'on' : '', text: r.event ? r.t + '*' : r.t }));
    });
    parts.innerHTML = ''; facts.innerHTML = '';
    const kinds = ['Tool definitions', 'System prompt', 'User message', 'Summary', 'Model replies', 'Tool results', 'Pinned facts', 'Time'];
    kinds.forEach((k) => { const v = cur.req.filter((b) => b.k === k).reduce((s, b) => s + b.tok, 0); if (v) parts.append(el('div', { class: 'w-ace-r' }, el('span', { text: k }), el('span', {}, el('i', { style: { width: (v / cur.total * 100) + '%' } })), el('b', { text: fmt(v) }))); });
    if (cur.after || cur.dead) facts.append(el('div', { class: 'w-ace-f bad', text: cur.after ? 'The run ended earlier.' : 'The request is larger than the window. The provider rejects it.' }));
    else Object.entries(TXT).forEach(([k, [name, m]]) => { const s = cur.facts[k]; facts.append(el('div', { class: 'w-ace-f ' + ({ ok: 'ok', lost: 'bad', two: 'bad', refetch: 'mid' }[s] || '') }, el('b', { text: name }), el('div', { text: m[s] }))); });
    const last = sim[N - 1], end = sim.find((r) => r.dead), reuse = sim.filter((r) => !r.dead), sent = reuse.reduce((s, r) => s + r.total, 0), hit = reuse.reduce((s, r) => s + r.cached, 0);
    stat.textContent = `Whole run: ${fmt(sent)} tokens sent, ${Math.round(hit / sent * 100)}% from cache, billed like ${fmt(last.paid)} normal input tokens`;
    const lost = Object.values(cur.facts).filter((s) => s === 'lost' || s === 'two').length;
    let msg;
    if (end && S.t >= end.t) msg = `Turn ${end.t} needs ${fmt(end.total)} tokens. Doing nothing works until the day it does not. The user loses the whole run.`;
    else if (cur.event === 'clear') msg = `Turn ${cur.t}: old tool results were removed in one step. Only ${fmt(cur.cached)} tokens match the previous request, so this turn is expensive once. The next turns are cheap again.`;
    else if (cur.event === 'compact') msg = `Turn ${cur.t}: a model summarised the older history.` + (S.notes === 'yes' ? ' The pinned facts are written by code, so the summary cannot lose them.' : ' In this simulation the summary drops the user’s condition and the finding. Real summaries vary from run to run, and that makes the error hard to see.');
    else if (S.clock === 'front') msg = `The clock sits in front of the system prompt. In every turn only the tool definitions (3,000 tokens) can be reused. ${fmt(cur.total - cur.cached)} tokens are processed as new.` + (lost ? ' And a fact on the right is no longer reliable.' : '');
    else if (cur.facts.status === 'two') msg = 'All data is there, and that is the problem: two status values without a clear winner. Pin the current value, and put a time into each result.';
    else if (lost) msg = 'The request is small and cheap, but something important is missing. Tokens and cost would not show this. Only a test that searches the request for the fact does.';
    else msg = `Turn ${cur.t}: ${fmt(cur.total)} tokens, ${cur.total ? Math.round(cur.cached / cur.total * 100) : 0}% reused, and the important facts are present or can be fetched again.`;
    cap.className = 'caption' + (end && S.t >= end.t ? ' err' : lost ? ' warn' : S.clock === 'end' ? ' ok' : ''); cap.firstChild.textContent = msg;
  }
  draw();
});
