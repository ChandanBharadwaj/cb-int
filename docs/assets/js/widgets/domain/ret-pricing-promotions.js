/* Promotion stacking sandbox (integer cents) with per-line allocation, best-deal selection, bill credits, and a commission/clawback calculator. */
IA.widget('ret-pricing-promotions', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rpr-style')) document.head.append(el('style', { id: 'w-rpr-style', html: `
.w-rpr-lines { display: grid; gap: 6px; margin: 10px 0; }
.w-rpr-line { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; background: var(--surface-2); }
.w-rpr-line .top { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; color: var(--text); }
.w-rpr-line .top span:last-child { font-family: var(--mono); white-space: nowrap; }
.w-rpr-line .top s { color: var(--text-3); margin-right: 6px; }
.w-rpr-line .top b { color: var(--accent); }
.w-rpr-d { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.w-rpr-d span { font-family: var(--mono); font-size: 11px; padding: 2px 6px; border-radius: 6px; background: var(--accent-soft); color: var(--accent); }
.w-rpr-d span.none { background: transparent; color: var(--text-3); padding-left: 0; }
.w-rpr-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); gap: 8px; }
.w-rpr-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-rpr-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-rpr-h { font-size: 12px; color: var(--accent); font-weight: 700; margin: 14px 0 6px; }
.w-rpr-s { display: block; font-size: 12.5px; color: var(--text-3); margin-bottom: 8px; max-width: 420px; }
.w-rpr-s b { color: var(--text); font-family: var(--mono); }
.w-rpr-s input { width: 100%; }
` }));
  const LINES = [['Phone', 72000, false], ['Case', 4000, true], ['Screen protector', 2000, true]];
  const P = { acc20: true, bogo: false, coupon: true, trade: true, excl: false };
  let day = 180;
  const WINDOW = 120, ACT = 6000;
  const m = (c) => (c / 100).toFixed(2);

  // returns { net: [..], applied: [[{label, cents}]...], total }
  function evaluate(use) {
    const net = LINES.map((l) => l[1]), applied = LINES.map(() => []);
    let seq = 0;
    if (use.acc20) { seq++; LINES.forEach((l, i) => { if (l[2]) { const d = Math.round(net[i] * 0.2); net[i] -= d; applied[i].push([seq + ' · 20% off', d]); } }); }
    if (use.bogo) {
      seq++; let c = -1;
      LINES.forEach((l, i) => { if (l[2] && (c < 0 || net[i] < net[c])) c = i; });
      applied[c].push([seq + ' · cheapest free', net[c]]); net[c] = 0;
    }
    if (use.coupon) {
      seq++; const disc = Math.min(3000, net.reduce((a, b) => a + b, 0)), tot = net.reduce((a, b) => a + b, 0);
      const share = net.map((n) => Math.floor(disc * n / tot)), rem = net.map((n) => (disc * n) % tot);
      let left = disc - share.reduce((a, b) => a + b, 0);
      while (left-- > 0) { let b = 0; rem.forEach((r, i) => { if (r > rem[b]) b = i; }); share[b]++; rem[b] = -1; }
      share.forEach((d, i) => { if (d > 0) { net[i] -= d; applied[i].push([seq + ' · coupon share', d]); } });
    }
    return { net, applied, total: LINES.reduce((s, l, i) => s + l[1] - net[i], 0) };
  }
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Promotions' });
  [['acc20', '20% off accessories'], ['bogo', 'Cheapest accessory free'], ['coupon', '$30 coupon on the order'], ['trade', 'Trade-in: $480 bill credits'], ['excl', 'Coupon is exclusive']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: P[id] ? 'on' : '', 'aria-pressed': String(P[id]) });
    b.addEventListener('click', () => { P[id] = !P[id]; b.classList.toggle('on', P[id]); b.setAttribute('aria-pressed', String(P[id])); draw(); });
    seg.append(b);
  });
  const lines = el('div', { class: 'w-rpr-lines' }), k = el('div', { class: 'w-rpr-k' }), ck = el('div', { class: 'w-rpr-k' });
  const dayB = el('b'), dayI = el('input', { type: 'range', min: 0, max: 180, step: 5, value: day, 'aria-label': 'Day on which the customer cancels the line' });
  dayI.addEventListener('input', () => { day = +dayI.value; draw(); });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Toggle the promotions. Numbers in front of each discount show the order of application. Then move the cancellation slider.' }),
    seg, lines, k,
    el('div', { class: 'w-rpr-h', text: 'Commission on this sale: $60 per activation + 10% of accessory net revenue, clawback window 120 days' }),
    el('label', { class: 'w-rpr-s' }, 'Customer cancels the line ', dayB, dayI), ck), cap);

  function draw() {
    let r, note = '';
    const stackOnly = { acc20: P.acc20, bogo: P.bogo, coupon: false };
    if (P.coupon && P.excl && (P.acc20 || P.bogo)) {
      const a = evaluate(stackOnly), b = evaluate({ coupon: true });
      r = a.total >= b.total ? a : b;
      note = `The coupon is exclusive, so the engine compares two allowed deals: the accessory stack (${m(a.total)} off) and the coupon alone (${m(b.total)} off). It keeps the ${a.total >= b.total ? 'stack' : 'coupon'}. `;
    } else {
      r = evaluate(P);
      const n = [P.acc20, P.bogo, P.coupon].filter(Boolean).length;
      note = n === 0 ? 'No instant promotion is on: every line sells at list price. '
        : n === 1 ? 'One instant promotion applies. '
          : 'The promotions stack in priority order: percentage first, then the free item, then the coupon on what is left. ';
    }
    lines.innerHTML = '';
    LINES.forEach(([name, list], i) => {
      const d = el('div', { class: 'w-rpr-d' });
      if (!r.applied[i].length) d.append(el('span', { class: 'none', text: 'no discount' }));
      r.applied[i].forEach(([label, c]) => d.append(el('span', { text: label + ' −' + m(c) })));
      const price = el('span', {});
      if (r.net[i] !== list) price.append(el('s', { text: m(list) }), el('b', { text: m(r.net[i]) })); else price.textContent = m(list);
      lines.append(el('div', { class: 'w-rpr-line' }, el('div', { class: 'top' }, el('span', { text: name }), price), d));
    });
    const listTot = LINES.reduce((s, l) => s + l[1], 0);
    k.innerHTML = '';
    [[m(listTot), 'list total'], [(r.total ? '−' : '') + m(r.total), 'instant discounts'], [m(listTot - r.total), 'order total before tax'], [P.trade ? '24 × 20.00' : 'none', 'monthly bill credits']]
      .forEach(([v, l]) => k.append(el('div', {}, el('b', { text: v }), l)));
    const coup = r.applied.map((a) => a.find((x) => /coupon/.test(x[0]))).filter(Boolean);
    if (coup.length > 1) note += `The coupon is split in proportion to each line’s remaining price: ${coup.map((x) => m(x[1])).join(' + ')} = ${m(coup.reduce((s, x) => s + x[1], 0))}, with the odd cent given to the line with the largest remainder. `;
    if (P.trade) note += 'The trade-in offer changes nothing at the till: the phone is financed at 30.00 a month and billing adds a 20.00 credit each month for 24 months while the line stays active.';
    // commission
    const accNet = r.net[1] + r.net[2], accCom = Math.round(accNet * 0.1), earned = ACT + accCom;
    const stays = day >= 180, claw = !stays && day <= WINDOW ? ACT : 0;
    dayB.textContent = stays ? 'never (still active)' : 'on day ' + day;
    ck.innerHTML = '';
    [[m(ACT) + ' + ' + m(accCom), 'activation + accessories'], [m(earned), 'earned'], [(claw ? '−' : '') + m(claw), 'clawback'], [m(earned - claw), 'net commission']]
      .forEach(([v, l]) => ck.append(el('div', {}, el('b', { text: v }), l)));
    note += ` Commission: accessories net ${m(accNet)}, so 10% is ${m(accCom)}; ` + (stays ? 'the line stays, so the activation commission stands.'
      : day <= WINDOW ? `the line is cancelled on day ${day}, inside the 120-day window, so the 60.00 activation commission is clawed back.`
        : `the line is cancelled on day ${day}, after the window, so the commission stands.`);
    cap.firstChild.textContent = note;
  }
  draw();
});
