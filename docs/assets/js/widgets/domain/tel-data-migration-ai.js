/* Migration wave planner: shadow bills reveal causes of difference per wave; fix mappings, pass (or ignore) the gate, migrate. */
IA.widget('tel-data-migration-ai', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tdm-style')) document.head.append(el('style', { id: 'w-tdm-style', html: `
.w-tdm-w { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; margin-bottom: 12px; }
.w-tdm-w div { border: 1px solid var(--border); border-radius: 9px; background: var(--surface-2); padding: 6px 4px; text-align: center; font-size: 11.5px; color: var(--text-3); line-height: 1.3; overflow-wrap: anywhere; }
.w-tdm-w div b { display: block; font-family: var(--mono); font-size: 13px; color: var(--text); }
.w-tdm-w div.cur { border-color: var(--accent); background: var(--accent-soft); }
.w-tdm-w div.ok { border-color: var(--ok); } .w-tdm-w div.bad { border-color: var(--err); }
.w-tdm-p { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: var(--surface); min-height: 210px; }
.w-tdm-p h5 { margin: 0 0 8px; font-size: 13.5px; }
.w-tdm-r { display: grid; grid-template-columns: minmax(0, 1fr) 52px 74px; gap: 4px 8px; align-items: center; padding: 6px 0; border-top: 1px solid var(--border); font-size: 13px; color: var(--text-2); }
.w-tdm-r .pc { font-family: var(--mono); font-size: 12.5px; text-align: right; color: var(--text); }
.w-tdm-r .btn { padding: 5px 8px; font-size: 12px; }
.w-tdm-r .bar { grid-column: 1 / -1; height: 5px; border-radius: 3px; background: var(--surface-2); overflow: hidden; }
.w-tdm-r .bar i { display: block; height: 100%; background: var(--err); }
.w-tdm-r .bar i.calm { background: var(--text-3); }
.w-tdm-sum { font-size: 13px; margin-top: 8px; color: var(--text-2); } .w-tdm-sum b { font-family: var(--mono); } .w-tdm-sum b.no { color: var(--err); } .w-tdm-sum b.go { color: var(--ok); }
` }));
  const CAUSE = {
    tax: 'Tax base includes a fee that is exempt',
    order: 'Multi-line discount applied in another order',
    promo: 'Bill credits start one month late',
    old: 'Old plan feature has no equivalent'
  };
  const WAVES = [
    ['Staff', 1000, { tax: 0.6 }],
    ['Single line', 99000, { tax: 0.6 }],
    ['Families', 300000, { tax: 0.6, order: 3.0 }],
    ['Device loans', 350000, { tax: 0.6, order: 1.5, promo: 2.5 }],
    ['Oldest plans', 250000, { tax: 0.6, order: 1.0, promo: 1.0, old: 6.0 }]
  ];
  const GATE = 0.5, ROUND = 4.0, fmt = (x) => Math.round(x).toLocaleString('en-US'), pc = (x) => x.toFixed(1) + '%';
  let st;
  const fresh = (gate) => ({ gate, wave: 0, shadow: false, fixed: {}, weeks: 0, moved: 0, wrong: 0, hist: [], msg: '' });
  st = fresh(true);
  const strip = el('div', { class: 'w-tdm-w' }), panel = el('div', { class: 'w-tdm-p' }), stats = el('div', { class: 'w-stats' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const bs = el('button', { class: 'btn', text: '1. Run shadow bills' }), bm = el('button', { class: 'btn', text: '2. Migrate wave ›' }), bg = el('button', { class: 'btn' }), br = el('button', { class: 'btn', text: '↺ Restart' });
  const open = () => Object.entries(WAVES[st.wave][2]).filter(([k]) => !st.fixed[k]);
  const rate = () => open().reduce((a, [, r]) => a + r, 0);

  bs.addEventListener('click', () => { st.shadow = true; st.weeks += 1; const r = rate(); st.msg = r <= GATE
    ? `Shadow run finished: every difference in this group is explained. The gate is open. Differences of a cent or two from rounding are listed and accepted.`
    : `${pc(r)} of these accounts would get a wrong bill: about ${fmt(WAVES[st.wave][1] * r / 100)} customers. ${st.wave > 1 && open().some(([k]) => WAVES[st.wave - 1][2][k] === undefined) ? 'A cause appears that no earlier wave could show, because those customers did not have this product. ' : ''}Fix the causes, then run again to prove it.`; draw(); });
  bm.addEventListener('click', () => {
    const [name, size] = WAVES[st.wave], bad = size * rate() / 100, blind = !st.shadow;
    st.wrong += bad; st.moved += size; st.weeks += 1; st.hist.push(bad > size * GATE / 100 ? 'bad' : 'ok'); st.wave++; st.shadow = false;
    st.msg = bad < 1 ? `${name}: ${fmt(size)} accounts moved, first real bills match. The mapping fixes carry over to the next wave.`
      : `${name} moved ${blind ? 'without looking' : 'with known differences'}: ${fmt(bad)} customers receive a wrong bill. After the first invoice there is no way back, only corrections, credits and calls.`;
    if (st.wave === WAVES.length) st.msg += st.wrong < 1 ? ` All five waves done in ${st.weeks} weeks with no unexplained difference. Restart with the gate off and migrate straight through to compare.` : ` Done in ${st.weeks} weeks, ${fmt(st.wrong)} wrong bills in total (${(st.wrong / 10000).toFixed(1)}% of a million). Restart with the gate on to compare.`;
    draw();
  });
  bg.addEventListener('click', () => { st.gate = !st.gate; st.msg = st.gate ? `Gate on: a wave moves only after a shadow run with at most ${GATE}% unexplained differences.` : 'Gate off: nothing stops you now. This is what a fixed go-live date does to a project.'; draw(); });
  br.addEventListener('click', () => { st = fresh(st.gate); draw(); });
  root.append(el('div', { class: 'w-stage' }, strip, el('div', { class: 'w-controls' }, bs, bm, bg, br), panel, stats), cap);

  function draw() {
    const done = st.wave >= WAVES.length;
    strip.innerHTML = '';
    WAVES.forEach(([name, size], i) => strip.append(el('div', { class: i === st.wave ? 'cur' : st.hist[i] || '' }, el('b', { text: size >= 1000 ? size / 1000 + 'k' : size }), name, i < st.wave ? (st.hist[i] === 'ok' ? ' ✓' : ' ✗') : '')));
    bg.textContent = `Gate ${GATE}%: ` + (st.gate ? 'on' : 'off'); bg.setAttribute('aria-pressed', String(st.gate));
    panel.innerHTML = '';
    if (done) panel.append(el('h5', { text: 'All waves migrated' }), el('div', { class: 'w-tdm-sum' }, 'Accounts moved: ', el('b', { text: fmt(st.moved) }), el('br'), 'Wrong bills sent: ', el('b', { class: st.wrong < 1 ? 'go' : 'no', text: fmt(st.wrong) }), el('br'), 'Weeks used: ', el('b', { text: st.weeks }), el('br'), el('br'), 'The old system may be switched off only when its data is archived and readable. Until then you pay for two.'));
    else {
      const [name, size] = WAVES[st.wave];
      panel.append(el('h5', { text: `Wave ${st.wave + 1}: ${name}, ${fmt(size)} accounts` }));
      if (!st.shadow) panel.append(el('div', { class: 'w-tdm-sum', text: 'No comparison yet for the current mapping. Old and new system have not calculated the same bills, so nobody knows what would happen to these customers.' }));
      else {
        open().forEach(([k, r]) => {
          const f = el('button', { class: 'btn', text: 'Fix (2 w)', 'aria-label': 'Fix: ' + CAUSE[k] });
          f.addEventListener('click', () => { st.fixed[k] = true; st.weeks += 2; st.shadow = false; st.msg = `Mapping corrected: “${CAUSE[k]}”. The earlier comparison no longer counts, because a fix can break something else. Run the shadow bills again.`; draw(); });
          panel.append(el('div', { class: 'w-tdm-r' }, el('span', { text: CAUSE[k] }), el('span', { class: 'pc', text: pc(r) }), f, el('div', { class: 'bar' }, el('i', { style: { width: Math.min(100, r * 14) + '%' } }))));
        });
        panel.append(el('div', { class: 'w-tdm-r' }, el('span', { text: 'Rounding, up to 2 cents (explained)' }), el('span', { class: 'pc', text: pc(ROUND) }), el('span', { class: 'tiny', text: 'accepted' }), el('div', { class: 'bar' }, el('i', { class: 'calm', style: { width: ROUND * 14 + '%' } }))));
        const r = rate();
        panel.append(el('div', { class: 'w-tdm-sum' }, 'Unexplained: ', el('b', { class: r <= GATE ? 'go' : 'no', text: pc(r) }), ` against a gate of ${GATE}% → `, el('b', { class: r <= GATE ? 'go' : 'no', text: r <= GATE ? 'GO' : 'HOLD' })));
      }
    }
    const pass = st.shadow && !done && rate() <= GATE;
    bs.disabled = done || st.shadow; bm.disabled = done || (st.gate && !pass);
    bs.classList.toggle('primary', !bs.disabled); bm.classList.toggle('primary', !bm.disabled && (pass || !st.gate));
    const s = (l, v) => el('span', { class: 'w-stat' }, l + ' ', el('b', { text: v }));
    stats.innerHTML = '';
    stats.append(s('moved', fmt(st.moved)), s('wrong bills', fmt(st.wrong)), s('weeks', st.weeks), s('mappings fixed', Object.keys(st.fixed).length));
    cap.firstChild.textContent = st.msg || 'Start with step 1: calculate this wave’s bills in both systems and compare. A shadow run and a move take a week each, a mapping fix takes two.';
  }
  draw();
});
