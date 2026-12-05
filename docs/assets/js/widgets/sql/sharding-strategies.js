/* Consistent hash ring: add/remove nodes, optional vnodes; compare keys moved vs hash % N. */
IA.widget('sharding-strategies', (root, ctx) => {
  const { el, svg, reduced } = ctx;
  if (!document.getElementById('w-shr-css')) document.head.append(el('style', { id: 'w-shr-css', text: `
.w-shr .ring{fill:none;stroke:var(--border);stroke-width:2}
.w-shr .key{transition:all .5s}
.w-shr .key.mv{stroke:var(--err);stroke-width:2.5}
.w-shr .lbl{font-size:11px;fill:var(--text)}
.w-shr .bars{display:grid;gap:4px;margin-top:8px}
.w-shr .bar{display:flex;align-items:center;gap:6px;font-size:12px}
.w-shr .bar span:first-child{width:34px;flex:none}
.w-shr .bar i{display:block;height:10px;border-radius:4px;transition:width .4s}
.w-shr .cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.w-shr .cmp div{border:1px solid var(--border);border-radius:8px;padding:6px 8px;background:var(--surface);font-size:12px;color:var(--text-3)}
.w-shr .cmp b{display:block;font-size:20px}
.w-shr .cmp .good b{color:var(--ok)} .w-shr .cmp .bad b{color:var(--err)}` }));
  root.classList.add('w-shr');
  const COL = ['#4f8ef7', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444', '#84cc16'];
  const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const H = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const KEYS = Array.from({ length: 60 }, (_, i) => ({ id: 'user:' + i, p: H('user:' + i) }));
  let nodes = ['A', 'B', 'C'], vn = 1;
  const points = () => nodes.flatMap((n) => Array.from({ length: vn }, (_, i) => ({ n, p: H(n + '#' + i) }))).sort((a, b) => a.p - b.p);
  const owner = (pts, p) => (pts.find((x) => x.p >= p) || pts[0]).n;
  const modOwner = (k) => nodes.slice().sort()[Math.floor(H('m' + k.id) * 1e6) % nodes.length];
  const W = 340, C = 170, R = 130;
  const stage = svg('svg', { viewBox: `0 0 ${W} ${W}`, width: '100%', style: { maxWidth: '420px', display: 'block', margin: '0 auto' }, role: 'img', 'aria-label': 'Hash ring with nodes and keys' });
  const bars = el('div', { class: 'bars' }), cmp = el('div', { class: 'cmp' });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const xy = (p, r) => [C + r * Math.sin(p * 2 * Math.PI), C - r * Math.cos(p * 2 * Math.PI)];
  const color = (n) => COL[NAMES.indexOf(n)];
  function draw(moved) {
    stage.innerHTML = '';
    stage.append(svg('circle', { class: 'ring', cx: C, cy: C, r: R }));
    const pts = points();
    pts.forEach((pt) => { const [x, y] = xy(pt.p, R); const [lx, ly] = xy(pt.p, R + 20);
      stage.append(svg('rect', { x: x - 6, y: y - 6, width: 12, height: 12, rx: 2, fill: color(pt.n), stroke: 'var(--surface)' }));
      if (vn === 1) { const t = svg('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', class: 'lbl' }); t.textContent = pt.n; stage.append(t); } });
    const cnt = {}; nodes.forEach((n) => { cnt[n] = 0; });
    KEYS.forEach((k) => { const o = owner(pts, k.p); cnt[o]++; const [x, y] = xy(k.p, R - 16);
      stage.append(svg('circle', { class: 'key' + (moved && moved.has(k.id) ? ' mv' : ''), cx: x, cy: y, r: 4.5, fill: color(o) })); });
    const t = svg('text', { x: C, y: C + 4, 'text-anchor': 'middle', class: 'lbl' }); t.textContent = `${nodes.length} nodes · ${vn} vnode${vn > 1 ? 's' : ''} each`; stage.append(t);
    bars.innerHTML = ''; const max = Math.max(...Object.values(cnt));
    nodes.forEach((n) => bars.append(el('div', { class: 'bar' }, el('span', { text: n }), el('i', { style: { width: Math.min(70, cnt[n] / KEYS.length * 100 * 1.4).toFixed(1) + '%', background: color(n) } }), el('span', { class: 'tiny', text: `${cnt[n]} keys${cnt[n] === max && nodes.length > 1 ? ' (max)' : ''}` }))));
  }
  function change(fn, what) {
    const pts0 = points(), o0 = new Map(KEYS.map((k) => [k.id, owner(pts0, k.p)])), m0 = new Map(KEYS.map((k) => [k.id, modOwner(k)]));
    fn();
    const pts1 = points(), moved = new Set(); let mm = 0;
    KEYS.forEach((k) => { if (owner(pts1, k.p) !== o0.get(k.id)) moved.add(k.id); if (modOwner(k) !== m0.get(k.id)) mm++; });
    cmp.innerHTML = '';
    cmp.append(el('div', { class: 'good', html: `consistent hashing<b>${Math.round(moved.size / KEYS.length * 100)}%</b>${moved.size} of ${KEYS.length} keys moved` }),
      el('div', { class: 'bad', html: `hash % N<b>${Math.round(mm / KEYS.length * 100)}%</b>${mm} of ${KEYS.length} keys moved` }));
    narr.firstChild.innerHTML = `${what}. Keys outlined in red changed owner. On the ring, only keys on the arc next to the changed node move. With <code>% N</code>, almost every key moves to a different node.`;
    draw(moved);
    if (!reduced) setTimeout(() => draw(null), 2500);
  }
  const bAdd = el('button', { class: 'btn primary', text: '+ Add node' }), bRm = el('button', { class: 'btn', text: '− Remove node' }), bR = el('button', { class: 'btn', text: '↺ Reset' });
  const seg = el('div', { class: 'seg', 'aria-label': 'Virtual nodes' });
  [[1, '1 point/node'], [16, '16 vnodes/node']].forEach(([v, l]) => { const b = el('button', { text: l, class: v === vn ? 'on' : '' }); b.addEventListener('click', () => { [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); change(() => { vn = v; }, `Switched to ${l}`); }); seg.append(b); });
  bAdd.addEventListener('click', () => { const n = NAMES.find((x) => !nodes.includes(x)); if (!n) return; change(() => nodes.push(n), `Added node ${n}`); });
  bRm.addEventListener('click', () => { if (nodes.length <= 1) return; const n = nodes[Math.floor(nodes.length / 2)]; change(() => { nodes = nodes.filter((x) => x !== n); }, `Removed node ${n}`); });
  bR.addEventListener('click', () => { nodes = ['A', 'B', 'C']; vn = 1; [...seg.children].forEach((x, i) => x.classList.toggle('on', i === 0)); cmp.innerHTML = ''; draw(null); narr.firstChild.innerHTML = 'Each key belongs to the first node clockwise. Add a node and compare how many keys move.'; });
  root.append(el('div', { class: 'w-controls' }, bAdd, bRm, seg, bR), el('div', { class: 'w-stage' }, stage), cmp, narr, bars);
  bR.click();
});
