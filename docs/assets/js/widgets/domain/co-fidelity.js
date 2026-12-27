/* Business explorer (public figures per business line) plus two step-through paths: one payroll dollar, one retail trade. */
IA.widget('co-fidelity', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cof-style')) document.head.append(el('style', { id: 'w-cof-style', html: `
.w-cof-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 8px; }
.w-cof-b { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); color: var(--text); font-size: 13px; cursor: pointer; text-align: left; transition: border-color .2s, background .2s; }
.w-cof-b b { display: block; } .w-cof-b span { font-size: 11.5px; color: var(--text-3); }
.w-cof-b.on { border-color: var(--accent); background: var(--accent-soft); }
.w-cof-b.hit { box-shadow: 0 0 0 2px var(--ok); }
.w-cof-d { margin: 10px 0; border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface); font-size: 13px; }
.w-cof-d dl { display: grid; grid-template-columns: minmax(84px, auto) 1fr; gap: 4px 10px; margin: 0; }
.w-cof-d dt { color: var(--text-3); font-size: 12px; } .w-cof-d dd { margin: 0; }
.w-cof-d .fig { font-family: var(--mono); color: var(--text); }
.w-cof-h { font-size: 12px; color: var(--text-3); margin: 14px 0 6px; font-weight: 600; }
.w-cof-s { border-left: 3px solid var(--accent); padding: 6px 10px; background: var(--accent-soft); border-radius: 0 10px 10px 0; font-size: 13px; min-height: 58px; }
.w-cof-s i { font-style: normal; font-family: var(--mono); font-size: 12px; color: var(--text-3); }
` }));
  const B = [
    { k: 'am', n: 'Asset management', s: 'runs the funds', does: 'Investment adviser to the Fidelity mutual funds, ETFs and money market funds; earns basis points on assets.', fig: 'Managed assets $7.8tn (30 June 2026); $7.1tn (31 Dec 2025)', reg: 'SEC: Investment Advisers Act and Investment Company Act of 1940', see: [['am-how-it-works', 'How asset management works'], ['am-nav-fund-accounting', 'NAV & fund accounting'], ['am-performance-risk', 'Performance & risk']] },
    { k: 'br', n: 'Retail brokerage', s: 'accounts for individuals', does: 'Brokerage, IRA and cash accounts; stocks, ETFs, options, bonds and funds from many managers. Zero online stock and ETF commissions since 2019.', fig: '5.7 million daily average trades (Q2 2026); 57 million customers firm-wide (end 2025, as reported in the press)', reg: 'SEC and FINRA (broker-dealer); SIPC membership', see: [['am-order-lifecycle', 'Order lifecycle'], ['am-reference-data', 'Reference data']] },
    { k: 'wi', n: 'Workplace Investing', s: 'employer plans', does: 'Recordkeeping for 401(k) and 403(b) plans, stock plans and health savings accounts. Employers are the clients; employees are participants.', fig: '27,300 corporate DC plans, 25.8 million participants (30 June 2026)', reg: 'Department of Labor (ERISA), IRS, SEC, FINRA', see: [['am-distribution-recordkeeping', 'Distribution & recordkeeping']] },
    { k: 'fi', n: 'Fidelity Institutional', s: 'advisers & clearing', does: 'Distributes funds through advisers and institutions; clears and custodies for advisers, banks and introducing brokers via National Financial Services LLC.', fig: 'Included in AUA $19.9tn (30 June 2026); no separate figure used here', reg: 'SEC and FINRA (clearing broker-dealer)', see: [['am-distribution-recordkeeping', 'Distribution & recordkeeping'], ['am-order-lifecycle', 'Order lifecycle']] },
    { k: 'da', n: 'Digital assets', s: 'custody & crypto ETPs', does: 'Fidelity Digital Assets custodies and trades digital assets for institutions and holds the coins behind the spot bitcoin (FBTC) and ether (FETH) products.', fig: 'FBTC launched 11 Jan 2024; FETH July 2024', reg: 'New York Department of Financial Services since 2019; the ETPs are SEC-registered offerings', see: [['am-how-it-works', 'How asset management works']] }
  ];
  const PATHS = {
    pay: { label: 'One payroll dollar', steps: [
      ['wi', 'The employer’s payroll file arrives. The recordkeeper checks control totals and rejects a duplicate file.'],
      ['wi', 'The dollar is split by the participant’s investment elections and tagged with its money source (employee or employer).'],
      ['wi', 'All of the plan’s buys and sells are netted per fund: one omnibus order per fund for the day.'],
      ['am', 'If the fund is a Fidelity fund, the order is priced at tonight’s NAV and the cash becomes part of the portfolio. The dollar now counts in managed assets too.'],
      ['wi', 'Units are posted to the participant. Next morning participant units are reconciled to the plan’s position at the fund’s transfer agent.']] },
    trade: { label: 'One retail trade', steps: [
      ['br', 'A customer enters a buy order. Buying power and account restrictions are checked before it leaves.'],
      ['br', 'The order is routed to a market centre for best execution; the fill updates position and cash on the broker’s books.'],
      ['fi', 'The clearing broker compares and nets the trade at the clearing house and settles it T+1 (US, since 28 May 2024).'],
      ['fi', 'Shares are held in street name at the depository; the clearing broker’s books say which customer owns them.'],
      ['am', 'If what was bought is a Fidelity ETF or fund, its assets are run by the asset manager. If not, the firm only administers the position.']] }
  };
  let cur = 0, path = 'pay', step = 0;
  const grid = el('div', { class: 'w-cof-g', role: 'group', 'aria-label': 'Business lines' });
  const det = el('div', { class: 'w-cof-d', 'aria-live': 'polite' });
  const btns = B.map((b, i) => { const x = el('button', { class: 'w-cof-b' }, el('b', { text: b.n }), el('span', { text: b.s })); x.addEventListener('click', () => { cur = i; draw(); }); grid.append(x); return x; });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Path' });
  const pb = Object.keys(PATHS).map((k) => { const x = el('button', { text: PATHS[k].label }); x.addEventListener('click', () => { path = k; step = 0; follow(); }); seg.append(x); return [k, x]; });
  const prev = el('button', { class: 'btn', text: '← Back' }), next = el('button', { class: 'btn', text: 'Next step →' });
  prev.addEventListener('click', () => { if (step > 0) { step--; follow(); } });
  next.addEventListener('click', () => { step = (step + 1) % PATHS[path].steps.length; follow(); });
  const stepBox = el('div', { class: 'w-cof-s', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Tap a business to see what it does and its latest public figure. Then pick a path and press “Next step”: the business that handles each step gets a green ring.' }),
    grid, det,
    el('div', { class: 'w-cof-h', text: 'Follow it through the firm' }),
    el('div', { class: 'w-controls' }, seg, prev, next), stepBox), cap);
  function draw() {
    const b = B[cur], hit = PATHS[path].steps[step][0];
    btns.forEach((x, i) => { x.classList.toggle('on', i === cur); x.classList.toggle('hit', B[i].k === hit); x.setAttribute('aria-pressed', String(i === cur)); });
    det.innerHTML = '';
    const links = el('dd');
    b.see.forEach(([slug, t], i) => { if (i) links.append(' · '); links.append(el('a', { href: slug + '.html', text: t })); });
    det.append(el('dl', {}, el('dt', { text: 'Does' }), el('dd', { text: b.does }), el('dt', { text: 'Public figure' }), el('dd', { class: 'fig', text: b.fig }),
      el('dt', { text: 'Regulators' }), el('dd', { text: b.reg }), el('dt', { text: 'Mechanics' }), links));
  }
  function follow() {
    const P = PATHS[path], s = P.steps[step], bi = B.findIndex((b) => b.k === s[0]);
    pb.forEach(([k, x]) => { x.classList.toggle('on', k === path); x.setAttribute('aria-pressed', String(k === path)); });
    cur = bi; draw();
    stepBox.innerHTML = ''; stepBox.append(el('i', { text: `Step ${step + 1} of ${P.steps.length} · ${B[bi].n}` }), el('div', { text: s[1] }));
    prev.disabled = step === 0;
    const touched = [...new Set(P.steps.slice(0, step + 1).map((x) => B.find((b) => b.k === x[0]).n))];
    cap.firstChild.textContent = `${P.label}: so far it has passed through ${touched.join(' and ')}. ` +
      (path === 'pay' ? 'The same dollar is counted once in assets under administration, and again in managed assets only if a Fidelity fund invests it.' : 'The broker faces the customer, the clearing broker settles and holds the shares, and the asset manager is involved only if the product is its own.') +
      ' Each hand-over between businesses is a reconciliation point between two sets of books.';
  }
  follow();
});
