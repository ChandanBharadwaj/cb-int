/* Beginner intro: take three Indian retail identifiers apart. Click a coloured segment to see what it encodes. */
IA.widget('cmp-retail-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpri-style')) document.head.append(el('style', { id: 'w-cmpri-style', html: `
.w-cmpri-code { display: flex; flex-wrap: wrap; gap: 4px; margin: 10px 0 6px; }
.w-cmpri-code button { font-family: var(--mono); font-size: 17px; letter-spacing: .08em; padding: 6px 9px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text); cursor: pointer; }
.w-cmpri-code button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-cmpri-us { font-size: 12.5px; color: var(--text-3); margin-top: 4px; }
` }));
  // [label, [[segment, meaning]...], US counterpart]
  const C = [
    ['GSTIN (seller)', [
      ['27', 'State code. 27 is Maharashtra, 29 Karnataka, 07 Delhi. A company has one GSTIN for each state it sells from.'],
      ['AAPFU0939F', 'The PAN of the business: its 10-character income-tax number. The same in every state.'],
      ['1', 'Entity number: the first registration of this PAN in this state.'],
      ['Z', 'A fixed letter Z by default.'],
      ['V', 'Check character, computed from the other fourteen.']],
      'US counterpart: a sales-tax permit number per state, in each state’s own format. There is no national equivalent.'],
    ['HSN (product)', [
      ['85', 'Chapter 85: electrical machinery and equipment.'],
      ['17', 'Heading 8517: telephone sets, including smartphones. The heading decides the GST rate: 18% for phones.'],
      ['13', 'Subheading 8517.13: smartphones. Larger businesses must print at least 6 digits on the invoice.'],
      ['00', 'National tariff digits, used at customs.']],
      'US counterpart: a product tax category chosen by the retailer or its tax software; customs uses the same Harmonised System through the HTS code.'],
    ['PIN code (address)', [
      ['5', 'Zone. 5 is the southern zone covering Karnataka, Andhra Pradesh and Telangana. A PIN never starts with 0.'],
      ['6', 'Sub-zone. 56 is Karnataka.'],
      ['0', 'Sorting district within the sub-zone. 560 is Bengaluru.'],
      ['001', 'The delivery post office. 560001 is Bengaluru GPO.']],
      'US counterpart: the 5-digit ZIP code. Six digits against five is the first validation that breaks when a US form is reused.']
  ];
  let ci = 0, si = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Identifier' });
  const code = el('div', { class: 'w-cmpri-code' });
  const us = el('div', { class: 'w-cmpri-us' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  C.forEach((c, j) => { const b = el('button', { text: c[0] }); b.addEventListener('click', () => { ci = j; si = 0; draw(); }); seg.append(b); });
  function draw() {
    [...seg.children].forEach((c, j) => { c.classList.toggle('on', j === ci); c.setAttribute('aria-pressed', String(j === ci)); });
    code.innerHTML = '';
    C[ci][1].forEach((s, j) => {
      const b = el('button', { text: s[0], class: j === si ? 'on' : '', 'aria-pressed': String(j === si) });
      b.addEventListener('click', () => { si = j; draw(); });
      code.append(b);
    });
    us.textContent = C[ci][2];
    cap.firstChild.textContent = `“${C[ci][1][si][0]}”: ${C[ci][1][si][1]}`;
  }
  root.append(el('div', { class: 'tiny', text: 'Pick an identifier, then click each part of the code to see what it encodes.' }), seg, code, us, cap);
  draw();
});
