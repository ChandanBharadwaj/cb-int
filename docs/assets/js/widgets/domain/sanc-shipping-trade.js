/* A voyage on a route line: choose facts, step through the lifecycle, see which checks fire where. */
IA.widget('sanc-shipping-trade', (root, ctx) => {
  const { el, svg } = ctx;
  if (!document.getElementById('w-sshp-style')) document.head.append(el('style', { id: 'w-sshp-style', html: `
.w-sshp-sel { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-bottom: 10px; }
.w-sshp-sel label { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; color: var(--text-3); min-width: 0; }
.w-sshp-sel select { width: 100%; min-width: 0; padding: 6px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 12.5px; }
.w-sshp-svg { max-width: 560px; margin: 0 auto; }
.w-sshp-svg .sea { stroke: var(--border); stroke-width: 3; fill: none; stroke-dasharray: 2 7; stroke-linecap: round; }
.w-sshp-svg .port { fill: var(--surface); stroke: var(--text-3); stroke-width: 2; }
.w-sshp-svg .port.off { opacity: .25; }
.w-sshp-svg text { fill: var(--text-3); font-size: 12px; text-anchor: middle; }
.w-sshp-svg .box { fill: var(--accent); transition: transform .5s; }
.w-sshp-svg .box.stop { fill: var(--err); }
.w-sshp-svg.nomo .box { transition: none; }
.w-sshp-st { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0 10px; }
.w-sshp-st span { font-size: 11.5px; padding: 2px 8px; border: 1px solid var(--border); border-radius: 99px; color: var(--text-3); }
.w-sshp-st span.done { color: var(--text); }
.w-sshp-st span.cur { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.w-sshp-ck { list-style: none; margin: 0 0 8px; padding: 0; font-size: 13px; }
.w-sshp-ck li { display: grid; grid-template-columns: 62px 1fr; gap: 8px; padding: 5px 0; border-top: 1px solid var(--border); }
.w-sshp-ck b { font-family: var(--mono); font-size: 11px; align-self: start; padding: 1px 0; text-align: center; border-radius: 5px; border: 1px solid currentColor; }
.w-sshp-ck .ok b { color: var(--ok); } .w-sshp-ck .flag b { color: var(--accent); } .w-sshp-ck .stop b { color: var(--err); }
` }));
  const O = {
    shipper: ['Shipper', ['Exporter books directly', 'Freight forwarder books']],
    cons: ['Consignee', ['Established importer', '“TO ORDER” (nobody named)', 'Name close to a listed party']],
    route: ['Route', ['Direct service', 'Via a hub in a third country', 'Via hub, destination changed at sea']],
    cargo: ['Cargo', ['Furniture, HS 9403.60', '“Spare parts”, no HS code', 'Machining centres, HS 8457.10']],
    vessel: ['Vessel', ['All vessels clean', 'Feeder on leg 2 is listed (by IMO)']]
  };
  const s = { shipper: 0, cons: 0, route: 1, cargo: 0, vessel: 0 };
  const ST = ['Booking', 'Shipping instructions', 'Gate-in', 'Loading', 'B/L issued', 'Transshipment', 'Discharge', 'Release'];
  const X = [40, 40, 40, 40, 100, 180, 320, 320];
  let i = 0;
  const sel = el('div', { class: 'w-sshp-sel' });
  Object.entries(O).forEach(([k, [label, opts]]) => {
    const se = el('select', {}, opts.map((o, j) => el('option', { value: j, text: o })));
    se.value = String(s[k]);
    se.addEventListener('change', () => { s[k] = +se.value; i = 0; draw(); });
    sel.append(el('label', {}, label, se));
  });
  const hub = svg('circle', { class: 'port', cx: 180, cy: 40, r: 8 });
  const hubT = svg('text', { x: 180, y: 70, text: 'Hub port' });
  const box = svg('rect', { class: 'box', x: -10, y: 8, width: 20, height: 12, rx: 3 });
  const pic = svg('svg', { class: 'w-sshp-svg' + (ctx.reduced ? ' nomo' : ''), viewBox: '0 0 360 78', role: 'img', 'aria-label': 'Route from load port over a hub to the discharge port' },
    svg('path', { class: 'sea', d: 'M40 40 C 90 20, 130 60, 180 40 S 270 20, 320 40' }),
    svg('circle', { class: 'port', cx: 40, cy: 40, r: 8 }), hub, svg('circle', { class: 'port', cx: 320, cy: 40, r: 8 }),
    svg('text', { x: 40, y: 70, text: 'Load port' }), hubT, svg('text', { x: 316, y: 70, text: 'Discharge port' }), box);
  const chips = el('div', { class: 'w-sshp-st' }, ST.map((n) => el('span', { text: n })));
  const list = el('ul', { class: 'w-sshp-ck' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  const next = el('button', { class: 'btn primary' }), reset = el('button', { class: 'btn', text: '↺ Restart' });
  root.append(el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: 'Set the facts, then press “Next stage”' }), sel, pic, chips, list,
    el('div', { class: 'w-controls' }, next, reset), cap));

  // checks(stage) -> [[type, result, text]]
  function checks(k) {
    const c = [], fwd = s.shipper === 1, hubbed = s.route > 0;
    if (k === 0) {
      c.push(['PARTY', fwd ? 'flag' : 'ok', fwd ? 'Booking party is the forwarder and is clean. The real shipper and consignee are not known yet.' : 'Booking party screened against denied-party lists: no hit.']);
      c.push(['PLACE', 'ok', 'Declared ports of load and discharge' + (hubbed ? ' and the planned hub' : '') + ' checked against embargo data: allowed.']);
      c.push(['GOODS', s.cargo === 2 ? 'flag' : 'ok', s.cargo === 2 ? 'Commodity “machine tools” is a dual-use indicator: ask for export classification and licence.' : 'Only a rough commodity is known at booking. Nothing to object to yet.']);
    } else if (k === 1) {
      c.push(['PARTY', ['ok', 'flag', 'stop'][s.cons], ['Shipper, consignee and notify party screened: no hit.', 'Consignee is “to order”: the receiver is unknown. Notify party screened; the holder of the bill must be screened at release.', 'Consignee scores above the threshold against a list entry. Alert created, booking on hold until an analyst decides.'][s.cons]]);
      c.push(['GOODS', ['ok', 'flag', 'flag'][s.cargo], ['HS 9403.60 (wooden furniture) to this destination: no restriction.', 'Description “spare parts” is too vague and the HS code is missing. Instructions are sent back to the shipper.', 'HS 8457.10 is on the high-risk list for diversion. Manual review of end user and licence before loading.'][s.cargo]]);
    } else if (k === 2) {
      c.push(['CUSTOMS', s.cargo === 1 ? 'flag' : 'ok', s.cargo === 1 ? 'Advance cargo filing would be incomplete without a six-digit HS code: risk of a “do not load” from customs.' : 'Advance cargo filing (US 24-hour rule, EU ICS2) sent with complete party and goods data.']);
    } else if (k === 3) {
      c.push(['VESSEL', 'ok', 'Leg 1 vessel checked by IMO number, plus owner, operator and flag: clean.']);
    } else if (k === 4) {
      c.push(['PARTY', s.cons === 1 ? 'flag' : 'ok', s.cons === 1 ? 'A negotiable bill is issued. It can be endorsed to a new holder while the cargo is at sea.' : 'Parties on the issued bill are the ones already screened; no change, no new check needed.']);
    } else if (k === 5) {
      if (!hubbed) c.push(['PLACE', 'ok', 'Direct service: no transshipment, no new vessel or country.']);
      else {
        c.push(['VESSEL', s.vessel ? 'stop' : 'ok', s.vessel ? 'The feeder for leg 2 was listed after the schedule was made. Its IMO number hits on re-screening: do not load, re-plan.' : 'Leg 2 vessel checked by IMO number: clean.']);
        c.push(['PLACE', s.route === 2 ? 'stop' : 'ok', s.route === 2 ? 'Amendment received: new port of discharge next to a sanctioned country and a new consignee. Change after loading is a diversion red flag: held at the hub for compliance review.' : 'Hub country and onward route re-checked: allowed.']);
      }
    } else if (k === 6) {
      c.push(['PLACE', 'ok', 'Actual port of discharge equals the screened one.']);
    } else {
      c.push(['PARTY', s.cons === 1 ? 'flag' : 'ok', s.cons === 1 ? 'The party presenting the original bill is screened now. This is the first time the real receiver is known.' : 'Final check of the consignee against the current list before the cargo leaves the carrier’s control: no hit.']);
    }
    return c;
  }
  function draw() {
    const direct = s.route === 0;
    hub.setAttribute('class', 'port' + (direct ? ' off' : '')); hubT.textContent = direct ? '(no hub)' : 'Hub port';
    const cs = checks(i), stop = cs.some((c) => c[1] === 'stop'), flags = cs.filter((c) => c[1] === 'flag').length;
    box.setAttribute('transform', `translate(${X[i]} 0)`); box.setAttribute('class', 'box' + (stop ? ' stop' : ''));
    [...chips.children].forEach((d, j) => { d.className = j === i ? 'cur' : j < i ? 'done' : ''; });
    list.innerHTML = '';
    cs.forEach(([t, r, txt]) => list.append(el('li', { class: r }, el('b', { text: r === 'stop' ? 'STOP' : t }), el('span', { text: txt }))));
    next.disabled = stop || i === ST.length - 1; next.textContent = stop ? 'Held' : i === ST.length - 1 ? 'Delivered' : 'Next stage ›';
    const t = cap.firstChild; cap.className = 'caption ' + (stop ? 'err' : flags ? 'warn' : 'ok');
    if (stop && i === 1) t.textContent = 'Stopped at shipping instructions. Cheap: the container has not entered the terminal, so nothing physical is stuck. This is why party data should be screened the moment it arrives.';
    else if (stop) t.textContent = 'Stopped at the hub. Expensive: a loaded container now sits in a foreign terminal, storage costs run, and returning or delivering it may need a licence. The facts that caused it did not exist at booking, so only re-screening on change could find them.';
    else if (i === ST.length - 1) t.textContent = 'Cargo released. Every stage ran the checks that its new data allowed, and the last party check ran against the list of today, not the list of booking day.';
    else t.textContent = `${ST[i]}: ${cs.length} check${cs.length > 1 ? 's' : ''}` + (flags ? `, ${flags} need${flags > 1 ? '' : 's'} follow-up (highlighted) but ${flags > 1 ? 'do' : 'does'} not stop the shipment by ${flags > 1 ? 'themselves' : 'itself'}.` : ', all clear. Each stage screens only what is new or changed.');
  }
  next.addEventListener('click', () => { if (i < ST.length - 1) { i++; draw(); } });
  reset.addEventListener('click', () => { i = 0; draw(); });
  draw();
});
