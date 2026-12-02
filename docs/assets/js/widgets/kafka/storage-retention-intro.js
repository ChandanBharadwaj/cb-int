/* Beginner intro: a log grows, segments roll, the oldest segment is deleted as a whole. */
IA.widget('storage-retention-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-streti-style')) document.head.append(el('style', { id: 'w-streti-style', html: `
.w-streti-row { display: flex; gap: 8px; flex-wrap: wrap; min-height: 70px; align-items: flex-start; }
.w-streti-s { border: 1.5px solid var(--border); border-radius: 10px; padding: 6px; background: var(--surface-2); display: flex; gap: 4px; flex-wrap: wrap; max-width: 120px; transition: all .4s; }
.w-streti-s.act { border-style: dashed; border-color: var(--accent); }
.w-streti-s.gone { opacity: 0; transform: translateY(-8px); }
.w-streti-d { width: 18px; height: 18px; border-radius: 4px; background: var(--accent); animation: capin .3s ease both; }
` }));
  const row = el('div', { class: 'w-streti-row' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press “Show me” to watch a partition’s files over a few weeks.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Show me' });
  root.append(row, el('div', { class: 'w-controls', style: { marginTop: '12px', justifyContent: 'center' } }, btn), cap);
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen; row.innerHTML = '';
    const segs = [];
    const say = (t) => { cap.firstChild.innerHTML = t; };
    const pause = async (ms) => { if (!reduced) await sleep(ms); return g === gen; };
    let cur = null;
    for (let i = 0; i < 12; i++) {
      if (i % 4 === 0) {
        if (cur) cur.classList.remove('act');
        cur = el('div', { class: 'w-streti-s act' }); segs.push(cur); row.append(cur);
        say(i ? 'The file is full: it is <b>closed</b> and a new one starts.' : 'Each square is a batch of records, appended to the newest file.');
      }
      cur.append(el('span', { class: 'w-streti-d' }));
      if (!(await pause(500))) return;
    }
    say('A week passes: the first file’s newest record is older than <code>retention.ms</code>…');
    if (!(await pause(1600))) return;
    segs[0].classList.add('gone');
    say('…so the <b>whole file</b> is deleted. Single records are never deleted one by one, and the newest (dashed) file is never deleted.');
    if (!(await pause(900))) return;
    segs[0].remove();
  });
});
