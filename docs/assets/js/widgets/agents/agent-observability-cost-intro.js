/* Beginner intro: ten cases, two agents. The cheaper run is not always the cheaper solved case. */
IA.widget('agent-observability-cost-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-aobsi-style')) document.head.append(el('style', { id: 'w-aobsi-style', html: `
.w-aobsi { border: 1px solid var(--border); border-radius: 12px; background: var(--surface); padding: 10px 13px; margin-top: 8px; } .w-aobsi h5 { margin: 0; font-size: 14px; color: var(--text); display: flex; justify-content: space-between; gap: 8px; } .w-aobsi h5 b { font: 600 15px var(--mono); text-align: right; } .w-aobsi .cs { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; max-width: 420px; margin: 7px 0; } .w-aobsi .cs span { text-align: center; border-radius: 6px; border: 1px solid var(--border); padding: 3px 0; font-size: 14px; }
.w-aobsi .br { display: flex; height: 16px; border-radius: 5px; overflow: hidden; } .w-aobsi .br i:first-child { background: var(--accent); } .w-aobsi .br i:last-child { background: var(--k-service); }
` }));
  const S = { ok: 6, person: 20 }, A = [{ n: 'Large model, 4 units per run', run: 4, ok: () => 9 }, { n: 'Small model, 1 unit per run', run: 1, ok: () => S.ok }];
  const box = el('div'), v1 = el('b'), v2 = el('b'), i1 = el('input', { type: 'range', min: 1, max: 10, value: S.ok, 'aria-label': 'Cases solved by the small model' }), i2 = el('input', { type: 'range', min: 0, max: 40, value: S.person, 'aria-label': 'Cost of a person per case' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  i1.addEventListener('input', () => { S.ok = +i1.value; draw(); }); i2.addEventListener('input', () => { S.person = +i2.value; draw(); });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', text: 'Ten cases. What the agent does not solve, a person does. Move the sliders. The numbers are examples.' }), el('div', { class: 'w-controls', style: { margin: '8px 0 0' } }, el('label', {}, 'Small model solves', i1, v1), el('label', {}, 'A person costs per case', i2, v2)), box, el('div', { class: 'tiny', style: { marginTop: '6px' }, html: '<span style="color:var(--accent)">■</span> model runs &nbsp; <span style="color:var(--k-service)">■</span> people' })), cap);
  function draw() {
    v1.textContent = S.ok + ' of 10'; v2.textContent = S.person + ' units'; box.innerHTML = '';
    const R = A.map((a) => { const ok = a.ok(), runs = a.run * 10, ppl = (10 - ok) * S.person; return { ok, runs, ppl, per: (runs + ppl) / 10 }; }), max = Math.max(...R.map((r) => r.runs + r.ppl));
    R.forEach((r, i) => box.append(el('div', { class: 'w-aobsi' }, el('h5', {}, A[i].n, el('b', { text: r.per.toFixed(1) + ' per closed case' })), el('div', { class: 'cs' }, ...Array.from({ length: 10 }, (_, j) => el('span', { text: j < r.ok ? '🤖' : '🧑', title: j < r.ok ? 'solved by the agent' : 'done by a person' }))), el('div', { class: 'br' }, el('i', { style: { width: r.runs / max * 100 + '%' } }), el('i', { style: { width: r.ppl / max * 100 + '%' } })))));
    const d = R[1].per - R[0].per; cap.className = 'caption ' + (d > 0.05 ? 'warn' : 'ok');
    cap.firstChild.textContent = Math.abs(d) < 0.05 ? 'Equal. This is the break-even point.' : d > 0 ? 'A run with the small model costs a quarter, but a closed case costs more, because people do the rest.' : 'Here the small model wins also with people included. So the answer depends on the solved rate and on what an open case costs.';
  }
  draw();
});
