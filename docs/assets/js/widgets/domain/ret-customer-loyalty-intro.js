/* Beginner intro: choose which evidence links records, and see good matches, missed matches and a wrong merge. */
IA.widget('ret-customer-loyalty-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rcli-style')) document.head.append(el('style', { id: 'w-rcli-style', html: `
.w-rcli-l { display: grid; gap: 5px; margin: 10px 0; }
.w-rcli-r { display: grid; grid-template-columns: 30px 1fr; gap: 8px; align-items: center; border: 1px solid var(--border); border-radius: 9px; padding: 5px 9px; background: var(--surface-2); font-size: 12.5px; color: var(--text); }
.w-rcli-r > b { font-family: var(--mono); text-align: center; border-radius: 6px; padding: 2px 0; background: var(--accent-soft); color: var(--accent); }
.w-rcli-r.bad { border-color: var(--err); } .w-rcli-r.bad > b { color: var(--err); }
.w-rcli-r small { display: block; color: var(--text-3); font-size: 11px; overflow-wrap: anywhere; }
` }));
  // channel, name, email, phone, address, true person
  const R = [
    ['Web guest order', 'A. Rao', 'asha@mail.example', '', '12 Elm St', 'Asha'], ['App account', 'Asha Rao', 'asha@mail.example', '555-0101', '12 Elm St', 'Asha'],
    ['Store sale', 'Asha', '', '555-0101', '', 'Asha'], ['Store sale', 'Arun Rao', '', '555-0199', '12 Elm St', 'Arun'], ['Service call', 'Mr Rao', 'arun@mail.example', '555-0199', '', 'Arun']
  ];
  const RULES = [['same email', (r) => r[2]], ['same phone', (r) => r[3]], ['same surname + address', (r) => (r[4] && /Rao/.test(r[1]) ? r[4] : '')]];
  const on = [false, false, false];
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Evidence that links records' });
  RULES.forEach((r, i) => seg.append(el('button', { text: r[0], onclick: () => { on[i] = !on[i]; draw(); } })));
  const list = el('div', { class: 'w-rcli-l' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    [...seg.children].forEach((b, i) => { b.classList.toggle('on', on[i]); b.setAttribute('aria-pressed', String(on[i])); });
    const p = R.map((_, i) => i), find = (x) => { while (p[x] !== x) x = p[x]; return x; };
    RULES.forEach((rule, k) => { if (on[k]) R.forEach((a, i) => R.forEach((b, j) => { if (j > i && rule[1](a) && rule[1](a) === rule[1](b)) p[find(j)] = find(i); })); });
    const ids = [...new Set(R.map((_, i) => find(i)))];
    const mixed = ids.filter((c) => new Set(R.filter((_, i) => find(i) === c).map((r) => r[5])).size > 1);
    list.innerHTML = '';
    R.forEach((r, i) => { const c = find(i); list.append(el('div', { class: 'w-rcli-r' + (mixed.includes(c) ? ' bad' : '') }, el('b', { text: 'C' + (ids.indexOf(c) + 1) }), el('div', {}, r[0] + ' · ' + r[1], el('small', { text: [r[2] || 'no email', r[3] || 'no phone', r[4] || 'no address'].join(' · ') })))); });
    const count = ids.length;
    cap.firstChild.textContent = `${count} customer${count === 1 ? '' : 's'} (the truth is 2: Asha and Arun). `
      + (mixed.length ? 'Red means a wrong merge: Arun is glued to Asha because they share a home. He would see her orders. Address is evidence of a household, not of a person.'
        : count === 2 ? 'Email and phone together link everything correctly, although no single identifier appears on every record.'
          : count === 5 ? 'Without any rule, every record is a stranger.' : 'Some records of the same person are still apart. Add another piece of evidence.');
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Switch on the evidence that may link two records. The C number is the customer each record belongs to.' }), seg, list, cap);
  draw();
});
