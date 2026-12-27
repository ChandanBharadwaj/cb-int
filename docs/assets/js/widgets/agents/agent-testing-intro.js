/* Beginner intro: one run is a coin. Try the same task ten times and see what single runs, pass@3 and pass^3 say. */
IA.widget('agent-testing-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-atsti-style')) document.head.append(el('style', { id: 'w-atsti-style', html: `
.w-atsti-r { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; max-width: 460px; margin: 10px 0; } .w-atsti-r span { aspect-ratio: 1; display: grid; place-items: center; border-radius: 7px; border: 1px solid var(--border); color: var(--text-3); font-size: 15px; background: var(--surface); } .w-atsti-r .y { color: var(--ok); border-color: var(--ok); } .w-atsti-r .n { color: var(--err); border-color: var(--err); }
.w-atsti-b { display: grid; grid-template-columns: 150px minmax(0, 1fr) 44px; gap: 8px; align-items: center; font-size: 13px; color: var(--text-2); padding: 3px 0; } .w-atsti-b i { display: block; height: 12px; border-radius: 5px; background: var(--accent); } .w-atsti-b b { font-family: var(--mono); font-weight: 500; text-align: right; }
@media (max-width: 480px) { .w-atsti-b { grid-template-columns: 118px minmax(0, 1fr) 40px; } }
` }));
  let p = 80, seed = 5, res = [], first = null; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const val = el('b'), inp = el('input', { type: 'range', min: 10, max: 99, value: p, 'aria-label': 'Success rate per attempt' }), row = el('div', { class: 'w-atsti-r' }), bars = el('div');
  const one = el('button', { type: 'button', class: 'btn', text: 'Run once' }), ten = el('button', { type: 'button', class: 'btn primary', text: 'Run 10 times' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  inp.addEventListener('input', () => { p = +inp.value; res = []; draw(); });
  one.addEventListener('click', () => { if (res.length >= 10) res = []; res.push(rnd() < p / 100); draw(); }); ten.addEventListener('click', () => { res = Array.from({ length: 10 }, () => rnd() < p / 100); draw(); });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', text: 'The same task, the same agent. Set how often it really succeeds and run it.' }), el('div', { class: 'w-controls', style: { margin: '8px 0 0' } }, el('label', {}, 'True success rate', inp, val), one, ten), row, bars), cap);
  function draw() {
    val.textContent = p + '%'; row.innerHTML = ''; bars.innerHTML = '';
    for (let i = 0; i < 10; i++) row.append(el('span', { class: res[i] === undefined ? '' : res[i] ? 'y' : 'n', text: res[i] === undefined ? '·' : res[i] ? '✓' : '✗' }));
    const q = p / 100; [['One attempt', q], ['At least 1 of 3 (pass@3)', 1 - (1 - q) ** 3], ['All 3 of 3 (pass^3)', q ** 3]].forEach(([l, v]) => bars.append(el('div', { class: 'w-atsti-b' }, el('span', { text: l }), el('span', {}, el('i', { style: { width: v * 100 + '%' } })), el('b', { text: Math.round(v * 100) + '%' }))));
    const k = res.filter(Boolean).length;
    cap.firstChild.textContent = !res.length ? 'Before you press: how sure would you be after one green run?' : res.length < 10 ? `${res.length} run${res.length > 1 ? 's' : ''}, ${k} good. ` + (res.length === 1 ? (res[0] ? 'Green once. An agent with only 30% would show this picture in 30 of 100 demos.' : 'Red once. That says little about how good the agent is, too.') : 'Keep going until ten.') : `${k} of 10 were good, the truth is ${p}%. Press again: the number changes, the agent does not. And a customer who needs three correct results in a row gets them in only ${Math.round(q ** 3 * 100)}% of the cases.`;
  }
  draw();
});
