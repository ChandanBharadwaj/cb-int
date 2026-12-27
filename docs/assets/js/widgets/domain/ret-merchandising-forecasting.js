/* Two tabs: a newsvendor simulator (normal demand, expected profit curve) and a scarce-launch allocation with a held-back reserve. */
IA.widget('ret-merchandising-forecasting', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-rmf-style')) document.head.append(el('style', { id: 'w-rmf-style', html: `
.w-rmf-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px 14px; margin: 10px 0; }
.w-rmf-ctl label { font-size: 12.5px; color: var(--text-3); display: block; }
.w-rmf-ctl b { font-family: var(--mono); color: var(--text); }
.w-rmf-ctl input { width: 100%; }
.w-rmf-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin-top: 10px; }
.w-rmf-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rmf-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
.w-rmf-k div.best { border-color: var(--ok); } .w-rmf-k div.best b { color: var(--ok); }
.w-rmf-st { display: grid; gap: 7px; margin: 10px 0; }
.w-rmf-s { display: grid; grid-template-columns: 84px 1fr; gap: 8px; align-items: center; font-size: 11.5px; color: var(--text-3); }
.w-rmf-s b { display: block; font-size: 12.5px; color: var(--text); }
.w-rmf-b { position: relative; height: 24px; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-2); overflow: hidden; }
.w-rmf-b div { position: absolute; top: 0; bottom: 0; font-family: var(--mono); font-size: 10.5px; display: flex; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; }
.w-rmf-b .sold { background: var(--ok); color: var(--on-accent); } .w-rmf-b .extra { background: var(--k-ml); color: var(--on-accent); }
.w-rmf-b .over { background: var(--warn); color: var(--on-accent); } .w-rmf-b .lost { background: transparent; color: var(--err); border: 1px dashed var(--err); border-radius: 0 6px 6px 0; }
.w-rmf-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-3); }
.w-rmf-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
` }));
  const f = (x) => Math.round(x).toLocaleString('en-US');
  const stage = el('div', { class: 'w-stage' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const tabs = el('div', { class: 'seg', role: 'group', 'aria-label': 'Choose the decision' }), body = el('div');
  const say = (t) => { cap.firstChild.textContent = t; };
  const TAB = [['1 · How many to buy', buyView], ['2 · Where to send them', sendView]];
  TAB.forEach(([t, fn], i) => tabs.append(el('button', { text: t, onclick: () => show(i) })));
  function show(i) { [...tabs.children].forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-pressed', String(i === j)); }); body.innerHTML = ''; TAB[i][1](); }
  function slider(box, label, o, get, set) {
    const v = el('b'), i = el('input', { type: 'range', min: o[0], max: o[1], step: o[2], value: get(), 'aria-label': label });
    const s = { sync() { v.textContent = (o[3] || String)(get()); i.value = get(); } };
    i.addEventListener('input', () => set(+i.value)); box.append(el('label', {}, label + ' ', v, i)); return s;
  }
  const kpis = (box, rows) => { box.innerHTML = ''; rows.forEach(([v, l, c]) => box.append(el('div', { class: c || '' }, el('b', { text: v }), l))); };

  /* ---------- tab 1: newsvendor ---------- */
  const V = { price: 40, cost: 19, salv: 10, sd: 200, q: 900 }, MU = 1000;
  const phi = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  function Phi(z) {                                                // Abramowitz & Stegun 26.2.17, error below 1e-7
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const p = phi(z) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z >= 0 ? 1 - p : p;
  }
  function inv(p) { let a = -5, b = 5; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; }
  function profit(q) {
    const z = (q - MU) / V.sd, short = V.sd * (phi(z) - z * (1 - Phi(z))), sold = MU - short;
    return { sold, short, over: q - sold, p: sold * V.price + (q - sold) * V.salv - q * V.cost };
  }
  function buyView() {
    const ctl = el('div', { class: 'w-rmf-ctl' }), k = el('div', { class: 'w-rmf-k' }), pic = el('div');
    const S = [
      slider(ctl, 'Selling price', [25, 60, 1], () => V.price, (x) => { V.price = x; draw(); }),
      slider(ctl, 'Unit cost', [12, 24, 1], () => V.cost, (x) => { V.cost = x; draw(); }),
      slider(ctl, 'Leftover worth', [0, 11, 1], () => V.salv, (x) => { V.salv = x; draw(); }),
      slider(ctl, 'Uncertainty (std dev)', [50, 300, 10], () => V.sd, (x) => { V.sd = x; draw(); }),
      slider(ctl, 'Your order', [400, 1700, 10], () => V.q, (x) => { V.q = x; draw(); })
    ];
    body.append(el('div', { class: 'tiny', style: { margin: '8px 0' }, text: 'Average demand is 1,000. Move the sliders, then try to bring your order to the top of the curve.' }), ctl, pic, k);
    function draw() {
      S.forEach((s) => s.sync());
      const cu = V.price - V.cost, co = V.cost - V.salv, r = cu / (cu + co), best = MU + V.sd * inv(r), B = profit(best), Y = profit(V.q);
      const X0 = 400, X1 = 1700, W = window.innerWidth < 560 ? 360 : 640, H = 210, L = 12, R = 12, T = 26, Bm = 26, pts = [];
      for (let q = X0; q <= X1; q += 20) pts.push([q, profit(q).p]);
      const lo = Math.min(...pts.map((p) => p[1])), hi = B.p, x = (q) => L + (W - L - R) * (q - X0) / (X1 - X0), y = (p) => T + (H - T - Bm) * (1 - (p - lo) / (hi - lo || 1));
      const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Expected profit by order size. Best order ${f(best)}, your order ${f(V.q)}` });
      const txt = (tx, ty, t, c, a) => { const e = svg('text', { x: tx, y: ty, fill: c, 'font-size': 13, 'text-anchor': a || 'middle' }); e.textContent = t; return e; };
      // demand density as a soft background
      const dens = []; for (let q = X0; q <= X1; q += 20) dens.push(`${x(q)},${H - Bm - 70 * phi((q - MU) / V.sd) / phi(0)}`);
      s.append(svg('polygon', { points: `${x(X0)},${H - Bm} ${dens.join(' ')} ${x(X1)},${H - Bm}`, fill: 'var(--accent-soft)' }));
      s.append(svg('line', { x1: L, x2: W - R, y1: H - Bm, y2: H - Bm, stroke: 'var(--border)' }));
      s.append(svg('polyline', { points: pts.map((p) => x(p[0]) + ',' + y(p[1])).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.append(svg('line', { x1: x(best), x2: x(best), y1: y(B.p), y2: H - Bm, stroke: 'var(--ok)', 'stroke-dasharray': '4 4', 'stroke-width': 1.5 }));
      s.append(svg('circle', { cx: x(best), cy: y(B.p), r: 5, fill: 'var(--ok)' }), txt(ctx.clamp(x(best), 60, W - 60), T - 10, 'best ' + f(best), 'var(--ok)'));
      s.append(svg('circle', { cx: x(V.q), cy: y(Y.p), r: 7, fill: 'var(--surface)', stroke: 'var(--text)', 'stroke-width': 3 }));
      (W < 500 ? [400, 1000, 1600] : [400, 700, 1000, 1300, 1600]).forEach((q) => s.append(txt(x(q), H - 8, f(q), 'var(--text-3)', q === 400 ? 'start' : 'middle')));
      pic.innerHTML = ''; pic.append(s, el('div', { class: 'tiny', text: 'Line: expected profit by order size. Shaded: how likely each demand is. Ring: your order.' }));
      kpis(k, [[(100 * r).toFixed(0) + '%', 'critical ratio'], [f(best), 'best order', 'best'], [f(Y.p), 'expected profit, yours'], [f(B.p - Y.p), 'left on the table'], [f(Y.short), 'expected units short'], [f(Y.over), 'expected leftovers']]);
      const near = B.p - Y.p < B.p * 0.005;
      say(`One unit short costs ${cu} (price ${V.price} − cost ${V.cost}); one left over costs ${co} (cost ${V.cost} − ${V.salv}). So cover demand with probability ${cu} ÷ ${cu + co} = ${(100 * r).toFixed(0)}%, which means ${f(best)} units, ${best > MU + 1 ? 'above' : best < MU - 1 ? 'below' : 'equal to'} the average of 1,000. `
        + (near ? 'Your order is as good as the best: the curve is flat near its top, so small errors cost little.'
          : V.q < best ? `Your ${f(V.q)} is too careful: about ${f(Y.short)} buyers on average would find an empty shelf.` : `Your ${f(V.q)} is too bold: about ${f(Y.over)} units on average would be left for clearance.`));
    }
    draw();
  }

  /* ---------- tab 2: launch allocation ---------- */
  // store, share of last year's sales, launch forecast, what really happens
  const ST = [['City centre', 300, 420, 610], ['Mall', 260, 300, 330], ['Airport', 90, 180, 90], ['Suburb', 240, 160, 200], ['Small town', 110, 140, 70]];
  const M = { rule: 1, hold: 0, supply: 900 };
  const RULES = [['equal split', () => 1], ['by launch forecast', (s) => s[2]], ['by last year’s sales', (s) => s[1]]];
  function spread(total, w) {                                      // whole units, largest remainder
    const sum = w.reduce((a, b) => a + b, 0), raw = w.map((v) => (sum ? total * v / sum : 0)), out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0 && sum) { out[i]++; left--; } });
    return out;
  }
  function run(rule, hold) {
    const reserve = Math.round(M.supply * hold / 100), wave = spread(M.supply - reserve, ST.map(RULES[rule][1]));
    const sold1 = wave.map((v, i) => Math.min(v, ST[i][3])), unmet = wave.map((v, i) => Math.max(0, ST[i][3] - v));
    const need = unmet.reduce((a, b) => a + b, 0), extra = spread(Math.min(reserve, need), unmet);
    return { reserve, wave, sold1, extra, sold: sold1.reduce((a, b) => a + b, 0) + extra.reduce((a, b) => a + b, 0) };
  }
  function sendView() {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Allocation rule' }), ctl = el('div', { class: 'w-rmf-ctl' }), list = el('div', { class: 'w-rmf-st' }), k = el('div', { class: 'w-rmf-k' }), leg = el('div', { class: 'w-rmf-leg' });
    RULES.forEach((r, i) => seg.append(el('button', { text: r[0], onclick: () => { M.rule = i; draw(); } })));
    const S = [slider(ctl, 'Phones available', [500, 1300, 50], () => M.supply, (x) => { M.supply = x; draw(); }), slider(ctl, 'Held back at the warehouse', [0, 50, 5, (x) => x + '%'], () => M.hold, (x) => { M.hold = x; draw(); })];
    [['var(--ok)', 'sold from the first wave'], ['var(--k-ml)', 'sold from the reserve'], ['var(--warn)', 'unsold in the store'], ['var(--err)', 'demand not served']].forEach(([c, t]) => leg.append(el('span', {}, el('i', { style: { background: c } }), t)));
    body.append(el('div', { class: 'tiny', style: { margin: '8px 0' }, text: 'Five stores want 1,300 phones in the first week. Choose the rule for the first wave, then raise the held-back share.' }), seg, ctl, leg, list, k);
    function draw() {
      S.forEach((s) => s.sync());
      [...seg.children].forEach((b, i) => { b.classList.toggle('on', i === M.rule); b.setAttribute('aria-pressed', String(i === M.rule)); });
      const r = run(M.rule, M.hold), none = run(M.rule, 0), dem = ST.reduce((s, x) => s + x[3], 0);
      const max = Math.max(...ST.map((x, i) => Math.max(x[3], r.wave[i])));
      list.innerHTML = ''; let over = 0; const where = [];
      ST.forEach((x, i) => {
        const bar = el('div', { class: 'w-rmf-b', role: 'img', 'aria-label': `${x[0]}: received ${r.wave[i]}, demand ${x[3]}` }); let at = 0;
        const ov = r.wave[i] - r.sold1[i], lost = x[3] - r.sold1[i] - r.extra[i]; over += ov; if (ov > 0) where.push(x[0].toLowerCase());
        [['sold', r.sold1[i]], ['extra', r.extra[i]], ['over', ov], ['lost', lost]].forEach(([c, v]) => { if (v > 0) { bar.append(el('div', { class: c, style: { left: 100 * at / max + '%', width: 100 * v / max + '%' }, text: String(v) })); at += v; } });
        list.append(el('div', { class: 'w-rmf-s' }, el('span', {}, el('b', { text: x[0] }), `forecast ${x[2]}`), bar));
      });
      const idle = M.supply - r.sold - over;
      kpis(k, [[f(r.sold), 'sold in week one', 'best'], [Math.round(100 * r.sold / M.supply) + '%', 'sell-through'], [f(over), 'stuck in wrong stores'], [f(dem - r.sold), 'demand not served']]);
      const gain = r.sold - none.sold;
      say((M.hold === 0 ? 'Everything ships on day one, so every forecast error is final. ' : `${f(r.reserve)} phones waited two days, then went where demand was really unmet. ` + (gain > 0 ? `That sells ${f(gain)} more than shipping everything at once. ` : gain < 0 ? `But it sells ${f(-gain)} fewer than shipping everything at once. ` : 'It makes no difference here. '))
        + (over > 0 ? `${f(over)} phones sit where nobody wants them (${where.join(', ')}). ` : 'No store has too many. ')
        + (idle > 0 ? `${f(idle)} are still in the warehouse. ` : '')
        + 'The model assumes that the reserve arrives in time and that customers wait. The longer the transport takes, the less a reserve is worth.');
    }
    draw();
  }
  stage.append(tabs, body); root.append(stage, cap); show(0);
});
