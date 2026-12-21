/* Widgets for pages/02-lld-round.html
   p02-flow   the nine steps of a 45-minute round on a parking lot; each step shows the artefact it produces
   p02-walk   sequence diagrams for three flows (park, leave, lot full), stepped one call at a time
   p02-reqs   four clarifying questions; flipping an answer colours what changes in the class diagram
   p02-spot   quiz: name the failure mode in a short transcript snippet
   p02-plan   time-box planner for 45 / 60 / 90 minutes: am I ahead or behind, and what to cut
   Also: styles for the step cards (dl.p02-f) used in the page prose. */

(function () {
  if (document.getElementById('p02-style')) return;
  var st = document.createElement('style');
  st.id = 'p02-style';
  st.textContent =
    /* step cards in the prose */
    '.p02-f{display:grid;grid-template-columns:9.5em minmax(0,1fr);gap:6px 16px;margin:10px 0 14px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card)}' +
    '.p02-f dt{font-weight:680;font-size:.86rem;color:var(--text-soft);padding-top:2px}' +
    '.p02-f dd{margin:0}' +
    '@media (max-width:560px){.p02-f{grid-template-columns:minmax(0,1fr);gap:2px}.p02-f dd{margin-bottom:8px}}' +
    /* artefact cards in p02-flow */
    '.p02-art{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:10px 14px;font-size:.92rem;line-height:1.5}' +
    '.p02-art h5{margin:0 0 6px;font:700 .8rem var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft)}' +
    '.p02-art ul{margin:0 0 6px;padding-left:1.2em}' +
    '.p02-art li{margin:2px 0}' +
    '.p02-art table{width:100%;border-collapse:collapse;font-size:.88rem}' +
    '.p02-art td{padding:4px 6px;border-top:1px solid var(--border);vertical-align:top}' +
    '.p02-art td:first-child{font-weight:650;white-space:nowrap}' +
    '.p02-say{margin:8px 0 0;padding:8px 12px;border-left:3px solid var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent);border-radius:0 8px 8px 0;font-size:.92rem}' +
    '.p02-chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}' +
    '.p02-chip{display:inline-block;padding:3px 9px;border-radius:999px;font:600 .84rem var(--mono);border:1px solid var(--l,var(--v-idle-line));background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink))}' +
    '.p02-chip.s-dim{opacity:.55;text-decoration:line-through}' +
    /* quiz */
    '.p02-snip{border:1px solid var(--border);border-radius:10px;background:var(--bg-card);padding:10px 14px;margin:0 0 10px;font-size:.95rem;line-height:1.5}' +
    '.p02-snip .who{display:block;font:700 .78rem var(--sans);text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft);margin-bottom:4px}' +
    '.p02-answers .viz-btn.p02-ok{background:var(--v-done);border-color:var(--v-done);color:var(--v-done-ink)}' +
    '.p02-answers .viz-btn.p02-no{background:var(--v-bad);border-color:var(--v-bad);color:var(--v-bad-ink)}' +
    /* planner */
    '.p02-pl-name{fill:var(--text);font:600 15px var(--sans)}' +
    '.p02-pl-tick{fill:var(--text-soft);font:600 12px var(--mono)}' +
    '.p02-pl-row{cursor:pointer}' +
    '.p02-pl-hit{fill:transparent}' +
    '.p02-pl-row:hover .p02-pl-hit{fill:color-mix(in srgb,var(--accent) 7%,transparent)}' +
    '.p02-pl-row.sel .p02-pl-hit{fill:color-mix(in srgb,var(--v-compare) 18%,transparent);stroke:var(--v-compare);stroke-width:1.5}' +
    '.p02-pl-track{fill:none;stroke:var(--border);stroke-width:1;stroke-dasharray:3 4}' +
    '.p02-pl-bar{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1.2;transition:fill .3s}' +
    '.p02-pl-bar.s-active{fill:var(--v-active);stroke:var(--v-active)}' +
    '.p02-pl-bar.s-done{fill:var(--v-done);stroke:var(--v-done)}' +
    '.p02-pl-now{stroke:var(--accent);stroke-width:2.4}' +
    '.p02-pl-nowt{fill:var(--accent);font:700 12px var(--mono)}' +
    '.p02-pl-axis{stroke:var(--text-soft);stroke-width:1}';
  document.head.appendChild(st);
})();

/* ---------- shared: the parking lot class diagram, names only ---------- */
function p02CompactLot(k, label, ext) {
  var EXT = ['EvFee', 'Charger'];
  function keep(id) { return ext || EXT.indexOf(id) < 0; }
  var spec = {
    label: label,
    compact: true,
    classes: [
      { id: 'Lot', name: 'ParkingLot', x: 90, y: 45 },
      { id: 'Fee', name: 'FeePolicy', kind: 'interface', x: 310, y: 45 },
      { id: 'Floor', name: 'Floor', x: 70, y: 150 },
      { id: 'Hourly', name: 'HourlyFee', x: 255, y: 150 },
      { id: 'EvFee', name: 'EvFee', x: 385, y: 150 },
      { id: 'Spot', name: 'Spot', x: 70, y: 255 },
      { id: 'Ticket', name: 'Ticket', kind: 'record', x: 220, y: 255 },
      { id: 'Vehicle', name: 'Vehicle', kind: 'record', x: 370, y: 255 },
      { id: 'Charger', name: 'Charger', x: 70, y: 355 }
    ],
    relations: [
      { from: 'Lot', to: 'Floor', type: 'composition', toMult: '1..*' },
      { from: 'Floor', to: 'Spot', type: 'composition', toMult: '*' },
      { from: 'Lot', to: 'Ticket', type: 'association', directed: true, label: 'issues' },
      { from: 'Ticket', to: 'Spot', type: 'association', directed: true },
      { from: 'Ticket', to: 'Vehicle', type: 'association', directed: true },
      { from: 'Lot', to: 'Fee', type: 'dependency', label: 'uses' },
      { from: 'Hourly', to: 'Fee', type: 'implements' },
      { from: 'EvFee', to: 'Fee', type: 'implements' },
      { from: 'Spot', to: 'Charger', type: 'composition', toMult: '0..1' }
    ]
  };
  spec.classes = spec.classes.filter(function (c) { return keep(c.id); });
  spec.relations = spec.relations.filter(function (r) { return keep(r.from) && keep(r.to); });
  return k.classDiagram(spec);
}

