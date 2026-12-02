/* Beginner intro: scanning every document vs looking a word up in the index. */
IA.widget('search-engines-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-sei-style')) document.head.append(el('style', { id: 'w-sei-style', html: `
.w-sei-row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin: 8px 0; }
.w-sei-d { border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; font-size: 12px; background: var(--surface); transition: all .25s; max-width: 150px; }
.w-sei-d.look { border-color: var(--text-3); background: var(--surface-2); }
.w-sei-d.hit { border-color: var(--ok); background: color-mix(in srgb, var(--ok) 14%, var(--surface)); }
.w-sei-idx { font-family: var(--mono); font-size: 12px; text-align: center; min-height: 20px; }
.w-sei-n { text-align: center; font-weight: 600; min-height: 22px; }
` }));
  const D = ['red shoe', 'blue sock', 'green hat', 'red sock', 'blue shoe', 'wool scarf', 'red scarf', 'rain coat'];
  const docs = D.map((t) => el('div', { class: 'w-sei-d', text: t }));
  const idx = el('div', { class: 'w-sei-idx', text: 'index: red → 1, 4, 7 · shoe → 1, 5 · sock → 2, 4 · …' });
  const n = el('div', { class: 'w-sei-n', 'aria-live': 'polite', text: 'Find “red”.' });
  const b1 = el('button', { class: 'btn', text: 'Scan every document' }), b2 = el('button', { class: 'btn primary', text: 'Use the inverted index' });
  root.append(n, el('div', { class: 'w-sei-row' }, docs), idx, el('div', { class: 'w-controls', style: { justifyContent: 'center', marginTop: '8px' } }, b1, b2));
  let gen = 0;
  const clear = () => docs.forEach((d) => d.classList.remove('look', 'hit'));
  b1.addEventListener('click', async () => { const g = ++gen; clear(); let c = 0;
    for (const [i, d] of docs.entries()) { d.classList.add('look'); c++; if (D[i].includes('red')) d.classList.add('hit'); n.textContent = 'Read ' + c + ' of ' + D.length + ' documents…'; if (!reduced) await sleep(350); if (g !== gen) return; }
    n.textContent = 'Scan: read all ' + D.length + ' documents to find 3. Cost grows with the collection.'; });
  b2.addEventListener('click', async () => { const g = ++gen; clear(); n.textContent = 'Look up “red” in the index → 1, 4, 7'; if (!reduced) await sleep(600); if (g !== gen) return;
    [0, 3, 6].forEach((i) => docs[i].classList.add('hit')); n.textContent = 'Index: one lookup, then read only the 3 matching documents.'; });
});
