/* Delivery semantics: pick a commit strategy and a crash point; replay the timeline and see lost or duplicated effects. */
IA.widget('delivery-semantics', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-dsem-style')) document.head.append(el('style', { id: 'w-dsem-style', html: `
.w-dsem-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 6px 0; min-height: 34px; }
.w-dsem-row > b { font-size: 12px; color: var(--text-3); min-width: 92px; font-weight: 600; }
.w-dsem-o { font-family: var(--mono); font-size: 12px; border: 1.5px solid var(--border); border-radius: 7px; padding: 4px 9px; background: var(--surface); transition: all .3s; }
.w-dsem-o.cur { border-color: var(--accent); background: var(--accent-soft); }
.w-dsem-o.done { border-color: var(--ok); }
.w-dsem-o.eff { border-color: var(--ok); animation: capin .3s ease both; }
.w-dsem-o.pend { border-style: dashed; border-color: var(--text-3); color: var(--text-3); }
.w-dsem-o.dup { border-color: var(--err); background: color-mix(in srgb, var(--err) 14%, var(--surface)); }
.w-dsem-o.lost { border-color: var(--err); border-style: dashed; color: var(--err); }
.w-dsem-o.ab { text-decoration: line-through; opacity: .5; }
.w-dsem-log { font-family: var(--mono); font-size: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 8px 10px; max-height: 170px; overflow: auto; }
.w-dsem-log div { padding: 1px 0; }
.w-dsem-log .x { color: var(--err); font-weight: 700; }
.w-dsem-verdict { font-weight: 700; }
.w-dsem-verdict.ok { color: var(--ok); }
.w-dsem-verdict.bad { color: var(--err); }
` }));
  const STRAT = {
    amo: { name: 'Commit, then process', steps: ['commit', 'effect'] },
    alo: { name: 'Process, then commit', steps: ['effect', 'commit'] },
    eos: { name: 'Kafka transaction', steps: ['txout', 'txcommit'] },
    eosdb: { name: 'Transaction + DB write', steps: ['db', 'txcommit'] }
  };
  const CRASH = { none: 'No crash', mid: 'Crash between the steps', after: 'Crash after both steps' };
  let strat = 'alo', crash = 'mid', gen = 0;
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const inRow = el('div', { class: 'w-dsem-row' }, el('b', { text: 'input offsets' }));
  const comRow = el('div', { class: 'w-dsem-row' }, el('b', { text: 'committed' }), el('span', { class: 'w-dsem-o', text: '0' }));
  const effRow = el('div', { class: 'w-dsem-row' }, el('b', { text: 'effects seen' }));
  const log = el('div', { class: 'w-dsem-log', 'aria-live': 'polite' });
  const verdict = el('div', { class: 'w-dsem-verdict' });
  const bRun = el('button', { class: 'btn primary', text: '▶ Run' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  const ins = [0, 1, 2, 3, 4].map((o) => el('span', { class: 'w-dsem-o', text: o }));
  inRow.append(...ins);
  root.append(el('div', { class: 'w-controls' }, mkSeg('Strategy', Object.entries(STRAT).map(([v, s]) => [v, s.name]), strat, (v) => { strat = v; prep(); })),
    el('div', { class: 'w-controls' }, mkSeg('Crash point', Object.entries(CRASH), crash, (v) => { crash = v; prep(); })),
    el('div', { class: 'w-stage' }, inRow, comRow, effRow, log, el('div', { style: { marginTop: '8px' } }, verdict)),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bRun), cap);
  const NOTE = {
    amo: 'At most once: the offset moves before the work. Fast and simple, loses records on a crash. Fine for metrics you can afford to drop.',
    alo: 'At least once: the default you should design for. Every record is processed, some twice, so the handler must be idempotent.',
    eos: 'Exactly once inside Kafka: output records and the input offsets commit atomically. Aborted output stays in the log but <code>read_committed</code> readers skip it.',
    eosdb: 'The DB write is not part of the Kafka transaction. After the abort and replay it happens again: exactly-once stops at Kafka’s boundary. Dedupe by event id in the DB.'
  };
  // Simulate: returns list of events [kind, text, data]
  function simulate() {
    const ev = []; let committed = 0, crashed = false; const effects = []; let pend = [];
    const [s1, s2] = STRAT[strat].steps;
    const doStep = (s, off) => {
      if (s === 'commit') { committed = off + 1; ev.push(['commit', `commit offset ${off + 1}`, committed]); }
      if (s === 'effect') { effects.push({ o: off }); ev.push(['eff', `process ${off} → effect`, off]); }
      if (s === 'db') { effects.push({ o: off }); pend.push(off); ev.push(['eff', `process ${off} → DB row written (outside Kafka)`, off]); }
      if (s === 'txout') { pend.push(off); ev.push(['pend', `begin txn, produce output for ${off} (uncommitted)`, off]); }
      if (s === 'txcommit') {
        committed = off + 1;
        if (strat === 'eos') pend.forEach((p) => effects.push({ o: p }));
        pend = []; ev.push(['commit', `sendOffsetsToTransaction(${off + 1}) + commitTransaction()`, committed]);
      }
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      let broke = false;
      for (let off = committed; off < 5; off++) {
        ev.push(['cur', `read offset ${off}`, off]);
        if (strat === 'eos' || strat === 'eosdb') { if (strat === 'eosdb') ev.push(['pend', `begin txn for ${off}`, off]); }
        doStep(s1, off);
        if (off === 2 && !crashed && crash === 'mid') { crashed = true; broke = true; break; }
        doStep(s2, off);
        if (off === 2 && !crashed && crash === 'after') { crashed = true; broke = true; break; }
      }
      if (!broke) break;
      ev.push(['crash', '💥 crash! restart, read committed offset ' + committed, committed]);
      if (pend.length) { ev.push(['abort', `open transaction aborted: output for ${pend.join(', ')} discarded`, pend.slice()]); pend = []; }
    }
    return { ev, effects };
  }
  function prep() {
    gen++; ins.forEach((x) => { x.className = 'w-dsem-o'; }); comRow.lastChild.textContent = '0';
    [...effRow.querySelectorAll('.w-dsem-o')].forEach((x) => x.remove());
    log.innerHTML = ''; verdict.textContent = ''; verdict.className = 'w-dsem-verdict';
    cap.firstChild.innerHTML = NOTE[strat] + ' Press Run.';
  }
  bRun.addEventListener('click', async () => {
    prep(); const g = gen; const { ev, effects } = simulate();
    for (const [kind, text, d] of ev) {
      const line = el('div', { class: kind === 'crash' || kind === 'abort' ? 'x' : '', text });
      log.append(line); log.scrollTop = log.scrollHeight;
      if (kind === 'cur') { ins.forEach((x) => x.classList.remove('cur')); ins[d].classList.add('cur'); }
      if (kind === 'commit') { comRow.lastChild.textContent = d; for (let i = 0; i < d; i++) ins[i].classList.add('done'); }
      if (kind === 'eff') effRow.append(el('span', { class: 'w-dsem-o eff', text: d }));
      if (kind === 'pend') { if (strat === 'eos') effRow.append(el('span', { class: 'w-dsem-o pend', 'data-o': d, text: d + '?' })); }
      if (kind === 'commit' && strat === 'eos') effRow.querySelectorAll('.pend').forEach((p) => { p.className = 'w-dsem-o eff'; p.textContent = p.dataset.o; });
      if (kind === 'abort') effRow.querySelectorAll('.pend').forEach((p) => { p.className = 'w-dsem-o ab'; });
      if (kind === 'crash') ins.forEach((x) => x.classList.remove('cur'));
      if (!reduced) { await sleep(kind === 'crash' ? 1300 : 650); if (g !== gen) return; }
    }
    ins.forEach((x) => x.classList.remove('cur'));
    effRow.querySelectorAll('.ab').forEach((p) => p.remove());
    const count = {}; effects.forEach((e) => { count[e.o] = (count[e.o] || 0) + 1; });
    const nodes = [...effRow.querySelectorAll('.w-dsem-o')];
    nodes.forEach((n) => { if (count[n.textContent] > 1) n.classList.add('dup'); });
    const lost = [0, 1, 2, 3, 4].filter((o) => !count[o]);
    lost.forEach((o) => effRow.append(el('span', { class: 'w-dsem-o lost', text: o + ' lost' })));
    const dups = Object.keys(count).filter((o) => count[o] > 1);
    if (lost.length) { verdict.textContent = 'Lost: offset ' + lost.join(', ') + ' was never processed.'; verdict.classList.add('bad'); }
    else if (dups.length) { verdict.textContent = 'Duplicate: offset ' + dups.join(', ') + ' had its effect twice.'; verdict.classList.add('bad'); }
    else { verdict.textContent = 'Each offset had its effect exactly once' + (crash === 'none' ? ' (no crash happened).' : '.'); verdict.classList.add('ok'); }
  });
  prep();
});