/* ---------- 1. The nine steps, each with its artefact ---------- */
DSA.viz('p02-flow', function (body, k) {
  var vars = k.vars({ flash: false });
  var holder = k.h('div');

  function art(title) {
    var d = k.h('div', { class: 'p02-art' }, k.h('h5', { text: title }));
    [].slice.call(arguments, 1).forEach(function (c) { if (c) d.appendChild(typeof c === 'string' ? k.h('div', { html: c }) : c); });
    return d;
  }
  function list(items) { return k.h('ul', items.map(function (t) { return k.h('li', { html: t }); })); }
  function chips(items) { return k.h('div', { class: 'p02-chips' }, items.map(function (c) { return k.h('span', { class: 'p02-chip' + (c[1] ? ' s-' + c[1] : ''), text: c[0] }); })); }
  function say(t) { return k.h('div', { class: 'p02-say', html: '<b>Say:</b> ' + t }); }

  var STEPS = [
    { name: 'Clarify requirements', a: 0, b: 5, check: 'scope',
      art: function () {
        return art('Requirement list',
          k.h('div', { html: '<b>In scope</b>' }),
          list(['R1 One building, several floors of numbered spots.', 'R2 Bike, car and truck spots; a vehicle fits only its own size.', 'R3 Entry: ticket with spot and time.', 'R4 Exit: pay per started hour, rate by vehicle type.', 'R5 Board shows free spots per type.']),
          k.h('div', { html: '<b>Quality:</b> two gates never get the same spot; money is exact.' }),
          k.h('div', { html: '<b>Out of scope:</b> payment gateway, cameras, reservations, storage after restart.' }),
          say('"Is this one building with several floors? Which vehicles? Is there more than one gate? Do tickets have to survive a restart?"'));
      },
      note: '<b>Step 1, minutes 0 to 5.</b> "Design a parking lot" could mean anything, so you ask until you can write this list. The interviewer is checking that you do not design the wrong thing, and that your questions are few and sharp.' },
    { name: 'List use cases', a: 5, b: 7, check: 'user view',
      art: function () {
        var t = k.h('table', [
          ['Driver', 'UC1 Enter and park <b>(core)</b>'], ['Driver', 'UC2 Pay and leave <b>(core)</b>'],
          ['Admin', 'UC3 Add floors and spots'], ['Admin', 'UC4 Set hourly rates'], ['Board', 'UC5 Show free spots per type']
        ].map(function (r) { return k.h('tr', k.h('td', { text: r[0] }), k.h('td', { html: r[1] })); }));
        return art('Actors and use cases', t, say('"Two use cases hold the rules: park and leave. I will go deep on those."'));
      },
      note: '<b>Step 2, minutes 5 to 7.</b> Name who uses the system and what each one wants done. Then pick the two or three use cases you will design in depth. The interviewer is checking that you see the system from the user\'s side and can choose a core.' },
    { name: 'Find entities', a: 7, b: 10, check: 'modelling',
      art: function () {
        return art('Nouns and verbs from the requirements',
          k.h('div', { html: '<b>Nouns</b>' }),
          chips([['ParkingLot', 'done'], ['Floor', 'done'], ['Spot', 'done'], ['Ticket', 'done'], ['Vehicle', 'done'], ['VehicleType', 'compare'], ['FeePolicy', 'active'], ['time', 'dim'], ['plate', 'dim'], ['driver', 'dim']]),
          k.h('div', { html: '<b>Verbs</b> (and who owns them)' }),
          chips([['park → ParkingLot', ''], ['leave → ParkingLot', ''], ['fits → Spot', ''], ['findFree → Floor', ''], ['fee → FeePolicy', '']]),
          say('"Driver is an actor, not a class. Time and plate are fields. Pricing will change, so it gets an interface."'));
      },
      legend: [['done', 'class'], ['compare', 'enum'], ['active', 'interface'], ['dim', 'field or not a class']],
      note: '<b>Step 3, minutes 7 to 10.</b> Underline nouns and verbs in your requirement list. Nouns become classes unless they are only a value (time, plate) or live outside the code (the driver). Each verb goes to the class that has the data for it. The interviewer is checking modelling.' },
    { name: 'Map relationships', a: 10, b: 12, check: 'links',
      diagram: 'rel',
      note: '<b>Step 4, minutes 10 to 12.</b> A lot <b>has</b> floors and a floor <b>has</b> spots (filled diamond: composition, the parts die with the whole). A ticket <b>knows</b> its spot and vehicle (arrow: association). The lot <b>uses</b> a fee policy (dashed arrow: dependency), and <b>HourlyFee</b> is a kind of <b>FeePolicy</b> (hollow triangle). Say each link aloud as you draw it.' },
    { name: 'Define APIs', a: 12, b: 15, check: 'responsibilities',
      code: ['// ParkingLot: the one entry point', 'Ticket park(Vehicle v, long now)', 'long leave(String ticketId, long now)', 'long freeSpots(VehicleType type)', '// Floor and Spot', 'Optional<Spot> findFree(Vehicle v)', 'boolean fits(Vehicle v)', '// FeePolicy', 'long fee(Ticket t, long exitMinute)'],
      note: '<b>Step 5, minutes 12 to 15.</b> Signatures only, no bodies. <code>park</code> throws when the lot is full; <code>leave</code> returns the fee. Time is passed in, so tests do not depend on the clock. The interviewer is checking that each method sits in the class that owns its data.' },
    { name: 'Draw the class diagram', a: 15, b: 20, check: 'whole model',
      diagram: 'full',
      note: '<b>Step 6, minutes 15 to 20.</b> Steps 3 to 5 in one picture: seven boxes, one interface. <b>ParkingLot</b> holds floors and the active tickets, each <b>Floor</b> holds spots, a <b>Ticket</b> points to a spot and a vehicle, and <b>HourlyFee</b> is the one pricing rule behind <b>FeePolicy</b>. On a phone the boxes show names only; hover or widen the screen for the fields and methods.' },
    { name: 'Write the key code', a: 20, b: 33, check: 'code quality',
      code: ['synchronized Ticket park(Vehicle v,', '                         long now) {', '  for (Floor f : floors) {', '    Optional<Spot> s = f.findFree(v);', '    if (s.isPresent()) {', '      s.get().occupy(v);', '      Ticket t = new Ticket("T" + nextId++,', '                            v, s.get(), now);', '      active.put(t.id(), t);', '      return t;', '    }', '  }', '  throw new LotFullException(v.type());', '}'],
      mark: [1, 6, 13],
      note: '<b>Step 7, minutes 20 to 33.</b> The longest step. Write real code only where the rules live: <code>park</code> and <code>leave</code>. Lit lines: <code>synchronized</code> so two gates cannot take one spot, <code>occupy</code> which refuses a taken spot, and the exception for a full lot. The interviewer is checking clean code and enforced rules.' },
    { name: 'Walk the flows', a: 33, b: 38, check: 'it works',
      seq: true,
      note: '<b>Step 8, minutes 33 to 38.</b> Trace one real example through your objects: a car arrives at minute 0, floor 0 finds C-1, the spot is taken, ticket T1 goes back. Then a failure case (lot full). The interviewer is checking that the design works end to end. The next widget on the page plays these flows one call at a time.' },
    { name: 'Handle extensions', a: 38, b: 45, check: 'change cost',
      diagram: 'ext',
      note: '<b>Step 9, minutes 38 to 45.</b> "Add electric-car spots with chargers." Green is new: a <b>Charger</b> on the spot and an <b>EvFee</b> pricing rule. Purple changes a little: <b>Spot</b> gains an optional charger, and the size enum (not drawn) gains an <code>EV</code> value. <b>ParkingLot</b>, <b>Floor</b> and <b>Ticket</b> are not touched, because pricing was already behind an interface. The interviewer is checking how cheaply the design changes.' }
  ];

  function fullDiagram() {
    return k.classDiagram({
      label: 'parking lot class diagram',
      classes: [
        { id: 'Lot', name: 'ParkingLot', fields: ['- floors: List<Floor>', '- active: Map<id,Ticket>'], methods: ['+ park(v, now): Ticket', '+ leave(id, now): long'], x: 110, y: 60 },
        { id: 'Fee', name: 'FeePolicy', kind: 'interface', methods: ['+ fee(t, exit): long'], x: 330, y: 60 },
        { id: 'Floor', name: 'Floor', fields: ['- spots: List<Spot>'], methods: ['+ findFree(v): Spot'], x: 110, y: 195 },
        { id: 'Hourly', name: 'HourlyFee', fields: ['- perHour: Map'], methods: ['+ fee(t, exit): long'], x: 330, y: 195 },
        { id: 'Spot', name: 'Spot', fields: ['- size: VehicleType', '- parked: Vehicle'], methods: ['+ fits(v): boolean', '+ occupy(v)'], x: 110, y: 330 },
        { id: 'Ticket', name: 'Ticket', kind: 'record', fields: ['- id: String', '- entryMinute: long'], x: 330, y: 330 },
        { id: 'Vehicle', name: 'Vehicle', kind: 'record', fields: ['- plate: String', '- type: VehicleType'], x: 330, y: 455 }
      ],
      relations: [
        { from: 'Lot', to: 'Floor', type: 'composition', toMult: '1..*' },
        { from: 'Floor', to: 'Spot', type: 'composition', toMult: '*' },
        { from: 'Lot', to: 'Fee', type: 'dependency' },
        { from: 'Hourly', to: 'Fee', type: 'implements' },
        { from: 'Ticket', to: 'Spot', type: 'association', directed: true },
        { from: 'Ticket', to: 'Vehicle', type: 'association', directed: true }
      ]
    });
  }

  function parkSequence() {
    var sq = k.sequence({
      label: 'park a car',
      actors: [{ id: 'g', name: 'Gate' }, { id: 'lot', name: 'ParkingLot' }, { id: 'fl', name: 'Floor' }, { id: 'sp', name: 'Spot' }],
      messages: [
        { from: 'g', to: 'lot', text: 'park(car, 0)' },
        { from: 'lot', to: 'fl', text: 'findFree(car)' },
        { from: 'fl', to: 'sp', text: 'fits(car)' },
        { from: 'sp', to: 'fl', text: 'true', kind: 'return' },
        { from: 'fl', to: 'lot', text: 'spot C-1', kind: 'return' },
        { from: 'lot', to: 'sp', text: 'occupy(car)' },
        { from: 'sp', to: 'lot', text: 'ok', kind: 'return' },
        { from: 'lot', to: 'g', text: 'ticket T1', kind: 'return' }
      ]
    });
    sq.show(7);
    return sq.el;
  }

  function draw(f) {
    holder.textContent = '';
    if (f.i < 0) {
      vars.set({ step: '0 of 9', minutes: '0', checking: 'nothing yet' });
      holder.appendChild(art('The prompt', k.h('div', { html: '<b>Interviewer:</b> "Design a parking lot."' }),
        k.h('div', { html: 'That is all you get. The next nine steps turn it into requirements, classes and working core code.' })));
      return;
    }
    var s = STEPS[f.i];
    vars.set({ step: (f.i + 1) + ' of 9', minutes: s.a + ' to ' + s.b, checking: s.check });
    if (s.art) {
      holder.appendChild(s.art());
      if (s.legend) holder.appendChild(k.legend(s.legend));
    } else if (s.code) {
      var c = k.code(s.code.join('\n'));
      if (s.mark) c.line(s.mark);
      holder.appendChild(k.stage(c.el));
    } else if (s.seq) {
      holder.appendChild(k.stage(parkSequence()));
    } else if (s.diagram === 'full') {
      holder.appendChild(k.stage(fullDiagram().el));
    } else {
      var cd = p02CompactLot(k, s.diagram === 'ext' ? 'parking lot with EV charging' : 'parking lot relationships', s.diagram === 'ext');
      if (s.diagram === 'ext') {
        cd.set({ EvFee: 'done', Charger: 'done', 'EvFee-Fee': 'done', 'Spot-Charger': 'done', Spot: 'active', Lot: 'dim', Floor: 'dim', Ticket: 'dim', Vehicle: 'dim', Hourly: 'dim', Fee: 'dim' });
        holder.appendChild(k.stage(cd.el));
        holder.appendChild(k.legend([['done', 'new'], ['active', 'changed'], ['dim', 'not touched']]));
      } else {
        holder.appendChild(k.stage(cd.el));
      }
    }
  }

  var frames = [{ i: -1, note: '<b>The prompt.</b> The round starts with one short sentence. Press Play or step forward to see each of the nine steps, the artefact it leaves, and what the interviewer is checking while you do it.' }];
  STEPS.forEach(function (s, i) { frames.push({ i: i, note: s.note }); });
  frames.push({ i: 8, note: '<b>Done at minute 45.</b> Look back: every artefact was built from the one before it. The requirement list gave the nouns, the nouns gave the classes, the classes gave the methods, and the interface chosen in step 3 is what made step 9 cheap.' });

  body.appendChild(vars.el);
  body.appendChild(holder);
  k.player({ frames: frames, draw: draw, interval: 4200 });
});

