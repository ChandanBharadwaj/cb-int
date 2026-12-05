/* Agent memory: a context-window budget as a stacked bar that fills turn by turn (system, tools, summary,
   messages, tool results, retrieved chunks). Modes: compaction at a threshold, no compaction (overflow), RAG. */
(function () {
  function style(el) {
    if (document.getElementById('w-pyagm-style')) return;
    document.head.append(el('style', { id: 'w-pyagm-style', text: `
.w-pyagm .seg-sys{fill:color-mix(in srgb,var(--text-3) 45%,var(--surface))}
.w-pyagm .seg-tools{fill:color-mix(in srgb,var(--text-3) 25%,var(--surface))}
.w-pyagm .seg-sum{fill:color-mix(in srgb,var(--ok) 45%,var(--surface))}
.w-pyagm .seg-msg{fill:color-mix(in srgb,var(--accent) 40%,var(--surface))}
.w-pyagm .seg-tr{fill:color-mix(in srgb,var(--warn) 45%,var(--surface))}
.w-pyagm .seg-rag{fill:color-mix(in srgb,var(--accent) 75%,var(--surface))}
.w-pyagm rect.s{transition:x .5s ease,width .5s ease}
.w-pyagm .lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--text-3);margin-top:6px}
.w-pyagm .lg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.w-pyagm .tiers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.w-pyagm .tier{border:1px solid var(--border);border-radius:10px;padding:8px;background:var(--surface);cursor:pointer;font-size:13px}
.w-pyagm .tier.on{border-color:var(--accent);background:var(--accent-soft)}
.w-pyagm .tier b{display:block;margin-bottom:2px}
.w-pyagm .out{border:1px dashed var(--border);border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px;background:var(--surface-2)}
@media (max-width:560px){.w-pyagm .tiers{grid-template-columns:1fr}}
` }));
  }
  function seg(el, opts, cur, on, label) { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }); opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; }

  IA.widget('agent-memory-rag', (root, ctx) => {
    const { el, svg, sleep, reduced } = ctx;
    style(el); root.classList.add('w-pyagm');
    const LIMIT = 200, THRESH = 140;     // thousand tokens
    let mode = 'compact', k = 0, gen = 0, running = false, S = [];
    const KIND = [['sys', 'system'], ['tools', 'tool defs'], ['sum', 'summary'], ['msg', 'messages'], ['tr', 'tool results'], ['rag', 'retrieved chunks']];
    function plan(m) {
      const P = []; let st = { sys: 4, tools: 6, sum: 0, msg: 2, tr: 0, rag: 0 };
      const snap = (cap, o = {}) => P.push(Object.assign({ st: { ...st }, cap }, o));
      snap('Turn 1. Fixed cost on every call: system prompt and tool definitions (~10k tokens). Prompt caching makes this prefix cheap to re-send.', { turn: 1 });
      for (let t = 2; t <= 9; t++) {
        st.msg += 4;
        if (m === 'rag') { st.rag = 6; st.tr += 2; } else st.tr += t === 5 ? 38 : 16;
        const tot = Object.values(st).reduce((a, b) => a + b, 0);
        let cap = m === 'rag' ? `Turn ${t}: the agent searches docs and gets the <b>top 5 chunks</b> (~6k), replacing last turn’s chunks. Tool results stay small.` : t === 5 ? `Turn ${t}: <code>get_order_history</code> returns 38k tokens of raw JSON. One badly designed tool can fill a fifth of the window.` : `Turn ${t}: messages and tool results pile up. Every token here is re-sent and billed on <b>every</b> later call.`;
        if (m === 'none' && tot > LIMIT) { snap(`Turn ${t}: total ${tot}k &gt; ${LIMIT}k. The API rejects the request (<code>prompt is too long</code>). Well before this, answers got worse as old tool output filled the window.`, { turn: t, err: true }); return P; }
        snap(cap, { turn: t });
        if (m === 'compact' && tot > THRESH) {
          st = { ...st, sum: st.sum + 5, msg: 8, tr: 4 };
          snap(`Crossed the ${THRESH}k threshold, so <b>compaction</b> runs. Older turns become a structured summary (ids, decisions, open tasks). Stale tool results are cleared. The last turns stay word for word. The full transcript stays in your database.`, { turn: t, ok: true });
        }
      }
      snap(m === 'rag' ? 'RAG keeps the window small: only the passages relevant to <i>this</i> question are in context, and long-term knowledge stays in pgvector.' : 'The session can go on indefinitely. The window grows, gets compacted, and stays below the threshold.', { turn: 9 });
      return P;
    }
    const sv = svg('svg', { viewBox: '0 0 600 120', role: 'img', 'aria-label': 'Context window usage bar' });
    sv.append(svg('rect', { x: 10, y: 30, width: 580, height: 40, rx: 8, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
    const X = (v) => 10 + (v / LIMIT) * 580;
    const segs = {};
    KIND.forEach(([id]) => { segs[id] = svg('rect', { class: 's seg-' + id, x: 10, y: 31, width: 0, height: 38 }); sv.append(segs[id]); });
    sv.append(svg('line', { x1: X(THRESH), x2: X(THRESH), y1: 22, y2: 78, stroke: 'var(--warn)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }), svg('text', { x: X(THRESH), y: 16, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--text-3)', text: `compact at ${THRESH}k` }),
      svg('text', { x: 588, y: 16, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-3)', text: `limit ${LIMIT}k` }));
    const totT = svg('text', { x: 10, y: 100, 'font-size': 13, 'font-family': 'var(--mono)', fill: 'var(--text)', text: '' });
    sv.append(totT);
    const lg = el('div', { class: 'lg' }, KIND.map(([id, l]) => el('span', {}, el('i', { class: '', style: { background: `var(--surface)` } }), l)));
    // colour swatches via an svg each so the same classes apply
    [...lg.children].forEach((sp, i) => { const s2 = svg('svg', { width: 11, height: 11, viewBox: '0 0 11 11' }, svg('rect', { class: 'seg-' + KIND[i][0], width: 11, height: 11, rx: 3 })); sp.firstChild.replaceWith(s2); s2.style.marginRight = '4px'; s2.style.verticalAlign = '-1px'; });
    const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
    const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
    root.append(el('div', { class: 'w-controls' }, seg(el, [['compact', 'with compaction'], ['none', 'no compaction'], ['rag', 'RAG + small results']], mode, (v) => { mode = v; reset(); }, 'Memory strategy')),
      el('div', { class: 'w-stage' }, sv), lg, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);
    function render() {
      const cur = k ? S[k - 1] : null;
      const st = cur ? cur.st : { sys: 0, tools: 0, sum: 0, msg: 0, tr: 0, rag: 0 };
      let x = 0;
      KIND.forEach(([id]) => { const w = Math.min(st[id], Math.max(0, LIMIT - x)); segs[id].setAttribute('x', X(x)); segs[id].setAttribute('width', (w / LIMIT) * 580); x += st[id]; });
      const tot = Object.values(st).reduce((a, b) => a + b, 0);
      totT.textContent = cur ? `turn ${cur.turn} · ${tot}k / ${LIMIT}k tokens${cur.err ? '  ✗ over the limit' : cur.ok ? '  ✓ compacted' : ''}` : '';
      totT.setAttribute('fill', cur && cur.err ? 'var(--err)' : cur && cur.ok ? 'var(--ok)' : 'var(--text)');
      narr.innerHTML = ''; narr.className = 'caption' + (cur && cur.err ? ' err' : '');
      narr.append(el('div', { class: 'n', text: `${k}/${S.length}` }), el('div', { class: 't', html: cur ? cur.cap : 'Pick a strategy and press <b>Play</b>.' }));
      bStep.disabled = k >= S.length;
    }
    const stop = () => { running = false; bPlay.textContent = '▶ Play'; };
    function reset() { gen++; stop(); S = plan(mode); k = reduced ? S.length : 0; render(); }
    function step() { if (k >= S.length) return false; k++; render(); return k < S.length; }
    bStep.addEventListener('click', () => { stop(); step(); });
    bReset.addEventListener('click', () => { gen++; stop(); k = 0; render(); });
    bPlay.addEventListener('click', async () => {
      if (running) { stop(); return; }
      if (k >= S.length) { k = 0; render(); }
      running = true; bPlay.textContent = '⏸ Pause'; const g = ++gen;
      while (running && g === gen) { if (!step()) break; await sleep(reduced ? 600 : 1800); }
      if (g === gen) stop();
    });
    reset();
  });

  /* Start-here widget: three memory tiers; click one to see where it lives and what it costs. */
  IA.widget('agent-memory-rag-intro', (root, ctx) => {
    const { el } = ctx;
    style(el); root.classList.add('w-pyagm');
    const T = [
      ['Context window', 'this request', 'Lives in the API request. Re-sent and billed every call. Limited size. The only thing the model actually sees.'],
      ['Short-term', 'this conversation', 'Lives in your session store (Redis, Postgres). You choose which turns to re-send, and compact when it grows.'],
      ['Long-term', 'across sessions', 'Lives in tables and a vector index (pgvector). Pulled in by retrieval (RAG) or by the agent’s own memory tools.']
    ];
    const out = el('div', { class: 'out' });
    const row = el('div', { class: 'tiers' });
    T.forEach(([t, s, d], i) => { const c = el('div', { class: 'tier' + (i ? '' : ' on'), role: 'button', tabindex: '0' }, el('b', { text: t }), el('span', { class: 'tiny', text: s })); const go = () => { [...row.children].forEach((x) => x.classList.toggle('on', x === c)); out.textContent = d; }; c.addEventListener('click', go); c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); row.append(c); });
    out.textContent = T[0][2];
    root.append(row, out);
  });
})();
