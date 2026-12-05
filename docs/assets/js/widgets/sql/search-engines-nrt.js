/* Near-real-time: buffer + translog → refresh (searchable segment) → flush (commit) → merge. */
IA.widget('search-engines-nrt', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sen-style')) document.head.append(el('style', { id: 'w-sen-style', html: `
.w-sen-lanes { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.w-sen-lane { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-height: 90px; min-width: 0; }
.w-sen-lane h5 { margin: 0 0 6px; font-size: 12px; font-family: var(--mono); }
.w-sen-it { display: inline-block; border: 1px solid var(--border); background: var(--surface); border-radius: 6px; padding: 2px 6px; margin: 2px; font-family: var(--mono); font-size: 11.5px; }
.w-sen-it.srch { border-color: var(--ok); }
.w-sen-it.del { text-decoration: line-through; border-color: var(--err); opacity: .7; }
.w-sen-it.dur { box-shadow: inset 0 -3px 0 var(--accent); }
` }));
  let next = 1; let buffer = []; let tlog = []; let segs = []; let committed = new Set(); let deleted = new Set();
  const lanes = { buf: el('div'), tl: el('div'), seg: el('div') };
  const mk = (t, h) => el('div', { class: 'w-sen-lane' }, el('h5', { text: t }), h);
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = (t, f, p) => { const b = el('button', { class: 'btn' + (p ? ' primary' : ''), text: t }); b.addEventListener('click', () => { f(); draw(); }); return b; };
  const say = (h) => { cap.firstChild.innerHTML = h; };
  root.append(el('div', { class: 'w-sen-lanes' }, mk('in-memory buffer (not searchable)', lanes.buf), mk('translog (fsynced per request)', lanes.tl), mk('segments (searchable)', lanes.seg)),
    el('div', { class: 'w-controls', style: { marginTop: '10px' } },
      btn('+ Index doc', () => { const d = 'd' + next++; buffer.push(d); tlog.push(d); say('<b>' + d + '</b> is in the buffer and the translog. It is durable, but search will not find it yet. A GET by id would.'); }, true),
      btn('Update a doc', () => { const all = segs.flat().filter((d) => !deleted.has(d)); if (!all.length) return say('Refresh first so there is a doc in a segment to update.'); const d = all[0]; deleted.add(d); const n2 = d + "'"; buffer.push(n2); tlog.push(n2); say('Segments never change once written. So <b>' + d + '</b> is only marked deleted, and the new version <b>' + n2 + '</b> goes to the buffer.'); }),
      btn('Refresh (1 s)', () => { if (!buffer.length) return say('Nothing to refresh.'); segs.push(buffer); buffer = []; say('Refresh wrote the buffer as a new small segment in the filesystem cache and opened it. These docs are <b>now searchable</b>. Nothing was fsynced to disk.'); }),
      btn('Flush', () => { if (buffer.length) { segs.push(buffer); buffer = []; } segs.flat().forEach((d) => committed.add(d)); tlog = []; say('Flush is a Lucene commit. Segments are fsynced to disk (blue underline), and the translog is trimmed. Flush is about durability and recovery time, not visibility.'); }),
      btn('Merge', () => { if (segs.length < 2) return say('Need at least two segments to merge.'); const m = segs.flat().filter((d) => !deleted.has(d)); const purged = segs.flat().length - m.length; segs = [m]; say('Merged into one segment and dropped ' + purged + ' deleted doc(s). Fewer segments make search faster. Merges cost disk I/O.'); }),
      btn('↺', () => { next = 1; buffer = []; tlog = []; segs = []; committed = new Set(); deleted = new Set(); say('Index a few documents, then refresh, update, flush and merge.'); })), cap);
  function draw() {
    lanes.buf.replaceChildren(...buffer.map((d) => el('span', { class: 'w-sen-it', text: d })));
    lanes.tl.replaceChildren(...tlog.map((d) => el('span', { class: 'w-sen-it', text: d })));
    lanes.seg.replaceChildren(...segs.map((s, i) => el('div', {}, el('span', { class: 'tiny', text: 'seg ' + (i + 1) + ': ' }), ...s.map((d) => el('span', { class: 'w-sen-it srch' + (deleted.has(d) ? ' del' : '') + (committed.has(d) ? ' dur' : ''), text: d })))));
  }
  say('Index a few documents, then refresh, update, flush and merge.'); draw();
});
