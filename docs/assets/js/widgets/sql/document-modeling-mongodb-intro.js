/* Beginner intro: three questions decide embed vs reference for each relationship. */
IA.widget('document-modeling-mongodb-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-dmmi-style')) document.head.append(el('style', { id: 'w-dmmi-style', html: `
.w-dmmi-row { display: grid; grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(0, 1fr)) minmax(0, 1fr); gap: 4px; font-size: 12.5px; align-items: center; border-bottom: 1px solid var(--border); padding: 5px 0; }
.w-dmmi-row.h { font-weight: 600; color: var(--text-3); font-size: 11.5px; }
.w-dmmi-row button { font-size: 12px; }
.w-dmmi-v { font-weight: 600; }
.w-dmmi-v.e { color: var(--ok); } .w-dmmi-v.r { color: var(--accent); }
` }));
  const REL = [['Order → line items', 1, 1, 0], ['Order → customer', 1, 1, 1], ['Post → comments', 0, 0, 0], ['User → addresses', 1, 1, 0], ['Product → reviews', 0, 0, 0]];
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Click yes/no to change an answer. The verdict is “embed” only when the data is read together, bounded and not shared.' }));
  const rows = [el('div', { class: 'w-dmmi-row h' }, el('span', { text: 'relationship' }), el('span', { text: 'read together?' }), el('span', { text: 'bounded?' }), el('span', { text: 'shared?' }), el('span', { text: 'verdict' }))];
  REL.forEach((r) => {
    const v = el('span', { class: 'w-dmmi-v' });
    const btns = [1, 2, 3].map((i) => { const b = el('button', { class: 'pill' }); b.addEventListener('click', () => { r[i] = r[i] ? 0 : 1; upd(); }); return b; });
    function upd() {
      btns.forEach((b, j) => { b.textContent = r[j + 1] ? 'yes' : 'no'; });
      const emb = r[1] && r[2] && !r[3];
      v.textContent = emb ? 'embed' : 'reference'; v.className = 'w-dmmi-v ' + (emb ? 'e' : 'r');
    }
    upd(); rows.push(el('div', { class: 'w-dmmi-row' }, el('span', { text: r[0] }), ...btns, v));
  });
  root.append(...rows, cap);
});
