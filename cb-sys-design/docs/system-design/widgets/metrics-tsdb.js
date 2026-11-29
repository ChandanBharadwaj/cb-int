/* The Gorilla encoder on a short series: delta-of-delta timestamps and XOR'd float64 values, real bit strings. */
SD.widget('metrics-tsdb', function (root, ctx) {
  const { el, svg } = ctx;
  let kind = 'gauge', jitter = false, narrow = ctx.narrow, rows = [], sel = 2, data = null;
  const dv = new DataView(new ArrayBuffer(8));
  const f2b = (x) => { dv.setFloat64(0, x); return dv.getBigUint64(0); };
  const b64 = (n) => n.toString(2).padStart(64, '0');
  const bin = (n, w) => (w === 32 ? (n >>> 0) : ((n % (1 << w)) + (1 << w)) % (1 << w)).toString(2).padStart(w, '0');

  function gen() {
    const N = 12, ts = [], vals = [];
    let t = 1700000000000, v = kind === 'counter' ? 1000 : 42;
    for (let i = 0; i < N; i++) {
      ts.push(t + (jitter && i ? Math.round((Math.random() - 0.5) * 40) : 0));
      t += 15000;
      if (kind === 'const') v = 1;
      else if (kind === 'counter') v += Math.floor(Math.random() * 40);
      else if (kind === 'gauge') v = 42 + Math.round(Math.random() * 16) / 4;      // steps of 0.25
      else v = 0.42 + Math.random() * 0.05;                                         // full-precision noise
      vals.push(v);
    }
    data = { ts, vals };
  }

  function encode() {                           // returns one record per sample with its exact bits
    const { ts, vals } = data; rows = [];
    let prevDelta = 0, pl = -1, pt = -1;
    for (let i = 0; i < ts.length; i++) {
      const r = { i, t: ts[i], v: vals[i] };
      if (i === 0) { r.tsBits = b64(BigInt(ts[0])); r.tsHow = 'first timestamp stored in full (64 bits)'; r.vBits = b64(f2b(vals[0])); r.vHow = 'first value stored in full (64 bits)'; rows.push(r); continue; }
      const delta = ts[i] - ts[i - 1], dod = delta - prevDelta;
      r.delta = delta;
      if (i === 1) { r.tsBits = bin(delta, 14); r.tsHow = 'first Δ = ' + delta + ' ms, stored in 14 bits'; }
      else {
        r.dod = dod;
        const c = dod === 0 ? ['0', 0] : dod >= -63 && dod <= 64 ? ['10', 7] : dod >= -255 && dod <= 256 ? ['110', 9] : dod >= -2047 && dod <= 2048 ? ['1110', 12] : ['1111', 32];
        r.tsBits = c[0] + (c[1] ? ' ' + bin(dod, c[1]) : '');
        r.tsHow = 'Δ = ' + delta + ' ms, ΔΔ = ' + (dod > 0 ? '+' : '') + dod + (c[1] ? ' → prefix ' + c[0] + ' + ' + c[1] + ' bits' : ' → the single bit 0');
      }
      prevDelta = delta;
      const x = f2b(vals[i]) ^ f2b(vals[i - 1]);
      if (x === 0n) { r.vBits = '0'; r.vHow = 'same value as before → the single bit 0'; r.xor = null; }
      else {
        const s = b64(x), lead = Math.min(s.indexOf('1'), 31), trail = 63 - s.lastIndexOf('1');
        if (pl >= 0 && lead >= pl && trail >= pt) {
          r.vBits = '10 ' + s.slice(pl, 64 - pt); r.vHow = 'fits the previous window → control 10 + ' + (64 - pl - pt) + ' bits';
          r.xor = [s.slice(0, pl), s.slice(pl, 64 - pt), s.slice(64 - pt)];
        } else {
          const len = 64 - lead - trail;
          r.vBits = '11 ' + bin(lead, 5) + ' ' + bin(len & 63, 6) + ' ' + s.slice(lead, 64 - trail);
          r.vHow = 'new window → control 11 + 5 bits (leading zeros = ' + lead + ') + 6 bits (length = ' + len + ') + ' + len + ' bits';
          r.xor = [s.slice(0, lead), s.slice(lead, 64 - trail), s.slice(64 - trail)];
          pl = lead; pt = trail;
        }
      }
      rows.push(r);
    }
    rows.forEach((r) => { r.nt = r.tsBits.replace(/ /g, '').length; r.nv = r.vBits.replace(/ /g, '').length; });
  }

  // ---- controls
  const kinds = [['gauge', 'Gauge (0.25 steps)'], ['counter', 'Counter'], ['const', 'Constant'], ['noisy', 'Noisy float']];
  const kBtns = kinds.map(([k, l]) => { const b = el('button', { class: 'btn', text: l }); b.addEventListener('click', () => { kind = k; regen(); }); return b; });
  const jBtn = el('button', { class: 'btn', text: 'Scrape jitter: off' });
  jBtn.addEventListener('click', () => { jitter = !jitter; jBtn.textContent = 'Scrape jitter: ' + (jitter ? '±20 ms' : 'off'); regen(); });
  const nBtn = el('button', { class: 'btn primary', text: '↻ New data' });
  nBtn.addEventListener('click', regen);
  root.append(el('div', { class: 'w-controls' }, ...kBtns), el('div', { class: 'w-controls' }, nBtn, jBtn));
  const stage = el('div', { class: 'w-stage' });
  const S = svg('svg', { role: 'img', 'aria-label': 'Bits used per sample' });
  stage.append(S);
  stage.append(el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Bar: <b style="color:var(--accent)">■</b> timestamp bits · <b style="color:var(--ok)">■</b> value bits · outline = 128 bits uncompressed.' }));
  const stats = el('div', { class: 'w-stats' });
  const detail = el('div', { class: 'w-log', 'aria-live': 'polite', style: { overflowWrap: 'anywhere' } });
  root.append(stage, stats, detail);

  function regen() { gen(); encode(); draw(); }
  function fmtV(v) { return kind === 'noisy' ? v.toFixed(6) : String(v); }

  function draw() {
    kBtns.forEach((b, i) => b.classList.toggle('primary', kinds[i][0] === kind));
    const W = narrow ? 360 : 640, F = narrow ? 13.5 : 12.5, RH = narrow ? 44 : 38, show = rows.slice(0, narrow ? 8 : 12);
    if (sel >= show.length) sel = show.length - 1;
    S.setAttribute('viewBox', '0 0 ' + W + ' ' + (show.length * RH + 4));
    S.innerHTML = '';
    const BW = W - 12;
    show.forEach((r, k) => {
      const y = k * RH + 2;
      const g = svg('g', { style: 'cursor:pointer' });
      g.append(svg('rect', { x: 1, y: y, width: W - 2, height: RH - 3, rx: 5, fill: k === sel ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))' : 'transparent', stroke: k === sel ? 'var(--accent)' : 'transparent' }));
      const left = '#' + (r.i + 1) + '  ' + (r.i === 0 ? 'full' : r.i === 1 ? 'Δ ' + r.delta : 'ΔΔ ' + (r.dod > 0 ? '+' : '') + r.dod) + '  v=' + fmtV(r.v);
      g.append(svg('text', { x: 6, y: y + F + 2, fill: 'var(--text)', style: 'font:600 ' + F + 'px var(--mono)', text: left }));
      g.append(svg('text', { x: W - 6, y: y + F + 2, 'text-anchor': 'end', fill: 'var(--text-3)', style: 'font:700 ' + F + 'px var(--mono)', text: r.nt + '+' + r.nv + ' b' }));
      const by = y + F + 9, bh = RH - F - 17;
      g.append(svg('rect', { x: 6, y: by, width: BW, height: bh, rx: 2, fill: 'none', stroke: 'var(--border)' }));
      const wt = Math.max(1.5, r.nt / 128 * BW), wv = Math.max(1.5, r.nv / 128 * BW);
      g.append(svg('rect', { x: 6, y: by, width: wt, height: bh, rx: 2, fill: 'var(--accent)' }));
      g.append(svg('rect', { x: 6 + wt + 1, y: by, width: wv, height: bh, rx: 2, fill: 'var(--ok)' }));
      g.addEventListener('click', () => { sel = k; draw(); });
      S.append(g);
    });
    const bits = rows.reduce((a, r) => a + r.nt + r.nv, 0), rest = rows.slice(1).reduce((a, r) => a + r.nt + r.nv, 0);
    const st = { samples: rows.length, raw: rows.length * 16 + ' B', compressed: Math.ceil(bits / 8) + ' B', 'after the first': (rest / (rows.length - 1) / 8).toFixed(2) + ' B / sample', ratio: (rows.length * 128 / bits).toFixed(1) + '×' };
    stats.innerHTML = '';
    Object.entries(st).forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: k + ': <b>' + v + '</b>' })));
    const r = show[sel];
    let h = '<div><b>Sample #' + (r.i + 1) + '</b> · t = +' + ((r.t - rows[0].t) / 1000).toFixed(3) + ' s · value ' + fmtV(r.v) + '</div>';
    h += '<div><b style="color:var(--accent)">Timestamp</b>: ' + r.tsHow + '<br><code>' + r.tsBits + '</code></div>';
    if (r.xor) h += '<div>XOR with previous value:<br><code><span style="opacity:.45">' + r.xor[0] + '</span><b style="color:var(--ok)">' + r.xor[1] + '</b><span style="opacity:.45">' + r.xor[2] + '</span></code></div>';
    h += '<div><b style="color:var(--ok)">Value</b>: ' + r.vHow + '<br><code>' + r.vBits + '</code></div>';
    h += '<div class="muted">Twelve samples are shown, so the two full 64-bit entries dominate the total. A real chunk holds about 120 samples and the fixed cost fades.</div>';
    detail.innerHTML = h;
  }

  regen();
  ctx.onResize((n) => { narrow = n; draw(); });
});
