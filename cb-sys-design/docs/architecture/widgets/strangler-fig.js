/* Strangler facade routing table: build → shadow (diff) → ramp → rollback, with a simulated request stream. */
SD.widget('strangler-fig', function (root, ctx) {
  const { el, svg } = ctx;
  const ALL = [
    { path: '/catalog', w: 30, bug: 0.012 }, { path: '/search', w: 20, bug: 0.02 }, { path: '/cart', w: 15, bug: 0.008 },
    { path: '/orders', w: 12, bug: 0.03 }, { path: '/payments', w: 8, bug: 0.05 }, { path: '/reviews', w: 6, bug: 0.015 },
    { path: '/accounts', w: 6, bug: 0.01 }, { path: '/admin', w: 3, bug: 0.04 }
  ];
  const DIFFS = {
    '/catalog': 'price "19.9" vs 19.90 (string vs number)', '/search': 'result order differs on ties',
    '/cart': 'empty cart: [] vs null', '/orders': 'tax rounded per line vs per order',
    '/payments': 'legacy retries declined cards once', '/reviews': 'HTML entities escaped twice',
    '/accounts': 'phone stored without country code', '/admin': 'timezone: server local vs UTC'
  };
  const RAMP = [0, 1, 5, 25, 50, 100];
  let loopH = null, gen = 0, tickT = null;
  const st = { routes: [], sel: 3, guard: true, served: { legacy: 0, nu: 0 }, window: [], errs: 0, diffs: 0 };

  function build(narrow) {
    const my = ++gen;
    if (loopH) loopH.stop();
    clearInterval(tickT);
    root.innerHTML = '';
    const N = narrow ? 6 : 8;
    st.routes = ALL.slice(0, N).map((r) => ({ ...r, state: 'legacy', pct: 0, shadow: false, mism: 0, shadowN: 0, err: 0, newN: 0, recent: [] }));
    st.sel = Math.min(st.sel, N - 1); st.window = []; st.errs = 0; st.diffs = 0;
    const totalW = st.routes.reduce((a, r) => a + r.w, 0);

    // geometry: phone 360-wide viewBox with 14/13-unit text; desktop 640-wide
    const W = narrow ? 360 : 700, F = 14, F2 = 13, RH = narrow ? 50 : 40, TOP = 34;
    const BX = narrow ? 112 : 150, BW = narrow ? 168 : 300, CX = W - 8;
    const H = TOP + RH * N + 8;

    const sel = el('select', { 'aria-label': 'Route' });
    st.routes.forEach((r, i) => sel.append(el('option', { value: i, text: r.path })));
    sel.value = st.sel;
    sel.addEventListener('change', () => { st.sel = +sel.value; paint(); });
    const bBuild = el('button', { class: 'btn primary', text: '① Build new service' });
    const bShadow = el('button', { class: 'btn', text: '② Shadow test: off' });
    const bFix = el('button', { class: 'btn', text: '🔧 Fix differences' });
    const bRamp = el('button', { class: 'btn primary', text: '③ Move more users ▲' });
    const bBack = el('button', { class: 'btn', text: '⟲ Roll back to 0%' });
    const bGuard = el('button', { class: 'btn', text: '🛡 Auto-rollback: on' });
    const cur = () => st.routes[st.sel];
    bBuild.onclick = () => { const r = cur(); if (r.state !== 'legacy') return; r.state = 'built'; say(`Built the new <b>${r.path}</b> service. The facade still sends 0% of users to it, so nothing can go wrong yet. <b>Next:</b> turn on the shadow test before moving anyone.`); paint(); };
    bShadow.onclick = () => { const r = cur(); if (r.state === 'legacy') return; r.shadow = !r.shadow; say(`${r.path}: shadow test ${r.shadow ? '<b>on</b>. Every request the old system answers is also copied to the new service, and the two answers are compared. Users still get the old answer, so this is safe. Watch the Δ count: each Δ is a difference you found before a user did' : 'off. Differences are no longer measured'}.`); paint(); };
    bFix.onclick = () => {
      const r = cur(); if (r.state === 'legacy') return;
      if (!r.shadowN && !r.newN) { say('Nothing measured yet. Turn on the shadow test first to find the differences.'); return; }
      r.bug = r.bug > 0.002 ? r.bug * 0.08 : 0; r.mism = 0; r.shadowN = 0; r.err = 0; r.newN = 0; r.recent = [];
      say(`✅ Fixed the cause of the ${r.path} differences (${DIFFS[r.path]}). This is the right move: a hidden rule was found and fixed before users met it. The counters are reset; let the shadow test run again and check that Δ stays near 0.`); paint();
    };
    bRamp.onclick = () => {
      const r = cur(); if (r.state === 'legacy') { say('Build the new service first (step ①).'); return; }
      const i = RAMP.indexOf(r.pct); if (i >= RAMP.length - 1) return;
      const rate = r.shadowN ? r.mism / r.shadowN : null;
      if (r.pct === 0 && (rate === null || r.shadowN < 150)) say(`⚠ <b>Risky:</b> you are moving users of <b>${r.path}</b> without enough shadow data. Users may hit differences you never saw. The safe order is ① build, ② shadow, 🔧 fix, then ③ move.`);
      else if (r.pct === 0 && rate > 0.005) say(`⚠ <b>Wrong order:</b> ${r.path} still differs from the old system on ${(rate * 100).toFixed(1)}% of requests, and you are moving users anyway. They will see those differences. Press 🔧 Fix differences first.`);
      else if (r.pct === 0) say(`✅ <b>Right order:</b> ${r.path} was shadow-tested and its answers match. It is safe to start with a small share of users.`);
      r.pct = RAMP[i + 1]; r.state = r.pct === 100 ? 'new' : 'canary'; r.recent = [];
      say(`${r.path} → <b>${r.pct}%</b> of its users are now on the new service` + (r.pct === 100 ? '. The route is fully moved. Keep the old path for a while in case you must go back.' : '. Watch ✖ (errors users see) before the next step.')); paint();
    };
    bBack.onclick = () => { const r = cur(); if (!r.pct) return; rollback(r, 'manual'); };
    bGuard.onclick = () => { st.guard = !st.guard; bGuard.textContent = '🛡 Auto-rollback: ' + (st.guard ? 'on' : 'off'); say(st.guard ? '🛡 Auto-rollback <b>on</b>: a route goes back to 0% by itself when more than 2% of its requests on new code fail. This is the safe setting.' : '⚠ Auto-rollback <b>off</b>: a failing route now stays on the new code until you press Roll back. Users keep seeing errors meanwhile.'); };
    root.append(el('div', { class: 'w-controls' }, el('label', null, 'Route ', sel), bBuild, bShadow, bFix, bRamp, bBack, bGuard));

    const stage = el('div', { class: 'w-stage' });
    const S_ = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Facade routing table' });
    stage.append(S_); root.append(stage);
    stage.append(el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Each row is one route. Bar: <b style="color:var(--text-3)">■</b> share of its users on the old (legacy) system · <b style="color:var(--accent)">■</b> share on the new service. A dashed amber outline means the <b>shadow test is on</b>. Right column: <b>Δ</b> = differences found by the shadow test (no user saw them, good to find) · <b>✖</b> = errors real users saw on new code (bad; should stay at 0).' }));
    const stats = el('div', { class: 'w-stats' });
    const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
    root.append(stats, log);

    const T = (x, y, txt, o) => svg('text', Object.assign({ x, y, style: `font:${(o && o.w) || 600} ${(o && o.f) || F}px var(${(o && o.mono) ? '--mono' : '--sans'})`, fill: (o && o.fill) || 'var(--text)', 'text-anchor': (o && o.a) || 'start', text: txt }, o && o.extra));
    S_.append(T(6, 20, 'route', { f: F2, fill: 'var(--text-3)' }), T(BX, 20, 'legacy ◀  split  ▶ new', { f: F2, fill: 'var(--text-3)' }), T(CX, 20, 'Δ · ✖', { f: F2, fill: 'var(--text-3)', a: 'end' }));
    const rows = st.routes.map((r, i) => {
      const y = TOP + i * RH;
      const g = svg('g', { style: 'cursor:pointer' });
      const bg = svg('rect', { x: 2, y: y + 2, width: W - 4, height: RH - 4, rx: 6, fill: 'transparent' });
      const name = T(6, narrow ? y + 20 : y + RH / 2 + 5, r.path, { mono: true, w: 700 });
      const status = T(narrow ? 6 : BX + BW + 10, narrow ? y + 40 : y + RH / 2 + 5, '', { f: F2, fill: 'var(--text-3)' });
      const bh = narrow ? 18 : 16, by = narrow ? y + 8 : y + (RH - bh) / 2;
      const legacyR = svg('rect', { x: BX, y: by, width: BW, height: bh, rx: 4, fill: 'color-mix(in srgb, var(--text-3) 40%, var(--surface-2))' });
      const newR = svg('rect', { x: BX + BW, y: by, width: 0, height: bh, rx: 4, fill: 'var(--accent)', style: 'transition:all .35s' });
      const shadowR = svg('rect', { x: BX - 3, y: by - 3, width: BW + 6, height: bh + 6, rx: 6, fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2, 'stroke-dasharray': '5 4', opacity: 0 });
      const pctT = T(BX + BW / 2, by + bh / 2 + 5, '', { f: F2, w: 700, a: 'middle', extra: { style: `font:700 ${F2}px var(--mono);paint-order:stroke;stroke:var(--surface);stroke-width:3px` } });
      const cnt = T(CX, narrow ? y + 40 : y + RH / 2 + 5, '', { f: F2, a: 'end', mono: true });
      const pulse = svg('circle', { cx: BX, cy: by + bh / 2, r: 4, fill: 'var(--text)', opacity: 0 });
      g.append(bg, legacyR, newR, shadowR, name, status, pctT, cnt, pulse);
      g.addEventListener('click', () => { st.sel = i; sel.value = i; paint(); });
      S_.append(g);
      return { bg, newR, shadowR, status, pctT, cnt, pulse, by, bh, flash: 0, flashNew: false };
    });

    function paint() {
      st.routes.forEach((r, i) => {
        const R = rows[i];
        R.bg.setAttribute('fill', i === st.sel ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'transparent');
        R.bg.setAttribute('stroke', i === st.sel ? 'var(--accent)' : 'none');
        const nw = BW * r.pct / 100;
        R.newR.setAttribute('x', BX + BW - nw); R.newR.setAttribute('width', nw);
        R.shadowR.setAttribute('opacity', r.shadow ? 1 : 0);
        R.pctT.textContent = r.state === 'legacy' ? 'legacy only' : `${100 - r.pct}% | ${r.pct}%`;
        const lbl = { legacy: 'LEGACY', built: 'BUILT · 0%', canary: 'CANARY ' + r.pct + '%', new: 'NEW 100%', rolled: 'ROLLED BACK' }[r.state];
        R.status.textContent = lbl + (r.shadow ? ' · SHADOW' : '');
        R.status.setAttribute('fill', r.state === 'rolled' ? 'var(--err)' : r.state === 'new' ? 'var(--ok)' : r.state === 'canary' ? 'var(--accent)' : 'var(--text-3)');
        R.cnt.textContent = `Δ${r.mism} ✖${r.err}`;
        R.cnt.setAttribute('fill', r.err ? 'var(--err)' : r.mism ? 'var(--warn)' : 'var(--text-3)');
      });
      const r = cur();
      bBuild.disabled = r.state !== 'legacy';
      bShadow.disabled = r.state === 'legacy'; bShadow.textContent = '② Shadow test: ' + (r.shadow ? 'on' : 'off');
      bFix.disabled = r.state === 'legacy'; bRamp.disabled = r.state === 'legacy' || r.pct === 100; bBack.disabled = !r.pct;
      const tot = st.window.length || 1, nu = st.window.filter((x) => x).length;
      const moved = st.routes.filter((x) => x.pct === 100).length;
      stats.innerHTML = '';
      [['traffic on old system', Math.round(100 * (tot - nu) / tot) + '%'], ['traffic on new services', Math.round(100 * nu / tot) + '%'],
        ['routes fully moved', moved + ' / ' + N], ['differences found in shadow (harmless)', st.diffs], ['errors users saw on new code (keep at 0)', st.errs]]
        .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
    }

    function say(t) { if (my !== gen) return; log.prepend(el('div', { html: t })); while (log.children.length > 30) log.lastChild.remove(); }
    function rollback(r, why) {
      r.pct = 0; r.state = 'rolled'; r.recent = [];
      say(why === 'guard' ? `🛡 <b>Auto-rollback saved you:</b> more than 2% of ${r.path} requests on new code failed, so the facade set the route back to 0%. This is a settings change, not a deploy, so it took seconds. <b>To fix it:</b> turn on the shadow test, press 🔧 Fix differences, then move users again.`
        : `⟲ ${r.path} rolled back to 0%. The old system still owns the data, so nothing is lost. This is why the old path is kept alive during a migration.`);
      paint();
    }

    // simulated request stream: pick a route by traffic weight, then old or new by its %
    function pick() { let x = Math.random() * totalW; for (const r of st.routes) { x -= r.w; if (x <= 0) return r; } return st.routes[0]; }
    let lastDiffSay = 0;
    function tick() {
      for (let k = 0; k < 60; k++) {
        const r = pick(), i = st.routes.indexOf(r);
        const toNew = Math.random() * 100 < r.pct;
        st.window.push(toNew); if (st.window.length > 2000) st.window.shift();
        if (toNew) {
          r.newN++; const bad = Math.random() < r.bug * 0.7; // a fraction of diffs are visible errors
          r.recent.push(bad); if (r.recent.length > 150) r.recent.shift();
          if (bad) { r.err++; st.errs++; }
          if (st.guard && r.state === 'canary' && r.recent.length >= 30 && r.recent.filter(Boolean).length >= 2 && r.recent.filter(Boolean).length / r.recent.length > 0.02) rollback(r, 'guard');
        } else if (r.shadow) {
          r.shadowN++;
          if (Math.random() < r.bug) {
            r.mism++; st.diffs++;
            if (r.mism === 1 || Date.now() - lastDiffSay > 6000) { lastDiffSay = Date.now(); say(`Δ Difference found on ${r.path}: ${DIFFS[r.path]}. The user got the old answer, so no harm was done. Press 🔧 Fix differences before moving users.`); }
          }
        }
        if (k % 8 === 0) { rows[i].flash = 1; rows[i].flashNew = toNew; }
      }
      paint();
    }
    tickT = setInterval(() => { if (my === gen && root.isConnected && visible) tick(); }, 400);
    let visible = true;
    ctx.onVisible((v) => { visible = v; });

    loopH = ctx.loop((dt) => {
      if (ctx.reduced) return;
      rows.forEach((R) => {
        if (R.flash <= 0) { R.pulse.setAttribute('opacity', 0); return; }
        R.flash = Math.max(0, R.flash - dt / 500);
        const p = 1 - R.flash;
        R.pulse.setAttribute('cx', R.flashNew ? BX + BW * (1 - p * 0.5) : BX + BW * p * 0.5);
        R.pulse.setAttribute('fill', R.flashNew ? 'var(--accent)' : 'var(--text)');
        R.pulse.setAttribute('opacity', R.flash);
      });
    });

    paint();
    say('Try the safe order on <b>/orders</b>: ① build, ② turn on the shadow test and watch Δ climb, 🔧 fix, then ③ move users step by step. Then try the wrong order: pick <b>/payments</b>, build it and move users with no shadow test, and watch ✖ and the auto-rollback.');
  }
  build(ctx.narrow);
  ctx.onResize(build);
});
