/* Beginner intro: N applications x M systems as direct wires, or through one shared contract. */
IA.widget('mcp-protocol-intro', (root, ctx) => {
  const { el, svg } = ctx;
  let n = 3, m = 3, mcp = false;
  const stage = el('div', { style: { maxWidth: '460px', margin: '0 auto' } });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const num = (label, get, set) => {
    const out = el('b', { text: String(get()) });
    const b = (d, name) => el('button', { class: 'btn', text: d < 0 ? '−' : '+', 'aria-label': `${name} ${label}`, onclick: () => { set(Math.max(1, Math.min(5, get() + d))); out.textContent = get(); draw(); } });
    return el('span', { class: 'pill', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, `${label} `, b(-1, 'fewer'), out, b(1, 'more'));
  };
  const sw = el('div', { class: 'seg' }, [['Direct', false], ['With MCP', true]].map(([t, v]) => el('button', { text: t, class: v === mcp ? 'on' : '', 'aria-pressed': String(v === mcp), onclick: (e) => { mcp = v; [...sw.children].forEach((c) => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); draw(); } })));
  function draw() {
    const H = 210, y = (i, k) => 28 + (k === 1 ? 77 : (i * 154) / (k - 1));
    const s = svg('svg', { viewBox: `0 0 360 ${H}`, width: '100%', role: 'img', 'aria-label': `${n} applications and ${m} systems, ${mcp ? n + m : n * m} pieces of work` });
    const line = (x1, y1, x2, y2) => s.append(svg('line', { x1, y1, x2, y2, stroke: mcp ? 'var(--accent)' : 'var(--edge-active)', 'stroke-width': 1.5, opacity: 0.8 }));
    const box = (x, yy, t) => { s.append(svg('rect', { x, y: yy - 13, width: 76, height: 26, rx: 7, fill: 'var(--surface-2)', stroke: 'var(--border)' })); const tx = svg('text', { x: x + 38, y: yy + 4, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--text)' }); tx.textContent = t; s.append(tx); };
    for (let i = 0; i < n; i++) if (mcp) line(80, y(i, n), 152, 105); else for (let j = 0; j < m; j++) line(80, y(i, n), 280, y(j, m));
    if (mcp) for (let j = 0; j < m; j++) line(208, 105, 280, y(j, m));
    for (let i = 0; i < n; i++) box(4, y(i, n), ['Chat app', 'IDE', 'Agent', 'Batch', 'Mobile'][i]);
    for (let j = 0; j < m; j++) box(280, y(j, m), ['Payments', 'Tickets', 'Wiki', 'Git', 'CRM'][j]);
    if (mcp) { s.append(svg('rect', { x: 152, y: 88, width: 56, height: 34, rx: 9, fill: 'var(--accent-soft)', stroke: 'var(--accent)' })); const t = svg('text', { x: 180, y: 109, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--text)' }); t.textContent = 'MCP'; s.append(t); }
    stage.innerHTML = ''; stage.append(s);
    cap.firstChild.textContent = mcp
      ? `${n} clients + ${m} servers = ${n + m} pieces of work. MCP is a contract, not a box in the middle: each application still connects to each server it needs.`
      : `${n} × ${m} = ${n * m} separate integrations, each with its own format, login and errors.`;
  }
  root.append(el('div', { class: 'tiny', text: 'Add applications and systems, then switch to MCP.' }),
    el('div', { class: 'w-controls', style: { flexWrap: 'wrap' } }, num('Applications', () => n, (v) => { n = v; }), num('Systems', () => m, (v) => { m = v; }), sw), stage, cap);
  draw();
});
