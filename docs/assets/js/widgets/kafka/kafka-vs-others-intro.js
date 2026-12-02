/* Beginner intro: the same 4 messages read from a log (kept, two bookmarks) vs a queue (removed on ack). */
IA.widget('kafka-vs-others-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-kvoi-style')) document.head.append(el('style', { id: 'w-kvoi-style', html: `
.w-kvoi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.w-kvoi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); }
.w-kvoi-c h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-kvoi-m { display: inline-block; font-family: var(--mono); font-size: 12px; padding: 4px 7px; margin: 2px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }
.w-kvoi-m.read { border-color: var(--accent); }
.w-kvoi-m.gone { opacity: .25; text-decoration: line-through; }
.w-kvoi-c .tiny { margin-top: 6px; }
` }));
  const M = ['m1', 'm2', 'm3', 'm4'];
  let n = 0;
  const log = el('div', { class: 'w-kvoi-c' }), q = el('div', { class: 'w-kvoi-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: 'Press “Consume one” a few times.' }));
  const btn = el('button', { class: 'btn primary', text: 'Consume one ›' });
  function draw() {
    log.innerHTML = ''; q.innerHTML = '';
    log.append(el('h5', { text: 'Log (Kafka)' }), M.map((m, i) => el('span', { class: 'w-kvoi-m' + (i < n ? ' read' : ''), text: m })), el('div', { class: 'tiny', text: `group A offset = ${n} · group B offset = 0 · all ${M.length} kept` }));
    q.append(el('h5', { text: 'Queue (RabbitMQ / SQS)' }), M.map((m, i) => el('span', { class: 'w-kvoi-m' + (i < n ? ' gone' : ''), text: m })), el('div', { class: 'tiny', text: `${M.length - n} left · acked messages deleted` }));
  }
  btn.addEventListener('click', () => { n = n >= M.length ? 0 : n + 1; draw(); cap.firstChild.textContent = n === M.length ? 'Group B can still read all four from the log. The queue is empty: nothing to replay.' : 'The log just moves a bookmark; the queue deletes the acked message.'; btn.textContent = n >= M.length ? '↺ Reset' : 'Consume one ›'; });
  root.append(el('div', { class: 'w-kvoi-g' }, log, q), el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap); draw();
});
