/* Key -> partition with Kafka's real murmur2; change partition count and see keys move. */
(function () {
  function murmur2(str) {
    const d = new TextEncoder().encode(str), len = d.length, m = 0x5bd1e995;
    let h = (0x9747b28c ^ len) | 0;
    const n4 = len >> 2;
    for (let i = 0; i < n4; i++) {
      const j = i * 4;
      let k = (d[j] | (d[j + 1] << 8) | (d[j + 2] << 16) | (d[j + 3] << 24)) | 0;
      k = Math.imul(k, m); k ^= k >>> 24; k = Math.imul(k, m);
      h = Math.imul(h, m); h ^= k;
    }
    const t = len & ~3;
    switch (len % 4) {
      case 3: h ^= d[t + 2] << 16; // fallthrough
      case 2: h ^= d[t + 1] << 8; // fallthrough
      case 1: h ^= d[t]; h = Math.imul(h, m);
    }
    h ^= h >>> 13; h = Math.imul(h, m); h ^= h >>> 15;
    return h;
  }
  const part = (key, n) => (murmur2(key) & 0x7fffffff) % n;

  IA.widget('topics-partitions-offsets', (root, ctx) => {
    const { el } = ctx;
    if (!document.getElementById('w-tpo-style')) document.head.append(el('style', { id: 'w-tpo-style', html: `
.w-tpo-p { display: grid; grid-template-columns: 34px 1fr 40px; gap: 6px; align-items: center; margin: 4px 0; }
.w-tpo-p b { font: 600 12px var(--mono); }
.w-tpo-keys { display: flex; flex-wrap: wrap; gap: 3px; min-height: 24px; border: 1px solid var(--border); border-radius: 8px; padding: 3px; background: var(--surface-2); }
.w-tpo-k { font: 10.5px var(--mono); border: 1px solid var(--border); border-radius: 5px; padding: 1px 5px; background: var(--surface); }
.w-tpo-k.moved { border-color: var(--err); color: var(--err); }
.w-tpo-k.hot { border-color: var(--accent); background: var(--accent-soft); }
.w-tpo-n { font: 11px var(--mono); color: var(--text-3); text-align: right; }
.w-tpo input { font: 12px var(--mono); padding: 4px 6px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--text); width: 120px; }
` }));
    const KEYS = ['user-1', 'user-2', 'user-3', 'user-4', 'user-5', 'user-6', 'user-7', 'user-8', 'user-9', 'user-10', 'user-11', 'user-12', 'order-42', 'order-43', 'order-44', 'acme', 'globex', 'initech', 'DE', 'FR'];
    let n = 6, prev = null, keys = KEYS.slice(), hot = null;
    const seg = el('div', { class: 'seg' });
    const btns = [3, 6, 8, 12].map((c) => { const b = el('button', { text: c + ' partitions' }); b.addEventListener('click', () => { prev = n; n = c; btns.forEach((x) => x.classList.toggle('on', x === b)); draw(); }); return b; });
    btns[1].classList.add('on'); seg.append(...btns);
    const inp = el('input', { placeholder: 'type a key', 'aria-label': 'key' });
    const bAdd = el('button', { class: 'btn', text: 'Send' });
    const list = el('div');
    const cap = el('div', { class: 'caption' }, el('div', { class: 't' }));
    root.append(el('div', { class: 'w-tpo' }, el('div', { class: 'w-controls' }, seg), el('div', { class: 'w-controls' }, inp, bAdd), list, cap));
    bAdd.addEventListener('click', () => { const k = inp.value.trim(); if (!k) return; if (!keys.includes(k)) keys.push(k); hot = k; prev = null; draw(); inp.value = ''; });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') bAdd.click(); });
    function draw() {
      list.innerHTML = ''; let moved = 0;
      const rows = Array.from({ length: n }, () => []);
      keys.forEach((k) => { const p = part(k, n); const mv = prev != null && part(k, prev) !== p; if (mv) moved++; rows[p].push(el('span', { class: 'w-tpo-k' + (mv ? ' moved' : '') + (k === hot ? ' hot' : ''), text: k })); });
      rows.forEach((r, i) => list.append(el('div', { class: 'w-tpo-p' }, el('b', { text: 'P' + i }), el('div', { class: 'w-tpo-keys' }, ...r), el('span', { class: 'w-tpo-n', text: r.length + '' }))));
      cap.firstChild.innerHTML = hot && prev == null
        ? `<code>${ctx.esc(hot)}</code> → toPositive(murmur2(bytes)) % ${n} = <b>P${part(hot, n)}</b>. Same key, same partition, every time.`
        : prev != null && prev !== n
          ? `${prev} → ${n} partitions: <b style="color:var(--err)">${moved} of ${keys.length}</b> keys now land on a different partition. Old events for those keys stay where they were, so per-key ordering breaks across the change.`
          : 'Each key is hashed with murmur2 (the same function as the Java client) and taken modulo the partition count. Uneven counts are normal with few keys.';
      prev = null;
    }
    draw();
  });

  IA.widget('topics-partitions-offsets-intro', (root, ctx) => {
    const { el, sleep, reduced } = ctx;
    if (!document.getElementById('w-tpoi-style')) document.head.append(el('style', { id: 'w-tpoi-style', html: `
.w-tpoi-row { display: flex; gap: 6px; align-items: center; margin: 5px 0; font: 12px var(--mono); }
.w-tpoi-row > b { width: 28px; }
.w-tpoi-c { border: 1px solid var(--border); border-radius: 5px; padding: 2px 6px; background: var(--surface); }
.w-tpoi-c.in { border-color: var(--ok); animation: capin .3s ease both; }
` }));
    const rows = [0, 1, 2].map(() => el('div', { class: 'w-tpoi-row' }));
    rows.forEach((r, i) => r.append(el('b', { text: 'P' + i })));
    const cap = el('div', { class: 'caption' }, el('div', { class: 't', text: 'A topic with 3 partitions. Each event has a key.' }));
    const btn = el('button', { class: 'btn primary', text: '▶ Send events' });
    root.append(el('div', { class: 'w-controls' }, btn), ...rows, cap);
    const EV = [['alice', 'login'], ['bob', 'login'], ['alice', 'cart'], ['carol', 'login'], ['bob', 'pay'], ['alice', 'pay']];
    let gen = 0;
    btn.addEventListener('click', async () => {
      const g = ++gen; rows.forEach((r) => { while (r.children.length > 1) r.lastChild.remove(); });
      for (const [k, v] of EV) {
        const p = part(k, 3), off = rows[p].children.length - 1;
        rows[p].append(el('span', { class: 'w-tpoi-c in', text: `${off}:${k}/${v}` }));
        cap.firstChild.textContent = `key “${k}” → partition ${p}, offset ${off}`;
        await sleep(reduced ? 0 : 800); if (g !== gen) return;
      }
      cap.firstChild.textContent = 'All of alice’s events are in one partition, in order. Offsets count per partition, not per topic.';
    });
  });
})();
