/* Drift-band rebalancer: market sliders, bands, trades back to target, realised gains per lot method. */
IA.widget('am-portfolio-construction', (root, ctx) => {
  const { el, clamp } = ctx;
  if (!document.getElementById('w-ampc-style')) document.head.append(el('style', { id: 'w-ampc-style', html: `
.w-ampc-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 8px 14px; margin-bottom: 8px; }
.w-ampc-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-ampc-ctl label b { color: var(--text); font-family: var(--mono); }
.w-ampc-ctl input { width: 100%; }
.w-ampc-seg { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin: 6px 0 10px; font-size: 12.5px; color: var(--text-3); }
.w-ampc-row { display: grid; grid-template-columns: 92px 1fr 92px; gap: 8px; align-items: center; font-size: 12.5px; margin: 8px 0; }
.w-ampc-row span { font-family: var(--mono); text-align: right; font-size: 12px; }
.w-ampc-trk { position: relative; height: 20px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; }
.w-ampc-band { position: absolute; top: 0; bottom: 0; background: var(--accent-soft); border-left: 1px dashed var(--accent); border-right: 1px dashed var(--accent); }
.w-ampc-tgt { position: absolute; top: -3px; bottom: -3px; left: 50%; border-left: 2px solid var(--text-3); }
.w-ampc-dot { position: absolute; top: 50%; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: var(--ok); transition: left .25s; }
.w-ampc-row.out .w-ampc-dot { background: var(--err); } .w-ampc-row.out span { color: var(--err); }
.w-ampc-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
.w-ampc-tb th, .w-ampc-tb td { padding: 5px 3px; border-bottom: 1px solid var(--border); text-align: right; font-family: var(--mono); }
.w-ampc-tb th { font-family: inherit; color: var(--text-3); font-size: 11.5px; font-weight: 600; }
.w-ampc-tb th:first-child, .w-ampc-tb td:first-child { text-align: left; font-family: inherit; }
.w-ampc-tb tr.tot td { font-weight: 700; border-top: 2px solid var(--text-3); }
@media (max-width: 480px) { .w-ampc-row { grid-template-columns: 74px 1fr 84px; } .w-ampc-tb { font-size: 11.5px; } }
` }));
  const S = { us: 25, bd: -5, in: -10, band: 5, lot: 'FIFO', trig: 'band' };
  // lots: [label, shares, cost, long-term?] ; list order is purchase order
  const A = [
    { k: 'us', n: 'US equity', t: 0.6, p0: 100, lots: [['2019', 2500, 60, true], ['2024', 2000, 95, true], ['Aug 2026', 1500, 108, false]] },
    { k: 'bd', n: 'Bonds', t: 0.3, p0: 50, lots: [['2021', 4000, 52, true], ['May 2026', 2000, 49, false]] },
    { k: 'in', n: 'Intl equity', t: 0.1, p0: 40, lots: [['2020', 1500, 30, true], ['Jun 2026', 1000, 41, false]] }
  ];
  const LT = 0.15, ST = 0.30;
  const usd = (v) => (v < -0.5 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  const mk = (key, label, min, max, step, fmt) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = fmt(S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const segs = (key, label, opts) => { const g = el('div', { class: 'seg', role: 'group', 'aria-label': label }), bs = opts.map(([v, t]) => { const b = el('button', { text: t }); b.addEventListener('click', () => { S[key] = v; sync(); render(); }); g.append(b); return [v, b]; }); const sync = () => bs.forEach(([v, b]) => { b.classList.toggle('on', S[key] === v); b.setAttribute('aria-pressed', String(S[key] === v)); }); sync(); return g; };
  const pct = (v) => (v > 0 ? '+' : '') + v + '%';
  const drift = el('div'), tb = el('table', { class: 'w-ampc-tb' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'A $1,000,000 taxable account targets 60 / 30 / 10. Move the markets, set the band, then compare the lot methods.' }),
    el('div', { class: 'w-ampc-ctl' }, mk('us', 'US equity move', -30, 40, 5, pct), mk('bd', 'Bond move', -15, 15, 1, pct), mk('in', 'Intl equity move', -30, 40, 5, pct), mk('band', 'Drift band', 1, 10, 1, (v) => '±' + v + ' points')),
    el('div', { class: 'w-ampc-seg' }, 'Trade when', segs('trig', 'Trigger', [['band', 'band broken'], ['cal', 'calendar date']])),
    el('div', { class: 'w-ampc-seg' }, 'Sell lots by', segs('lot', 'Lot method', [['FIFO', 'FIFO'], ['HIGH', 'Highest cost'], ['AVG', 'Average']])),
    drift, tb), cap);

  function sell(a, price, amount, method) {
    let q = amount / price, st = 0, lt = 0;
    const tot = a.lots.reduce((s, l) => s + l[1], 0), avg = a.lots.reduce((s, l) => s + l[1] * l[2], 0) / tot;
    const order = method === 'HIGH' ? [...a.lots].sort((x, y) => y[2] - x[2]) : a.lots;
    for (const l of order) { const u = Math.min(q, l[1]); if (u <= 0) break; const g = u * (price - (method === 'AVG' ? avg : l[2])); if (l[3]) lt += g; else st += g; q -= u; }
    return { st, lt };
  }
  const tax = (st, lt) => { if (st < 0 && lt > 0) { lt += st; st = 0; } else if (lt < 0 && st > 0) { st += lt; lt = 0; } return Math.max(0, st) * ST + Math.max(0, lt) * LT; };
  function run(method, rows, total) {
    let st = 0, lt = 0;
    const tr = rows.map((r) => { const amt = r.a.t * total - r.v; const g = amt < 0 ? sell(r.a, r.p, -amt, method) : { st: 0, lt: 0 }; st += g.st; lt += g.lt; return { r, amt, g }; });
    return { tr, st, lt, tax: tax(st, lt) };
  }
  function render() {
    const rows = A.map((a) => { const p = a.p0 * (1 + S[a.k] / 100); return { a, p, v: p * a.lots.reduce((s, l) => s + l[1], 0) }; });
    const total = rows.reduce((s, r) => s + r.v, 0); let out = 0;
    drift.innerHTML = '';
    rows.forEach((r) => {
      const w = r.v / total * 100, d = w - r.a.t * 100, bad = Math.abs(d) > S.band + 1e-9; if (bad) out++;
      const x = clamp(50 + d / 12 * 50, 2, 98), h = S.band / 12 * 50;
      drift.append(el('div', { class: 'w-ampc-row' + (bad ? ' out' : '') }, el('b', { text: r.a.n }), el('div', { class: 'w-ampc-trk' }, el('div', { class: 'w-ampc-band', style: { left: 50 - h + '%', right: 50 - h + '%' } }), el('div', { class: 'w-ampc-tgt' }), el('div', { class: 'w-ampc-dot', style: { left: x + '%' } })), el('span', { text: `${w.toFixed(1)}% (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)})` })));
    });
    tb.innerHTML = '';
    const go = S.trig === 'cal' || out > 0;
    if (!go) { cap.firstChild.textContent = `Account ${usd(total)}. Every weight is inside its ±${S.band}-point band, so nothing is traded: no cost and no realised gain. The price is living with some drift. Narrow the band or choose “calendar date” to force a trade.`; return; }
    const R = run(S.lot, rows, total);
    tb.innerHTML = '<tr><th>Trade</th><th>amount</th><th>short-term</th><th>long-term</th></tr>' + R.tr.map(({ r, amt, g }) => `<tr><td>${amt < 0 ? 'Sell' : 'Buy'} ${r.a.n}</td><td>${usd(Math.abs(amt))}</td><td>${amt < 0 ? usd(g.st) : '–'}</td><td>${amt < 0 ? usd(g.lt) : '–'}</td></tr>`).join('') + `<tr class="tot"><td>Realised gain</td><td></td><td>${usd(R.st)}</td><td>${usd(R.lt)}</td></tr>`;
    const o = [['FIFO', 'FIFO'], ['HIGH', 'highest cost'], ['AVG', 'average']].map(([m, n]) => `${n} ${usd(run(m, rows, total).tax)}`).join(', ');
    cap.firstChild.textContent = `${S.trig === 'cal' ? 'Calendar date reached: trade whatever the drift is.' : out + ' of 3 weights left the band.'} All assets go back to 60 / 30 / 10 of ${usd(total)}. Estimated tax at example rates (30% short-term, 15% long-term, losses offset gains): ${o}. The trades are the same under all three; only the lots recorded as sold differ, and the shares you keep carry the difference into the future.`;
  }
  render();
});
