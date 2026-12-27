/* Quarterly statement-of-account builder for a quota share: premium, commission, claims -> balance. */
IA.widget('re-contract-lifecycle', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-recl-style')) document.head.append(el('style', { id: 'w-recl-style', html: `
.w-recl-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px 18px; margin: 12px 0; }
.w-recl-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-recl-sl label b { color: var(--text); font-family: var(--mono); }
.w-recl-st { border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); padding: 10px 12px; max-width: 560px; }
.w-recl-st h5 { margin: 0 0 6px; font-size: 13px; }
.w-recl-r { display: grid; grid-template-columns: 1fr auto; gap: 8px; padding: 4px 0; font-size: 13px; border-bottom: 1px dashed var(--border); }
.w-recl-r span:last-child { font-family: var(--mono); text-align: right; white-space: nowrap; }
.w-recl-r small { display: block; color: var(--text-3); font-size: 11.5px; }
.w-recl-r.tot { border-bottom: 0; border-top: 2px solid var(--text-3); font-weight: 700; margin-top: 2px; }
.w-recl-r.tot.pos span:last-child { color: var(--ok); }
.w-recl-r.tot.neg span:last-child { color: var(--err); }
` }));
  const S = { prem: 2500, lr: 48 };
  let mode = 'fixed';
  const MODES = [['fixed', 'Fixed 30%'], ['slide', 'Sliding scale 25–35%'], ['pc', 'Fixed 30% + profit commission']];
  const n = (x) => Math.round(x).toLocaleString('en-US');
  const signed = (x) => (x < 0 ? '−' : '+') + n(Math.abs(x));
  function slider(key, label, min, max, step, fmt) {
    const out = el('b', { text: fmt(S[key]) });
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; out.textContent = fmt(S[key]); render(); });
    return el('label', {}, label + ' ', out, inp);
  }
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Commission terms' });
  MODES.forEach(([k, t]) => { const b = el('button', { text: t, class: k === mode ? 'on' : '' }); b.addEventListener('click', () => { mode = k; [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); render(); }); seg.append(b); });
  const sl = el('div', { class: 'w-recl-sl' },
    slider('prem', 'Ceded premium (thousands)', 500, 10000, 100, n),
    slider('lr', 'Paid claims as % of premium', 0, 150, 1, (v) => v + '%'));
  const st = el('div', { class: 'w-recl-st' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Choose the commission terms, then drag' }), seg, sl, st, cap));
  function render() {
    const P = S.prem, claims = P * S.lr / 100;
    const rate = mode === 'slide' ? Math.min(35, Math.max(25, 35 - (S.lr - 55))) : 30;
    const comm = P * rate / 100, mgmt = P * 0.05;
    const profit = P - comm - claims - mgmt, pc = mode === 'pc' ? Math.max(0, profit) * 0.2 : 0;
    const bal = P - comm - claims - pc;
    const rows = [
      ['Ceded premium', 'reinsurer’s share of the cedent’s premium', P],
      ['Ceding commission ' + rate + '%', mode === 'slide' ? 'max(25, min(35, 35 − (loss ratio − 55)))' : 'fixed rate × ceded premium', -comm],
      ['Paid claims', 'reinsurer’s share of claims paid in the quarter', -claims]
    ];
    if (mode === 'pc') rows.push(['Profit commission 20%', `of profit ${n(P)} − ${n(comm)} − ${n(claims)} − 5% expenses ${n(mgmt)} = ${signed(profit)}`, -pc]);
    st.innerHTML = '';
    st.append(el('h5', { text: 'Statement of account, Q3, quota share (amounts in thousands)' }));
    rows.forEach(([a, b, v]) => st.append(el('div', { class: 'w-recl-r' }, el('span', {}, a, el('small', { text: b })), el('span', { text: signed(v) }))));
    st.append(el('div', { class: 'w-recl-r tot ' + (bal >= 0 ? 'pos' : 'neg') }, el('span', { text: bal >= 0 ? 'Balance due to the reinsurer' : 'Balance due to the cedent' }), el('span', { text: n(Math.abs(bal)) })));
    let t = bal >= 0 ? `The cedent pays the reinsurer ${n(bal)}: premium less commission less claims.` : `Claims and commission exceed the premium, so the reinsurer pays the cedent ${n(-bal)}.`;
    if (mode === 'slide') t += S.lr <= 55 ? ' The loss ratio is 55% or better, so the cedent earns the maximum 35% commission.' : S.lr >= 65 ? ' The loss ratio is 65% or worse: commission is at its 25% floor, and from here the reinsurer bears every extra point.' : ` Each point of loss ratio above 55% costs the cedent one point of commission: ${rate}% now.`;
    if (mode === 'pc') t += profit > 0 ? ` The reinsurer made ${n(profit)} after its 5% expense allowance and returns 20% of it, ${n(pc)}.` : ' The treaty made no profit, so no profit commission is due; the deficit is carried forward against future profits.';
    cap.firstChild.textContent = t;
  }
  render();
});
