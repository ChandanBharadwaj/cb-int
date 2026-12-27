/* Beginner intro: read an Indian amount. Same number in Indian grouping, lakh/crore words and international grouping. */
IA.widget('cmp-banking-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmpbi-style')) document.head.append(el('style', { id: 'w-cmpbi-style', html: `
.w-cmpbi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 8px; }
.w-cmpbi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); min-width: 0; }
.w-cmpbi-c h5 { margin: 0 0 4px; font-size: 12px; color: var(--text-3); font-weight: 600; }
.w-cmpbi-c div { font-family: var(--mono); font-size: 13.5px; overflow-wrap: anywhere; }
.w-cmpbi-c.hi { border-color: var(--accent); }
` }));
  // [label, rupees, note]
  const S = [
    ['RTGS minimum', 200000, 'Two lakh. The smallest payment RTGS accepts.'],
    ['Deposit insurance limit', 500000, 'Five lakh per depositor per bank (DICGC).'],
    ['AIF minimum investment', 10000000, 'One crore: the usual minimum ticket for an alternative investment fund.'],
    ['UPI value, Nov 2026', 31.13e12, '31.13 lakh crore. A lakh crore is 10^5 × 10^7 = 10^12, a trillion.'],
    ['SBI deposits, 31 Mar 2026', 59.76e12, 'About 59.76 lakh crore, the largest deposit base in India.']
  ];
  const words = (n) => n >= 1e12 ? (n / 1e12).toFixed(2) + ' lakh crore' : n >= 1e7 ? (n / 1e7) + ' crore' : (n / 1e5) + ' lakh';
  const intl = (n) => n >= 1e12 ? (n / 1e12).toFixed(2) + ' trillion' : n >= 1e6 ? (n / 1e6) + ' million' : (n / 1e3) + ' thousand';
  let i = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Example amount' });
  const grid = el('div', { class: 'w-cmpbi-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  S.forEach((s, j) => { const b = el('button', { text: s[0] }); b.addEventListener('click', () => { i = j; draw(); }); seg.append(b); });
  function card(t, v, hi) { return el('div', { class: 'w-cmpbi-c' + (hi ? ' hi' : '') }, el('h5', { text: t }), el('div', { text: v })); }
  function draw() {
    [...seg.children].forEach((c, j) => { c.classList.toggle('on', j === i); c.setAttribute('aria-pressed', String(j === i)); });
    const n = S[i][1];
    grid.innerHTML = '';
    grid.append(card('Indian grouping (3, then 2s)', '₹' + n.toLocaleString('en-IN')), card('In words', '₹' + words(n), true), card('International grouping', 'INR ' + n.toLocaleString('en-US') + ' = ' + intl(n)));
    cap.firstChild.textContent = S[i][2] + ' Indian grouping puts a comma after the first three digits from the right, then after every two.';
  }
  root.append(el('div', { class: 'tiny', text: 'Click an example to see the same amount written three ways.' }), seg, grid, cap);
  draw();
});
