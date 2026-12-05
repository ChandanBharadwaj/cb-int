/* PgBouncer multiplexing: four clients, two server connections. Session pooling, transaction pooling, and what session state does under transaction pooling. */
IA.widget('connection-pooling', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  let mode = 'tx'; let gen = 0; let running = false; let k = 0; let steps = []; let S;
  const COL = ['var(--accent)', 'var(--ok)', 'var(--warn)', 'var(--accent-2)'];
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['session', 'Session pooling'], ['tx', 'Transaction pooling'], ['state', 'Transaction pooling + session state']], () => mode, (v) => { mode = v; reset(); }, 'Pool mode');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }); const bStep = el('button', { class: 'btn', text: 'Step ›' }); const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const st = svg('svg', { viewBox: '0 0 520 250', role: 'img', 'aria-label': 'Four application connections, PgBouncer in the middle, and two Postgres server connections' });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, segM), el('div', { class: 'w-stage' }, st), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), narr);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const CY = (i) => 32 + i * 60; const SY = (j) => 62 + j * 126;
  function draw() {
    st.innerHTML = '';
    st.append(svg('rect', { x: 196, y: 30, width: 112, height: 190, rx: 12, fill: 'var(--surface-2)', stroke: 'var(--border)', 'stroke-width': 1.2 }),
      svg('text', { x: 252, y: 52, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--text)', text: 'PgBouncer' }),
      svg('text', { x: 252, y: 212, 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--text-2)', text: 'pool size 2' }));
    S.c.forEach((c, i) => {
      const y = CY(i); const bad = c.bad; const wait = c.wait;
      st.append(svg('rect', { x: 6, y: y - 24, width: 130, height: 48, rx: 9, fill: 'var(--surface-2)', stroke: bad ? 'var(--err)' : COL[i], 'stroke-width': bad || c.srv != null ? 2.5 : 1.3, 'stroke-dasharray': wait ? '5 4' : '' }),
        svg('text', { x: 71, y: y - 6, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: 'var(--text)', text: 'client ' + (i + 1) }),
        svg('text', { x: 71, y: y + 12, 'text-anchor': 'middle', 'font-size': 11.5, fill: bad ? 'var(--err)' : 'var(--text-2)', text: c.t }));
      if (c.conn) st.append(svg('line', { x1: 136, y1: y, x2: 196, y2: c.srv != null ? SY(c.srv) : y, stroke: COL[i], 'stroke-width': c.srv != null ? 2.5 : 1.2, 'stroke-dasharray': c.srv != null ? '' : '3 4' }));
      if (c.srv != null) st.append(svg('line', { x1: 196, y1: SY(c.srv), x2: 380, y2: SY(c.srv), stroke: COL[i], 'stroke-width': 2.5 }));
    });
    S.s.forEach((s, j) => { const y = SY(j); const owner = S.c.findIndex((c) => c.srv === j);
      st.append(svg('rect', { x: 380, y: y - 34, width: 134, height: 68, rx: 9, fill: owner >= 0 ? 'var(--accent-soft)' : 'var(--surface-2)', stroke: s.bad ? 'var(--err)' : owner >= 0 ? COL[owner] : 'var(--border)', 'stroke-width': s.bad || owner >= 0 ? 2.5 : 1.2 }),
        svg('text', { x: 447, y: y - 14, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: 'var(--text)', text: 'backend ' + (j + 1) }),
        svg('text', { x: 447, y: y + 4, 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--text-2)', text: owner >= 0 ? 'serving client ' + (owner + 1) : 'idle in pool' }),
        svg('text', { x: 447, y: y + 22, 'text-anchor': 'middle', 'font-size': 11, fill: s.bad ? 'var(--err)' : 'var(--text-3)', text: s.note || '' })); });
  }
  const set = (i, o) => Object.assign(S.c[i], o);
  function plan() {
    if (mode === 'session') return [
      { run: () => { set(0, { conn: true, srv: 0, t: 'connected, querying' }); set(1, { conn: true, srv: 1, t: 'connected, querying' }); }, t: '<b>Session pooling</b>: when a client connects, PgBouncer assigns it a server connection and keeps that pairing until the client <b>disconnects</b>. Clients 1 and 2 take both backends.' },
      { run: () => { set(0, { t: 'idle (holds backend)' }); set(1, { t: 'idle (holds backend)' }); set(2, { conn: true, wait: true, t: 'waiting…' }); set(3, { conn: true, wait: true, t: 'waiting…' }); }, t: 'Clients 1 and 2 finish their queries but stay connected, as every Hikari pool does. Their backends sit idle and <b>cannot be lent out</b>. Clients 3 and 4 wait.' },
      { run: () => { set(2, { bad: true, wait: false, t: 'query_wait_timeout' }); }, t: 'Client 3 gives up after <code>query_wait_timeout</code>. Application pools keep their connections open for a long time. So session mode shares nothing: N clients still need N backends.' },
      { run: () => { set(0, { conn: false, srv: null, t: 'disconnected' }); set(3, { srv: 0, wait: false, t: 'querying' }); S.s[0].note = 'DISCARD ALL ran'; }, t: 'Client 1 disconnects. PgBouncer runs <code>server_reset_query</code> (<code>DISCARD ALL</code>) to wipe session state. Then it hands the backend to client 4. The upside: <b>every</b> Postgres feature works. Use session mode for tools that need a real session: migrations, <code>LISTEN</code>, session advisory locks.' }
    ];
    if (mode === 'tx') return [
      { run: () => { S.c.forEach((c) => { c.conn = true; c.t = 'connected, idle'; }); }, t: '<b>Transaction pooling</b>: all four clients are connected to PgBouncer, which is cheap. None of them holds a backend yet. A backend is assigned only for the duration of a transaction.' },
      { run: () => { set(0, { srv: 0, t: 'BEGIN … (4 ms)' }); set(1, { srv: 1, t: 'BEGIN … (4 ms)' }); }, t: 'Clients 1 and 2 start transactions and each borrows a backend.' },
      { run: () => { set(0, { srv: null, t: 'COMMIT ✓ idle' }); set(1, { srv: null, t: 'COMMIT ✓ idle' }); set(2, { srv: 0, t: 'BEGIN … (4 ms)' }); set(3, { srv: 1, t: 'BEGIN … (4 ms)' }); }, t: 'At COMMIT the backends go straight back to the pool, and clients 3 and 4 get them. Four clients share two backends, because each is busy for only a few milliseconds. The same effect lets 2,000 app connections fit into 40 server connections.' },
      { run: () => { set(2, { srv: null, t: 'COMMIT ✓ idle' }); set(3, { srv: 1, t: 'idle in transaction', bad: true }); set(0, { srv: 0, t: 'BEGIN …' }); set(1, { wait: true, t: 'waiting…' }); S.s[1].bad = true; S.s[1].note = 'pinned by open txn'; }, t: 'The limit: client 4 opened a transaction and then called a slow HTTP service. Its backend is pinned until COMMIT. The effective pool is now 1, and client 2 queues. <b>Transaction pooling does not fix long transactions.</b> It makes them more expensive, because each one blocks a shared backend.' }
    ];
    return [
      { run: () => { S.c.forEach((c) => { c.conn = true; c.t = 'connected, idle'; }); }, t: 'Transaction pooling again. This time the clients use features that live in the <b>session</b>, which means on one particular backend.' },
      { run: () => { set(0, { srv: 0, t: 'SET statement_timeout' }); S.s[0].note = 'statement_timeout=5s'; }, t: 'Client 1 runs <code>SET statement_timeout = \'5s\'</code> before a risky query. The statement runs as its own tiny transaction on backend 1. The setting now lives <b>on backend 1</b>.' },
      { run: () => { set(0, { srv: 1, t: 'slow query, no timeout!', bad: true }); }, t: 'Client 1’s next transaction is routed to backend 2, which has no such setting. The query runs for minutes. From the client’s point of view the SET silently vanished.' },
      { run: () => { set(0, { srv: null, t: 'idle', bad: false }); set(2, { srv: 0, t: 'cancelled after 5 s', bad: true }); S.s[0].bad = true; }, t: 'Client 3, a batch job, gets backend 1 and inherits the leftover setting. Its query fails with query_canceled (57014): <code>canceling statement due to statement timeout</code>. State <b>leaked</b> between unrelated clients. In transaction mode, PgBouncer does not run the reset query between transactions.' },
      { run: () => { set(2, { srv: null, t: 'idle', bad: false }); set(1, { srv: 0, t: 'pg_advisory_lock(42)' }); S.s[0].note = 'holds advisory lock 42'; }, t: 'The same happens with a <b>session advisory lock</b>. Client 2 takes lock 42 on backend 1, and the transaction ends. The lock stays on backend 1.' },
      { run: () => { set(1, { srv: 1, t: 'unlock: not held!', bad: true }); S.s[0].bad = true; }, t: 'The unlock lands on backend 2: <code>WARNING: you don\'t own a lock of type ExclusiveLock</code>. Lock 42 stays held until backend 1 is closed. SQL-level <code>PREPARE</code>, <code>LISTEN</code>, <code>WITH HOLD</code> cursors and session temp tables break the same way.' },
      { run: () => { S.c.forEach((c) => { c.srv = null; c.bad = false; c.t = 'idle'; }); S.s.forEach((s) => { s.bad = false; s.note = ''; }); set(0, { srv: 0, t: 'BEGIN; SET LOCAL …' }); set(1, { srv: 1, t: 'pg_advisory_xact_lock' }); }, t: 'The fix: keep state <b>inside the transaction</b>. Use <code>SET LOCAL</code> and <code>pg_advisory_xact_lock</code>. Create temp tables with ON COMMIT DROP. Since 1.21, PgBouncer itself handles protocol-level prepared statements (what pgJDBC sends) through <code>max_prepared_statements</code>.' }
    ];
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0;
    S = { c: [0, 1, 2, 3].map(() => ({ conn: false, srv: null, t: 'not connected' })), s: [{ note: '' }, { note: '' }] };
    steps = plan(); bStep.disabled = false; draw(); say('Four application connections, one PgBouncer, two Postgres backends. Pick a mode and press Play or Step.'); }
  function step() { if (k >= steps.length) return false; const x = steps[k++]; x.run(); draw(); say(x.t); if (k >= steps.length) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => { if (running) { running = false; bPlay.textContent = '▶ Play'; return; } if (k >= steps.length) reset(); running = true; bPlay.textContent = '⏸ Pause'; const g = gen; while (running && g === gen && step()) await sleep(reduced ? 700 : 2800); if (g === gen) { running = false; bPlay.textContent = '▶ Play'; } });
  reset();
});
