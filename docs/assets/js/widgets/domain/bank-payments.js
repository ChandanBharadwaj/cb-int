/* Cross-border USD payment through two correspondents: step through messages and the ledger entries each one causes. */
IA.widget('bank-payments', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-bpay-style')) document.head.append(el('style', { id: 'w-bpay-style', html: `
.w-bpay-svg { max-width: 640px; margin: 0 auto; }
.w-bpay-svg text { font-size: 9px; fill: var(--text); text-anchor: middle; }
.w-bpay-svg .sub { font-size: 7.5px; fill: var(--text-3); }
.w-bpay-svg rect.n { fill: var(--surface-2); stroke: var(--border); }
.w-bpay-svg rect.n.on { stroke: var(--accent); fill: var(--accent-soft); stroke-width: 1.6; }
.w-bpay-svg line { stroke: var(--border); stroke-width: 1.5; }
.w-bpay-svg line.on { stroke: var(--accent); stroke-width: 2.5; }
.w-bpay-svg .ml { fill: var(--accent); font-family: var(--mono); font-weight: 700; font-size: 8.5px; }
.w-bpay-msg { font-family: var(--mono); font-size: 12.5px; border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; margin: 10px 0; background: var(--surface-2); overflow-wrap: anywhere; }
.w-bpay-msg b { color: var(--accent); }
.w-bpay-l { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.w-bpay-l td { padding: 4px 6px; border-top: 1px solid var(--border); }
.w-bpay-l td:last-child { font-family: var(--mono); text-align: right; white-space: nowrap; }
.w-bpay-l tr.chg td { background: var(--accent-soft); }
.w-bpay-l tr.chg td:last-child { color: var(--accent); font-weight: 700; }
.w-bpay-l .tiny { display: block; }
` }));
  // nodes: id, label, sublabel
  const N = [['AL', 'Alice', 'payer'], ['A', 'Bank A', 'Germany'], ['C', 'Corr. C', 'New York'], ['FED', 'Fed', 'Fedwire'], ['D', 'Corr. D', 'New York'], ['B', 'Bank B', 'Singapore'], ['BOB', 'Bob', 'payee']];
  // ledger rows: label, whose books, start balance
  const L0 = [
    ['Alice’s account', 'on Bank A’s books (A owes Alice)', 5000],
    ['Bank A’s USD account', 'on C’s books: A’s nostro, C’s vostro', 200000],
    ['C’s account at the Fed', 'central bank money', 900000],
    ['D’s account at the Fed', 'central bank money', 700000],
    ['Bank B’s USD account', 'on D’s books: B’s nostro, D’s vostro', 150000],
    ['Bob’s account', 'on Bank B’s books (B owes Bob)', 2000]
  ];
  // step: [active nodes, active edge index (between node i and i+1) or -1, message html, ledger deltas, caption]
  const AMT = 1000;
  const ST = [
    [['AL', 'A'], 0, '<b>pain.001</b> (or e-banking order) Alice → Bank A: pay Bob 1,000 USD, account at Bank B', [0, 0, 0, 0, 0, 0],
      'Alice instructs her bank. Bank A validates the order, checks her available balance and runs sanctions and fraud screening on all parties. Nothing has moved yet.'],
    [['A'], -1, 'Bank A books: <b>debit Alice 1,000</b>, credit its USD nostro mirror. Assigns <b>UETR</b> 3f2a9c1e-…', [-AMT, 0, 0, 0, 0, 0],
      'Bank A debits Alice. It now owes her 1,000 less and must deliver 1,000 USD. It has no account at the US central bank, but it has dollars at its correspondent C.'],
    [['A', 'C'], 1, '<b>pacs.008</b> Bank A → C over SWIFT: “debit our account, pay Bob at Bank B” (same UETR)', [0, -AMT, 0, 0, 0, 0],
      'The message travels over SWIFT. The money does not: C simply debits the account it holds for Bank A. C screens the payment too. Bank B is not C’s customer, so C must pay B’s correspondent, D.'],
    [['C', 'FED', 'D'], 2, '<b>pacs.008</b> C → D through <b>Fedwire</b> (RTGS): Fed debits C, credits D', [0, 0, -AMT, AMT, 0, 0],
      'This is the only step in central bank money. The Fed moves 1,000 from C’s account to D’s, individually and with immediate finality. (Large US banks may also use CHIPS, a private netting system.)'],
    [['D', 'B'], 4, '<b>pacs.008</b> D → Bank B over SWIFT; D books: <b>credit Bank B’s account 1,000</b>', [0, 0, 0, 0, AMT, 0],
      'D credits the account it holds for Bank B and forwards the instruction. Bank B now has 1,000 more dollars at D. With charge option SHA, C or D could deduct a fee here and Bob would receive less.'],
    [['B', 'BOB'], 5, 'Bank B books: <b>credit Bob 1,000</b>. <b>camt.054</b> credit notification to Bob; status “credited” to the gpi tracker', [0, 0, 0, 0, 0, AMT],
      'Bank B screens, credits Bob and confirms to the tracker under the same UETR, so Bank A can tell Alice the payment arrived. Four banks, four sets of books, one payment.'],
    [['A', 'C', 'D', 'B'], -1, 'Next morning: <b>camt.053</b> statements C → A and D → B. Each bank reconciles its nostro mirror against the statement', [0, 0, 0, 0, 0, 0],
      'Reconciliation closes the loop: Bank A’s own record of its account at C must show the same 1,000 debit as C’s statement. A missing or doubled line is a break. In total, dollars only changed owner inside the US.']
  ];
  let step = 0;
  const pic = el('div'), msg = el('div', { class: 'w-bpay-msg' }), tbl = el('table', { class: 'w-bpay-l' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { if (step > 0) { step--; draw(); } } });
  const next = el('button', { class: 'btn primary', text: 'Next hop ›', onclick: () => { step = step >= ST.length - 1 ? 0 : step + 1; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'w-controls' }, prev, next, el('span', { class: 'tiny', text: 'Step through the seven stages. Highlighted rows changed in this step.' })),
    pic, msg, tbl), cap);

  const fmt = (n) => n.toLocaleString('en-US');
  function draw() {
    const [act, edge, m, , c] = ST[step];
    const W = 364, bw = 44, gap = (W - 8 - N.length * bw) / (N.length - 1), y = 26, h = 34;
    const s = svg('svg', { viewBox: `0 0 ${W} 78`, class: 'w-bpay-svg', role: 'img', 'aria-label': 'Payment chain from Alice to Bob through two banks, two correspondents and the Federal Reserve' });
    N.forEach(([id, label, sub], i) => {
      const x = 4 + i * (bw + gap);
      if (i < N.length - 1) {
        // edge i joins node i and i+1; the Fedwire step lights both edges around the Fed
        const on = edge === i || (edge === 2 && i === 3);
        s.append(svg('line', { x1: x + bw, y1: y + h / 2, x2: x + bw + gap, y2: y + h / 2, class: on ? 'on' : '' }));
      }
      s.append(svg('rect', { x, y, width: bw, height: h, rx: 6, class: 'n' + (act.includes(id) ? ' on' : '') }),
        svg('text', { x: x + bw / 2, y: y + 15, text: label }), svg('text', { x: x + bw / 2, y: y + 26, class: 'sub', text: sub }));
    });
    const labels = ['order', 'pacs.008', 'Fedwire', 'Fedwire', 'pacs.008', 'camt.054'];
    if (edge >= 0) { const x = 4 + edge * (bw + gap) + bw + gap / 2 + (edge === 2 ? bw / 2 + gap / 2 : 0); s.append(svg('text', { x, y: 16, class: 'ml', text: labels[edge] })); }
    s.append(svg('text', { x: W / 2, y: 74, class: 'sub', text: 'messages travel along the line; balances change inside the boxes' }));
    pic.innerHTML = ''; pic.append(s);
    msg.innerHTML = m;
    tbl.innerHTML = '';
    L0.forEach(([name, where, start], i) => {
      let before = start; for (let k = 0; k < step; k++) before += ST[k][3][i];
      const d = ST[step][3][i], after = before + d;
      tbl.append(el('tr', { class: d ? 'chg' : '' },
        el('td', {}, name, el('span', { class: 'tiny', text: where })),
        el('td', { text: d ? `${fmt(before)} → ${fmt(after)}` : fmt(after) })));
    });
    cap.children[0].textContent = (step + 1) + '/' + ST.length;
    cap.children[1].textContent = c;
    prev.disabled = step === 0;
    next.textContent = step >= ST.length - 1 ? '↺ Restart' : 'Next hop ›';
  }
  draw();
});
