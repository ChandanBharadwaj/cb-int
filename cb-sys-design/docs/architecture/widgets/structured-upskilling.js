/* Team skills heat-map: people x skills at Dreyfus levels 1-5.
   Training plans add weekly practice; practised cells follow a learning curve, unpractised
   cells above the person's "daily use" level decay (forgetting). Bus factor = people at >= 3. */
SD.widget('structured-upskilling', function (root, ctx) {
  const { el, svg } = ctx;
  const SK = ['Kafka', 'K8s', 'OTel', 'DDD', 'Go'];
  const CRIT = [true, true, true, false, false];
  const PEOPLE = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli', 'Fay'];
  const START = [[5, 3, 2, 2, 1], [2, 4, 1, 3, 3], [1, 2, 4, 2, 2], [1, 2, 1, 4, 1], [1, 1, 2, 1, 4], [1, 1, 1, 2, 1]];
  const RATE = 0.22;        // growth per week at full practice, scaled by headroom (learning curve)
  const DECAY = 0.07;       // share of the "unused" surplus lost per week (forgetting curve)
  let L, base, plans, week, hours, sel, log0;

  function reset() {
    L = START.map((r) => r.slice());
    base = START.map((r) => r.slice());   // levels sustained by daily work: no decay below these
    plans = []; week = 0; hours = 0; sel = { p: 5, s: 0 };
  }

  // ---- controls
  const info = el('div', { class: 'muted', style: { fontSize: '13px', margin: '0 0 6px' } });
  const mk = (t, f, primary) => el('button', { class: 'btn' + (primary ? ' primary' : ''), text: t, onclick: f });
  const ctlA = el('div', { class: 'w-controls' },
    el('span', { class: 'muted', style: { fontSize: '13px' }, text: 'Training plan for the selected cell:' }),
    mk('Pair with expert (6 wk)', () => addPlan('pair')),
    mk('Workshop only (1 day)', () => addPlan('ws')),
    mk('Workshop + katas (6 wk)', () => addPlan('kata')),
    mk('Start guild', () => addPlan('guild')));
  const ctlB = el('div', { class: 'w-controls' },
    mk('▶ +1 week', () => advance(1), true), mk('▶▶ +4 weeks', () => advance(4), true), mk('Reset', () => { reset(); log.innerHTML = ''; say('Reset to week 0.'); render(); }));
  const svgEl = svg('svg', { viewBox: '0 0 360 352', role: 'img', 'aria-label': 'Skills heat-map' });
  const stats = el('div', { class: 'w-stats' });
  const planBox = el('div', { class: 'muted', style: { fontSize: '13px', margin: '6px 0 0' } });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite' });
  root.append(info, ctlA, ctlB, el('div', { class: 'w-stage', style: { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px' } }, svgEl), planBox, stats, log);

  const X0 = 74, CW = 56, Y0 = 34, RH = 42;
  const colour = (v) => {   // novice -> expert
    const t = (v - 1) / 4;
    return `color-mix(in srgb, var(--ok) ${Math.round(12 + t * 78)}%, var(--surface))`;
  };

  function expertFor(s, not) {
    let best = -1, bi = -1;
    L.forEach((r, i) => { if (i !== not && r[s] > best) { best = r[s]; bi = i; } });
    return best >= 4 ? bi : -1;
  }

  function addPlan(kind) {
    const { p, s } = sel;
    if (kind === 'pair') {
      const m = expertFor(s, p);
      if (m < 0) { say(`⚠ <b>Not possible.</b> Pairing needs an expert, and nobody else is at level 4 or above in <b>${SK[s]}</b>. Choose a workshop + katas or a guild, which need no expert.`); return; }
      if (plans.some((x) => x.kind === 'pair' && x.m === m)) { say(`⚠ <b>Not possible.</b> ${PEOPLE[m]} is already pairing. An expert can teach one person at a time and still get their own work done. This is why pairing is slow to spread to many people.`); return; }
      plans.push({ kind, p, s, m, left: 6 });
      say(`✅ <b>Good choice for a critical skill.</b> <b>${PEOPLE[m]}</b> (level ${L[m][s].toFixed(1)}) pairs with <b>${PEOPLE[p]}</b> on real ${SK[s]} tasks for 6 weeks, with the learner typing. Practice on real work every week is the fastest way to grow. Now advance the weeks.`);
    } else if (kind === 'ws') {
      plans.push({ kind, s, left: 1 });
      say(`⚠ <b>Risky choice.</b> A one-day workshop on <b>${SK[s]}</b> for everyone below level 3 next week, with no practice planned after it. Expect a quick jump that fades. Advance several weeks and watch.`);
    } else if (kind === 'kata') {
      plans.push({ kind, s, left: 6 });
      say(`✅ <b>Good choice when there is no expert to pair with.</b> A workshop on <b>${SK[s]}</b>, then a 1-hour kata (a small practice exercise) every week for 6 weeks. The weekly practice stops the forgetting. Now advance the weeks.`);
    } else {
      if (plans.some((x) => x.kind === 'guild' && x.s === s)) { say(`A ${SK[s]} guild already exists.`); return; }
      plans.push({ kind, s, left: Infinity });
      say(`✅ <b>Good for keeping a skill alive.</b> <b>${SK[s]} guild</b> started: voluntary, 1 hour a week, people show their work and review incidents. Growth is slow, but nothing is forgotten while it runs. It runs until you reset.`);
    }
    render();
  }

  function step() {
    week++;
    const prac = L.map((r) => r.map(() => 0));        // practice intensity this week, 0..1
    const boost = L.map((r) => r.map(() => 0));       // one-off jumps (workshop)
    plans.forEach((pl) => {
      if (pl.left <= 0) return;
      if (pl.kind === 'pair') { prac[pl.p][pl.s] = Math.max(prac[pl.p][pl.s], 1); prac[pl.m][pl.s] = Math.max(prac[pl.m][pl.s], 0.5); hours += 8; }
      else if (pl.kind === 'ws' || (pl.kind === 'kata' && pl.left === 6)) {
        L.forEach((r, i) => { if (r[pl.s] < 3) { boost[i][pl.s] += 0.6; hours += 7; } });
      }
      if (pl.kind === 'kata') L.forEach((r, i) => { if (r[pl.s] < 4) { prac[i][pl.s] = Math.max(prac[i][pl.s], 0.45); hours += 1; } });
      if (pl.kind === 'guild') L.forEach((r, i) => { prac[i][pl.s] = Math.max(prac[i][pl.s], 0.3); hours += 1; });
      pl.left--;
    });
    L.forEach((r, i) => r.forEach((v, s) => {
      const mentor = plans.some((pl) => pl.kind === 'pair' && pl.left >= 0 && pl.p === i && pl.s === s) ? 1.4 : 1;
      let nv = Math.min(3, v + boost[i][s]) > v ? Math.min(3, v + boost[i][s]) : v;   // workshops lift to 3 at most
      if (prac[i][s] > 0) nv += RATE * mentor * prac[i][s] * (5 - nv) / 4;         // learning curve: slower near expert
      else if (nv > base[i][s]) nv -= DECAY * (nv - base[i][s]);                   // forgetting without practice
      if (prac[i][s] >= 0.45 && nv >= 3) base[i][s] = Math.max(base[i][s], Math.floor(nv) - 0.5); // applied skill sticks
      r[s] = Math.min(5, nv);
    }));
    plans = plans.filter((pl) => pl.left > 0);
  }

  function advance(n) {
    const before = busFactors();
    for (let k = 0; k < n; k++) step();
    const after = busFactors();
    const ch = SK.map((s, i) => after[i] !== before[i] ? `${s} ${before[i]}→${after[i]}` : '').filter(Boolean);
    const up = SK.some((s, i) => after[i] > before[i]), down = SK.some((s, i) => after[i] < before[i]);
    say(`Week ${week}: ${ch.length ? 'bus factor ' + ch.join(', ') : 'no change in any bus factor'}. ` + (up ? '✅ <b>Good:</b> more people can now do the skill alone (level 3 or above). ' : '') + (down ? '❌ <b>Bad:</b> someone dropped below level 3 because the skill was not practised. ' : '') + (plans.length ? '' : '⚠ No training plan is running: anything learned and not used at work is being forgotten.'));
    render();
  }

  const busFactors = () => SK.map((_, s) => L.filter((r) => r[s] >= 3).length);

  function draw() {
    svgEl.innerHTML = '';
    SK.forEach((s, j) => svgEl.append(svg('text', { x: X0 + CW * j + CW / 2, y: 22, 'text-anchor': 'middle', fill: CRIT[j] ? 'var(--text)' : 'var(--text-3)', style: `font:${CRIT[j] ? 700 : 500} 14px var(--sans)`, text: s + (CRIT[j] ? '*' : '') })));
    const training = new Set(); plans.forEach((pl) => { if (pl.kind === 'pair') training.add(pl.p + ':' + pl.s); });
    PEOPLE.forEach((name, i) => {
      const y = Y0 + RH * i;
      svgEl.append(svg('text', { x: 8, y: y + RH / 2 + 5, fill: i === sel.p ? 'var(--accent)' : 'var(--text)', style: `font:${i === sel.p ? 700 : 500} 15px var(--sans)`, text: name }));
      SK.forEach((_, j) => {
        const v = L[i][j], x = X0 + CW * j, on = sel.p === i && sel.s === j;
        const g = svg('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': `${name} ${SK[j]} level ${v.toFixed(1)}` });
        g.append(svg('rect', { x: x + 2, y: y + 2, width: CW - 4, height: RH - 4, rx: 6, fill: colour(v), stroke: on ? 'var(--accent)' : training.has(i + ':' + j) ? 'var(--warn)' : 'var(--border)', 'stroke-width': on ? 3.5 : training.has(i + ':' + j) ? 2.5 : 1 }));
        g.append(svg('text', { x: x + CW / 2, y: y + RH / 2 + 5, 'text-anchor': 'middle', fill: 'var(--text)', style: `font:${v >= 3 ? 700 : 500} 15px var(--mono)`, text: v.toFixed(1) }));
        const pick = () => { sel = { p: i, s: j }; render(); };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        svgEl.append(g);
      });
    });
    const yb = Y0 + RH * PEOPLE.length + 8, bf = busFactors();
    svgEl.append(svg('text', { x: 8, y: yb + 24, fill: 'var(--text-2)', style: 'font:700 14px var(--sans)', text: 'Bus fac.' }));
    bf.forEach((n, j) => {
      const tone = n >= 3 ? 'var(--ok)' : n === 2 ? 'var(--warn)' : 'var(--err)';
      svgEl.append(svg('rect', { x: X0 + CW * j + 6, y: yb + 4, width: CW - 12, height: 30, rx: 15, fill: `color-mix(in srgb, ${tone} 22%, var(--surface))`, stroke: tone, 'stroke-width': 2 }));
      svgEl.append(svg('text', { x: X0 + CW * j + CW / 2, y: yb + 24, 'text-anchor': 'middle', fill: tone, style: 'font:700 15px var(--mono)', text: n }));
    });
  }

  function render() {
    draw();
    const m = expertFor(sel.s, sel.p);
    info.innerHTML = `Selected: <b>${PEOPLE[sel.p]}</b> · <b>${SK[sel.s]}</b> (level ${L[sel.p][sel.s].toFixed(1)}). Expert available to pair with: ${m >= 0 ? '<b>' + PEOPLE[m] + '</b>' : 'none (nobody else is at level 4 or above)'}. * = critical skill. Levels: 1 novice, 3 competent (can do it alone), 5 expert. Bottom row: bus factor = people at level 3 or above; red is a risk, green is safe.`;
    planBox.innerHTML = plans.length ? 'Plans running: ' + plans.map((pl) => ({ pair: `pair ${PEOPLE[pl.m]}→${PEOPLE[pl.p]} ${SK[pl.s]}`, ws: `workshop ${SK[pl.s]}`, kata: `katas ${SK[pl.s]}`, guild: `${SK[pl.s]} guild` }[pl.kind]) + (pl.left !== Infinity ? ` (${pl.left} wk)` : '')).join(' · ') : 'No training plan is running.';
    const bf = busFactors(), avg = L.flat().reduce((a, b) => a + b, 0) / (L.length * SK.length);
    const critOk = bf.filter((n, j) => CRIT[j] && n >= 3).length;
    stats.innerHTML = '';
    [['Week', week], ['Average level (higher is better)', avg.toFixed(2)], ['Critical skills that 3 or more people can do (goal: all)', critOk + ' / ' + CRIT.filter(Boolean).length], ['Learning hours spent (the cost)', Math.round(hours)]]
      .forEach(([k, v]) => stats.append(el('span', { class: 'w-stat', html: `${k}: <b>${v}</b>` })));
  }

  function say(t) { log.prepend(el('div', { html: t })); while (log.children.length > 30) log.lastChild.remove(); }

  reset(); render();
  say('Goal: get every critical skill (marked *) to a bus factor of 3. Try this first: select Fay · Kafka, press "Workshop only" and advance 8 weeks. The gain fades: the wrong choice. Then press Reset and use "Pair with expert" twice (6 weeks each): Fay passes level 3 because the skill is practised on real work. Add a guild to keep it.');
});
