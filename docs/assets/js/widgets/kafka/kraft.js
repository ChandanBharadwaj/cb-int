/* KRaft: three controllers elect a leader, append metadata records, commit by majority; brokers replay the log. Failover scenario. */
IA.widget('kraft', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-kraft-style')) document.head.append(el('style', { id: 'w-kraft-style', html: `
.w-kraft svg text { font-family: var(--mono); fill: var(--text); }
.w-kraft .box { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.5; transition: all .35s; }
.w-kraft .box.L { stroke: var(--accent); stroke-width: 2.5; }
.w-kraft .box.C { stroke: var(--ok); stroke-dasharray: 5 3; stroke-width: 2; }
.w-kraft .box.X { opacity: .3; stroke: var(--err); }
.w-kraft .nm { font-size: 13px; font-weight: 700; }
.w-kraft .rl { font-size: 11px; fill: var(--text-3); }
.w-kraft .rl.L { fill: var(--accent); font-weight: 700; }
.w-kraft .cell { fill: var(--surface); stroke: var(--accent); stroke-width: 1.3; }
.w-kraft .cell.c { fill: var(--accent); }
.w-kraft .ct { font-size: 8.5px; text-anchor: middle; }
.w-kraft .ct.c { fill: var(--surface); }
.w-kraft .arr { stroke: var(--accent); stroke-width: 1.6; fill: none; marker-end: url(#w-kraft-ah); }
.w-kraft .arr.vote { stroke: var(--ok); }
.w-kraft .hb { stroke: var(--text-3); stroke-dasharray: 3 3; stroke-width: 1.2; fill: none; }
` }));
  // records: short labels in the metadata log
  const REC = ['Lead e1', 'Topic', 'Part 0', 'Part 1', 'ISR↓', 'Lead e2', 'Fence', 'Part Δ'];
  // c: [role, epoch, logLen, down] for 3 controllers; hw: committed count; b: broker applied offsets; arr: [[from,to,kind]]
  const S = {
    norm: { name: 'Elect & replicate', steps: [
      { c: [['F', 0, 0], ['F', 0, 0], ['F', 0, 0]], hw: 0, b: [0, 0, 0], arr: [], n: 'Three freshly formatted controllers, no leader yet. Brokers wait: they cannot register without an active controller.' },
      { c: [['F', 0, 0], ['C', 1, 0], ['F', 0, 0]], hw: 0, b: [0, 0, 0], arr: [[1, 0, 'vote'], [1, 2, 'vote']], n: 'Controller 2’s election timeout fires first. It becomes a <b>candidate</b> for epoch 1 and asks the others for votes.' },
      { c: [['F', 1, 0], ['L', 1, 1], ['F', 1, 0]], hw: 0, b: [0, 0, 0], arr: [[0, 1, 'vote'], [2, 1, 'vote']], n: 'Both grant (its log is as up to date as theirs). With 3 of 3 votes, controller 2 is the <b>active controller</b> for epoch 1 and appends a leader-change record.' },
      { c: [['F', 1, 1], ['L', 1, 3], ['F', 1, 1]], hw: 1, b: [0, 0, 0], arr: [[0, 1, 'f'], [2, 1, 'f']], n: 'Followers <b>fetch</b> from the leader (pull, not push). An admin creates topic <code>orders</code>: the leader appends a TopicRecord and PartitionRecords.' },
      { c: [['F', 1, 3], ['L', 1, 4], ['F', 1, 2]], hw: 3, b: [1, 1, 0], arr: [[0, 1, 'f'], [2, 1, 'f'], [3, 1, 'hb'], [4, 1, 'hb'], [5, 1, 'hb']], n: 'Controller 1 has 3 records, so a <b>majority</b> (2 of 3) has them: the high watermark moves to 3. Brokers heartbeat to the leader and start fetching committed records as <b>observers</b>.' },
      { c: [['F', 1, 4], ['L', 1, 4], ['F', 1, 4]], hw: 4, b: [4, 4, 3], arr: [[3, 1, 'f'], [4, 1, 'f'], [5, 1, 'f']], n: 'A broker reported an ISR shrink; the controller wrote it as a PartitionChangeRecord. Brokers apply each committed record to their in-memory metadata image.' }
    ] },
    fail: { name: 'Failover', steps: [
      { c: [['F', 1, 4], ['L', 1, 4], ['F', 1, 4]], hw: 4, b: [4, 4, 4], arr: [[0, 1, 'f'], [2, 1, 'f']], n: 'Steady state: controller 2 leads epoch 1. Everyone has all 4 records.' },
      { c: [['F', 1, 4], ['X', 1, 4], ['F', 1, 4]], hw: 4, b: [4, 4, 4], arr: [], n: 'Controller 2 crashes. Data traffic is unaffected: produce and fetch go to partition leaders on brokers.' },
      { c: [['C', 2, 4], ['X', 1, 4], ['F', 1, 4]], hw: 4, b: [4, 4, 4], arr: [[0, 2, 'vote']], n: 'After the fetch timeout (2 s) and a randomized election timeout, controller 1 becomes a candidate for <b>epoch 2</b>.' },
      { c: [['L', 2, 5], ['X', 1, 4], ['F', 2, 4]], hw: 4, b: [4, 4, 4], arr: [[2, 0, 'vote']], n: 'Controller 3 votes for it: 2 of 3 is a majority. Controller 1 is active for epoch 2. It already has the whole log, so there is <b>nothing to load</b>.' },
      { c: [['L', 2, 7], ['X', 1, 4], ['F', 2, 7]], hw: 7, b: [7, 7, 7], arr: [[2, 0, 'f'], [3, 0, 'hb'], [4, 0, 'hb'], [5, 0, 'hb']], n: 'Brokers find the new leader. A broker stopped heartbeating, so the controller <b>fences</b> it and writes new partition leaders. Committed with 2 of 3 voters.' },
      { c: [['L', 2, 7], ['F', 2, 7], ['F', 2, 7]], hw: 7, b: [7, 7, 7], arr: [[1, 0, 'f']], n: 'Controller 2 returns, sees epoch 2 &gt; 1, becomes a follower and catches up by fetching. Anything it had appended but not committed in epoch 1 would be truncated.' }
    ] }
  };
  const W = 640, H = 300;
  const CX = [110, 320, 530], BX = [110, 320, 530];
  const pos = (i) => i < 3 ? [CX[i], 96] : [BX[i - 3], 228];
  let sc = 'norm', k = 0, gen = 0, running = false;
  const stage = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'KRaft controller quorum and brokers' });
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.classList.add('w-kraft');
  root.append(el('div', { class: 'w-controls' }, mkSeg('Scenario', Object.entries(S).map(([v, s]) => [v, s.name]), sc, (v) => { sc = v; reset(); })),
    el('div', { class: 'w-stage' }, stage), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), cap);
  function draw(s) {
    stage.innerHTML = '';
    stage.append(svg('defs', {}, svg('marker', { id: 'w-kraft-ah', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: 'var(--accent)' }))));
    stage.append(svg('text', { x: 8, y: 16, class: 'rl', text: 'controller quorum (voters) · metadata log __cluster_metadata' }), svg('text', { x: 8, y: 180, class: 'rl', text: 'brokers (observers) · applied metadata offset' }));
    s.arr.forEach(([f, t, kind]) => {
      const [x1, y1] = pos(f), [x2, y2] = pos(t);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const pad = f < 3 && t < 3 ? 92 : 52;
      stage.append(svg('path', { d: `M${x1 + ux * pad} ${y1 + uy * 40} L${x2 - ux * pad} ${y2 - uy * 40}`, class: kind === 'hb' ? 'hb' : 'arr' + (kind === 'vote' ? ' vote' : '') }));
    });
    s.c.forEach(([role, ep, len], i) => {
      const x = CX[i] - 95, y = 30;
      const label = role === 'L' ? 'ACTIVE · leader' : role === 'C' ? 'candidate' : role === 'X' ? 'down ✕' : 'follower';
      stage.append(svg('rect', { x, y, width: 190, height: 116, rx: 12, class: 'box ' + role }));
      stage.append(svg('text', { x: x + 10, y: y + 20, class: 'nm', text: 'controller ' + (i + 1) }));
      stage.append(svg('text', { x: x + 10, y: y + 38, class: 'rl' + (role === 'L' ? ' L' : ''), text: label + ' · epoch ' + ep }));
      for (let r = 0; r < len; r++) {
        const cx = x + 8 + (r % 4) * 44, cy = y + 50 + Math.floor(r / 4) * 30, c = r < s.hw;
        stage.append(svg('rect', { x: cx, y: cy, width: 40, height: 24, rx: 4, class: 'cell' + (c ? ' c' : '') }), svg('text', { x: cx + 20, y: cy + 15, class: 'ct' + (c ? ' c' : ''), text: REC[r] }));
      }
    });
    s.b.forEach((off, i) => {
      const x = BX[i] - 70, y = 200;
      stage.append(svg('rect', { x, y, width: 140, height: 56, rx: 10, class: 'box' }), svg('text', { x: x + 10, y: y + 22, class: 'nm', text: 'broker ' + (101 + i) }), svg('text', { x: x + 10, y: y + 42, class: 'rl', text: off ? 'metadata @ ' + off : 'not registered' }));
    });
    stage.append(svg('text', { x: 8, y: 290, class: 'rl', text: 'committed (majority) = filled · high watermark ' + s.hw }));
    cap.firstChild.innerHTML = s.n;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; bStep.disabled = false; draw(S[sc].steps[0]); }
  function step() { const st = S[sc].steps; if (k >= st.length - 1) return false; k++; draw(st[k]); if (k >= st.length - 1) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= S[sc].steps.length - 1) reset();
    if (reduced) { k = S[sc].steps.length - 1; draw(S[sc].steps[k]); bStep.disabled = true; return; }
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen) { await sleep(2800); if (!running || g !== gen || !step()) break; }
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
