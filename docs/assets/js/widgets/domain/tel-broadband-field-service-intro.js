/* Beginner intro: one typed address -> location -> what can be sold there. */
IA.widget('tel-broadband-field-service-intro', (root, ctx) => {
  const { el } = ctx;
  if (!document.getElementById('w-tbfi-style')) document.head.append(el('style', { id: 'w-tbfi-style', html: `
.w-tbfi-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; padding: 6px 2px; border-bottom: 1px solid var(--border); font-size: 13px; }
.w-tbfi-row span:first-child { color: var(--text-2); }
.w-tbfi-row b { font-family: var(--mono); font-size: 12.5px; text-align: right; }
.w-tbfi-row.y b { color: var(--ok); } .w-tbfi-row.n b { color: var(--err); } .w-tbfi-row.w b { color: var(--accent); }
.w-tbfi-box { margin-top: 10px; }
` }));
  const A = [
    ['12 Main Street #4B', [['Normalised', '12 MAIN ST APT 4B'], ['Coordinates', 'rooftop']], [['Fibre', 'yes, port free', 'y'], ['Fixed wireless', 'yes, 12 places left', 'y'], ['Visit needed', 'yes, new drop and ONT', 'w']], 'One flat in one building. Fibre is offered first and a port is held for the order. The drop to this flat has not been built, so a technician must come.'],
    ['4b 12 main st', [['Normalised', '12 MAIN ST APT 4B'], ['Coordinates', 'rooftop']], [['Same home as before?', 'yes', 'y'], ['Port', 'already held', 'w']], 'Different typing, same home. Because the key is the location and not the text, the system finds the first order instead of holding a second port.'],
    ['12 Main Street', [['Normalised', '12 MAIN ST'], ['Coordinates', 'rooftop']], [['Units at this address', '24', 'w'], ['Answer', 'ask for the flat', 'n']], 'This is a building with 24 homes. Guessing a unit sends the technician to a stranger’s door. The right answer is a question.'],
    ['Plot 7, Mill Lane', [['Normalised', 'no match'], ['Coordinates', 'postcode centre']], [['Fibre', 'planned, not ready', 'n'], ['Fixed wireless', 'sector full: waitlist', 'w']], 'A new building that no reference list knows. The coordinates are only the middle of the postcode, too rough for an automatic yes. Offer a map pin and a place on the waitlist.']
  ];
  let k = 0;
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Typed address' }), box = el('div', { class: 'w-tbfi-box' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  A.forEach(([label], i) => {
    const b = el('button', { text: label, class: i === k ? 'on' : '', 'aria-pressed': String(i === k) });
    b.addEventListener('click', () => { k = i; [...seg.children].forEach((x, j) => { x.classList.toggle('on', j === i); x.setAttribute('aria-pressed', String(j === i)); }); draw(); });
    seg.append(b);
  });
  function draw() {
    const [, place, res, text] = A[k];
    box.innerHTML = '';
    place.forEach(([a, b]) => box.append(el('div', { class: 'w-tbfi-row' }, el('span', { text: a }), el('b', { text: b }))));
    res.forEach(([a, b, c]) => box.append(el('div', { class: 'w-tbfi-row ' + c }, el('span', { text: a }), el('b', { text: b }))));
    cap.firstChild.textContent = text;
  }
  root.append(el('div', { class: 'tiny', style: { marginBottom: '6px' }, text: 'Pick what the customer typed and see what the system must work out.' }), seg, box, cap); draw();
});
