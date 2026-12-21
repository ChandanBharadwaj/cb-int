/* Widgets for pages/25-room-booking.html
   p25-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p25-overlap  two bars A and B on a time line: B's start and end sliders, a jump to the four
                cases (apart, touching, partial, inside), and a closed / half-open switch; the
                overlap test is shown with the real numbers
   p25-tree     one room's calendar as a sorted map: find the two neighbours of a request by
                halving the sorted start times (floor and ceiling), against scanning every booking;
                a player steps through the real search and counts the comparisons
   p25-flows    four key flows as a sequence diagram (k.sequence + k.player): search and book,
                a clash then bookBest, cancel, a weekly series with one clashing week
   p25-day      a day planner for four rooms: pick a room and a slot, press Book; clashes are
                refused with the overlap test in numbers, back-to-back is accepted, tapping a
                booking cancels it
   p25-states   the booking lifecycle (k.stateMachine + k.stateButtons)
   p25-unique   the same two bookings against four database rules: unique start, unique start
                and end, one row per 15-minute slot, and an exclusion constraint
   p25-ext      the class diagram with "what changes?" for six extensions
   The rules match code/25-room-booking/RoomBooking.java and code-py/25-room-booking/room_booking.py:
   half-open intervals [start, end), a clash when a.start < b.end && b.start < a.end, and the
   floor / ceiling neighbours of the new start as the only possible clashes. */

(function () {
  if (document.getElementById('p25-style')) return;
  var st = document.createElement('style');
  st.id = 'p25-style';
  st.textContent =
    '.p25-axis{stroke:var(--border-strong);stroke-width:1.5}' +
    '.p25-grid{stroke:var(--border);stroke-width:1;stroke-dasharray:2 4}' +
    '.p25-tick{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p25-lane{fill:var(--text);font:700 13px var(--sans)}' +
    '.p25-sub{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p25-bar{fill:color-mix(in srgb,var(--f,var(--v-active)) 28%,var(--bg-card));stroke:var(--l,var(--v-active));stroke-width:1.6}' +
    '.p25-bar.s-dim{opacity:.35}' +
    '.p25-bar.p25-plain{fill:color-mix(in srgb,var(--text-soft) 18%,var(--bg-card));stroke:var(--text-soft)}' +
    '.p25-bar.click{cursor:pointer}' +
    '.p25-ask{fill:color-mix(in srgb,var(--l,var(--accent)) 16%,transparent);stroke:var(--l,var(--accent));stroke-width:2.2;stroke-dasharray:6 4}' +
    '.p25-clash{fill:var(--v-bad);opacity:.55}' +
    '.p25-in{fill:var(--text);font:700 12px var(--sans);pointer-events:none}' +
    '.p25-dot{stroke:var(--l,var(--text));stroke-width:2.2;fill:var(--l,var(--text))}' +
    '.p25-dot.open{fill:var(--bg-card)}' +
    '.p25-cell{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.2}' +
    '.p25-cell.s-active,.p25-cell.s-compare,.p25-cell.s-done,.p25-cell.s-bad,.p25-cell.s-frontier{fill:color-mix(in srgb,var(--f) 30%,var(--bg-card));stroke:var(--l);stroke-width:2}' +
    '.p25-cell.s-dim{opacity:.35}' +
    '.p25-ctext{fill:var(--text);font:700 12px var(--sans)}' +
    '.p25-flash{animation:p25-flash .6s ease-out 2}' +
    '@keyframes p25-flash{50%{opacity:.25}}' +
    '.p25-test{font:600 .9rem/1.6 var(--mono);margin:8px 0 2px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg-inset);overflow-x:auto}' +
    '.p25-test .t{color:var(--v-done);font-weight:800}' +
    '.p25-test .f{color:var(--v-bad);font-weight:800}' +
    '.p25-rules{width:100%;border-collapse:collapse;font-size:.86rem;margin-top:8px}' +
    '.p25-rules td,.p25-rules th{border-top:1px solid var(--border);padding:5px 6px;text-align:left;vertical-align:top}' +
    '.p25-rules th{font-size:.74rem;text-transform:uppercase;letter-spacing:.04em;color:var(--text-soft)}' +
    '.p25-rules tr.ok td:last-child{color:var(--v-done);font-weight:700}' +
    '.p25-rules tr.no td:last-child{color:var(--v-bad);font-weight:700}' +
    '.p25-log{margin:6px 0 0;padding-left:1.2em;font-size:.88rem;line-height:1.5}';
  document.head.appendChild(st);
})();

function p25Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

var P25 = {
  /* minutes of the day -> "14:30" */
  t: function (m) { var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; },
  span: function (b) { return P25.t(b.s) + '–' + P25.t(b.e); },
  overlaps: function (a, b) { return a.s < b.e && b.s < a.e; },
  /* the same neighbour logic as RoomSchedule.conflict: floor = last start <= s, ceiling = first start >= s */
  neighbours: function (list, s) {
    var sorted = list.slice().sort(function (a, b) { return a.s - b.s; }), fl = null, ce = null;
    sorted.forEach(function (b) { if (b.s <= s) fl = b; if (b.s >= s && !ce) ce = b; });
    return { floor: fl, ceil: ce };
  },
  clash: function (list, ask) {
    var n = P25.neighbours(list, ask.s);
    if (n.floor && n.floor.e > ask.s) return n.floor;
    if (n.ceil && n.ceil.s < ask.e) return n.ceil;
    return null;
  }
};

