/* Beginner intro: two writes vs one write + out-tray. Click "crash" and see which design stays consistent. */
IA.widget('outbox-cdc-debezium-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-obxi-style')) document.head.append(el('style', { id: 'w-obxi-style', html: `
.w-obxi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.w-obxi-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); font-size: 13px; }
.w-obxi-c h5 { margin: 0 0 6px; font-size: 13px; }
.w-obxi-c div { font-family: var(--mono); font-size: 12px; margin: 3px 0; }
.w-obxi-c .y { color: var(--ok); } .w-obxi-c .n { color: var(--err); }
` }));
  const cases = [
    ['Dual write', [['DB: order saved', 'y'], ['Kafka: (crash) no event', 'n']], 'Inconsistent: other services never hear about the order.'],
    ['Outbox', [['DB: order + outbox row', 'y'], ['relay: publishes later', 'y']], 'Consistent: the event waits in the outbox until the relay sends it.']
  ];
  const g = el('div', { class: 'w-obxi-g' });
  const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'Press “Crash after the DB write” to see what each design leaves behind.' }));
  const btn = el('button', { class: 'btn primary', text: '💥 Crash after the DB write' });
  const show = (hit) => { g.innerHTML = ''; cases.forEach(([t, rows, v]) => g.append(el('div', { class: 'w-obxi-c' }, el('h5', { text: t }), rows.map(([r, c], i) => el('div', { class: hit ? c : '', text: hit ? r : (i ? '…' : r.split(':')[0] + ': pending') })), hit ? el('div', { class: 'tiny', text: v }) : null))); };
  btn.addEventListener('click', () => { show(true); cap.firstChild.textContent = 'With the outbox, a crash can delay the event or send it twice, but never lose it.'; });
  root.append(g, el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); show(false);
});
