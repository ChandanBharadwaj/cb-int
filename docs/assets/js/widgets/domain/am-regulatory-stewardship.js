/* 5% beneficial-ownership monitor: what your system counts vs what the rule counts, then form and due date. */
IA.widget('am-regulatory-stewardship', (root, ctx) => {
  const { el, clamp } = ctx;
  if (!document.getElementById('w-amrs-style')) document.head.append(el('style', { id: 'w-amrs-style', html: `
.w-amrs-ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 14px; margin: 10px 0; }
.w-amrs-ctl label { display: block; font-size: 12.5px; color: var(--text-3); }
.w-amrs-ctl label b { color: var(--text); font-family: var(--mono); }
.w-amrs-ctl input { width: 100%; }
.w-amrs-x { display: grid; grid-template-columns: 22px 1fr auto; gap: 8px; align-items: start; padding: 7px 4px; border-bottom: 1px solid var(--border); font-size: 13px; cursor: pointer; }
.w-amrs-x input { margin: 2px 0 0; width: 16px; height: 16px; accent-color: var(--accent); }
.w-amrs-x small { display: block; color: var(--text-3); font-size: 11.5px; }
.w-amrs-x span.n { font-family: var(--mono); text-align: right; }
.w-amrs-x .v { display: block; font-family: var(--sans); font-size: 11px; font-weight: 600; } .w-amrs-x .v.ok { color: var(--ok); } .w-amrs-x .v.no { color: var(--err); }
.w-amrs-g { position: relative; height: 26px; margin: 34px 4px 30px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 7px; }
.w-amrs-g i { position: absolute; top: 0; bottom: 0; left: 0; background: var(--accent-soft); border-right: 3px solid var(--accent); border-radius: 6px 0 0 6px; transition: width .25s; }
.w-amrs-g i.over { border-right-color: var(--err); }
.w-amrs-g em { position: absolute; top: -5px; bottom: -5px; border-left: 2px dashed var(--text-3); }
.w-amrs-g em::after { content: attr(data-l); position: absolute; top: 34px; left: -14px; width: 40px; font-style: normal; font-size: 11px; color: var(--text-3); }
.w-amrs-g .s { position: absolute; top: -22px; transform: translateX(-50%); font-size: 11.5px; color: var(--text-3); white-space: nowrap; }
.w-amrs-g .s::after { content: ''; position: absolute; left: 50%; top: 18px; height: 30px; border-left: 2px solid var(--text-3); }
.w-amrs-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
.w-amrs-k div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; font-size: 12px; color: var(--text-3); }
.w-amrs-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); }
.w-amrs-k .bad b { color: var(--err); }
` }));
  // [label, why, shares (m), counts under the rule, acquirable (also in the denominator), counted by the system at start]
  const E = [
    ['Index funds', 'you decide and you vote', 5.2, true, false, true],
    ['Active funds', 'you decide and you vote', 2.9, true, false, true],
    ['Client mandate, client votes', 'investment power alone is enough', 0.9, true, false, true],
    ['Shares out on loan', 'recallable, so normally still yours for this test', 0.5, true, false, false],
    ['Convertible bonds', 'convertible within 60 days: added to both sides of the fraction', 0.6, true, true, false],
    ['Cash-settled swap', 'price exposure only: no vote, no right to the shares', 1.0, false, false, false]
  ];
  const on = E.map((e) => e[5]), S = { o: 0, s: 200, f: 'I' };
  const list = el('div'), marks = [];
  E.forEach((e, i) => {
    const c = el('input', { type: 'checkbox' }); c.checked = on[i];
    c.addEventListener('change', () => { on[i] = c.checked; render(); });
    const v = el('span', { class: 'v' }); marks.push(v);
    list.append(el('label', { class: 'w-amrs-x' }, c, el('span', {}, el('b', { text: e[0] }), el('small', { text: e[1] })), el('span', { class: 'n' }, e[2].toFixed(1) + 'm', v)));
  });
  const mk = (key, label, min, max, step, fmt) => {
    const b = el('b'), inp = el('input', { type: 'range', min, max, step, value: S[key], 'aria-label': label });
    const show = () => { b.textContent = fmt(S[key]); };
    inp.addEventListener('input', () => { S[key] = +inp.value; show(); render(); }); show();
    return el('label', {}, label + ' ', b, inp);
  };
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Type of filer' });
  const bs = [['I', 'Institution'], ['P', 'Passive investor'], ['C', 'Seeks influence']].map(([v, t]) => { const b = el('button', { text: t }); b.addEventListener('click', () => { S.f = v; render(); }); seg.append(b); return [v, b]; });
  const bar = el('i'), sys = el('span', { class: 's' }), MAX = 8;
  const gauge = el('div', { class: 'w-amrs-g' }, bar, el('em', { 'data-l': '5%', style: { left: 5 / MAX * 100 + '%' } }), sys), kv = el('div', { class: 'w-amrs-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '4px' }, text: 'Tick what your system adds up. The filled bar is the correct figure, the marker is your system’s.' }), list,
    el('div', { class: 'w-amrs-ctl' }, mk('o', 'Order today', -1.5, 3, 0.1, (v) => (Math.abs(v) < 0.05 ? 'none' : (v < 0 ? 'sell ' : 'buy ') + Math.abs(v).toFixed(1) + 'm')), mk('s', 'Shares outstanding', 170, 220, 1, (v) => v + 'm')),
    gauge, el('div', { style: { fontSize: '12.5px' } }, seg), kv), cap);
  const calc = (use) => { let n = S.o, d = S.s; E.forEach((e, i) => { if (use(e, i)) { n += e[2]; if (e[4]) d += e[2]; } }); return n / d * 100; };
  function render() {
    bs.forEach(([v, b]) => { b.classList.toggle('on', v === S.f); b.setAttribute('aria-pressed', String(v === S.f)); });
    E.forEach((e, i) => { const ok = on[i] === e[3]; marks[i].className = 'v ' + (ok ? 'ok' : 'no'); marks[i].textContent = ok ? (e[3] ? 'counted' : 'left out') : (e[3] ? 'missing' : 'should not count'); });
    const real = calc((e) => e[3]), mine = calc((e, i) => on[i]), over = real > 5, over2 = mine > 5;
    bar.style.width = clamp(real / MAX * 100, 0, 100) + '%'; bar.className = over ? 'over' : '';
    sys.style.left = clamp(mine / MAX * 100, 12, 88) + '%'; sys.textContent = 'system ' + mine.toFixed(2) + '%';
    const due = S.f === 'I' ? '16 Feb 2027' : '13 Nov 2026', form = S.f === 'C' ? 'Schedule 13D' : 'Schedule 13G';
    kv.innerHTML = `<div class="${over ? 'bad' : ''}">correct ownership<b>${real.toFixed(3)}%</b></div><div class="${over !== over2 ? 'bad' : ''}">your system says<b>${mine.toFixed(3)}%</b></div><div>form<b>${over ? form : 'none yet'}</b></div><div>due<b>${over ? due : '–'}</b></div>`;
    const why = S.f === 'I' ? 'An institution files 45 days after the quarter-end at which it is above 5%: 31 December + 45 days is Sunday 14 February, Monday is a federal holiday, so Tuesday 16 February.' : 'Five business days after Thursday 5 November, skipping the weekend and Veterans Day (11 November), is Friday 13 November.' + (S.f === 'C' ? ' Because it wants to influence control, it needs the long form, 13D.' : '');
    cap.firstChild.textContent = over && !over2 ? `Missed filing. The firm is at ${real.toFixed(3)}% but the system shows ${mine.toFixed(3)}%, so no alert is raised. Fix the lines marked in red. ${why}`
      : !over && over2 ? `False alarm. The system shows ${mine.toFixed(3)}% but the rule gives ${real.toFixed(3)}%. Something is counted that should not be.`
      : over ? `Both agree the line is crossed. ${why}`
      : `Below 5%. ${real > 4.5 ? 'But inside a sensible warning zone (4.5%). ' : ''}Now lower the shares outstanding, as in a company buyback: the percentage rises although you did not trade.`;
  }
  render();
});
