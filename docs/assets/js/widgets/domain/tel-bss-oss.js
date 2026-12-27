/* Systems map: pick a customer action and step through the BSS and OSS systems it touches, in order. */
IA.widget('tel-bss-oss', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tbo-style')) document.head.append(el('style', { id: 'w-tbo-style', html: `
.w-tbo-h { font-size: 11.5px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--text-3); margin: 10px 0 4px; }
.w-tbo-g { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; }
.w-tbo-b { position: relative; border: 1px solid var(--border); border-radius: 9px; padding: 7px 6px; background: var(--surface-2); font-size: 12px; text-align: center; color: var(--text-3); opacity: .55; min-height: 38px; display: flex; align-items: center; justify-content: center; }
.w-tbo-b.in { opacity: 1; color: var(--text); background: var(--surface); }
.w-tbo-b.done { border-color: var(--accent); }
.w-tbo-b.now { border-color: var(--accent); background: var(--accent-soft); box-shadow: 0 0 0 2px var(--accent); font-weight: 700; }
.w-tbo-b i { position: absolute; top: -7px; left: -5px; font-style: normal; font-family: var(--mono); font-size: 10px; background: var(--accent); color: var(--on-accent); border-radius: 8px; padding: 0 5px; }
.w-tbo-seg { flex-wrap: wrap; }
` }));
  const BSS = [['chan', 'Channel app'], ['crm', 'CRM'], ['cat', 'Catalog / CPQ'], ['credit', 'Credit & fraud'], ['com', 'Order mgmt'], ['pay', 'Payments'], ['chg', 'Charging'], ['bill', 'Billing'], ['coll', 'Collections'], ['comm', 'Commissions']];
  const OSS = [['som', 'Service order mgmt'], ['num', 'Number mgmt'], ['inv', 'Inventory'], ['prov', 'Provisioning'], ['net', 'Core network'], ['fault', 'Fault mgmt'], ['tt', 'Trouble tickets'], ['med', 'Mediation']];
  const A = {
    line: ['Add a new line', [
      ['chan', 'The store app starts a cart with an idempotency key and identifies the account.'],
      ['crm', 'CRM returns the account, its lines and who is authorised to make changes.'],
      ['credit', 'A credit and fraud decision sets how many lines and how much device financing are allowed.'],
      ['cat', 'The catalog returns eligible plans and devices; CPQ prices the cart including discounts and taxes due today.'],
      ['pay', 'The down payment and sales tax are taken at the point of sale.'],
      ['com', 'The product order is accepted and decomposed into service orders.'],
      ['som', 'Service order management plans the technical steps and their dependencies.'],
      ['num', 'A phone number (MSISDN) is assigned from the pool for the customer’s area.'],
      ['inv', 'A SIM or eSIM profile and the device IMEI are assigned to the new service instance.'],
      ['prov', 'Provisioning turns the service order into commands with idempotency keys.'],
      ['net', 'The subscriber and policy profile are created in the core. The phone can now attach.'],
      ['chg', 'Charging is told the plan and allowances so usage is rated from the first session.'],
      ['bill', 'Billing adds recurring charges and the instalment plan, prorated from today.'],
      ['comm', 'An order-completed event credits the sale to the rep or dealer.']]],
    plan: ['Change plan', [
      ['chan', 'The customer changes plan in the app.'],
      ['crm', 'The account and current products are loaded.'],
      ['cat', 'The catalog checks the new plan is compatible with existing add-ons and promotions.'],
      ['com', 'A modify order replaces one product with another on the line.'],
      ['som', 'Only the services that differ are changed: here the data policy.'],
      ['prov', 'Provisioning sends the new policy profile.'],
      ['net', 'The core applies the new throttle threshold. No number or SIM change is needed.'],
      ['chg', 'Allowances and counters switch to the new plan from the effective time.'],
      ['bill', 'Billing prorates: a partial-period credit for the old plan and a partial charge for the new one.']]],
    pay: ['Pay the bill', [
      ['chan', 'The customer pays by card in the app.'],
      ['pay', 'The payment gateway authorises and captures the card payment and returns a reference.'],
      ['bill', 'The payment is posted to the billing account and allocated to open invoices.'],
      ['coll', 'Collections sees the balance cleared and stops the dunning path.'],
      ['com', 'If the line was suspended for non-payment, a restore order is raised automatically.'],
      ['prov', 'Provisioning lifts the suspension.'],
      ['net', 'The core allows service again.'],
      ['crm', 'CRM shows the payment and the restore to care agents.']]],
    out: ['Report an outage', [
      ['fault', 'Alarms from several cell sites are correlated into one network incident.'],
      ['tt', 'A network trouble ticket is opened with the affected area and an estimated fix time.'],
      ['inv', 'Inventory maps the sites to the area and services they serve.'],
      ['crm', 'CRM matches customers by address and recent serving cell and shows a known-issue banner.'],
      ['chan', 'The customer who opens the app or calls sees the known issue instead of opening a new case.'],
      ['bill', 'If policy grants a credit for the outage, an adjustment is posted to affected accounts.']]]
  };
  let act = 'line', step = 0;
  const seg = el('div', { class: 'seg w-tbo-seg', role: 'group', 'aria-label': 'Customer action' });
  Object.entries(A).forEach(([id, [label]]) => {
    const b = el('button', { text: label, class: id === act ? 'on' : '', 'aria-pressed': String(id === act) });
    b.addEventListener('click', () => { act = id; step = 0; [...seg.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); draw(); });
    seg.append(b);
  });
  const gb = el('div', { class: 'w-tbo-g' }), go = el('div', { class: 'w-tbo-g' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 'n' }), el('div', { class: 't' }));
  const prev = el('button', { class: 'btn', text: '‹ Back', onclick: () => { if (step > 0) { step--; draw(); } } });
  const next = el('button', { class: 'btn primary', text: 'Next ›', onclick: () => { step = step >= A[act][1].length - 1 ? 0 : step + 1; draw(); } });
  root.append(el('div', { class: 'w-stage' },
    el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Choose an action, then step through. Numbers show the order in which systems act.' }),
    seg, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, prev, next),
    el('div', { class: 'w-tbo-h', text: 'BSS · customer and money' }), gb,
    el('div', { class: 'w-tbo-h', text: 'OSS · network operations' }), go), cap);
  function draw() {
    const seq = A[act][1];
    const fill = (g, list) => {
      g.innerHTML = '';
      list.forEach(([id, label]) => {
        const idx = seq.findIndex((s) => s[0] === id);
        const box = el('div', { class: 'w-tbo-b' + (idx >= 0 ? ' in' : '') + (idx >= 0 && idx < step ? ' done' : '') + (idx === step ? ' now' : ''), text: label });
        if (idx >= 0) box.append(el('i', { text: String(idx + 1) }));
        g.append(box);
      });
    };
    fill(gb, BSS); fill(go, OSS);
    cap.children[0].textContent = (step + 1) + '/' + seq.length;
    cap.children[1].textContent = seq[step][1];
    prev.disabled = step === 0;
    next.textContent = step >= seq.length - 1 ? '↺ Restart' : 'Next ›';
  }
  draw();
});
