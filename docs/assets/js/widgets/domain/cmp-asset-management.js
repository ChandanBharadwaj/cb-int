/* Market switcher (US / EU-UCITS / India, identical rows) plus an Indian NAV-applicability picker for purchases. */
IA.widget('cmp-asset-management', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cma-style')) document.head.append(el('style', { id: 'w-cma-style', html: `
.w-cma-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 10px; table-layout: fixed; }
.w-cma-tb th, .w-cma-tb td { padding: 6px 6px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.w-cma-tb th { width: 31%; color: var(--text-3); font-weight: 600; font-size: 12px; }
.w-cma-tb td.cmp { color: var(--text-3); font-size: 11.5px; width: 30%; }
.w-cma-h { font-size: 12px; color: var(--text-3); margin: 18px 0 6px; font-weight: 600; }
.w-cma-f { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; font-size: 12.5px; }
.w-cma-f label { display: block; color: var(--text-3); }
.w-cma-f select { width: 100%; margin-top: 3px; padding: 5px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text); font: inherit; }
.w-cma-days { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin: 12px 0 6px; }
.w-cma-day { border: 1px solid var(--border); border-radius: 10px; padding: 6px 2px; text-align: center; font-size: 11.5px; background: var(--surface-2); color: var(--text-3); }
.w-cma-day b { display: block; font-family: var(--mono); color: var(--text); font-size: 12.5px; }
.w-cma-day.nav { border-color: var(--ok); box-shadow: 0 0 0 2px var(--ok); color: var(--text); }
.w-cma-day.off { opacity: .55; }
.w-cma-out { border: 2px solid var(--accent); border-radius: 12px; padding: 8px 10px; background: var(--accent-soft); font-size: 13px; }
@media (max-width: 480px) { .w-cma-tb td.cmp { display: none; } .w-cma-tb th { width: 36%; } }
` }));
  const ROWS = ['Regulator', 'Fund law', 'Structure', 'Investor identifier', 'Instrument identifier', 'Order cut-off & NAV rule', 'Settlement', 'Investor recordkeeper', 'Paying the distributor', 'Retirement vehicle'];
  const M = {
    US: { n: 'United States', v: ['SEC; FINRA for brokers; Department of Labor for workplace plans', 'Investment Company Act of 1940 (“’40 Act”)', 'Trust or corporation with its own board; hires adviser, custodian, transfer agent', 'SSN or TIN; account number', 'CUSIP and ticker; ISIN for cross-border', 'Forward pricing (Rule 22c-1): order by the 4 p.m. ET close gets that day’s NAV', 'Fund shares T+1 via NSCC; equities T+1 since 28 May 2024', 'Transfer agent, with brokers and plans holding omnibus accounts', 'Share classes, sales loads and 12b-1 fees; advisers increasingly fee-based', '401(k) and 403(b) plans under ERISA; IRAs'] },
    EU: { n: 'EU (UCITS)', v: ['National regulator of the home state (CSSF, Central Bank of Ireland…); ESMA coordinates', 'UCITS Directive for retail funds; AIFMD for alternatives; MiFID II for distribution', 'Management company plus an independent depositary; SICAV, FCP or ICAV', 'National ID or tax number; LEI for entities', 'ISIN', 'Forward pricing; the dealing cut-off is set per fund in the prospectus', 'Fund units per prospectus, often T+2 or T+3; equities T+2, T+1 planned for 11 Oct 2027', 'Transfer agent or registrar in the fund’s domicile; platforms hold nominee accounts', 'MiFID II bans commission on independent advice; rules vary by country', 'National systems: occupational pension funds (IORP), personal pensions, PEPP'] },
    IN: { n: 'India', v: ['SEBI; AMFI is the industry body', 'SEBI (Mutual Funds) Regulations, 2026 (replaced the 1996 regulations on 1 April 2026)', 'Three tiers: sponsor, trustees of the mutual fund trust, AMC; plus custodian and RTA', 'PAN, with KYC held at a KRA; folio number per fund house', 'ISIN issued by NSDL (INF… for fund units); AMFI scheme code', 'Forward pricing on realisation of funds: 3 p.m. (1:30 p.m. and previous day’s NAV for liquid and overnight)', 'Redemption paid within 3 working days; equities T+1 since 27 Jan 2023', 'RTA: CAMS or KFintech; units in a folio or in demat at NSDL/CDSL', 'Regular plan pays trail commission to an ARN holder; direct plan pays none', 'EPF (EPFO), NPS (PFRDA), Unified Pension Scheme for central government staff'] }
  };
  let mk = 'IN', other = 'US';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Market' });
  const mb = Object.keys(M).map((k) => { const b = el('button', { text: M[k].n }); b.addEventListener('click', () => { if (k !== mk) { other = mk; mk = k; } table(); }); seg.append(b); return [k, b]; });
  const tb = el('table', { class: 'w-cma-tb' });
  function table() {
    mb.forEach(([k, b]) => { b.classList.toggle('on', k === mk); b.setAttribute('aria-pressed', String(k === mk)); });
    tb.innerHTML = '';
    tb.append(el('tr', {}, el('th', { text: '' }), el('td', {}, el('b', { text: M[mk].n })), el('td', { class: 'cmp', text: 'previous: ' + M[other].n })));
    ROWS.forEach((r, i) => tb.append(el('tr', {}, el('th', { text: r }), el('td', { text: M[mk].v[i] }), el('td', { class: 'cmp', text: M[other].v[i] }))));
  }
  // --- NAV picker ---
  const S = { scheme: 'eq', app: '11:00', funds: 'd0-14:00', fri: 'no' };
  const sel = (label, key, opts) => {
    const s = el('select', { 'aria-label': label });
    opts.forEach(([v, t]) => { const o = el('option', { value: v, text: t }); if (v === S[key]) o.selected = true; s.append(o); });
    s.addEventListener('change', () => { S[key] = s.value; pick(); });
    return el('label', {}, label, s);
  };
  const form = el('div', { class: 'w-cma-f' },
    sel('Scheme type', 'scheme', [['eq', 'Equity or debt scheme'], ['liq', 'Liquid or overnight scheme']]),
    sel('Application received (day D)', 'app', [['11:00', '11:00'], ['13:45', '13:45'], ['14:50', '14:50'], ['15:30', '15:30']]),
    sel('Funds available to the fund', 'funds', [['d0-12:00', 'Day D, 12:00'], ['d0-14:00', 'Day D, 14:00'], ['d0-15:20', 'Day D, 15:20'], ['d1-10:00', 'Next business day, 10:00']]),
    sel('Day D is a', 'fri', [['no', 'Tuesday'], ['yes', 'Friday']]));
  const days = el('div', { class: 'w-cma-days' }), out = el('div', { class: 'w-cma-out', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  function pick() {
    // calendar of 5 consecutive days starting the day before D; idx 1 = D
    const names = S.fri === 'yes' ? ['Thu', 'Fri', 'Sat', 'Sun', 'Mon'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const biz = names.map((n) => n !== 'Sat' && n !== 'Sun');
    const nextBiz = (i) => { let j = i + 1; while (!biz[j]) j++; return j; };
    const liq = S.scheme === 'liq', cut = liq ? 13 * 60 + 30 : 15 * 60;
    const [fd, ft] = S.funds.split('-');
    const fDay = fd === 'd0' ? 1 : nextBiz(1), aMin = mins(S.app), fMin = mins(ft);
    // effective moment = the later of application and funds
    const effDay = fDay, effMin = fDay === 1 ? Math.max(aMin, fMin) : fMin;
    const inTime = effMin <= cut;
    const priceDay = inTime ? effDay : nextBiz(effDay);
    const navDay = liq ? priceDay - 1 : priceDay;
    days.innerHTML = '';
    names.forEach((n, i) => days.append(el('div', { class: 'w-cma-day' + (i === navDay ? ' nav' : '') + (biz[i] ? '' : ' off') }, el('b', { text: n }), i === 1 ? 'day D' : (biz[i] ? 'business' : 'closed'), i === navDay ? el('div', { text: 'NAV ✓' }) : '')));
    const hh = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    out.textContent = `Applicable NAV: ${names[navDay]}${navDay === 1 ? ' (day D)' : ''}. Cut-off ${hh(cut)}; both conditions were met on ${names[effDay]} at ${hh(effMin)}, ${inTime ? 'in time' : 'after the cut-off'}.`;
    const why = liq
      ? (inTime ? `A liquid or overnight scheme invests the money the same day, so the investor is given the NAV of the calendar day before (${names[navDay]}) and earns from ${names[effDay]} night.` : `It missed 13:30, so the money is treated as invested on ${names[priceDay]} and the NAV is that of the calendar day before, ${names[navDay]}.${!biz[navDay] ? ' That is a non-business day: these schemes publish an NAV for every calendar day.' : ''}`)
      : (inTime ? `Application and money were both in before 15:00, so the order is priced at that day’s closing NAV.` : `One of the two conditions was met after 15:00, so the order is priced at the next business day’s closing NAV (${names[priceDay]}).`);
    cap.firstChild.textContent = why + (aMin <= cut && !inTime && fDay === 1 ? ' Note that the application itself was on time: the late money moved the NAV date.' : fDay !== 1 ? ' The application waited for the money: order time alone decides nothing.' : '');
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Switch market to compare the same ten rows; the grey column shows the market you looked at before. Then change the four inputs of the Indian NAV picker.' }),
    el('div', { class: 'w-controls' }, seg), tb,
    el('div', { class: 'w-cma-h', text: 'India: which day’s NAV does a purchase get?' }),
    form, days, out), cap);
  table(); pick();
});
