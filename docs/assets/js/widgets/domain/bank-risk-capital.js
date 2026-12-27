/* Capital-ratio calculator: asset mix x risk weights -> RWA -> CET1 ratio vs requirement stack; loss slider eats capital. */
IA.widget('bank-risk-capital', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-brc-style')) document.head.append(el('style', { id: 'w-brc-style', html: `
.w-brc-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 16px; align-items: start; }
.w-brc-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-brc-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-brc-s label i { font-style: normal; color: var(--text-3); }
.w-brc-s .chk { display: flex; align-items: center; gap: 6px; margin-top: 10px; }
.w-brc-svg text { font-size: 10px; fill: var(--text); }
.w-brc-svg .big { font-size: 13px; font-weight: 700; font-family: var(--mono); }
.w-brc-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
.w-brc-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-brc-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-brc-k div.bad b { color: var(--err); } .w-brc-k div.warn b { color: var(--warn); }
@media (max-width: 640px) { .w-brc-g { grid-template-columns: 1fr; } }
` }));
  // [key, label, risk weight]
  const A = [['sov', 'Central bank cash & top-rated sovereign bonds', 0], ['mort', 'Residential mortgages', 0.35], ['corp', 'Corporate loans', 1.0], ['high', 'High-risk exposures', 1.5]];
  const S = { sov: 200, mort: 400, corp: 300, high: 100, cet1: 60, loss: 0, gsib: true };
  const sl = el('div', { class: 'w-brc-s' });
  function slider(key, labelHtml, min, max, plain) {
    const val = el('b', { text: String(S[key]) });
    const inp = el('input', { type: 'range', min, max, step: key === 'cet1' || key === 'loss' ? 1 : 10, value: S[key], 'aria-label': plain });
    inp.addEventListener('input', () => { S[key] = +inp.value; val.textContent = String(S[key]); render(); });
    sl.append(el('label', { html: labelHtml }, val), inp);
  }
  A.forEach(([key, label, rw]) => slider(key, `${label} <i>(weight ${Math.round(rw * 100)}%)</i>`, 0, 600, label));
  slider('cet1', 'CET1 capital', 5, 150, 'CET1 capital');
  slider('loss', 'Credit loss on corporate and high-risk loans', 0, 120, 'Credit loss');
  const chk = el('input', { type: 'checkbox', id: 'w-brc-gsib', checked: true });
  chk.addEventListener('change', () => { S.gsib = chk.checked; render(); });
  sl.append(el('label', { class: 'chk', for: 'w-brc-gsib' }, chk, 'Global systemically important bank (+1.0% surcharge)'));
  const pic = el('div'), kpi = el('div', { class: 'w-brc-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Change the asset mix and the capital, then drag the loss slider.' }),
    el('div', { class: 'w-brc-g' }, sl, el('div', {}, pic, kpi))), cap);

  const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
  function render() {
    // loss hits corporate loans first, then high-risk exposures
    const lossCap = Math.min(S.loss, S.corp + S.high);
    const fromCorp = Math.min(lossCap, S.corp), fromHigh = lossCap - fromCorp;
    const amt = { sov: S.sov, mort: S.mort, corp: S.corp - fromCorp, high: S.high - fromHigh };
    const assets = A.reduce((s, [k]) => s + amt[k], 0);
    const rwa = A.reduce((s, [k, , rw]) => s + amt[k] * rw, 0);
    const cet1 = S.cet1 - lossCap;
    const ratio = rwa > 0 ? cet1 / rwa * 100 : null, lev = assets > 0 ? cet1 / assets * 100 : null;
    const min = 4.5, buf = min + 2.5 + (S.gsib ? 1 : 0);
    const state = cet1 <= 0 ? 'insolvent' : ratio === null ? 'ok' : ratio < min ? 'min' : ratio < buf ? 'buffer' : 'ok';
    const levBad = lev !== null && lev < 3;

    // requirement stack bar, scale 0..20%
    const W = 340, X = 8, BW = W - 16, MAX = 20, px = (p) => X + Math.min(p, MAX) / MAX * BW;
    const s = svg('svg', { viewBox: `0 0 ${W} 92`, class: 'w-brc-svg', role: 'img', 'aria-label': 'CET1 ratio against the requirement stack' });
    [[0, min, '--err'], [min, buf, '--warn'], [buf, MAX, '--ok']].forEach(([a, b, c]) => s.append(svg('rect', { x: px(a), y: 34, width: px(b) - px(a), height: 20, fill: `var(${c})`, 'fill-opacity': 0.3, stroke: 'var(--border)' })));
    s.append(svg('text', { x: px(min), y: 68, 'text-anchor': 'middle', text: '4.5% min' }), svg('text', { x: px(buf), y: 80, 'text-anchor': 'middle', text: f1(buf) + '% with buffers' }),
      svg('text', { x: X, y: 68, text: '0' }), svg('text', { x: W - 8, y: 68, 'text-anchor': 'end', text: '20%+' }));
    if (ratio !== null) {
      const mx = px(Math.max(ratio, 0));
      s.append(svg('line', { x1: mx, y1: 26, x2: mx, y2: 58, stroke: 'var(--text)', 'stroke-width': 2.5 }),
        svg('text', { x: Math.min(Math.max(mx, 50), W - 50), y: 18, 'text-anchor': 'middle', class: 'big', text: 'CET1 ' + f2(ratio) + '%' }));
    }
    pic.innerHTML = ''; pic.append(s);

    kpi.innerHTML = '';
    [['Total assets', f1(assets)], ['RWA', f1(rwa)], ['Average risk weight', assets > 0 ? Math.round(rwa / assets * 100) + '%' : '—'],
      ['CET1 after loss', f1(cet1), cet1 <= 0 ? 'bad' : ''], ['CET1 ratio', ratio === null ? '—' : f2(ratio) + '%', state === 'min' || state === 'insolvent' ? 'bad' : state === 'buffer' ? 'warn' : ''],
      ['Leverage ratio (min 3%)', lev === null ? '—' : f2(lev) + '%', levBad ? 'bad' : '']].forEach(([l, v, c]) => kpi.append(el('div', { class: c || '' }, el('b', { text: v }), l)));

    const parts = A.filter(([k]) => amt[k] > 0).map(([k, , rw]) => `${f1(amt[k])} × ${Math.round(rw * 100)}%`).join(' + ');
    let t, cls = 'caption';
    if (state === 'insolvent') { t = `The loss of ${lossCap} is larger than the CET1 capital of ${S.cet1}. Common equity is wiped out: the bank is no longer viable and would be resolved. Other capital layers (AT1, Tier 2) and bail-in debt would absorb the rest.`; cls += ' err'; }
    else if (ratio === null) t = 'With only zero-weighted assets RWA is 0 and the risk-weighted ratio is undefined. The leverage ratio still applies, which is exactly why it exists.';
    else if (state === 'min') { t = `RWA = ${parts} = ${f1(rwa)}. CET1 ${f1(cet1)} / ${f1(rwa)} = ${f2(ratio)}%, below the 4.5% minimum. The supervisor will demand immediate recapitalisation; without it the licence is at risk.`; cls += ' err'; }
    else if (state === 'buffer') { t = `RWA = ${parts} = ${f1(rwa)}. CET1 ${f1(cet1)} / ${f1(rwa)} = ${f2(ratio)}%: above the minimum but inside the buffers (${f1(buf)}% needed). The bank may keep operating, but dividends, buy-backs and bonuses are restricted until capital is rebuilt.`; cls += ' warn'; }
    else { t = `RWA = ${parts} = ${f1(rwa)}. CET1 ${f1(cet1)} / ${f1(rwa)} = ${f2(ratio)}%, above the ${f1(buf)}% the bank needs with buffers. ` + (lossCap ? `The loss of ${lossCap} came straight out of capital.` : 'Try moving 100 from sovereign bonds into corporate loans: same total assets, more RWA, lower ratio.'); cls += ' ok'; }
    if (levBad && state !== 'insolvent') t += ` Leverage ratio ${f2(lev)}% is below 3%: even if the risk-weighted ratio looks fine, the balance sheet is too large for the capital.`;
    cap.className = cls; cap.firstChild.textContent = t;
  }
  render();
});
