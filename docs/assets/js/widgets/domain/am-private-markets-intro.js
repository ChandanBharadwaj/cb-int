/* Beginner intro: step through ten years of one commitment; cumulative cash draws the J-curve. */
IA.widget('am-private-markets-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-ampmi-style')) document.head.append(el('style', { id: 'w-ampmi-style', html: `
.w-ampmi-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 6px; margin-top: 8px; }
.w-ampmi-k div { border: 1px solid var(--border); background: var(--surface-2); border-radius: 9px; padding: 5px 8px; font-size: 11.5px; color: var(--text-3); }
.w-ampmi-k b { display: block; font-family: var(--mono); font-size: 14px; color: var(--text); }
` }));
  const call = [25, 30, 20, 10, 5, 0, 0, 0, 0, 0], dist = [0, 0, 5, 15, 30, 35, 40, 25, 15, 5], nav = [21, 47, 70, 85, 82, 66, 38, 17, 5, 0];
  const note = ['First call. Fees and costs come out of it, so the 25 paid is valued at only 21.', 'More deals are bought. Still nothing comes back.', 'The lowest point: 70 out of pocket. The first small sale returns 5.', 'Sales begin while calls continue.', 'The last call. 10 of the promise was never needed.', 'The harvest: companies are sold.', 'Cash back passes cash paid in. The curve crosses zero.', 'Smaller holdings are sold.', 'Almost everything is realised.', 'The fund winds up. 90 paid in, 170 received.'];
  let n = 1;
  const g = svg('svg', { viewBox: '0 0 420 170', role: 'img', 'aria-label': 'Cumulative cash by year', style: 'width:100%;height:auto;display:block' });
  const k = el('div', { class: 'w-ampmi-k' }), cap = el('div', { style: { fontSize: '13.5px', marginTop: '8px' }, 'aria-live': 'polite' });
  const sum = (a, m) => a.slice(0, m).reduce((s, x) => s + x, 0);
  const next = el('button', { class: 'btn primary', text: 'Next year ›' });
  next.addEventListener('click', () => { n = n === 10 ? 1 : n + 1; draw(); });
  function draw() {
    const Y = (v) => 88 - v * 0.82, X = (i) => 40 + i * 37; g.innerHTML = '';
    g.append(svg('line', { x1: 26, x2: 415, y1: Y(0), y2: Y(0), stroke: 'var(--text-3)' }), svg('text', { x: 22, y: Y(0) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-3)', text: '0' }));
    let pts = `${X(0)},${Y(0)}`;
    for (let i = 1; i <= 10; i++) {
      const on = i <= n, o = on ? 1 : 0.15, c = call[i - 1], d = dist[i - 1];
      if (c) g.append(svg('rect', { x: X(i) - 9, y: Y(0), width: 8, height: c * 0.82, fill: 'var(--err)', opacity: o * 0.7 }));
      if (d) g.append(svg('rect', { x: X(i) + 1, y: Y(d), width: 8, height: d * 0.82, fill: 'var(--ok)', opacity: o * 0.7 }));
      g.append(svg('text', { x: X(i), y: 166, 'text-anchor': 'middle', 'font-size': 11, fill: i === n ? 'var(--accent)' : 'var(--text-3)', text: String(i) }));
      if (on) pts += ` ${X(i)},${Y(sum(dist, i) - sum(call, i))}`;
    }
    g.append(svg('polyline', { points: pts, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    const C = sum(call, n), D = sum(dist, n), net = D - C;
    k.innerHTML = [['called', C], ['unfunded', 100 - C], ['received', D], ['value left', nav[n - 1]], ['net cash', (net > 0 ? '+' : net < 0 ? '−' : '') + Math.abs(net)], ['TVPI', ((D + nav[n - 1]) / C).toFixed(2) + '×']].map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('');
    cap.textContent = `Year ${n}. ${note[n - 1]}`; next.textContent = n === 10 ? '↺ Start again' : 'Next year ›';
  }
  root.append(el('div', { class: 'tiny', text: 'You promised 100. Step through the years. Red: money called. Green: money returned. Line: your total cash so far.' }), g, k, cap, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, next)); draw();
});
