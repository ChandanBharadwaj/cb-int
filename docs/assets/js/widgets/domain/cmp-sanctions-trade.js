/* Regime switcher on identical rows + "same shipment, five regimes" scenario picker. */
IA.widget('cmp-sanctions-trade', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cst-style')) document.head.append(el('style', { id: 'w-cst-style', html: `
.w-cst-t { margin: 10px 0 0; display: grid; grid-template-columns: minmax(0, 132px) minmax(0, 1fr); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; font-size: 13px; }
.w-cst-t dt, .w-cst-t dd { margin: 0; padding: 7px 10px; border-top: 1px solid var(--border); min-width: 0; overflow-wrap: anywhere; }
.w-cst-t dt:first-of-type, .w-cst-t dd:first-of-type { border-top: 0; }
.w-cst-t dt { background: var(--surface-2); color: var(--text-3); font-size: 12px; }
.w-cst-t dd { background: var(--surface); }
.w-cst-sc { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 10px; }
.w-cst-sc button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 99px; padding: 5px 11px; font-size: 12.5px; cursor: pointer; text-align: left; }
.w-cst-sc button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-cst-ship { font-size: 12.5px; color: var(--text-3); margin-bottom: 8px; }
.w-cst-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.w-cst-c { border: 1px solid var(--border); border-left: 4px solid var(--text-3); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-size: 12.5px; min-width: 0; }
.w-cst-c h5 { margin: 0 0 3px; font-size: 13px; display: flex; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.w-cst-c .o { font-family: var(--mono); font-size: 11px; }
.w-cst-c.err { border-left-color: var(--err); } .w-cst-c.err .o { color: var(--err); }
.w-cst-c.ok { border-left-color: var(--ok); } .w-cst-c.ok .o { color: var(--ok); }
.w-cst-c.mid { border-left-color: var(--accent); } .w-cst-c.mid .o { color: var(--accent); }
.w-cst-c.sel { outline: 2px solid var(--accent); outline-offset: 1px; }
.w-cst-c p { margin: 0; }
@media (max-width: 480px) { .w-cst-t { grid-template-columns: minmax(0, 96px) minmax(0, 1fr); font-size: 12.5px; } }
` }));
  const ROWS = ['Issued by', 'Legal basis', 'Lists to load', 'Ownership rule', 'Enforced by', 'Penalty character', 'Reach', 'Engineer’s note'];
  const R = {
    US: ['OFAC (Treasury) for sanctions; BIS (Commerce) for export controls', 'IEEPA and other statutes, executive orders, regulations in 31 CFR chapter V; the EAR for exports', 'SDN list, sectoral (SSI) and other OFAC lists; the BIS Entity List for exports', '50% or more, aggregated across blocked owners. Control alone does not count', 'OFAC (civil), Department of Justice (criminal), BIS for export cases', 'Civil penalties on strict liability; criminal for wilful breaches; settlements are published with the reasoning', 'US persons anywhere, anything in the US, US dollars cleared by US banks, US-origin goods; secondary sanctions on foreigners', 'Blocked-property and rejected-transaction reports within 10 business days. Programmes differ from each other, so tag every list entry with its programme.'],
    EU: ['The Council of the EU, by unanimity of the member states', 'A Council decision plus a regulation under Article 215 TFEU, directly applicable in every member state', 'The EU consolidated list of financial sanctions; goods annexes in each regulation; dual-use list in Regulation (EU) 2021/821', '50% or more (more than 50% until July 2024), aggregated, or control. Guidance gives criteria for control', 'National competent authorities of each member state (for a Danish firm: Danish authorities)', 'Set nationally; a 2024 directive requires member states to make breaches criminal offences with minimum standards', 'EU territory, EU nationals anywhere, companies incorporated in the EU, business done in the EU', 'One law, 27 enforcers and licence desks. Store which authority issued a licence. The Blocking Statute can forbid complying with some US measures.'],
    UK: ['HM Government: designations by the Foreign, Commonwealth and Development Office', 'Sanctions and Anti-Money Laundering Act 2018 and regulations per regime', 'The UK Sanctions List, the only UK list since 28 January 2026', 'More than 50%, or control (directly or indirectly)', 'OFSI for financial sanctions, OTSI for trade sanctions (since October 2024), HMRC for export offences', 'Civil monetary penalties on strict liability since June 2022; criminal prosecution possible', 'UK territory and UK persons anywhere, including UK-incorporated companies and their branches', 'The list source and identifier changed in January 2026: a good test of whether your list feed is configuration.'],
    UN: ['The Security Council and its sanctions committees', 'Chapter VII of the UN Charter (Article 41); resolutions per regime', 'The UN Security Council Consolidated List (for example the ISIL and Al-Qaida, Taliban and DPRK regimes)', 'Funds “owned or controlled, directly or indirectly”; no percentage', 'No UN enforcement body. Member states implement and enforce; panels of experts report', 'None of its own. Consequences come through national law', 'Binds all member states, which bind their own persons and territory', 'The floor that every national regime contains. Small list, but entries often have thin identifying data, so matching is noisy.'],
    India: ['Central government: Ministry of Home Affairs (UAPA), Ministry of External Affairs (UN orders), DGFT (SCOMET)', 'UN (Security Council) Act 1947; UAPA 1967 s.35 and s.51A; WMD Act 2005 (s.12A since 2022); PMLA 2002; FEMA 1999; Foreign Trade Act 1992', 'UNSC lists as notified; UAPA First Schedule (organisations) and Fourth Schedule (individuals); the SCOMET list for goods', 'No published percentage. Orders follow the UN wording: funds held by or on behalf of, owned or controlled by, listed persons', 'Home ministry and state nodal officers (freezing); FIU-IND and the Directorate of Enforcement; RBI, SEBI and other regulators; DGFT and customs for trade', 'Criminal under UAPA and the WMD Act; monetary penalties on reporting entities under PMLA; civil penalties under FEMA; trade penalties and loss of IEC under the trade law', 'Persons and property in India and Indian citizens; no extraterritorial secondary sanctions', 'No autonomous country programmes. List updates reach firms as regulator circulars. Foreign lists are loaded because of exposure, not Indian law.']
  };
  // verdict per regime: [class, label, reason]
  const SC = [
    { n: 'Consignee on the UN 1267 list', ship: 'Machinery from Nhava Sheva to a Gulf port on a Danish carrier; freight paid in US dollars.',
      v: { US: ['err', 'BITES', 'UN-listed terrorists are also on the SDN list; the dollar payment adds direct US jurisdiction.'], EU: ['err', 'BITES', 'The EU implements the UN list by regulation; the Danish carrier is bound everywhere.'], UK: ['err', 'BITES', 'On the UK Sanctions List under the UK’s UN-based regimes; binds any UK person or UK leg.'], UN: ['err', 'BITES', 'The source of the listing. Every member state must freeze and deny funds and resources.'], India: ['err', 'BITES', 'UAPA section 51A: freeze, do not make resources available, inform the nodal officer.'] },
      cap: 'A UN listing is the one case where all five say no. This is the floor every screening system must cover, including one built only for Indian law.' },
    { n: 'Consignee on OFAC’s SDN list only', ship: 'Same shipment; the consignee is designated by the US alone.',
      v: { US: ['err', 'BITES', 'Blocked person. The dollar freight payment passes a US bank, which must block it. Non-US parties also face secondary-sanctions risk.'], EU: ['ok', 'NO LEGAL BAR', 'Not on the EU list. The Danish carrier may still decline as a matter of policy and banking reality.'], UK: ['ok', 'NO LEGAL BAR', 'Not on the UK list, unless a UK person is involved and separately listed.'], UN: ['ok', 'NO', 'Not a UN designation.'], India: ['ok', 'NO LEGAL BAR', 'Indian law does not give effect to OFAC designations. The Indian shipper’s bank will still feel it on the dollar leg.'] },
      cap: 'One regime bites, and it is enough: the payment cannot be made in dollars and most carriers and banks will not touch the deal. “Legal at home” and “doable” are different questions.' },
    { n: 'Consignee exactly 50% owned by a party listed by US, EU and UK', ship: 'Same shipment; the consignee itself is on no list.',
      v: { US: ['err', 'BITES', '50 Percent Rule: 50% or more counts, so the consignee is blocked without being named.'], EU: ['err', 'BITES', 'EU guidance has said 50% or more since July 2024, so exactly 50% is treated like the listed owner.'], UK: ['mid', 'DEPENDS', 'Exactly 50% is not “more than 50%”. Only caught if the listed owner controls it.'], UN: ['ok', 'NO', 'The owner is not UN-listed.'], India: ['ok', 'NO LEGAL BAR', 'The owner is not on a list India gives effect to.'] },
      cap: 'The same ownership fact gives three different answers. A name match would find nothing: this needs ownership data and a per-regime rule, as in the first puzzle.' },
    { n: 'Goods on India’s SCOMET list, no authorisation', ship: 'A controlled machine tool leaves India; parties and route are clean.',
      v: { US: ['mid', 'DEPENDS', 'Only if the item contains controlled US-origin content or technology, which brings US re-export rules.'], EU: ['mid', 'DEPENDS', 'The export is from India, not the EU. EU rules can matter if the goods transit the EU or an EU person brokers the deal.'], UK: ['ok', 'NO', 'No UK export, party or territory in the facts.'], UN: ['mid', 'INDIRECT', 'Resolution 1540 obliges states to have export controls; it does not act on the shipment itself.'], India: ['err', 'BITES', 'Export of a SCOMET item needs an authorisation from DGFT (or the specialised department). Customs can stop the shipping bill.'] },
      cap: 'Here only the exporting country bites directly. Export control follows the goods and their origin, not the names of the parties, and the tariff code alone does not reveal it.' },
    { n: 'Russian-origin crude to India above the price cap', ship: 'A tanker with an EU insurer and a UK-managed crew delivers crude to an Indian refinery; payment in a non-dollar currency.',
      v: { US: ['mid', 'DEPENDS', 'No dollars here, but if the seller is US-designated (as Rosneft and Lukoil have been since October 2025) there is secondary-sanctions risk for buyer and bank.'], EU: ['err', 'BITES', 'EU service providers may not insure or ship Russian crude sold above the cap. It bites on the insurer and any EU shipowner, not on the Indian buyer.'], UK: ['err', 'BITES', 'The same kind of services ban for UK persons, here the ship manager.'], UN: ['ok', 'NO', 'No UN measure on Russian oil.'], India: ['ok', 'NO LEGAL BAR', 'India has not prohibited the purchase. The refiner’s exposure is to foreign regimes through service providers and banks.'] },
      cap: 'Nobody in India breaks Indian law, yet the cargo cannot move without service providers who are bound elsewhere. This is secondary and service-provider exposure in one picture. Check current cap levels and designations before relying on details.' }
  ];
  const KEYS = Object.keys(R);
  let rk = 'India', si = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Regime' });
  KEYS.forEach((k) => { const b = el('button', { text: k }); b.addEventListener('click', () => { rk = k; draw(); }); seg.append(b); });
  const table = el('dl', { class: 'w-cst-t' });
  const scs = el('div', { class: 'w-cst-sc', role: 'group', 'aria-label': 'Scenario' });
  SC.forEach((s, j) => { const b = el('button', { text: s.n }); b.addEventListener('click', () => { si = j; draw(); }); scs.append(b); });
  const ship = el('div', { class: 'w-cst-ship' });
  const grid = el('div', { class: 'w-cst-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    [...seg.children].forEach((b) => b.classList.toggle('on', b.textContent === rk));
    [...scs.children].forEach((b, j) => { b.classList.toggle('on', j === si); b.setAttribute('aria-pressed', String(j === si)); });
    table.innerHTML = '';
    ROWS.forEach((r, i) => table.append(el('dt', { text: r }), el('dd', { text: R[rk][i] })));
    const s = SC[si];
    ship.textContent = 'Shipment: ' + s.ship;
    grid.innerHTML = '';
    KEYS.forEach((k) => { const [c, o, why] = s.v[k]; grid.append(el('div', { class: 'w-cst-c ' + c + (k === rk ? ' sel' : '') }, el('h5', {}, el('span', { text: k }), el('span', { class: 'o', text: o })), el('p', { text: why }))); });
    const n = KEYS.filter((k) => s.v[k][0] === 'err').length;
    cap.className = 'caption ' + (n ? 'err' : 'ok');
    cap.firstChild.textContent = `${n} of 5 regimes bite directly. ${s.cap}`;
  }
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'kicker', text: 'Pick a regime (same rows for each)' }), seg, table,
    el('div', { class: 'kicker', style: { marginTop: '14px' }, text: 'Same shipment, five regimes (pick a scenario)' }), scs, ship, grid, cap));
  draw();
});
