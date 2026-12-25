/* Widgets for pages/37-ride-matching.html
   p37-classes   the class diagram of the design (k.classDiagram); tap a class for its job and its partners
   p37-grid      the location index on a map (custom SVG): tap a driver, tap a cell to move it, search ring by
                 ring around the pickup until enough candidates are found (plus one ring), let time pass so
                 silent drivers go stale and are skipped
   p37-flows     three flows as sequence diagrams: a ride from quote to fare, an offer that times out with a
                 late accept, no driver found
   p37-states    the trip state machine with an actor picker and a clock (k.stateMachine + k.stateButtons):
                 illegal events are refused; a cancel's fee depends on the status and the minutes since assignment
   p37-surge     surge pricing from demand and supply (custom SVG chart + a fare receipt built by decorators)
   p37-race      two races and their fixes as a step-by-step timeline (custom HTML): two requests take one
                 driver (check-then-set vs compare-and-set), an accept after the offer moved on (no offer id vs
                 offer id)
   p37-ext       the class diagram with "what changes?" for five extensions */

(function () {
  if (document.getElementById('p37-style')) return;
  var st = document.createElement('style');
  st.id = 'p37-style';
  st.textContent =
    '.p37-map{display:block;width:100%;max-width:560px;margin:0 auto;touch-action:manipulation;cursor:pointer}' +
    '.p37-map .p37-cell{fill:var(--bg-card);stroke:var(--border);stroke-width:1}' +
    '.p37-map .p37-cell.s-frontier{fill:color-mix(in srgb,var(--v-frontier) 18%,var(--bg-card))}' +
    '.p37-map .p37-cell.s-active{fill:color-mix(in srgb,var(--v-active) 26%,var(--bg-card))}' +
    '.p37-map .p37-cell.s-dim{fill:color-mix(in srgb,var(--text-soft) 10%,var(--bg-card))}' +
    '.p37-map .p37-lbl{font:600 13px var(--mono);fill:var(--text)}' +
    '.p37-map .p37-sub{font:500 13px var(--mono);fill:var(--text-soft)}' +
    '.p37-map .p37-pin{fill:var(--accent);stroke:var(--bg-card);stroke-width:2}' +
    '.p37-map .p37-car{fill:var(--bg-card);stroke:var(--text-soft);stroke-width:2.5}' +
    '.p37-map .p37-car.s-compare{fill:color-mix(in srgb,var(--v-compare) 35%,var(--bg-card));stroke:var(--v-compare)}' +
    '.p37-map .p37-car.s-done{fill:var(--v-done);stroke:var(--v-done)}' +
    '.p37-map .p37-car.s-dim{opacity:.4;stroke-dasharray:3 3}' +
    '.p37-map .p37-sel{fill:none;stroke:var(--accent);stroke-width:3}' +
    '.p37-map .p37-ctext{font:700 13px var(--mono);fill:var(--text);pointer-events:none}' +
    '.p37-map .p37-link{stroke:var(--v-done);stroke-width:2.5;stroke-dasharray:6 5;fill:none}' +
    '.p37-map .p37-ringline{fill:none;stroke:var(--v-active);stroke-width:2}' +
    '.p37-rank{list-style:none;margin:6px 0 0;padding:0;font-size:13.5px}' +
    '.p37-rank li{display:flex;gap:8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0}' +
    '.p37-rank li b{min-width:2.2em}' +
    '.p37-rank li span{font:500 12.5px var(--mono);color:var(--text-soft)}' +
    '.p37-rank li em{margin-left:auto;font-style:normal;font:600 12px var(--mono);white-space:nowrap}' +
    '.p37-rank li.s-done{border-left-color:var(--v-done);background:color-mix(in srgb,var(--v-done) 10%,var(--bg-card))}' +
    '.p37-rank li.s-compare{border-left-color:var(--v-compare)}' +
    '.p37-chart{display:block;width:100%;max-width:560px;margin:0 auto}' +
    '.p37-chart .p37-axis{stroke:var(--text-soft);stroke-width:1.2}' +
    '.p37-chart .p37-gridl{stroke:var(--border);stroke-width:1}' +
    '.p37-chart .p37-tick{font:500 13px var(--mono);fill:var(--text-soft)}' +
    '.p37-chart .p37-curve{fill:none;stroke:var(--v-active);stroke-width:3}' +
    '.p37-chart .p37-uncapped{fill:none;stroke:var(--text-soft);stroke-width:2;stroke-dasharray:5 5}' +
    '.p37-chart .p37-dot{fill:var(--v-done);stroke:var(--bg-card);stroke-width:2}' +
    '.p37-chart .p37-lbl{font:600 13px var(--mono);fill:var(--text)}' +
    '.p37-receipt{list-style:none;margin:6px 0 0;padding:0;font:500 13px var(--mono)}' +
    '.p37-receipt li{display:flex;gap:8px;border-bottom:1px dashed var(--border);padding:3px 4px}' +
    '.p37-receipt li em{margin-left:auto;font-style:normal;font-weight:700;white-space:nowrap}' +
    '.p37-receipt li.s-bad em{color:var(--v-bad)}' +
    '.p37-receipt li.p37-total{border-bottom:none;font-weight:700}' +
    '.p37-race{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:8px}' +
    '@media (max-width:520px){.p37-race{grid-template-columns:1fr}}' +
    '.p37-box{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:6px 8px;font-size:13.5px;min-width:0}' +
    '.p37-h{font:700 11.5px var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--text-soft);margin:2px 2px 4px}' +
    '.p37-state{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}' +
    '.p37-state span{font:600 12.5px var(--mono);border:2px solid var(--border);border-radius:8px;padding:2px 8px}' +
    '.p37-state span.s-active{border-color:var(--v-active)}' +
    '.p37-state span.s-bad{border-color:var(--v-bad);color:var(--v-bad)}' +
    '.p37-state span.s-done{border-color:var(--v-done)}' +
    '.p37-steps{list-style:none;margin:0;padding:0}' +
    '.p37-steps li{display:flex;gap:8px;align-items:baseline;border-left:4px solid var(--border);border-radius:4px;padding:3px 8px;margin:3px 0;font-size:13px}' +
    '.p37-steps li b{font:700 11.5px var(--mono);min-width:3.6em;color:var(--text-soft)}' +
    '.p37-steps li.s-active{border-left-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 10%,var(--bg-card))}' +
    '.p37-steps li.s-bad{border-left-color:var(--v-bad)}' +
    '.p37-steps li.s-done{border-left-color:var(--v-done)}' +
    '.p37-steps li.p37-future{opacity:.35}';
  document.head.appendChild(st);
})();

function p37Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p37Cls(pos, id, name, kind, fields, methods) {
  var p = pos[id];
  return { id: id, name: name, kind: kind, fields: fields || [], methods: methods || [], x: p[0], y: p[1] };
}
function p37Rs(paise) { return '₹' + Math.floor(paise / 100) + '.' + String(paise % 100).padStart(2, '0'); }
/* the EXAMPLE surge rule, the same as surgeX10 in the code: tenths, 1.0 while supply covers demand, capped at 2.5 */
function p37Surge(demand, supply) {
  if (demand <= supply) return 10;
  if (supply === 0) return 25;
  return Math.min(25, 10 + Math.floor((5 * (demand - supply) + Math.floor(supply / 2)) / supply));
}

