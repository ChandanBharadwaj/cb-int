/* Card payment step-through: terminal -> acquirer -> network -> issuer, with decline, partial approval, timeout+retry and settlement. */
IA.widget('ret-pos-payments', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-rpp-style')) document.head.append(el('style', { id: 'w-rpp-style', html: `
.w-rpp-svg { max-width: 620px; margin: 0 auto; }
.w-rpp-svg text { font-size: 10px; fill: var(--text); text-anchor: middle; }
.w-rpp-svg .sub { font-size: 7.5px; fill: var(--text-3); }
.w-rpp-svg rect.n { fill: var(--surface-2); stroke: var(--border); }
.w-rpp-svg rect.n.on { stroke: var(--accent); fill: var(--accent-soft); stroke-width: 1.6; }
.w-rpp-svg line { stroke: var(--border); stroke-width: 1.5; }
.w-rpp-svg line.on { stroke: var(--accent); stroke-width: 2.6; }
.w-rpp-svg line.lost { stroke: var(--err); stroke-width: 2.2; stroke-dasharray: 4 3; }
.w-rpp-svg .dir { fill: var(--accent); font-family: var(--mono); font-weight: 700; font-size: 9px; }
.w-rpp-svg .x { fill: var(--err); font-weight: 700; font-size: 13px; }
.w-rpp-msg { font-family: var(--mono); font-size: 12.5px; border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; margin: 10px 0; background: var(--surface-2); overflow-wrap: anywhere; }
.w-rpp-k { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.w-rpp-k div { border: 1px solid var(--border); border-radius: 10px; padding: 6px 8px; background: var(--surface-2); font-size: 11.5px; color: var(--text-3); }
.w-rpp-k b { display: block; font-family: var(--mono); font-size: 14px; color: var(--text); }
.w-rpp-k div.bad { border-color: var(--err); } .w-rpp-k div.bad b { color: var(--err); }
.w-rpp-k div.good b { color: var(--ok); }
.w-rpp-opt { font-size: 12.5px; color: var(--text-3); display: inline-flex; align-items: center; gap: 6px; }
` }));
  const N = [['Terminal', 'store POS'], ['Acquirer', 'merchant’s bank'], ['Network', 'card scheme'], ['Issuer', 'card’s bank']];
  // step: [from, to, lostEdge|-1, message, hold, storeBelieves, merchantMoney, caption, tone]
  const REQ = [0, 3, -1, 'Authorisation request: 100.00 USD, chip cryptogram, card data encrypted in the terminal', '0.00', 'waiting for an answer', '0.00',
    'The terminal reads the chip and encrypts the card data. The request travels terminal → acquirer → network → issuer in about a second. Nothing is held yet.', ''];
  function steps(scn, key) {
    if (scn === 'ok') return [REQ,
      [3, 0, -1, 'Response: APPROVED, authorisation code 51A3', '100.00', 'paid: sale committed, receipt printed', '0.00',
        'The issuer checks the card, the funds and its fraud rules, approves and places a hold of 100.00. The store hands over the goods, but it has only a promise so far.', 'ok'],
      [0, 1, -1, 'End of day: capture batch, including AUTH 51A3 for 100.00', '100.00', 'captured', '0.00',
        'At close the store confirms which approvals it wants to charge. Without capture the hold would simply expire and the store would get nothing.', ''],
      [1, 3, -1, 'Clearing: the acquirer sends the captured record through the network to the issuer', 'posted 100.00', 'captured', '0.00',
        'Clearing exchanges the final records. The issuer turns the hold into a posted charge on the cardholder’s statement.', ''],
      [3, 1, -1, 'Settlement: issuer pays 100.00 − 1.80 interchange = 98.20; network fees 0.14', 'posted 100.00', 'awaiting deposit', '0.00',
        'Money now moves between the banks, netted by the network. The issuer keeps interchange of 1.80 (illustrative) for funding the card and its risk.', ''],
      [1, 0, -1, 'Deposit to the merchant: 100.00 − 1.80 − 0.14 − 0.25 acquirer markup = 97.81', 'posted 100.00', 'settled', '97.81',
        'One to two business days after the sale the store’s bank account receives 97.81. Finance must match this deposit back to the POS sale: gross, fees and net are three different numbers.', 'ok']];
    if (scn === 'decline') return [REQ,
      [3, 0, -1, 'Response: DECLINED, response code 51 (insufficient funds)', '0.00', 'not paid: ask for another tender', '0.00',
        'The issuer refuses. No hold is placed. The POS keeps the cart open and asks for a different payment. The decline reason shown to staff is deliberately vague.', 'err']];
    if (scn === 'partial') return [
      [0, 3, -1, 'Authorisation request: 100.00 USD, “partial approval supported”', '0.00', 'waiting for an answer', '0.00',
        'The card is a prepaid card with only 60.00 left. The terminal says in the request that it can handle an approval for less.', ''],
      [3, 0, -1, 'Response: APPROVED for 60.00 of the 100.00 requested', '60.00', '60.00 paid, 40.00 still due', '0.00',
        'The issuer approves what the card can cover. The POS must read the approved amount from the response, not assume the requested amount.', 'warn'],
      [0, 0, -1, 'Second tender: 40.00 cash. Tenders 60.00 + 40.00 = total 100.00', '60.00', 'paid: sale committed', '0.00',
        'The remaining 40.00 is paid with another tender and the sale closes. If the customer walks away instead, the POS must reverse the 60.00 so the hold is released.', 'ok']];
    const lost = [3, 2, 1, 'Response: APPROVED … lost between the network and the acquirer', '100.00', 'still waiting', '0.00',
      'The issuer approved and holds 100.00, but the answer never reaches the store. From the terminal’s side this looks exactly like a request that never arrived.', 'warn'];
    const to = [0, 0, -1, 'Terminal: no answer after 20 seconds → outcome UNKNOWN', '100.00', 'timed out', '0.00',
      'A timeout is not a decline. The honest state is “unknown”. What the POS does next decides whether the customer is charged once or twice.', 'warn'];
    if (key) return [REQ, lost, to,
      [0, 1, -1, 'Retry with the SAME idempotency key S0412-R03-8841:1', '100.00', 'waiting for an answer', '0.00',
        'The retry carries the key of the first attempt. The acquirer’s gateway finds that key already processed and does not forward a new request to the issuer.', ''],
      [1, 0, -1, 'Stored result returned: APPROVED, authorisation code 51A3', '100.00', 'paid: one sale, one hold', '0.00',
        'The store receives the original approval. One sale, one hold of 100.00. The key turned a dangerous retry into a safe repeat of the question.', 'ok']];
    return [REQ, lost, to,
      [0, 3, -1, 'Retry as a NEW request: 100.00 USD, new reference', '100.00', 'waiting for an answer', '0.00',
        'The cashier presses “try again” and the POS builds a fresh request. Nothing links it to the first one, so the issuer treats it as a second purchase.', 'warn'],
      [3, 0, -1, 'Response: APPROVED, authorisation code 77Q9', '200.00', 'paid: believes one sale', '0.00',
        'Two holds, 200.00 blocked for a 100.00 sale. The customer’s banking app shows two pending charges. The store must reverse the orphan approval; otherwise it sits there until the hold expires.', 'err']];
  }
  let scn = 'ok', key = false, step = 0, ST = steps(scn, key);
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Scenario' });
  const cb = el('input', { type: 'checkbox', 'aria-label': 'Send an idempotency key on retry' });
  const opt = el('label', { class: 'w-rpp-opt' }, cb, 'idempotency key on retry');
  cb.addEventListener('change', () => { key = cb.checked; reset(); });
  [['ok', 'Approved + settlement'], ['decline', 'Declined'], ['partial', 'Partial approval'], ['timeout', 'Timeout, then retry']].forEach(([id, label]) => {
    const b = el('button', { text: label, class: id === scn ? 'on' : '', 'aria-pressed': String(id === scn) });
    b.addEventListener('click', () => { scn = id; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); reset(); });
    seg.append(b);
  });
  const pic = el('div'), msg = el('div', { class: 'w-rpp-msg' }), k = el('div', { class: 'w-rpp-k' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { if (step > 0) { step--; draw(); } } });
  const next = el('button', { class: 'btn primary', text: 'Next ›', onclick: () => { step = step >= ST.length - 1 ? 0 : step + 1; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Choose a scenario, then press Next. In the timeout scenario, tick the box and run it again.' }),
    el('div', { class: 'w-controls' }, seg),
    el('div', { class: 'w-controls' }, prev, next, opt),
    pic, msg, k), cap);
  function reset() { ST = steps(scn, key); step = 0; cb.disabled = scn !== 'timeout'; draw(); }
  function draw() {
    const [from, to, lostEdge, m, hold, store, money, c, tone] = ST[step];
    const W = 364, bw = 70, gap = (W - 8 - N.length * bw) / (N.length - 1), y = 24, h = 36;
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const s = svg('svg', { viewBox: `0 0 ${W} 72`, class: 'w-rpp-svg', role: 'img', 'aria-label': 'Terminal, acquirer, card network and issuer in a row; the highlighted links show where the current message travels' });
    N.forEach(([label, sub], i) => {
      const x = 4 + i * (bw + gap);
      if (i < N.length - 1) {
        const cls = lostEdge === i ? 'lost' : (i >= lo && i < hi ? 'on' : '');
        s.append(svg('line', { x1: x + bw, y1: y + h / 2, x2: x + bw + gap, y2: y + h / 2, class: cls }));
        if (lostEdge === i) s.append(svg('text', { x: x + bw + gap / 2, y: y + h / 2 - 5, class: 'x', text: '✕' }));
      }
      const on = from === to ? i === from : (i >= lo && i <= hi);
      s.append(svg('rect', { x, y, width: bw, height: h, rx: 6, class: 'n' + (on ? ' on' : '') }),
        svg('text', { x: x + bw / 2, y: y + 15, text: label }), svg('text', { x: x + bw / 2, y: y + 27, class: 'sub', text: sub }));
    });
    s.append(svg('text', { x: W / 2, y: 13, class: 'dir', text: from === to ? 'inside the ' + N[from][0].toLowerCase() : (from < to ? 'request  →' : '←  response') }));
    pic.innerHTML = ''; pic.append(s);
    msg.textContent = m;
    k.innerHTML = '';
    k.append(el('div', { class: hold === '200.00' ? 'bad' : '' }, el('b', { text: hold }), 'held or posted at the issuer'),
      el('div', {}, el('b', { text: store }), 'what the store’s POS believes'),
      el('div', { class: money !== '0.00' ? 'good' : '' }, el('b', { text: money }), 'money in the merchant’s bank'));
    cap.className = 'caption' + (tone ? ' ' + tone : '');
    cap.children[0].textContent = (step + 1) + '/' + ST.length;
    cap.children[1].textContent = c;
    prev.disabled = step === 0;
    next.textContent = step >= ST.length - 1 ? '↺ Restart' : 'Next ›';
  }
  reset();
});
