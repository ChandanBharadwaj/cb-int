/* Schema evolution checker: Avro change x compatibility mode -> accepted/rejected + deploy order. */
IA.widget('schema-registry-evolution', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-sre-style')) document.head.append(el('style', { id: 'w-sre-style', html: `
.w-sre-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.w-sre-list { display: flex; flex-direction: column; gap: 5px; }
.w-sre-list button { text-align: left; border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 8px; padding: 6px 9px; font-size: 12.5px; cursor: pointer; }
.w-sre-list button.on { border-color: var(--accent); background: var(--accent-soft); }
.w-sre-diff { font-family: var(--mono); font-size: 12px; white-space: pre-wrap; background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px; margin-bottom: 8px; }
.w-sre-row { display: flex; justify-content: space-between; gap: 8px; padding: 5px 0; border-bottom: 1px dashed var(--border); font-size: 13px; }
.w-sre-row b.y { color: var(--ok); } .w-sre-row b.n { color: var(--err); }
.w-sre-v { margin-top: 10px; padding: 8px 10px; border-radius: 10px; border: 1.5px solid var(--border); font-size: 14px; }
.w-sre-v.y { border-color: var(--ok); } .w-sre-v.n { border-color: var(--err); }
.w-sre-v small { display: block; color: var(--text-3); font-size: 12px; margin-top: 4px; }
` }));
  const CH = [
    ['Add field with default', '+ {"name":"currency","type":"string","default":"EUR"}', true, true, 'Old readers ignore it; new readers fill the default for old data.'],
    ['Add field without default', '+ {"name":"currency","type":"string"}', false, true, 'New readers have nothing to put in currency for old records.'],
    ['Remove field that has a default', '- {"name":"coupon","type":["null","string"],"default":null}', true, true, 'Old readers fill the default when it is missing.'],
    ['Remove field without default', '- {"name":"qty","type":"int"}', true, false, 'Old readers require qty and have no default.'],
    ['Change int → long', '  {"name":"qty","type":"int"} → "long"', true, false, 'Avro promotes int to long when reading, but an int reader cannot read a long.'],
    ['Change long → int', '  {"name":"qty","type":"long"} → "int"', false, true, 'New int reader cannot read old longs; old long reader promotes new ints.'],
    ['Rename field (no alias)', '  "qty" → "quantity"', false, false, 'Avro matches by name: removed qty (no default) + added quantity (no default).'],
    ['Rename with alias on reader', '  {"name":"quantity","aliases":["qty"],…}', true, false, 'The new reader maps old qty via the alias; old readers still need qty.'],
    ['Add enum symbol', '  "symbols": ["NEW","PAID"] + "REFUNDED"', true, false, 'Old readers fail on an unknown symbol unless the enum has a default (Avro 1.9+).'],
    ['Change string → int', '  {"name":"zip","type":"string"} → "int"', false, false, 'No promotion between string and int.']
  ];
  const MODES = ['BACKWARD', 'BACKWARD_TRANSITIVE', 'FORWARD', 'FORWARD_TRANSITIVE', 'FULL', 'FULL_TRANSITIVE', 'NONE'];
  let ci = 0, mode = 'BACKWARD';
  const list = el('div', { class: 'w-sre-list', role: 'radiogroup', 'aria-label': 'Schema change' });
  const btns = CH.map((c, i) => { const b = el('button', { text: c[0], class: i === ci ? 'on' : '' }); b.addEventListener('click', () => { ci = i; btns.forEach((x, j) => x.classList.toggle('on', j === i)); render(); }); list.append(b); return b; });
  const sel = el('select', { 'aria-label': 'Compatibility mode', class: 'btn' }, MODES.map((m) => el('option', { value: m, text: m })));
  sel.addEventListener('change', () => { mode = sel.value; render(); });
  const out = el('div', { 'aria-live': 'polite' });
  root.append(el('div', { class: 'w-controls' }, el('span', { class: 'tiny', text: 'subject orders-value, mode' }), sel),
    el('div', { class: 'w-stage w-sre-g' }, list, out));
  function render() {
    const [name, diff, B, F, why] = CH[ci];
    const base = mode.replace('_TRANSITIVE', '');
    const need = base === 'BACKWARD' ? [B] : base === 'FORWARD' ? [F] : base === 'FULL' ? [B, F] : [];
    const ok = need.every(Boolean);
    const order = B && F ? 'Any order: producers and consumers independently.' : B ? '<b>Consumers first</b>, then producers.' : F ? '<b>Producers first</b>, then consumers.' : 'No safe order: create a new topic/subject and migrate.';
    const yn = (v) => el('b', { class: v ? 'y' : 'n', text: v ? 'yes' : 'no' });
    out.innerHTML = '';
    out.append(el('div', { class: 'w-sre-diff', text: diff }),
      el('div', { class: 'w-sre-row' }, el('span', { text: 'Backward: new reader reads old data' }), yn(B)),
      el('div', { class: 'w-sre-row' }, el('span', { text: 'Forward: old reader reads new data' }), yn(F)),
      el('div', { class: 'tiny', style: { marginTop: '6px' }, text: why }),
      el('div', { class: 'w-sre-v ' + (ok ? 'y' : 'n') }, el('div', { html: ok ? `✔ Registry <b>accepts</b> under ${mode}` + (mode === 'NONE' ? ' (no checks at all!)' : '') : `✘ Registry <b>rejects</b> (HTTP 409) under ${mode}` }),
        el('small', { html: 'Safe deploy order: ' + order + (mode.endsWith('TRANSITIVE') ? ' Checked against <b>every</b> earlier version, not just the latest.' : mode !== 'NONE' ? ' Checked against the latest version only.' : (!(B && F) ? ' Some clients will break.' : '')) })));
  }
  render();
});