/* ================= class diagram ================= */
var P37_ROLE = {
  Service: ['RideService', 'The front door. <code>quote</code> prices a ride and locks the surge; <code>request</code> books a quote and starts the search; <code>offerNext</code> asks the index for nearby drivers, ranks them with the <b>MatchStrategy</b>, and claims one; <code>respond</code>, <code>arrive</code>, <code>start</code>, <code>complete</code> and <code>cancel</code> move a trip; <code>tick</code> runs the timers.', ['Strategy', 'Fare', 'Index', 'Trip']],
  Strategy: ['MatchStrategy', 'An <b>interface</b> (a strategy): ranks candidate drivers for one pickup. <b>Nearest</b> sorts by straight-line distance; <b>FastestEta</b> sorts by estimated time to reach the rider. The filters (vehicle type, rating, fresh location, not asked before) run before it.', ['Service']],
  Fare: ['FarePolicy', 'An <b>interface</b>: <code>price(tripFacts)</code> returns a fare and its receipt lines. <b>MeterFare</b> is base + per km + per minute, times the vehicle-type multiplier. Decorators wrap it.', ['Service', 'Surge']],
  Surge: ['Surge (and Promo, Tolls)', '<b>Decorators</b>: each implements FarePolicy and wraps another FarePolicy, changing its result. Surge multiplies, Promo takes a capped discount off, Tolls adds a fixed amount last so surge never multiplies a toll.', ['Fare']],
  Index: ['GridIndex', 'The location index: a map from grid cell to the drivers in it. A location update moves a driver to a new cell only when it crosses an edge. <code>nearby</code> searches ring by ring around the pickup. Each cell is a concurrent set, so updates and searches run at the same time.', ['Service', 'Driver']],
  Trip: ['Trip', 'One ride: rider, the <b>Quote</b> it was booked with, its <b>status</b> (the state machine), the driver once assigned, the open <b>Offer</b>, a version number, and the fee or fare at the end. All its changes happen under its own lock.', ['Service', 'Quote', 'Offer']],
  Quote: ['Quote', 'A <b>record</b>: pickup, drop, vehicle type, the surge multiplier and price estimate, and an expiry time. The rider books the quote, so the price they saw is the price rules they get; an old quote is refused.', ['Trip']],
  Offer: ['Offer', 'A <b>record</b>: "trip t7 offered to Ravi, offer id 42, expires at 12:00:15". At most one open offer per trip. The driver\'s answer must carry the offer id, so a late answer to an old offer is refused.', ['Trip', 'Driver']],
  Driver: ['Driver', 'Vehicle type, rating, the last location and when it was sent, and a <b>status</b>: OFFLINE, AVAILABLE, OFFERED or ON_TRIP. The status changes only by compare-and-set, so two trips can never take the same driver.', ['Index', 'Offer', 'Type']],
  Type: ['VehicleType', 'An <b>enum</b>: MINI, SEDAN, XL, each with a fare multiplier. Vehicle types differ only in data here, so an enum is enough; a type that behaves differently (pool, bike) would become a strategy.', ['Driver']]
};
var P37_POS = {
  Strategy: [76, 40], Service: [222, 40], Fare: [368, 40],
  Index: [72, 152], Trip: [222, 152], Surge: [372, 152],
  Driver: [72, 268], Offer: [222, 268], Quote: [372, 268],
  Type: [72, 384]
};

