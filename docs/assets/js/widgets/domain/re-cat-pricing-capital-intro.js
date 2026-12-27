/* Beginner intro: return period -> probability of at least one exceedance over a horizon. */
IA.widget('re-cat-pricing-capital-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-recpi-style')) document.head.append(el('style', { id: 'w-recpi-style', html: `
.w-recpi-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 6px 16px; }
.w-recpi-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-recpi-sl label b { color: var(--text); font-family: var(--mono); }
.w-recpi-bar { height: 22px; border: 1px solid var(--border); border-radius: 11px; overflow: hidden; background: var(--surface-2); margin: 10px 0 4px; max-width: 560px; }
.w-recpi-bar i { display: block; height: 100%; background: var(--accent); transition: width .3s; }
.w-recpi-f { font-family: var(--mono); font-size: 12.5px; color: var(--text-3); overflow-wrap: anywhere; }
.w-recpi-f b { color: var(--accent); }
` }));
  const S = { rp: 100, yrs: 100 };
  const bar = el('i'), f = el('div', { class: 'w-recpi-f' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function slider(key, label, min, max, step, fmt) {
    const out = el('b', { text: fmt(S[key]) });
    const inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    inp.addEventListener('input', () => { S[key] = +inp.value; out.textContent = fmt(S[key]); draw(); });
    return el('label', {}, label + ' ', out, inp);
  }
  function draw() {
    const q = 1 - 1 / S.rp, p = 1 - Math.pow(q, S.yrs);
    bar.style.width = (p * 100) + '%';
    f.innerHTML = `1 − (1 − 1/${S.rp})^${S.yrs} = 1 − ${q.toFixed(4)}^${S.yrs} = <b>${(p * 100).toFixed(1)}%</b>`;
    cap.firstChild.textContent = `A 1-in-${S.rp} loss has a ${(100 / S.rp).toFixed(2).replace(/\.?0+$/, '')}% chance each year. Over ${S.yrs} year${S.yrs === 1 ? '' : 's'} the chance of at least one is ${(p * 100).toFixed(1)}%.` + (S.rp === S.yrs && S.rp >= 20 ? ' When the horizon equals the return period, the answer is always about 63%.' : '');
  }
  root.append(el('div', { class: 'w-recpi-sl' },
    slider('rp', 'Return period', 10, 500, 10, (v) => '1-in-' + v),
    slider('yrs', 'Horizon', 1, 100, 1, (v) => v + (v === 1 ? ' year' : ' years'))),
    el('div', { class: 'w-recpi-bar' }, bar), f, cap); draw();
});
