/* Beginner intro: pick a trade, see which reporting regime(s) apply, to whom it goes and why. */
IA.widget('bank-regulatory-reporting-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-brri-style')) document.head.append(el('style', { id: 'w-brri-style', html: `
.w-brri-r { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 8px; margin-top: 10px; }
.w-brri-r div { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-size: 12px; color: var(--text-3); opacity: .72; }
.w-brri-r div.on { opacity: 1; border-color: var(--accent); background: var(--accent-soft); color: var(--text-2); }
.w-brri-r b { display: block; font-size: 13px; color: var(--text); }
` }));
  const R = [['MiFIR', 'transaction report → markets regulator'], ['EMIR', 'derivative → EU trade repository'], ['SFTR', 'financing → EU trade repository'], ['CFTC / SEC', 'swap → US data repository'], ['FinMIA', 'derivative → Swiss trade repository']];
  const T = [
    ['Listed share', [0], 'An EU firm buys a share on an EU exchange. The regulator wants to know who decided and who traded, to find market abuse. One transaction report by the next working day.'],
    ['OTC rate swap', [1], 'Two EU firms agree an interest-rate swap directly. Nobody is looking for insider trading here. The question is: who owes whom how much? So both sides report, and keep reporting value and margin until the swap ends.'],
    ['Listed future', [0, 1], 'A future on an EU exchange is an instrument traded on a venue and also a derivative. So one trade needs two reports, with different fields and different receivers.'],
    ['Repo', [2], 'A bond is sold and bought back. This is secured borrowing, so the EU securities financing rules apply, including what happens to the collateral.'],
    ['Swap, EU bank with US bank', [1, 3], 'Both home regulators want it. The EU bank reports under EMIR. In the US one party reports, following an order of precedence. The same UTI should be used in both.'],
    ['Swap, Swiss bank with Swiss fund', [4], 'Swiss law applies. It is one-sided: normally the larger financial firm reports for both.']
  ];
  let at = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Trade type' }), out = el('div', { class: 'w-brri-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  T.forEach(([t], i) => {
    const b = el('button', { type: 'button', text: t });
    b.addEventListener('click', () => { at = i; draw(); });
    seg.append(b);
  });
  function draw() {
    [...seg.children].forEach((b, i) => { b.classList.toggle('on', i === at); b.setAttribute('aria-pressed', String(i === at)); });
    out.innerHTML = '';
    R.forEach(([n, d], i) => out.append(el('div', { class: T[at][1].includes(i) ? 'on' : '' }, el('b', { text: (T[at][1].includes(i) ? '✓ ' : '') + n }), d)));
    cap.firstChild.textContent = T[at][2];
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a trade and see where it must be reported. Simplified: real rules have more conditions.' }), seg, out, cap); draw();
});
