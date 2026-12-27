/* Market switcher (US / India / EU, same ten rows) + revenue-per-GB comparison from company-reported ARPU and data use. */
IA.widget('cmp-telecom', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpt-style')) document.head.append(el('style', { id: 'w-cmpt-style', html: `
.w-cmpt-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.w-cmpt-pick .seg button { padding: 3px 9px; font-size: 12px; }
.w-cmpt-pick .tiny { margin-bottom: 3px; }
.w-cmpt-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid var(--border); padding: 7px 0; font-size: 13px; }
.w-cmpt-row h6 { grid-column: 1 / -1; margin: 0; font-size: 11.5px; text-transform: uppercase; letter-spacing: .06em; color: var(--text-3); }
.w-cmpt-row div { min-width: 0; overflow-wrap: anywhere; }
.w-cmpt-eco { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; margin-top: 14px; }
.w-cmpt-eco h5 { margin: 0 0 6px; font-size: 14px; }
.w-cmpt-b { display: grid; grid-template-columns: 92px 1fr 78px; gap: 8px; align-items: center; font-size: 12.5px; margin: 5px 0; }
.w-cmpt-bar { height: 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
.w-cmpt-bar i { display: block; height: 100%; background: var(--accent); transition: width .3s; }
.w-cmpt-bar i.us { background: var(--text-3); }
.w-cmpt-b span:last-child { font-family: var(--mono); text-align: right; }
.w-cmpt-eco label { display: block; font-size: 12.5px; margin: 8px 0 2px; }
.w-cmpt-eco input[type=range] { width: 100%; }
@media (max-width: 480px) { .w-cmpt-row { font-size: 12px; } .w-cmpt-b { grid-template-columns: 74px 1fr 70px; font-size: 12px; } }
` }));
  const M = ['US', 'India', 'EU'];
  // rows: [dimension, [US, IN, EU]]
  const R = [
    ['Regulator', ['FCC (spectrum, licences, consumer rules); FTC; state utility commissions and attorneys general', 'DoT licenses, assigns spectrum, enforces; TRAI regulates tariffs and quality and recommends; TDSAT hears appeals', 'National regulator per member state under the European Electronic Communications Code; BEREC coordinates']],
    ['Licence unit', ['Spectrum licences by geographic area, different per auction; service sold nationwide', '22 licence service areas (circles); authorisation, spectrum and numbering per circle', 'One national licence area per member state']],
    ['Main operators', ['Verizon, AT&T, T-Mobile; cable MVNOs Comcast and Charter on Verizon’s network', 'Jio 39.3%, Airtel 38.0%, Vi 15.3%, BSNL 7.3% of mobile connections (TRAI, 31 Oct 2026)', 'Three or four per country; groups include Deutsche Telekom, Vodafone, Orange, Telefónica']],
    ['How people pay', ['Mostly postpaid: monthly bill per account, several lines, financed phones', 'About 90% prepaid: packs valid 28, 56, 84 or 365 days', 'Mixed, and different in each country']],
    ['Revenue per user per month', ['AT&T postpaid phone ARPU USD 58.90; T-Mobile USD 155.73 per account (Q3 2026)', 'Airtel ₹271, Jio ₹218.8, Vi ₹198 (quarter to 30 Sep 2026)', 'Between the two and varying by country; check each operator’s report']],
    ['Identity before activation', ['No SIM registration law; credit check for postpaid; prepaid can be anonymous', 'Mandatory KYC (Aadhaar e-KYC or digital KYC); at most 9 connections per person, 6 in three circles', 'Set nationally: ID required for prepaid in e.g. Germany, Italy, Spain; not in some others']],
    ['Number portability', ['Port request with account number and transfer PIN; mobile ports usually within hours', 'Porting code (UPC) by SMS to 1900; about 3 working days in a circle, 5 across; no code for 7 days after a SIM swap', 'Right to port within one working day of the agreed date (EU code)']],
    ['Business SMS and spam', ['10DLC brand and campaign registration (industry-run); STIR/SHAKEN for voice; consent under the TCPA', 'TCCCPR 2018: sender, header and template registered on DLT; each message scrubbed; DND preferences', 'Consent under ePrivacy rules; no common registration scheme']],
    ['Tax on service', ['No VAT; federal, state and local charges added on the bill, varying by address', 'GST 18%, included in the prepaid price', 'VAT at the national standard rate, included in consumer prices']],
    ['Privacy law', ['CPNI (Communications Act s. 222, FCC rules) plus state privacy laws', 'DPDP Act 2023 and Rules 2025, phasing in to about May 2027; licence conditions', 'GDPR plus the ePrivacy Directive for traffic and location data']]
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
    R.forEach(([dim, v]) => table.append(el('div', { class: 'w-cmpt-row' }, el('h6', { text: dim }), el('div', { text: v[a] }), el('div', { text: v[b] }))));
    cap.firstChild.textContent = a === b ? 'Pick two different markets to compare.'
      : `${M[a]} on the left, ${M[b]} on the right, same ten rows. Rows 2, 4 and 6 change the data model (circle, pay type, KYC gate); the rest change reference data your code must look up by market and date.`;
  }
  // ---- revenue per GB ----
  const FX = 88; // illustrative rupees per US dollar, not a quoted rate
  const OPS = [['Jio', 218.8, 44.2], ['Airtel', 271, 36.5]]; // [name, ARPU INR, GB per customer per month], quarter to 30 Sep 2026
  const US_ARPU = 58.90; // AT&T postpaid phone ARPU, Q3 2026, USD
  let gb = 25;
  const bars = el('div');
  const range = el('input', { type: 'range', min: '5', max: '60', step: '1', value: String(gb), 'aria-label': 'Assumed US data use in GB per month' });
  const lbl = el('label');
  const ecap = el('div', { class: 'tiny', 'aria-live': 'polite' });
  function eco() {
    const us = US_ARPU * FX / gb;
    const rows = OPS.map((o) => [o[0], o[1] / o[2], false]).concat([['AT&T line', us, true]]);
    const max = Math.max(...rows.map((r) => r[1]));
    bars.innerHTML = '';
    rows.forEach((r) => bars.append(el('div', { class: 'w-cmpt-b' }, el('span', { text: r[0] }), el('div', { class: 'w-cmpt-bar' }, el('i', { class: r[2] ? 'us' : '', style: { width: Math.max(1.5, r[1] / max * 100) + '%' } })), el('span', { text: '₹' + r[1].toFixed(2) + '/GB' }))));
    lbl.firstChild.textContent = 'Assumed US data use: ' + gb + ' GB per line per month ';
    ecap.textContent = `Jio: ₹218.8 / 44.2 GB = ₹4.95 per GB. Airtel: ₹271 / 36.5 GB = ₹7.42. AT&T: USD 58.90 × ₹${FX} = ₹5,183 a month; at your assumed ${gb} GB that is ₹${us.toFixed(0)} per GB, about ${(us / (271 / 36.5)).toFixed(0)} times Airtel. Whatever you assume, the gap stays large: an Indian operator must serve each customer for a few dollars a month, which is why it is prepaid, self-service and built for very high volume.`;
  }
  lbl.append(document.createTextNode(''), range);
  range.addEventListener('input', () => { gb = +range.value; eco(); });
  const ecoBox = el('div', { class: 'w-cmpt-eco' }, el('h5', { text: 'Revenue per GB: why the economics differ' }),
    el('div', { class: 'tiny', text: 'Indian figures are company-reported for the quarter to 30 September 2026. The US data-use figure is not published on a comparable basis: move the slider to set your own assumption. ₹88 per dollar is illustrative.' }),
    bars, lbl, ecap);
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-cmpt-pick' }, el('div', {}, el('div', { class: 'tiny', text: 'Left column' }), segA), el('div', {}, el('div', { class: 'tiny', text: 'Right column' }), segB)),
    table, ecoBox), cap);
  render(); eco();
});
