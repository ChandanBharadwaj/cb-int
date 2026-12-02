/* Consumer group rebalance: add/remove consumers; eager revokes everything, cooperative sticky moves only what must move. */
IA.widget('consumer-groups', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kcg-style')) document.head.append(el('style', { id: 'w-kcg-style', html: `
.w-kcg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin-top: 8px; }
.w-kcg-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-height: 74px; transition: all .3s; }
.w-kcg-c h5 { margin: 0 0 6px; font: 600 12px var(--mono); }
.w-kcg-c.new { border-color: var(--ok); }
.w-kcg-c.dead { border-color: var(--err); opacity: .5; }
.w-kcg-p { display: inline-block; font: 11px var(--mono); border: 1px solid var(--border); border-radius: 6px; padding: 2px 6px; margin: 2px; background: var(--surface); transition: all .3s; }
.w-kcg-p.paused { border-color: var(--err); color: var(--err); opacity: .55; }
.w-kcg-p.moved { border-color: var(--ok); color: var(--ok); }
.w-kcg-bar { font: 12px var(--mono); color: var(--text-3); margin-top: 6px; }
` }));
  const P = 6;
  let mode = 'coop', members = ['c0', 'c1'], owned = { c0: [0, 1, 2], c1: [3, 4, 5] }, nextId = 2, gen = 0, busy = false;
  const seg = el('div', { class: 'seg' });
  const modes = [['eager', 'Eager (range)'], ['coop', 'Cooperative sticky']].map(([m, t]) => { const b = el('button', { text: t }); if (m === mode) b.classList.add('on'); b.addEventListener('click', () => { mode = m; modes.forEach((x) => x.classList.toggle('on', x === b)); }); return b; });
  seg.append(...modes);
  const bAdd = el('button', { class: 'btn primary', text: '+ Consumer' }), bDel = el('button', { class: 'btn', text: '− Consumer' }), bReset = el('button', { class: 'btn', text: 'Reset' });
  const grid = el('div', { class: 'w-kcg-grid' }), bar = el('div', { class: 'w-kcg-bar' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-controls' }, seg), el('div', { class: 'w-controls' }, bAdd, bDel, bReset), grid, bar, cap);
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function draw(paused = [], moved = [], cls = {}) {
    grid.innerHTML = '';
    for (const m of members) grid.append(el('div', { class: 'w-kcg-c ' + (cls[m] || '') }, el('h5', { text: m + (owned[m].length ? '' : ' (idle)') }), ...owned[m].map((p) => el('span', { class: 'w-kcg-p' + (paused.includes(p) ? ' paused' : '') + (moved.includes(p) ? ' moved' : ''), text: 'P' + p }))));
    bar.textContent = `${members.length} consumers · ${P} partitions · processing: ${P - paused.length}/${P}`;
  }
  function target(ms) { // balanced sticky target counts
    const base = Math.floor(P / ms.length), extra = P % ms.length;
    return Object.fromEntries(ms.map((m, i) => [m, base + (i < extra ? 1 : 0)]));
  }
  async function rebalance(newMembers, why, cls) {
    if (busy) return; busy = true; const g = ++gen;
    const all = [...Array(P).keys()];
    const prev = Object.fromEntries(newMembers.map((m) => [m, (owned[m] || []).slice()]));
    const tgt = target(newMembers);
    let next;
    if (mode === 'eager') { // range-style deal from scratch
      next = Object.fromEntries(newMembers.map((m) => [m, []])); let i = 0;
      newMembers.forEach((m) => { for (let k = 0; k < tgt[m]; k++) next[m].push(i++); });
    } else {
      next = Object.fromEntries(newMembers.map((m) => [m, prev[m].slice()]));
      const free = all.filter((p) => !newMembers.some((m) => prev[m].includes(p)));
      newMembers.forEach((m) => { while (next[m].length > tgt[m]) free.push(next[m].pop()); });
      newMembers.forEach((m) => { while (next[m].length < tgt[m]) next[m].push(free.shift()); next[m].sort((x, y) => x - y); });
    }
    const movedP = all.filter((p) => !newMembers.some((m) => prev[m].includes(p) && next[m].includes(p)));
    const paused = mode === 'eager' ? all : movedP;
    members = newMembers; owned = Object.fromEntries(newMembers.map((m) => [m, mode === 'eager' ? [] : next[m].filter((p) => !movedP.includes(p))]));
    if (mode === 'eager') { members.forEach((m) => { owned[m] = prev[m]; }); draw(all, [], cls); say(`${why} <b>Eager:</b> every member revokes <b>all</b> partitions and waits at the JoinGroup/SyncGroup barrier. Processing: 0/${P}.`); }
    else { members.forEach((m) => { owned[m] = next[m].filter((p) => !movedP.includes(p)).concat(prev[m].filter((p) => movedP.includes(p))); }); draw(movedP, [], cls); say(`${why} <b>Cooperative:</b> round 1 revokes only ${movedP.map((p) => 'P' + p).join(', ') || 'nothing'}; the rest keep processing.`); }
    await sleep(reduced ? 0 : 1600); if (g !== gen) { busy = false; return; }
    owned = next; draw([], movedP, cls);
    say(`${why} Done: ${movedP.length} partition(s) changed owner${mode === 'eager' ? `, but all ${P} were paused during the rebalance` : ' (round 2 assigned them)'}. Commit offsets in <code>onPartitionsRevoked</code> to avoid reprocessing.`);
    busy = false;
  }
  bAdd.addEventListener('click', () => { if (members.length >= 7) return; const id = 'c' + nextId++; owned[id] = []; rebalance([...members, id], `${id} joined.`, { [id]: 'new' }); });
  bDel.addEventListener('click', () => { if (members.length <= 1) return; const gone = members[0]; rebalance(members.slice(1), `${gone} left (crash or deploy).`, {}); });
  function reset() { gen++; busy = false; members = ['c0', 'c1']; owned = { c0: [0, 1, 2], c1: [3, 4, 5] }; nextId = 2; draw(); say('Add a consumer in each mode and compare how many partitions stop. With 7 consumers one stays idle: more members than partitions don’t help.'); }
  bReset.addEventListener('click', reset);
  reset();
});

/* Intro: two groups both get every record; within a group partitions are shared. */
IA.widget('consumer-groups-intro', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-kcgi-style')) document.head.append(el('style', { id: 'w-kcgi-style', html: `
.w-kcgi { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.w-kcgi > div { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); }
.w-kcgi h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-kcgi .m { font: 11.5px var(--mono); margin: 3px 0; }
.w-kcgi .m span { display: inline-block; border: 1px solid var(--border); border-radius: 5px; padding: 0 5px; margin: 1px; background: var(--surface); }
.w-kcgi .m span.on { border-color: var(--accent); background: var(--accent-soft); }
` }));
  const groups = [['group “billing” (3 members)', [[0, 1], [2, 3], [4, 5]]], ['group “analytics” (1 member)', [[0, 1, 2, 3, 4, 5]]]];
  const chips = [];
  const cols = groups.map(([n, ms]) => el('div', {}, el('h5', { text: n }), ...ms.map((ps, i) => el('div', { class: 'm' }, 'member ' + i + ': ', ...ps.map((p) => { const c = el('span', { text: 'P' + p }); chips.push([p, c]); return c; })))));
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'A topic with 6 partitions, read by two groups.' }));
  const btn = el('button', { class: 'btn primary', text: '▶ Produce to each partition' });
  root.append(el('div', { class: 'w-controls' }, btn), el('div', { class: 'w-kcgi' }, ...cols), cap);
  let gen = 0;
  btn.addEventListener('click', async () => {
    const g = ++gen;
    for (let p = 0; p < 6; p++) {
      chips.forEach(([q, c]) => c.classList.toggle('on', q === p));
      cap.firstChild.textContent = `A record lands on P${p}: one billing member and the analytics member both get it.`;
      await sleep(reduced ? 0 : 800); if (g !== gen) return;
    }
    chips.forEach(([, c]) => c.classList.remove('on'));
    cap.firstChild.textContent = 'Within a group, partitions are shared out (work splitting). Across groups, everyone gets everything (fan-out).';
  });
});
