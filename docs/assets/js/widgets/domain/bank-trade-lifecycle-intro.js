/* Beginner intro: pick a trade day and a settlement cycle; a two-week strip shows T and the settlement day, skipping the weekend. */
IA.widget('bank-trade-lifecycle-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-btli-style')) document.head.append(el('style', { id: 'w-btli-style', html: `
.w-btli-w { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin: 8px 0; }
.w-btli-d { border: 1px solid var(--border); border-radius: 8px; padding: 5px 2px; text-align: center; font-size: 11.5px; background: var(--surface); min-height: 44px; }
.w-btli-d.we { background: var(--surface-2); color: var(--text-3); }
.w-btli-d.t { border-color: var(--accent); background: var(--accent-soft); }
.w-btli-d.s { border-color: var(--ok); }
.w-btli-d b { display: block; font-family: var(--mono); font-size: 11.5px; min-height: 15px; }
.w-btli-d.t b { color: var(--accent); } .w-btli-d.s b { color: var(--ok); }
.w-btli-r { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 6px; }
` }));
  const D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  let trade = 3, n = 1;
  const strip = el('div', { class: 'w-btli-w' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function seg(items, get, set, label) {
    const s = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    items.forEach(([v, text]) => { const b = el('button', { text, class: get() === v ? 'on' : '', 'aria-pressed': String(get() === v) }); b.addEventListener('click', () => { set(v); [...s.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); }); s.append(b); });
    return s;
  }
  function draw() {
    let d = trade, left = n;
    while (left > 0) { d++; if (d % 7 < 5) left--; }
    strip.innerHTML = '';
    for (let i = 0; i < 14; i++) {
      const we = i % 7 >= 5, isT = i === trade, isS = i === d;
      strip.append(el('div', { class: 'w-btli-d' + (we ? ' we' : '') + (isT ? ' t' : '') + (isS ? ' s' : '') }, D[i % 7], el('b', { text: isT ? 'T' : isS ? 'T+' + n : '' })));
    }
    const cal = d - trade;
    cap.firstChild.textContent = `Trade on ${D[trade]}: price and risk are fixed that day. Securities and cash change hands ${n} business day${n > 1 ? 's' : ''} later, on ${D[d % 7]}${d >= 7 ? ' of the next week' : ''}` + (cal > n ? `. The weekend does not count, so the buyer waits ${cal} calendar days.` : '.') + ' A market holiday would push it out further.';
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose the trade day and the settlement cycle.' }),
    el('div', { class: 'w-btli-r' }, seg(D.slice(0, 5).map((x, i) => [i, x]), () => trade, (v) => { trade = v; }, 'Trade day')),
    el('div', { class: 'w-btli-r' }, seg([[1, 'T+1 (US since 2024)'], [2, 'T+2 (Europe today)']], () => n, (v) => { n = v; }, 'Settlement cycle')),
    strip, cap); draw();
});
