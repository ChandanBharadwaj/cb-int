/* Distribution waterfall: proceeds fill four tiers in order; terms are adjustable. */
IA.widget('am-private-markets', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ampm-style')) document.head.append(el('style', { id: 'w-ampm-style', html: `
.w-ampm-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 8px 14px; margin-bottom: 8px; }
.w-ampm-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-ampm-ctl label b { color: var(--text); font-family: var(--mono); }
.w-ampm-ctl input { width: 100%; }
.w-ampm-seg { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 12.5px; color: var(--text-3); margin: 4px 0 12px; }
.w-ampm-tier { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 7px 10px; font-size: 12.5px; }
.w-ampm-tier.dry { opacity: .5; }
.w-ampm-h { display: flex; justify-content: space-between; gap: 8px; } .w-ampm-h b:last-child { font-family: var(--mono); }
.w-ampm-bar { display: flex; height: 16px; margin: 5px 0 3px; border: 1px solid var(--border); border-radius: 6px; overflow: hidden; background: var(--surface); }
.w-ampm-bar i { display: block; height: 100%; transition: width .25s; } .w-ampm-bar .lp { background: var(--accent); } .w-ampm-bar .gp { background: var(--k-edge); }
.w-ampm-sub { color: var(--text-3); font-size: 11.5px; }
.w-ampm-dn { text-align: center; color: var(--text-3); font-size: 11.5px; line-height: 1.5; font-family: var(--mono); }
.w-ampm-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin-top: 12px; }
.w-ampm-k div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; font-size: 12px; color: var(--text-3); }
.w-ampm-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
.w-ampm-lg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin: 0 4px 0 10px; }
` }));
  const S = { p: 200, y: 4, h: 8, k: 20, c: 1 };
  const mk = (key, label, min, max, step, fmt) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = fmt(S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Catch-up' });
  const bs = [[0, 'none'], [0.5, '50%'], [1, '100%']].map(([v, t]) => { const b = el('button', { text: t }); b.addEventListener('click', () => { S.c = v; render(); }); seg.append(b); return [v, b]; });
  const tiers = el('div'), kv = el('div', { class: 'w-ampm-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' } }, 'LPs paid in 100 on day one. Drag the sliders and watch the cash run down.', el('span', { class: 'w-ampm-lg', html: '<i style="background:var(--accent)"></i>investors (LP)<i style="background:var(--k-edge)"></i>manager (GP)' })),
    el('div', { class: 'w-ampm-ctl' }, mk('p', 'Sale proceeds', 40, 400, 10, String), mk('y', 'Years held', 1, 10, 1, String), mk('h', 'Preferred return', 0, 12, 1, (v) => v + '%'), mk('k', 'Carry', 10, 30, 5, (v) => v + '%')),
    el('div', { class: 'w-ampm-seg' }, 'GP catch-up', seg), tiers, kv), cap);
  const f = (v) => v.toFixed(2);
  function render() {
    bs.forEach(([v, b]) => { b.classList.toggle('on', v === S.c); b.setAttribute('aria-pressed', String(v === S.c)); });
    const k = S.k / 100, due = 100 * (Math.pow(1 + S.h / 100, S.y) - 1);
    let left = S.p; const cap1 = Math.min(left, 100); left -= cap1;
    const pref = Math.min(left, due); left -= pref;
    const cuDue = S.c ? due * k / (S.c - k) : 0, cu = Math.min(left, cuDue); left -= cu;
    const rows = [
      ['1. Return of capital', cap1, 100, cap1, 0, 'LPs get back the 100 they paid in'],
      ['2. Preferred return', pref, due, pref, 0, `${S.h}% a year for ${S.y} year${S.y > 1 ? 's' : ''}, compounded = ${f(due)}`],
      ['3. Catch-up', cu, cuDue, cu * (1 - S.c), cu * S.c, S.c ? `GP takes ${S.c * 100}% of this tier until it holds ${S.k}% of all profit so far (needs ${f(cuDue)})` : 'not in these terms: a hard hurdle'],
      ['4. Final split', left, left, left * (1 - k), left * k, `${100 - S.k} / ${S.k} on everything that remains`]
    ];
    tiers.innerHTML = ''; let run = S.p;
    rows.forEach(([n, amt, need, lp, gp, sub], i) => {
      const w = need > 1e-9 ? amt / need * 100 : 0;
      if (i) tiers.append(el('div', { class: 'w-ampm-dn', text: `↓ ${f(run)} left` }));
      tiers.append(el('div', { class: 'w-ampm-tier' + (amt < 1e-9 ? ' dry' : '') }, el('div', { class: 'w-ampm-h' }, el('b', { text: n }), el('b', { text: f(amt) })), el('div', { class: 'w-ampm-bar' }, el('i', { class: 'lp', style: { width: (amt ? w * lp / amt : 0) + '%' } }), el('i', { class: 'gp', style: { width: (amt ? w * gp / amt : 0) + '%' } })), el('div', { class: 'w-ampm-sub', text: sub })));
      run -= amt;
    });
    const gp = rows.reduce((s, r) => s + r[4], 0), lp = S.p - gp, profit = S.p - 100, irr = Math.pow(lp / 100, 1 / S.y) - 1;
    kv.innerHTML = [['LP receives', f(lp)], ['GP carry', f(gp)], ['GP share of profit', profit > 0 ? (gp / profit * 100).toFixed(1) + '%' : '–'], ['LP multiple', (lp / 100).toFixed(2) + '×'], ['LP IRR', (irr * 100).toFixed(1).replace('-', '−') + '%']].map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('');
    cap.firstChild.textContent = S.p < 100 ? `The fund lost money. LPs get all ${S.p} and the GP earns no carry. It still collected its management fee along the way.`
      : S.p <= 100 + due + 1e-9 ? `The LP has not yet earned ${S.h}% a year: it needs ${f(100 + due)} and there is ${S.p}. No carry. Notice that holding longer raises the bar.`
      : S.c && cu < cuDue - 1e-9 ? `The hurdle is cleared but the catch-up is only partly filled, so the GP holds ${(gp / profit * 100).toFixed(1)}% of the profit, not ${S.k}%. In this zone ${S.c === 1 ? 'every' : 'half of every'} extra unit goes to the GP.`
      : S.c ? `The catch-up is complete. The GP holds exactly ${S.k}% of the ${f(profit)} profit, as if there had been no hurdle at all. The hurdle decided the order of payment, not the final share.`
      : `Without a catch-up the GP earns ${S.k}% only on profit above the hurdle: ${f(gp)}, or ${(gp / profit * 100).toFixed(1)}% of all profit. Switch to 100% to see what the catch-up clause is worth.`;
  }
  render();
});
