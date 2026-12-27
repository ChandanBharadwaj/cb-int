/* Beginner intro: Suez vs Cape. Speed slider -> transit days and ships needed for a weekly service (illustrative distances). */
IA.widget('co-maersk-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-cmki-style')) document.head.append(el('style', { id: 'w-cmki-style', html: `
.w-cmki-r { display: grid; grid-template-columns: minmax(0, 120px) 1fr 64px; gap: 8px; align-items: center; font-size: 12.5px; margin: 6px 0; }
.w-cmki-r input { width: 100%; min-width: 0; }
.w-cmki-r output { font-family: var(--mono); font-weight: 700; text-align: right; }
.w-cmki-o { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-top: 8px; }
.w-cmki-o div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 9px; background: var(--surface-2); }
.w-cmki-o small { display: block; font-size: 11px; color: var(--text-3); }
.w-cmki-o b { font-family: var(--mono); font-size: 15px; }
` }));
  const DIST = { Suez: 11000, Cape: 14500 };   // illustrative one-way Asia - North Europe distances, nautical miles
  const PORT_DAYS = 14;
  let route = 'Cape';
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Route' });
  Object.keys(DIST).forEach((k) => { const b = el('button', { text: 'Via ' + k }); b.addEventListener('click', () => { route = k; draw(); }); seg.append(b); });
  const speed = el('input', { type: 'range', min: '12', max: '22', step: '1', value: '16', 'aria-label': 'Sailing speed in knots' });
  const so = el('output');
  speed.addEventListener('input', draw);
  const o = el('div', { class: 'w-cmki-o' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const calc = (r, kn) => { const oneWay = DIST[r] / (kn * 24); return { oneWay, ships: Math.ceil((2 * oneWay + PORT_DAYS) / 7) }; };
  function draw() {
    [...seg.children].forEach((b) => b.classList.toggle('on', b.textContent === 'Via ' + route));
    const kn = +speed.value; so.textContent = kn + ' kn';
    const c = calc(route, kn), s = calc('Suez', kn), k = calc('Cape', kn);
    o.innerHTML = '';
    [['One-way distance', DIST[route].toLocaleString('en') + ' nm'], ['Sea days one way', c.oneWay.toFixed(1)], ['Ships for a weekly service', String(c.ships)]].forEach(([a, v]) => o.append(el('div', {}, el('small', { text: a }), el('b', { text: v }))));
    cap.firstChild.textContent = `At ${kn} knots the Cape route takes ${(+k.oneWay.toFixed(1) - +s.oneWay.toFixed(1)).toFixed(1)} more days each way and a weekly service needs ${k.ships} ships instead of ${s.ships}. Sailing faster buys the days back but burns far more fuel. This is why the Red Sea diversion absorbed capacity and lifted freight rates, and why a return to Suez does the opposite.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a route and move the speed slider. Distances are illustrative round numbers; the round trip includes 14 port days.' }), seg,
    el('label', { class: 'w-cmki-r' }, el('span', { text: 'Sailing speed' }), speed, so), o, cap);
  draw();
});
