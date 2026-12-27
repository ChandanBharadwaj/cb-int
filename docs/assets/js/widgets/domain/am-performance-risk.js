/* Brinson attribution calculator for 3 sectors + a TWR vs MWR mini example. */
IA.widget('am-performance-risk', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amp-style')) document.head.append(el('style', { id: 'w-amp-style', html: `
.w-amp-g { display: grid; grid-template-columns: minmax(64px, 1.2fr) repeat(4, minmax(0, 1fr)); gap: 5px 6px; align-items: center; font-size: 12.5px; }
.w-amp-g .h { color: var(--text-3); font-size: 11px; text-align: center; }
.w-amp-g input { width: 100%; min-width: 0; box-sizing: border-box; font-family: var(--mono); font-size: 12.5px; padding: 4px 3px; text-align: right; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--text); }
.w-amp-g .calc { font-family: var(--mono); text-align: right; padding: 4px 3px; color: var(--text-3); }
.w-amp-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 12px; }
.w-amp-tb th, .w-amp-tb td { padding: 4px; border-bottom: 1px solid var(--border); text-align: right; font-family: var(--mono); }
.w-amp-tb th { font-family: inherit; color: var(--text-3); font-size: 11.5px; font-weight: 600; }
.w-amp-tb th:first-child, .w-amp-tb td:first-child { text-align: left; font-family: inherit; }
.w-amp-tb tr.tot td { font-weight: 700; border-top: 2px solid var(--text-3); }
.w-amp-bars { margin-top: 12px; }
.w-amp-row { display: grid; grid-template-columns: 82px 1fr 62px; gap: 8px; align-items: center; font-size: 12.5px; margin: 4px 0; }
.w-amp-trk { position: relative; height: 16px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; }
.w-amp-trk::after { content: ''; position: absolute; left: 50%; top: -2px; bottom: -2px; border-left: 1px solid var(--text-3); }
.w-amp-trk i { position: absolute; top: 0; bottom: 0; background: var(--ok); border-radius: 3px; }
.w-amp-trk i.neg { background: var(--err); }
.w-amp-row.tot i { background: var(--accent); } .w-amp-row.tot b { color: var(--accent); }
.w-amp-row span { font-family: var(--mono); text-align: right; }
.w-amp-mw { margin-top: 16px; border-top: 1px solid var(--border); padding-top: 12px; font-size: 13px; }
.w-amp-mw input { width: 100%; }
.w-amp-mw b { font-family: var(--mono); }
` }));
  const SEC = ['Technology', 'Health care', 'Energy'];
  const V = { wp: [50, 30, 20], wb: [40, 30, 30], rp: [10, 3, 2], rb: [8, 4, 3] };
  const inputs = {};
  const grid = el('div', { class: 'w-amp-g' });
  ['', 'Port. wt %', 'Bench. wt %', 'Port. ret %', 'Bench. ret %'].forEach((h) => grid.append(el('div', { class: 'h', text: h })));
  const calcCells = {};
  SEC.forEach((s, i) => {
    grid.append(el('div', { text: s }));
    ['wp', 'wb', 'rp', 'rb'].forEach((k) => {
      if (i === 2 && (k === 'wp' || k === 'wb')) { const c = el('div', { class: 'calc', title: 'rest of 100%' }); calcCells[k] = c; grid.append(c); return; }
      const inp = el('input', { type: 'number', step: k[0] === 'w' ? 5 : 0.5, value: V[k][i], 'aria-label': `${s} ${k}`, inputmode: 'decimal' });
      inp.addEventListener('input', () => { const x = parseFloat(inp.value); V[k][i] = isFinite(x) ? x : 0; render(); });
      grid.append(inp);
    });
  });
  const tb = el('table', { class: 'w-amp-tb' }), bars = el('div', { class: 'w-amp-bars' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  // TWR vs MWR
  const add = el('input', { type: 'range', min: 0, max: 300, step: 25, value: 100, 'aria-label': 'Amount the client adds after period 1, in thousands' });
  const mw = el('div', { 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Edit any weight or return. The third sector’s weights are whatever is left of 100%.' }),
    grid, bars, tb,
    el('div', { class: 'w-amp-mw' }, el('div', { class: 'kicker', text: 'TWR vs MWR' }),
      el('div', { class: 'tiny', text: 'Start with $100,000. Period 1 returns +20%, period 2 returns −10%. Drag: how much does the client add between the two periods?' }), add, mw)), cap);
  const pct = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%';
  function render() {
    ['wp', 'wb'].forEach((k) => { V[k][2] = 100 - V[k][0] - V[k][1]; calcCells[k].textContent = V[k][2].toFixed(0); });
    const bad = V.wp.concat(V.wb).some((w) => w < 0 || w > 100);
    const rB = SEC.reduce((s, _, i) => s + V.wb[i] * V.rb[i] / 100, 0), rP = SEC.reduce((s, _, i) => s + V.wp[i] * V.rp[i] / 100, 0);
    const eff = SEC.map((_, i) => { const dw = (V.wp[i] - V.wb[i]) / 100, dr = V.rp[i] - V.rb[i]; return [dw * (V.rb[i] - rB), V.wb[i] / 100 * dr, dw * dr]; });
    const tot = [0, 1, 2].map((j) => eff.reduce((s, e) => s + e[j], 0)), active = rP - rB;
    tb.innerHTML = ''; tb.append(el('tr', {}, ['Sector', 'Allocation', 'Selection', 'Interaction'].map((h) => el('th', { text: h }))));
    SEC.forEach((s, i) => tb.append(el('tr', {}, el('td', { text: s }), eff[i].map((v) => el('td', { text: pct(v) })))));
    tb.append(el('tr', { class: 'tot' }, el('td', { text: 'Total' }), tot.map((v) => el('td', { text: pct(v) }))));
    const max = Math.max(0.5, ...tot.map(Math.abs), Math.abs(active));
    bars.innerHTML = '';
    [['Allocation', tot[0]], ['Selection', tot[1]], ['Interaction', tot[2]], ['Active return', active]].forEach(([l, v], j) => {
      const w = Math.abs(v) / max * 50;
      bars.append(el('div', { class: 'w-amp-row' + (j === 3 ? ' tot' : '') }, el('b', { text: l }),
        el('div', { class: 'w-amp-trk' }, el('i', { class: v < 0 ? 'neg' : '', style: { left: (v < 0 ? 50 - w : 50) + '%', width: w + '%' } })), el('span', { text: pct(v) })));
    });
    const big = [['allocation', tot[0]], ['selection', tot[1]], ['interaction', tot[2]]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    cap.firstChild.textContent = bad ? 'Weights must stay between 0 and 100%: reduce the first two sectors so the third is not negative.'
      : `Portfolio ${pct(rP)} vs benchmark ${pct(rB)}: active return ${pct(active)} = allocation ${pct(tot[0])} + selection ${pct(tot[1])} + interaction ${pct(tot[2])}. The largest driver is ${big[0]}. Allocation rewards being overweight a sector that beat the total benchmark (${rB.toFixed(2)}%), not merely a sector with a positive return.`;
  }
  function renderMw() {
    const C = +add.value, end = (120 + C) * 0.9;                // thousands
    const x = (-C + Math.sqrt(C * C + 400 * end)) / 200, mwr = (x - 1) * 100, gain = end - 100 - C;
    mw.innerHTML = `Client adds <b>$${(C * 1000).toLocaleString('en-US')}</b> → ends with <b>$${Math.round(end * 1000).toLocaleString('en-US')}</b>, a ${gain >= 0 ? 'gain' : 'loss'} of <b>$${Math.abs(Math.round(gain * 1000)).toLocaleString('en-US')}</b>.<br>TWR = 1.20 × 0.90 − 1 = <b>+8.00%</b> (never changes). MWR = <b>${pct(mwr)}</b> per period. ` +
      (C === 0 ? 'With no cash flow the two measures agree: (1 + MWR)² = 1.08.' : 'More money was at work in the losing period, so the client’s own return is lower than the manager’s.');
  }
  add.addEventListener('input', renderMw);
  render(); renderMw();
});
