/* Part 1: 12-factor audit lighting up failures in a cluster. Part 2: rolling update with/without graceful shutdown. */
SD.widget('twelve-factor', function (root, ctx) {
  const { el, svg } = ctx;
  const F = [
    { n: 'I', name: 'Codebase', bad: 'Production patched by hand on the server', t: 'prd', b: 'unknown code', fail: 'Production runs code that is in no commit. The next deploy silently removes the hand-made fix.', fix: 'every change goes through the one repository and a normal deploy.' },
    { n: 'II', name: 'Dependencies', bad: 'Needs the ImageMagick tool installed on the machine', t: 'p2', b: 'no lib', fail: 'A pod lands on a new machine that does not have the tool and crashes on the first upload.', fix: 'declare every dependency and ship it inside the image.' },
    { n: 'III', name: 'Config', bad: 'application-prod.yml built into the image', t: 'stg', b: 'drift', fail: 'Staging and production run different images, so the production pool size was never tested. Changing a password needs a rebuild.', fix: 'one image, with settings passed in as environment variables.' },
    { n: 'IV', name: 'Backing services', bad: 'Database address written in the code', t: 'db', b: 'hard-coded', fail: 'Switching to the standby database needs a code change and a rebuild while the site is down.', fix: 'read the database address from config, so a switch is a config change.' },
    { n: 'V', name: 'Build/release/run', bad: 'The app is compiled when the container starts', t: 'build', b: 'no release', fail: 'Each start may download different library versions, and there is no fixed release to go back to.', fix: 'build once, store the image, and start pods from that image only.' },
    { n: 'VI', name: 'Processes', bad: 'Sessions in memory, sticky load balancer', t: 'p3', b: 'sessions', fail: 'A scale-in deletes pod 4: its users are logged out and their uploads on its local disk are gone.', fix: 'keep sessions in Redis and files in object storage.' },
    { n: 'VII', name: 'Port binding', bad: 'Deployed into a shared application server', t: 'lb', b: 'needs Tomcat', fail: 'The app cannot run on its own, and restarting the shared server takes every app on it down.', fix: 'the app brings its own web server and listens on a port itself.' },
    { n: 'VIII', name: 'Concurrency', bad: 'One giant process does everything', t: 'p0', b: 'scale up', fail: 'Web requests and background jobs share one process, so a job backlog can only be fixed with a bigger machine.', fix: 'run web and workers as separate process types and add copies of the one that is busy.' },
    { n: 'IX', name: 'Disposability', bad: '90 s start, exits at once when told to stop', t: 'p1', b: '502s', fail: 'Every rolling deploy cuts off running requests, and autoscaling arrives after the traffic peak has passed.', fix: 'shorten the start and shut down gracefully (see part 2).' },
    { n: 'X', name: 'Dev/prod parity', bad: 'H2 test database in development, Postgres in production', t: 'dev', b: 'H2≠PG', fail: 'A query that passed every test fails in production on a type only Postgres has.', fix: 'use the same database product and version in development and tests.' },
    { n: 'XI', name: 'Logs', bad: 'Log files inside the container', t: 'logs', b: 'lost', fail: 'The pod is killed and its log file goes with it, so nobody can see why it crashed.', fix: 'print logs to stdout and let the platform collect them.' },
    { n: 'XII', name: 'Admin processes', bad: 'SQL pasted into a shell inside a pod', t: 'job', b: 'ad-hoc', fail: 'A data fix runs from a laptop with local settings against production, and nothing records what changed.', fix: 'ship the fix as a script in the image and run it once as a Job.' }
  ];
  const on = F.map(() => true);
  on[2] = false; on[5] = false; on[10] = false;              // start with three classic violations
  let gen = 0, loops = [];

  function build() {
    const my = ++gen;
    loops.forEach((l) => l.stop()); loops = [];
    root.innerHTML = '';
    const FS = 14, FB = 13;
    const txt = (x, y, s, o) => svg('text', Object.assign({ x, y, 'text-anchor': (o && o.a) || 'middle', fill: (o && o.c) || 'var(--text-2)', style: `font:600 ${(o && o.f) || FS}px var(--sans)`, text: s }));

    // ---------- Part 1: audit ----------
    root.append(el('h4', { text: '1 · Which factors does the app follow? (✓ follows, ✗ breaks: click to switch)', style: { margin: '0 0 6px' } }));
    const grid = el('div', { class: 'w-controls', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '6px' } });
    const btns = F.map((f, i) => {
      const b = el('button', { class: 'btn', 'aria-pressed': String(on[i]) });
      b.addEventListener('click', () => { on[i] = !on[i]; paint1(); });
      grid.append(b); return b;
    });
    const allBtn = el('button', { class: 'btn primary', text: 'Follow all twelve ✓' });
    allBtn.addEventListener('click', () => { on.fill(true); paint1(); });
    const noneBtn = el('button', { class: 'btn', text: 'Break all twelve ✗ (pet server)' });
    noneBtn.addEventListener('click', () => { on.fill(false); paint1(); });
    root.append(grid, el('div', { class: 'w-controls' }, allBtn, noneBtn));

    const W = 360, H1 = 300;
    const S1 = svg('svg', { viewBox: `0 0 ${W} ${H1}`, role: 'img', 'aria-label': 'Cluster with failures caused by violated factors', style: { maxWidth: '560px', display: 'block', margin: '0 auto' } });
    const box = {};
    const mk = (id, x, y, w, h, label) => {
      const r = svg('rect', { x, y, width: w, height: h, rx: 8, fill: 'var(--surface-2)', stroke: 'var(--border)', 'stroke-width': 2 });
      const t = txt(x + w / 2, y + 19, label);
      const b = txt(x + w / 2, y + 38, '', { f: FB, c: 'var(--err)' });
      S1.append(r, t, b); box[id] = { r, b, x: x + w / 2, y: y + h / 2 };
    };
    S1.append(txt(4, 14, 'environments', { a: 'start', f: FB, c: 'var(--text-3)' }));
    mk('dev', 4, 20, 112, 46, 'dev'); mk('stg', 124, 20, 112, 46, 'staging'); mk('prd', 244, 20, 112, 46, 'prod');
    mk('build', 4, 80, 112, 46, 'CI build'); mk('lb', 124, 80, 112, 46, 'Ingress'); mk('job', 244, 80, 112, 46, 'Admin task');
    ['p0', 'p1', 'p2', 'p3'].forEach((id, i) => mk(id, 4 + i * 89, 146, 84, 46, 'pod ' + (i + 1)));
    mk('db', 4, 226, 172, 46, 'Postgres / Redis'); mk('logs', 184, 226, 172, 46, 'Log collector');
    const dots = svg('g'); S1.append(dots);
    root.append(S1);
    const status1 = el('div', { class: 'w-stats' });
    const log1 = el('div', { class: 'w-log', 'aria-live': 'polite' });
    root.append(status1, log1);

    function paint1() {
      Object.values(box).forEach((o) => { o.r.setAttribute('stroke', 'var(--border)'); o.r.setAttribute('fill', 'var(--surface-2)'); o.b.textContent = ''; });
      F.forEach((f, i) => {
        btns[i].textContent = (on[i] ? '✓ ' : '✗ ') + f.n + ' ' + f.name;
        btns[i].setAttribute('aria-pressed', String(on[i]));
        btns[i].style.borderColor = on[i] ? 'var(--ok)' : 'var(--err)';
        if (!on[i]) { const o = box[f.t]; o.r.setAttribute('stroke', 'var(--err)'); o.r.setAttribute('fill', 'color-mix(in srgb, var(--err) 14%, var(--surface))'); o.b.textContent = o.b.textContent ? o.b.textContent + ' +' : f.b; }
      });
      if (!on[2]) { const o = box.prd; o.r.setAttribute('stroke', 'var(--err)'); if (!o.b.textContent) o.b.textContent = 'drift'; }
      const bad = F.filter((f, i) => !on[i]);
      status1.innerHTML = '';
      status1.append(el('span', { class: 'w-stat', html: `factors followed: <b>${12 - bad.length}/12</b>` }),
        el('span', { class: 'w-stat', html: `pods safe to kill: <b>${on[5] && on[8] && on[10] ? 'yes ✓' : 'no ✗'}</b>` }),
        el('span', { class: 'w-stat', html: `same image everywhere: <b>${on[2] && on[4] ? 'yes ✓' : 'no ✗'}</b>` }));
      log1.innerHTML = '';
      if (!bad.length) log1.append(el('div', { html: '✅ <b>This is the goal.</b> Every pod can be killed, copied or moved without anyone noticing, and one image is used in every environment with its own config.' }));
      bad.forEach((f) => log1.append(el('div', { html: `❌ <b style="color:var(--err)">${f.n} ${f.name} is broken</b> (${f.bad}). <b>Problem:</b> ${f.fail} <b>Fix:</b> ${f.fix}` })));
    }
    paint1();

    // traffic + periodic platform events
    let acc = 0, evAcc = 0, ev = 0;
    const live = [];
    const pods = ['p0', 'p1', 'p2', 'p3'];
    const EVENTS = [
      { name: 'the platform removes pod 4 (scale-in)', hit: [5, 10], pod: 'p3' },
      { name: 'a rolling deploy kills pod 2', hit: [8, 10, 4], pod: 'p1' },
      { name: 'the build is moved from staging to production', hit: [2, 0, 9], pod: null },
      { name: 'a pod is restarted on another machine', hit: [1, 5, 10], pod: 'p2' }
    ];
    function flash(id) { const o = box[id]; if (!o) return; o.r.setAttribute('stroke-width', 5); setTimeout(() => o.r.setAttribute('stroke-width', 2), 600); }
    function event() {
      const e = EVENTS[ev++ % EVENTS.length];
      const hits = e.hit.filter((i) => !on[i]);
      if (e.pod) flash(e.pod);
      hits.forEach((i) => flash(F[i].t));
      const msg = hits.length ? `⚡ <b>${e.name}</b> → users or the team are hurt, because of ` + hits.map((i) => `<span style="color:var(--err)">${F[i].n} ${F[i].name} (${F[i].b})</span>`).join(', ') : `⚡ <b>${e.name}</b> → nobody notices ✓ (the factors this event depends on are followed)`;
      if (my === gen) { log1.prepend(el('div', { html: msg })); while (log1.children.length > 16) log1.lastChild.remove(); }
    }
    if (!ctx.reduced) {
      loops.push(ctx.loop((dt) => {
        acc += dt; evAcc += dt;
        if (acc > 260) {
          acc = 0;
          const p = pods[Math.floor(Math.random() * 4)];
          const c = svg('circle', { r: 5, cx: box.lb.x, cy: box.lb.y, fill: 'var(--accent)' }); dots.append(c);
          live.push({ c, p, t: 0 });
        }
        for (let i = live.length - 1; i >= 0; i--) {
          const d = live[i]; d.t += dt / 700;
          const a = box.lb, b = box[d.p];
          const bad = (d.p === 'p3' && !on[5]) || (d.p === 'p1' && !on[8]);
          d.c.setAttribute('cx', a.x + (b.x - a.x) * Math.min(1, d.t)); d.c.setAttribute('cy', a.y + 23 + (b.y - 23 - a.y - 23) * Math.min(1, d.t));
          if (d.t > 0.7 && bad) d.c.setAttribute('fill', 'var(--err)');
          if (d.t >= 1.2) { d.c.remove(); live.splice(i, 1); }
        }
        if (evAcc > 3200) { evAcc = 0; event(); }
      }));
    } else { const b = el('button', { class: 'btn', text: '⚡ Next thing the platform does' }); b.addEventListener('click', event); root.insertBefore(el('div', { class: 'w-controls' }, b), status1); }

    // ---------- Part 2: disposability sim ----------
    root.append(el('h4', { text: '2 · Rolling deploy: replace 4 pods, with and without graceful shutdown', style: { margin: '18px 0 6px' } }));
    let graceful = false, readiness = true, startS = 4;
    const gBtn = el('button', { class: 'btn', text: 'Graceful shutdown: off' });
    const rBtn = el('button', { class: 'btn', text: 'Readiness probe: on' });
    const runBtn = el('button', { class: 'btn primary', text: '▶ Roll out' });
    const sV = el('b', { text: startS + ' s' });
    const sIn = el('input', { type: 'range', min: 1, max: 10, step: 1, value: startS, 'aria-label': 'Startup time' });
    sIn.addEventListener('input', () => { startS = +sIn.value; sV.textContent = startS + ' s'; });
    gBtn.addEventListener('click', () => { graceful = !graceful; gBtn.textContent = 'Graceful shutdown: ' + (graceful ? 'on' : 'off'); run(); });
    rBtn.addEventListener('click', () => { readiness = !readiness; rBtn.textContent = 'Readiness probe: ' + (readiness ? 'on' : 'off'); run(); });
    runBtn.addEventListener('click', run);
    root.append(el('div', { class: 'w-controls' }, runBtn, gBtn, rBtn, el('label', null, 'Time for a pod to start ', sV, ' ', sIn)));
    const LX = 70, PW = 280, LH = 26, TOP = 8, NL = 8, H2 = TOP + NL * LH + 34;
    const S2 = svg('svg', { viewBox: `0 0 ${W} ${H2}`, role: 'img', 'aria-label': 'Timeline of pods and requests during a rolling update', style: { maxWidth: '560px', display: 'block', margin: '0 auto' } });
    const g2 = svg('g'); S2.append(g2);
    const head = svg('line', { y1: TOP, y2: TOP + NL * LH, stroke: 'var(--accent)', 'stroke-width': 2 }); S2.append(head);
    root.append(S2);
    root.append(el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Each row is one pod over time; "old" pods are replaced by "new" ones. Bars: <b style="color:var(--text-3)">■</b> starting, <b style="color:var(--accent)">■</b> serving, <b style="color:var(--warn)">■</b> shutting down. Ticks are requests: <b style="color:var(--ok)">|</b> answered (good), <b style="color:var(--err)">|</b> failed (refused or cut off). There are 30 requests per second, each takes 800 ms, and they are spread in turn over the pods the proxy currently knows.' }));
    const stats2 = el('div', { class: 'w-stats' });
    const log2 = el('div', { class: 'w-log', 'aria-live': 'polite' });
    root.append(stats2, log2);

    function sim() {
      const RATE = 30, DUR = 0.8, PRE = 5;
      const pods = [];
      let t0 = 0.8;
      for (let i = 0; i < 4; i++) pods.push({ lane: 2 * i, start: -10, ready: -10, kill: 0, lag: 0.5 + Math.random() * 2 });
      for (let i = 0; i < 4; i++) {                       // maxSurge 1, maxUnavailable 0
        const nw = { lane: 2 * i + 1, start: t0, ready: t0 + startS, kill: Infinity, lag: 0 };
        pods.push(nw); pods[i].kill = nw.ready; t0 = nw.ready;
      }
      const T = t0 + (graceful ? PRE + 2 : 3);
      const reqs = []; let rr = 0, fail = 0, cut = 0, refused = 0;
      for (let t = 0; t < T; t += 1 / RATE) {
        // proxy view: added on readiness (or container start without a probe), removed lag seconds after deletion
        const eps = pods.filter((p) => t >= (readiness ? p.ready : p.start) && t < p.kill + p.lag);
        if (!eps.length) continue;
        const p = eps[rr++ % eps.length];
        let ok = true;
        if (t < p.ready) { ok = false; refused++; }                         // app not listening yet
        else if (!graceful && t >= p.kill) { ok = false; refused++; }        // process already gone
        else if (!graceful && t + DUR > p.kill) { ok = false; cut++; }        // in flight when killed
        if (!ok) fail++;
        reqs.push({ t, lane: p.lane, ok });
      }
      return { pods, reqs, T, fail, cut, refused, PRE };
    }

    let R = null, loop2 = null;
    function draw(upTo) {
      g2.innerHTML = '';
      const X = (t) => LX + PW * Math.max(0, Math.min(t, R.T)) / R.T;
      for (let l = 0; l < NL; l++) g2.append(txt(LX - 6, TOP + l * LH + 17, (l % 2 ? 'new ' : 'old ') + ((l >> 1) + 1), { a: 'end', f: FB }));
      R.pods.forEach((p) => {
        const y = TOP + p.lane * LH + 6, h = LH - 12;
        const s = Math.max(0, p.start), endServe = Math.min(p.kill, upTo), endTerm = graceful ? p.kill + R.PRE + 0.8 : p.kill;
        if (upTo > s) g2.append(svg('rect', { x: X(s), y, width: Math.max(0, X(Math.min(p.ready, upTo)) - X(s)), height: h, fill: 'var(--text-3)', opacity: 0.45 }));
        if (upTo > p.ready) g2.append(svg('rect', { x: X(Math.max(0, p.ready)), y, width: Math.max(0, X(endServe) - X(Math.max(0, p.ready))), height: h, fill: 'var(--accent)', opacity: 0.5 }));
        if (upTo > p.kill && endTerm > p.kill) g2.append(svg('rect', { x: X(p.kill), y, width: Math.max(0, X(Math.min(endTerm, upTo)) - X(p.kill)), height: h, fill: 'var(--warn)', opacity: 0.6 }));
      });
      R.reqs.forEach((q) => { if (q.t <= upTo) g2.append(svg('rect', { x: X(q.t), y: TOP + q.lane * LH + 3, width: 1.4, height: LH - 6, fill: q.ok ? 'var(--ok)' : 'var(--err)' })); });
      [0, R.T / 2, R.T].forEach((t, i) => g2.append(txt(X(t), TOP + NL * LH + 20, Math.round(t) + ' s', { a: ['start', 'middle', 'end'][i], f: FB })));
      head.setAttribute('x1', X(upTo)); head.setAttribute('x2', X(upTo));
      const seen = R.reqs.filter((q) => q.t <= upTo), bad = seen.filter((q) => !q.ok).length;
      stats2.innerHTML = '';
      [['requests', seen.length], ['failed', bad], ['failure rate (0% is the goal)', seen.length ? (100 * bad / seen.length).toFixed(1) + '%' : '0%'], ['length of the deploy', R.T.toFixed(1) + ' s']].forEach(([k, v]) => stats2.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
    }
    function finish() {
      if (my !== gen) return;
      log2.innerHTML = '';
      const lines = [];
      if (graceful) lines.push(`✅ <b>Right.</b> Each old pod first waited ${R.PRE} s (the preStop sleep), which is longer than the 0.5–2.5 s proxies need to stop sending it traffic. Then Spring finished the requests that were still running, and only then did the pod exit. Refused: ${R.refused}, cut off: ${R.cut}.`);
      else lines.push(`❌ <b>Problem.</b> Pods exited the moment they were told to stop: <b>${R.cut}</b> running requests were cut off, and <b>${R.refused}</b> more were sent to a pod that was already gone, because the proxy had not noticed yet. <b>Fix:</b> switch "Graceful shutdown" on.`);
      if (!readiness) lines.push('⚠ <b>Problem.</b> With no readiness probe, new pods got traffic the moment the container started, before Spring was listening, so those requests were refused. <b>Fix:</b> switch the readiness probe on.');
      lines.push(`Total: ${R.fail} of ${R.reqs.length} requests failed in one deploy of 4 pods. ` + (R.fail ? 'Real services deploy many times a week, so this adds up.' : '<b>A deploy that no user notices: this is the goal.</b>'));
      lines.forEach((l) => log2.append(el('div', { html: l })));
    }
    function run() {
      if (my !== gen) return;
      if (loop2) { loop2.stop(); loop2 = null; }
      R = sim();
      if (ctx.reduced) { draw(R.T); finish(); return; }
      let t = 0; runBtn.disabled = true;
      loop2 = ctx.loop((dt) => {
        t = Math.min(R.T, t + (Math.min(dt, 100) / 1000) * R.T / 7);   // play in ~7 s
        draw(t);
        if (t >= R.T) { loop2.stop(); loop2 = null; runBtn.disabled = false; finish(); }
      });
      loops.push(loop2);
    }
    R = sim(); draw(0);
    log2.append(el('div', { html: 'Press <b>Roll out</b> and count the red ticks (failed requests). Then switch <b>Graceful shutdown</b> on and compare: there should be none.' }));
  }
  build();
  ctx.onResize(() => {});
});
