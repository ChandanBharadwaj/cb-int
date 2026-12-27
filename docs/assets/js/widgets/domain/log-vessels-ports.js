/* Schedule-delay propagation over a rotation, with recovery actions and their cost. All numbers illustrative. */
IA.widget('log-vessels-ports', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lvp-style')) document.head.append(el('style', { id: 'w-lvp-style', html: `
.w-lvp-act { display: grid; grid-template-columns: repeat(auto-fit, minmax(235px, 1fr)); gap: 8px; margin-bottom: 12px; }
.w-lvp-act label { display: flex; gap: 8px; align-items: flex-start; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 7px 10px; font-size: 13px; cursor: pointer; }
.w-lvp-act label.on { border-color: var(--accent); background: var(--accent-soft); }
.w-lvp-act .tiny { display: block; } .w-lvp-act input[type=range] { width: 100%; }
.w-lvp-row { display: grid; grid-template-columns: 118px 1fr 58px; gap: 4px 9px; align-items: center; padding: 6px 0; border-top: 1px solid var(--border); font-size: 13px; }
.w-lvp-row .tiny { display: block; }
.w-lvp-b { position: relative; height: 17px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
.w-lvp-b i { position: absolute; left: 0; top: 0; height: 100%; background: var(--warn); transition: width .35s; }
.w-lvp-b i.g { background: var(--text-3); opacity: .35; } .w-lvp-b i.bad { background: var(--err); }
.w-lvp-row .n { font-family: var(--mono); text-align: right; } .w-lvp-row.off { opacity: .6; }
.w-lvp-note { grid-column: 1 / -1; font-size: 12px; color: var(--text-3); } .w-lvp-note.err { color: var(--err); } .w-lvp-note.ok { color: var(--ok); }
.w-lvp-m { display: grid; grid-template-columns: repeat(auto-fit, minmax(125px, 1fr)); gap: 8px; margin-top: 10px; }
.w-lvp-m div { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 6px 9px; font-size: 11.5px; color: var(--text-3); text-align: center; }
.w-lvp-m b { display: block; font-family: var(--mono); font-size: 17px; color: var(--text); }
.w-lvp-m .ok b { color: var(--ok); } .w-lvp-m .err b { color: var(--err); }
@media (max-width: 480px) { .w-lvp-row { grid-template-columns: 96px 1fr 50px; } }
${ctx.reduced ? '.w-lvp-b i { transition: none; }' : ''}
` }));
  // port, miles from the previous port, schedule buffer on that leg (h), hours in port, import boxes that feel the delay
  const P = [
    ['A', 'load port', 0, 0, 30, 0], ['B', 'load port', 640, 2, 24, 0], ['C', 'hub', 1600, 4, 24, 0],
    ['D', 'main import port', 8000, 20, 40, 2500], ['E', 'small import port', 320, 2, 30, 400], ['F', 'import port', 480, 2, 24, 1200],
    ['A', 'next round', 9600, 20, 0, 1000]
  ];
  const PLAN = 16, BOXDAY = 50, FUEL = 600, SLACK = 30, HOLD = 24, FEEDER_BOXES = 600, DIRECT_DF = 600, CUT = 16;
  const NOTHING = { hold: false, v: 16, cut: false, omit: false };
  let delay = 40, A = { ...NOTHING };
  const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');

  function sim(d0, a) {
    const rows = []; let late = d0, act = 0, box = 0, ranSpeed = PLAN;
    P.forEach(([p, role, miles, buf, , boxes], i) => {
      let seaPlan = miles / PLAN + buf, sea = miles / PLAN;                    // planned slot and sailing hours at 16 knots
      if (i === 4 && a.omit) { rows.push({ p, role, omitted: true }); return; }
      if (i === 5 && a.omit) { seaPlan = 320 / PLAN + 2 + 30 + 480 / PLAN + 2; sea = DIRECT_DF / PLAN; }   // straight from D to F
      if (i === 3 && a.v > PLAN) {                                              // sail only as fast as needed to be on time
        const need = miles / Math.max(1, seaPlan - late);
        ranSpeed = seaPlan - late <= 0 ? a.v : Math.min(a.v, Math.max(PLAN, need));
        sea = miles / ranSpeed;
        const tons = (v) => miles / v / 24 * 100 * (v / 16) ** 3;
        act += (tons(ranSpeed) - tons(PLAN)) * FUEL;
      }
      if (i > 0) late = Math.max(0, late + sea - seaPlan);
      const r = { p, role, late, boxes };
      if (i === 2) {
        const allow = SLACK + (a.hold ? HOLD : 0); r.missed = late > allow; r.saved = a.hold && late > SLACK && !r.missed;
        if (a.hold) act += 60000;
        if (r.missed) box += FEEDER_BOXES * 7 * BOXDAY;
      }
      box += boxes * late / 24 * BOXDAY;
      rows.push(r);
      if (i === 3 && a.cut) { late -= CUT; act += 300 * 250; }                  // the hours are won for the next port
      if (i === 3 && a.omit) act += 400 * 350;
    });
    return { rows, act, box, total: act + box, ranSpeed };
  }

  const dr = el('input', { type: 'range', min: '0', max: '96', step: '4', value: '40', 'aria-label': 'Delay at port A in hours' }), dv = el('b');
  const vr = el('input', { type: 'range', min: '16', max: '20', step: '1', value: '16', 'aria-label': 'Speed on the leg from C to D' }), vv = el('b');
  const acts = el('div', { class: 'w-lvp-act' }), rows = el('div'), money = el('div', { class: 'w-lvp-m' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const checks = {};
  const check = (id, title, sub) => {
    const c = el('input', { type: 'checkbox' }), l = el('label', {}, c, el('span', {}, title, el('span', { class: 'tiny', text: sub })));
    c.addEventListener('change', () => { A[id] = c.checked; draw(); });
    checks[id] = [c, l]; return l;
  };
  const speed = el('label', {}, el('span', { style: { width: '100%' } }, 'Speed C to D: ', vv, vr, el('span', { class: 'tiny', text: '8,000 miles; extra fuel at $600 a tonne' })));
  acts.append(check('hold', 'Hold the feeder at C', 'up to 24 h, $60,000'), speed,
    check('cut', 'Cut and run at D', 'leave 16 h early; 300 exports wait, $75,000'), check('omit', 'Omit port E', '400 boxes go by truck from D, $140,000'));
  dr.addEventListener('input', () => { delay = +dr.value; draw(); });
  vr.addEventListener('input', () => { A.v = +vr.value; draw(); });
  const reset = el('button', { class: 'btn', text: '↺ Do nothing', onclick: () => { A = { ...NOTHING }; draw(); } });
  const bestBtn = el('button', { class: 'btn primary', text: 'Find the cheapest mix', onclick: () => {
    let b = null;
    for (const hold of [false, true]) for (const cut of [false, true]) for (const omit of [false, true]) for (let v = 16; v <= 20; v++) { const a = { hold, cut, omit, v }, t = sim(delay, a).total; if (!b || t < b.t - 0.5) b = { a, t }; }
    A = b.a; draw();
  } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Set the delay at port A, then switch actions on and off. Grey marks show the delay without any action.' }),
    el('div', { class: 'w-controls' }, el('label', {}, 'Delay at port A ', dr, dv), reset, bestBtn), acts, rows, money), cap);

  function draw() {
    dv.textContent = delay + ' h'; vv.textContent = A.v + ' knots'; vr.value = A.v; speed.classList.toggle('on', A.v > PLAN);
    for (const id in checks) { checks[id][0].checked = A[id]; checks[id][1].classList.toggle('on', A[id]); }
    const now = sim(delay, A), base = sim(delay, NOTHING), W = (h) => Math.min(100, h / 96 * 100) + '%';
    rows.innerHTML = '';
    now.rows.forEach((r, i) => {
      const name = el('div', {}, el('b', { text: 'Port ' + r.p }), el('span', { class: 'tiny', text: r.role }));
      if (r.omitted) { rows.append(el('div', { class: 'w-lvp-row off' }, name, el('span', { class: 'tiny', text: 'omitted: its boxes are discharged at D' }), el('span', { class: 'n', text: 'skip' }))); return; }
      const row = el('div', { class: 'w-lvp-row' }, name,
        el('div', { class: 'w-lvp-b' }, el('i', { class: 'g', style: { width: W(base.rows[i].late) } }), el('i', { class: r.late > 24 ? 'bad' : '', style: { width: W(r.late) } })), el('span', { class: 'n', text: Math.round(r.late) + ' h' }));
      if (i === 2) row.append(el('div', { class: 'w-lvp-note ' + (r.missed ? 'err' : 'ok'), text: r.missed ? `Feeder missed: 600 boxes wait a week (${usd(FEEDER_BOXES * 7 * BOXDAY)}).` : r.saved ? 'Feeder waits: 600 boxes keep their connection.' : `Connection safe: up to ${SLACK} h of delay fit.` }));
      rows.append(row);
    });
    money.innerHTML = '';
    const save = base.total - now.total;
    [[usd(now.act), 'cost of actions', ''], [usd(now.box), 'cost of delay (at $50 per box and day)', ''], [usd(now.total), 'total', ''], [(save < 0 ? '−' : '') + usd(Math.abs(save)), 'saved against doing nothing', save > 0.5 ? 'ok' : save < -0.5 ? 'err' : '']].forEach(([v, l, c]) => money.append(el('div', { class: c }, el('b', { text: v }), l)));
    const end = now.rows[6].late, d = now.rows[3].late;
    let t;
    if (!delay) t = 'The ship is on time. Every action now costs money and gains nothing.';
    else if (!A.hold && !A.cut && !A.omit && A.v === 16) t = `Nobody acts. Buffers shrink ${delay} hours to ${Math.round(base.rows[2].late)} at the hub, ${Math.round(d)} at D and ${Math.round(end)} at the start of the next round.`;
    else {
      t = save > 0 ? `This mix is ${usd(save)} cheaper than doing nothing. ` : `This mix costs ${usd(-save)} more than doing nothing. `;
      if (A.v > PLAN) t += now.ranSpeed > PLAN + 0.01 ? `The ship sails the long leg at ${now.ranSpeed.toFixed(1)} knots` + (now.ranSpeed < A.v - 0.01 ? ', only as fast as needed to reach D on time. ' : '. ') : 'The buffer is enough, so extra speed is not used. ';
      if (A.hold) t += base.rows[2].missed ? (now.rows[2].missed ? 'Holding the feeder is not enough at this delay: you pay and still miss it. ' : 'Holding the feeder saves the connection; no action after C could do that. ') : 'The feeder was never in danger, so holding it is wasted. ';
      if (A.cut || A.omit) t += 'Cutting D or omitting E helps only the ports after it. ';
      t += end < 0.5 ? 'The next round starts on time.' : `The next round still starts ${Math.round(end)} hours late.`;
    }
    cap.className = 'caption ' + (!delay || save > 0.5 ? 'ok' : save < -0.5 ? 'err' : 'warn');
    cap.firstChild.textContent = t;
  }
  draw();
});
