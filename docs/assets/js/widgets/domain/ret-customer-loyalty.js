/* Points liability simulator: earn lots, redeem oldest first, expire after 12 months, breakage estimate, deferred revenue. Integer cents. */
IA.widget('ret-customer-loyalty', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rcl-style')) document.head.append(el('style', { id: 'w-rcl-style', html: `
.w-rcl-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.w-rcl-btns .btn { font-size: 12.5px; padding: 5px 9px; }
.w-rcl-s { display: block; font-size: 12.5px; color: var(--text-3); max-width: 420px; margin-bottom: 10px; }
.w-rcl-s b { font-family: var(--mono); color: var(--text); }
.w-rcl-s input { width: 100%; }
.w-rcl-h { font-size: 12px; font-weight: 700; color: var(--accent); margin: 12px 0 6px; }
.w-rcl-lots { display: grid; gap: 6px; }
.w-rcl-lot { display: grid; grid-template-columns: 92px 1fr; gap: 8px; align-items: center; font-size: 11.5px; color: var(--text-3); }
.w-rcl-lot b { display: block; color: var(--text); font-size: 12px; }
.w-rcl-bar { display: flex; height: 22px; border: 1px solid var(--border); border-radius: 7px; overflow: hidden; background: var(--surface-2); font-family: var(--mono); font-size: 10.5px; }
.w-rcl-bar div { display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; min-width: 0; color: var(--on-accent); }
.w-rcl-bar .rc-u { background: var(--accent); } .w-rcl-bar .rc-l { background: var(--ok); } .w-rcl-bar .rc-g { background: var(--border); color: var(--text); }
.w-rcl-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--text-3); margin-top: 6px; }
.w-rcl-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
.w-rcl-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; }
.w-rcl-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rcl-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-rcl-k div.li { border-color: var(--accent); } .w-rcl-k div.li b { color: var(--accent); }
.w-rcl-eq { font-family: var(--mono); font-size: 12px; color: var(--text-3); margin-top: 8px; overflow-wrap: anywhere; }
.w-rcl-log { list-style: none; margin: 0; padding: 0; font-size: 12px; color: var(--text-3); }
.w-rcl-log li { padding: 3px 0; border-top: 1px solid var(--border); display: flex; justify-content: space-between; gap: 10px; }
.w-rcl-log li:first-child { border-top: 0; color: var(--text); }
.w-rcl-log span:last-child { font-family: var(--mono); white-space: nowrap; }
` }));
  const SALE = 100000, PTS = 10000, BURN = 4000, LIFE = 12;       // cents, points per sale, points per reward, months
  let S;
  const m = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const n = (x) => x.toLocaleString('en-US');
  const left = (l) => l.pts - l.used - l.gone;
  // liability of one lot: the original allocation, less the share already recognised under today's estimate
  function owed(l) {
    if (left(l) === 0) return 0;
    const exp = Math.max(l.used, Math.min(l.pts * (1 - S.brk / 100), l.used + left(l)));
    return Math.round(l.alloc * (1 - l.used / exp));
  }
  const liability = () => S.lots.reduce((s, l) => s + owed(l), 0);
  const balance = () => S.lots.reduce((s, l) => s + left(l), 0);

  const btns = el('div', { class: 'w-rcl-btns' });
  const B = (t, fn, c) => { const b = el('button', { class: 'btn' + (c || ''), text: t, onclick: fn }); btns.append(b); return b; };
  B('Sell goods for 1,000.00', sell);
  const bBurn = B('Redeem 4,000 points', burn);
  B('3 months pass', pass);
  const bDup = B('Deliver the last event again', dup);
  B('↺ Reset', reset, ' primary');
  const brkB = el('b'), brkI = el('input', { type: 'range', min: 0, max: 50, step: 5, 'aria-label': 'Breakage estimate in percent' });
  brkI.addEventListener('input', () => {
    const before = liability(); S.brk = +brkI.value; const d = liability() - before;
    draw(`Estimate changed to ${S.brk}% breakage. Past sales keep their original split, but the part already earned is recalculated: the liability moves by ${d < 0 ? '−' : '+'}${m(Math.abs(d))} and points revenue by the opposite amount. New sales will use the new estimate for their split.`);
  });
  const lots = el('div', { class: 'w-rcl-lots' }), k = el('div', { class: 'w-rcl-k' }), eq = el('div', { class: 'w-rcl-eq' }), log = el('ul', { class: 'w-rcl-log' });
  const leg = el('div', { class: 'w-rcl-leg' });
  [['var(--accent)', 'redeemed'], ['var(--ok)', 'still usable'], ['var(--border)', 'expired']].forEach(([c, t]) => leg.append(el('span', {}, el('i', { style: { background: c } }), t)));
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Press the buttons in any order. Rule: 10 points per 1.00 spent, 1 point = 0.01, points live 12 months, oldest are spent first.' }),
    btns, el('label', { class: 'w-rcl-s' }, 'Breakage estimate (points never used) ', brkB, brkI), k, eq,
    el('div', { class: 'w-rcl-h', text: 'Points by batch' }), lots, leg, el('div', { class: 'w-rcl-h', text: 'Ledger, newest first' }), log), cap);

  function post(text, pts) { S.seq++; S.log.unshift([`#${S.seq} · month ${S.t} · ${text}`, pts]); S.last = text; }
  function sell() {
    const ssp = PTS * (1 - S.brk / 100);                          // one point is one cent
    const alloc = Math.round(SALE * ssp / (SALE + ssp));
    S.cash += SALE; S.goods += SALE - alloc;
    S.lots.push({ pts: PTS, used: 0, gone: 0, alloc, born: S.t });
    post('EARN', PTS);
    draw(`Cash 1,000.00 came in and ${n(PTS)} points were promised. With ${S.brk}% breakage the points’ own price is ${m(ssp)}, so their share is 1,000.00 × ${m(ssp)} ÷ ${m(SALE + ssp)} = ${m(alloc)}. That part is not revenue yet: it becomes a liability. The other ${m(SALE - alloc)} is goods revenue today.`);
  }
  function burn() {
    if (balance() < BURN) return;
    const before = liability(); let need = BURN, from = 0;
    S.lots.forEach((l) => { const t = Math.min(need, left(l)); if (t > 0) { l.used += t; need -= t; from++; } });
    post('REDEEM', -BURN);
    const d = before - liability(), hot = S.lots.some((l) => left(l) > 0 && l.used >= l.pts * (1 - S.brk / 100));
    draw(`4,000 points were spent on goods worth 40.00, taken from ${from === 1 ? 'the oldest usable batch' : 'the ' + from + ' oldest usable batches'}. No cash moves. ${m(d)} of the liability turns into points revenue, because that promise is now kept.`
      + (hot ? ' Warning: a batch has already been used as much as you ever expected, yet points remain. The breakage estimate is too high.' : ''));
  }
  function pass() {
    const before = liability(); S.t += 3; let gone = 0;
    S.lots.forEach((l) => { if (left(l) > 0 && S.t - l.born >= LIFE) { gone += left(l); l.gone += left(l); } });
    if (gone) post('EXPIRE', -gone);
    const d = before - liability();
    draw(gone ? `Month ${S.t}. ${n(gone)} points passed their date and expired. Nobody can claim them any more, so the ${m(d)} still held for that batch becomes revenue. That is breakage seen in reality, after being an estimate for a year.`
      : `Month ${S.t}. Nothing reached its expiry date. Time alone changes neither points nor money.`);
  }
  function dup() {
    if (!S.last) return;
    draw(`The message broker delivered ${S.last} event #${S.seq} a second time. The ledger already holds an entry with that key, so the insert does nothing. Balance and liability are unchanged. Without the unique key, points and liability would now be wrong.`);
  }
  function reset() {
    S = { t: 0, brk: 20, cash: 0, goods: 0, lots: [], log: [], last: '', seq: 0 };
    brkI.value = 20;
    draw('Nothing has been sold yet. Start with a sale and look at how the 1,000.00 is split.');
  }
  function draw(text) {
    const L = liability(), pr = S.cash - S.goods - L;
    brkB.textContent = S.brk + '%';
    bBurn.disabled = balance() < BURN; bDup.disabled = !S.last;
    k.innerHTML = '';
    [[n(balance()), 'points outstanding'], [m(L), 'liability (deferred revenue)', 'li'], [m(S.goods), 'goods revenue'], [m(pr), 'points revenue']]
      .forEach(([v, l, c]) => k.append(el('div', { class: c || '' }, el('b', { text: v }), l)));
    eq.textContent = `cash ${m(S.cash)} = ${m(S.goods)} goods + ${m(pr)} points + ${m(L)} liability`;
    lots.innerHTML = '';
    if (!S.lots.length) lots.append(el('div', { class: 'tiny', text: 'No batches yet.' }));
    S.lots.slice(-6).forEach((l) => {
      const bar = el('div', { class: 'w-rcl-bar', role: 'img', 'aria-label': `${l.used} redeemed, ${left(l)} usable, ${l.gone} expired` });
      [['rc-u', l.used], ['rc-l', left(l)], ['rc-g', l.gone]].forEach(([c, v]) => { if (v > 0) bar.append(el('div', { class: c, style: { width: 100 * v / l.pts + '%' }, text: n(v) })); });
      const rest = l.born + LIFE - S.t;
      lots.append(el('div', { class: 'w-rcl-lot' }, el('span', {}, el('b', { text: 'month ' + l.born }), l.gone ? 'expired' : left(l) === 0 ? 'fully used' : `${rest} months left`), bar));
    });
    log.innerHTML = '';
    if (!S.log.length) log.append(el('li', {}, el('span', { text: 'empty' }), el('span', { text: '0' })));
    S.log.slice(0, 5).forEach(([t, p]) => log.append(el('li', {}, el('span', { text: t }), el('span', { text: (p > 0 ? '+' : '−') + n(Math.abs(p)) }))));
    cap.firstChild.textContent = text;
  }
  reset();
});
