/* Beginner intro: why waiting time explodes near full occupancy (Erlang C for one half hour). */
IA.widget('tel-care-assurance-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tcai-style')) document.head.append(el('style', { id: 'w-tcai-style', html: `
.w-tcai-b { height: 16px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); overflow: hidden; margin: 3px 0 10px; }
.w-tcai-b i { display: block; height: 100%; background: var(--accent); transition: width .3s; }
.w-tcai-b i.bad { background: var(--err); }
.w-tcai-l { font-size: 13px; color: var(--text-2); display: flex; justify-content: space-between; gap: 8px; }
.w-tcai-l b { font-family: var(--mono); color: var(--text); }
.w-tcai-r { display: grid; gap: 2px; font-size: 13px; color: var(--text-2); margin-bottom: 10px; }
` }));
  const CALLS = 100, AHT = 300, SEC = 1800, load = CALLS * AHT / SEC;
  function erlang(n) {
    if (n <= load) return null;
    let b = 1;
    for (let k = 1; k <= n; k++) b = load * b / (k + load * b);
    const pw = b / (1 - (load / n) * (1 - b));
    return { occ: load / n, sl: 1 - pw * Math.exp(-(n - load) * 20 / AHT), wait: pw * AHT / (n - load) };
  }
  const range = el('input', { type: 'range', min: 16, max: 26, value: 17, 'aria-label': 'Agents on the phones' });
  const lab = el('span');
  const rows = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const bar = (name, val, pct, bad) => [el('div', { class: 'w-tcai-l' }, el('span', { text: name }), el('b', { text: val })), el('div', { class: 'w-tcai-b' }, el('i', { class: bad ? 'bad' : '', style: { width: pct + '%', transition: ctx.reduced ? 'none' : '' } }))];
  function draw() {
    const n = +range.value, r = erlang(n);
    lab.innerHTML = `Agents on the phones: <b>${n}</b>`;
    rows.innerHTML = '';
    if (!r) {
      rows.append(...bar('Agents busy', '100%', 100, true), ...bar('Answered within 20 seconds', 'near 0%', 1, true), ...bar('Average wait', 'keeps growing', 100, true));
      cap.firstChild.textContent = `The work is ${load.toFixed(1)} agents’ worth and only ${n} are there. The queue grows for as long as the calls keep coming.`;
      return;
    }
    const w = r.wait >= 90 ? (r.wait / 60).toFixed(1) + ' min' : Math.round(r.wait) + ' s';
    rows.append(...bar('Agents busy', Math.round(r.occ * 100) + '%', r.occ * 100, r.occ > 0.9), ...bar('Answered within 20 seconds', Math.round(r.sl * 100) + '%', r.sl * 100, r.sl < 0.8), ...bar('Average wait', w, Math.min(100, r.wait / 3), r.wait > 60));
    cap.firstChild.textContent = r.sl >= 0.8
      ? `Target met: 80% within 20 seconds. Agents are idle ${Math.round((1 - r.occ) * 100)}% of the time, and that is the price of a short queue, not waste.`
      : `Enough people on average, yet callers wait ${w}. Calls come in clumps, and at ${Math.round(r.occ * 100)}% busy there is no slack to absorb them. Add an agent and watch the wait fall.`;
  }
  range.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: '100 calls arrive at random in half an hour, 5 minutes each. Move the slider to add or remove agents.' }), el('label', { class: 'w-tcai-r' }, lab, range), rows, cap); draw();
});
