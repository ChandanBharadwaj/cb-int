/* Beginner intro: take a control code apart. */
IA.widget('sanc-export-controls-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-seci-style')) document.head.append(el('style', { id: 'w-seci-style', html: `
.w-seci-c { display: flex; gap: 6px; justify-content: center; margin: 12px 0 8px; }
.w-seci-c button { font-family: var(--mono); font-size: 26px; font-weight: 700; padding: 8px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); cursor: pointer; }
.w-seci-c button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.w-seci-d { border: 1px solid var(--border); border-radius: 12px; padding: 9px 12px; background: var(--surface-2); font-size: 13.5px; }
.w-seci-d b { color: var(--accent); }
` }));
  const K = [
    ['Machine tool', ['2', 'B', '001'], ['Category 2: materials processing.', 'Group B: test, inspection and production equipment. The machine makes other things.', 'Entry 001, in the range that comes from national-security controls. The sub-paragraphs hold the accuracy limits.'], 'A machine with less accuracy than the limits can fall outside this entry. The code belongs to the parameters and not to the word “lathe”.'],
    ['Its drawings', ['2', 'E', '001'], ['Category 2: the same technology area as the machine.', 'Group E: technology, which means the knowledge needed to develop, produce or use the item.', 'Entry 001: technology to develop certain items of this category.'], 'An e-mail with this drawing is an export, although no truck moves.'],
    ['A chip', ['3', 'A', '001'], ['Category 3: electronics.', 'Group A: equipment, assemblies and components.', 'Entry 001, a long list with speed, temperature and radiation limits.'], 'Many ordinary chips do not reach these limits. They can still be on a high-priority list because of diversion risk.'],
    ['A bolt', ['EAR99'], ['Subject to the US rules but not described on the control list.'], 'Usually no licence. But destination, end user and end use must still be checked.']
  ];
  let i = 0, j = 1;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Item' }), code = el('div', { class: 'w-seci-c' }), det = el('div', { class: 'w-seci-d', 'aria-live': 'polite' });
  K.forEach(([n], k) => { const b = el('button', { text: n }); b.addEventListener('click', () => { i = k; j = 0; draw(); }); seg.append(b); });
  function draw() {
    [...seg.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    const [, parts, txt, note] = K[i]; code.innerHTML = '';
    parts.forEach((p, k) => { const b = el('button', { text: p, class: k === j ? 'on' : '', 'aria-pressed': String(k === j) }); b.addEventListener('click', () => { j = k; draw(); }); code.append(b); });
    det.innerHTML = ''; det.append(el('b', { text: parts[j] + ' ' }), txt[j], el('div', { class: 'tiny', style: { marginTop: '6px' }, text: note }));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick an item, then click each part of its control code (US style; the EU list uses the same pattern).' }), seg, code, det); draw();
});
