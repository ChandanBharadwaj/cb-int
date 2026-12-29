/* Beginner intro: tap a part of the request, see who wrote it, how often it changes and how far to trust it. */
IA.widget('agent-context-engineering-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-acei-style')) document.head.append(el('style', { id: 'w-acei-style', html: `
.w-acei { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 12px; } @media (max-width: 640px) { .w-acei { grid-template-columns: minmax(0, 1fr); } }
.w-acei button { display: flex; justify-content: space-between; gap: 8px; width: 100%; text-align: left; border: 1px solid var(--border); border-left: 5px solid var(--c); background: var(--surface); color: var(--text); padding: 7px 10px; font-size: 13px; cursor: pointer; border-radius: 7px; margin-bottom: 4px; } .w-acei button.on { background: var(--accent-soft); border-color: var(--accent); border-left-color: var(--c); font-weight: 600; } .w-acei button span:last-child { color: var(--text-3); font-size: 11.5px; font-weight: 400; white-space: nowrap; }
.w-acei dl { margin: 0; border: 1px solid var(--border); border-radius: 11px; padding: 10px 13px; background: var(--surface-2); } .w-acei dt { font-size: 11.5px; font-weight: 700; color: var(--text-3); margin-top: 7px; } .w-acei dt:first-child { margin-top: 0; } .w-acei dd { margin: 1px 0 0; font-size: 13.5px; color: var(--text); }
` }));
  const P = [
    ['Tool definitions', 'fixed', 'You, or an external tool server', 'Never during a run', 'High if they are yours. Text from a third-party server is outside text.', 'Too many tools, long descriptions, a changing order.'],
    ['System prompt', 'fixed', 'You', 'With a release', 'High', 'A clock or a user name inside it breaks the cache for everything below.'],
    ['Examples and skill index', 'fixed', 'You', 'With a release', 'High', 'Many similar examples: the model copies their surface.'],
    ['Loaded memory', 'session', 'Earlier runs of the agent', 'Per case or user', 'Only as good as its origin', 'Old values without a date, or a planted sentence.'],
    ['User message', 'grows', 'The user', 'Each time the user writes', 'It states the wish. It does not grant rights.', 'The one condition that a summary drops later.'],
    ['Model replies and tool calls', 'grows', 'The model', 'Every turn', 'A guess until it is checked', 'The model later quotes its own mistake as a fact.'],
    ['Tool results', 'grows', 'Systems, web pages, other people', 'Every turn', 'Database: high. E-mail or web page: none.', 'Usually the largest part, and the door for planted instructions.'],
    ['Pinned facts, time', 'every turn', 'Your code', 'Every turn', 'High, because code writes it', 'Forgetting to remove a value that is no longer true.']
  ];
  const col = { fixed: 'var(--accent)', session: 'var(--accent-2)', grows: 'var(--k-service)', 'every turn': 'var(--warn)' };
  let i = 6; const list = el('div'), dl = el('dl'), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'One request, from the first token to the last. Click a part.' }), el('div', { class: 'w-acei' }, list, dl)), cap);
  function draw() {
    list.innerHTML = ''; dl.innerHTML = '';
    P.forEach((p, k) => { const b = el('button', { type: 'button', class: k === i ? 'on' : '', 'aria-pressed': String(k === i), style: { '--c': col[p[1]] } }, el('span', { text: p[0] }), el('span', { text: p[1] })); b.style.setProperty('--c', col[p[1]]); b.addEventListener('click', () => { i = k; draw(); }); list.append(b); });
    const p = P[i];
    [['Who wrote it', p[2]], ['When does it change', p[3]], ['How far to trust it', p[4]], ['Typical problem', p[5]]].forEach(([k, v]) => dl.append(el('dt', { text: k }), el('dd', { text: v })));
    cap.firstChild.textContent = i < 3 ? 'These parts come first because they never change during a run. A cache can reuse them in every turn.' : i === 7 ? 'This part changes every turn, so it stands at the very end. There it spoils nothing, and it is close to the point where the model starts to write.' : 'The model reads all of this as one text. It has no built-in border between “rule” and “data”. The order, the labels and the checks have to come from your code.';
  }
  draw();
});
