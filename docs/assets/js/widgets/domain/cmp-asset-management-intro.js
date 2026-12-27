/* Beginner intro: filter the large managers by ownership model; figures carry their period. */
IA.widget('cmp-asset-management-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmai-style')) document.head.append(el('style', { id: 'w-cmai-style', html: `
.w-cmai-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
.w-cmai-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); font-size: 12.5px; }
.w-cmai-c b { display: block; font-size: 13px; }
.w-cmai-c .f { font-family: var(--mono); color: var(--text); margin: 2px 0; }
.w-cmai-c span { color: var(--text-3); font-size: 11.5px; }
.w-cmai-n { margin-top: 8px; font-size: 12.5px; color: var(--text-3); }
` }));
  const P = [
    ['BlackRock', 'listed', '$15.5tn AUM · 30 Sep 2026', 'iShares ETFs; Aladdin platform'],
    ['Vanguard', 'client', '≈$12tn · 31 Dec 2025', 'owned by its funds; index at cost'],
    ['Fidelity Investments', 'private', '$7.8tn managed · 30 Jun 2026', 'also broker and recordkeeper'],
    ['State Street IM', 'bank', '$6.31tn AUM · 30 Sep 2026', 'SPDR ETFs; inside a custody bank'],
    ['J.P. Morgan AWM', 'bank', '$5.2tn AUM · 30 Sep 2026', 'division of a listed bank'],
    ['Capital Group', 'private', '>$3.6tn · 30 Jun 2026', 'employee-owned; active funds'],
    ['Amundi', 'listed', '≈€2.58tn · 30 Sep 2026', 'Europe’s largest; Crédit Agricole majority'],
    ['T. Rowe Price', 'listed', '$1.86tn AUM · 30 Sep 2026', 'active; retirement-heavy'],
    ['SBI Mutual Fund', 'bank', '≈₹12.57 lakh cr avg · Apr–Jun 2026', 'India’s largest AMC; SBI and Amundi'],
    ['HDFC AMC', 'listed', '≈₹9.35 lakh cr avg · Apr–Jun 2026', 'listed Indian AMC']
  ];
  const F = [['all', 'All'], ['listed', 'Listed'], ['client', 'Client-owned'], ['private', 'Private'], ['bank', 'Bank-owned']];
  const NOTE = { all: 'Ten managers, four ownership models. Figures are each firm’s own published number for the period shown.', listed: 'Listed firms publish audited quarterly results, including flows and fee rates.', client: 'No outside shareholders: profit goes back to fund investors as lower fees.', private: 'No stock price and no 10-K: figures come from what the firm chooses to publish.', bank: 'The manager is a division or subsidiary; its results sit inside the bank’s segment reporting.' };
  let cur = 'all';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Ownership model' });
  const grid = el('div', { class: 'w-cmai-g' }), note = el('div', { class: 'w-cmai-n', 'aria-live': 'polite' });
  const bs = F.map(([k, t]) => { const b = el('button', { text: t }); b.addEventListener('click', () => { cur = k; draw(); }); seg.append(b); return [k, b]; });
  function draw() {
    bs.forEach(([k, b]) => { b.classList.toggle('on', k === cur); b.setAttribute('aria-pressed', String(k === cur)); });
    grid.innerHTML = '';
    P.filter((p) => cur === 'all' || p[1] === cur).forEach((p) => grid.append(el('div', { class: 'w-cmai-c' }, el('b', { text: p[0] }), el('div', { class: 'f', text: p[2] }), el('span', { text: p[3] }))));
    note.textContent = NOTE[cur];
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Filter the large managers by who owns them.' }), el('div', { class: 'w-controls' }, seg), grid, note); draw();
});
