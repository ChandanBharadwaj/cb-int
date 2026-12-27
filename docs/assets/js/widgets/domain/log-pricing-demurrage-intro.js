/* Quote builder: each charge line cycles prepaid -> collect -> not quoted; totals per payer and all-in per box. */
IA.widget('log-pricing-demurrage-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lgci-style')) document.head.append(el('style', { id: 'w-lgci-style', html: `
.w-lgci-r { display: grid; grid-template-columns: 1fr auto 84px; gap: 8px; align-items: center; width: 100%; text-align: left; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); border-radius: 9px; padding: 6px 10px; margin: 4px 0; font: inherit; font-size: 13px; cursor: pointer; }
.w-lgci-r i { font-style: normal; font-size: 11.5px; color: var(--text-3); display: block; }
.w-lgci-r .m { font-family: var(--mono); text-align: right; }
.w-lgci-r .p { font-size: 11.5px; padding: 2px 8px; border-radius: 99px; border: 1px solid var(--accent); color: var(--accent); min-width: 66px; text-align: center; }
.w-lgci-r .p.c { border-color: var(--accent-2); color: var(--accent-2); }
.w-lgci-r.off { opacity: .6; } .w-lgci-r.off .p { border-color: var(--border); color: var(--text-3); }
.w-lgci-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); gap: 8px; margin: 10px 0; }
.w-lgci-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-lgci-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
` }));
  // name, amount, per box?, state 0 prepaid 1 collect 2 not quoted
  const L = [['Base ocean freight', 1800, 1, 0], ['Bunker surcharge', 320, 1, 0], ['Emissions (EU ETS)', 90, 1, 0], ['Peak season', 200, 1, 0], ['Origin terminal handling', 180, 1, 0], ['Destination terminal handling', 260, 1, 1], ['Bill of lading fee', 50, 0, 0]];
  const T = ['prepaid', 'collect', 'not quoted'];
  let n = 2;
  const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const list = el('div'), k = el('div', { class: 'w-lgci-k' }), nb = el('b'), r = el('input', { type: 'range', min: 1, max: 10, value: n, 'aria-label': 'Number of containers' });
  r.addEventListener('input', () => { n = +r.value; draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const rows = L.map((x) => { const b = el('button', { class: 'w-lgci-r', type: 'button', onclick: () => { x[3] = (x[3] + 1) % 3; draw(); } }); list.append(b); return b; });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Click a line to change who pays: prepaid, collect, or left out of the quote. Illustrative prices.' }),
    el('div', { class: 'w-controls' }, el('label', {}, '40-foot boxes: ', nb, r)), list, k, cap);
  function draw() {
    nb.textContent = n; const sum = [0, 0, 0];
    L.forEach(([name, amt, per, st], i) => {
      const v = per ? amt * n : amt; sum[st] += v;
      rows[i].className = 'w-lgci-r' + (st === 2 ? ' off' : ''); rows[i].innerHTML = '';
      rows[i].append(el('span', {}, name, el('i', { text: per ? `${usd(amt)} per box × ${n}` : `${usd(amt)} per bill of lading` })), el('span', { class: 'p' + (st === 1 ? ' c' : ''), text: T[st] }), el('span', { class: 'm', text: usd(v) }));
    });
    const quoted = sum[0] + sum[1], base = L[0][3] === 2 ? 0 : L[0][1] * n;
    k.innerHTML = '';
    [[usd(sum[0]), 'invoice at origin'], [usd(sum[1]), 'invoice at destination'], [usd(quoted), 'all-in quoted'], [usd(quoted / n), 'per box'], [quoted ? Math.round(base / quoted * 100) + '%' : 'n/a', 'share of base freight']].forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    cap.firstChild.textContent = sum[2] ? `${usd(sum[2])} is not in the quote but may still be charged. That is how a cheap-looking quote turns into a dispute: always list what is excluded.`
      : `The shipper pays ${usd(sum[0])} at origin, the consignee pays ${usd(sum[1])} at destination, usually before release. Only charges per box grow with the number of boxes; the document fee does not.`;
  }
  draw();
});
