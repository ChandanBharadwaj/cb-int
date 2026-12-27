/* Beginner intro: the same wrong call, answered in two ways. */
IA.widget('agent-tool-design-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-atdi-style')) document.head.append(el('style', { id: 'w-atdi-style', html: `
.w-atdi-l { display: grid; gap: 6px; margin: 10px 0; min-height: 210px; align-content: start; }
.w-atdi-r { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); font-size: 13px; max-width: 92%; overflow-wrap: anywhere; }
.w-atdi-r code { background: none; border: 0; padding: 0; font-size: 12px; }
.w-atdi-r.tool { justify-self: end; border-color: var(--accent); }
.w-atdi-r.bad { border-color: var(--err); } .w-atdi-r.ok { border-color: var(--ok); }
` }));
  const T = {
    code: [['m', 'find_held_payments(hold_reason="name match")'], ['bad', '400 Bad Request'], ['m', 'find_held_payments(hold_reason="Name Match")'], ['bad', '400 Bad Request'], ['m', 'find_held_payments(hold_reason="name-match")'], ['bad', '400 Bad Request'], ['say', 'Sorry, I cannot access the payment system.']],
    dir: [['m', 'find_held_payments(hold_reason="name match")'], ['bad', 'hold_reason must be one of NAME_MATCH, LIMIT, MISSING_DATA. Did you mean NAME_MATCH?'], ['m', 'find_held_payments(hold_reason="NAME_MATCH")'], ['ok', '2 cases: PC-1042 Nordwind GmbH, PC-1047 Alma Foods. Last page.'], ['say', 'Two payments are on hold because of a name match.']]
  };
  let mode = 'code', n = 1;
  const list = el('div', { class: 'w-atdi-l' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary', onclick: () => { n = n >= T[mode].length ? 1 : n + 1; draw(); } });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Error style' }, [['Error: status code', 'code'], ['Error: directions', 'dir']].map(([t, v]) => el('button', { text: t, 'data-v': v, onclick: () => { mode = v; n = 1; draw(); } })));
  function draw() {
    [...seg.children].forEach((b) => { const o = b.dataset.v === mode; b.classList.toggle('on', o); b.setAttribute('aria-pressed', String(o)); });
    list.innerHTML = '';
    T[mode].slice(0, n).forEach(([k, t]) => list.append(el('div', { class: 'w-atdi-r' + (k === 'bad' ? ' tool bad' : k === 'ok' ? ' tool ok' : '') }, el('div', { class: 'tiny', text: k === 'm' ? 'model calls' : k === 'say' ? 'model answers the user' : 'tool answers' }), k === 'say' ? t : el('code', { text: t }))));
    const end = n >= T[mode].length;
    next.textContent = end ? '↺ Again' : 'Next ›';
    cap.className = 'caption' + (end ? (mode === 'code' ? ' err' : ' ok') : '');
    cap.firstChild.textContent = !end ? 'User: “Which payments are on hold because of a name match?”'
      : mode === 'code' ? 'Three calls, no answer. The model was not stupid: nobody told it the allowed values.' : 'Two calls and a correct answer. The model is the same. Only the error text changed.';
  }
  root.append(el('div', { class: 'tiny', text: 'The model makes the same small mistake. Compare what the tool says back.' }), el('div', { class: 'w-controls', style: { flexWrap: 'wrap' } }, seg, next), list, cap);
  draw();
});
