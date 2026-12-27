/* Demurrage & detention calendar: two clocks, free time by calendar or working days, tiers, merged mode, port closure. UTC day arithmetic. */
IA.widget('log-pricing-demurrage', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lgc-style')) document.head.append(el('style', { id: 'w-lgc-style', html: `
.w-lgc-in { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 10px; }
.w-lgc-in label { font-size: 12.5px; color: var(--text-3); display: block; min-width: 0; }
.w-lgc-in input[type=date] { width: 100%; box-sizing: border-box; font: inherit; font-size: 13px; color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 5px 7px; margin-top: 3px; }
.w-lgc-in b { color: var(--text); font-family: var(--mono); }
.w-lgc-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin: 10px auto; max-width: 620px; }
.w-lgc-cal .h { font-size: 11px; color: var(--text-3); text-align: center; }
.w-lgc-d { border: 1px solid var(--border); border-radius: 7px; min-height: 44px; padding: 3px 4px; font-size: 11px; color: var(--text); background: var(--surface); line-height: 1.25; overflow: hidden; }
.w-lgc-d i { font-style: normal; display: block; color: var(--text-3); font-size: 10px; white-space: nowrap; }
.w-lgc-d.free { background: color-mix(in srgb, var(--ok) 16%, transparent); border-color: var(--ok); }
.w-lgc-d.dem { background: color-mix(in srgb, var(--err) 20%, transparent); border-color: var(--err); }
.w-lgc-d.det { background: color-mix(in srgb, var(--warn) 24%, transparent); border-color: var(--warn); }
.w-lgc-d.skip { background: var(--surface-2); border-style: dashed; }
.w-lgc-d.mark { outline: 2px solid var(--accent); outline-offset: -1px; }
.w-lgc-lg { display: flex; flex-wrap: wrap; gap: 6px 12px; font-size: 11.5px; color: var(--text-3); }
.w-lgc-lg i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 4px; vertical-align: -1px; min-height: 0; padding: 0; }
.w-lgc-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 10px 0; }
.w-lgc-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-lgc-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
` }));
  const DAY = 864e5, D = (s) => Date.parse(s + 'T00:00:00Z'), iso = (t) => new Date(t).toISOString().slice(0, 10);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], nice = (t) => { const d = new Date(t); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  const TAR = { flat: { dem: [[1, 100]], det: [[1, 80]], mrg: [[1, 90]] }, two: { dem: [[1, 100], [5, 150]], det: [[1, 80], [5, 120]], mrg: [[1, 90], [5, 135]] }, steep: { dem: [[1, 100], [5, 150], [9, 250]], det: [[1, 80], [5, 120], [9, 200]], mrg: [[1, 90], [5, 135], [9, 225]] } };
  const HOL = new Set(['2026-11-11', '2026-11-26']), CLOSED = new Set(['2026-11-18', '2026-11-19', '2026-11-20']);
  const S = { a: '2026-11-02', b: '2026-11-12', c: '2026-11-23', fd: 5, ft: 5, basis: 'cal', merged: false, closed: false, tar: 'two' };
  const usd = (v) => '$' + v.toLocaleString('en-US');

  /** One clock: starts the day after `from`, runs to `to` inclusive. Free days first, then tiered charges per calendar day. */
  function clock(from, to, free, tiers, kind) {
    const out = []; let left = free, n = 0;
    for (let t = from + DAY; t <= to; t += DAY) {
      const key = iso(t), wd = new Date(t).getUTCDay(), off = wd === 0 || wd === 6 || HOL.has(key);
      if (S.closed && CLOSED.has(key)) out.push([key, 'skip', 'closed', 0]);
      else if (left > 0) { if (S.basis === 'work' && off) out.push([key, 'skip', 'day off', 0]); else { left--; out.push([key, 'free', 'free', 0]); } }
      else { n++; const r = tiers.filter((x) => n >= x[0]).pop()[1]; out.push([key, kind, usd(r), r]); }
    }
    return { days: out, charged: n, usd: out.reduce((s, x) => s + x[3], 0) };
  }
  function run() {
    const a = D(S.a), b = D(S.b), c = D(S.c), t = TAR[S.tar];
    if (S.merged) { const m = clock(a, c, S.fd + S.ft, t.mrg, 'det'); return { merged: m, all: m.days, total: m.usd }; }
    const dem = clock(a, b, S.fd, t.dem, 'dem'), det = clock(b, c, S.ft, t.det, 'det');
    return { dem, det, all: [...dem.days, ...det.days], total: dem.usd + det.usd };
  }

  const dates = {}, inBox = el('div', { class: 'w-lgc-in' });
  [['a', 'Discharged'], ['b', 'Gate-out full'], ['c', 'Empty returned']].forEach(([k, l]) => {
    const i = el('input', { type: 'date', value: S[k], 'aria-label': l });
    i.addEventListener('change', () => { if (!i.value) { i.value = S[k]; return; } S[k] = i.value; fix(k); draw(); });
    dates[k] = i; inBox.append(el('label', {}, l, i));
  });
  let warn = '';
  function fix(k) {                                   // keep discharge <= gate-out <= return, and at most 70 days
    warn = '';
    const v = { a: D(S.a), b: D(S.b), c: D(S.c) }, o = { ...v };
    if (k === 'a') { v.b = Math.max(v.b, v.a); v.c = Math.max(v.c, v.b); } else if (k === 'b') { v.a = Math.min(v.a, v.b); v.c = Math.max(v.c, v.b); } else { v.b = Math.min(v.b, v.c); v.a = Math.min(v.a, v.b); }
    if (v.c - v.a > 70 * DAY) { if (k === 'a') { v.c = v.a + 70 * DAY; v.b = Math.min(v.b, v.c); } else { v.a = v.c - 70 * DAY; v.b = Math.max(v.b, v.a); } }
    Object.keys(v).forEach((x) => { if (v[x] !== o[x]) warn = 'The other dates were moved so that the events stay in order and within 70 days. '; S[x] = iso(v[x]); dates[x].value = S[x]; });
  }
  const fr = {};
  [['fd', 'Free days in terminal'], ['ft', 'Free days outside']].forEach(([k, l]) => {
    const b = el('b'), i = el('input', { type: 'range', min: 0, max: 14, value: S[k], 'aria-label': l });
    i.addEventListener('input', () => { S[k] = +i.value; draw(); }); fr[k] = b; inBox.append(el('label', {}, l + ': ', b, i));
  });
  const segs = [];
  const mkSeg = (label, opts, get, set) => { const s = el('div', { class: 'seg', role: 'group', 'aria-label': label }); opts.forEach(([v, t]) => { const b = el('button', { text: t, onclick: () => { set(v); draw(); } }); segs.push([b, () => get() === v]); s.append(b); }); return s; };
  const s1 = mkSeg('Free time counted in', [['cal', 'Calendar days'], ['work', 'Working days']], () => S.basis, (v) => { S.basis = v; });
  const s2 = mkSeg('Clocks', [[false, 'Two clocks'], [true, 'Merged']], () => S.merged, (v) => { S.merged = v; });
  const s3 = mkSeg('Tariff', [['flat', 'Flat'], ['two', 'Two steps'], ['steep', 'Three steps']], () => S.tar, (v) => { S.tar = v; });
  const s4 = mkSeg('Port closure', [[false, 'Port open'], [true, 'Closed 18–20 Nov']], () => S.closed, (v) => { S.closed = v; });
  const cal = el('div', { class: 'w-lgc-cal' }), k = el('div', { class: 'w-lgc-k' });
  const lg = el('div', { class: 'w-lgc-lg' }, [['free', 'free'], ['dem', 'demurrage'], ['det', 'detention or merged'], ['skip', 'does not count']].map(([c, t]) => el('span', {}, el('i', { class: 'w-lgc-d ' + c }), t)));
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Change dates, free days and rules. Outlined days are the three events. The clock starts on the day after the event; after free time every calendar day is charged. 11 and 26 November 2026 are treated as holidays.' }),
    inBox, el('div', { class: 'w-controls' }, s1, s2, s3, s4), lg, cal, k), cap);

  function draw() {
    const r = run(); fr.fd.textContent = S.fd; fr.ft.textContent = S.ft;
    segs.forEach(([b, on]) => { b.classList.toggle('on', on()); b.setAttribute('aria-pressed', String(on())); });
    cal.innerHTML = ''; ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d) => cal.append(el('div', { class: 'h', text: d })));
    const map = new Map(r.all.map((x) => [x[0], x])), a = D(S.a), c = D(S.c), lead = (new Date(a).getUTCDay() + 6) % 7;
    for (let i = 0; i < lead; i++) cal.append(el('div'));
    for (let t = a; t <= c; t += DAY) {
      const key = iso(t), x = map.get(key), d = new Date(t), mark = key === S.a || key === S.b || key === S.c;
      const ev = key === S.a ? 'discharged' : key === S.b && key === S.c ? 'out and back' : key === S.b ? 'gate-out' : key === S.c ? 'returned' : '';
      cal.append(el('div', { class: 'w-lgc-d ' + (x ? x[1] : '') + (mark ? ' mark' : ''), title: nice(t) + (ev ? ': ' + ev : '') + (x ? ', ' + x[2] : '') }, d.getUTCDate() === 1 || t === a ? nice(t) : String(d.getUTCDate()), el('i', { text: x ? x[2] : 'day 0' })));
    }
    k.innerHTML = '';
    const tiles = S.merged ? [[r.merged.charged + ' days', 'charged, one clock'], [usd(r.total), 'merged D&D']] : [[r.dem.charged + ' days · ' + usd(r.dem.usd), 'demurrage'], [r.det.charged + ' days · ' + usd(r.det.usd), 'detention'], [usd(r.total), 'total']];
    tiles.forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    const free = r.all.filter((x) => x[1] === 'free').length, unused = S.fd + S.ft - free;
    let t = warn;
    if (S.merged) t += `One clock from discharge to empty return with ${S.fd + S.ft} free days: ${r.merged.charged} days are charged, ${usd(r.total)}. Unused terminal days carry over to the time outside. `;
    else t += `Demurrage runs from the day after discharge to gate-out: ${r.dem.charged} charged days, ${usd(r.dem.usd)}. Detention runs from the day after gate-out to the empty return: ${r.det.charged} charged days, ${usd(r.det.usd)}. ` + (unused > 0 && r.det.charged > 0 && r.dem.charged === 0 ? 'The unused free days in the terminal are lost; try “Merged”. ' : '');
    if (S.basis === 'work') t += 'Weekends and holidays do not use up free time, but once it is over they are charged like any other day. ';
    if (S.closed) t += 'The closed days are neither counted nor charged: the box could not move, so a fee cannot be an incentive.';
    else if (S.tar !== 'flat') t += 'The daily rate rises with the number of charged days, so the last days cost most.';
    cap.firstChild.textContent = t; warn = '';
  }
  draw();
});
