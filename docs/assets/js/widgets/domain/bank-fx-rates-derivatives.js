/* Swap explorer: flat-curve mark to market, yearly net cash flows, DV01 and a stateful variation-margin call. */
IA.widget('bank-fx-rates-derivatives', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-bfx-style')) document.head.append(el('style', { id: 'w-bfx-style', html: `
.w-bfx-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 16px; align-items: start; }
.w-bfx-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 8px; }
.w-bfx-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-bfx-s input[type=range] { width: 100%; }
.w-bfx-svg { width: 100%; display: block; } .w-bfx-svg text { font-size: 10px; fill: var(--text-2); }
.w-bfx-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
.w-bfx-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-bfx-k b { display: block; font-family: var(--mono); font-size: 14.5px; color: var(--text); overflow-wrap: anywhere; }
.w-bfx-k .good b { color: var(--ok); } .w-bfx-k .bad b { color: var(--err); }
.w-bfx-m { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; font-size: 13px; color: var(--text); border: 1px solid var(--accent); border-radius: 10px; padding: 8px 10px; background: var(--accent-soft); }
.w-bfx-m span { flex: 1 1 180px; }
@media (max-width: 640px) { .w-bfx-g { grid-template-columns: 1fr; } }
` }));
  const S = { pay: true, fixed: 3, mkt: 3.5, yrs: 5, held: 0 };
  const N = 10e6, MTA = 100000;
  const n0 = (x) => (Math.round(x) < 0 ? '−' : '') + Math.abs(Math.round(x)).toLocaleString('en-US');
  const signed = (x) => (Math.round(x) > 0 ? '+' : '') + n0(x);
  const annuity = (r) => { let a = 0; for (let y = 1; y <= S.yrs; y++) a += Math.pow(1 + r, -y); return a; };
  const value = (mkt) => (S.pay ? 1 : -1) * (mkt - S.fixed) / 100 * N * annuity(mkt / 100);
  const side = el('div', { class: 'w-bfx-s' });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Your side of the swap' });
  [[true, 'I pay fixed'], [false, 'I receive fixed']].forEach(([v, t]) => {
    const b = el('button', { type: 'button', text: t, class: S.pay === v ? 'on' : '', 'aria-pressed': String(S.pay === v) });
    b.addEventListener('click', () => { S.pay = v; S.held = 0; [...seg.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); render(); });
    seg.append(b);
  });
  side.append(seg);
  [['fixed', 'Fixed rate in your contract', 0.5, 7, 0.05, (v) => v.toFixed(2) + '%'], ['mkt', 'Market rate today', 0.5, 7, 0.05, (v) => v.toFixed(2) + '%'], ['yrs', 'Years left', 1, 20, 1, String]].forEach(([k, label, min, max, step, f]) => {
    const val = el('b', { text: f(S[k]) }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = f(S[k]); render(); });
    side.append(el('label', {}, label, val), inp);
  });
  side.append(el('div', { class: 'tiny', style: { marginTop: '8px' }, text: 'Notional 10,000,000. Zero threshold, minimum transfer 100,000.' }));
  const pic = el('div'), kpi = el('div', { class: 'w-bfx-k' }), msg = el('span');
  const btn = el('button', { type: 'button', class: 'btn', text: 'Settle the call' });
  btn.addEventListener('click', () => { S.held += callOf(); render(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Move “Market rate today”, settle the margin call, then move the rate again.' }),
    el('div', { class: 'w-bfx-g' }, side, el('div', {}, pic, kpi, el('div', { class: 'w-bfx-m' }, msg, btn)))), cap);
  function callOf() { const mv = value(S.mkt) - S.held; return Math.abs(mv) < MTA ? 0 : Math.round(mv); }

  function render() {
    const flow = (S.pay ? 1 : -1) * (S.mkt - S.fixed) / 100 * N, v = value(S.mkt), dv = value(S.mkt + 0.01) - v;
    const W = 420, X = 10, BW = W - 20, slot = BW / S.yrs, mid = 80, big = Math.max(Math.abs(flow), 1);
    const s = svg('svg', { viewBox: `0 0 ${W} 165`, class: 'w-bfx-svg', role: 'img', 'aria-label': 'Expected net cash flow per year and its present value' });
    s.append(svg('text', { x: X, y: 10, text: `Expected net cash flow each year: ${signed(flow)}` }), svg('line', { x1: X, y1: mid, x2: W - 10, y2: mid, stroke: 'var(--border)' }));
    for (let y = 1; y <= S.yrs; y++) {
      const scale = Math.min(1, big / 100000) * 58, h = Math.abs(flow) / big * scale, pv = h * Math.pow(1 + S.mkt / 100, -y), x = X + (y - 1) * slot + slot * 0.15, w = slot * 0.7, up = flow >= 0;
      s.append(svg('rect', { x, y: up ? mid - h : mid, width: w, height: h, fill: 'none', stroke: 'var(--text-3)', 'stroke-dasharray': '3 2' }),
        svg('rect', { x, y: up ? mid - pv : mid, width: w, height: pv, fill: up ? 'var(--ok)' : 'var(--err)', 'fill-opacity': 0.75 }));
      if (S.yrs <= 10 || y % 5 === 0) s.append(svg('text', { x: x + w / 2, y: 152, 'text-anchor': 'middle', text: 'y' + y }));
    }
    s.append(svg('text', { x: W - 10, y: 163, 'text-anchor': 'end', text: 'dashed: cash, filled: present value' }));
    pic.innerHTML = ''; pic.append(s);
    kpi.innerHTML = '';
    [['Mark to market for you', signed(v), v > 0.5 ? 'good' : v < -0.5 ? 'bad' : ''], ['Value change per +0.01% (DV01)', signed(dv)], ['Annuity (sum of discount factors)', annuity(S.mkt / 100).toFixed(4)],
      [S.held < 0 ? 'Collateral you have posted' : 'Collateral you hold', n0(Math.abs(S.held))]].forEach(([l, t, c]) => kpi.append(el('div', { class: c || '' }, el('b', { text: t }), l)));
    const c = callOf(), gap = v - S.held;
    msg.textContent = c > 0 ? `You call ${n0(c)} from the counterparty.` : c < 0 ? `You must pay ${n0(-c)} to the counterparty.` : Math.abs(gap) < 1 ? 'Collateral matches the value. No call.' : `Gap of ${n0(Math.abs(gap))} is below the minimum transfer. No call.`;
    btn.disabled = c === 0;
    const diff = Math.abs(S.mkt - S.fixed).toFixed(2);
    let t, cls = 'caption';
    if (Math.abs(S.mkt - S.fixed) < 0.001) t = 'Contract rate equals market rate, so the swap is worth zero. This is how a fair swap starts. It becomes an asset or a liability as soon as the market moves.';
    else {
      const win = v > 0;
      t = `${S.pay ? 'You pay' : 'You receive'} ${S.fixed.toFixed(2)}% while the market pays ${S.mkt.toFixed(2)}%. That is ${diff}% a year ${win ? 'in your favour' : 'against you'}: ${n0(Math.abs(flow))} × ${annuity(S.mkt / 100).toFixed(4)} = ${n0(Math.abs(v))}. `;
      const unsecured = Math.max(0, v - S.held);
      t += win ? (unsecured >= MTA ? `If the counterparty failed now you would lose up to ${n0(unsecured)}. Settle the call to cover it.` : 'Your exposure is covered by the collateral you hold. Only new moves are at risk.') : 'You owe this value, so you are the one who posts collateral. The counterparty carries the credit risk on you.';
      cls += win && unsecured >= MTA ? ' warn' : win ? ' ok' : '';
    }
    cap.className = cls; cap.firstChild.textContent = t;
  }
  render();
});
