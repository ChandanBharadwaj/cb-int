/* Animated log: producers append, two consumer groups read at their own offsets; retention and replay. */
IA.widget('kafka-why-log', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kwl-style')) document.head.append(el('style', { id: 'w-kwl-style', html: `
.w-kwl svg { width: 100%; height: auto; display: block; }
.w-kwl .cell rect { fill: var(--surface); stroke: var(--border); }
.w-kwl .cell.new rect { stroke: var(--ok); }
.w-kwl .cell.gone rect { fill: var(--surface-2); stroke-dasharray: 3 3; opacity: .5; }
.w-kwl .cell text { fill: var(--text); font: 10px var(--mono); text-anchor: middle; }
.w-kwl .cell.gone text { fill: var(--text-3); }
.w-kwl .ptr text { font: 600 11px var(--mono); text-anchor: middle; }
.w-kwl .ptr path { transition: transform .4s; }
.w-kwl .lbl { fill: var(--text-3); font: 11px var(--mono); }
` }));
  const N = 16, W = 30, X0 = 20;
  let end = 5, start = 0, offs = { billing: 3, analytics: 0 }, gen = 0, running = false;
  const host = el('div', { class: 'w-kwl' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  const bPlay = el('button', { class: 'btn primary', text: '▶ Run' });
  const bRet = el('button', { class: 'btn', text: '🗑 Retention' });
  const bRep = el('button', { class: 'btn', text: '⏪ Replay analytics' });
  const bReset = el('button', { class: 'btn', text: 'Reset' });
  root.append(el('div', { class: 'w-controls' }, bPlay, bRet, bRep, bReset), host, cap);
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (t, a, txt) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; return n; };
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function draw(fresh) {
    host.innerHTML = '';
    const s = mk('svg', { viewBox: `0 0 ${X0 * 2 + N * W} 150`, role: 'img', 'aria-label': 'Partition log with consumer offsets' });
    s.append(mk('text', { class: 'lbl', x: X0, y: 16 }, `partition 0 · log start ${start} · log end ${end}`));
    s.append(mk('text', { class: 'lbl', x: X0 + N * W - 4, y: 16, 'text-anchor': 'end' }, 'producer appends →'));
    for (let i = 0; i < Math.min(end, N); i++) {
      const g = mk('g', { class: 'cell' + (i < start ? ' gone' : '') + (fresh && i === end - 1 ? ' new' : '') });
      g.append(mk('rect', { x: X0 + i * W + 1, y: 50, width: W - 2, height: 34, rx: 4 }), mk('text', { x: X0 + i * W + W / 2, y: 71 }, i < start ? '·' : 'e' + i));
      s.append(g);
      s.append(mk('text', { class: 'lbl', x: X0 + i * W + W / 2, y: 98, 'text-anchor': 'middle', style: 'font-size:9px' }, i));
    }
    [['billing', 'var(--accent)', 40], ['analytics', 'var(--ok)', 132]].forEach(([n, c, y]) => {
      const x = X0 + offs[n] * W + W / 2, up = y > 100;
      const g = mk('g', { class: 'ptr' });
      g.append(mk('path', { d: up ? `M${x} 104 l-6 10 h12 z` : `M${x} 46 l-6 -10 h12 z`, fill: c }), mk('text', { x, y: up ? 128 : 30, fill: c }, `${n}@${offs[n]}`));
      s.append(g);
    });
    host.append(s);
  }
  function tick() {
    if (end < N) end++;
    if (offs.billing < end) offs.billing++;
    if (Math.random() < 0.35 && offs.analytics < end) offs.analytics++;
    draw(true);
    say(`Appended <b>e${end - 1}</b>. billing is caught up-ish, analytics is slow (lag ${end - offs.analytics}). Neither read removed anything.`);
  }
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Run'; return; }
    running = true; bPlay.textContent = '⏸ Pause'; const g = ++gen;
    while (running && g === gen && end < N) { tick(); await sleep(reduced ? 200 : 900); }
    if (g === gen) { running = false; bPlay.textContent = '▶ Run'; }
  });
  bRet.addEventListener('click', () => {
    start = Math.min(start + 4, end);
    let msg = `Retention deleted a whole segment: offsets below ${start} are gone. Offsets are never reused.`;
    for (const n of Object.keys(offs)) if (offs[n] < start) { offs[n] = start; msg += ` <b>${n}</b> was behind: out of range → <code>auto.offset.reset</code> moved it to ${start} (earliest); those records were never processed.`; }
    draw(); say(msg);
  });
  bRep.addEventListener('click', () => { offs.analytics = start; draw(); say(`Replay: analytics reset its offset to the log start (${start}). billing is unaffected. Replay is just moving a number.`); });
  function reset() { gen++; running = false; bPlay.textContent = '▶ Run'; end = 5; start = 0; offs = { billing: 3, analytics: 0 }; draw(); say('Press Run to append events. Two groups read the same partition at their own offsets.'); if (reduced) { end = 12; offs = { billing: 12, analytics: 4 }; draw(); } }
  bReset.addEventListener('click', reset);
  reset();
});

/* Intro: queue removes on consume, log keeps and many groups read. */
IA.widget('kafka-why-log-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kwli-style')) document.head.append(el('style', { id: 'w-kwli-style', html: `
.w-kwli { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.w-kwli > div { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); }
.w-kwli h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-kwli .row { display: flex; gap: 4px; flex-wrap: wrap; min-height: 28px; }
.w-kwli .m { font: 11px var(--mono); border: 1px solid var(--border); border-radius: 6px; padding: 3px 6px; background: var(--surface); transition: all .3s; }
.w-kwli .m.read { border-color: var(--accent); }
.w-kwli .m.gone { opacity: 0; transform: scale(.6); }
.w-kwli .who { font: 11px var(--mono); color: var(--text-3); margin-top: 6px; }
` }));
  const q = el('div', { class: 'row' }), l = el('div', { class: 'row' });
  const qw = el('div', { class: 'who' }), lw = el('div', { class: 'who' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Same four messages, two models.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Consume' });
  root.append(el('div', { class: 'w-controls' }, btn), el('div', { class: 'w-kwli' }, el('div', {}, el('h5', { text: 'Queue' }), q, qw), el('div', {}, el('h5', { text: 'Kafka log' }), l, lw)), cap);
  let gen = 0;
  function fill() { q.innerHTML = ''; l.innerHTML = ''; for (let i = 0; i < 4; i++) { q.append(el('span', { class: 'm', text: 'm' + i })); l.append(el('span', { class: 'm', text: i + ':m' + i })); } qw.textContent = ''; lw.textContent = 'billing@0  analytics@0'; }
  btn.addEventListener('click', async () => {
    const g = ++gen; fill();
    for (let i = 0; i < 4; i++) {
      await sleep(reduced ? 0 : 700); if (g !== gen) return;
      q.children[i].classList.add('gone'); qw.textContent = `worker ${i % 2 ? 'B' : 'A'} took m${i}; it is gone`;
      l.children[i].classList.add('read'); lw.textContent = `billing@${i + 1}  analytics@${Math.floor((i + 1) / 2)}`;
    }
    cap.firstChild.textContent = 'The queue is empty. The log still holds all four; each group just moved its bookmark, and analytics can catch up or replay later.';
  });
  fill();
});
