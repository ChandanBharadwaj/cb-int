/* Interactive balance sheet: sliders -> NIM, leverage, ROE; deposit outflow -> liquidity then fire sale then insolvency. */
IA.widget('bank-how-banks-work', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-bhw-style')) document.head.append(el('style', { id: 'w-bhw-style', html: `
.w-bhw-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.w-bhw-s label { display: block; font-size: 12.5px; color: var(--text-2); margin: 6px 0 0; }
.w-bhw-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-bhw-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
.w-bhw-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-bhw-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-bhw-k div.bad b { color: var(--err); }
.w-bhw-svg text { font-size: 11px; fill: var(--text); }
.w-bhw-svg .h { font-weight: 700; font-size: 12px; }
@media (max-width: 640px) { .w-bhw-g { grid-template-columns: 1fr; } }
` }));
  const S = { loans: 80, equity: 8, rl: 5, rd: 1.5, out: 0 };
  const LIQ_RATE = 2, DISCOUNT = 0.10;
  const defs = [
    ['loans', 'Share of assets lent out', 50, 95, 1, (v) => v + ' of 100'],
    ['equity', 'Equity', 2, 20, 1, (v) => v + ' of 100'],
    ['rl', 'Loan rate', 2, 8, 0.25, (v) => v.toFixed(2) + '%'],
    ['rd', 'Deposit rate', 0, 5, 0.25, (v) => v.toFixed(2) + '%'],
    ['out', 'Deposit outflow (run)', 0, 60, 1, (v) => v + '% of deposits']
  ];
  const sliders = el('div', { class: 'w-bhw-s' });
  const outs = {};
  defs.forEach(([k, label, min, max, step, fmt]) => {
    const val = el('b', { text: fmt(S[k]) });
    const inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = fmt(S[k]); render(); });
    outs[k] = val;
    sliders.append(el('label', {}, label, val), inp);
  });
  const pic = el('div'), kpi = el('div', { class: 'w-bhw-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Drag the sliders. Start with the last one to see a run.' }),
    el('div', { class: 'w-bhw-g' }, el('div', {}, sliders, kpi), pic)), cap);

  const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
  function render() {
    const liquid0 = 100 - S.loans, dep0 = 100 - S.equity;
    const nii = S.loans * S.rl / 100 + liquid0 * LIQ_RATE / 100 - dep0 * S.rd / 100;
    const nim = nii; // per 100 of earning assets
    const lev = 100 / S.equity, roe = nii / S.equity * 100;
    // run
    const outflow = dep0 * S.out / 100;
    const fromLiquid = Math.min(outflow, liquid0);
    const shortfall = outflow - fromLiquid;
    const maxCash = S.loans * (1 - DISCOUNT);
    const cashRaised = Math.min(shortfall, maxCash);
    const faceSold = cashRaised / (1 - DISCOUNT);
    const loss = faceSold - cashRaised;
    const unpaid = shortfall - cashRaised;
    const loans = S.loans - faceSold, liquid = liquid0 - fromLiquid, dep = dep0 - outflow + unpaid, eq = S.equity - loss;
    const insolvent = eq <= 0.0001;

    // picture: two stacked columns scaled to 100
    const H = 200, W = 320, X1 = 30, X2 = 180, BW = 110, top = 26, sc = H / 100;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H + 40}`, class: 'w-bhw-svg', role: 'img', 'aria-label': 'Balance sheet: assets on the left, liabilities and equity on the right' });
    s.append(svg('text', { x: X1 + BW / 2, y: 14, 'text-anchor': 'middle', class: 'h', text: 'Assets ' + f1(loans + liquid) }),
      svg('text', { x: X2 + BW / 2, y: 14, 'text-anchor': 'middle', class: 'h', text: 'Liabilities + equity' }));
    function stack(x, parts) {
      let y = top + H;
      parts.forEach(([name, v, fill, op]) => {
        if (v <= 0.05) return;
        const h = v * sc; y -= h;
        s.append(svg('rect', { x, y, width: BW, height: h, fill: `var(${fill})`, 'fill-opacity': op, stroke: 'var(--border)' }));
        if (h >= 13) s.append(svg('text', { x: x + BW / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', text: name + ' ' + f1(v) }));
      });
    }
    stack(X1, [['Loans', loans, '--accent', 0.35], ['Liquid', liquid, '--ok', 0.35]]);
    stack(X2, [['Deposits', dep, '--text-3', 0.3], ['Equity', Math.max(eq, 0), insolvent ? '--err' : '--accent', 0.75]]);
    if (eq < 0) s.append(svg('text', { x: X2 + BW / 2, y: top + H + 12, 'text-anchor': 'middle', fill: 'var(--err)', text: 'hole ' + f1(-eq) }));
    pic.innerHTML = ''; pic.append(s);

    kpi.innerHTML = '';
    [['Net interest income', f2(nii)], ['NIM', f2(nim) + '%'], ['Leverage (assets / equity)', f1(lev) + '×'], ['Return on equity (before costs)', f1(roe) + '%'],
      ['Fire-sale loss', f2(loss), loss > 0], ['Equity after run', f2(eq), insolvent]].forEach(([l, v, bad]) => kpi.append(el('div', { class: bad ? 'bad' : '' }, el('b', { text: v }), l)));

    let t, cls = 'caption';
    if (S.out === 0) t = `Interest income ${f2(S.loans * S.rl / 100)} on loans + ${f2(liquid0 * LIQ_RATE / 100)} on liquid assets (at ${LIQ_RATE}%), minus ${f2(dep0 * S.rd / 100)} paid to depositors = ${f2(nii)}. On 100 of assets that is a NIM of ${f2(nim)}%. Equity of ${S.equity} means ${f1(lev)}× leverage, so the same income is a ${f1(roe)}% return on equity before costs and losses. Less equity: higher return, thinner cushion.`;
    else if (shortfall <= 0.0001) { t = `Depositors withdraw ${f1(outflow)}. The liquid buffer (${f1(liquid0)}) covers it, so no loans are sold and equity is untouched. The bank is smaller but healthy. This is what a liquidity buffer is for.`; cls += ' ok'; }
    else if (unpaid > 0.0001) { t = `Depositors want ${f1(outflow)}. Liquid assets pay ${f1(fromLiquid)}, selling every loan at a 10% discount raises ${f1(cashRaised)}, and ${f1(unpaid)} still cannot be paid. The bank has failed: it is both illiquid and insolvent.`; cls += ' err'; }
    else if (insolvent) { t = `Liquid assets pay ${f1(fromLiquid)}. To raise the other ${f1(shortfall)} the bank sells ${f1(faceSold)} of loans at 90 cents and loses ${f2(loss)}, more than its equity of ${S.equity}. A liquidity problem has become insolvency: remaining assets (${f1(loans + liquid)}) are below remaining deposits (${f1(dep)}).`; cls += ' err'; }
    else { t = `Liquid assets pay ${f1(fromLiquid)} of the ${f1(outflow)} outflow. The other ${f1(shortfall)} needs a fire sale: ${f1(faceSold)} of loans sold at 90 cents, a loss of ${f2(loss)} that comes out of equity (${S.equity} → ${f2(eq)}). Depositors are paid in full; shareholders pay for the run.`; cls += ' warn'; }
    cap.className = cls; cap.firstChild.textContent = t;
  }
  render();
});
