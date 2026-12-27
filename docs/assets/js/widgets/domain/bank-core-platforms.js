/* Configure a savings product, then replay 30 days: postings, end-of-day accrual (delta of the value-dated total), fee, capitalisation, GL. Integer cents and micro-units only. */
IA.widget('bank-core-platforms', (root, ctx) => {
  const { el, svg, reduced, sleep } = ctx;
  if (!document.getElementById('w-bcp-style')) document.head.append(el('style', { id: 'w-bcp-style', html: `
.w-bcp-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px 16px; border: 1px solid var(--border); border-radius: 12px; padding: 12px; background: var(--surface-2); }
.w-bcp-k > div > b { display: flex; justify-content: space-between; font-size: 12.5px; color: var(--text-2); margin-bottom: 4px; } .w-bcp-k output { font-family: var(--mono); color: var(--accent); }
.w-bcp-k input[type=range] { width: 100%; } .w-bcp-k .seg button { padding: 5px 9px; font-size: 12.5px; background: var(--surface); } .w-bcp-k .seg button.on { background: var(--accent-soft); }
.w-bcp-s { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin: 10px 0; }
.w-bcp-s > div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; font-size: 12px; color: var(--text-3); } .w-bcp-s b { display: block; font-size: 18px; color: var(--text); font-variant-numeric: tabular-nums; }
.w-bcp-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; } .w-bcp-c svg { display: block; width: 100%; } .w-bcp-c text { font-size: 11px; fill: var(--text-3); } .w-bcp-c text.v { fill: var(--text); font-weight: 600; font-size: 12px; }
.w-bcp-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 10px; margin-top: 10px; }
.w-bcp-2 > div { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; min-width: 0; } .w-bcp-2 h5 { margin: 0 0 6px; font-size: 13px; }
.w-bcp-j { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 2px 6px; font-size: 13px; } .w-bcp-j .a { font-family: var(--mono); text-align: right; } .w-bcp-j .s { color: var(--text-3); font-family: var(--mono); }
.w-bcp-j h6 { grid-column: 1 / -1; margin: 6px 0 0; font-size: 12px; color: var(--accent); font-weight: 600; } .w-bcp-j h6:first-child { margin-top: 0; }
.w-bcp-g { width: 100%; border-collapse: collapse; font-size: 13px; } .w-bcp-g td { padding: 4px 0; border-bottom: 1px solid var(--border); } .w-bcp-g td:last-child { text-align: right; font-family: var(--mono); white-space: nowrap; } .w-bcp-g tr:last-child td { border: 0; font-weight: 600; }
.w-bcp-g small { color: var(--text-3); }
` }));
  const P = { limit: 1000000, low: 100, high: 200, whole: false, basis: 365, fee: 300, free: 1000000, notice: 0 };
  const EV = [
    [1, 1, 800000, 'Opening transfer'], [5, 5, 600000, 'Salary'], [12, 12, -300000, 'Withdrawal'],
    [22, 15, 200000, 'Late credit, value date day 15'], [26, 26, -150000, 'Rent']];
  const GL = [['1010', 'Clearing & central bank', 'asset'], ['2010', 'Customer deposits', 'liability'], ['2090', 'Accrued interest payable', 'liability'], ['5010', 'Interest expense', 'expense'], ['4010', 'Fee income', 'income']];
  const eur = (c) => (c < 0 ? '−' : '') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let day = 1, run = 0, M;

  function oneDay(bal) {                                         // cents -> micro-units of currency
    if (bal <= 0) return 0;
    const y = P.whole ? bal * (bal > P.limit ? P.high : P.low) : Math.min(bal, P.limit) * P.low + Math.max(0, bal - P.limit) * P.high;
    return Math.round(y / P.basis);
  }
  function build() {
    const moves = [], days = [], gl = {}; GL.forEach(([c]) => gl[c] = 0);
    let cum = 0, cents = 0, min = Infinity;
    const total = (d) => { let s = 0; for (let k = 1; k <= d; k++) s += oneDay(moves.reduce((b, m) => b + (m[0] <= d && m[1] <= k ? m[2] : 0), 0)); return s; };
    const booked = () => moves.reduce((b, m) => b + m[2], 0);
    for (let d = 1; d <= 30; d++) {
      const J = [], put = (title, dr, cr, a) => { if (!a) return; J.push([title, dr, cr, a]); gl[dr] += a; gl[cr] -= a; };
      EV.filter((e) => e[0] === d).forEach(([b, v, a, t]) => {
        moves.push([b, v, a]);
        if (a > 0) put(t, '1010', '2010', a); else {
          put(t, '2010', '1010', -a);
          if (P.notice) { const pen = Math.round(-a * P.low * P.notice / P.basis / 10000); moves.push([d, d, -pen]); put('Charge: no notice given', '2010', '4010', pen); }
        }
      });
      const all = total(d), acc = all - cum; cum = all;
      const c = Math.round(all / 10000), delta = c - cents; cents = c;
      if (delta > 0) put('End of day: interest accrual', '5010', '2090', delta); else if (delta < 0) put('End of day: accrual corrected', '2090', '5010', -delta);
      const eod = booked(); min = Math.min(min, eod);
      let fee = 0, paid = 0;
      if (d === 30) {
        if (P.fee && min < P.free) { fee = P.fee; moves.push([30, 30, -fee]); put('Month end: monthly fee', '2010', '4010', fee); }
        paid = cents; if (paid) { moves.push([30, 30, paid]); put('Month end: interest paid', '2090', '2010', paid); }
      }
      days.push({ d, J, acc, cum, eod, close: booked(), fee, paid, gl: { ...gl }, open: d === 30 ? 0 : cum, min });
    }
    M = days;
  }
  const knob = (label, input, out) => el('div', {}, el('b', {}, label, out || null), input);
  const range = (label, key, min, max, step, f) => { const o = el('output', { text: f(P[key]) }); const r = el('input', { type: 'range', min, max, step, value: P[key], 'aria-label': label, oninput: () => { P[key] = +r.value; o.textContent = f(P[key]); build(); draw(); } }); return knob(label, r, o); };
  const seg = (label, key, opts) => { const s = el('div', { class: 'seg', role: 'group', 'aria-label': label }); opts.forEach(([v, t]) => s.append(el('button', { type: 'button', text: t, class: P[key] === v ? 'on' : '', 'aria-pressed': P[key] === v, onclick: (e) => { P[key] = v; [...s.children].forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', b === e.currentTarget); }); build(); draw(); } }))); return knob(label, s); };
  const pct = (v) => (v / 100).toFixed(2) + '%';
  const knobs = el('div', { class: 'w-bcp-k' },
    range('Rate up to the tier limit', 'low', 0, 300, 25, pct), range('Rate above the limit', 'high', 0, 500, 25, pct),
    seg('Tier limit', 'limit', [[500000, '5,000'], [1000000, '10,000'], [2000000, '20,000']]),
    seg('Higher rate applies to', 'whole', [[false, 'part above'], [true, 'whole balance']]),
    seg('Day count', 'basis', [[365, 'ACT/365'], [360, 'ACT/360']]),
    seg('Monthly fee (free if never below 10,000)', 'fee', [[0, 'none'], [300, '3.00'], [800, '8.00']]),
    seg('Notice for withdrawals', 'notice', [[0, 'none'], [31, '31 days']]));
  const stats = el('div', { class: 'w-bcp-s' }), chart = el('div', { class: 'w-bcp-c' });
  const jBox = el('div'), gBox = el('div'), cap = el('div', { class: 'caption', 'aria-live': 'polite', style: { marginTop: '10px' } }, el('span', { class: 'n' }), el('div', { class: 't' }));
  const slider = el('input', { type: 'range', min: 1, max: 30, step: 1, value: 1, 'aria-label': 'Day of the month', oninput: () => { run++; day = +slider.value; draw(); } });
  const play = el('button', { class: 'btn primary', text: '▶ Run the month', onclick: async () => {
    const me = ++run; if (reduced) { day = 30; return draw(); }
    if (day === 30) day = 1;
    for (; day < 30 && me === run; day++) { draw(); await sleep(M[day - 1].J.length > 1 ? 900 : 170); if (me !== run) return; }
    draw();
  } });
  const ctr = el('div', { class: 'w-controls', style: { margin: '12px 0 8px' } }, play,
    el('button', { class: 'btn', text: '‹ Day', onclick: () => { run++; day = Math.max(1, day - 1); draw(); } }), el('button', { class: 'btn', text: 'Day ›', onclick: () => { run++; day = Math.min(30, day + 1); draw(); } }),
    el('label', {}, 'Day', slider), el('span', { class: 'tiny', text: 'Busy days: 1, 5, 12, 22, 26, 30' }));
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: '1. Set the product. 2. Run the month or step through the days. Change a setting at any time: the whole month is calculated again.' }), knobs, ctr, stats, chart, el('div', { class: 'w-bcp-2' }, jBox, gBox), cap);

  function drawChart() {
    const W = Math.max(300, Math.min(900, chart.clientWidth - 16 || 640)), H = 236, L = 46, R = 8, T = 18, B1 = 140, T2 = 172, B2 = 214;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Booked balance and daily interest for 30 days. The same numbers are listed below for the selected day.' });
    const bw = (W - L - R) / 30, x = (d) => L + (d - 1) * bw, top = Math.max(P.limit, ...M.map((m) => m.close)) * 1.12, y = (v) => B1 - v / top * (B1 - T);
    const aMax = Math.max(1, ...M.map((m) => m.acc)), y2 = (v) => B2 - v / aMax * (B2 - T2);
    s.append(svg('rect', { x: x(day), y: T - 6, width: bw, height: B2 - T + 6, fill: 'var(--accent-soft)' }));
    s.append(svg('text', { x: L, y: 11, text: 'Balance at end of day' }), svg('text', { x: L, y: T2 - 9, text: 'Interest accrued that day' }));
    [0, .5, 1].forEach((f) => { const v = Math.round(top * f / 1.12 / 100000) * 100000; s.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--border)', 'stroke-width': 1 }), svg('text', { x: L - 5, y: y(v) + 4, 'text-anchor': 'end', text: (v / 100).toLocaleString('en-US') })); });
    s.append(svg('line', { x1: L, x2: W - R, y1: y(P.limit), y2: y(P.limit), stroke: 'var(--text-3)', 'stroke-dasharray': '4 4' }), svg('text', { x: W - R, y: y(P.limit) + 13, 'text-anchor': 'end', text: 'tier limit', style: 'paint-order:stroke;stroke:var(--surface);stroke-width:4px' }));
    const path = (a, b) => { let p = ''; for (let d = a; d <= b; d++) { const v = y(M[d - 1].close); p += (p ? ` V${v}` : `M${x(d)} ${v}`) + ` H${x(d) + bw}`; } return p; };
    if (day < 30) s.append(svg('path', { d: path(day, 30), fill: 'none', stroke: 'var(--border)', 'stroke-width': 2 }));
    s.append(svg('path', { d: path(1, day), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    s.append(svg('line', { x1: L, x2: W - R, y1: B2, y2: B2, stroke: 'var(--border)' }));
    M.forEach((m) => { const h = Math.max(0, B2 - y2(m.acc)); if (h) s.append(svg('rect', { x: x(m.d) + 1, y: B2 - h, width: Math.max(1, bw - 2), height: h, rx: Math.min(2, bw / 4), fill: m.d <= day ? 'var(--accent)' : 'var(--border)' })); });
    [1, 5, 10, 15, 20, 25, 30].forEach((d) => s.append(svg('text', { x: x(d) + bw / 2, y: B2 + 15, 'text-anchor': 'middle', text: String(d) })));
    M.forEach((m) => { const r = svg('rect', { x: x(m.d), y: 0, width: bw, height: H, fill: 'transparent', style: 'cursor:pointer', onclick: () => { run++; day = m.d; draw(); } }); r.append(svg('title', { text: `Day ${m.d}: balance ${eur(m.close)}, interest ${(m.acc / 1e6).toFixed(4)}` })); s.append(r); });
    chart.innerHTML = ''; chart.append(s);
  }
  function note(m) {
    const t = [];
    if (m.d === 1) t.push('The account opens. From tonight the core calculates interest on the value-dated balance and keeps it with six decimals. The customer sees nothing of it yet.');
    if (m.d === 5) t.push(`The salary lifts the balance to ${eur(m.eod)}. ` + (m.eod > P.limit ? (P.whole ? 'The whole balance now earns the higher rate, so the daily interest jumps.' : 'Only the part above the tier limit earns the higher rate.') : 'It is still below the tier limit, so the rate stays the same.'));
    if (m.d === 12) t.push(P.notice ? 'Money is taken out without the agreed 31 days of notice. This product charges 31 days of interest at the lower rate on the amount.' : 'A withdrawal. The product has no notice period, so there is no charge.');
    if (m.d === 22) t.push('This credit is booked today but counts from day 15. The core recalculates days 15 to 21 with the new balance and books the difference today. History is not edited. That is why today’s bar is high.');
    if (m.d === 26) t.push(P.notice ? 'Rent leaves, again with a charge: this product is a poor choice for paying bills.' : 'Rent leaves the account.');
    if (m.d === 30) t.push(`Month end, in a fixed order: last accrual, fee, then interest. The fee is ${m.fee ? eur(m.fee) + ', because the lowest balance was ' + eur(m.min) : P.fee ? 'waived' : 'not part of this product'}. Interest is rounded once, here: ${eur(m.paid)}. Accrued interest payable is back to zero.`);
    if (!t.length) t.push(`A quiet day. Only the end-of-day accrual runs: ${(m.acc / 1e6).toFixed(6)} exactly. The general ledger receives the change of the rounded total, so it never drifts from the detail.`);
    return t.join(' ');
  }
  function draw() {
    const m = M[day - 1]; slider.value = day;
    const paid = M[29].paid, charges = -GL.reduce((s, [c]) => c === '4010' ? s + M[29].gl[c] : s, 0);
    stats.innerHTML = '';
    [['Booked balance', eur(m.close)], ['Interest accrued, not yet paid', (m.open / 1e6).toFixed(4)], ['Whole month: interest', '+' + eur(paid)], ['Whole month: fees & charges', charges ? '−' + eur(charges) : '0.00']].forEach(([l, v]) => stats.append(el('div', {}, el('b', { text: v }), l)));
    drawChart();
    const nm = (c) => GL.find((g) => g[0] === c)[1], list = el('div', { class: 'w-bcp-j' });
    m.J.forEach(([t, dr, cr, a]) => list.append(el('h6', { text: t }), el('span', { class: 's', text: 'Dr' }), el('span', { text: nm(dr) }), el('span', { class: 'a', text: eur(a) }), el('span', { class: 's', text: 'Cr' }), el('span', { text: nm(cr) }), el('span', { class: 'a', text: eur(a) })));
    jBox.innerHTML = ''; jBox.append(el('h5', { text: `Entries of day ${day}` }), m.J.length ? list : el('div', { class: 'tiny', text: 'No entries. The accrual did not move the rounded total by a cent.' }));
    const t = el('table', { class: 'w-bcp-g' }); let sum = 0;
    GL.forEach(([c, n, ty]) => { const v = m.gl[c]; sum += v; t.append(el('tr', {}, el('td', {}, c + ' ' + n + ' ', el('small', { text: ty })), el('td', { text: v === 0 ? '0.00' : eur(Math.abs(v)) + (v > 0 ? ' Dr' : ' Cr') }))); });
    t.append(el('tr', {}, el('td', { text: 'Trial balance (must be zero)' }), el('td', { text: eur(sum) })));
    gBox.innerHTML = ''; gBox.append(el('h5', { text: `General ledger after day ${day}` }), t);
    cap.children[0].textContent = 'Day ' + day; cap.children[1].textContent = note(m);
  }
  build(); draw();
  if ('ResizeObserver' in window) { let w = 0; new ResizeObserver(() => { const n = chart.clientWidth; if (Math.abs(n - w) > 4) { w = n; drawChart(); } }).observe(chart); }
});

/* Vendor landscape: grouped by type, each entry dated and linked. Neutral, no ranking. */
IA.widget('bank-core-platforms-vendors', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bcv-style')) document.head.append(el('style', { id: 'w-bcv-style', html: `
.w-bcv-g { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 8px; margin-top: 10px; }
.w-bcv-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface); font-size: 13.5px; line-height: 1.45; min-width: 0; }
.w-bcv-c b { font-size: 15px; display: block; } .w-bcv-c em { font-style: normal; font-size: 12px; color: var(--text-3); display: block; margin-bottom: 4px; } .w-bcv-c p { margin: 0 0 6px; } .w-bcv-c a { font-size: 12.5px; overflow-wrap: anywhere; }
.w-bcv-c.chg { border-left: 4px solid var(--accent-2); }
` }));
  const G = { suite: 'Packaged suites', us: 'US bank & credit union cores', priv: 'Private & wealth', cloud: 'Cloud-native', open: 'Open source & building blocks' };
  // [group, name, type line, text with dates, url, link label, 1 = ownership changed 2025-2026]
  const V = [
    ['suite', 'Temenos', 'Swiss, listed on SIX', 'Core plus digital, payments and wealth modules. Bought the wealth platform additiv, closed 17 July 2026.', 'https://www.temenos.com/press_release/temenos-completes-the-acquisition-of-additiv/', 'Temenos, July 2026'],
    ['suite', 'Oracle FLEXCUBE', 'Oracle product line', 'Universal banking core, next to a newer set of Oracle Banking services. Release 14.8 notes are dated April 2025, documentation for 14.8.2 April 2026.', 'https://docs.oracle.com/cd/G27840_01/PDF/Release_Notes/Release_Notes.pdf', 'Oracle release notes'],
    ['suite', 'Infosys Finacle', 'Unit of EdgeVerve, wholly owned by Infosys', 'Suite with core, lending, payments, cash management, treasury and wealth. Offered self-managed and as a service.', 'https://www.infosys.com/newsroom/press-releases/2026/selects-finacle-saas-platform.html', 'Infosys, July 2026'],
    ['suite', 'TCS BaNCS', 'Product of Tata Consultancy Services', 'Banking, payments, securities and custody. In February 2026 an Indian cooperative bank announced it for its core upgrade.', 'https://www.tcs.com/what-we-do/products-platforms/tcs-bancs', 'TCS product page'],
    ['suite', 'Finastra Universal Banking (Essence)', 'Sale agreed, completion not confirmed', 'Finastra agreed on 19 June 2026 to sell this core business to Pollen Street Capital, subject to approvals. I found no report that it has closed. Finastra keeps payments and lending.', 'https://finastra.com/press-media/pollen-street-capital-acquire-universal-banking', 'Finastra, June 2026', 1],
    ['suite', 'SAP Fioneer', 'Founded in 2021 by SAP and an investor', 'Core banking, lending, insurance and a finance subledger around SAP technology. In April 2023 the founding foundation investor sold its remaining shares to other investors.', 'https://www.sapfioneer.com/news/sap-fioneer-completes-the-transition-of-its-long-term-shareholder-base/', 'SAP Fioneer, 2023'],
    ['us', 'FIS', 'US, listed', 'Several cores for US banks, among them HORIZON and IBS. On 12 January 2026 it bought a large card issuing processor and sold its last stake in Worldpay.', 'https://www.fisglobal.com/about-us/media-room/press-release/2026/fis-completes-strategic-acquisition-of-global-payments-issuer-solutions-business', 'FIS, January 2026', 1],
    ['us', 'Fiserv', 'US, listed', 'DNA, Premier, Signature, Portico and the cloud-native Finxact (bought April 2022). Analysts reported in 2025 a plan to go from 16 cores to 5.', 'https://www.celent.com/insights/fiserv-reiterates-commitment-to-financial-institutions-and-putting-clients-first', 'Celent, 2025'],
    ['us', 'Jack Henry', 'US, listed', 'SilverLake and CIF 20/20 for banks, Symitar for credit unions. Adds cloud-native components beside the existing cores. Status of its deposit-only cloud core: check the latest filing.', 'https://knowledge.banno.com/platform/state-of-the-platform/', 'Jack Henry platform status'],
    ['us', 'Phoenix', 'CORA Group (Constellation Software)', 'Core for US community banks. Sold by Finastra on 3 June 2026 together with digital banking and analytics products.', 'https://www.finastra.com/press-media/cora-group-acquires-finastras-phoenix-core-system-malauzai-digital-banking-and-fusion', 'Finastra, June 2026', 1],
    ['priv', 'Avaloq', 'Owned by NEC since December 2020', 'Swiss. Core, portfolio management and securities processing in one model. Used by private banks and also by universal and cantonal banks. Software or operations as a service.', 'https://www.swisscom.ch/en/business/enterprise/themen/banking/systemarchitektur-bank-zukunft/avaloq.html', 'Swisscom analysis'],
    ['priv', 'ERI Olympic Banking System', 'Swiss vendor', 'Integrated system for private and commercial banks, with securities and accounting inside.', 'https://www.swisscom.ch/en/business/enterprise/themen/banking/core-banking-radar-2025.html', 'Swisscom Core Banking Radar 2025'],
    ['priv', 'Finnova', 'Swiss vendor', 'Core for Swiss retail, regional and private banks. A renewed platform was announced for 2026.', 'https://www.swisscom.ch/en/business/enterprise/themen/banking/core-banking-radar-2025.html', 'Swisscom Core Banking Radar 2025'],
    ['cloud', 'Mambu', 'Privately held', 'Deposits and lending as multi-tenant software as a service, used through APIs. Bought the payment gateway Numeral in December 2024.', 'https://mambu.com/en/insights/press/mambu-acquires-numeral', 'Mambu, December 2024'],
    ['cloud', 'Thought Machine Vault Core', 'UK, privately held', 'Product logic is written as Python “smart contracts”. This is not a blockchain. Accounts for 2025 mention a £30m transaction completed on 27 May 2026.', 'https://thoughtworks.com/radar/platforms/thought-machine-vault', 'Thoughtworks Technology Radar'],
    ['cloud', '10x Banking', 'UK, founder-led, privately held', 'Cloud-native core for banks. Raised £40m in equity and debt in August 2026. States more than 10 million live accounts (company figure).', 'https://tech.eu/2026/08/04/10x-banking-banks-ps40m-in-debt-and-equity-raise/', 'tech.eu, August 2026'],
    ['cloud', 'Tuum', 'Estonian, privately held', 'Modular core: accounts, lending, payments, cards. €25m series B in 2024, led by CommerzVentures.', 'https://www.fintechfutures.com/core-banking-technology/core-banking-tech-challenger-tuum-secures-25m-series-b-to-tap-new-territories', 'FinTech Futures'],
    ['cloud', 'Pismo', 'Owned by Visa since January 2024', 'Brazilian origin. Card issuer processing and core banking behind APIs.', 'https://usa.visa.com/about-visa/newsroom/press-releases.releaseId.20301.html', 'Visa, January 2024'],
    ['open', 'Apache Fineract', 'Apache Software Foundation, Apache-2.0', 'Open source core in Java and Spring for loans, savings and accounting. Version 1.15.0 was released on 14 July 2026. You run it, or a partner does.', 'https://fineract.apache.org/', 'fineract.apache.org'],
    ['open', 'TigerBeetle', 'Company-backed open source, Apache-2.0', 'A database for accounts and transfers only. Transfers are immutable and can be pending, then posted or voided. It is a ledger engine, not a core: no customers, products or interest.', 'https://docs.tigerbeetle.com/coding/data-modeling/', 'TigerBeetle documentation']
  ];
  let g = 'all'; const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Vendor type' }), grid = el('div', { class: 'w-bcv-g' }), cap = el('div', { class: 'caption', 'aria-live': 'polite', style: { marginTop: '10px' } }, el('div', { class: 't' }));
  const C = {
    all: 'Twenty examples in no particular order, without ranking. A coloured edge marks a change of owner, a sale or a large deal since 2025. Everything here was checked by search in December 2026 and will age quickly.',
    suite: 'Suites cover many blocks of the map with one vendor. The question to ask: which modules do you really use, and can you upgrade them separately?',
    us: 'The US has thousands of small banks and credit unions. Most rent a core and its operation from a processor, so contract length and exit data matter as much as features.',
    priv: 'Private bank cores put the portfolio next to the cash account: securities, multi-currency, fees on assets, collateral and tax. Some suites from the first group serve this market too.',
    cloud: 'These cores are a smaller centre: ledger, products, APIs, events. The bank assembles payments, onboarding, reporting and the general ledger around them.',
    open: 'You get the engine and the freedom. You also get the responsibility for security fixes, audits, localisation and 24-hour support.'
  };
  [['all', 'All'], ...Object.entries(G)].forEach(([k, t]) => seg.append(el('button', { type: 'button', 'data-k': k, text: t, onclick: () => { g = k; draw(); } })));
  function draw() {
    [...seg.children].forEach((b) => { b.classList.toggle('on', b.dataset.k === g); b.setAttribute('aria-pressed', b.dataset.k === g); });
    grid.innerHTML = '';
    V.filter((v) => g === 'all' || v[0] === g).forEach(([k, n, ty, t, u, l, ch]) => grid.append(el('div', { class: 'w-bcv-c' + (ch ? ' chg' : '') }, el('b', { text: n }), el('em', { text: (g === 'all' ? G[k] + ' · ' : '') + ty }), el('p', { text: t }), el('a', { href: u, target: '_blank', rel: 'noopener', text: l + ' ↗' }))));
    cap.firstChild.textContent = C[g];
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a type to filter.' }), seg, grid, cap); draw();
});
