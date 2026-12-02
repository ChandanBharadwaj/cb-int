/* Outbox + CDC: service -> DB tx (row + outbox) -> WAL/slot -> Debezium -> topic -> consumer, with crash points. */
IA.widget('outbox-cdc-debezium', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-obx-style')) document.head.append(el('style', { id: 'w-obx-style', html: `
.w-obx svg { width: 100%; height: auto; display: block; }
.w-obx .nd rect { fill: var(--surface); stroke: var(--border); stroke-width: 1.5; transition: all .3s; }
.w-obx .nd text { fill: var(--text); font-size: 12px; font-family: var(--mono); text-anchor: middle; }
.w-obx .nd .sub { fill: var(--text-3); font-size: 10px; }
.w-obx .nd.hot rect { stroke: var(--accent); fill: var(--accent-soft); }
.w-obx .nd.ok rect { stroke: var(--ok); }
.w-obx .nd.bad rect { stroke: var(--err); fill: color-mix(in srgb, var(--err) 14%, var(--surface)); }
.w-obx .nd.off { opacity: .35; }
.w-obx .ln { stroke: var(--border); stroke-width: 2; fill: none; marker-end: url(#w-obx-arr); }
.w-obx .ln.hot { stroke: var(--accent); }
.w-obx .ln.bad { stroke: var(--err); stroke-dasharray: 5 4; }
.w-obx .pkt { fill: var(--accent); transition: transform .6s ease; }
.w-obx-verdict { display: inline-block; margin-top: 8px; padding: 3px 10px; border-radius: 99px; font-size: 12.5px; border: 1px solid var(--border); color: var(--text-3); }
.w-obx-verdict.ok { border-color: var(--ok); color: var(--ok); }
.w-obx-verdict.bad { border-color: var(--err); color: var(--err); }
.w-obx-verdict.warn { border-color: var(--accent); color: var(--accent); }
` }));
  const N = { svc: [20, 70, 'Service', '@Transactional'], db: [150, 20, 'Postgres', 'orders + outbox'], wal: [150, 120, 'WAL', 'slot: debezium'], dbz: [290, 120, 'Debezium', 'Kafka Connect'], kfk: [430, 70, 'Kafka', 'outbox.event.order'], con: [570, 70, 'Consumer', 'dedupe by id'] };
  const L = { 'svc-db': [130, 92, 150, 50], 'svc-kfk': [130, 85, 430, 92], 'db-wal': [205, 60, 205, 120], 'wal-dbz': [260, 145, 290, 145], 'dbz-kfk': [370, 130, 430, 105], 'kfk-con': [540, 92, 570, 92] };
  const MODES = {
    dual: { name: 'Dual write', links: ['svc-db', 'svc-kfk', 'kfk-con'], nodes: ['svc', 'db', 'kfk', 'con'], crashes: {
      none: ['No crash', [['svc', 'svc-db', 'Service saves the order and commits.'], ['db', 'svc-kfk', 'Then it sends the event to Kafka.'], ['kfk', 'kfk-con', 'Consumer processes it. Works… on a good day.']], ['Consistent (this time)', 'ok']],
      afterCommit: ['Crash after DB commit', [['svc', 'svc-db', 'Order committed to Postgres.'], ['svc', null, '<b>Process killed</b> (deploy, OOM) before <code>send()</code>.', 'bad'], ['kfk', 'svc-kfk', 'Kafka never gets the event. Downstream never ships the order.', 'bad']], ['Event LOST', 'bad']],
      rollback: ['Send, then commit fails', [['svc', 'svc-kfk', 'Event sent first (inside the transaction method).'], ['kfk', 'kfk-con', 'Consumer already charges the customer.'], ['db', 'svc-db', 'DB commit fails (deadlock). The order does not exist.', 'bad']], ['PHANTOM event', 'bad']]
    } },
    outbox: { name: 'Outbox + CDC', links: ['svc-db', 'db-wal', 'wal-dbz', 'dbz-kfk', 'kfk-con'], nodes: ['svc', 'db', 'wal', 'dbz', 'kfk', 'con'], crashes: {
      none: ['No crash', [['db', 'svc-db', 'One transaction inserts the order row <b>and</b> the outbox row.'], ['wal', 'db-wal', 'Commit writes both to the WAL. The slot remembers Debezium’s position.'], ['dbz', 'wal-dbz', 'Debezium decodes the committed insert (pgoutput).'], ['kfk', 'dbz-kfk', 'Outbox router publishes to <code>outbox.event.order</code>, key = aggregateid.'], ['con', 'kfk-con', 'Consumer records the event id and processes it.']], ['Consistent', 'ok']],
      beforeCommit: ['Crash before commit', [['db', 'svc-db', 'Order + outbox rows inserted, not yet committed.'], ['svc', null, '<b>Process killed.</b> Postgres rolls the transaction back.', 'bad'], ['wal', 'db-wal', 'Nothing committed, so nothing for Debezium to read. No order, no event.']], ['Consistent (neither)', 'ok']],
      dbzDown: ['Connector stopped', [['db', 'svc-db', 'Orders keep committing with their outbox rows.'], ['dbz', null, 'Debezium task FAILED. Nothing is read from the slot.', 'bad'], ['wal', 'db-wal', 'The slot pins WAL: <code>pg_wal</code> grows every minute. Watch the disk!', 'bad'], ['dbz', 'wal-dbz', 'Connector fixed and restarted: it resumes from the slot position.'], ['kfk', 'dbz-kfk', 'Backlog published in commit order. Late, but nothing lost.']], ['DELAYED (disk risk)', 'warn']],
      dbzOffset: ['Crash after publish, before offset commit', [['db', 'svc-db', 'Order + outbox committed.'], ['kfk', 'dbz-kfk', 'Debezium publishes the event.'], ['dbz', null, '<b>Worker crashes</b> before the source offset (LSN) is flushed.', 'bad'], ['kfk', 'dbz-kfk', 'On restart it resumes from the older offset: <b>publishes the event again</b>.', 'bad'], ['con', 'kfk-con', 'Consumer sees id already processed and skips it.']], ['DUPLICATE (deduped)', 'warn']]
    } }
  };
  let mode = 'outbox', crash = 'none', gen = 0;
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const S = svg('svg', { viewBox: '0 0 680 180', role: 'img', 'aria-label': 'Outbox data flow' });
  S.append(svg('defs', {}, svg('marker', { id: 'w-obx-arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0L10 5L0 10z', fill: 'var(--text-3)' }))));
  const lines = {}, nodes = {};
  for (const k in L) { const [x1, y1, x2, y2] = L[k]; lines[k] = svg('line', { class: 'ln', x1, y1, x2, y2 }); S.append(lines[k]); }
  for (const k in N) { const [x, y, t, s] = N[k]; nodes[k] = svg('g', { class: 'nd' }, svg('rect', { x, y, width: 110, height: 44, rx: 8 }), svg('text', { x: x + 55, y: y + 19, text: t }), svg('text', { class: 'sub', x: x + 55, y: y + 34, text: s })); S.append(nodes[k]); }
  const crashBox = el('div', { class: 'w-controls' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const verdict = el('span', { class: 'w-obx-verdict', text: 'outcome: ?' });
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
  root.append(el('div', { class: 'w-controls' }, mkSeg('Design', [['dual', 'Dual write'], ['outbox', 'Outbox + CDC']], mode, (v) => { mode = v; crash = 'none'; build(); })), crashBox,
    el('div', { class: 'w-stage w-obx' }, S), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, verdict), cap);
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function base() {
    const M = MODES[mode];
    for (const k in nodes) nodes[k].setAttribute('class', 'nd' + (M.nodes.includes(k) ? '' : ' off'));
    for (const k in lines) { lines[k].setAttribute('class', 'ln'); lines[k].style.display = M.links.includes(k) ? '' : 'none'; }
    verdict.className = 'w-obx-verdict'; verdict.textContent = 'outcome: ?';
  }
  function build() {
    gen++; crashBox.innerHTML = '';
    crashBox.append(el('span', { class: 'tiny', text: 'crash point' }), mkSeg('Crash point', Object.entries(MODES[mode].crashes).map(([k, v]) => [k, v[0]]), crash, (v) => { crash = v; gen++; base(); say('Press Play.'); }));
    base(); say('Pick a crash point and press Play.');
  }
  bPlay.addEventListener('click', async () => {
    const g = ++gen; base();
    const [, steps, [vt, vc]] = MODES[mode].crashes[crash];
    for (const [n, ln, t, cls] of steps) {
      if (ln) lines[ln].setAttribute('class', 'ln ' + (cls === 'bad' ? 'bad' : 'hot'));
      nodes[n].setAttribute('class', 'nd ' + (cls || 'hot')); say(t);
      if (!reduced) { await sleep(1700); if (g !== gen) return; }
      if (cls !== 'bad') nodes[n].setAttribute('class', 'nd ok');
    }
    verdict.className = 'w-obx-verdict ' + vc; verdict.textContent = 'outcome: ' + vt;
  });
  build();
});
