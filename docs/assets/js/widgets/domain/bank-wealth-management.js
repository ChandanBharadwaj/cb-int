/* Lombard loan calculator: portfolio with haircuts -> lending value vs loan; market drop -> margin call / close-out. */
IA.widget('bank-wealth-management', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-bwm-style')) document.head.append(el('style', { id: 'w-bwm-style', html: `
.w-bwm-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px; align-items: start; }
.w-bwm-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-bwm-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-bwm-s label i { font-style: normal; color: var(--text-3); }
.w-bwm-svg text { font-size: 11px; fill: var(--text); }
.w-bwm-svg .v { font-family: var(--mono); text-anchor: end; }
.w-bwm-t { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
.w-bwm-t td, .w-bwm-t th { padding: 3px 4px; border-top: 1px solid var(--border); text-align: right; font-family: var(--mono); font-weight: 400; }
.w-bwm-t td:first-child, .w-bwm-t th:first-child { text-align: left; font-family: inherit; }
.w-bwm-t th { color: var(--text-3); font-size: 11.5px; border-top: 0; }
.w-bwm-t tr.tot td { font-weight: 700; }
.w-bwm-st { display: inline-block; font-weight: 700; font-size: 13px; padding: 3px 10px; border-radius: 99px; border: 1px solid currentColor; margin-top: 8px; }
@media (max-width: 640px) { .w-bwm-g { grid-template-columns: 1fr; } }
` }));
  // [key, label, haircut, hit by market drop]
  const A = [['bonds', 'Investment-grade bonds', 0.20, false], ['funds', 'Diversified equity funds', 0.40, true], ['stock', 'One single stock', 0.60, true]];
  const S = { bonds: 400, funds: 500, stock: 100, loan: 600, drop: 0 };
  const CLOSE = 1.10;
  const k = (v) => Math.round(v).toLocaleString('en-US') + 'k';
  const sl = el('div', { class: 'w-bwm-s' });
  function slider(key, label, max, fmt, step) {
    const val = el('b', { text: fmt(S[key]) });
    const inp = el('input', { type: 'range', min: 0, max, step: step || 10, value: S[key], 'aria-label': label.replace(/<[^>]+>/g, '') });
    inp.addEventListener('input', () => { S[key] = +inp.value; val.textContent = fmt(S[key]); render(); });
    sl.append(el('label', { html: label }), inp); sl.lastChild.previousSibling.append(val);
  }
  A.forEach(([key, label, hc]) => slider(key, `${label} <i>(haircut ${hc * 100}%)</i>`, 1000, k));
  slider('loan', 'Loan drawn', 1500, k);
  slider('drop', 'Equity market drop', 60, (v) => v + '%', 1);
  const pic = el('div'), tbl = el('table', { class: 'w-bwm-t' }), status = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Amounts in thousands. Set the portfolio and the loan, then drag “Equity market drop”.' }),
    el('div', { class: 'w-bwm-g' }, sl, el('div', {}, pic, status, tbl))), cap);

  function render() {
    const rows = A.map(([key, label, hc, hit]) => { const mv = S[key] * (hit ? 1 - S.drop / 100 : 1); return { label, hc, mv, lv: mv * (1 - hc) }; });
    const mv = rows.reduce((s, r) => s + r.mv, 0), lv = rows.reduce((s, r) => s + r.lv, 0), loan = S.loan;
    const short = loan - lv;
    const state = loan === 0 ? 'none' : short <= 0 ? 'ok' : loan <= lv * CLOSE ? 'call' : 'close';
    const col = { none: '--text-3', ok: '--ok', call: '--warn', close: '--err' }[state];

    const W = 340, X = 96, BW = W - X - 6, max = Math.max(mv, loan, 1);
    const s = svg('svg', { viewBox: `0 0 ${W} 104`, class: 'w-bwm-svg', role: 'img', 'aria-label': 'Bars comparing collateral market value, lending value and loan' });
    [['Market value', mv, '--text-3', 0.35], ['Lending value', lv, '--accent', 0.6], ['Loan', loan, col, 0.75]].forEach(([name, v, c, op], i) => {
      const y = 6 + i * 30;
      s.append(svg('text', { x: 0, y: y + 14, text: name }),
        svg('rect', { x: X, y, width: BW, height: 20, rx: 4, fill: 'var(--surface-2)', stroke: 'var(--border)' }),
        svg('rect', { x: X, y, width: Math.max(0, v / max * BW), height: 20, rx: 4, fill: `var(${c})`, 'fill-opacity': op }),
        svg('text', { x: W - 10, y: y + 14, class: 'v', text: k(v) }));
    });
    // lending-value limit line across the loan bar
    const lx = X + lv / max * BW;
    s.append(svg('line', { x1: lx, y1: 32, x2: lx, y2: 90, stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }), svg('text', { x: Math.min(Math.max(lx, X + 20), W - 30), y: 101, 'text-anchor': 'middle', fill: 'var(--accent)', text: 'limit' }));
    pic.innerHTML = ''; pic.append(s);

    tbl.innerHTML = '';
    tbl.append(el('tr', {}, el('th', { text: 'Pledged asset' }), el('th', { text: 'Value' }), el('th', { text: '× (1 − haircut)' }), el('th', { text: 'Lending value' })));
    rows.forEach((r) => tbl.append(el('tr', {}, el('td', { text: r.label }), el('td', { text: k(r.mv) }), el('td', { text: Math.round((1 - r.hc) * 100) + '%' }), el('td', { text: k(r.lv) }))));
    tbl.append(el('tr', { class: 'tot' }, el('td', { text: 'Total' }), el('td', { text: k(mv) }), el('td', { text: '' }), el('td', { text: k(lv) })));

    const label = { none: 'No loan drawn', ok: 'Covered', call: 'MARGIN CALL', close: 'CLOSE-OUT' }[state];
    status.innerHTML = ''; status.append(el('span', { class: 'w-bwm-st', style: { color: `var(${col})` }, text: label }));
    let t;
    const bondsNeeded = short / 0.8;
    if (state === 'none') t = `The portfolio is worth ${k(mv)} and supports a loan of up to ${k(lv)}. Draw a loan to see how much room is left.`;
    else if (state === 'ok') t = `Lending value ${k(lv)} covers the ${k(loan)} loan with ${k(-short)} to spare (${Math.round(loan / lv * 100)}% used). The loan is ${Math.round(loan / mv * 100)}% of market value. ` + (S.drop ? 'The fall reduced the buffer but the client is still inside the limit.' : 'Now pull the market-drop slider: the loan stays, the lending value does not.');
    else if (state === 'call') t = `The loan (${k(loan)}) is ${k(short)} above the lending value (${k(lv)}). Margin call: the client must repay ${k(short)}, pledge more assets (for example ${k(bondsNeeded)} of bonds at an 80% lending rate), or sell, within the deadline in the pledge agreement.`;
    else t = `The loan exceeds the lending value by ${k(short)}, more than 10%. The bank no longer waits: it may sell pledged assets to bring the loan back under the limit. Forced selling into a falling market is how a paper loss becomes a real one. Market value is still ${k(mv)}, so the bank itself is ${mv >= loan ? 'covered' : 'now exposed to a loss'}.`;
    cap.className = 'caption' + (state === 'call' ? ' warn' : state === 'close' ? ' err' : state === 'ok' ? ' ok' : '');
    cap.firstChild.textContent = t;
  }
  render();
});
