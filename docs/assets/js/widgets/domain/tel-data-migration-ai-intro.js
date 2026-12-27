/* Beginner intro: four kinds of customer; the offer pays for only one of them. */
IA.widget('tel-data-migration-ai-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tdmi-style')) document.head.append(el('style', { id: 'w-tdmi-style', html: `
.w-tdmi-b { display: grid; grid-template-columns: 92px 1fr 42px; gap: 8px; align-items: center; font-size: 13px; color: var(--text-2); margin: 6px 0; }
.w-tdmi-b .t { height: 14px; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-2); overflow: hidden; }
.w-tdmi-b .t i { display: block; height: 100%; background: var(--text-3); transition: width .3s; }
.w-tdmi-b.w .t i { background: var(--accent); }
.w-tdmi-b b { font-family: var(--mono); color: var(--text); text-align: right; }
.w-tdmi-v { font-size: 13px; color: var(--text-2); margin-top: 10px; line-height: 1.6; } .w-tdmi-v b { font-family: var(--mono); color: var(--text); }
.w-tdmi-v .g { color: var(--ok); } .w-tdmi-v .r { color: var(--err); }
` }));
  const VALUE = 600, COST = 40;
  const S = [
    ['Can be persuaded', 30, 15, 'The offer changes the decision of 15 in 100. This is the group to find, and it is not the one with the highest risk.'],
    ['Lost cause', 80, 79, 'Highest risk of all, and a churn score puts them on top of the list. But they have decided. The offer changes almost nothing.'],
    ['Stays anyway', 3, 2, 'Happy customers. Nearly all of them take the credit and would have stayed without it. The money is given away.'],
    ['Better not woken', 5, 12, 'The message reminds them that they are free to go. Contacting them causes the churn it was meant to prevent.']
  ];
  let k = 1;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Customer group' }), box = el('div', { style: { marginTop: '10px' } });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  S.forEach(([name], i) => {
    const b = el('button', { text: name, class: i === k ? 'on' : '', 'aria-pressed': String(i === k) });
    b.addEventListener('click', () => { k = i; [...seg.children].forEach((x, j) => { x.classList.toggle('on', j === i); x.setAttribute('aria-pressed', String(j === i)); }); draw(); });
    seg.append(b);
  });
  const bar = (l, p, w) => el('div', { class: 'w-tdmi-b' + (w ? ' w' : '') }, el('span', { text: l }), el('span', { class: 't' }, el('i', { style: { width: p + '%', transition: ctx.reduced ? 'none' : '' } })), el('b', { text: p + '%' }));
  function draw() {
    const [, no, yes, text] = S[k], gain = (no - yes) * VALUE / 100, cost = (100 - yes) * COST / 100, v = gain - cost;
    box.innerHTML = '';
    box.append(bar('no offer', no), bar('with offer', yes, true), el('div', { class: 'w-tdmi-v', html: `Uplift: <b>${no - yes} point${Math.abs(no - yes) === 1 ? '' : 's'}</b><br>Value kept: ${no - yes}% × ${VALUE} = <b>${gain.toFixed(2)}</b><br>Cost: ${100 - yes}% stay and use the ${COST} credit = <b>${cost.toFixed(2)}</b><br>Result per customer contacted: <b class="${v > 0 ? 'g' : 'r'}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}</b>` }));
    cap.firstChild.textContent = text;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Four groups of customers and one retention offer. Click each: chance of leaving, and does the offer pay?' }), seg, box, cap); draw();
});
