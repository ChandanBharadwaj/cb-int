/* Fee & flows simulator: AUM path over 10 years, manager revenue, and the fee drag on an investor's $10,000. */
IA.widget('am-how-it-works', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-amh-style')) document.head.append(el('style', { id: 'w-amh-style', html: `
.w-amh-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 10px; }
.w-amh-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-amh-ctl label b { color: var(--text); font-family: var(--mono); }
.w-amh-ctl input { width: 100%; }
.w-amh-bar { fill: var(--accent); opacity: .85; }
.w-amh-fee { fill: var(--err); }
.w-amh-ax { stroke: var(--border); }
.w-amh-t { fill: var(--text-3); font-size: 10px; }
.w-amh-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-top: 10px; }
.w-amh-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); font-size: 13px; }
.w-amh-c h5 { margin: 0 0 6px; font-size: 12.5px; color: var(--accent); }
.w-amh-c div { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
.w-amh-c span:last-child { font-family: var(--mono); color: var(--text); }
.w-amh-c .bad span:last-child { color: var(--err); }
` }));
  const S = { ret: 6, flow: 2, fee: 50 };
  const START = 10; // $bn
  const fmtBn = (v) => '$' + v.toFixed(2) + 'bn';
  const fmtM = (v) => '$' + (v * 1000).toFixed(1) + 'm';
  const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const mk = (key, label, min, max, step, unit) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = (key === 'fee' ? S[key] + ' bp' : (S[key] > 0 ? '+' : '') + S[key] + unit); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const chart = el('div'), mgr = el('div', { class: 'w-amh-c' }), inv = el('div', { class: 'w-amh-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Drag the three sliders. The fund starts with $10bn.' }),
    el('div', { class: 'w-amh-ctl' },
      mk('ret', 'Market return / year', -5, 12, 0.5, '%'),
      mk('flow', 'Net flows / year (% of AUM)', -10, 10, 1, '%'),
      mk('fee', 'Fee', 3, 150, 1, '')),
    chart, el('div', { class: 'w-amh-g' }, mgr, inv)), cap);

  function render() {
    const r = S.ret / 100, f = S.flow / 100, fee = S.fee / 10000;
    const aum = [START], rev = [];
    for (let y = 1; y <= 10; y++) {
      const a0 = aum[y - 1];
      const grown = a0 * (1 + r - fee);          // market return less the fee taken out of the fund
      const a1 = Math.max(0, grown + a0 * f);    // flows arrive at year end
      rev.push(fee * (a0 + grown) / 2);          // fee on average assets during the year
      aum.push(a1);
    }
    const max = Math.max(...aum, 1);
    const W = 560, H = 190, L = 34, B = 22, bw = (W - L - 8) / 11;
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'AUM by year' });
    g.append(svg('line', { x1: L, y1: H - B, x2: W - 4, y2: H - B, class: 'w-amh-ax' }));
    aum.forEach((v, i) => {
      const h = (H - B - 14) * v / max, x = L + i * bw + 4;
      g.append(svg('rect', { x, y: H - B - h, width: bw - 8, height: h, rx: 3, class: 'w-amh-bar' }));
      if (i > 0) { const fh = Math.max(1.5, (H - B - 14) * rev[i - 1] * 20 / max); g.append(svg('rect', { x, y: H - B - fh, width: bw - 8, height: fh, class: 'w-amh-fee' })); }
      g.append(svg('text', { x: x + (bw - 8) / 2, y: H - 7, 'text-anchor': 'middle', class: 'w-amh-t', text: i === 0 ? 'now' : 'y' + i }));
      if (i === 0 || i === 10 || i === 5) g.append(svg('text', { x: x + (bw - 8) / 2, y: H - B - h - 4, 'text-anchor': 'middle', class: 'w-amh-t', text: v.toFixed(1) }));
    });
    g.append(svg('text', { x: 2, y: 12, class: 'w-amh-t', text: 'AUM $bn (red = fee revenue ×20)' }));
    chart.innerHTML = ''; chart.append(g);
    const totalRev = rev.reduce((a, b) => a + b, 0);
    mgr.innerHTML = ''; mgr.append(el('h5', { text: 'Manager’s view' }),
      el('div', {}, el('span', { text: 'AUM in year 10' }), el('span', { text: fmtBn(aum[10]) })),
      el('div', {}, el('span', { text: 'Fee revenue, year 1' }), el('span', { text: fmtM(rev[0]) })),
      el('div', {}, el('span', { text: 'Fee revenue, year 10' }), el('span', { text: fmtM(rev[9]) })),
      el('div', {}, el('span', { text: 'Total over 10 years' }), el('span', { text: fmtM(totalRev) })));
    const gross = 10000 * Math.pow(1 + r, 10), net = 10000 * Math.pow(1 + r - fee, 10);
    inv.innerHTML = ''; inv.append(el('h5', { text: 'Investor’s view: $10,000 held 10 years' }),
      el('div', {}, el('span', { text: 'Before fees' }), el('span', { text: usd(gross) })),
      el('div', {}, el('span', { text: 'After fees' }), el('span', { text: usd(net) })),
      el('div', { class: 'bad' }, el('span', { text: 'Cost of the fee' }), el('span', { text: usd(gross - net) })),
      el('div', {}, el('span', { text: 'Share of final value lost' }), el('span', { text: (gross > 0 ? (gross - net) / gross * 100 : 0).toFixed(1) + '%' })));
    const growth = aum[10] / START - 1;
    cap.firstChild.textContent = `At ${S.fee} bp the manager earns ${fmtM(rev[0])} in year 1 on $10bn. Over ten years AUM ${growth >= 0 ? 'grows' : 'shrinks'} ${Math.abs(growth * 100).toFixed(0)}% from markets (${S.ret}%/yr) and flows (${S.flow}%/yr), and revenue moves with it. The investor's fee of ${(S.fee / 100).toFixed(2)}% a year compounds to ${usd(gross - net)} on $10,000. Simplified: flows arrive at year end and the fee is charged on average assets.`;
  }
  render();
});
