/* Leaderless quorum simulator: N/R/W, version vectors, crashes, partition, sloppy quorum, hints, read repair, anti-entropy. */
SD.widget('replication-models', function (root, ctx) {
  const { el, svg } = ctx;
  const IDS = ['A', 'B', 'C', 'D', 'E'];
  const SIDE = { A: 0, B: 0, D: 0, C: 1, E: 1 };       // partition: {A,B,D} | {C,E}
  const CSIDE = { A: 0, B: 1 };                         // client A on the left, client B on the right
  let N = 3, R = 2, W = 2, part = false, sloppy = false, lww = false;
  let nodes, cnt, clock, acked, stats, gen = 0, lastLines = [];
  function reset() {
    nodes = IDS.map((id) => ({ id, up: true, vals: [], hints: [] }));
    cnt = { A: 0, B: 0 }; clock = 0; acked = []; lastLines = [];
    stats = { ok: 0, fail: 0, stale: 0, conflicts: 0 };
  }
  reset();

  // ---- version vectors ----
  function cmp(a, b) {               // 1: a dominates, -1: b dominates, 0: equal, 2: concurrent
    let ge = true, le = true;
    ['A', 'B'].forEach((k) => { const x = a.vv[k] || 0, y = b.vv[k] || 0; if (x < y) ge = false; if (x > y) le = false; });
    return ge && le ? 0 : ge ? 1 : le ? -1 : 2;
  }
  function mergeInto(node, ver) {    // returns true if node changed
    if (node.vals.some((v) => { const c = cmp(v, ver); return c === 0 || c === 1; })) return false;
    const conc = node.vals.filter((v) => cmp(v, ver) === 2);
    if (lww && conc.length) {
      const best = conc.concat([ver]).sort((a, b) => b.ts - a.ts)[0];
      const lost = conc.concat([ver]).filter((v) => v !== best);
      stats.conflicts++;
      say(`⚠ Conflict on node ${node.id}: last-write-wins keeps <b>${best.id}</b>, silently drops ${lost.map((v) => v.id).join(', ')}.`);
      node.vals = [best];
      return true;
    }
    if (conc.length) { stats.conflicts++; say(`⚠ Node ${node.id} now holds <b>siblings</b>: ${conc.map((v) => v.id).join(', ')} | ${ver.id} (concurrent writes).`); }
    node.vals = node.vals.filter((v) => cmp(ver, v) !== 1).concat([ver]);
    return true;
  }
  const linked = (a, b) => a.up && b.up && (!part || SIDE[a.id] === SIDE[b.id]);
  const reach = (n, c) => n.up && (!part || SIDE[n.id] === CSIDE[c]);
  const pref = () => nodes.slice(0, N);
  const vvText = (v) => '[' + ['A', 'B'].filter((k) => v.vv[k]).map((k) => k + v.vv[k]).join(' ') + ']';

  function write(c) {
    const prefR = pref().filter((n) => reach(n, c));
    const missing = pref().filter((n) => !reach(n, c));
    const ctxVV = {};
    prefR.forEach((n) => n.vals.forEach((v) => ['A', 'B'].forEach((k) => { ctxVV[k] = Math.max(ctxVV[k] || 0, v.vv[k] || 0); })));
    let spares = [];
    if (sloppy && prefR.length < W) spares = nodes.slice(N).filter((n) => reach(n, c)).slice(0, missing.length);
    const lines = prefR.map((n) => [c, n.id, 'ok']).concat(missing.map((n) => [c, n.id, 'err'])).concat(spares.map((n) => [c, n.id, 'warn']));
    if (prefR.length + spares.length < W) {
      stats.fail++;
      say(`❌ Write from ${c} failed: only ${prefR.length + spares.length} of W = ${W} replicas reachable.` + (!sloppy && nodes.length > N ? ' Try a sloppy quorum.' : ''));
      return draw(lines.map((l) => [l[0], l[1], 'err']));
    }
    cnt[c]++;
    const ver = { id: c + cnt[c], vv: Object.assign({}, ctxVV, { [c]: cnt[c] }), ts: ++clock };
    prefR.forEach((n) => mergeInto(n, ver));
    spares.forEach((s, i) => { s.hints.push({ to: missing[i].id, ver }); });
    acked.push(ver); stats.ok++;
    say(`✅ Write <b>${ver.id}</b> ${vvText(ver)} from client ${c}: acked by ${prefR.map((n) => n.id).join(', ')}` +
      (spares.length ? `, plus hints on ${spares.map((s, i) => s.id + '→' + missing[i].id).join(', ')}` : '') +
      (missing.length ? `. Missed: ${missing.map((n) => n.id).join(', ')}.` : '.'));
    draw(lines);
  }

  function read(c) {
    const prefR = pref().filter((n) => reach(n, c));
    if (prefR.length < R) {
      stats.fail++;
      say(`❌ Read from ${c} failed: only ${prefR.length} of R = ${R} replicas reachable.`);
      return draw(pref().map((n) => [c, n.id, 'err']));
    }
    const asked = prefR.slice().sort(() => Math.random() - 0.5).slice(0, R);   // the R fastest replies
    let res = [];
    asked.forEach((n) => n.vals.forEach((v) => {
      if (res.some((r) => cmp(r, v) === 0 || cmp(r, v) === 1)) return;
      res = res.filter((r) => cmp(v, r) !== 1).concat([v]);
    }));
    if (lww && res.length > 1) res = [res.sort((a, b) => b.ts - a.ts)[0]];
    const latest = acked.length ? acked[acked.length - 1] : null;
    const stale = lww ? (latest && !res.some((r) => r.ts >= latest.ts))
      : acked.some((a) => !res.some((r) => { const k = cmp(r, a); return k === 0 || k === 1; }));
    if (stale) stats.stale++;
    const got = res.length ? res.map((v) => v.id).join(' | ') : 'nothing';
    let msg = `Read from ${c} asked ${asked.map((n) => n.id).join(', ')} → <b>${got}</b>`;
    if (res.length > 1) msg += ' (siblings: the app must merge them and write back)';
    if (stale) msg += ` <b style="color:var(--err)">STALE</b>: misses an acknowledged write${R + W <= N ? ' because R + W ≤ N' : part ? ' on the other side of the partition' : ''}.`;
    else msg += ' ✓ fresh.';
    let repaired = [];
    asked.forEach((n) => { let ch = false; res.forEach((v) => { if (mergeInto(n, v)) ch = true; }); if (ch) repaired.push(n.id); });
    if (repaired.length) msg += ` Read repair updated ${repaired.join(', ')}.`;
    say(msg);
    draw(pref().map((n) => [c, n.id, asked.includes(n) ? (stale ? 'warn' : 'ok') : reach(n, c) ? 'idle' : 'err']));
  }

  function handoff(quiet) {
    let moved = 0;
    nodes.forEach((s) => { s.hints = s.hints.filter((h) => {
      const t = nodes.find((n) => n.id === h.to);
      if (!linked(s, t)) return true;
      mergeInto(t, h.ver); moved++; return false;
    }); });
    if (moved && !quiet) say(`↪ Hinted handoff delivered ${moved} write(s) to their owners.`);
    return moved;
  }
  function antiEntropy() {
    let fixes = 0;
    const p = pref();
    for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) {
      if (i === j || !linked(p[i], p[j])) continue;
      p[i].vals.slice().forEach((v) => { if (mergeInto(p[j], v)) fixes++; });
    }
    const h = handoff(true);
    say(`🌳 Anti-entropy: replicas compared Merkle trees and copied ${fixes} missing version(s)` + (h ? `; ${h} hint(s) delivered.` : '.') + (part ? ' Nodes across the partition cannot sync.' : ''));
    draw([]);
  }

  // ---- controls ----
  const ctlN = range('N', 1, 5, () => N, (v) => { N = v; R = Math.min(R, N); W = Math.min(W, N); });
  const ctlW = range('W', 1, 5, () => W, (v) => { W = Math.min(v, N); });
  const ctlR = range('R', 1, 5, () => R, (v) => { R = Math.min(v, N); });
  function range(name, min, max, get, set) {
    const out = el('b', { text: get() });
    const inp = el('input', { type: 'range', min, max, value: get(), 'aria-label': name });
    inp.addEventListener('input', () => { set(+inp.value); syncCtl(); draw(lastLines); });
    return { lab: el('label', null, name + ' = ', out, ' ', inp), out, inp, get };
  }
  function syncCtl() { [ctlN, ctlW, ctlR].forEach((c) => { c.out.textContent = c.get(); c.inp.value = c.get(); }); }
  const btn = (t, f, cls) => { const b = el('button', { class: 'btn' + (cls ? ' ' + cls : ''), text: t }); b.addEventListener('click', f); return b; };
  const partBtn = btn('Partition: off', () => { part = !part; partBtn.textContent = 'Partition: ' + (part ? 'on' : 'off'); say(part ? '✂ Network split: {A, B, D} with client A | {C, E} with client B.' : '🔗 Partition healed.'); if (!part) handoff(); draw([]); });
  const slopBtn = btn('Sloppy quorum: off', () => { sloppy = !sloppy; slopBtn.textContent = 'Sloppy quorum: ' + (sloppy ? 'on' : 'off'); draw(lastLines); });
  const lwwBtn = btn('Conflicts: siblings', () => { lww = !lww; lwwBtn.textContent = 'Conflicts: ' + (lww ? 'last-write-wins' : 'siblings'); draw(lastLines); });
  root.append(
    el('div', { class: 'w-controls' }, ctlN.lab, ctlW.lab, ctlR.lab),
    el('div', { class: 'w-controls' }, btn('✎ Write A', () => write('A'), 'primary'), btn('👁 Read A', () => read('A')), btn('✎ Write B', () => write('B'), 'primary'), btn('👁 Read B', () => read('B'))),
    el('div', { class: 'w-controls' }, partBtn, slopBtn, lwwBtn, btn('🌳 Anti-entropy', antiEntropy), btn('↺ Reset', () => { reset(); log.innerHTML = ''; say('Reset. All nodes empty and up.'); draw([]); }))
  );
  const stage = el('div', { class: 'w-stage' });
  const statsEl = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, statsEl, log);
  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 40) log.lastChild.remove(); }

  // ---- drawing ----
  let narrow = ctx.narrow;
  function layout() {
    if (narrow) {
      const pos = { A: [8, 72], B: [8, 164], D: [8, 256], C: [202, 72], E: [202, 164] };
      return { W: 360, H: 346, bw: 150, bh: 80, f: 14, lh: 21, pos, cl: { A: [8, 8, 150, 40], B: [202, 8, 150, 40] }, px: 180 };
    }
    const pos = { A: [8, 118], B: [128, 118], D: [248, 118], C: [392, 118], E: [512, 118] };
    return { W: 620, H: 222, bw: 112, bh: 92, f: 13, lh: 22, pos, cl: { A: [88, 10, 170, 40], B: [392, 10, 170, 40] }, px: 370 };
  }
  function draw(lines) {
    lastLines = lines;
    const L = layout(), my = ++gen;
    stage.innerHTML = '';
    const S = svg('svg', { viewBox: `0 0 ${L.W} ${L.H}`, role: 'img', 'aria-label': 'Five replica nodes and two clients' });
    const T = (x, y, t, o) => svg('text', Object.assign({ x, y, text: t, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:${(o && o.w) || 600} ${L.f}px var(--mono)` }, o && o.a));
    const col = { ok: 'var(--ok)', err: 'var(--err)', warn: 'var(--warn)', idle: 'var(--border)' };
    lines.forEach(([c, id, tone]) => {
      const a = L.cl[c], b = L.pos[id];
      S.append(svg('line', { x1: a[0] + a[2] / 2, y1: a[1] + a[3], x2: b[0] + L.bw / 2, y2: b[1], stroke: col[tone], 'stroke-width': tone === 'idle' ? 1.2 : 2.4, 'stroke-dasharray': tone === 'err' ? '5 4' : tone === 'idle' ? '3 4' : '' }));
    });
    if (part) {
      S.append(svg('line', { x1: L.px, y1: 2, x2: L.px, y2: L.H - 2, stroke: 'var(--err)', 'stroke-width': 3, 'stroke-dasharray': '8 6' }));
    }
    ['A', 'B'].forEach((c) => {
      const [x, y, w, h] = L.cl[c];
      S.append(svg('rect', { x, y, width: w, height: h, rx: 8, fill: 'color-mix(in srgb, var(--accent) 18%, var(--surface))', stroke: 'var(--accent)' }));
      S.append(T(x + w / 2, y + h / 2 + L.f * 0.36, 'Client ' + c, { w: 700 }));
    });
    nodes.forEach((n, i) => {
      const [x, y] = L.pos[n.id], owner = i < N, cx = x + L.bw / 2;
      const g = svg('g', { style: 'cursor:pointer' });
      g.addEventListener('click', () => {
        n.up = !n.up;
        say(n.up ? `Node ${n.id} restored. It may hold old data until handoff, read repair or anti-entropy.` : `💥 Node ${n.id} crashed (it keeps its disk, but answers nothing).`);
        if (n.up) handoff();
        draw(lastLines);
      });
      g.append(svg('rect', { x, y, width: L.bw, height: L.bh, rx: 8, fill: n.up ? 'var(--surface-2)' : 'color-mix(in srgb, var(--err) 14%, var(--surface))', stroke: !n.up ? 'var(--err)' : owner ? 'var(--accent)' : 'var(--border)', 'stroke-width': owner ? 2 : 1.2, 'stroke-dasharray': n.up ? '' : '6 4' }));
      g.append(T(cx, y + L.lh, n.id + (n.up ? (owner ? ' · owner' : ' · spare') : ' · DOWN'), { w: 700, a: { fill: n.up ? (owner ? 'var(--text)' : 'var(--text-3)') : 'var(--err)' } }));
      const vals = n.vals.map((v) => v.id).join(' | ') || '—';
      g.append(T(cx, y + L.lh * 2, vals, { a: { fill: n.vals.length > 1 ? 'var(--warn)' : 'var(--text)' } }));
      const third = n.hints.length ? 'hint→' + n.hints.map((h) => h.to + ':' + h.ver.id).join(',') : n.vals.length === 1 ? vvText(n.vals[0]) : n.vals.length > 1 ? 'siblings!' : '';
      g.append(T(cx, y + L.lh * 3, third, { w: 500, a: { fill: n.hints.length ? 'var(--warn)' : 'var(--text-3)' } }));
      S.append(g);
    });
    stage.append(S);
    if (my !== gen) return;
    statsEl.innerHTML = '';
    const ov = R + W > N;
    [['N / W / R', `${N} / ${W} / ${R}`], ['R + W > N', ov ? 'yes ✓' : 'no ⚠'], ['writes ok / failed', `${stats.ok} / ${stats.fail}`], ['stale reads', stats.stale], ['conflicts', stats.conflicts]]
      .forEach(([k, v]) => statsEl.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }
  say('Try: Write A, crash C, Write A, restore C, then Read B a few times. Then turn on the partition and write from both clients.');
  draw([]);
  ctx.onResize((nw) => { narrow = nw; draw(lastLines); });
});
