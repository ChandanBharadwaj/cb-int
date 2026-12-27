/* Beginner intro: pre-trade compliance on the resulting position: pass, soft warning, hard block. */
IA.widget('am-order-lifecycle-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amoi-style')) document.head.append(el('style', { id: 'w-amoi-style', html: `
.w-amoi-bar { position: relative; height: 22px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); overflow: hidden; margin: 10px 0 4px; }
.w-amoi-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ok); opacity: .75; }
.w-amoi-bar i.warn { background: var(--warn); } .w-amoi-bar i.block { background: var(--err); }
.w-amoi-bar u { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--text); }
.w-amoi-lab { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-3); }
.w-amoi-r { font-size: 13.5px; margin-top: 6px; } .w-amoi-r b { font-family: var(--mono); }
` }));
  const NAV = 200e6, HELD = 8.4e6, PX = 50.25, SCALE = 6; // bar shows 0..6% of net assets
  const inp = el('input', { type: 'range', min: 0, max: 60000, step: 2000, value: 8000, 'aria-label': 'Order size in shares', style: { width: '100%' } });
  const fill = el('i'), res = el('div', { class: 'w-amoi-r', 'aria-live': 'polite' });
  const bar = el('div', { class: 'w-amoi-bar' }, fill, el('u', { style: { left: (4.5 / SCALE * 100) + '%', opacity: '.4' } }), el('u', { style: { left: (5 / SCALE * 100) + '%' } }));
  function draw() {
    const q = +inp.value, pct = (HELD + q * PX) / NAV * 100;
    const state = pct > 5 ? 'block' : pct >= 4.5 ? 'warn' : '';
    fill.className = state; fill.style.width = Math.min(100, pct / SCALE * 100) + '%';
    res.innerHTML = `Buy <b>${q.toLocaleString('en-US')}</b> shares → issuer exposure <b>${pct.toFixed(2)}%</b> of net assets: ` +
      (state === 'block' ? '<b>BLOCKED</b> by the hard 5% rule. The order cannot go to the desk.' : state === 'warn' ? '<b>WARNING</b> from the soft 4.5% rule. The PM may override with a documented reason.' : '<b>PASS</b>.');
  }
  inp.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', text: 'Drag to change the order size. The fund has $200m net assets and already holds $8.4m (4.20%) of this issuer.' }), inp, bar,
    el('div', { class: 'w-amoi-lab' }, el('span', { text: '0%' }), el('span', { text: 'soft 4.5% · hard 5%' }), el('span', { text: '6%' })), res); draw();
});
