/* Live fuzzy matching: typed name vs an invented watchlist, threshold slider, labelled test set. */
IA.widget('sanc-screening', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sscr-style')) document.head.append(el('style', { id: 'w-sscr-style', html: `
.w-sscr-in { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; font-size: 13px; }
.w-sscr-in input[type=text] { flex: 1 1 200px; min-width: 0; padding: 7px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font-family: var(--mono); font-size: 13px; }
.w-sscr-in input[type=range] { flex: 1 1 140px; min-width: 100px; }
.w-sscr-in output { font-family: var(--mono); font-weight: 700; }
.w-sscr-row { display: grid; grid-template-columns: minmax(0, 190px) 1fr 44px; gap: 8px; align-items: center; margin: 4px 0; font-size: 12.5px; }
.w-sscr-row span.n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.w-sscr-bar { position: relative; height: 14px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
.w-sscr-bar i { display: block; height: 100%; background: var(--text-3); }
.w-sscr-row.hit .w-sscr-bar i { background: var(--err); }
.w-sscr-row.hit b { color: var(--err); }
.w-sscr-bar u { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--accent); }
.w-sscr-row b { font-family: var(--mono); font-weight: 600; text-align: right; }
.w-sscr-set { display: flex; flex-wrap: wrap; gap: 5px; margin: 6px 0; }
.w-sscr-set button { border: 1px solid var(--border); border-radius: 8px; padding: 3px 8px; font-size: 12px; background: var(--surface); color: var(--text); cursor: pointer; }
.w-sscr-set button.tp { border-color: var(--ok); color: var(--ok); }
.w-sscr-set button.fn { border-color: var(--err); color: var(--err); font-weight: 700; }
.w-sscr-set button.fp { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.w-sscr-set button.tn { color: var(--text-3); }
@media (max-width: 480px) { .w-sscr-row { grid-template-columns: minmax(0, 118px) 1fr 40px; font-size: 11.5px; } }
` }));
  const STOP = new Set(['LTD', 'LIMITED', 'LLC', 'FZE', 'CO', 'COMPANY', 'THE', 'INC', 'GMBH', 'AL', 'EL']);
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t));
  function jaro(s, t) {
    if (s === t) return 1;
    const w = Math.max(0, Math.floor(Math.max(s.length, t.length) / 2) - 1), sm = [], tm = [];
    let m = 0;
    for (let i = 0; i < s.length; i++) for (let j = Math.max(0, i - w); j <= Math.min(t.length - 1, i + w); j++) { if (tm[j] || s[i] !== t[j]) continue; sm[i] = tm[j] = true; m++; break; }
    if (!m) return 0;
    let k = 0, h = 0;
    for (let i = 0; i < s.length; i++) { if (!sm[i]) continue; while (!tm[k]) k++; if (s[i] !== t[k]) h++; k++; }
    return (m / s.length + m / t.length + (m - h / 2) / m) / 3;
  }
  function jw(s, t) { const j = jaro(s, t); let p = 0; while (p < Math.min(4, s.length, t.length) && s[p] === t[p]) p++; return j + p * 0.1 * (1 - j); }
  function score(q, e) {
    const a = norm(q), b = norm(e);
    if (!a.length || !b.length) return 0;
    return Math.max(jw(a.join(' '), b.join(' ')), jw([...a].sort().join(' '), [...b].sort().join(' ')));
  }
  const LIST = ['Mikhail Zorvanek', 'Muhammad al-Tarzouki', 'Aldous Vexmoor', 'Kestrelwind Shipping Ltd', 'Bluegate Orvessa Trading FZE', 'Li Zhenquor'];
  // [name, is it really the listed party?]
  const TEST = [['Mikhail Zorvanek', 1], ['Mikhael Zorvanyek', 1], ['Zorvanek, Mikhail', 1], ['M. Zorvanek', 1], ['Mohamed Altarzouki', 1], ['Kestrel Wind Shipping Limited', 1], ['Orvessa Bluegate Trading', 1],
    ['Michael Zorn', 0], ['Kestrel Shipping Ltd', 0], ['Aldo Moore', 0], ['Bluewater Trading LLC', 0], ['Li Zhen', 0]];
  const best = (q) => Math.max(...LIST.map((e) => score(q, e)));
  let th = 0.88;
  const input = el('input', { type: 'text', value: 'Mohamed Altarzouki', 'aria-label': 'Name to screen', spellcheck: 'false' });
  const range = el('input', { type: 'range', min: '0.70', max: '1', step: '0.01', value: '0.88', 'aria-label': 'Alert threshold' });
  const out = el('output', { text: '0.88' });
  const rows = el('div'), set = el('div', { class: 'w-sscr-set' }), tally = el('div', { class: 'tiny' });
  const legend = el('div', { class: 'tiny', text: 'Green outline: real match, alerted · red: real match, missed · filled: innocent but alerted · grey: innocent, passed' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  input.addEventListener('input', render);
  range.addEventListener('input', () => { th = +range.value; out.textContent = th.toFixed(2); render(); });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-sscr-in' }, el('label', { text: 'Screen this name:' }), input),
    el('div', { class: 'w-sscr-in' }, el('label', { text: 'Alert at or above:' }), range, out),
    el('div', { class: 'kicker', text: 'Watchlist (invented names) · score of your input' }), rows,
    el('div', { class: 'kicker', style: { marginTop: '12px' }, text: 'Test set at this threshold · click a name to load it' }), set, legend, tally, cap));
  function render() {
    const q = input.value;
    rows.innerHTML = '';
    let top = 0, topName = '';
    LIST.forEach((e) => {
      const s = score(q, e); if (s > top) { top = s; topName = e; }
      rows.append(el('div', { class: 'w-sscr-row' + (s >= th ? ' hit' : '') }, el('span', { class: 'n', text: e, title: e }),
        el('div', { class: 'w-sscr-bar' }, el('i', { style: { width: (s * 100).toFixed(1) + '%' } }), el('u', { style: { left: (th * 100) + '%' } })), el('b', { text: s.toFixed(2) })));
    });
    set.innerHTML = '';
    const c = { tp: 0, fn: 0, fp: 0, tn: 0 };
    TEST.forEach(([n, real]) => {
      const hit = best(n) >= th, k = real ? (hit ? 'tp' : 'fn') : (hit ? 'fp' : 'tn'); c[k]++;
      const b = el('button', { class: k, text: n, title: ({ tp: 'real match, alerted', fn: 'real match, MISSED', fp: 'innocent, alerted (false positive)', tn: 'innocent, passed' })[k] });
      b.addEventListener('click', () => { input.value = n; render(); });
      set.append(b);
    });
    tally.textContent = `Real matches caught ${c.tp} of 7 · missed ${c.fn} · innocent names stopped ${c.fp} of 5 · alerts ${c.tp + c.fp}, of which false ${c.fp}`;
    const t = cap.firstChild;
    cap.className = 'caption ' + (c.fn ? 'err' : c.fp > 2 ? 'warn' : 'ok');
    const mine = !q.trim() ? 'Type a name. ' : top >= th ? `“${q}” scores ${top.toFixed(2)} against “${topName}”: alert, hold the transaction. ` : `“${q}” scores at most ${top.toFixed(2)} (${topName}): no alert. `;
    t.textContent = mine + (c.fn ? `At ${th.toFixed(2)} the test set has ${c.fn} missed real match${c.fn > 1 ? 'es' : ''} (red, bold). A miss is a violation, so this threshold is not acceptable, however quiet the queue is.` : c.fp ? `No real match is missed, at the price of ${c.fp} false alert${c.fp > 1 ? 's' : ''} that a person must clear. Secondary data such as date of birth or country would remove most of them.` : 'No misses and no false alerts on this small set.');
  }
  render();
});
