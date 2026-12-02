/* Beginner intro: checkout lanes. Partitions = lanes, consumers = cashiers; extra cashiers idle. */
IA.widget('kafka-in-production-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-kipi-style')) document.head.append(el('style', { id: 'w-kipi-style', html: `
.w-kipi-l { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.w-kipi-lane { border: 1px solid var(--border); border-radius: 10px; padding: 6px 10px; background: var(--surface-2); text-align: center; font-size: 12.5px; min-width: 70px; }
.w-kipi-lane .c { font-size: 18px; }
.w-kipi-lane.idle { border-style: dashed; opacity: .6; }
` }));
  let n = 2;
  const box = el('div', { class: 'w-kipi-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const minus = el('button', { class: 'btn', text: '− cashier' }), plus = el('button', { class: 'btn primary', text: '+ cashier' });
  function draw() {
    box.innerHTML = '';
    for (let i = 0; i < 4; i++) { const owners = []; for (let c = 0; c < n; c++) if (c % 4 === i && c < 4) owners.push(c); box.append(el('div', { class: 'w-kipi-lane' }, el('div', { text: 'lane p' + i }), el('div', { class: 'c', text: n > i ? '🧑‍💼' : (n ? '↪' : '—') }), el('div', { class: 'tiny', text: n > i ? 'cashier ' + i : 'shared with cashier ' + (i % n) }))); }
    for (let c = 4; c < n; c++) box.append(el('div', { class: 'w-kipi-lane idle' }, el('div', { text: 'no lane' }), el('div', { class: 'c', text: '🧍' }), el('div', { class: 'tiny', text: 'cashier ' + c + ' idle' })));
    cap.firstChild.textContent = n < 4 ? `${n} cashiers cover 4 lanes: some cashiers serve two lanes. Adding one helps.` : n === 4 ? '4 cashiers, 4 lanes: maximum parallelism.' : `${n - 4} cashier(s) have no lane. More consumers than partitions = idle consumers.`;
  }
  minus.addEventListener('click', () => { n = Math.max(1, n - 1); draw(); });
  plus.addEventListener('click', () => { n = Math.min(6, n + 1); draw(); });
  root.append(box, el('div', { class: 'w-controls', style: { marginTop: '10px', justifyContent: 'center' } }, minus, plus), cap); draw();
});
