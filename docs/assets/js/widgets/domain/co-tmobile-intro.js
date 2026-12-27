/* Beginner intro: accounts x ARPA x months = postpaid service revenue. Slider for lines per account shows why accounts and lines differ. */
IA.widget('co-tmobile-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ctmoi-style')) document.head.append(el('style', { id: 'w-ctmoi-style', html: `
.w-ctmoi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 8px 0; }
.w-ctmoi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); min-width: 0; }
.w-ctmoi-c h5 { margin: 0 0 3px; font-size: 11.5px; color: var(--text-3); font-weight: 600; }
.w-ctmoi-c div { font-family: var(--mono); font-size: 15px; overflow-wrap: anywhere; }
.w-ctmoi-c.hi { border-color: var(--accent); }
.w-ctmoi-c.hi div { color: var(--accent); }
.w-ctmoi-l { display: block; font-size: 12.5px; margin-top: 6px; }
.w-ctmoi-l input { width: 100%; }
` }));
  const ACC = 35.0, ARPA = 155.73; // millions of postpaid accounts (30 Sep 2026); USD per account per month (Q3 2026)
  let lines = 4;
  const grid = el('div', { class: 'w-ctmoi-g' });
  const range = el('input', { type: 'range', min: '1', max: '8', step: '1', value: String(lines), 'aria-label': 'Lines per account' });
  const lbl = el('label', { class: 'w-ctmoi-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const card = (t, v, hi) => el('div', { class: 'w-ctmoi-c' + (hi ? ' hi' : '') }, el('h5', { text: t }), el('div', { text: v }));
  function draw() {
    const quarter = ACC * ARPA * 3 / 1000; // USD bn
    const perLine = ARPA / lines;
    grid.innerHTML = '';
    grid.append(card('Postpaid accounts', ACC.toFixed(1) + 'm'), card('× ARPA per month', '$' + ARPA.toFixed(2)), card('× 3 months', '≈ $' + quarter.toFixed(2) + 'bn', true), card('Per line, if ' + lines + ' per account', '$' + perLine.toFixed(2)));
    lbl.firstChild.textContent = 'Lines on the account (your assumption): ' + lines + ' ';
    cap.firstChild.textContent = `35.0m accounts × $155.73 × 3 ≈ $16.35bn of postpaid service revenue a quarter, most of the $19.38bn total. The same $155.73 is $${perLine.toFixed(2)} per line if the account has ${lines} line${lines === 1 ? '' : 's'}. The company does not publish average lines per account, so the last card is only an illustration of why ARPA and per-line ARPU are different numbers.`;
  }
  lbl.append(document.createTextNode(''), range);
  range.addEventListener('input', () => { lines = +range.value; draw(); });
  root.append(el('div', { class: 'tiny', text: 'T-Mobile US, Q3 2026 as published. Move the slider to change the assumed number of lines on one account.' }), grid, lbl, cap);
  draw();
});
