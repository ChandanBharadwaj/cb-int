/* Fixed-wireless sector admission: phones + homes share one busy-hour capacity; the gate admits or waitlists 240 applicants. */
IA.widget('tel-broadband-field-service', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tbf-style')) document.head.append(el('style', { id: 'w-tbf-style', html: `
.w-tbf-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px 16px; margin-bottom: 10px; }
.w-tbf-ctl label { display: grid; gap: 2px; font-size: 12.5px; color: var(--text-2); }
.w-tbf-ctl label b { font-family: var(--mono); color: var(--text); }
.w-tbf-bar { position: relative; height: 34px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface-2); margin: 22px 0 6px; }
.w-tbf-bar i { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 11.5px; overflow: hidden; white-space: nowrap; transition: left .3s, width .3s; }
.w-tbf-bar .ph { background: var(--k-external); color: var(--surface); border-radius: 8px 0 0 8px; }
.w-tbf-bar .ho { background: var(--accent); color: var(--on-accent); }
.w-tbf-bar .ov { background: repeating-linear-gradient(45deg, var(--err), var(--err) 5px, transparent 5px, transparent 9px); }
.w-tbf-bar .mk { width: 0; border-left: 2px dashed var(--text); overflow: visible; top: -6px; bottom: -6px; }
.w-tbf-bar .mk span { position: absolute; top: -16px; right: 0; transform: translateX(50%); font-size: 11px; color: var(--text-2); }
.w-tbf-homes { display: grid; grid-template-columns: repeat(auto-fill, minmax(13px, 1fr)); gap: 3px; margin: 10px 0; }
.w-tbf-homes i { display: block; aspect-ratio: 1; border-radius: 3px; border: 1px solid var(--border); background: transparent; }
.w-tbf-homes i.in { background: var(--accent); border-color: var(--accent); }
.w-tbf-homes i.slow { background: var(--err); border-color: var(--err); }
.w-tbf-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--text-2); }
.w-tbf-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; border: 1px solid var(--border); }
` }));
  const CAP = 1200, APPS = 240;
  const v = { phones: 660, per: 3, plan: 80 };
  let gate = true;
  const slider = (key, text, min, max, step, unit) => {
    const val = el('b'), input = el('input', { type: 'range', min, max, step, value: v[key], 'aria-label': text });
    const paint = () => { val.textContent = v[key] + ' ' + unit; };
    input.addEventListener('input', () => { v[key] = +input.value; paint(); draw(); }); paint();
    return el('label', {}, el('span', {}, text + ': ', val), input);
  };
  const g = el('button', { class: 'btn primary', 'aria-pressed': 'true' });
  g.addEventListener('click', () => { gate = !gate; draw(); });
  const bar = el('div', { class: 'w-tbf-bar', role: 'img' }), homes = el('div', { class: 'w-tbf-homes', 'aria-hidden': 'true' }), leg = el('div', { class: 'w-tbf-leg' }), stats = el('div', { class: 'w-stats' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-tbf-ctl' },
      slider('phones', 'Phone traffic at 21:00', 300, 960, 20, 'Mbit/s'),
      slider('per', 'Average use per home at 21:00', 1.5, 6, 0.5, 'Mbit/s'),
      slider('plan', 'Planning limit', 60, 95, 5, '% of capacity')),
    el('div', { class: 'w-controls' }, g, el('span', { class: 'tiny', text: `Sector capacity in the busy hour: ${CAP.toLocaleString('en-US')} Mbit/s. ${APPS} homes have applied; one square is one home.` })),
    bar, homes, leg, stats), cap);

  function draw() {
    const limit = CAP * v.plan / 100, head = Math.max(0, limit - v.phones), max = Math.floor(head / v.per + 1e-9);
    const admitted = gate ? Math.min(APPS, max) : APPS, load = admitted * v.per, total = v.phones + load;
    const left = Math.max(0, CAP - v.phones), each = admitted ? Math.min(v.per, left / admitted) : 0;
    const scale = Math.max(CAP, total) * 1.02, pct = (x) => (100 * x / scale) + '%';
    const short = total > CAP + 1e-9, over = total > limit + 1e-9;
    g.textContent = 'Admission gate: ' + (gate ? 'on' : 'off'); g.classList.toggle('primary', gate); g.setAttribute('aria-pressed', String(gate));
    bar.setAttribute('aria-label', `Busy-hour load ${Math.round(total)} of ${CAP} megabits per second`);
    bar.innerHTML = '';
    const homesIn = Math.min(load, left);
    bar.append(el('i', { class: 'ph', style: { left: 0, width: pct(v.phones) }, text: 'phones ' + v.phones }));
    if (homesIn > 0) bar.append(el('i', { class: 'ho', style: { left: pct(v.phones), width: pct(homesIn) }, text: homesIn / scale > 0.16 ? 'homes ' + Math.round(homesIn) : '' }));
    if (short) bar.append(el('i', { class: 'ov', style: { left: pct(CAP), width: pct(total - CAP) } }));
    // keep the two marker labels apart: the plan label sits left of its line
    const m1 = el('i', { class: 'mk', style: { left: pct(limit) } }, el('span', { text: 'plan', style: { transform: 'none', right: '4px' } }));
    const m2 = el('i', { class: 'mk', style: { left: pct(CAP) } }, el('span', { text: 'full', style: { transform: 'none', right: '2px' } }));
    bar.append(m1, m2);
    homes.innerHTML = '';
    for (let i = 0; i < APPS; i++) homes.append(el('i', { class: i < admitted ? (short ? 'slow' : 'in') : '' }));
    leg.innerHTML = '';
    leg.append(el('span', {}, el('i', { style: { background: short ? 'var(--err)' : 'var(--accent)' } }), short ? 'sold, short of capacity' : 'admitted'), el('span', {}, el('i'), 'waitlisted'));
    const st = (l, x) => el('span', { class: 'w-stat' }, l + ' ', el('b', { text: x }));
    stats.innerHTML = '';
    stats.append(st('places on this sector', max), st('admitted', admitted), st('waitlist', APPS - admitted), st('load at 21:00', Math.round(100 * total / CAP) + '%'), st('each home can average', admitted ? each.toFixed(1) + ' of ' + v.per.toFixed(1) + ' Mbit/s' : 'n/a'));
    let t;
    if (gate && !max) t = `Phones alone use ${v.phones} Mbit/s and the plan allows ${limit}. No home can be added: every application goes to the waitlist, which tells network planning where more capacity would earn money.`;
    else if (gate && admitted === APPS) t = `${CAP} × ${v.plan}% − ${v.phones} = ${head} Mbit/s for homes, enough for ${max}. All ${APPS} applicants fit. Raise phone traffic or use per home to see the limit bite.`;
    else if (gate) t = `${CAP} × ${v.plan}% − ${v.phones} = ${head} Mbit/s for homes. ÷ ${v.per} each = ${max} places. The other ${APPS - admitted} wait instead of making it slow for everyone. Now switch the gate off.`;
    else if (short) t = `All ${APPS} were sold. They want ${load} Mbit/s and only ${left} is left after phones, so each home averages ${each.toFixed(1)} instead of ${v.per.toFixed(1)}: ${Math.round(100 - 100 * each / v.per)}% short, every evening, for all of them. Every sale looked fine at noon.`;
    else if (over) t = `Nobody is slow yet, but the sector is above its planning limit. A few percent of growth in phone traffic, or one neighbouring site failing, and all ${APPS} homes feel it at once.`;
    else t = `With these settings all ${APPS} homes fit even without a gate. The gate only matters when capacity is scarce, which is why its absence goes unnoticed until it is too late.`;
    cap.firstChild.textContent = t;
  }
  draw();
});
