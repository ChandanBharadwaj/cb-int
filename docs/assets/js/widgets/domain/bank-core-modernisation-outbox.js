/* Dual write vs outbox: four deposits, one fault, two totals. */
IA.widget('bank-core-modernisation-outbox', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bcmo-style')) document.head.append(el('style', { id: 'w-bcmo-style', html: `
.w-bcmo-r { display: grid; grid-template-columns: 68px repeat(3, minmax(0, 1fr)); gap: 5px; font-size: 12.5px; align-items: stretch; }
.w-bcmo-r > * { border: 1px solid var(--border); border-radius: 8px; padding: 6px 7px; background: var(--surface-2); color: var(--text-2); overflow-wrap: anywhere; }
.w-bcmo-r .h { background: transparent; border-color: transparent; font-weight: 700; color: var(--text); padding: 2px 7px; }
.w-bcmo-r .a { font-family: var(--mono); color: var(--text); }
.w-bcmo-r .ok { border-color: var(--ok); color: var(--text); } .w-bcmo-r .bad { border-color: var(--err); color: var(--err); }
.w-bcmo-r .sum { font-family: var(--mono); font-weight: 700; color: var(--text); }
.w-bcmo-c { display: grid; gap: 8px; margin-bottom: 12px; } .w-bcmo-c span { font-size: 12.5px; color: var(--text-3); display: block; margin-bottom: 4px; }
` }));
  const WAY = { db: 'Dual write: core first', msg: 'Dual write: message first', out: 'Outbox' };
  const FLT = { none: 'No fault', crash: 'Crash between the two steps', dup: 'Message delivered twice', down: 'Broker down for a while' };
  const AMT = [100, 200, 300, 400];
  let way = 'db', flt = 'crash';
  const seg = (o, get, set, label) => {
    const s = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    Object.entries(o).forEach(([k, t]) => {
      const b = el('button', { type: 'button', text: t, class: k === get() ? 'on' : '', 'aria-pressed': String(k === get()) });
      b.addEventListener('click', () => { set(k); [...s.children].forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); }); draw(); });
      s.append(b);
    });
    return el('div', {}, el('span', { text: label }), s);
  };
  const grid = el('div', { class: 'w-bcmo-r' }), cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'w-bcmo-c' }, seg(WAY, () => way, (k) => { way = k; }, '1. How does the change travel?'), seg(FLT, () => flt, (k) => { flt = k; }, '2. What goes wrong at the second deposit?')), grid), cap);
  // returns [old core text, booked?, transport text, new side text, amount applied on the new side, bad?]
  function row(i) {
    const a = AMT[i], ok = [`booked`, a, 'sent', `+${a}`, a, false];
    if (i !== 1 || flt === 'none') return ok;
    if (flt === 'dup') return way === 'out' ? ['booked', a, 'sent twice', `+${a}, second one ignored by event id`, a, false] : ['booked', a, 'sent twice', `+${a} +${a}: no id to compare`, 2 * a, true];
    if (flt === 'crash') return way === 'db' ? ['booked', a, 'never sent', 'missing', 0, true]
      : way === 'msg' ? ['rolled back', 0, 'sent before the commit', `+${a} that does not exist`, a, true]
        : ['booked with outbox row', a, 'sent after restart', `+${a}, a bit later`, a, false];
    return way === 'db' ? ['booked', a, 'send failed, error in a log', 'missing', 0, true]
      : way === 'msg' ? ['not booked: sending failed first', 0, 'broker down', 'nothing, customer sees an error', 0, false]
        : ['booked with outbox row', a, 'waits in the outbox', `+${a} when the broker is back`, a, false];
  }
  function draw() {
    grid.innerHTML = '';
    ['Deposit', 'Old core (owner)', 'On the way', 'New side (copy)'].forEach((h) => grid.append(el('div', { class: 'h', text: h })));
    let o = 0, n = 0;
    AMT.forEach((a, i) => {
      const r = row(i); o += r[1]; n += r[4];
      grid.append(el('div', { class: 'a', text: a }), el('div', { class: r[1] ? 'ok' : r[5] ? 'bad' : '', text: r[0] }), el('div', { class: r[5] ? 'bad' : '', text: r[2] }), el('div', { class: r[5] ? 'bad' : r[4] ? 'ok' : '', text: r[3] }));
    });
    grid.append(el('div', { class: 'sum', text: 'Total' }), el('div', { class: 'sum', text: o }), el('div', { text: o === n ? 'equal' : 'break of ' + Math.abs(o - n) }), el('div', { class: 'sum ' + (o === n ? 'ok' : 'bad'), text: n }));
    cap.className = 'caption ' + (o === n ? 'ok' : 'err');
    cap.firstChild.textContent = way === 'out'
      ? (flt === 'none' ? 'The posting and the outbox row are one transaction. A relay sends the row afterwards. Now choose a fault.' : 'The totals agree. The owner’s commit is the only truth, the message is its shadow: it may be late or come twice, but it cannot be lost or invented. The consumer must know the event id.')
      : flt === 'none' ? 'Without a fault a dual write works, which is why it passes every demo. Now choose a fault.'
        : flt === 'down' && way === 'msg' ? 'The books agree, but the bank could not take a deposit because a message broker was down. The core is now only as available as the broker.'
          : `The totals differ by ${Math.abs(o - n)}. No error reached the customer, and nothing in either system knows about the other. Only a reconciliation will find it, days later.`;
  }
  draw();
});
