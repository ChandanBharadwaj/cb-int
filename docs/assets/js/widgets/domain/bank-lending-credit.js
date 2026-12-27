/* Amortisation explorer: yearly interest/principal bars and balance lines with and without extra repayments. */
IA.widget('bank-lending-credit', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-blc-style')) document.head.append(el('style', { id: 'w-blc-style', html: `
.w-blc-g { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 16px; align-items: start; }
.w-blc-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 7px; }
.w-blc-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-blc-s input[type=range] { width: 100%; }
.w-blc-svg { width: 100%; display: block; } .w-blc-svg text { font-size: 10px; fill: var(--text-2); }
.w-blc-k { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
.w-blc-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-blc-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); overflow-wrap: anywhere; }
.w-blc-k div.good b { color: var(--ok); }
.w-blc-l { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-2); margin: 4px 0; }
.w-blc-l i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
@media (max-width: 640px) { .w-blc-g { grid-template-columns: 1fr; } }
` }));
  const S = { amt: 300000, rate: 4.5, yrs: 25, extra: 0, lump: 20000, at: 1, mode: 'term' };
  const n0 = (x) => Math.round(x).toLocaleString('en-US');
  const emiOf = (p, i, n) => (i === 0 ? p / n : p * i / (1 - Math.pow(1 + i, -n)));
  // simulation in whole cents; the last instalment clears the balance
  function run(extra, lump) {
    const i = S.rate / 1200, n = S.yrs * 12;
    let bal = S.amt * 100, emi = Math.round(emiOf(bal, i, n)), interest = 0, m = 0;
    const years = [], line = [bal];
    const first = emi;
    while (bal > 0 && m < n + 1) {
      m++;
      const it = Math.round(bal * i);
      let pr = m === n ? bal : Math.min(emi - it, bal);
      bal -= pr;
      const ex = Math.min(extra * 100, bal); bal -= ex; pr += ex;
      if (lump && m === S.at * 12 && bal > 0) {
        const l = Math.min(lump * 100, bal); bal -= l; pr += l;
        if (S.mode === 'pay' && bal > 0 && n > m) emi = Math.round(emiOf(bal, i, n - m));
      }
      interest += it;
      const y = Math.ceil(m / 12) - 1;
      years[y] = years[y] || { i: 0, p: 0 };
      years[y].i += it / 100; years[y].p += pr / 100;
      if (m % 12 === 0 || bal === 0) line.push(bal);
    }
    return { first: first / 100, emi: emi / 100, interest: interest / 100, months: m, years, line: line.map((x) => x / 100) };
  }
  const sl = el('div', { class: 'w-blc-s' });
  function slider(key, label, min, max, step, fmt) {
    const val = el('b', { text: fmt(S[key]) });
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; val.textContent = fmt(S[key]); render(); });
    sl.append(el('label', {}, label, val), inp);
  }
  slider('amt', 'Loan amount', 20000, 600000, 10000, n0);
  slider('rate', 'Yearly rate', 0, 12, 0.25, (v) => v.toFixed(2) + '%');
  slider('yrs', 'Term', 5, 30, 1, (v) => v + ' years');
  slider('extra', 'Extra payment every month', 0, 1000, 50, n0);
  slider('lump', 'One-off early repayment', 0, 100000, 5000, n0);
  slider('at', 'Paid at the end of year', 1, 25, 1, (v) => String(v));
  const modes = el('div', { class: 'seg', style: { marginTop: '10px' }, role: 'group', 'aria-label': 'Effect of the one-off repayment' });
  [['term', 'Shorten the term'], ['pay', 'Lower the instalment']].forEach(([k, t]) => {
    const b = el('button', { type: 'button', text: t, 'aria-pressed': String(S.mode === k), class: S.mode === k ? 'on' : '' });
    b.addEventListener('click', () => { S.mode = k; [...modes.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); render(); });
    modes.append(b);
  });
  sl.append(modes);
  const pic = el('div'), kpi = el('div', { class: 'w-blc-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const sw = (c, t) => el('span', {}, el('i', { style: { background: `var(${c})` } }), t);
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Drag the sliders. Move the one-off repayment to a later year and compare the interest saved.' }),
    el('div', { class: 'w-blc-g' }, sl, el('div', {}, el('div', { class: 'w-blc-l' }, sw('--accent-2', 'interest'), sw('--accent', 'principal'), sw('--text-3', 'balance, no extras'), sw('--ok', 'balance with extras')), pic, kpi))), cap);

  function render() {
    const base = run(0, 0), now = run(S.extra, S.lump);
    const W = 420, X = 34, BW = W - X - 6, s = svg('svg', { viewBox: `0 0 ${W} 250`, class: 'w-blc-svg', role: 'img', 'aria-label': 'Interest and principal per year, and balance over time' });
    const maxY = Math.max(...now.years.map((y) => y.i + y.p)), slot = BW / S.yrs;
    s.append(svg('text', { x: X, y: 10, text: 'Paid per year' }));
    now.years.forEach((y, k) => {
      const hp = y.p / maxY * 92, hi = y.i / maxY * 92, x = X + k * slot + slot * 0.12, w = slot * 0.76;
      s.append(svg('rect', { x, y: 110 - hp, width: w, height: hp, fill: 'var(--accent)' }), svg('rect', { x, y: 110 - hp - hi, width: w, height: hi, fill: 'var(--accent-2)' }));
    });
    s.append(svg('line', { x1: X, y1: 110, x2: W - 6, y2: 110, stroke: 'var(--border)' }));
    s.append(svg('text', { x: X, y: 132, text: 'Balance at year end' }));
    const py = (v) => 232 - v / S.amt * 92, px = (k) => X + k * slot;
    s.append(svg('line', { x1: X, y1: 232, x2: W - 6, y2: 232, stroke: 'var(--border)' }), svg('text', { x: 2, y: 144, text: n0(S.amt / 1000) + 'k' }), svg('text', { x: 24, y: 235, text: '0' }));
    const path = (r) => r.line.map((v, k) => (k ? 'L' : 'M') + (k === r.line.length - 1 ? X + r.months / 12 * slot : px(k)).toFixed(1) + ' ' + py(v).toFixed(1)).join(' ');
    s.append(svg('path', { d: path(base), fill: 'none', stroke: 'var(--text-3)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }), svg('path', { d: path(now), fill: 'none', stroke: 'var(--ok)', 'stroke-width': 2.5 }));
    for (let y = 0; y <= S.yrs; y += 5) s.append(svg('text', { x: px(y), y: 246, 'text-anchor': y === S.yrs ? 'end' : 'middle', text: 'y' + y }));
    pic.innerHTML = ''; pic.append(s);

    const saved = base.interest - now.interest, early = base.months - now.months;
    const t = (m) => Math.floor(m / 12) + 'y ' + (m % 12) + 'm';
    kpi.innerHTML = '';
    [['Contract instalment', base.first.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })], ['Total interest, no extras', n0(base.interest)], ['Interest saved', n0(saved), saved > 0 ? 'good' : ''], ['Paid off after', t(now.months) + (early > 0 ? ` (${t(early)} early)` : ''), early > 0 ? 'good' : '']]
      .forEach(([l, v, c]) => kpi.append(el('div', { class: c || '' }, el('b', { text: v }), l)));
    const i1 = S.amt * S.rate / 1200;
    let msg = `Of the first instalment of ${n0(base.first)}, ${n0(i1)} is interest and ${n0(base.first - i1)} repays the loan. `;
    if (S.lump && S.at * 12 >= base.months) msg += 'The one-off payment is planned at or after the end of the loan, so it changes nothing.';
    else if (S.lump && S.extra === 0) msg += `Paying ${n0(S.lump)} at the end of year ${S.at} saves ${n0(saved)} of interest` + (S.mode === 'pay' ? `, and the instalment drops to ${n0(now.emi)}. Choosing “Shorten the term” saves more because principal is repaid faster.` : ', because every later month charges interest on a smaller balance. The earlier the payment, the more months it works.');
    else if (S.extra || S.lump) msg += `The extra money saves ${n0(saved)} of interest and ends the loan ${t(early)} early.`;
    else msg += 'Interest is charged on the remaining balance, so its share falls every month while the instalment stays the same.';
    cap.firstChild.textContent = msg;
  }
  render();
});
