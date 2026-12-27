/* YRT vs coinsurance: reinsurer cash flow per policy year, and the surplus after reserves. */
IA.widget('re-life-health', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-relh-style')) document.head.append(el('style', { id: 'w-relh-style', html: `
.w-relh-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 18px; margin: 12px 0; }
.w-relh-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-relh-sl label b { color: var(--text); font-family: var(--mono); }
.w-relh-hit { cursor: pointer; }
.w-relh-lg { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12.5px; color: var(--text-2); margin: 6px 0; }
.w-relh-lg i { display: inline-block; width: 18px; height: 0; border-top: 3px solid var(--accent); vertical-align: middle; margin-right: 5px; }
.w-relh-lg i.y { border-top: 3px dashed var(--accent-2); }
.w-relh-lg i.b { height: 10px; width: 10px; border: 0; background: var(--text-3); opacity: .6; }
.w-relh-tb { display: grid; grid-template-columns: 1fr auto; gap: 3px 12px; font-size: 13px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 10px 12px; margin: 8px 0 10px; }
.w-relh-tb span:nth-child(2n+3) { font-family: var(--mono); text-align: right; }
.w-relh-tb .h { grid-column: 1 / -1; font-weight: 600; text-align: left; }
.w-relh-tb .s { border-top: 1px solid var(--border); padding-top: 3px; font-weight: 600; }
` }));
  const N = 20, SA = 0.5, I = 0.03;                                   // amounts in millions
  const q = Array.from({ length: N }, (_, t) => 0.0018 * Math.pow(1.1, t));
  // level net premium, gross premium and net premium reserve per policy
  let v = 1, p = 1, A = 0, ann = 0;
  for (let t = 0; t < N; t++) { ann += p * v; A += p * q[t] * v / (1 + I); p *= 1 - q[t]; v /= 1 + I; }
  const NET = SA * A / ann, GROSS = NET * 1.35, V = [0];
  for (let t = 0; t < N; t++) V.push(t === N - 1 ? 0 : ((V[t] + NET) * (1 + I) - q[t] * SA) / (1 - q[t]));
  const S = { mode: 'co', share: 50, lapse: 8, ae: 100, y: 1 };
  const f = (x) => (Math.abs(x) < 0.005 ? '0.00' : (x < 0 ? '−' : '') + Math.abs(x).toFixed(2)) + 'm';

  function run(mode) {
    let l = 1000, bal = 0; const out = [];
    for (let t = 0; t < N; t++) {
      const d = l * q[t] * S.ae / 100, s = S.share / 100, risk = mode === 'co' ? SA : SA - V[t + 1];
      const prem = mode === 'co' ? s * l * GROSS : s * l * q[t] * 1.12 * risk;
      const allow = mode === 'co' ? prem * (t ? 0.10 : 1.5) : 0, claims = s * d * risk;
      bal = (bal + prem - allow) * (1 + I) - claims;
      l = (l - d) * (1 - (t ? 0.05 : S.lapse / 100));
      const res = mode === 'co' && t < N - 1 ? s * l * V[t + 1] : 0;
      out.push({ prem, allow, claims, cf: prem - allow - claims, left: l, bal, res, sur: bal - res });
    }
    return out;
  }
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Contract form' });
  [['co', 'Coinsurance'], ['yrt', 'Yearly renewable term']].forEach(([k, n]) => {
    const b = el('button', { text: n, class: k === S.mode ? 'on' : '' });
    b.addEventListener('click', () => { S.mode = k; [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); render(); });
    seg.append(b);
  });
  const sl = el('div', { class: 'w-relh-sl' });
  [['share', 'Share reinsured', 10, 90, 10], ['lapse', 'Policies lapsing after year 1', 0, 60, 4], ['ae', 'Actual ÷ expected deaths', 60, 160, 10], ['y', 'Policy year to inspect', 1, 20, 1]].forEach(([k, label, min, max, step]) => {
    const u = k === 'y' ? '' : '%', out = el('b', { text: S[k] + u });
    const inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; out.textContent = S[k] + u; render(); });
    sl.append(el('label', {}, label + ' ', out, inp));
    if (k === 'y') { S.inp = inp; S.out = out; }
  });
  const chart = el('div'), tb = el('div', { class: 'w-relh-tb' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const lg = el('div', { class: 'w-relh-lg', html: '<span><i class="b"></i>cash flow of the year, selected form</span><span><i></i>coinsurance: money left after reserves</span><span><i class="y"></i>YRT: money left</span>' });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Pick a form, drag the sliders, click a year' }), seg, sl, lg, chart, tb, cap));

  function render() {
    const co = run('co'), yr = run('yrt'), R = S.mode === 'co' ? co : yr, W = Math.min(640, Math.max(340, root.clientWidth || 640)), H = 250, L = 46, B = 24, T = 10;
    const all = [...R.map((r) => r.cf), ...co.map((r) => r.sur), ...yr.map((r) => r.sur), 0];
    const hi = Math.max(...all) * 1.08 + 0.05, lo = Math.min(...all) * 1.08 - 0.05;
    const x = (t) => L + (t + 0.5) * (W - L - 6) / N, y = (z) => T + (hi - z) / (hi - lo) * (H - T - B), bw = (W - L - 6) / N * 0.62;
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Reinsurer cash flow per policy year' });
    const step = [0.5, 1, 2, 5, 10].find((s) => (hi - lo) / s <= 7) || 20;
    for (let z = Math.ceil(lo / step) * step; z <= hi; z += step) {
      g.append(svg('line', { x1: L, x2: W - 6, y1: y(z), y2: y(z), stroke: 'var(--border)', 'stroke-width': Math.abs(z) < 1e-9 ? 2 : 1 }));
      const tx = svg('text', { x: L - 6, y: y(z) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--text-3)' }); tx.textContent = (Math.round(z * 10) / 10) + 'm'; g.append(tx);
    }
    R.forEach((r, t) => {
      const on = t + 1 === S.y;
      g.append(svg('rect', { x: x(t) - bw / 2, width: bw, y: Math.min(y(0), y(r.cf)), height: Math.max(1, Math.abs(y(r.cf) - y(0))), rx: 2, fill: r.cf < 0 ? 'var(--err)' : 'var(--ok)', opacity: on ? 1 : 0.45 }));
      if (t % (W < 480 ? 4 : 2) === 0) { const tx = svg('text', { x: x(t), y: H - 7, 'text-anchor': 'middle', 'font-size': 12, fill: on ? 'var(--accent)' : 'var(--text-3)' }); tx.textContent = t + 1; g.append(tx); }
    });
    const line = (D, c, dash) => g.append(svg('polyline', { points: D.map((r, t) => x(t) + ',' + y(r.sur)).join(' '), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': dash }));
    line(co, 'var(--accent)', '0'); line(yr, 'var(--accent-2)', '6 4');
    R.forEach((r, t) => {
      const hit = svg('rect', { x: x(t) - (W - L) / N / 2, width: (W - L) / N, y: 0, height: H, fill: 'transparent', class: 'w-relh-hit' });
      hit.addEventListener('click', () => { S.y = t + 1; S.inp.value = S.y; S.out.textContent = S.y; render(); });
      g.append(hit);
    });
    chart.innerHTML = ''; chart.append(g);
    const r = R[S.y - 1]; tb.innerHTML = '';
    const row = (a, b, c) => tb.append(el('span', { class: c || '', text: a }), el('span', { class: c || '', text: b }));
    tb.append(el('span', { class: 'h', text: `Reinsurer, policy year ${S.y} (${S.mode === 'co' ? 'coinsurance' : 'YRT'})` }));
    row(S.mode === 'co' ? 'Share of customers’ premium' : 'YRT premium on net amount at risk', f(r.prem));
    row(S.mode === 'co' ? `Allowance to cedent (${S.y === 1 ? '150' : '10'}% of premium)` : 'Allowance to cedent', f(-r.allow));
    row('Death claims', f(-r.claims)); row('Cash flow of the year', f(r.cf), 's');
    row('Account so far, with 3% interest', f(r.bal)); row('Must be held as reserve', f(r.res)); row('Left after reserve', f(r.sur), 's');
    const be = co.findIndex((z) => z.sur >= 0), end = co[N - 1].sur, yend = yr[N - 1].sur;
    cap.firstChild.textContent = (S.mode === 'co'
      ? `Year 1 costs ${f(-co[0].cf)} because the reinsurer pays 150% of the first premium as allowance. ` + (be < 0 ? 'It never earns that back within 20 years. ' : `It has earned it back, after reserves, in year ${be + 1}. `) + 'Move the lapse slider: every policy that leaves early takes its future premiums with it.'
      : `No selling cost, no large reserve: each year stands alone. The premium is 112% of the assumed deaths, so the result depends almost only on how many people die. Lapses shrink the business but do not create a loss.`)
      + ` After 20 years: coinsurance ${f(end)}, YRT ${f(yend)}.`;
  }
  render();
});
