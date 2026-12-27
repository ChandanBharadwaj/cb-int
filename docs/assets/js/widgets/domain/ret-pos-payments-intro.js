/* Beginner intro: build a cart, pick a tax rate, see subtotal, taxable base, tax and total. Integer cents throughout. */
IA.widget('ret-pos-payments-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rppi-style')) document.head.append(el('style', { id: 'w-rppi-style', html: `
.w-rppi-items { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.w-rppi-r { border: 1px dashed var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); font-family: var(--mono); font-size: 12.5px; max-width: 360px; }
.w-rppi-r div { display: flex; justify-content: space-between; gap: 10px; }
.w-rppi-r .x { color: var(--text-3); }
.w-rppi-r .t { border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; font-weight: 700; color: var(--accent); }
` }));
  const ITEMS = [['Phone', 79999, true], ['Case', 3999, true], ['Gift card', 2500, false]];
  const RATES = [['0%', 0], ['6%', 6000], ['8.875%', 8875]]; // thousandths of a percent
  const on = [true, true, false]; let rate = 8875;
  const money = (c) => (c / 100).toFixed(2);
  const items = el('div', { class: 'w-rppi-items seg', role: 'group', 'aria-label': 'Items in the cart' });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Sales tax rate' });
  const rec = el('div', { class: 'w-rppi-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  ITEMS.forEach(([name, cents, taxable], i) => {
    const b = el('button', { text: name + ' ' + money(cents), class: on[i] ? 'on' : '', 'aria-pressed': String(on[i]) });
    b.addEventListener('click', () => { on[i] = !on[i]; b.classList.toggle('on', on[i]); b.setAttribute('aria-pressed', String(on[i])); draw(); });
    items.append(b);
  });
  RATES.forEach(([label, r]) => {
    const b = el('button', { text: 'tax ' + label, class: r === rate ? 'on' : '', 'aria-pressed': String(r === rate) });
    b.addEventListener('click', () => { rate = r; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    let sub = 0, base = 0;
    rec.innerHTML = '';
    ITEMS.forEach(([name, cents, taxable], i) => { if (!on[i]) return; sub += cents; if (taxable) base += cents; rec.append(el('div', {}, el('span', { text: name + (taxable ? '' : ' (not taxed)') }), el('span', { text: money(cents) }))); });
    const tax = Math.round(base * rate / 100000);
    rec.append(el('div', { class: 'x' }, el('span', { text: 'Subtotal' }), el('span', { text: money(sub) })),
      el('div', { class: 'x' }, el('span', { text: 'Tax on ' + money(base) }), el('span', { text: money(tax) })),
      el('div', { class: 't' }, el('span', { text: 'Total = tenders needed' }), el('span', { text: money(sub + tax) })));
    cap.firstChild.textContent = sub === 0 ? 'The cart is empty. Add an item.'
      : `Subtotal ${money(sub)}. Only ${money(base)} is taxable${on[2] ? ' because a gift card is stored value, not goods' : ''}, so tax is ${money(tax)} and the customer must tender exactly ${money(sub + tax)} in total, by any mix of cash, card and credits.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Toggle items in and out of the cart and switch the tax rate.' }), items, seg, el('div', { style: { height: '8px' } }), rec, cap);
  draw();
});
