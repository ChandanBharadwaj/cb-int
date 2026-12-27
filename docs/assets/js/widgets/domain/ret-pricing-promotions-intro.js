/* Beginner intro: the same $480 promotion as an instant discount or as 24 monthly bill credits, depending on how long the customer stays. */
IA.widget('ret-pricing-promotions-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rpri-style')) document.head.append(el('style', { id: 'w-rpri-style', html: `
.w-rpri-s { display: block; font-size: 12.5px; color: var(--text-3); margin: 8px 0; max-width: 420px; }
.w-rpri-s b { color: var(--text); font-family: var(--mono); }
.w-rpri-s input { width: 100%; }
.w-rpri-bar { display: flex; height: 22px; border-radius: 7px; overflow: hidden; border: 1px solid var(--border); background: var(--surface-2); margin: 8px 0; }
.w-rpri-bar div { background: var(--accent); opacity: .85; }
.w-rpri-k { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.w-rpri-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rpri-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
` }));
  let mode = 'credit', months = 10;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'How the promotion is paid' });
  [['credit', '24 monthly bill credits'], ['instant', 'Instant discount']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === mode ? 'on' : '', 'aria-pressed': String(id === mode) });
    b.addEventListener('click', () => { mode = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  const mb = el('b'), inp = el('input', { type: 'range', min: 0, max: 24, step: 1, value: months, 'aria-label': 'Months the customer stays' });
  inp.addEventListener('input', () => { months = +inp.value; draw(); });
  const bar = el('div', { class: 'w-rpri-bar', role: 'img' }, el('div')), k = el('div', { class: 'w-rpri-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    mb.textContent = months + (months === 24 ? ' months (full term)' : ' months');
    const got = mode === 'instant' ? 480 : 20 * months, lost = 480 - got;
    const owed = mode === 'instant' ? 10 * (24 - months) : 30 * (24 - months);
    bar.firstChild.style.width = 100 * got / 480 + '%';
    bar.setAttribute('aria-label', 'Promotion received: ' + got + ' of 480 dollars');
    k.innerHTML = '';
    [['$' + got, 'promotion received'], ['$' + lost, 'forfeited'], ['$' + owed, 'device balance due on leaving']].forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    cap.firstChild.textContent = mode === 'instant'
      ? `Instant: the phone is sold for 240 instead of 720 and financed at 10 a month. The operator has given away all 480 on day one. Leaving after ${months} months costs the customer only the ${owed} still owed on the phone.`
      : months === 24 ? 'Bill credits: 24 credits of 20 against 24 instalments of 30. The customer stayed the full term and received all 480. Net cost of the phone: 240.'
        : `Bill credits: the phone is financed at the full 720, 30 a month, and each bill carries a 20 credit. Leaving after ${months} months means ${months} × 20 = ${got} received, ${lost} of credits lost and ${owed} of instalments due. The promotion pays out only while the customer stays.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'A $720 phone with a $480 promotion. Switch how it is paid and drag how long the customer stays.' }),
    seg, el('label', { class: 'w-rpri-s' }, 'Customer stays ', mb, inp), bar, k, cap);
  draw();
});
