/* Instalment + trade-in calculator with a "cancel at month N" slider: balance due and credits forfeited. */
IA.widget('tel-devices-credit-fraud', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tdc-style')) document.head.append(el('style', { id: 'w-tdc-style', html: `
.w-tdc-c { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin: 10px 0; }
.w-tdc-c label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-tdc-c label b { color: var(--text); font-family: var(--mono); }
.w-tdc-c input { width: 100%; }
.w-tdc-row { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; font-size: 12.5px; color: var(--text-3); }
.w-tdc-m { display: grid; gap: 2px; margin: 10px 0 2px; }
.w-tdc-m i { display: block; height: 18px; border-radius: 3px; background: var(--accent); }
.w-tdc-m i.due { background: var(--err); opacity: .75; }
.w-tdc-m.cr i { height: 9px; background: var(--ok); }
.w-tdc-m.cr i.due { background: var(--surface-2); border: 1px dashed var(--border); opacity: 1; }
.w-tdc-lg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-3); margin-bottom: 8px; }
.w-tdc-lg span::before { content: ''; display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; background: var(--accent); }
.w-tdc-lg span.d::before { background: var(--err); } .w-tdc-lg span.g::before { background: var(--ok); } .w-tdc-lg span.f::before { background: var(--surface-2); border: 1px dashed var(--border); }
.w-tdc-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.w-tdc-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-tdc-k b { display: block; font-family: var(--mono); font-size: 16px; color: var(--text); }
.w-tdc-k div.bad b { color: var(--err); }
` }));
  const CLASS = { A: ['Class A · $0 down', 0], B: ['Class B · 25% down', 25], C: ['Class C · 50% down', 50] };
  const S = { price: 960, cls: 'A', term: 24, trade: 480, n: 10 };
  const usd = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mkSeg = (label, opts, key) => {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, t]) => {
      const b = el('button', { text: t, class: v === S[key] ? 'on' : '', 'aria-pressed': String(v === S[key]) });
      b.addEventListener('click', () => { S[key] = v; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
      seg.append(b);
    });
    return seg;
  };
  const outs = {};
  const rng = (key, label, min, max, step, f) => {
    const b = el('b', { text: f(S[key]) }), i = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    i.addEventListener('input', () => { S[key] = +i.value; b.textContent = f(S[key]); draw(); });
    outs[key] = { b, i, f };
    return el('label', {}, label + ' ', b, i);
  };
  const loanBar = el('div', { class: 'w-tdc-m', role: 'img' }), crBar = el('div', { class: 'w-tdc-m cr', role: 'img' }), tiles = el('div', { class: 'w-tdc-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Set up the deal, then drag “Cancel after month” to see what is owed and what is lost. Class names and down-payment percentages are illustrative.' }),
    el('div', { class: 'w-tdc-row' }, mkSeg('Credit class', Object.entries(CLASS).map(([k, v]) => [k, v[0]]), 'cls'), mkSeg('Term', [[24, '24 months'], [36, '36 months']], 'term')),
    el('div', { class: 'w-tdc-c' }, rng('price', 'Device price', 400, 1400, 20, (v) => '$' + v), rng('trade', 'Trade-in credit', 0, 800, 20, (v) => '$' + v), rng('n', 'Cancel after month', 0, 36, 1, (v) => String(v))),
    loanBar, crBar,
    el('div', { class: 'w-tdc-lg' }, el('span', { text: 'instalments paid' }), el('span', { class: 'd', text: 'loan balance due at once' }), el('span', { class: 'g', text: 'credits received' }), el('span', { class: 'f', text: 'credits forfeited' })),
    tiles), cap);

  function draw() {
    const T = S.term;
    if (S.n > T) S.n = T;
    outs.n.i.max = T; outs.n.i.value = S.n; outs.n.b.textContent = String(S.n);
    const price = S.price * 100, down = Math.round(price * CLASS[S.cls][1] / 100), fin = price - down;
    const reg = Math.floor(fin / T), last = fin - reg * (T - 1);
    const paid = S.n === T ? fin : reg * S.n, bal = fin - paid;
    const trade = S.trade * 100, cr = Math.floor(trade / T), got = S.n === T ? trade : cr * S.n, lost = trade - got;
    [loanBar, crBar].forEach((bar) => { bar.innerHTML = ''; bar.style.gridTemplateColumns = `repeat(${T}, minmax(0, 1fr))`; for (let m = 1; m <= T; m++) bar.append(el('i', { class: m > S.n ? 'due' : '' })); });
    loanBar.setAttribute('aria-label', `${S.n} of ${T} instalments paid`);
    crBar.setAttribute('aria-label', `${S.n} of ${T} monthly credits received`);
    tiles.innerHTML = '';
    [[usd(down), 'down payment today', ''], [usd(reg), `instalment × ${T - 1}, last ${usd(last)}`, ''], [usd(cr), 'trade-in credit / month', ''], [usd(reg - cr), 'net device cost / month', ''],
      [usd(bal), 'loan balance due on cancel', bal > 0 ? 'bad' : ''], [usd(lost), 'trade-in credit forfeited', lost > 0 ? 'bad' : '']]
      .forEach(([v, l, c]) => tiles.append(el('div', { class: c }, el('b', { text: v }), l)));
    cap.firstChild.textContent = S.n >= T
      ? `The customer stayed the full ${T} months: the loan of ${usd(fin)} is repaid and the whole ${usd(trade)} trade-in value was received. Nothing is owed and nothing is lost.`
      : `Cancelling after month ${S.n}: ${usd(paid)} of the ${usd(fin)} loan is paid, so ${usd(bal)} falls due on the final bill. Only ${usd(got)} of the ${usd(trade)} trade-in value arrived; the remaining ${usd(lost)} is forfeited. Leaving costs ${usd(bal)} in cash now, and the old phone turned out to be worth ${usd(got)}.`;
  }
  draw();
});
