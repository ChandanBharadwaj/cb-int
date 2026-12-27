/* Beginner intro: indirect ownership through a holding company vs the 25% (AML) and 50% (sanctions) thresholds. */
IA.widget('sanc-kyc-aml-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-skai-style')) document.head.append(el('style', { id: 'w-skai-style', html: `
.w-skai svg { display: block; width: 100%; height: auto; max-width: 420px; margin: 0 auto; }
.w-skai rect { fill: var(--surface-2); stroke: var(--border); }
.w-skai text { fill: var(--text); font-size: 13px; text-anchor: middle; }
.w-skai text.p { fill: var(--accent); font-family: var(--mono); font-weight: 700; }
.w-skai line { stroke: var(--text-3); stroke-width: 1.5; }
.w-skai-sl { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 12.5px; margin-top: 6px; }
.w-skai-sl input { flex: 1 1 140px; min-width: 100px; }
` }));
  const p1 = svg('text', { class: 'p', x: 228, y: 62 }), p3 = svg('text', { class: 'p', x: 150, y: 190 });
  const pic = svg('svg', { viewBox: '0 0 300 200', role: 'img', 'aria-label': 'Anna owns part of HoldCo, HoldCo owns half of the customer' },
    svg('rect', { x: 90, y: 6, width: 120, height: 30, rx: 8 }), svg('text', { x: 150, y: 26, text: 'Anna (person)' }),
    svg('line', { x1: 150, y1: 36, x2: 150, y2: 78 }), p1,
    svg('rect', { x: 90, y: 78, width: 120, height: 30, rx: 8 }), svg('text', { x: 150, y: 98, text: 'HoldCo' }),
    svg('line', { x1: 150, y1: 108, x2: 150, y2: 140 }), svg('text', { class: 'p', x: 228, y: 129, text: 'owns 50%' }),
    svg('rect', { x: 90, y: 140, width: 120, height: 30, rx: 8 }), svg('text', { x: 150, y: 160, text: 'Customer Ltd' }), p3);
  const range = el('input', { type: 'range', min: '0', max: '100', step: '10', value: '60', 'aria-label': 'Anna’s share of HoldCo' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    const a = +range.value, eff = a * 0.5;
    p1.textContent = `owns ${a}%`; p3.textContent = `effective: ${a}% × 50% = ${eff}%`;
    cap.firstChild.textContent = eff >= 50 ? `${eff}% reaches both thresholds: Anna is a beneficial owner, and if Anna were sanctioned the customer would be treated as sanctioned too (she owns all of HoldCo, which owns 50%).`
      : eff >= 25 ? `${eff}% reaches the 25% identification threshold: Anna must be identified and verified as a beneficial owner. It is below the 50% sanctions threshold.`
      : `${eff}% is below 25%: by ownership alone Anna is not a beneficial owner.` + (a > 50 ? ' But she controls HoldCo.' : '') + ' Control must still be checked separately.';
  }
  range.addEventListener('input', draw);
  root.append(el('div', { class: 'w-skai' }, el('div', { class: 'tiny', style: { marginBottom: '4px' }, text: 'Drag the slider: how much of HoldCo does Anna own?' }), pic, el('label', { class: 'w-skai-sl' }, 'Anna’s share of HoldCo', range), cap)); draw();
});
