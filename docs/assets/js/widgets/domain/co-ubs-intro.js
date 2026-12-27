/* Beginner intro: step through the FY2025 group P&L from revenue to net profit (USD million, reported). */
IA.widget('co-ubs-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cubsi-style')) document.head.append(el('style', { id: 'w-cubsi-style', html: `
.w-cubsi-r { display: grid; grid-template-columns: 128px 1fr 62px; gap: 8px; align-items: center; font-size: 12.5px; margin: 5px 0; opacity: .3; transition: opacity .3s; }
.w-cubsi-r.on { opacity: 1; }
.w-cubsi-b { height: 16px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; position: relative; overflow: hidden; }
.w-cubsi-b i { position: absolute; top: 0; bottom: 0; background: var(--accent); }
.w-cubsi-b i.cost { background: var(--text-3); }
.w-cubsi-r span:last-child { font-family: var(--mono); text-align: right; }
@media (max-width: 480px) { .w-cubsi-r { grid-template-columns: 104px 1fr 54px; font-size: 12px; } }
` }));
  const REV = 49573;
  // [label, value, startOffset, isCost, caption]
  const S = [
    ['Total revenues', 49573, 0, false, 'Everything the five divisions earned in 2025: fees, interest margin, trading and advisory income.'],
    ['Operating expenses', 40197, 9376, true, 'Staff, technology, premises and integration costs. 40,197 / 49,573 = a cost/income ratio of 81.1%.'],
    ['Credit loss expense', 523, 8853, true, 'Expected losses on loans. Small for a wealth-led bank: most lending is secured by portfolios or homes.'],
    ['Profit before tax', 8853, 0, false, 'What is left: 49,573 − 40,197 − 523 = 8,853. On the “underlying” basis, without integration costs, the firm reported 11,729.'],
    ['Net profit', 7767, 0, false, 'After tax and minority interests: USD 7,767m attributable to shareholders, up 53% on 2024.']
  ];
  let n = 1;
  const rows = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary', text: 'Next line ›' });
  function draw() {
    rows.innerHTML = '';
    S.forEach((s, i) => rows.append(el('div', { class: 'w-cubsi-r' + (i < n ? ' on' : '') }, el('span', { text: s[0] }),
      el('div', { class: 'w-cubsi-b' }, el('i', { class: s[3] ? 'cost' : '', style: { left: (s[2] / REV * 100) + '%', width: Math.max(1, s[1] / REV * 100) + '%' } })),
      el('span', { text: (s[3] ? '−' : '') + s[1].toLocaleString('en-US') }))));
    cap.firstChild.textContent = S[n - 1][4];
    btn.textContent = n >= S.length ? '↺ Start again' : 'Next line ›';
  }
  btn.addEventListener('click', () => { n = n >= S.length ? 1 : n + 1; draw(); });
  if (ctx.reduced) n = S.length;
  root.append(el('div', { class: 'tiny', text: 'UBS Group, FY2025 as reported, USD million. Press the button to walk down the income statement.' }), rows, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, btn), cap);
  draw();
});
