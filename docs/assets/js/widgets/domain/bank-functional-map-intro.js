/* Beginner intro: pick a fact, see which of four systems owns it and what the others hold. */
IA.widget('bank-functional-map-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-bfmi-style')) document.head.append(el('style', { id: 'w-bfmi-style', html: `
.w-bfmi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
.w-bfmi-c { border: 1px solid var(--border); border-radius: 12px; padding: 9px 11px; background: var(--surface-2); font-size: 13.5px; line-height: 1.4; }
.w-bfmi-c b { display: block; font-size: 14px; } .w-bfmi-c em { font-style: normal; font-size: 11.5px; color: var(--text-3); display: block; margin-bottom: 4px; }
.w-bfmi-c.own { border-color: var(--accent); background: var(--accent-soft); } .w-bfmi-c.own em { color: var(--accent); font-weight: 700; }
` }));
  const S = ['CRM', 'Core banking', 'Payments hub', 'General ledger'];
  const F = [
    ['Ana’s balance', 1, ['Shows it, read live or as a dated copy.', 'Owns it: the sum of booked entries on her account.', 'Asks for it before sending money.', 'Knows only the total of all customer deposits.'], 'The core is the system of record for one customer’s money.'],
    ['Status of payment P-17', 2, ['Shows it, so that an agent can answer the phone.', 'Has the debit entry with reference P-17.', 'Owns it: accepted, screened, sent, settled or returned.', 'Has the amount inside a clearing account total.'], 'Money left the account (core), but where is the payment now? Only the hub knows.'],
    ['Total customer deposits', 3, ['Nothing.', 'Must be able to produce the same total by adding up its accounts.', 'Nothing.', 'Owns the reported figure for each legal entity.'], 'The daily check “sum of accounts = general ledger” links these two.'],
    ['Ana’s complaint', 0, ['Owns it here: who called, when, what was promised.', 'Nothing.', 'May hold the payment she complains about.', 'Nothing.'], 'Relationship history belongs to CRM. Some banks use a separate case system.'],
    ['Accrued interest', 1, ['Nothing, or a displayed copy.', 'Owns it per account and per day.', 'Nothing.', 'Has one total: interest expense and interest payable.'], 'Detail in the core, totals in the general ledger. The pattern repeats for every product.'],
    ['Ana’s legal name', -1, ['Shows it and offers a change form.', 'Older cores own it in their customer file.', 'Copies it into each payment as sent.', 'Nothing.'], 'A trick question. The owner should be the customer master, a fifth block. In many banks CRM and core both think they own it, and that is a classic data incident.'],
    ['Office rent', 3, ['Nothing.', 'Nothing.', 'Sends the payment to the landlord.', 'Owns the expense and its cost centre.'], 'Not everything in the general ledger comes from customers.']
  ];
  let i = 0; const seg = el('div', { class: 'seg' }), g = el('div', { class: 'w-bfmi-g' }), cap = el('div', { class: 'caption', 'aria-live': 'polite', style: { marginTop: '10px' } }, el('div', { class: 't' }));
  F.forEach(([n], k) => seg.append(el('button', { type: 'button', text: n, onclick: () => { i = k; draw(); } })));
  function draw() {
    [...seg.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    const [, own, t, c] = F[i]; g.innerHTML = '';
    S.forEach((s, k) => g.append(el('div', { class: 'w-bfmi-c' + (k === own ? ' own' : '') }, el('b', { text: s }), el('em', { text: k === own ? '◆ owner' : t[k] === 'Nothing.' ? 'no role' : 'copy or use' }), t[k])));
    cap.firstChild.textContent = c;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick a fact. Which of the four best-known systems owns it?' }), seg, g, cap); draw();
});
