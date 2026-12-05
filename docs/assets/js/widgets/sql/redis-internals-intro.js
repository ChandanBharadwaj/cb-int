/* Beginner intro: one thread runs commands in order; a single slow command blocks the queue. */
IA.widget('redis-internals-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-rdii-style')) document.head.append(el('style', { id: 'w-rdii-style', html: `
.w-rdii-q { display: flex; flex-wrap: wrap; gap: 6px; min-height: 34px; margin: 8px 0; }
.w-rdii-c { font-family: var(--mono); font-size: 12px; padding: 5px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); transition: all .3s; }
.w-rdii-c.run { border-color: var(--accent); background: var(--accent-soft); }
.w-rdii-c.done { opacity: .35; }
.w-rdii-c.slow { border-color: var(--err); }
.w-rdii-c.wait { border-color: var(--err); color: var(--err); }
` }));
  const FAST = ['GET user:1', 'INCR views', 'ZADD lb 90 ana', 'HGET cart:7 sku', 'SET s:abc …', 'LPUSH feed x'];
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Commands queue up and one thread runs them one at a time.' }));
  const q = el('div', { class: 'w-rdii-q' });
  const b1 = el('button', { class: 'btn primary', text: '▶ Fast commands' });
  const b2 = el('button', { class: 'btn', text: '▶ Add KEYS *' });
  root.append(el('div', { class: 'w-controls' }, b1, b2), q, cap);
  let gen = 0;
  async function run(withSlow) {
    const g = ++gen; q.innerHTML = '';
    const list = withSlow ? [FAST[0], FAST[1], 'KEYS *', ...FAST.slice(2)] : FAST;
    const chips = list.map((t) => el('span', { class: 'w-rdii-c' + (t === 'KEYS *' ? ' slow' : ''), text: t }));
    q.append(...chips);
    for (let i = 0; i < chips.length; i++) {
      chips[i].classList.add('run');
      const slow = list[i] === 'KEYS *';
      if (slow) { chips.slice(i + 1).forEach((c) => c.classList.add('wait')); cap.firstChild.textContent = 'KEYS * scans every key (O(N)). Everyone behind it waits, even a 1 µs GET.'; }
      else cap.firstChild.textContent = `${list[i]}: takes microseconds. Nothing else runs meanwhile, so it is atomic.`;
      await sleep(reduced ? 150 : slow ? 2600 : 550); if (g !== gen) return;
      chips[i].classList.remove('run'); chips[i].classList.add('done'); if (slow) chips.forEach((c) => c.classList.remove('wait'));
    }
    cap.firstChild.textContent = withSlow ? 'Use SCAN (incremental) instead of KEYS, and avoid O(N) commands on big keys.' : 'One thread, no locks: every command is atomic. INCR never loses an update.';
  }
  b1.addEventListener('click', () => run(false)); b2.addEventListener('click', () => run(true));
});
