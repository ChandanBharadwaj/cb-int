/* Per-night inventory for one room type: a stay must win every night or none. Naive vs conditional update, holds, overbooking. */
SD.widget('hotel-booking', function (root, ctx) {
  const { el, svg } = ctx;
  const TOTAL = 3, DAYS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  let N = ctx.narrow ? 7 : 10, narrow = ctx.narrow;
  let over = 0, safe = true, selA = 1, selB = 3, nextId = 0;
  let inv = [], res = [];             // inv[i] = { sold, held }; res = { id, a, b, status }
  const dayName = (i) => DAYS[i % 7] + ' ' + (11 + i);
  const limit = () => TOTAL + over;
  const free = (i) => limit() - inv[i].sold - inv[i].held;
  const nights = (a, b) => { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; };
  const stay = (a, b) => `${dayName(a)} → ${dayName(b + 1)} (${b - a + 1} night${b > a ? 's' : ''})`;
  function reset() {
    inv = Array.from({ length: N }, () => ({ sold: 0, held: 0 })); res = []; nextId = 0;
    selA = 1; selB = 3;
    [[0, 2, 'CONFIRMED'], [2, 4, 'CONFIRMED'], [2, 2, 'CONFIRMED'], [5, 6, 'HELD']].forEach(([a, b, st]) => { write(a, b); if (st === 'CONFIRMED') confirm(res[res.length - 1]); });
  }
  // --- the real mechanism ---
  // availability of a stay = the minimum over its nights
  const available = (a, b) => Math.min(...nights(a, b).map(free));
  // conditional update: every night must pass "sold + held + 1 <= total + overbook", else nothing changes
  function holdSafe(a, b) {
    const full = nights(a, b).filter((i) => inv[i].sold + inv[i].held + 1 > limit());
    if (full.length) return { ok: false, full };            // rows updated < nights  →  ROLLBACK
    return { ok: true, r: write(a, b) };
  }
  function write(a, b) {                                     // unconditional write (what the naive path does)
    nights(a, b).forEach((i) => inv[i].held++);
    const r = { id: String.fromCharCode(65 + (nextId++ % 26)), a, b, status: 'HELD' };
    res.push(r); return r;
  }
  function confirm(r) { nights(r.a, r.b).forEach((i) => { inv[i].held--; inv[i].sold++; }); r.status = 'CONFIRMED'; }
  function release(r, status) { nights(r.a, r.b).forEach((i) => { if (r.status === 'HELD') inv[i].held--; else inv[i].sold--; }); r.status = status; }
  const live = () => res.filter((r) => r.status === 'HELD' || r.status === 'CONFIRMED');

  // --- UI ---
  const btn = (text, fn, cls) => { const b = el('button', { class: 'btn' + (cls ? ' ' + cls : ''), text }); b.addEventListener('click', () => { fn(); render(); }); return b; };
  const modeBtn = btn('', () => { safe = !safe; });
  const overBtn = btn('', () => { over = (over + 1) % 3; say(`Overbooking allowance is now <b>${over}</b>: the limit per night is ${TOTAL} + ${over} = ${limit()} rooms.`); });
  root.append(el('div', { class: 'w-controls' },
    btn('Hold selected stay', () => {
      const out = safe ? holdSafe(selA, selB) : (available(selA, selB) >= 1 ? { ok: true, r: write(selA, selB) } : { ok: false, full: nights(selA, selB).filter((i) => free(i) < 1) });
      say(out.ok ? `✅ Guest ${out.r.id} holds ${stay(selA, selB)}: <code>held + 1</code> on ${selB - selA + 1} of ${selB - selA + 1} rows.` : `✖ ${stay(selA, selB)} refused: ${out.full.map(dayName).join(', ')} full. <b>No night was changed.</b>`);
    }, 'primary'),
    btn('Race 2 guests', race),
    modeBtn,
    btn('Pay oldest hold', () => { const r = res.find((x) => x.status === 'HELD'); if (!r) return say('No holds to pay.'); confirm(r); say(`💳 Guest ${r.id} paid: <code>held − 1, sold + 1</code> on each night. CONFIRMED.`); }),
    btn('Expire holds', () => { const hs = res.filter((x) => x.status === 'HELD'); hs.forEach((r) => release(r, 'EXPIRED')); say(hs.length ? `⏱ Reaper released ${hs.map((r) => r.id).join(', ')}: their nights are back on sale.` : 'No holds to expire.'); }),
    btn('Cancel a booking', () => { const cs = res.filter((x) => x.status === 'CONFIRMED'); const r = cs[cs.length - 1]; if (!r) return say('Nothing to cancel.'); release(r, 'CANCELLED'); say(`Guest ${r.id} cancelled ${stay(r.a, r.b)}: <code>sold − 1</code> on each night.`); }),
    overBtn,
    btn('Reset', () => { reset(); log.innerHTML = ''; })));
  const stage = el('div', { class: 'w-stage' });
  const stats = el('div', { class: 'w-stats' });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(stage, el('p', { class: 'muted', style: { margin: '6px 0 0', fontSize: '13px' }, html: 'Letters are guests. <b style="color:var(--accent)">■</b> confirmed · <b style="color:var(--warn)">■</b> held while paying · dashed cells are the overbooking allowance · <b style="color:var(--err)">■</b> sold beyond the limit. The number under each night is rooms left.' }), stats, log);
  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 30) log.lastChild.remove(); }

  function race() {
    const a = selA, b = selB, before = available(a, b);
    if (safe) {
      const r1 = holdSafe(a, b), r2 = holdSafe(a, b);     // the row locks make them run one after the other
      say(`Conditional UPDATE, ${stay(a, b)}: first guest ${r1.ok ? 'holds as ' + r1.r.id : 'refused'}; second guest ${r2.ok ? 'holds as ' + r2.r.id : 'refused, ' + r2.full.map(dayName).join(', ') + ' full'}. ${!r2.ok && r1.ok ? '<b>Exactly one winner.</b>' : ''}`);
    } else {
      const saw1 = before, saw2 = before;                  // both read before either writes
      const w = []; if (saw1 >= 1) w.push(write(a, b)); if (saw2 >= 1) w.push(write(a, b));
      const bad = nights(a, b).filter((i) => free(i) < 0);
      say(`Read, then write, ${stay(a, b)}: both guests read "${before} left"${w.length ? ', both wrote (' + w.map((r) => r.id).join(' and ') + ')' : ', neither booked'}. ${bad.length ? '<b style="color:var(--err)">Double booked on ' + bad.map(dayName).join(', ') + '.</b>' : before >= 2 ? 'No harm this time: there was room for two.' : ''}`);
    }
  }

  function render() {
    modeBtn.textContent = safe ? 'Mode: conditional UPDATE' : 'Mode: read, then write';
    overBtn.textContent = 'Overbook: +' + over;
    const W = narrow ? 360 : 560, F = narrow ? 14 : 13, CH = narrow ? 26 : 24, SLOTS = TOTAL + 2 + 1;
    const X0 = 4, CW = (W - 8) / N, TOP = 40, base = TOP + SLOTS * CH, H = base + 26;
    const S = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Rooms taken per night' });
    for (let i = 0; i < N; i++) {
      const x = X0 + i * CW, sel = i >= selA && i <= selB;
      const g = svg('g', { style: 'cursor:pointer' });
      g.append(svg('rect', { x: x + 1, y: 2, width: CW - 2, height: H - 4, rx: 6, fill: sel ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent', stroke: sel ? 'var(--accent)' : 'none', 'stroke-width': 1.2 }));
      g.append(svg('text', { x: x + CW / 2, y: 17, 'text-anchor': 'middle', fill: 'var(--text-3)', style: `font:600 ${F}px var(--sans)`, text: DAYS[i % 7] }));
      g.append(svg('text', { x: x + CW / 2, y: 34, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:700 ${F}px var(--sans)`, text: 11 + i }));
      const here = live().filter((r) => i >= r.a && i <= r.b);
      const shown = Math.max(limit(), here.length);
      for (let k = 0; k < shown; k++) {
        const r = here[k], y = base - (k + 1) * CH, beyond = k >= limit(), extra = k >= TOTAL;
        const fill = !r ? 'var(--surface-2)' : beyond ? 'var(--err)' : r.status === 'HELD' ? 'var(--warn)' : 'var(--accent)';
        g.append(svg('rect', { x: x + 4, y: y + 2, width: CW - 8, height: CH - 4, rx: 4, fill, opacity: r ? 0.92 : 1, stroke: beyond ? 'var(--err)' : 'var(--border)', 'stroke-dasharray': extra && !beyond ? '4 3' : '' }));
        if (r) g.append(svg('text', { x: x + CW / 2, y: y + CH / 2 + F * 0.36, 'text-anchor': 'middle', fill: '#fff', style: `font:700 ${F}px var(--sans)`, text: r.id }));
      }
      const f = free(i);
      g.append(svg('text', { x: x + CW / 2, y: base + 19, 'text-anchor': 'middle', fill: f < 0 ? 'var(--err)' : f === 0 ? 'var(--text-3)' : 'var(--ok)', style: `font:700 ${F}px var(--mono)`, text: f }));
      g.addEventListener('click', () => { if (selA === selB && i > selA) selB = i; else { selA = i; selB = i; } render(); });
      S.append(g);
    }
    S.append(svg('line', { x1: X0, x2: W - X0, y1: base - TOTAL * CH, y2: base - TOTAL * CH, stroke: 'var(--text-3)', 'stroke-width': 1.5 }));
    stage.innerHTML = ''; stage.append(S);
    const av = available(selA, selB), per = nights(selA, selB).map(free);
    stats.innerHTML = '';
    [['selected', stay(selA, selB)], ['rooms left per night', per.join(' · ')], ['bookable = min', Math.max(av, 0)], ['limit / night', TOTAL + (over ? ' + ' + over : '')], ['over the limit', inv.filter((_, i) => free(i) < 0).length + ' night(s)']]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }
  reset();
  say('Saturday has one room left. Select Fri → Sun and press <b>Race 2 guests</b> in each mode.');
  render();
  ctx.onResize((n) => { narrow = n; N = n ? 7 : 10; reset(); render(); });
});
