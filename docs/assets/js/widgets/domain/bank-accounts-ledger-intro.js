/* Beginner intro: ledger vs available balance through a card authorisation and its later settlement. */
IA.widget('bank-accounts-ledger-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bali-style')) document.head.append(el('style', { id: 'w-bali-style', html: `
.w-bali-g { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.w-bali-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); text-align: center; font-size: 12px; color: var(--text-3); }
.w-bali-c b { display: block; font-family: var(--mono); font-size: 20px; color: var(--text); }
.w-bali-c.chg { border-color: var(--accent); } .w-bali-c.chg b { color: var(--accent); }
` }));
  const S = [
    [100, 0, 'Ann has 100 booked on her account. Nothing is pending, so all of it is available.', []],
    [100, 40, 'Ann pays 40 by card in a shop. The bank authorises it and places a hold. Nothing is booked yet, but 40 is no longer available.', [1, 2]],
    [100, 40, 'She tries to pay 70 somewhere else. Available is only 60, so it is declined, although the ledger balance still says 100.', []],
    [60, 0, 'Two days later the merchant’s clearing entry arrives. The 40 is booked (ledger balance falls) and the hold is released. Available stays 60.', [0, 1]]
  ];
  let i = 0;
  const g = el('div', { class: 'w-bali-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = el('button', { class: 'btn primary' });
  function draw() {
    const [ledger, holds, t, chg] = S[i];
    g.innerHTML = '';
    [['Ledger (booked)', ledger], ['Holds', holds], ['Available', ledger - holds]].forEach(([l, v], k) => g.append(el('div', { class: 'w-bali-c' + (chg.includes(k) ? ' chg' : '') }, el('b', { text: String(v) }), l)));
    cap.firstChild.textContent = t;
    btn.textContent = i === S.length - 1 ? '↺ Start again' : 'Next ›';
  }
  btn.addEventListener('click', () => { i = (i + 1) % S.length; draw(); });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Press Next to follow one card payment. available = ledger − holds.' }), g, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
