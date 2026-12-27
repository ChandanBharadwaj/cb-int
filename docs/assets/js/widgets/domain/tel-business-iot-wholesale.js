/* Ten lines, one month: overage on individual plans vs one shared data pool. */
IA.widget('tel-business-iot-wholesale', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-tbw-style')) document.head.append(el('style', { id: 'w-tbw-style', html: `
.w-tbw-svg { max-width: 640px; margin: 0 auto; }
.w-tbw-svg text { font-size: 9px; fill: var(--text-2); text-anchor: middle; }
.w-tbw-svg text.v { fill: var(--text); font-weight: 600; }
.w-tbw-svg text.l { text-anchor: end; fill: var(--accent); }
.w-tbw-svg .in { fill: var(--accent); } .w-tbw-svg .free { fill: var(--surface-2); stroke: var(--border); stroke-dasharray: 2 2; }
.w-tbw-svg .over { fill: var(--err); } .w-tbw-svg .cov { fill: var(--accent-2); }
.w-tbw-svg .lim { stroke: var(--accent); stroke-width: 1.6; stroke-dasharray: 5 3; }
.w-tbw-svg .ax { stroke: var(--border); }
.w-tbw-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
.w-tbw-k { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-tbw-k b { display: block; font-family: var(--mono); font-size: 18px; color: var(--text); }
.w-tbw-k.best { border-color: var(--ok); } .w-tbw-k.best b { color: var(--ok); }
.w-tbw-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--text-2); }
.w-tbw-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; }
` }));
  const PLANS = { 5: 20, 10: 28, 20: 40 }, POOL_FEE = 2, OVER = 4;   // plan GB -> monthly fee; extra per pooled line; price per GB over
  let gb = 10, pooled = false, month = [2, 4, 5, 6, 7, 8, 9, 13, 17, 24];
  const seg = (label, opts, get, set) => {
    const s = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([val, text]) => {
      const b = el('button', { text, class: get() === val ? 'on' : '', 'aria-pressed': String(get() === val) });
      b.addEventListener('click', () => { set(val); [...s.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
      s.append(b);
    });
    return s;
  };
  const again = el('button', { class: 'btn', text: '↻ New month', onclick: () => {
    // skewed usage: most people light, a few heavy
    month = Array.from({ length: 10 }, () => Math.max(1, Math.min(36, Math.round(7 * Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * 1.5))))).sort((a, b) => a - b); draw(); } });
  const pic = el('div'), leg = el('div', { class: 'w-tbw-leg' }), tiles = el('div', { class: 'w-tbw-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-controls' }, seg('Data per line', [[5, '5 GB'], [10, '10 GB'], [20, '20 GB']], () => gb, (x) => { gb = x; }), seg('Plan type', [[false, 'individual'], [true, 'pooled']], () => pooled, (x) => { pooled = x; }), again),
    pic, leg, tiles,
    el('div', { class: 'tiny', style: { marginTop: '8px' }, text: `Choose the plan size and type, then draw new months. Illustrative prices per line: 5 GB ${PLANS[5]}, 10 GB ${PLANS[10]}, 20 GB ${PLANS[20]}; pooling adds ${POOL_FEE} per line; each GB over costs ${OVER}.` })), cap);

  function draw() {
    const n = month.length, used = month.reduce((a, b) => a + b, 0), pool = gb * n;
    const overInd = month.reduce((a, u) => a + Math.max(0, u - gb), 0), unused = month.reduce((a, u) => a + Math.max(0, gb - u), 0);
    const overPool = Math.max(0, used - pool);
    const costInd = n * PLANS[gb] + overInd * OVER, costPool = n * (PLANS[gb] + POOL_FEE) + overPool * OVER;
    const H = 130, top = 14, max = Math.max(gb, ...month) * 1.08, y = (g) => top + H - H * g / max;
    const s = svg('svg', { viewBox: '0 0 360 166', class: 'w-tbw-svg', role: 'img', 'aria-label': `Usage of ten lines in GB: ${month.join(', ')}. Allowance ${gb} GB each.` });
    let coverLeft = unused;
    month.forEach((u, i) => {
      const x = 8 + i * 34.6, w = 26, base = Math.min(u, gb), extra = u - base;
      if (u < gb) s.append(svg('rect', { x, y: y(gb), width: w, height: y(u) - y(gb), rx: 3, class: 'free' }));
      s.append(svg('rect', { x, y: y(base), width: w, height: top + H - y(base), rx: 3, class: 'in' }));
      if (extra > 0) {
        const cov = pooled ? Math.min(extra, coverLeft) : 0; coverLeft -= cov;
        if (cov) s.append(svg('rect', { x, y: y(gb + cov), width: w, height: y(gb) - y(gb + cov), class: 'cov' }));
        if (extra > cov) s.append(svg('rect', { x, y: y(u), width: w, height: y(gb + cov) - y(u), class: 'over' }));
      }
      s.append(svg('text', { x: x + w / 2, y: y(u) - 3, class: 'v', text: u }), svg('text', { x: x + w / 2, y: top + H + 13, text: 'L' + (i + 1) }));
    });
    s.append(svg('line', { x1: 4, x2: 356, y1: top + H, y2: top + H, class: 'ax' }), svg('line', { x1: 4, x2: 356, y1: y(gb), y2: y(gb), class: 'lim' }));
    pic.innerHTML = ''; pic.append(s);
    const key = (c, t) => el('span', {}, el('i', { style: { background: c } }), t);
    leg.innerHTML = '';
    leg.append(key('var(--accent)', 'inside the line’s own allowance (dashed line)'), ...(pooled ? [key('var(--accent-2)', 'covered by others’ unused data')] : []), key('var(--err)', 'charged as overage'));
    const tile = (v, l, best) => el('div', { class: 'w-tbw-k' + (best ? ' best' : '') }, el('b', { text: v }), l);
    tiles.innerHTML = '';
    tiles.append(tile(costInd, `individual: ${n} × ${PLANS[gb]} + ${overInd} GB × ${OVER}`, costInd < costPool), tile(costPool, `pooled: ${n} × ${PLANS[gb] + POOL_FEE} + ${overPool} GB × ${OVER}`, costPool < costInd),
      tile(`${used} / ${pool} GB`, 'used of what was bought'));
    const heavy = month.filter((u) => u > gb).length, d = Math.abs(costInd - costPool);
    let t;
    if (!heavy) t = `Nobody passes ${gb} GB, so there is no overage to avoid and the pool only adds its fee: ${d} more. The plan is too big for these users: try a smaller one.`;
    else if (overPool && pooled) t = `Total use is ${used} GB against a pool of ${pool}. The pool covers what it can and the last ${overPool} GB are charged. ${costPool < costInd ? `Still ${d} cheaper than individual plans.` : costPool === costInd ? 'The two cost the same this month.' : `With so little unused data to share, the pool is ${d} dearer.`} The company needs a bigger plan, not a cleverer one.`;
    else if (pooled) t = `The ${heavy} heavy line${heavy > 1 ? 's go' : ' goes'} ${overInd} GB over, and the others left ${unused} GB unused, so nothing is charged as overage. ${costPool < costInd ? `The pool saves ${d} this month.` : costPool === costInd ? 'After the pool fee the two cost the same.' : `Even so the pool fee outweighs it: ${d} more this month.`}`;
    else t = `${heavy} line${heavy > 1 ? 's pay' : ' pays'} for ${overInd} GB over the allowance while ${unused} GB bought for the other lines expire unused. Switch to pooled to see that data used.`;
    cap.firstChild.textContent = t;
  }
  draw();
});
