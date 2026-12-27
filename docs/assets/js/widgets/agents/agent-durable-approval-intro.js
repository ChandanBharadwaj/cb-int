/* Start here: change one thing in the approved call. Is the approval still valid? */
IA.widget('agent-durable-approval-intro', (root, ctx) => {
  const { el } = ctx;
  const ok = { amount: '1,200.00', iban: 'DE00 … 4711', version: 3, hour: 20, who: 'Bo' };
  const now = { ...ok };
  const T = {
    amount: ['Agent sends 1,290.00 instead', '1,290.00', 'The hash of the arguments no longer matches. This call was never approved.'],
    iban: ['Another IBAN', 'DE00 … 9999', 'Same amount, other payee. The hash does not match. This is the change that costs the most.'],
    version: ['Claim was updated', 4, 'The call is the same, but its reason may be gone. The approval is superseded and the agent asks again.'],
    hour: ['49 hours have passed', 49, 'The approval was valid for 48 hours. No answer in time means no.'],
    who: ['Ria approved, but Ria asked for it', 'Ria (requester)', 'Separation of duties: nobody approves their own request, not even through an agent.']
  };
  const L = { amount: 'amount', iban: 'payee', version: 'claim version', hour: 'hours since the question', who: 'approved by' };
  const card = el('div', { style: { border: '2px solid var(--ok)', borderRadius: '10px', padding: '10px 12px', background: 'var(--surface-2)', marginTop: '10px' } });
  const msg = el('div', { style: { marginTop: '8px', fontSize: '13.5px' }, 'aria-live': 'polite' });
  const bs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
  const btn = {};
  function draw(last) {
    card.innerHTML = '';
    let bad = [];
    Object.keys(L).forEach((k) => { const d = now[k] !== ok[k]; if (d) bad.push(k); card.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '13.5px', padding: '2px 0' } }, el('span', { style: { color: 'var(--text-3)' }, text: L[k] }), el('b', { style: { color: d ? 'var(--err)' : 'var(--text)', textAlign: 'right' }, text: String(now[k]) }))); btn[k].classList.toggle('primary', d); btn[k].setAttribute('aria-pressed', String(d)); });
    card.style.borderColor = bad.length ? 'var(--err)' : 'var(--ok)';
    card.append(el('div', { style: { marginTop: '6px', fontWeight: 700, color: bad.length ? 'var(--err)' : 'var(--ok)' }, text: bad.length ? 'Do not execute' : 'Execute' }));
    msg.textContent = bad.length ? T[bad.includes(last) ? last : bad[0]][2] : 'Same call, same facts, in time, approved by another person. Only this combination may run.';
  }
  Object.keys(T).forEach((k) => { btn[k] = el('button', { class: 'btn', type: 'button', text: T[k][0] }); btn[k].addEventListener('click', () => { now[k] = now[k] === ok[k] ? T[k][1] : ok[k]; draw(k); }); bs.append(btn[k]); });
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Bo approved “pay 1,200.00” for claim C-77. Now change something before the worker executes it:' }), bs, card, msg);
  draw();
});
