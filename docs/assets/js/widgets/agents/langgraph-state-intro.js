/* Start here: which merge rule does a state key get? Two parallel nodes write, the rule decides. */
IA.widget('langgraph-state-intro', (root, ctx) => {
  const { el } = ctx;
  const mono = { fontFamily: 'var(--mono)', fontSize: '12.5px', overflowWrap: 'anywhere' };
  const R = {
    'no reducer': { d: 'findings: list', a: '["policy ok"]', b: '["duplicate ok"]', old: '["received"]', out: 'InvalidUpdateError', bad: true, t: 'Two values in one step and no rule. LangGraph refuses to guess. With only one writer per step, the new value would replace the old one.' },
    'append': { d: 'findings: Annotated[list, operator.add]', a: '["policy ok"]', b: '["duplicate ok"]', old: '["received"]', out: '["received", "policy ok", "duplicate ok"]', t: 'Each update is added to the list. Good for findings and events. The list only grows, so somebody has to limit it.' },
    'maximum': { d: 'risk: Annotated[int, max]', a: '2', b: '5', old: '1', out: '5', t: 'Any function with two arguments works. The highest risk wins, whatever finished first.' },
    'by id': { d: 'messages: Annotated[list, add_messages]', a: '[id 1: "Hello"]', b: '[id 2: "edited"]', old: '[id 2: "draft"]', out: '[id 2: "edited", id 1: "Hello"]', t: 'A known id replaces the old entry, a new id is appended. That is why messages need stable ids.' }
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Merge rule' });
  const box = (t) => { const v = el('div', { style: mono }); return [el('div', { style: { border: '1px solid var(--border)', borderRadius: '10px', padding: '8px 10px', background: 'var(--surface-2)', minWidth: 0 } }, el('div', { class: 'tiny', text: t }), v), v]; };
  const [b1, old] = box('old state'), [b2, a] = box('node policy returns'), [b3, b] = box('node duplicate returns'), [b4, out] = box('new state after the step');
  const decl = el('div', { style: { ...mono, margin: '10px 0 8px' } });
  const t = el('div', { style: { marginTop: '8px', fontSize: '13.5px' }, 'aria-live': 'polite' });
  const show = (k) => {
    const x = R[k]; [...seg.children].forEach((n) => { n.classList.toggle('on', n.textContent === k); n.setAttribute('aria-pressed', String(n.textContent === k)); });
    decl.textContent = x.d; old.textContent = x.old; a.textContent = x.a; b.textContent = x.b; out.textContent = x.out;
    out.style.color = x.bad ? 'var(--err)' : 'var(--ok)'; b4.style.borderColor = x.bad ? 'var(--err)' : 'var(--ok)'; t.textContent = x.t;
  };
  Object.keys(R).forEach((k) => { const n = el('button', { type: 'button', text: k }); n.addEventListener('click', () => show(k)); seg.append(n); });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Two nodes write the same key in the same step. Choose the merge rule:' }), seg, decl,
    el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '8px' } }, b1, b2, b3, b4), t);
  show('no reducer');
});
