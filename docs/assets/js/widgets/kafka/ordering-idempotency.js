/* Ordering: events for keys A, B, C produced in sequence; keying, retries and consumer threading decide whether per-key order survives. */
IA.widget('ordering-idempotency', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-ordi-style')) document.head.append(el('style', { id: 'w-ordi-style', html: `
.w-ordi-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 12px; }
@media (max-width: 640px) { .w-ordi-grid { grid-template-columns: minmax(0, 1fr); } }
.w-ordi-lane { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); margin-bottom: 6px; min-height: 38px; }
.w-ordi-lane > b { font-size: 11.5px; color: var(--text-3); min-width: 72px; font-weight: 600; font-family: var(--mono); }
.w-ordi-m { font-family: var(--mono); font-size: 12px; font-weight: 700; border: 2px solid var(--border); border-radius: 7px; padding: 2px 7px; background: var(--surface); animation: capin .3s ease both; }
.w-ordi-m.kA { border-color: var(--accent); color: var(--accent); }
.w-ordi-m.kB { border-color: var(--ok); color: var(--ok); }
.w-ordi-m.kC { border-color: var(--text-3); color: var(--text); }
.w-ordi-m.retry { outline: 2px dashed var(--err); outline-offset: 1px; }
.w-ordi-m.bad { background: color-mix(in srgb, var(--err) 16%, var(--surface)); }
.w-ordi-res { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-family: var(--mono); font-size: 12.5px; }
.w-ordi-res div { padding: 3px 0; }
.w-ordi-res .ok { color: var(--ok); font-weight: 700; } .w-ordi-res .no { color: var(--err); font-weight: 700; }
.w-ordi-h { font-size: 12px; color: var(--text-3); margin: 4px 0; font-weight: 600; }
` }));
  const PRODUCED = ['A1', 'B1', 'C1', 'A2', 'B2', 'A3', 'C2', 'B3', 'A4', 'C3'];
  const KP = { A: 0, B: 1, C: 2 };
  const opt = { key: 'key', retry: 'idem', cons: 'part' };
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const prodLane = el('div', { class: 'w-ordi-lane' }, el('b', { text: 'producer' }));
  const lanes = [0, 1, 2].map((p) => el('div', { class: 'w-ordi-lane' }, el('b', { text: 'partition ' + p })));
  const consLane = el('div', { class: 'w-ordi-lane' }, el('b', { text: 'processed' }));
  const res = el('div', { class: 'w-ordi-res', 'aria-live': 'polite' });
  const bRun = el('button', { class: 'btn primary', text: '▶ Run' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  root.append(
    el('div', { class: 'w-controls' }, mkSeg('Key', [['key', 'key = order id'], ['null', 'null key']], opt.key, (v) => { opt.key = v; prep(); })),
    el('div', { class: 'w-controls' }, mkSeg('Producer', [['idem', 'idempotent (default)'], ['noidem', 'idempotence off, 5 in flight']], opt.retry, (v) => { opt.retry = v; prep(); })),
    el('div', { class: 'w-controls' }, mkSeg('Consumer', [['part', 'thread per partition'], ['pool', 'shared thread pool']], opt.cons, (v) => { opt.cons = v; prep(); })),
    el('div', { class: 'w-stage w-ordi-grid' },
      el('div', {}, el('div', { class: 'w-ordi-h', text: 'produced in this order' }), prodLane, el('div', { class: 'w-ordi-h', text: 'topic order-events' }), lanes, el('div', { class: 'w-ordi-h', text: 'consumer completes in this order' }), consLane),
      el('div', {}, el('div', { class: 'w-ordi-h', text: 'per-order check' }), res)),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bRun), cap);
  const chip = (m, extra) => el('span', { class: 'w-ordi-m k' + m[0] + (extra ? ' ' + extra : ''), text: m });
  function plan() {
    // partition assignment
    const parts = [[], [], []]; let rr = 0;
    const retried = new Set();
    PRODUCED.forEach((m) => { const p = opt.key === 'key' ? KP[m[0]] : (rr++ % 3); parts[p].push(m); });
    // a transient failure of the batch holding A2: without idempotence it is appended after the next batch on its partition
    if (opt.retry === 'noidem') parts.forEach((l) => { const i = l.indexOf('A2'); if (i >= 0 && i < l.length - 1) { l.splice(i, 1); l.splice(i + 1, 0, 'A2'); retried.add('A2'); } });
    // consumption: partitions have different lag (partition 0 is behind)
    const queues = parts.map((l) => l.slice());
    if (opt.cons === 'pool') queues.forEach((q) => { for (let i = 0; i + 1 < q.length; i += 2) [q[i], q[i + 1]] = [q[i + 1], q[i]]; });
    const order = []; const sched = [2, 2, 1, 2, 1, 0, 1, 0, 0, 0, 0, 1, 2];
    for (const p of sched) if (queues[p].length) order.push(queues[p].shift());
    queues.forEach((q) => order.push(...q));
    return { parts, order, retried };
  }
  function check(order) {
    const out = {};
    ['A', 'B', 'C'].forEach((k) => { const seq = order.filter((m) => m[0] === k).map((m) => +m.slice(1)); out[k] = { seq, ok: seq.every((v, i) => i === 0 || v > seq[i - 1]) }; });
    return out;
  }
  const NOTE = () => {
    if (opt.key === 'null') return 'Null key: an order’s events are spread over partitions that are consumed at different speeds, so nothing keeps them in order.';
    if (opt.retry === 'noidem') return 'Without idempotence and with several requests in flight, a retried batch (A2, dashed) is appended after a later one.';
    if (opt.cons === 'pool') return 'Partitions are in order, but a shared pool lets neighbouring records of the same key finish in either order.';
    return 'Keyed, idempotent, one thread per partition: each order’s events stay in order, while different orders run in parallel.';
  };
  let gen = 0;
  function prep() {
    gen++; [prodLane, consLane, ...lanes].forEach((l) => { while (l.children.length > 1) l.lastChild.remove(); });
    res.innerHTML = ''; cap.firstChild.innerHTML = NOTE() + ' Press Run.';
  }
  bRun.addEventListener('click', async () => {
    prep(); const g = gen; const { parts, order, retried } = plan();
    const wait = async (ms) => { if (!reduced) await sleep(ms); return g === gen; };
    for (const m of PRODUCED) prodLane.append(chip(m));
    if (!(await wait(500))) return;
    for (let p = 0; p < 3; p++) for (const m of parts[p]) { lanes[p].append(chip(m, retried.has(m) ? 'retry' : '')); if (!(await wait(180))) return; }
    const chk = check(order);
    for (const m of order) { consLane.append(chip(m, chk[m[0]].ok ? '' : 'bad')); if (!(await wait(260))) return; }
    ['A', 'B', 'C'].forEach((k) => res.append(el('div', {}, 'order ' + k + ': ' + chk[k].seq.join(' → ') + ' ', el('span', { class: chk[k].ok ? 'ok' : 'no', text: chk[k].ok ? '✓' : '✗' }))));
    cap.firstChild.innerHTML = NOTE();
  });
  prep();
});
