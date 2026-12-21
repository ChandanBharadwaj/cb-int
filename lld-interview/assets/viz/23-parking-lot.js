/* Widgets for pages/23-parking-lot.html
   p23-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p23-flows    four key flows as a sequence diagram (k.sequence + k.player): enter and get a
                ticket, pay and exit, lot full for a truck, lost ticket
   p23-sim      a lot of 3 levels x 8 typed spots with two entry gates: pick the spot strategy,
                send vehicles in, watch spots fill, the full-lot refusal and exits
   p23-fee      the fee calculator: entry time, length of stay, vehicle type and pricing rule,
                with the hour-by-hour breakdown
   p23-states   the ticket's lifecycle (k.stateMachine): pay, report lost, wait, exit
   p23-race     two entry gates and one free spot on two threads (k.sequence): check-then-set
                gives the spot twice; per-spot compare-and-set or one lock gives it once
   p23-ext      the class diagram with "what changes?" for six extensions
   P23 below is the same model as code/23-parking-lot/ParkingLot.java and
   code-py/23-parking-lot/parking_lot.py: the same layout, fit rule, strategies and fees
   (the widgets count whole rupees; the code stores paise), so the spots and fees the
   widgets show are the ones the Java and Python files assert. */

(function () {
  if (document.getElementById('p23-style')) return;
  var st = document.createElement('style');
  st.id = 'p23-style';
  st.textContent =
    '.p23-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    '.p23-cell rect{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.2;transition:fill .3s,stroke .3s}' +
    '.p23-cell.sp rect{stroke-dasharray:4 3}' +
    '.p23-cell.taken rect{fill:color-mix(in srgb,var(--v-done) 22%,var(--bg-card));stroke:var(--v-done)}' +
    '.p23-cell.last rect{fill:color-mix(in srgb,var(--v-active) 26%,var(--bg-card));stroke:var(--v-active);stroke-width:2.4}' +
    '.p23-cell.gone rect{fill:color-mix(in srgb,var(--v-compare) 18%,var(--bg-card));stroke:var(--v-compare);stroke-width:2.2}' +
    '.p23-ty{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p23-vh{fill:var(--text);font:800 15px var(--sans)}' +
    '.p23-lv{fill:var(--text-soft);font:700 14px var(--sans)}' +
    '.p23-gate{fill:var(--text);font:700 14px var(--sans)}' +
    '.p23-gate.on{fill:var(--accent)}' +
    '.p23-gbar{stroke:var(--border-strong);stroke-width:3;stroke-linecap:round}' +
    '.p23-gbar.on{stroke:var(--accent)}' +
    '.p23-refuse{fill:var(--v-bad);font:800 14px var(--sans)}' +
    '.p23-hr{fill:color-mix(in srgb,var(--f,var(--border)) 40%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1}' +
    '.p23-hr.s-dim{fill:var(--bg-inset);stroke:var(--border);opacity:.55}' +
    '.p23-hr.empty{fill:none;stroke:var(--border);stroke-dasharray:2 3;opacity:.6}' +
    '.p23-tk{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p23-bd{border:1.5px solid var(--border);background:var(--bg-inset);border-radius:9px;padding:8px 12px;font-size:.92rem;line-height:1.55;margin-top:6px}' +
    '.p23-bd .tot{font:800 1.15rem var(--sans);color:var(--text)}' +
    '.p23-bd ul{margin:4px 0 0 1.1em;padding:0}';
  document.head.appendChild(st);
})();

/* ===================================================================
   The model (mirrors ParkingLot.java)
   =================================================================== */
var P23 = (function () {
  var SPOT = {
    S: { name: 'small', size: 1, tag: 'S' },
    R: { name: 'regular', size: 2, tag: 'R' },
    L: { name: 'large', size: 3, tag: 'L' },
    E: { name: 'EV', size: 2, tag: 'EV', special: true },
    A: { name: 'accessible', size: 2, tag: 'Acc', special: true }
  };
  var KIND = {
    bike: { name: 'bike', letter: 'B', type: 'bike', size: 1 },
    car: { name: 'car', letter: 'C', type: 'car', size: 2 },
    truck: { name: 'truck', letter: 'T', type: 'truck', size: 3 },
    ev: { name: 'EV car', letter: 'E', type: 'car', size: 2, electric: true },
    permit: { name: 'car with a permit', letter: 'P', type: 'car', size: 2, permit: true }
  };
  var LAYOUT = ['ASSRRREL', 'SSRRRRLL', 'SRRRRREL'];
  var GATES = { A: 0, B: 9 };

  /* SpotType.fits: big enough, and allowed to use this kind of spot */
  function fits(code, v) {
    var t = SPOT[code];
    if (v.size > t.size) return false;
    if (code === 'E') return !!v.electric;
    if (code === 'A') return !!v.permit;
    return true;
  }
  var FINDERS = {
    nearest: { name: 'Nearest to gate', key: function (s, v, g) { return [s.level * 10 + Math.abs(s.pos - g), s.level, s.pos]; } },
    lowest: { name: 'Lowest level', key: function (s) { return [s.level, s.pos]; } },
    best: { name: 'Best fit', key: function (s, v) { return [SPOT[s.code].size - v.size, SPOT[s.code].special ? 0 : 1, s.level, s.pos]; } }
  };
  function cmp(a, b) { for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }
  function spots() {
    var out = [];
    LAYOUT.forEach(function (row, level) {
      row.split('').forEach(function (c, i) { out.push({ id: 'L' + level + '-' + (i + 1), level: level, pos: i + 1, code: c, holder: null }); });
    });
    return out;
  }
  /* the order the lot tries spots in: fitting spots only, sorted by the strategy */
  function order(all, v, finder, gatePos) {
    var f = FINDERS[finder];
    return all.filter(function (s) { return fits(s.code, v); })
      .sort(function (a, b) { return cmp(f.key(a, v, gatePos), f.key(b, v, gatePos)); });
  }
  function choose(all, v, finder, gatePos) {
    var o = order(all, v, finder, gatePos);
    for (var i = 0; i < o.length; i++) if (!o[i].holder) return o[i];
    return null;
  }

  /* fees, in whole rupees */
  var PER_HOUR = { bike: 10, car: 30, truck: 50 };
  var TARIFF = { bike: [20, 10, 100], car: [40, 30, 300], truck: [60, 50, 500] };   // first hour, later hour, daily cap
  var LOST = { bike: 100, car: 300, truck: 500 };
  function startedHours(min) { return Math.max(1, Math.ceil(min / 60)); }
  /* one entry per started hour: { cost, cls } so the widget can colour the hour */
  function hours(rule, type, entryMin, min) {
    var n = startedHours(min), out = [], i;
    if (rule === 'hour') { for (i = 0; i < n; i++) out.push({ cost: PER_HOUR[type], cls: 'compare' }); return out; }
    if (rule === 'peak') {
      for (i = 0; i < n; i++) {
        var hod = Math.floor(((entryMin + 60 * i) % 1440) / 60), peak = hod >= 8 && hod < 20;
        out.push({ cost: PER_HOUR[type] * (peak ? 2 : 1), cls: peak ? 'active' : 'compare', peak: peak });
      }
      return out;
    }
    var r = TARIFF[type], dayTotal = 0;
    for (i = 0; i < n; i++) {
      if (i % 24 === 0) dayTotal = 0;
      var raw = i === 0 ? r[0] : r[1], cost = Math.max(0, Math.min(raw, r[2] - dayTotal));
      dayTotal += cost;
      out.push({ cost: cost, cls: i === 0 ? 'active' : cost === 0 ? 'dim' : 'compare', capped: cost < raw });
    }
    return out;
  }
  function fee(rule, type, entryMin, min) { return hours(rule, type, entryMin, min).reduce(function (a, h) { return a + h.cost; }, 0); }
  function hm(min) { var h = Math.floor(min / 60), m = min % 60; return (h ? h + ' h' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' min' : ''); }
  function clock(min) { var d = Math.floor(min / 1440), x = min % 1440; return (d ? ['', 'next day ', 'day 3 ', 'day 4 '][d] || 'day ' + (d + 1) + ' ' : '') + ('0' + Math.floor(x / 60)).slice(-2) + ':' + ('0' + x % 60).slice(-2); }

  return { SPOT: SPOT, KIND: KIND, LAYOUT: LAYOUT, GATES: GATES, FINDERS: FINDERS, fits: fits, spots: spots, order: order, choose: choose,
    PER_HOUR: PER_HOUR, TARIFF: TARIFF, LOST: LOST, startedHours: startedHours, hours: hours, fee: fee, hm: hm, clock: clock };
})();

