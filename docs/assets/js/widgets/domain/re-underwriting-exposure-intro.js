/* Beginner intro: one industrial group reaches the reinsurer through several contracts. */
IA.widget('re-underwriting-exposure-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reuei-style')) document.head.append(el('style', { id: 'w-reuei-style', html: `
.w-reuei-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 8px 0; }
.w-reuei-g button { text-align: left; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); padding: 8px 10px; font-size: 12.5px; cursor: pointer; }
.w-reuei-g button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-reuei-g b { display: block; font-size: 13px; } .w-reuei-g em { font-style: normal; font-family: var(--mono); color: var(--text-3); }
.w-reuei-b { position: relative; height: 26px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); overflow: hidden; display: flex; }
.w-reuei-b i { height: 100%; background: var(--accent); border-right: 2px solid var(--surface); transition: width .3s; }
.w-reuei-b.over i { background: var(--err); }
.w-reuei-b u { position: absolute; top: 0; bottom: 0; left: 60%; border-left: 2px dashed var(--text); }
` }));
  const C = [['Fire cover for plant 1', 'direct, “Acme Industries AG”', 20], ['Treaty of insurer North', '“ACME IND.”, one of 9 000 rows', 10], ['Treaty of insurer South', '“Acme Industrie”, per-risk layer', 3], ['Cyber policy', '“acme-group.example”', 8], ['Directors’ liability', '“Acme Holding”', 5]];
  const on = new Set([0]), MAX = 30;
  const g = el('div', { class: 'w-reuei-g' }), bar = el('div', { class: 'w-reuei-b', role: 'img' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  C.forEach(([n, s, x], i) => {
    const b = el('button', { class: on.has(i) ? 'on' : '', 'aria-pressed': String(on.has(i)), html: `<b>${n}</b>${s}<br><em>our share ${x}m</em>` });
    b.addEventListener('click', () => { on.has(i) ? on.delete(i) : on.add(i); b.classList.toggle('on', on.has(i)); b.setAttribute('aria-pressed', String(on.has(i))); draw(); });
    g.append(b);
  });
  function draw() {
    const t = [...on].reduce((a, i) => a + C[i][2], 0);
    bar.innerHTML = ''; [...on].sort().forEach((i) => bar.append(el('i', { style: { width: C[i][2] / 50 * 100 + '%' } })));
    bar.append(el('u')); bar.classList.toggle('over', t > MAX); bar.setAttribute('aria-label', `${t} million of ${MAX} million`);
    cap.firstChild.textContent = !on.size ? 'Nothing signed. Click a contract.' : t > MAX ? `Together ${t}m on one group, above the maximum of ${MAX}m. No single contract is larger than 20m, and no two use the same name. Only a common group id reveals it.`
      : `${t}m of ${MAX}m used on this group. Each contract passed its own check. Add more and watch the dashed line.`;
  }
  root.append(el('div', { class: 'tiny', text: 'One industrial group, five ways to our balance sheet. Click the contracts that were signed.' }), g, bar, cap); draw();
});
