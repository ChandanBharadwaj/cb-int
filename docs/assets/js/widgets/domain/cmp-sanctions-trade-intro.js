/* Beginner intro: pick a market -> the identifiers, tariff code length and filing system an engineer meets there. */
IA.widget('cmp-sanctions-trade-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-csti-style')) document.head.append(el('style', { id: 'w-csti-style', html: `
.w-csti-card { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface-2); font-size: 13px; margin-top: 10px; }
.w-csti-card dl { margin: 0; display: grid; grid-template-columns: minmax(0, 104px) minmax(0, 1fr); gap: 4px 10px; }
.w-csti-card dt { color: var(--text-3); font-size: 12px; }
.w-csti-card dd { margin: 0; overflow-wrap: anywhere; }
.w-csti-code { font-family: var(--mono); font-size: 14px; margin-top: 8px; letter-spacing: .04em; overflow-wrap: anywhere; }
.w-csti-code b { color: var(--accent); }
.w-csti-code span { color: var(--text-3); }
` }));
  const M = {
    India: ['IEC from DGFT: 10 characters, the same as the firm’s PAN', 'GSTIN, 15 characters, contains the PAN', 'ITC-HS', '10', 'ICEGATE (CBIC): bill of entry, shipping bill', 'Arrival manifest before leaving the last foreign port (SCMTR, in transition)', 'UN lists and UAPA schedules; SCOMET for goods'],
    EU: ['EORI number, issued by a member state', 'VAT number per member state', 'CN 8 digits, TARIC 10', '1000', 'National customs systems under the Union Customs Code', 'Entry summary declaration under ICS2, before loading for deep-sea containers', 'EU consolidated list; dual-use Annex I'],
    US: ['Importer of record number, usually the tax EIN', 'EIN', 'HTS (imports), Schedule B (exports)', '0025', 'ACE (Customs and Border Protection)', 'Manifest 24 hours before loading abroad, plus the importer security filing', 'OFAC lists; BIS Entity List; ECCN for goods']
  };
  let m = 'India';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Market' });
  Object.keys(M).forEach((k) => { const b = el('button', { text: k }); b.addEventListener('click', () => { m = k; draw(); }); seg.append(b); });
  const card = el('div', { class: 'w-csti-card', 'aria-live': 'polite' });
  function draw() {
    [...seg.children].forEach((b) => b.classList.toggle('on', b.textContent === m));
    const [trader, tax, tariff, nat, sys, adv, lists] = M[m];
    card.innerHTML = '';
    card.append(el('dl', {},
      el('dt', { text: 'Trader ID' }), el('dd', { text: trader }), el('dt', { text: 'Tax ID' }), el('dd', { text: tax }),
      el('dt', { text: 'Tariff code' }), el('dd', { text: tariff }), el('dt', { text: 'Customs system' }), el('dd', { text: sys }),
      el('dt', { text: 'Advance filing' }), el('dd', { text: adv }), el('dt', { text: 'Lists by home law' }), el('dd', { text: lists })),
      el('div', { class: 'w-csti-code' }, el('b', { text: '8457.10' }), el('span', { text: '.' + nat.replace(/(\d\d)(?=\d)/g, '$1.') })),
      el('div', { class: 'tiny', text: `A machining centre in the ${m} tariff: the highlighted 6 digits are the worldwide HS subheading; the ${nat.length} grey digits are national (illustrative values).` }));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a market to see what a trader, a tariff code and a filing look like there.' }), seg, card); draw();
});
