/* Cardinality: booking, container and B/L drawn as linked boxes for five common cases. */
IA.widget('log-shipment-lifecycle-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-lgbi-style')) document.head.append(el('style', { id: 'w-lgbi-style', html: `
.w-lgbi-p { max-width: 520px; margin: 10px auto; }
.w-lgbi-p svg { display: block; width: 100%; height: auto; }
.w-lgbi-p text { font-family: var(--mono); font-size: 11.5px; fill: var(--text); text-anchor: middle; }
.w-lgbi-p text.l { fill: var(--text-3); text-anchor: start; font-size: 11px; }
` }));
  // bookings, containers, bills, links booking->container [b,c], links container->bill [c,d]
  const M = [
    ['Simple', ['BKG 1'], ['Box A', 'Box B', 'Box C'], ['B/L 1'], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]], 'One booking, three boxes, one bill. Easy, and the reason why so many first data models have only one table.'],
    ['Split B/L', ['BKG 1'], ['Box A', 'Box B', 'Box C'], ['B/L 1', 'B/L 2'], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 1]], 'The buyer has two customers, so the same booking gets two bills. Box C can be released while A and B still wait for their bill.'],
    ['Merge', ['BKG 1', 'BKG 2'], ['Box A', 'Box B', 'Box C'], ['B/L 1'], [[0, 0], [0, 1], [1, 2]], [[0, 0], [1, 0], [2, 0]], 'Two bookings on the same voyage are put on one bill. A search by B/L number must now find both bookings.'],
    ['Part load', ['BKG 1'], ['Box A', 'Box B'], ['B/L 1', 'B/L 2'], [[0, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], 'Box B holds goods for two bills. Weight and packages belong on the link between box and bill, and box B may leave only when both bills are released.'],
    ['Rolled box', ['BKG 1'], ['Box A · ship 1', 'Box B · ship 1', 'Box C · ship 2'], ['B/L 1', 'B/L 2'], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 1]], 'Box C missed the ship and sails a week later. It gets its own bill, because a bill states one vessel and one on-board date. The booking is now a partial shipment.'],
    ['LCL', ['Master BKG'], ['Box A'], ['House 1', 'House 2', 'House 3'], [[0, 0]], [[0, 0], [0, 1], [0, 2]], 'A consolidator puts three customers in one box. The ocean carrier sees one master bill; the three house bills exist one level below. If one customer has a customs problem, all three wait.']
  ];
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Cases' }), pic = el('div', { class: 'w-lgbi-p' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const W = 400, Y = [30, 100, 170];
  const xs = (n) => Array.from({ length: n }, (_, i) => W * (i + 0.5) / n);
  function show(k) {
    [...seg.children].forEach((b, i) => { b.classList.toggle('on', i === k); b.setAttribute('aria-pressed', String(i === k)); });
    const [name, B, C, D, bc, cd, txt] = M[k], X = [xs(B.length), xs(C.length), xs(D.length)];
    const g = svg('svg', { viewBox: `0 0 ${W} 206`, role: 'img', 'aria-label': name + ': ' + txt });
    const line = (x1, y1, x2, y2) => svg('line', { x1, y1, x2, y2, stroke: 'var(--text-3)', 'stroke-width': 1.5 });
    bc.forEach(([b, c]) => g.append(line(X[0][b], Y[0] + 14, X[1][c], Y[1] - 14)));
    cd.forEach(([c, d]) => g.append(line(X[1][c], Y[1] + 14, X[2][d], Y[2] - 14)));
    [B, C, D].forEach((row, r) => row.forEach((t, i) => {
      const w = Math.max(76, t.length * 7.2 + 14);
      g.append(svg('rect', { x: X[r][i] - w / 2, y: Y[r] - 14, width: w, height: 28, rx: 7, fill: r === 1 ? 'var(--accent-soft)' : 'var(--surface)', stroke: r === 2 ? 'var(--accent-2)' : 'var(--accent)', 'stroke-width': 1.4 }), svg('text', { x: X[r][i], y: Y[r] + 4, text: t }));
    }));
    pic.innerHTML = ''; pic.append(g); cap.firstChild.textContent = txt;
  }
  M.forEach((m, i) => seg.append(el('button', { text: m[0], onclick: () => show(i) })));
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Click a case. Top row: bookings. Middle: containers. Bottom: bills of lading.' }), seg, pic, cap);
  show(1);
});
