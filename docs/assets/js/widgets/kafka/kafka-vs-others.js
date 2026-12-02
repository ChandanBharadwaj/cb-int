/* Requirement toggles -> scored broker ranking with reasons. */
IA.widget('kafka-vs-others', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-kvo-style')) document.head.append(el('style', { id: 'w-kvo-style', html: `
.w-kvo-req { display: flex; flex-wrap: wrap; gap: 6px; }
.w-kvo-req button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 99px; padding: 4px 10px; font-size: 12.5px; cursor: pointer; }
.w-kvo-req button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-kvo-row { display: grid; grid-template-columns: 120px 1fr 34px; gap: 8px; align-items: center; margin: 5px 0; font-size: 13px; }
.w-kvo-bar { height: 14px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
.w-kvo-bar i { display: block; height: 100%; background: var(--text-3); transition: width .4s; }
.w-kvo-row.top .w-kvo-bar i { background: var(--accent); }
.w-kvo-row.top b { color: var(--accent); }
.w-kvo-why { margin-top: 8px; font-size: 13px; }
.w-kvo-why li.p::marker { color: var(--ok); } .w-kvo-why li.m::marker { color: var(--err); }
@media (max-width: 480px) { .w-kvo-row { grid-template-columns: 92px 1fr 28px; font-size: 12px; } }
` }));
  const B = ['Kafka', 'RabbitMQ', 'SQS / SNS', 'Pulsar', 'Redis Streams', 'Service Bus'];
  // [label, scores per broker, reasons per broker]
  const R = [
    ['Replay / reprocess history', [3, 0, -2, 3, 1, -2], ['retained log, reset offsets to any point', 'acked messages are gone (Streams 3.9+ aside)', 'deleted on ack, max 14 days', 'retained log + tiered storage', 'replayable while in memory (trimmed by MAXLEN)', 'deleted on complete']],
    ['Many independent consumers', [2, 1, 1, 2, 1, 1], ['each group reads everything, no broker cost per group', 'fanout exchange copies into each queue', 'SNS fans out to one SQS queue per subscriber', 'many subscriptions on one topic', 'multiple consumer groups per stream', 'topics with subscriptions']],
    ['Per-message retry + DLQ', [-2, 2, 2, 1, 1, 2], ['offset-based: retry topics + DLT built in the client', 'nack/requeue + dead-letter exchanges', 'visibility timeout + redrive policy', 'negative acks, retry letter / DLQ topics', 'pending list + XAUTOCLAIM, DLQ is manual', 'max delivery count + built-in DLQ']],
    ['Rich routing rules', [-1, 3, 1, 0, -1, 1], ['routing = topic + key chosen by producer', 'direct/topic/headers exchanges', 'SNS message filter policies', 'routing via functions / topics', 'none: one stream per route', 'subscription SQL filters']],
    ['Very high throughput (100+ MB/s)', [3, -1, 1, 3, 0, -1], ['sequential disk I/O, batching, zero-copy', 'lower ceiling per queue', 'scales, but per-request pricing adds up', 'built for it, BookKeeper scales storage', 'RAM-bound', 'throughput units / tiers cap it']],
    ['Strict per-key ordering', [2, -1, 1, 2, 1, 2], ['ordered per partition by key', 'competing consumers + requeue reorder', 'FIFO + MessageGroupId (lower TPS)', 'key_shared subscriptions', 'ordered per stream', 'sessions']],
    ['Long, variable-duration jobs', [-2, 2, 2, 1, 1, 2], ['head-of-line blocking, partition-capped parallelism', 'prefetch + per-message ack', 'workers scale freely, extend visibility', 'shared subscription, per-message ack', 'workable with claims', 'peek-lock, renew lock']],
    ['Minimal ops (fully managed)', [-1, -1, 3, -2, 0, 3], ['managed options exist, still capacity planning', 'cluster to run (or a hosted plan)', 'serverless, nothing to size', 'most moving parts (brokers, bookies, metadata)', 'often already operated', 'serverless PaaS']],
    ['Stream processing & connectors', [3, 0, 0, 1, 0, 0], ['Kafka Streams, Connect, Flink, ksqlDB', '', '', 'Pulsar Functions, IO connectors', '', '']],
    ['We run on Azure', [1, 0, -2, 0, 0, 2], ['Event Hubs offers a Kafka endpoint', '', 'wrong cloud', '', '', 'native Azure service']],
    ['We run on AWS', [1, 0, 2, 0, 0, -2], ['Amazon MSK', 'Amazon MQ', 'native AWS service', '', '', 'wrong cloud']]
  ];
  const on = new Set([0, 1]);
  const req = el('div', { class: 'w-kvo-req', role: 'group', 'aria-label': 'Requirements' });
  R.forEach(([l], i) => { const b = el('button', { text: l, class: on.has(i) ? 'on' : '', 'aria-pressed': String(on.has(i)) }); b.addEventListener('click', () => { on.has(i) ? on.delete(i) : on.add(i); b.classList.toggle('on'); b.setAttribute('aria-pressed', String(on.has(i))); render(); }); req.append(b); });
  const bars = el('div'), why = el('div', { class: 'w-kvo-why', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Your requirements' }), req, el('div', { style: { height: '12px' } }), bars, why));
  function render() {
    const sc = B.map((_, j) => [...on].reduce((s, i) => s + R[i][1][j], 0));
    const order = B.map((n, j) => j).sort((a, b) => sc[b] - sc[a]);
    const max = Math.max(1, ...sc.map(Math.abs)), top = order[0];
    bars.innerHTML = '';
    order.forEach((j) => bars.append(el('div', { class: 'w-kvo-row' + (j === top && on.size ? ' top' : '') }, el('b', { text: B[j] }), el('div', { class: 'w-kvo-bar' }, el('i', { style: { width: Math.max(0, (sc[j] + max) / (2 * max) * 100) + '%' } })), el('span', { class: 'tiny', text: (sc[j] > 0 ? '+' : '') + sc[j] }))));
    why.innerHTML = '';
    if (!on.size) { why.textContent = 'Toggle at least one requirement.'; return; }
    const tie = order.filter((j) => sc[j] === sc[top]).map((j) => B[j]);
    const ul = el('ul');
    [...on].forEach((i) => { const v = R[i][1][top], r = R[i][2][top]; if (r) ul.append(el('li', { class: v > 0 ? 'p' : v < 0 ? 'm' : '', html: `<b>${R[i][0]}</b>: ${r}` })); });
    why.append(el('div', { html: `Recommended: <b>${tie.join(' or ')}</b>` + (tie.length > 1 ? ' (tie: decide on team skills and cost)' : '') }), ul);
  }
  render();
});
