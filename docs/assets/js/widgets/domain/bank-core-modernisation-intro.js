/* Beginner intro: interest across the cut-over day. Who accrues which day, and what goes wrong. */
IA.widget('bank-core-modernisation-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bcmi-style')) document.head.append(el('style', { id: 'w-bcmi-style', html: `
.w-bcmi-d { display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 2px; margin: 10px 0 4px; }
.w-bcmi-d i { height: 26px; border-radius: 3px; background: var(--c); }
.w-bcmi-k { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12.5px; color: var(--text-2); }
.w-bcmi-k i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; background: var(--c); margin-right: 5px; vertical-align: -1px; }
.w-bcmi-l { display: block; font-size: 13px; color: var(--text-2); margin: 10px 0 0; } .w-bcmi-l b { float: right; font-family: var(--mono); color: var(--text); }
.w-bcmi-l input { width: 100%; }
` }));
  const DAY = 10000 * 0.03 / 365, f = (x) => x.toFixed(2);
  const M = { ok: 'Handed over correctly', lost: 'Accrued amount forgotten', twice: 'Cut-over day counted twice' };
  let mode = 'ok', cut = 12;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'How the interest is handed over' });
  Object.entries(M).forEach(([k, t]) => {
    const b = el('button', { type: 'button', text: t, class: k === mode ? 'on' : '', 'aria-pressed': String(k === mode) });
    b.addEventListener('click', () => { mode = k; [...seg.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); draw(); });
    seg.append(b);
  });
  const val = el('b'), inp = el('input', { type: 'range', min: 1, max: 29, step: 1, value: cut, 'aria-label': 'Last day of the old core' });
  inp.addEventListener('input', () => { cut = +inp.value; draw(); });
  const days = el('div', { class: 'w-bcmi-d', role: 'img' }), key = el('div', { class: 'w-bcmi-k' }), stats = el('div', { class: 'w-stats' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  [['--accent', 'accrued by the old core'], ['--accent-2', 'accrued by the new core'], ['--err', 'wrong day']].forEach(([c, t]) => key.append(el('span', {}, el('i', { style: `--c: var(${c})` }), t)));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'A savings account with 10,000 at 3% moves in a 30-day month. Move the slider and try the two classic mistakes.' }), seg,
    el('label', { class: 'w-bcmi-l' }, val, 'Last day of the old core', inp), days, key, stats), cap);
  function draw() {
    val.textContent = 'day ' + cut;
    days.innerHTML = '';
    for (let d = 1; d <= 30; d++) {
      const bad = (mode === 'lost' && d <= cut) || (mode === 'twice' && d === cut);
      days.append(el('i', { style: `--c: var(${bad ? '--err' : d <= cut ? '--accent' : '--accent-2'})` }));
    }
    const right = 30 * DAY, paid = mode === 'ok' ? right : mode === 'lost' ? (30 - cut) * DAY : 31 * DAY;
    days.setAttribute('aria-label', `Days 1 to ${cut} old core, days ${cut + 1} to 30 new core. ${M[mode]}.`);
    stats.innerHTML = '';
    [['interest due', f(right)], ['interest paid', f(paid)], ['difference', (paid >= right ? '+' : '−') + f(Math.abs(paid - right))]].forEach(([l, v]) => stats.append(el('span', { class: 'w-stat' }, l + ' ', el('b', { text: v }))));
    cap.className = 'caption ' + (mode === 'ok' ? 'ok' : 'err');
    cap.firstChild.textContent = mode === 'ok'
      ? `The old core hands over ${f(cut * DAY)} of accrued interest and the date it covers. The new core starts on day ${cut + 1}. The customer cannot see that anything moved.`
      : mode === 'lost' ? `Only the balance was migrated. ${cut} days of interest vanished. The balance check was green, because accrued interest is not part of the balance yet.`
        : `Both cores accrued day ${cut}. It is 0.82 for this customer. For a million such accounts it is over 800,000.`;
  }
  draw();
});
