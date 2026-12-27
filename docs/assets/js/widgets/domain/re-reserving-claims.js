/* Editable 4x4 cumulative loss triangle: development factors, projected lower triangle, ultimate and IBNR. */
IA.widget('re-reserving-claims', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rerc-style')) document.head.append(el('style', { id: 'w-rerc-style', html: `
.w-rerc-wrap { overflow-x: auto; }
.w-rerc-t { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 12.5px; font-family: var(--mono); }
.w-rerc-t th, .w-rerc-t td { border: 1px solid var(--border); padding: 3px 2px; text-align: right; }
.w-rerc-t th { font-weight: 600; color: var(--text-3); background: var(--surface-2); font-size: 11.5px; }
.w-rerc-t td.proj { background: var(--surface-2); color: var(--text-3); }
.w-rerc-t td.ult { color: var(--accent); font-weight: 700; }
.w-rerc-t tr.f td { border-style: dashed; color: var(--accent); }
.w-rerc-t input { width: 100%; box-sizing: border-box; border: 0; background: transparent; color: var(--text); font: inherit; text-align: right; padding: 2px 0; -moz-appearance: textfield; }
.w-rerc-t input::-webkit-outer-spin-button, .w-rerc-t input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.w-rerc-t input:focus { outline: 2px solid var(--accent); border-radius: 3px; }
.w-rerc-c label { font-size: 12.5px; color: var(--text-3); }
.w-rerc-c label b { color: var(--text); font-family: var(--mono); }
` }));
  const INIT = [[1000, 1500, 1800, 1890], [1100, 1650, 1980], [1200, 1800], [1300]];
  const YEARS = [2022, 2023, 2024, 2025], N = 4;
  let T = INIT.map((r) => r.slice()), tail = 1;
  const n0 = (x) => Math.round(x).toLocaleString('en-US');
  const wrap = el('div', { class: 'w-rerc-wrap' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const tailOut = el('b', { text: '1.00' });
  const tailIn = el('input', { type: 'range', min: 1, max: 1.2, step: 0.01, value: 1, 'aria-label': 'Tail factor' });
  tailIn.addEventListener('input', () => { tail = +tailIn.value; tailOut.textContent = tail.toFixed(2); calc(); });
  const reset = el('button', { class: 'btn', text: '↺ Reset' });
  reset.addEventListener('click', () => { T = INIT.map((r) => r.slice()); tail = 1; tailIn.value = 1; tailOut.textContent = '1.00'; build(); });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Edit the white cells' }),
    el('div', { class: 'w-controls w-rerc-c' }, el('label', {}, 'Tail factor ', tailOut, tailIn), reset), wrap, cap));
  let cells, fRow;
  function build() {
    const tb = el('table', { class: 'w-rerc-t' });
    tb.append(el('tr', {}, ['Year', '12m', '24m', '36m', '48m', 'Ult.', 'IBNR'].map((h) => el('th', { text: h, scope: 'col' }))));
    cells = [];
    YEARS.forEach((y, i) => {
      const tr = el('tr', {}, el('th', { text: y, scope: 'row' })); cells.push([]);
      for (let d = 0; d < N; d++) {
        const td = el('td');
        if (d < N - i) {
          const inp = el('input', { type: 'number', min: 0, step: 10, value: T[i][d], inputmode: 'numeric', 'aria-label': `Year ${y}, cumulative incurred at ${12 * (d + 1)} months` });
          inp.addEventListener('input', () => { T[i][d] = Math.max(0, +inp.value || 0); calc(); });
          td.append(inp);
        } else td.className = 'proj';
        cells[i].push(td); tr.append(td);
      }
      const u = el('td', { class: 'ult' }), b = el('td'); cells[i].push(u, b); tr.append(u, b);
      tb.append(tr);
    });
    fRow = el('tr', { class: 'f' }, el('th', { text: 'factor', scope: 'row' }), [0, 1, 2, 3, 4, 5].map(() => el('td')));
    tb.append(fRow);
    wrap.innerHTML = ''; wrap.append(tb); calc();
  }
  function calc() {
    const f = [];
    for (let d = 0; d < N - 1; d++) {
      let a = 0, b = 0;
      for (let y = 0; y < N - 1 - d; y++) { a += T[y][d + 1]; b += T[y][d]; }
      f.push(b > 0 ? a / b : 1);
    }
    let tot = 0, totU = 0;
    for (let i = 0; i < N; i++) {
      let v = T[i][N - 1 - i];
      for (let d = N - i; d < N; d++) { v *= f[d - 1]; cells[i][d].textContent = n0(v); }
      const ult = v * tail, ibnr = ult - T[i][N - 1 - i];
      cells[i][N].textContent = n0(ult); cells[i][N + 1].textContent = n0(ibnr);
      tot += ibnr; totU += ult;
    }
    const k = fRow.children;
    k[1].textContent = '→'; f.forEach((x, d) => { k[d + 2].textContent = '×' + x.toFixed(3); });
    k[5].textContent = tail > 1 ? '×' + tail.toFixed(2) : ''; k[6].textContent = n0(tot);
    const cdf = f.reduce((p, x) => p * x, 1) * tail;
    cap.firstChild.textContent = `Each factor is the column total divided by the previous column total, over the years that have both. The youngest year is multiplied by all of them: ${n0(T[3][0])} × ${cdf.toFixed(3)} = ${n0(T[3][0] * cdf)}. Total IBNR ${n0(tot)} on total ultimate ${n0(totU)}.` + (f.some((x) => x < 1) ? ' A factor below 1 means incurred losses shrink with age: negative IBNER.' : '') + (tail > 1 ? ` The tail factor adds ${((tail - 1) * 100).toFixed(0)}% to every year, including the oldest.` : '');
  }
  build();
});
