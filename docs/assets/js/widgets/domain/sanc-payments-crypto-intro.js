/* Beginner intro: letter of credit in seven steps, with what is screened at each one. */
IA.widget('sanc-payments-crypto-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-spci-style')) document.head.append(el('style', { id: 'w-spci-style', html: `
.w-spci-svg { max-width: 460px; margin: 6px auto; display: block; width: 100%; height: auto; }
.w-spci-svg rect { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.5; } .w-spci-svg text { fill: var(--text); font-size: 12px; text-anchor: middle; }
.w-spci-svg g.on rect { stroke: var(--accent); stroke-width: 2.5; fill: var(--accent-soft); }
.w-spci-svg line { stroke: var(--accent); stroke-width: 2.5; } .w-spci-svg polygon { fill: var(--accent); }
` }));
  const N = { buyer: [70, 34, 'Buyer'], seller: [290, 34, 'Seller'], bb: [70, 134, 'Buyer’s bank'], sb: [290, 134, 'Seller’s bank'] };
  const S = [
    ['buyer', 'seller', 'Contract', 'They agree on goods, price and payment by letter of credit (LC).', 'Each side screens the other and checks the goods against control lists.'],
    ['buyer', 'bb', 'Application', 'The buyer asks its bank to issue the LC in favour of the seller.', 'The bank screens buyer, seller, goods, ports and countries.'],
    ['bb', 'sb', 'Issuance', 'The bank promises to pay against exact documents and sends the LC to the seller’s bank.', 'Both banks screen each other and all parties in the text.'],
    ['sb', 'seller', 'Advice', 'The seller’s bank passes the LC on. It may confirm it and add its own promise.', 'It is now exposed to the buyer’s bank and country as well.'],
    ['seller', 'sb', 'Presentation', 'The goods are shipped. The seller hands in invoice, bill of lading and certificates.', 'New facts: vessel, carrier, real route. Screen them now. Look for duplicates and odd prices.'],
    ['sb', 'bb', 'Examination', 'Each bank has at most five banking days to check whether the documents comply.', 'The banks check papers and not goods, so impossible voyages need extra data.'],
    ['bb', 'sb', 'Payment', 'The bank pays, and the buyer receives the documents that release the goods.', 'Screen once more: a list may have changed since issuance.']
  ];
  let i = 0;
  const host = el('div'), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('span', { class: 'n' }), el('div', { class: 't' }));
  const back = el('button', { class: 'btn', text: '‹ Back' }), next = el('button', { class: 'btn primary', text: 'Next ›' });
  back.addEventListener('click', () => { i = Math.max(0, i - 1); draw(); }); next.addEventListener('click', () => { i = (i + 1) % S.length; draw(); });
  function draw() {
    const [a, b, name, what, chk] = S[i], [ax, ay] = N[a], [bx, by] = N[b], h = ay === by;
    const x1 = h ? ax + Math.sign(bx - ax) * 56 : ax, x2 = h ? bx - Math.sign(bx - ax) * 64 : bx, y1 = h ? ay : ay + Math.sign(by - ay) * 19, y2 = h ? by : by - Math.sign(by - ay) * 27;
    const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    host.innerHTML = '';
    host.append(svg('svg', { class: 'w-spci-svg', viewBox: '0 0 360 168', role: 'img', 'aria-label': `${name}: ${N[a][2]} to ${N[b][2]}` },
      Object.entries(N).map(([k, [x, y, t]]) => svg('g', { class: k === a || k === b ? 'on' : '' }, svg('rect', { x: x - 55, y: y - 18, width: 110, height: 36, rx: 8 }), svg('text', { x, y: y + 4, text: t }))),
      svg('line', { x1, y1, x2, y2 }), svg('polygon', { points: '0,-6 9,0 0,6', transform: `translate(${x2} ${y2}) rotate(${ang})` }), svg('text', { x: h ? 180 : ax < 180 ? ax + 48 : ax - 48, y: h ? ay - 10 : 88, text: name })));
    cap.firstChild.textContent = `${i + 1}/${S.length}`; cap.lastChild.innerHTML = ''; cap.lastChild.append(what + ' ', el('b', { text: 'Check: ' }), chk);
    back.disabled = i === 0; next.textContent = i === S.length - 1 ? '↺ Start again' : 'Next ›';
  }
  root.append(el('div', { class: 'tiny', text: 'A letter of credit, step by step. Press Next and watch where new facts appear.' }), host, el('div', { class: 'w-controls' }, back, next), cap); draw();
});
