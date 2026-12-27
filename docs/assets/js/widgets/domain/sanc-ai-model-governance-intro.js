/* Beginner intro: assign each task to rules, a model or a person. */
IA.widget('sanc-ai-model-governance-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-saii-style')) document.head.append(el('style', { id: 'w-saii-style', html: `
.w-saii-q { border: 1px solid var(--border); border-radius: 12px; padding: 12px; background: var(--surface-2); font-size: 15px; font-weight: 600; margin: 8px 0; min-height: 48px; }
.w-saii-b { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.w-saii-b .right { border-color: var(--ok); color: var(--ok); } .w-saii-b .wrong { border-color: var(--err); color: var(--err); }
` }));
  const B = ['Fixed rule', 'Model, person checks', 'Person decides'];
  const T = [
    ['Does the score of this name reach the alert threshold?', 0, 'A versioned rule. It must give the same answer today and in five years.'],
    ['In which order should 300 alerts be read this morning?', 1, 'Ranking is a safe first use of a model: it changes the order and not the coverage.'],
    ['Do blocked owners together hold 50% or more?', 0, 'Arithmetic over the ownership graph. No judgement and no language model.'],
    ['Summarise 40 news articles about this customer, with sources.', 1, 'Good work for a language model. Each statement needs a quote that code can find in the source.'],
    ['Is this alert a true match, and may the cargo go?', 2, 'A named person decides, with a second one to confirm. The model may prepare the file.'],
    ['Release hold H-17 after two approvals.', 0, 'A command triggered by the recorded decision. No agent should own this function.']
  ];
  let i = 0, ok = 0, done = false;
  const q = el('div', { class: 'w-saii-q' }), bs = el('div', { class: 'w-saii-b' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary', text: 'Next ›' }); next.addEventListener('click', () => { i++; if (i >= T.length) { i = 0; ok = 0; } show(); });
  B.forEach((l, k) => { const b = el('button', { class: 'btn', text: l }); b.addEventListener('click', () => { if (done) return; done = true; const good = k === T[i][1]; if (good) ok++; bs.children[T[i][1]].classList.add('right'); if (!good) b.classList.add('wrong'); cap.className = 'caption ' + (good ? 'ok' : 'warn'); cap.firstChild.textContent = T[i][2] + (i === T.length - 1 ? ` You had ${ok} of ${T.length}.` : ''); next.hidden = false; }); bs.append(b); });
  function show() { done = false; q.textContent = T[i][0]; [...bs.children].forEach((b) => b.classList.remove('right', 'wrong')); cap.className = 'caption'; cap.firstChild.textContent = `Task ${i + 1} of ${T.length}: who should do it?`; next.hidden = true; next.textContent = i === T.length - 1 ? '↺ Again' : 'Next ›'; }
  root.append(el('div', { class: 'tiny', text: 'Six tasks from a compliance desk. Choose who should do each one.' }), q, bs, cap, el('div', { class: 'w-controls', style: { marginTop: '8px' } }, next)); show();
});
