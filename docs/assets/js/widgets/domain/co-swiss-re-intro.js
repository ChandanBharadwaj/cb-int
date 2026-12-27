/* Beginner intro: the reinsurer's public year as a 12-month strip; step through the fixed dates. */
IA.widget('co-swiss-re-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-cosri-style')) document.head.append(el('style', { id: 'w-cosri-style', html: `
.w-cosri svg { display: block; width: 100%; height: auto; max-width: 620px; }
.w-cosri text { font-size: 10px; fill: var(--text-3); font-family: var(--mono); }
.w-cosri .m { fill: var(--surface-2); stroke: var(--border); }
.w-cosri .m.on { fill: var(--accent-soft); stroke: var(--accent); }
.w-cosri .d { fill: var(--text-3); } .w-cosri .d.on { fill: var(--accent); }
` }));
  const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  // [month index, short label, explanation]
  const E = [
    [0, 'renewal', '1 January: about half of the P&C Re treaty book renews. Prices and shares are agreed in the weeks before.'],
    [1, 'FY results', 'Late February: full-year results, the SST estimate as of 1 January and the January renewal figures are published.'],
    [3, 'renewal', '1 April: the Japanese and some other Asian treaties renew.'],
    [4, 'Q1', 'May: first-quarter results, with the April renewal figures.'],
    [5, 'renewal', '1 June and 1 July: Florida, Australia, Latin America and other mid-year treaties renew.'],
    [7, 'H1', 'August: half-year report, with the mid-year renewal figures. The Atlantic hurricane season is under way.'],
    [10, '9M', 'Early November: nine-month results. Most of the hurricane season is known by now.'],
    [11, 'targets', 'Early December: the investor update sets the financial targets for the next year.']
  ];
  let i = ctx.reduced ? E.length - 1 : 0;
  const s = svg('svg', { viewBox: '0 0 324 70', role: 'img', 'aria-label': 'Twelve months with the fixed reporting and renewal dates' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary', text: 'Next date ›' });
  function draw() {
    s.innerHTML = '';
    MON.forEach((m, k) => {
      const ev = E.findIndex((e) => e[0] === k), on = E[i][0] === k;
      s.append(svg('rect', { class: 'm' + (on ? ' on' : ''), x: 2 + k * 27, y: 18, width: 24, height: 24, rx: 5 }),
        svg('text', { x: 14 + k * 27, y: 34, 'text-anchor': 'middle', text: m }));
      if (ev >= 0) s.append(svg('circle', { class: 'd' + (on ? ' on' : ''), cx: 14 + k * 27, cy: 50, r: 3 }));
    });
    const x = Math.min(Math.max(14 + E[i][0] * 27, 28), 296);
    s.append(svg('text', { x, y: 11, 'text-anchor': 'middle', text: E[i][1] }), svg('text', { x: 2, y: 66, text: 'dots = fixed dates in the public year' }));
    cap.firstChild.textContent = E[i][2];
  }
  btn.addEventListener('click', () => { i = (i + 1) % E.length; draw(); });
  root.append(el('div', { class: 'w-cosri' }, s), el('div', { class: 'w-controls', style: { marginTop: '8px' } }, btn), cap); draw();
});
