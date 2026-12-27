/* Beginner intro: which identifier points at which level: issuer, instrument or listing. */
IA.widget('am-reference-data-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-amri-style')) document.head.append(el('style', { id: 'w-amri-style', html: `
.w-amri-lv { border: 1px solid var(--border); border-radius: 10px; padding: 7px 10px; margin: 5px 0; background: var(--surface-2); font-size: 13px; }
.w-amri-lv:nth-child(2) { margin-left: 14px; } .w-amri-lv:nth-child(3) { margin-left: 28px; }
.w-amri-lv span { color: var(--text-3); font-size: 12px; }
.w-amri-lv.on { border-color: var(--accent); background: var(--accent-soft); }
.w-amri-d { font-size: 13px; margin-top: 8px; }
` }));
  const LV = [['Issuer', 'the company: Acme Corp'], ['Instrument', 'a security it issued: Acme ordinary shares, or its 5% 2032 bond'], ['Listing', 'where it trades: Acme shares on the New York exchange, in USD']];
  const ID = [
    ['LEI', 0, '20 characters. Identifies the legal entity. Use it to add up exposure to one issuer across all its shares and bonds.'],
    ['ISIN', 1, '12 characters, global. One per security, the same wherever it trades.'],
    ['CUSIP', 1, '9 characters, US and Canada. A US ISIN is “US” + the CUSIP + a check digit.'],
    ['SEDOL', 2, '7 characters, from the London Stock Exchange. Different listings of the same share can have different SEDOLs.'],
    ['Ticker', 2, 'Short exchange symbol. Only unique on one exchange at one time; it can change or be reused.'],
    ['FIGI', 2, '12 characters, open standard. Exists at exchange level, with composite and share-class levels above it.']
  ];
  let cur = 1;
  const lv = el('div'), seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Identifier' }), d = el('div', { class: 'w-amri-d', 'aria-live': 'polite' });
  const lvEls = LV.map(([n, t]) => { const x = el('div', { class: 'w-amri-lv' }, el('b', { text: n }), ' ', el('span', { text: t })); lv.append(x); return x; });
  const bs = ID.map(([n], i) => { const b = el('button', { text: n }); b.addEventListener('click', () => { cur = i; draw(); }); seg.append(b); return b; });
  function draw() {
    bs.forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); });
    lvEls.forEach((x, i) => x.classList.toggle('on', i === ID[cur][1]));
    d.innerHTML = `<b>${ID[cur][0]}</b> identifies the <b>${LV[ID[cur][1]][0].toLowerCase()}</b>. ${ID[cur][2]}`;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick an identifier to see which level it points at.' }), seg, lv, d); draw();
});
