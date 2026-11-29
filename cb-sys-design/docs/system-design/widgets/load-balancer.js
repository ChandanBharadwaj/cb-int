/* Queueing simulation of balancing algorithms: round robin, random, least connections,
   power of two choices, and a real Maglev lookup table. One server can be slowed or killed. */
SD.widget('load-balancer', function (root, ctx) {
  const { el, svg } = ctx;
  const N = 6, SERVICE = 0.1, QCAP = 40, M = 251, PROBE = 3;   // 100 ms mean service, Maglev table size (prime)
  let algo = 'rr', load = 0.8, outlier = false, narrow = ctx.narrow;
  let srv, now, rr, done, errors, served, table, probeAt, lastPick = -1;

  function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; }
  const expo = (mean) => -Math.log(1 - Math.random()) * mean;
  // Maglev (NSDI 2016, section 3.4): each backend fills free slots in its own permutation order
  function maglev(ids) {
    const t = new Array(M).fill(-1); if (!ids.length) return t;
    const p = ids.map((i) => ({ i, off: hash('off' + i) % M, skip: hash('skip' + i) % (M - 1) + 1, next: 0 }));
    let filled = 0;
    while (filled < M) for (const b of p) {
      let c; do { c = (b.off + b.next * b.skip) % M; b.next++; } while (t[c] >= 0);
      t[c] = b.i; if (++filled === M) break;
    }
    return t;
  }
  const pool = () => srv.filter((s) => !s.ejected);
  function rebuild(why) {
    const old = table, ids = pool().map((s) => s.i);
    table = maglev(ids);
    if (old && algo === 'maglev') { let ch = 0; for (let i = 0; i < M; i++) if (old[i] !== table[i]) ch++; say(`Maglev table rebuilt (${why}): <b>${Math.round(100 * ch / M)}%</b> of ${M} slots changed; the minimum possible is about ${Math.round(100 / Math.max(ids.length, new Set(old).size, 1))}%.`); }
  }
  function reset() {
    srv = []; for (let i = 0; i < N; i++) srv.push({ i, q: [], rem: 0, speed: 1, alive: true, ejected: false, fails: 0 });
    now = 0; rr = 0; done = []; errors = 0; served = 0; probeAt = PROBE; table = null; rebuild('start');
  }
  function choose() {
    const p = pool(); if (!p.length) return null;
    if (algo === 'rr') return p[rr++ % p.length];
    if (algo === 'rand') return p[Math.floor(Math.random() * p.length)];
    if (algo === 'lc') { const m = Math.min.apply(null, p.map((s) => s.q.length)); const c = p.filter((s) => s.q.length === m); return c[Math.floor(Math.random() * c.length)]; }
    if (algo === 'p2c') { const a = p[Math.floor(Math.random() * p.length)]; let b = a; while (p.length > 1 && b === a) b = p[Math.floor(Math.random() * p.length)]; return a.q.length <= b.q.length ? a : b; }
    return srv[table[hash('client' + Math.floor(Math.random() * 5000)) % M]];   // maglev: hash of the client key
  }
  function eject(s, why) { if (s.ejected) return; s.ejected = true; s.q = []; say(`S${s.i + 1} <b>ejected</b> by ${why}. No more traffic is sent to it.`); rebuild('S' + (s.i + 1) + ' removed'); }
  function advance(dt) {
    now += dt;
    let n = 0, lam = load * N / SERVICE * dt;                      // Poisson arrivals
    for (let L = Math.exp(-lam), p = Math.random(); p > L; p *= Math.random()) n++;
    for (let k = 0; k < n; k++) {
      const s = choose(); if (!s) { errors++; continue; }
      lastPick = s.i;
      if (!s.alive) { errors++; s.fails++; if (outlier && s.fails >= 5) eject(s, 'outlier detection (5 consecutive failures)'); continue; }
      if (s.q.length >= QCAP) { errors++; continue; }               // queue full: 503
      s.q.push(now); if (s.q.length === 1) s.rem = expo(SERVICE);
    }
    srv.forEach((s) => {
      if (!s.alive) return;
      let budget = dt * s.speed;
      while (s.q.length && budget > 0) {
        if (s.rem <= budget) { budget -= s.rem; done.push(now - s.q.shift()); served++; s.rem = s.q.length ? expo(SERVICE) : 0; }
        else { s.rem -= budget; budget = 0; }
      }
    });
    if (done.length > 600) done.splice(0, done.length - 600);
    if (now >= probeAt) {                                           // active health check
      probeAt += PROBE;
      srv.forEach((s) => { if (!s.alive) eject(s, 'the active health check'); else if (s.ejected) { s.ejected = false; s.fails = 0; say(`S${s.i + 1} passed its health check and is <b>back in the pool</b>.`); rebuild('S' + (s.i + 1) + ' added'); } });
    }
  }

  // ---- UI ----
  root.innerHTML = '';
  const names = { rr: 'Round robin', rand: 'Random', lc: 'Least conn', p2c: 'Two choices', maglev: 'Maglev hash' };
  const tips = {
    rr: '<b>Round robin</b>: each server in turn. Blind to queue length, so a slow server falls behind.',
    rand: '<b>Random</b>: no state at all. Queues wander apart by chance, even with equal servers.',
    lc: '<b>Least connections</b>: always the shortest queue. Best with one balancer and exact counts.',
    p2c: '<b>Power of two choices</b>: two random servers, take the shorter queue. Nearly as even as least connections for one comparison.',
    maglev: '<b>Maglev hash</b>: the client key picks a slot in a lookup table. Same client, same server. It ignores load.'
  };
  const aRow = el('div', { class: 'w-controls' });
  const ab = Object.keys(names).map((k) => { const b = el('button', { class: 'btn', text: names[k] }); b.addEventListener('click', () => { algo = k; paint(); say(tips[k]); draw(); }); aRow.append(b); return [k, b]; });
  function paint() { ab.forEach(([k, b]) => { b.classList.toggle('primary', k === algo); b.setAttribute('aria-pressed', k === algo); }); }
  const loadOut = el('b', { text: '80%' });
  const loadIn = el('input', { type: 'range', min: 40, max: 95, step: 5, value: 80, 'aria-label': 'Offered load' });
  loadIn.addEventListener('input', () => { load = +loadIn.value / 100; loadOut.textContent = loadIn.value + '%'; });
  const slowB = el('button', { class: 'btn', text: 'Slow S3: off' });
  slowB.addEventListener('click', () => { const s = srv[2]; s.speed = s.speed === 1 ? 0.3 : 1; slowB.textContent = 'Slow S3: ' + (s.speed === 1 ? 'off' : '30% speed'); say(s.speed === 1 ? 'S3 is back to full speed.' : 'S3 now works at <b>30% speed</b>. Watch which algorithms notice.'); draw(); });
  const killB = el('button', { class: 'btn', text: 'Kill S5' });
  killB.addEventListener('click', () => { const s = srv[4]; s.alive = !s.alive; if (!s.alive) { s.q = []; s.fails = 0; say(`S5 <b>crashed</b>. The balancer does not know until a health check runs (every ${PROBE} s) or outlier detection trips.`); } else say('S5 restarted. It rejoins after the next health check.'); killB.textContent = s.alive ? 'Kill S5' : 'Restart S5'; draw(); });
  const outB = el('button', { class: 'btn', text: 'Outlier ejection: off' });
  outB.addEventListener('click', () => { outlier = !outlier; outB.textContent = 'Outlier ejection: ' + (outlier ? 'on' : 'off'); });
  const ctl = el('div', { class: 'w-controls' }, el('label', null, 'Load ', loadOut, ' ', loadIn), slowB, killB, outB);
  const stepB = el('button', { class: 'btn primary', text: '▶ Step 2 s' });
  stepB.addEventListener('click', () => { for (let i = 0; i < 100; i++) advance(0.02); draw(); });
  if (ctx.reduced) ctl.prepend(stepB);
  const stage = el('div', { class: 'w-stage' });
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(aRow, ctl, stage, el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Bar = requests queued on that server (limit ' + QCAP + '). <b style="color:var(--warn)">■</b> slow · <b style="color:var(--err)">■</b> dead but still in the pool · grey = ejected.' }), stats, log);
  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 25) log.lastChild.remove(); }

  function draw() {
    stage.innerHTML = '';
    const W = narrow ? 360 : 560, H = 230, F = narrow ? 14 : 12.5, base = H - 28, top = 24, colW = (W - 16) / N, bw = Math.min(colW - 10, 54);
    const S_ = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Queue length per server' });
    S_.append(svg('line', { x1: 8, y1: base, x2: W - 8, y2: base, stroke: 'var(--border)' }));
    srv.forEach((s) => {
      const cx = 8 + colW * (s.i + 0.5), x = cx - bw / 2, h = Math.min(1, s.q.length / QCAP) * (base - top - 16);
      const col = s.ejected ? 'var(--text-3)' : !s.alive ? 'var(--err)' : s.speed < 1 ? 'var(--warn)' : 'var(--accent)';
      S_.append(svg('rect', { x, y: top, width: bw, height: base - top, rx: 4, fill: 'var(--surface-2)', stroke: s.i === lastPick && !ctx.reduced ? 'var(--accent)' : 'var(--border)' }));
      S_.append(svg('rect', { x, y: base - Math.max(h, 2), width: bw, height: Math.max(h, 2), rx: 3, fill: col, opacity: s.ejected ? 0.4 : 0.85 }));
      S_.append(svg('text', { x: cx, y: top + 16, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:700 ${F}px var(--mono)`, text: s.ejected ? 'out' : !s.alive ? '✖' : s.q.length }));
      S_.append(svg('text', { x: cx, y: base + 19, 'text-anchor': 'middle', fill: 'var(--text-3)', style: `font:600 ${F}px var(--sans)`, text: 'S' + (s.i + 1) }));
    });
    stage.append(S_);
    const sorted = done.slice().sort((a, b) => a - b), q = (p) => sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] * 1000) + ' ms' : '–';
    const o = { algorithm: names[algo], 'p50 latency': q(0.5), 'p99 latency': q(0.99), 'longest queue': Math.max.apply(null, srv.map((s) => s.q.length)), served: served, 'errors': errors };
    stats.innerHTML = '';
    Object.entries(o).forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }
  reset(); paint(); say(tips[algo] + ' Try <b>Slow S3</b>, then switch to Two choices.');
  if (ctx.reduced) { for (let i = 0; i < 100; i++) advance(0.02); draw(); }
  else { let acc = 0; ctx.loop((dt) => { advance(Math.min(dt, 100) / 1000); acc += dt; if (acc > 90) { acc = 0; draw(); } }); }
  draw();
  ctx.onResize((n) => { narrow = n; draw(); });
});
