/* Alert triage simulator: threshold + sampling vs workload and missed true matches, with drift and tired reviewers. */
IA.widget('sanc-ai-model-governance', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-sai-style')) document.head.append(el('style', { id: 'w-sai-style', html: `
.w-sai-c { display: grid; gap: 6px; margin-bottom: 8px; }
.w-sai-c label { display: grid; grid-template-columns: 150px minmax(0, 1fr) 48px; gap: 8px; align-items: center; font-size: 13px; }
.w-sai-c input { width: 100%; min-width: 0; } .w-sai-c output { font-family: var(--mono); font-weight: 700; text-align: right; }
.w-sai-t { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.w-sai-t button { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 99px; padding: 5px 11px; font-size: 12.5px; cursor: pointer; }
.w-sai-t button.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-sai-svg { max-width: 620px; margin: 0 auto; }
.w-sai-svg .f { fill: var(--text-3); opacity: .45; } .w-sai-svg .r { fill: var(--err); opacity: .75; }
.w-sai-svg .cut { stroke: var(--accent); stroke-width: 2.5; } .w-sai-svg text { fill: var(--text-2); font-size: 12px; }
.w-sai-svg .ax { stroke: var(--border); } .w-sai-svg .zone { fill: var(--accent-soft); }
.w-sai-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 8px; margin: 10px 0; }
.w-sai-k div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); font-size: 12px; color: var(--text-2); }
.w-sai-k b { display: block; font-family: var(--mono); font-size: 18px; color: var(--text); } .w-sai-k .bad b { color: var(--err); } .w-sai-k .ok b { color: var(--ok); }
@media (max-width: 480px) { .w-sai-c label { grid-template-columns: 112px minmax(0, 1fr) 44px; font-size: 12px; } }
` }));
  const N = 10000, TRUE = 50, FALSE = N - TRUE, MIN = 5, BINS = 25;
  // normal distribution cut to 0..1
  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989422804 * Math.exp(-z * z / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - p : p; };
  const cdf = (x, m, s) => (phi((x - m) / s) - phi(-m / s)) / (phi((1 - m) / s) - phi(-m / s));
  const s = { t: 0.45, q: 5, drift: false, bias: false };
  const mk = (label, min, max, step, key, fmt) => { const o = el('output', { text: fmt(s[key]) }), r = el('input', { type: 'range', min, max, step, value: String(s[key]), 'aria-label': label }); r.addEventListener('input', () => { s[key] = +r.value; o.textContent = fmt(s[key]); draw(); }); return el('label', {}, label, r, o); };
  const tog = el('div', { class: 'w-sai-t', role: 'group', 'aria-label': 'Conditions' });
  [['drift', 'Drift: new names score lower'], ['bias', 'Automation bias: tired reviewers']].forEach(([k, l]) => { const b = el('button', { text: l, 'aria-pressed': 'false' }); b.addEventListener('click', () => { s[k] = !s[k]; b.classList.toggle('on', s[k]); b.setAttribute('aria-pressed', String(s[k])); draw(); }); tog.append(b); });
  const host = el('div'), kpi = el('div', { class: 'w-sai-k' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Move the threshold and the sampling rate, then switch on the two problems. Synthetic data, expected values per month.' }),
    el('div', { class: 'w-sai-c' }, mk('Hibernate below', '0', '0.9', '0.01', 't', (v) => v.toFixed(2)), mk('Sample of sleeping', '0', '50', '1', 'q', (v) => v + '%')), tog, host, kpi, cap));
  function draw() {
    const mT = s.drift ? 0.60 : 0.78, sT = s.drift ? 0.17 : 0.12, det = s.bias ? 0.85 : 0.98;
    const fS = FALSE * cdf(s.t, 0.30, 0.16), tS = TRUE * cdf(s.t, mT, sT), sleep = fS + tS, q = s.q / 100;
    const sampled = sleep * q, review = N - sleep + sampled, found = tS * q * det, caught = (TRUE - tS) * det + found, missSleep = tS * (1 - q), missHuman = TRUE - caught - missSleep;
    const W = 420, H = 130, x = (v) => 10 + v * (W - 20), bars = [], hF = [], hT = [];
    for (let i = 0; i < BINS; i++) { const a = i / BINS, b = (i + 1) / BINS; hF.push(cdf(b, 0.30, 0.16) - cdf(a, 0.30, 0.16)); hT.push(cdf(b, mT, sT) - cdf(a, mT, sT)); }
    const mx = Math.max(...hF, ...hT), w = (W - 20) / BINS;
    hF.forEach((h, i) => bars.push(svg('rect', { class: 'f', x: x(i / BINS), y: H - h / mx * 95, width: w - 1, height: h / mx * 95 }), svg('rect', { class: 'r', x: x(i / BINS) + w * 0.3, y: H - hT[i] / mx * 95, width: w * 0.4, height: hT[i] / mx * 95 })));
    host.innerHTML = '';
    host.append(svg('svg', { class: 'w-sai-svg', viewBox: `0 0 ${W} 164`, role: 'img', 'aria-label': 'Score distribution of false and true alerts with the threshold' },
      svg('rect', { class: 'zone', x: x(0), y: 22, width: Math.max(0, x(s.t) - x(0)), height: H - 22 }), bars, svg('line', { class: 'ax', x1: 10, x2: W - 10, y1: H, y2: H }), svg('line', { class: 'cut', x1: x(s.t), x2: x(s.t), y1: 18, y2: H }),
      svg('text', { x: x(s.t) + (s.t > 0.75 ? -4 : 4), y: 14, 'text-anchor': s.t > 0.75 ? 'end' : 'start', text: s.t > 0.75 ? '← sleeps' : 'reviewed →' }), svg('text', { x: 10, y: 146, text: 'score 0' }), svg('text', { x: W - 10, y: 146, 'text-anchor': 'end', text: '1' }), svg('text', { x: W / 2, y: 160, 'text-anchor': 'middle', text: 'grey: false alerts · red: true matches (each scaled to 100%)' })));
    const f1 = (v) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')), recall = caught / TRUE;
    kpi.innerHTML = '';
    [['', Math.round(review).toLocaleString('en-US'), `alerts to review (${Math.round(review * MIN / 60)} h at ${MIN} min)`], ['', Math.round(sleep).toLocaleString('en-US'), `sleeping, ${Math.round(sampled).toLocaleString('en-US')} of them sampled`], [missSleep >= 0.5 ? 'bad' : 'ok', f1(missSleep), 'true matches left asleep'], [missHuman >= 2.5 ? 'bad' : '', f1(missHuman), 'seen by a person but waved through'], ['', f1(found), 'true matches found by sampling: your warning'], [recall < 0.95 ? 'bad' : 'ok', (recall * 100).toFixed(1) + '%', 'end-to-end recall']].forEach(([c, v, l]) => kpi.append(el('div', { class: c }, el('b', { text: v }), l)));
    const saved = Math.round((1 - review / N) * 100);
    let t = `Work falls by ${saved}%, and ${f1(missSleep)} true match${f1(missSleep) === '1.0' ? '' : 'es'} a month stay${f1(missSleep) === '1.0' ? 's' : ''} asleep. `;
    if (sleep < 1) t = 'Nothing sleeps, so the model costs no recall and saves no work. ';
    else if (tS > 0.5 && found < 0.5) t += `Sampling finds only ${f1(found)} of the ${f1(tS)} in the sleeping pool, so most months look clean. A quiet sample is weak evidence. `;
    else if (found >= 0.5) t += `Sampling finds about ${f1(found)} a month. Each one is a signal to lower the threshold and to look back. `;
    if (s.drift) t += 'Drift: the red bars moved left, while the workload hardly changed. Volume does not warn you. Score distribution and samples do. ';
    if (s.bias) t += `Tired reviewers wave through ${f1(missHuman)} real ones. A better model does not repair that.`;
    cap.className = 'caption ' + (missSleep >= 2.5 || recall < 0.9 ? 'err' : missSleep >= 0.5 || s.bias ? 'warn' : 'ok'); cap.firstChild.textContent = t;
  }
  draw();
});
