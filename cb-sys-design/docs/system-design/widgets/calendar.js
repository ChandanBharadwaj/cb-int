/* Real RRULE expansion (WEEKLY/DAILY, INTERVAL, BYDAY, COUNT) in an IANA zone, with EXDATE and an override,
   plus a 3-person free/busy intersection computed in UTC. Uses Intl for zone offsets (no libraries). */
SD.widget('calendar', function (root, ctx) {
  const { el, svg } = ctx;
  const ZONES = ['America/New_York', 'Europe/Berlin', 'Australia/Sydney', 'Asia/Kolkata'];
  const RULES = ['FREQ=WEEKLY;BYDAY=MO,WE;COUNT=12', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=6', 'FREQ=DAILY;INTERVAL=3;COUNT=12'];
  const DTSTART = { y: 2026, m: 3, d: 2, h: 9, mi: 0 };           // Mon 2 Mar 2026 09:00 local
  const EXDATE = '2026-03-11T09:00';                              // one cancelled instance
  const OVERRIDE = { id: '2026-03-30T09:00', h: 14, mi: 0 };      // RECURRENCE-ID moved to 14:00
  const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  let zone = ZONES[0], rule = RULES[0], naive = false, fbDate = '2026-03-18', dur = 60, gen = 0;

  // ---- time-zone math with Intl (offset of zone at a UTC instant, and local wall time -> UTC)
  const fmtCache = {};
  function parts(ts, tz) {
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
    const o = {}; f.formatToParts(new Date(ts)).forEach((p) => { o[p.type] = +p.value; });
    return o;
  }
  function offsetMin(ts, tz) { const p = parts(ts, tz); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - ts) / 60000); }
  function toUtc(y, m, d, h, mi, tz) {                            // two-pass resolution, like java.time
    const guess = Date.UTC(y, m - 1, d, h, mi);
    let ts = guess - offsetMin(guess, tz) * 60000;
    const o2 = offsetMin(ts, tz);
    ts = guess - o2 * 60000;
    return ts;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const offStr = (m) => 'UTC' + (m < 0 ? '−' : '+') + pad(Math.floor(Math.abs(m) / 60)) + (Math.abs(m) % 60 ? ':' + pad(Math.abs(m) % 60) : '');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---- RRULE parsing + expansion in LOCAL calendar dates (floating days held as UTC midnights)
  function parseRule(s) {
    const r = { FREQ: 'WEEKLY', INTERVAL: 1, COUNT: 10, BYDAY: null };
    s.split(';').forEach((kv) => { const [k, v] = kv.split('='); r[k] = k === 'BYDAY' ? v.split(',') : (k === 'FREQ' ? v : +v); });
    return r;
  }
  function expand() {
    const r = parseRule(rule), out = [];
    const day0 = Date.UTC(DTSTART.y, DTSTART.m - 1, DTSTART.d), DAY = 86400000;
    const first = toUtc(DTSTART.y, DTSTART.m, DTSTART.d, DTSTART.h, DTSTART.mi, zone);
    let generated = 0;
    const emit = (dayTs) => {
      const dt = new Date(dayTs), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
      const id = y + '-' + pad(m) + '-' + pad(d) + 'T' + pad(DTSTART.h) + ':' + pad(DTSTART.mi);
      generated++;                                                // COUNT counts before EXDATE (RFC 5545)
      const inst = { id, y, m, d, dow: DAYS[dt.getUTCDay()], h: DTSTART.h, mi: DTSTART.mi, kind: 'normal' };
      if (id === EXDATE) inst.kind = 'ex';
      if (id === OVERRIDE.id) { inst.kind = 'over'; inst.h = OVERRIDE.h; inst.mi = OVERRIDE.mi; }
      if (naive) {                                                // the bug: fixed 24 h steps in UTC
        inst.utc = first + (dayTs - day0) + (inst.kind === 'over' ? (OVERRIDE.h - DTSTART.h) * 3600000 : 0);
        const p = parts(inst.utc, zone); inst.lh = p.hour % 24; inst.lmi = p.minute;
      } else { inst.utc = toUtc(y, m, d, inst.h, inst.mi, zone); inst.lh = inst.h; inst.lmi = inst.mi; }
      inst.off = offsetMin(inst.utc, zone);
      out.push(inst);
    };
    if (r.FREQ === 'DAILY') {
      for (let k = 0; generated < r.COUNT; k += r.INTERVAL) emit(day0 + k * DAY);
    } else {
      const wkst = day0 - ((new Date(day0).getUTCDay() + 6) % 7) * DAY;   // Monday of first week
      const by = (r.BYDAY || [DAYS[new Date(day0).getUTCDay()]]).map((x) => (DAYS.indexOf(x) + 6) % 7).sort((a, b) => a - b);
      for (let w = 0; generated < r.COUNT && w < 400; w += r.INTERVAL) {
        for (const i of by) { const t = wkst + (w * 7 + i) * DAY; if (t >= day0 && generated < r.COUNT) emit(t); }
      }
    }
    return out;
  }

  // ---- UI
  const zoneSel = el('select', { 'aria-label': 'Time zone' }); ZONES.forEach((z) => zoneSel.append(el('option', { value: z, text: z })));
  const ruleSel = el('select', { 'aria-label': 'RRULE' }); RULES.forEach((x) => ruleSel.append(el('option', { value: x, text: x })));
  const modeBtn = el('button', { class: 'btn', text: 'Expand: local time ✓' });
  zoneSel.addEventListener('change', () => { zone = zoneSel.value; renderList(); });
  ruleSel.addEventListener('change', () => { rule = ruleSel.value; renderList(); });
  modeBtn.addEventListener('click', () => { naive = !naive; modeBtn.textContent = naive ? 'Expand: naive UTC ✗' : 'Expand: local time ✓'; modeBtn.classList.toggle('primary', naive); renderList(); });
  root.append(el('div', { class: 'w-controls' }, zoneSel, ruleSel, modeBtn));
  const ics = el('pre', { style: { margin: '6px 0', padding: '8px 10px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12.5px', whiteSpace: 'pre-wrap', wordBreak: 'break-all' } });
  const list = el('div', { style: { display: 'grid', gap: '4px', fontSize: '14px', fontFamily: 'var(--mono)' } });
  const stats = el('div', { class: 'w-stats' });
  root.append(ics, list, stats);

  function renderList() {
    ics.textContent = 'DTSTART;TZID=' + zone + ':20260302T090000\nRRULE:' + rule + '\nEXDATE;TZID=' + zone + ':20260311T090000\nRECURRENCE-ID;TZID=' + zone + ':20260330T090000 → 14:00';
    list.innerHTML = '';
    const inst = expand();
    let prevOff = null, shifts = 0, wrong = 0;
    inst.forEach((x) => {
      const changed = prevOff !== null && x.off !== prevOff; if (changed) shifts++; prevOff = x.off;
      const u = new Date(x.utc);
      const wantH = x.kind === 'over' ? OVERRIDE.h : DTSTART.h;
      const bad = x.lh !== wantH; if (bad && x.kind !== 'ex') wrong++;
      const tone = x.kind === 'ex' ? 'var(--text-3)' : bad ? 'var(--err)' : x.kind === 'over' ? 'var(--accent)' : 'var(--text)';
      const tag = x.kind === 'ex' ? ' EXDATE' : x.kind === 'over' ? ' moved' : '';
      const row = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 12px', padding: '4px 8px', borderRadius: '6px', color: tone, background: changed ? 'color-mix(in srgb, var(--warn) 14%, transparent)' : 'var(--surface-2)', textDecoration: x.kind === 'ex' ? 'line-through' : 'none' } },
        el('span', { style: { minWidth: '128px' }, text: x.dow + ' ' + pad(x.d) + ' ' + MON[x.m - 1] + ' ' + pad(x.lh) + ':' + pad(x.lmi) }),
        el('span', { style: { minWidth: '92px', color: 'var(--text-3)' }, text: offStr(x.off) }),
        el('b', { text: pad(u.getUTCHours()) + ':' + pad(u.getUTCMinutes()) + 'Z' + tag + (changed ? ' ← DST' : '') }));
      list.append(row);
    });
    stats.innerHTML = '';
    [['instances', inst.length - inst.filter((x) => x.kind === 'ex').length], ['offset changes', shifts], ['excluded', inst.filter((x) => x.kind === 'ex').length], ['wrong local time', wrong]]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: k + ': <b>' + v + '</b>' })));
  }
  renderList();

  // ---- free/busy for 3 people: working hours 09-17 local, busy blocks in local time, intersect in UTC
  const PEOPLE = [
    { n: 'Ana', tz: 'Europe/London', busy: [[13, 0, 14, 0]] },
    { n: 'Ben', tz: 'America/New_York', busy: [[9, 0, 10, 0]] },
    { n: 'Chen', tz: 'Europe/Berlin', busy: [[15, 30, 16, 0]] }
  ];
  const fbHead = el('h4', { style: { margin: '14px 0 4px', fontSize: '15px' }, text: 'Free/busy: Ana (London), Ben (New York), Chen (Berlin)' });
  const dateSel = el('select', { 'aria-label': 'Date' });
  [['2026-03-18', 'Wed 18 Mar (US on DST, EU not)'], ['2026-04-01', 'Wed 1 Apr (both on DST)']].forEach(([v, l]) => dateSel.append(el('option', { value: v, text: l })));
  const durSel = el('select', { 'aria-label': 'Duration' });
  [30, 60, 90].forEach((m) => durSel.append(el('option', { value: m, text: m + ' min' })));
  durSel.value = String(dur);
  dateSel.addEventListener('change', () => { fbDate = dateSel.value; drawFB(); });
  durSel.addEventListener('change', () => { dur = +durSel.value; drawFB(); });
  const fbStage = el('div', { class: 'w-stage' });
  const fbLog = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(fbHead, el('div', { class: 'w-controls' }, dateSel, durSel), fbStage, fbLog);

  function mergeUnion(iv) {                                       // sort + merge busy ranges
    iv.sort((a, b) => a[0] - b[0]); const out = [];
    iv.forEach((x) => { const l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push(x.slice()); });
    return out;
  }
  function drawFB() {
    const my = ++gen, narrow = ctx.narrow;
    const [y, m, d] = fbDate.split('-').map(Number);
    const H = 3600000, base = Date.UTC(y, m - 1, d, 6, 0), span = 16;   // axis 06:00Z .. 22:00Z
    const rows = PEOPLE.map((p) => ({ p, work: [toUtc(y, m, d, 9, 0, p.tz), toUtc(y, m, d, 17, 0, p.tz)], busy: p.busy.map((b) => [toUtc(y, m, d, b[0], b[1], p.tz), toUtc(y, m, d, b[2], b[3], p.tz)]) }));
    const ws = Math.max(...rows.map((r) => r.work[0])), we = Math.min(...rows.map((r) => r.work[1]));
    const busy = mergeUnion([].concat(...rows.map((r) => r.busy))).filter((b) => b[1] > ws && b[0] < we);
    const free = []; let cur = ws;
    busy.forEach((b) => { if (b[0] > cur) free.push([cur, Math.min(b[0], we)]); cur = Math.max(cur, b[1]); });
    if (cur < we) free.push([cur, we]);
    const fits = free.filter((f) => f[1] - f[0] >= dur * 60000);
    // SVG: phone 360 wide with 14-unit text, desktop 520 wide
    const W = narrow ? 360 : 520, LBL = narrow ? 58 : 70, FS = narrow ? 14 : 13, RH = narrow ? 34 : 30, TOP = 26;
    const x = (ts) => LBL + ((ts - base) / H) * ((W - LBL - 8) / span);
    const Ht = TOP + RH * 4 + 26;
    const s = svg('svg', { viewBox: '0 0 ' + W + ' ' + Ht, role: 'img', 'aria-label': 'Free busy timeline in UTC' });
    const step = narrow ? 4 : 2;
    for (let h = 0; h <= span; h += step) {
      const xx = x(base + h * H);
      s.append(svg('line', { x1: xx, y1: TOP - 4, x2: xx, y2: TOP + RH * 4, stroke: 'var(--border)', 'stroke-dasharray': '2 3' }));
      s.append(svg('text', { x: xx, y: TOP - 9, 'text-anchor': h === span ? 'end' : 'middle', fill: 'var(--text-3)', style: 'font:600 ' + FS + 'px var(--mono)', text: pad(6 + h) + 'Z' }));
    }
    const rowY = (i) => TOP + i * RH + 4;
    rows.forEach((r, i) => {
      s.append(svg('text', { x: 2, y: rowY(i) + RH / 2 + 1, fill: 'var(--text)', style: 'font:700 ' + FS + 'px var(--sans)', text: r.p.n }));
      s.append(svg('rect', { x: x(r.work[0]), y: rowY(i), width: x(r.work[1]) - x(r.work[0]), height: RH - 10, rx: 4, fill: 'color-mix(in srgb, var(--ok) 22%, var(--surface))', stroke: 'var(--ok)' }));
      r.busy.forEach((b) => s.append(svg('rect', { x: x(b[0]), y: rowY(i), width: Math.max(3, x(b[1]) - x(b[0])), height: RH - 10, rx: 3, fill: 'var(--err)' })));
    });
    const iy = rowY(3);
    s.append(svg('text', { x: 2, y: iy + RH / 2 + 1, fill: 'var(--accent)', style: 'font:700 ' + FS + 'px var(--sans)', text: 'All' }));
    free.forEach((f) => {
      const ok = f[1] - f[0] >= dur * 60000;
      s.append(svg('rect', { x: x(f[0]), y: iy, width: Math.max(2, x(f[1]) - x(f[0])), height: RH - 10, rx: 4, fill: ok ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 30%, var(--surface))' }));
    });
    s.append(svg('text', { x: W / 2, y: Ht - 4, 'text-anchor': 'middle', fill: 'var(--text-3)', style: 'font:600 ' + FS + 'px var(--sans)', text: 'green = 9–17 local · red = busy · blue = common free' }));
    if (my !== gen) return;
    fbStage.innerHTML = ''; fbStage.append(s);
    const hm = (ts) => { const t = new Date(ts); return pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes()) + 'Z'; };
    fbLog.innerHTML = '';
    fbLog.append(el('div', { html: 'Working hours in UTC: ' + rows.map((r) => r.p.n + ' ' + hm(r.work[0]) + '–' + hm(r.work[1]) + ' (' + offStr(offsetMin(r.work[0], r.p.tz)) + ')').join(' · ') }));
    fbLog.append(el('div', { html: 'Shared window <b>' + hm(ws) + '–' + hm(we) + '</b>; busy union: ' + (busy.map((b) => hm(b[0]) + '–' + hm(b[1])).join(', ') || 'none') }));
    fbLog.append(el('div', { html: fits.length ? '✅ ' + dur + '-min slots: <b>' + fits.map((f) => hm(f[0]) + '–' + hm(f[1])).join(', ') + '</b>' : '❌ No common ' + dur + '-min slot on this date. Try another day or a shorter meeting.' }));
  }
  drawFB();
  ctx.onResize(() => drawFB());
});
