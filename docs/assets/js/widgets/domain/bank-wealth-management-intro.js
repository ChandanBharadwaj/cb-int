/* Beginner intro: pick a mandate type and see who proposes, who decides, and what the bank must check. */
IA.widget('bank-wealth-management-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bwmi-style')) document.head.append(el('style', { id: 'w-bwmi-style', html: `
.w-bwmi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 8px; }
.w-bwmi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-bwmi-c b { display: block; font-size: 14px; color: var(--text); margin-top: 2px; }
.w-bwmi-c.bank { border-color: var(--accent); } .w-bwmi-c.bank b { color: var(--accent); }
` }));
  // [label, proposes, decides, executes, check, caption]
  const M = [
    ['Execution-only', 'Client', 'Client', 'Bank', 'Appropriateness for complex products', 'The client has the idea and gives the order. The bank only executes and keeps the assets safe. Its duty: best execution, and a warning if the client does not seem to understand a complex product.'],
    ['Advisory', 'Bank', 'Client', 'Bank', 'Suitability of each recommendation', 'The advisor proposes “buy fund X” and must be able to show it fits this client. Nothing happens until the client says yes, and the bank keeps the evidence of that yes.'],
    ['Discretionary', 'Bank', 'Bank', 'Bank', 'Suitability of the strategy, every day', 'The client agrees a strategy once (say “balanced, CHF”). The bank’s portfolio managers then decide every trade without asking, and must keep the portfolio inside the strategy at all times.']
  ];
  let i = 1;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Mandate type' });
  const g = el('div', { class: 'w-bwmi-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  M.forEach(([label], k) => { const b = el('button', { text: label, class: k === i ? 'on' : '', 'aria-pressed': String(k === i) }); b.addEventListener('click', () => { i = k; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); }); seg.append(b); });
  function draw() {
    const [, p, d, e, c, t] = M[i];
    g.innerHTML = '';
    [['Who proposes?', p], ['Who decides?', d], ['Who executes?', e], ['Bank must check', c]].forEach(([q, a], k) => g.append(el('div', { class: 'w-bwmi-c' + (k < 3 && a === 'Bank' ? ' bank' : '') }, q, el('b', { text: a }))));
    cap.firstChild.textContent = t;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose a mandate. Highlighted boxes are the bank’s job.' }), seg, g, cap); draw();
});
