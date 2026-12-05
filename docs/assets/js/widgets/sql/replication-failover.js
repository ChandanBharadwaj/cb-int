/* Replication & failover: one commit under three durability modes, then the primary dies and a Patroni-style election runs. */
IA.widget('replication-failover', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  let mode = 'async'; let gen = 0; let running = false; let k = 0; let steps = []; let S;
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['async', 'async (default)'], ['sync', 'sync: on'], ['apply', 'sync: remote_apply'], ['nofence', 'no fencing']], () => mode, (v) => { mode = v; reset(); }, 'Replication mode');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }); const bStep = el('button', { class: 'btn', text: 'Step ›' }); const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const st = svg('svg', { viewBox: '0 0 520 250', role: 'img', 'aria-label': 'Client, primary, standby and a consensus store holding the leader key' });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, segM), el('div', { class: 'w-stage' }, st), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), narr);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const box = (x, y, w, title, l1, l2, o) => { o = o || {};
    const stroke = o.bad ? 'var(--err)' : o.good ? 'var(--ok)' : o.hot ? 'var(--accent)' : 'var(--border)';
    return [svg('rect', { x, y, width: w, height: 70, rx: 10, fill: o.hot ? 'var(--accent-soft)' : 'var(--surface-2)', stroke, 'stroke-width': o.bad || o.good || o.hot ? 2.5 : 1.2, opacity: o.dead ? 0.45 : 1 }),
      svg('text', { x: x + w / 2, y: y + 22, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--text)', text: title }),
      svg('text', { x: x + w / 2, y: y + 42, 'text-anchor': 'middle', 'font-size': 12.5, fill: 'var(--text-2)', text: l1 }),
      svg('text', { x: x + w / 2, y: y + 60, 'text-anchor': 'middle', 'font-size': 12.5, fill: o.bad ? 'var(--err)' : o.good ? 'var(--ok)' : 'var(--text-2)', text: l2 })]; };
  const arrow = (x1, y1, x2, y2, color, dash, label) => { const out = [svg('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': 2.5, 'stroke-dasharray': dash || '' }), svg('circle', { cx: x2, cy: y2, r: 4, fill: color })];
    if (label) out.push(svg('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 7, 'text-anchor': 'middle', 'font-size': 12, fill: color, text: label })); return out; };
  function draw() {
    st.innerHTML = '';
    st.append(...box(8, 14, 118, 'client', S.cl1, S.cl2, { hot: S.hot === 'c', bad: S.clBad, good: S.clOk }));
    st.append(...box(196, 14, 150, S.aName, 'flushed LSN ' + S.a, S.aRole, { hot: S.hot === 'a', dead: S.aDead, bad: S.aBad }));
    st.append(...box(196, 166, 150, S.bName, 'flushed ' + S.b + ' · replayed ' + S.bApplied, S.bRole, { hot: S.hot === 'b', good: S.bGood, bad: S.bBad }));
    st.append(...box(394, 90, 118, 'etcd (DCS)', 'leader key:', S.leader, { hot: S.hot === 'd' }));
    if (S.wal) st.append(...arrow(271, 86, 271, 164, 'var(--warn)', '6 5', S.wal));
    if (S.ack) st.append(...arrow(300, 164, 300, 86, 'var(--ok)', '', 'ack'));
    if (S.req) st.append(...arrow(126, 49, 196, 49, 'var(--accent)', '', S.req));
    if (S.req2) st.append(...arrow(126, 70, 196, 190, 'var(--accent)', '', S.req2));
    if (S.cut) st.append(svg('text', { x: 271, y: 132, 'text-anchor': 'middle', 'font-size': 26, fill: 'var(--err)', text: '✕' }));
    if (S.hb) st.append(...arrow(346, 190, 394, 140, 'var(--ok)', '', ''));
    if (S.hbA) st.append(...arrow(346, 40, 394, 110, S.cut ? 'var(--err)' : 'var(--ok)', S.cut ? '3 5' : '', ''));
  }
  function plan() {
    const sync = mode === 'sync' || mode === 'apply';
    const s = [];
    s.push({ run: () => { S.hot = 'a'; S.req = 'COMMIT'; S.cl1 = 'pay order 7'; S.cl2 = 'waiting…'; S.a = 101; S.hbA = true; }, t: 'The client commits. The primary writes the commit record to its own WAL and flushes it: LSN 101. The standby is still at 100. What happens next depends on <code>synchronous_commit</code>.' });
    if (!sync) {
      s.push({ run: () => { S.hot = 'c'; S.cl2 = 'OK ✓ (acked)'; S.clOk = true; S.req = null; }, t: '<b>Async</b> (no <code>synchronous_standby_names</code>): the primary answers <b>OK</b> as soon as its own disk has the record. The WAL sender (the process that streams WAL to standbys) ships LSN 101 a moment later. This is fast. But for a short window, the commit exists on one machine only.' });
    } else {
      s.push({ run: () => { S.hot = 'b'; S.wal = 'WAL 101'; S.b = 101; }, t: '<b>Synchronous</b>: the primary holds back the client’s OK. The WAL sender streams LSN 101 and the standby flushes it to its own disk.' });
      if (mode === 'apply') s.push({ run: () => { S.bApplied = 101; S.ack = true; }, t: '<code>remote_apply</code> waits one step longer: until the standby has <b>replayed</b> the record, so a query on the standby already sees the row. This is the only level that lets a client read its own write on a standby. It also has the longest commit delay.' });
      else s.push({ run: () => { S.ack = true; }, t: 'With <code>on</code> the standby acknowledges once the record is <b>flushed</b> (durable there), not yet replayed. A read on the standby may still see the old row for a few milliseconds.' });
      s.push({ run: () => { S.hot = 'c'; S.cl2 = 'OK ✓ (acked)'; S.clOk = true; S.req = null; S.wal = null; S.ack = false; }, t: 'Only now does the client get <b>OK</b>. The commit exists on two machines. The price: every commit pays a network round trip. And if the only synchronous standby is down, commits <b>hang</b>.' });
    }
    s.push({ run: () => { S.hot = 'a'; S.aBad = true; S.cut = true; S.wal = null; S.aRole = 'partitioned'; S.clOk = false; S.cl1 = 'next request'; S.cl2 = 'timeout'; S.clBad = true; S.req = null; }, t: 'The primary loses its network. It cannot reach the standby or etcd. From the outside it looks dead. From the inside it is still a running primary.' + (sync ? '' : ' LSN 101 had <b>not</b> left the machine yet.') });
    s.push({ run: () => { S.hot = 'd'; S.leader = '(expired)'; S.hb = true; }, t: 'Patroni on the primary cannot renew the <b>leader key</b>, so its time to live (TTL) runs out. Patroni on the standby sees a free key and checks that it has replayed enough WAL to be a candidate.' });
    s.push({ run: () => { S.hot = 'b'; S.leader = 'pg-b'; S.bRole = 'PRIMARY · timeline 2'; S.bGood = true; if (sync) S.bApplied = 101; }, t: 'The standby wins the key with an atomic compare-and-set in etcd: the write succeeds only if the key is still free. Then it promotes (<code>pg_promote()</code>). Promotion starts <b>timeline 2</b>, a new history branch. Only one node can hold the key. That is what makes the election safe.' });
    if (mode === 'nofence') {
      s.push({ run: () => { S.hot = 'a'; S.aRole = 'STILL PRIMARY (stale)'; S.req = 'writes'; S.req2 = 'writes'; S.a = 103; S.b = 102; S.bApplied = 102; S.cl1 = 'pods split'; S.cl2 = 'both accept writes'; }, t: '<b>No fencing</b>: a home-made script promoted the standby, but nothing stopped the old primary. Some pods still hold connections to it. Both nodes accept writes: <b>split-brain</b>. The two histories diverge after LSN 100 and cannot be merged automatically.' });
      s.push({ run: () => { S.hot = null; S.clBad = true; S.cl2 = 'data lost on one side'; }, t: 'Repair now means deciding which side’s writes to throw away. Prevent it instead. Stop the old primary <b>before</b> the new one takes writes: Patroni demotes a primary that cannot renew the key, optionally backed by a watchdog. And make clients follow the leader, not a fixed host.' });
    } else {
      s.push({ run: () => { S.hot = 'a'; S.aRole = 'demoted (read-only)'; S.aDead = true; S.hbA = false; }, t: '<b>Fencing</b>: the old primary’s Patroni could not renew the key, so it demotes Postgres itself before the TTL ends. No client can write to it. One primary at every moment.' });
      if (sync) s.push({ run: () => { S.hot = 'c'; S.clBad = false; S.clOk = true; S.cl1 = 'GET order 7'; S.cl2 = 'paid ✓'; S.req2 = 'reconnect'; }, t: 'Clients reconnect to the new primary. LSN 101 is there: <b>no acknowledged commit was lost</b>, so the Recovery Point Objective (RPO) is 0. The old node later rejoins as a standby with <code>pg_rewind</code>.' });
      else s.push({ run: () => { S.hot = 'c'; S.cl1 = 'GET order 7'; S.cl2 = 'unpaid ✗ (101 lost)'; S.req2 = 'reconnect'; }, t: 'Clients reconnect. The new primary never received LSN 101: a commit the client saw as <b>OK</b> is gone. That is the cost of async replication: data loss is possible (RPO &gt; 0). When the old node returns, <code>pg_rewind</code> discards its extra WAL so it can follow timeline 2.' });
    }
    return s;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0;
    S = { a: 100, b: 100, bApplied: 100, aName: 'pg-a', bName: 'pg-b', aRole: 'PRIMARY · timeline 1', bRole: 'standby (hot)', leader: 'pg-a', cl1: 'idle', cl2: '', hot: null, hbA: true, hb: true };
    steps = plan(); bStep.disabled = false; draw(); say('One primary, one hot standby, and etcd holding the leader key. Pick a mode, then press Play or Step.'); }
  function step() { if (k >= steps.length) return false; const x = steps[k++]; x.run(); draw(); say(x.t); if (k >= steps.length) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => { if (running) { running = false; bPlay.textContent = '▶ Play'; return; } if (k >= steps.length) reset(); running = true; bPlay.textContent = '⏸ Pause'; const g = gen; while (running && g === gen && step()) await sleep(reduced ? 700 : 2600); if (g === gen) { running = false; bPlay.textContent = '▶ Play'; } });
  reset();
});
