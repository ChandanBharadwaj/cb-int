/* Beginner intro: one product decomposes into services and then resources. */
IA.widget('tel-bss-oss-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tboi-style')) document.head.append(el('style', { id: 'w-tboi-style', html: `
.w-tboi-r { display: grid; grid-template-columns: 74px 1fr; gap: 6px 8px; align-items: center; margin: 8px 0; font-size: 12.5px; }
.w-tboi-r > span { color: var(--text-3); font-weight: 700; font-size: 11.5px; text-transform: uppercase; }
.w-tboi-c { display: flex; flex-wrap: wrap; gap: 5px; }
.w-tboi-c b { font-weight: 600; font-family: var(--mono); font-size: 12px; padding: 4px 7px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }
.w-tboi-r.on .w-tboi-c b { border-color: var(--accent); background: var(--accent-soft); }
` }));
  const P = {
    plan: ['Unlimited plan', ['voice', 'data + policy', 'messaging'], ['MSISDN', 'SIM profile (IMSI)', 'core subscriber record', 'policy profile']],
    hot: ['Hotspot add-on', ['tethering'], ['policy profile change']],
    home: ['Home internet', ['fixed wireless data'], ['SIM profile (IMSI)', 'core subscriber record', 'gateway device', 'address eligibility']]
  };
  let cur = 'plan';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Product' });
  const body = el('div'), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  Object.entries(P).forEach(([id, [label]]) => {
    const b = el('button', { text: label, class: id === cur ? 'on' : '', 'aria-pressed': String(id === cur) });
    b.addEventListener('click', () => { cur = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const [name, sv, rs] = P[cur];
    body.innerHTML = '';
    [['Product', [name]], ['Services', sv], ['Resources', rs]].forEach(([h, items], i) =>
      body.append(el('div', { class: 'w-tboi-r' + (i === 0 ? ' on' : '') }, el('span', { text: h }), el('div', { class: 'w-tboi-c' }, ...items.map((t) => el('b', { text: t })))))
    );
    cap.firstChild.textContent = `The customer buys 1 product. It needs ${sv.length} service${sv.length > 1 ? 's' : ''} and ${rs.length} resource${rs.length > 1 ? 's' : ''}. Billing only sees the top row; the network only sees the bottom row. Order management keeps the three rows linked.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a product to see what it becomes on the way to the network.' }), seg, body, cap); draw();
});
