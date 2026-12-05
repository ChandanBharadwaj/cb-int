/* Stream interview ops: watch the data change shape stage by stage for the classic questions (2nd-highest salary, first non-repeated char, top-K words, highest paid per dept). */
IA.widget('stream-interview-ops', (root, ctx) => {
  const { el, svg, sleep, reduced } = ctx;
  if (!document.getElementById('w-sio-style')) {
    document.head.append(el('style', { id: 'w-sio-style', text: `
.sio-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 12px; align-items: start; }
@media (max-width: 760px) { .sio-grid { grid-template-columns: 1fr; } }
.sio-code { font-family: var(--mono); font-size: 12.5px; line-height: 1.6; background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px; padding: 8px 0; overflow-x: auto; }
.sio-code div { padding: 0 10px; white-space: pre; border-left: 3px solid transparent; }
.sio-code div.on { background: var(--accent-soft); border-left-color: var(--accent); }
.sio-chip { fill: var(--surface); stroke: var(--border); stroke-width: 1.2; }
.sio-chip.new { stroke: var(--accent); stroke-width: 2; fill: var(--accent-soft); }
.sio-chip.drop { stroke-dasharray: 4 3; opacity: .45; }
.sio-chip.win { stroke: var(--ok); stroke-width: 2.2; }
.sio-chip.bad { stroke: var(--err); stroke-width: 2; }
` }));
  }
  // each scenario: code lines; stages: { l: code line, label, items: [[text, cls]], s: narration }
  const SC = {
    second: { label: '2nd-highest salary', code: [
      'Optional<Double> second = emps.stream()',
      '    .map(Employee::salary)',
      '    .distinct()',
      '    .sorted(Comparator.reverseOrder())',
      '    .skip(1)            // N - 1',
      '    .findFirst();'],
    stages: [
      { l: 0, label: 'source', items: [['Asha 120k'], ['Ben 95k'], ['Chen 70k'], ['Dana 82k'], ['Eli 60k'], ['Fay 120k']], s: 'Six employees. Asha and Fay <b>tie</b> at 120k. Handling that tie is what this question tests.' },
      { l: 1, label: 'map salary', items: [['120k'], ['95k'], ['70k'], ['82k'], ['60k'], ['120k']], s: '<code>map</code> keeps only the number. Still six values, one per employee.' },
      { l: 2, label: 'distinct', items: [['120k'], ['95k'], ['70k'], ['82k'], ['60k'], ['120k', 'drop']], s: '<code>distinct</code> drops the second 120k. Without it, “second highest” would wrongly be 120k again.' },
      { l: 3, label: 'sorted desc', items: [['120k', 'new'], ['95k', 'new'], ['82k', 'new'], ['70k', 'new'], ['60k', 'new']], s: '<code>sorted</code> is a barrier: it reads all values, then emits them highest first.' },
      { l: 4, label: 'skip(1)', items: [['120k', 'drop'], ['95k'], ['82k'], ['70k'], ['60k']], s: '<code>skip(n - 1)</code> throws away the top one. For the Nth highest, skip N − 1.' },
      { l: 5, label: 'findFirst', items: [['95k', 'win']], s: '<b>Optional[95000.0]</b>. Ask for the 9th highest and you get <code>Optional.empty</code> instead of an exception. Follow-up: a single loop tracking two variables does it in O(n) without sorting.' }
    ] },
    unique: { label: 'First non-repeated char', code: [
      'Optional<Character> c = "swiss".chars()',
      '    .mapToObj(ch -> (char) ch)',
      '    .collect(groupingBy(identity(),',
      '             LinkedHashMap::new, counting()))',
      '    .entrySet().stream()',
      '    .filter(e -> e.getValue() == 1)',
      '    .map(Map.Entry::getKey).findFirst();'],
    stages: [
      { l: 0, label: 'chars()', items: [['115'], ['119'], ['105'], ['115'], ['115']], s: '<code>chars()</code> gives an <code>IntStream</code> of char codes, not chars. Printing them shows numbers.' },
      { l: 1, label: 'mapToObj', items: [["'s'"], ["'w'"], ["'i'"], ["'s'"], ["'s'"]], s: 'Cast each int back to <code>char</code> and box it, so a collector can use it as a map key.' },
      { l: 3, label: 'LinkedHashMap', items: [['s=3', 'new'], ['w=1', 'new'], ['i=1', 'new']], s: '<code>groupingBy</code> with <code>LinkedHashMap::new</code> keeps <b>first-seen order</b>. A plain HashMap could list <code>i</code> before <code>w</code> and give the wrong answer.' },
      { l: 5, label: 'count == 1', items: [['s=3', 'drop'], ['w=1'], ['i=1']], s: 'Second pass over the (small) map: keep entries seen exactly once.' },
      { l: 6, label: 'findFirst', items: [["'w'", 'win']], s: 'Answer: <b>w</b>. Two passes, O(n) time. The first <i>repeated</i> char is a different question: <code>Set.add</code> returning <code>false</code> finds it in one pass.' }
    ] },
    topk: { label: 'Top-2 frequent words', code: [
      'Map<String, Long> counts = words.stream()',
      '    .collect(groupingBy(identity(), counting()));',
      'List<String> top = counts.entrySet().stream()',
      '    .sorted(comparingByValue().reversed()',
      '            .thenComparing(comparingByKey()))',
      '    .limit(2).map(Map.Entry::getKey).toList();'],
    stages: [
      { l: 0, label: 'words', items: [['java'], ['sql'], ['java'], ['kafka'], ['sql'], ['java']], s: 'Six words. We want the two most frequent.' },
      { l: 1, label: 'count', items: [['java=3', 'new'], ['sql=2', 'new'], ['kafka=1', 'new']], s: 'Count first with <code>groupingBy</code> + <code>counting()</code>. The values are <code>Long</code>.' },
      { l: 4, label: 'sort', items: [['java=3'], ['sql=2'], ['kafka=1']], s: 'Sort entries by count descending, then by word. The tie-breaker makes the answer the same on every run.' },
      { l: 5, label: 'limit(2)', items: [['java', 'win'], ['sql', 'win'], ['kafka', 'drop']], s: '<b>[java, sql]</b>. For a huge input and small k, a size-k <code>PriorityQueue</code> (a min-heap) is O(n log k) instead of sorting everything.' }
    ] },
    dupkey: { label: 'Highest paid per dept', code: [
      'Map<String, String> top = emps.stream()',
      '    .collect(groupingBy(Employee::dept, TreeMap::new,',
      '        collectingAndThen(',
      '            maxBy(comparingDouble(Employee::salary)),',
      '            o -> o.get().name())));'],
    stages: [
      { l: 0, label: 'source', items: [['Asha Eng 120k'], ['Ben Eng 95k'], ['Chen Sales 70k'], ['Dana Sales 82k'], ['Eli HR 60k']], s: 'Five employees in three departments.' },
      { l: 1, label: 'group', items: [['Eng: Asha, Ben', 'new'], ['HR: Eli', 'new'], ['Sales: Chen, Dana', 'new']], s: '<code>groupingBy</code> buckets them. <code>TreeMap::new</code> keeps the keys sorted for stable output.' },
      { l: 3, label: 'maxBy', items: [['Eng: Optional[Asha]'], ['HR: Optional[Eli]'], ['Sales: Optional[Dana]']], s: '<code>maxBy</code> is a downstream collector. It returns an <code>Optional</code>, because in general a collector can see no elements.' },
      { l: 4, label: 'unwrap', items: [['Eng=Asha', 'win'], ['HR=Eli', 'win'], ['Sales=Dana', 'win']], s: 'A group always has at least one member, so <code>collectingAndThen(…, o -&gt; o.get()…)</code> unwraps safely. Result: <b>{Eng=Asha, HR=Eli, Sales=Dana}</b>.' }
    ] }
  };

  const ids = Object.keys(SC); let cur = ids[0]; let k = -1; let gen = 0; let running = false;
  const seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Question' });
  ids.forEach((id) => { const b = el('button', { text: SC[id].label, class: id === cur ? 'on' : '' }); b.addEventListener('click', () => { cur = id; [...seg.children].forEach((x) => x.classList.toggle('on', x === b)); reset(); }); seg.append(b); });
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' });
  const bStep = el('button', { class: 'btn', text: 'Step ›' });
  const bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const code = el('div', { class: 'sio-code' });
  const W = 520, H = 330;
  const stage = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'One row per pipeline stage, showing the values that leave each stage' });
  const narr = el('div', { class: 'caption', 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, seg),
    el('div', { class: 'sio-grid' }, code, el('div', { class: 'w-stage' }, stage)),
    el('div', { class: 'w-controls', style: { marginTop: '10px' } }, bPlay, bStep, bReset), narr);

  const T = (x, y, t, o) => svg('text', Object.assign({ x, y, 'font-size': 11, fill: 'var(--text)', 'font-family': 'var(--mono)', text: t }, o || {}));
  function draw(S) {
    stage.innerHTML = '';
    const LW = 92, rh = 50, top = 8;
    const shown = S.stages.slice(0, k + 1);
    if (!shown.length) stage.append(T(W / 2, H / 2, 'press Play or Step', { 'text-anchor': 'middle', fill: 'var(--text-3)', 'font-family': 'var(--sans)' }));
    shown.forEach((st, i) => {
      const y = top + i * rh;
      const last = i === shown.length - 1;
      stage.append(T(4, y + 24, st.label, { 'font-size': 10.5, fill: last ? 'var(--accent)' : 'var(--text-3)', 'font-family': 'var(--sans)', 'font-weight': 700 }));
      const n = st.items.length; const avail = W - LW - 8; const gap = 6;
      const cw = Math.min(110, (avail - gap * (n - 1)) / n);
      st.items.forEach(([t, cls], j) => {
        const x = LW + j * (cw + gap);
        const r = svg('rect', { class: 'sio-chip ' + (cls || ''), x, y: y + 6, width: cw, height: rh - 16, rx: 8 });
        const fs = Math.min(11, (cw - 6) / Math.max(4, t.length) * 1.7);
        stage.append(r, T(x + cw / 2, y + 6 + (rh - 16) / 2 + 4, t, { 'text-anchor': 'middle', 'font-size': fs, fill: cls === 'drop' ? 'var(--text-3)' : 'var(--text)', 'font-weight': cls === 'win' ? 700 : 400 }));
        if (last && !reduced) { r.style.transition = 'opacity .35s'; r.style.opacity = '0.15'; requestAnimationFrame(() => { r.style.opacity = '1'; }); }
      });
      if (i > 0) stage.append(T(LW - 12, y + 4, '↓', { fill: 'var(--text-3)' }));
    });
  }
  function paint() {
    const S = SC[cur]; const st = k >= 0 ? S.stages[k] : null;
    code.innerHTML = '';
    S.code.forEach((ln, i) => code.append(el('div', { class: st && st.l === i ? 'on' : '', html: IA.highlight(ln, 'java') || ' ' })));
    draw(S);
    narr.innerHTML = ''; narr.append(el('span', { class: 'n', text: st ? `${k + 1}/${S.stages.length}` : '0' }), el('div', { class: 't', html: st ? st.s : 'Pick a question, then press <b>Play</b> or <b>Step</b>. Each row shows what leaves one stage of the pipeline. <span class="tiny">Dashed = dropped, green = the answer.</span>' }));
    bStep.disabled = k >= S.stages.length - 1;
  }
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = -1; paint(); }
  function step() { const S = SC[cur]; if (k >= S.stages.length - 1) return false; k++; paint(); return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= SC[cur].stages.length - 1) k = -1;
    if (reduced) { k = SC[cur].stages.length - 1; paint(); return; }
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen && step()) await sleep(2200);
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
