/* Beginner intro: a SIM swap request with different ways of checking the caller; which ones a fraudster passes. */
IA.widget('tel-devices-credit-fraud-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tdci-style')) document.head.append(el('style', { id: 'w-tdci-style', html: `
.w-tdci-o { display: grid; gap: 6px; margin: 8px 0; }
.w-tdci-o button { text-align: left; border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 13px; cursor: pointer; }
.w-tdci-o button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-tdci-r { font-weight: 700; font-size: 13px; }
.w-tdci-r.bad { color: var(--err); } .w-tdci-r.good { color: var(--ok); }
` }));
  const O = [
    ['Name, address and date of birth', false, 'All of this can be bought from data breaches or found online. The fraudster passes, the number moves to their SIM, and the victim’s bank codes follow.'],
    ['A one-time code sent by text to the number itself', false, 'If the fraudster has already diverted the number, or the phone is stolen and unlocked, the code reaches them. Using the number to protect the number proves nothing.'],
    ['The account PIN the customer chose', true, 'Something only the customer should know, and not on any public record. Stronger, provided agents cannot skip it and it is not reset with the weak checks above.'],
    ['Approval in the operator’s app on the customer’s existing phone', true, 'The request must be confirmed on a device already trusted, which the remote fraudster does not hold. The customer also sees the attempt.'],
    ['Photo ID checked in a store', true, 'Slow but high assurance, and the right path when the old phone is lost or broken. Stores need controls too: insiders are a known route for this fraud.']
  ];
  let cur = 0;
  const list = el('div', { class: 'w-tdci-o' }), res = el('div', { class: 'w-tdci-r' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    [...list.children].forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); });
    res.className = 'w-tdci-r ' + (O[cur][1] ? 'good' : 'bad');
    res.textContent = O[cur][1] ? '✓ The fraudster is stopped' : '✗ The fraudster gets the number';
    cap.firstChild.textContent = O[cur][2];
  }
  O.forEach(([t], i) => { const b = el('button', { type: 'button', text: t }); b.addEventListener('click', () => { cur = i; draw(); }); list.append(b); });
  root.append(el('div', { class: 'tiny', text: 'A caller asks to move a number to a new SIM. Pick how the operator checks who is calling.' }), list, res, cap); draw();
});
