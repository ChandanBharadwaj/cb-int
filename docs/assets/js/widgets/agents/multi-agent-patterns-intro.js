/* Start here: four questions, one recommendation. Every answer changes the proposed pattern. */
IA.widget('multi-agent-patterns-intro', (root, ctx) => {
  const { el } = ctx;
  const Q = [['known', 'I can write down the steps in advance'], ['indep', 'Parts can be worked on at the same time'], ['big', 'One part needs a lot of reading, but the result is short'], ['rights', 'Parts need different rights or belong to different owners']];
  const a = { known: false, indep: false, big: false, rights: false };
  const out = el('div', { style: { border: '2px solid var(--accent)', borderRadius: '10px', padding: '10px 12px', background: 'var(--surface-2)', marginTop: '10px' }, 'aria-live': 'polite' });
  function rec() {
    if (a.known && a.indep) return ['Parallel calls from your code', 'You know the parts, so no model has to plan them. Start the calls in code, limit how many run at once, and merge typed results.'];
    if (a.known) return ['A workflow in code', 'A chain or a router with single model calls. It is cheap and easy to test, and each step can be checked.'];
    if (a.indep) return ['Orchestrator and workers', 'The parts are found at run time and do not need each other. The lead writes briefs and is the only writer.'];
    if (a.big) return ['One agent with a subagent as a tool', 'The subagent does the reading in its own context and returns ten lines. The main agent keeps the overview.'];
    if (a.rights) return ['One agent, separate services', 'Put the border into the tools: own identity and checks for each service. Use a second agent only if the other side really works on its own.'];
    return ['One agent', 'No reason to split yet. Improve tools, context and checks first, and measure this version as your baseline.'];
  }
  function draw() {
    const [t, d] = rec(); out.innerHTML = '';
    out.append(el('div', { style: { fontWeight: 700, color: 'var(--accent)' }, text: t }), el('div', { style: { fontSize: '13.5px', marginTop: '4px' }, text: d }));
    if (a.rights && (a.known || a.indep || a.big)) out.append(el('div', { style: { fontSize: '13.5px', marginTop: '4px' }, text: 'Also: give each part its own identity and only the tools it needs. Across company borders, A2A is an option.' }));
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Tick what is true for your task:' }));
  Q.forEach(([k, t]) => { const i = el('input', { type: 'checkbox' }); i.addEventListener('change', () => { a[k] = i.checked; draw(); }); root.append(el('label', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', margin: '5px 0', fontSize: '13.5px' } }, i, el('span', { text: t }))); });
  root.append(out); draw();
});
