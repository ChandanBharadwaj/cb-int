/* Intro: route rows to shards by range, hash or directory. */
IA.widget('sharding-strategies-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-shi-css')) document.head.append(el('style', { id: 'w-shi-css', text: `
.w-shi .sh{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.w-shi .s{border:1px solid var(--border);border-radius:10px;padding:6px;background:var(--surface);min-height:90px;min-width:0}
.w-shi .s h4{margin:0 0 4px;font-size:12px}
.w-shi .r{display:inline-block;font:11px var(--mono,monospace);padding:2px 4px;margin:2px;border-radius:4px;background:var(--surface-2)}
.w-shi .r.big{background:var(--accent-soft);border:1px solid var(--accent)}
.w-shi .note{font-size:12px;color:var(--text-3);margin-top:6px}` }));
  root.classList.add('w-shi');
  const ids = [3, 8, 12, 17, 21, 26, 34, 41, 47, 55, 62, 70, 77, 88, 95];
  const dir = { 3: 0, 8: 1, 12: 2, 17: 0, 21: 1, 26: 2, 34: 0, 41: 1, 47: 2, 55: 0, 62: 1, 70: 2, 77: 2, 88: 1, 95: 0 };
  const big = 77;
  const H = (n) => ((n * 2654435761) >>> 0) % 3;
  const M = {
    range: [(n) => n < 34 ? 0 : n < 67 ? 1 : 2, ['1–33', '34–66', '67–100'], 'Range: neighboring ids stay together, so range scans are fast. But every new (higher) id lands on the last shard.'],
    hash: [H, ['hash%3=0', 'hash%3=1', 'hash%3=2'], 'Hash: rows spread evenly. But a range query like “ids 40–60” must ask every shard.'],
    dir: [(n) => n === big ? 3 : dir[n], ['lookup', 'lookup', 'lookup', 'whale'], 'Directory: a lookup table picks the shard. Customer 77 is huge, so it gets a shard of its own.']
  };
  const out = el('div', { class: 'sh' }), note = el('div', { class: 'note' });
  const seg = el('div', { class: 'seg', 'aria-label': 'Scheme' });
  function show(m) {
    const [f, labs, txt] = M[m]; out.innerHTML = ''; out.style.gridTemplateColumns = `repeat(${labs.length},1fr)`;
    const cols = labs.map((l, i) => el('div', { class: 's' }, el('h4', { text: `shard ${i + 1}: ${l}` })));
    ids.forEach((n) => cols[f(n)].append(el('span', { class: 'r' + (n === big ? ' big' : ''), text: 'c' + n })));
    out.append(...cols); note.textContent = txt;
  }
  [['range', 'Range'], ['hash', 'Hash'], ['dir', 'Directory']].forEach(([v, l], i) => { const b = el('button', { text: l, class: i ? '' : 'on' }); b.addEventListener('click', () => { [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); show(v); }); seg.append(b); });
  root.append(el('div', { class: 'w-controls', style: { justifyContent: 'center' } }, seg), out, note);
  show('range');
});
