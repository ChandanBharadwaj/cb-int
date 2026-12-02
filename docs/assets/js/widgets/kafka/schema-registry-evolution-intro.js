/* Beginner intro: the 5-byte header in front of every registry-serialized record. Click a part to explain it. */
IA.widget('schema-registry-evolution-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-srei-style')) document.head.append(el('style', { id: 'w-srei-style', html: `
.w-srei-b { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.w-srei-b button { font-family: var(--mono); font-size: 13px; padding: 8px 6px; border: 1.5px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--text); cursor: pointer; min-width: 34px; }
.w-srei-b button.g1 { border-color: var(--err); } .w-srei-b button.g2 { border-color: var(--accent); } .w-srei-b button.g3 { border-color: var(--ok); }
.w-srei-b button.on { background: var(--accent-soft); }
` }));
  const parts = [['00', 'g1'], ['00', 'g2'], ['00', 'g2'], ['01', 'g2'], ['2C', 'g2'], ['0A', 'g3'], ['6F', 'g3'], ['2D', 'g3'], ['34', 'g3'], ['32', 'g3']];
  const info = { g1: 'Magic byte 0: “this was written by a schema-registry serializer”.', g2: 'Schema id, 4 bytes big-endian: 0x0000012C = 300. The consumer asks the registry for schema 300 once and caches it.', g3: 'The Avro payload: just values, no field names. Without schema 300 these bytes are meaningless.' };
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: 'One Kafka record value, byte by byte. Click any byte.' }));
  const bs = parts.map(([h, g]) => { const b = el('button', { class: g, text: h }); b.addEventListener('click', () => { bs.forEach((x) => x.classList.toggle('on', x.classList.contains(g))); cap.firstChild.textContent = info[g]; }); return b; });
  root.append(el('div', { class: 'w-srei-b' }, bs), cap);
});
