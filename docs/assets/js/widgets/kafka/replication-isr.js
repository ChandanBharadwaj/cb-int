/* Replication & ISR: three replicas of one partition. Logs, LEO, high watermark, ISR changes and leader failure, step by step. */
IA.widget('replication-isr', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-risr-style')) document.head.append(el('style', { id: 'w-risr-style', html: `
.w-risr svg text { font-family: var(--mono); fill: var(--text); }
.w-risr .cell { stroke: var(--accent); stroke-width: 1.5; fill: var(--surface); transition: all .35s; }
.w-risr .cell.c { fill: var(--accent); }
.w-risr .cell.e1 { stroke: var(--ok); }
.w-risr .cell.c.e1 { fill: var(--ok); }
.w-risr .cell.lost { stroke: var(--err); fill: color-mix(in srgb, var(--err) 18%, var(--surface)); stroke-dasharray: 4 3; }
.w-risr .num { font-size: 11px; text-anchor: middle; }
.w-risr .num.c { fill: var(--surface); font-weight: 700; }
.w-risr .lbl { font-size: 13px; font-weight: 700; }
.w-risr .role { font-size: 11px; fill: var(--text-3); }
.w-risr .role.L { fill: var(--accent); font-weight: 700; }
.w-risr .role.out { fill: var(--err); }
.w-risr .row-bg { fill: var(--surface-2); stroke: var(--border); }
.w-risr .row-bg.down { opacity: .35; }
.w-risr .hw { stroke: var(--err); stroke-width: 2; stroke-dasharray: 5 4; transition: all .4s; }
.w-risr .hwt { fill: var(--err); font-size: 11px; font-weight: 700; }
.w-risr .leo { fill: var(--text-3); }
.w-risr-legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--text-3); margin-top: 6px; }
.w-risr-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; border: 1.5px solid var(--accent); vertical-align: -2px; margin-right: 4px; }
` }));
  // logs: one char per record = leader epoch that wrote it ('0' or '1'); x = lost/truncated marker
  const S = {
    normal: { name: 'Happy path', steps: [
      { logs: ['', '', ''], hw: 0, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Empty partition, RF=3. Broker 1 leads; brokers 2 and 3 follow. ISR = {1, 2, 3}.' },
      { logs: ['000', '', ''], hw: 0, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'A producer (<code>acks=all</code>) sends 3 records. The leader appends them: its <b>LEO = 3</b>. HW is still 0: nothing is committed, consumers see nothing.' },
      { logs: ['000', '00', '000'], hw: 0, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Followers <b>fetch</b>. Broker 3 got all 3, broker 2 got 2 so far.' },
      { logs: ['000', '00', '000'], hw: 2, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'On the next fetch the leader sees the follower LEOs and sets <b>HW = min(3, 2, 3) = 2</b>. Offsets 0–1 are committed and readable.' },
      { logs: ['000', '000', '000'], hw: 3, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Broker 2 catches up. HW = 3: all three records are on every ISR member, so the leader acknowledges the <code>acks=all</code> produce request.' },
      { logs: ['00000', '000', '000'], hw: 3, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'More writes: the leader is always ahead by up to one fetch round-trip.' },
      { logs: ['00000', '00000', '00000'], hw: 5, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Steady state: followers fetch continuously, the HW trails the leader’s LEO by milliseconds.' }
    ] },
    slow: { name: 'Slow follower', steps: [
      { logs: ['00000', '00000', '00000'], hw: 5, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'All in sync. HW = 5.' },
      { logs: ['00000000', '00000000', '00000'], hw: 5, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Broker 3’s disk is saturated: it stops keeping up. It is still in the ISR, so <b>HW stays at 5</b>. <code>acks=all</code> producers wait, consumers see nothing new.' },
      { logs: ['00000000', '00000000', '00000'], hw: 8, isr: [1, 1, 0], down: [0, 0, 0], L: 0, n: 'After <code>replica.lag.time.max.ms</code> (30 s) without catching up, the leader <b>removes broker 3 from the ISR</b>. HW jumps to min(8, 8) = 8. With <code>min.insync.replicas=2</code>, writes still succeed.' },
      { logs: ['0000000000', '0000000000', '0000000'], hw: 10, isr: [1, 1, 0], down: [0, 0, 0], L: 0, n: 'Broker 3 keeps fetching as an out-of-sync replica. It no longer blocks commits, but it is not eligible to become leader (clean election).' },
      { logs: ['0000000000', '0000000000', '0000000000'], hw: 10, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Once it reaches the leader’s LEO, it <b>rejoins the ISR</b>. <code>UnderReplicatedPartitions</code> goes back to 0.' }
    ] },
    fail: { name: 'Leader failure', steps: [
      { logs: ['00000000', '000000', '00000'], hw: 5, isr: [1, 1, 1], down: [0, 0, 0], L: 0, n: 'Leader has 8 records, followers 6 and 5. HW = 5: offsets 5–7 are <b>not committed</b>; no <code>acks=all</code> producer got an ack for them.' },
      { logs: ['00000000', '000000', '00000'], hw: 5, isr: [1, 1, 1], down: [1, 0, 0], L: -1, n: 'Broker 1 crashes. The controller notices its session expired.' },
      { logs: ['00000000', '000000', '00000'], hw: 5, isr: [0, 1, 1], down: [1, 0, 0], L: 1, n: 'The controller elects <b>broker 2</b> (first live ISR member), bumps the <b>leader epoch 0 → 1</b> and removes broker 1 from the ISR.' },
      { logs: ['00000000', '00000011', '00000011'], hw: 8, isr: [0, 1, 1], down: [1, 0, 0], L: 1, n: 'Broker 3 copies offset 5 from the new leader. The producer retries its unacknowledged records; they get offsets 6–7 in <b>epoch 1</b> (green). HW = 8.' },
      { logs: ['000000xx', '00000011', '00000011'], hw: 8, isr: [0, 1, 1], down: [0, 0, 0], L: 1, n: 'Broker 1 restarts. It asks the leader for the end offset of epoch 0 (<code>OffsetsForLeaderEpoch</code>): 6. It <b>truncates</b> its offsets 6–7, which were never committed.' },
      { logs: ['00000011', '00000011', '00000011'], hw: 8, isr: [1, 1, 1], down: [0, 0, 0], L: 1, n: 'It fetches the epoch-1 records and rejoins the ISR. No committed record was lost. Later, preferred leader election moves leadership back to broker 1.' }
    ] },
    unclean: { name: 'Unclean election', steps: [
      { logs: ['00000000', '00000000', '0000'], hw: 8, isr: [1, 1, 0], down: [0, 0, 0], L: 0, n: 'Broker 3 is out of the ISR with only 4 records. HW = 8: offsets 0–7 are committed and consumers have read them.' },
      { logs: ['00000000', '00000000', '0000'], hw: 8, isr: [1, 1, 0], down: [1, 1, 0], L: -1, n: 'Brokers 1 and 2 both die. The only live replica is out of sync. With <code>unclean.leader.election.enable=false</code> the partition is <b>offline</b>: no reads, no writes, no data loss.' },
      { logs: ['00000000', '00000000', '0000xxxx'], hw: 4, isr: [0, 0, 1], down: [1, 1, 0], L: 2, n: 'With unclean election enabled, broker 3 becomes leader in epoch 1. Committed offsets <b>4–7 are gone</b> (red). The HW goes back to 4.' },
      { logs: ['00000000', '00000000', '00001111'], hw: 8, isr: [0, 0, 1], down: [1, 1, 0], L: 2, n: 'New writes reuse offsets 4–7 with <b>different records</b>. Consumers that already read the old offset 4–7 will not read these; consumers that had not, never see the old ones.' },
      { logs: ['00001111', '00001111', '00001111'], hw: 8, isr: [1, 1, 1], down: [0, 0, 0], L: 2, n: 'When brokers 1 and 2 return, they truncate to the divergence point and copy broker 3. The old records survive nowhere. That is why the default is <b>off</b>.' }
    ] }
  };
  const W = 640, H = 220, X0 = 150, CW = 46, N = 10;
  let sc = 'normal', k = 0, gen = 0, running = false;
  const stage = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Three replicas of a partition with their logs, high watermark and ISR' });
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const isrTxt = el('span', { class: 'pill' });
  root.classList.add('w-risr');
  root.append(el('div', { class: 'w-controls' }, mkSeg('Scenario', Object.entries(S).map(([v, s]) => [v, s.name]), sc, (v) => { sc = v; reset(); })),
    el('div', { class: 'w-stage' }, stage,
      el('div', { class: 'w-risr-legend' }, el('span', {}, el('i', { style: { background: 'var(--accent)' } }), 'committed (below HW)'), el('span', {}, el('i', {}), 'written, not committed'), el('span', {}, el('i', { style: { borderColor: 'var(--ok)' } }), 'written in leader epoch 1'), el('span', {}, el('i', { style: { borderColor: 'var(--err)', borderStyle: 'dashed' } }), 'lost / truncated'), isrTxt)),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset), cap);
  function draw(s) {
    stage.innerHTML = '';
    for (let i = 0; i < N; i++) stage.append(svg('text', { x: X0 + i * CW + CW / 2 - 2, y: 18, class: 'num', text: i, fill: 'var(--text-3)' }));
    s.logs.forEach((log, r) => {
      const y = 30 + r * 60, down = s.down[r];
      stage.append(svg('rect', { x: 4, y: y - 4, width: W - 8, height: 52, rx: 10, class: 'row-bg' + (down ? ' down' : '') }));
      stage.append(svg('text', { x: 14, y: y + 18, class: 'lbl', text: 'broker ' + (r + 1) }));
      const role = down ? 'down ✕' : s.L === r ? 'LEADER' : s.isr[r] ? 'follower · ISR' : 'follower · out of ISR';
      stage.append(svg('text', { x: 14, y: y + 36, class: 'role' + (s.L === r && !down ? ' L' : '') + (!down && !s.isr[r] ? ' out' : ''), text: role }));
      [...log].forEach((ch, i) => {
        const c = i < s.hw && ch !== 'x' && !(down && i >= s.hw);
        const cls = 'cell' + (ch === 'x' ? ' lost' : (c ? ' c' : '') + (ch === '1' ? ' e1' : ''));
        stage.append(svg('rect', { x: X0 + i * CW, y, width: CW - 6, height: 34, rx: 6, class: cls, opacity: down ? 0.45 : 1 }));
        stage.append(svg('text', { x: X0 + i * CW + CW / 2 - 3, y: y + 21, class: 'num' + (c && ch !== 'x' ? ' c' : ''), text: i }));
      });
      const leo = log.length;
      if (!down) stage.append(svg('path', { d: `M${X0 + leo * CW - 3} ${y + 38} l-5 8 h10 z`, class: 'leo' }), svg('text', { x: X0 + leo * CW + 6, y: y + 46, class: 'role', text: 'LEO ' + leo }));
    });
    const hx = X0 + s.hw * CW - 3;
    stage.append(svg('line', { x1: hx, y1: 22, x2: hx, y2: 208, class: 'hw' }), svg('text', { x: hx + 4, y: 216, class: 'hwt', text: 'HW ' + s.hw }));
    const isr = s.isr.map((v, i) => v && !s.down[i] ? i + 1 : null).filter(Boolean);
    isrTxt.textContent = 'ISR = {' + isr.join(', ') + '}';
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
    while (running && g === gen) { await sleep(2600); if (!running || g !== gen || !step()) break; }
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
