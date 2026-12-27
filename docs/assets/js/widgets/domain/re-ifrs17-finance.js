/* CSM roll-forward simulator: inception, two estimate changes, release by equal coverage units, loss component. */
IA.widget('re-ifrs17-finance', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-reif-style')) document.head.append(el('style', { id: 'w-reif-style', html: `
.w-reif-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 18px; margin: 12px 0; }
.w-reif-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-reif-sl label b { color: var(--text); font-family: var(--mono); }
.w-reif-lg { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12.5px; color: var(--text-2); }
.w-reif-lg i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
.w-reif-tw { overflow-x: auto; margin: 6px 0 10px; }
.w-reif-tw table { width: 100%; border-collapse: collapse; font-family: var(--mono); font-size: 12px; }
.w-reif-tw th, .w-reif-tw td { border-bottom: 1px solid var(--border); padding: 5px 4px; text-align: right; white-space: nowrap; }
.w-reif-tw th { color: var(--text-3); font-weight: 600; white-space: normal; font-family: inherit; }
.w-reif-tw td.neg { color: var(--err); } .w-reif-tw td.b { font-weight: 700; }
@media (max-width: 480px) { .w-reif-tw table { font-size: 11px; } .w-reif-tw th, .w-reif-tw td { padding: 5px 2px; } }
` }));
  const PRE = { 'Calm': [800, 50, 0, 0], 'Costs rise': [800, 50, 40, 0], 'Turns onerous': [800, 50, 180, 0], 'Turns, then recovers': [800, 50, 180, -60], 'Onerous from day one': [990, 50, 0, 0] };
  const S = { cost: 800, ra: 50, c2: 40, c4: 0 }, N = 5, R = 0.04;
  const r2 = (x) => Math.round(x * 100) / 100, f = (x) => (x < -0.004 ? '−' : '') + Math.abs(x).toFixed(1);
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Examples' }), sl = el('div', { class: 'w-reif-sl' }), ins = {};
  Object.entries(PRE).forEach(([n, v]) => {
    const b = el('button', { text: n, class: n === 'Costs rise' ? 'on' : '' });
    b.addEventListener('click', () => { [S.cost, S.ra, S.c2, S.c4] = v; Object.entries(ins).forEach(([k, [i, o]]) => { i.value = S[k]; o.textContent = lab(k); }); mark(b); render(); });
    seg.append(b);
  });
  const mark = (b) => [...seg.children].forEach((c) => c.classList.toggle('on', c === b));
  const lab = (k) => (k[0] === 'c' && k !== 'cost' && S[k] > 0 ? '+' : '') + S[k];
  [['cost', 'Expected claims & costs (present value)', 700, 1000, 10], ['ra', 'Risk adjustment', 0, 100, 10], ['c2', 'Year 2: cost estimate changes by', -100, 250, 10], ['c4', 'Year 4: cost estimate changes by', -100, 250, 10]].forEach(([k, l, min, max, step]) => {
    const o = el('b', { text: lab(k) }), i = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': l });
    i.addEventListener('input', () => { S[k] = +i.value; o.textContent = lab(k); mark(null); render(); });
    ins[k] = [i, o]; sl.append(el('label', {}, l + ' ', o, i));
  });
  const lg = el('div', { class: 'w-reif-lg', html: '<span><i style="background:var(--accent)"></i>CSM at year end (profit still to come)</span><span><i style="background:var(--err)"></i>loss component</span><span><i style="background:var(--accent-2)"></i>effect on profit in the year</span>' });
  const chart = el('div'), tw = el('div', { class: 'w-reif-tw' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Pick an example or drag the sliders' }), seg, sl, lg, chart, tw, cap));

  function run() {
    const m0 = 1000 - S.cost - S.ra; let csm = Math.max(m0, 0), lc = Math.max(-m0, 0);
    const rows = [{ y: 'Start', open: 0, int: 0, chg: 0, rel: 0, close: csm, lc, pl: -lc }];
    for (let y = 1; y <= N; y++) {
      const open = csm, int = r2(csm * R), d = y === 2 ? S.c2 : y === 4 ? S.c4 : 0, net = csm + int - lc - d;
      const c1 = r2(Math.max(net, 0)), l1 = r2(Math.max(-net, 0)), rem = N - y + 1;
      const rel = r2(c1 / rem), lrel = r2(l1 / rem);
      const pl = r2(rel + (lc - l1));
      csm = r2(c1 - rel); const adj = r2(c1 - open - int); lc = r2(l1 - lrel);
      rows.push({ y, open, int, chg: adj, rel, close: csm, lc, pl: pl, lossNow: Math.max(0, r2(l1 - (rows[rows.length - 1].lc))), rev: Math.max(0, r2(rows[rows.length - 1].lc - l1)) });
    }
    return rows;
  }
  function render() {
    const D = run(), W = Math.min(640, Math.max(340, root.clientWidth || 640)), H = 220, L = 38, T = 14, B = 24;
    const v = D.flatMap((r) => [r.close, -r.lc, r.pl]), hi = Math.max(20, ...v) * 1.12, lo = Math.min(0, ...v) * 1.15 - 4;
    const y = (z) => T + (hi - z) / (hi - lo) * (H - T - B), gw = (W - L - 4) / D.length, g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'CSM, loss component and profit effect per year' });
    const st = [10, 25, 50, 100, 200].find((s) => (hi - lo) / s <= 6) || 400;
    for (let z = Math.ceil(lo / st) * st; z <= hi; z += st) {
      g.append(svg('line', { x1: L, x2: W, y1: y(z), y2: y(z), stroke: 'var(--border)', 'stroke-width': z === 0 ? 2 : 1 }));
      const t = svg('text', { x: L - 5, y: y(z) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-3)' }); t.textContent = z; g.append(t);
    }
    D.forEach((r, i) => {
      const x = L + i * gw, bw = gw * 0.34;
      const bar = (z, dx, c) => { if (Math.abs(z) > 0.004) g.append(svg('rect', { x: x + gw * dx, width: bw, y: Math.min(y(0), y(z)), height: Math.max(1, Math.abs(y(z) - y(0))), rx: 2, fill: c })); };
      bar(r.close, 0.12, 'var(--accent)'); bar(-r.lc, 0.12, 'var(--err)'); bar(r.pl, 0.5, 'var(--accent-2)');
      const t = svg('text', { x: x + gw * 0.48, y: H - 7, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--text-3)' }); t.textContent = i ? 'year ' + i : 'start'; g.append(t);
    });
    chart.innerHTML = ''; chart.append(g);
    const td = (x, c) => `<td class="${x < -0.004 ? 'neg ' : ''}${c || ''}">${f(x)}</td>`;
    tw.innerHTML = '<table><thead><tr><th>Year</th><th>Open</th><th>+4%</th><th>Change</th><th>Release</th><th>Close</th><th>Loss comp.</th><th>Profit</th></tr></thead><tbody>' +
      D.map((r) => `<tr><td>${r.y}</td>${td(r.open)}${td(r.int)}${td(r.chg)}${td(-r.rel)}${td(r.close, 'b')}${td(r.lc)}${td(r.pl, 'b')}</tr>`).join('') + '</tbody></table>';
    const m0 = 1000 - S.cost - S.ra, L2 = D[2].lossNow || 0, L4 = D[4].lossNow || 0, V4 = D[4].rev || 0;
    let t = m0 < 0 ? `Day one: 1 000 premium does not cover ${S.cost} + ${S.ra}. The group is onerous and ${-m0} is a loss before the first day of cover. `
      : `Day one: 1 000 − ${S.cost} − ${S.ra} = ${m0} of margin. Profit on the first day: 0. `;
    if (L2 > 0) t += `Year 2: the rise of ${S.c2} is more than the CSM can absorb. The CSM is empty, the group is onerous, and ${f(L2)} is recognised as a loss at once. `;
    else if (S.c2 > 0) t += `Year 2: the rise of ${S.c2} does not appear as a loss. It lowers the CSM, so every remaining year releases less. `;
    else if (S.c2 < 0) t += `Year 2: better estimates of ${-S.c2} are not taken as profit now. They first reverse any loss, then raise the CSM. `;
    if (L4 > 0) t += `Year 4: a further loss of ${f(L4)}. `;
    else if (S.c4 < 0 && V4 > 0) t += `Year 4: the improvement first reverses ${f(V4)} of the old loss through profit. ${D[4].close > 0 ? 'Only the rest rebuilds a CSM.' : 'Nothing is left to rebuild a CSM.'} `;
    if (!(S.c2 || S.c4 || m0 < 0)) t += 'No surprises: the margin is released in five steps that grow slightly, because the unreleased part earns interest. ';
    cap.firstChild.textContent = t;
  }
  render();
});
