/* Producer timeline: records arrive, batches close on batch.size or linger.ms, acks arrive per acks setting. */
IA.widget('producers', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kprod-style')) document.head.append(el('style', { id: 'w-kprod-style', html: `
.w-kprod svg { width: 100%; height: auto; display: block; }
.w-kprod .ax { stroke: var(--border); }
.w-kprod .lbl { fill: var(--text-3); font: 10px var(--mono); }
.w-kprod .rec { fill: var(--accent); }
.w-kprod .bat { fill: var(--accent-soft, var(--surface-2)); stroke: var(--accent); }
.w-kprod .ack { fill: var(--ok); }
.w-kprod .rep { stroke: var(--ok); stroke-dasharray: 3 2; }
.w-kprod .anim { animation: capin .35s ease both; }
.w-kprod-stats { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
.w-kprod-stats span { font: 12px var(--mono); border: 1px solid var(--border); border-radius: 8px; padding: 3px 8px; background: var(--surface); }
` }));
  const ARR = [0, 1, 2, 4, 9, 10, 11, 12, 22, 31];
  const BATCH = 4, SEND = 1, LEAD = 2, REPL = 4;
  let linger = 5, acks = 'all', gen = 0;
  const mkSeg = (vals, cur, set, fmt) => { const s = el('div', { class: 'seg' }); const bs = vals.map((v) => { const b = el('button', { text: fmt(v) }); if (v === cur) b.classList.add('on'); b.addEventListener('click', () => { bs.forEach((x) => x.classList.toggle('on', x === b)); set(v); run(); }); return b; }); s.append(...bs); return s; };
  const host = el('div', { class: 'w-kprod' }), stats = el('div', { class: 'w-kprod-stats' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
  root.append(el('div', { class: 'w-controls' }, mkSeg([0, 5, 20], linger, (v) => { linger = v; }, (v) => 'linger ' + v + 'ms' + (v === 5 ? ' (4.0)' : v === 0 ? ' (<4.0)' : ''))),
    el('div', { class: 'w-controls' }, mkSeg(['0', '1', 'all'], acks, (v) => { acks = v; }, (v) => 'acks=' + v), bPlay), host, stats, cap);
  bPlay.addEventListener('click', () => run());
  function batches() {
    const out = []; let cur = null;
    for (const t of ARR) {
      if (cur && (cur.recs.length >= BATCH || t > cur.close)) { out.push(cur); cur = null; }
      if (!cur) cur = { open: t, close: t + linger, recs: [] };
      cur.recs.push(t);
      if (cur.recs.length >= BATCH) cur.close = t;
    }
    if (cur) out.push(cur);
    const lat = acks === '0' ? 0 : acks === '1' ? SEND + LEAD : SEND + LEAD + REPL;
    return out.map((b) => { const sent = b.recs.length >= BATCH ? b.recs[b.recs.length - 1] : b.open + linger; return { ...b, sent, ack: sent + lat }; });
  }
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (t, a, txt) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; return n; };
  const X = (t) => 40 + t * 8.5;
  async function run() {
    const g = ++gen; host.innerHTML = '';
    const svg = mk('svg', { viewBox: '0 0 560 170', role: 'img', 'aria-label': 'Producer batching timeline' });
    [['records', 30], ['batches', 70], ['leader', 110], ['acks', 145]].forEach(([n, y]) => { svg.append(mk('text', { class: 'lbl', x: 0, y: y + 4 }, n), mk('line', { class: 'ax', x1: 40, y1: y, x2: 555, y2: y })); });
    for (let t = 0; t <= 60; t += 5) svg.append(mk('text', { class: 'lbl', x: X(t), y: 166, 'text-anchor': 'middle' }, t));
    host.append(svg);
    ARR.forEach((t) => svg.append(mk('circle', { class: 'rec', cx: X(t), cy: 30, r: 4 })));
    const B = batches(); let latSum = 0;
    for (const b of B) {
      await sleep(reduced ? 0 : 650); if (g !== gen) return;
      const r = mk('rect', { class: 'bat anim', x: X(b.open) - 4, y: 60, width: Math.max(8, X(b.sent) - X(b.open) + 8), height: 20, rx: 4 });
      svg.append(r, mk('text', { class: 'lbl anim', x: X(b.open), y: 56 }, b.recs.length + ' rec'));
      svg.append(mk('line', { class: 'rep anim', x1: X(b.sent), y1: 80, x2: X(b.sent + SEND), y2: 110 }));
      if (acks !== '0') svg.append(mk('circle', { class: 'ack anim', cx: X(b.ack), cy: 145, r: 5 }));
      else svg.append(mk('text', { class: 'lbl anim', x: X(b.sent), y: 141 }, 'no ack'));
      latSum += b.recs.reduce((s, t) => s + (b.ack - t), 0);
    }
    stats.innerHTML = '';
    const avg = (latSum / ARR.length).toFixed(1);
    stats.append(el('span', { text: 'requests: ' + B.length }), el('span', { text: 'avg records/batch: ' + (ARR.length / B.length).toFixed(1) }), el('span', { text: 'avg latency to ack: ' + avg + ' ms' }));
    cap.firstChild.innerHTML = (linger === 0 ? 'linger 0: batches close as soon as they can be sent, so almost one request per record (the sender batches only what queued while a request was in flight).' : `linger ${linger} ms: each batch waits up to ${linger} ms or until ${BATCH} records.`) + ' ' +
      (acks === '0' ? '<b>acks=0</b>: no confirmation at all; a lost leader loses data silently.' : acks === '1' ? '<b>acks=1</b>: leader wrote it; lost if the leader dies before followers fetch.' : '<b>acks=all</b>: waits for the ISR followers too (+' + REPL + ' ms here); with min.insync.replicas=2 it survives a broker loss.');
  }
  run();
});

/* Intro: which brokers must confirm for acks=0/1/all, and what a leader crash does. */
IA.widget('producers-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kprodi-style')) document.head.append(el('style', { id: 'w-kprodi-style', html: `
.w-kprodi { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin: 8px 0; }
.w-kprodi div { border: 1px solid var(--border); border-radius: 10px; padding: 8px 12px; font: 12px var(--mono); background: var(--surface); transition: all .3s; }
.w-kprodi div.ok { border-color: var(--ok); }
.w-kprodi div.dead { border-color: var(--err); opacity: .5; text-decoration: line-through; }
` }));
  const nodes = ['leader', 'follower 1', 'follower 2'].map((n) => el('div', { text: n }));
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Pick an acks setting: the producer sends one record, then the leader crashes.' }));
  const btns = ['0', '1', 'all'].map((v) => { const b = el('button', { class: 'btn', text: 'acks=' + v }); b.addEventListener('click', () => go(v)); return b; });
  root.append(el('div', { class: 'w-controls', style: { justifyContent: 'center' } }, ...btns), el('div', { class: 'w-kprodi' }, ...nodes), cap);
  let gen = 0;
  async function go(v) {
    const g = ++gen; nodes.forEach((n) => (n.className = ''));
    if (v !== '0') nodes[0].className = 'ok';
    if (v === 'all') { await sleep(reduced ? 0 : 500); if (g !== gen) return; nodes[1].className = 'ok'; nodes[2].className = 'ok'; }
    cap.firstChild.textContent = v === '0' ? 'Producer did not wait for anyone…' : v === '1' ? 'Producer got “OK” as soon as the leader wrote it…' : 'Producer got “OK” only after both followers had it…';
    await sleep(reduced ? 0 : 1200); if (g !== gen) return;
    nodes[0].className = 'dead';
    cap.firstChild.textContent = v === 'all' ? 'Leader crashed. A follower with the record takes over: nothing lost.' : 'Leader crashed before followers copied the record. The new leader never had it: the “sent” record is lost.';
  }
});
