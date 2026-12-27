/* Editable ownership graph: OFAC 50% rule as a level-by-level fixed point versus multiplied economic interest. */
IA.widget('sanc-entity-resolution', (root, ctx) => {
  const { el, svg, clamp } = ctx;
  if (!document.getElementById('w-ser-style')) document.head.append(el('style', { id: 'w-ser-style', html: `
.w-ser-svg { max-width: 600px; margin: 10px auto; }
.w-ser-svg text { fill: var(--text); font-size: 12px; text-anchor: middle; }
.w-ser-svg .sm { font-size: 10.5px; fill: var(--text-2); }
.w-ser-svg rect, .w-ser-svg ellipse { fill: var(--surface-2); stroke: var(--text-3); stroke-width: 1.5; }
.w-ser-svg .p { cursor: pointer; }
.w-ser-svg .p:focus { outline: none; } .w-ser-svg .p:focus ellipse { stroke-width: 3.5; }
.w-ser-svg .bad rect, .w-ser-svg .bad ellipse { stroke: var(--err); stroke-width: 2.5; }
.w-ser-svg .bad .st { fill: var(--err); font-weight: 700; }
.w-ser-svg .near rect { stroke: var(--warn); stroke-width: 2.2; } .w-ser-svg .near .st { fill: var(--warn); font-weight: 700; }
.w-ser-svg .free .st { fill: var(--ok); font-weight: 700; }
.w-ser-svg path { fill: none; stroke: var(--text-3); stroke-width: 1.6; }
.w-ser-svg path.hot { stroke: var(--err); stroke-width: 2.4; }
.w-ser-svg .w-ser-tip { fill: var(--text-3); } .w-ser-svg .w-ser-tip.hot { fill: var(--err); }
.w-ser-svg .lb { fill: var(--surface); stroke: none; }
.w-ser-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 4px 16px; margin: 8px 0; }
.w-ser-sl label { display: grid; grid-template-columns: 96px minmax(0, 1fr) 42px; gap: 8px; align-items: center; font-size: 12.5px; }
.w-ser-sl input { width: 100%; min-width: 0; } .w-ser-sl output { font-family: var(--mono); text-align: right; }
` }));
  const P = (id, name, x, y, listed) => ({ id, name, x, y, person: true, listed: !!listed });
  const C = (id, name, x, y) => ({ id, name, x, y });
  const SETS = [
    ['Two chains', () => ({ n: [P('x', 'V. Marlin', 200, 28, true), C('a', 'Alder Holding', 96, 112), C('b', 'Birch Trade', 96, 206), C('c', 'Cedar Lines', 96, 300), C('d', 'Dune Holding', 304, 112), C('e', 'Elm Freight', 304, 206)],
      e: [['x', 'a', 50], ['a', 'b', 50], ['b', 'c', 50], ['x', 'd', 49], ['d', 'e', 100]] })],
    ['10% + 40%', () => ({ n: [P('x', 'V. Marlin', 200, 28, true), C('a', 'Alder Holding', 96, 130), C('b', 'Birch Trade', 304, 200)], e: [['x', 'a', 50], ['x', 'b', 10], ['a', 'b', 40]] })],
    ['Two minority owners', () => ({ n: [P('x', 'V. Marlin', 70, 28, true), P('y', 'O. Tarn', 200, 28, true), P('z', 'K. Heron', 330, 28), C('a', 'Alder Holding', 130, 130), C('b', 'Birch Trade', 290, 220)],
      e: [['x', 'a', 30], ['y', 'a', 25], ['z', 'a', 45], ['a', 'b', 45], ['z', 'b', 55]] })],
    ['Cross-holding', () => ({ n: [P('x', 'V. Marlin', 96, 28, true), P('z', 'K. Heron', 304, 28), C('a', 'Alder Holding', 96, 150), C('b', 'Birch Trade', 304, 150)],
      e: [['x', 'a', 35], ['b', 'a', 30], ['a', 'b', 40], ['z', 'b', 60]] })]
  ];
  let i = 0, g = SETS[0][1]();
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Example structure' });
  SETS.forEach(([name], j) => { const b = el('button', { text: name }); b.addEventListener('click', () => { i = j; g = SETS[j][1](); sliders(); draw(); }); seg.append(b); });
  const reset = el('button', { class: 'btn', text: '↺ Reset' }); reset.addEventListener('click', () => { g = SETS[i][1](); sliders(); draw(); });
  const host = el('div'), sl = el('div', { class: 'w-ser-sl' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a structure. Click a person (oval) to list or delist. Move a stake.' }), el('div', { class: 'w-controls' }, seg, reset), host, el('div', { class: 'kicker', text: 'Stakes' }), sl, cap));
  const node = (id) => g.n.find((n) => n.id === id);

  function compute() {
    const blocked = new Map(g.n.filter((n) => n.listed).map((n) => [n.id, 0]));   // id -> round
    const agg = {};
    for (let r = 1; ; r++) {
      const add = [];
      g.n.filter((n) => !n.person).forEach((n) => {
        agg[n.id] = g.e.filter(([o, t]) => t === n.id && blocked.has(o)).reduce((s, x) => s + x[2], 0);
        if (!blocked.has(n.id) && agg[n.id] >= 50) add.push(n.id);
      });
      if (!add.length) break;
      add.forEach((id) => blocked.set(id, r));
    }
    const v = Object.fromEntries(g.n.map((n) => [n.id, n.listed ? 1 : 0]));
    for (let k = 0; k < 300; k++) g.n.filter((n) => !n.person).forEach((n) => { v[n.id] = Math.min(1, g.e.filter(([, t]) => t === n.id).reduce((s, [o, , p]) => s + v[o] * p / 100, 0)); });
    return { blocked, agg, v };
  }
  function sliders() {
    sl.innerHTML = '';
    g.e.forEach((e) => {
      const out = el('output', { text: e[2] + '%' });
      const r = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(e[2]), 'aria-label': `Stake of ${node(e[0]).name} in ${node(e[1]).name}` });
      r.addEventListener('input', () => {
        const others = g.e.filter((x) => x !== e && x[1] === e[1]).reduce((s, x) => s + x[2], 0);
        e[2] = clamp(+r.value, 0, 100 - others); r.value = String(e[2]); out.textContent = e[2] + '%'; draw();
      });
      sl.append(el('label', {}, el('span', { text: `${node(e[0]).name.split(' ')[node(e[0]).person ? 1 : 0]} → ${node(e[1]).name.split(' ')[0]}` }), r, out));
    });
  }
  function draw() {
    [...seg.children].forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', String(j === i)); });
    const { blocked, agg, v } = compute();
    const fmt = (x) => (Math.round(x * 1000) / 10) + '%';
    const H = Math.max(...g.n.map((n) => n.y)) + 34;
    const parts = [];
    g.e.forEach(([o, t, p]) => {
      const a = node(o), b = node(t), hot = blocked.has(o) && p > 0;
      const twin = g.e.some(([o2, t2]) => o2 === t && t2 === o), side = twin ? (a.x < b.x ? -14 : 14) : 0;
      const vert = Math.abs(b.x - a.x) < 60 || b.y - a.y > 60;
      const x1 = vert ? a.x : a.x + Math.sign(b.x - a.x) * 62, y1 = vert ? a.y + (a.person ? 17 : 24) : a.y + side;
      const x2 = vert ? b.x : b.x - Math.sign(b.x - a.x) * 66, y2 = vert ? b.y - 28 : b.y + side;
      const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, f = twin ? 0.5 : 0.4, mx = x1 + (x2 - x1) * f, my = y1 + (y2 - y1) * f;
      parts.push(svg('path', { class: hot ? 'hot' : '', d: `M${x1} ${y1} L${x2} ${y2}`, 'stroke-dasharray': p ? '0' : '3 4' }),
        svg('polygon', { class: 'w-ser-tip' + (hot ? ' hot' : ''), points: '0,-5 9,0 0,5', transform: `translate(${x2 - 6 * Math.cos(ang * Math.PI / 180)} ${y2 - 6 * Math.sin(ang * Math.PI / 180)}) rotate(${ang})` }),
        svg('rect', { class: 'lb', x: mx - 17, y: my - 9, width: 34, height: 17, rx: 4 }), svg('text', { x: mx, y: my + 4, text: p + '%' }));
    });
    g.n.forEach((n) => {
      if (n.person) {
        const q = svg('g', { class: 'p' + (n.listed ? ' bad' : ''), tabindex: '0', role: 'button', 'aria-pressed': String(n.listed), 'aria-label': `${n.name}, ${n.listed ? 'listed' : 'not listed'}` },
          svg('ellipse', { cx: n.x, cy: n.y, rx: 58, ry: 19 }), svg('text', { x: n.x, y: n.y - 1, text: n.name }), svg('text', { class: 'sm st', x: n.x, y: n.y + 12, text: n.listed ? 'LISTED' : 'not listed' }));
        const flip = () => { n.listed = !n.listed; draw(); };
        q.addEventListener('click', flip); q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(); } });
        parts.push(q);
      } else {
        const bad = blocked.has(n.id), near = !bad && (agg[n.id] >= 25 || v[n.id] >= 0.25);
        parts.push(svg('g', { class: bad ? 'bad' : near ? 'near' : 'free' }, svg('rect', { x: n.x - 60, y: n.y - 25, width: 120, height: 50, rx: 9 }),
          svg('text', { x: n.x, y: n.y - 11, text: n.name }), svg('text', { class: 'sm st', x: n.x, y: n.y + 3, text: `OFAC ${Math.round(agg[n.id])}%: ${bad ? 'BLOCKED' : near ? 'review' : 'free'}` }), svg('text', { class: 'sm', x: n.x, y: n.y + 17, text: `interest ${fmt(v[n.id])}` })));
      }
    });
    host.innerHTML = '';
    host.append(svg('svg', { class: 'w-ser-svg', viewBox: `0 0 400 ${H}`, role: 'group', 'aria-label': 'Ownership graph' }, parts));
    const cos = g.n.filter((n) => !n.person), hit = cos.filter((n) => blocked.has(n.id));
    const small = hit.filter((n) => v[n.id] < 0.5).sort((a, b) => v[a.id] - v[b.id])[0], wide = cos.filter((n) => !blocked.has(n.id) && v[n.id] >= 0.25).sort((a, b) => (v[b.id] - agg[b.id] / 100) - (v[a.id] - agg[a.id] / 100))[0];
    let t = !g.n.some((n) => n.listed) ? 'Nobody is listed, so nothing can spread. Loops between companies do not block anybody on their own.' : hit.length ? `Blocked: ${hit.map((n) => `${n.name} (round ${blocked.get(n.id)}, ${agg[n.id]}%)`).join(', ')}. ` : 'No company reaches 50% held by blocked owners. ';
    if (small) t += `${small.name} carries only ${fmt(v[small.id])} economic interest and is still blocked: a blocked owner’s stake counts in full. `;
    if (wide) t += `${wide.name} carries ${fmt(v[wide.id])} and is not blocked under this rule: blocked owners hold ${agg[wide.id]}% directly, and stakes held by a free company count as zero. Send it to review.`;
    cap.className = 'caption ' + (hit.length ? 'err' : wide ? 'warn' : 'ok'); cap.firstChild.textContent = t;
  }
  sliders(); draw();
});