/* ---------- 2. Walking three flows as sequence diagrams ---------- */
DSA.viz('p02-walk', function (body, k) {
  var ACTORS = [{ id: 'g', name: 'Gate' }, { id: 'lot', name: 'ParkingLot' }, { id: 'fl', name: 'Floor' }, { id: 'sp', name: 'Spot' }, { id: 'fee', name: 'FeePolicy' }];
  var FLOWS = {
    park: { intro: '<b>Park.</b> A car arrives at the gate at minute 0. Step through the calls.', msgs: [
      { from: 'g', to: 'lot', text: 'park(car, 0)', note: 'The gate calls <code>park</code> on <b>ParkingLot</b>, the one entry point, with the car and the time. It waits for an answer.' },
      { from: 'lot', to: 'fl', text: 'findFree(car)', note: 'The lot does not search spots itself. It asks floor 0, because the <b>Floor</b> owns its spots.' },
      { from: 'fl', to: 'sp', text: 'fits(car)', note: 'The floor asks each free spot whether the car fits. Only the <b>Spot</b> knows its own size.' },
      { from: 'sp', to: 'fl', text: 'true', kind: 'return', note: 'Spot C-1 is free and car-sized, so it answers true. A dashed arrow is an answer going back.' },
      { from: 'fl', to: 'lot', text: 'spot C-1', kind: 'return', note: 'The floor returns spot C-1 to the lot.' },
      { from: 'lot', to: 'sp', text: 'occupy(car)', note: 'The lot takes the spot. <code>occupy</code> refuses a spot that is already taken, and the whole of <code>park</code> is <code>synchronized</code>, so a second gate cannot slip in between the check and this call.' },
      { from: 'sp', to: 'lot', text: 'ok', kind: 'return', note: 'The spot is now taken.' },
      { from: 'lot', to: 'lot', text: 'new Ticket T1', kind: 'self', note: 'The lot creates ticket T1 with the car, the spot and the entry minute, and stores it in its map of active tickets.' },
      { from: 'lot', to: 'g', text: 'ticket T1', kind: 'return', note: 'The gate gets ticket T1 and prints it. Eight calls, and each one went to the class that owns the data it needed.' }
    ] },
    leave: { intro: '<b>Leave.</b> The same car comes back at minute 150 with ticket T1.', msgs: [
      { from: 'g', to: 'lot', text: 'leave(T1, 150)', note: 'The exit gate calls <code>leave</code> with the ticket id and the time.' },
      { from: 'lot', to: 'lot', text: 'find T1', kind: 'self', note: 'The lot looks up T1 in its active tickets. An unknown id, or an exit time before the entry time, is refused here with an exception.' },
      { from: 'lot', to: 'sp', text: 'free()', note: 'The lot frees spot C-1 and removes T1, so the same ticket cannot be used twice.' },
      { from: 'sp', to: 'lot', text: 'ok', kind: 'return', note: 'C-1 is free again; the board count for cars goes back up.' },
      { from: 'lot', to: 'fee', text: 'fee(T1, 150)', note: 'The lot does not know the prices. It asks the <b>FeePolicy</b>. Which policy it is (hourly, weekend, EV) does not matter to the lot.' },
      { from: 'fee', to: 'lot', text: '90', kind: 'return', note: '150 minutes is 3 started hours: (150 + 59) / 60 = 3, rounded down. 3 × ₹30 = ₹90.' },
      { from: 'lot', to: 'g', text: 'fee 90', kind: 'return', note: 'The gate shows ₹90. Walking this flow is how you check the fee rounding aloud, in front of the interviewer.' }
    ] },
    full: { intro: '<b>Lot full.</b> A second truck arrives at minute 31; the only truck spot, T-1, is taken. A failure flow often finds a real bug.', msgs: [
      { from: 'g', to: 'lot', text: 'park(truck, 31)', note: 'The gate asks the lot to park a truck.' },
      { from: 'lot', to: 'fl', text: 'findFree(truck)', note: 'The lot asks floor 0. Floor 0 has no truck spots.' },
      { from: 'fl', to: 'lot', text: 'empty', kind: 'return', note: 'Floor 0 answers "none". In Java that is an empty <code>Optional</code>; in Python, <code>None</code>.' },
      { from: 'lot', to: 'fl', text: 'findFree(truck)', note: 'The lot asks floor 1. Its one truck spot, T-1, is taken.' },
      { from: 'fl', to: 'lot', text: 'empty', kind: 'return', note: 'Floor 1 also answers "none". Every floor has been asked.' },
      { from: 'lot', to: 'lot', text: 'throw LotFull', kind: 'self', note: 'The lot throws <code>LotFullException</code>. If it returned <code>null</code> instead, the gate could print a ticket for no spot. Walking this flow is how you catch that.' },
      { from: 'lot', to: 'g', text: 'LotFull error', kind: 'return', note: 'The gate catches the error and shows "Full for trucks". No ticket was created and no spot changed.' }
    ] }
  };
  var which = 'park', seq, player;
  var stage = k.stage();

  function build() {
    var F = FLOWS[which];
    seq = k.sequence({ label: which + ' flow', actors: ACTORS, messages: F.msgs });
    stage.textContent = '';
    stage.appendChild(seq.el);
    var fr = [{ i: -1, note: F.intro }].concat(F.msgs.map(function (m, i) { return { i: i, note: m.note }; }));
    return fr;
  }

  body.appendChild(k.tools(k.seg([['park', 'Park'], ['leave', 'Leave'], ['full', 'Lot full']], which, function (v) {
    which = v; player.set(build());
  }, {
    name: 'Park / Leave / Lot full',
    help: 'Picks which flow to walk: a car parking, the same car leaving and paying, or a truck arriving when every truck spot is taken. The diagram redraws and the steps restart. Compare how few objects each flow needs, and how the failure flow ends in an exception rather than a ticket.'
  })));
  body.appendChild(stage);
  var first = build();
  player = k.player({ frames: first, draw: function (f) { seq.show(f.i); }, interval: 1800 });
});

