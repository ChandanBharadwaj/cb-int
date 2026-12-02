/* Beginner intro: one record is written to the leader, copied by followers, then committed. */
IA.widget('replication-isr-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-risri-style')) document.head.append(el('style', { id: 'w-risri-style', html: `
.w-risri-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.w-risri-b { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-height: 92px; transition: all .3s; }
.w-risri-b h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-risri-b.lead { border-color: var(--accent); }
.w-risri-b.off { opacity: .35; }
.w-risri-m { display: inline-block; font-family: var(--mono); font-size: 11.5px; padding: 3px 7px; border-radius: 6px; border: 1.5px solid var(--accent); margin: 2px; background: var(--surface); animation: capin .35s ease both; }
.w-risri-m.ok { background: var(--accent); color: var(--surface); }
` }));
  const names = ['Leader (broker 1)', 'Follower (broker 2)', 'Follower (broker 3)'];
  const boxes = names.map((n, i) => el('div', { class: 'w-risri-b' + (i === 0 ? ' lead' : '') }, el('h5', { text: n }), el('div', {})));
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press “Show me” to follow one record through replication.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(el('div', { class: 'w-risri-row' }, boxes), el('div', { class: 'w-controls', style: { marginTop: '12px', justifyContent: 'center' } }, btn), cap);
  const put = (i, ok) => boxes[i].lastChild.append(el('span', { class: 'w-risri-m' + (ok ? ' ok' : ''), text: 'order#42' }));
  const F = [
    [() => put(0), 'The producer sends “order#42” to the leader. It is written, but not yet safe: only one copy exists.'],
    [() => put(1), 'Follower 2 fetches it. Two copies.'],
    [() => put(2), 'Follower 3 fetches it. Every in-sync replica has it.'],
    [() => boxes.forEach((b) => b.querySelectorAll('.w-risri-m').forEach((m) => m.classList.add('ok'))), 'The leader moves the high watermark: the record is <b>committed</b>. The producer gets its ack and consumers can read it.'],
    [() => { boxes[0].classList.add('off'); boxes[0].classList.remove('lead'); boxes[1].classList.add('lead'); boxes[1].firstChild.textContent = 'New leader (broker 2)'; }, 'Broker 1 dies. Broker 2 was in sync, so it takes over with “order#42” intact. Nothing committed is lost.']
  ];
  let gen = 0;
  function clear() { boxes.forEach((b, i) => { b.className = 'w-risri-b' + (i === 0 ? ' lead' : ''); b.firstChild.textContent = names[i]; b.lastChild.innerHTML = ''; }); }
  btn.addEventListener('click', async () => {
    const g = ++gen; clear();
    for (const [fn, t] of F) {
      fn(); cap.firstChild.innerHTML = t;
      if (!reduced) { await sleep(2000); if (g !== gen) return; }
    }
  });
});
