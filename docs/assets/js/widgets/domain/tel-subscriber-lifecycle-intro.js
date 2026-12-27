/* Beginner intro: which identifier names which thing, and how long the binding lasts. */
IA.widget('tel-subscriber-lifecycle-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tsli-style')) document.head.append(el('style', { id: 'w-tsli-style', html: `
.w-tsli-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); gap: 6px; margin: 8px 0; }
.w-tsli-g button { border: 1px solid var(--border); border-radius: 10px; padding: 8px 4px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 12px; cursor: pointer; text-align: center; }
.w-tsli-g button b { display: block; font-size: 20px; }
.w-tsli-g button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-tsli-e { font-family: var(--mono); font-size: 13px; color: var(--accent); overflow-wrap: anywhere; }
` }));
  const T = [
    ['👤', 'Account', 'BAN 884201776', 'Who pays. The account holder passed the credit check and receives one bill for all lines. Lasts as long as the customer relationship.'],
    ['☎️', 'Number', 'MSISDN +12065550100', 'How others reach the line. It can be ported to another operator or, after cancellation, recycled to a different person. Never a safe key.'],
    ['🔑', 'SIM', 'IMSI 310999012345678', 'The subscription the network authenticates, stored with a secret key on a SIM card or eSIM profile (serial: ICCID). Replaced on every SIM swap.'],
    ['📱', 'Device', 'IMEI 490154203237518', 'The hardware. The customer can move the SIM to any compatible phone at any time; the network just observes the new IMEI.'],
    ['🧷', 'Line', 'Subscriber id SUB-000042', 'The operator’s own surrogate key for the service. The one thing that stays the same while number, SIM and device change. Key everything on this.']
  ];
  let cur = 4;
  const grid = el('div', { class: 'w-tsli-g' }), ex = el('div', { class: 'w-tsli-e' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    [...grid.children].forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); });
    ex.textContent = T[cur][2];
    cap.firstChild.textContent = T[cur][3];
  }
  T.forEach(([icon, name], i) => {
    const b = el('button', { type: 'button' }, el('b', { text: icon }), name);
    b.addEventListener('click', () => { cur = i; draw(); });
    grid.append(b);
  });
  root.append(el('div', { class: 'tiny', text: 'Five things, five identifiers. Tap each one.' }), grid, ex, cap); draw();
});