/* ================= class diagrams ================= */
DSA.viz('p25-classes', function (body, k) {
  var classes = [
    { id: 'Bd', name: 'Building', fields: ['- name', '- zone: ZoneId'], x: 70, y: 45 },
    { id: 'Rm', name: 'Room', fields: ['- seats', '- equipment'], x: 222, y: 45 },
    { id: 'Sch', name: 'RoomSchedule', fields: ['- byStart: TreeMap', '- lock'], methods: ['+ conflict(iv)'], x: 365, y: 45 },
    { id: 'Svc', name: 'BookingService', methods: ['+ search(c)', '+ book(room, iv)', '+ bookSeries(..)', '+ cancel(id)'], x: 150, y: 200 },
    { id: 'Bk', name: 'Booking', fields: ['- status', '- seriesId'], x: 375, y: 200 },
    { id: 'Sc', name: 'SearchCriteria', kind: 'record', fields: ['- when, seats', '- equipment'], x: 72, y: 340 },
    { id: 'Rc', name: 'Recurrence', kind: 'record', fields: ['- first, every'], methods: ['+ expand(zone)'], x: 228, y: 340 },
    { id: 'Iv', name: 'Interval', kind: 'record', fields: ['- start, end'], methods: ['+ overlaps(o)'], x: 375, y: 340 },
    { id: 'Spec', name: 'RoomSpec', kind: 'interface', methods: ['+ test(room)'], x: 66, y: 470 },
    { id: 'Ch', name: 'RoomChooser', kind: 'interface', methods: ['+ rank(free, c)'], x: 210, y: 470 },
    { id: 'BP', name: 'BookingPolicy', fields: ['- maxMinutes'], x: 370, y: 470 },
    { id: 'CP', name: 'CancellationPolicy', kind: 'interface', methods: ['+ feePercent(b, now)'], x: 110, y: 580 },
    { id: 'Ls', name: 'BookingListener', kind: 'interface', methods: ['+ on(event, b)'], x: 330, y: 580 }
  ];
  var rels = [
    { from: 'Bd', to: 'Rm', type: 'composition', toMult: '1..*' },
    { from: 'Sch', to: 'Rm', type: 'association', directed: true },
    { from: 'Sch', to: 'Bk', type: 'composition', toMult: '*' },
    { from: 'Bk', to: 'Iv', type: 'association', directed: true },
    { from: 'Svc', to: 'Sch', type: 'association', directed: true, toMult: '*' },
    { from: 'Svc', to: 'Sc', type: 'dependency' },
    { from: 'Sc', to: 'Spec', type: 'dependency' },
    { from: 'Svc', to: 'Rc', type: 'dependency' },
    { from: 'Rc', to: 'Iv', type: 'dependency' }
  ];
  var cd = k.classDiagram({ label: 'room booking classes', classes: classes, relations: rels, maxBox: 200 });
  var ROLE = {
    Bd: ['Building', 'An office (or a hotel) with its <b>time zone</b>, for example Asia/Kolkata. Rooms are found by building, and a "10:00 every Monday" series is worked out in this zone.', ['Rm']],
    Rm: ['Room', 'A physical room: id, seats, equipment (projector, video, whiteboard). It has <b>no</b> "booked" field, because a room is free at 09:00 and busy at 14:00. What is booked lives in the schedule.', ['Bd', 'Sch']],
    Sch: ['RoomSchedule', 'One room\'s calendar: its active bookings in a <b>TreeMap</b> keyed by start time, and the room\'s <b>lock</b>. Because active bookings never overlap, only the two neighbours of a new start can clash, so <code>conflict</code> costs O(log n).', ['Rm', 'Bk', 'Svc']],
    Svc: ['BookingService', 'The one entry point: search, book, hold, confirm, bookBest, bookSeries, cancel, checkIn and the sweeper. Every change to a room\'s bookings happens under that room\'s lock. It is built with the four objects in the bottom rows (the chooser, the two policies and the listeners), one constructor parameter each, so tests can pass their own.', ['Sch', 'Sc', 'Rc', 'Ch', 'BP', 'CP', 'Ls']],
    Bk: ['Booking', 'One claim on one room for one <b>Interval</b>: organiser, status (tentative, confirmed, checked in, completed, cancelled, no-show) and, for a series, the series id.', ['Sch', 'Iv', 'CP']],
    Iv: ['Interval', 'A half-open range <b>[start, end)</b> in minutes since 1970, UTC. The start belongs to it and the end does not, so 14:00–15:00 and 15:00–16:00 do not clash. <code>overlaps</code> is <code>start &lt; o.end &amp;&amp; o.start &lt; end</code>.', ['Bk', 'Rc']],
    Sc: ['SearchCriteria', 'What the person asked for: the interval, at least N seats, the equipment, the building. It builds a <b>RoomSpec</b> from those filters.', ['Svc', 'Spec']],
    Rc: ['Recurrence', '"Every 7 days at 10:00, 4 times." <code>expand(zone)</code> turns it into intervals in the building\'s time zone, so 10:00 stays 10:00 when the clocks change.', ['Svc', 'Iv']],
    BP: ['BookingPolicy', 'The house rules for a booking: the longest allowed, how far ahead, no start in the past. Kept in one place so that an admin can change them without touching the booking code.', ['Svc']],
    Spec: ['RoomSpec', 'A <b>specification</b>: one rule a room meets or not (at least 8 seats, has a projector, is in HQ). Rules combine with <code>and</code>, so a new filter is one small class.', ['Sc']],
    Ch: ['RoomChooser', 'A <b>strategy</b> that ranks the free rooms. <code>SMALLEST_FIT</code> offers the smallest room that fits first, so 3 people do not take the 20-seat room.', ['Svc']],
    CP: ['CancellationPolicy', 'A <b>strategy</b> for "may this be cancelled now, and at what fee?". Meeting rooms: free until the start. Hotels: free until 2 days before check-in, then the first night.', ['Bk', 'Svc']],
    Ls: ['BookingListener', 'The <b>observer</b>: told about every booked, cancelled and released booking. Calendar sync, e-mails and a waitlist listen here, so the booking code does not know them.', ['Svc']]
  };
  var note = p25Note(k);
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
  cd.set({});
  note.say('Top row: a <b>Building</b> has <b>Rooms</b>, and each room has one <b>RoomSchedule</b> that owns its <b>Bookings</b>; each booking covers one <b>Interval</b>. The <b>BookingService</b> in the middle is the entry point. The two bottom rows are what the service is built with, one constructor parameter each (lines to them are left out to keep the picture readable). Tap a class.');
});

