/* One refund request, sent twice, travelling through controller, advisors, model and tool.
   Toggles add common mistakes; the counters show connection time, searches, whose data is read and money moved. */
IA.widget('java-agents-spring-ai', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-jas-style')) document.head.append(el('style', { id: 'w-jas-style', html: `
.w-jas-t { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 6px; }
.w-jas-t label { display: flex; gap: 8px; align-items: flex-start; border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px; font-size: 13px; cursor: pointer; background: var(--surface); }
.w-jas-t label.on { border-color: var(--err); }
.w-jas-k { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 10px 0; }
.w-jas-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface); font-size: 11.5px; color: var(--text-3); }
.w-jas-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-jas-k .bad { border-color: var(--err); } .w-jas-k .bad b { color: var(--err); }
.w-jas-l { border: 1px solid var(--border); border-radius: 12px; overflow: hidden; background: var(--surface); }
.w-jas-r { display: grid; grid-template-columns: 8px 92px 1fr; gap: 8px; align-items: stretch; font-size: 13px; border-top: 1px solid var(--border); opacity: .28; }
.w-jas-r:first-child { border-top: 0; }
.w-jas-r.seen { opacity: 1; } .w-jas-r.now { background: var(--accent-soft); }
.w-jas-r > i { background: transparent; } .w-jas-r.seen > i.c { background: var(--accent); } .w-jas-r.seen > i.long { background: var(--err); }
.w-jas-r > span { padding: 5px 0; } .w-jas-r .z { font-family: var(--mono); font-size: 11.5px; color: var(--text-3); padding-top: 7px; }
.w-jas-r .d { padding-right: 8px; } .w-jas-r.err .d { color: var(--err); }
.w-jas-h { padding: 5px 10px; font-size: 12px; font-weight: 600; background: var(--surface-2); border-top: 1px solid var(--border); }
.w-jas-h:first-child { border-top: 0; }
@media (max-width: 560px) { .w-jas-k { grid-template-columns: repeat(2, 1fr); } .w-jas-r { grid-template-columns: 6px 74px 1fr; font-size: 12.5px; } }
` }));
  const M = [
    ['tx', '@Transactional on the chat method', 'One transaction around everything: the connection is held while the model thinks. With a pool of 10, ten such chats stop the service.'],
    ['rag', 'RAG advisor behind the tool loop', 'An advisor inside the loop runs once per model call. The same question is searched again and again. Give it a smaller order than the loop.'],
    ['id', 'Tenant as a tool parameter', 'The model fills in every parameter of the schema. Here it guessed another tenant, and the service believed it. Identity belongs in ToolContext.'],
    ['key', 'Key made from the tool call id', 'The second run gets new tool call ids, so the unique key does not match and the refund is booked again. Use the id of the HTTP request.']
  ];
  const on = {}; let pos = -1, steps = [];
  const MODEL = 4000, TOOL = 20;

  function attempt(n) {
    const S = [], add = (z, d, o = {}) => S.push({ z, d, ms: 0, conn: !!on.tx, ...o });
    const rag = () => add('advisor', 'Search the policy documents for the question', { search: 1, ms: TOOL, conn: true });
    add('controller', 'Check the login, build Caller(ana, acme), read Idempotency-Key req-7', { conn: false });
    if (on.tx) add('controller', '@Transactional takes a connection from the pool', { bad: 1 });
    add('advisor', 'Session advisor loads the chat from Postgres', { ms: TOOL, conn: true });
    rag();
    add('model', 'Model call 1: asks for find_payment(P-100' + (on.id ? ', tenant=“globex”' : '') + ')', { ms: MODEL });
    add('tool', on.id ? 'Reads the payment of tenant globex' : 'Reads P-100 with tenant acme from ToolContext', { ms: TOOL, conn: true, leak: on.id, bad: on.id });
    if (on.rag) add('advisor', 'Same search again', { search: 1, ms: TOOL, conn: true, bad: 1 });
    const call = n === 1 ? 'toolu_a1' : 'toolu_b7';
    add('model', 'Model call 2: asks for refund_payment(P-100, 40.00), id ' + call, { ms: MODEL });
    add('person', n === 1 ? 'Paused until a person agrees (time not counted)' : 'The person agrees again and sees no difference', { conn: false });
    const again = n === 2, twice = again && on.key;
    add('tool', 'Key ' + (on.key ? call : 'req-7') + ':refund:P-100 ' + (again && !twice ? 'exists: return the first result' : 'is new: book 40.00'), { ms: TOOL, conn: true, money: again && !twice ? 0 : 40, bad: twice });
    if (on.rag) add('advisor', 'Same search again', { search: 1, ms: TOOL, conn: true, bad: 1 });
    add('model', 'Model call 3: writes the answer', { ms: MODEL });
    add('controller', n === 1 ? 'The connection to the browser drops. The answer is lost' : 'Answer arrives: “40.00 refunded on P-100”', { conn: false });
    return S.map((s) => ({ ...s, n }));
  }
  const tg = el('div', { class: 'w-jas-t', role: 'group', 'aria-label': 'Mistakes to switch on' });
  M.forEach(([k, l]) => {
    const c = el('input', { type: 'checkbox' }), lab = el('label', {}, c, el('span', { text: l }));
    c.addEventListener('change', () => { on[k] = c.checked; lab.classList.toggle('on', c.checked); last = k; rebuild(steps.length - 1); });
    tg.append(lab);
  });
  let last = null;
  const kpi = el('div', { class: 'w-jas-k' }), list = el('div', { class: 'w-jas-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const bN = el('button', { class: 'btn primary', text: 'Next step ›' }), bE = el('button', { class: 'btn', text: 'Run to the end' }), bR = el('button', { class: 'btn', text: '↺ Reset' });
  bN.addEventListener('click', () => { if (pos < steps.length - 1) pos++; last = null; draw(); });
  bE.addEventListener('click', () => { pos = steps.length - 1; last = null; draw(); });
  bR.addEventListener('click', () => { pos = -1; last = null; draw(); });
  function rebuild(p) { steps = [...attempt(1), ...attempt(2)]; pos = pos < 0 && !last ? -1 : Math.max(p, steps.length - 1); draw(); }
  function draw() {
    const done = steps.slice(0, pos + 1), sum = (f) => done.reduce((a, s) => a + (f(s) || 0), 0);
    const held = sum((s) => s.conn && s.z !== 'person' ? s.ms : 0), search = sum((s) => s.search), money = sum((s) => s.money), leak = done.some((s) => s.leak);
    kpi.innerHTML = '';
    [[held >= 1000 ? (held / 1000).toFixed(1) + ' s' : held + ' ms', 'connection held', held > 1000], [search, 'document searches', search > 2], [leak ? 'globex' : 'acme', 'data read from', leak], [money + '.00', 'money moved', money > 40]]
      .forEach(([v, l, bad]) => kpi.append(el('div', { class: bad ? 'bad' : '' }, el('b', { text: String(v) }), l)));
    list.innerHTML = '';
    steps.forEach((s, i) => {
      if (!i || steps[i - 1].n !== s.n) list.append(el('div', { class: 'w-jas-h', text: s.n === 1 ? 'First attempt' : 'The client sends the same request again' }));
      list.append(el('div', { class: 'w-jas-r' + (i <= pos ? ' seen' : '') + (i === pos ? ' now' : '') + (s.bad && i <= pos ? ' err' : '') },
        el('i', { class: s.conn ? (s.ms > 1000 ? 'c long' : 'c') : '' }), el('span', { class: 'z', text: s.z }), el('span', { class: 'd', text: s.d })));
    });
    const any = M.some(([k]) => on[k]);
    cap.firstChild.textContent = last ? (on[last] ? M.find(([k]) => k === last)[2] : 'Switched off. The numbers go back to normal for this part.')
      : pos < 0 ? 'Press “Next step”, or run to the end. The coloured bar on the left shows when a database connection is in use.'
      : pos < steps.length - 1 ? steps[pos].z + ': ' + steps[pos].d + '.'
      : any ? 'Done. Compare the red numbers with the clean run: switch the mistakes off again.' : 'Clean run: six model calls, but a connection was held for a fraction of a second only, and 40.00 moved once although the request came twice.';
    bN.disabled = pos >= steps.length - 1;
  }
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Switch on a mistake' }), tg, kpi, el('div', { class: 'w-controls', style: { margin: '0 0 10px' } }, bN, bE, bR), list), cap);
  rebuild(-1);
});
