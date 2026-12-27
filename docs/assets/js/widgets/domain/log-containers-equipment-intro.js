/* Beginner intro: decode a container number (owner, category, serial, check digit) and a size/type code. */
IA.widget('log-containers-equipment-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-lcei-style')) document.head.append(el('style', { id: 'w-lcei-style', html: `
.w-lcei-in { font-family: var(--mono); font-size: 17px; padding: 8px 10px; width: 100%; max-width: 210px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface); color: var(--text); text-transform: uppercase; }
.w-lcei-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin: 10px 0; }
.w-lcei-g div { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); padding: 7px 9px; font-size: 12px; color: var(--text-3); }
.w-lcei-g b { display: block; font-family: var(--mono); font-size: 17px; color: var(--accent); }
.w-lcei-g div.bad { border-color: var(--err); } .w-lcei-g div.bad b { color: var(--err); }
.w-lcei-s { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 3px; margin: 8px 0; font-family: var(--mono); font-size: 11px; text-align: center; }
.w-lcei-s div { border: 1px solid var(--border); border-radius: 6px; padding: 3px 0; background: var(--surface); color: var(--text-3); }
.w-lcei-s b { display: block; color: var(--text); font-size: 13px; }
` }));
  const val = (c) => { if (c >= '0' && c <= '9') return +c; let v = 10; for (let x = 65; x < c.charCodeAt(0); x++) { v++; if (v % 11 === 0) v++; } return v; };
  const LEN = { 2: '20 ft', 4: '40 ft', L: '45 ft' }, HT = { 2: '8 ft 6 in', 5: '9 ft 6 in (high cube)' };
  const TY = { G1: 'general purpose (dry)', R1: 'refrigerated', U1: 'open top', P3: 'flat rack, folding ends', T1: 'tank' };
  const CAT = { U: 'freight container', J: 'detachable equipment', Z: 'trailer or chassis' };
  const inp = el('input', { class: 'w-lcei-in', value: 'DEMU1000160', maxlength: '13', 'aria-label': 'Container number', spellcheck: 'false', autocomplete: 'off' });
  const type = el('select', { class: 'btn', 'aria-label': 'Size and type code' });
  ['22G1', '42G1', '45G1', 'L5G1', '45R1', '42U1', '42P3', '22T1'].forEach((t) => type.append(el('option', { value: t, text: t })));
  type.value = '45R1';
  const parts = el('div', { class: 'w-lcei-g' }), sums = el('div', { class: 'w-lcei-s' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const quick = el('div', { class: 'w-controls', style: { margin: '10px 0' } });
  [['Correct', 'DEMU1000160'], ['Swap two digits', 'DEMU1001060'], ['One digit wrong, still passes', 'DEMU1000140']].forEach(([l, v]) => quick.append(el('button', { class: 'btn', text: l, onclick: () => { inp.value = v; draw(); } })));
  const box = (v, l, bad) => el('div', { class: bad ? 'bad' : '' }, el('b', { text: v }), l);
  function draw() {
    const s = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''), t = type.value;
    parts.innerHTML = ''; sums.innerHTML = '';
    const kind = [box(t[0], 'length: ' + LEN[t[0]]), box(t[1], 'height: ' + HT[t[1]]), box(t.slice(2), TY[t.slice(2)])];
    if (!/^[A-Z]{3}[UJZ][0-9]{7}$/.test(s)) {
      parts.append(box(s || '?', 'number', true), ...kind);
      cap.className = 'caption warn';
      cap.firstChild.textContent = 'A container number is 3 letters, then U, J or Z, then 6 digits and a check digit: 11 characters in all.';
      return;
    }
    let sum = 0;
    [...s.slice(0, 10)].forEach((c, i) => { const p = val(c) * 2 ** i; sum += p; sums.append(el('div', { title: `${val(c)} × ${2 ** i} = ${p}` }, el('b', { text: c }), String(val(c)))); });
    const r = sum % 11, want = r % 10, ok = want === +s[10];
    parts.append(box(s.slice(0, 3), 'owner code'), box(s[3], CAT[s[3]]), box(s.slice(4, 10), 'serial number'), box(s[10], ok ? 'check digit: fits' : 'check digit: should be ' + want, !ok), ...kind);
    cap.className = 'caption ' + (ok ? (r === 10 ? 'warn' : 'ok') : 'err');
    cap.firstChild.textContent = `Weights 1, 2, 4 … 512 give a sum of ${sum}. Divided by 11 it leaves ${r}` + (r === 10 ? ', which is written as 0.' : '.') +
      (ok ? (r === 10 ? ' The number passes, but 0 is also the digit for remainder 0. This is the gap that lets some typing errors through.' : ' The number is well-formed. That does not prove that this box exists or is where the message says.') : ` The last digit should be ${want}, so the number is rejected at the gate instead of creating a wrong record.`) +
      ` The code ${t} on the door says: ${LEN[t[0]]}, ${HT[t[1]]}, ${TY[t.slice(2)]}.`;
  }
  inp.addEventListener('input', draw); type.addEventListener('change', draw);
  root.append(el('div', { class: 'tiny', style: { marginBottom: '8px' }, text: 'Type a container number or press a button, and choose a size and type code. The numbers under the letters are their values. DEMU is a made-up prefix.' }),
    el('div', { class: 'w-controls' }, inp, el('label', {}, 'Code on the door ', type)), quick, sums, parts, cap);
  draw();
});
