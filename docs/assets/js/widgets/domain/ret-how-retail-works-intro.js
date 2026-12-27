/* Beginner intro: the same profit read as markup (on cost) and margin (on price). */
IA.widget('ret-how-retail-works-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rhwi-style')) document.head.append(el('style', { id: 'w-rhwi-style', html: `
.w-rhwi-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px 14px; margin-bottom: 10px; }
.w-rhwi-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-rhwi-ctl b { color: var(--text); font-family: var(--mono); }
.w-rhwi-bar { display: flex; height: 26px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); font-size: 11.5px; font-family: var(--mono); }
.w-rhwi-bar div { display: flex; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; }
.w-rhwi-bar .c { background: var(--surface-2); color: var(--text-3); }
.w-rhwi-bar .p { background: var(--accent-soft); color: var(--accent); font-weight: 700; }
.w-rhwi-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.w-rhwi-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); text-align: center; }
.w-rhwi-k b { display: block; font-family: var(--mono); font-size: 17px; color: var(--text); }
` }));
  const S = { cost: 60, price: 100 };
  const bar = el('div', { class: 'w-rhwi-bar' }), k = el('div', { class: 'w-rhwi-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const mk = (key, label) => {
    const b = el('b', { text: '$' + S[key] }), inp = el('input', { type: 'range', min: key === 'cost' ? 10 : 20, max: key === 'cost' ? 150 : 200, step: 5, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; b.textContent = '$' + S[key]; draw(); });
    return el('label', {}, label + ' ', b, inp);
  };
  function draw() {
    const profit = S.price - S.cost;
    bar.innerHTML = ''; k.innerHTML = '';
    if (profit <= 0) {
      bar.append(el('div', { class: 'c', style: { width: '100%' }, text: 'price ' + S.price + ' does not cover cost ' + S.cost }));
      cap.firstChild.textContent = 'The price is not above the cost, so there is no gross profit. Lower the cost or raise the price.';
      return;
    }
    bar.append(el('div', { class: 'c', style: { width: 100 * S.cost / S.price + '%' }, text: 'cost ' + S.cost }), el('div', { class: 'p', style: { width: 100 * profit / S.price + '%' }, text: '+' + profit }));
    const mu = (100 * profit / S.cost).toFixed(1), mg = (100 * profit / S.price).toFixed(1);
    k.append(el('div', {}, el('b', { text: mu + '%' }), 'markup = profit ÷ cost'), el('div', {}, el('b', { text: mg + '%' }), 'margin = profit ÷ price'));
    cap.firstChild.textContent = `Profit is ${profit}. Divided by the cost of ${S.cost} it is a ${mu}% markup; divided by the price of ${S.price} it is a ${mg}% margin. Same money, two bases, and the markup is always the larger number.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Move cost and price. Both percentages describe the same profit.' }),
    el('div', { class: 'w-rhwi-ctl' }, mk('cost', 'Cost'), mk('price', 'Price')), bar, k, cap);
  draw();
});
