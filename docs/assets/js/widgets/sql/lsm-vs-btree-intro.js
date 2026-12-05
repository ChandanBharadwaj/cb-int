/* Intro: B-tree clerk files each write in place; LSM clerk drops writes in a tray and merges later. */
IA.widget('lsm-vs-btree-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-lsmi-css')) document.head.append(el('style', { id: 'w-lsmi-css', text: `
.w-lsmi{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.w-lsmi .col{border:1px solid var(--border);border-radius:10px;padding:8px;background:var(--surface);min-width:0}
.w-lsmi h4{margin:0 0 6px;font-size:13px}
.w-lsmi .pages{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.w-lsmi .pg{border:1px solid var(--border);border-radius:5px;min-height:34px;font:11px var(--mono,monospace);padding:2px;transition:all .3s;word-break:break-all}
.w-lsmi .pg.hot{border-color:var(--accent);background:var(--accent-soft)}
.w-lsmi .tray{border:1px dashed var(--accent);border-radius:6px;min-height:24px;padding:3px;font:11px var(--mono,monospace);margin-bottom:6px}
.w-lsmi .ss{border:1px solid var(--border);border-radius:5px;padding:2px 4px;font:11px var(--mono,monospace);margin-top:3px;background:var(--surface-2)}
.w-lsmi .cnt{font-size:12px;color:var(--text-3);margin-top:6px}` }));
  const keys = [7, 2, 9, 4, 1, 8, 3, 6];
  const pages = [0, 1, 2].map(() => el('div', { class: 'pg' })), tray = el('div', { class: 'tray' }), ss = el('div');
  const c1 = el('div', { class: 'cnt' }), c2 = el('div', { class: 'cnt' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press Play: the same 8 writes go to both engines.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Play' });
  root.append(el('div', { class: 'w-lsmi' },
    el('div', { class: 'col' }, el('h4', { text: '🌳 B-tree: edit in place' }), el('div', { class: 'pages' }, pages), c1),
    el('div', { class: 'col' }, el('h4', { text: '📥 LSM: buffer, flush, merge' }), tray, ss, c2)),
    el('div', { class: 'w-controls', style: { marginTop: '10px', justifyContent: 'center' } }, btn), cap);
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen, P = [[], [], []]; let mem = [], files = [], rnd = 0, seqw = 0;
    pages.forEach((p) => { p.textContent = ''; }); ss.innerHTML = ''; tray.textContent = '';
    const d = reduced ? 0 : 700;
    for (const k of keys) {
      const i = k <= 3 ? 0 : k <= 6 ? 1 : 2; P[i].push(k); P[i].sort((a, b) => a - b); rnd++;
      pages.forEach((p, j) => { p.classList.toggle('hot', j === i); p.textContent = P[j].join(' '); });
      mem.push(k); mem.sort((a, b) => a - b); tray.textContent = 'memtable: ' + mem.join(' ');
      cap.firstChild.textContent = `Write k${k}: the B-tree finds page ${i + 1} and rewrites it; the LSM only adds it to the in-memory memtable.`;
      if (mem.length === 4) { files.push(mem); seqw++; ss.append(el('div', { class: 'ss', text: 'SSTable: ' + mem.join(' ') })); mem = []; tray.textContent = 'memtable: (flushed)'; cap.firstChild.textContent = 'Memtable full: written out once, sequentially, as a sorted immutable file.'; }
      c1.textContent = `random page writes: ${rnd}`; c2.textContent = `sequential file writes: ${seqw}`;
      if (d) await sleep(d); if (g !== gen) return;
    }
    if (d) await sleep(d); if (g !== gen) return;
    ss.innerHTML = ''; ss.append(el('div', { class: 'ss', text: 'merged: ' + files.flat().sort((a, b) => a - b).join(' ') }));
    pages.forEach((p) => p.classList.remove('hot')); c2.textContent = `sequential file writes: ${seqw + 1} (compaction rewrote everything once more)`;
    cap.firstChild.textContent = 'Compaction merged the two files into one. LSM: cheap writes now, extra rewrites later. B-tree: costlier writes, but one place to look when reading.';
  });
});
