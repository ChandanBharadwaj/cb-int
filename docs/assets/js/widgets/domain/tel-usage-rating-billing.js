/* Bill builder: itemised bill with live proration for a new customer or a mid-cycle plan change (30-day cycle). */
IA.widget('tel-usage-rating-billing', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tub-style')) document.head.append(el('style', { id: 'w-tub-style', html: `
.w-tub-c { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; margin: 10px 0; }
.w-tub-c label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-tub-c label b { color: var(--text); font-family: var(--mono); }
.w-tub-c input[type=range] { width: 100%; }
.w-tub-c select { width: 100%; font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); }
.w-tub-c .ck { display: flex; align-items: center; gap: 6px; color: var(--text); }
.w-tub-bar { display: flex; height: 16px; border-radius: 6px; overflow: hidden; border: 1px solid var(--border); margin: 4px 0 2px; }
.w-tub-bar i { display: block; background: var(--surface-2); } .w-tub-bar i.b { background: var(--accent); }
.w-tub-t { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
.w-tub-t td { padding: 4px 6px; border-top: 1px solid var(--border); vertical-align: top; }
.w-tub-t td:last-child { font-family: var(--mono); text-align: right; white-space: nowrap; }
.w-tub-t .tiny { display: block; }
.w-tub-t tr.cr td:last-child { color: var(--ok); }
.w-tub-t tr.pr td { background: var(--accent-soft); }
.w-tub-t tr.tot td { font-weight: 700; border-top: 2px solid var(--text-3); }
` }));
  const PLANS = { Basic: 3000, Plus: 4000, Premium: 5000 }; // cents per line per month
  const CYCLE = 30, DEVICE = 80000, TERM = 24, CONNECT = 3500, AUTOPAY = 500, TAXPCT = 10;
  const S = { mode: 'new', lines: 2, oldPlan: 'Basic', plan: 'Plus', day: 19, autopay: true, device: true, incl: false };
  const usd = (c) => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
  const pro = (monthly, days) => Math.round(monthly * days / CYCLE);

  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Scenario' });
  [['new', 'New customer joins'], ['chg', 'Existing customer changes plan']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === S.mode ? 'on' : '', 'aria-pressed': String(id === S.mode) });
    b.addEventListener('click', () => { S.mode = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  const sel = (key, label) => {
    const s = el('select', { 'aria-label': label });
    Object.entries(PLANS).forEach(([n, p]) => s.append(el('option', { value: n, text: `${n} · $${p / 100}/line` })));
    s.value = S[key]; s.addEventListener('change', () => { S[key] = s.value; draw(); });
    return el('label', {}, label, s);
  };
  const rng = (key, label, min, max, f) => {
    const b = el('b', { text: f(S[key]) }), i = el('input', { type: 'range', min, max, step: 1, value: S[key], 'aria-label': label });
    i.addEventListener('input', () => { S[key] = +i.value; b.textContent = f(S[key]); draw(); });
    return el('label', {}, label + ' ', b, i);
  };
  const chk = (key, label) => {
    const i = el('input', { type: 'checkbox' }); i.checked = S[key];
    i.addEventListener('change', () => { S[key] = i.checked; draw(); });
    return el('label', { class: 'ck' }, i, label);
  };
  const oldSel = sel('oldPlan', 'Old plan');
  const ctl = el('div', { class: 'w-tub-c' }, rng('lines', 'Lines', 1, 5, (v) => String(v)), oldSel, sel('plan', 'Plan'),
    rng('day', 'Day of the 30-day cycle', 1, 30, (v) => 'day ' + v), chk('autopay', 'Autopay discount ($5/line)'), chk('device', 'One $800 phone on 24 instalments'), chk('incl', 'Taxes and fees included in price'));
  const bar = el('div', { class: 'w-tub-bar', role: 'img' }), barcap = el('div', { class: 'tiny' }), tbl = el('table', { class: 'w-tub-t' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a scenario and change the inputs. Highlighted rows are prorated for a partial cycle.' }), seg, ctl, bar, barcap, tbl), cap);

  function draw() {
    oldSel.style.display = S.mode === 'chg' ? '' : 'none';
    const n = S.lines, price = PLANS[S.plan] * n, old = PLANS[S.oldPlan] * n, rem = CYCLE - S.day + 1;
    bar.innerHTML = ''; bar.append(el('i', { style: { width: ((S.day - 1) / CYCLE * 100) + '%' } }), el('i', { class: 'b', style: { width: (rem / CYCLE * 100) + '%' } }));
    bar.setAttribute('aria-label', `${rem} of 30 days remain in the cycle`);
    barcap.textContent = `Current cycle: ${S.day - 1} days before ${S.mode === 'new' ? 'joining' : 'the change'}, ${rem} days from day ${S.day} to day 30 (coloured).`;
    const rows = []; // [label, period, cents, class]
    let service = 0;
    if (S.mode === 'chg') {
      const cr = -pro(old, rem), ch = pro(price, rem);
      rows.push([`${S.oldPlan} plan, unused days credit`, `days ${S.day}–30 · ${usd(old)} × ${rem}/30 · already billed in advance last month`, cr, 'pr cr']);
      rows.push([`${S.plan} plan, partial period`, `days ${S.day}–30 · ${usd(price)} × ${rem}/30`, ch, 'pr']);
      service += cr + ch;
    } else {
      const ch = pro(price, rem);
      rows.push([`${S.plan} plan, partial period`, `days ${S.day}–30 · ${usd(price)} × ${rem}/30 · in arrears`, ch, 'pr']);
      rows.push([`Connection charge × ${n}`, 'one-time', CONNECT * n, '']);
      service += ch + CONNECT * n;
    }
    rows.push([`${S.plan} plan × ${n} line${n > 1 ? 's' : ''}`, 'next cycle, days 1–30 · in advance', price, '']); service += price;
    if (S.autopay) { rows.push(['Autopay discount', `next cycle · $5 × ${n}`, -AUTOPAY * n, 'cr']); service -= AUTOPAY * n; }
    let equip = 0;
    if (S.device) { equip = Math.round(DEVICE / TERM); rows.push(['Phone instalment 1 of 24', '$800.00 ÷ 24 · no interest · not prorated', equip, '']); }
    const tax = S.incl ? 0 : Math.round(service * TAXPCT / 100);
    rows.push(['Taxes, fees and surcharges', S.incl ? 'included in the plan price: the operator still calculates and remits them' : `illustrative ${TAXPCT}% of service charges; real rates depend on the address`, tax, '']);
    const total = service + equip + tax;
    tbl.innerHTML = '';
    rows.forEach(([l, p, c, cls]) => tbl.append(el('tr', { class: cls }, el('td', {}, l, el('span', { class: 'tiny', text: p })), el('td', { text: usd(c) }))));
    tbl.append(el('tr', { class: 'tot' }, el('td', { text: 'Amount due' }), el('td', { text: usd(total) })));
    const steady = price - (S.autopay ? AUTOPAY * n : 0) + equip + (S.incl ? 0 : Math.round((price - (S.autopay ? AUTOPAY * n : 0)) * TAXPCT / 100));
    cap.firstChild.textContent = S.mode === 'new'
      ? `Joining on day ${S.day} means ${rem} days of the current cycle are billed in arrears (${usd(pro(price, rem))}) on top of a full cycle in advance (${usd(price)}). This bill is ${usd(total)}; from the next one the customer pays about ${usd(steady)}. Same plan, two very different numbers: that is the first-bill surprise.`
      : `The old plan was already paid for the whole cycle, so ${rem} unused days are credited (${usd(pro(old, rem))}) and ${rem} days of the new plan are charged (${usd(pro(price, rem))}): net ${usd(pro(price, rem) - pro(old, rem))}. Add the next cycle in advance and this bill is ${usd(total)}; later bills settle at about ${usd(steady)}.`;
  }
  draw();
});
