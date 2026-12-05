/* Classic concurrency programs: semaphore ping-pong (odd/even), a bounded buffer with a blocked producer, a 3-thread baton ring, and dining philosophers (naive deadlock vs lower-fork-first). */
IA.widget('concurrency-classics', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  let mode = 'oddeven'; let gen = 0; let running = false; let speed = 2000; let k = 0; let steps = []; let S;
  const seg = (opts, get, set, label) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = el('button', { text: l, class: v === get() ? 'on' : '' }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); }); s.append(b); }); return s; };
  const segM = seg([['oddeven', 'odd/even (semaphores)'], ['pc', 'producer-consumer'], ['ring', '3 threads in order'], ['dining', 'dining philosophers']], () => mode, (v) => { mode = v; reset(true); }, 'Program');
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
  const bStep = el('button', { class: 'btn', text: 'Step ›' });
  const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const segS = seg([[3200, 'Slow'], [2000, 'Normal'], [900, 'Fast']], () => speed, (v) => { speed = v; }, 'Speed');
  const W = 760, H = 320;
  const stage = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Threads, the shared state they coordinate on, and the output so far' });
  const codeHost = el('div', { class: 'codebox', style: { marginBottom: '10px' } });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  const stats = el('div', { class: 'w-stats' });
  root.append(el('div', { class: 'w-controls' }, segM), codeHost, el('div', { class: 'w-stage' }, stage),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset, el('span', { class: 'tiny', text: 'speed' }), segS), narr, stats);
  const say = (h) => { narr.innerHTML = ''; narr.append(el('div', { class: 't', html: h })); };
  const code = (src) => { codeHost.innerHTML = ''; codeHost.append(el('pre', { html: IA.highlight(src, 'java') })); };
  const R = (x, y, w, h, o = {}) => svg('rect', { x, y, width: w, height: h, rx: o.rx == null ? 7 : o.rx, fill: o.fill || 'var(--surface)', stroke: o.stroke || 'var(--border)', 'stroke-width': o.sw || 1, 'stroke-dasharray': o.dash || null });
  const T = (x, y, s, o = {}) => svg('text', { x, y, 'font-size': o.fs || 12, 'font-weight': o.fw || null, 'text-anchor': o.a || 'start', 'font-family': o.mono ? 'var(--mono)' : null, fill: o.fill || 'var(--text)', text: s });
  const C = { ok: 'var(--ok)', err: 'var(--err)', warn: 'var(--warn)', acc: 'var(--accent)', dim: 'var(--text-3)' };
  const stCol = (st) => (st === 'RUN' ? C.ok : st === 'WAIT' ? C.warn : st === 'BLOCKED' ? C.err : C.dim);
  function line(x1, y1, x2, y2, col, w, dash) { return svg('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': w || 2, 'stroke-dasharray': dash || null, 'stroke-linecap': 'round' }); }
  function thread(x, y, name, st, hot) {
    stage.append(svg('circle', { cx: x, cy: y, r: 34, fill: hot ? 'var(--accent-soft)' : 'var(--surface)', stroke: stCol(st), 'stroke-width': 2.2 }));
    stage.append(T(x, y - 3, name, { a: 'middle', fs: 12, fw: 700, mono: true }));
    stage.append(T(x, y + 13, st, { a: 'middle', fs: 10.5, fw: 700, fill: stCol(st) }));
  }
  function tape() {
    stage.append(T(16, H - 44, 'stdout', { fs: 11, fill: C.dim }));
    const items = S.out.slice(-12);
    items.forEach((s, i) => {
      const x = 16 + i * 61, last = i === items.length - 1;
      stage.append(R(x, H - 36, 56, 24, { rx: 5, fill: last ? 'var(--accent-soft)' : 'var(--surface-2)', stroke: last ? C.acc : 'var(--border)' }));
      stage.append(T(x + 28, H - 19, s, { a: 'middle', fs: 11, mono: true }));
    });
  }
  function permits(x, y, label, n) {
    stage.append(R(x - 70, y - 26, 140, 52, { fill: 'var(--surface-2)', stroke: n ? C.ok : 'var(--border)', sw: n ? 2 : 1 }));
    stage.append(T(x, y - 8, label, { a: 'middle', fs: 11.5, mono: true }));
    for (let i = 0; i < Math.max(n, 1); i++) stage.append(svg('circle', { cx: x - (Math.max(n, 1) - 1) * 8 + i * 16, cy: y + 11, r: 6, fill: n ? C.ok : 'none', stroke: n ? C.ok : C.dim, 'stroke-dasharray': n ? null : '3 2' }));
  }

  /* ---------- renderers ---------- */
  function renderOddEven() {
    thread(160, 90, 'odd', S.t.odd, S.hot === 'odd');
    thread(600, 90, 'even', S.t.even, S.hot === 'even');
    permits(330, 90, 'oddTurn', S.sem.odd);
    permits(470, 90, 'evenTurn', S.sem.even);
    stage.append(line(194, 90, 260, 90, S.hot === 'odd' ? C.acc : C.dim, 1.5, '4 3'));
    stage.append(line(566, 90, 540, 90, S.hot === 'even' ? C.acc : C.dim, 1.5, '4 3'));
    stage.append(T(380, 170, S.note || '', { a: 'middle', fs: 12.5, fill: 'var(--text-2)' }));
    tape();
  }
  function renderPC() {
    thread(110, 110, 'producer', S.t.p, S.hot === 'p');
    thread(650, 110, 'consumer', S.t.c, S.hot === 'c');
    const cap = 3, x0 = 250, w = 86;
    stage.append(T(380, 52, 'ArrayBlockingQueue (capacity 3)', { a: 'middle', fs: 12, fw: 700 }));
    for (let i = 0; i < cap; i++) {
      const v = S.buf[i];
      stage.append(R(x0 + i * (w + 4), 80, w, 60, { fill: v != null ? 'var(--accent-soft)' : 'var(--surface-2)', stroke: S.buf.length === cap ? C.warn : 'var(--border)', sw: S.buf.length === cap ? 2 : 1 }));
      if (v != null) stage.append(T(x0 + i * (w + 4) + w / 2, 116, String(v), { a: 'middle', fs: 18, fw: 700, mono: true }));
    }
    stage.append(T(x0 - 6, 160, 'tail ← put', { fs: 10.5, fill: C.dim }));
    stage.append(T(x0 + 3 * (w + 4) - 4, 160, 'take → head', { a: 'end', fs: 10.5, fill: C.dim }));
    if (S.t.p === 'WAIT') stage.append(T(110, 172, 'notFull.await()', { a: 'middle', fs: 11, mono: true, fill: C.warn }));
    if (S.t.c === 'WAIT') stage.append(T(650, 172, 'notEmpty.await()', { a: 'middle', fs: 11, mono: true, fill: C.warn }));
    stage.append(T(380, 200, S.note || '', { a: 'middle', fs: 12.5, fill: 'var(--text-2)' }));
    tape();
  }
  function renderRing() {
    const P = [[380, 60], [560, 180], [200, 180]];
    for (let i = 0; i < 3; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 3];
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      stage.append(line(x1 + (x2 - x1) * 0.2, y1 + (y2 - y1) * 0.2, x2 - (x2 - x1) * 0.2, y2 - (y2 - y1) * 0.2, S.baton === (i + 1) % 3 && S.pass ? C.acc : C.dim, S.baton === (i + 1) % 3 && S.pass ? 3 : 1.4, '5 4'));
      stage.append(T(mx + (i === 1 ? 0 : i === 0 ? 22 : -22), my + (i === 1 ? 18 : -6), `release s${(i + 1) % 3 + 1}`, { a: 'middle', fs: 10.5, mono: true, fill: C.dim }));
    }
    for (let i = 0; i < 3; i++) {
      const [x, y] = P[i];
      thread(x, y, 'T' + (i + 1), S.t[i], S.baton === i);
      stage.append(T(x, y + 50, `s${i + 1}: ${S.baton === i ? '1 permit' : '0'}`, { a: 'middle', fs: 10.5, mono: true, fill: S.baton === i ? C.ok : C.dim }));
    }
    tape();
  }
  function renderDining() {
    const cx = 380, cy = 135, r = 100, n = 5;
    const ang = (i) => -Math.PI / 2 + i * 2 * Math.PI / n;
    stage.append(svg('circle', { cx, cy, r: 62, fill: 'var(--surface-2)', stroke: 'var(--border)' }));
    for (let f = 0; f < n; f++) {                                   // fork f sits between P f and P f+1
      const a = ang(f) + Math.PI / n, fx = cx + 62 * Math.cos(a) * 0.72, fy = cy + 62 * Math.sin(a) * 0.72;
      const owner = S.forks[f];
      if (owner != null) {
        const pa = ang(owner); stage.append(line(fx, fy, cx + (r - 26) * Math.cos(pa), cy + (r - 26) * Math.sin(pa), S.cycle ? C.err : C.ok, 2.4));
      }
      stage.append(svg('circle', { cx: fx, cy: fy, r: 11, fill: owner != null ? 'var(--surface)' : 'var(--surface-2)', stroke: owner != null ? (S.cycle ? C.err : C.ok) : C.dim, 'stroke-width': 2 }));
      stage.append(T(fx, fy + 4, 'f' + f, { a: 'middle', fs: 10, mono: true, fw: 700 }));
    }
    for (let p = 0; p < n; p++) {
      const a = ang(p), x = cx + (r + 8) * Math.cos(a), y = cy + (r + 8) * Math.sin(a);
      const st = S.p[p];
      stage.append(svg('circle', { cx: x, cy: y, r: 24, fill: S.hot === p ? 'var(--accent-soft)' : 'var(--surface)', stroke: stCol(st === 'EAT' ? 'RUN' : st), 'stroke-width': 2.2 }));
      stage.append(T(x, y - 2, 'P' + p, { a: 'middle', fs: 11.5, fw: 700, mono: true }));
      stage.append(T(x, y + 12, st, { a: 'middle', fs: 9.5, fw: 700, fill: stCol(st === 'EAT' ? 'RUN' : st) }));
    }
    if (S.cycle) stage.append(T(cx, cy + 5, 'cycle!', { a: 'middle', fs: 15, fw: 700, fill: C.err }));
    stage.append(T(16, 24, S.naive ? 'naive: everyone takes LEFT fork (f[i]) first' : 'fixed: take the LOWER-numbered fork first', { fs: 12.5, fw: 700, fill: S.naive ? C.err : C.ok }));
    stage.append(T(cx, H - 22, S.note || '', { a: 'middle', fs: 12.5, fill: 'var(--text-2)' }));
  }
  function render() {
    stage.innerHTML = '';
    ({ oddeven: renderOddEven, pc: renderPC, ring: renderRing, dining: renderDining })[mode]();
    if (S.banner) stage.append(T(W - 16, 24, S.banner, { a: 'end', fs: 12.5, fw: 700, fill: S.bannerC || 'var(--text)' }));
    stats.innerHTML = ''; const add = (h) => stats.append(el('span', { class: 'w-stat', html: h }));
    if (mode === 'dining') { add(`meals <b>${S.meals}</b>`); add(`deadlock <b>${S.cycle ? 'yes' : 'no'}</b>`); }
    else if (mode === 'pc') { add(`produced <b>${S.made}</b>`); add(`consumed <b>${S.out.length}</b>`); add(`in buffer <b>${S.buf.length}</b>/3`); }
    else { add(`printed <b>${S.out.length}</b>`); add(`threads waiting <b>${Object.values(S.t).filter((x) => x === 'WAIT').length}</b>`); }
  }
  const P = (st, run, t) => st.push({ run, t });

  function plan() {
    const st = [];
    if (mode === 'oddeven') {
      code('Semaphore oddTurn = new Semaphore(1), evenTurn = new Semaphore(0);\n// odd:  oddTurn.acquire();  print(i);  evenTurn.release();\n// even: evenTurn.acquire(); print(i);  oddTurn.release();');
      P(st, () => { S.t = { odd: 'WAIT', even: 'WAIT' }; S.note = 'both threads call acquire() on their own semaphore'; }, 'Both threads start. Each calls <code>acquire()</code> on <i>its own</i> semaphore. <code>oddTurn</code> holds the only permit, so odd may go first; even waits.');
      for (let i = 1; i <= 6; i++) {
        const me = i % 2 ? 'odd' : 'even', other = i % 2 ? 'even' : 'odd';
        P(st, () => { S.sem[me] = 0; S.t[me] = 'RUN'; S.t[other] = 'WAIT'; S.hot = me; S.note = `${me} took the permit from ${me}Turn`; }, `<b>${me}</b> acquires the permit from <code>${me}Turn</code> (now 0) and runs. ${other} is parked inside <code>acquire()</code>, using no CPU.`);
        P(st, () => { S.out.push(String(i)); S.sem[other] = 1; S.t[me] = 'WAIT'; S.note = `printed ${i}, released ${other}Turn`; }, `It prints <b>${i}</b>, then <code>${other}Turn.release()</code> hands the turn over and loops back to wait on its own semaphore.`);
      }
      P(st, () => { S.banner = 'strict alternation, no shared counter'; S.bannerC = C.ok; S.note = 'one permit circulates: only one thread can ever run'; }, 'Exactly one permit exists in the whole system, so at most one thread prints at a time, and they must alternate. Swap the initial permits (0 and 1) and even would go first.');
    } else if (mode === 'pc') {
      code('BlockingQueue<Integer> q = new ArrayBlockingQueue<>(3);\n// producer: for (i = 1..) q.put(i);      // waits when full\n// consumer: while (true) use(q.take());  // waits when empty');
      const put = (v) => P(st, () => { S.buf.push(v); S.made++; S.t.p = 'RUN'; S.hot = 'p'; S.note = `put(${v})`; }, `Producer <code>put(${v})</code>. ${v === 4 ? 'The buffer is now full.' : 'There is room, so it does not wait.'}`);
      P(st, () => { S.t.c = 'WAIT'; S.hot = 'c'; S.note = 'consumer: take() on an empty queue waits'; }, 'The consumer starts first and calls <code>take()</code>. The queue is empty, so it waits on <code>notEmpty</code>.');
      P(st, () => { S.buf.push(1); S.made++; S.t.p = 'RUN'; S.hot = 'p'; S.note = 'put(1) signals notEmpty'; }, 'Producer <code>put(1)</code>. That signals <code>notEmpty</code> and wakes the consumer.');
      P(st, () => { S.out.push(String(S.buf.shift())); S.t.c = 'RUN'; S.hot = 'c'; S.note = 'consumer took 1 and is busy with it (slow)'; }, 'The consumer takes <b>1</b> and starts working on it. It is slower than the producer.');
      put(2); put(3); put(4);
      P(st, () => { S.t.p = 'WAIT'; S.hot = 'p'; S.banner = 'back-pressure'; S.bannerC = C.warn; S.note = 'put(5) on a full queue: the producer waits'; }, 'The producer tries <code>put(5)</code>, but the buffer is full. It waits on <code>notFull</code>. This is <b>back-pressure</b>: a fast producer can’t outrun a slow consumer or fill the heap.');
      P(st, () => { S.out.push(String(S.buf.shift())); S.t.c = 'RUN'; S.hot = 'c'; S.note = 'take() frees a slot and signals notFull'; }, 'The consumer takes <b>2</b>. A slot is free, so <code>notFull</code> is signaled.');
      P(st, () => { S.buf.push(5); S.made++; S.t.p = 'RUN'; S.hot = 'p'; S.banner = null; S.note = 'producer wakes, re-checks "while full", then puts 5'; }, 'The producer wakes, re-checks its <code>while (full)</code> condition, and puts <b>5</b>.');
      P(st, () => { S.buf.push(-1); S.made++; S.note = 'poison pill (-1): "no more items"'; }, 'Done producing: it puts a <b>poison pill</b> (−1) so the consumer knows when to stop. One pill per consumer.');
      P(st, () => { while (S.buf.length > 1) S.out.push(String(S.buf.shift())); S.note = 'consumer drains 3, 4, 5'; }, 'The consumer drains 3, 4, 5, in first-in, first-out (FIFO) order.');
      P(st, () => { S.buf.shift(); S.t.c = 'DONE'; S.t.p = 'DONE'; S.hot = null; S.banner = 'both threads exited'; S.bannerC = C.ok; S.note = 'consumer took the pill and returned'; }, 'It takes the pill and returns. Both threads end, so the JVM can exit. Without the pill the consumer would wait in <code>take()</code> forever.');
    } else if (mode === 'ring') {
      code('Semaphore[] s = { new Semaphore(1), new Semaphore(0), new Semaphore(0) };\n// thread k: for (v = k + 1; v <= 9; v += 3) {\n//     s[k].acquire();  print(v);  s[(k + 1) % 3].release();\n// }');
      P(st, () => { S.t = ['WAIT', 'WAIT', 'WAIT']; S.baton = 0; S.note = ''; }, 'Three threads, three semaphores in a ring. Only <code>s1</code> has a permit (the baton), so only T1 can pass <code>acquire()</code>.');
      for (let v = 1; v <= 9; v++) {
        const id = (v - 1) % 3;
        P(st, () => { S.t = ['WAIT', 'WAIT', 'WAIT']; S.t[id] = 'RUN'; S.baton = id; S.pass = false; S.out.push('T' + (id + 1) + ':' + v); }, `T${id + 1} holds the baton and prints <b>${v}</b>.`);
        P(st, () => { S.t[id] = 'WAIT'; S.baton = (id + 1) % 3; S.pass = true; }, `T${id + 1} releases <code>s${(id + 1) % 3 + 1}</code>: the baton moves to T${(id + 1) % 3 + 1}. Only that one thread wakes, unlike <code>notifyAll</code>, which would wake all of them.`);
      }
      P(st, () => { S.t = ['DONE', 'DONE', 'DONE']; S.baton = -1; S.pass = false; S.banner = '1..9 in order'; S.bannerC = C.ok; }, 'Each thread finishes after its three numbers. The same ring works for any N.');
    } else {
      code('// naive: synchronized (fork[i]) { synchronized (fork[(i + 1) % 5]) { eat(); } }\n// fixed: int a = min(i, (i + 1) % 5), b = max(i, (i + 1) % 5);\n//        synchronized (fork[a]) { synchronized (fork[b]) { eat(); } }');
      const left = (p) => p, right = (p) => (p + 1) % 5;
      for (let p = 0; p < 5; p++) {
        P(st, () => { S.forks[left(p)] = p; S.p[p] = 'HOLD 1'; S.hot = p; S.note = `P${p} picks up its left fork f${left(p)}`; }, `P${p} takes its left fork <b>f${left(p)}</b>.`);
      }
      P(st, () => { S.p = S.p.map(() => 'BLOCKED'); S.cycle = true; S.banner = 'deadlock'; S.bannerC = C.err; S.note = 'each waits for its right fork, held by its neighbor'; }, 'Now each philosopher wants its right fork, but the neighbor holds it. P0 waits for P1, P1 for P2 … P4 for P0: a <b>cycle</b>. Nobody will ever eat.');
      P(st, () => { S.naive = false; S.cycle = false; S.forks = [null, null, null, null, null]; S.p = Array(5).fill('THINK'); S.banner = null; S.hot = null; S.note = 'fix: everyone takes min(left, right) first'; }, 'Fix: take the <b>lower-numbered</b> fork first. For P0–P3 that is still the left fork. For <b>P4</b> (forks f4 and f0) it is <b>f0</b>, its right fork.');
      for (let p = 0; p < 4; p++) P(st, () => { S.forks[p] = p; S.p[p] = 'HOLD 1'; S.hot = p; S.note = `P${p} takes f${p}`; }, `P${p} takes f${p}.`);
      P(st, () => { S.p[4] = 'WAIT'; S.hot = 4; S.note = 'P4 wants f0 first; P0 has it, so P4 waits holding nothing'; }, '<b>P4</b> reaches for <b>f0</b> first, but P0 has it, so P4 waits <i>holding nothing</i>. That leaves <b>f4</b> free.');
      P(st, () => { S.forks[4] = 3; S.p[3] = 'EAT'; S.hot = 3; S.meals++; S.note = 'P3 gets f4 as its second fork and eats'; }, 'So P3 gets f4 and <b>eats</b>. The chain can’t close into a cycle.');
      P(st, () => { S.forks[3] = null; S.forks[4] = null; S.p[3] = 'THINK'; S.forks[3] = 2; S.p[2] = 'EAT'; S.hot = 2; S.meals++; S.note = 'P3 puts its forks down; P2 gets f3 and eats'; }, 'P3 puts both forks down. P2 gets f3 and eats. Then P1, then P0, one after another.');
      P(st, () => { S.forks = [null, null, null, null, null]; S.p = ['THINK', 'THINK', 'THINK', 'THINK', 'EAT']; S.forks[0] = 4; S.forks[4] = 4; S.meals += 3; S.hot = 4; S.banner = 'no deadlock possible'; S.bannerC = C.ok; S.note = 'eventually P4 gets f0 and f4'; }, 'Finally P4 gets f0 and f4. A global lock order breaks the <b>circular wait</b> condition. That is the same fix as for bank transfers: lock the lower id first.');
    }
    return st;
  }
  function reset(showEnd) {
    gen++; running = false; bPlay.textContent = '▶ Play'; k = 0;
    S = { out: [], t: { odd: 'NEW', even: 'NEW', p: 'NEW', c: 'NEW', 0: 'NEW', 1: 'NEW', 2: 'NEW' }, sem: { odd: 1, even: 0 }, buf: [], made: 0, baton: 0, pass: false,
      forks: [null, null, null, null, null], p: Array(5).fill('THINK'), naive: true, cycle: false, meals: 0, hot: null, note: '', banner: null };
    if (mode === 'oddeven') S.t = { odd: 'NEW', even: 'NEW' };
    if (mode === 'pc') S.t = { p: 'NEW', c: 'NEW' };
    if (mode === 'ring') S.t = ['NEW', 'NEW', 'NEW'];
    steps = plan();
    if (showEnd && reduced) { while (k < steps.length) steps[k++].run(); bStep.disabled = true; render(); say('Reduced motion: showing the end state. Press Reset, then Step to walk through it.'); return; }
    render(); bStep.disabled = false;
    say({ oddeven: 'Two threads print 1..6 alternately using two semaphores. Press Play or Step.', pc: 'A fast producer and a slow consumer share a 3-slot queue.', ring: 'Three threads print 1..9 in turn by passing a semaphore baton.', dining: 'Five philosophers, five forks. First the naive version, then the fix.' }[mode]);
  }
  function step() {
    if (k >= steps.length) return false; const s = steps[k++]; s.run(); render(); say(s.t);
    if (k >= steps.length) bStep.disabled = true; return true;
  }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', () => reset(false));
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= steps.length) reset(false);
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen && step()) await sleep(reduced ? 700 : speed);
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset(true);
});
