/* Market/regime switcher with identical rows + Indian cession calculator (4% obligatory, then order of preference). */
IA.widget('cmp-reinsurance', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpri-style')) document.head.append(el('style', { id: 'w-cmpri-style', html: `
.w-cmpri-t { display: grid; grid-template-columns: 118px 1fr; gap: 0; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; margin-top: 10px; font-size: 13px; }
.w-cmpri-t > div { padding: 6px 9px; border-bottom: 1px solid var(--border); min-width: 0; overflow-wrap: anywhere; }
.w-cmpri-t > div:nth-last-child(-n+2) { border-bottom: 0; }
.w-cmpri-t .k { background: var(--surface-2); color: var(--text-3); font-size: 12px; }
.w-cmpri-h { margin: 18px 0 6px; }
.w-cmpri-s { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 6px 16px; font-size: 12.5px; }
.w-cmpri-s label { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; align-items: center; }
.w-cmpri-s input { grid-column: 1 / -1; width: 100%; accent-color: var(--accent); }
.w-cmpri-s output { font-family: var(--mono); color: var(--accent); }
.w-cmpri-bar { display: flex; height: 26px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin: 12px 0 6px; background: var(--surface-2); }
.w-cmpri-bar i { display: block; height: 100%; transition: width .35s; }
.w-cmpri-l { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 3px 22px; font-size: 12.5px; }
.w-cmpri-l > div { display: grid; grid-template-columns: 10px 1fr 38px 62px; gap: 7px; align-items: center; }
.w-cmpri-l i { width: 10px; height: 10px; border-radius: 3px; display: block; }
.w-cmpri-l b, .w-cmpri-l em { font-family: var(--mono); font-style: normal; text-align: right; }
.w-cmpri-l em { color: var(--text-3); font-size: 11.5px; }
.w-cmpri .c0 { background: var(--err); } .w-cmpri .c1 { background: var(--text-3); } .w-cmpri .c2 { background: var(--accent); }
.w-cmpri .c3 { background: var(--ok); } .w-cmpri .c4 { background: color-mix(in srgb, var(--accent) 45%, var(--surface)); } .w-cmpri .c5 { background: color-mix(in srgb, var(--err) 40%, var(--surface)); }
@media (max-width: 480px) { .w-cmpri-t { grid-template-columns: 86px 1fr; font-size: 12px; } }
` }));
  const ROWS = ['Supervisor', 'Core law', 'Capital test', 'Threshold', 'Who may reinsure', 'Accounting', 'Year & currency', 'Based here'];
  const M = {
    Switzerland: ['FINMA (group and solo supervision)', 'Insurance Supervision Act, revised from 1 Jan 2024', 'Swiss Solvency Test: one-year 99% expected shortfall, internal models common', 'SST ratio at least 100%; Swiss Re targets 200–250%', 'Free choice by the cedent. Swiss regime is Solvency II equivalent and a US reciprocal jurisdiction', 'IFRS 17 for listed groups (Swiss Re since 2024); Swiss statutory accounts', 'Calendar year. Swiss Re reports in USD', 'Swiss Re'],
    EU: ['National supervisors (BaFin, ACPR ...) coordinated by EIOPA', 'Solvency II Directive, in force since 1 Jan 2016', 'SCR: one-year 99.5% value at risk, standard formula or internal model; MCR as floor', 'Own funds at least 100% of SCR', 'Free choice. Third-country reinsurers are treated like EU ones if their home regime is equivalent', 'IFRS 17 for listed groups; local GAAP for solo statutory accounts', 'Calendar year. EUR', 'Munich Re, Hannover Re, SCOR'],
    UK: ['PRA (prudential) and FCA (conduct); Lloyd’s oversees its market', 'Solvency UK, the reformed UK version of Solvency II (end 2024)', 'SCR at one-year 99.5% value at risk; Lloyd’s sets capital per syndicate', 'Own funds at least 100% of SCR', 'Free choice. Covered agreement with the US (2018)', 'UK-adopted IFRS or UK GAAP; Lloyd’s reports in aggregate', 'Calendar year; Lloyd’s also tracks years of account. GBP and USD', 'Lloyd’s market, London company market'],
    US: ['State insurance departments; NAIC writes model laws', 'State insurance codes; NAIC credit for reinsurance models', 'NAIC risk-based capital: a factor formula on statutory accounts', 'Company action level at 200% of authorised control level', 'Free choice, but reserve credit needs a licensed, accredited, certified or reciprocal-jurisdiction reinsurer, or collateral', 'Statutory accounting (SAP) for regulators; US GAAP for investors', 'Calendar year. USD', 'Berkshire Hathaway (Gen Re, National Indemnity), RGA'],
    Bermuda: ['Bermuda Monetary Authority (BMA)', 'Insurance Act 1978; classes of insurer by size and type', 'BSCR on an economic balance sheet, or an approved internal model', 'Target capital level 120% of the enhanced capital requirement', 'Free choice. Solvency II equivalent since 2016; NAIC reciprocal jurisdiction', 'US GAAP or IFRS, plus the economic balance sheet for the BMA', 'Calendar year. USD', 'RenaissanceRe, Everest, Arch, PartnerRe'],
    India: ['IRDAI; IFSCA for offices in GIFT City', 'Insurance Act 1938, amended by the 2025 Act (in force 5 Feb 2026)', 'Factor-based required solvency margin; risk-based capital in preparation', 'Solvency ratio at least 1.5 (150%)', '4% obligatory cession to GIC Re (FY2026-27), then the four-category order of preference', 'Indian GAAP; Ind AS 117 from 1 Apr 2026 with forbearance and parallel reporting', '1 April to 31 March. INR, in lakh and crore', 'GIC Re, Valueattics Re, Allianz Jio Re, foreign branches']
  };
  const NOTE = {
    Switzerland: 'Switzerland: one supervisor, an economic capital test with expected shortfall, and no rule on where a cedent places its reinsurance.',
    EU: 'EU: the same directive in 27 countries, supervised nationally. Capital is calibrated to a 1-in-200-year loss.',
    UK: 'UK: Solvency II heritage with its own reforms. Lloyd’s is a market of syndicates with central oversight, not one company.',
    US: 'US: fifty state regulators and a formula-based capital test. The rule that matters for reinsurers is credit for reinsurance and collateral.',
    Bermuda: 'Bermuda: a specialist reinsurance hub recognised by both the EU and the US, which is why so much catastrophe capacity sits there.',
    India: 'India: the only market here that tells the cedent whom to offer the risk to, and in which order. Try the calculator below.'
  };
  let mk = 'India';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Market' });
  const tbl = el('div', { class: 'w-cmpri-t' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  Object.keys(M).forEach((k) => { const b = el('button', { text: k, class: k === mk ? 'on' : '' }); b.addEventListener('click', () => { mk = k; [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); drawT(); cap.firstChild.textContent = NOTE[mk]; }); seg.append(b); });
  function drawT() { tbl.innerHTML = ''; ROWS.forEach((r, i) => tbl.append(el('div', { class: 'k', text: r }), el('div', { text: M[mk][i] }))); }

  // Cession calculator. All amounts in INR crore; shares in percent of the risk.
  const S = { si: 500, rate: 0.5, ret: 36, c1: 25, c2: 20, c3: 15 };
  const out = {};
  const slider = (key, label, min, max, step, fmt) => {
    const o = el('output', { text: fmt(S[key]) }); out[key] = [o, fmt];
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; o.textContent = fmt(S[key]); calc(); });
    return el('label', {}, el('span', { text: label }), o, inp);
  };
  const bar = el('div', { class: 'w-cmpri-bar', role: 'img', 'aria-label': 'Split of the risk' }), leg = el('div', { class: 'w-cmpri-l' });
  const cr = (v) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' cr';
  function calc() {
    const ob = 4, ret = Math.min(S.ret, 96);
    let left = 100 - ob - ret;
    const take = (cap) => { const t = Math.min(cap, left); left -= t; return t; };
    const c1 = take(S.c1), c2 = take(S.c2), c3 = take(S.c3), c4 = left;
    const prem = S.si * S.rate / 100;
    const parts = [['GIC Re obligatory', ob, 'c0'], ['Cedent retention', ret, 'c1'], ['1 Indian reinsurers', c1, 'c2'], ['2 FRBs, qualifying IIOs', c2, 'c3'], ['3 Other IIOs', c3, 'c4'], ['4 Cross-border', c4, 'c5']];
    bar.innerHTML = ''; leg.innerHTML = '';
    parts.forEach(([n, pct, c]) => {
      if (pct > 0) bar.append(el('i', { class: c, style: { width: pct + '%' }, title: n + ' ' + pct + '%' }));
      leg.append(el('div', {}, el('i', { class: c }), el('span', { text: n }), el('b', { text: pct + '%' }), el('em', { text: cr(prem * pct / 100) })));
    });
    cap.firstChild.textContent = `Sum insured ${S.si} crore, premium ${cr(prem)}. GIC Re gets 4% by law: ${cr(S.si * 0.04)} of sum insured and ${cr(prem * 0.04)} of premium. The cedent keeps ${ret}%. `
      + (c4 > 0 ? `Categories 1 to 3 took what they wanted, so ${c4}% reaches cross-border reinsurers.` : `The remaining ${100 - ob - ret}% is absorbed before category 4, so cross-border reinsurers get nothing.`);
  }
  root.append(el('div', { class: 'w-stage w-cmpri' },
    el('div', { class: 'kicker', text: 'Pick a market: same eight rows for each' }), el('div', { class: 'w-controls' }, seg), tbl,
    el('div', { class: 'kicker w-cmpri-h', text: 'Indian cession calculator: move the sliders' }),
    el('div', { class: 'w-cmpri-s' },
      slider('si', 'Sum insured (INR crore)', 50, 2000, 50, (v) => v + ' cr'),
      slider('rate', 'Premium rate (% of sum insured)', 0.1, 2, 0.1, (v) => v.toFixed(1) + '%'),
      slider('ret', 'Cedent retention', 0, 90, 2, (v) => v + '%'),
      slider('c1', 'Category 1 appetite', 0, 60, 5, (v) => v + '%'),
      slider('c2', 'Category 2 appetite', 0, 60, 5, (v) => v + '%'),
      slider('c3', 'Category 3 appetite', 0, 60, 5, (v) => v + '%')),
    bar, el('div', { class: 'tiny', style: { marginBottom: '4px' }, text: 'Share of the risk and premium ceded (INR crore):' }), leg,
    el('div', { class: 'tiny', style: { marginTop: '8px' }, text: 'Simplified: one proportional placement at one set of terms. In practice the cedent first obtains terms, then offers them category by category, and limits apply to cross-border reinsurers by rating. Rate and order as of December 2026.' })), cap);
  drawT(); calc(); cap.firstChild.textContent = NOTE[mk];
});
