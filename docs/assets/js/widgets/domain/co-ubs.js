/* UBS division explorer (FY2025 reported revenue / PBT) + Credit Suisse integration timeline. Public figures only. */
IA.widget('co-ubs', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cubs-style')) document.head.append(el('style', { id: 'w-cubs-style', html: `
.w-cubs-tabs { margin-bottom: 10px; }
.w-cubs-div { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px; margin-bottom: 10px; }
.w-cubs-div button { text-align: left; border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 10px; padding: 7px 9px; font-size: 12.5px; cursor: pointer; }
.w-cubs-div button b { display: block; font-size: 13px; }
.w-cubs-div button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-cubs-div button.on b { color: var(--accent); }
.w-cubs-m { display: grid; grid-template-columns: 96px 1fr 84px; gap: 8px; align-items: center; font-size: 12.5px; margin: 4px 0; }
.w-cubs-bar { height: 14px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
.w-cubs-bar i { display: block; height: 100%; background: var(--accent); transition: width .4s; }
.w-cubs-bar i.neg { background: var(--err); }
.w-cubs-m span:last-child { font-family: var(--mono); text-align: right; }
.w-cubs-card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; margin-top: 8px; font-size: 13.5px; }
.w-cubs-card h5 { margin: 0 0 4px; font-size: 14px; }
.w-cubs-card p { margin: 4px 0; }
.w-cubs-card .tiny { color: var(--text-3); }
.w-cubs-tl { display: grid; gap: 6px; }
.w-cubs-tl button { display: grid; grid-template-columns: 104px 1fr; gap: 8px; text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--border); background: var(--surface); color: var(--text); border-radius: 8px; padding: 6px 9px; font-size: 13px; cursor: pointer; }
.w-cubs-tl button span { font-family: var(--mono); font-size: 12px; color: var(--text-3); }
.w-cubs-tl button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-cubs-tl button.done { border-left-color: var(--ok); }
.w-cubs-tl button.open { border-left-color: var(--err); }
@media (max-width: 480px) { .w-cubs-m { grid-template-columns: 78px 1fr 72px; font-size: 12px; } .w-cubs-tl button { grid-template-columns: 86px 1fr; } }
` }));
  const GROUP_REV = 49573, GROUP_PBT = 8853;
  // [short, name, FY2025 revenue USD m, FY2025 PBT USD m, does, earns, concepts(html)]
  const D = [
    ['GWM', 'Global Wealth Management', 25960, 5207, 'Advice, discretionary mandates, custody and lending for wealthy individuals and families worldwide.', 'Recurring fees on invested assets, net interest on deposits, Lombard loans and mortgages, commissions on transactions.', 'Client and account hierarchy, portfolios and positions, suitability checks, fee accrual, collateral and lending value, booking centres. See <a href="bank-wealth-management.html">wealth management</a>.'],
    ['P&C', 'Personal & Corporate Banking', 9154, 2497, 'The Swiss everyday bank: accounts, cards, payments, mortgages, loans to Swiss companies and institutions.', 'Net interest margin on deposits and loans, account and card fees, payment and FX fees.', 'Current accounts and the ledger, interest accrual, payments over SIC and SEPA, credit lifecycle. See <a href="bank-accounts-ledger.html">accounts and ledger</a> and <a href="bank-payments.html">payments</a>.'],
    ['AM', 'Asset Management', 3156, 719, 'Funds and mandates for institutions, wholesale distributors and the wealth clients: equities, bonds, index, alternatives.', 'Management fees as a percentage of assets, plus performance fees that vary from year to year.', 'Fund NAV, order lifecycle, benchmarks, performance and risk. See <a href="am-how-it-works.html">asset management</a> and <a href="am-nav-fund-accounting.html">NAV</a>.'],
    ['IB', 'Investment Bank', 12340, 2819, 'Global Banking (advice on mergers, share and bond issues) and Global Markets (equities, FX, rates, financing) for companies and institutions.', 'Advisory and underwriting fees; spreads, commissions and financing income from trading with clients.', 'Order, execution, allocation, confirmation, clearing and settlement; market and counterparty risk. See <a href="bank-trade-lifecycle.html">trade lifecycle</a>.'],
    ['NCL', 'Non-core and Legacy', 154, -1199, 'Positions and businesses the firm does not want to keep, mostly inherited from Credit Suisse. They are sold or run off.', 'Little revenue. It carries funding, staff and exit costs while it shrinks, so it reports a loss.', 'Run-off books, unwinds and novations, risk-weighted asset reduction, decommissioning. See <a href="bank-risk-capital.html">risk and capital</a>.'],
    ['Group', 'Group Items', -1190, -1190, 'Not a business. The reconciling column: central costs, treasury and hedging effects, eliminations between divisions.', 'Nothing by itself. Without it the divisions do not add up to the group total.', 'Segment reconciliation: sum of segments = group, within rounding. See the code tab.']
  ];
  const T = [
    ['19 Mar 2023', 'Acquisition announced', 'done', 'Announced on a Sunday under Swiss emergency law, with Swiss National Bank liquidity support and a federal guarantee. All-share deal of about CHF 3bn: one UBS share for 22.48 Credit Suisse shares. FINMA ordered about CHF 16bn of Credit Suisse AT1 bonds written off; that order is still in court.'],
    ['12 Jun 2023', 'Acquisition completed', 'done', 'Credit Suisse Group AG merged into UBS Group AG. From this date one group with two sets of banks and platforms. UBS ended the federal guarantees in August 2023.'],
    ['31 May 2024', 'Parent banks merged', 'done', 'UBS AG and Credit Suisse AG became one legal entity. One balance sheet and one contract party; a precondition for moving clients.'],
    ['Jun to Jul 2024', 'US and Swiss entities merged', 'done', 'Single US intermediate holding company on 7 June 2024; Credit Suisse (Schweiz) AG merged into UBS Switzerland AG on 1 July 2024.'],
    ['2024 to 2025', 'Client migration outside Switzerland', 'done', 'Client accounts in booking centres outside Switzerland, such as Luxembourg, Hong Kong, Singapore and Japan, were moved to UBS platforms first.'],
    ['18 Mar 2026', 'All clients migrated', 'done', 'With the Swiss-booked clients moved, UBS announced that all former Credit Suisse clients worldwide were on UBS infrastructure. This opened the last phase: switching off legacy systems.'],
    ['3Q 2026', 'USD 13.2bn costs saved', 'done', 'Cumulative gross cost savings of USD 13.2bn reported with third-quarter results; the firm said it expects USD 13.7bn in total, above its earlier target of about USD 13.5bn, and that integration will be substantially complete by end-2026.'],
    ['Mar 2027', 'Capital rules: still open', 'open', 'Federal Council bill (22 April 2026): 100% CET1 backing of foreign subsidiaries. Council of States (23 September 2026): 90%. The National Council debate was moved from December 2026 to the spring 2027 session. Not law yet.']
  ];
  let mode = 0, di = 0, ti = 0;
  const tabs = el('div', { class: 'seg w-cubs-tabs', role: 'group', 'aria-label': 'View' });
  const body = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  ['Divisions (FY2025)', 'Credit Suisse timeline'].forEach((l, i) => { const b = el('button', { text: l, class: i === 0 ? 'on' : '' }); b.addEventListener('click', () => { mode = i; [...tabs.children].forEach((c, j) => c.classList.toggle('on', j === i)); render(); }); tabs.append(b); });
  const pct = (v, t) => (v / t * 100).toFixed(1) + '%';
  const fmt = (v) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US');
  function bar(label, v, total) {
    const w = Math.min(100, Math.abs(v) / total * 100);
    return el('div', { class: 'w-cubs-m' }, el('span', { text: label }), el('div', { class: 'w-cubs-bar' }, el('i', { class: v < 0 ? 'neg' : '', style: { width: w + '%' } })), el('span', { text: fmt(v) }));
  }
  function render() {
    body.innerHTML = '';
    if (mode === 0) {
      const grid = el('div', { class: 'w-cubs-div', role: 'group', 'aria-label': 'Divisions' });
      D.forEach((d, i) => { const b = el('button', { class: i === di ? 'on' : '', 'aria-pressed': String(i === di) }, el('b', { text: d[0] }), d[1]); b.addEventListener('click', () => { di = i; render(); }); grid.append(b); });
      const d = D[di];
      const card = el('div', { class: 'w-cubs-card' }, el('h5', { text: d[1] }),
        bar('Revenue', d[2], GROUP_REV), bar('Profit b. tax', d[3], GROUP_PBT),
        el('div', { class: 'tiny', text: 'USD million, FY2025 as reported. Bars are relative to the group: revenue 49,573, profit before tax 8,853. Red = negative.' }),
        el('p', { html: '<b>What it does:</b> ' + d[4] }), el('p', { html: '<b>How it earns:</b> ' + d[5] }), el('p', { html: '<b>Systems concepts:</b> ' + d[6] }));
      body.append(el('div', { class: 'kicker', text: 'Click a division' }), grid, card);
      cap.firstChild.textContent = di < 4
        ? `${d[1]} brought in ${pct(d[2], GROUP_REV)} of FY2025 group revenue and ${pct(d[3], GROUP_PBT)} of group profit before tax. Shares of profit add to more than 100% across the four business divisions because Non-core and Legacy and Group Items are negative.`
        : di === 4 ? 'Non-core and Legacy earned almost nothing and lost USD 1,199m before tax in FY2025: it exists to shrink, and shrinking costs money.'
        : 'Group Items is the same −1,190 in revenue and in profit here. Add it to the five divisions and you get the published totals (to within 1 of rounding).';
    } else {
      const tl = el('div', { class: 'w-cubs-tl', role: 'group', 'aria-label': 'Milestones' });
      T.forEach((t, i) => { const b = el('button', { class: t[2] + (i === ti ? ' on' : ''), 'aria-pressed': String(i === ti) }, el('span', { text: t[0] }), el('b', { text: t[1] })); b.addEventListener('click', () => { ti = i; render(); }); tl.append(b); });
      body.append(el('div', { class: 'kicker', text: 'Click a milestone (green edge = done, red edge = open)' }), tl);
      cap.firstChild.textContent = T[ti][0] + ': ' + T[ti][3];
    }
  }
  root.append(el('div', { class: 'w-stage' }, tabs, body), cap);
  render();
});
