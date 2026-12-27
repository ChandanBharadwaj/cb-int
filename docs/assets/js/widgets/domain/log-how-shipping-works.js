/* Round-trip voyage P&L: fixed cost vs contribution per box, margin curve over headhaul utilisation with the breakeven point. */
IA.widget('log-how-shipping-works', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-lga-style')) document.head.append(el('style', { id: 'w-lga-style', html: `
.w-lga-in { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px 16px; margin: 10px 0; }
.w-lga-in label { font-size: 12.5px; color: var(--text-3); display: block; }
.w-lga-in label span { display: flex; justify-content: space-between; gap: 8px; }
.w-lga-in label b { color: var(--text); font-family: var(--mono); white-space: nowrap; }
.w-lga-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin: 10px 0; }
.w-lga-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-lga-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-lga-k .good b { color: var(--ok); } .w-lga-k .bad b { color: var(--err); }
.w-lga-svg { max-width: 600px; margin: 0 auto; }
.w-lga-svg text { font-family: var(--mono); font-size: 11px; fill: var(--text-3); }
.w-lga-svg text.v { fill: var(--text); font-weight: 700; }
` }));
  // illustrative ship classes: effective TEU per direction, ship+crew USD/day, bunker t/day at sea, port+canal USD per round trip
  const SHIPS = { small: ['5,000 TEU', 5000, 45000, 65, 650000], mid: ['10,000 TEU', 10000, 75000, 100, 1000000], big: ['20,000 TEU', 20000, 110000, 150, 1600000] };
  const HANDLING = 250, PORT_DAYS = 14;
  const PRE = [
    ['Normal market', { ship: 'mid', hh: 90, bh: 50, rh: 1200, rb: 500, fuel: 600, days: 70 }],
    ['Boom', { ship: 'mid', hh: 100, bh: 60, rh: 2600, rb: 700, fuel: 650, days: 70 }],
    ['Glut', { ship: 'mid', hh: 78, bh: 42, rh: 850, rb: 400, fuel: 550, days: 70 }],
    ['Canal closed: long way round', { ship: 'mid', hh: 95, bh: 50, rh: 1500, rb: 550, fuel: 600, days: 91 }]
  ];
  let S = { ...PRE[0][1] };
  const usd = (v) => (v < 0 ? '−' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
  const mil = (v) => (v < 0 ? '−' : '') + '$' + (Math.abs(v) / 1e6).toFixed(2) + 'm';

  function calc(s, hhPct) {
    const [, cap, day, tons, port] = SHIPS[s.ship];
    const hh = cap * (hhPct == null ? s.hh : hhPct) / 100, bh = cap * s.bh / 100;
    const shipCost = day * s.days, bunker = tons * s.fuel * (s.days - PORT_DAYS), fixed = shipCost + bunker + port;
    const revenue = hh * s.rh + bh * s.rb, handling = (hh + bh) * HANDLING;
    const bhContr = bh * (s.rb - HANDLING), perBox = s.rh - HANDLING;
    return { cap, hh, bh, shipCost, bunker, port, fixed, revenue, handling, bhContr, margin: revenue - fixed - handling, be: perBox > 0 ? (fixed - bhContr) / perBox / cap * 100 : null };
  }

  const preset = el('div', { class: 'seg', role: 'group', 'aria-label': 'Market presets' });
  PRE.forEach(([l, v]) => preset.append(el('button', { text: l, onclick: () => { S = { ...v }; sync(); draw(); } })));
  const shipSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Ship size' });
  Object.entries(SHIPS).forEach(([id, v]) => { const b = el('button', { text: v[0], onclick: () => { S.ship = id; draw(); } }); b.dataset.id = id; shipSeg.append(b); });
  const F = [['hh', 'Headhaul: ship filled', 40, 100, 1, (v) => v + '%'], ['bh', 'Backhaul: ship filled', 0, 100, 1, (v) => v + '%'],
    ['rh', 'Headhaul rate per TEU', 200, 3500, 50, usd], ['rb', 'Backhaul rate per TEU', 100, 1500, 50, usd],
    ['fuel', 'Bunker price per tonne', 300, 1200, 25, usd], ['days', 'Round trip', 56, 112, 7, (v) => v + ' days']];
  const inp = {}, box = el('div', { class: 'w-lga-in' });
  F.forEach(([k, l, min, max, step, f]) => {
    const b = el('b'), i = el('input', { type: 'range', min, max, step, 'aria-label': l });
    i.addEventListener('input', () => { S[k] = +i.value; draw(); });
    inp[k] = { b, i, f }; box.append(el('label', {}, el('span', {}, l, b), i));
  });
  const sync = () => Object.keys(inp).forEach((k) => { inp[k].i.value = S[k]; });
  const kpi = el('div', { class: 'w-lga-k' }), pic = el('div', { class: 'w-lga-svg' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Pick a market, then a ship size, then move the sliders. Illustrative costs; capacity is effective TEU per direction; handling is $250 per loaded TEU.' }),
    preset, el('div', { style: { height: '8px' } }), shipSeg, box, kpi, pic), cap);

  function draw() {
    const r = calc(S);
    Object.keys(inp).forEach((k) => { inp[k].b.textContent = inp[k].f(S[k]); });
    [...preset.children].forEach((b, i) => { const on = Object.keys(S).every((k) => PRE[i][1][k] === S[k]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [...shipSeg.children].forEach((b) => { const on = b.dataset.id === S.ship; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const loaded = r.hh + r.bh, ships = Math.ceil(S.days / 7), beTxt = r.be == null || r.be > 100 ? 'not possible' : r.be <= 0 ? 'any level' : r.be.toFixed(1) + '%';
    kpi.innerHTML = '';
    [[mil(r.revenue), 'revenue'], [mil(r.fixed), 'voyage cost (fixed)'], [mil(r.handling), 'handling (per box)'], [mil(r.margin), 'margin', r.margin >= 0 ? 'good' : 'bad'], [beTxt, 'breakeven headhaul fill'],
      [usd(r.fixed / (2 * r.cap)), 'cost per offered slot'], [loaded ? usd(r.fixed / loaded) : 'n/a', 'voyage cost per loaded TEU'], [String(ships), 'ships for a weekly service']]
      .forEach(([v, l, c]) => kpi.append(el('div', { class: c }, el('b', { text: v }), l)));

    // margin line over headhaul utilisation 40..100
    const w = 420, h = 210, L = 58, R = 12, T = 16, B = 34, x = (u) => L + (u - 40) / 60 * (w - L - R);
    const m0 = calc(S, 40).margin, m1 = calc(S, 100).margin, lo = Math.min(m0, m1, 0), hi = Math.max(m0, m1, 0), pad = (hi - lo) * 0.08 || 1;
    const y = (v) => T + (hi + pad - v) / (hi - lo + 2 * pad) * (h - T - B);
    const g = svg('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': `Margin by headhaul utilisation. Now ${mil(r.margin)} at ${S.hh} percent.` });
    g.append(svg('line', { x1: L, x2: w - R, y1: y(0), y2: y(0), stroke: 'var(--text-3)', 'stroke-dasharray': '4 3' }),
      svg('text', { x: L - 6, y: y(0) + 4, 'text-anchor': 'end', text: '$0' }),
      svg('line', { x1: x(40), y1: y(m0), x2: x(100), y2: y(m1), stroke: 'var(--accent)', 'stroke-width': 2.5 }));
    [40, 60, 80, 100].forEach((u) => g.append(svg('text', { x: x(u), y: h - 18, 'text-anchor': u === 100 ? 'end' : u === 40 ? 'start' : 'middle', text: u + '%' })));
    g.append(svg('text', { x: (L + w - R) / 2, y: h - 4, 'text-anchor': 'middle', text: 'headhaul fill' }));
    [m0, m1].forEach((v) => { if (Math.abs(y(v) - y(0)) > 14) g.append(svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', text: mil(v).replace('$', '') })); });
    if (r.be != null && r.be >= 40 && r.be <= 100) g.append(svg('line', { x1: x(r.be), x2: x(r.be), y1: y(0) - 10, y2: y(0) + 10, stroke: 'var(--accent-2)', 'stroke-width': 3 }),
      svg('text', { x: x(r.be) + (r.be > 72 ? -7 : 7), y: y(0) + (r.be > 72 ? -14 : 22), 'text-anchor': r.be > 72 ? 'end' : 'start', class: 'v', text: 'breakeven ' + r.be.toFixed(1) + '%' }));
    g.append(svg('circle', { cx: x(S.hh), cy: y(r.margin), r: 6, fill: r.margin >= 0 ? 'var(--ok)' : 'var(--err)', stroke: 'var(--surface)', 'stroke-width': 2 }));
    pic.innerHTML = ''; pic.append(g);

    let t = `The voyage costs ${mil(r.fixed)} before a single box is lifted: ship ${mil(r.shipCost)}, bunker ${mil(r.bunker)}, ports and canal ${mil(r.port)}. `;
    t += r.bhContr >= 0 ? `The way back brings ${mil(r.bhContr)} towards it. ` : `The way back loses money on every box, because the rate is below the handling cost. `;
    if (r.be == null) t += 'The headhaul rate is below the handling cost, so no fill level can pay for the ship.';
    else if (r.be > 100) t += `Even a completely full headhaul cannot break even: it would need ${r.be.toFixed(0)}%. The carrier will cancel sailings, slow down or raise prices.`;
    else t += `Each headhaul TEU adds ${usd(S.rh - HANDLING)}, so breakeven is at ${Math.max(0, r.be).toFixed(1)}% and one more point of fill is worth ${usd(r.cap / 100 * (S.rh - HANDLING))}. ` + (r.margin >= 0 ? (S.hh - r.be < 5 ? 'The voyage is in profit, but only just.' : 'The voyage is well in profit.') : 'The voyage loses money.');
    if (S.days > 70) t += ` At ${S.days} days a weekly service needs ${ships} ships instead of 10, so the detour also takes ships off the market.`;
    else if (S.ship === 'big' && loaded < 24000) t += ' The big ship is cheap per offered slot, but only the filled slots count.';
    cap.firstChild.textContent = t;
  }
  sync(); draw();
});
