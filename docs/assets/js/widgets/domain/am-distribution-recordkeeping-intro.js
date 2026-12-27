/* Beginner intro: what the fund's transfer agent sees with fully disclosed accounts vs one omnibus account. */
IA.widget('am-distribution-recordkeeping-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amdi-style')) document.head.append(el('style', { id: 'w-amdi-style', html: `
.w-amdi-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 10px; }
.w-amdi-c { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); }
.w-amdi-c h5 { margin: 0 0 6px; font-size: 12.5px; }
.w-amdi-a { display: flex; justify-content: space-between; gap: 6px; font-family: var(--mono); font-size: 12px; padding: 3px 6px; margin: 3px 0; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }
.w-amdi-a.hid { opacity: .3; border-style: dashed; }
.w-amdi-a.omni { border-color: var(--accent); color: var(--accent); font-weight: 600; }
` }));
  const INV = [['Ana', 400], ['Ben', 150], ['Chen', 1200], ['Dee', 250]];
  let omni = true;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Account structure' });
  const b1 = el('button', { text: 'Omnibus' }), b2 = el('button', { text: 'Fully disclosed' });
  b1.addEventListener('click', () => { omni = true; draw(); }); b2.addEventListener('click', () => { omni = false; draw(); });
  seg.append(b1, b2);
  const ta = el('div', { class: 'w-amdi-c' }), im = el('div', { class: 'w-amdi-c' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  function draw() {
    b1.classList.toggle('on', omni); b2.classList.toggle('on', !omni);
    b1.setAttribute('aria-pressed', String(omni)); b2.setAttribute('aria-pressed', String(!omni));
    const row = (n, q, c) => el('div', { class: 'w-amdi-a ' + (c || '') }, el('span', { text: n }), el('span', { text: q.toLocaleString('en-US') }));
    ta.innerHTML = ''; im.innerHTML = '';
    ta.append(el('h5', { text: 'Transfer agent’s register' }), ...(omni ? [row('OMNIBUS', 2000, 'omni')] : INV.map(([n, q]) => row(n, q))));
    im.append(el('h5', { text: 'Broker’s own records' }), ...INV.map(([n, q]) => row(n, q, omni ? '' : 'hid')));
    cap.firstChild.textContent = omni
      ? 'Omnibus: the fund sees one account holding 2,000 shares and one net trade a day. Who the four investors are is known only to the broker, whose records must add up to exactly 2,000.'
      : 'Fully disclosed: each investor has an account on the fund’s register. The fund knows them, sends their statements and tax forms, and sees every trade.';
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Switch between the two ways a broker can hold fund shares for its customers.' }), seg, el('div', { class: 'w-amdi-g' }, ta, im), cap); draw();
});
