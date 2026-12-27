/* An insurer's year: premium, attritional loss ratio and one cat event, without and with a cat XoL cover. */
IA.widget('re-insurance-basics', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reib-style')) document.head.append(el('style', { id: 'w-reib-style', html: `
.w-reib-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px 18px; margin-bottom: 12px; }
.w-reib-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-reib-sl label b { color: var(--text); font-family: var(--mono); }
.w-reib-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; }
.w-reib-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); min-width: 0; }
.w-reib-c h5 { margin: 0 0 6px; font-size: 13px; }
.w-reib-c.ri { border-color: var(--accent); }
.w-reib-t { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; font-size: 12.5px; }
.w-reib-t span:nth-child(even) { font-family: var(--mono); text-align: right; }
.w-reib-bar { position: relative; height: 16px; margin: 8px 0 2px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
.w-reib-bar i { display: block; height: 100%; background: var(--ok); transition: width .3s; }
.w-reib-bar.bad i { background: var(--err); }
.w-reib-bar u { position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; background: var(--text); }
.w-reib-k { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-3); }
.w-reib-k b { color: var(--text); font-family: var(--mono); }
` }));
  const S = { prem: 100, alr: 60, cat: 40 };
  const EXP = 30, CAPF = 0.4, RETF = 0.1, LIMF = 0.4, PRICEF = 0.04;
  const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  function slider(key, label, min, max, step, unit) {
    const out = el('b', { text: S[key] + unit });
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; out.textContent = S[key] + unit; render(); });
    return el('label', {}, label + ' ', out, inp);
  }
  const sl = el('div', { class: 'w-reib-sl' },
    slider('prem', 'Premium earned', 50, 500, 10, 'm'),
    slider('alr', 'Attritional loss ratio', 40, 80, 1, '%'),
    slider('cat', 'Catastrophe event', 0, 200, 5, 'm'));
  const grid = el('div', { class: 'w-reib-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Drag the sliders' }), sl, grid, cap));

  function card(title, cls, r) {
    const w = Math.min(100, r.cr / 2);                       // bar spans 0..200%, marker at 100%
    return el('div', { class: 'w-reib-c ' + cls },
      el('h5', { text: title }),
      el('div', { class: 'w-reib-t' },
        el('span', { text: 'Premium' }), el('span', { text: f1(r.prem) }),
        el('span', { text: 'Attritional losses' }), el('span', { text: '−' + f1(r.att) }),
        el('span', { text: 'Catastrophe kept' }), el('span', { text: '−' + f1(r.catNet) }),
        el('span', { text: 'Expenses (30%)' }), el('span', { text: '−' + f1(r.exp) }),
        el('span', { html: '<b>Underwriting result</b>' }), el('span', { html: '<b>' + (r.res < 0 ? '−' : '+') + f1(Math.abs(r.res)) + '</b>' })),
      el('div', { class: 'w-reib-bar' + (r.cr > 100 ? ' bad' : '') }, el('i', { style: { width: w + '%' } }), el('u')),
      el('div', { class: 'w-reib-k' }, el('span', { html: 'Combined ratio <b>' + f1(r.cr) + '%</b>' }), el('span', { text: '▲ 100%' })),
      el('div', { class: 'w-reib-k' }, el('span', { html: 'Capital ' + f1(r.capital) + 'm → <b>' + f1(r.capital + Math.min(0, r.res)) + 'm</b>' }), el('span', { html: 'hit <b>' + f1(r.hit) + '%</b>' })));
  }
  function render() {
    const P = S.prem, att = P * S.alr / 100, exp = P * EXP / 100, capital = P * CAPF;
    const ret = P * RETF, lim = P * LIMF, price = P * PRICEF;
    const rec = Math.min(Math.max(S.cat - ret, 0), lim);
    const mk = (prem, catNet) => { const res = prem - att - catNet - exp; return { prem, att, catNet, exp, res, cr: (att + catNet + exp) / prem * 100, capital, hit: Math.max(0, -res) / capital * 100 }; };
    const g = mk(P, S.cat), n = mk(P - price, S.cat - rec);
    grid.innerHTML = '';
    grid.append(card('Without reinsurance', '', g), card(`With cover ${f1(lim)}m xs ${f1(ret)}m (price ${f1(price)}m)`, 'ri', n));
    let t;
    if (S.cat === 0) t = `Quiet year. The cover pays nothing and still costs ${f1(price)}m, so the net combined ratio is ${f1(n.cr - g.cr)} points worse. That is the price of protection.`;
    else if (rec === 0) t = `The event (${S.cat}m) is below the retention of ${f1(ret)}m. The insurer keeps all of it and has also paid ${f1(price)}m for the cover.`;
    else if (S.cat > ret + lim) t = `The event is bigger than the top of the cover (${f1(ret + lim)}m). The reinsurer pays its full ${f1(lim)}m; the insurer keeps the first ${f1(ret)}m and everything above the top: ${f1(S.cat - rec)}m in total.`;
    else t = `The reinsurer pays ${f1(rec)}m of the ${S.cat}m event; the insurer keeps the first ${f1(ret)}m. The capital hit falls from ${f1(g.hit)}% to ${f1(n.hit)}%.`;
    if (g.hit >= 100) t += ' Without the cover this year wipes out the capital: the insurer is insolvent.';
    cap.firstChild.textContent = t;
  }
  render();
});
