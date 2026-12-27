/* Beginner intro: tap a party around the fund to see what it holds and what it does not. */
IA.widget('am-how-it-works-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amhi-style')) document.head.append(el('style', { id: 'w-amhi-style', html: `
.w-amhi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.w-amhi-p { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); color: var(--text); font-size: 13px; cursor: pointer; text-align: left; }
.w-amhi-p b { display: block; }
.w-amhi-p span { font-size: 11.5px; color: var(--text-3); }
.w-amhi-p.on { border-color: var(--accent); background: var(--accent-soft); }
.w-amhi-d { margin-top: 10px; font-size: 13px; }
.w-amhi-d .y::marker { color: var(--ok); } .w-amhi-d .n::marker { color: var(--err); }
` }));
  const P = [
    ['Investor', 'owns fund shares', 'Owns shares of the fund, bought at NAV.', 'Does not own the individual securities directly and does not choose them.'],
    ['Fund', 'the legal owner', 'A separate legal entity that owns the portfolio and has its own board.', 'Has no employees: it hires everyone else.'],
    ['Asset manager', 'decides', 'Chooses what to buy and sell, as a fiduciary, for a fee in basis points of assets.', 'Never holds the fund’s cash or securities.'],
    ['Custodian', 'holds the assets', 'Safekeeps securities and cash in the fund’s name, settles trades, collects income.', 'Does not decide investments and does not know the fund’s investors.'],
    ['Fund accountant', 'computes NAV', 'Keeps the fund’s official books and strikes the daily price per share.', 'Does not hold assets: its records are reconciled to the custodian.'],
    ['Transfer agent', 'records owners', 'Keeps the register of who owns how many fund shares; processes buys and sells.', 'Knows nothing about what the portfolio holds.']
  ];
  let cur = 2;
  const grid = el('div', { class: 'w-amhi-g', role: 'group', 'aria-label': 'Parties around a fund' });
  const det = el('div', { class: 'w-amhi-d', 'aria-live': 'polite' });
  const btns = P.map((p, i) => { const b = el('button', { class: 'w-amhi-p' }, el('b', { text: p[0] }), el('span', { text: p[1] })); b.addEventListener('click', () => { cur = i; draw(); }); grid.append(b); return b; });
  function draw() {
    btns.forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); });
    det.innerHTML = ''; det.append(el('ul', {}, el('li', { class: 'y', text: P[cur][2] }), el('li', { class: 'n', text: P[cur][3] })));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Tap each party to see what it does and what it does not do.' }), grid, det); draw();
});
