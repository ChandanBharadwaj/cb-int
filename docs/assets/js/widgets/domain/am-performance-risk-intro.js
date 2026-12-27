/* Beginner intro: returns multiply. +x% then -x% does not get you back to the start. */
IA.widget('am-performance-risk-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ampi-style')) document.head.append(el('style', { id: 'w-ampi-style', html: `
.w-ampi-g { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; align-items: end; height: 120px; }
.w-ampi-c { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; font-size: 12px; color: var(--text-3); }
.w-ampi-c i { display: block; width: 70%; background: var(--accent); border-radius: 5px 5px 0 0; opacity: .85; }
.w-ampi-c b { font-family: var(--mono); color: var(--text); font-size: 13px; }
.w-ampi-r { font-size: 13.5px; margin-top: 8px; } .w-ampi-r b { font-family: var(--mono); }
` }));
  const inp = el('input', { type: 'range', min: 0, max: 50, step: 5, value: 20, 'aria-label': 'Size of the gain and the loss in percent', style: { width: '100%' } });
  const cols = ['Start', 'After the gain', 'After the loss'].map((l) => { const bar = el('i'), v = el('b'); return { box: el('div', { class: 'w-ampi-c' }, v, bar, el('span', { text: l })), bar, v }; });
  const res = el('div', { class: 'w-ampi-r', 'aria-live': 'polite' });
  function draw() {
    const x = inp.value / 100, vals = [100, 100 * (1 + x), 100 * (1 + x) * (1 - x)];
    cols.forEach((c, i) => { c.bar.style.height = (vals[i] / 150 * 80) + 'px'; c.v.textContent = '$' + vals[i].toFixed(2); });
    res.innerHTML = `+${inp.value}% then −${inp.value}%: adding gives <b>0%</b>, but chain-linking gives (1 + ${x.toFixed(2)}) × (1 − ${x.toFixed(2)}) − 1 = <b>${((vals[2] / 100 - 1) * 100).toFixed(2)}%</b>. The loss applies to a bigger amount than the gain did.`;
  }
  inp.addEventListener('input', draw);
  root.append(el('div', { class: 'tiny', text: 'Drag to set the size of a gain followed by an equal loss.' }), inp, el('div', { class: 'w-ampi-g' }, cols.map((c) => c.box)), res); draw();
});