function p23Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

/* ===================================================================
   Class diagrams
   =================================================================== */
function p23CoreClasses() {
  return [
    { id: 'In', name: 'EntryGate', fields: ['- id, position'], methods: ['+ admit(v)'], x: 110, y: 40 },
    { id: 'Out', name: 'ExitGate', fields: ['- id'], methods: ['+ leave(id, method)'], x: 330, y: 40 },
    { id: 'Find', name: 'SpotFinder', kind: 'interface', methods: ['+ order(v, gate)'], x: 75, y: 190 },
    { id: 'Lot', name: 'ParkingLot', fields: ['- floors', '- active tickets', '- free per type'], methods: ['+ enter(v, gate)', '+ quote(id)', '+ pay(id, amt)', '+ exit(id)'], x: 220, y: 190 },
    { id: 'Fee', name: 'FeePolicy', kind: 'interface', methods: ['+ fee(t, exit)'], x: 365, y: 190 },
    { id: 'Floor', name: 'Floor', fields: ['- number', '- spots'], x: 75, y: 345 },
    { id: 'Tk', name: 'Ticket', fields: ['- id, entry time', '- status, paid'], methods: ['+ move(to)'], x: 220, y: 345 },
    { id: 'Pay', name: 'Payment', kind: 'record', fields: ['- amount', '- method'], x: 365, y: 345 },
    { id: 'Spot', name: 'Spot', fields: ['- id, level, type', '- ticket: atomic'], methods: ['+ tryOccupy(id)', '+ release(id)'], x: 75, y: 485 },
    { id: 'Veh', name: 'Vehicle', kind: 'record', fields: ['- plate, type', '- electric, permit'], x: 220, y: 485 },
    { id: 'VT', name: 'VehicleType', kind: 'enum', fields: ['BIKE, CAR, TRUCK'], x: 365, y: 485 },
    { id: 'ST', name: 'SpotType', kind: 'enum', fields: ['SMALL, REGULAR,', 'LARGE, EV,', 'ACCESSIBLE'], methods: ['+ fits(v)'], x: 75, y: 625 }
  ];
}
function p23CoreRelations() {
  return [
    { from: 'In', to: 'Lot', type: 'association', directed: true },
    { from: 'Out', to: 'Lot', type: 'association', directed: true },
    { from: 'Lot', to: 'Find', type: 'association', directed: true },
    { from: 'Lot', to: 'Fee', type: 'association', directed: true },
    { from: 'Lot', to: 'Floor', type: 'composition', toMult: '1..*' },
    { from: 'Lot', to: 'Tk', type: 'association', directed: true, toMult: '*' },
    { from: 'Floor', to: 'Spot', type: 'composition', toMult: '*' },
    { from: 'Tk', to: 'Spot', type: 'association', directed: true },
    { from: 'Tk', to: 'Veh', type: 'association', directed: true },
    { from: 'Tk', to: 'Pay', type: 'association', directed: true, toMult: '*' },
    { from: 'Veh', to: 'VT', type: 'association', directed: true },
    { from: 'Spot', to: 'ST', type: 'association', directed: true },
    { from: 'ST', to: 'Veh', type: 'dependency' },
    { from: 'Fee', to: 'Tk', type: 'dependency' }
  ];
}

