/* Segment explorer (FY2025 public figures) + timeline of public milestones. */
IA.widget('co-maersk', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmk-style')) document.head.append(el('style', { id: 'w-cmk-style', html: `
.w-cmk-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-top: 10px; }
.w-cmk-p { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface-2); font-size: 13px; min-width: 0; }
.w-cmk-p h5 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--text-3); }
.w-cmk-p p { margin: 0 0 6px; }
.w-cmk-p ul { margin: 0; padding-left: 18px; }
.w-cmk-p li { margin: 3px 0; }
.w-cmk-bar { display: grid; grid-template-columns: 92px 1fr 52px; gap: 8px; align-items: center; font-size: 12px; margin: 6px 0; }
.w-cmk-bar i { display: block; height: 12px; border-radius: 6px; background: var(--border); overflow: hidden; }
.w-cmk-bar i b { display: block; height: 100%; background: var(--accent); border-radius: 6px; transition: width .35s; }
.w-cmk-bar.m i b { background: var(--ok); }
.w-cmk-bar span:last-child { font-family: var(--mono); font-weight: 700; text-align: right; }
.w-cmk-src { font-size: 11px; color: var(--text-3); margin-top: 6px; }
.w-cmk-tl { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0 8px; }
.w-cmk-tl button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 99px; padding: 4px 10px; font-size: 12px; font-family: var(--mono); cursor: pointer; }
.w-cmk-tl button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 700; }
.w-cmk-ev { border-left: 4px solid var(--accent); padding: 6px 10px; background: var(--surface-2); border-radius: 0 10px 10px 0; font-size: 13px; }
.w-cmk-ev b { display: block; margin-bottom: 2px; }
@media (prefers-reduced-motion: reduce) { .w-cmk-bar i b { transition: none; } }
` }));
  // FY2025 rounded public figures, USD bn (segment totals before eliminations: revenue 55.4, EBIT 3.829).
  const SEG = [
    { n: 'Ocean', rev: 35.0, ebit: 1.4,
      what: 'Container shipping: sells slots on own and partner ships between ports. Revenue is volume times freight rate, so profit swings with the market.',
      checks: ['Booking party, shipper, consignee, notify party against sanctions lists', 'Every port in the route, including transshipment hubs', 'Own and partner vessels by IMO number', 'Declared commodity and HS code against restricted and dual-use indicators', 'Advance customs filings (US 24-hour rule, EU ICS2)'] },
    { n: 'Logistics & Services', rev: 15.1, ebit: 0.729,
      what: 'Everything around the sea leg: warehousing and fulfilment, customs services, trucking and rail, air freight, managed supply chains. Lower margin, steadier demand.',
      checks: ['Customer and supplier due diligence (KYC) before onboarding', 'Stock in a warehouse whose owner becomes listed: freeze and report', 'Customs brokerage: the firm files declarations for clients, so classification and licences matter', 'Air freight: security rules and export controls on top of sanctions', 'Subcontracted hauliers and agents screened as third parties'] },
    { n: 'Terminals', rev: 5.3, ebit: 1.7,
      what: 'APM Terminals loads and unloads ships and stores containers at ports, for Maersk and for competing carriers. Paid per move plus storage. High margin, long concessions.',
      checks: ['Vessels of any carrier calling at the terminal, by IMO number', 'Cargo of other carriers handled or stored on the quay', 'Joint-venture partners and port authorities as counterparties', 'Local law of each concession country, plus EU and US rules on the group', 'Gate and release systems must honour holds placed by carriers and customs'] }
  ];
  const TL = [
    ['1904', 'Founded in Svendborg', 'A.P. Møller and his father start a steamship company. The group later moves to Copenhagen.'],
    ['1999', 'Sea-Land', 'Buys the international container business of the US carrier Sea-Land. The Sealand name later lives on as a regional brand.'],
    ['2005', 'P&O Nedlloyd', 'Acquires the Anglo-Dutch carrier P&O Nedlloyd, then one of the largest lines.'],
    ['2016', 'Integrator strategy', 'Announces the focus on transport and logistics and the separation of the energy businesses.'],
    ['2017', 'Hamburg Süd, NotPetya, energy exit', 'Buys the German carrier Hamburg Süd. In June the NotPetya malware shuts down IT across the group. Maersk Tankers is sold to A.P. Møller Holding; the sale of Maersk Oil to Total is agreed (closed 2018). Maersk Drilling is demerged in 2019.'],
    ['2022', 'Russia exit, TradeLens ends', 'Suspends bookings to and from Russia and Belarus, sells its Global Ports stake. Announces with IBM that the TradeLens platform will be discontinued (offline by end of Q1 2023).'],
    ['2023', 'Red Sea, first methanol ship', 'The methanol-capable feeder Laura Mærsk enters service. From December, ships avoid the Red Sea and sail around the Cape of Good Hope.'],
    ['2024', 'Svitzer demerged', 'The towage business Svitzer is demerged and listed separately in Copenhagen in April.'],
    ['2025', '2M ends, Gemini starts', 'The alliance with MSC ends in January. The Gemini Cooperation with Hapag-Lloyd starts on 1 February with a reliability target above 90%.'],
    ['2026', 'Volatile year, staged Suez return', 'Ocean EBIT is negative in Q1 and USD 2.6bn in Q3. A first Gemini service returns to Suez in February, is suspended in March, and the return resumes in stages into January 2027.']
  ];
  const totR = SEG.reduce((a, s) => a + s.rev, 0), totE = SEG.reduce((a, s) => a + s.ebit, 0);
  let si = 0, ti = TL.length - 1;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Segment' });
  SEG.forEach((s, j) => { const b = el('button', { text: s.n }); b.addEventListener('click', () => { si = j; draw(); }); seg.append(b); });
  const grid = el('div', { class: 'w-cmk-g' });
  const tl = el('div', { class: 'w-cmk-tl', role: 'group', 'aria-label': 'Timeline of public milestones' });
  TL.forEach((t, j) => { const b = el('button', { text: t[0], 'aria-label': t[0] + ': ' + t[1] }); b.addEventListener('click', () => { ti = j; draw(); }); tl.append(b); });
  const ev = el('div', { class: 'w-cmk-ev', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const bar = (label, pct, text, cls) => el('div', { class: 'w-cmk-bar ' + (cls || '') }, el('span', { text: label }), el('i', {}, el('b', { style: { width: Math.min(100, pct) + '%' } })), el('span', { text }));
  function draw() {
    [...seg.children].forEach((b, j) => b.classList.toggle('on', j === si));
    [...tl.children].forEach((b, j) => b.classList.toggle('on', j === ti));
    const s = SEG[si];
    const rs = 100 * s.rev / totR, es = 100 * s.ebit / totE, m = 100 * s.ebit / s.rev;
    grid.innerHTML = '';
    grid.append(
      el('div', { class: 'w-cmk-p' }, el('h5', { text: 'What it does' }), el('p', { text: s.what }),
        bar('Revenue share', rs, rs.toFixed(1) + '%'), bar('EBIT share', es, es.toFixed(1) + '%'), bar('EBIT margin', m, m.toFixed(1) + '%', 'm'),
        el('div', { class: 'w-cmk-src', text: `FY2025, rounded: revenue USD ${s.rev.toFixed(1)}bn, EBIT USD ${s.ebit}bn. Shares are of the three segments together, before eliminations.` })),
      el('div', { class: 'w-cmk-p' }, el('h5', { text: 'Compliance checks that arise here' }), el('ul', {}, ...s.checks.map((c) => el('li', { text: c })))));
    ev.innerHTML = '';
    ev.append(el('b', { text: TL[ti][0] + ' · ' + TL[ti][1] }), el('span', { text: TL[ti][2] }));
    cap.firstChild.textContent = si === 0 ? `Ocean earns ${rs.toFixed(0)}% of segment revenue but only ${es.toFixed(0)}% of segment EBIT in FY2025: a ${m.toFixed(1)}% margin in a weak rate year. This is the cyclical part, and the part where most party, port, vessel and cargo screening happens.`
      : si === 1 ? `Logistics & Services: ${rs.toFixed(0)}% of revenue at a ${m.toFixed(1)}% margin. Here the firm knows its customer better than a carrier knows a shipper, so due diligence on customers and suppliers matters more than per-shipment name matching.`
      : `Terminals: only ${rs.toFixed(0)}% of revenue but ${es.toFixed(0)}% of segment EBIT, a ${m.toFixed(1)}% margin. A terminal serves every carrier's ships, so vessel screening and honouring other parties' holds are the main compliance topics.`;
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Pick a segment' }), seg, grid,
    el('div', { class: 'kicker', style: { marginTop: '14px' }, text: 'Public milestones (click a year)' }), tl, ev, cap));
  draw();
});
