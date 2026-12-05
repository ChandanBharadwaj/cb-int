/* Access-pattern → table designer: tick queries, see the Cassandra tables or DynamoDB key layout they imply, with warnings. */
IA.widget('wide-column-modeling', (root, ctx) => {
  const { el, esc } = ctx;
  if (!document.getElementById('w-wcm-style')) document.head.append(el('style', { id: 'w-wcm-style', html: `
.w-wcm-qs { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 6px; margin: 8px 0; }
.w-wcm-q { display: flex; gap: 8px; align-items: flex-start; border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px; background: var(--surface); font-size: 13px; cursor: pointer; }
.w-wcm-q.on { border-color: var(--accent); background: var(--accent-soft); }
.w-wcm-q input { margin-top: 3px; }
.w-wcm-out { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; margin-top: 10px; }
.w-wcm-t { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 9px 10px; min-width: 0; animation: capin .3s ease both; }
.w-wcm-t h5 { margin: 0 0 6px; font-family: var(--mono); font-size: 12.5px; word-break: break-all; }
.w-wcm-k { font-family: var(--mono); font-size: 11.5px; display: flex; gap: 6px; flex-wrap: wrap; margin: 2px 0; }
.w-wcm-k b { border-radius: 6px; padding: 1px 6px; font-weight: 600; }
.w-wcm-k .pk { background: color-mix(in srgb, var(--accent) 18%, var(--surface)); color: var(--accent); }
.w-wcm-k .ck { background: color-mix(in srgb, var(--ok) 18%, var(--surface)); color: var(--ok); }
.w-wcm-k .ix { border: 1px dashed var(--border); color: var(--text-3); }
.w-wcm-t pre { margin: 6px 0 0; font-size: 11px; white-space: pre-wrap; word-break: break-word; color: var(--text-3); }
.w-wcm-for { font-size: 11.5px; color: var(--text-3); margin-top: 4px; }
.w-wcm-w { font-size: 12px; margin-top: 6px; padding: 4px 7px; border-radius: 7px; }
.w-wcm-w.bad { background: color-mix(in srgb, var(--err) 12%, var(--surface)); color: var(--err); }
.w-wcm-w.ok { background: color-mix(in srgb, var(--ok) 12%, var(--surface)); color: var(--ok); }
` }));
  // Each query: id, label, cassandra table, dynamo placement
  const Q = [
    { id: 'byId', l: 'Get an order by id', c: { t: 'orders', pk: ['order_id'], ck: [], cols: 'customer_id, created, status, total' }, d: { where: 'base', pk: 'ORDER#<id>', sk: 'META' } },
    { id: 'byCust', l: 'Orders of a customer, newest first', c: { t: 'orders_by_customer', pk: ['customer_id'], ck: ['created DESC', 'order_id'], cols: 'status, total' }, d: { where: 'base', pk: 'CUST#<id>', sk: 'ORDER#<created>#<id>' } },
    { id: 'profile', l: 'Customer profile + latest 10 orders in one call', c: { t: 'orders_by_customer', pk: ['customer_id'], ck: ['created DESC', 'order_id'], cols: 'static name, static email', note: 'Profile fields as STATIC columns: stored once per partition.' }, d: { where: 'base', pk: 'CUST#<id>', sk: 'PROFILE  |  ORDER#…', note: 'Same item collection: one Query with ScanIndexForward=false returns profile + orders.' } },
    { id: 'items', l: 'Line items of an order', c: { t: 'items_by_order', pk: ['order_id'], ck: ['line_no'], cols: 'sku, qty, price' }, d: { where: 'base', pk: 'ORDER#<id>', sk: 'ITEM#<line_no>' } },
    { id: 'open', l: 'All OPEN orders, oldest first (ops dashboard)', hot: true, c: { t: 'orders_by_status', pk: ['status'], ck: ['created ASC', 'order_id'], cols: 'customer_id, total' }, d: { where: 'GSI1', pk: 'OPEN', sk: '<created>', sparse: true } },
    { id: 'day', l: 'All orders placed on a given day (report)', hot: true, c: { t: 'orders_by_day', pk: ['day'], ck: ['created', 'order_id'], cols: 'customer_id, total' }, d: { where: 'GSI2', pk: '<yyyy-mm-dd>', sk: '<created>' } },
    { id: 'events', l: 'Tracking events of a shipment, for years', grows: true, c: { t: 'events_by_shipment', pk: ['shipment_id'], ck: ['ts DESC'], cols: 'location, status' }, d: { where: 'base', pk: 'SHIP#<id>', sk: 'EVT#<ts>' } },
    { id: 'adhoc', l: 'Orders with total > $500 from any customer', bad: true }
  ];
  let mode = 'cass', shard = false, bucket = false;
  const sel = new Set(['byId', 'byCust', 'items']);
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const chk = (label, on) => { const i = el('input', { type: 'checkbox' }); i.addEventListener('change', () => on(i.checked)); return el('label', { class: 'pill', style: { cursor: 'pointer', display: 'inline-flex', gap: '6px', alignItems: 'center' } }, i, label); };
  const qs = el('div', { class: 'w-wcm-qs' });
  Q.forEach((q) => {
    const i = el('input', { type: 'checkbox' }); i.checked = sel.has(q.id);
    const row = el('label', { class: 'w-wcm-q' + (i.checked ? ' on' : '') }, i, el('span', { text: q.l }));
    i.addEventListener('change', () => { i.checked ? sel.add(q.id) : sel.delete(q.id); row.classList.toggle('on', i.checked); paint(); });
    qs.append(row);
  });
  const out = el('div', { class: 'w-wcm-out' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(
    el('div', { class: 'w-controls' }, mkSeg('Store', [['cass', 'Cassandra (CQL)'], ['ddb', 'DynamoDB (single table)']], mode, (v) => { mode = v; paint(); }),
      chk('write sharding', (v) => { shard = v; paint(); }), chk('time buckets', (v) => { bucket = v; paint(); })),
    el('div', { class: 'tiny', text: 'Access patterns:' }), qs, out, cap);

  const keyRow = (cls, label, vals) => el('div', { class: 'w-wcm-k' }, el('span', { class: 'tiny', text: label }), ...vals.map((v) => el('b', { class: cls, text: v })));
  const warn = (cls, html) => el('div', { class: 'w-wcm-w ' + cls, html });

  function cassPk(q) {
    let pk = q.c.pk.slice();
    if (q.hot && shard) pk.push('shard');
    if (q.grows && bucket) pk.push('month');
    return pk;
  }
  function paint() {
    out.innerHTML = '';
    const picked = Q.filter((q) => sel.has(q.id));
    let tables = 0, issues = 0;
    if (mode === 'cass') {
      const byT = new Map();
      picked.filter((q) => !q.bad).forEach((q) => { const k = q.c.t; if (!byT.has(k)) byT.set(k, { q, uses: [] }); byT.get(k).uses.push(q); });
      byT.forEach(({ q, uses }, t) => {
        tables++;
        const pk = cassPk(q), ck = q.c.ck;
        const ddl = `CREATE TABLE ${t} (\n  ...,\n  PRIMARY KEY ((${pk.join(', ')})${ck.length ? ', ' + ck.map((c) => c.split(' ')[0]).join(', ') : ''})\n)${ck.some((c) => /DESC/.test(c)) ? ` WITH CLUSTERING ORDER BY (${ck.map((c) => c.includes(' ') ? c : c + ' ASC').join(', ')})` : ''};`;
        const card = el('div', { class: 'w-wcm-t' }, el('h5', { text: t }), keyRow('pk', 'partition', pk), ck.length ? keyRow('ck', 'clustering', ck) : keyRow('ix', 'clustering', ['(none)']),
          el('pre', { text: ddl }), el('div', { class: 'w-wcm-for', text: 'serves: ' + uses.map((u) => u.l).join(' · ') }));
        uses.forEach((u) => u.c.note && card.append(warn('ok', esc(u.c.note))));
        if (q.hot && !shard) { issues++; card.append(warn('bad', `<b>Hot partition:</b> every write for “${esc(q.c.pk[0])}” goes to one partition (few distinct values). Turn on write sharding.`)); }
        if (q.hot && shard) card.append(warn('ok', 'Sharded: writes spread over N partitions. Reads query all N shards and merge the results.'));
        if (q.grows && !bucket) { issues++; card.append(warn('bad', '<b>Unbounded partition:</b> grows for years, past the ~100 MB guidance. Turn on time buckets.')); }
        if (q.grows && bucket) card.append(warn('ok', 'Bucketed by month: each partition stays bounded. Read the newest buckets first.'));
        out.append(card);
      });
    } else {
      const base = picked.filter((q) => !q.bad && q.d.where === 'base');
      const gsis = picked.filter((q) => !q.bad && q.d.where !== 'base');
      if (base.length) {
        tables++;
        const card = el('div', { class: 'w-wcm-t' }, el('h5', { text: 'table app (PK, SK)' }));
        const seen = new Set();
        base.forEach((q) => {
          const pk = q.d.pk + (q.grows && bucket ? '#<yyyy-mm>' : '');
          const k = pk + '|' + q.d.sk; if (seen.has(k)) return; seen.add(k);
          card.append(el('div', { class: 'w-wcm-k' }, el('b', { class: 'pk', text: pk }), el('b', { class: 'ck', text: q.d.sk })));
        });
        card.append(el('div', { class: 'w-wcm-for', text: 'serves: ' + base.map((u) => u.l).join(' · ') }));
        base.forEach((q) => q.d.note && card.append(warn('ok', esc(q.d.note))));
        if (base.some((q) => q.grows)) {
          if (!bucket) card.append(warn('ok', 'Shipment events: no per-key size limit without an LSI, but every item ≤ 400 KB. Adding an LSI would cap the collection at 10 GB.'));
          else card.append(warn('ok', 'Bucketed PK: smaller item collections; safe even if you add an LSI later.'));
        }
        out.append(card);
      }
      gsis.forEach((q) => {
        tables++;
        const pk = q.d.pk + (shard ? '#<0..9>' : '');
        const card = el('div', { class: 'w-wcm-t' }, el('h5', { text: q.d.where + ' (global secondary index)' }),
          el('div', { class: 'w-wcm-k' }, el('b', { class: 'pk', text: pk }), el('b', { class: 'ck', text: q.d.sk })),
          el('div', { class: 'w-wcm-for', text: 'serves: ' + q.l }));
        if (q.d.sparse) card.append(warn('ok', 'Sparse: only items that carry the GSI attribute are indexed. Remove the attribute when the order closes.'));
        card.append(warn('ok', 'Eventually consistent only: ConsistentRead is not allowed on a GSI.'));
        if (!shard) { issues++; card.append(warn('bad', `<b>Hot key:</b> all writes share “${esc(q.d.pk)}”. One partition serves at most 1,000 write capacity units (WCU) per second. A throttled GSI also throttles base-table writes. Turn on write sharding.`)); }
        out.append(card);
      });
    }
    if (sel.has('adhoc')) {
      issues++;
      out.append(el('div', { class: 'w-wcm-t' }, el('h5', { text: 'not modelable here' }),
        warn('bad', mode === 'cass' ? '“total &gt; $500 from any customer” has no partition key: <code>ALLOW FILTERING</code> = full-cluster scan.' : '“total &gt; $500 from any customer” has no key: a <code>Scan</code> with FilterExpression pays for every item.'),
        warn('ok', 'Stream changes (change data capture, or DynamoDB Streams) into a warehouse or search index for ad-hoc filters.')));
    }
    if (!picked.length) out.append(el('div', { class: 'tiny', text: 'Pick at least one access pattern.' }));
    cap.firstChild.innerHTML = picked.length ? `<b>${picked.length}</b> access pattern(s) → <b>${tables}</b> ${mode === 'cass' ? 'table(s)' : 'table/index key layout(s)'} · ` + (issues ? `<span style="color:var(--err)">${issues} design issue(s)</span>` : '<span style="color:var(--ok)">every read is a single-partition slice</span>') : 'Query-first: the design is derived from the questions.';
  }
  paint();
});
