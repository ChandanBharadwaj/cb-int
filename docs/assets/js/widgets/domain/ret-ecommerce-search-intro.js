/* Beginner intro: how a query becomes index terms, and why titles are missed without normalisation and synonyms. */
IA.widget('ret-ecommerce-search-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-resi-style')) document.head.append(el('style', { id: 'w-resi-style', html: `
.w-resi-t { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0; align-items: center; font-size: 12px; color: var(--text-3); }
.w-resi-t code { padding: 2px 7px; border-radius: 6px; background: var(--accent-soft); color: var(--accent); font-family: var(--mono); font-size: 12px; }
.w-resi-l { display: grid; gap: 5px; margin: 8px 0; }
.w-resi-l div { border: 1px solid var(--border); border-radius: 8px; padding: 5px 9px; font-size: 13px; background: var(--surface-2); color: var(--text-3); }
.w-resi-l div.hit { border-color: var(--ok); color: var(--text); }
.w-resi-l div.hit::before { content: '✓ '; color: var(--ok); font-weight: 700; }
` }));
  const TITLES = ['Clear Case for Phone', 'Silicone phone cases, 2-pack', 'Protective cover, black', 'USB-C charger 30W', 'Fast wall adapter'];
  const QUERIES = ['Phone Case', 'covers', 'charger'];
  const SYN = { cover: 'case', adapter: 'charger' };            // one-way at index time: a cover also counts as a case
  let q = 0, norm = false, syn = false;
  const words = (s) => s.split(/[^A-Za-z0-9-]+/).filter(Boolean);
  const stem = (w) => (norm ? w.toLowerCase().replace(/s$/, '') : w);
  const group = (w) => (syn && SYN[w] ? SYN[w] : w);
  const terms = (s) => words(s).map(stem).map(group);
  const mk = (label, items, get, set) => {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': label, style: { marginBottom: '6px' } });
    items.forEach((t, i) => seg.append(el('button', { text: t, onclick: () => { set(i); draw(); } })));
    seg.sync = () => [...seg.children].forEach((b, i) => { b.classList.toggle('on', get(i)); b.setAttribute('aria-pressed', String(get(i))); });
    return seg;
  };
  const qs = mk('Query', QUERIES.map((x) => '“' + x + '”'), (i) => i === q, (i) => { q = i; });
  const ts = mk('Analyser options', ['lowercase + singular', 'synonyms'], (i) => (i ? syn : norm), (i) => { if (i) syn = !syn; else norm = !norm; });
  const tk = el('div', { class: 'w-resi-t' }), list = el('div', { class: 'w-resi-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    qs.sync(); ts.sync();
    const need = terms(QUERIES[q]);
    tk.innerHTML = ''; tk.append('search terms:'); need.forEach((w) => tk.append(el('code', { text: w })));
    list.innerHTML = ''; let hits = 0;
    TITLES.forEach((t) => { const have = terms(t), hit = need.every((w) => have.includes(w)); hits += hit; list.append(el('div', { class: hit ? 'hit' : '', text: t })); });
    cap.firstChild.textContent = (hits ? `${hits} of 5 products found. ` : 'Zero results, although the shop sells it. ')
      + (!norm ? 'Words are compared exactly as written, so capital letters and plurals block a match.' + (syn ? ' The synonym list has little effect, because its entries are lowercase singular words.' : '')
        : !syn ? 'Letters and plurals no longer matter. Different words for the same thing still do.'
          : 'Now “cover” is also indexed as “case” and “adapter” as “charger”. The same steps run on titles and on queries, so both sides meet at the same term.');
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose a search, then switch the two text rules on and off.' }), qs, ts, tk, list, cap);
  draw();
});
