/* Beginner intro: spectrum bands, the coverage versus capacity trade-off. */
IA.widget('tel-network-for-engineers-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-tnwi-style')) document.head.append(el('style', { id: 'w-tnwi-style', html: `
.w-tnwi-svg { max-width: 360px; }
.w-tnwi-svg circle.c { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 1.2; }
.w-tnwi-svg rect.t { fill: var(--text); }
.w-tnwi-svg text { font-size: 9px; fill: var(--text-3); text-anchor: middle; }
.w-tnwi-b { display: grid; grid-template-columns: 70px 1fr; gap: 4px 8px; align-items: center; font-size: 12px; color: var(--text-3); margin-top: 6px; max-width: 360px; }
.w-tnwi-b div { height: 10px; border-radius: 5px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; }
.w-tnwi-b i { display: block; height: 100%; background: var(--accent); }
` }));
  const B = {
    low: ['Low band', 'below 1 GHz', 62, 15, 'A low-band cell reaches many kilometres and passes through walls, so few sites cover a wide area. The channels are narrow, so the whole cell shares little capacity. This is the coverage layer.'],
    mid: ['Mid band', 'about 1–6 GHz', 34, 60, 'Mid band reaches a few kilometres and has wide channels. It carries most 5G traffic: enough range to reuse existing sites, enough capacity for video and home internet.'],
    high: ['High band', '24 GHz and up', 10, 100, 'High band (mmWave) offers enormous capacity but reaches only a few hundred metres and is blocked by walls and even leaves. It suits stadiums and dense city blocks.']
  };
  let cur = 'mid';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Spectrum band' });
  const pic = el('div'), bars = el('div', { class: 'w-tnwi-b' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  Object.entries(B).forEach(([id, [label]]) => {
    const b = el('button', { text: label, class: id === cur ? 'on' : '', 'aria-pressed': String(id === cur) });
    b.addEventListener('click', () => { cur = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const [, range, r, capy, text] = B[cur];
    const s = svg('svg', { viewBox: '0 0 240 140', class: 'w-tnwi-svg', role: 'img', 'aria-label': 'Relative reach of one cell' });
    s.append(svg('circle', { cx: 120, cy: 66, r, class: 'c' }), svg('rect', { x: 118.5, y: 52, width: 3, height: 16, class: 't' }), svg('text', { x: 120, y: 136, text: range + ' · relative reach of one cell (not to scale)' }));
    pic.innerHTML = ''; pic.append(s);
    bars.innerHTML = '';
    [['Coverage', r / 62 * 100], ['Capacity', capy]].forEach(([l, v]) => bars.append(el('span', { text: l }), el('div', {}, el('i', { style: { width: v + '%' } }))));
    cap.firstChild.textContent = text;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a band and compare how far one cell reaches with how much it can carry.' }), seg, pic, bars, cap); draw();
});
