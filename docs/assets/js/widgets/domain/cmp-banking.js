/* Side-by-side market comparison (same rows for every market) + "which rail?" picker for an Indian payment. */
IA.widget('cmp-banking', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpb-style')) document.head.append(el('style', { id: 'w-cmpb-style', html: `
.w-cmpb-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.w-cmpb-pick .seg button { padding: 3px 8px; font-size: 12px; }
.w-cmpb-pick .tiny { margin-bottom: 3px; }
.w-cmpb-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid var(--border); padding: 7px 0; font-size: 13px; }
.w-cmpb-row h6 { grid-column: 1 / -1; margin: 0; font-size: 11.5px; text-transform: uppercase; letter-spacing: .06em; color: var(--text-3); }
.w-cmpb-row div { min-width: 0; overflow-wrap: anywhere; }
.w-cmpb-row.diff div { border-left: 3px solid var(--accent); padding-left: 7px; }
.w-cmpb-rail { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; margin-top: 14px; }
.w-cmpb-rail label { display: block; font-size: 12.5px; margin: 6px 0 2px; }
.w-cmpb-rail input[type=range] { width: 100%; }
.w-cmpb-out { font-family: var(--mono); font-size: 14px; margin-top: 8px; }
.w-cmpb-out b { color: var(--accent); font-size: 17px; }
@media (max-width: 480px) { .w-cmpb-row { font-size: 12px; } }
` }));
  const M = ['India', 'Switzerland', 'EU', 'US', 'UK'];
  // rows: [dimension, [IN, CH, EU, US, UK]]
  const R = [
    ['Bank supervisor', ['RBI: central bank, supervisor and payment regulator in one', 'FINMA supervises; SNB is the central bank', 'ECB for significant banks (banking union), national authorities for the rest; EBA rulebook', 'Federal Reserve, OCC, FDIC, plus state regulators', 'PRA (prudential) and FCA (conduct)']],
    ['Instant retail rail', ['UPI and IMPS (NPCI), 24x7. UPI: 24.72bn payments in Nov 2026', 'SIC instant payments since 20 Aug 2024; TWINT as the popular app', 'SEPA Instant (10 seconds); euro-area banks must offer sending since 9 Oct 2025', 'FedNow (2023) and RTP (2017); not yet universal across banks', 'Faster Payments (since 2008)']],
    ['High-value gross settlement', ['RTGS (RBI): from ₹2 lakh, 24x7 since 14 Dec 2020', 'SIC, run by SIX on behalf of the SNB', 'T2, run by the Eurosystem', 'Fedwire Funds (Federal Reserve); CHIPS (private)', 'CHAPS (Bank of England)']],
    ['Bulk and recurring', ['NEFT (half-hourly batches, 24x7 since 16 Dec 2019); NACH for mandates', 'SIC also carries retail; LSV direct debit, eBill', 'SEPA Credit Transfer and SEPA Direct Debit', 'ACH (Nacha rules): payroll, bills, direct debit', 'Bacs: payroll and Direct Debit']],
    ['Account identifier', ['Account number + IFSC (11 chars); VPA on UPI; MICR on cheques', 'IBAN (21 characters, CH…) and BIC', 'IBAN (up to 34 characters); BIC optional inside SEPA', 'ABA routing number (9 digits) + account number; no IBAN', 'Sort code (6 digits) + account number (8); IBAN cross-border']],
    ['Deposit insurance', ['DICGC: ₹5 lakh per depositor per bank (since 4 Feb 2020)', 'esisuisse: CHF 100,000 per depositor per bank', '€100,000 per depositor per bank (national schemes under the DGS Directive)', 'FDIC: $250,000 per depositor, per bank, per ownership category', 'FSCS: £120,000 from 1 Dec 2025 (was £85,000); verify']],
    ['Equity settlement cycle', ['T+1 since 27 Jan 2023; optional T+0 in the top 500 stocks. Depositories: NSDL, CDSL', 'T+2; T+1 planned for 11 Oct 2027. SIX SIS', 'T+2; T+1 from 11 Oct 2027 (Regulation (EU) 2025/2075)', 'T+1 since 28 May 2024. DTC', 'T+2; T+1 planned for 11 Oct 2027. CREST']],
    ['KYC backbone', ['PAN + Aadhaar e-KYC or other valid documents; video KYC; central KYC registry. PMLA 2002', 'Anti-Money Laundering Act + banks’ due-diligence agreement (CDB 20); beneficial-owner declaration', 'National laws under the AML directives; single AML Regulation from 10 Jul 2027; new authority AMLA', 'Bank Secrecy Act, customer identification programme; SSN or TIN', 'Money Laundering Regulations 2017; documents and electronic checks, no national ID']],
    ['Reserve / liquidity pre-emption', ['CRR 3% + SLR 18% of NDTL (Dec 2026), plus Basel LCR; 40% priority sector target', 'SNB minimum reserves; Basel LCR; extra too-big-to-fail liquidity for systemic banks', 'ECB minimum reserves 1%; Basel LCR and NSFR', 'Reserve requirement 0% since March 2020; LCR for large banks', 'No reserve ratio; Basel LCR and NSFR']],
    ['Calendar and units', ['Financial year April to March; lakh and crore; ₹', 'Calendar year; CHF (UBS reports in USD)', 'Calendar year; EUR and other EU currencies', 'Calendar year; USD', 'Calendar year for banks; GBP']]
  ];
  let a = 0, b = 1;
  const segA = el('div', { class: 'seg', role: 'group', 'aria-label': 'Left market' }), segB = el('div', { class: 'seg', role: 'group', 'aria-label': 'Right market' });
  const table = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function seg(node, get, set) { M.forEach((m, i) => { const bt = el('button', { text: m }); bt.addEventListener('click', () => { set(i); render(); }); node.append(bt); }); node._get = get; }
  seg(segA, () => a, (i) => { a = i; }); seg(segB, () => b, (i) => { b = i; });
  function render() {
    [segA, segB].forEach((s) => [...s.children].forEach((c, i) => { const on = i === s._get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }));
    table.innerHTML = '';
    R.forEach(([dim, v]) => table.append(el('div', { class: 'w-cmpb-row' }, el('h6', { text: dim }), el('div', { text: v[a] }), el('div', { text: v[b] }))));
    cap.firstChild.textContent = a === b ? 'Pick two different markets to compare.'
      : `${M[a]} on the left, ${M[b]} on the right, same ten rows. The first five rows change what your code must accept (rails, identifiers); the last five change the numbers and dates it must look up.`;
  }
  // ---- rail picker (India) ----
  const STEPS = [100, 500, 2000, 10000, 50000, 100000, 150000, 200000, 500000, 800000, 2500000, 10000000, 50000000];
  const inr = (n) => '₹' + n.toLocaleString('en-IN');
  const words = (n) => n >= 1e7 ? (n / 1e7) + ' crore' : n >= 1e5 ? (n / 1e5) + ' lakh' : n.toLocaleString('en-IN');
  let amt = 5, need = 0;
  const NEED = ['Instant, one payment', 'Same day is fine', 'Bulk file (salaries)', 'Recurring mandate'];
  const range = el('input', { type: 'range', min: '0', max: String(STEPS.length - 1), step: '1', value: String(amt), 'aria-label': 'Amount' });
  const needSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'What matters' });
  const out = el('div', { class: 'w-cmpb-out', 'aria-live': 'polite' }), why = el('div', { class: 'tiny' }), amtLbl = el('label');
  NEED.forEach((n, i) => { const bt = el('button', { text: n }); bt.addEventListener('click', () => { need = i; pick(); }); needSeg.append(bt); });
  range.addEventListener('input', () => { amt = +range.value; pick(); });
  function choose(x, k) {
    if (k === 3) return ['NACH', 'Recurring debits and credits run on a mandate through NACH (UPI AutoPay is the alternative for small recurring payments).'];
    if (k === 2) return ['NEFT', 'Bulk low-value credits go by NEFT (or NACH credit): any amount, half-hourly batches. RTGS would reject every item under ₹2 lakh.'];
    if (k === 0) {
      if (x <= 100000) return ['UPI', 'Up to the general UPI cap of ₹1 lakh: instant, 24x7, by VPA or QR. Some categories have higher caps.'];
      if (x <= 500000) return ['IMPS', 'Above the general UPI cap but within the IMPS cap of ₹5 lakh: instant, 24x7, account number + IFSC.'];
      return ['RTGS', 'Above ₹5 lakh and urgent: RTGS settles each payment individually and finally, any amount from ₹2 lakh, 24x7.'];
    }
    if (x >= 200000) return ['RTGS or NEFT', 'From ₹2 lakh both work. RTGS is immediate and final per payment; NEFT settles in the next half-hourly batch and often costs less.'];
    return ['NEFT', 'Below the RTGS minimum of ₹2 lakh and not urgent: NEFT, settled in half-hourly batches around the clock.'];
  }
  function pick() {
    [...needSeg.children].forEach((c, i) => { c.classList.toggle('on', i === need); c.setAttribute('aria-pressed', String(i === need)); });
    const x = STEPS[amt], [rail, reason] = choose(x, need);
    amtLbl.textContent = `Amount: ${inr(x)} (${words(x)})`;
    out.innerHTML = 'Rail: <b>' + rail + '</b>';
    why.textContent = reason + ' Limits as of December 2026; banks may set lower ones.';
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Pick two markets' }),
    el('div', { class: 'w-cmpb-pick' }, el('div', {}, el('div', { class: 'tiny', text: 'Left' }), segA), el('div', {}, el('div', { class: 'tiny', text: 'Right' }), segB)),
    table,
    el('div', { class: 'w-cmpb-rail' }, el('div', { class: 'kicker', text: 'Which rail? (India) Move the slider, pick what matters' }), amtLbl, range, el('label', { text: 'What matters' }), needSeg, out, why)), cap);
  render(); pick();
});
