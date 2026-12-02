/* Beginner intro: the same crash, three outcomes depending on the order of "do the work" and "tick it off". */
IA.widget('delivery-semantics-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-dsemi-style')) document.head.append(el('style', { id: 'w-dsemi-style', html: `
.w-dsemi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.w-dsemi-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); transition: all .3s; }
.w-dsemi-c h5 { margin: 0 0 6px; font-size: 13px; }
.w-dsemi-c ol { margin: 0; padding-left: 18px; font-size: 12.5px; }
.w-dsemi-c li.on { color: var(--accent); font-weight: 700; }
.w-dsemi-c li.crash { color: var(--err); font-weight: 700; }
.w-dsemi-r { margin-top: 8px; font-size: 12.5px; font-weight: 700; min-height: 18px; }
.w-dsemi-r.bad { color: var(--err); } .w-dsemi-r.ok { color: var(--ok); }
` }));
  const C = [
    ['At most once', ['tick “paid”', '💥 crash', 'pay the bill'], 'Bill never paid: lost', 'bad'],
    ['At least once', ['pay the bill', '💥 crash', 'tick “paid”'], 'Restart pays again: duplicate', 'bad'],
    ['Exactly once (effect)', ['pay with reference #42', '💥 crash', 'tick “paid”'], 'Restart retries #42, bank says “already paid”: once', 'ok']
  ];
  const cards = C.map(([t, steps]) => el('div', { class: 'w-dsemi-c' }, el('h5', { text: t }), el('ol', {}, steps.map((s) => el('li', { text: s }))), el('div', { class: 'w-dsemi-r' })));
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Same crash, same moment. Press “Show me” to see what each order of steps leads to.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(el('div', { class: 'w-dsemi-g' }, cards), el('div', { class: 'w-controls', style: { marginTop: '12px', justifyContent: 'center' } }, btn), cap);
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen;
    cards.forEach((c) => { c.querySelectorAll('li').forEach((l) => { l.className = ''; }); c.lastChild.textContent = ''; c.lastChild.className = 'w-dsemi-r'; });
    for (let i = 0; i < 3; i++) {
      cards.forEach((c) => { const li = c.querySelectorAll('li')[i]; li.className = i === 1 ? 'crash' : 'on'; });
      cap.firstChild.textContent = i === 1 ? 'The process crashes here and restarts.' : i === 0 ? 'First step…' : 'After the restart, the work is retried from the last tick.';
      if (!reduced) { await sleep(1600); if (g !== gen) return; }
    }
    cards.forEach((c, i) => { c.lastChild.textContent = C[i][2]; c.lastChild.classList.add(C[i][3]); });
    cap.firstChild.textContent = 'Kafka gives you at least once by default. Exactly-once effects need idempotency (the reference #42) or an atomic commit.';
  });
});
