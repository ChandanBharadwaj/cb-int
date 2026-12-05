/* Search engines: editable docs → analyzer → inverted index → query lights up matches ranked by BM25. */
IA.widget('search-engines', (root, ctx) => {
  const { el, esc } = ctx;
  if (!document.getElementById('w-se-style')) document.head.append(el('style', { id: 'w-se-style', html: `
.w-se-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.w-se-box { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-width: 0; }
.w-se-box h5 { margin: 0 0 6px; font-size: 12.5px; font-family: var(--mono); }
.w-se-doc { display: flex; gap: 6px; align-items: flex-start; margin-bottom: 6px; padding: 4px; border-radius: 8px; border: 1px solid transparent; transition: all .25s; }
.w-se-doc input { flex: 1; min-width: 0; font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: inherit; }
.w-se-doc b { font-family: var(--mono); font-size: 12px; padding-top: 5px; }
.w-se-doc.hit { border-color: var(--accent); background: var(--accent-soft); }
.w-se-toks { font-family: var(--mono); font-size: 11px; color: var(--text-3); margin: -2px 0 6px 22px; word-break: break-word; }
.w-se-toks s { opacity: .6; }
.w-se-post { font-family: var(--mono); font-size: 12px; display: flex; gap: 6px; padding: 2px 4px; border-radius: 6px; flex-wrap: wrap; }
.w-se-post.on { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-se-q { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 10px 0; }
.w-se-q input { flex: 1; min-width: 160px; font: inherit; padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: inherit; }
.w-se-rank { display: grid; grid-template-columns: auto 1fr auto; gap: 4px 8px; align-items: center; font-size: 13px; }
.w-se-bar { height: 10px; border-radius: 5px; background: var(--accent); transition: width .3s; }
` }));
  const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'of', 'to', 'in', 'on', 'with', 'is', 'are', 'it', 'its', 'your', 'you']);
  // a tiny "english" analyzer: lowercase, split, drop stop words, crude stemming
  const stem = (w) => w.length < 4 ? w : w.replace(/ies$/, 'y').replace(/(ing|ers|er)$/, '').replace(/([^s])s$/, '$1').replace(/(nn|pp|tt|gg|mm)$/, (m) => m[0]);
  const analyze = (t) => (t.toLowerCase().match(/[a-z0-9]+/g) || []).map((w) => ({ w, t: STOP.has(w) ? null : stem(w) }));
  const docs = ['Red trail running shoes', 'Blue road runners shoe', 'Red wool socks for hiking', 'Rain jacket for running in the rain', 'The best running socks'];
  let stemOn = true;
  const docList = el('div'); const postBox = el('div'); const rank = el('div', { class: 'w-se-rank' });
  const q = el('input', { type: 'text', value: 'red running shoe', 'aria-label': 'Query' });
  const opSeg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Operator' });
  let op = 'or';
  [['or', 'OR'], ['and', 'AND']].forEach(([v, l]) => { const b = el('button', { text: l, class: v === op ? 'on' : '' }); b.addEventListener('click', () => { op = v; [...opSeg.children].forEach((x) => x.classList.toggle('on', x === b)); render(); }); opSeg.append(b); });
  const stemBtn = el('button', { class: 'btn', text: 'Stemming: on' });
  stemBtn.addEventListener('click', () => { stemOn = !stemOn; stemBtn.textContent = 'Stemming: ' + (stemOn ? 'on' : 'off'); render(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(
    el('div', { class: 'w-se-q' }, el('span', { class: 'tiny', text: 'query' }), q, opSeg, stemBtn),
    el('div', { class: 'w-se-grid' }, el('div', { class: 'w-se-box' }, el('h5', { text: 'documents → analyzer → terms' }), docList), el('div', { class: 'w-se-box' }, el('h5', { text: 'inverted index: term → postings (doc:tf)' }), postBox)),
    el('div', { class: 'w-se-box', style: { marginTop: '12px' } }, el('h5', { text: 'ranked hits (BM25, k1 = 1.2, b = 0.75)' }), rank), cap);
  const rows = docs.map((d, i) => {
    const inp = el('input', { type: 'text', value: d, 'aria-label': 'Document ' + (i + 1) });
    inp.addEventListener('input', () => { docs[i] = inp.value; render(); });
    const row = el('div', { class: 'w-se-doc' }, el('b', { text: String(i + 1) }), inp);
    const toks = el('div', { class: 'w-se-toks' });
    docList.append(row, toks); return { row, toks };
  });
  q.addEventListener('input', render);
  function terms(text) { return analyze(text).map((x) => (x.t === null ? null : stemOn ? x.t : x.w)); }
  function render() {
    const N = docs.length; const index = new Map(); const lens = [];
    docs.forEach((d, i) => {
      const a = analyze(d); const ts = terms(d); lens.push(ts.filter(Boolean).length);
      rows[i].toks.innerHTML = a.map((x, j) => (ts[j] === null ? '<s>' + esc(x.w) + '</s>' : esc(ts[j]))).join(' · ') || '&nbsp;';
      ts.forEach((t) => { if (!t) return; if (!index.has(t)) index.set(t, new Map()); const m = index.get(t); m.set(i, (m.get(i) || 0) + 1); });
    });
    const avgdl = lens.reduce((s, x) => s + x, 0) / N || 1;
    const qt = [...new Set(terms(q.value).filter(Boolean))];
    postBox.innerHTML = '';
    [...index.keys()].sort().forEach((t) => {
      const p = index.get(t);
      postBox.append(el('div', { class: 'w-se-post' + (qt.includes(t) ? ' on' : '') }, el('span', { text: t.padEnd(8, ' ') + ' →' }), el('span', { text: [...p].map(([d, tf]) => (d + 1) + ':' + tf).join('  ') })));
    });
    const score = docs.map((_, i) => {
      let s = 0, matched = 0;
      qt.forEach((t) => { const p = index.get(t); if (!p || !p.has(i)) return; matched++;
        const n = p.size, tf = p.get(i); const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        s += idf * (tf * 2.2) / (tf + 1.2 * (1 - 0.75 + 0.75 * lens[i] / avgdl)); });
      return { i, s, matched, ok: op === 'or' ? matched > 0 : matched === qt.length && qt.length > 0 };
    });
    const hits = score.filter((x) => x.ok).sort((a, b) => b.s - a.s);
    const max = hits.length ? hits[0].s : 1;
    rows.forEach((r, i) => r.row.classList.toggle('hit', hits.some((h) => h.i === i)));
    rank.innerHTML = '';
    if (!hits.length) rank.append(el('span', { class: 'tiny', style: { gridColumn: '1 / -1' }, text: 'No document contains ' + (op === 'and' ? 'all' : 'any') + ' of the query terms.' }));
    hits.forEach((h) => rank.append(el('b', { text: 'doc ' + (h.i + 1) }), el('div', {}, el('div', { class: 'w-se-bar', style: { width: Math.max(4, 100 * h.s / max) + '%' } })), el('span', { class: 'tiny', text: h.s.toFixed(2) + ' · ' + h.matched + '/' + qt.length + ' terms' })));
    cap.firstChild.innerHTML = 'Query terms after analysis: <b>' + (qt.map(esc).join(', ') || '(none)') + '</b>. ' +
      (stemOn ? 'Stemming maps “running”, “runners” and “shoes” onto shared roots, so more documents match.' : 'Without stemming, “running” and “run” are different terms, as are “shoes” and “shoe”. Fewer documents match (lower recall).') +
      ' Rare terms (found in few documents) weigh more. Each repeat of a term adds less than the one before (saturation).';
  }
  render();
});
