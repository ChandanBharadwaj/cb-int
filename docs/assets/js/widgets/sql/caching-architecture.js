/* Caching patterns: sequence animator with App A / App B / Cache / DB lanes, incl. the stale-fill race. */
IA.widget('caching-architecture', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-cach-style')) document.head.append(el('style', { id: 'w-cach-style', html: `
.w-cach svg { width: 100%; height: auto; display: block; }
.w-cach .ln { stroke: var(--border); stroke-dasharray: 4 4; }
.w-cach .hd rect { fill: var(--surface-2); stroke: var(--border); }
.w-cach .hd text { fill: var(--text); font: 600 12px var(--mono); text-anchor: middle; }
.w-cach .msg line { stroke: var(--accent); stroke-width: 1.6; }
.w-cach .msg path { fill: var(--accent); }
.w-cach .msg text { fill: var(--text); font: 11px var(--mono); text-anchor: middle; }
.w-cach .msg.bad line { stroke: var(--err); } .w-cach .msg.bad path { fill: var(--err); } .w-cach .msg.bad text { fill: var(--err); font-weight: 700; }
.w-cach .msg.ok line { stroke: var(--ok); } .w-cach .msg.ok path { fill: var(--ok); }
.w-cach .msg { animation: capin .35s ease both; }
.w-cach-state { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.w-cach-state span { font: 12px var(--mono); border: 1px solid var(--border); border-radius: 8px; padding: 3px 8px; background: var(--surface); }
.w-cach-state span.bad { border-color: var(--err); color: var(--err); }
` }));
  const X = { A: 70, B: 200, C: 330, D: 460 };
  const P = {
    aside: { name: 'Cache-aside read', steps: [
      ['A', 'C', 'GET user:7', '', null, null, 'App asks the cache first.'],
      ['C', 'A', 'miss (nil)', '', null, null, 'Miss: the app (not the cache) is responsible for loading.'],
      ['A', 'D', 'SELECT … id=7', '', null, null, 'Read the source of truth.'],
      ['D', 'A', 'v1', 'ok', null, null, 'DB returns v1.'],
      ['A', 'C', 'SET user:7 v1 EX 300', '', 'v1', null, 'Store it with a time to live (TTL). If an invalidation is ever missed, the stale value still expires.'],
      ['B', 'C', 'GET user:7', '', null, null, 'Next reader…'],
      ['C', 'B', 'hit v1', 'ok', null, null, '…hits. Only misses pay the database round-trip.']] },
    write: { name: 'Write: update DB, delete key', steps: [
      ['A', 'D', 'UPDATE … v2; COMMIT', '', null, 'v2', 'Write to the DB first. The DB is the truth.'],
      ['A', 'C', 'DEL user:7', '', '—', null, 'Then delete (not set) the key. Delete is idempotent and safe to retry.'],
      ['B', 'C', 'GET user:7', '', null, null, 'Next reader misses…'],
      ['B', 'D', 'SELECT', '', null, null, '…loads the fresh row…'],
      ['B', 'C', 'SET v2 EX 300', 'ok', 'v2', null, '…and fills v2. Cache and DB agree.']] },
    race: { name: 'Stale-fill race', steps: [
      ['B', 'C', 'GET user:7', '', '—', 'v1', 'Key is empty (expired). Reader B misses.'],
      ['B', 'D', 'SELECT', '', null, null, 'B reads the DB…'],
      ['D', 'B', 'v1', '', null, null, '…and gets v1. Now B is paused (GC, slow network) before writing to the cache.'],
      ['A', 'D', 'UPDATE v2; COMMIT', '', null, 'v2', 'Writer A commits v2…'],
      ['A', 'C', 'DEL user:7', '', '—', null, '…and deletes the key. Nothing to delete: the key is already empty.'],
      ['B', 'C', 'SET v1 EX 300', 'bad', 'v1', null, '<b>B wakes up and writes its stale v1.</b> Cache says v1, DB says v2 until the TTL expires.'],
      ['A', 'C', 'GET → v1 (stale!)', 'bad', null, null, 'Fixes: short TTL, delayed second delete, versioned SET (only if newer), or lease tokens (memcached-style) that invalidate in-flight fills.']] },
    through: { name: 'Write-through', steps: [
      ['A', 'C', 'PUT user:7 v2', '', null, null, 'The app writes to the cache layer (a library or proxy).'],
      ['C', 'D', 'UPDATE v2 (sync)', '', null, 'v2', 'The cache layer writes the DB synchronously…'],
      ['D', 'C', 'OK', 'ok', 'v2', null, '…then updates its own copy.'],
      ['C', 'A', 'OK', 'ok', null, null, 'Confirms after both writes. Reads always find the value, but writes pay both latencies. Rarely read data fills the cache too.']] },
    behind: { name: 'Write-behind', steps: [
      ['A', 'C', 'PUT v2', '', 'v2', null, 'The cache accepts the write…'],
      ['C', 'A', 'OK (fast)', 'ok', null, null, '…and acks immediately. DB still has v1.'],
      ['A', 'C', 'PUT v3', '', 'v3', null, 'More writes coalesce in memory.'],
      ['C', 'D', 'flush v3 (batch)', '', null, 'v3', 'A background flusher writes the latest value in batches. This suits counters well.'],
      ['C', 'C', 'crash before flush = lost', 'bad', null, null, '<b>Risk:</b> acknowledged writes live only in cache memory until flushed. Others reading the DB see old data.']] }
  };
  let pat = 'race', k = 0, gen = 0, running = false, st;
  const seg = el('div', { class: 'seg' });
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step' }), bReset = el('button', { class: 'btn', text: 'Reset' });
  const btns = Object.entries(P).map(([id, p]) => { const b = el('button', { text: p.name }); b.addEventListener('click', () => { pat = id; btns.forEach((x) => x.classList.toggle('on', x === b)); reset(); }); return b; });
  seg.append(...btns); btns[2].classList.add('on');
  const host = el('div', { class: 'w-cach' });
  const state = el('div', { class: 'w-cach-state' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-controls' }, seg), el('div', { class: 'w-controls' }, bPlay, bStep, bReset), host, state, cap);
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (t, a, txt) => { const n = document.createElementNS(NS, t); for (const k2 in a) n.setAttribute(k2, a[k2]); if (txt != null) n.textContent = txt; return n; };
  let svg;
  function draw() {
    host.innerHTML = '';
    svg = mk('svg', { viewBox: '0 0 530 380', role: 'img', 'aria-label': 'Sequence diagram' });
    [['A', 'App A'], ['B', 'App B'], ['C', 'Cache'], ['D', 'DB']].forEach(([id, n]) => {
      const g = mk('g', { class: 'hd' }); g.append(mk('rect', { x: X[id] - 48, y: 6, width: 96, height: 26, rx: 7 }), mk('text', { x: X[id], y: 24 }, n));
      svg.append(mk('line', { class: 'ln', x1: X[id], y1: 32, x2: X[id], y2: 375 }), g);
    });
    host.append(svg); st = { cache: '—', db: 'v1' }; renderState();
  }
  function renderState() {
    state.innerHTML = '';
    const stale = st.cache !== '—' && st.cache !== st.db;
    state.append(el('span', { class: stale ? 'bad' : '', text: 'cache: ' + st.cache }), el('span', { text: 'db: ' + st.db }), el('span', { text: stale ? 'STALE' : 'consistent', class: stale ? 'bad' : '' }));
  }
  function arrow(f, t, label, cls, y) {
    const g = mk('g', { class: 'msg ' + cls });
    if (f === t) { g.append(mk('line', { x1: X[f], y1: y, x2: X[f] + 30, y2: y }), mk('text', { x: X[f] - 40, y: y - 4 }, label)); svg.append(g); return; }
    const dir = X[t] > X[f] ? 1 : -1, x2 = X[t] - dir * 4;
    g.append(mk('line', { x1: X[f], y1: y, x2, y2: y }), mk('path', { d: `M${x2} ${y} l${-dir * 8} -4 v8 z` }), mk('text', { x: (X[f] + X[t]) / 2, y: y - 5 }, label));
    svg.append(g);
  }
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function step() {
    const S = P[pat].steps; if (k >= S.length) return false;
    const [f, t, label, cls, c, d, text] = S[k];
    arrow(f, t, label, cls, 56 + k * 44);
    if (c != null) st.cache = c; if (d != null) st.db = d; renderState(); say(text);
    k++; if (k >= S.length) bStep.disabled = true; return true;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; bStep.disabled = false; draw(); say('Pick a pattern and press Play. Start with the stale-fill race: it is the bug behind “cache shows old data for 5 minutes”.'); if (reduced) { while (step()); } }
  bStep.addEventListener('click', () => { running = false; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= P[pat].steps.length) reset();
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen && step()) await sleep(reduced ? 300 : 1500);
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});

/* Intro: hit vs miss latency, and what TTL does. */
IA.widget('caching-architecture-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-cachi-style')) document.head.append(el('style', { id: 'w-cachi-style', html: `
.w-cachi-row { display: grid; grid-template-columns: 70px 1fr 70px; gap: 8px; align-items: center; margin: 6px 0; font: 12px var(--mono); }
.w-cachi-bar { height: 14px; border-radius: 7px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; }
.w-cachi-bar i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .6s; }
.w-cachi-bar i.miss { background: var(--err); }
` }));
  const rows = [];
  const box = el('div');
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Ten requests for the same product. Only the misses pay the database cost.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Send 10 requests' });
  root.append(el('div', { class: 'w-controls' }, btn), box, cap);
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen; box.innerHTML = ''; let total = 0;
    for (let i = 0; i < 10; i++) {
      const miss = i === 0 || i === 7; const ms = miss ? 40 : 1; total += ms;
      const bar = el('i', { class: miss ? 'miss' : '' });
      box.append(el('div', { class: 'w-cachi-row' }, el('span', { text: 'req ' + (i + 1) }), el('div', { class: 'w-cachi-bar' }, bar), el('span', { text: (miss ? 'MISS ' : 'hit ') + ms + 'ms' })));
      await sleep(reduced ? 0 : 60); bar.style.width = (ms / 40 * 100) + '%';
      cap.firstChild.textContent = i === 7 ? 'Request 8: the TTL expired, so one request reloads from the DB and refills the cache.' : miss ? 'Miss: read the DB (40 ms), then store the answer in the cache.' : 'Hit: answered from memory in ~1 ms.';
      await sleep(reduced ? 0 : 500); if (g !== gen) return;
    }
    cap.firstChild.textContent = `Total ${total} ms vs 400 ms without a cache. Hit ratio 80%.`;
  });
});
