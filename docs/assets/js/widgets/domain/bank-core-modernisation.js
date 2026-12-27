/* Migration journey simulator: approach + wave size -> phases with system of record per capability, exposure, errors, cost, way back. */
IA.widget('bank-core-modernisation', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bcm-style')) document.head.append(el('style', { id: 'w-bcm-style', html: `
.w-bcm-p { height: 8px; border-radius: 4px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; margin: 4px 0 10px; } .w-bcm-p i { display: block; height: 100%; background: var(--accent); }
.w-bcm-h { display: flex; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 700; color: var(--text); } .w-bcm-h span { font-family: var(--mono); font-weight: 400; font-size: 12.5px; color: var(--text-3); white-space: nowrap; }
.w-bcm-t { display: grid; gap: 4px; margin-bottom: 10px; }
.w-bcm-t div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 8px; align-items: center; font-size: 13px; color: var(--text-2); }
.w-bcm-t b { font-size: 12.5px; font-weight: 600; border: 1px solid var(--border); border-radius: 7px; padding: 4px 8px; color: var(--text); background: linear-gradient(90deg, color-mix(in srgb, var(--accent-2) 30%, var(--surface)) var(--n), var(--surface-2) var(--n)); }
.w-bcm-t b.chg { border-color: var(--accent); }
.w-bcm-m { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 6px; }
.w-bcm-m div { border: 1px solid var(--border); border-radius: 9px; padding: 6px 9px; background: var(--surface-2); font-size: 12px; color: var(--text-3); }
.w-bcm-m b { display: block; font-family: var(--mono); font-size: 14px; color: var(--text); } .w-bcm-m .hi { border-color: var(--err); } .w-bcm-m .lo { border-color: var(--ok); }
` }));
  const TOTAL = 2e6, R0 = 0.004, LEARN = 0.6, fmt = (x) => Math.round(x).toLocaleString('en-US');
  const CAPS = ['API used by channels', 'Balance display', 'Product catalogue', 'Savings accounts', 'Current accounts', 'Feed to the general ledger'];
  const A = { prog: 'Progressive waves', big: 'One big switch', green: 'New bank beside the old' };
  let ap = 'prog', wave = 10, at = 0, fail = false, plan = [];
  // each phase: name, months, share on new core, new share per capability, accounts exposed now, wrong now, way back, monthly cost, text
  function build() {
    const P = [], add = (n, mo, share, caps, exp, wrong, back, cost, d, f) => P.push({ n, mo, share, caps, exp, wrong, back, cost, d, f });
    const OLD = [0, 0, 0, 0, 0, 0];
    add('Today', 0, 0, OLD, 0, 0, 'not needed', 10, 'The old core owns everything. It works, changes slowly and costs 10 units a month.', 'A fault in the old core hits everybody, but the operators have seen most of them before.');
    if (ap === 'prog') {
      add('Facade and translation', 4, 0, [1, 0, 0, 0, 0, 0], 0, 0, 'minutes: route past the facade', 13, 'All channels call one API. The old core still answers. The bank now controls who calls it.', 'The facade is a new single point of failure. Switch callers back to the direct path. No balance was touched.');
      add('Events and read models', 5, 0, [1, 1, 0, 0, 0, 0], 0, 0, 'minutes: read from the old core again', 15, 'Changes of the old core are published. Balances on the screen come from a copy that states its age. Payments still ask the old core.', 'Screens show an old balance. Annoying, not dangerous, because decisions about cover use the owner.');
      add('Product catalogue moves', 4, 0, [1, 1, 1, 0, 0, 0], 0, 0, 'days: publish terms from the old side', 18, 'Rates and terms are now defined on the new side and sent to the old core. The first ownership has moved, and no account has.', 'A wrong rate would reach both cores. Four-eyes release and a comparison of each published rate limit that.');
      add('Shadow run', 5, 0, [1, 1, 1, 0, 0, 0], 0, 0, 'not needed: nobody sees the numbers', 20, 'The new core calculates every account in parallel, over at least one interest run. Differences are explained or fixed. The old core remains the owner.', 'A failure here is a gift. It is found by the bank and not by a customer.');
      const k = Math.ceil(100 / wave);
      for (let i = 0; i < k; i++) {
        const before = Math.min(1, i * wave / 100), s = Math.min(1, (i + 1) * wave / 100), size = (s - before) * TOTAL, w = size * R0 * LEARN ** i;
        add(`Wave ${i + 1} of ${k}`, 2, s, [1, 1, 1, Math.min(1, s * 2), Math.max(0, s * 2 - 1), s], size, w, s >= 1 ? 'until the first interest run, then forward only' : 'this wave: hours, until its first interest run', 20,
          `${fmt(size)} accounts change their owner tonight. About ${fmt(w)} show a wrong result. The causes are fixed before the next wave${i === 0 ? ', which is why the first group should be small and friendly' : ''}.`,
          `${fmt(size)} accounts are affected${s < 1 ? ', the others do not notice' : ''}. Before the first interest run: route them back and replay the few postings.`);
      }
      add('Old core retired', 3, 1, [1, 1, 1, 1, 1, 1], 0, 0, 'none, and none needed', 7, 'No writes, no reads, archive tested, contract ended. Cost falls to 7 units a month only now.', 'A forgotten yearly job looks for the old core. The archive and an inventory of interfaces are the protection.');
    } else if (ap === 'big') {
      add('Build and rehearse', 20, 0, OLD, 0, 0, 'not needed', 17, 'The new core is built and filled with test copies. Customers see nothing, and the bank learns nothing from real use.', 'Delay is the usual fault. Pressure grows, and tests at the end are cut.');
      add('Freeze', 1, 0, OLD, TOTAL, 0, 'possible until Sunday evening', 18, 'No product changes. The final data load runs and is reconciled.', 'Stop and try again in three months. This option exists only if somebody is allowed to choose it.');
      add('Switch weekend', 1, 1, [1, 1, 1, 1, 1, 1], TOTAL, TOTAL * R0, 'hours, then practically none', 20, `All ${fmt(TOTAL)} accounts change their owner in one night. The same 0.40% error rate as in a first wave now means ${fmt(TOTAL * R0)} wrong results on one Monday.`, `All ${fmt(TOTAL)} customers are affected at once, and support is overloaded. By Monday noon there are payments on the new core that the old one has never seen.`);
      add('Stabilise', 4, 1, [1, 1, 1, 1, 1, 1], TOTAL, 0, 'none: forward only', 20, 'Errors are corrected while everybody uses the system. The old core is kept for questions.', 'Every fix goes to all customers at once.');
      add('Old core retired', 2, 1, [1, 1, 1, 1, 1, 1], 0, 0, 'none, and none needed', 7, 'Shortest time with two cores. The price was one night with everything at stake.', 'A forgotten yearly job looks for the old core.');
    } else {
      add('Build the new bank', 10, 0, OLD, 0, 0, 'close the project', 15, 'A separate platform with few products and no history. Fast, because nothing has to be moved.', 'Only the budget suffers.');
      add('New customers only', 12, 0.05, [0.05, 0.05, 0.05, 0.05, 0.05, 0.05], TOTAL * 0.05, TOTAL * 0.05 * R0, 'new customers only', 18, 'New customers open accounts on the new platform. Here that is 5% of today’s number. Two brands, two operations, two feeds to the ledger.', 'Only the new customers are affected.');
      add('Two banks for ever?', 24, 0.15, [0.15, 0.15, 0.15, 0.15, 0.15, 0.15], TOTAL * 0.1, TOTAL * 0.1 * R0 * LEARN, 'new customers only', 18, 'After two more years most customers still live on the old core. Moving them needs the same mapping, shadow run and waves as before. The speedboat did not replace the ship.', 'The new side can fail alone. The old one is as old as before.');
    }
    plan = P;
  }
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Approach' });
  Object.entries(A).forEach(([k, t]) => {
    const b = el('button', { type: 'button', text: t, class: k === ap ? 'on' : '', 'aria-pressed': String(k === ap) });
    b.addEventListener('click', () => { ap = k; at = 0; fail = false; [...seg.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); build(); draw(); });
    seg.append(b);
  });
  const sel = el('select', { 'aria-label': 'Wave size' }, [5, 10, 20, 25, 50].map((w) => el('option', { value: w, text: w + '% per wave' })));
  sel.value = wave; sel.addEventListener('change', () => { wave = +sel.value; at = 0; fail = false; build(); draw(); });
  const lab = el('label', {}, 'Wave size', sel);
  const back = el('button', { type: 'button', class: 'btn', text: '← Back' }), next = el('button', { type: 'button', class: 'btn primary' }), end = el('button', { type: 'button', class: 'btn', text: 'To the end »' }), what = el('button', { type: 'button', class: 'btn', text: 'What if it fails here?' });
  const go = (n) => { at = Math.max(0, Math.min(plan.length - 1, n)); fail = false; draw(); };
  back.addEventListener('click', () => go(at - 1)); next.addEventListener('click', () => go(at === plan.length - 1 ? 0 : at + 1)); end.addEventListener('click', () => go(plan.length - 1));
  what.addEventListener('click', () => { fail = !fail; draw(); });
  const head = el('div', { class: 'w-bcm-h' }), bar = el('i'), tab = el('div', { class: 'w-bcm-t' }), met = el('div', { class: 'w-bcm-m' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'w-controls' }, seg, lab), head, el('div', { class: 'w-bcm-p' }, bar), tab, met, el('div', { class: 'w-controls', style: { margin: '12px 0 0' } }, back, next, end, what)), cap);

  function draw() {
    const p = plan[at], prev = plan[Math.max(0, at - 1)], sofar = plan.slice(0, at + 1);
    const months = sofar.reduce((a, x) => a + x.mo, 0), cost = sofar.reduce((a, x) => a + x.mo * x.cost, 0), wrong = sofar.reduce((a, x) => a + x.wrong, 0), worst = Math.max(...sofar.map((x) => x.exp));
    lab.style.display = ap === 'prog' ? '' : 'none';
    head.innerHTML = ''; head.append(p.n, el('span', { text: `step ${at + 1}/${plan.length}, month ${months}` }));
    bar.style.width = (at / (plan.length - 1) * 100) + '%';
    tab.innerHTML = '';
    CAPS.forEach((c, i) => {
      const n = p.caps[i], t = n === 0 ? 'Old core' : n >= 1 ? (i === 1 && p.share < 1 ? 'Copy, fed by events' : i === 0 && p.share < 1 ? 'Facade' : 'New core') : `per account: ${Math.round(n * 100)}% new`;
      tab.append(el('div', {}, el('span', { text: c }), el('b', { style: `--n: ${n * 100}%`, class: at && n !== prev.caps[i] ? 'chg' : '', text: t })));
    });
    met.innerHTML = '';
    [['accounts on the new core', fmt(p.share * TOTAL), ''], ['accounts exposed in this step', fmt(p.exp), p.exp >= TOTAL / 2 ? 'hi' : p.exp === 0 ? 'lo' : ''], ['wrong results so far', fmt(wrong), wrong >= 5000 ? 'hi' : ''], ['cost units so far', fmt(cost), '']].forEach(([l, v, c]) => met.append(el('div', { class: c }, el('b', { text: v }), l)));
    met.append(el('div', { style: { gridColumn: '1 / -1' } }, el('b', { style: { fontFamily: 'inherit', fontSize: '13px' }, text: p.back }), 'way back'));
    back.disabled = at === 0; end.disabled = at === plan.length - 1; next.textContent = at === plan.length - 1 ? '↺ Start again' : 'Next step →';
    what.setAttribute('aria-pressed', String(fail)); what.classList.toggle('primary', fail);
    let t = fail ? 'If it fails here: ' + p.f : p.d;
    if (!fail && at === plan.length - 1) t += ` Total: ${months} months, ${fmt(cost)} cost units, ${fmt(wrong)} wrong results, at most ${fmt(worst)} accounts exposed in one step. ` + (ap === 'prog' ? (wave <= 5 ? 'Very small waves are safe and slow: two cores are paid for a long time. Compare with 20%.' : wave >= 50 ? 'Two huge waves are nearly a big switch. Compare with 10%.' : 'Now try another wave size or the big switch.') : ap === 'big' ? 'Compare with progressive waves of 10%.' : 'And the old core still runs. Compare with the other two.');
    cap.className = 'caption' + (fail ? (p.exp >= TOTAL / 2 ? ' err' : ' warn') : at === plan.length - 1 && ap !== 'green' ? ' ok' : '');
    cap.firstChild.textContent = t;
  }
  build(); draw();
});
