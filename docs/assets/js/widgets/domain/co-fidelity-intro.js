/* Beginner intro: a tappable timeline of public milestones, 1946 to 2026. */
IA.widget('co-fidelity-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cofi-style')) document.head.append(el('style', { id: 'w-cofi-style', html: `
.w-cofi-t { display: flex; flex-wrap: wrap; gap: 6px; }
.w-cofi-y { border: 1px solid var(--border); border-radius: 999px; padding: 4px 10px; background: var(--surface-2); color: var(--text); font-family: var(--mono); font-size: 12.5px; cursor: pointer; }
.w-cofi-y.on { border-color: var(--accent); background: var(--accent-soft); }
.w-cofi-d { margin-top: 10px; font-size: 13px; border-left: 3px solid var(--accent); padding: 4px 10px; min-height: 60px; }
.w-cofi-d b { display: block; margin-bottom: 2px; }
.w-cofi-d span { color: var(--text-3); font-size: 12px; }
` }));
  const T = [
    ['1946', 'Fidelity Management & Research is formed', 'Edward C. Johnson II sets up the adviser to the Fidelity Fund in Boston.', 'Why it matters: the firm starts as an asset manager; everything else was added later.'],
    ['1963', 'The fund later named Magellan starts', 'Peter Lynch ran it from 1977 to 1990 and made it the best-known US mutual fund.', 'Why it matters: the origin of the active-management reputation.'],
    ['1980', 'Fidelity International becomes independent', 'The international arm set up in 1969 becomes a separate company (FIL).', 'Why it matters: two firms share one name. Say which you mean.'],
    ['2014', 'Abigail Johnson becomes chief executive', 'The third generation of the founding family leads the still-private firm.', 'Why it matters: private ownership means no 10-K, only the firm’s own reports.'],
    ['2018', 'ZERO index funds', 'On 2 August 2018 the first index mutual funds with a 0.00% expense ratio launch.', 'Why it matters: the platform, not the single product, earns the money.'],
    ['2019', 'Zero commissions', 'Online US stock and ETF commissions go to zero across the industry in October.', 'Why it matters: brokerage revenue shifts to cash, lending and assets.'],
    ['2024', 'Spot bitcoin and ether products', 'FBTC lists on 11 January 2024 and FETH in July, with Fidelity Digital Assets as custodian.', 'Why it matters: a new asset type on familiar fund rails.'],
    ['2026', '$19.9tn administered', 'At 30 June 2026: $19.9tn under administration, $7.8tn managed.', 'Why it matters: most of what the firm services is managed by someone else.']
  ];
  let cur = 0;
  const row = el('div', { class: 'w-cofi-t', role: 'group', 'aria-label': 'Milestones' });
  const det = el('div', { class: 'w-cofi-d', 'aria-live': 'polite' });
  const btns = T.map((t, i) => { const b = el('button', { class: 'w-cofi-y', text: t[0] }); b.addEventListener('click', () => { cur = i; draw(); }); row.append(b); return b; });
  function draw() {
    btns.forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); });
    det.innerHTML = ''; det.append(el('b', { text: T[cur][1] }), el('div', { text: T[cur][2] }), el('span', { text: T[cur][3] }));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Tap a year to see the public milestone and why it matters.' }), row, det); draw();
});
