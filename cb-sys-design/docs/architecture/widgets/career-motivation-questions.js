/* Offer comparator: up to three packages, year-by-year total compensation over four years
   (base with raises, bonus at target, equity by vesting schedule with growth, sign-on, benefits),
   plus a negotiation-script helper that fills in the computed gaps. */
SD.widget('career-motivation-questions', function (root, ctx) {
  const { el, svg } = ctx;
  const SCHED = { even: [25, 25, 25, 25], back: [5, 15, 40, 40], front: [40, 30, 20, 10] };
  const SCHED_L = { even: 'Even', back: 'Back-loaded', front: 'Front-loaded' };
  const COLORS = { base: 'var(--accent)', bonus: 'var(--ok)', equity: 'var(--warn)', sign: 'var(--err)', ben: 'var(--text-3)' };
  const LBL = { base: 'Base', bonus: 'Bonus', equity: 'Equity', sign: 'Sign-on', ben: 'Benefits' };
  const offers = [
    { name: 'Current', base: 120, bonus: 8, equity: 40, sched: 'even', sign: 0, ben: 6, on: true },
    { name: 'Offer A', base: 135, bonus: 10, equity: 120, sched: 'even', sign: 10, ben: 7, on: true },
    { name: 'Offer B', base: 128, bonus: 15, equity: 200, sched: 'back', sign: 20, ben: 5, on: true }
  ];
  const glob = { raise: 3, growth: 0 };
  const FIELDS = [
    ['base', 'Base salary per year (k = thousands)'], ['bonus', 'Bonus target (% of base)'], ['equity', 'Equity (shares) grant, 4-year total (k)'],
    ['sched', 'Vesting (when the equity becomes yours): even 25% a year · back-loaded 5/15/40/40 · front-loaded 40/30/20/10'], ['sign', 'Sign-on bonus, paid once in year 1 (k)'], ['ben', 'Benefits value per year (k)']
  ];
  const inputStyle = { width: '100%', boxSizing: 'border-box', font: '14px var(--mono)', padding: '6px 4px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', minWidth: '0' };

  // --- input table: label column + 3 offer columns (stacked label rows on phones)
  const table = el('div', { style: { display: 'grid', gap: '6px 6px', alignItems: 'center', margin: '4px 0 10px' } });
  function buildTable() {
    const narrow = ctx.narrow;
    table.innerHTML = '';
    table.style.gridTemplateColumns = narrow ? 'repeat(3, minmax(0, 1fr))' : 'minmax(0, 1.4fr) repeat(3, minmax(0, 1fr))';
    if (!narrow) table.append(el('span'));
    offers.forEach((o) => {
      const n = el('input', { type: 'text', value: o.name, 'aria-label': 'Package name', style: Object.assign({}, inputStyle, { fontWeight: '700', fontFamily: 'var(--sans)' }) });
      n.addEventListener('input', () => { o.name = n.value || '?'; render(); });
      table.append(n);
    });
    FIELDS.forEach(([k, label]) => {
      table.append(el('span', { text: label, style: { fontSize: '13px', fontWeight: '600', gridColumn: narrow ? '1 / -1' : 'auto', marginTop: narrow ? '4px' : '0' } }));
      offers.forEach((o) => {
        let inp;
        if (k === 'sched') {
          inp = el('select', { 'aria-label': o.name + ' ' + label, style: inputStyle });
          Object.keys(SCHED).forEach((s) => { const op = el('option', { value: s, text: SCHED_L[s] }); if (s === o.sched) op.selected = true; inp.append(op); });
          inp.addEventListener('change', () => { o.sched = inp.value; render(); });
        } else {
          inp = el('input', { type: 'number', min: '0', step: k === 'bonus' ? '1' : '5', value: String(o[k]), 'aria-label': o.name + ' ' + label, style: inputStyle });
          inp.addEventListener('input', () => { o[k] = Math.max(0, parseFloat(inp.value) || 0); render(); });
        }
        table.append(inp);
      });
    });
  }

  const g = el('div', { class: 'w-controls' });
  const mkRange = (id, label, min, max, step) => {
    const out = el('b', { text: glob[id] + '%' });
    const r = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(glob[id]), 'aria-label': label, style: { width: '140px' } });
    r.addEventListener('input', () => { glob[id] = parseFloat(r.value); out.textContent = (glob[id] > 0 && id === 'growth' ? '+' : '') + glob[id] + '%'; render(); });
    return el('label', { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', flexWrap: 'wrap' } }, el('span', { text: label }), r, out);
  };
  g.append(mkRange('raise', 'Yearly raise on base', 0, 10, 0.5), mkRange('growth', 'Equity value change / yr', -40, 40, 5));

  root.append(table, g);
  const legend = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: '13px', margin: '8px 0 4px' } });
  Object.keys(LBL).forEach((k) => legend.append(el('span', { html: '<span style="display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin-right:4px;background:' + COLORS[k] + '"></span>' + LBL[k] })));
  const S = svg('svg', { role: 'img', 'aria-label': 'Four-year total compensation per package, stacked by component' });
  root.append(legend, el('div', { class: 'w-stage', style: { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px' } }, S));
  const yearTbl = el('div', { style: { overflowX: 'auto', marginTop: '10px' } });
  const stats = el('div', { class: 'w-stats', style: { marginTop: '8px' } });
  root.append(yearTbl, stats);

  // --- script helper
  const SITS = [['compete', 'Counter with a competing offer'], ['market', 'Counter without one'], ['time', 'Ask for more time'], ['writing', 'Confirm in writing']];
  let sit = 'compete', target = 1, rival = 2;
  const sBar = el('div', { class: 'w-controls', style: { marginTop: '14px' } });
  const sitBtns = SITS.map(([v, l]) => { const b = el('button', { class: 'btn', text: l, onclick: () => { sit = v; render(); } }); sBar.append(b); return [v, b]; });
  const pick = el('div', { class: 'w-controls' });
  const selT = el('select', { 'aria-label': 'Company you want to join', style: Object.assign({}, inputStyle, { width: 'auto' }) });
  const selR = el('select', { 'aria-label': 'Alternative to compare with', style: Object.assign({}, inputStyle, { width: 'auto' }) });
  selT.addEventListener('change', () => { target = +selT.value; render(); });
  selR.addEventListener('change', () => { rival = +selR.value; render(); });
  pick.append(el('label', { style: { fontSize: '13px', display: 'flex', gap: '6px', alignItems: 'center' } }, el('span', { text: 'I want to join' }), selT),
    el('label', { style: { fontSize: '13px', display: 'flex', gap: '6px', alignItems: 'center' } }, el('span', { text: 'Alternative' }), selR));
  const script = el('div', { 'aria-live': 'polite', style: { fontSize: '14px', lineHeight: '1.55', whiteSpace: 'normal', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--surface-2)' } });
  const advice = el('div', { style: { fontSize: '13px', marginTop: '6px', color: 'var(--text-3)' } });
  root.append(el('div', { style: { fontSize: '15px', fontWeight: '700', marginTop: '14px' }, text: 'Negotiation-script helper' }), sBar, pick, script, advice);

  function years(o) {
    const v = SCHED[o.sched];
    return [0, 1, 2, 3].map((y) => {
      const base = o.base * Math.pow(1 + glob.raise / 100, y);
      return { base, bonus: base * o.bonus / 100, equity: o.equity * v[y] / 100 * Math.pow(1 + glob.growth / 100, y + 1), sign: y === 0 ? o.sign : 0, ben: o.ben };
    });
  }
  const tot = (r) => r.base + r.bonus + r.equity + r.sign + r.ben;
  const k = (x) => (Math.round(x * 10) / 10).toLocaleString() + 'k';

  function render() {
    const data = offers.map((o) => { const ys = years(o); return { o, ys, y: ys.map(tot), sum: ys.reduce((a, r) => a + tot(r), 0) }; });
    const parts = data.map((d) => { const p = { base: 0, bonus: 0, equity: 0, sign: 0, ben: 0 }; d.ys.forEach((r) => Object.keys(p).forEach((key) => { p[key] += r[key]; })); return p; });
    const max = Math.max(1, ...data.map((d) => d.sum));
    const narrow = ctx.narrow, VW = narrow ? 360 : 560, lx = 8, bx = 8, bw = VW - 16, rh = 62, H = 10 + data.length * rh;
    S.setAttribute('viewBox', '0 0 ' + VW + ' ' + H); S.innerHTML = '';
    const best = data.reduce((a, d, i) => (d.sum > data[a].sum ? i : a), 0);
    data.forEach((d, i) => {
      const y = 8 + i * rh;
      S.append(svg('text', { x: lx, y: y + 16, fill: 'var(--text)', style: 'font:700 15px var(--sans)', text: d.o.name + (i === best ? ' ★' : '') }));
      S.append(svg('text', { x: VW - 8, y: y + 16, 'text-anchor': 'end', fill: 'var(--text)', style: 'font:700 15px var(--mono)', text: k(d.sum) + ' / 4 yr' }));
      let x = bx;
      Object.keys(LBL).forEach((key) => { const w = bw * parts[i][key] / max; if (w > 0.5) S.append(svg('rect', { x, y: y + 24, width: w, height: 26, fill: COLORS[key], opacity: 0.88 })); x += w; });
      S.append(svg('rect', { x: bx, y: y + 24, width: bw, height: 26, rx: 4, fill: 'none', stroke: 'var(--border)' }));
    });
    // year table (HTML)
    const cell = { padding: '4px 6px', textAlign: 'right', fontFamily: 'var(--mono)', fontSize: '13px', borderBottom: '1px solid var(--border)' };
    const t = el('table', { style: { borderCollapse: 'collapse', width: '100%' } });
    const hr = el('tr'); ['Total pay per year', 'Year 1', 'Year 2', 'Year 3', 'Year 4'].forEach((h) => hr.append(el('th', { text: h, style: Object.assign({}, cell, { fontFamily: 'var(--sans)' }) }))); t.append(hr);
    data.forEach((d) => { const tr = el('tr'); tr.append(el('td', { text: d.o.name, style: Object.assign({}, cell, { textAlign: 'left', fontFamily: 'var(--sans)', fontWeight: '700' }) })); d.y.forEach((v) => tr.append(el('td', { text: k(v), style: cell }))); t.append(tr); });
    yearTbl.innerHTML = ''; yearTbl.append(t);
    stats.innerHTML = '';
    const cur = data[0];
    data.slice(1).forEach((d) => stats.append(el('span', { class: 'w-stat', style: { fontSize: '13px' }, html: d.o.name + ' vs ' + cur.o.name + ': <b>' + (d.sum >= cur.sum ? '+' : '') + k(d.sum - cur.sum) + '</b> over 4 yr, year 1 <b>' + (d.y[0] >= cur.y[0] ? '+' : '') + k(d.y[0] - cur.y[0]) + '</b>' })));
    const back = data.find((d) => d.o.sched === 'back' && d.o.equity > 0);
    if (back) stats.append(el('span', { class: 'w-stat', style: { fontSize: '13px' }, html: back.o.name + ': <b>' + Math.round(100 * (back.ys[2].equity + back.ys[3].equity) / Math.max(1, back.ys.reduce((a, r) => a + r.equity, 0))) + '%</b> of equity arrives in years 3–4 (a problem if you may leave earlier)' }));
    const eqShare = parts[best].equity / Math.max(1, data[best].sum);
    stats.append(el('span', { class: 'w-stat', style: { fontSize: '13px' }, html: '★ <b>' + data[best].o.name + '</b> pays the most over 4 years' + (eqShare > 0.3 ? ', but ' + Math.round(eqShare * 100) + '% of that is equity, which is not guaranteed. Lower the equity value slider to test it.' : ', and most of it is cash, which is certain.') }));

    // selects
    [selT, selR].forEach((s, si) => { s.innerHTML = ''; offers.forEach((o, i) => { const op = el('option', { value: String(i), text: o.name }); if (i === (si ? rival : target)) op.selected = true; s.append(op); }); });
    sitBtns.forEach(([v, b]) => b.classList.toggle('primary', v === sit));
    const T = data[target], R = data[rival], gap4 = R.sum - T.sum, gap1 = R.y[0] - T.y[0];
    const pT = parts[target], pR = parts[rival];
    const diffs = Object.keys(LBL).map((key) => [key, pR[key] - pT[key]]).sort((a, b) => b[1] - a[1]);
    const lever = diffs[0][1] > 0 ? diffs[0][0] : 'sign';
    const leverText = { base: 'base salary', bonus: 'bonus target', equity: 'equity grant', sign: 'sign-on bonus', ben: 'benefits' }[lever];
    let txt, tip;
    if (target === rival && sit === 'compete') { txt = 'Pick two different packages: the one you want to join and your alternative.'; tip = ''; }
    else if (sit === 'compete') {
      if (gap4 <= 0) { txt = '<b>' + T.o.name + '</b> is already ahead of ' + R.o.name + ' by ' + k(-gap4) + ' over four years. You have no competing-offer argument here; consider the "without one" script, or simply accept.'; tip = 'A weak position for this script. Do not use a weaker offer as leverage: it invites "then take it".'; }
      else {
        txt = '"Thank you again, I am excited about ' + T.o.name + ' and the work is my first choice. I have another offer that comes to about <b>' + k(gap4) + ' more over four years</b>' + (gap1 > 0 ? ' and ' + k(gap1) + ' more in year one' : '') + ', mostly in its <b>' + leverText + '</b>. If you can close that gap, ideally on the ' + leverText + ', I am ready to sign this week."';
        tip = 'A strong, honest ask if the other offer is real: one request with a reason. Largest difference: ' + leverText + ' (' + k(diffs[0][1]) + ' over four years). Say "ready to sign" only if it is true. Ask once, then wait.';
      }
    } else if (sit === 'market') {
      const ask = Math.round(T.o.base * 1.07);
      txt = '"I am very keen to join ' + T.o.name + '. Based on what I found for this level, I was expecting base salary nearer to <b>' + ask + 'k</b> rather than ' + T.o.base + 'k. Is there flexibility there, or on the sign-on bonus?"';
      tip = 'The right script when you have no other offer. The 7% ask is an example of an ordinary request (rule of thumb). Use your own researched figure for the level, not a made-up one.';
    } else if (sit === 'time') {
      txt = '"Thank you for the offer from ' + T.o.name + '. I want to give it a proper answer, and I am finishing other processes this week. Could we extend the deadline to <b>Monday</b>? I will come back to you then either way."';
      tip = 'Use this when you are still comparing and the deadline is short. A specific date and "either way" show good faith. Many companies extend a few days when asked.';
    } else {
      const v = SCHED[T.o.sched];
      txt = '"Thanks for the call today. To confirm what I understood: level <b>[level]</b>, base <b>' + T.o.base + 'k</b>, bonus target <b>' + T.o.bonus + '%</b>, equity grant <b>' + T.o.equity + 'k</b> vesting ' + v.join('/') + ' over four years, and a sign-on bonus of <b>' + T.o.sign + 'k</b> in year one. Could you send the written offer with these terms?"';
      tip = 'Always the right move. Send this by email after every offer call. Anything not in the written offer is not in the offer.';
    }
    script.innerHTML = txt; advice.textContent = tip;
  }

  ctx.onResize(() => { buildTable(); render(); });
  buildTable();
  render();
});