/* ---------- 3. Requirements to design ---------- */
DSA.viz('p02-reqs', function (body, k) {
  var ans = { gates: 'one', store: 'memory', sizes: 'one', price: 'flat' };
  var holder = k.h('div');
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var ALL = ['Gate', 'Lot', 'Fee', 'Floor', 'Ticket', 'Repo', 'Spot', 'Vehicle', 'Type'];
  var EXTRA = ['Gate', 'Fee', 'Repo', 'Type'];
  var EFFECT = {
    gates: { on: 'many', add: ['Gate'], change: ['Lot'], rel: ['Gate-Lot'],
      text: '<b>Several gates:</b> a small <b>Gate</b> class holds the gate id and calls the lot. The big change is inside <b>ParkingLot</b>: <code>park</code> and <code>leave</code> become thread-safe, because two gates can now ask for a spot in the same millisecond. The diagram barely moves; the code does.' },
    store: { on: 'persist', add: ['Repo'], change: ['Lot'], rel: ['Lot-Repo', 'Repo-Ticket'],
      text: '<b>Tickets survive a restart:</b> a <b>TicketRepository</b> interface hides where tickets are stored. <b>ParkingLot</b> changes from its own map to the repository, so an in-memory version and a database version can be swapped without touching the lot.' },
    sizes: { on: 'three', add: ['Type'], change: ['Spot', 'Vehicle'], rel: ['Vehicle-Type'],
      text: '<b>Bike, car and truck:</b> a <b>VehicleType</b> enum appears. <b>Vehicle</b> gains a type and <b>Spot</b> gains a size and a <code>fits</code> rule. <b>Floor</b> does not change: it already asks each spot whether the vehicle fits.' },
    price: { on: 'hourly', add: ['Fee'], change: ['Lot'], rel: ['Lot-Fee'],
      text: '<b>Rates by hour and type:</b> pricing is now a rule that will keep changing, so it goes behind a <b>FeePolicy</b> interface (the strategy pattern). <b>ParkingLot</b> stops working out the fee itself and asks the policy.' }
  };

  function show() {
    var cd = k.classDiagram({
      label: 'parking lot classes for the chosen answers',
      compact: true,
      classes: [
        { id: 'Gate', name: 'Gate', x: 70, y: 45 },
        { id: 'Lot', name: 'ParkingLot', x: 220, y: 45 },
        { id: 'Fee', name: 'FeePolicy', kind: 'interface', x: 370, y: 45 },
        { id: 'Floor', name: 'Floor', x: 70, y: 150 },
        { id: 'Ticket', name: 'Ticket', x: 220, y: 150 },
        { id: 'Repo', name: 'TicketRepository', kind: 'interface', x: 362, y: 150 },
        { id: 'Spot', name: 'Spot', x: 70, y: 255 },
        { id: 'Vehicle', name: 'Vehicle', x: 220, y: 255 },
        { id: 'Type', name: 'VehicleType', kind: 'enum', x: 370, y: 255 }
      ],
      relations: [
        { from: 'Gate', to: 'Lot', type: 'dependency' },
        { from: 'Lot', to: 'Fee', type: 'dependency' },
        { from: 'Lot', to: 'Floor', type: 'composition', toMult: '1..*' },
        { from: 'Lot', to: 'Ticket', type: 'association', directed: true },
        { from: 'Lot', to: 'Repo', type: 'dependency' },
        { from: 'Repo', to: 'Ticket', type: 'association', directed: true },
        { from: 'Floor', to: 'Spot', type: 'composition', toMult: '*' },
        { from: 'Ticket', to: 'Spot', type: 'association', directed: true },
        { from: 'Ticket', to: 'Vehicle', type: 'association', directed: true },
        { from: 'Vehicle', to: 'Type', type: 'association', directed: true }
      ]
    });
    var added = [], changed = [], rels = [], texts = [];
    Object.keys(EFFECT).forEach(function (q) {
      var e = EFFECT[q];
      if (ans[q] !== e.on) return;
      e.add.forEach(function (c) { if (added.indexOf(c) < 0) added.push(c); });
      e.change.forEach(function (c) { if (changed.indexOf(c) < 0) changed.push(c); });
      rels = rels.concat(e.rel);
      texts.push(e.text);
    });
    var anyOn = texts.length > 0, states = {};
    ALL.forEach(function (c) {
      if (added.indexOf(c) >= 0) states[c] = 'done';
      else if (EXTRA.indexOf(c) >= 0) states[c] = 'gone';
      else if (changed.indexOf(c) >= 0) states[c] = 'active';
      else if (anyOn) states[c] = 'dim';
    });
    rels.forEach(function (r) { states[r] = 'done'; });
    if (states.Repo === 'done') states['Lot-Ticket'] = 'gone';
    cd.set(states);
    holder.textContent = '';
    holder.appendChild(k.stage(cd.el));
    var untouched = ALL.filter(function (c) { return states[c] === 'dim'; }).length;
    vars.set({ 'classes in design': ALL.filter(function (c) { return states[c] !== 'gone'; }).length, 'new': added.length, 'changed': changed.length, 'untouched': untouched });
    note.firstChild.innerHTML = anyOn ? texts.join('<br>')
      : '<b>The smallest answer to every question:</b> one gate, tickets in memory, one vehicle size, one flat fee. Five plain classes and no interface. That is a fine design for those answers. Now flip one answer and watch what it costs.';
  }

  function q(key, opts, name, help) {
    return k.seg(opts, ans[key], function (v) { ans[key] = v; show(); }, { name: name, help: help });
  }
  body.appendChild(k.tools(
    q('gates', [['one', 'One gate'], ['many', 'Several gates']], 'One gate / Several gates',
      'The question "how many entry gates work at the same time?". Several gates adds a small Gate class (green) and makes ParkingLot change (purple), because park must now be safe when two threads call it at once.'),
    q('store', [['memory', 'In memory'], ['persist', 'Survive restart']], 'In memory / Survive restart',
      'The question "must tickets survive a restart?". Survive restart adds a TicketRepository interface (green) between the lot and its tickets, and ParkingLot changes (purple) to use it.')
  ));
  body.appendChild(k.tools(
    q('sizes', [['one', 'One size'], ['three', 'Bike, car, truck']], 'One size / Bike, car, truck',
      'The question "which vehicles do we park?". Three sizes adds a VehicleType enum (green) and changes Spot and Vehicle (purple). Floor stays the same, which shows the fits rule is in the right class.'),
    q('price', [['flat', 'Flat fee'], ['hourly', 'By hour and type']], 'Flat fee / By hour and type',
      'The question "how is the fee worked out?". By hour and type adds a FeePolicy interface (green) and ParkingLot changes (purple) to ask it, instead of holding the price itself.')
  ));
  body.appendChild(vars.el);
  body.appendChild(holder);
  body.appendChild(k.legend([['done', 'new class'], ['active', 'changed class'], ['dim', 'not touched']]));
  body.appendChild(note);
  show();
});

