/* Beginner intro: three zones of one request. Pick a zone and see what belongs there and what does not. */
IA.widget('java-agents-spring-ai-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-jasi-style')) document.head.append(el('style', { id: 'w-jasi-style', html: `
.w-jasi-z { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); color: var(--text); width: 100%; text-align: left; font: inherit; font-size: 13.5px; cursor: pointer; display: block; }
.w-jasi-z .w-jasi-z { margin-top: 8px; background: var(--surface); }
.w-jasi-z.on { border-color: var(--accent); background: var(--accent-soft); }
.w-jasi-z b { display: block; } .w-jasi-z span { color: var(--text-3); font-size: 12px; }
` }));
  const Z = [
    ['Request', 'your controller', 'Login, session id, Idempotency-Key. Here you build the <b>Caller</b> and hand it on. No transaction in this method.'],
    ['Loop', 'ChatClient, advisors, model', 'Seconds of waiting, several model calls. The framework runs it. It holds <b>no database connection</b> and does not know who the user is.'],
    ['Tool', 'your service', 'Milliseconds. One <b>@Transactional</b> method: check the tenant, insert the key, book. The connection goes back to the pool at once.']
  ];
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: 'Tap a zone, from the outside to the inside.' }));
  const box = Z.map(([t, d], i) => el('div', { class: 'w-jasi-z', role: 'button', tabindex: '0', 'aria-pressed': 'false', 'aria-label': t + ': ' + d }, el('b', { text: (i + 1) + '. ' + t }), el('span', { text: d })));
  box[0].append(box[1]); box[1].append(box[2]);
  const pick = (i) => { box.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); }); cap.firstChild.innerHTML = Z[i][2]; };
  box.forEach((b, i) => {
    b.addEventListener('click', (e) => { e.stopPropagation(); pick(i); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(i); } });
  });
  root.append(box[0], cap);
});
