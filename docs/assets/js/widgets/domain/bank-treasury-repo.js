/* Rate shock on a repricing-gap balance sheet: NII (12 months) and EVE, deposit-behaviour assumption and swap hedge. */
IA.widget('bank-treasury-repo', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-btr-style')) document.head.append(el('style', { id: 'w-btr-style', html: `
.w-btr-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 16px; align-items: start; }
.w-btr-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 8px; }
.w-btr-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-btr-s input[type=range] { width: 100%; }
.w-btr-svg { width: 100%; display: block; } .w-btr-svg text { font-size: 10px; fill: var(--text-2); } .w-btr-svg .v { font-family: var(--mono); fill: var(--text); }
.w-btr-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
.w-btr-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-btr-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-btr-k .good b { color: var(--ok); } .w-btr-k .bad b { color: var(--err); }
.w-btr-p { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
@media (max-width: 640px) { .w-btr-g { grid-template-columns: 1fr; } }
` }));
  const B = [['under 1y', 0.25], ['1–3y', 1.9], ['3–5y', 3.7], ['5–10y', 6.5]], A = [450, 200, 200, 150], DEP = 620, EQ = 80;
  const S = { shock: 200, sticky: 20, hedge: 0 };
  const f1 = (x) => (Math.abs(x) < 0.05 ? '0.0' : (x > 0 ? '+' : '−') + Math.abs(x).toFixed(1));
  const side = el('div', { class: 'w-btr-s' }), inputs = {};
  [['shock', 'Parallel rate shock', -200, 300, 25, (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' bp'], ['sticky', 'Deposits assumed to stay 3–5 years', 0, 70, 5, (v) => v + '%'], ['hedge', 'Hedge: pay fixed 4y, receive floating', 0, 300, 25, String]].forEach(([k, label, min, max, step, f]) => {
    const val = el('b', { text: f(S[k]) }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = f(S[k]); render(); });
    inputs[k] = () => { inp.value = S[k]; val.textContent = f(S[k]); };
    side.append(el('label', {}, label, val), inp);
  });
  const pre = el('div', { class: 'w-btr-p' });
  [['Start', { shock: 200, sticky: 20, hedge: 0 }], ['Change only the assumption', { shock: 200, sticky: 50, hedge: 0 }], ['Hedge instead', { shock: 200, sticky: 20, hedge: 200 }], ['Rates fall', { shock: -200, sticky: 20, hedge: 200 }]].forEach(([t, v]) => {
    const b = el('button', { type: 'button', class: 'btn', text: t });
    b.addEventListener('click', () => { Object.assign(S, v); Object.values(inputs).forEach((x) => x()); render(); });
    pre.append(b);
  });
  side.append(pre);
  const pic = el('div'), kpi = el('div', { class: 'w-btr-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Try the four buttons in order, then move the sliders yourself.' }),
    el('div', { class: 'w-btr-g' }, side, el('div', {}, pic, kpi))), cap);

  function render() {
    const stay = DEP * S.sticky / 100, h = S.hedge;
    const as = A.slice(), li = [100 + DEP - stay, 120, 80 + stay, 0];
    const gap = as.map((a, i) => a - li[i] + (i === 0 ? h : i === 2 ? -h : 0));
    const d = S.shock / 10000, eve = -gap.reduce((s, g, i) => s + g * B[i][1] * d, 0), nii = gap[0] * d * 0.75;
    const pct = eve / EQ * 100;
    const W = 420, slot = (W - 20) / 4, mid = 118, sc = 92 / 720;
    const s = svg('svg', { viewBox: `0 0 ${W} 245`, class: 'w-btr-svg', role: 'img', 'aria-label': 'Assets, liabilities and gap per repricing bucket' });
    s.append(svg('text', { x: 10, y: 10, text: 'assets + receive leg above, liabilities + pay leg below' }));
    B.forEach(([name], i) => {
      const x = 10 + i * slot + slot * 0.18, w = slot * 0.64, ha = as[i] * sc, hl = li[i] * sc, hh = h * sc;
      s.append(svg('rect', { x, y: mid - ha, width: w, height: ha, fill: 'var(--accent)', 'fill-opacity': 0.8 }), svg('rect', { x, y: mid, width: w, height: hl, fill: 'var(--accent-2)', 'fill-opacity': 0.8 }));
      if (h && i === 0) s.append(svg('rect', { x, y: mid - ha - hh, width: w, height: hh, fill: 'none', stroke: 'var(--ok)', 'stroke-width': 2, 'stroke-dasharray': '4 2' }));
      if (h && i === 2) s.append(svg('rect', { x, y: mid + hl, width: w, height: hh, fill: 'none', stroke: 'var(--ok)', 'stroke-width': 2, 'stroke-dasharray': '4 2' }));
      s.append(svg('text', { x: x + w / 2, y: 226, 'text-anchor': 'middle', text: name }), svg('text', { x: x + w / 2, y: 241, 'text-anchor': 'middle', class: 'v', text: 'gap ' + (gap[i] > 0 ? '+' : gap[i] < 0 ? '−' : '') + Math.abs(Math.round(gap[i])) }));
    });
    s.append(svg('line', { x1: 10, y1: mid, x2: W - 10, y2: mid, stroke: 'var(--text-3)' }));
    pic.innerHTML = ''; pic.append(s);
    const out = pct < -15;
    kpi.innerHTML = '';
    [['Income over 12 months (NII)', f1(nii), nii > 0.05 ? 'good' : nii < -0.05 ? 'bad' : ''], ['Economic value (EVE)', f1(eve), eve > 0.05 ? 'good' : eve < -0.05 ? 'bad' : ''], ['EVE change as % of equity (80)', f1(pct) + '%', out ? 'bad' : ''], ['Outlier mark (−15%)', out ? 'breached' : 'inside', out ? 'bad' : 'good']]
      .forEach(([l, v, c]) => kpi.append(el('div', { class: c || '' }, el('b', { text: v }), l)));
    let t;
    if (S.shock === 0) t = 'No shock, no change. Move the rate slider.';
    else {
      t = `Rates ${S.shock > 0 ? 'rise' : 'fall'} by ${Math.abs(S.shock)} bp. ${gap[0] < 0 ? 'More liabilities than assets reprice within a year, so income moves against the rates' : gap[0] > 0 ? 'More assets than liabilities reprice within a year, so income moves with the rates' : 'The short bucket is balanced, so income barely moves'} (${f1(nii)}). Long fixed assets make the value ${eve < 0 ? 'fall' : 'rise'} by ${Math.abs(eve).toFixed(1)}. `;
      if (S.hedge) t += `The swap adds ${S.hedge} of floating assets and ${S.hedge} of fixed four-year liabilities. It cuts the value risk of rising rates, and gives up the gain if rates fall.`;
      else if (S.sticky >= 45) t += `Nothing was sold or hedged here. You only assumed that ${S.sticky}% of deposits stay for years. If they leave, the real loss is the one you saw with a low percentage. This was a central weakness in 2023.`;
      else if (out) t += 'That is an outlier: supervisors would ask questions. You can hedge, shorten assets, or change the deposit assumption. Only the first two reduce risk.';
      else t += 'The bank stays inside the outlier mark.';
    }
    cap.className = 'caption' + (out ? ' err' : S.sticky >= 45 && !S.hedge ? ' warn' : ' ok'); cap.firstChild.textContent = t;
  }
  render();
});