DSA.viz('p25-ext', function (body, k) {
  var classes = [
    { id: 'Bd', name: 'Building', fields: ['- zone'], x: 70, y: 45 },
    { id: 'Rm', name: 'Room', fields: ['- seats'], x: 222, y: 45 },
    { id: 'RT', name: 'RoomType', fields: ['- rooms, rate'], x: 370, y: 45 },
    { id: 'Svc', name: 'BookingService', methods: ['+ book', '+ cancel'], x: 78, y: 175 },
    { id: 'Sch', name: 'RoomSchedule', fields: ['- byStart'], x: 245, y: 175 },
    { id: 'WL', name: 'Waitlist', fields: ['- queue'], x: 385, y: 175 },
    { id: 'Rc', name: 'Recurrence', fields: ['- rule'], x: 70, y: 300 },
    { id: 'Bk', name: 'Booking', fields: ['- status', '- interval'], x: 222, y: 300 },
    { id: 'RP', name: 'RatePlan', fields: ['- price rule'], x: 370, y: 300 },
    { id: 'OB', name: 'OverbookingPolicy', kind: 'interface', methods: ['+ limit(rooms)'], x: 110, y: 420 },
    { id: 'Hd', name: 'HoldExpiry', fields: ['- expiresAt'], x: 330, y: 420 }
  ];
  var rels = [
    { from: 'Bd', to: 'Rm', type: 'composition', toMult: '*' },
    { from: 'Rm', to: 'RT', type: 'association', directed: true },
    { from: 'Svc', to: 'Sch', type: 'association', directed: true, toMult: '*' },
    { from: 'Sch', to: 'Rm', type: 'association', directed: true },
    { from: 'Sch', to: 'Bk', type: 'composition', toMult: '*' },
    { from: 'WL', to: 'Sch', type: 'dependency' },
    { from: 'Svc', to: 'Rc', type: 'dependency' },
    { from: 'Bk', to: 'RP', type: 'association', directed: true },
    { from: 'Svc', to: 'OB', type: 'association', directed: true },
    { from: 'Bk', to: 'Hd', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'room booking classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Bd', 'Rm', 'Svc', 'Sch', 'Bk'], EXT = ['RT', 'WL', 'Rc', 'RP', 'OB', 'Hd'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core, cut down to the classes the extensions touch. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Fewer purple boxes means a cheaper feature.' },
    series: { changed: ['Svc', 'Bk'], added: ['Rc'], say: '<b>Recurring meetings.</b> New: <b>Recurrence</b> ("every Monday 10:00, 4 times"), expanded into intervals in the building\'s zone. Changed: <b>BookingService</b> gains <code>bookSeries</code>, which checks every occurrence under the room\'s one lock and then books all (or the free ones, by choice); <b>Booking</b> gains a <code>seriesId</code> so "cancel this and the following" can find its siblings. <b>RoomSchedule</b> does not change: a series is several intervals in one room.' },
    hotel: { changed: ['Svc'], added: ['OB', 'RT'], say: '<b>Hotel overbooking.</b> A hotel guest books a room <b>type</b> (deluxe), not room 412, so the hotel sells a <b>count</b> per night. New: <b>RoomType</b> (rooms, rate) and an <b>OverbookingPolicy</b> strategy: "sell up to 10% more than we have", a business bet that some guests cancel late or never come. Changed: the service checks the count against <code>limit(rooms)</code> for every night. On the night, guests who do not fit are <b>walked</b>: sent to a similar hotel at the hotel\'s cost.' },
    wait: { changed: ['Svc'], added: ['WL'], say: '<b>Waitlist.</b> New: a <b>Waitlist</b> per room and day. Changed: only the wiring, because the service already tells its <b>listeners</b> about every cancellation and no-show: the waitlist is one more observer. It offers the freed slot to the first person in line with a short hold, so two people on the list cannot both get it.' },
    types: { changed: ['Rm', 'Bk'], added: ['RT', 'RP'], say: '<b>Room types and rate plans.</b> New: <b>RoomType</b> (deluxe, suite) and <b>RatePlan</b> (flexible, non-refundable, breakfast included), a strategy for the price per night. Changed: <b>Room</b> points to its type, and <b>Booking</b> stores the plan and the price <b>at the moment of booking</b>, so a later price change does not change what the guest agreed to.' },
    zones: { changed: ['Bd'], added: [], say: '<b>Time zones.</b> Changed: <b>Building</b> carries a zone, which the core already has. <b>Interval</b> stays in UTC minutes, so comparing two bookings is never affected by zones. Only the edges convert: user input in the building\'s local time goes to UTC, and display goes back. A weekly series is expanded in local time, so a 09:00 London meeting stays 09:00 after the clocks change.' },
    hold: { changed: ['Bk', 'Sch'], added: ['Hd'], say: '<b>Holds</b> (a room kept for 15 minutes while the organiser confirms, or a hotel room while the guest pays). Changed: <b>Booking</b> gets the state TENTATIVE and an <code>expiresAt</code>; <b>RoomSchedule</b> treats a stale hold as free when it meets one (lazy expiry) and a sweeper tidies the rest. The movie booking page covers holds, expiry and late payments in depth.' }
  };
  var note = p25Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['series', 'Recurring'], ['hotel', 'Overbooking'], ['wait', 'Waitlist'], ['types', 'Room types, rates'], ['zones', 'Time zones'], ['hold', 'Holds']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= the overlap rule ================= */
DSA.viz('p25-overlap', function (body, k) {
  var A = { s: 600, e: 660 }, B = { s: 630, e: 690 }, closed = false;
  var T0 = 480, T1 = 780, X0 = 34, X1 = 424;
  function x(m) { return X0 + (X1 - X0) * (m - T0) / (T1 - T0); }
  var svg = k.s('svg', { viewBox: '0 0 440 150', role: 'img', 'aria-label': 'two time ranges A and B on a line from 08:00 to 13:00' });
  var test = k.h('div', { class: 'p25-test' });
  var note = p25Note(k);
  var CASES = { apart: [480, 570], touch: [660, 720], part: [630, 690], inside: [615, 645] };
  function kind() {
    if (B.e < A.s || B.s > A.e) return 'apart';
    if (B.e === A.s || B.s === A.e) return 'touch';
    if (B.s >= A.s && B.e <= A.e) return 'inside';
    if (B.s <= A.s && B.e >= A.e) return 'around';
    return 'part';
  }
  function txt(cls, xx, y, s, anchor) { var t = k.s('text', { class: cls, x: xx, y: y, 'text-anchor': anchor || 'middle' }); t.textContent = s; svg.appendChild(t); return t; }
  function bar(b, y, cls, label) {
    svg.appendChild(k.s('rect', { class: 'p25-bar ' + cls, x: x(b.s), y: y, width: x(b.e) - x(b.s), height: 24, rx: 4 }));
    svg.appendChild(k.s('circle', { class: 'p25-dot ' + cls, cx: x(b.s), cy: y + 12, r: 5 }));
    svg.appendChild(k.s('circle', { class: 'p25-dot ' + cls + (closed ? '' : ' open'), cx: x(b.e), cy: y + 12, r: 5 }));
    txt('p25-lane', 14, y + 17, label);
  }
  function draw() {
    svg.textContent = '';
    var AY = 108;
    for (var m = T0; m <= T1; m += 60) {
      svg.appendChild(k.s('line', { class: 'p25-grid', x1: x(m), x2: x(m), y1: 14, y2: AY }));
      txt('p25-tick', x(m), AY + 20, P25.t(m));
    }
    svg.appendChild(k.s('line', { class: 'p25-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    var lt = closed ? '<=' : '<';
    var c1 = closed ? B.s <= A.e : B.s < A.e, c2 = closed ? A.s <= B.e : A.s < B.e, hit = c1 && c2;
    var lo = Math.max(A.s, B.s), hi = Math.min(A.e, B.e);
    bar(A, 22, 's-active', 'A');
    bar(B, 66, hit ? 's-bad' : 's-done', 'B');
    if (hi > lo) svg.appendChild(k.s('rect', { class: 'p25-clash', x: x(lo), y: 18, width: x(hi) - x(lo), height: 76 }));
    else if (hi === lo && closed) svg.appendChild(k.s('rect', { class: 'p25-clash', x: x(lo) - 3, y: 18, width: 6, height: 76 }));
    function row(l, r, v) { return '<div>' + l + ' <span class="' + (v ? 't">true' : 'f">false') + '</span>   ' + r + '</div>'; }
    test.innerHTML =
      row('B.start ' + lt + ' A.end', '(' + P25.t(B.s) + ' ' + lt + ' ' + P25.t(A.e) + ')', c1) +
      row('A.start ' + lt + ' B.end', '(' + P25.t(A.s) + ' ' + lt + ' ' + P25.t(B.e) + ')', c2) +
      '<div>both true? <span class="' + (hit ? 'f">CLASH' : 't">no clash') + '</span></div>';
    var kd = kind(), say;
    if (kd === 'touch') say = closed
      ? '<b>Touching ends, closed rule.</b> With [start, end] both ends belong to the range, so A and B share the instant ' + P25.t(lo) + ' and count as a clash. A room could never host back-to-back meetings. Switch to half-open.'
      : '<b>Touching ends, half-open rule.</b> A ends at ' + P25.t(A.e === B.s ? A.e : A.s) + ' and the end does not belong to the range (hollow dot), so the next meeting may start exactly then. <code>' + P25.t(B.s) + ' &lt; ' + P25.t(A.e) + '</code> is false, so there is no clash. This is what people expect from a calendar.';
    else if (kd === 'apart') say = '<b>Apart.</b> There is a gap between them, so one of the two comparisons is false under either rule. Notice that you never need a third check for "B is before A" or "B is after A": the two comparisons cover both.';
    else if (kd === 'inside') say = '<b>B inside A.</b> Both comparisons are true, so it is a clash. A common bug checks only "does B\'s start or end fall inside A?" and then misses the opposite case, A inside B. The two-comparison test catches every case.';
    else if (kd === 'around') say = '<b>B around A.</b> B starts before A and ends after it. Neither of B\'s ends falls inside A, yet they clash, and the two-comparison test says so.';
    else say = '<b>Partial overlap.</b> They share ' + P25.t(lo) + '–' + P25.t(hi) + ' (red). Both comparisons are true, so it is a clash under either rule.';
    note.say(say);
  }
  var sS = k.slider({ label: 'B starts', min: T0, max: T1 - 15, step: 15, value: B.s, fmt: P25.t, on: function (v) { B.s = v; if (B.e <= B.s) { B.e = B.s + 15; sE.set(B.e); } seg.set(null); draw(); },
    help: 'Moves the start of B. Drag it to 11:00 to make B touch A\'s end. The two comparisons below update with the real times, and B turns red when both are true.' });
  var sE = k.slider({ label: 'B ends', min: T0 + 15, max: T1, step: 15, value: B.e, fmt: P25.t, on: function (v) { B.e = v; if (B.s >= B.e) { B.s = B.e - 15; sS.set(B.s); } seg.set(null); draw(); },
    help: 'Moves the end of B. Drag it to 10:00 to make B end where A starts; that is the other touching case.' });
  var seg = k.seg([['apart', 'Apart'], ['touch', 'Touching'], ['part', 'Partial'], ['inside', 'Inside']], 'part', function (v) {
    B.s = CASES[v][0]; B.e = CASES[v][1]; sS.set(B.s); sE.set(B.e); draw();
  }, { name: 'Apart / Touching / Partial / Inside', help: 'Jumps B to one of the four cases you must get right. Touching is the one that decides between the two rules: try it with both settings of the rule.' });
  var rule = k.seg([['half', 'Half-open [s, e)'], ['closed', 'Closed [s, e]']], 'half', function (v) { closed = v === 'closed'; draw(); },
    { name: 'Half-open / Closed', help: 'Changes what the end time means. Half-open: the end is not part of the range (hollow dot), so the test uses <code>&lt;</code>. Closed: the end is part of it (filled dot), so the test uses <code>&lt;=</code>. Only the touching case gives a different answer.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sS, sE));
  body.appendChild(k.tools(rule));
  body.appendChild(k.stage(svg));
  body.appendChild(test);
  body.appendChild(note);
  draw();
});

/* ================= sorted map against a scan ================= */
DSA.viz('p25-tree', function (body, k) {
  var BK = [[510, 540], [540, 600], [630, 660], [660, 720], [750, 780], [780, 840], [840, 900], [930, 990], [1020, 1050]].map(function (p, i) { return { i: i, s: p[0], e: p[1] }; });
  var ask = { s: 870, e: 930 }, method = 'tree';
  var T0 = 480, T1 = 1080, X0 = 20, X1 = 420, CW = 44, CX = 22;
  function x(m) { return X0 + (X1 - X0) * (m - T0) / (T1 - T0); }
  var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'one room\'s bookings on a day line and their sorted start times' });
  var vars = k.vars();
  function build() {
    var fr = [], n = BK.length, cmp = 0;
    function snap(o) { o.cmp = cmp; fr.push(o); }
    if (method === 'tree') {
      var lo = 0, hi = n - 1, fl = -1;
      snap({ lo: lo, hi: hi, note: 'You ask for ' + P25.span(ask) + '. The bookings are kept sorted by start time and never overlap, so only two of them can clash: the last one starting at or before ' + P25.t(ask.s) + ' (the <b>floor</b>) and the first one starting at or after it (the <b>ceiling</b>). Find them by halving.' });
      while (lo <= hi) {
        var mid = (lo + hi) >> 1; cmp++;
        if (BK[mid].s <= ask.s) {
          fl = mid;
          snap({ lo: lo, hi: hi, mid: mid, note: 'Look at the middle start, ' + P25.t(BK[mid].s) + '. It is at or before ' + P25.t(ask.s) + ', so the floor is this booking or one to its right. Drop the left part.' });
          lo = mid + 1;
        } else {
          snap({ lo: lo, hi: hi, mid: mid, note: 'Look at the middle start, ' + P25.t(BK[mid].s) + '. It is after ' + P25.t(ask.s) + ', so the floor is to its left. Drop the right part.' });
          hi = mid - 1;
        }
      }
      var ce = fl >= 0 && BK[fl].s === ask.s ? fl : fl + 1;
      if (ce >= n) ce = -1;
      snap({ fl: fl, ce: ce, note: 'Done halving: the floor is ' + (fl >= 0 ? P25.span(BK[fl]) : 'none (nothing starts that early)') + ' and the ceiling is ' + (ce >= 0 ? P25.span(BK[ce]) : 'none (nothing starts later)') + '. In Java these are <code>floorEntry</code> and <code>ceilingEntry</code>; in Python, <code>bisect</code>.' });
      if (fl >= 0) {
        cmp++;
        if (BK[fl].e > ask.s) { snap({ fl: fl, ce: ce, hit: fl, done: 1, note: 'Floor check: it ends at ' + P25.t(BK[fl].e) + ', after your start ' + P25.t(ask.s) + ' (' + P25.t(BK[fl].e) + ' &gt; ' + P25.t(ask.s) + '). <b>Clash</b>, found with ' + cmp + ' comparisons.' }); return fr; }
        snap({ fl: fl, ce: ce, ok1: 1, note: 'Floor check: it ends at ' + P25.t(BK[fl].e) + ', which is not after your start ' + P25.t(ask.s) + '. No clash on the left' + (BK[fl].e === ask.s ? ': it ends exactly when you start, and back-to-back is allowed.' : '.') });
      }
      if (ce >= 0) {
        cmp++;
        if (BK[ce].s < ask.e) { snap({ fl: fl, ce: ce, hit: ce, done: 1, note: 'Ceiling check: it starts at ' + P25.t(BK[ce].s) + ', before your end ' + P25.t(ask.e) + '. <b>Clash</b>, found with ' + cmp + ' comparisons.' }); return fr; }
        snap({ fl: fl, ce: ce, ok2: 1, note: 'Ceiling check: it starts at ' + P25.t(BK[ce].s) + ', not before your end ' + P25.t(ask.e) + (BK[ce].s === ask.e ? ' (it starts exactly when you finish: fine)' : '') + '. No clash on the right.' });
      }
      snap({ fl: fl, ce: ce, done: 1, free: 1, note: '<b>Free</b>, after ' + cmp + ' comparisons. Every other booking ends before the floor starts or starts after the ceiling, so none of them needs a look. With 1,000 bookings in the room this is about 10 halving steps plus 2 checks.' });
    } else {
      snap({ note: 'You ask for ' + P25.span(ask) + '. The scan looks at every booking in turn and applies the overlap test to each.' });
      for (var i = 0; i < n; i++) {
        cmp++;
        if (P25.overlaps(BK[i], ask)) { snap({ cur: i, hit: i, done: 1, note: 'Booking ' + P25.span(BK[i]) + ' overlaps yours. <b>Clash</b>, after looking at ' + cmp + ' bookings.' }); return fr; }
        snap({ cur: i, note: 'Booking ' + P25.span(BK[i]) + ': no overlap. Next.' });
      }
      snap({ done: 1, free: 1, note: '<b>Free</b>, but only after looking at all ' + n + ' bookings: the scan cannot stop early when the answer is "free", and "free" is the answer search wants for most rooms. With 1,000 bookings it is 1,000 looks for every room you search.' });
    }
    return fr;
  }
  function draw(f) {
    svg.textContent = '';
    var AY = 104;
    function txt(cls, xx, y, s, a) { var t = k.s('text', { class: cls, x: xx, y: y, 'text-anchor': a || 'middle' }); t.textContent = s; svg.appendChild(t); }
    for (var m = T0; m <= T1; m += 120) {
      svg.appendChild(k.s('line', { class: 'p25-grid', x1: x(m), x2: x(m), y1: 6, y2: AY }));
      txt('p25-tick', x(m), AY + 18, P25.t(m));
    }
    svg.appendChild(k.s('line', { class: 'p25-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    svg.appendChild(k.s('rect', { class: 'p25-ask', x: x(ask.s), y: 10, width: x(ask.e) - x(ask.s), height: 26, rx: 4, style: f.hit != null ? '--l:var(--v-bad)' : (f.free ? '--l:var(--v-done)' : '') }));
    function stateOf(i) {
      if (f.hit === i) return 'bad';
      if (method === 'tree') {
        if (f.fl === i || f.ce === i) return 'compare';
        if (f.mid === i) return 'active';
        if (f.lo != null && (i < f.lo || i > f.hi)) return 'dim';
        if (f.fl != null) return 'dim';
        return null;
      }
      if (f.cur === i) return 'active';
      if (f.cur != null && i < f.cur) return 'frontier';
      return null;
    }
    BK.forEach(function (b, i) {
      var st = stateOf(i);
      svg.appendChild(k.s('rect', { class: 'p25-bar ' + (st ? 's-' + st : 'p25-plain'), x: x(b.s), y: 52, width: x(b.e) - x(b.s), height: 26, rx: 3 }));
      var cx = CX + i * CW;
      svg.appendChild(k.s('rect', { class: 'p25-cell' + (st ? ' s-' + st : ''), x: cx + 1, y: 146, width: CW - 2, height: 34, rx: 5 }));
      txt('p25-ctext', cx + CW / 2, 168, P25.t(b.s).replace(/^0/, ''));
    });
    txt('p25-sub', 14, 140, method === 'tree' ? 'Sorted start times (the map\'s keys)' : 'Bookings, looked at one by one', 'start');
        vars.set({ 'you ask': P25.span(ask), 'comparisons': f.cmp, 'bookings in the room': BK.length });
  }
  var player = null;
  function rebuild() { player.set(build()); }
  var sS = k.slider({ label: 'You ask from', min: 480, max: 1020, step: 15, value: ask.s, fmt: P25.t, on: function (v) { var len = ask.e - ask.s; ask.s = v; ask.e = Math.min(1080, v + len); rebuild(); },
    help: 'Moves the start of your request along the day. Put it at 15:00 to sit exactly between two bookings, or on top of one to see a clash.' });
  var sL = k.slider({ label: 'For', min: 15, max: 120, step: 15, value: ask.e - ask.s, fmt: function (v) { return v + ' min'; }, on: function (v) { ask.e = Math.min(1080, ask.s + v); rebuild(); },
    help: 'How long your meeting is. A longer request can reach past the ceiling\'s start, which is the second of the two checks.' });
  var seg = k.seg([['tree', 'Sorted map'], ['scan', 'Scan every booking']], 'tree', function (v) { method = v; rebuild(); },
    { name: 'Sorted map / Scan every booking', help: 'Switches how the clash is found. The sorted map halves the sorted start times to find two neighbours and checks only them; the scan applies the overlap test to every booking. Compare the comparisons chip at the end of each run.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sS, sL));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  player = k.player({ frames: [], interval: 1300, draw: draw });
  body.appendChild(k.legend([['', 'dashed: your request'], ['active', 'looking at now'], ['compare', 'floor / ceiling'], ['dim', 'ruled out'], ['frontier', 'already scanned'], ['bad', 'clash']]));
  rebuild();
});

/* ================= key flows ================= */
DSA.viz('p25-flows', function (body, k) {
  var ACTORS = [
    { id: 'app', name: 'Employee app', short: 'App' },
    { id: 'svc', name: 'BookingService', short: 'Service' },
    { id: 'sch', name: 'Maple schedule', short: 'Maple' },
    { id: 'ls', name: 'Listeners', short: 'Listeners' }
  ];
  var FLOWS = {
    book: [
      { from: 'app', to: 'svc', text: 'search(criteria)', note: 'Asha needs a room for 8 people with a projector, Monday 14:00–15:00. The app sends the criteria.' },
      { from: 'svc', to: 'svc', text: 'filter rooms', note: 'The service first applies the cheap filters to the room list (seats, equipment, building) with no lock: Cedar has 4 seats and no projector, so it is out. Maple, Oak and Teak remain.' },
      { from: 'svc', to: 'sch', text: 'conflict(14–15)?', note: 'For each remaining room it asks that room\'s schedule whether anything clashes with 14:00–15:00: two neighbour lookups in a sorted map, under the room\'s lock for a moment.' },
      { from: 'sch', to: 'svc', text: 'none', kind: 'return', note: 'Maple is free (and so are Oak and Teak). Search only <b>reads</b>: its answer can be stale a second later, and that is fine, because booking checks again.' },
      { from: 'svc', to: 'app', text: 'Maple, Oak, Teak', kind: 'return', note: 'The <b>RoomChooser</b> strategy ranks them smallest first, so the 8-seat room is offered before the 20-seat one.' },
      { from: 'app', to: 'svc', text: 'book(Maple, 14–15)', note: 'Asha taps Maple.' },
      { from: 'svc', to: 'sch', text: 'lock; conflict?', note: 'Now the check that counts: under Maple\'s lock, the service checks the policy (not in the past, at most 4 hours) and looks for a clash again.' },
      { from: 'sch', to: 'svc', text: 'none: insert B1', kind: 'return', note: 'Still free, so B1 is inserted into the sorted map while the lock is still held. Check and insert are one step that no other request can split.' },
      { from: 'svc', to: 'ls', text: 'booked B1', kind: 'async', note: 'The listeners hear about it: calendar sync adds the event to Asha\'s calendar, and the attendees get an invitation. The service does not wait for them.' },
      { from: 'svc', to: 'app', text: 'B1 CONFIRMED', kind: 'return', note: 'Asha has the room. Search, then book with a fresh check under the lock: that is the whole happy path.' }
    ],
    clash: [
      { from: 'app', to: 'svc', text: 'book(Maple, 14:30–15:30)', note: 'Ravi saw Maple free on a search screen that is a minute old, and asks for 14:30–15:30.' },
      { from: 'svc', to: 'sch', text: 'lock; conflict?', note: 'Under Maple\'s lock: the floor of 14:30 is B1, 14:00–15:00.' },
      { from: 'sch', to: 'svc', text: 'B1 clashes', kind: 'return', note: 'B1 ends at 15:00, after Ravi\'s start 14:30, and starts at 14:00, before his end 15:30: <code>14:30 &lt; 15:00 &amp;&amp; 14:00 &lt; 15:30</code>. A clash. Nothing is written.' },
      { from: 'svc', to: 'app', text: '409: clashes 14–15', kind: 'return', note: 'The app says "Maple is taken from 14:00 to 15:00" and offers the next room.' },
      { from: 'app', to: 'svc', text: 'bookBest(criteria)', note: 'Ravi presses "book the best free room". bookBest runs the search and tries rooms in rank order.' },
      { from: 'svc', to: 'svc', text: 'try Oak', note: 'Maple is not free any more, so the best is Oak. If someone took Oak between the search and the booking, bookBest would catch the clash and try Teak.' },
      { from: 'svc', to: 'app', text: 'B2 Oak CONFIRMED', kind: 'return', note: 'Ravi gets Oak, 14:00–15:00. A clash is a normal answer, not an error: the user gets choices.' }
    ],
    cancel: [
      { from: 'app', to: 'svc', text: 'cancel(B1)', note: 'At 11:00 Asha\'s meeting is called off. She cancels B1.' },
      { from: 'svc', to: 'sch', text: 'lock; remove B1', note: 'Under Maple\'s lock the service asks the <b>CancellationPolicy</b>: for meeting rooms, free until the start. B1 becomes CANCELLED and leaves the sorted map.' },
      { from: 'sch', to: 'svc', text: '14–15 free', kind: 'return', note: 'The slot is free the moment the lock is released. Cancelled bookings stay in the bookings table for history, but not in the room\'s calendar.' },
      { from: 'svc', to: 'ls', text: 'cancelled B1', kind: 'async', note: 'Listeners hear it: the calendar event is removed, the attendees are told, and a waitlist (an extension) could offer the slot to the next person.' },
      { from: 'svc', to: 'app', text: 'cancelled, fee 0', kind: 'return', note: 'Asha sees the cancellation.' },
      { from: 'app', to: 'svc', text: 'book(Maple, 14–15)', note: 'A minute later Meera asks for Maple, 14:00–15:00.' },
      { from: 'svc', to: 'sch', text: 'lock; conflict?', note: 'Nothing clashes now.' },
      { from: 'svc', to: 'app', text: 'B3 CONFIRMED', kind: 'return', note: 'Meera has it. Cancel and rebook are a remove and an insert in the same sorted map.' }
    ],
    series: [
      { from: 'app', to: 'svc', text: 'bookSeries(Mon 10:00 ×4)', note: 'The team wants Maple every Monday 10:00–11:00 for four weeks, all or nothing.' },
      { from: 'svc', to: 'svc', text: 'expand in IST', note: 'The <b>Recurrence</b> is expanded in the building\'s time zone (Asia/Kolkata): 2, 9, 16 and 23 March at 10:00 local time, each turned into a UTC interval.' },
      { from: 'svc', to: 'sch', text: 'lock; check all 4', note: 'All four checks happen under Maple\'s lock, held once for the whole series, so nobody can slip a booking in between the checks and the writes.' },
      { from: 'sch', to: 'svc', text: '16 Mar clashes', kind: 'return', note: 'Li already has 16 March 10:30–11:00. One occurrence clashes.' },
      { from: 'svc', to: 'app', text: 'refused: 16 Mar', kind: 'return', note: 'All or nothing: nothing was written. The app shows which week clashes and offers to book the rest.' },
      { from: 'app', to: 'svc', text: 'bookSeries(skip clashes)', note: 'The organiser accepts: book the free weeks and list the clash.' },
      { from: 'svc', to: 'sch', text: 'lock; insert 3', note: 'Under the lock again (the world may have changed since the first try), the service checks the four again and inserts the three free ones, all with the same series id.' },
      { from: 'svc', to: 'ls', text: 'booked ×3', kind: 'async', note: 'The calendar gets a series with one exception on 16 March.' },
      { from: 'svc', to: 'app', text: '3 booked, 1 clash', kind: 'return', note: 'A series in one room takes one lock. A series across several rooms would take their locks in a fixed order (by room id), so two such series cannot deadlock.' }
    ]
  };
  var INTRO = {
    book: 'Search, then book: Asha finds a room for 8 with a projector. Press play, or step with the arrows.',
    clash: 'A clash: Ravi asks for an overlapping slot, is refused, then takes the next best room.',
    cancel: 'Cancel: the slot is free at once and someone else books it.',
    series: 'A weekly series in which one week clashes: all or nothing first, then book the free weeks.'
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['book', 'Search and book'], ['clash', 'Clash'], ['cancel', 'Cancel'], ['series', 'Weekly series']], 'book', function (v) { load(v); }, {
    name: 'Search and book / Clash / Cancel / Weekly series',
    help: 'Picks which flow the diagram plays. Watch the step where the service takes the room\'s lock: every check that decides happens inside it, and search happens outside.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1800, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    seq = k.sequence({ label: 'room booking flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('book');
});

/* ================= the day planner ================= */
DSA.viz('p25-day', function (body, k) {
  var ROOMS = [['Cedar', 4], ['Maple', 8], ['Oak', 12], ['Teak', 20]];
  var START = {
    Cedar: [[540, 600, 'Li'], [780, 810, 'Dev']],
    Maple: [[600, 660, 'Sam'], [840, 900, 'Asha'], [900, 960, 'Dev']],
    Oak: [[660, 750, 'Ravi'], [960, 1020, 'Meera']],
    Teak: [[570, 690, 'Kiran'], [840, 960, 'Board']]
  };
  var cal, room = 'Maple', ask = { s: 870, e: 930 }, flash = null, log = [];
  var T0 = 480, T1 = 1080, X0 = 72, X1 = 428, RY = 26, RH = 44;
  function x(m) { return X0 + (X1 - X0) * (m - T0) / (T1 - T0); }
  function reset() {
    cal = {}; Object.keys(START).forEach(function (r) { cal[r] = START[r].map(function (b) { return { s: b[0], e: b[1], who: b[2] }; }); });
    log = []; flash = null;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 ' + (RY + RH * 4 + 30), role: 'img', 'aria-label': 'a day planner for four meeting rooms from 08:00 to 18:00' });
  var vars = k.vars();
  var note = p25Note(k);
  var logEl = k.h('ol', { class: 'p25-log' });
  function txt(cls, xx, y, s, a) { var t = k.s('text', { class: cls, x: xx, y: y, 'text-anchor': a || 'middle' }); t.textContent = s; svg.appendChild(t); return t; }
  function draw() {
    svg.textContent = '';
    var AY = RY + RH * 4;
    for (var m = T0; m <= T1; m += 120) {
      svg.appendChild(k.s('line', { class: 'p25-grid', x1: x(m), x2: x(m), y1: RY - 6, y2: AY }));
      txt('p25-tick', x(m), AY + 20, P25.t(m));
    }
    svg.appendChild(k.s('line', { class: 'p25-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    var list = cal[room], nb = P25.neighbours(list, ask.s), hit = P25.clash(list, ask);
    ROOMS.forEach(function (rm, r) {
      var y = RY + r * RH;
      txt('p25-lane', 6, y + 18, rm[0], 'start');
      txt('p25-sub', 6, y + 33, rm[1] + ' seats', 'start');
      cal[rm[0]].forEach(function (b) {
        var st = rm[0] !== room ? null : (b === hit ? 'bad' : (b === nb.floor || b === nb.ceil) ? 'compare' : null);
        var cls = 'p25-bar click ' + (b.who === 'You' ? 's-done' : st ? 's-' + st : 'p25-plain') + (b === hit && st === 'bad' && flash === 'clash' ? ' p25-flash' : '') + (b === flash ? ' p25-flash' : '');
        var rect = k.s('rect', { class: cls, x: x(b.s), y: y + 4, width: x(b.e) - x(b.s), height: 30, rx: 4, tabindex: 0, role: 'button', 'aria-label': 'Cancel ' + b.who + ' ' + P25.span(b) });
        rect.appendChild(k.s('title', { text: b.who + ' ' + P25.span(b) + ' (tap to cancel)' }));
        rect.addEventListener('click', function () { cancel(rm[0], b); });
        rect.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cancel(rm[0], b); } });
        svg.appendChild(rect);
        if (x(b.e) - x(b.s) >= 26) txt('p25-in', (x(b.s) + x(b.e)) / 2, y + 23, b.who.charAt(0));
      });
      if (rm[0] === room) {
        svg.appendChild(k.s('rect', { class: 'p25-ask', x: x(ask.s), y: y + 1, width: x(ask.e) - x(ask.s), height: 36, rx: 5, style: hit ? '--l:var(--v-bad)' : '--l:var(--v-done)' }));
        if (hit) { var lo = Math.max(hit.s, ask.s), hi = Math.min(hit.e, ask.e); svg.appendChild(k.s('rect', { class: 'p25-clash', x: x(lo), y: y + 1, width: x(hi) - x(lo), height: 36 })); }
      }
    });
    vars.set({ room: room, 'you ask': P25.span(ask), floor: nb.floor ? nb.floor.who + ' ' + P25.span(nb.floor) : 'none', ceiling: nb.ceil ? nb.ceil.who + ' ' + P25.span(nb.ceil) : 'none', verdict: hit ? 'clash' : 'free' });
    logEl.textContent = '';
    log.slice(-4).forEach(function (l) { logEl.appendChild(k.h('li', { html: l })); });
    var say;
    if (hit) say = '<b>Clash</b> with ' + hit.who + '\'s ' + P25.span(hit) + ': <code>' + P25.t(ask.s) + ' &lt; ' + P25.t(hit.e) + '</code> and <code>' + P25.t(hit.s) + ' &lt; ' + P25.t(ask.e) + '</code> are both true. Book would be refused.';
    else {
      var touch = (nb.floor && nb.floor.e === ask.s) ? nb.floor : (nb.ceil && nb.ceil.s === ask.e) ? nb.ceil : null;
      say = '<b>Free.</b> ' + (touch ? 'It touches ' + touch.who + '\'s ' + P25.span(touch) + ' at ' + (touch.e === ask.s ? P25.t(ask.s) : P25.t(ask.e)) + ', and with half-open intervals <code>' + P25.t(touch.e === ask.s ? ask.s : touch.s) + ' &lt; ' + P25.t(touch.e === ask.s ? touch.e : ask.e) + '</code> is false: back-to-back is allowed. ' : '') + 'Only the floor and ceiling (amber) needed a check.';
    }
    note.say(say + (flash === 'clash' ? ' <b>Refused</b>: nothing was written.' : ''));
  }
  function book() {
    var hit = P25.clash(cal[room], ask);
    if (hit) { flash = 'clash'; log.push('<b>Refused</b> ' + room + ' ' + P25.span(ask) + ': clashes with ' + hit.who + ' ' + P25.span(hit) + '.'); draw(); flash = null; return; }
    var b = { s: ask.s, e: ask.e, who: 'You' };
    cal[room].push(b); flash = b;
    log.push('<b>Booked</b> ' + room + ' ' + P25.span(ask) + ' for you.');
    draw(); flash = null;
  }
  function cancel(r, b) {
    cal[r] = cal[r].filter(function (x2) { return x2 !== b; });
    log.push('<b>Cancelled</b> ' + b.who + '\'s ' + r + ' ' + P25.span(b) + ': the slot is free at once.');
    draw();
  }
  var seg = k.seg(ROOMS.map(function (r) { return [r[0], r[0]]; }), room, function (v) { room = v; draw(); },
    { name: 'Room', help: 'Picks the room you want. Only that room\'s bookings are checked; the amber ones are the floor and ceiling of your start time, the only two that could clash.' });
  var sS = k.slider({ label: 'From', min: T0, max: T1 - 15, step: 15, value: ask.s, fmt: P25.t, on: function (v) { var len = ask.e - ask.s; ask.s = v; ask.e = Math.min(T1, v + len); if (ask.e <= ask.s) ask.e = ask.s + 15; sE.set(ask.e); draw(); },
    help: 'Moves your slot, keeping its length. In Maple, try 16:00: it touches Dev\'s booking that ends at 16:00, and it is free.' });
  var sE = k.slider({ label: 'To', min: T0 + 15, max: T1, step: 15, value: ask.e, fmt: P25.t, on: function (v) { ask.e = Math.max(v, ask.s + 15); if (ask.e !== v) sE.set(ask.e); draw(); },
    help: 'Moves the end of your slot. The end is not part of the slot, so ending at the next booking\'s start is fine.' });
  var bBook = k.button('Book', book, 'primary', 'Tries to book the dashed slot. A clash is refused and flashes red with the two comparisons in the caption; a free slot becomes your green booking, and later requests must fit around it.');
  var bReset = k.button('Reset', function () { reset(); draw(); });
  k.explain('Tap a booking', 'Cancels that booking. The slot is free at once: try booking over it straight after.', null);
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sS, sE));
  body.appendChild(k.tools(bBook, bReset));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(logEl);
  body.appendChild(k.legend([['compare', 'floor / ceiling'], ['bad', 'clash'], ['done', 'your bookings']]));
  reset(); draw();
});

/* ================= the booking lifecycle ================= */
DSA.viz('p25-states', function (body, k) {
  var sm = k.stateMachine({
    label: 'meeting-room booking lifecycle',
    states: [
      { id: 'ten', name: 'Tentative', x: 105, y: 50, initial: true },
      { id: 'can', name: 'Cancelled', x: 335, y: 50, final: true },
      { id: 'con', name: 'Confirmed', x: 105, y: 200 },
      { id: 'in', name: 'Checked in', x: 335, y: 200 },
      { id: 'no', name: 'No-show', x: 105, y: 350, final: true },
      { id: 'done', name: 'Completed', x: 335, y: 350, final: true }
    ],
    transitions: [
      { from: 'ten', to: 'con', event: 'confirm', note: 'The organiser confirmed within 15 minutes. The slot was already blocked, so confirming changes no calendar.' },
      { from: 'ten', to: 'can', event: 'expire', note: '15 minutes passed without a confirm. The slot is free again; the schedule drops it the next time it meets it, or the sweeper does.' },
      { from: 'con', to: 'in', event: 'check in', note: 'Someone tapped the room\'s panel between 5 minutes before and 10 minutes after the start.' },
      { from: 'con', to: 'can', event: 'cancel', note: 'Cancelled before the start (after it, cancel is refused): removed from the room\'s calendar, listeners told, the slot is free at once.' },
      { from: 'con', to: 'no', event: 'no check-in', note: 'Nobody checked in by 10 minutes after the start. The sweeper releases the room for the rest of the slot and records a no-show against the organiser.' },
      { from: 'in', to: 'done', event: 'end', note: 'The meeting ended. The booking leaves the calendar and stays in history.' }
    ]
  });
  var sb = k.stateButtons(sm, [['confirm', 'Confirm'], ['expire', 'Time out'], ['check in', 'Check in'], ['cancel', 'Cancel'], ['no check-in', 'Nobody came'], ['end', 'Meeting ends']], {
    name: 'Event buttons',
    help: 'Sends that event to booking B1. If the current state has an arrow for it, B1 follows the arrow; if not, the state flashes red and the caption says why. Try Cancel after Check in, or Check in after Nobody came. Reset starts again.',
    say: function (res) {
      if (res.reset) return 'Booking B1 is <b>Tentative</b>: the slot is blocked for 15 minutes while the organiser decides. Press <b>Confirm</b>, then <b>Check in</b>, then <b>Cancel</b>.';
      if (!res.ok && res.event === 'cancel' && res.from === 'in') return '<b>Refused.</b> The meeting has started and people are in the room, so it cannot be cancelled. Ending early would be a separate event that frees the rest of the slot.';
      if (!res.ok && res.event === 'check in' && res.from === 'no') return '<b>Refused.</b> The booking was released as a no-show and someone else may have the room now. The late arrival must book again.';
      if (!res.ok) return '<b>Refused.</b> ' + res.reason + '.';
      return null;
    }
  });
  body.appendChild(sb.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(sb.note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused'], ['done', 'final state']]));
});

/* ================= which database rule stops an overlap? ================= */
DSA.viz('p25-unique', function (body, k) {
  var A = { s: 840, e: 900 }, B = { s: 870, len: 60 };
  var T0 = 720, T1 = 1020, X0 = 30, X1 = 426, SL = 15;
  function x(m) { return X0 + (X1 - X0) * (m - T0) / (T1 - T0); }
  var svg = k.s('svg', { viewBox: '0 0 440 168', role: 'img', 'aria-label': 'two bookings for Maple and the 15-minute slots they cover' });
  var table = k.h('table', { class: 'p25-rules' });
  var note = p25Note(k);
  function txt(cls, xx, y, s, a) { var t = k.s('text', { class: cls, x: xx, y: y, 'text-anchor': a || 'middle' }); t.textContent = s; svg.appendChild(t); }
  function draw() {
    var b = { s: B.s, e: Math.min(T1, B.s + B.len) }, over = P25.overlaps(A, b);
    svg.textContent = '';
    for (var m = T0; m <= T1; m += 60) {
      svg.appendChild(k.s('line', { class: 'p25-grid', x1: x(m), x2: x(m), y1: 8, y2: 112 }));
      txt('p25-tick', x(m), 162, P25.t(m));
    }
    svg.appendChild(k.s('rect', { class: 'p25-bar s-active', x: x(A.s), y: 10, width: x(A.e) - x(A.s), height: 24, rx: 4 }));
    txt('p25-lane', 14, 27, 'A');
    svg.appendChild(k.s('rect', { class: 'p25-bar ' + (over ? 's-bad' : 's-done'), x: x(b.s), y: 44, width: x(b.e) - x(b.s), height: 24, rx: 4 }));
    txt('p25-lane', 14, 61, 'B');
    var shared = 0;
    for (var t = T0; t < T1; t += SL) {
      var inA = t >= A.s && t < A.e, inB = t >= b.s && t < b.e;
      if (inA && inB) shared++;
      var st = inA && inB ? 's-bad' : inA ? 's-active' : inB ? 's-done' : '';
      svg.appendChild(k.s('rect', { class: 'p25-cell ' + st, x: x(t) + 1, y: 84, width: x(t + SL) - x(t) - 2, height: 24, rx: 3 }));
    }
    txt('p25-sub', X0, 130, '15-minute slot rows: A uses ' + ((A.e - A.s) / SL) + ', B uses ' + ((b.e - b.s) / SL) + (shared ? ', ' + shared + ' shared' : ''), 'start');
    var rules = [
      ['UNIQUE (room, start)', b.s === A.s],
      ['UNIQUE (room, start, end)', b.s === A.s && b.e === A.e],
      ['UNIQUE (room, slot), a row per 15 min', shared > 0],
      ['EXCLUDE (room =, range &&)', over]
    ];
    table.textContent = '';
    table.appendChild(k.h('tr', k.h('th', 'Rule in the table'), k.h('th', 'Second insert'), k.h('th', 'Right?')));
    var wrong = 0;
    rules.forEach(function (r) {
      var right = r[1] === over;
      if (!right) wrong++;
      table.appendChild(k.h('tr', { class: right ? 'ok' : 'no' }, k.h('td', { html: '<code>' + r[0] + '</code>' }), k.h('td', r[1] ? 'refused' : 'accepted'), k.h('td', right ? 'yes' : (over ? 'no: overlap let in' : 'no'))));
    });
    note.say('A is Maple ' + P25.span(A) + '; B asks for ' + P25.span(b) + ', which ' + (over ? '<b>overlaps</b> A' : 'does <b>not</b> overlap A' + (b.s === A.e || b.e === A.s ? ' (they touch, and half-open ranges allow that)' : '')) + '. ' +
      (wrong ? 'A unique index compares rows for <b>equal</b> values, so it only stops B when B repeats A\'s exact start (or start and end). Overlap is not equality. ' : 'Here every rule happens to give the right answer, because B ' + (over ? 'starts exactly when A does' : 'does not overlap at all') + '. Move B to 14:30 to see the unique indexes fail. ') +
      'One row per 15-minute slot works, because two overlapping bookings on a grid must share a slot, but it costs a row per slot and every time must sit on the grid. The <b>exclusion constraint</b> states the real rule: no two rows with the same room <code>=</code> and overlapping ranges <code>&amp;&amp;</code>.');
  }
  var sS = k.slider({ label: 'B starts', min: T0, max: T1 - 15, step: 15, value: B.s, fmt: P25.t, on: function (v) { B.s = v; draw(); },
    help: 'Moves the second booking. Put it at 14:00 (same start as A) and the unique index on start catches it; put it at 14:30 and only the slot rows and the exclusion constraint do.' });
  var sL = k.slider({ label: 'B lasts', min: 15, max: 120, step: 15, value: B.len, fmt: function (v) { return v + ' min'; }, on: function (v) { B.len = v; draw(); },
    help: 'Changes the length of B. With B at 14:00 for 60 minutes it is an exact copy of A, the only case a unique index on start and end can refuse.' });
  body.appendChild(k.tools(sS, sL));
  body.appendChild(k.stage(svg));
  body.appendChild(k.h('div', { class: 'tablewrap' }, table));
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'A, already booked'], ['done', 'B, no clash'], ['bad', 'overlap']]));
  draw();
});
