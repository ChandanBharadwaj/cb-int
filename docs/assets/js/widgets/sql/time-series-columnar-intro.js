/* Beginner intro: time chunks + dropping whole chunks for retention. */
IA.widget('time-series-columnar-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-tsci-style')) document.head.append(el('style', { id: 'w-tsci-style', html: `
.w-tsci-row { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; margin: 10px 0; }
.w-tsci-c { border: 1px solid var(--border); border-radius: 8px; padding: 8px 6px; min-width: 62px; text-align: center; font-size: 12px; background: var(--surface); transition: all .3s; }
.w-tsci-c small { display: block; color: var(--text-3); font-size: 10.5px; }
.w-tsci-c.hit { border-color: var(--accent); background: var(--accent-soft); }
.w-tsci-c.skip { opacity: .35; }
.w-tsci-c.gone { border-color: var(--err); text-decoration: line-through; opacity: .4; }
.w-tsci-c.new { border-color: var(--ok); }
.w-tsci-m { text-align: center; font-weight: 600; min-height: 22px; }
` }));
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  let chunks = [];
  const row = el('div', { class: 'w-tsci-row' });
  const msg = el('div', { class: 'w-tsci-m', 'aria-live': 'polite' });
  const reset = () => { chunks = days.map((d) => el('div', { class: 'w-tsci-c' }, d, el('small', { text: '1.4M rows' }))); row.replaceChildren(...chunks); msg.textContent = 'One chunk per day of readings.'; };
  const b1 = el('button', { class: 'btn primary', text: 'Query “last 2 days”' }), b2 = el('button', { class: 'btn', text: 'Insert new day' }), b3 = el('button', { class: 'btn', text: 'Retention: keep 7 days' }), b4 = el('button', { class: 'btn', text: '↺' });
  root.append(msg, row, el('div', { class: 'w-controls', style: { justifyContent: 'center' } }, b1, b2, b3, b4));
  const clr = () => chunks.forEach((c) => c.classList.remove('hit', 'skip'));
  b1.addEventListener('click', async () => { clr(); const live = chunks.filter((c) => !c.classList.contains('gone'));
    live.forEach((c, i) => c.classList.add(i >= live.length - 2 ? 'hit' : 'skip')); msg.textContent = 'Only the 2 newest chunks are read. The planner skips the rest without opening them.'; });
  b2.addEventListener('click', () => { clr(); const c = el('div', { class: 'w-tsci-c new' }, 'Mon', el('small', { text: 'new chunk' })); chunks.push(c); row.append(c); msg.textContent = 'New rows go into a new chunk. Old chunks stay untouched.'; });
  b3.addEventListener('click', async () => { clr(); const live = chunks.filter((c) => !c.classList.contains('gone'));
    for (const c of live.slice(0, Math.max(0, live.length - 7))) { c.classList.add('gone'); if (!reduced) await sleep(300); }
    msg.textContent = live.length > 7 ? 'The oldest chunk is dropped as a whole table. It is near-instant, with no row-by-row DELETE.' : 'Only 7 days so far: nothing to drop. Insert a new day first.'; });
  b4.addEventListener('click', reset);
  reset();
});
