/* Accumulation board: bind risks into zones with limits; referral and decline are triggered by authority and capacity. */
IA.widget('re-underwriting-exposure', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-reue-style')) document.head.append(el('style', { id: 'w-reue-style', html: `
.w-reue-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px 18px; margin: 8px 0 12px; }
.w-reue-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-reue-sl label b { color: var(--text); font-family: var(--mono); }
.w-reue-z { display: grid; grid-template-columns: 118px 1fr 74px; gap: 8px; align-items: center; margin: 7px 0; font-size: 13px; }
.w-reue-z span:last-child { font-family: var(--mono); font-size: 12px; text-align: right; }
.w-reue-b { position: relative; height: 24px; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-2); overflow: hidden; }
.w-reue-b i { position: absolute; top: 0; bottom: 0; left: 0; background: var(--ok); opacity: .75; transition: width .3s; }
.w-reue-b i.w { background: var(--warn); } .w-reue-b i.n { opacity: .4; background: var(--accent); }
.w-reue-b u { position: absolute; top: 0; bottom: 0; width: 0; border-left: 2px dashed var(--text-3); }
.w-reue-c { border: 1px solid var(--border); border-left: 4px solid var(--accent); border-radius: 10px; background: var(--surface-2); padding: 10px 12px; margin: 12px 0; font-size: 13.5px; }
.w-reue-c.ok { border-left-color: var(--ok); } .w-reue-c.warn { border-left-color: var(--warn); } .w-reue-c.err { border-left-color: var(--err); }
.w-reue-c ul { margin: 6px 0 0 18px; padding: 0; }
.w-reue-log { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.w-reue-log span { font-size: 12px; border: 1px solid var(--border); border-radius: 99px; padding: 2px 8px; background: var(--surface); }
.w-reue-log .ok { border-color: var(--ok); } .w-reue-log .warn { border-color: var(--warn); } .w-reue-log .err { border-color: var(--err); opacity: .75; }
@media (max-width: 480px) { .w-reue-z { grid-template-columns: 92px 1fr 66px; font-size: 12px; } }
` }));
  const Z = [['wind', 'Gulf wind', 100, 58], ['flood', 'River flood', 60, 30], ['quake', 'City quake', 80, 40], ['cloud', 'Cloud provider A', 50, 22]];
  // name, our exposed line (m), zones, price adequacy %, comment
  const Q = [
    ['Office portfolio treaty', 12, ['wind'], 104],
    ['Logistics parks', 8, ['flood'], 101],
    ['Cyber for 60 hospitals', 9, ['cloud'], 108],
    ['Coastal hotels, large line', 24, ['wind'], 112],
    ['Tower under construction', 14, ['quake'], 92],
    ['Cyber for retailers', 12, ['cloud'], 99],
    ['Harbour warehouses', 10, ['wind', 'flood'], 103],
    ['Bank data centres', 11, ['cloud', 'quake'], 106]
  ];
  const S = { auth: 15, ref: 80 };
  let used, i, log, mode, line;
  const sl = el('div', { class: 'w-reue-sl' });
  [['auth', 'Your authority: maximum line', 5, 30, 1, 'm'], ['ref', 'Zones refer above usage of', 60, 100, 5, '%']].forEach(([k, l, min, max, step, u]) => {
    const out = el('b', { text: S[k] + u }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': l });
    inp.addEventListener('input', () => { S[k] = +inp.value; out.textContent = S[k] + u; draw(); });
    sl.append(el('label', {}, l + ' ', out, inp));
  });
  const board = el('div'), card = el('div'), ctl = el('div', { class: 'w-controls', style: { marginBottom: '0' } }), lg = el('div', { class: 'w-reue-log' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Work through the queue, change the rules on the way' }), sl, board, card, ctl, lg, cap));

  function assess() {
    const [, , zs, pa] = Q[i], why = []; let d = 'ok';
    const worst = (x) => { if (x === 'err' || (x === 'warn' && d === 'ok')) d = x; };
    if (line > S.auth) { worst('warn'); why.push(`The line of ${line}m is above your authority of ${S.auth}m.`); }
    if (pa < 95) { worst('warn'); why.push(`Price adequacy is ${pa}%, below the minimum of 95%.`); }
    zs.forEach((k) => {
      const z = Z.find((a) => a[0] === k), after = used[k] + line, pct = Math.round(after / z[2] * 100);
      if (after > z[2]) { worst('err'); why.push(`${z[1]}: ${used[k]}m + ${line}m = ${after}m, above the limit of ${z[2]}m.`); }
      else if (after * 100 > z[2] * S.ref) { worst('warn'); why.push(`${z[1]} would reach ${pct}% of its limit (referral above ${S.ref}%).`); }
      else why.push(`${z[1]}: ${after}m of ${z[2]}m (${pct}%), fine.`);
    });
    return { d, why };
  }
  const room = () => Math.min(...Q[i][2].map((k) => Z.find((a) => a[0] === k)[2] - used[k]));
  function next(kind, text) { log.push([kind, text]); i++; if (i < Q.length) line = Q[i][1]; }
  const book = () => Q[i][2].forEach((k) => { used[k] += line; });
  function button(text, primary, fn) { const b = el('button', { class: 'btn' + (primary ? ' primary' : ''), text }); b.addEventListener('click', fn); ctl.append(b); }

  function draw() {
    const live = i < Q.length, r = live ? assess() : null;
    board.innerHTML = '';
    Z.forEach(([k, n, max]) => {
      const add = live && Q[i][2].includes(k) ? line : 0, u = used[k];
      board.append(el('div', { class: 'w-reue-z' }, el('span', { text: n }),
        el('div', { class: 'w-reue-b', role: 'img', 'aria-label': `${n}: ${u} of ${max} million used` + (add ? `, ${add} requested` : '') },
          add ? el('i', { class: 'n', style: { width: Math.min(100, (u + add) / max * 100) + '%' } }) : null,
          el('i', { class: u * 100 > max * S.ref ? 'w' : '', style: { width: u / max * 100 + '%' } }),
          el('u', { style: { left: `calc(${S.ref}% - 1px)` } })),
        el('span', { text: `${u}/${max}m` })));
    });
    lg.innerHTML = ''; log.forEach(([k, t]) => lg.append(el('span', { class: k, text: t })));
    ctl.innerHTML = ''; card.innerHTML = ''; card.className = 'w-reue-c';
    if (!live) {
      const n = (k) => log.filter((x) => x[0] === k).length;
      card.innerHTML = `<b>Queue empty.</b> ${n('ok')} bound within your own authority, ${n('warn')} after referral, ${n('err')} not written.`;
      button('↺ Start again', true, reset);
      const c = Math.round(used.cloud / 50 * 100);
      cap.firstChild.textContent = `Cloud provider A stands at ${c}%. No submission was called “cloud risk”: hospitals, retailers and a bank brought it in. If the system only added by country, this bar would not exist.`;
      return;
    }
    const [name, asked, , pa] = Q[i];
    card.classList.add(r.d);
    const lab = { ok: 'BIND: within authority and capacity', warn: 'REFER: a second person must decide', err: 'DECLINE: no capacity at this size' }[r.d];
    card.append(el('div', { html: `<b>${i + 1} of ${Q.length}: ${name}</b><br>Our line ${line}m${line < asked ? ` (cut from ${asked}m)` : ''}, price adequacy ${pa}%` }),
      el('ul', {}, r.why.map((w) => el('li', { text: w }))), el('div', { style: { marginTop: '6px', fontWeight: 600 }, text: lab }));
    if (r.d === 'ok') button('Bind ›', true, () => { book(); next('ok', `${name} ${line}m`); draw(); });
    if (r.d === 'warn') button('Approve the referral', true, () => { book(); next('warn', `${name} ${line}m, referred`); draw(); });
    if (r.d !== 'ok') {
      const free = Math.min(...Q[i][2].map((k) => Math.floor(Z.find((a) => a[0] === k)[2] * S.ref / 100) - used[k]), S.auth, line);
      const fit = free > 0 && free < line ? free : r.d === 'err' && room() > 0 ? Math.min(room(), line) : 0;
      if (fit > 0 && fit < line) button(`Cut line to ${fit}m`, false, () => { line = fit; draw(); });
    }
    button(r.d === 'ok' ? 'Pass' : 'Decline', false, () => { next('err', `${name}: not written`); draw(); });
    cap.firstChild.textContent = r.d === 'ok' ? 'The solid bar is what is already bound, the light part is this request. The dashed line is the referral threshold. Everything fits, so nobody else needs to look at it.'
      : r.d === 'warn' ? 'The risk may be good, but it uses more than you may give alone. Approving is allowed and leaves a trace. Cutting the line keeps the customer and saves room for the next one.'
      : 'Above the hard limit there is no referral. Either the line is cut to the free room, or the deal is passed on. Only a new limit, or bought retrocession, would change that.';
  }
  function reset() { used = Object.fromEntries(Z.map((z) => [z[0], z[3]])); i = 0; log = []; line = Q[0][1]; draw(); }
  reset();
});
