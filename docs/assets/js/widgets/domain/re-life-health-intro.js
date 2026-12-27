/* Beginner intro: sum assured = reserve + net amount at risk, as a whole-life policy ages. */
IA.widget('re-life-health-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-relhi-style')) document.head.append(el('style', { id: 'w-relhi-style', html: `
.w-relhi label { display: block; font-size: 12.5px; color: var(--text-3); max-width: 420px; }
.w-relhi label b { color: var(--text); font-family: var(--mono); }
.w-relhi input { width: 100%; }
.w-relhi-bar { display: flex; height: 34px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin: 10px 0 6px; }
.w-relhi-bar i { display: block; height: 100%; transition: width .25s; }
.w-relhi-r { background: var(--text-3); opacity: .5; } .w-relhi-k { background: var(--accent); opacity: .4; } .w-relhi-c { background: var(--accent); }
.w-relhi-lg { display: grid; grid-template-columns: 14px 1fr auto; gap: 3px 8px; align-items: center; font-size: 13px; }
.w-relhi-lg i { width: 12px; height: 12px; border-radius: 3px; }
.w-relhi-lg span:nth-child(3n) { font-family: var(--mono); }
` }));
  const f = (x) => Math.round(x).toLocaleString('en-US').replace(/,/g, '\u00a0');
  let yr = 10;
  const out = el('b'), bar = el('div', { class: 'w-relhi-bar', role: 'img' }), lg = el('div', { class: 'w-relhi-lg' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const inp = el('input', { type: 'range', min: 0, max: 40, step: 1, value: yr, 'aria-label': 'Policy year' });
  inp.addEventListener('input', () => { yr = +inp.value; draw(); });
  function draw() {
    const SA = 1e6, res = SA * Math.pow(yr / 40, 1.529) * 0.999 * (yr ? 1 : 0), nar = SA - Math.round(res / 1000) * 1000, r = SA - nar;
    const ced = nar * 0.75, keep = nar - ced;
    out.textContent = yr;
    bar.innerHTML = ''; lg.innerHTML = '';
    [['w-relhi-r', 'Reserve already saved up', r], ['w-relhi-k', 'At risk, kept by the cedent (25%)', keep], ['w-relhi-c', 'At risk, reinsured (75%)', ced]].forEach(([c, n, x]) => {
      bar.append(el('i', { class: c, style: { width: (x / SA * 100) + '%' } }));
      lg.append(el('i', { class: c }), el('span', { text: n }), el('span', { text: f(x) }));
    });
    bar.setAttribute('aria-label', `Reserve ${f(r)}, retained risk ${f(keep)}, reinsured risk ${f(ced)}`);
    cap.firstChild.textContent = yr === 0 ? 'On day one nothing is saved yet. The full 1 000 000 is at risk.'
      : yr >= 38 ? 'The reserve covers nearly the whole promise. A death costs almost nothing extra, so there is almost nothing left to reinsure.'
      : `If the person dies now, the insurer pays 1 000 000 but no longer needs the reserve of ${f(r)}. The real loss is ${f(nar)}, and only that part is reinsured.`;
  }
  root.append(el('div', { class: 'w-relhi' }, el('div', { class: 'tiny', text: 'A whole-life policy of 1 000 000 (illustrative reserve). Drag the year.' }), el('label', {}, 'Policy year ', out, inp), bar, lg), cap); draw();
});
