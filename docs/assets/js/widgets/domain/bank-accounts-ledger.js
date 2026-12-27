/* T-accounts: post balanced transactions, reverse, or post a one-sided entry; trial balance updates live. */
IA.widget('bank-accounts-ledger', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bal-style')) document.head.append(el('style', { id: 'w-bal-style', html: `
.w-bal-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.w-bal-t { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); overflow: hidden; font-size: 12px; }
.w-bal-t h5 { margin: 0; padding: 5px 8px; font-size: 12px; border-bottom: 2px solid var(--text-3); display: flex; justify-content: space-between; gap: 6px; }
.w-bal-t h5 span { font-weight: 400; color: var(--text-3); }
.w-bal-c { display: grid; grid-template-columns: 1fr 1fr; min-height: 44px; font-family: var(--mono); }
.w-bal-c > div { padding: 3px 8px; } .w-bal-c > div:first-child { border-right: 2px solid var(--text-3); }
.w-bal-c i { display: block; font-style: normal; } .w-bal-c i.new { color: var(--accent); font-weight: 700; }
.w-bal-f { padding: 4px 8px; border-top: 1px solid var(--border); font-family: var(--mono); }
.w-bal-tb { margin-top: 10px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; font-family: var(--mono); font-size: 13px; display: flex; flex-wrap: wrap; gap: 6px 18px; }
.w-bal-tb.bad { border-color: var(--err); color: var(--err); } .w-bal-tb.good b { color: var(--ok); }
` }));
  // type: A asset (debit balance), L liability, I income (credit balance)
  const ACC = [['CASH', 'Cash and central bank', 'A'], ['LOANS', 'Loans to customers', 'A'], ['ANN', 'Ann current account', 'L'], ['BOB', 'Bob current account', 'L'], ['FEES', 'Fee income', 'I']];
  const TX = [
    ['Ann pays in 100 cash', [['CASH', 'DR', 100], ['ANN', 'CR', 100]], 'The bank has 100 more cash (asset, debit) and owes Ann 100 more (liability, credit).'],
    ['Ann pays Bob 30', [['ANN', 'DR', 30], ['BOB', 'CR', 30]], 'An internal transfer: the bank owes Ann 30 less and Bob 30 more. Its total liabilities do not change and no cash moves.'],
    ['Bank lends Bob 50', [['LOANS', 'DR', 50], ['BOB', 'CR', 50]], 'A new loan (asset) and a new deposit (liability) appear together. Lending creates a deposit.'],
    ['Charge Ann a fee of 2', [['ANN', 'DR', 2], ['FEES', 'CR', 2]], 'The bank owes Ann 2 less and recognises 2 of income. Income is a credit; it ends up in equity.'],
    ['Bob withdraws 20 cash', [['BOB', 'DR', 20], ['CASH', 'CR', 20]], 'The bank owes Bob 20 less and has 20 less cash. The balance sheet shrinks on both sides.']
  ];
  let journal = [], oneSided = false, lastNote = 'Press a transaction button.';
  const grid = el('div', { class: 'w-bal-g' }), tb = el('div', { class: 'w-bal-tb', 'aria-live': 'polite' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const ctr = el('div', { class: 'w-controls' });
  TX.forEach(([label, posts, note]) => ctr.append(el('button', { class: 'btn', text: label, onclick: () => { journal.push({ label, posts }); lastNote = note; draw(); } })));
  ctr.append(
    el('button', { class: 'btn', text: '↩ Reverse last', onclick: () => {
      const last = [...journal].reverse().find((j) => !j.reversed && !j.isReversal && !j.broken);
      if (!last) { lastNote = 'Nothing to reverse.'; return draw(); }
      last.reversed = true;
      journal.push({ label: 'Reversal of “' + last.label + '”', isReversal: true, posts: last.posts.map(([a, s, v]) => [a, s === 'DR' ? 'CR' : 'DR', v]) });
      lastNote = 'The original entry stays. A mirror entry (debits and credits swapped) cancels it. History is complete and the balances are back.';
      draw();
    } }),
    el('button', { class: 'btn', text: '⚠ Post one-sided', onclick: () => {
      if (oneSided) return;
      oneSided = true; journal.push({ label: 'BROKEN: credit Bob 40 with no debit', broken: true, posts: [['BOB', 'CR', 40]] });
      lastNote = 'A credit of 40 with no debit: money created from nothing. The trial balance no longer nets to zero. A real ledger rejects this entry; a balance-update design would never notice.';
      draw();
    } }),
    el('button', { class: 'btn', text: 'Reset', onclick: () => { journal = []; oneSided = false; lastNote = 'Press a transaction button.'; draw(); } }));
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Click transactions in any order. Left column = debit, right column = credit.' }), ctr, grid, tb), cap);

  function draw() {
    grid.innerHTML = '';
    let DR = 0, CR = 0;
    const lastIdx = journal.length - 1;
    ACC.forEach(([id, name, type]) => {
      const d = el('div'), c = el('div');
      let dr = 0, cr = 0;
      journal.forEach((j, ji) => j.posts.forEach(([a, s, v]) => {
        if (a !== id) return;
        const line = el('i', { class: ji === lastIdx ? 'new' : '', text: String(v) });
        if (s === 'DR') { dr += v; d.append(line); } else { cr += v; c.append(line); }
      }));
      DR += dr; CR += cr;
      const net = dr - cr;
      const bal = net === 0 ? '0' : (net > 0 ? net + ' Dr' : -net + ' Cr');
      const meaning = type === 'A' ? '' : type === 'L' ? (net > 0 ? ' (overdrawn)' : ' (bank owes)') : '';
      grid.append(el('div', { class: 'w-bal-t' },
        el('h5', {}, name, el('span', { text: type === 'A' ? 'asset' : type === 'L' ? 'liability' : 'income' })),
        el('div', { class: 'w-bal-c' }, d, c),
        el('div', { class: 'w-bal-f', text: 'balance ' + bal + meaning })));
    });
    const ok = DR === CR;
    tb.className = 'w-bal-tb ' + (ok ? 'good' : 'bad');
    tb.innerHTML = '';
    tb.append(el('span', { text: 'Trial balance' }), el('span', { text: 'Σ debits ' + DR }), el('span', { text: 'Σ credits ' + CR }), el('b', { text: ok ? 'difference 0 ✓' : 'difference ' + (CR - DR) + ' ✗' }));
    cap.className = 'caption' + (ok ? '' : ' err');
    cap.firstChild.textContent = lastNote + (journal.length ? ` (${journal.length} entr${journal.length === 1 ? 'y' : 'ies'} in the journal, none ever changed.)` : '');
  }
  draw();
});
