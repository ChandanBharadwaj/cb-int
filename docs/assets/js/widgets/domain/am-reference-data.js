/* Corporate-action applier (split, dividend, merger) on one position, plus an ISIN check-digit validator. */
IA.widget('am-reference-data', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amr-style')) document.head.append(el('style', { id: 'w-amr-style', html: `
.w-amr-tb { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
.w-amr-tb th, .w-amr-tb td { padding: 5px 4px; border-bottom: 1px solid var(--border); text-align: right; }
.w-amr-tb th:first-child, .w-amr-tb td:first-child { text-align: left; }
.w-amr-tb th { color: var(--text-3); font-size: 11.5px; font-weight: 600; }
.w-amr-tb td { font-family: var(--mono); }
.w-amr-tb td.ch { color: var(--accent); font-weight: 700; }
.w-amr-log { font-size: 12.5px; margin: 8px 0 0; padding-left: 18px; color: var(--text-3); }
.w-amr-isin { margin-top: 16px; border-top: 1px solid var(--border); padding-top: 12px; }
.w-amr-isin input { font-family: var(--mono); font-size: 14px; padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); width: 100%; max-width: 220px; text-transform: uppercase; }
.w-amr-out { font-family: var(--mono); font-size: 12px; margin-top: 8px; overflow-wrap: anywhere; color: var(--text); }
.w-amr-out .ok { color: var(--ok); font-weight: 700; } .w-amr-out .no { color: var(--err); font-weight: 700; }
@media (max-width: 480px) { .w-amr-tb { font-size: 11px; } }
` }));
  const START = { sec: 'ACME', qty: 1000, px: 100, cost: 80000, cash: 0 };
  let cur, prev, done, log;
  const EV = {
    split: ['2-for-1 split', (p) => ({ ...p, qty: p.qty * 2, px: p.px / 2 }), 'Split: twice the shares at half the price. Market value and total cost are unchanged, so cost per share halves. Nothing was gained or lost.'],
    div: ['Cash dividend $1.00/share', (p) => ({ ...p, px: p.px - 1, cash: p.cash + p.qty * 1 }), 'Dividend: cash arrives and the share price opens lower by about the dividend on ex-date. Value moved from the share into cash; cost basis is untouched.'],
    merger: ['Merger: 0.5 NEWCO per share', (p) => ({ ...p, sec: 'NEWCO', qty: p.qty * 0.5, px: p.px * 2 }), 'Stock merger: the old security disappears and is replaced by NEWCO at the exchange ratio. The total cost carries over to the new shares, so no gain is realised.']
  };
  const tb = el('table', { class: 'w-amr-tb' }), logEl = el('ol', { class: 'w-amr-log' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btns = {};
  const ctl = el('div', { class: 'w-controls' });
  Object.keys(EV).forEach((k) => { const b = el('button', { class: 'btn', text: EV[k][0] }); b.addEventListener('click', () => { prev = cur; cur = EV[k][1](cur); done.add(k); log.push(EV[k][0]); draw(EV[k][2]); }); btns[k] = b; ctl.append(b); });
  const reset = el('button', { class: 'btn', text: '↺ Reset' }); reset.addEventListener('click', init); ctl.append(reset);
  const f = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  function draw(text) {
    const rows = [['Security', (p) => p.sec], ['Quantity', (p) => f(p.qty, 0)], ['Market price', (p) => f(p.px, 2)], ['Market value', (p) => f(p.qty * p.px, 0)],
      ['Cost per share', (p) => f(p.cost / p.qty, 2)], ['Total cost', (p) => f(p.cost, 0)], ['Cash received', (p) => f(p.cash, 0)], ['Value + cash', (p) => f(p.qty * p.px + p.cash, 0)]];
    tb.innerHTML = ''; tb.append(el('tr', {}, el('th', { text: '' }), el('th', { text: 'Before' }), el('th', { text: 'After' })));
    rows.forEach(([l, fn]) => { const a = fn(prev), b = fn(cur); tb.append(el('tr', {}, el('td', { text: l }), el('td', { text: a }), el('td', { class: a !== b ? 'ch' : '', text: b }))); });
    Object.keys(btns).forEach((k) => { btns[k].disabled = done.has(k); });
    logEl.innerHTML = ''; log.forEach((l) => logEl.append(el('li', { text: l })));
    cap.firstChild.textContent = text;
  }
  function init() { cur = { ...START }; prev = cur; done = new Set(); log = []; draw('1,000 ACME shares bought at $80, now priced at $100. Apply an event and compare the columns: changed values are highlighted. “Value + cash” never changes, because these events move value around without creating it.'); }

  // ISIN validator
  const inp = el('input', { value: 'US12345A1094', maxlength: 12, 'aria-label': 'ISIN to validate', spellcheck: 'false' });
  const out = el('div', { class: 'w-amr-out', 'aria-live': 'polite' });
  function check() {
    const s = inp.value.toUpperCase().trim();
    if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(s)) { out.innerHTML = '<span class="no">Format:</span> 2 letters (country) + 9 letters or digits + 1 check digit = 12 characters.'; return; }
    const digits = s.slice(0, 11).split('').map((c) => /[0-9]/.test(c) ? c : String(c.charCodeAt(0) - 55)).join('');
    let sum = 0, dbl = true; const parts = [];
    for (let i = digits.length - 1; i >= 0; i--) { let d = +digits[i]; if (dbl) { d *= 2; if (d > 9) d -= 9; } parts.unshift(d); sum += d; dbl = !dbl; }
    const cd = (10 - sum % 10) % 10, ok = cd === +s[11];
    out.innerHTML = `letters → numbers: ${digits}<br>double every 2nd digit from the right: ${parts.join(' ')}<br>sum = ${sum} → check digit = (10 − ${sum % 10}) mod 10 = <b>${cd}</b><br>` +
      (ok ? `<span class="ok">Valid</span>: the 12th character is ${s[11]}.` : `<span class="no">Invalid</span>: the 12th character is ${s[11]}, expected ${cd}.`);
  }
  inp.addEventListener('input', check);
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Click an event to apply it to the position. Each can be applied once, in any order.' }),
    ctl, tb, logEl,
    el('div', { class: 'w-amr-isin' }, el('div', { class: 'kicker', text: 'ISIN check digit' }),
      el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Edit the identifier (a made-up one is pre-filled). Try swapping two characters.' }), inp, out)), cap);
  init(); check();
});
