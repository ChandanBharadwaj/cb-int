/* Beginner intro: the two legs of a repo with haircut, rate and days, plus who is protected if the bond falls. */
IA.widget('bank-treasury-repo-intro', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-btri-style')) document.head.append(el('style', { id: 'w-btri-style', html: `
.w-btri-s label { display: block; font-size: 12.5px; color: var(--text-2); margin-top: 6px; }
.w-btri-s label b { float: right; font-family: var(--mono); color: var(--text); }
.w-btri-s input[type=range] { width: 100%; }
.w-btri-svg { width: 100%; display: block; margin-top: 8px; } .w-btri-svg text { font-size: 10.5px; fill: var(--text-2); } .w-btri-svg .b { font-size: 11.5px; font-weight: 700; fill: var(--text); }
` }));
  const S = { hc: 2, rate: 3.6, days: 7, fall: 0 }, V = 10e6;
  const box = el('div', { class: 'w-btri-s' }), pic = el('div');
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['hc', 'Haircut', 0, 15, 0.5, (v) => v + '%'], ['rate', 'Repo rate (per year)', 0, 8, 0.1, (v) => v.toFixed(1) + '%'], ['days', 'Days', 1, 90, 1, String], ['fall', 'Bond loses value during the repo', 0, 20, 1, (v) => v + '%']].forEach(([k, label, min, max, step, f]) => {
    const val = el('b', { text: f(S[k]) }), inp = el('input', { type: 'range', min, max, step, value: S[k], 'aria-label': label });
    inp.addEventListener('input', () => { S[k] = +inp.value; val.textContent = f(S[k]); draw(); });
    box.append(el('label', {}, label, val), inp);
  });
  const n = (x) => Math.round(x).toLocaleString('en-US');
  function draw() {
    const cash = V * (1 - S.hc / 100), int = cash * S.rate / 100 * S.days / 360, back = cash + int, now = V * (1 - S.fall / 100);
    const s = svg('svg', { viewBox: '0 0 340 128', class: 'w-btri-svg', role: 'img', 'aria-label': 'Repo start leg and end leg between bank and cash lender' });
    [[4, 'Bank'], [266, 'Lender']].forEach(([x, t]) => s.append(svg('rect', { x, y: 14, width: 70, height: 100, rx: 10, fill: 'var(--surface-2)', stroke: 'var(--border)' }), svg('text', { x: x + 35, y: 68, 'text-anchor': 'middle', class: 'b', text: t })));
    const arrow = (y, right, c, t) => {
      const a = right ? 80 : 260, b = right ? 260 : 80, k = right ? -7 : 7;
      s.append(svg('path', { d: `M${a} ${y} H${b} M${b + k} ${y - 4} L${b} ${y} L${b + k} ${y + 4}`, stroke: `var(${c})`, 'stroke-width': 2, fill: 'none' }), svg('text', { x: 170, y: y - 4, 'text-anchor': 'middle', text: t }));
    };
    arrow(27, true, '--accent', 'Day 0: bond worth 10,000,000'); arrow(49, false, '--ok', 'cash ' + n(cash));
    arrow(87, false, '--accent', `Day ${S.days}: bond comes back`); arrow(109, true, '--ok', 'cash ' + n(back));
    pic.innerHTML = ''; pic.append(s);
    const short = back - now;
    cap.className = 'caption' + (S.fall ? (short > 0 ? ' err' : ' ok') : '');
    cap.firstChild.textContent = !S.fall ? `The bank borrows ${n(cash)} and pays ${n(int)} for ${S.days} day${S.days > 1 ? 's' : ''}. The bond returns at the end. Now let the bond lose value.`
      : short > 0 ? `The bond is now worth ${n(now)}, less than the ${n(back)} owed. If the bank failed without margin calls, the lender would lose ${n(short)}. So the lender calls for more collateral every day, or asks for a larger haircut.`
        : `The bond is now worth ${n(now)}. The lender is owed ${n(back)} and is still covered: the haircut absorbed the fall.`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Set the terms of the repo, then drag the last slider to test the haircut.' }), box, pic, cap); draw();
});
