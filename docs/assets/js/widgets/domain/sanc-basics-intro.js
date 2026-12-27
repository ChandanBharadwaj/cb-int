/* Beginner intro: click a sanction type to see what it bans and a shipping example. */
IA.widget('sanc-basics-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sbi-style')) document.head.append(el('style', { id: 'w-sbi-style', html: `
.w-sbi-card { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface-2); font-size: 13.5px; margin-top: 10px; }
.w-sbi-card b.h { display: block; color: var(--accent); margin-bottom: 4px; }
.w-sbi-card dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; }
.w-sbi-card dt { color: var(--text-3); font-size: 12px; }
.w-sbi-card dd { margin: 0; }
` }));
  const K = [
    ['List-based', 'Named persons, companies, vessels', 'All dealings with the target; its assets are frozen', 'The consignee on a booking is on the SDN list: no carriage, cargo held', 'OFAC SDN list, EU consolidated list, UK Sanctions List'],
    ['Embargo', 'A whole country or region', 'Almost all trade and services with that place', 'A booking with a port of discharge in an embargoed region is refused', 'US programmes on Cuba, Iran, North Korea'],
    ['Sectoral', 'Named firms in a sector, for some dealings only', 'For example new long-term debt or equity of the firm', 'Carrying the firm’s ordinary cargo can be fine; lending to it is not', 'OFAC SSI list'],
    ['Trade restriction', 'Goods and technology', 'Export, import or transport of listed goods to or from a place', 'Machine tools with a controlled HS code booked to a restricted destination', 'EU and US export and import bans, dual-use controls'],
    ['Services ban', 'A service, under a condition', 'Shipping, insuring or financing a cargo unless a condition is met', 'Carrying seaborne Russian oil sold above the price cap', 'G7 oil price cap']
  ];
  let i = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Sanction type' });
  const card = el('div', { class: 'w-sbi-card', 'aria-live': 'polite' });
  K.forEach(([n], j) => { const b = el('button', { text: n }); b.addEventListener('click', () => { i = j; draw(); }); seg.append(b); });
  function draw() {
    [...seg.children].forEach((b, j) => b.classList.toggle('on', j === i));
    const [n, tgt, ban, ex, where] = K[i];
    card.innerHTML = '';
    card.append(el('b', { class: 'h', text: n }), el('dl', {}, el('dt', { text: 'Target' }), el('dd', { text: tgt }), el('dt', { text: 'Bans' }), el('dd', { text: ban }), el('dt', { text: 'Shipping example' }), el('dd', { text: ex }), el('dt', { text: 'Seen in' }), el('dd', { text: where })));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a type of sanction to see what it targets and what it bans.' }), seg, card); draw();
});
