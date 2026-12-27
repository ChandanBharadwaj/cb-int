/* Business-unit explorer (public figures) + target-vs-reported bars per period. */
IA.widget('co-swiss-re', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cosr-style')) document.head.append(el('style', { id: 'w-cosr-style', html: `
.w-cosr-card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; margin-top: 10px; }
.w-cosr-card h5 { margin: 0 0 6px; font-size: 14px; }
.w-cosr-dl { display: grid; grid-template-columns: 96px 1fr; gap: 4px 10px; font-size: 13px; margin: 0; }
.w-cosr-dl dt { color: var(--text-3); } .w-cosr-dl dd { margin: 0; }
.w-cosr-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-top: 10px; }
.w-cosr-k div { border: 1px solid var(--border); border-radius: 10px; background: var(--surface); padding: 6px 8px; }
.w-cosr-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--accent); }
.w-cosr-k span { font-size: 11.5px; color: var(--text-3); }
.w-cosr-row { display: grid; grid-template-columns: 124px 1fr 62px; gap: 8px; align-items: center; margin: 8px 0; font-size: 12.5px; }
.w-cosr-bars { display: grid; gap: 3px; }
.w-cosr-bar { position: relative; height: 13px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
.w-cosr-bar i { display: block; height: 100%; background: var(--accent); transition: width .4s; }
.w-cosr-bar.t i { background: var(--text-3); }
.w-cosr-bar em { position: absolute; left: 6px; top: -1px; font-style: normal; font-family: var(--mono); font-size: 10.5px; line-height: 13px; color: var(--text); }
.w-cosr-st { font-size: 11.5px; font-weight: 600; text-align: right; }
.w-cosr-st.ok { color: var(--ok); } .w-cosr-st.no { color: var(--err); } .w-cosr-st.na { color: var(--text-3); }
.w-cosr-h { margin: 16px 0 6px; }
@media (max-width: 480px) { .w-cosr-row { grid-template-columns: 86px 1fr 50px; font-size: 11.5px; } .w-cosr-dl { grid-template-columns: 78px 1fr; } }
` }));
  const U = [
    { k: 'P&C Re', full: 'Property & Casualty Reinsurance', client: 'Insurers (cedents), usually through reinsurance brokers',
      sells: 'Property, casualty and specialty reinsurance',
      contract: 'Mostly one-year treaties plus single-risk facultative covers. Proportional (quota share, surplus) and non-proportional (per-risk and catastrophe excess of loss). Renewed on 1 January, 1 April and 1 June/1 July.',
      steer: 'Combined ratio',
      m: [['USD 2.8bn', 'net income FY2025'], ['79.4%', 'combined ratio FY2025'], ['USD 18.7bn', 'insurance revenue FY2025'], ['USD 2.2bn', 'net income 9M 2026'], ['77.3%', 'combined ratio 9M 2026']],
      say: 'P&C Re earns the largest share of group profit. Its result swings with large natural catastrophe claims against the yearly budget (USD 2.1bn for 2026).' },
    { k: 'L&H Re', full: 'Life & Health Reinsurance', client: 'Life and health insurers, pension funds',
      sells: 'Mortality, longevity, disability and medical risk transfer, plus underwriting tools',
      contract: 'Long-term treaties that run for decades on blocks of policies. Cash flows are projected with mortality, lapse and expense assumptions. Under IFRS 17 expected profit sits in the CSM and is released each year.',
      steer: 'Net income',
      m: [['USD 1.3bn', 'net income FY2025'], ['USD 17.0bn', 'CSM balance, end 2025'], ['USD 1.5bn', 'net income 9M 2026'], ['USD 1.7bn', 'target 2026 and 2027']],
      say: 'L&H Re missed its FY2025 target of about USD 1.6bn after a portfolio review, then reported USD 1.5bn for nine months of 2026.' },
    { k: 'Corporate Solutions', full: 'Corporate Solutions (commercial insurance)', client: 'Large and mid-sized companies, through commercial brokers',
      sells: 'Property, liability, engineering, marine, credit and parametric insurance',
      contract: 'Annual insurance policies, not reinsurance. International programmes combine a master policy with local policies in each country. The unit buys its own reinsurance.',
      steer: 'Combined ratio',
      m: [['USD 988m', 'net income FY2025'], ['86.5%', 'combined ratio FY2025'], ['USD 714m', 'net income 9M 2026'], ['86.4%', 'combined ratio 9M 2026']],
      say: 'Corporate Solutions is direct insurance. Its policyholders are companies, so local licensing and policy issuance rules apply.' },
    { k: 'Group', full: 'Swiss Re Group', client: 'Shareholders, FINMA, rating agencies',
      sells: 'The three units plus group items (financing, iptiQ in exit)',
      contract: 'Listed on SIX Swiss Exchange. Reports under IFRS since 1 January 2024. Capital measured by the Swiss Solvency Test, target range 200–250%.',
      steer: 'Net income, return on equity, SST ratio',
      m: [['USD 4.8bn', 'net income FY2025'], ['19.6%', 'return on equity FY2025'], ['USD 43.1bn', 'insurance revenue FY2025'], ['USD 4.2bn', 'net income 9M 2026'], ['259%', 'SST estimate, 1 Oct 2026']],
      say: 'The group total is lower than the sum of the three units because group items are negative.' }
  ];
  // [label, reported, target, unit, lowerIsBetter, scaleMax, status, statusClass]
  const P = {
    'FY2025': { note: 'FY2025 reported against the targets set in December 2024. Three of four met.', rows: [
      ['Group net income', 4.8, 4.4, 'bn', false, 6, 'met', 'ok'], ['P&C Re combined ratio', 79.4, 85, '%', true, 100, 'met', 'ok'],
      ['CorSo combined ratio', 86.5, 91, '%', true, 100, 'met', 'ok'], ['L&H Re net income', 1.3, 1.6, 'bn', false, 6, 'missed', 'no']] },
    '9M 2026': { note: 'Nine months of 2026 against full-year 2026 targets. Net income bars show nine months of a twelve-month target.', rows: [
      ['Group net income', 4.2, 4.5, 'bn', false, 6, '9 of 12 m', 'na'], ['P&C Re combined ratio', 77.3, 85, '%', true, 100, 'inside', 'ok'],
      ['CorSo combined ratio', 86.4, 91, '%', true, 100, 'inside', 'ok'], ['L&H Re net income', 1.5, 1.7, 'bn', false, 6, '9 of 12 m', 'na']] },
    '2027 targets': { note: 'Targets announced on 4 December 2026: earnings per share of USD 15 (more than USD 4.2bn net income), and a wider P&C Re combined ratio target because prices are falling. Nothing reported yet.', rows: [
      ['Group net income', null, 4.2, 'bn', false, 6, 'target', 'na'], ['P&C Re combined ratio', null, 87, '%', true, 100, 'target', 'na'],
      ['CorSo combined ratio', null, 91, '%', true, 100, 'target', 'na'], ['L&H Re net income', null, 1.7, 'bn', false, 6, 'target', 'na']] }
  };
  let u = 0, p = 'FY2025';
  const useg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Business unit' });
  const pseg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Period' });
  const card = el('div', { class: 'w-cosr-card' }), bars = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const mk = (seg, labels, cur, fn) => labels.forEach((l, i) => { const b = el('button', { text: l, class: i === cur ? 'on' : '' }); b.addEventListener('click', () => { [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); fn(i); }); seg.append(b); });
  mk(useg, U.map((x) => x.k), 0, (i) => { u = i; drawU(); });
  mk(pseg, Object.keys(P), 0, (i) => { p = Object.keys(P)[i]; drawP(); });
  const fmt = (v, unit) => unit === 'bn' ? 'USD ' + v.toFixed(1) + 'bn' : v.toFixed(1) + '%';
  function drawU() {
    const x = U[u];
    card.innerHTML = '';
    card.append(el('h5', { text: x.full }),
      el('dl', { class: 'w-cosr-dl' }, el('dt', { text: 'Clients' }), el('dd', { text: x.client }), el('dt', { text: 'Sells' }), el('dd', { text: x.sells }),
        el('dt', { text: 'Contracts' }), el('dd', { text: x.contract }), el('dt', { text: 'Steered on' }), el('dd', {}, el('b', { text: x.steer }))),
      el('div', { class: 'w-cosr-k' }, x.m.map(([v, l]) => el('div', {}, el('b', { text: v }), el('span', { text: l })))));
    cap.firstChild.textContent = x.say;
  }
  function drawP() {
    const d = P[p];
    bars.innerHTML = '';
    d.rows.forEach(([label, rep, tgt, unit, low, max, st, cls]) => {
      const tl = (low ? 'target below ' : 'target ') + fmt(tgt, unit);
      const bb = el('div', { class: 'w-cosr-bars' });
      if (rep !== null) bb.append(el('div', { class: 'w-cosr-bar' }, el('i', { style: { width: rep / max * 100 + '%' } }), el('em', { text: 'reported ' + fmt(rep, unit) })));
      bb.append(el('div', { class: 'w-cosr-bar t' }, el('i', { style: { width: tgt / max * 100 + '%' } }), el('em', { text: tl })));
      bars.append(el('div', { class: 'w-cosr-row' }, el('b', { text: label }), bb, el('span', { class: 'w-cosr-st ' + cls, text: st })));
    });
    cap.firstChild.textContent = d.note;
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Pick a business unit' }), el('div', { class: 'w-controls' }, useg), card,
    el('div', { class: 'kicker w-cosr-h', text: 'Target vs reported: pick a period' }), el('div', { class: 'w-controls' }, pseg), bars,
    el('div', { class: 'tiny', text: 'Sources: Swiss Re results press releases of 27 Feb 2026 and 5 Nov 2026, targets releases of Dec 2025 and Dec 2026. Figures go stale each quarter.' })), cap);
  drawP(); drawU();
});
