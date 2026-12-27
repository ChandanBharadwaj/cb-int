/* Beginner intro: a 100 claim travels down the chain policyholder -> insurer -> reinsurer -> retrocessionaire. */
IA.widget('re-insurance-basics-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reibi-style')) document.head.append(el('style', { id: 'w-reibi-style', html: `
.w-reibi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
.w-reibi-p { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); font-size: 12.5px; min-width: 0; }
.w-reibi-p.on { border-color: var(--accent); background: var(--accent-soft); }
.w-reibi-p b { display: block; font-size: 13px; }
.w-reibi-p .v { font-family: var(--mono); margin-top: 4px; color: var(--text-3); }
.w-reibi-p.on .v { color: var(--accent); }
` }));
  const P = [
    ['Policyholder', 'has a 100 fire loss'],
    ['Insurer (cedent)', 'pays 100, keeps 40'],
    ['Reinsurer', 'pays 60, keeps 45'],
    ['Retrocessionaire', 'pays 15']
  ];
  const T = [
    'Press “Next” to follow one claim of 100.',
    'A fire causes a loss of 100. The policyholder claims from the insurer. That is the only contract the policyholder has.',
    'The insurer pays the full 100. It has ceded 60% under a reinsurance treaty, so it will recover 60 and keeps 40 net.',
    'The reinsurer pays 60 to the insurer, not to the policyholder. It has retroceded a quarter of its share, so its own net loss is 45.',
    'The retrocessionaire pays 15 to the reinsurer. 40 + 45 + 15 = 100: the loss is spread over three balance sheets.'
  ];
  let n = 0;
  const g = el('div', { class: 'w-reibi-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: T[0] }));
  const btn = el('button', { class: 'btn primary', text: 'Next ›' });
  function draw() {
    g.innerHTML = '';
    P.forEach(([name, v], i) => g.append(el('div', { class: 'w-reibi-p' + (i < n ? ' on' : '') }, el('b', { text: name }), el('div', { class: 'v', text: i < n ? v : '·' }))));
    cap.firstChild.textContent = T[n];
    btn.textContent = n >= P.length ? '↺ Reset' : 'Next ›';
  }
  btn.addEventListener('click', () => { n = n >= P.length ? 0 : n + 1; draw(); });
  root.append(g, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
