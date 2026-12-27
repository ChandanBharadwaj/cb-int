/* Alert state machine driven by buttons, with acting user, four-eyes rule and a growing audit log. */
IA.widget('sanc-case-management', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-scm-style')) document.head.append(el('style', { id: 'w-scm-style', html: `
.w-scm-top { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin-bottom: 8px; font-size: 12.5px; }
.w-scm-hold { font-family: var(--mono); font-size: 12px; padding: 3px 9px; border-radius: 99px; border: 1px solid var(--border); }
.w-scm-hold.held { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); }
.w-scm-hold.free { color: var(--ok); border-color: var(--ok); }
.w-scm-hold.blk { color: var(--err); border-color: var(--err); }
.w-scm-svg rect { fill: var(--surface-2); stroke: var(--border); stroke-width: 1.5; }
.w-scm-svg { max-width: 640px; margin: 0 auto; }
.w-scm-svg text { fill: var(--text-3); font-size: 12.5px; text-anchor: middle; }
.w-scm-svg g.seen rect { stroke: var(--text-3); } .w-scm-svg g.seen text { fill: var(--text); }
.w-scm-svg g.cur rect { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.5; }
.w-scm-svg g.cur text { fill: var(--accent); font-weight: 700; }
.w-scm-svg path { stroke: var(--text-3); stroke-width: 1.5; fill: none; }
.w-scm-svg .hd { fill: var(--text-3); stroke: none; }
.w-scm-act { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
.w-scm-log { margin: 0; padding: 8px 10px 8px 30px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); font-family: var(--mono); font-size: 11.5px; max-height: 190px; overflow: auto; overflow-wrap: anywhere; }
.w-scm-log li.no { color: var(--err); }
` }));
  const U = [['ana', 'Ana · analyst'], ['ben', 'Ben · analyst'], ['chloe', 'Chloe · compliance officer']];
  const N = { OPEN: [4, 8, 'Open'], PENDING: [118, 8, 'Clear proposed'], CLEARED: [232, 8, 'Cleared'], ESCALATED: [4, 84, 'Escalated'], CONFIRMED: [118, 84, 'True match'], BLOCKED: [232, 84, 'Blocked'], REPORTED: [346, 84, 'Reported'] };
  const E = [['OPEN', 'PENDING'], ['PENDING', 'CLEARED'], ['OPEN', 'ESCALATED'], ['ESCALATED', 'PENDING'], ['ESCALATED', 'CONFIRMED'], ['CONFIRMED', 'BLOCKED'], ['BLOCKED', 'REPORTED']];
  // action: [label, allowed from, guard(user) -> error text or null, next state, log text]
  const A = {
    propose: ['Propose clear', ['OPEN', 'ESCALATED'], () => null, 'PENDING', 'proposes FALSE POSITIVE (reason: different date of birth)'],
    approve: ['Approve clear', ['PENDING'], (u) => (u === st.maker ? 'four-eyes: the approver must differ from the proposer' : null), 'CLEARED', 'approves the clearance; hold released'],
    escalate: ['Escalate', ['OPEN'], () => null, 'ESCALATED', 'escalates to level 2 (cannot rule out a match)'],
    confirm: ['Confirm true match', ['ESCALATED'], (u) => (u !== 'chloe' ? 'only a compliance officer may confirm a true match' : null), 'CONFIRMED', 'confirms TRUE MATCH'],
    block: ['Block', ['CONFIRMED'], (u) => (u === st.confirmer ? 'four-eyes: blocking needs a second person' : null), 'BLOCKED', 'blocks the cargo; report due within 10 business days'],
    report: ['File report', ['BLOCKED'], () => null, 'REPORTED', 'files the blocked-property report']
  };
  let st, user = 'ana';
  const who = el('div', { class: 'seg', role: 'group', 'aria-label': 'Acting user' });
  U.forEach(([id, label]) => { const b = el('button', { text: label }); b.addEventListener('click', () => { user = id; draw(); }); who.append(b); });
  const hold = el('span', { class: 'w-scm-hold' });
  const nodes = {};
  const pic = svg('svg', { class: 'w-scm-svg', viewBox: '0 0 448 126', role: 'img', 'aria-label': 'Alert states and transitions' },
    E.map(([a, b]) => { const [x1, y1] = N[a], [x2, y2] = N[b]; const down = x1 === x2, diag = !down && y1 !== y2;
      const sx = down ? x1 + 49 : x1 + 98, sy = down ? y1 + 32 : y1 + 16, ex = down ? x2 + 49 : x2, ey = down ? y2 : y2 + 16;
      const d = diag ? `M${x1 + 80} ${y1} L${x2 + 20} ${y2 + 32}` : `M${sx} ${sy} L${ex} ${ey}`;
      const [hx, hy] = diag ? [x2 + 20, y2 + 32] : [ex, ey];
      return [svg('path', { d }), svg('circle', { class: 'hd', cx: hx, cy: hy, r: 3.5 })]; }).flat(),
    Object.entries(N).map(([k, [x, y, label]]) => (nodes[k] = svg('g', {}, svg('rect', { x, y, width: 98, height: 32, rx: 8 }), svg('text', { x: x + 49, y: y + 20.5, text: label })))));
  const acts = el('div', { class: 'w-scm-act' }), btn = {};
  Object.entries(A).forEach(([k, [label]]) => { btn[k] = el('button', { class: 'btn', text: label }); btn[k].addEventListener('click', () => act(k)); acts.append(btn[k]); });
  const reset = el('button', { class: 'btn', text: '↺ New alert' }); reset.addEventListener('click', init); acts.append(reset);
  const log = el('ol', { class: 'w-scm-log', 'aria-label': 'Audit log' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'w-scm-top' }, el('span', { text: 'Acting as:' }), who, hold), pic, acts,
    el('div', { class: 'kicker', text: 'Audit log (append-only)' }), log, cap));
  function add(text, bad) { log.append(el('li', { class: bad ? 'no' : '', text })); log.scrollTop = log.scrollHeight; }
  function init() {
    st = { state: 'OPEN', maker: null, confirmer: null, seen: new Set(['OPEN']) };
    log.innerHTML = ''; add('system  OPENED  booking BKG-2041, consignee vs list entry #88, score 0.91, list v412; hold H-17 placed');
    say('A new alert. The booking is on hold until somebody decides. Choose a user and an action.', '');
  }
  function say(t, cls) { cap.className = 'caption ' + cls; cap.firstChild.textContent = t; draw(); }
  function act(k) {
    const [label, from, guard, next, text] = A[k];
    const err = guard(user);
    if (err) { add(`${user}  REFUSED ${label.toUpperCase()}  (${err})`, true); return say(`Refused: ${err}. The attempt itself is written to the log, because attempts are evidence too.`, 'err'); }
    const prev = st.state; st.state = next; st.seen.add(next);
    if (k === 'propose') st.maker = user;
    if (k === 'confirm') st.confirmer = user;
    add(`${user}  ${prev} -> ${next}  ${text}`);
    say({ propose: 'The maker has proposed a false positive. Nothing is released yet: a different user must approve.',
      approve: 'Cleared by two different people. The release of hold H-17 goes to the booking system as an idempotent command; the booking continues.',
      escalate: 'Level 1 could not rule the match out. Level 2 can still clear it (with a second approver) or confirm it.',
      confirm: 'A true match. The booking cannot be released. The next step freezes the cargo, and needs a second person.',
      block: 'Cargo blocked. The 10-business-day clock for the report started at the moment of blocking, not at the end of the investigation.',
      report: 'Reported. The alert is final, and the full trail above must stay readable for the retention period.' }[k], k === 'approve' ? 'ok' : k === 'confirm' || k === 'block' ? 'err' : '');
  }
  function draw() {
    [...who.children].forEach((b, j) => b.classList.toggle('on', U[j][0] === user));
    Object.entries(nodes).forEach(([k, g]) => g.setAttribute('class', k === st.state ? 'cur' : st.seen.has(k) ? 'seen' : ''));
    Object.entries(A).forEach(([k, a]) => { btn[k].disabled = !a[1].includes(st.state); btn[k].classList.toggle('primary', !btn[k].disabled); });
    const h = st.state === 'CLEARED' ? ['free', 'hold H-17: RELEASED'] : st.state === 'BLOCKED' || st.state === 'REPORTED' ? ['blk', 'hold H-17: BLOCKED'] : ['held', 'hold H-17: ON HOLD'];
    hold.className = 'w-scm-hold ' + h[0]; hold.textContent = h[1];
  }
  init();
});