DSA.viz('p23-classes', function (body, k) {
  var cd = k.classDiagram({ label: 'parking lot classes', classes: p23CoreClasses(), relations: p23CoreRelations(), maxBox: 200 });
  var ROLE = {
    Lot: ['ParkingLot', 'The one entry point. Both kinds of gate call it: <code>enter</code> at the entry, <code>quote</code>, <code>pay</code> and <code>exit</code> at the exit. It owns the floors, the map of active tickets and a free-spot count per spot type (what the display boards show). It holds one <b>SpotFinder</b> and one <b>FeePolicy</b> and does not care which.', ['Floor', 'Tk', 'Find', 'Fee', 'In', 'Out']],
    In: ['EntryGate', 'Runs on its own thread, one per physical gate. When a vehicle arrives it calls <code>lot.enter(vehicle, this)</code>, prints the ticket, or keeps the barrier down when the lot is full for that vehicle. It knows its position, because "nearest" means nearest to this gate.', ['Lot']],
    Out: ['ExitGate', 'Also one thread per gate. Scans the ticket, asks the lot for the amount due, takes the payment and asks the lot to open. It holds no money rules itself.', ['Lot', 'Pay']],
    Find: ['SpotFinder', 'A <b>strategy</b> for one decision: in which order to try the free spots. <code>NearestToGate</code>, <code>LowestLevel</code> and <code>BestFit</code> implement it. It does not decide what fits; <b>SpotType</b> does.', ['Lot', 'Spot']],
    Fee: ['FeePolicy', 'A <b>strategy</b> for the price: given a ticket and the exit time, return the fee in paise. <code>PerHourFee</code>, <code>TariffFee</code> (first hour, later hours, daily cap) and <code>PeakFee</code> implement it. The EV extension wraps any of them.', ['Lot', 'Tk']],
    Floor: ['Floor', 'A level of the building: a number and its spots. It has no rules of its own, which is fine: it groups spots for the boards ("Level 1: 3 free").', ['Lot', 'Spot']],
    Tk: ['Ticket', 'One stay: id, vehicle, spot, entry gate and time, how much was paid and when, and a <b>status</b> (active, paid, lost, exited). Every status change goes through one table of allowed moves.', ['Lot', 'Spot', 'Veh', 'Pay']],
    Pay: ['Payment', 'A value: ticket, amount in paise, method (cash, card, UPI) and time. One ticket can have two payments when the driver stays past the grace period and pays the difference.', ['Tk']],
    Spot: ['Spot', 'One parking space: id (L0-4 is level 0, position 4), level, position, type, and the id of the ticket parked in it. That field is an atomic reference, and <code>tryOccupy</code> is one compare-and-set, so two gates cannot both win it.', ['Floor', 'ST', 'Tk']],
    Veh: ['Vehicle', 'A value: number plate, type, and two flags, electric and permit. Not one subclass per vehicle type: the types differ only in size.', ['VT', 'Tk']],
    VT: ['VehicleType', 'BIKE, CAR, TRUCK, each with the size it needs (1, 2, 3).', ['Veh']],
    ST: ['SpotType', 'SMALL, REGULAR, LARGE, EV, ACCESSIBLE, each with the size it holds. <code>fits(vehicle)</code> is the whole fit rule, in one place: big enough, and an EV bay only for an electric car, an accessible bay only with a permit.', ['Spot', 'Veh']]
  };
  var note = p23Note(k);
  cd.onClass(function (id) {
    var r = ROLE[id], m = {};
    Object.keys(ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what it is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  note.say('Twelve types. The two gates call <b>ParkingLot</b>, which owns its floors (filled diamond: they live and die with the lot) and points to two strategies, <b>SpotFinder</b> and <b>FeePolicy</b>. A <b>Ticket</b> points to its spot, its vehicle and its payments. <b>SpotType</b> uses a Vehicle (dashed arrow) to answer "does it fit?". Tap a class to see its job.');
});

/* ===================================================================
   Key flows
   =================================================================== */
DSA.viz('p23-flows', function (body, k) {
  var FLOWS = {
    enter: {
      actors: [{ id: 'd', name: 'Driver' }, { id: 'g', name: 'EntryGate', short: 'Gate A' }, { id: 'l', name: 'ParkingLot', short: 'Lot' }, { id: 'f', name: 'SpotFinder', short: 'Finder' }, { id: 's', name: 'Spot L0-4', short: 'L0-4' }],
      intro: 'A car arrives at entry gate A at 09:00. The lot uses best fit.',
      msgs: [
        { from: 'd', to: 'g', text: 'arrive(car)', note: 'A car with plate KA01AB1234 stops at gate A. The gate\'s own thread handles it; gate B has a thread of its own running at the same time.' },
        { from: 'g', to: 'l', text: 'enter(car, A)', note: 'The gate calls the lot, the one entry point. It passes itself, because "nearest" means nearest to this gate.' },
        { from: 'l', to: 'f', text: 'order(car, A)', note: 'First the lot keeps only the spots where <code>SpotType.fits(car)</code> is true: 12 regular and 4 large (not small, not EV, not accessible). Then it asks the strategy in which order to try them.' },
        { from: 'f', to: 'l', text: 'L0-4, L0-5, …', kind: 'return', note: 'Best fit puts the regular spots first (no wasted size), then the large ones, each by level and position. L0-4 is the first regular spot on level 0.' },
        { from: 'l', to: 's', text: 'tryOccupy(T1)', note: 'One atomic compare-and-set: "if the spot holds no ticket, make it hold T1". If another gate had won L0-4 a moment earlier, this returns false and the lot tries L0-5.' },
        { from: 's', to: 'l', text: 'true', kind: 'return', note: 'Won. From now on no other gate can take L0-4 until T1 leaves.' },
        { from: 'l', to: 'l', text: 'ticket T1, free − 1', kind: 'self', note: 'The lot creates Ticket T1 (car, L0-4, gate A, 09:00, active), stores it in the map of active tickets and lowers the regular free count from 12 to 11. The display boards read that count.' },
        { from: 'l', to: 'g', text: 'T1 · L0-4', kind: 'return', note: 'The ticket goes back to the gate.' },
        { from: 'g', to: 'd', text: 'ticket, barrier up', kind: 'return', note: 'The gate prints "T1, level 0, spot 4, 09:00" and lifts the barrier.' }
      ]
    },
    exit: {
      actors: [{ id: 'd', name: 'Driver' }, { id: 'g', name: 'ExitGate', short: 'Exit' }, { id: 'l', name: 'ParkingLot', short: 'Lot' }, { id: 'f', name: 'FeePolicy', short: 'Fees' }, { id: 's', name: 'Spot L0-4', short: 'L0-4' }],
      intro: 'The same car leaves at 11:15, 2 h 15 min later. The lot uses the tariff: ₹40 first hour, ₹30 each later hour, ₹300 a day at most.',
      msgs: [
        { from: 'd', to: 'g', text: 'scan(T1)', note: 'The driver scans ticket T1 at the exit gate (or at a pay station before walking to the car; the calls are the same).' },
        { from: 'g', to: 'l', text: 'quote(T1)', note: 'The gate asks how much is due now. The lot reads the time from its injected clock: 11:15.' },
        { from: 'l', to: 'f', text: 'fee(T1, 11:15)', note: 'The lot hands the ticket and the exit time to its FeePolicy. It does not know the price rules.' },
        { from: 'f', to: 'l', text: '₹100', kind: 'return', note: '135 minutes is 3 started hours (135 ÷ 60, rounded up): ₹40 + ₹30 + ₹30 = ₹100. Below the ₹300 cap.' },
        { from: 'l', to: 'g', text: 'due ₹100', kind: 'return', note: 'Nothing has changed yet: a quote only reads.' },
        { from: 'g', to: 'd', text: 'show ₹100', kind: 'return', note: 'The screen shows ₹100 and the ways to pay.' },
        { from: 'd', to: 'g', text: 'pay by UPI', note: 'The driver pays. The payment provider is outside this design; the gate gets "₹100 received".' },
        { from: 'g', to: 'l', text: 'pay(T1, ₹100)', note: 'The lot checks the amount equals what is due right now, records the payment and moves T1 from active to <b>paid</b>. A different amount is refused, so the driver pays exactly what was shown.' },
        { from: 'l', to: 'g', text: 'receipt', kind: 'return', note: 'A Payment record: T1, ₹100, UPI, 11:15.' },
        { from: 'g', to: 'l', text: 'exit(T1)', note: 'Exit is allowed only for a paid ticket inside its 15-minute grace period. T1 moves from paid to <b>exited</b>; a second gate trying the same ticket now fails.' },
        { from: 'l', to: 's', text: 'release(T1)', note: 'The spot goes back to empty, but only if it still holds T1 (another compare-and-set), and the regular free count goes from 11 to 12.' },
        { from: 's', to: 'l', text: 'free', kind: 'return', note: 'L0-4 is free for the next car.' },
        { from: 'l', to: 'g', text: 'open', kind: 'return', note: 'The lot tells the gate to open.' },
        { from: 'g', to: 'd', text: 'barrier up', kind: 'return', note: 'The car leaves. The ticket stays in the records as exited, which is what the reports and any dispute use later.' }
      ]
    },
    full: {
      actors: [{ id: 'd', name: 'Driver' }, { id: 'g', name: 'EntryGate', short: 'Gate B' }, { id: 'l', name: 'ParkingLot', short: 'Lot' }, { id: 'f', name: 'SpotFinder', short: 'Finder' }, { id: 's', name: 'Large spots', short: 'Large' }],
      intro: 'All four large spots hold trucks. A fifth truck arrives at gate B; 12 regular spots are still free.',
      msgs: [
        { from: 'd', to: 'g', text: 'arrive(truck)', note: 'A truck stops at gate B.' },
        { from: 'g', to: 'l', text: 'enter(truck, B)', note: 'The gate asks the lot for a spot, as for any vehicle.' },
        { from: 'l', to: 'f', text: 'order(truck, B)', note: 'Only large spots fit a truck, so after the fit filter the list has four spots.' },
        { from: 'f', to: 'l', text: 'L0-8, L1-7, …', kind: 'return', note: 'The four large spots in best-fit order.' },
        { from: 'l', to: 's', text: 'tryOccupy × 4', note: 'The lot tries each one. Each compare-and-set fails, because each spot holds a ticket.' },
        { from: 's', to: 'l', text: 'false × 4', kind: 'return', note: 'No spot won. The regular spots were never tried: the fit rule removed them before the strategy saw the list.' },
        { from: 'l', to: 'l', text: 'LotFull(truck)', kind: 'self', note: 'The lot gives back the plate it reserved for this entry and throws <code>LotFullException</code>. No ticket exists, so nothing needs undoing.' },
        { from: 'l', to: 'g', text: 'full', kind: 'return', note: 'The gate catches it. "Full" here means "full for this vehicle", not "every spot taken".' },
        { from: 'g', to: 'd', text: 'FULL: trucks', kind: 'return', note: 'The barrier stays down and the sign says the lot is full for trucks. Better still, the board at the road already said "Large: 0", read from the free count, so the truck never queued.' }
      ]
    },
    lost: {
      actors: [{ id: 'd', name: 'Driver' }, { id: 'a', name: 'Attendant', short: 'Staff' }, { id: 'l', name: 'ParkingLot', short: 'Lot' }, { id: 'f', name: 'FeePolicy', short: 'Fees' }, { id: 'g', name: 'ExitGate', short: 'Exit' }],
      intro: 'A car parked two hours ago. The driver has lost the ticket.',
      msgs: [
        { from: 'd', to: 'a', text: 'lost my ticket', note: 'The driver goes to the attendant. The attendant checks the registration papers against the car.' },
        { from: 'a', to: 'l', text: 'reportLost(plate)', note: 'The lot finds the active ticket from the number plate (it keeps a map from plate to ticket) and moves it from active to <b>lost</b>.' },
        { from: 'l', to: 'a', text: 'T9, lost', kind: 'return', note: 'Ticket T9, entered two hours ago.' },
        { from: 'a', to: 'l', text: 'quote(T9)', note: 'The attendant asks what is due.' },
        { from: 'l', to: 'f', text: 'fee(T9, now)', note: 'The normal fee first.' },
        { from: 'f', to: 'l', text: '₹70', kind: 'return', note: 'Two started hours: ₹40 + ₹30.' },
        { from: 'l', to: 'l', text: 'max(₹70, ₹300)', kind: 'self', note: 'This page\'s rule for a lost ticket: the larger of the fee so far and a fixed lost-ticket fee (here one day\'s cap, ₹300). It stops "I lost it" being cheaper than a ticket that shows a long stay.' },
        { from: 'l', to: 'a', text: 'due ₹300', kind: 'return', note: 'The amount due.' },
        { from: 'a', to: 'l', text: 'pay(T9, ₹300)', note: 'The driver pays; lost moves to <b>paid</b>, with the same grace period as any paid ticket.' },
        { from: 'l', to: 'a', text: 'receipt', kind: 'return', note: 'The receipt is the driver\'s proof at the barrier.' },
        { from: 'a', to: 'g', text: 'open for T9', note: 'The attendant opens the exit for T9 (in many lots the receipt carries a code the gate reads).' },
        { from: 'g', to: 'l', text: 'exit(T9)', note: 'Paid → exited, and the spot is released as in a normal exit.' }
      ]
    }
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['enter', 'Enter'], ['exit', 'Pay and exit'], ['full', 'Lot full'], ['lost', 'Lost ticket']], 'enter', function (v) { load(v); }, {
    name: 'Enter / Pay and exit / Lot full / Lost ticket',
    help: 'Picks which flow the diagram plays. Enter and Lot full start the same way and split at the spot claim; Pay and exit and Lost ticket split at how the amount due is worked out.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    var F = FLOWS[key];
    seq = k.sequence({ label: 'parking lot flow', actors: F.actors, messages: F.msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: F.intro + ' Press play, or step with the arrows.' }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('enter');
});

/* ===================================================================
   The lot simulator
   =================================================================== */
DSA.viz('p23-sim', function (body, k) {
  var CW = 48, CH = 50, X0 = 44, ROWH = 62, TOP = 6;
  var lot, cars, tick, turned, nums, last, gone, finder = 'best', gate = 'A', rnd;
  var svg = k.s('svg', { viewBox: '0 0 440 ' + (TOP + 3 * ROWH + 34), role: 'img', 'aria-label': 'parking lot with three levels of spots' });
  var board = k.vars({ flash: false }), next = k.vars({ flash: false });
  var note = p23Note(k);
  function fresh() {
    lot = P23.spots(); cars = []; tick = 9 * 60; turned = 0; nums = { B: 0, C: 0, T: 0, E: 0, P: 0 }; last = null; gone = null; rnd = k.rng(23);
  }
  fresh();
  var refuseText = null;
  function rowY(level) { return TOP + (2 - level) * ROWH; }
  function draw() {
    svg.textContent = '';
    [2, 1, 0].forEach(function (level) {
      var y = rowY(level);
      var lv = k.s('text', { class: 'p23-lv', x: 18, y: y + CH / 2 + 5, 'text-anchor': 'middle' }); lv.textContent = 'L' + level;
      svg.appendChild(lv);
    });
    lot.forEach(function (s) {
      var x = X0 + (s.pos - 1) * CW, y = rowY(s.level), t = P23.SPOT[s.code];
      var cls = 'p23-cell' + (t.special ? ' sp' : '') + (s.holder ? (s === last ? ' last' : ' taken') : (s === gone ? ' gone' : ''));
      var g = k.s('g', { class: cls });
      g.appendChild(k.s('title', { text: s.id + ': ' + t.name + ' spot' + (s.holder ? ', holds ' + s.holder.label + ' (' + s.holder.kind.name + ', came in at gate ' + s.holder.gate + ')' : ', free') }));
      g.appendChild(k.s('rect', { x: x + 2, y: y, width: CW - 4, height: CH, rx: 6 }));
      var ty = k.s('text', { class: 'p23-ty', x: x + CW / 2, y: y + 16, 'text-anchor': 'middle' }); ty.textContent = t.tag;
      g.appendChild(ty);
      if (s.holder) { var vh = k.s('text', { class: 'p23-vh', x: x + CW / 2, y: y + 39, 'text-anchor': 'middle' }); vh.textContent = s.holder.label; g.appendChild(vh); }
      svg.appendChild(g);
    });
    var gy = rowY(0) + CH + 8;
    [['A', X0 + 2, 'start'], ['B', X0 + 8 * CW - 2, 'end']].forEach(function (gt) {
      var on = gate === gt[0];
      svg.appendChild(k.s('line', { class: 'p23-gbar' + (on ? ' on' : ''), x1: gt[0] === 'A' ? X0 + 2 : X0 + 8 * CW - 62, x2: gt[0] === 'A' ? X0 + 62 : X0 + 8 * CW - 2, y1: gy, y2: gy }));
      var t = k.s('text', { class: 'p23-gate' + (on ? ' on' : ''), x: gt[1], y: gy + 18, 'text-anchor': gt[2] }); t.textContent = (gt[0] === 'A' ? '▲ ' : '') + 'Gate ' + gt[0] + (gt[0] === 'B' ? ' ▲' : '');
      svg.appendChild(t);
    });
    if (refuseText) { var rf = k.s('text', { class: 'p23-refuse', x: 220 + 22, y: gy + 18, 'text-anchor': 'middle' }); rf.textContent = refuseText; svg.appendChild(rf); }
    var free = {};
    Object.keys(P23.SPOT).forEach(function (c) { free[c] = [0, 0]; });
    lot.forEach(function (s) { free[s.code][1]++; if (!s.holder) free[s.code][0]++; });
    board.set({ small: free.S[0] + '/' + free.S[1], regular: free.R[0] + '/' + free.R[1], large: free.L[0] + '/' + free.L[1], EV: free.E[0] + '/' + free.E[1], accessible: free.A[0] + '/' + free.A[1], 'turned away': turned });
    var pre = {};
    ['bike', 'car', 'truck'].forEach(function (kd) { var s = P23.choose(lot, P23.KIND[kd], finder, P23.GATES[gate]); pre['next ' + kd] = s ? s.id : 'full'; });
    next.set(pre);
  }
  function arrive(kind, at, quiet) {
    var v = P23.KIND[kind], g = at || gate, s = P23.choose(lot, v, finder, P23.GATES[g]);
    tick += 6; gone = null;
    if (!s) {
      turned++; refuseText = 'FULL: ' + v.name; last = null;
      if (!quiet) {
        var fitFree = lot.filter(function (x) { return !x.holder; });
        var why = kind === 'truck' ? 'A truck fits only a large spot, and every large spot is taken' + (fitFree.length ? ', even though ' + fitFree.length + ' other spots are free' : '') + '.' :
          kind === 'ev' ? 'An EV car fits an EV bay, a regular or a large spot; all are taken.' :
          kind === 'permit' ? 'A permit car fits the accessible bay, a regular or a large spot; all are taken.' :
          'Every spot that fits a ' + v.name + ' is taken.';
        draw();
        note.say('<b>Refused at gate ' + g + '.</b> ' + why + ' The lot throws <code>LotFullException</code>; no ticket is printed and the barrier stays down.');
      }
      return null;
    }
    nums[v.letter]++;
    var car = { label: v.letter + nums[v.letter], kind: v, gate: g, at: tick };
    s.holder = car; cars.push({ car: car, spot: s }); last = s; refuseText = null;
    if (!quiet) {
      draw();
      var t = P23.SPOT[s.code], why;
      if (finder === 'best') why = t.size > v.size ? 'No ' + (v.size === 1 ? 'small' : 'regular-size') + ' spot that fits is free, so best fit takes the next size up.' : (t.special ? 'Best fit gives a vehicle that may use a special bay that bay first.' : 'Best fit picks the smallest spot that fits, then the lowest level and position.');
      else if (finder === 'lowest') why = 'Lowest level picks the first fitting spot on the lowest level, whatever its size' + (t.size > v.size ? ': a ' + t.name + ' spot is used by a ' + v.name + '.' : '.');
      else why = 'Nearest picks the shortest walk from gate ' + g + (t.size > v.size ? ', even though a ' + t.name + ' spot is bigger than a ' + v.name + ' needs.' : '.');
      note.say('<b>' + car.label + '</b> (' + v.name + ') at gate ' + g + ' → <b>' + s.id + '</b>, a ' + t.name + ' spot. ' + why);
    }
    return s;
  }
  function leave(which) {
    if (!cars.length) { note.say('The lot is empty: nobody to leave.'); return; }
    var i = which === 'oldest' ? 0 : Math.floor(rnd() * cars.length), x = cars.splice(i, 1)[0];
    tick += 6;
    var stay = tick - x.car.at, fee = P23.fee('tariff', x.car.kind.type, x.car.at, stay);
    x.spot.holder = null; gone = x.spot; last = null; refuseText = null;
    draw();
    note.say('<b>' + x.car.label + '</b> leaves ' + x.spot.id + ' after ' + P23.hm(stay) + ' and pays ₹' + fee + ' (' + P23.startedHours(stay) + ' started hour' + (P23.startedHours(stay) > 1 ? 's' : '') + ' on the tariff). The spot is free again and the ' + P23.SPOT[x.spot.code].name + ' count on the board goes up by one.');
  }
  function rush() {
    var kinds = [], ok = 0, no = [];
    for (var i = 0; i < 10; i++) {
      var r = rnd(), kd = r < 0.2 ? 'bike' : r < 0.7 ? 'car' : r < 0.85 ? 'truck' : r < 0.95 ? 'ev' : 'permit';
      kinds.push(kd);
      if (arrive(kd, i % 2 ? 'B' : 'A', true)) ok++; else no.push(P23.KIND[kd].name);
    }
    draw();
    note.say('<b>Rush:</b> ten vehicles, alternating gates A and B: ' + ok + ' parked' + (no.length ? ', ' + no.length + ' turned away (' + no.join(', ') + ')' : '') + '. In the real lot both gates run at once on their own threads; the <a href="#concurrency">concurrency section</a> shows why they never get the same spot.');
  }
  var stratSeg = k.seg([['best', 'Best fit'], ['lowest', 'Lowest level'], ['nearest', 'Nearest to gate']], finder, function (v) {
    finder = v; draw();
    note.say('From now on the gates use <b>' + P23.FINDERS[v].name + '</b>. Cars already parked stay where they are. ' + {
      best: 'Smallest spot that fits first, so large spots stay free for trucks.',
      lowest: 'Ground floor first: fewer cars on the ramps, but a car takes the large spot on L0 before a regular one on L1.',
      nearest: 'Shortest walk: drivers like it, but from gate B the nearest spot is the large one at L0-8, so a bike can take a truck\'s spot.'
    }[v]);
  }, { name: 'Spot strategy', help: 'Swaps the SpotFinder the lot uses. The "next" chips show at once where a bike, a car and a truck would go now; send a few vehicles to see each rule fill the lot differently.' });
  var gateSeg = k.seg([['A', 'Gate A'], ['B', 'Gate B']], gate, function (v) { gate = v; draw(); note.say('New arrivals now come in at <b>gate ' + v + '</b>, at the ' + (v === 'A' ? 'left' : 'right') + ' end of level 0. Only "nearest to gate" cares which gate it is.'); },
    { name: 'Gate A / Gate B', help: 'Chooses the entry gate for the next arrivals. Gate A is at the left end of level 0, gate B at the right end; the nearest-to-gate strategy gives different spots from each.' });
  var arriveRow = k.tools();
  [['bike', 'Bike'], ['car', 'Car'], ['truck', 'Truck'], ['ev', 'EV car'], ['permit', 'Permit car']].forEach(function (b) { arriveRow.appendChild(k.button(b[1], function () { arrive(b[0]); })); });
  arriveRow.appendChild(k.button('Rush ×10', rush));
  k.explain('Bike / Car / Truck / EV car / Permit car / Rush ×10', 'Sends one vehicle to the chosen gate; the lot filters the spots it fits, sorts them with the strategy and takes the first free one, or refuses it (FULL). An EV car may also use an EV bay, a permit car the accessible bay. Rush sends ten random vehicles, alternating the two gates.', arriveRow);
  var leaveRow = k.tools();
  leaveRow.appendChild(k.button('Oldest leaves', function () { leave('oldest'); }));
  leaveRow.appendChild(k.button('Random leaves', function () { leave('random'); }));
  leaveRow.appendChild(k.button('Reset', function () { fresh(); refuseText = null; draw(); note.say(START); }));
  k.explain('Oldest leaves / Random leaves', 'One parked vehicle pays and drives out: the earliest arrival, or a random one. Its spot turns free (blue outline) and the board count goes up. Each action moves the lot clock on by 6 minutes, so the fee in the caption grows with the stay. Reset empties the lot.', leaveRow);
  var START = 'An empty lot: three levels of eight spots. S small, R regular, L large, EV and Acc (accessible, dashed) are kept for vehicles that may use them. Send a few cars in, then a truck or two. Then switch to <b>Nearest to gate</b>, pick gate B, and send a bike.';
  body.appendChild(k.tools(stratSeg, gateSeg));
  body.appendChild(arriveRow);
  body.appendChild(leaveRow);
  body.appendChild(k.stage(svg));
  body.appendChild(k.h('div', { class: 'p23-sub', text: 'Display board: free / total' }));
  body.appendChild(board.el);
  body.appendChild(k.h('div', { class: 'p23-sub', text: 'Where the next arrival at this gate would go' }));
  body.appendChild(next.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'just parked'], ['done', 'occupied'], ['compare', 'just left']]));
  draw();
  note.say(START);
});

/* ===================================================================
   The fee calculator
   =================================================================== */
DSA.viz('p23-fee', function (body, k) {
  var entry = 18, stay = 9, type = 'car', rule = 'tariff';   // entry in half hours (09:00); stay in 15-minute steps
  var svg = k.s('svg', { viewBox: '0 0 440 120', role: 'img', 'aria-label': 'one box per started hour' });
  var vars = k.vars(), bd = k.h('div', { class: 'p23-bd' }), legendHolder = k.h('div');
  var note = p23Note(k);
  function minutes() { return stay === 0 ? 5 : stay * 15; }
  function update() {
    var em = entry * 30, min = minutes(), hs = P23.hours(rule, type, em, min), total = 0, n = hs.length;
    hs.forEach(function (h) { total += h.cost; });
    var rows = Math.max(1, Math.ceil(n / 24)), CW = 16, X0 = 52, RH = 30, Y0 = 26;
    svg.setAttribute('viewBox', '0 0 440 ' + (Y0 + rows * RH + 4));
    svg.textContent = '';
    [0, 6, 12, 18].forEach(function (c) {
      var t = k.s('text', { class: 'p23-tk', x: X0 + c * CW, y: 15, 'text-anchor': 'start' }); t.textContent = P23.clock((em + c * 60) % 1440).slice(-5);
      svg.appendChild(t);
    });
    for (var r = 0; r < rows; r++) {
      var lab = k.s('text', { class: 'p23-tk', x: 0, y: Y0 + r * RH + 17 }); lab.textContent = 'Day ' + (r + 1);
      svg.appendChild(lab);
      for (var c = 0; c < 24; c++) {
        var i = r * 24 + c, h = hs[i];
        var rect = k.s('rect', { class: 'p23-hr' + (h ? ' s-' + h.cls : ' empty'), x: X0 + c * CW + 1, y: Y0 + r * RH, width: CW - 2, height: RH - 6, rx: 3 });
        if (h) rect.appendChild(k.s('title', { text: 'hour ' + (i + 1) + ' (' + P23.clock(em + 60 * i).slice(-5) + '): ₹' + h.cost }));
        svg.appendChild(rect);
      }
    }
    var T = P23.TARIFF[type], line;
    if (rule === 'hour') {
      line = '<li>' + n + ' started hour' + (n > 1 ? 's' : '') + ' × ₹' + P23.PER_HOUR[type] + ' = ₹' + total + '</li><li>No cap: a long stay keeps adding ₹' + P23.PER_HOUR[type] + ' an hour.</li>';
    } else if (rule === 'peak') {
      var pk = hs.filter(function (h) { return h.peak; }).length;
      line = '<li>' + pk + ' hour' + (pk === 1 ? '' : 's') + ' starting 08:00 to 19:59 (busy) × ₹' + 2 * P23.PER_HOUR[type] + '</li><li>' + (n - pk) + ' other hour' + (n - pk === 1 ? '' : 's') + ' × ₹' + P23.PER_HOUR[type] + '</li><li>Total ₹' + total + '</li>';
    } else {
      var days = [];
      for (var d = 0; d * 24 < n; d++) {
        var part = hs.slice(d * 24, d * 24 + 24), raw = d === 0 ? T[0] + (part.length - 1) * T[1] : part.length * T[1];
        days.push('<li>Day ' + (d + 1) + ': ' + part.length + ' h = ' + (d === 0 ? '₹' + T[0] + ' + ' + (part.length - 1) + ' × ₹' + T[1] : part.length + ' × ₹' + T[1]) + ' = ₹' + raw + (raw > T[2] ? ', capped at <b>₹' + T[2] + '</b>' : '') + '</li>');
      }
      line = days.join('');
    }
    bd.innerHTML = '<div>In at <b>' + P23.clock(em) + '</b>, out at <b>' + P23.clock(em + min) + '</b>: ' + P23.hm(min) + '. Started hours: ' + n + (min % 60 ? ' (' + min + ' ÷ 60 rounded up)' : '') + '.</div><ul>' + line + '</ul><div class="tot">Fee ₹' + total + '</div>';
    vars.set({ minutes: min, 'started hours': n, fee: '₹' + total, 'in paise': total * 100 });
    legendHolder.textContent = '';
    legendHolder.appendChild(rule === 'tariff' ? k.legend([['active', 'first hour'], ['compare', 'later hour'], ['dim', 'free: cap reached']]) :
      rule === 'peak' ? k.legend([['active', 'busy hour (×2)'], ['compare', 'quiet hour']]) : k.legend([['compare', 'one started hour']]));
    var say;
    if (min % 60 && min > 60 && min % 60 <= 15) say = 'Only ' + (min % 60) + ' minutes into hour ' + n + ', and it is charged in full. That is the rounding up: <code>(minutes + 59) / 60</code> in integer arithmetic.';
    else if (rule === 'tariff' && hs.some(function (h) { return h.cls === 'dim'; })) say = 'The cap is reached: the faded hours cost nothing. A car parked all day pays ₹' + T[2] + ' a day, not ₹' + (T[0] + 23 * T[1]) + '.';
    else if (rule === 'hour' && n > 10) say = 'Per started hour has no cap: ' + n + ' hours cost ₹' + total + '. Switch to the tariff rule to see the daily cap.';
    else if (rule === 'peak') say = 'Each hour is priced by the clock time it starts at. Move the entry time and the same stay costs a different amount: that is time-of-day pricing, the simplest form of dynamic pricing.';
    else say = 'The fee is worked out from two integers, minutes and a rate in rupees (paise in the code), so there is no rounding error. Drag the stay past a full hour to see the next hour start.';
    note.say(say);
  }
  var sEntry = k.slider({ label: 'In at', min: 0, max: 47, value: entry, fmt: function (v) { return P23.clock(v * 30); }, on: function (v) { entry = v; update(); },
    help: 'Sets the clock time the vehicle comes in. It changes the fee only for the peak-hours rule, where an hour that starts between 08:00 and 20:00 costs double.' });
  var sStay = k.slider({ label: 'Stays', min: 0, max: 288, value: stay, fmt: function (v) { return P23.hm(v === 0 ? 5 : v * 15); }, on: function (v) { stay = v; update(); },
    help: 'Sets how long the vehicle stays, from 5 minutes to 3 days in 15-minute steps. Each box is one started hour, so a box appears as soon as a new hour begins.' });
  var vSeg = k.seg([['bike', 'Bike'], ['car', 'Car'], ['truck', 'Truck']], type, function (v) { type = v; update(); },
    { name: 'Bike / Car / Truck', help: 'Picks the vehicle type. Every rule keeps a rate per type (bike ₹10, car ₹30, truck ₹50 an hour; tariff first hours ₹20, ₹40, ₹60; caps ₹100, ₹300, ₹500), so the same stay costs a different amount.' });
  var rSeg = k.seg([['hour', 'Per started hour'], ['tariff', 'First hour + cap'], ['peak', 'Peak hours']], rule, function (v) { rule = v; update(); },
    { name: 'Pricing rule', help: 'Swaps the FeePolicy: page 02\'s rate per started hour; a tariff with a dearer first hour, cheaper later hours and a cap per 24 hours; or a rule where busy hours cost double. The lot code does not change, only the policy object it was built with.' });
  body.appendChild(k.tools(sEntry, sStay));
  body.appendChild(k.tools(vSeg));
  body.appendChild(k.tools(rSeg));
  body.appendChild(k.stage(svg));
  body.appendChild(legendHolder);
  body.appendChild(vars.el);
  body.appendChild(bd);
  body.appendChild(note);
  update();
});

/* ===================================================================
   The ticket's lifecycle
   =================================================================== */
DSA.viz('p23-states', function (body, k) {
  var now = 40, paid = 0, paidAt = -1, lost = false;
  function due() { var f = P23.fee('tariff', 'car', 0, now); if (lost) f = Math.max(f, P23.LOST.car); return Math.max(0, f - paid); }
  var sm = k.stateMachine({
    label: 'ticket lifecycle',
    states: [
      { id: 'active', name: 'Active', x: 90, y: 50, initial: true },
      { id: 'paid', name: 'Paid', x: 350, y: 50 },
      { id: 'lost', name: 'Lost', x: 90, y: 240 },
      { id: 'exited', name: 'Exited', x: 350, y: 240, final: true }
    ],
    transitions: [
      { from: 'active', to: 'paid', event: 'pay', action: function () { paid += due(); paidAt = now; } },
      { from: 'paid', to: 'active', event: 'grace', guardText: '> 15 min' },
      { from: 'active', to: 'lost', event: 'lose', action: function () { lost = true; } },
      { from: 'lost', to: 'paid', event: 'pay', action: function () { paid += due(); paidAt = now; } },
      { from: 'paid', to: 'exited', event: 'exit' }
    ]
  });
  var vars = k.vars();
  function upd() {
    var st = sm.current();
    vars.set({ 'parked for': P23.hm(now), status: sm.name(st), paid: '₹' + paid, 'due now': st === 'paid' || st === 'exited' ? '₹0' : '₹' + due() });
  }
  sm.on(function (res) { if (res.reset) { now = 40; paid = 0; paidAt = -1; lost = false; } upd(); });   // before the caption is written
  var sb = k.stateButtons(sm, [['pay', 'Pay'], ['lose', 'Report lost'], ['exit', 'Exit']], {
    name: 'Pay / Report lost / Exit',
    help: 'Sends that event to the ticket. If the current state has an arrow for it, the ticket follows the arrow; if not, the state flashes red and the caption says why. Exit before paying is the refusal to try first. Reset starts a new car at 40 minutes.',
    say: function (res) {
      if (res.reset) return 'A car has been parked for 40 minutes. Its ticket is <b>Active</b>: ₹' + due() + ' is due. Try <b>Exit</b> first.';
      if (!res.ok) {
        if (res.event === 'exit') return '<b>Refused.</b> No "exit" arrow from ' + sm.name(res.from) + ': the barrier stays shut until the ticket is paid. ' + (sm.current() === 'exited' ? '' : '₹' + due() + ' is due.');
        if (res.event === 'pay') return '<b>Refused.</b> No "pay" arrow from ' + sm.name(res.from) + ': there is nothing to pay. A double tap on the pay button cannot charge twice.';
        if (res.event === 'lose') return '<b>Refused.</b> No "lose" arrow from ' + sm.name(res.from) + '. This design reports a lost ticket only before paying; a paid driver shows the receipt.';
        return '<b>Refused.</b> ' + res.reason + '.';
      }
      if (res.event === 'pay') return '<b>Paid ₹' + paid + '</b> at ' + P23.hm(now) + '. ' + sm.name(res.from) + ' → <b>Paid</b>. The driver now has 15 minutes to reach the exit. Try <b>Wait 20 min</b>.';
      if (res.event === 'lose') return '<b>Reported lost.</b> Active → <b>Lost</b>. The due amount is now the larger of the fee so far and the ₹' + P23.LOST.car + ' lost-ticket fee: ₹' + due() + '.';
      if (res.event === 'exit') return '<b>Barrier up.</b> Paid → <b>Exited</b>, the final state. The spot is released; any later event on this ticket is refused.';
      if (res.event === 'grace') return '<b>Grace period over.</b> The car was still inside 20 minutes after paying, so Paid → <b>Active</b> again, and ₹' + due() + ' more is due for the extra time.';
      return '';
    }
  });
  var wait = k.button('Wait 20 min', function () {
    var st = sm.current();
    if (st === 'exited') { sb.note.firstChild.innerHTML = 'The car has left; time no longer matters for this ticket.'; return; }
    now += 20;
    if (st === 'paid' && now - paidAt > 15) { sm.fire('grace'); return; }
    upd();
    sb.note.firstChild.innerHTML = '20 minutes pass. The car has been parked for ' + P23.hm(now) + '; ₹' + due() + ' is due now (tariff for a car: ₹40 first hour, ₹30 each later hour).';
  }, null, 'Moves the clock on by 20 minutes. Active and Lost tickets owe more as hours start; a Paid ticket whose 15-minute grace period runs out goes back to Active. The grace arrow is fired by the clock, not by a button.');
  var waitRow = k.tools(wait);
  body.appendChild(sb.row);
  body.appendChild(waitRow);
  body.appendChild(k.stage(sm.el));
  body.appendChild(vars.el);
  body.appendChild(sb.note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused'], ['done', 'final state']]));
  upd();
});

/* ===================================================================
   The two-gate race
   =================================================================== */
DSA.viz('p23-race', function (body, k) {
  var ACT = [{ id: 'a', name: 'Gate A thread', short: 'Gate A' }, { id: 's4', name: 'Spot L0-4', short: 'L0-4' }, { id: 's5', name: 'Spot L0-5', short: 'L0-5' }, { id: 'b', name: 'Gate B thread', short: 'Gate B' }];
  function st(s4, s5, t, free) { return { s4: s4, s5: s5, t: t, free: free }; }
  var RUNS = {
    none: [
      { from: 'a', to: 's4', text: 'isFree()', v: st('-', '-', [], 12), note: 'Gate A\'s thread is parking car KA01. Best fit says try L0-4 first. It checks the spot.' },
      { from: 's4', to: 'a', text: 'true', kind: 'return', v: st('-', '-', [], 12), note: 'L0-4 is free. Gate A has not written anything yet.' },
      { from: 'b', to: 's4', text: 'isFree()', v: st('-', '-', [], 12), note: 'At the same moment gate B\'s thread parks car KA02. Same strategy, same order: it checks L0-4 too.' },
      { from: 's4', to: 'b', text: 'true', kind: 'return', v: st('-', '-', [], 12), note: 'Still free, because A\'s write has not happened. Both threads have now decided on L0-4.' },
      { from: 'a', to: 's4', text: 'ticket = T1', v: st('T1', '-', [], 12), note: 'Gate A writes its ticket into the spot.' },
      { from: 'b', to: 's4', text: 'ticket = T2', v: st('T2', '-', [], 12), note: 'Gate B writes its ticket too, over A\'s. Nothing complains: it is a plain field.' },
      { from: 'a', to: 'a', text: 'print T1: L0-4', kind: 'self', v: st('T2', '-', ['T1 → L0-4'], 11), note: 'Gate A prints T1 for L0-4 and lowers the free count.' },
      { from: 'b', to: 'b', text: 'print T2: L0-4', kind: 'self', v: st('T2', '-', ['T1 → L0-4', 'T2 → L0-4'], 10), note: 'Gate B prints T2 for L0-4 as well. Two cars drive to one spot; the board says 10 regular spots are free when 11 are. This is the <b>check-then-act</b> race: the check and the act are two steps, and another thread got in between.' }
    ],
    cas: [
      { from: 'a', to: 's4', text: 'CAS(null → T1)', v: st('-', '-', [], 12), note: 'Gate A asks L0-4 for one atomic step: "if you hold no ticket, hold T1, and tell me if that worked". That is compare-and-set (CAS).' },
      { from: 's4', to: 'a', text: 'true', kind: 'return', v: st('T1', '-', [], 12), note: 'The spot was empty, so it now holds T1. Gate A won.' },
      { from: 'b', to: 's4', text: 'CAS(null → T2)', v: st('T1', '-', [], 12), note: 'Gate B sends the same request a moment later. Even if both arrive in the same nanosecond, the processor runs the two compare-and-sets one after the other.' },
      { from: 's4', to: 'b', text: 'false', kind: 'return', v: st('T1', '-', [], 12), note: 'The spot no longer holds null, so the CAS fails and writes nothing. T1 is untouched.' },
      { from: 'b', to: 's5', text: 'CAS(null → T2)', v: st('T1', '-', [], 12), note: 'Gate B moves on to the next spot in its list, L0-5. No waiting, no lock.' },
      { from: 's5', to: 'b', text: 'true', kind: 'return', v: st('T1', 'T2', [], 12), note: 'L0-5 now holds T2.' },
      { from: 'a', to: 'a', text: 'print T1: L0-4', kind: 'self', v: st('T1', 'T2', ['T1 → L0-4'], 11), note: 'Gate A prints T1 and lowers the regular count (an AtomicInteger, so the two decrements cannot lose one).' },
      { from: 'b', to: 'b', text: 'print T2: L0-5', kind: 'self', v: st('T1', 'T2', ['T1 → L0-4', 'T2 → L0-5'], 10), note: 'One car per spot, and the board agrees with the spots. The two gates never waited for each other.' }
    ],
    lock: [
      { from: 'a', to: 'a', text: 'lock()', kind: 'self', v: st('-', '-', [], 12), note: 'With one lock for the whole lot (page 02\'s <code>synchronized park</code>), gate A takes the lock first.' },
      { from: 'b', to: 'b', text: 'lock(): wait', kind: 'self', v: st('-', '-', [], 12), note: 'Gate B asks for the same lock and waits. Its driver waits too, for a few microseconds.' },
      { from: 'a', to: 's4', text: 'isFree()', v: st('-', '-', [], 12), note: 'Gate A checks L0-4, holding the lock.' },
      { from: 's4', to: 'a', text: 'true', kind: 'return', v: st('-', '-', [], 12), note: 'Free. Nobody else can look at any spot now.' },
      { from: 'a', to: 's4', text: 'ticket = T1', v: st('T1', '-', [], 12), note: 'A plain write is safe here, because the check and the write sit inside one lock.' },
      { from: 'a', to: 'a', text: 'unlock(), print T1', kind: 'self', v: st('T1', '-', ['T1 → L0-4'], 11), note: 'Gate A releases the lock and prints T1.' },
      { from: 'b', to: 's4', text: 'isFree()', v: st('T1', '-', ['T1 → L0-4'], 11), note: 'Gate B gets the lock and checks L0-4.' },
      { from: 's4', to: 'b', text: 'false', kind: 'return', v: st('T1', '-', ['T1 → L0-4'], 11), note: 'Taken by T1.' },
      { from: 'b', to: 's5', text: 'isFree(), take', v: st('T1', 'T2', ['T1 → L0-4'], 11), note: 'L0-5 is free; gate B writes T2.' },
      { from: 'b', to: 'b', text: 'unlock(), print T2', kind: 'self', v: st('T1', 'T2', ['T1 → L0-4', 'T2 → L0-5'], 10), note: 'Correct, and the easiest version to get right. The cost: only one gate works at a time, even for spots on different floors.' }
    ]
  };
  var INTRO = {
    none: 'No lock: each gate checks the spot, then writes its ticket, as two separate steps. One free regular spot at the front, L0-4, and two cars at two gates.',
    cas: 'Per-spot compare-and-set: the check and the write are one atomic step on the spot itself.',
    lock: 'One global lock: every enter runs alone.'
  };
  var holder = k.h('div'), seq, vars = k.vars(), msgs;
  body.appendChild(k.tools(k.seg([['none', 'No lock'], ['cas', 'Per-spot CAS'], ['lock', 'One lock']], 'none', function (v) { load(v); }, {
    name: 'No lock / Per-spot CAS / One lock',
    help: 'Plays the same two arrivals three ways. No lock: both gates see L0-4 free and both print a ticket for it. Per-spot CAS: the second claim fails and gate B takes L0-5. One lock: gate B waits, then finds L0-4 taken.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var v = f.i < 0 ? st('-', '-', [], 12) : msgs[f.i].v;
    var spots = {};
    v.t.forEach(function (x) { var s = x.split(' → ')[1]; spots[s] = (spots[s] || 0) + 1; });
    var twice = Object.keys(spots).some(function (s) { return spots[s] > 1; });
    vars.set({ 'L0-4 holds': v.s4, 'L0-5 holds': v.s5, 'tickets printed': v.t.length ? v.t.join(', ') : 'none', 'board: regular free': v.free, 'spot given twice': twice ? 'YES' : 'no' });
  } });
  function load(key) {
    msgs = RUNS[key];
    seq = k.sequence({ label: 'two gates claim a spot', actors: ACT, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(msgs.map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('none');
});

/* ===================================================================
   What changes for each extension
   =================================================================== */
DSA.viz('p23-ext', function (body, k) {
  var classes = [
    { id: 'Find', name: 'SpotFinder', kind: 'interface', methods: ['+ order(v, gate)'], x: 75, y: 50 },
    { id: 'Lot', name: 'ParkingLot', fields: ['- floors, tickets'], methods: ['+ enter(v, gate)', '+ exit(id)'], x: 220, y: 50 },
    { id: 'Fee', name: 'FeePolicy', kind: 'interface', methods: ['+ fee(t, exit)'], x: 365, y: 50 },
    { id: 'Floor', name: 'Floor', fields: ['- spots'], x: 75, y: 185 },
    { id: 'Tk', name: 'Ticket', fields: ['- spot, vehicle', '- status, paid'], x: 220, y: 185 },
    { id: 'Spot', name: 'Spot', fields: ['- type', '- ticket: atomic'], x: 75, y: 315 },
    { id: 'Veh', name: 'Vehicle', kind: 'record', fields: ['- plate, type'], x: 220, y: 315 },
    { id: 'ST', name: 'SpotType', kind: 'enum', methods: ['+ fits(v)'], x: 220, y: 440 },
    /* new classes: each appears with its own extension */
    { id: 'Chg', name: 'Charger', fields: ['- watts'], methods: ['+ plugIn(t)', '+ unplug()'], x: 75, y: 440 },
    { id: 'CFee', name: 'ChargingFee', fields: ['- parking: FeePolicy'], methods: ['+ fee(t, exit)'], x: 365, y: 185 },
    { id: 'Res', name: 'Reservation', fields: ['- plate, type', '- from, until'], x: 365, y: 315 },
    { id: 'Pass', name: 'MonthlyPass', fields: ['- plate, until'], x: 365, y: 315 },
    { id: 'PFee', name: 'PassFee', fields: ['- passes'], methods: ['+ fee(t, exit)'], x: 365, y: 185 },
    { id: 'Co', name: 'LotDirectory', fields: ['- lots by id'], methods: ['+ lot(id)'], x: 220, y: -85 },
    { id: 'DFee', name: 'DemandFee', fields: ['- base rates'], methods: ['+ fee(t, exit)'], x: 365, y: 185 },
    { id: 'Lis', name: 'LotListener', kind: 'interface', methods: ['+ onChange(type, free)'], x: 365, y: -85 },
    { id: 'Board', name: 'DisplayBoard', fields: ['- level'], x: 75, y: -85 }
  ];
  var rels = [
    { from: 'Lot', to: 'Find', type: 'association', directed: true },
    { from: 'Lot', to: 'Fee', type: 'association', directed: true },
    { from: 'Lot', to: 'Floor', type: 'composition' },
    { from: 'Lot', to: 'Tk', type: 'association', directed: true, toMult: '*' },
    { from: 'Floor', to: 'Spot', type: 'composition', toMult: '*' },
    { from: 'Tk', to: 'Spot', type: 'association', directed: true },
    { from: 'Tk', to: 'Veh', type: 'association', directed: true },
    { from: 'Spot', to: 'ST', type: 'association', directed: true },
    { from: 'Spot', to: 'Chg', type: 'composition', fromMult: '', toMult: '0..1' },
    { from: 'CFee', to: 'Fee', type: 'implements' },
    { from: 'Res', to: 'Veh', type: 'dependency' },
    { from: 'PFee', to: 'Fee', type: 'implements' },
    { from: 'PFee', to: 'Pass', type: 'association', directed: true, toMult: '*' },
    { from: 'Co', to: 'Lot', type: 'composition', toMult: '*' },
    { from: 'DFee', to: 'Fee', type: 'implements' },
    { from: 'Lot', to: 'Lis', type: 'association', directed: true, toMult: '*' },
    { from: 'Board', to: 'Lis', type: 'implements' }
  ];
  var cd = k.classDiagram({ label: 'parking lot classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Find', 'Lot', 'Fee', 'Floor', 'Tk', 'Spot', 'Veh', 'ST'], EXT = ['Chg', 'CFee', 'Res', 'Pass', 'PFee', 'Co', 'DFee', 'Lis', 'Board'];
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s core, with the gates, the payment and the enums folded away to make room. Pick an extension: new classes appear in green, classes whose code changes turn purple, untouched ones fade. Fewer purple boxes means a cheaper feature.' },
    ev: { changed: ['Spot', 'Tk'], added: ['Chg', 'CFee'], say: '<b>EV charging.</b> New: a <b>Charger</b> that a spot may have (0..1), which counts energy in watt-hours while a car is plugged in, and <b>ChargingFee</b>, a decorator that adds the energy price to any other FeePolicy. Changed: <b>Spot</b> gets the optional charger field and <b>Ticket</b> records the energy. Untouched: ParkingLot, SpotFinder and SpotType, because EV bays and the fit rule already exist. The code on this page has this one.' },
    res: { changed: ['Lot', 'Spot', 'Find'], added: ['Res'], say: '<b>Reservations in advance.</b> New: a <b>Reservation</b> (plate, spot type, from, until). Changed: <b>Spot</b> gets a third state, reserved, between free and occupied; <b>ParkingLot</b> lets the reserved plate claim its spot at the gate and frees a no-show\'s spot after a grace time; the <b>SpotFinder</b> skips reserved spots for everyone else. Untouched: fees and tickets.' },
    pass: { changed: [], added: ['Pass', 'PFee'], say: '<b>Monthly passes.</b> New: a <b>MonthlyPass</b> (plate, valid until) and <b>PassFee</b>, a FeePolicy that returns ₹0 for a plate with a valid pass and asks the normal policy otherwise. Changed: nothing, only the line that builds the lot. This is what putting pricing behind an interface buys.' },
    many: { changed: ['Tk'], added: ['Co'], say: '<b>Many lots.</b> New: a <b>LotDirectory</b> that holds lots by id (one company, many sites). Changed: <b>Ticket</b> carries its lot id, and the REST paths gain <code>/lots/{lotId}</code>. Untouched: everything inside a lot, because each lot was already a plain object, not a singleton.' },
    dyn: { changed: ['Lot', 'Tk'], added: ['DFee'], say: '<b>Dynamic pricing.</b> New: <b>DemandFee</b>, which raises the hourly rate when the lot is nearly full. Changed: <b>ParkingLot</b> passes the occupancy at entry to the policy, and <b>Ticket</b> stores the rate it was quoted at the gate, so a later price change never surprises a driver who is already inside. Untouched: spots, finders, fit rule.' },
    board: { changed: ['Lot'], added: ['Lis', 'Board'], say: '<b>Display boards.</b> New: a <b>LotListener</b> interface and <b>DisplayBoard</b> that implements it: the observer pattern. Changed: only <b>ParkingLot</b>, which tells its listeners the new free count after each enter and exit (outside any lock, or through a queue, so a slow board never holds a gate). Untouched: everything else.' }
  };
  var note = p23Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['ev', 'EV charging'], ['res', 'Reservations'], ['pass', 'Monthly pass'], ['many', 'Many lots'], ['dyn', 'Dynamic pricing'], ['board', 'Display boards']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
