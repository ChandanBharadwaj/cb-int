/* Beginner intro: chargeable weight - the same cartons by air, by courier and as shared ocean freight. */
IA.widget('log-inland-customs-warehouse-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-licwi-style')) document.head.append(el('style', { id: 'w-licwi-style', html: `
.w-licwi-c { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px 14px; margin-bottom: 10px; }
.w-licwi-c label { font-size: 12.5px; color: var(--text-2); } .w-licwi-c b { font-family: var(--mono); color: var(--text); }
.w-licwi-r { display: grid; grid-template-columns: 118px 1fr 84px; gap: 4px 9px; align-items: center; font-size: 13px; margin: 6px 0; }
.w-licwi-r .tiny { display: block; }
.w-licwi-b { position: relative; height: 24px; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-2); overflow: hidden; }
.w-licwi-b i { position: absolute; left: 0; height: 50%; } .w-licwi-b .k { top: 0; background: var(--text-3); } .w-licwi-b .v { bottom: 0; background: var(--accent); }
.w-licwi-r .n { font-family: var(--mono); text-align: right; }
` }));
  const V = { l: 60, w: 50, h: 40, kg: 15, n: 10 };
  const out = {}, ctl = el('div', { class: 'w-licwi-c' });
  [['l', 'Length', 20, 120, 5, 'cm'], ['w', 'Width', 20, 100, 5, 'cm'], ['h', 'Height', 10, 100, 5, 'cm'], ['kg', 'Weight each', 1, 60, 1, 'kg'], ['n', 'Cartons', 1, 50, 1, '']].forEach(([id, t, min, max, step, u]) => {
    const r = el('input', { type: 'range', min, max, step, value: V[id], 'aria-label': t }), b = el('b');
    out[id] = () => { b.textContent = V[id] + (u ? ' ' + u : ''); };
    r.addEventListener('input', () => { V[id] = +r.value; draw(); });
    ctl.append(el('label', {}, t + ' ', b, r));
  });
  const rows = el('div'), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const num = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  function draw() {
    Object.values(out).forEach((f) => f());
    const kg = V.kg * V.n, m3 = V.l * V.w * V.h * V.n / 1e6;
    const R = [['Air freight', '÷ 6,000', kg, m3 * 1e6 / 6000, 'kg', 0], ['Courier', '÷ 5,000 (varies)', kg, m3 * 1e6 / 5000, 'kg', 0], ['Shared container', 'm³ or tonne', kg / 1000, m3, 'W/M', 2]];
    rows.innerHTML = '';
    R.forEach(([n, sub, a, b, u, d]) => {
      const m = Math.max(a, b);
      rows.append(el('div', { class: 'w-licwi-r' }, el('div', {}, el('b', { text: n }), el('span', { class: 'tiny', text: sub })),
        el('div', { class: 'w-licwi-b', role: 'img', 'aria-label': `by weight ${num(a, d)}, by volume ${num(b, d)}` }, el('i', { class: 'k', style: { width: 100 * a / m + '%' } }), el('i', { class: 'v', style: { width: 100 * b / m + '%' } })), el('span', { class: 'n', text: num(m, d) + ' ' + u })));
    });
    const dens = kg / m3, airVol = dens < 1e6 / 6000 - 1e-9;
    cap.firstChild.textContent = `${V.n} carton${V.n > 1 ? 's' : ''}: ${num(kg)} kg and ${num(m3, 2)} m³, so ${num(dens)} kg per m³. ` +
      (airVol ? 'By air you pay for the space, because the cargo is lighter than about 167 kg per m³. ' : 'By air you pay for the real weight, because the cargo is denser than about 167 kg per m³. ') +
      (dens < 1000 ? 'In a shared container the volume counts, as for nearly all goods lighter than water.' : 'In a shared container even the weight counts, since it is above one tonne per m³.');
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Change size, weight and number of the cartons. Grey bar: real weight. Coloured bar: volume turned into weight. The longer one is charged.' }), ctl, rows, cap);
  draw();
});
