/* Beginner intro: one accident year ages; paid / case reserve / IBNR change, the ultimate (100) does not. */
IA.widget('re-reserving-claims-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rerci-style')) document.head.append(el('style', { id: 'w-rerci-style', html: `
.w-rerci-bar { display: flex; height: 30px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; max-width: 560px; }
.w-rerci-bar i { display: flex; align-items: center; justify-content: center; height: 100%; font-style: normal; font-family: var(--mono); font-size: 12px; transition: width .4s; overflow: hidden; white-space: nowrap; }
.w-rerci-p { background: var(--accent); color: var(--on-accent); }
.w-rerci-c { background: var(--accent-soft); color: var(--accent); }
.w-rerci-i { background: var(--surface-2); color: var(--text-3); }
.w-rerci-l { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12.5px; margin: 8px 0; color: var(--text-3); }
.w-rerci-l b { color: var(--text); }
` }));
  const ST = [
    [20, 30, 50, 'End of the accident year', 'Only 20 is paid and 30 sits in case reserves for reported claims. Half of the final cost is still IBNR: not reported, or not reserved enough.'],
    [45, 35, 20, 'One year later', 'More claims have been reported and paid. IBNR shrinks as the unknown becomes known. Reported incurred is now 80.'],
    [75, 20, 5, 'Two years later', 'Most claims are settled. A little IBNR remains for late reports and reopened claims.'],
    [100, 0, 0, 'Fully settled', 'Everything is paid: 100. The ultimate was 100 at every stage. A good reserve estimate is one that did not need to change.']
  ];
  let i = 0;
  const bar = el('div', { class: 'w-rerci-bar', role: 'img' }), lg = el('div', { class: 'w-rerci-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary', text: 'One year later ›' });
  function draw() {
    const [p, c, b, when, text] = ST[i];
    bar.innerHTML = '';
    [[p, 'w-rerci-p'], [c, 'w-rerci-c'], [b, 'w-rerci-i']].forEach(([v, cls]) => { if (v > 0) bar.append(el('i', { class: cls, style: { width: v + '%' }, text: v })); });
    bar.setAttribute('aria-label', `Paid ${p}, case reserves ${c}, IBNR ${b}`);
    lg.innerHTML = `<span><b>${when}</b></span><span>paid <b>${p}</b></span><span>case reserves <b>${c}</b></span><span>IBNR <b>${b}</b></span><span>ultimate <b>${p + c + b}</b></span>`;
    cap.firstChild.textContent = text;
    btn.textContent = i === ST.length - 1 ? '↺ Reset' : 'One year later ›';
  }
  btn.addEventListener('click', () => { i = (i + 1) % ST.length; draw(); });
  root.append(bar, lg, el('div', { class: 'w-controls' }, btn), cap); draw();
});
