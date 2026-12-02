/* Beginner intro: a write reaches some replicas; reading ONE may miss it, reading a QUORUM always meets it. */
IA.widget('quorum-tunable-consistency-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-qtci-style')) document.head.append(el('style', { id: 'w-qtci-style', html: `
.w-qtci-row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 8px 0; }
.w-qtci-n { width: 92px; border: 1px solid var(--border); border-radius: 10px; padding: 8px; text-align: center; background: var(--surface); font-size: 13px; transition: all .3s; }
.w-qtci-n small { display: block; font-family: var(--mono); color: var(--text-3); }
.w-qtci-n.new small { color: var(--ok); font-weight: 600; }
.w-qtci-n.ask { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }
` }));
  const nodes = [0, 1, 2].map((i) => el('div', { class: 'w-qtci-n' }, 'replica ' + (i + 1), el('small', { text: 'email = old' })));
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: 'Three copies of the same row. Write with W=2, then read with R=1 and R=2.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(el('div', { class: 'w-qtci-row' }, nodes), el('div', { class: 'w-controls', style: { justifyContent: 'center' } }, btn), cap);
  const say = (t) => { cap.firstChild.innerHTML = t; };
  const reset = () => nodes.forEach((n) => { n.className = 'w-qtci-n'; n.lastChild.textContent = 'email = old'; });
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen; const d = reduced ? 300 : 1800; reset();
    const step = async (fn, t) => { fn(); say(t); await sleep(d); return g === gen; };
    if (!await step(() => [0, 1].forEach((i) => { nodes[i].classList.add('new'); nodes[i].lastChild.textContent = 'email = new'; }), 'Write <b>W=2</b>: replicas 1 and 2 confirm, the client gets “OK”. Replica 3 is slow and has not applied it yet.')) return;
    if (!await step(() => nodes[2].classList.add('ask'), 'Read <b>R=1</b>: the coordinator asks only replica 3 and returns <b>old</b>. A stale read, because 1 + 2 = 3 is not more than 3.')) return;
    if (!await step(() => { nodes[2].classList.remove('ask'); [1, 2].forEach((i) => nodes[i].classList.add('ask')); }, 'Read <b>R=2</b>: asks replicas 2 and 3. Any two of three must include one that has the write (2 + 2 &gt; 3). Newest timestamp wins: <b>new</b>.')) return;
    await step(() => { nodes.forEach((n) => n.classList.remove('ask')); nodes[2].classList.add('new'); nodes[2].lastChild.textContent = 'email = new'; }, 'Read repair writes the new value back to replica 3. All copies agree again.');
  });
});