/* ---------- 4. Spot the failure mode ---------- */
DSA.viz('p02-spot', function (body, k) {
  var MODES = [['code', 'Jumping to code'], ['god', 'God class'], ['pattern', 'Pattern stuffing'], ['conc', 'Ignoring concurrency'], ['demo', 'No demo']];
  var SNIPS = [
    { who: 'Minute 2 of a design round', text: '"Okay, a parking lot. Let me start typing: <code>class ParkingLot { List&lt;Spot&gt; spots; double rate; ...</code>"', a: 'code',
      why: 'No question has been asked yet, so the fields are guesses: one rate, one kind of spot. When the interviewer mentions trucks and hourly prices, this code is rewritten. The fix: clarify and list requirements first, and write no code before the signatures in step 5.' },
    { who: 'Minute 14', text: '"<code>ParkingLotManager</code> will find spots, work out fees, print tickets, update the display boards and handle the admin screen."', a: 'god',
      why: 'One class owns five jobs, so every future change edits it, and nothing can be tested alone. The fix: give each job to the class that owns its data: the floor finds spots, a fee policy prices, the board reads counts.' },
    { who: 'Minute 6', text: '"I will use a Singleton for the lot, a Factory for vehicles, an Observer for the board, a Builder for tickets and a Visitor for the fees."', a: 'pattern',
      why: 'Five patterns before any requirement says why. Each one adds classes the interviewer will ask you to justify. The fix: name a pattern only after the problem it solves, such as "pricing will change, so a strategy".' },
    { who: 'Minute 25, after "there are four entry gates"', text: '"<code>park</code> loops over the spots, finds the first one where <code>isFree()</code> is true, and then sets it to taken."', a: 'conc',
      why: 'Four gates mean four threads. Two can both see the same spot free and both take it: a check-then-act race. The fix: make finding and taking the spot one protected step (a lock or <code>synchronized</code>), and say so.' },
    { who: 'Minute 88 of a 90-minute machine-coding round', text: '"All the classes are written. I did not get to run it yet, but the logic should work."', a: 'demo',
      why: 'The reviewer cannot tell working code from code that looks right, and in many machine-coding rounds this alone fails. The fix: get one flow running end to end with a driver by the middle of the slot, then add to it.' },
    { who: 'Minute 18', text: '"And the <code>Vehicle</code> class will also calculate the bill, print the receipt and update the free-spot count on the board."', a: 'god',
      why: 'A vehicle knows its plate and type, not prices or boards. Piling jobs onto a class that has none of the data is how god classes start. The fix: ask "which class has the data for this?" and put the method there.' },
    { who: 'Minute 30, asked "what if two cars arrive at once?"', text: '"That cannot happen, because we check <code>isFree()</code> before we park, so the spot is always free."', a: 'conc',
      why: 'The check and the action are two steps, and another thread can run between them. Checking first is exactly the bug, not the protection. The fix: name the shared object (the spot), the race, and the lock that makes the two steps one.' },
    { who: 'Minute 9', text: '"To be safe, I will build a generic plugin framework with a rule engine, so any feature can be added later without code."', a: 'pattern',
      why: 'Flexibility nobody asked for, built before the core works. It costs the minutes that the code needs, and it hides the design. The fix: keep the design plain, and add an interface only where a requirement says change is likely.' },
    { who: 'Minute 3 of a design round', text: '"Let me write the <code>Spot</code> class first and figure out the rest while I code."', a: 'code',
      why: 'Coding to discover the design means the design is whatever the first class happened to be. The fix: spend five minutes on requirements and five on entities; then the code has a plan to follow.' },
    { who: 'Minute 85 of a machine-coding round', text: '"My <code>main</code> is empty for now, but I can explain what it would print for each command."', a: 'demo',
      why: 'An explained program is not a running one. The fix: write the driver early, even if it only parks one car and prints the ticket, and grow it as each feature lands.' }
  ];
  var i = 0, answered = false, right = 0, tried = 0;
  var snip = k.h('div', { class: 'p02-snip' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var btns = {};
  var row = k.tools.apply(null, MODES.map(function (m) {
    var b = k.button(m[1], function () { pick(m[0]); });
    btns[m[0]] = b;
    return b;
  }));
  row.classList.add('p02-answers');
  var next = k.button('Next snippet', function () { i = (i + 1) % SNIPS.length; load(); }, 'primary',
    'Moves to the next of ten snippets (two for each failure mode) and clears the colours. After the tenth it starts again from the first; your score keeps counting.');

  function load() {
    answered = false;
    var s = SNIPS[i];
    snip.innerHTML = '<span class="who">Snippet ' + (i + 1) + ' of ' + SNIPS.length + ' · ' + s.who + '</span>' + s.text;
    Object.keys(btns).forEach(function (kk) { btns[kk].classList.remove('p02-ok', 'p02-no'); btns[kk].disabled = false; });
    note.firstChild.innerHTML = 'Which failure mode is this? Tap one of the five buttons above.';
    vars.set({ score: right + ' of ' + tried });
  }
  function pick(m) {
    if (answered) return;
    answered = true; tried++;
    var s = SNIPS[i], ok = m === s.a, name = MODES.filter(function (x) { return x[0] === s.a; })[0][1];
    if (ok) right++;
    btns[s.a].classList.add('p02-ok');
    if (!ok) btns[m].classList.add('p02-no');
    note.firstChild.innerHTML = (ok ? '<b>Right: ' + name + '.</b> ' : '<b>Not quite: this is ' + name + '.</b> ') + s.why;
    vars.set({ score: right + ' of ' + tried });
  }

  body.appendChild(snip);
  body.appendChild(row);
  k.explain('Failure-mode buttons', 'Your answer for the snippet shown. The correct mode turns green; if you picked another one, yours turns red. The caption explains what gives it away and what the candidate should have done.', row);
  body.appendChild(k.tools(next));
  body.appendChild(vars.el);
  body.appendChild(note);
  load();
});

/* ---------- 5. Time-box planner ---------- */
DSA.viz('p02-plan', function (body, k) {
  var NAMES = ['Clarify', 'Use cases', 'Entities', 'Relations', 'APIs', 'Diagram', 'Code', 'Walk flows', 'Extend'];
  var PLANS = {
    45: [5, 2, 3, 2, 3, 5, 13, 5, 7],
    60: [6, 3, 4, 3, 4, 6, 20, 6, 8],
    90: [8, 3, 4, 2, 5, 3, 45, 12, 8]
  };
  var CUT = [
    'Stop asking. State assumptions for the rest and write the requirement list now.',
    'Name the two core use cases and move on; the others can be one line each.',
    'Keep the five or six obvious classes. Decide the doubtful nouns later, when the code needs them.',
    'Draw the links straight into the class diagram instead of listing them first.',
    'Write signatures only for the two core use cases.',
    'Stop drawing. Core classes only, names and a few members, then start the code.',
    'Write the bodies of the two core methods only. Give signatures for the rest and say what they do.',
    'Walk one flow, the one with the most rules, and skip the second.',
    'You are at the end. Name what each extension would change, one or two sentences each.'
  ];
  var len = 45, minute = 20, sel = -1;
  var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'time-box plan for the round' });
  var vars = k.vars();
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var X0 = 114, X1 = 430, Y0 = 28, RH = 30;

  function spans() {
    var p = PLANS[len], out = [], t = 0;
    p.forEach(function (d) { out.push({ a: t, b: t + d }); t += d; });
    return out;
  }
  function planned(m) {
    var S = spans();
    for (var j = 0; j < S.length; j++) if (m < S[j].b) return j;
    return S.length - 1;
  }
  function name(j) { return len === 90 && j === 7 ? 'Run & test' : NAMES[j]; }
  function draw() {
    var S = spans(), P = planned(minute), sc = (X1 - X0) / len, axisY = Y0 + S.length * RH + 4;
    svg.textContent = '';
    S.forEach(function (sp, j) {
      var y = Y0 + j * RH;
      var g = k.s('g', { class: 'p02-pl-row' + (j === sel ? ' sel' : '') });
      g.appendChild(k.s('rect', { class: 'p02-pl-hit', x: 1, y: y + 1, width: 438, height: RH - 2, rx: 6 }));
      g.appendChild(k.s('rect', { class: 'p02-pl-track', x: X0, y: y + 6, width: X1 - X0, height: RH - 12, rx: 4 }));
      var stt = j === P && minute < len ? 's-active' : (sp.b <= minute ? 's-done' : '');
      g.appendChild(k.s('rect', { class: 'p02-pl-bar ' + stt, x: X0 + sp.a * sc, y: y + 6, width: Math.max(3, (sp.b - sp.a) * sc), height: RH - 12, rx: 4 }));
      g.appendChild(k.s('text', { class: 'p02-pl-name', x: 6, y: y + RH / 2 + 5, text: (j === sel ? '▸ ' : '') + name(j) }));
      g.appendChild(k.s('title', { text: name(j) + ': minutes ' + sp.a + ' to ' + sp.b }));
      g.addEventListener('click', function () { sel = sel === j ? -1 : j; update(); });
      svg.appendChild(g);
    });
    svg.appendChild(k.s('line', { class: 'p02-pl-axis', x1: X0, x2: X1, y1: axisY, y2: axisY }));
    [0, len / 3, 2 * len / 3, len].forEach(function (t) {
      svg.appendChild(k.s('text', { class: 'p02-pl-tick', x: X0 + t * sc, y: axisY + 16, 'text-anchor': 'middle', text: String(t) }));
    });
    var xm = X0 + minute * sc;
    svg.appendChild(k.s('line', { class: 'p02-pl-now', x1: xm, x2: xm, y1: Y0 - 4, y2: axisY }));
    svg.appendChild(k.s('text', { class: 'p02-pl-nowt', x: k.clamp(xm, 140, 400), y: 13, 'text-anchor': 'middle', text: 'minute ' + minute }));
    svg.setAttribute('viewBox', '0 0 440 ' + (axisY + 26));
  }
  function update() {
    var S = spans(), P = planned(minute);
    draw();
    var over = minute >= len;
    var msg = over ? '<b>Minute ' + len + ' of ' + len + ': time is up.</b> '
      : '<b>At minute ' + minute + ' of ' + len + '</b>, the plan has you in <b>' + name(P) + ' (' + S[P].a + ' to ' + S[P].b + ')</b>, with ' + (S[P].b - minute) + ' minute' + (S[P].b - minute === 1 ? '' : 's') + ' left for it. ';
    var status = 'tap a step';
    if (sel < 0) msg += 'Tap the step you are really on to compare.';
    else if (over && sel === S.length - 1) { status = 'on time'; msg += 'You are on the last step as time runs out: on time. Close with one sentence on what you would build next.'; }
    else if (sel === P && !over) { status = 'on time'; msg += 'You are in <b>' + name(sel) + '</b> too: on time. Keep going, and watch for the end of its box at minute ' + S[sel].b + '.'; }
    else if (minute === S[sel].b) { status = 'box ends now'; msg += 'You are in <b>' + name(sel) + '</b>, and its box ends at this minute. Wrap it up in a sentence and move to the next step now.'; }
    else if (minute > S[sel].b) {
      var late = minute - S[sel].b; status = 'behind ' + late + ' min';
      msg += 'You are still in <b>' + name(sel) + '</b>, which should have ended at minute ' + S[sel].b + ': <b>' + late + ' minute' + (late === 1 ? '' : 's') + ' behind</b>. ' + CUT[sel];
      if (sel < 6) msg += ' Every minute late here comes out of the code and the extension steps.';
    } else {
      var early = S[sel].a - minute; status = 'ahead ' + early + ' min';
      msg += 'You are already in <b>' + name(sel) + '</b>, planned from minute ' + S[sel].a + ': <b>' + early + ' minute' + (early === 1 ? '' : 's') + ' ahead</b>. Do not rush to fill them; spend them on edge cases, concurrency or a second extension.';
    }
    vars.set({ 'round': len + ' min', 'plan says': minute >= len ? 'done' : name(P), 'you are on': sel < 0 ? 'not set' : name(sel), status: status });
    note.firstChild.innerHTML = msg;
  }

  var slider = k.slider({ label: 'Clock: minute', min: 0, max: 45, value: minute, width: 200,
    on: function (v) { minute = v; update(); },
    help: 'Moves the clock to the current minute of the round. The vertical line moves, steps that should be finished turn green, and the step the plan expects now turns purple. Drag it slowly to feel how short the early boxes are.' });
  var seg = k.seg([['45', '45 min'], ['60', '60 min'], ['90', '90 min machine coding']], '45', function (v) {
    var old = len; len = +v;
    minute = Math.round(minute * len / old);
    slider.input.max = len; slider.set(minute); sel = -1; update();
  }, {
    name: '45 min / 60 min / 90 min machine coding',
    help: 'Picks the template. The nine steps keep their order, but the bars resize: in longer rounds almost all the extra time goes to code, and in machine coding step 8 becomes running the driver and the tests.'
  });
  body.appendChild(k.tools(seg, slider));
  body.appendChild(vars.el);
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['done', 'should be finished'], ['active', 'where the plan is now'], ['compare', 'the step you are on']]));
  body.appendChild(note);
  k.explain('Tap a step', 'Marks the step you are actually on (tap again to clear). The caption compares it with the plan and tells you how many minutes ahead or behind you are, and what to cut first if you are behind.', svg);
  update();
});
