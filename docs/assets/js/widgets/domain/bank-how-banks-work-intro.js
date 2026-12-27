/* Beginner intro: step through deposit -> loan -> interest -> loss and watch the two sides of the balance sheet. */
IA.widget('bank-how-banks-work-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bhwi-style')) document.head.append(el('style', { id: 'w-bhwi-style', html: `
.w-bhwi-g { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.w-bhwi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px 10px; background: var(--surface-2); }
.w-bhwi-c h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-bhwi-r { display: flex; justify-content: space-between; font-family: var(--mono); font-size: 12.5px; padding: 2px 0; }
.w-bhwi-r.tot { border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; font-weight: 700; }
.w-bhwi-r.chg { color: var(--accent); }
` }));
  // [caption, assets{cash, loans}, liabilities{deposits, equity}, changed keys]
  const steps = [
    ['Owners start the bank with 10 of their own money. That is equity.', { Cash: 10, Loans: 0 }, { Deposits: 0, Equity: 10 }, ['Cash', 'Equity']],
    ['Customers deposit 100. The bank holds more cash and owes the customers 100.', { Cash: 110, Loans: 0 }, { Deposits: 100, Equity: 10 }, ['Cash', 'Deposits']],
    ['The bank lends 90 and keeps 20 liquid. Cash becomes loans; the right side does not change.', { Cash: 20, Loans: 90 }, { Deposits: 100, Equity: 10 }, ['Cash', 'Loans']],
    ['A year passes. Borrowers pay 5% (4.5), depositors get 1.5% (1.5). The 3.0 difference is profit and adds to equity.', { Cash: 23, Loans: 90 }, { Deposits: 100, Equity: 13 }, ['Cash', 'Equity']],
    ['One borrower defaults on 8. The loan is written down. Deposits are still owed in full, so equity takes the loss.', { Cash: 23, Loans: 82 }, { Deposits: 100, Equity: 5 }, ['Loans', 'Equity']]
  ];
  let i = 0;
  const A = el('div', { class: 'w-bhwi-c' }), L = el('div', { class: 'w-bhwi-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary', text: 'Next step ›' });
  function col(box, title, obj, chg) {
    box.innerHTML = ''; box.append(el('h5', { text: title }));
    let tot = 0;
    for (const k in obj) { tot += obj[k]; box.append(el('div', { class: 'w-bhwi-r' + (chg.includes(k) ? ' chg' : '') }, el('span', { text: k }), el('span', { text: String(obj[k]) }))); }
    box.append(el('div', { class: 'w-bhwi-r tot' }, el('span', { text: 'Total' }), el('span', { text: String(tot) })));
  }
  function draw() {
    const [t, a, l, chg] = steps[i];
    col(A, 'Assets (what the bank has)', a, chg); col(L, 'Liabilities + equity (who it belongs to)', l, chg);
    cap.firstChild.textContent = `${i + 1}/${steps.length}: ${t} Both sides always have the same total.`;
    btn.textContent = i === steps.length - 1 ? '↺ Start again' : 'Next step ›';
  }
  btn.addEventListener('click', () => { i = (i + 1) % steps.length; draw(); });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Press the button to build a bank in five steps. Changed lines are highlighted.' }), el('div', { class: 'w-bhwi-g' }, A, L), el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
