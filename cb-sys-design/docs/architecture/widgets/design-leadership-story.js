/* Plan the telling, then survive the probes.
   Part 1: minutes per part of a design story, checked against a total slot and a rule-of-thumb band per part.
   Part 2: for each part, how many levels of "why?" you have prepared (L1-L3). The probe simulator picks parts
   (weighted towards options and the decision), digs level by level and stops at the first level you have not prepared.
   Everything is drawn in HTML so text stays full size on phones. */
SD.widget('design-leadership-story', function (root, ctx) {
  const { el } = ctx;
  const PARTS = [
    { k: 'ctx', name: 'Context & constraints', lo: 1, hi: 2, w: 1 },
    { k: 'opt', name: 'Options considered', lo: 1.5, hi: 3, w: 3 },
    { k: 'dec', name: 'Decision & trade-off', lo: 2, hi: 3, w: 3 },
    { k: 'role', name: 'Your role', lo: 1, hi: 2, w: 2 },
    { k: 'out', name: 'Measured outcome', lo: 1, hi: 2, w: 2 },
    { k: 'wrong', name: 'What went wrong', lo: 1, hi: 2, w: 2 },
    { k: 'change', name: 'What you would change', lo: 0.5, hi: 1.5, w: 1 }
  ];
  const SLOT = { 10: '10 min', 12: '12 min', 15: '15 min' };
  const PRESETS = {
    rambling: { min: [5, 1, 1.5, 0.5, 0.5, 0, 0.5], lv: [3, 1, 1, 1, 0, 0, 0] },
    balanced: { min: [1.5, 2, 2.5, 1.5, 1.5, 1.5, 1], lv: [2, 3, 3, 2, 3, 2, 2] }
  };
  let slot = 12;
  const st = { min: PRESETS.rambling.min.slice(), lv: PRESETS.rambling.lv.slice() };

  const bar = el('div', { class: 'w-controls' });
  const slotBtns = {};
  Object.keys(SLOT).forEach((s) => {
    slotBtns[s] = el('button', { class: 'btn', text: SLOT[s], onclick: () => { slot = +s; render(); } });
    bar.append(slotBtns[s]);
  });
  bar.append(
    el('button', { class: 'btn', text: 'Rambling draft (weak)', onclick: () => preset('rambling') }),
    el('button', { class: 'btn', text: 'Balanced draft (strong)', onclick: () => preset('balanced') })
  );
  root.append(bar);

  const cell = { padding: '6px 4px', borderBottom: '1px solid var(--border)', fontSize: '14px', verticalAlign: 'middle' };
  const table = el('table', { style: { width: '100%', borderCollapse: 'collapse', margin: '6px 0 4px' } });
  const head = el('tr', null,
    el('th', { text: 'Part', style: Object.assign({ textAlign: 'left' }, cell) }),
    el('th', { text: 'Minutes', style: Object.assign({ textAlign: 'center' }, cell) }),
    el('th', { text: 'Levels of "why?" prepared', style: Object.assign({ textAlign: 'center' }, cell) }));
  table.append(head);
  const rows = PARTS.map((p, i) => {
    const mval = el('span', { style: { display: 'inline-block', minWidth: '34px', textAlign: 'center', fontFamily: 'var(--mono)', fontWeight: '700' } });
    const minus = el('button', { class: 'btn', text: '−', 'aria-label': 'Less time on ' + p.name, style: { padding: '2px 9px' }, onclick: () => { st.min[i] = Math.max(0, st.min[i] - 0.5); render(); } });
    const plus = el('button', { class: 'btn', text: '+', 'aria-label': 'More time on ' + p.name, style: { padding: '2px 9px' }, onclick: () => { st.min[i] = Math.min(8, st.min[i] + 0.5); render(); } });
    const lvBtns = [1, 2, 3].map((L) => el('button', { class: 'btn', text: 'L' + L, 'aria-label': p.name + ' prepared to level ' + L, style: { padding: '2px 7px', margin: '0 1px' },
      onclick: () => { st.lv[i] = st.lv[i] >= L ? L - 1 : L; render(); } }));
    const name = el('span', { text: p.name });
    const band = el('div', { class: 'muted', style: { fontSize: '12.5px' } });
    table.append(el('tr', null,
      el('td', { style: cell }, name, band),
      el('td', { style: Object.assign({ textAlign: 'center', whiteSpace: 'nowrap' }, cell) }, minus, mval, plus),
      el('td', { style: Object.assign({ textAlign: 'center', whiteSpace: 'nowrap' }, cell) }, ...lvBtns)));
    return { mval, lvBtns, band, name };
  });
  root.append(el('div', { style: { overflowX: 'auto' } }, table));

  const stats = el('div', { class: 'w-stats', style: { marginTop: '8px' } });
  const simBar = el('div', { class: 'w-controls', style: { marginTop: '8px' } });
  const log = el('div', { class: 'w-log', 'aria-live': 'polite', style: { marginTop: '8px' } });
  const tips = el('div', { style: { marginTop: '8px', fontSize: '14px', lineHeight: '1.5' } });
  simBar.append(
    el('button', { class: 'btn primary', text: '▶ Simulate probes', onclick: simulateOnce }),
    el('button', { class: 'btn', text: 'Run 500 interviews', onclick: simulateMany })
  );
  root.append(stats, simBar, log, tips);

  function preset(name) { st.min = PRESETS[name].min.slice(); st.lv = PRESETS[name].lv.slice(); log.textContent = ''; render(); }

  function stat(label, value) { return el('div', { class: 'w-stat' }, el('span', { text: label + ': ' }), el('b', { text: value })); }

  // pick a part with probability proportional to its weight
  function pickPart(rand) {
    const tot = PARTS.reduce((s, p) => s + p.w, 0);
    let r = rand() * tot;
    for (let i = 0; i < PARTS.length; i++) { r -= PARTS[i].w; if (r < 0) return i; }
    return PARTS.length - 1;
  }
  // one interview: 4 probes; each digs up to 3 levels, a level counts as survived only if prepared
  function interview(rand) {
    const trail = []; let survived = 0; let failed = 0;
    for (let n = 0; n < 4; n++) {
      const i = pickPart(rand);
      const depth = 1 + Math.floor(rand() * 3);
      let reached = 0;
      for (let L = 1; L <= depth; L++) { if (st.lv[i] >= L) reached = L; else break; }
      const ok = reached === depth;
      if (ok) survived++; else failed++;
      trail.push({ i, depth, reached, ok });
    }
    return { trail, survived, failed };
  }

  function simulateOnce() {
    const r = interview(Math.random);
    log.innerHTML = r.trail.map((t, n) => {
      const p = PARTS[t.i].name;
      return (n + 1) + '. Follow-up on <b>' + p + '</b>, ' + t.depth + ' level' + (t.depth > 1 ? 's' : '') + ' deep → ' +
        (t.ok ? '✅ answered every level' : '❌ stuck at level ' + (t.reached + 1) + ': prepare that answer');
    }).join('<br>') + '<br><b>' + r.survived + ' of 4 follow-ups answered in full.</b> ' +
      (r.failed === 0 ? 'This is the strong result: your depth held. The questions are random, so run it again.' : 'Each ❌ is a place where the interviewer found the edge of your preparation. Mark more levels for those parts once you have really prepared them.');
  }

  function simulateMany() {
    let full = 0; let probes = 0; let ok = 0; const fails = PARTS.map(() => 0);
    for (let k = 0; k < 500; k++) {
      const r = interview(Math.random);
      if (r.failed === 0) full++;
      r.trail.forEach((t) => { probes++; if (t.ok) ok++; else fails[t.i]++; });
    }
    const worst = fails.indexOf(Math.max(...fails));
    log.innerHTML = '500 simulated interviews, 4 follow-ups each.<br>Follow-ups answered in full: <b>' + Math.round(100 * ok / probes) + '%</b> (higher is better).<br>' +
      'Interviews with no stuck follow-up: <b>' + Math.round(100 * full / 500) + '%</b> (higher is better).<br>' +
      (fails[worst] ? 'Most stuck follow-ups land on <b>' + PARTS[worst].name + '</b>. That is the weakest part: prepare one more level there first.' : 'No stuck follow-ups. This is the strong result: you are ready for depth.');
  }

  function render() {
    Object.keys(slotBtns).forEach((s) => slotBtns[s].classList.toggle('primary', +s === slot));
    const total = st.min.reduce((a, b) => a + b, 0);
    const scale = slot / 12;
    let offBand = 0;
    PARTS.forEach((p, i) => {
      const lo = p.lo * scale; const hi = p.hi * scale;
      const r = rows[i];
      r.mval.textContent = st.min[i].toFixed(1);
      const inBand = st.min[i] >= lo - 1e-9 && st.min[i] <= hi + 1e-9;
      if (!inBand) offBand++;
      r.band.textContent = 'aim ' + lo.toFixed(1) + '–' + hi.toFixed(1) + ' min';
      r.mval.style.color = inBand ? 'var(--ok)' : 'var(--warn)';
      r.lvBtns.forEach((b, L) => b.classList.toggle('primary', st.lv[i] >= L + 1));
    });
    const deepPrepared = st.lv.filter((x) => x >= 2).length;
    stats.replaceChildren(
      stat('total', total.toFixed(1) + ' / ' + slot + ' min'),
      stat('parts outside their target range', String(offBand)),
      stat('parts prepared 2+ levels deep', deepPrepared + ' / 7'),
      stat('options + decision', (st.min[1] + st.min[2]).toFixed(1) + ' min')
    );
    const t = [];
    if (total > slot) t.push('❌ <b>Too long: ' + (total - slot).toFixed(1) + ' min over.</b> The interviewer will cut you off before the decision or the outcome. Fix: take time out of the context first.');
    else if (total < slot * 0.6) t.push('⚠ <b>Too short.</b> Leave room for questions, but under ' + Math.round(slot * 0.6) + ' min usually means the trade-offs were skipped. Fix: add time to the options and the decision.');
    else t.push('✅ <b>Good length: it fits the slot</b> with ' + (slot - total).toFixed(1) + ' min left for questions.');
    if (st.min[0] > PARTS[0].hi * scale) t.push('⚠ <b>Weak: the context runs long.</b> Two minutes is enough; the interviewer is scoring the decision, not the background. Fix: press − on the first row.');
    if (st.min[5] === 0) t.push('❌ <b>Weak: no "what went wrong".</b> Every real project has one, and its absence reads as either luck or hiding. Fix: give it at least a minute.');
    if (st.lv[1] < 2 || st.lv[2] < 2) t.push('⚠ <b>Risky:</b> the options and the decision draw most follow-up questions. Prepare at least <b>two levels of "why?"</b> for both.');
    if (t.length === 1 && total <= slot && total >= slot * 0.6 && !offBand) t.push('✅ <b>This is a strong plan:</b> every part is inside its target range. Now test the depth with the simulator.');
    tips.innerHTML = t.join('<br>');
  }

  render();
});
