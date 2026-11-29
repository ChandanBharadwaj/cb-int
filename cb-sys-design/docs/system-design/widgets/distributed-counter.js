/* A real HyperLogLog: 32-bit hash, p index bits, rank of the first 1-bit, max per register, bias-corrected harmonic mean. */
SD.widget('distributed-counter', function (root, ctx) {
  const { el, svg } = ctx;
  let p = 6, m = 64, reg = new Uint8Array(m), narrow = ctx.narrow;
  let ids = [], nextId = 1, seenEvents = 0, changed = new Set(), last = null;

  function hash32(id) {                       // murmur3 finalizer: spreads consecutive ids over all 32 bits
    let h = Math.imul(id, 0x9e3779b1) ^ 0x5bd1e995;
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function slot(h) {                          // first p bits pick the register, the rest give the rank
    const idx = h >>> (32 - p);
    const w = (h << p) >>> 0;
    const rank = w === 0 ? 32 - p + 1 : Math.clz32(w) + 1;
    return { idx, rank };
  }
  function addTo(r, id) {
    const h = hash32(id), s = slot(h);
    const up = s.rank > r[s.idx];
    if (up) r[s.idx] = s.rank;
    return { h, idx: s.idx, rank: s.rank, up };
  }
  function estimate(r) {
    const mm = r.length;
    const alpha = mm === 16 ? 0.673 : mm === 32 ? 0.697 : mm === 64 ? 0.709 : 0.7213 / (1 + 1.079 / mm);
    let sum = 0, zeros = 0;
    for (let i = 0; i < mm; i++) { sum += Math.pow(2, -r[i]); if (r[i] === 0) zeros++; }
    const raw = alpha * mm * mm / sum;
    if (raw <= 2.5 * mm && zeros > 0) return { e: mm * Math.log(mm / zeros), mode: 'linear counting (many empty registers)' };
    return { e: raw, mode: 'harmonic mean' };
  }

  // ---- controls
  const btn = (t, f, primary) => { const b = el('button', { class: 'btn' + (primary ? ' primary' : ''), text: t }); b.addEventListener('click', f); return b; };
  const mBtns = [4, 6, 8].map((pp) => btn((1 << pp) + ' registers', () => setP(pp)));
  root.append(el('div', { class: 'w-controls' },
    btn('+1 viewer', () => addNew(1), true), btn('+100', () => addNew(100)), btn('+5,000', () => addNew(5000)),
    btn('↻ Replay 1,000 seen', replay), btn('⊕ Merge another server', merge), btn('↺ Reset', () => { ids = []; nextId = 1; seenEvents = 0; reg = new Uint8Array(m); changed = new Set(); last = null; log.innerHTML = ''; draw(); })));
  root.append(el('div', { class: 'w-controls' }, el('span', { class: 'muted', text: 'Size:' }), ...mBtns));
  const stage = el('div', { class: 'w-stage' });
  const S = svg('svg', { role: 'img', 'aria-label': 'HyperLogLog registers' });
  stage.append(S);
  const legend = el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' } });
  stage.append(legend);
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, stats, log);
  function say(h) { log.prepend(el('div', { html: h })); while (log.children.length > 30) log.lastChild.remove(); }

  function addNew(n) {
    changed = new Set();
    for (let i = 0; i < n; i++) { const id = nextId++; ids.push(id); seenEvents++; const a = addTo(reg, id); if (a.up) changed.add(a.idx); last = a; last.id = id; }
    say(n === 1 ? 'viewer #' + last.id + ' → register <b>' + last.idx + '</b>, rank <b>' + last.rank + '</b>: ' + (last.up ? 'new maximum, register updated' : 'not larger than the stored value, nothing changes')
      : '+' + n + ' new viewers → <b>' + changed.size + '</b> of ' + m + ' registers changed. Most hashes are not a new record for their register.');
    draw();
  }
  function replay() {
    if (!ids.length) { say('Add some viewers first.'); return; }
    changed = new Set(); let ups = 0;
    for (let i = 0; i < 1000; i++) { const id = ids[Math.floor(Math.random() * ids.length)]; seenEvents++; if (addTo(reg, id).up) ups++; }
    say('Replayed 1,000 views from viewers already counted → <b>' + ups + '</b> registers changed. The same id always hashes to the same register and rank, so duplicates are free.');
    draw();
  }
  function merge() {                          // another server saw 500 viewers, half of them the same people
    const other = new Uint8Array(m), old = ids.slice();
    for (let i = 0; i < 500; i++) {
      let id;
      if (i < 250 && old.length) id = old[Math.floor(Math.random() * old.length)];
      else { id = nextId++; ids.push(id); }
      seenEvents++; addTo(other, id);
    }
    changed = new Set();
    for (let i = 0; i < m; i++) if (other[i] > reg[i]) { reg[i] = other[i]; changed.add(i); }
    say('Merged a second sketch (500 views, about half from people already counted): <b>max per register</b>. ' + changed.size + ' registers rose. The overlap is not counted twice.');
    draw();
  }
  function setP(pp) {                         // rebuild from the same viewers so sizes can be compared fairly
    p = pp; m = 1 << p; reg = new Uint8Array(m); changed = new Set();
    ids.forEach((id) => addTo(reg, id));
    if (last) { const s = slot(last.h); last.idx = s.idx; last.rank = s.rank; }
    say('Now ' + m + ' registers (' + p + ' index bits). Expected error ≈ 1.04 / √' + m + ' = <b>±' + (104 / Math.sqrt(m)).toFixed(1) + '%</b>. Redis uses 16,384 registers for ±0.81%.');
    draw();
  }

  function draw() {
    mBtns.forEach((b, i) => b.classList.toggle('primary', [4, 6, 8][i] === p));
    const W = narrow ? 360 : 640, F = narrow ? 13.5 : 12.5;
    const cols = narrow ? (m === 256 ? 16 : 8) : (m === 256 ? 32 : 16);
    const rows = m / cols, cell = (W - 8) / cols, TOP = 54, H = TOP + rows * cell + 6;
    S.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    S.innerHTML = '';
    // last hash, bit by bit
    const t = svg('text', { x: 4, y: 18, style: 'font:600 ' + F + 'px var(--mono)', fill: 'var(--text-3)' });
    if (last) {
      const bits = last.h.toString(2).padStart(32, '0');
      const z = Math.min(last.rank - 1, 32 - p);
      [[bits.slice(0, p), 'var(--accent)'], [bits.slice(p, p + z), 'var(--warn)'], [bits.slice(p + z, p + z + 1), 'var(--ok)'], [bits.slice(p + z + 1), 'var(--text-3)']]
        .forEach(([s, c]) => { if (s) t.append(svg('tspan', { fill: c, text: s })); });
    } else t.textContent = 'hash bits appear here';
    S.append(t);
    S.append(svg('text', { x: 4, y: 40, style: 'font:500 ' + F + 'px var(--sans)', fill: 'var(--text-3)', text: last ? 'register ' + last.idx + ' · rank ' + last.rank + ' (zeros + 1)' : 'press +1 viewer' }));
    for (let i = 0; i < m; i++) {
      const x = 4 + (i % cols) * cell, y = TOP + Math.floor(i / cols) * cell, v = reg[i];
      S.append(svg('rect', { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, rx: 3,
        fill: v ? 'color-mix(in srgb, var(--accent) ' + Math.min(85, 10 + v * 9) + '%, var(--surface))' : 'var(--surface-2)',
        stroke: changed.has(i) ? 'var(--ok)' : (last && last.idx === i ? 'var(--accent)' : 'var(--border)'), 'stroke-width': changed.has(i) || (last && last.idx === i) ? 2.5 : 1 }));
      if (m <= 64) S.append(svg('text', { x: x + cell / 2, y: y + cell / 2 + F * 0.36, 'text-anchor': 'middle', fill: v > 5 ? '#fff' : 'var(--text)', style: 'font:700 ' + (F + 0.5) + 'px var(--mono)', text: v }));
    }
    legend.innerHTML = 'Hash colours: <b style="color:var(--accent)">register index</b> · <b style="color:var(--warn)">leading zeros</b> · <b style="color:var(--ok)">first 1</b>. Each square is one register; darker = larger stored rank. <b style="color:var(--ok)">Green border</b> = changed by the last action.' + (m > 64 ? ' Numbers are hidden at this size.' : '');
    const exact = ids.length, est = estimate(reg), err = exact ? (est.e - exact) / exact * 100 : 0;
    const st = { 'exact unique': ctx.fmt.num(exact), 'HLL estimate': ctx.fmt.num(Math.round(est.e)), error: (err >= 0 ? '+' : '') + err.toFixed(1) + '%', 'expected ±': (104 / Math.sqrt(m)).toFixed(1) + '%', 'views seen': ctx.fmt.num(seenEvents), 'HLL size': Math.ceil(m * 6 / 8) + ' B', 'exact set': ctx.fmt.bytes(exact * 8), formula: est.mode };
    stats.innerHTML = '';
    Object.entries(st).forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: k + ': <b>' + v + '</b>' })));
  }

  addNew(300);
  say('Started with 300 viewers. Try <b>+5,000</b>, then <b>Replay</b>, then switch the size.');
  ctx.onResize((n) => { narrow = n; draw(); });
});
