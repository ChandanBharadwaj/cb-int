/* Beginner intro: forward pricing. Slide the order time across the 4 pm cut-off. */
IA.widget('am-nav-fund-accounting-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amni-style')) document.head.append(el('style', { id: 'w-amni-style', html: `
.w-amni-line { position: relative; height: 34px; margin: 12px 6px 4px; border-bottom: 2px solid var(--border); }
.w-amni-cut { position: absolute; left: 66.667%; top: 0; bottom: -2px; border-left: 2px dashed var(--err); }
.w-amni-cut span { position: absolute; top: -4px; left: 4px; font-size: 11px; color: var(--err); white-space: nowrap; }
.w-amni-dot { position: absolute; bottom: -8px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--accent); border: 2px solid var(--surface); }
.w-amni-r { font-size: 13.5px; margin-top: 8px; } .w-amni-r b { font-family: var(--mono); }
` }));
  const inp = el('input', { type: 'range', min: 0, max: 24, step: 1, value: 9, 'aria-label': 'Time the order is received', style: { width: '100%' } });
  const dot = el('div', { class: 'w-amni-dot' }), res = el('div', { class: 'w-amni-r', 'aria-live': 'polite' });
  function draw() {
    const mins = 12 * 60 + inp.value * 15, h = Math.floor(mins / 60), m = mins % 60;
    const t = ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' pm';
    const late = mins >= 16 * 60;
    dot.style.left = (inp.value / 24 * 100) + '%';
    res.innerHTML = `$10,000 purchase received Monday <b>${t}</b> ET → priced at <b>${late ? 'Tuesday' : 'Monday'}</b>’s NAV of <b>$${late ? '25.40' : '25.00'}</b> = <b>${late ? '393.701' : '400.000'}</b> shares. ` +
      (late ? 'It missed the cut-off, so it waits for the next NAV.' : 'The investor does not know this price yet: it is computed after 4 pm.');
  }
  inp.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', text: 'Drag the order time from noon to 6 pm.' }),
    el('div', { class: 'w-amni-line' }, el('div', { class: 'w-amni-cut' }, el('span', { text: '4:00 pm cut-off' })), dot), inp, res); draw();
});
