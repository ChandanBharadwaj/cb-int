/* Subscriber base simulator: gross adds, churn, ARPU and acquisition cost over 24 months. */
IA.widget('tel-how-telecom-works', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-thw-style')) document.head.append(el('style', { id: 'w-thw-style', html: `
.w-thw-s { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 10px; }
.w-thw-s label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-thw-s label b { color: var(--text); font-family: var(--mono); }
.w-thw-s input { width: 100%; }
.w-thw-svg { max-width: 640px; margin: 0 auto; }
.w-thw-svg text { font-size: 9px; fill: var(--text-3); }
.w-thw-svg .ax { stroke: var(--border); stroke-width: 1; }
.w-thw-svg .ln { fill: none; stroke: var(--accent); stroke-width: 2.2; }
.w-thw-svg .ar { fill: var(--accent-soft); stroke: none; }
.w-thw-svg .cl { stroke: var(--err); stroke-width: 1.2; stroke-dasharray: 4 3; }
.w-thw-svg .ct { fill: var(--err); }
.w-thw-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-top: 10px; }
.w-thw-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-thw-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
` }));
  const START = 1000; // thousand subscribers
  const MARGIN = 0.6;
  const S = { adds: 20, churn: 1.5, arpu: 50, cac: 450 };
  const defs = [
    ['adds', 'Gross adds / month', 5, 60, 1, (v) => v + 'k'],
    ['churn', 'Monthly churn', 0.5, 4, 0.1, (v) => v.toFixed(1) + '%'],
    ['arpu', 'ARPU / month', 20, 80, 1, (v) => '$' + v],
    ['cac', 'Acquisition cost', 100, 900, 10, (v) => '$' + v]
  ];
  const sliders = el('div', { class: 'w-thw-s' });
  const outs = {};
  defs.forEach(([k, label, min, max, step, f]) => {
    const b = el('b', { text: f(S[k]) });
    const i = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    i.addEventListener('input', () => { S[k] = +i.value; b.textContent = f(S[k]); draw(); });
    outs[k] = b;
    sliders.append(el('label', {}, label + ' ', b, i));
  });
  const pic = el('div'), tiles = el('div', { class: 'w-thw-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Start: 1,000k subscribers. Move the sliders; the line is the base over 24 months, the dashed line is the level where additions equal disconnects.' }),
    sliders, pic, tiles), cap);

  const k = (v) => Math.round(v).toLocaleString('en-US') + 'k';
  function draw() {
    const c = S.churn / 100;
    const base = [START];
    for (let m = 1; m <= 24; m++) base.push(base[m - 1] * (1 - c) + S.adds);
    const steady = S.adds / c;
    const W = 360, H = 170, L = 34, R = 8, T = 10, B = 22;
    const lo = Math.min(...base, steady, START) * 0.95, hi = Math.max(...base, Math.min(steady, START * 2.2), START) * 1.03;
    const x = (m) => L + (W - L - R) * m / 24, y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'w-thw-svg', role: 'img', 'aria-label': 'Subscriber base over 24 months' });
    s.append(svg('line', { x1: L, y1: H - B, x2: W - R, y2: H - B, class: 'ax' }), svg('line', { x1: L, y1: T, x2: L, y2: H - B, class: 'ax' }));
    const pts = base.map((v, m) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    s.append(svg('polygon', { points: `${x(0)},${H - B} ${pts} ${x(24)},${H - B}`, class: 'ar' }), svg('polyline', { points: pts, class: 'ln' }));
    if (steady >= lo && steady <= hi) {
      s.append(svg('line', { x1: L, y1: y(steady), x2: W - R, y2: y(steady), class: 'cl' }),
        svg('text', { x: W - R - 2, y: y(steady) - 3, 'text-anchor': 'end', class: 'ct', text: 'steady state ' + k(steady) }));
    }
    [0, 6, 12, 18, 24].forEach((m) => s.append(svg('text', { x: x(m), y: H - 8, 'text-anchor': m === 24 ? 'end' : 'middle', text: 'm' + m })));
    s.append(svg('text', { x: L - 3, y: y(base[0]) + 3, 'text-anchor': 'end', text: k(base[0]) }));
    pic.innerHTML = ''; pic.append(s);

    const end = base[24], rev = end * S.arpu / 1000; // $ million per month
    const contrib = S.arpu * MARGIN, payback = Math.ceil(S.cac / contrib), life = 1 / c;
    const ltv = contrib * life - S.cac;
    tiles.innerHTML = '';
    [[k(end), 'base at month 24'], ['$' + rev.toFixed(1) + 'M', 'service revenue / month then'], [payback + ' mo', 'payback of one acquisition'],
      [Math.round(life) + ' mo', 'average lifetime (1 ÷ churn)'], ['$' + Math.round(ltv).toLocaleString('en-US'), 'lifetime value after acquisition cost']]
      .forEach(([v, l]) => tiles.append(el('div', {}, el('b', { text: v }), l)));
    const dir = end > START + 1 ? 'grows' : end < START - 1 ? 'shrinks' : 'holds';
    cap.firstChild.textContent = `Each month ${S.churn.toFixed(1)}% of the base leaves and ${S.adds}k join. The base ${dir} towards ${k(steady)} (adds ÷ churn), where both flows are equal. `
      + `One subscriber contributes $${contrib.toFixed(0)} a month (60% of ARPU assumed), so $${S.cac} of acquisition cost is recovered in ${payback} months`
      + (payback > life ? ', which is longer than the average lifetime: every new customer loses money.' : ` and the average customer stays ${Math.round(life)} months.`);
  }
  draw();
});
