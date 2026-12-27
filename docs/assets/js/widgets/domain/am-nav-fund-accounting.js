/* Daily NAV builder: holdings, accruals, a purchase or redemption, and a stale foreign price showing dilution. */
IA.widget('am-nav-fund-accounting', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amn-style')) document.head.append(el('style', { id: 'w-amn-style', html: `
.w-amn-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px 14px; margin-bottom: 8px; }
.w-amn-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-amn-ctl label b { color: var(--text); font-family: var(--mono); }
.w-amn-ctl input { width: 100%; }
.w-amn-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.w-amn-tb td { padding: 4px 4px; border-bottom: 1px solid var(--border); }
.w-amn-tb td:last-child { text-align: right; font-family: var(--mono); white-space: nowrap; }
.w-amn-tb tr.tot td { font-weight: 700; border-top: 2px solid var(--text-3); }
.w-amn-tb tr.nav td { color: var(--accent); font-weight: 700; font-size: 14px; }
.w-amn-tb tr.neg td:last-child { color: var(--err); }
.w-amn-tb tr.stale td:first-child::after { content: ' stale'; color: var(--err); font-size: 11px; font-weight: 600; }
.w-amn-box { margin-top: 10px; border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); font-size: 13px; }
.w-amn-box b { font-family: var(--mono); }
.w-amn-box .bad { color: var(--err); font-weight: 600; } .w-amn-box .good { color: var(--ok); font-weight: 600; }
` }));
  const S = { pa: 60, move: 2, flow: 1000, fair: false };
  const QA = 600000, QB = 300000, PB = 98.5, QC = 500000, PC = 65.8, CASH = 1850000, RECV = 215000, FEES = 42500, PAY = 472500, SH = 4000000;
  const usd = (v, d = 0) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const mk = (key, label, min, max, step, fmt) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = fmt(S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Price used for the foreign stock' });
  const bS = el('button', { text: 'Use stale local close' }), bF = el('button', { text: 'Use fair value' });
  bS.addEventListener('click', () => { S.fair = false; render(); }); bF.addEventListener('click', () => { S.fair = true; render(); });
  seg.append(bS, bF);
  const tb = el('table', { class: 'w-amn-tb' }), box = el('div', { class: 'w-amn-box' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Move the sliders, then switch between the stale close and fair value for the foreign stock.' }),
    el('div', { class: 'w-amn-ctl' },
      mk('pa', 'US stock closing price', 50, 70, 0.5, (v) => '$' + v.toFixed(2)),
      mk('move', 'Market move since the foreign close', -4, 4, 0.5, (v) => (v > 0 ? '+' : '') + v + '%'),
      mk('flow', 'Today’s investor order ($ thousands)', -3000, 3000, 250, (v) => (v >= 0 ? 'buy ' : 'redeem ') + usd(Math.abs(v) * 1000))),
    seg, el('div', { style: { height: '10px' } }), tb, box), cap);

  function navWith(pc) {
    const assets = QA * S.pa + QB * PB + QC * pc + CASH + RECV;
    const net = assets - FEES - PAY;
    return { net, nav: net / SH };
  }
  function render() {
    bS.classList.toggle('on', !S.fair); bF.classList.toggle('on', S.fair);
    bS.setAttribute('aria-pressed', String(!S.fair)); bF.setAttribute('aria-pressed', String(S.fair));
    const fairPc = PC * (1 + S.move / 100), usedPc = S.fair ? fairPc : PC;
    const used = navWith(usedPc), fair = navWith(fairPc);
    const nav = Math.round(used.nav * 100) / 100, fairNav = Math.round(fair.nav * 100) / 100;
    const stale = !S.fair && S.move !== 0;
    const row = (l, v, cls) => el('tr', { class: cls || '' }, el('td', { text: l }), el('td', { text: v }));
    tb.innerHTML = '';
    tb.append(
      row(`US stock: 600,000 × $${S.pa.toFixed(2)}`, usd(QA * S.pa)),
      row('Bond: 300,000 × $98.50', usd(QB * PB)),
      row(`Foreign stock: 500,000 × $${usedPc.toFixed(2)}`, usd(QC * usedPc), stale ? 'stale' : ''),
      row('Cash', usd(CASH)), row('Income receivable (accrued)', usd(RECV)),
      row('Accrued fees', usd(-FEES), 'neg'), row('Other payables', usd(-PAY), 'neg'),
      row('Net assets', usd(used.net), 'tot'),
      row('÷ shares outstanding', SH.toLocaleString('en-US')),
      row('NAV per share', '$' + nav.toFixed(2), 'nav'));
    const amt = S.flow * 1000, shares = amt / nav, fairShares = amt / fairNav;
    const transfer = shares * fairNav - amt;   // value moved from existing holders to the dealer (+) or back (−)
    box.innerHTML = '';
    if (amt === 0) box.append('No order today: shares outstanding stay at 4,000,000.');
    else {
      box.append(el('div', { html: `${amt > 0 ? 'Purchase' : 'Redemption'} of <b>${usd(Math.abs(amt))}</b> at NAV <b>$${nav.toFixed(2)}</b> → <b>${Math.abs(shares).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</b> shares ${amt > 0 ? 'created' : 'cancelled'}. Tomorrow’s shares outstanding: <b>${(SH + shares).toLocaleString('en-US', { maximumFractionDigits: 3 })}</b>.` }));
      if (stale && Math.abs(transfer) >= 0.5) box.append(el('div', { class: transfer > 0 ? 'bad' : 'good', style: { marginTop: '6px' }, html: `At the fair NAV of $${fairNav.toFixed(2)} it would be ${Math.abs(fairShares).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} shares. ${transfer > 0 ? 'Existing shareholders lose' : 'Existing shareholders gain'} about ${usd(Math.abs(transfer))} ${transfer > 0 ? 'to' : 'from'} this investor.` }));
    }
    cap.firstChild.textContent = stale
      ? `The foreign market closed hours ago and prices have since moved ${S.move > 0 ? '+' : ''}${S.move}%. The NAV of $${nav.toFixed(2)} uses the old close; a fair estimate is $${fairNav.toFixed(2)}. Anyone who knows this can deal at a price that is predictably ${fairNav > nav ? 'too low' : 'too high'}, and the difference comes out of the other shareholders. Switch to fair value to remove it.`
      : `NAV = (assets − liabilities) ÷ shares = ${usd(used.net)} ÷ 4,000,000 = $${nav.toFixed(2)}. Today's order is priced at this NAV and does not change it: cash and shares move together, starting with tomorrow's calculation.`;
  }
  render();
});
