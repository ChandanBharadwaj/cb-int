/* N/R/W sliders: worst-case write set (first W) vs read set (last R) on a ring of N replicas; overlap → no stale read. */
IA.widget('quorum-tunable-consistency', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-qtc-style')) document.head.append(el('style', { id: 'w-qtc-style', html: `
.w-qtc-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 8px; }
.w-qtc-sl label { font-size: 13px; display: flex; flex-direction: column; gap: 2px; }
.w-qtc-sl input { width: 100%; }
.w-qtc-v { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; margin-top: 8px; }
.w-qtc-c { border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px; background: var(--surface); font-size: 13px; }
.w-qtc-c b.ok { color: var(--ok); } .w-qtc-c b.bad { color: var(--err); }
.w-qtc-node { cursor: pointer; }
` }));
  let N = 3, R = 1, W = 1;
  const down = new Set();
  const mk = (name, min, max, val, on) => {
    const out = el('b', { text: String(val) });
    const i = el('input', { type: 'range', min, max, value: val, 'aria-label': name });
    i.addEventListener('input', () => { out.textContent = i.value; on(+i.value); });
    return { wrap: el('label', null, el('span', null, name + ' = ', out)), i, out };
  };
  const sN = mk('N (replicas)', 1, 7, N, (v) => { N = v; [...down].forEach((d) => d >= N && down.delete(d)); sync(); });
  const sW = mk('W (write acks)', 1, 3, W, (v) => { W = v; paint(); });
  const sR = mk('R (read replicas)', 1, 3, R, (v) => { R = v; paint(); });
  [sN, sW, sR].forEach((s) => s.wrap.append(s.i));
  const seg = el('div', { class: 'seg', 'aria-label': 'Preset' });
  [['ONE / ONE', 3, 1, 1], ['QUORUM / QUORUM', 3, 2, 2], ['W=ALL, R=ONE', 3, 3, 1], ['RF 5 QUORUM', 5, 3, 3]].forEach(([l, n, w, r]) => {
    const b = el('button', { text: l }); b.addEventListener('click', () => { N = n; W = w; R = r; down.clear(); sync(); }); seg.append(b);
  });
  const host = el('div', { class: 'w-stage' });
  const verdict = el('div', { class: 'w-qtc-v' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-controls' }, seg), el('div', { class: 'w-qtc-sl' }, sN.wrap, sW.wrap, sR.wrap), host, verdict, cap);

  function sync() {
    sN.i.value = N; sN.out.textContent = N;
    [sW, sR].forEach((s) => { s.i.max = N; }); W = Math.min(W, N); R = Math.min(R, N);
    sW.i.value = W; sW.out.textContent = W; sR.i.value = R; sR.out.textContent = R;
    paint();
  }
  function paint() {
    const up = [...Array(N).keys()].filter((i) => !down.has(i));
    // worst case: write acked by the first W live replicas (clockwise from 0), read asks the last R live replicas
    const ws = new Set(up.slice(0, W)), rs = new Set(up.slice(Math.max(0, up.length - R)));
    const canW = up.length >= W, canR = up.length >= R;
    const overlap = [...ws].filter((x) => rs.has(x));
    const cx = 200, cy = 120, rad = 82;
    const s = svg('svg', { viewBox: '0 0 400 240', width: '100%', role: 'img', 'aria-label': `Ring of ${N} replicas` });
    s.append(svg('circle', { cx, cy, r: rad, fill: 'none', stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
    s.append(svg('text', { x: cx, y: cy - 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--text-3)' }, 'key k'));
    s.append(svg('text', { x: cx, y: cy + 12, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--text-3)' }, `R+W = ${R + W} ${R + W > N ? '>' : '≤'} N = ${N}`));
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / N, x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
      const isD = down.has(i), inW = ws.has(i) && canW, inR = rs.has(i) && canR, both = inW && inR;
      const fill = isD ? 'var(--surface-2)' : both ? 'color-mix(in srgb, var(--ok) 35%, var(--surface))' : inW ? 'color-mix(in srgb, var(--accent) 25%, var(--surface))' : 'var(--surface)';
      const g = svg('g', { class: 'w-qtc-node', tabindex: 0, role: 'button', 'aria-label': `replica ${i + 1} ${isD ? 'down' : 'up'}` });
      g.append(svg('circle', { cx: x, cy: y, r: 22, fill, stroke: isD ? 'var(--err)' : inR ? 'var(--ok)' : 'var(--border)', 'stroke-width': inR ? 3 : 1.5, 'stroke-dasharray': isD ? '3 3' : '' }));
      g.append(svg('text', { x, y: y + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: isD ? 'var(--err)' : 'var(--text)' }, isD ? '✕' : 'r' + (i + 1)));
      const tags = [inW ? 'W' : '', inR ? 'R' : ''].filter(Boolean).join('+');
      if (tags) g.append(svg('text', { x, y: y + (y > cy ? 36 : -28), 'text-anchor': 'middle', 'font-size': 11, fill: both ? 'var(--ok)' : 'var(--text-3)' }, tags));
      const tog = () => { down.has(i) ? down.delete(i) : down.add(i); paint(); };
      g.addEventListener('click', tog); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      s.append(g);
    }
    const lg = [['color-mix(in srgb, var(--accent) 25%, var(--surface))', 'write set'], ['var(--surface)', 'read set (green ring)'], ['color-mix(in srgb, var(--ok) 35%, var(--surface))', 'both']];
    lg.forEach(([f, t], i) => { s.append(svg('rect', { x: 8, y: 196 + i * 14, width: 10, height: 10, fill: f, stroke: i === 1 ? 'var(--ok)' : 'var(--border)' })); s.append(svg('text', { x: 24, y: 205 + i * 14, 'font-size': 11, fill: 'var(--text-3)' }, t)); });
    host.innerHTML = ''; host.append(s);
    const strong = R + W > N;
    verdict.innerHTML = '';
    verdict.append(
      el('div', { class: 'w-qtc-c', html: `Writes: ${canW ? `<b class="ok">succeed</b> (${up.length} up ≥ W=${W})` : `<b class="bad">Unavailable</b> (${up.length} up &lt; W=${W})`}` }),
      el('div', { class: 'w-qtc-c', html: `Reads: ${canR ? `<b class="ok">succeed</b> (${up.length} up ≥ R=${R})` : `<b class="bad">Unavailable</b> (${up.length} up &lt; R=${R})`}` }),
      el('div', { class: 'w-qtc-c', html: strong ? `Stale read: <b class="ok">impossible</b> (sets always share ≥ ${R + W - N} replica${R + W - N > 1 ? 's' : ''})` : `Stale read: <b class="bad">possible</b> (worst case: no shared replica)` }),
      el('div', { class: 'w-qtc-c', html: `Tolerates <b>${N - W}</b> down for writes, <b>${N - R}</b> for reads` }));
    const q = Math.floor(N / 2) + 1;
    cap.firstChild.innerHTML = (strong
      ? `Every read set overlaps every write set, so the newest acknowledged value is always among the answers. The coordinator picks it by timestamp and repairs the stale replicas (read repair).`
      : `Read and write sets can be disjoint: the read may miss the latest write until hinted handoff, read repair or anti-entropy catch up.`)
      + ` Quorum for N=${N} is <b>${q}</b>. Click a replica to take it down.`;
  }
  sync();
});
