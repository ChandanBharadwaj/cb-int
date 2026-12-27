/* Loss-layering calculator: quota share / surplus / XoL tower / stop loss -> who pays which part of a loss. */
IA.widget('re-treaty-types', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-rett-style')) document.head.append(el('style', { id: 'w-rett-style', html: `
.w-rett-sl { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 18px; margin: 12px 0; }
.w-rett-sl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-rett-sl label b { color: var(--text); font-family: var(--mono); }
.w-rett-bar { display: flex; height: 34px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--surface-2); }
.w-rett-bar i { display: block; height: 100%; transition: width .3s; min-width: 0; }
.w-rett-s0 { background: var(--text-3); }
.w-rett-s1 { background: var(--accent); }
.w-rett-s2 { background: var(--accent); opacity: .6; }
.w-rett-s3 { background: var(--accent); opacity: .32; }
.w-rett-lg { display: grid; grid-template-columns: 14px 1fr auto; gap: 4px 8px; align-items: center; margin-top: 10px; font-size: 13px; }
.w-rett-lg i { width: 12px; height: 12px; border-radius: 3px; display: block; }
.w-rett-lg span:nth-child(3n) { font-family: var(--mono); text-align: right; }
.w-rett-f { font-family: var(--mono); font-size: 12px; color: var(--text-3); margin-top: 8px; overflow-wrap: anywhere; }
` }));
  const f = (x) => (Math.round(x * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'm';
  const xol = (loss, ret, lim) => Math.min(Math.max(loss - ret, 0), lim);
  const DEF = {
    qs: { name: 'Quota share', s: [['share', 'Reinsurer’s share', 10, 90, 5, 40, '%'], ['loss', 'Loss', 0, 40, 1, 10, 'm']] },
    sp: { name: 'Surplus', s: [['si', 'Sum insured of the risk', 0.5, 10, 0.5, 5, 'm'], ['lines', 'Lines (retention 1m each)', 1, 9, 1, 4, ''], ['pct', 'Loss as % of sum insured', 0, 100, 5, 60, '%']] },
    xl: { name: 'XoL tower', s: [['ret', 'Retention', 1, 20, 1, 5, 'm'], ['lim', 'Limit of each of 3 layers', 1, 20, 1, 10, 'm'], ['loss', 'Loss (one event)', 0, 100, 1, 27, 'm']] },
    sl: { name: 'Stop loss', s: [['att', 'Attaches at loss ratio', 60, 100, 5, 80, '%'], ['pts', 'Limit in loss-ratio points', 10, 40, 5, 20, ''], ['lr', 'Annual loss ratio (premium 50m)', 40, 160, 5, 95, '%']] }
  };
  let mode = 'qs';
  const V = {};
  Object.keys(DEF).forEach((k) => { V[k] = {}; DEF[k].s.forEach((s) => { V[k][s[0]] = s[5]; }); });
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Structure' });
  Object.keys(DEF).forEach((k) => { const b = el('button', { text: DEF[k].name, class: k === mode ? 'on' : '' }); b.addEventListener('click', () => { mode = k; [...seg.children].forEach((c) => c.classList.toggle('on', c === b)); sliders(); render(); }); seg.append(b); });
  const sl = el('div', { class: 'w-rett-sl' }), bar = el('div', { class: 'w-rett-bar', role: 'img' }), lg = el('div', { class: 'w-rett-lg' }), fm = el('div', { class: 'w-rett-f' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Pick a structure, then drag' }), seg, sl, bar, lg, fm, cap));
  function sliders() {
    sl.innerHTML = '';
    DEF[mode].s.forEach(([key, label, min, max, step, , unit]) => {
      const out = el('b', { text: V[mode][key] + unit });
      const inp = el('input', { type: 'range', min, max, step, value: V[mode][key], 'aria-label': label });
      inp.addEventListener('input', () => { V[mode][key] = +inp.value; out.textContent = V[mode][key] + unit; render(); });
      sl.append(el('label', {}, label + ' ', out, inp));
    });
  }
  function render() {
    const v = V[mode]; let parts, total, formula, text;
    if (mode === 'qs') {
      const c = v.loss * v.share / 100; total = v.loss;
      parts = [['Cedent keeps ' + (100 - v.share) + '%', v.loss - c, 0], ['Quota share reinsurer ' + v.share + '%', c, 1]];
      formula = `ceded = ${v.share}% × ${f(v.loss)} = ${f(c)}`;
      text = `Every loss, small or large, splits ${100 - v.share}/${v.share}. The same split applies to the premium. A quota share never caps the cedent’s loss: double the loss and the cedent’s part doubles too.`;
    } else if (mode === 'sp') {
      const cededSi = Math.min(Math.max(v.si - 1, 0), v.lines), share = cededSi / v.si, loss = v.si * v.pct / 100, c = loss * share; total = loss;
      parts = [['Cedent', loss - c, 0], ['Surplus reinsurer', c, 1]];
      formula = `cession = min(max(${v.si} − 1, 0), ${v.lines}) ÷ ${v.si} = ${(share * 100).toFixed(1)}%`;
      text = v.si <= 1 ? 'The risk is within one line (1m), so nothing is ceded: the cedent keeps small risks whole.'
        : v.si > 1 + v.lines ? `The sum insured is above treaty capacity (1m + ${v.lines} lines = ${1 + v.lines}m). Only ${v.lines}m is ceded; the part above capacity stays with the cedent unless facultative cover is bought.`
        : `The cedent keeps 1m of the ${v.si}m sum insured and cedes the rest: ${(share * 100).toFixed(1)}%. That percentage is fixed for this risk and applies to every loss on it, even a small one.`;
    } else if (mode === 'xl') {
      const r = [0, 1, 2].map((i) => xol(v.loss, v.ret + i * v.lim, v.lim)), top = v.ret + 3 * v.lim, c = r[0] + r[1] + r[2]; total = v.loss;
      parts = [['Cedent retention', Math.min(v.loss, v.ret), 0]];
      r.forEach((x, i) => parts.push([`Layer ${i + 1}: ${v.lim}m xs ${v.ret + i * v.lim}m`, x, i + 1]));
      parts.push(['Cedent, above the top of the tower', Math.max(v.loss - top, 0), 0]);
      formula = `recovery per layer = min(max(${f(v.loss)} − retention, 0), ${f(v.lim)})`;
      text = v.loss <= v.ret ? `The loss is below the ${v.ret}m retention, so no layer pays. Excess of loss does nothing for small losses.`
        : v.loss > top ? `The loss goes through the top of the tower (${top}m). All three layers pay in full, ${f(c)}, and the excess of ${f(v.loss - top)} comes back to the cedent.`
        : `The cedent pays the first ${v.ret}m and the layers pay ${f(c)}. The cedent’s loss is capped at the retention as long as the event stays below ${top}m.`;
    } else {
      const P = 50, loss = P * v.lr / 100, c = xol(loss, P * v.att / 100, P * v.pts / 100); total = loss;
      parts = [['Cedent', loss - c, 0], [`Stop loss ${v.pts}% xs ${v.att}%`, c, 1]];
      formula = `recovery = min(max(${f(loss)} − ${f(P * v.att / 100)}, 0), ${f(P * v.pts / 100)}) = ${f(c)}`;
      text = v.lr <= v.att ? `The year’s loss ratio (${v.lr}%) is below the ${v.att}% attachment. The stop loss pays nothing.`
        : v.lr > v.att + v.pts ? `The loss ratio is above ${v.att + v.pts}%, the top of the cover. The reinsurer pays its full ${v.pts} points and the cedent bears the rest.`
        : `The cover pays the ${v.lr - v.att} points of loss ratio above ${v.att}%. The trigger is the whole year’s result, however many losses made it up.`;
    }
    bar.innerHTML = ''; lg.innerHTML = '';
    parts.forEach(([name, amt, cls]) => {
      if (total > 0 && amt > 0) bar.append(el('i', { class: 'w-rett-s' + cls, style: { width: (amt / total * 100) + '%' }, title: name + ': ' + f(amt) }));
      lg.append(el('i', { class: 'w-rett-s' + cls }), el('span', { text: name }), el('span', { text: f(amt) }));
    });
    bar.setAttribute('aria-label', parts.map(([n, a]) => n + ' ' + f(a)).join(', '));
    fm.textContent = formula;
    cap.firstChild.textContent = total === 0 ? 'No loss, nothing to split. Drag the loss slider.' : text;
  }
  sliders(); render();
});
