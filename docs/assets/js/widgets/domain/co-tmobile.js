/* T-Mobile US business explorer (latest public metric per line) + milestone timeline 2001-2026. Public figures only. */
IA.widget('co-tmobile', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ctmo-style')) document.head.append(el('style', { id: 'w-ctmo-style', html: `
.w-ctmo-tabs { margin-bottom: 10px; }
.w-ctmo-biz { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 6px; margin-bottom: 10px; }
.w-ctmo-biz button { text-align: left; border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 10px; padding: 7px 9px; font-size: 12.5px; cursor: pointer; }
.w-ctmo-biz button b { display: block; font-size: 13px; }
.w-ctmo-biz button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-ctmo-biz button.on b { color: var(--accent); }
.w-ctmo-card { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; font-size: 13.5px; }
.w-ctmo-card h5 { margin: 0 0 6px; font-size: 14px; }
.w-ctmo-card p { margin: 5px 0; }
.w-ctmo-kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 6px; margin: 6px 0; }
.w-ctmo-kpi div { border: 1px solid var(--border); border-radius: 8px; background: var(--surface); padding: 6px 8px; min-width: 0; }
.w-ctmo-kpi b { display: block; font-family: var(--mono); font-size: 15px; color: var(--accent); overflow-wrap: anywhere; }
.w-ctmo-kpi span { font-size: 11.5px; color: var(--text-3); }
.w-ctmo-split { display: flex; height: 16px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin: 8px 0 2px; background: var(--surface); }
.w-ctmo-split i { display: block; height: 100%; background: var(--text-3); opacity: .35; transition: opacity .3s; }
.w-ctmo-split i.hi { background: var(--accent); opacity: 1; }
.w-ctmo-tl { display: grid; gap: 6px; }
.w-ctmo-tl button { display: grid; grid-template-columns: 96px 1fr; gap: 8px; text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--border); background: var(--surface); color: var(--text); border-radius: 8px; padding: 6px 9px; font-size: 13px; cursor: pointer; }
.w-ctmo-tl button span { font-family: var(--mono); font-size: 12px; color: var(--text-3); }
.w-ctmo-tl button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-ctmo-tl button.deal { border-left-color: var(--accent); }
.w-ctmo-tl button.net { border-left-color: var(--ok); }
.w-ctmo-tl button.reg { border-left-color: var(--err); }
@media (max-width: 480px) { .w-ctmo-tl button { grid-template-columns: 80px 1fr; font-size: 12.5px; } }
` }));
  const SERVICE = 71.3, POSTPAID = 57.9;
  // [short, name, hiSegment(0 postpaid,1 rest,-1 none), kpis [[value,label]...], sells, earns, concepts(html)]
  const B = [
    ['Postpaid', 'Postpaid: T-Mobile', 0,
      [['USD 57.9bn', 'postpaid service revenue, FY2025'], ['35.0m', 'postpaid accounts, 30 Sep 2026'], ['USD 155.73', 'ARPA per month, Q3 2026'], ['1.09%', 'account churn per month, Q3 2026']],
      'Monthly plans after a credit check, usually several lines on one account, with phones financed over 24 months. Current plan family: Experience (launched April 2025); older Go5G and Magenta plans remain in the base.',
      'Plan charges per account each month. Protected by low churn; grown by adding lines, home internet and higher plan tiers to the same account.',
      'Account and line hierarchy, credit class, instalment plans, bill cycles and proration, promotions paid as bill credits. See <a href="tel-usage-rating-billing.html">billing</a>, <a href="tel-devices-credit-fraud.html">devices and credit</a>.'],
    ['Prepaid', 'Prepaid: Metro, Mint, Ultra', 1,
      [['3 brands', 'Metro by T-Mobile, Mint Mobile, Ultra Mobile'], ['1 May 2024', 'Mint and Ultra acquisition closed'], ['USD 13.4bn', 'prepaid + wholesale and other, FY2025']],
      'Service paid in advance with no credit check. Metro sells through its own branded dealer stores; Mint sells online in multi-month bundles; Ultra focuses on international calling.',
      'Lower revenue per user than postpaid, but no bad debt and low service cost. Churn is higher, so distribution cost matters.',
      'Balance and validity, top-up, real-time charging, dealer commissions and chargebacks. See <a href="tel-how-telecom-works.html">postpaid vs prepaid</a>, <a href="ret-pricing-promotions.html">commissions</a>.'],
    ['Broadband', 'Broadband: 5G Home Internet and Fiber', 0,
      [['8.5m', '5G broadband customers, 31 Dec 2025'], ['1.9m', '5G broadband net adds, FY2025'], ['2 + 2', 'fibre ventures closed (Lumos, Metronet) + announced Apr 2026']],
      'Home and small-business internet over the mobile network (fixed wireless access), sold only where the network has spare capacity, plus fibre through joint ventures with infrastructure investors.',
      'A monthly charge on a postpaid account, so it shows up in postpaid accounts and ARPA. Company targets published in 2026: 15 million 5G broadband and 3 to 4 million fibre customers by 2030.',
      'Address qualification against sector capacity, gateway devices as serialised stock, service at a fixed location. See <a href="tel-network-for-engineers.html">fixed wireless</a>, <a href="ret-inventory-supply-chain.html">serialised inventory</a>.'],
    ['Business', 'T-Mobile for Business', 0,
      [['Not split out', 'business revenue is inside postpaid'], ['Thousands', 'of lines on a single enterprise or government account']],
      'Mobile lines, fixed wireless, IoT connectivity and private-network or network-slice products for companies and the public sector.',
      'The same postpaid service revenue, sold through account teams and contracts instead of stores. The company does not publish a separate business revenue line.',
      'Account hierarchies with cost centres, contract pricing, bulk activation, consolidated invoicing, IoT SIM lifecycle. See <a href="tel-subscriber-lifecycle.html">lifecycle and identifiers</a>, <a href="tel-bss-oss.html">BSS and OSS</a>.'],
    ['Wholesale & ads', 'Wholesale, advertising and other', 1,
      [['USD 13.4bn', 'prepaid + wholesale and other, FY2025'], ['Feb–Mar 2025', 'Vistar Media and Blis acquired'], ['23 Jul 2025', 'T-Satellite commercial launch']],
      'Network capacity sold to MVNOs and other partners; an advertising business (T-Ads) extended in 2025 with Vistar Media (digital out-of-home) and Blis; satellite messaging sold to other carriers’ customers.',
      'Per-subscriber or per-usage wholesale charges settled between companies; advertising fees. Small next to postpaid, and volatile when a large MVNO partner moves.',
      'Partner settlement and wholesale rating, usage reconciliation between two companies’ records, consent for data use. See <a href="tel-usage-rating-billing.html">mediation and settlement</a>.']
  ];
  // [date, title, class, text]
  const T = [
    ['31 May 2001', 'Deutsche Telekom buys VoiceStream', 'deal', 'Deutsche Telekom completed its purchase of VoiceStream Wireless; the business was renamed T-Mobile USA in 2002.'],
    ['Dec 2011', 'AT&T takeover abandoned', 'reg', 'AT&T dropped its 2011 bid for T-Mobile USA after antitrust opposition. The break-up package included cash and spectrum, which funded the company’s next phase.'],
    ['Mar 2013', 'Un-carrier begins', 'net', 'Annual service contracts removed and phone prices separated from plan prices. Later moves removed overages and roaming fees and, from 2017, put taxes and fees inside the advertised price.'],
    ['1 May 2013', 'MetroPCS merger', 'deal', 'The combination with MetroPCS made T-Mobile US a listed company and added the prepaid brand now called Metro by T-Mobile.'],
    ['1 Apr 2020', 'Sprint merger closes', 'deal', 'Announced 29 April 2018. Cleared with conditions: Sprint’s prepaid business (Boost Mobile) sold to DISH on 1 July 2020, plus network access for DISH for seven years.'],
    ['Aug 2020', 'Nationwide standalone 5G', 'net', 'The company launched a nationwide standalone 5G network and began deploying Sprint’s 2.5 GHz spectrum as mid-band 5G. Sprint’s legacy networks were retired during 2022.'],
    ['Aug 2021', 'Data breach', 'reg', 'A breach affecting about 76.6 million people. Class action settled for USD 350m in 2022 with a further USD 150m committed to security. A January 2023 API incident affected about 37 million accounts.'],
    ['1 May 2024', 'Mint and Ultra Mobile', 'deal', 'Acquisition of Ka’ena Corporation (Mint Mobile, Ultra Mobile) closed, adding online prepaid brands.'],
    ['Aug–Sep 2024', 'CFIUS and FCC actions', 'reg', 'CFIUS disclosed a USD 60m penalty (14 August) under the Sprint national security agreement. FCC consent decree of USD 31.5m (30 September) covering the 2021 to 2023 incidents.'],
    ['2025', 'Fibre, UScellular, satellite', 'deal', 'Vistar Media (3 February) and Blis (3 March); Lumos fibre venture with EQT (1 April); Metronet with KKR (24 July); T-Satellite launch (23 July); UScellular wireless operations (1 August).'],
    ['1 Nov 2025', 'New chief executive', 'net', 'Srini Gopalan succeeded Mike Sievert, who became vice chairman.'],
    ['2026', 'Accounts, not phone lines', 'net', 'From Q1 2026 the company reports postpaid accounts and ARPA instead of phone net additions. Two more fibre ventures announced 28 April; 800 MHz spectrum sold to Grain in August; Q3 2026: 35.0m postpaid accounts.']
  ];
  let mode = 0, bi = 0, ti = 0;
  const tabs = el('div', { class: 'seg w-ctmo-tabs', role: 'group', 'aria-label': 'View' });
  const body = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  ['Business lines', 'Timeline 2001–2026'].forEach((l, i) => { const b = el('button', { text: l, class: i === 0 ? 'on' : '' }); b.addEventListener('click', () => { mode = i; [...tabs.children].forEach((c, j) => c.classList.toggle('on', j === i)); render(); }); tabs.append(b); });
  function render() {
    body.innerHTML = '';
    if (mode === 0) {
      const grid = el('div', { class: 'w-ctmo-biz', role: 'group', 'aria-label': 'Business lines' });
      B.forEach((d, i) => { const b = el('button', { class: i === bi ? 'on' : '', 'aria-pressed': String(i === bi) }, el('b', { text: d[0] })); b.addEventListener('click', () => { bi = i; render(); }); grid.append(b); });
      const d = B[bi];
      const kpi = el('div', { class: 'w-ctmo-kpi' });
      d[3].forEach((k) => kpi.append(el('div', {}, el('b', { text: k[0] }), el('span', { text: k[1] }))));
      const pw = POSTPAID / SERVICE * 100;
      const split = el('div', { class: 'w-ctmo-split', role: 'img', 'aria-label': 'Share of FY2025 service revenue' },
        el('i', { class: d[2] === 0 ? 'hi' : '', style: { width: pw + '%' } }), el('i', { class: d[2] === 1 ? 'hi' : '', style: { width: (100 - pw) + '%' } }));
      const card = el('div', { class: 'w-ctmo-card' }, el('h5', { text: d[1] }), kpi, split,
        el('div', { class: 'tiny', text: 'Bar: FY2025 service revenue of USD 71.3bn. Left = postpaid 57.9 (81.2%); right = prepaid + wholesale and other 13.4 (18.8%). The highlighted part is where this line is reported.' }),
        el('p', { html: '<b>What it sells:</b> ' + d[4] }), el('p', { html: '<b>How it earns:</b> ' + d[5] }), el('p', { html: '<b>Systems concepts:</b> ' + d[6] }));
      body.append(el('div', { class: 'kicker', text: 'Click a business line' }), grid, card);
      cap.firstChild.textContent = d[2] === 0
        ? `${d[0]} is counted inside postpaid service revenue, which was USD 57.9bn of USD 71.3bn in FY2025 (81.2%). Home internet and business lines sit on postpaid accounts, which is one reason the company now reports accounts and ARPA rather than phone lines.`
        : `${d[0]} is reported outside postpaid. Prepaid plus wholesale and other came to USD 13.4bn in FY2025 (71.3 − 57.9), 18.8% of service revenue. The split between the two was not in the extracts used for this page.`;
    } else {
      const tl = el('div', { class: 'w-ctmo-tl', role: 'group', 'aria-label': 'Milestones' });
      T.forEach((t, i) => { const b = el('button', { class: t[2] + (i === ti ? ' on' : ''), 'aria-pressed': String(i === ti) }, el('span', { text: t[0] }), el('b', { text: t[1] })); b.addEventListener('click', () => { ti = i; render(); }); tl.append(b); });
      body.append(el('div', { class: 'kicker', text: 'Click a milestone (accent edge = deal, green = network or strategy, red = regulatory)' }), tl);
      cap.firstChild.textContent = T[ti][0] + ': ' + T[ti][3];
    }
  }
  root.append(el('div', { class: 'w-stage' }, tabs, body), cap);
  render();
});
