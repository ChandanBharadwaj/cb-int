/* Price-yield curve with the duration tangent and the convexity gap at a chosen shock. */
IA.widget('am-fixed-income', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-amf-style')) document.head.append(el('style', { id: 'w-amf-style', html: `
.w-amf-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 8px; }
.w-amf-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-amf-ctl label b { color: var(--text); font-family: var(--mono); }
.w-amf-ctl input { width: 100%; }
.w-amf-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
.w-amf-tb td, .w-amf-tb th { padding: 5px 4px; border-bottom: 1px solid var(--border); text-align: right; font-family: var(--mono); }
.w-amf-tb th { font-family: inherit; font-size: 11.5px; color: var(--text-3); font-weight: 600; }
.w-amf-tb td:first-child, .w-amf-tb th:first-child { text-align: left; font-family: inherit; }
.w-amf-tb tr.x td { color: var(--accent); font-weight: 700; }
.w-amf-tb td.e { color: var(--err); }
.w-amf-k { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; margin: 6px 0; color: var(--text-3); }
.w-amf-k b { font-family: var(--mono); color: var(--text); }
` }));
  const S = { c: 5, n: 30, y: 6, d: 300 };
  const price = (c, y, n) => { const v = 1 + y / 200, N = n * 2; let p = 0; for (let k = 1; k <= N; k++) p += c / 2 / Math.pow(v, k); return p + 100 / Math.pow(v, N); };
  const risk = () => { const v = 1 + S.y / 200, N = S.n * 2, P = price(S.c, S.y, S.n); let w = 0, x = 0; for (let k = 1; k <= N; k++) { const pv = (S.c / 2 + (k === N ? 100 : 0)) / Math.pow(v, k); w += pv * k; x += pv * k * (k + 1); } return { P, mac: w / P / 2, D: w / P / 2 / v, C: x / P / v / v / 4 }; };
  const mk = (key, label, min, max, step, fmt) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = fmt(S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const W = 480, H = 280, L = 44, R = 12, T = 12, B = 34, YM = 14;
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Bond price against yield, with the duration line' });
  const tb = el('table', { class: 'w-amf-tb' }), kv = el('div', { class: 'w-amf-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Choose a bond with the first three sliders, then drag the yield shock and watch the red gap.' }),
    el('div', { class: 'w-amf-ctl' },
      mk('c', 'Coupon', 0, 10, 0.5, (v) => v.toFixed(1) + '%'), mk('n', 'Years to maturity', 1, 30, 1, String),
      mk('y', 'Yield today', 2, 10, 0.5, (v) => v.toFixed(1) + '%'), mk('d', 'Yield shock', -200, 400, 25, (v) => (v > 0 ? '+' : '') + v + ' bp')),
    g, kv, tb), cap);
  function render() {
    const r = risk(), dy = S.d / 100, y1 = S.y + dy, z = S.d / 10000;
    const real = price(S.c, y1, S.n), lin = r.P * (1 - r.D * z), quad = r.P * (1 - r.D * z + 0.5 * r.C * z * z);
    const top = Math.ceil(Math.max(price(S.c, Math.max(0, S.y - 3), S.n), r.P, real) / 20) * 20;
    const X = (y) => L + y / YM * (W - L - R), Y = (p) => T + (1 - p / top) * (H - T - B);
    g.innerHTML = '';
    const step = top > 240 ? 60 : top > 120 ? 40 : 20;
    for (let p = 0; p <= top; p += step) g.append(svg('line', { x1: L, x2: W - R, y1: Y(p), y2: Y(p), stroke: 'var(--border)' }), svg('text', { x: L - 6, y: Y(p) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--text-3)', text: String(p) }));
    for (let y = 0; y <= YM; y += 2) g.append(svg('text', { x: X(y), y: H - 14, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--text-3)', text: y + '%' }));
    g.append(svg('text', { x: W - R, y: H - 1, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-3)', text: 'yield' }), svg('text', { x: W - R, y: T + 14, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-3)', text: 'price per 100 face' }));
    let d = ''; for (let y = 0; y <= YM + 0.001; y += 0.1) { const p = price(S.c, y, S.n); if (p <= top) d += (d ? 'L' : 'M') + X(y).toFixed(1) + ' ' + Y(p).toFixed(1); }
    const line = (y) => r.P * (1 - r.D * (y - S.y) / 100);
    let a = 0, b = YM; const slope = r.P * r.D / 100;
    a = Math.max(a, S.y - (top - r.P) / slope); b = Math.min(b, S.y + r.P / slope);
    g.append(svg('path', { d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3 }),
      svg('line', { x1: X(a), y1: Y(line(a)), x2: X(b), y2: Y(line(b)), stroke: 'var(--text-3)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }),
      svg('circle', { cx: X(S.y), cy: Y(r.P), r: 5, fill: 'var(--text)' }));
    if (S.d) g.append(svg('line', { x1: X(y1), x2: X(y1), y1: Y(real), y2: Y(Math.max(0, lin)), stroke: 'var(--err)', 'stroke-width': 4 }), svg('circle', { cx: X(y1), cy: Y(real), r: 5, fill: 'var(--accent)' }));
    kv.innerHTML = `<span>price today <b>${r.P.toFixed(3)}</b></span><span>modified duration <b>${r.D.toFixed(3)}</b></span><span>convexity <b>${r.C.toFixed(1)}</b></span><span>DV01 per $1m face <b>$${(r.P * r.D).toFixed(2)}</b></span>`;
    const row = (l, p, cls) => `<tr class="${cls || ''}"><td>${l}</td><td>${p.toFixed(3)}</td><td>${((p / r.P - 1) * 100).toFixed(2)}%</td><td class="${cls ? '' : 'e'}">${cls ? '' : (p - real).toFixed(3)}</td></tr>`;
    tb.innerHTML = `<tr><th>At ${y1.toFixed(2)}% yield</th><th>price</th><th>change</th><th>error</th></tr>` + row('True price', real, 'x') + row('Duration only', lin) + row('Duration + convexity', quad);
    cap.firstChild.textContent = !S.d ? 'No shock yet. Move the last slider: the dashed line touches the curve only at today’s yield.'
      : `A ${S.d > 0 ? 'rise' : 'fall'} of ${Math.abs(S.d)} bp. Duration alone says ${((lin / r.P - 1) * 100).toFixed(2)}%, the bond really moves ${((real / r.P - 1) * 100).toFixed(2)}%. The line sits below the curve on both sides, so for a plain bond duration overstates losses and understates gains. Adding convexity cuts the error from ${Math.abs(lin - real).toFixed(3)} to ${Math.abs(quad - real).toFixed(3)}.${S.n >= 20 ? ' Long bonds bend more. Try 5 years: the gap almost disappears.' : ' Try 30 years to see the gap grow.'}`;
  }
  render();
});
