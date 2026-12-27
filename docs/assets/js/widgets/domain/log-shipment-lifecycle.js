/* Event stream lab: hold back, repeat, retract and estimate events; compare "last message wins" with a projection on event time. */
IA.widget('log-shipment-lifecycle', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lgb-style')) document.head.append(el('style', { id: 'w-lgb-style', html: `
.w-lgb-t { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 6px; margin: 10px 0; }
.w-lgb-m { border: 1px dashed var(--border); border-radius: 10px; padding: 6px 7px; background: var(--surface); font-size: 11.5px; color: var(--text-3); min-height: 74px; }
.w-lgb-m b { display: block; font-size: 12.5px; color: var(--text); }
.w-lgb-m span { font-family: var(--mono); font-size: 11px; display: block; }
.w-lgb-m.act { border: 1px solid var(--ok); }
.w-lgb-m.miss { border: 1px solid var(--warn); }
.w-lgb-m.cur { background: var(--accent-soft); border: 2px solid var(--accent); }
.w-lgb-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; }
.w-lgb-c { border: 1px solid var(--border); border-radius: 12px; padding: 9px 11px; background: var(--surface-2); font-size: 12.5px; color: var(--text-3); }
.w-lgb-c b.s { display: block; font-size: 16px; color: var(--text); margin: 2px 0; }
.w-lgb-c.bad b.s { color: var(--err); } .w-lgb-c.good b.s { color: var(--ok); }
.w-lgb-l { margin: 10px 0; border: 1px solid var(--border); border-radius: 10px; padding: 6px 10px; font-family: var(--mono); font-size: 11.5px; color: var(--text); background: var(--surface); }
.w-lgb-l div { display: grid; grid-template-columns: 26px 1fr; gap: 6px; padding: 2px 0; }
.w-lgb-l i { color: var(--text-3); font-style: normal; }
` }));
  // code, label, planned, actual, status wording
  const E = [
    ['GTOT', 'Empty out', '28 Oct', '28 Oct 10:00', 'Empty collected'], ['GTIN', 'Gate-in full', '31 Oct', '31 Oct 16:20', 'In export terminal'],
    ['LOAD', 'Loaded', '3 Nov', '3 Nov 06:30', 'Loaded on ship'], ['DEPA', 'Ship sails', '3 Nov', '3 Nov 22:00', 'At sea'],
    ['ARRI', 'Ship arrives', '4 Dec', '5 Dec 06:00', 'Ship in port'], ['DISC', 'Discharged', '5 Dec', '6 Dec 15:00', 'In import terminal'],
    ['GTOT', 'Gate-out full', '7 Dec', '8 Dec 10:00', 'With the consignee'], ['GTIN', 'Empty back', '11 Dec', '12 Dec 09:15', 'Journey complete']
  ];
  const EST = ['4 Dec 18:00', '5 Dec 02:00', '5 Dec 06:00'];
  let next, stuck, msgs, est, note;
  const reset = () => { next = 0; stuck = []; msgs = []; est = 0; note = 'Nothing received yet. Every milestone has a planned date (PLN). Send the first events.'; };

  const tl = el('div', { class: 'w-lgb-t' }), A = el('div', { class: 'w-lgb-c' }), B = el('div', { class: 'w-lgb-c good' }), log = el('div', { class: 'w-lgb-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const btn = (text, fn, cls) => el('button', { class: 'btn' + (cls ? ' ' + cls : ''), text, onclick: () => { fn(); draw(); } });
  const deliver = (i, late) => msgs.push({ id: 'e' + (i + 1), i, cls: 'ACT', late });
  const lastAct = () => { for (let k = msgs.length - 1; k >= 0; k--) if (msgs[k].cls === 'ACT' && !msgs.some((m) => m.cls === 'RET' && m.i === msgs[k].i)) return msgs[k]; return null; };

  const bNext = btn('Next event arrives ›', () => { deliver(next); note = `${E[next][1]} happened at ${E[next][3]} and was reported on time. Both systems read it correctly.`; next++; }, 'primary');
  const bHold = btn('Next event gets stuck', () => { stuck.push(next); note = `${E[next][1]} happened at ${E[next][3]}, but the message is stuck in a queue. Neither system can know yet. Send the following event, then deliver the stuck one.`; next++; });
  const bLate = btn('Deliver stuck event', () => {
    const i = stuck.shift(), ahead = project().cur; deliver(i, true);
    note = ahead > i ? `The late message about “${E[i][1]}” arrives after “${E[ahead][1]}”. System A jumps back in time. System B sorts by event time: the status stays, and a gap in the history closes.` : `The late message arrives before anything newer, so both systems agree.`;
  });
  const bDup = btn('Repeat last message', () => { const m = msgs[msgs.length - 1]; msgs.push({ ...m, dup: true }); note = `The same message again (id ${m.id}). System A counts it as one more event and would send another notice. System B already has this id and does nothing.`; });
  const bEst = btn('New arrival estimate', () => { const v = EST[Math.min(est, EST.length - 1)]; est++; msgs.push({ id: 'p' + est, i: 4, cls: 'EST', v }); note = `An estimate, class EST: arrival expected ${v}. System A ignores the class and announces the ship as arrived. System B only updates the ETA; an estimate never moves the status.`; });
  const bRet = btn('Withdraw last actual', () => { const m = lastAct(); msgs.push({ id: 'r' + msgs.length, i: m.i, cls: 'RET' }); note = `The source withdraws “${E[m.i][1]}”: it was reported in error. System A has no idea what to do with a withdrawal. System B leaves the event out and computes the status again. The history keeps both messages.`; });
  const bReset = btn('↺ Reset', reset);

  function project() {
    const ret = new Set(msgs.filter((m) => m.cls === 'RET').map((m) => m.i)), act = new Set(msgs.filter((m) => m.cls === 'ACT' && !ret.has(m.i)).map((m) => m.i));
    const cur = act.size ? Math.max(...act) : -1, e = [...msgs].reverse().find((m) => m.cls === 'EST');
    return { act, cur, eta: e ? e.v : null, facts: new Set(msgs.map((m) => m.id)).size };
  }
  function draw() {
    const p = project(), last = msgs[msgs.length - 1];
    tl.innerHTML = '';
    E.forEach((e, i) => {
      const act = p.act.has(i), miss = !act && i < p.cur, isEst = i === 4 && p.eta && !act && !miss;
      tl.append(el('div', { class: 'w-lgb-m' + (act ? ' act' : miss ? ' miss' : '') + (i === p.cur ? ' cur' : '') }, el('b', { text: e[1] }), el('span', { text: act ? 'ACT ' + e[3] : miss ? 'not reported' : isEst ? 'EST ' + p.eta : 'PLN ' + e[2] }), e[0]));
    });
    const naive = !last ? 'No data' : last.cls === 'RET' ? 'Unknown message type' : last.cls === 'EST' ? 'Ship in port' : E[last.i][4];
    const right = p.cur < 0 ? 'No data' : E[p.cur][4];
    A.className = 'w-lgb-c' + (naive !== right ? ' bad' : '');
    A.innerHTML = ''; B.innerHTML = '';
    A.append('System A: last message wins', el('b', { class: 's', text: naive }), `${msgs.length} messages, all counted as events`);
    const gaps = E.filter((_, i) => i < p.cur && !p.act.has(i)).map((e) => e[1]);
    B.append('System B: computed from event time', el('b', { class: 's', text: right }), `${p.facts} distinct messages · ` + (p.act.has(4) ? 'ATA ' + E[4][3] : 'ETA ' + (p.eta || E[4][2] + ' (plan)')) + (gaps.length ? ' · missing: ' + gaps.join(', ') : ''));
    log.innerHTML = '';
    if (!msgs.length) log.append(el('i', { text: 'Inbox is empty' }));
    msgs.map((m, k) => [m, k]).slice(-6).reverse().forEach(([m, k]) => log.append(el('div', {}, el('i', { text: '#' + (k + 1) }), el('span', { text: m.cls + ' ' + E[m.i][0] + ' ' + (m.cls === 'EST' ? m.v : m.cls === 'RET' ? 'withdraws ' + E[m.i][1] : E[m.i][3]) + (m.dup ? '  (repeat)' : m.late ? '  (late)' : '') }))));
    bNext.disabled = bHold.disabled = next >= E.length; bLate.disabled = !stuck.length; bDup.disabled = !msgs.length;
    bEst.disabled = next > 4; bRet.disabled = !lastAct();
    bLate.textContent = 'Deliver stuck event' + (stuck.length ? ` (${stuck.length})` : '');
    cap.firstChild.textContent = note + (naive !== right && last ? ` Now A says “${naive}”, B says “${right}”.` : '');
  }
  reset();
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Try this: send four events, let the next one get stuck, send two more, then deliver the stuck one. The inbox below shows the newest message first.' }),
    el('div', { class: 'w-controls' }, bNext, bHold, bLate, bDup, bEst, bRet, bReset), tl, el('div', { class: 'w-lgb-g' }, A, B), log), cap);
  draw();
});
