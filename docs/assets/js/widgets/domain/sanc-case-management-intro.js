/* Beginner intro: alert volume x minutes per alert -> analyst workload, and how few alerts are real. */
IA.widget('sanc-case-management-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-scmi-style')) document.head.append(el('style', { id: 'w-scmi-style', html: `
.w-scmi-r { display: grid; grid-template-columns: minmax(0, 150px) 1fr 62px; gap: 8px; align-items: center; font-size: 12.5px; margin: 5px 0; }
.w-scmi-r input { width: 100%; min-width: 0; }
.w-scmi-r output { font-family: var(--mono); font-weight: 700; text-align: right; }
.w-scmi-o { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin-top: 8px; }
.w-scmi-o div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 9px; background: var(--surface-2); }
.w-scmi-o small { display: block; font-size: 11px; color: var(--text-3); }
.w-scmi-o b { font-family: var(--mono); font-size: 15px; }
@media (max-width: 480px) { .w-scmi-r { grid-template-columns: minmax(0, 104px) 1fr 54px; font-size: 11.5px; } }
` }));
  const S = [['Alerts per day', 100, 5000, 100, 2000, (v) => v], ['Minutes per alert', 1, 15, 1, 6, (v) => v + ' min'], ['False positives', 950, 999, 1, 995, (v) => (v / 10).toFixed(1) + '%']];
  const inp = [], outs = [];
  const rows = S.map(([l, min, max, step, val, f], i) => {
    inp[i] = el('input', { type: 'range', min, max, step, value: val, 'aria-label': l }); outs[i] = el('output');
    inp[i].addEventListener('input', draw);
    return el('label', { class: 'w-scmi-r' }, el('span', { text: l }), inp[i], outs[i]);
  });
  const o = el('div', { class: 'w-scmi-o' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    const [a, m, fp] = inp.map((x) => +x.value);
    S.forEach((s, i) => { outs[i].textContent = s[5](+inp[i].value); });
    const hours = a * m / 60, staff = Math.ceil(hours / 7), real = a * (1000 - fp) / 1000;
    o.innerHTML = '';
    [['Review time per day', hours.toFixed(0) + ' h'], ['Analysts (7 h each)', String(staff)], ['Real matches per day', real.toFixed(real < 10 ? 1 : 0)]].forEach(([k, v]) => o.append(el('div', {}, el('small', { text: k }), el('b', { text: v }))));
    cap.firstChild.textContent = `${a} alerts × ${m} min = ${hours.toFixed(0)} hours of review a day, to find about ${real.toFixed(real < 10 ? 1 : 0)} real match${real === 1 ? '' : 'es'}. The work is almost all clearing false alarms, and every one of them is holding a booking or a payment while it waits.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Move the sliders (your own assumptions, not industry figures).' }), ...rows, o, cap); draw();
});
