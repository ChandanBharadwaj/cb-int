/* EP explorer: simulate 10 000 years (Poisson frequency, lognormal severity), plot OEP/AEP, overlay a layer. */
IA.widget('re-cat-pricing-capital', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-recp-style')) document.head.append(el('style', { id: 'w-recp-style', html: `
.w-recp-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px 16px; margin-bottom: 10px; }
.w-recp-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-recp-sl label b { color: var(--text); font-family: var(--mono); }
.w-recp svg { display: block; width: 100%; height: auto; }
.w-recp text { font-size: 10px; fill: var(--text-3); font-family: var(--mono); }
.w-recp .ax { stroke: var(--border); stroke-width: 1; fill: none; }
.w-recp .oep { stroke: var(--accent); stroke-width: 2; fill: none; }
.w-recp .aep { stroke: var(--text-3); stroke-width: 1.5; fill: none; stroke-dasharray: 4 3; }
.w-recp .lay { fill: var(--accent-soft); stroke: var(--accent); stroke-width: .6; stroke-dasharray: 2 2; }
.w-recp .mk { fill: var(--accent); }
.w-recp-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 6px; margin-top: 8px; }
.w-recp-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); }
.w-recp-k b { display: block; font-family: var(--mono); font-size: 14px; color: var(--text); }
` }));
  const S = { freq: 1, med: 20, sig: 1, att: 100, lim: 100 }, N = 10000;
  const fm = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString('en-US') + 'm';
  function slider(key, label, min, max, step, unit) {
    const out = el('b', { text: S[key] + unit });
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; out.textContent = S[key] + unit; render(); });
    return el('label', {}, label + ' ', out, inp);
  }
  const sl = el('div', { class: 'w-recp-sl' },
    slider('freq', 'Events per year', 0.2, 3, 0.1, ''),
    slider('med', 'Median event size', 5, 50, 1, 'm'),
    slider('sig', 'Tail heaviness (sigma)', 0.5, 1.5, 0.05, ''),
    slider('att', 'Layer attachment', 10, 500, 10, 'm'),
    slider('lim', 'Layer limit', 10, 300, 10, 'm'));
  const W = 340, H = 190, L = 38, R = 8, T = 8, B = 24;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Exceedance probability curves: loss against return period' });
  const kp = el('div', { class: 'w-recp-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage w-recp' }, el('div', { class: 'kicker', text: 'Drag the sliders' }), sl, s, kp, cap));

  function simulate() {
    let seed = 20260101;                                     // fixed seed: same picture for the same sliders
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const occ = new Float64Array(N), agg = new Float64Array(N), lay = new Float64Array(N);
    const eL = Math.exp(-S.freq), mu = Math.log(S.med);
    for (let y = 0; y < N; y++) {
      let k = 0, p = rnd();
      while (p > eL) { k++; p *= rnd(); }                    // Poisson (Knuth)
      for (let j = 0; j < k; j++) {
        const z = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
        const x = Math.exp(mu + S.sig * z);
        agg[y] += x; if (x > occ[y]) occ[y] = x;
        lay[y] += Math.min(Math.max(x - S.att, 0), S.lim);
      }
    }
    return { occ, agg, lay };
  }
  function render() {
    const { occ, agg, lay } = simulate();
    const so = Float64Array.from(occ).sort().reverse(), sa = Float64Array.from(agg).sort().reverse();
    const at = (arr, rp) => arr[Math.min(N - 1, Math.floor(N / rp))];   // loss exceeded by N/rp years
    let aal = 0, el1 = 0, el2 = 0, hit = 0;
    for (let y = 0; y < N; y++) { aal += agg[y]; el1 += lay[y]; el2 += lay[y] * lay[y]; if (occ[y] > S.att) hit++; }
    aal /= N; el1 /= N; const sd = Math.sqrt(Math.max(0, el2 / N - el1 * el1));
    const o100 = at(so, 100), o250 = at(so, 250), ymax = Math.max(at(sa, 1000), S.att + S.lim) * 1.05;
    const X = (rp) => L + Math.log10(rp) / 3 * (W - L - R), Y = (v) => H - B - Math.min(v, ymax) / ymax * (H - T - B);
    const line = (arr) => { const pts = []; for (let i = 0; i <= 60; i++) { const rp = Math.pow(10, 0.1 + i * 2.9 / 60); pts.push(X(rp).toFixed(1) + ',' + Y(at(arr, rp)).toFixed(1)); } return pts.join(' '); };
    s.innerHTML = '';
    s.append(svg('rect', { class: 'lay', x: L, y: Y(S.att + S.lim), width: W - L - R, height: Math.max(1, Y(S.att) - Y(S.att + S.lim)) }),
      svg('path', { class: 'ax', d: `M${L},${T} V${H - B} H${W - R}` }));
    [1, 10, 100, 1000].forEach((rp) => s.append(svg('text', { x: X(rp), y: H - B + 11, 'text-anchor': rp === 1000 ? 'end' : 'middle', text: rp === 1 ? '1 yr' : '1-in-' + rp })));
    [0, 0.5, 1].forEach((q) => s.append(svg('text', { x: L - 3, y: Y(ymax * q / 1.05) + 3, 'text-anchor': 'end', text: Math.round(ymax * q / 1.05) })));
    s.append(svg('text', { x: W - R, y: H - 2, 'text-anchor': 'end', text: 'return period (log scale) →' }), svg('text', { x: L + 4, y: T + 8, text: 'loss (m)' }),
      svg('polyline', { class: 'aep', points: line(sa) }), svg('polyline', { class: 'oep', points: line(so) }),
      svg('circle', { class: 'mk', cx: X(100), cy: Y(o100), r: 3 }), svg('circle', { class: 'mk', cx: X(250), cy: Y(o250), r: 3 }),
      svg('text', { x: L + 4, y: Y(S.att + S.lim) + 10, text: `layer ${S.lim} xs ${S.att}` }),
      svg('text', { x: W - R - 2, y: T + 8, 'text-anchor': 'end', text: '— OEP   - - AEP' }));
    const prem = el1 + 0.3 * sd, pAtt = hit / N;
    const K = [['AAL (all losses)', fm(aal)], ['1-in-100 OEP', fm(o100)], ['1-in-250 OEP', fm(o250)], ['1-in-100 AEP', fm(at(sa, 100))],
      ['Layer expected loss', fm(el1)], ['Loss on line', (el1 / S.lim * 100).toFixed(2) + '%'], ['Indicative rate on line', (prem / S.lim * 100).toFixed(2) + '%']];
    kp.innerHTML = ''; K.forEach(([k, v]) => kp.append(el('div', {}, el('b', { text: v }), k)));
    cap.firstChild.textContent = pAtt === 0
      ? `No simulated event reaches ${S.att}m in 10 000 years, so the layer’s expected loss is zero. Lower the attachment.`
      : `The layer is hit in ${(pAtt * 100).toFixed(1)}% of years, about once in ${Math.round(1 / pAtt)} years. Its expected loss is ${fm(el1)}, a loss on line of ${(el1 / S.lim * 100).toFixed(2)}%. The indicative price adds 30% of the layer’s standard deviation (${fm(sd)}) as a load for volatility: ${(prem / S.lim * 100).toFixed(2)}% rate on line, ${(prem / el1).toFixed(1)} times the expected loss. The higher the layer, the larger that multiple.`;
  }
  render();
});