DSA.viz('p37-classes', function (body, k) {
  var P = P37_POS;
  var classes = [
    p37Cls(P, 'Strategy', 'MatchStrategy', 'interface', null, ['+ rank(at, drivers)']),
    p37Cls(P, 'Service', 'RideService', null, null, ['+ quote(...)', '+ request(...)', '+ respond(...)']),
    p37Cls(P, 'Fare', 'FarePolicy', 'interface', null, ['+ price(facts)']),
    p37Cls(P, 'Index', 'GridIndex', null, ['cells: Cell → set'], ['+ nearby(p, want)']),
    p37Cls(P, 'Trip', 'Trip', null, ['status, driverId', 'offer, version']),
    p37Cls(P, 'Surge', 'Surge', null, ['inner: FarePolicy']),
    p37Cls(P, 'Driver', 'Driver', null, ['status (atomic)', 'at, seenAt'], ['+ claim()']),
    p37Cls(P, 'Offer', 'Offer', 'record', ['id, driverId', 'expiresAt']),
    p37Cls(P, 'Quote', 'Quote', 'record', ['surge, estimate', 'expiresAt']),
    p37Cls(P, 'Type', 'VehicleType', 'enum', ['MINI, SEDAN, XL'])
  ];
  var rels = [
    { from: 'Service', to: 'Strategy', type: 'dependency' },
    { from: 'Service', to: 'Fare', type: 'dependency' },
    { from: 'Service', to: 'Index', type: 'composition' },
    { from: 'Service', to: 'Trip', type: 'association', directed: true, toMult: '*' },
    { from: 'Surge', to: 'Fare', type: 'implements' },
    { from: 'Trip', to: 'Offer', type: 'composition', toMult: '0..1' },
    { from: 'Trip', to: 'Quote', type: 'composition' },
    { from: 'Index', to: 'Driver', type: 'aggregation', toMult: '*' },
    { from: 'Offer', to: 'Driver', type: 'association', directed: true },
    { from: 'Driver', to: 'Type', type: 'association', directed: true }
  ];
  var note = p37Note(k);
  var cd = k.classDiagram({ label: 'ride matching classes', classes: classes, relations: rels, maxBox: 200 });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', cd.el);
  cd.onClass(function (id) {
    var r = P37_ROLE[id], m = {};
    Object.keys(P37_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Ten classes in three columns. On the left, <b>where the drivers are</b>: the <b>GridIndex</b> holds <b>Drivers</b>, each with a <b>VehicleType</b>. In the middle, <b>the ride</b>: <b>RideService</b> keeps <b>Trips</b>; each trip owns its <b>Quote</b> and at most one open <b>Offer</b>. On the right and top, <b>the swappable rules</b>: a <b>MatchStrategy</b> and a <b>FarePolicy</b>, which <b>Surge</b> wraps. Tap a class.');
});

/* ================= the location grid ================= */
DSA.viz('p37-grid', function (body, k) {
  var N = 8, U = 50, OX = 20, OY = 12, W = 440, H = N * U + OY + 34;
  var PICK = { x: 4.5, y: 3.5 }, PC = { cx: 4, cy: 3 }, MAXR = 3, STALE = 30;
  var START = [
    { id: 'A', x: 5.85, y: 4.85 }, { id: 'B', x: 6.1, y: 3.45 }, { id: 'C', x: 3.25, y: 2.35 },
    { id: 'D', x: 2.4, y: 5.55, lost: true }, { id: 'E', x: 4.6, y: 6.45 }, { id: 'G', x: 7.35, y: 1.25, lost: true },
    { id: 'H', x: 1.45, y: 3.3 }, { id: 'F', x: 0.6, y: 0.75 }
  ];
  var cars, sel, need = 1, clock, found, ringsShown, best, busy = 0, msg;
  function reset() {
    cars = START.map(function (c) { return { id: c.id, x: c.x, y: c.y, lost: !!c.lost, seen: 0 }; });
    sel = null; clock = 0; clearSearch();
  }
  function clearSearch() { found = null; ringsShown = -1; best = null; if (busy) { clearTimeout(busy); busy = 0; } }
  function cellOf(p) { return { cx: Math.floor(p.x), cy: Math.floor(p.y) }; }
  function ringOf(c) { return Math.max(Math.abs(c.cx - PC.cx), Math.abs(c.cy - PC.cy)); }
  function fresh(c) { return clock - c.seen <= STALE; }
  function dist(c) { return Math.hypot(c.x - PICK.x, c.y - PICK.y); }
  /* the same search as GridIndex.nearby: ring by ring, stop one ring after `want` candidates, at most MAXR rings */
  function search() {
    var got = [], perRing = [], enoughAt = -1, looked = 0;
    for (var r = 0; r <= MAXR; r++) {
      var here = cars.filter(function (c) { return ringOf(cellOf(c)) === r && fresh(c); });
      var skipped = cars.filter(function (c) { return ringOf(cellOf(c)) === r && !fresh(c); });
      looked += r === 0 ? 1 : 8 * r;
      here.forEach(function (c) { got.push({ c: c, ring: r }); });
      perRing.push({ r: r, add: here, skipped: skipped, total: got.length, looked: looked });
      if (enoughAt < 0 && got.length >= need) enoughAt = r;
      if (enoughAt >= 0 && r >= enoughAt + 1) break;
    }
    return { got: got, perRing: perRing, enoughAt: enoughAt };
  }
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'p37-map', role: 'img', 'aria-label': 'drivers on a grid of 1 km cells around a pickup' });
  var rankEl = k.h('ol', { class: 'p37-rank' }), note = p37Note(k), vars = k.vars({ flash: false });
  function X(x) { return OX + x * U; }
  function Y(y) { return OY + y * U; }
  function txt(x, y, t, cls, anchor) { return k.s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', text: t }); }
  function draw() {
    svg.textContent = '';
    for (var cy = 0; cy < N; cy++) for (var cx = 0; cx < N; cx++) {
      var r = ringOf({ cx: cx, cy: cy }), st = '';
      if (r > MAXR) st = 'dim';
      else if (found && r <= ringsShown) st = r === ringsShown ? 'active' : 'frontier';
      svg.appendChild(k.s('rect', { x: X(cx), y: Y(cy), width: U, height: U, class: 'p37-cell' + (st ? ' s-' + st : '') }));
    }
    if (found && ringsShown >= 0) {
      var r0 = ringsShown;
      svg.appendChild(k.s('rect', { x: X(PC.cx - r0), y: Y(PC.cy - r0), width: (2 * r0 + 1) * U, height: (2 * r0 + 1) * U, class: 'p37-ringline' }));
    }
    if (best && ringsShown >= found.perRing.length - 1) svg.appendChild(k.s('line', { x1: X(PICK.x), y1: Y(PICK.y), x2: X(best.x), y2: Y(best.y), class: 'p37-link' }));
    var shown = {};
    if (found) found.perRing.forEach(function (pr) { if (pr.r <= ringsShown) pr.add.forEach(function (c) { shown[c.id] = 1; }); });
    cars.forEach(function (c) {
      var stt = !fresh(c) ? 'dim' : best === c && ringsShown >= found.perRing.length - 1 ? 'done' : shown[c.id] ? 'compare' : '';
      svg.appendChild(k.s('circle', { cx: X(c.x), cy: Y(c.y), r: 13, class: 'p37-car viz-glide' + (stt ? ' s-' + stt : '') }));
      if (sel === c) svg.appendChild(k.s('circle', { cx: X(c.x), cy: Y(c.y), r: 18, class: 'p37-sel' }));
      svg.appendChild(txt(X(c.x), Y(c.y) + 4.5, c.id, 'p37-ctext'));
    });
    // the pickup pin and its label go on top of the cars; if a car sits on or just below the pin, the label moves above it
    svg.appendChild(k.s('path', { d: 'M' + X(PICK.x) + ' ' + (Y(PICK.y) + 2) + 'l-9 -16a10 10 0 1 1 18 0z', class: 'p37-pin' }));
    var crowded = cars.some(function (c) { return Math.abs(X(c.x) - X(PICK.x)) < 30 && Y(c.y) - Y(PICK.y) > -6 && Y(c.y) - Y(PICK.y) < 34; });
    svg.appendChild(txt(X(PICK.x), crowded ? Y(PICK.y) - 24 : Y(PICK.y) + 20, 'pickup', 'p37-lbl'));
    svg.appendChild(k.s('path', { d: 'M' + X(0) + ' ' + (Y(N) + 14) + 'h' + U, class: 'p37-ringline', style: 'stroke:var(--text-soft)' }));
    svg.appendChild(txt(X(1) + 8, Y(N) + 19, '1 km · grey: never searched', 'p37-sub', 'start'));
    rankEl.textContent = '';
    if (found && ringsShown >= found.perRing.length - 1) {
      var list = found.got.slice().sort(function (a, b) { return dist(a.c) - dist(b.c); });
      list.slice(0, 5).forEach(function (g, i) {
        rankEl.appendChild(k.h('li', { class: i === 0 ? 's-done' : 's-compare' }, k.h('b', { text: (i + 1) + '. ' + g.c.id }), k.h('span', { text: 'found in ring ' + g.ring }), k.h('em', { text: dist(g.c).toFixed(2) + ' km' })));
      });
    }
    var last = found ? found.perRing[Math.max(0, Math.min(ringsShown, found.perRing.length - 1))] : null;
    vars.set({ clock: clock + ' s', need: need, rings: found ? (ringsShown + 1) : '–', 'cells looked': last ? last.looked : '–', candidates: last ? last.total : '–' });
  }
  function runSearch() {
    clearSearch();
    found = search();
    var steps = found.perRing.length;
    function show(i) {
      ringsShown = i;
      var pr = found.perRing[i], extra = found.enoughAt >= 0 && i === found.enoughAt + 1;
      if (i === steps - 1) {
        var list = found.got.slice().sort(function (a, b) { return dist(a.c) - dist(b.c); });
        best = list.length ? list[0].c : null;
      }
      draw();
      var s = '<b>Ring ' + i + '</b> (' + (i === 0 ? 'the pickup\'s own cell' : 8 * i + ' cells around the last ring') + '): ' +
        (pr.add.length ? 'found ' + pr.add.map(function (c) { return '<b>' + c.id + '</b>'; }).join(', ') : 'nobody') +
        (pr.skipped.length ? '; skipped ' + pr.skipped.map(function (c) { return c.id; }).join(', ') + ' (stale: no location for over 30 s)' : '') +
        '. ' + pr.total + ' candidate' + (pr.total === 1 ? '' : 's') + ' so far, need ' + need + '.';
      if (extra) s += ' This is the <b>one extra ring</b>: a driver just over this edge can be nearer than one in the far corner of the ring before.';
      if (i === steps - 1) {
        if (!best) s += ' <b>Nobody found within 3 rings.</b> The trip keeps waiting and the next tick searches again; after 2 minutes (example) it ends as No driver found.';
        else if (found.enoughAt < 0) s += ' Stop: ring 3 is the limit (an example value), so ' + (cars.some(function (c) { return ringOf(cellOf(c)) > MAXR; }) ? 'drivers further out are never looked at. ' : '') + 'Nearest: <b>' + best.id + '</b>, ' + dist(best).toFixed(2) + ' km.';
        else {
          var fromExtra = found.enoughAt >= 0 && found.got.filter(function (g) { return g.c === best; })[0].ring === found.enoughAt + 1;
          s += ' Stop. Nearest: <b>' + best.id + '</b>, ' + dist(best).toFixed(2) + ' km' + (fromExtra ? ', and it came from the extra ring: without that ring the matcher would have picked a farther driver.' : '.');
        }
        s += ' The search looked at ' + pr.looked + ' cells instead of measuring the distance to every driver in the city.';
      }
      note.say(s);
      if (i < steps - 1) busy = setTimeout(function () { show(i + 1); }, k.reduced ? 0 : 700);
      else busy = 0;
    }
    show(0);
  }
  function tapAt(evt) {
    var m = svg.getScreenCTM();
    if (!m) return;
    var pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
    var p = pt.matrixTransform(m.inverse()), x = (p.x - OX) / U, y = (p.y - OY) / U;
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    var hit = cars.filter(function (c) { return Math.hypot(c.x - x, c.y - y) < 0.4; })[0];
    if (hit) { sel = hit; draw(); note.say('<b>Driver ' + hit.id + '</b> selected, in cell (' + Math.floor(hit.x) + ', ' + Math.floor(hit.y) + '), last location ' + (clock - hit.seen) + ' s ago' + (fresh(hit) ? '' : ' (stale)') + '. Tap any cell to move this car there.'); return; }
    if (!sel) { note.say('Tap a car first, then tap where it should go.'); return; }
    var from = cellOf(sel), to = cellOf({ x: x, y: y });
    sel.x = Math.min(N - 0.15, Math.max(0.15, x)); sel.y = Math.min(N - 0.15, Math.max(0.15, y)); sel.seen = clock; sel.lost = false;
    clearSearch(); draw();
    note.say(from.cx === to.cx && from.cy === to.cy
      ? '<b>' + sel.id + '</b> sent a new location in the <b>same cell</b> (' + to.cx + ', ' + to.cy + '). The index only notes the time: no set changes. Most updates look like this, because a car moves a few metres between updates.'
      : '<b>' + sel.id + '</b> crossed a cell edge: the index <b>adds it to cell (' + to.cx + ', ' + to.cy + ') first, then removes it from (' + from.cx + ', ' + from.cy + ')</b>. A search running at that moment may see it twice (the result is a set), but never zero times. Press Search.');
  }
  svg.addEventListener('click', tapAt);
  k.explain('Tap the map', 'Tap a car to select it, then tap a cell to move it there. That is a location update: you see whether it stayed in its cell or moved to another one, and the car\'s clock resets, as if its phone had just reported.', svg);
  var needSeg = k.seg([[1, 'Need 1'], [3, 'Need 3'], [8, 'Need 8']], need, function (v) { need = v; clearSearch(); draw(); note.say('The matcher now wants <b>' + v + '</b> candidate' + (v === 1 ? '' : 's') + ' before it stops. Press Search to see how many rings that takes.'); }, {
    name: 'Need',
    help: 'How many candidates the search collects before it stops (it then searches one more ring). More candidates means more rings and more cells looked at, but a better choice for the ranking and the filters. Need 8 runs into the 3-ring limit.'
  });
  var bSearch = k.button('Search', runSearch, 'primary', 'Runs the ring search from the pickup: ring 0 is its own cell, ring 1 the 8 around it, and so on. Each ring lights up in turn, found cars turn yellow, and the nearest turns green. Stale cars are skipped.');
  var bWait = k.button('Wait 20 s', function () {
    clock += 20;
    cars.forEach(function (c) { if (!c.lost) c.seen = clock; });
    clearSearch(); draw();
    var stale = cars.filter(function (c) { return !fresh(c); }).map(function (c) { return c.id; });
    note.say('20 seconds pass. Every phone sends its location, except <b>D</b> and <b>G</b>, which lost signal' + (stale.length ? '. <b>' + stale.join(' and ') + '</b> ha' + (stale.length > 1 ? 've' : 's') + ' been silent for over 30 s (an example limit): ' + (stale.length > 1 ? 'they are' : 'it is') + ' drawn faded, the search skips ' + (stale.length > 1 ? 'them' : 'it') + ', and the next sweep sets ' + (stale.length > 1 ? 'them' : 'it') + ' OFFLINE. Move one to bring it back.' : '. They are still within the 30-second limit (an example value), so they still count. Wait again.'));
  }, null, 'Moves the clock 20 seconds on. Every car reports its location except D and G, whose phones lost signal. After more than 30 seconds of silence (an example limit) a car is stale: faded, skipped by the search, and soon set offline.');
  var bReset = k.button('Reset', function () { reset(); draw(); note.say(INTRO); });
  var INTRO = 'An 8 × 8 km map in 1 km cells, with eight free Mini cars (the type and rating filters already applied). The pickup is in cell (4, 3). Press <b>Search</b>: with Need 1, ring 1 finds A and C, but the extra ring finds <b>B</b>, which is nearer than both.';
  body.appendChild(k.tools(needSeg));
  body.appendChild(k.tools(bSearch, bWait, bReset));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(rankEl);
  body.appendChild(note);
  reset(); draw(); note.say(INTRO);
});

/* ================= key flows ================= */
DSA.viz('p37-flows', function (body, k) {
  var R = { id: 'r', name: 'Rider app', short: 'Rider' }, S = { id: 's', name: 'RideService', short: 'Service' }, I = { id: 'i', name: 'GridIndex', short: 'Index' },
    D1 = { id: 'a', name: 'Ravi (driver)', short: 'Ravi' }, D2 = { id: 'b', name: 'Meena (driver)', short: 'Meena' };
  var FLOWS = {
    happy: { actors: [R, S, I, D1], intro: 'A ride from price to payment. Asha wants a Mini from her office to the station, 10 km away. Every number is an example.', msgs: [
      { from: 'r', to: 's', text: 'quote(Mini)', note: 'Asha opens the app and asks for a price. The service counts riders asking and free drivers around her cell: 1 and 3, so no surge.' },
      { from: 's', to: 'r', text: '₹177.50, 2 min', kind: 'return', note: 'The <b>quote</b>: ₹40 base + 10 km × ₹10 + 25 min × ₹1.50 = ₹177.50, surge 1.0, valid for 2 minutes. It is saved with an id.' },
      { from: 'r', to: 's', text: 'request(q1)', note: 'Asha taps Book. The service checks the quote is hers and not expired, uses it up, and creates trip t7 in <b>Requested</b>.' },
      { from: 's', to: 'i', text: 'nearby(p, 5)', note: 'The index searches ring by ring around the pickup and returns the free Minis rated 4.5 or more whose location is fresh.' },
      { from: 'i', to: 's', text: 'ravi, meena', kind: 'return', note: 'Two candidates within 3 rings. The strategy (nearest) ranks Ravi first: 0.6 km.' },
      { from: 's', to: 's', text: 'claim(ravi)', kind: 'self', note: 'One atomic step: Ravi\'s status AVAILABLE → OFFERED. If another trip had taken him a moment earlier, this fails and the service tries Meena.' },
      { from: 's', to: 'a', text: 'offer #41, 15 s', kind: 'async', note: 'Ravi\'s phone rings with offer #41. He has 15 seconds (an example) to answer.' },
      { from: 'a', to: 's', text: 'accept #41', note: 'Within the 15 s. Under the trip\'s lock: the open offer is #41 and it is Ravi\'s, so trip t7 → <b>Driver assigned</b>; Ravi → ON_TRIP.' },
      { from: 's', to: 'r', text: 'Ravi, 3 min', kind: 'async', note: 'Asha sees the car, the plate and an ETA. From here the free-cancel clock runs: 2 minutes (example rule).' },
      { from: 'a', to: 's', text: 'arrived, start', note: 'Two driver events: <b>Driver arrived</b>, then <b>In progress</b> when Asha gets in. Only the assigned driver may send them.' },
      { from: 'a', to: 's', text: 'complete(11 km)', note: 'The real route was 11 km and 30 min. The fare uses the real distance and time with the surge locked in the quote: ₹195. Trip → <b>Completed</b>; Ravi → AVAILABLE.' }
    ] },
    timeout: { actors: [R, S, D1, D2], intro: 'Ravi does not answer in time, then answers late. The late answer must not win.', msgs: [
      { from: 'r', to: 's', text: 'request(q1)', note: 'Trip t7 in <b>Requested</b>. The search finds Ravi and Meena.' },
      { from: 's', to: 'a', text: 'offer #41, 15 s', kind: 'async', note: 'Ravi is claimed (AVAILABLE → OFFERED) and offered the trip until 12:00:15.' },
      { from: 's', to: 's', text: 'tick 12:00:15', kind: 'self', note: 'The timer finds offer #41 expired. Under the trip\'s lock it withdraws it and releases Ravi (OFFERED → AVAILABLE). Ravi is marked as asked for this trip.' },
      { from: 's', to: 'b', text: 'offer #42, 15 s', kind: 'async', note: 'Next in the ranking: Meena is claimed and offered the trip, with a new offer id.' },
      { from: 'a', to: 's', text: 'accept #41', note: 'Ravi\'s tap arrives now: his phone was on a slow network. It names offer #41.' },
      { from: 's', to: 'a', text: 'refused', kind: 'return', note: 'The open offer is #42, not #41, so the answer is refused and Ravi\'s app shows "this ride went to another driver". Without the offer id, the service could not tell an old accept from a new one.' },
      { from: 'b', to: 's', text: 'accept #42', note: 'Meena accepts the offer that is open. Trip → <b>Driver assigned</b> with Meena. One trip, one driver.' }
    ] },
    none: { actors: [R, S, I], intro: 'Late at night on the edge of town: nobody is free nearby.', msgs: [
      { from: 'r', to: 's', text: 'request(q1)', note: 'Trip t9 in <b>Requested</b>. The app shows "finding your driver".' },
      { from: 's', to: 'i', text: 'nearby(p, 5)', note: 'Rings 0 to 3: 49 cells, about 7 km across. Every car there is busy, offline, stale or the wrong type.' },
      { from: 'i', to: 's', text: '[ ]', kind: 'return', note: 'No candidates. No offer is sent; the trip waits.' },
      { from: 's', to: 's', text: 'tick: search again', kind: 'self', note: 'Every tick (a few seconds) the timer searches again, because drivers finish trips and come online all the time.' },
      { from: 's', to: 's', text: 'tick: 2 min passed', kind: 'self', note: 'Still nobody after 2 minutes (an example limit). The system fires <b>give up</b>: Requested → <b>No driver found</b>, a final state.' },
      { from: 's', to: 'r', text: 'no driver', kind: 'async', note: '"No cars available right now." Nothing is charged. The app may suggest another vehicle type or a scheduled ride (an extension).' }
    ] }
  };
  var holder = k.h('div'), seq;
  body.appendChild(k.tools(k.seg([['happy', 'Full ride'], ['timeout', 'Late accept'], ['none', 'No driver']], 'happy', function (v) { load(v); }, {
    name: 'Flow',
    help: 'Picks which flow the diagram plays. Full ride: quote, request, search, offer, accept, arrive, start, complete. Late accept: an offer times out and the old answer is refused by its offer id. No driver: the search finds nobody and the trip ends after a time limit.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1900, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'ride matching flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('happy');
});

/* ================= the trip state machine ================= */
DSA.viz('p37-states', function (body, k) {
  var actor = 'rider', mins = 0, assigned = false, fee = null, vars = k.vars();
  var WHO = { assign: 'system', arrive: 'driver', start: 'driver', complete: 'driver', 'give up': 'system' };
  var ACT = { rider: 'Rider', driver: 'Driver', system: 'System' };
  function by(ev) { return function () { return actor === WHO[ev]; }; }
  function feeFor(at) {
    if (actor === 'driver') return { ok: at !== 'requested', fee: 0, why: 'the driver cancels; the rider pays nothing, and the driver\'s cancel rate goes up' };
    if (actor === 'system') return { ok: false, why: 'the system does not cancel; it ends a search with "give up"' };
    if (at === 'requested') return { ok: true, fee: 0, why: 'no driver yet, so it is free' };
    if (at === 'arrived') return { ok: true, fee: 5000, why: 'the driver is already waiting at the pickup' };
    return mins > 2 ? { ok: true, fee: 5000, why: 'more than 2 minutes after a driver was assigned' } : { ok: true, fee: 0, why: 'within 2 minutes of the driver being assigned' };
  }
  function cancelFrom(at) {
    return { from: at, to: 'cancelled', event: 'cancel', guard: function () { return feeFor(at).ok; }, action: function () { fee = feeFor(at); } };
  }
  var sm = k.stateMachine({
    label: 'the life of a trip',
    states: [
      { id: 'requested', name: 'Requested', x: 90, y: 40, initial: true },
      { id: 'none', name: 'No driver found', x: 330, y: 40, final: true },
      { id: 'assigned', name: 'Driver assigned', x: 90, y: 150 },
      { id: 'cancelled', name: 'Cancelled', x: 330, y: 205, final: true },
      { id: 'arrived', name: 'Driver arrived', x: 90, y: 260 },
      { id: 'progress', name: 'In progress', x: 90, y: 370 },
      { id: 'completed', name: 'Completed', x: 330, y: 370, final: true }
    ],
    transitions: [
      { from: 'requested', to: 'assigned', event: 'assign', guard: by('assign'), action: function () { mins = 0; assigned = true; }, note: 'A driver accepted the open offer in time. The free-cancel clock starts now.' },
      { from: 'requested', to: 'none', event: 'give up', guard: by('give up'), note: 'Nobody accepted within the search limit (2 minutes in the example). Nothing is charged.' },
      { from: 'assigned', to: 'arrived', event: 'arrive', guard: by('arrive'), note: 'The driver is at the pickup. A rider cancel now costs the example fee.' },
      { from: 'arrived', to: 'progress', event: 'start', guard: by('start'), note: 'The rider is in the car. From here nobody can cancel; the trip can only complete.' },
      { from: 'progress', to: 'completed', event: 'complete', guard: by('complete'), note: 'The fare is worked out from the real distance and time, with the surge locked in the quote. The driver is AVAILABLE again.' },
      cancelFrom('requested'), cancelFrom('assigned'), cancelFrom('arrived')
    ]
  });
  function sync() {
    var c = sm.current();
    vars.set({ 'acting as': ACT[actor], 'since assigned': assigned && (c === 'assigned' || c === 'arrived') ? mins + ' min' : '–', 'cancel fee': c === 'cancelled' && fee ? p37Rs(fee.fee) : '–' });
  }
  var actorSeg = k.seg([['rider', 'Rider'], ['driver', 'Driver'], ['system', 'System']], actor, function (v) {
    actor = v; sync();
    btns.note.firstChild.innerHTML = 'Now acting as the <b>' + ACT[v] + '</b>' + (v === 'system' ? ' (the matcher and the timers)' : '') + '. The trip is <b>' + sm.name(sm.current()) + '</b>. Press an event.';
  }, {
    name: 'Who acts',
    help: 'Chooses who sends the next event: the rider, the assigned driver, or the system (the matcher and its timers). The same event can be allowed for one and refused for another; the caption says why.'
  });
  var btns = k.stateButtons(sm, ['assign', 'arrive', 'start', 'complete', 'cancel', 'give up'], {
    name: 'Event buttons',
    help: 'Each button sends one event from the actor chosen above. If the trip has no arrow for it, or the arrow is not for this actor, it is refused, the state flashes red and the caption says why. Cancel works out the example fee. Reset starts a new trip.',
    intro: 'A new trip is <b>Requested</b>. You are the <b>Rider</b>. Switch to <b>System</b> and press assign, or try something that should be refused, such as start.',
    say: function (res) {
      if (res.reset) return null;
      var who = ACT[actor], ev = res.event, cur = res.from;
      if (res.ok) {
        if (ev === 'cancel') return '<b>' + who + ' cancelled</b> in ' + sm.name(cur) + ': ' + fee.why + '. Fee: <b>' + p37Rs(fee.fee) + '</b> (an example rule). Any open offer is withdrawn and the driver is AVAILABLE again.';
        return '<b>' + who + ': ' + ev + '.</b> ' + sm.name(cur) + ' → <b>' + sm.name(res.to) + '</b>. ' + (res.transition && res.transition.note || '');
      }
      if (cur === 'completed' || cur === 'cancelled' || cur === 'none') return '<b>Refused.</b> ' + sm.name(cur) + ' is final: nothing leaves it. A late "' + ev + '" gets an error, not a change.';
      if (ev === 'cancel') return '<b>Refused.</b> ' + who + ' cannot cancel in ' + sm.name(cur) + (cur === 'progress' ? ': the ride has started, so it can only complete.' : ': ' + feeFor(cur).why + '.');
      if (sm.legal().indexOf(ev) >= 0) return '<b>Refused.</b> "' + ev + '" is a legal step from ' + sm.name(cur) + ', but only the <b>' + ACT[WHO[ev]] + '</b> may send it. The server checks who is calling; hiding the button in the app is not enough.';
      return '<b>Refused.</b> No "' + ev + '" arrow leaves ' + sm.name(cur) + '. ' + (ev === 'start' ? 'The driver must arrive first.' : ev === 'complete' ? 'Only a trip in progress can complete.' : 'That step is not next.');
    }
  });
  var bWait = k.button('Wait 1 min', function () {
    var c = sm.current();
    if (!(c === 'assigned' || c === 'arrived')) { btns.note.firstChild.innerHTML = 'The waiting clock matters only while a driver is assigned or waiting. The trip is <b>' + sm.name(c) + '</b>.'; return; }
    mins++; sync();
    btns.note.firstChild.innerHTML = '<b>' + mins + ' min</b> since the driver was assigned. ' + (c === 'arrived' ? 'The driver is waiting, so a rider cancel costs the fee anyway.' : mins > 2 ? 'Past the 2-minute grace period (example): a rider cancel now costs ₹50.' : 'Still inside the 2-minute grace period (example): a rider cancel is free.');
  }, null, 'Moves the clock one minute while a driver is assigned. The example rule lets the rider cancel for free for 2 minutes after assignment, then charges ₹50; once the driver has arrived, a rider cancel always costs ₹50.');
  sm.on(function (res) { if (res.reset) { mins = 0; assigned = false; fee = null; } sync(); });
  sync();
  body.appendChild(k.tools(actorSeg));
  body.appendChild(btns.row);
  body.appendChild(k.tools(bWait));
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(btns.note);
});

/* ================= surge pricing ================= */
DSA.viz('p37-surge', function (body, k) {
  var demand = 12, supply = 4, order = 'last';
  var W = 440, H = 260, L = 54, Rt = 420, T = 22, B = 210, XMAX = 6;
  function px(r) { return L + (Rt - L) * Math.min(r, XMAX) / XMAX; }
  function py(s) { return B - (B - T) * (s - 1) / 2; }
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'p37-chart', role: 'img', 'aria-label': 'surge multiplier against riders per free driver' });
  var receipt = k.h('ul', { class: 'p37-receipt' }), note = p37Note(k), vars = k.vars();
  function txt(x, y, t, cls, anchor) { return k.s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', text: t }); }
  /* decorators, the same as MeterFare, Surge, Promo and Tolls in the code */
  function meter(base, perKm, perMin) { return { price: function (t) { var m = base + Math.round(perKm * t.km) + Math.round(perMin * t.min), p = Math.floor(m * t.pct / 100); return { p: p, lines: [['meter ' + p37Rs(m) + ' × Sedan 1.3', p]] }; } }; }
  function surgeD(inner, x10) { return { price: function (t) { var f = inner.price(t); if (x10 === 10) return f; var p = Math.floor((f.p * x10 + 5) / 10); return { p: p, lines: f.lines.concat([['surge × ' + (x10 / 10).toFixed(1), p, 'surge']]) }; } }; }
  function promo(inner, pct, cap) { return { price: function (t) { var f = inner.price(t), off = Math.min(cap, Math.floor(f.p * pct / 100)); return { p: f.p - off, lines: f.lines.concat([['promo 20%, at most ₹50', f.p - off]]) }; } }; }
  function tolls(inner, toll) { return { price: function (t) { var f = inner.price(t); return { p: f.p + toll, lines: f.lines.concat([['toll ₹60', f.p + toll, 'toll']]) }; } }; }
  function draw() {
    svg.textContent = '';
    [1, 1.5, 2, 2.5, 3].forEach(function (s) {
      svg.appendChild(k.s('line', { x1: L, y1: py(s), x2: Rt, y2: py(s), class: 'p37-gridl' }));
      svg.appendChild(txt(L - 6, py(s) + 4.5, s.toFixed(1), 'p37-tick', 'end'));
    });
    for (var r = 0; r <= XMAX; r++) svg.appendChild(txt(px(r), B + 18, String(r), 'p37-tick'));
    svg.appendChild(k.s('line', { x1: L, y1: B, x2: Rt, y2: B, class: 'p37-axis' }));
    svg.appendChild(k.s('line', { x1: L, y1: T, x2: L, y2: B, class: 'p37-axis' }));
    svg.appendChild(txt((L + Rt) / 2, B + 40, 'riders asking ÷ free drivers', 'p37-lbl'));
    var un = 'M' + px(0) + ' ' + py(1) + 'L' + px(1) + ' ' + py(1) + 'L' + px(5) + ' ' + py(3), cap = 'M' + px(0) + ' ' + py(1) + 'L' + px(1) + ' ' + py(1) + 'L' + px(4) + ' ' + py(2.5) + 'L' + px(XMAX) + ' ' + py(2.5);
    svg.appendChild(k.s('path', { d: un, class: 'p37-uncapped' }));
    svg.appendChild(k.s('path', { d: cap, class: 'p37-curve' }));
    svg.appendChild(txt(px(4.9), py(2.5) + 20, 'cap 2.5', 'p37-lbl'));
    svg.appendChild(txt(px(5) + 8, py(3) + 5, 'no cap', 'p37-tick', 'start'));
    var x10 = p37Surge(demand, supply), ratio = supply ? demand / supply : (demand ? XMAX : 0);
    svg.appendChild(k.s('circle', { cx: px(ratio), cy: py(x10 / 10), r: 8, class: 'p37-dot viz-glide' }));
    var t = { km: 10, min: 30, pct: 130 };
    var chain = order === 'last' ? tolls(promo(surgeD(meter(4000, 1000, 150), x10), 20, 5000), 6000) : promo(surgeD(tolls(meter(4000, 1000, 150), 6000), x10), 20, 5000);
    var f = chain.price(t);
    receipt.textContent = '';
    f.lines.forEach(function (ln) { receipt.appendChild(k.h('li', { class: order !== 'last' && ln[2] === 'surge' && x10 > 10 ? 's-bad' : '' }, k.h('span', { text: ln[0] }), k.h('em', { text: p37Rs(ln[1]) }))); });
    receipt.appendChild(k.h('li', { class: 'p37-total' }, k.h('span', { text: 'fare' }), k.h('em', { text: p37Rs(f.p) })));
    vars.set({ demand: demand, supply: supply, ratio: supply ? (demand / supply).toFixed(2) : '∞', surge: '× ' + (x10 / 10).toFixed(1) });
    var s = supply === 0 && demand > 0 ? '<b>No free drivers</b> nearby, so the ratio is unbounded and the surge sits at the cap, × 2.5. ' : demand <= supply ? '<b>Enough drivers</b> for everyone asking (ratio ' + (supply ? (demand / supply).toFixed(2) : '0') + '), so there is no surge: × 1.0. ' : 'Ratio ' + (demand / supply).toFixed(2) + ' → 1 + 0.5 × (' + (demand / supply).toFixed(2) + ' − 1) = ' + (1 + 0.5 * (demand / supply - 1)).toFixed(2) + (x10 === 25 && 1 + 0.5 * (demand / supply - 1) > 2.5 ? ', capped at <b>× 2.5</b>. ' : ', rounded to <b>× ' + (x10 / 10).toFixed(1) + '</b>. ');
    s += order === 'last' ? 'The receipt is a chain of decorators: Surge wraps the meter, Promo wraps Surge, Tolls wraps Promo, so the toll is added last and never multiplied.' : '<b>Wrong order:</b> Tolls is wrapped inside Surge, so the surge multiplies the ₹60 toll too' + (x10 > 10 ? ' (' + p37Rs(Math.floor((6000 * x10 + 5) / 10) - 6000) + ' extra)' : ', which shows as soon as there is any surge') + '. Same classes, different nesting, different price.';
    note.say(s + ' The rule and every rate here are examples for the interview, not any company\'s numbers.');
  }
  var sD = k.slider({ label: 'Riders asking', min: 0, max: 30, value: demand, on: function (v) { demand = v; draw(); }, help: 'How many riders are asking for a ride in this area right now (the pickup cell and the 8 around it). More demand with the same drivers moves the dot right and up the curve.' });
  var sS = k.slider({ label: 'Free drivers', min: 0, max: 20, value: supply, on: function (v) { supply = v; draw(); }, help: 'How many free, fresh drivers are in the same area. More drivers lowers the ratio and the surge; at zero the surge sits at the cap.' });
  var oSeg = k.seg([['last', 'Tolls last'], ['inside', 'Tolls inside surge']], order, function (v) { order = v; draw(); }, {
    name: 'Decorator order',
    help: 'Changes how the fare decorators are nested. Tolls last adds the toll after surge and promo. Tolls inside surge wraps the toll before the surge, so the surge multiplies it: the same classes give a different price.'
  });
  body.appendChild(k.tools(sD, sS));
  body.appendChild(k.tools(oSeg));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(k.label('A Sedan ride, 10 km and 30 min'));
  body.appendChild(receipt);
  body.appendChild(note);
  draw();
});

/* ================= two races and their fixes ================= */
DSA.viz('p37-race', function (body, k) {
  /* each scenario runs its steps on a small state and records a snapshot per step */
  var SC = {
    check: { intro: 'Two trips want the same free driver, Ravi. Each thread first checks his status, then sets it.', steps: [
      ['trip t1', 'reads Ravi: AVAILABLE', function (s) { s.seenA = s.ravi; }],
      ['trip t2', 'reads Ravi: AVAILABLE', function (s) { s.seenB = s.ravi; }],
      ['trip t1', 'sets Ravi OFFERED, offers t1', function (s) { if (s.seenA === 'AVAILABLE') { s.ravi = 'OFFERED'; s.offers.push('t1'); } }],
      ['trip t2', 'sets Ravi OFFERED, offers t2', function (s) { if (s.seenB === 'AVAILABLE') { s.ravi = 'OFFERED'; s.offers.push('t2'); } }],
      ['result', 'Ravi\'s phone shows two trips', function () {}]
    ], notes: [
      'Two riders book at the same moment and both rankings put <b>Ravi</b> first. Trip t1\'s thread checks his status: AVAILABLE.',
      'Before t1 writes anything, trip t2\'s thread checks too. It also sees AVAILABLE. Both checks were true when they ran.',
      't1 acts on its check: Ravi → OFFERED, offer for t1.',
      't2 acts on its old check: it writes OFFERED again (no change visible) and sends a second offer. This is a <b>check-then-act race</b>.',
      '<b>Broken.</b> Ravi has two offers. If he accepts both, one rider waits for a car that never comes; meanwhile Meena, who was free, got nothing. The code\'s comparison run reproduces this every time.'
    ] },
    cas: { intro: 'The same two trips. Now checking and taking Ravi is one atomic compare-and-set.', steps: [
      ['trip t1', 'CAS(Ravi, AVAILABLE → OFFERED): true', function (s) { if (s.ravi === 'AVAILABLE') { s.ravi = 'OFFERED'; s.offers.push('t1'); s.ok1 = true; } }],
      ['trip t2', 'CAS(Ravi, AVAILABLE → OFFERED): false', function (s) { if (s.ravi === 'AVAILABLE') { s.ravi = 'OFFERED'; s.offers.push('t2'); } }],
      ['trip t2', 'CAS(Meena, AVAILABLE → OFFERED): true', function (s) { if (s.meena === 'AVAILABLE') { s.meena = 'OFFERED'; s.offersM.push('t2'); } }],
      ['result', 'one trip per driver', function () {}]
    ], notes: [
      'The same two bookings. This time "check and take" is one atomic step: <code>compareAndSet(AVAILABLE, OFFERED)</code>. It succeeds only if the status is still AVAILABLE at the moment of writing. t1 wins.',
      't2 tries the same step on Ravi. His status is OFFERED now, so the compare fails and nothing is written. No lock was taken and nobody waited.',
      't2 moves on to the next driver in its ranking. Meena is free, so its compare-and-set succeeds.',
      '<b>Fixed.</b> Each driver has at most one offer. In a database the same step is <code>UPDATE drivers SET status = \'OFFERED\' WHERE id = :d AND status = \'AVAILABLE\'</code>; 0 rows updated means "taken, try the next".'
    ] },
    noid: { intro: 'Trip t7 is offered to Ravi, who answers late. His answer says only which trip it is for.', steps: [
      ['service', 'offers t7 to Ravi until 12:00:15', function (s) { s.ravi = 'OFFERED'; s.open = 'Ravi'; }],
      ['timer', '12:00:15: withdraws, offers t7 to Meena', function (s) { s.ravi = 'AVAILABLE'; s.meena = 'OFFERED'; s.open = 'Meena'; }],
      ['Ravi', 'late "accept t7" arrives', function (s) { s.assigned.push('Ravi'); s.ravi = 'ON_TRIP'; }],
      ['Meena', '"accept t7"', function (s) { s.assigned.push('Meena'); s.meena = 'ON_TRIP'; }],
      ['result', 'two drivers drive to one rider', function () {}]
    ], notes: [
      'Trip t7 is offered to <b>Ravi</b> for 15 seconds (an example timeout).',
      'Ravi does not answer in time. The timer withdraws the offer, frees Ravi, and offers t7 to <b>Meena</b>.',
      'Ravi\'s accept, tapped at 12:00:14 on a slow network, arrives now. It says only "accept t7". The service sees t7 still looking for a driver and an accept from a driver, so it assigns Ravi.',
      'Meena accepts the offer she was shown. With no way to tell the two answers apart, she is assigned as well.',
      '<b>Broken.</b> Two drivers head to one rider. The cause: the answer did not say <b>which offer</b> it answered, so an old answer looked like a new one.'
    ] },
    id: { intro: 'The same late answer, but every offer now has its own id, and an answer must name it.', steps: [
      ['service', 'offer #41: t7 to Ravi until 12:00:15', function (s) { s.ravi = 'OFFERED'; s.open = '#41 Ravi'; }],
      ['timer', 'withdraws #41, offer #42 to Meena', function (s) { s.ravi = 'AVAILABLE'; s.meena = 'OFFERED'; s.open = '#42 Meena'; }],
      ['Ravi', '"accept #41": refused', function (s) { s.refused = true; }],
      ['Meena', '"accept #42": assigned', function (s) { s.assigned.push('Meena'); s.meena = 'ON_TRIP'; s.open = '–'; }],
      ['result', 'one trip, one driver', function () {}]
    ], notes: [
      'Each offer gets its own id. Trip t7 is offered to Ravi as <b>offer #41</b>.',
      'The timer withdraws #41 and frees Ravi. The new offer to Meena is <b>#42</b>. Both changes happen under the trip\'s lock.',
      'Ravi\'s late answer says "accept #41". Under the trip\'s lock the service compares: the open offer is #42, so #41 is refused. Ravi\'s app says "this ride went to another driver".',
      'Meena\'s answer names #42, the open offer, and it arrives before 12:00:30. Trip → <b>Driver assigned</b>.',
      '<b>Fixed.</b> The offer id works like a version number: an answer counts only if it answers the offer that is open now. The timer and the accept both take the trip\'s lock, so they cannot both win either.'
    ] }
  };
  function build(key) {
    var c = SC[key], s = { ravi: 'AVAILABLE', meena: 'AVAILABLE', offers: [], offersM: [], assigned: [], open: '–' }, frames = [];
    frames.push({ i: -1, s: JSON.parse(JSON.stringify(s)), note: c.intro + ' Press Play, or step with the arrows.' });
    c.steps.forEach(function (st, i) { st[2](s); frames.push({ i: i, s: JSON.parse(JSON.stringify(s)), note: c.notes[i] }); });
    return frames;
  }
  var key = 'check';
  var stateEl = k.h('div', { class: 'p37-state' }), stepsEl = k.h('ol', { class: 'p37-steps' });
  var grid = k.h('div', { class: 'p37-race' },
    k.h('div', { class: 'p37-box' }, k.h('div', { class: 'p37-h', text: 'Shared state' }), stateEl),
    k.h('div', { class: 'p37-box' }, k.h('div', { class: 'p37-h', text: 'What each thread does, in time order' }), stepsEl));
  function chip(label, val, st) { return k.h('span', { class: st ? 's-' + st : '', text: label + ': ' + val }); }
  function draw(f) {
    var s = f.s, c = SC[key], claim = key === 'check' || key === 'cas';
    stateEl.textContent = '';
    stateEl.appendChild(chip('Ravi', s.ravi, s.ravi === 'AVAILABLE' ? '' : 'active'));
    stateEl.appendChild(chip('Meena', s.meena, s.meena === 'AVAILABLE' ? '' : 'active'));
    if (claim) {
      stateEl.appendChild(chip('offers to Ravi', s.offers.length ? s.offers.join(', ') : 'none', s.offers.length > 1 ? 'bad' : s.offers.length ? 'done' : ''));
      stateEl.appendChild(chip('offers to Meena', s.offersM.length ? s.offersM.join(', ') : 'none', s.offersM.length ? 'done' : ''));
    } else {
      stateEl.appendChild(chip('open offer', s.open, ''));
      stateEl.appendChild(chip('t7 drivers', s.assigned.length ? s.assigned.join(' + ') : 'none', s.assigned.length > 1 ? 'bad' : s.assigned.length ? 'done' : ''));
    }
    stepsEl.textContent = '';
    c.steps.forEach(function (st, i) {
      var bad = (key === 'check' || key === 'noid') && st[0] === 'result';
      var cls = i > f.i ? 'p37-future' : i === f.i ? (st[0] === 'result' ? (bad ? 's-bad' : 's-done') : 's-active') : '';
      stepsEl.appendChild(k.h('li', { class: cls }, k.h('b', { text: st[0] }), k.h('span', { text: st[1] })));
    });
  }
  body.appendChild(k.tools(k.seg([['check', 'Check, then set'], ['cas', 'Compare-and-set'], ['noid', 'Late accept'], ['id', 'With offer id']], key, function (v) { key = v; player.set(build(v)); }, {
    name: 'Race',
    help: 'Picks a race to replay step by step. Check, then set: two trips take one driver. Compare-and-set: the fix. Late accept: an old answer is mistaken for a new one. With offer id: the fix. The shared-state box changes as each step runs.'
  })));
  body.appendChild(k.stage(grid));
  var player = k.player({ frames: build(key), interval: 1700, draw: draw });
});

/* ================= extensions: what changes? ================= */
DSA.viz('p37-ext', function (body, k) {
  var POS = {
    Strategy: [76, 40], Service: [222, 40], Fare: [368, 40],
    Driver: [80, 160], Trip: [222, 160], Quote: [364, 160],
    Shared: [150, 285], Stop: [305, 285],
    Queue: [70, 400], Rating: [222, 400], Sched: [370, 400]
  };
  var classes = [
    p37Cls(POS, 'Strategy', 'MatchStrategy', 'interface'),
    p37Cls(POS, 'Service', 'RideService'),
    p37Cls(POS, 'Fare', 'FarePolicy', 'interface'),
    p37Cls(POS, 'Driver', 'Driver'),
    p37Cls(POS, 'Trip', 'Trip'),
    p37Cls(POS, 'Quote', 'Quote', 'record'),
    p37Cls(POS, 'Queue', 'AirportQueue'),
    p37Cls(POS, 'Shared', 'SharedRide'),
    p37Cls(POS, 'Stop', 'Stop', 'record'),
    p37Cls(POS, 'Sched', 'ScheduledRide'),
    p37Cls(POS, 'Rating', 'Rating', 'record')
  ];
  var rels = [
    { from: 'Service', to: 'Strategy', type: 'dependency' },
    { from: 'Service', to: 'Fare', type: 'dependency' },
    { from: 'Service', to: 'Trip', type: 'association', directed: true },
    { from: 'Trip', to: 'Quote', type: 'composition' },
    { from: 'Trip', to: 'Driver', type: 'association', directed: true },
    { from: 'Queue', to: 'Driver', type: 'aggregation', toMult: '*' },
    { from: 'Shared', to: 'Trip', type: 'aggregation', toMult: '2..3' },
    { from: 'Trip', to: 'Stop', type: 'composition', toMult: '1..*' },
    { from: 'Sched', to: 'Quote', type: 'association', directed: true },
    { from: 'Rating', to: 'Trip', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'ride matching classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Strategy', 'Service', 'Fare', 'Driver', 'Trip', 'Quote'], EXT = ['Queue', 'Shared', 'Stop', 'Sched', 'Rating'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core: the service, the match strategy, the fare policy, drivers, trips and quotes. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are.' },
    pool: { changed: ['Strategy', 'Fare', 'Trip', 'Driver'], added: ['Shared'], say: '<b>Pool (shared rides).</b> New: <b>SharedRide</b>, which groups 2 or 3 trips going the same way in one car, with an ordered list of pickups and drops. Changed: a new <b>MatchStrategy</b> that prefers a car already on a shared ride if the detour stays under a limit (say 8 minutes, an example); the <b>FarePolicy</b> gives a lower shared price, fixed at quote time; <b>Trip</b> points at its shared ride. The driver\'s status needs a seat count, because a car on a pool ride can still take one more rider.' },
    sched: { changed: ['Service'], added: ['Sched'], say: '<b>Scheduled rides</b> ("pick me up at 6 am"). New: <b>ScheduledRide</b>, saved with pickup, drop and time, and a job in a task scheduler (page 31) that fires about 15 minutes before (an example lead time) and runs today\'s request flow. Changed: <b>RideService</b> creates the quote when the job fires, or honours a price promised at booking; say which. The matcher, the trip state machine and the driver code do not change.' },
    stops: { changed: ['Trip', 'Fare', 'Quote'], added: ['Stop'], say: '<b>Several stops.</b> New: <b>Stop</b>, an ordered list on the trip. Changed: <b>Trip</b> gets a "next stop" index and an event "arrived at stop"; the <b>Quote</b> and the <b>FarePolicy</b> price the whole route, plus waiting time at stops. The match strategy only cares about the first pickup, so it does not change.' },
    airport: { changed: ['Strategy', 'Service'], added: ['Queue'], say: '<b>Airport queue.</b> Drivers waiting in the airport lot are served first come, first served, not nearest first. New: <b>AirportQueue</b>, a FIFO list of drivers who entered the airport zone (a set of cells). Changed: the <b>MatchStrategy</b> used for pickups inside that zone takes the head of the queue; <b>RideService</b> picks the strategy by pickup zone. The grid index still tracks the cars; the queue only decides the order.' },
    ratings: { changed: ['Driver', 'Strategy'], added: ['Rating'], say: '<b>Driver ratings.</b> New: <b>Rating</b> (stars, comment), one per side per trip, allowed only after Completed and only once. Changed: <b>Driver</b> keeps a sum and a count, updated atomically, so the average is cheap to read; the <b>MatchStrategy</b> filters below a minimum and may rank by rating as a tie-breaker. The trip state machine does not change.' }
  };
  var note = p37Note(k);
  function show(key) {
    var cs = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    cs.changed.forEach(function (id) { m[id] = 'active'; });
    cs.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['pool', 'Pool'], ['sched', 'Scheduled'], ['stops', 'Stops'], ['airport', 'Airport'], ['ratings', 'Ratings']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
