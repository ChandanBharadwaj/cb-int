/* Store P&L and funnel simulator: traffic x conversion x basket -> sales -> gross profit -> store contribution, with accessory attach. */
IA.widget('ret-how-retail-works', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rhw-style')) document.head.append(el('style', { id: 'w-rhw-style', html: `
.w-rhw-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin-bottom: 12px; }
.w-rhw-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-rhw-ctl label b { color: var(--text); font-family: var(--mono); }
.w-rhw-ctl input { width: 100%; }
.w-rhw-rows { display: grid; gap: 5px; }
.w-rhw-row { display: grid; grid-template-columns: 104px minmax(0, 1fr) 78px; gap: 8px; align-items: center; font-size: 12.5px; }
.w-rhw-row span:first-child { color: var(--text-3); }
.w-rhw-row span:last-child { font-family: var(--mono); text-align: right; color: var(--text); }
.w-rhw-track { height: 16px; border-radius: 5px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; }
.w-rhw-fill { height: 100%; background: var(--accent); opacity: .85; }
.w-rhw-fill.cost { background: var(--text-3); opacity: .55; }
.w-rhw-fill.ok { background: var(--ok); }
.w-rhw-fill.err { background: var(--err); }
.w-rhw-h { font-size: 12px; color: var(--accent); font-weight: 700; margin: 10px 0 4px; }
.w-rhw-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-top: 12px; }
.w-rhw-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rhw-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
` }));
  const ACC_PRICE = 50, ACC_MARGIN = 0.6;
  const S = { traffic: 4000, conv: 25, basket: 180, margin: 20, attach: 30, rent: 12000, labour: 22000 };
  const usd = (v) => (v < 0 ? '−$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  const UNIT = { traffic: (v) => v.toLocaleString('en-US'), conv: (v) => v + '%', basket: usd, margin: (v) => v + '%', attach: (v) => v + '%', rent: usd, labour: usd };
  const mk = (key, label, min, max, step) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = UNIT[key](S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const funnel = el('div', { class: 'w-rhw-rows' }), pl = el('div', { class: 'w-rhw-rows' }), k = el('div', { class: 'w-rhw-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Drag any slider. One month, one store. An attached accessory bundle is $50 at 60% margin.' }),
    el('div', { class: 'w-rhw-ctl' },
      mk('traffic', 'Traffic (visitors)', 1000, 8000, 100),
      mk('conv', 'Conversion', 5, 50, 1),
      mk('basket', 'Basket before accessories', 60, 400, 10),
      mk('margin', 'Margin on that basket', 5, 45, 1),
      mk('attach', 'Accessory attach rate', 0, 100, 5),
      mk('rent', 'Rent', 4000, 30000, 500),
      mk('labour', 'Labour', 8000, 50000, 500)),
    el('div', { class: 'w-rhw-h', text: 'Funnel' }), funnel,
    el('div', { class: 'w-rhw-h', text: 'Store P&L' }), pl, k), cap);

  const row = (label, value, max, cls, text) => el('div', { class: 'w-rhw-row' },
    el('span', { text: label }),
    el('div', { class: 'w-rhw-track' }, el('div', { class: 'w-rhw-fill ' + (cls || ''), style: { width: Math.max(0, Math.min(100, 100 * Math.abs(value) / (max || 1))) + '%' } })),
    el('span', { text }));

  function calc(s) {
    const tx = Math.round(s.traffic * s.conv / 100);
    const base = tx * s.basket, acc = tx * s.attach / 100 * ACC_PRICE;
    const sales = base + acc, gp = base * s.margin / 100 + acc * ACC_MARGIN;
    return { tx, base, acc, sales, gp, contrib: gp - s.rent - s.labour };
  }
  function render() {
    const r = calc(S), r0 = calc(Object.assign({}, S, { attach: 0 }));
    funnel.innerHTML = ''; pl.innerHTML = ''; k.innerHTML = '';
    funnel.append(row('Visitors', S.traffic, S.traffic, '', S.traffic.toLocaleString('en-US')),
      row('Transactions', r.tx, S.traffic, '', r.tx.toLocaleString('en-US')),
      row('With accessory', r.tx * S.attach / 100, S.traffic, '', Math.round(r.tx * S.attach / 100).toLocaleString('en-US')));
    const m = Math.max(r.sales, 1);
    pl.append(row('Sales', r.sales, m, '', usd(r.sales)),
      row('Cost of goods', r.sales - r.gp, m, 'cost', usd(-(r.sales - r.gp))),
      row('Gross profit', r.gp, m, '', usd(r.gp)),
      row('Rent', S.rent, m, 'cost', usd(-S.rent)),
      row('Labour', S.labour, m, 'cost', usd(-S.labour)),
      row('Contribution', r.contrib, m, r.contrib >= 0 ? 'ok' : 'err', usd(r.contrib)));
    const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
    [[usd(r.tx ? r.sales / r.tx : 0), 'avg transaction'], [pct(r.gp, r.sales), 'blended margin'], [pct(r.contrib, r.sales), 'contribution / sales'], [usd(r.contrib - r0.contrib), 'profit from attach']]
      .forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    const dS = r.sales - r0.sales, dP = r.contrib - r0.contrib;
    let t = `${S.traffic.toLocaleString('en-US')} visitors × ${S.conv}% = ${r.tx.toLocaleString('en-US')} transactions. Sales ${usd(r.sales)}, gross profit ${usd(r.gp)} (${pct(r.gp, r.sales)}). After rent and labour the store ${r.contrib >= 0 ? 'contributes ' + usd(r.contrib) : 'loses ' + usd(-r.contrib)}. `;
    t += S.attach > 0
      ? `Accessories add ${usd(dS)} of sales but ${usd(dP)} of profit: ${pct(dS, r0.sales)} more sales, and every attach dollar keeps 60 cents because rent and labour are already paid.`
      : 'With no accessories attached, the store lives on the thin device margin alone. Raise the attach rate to see the difference.';
    cap.className = 'caption' + (r.contrib < 0 ? ' err' : '');
    cap.firstChild.textContent = t;
  }
  render();
});
