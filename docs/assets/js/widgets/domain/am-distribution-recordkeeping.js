/* Payroll-to-fund-order flow: deferral, match, netting into one omnibus order at tonight's NAV, and vesting. */
IA.widget('am-distribution-recordkeeping', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amd-style')) document.head.append(el('style', { id: 'w-amd-style', html: `
.w-amd-p { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.w-amd-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); font-size: 12.5px; }
.w-amd-c h5 { margin: 0 0 4px; font-size: 13px; }
.w-amd-c label { display: block; color: var(--text-3); margin-top: 4px; }
.w-amd-c label b { color: var(--text); font-family: var(--mono); }
.w-amd-c input { width: 100%; }
.w-amd-c .o { display: flex; justify-content: space-between; margin-top: 3px; } .w-amd-c .o span:last-child { font-family: var(--mono); color: var(--text); }
.w-amd-net { margin: 12px 0; border: 2px solid var(--accent); border-radius: 12px; padding: 10px; background: var(--accent-soft); font-size: 13px; }
.w-amd-net b { font-family: var(--mono); }
.w-amd-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.w-amd-tb th, .w-amd-tb td { padding: 4px; border-bottom: 1px solid var(--border); text-align: right; font-family: var(--mono); }
.w-amd-tb th { font-family: inherit; color: var(--text-3); font-size: 11.5px; font-weight: 600; }
.w-amd-tb th:first-child, .w-amd-tb td:first-child { text-align: left; font-family: inherit; }
.w-amd-top { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; margin-bottom: 10px; font-size: 12.5px; color: var(--text-3); }
.w-amd-top label b { color: var(--text); font-family: var(--mono); }
@media (max-width: 480px) { .w-amd-tb { font-size: 11px; } }
` }));
  const P = [{ n: 'Ana', pay: 4000, d: 5, y: 3 }, { n: 'Ben', pay: 3000, d: 2, y: 1 }, { n: 'Chen', pay: 6000, d: 10, y: 6 }];
  const S = { nav: 24, wd: true };
  const WD = 1500, PERIODS = 26;
  const usd = (v) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const match = (pay, d) => Math.round(pay * (Math.min(d, 3) + Math.max(0, Math.min(d - 3, 2)) * 0.5)) / 100;
  const vest = (y) => y < 2 ? 0 : Math.min(100, (y - 1) * 20);
  const cards = el('div', { class: 'w-amd-p' }), net = el('div', { class: 'w-amd-net', 'aria-live': 'polite' }), tb = el('table', { class: 'w-amd-tb' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const outs = P.map((p) => {
    const db = el('b'), yb = el('b'), o1 = el('span'), o2 = el('span');
    const di = el('input', { type: 'range', min: 0, max: 12, step: 1, value: p.d, 'aria-label': p.n + ' deferral percent' });
    const yi = el('input', { type: 'range', min: 0, max: 7, step: 1, value: p.y, 'aria-label': p.n + ' years of service' });
    di.addEventListener('input', () => { p.d = +di.value; render(); }); yi.addEventListener('input', () => { p.y = +yi.value; render(); });
    cards.append(el('div', { class: 'w-amd-c' }, el('h5', { text: `${p.n} · pay $${p.pay.toLocaleString('en-US')}` }),
      el('label', {}, 'Deferral ', db, di), el('label', {}, 'Years of service ', yb, yi),
      el('div', { class: 'o' }, el('span', { text: 'Employee' }), o1), el('div', { class: 'o' }, el('span', { text: 'Employer match' }), o2)));
    return { db, yb, o1, o2 };
  });
  const nb = el('b'), ni = el('input', { type: 'range', min: 20, max: 30, step: 0.5, value: S.nav, 'aria-label': 'Tonight’s NAV' });
  ni.addEventListener('input', () => { S.nav = +ni.value; render(); });
  const wd = el('input', { type: 'checkbox', checked: true, 'aria-label': 'Include a withdrawal' });
  wd.addEventListener('change', () => { S.wd = wd.checked; render(); });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Change deferral rates, years of service and the NAV. Match formula: 100% of the first 3% of pay + 50% of the next 2%. Everyone invests in the target-date fund.' }),
    el('div', { class: 'w-amd-top' }, el('label', {}, 'Tonight’s NAV ', nb, ' ', ni), el('label', {}, wd, ' Dee (retired) withdraws $1,500 today')),
    cards, net, tb), cap);
  function render() {
    nb.textContent = '$' + S.nav.toFixed(2);
    let buys = 0;
    const rows = P.map((p, i) => {
      const ee = Math.round(p.pay * p.d) / 100, er = match(p.pay, p.d), v = vest(p.y);
      outs[i].db.textContent = p.d + '%'; outs[i].yb.textContent = p.y; outs[i].o1.textContent = usd(ee); outs[i].o2.textContent = usd(er);
      buys += ee + er;
      const eeBal = ee * PERIODS * p.y, erBal = er * PERIODS * p.y;
      return { n: p.n, eeBal, erBal, v, vested: eeBal + erBal * v / 100, forfeit: erBal * (100 - v) / 100, full: p.d >= 5 };
    });
    const n = buys - (S.wd ? WD : 0), sh = n / S.nav, txns = P.filter((p) => p.d > 0).length * 2 + (S.wd ? 1 : 0);
    net.innerHTML = `Contributions <b>${usd(buys)}</b>${S.wd ? ` − withdrawal <b>${usd(WD)}</b>` : ''} = net <b>${usd(n)}</b> → ` +
      (Math.abs(n) < 0.005 ? 'buys and sells cancel: <b>no order</b> is sent to the fund.' : `one omnibus <b>${n > 0 ? 'BUY' : 'SELL'}</b> of <b>${Math.abs(sh).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</b> shares at $${S.nav.toFixed(2)}.`);
    tb.innerHTML = ''; tb.append(el('tr', {}, ['If they left today', 'Employee $', 'Employer $', 'Vested %', 'Keeps', 'Forfeits'].map((h) => el('th', { text: h }))));
    const k = (v) => '$' + Math.round(v).toLocaleString('en-US');
    rows.forEach((r) => tb.append(el('tr', {}, el('td', { text: r.n }), el('td', { text: k(r.eeBal) }), el('td', { text: k(r.erBal) }), el('td', { text: r.v + '%' }), el('td', { text: k(r.vested) }), el('td', { text: k(r.forfeit) }))));
    const miss = rows.filter((r) => !r.full).map((r) => r.n);
    cap.firstChild.textContent = `${txns} participant transactions today become ${Math.abs(n) < 0.005 ? 'no fund order at all' : 'a single net order'}: the fund's transfer agent sees only the plan's omnibus account, never Ana, Ben or Chen. ` +
      (miss.length ? `${miss.join(' and ')} defer${miss.length === 1 ? 's' : ''} less than 5% and so ${miss.length === 1 ? 'does' : 'do'} not get the full match. ` : 'Everyone defers at least 5% and gets the full match of 4% of pay. ') +
      `The lower table assumes ${PERIODS} pay periods a year at today's rates and no investment growth: employee money is always kept, employer money vests 20% a year from year 2 to year 6.`;
  }
  render();
});
