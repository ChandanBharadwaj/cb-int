/* LSM write path + compaction: WAL → memtable → L0 SSTables → size-tiered or leveled merges, with amplification counters. */
IA.widget('lsm-vs-btree', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-lsm-css')) document.head.append(el('style', { id: 'w-lsm-css', text: `
.w-lsm .row{display:flex;gap:8px;align-items:flex-start;margin:6px 0;flex-wrap:wrap}
.w-lsm .lab{width:84px;flex:none;font-size:12px;color:var(--text-3);padding-top:6px}
.w-lsm .box{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:6px;min-height:32px;border:1px dashed var(--border);border-radius:8px;padding:4px;transition:background .3s}
.w-lsm .box.hot{background:var(--accent-soft);border-color:var(--accent)}
.w-lsm .sst{display:flex;flex-wrap:wrap;gap:2px;border:1px solid var(--border);background:var(--surface);border-radius:6px;padding:3px;max-width:100%}
.w-lsm .sst.new{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}
.w-lsm .kv{font:11px/1 var(--mono,monospace);padding:3px 4px;border-radius:4px;background:var(--surface-2);color:var(--text)}
.w-lsm .kv.del{background:transparent;color:var(--err);text-decoration:line-through;border:1px solid var(--err)}
.w-lsm .wal{font:11px var(--mono,monospace);color:var(--text-3);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.w-lsm .amp{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px}
.w-lsm .amp div{border:1px solid var(--border);border-radius:8px;padding:6px 8px;background:var(--surface);font-size:12px;color:var(--text-3)}
.w-lsm .amp b{display:block;font-size:18px;color:var(--text)}
.w-lsm .amp .bt b{color:var(--text-3)}` }));
  root.classList.add('w-lsm');
  const MEM = 4;
  let mode = 'tiered', S, seq, busy = false;
  const rnd = (() => { let s = 7; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; })();
  function init() { S = { wal: [], mem: [], levels: [[], [], []], user: 0, disk: 0, btPages: 0, last: null }; seq = 0; }
  const merge = (files, dropTomb) => {
    const m = new Map();
    files.flat().forEach((e) => { const o = m.get(e.k); if (!o || o.s < e.s) m.set(e.k, e); });
    return [...m.values()].filter((e) => !(dropTomb && e.del)).sort((a, b) => a.k - b.k);
  };
  const live = () => { const m = merge([S.mem, ...S.levels.flat()], false); return m.filter((e) => !e.del).length; };
  const onDisk = () => S.levels.flat().reduce((n, f) => n + f.length, 0);
  function compact() {
    const L = S.levels, msgs = [];
    if (mode === 'tiered') {
      for (let i = 0; i < 2; i++) if (L[i].length >= 3) {
        const out = merge(L[i], i === 1 && !L[2].length); S.disk += out.length; L[i] = []; L[i + 1].push(out); S.last = out;
        msgs.push(`Size-tiered: 3 similar-sized SSTables in tier ${i} merged into one tier-${i + 1} file (${out.length} entries rewritten).`);
      }
    } else {
      if (L[0].length >= 2) {
        const out = merge([...L[1], ...L[0]], false); S.disk += out.length; L[0] = []; L[1] = [out]; S.last = out;
        msgs.push(`Leveled: L0 merged into L1. All of the overlapping L1 data was <b>rewritten</b> too (${out.length} entries).`);
      }
      if (L[1].length && L[1][0].length > 8) {
        const out = merge([...L[2], ...L[1]], true); S.disk += out.length; L[1] = []; L[2] = [out]; S.last = out;
        msgs.push(`L1 over its size budget → merged into L2 (bottom level, tombstones dropped, ${out.length} entries rewritten).`);
      }
    }
    return msgs;
  }
  async function write(del) {
    if (busy) return; busy = true;
    const n = del ? 1 : 2, say = [];
    for (let i = 0; i < n; i++) {
      let k;
      if (del) { const ks = merge([S.mem, ...S.levels.flat()], false).filter((e) => !e.del); k = ks.length ? ks[Math.floor(rnd() * ks.length)].k : 1; }
      else k = 1 + Math.floor(rnd() * 12);
      const e = { k, s: ++seq, del };
      S.wal.push(e); S.user++; S.disk++; S.btPages++; walBox.classList.add('hot'); draw();
      if (!reduced) await sleep(350); walBox.classList.remove('hot');
      S.mem = S.mem.filter((x) => x.k !== k).concat(e).sort((a, b) => a.k - b.k); memBox.classList.add('hot'); draw();
      if (!reduced) await sleep(350); memBox.classList.remove('hot');
      say.push(del ? `DELETE k${k}: appended a <b>tombstone</b> to WAL and memtable. Nothing is erased on disk.` : `PUT k${k}: WAL append + memtable insert. Acknowledged.`);
      if (S.mem.length >= MEM) {
        const f = S.mem.slice(); S.levels[0].push(f); S.disk += f.length; S.mem = []; S.wal = []; S.last = f;
        say.push(`Memtable full → flushed as an immutable L0 SSTable (${f.length} entries). WAL truncated.`); draw();
        if (!reduced) await sleep(450);
        say.push(...compact());
      }
    }
    narr.firstChild.innerHTML = say.join('<br>'); draw(); busy = false;
  }
  const kv = (e) => el('span', { class: 'kv' + (e.del ? ' del' : ''), text: 'k' + e.k });
  const sst = (f) => el('div', { class: 'sst' + (f === S.last ? ' new' : '') }, f.map(kv));
  const walBox = el('div', { class: 'box' }), memBox = el('div', { class: 'box' }), lv = [0, 1, 2].map(() => el('div', { class: 'box' }));
  const labs = () => mode === 'tiered' ? ['tier 0', 'tier 1', 'tier 2'] : ['L0', 'L1 (≤8)', 'L2 bottom'];
  const lvLab = [0, 1, 2].map(() => el('div', { class: 'lab' }));
  const amp = el('div', { class: 'amp' });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    walBox.innerHTML = ''; walBox.append(el('div', { class: 'wal', text: S.wal.length ? S.wal.map((e) => (e.del ? 'DEL k' : 'PUT k') + e.k).join(' · ') : '(empty: truncated after flush)' }));
    memBox.innerHTML = ''; S.mem.forEach((e) => memBox.append(kv(e)));
    lv.forEach((b, i) => { b.innerHTML = ''; S.levels[i].forEach((f) => b.append(sst(f))); lvLab[i].textContent = labs()[i]; });
    const files = S.levels.flat().length + (S.mem.length ? 1 : 0);
    const readAmp = mode === 'tiered' ? files : (S.mem.length ? 1 : 0) + S.levels[0].length + (S.levels[1].length ? 1 : 0) + (S.levels[2].length ? 1 : 0);
    const lv_ = live();
    amp.innerHTML = '';
    amp.append(
      el('div', { html: `write amp<b>${S.user ? (S.disk / S.user).toFixed(1) : '0'}×</b>disk writes ${S.disk} ÷ user writes ${S.user} (incl. WAL)` }),
      el('div', { html: `read amp (worst case)<b>${readAmp}</b>memtable + SSTables a point miss may check` }),
      el('div', { html: `space amp<b>${lv_ ? (onDisk() / lv_).toFixed(1) : '0'}×</b>${onDisk()} entries on disk ÷ ${lv_} live keys` }),
      el('div', { class: 'bt', html: `B-tree, same writes<b>${S.btPages} pages</b>1 random 8 KB page write per row (+WAL), read amp = tree height` }));
  }
  const seg = el('div', { class: 'seg', 'aria-label': 'Compaction strategy' });
  [['tiered', 'Size-tiered'], ['leveled', 'Leveled']].forEach(([v, l]) => { const b = el('button', { text: l, class: v === mode ? 'on' : '' }); b.addEventListener('click', () => { if (busy) return; mode = v; [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); reset(); }); seg.append(b); });
  const bW = el('button', { class: 'btn primary', text: '✎ Write 2 keys' }), bD = el('button', { class: 'btn', text: '🗑 Delete a key' }), b10 = el('button', { class: 'btn', text: '⏩ ×10' }), bR = el('button', { class: 'btn', text: '↺ Reset' });
  bW.addEventListener('click', () => write(false)); bD.addEventListener('click', () => write(true));
  b10.addEventListener("click", async () => { for (let i = 0; i < 10; i++) await write(false); });
  bR.addEventListener('click', () => { if (!busy) reset(); });
  function reset() { init(); draw(); narr.firstChild.innerHTML = 'Keys k1–k12 are written at random, so later writes overwrite earlier ones. Memtable holds 4 entries. Write until flushes and compactions happen, then compare the two strategies.'; }
  const row = (l, b) => el('div', { class: 'row' }, typeof l === 'string' ? el('div', { class: 'lab', text: l }) : l, b);
  root.append(el('div', { class: 'w-controls' }, seg, bW, bD, b10, bR),
    row('WAL (disk)', walBox), row('memtable (RAM)', memBox), row(lvLab[0], lv[0]), row(lvLab[1], lv[1]), row(lvLab[2], lv[2]), narr, amp);
  reset();
});
