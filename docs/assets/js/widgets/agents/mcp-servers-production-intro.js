/* Beginner intro: the same request with the tenant from the argument, or from the token. */
IA.widget('mcp-servers-production-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-mcpsi-style')) document.head.append(el('style', { id: 'w-mcpsi-style', html: `
.w-mcpsi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 10px; margin: 10px 0; }
.w-mcpsi-c { border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: var(--surface-2); min-width: 0; }
.w-mcpsi-c h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-mcpsi-c pre { margin: 0; font-family: var(--mono); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text); }
.w-mcpsi-c.bad { border-color: var(--err); } .w-mcpsi-c.good { border-color: var(--ok); }
` }));
  const ROWS = [['bank-a', 'PC-1042', 'Nordwind GmbH'], ['bank-a', 'PC-1043', 'Alma Foods'], ['bank-b', 'PC-9001', 'Other Bank Client']];
  let asked = 'bank-a', trust = true;
  const seg = (items, get, set, label) => { const b = el('div', { class: 'seg', role: 'group', 'aria-label': label }, items.map(([t, v]) => el('button', { text: t, class: get() === v ? 'on' : '', 'aria-pressed': String(get() === v), onclick: () => { set(v); [...b.children].forEach((c, i) => { c.classList.toggle('on', items[i][1] === v); c.setAttribute('aria-pressed', String(items[i][1] === v)); }); draw(); } }))); return b; };
  const call = el('pre'), tok = el('pre', { text: 'user:   Ann\ntenant: bank-a\naud:    payments server' }), out = el('pre');
  const outBox = el('div', { class: 'w-mcpsi-c' }, el('h5', { text: 'What Ann’s agent gets' }), out);
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    const tenant = trust ? asked : 'bank-a', rows = ROWS.filter((r) => r[0] === tenant), leak = tenant !== 'bank-a';
    call.textContent = trust ? `find_held_payments(\n  tenant="${asked}")` : 'find_held_payments()' + (asked === 'bank-b' ? '\n\n(there is no tenant argument to fill in)' : '');
    out.textContent = rows.map((r) => r.join('  ')).join('\n');
    outBox.className = 'w-mcpsi-c ' + (leak ? 'bad' : 'good');
    cap.className = 'caption ' + (leak ? 'err' : 'ok');
    cap.firstChild.textContent = leak ? 'The model copied “bank-b” from an email into the call, and the server believed it. Ann sees another bank’s customer.'
      : trust ? 'This looks fine, because today the model wrote the right tenant. Now let the email mention bank-b.'
        : 'The tenant comes from the verified token. Whatever the email says, Ann sees only bank-a.';
  }
  root.append(el('div', { class: 'tiny', text: 'An email in the conversation mentions a tenant. Who decides whose data is read?' }),
    el('div', { class: 'w-controls', style: { flexWrap: 'wrap' } }, seg([['Email says bank-a', 'bank-a'], ['Email says bank-b', 'bank-b']], () => asked, (v) => { asked = v; }, 'Email text'), seg([['Trust the argument', true], ['Use the token', false]], () => trust, (v) => { trust = v; }, 'Source of the tenant')),
    el('div', { class: 'w-mcpsi-g' }, el('div', { class: 'w-mcpsi-c' }, el('h5', { text: 'Token (signed)' }), tok), el('div', { class: 'w-mcpsi-c' }, el('h5', { text: 'Call (written by the model)' }), call), outBox), cap);
  draw();
});
