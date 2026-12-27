/* Beginner intro: click a party on a bill of lading to see its role and why it is screened. */
IA.widget('sanc-shipping-trade-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ssti-style')) document.head.append(el('style', { id: 'w-ssti-style', html: `
.w-ssti-bl { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 8px; display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 6px; }
.w-ssti-bl button { text-align: left; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); padding: 6px 8px; cursor: pointer; font-size: 12.5px; }
.w-ssti-bl button small { display: block; color: var(--text-3); font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; }
.w-ssti-bl button.on { border-color: var(--accent); background: var(--accent-soft); }
` }));
  const P = [
    ['Shipper', 'Nordholm Tools AB', 'Sends the goods; usually the exporter. Screened because a listed seller or a front company may be exporting.'],
    ['Consignee', 'TO ORDER', 'Entitled to receive the goods. “To order” means whoever holds the original bill. The real receiver is screened at release.'],
    ['Notify party', 'Selvik Import LLC', 'Told when the ship arrives. Often the real buyer or its agent, so it is screened like a consignee.'],
    ['Forwarder', 'Quayline Logistics', 'Arranges transport for the shipper and may issue its own house bill. The carrier may only see the forwarder, so contracts and customs data fill the gap.'],
    ['Carrier / vessel', 'MV Example · IMO 9074729', 'Carries the box. The vessel is screened by its permanent IMO number together with owner, operator and flag.'],
    ['Cargo', '2 machining centres · HS 8457.10', 'What is in the box, as declared. The HS code and description are checked against restricted and dual-use goods rules.']
  ];
  let i = 0;
  const bl = el('div', { class: 'w-ssti-bl', role: 'group', 'aria-label': 'Fields of a bill of lading' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  P.forEach(([r, v], j) => { const b = el('button', {}, el('small', { text: r }), v); b.addEventListener('click', () => { i = j; draw(); }); bl.append(b); });
  function draw() { [...bl.children].forEach((b, j) => b.classList.toggle('on', j === i)); cap.firstChild.textContent = P[i][2]; }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'A simplified bill of lading with invented names. Click a field.' }), bl, cap); draw();
});
