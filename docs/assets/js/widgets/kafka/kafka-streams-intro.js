/* Beginner intro: stream-table duality. Each event appends to the stream; the table keeps the latest value per key. */
IA.widget('kafka-streams-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-ksti-style')) document.head.append(el('style', { id: 'w-ksti-style', html: `
.w-ksti-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.w-ksti-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-height: 150px; }
.w-ksti-c h5 { margin: 0 0 6px; font-size: 12.5px; font-family: var(--mono); }
.w-ksti-r { font-family: var(--mono); font-size: 12px; padding: 3px 6px; margin-bottom: 4px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }
.w-ksti-r.new { border-color: var(--accent); }
.w-ksti-r.del { border-color: var(--err); text-decoration: line-through; }
` }));
  const EV = [['alice', 'Oslo'], ['bob', 'Paris'], ['alice', 'Rome'], ['carol', 'Lima'], ['bob', null], ['alice', 'Kyiv']];
  let i = 0; const table = new Map();
  const sCol = el('div', { class: 'w-ksti-c' }, el('h5', { text: 'KStream (every event)' }));
  const tCol = el('div', { class: 'w-ksti-c' }, el('h5', { text: 'KTable (latest per key)' }));
  const tBody = el('div'); tCol.append(tBody);
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't', text: 'Press “Next event”: users move city. Same data, two views.' }));
  const btn = el('button', { class: 'btn primary', text: 'Next event ›' });
  btn.addEventListener('click', () => {
    if (i >= EV.length) { i = 0; table.clear(); [...sCol.querySelectorAll('.w-ksti-r')].forEach((n) => n.remove()); }
    const [k, v] = EV[i++];
    sCol.querySelectorAll('.w-ksti-r').forEach((n) => n.classList.remove('new'));
    sCol.append(el('div', { class: 'w-ksti-r new', text: `${k} → ${v === null ? 'null' : v}` }));
    const had = table.has(k); if (v === null) table.delete(k); else table.set(k, v);
    tBody.innerHTML = ''; [...table.entries()].forEach(([kk, vv]) => tBody.append(el('div', { class: 'w-ksti-r' + (kk === k ? ' new' : ''), text: `${kk} = ${vv}` })));
    if (v === null) tBody.append(el('div', { class: 'w-ksti-r del', text: `${k} (tombstone)` }));
    cap.firstChild.textContent = v === null ? 'A null value is a tombstone: the stream records it, the table deletes the key.' : had ? `The stream now has two ${k} events; the table just overwrote ${k}.` : `New key: one event in the stream, one new row in the table.`;
    btn.textContent = i >= EV.length ? '↺ Again' : 'Next event ›';
  });
  root.append(el('div', { class: 'w-ksti-g' }, sCol, tCol), el('div', { class: 'w-controls', style: { marginTop: '10px' } }, btn), cap);
});
