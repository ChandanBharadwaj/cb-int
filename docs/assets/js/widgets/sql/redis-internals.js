/* Redis Cluster slot map: key -> CRC16 (XMODEM) mod 16384 -> master; failover promotes a replica and clients follow MOVED. */
IA.widget('redis-internals', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-rdi-style')) document.head.append(el('style', { id: 'w-rdi-style', html: `
.w-rdi-in { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.w-rdi-in input { font-family: var(--mono); font-size: 13px; padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: inherit; min-width: 0; flex: 1 1 160px; }
.w-rdi-out { font-family: var(--mono); font-size: 12.5px; margin: 8px 0; min-height: 20px; word-break: break-word; }
.w-rdi-out b { color: var(--accent); }
.w-rdi-svg { width: 100%; height: auto; display: block; }
.w-rdi-node rect { transition: all .4s; }
.w-rdi-log { font-family: var(--mono); font-size: 12px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; min-height: 60px; white-space: pre-wrap; }
` }));
  function crc16(s) {
    const b = new TextEncoder().encode(s); let c = 0;
    for (const x of b) { c ^= x << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
    return c;
  }
  function hashPart(k) { const o = k.indexOf('{'); if (o < 0) return k; const e = k.indexOf('}', o + 1); if (e < 0 || e === o + 1) return k; return k.slice(o + 1, e); }
  const RANGES = [[0, 5460], [5461, 10922], [10923, 16383]];
  const st = { names: ['A', 'B', 'C'], ports: ['7000', '7001', '7002'], rep: ['A′', 'B′', 'C′'], down: -1 };
  const input = el('input', { value: '{user:42}:cart', 'aria-label': 'Redis key' });
  const out = el('div', { class: 'w-rdi-out', 'aria-live': 'polite' });
  const log = el('div', { class: 'w-rdi-log', 'aria-live': 'polite', text: 'Client slot map cached. Ready.' });
  const failBtn = el('button', { class: 'btn primary', text: '⚡ Fail master B' });
  const resetBtn = el('button', { class: 'btn', text: 'Reset' });
  const presets = ['user:42', '{user:42}:cart', '{user:42}:profile', 'foo', 'bar'].map((k) => {
    const b = el('button', { class: 'pill', text: k }); b.addEventListener('click', () => { input.value = k; calc(); }); return b;
  });
  const W = 600, H = 230;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'w-rdi-svg', role: 'img', 'aria-label': 'Slot ring across three masters' });
  // slot bar
  const barY = 20, barX = 20, barW = 560;
  const cols = ['var(--accent)', 'var(--ok)', 'var(--text-3)'];
  RANGES.forEach(([a, b], i) => {
    s.append(svg('rect', { x: barX + a / 16384 * barW, y: barY, width: (b - a + 1) / 16384 * barW, height: 18, fill: cols[i], opacity: .35, stroke: 'var(--border)' }));
    s.append(svg('text', { x: barX + (a + b) / 2 / 16384 * barW, y: barY + 34, 'text-anchor': 'middle', 'font-size': 11, fill: 'currentColor' }, `${a}–${b}`));
  });
  s.append(svg('text', { x: barX, y: barY - 6, 'font-size': 11, fill: 'currentColor' }, 'slot 0'));
  s.append(svg('text', { x: barX + barW, y: barY - 6, 'font-size': 11, 'text-anchor': 'end', fill: 'currentColor' }, '16383'));
  const marker = svg('line', { x1: 0, x2: 0, y1: barY - 4, y2: barY + 22, stroke: 'var(--err)', 'stroke-width': 3 });
  s.append(marker);
  const nodes = [], reps = [], links = [];
  for (let i = 0; i < 3; i++) {
    const cx = 100 + i * 200;
    const link = svg('line', { x1: cx, y1: 130, x2: cx, y2: 160, stroke: 'var(--border)', 'stroke-dasharray': '4 3' });
    const m = svg('g', { class: 'w-rdi-node' }, svg('rect', { x: cx - 70, y: 80, width: 140, height: 50, rx: 10, fill: 'var(--surface)', stroke: cols[i], 'stroke-width': 2 }),
      svg('text', { x: cx, y: 100, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: 'currentColor' }, ''), svg('text', { x: cx, y: 118, 'text-anchor': 'middle', 'font-size': 11, fill: 'currentColor' }, ''));
    const r = svg('g', { class: 'w-rdi-node' }, svg('rect', { x: cx - 60, y: 160, width: 120, height: 40, rx: 10, fill: 'var(--surface-2)', stroke: 'var(--border)' }),
      svg('text', { x: cx, y: 184, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }, ''));
    s.append(link, m, r); nodes.push(m); reps.push(r); links.push(link);
  }
  s.append(svg('text', { x: W / 2, y: 222, 'text-anchor': 'middle', 'font-size': 11, fill: 'currentColor', opacity: .7 }, 'replication is asynchronous (dashed)'));
  function draw(hl) {
    for (let i = 0; i < 3; i++) {
      const dead = st.down === i;
      const mt = nodes[i].querySelectorAll('text'), mr = nodes[i].querySelector('rect');
      mt[0].textContent = dead ? `${st.names[i]} ✖ down` : `master ${st.names[i]} :${st.ports[i]}`;
      mt[1].textContent = `slots ${RANGES[i][0]}–${RANGES[i][1]}`;
      mr.setAttribute('fill', dead ? 'color-mix(in srgb, var(--err) 18%, var(--surface))' : hl === i ? 'var(--accent-soft)' : 'var(--surface)');
      mr.setAttribute('stroke-dasharray', dead ? '5 4' : '');
      reps[i].querySelector('text').textContent = st.rep[i] ? `replica ${st.rep[i]}` : '(no replica)';
    }
  }
  function calc() {
    const k = input.value; const h = hashPart(k); const slot = crc16(h) % 16384;
    const i = RANGES.findIndex(([a, b]) => slot >= a && slot <= b);
    marker.setAttribute('x1', barX + slot / 16384 * barW); marker.setAttribute('x2', barX + slot / 16384 * barW);
    out.innerHTML = '';
    out.append('hashed: ', el('b', { text: JSON.stringify(h) }), ` → CRC16 = ${crc16(h)} → mod 16384 = `, el('b', { text: String(slot) }), ` → master ${st.names[i]}`);
    draw(i); return i;
  }
  input.addEventListener('input', calc);
  let gen = 0;
  async function fail() {
    const g = ++gen; failBtn.disabled = true;
    const say = async (t, ms) => { log.textContent = t; if (!reduced) await sleep(ms); return g === gen; };
    st.down = 1; draw(); if (!await say('Master B stops answering. Writes to slots 5461–10922 fail. Writes that B acknowledged but had not yet sent to its replica are lost.', 1600)) return;
    if (!await say('After cluster-node-timeout, nodes mark B as PFAIL (possibly failing) and gossip it. Once a majority of masters agree, B is marked FAIL.', 1600)) return;
    st.names[1] = 'B′'; st.ports[1] = '7004'; st.rep[1] = ''; st.down = -1; draw();
    if (!await say('Replica B′ wins the election (votes from A and C) and takes over B’s slots. Its higher configEpoch (a version number for slot ownership) makes its claim win.', 1600)) return;
    input.value = 'foo'; const i = calc();
    log.textContent = `Client sends GET foo (slot ${crc16('foo') % 16384}) to its cached address :7001 → connection refused / MOVED ${crc16('foo') % 16384} 10.0.0.4:7004\nClient refreshes its slot map and retries on B′. Old B rejoins later as a replica of B′.` + (i !== 1 ? '' : '');
    failBtn.disabled = false;
  }
  failBtn.addEventListener('click', fail);
  resetBtn.addEventListener('click', () => { gen++; Object.assign(st, { names: ['A', 'B', 'C'], ports: ['7000', '7001', '7002'], rep: ['A′', 'B′', 'C′'], down: -1 }); failBtn.disabled = false; log.textContent = 'Client slot map cached. Ready.'; calc(); });
  root.append(el('div', { class: 'w-rdi-in' }, input, ...presets), out, s, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, failBtn, resetBtn), log);
  calc();
});
