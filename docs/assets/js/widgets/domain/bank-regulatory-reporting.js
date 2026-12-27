/* Reporting pipeline: ten trades, injectable errors, which control catches each; dashboard acceptance vs truth. */
IA.widget('bank-regulatory-reporting', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-brr-style')) document.head.append(el('style', { id: 'w-brr-style', html: `
.w-brr-p { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.w-brr-c { border: 1px solid var(--border); border-top: 4px solid var(--border); border-radius: 10px; padding: 7px 9px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); min-height: 96px; opacity: .45; transition: opacity .25s; }
.w-brr-c.on { opacity: 1; border-top-color: var(--ok); } .w-brr-c.bad { border-top-color: var(--err); } .w-brr-c.off { border-top-color: var(--border); }
.w-brr-c b { display: block; font-size: 12.5px; color: var(--text); }
.w-brr-d { display: flex; flex-wrap: wrap; gap: 3px; margin: 6px 0 4px; }
.w-brr-d i { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); } .w-brr-d i.x { background: var(--err); } .w-brr-d i.g { background: transparent; border: 1.5px dashed var(--err); }
.w-brr-c .f { color: var(--err); font-weight: 600; }
.w-brr-k { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.w-brr-k div { border: 1px solid var(--border); border-radius: 10px; padding: 7px 9px; font-size: 12px; color: var(--text-3); background: var(--surface); }
.w-brr-k b { display: block; font-family: var(--mono); font-size: 15px; color: var(--text); overflow-wrap: anywhere; } .w-brr-k .ok b { color: var(--ok); } .w-brr-k .err b { color: var(--err); }
.w-brr-b { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 10px; font-size: 13px; color: var(--text-2); }
@media (max-width: 640px) { .w-brr-p { grid-template-columns: repeat(2, minmax(0, 1fr)); } .w-brr-k { grid-template-columns: 1fr; } }
` }));
  const ST = ['1 Capture', '2 Eligibility', '3 Enrich', '4 Validate', '5 Submit', '6 ACK / NACK', '7 Pair & match', '8 Reconcile'];
  const OKT = ['10 trades booked', 'all reportable', 'LEI, UTI, ISIN added', 'rules passed', 'sent before deadline', 'accepted', 'agrees with other side', 'books = regulator'];
  // from: stage where the trade goes wrong; caught: stage that notices; n: reports the regulator accepted; lost: trade vanishes silently
  const E = {
    none: ['No error', null],
    book: ['Unknown book', { from: 1, caught: 7, n: 9, lost: true, sent: 9, note: ['1 dropped, no trace', '1 trade missing'], text: 'The eligibility rule did not know the new book and dropped the trade. Validation, submission and acknowledgements all look perfect, because the trade never reached them.', cure: 'The daily count against the trading books finds it. The better cure is to make “unknown book” an error in step 2.' }],
    lei: ['Broken LEI', { from: 2, caught: 3, n: 9, sent: 9, note: ['wrong check digits', 'blocked before sending'], text: 'Two characters of an LEI were swapped. Your own validation calculates the check digits and stops the report before it leaves.', cure: 'This is the cheapest place to find an error: fix the counterparty record and send again the same day.' }],
    lapsed: ['Expired LEI', { from: 2, caught: 5, n: 9, sent: 10, note: ['LEI not renewed', 'NACK received'], text: 'The LEI has the right format, but its yearly renewal was missed. The repository rejects the report.', cure: 'A NACK means not reported. Someone must own the queue, get the LEI renewed and send again before the deadline.' }],
    uti: ['Two different UTIs', { from: 2, caught: 6, n: 10, sent: 10, two: true, note: ['each side made its own id', 'not paired'], text: 'Both parties created their own trade identifier. Both reports are accepted, but the repository sees two trades and cannot pair them.', cure: 'Only two-sided regimes find this. Agree who creates the UTI and exchange it electronically on the trade day.' }],
    dir: ['Direction reversed', { from: 2, caught: 6, n: 10, sent: 10, two: true, note: ['buy and sell swapped', 'mismatch on direction'], text: 'The report says buy and it was a sell. The format is valid, so the regulator accepts it.', cure: 'The other side reported the opposite, so matching shows the conflict. In a one-sided regime only your own accuracy check would find it.' }],
    price: ['Price × 100', { from: 2, caught: 7, n: 10, sent: 10, note: ['pence sent as pounds', 'price differs from order'], text: 'The price was sent in pence where pounds were expected. It is a valid number, so every automatic check passes it.', cure: 'Compare reported values with the original order record. A plausibility rule against the market price in step 4 would find it earlier.' }],
    quiet: ['No answer', { from: 4, caught: 5, n: 9, sent: 10, note: ['file lost at vendor', 'no ACK after 4 hours'], text: 'The file left your system but was lost at the vendor. There is no rejection, only silence.', cure: 'Treat “no answer in time” as an error with an alert. Resend with the same message id so that a late first copy does not create a duplicate.' }]
  };
  let key = 'none', recon = true, shown = ST.length, run = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Error to inject' });
  Object.entries(E).forEach(([k, [t]]) => {
    const b = el('button', { type: 'button', text: t, class: k === key ? 'on' : '', 'aria-pressed': String(k === key) });
    b.addEventListener('click', () => { key = k; [...seg.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); play(); });
    seg.append(b);
  });
  const chk = el('input', { type: 'checkbox', id: 'w-brr-rec', checked: true });
  chk.addEventListener('change', () => { recon = chk.checked; run++; shown = ST.length; render(); });
  const again = el('button', { type: 'button', class: 'btn', text: 'Run again' });
  again.addEventListener('click', play);
  const grid = el('div', { class: 'w-brr-p' }), kpi = el('div', { class: 'w-brr-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose an error. Then switch off reconciliation (step 8) and see which errors stay hidden.' }), seg, grid, kpi,
    el('div', { class: 'w-brr-b' }, el('label', { for: 'w-brr-rec' }, chk, ' Daily reconciliation against the trading books'), again)), cap);
  async function play() {
    const me = ++run;
    if (ctx.reduced) { shown = ST.length; render(); return; }
    for (shown = 0; shown <= ST.length; shown++) { render(); await ctx.sleep(180); if (me !== run) return; }
    shown = ST.length; render();
  }
  function render() {
    const e = E[key][1], found = e && (e.caught !== 7 || recon);
    grid.innerHTML = '';
    ST.forEach((name, i) => {
      const on = i < shown, skip = i === 7 && !recon, here = e && i === e.from, caught = found && i === e.caught;
      const stopped = e && !e.two && found && i > e.caught || (e && e.lost && i >= e.from);
      const gone = e && ((e.lost && i >= 1) || (key === 'lei' && i > 3) || (key === 'lapsed' && i > 5) || (key === 'quiet' && i >= 5));
      const dots = el('div', { class: 'w-brr-d', 'aria-hidden': 'true' });
      for (let k = 0; k < 10; k++) dots.append(el('i', { class: k === 9 && e && i >= e.from ? (gone || stopped ? 'g' : 'x') : '' }));
      const c = el('div', { class: 'w-brr-c' + (on ? ' on' : '') + (caught ? ' bad' : '') + (skip ? ' off' : '') }, el('b', { text: name }));
      if (skip) c.append('switched off');
      else c.append(dots, caught ? el('span', { class: 'f', text: 'FOUND: ' + e.note[1] }) : here ? e.note[0] : e && i > e.from ? (gone ? '9 trades go on' : 'looks fine') : OKT[i]);
      grid.append(c);
    });
    const done = shown >= ST.length;
    const acc = e ? Math.round(e.n / e.sent * 100) : 100, right = e ? 9 : 10;
    kpi.innerHTML = '';
    if (done) [['Accepted of reports sent (the dashboard)', acc + '%', acc === 100 ? 'ok' : 'err'], ['Trades correctly reported (the truth)', right + ' of 10', right === 10 ? 'ok' : 'err'], ['Who noticed?', !e ? 'nothing to find' : found ? 'Step ' + ST[e.caught] : 'nobody', !e || found ? 'ok' : 'err']]
      .forEach(([l, v, c]) => kpi.append(el('div', { class: c }, el('b', { text: v }), l)));
    if (!done) return;
    cap.className = 'caption' + (!e ? ' ok' : found ? ' warn' : ' err');
    cap.firstChild.textContent = !e ? 'All ten trades were reported correctly. Now choose an error above.' : found ? `${e.text} ${e.cure}` : `${e.text} Without reconciliation nobody notices, and the dashboard shows ${acc}% accepted. Such errors live for months, until the regulator asks.`;
  }
  render();
});
