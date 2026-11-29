/* Same server events delivered over short polling, long polling, SSE and WebSocket. Real per-transport state machines. */
SD.widget('realtime-delivery', function (root, ctx) {
  const { el, svg } = ctx;
  const RTT = 0.12, HDR = 600, TIMEOUT = 8, WIN = 20, OFF = 4;
  let P = 4, t = 0, seq = 0, auto = true, nextAuto = 1.2, offA = -99, offB = -99, narrow = ctx.narrow, lastStats = -1;
  let events = [], lanes = [];
  const mk = (id, name, color, per) => ({ id, name, color, per, cursor: 0, reqs: 0, bytes: 0, del: [], spans: [], marks: [], state: 'down', at: 0, span: null, opened: 0 });
  function reset() {
    t = 0; seq = 0; nextAuto = 1.2; offA = offB = -99; events = []; lastStats = -1;
    lanes = [mk('short', 'Short polling', 'var(--text-3)', 40), mk('long', 'Long polling', 'var(--warn)', 40), mk('sse', 'SSE', 'var(--ok)', 20), mk('ws', 'WebSocket', 'var(--accent)', 6)];
    log.innerHTML = '';
    say('Each lane is a client using one transport. They all receive the same numbered events.');
  }

  // ---- controls
  const evBtn = el('button', { class: 'btn primary', text: '⚡ Server event' });
  const dropBtn = el('button', { class: 'btn', text: '✂ Drop network ' + OFF + ' s' });
  const upBtn = el('button', { class: 'btn', text: '↑ Client sends' });
  const autoBtn = el('button', { class: 'btn', text: 'Auto events: on' });
  const rstBtn = el('button', { class: 'btn', text: '↺ Reset' });
  const pOut = el('b', { text: P + ' s' });
  const pIn = el('input', { type: 'range', min: 1, max: 8, value: P, 'aria-label': 'Short-poll interval' });
  pIn.addEventListener('input', () => { P = +pIn.value; pOut.textContent = P + ' s'; });
  root.append(el('div', { class: 'w-controls' }, evBtn, dropBtn, upBtn, autoBtn, rstBtn, el('label', null, 'Poll every ', pOut, ' ', pIn)));
  const stage = el('div', { class: 'w-stage' });
  const S = svg('svg', { role: 'img', 'aria-label': 'Timeline of events delivered over four transports' });
  stage.append(S);
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, stats, log);
  function say(h) { log.prepend(el('div', { html: h })); while (log.children.length > 30) log.lastChild.remove(); }

  // ---- protocol state machines
  const online = () => !(t >= offA && t < offB);
  function deliver(L, ready) {            // hand over every event after the cursor
    let n = 0;
    events.forEach((e) => { if (e.seq > L.cursor && e.t <= t) { L.del.push({ seq: e.seq, te: e.t, td: Math.max(e.t, ready) + RTT / 2 }); L.cursor = e.seq; L.bytes += L.per; n++; } });
    return n;
  }
  function openSpan(L) { L.span = { a: t, b: null }; L.spans.push(L.span); L.opened = t; L.reqs++; L.bytes += HDR; L.state = 'open'; }
  function closeSpan(L) { if (L.span) { L.span.b = t; L.span = null; } }
  function stepShort(L) {
    if (t < L.at) return;
    L.at = t + P;
    if (!online()) { L.marks.push({ t, s: '✕', err: true }); return; }
    L.reqs++; L.bytes += HDR; L.spans.push({ a: t, b: t + RTT });
    deliver(L, t);
  }
  function stepLong(L) {
    if (!online()) { if (L.span) { closeSpan(L); L.state = 'down'; L.at = 0; } return; }
    if (L.state !== 'open') { if (t >= L.at) openSpan(L); return; }
    if (events.some((e) => e.seq > L.cursor && e.t <= t)) { deliver(L, L.opened); closeSpan(L); L.state = 'gap'; L.at = t + RTT; }
    else if (t - L.opened >= TIMEOUT) { closeSpan(L); L.state = 'gap'; L.at = t + RTT; }   // 204, ask again
  }
  function stepStream(L, retry, how) {    // SSE and WebSocket: one long-lived connection
    if (!online()) { if (L.span) { closeSpan(L); L.state = 'down'; L.at = offB + retry; } return; }
    if (L.state !== 'open') {
      if (t < L.at) return;
      const from = L.cursor; openSpan(L);
      const n = deliver(L, t + RTT / 2);
      if (n) say('<b>' + L.name + '</b> reconnects with ' + how + ' = ' + from + ' → server replays ' + n + ' missed event' + (n > 1 ? 's' : '') + '.');
      return;
    }
    deliver(L, L.opened);
  }
  function tick(dt) {
    t += dt;
    if (auto && t >= nextAuto) { emit(); nextAuto = t + 1.6 + Math.random() * 3.2; }
    stepShort(lanes[0]); stepLong(lanes[1]); stepStream(lanes[2], 2, '<code>Last-Event-ID</code>'); stepStream(lanes[3], 0.6, '<code>resume.seq</code>');
    const cut = t - WIN - 2;
    lanes.forEach((L) => { L.spans = L.spans.filter((s) => s.b === null || s.b > cut); L.marks = L.marks.filter((m) => m.t > cut); });
  }
  function emit() { events.push({ seq: ++seq, t }); }
  evBtn.addEventListener('click', () => { emit(); if (ctx.reduced) advance(P + 1); });
  dropBtn.addEventListener('click', () => {
    if (!online()) return;
    offA = t; offB = t + OFF;
    say('Network dropped for ' + OFF + ' s. Events keep being produced. Watch who catches up, and how fast.');
    if (ctx.reduced) advance(OFF + 5);
  });
  upBtn.addEventListener('click', () => {
    if (!online()) { say('Offline: the client message has to wait.'); return; }
    lanes.forEach((L) => { L.marks.push({ t, s: '↑' }); if (L.id === 'ws') L.bytes += 8; else { L.reqs++; L.bytes += HDR; } });
    say('Client → server: WebSocket sends an 8-byte frame on the open socket. The other three each need a new HTTP POST (~' + HDR + ' B of headers).');
    if (ctx.reduced) advance(1);
  });
  autoBtn.addEventListener('click', () => { auto = !auto; autoBtn.textContent = 'Auto events: ' + (auto ? 'on' : 'off'); nextAuto = t + 1; });
  rstBtn.addEventListener('click', () => { reset(); draw(); });
  function advance(sec) { for (let i = 0; i < sec * 20; i++) tick(0.05); draw(); }

  // ---- drawing
  function draw() {
    const W = narrow ? 360 : 640, F = narrow ? 13.5 : 12.5, PAD = 10, TOP = 46, LH = narrow ? 62 : 56, H = TOP + LH * 4 + 8;
    S.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    S.innerHTML = '';
    const X = (tt) => PAD + ((tt - (t - WIN)) / WIN) * (W - 2 * PAD);
    const txt = (x, y, s, fill, anchor, bold) => svg('text', { x, y, 'text-anchor': anchor || 'start', fill: fill || 'var(--text-3)', style: 'font:' + (bold ? 700 : 500) + ' ' + F + 'px var(--sans)', text: s });
    if (offB > t - WIN) {
      const a = Math.max(X(offA), PAD), b = X(Math.min(offB, t));
      S.append(svg('rect', { x: a, y: 0, width: Math.max(0, b - a), height: H, fill: 'var(--err)', opacity: 0.12 }));
      if (b - a > 50) S.append(txt((a + b) / 2, H - 6, 'offline', 'var(--err)', 'middle', true));
    }
    S.append(txt(PAD, 14, 'Server events', 'var(--text-2, var(--text-3))', 'start', true), txt(W - PAD, 14, 'now →', 'var(--text-3)', 'end'));
    S.append(svg('line', { x1: PAD, x2: W - PAD, y1: 32, y2: 32, stroke: 'var(--border)' }));
    events.forEach((e) => {
      if (e.t < t - WIN + 0.5) return;
      S.append(svg('circle', { cx: X(e.t), cy: 32, r: 10.5, fill: 'var(--surface-2)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));
      S.append(svg('text', { x: X(e.t), y: 32 + F * 0.36, 'text-anchor': 'middle', fill: 'var(--accent)', style: 'font:700 ' + (F - 0.5) + 'px var(--mono)', text: e.seq % 100 }));
    });
    lanes.forEach((L, i) => {
      const y0 = TOP + i * LH, y = y0 + 34;
      S.append(txt(PAD, y0 + 16, L.name, L.color, 'start', true));
      S.append(svg('line', { x1: PAD, x2: W - PAD, y1: y, y2: y, stroke: 'var(--border)', 'stroke-dasharray': '2 4' }));
      L.spans.forEach((s) => {
        const a = Math.max(X(s.a), PAD), b = X(s.b === null ? t : Math.min(s.b, t));
        if (b > a) S.append(svg('rect', { x: a, y: y + 6, width: Math.max(2.5, b - a), height: 8, rx: 2, fill: L.color, opacity: 0.45 }));
      });
      L.del.forEach((d) => {
        if (d.td > t || d.td < t - WIN + 0.3) return;
        S.append(svg('line', { x1: Math.max(X(d.te), PAD), x2: X(d.td), y1: y - 4, y2: y - 4, stroke: 'var(--warn)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        S.append(svg('circle', { cx: X(d.td), cy: y - 4, r: 5, fill: L.color, stroke: 'var(--surface)', 'stroke-width': 1.5 }));
      });
      L.marks.forEach((m) => { if (m.t > t - WIN + 0.3) S.append(txt(X(m.t), y + 28 - (narrow ? 0 : 2), m.s, m.err ? 'var(--err)' : 'var(--text-3)', 'middle', true)); });
    });
    if (Math.floor(t * 3) !== lastStats) {
      lastStats = Math.floor(t * 3);
      stats.innerHTML = '';
      lanes.forEach((L) => {
        const done = L.del.filter((d) => d.td <= t);
        const avg = done.length ? done.reduce((a, d) => a + d.td - d.te, 0) / done.length : 0;
        const lat = !done.length ? '–' : avg >= 1 ? avg.toFixed(1) + ' s' : Math.round(avg * 1000) + ' ms';
        stats.append(el('span', { class: 'w-stat', html: '<b style="color:' + L.color + '">' + L.name + '</b>: ' + L.reqs + ' req · avg wait <b>' + lat + '</b> · ' + ctx.fmt.bytes(L.bytes) }));
      });
    }
  }

  reset();
  if (ctx.reduced) { advance(12); say('Reduced motion: time moves only when you press a button.'); }
  else { for (let i = 0; i < 160; i++) tick(0.05); ctx.loop((dt) => { tick(Math.min(dt, 100) / 1000); draw(); }); }
  draw();
  ctx.onResize((n) => { narrow = n; draw(); });
});
