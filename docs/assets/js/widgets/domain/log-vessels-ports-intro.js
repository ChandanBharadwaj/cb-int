/* Beginner intro: speed slider -> round trip days -> number of ships for a weekly service and fuel per round trip. */
IA.widget('log-vessels-ports-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-lvpi-style')) document.head.append(el('style', { id: 'w-lvpi-style', html: `
.w-lvpi-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 8px; margin: 10px 0; }
.w-lvpi-k div { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 7px 9px; font-size: 12px; color: var(--text-3); text-align: center; }
.w-lvpi-k b { display: block; font-family: var(--mono); font-size: 18px; color: var(--text); }
.w-lvpi-svg { display: block; width: 100%; max-width: 420px; height: auto; margin: 0 auto; }
` }));
  const MILES = 20640, PORT = 222;
  const rng = el('input', { type: 'range', min: '13', max: '21', step: '1', value: '16', 'aria-label': 'Sailing speed in knots' }), rv = el('b');
  const k = el('div', { class: 'w-lvpi-k' }), pic = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const calc = (v) => { const sea = MILES / v, days = (sea + PORT) / 24, n = Math.ceil(days / 7 - 1e-9); return { days, n, fuel: sea / 24 * 100 * (v / 16) ** 3, spare: n * 7 - days }; };
  function draw() {
    const v = +rng.value, c = calc(v), base = calc(16);
    rv.textContent = v + ' knots';
    k.innerHTML = '';
    [[c.days.toFixed(1), 'days per round trip'], [c.n, 'ships for one sailing a week'], [Math.round(c.fuel).toLocaleString('en-US') + ' t', 'main-engine fuel per round trip'], [c.spare.toFixed(1), 'spare days in the loop']].forEach(([a, b]) => k.append(el('div', {}, el('b', { text: String(a) }), b)));
    const s = svg('svg', { viewBox: '0 0 420 190', class: 'w-lvpi-svg', role: 'img', 'aria-label': `${c.n} ships spread evenly over the loop, seven days apart` });
    s.append(svg('ellipse', { cx: 210, cy: 95, rx: 165, ry: 66, fill: 'none', stroke: 'var(--border)', 'stroke-width': 10 }));
    for (let i = 0; i < c.n; i++) {
      const a = 2 * Math.PI * i / c.n - Math.PI / 2, x = 210 + 165 * Math.cos(a), y = 95 + 66 * Math.sin(a);
      s.append(svg('circle', { cx: x, cy: y, r: 13, fill: 'var(--accent)' }));
      const t = svg('text', { x, y: y + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--on-accent)' }); t.textContent = i + 1; s.append(t);
    }
    const t = svg('text', { x: 210, y: 100, 'text-anchor': 'middle', 'font-size': 14, fill: 'var(--text)' }); t.textContent = `${c.n} ships, 7 days apart`; s.append(t);
    pic.innerHTML = ''; pic.append(s);
    const df = Math.round(100 * (c.fuel / base.fuel - 1));
    cap.firstChild.textContent = `${MILES.toLocaleString('en-US')} miles at ${v} knots plus ${PORT} hours in port and buffer make ${c.days.toFixed(1)} days. ÷ 7 = ${(c.days / 7).toFixed(2)}, rounded up: ${c.n} ships. ` +
      (v === 16 ? 'Here the loop fits nine weeks exactly, so the timetable has only its planned buffer.' : `Fuel per trip is ${Math.abs(df)}% ${df > 0 ? 'higher' : 'lower'} than at 16 knots` + (c.n !== base.n ? `, and the service needs ${Math.abs(c.n - base.n)} ship${Math.abs(c.n - base.n) > 1 ? 's' : ''} ${c.n > base.n ? 'more' : 'fewer'}.` : ', with the same number of ships; the difference is spare time.'));
  }
  rng.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Move the speed. The same port must see a ship every seven days, so the number of ships has to change. Fuel uses the cubic rule of thumb (100 tonnes a day at 16 knots, illustrative).' }),
    el('div', { class: 'w-controls' }, el('label', {}, 'Speed ', rng, rv)), pic, k, cap);
  draw();
});
