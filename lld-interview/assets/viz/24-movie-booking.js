/* Widgets for pages/24-movie-booking.html
   p24-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p24-flows    four key flows as a sequence diagram (k.sequence + k.player): pay in time,
                the hold expires, the card is declined then a second card works, the bank
                times out and its "paid" arrives after expiry (refund)
   p24-states   two lifecycles (k.stateMachine + k.stateButtons): a show seat and a booking
   p24-race     a 40-seat map: you and another user (Meera) press Hold at the same moment on
                overlapping seats; pick the protection and watch a double booking happen or be
                refused, including the all-or-nothing undo of Meera's other seat
   p24-expiry   a hold-expiry timeline with a clock slider: hold at 15:00, Pay pressed and the
                bank's answer anywhere on the line, expiry at 15:10, Meera asking at 15:11
   p24-ext      the class diagram with "what changes?" for six extensions
   The rules match code/24-movie-booking/MovieBooking.java and
   code-py/24-movie-booking/movie_booking.py: rows A-E of 8 seats (A-C ₹200, D ₹300, E ₹500),
   a 10-minute hold that has ended at exactly expiresAt, all-or-nothing holds, and a payment
   that lands after expiry being refunded. The widgets count whole rupees; the code stores paise. */

(function () {
  if (document.getElementById('p24-style')) return;
  var st = document.createElement('style');
  st.id = 'p24-style';
  st.textContent =
    '.p24-hall{max-width:460px;margin:0 auto}' +
    '.p24-screen{height:8px;border-radius:50% 50% 0 0/100% 100% 0 0;background:color-mix(in srgb,var(--accent) 35%,var(--bg-inset));margin:0 12% 4px}' +
    '.p24-screen-l{text-align:center;font:700 .7rem var(--sans);letter-spacing:.12em;color:var(--text-soft);margin-bottom:10px}' +
    '.p24-seats{display:grid;grid-template-columns:18px repeat(4,minmax(0,1fr)) 8px repeat(4,minmax(0,1fr));gap:5px 4px;align-items:center}' +
    '.p24-rl{font:700 .78rem var(--sans);color:var(--text-soft);text-align:center}' +
    '.p24-seat{position:relative;min-width:0;height:42px;padding:2px 0 0;border:1.6px solid var(--border-strong);border-radius:9px 9px 5px 5px;background:var(--bg-inset);color:var(--text);font:700 .76rem/1.1 var(--sans);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:background .25s,border-color .25s}' +
    '.p24-seat i{font:700 .62rem/1 var(--sans);font-style:normal;color:var(--text-soft);min-height:.62rem}' +
    '.p24-seat:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
    '.p24-seat.sold{background:repeating-linear-gradient(135deg,var(--bg-inset) 0 4px,color-mix(in srgb,var(--text-soft) 18%,var(--bg-inset)) 4px 7px);color:var(--text-soft);border-style:dashed;cursor:not-allowed}' +
    '.p24-seat.selY{border:2.4px dashed var(--v-active)}' +
    '.p24-seat.selB{border:2.4px dashed var(--v-compare)}' +
    '.p24-seat.selY.selB{border:2.4px dashed var(--v-bad)}' +
    '.p24-seat.read{box-shadow:0 0 0 3px color-mix(in srgb,var(--v-frontier) 45%,transparent)}' +
    '.p24-seat.heldY{background:color-mix(in srgb,var(--v-active) 22%,var(--bg-card));border:2.4px solid var(--v-active)}' +
    '.p24-seat.heldB{background:color-mix(in srgb,var(--v-compare) 26%,var(--bg-card));border:2.4px solid var(--v-compare)}' +
    '.p24-seat.bookedY{background:var(--v-active);border:2.4px solid var(--v-active);color:var(--v-active-ink)}' +
    '.p24-seat.bookedY i{color:var(--v-active-ink)}' +
    '.p24-seat.bookedB{background:var(--v-compare);border:2.4px solid var(--v-compare);color:var(--v-compare-ink)}' +
    '.p24-seat.bookedB i{color:var(--v-compare-ink)}' +
    '.p24-seat.twice{background:var(--v-bad);border:2.4px solid var(--v-bad);color:var(--v-bad-ink)}' +
    '.p24-seat.twice i{color:var(--v-bad-ink)}' +
    '.p24-seat.undone{box-shadow:0 0 0 3px color-mix(in srgb,var(--v-done) 55%,transparent)}' +
    '.p24-cat{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;font:600 .74rem var(--sans);color:var(--text-soft);margin:8px 0 2px}' +
    '.p24-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    /* expiry timeline */
    '.p24-axis{stroke:var(--border-strong);stroke-width:1.5}' +
    '.p24-tick{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p24-lane{fill:var(--text);font:700 13px var(--sans);paint-order:stroke;stroke:var(--v-stage);stroke-width:5px;stroke-linejoin:round}' +
    '.p24-bar{fill:color-mix(in srgb,var(--f,var(--v-active)) 30%,var(--bg-card));stroke:var(--l,var(--v-active));stroke-width:1.5}' +
    '.p24-exp{stroke:var(--v-bad);stroke-width:2;stroke-dasharray:5 4}' +
    '.p24-expl{fill:var(--v-bad);font:700 13px var(--sans)}' +
    '.p24-now{stroke:var(--accent);stroke-width:2.5}' +
    '.p24-nowl{fill:var(--accent);font:800 13px var(--sans)}' +
    '.p24-dot{fill:var(--bg-card);stroke:var(--l,var(--text));stroke-width:2.2}' +
    '.p24-dot.past{fill:var(--l,var(--text))}' +
    '.p24-log{margin:6px 0 0;padding-left:1.2em;font-size:.88rem;line-height:1.5}' +
    '.p24-log li.future{color:var(--text-soft);opacity:.6}' +
    '.p24-log li b{font-variant-numeric:tabular-nums}';
  document.head.appendChild(st);
})();

function p24Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}

var P24 = {
  ROWS: ['A', 'B', 'C', 'D', 'E'],
  price: function (id) { var r = id.charAt(0); return r <= 'C' ? 200 : r === 'D' ? 300 : 500; },
  cmp: function (a, b) { return a.charAt(0) === b.charAt(0) ? (+a.slice(1)) - (+b.slice(1)) : (a < b ? -1 : 1); },
  list: function (ids) { return ids.slice().sort(P24.cmp).join(' '); }
};

/* ================= class diagrams ================= */
DSA.viz('p24-classes', function (body, k) {
  var classes = [
    { id: 'Th', name: 'Theatre', fields: ['- city', '- screens'], x: 70, y: 45 },
    { id: 'Sc', name: 'Screen', fields: ['- seats: Seat[]'], x: 222, y: 45 },
    { id: 'Se', name: 'Seat', fields: ['- id: "D4"', '- category'], x: 372, y: 45 },
    { id: 'Mv', name: 'Movie', fields: ['- title', '- minutes'], x: 70, y: 175 },
    { id: 'Sh', name: 'Show', fields: ['- startsAt', '- seats: ShowSeat[]', '- lock'], x: 222, y: 175 },
    { id: 'SS', name: 'ShowSeat', fields: ['- status', '- bookingId'], x: 372, y: 175 },
    { id: 'Svc', name: 'BookingService', methods: ['+ hold(seats)', '+ pay(key)', '+ release()', '+ cancel()'], x: 78, y: 315 },
    { id: 'Bk', name: 'Booking', fields: ['- status', '- seatIds', '- expiresAt'], x: 228, y: 315 },
    { id: 'Pay', name: 'Payment', fields: ['- amount', '- status'], x: 372, y: 315 },
    { id: 'Pr', name: 'PricingStrategy', kind: 'interface', methods: ['+ price(show, seat)'], x: 96, y: 445 },
    { id: 'Gw', name: 'PaymentGateway', kind: 'interface', methods: ['+ charge(key, amt)', '+ refund(id, amt)'], x: 330, y: 445 }
  ];
  var rels = [
    { from: 'Th', to: 'Sc', type: 'composition', toMult: '1..*' },
    { from: 'Sc', to: 'Se', type: 'composition', toMult: '*' },
    { from: 'Sh', to: 'Mv', type: 'association', directed: true },
    { from: 'Sh', to: 'Sc', type: 'association', directed: true },
    { from: 'Sh', to: 'SS', type: 'composition', toMult: '*' },
    { from: 'SS', to: 'Se', type: 'association', directed: true },
    { from: 'Bk', to: 'Sh', type: 'association', directed: true },
    { from: 'Bk', to: 'Pay', type: 'association', directed: true, toMult: '0..*' },
    { from: 'Svc', to: 'Bk', type: 'association', directed: true, toMult: '*' },
    { from: 'Svc', to: 'Pr', type: 'association', directed: true },
    { from: 'Svc', to: 'Gw', type: 'association', directed: true }
  ];
  var cd = k.classDiagram({ label: 'movie booking classes', classes: classes, relations: rels, maxBox: 200 });
  var ROLE = {
    Th: ['Theatre', 'A cinema building in one city, with its screens. Search starts here: "shows of this film in Bengaluru tonight". It holds no seat status at all.', ['Sc']],
    Sc: ['Screen', 'One hall and its physical layout: rows A to E, 8 seats each. The layout is shared by every show on that screen, so it is stored once.', ['Th', 'Se']],
    Se: ['Seat', 'A physical chair: its id (D4) and its category (regular, premium, recliner). It never changes from show to show, so it has <b>no status</b>. Putting "booked" on Seat is the classic mistake: D4 is free at 15:00 and sold at 18:00.', ['Sc', 'SS']],
    Mv: ['Movie', 'What is playing: title and length. Many shows point to one movie.', ['Sh']],
    Sh: ['Show', 'One movie on one screen at one start time. It owns one <b>ShowSeat</b> per seat and the <b>lock</b> that every hold, payment and expiry of this show takes, so all changes to its seats happen one at a time.', ['Mv', 'Sc', 'SS', 'Bk']],
    SS: ['ShowSeat', 'One seat for one show: status AVAILABLE, HELD or BOOKED, and the booking that holds or bought it. This is the row two users fight over, so it is the thing the concurrency fixes protect.', ['Sh', 'Se', 'Bk']],
    Svc: ['BookingService', 'The one entry point the app calls: find shows, the seat map, hold, pay, release, cancel, and the sweeper\'s expireDue. It takes the show\'s lock for every change, and calls the gateway <b>outside</b> the lock.', ['Bk', 'Pr', 'Gw', 'Sh']],
    Bk: ['Booking', 'A customer\'s claim on some seats of one show. While it is PENDING_PAYMENT it <b>is</b> the hold, with an <code>expiresAt</code> ten minutes ahead. It then becomes CONFIRMED, EXPIRED or CANCELLED, and a cancelled paid booking becomes REFUNDED.', ['Sh', 'SS', 'Pay', 'Svc']],
    Pay: ['Payment', 'Money that the gateway took for a booking, CAPTURED or REFUNDED. A booking can have more than one attempt, but at most one payment confirms it; a payment that arrives too late is refunded.', ['Bk', 'Gw']],
    Pr: ['PricingStrategy', 'A <b>strategy</b>: the price of one seat at one show. <code>CategoryPricing</code> charges by category; <code>MorningDiscount</code> wraps it and takes 20% off shows before noon. Dynamic pricing is one more class here.', ['Svc']],
    Gw: ['PaymentGateway', 'The bank or payment provider behind an interface. <code>charge</code> takes an <b>idempotency key</b>, so a retried call never charges twice, and it can answer "succeeded", "declined" or nothing in time.', ['Svc', 'Pay']]
  };
  var note = p24Note(k);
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
  note.say('Top row: the <b>physical</b> things (a theatre has screens, a screen has seats). Middle: a <b>Show</b> of a movie on a screen owns one <b>ShowSeat</b> per seat, and that is where the status lives. Bottom: the <b>BookingService</b> creates <b>Bookings</b>, prices them with a <b>PricingStrategy</b> and takes money through a <b>PaymentGateway</b>. Tap a class.');
});

DSA.viz('p24-ext', function (body, k) {
  var classes = [
    { id: 'Srch', name: 'ShowSearch', fields: ['- index by city, film, date'], methods: ['+ find(query)'], x: 72, y: 50 },
    { id: 'Sh', name: 'Show', fields: ['- startsAt', '- seats', '- lock'], x: 228, y: 50 },
    { id: 'WL', name: 'Waitlist', fields: ['- queue of users'], methods: ['+ onRelease(seats)'], x: 372, y: 50 },
    { id: 'Svc', name: 'BookingService', methods: ['+ hold', '+ pay', '+ cancel'], x: 72, y: 185 },
    { id: 'Bk', name: 'Booking', fields: ['- seatIds', '- amount'], x: 228, y: 185 },
    { id: 'SS', name: 'ShowSeat', fields: ['- status'], x: 372, y: 185 },
    { id: 'Pr', name: 'PricingStrategy', kind: 'interface', methods: ['+ price(show, seat)'], x: 82, y: 315 },
    { id: 'Cp', name: 'Coupon', fields: ['- code', '- rule'], methods: ['+ apply(total)'], x: 238, y: 315 },
    { id: 'Pay', name: 'Payment', fields: ['- amount'], x: 372, y: 315 },
    { id: 'Dyn', name: 'DemandPricing', fields: ['- seats sold %'], x: 72, y: 440 },
    { id: 'Ref', name: 'RefundPolicy', kind: 'interface', methods: ['+ refund(b, now)'], x: 72, y: 50 },   // shares a spot with ShowSearch: never shown together
    { id: 'Add', name: 'AddOn', fields: ['- item, qty, price'], x: 232, y: 440 }
  ];
  var rels = [
    { from: 'Srch', to: 'Sh', type: 'association', directed: true, toMult: '*' },
    { from: 'WL', to: 'Sh', type: 'association', directed: true },
    { from: 'Sh', to: 'SS', type: 'composition', toMult: '*' },
    { from: 'Svc', to: 'Bk', type: 'association', directed: true },
    { from: 'Bk', to: 'Sh', type: 'association', directed: true },
    { from: 'Bk', to: 'SS', type: 'association', directed: true },
    { from: 'Bk', to: 'Pay', type: 'association', directed: true },
    { from: 'Svc', to: 'Pr', type: 'association', directed: true },
    { from: 'Bk', to: 'Cp', type: 'association', directed: true, toMult: '0..1' },
    { from: 'Dyn', to: 'Pr', type: 'implements' },
    { from: 'Svc', to: 'Ref', type: 'dependency' },
    { from: 'Bk', to: 'Add', type: 'composition', toMult: '*' }
  ];
  var cd = k.classDiagram({ label: 'movie booking classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Sh', 'Svc', 'Bk', 'SS', 'Pr', 'Pay'], EXT = ['Srch', 'WL', 'Cp', 'Dyn', 'Ref', 'Add'];
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s design, cut down to the classes the extensions touch. Pick an extension to see which classes change (purple), which are new (green) and which stay as they are (faded). Fewer purple boxes means a cheaper feature.' },
    dyn: { changed: [], added: ['Dyn'], say: '<b>Dynamic pricing</b> (prices rise as a show fills, or at peak times). New: <b>DemandPricing</b>, one more PricingStrategy that reads how full the show is. Changed: nothing but the wiring that picks the strategy, because price already sits behind an interface. One rule to keep: the price is fixed <b>when the hold is made</b> and stored on the Booking, so the customer pays what the screen showed.' },
    coupon: { changed: ['Bk', 'Svc'], added: ['Cp'], say: '<b>Coupons.</b> New: a <b>Coupon</b> (code, rule such as "20% off, at most ₹150", expiry, uses left). Changed: <b>Booking</b> stores the coupon and the amount before and after it; <b>BookingService.hold</b> checks the coupon and applies it after pricing. A coupon with limited uses has the same race as a seat: claim a use with a conditional update, not "read count, then write".' },
    refund: { changed: ['Svc'], added: ['Ref'], say: '<b>Cancellation with refund rules</b> ("full refund up to 24 hours before, 50% up to 2 hours, nothing after"). New: a <b>RefundPolicy</b> interface; the rule is a strategy so each theatre can have its own. Changed: only <b>BookingService.cancel</b>, which asks the policy for the amount instead of refunding everything. The booking states do not change.' },
    food: { changed: ['Bk'], added: ['Add'], say: '<b>Food and drink add-ons.</b> New: <b>AddOn</b> lines (popcorn, qty 2, ₹250 each) owned by the Booking. Changed: <b>Booking</b>, whose amount becomes seats plus add-ons. Untouched: seats, shows, holds and the race, because a popcorn has no "same seat" problem unless stock is limited, which would be a counter claimed like a coupon use.' },
    wait: { changed: ['Svc', 'SS'], added: ['WL'], say: '<b>Waitlist for a sold-out show.</b> New: a <b>Waitlist</b> per show. Changed: <b>BookingService</b> tells the waitlist whenever seats come back (release, expiry, cancel), which is the observer pattern; and <b>ShowSeat</b> may be offered to the first person in line for a few minutes before it is public, which is one more reason for a hold. Do not hold seats for someone who has not asked yet.' },
    city: { changed: ['Sh'], added: ['Srch'], say: '<b>Many cities and search.</b> New: a <b>ShowSearch</b> index by city, film, date and language, rebuilt when shows change. Changed: <b>Show</b> carries what search filters on. The booking core does not move: search reads, booking writes, and they can be separate services with separate stores, which is the system design question.' }
  };
  var note = p24Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    if (key === 'dyn') m.Pr = 'compare';
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['dyn', 'Dynamic pricing'], ['coupon', 'Coupons'], ['refund', 'Refund rules'], ['food', 'Food add-ons'], ['wait', 'Waitlist'], ['city', 'Cities and search']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it. For dynamic pricing the interface it plugs into is amber.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['compare', 'plugs into'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= key flows ================= */
DSA.viz('p24-flows', function (body, k) {
  var ACTORS = [
    { id: 'c', name: 'Customer app', short: 'App' },
    { id: 'svc', name: 'BookingService', short: 'Service' },
    { id: 'sh', name: 'Show SH1', short: 'Show' },
    { id: 'gw', name: 'Payment gateway', short: 'Bank' },
    { id: 'sw', name: 'Sweeper', short: 'Sweeper' }
  ];
  var HOLD = [
    { from: 'c', to: 'svc', text: 'hold(D4, D5)', note: 'At 15:00 Asha picks D4 and D5 for the 18:00 show and taps <b>Continue</b>. The app sends one request with both seats.' },
    { from: 'svc', to: 'sh', text: 'lock; all free?', note: 'The service takes the show\'s lock, expires any stale holds it finds, and checks <b>every</b> seat. If one were taken, it would refuse the whole request and change nothing.' },
    { from: 'sh', to: 'svc', text: 'HELD by B7', kind: 'return', note: 'Both seats are free, so both become HELD by booking B7 in the same locked step. B7 is PENDING_PAYMENT with expiresAt 15:10 and an amount of ₹600 (two premium seats at ₹300, priced now and stored).' },
    { from: 'svc', to: 'c', text: 'B7, until 15:10', kind: 'return', note: 'The lock is released. The app shows the payment page with a 10-minute countdown: that countdown is the hold.' }
  ];
  var FLOWS = {
    happy: [
      { from: 'c', to: 'svc', text: 'findShows()', note: 'Asha opens the app: Bengaluru, "The Long Night". The service filters shows by city and film, sorted by start time.' },
      { from: 'svc', to: 'c', text: '18:00, 10:00', kind: 'return', note: 'Two shows. Reading the list takes no lock: it changes rarely and a slightly old list harms nobody.' },
      { from: 'c', to: 'svc', text: 'seatMap(SH1)', note: 'She picks the 18:00 show and asks for its seat map.' },
      { from: 'svc', to: 'c', text: '40 seats', kind: 'return', note: 'Each seat with its status. A hold that has passed its expiresAt is shown as free (lazy expiry), even if the sweeper has not run yet.' }
    ].concat(HOLD, [
      { from: 'c', to: 'svc', text: 'pay(B7, k1)', note: 'At 15:03 she pays. The app made an <b>idempotency key</b> k1 for this attempt, so if the request is sent twice (a double tap, a retry after a lost reply) it is charged once.' },
      { from: 'svc', to: 'gw', text: 'charge(k1, ₹600)', note: 'Under the lock the service checked B7 is still PENDING and live; then it released the lock and called the bank. A bank call can take seconds, and nobody else should wait for it.' },
      { from: 'gw', to: 'svc', text: 'succeeded P1', kind: 'return', note: 'The bank took ₹600: payment P1.' },
      { from: 'svc', to: 'sh', text: 'lock; confirm', note: 'Back under the lock, the service checks again: is B7 <b>still</b> PENDING and not expired? Time has passed since the first check.' },
      { from: 'sh', to: 'svc', text: 'BOOKED', kind: 'return', note: 'Yes: D4 and D5 become BOOKED, B7 becomes CONFIRMED with payment P1.' },
      { from: 'svc', to: 'c', text: 'ticket D4 D5', kind: 'return', note: 'Asha gets her ticket. Hold, pay outside the lock, confirm under the lock: that is the whole happy path.' }
    ]),
    expire: HOLD.concat([
      { from: 'sw', to: 'svc', text: 'expireDue()', note: 'Asha gets a phone call and forgets the page. At 15:10 the sweeper, a job that runs every minute, asks the service to expire stale holds.' },
      { from: 'svc', to: 'sh', text: 'lock; free B7', note: 'Under the lock, B7 is PENDING and now ≥ expiresAt, so its seats go back to AVAILABLE and B7 becomes EXPIRED. Without the sweeper, the next seat-map read or hold would do the same (lazy expiry).' },
      { from: 'sh', to: 'svc', text: 'D4 D5 free', kind: 'return', note: 'D4 and D5 are on sale again. Anyone can hold them now.' },
      { from: 'c', to: 'svc', text: 'pay(B7, k1)', note: 'At 15:12 Asha comes back and taps Pay on the old page.' },
      { from: 'svc', to: 'c', text: 'refused', kind: 'return', note: 'The service sees B7 is EXPIRED <b>before</b> calling the bank, so nothing is charged. The app says "your hold expired, pick seats again".' }
    ]),
    decline: HOLD.concat([
      { from: 'c', to: 'svc', text: 'pay(B7, k1)', note: 'Asha pays with a card that has no money on it.' },
      { from: 'svc', to: 'gw', text: 'charge(k1, ₹600)', note: 'The service checks B7 is live, then calls the bank outside the lock.' },
      { from: 'gw', to: 'svc', text: 'declined', kind: 'return', note: 'Declined. No money moved.' },
      { from: 'svc', to: 'c', text: 'declined; held', kind: 'return', note: 'B7 stays PENDING and the seats stay HELD until 15:10. A failed card is not a reason to give the seats away: most people try another card.' },
      { from: 'c', to: 'svc', text: 'pay(B7, k2)', note: 'She tries a second card. It is a new attempt, so the app makes a new key, k2. Reusing k1 would return the first answer, "declined", again.' },
      { from: 'svc', to: 'gw', text: 'charge(k2, ₹600)', note: 'Still before 15:10, so the service calls the bank again.' },
      { from: 'gw', to: 'svc', text: 'succeeded P2', kind: 'return', note: 'The second card works: payment P2.' },
      { from: 'svc', to: 'sh', text: 'lock; confirm', note: 'Under the lock, B7 is still PENDING and live, so D4 and D5 become BOOKED and B7 CONFIRMED.' },
      { from: 'svc', to: 'c', text: 'ticket D4 D5', kind: 'return', note: 'Confirmed. If she had walked away instead, the hold would have expired at 15:10 like any other.' }
    ]),
    late: HOLD.concat([
      { from: 'c', to: 'svc', text: 'pay(B7, k1)', note: 'At 15:08 Asha pays. Two minutes are left.' },
      { from: 'svc', to: 'gw', text: 'charge(k1, ₹600)', note: 'The service calls the bank, which is slow today.' },
      { from: 'gw', to: 'svc', text: 'no answer', kind: 'return', note: 'After 30 seconds the call times out. The service does <b>not</b> know whether money was taken: a timeout is not a "no".' },
      { from: 'svc', to: 'c', text: 'pending', kind: 'return', note: 'The app says "payment pending, we will tell you". B7 stays PENDING; the seats stay HELD until 15:10.' },
      { from: 'sw', to: 'svc', text: 'expireDue()', note: '15:10. The sweeper runs.' },
      { from: 'svc', to: 'sh', text: 'lock; free B7', note: 'B7 is still PENDING and its time is up, so it becomes EXPIRED and D4 and D5 are on sale again. Another customer may hold them a minute later.' },
      { from: 'gw', to: 'svc', text: 'webhook: paid', kind: 'async', note: 'At 15:12 the bank finally answers through a callback (a <b>webhook</b>): payment P1 for ₹600 succeeded. The money has been taken.' },
      { from: 'svc', to: 'sh', text: 'lock; B7 live?', note: 'Under the lock the service checks B7: EXPIRED. It must not confirm, because the seats may already belong to someone else.' },
      { from: 'svc', to: 'gw', text: 'refund(P1)', note: 'So it refunds P1. This step runs once per payment id: if the bank sends the same webhook twice, the second one finds the stored answer and does not refund again.' },
      { from: 'svc', to: 'c', text: 'refunded', kind: 'async', note: 'Asha is told "your hold expired before the payment arrived; ₹600 is on its way back". Money is never kept for seats the customer did not get.' }
    ])
  };
  var INTRO = {
    happy: 'Pay in time: browse, pick D4 and D5, hold, pay, confirm. Press play, or step with the arrows.',
    expire: 'The hold expires: Asha holds D4 and D5 at 15:00 and does not pay.',
    decline: 'Declined, then a second card: the hold survives a failed payment.',
    late: 'The bank times out, and its "paid" arrives after the hold has ended.'
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['happy', 'Pay in time'], ['expire', 'Hold expires'], ['decline', 'Card declined'], ['late', 'Late payment']], 'happy', function (v) { load(v); }, {
    name: 'Pay in time / Hold expires / Card declined / Late payment',
    help: 'Picks which flow the diagram plays. The last three start with the same hold, so you can see where they split: nobody pays, the bank says no, or the bank answers too late.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1800, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    seq = k.sequence({ label: 'movie booking flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('happy');
});

/* ================= lifecycles ================= */
DSA.viz('p24-states', function (body, k) {
  var holder = k.h('div'), rowSlot = k.h('div'), noteSlot = k.h('div');
  var HELP = 'Sends that event to the lifecycle shown. If the current state has an arrow for it, it follows the arrow; if not, the state flashes red and the caption says why. Try a second Hold on a held seat, or Confirm after Time out. Reset starts again.';
  function seat() {
    var sm = k.stateMachine({
      label: 'show seat lifecycle',
      states: [
        { id: 'av', name: 'Available', x: 90, y: 60, initial: true },
        { id: 'held', name: 'Held', x: 350, y: 60 },
        { id: 'booked', name: 'Booked', x: 220, y: 230 }
      ],
      transitions: [
        { from: 'av', to: 'held', event: 'hold', note: 'One booking now owns D4 for ten minutes.' },
        { from: 'held', to: 'av', event: 'expire', note: 'Ten minutes passed without payment, so D4 is on sale again.' },
        { from: 'held', to: 'av', event: 'release', note: 'The customer let it go before paying.' },
        { from: 'held', to: 'booked', event: 'confirm', guard: 'paid, live', note: 'The payment arrived while the hold was live.' },
        { from: 'booked', to: 'av', event: 'cancel', note: 'The buyer cancelled before the show: D4 is on sale again and the money goes back.' }
      ]
    });
    var sb = k.stateButtons(sm, [['hold', 'Hold'], ['confirm', 'Confirm'], ['release', 'Release'], ['expire', 'Time out'], ['cancel', 'Cancel']], {
      name: 'Event buttons', help: HELP,
      say: function (res) {
        if (res.reset) return 'Seat <b>D4</b> for the 18:00 show is <b>Available</b>. Press <b>Hold</b>, then press <b>Hold</b> again as if a second user tried.';
        if (!res.ok && res.event === 'hold') return '<b>Refused.</b> No "hold" arrow from ' + sm.name(res.from) + '. This is the double booking being refused: a second user cannot hold a seat that is not Available. In code, the check and the change happen under one lock, or as one conditional update.';
        if (!res.ok) return '<b>Refused.</b> ' + res.reason + '. The seat stays ' + sm.name(res.from) + '.';
        return null;
      }
    });
    return [sm, sb];
  }
  function booking() {
    var paid = false;
    var sm = k.stateMachine({
      label: 'booking lifecycle',
      states: [
        { id: 'pend', name: 'Pending payment', x: 100, y: 60, initial: true },
        { id: 'conf', name: 'Confirmed', x: 340, y: 60 },
        { id: 'exp', name: 'Expired', x: 100, y: 215, final: true },
        { id: 'canc', name: 'Cancelled', x: 340, y: 215 },
        { id: 'ref', name: 'Refunded', x: 340, y: 345, final: true }
      ],
      transitions: [
        { from: 'pend', to: 'pend', event: 'declined', side: 'top', note: 'The card was declined. The booking stays pending and the seats stay held until expiresAt, so the customer can try another card.' },
        { from: 'pend', to: 'conf', event: 'pay ok', guard: 'live', action: function () { paid = true; }, note: 'Money arrived before expiresAt: the seats become Booked.' },
        { from: 'pend', to: 'exp', event: 'timeout', note: 'expiresAt passed: the seats are free again. Expired is final.' },
        { from: 'pend', to: 'canc', event: 'release', note: 'The customer gave the seats back before paying. No money moved, so there is nothing to refund.' },
        { from: 'conf', to: 'canc', event: 'cancel', guard: 'before show', note: 'Cancelled before the show: the seats are on sale again; the refund is the next step.' },
        { from: 'canc', to: 'ref', event: 'refund', guard: function () { return paid; }, guardText: 'was paid', note: 'The gateway returned the money. Refunded is final.' },
        { from: 'exp', to: 'exp', event: 'late pay', side: 'bottom', note: 'Money arrived after the hold ended. The booking stays Expired (the seats may be someone else\'s) and the payment is refunded at once.' }
      ]
    });
    var sb = k.stateButtons(sm, [['pay ok', 'Pay OK'], ['declined', 'Declined'], ['timeout', 'Time out'], ['release', 'Release'], ['cancel', 'Cancel'], ['refund', 'Refund'], ['late pay', 'Late payment']], {
      name: 'Event buttons', help: HELP,
      say: function (res) {
        if (res.reset) { paid = false; return 'Booking B7 is <b>Pending payment</b>: it is the hold on D4 and D5 until 15:10. Try <b>Time out</b>, then <b>Pay OK</b>; then Reset and try <b>Release</b>, then <b>Refund</b>.'; }
        if (!res.ok && res.event === 'pay ok') return '<b>Refused.</b> No "pay ok" arrow from ' + sm.name(res.from) + '. ' + (res.from === 'exp' ? 'Money that arrives now is a <b>late payment</b>: press Late payment to see it refunded.' : 'Only a pending booking can be paid.');
        if (!res.ok && res.event === 'refund') return '<b>Refused.</b> ' + res.reason + ': this booking was released before anyone paid, so there is no money to return.';
        if (!res.ok) return '<b>Refused.</b> ' + res.reason + '.';
        return null;
      }
    });
    return [sm, sb];
  }
  var LEGEND = k.legend([['active', 'current state'], ['bad', 'event refused'], ['done', 'final state']]);
  function load(which) {
    var p = which === 'seat' ? seat() : booking();
    holder.textContent = ''; holder.appendChild(p[0].el);
    rowSlot.textContent = ''; rowSlot.appendChild(p[1].row);
    noteSlot.textContent = ''; noteSlot.appendChild(p[1].note);
  }
  body.appendChild(k.tools(k.seg([['seat', 'Show seat D4'], ['booking', 'Booking B7']], 'seat', load, {
    name: 'Show seat D4 / Booking B7',
    help: 'Switches between the two lifecycles. A show seat has three states and is what the race is about; a booking has five and is what the money follows. The page\'s code keeps both in step: confirming a booking books its seats.'
  })));
  body.appendChild(rowSlot);
  body.appendChild(k.stage(holder));
  body.appendChild(noteSlot);
  body.appendChild(LEGEND);
  load('seat');
});

/* ================= the double-booking race on a seat map ================= */
DSA.viz('p24-race', function (body, k) {
  var SOLD = ['A1', 'A2', 'B5', 'B6', 'C3', 'D8', 'E4', 'E5'];
  var you = ['D4', 'D5'], mode = 'none';
  var allIds = [];
  P24.ROWS.forEach(function (r) { for (var n = 1; n <= 8; n++) allIds.push(r + n); });
  function version(id) { var i = allIds.indexOf(id); return (i * 5) % 7 + 1; }
  /* Meera wants the seat just left of your first seat, plus your first seat; if the left one is
     not free, the seat right of your last seat plus your last seat. One seat always overlaps. */
  function meera() {
    var s = you.slice().sort(P24.cmp), f = s[0], l = s[s.length - 1];
    var left = f.charAt(0) + (+f.slice(1) - 1), right = l.charAt(0) + (+l.slice(1) + 1);
    function ok(id) { return allIds.indexOf(id) >= 0 && SOLD.indexOf(id) < 0 && you.indexOf(id) < 0 && +id.slice(1) >= 1 && +id.slice(1) <= 8; }
    if (ok(left)) return [left, f];
    if (ok(right)) return [l, right];
    return [f];
  }
  /* frames: a map seat -> { st, tag }, plus a note and the ticket counts */
  function build() {
    var Y = you.slice().sort(P24.cmp), M = meera().sort(P24.cmp);
    var O = Y.filter(function (s) { return M.indexOf(s) >= 0; }), Monly = M.filter(function (s) { return O.indexOf(s) < 0; });
    var seats = {}, frames = [], tickets = { you: [], meera: [] };
    allIds.forEach(function (id) { seats[id] = { st: SOLD.indexOf(id) >= 0 ? 'sold' : 'free', owner: null, ver: version(id), sel: '', mark: '' }; });
    Y.forEach(function (s) { seats[s].sel += 'Y'; });
    M.forEach(function (s) { seats[s].sel += 'B'; });
    function snap(note, marks) {
      var copy = {};
      allIds.forEach(function (id) { copy[id] = Object.assign({}, seats[id]); copy[id].mark = (marks && marks[id]) || ''; });
      frames.push({ seats: copy, note: note, tickets: { you: tickets.you.slice(), meera: tickets.meera.slice() } });
    }
    function marks(list, m) { var o = {}; list.forEach(function (s) { o[s] = m; }); return o; }
    function take(list, who) { list.forEach(function (s) { seats[s].owner = who; seats[s].st = 'held'; seats[s].ver++; }); }
    function book(list, who) { list.forEach(function (s) { seats[s].st = 'booked'; if (seats[s].owner !== who) seats[s].twice = true; seats[s].owner = who; }); }
    var ys = P24.list(Y), ms = P24.list(M), os = P24.list(O);
    snap('You want <b>' + ys + '</b>; Meera, on another phone, wants <b>' + ms + '</b>. You both press <b>Hold</b> in the same second. <b>' + os + '</b> is in both requests. Protection: <b>' + { none: 'none', lock: 'one lock per show', opt: 'optimistic version', uniq: 'unique constraint' }[mode] + '</b>.');
    if (mode === 'none') {
      snap('Your request reads ' + ys + ': all free. The code is "if every seat is free, hold them all", a check and then a write.', marks(Y, 'read'));
      snap('Meera\'s request runs on another thread and reads ' + ms + ' before your write lands: all free for her too.', marks(M, 'read'));
      take(Y, 'Y');
      snap('Your write: ' + ys + ' are HELD by you. Your app shows the payment page.');
      take(M, 'B');
      snap('Meera\'s write: ' + ms + ' are HELD by Meera. Her write <b>overwrote</b> your hold on ' + os + ', and nothing told your request. Both apps show a payment page.');
      Y.forEach(function (s) { tickets.you.push(s); });
      M.forEach(function (s) { tickets.meera.push(s); });
      book(Y, 'Y'); book(M, 'B');
      snap('You both pay, and each confirm writes BOOKED. You hold tickets for ' + ys + ', Meera for ' + ms + '. <b>' + os + ' is sold twice</b>: two people will arrive for one chair. Each step was correct on its own; the bug is the gap between the check and the write.');
    } else if (mode === 'lock') {
      snap('Your request takes the show\'s lock first. Meera\'s request asks for the same lock and <b>waits</b>: only one request at a time can change this show\'s seats.', marks(M, 'wait'));
      take(Y, 'Y');
      snap('Inside the lock: you check ' + ys + ' (all free) and write them as HELD by you, in one step nobody can split. Then the lock is released.', marks(Y, 'read'));
      snap('Meera\'s request gets the lock and checks ' + ms + ': <b>' + os + '</b> is held. The whole request is refused, so ' + (Monly.length ? P24.list(Monly) + ' is not held either: <b>all or nothing</b>.' : 'nothing changes.'), marks(M, 'read'));
      Y.forEach(function (s) { tickets.you.push(s); });
      book(Y, 'Y');
      snap('You pay and ' + ys + ' become BOOKED. Meera sees "' + os + ' was just taken, pick again". One ticket per seat. The cost: two requests for <em>different</em> seats of this show also wait for each other, which is fine for one show\'s traffic.');
    } else if (mode === 'opt') {
      var vtxt = function (list) { return list.map(function (s) { return s + ' v' + seats[s].ver; }).join(', '); };
      snap('No lock while reading. Your request reads ' + vtxt(Y) + '; Meera\'s reads ' + vtxt(M) + '. The <b>version</b> goes up by one on every write.', marks(Y.concat(M), 'read'));
      var mFirst = Monly.filter(function (s) { return P24.cmp(s, O[0]) < 0; });
      if (mFirst.length) {
        take(mFirst, 'B');
        snap('Each request claims its seats in id order. Meera\'s claims ' + P24.list(mFirst) + ' first: "set held WHERE version = what I read" matches, so it wins ' + P24.list(mFirst) + ' (version now ' + seats[mFirst[0]].ver + ').');
      }
      take(Y, 'Y');
      snap('Your request claims ' + ys + ' the same way. Each write finds the version it read, so each wins: ' + vtxt(Y) + '.');
      var undone = mFirst.slice();
      if (undone.length) { undone.forEach(function (s) { seats[s].owner = null; seats[s].st = 'free'; seats[s].ver++; }); }
      snap('Meera\'s request claims <b>' + os + '</b> "WHERE version = ' + (seats[O[0]].ver - 1) + '", but it is now v' + seats[O[0]].ver + ': 0 rows changed, a <b>conflict</b>. ' + (undone.length ? 'Her request gives back what it already won: ' + P24.list(undone) + ' is free again. No partial hold is left behind.' : 'She had won nothing yet, so there is nothing to undo.'), Object.assign(marks(O, 'conflict'), marks(undone, 'undone')));
      Y.forEach(function (s) { tickets.you.push(s); });
      book(Y, 'Y');
      snap('You pay; ' + ys + ' are BOOKED. Meera re-reads, sees ' + os + ' taken, and picks again. Nobody waited on a lock; the loser did a little wasted work instead.');
    } else {
      snap('Each hold inserts one row per seat into <code>booking_seats</code>, inside one transaction. A <b>unique index</b> on (show, seat) over active rows allows one active row per seat. Your transaction inserts ' + ys + ' (not committed yet).', marks(Y, 'read'));
      take(Y, 'Y');
      if (Monly.length) {
        take(Monly, 'B');
        snap('Meera\'s transaction inserts ' + P24.list(Monly) + ': no other row has that key, so it goes in. Then it inserts <b>' + os + '</b>: the same key as your uncommitted row, so the database makes it wait for your transaction.', Object.assign(marks(Monly, 'read'), marks(O, 'wait')));
      } else {
        snap('Meera\'s transaction inserts <b>' + os + '</b>: the same key as your uncommitted row, so the database makes it wait for your transaction.', marks(O, 'wait'));
      }
      Monly.forEach(function (s) { seats[s].owner = null; seats[s].st = 'free'; });
      snap('Your transaction commits. Meera\'s insert of ' + os + ' now fails: <i>duplicate key value violates unique constraint</i>. Her transaction rolls back' + (Monly.length ? ', and ' + P24.list(Monly) + ' goes with it: <b>all or nothing</b>.' : '.'), Object.assign(marks(O, 'conflict'), marks(Monly, 'undone')));
      Y.forEach(function (s) { tickets.you.push(s); });
      book(Y, 'Y');
      snap('You pay; ' + ys + ' are BOOKED. The app turns Meera\'s error into "' + os + ' was just taken". This works whatever the code above it does, even a script run by hand, which is why it is the last line of defence.');
    }
    return frames;
  }
  var grid = k.h('div', { class: 'p24-seats', role: 'group', 'aria-label': 'seat map' }), btn = {};
  P24.ROWS.forEach(function (r) {
    grid.appendChild(k.h('div', { class: 'p24-rl', text: r }));
    for (var n = 1; n <= 8; n++) {
      if (n === 5) grid.appendChild(k.h('div'));
      (function (id) {
        var b = k.h('button', { type: 'button', class: 'p24-seat', 'aria-label': 'seat ' + id }, k.h('span', { text: id }), k.h('i'));
        b.addEventListener('click', function () { tap(id); });
        btn[id] = b; grid.appendChild(b);
      })(r + n);
    }
  });
  var hall = k.h('div', { class: 'p24-hall' }, k.h('div', { class: 'p24-screen' }), k.h('div', { class: 'p24-screen-l', text: 'SCREEN' }), grid,
    k.h('div', { class: 'p24-cat', html: '<span>A–C regular ₹200</span><span>D premium ₹300</span><span>E recliner ₹500</span>' }));
  var vars = k.vars();
  var tapNote = null;
  function draw(f, i, all, say) {
    allIds.forEach(function (id) {
      var s = f.seats[id], cls = 'p24-seat', tag = '';
      if (s.st === 'sold') { cls += ' sold'; tag = 'sold'; }
      else if (s.st === 'held') { cls += s.owner === 'Y' ? ' heldY' : ' heldB'; tag = s.owner === 'Y' ? 'you' : 'Meera'; }
      else if (s.st === 'booked') { cls += s.twice ? ' twice' : (s.owner === 'Y' ? ' bookedY' : ' bookedB'); tag = s.twice ? '×2' : (s.owner === 'Y' ? 'you' : 'Meera'); }
      else if (s.sel) { tag = s.sel === 'YB' ? 'both' : s.sel === 'Y' ? 'you' : 'Meera'; }
      if (s.sel.indexOf('Y') >= 0 && s.st === 'free') cls += ' selY';
      if (s.sel.indexOf('B') >= 0 && s.st === 'free') cls += ' selB';
      if (s.mark === 'read' || s.mark === 'wait') cls += ' read';
      if (s.mark === 'undone') cls += ' undone';
      if (s.mark === 'conflict') tag = 'clash';
      if (s.mark === 'wait') tag = 'waits';
      if (mode === 'opt' && i > 0 && s.sel && s.st !== 'booked' && !s.mark) tag = 'v' + s.ver;
      btn[id].className = cls;
      btn[id].lastChild.textContent = tag;
    });
    var twice = allIds.filter(function (id) { return f.seats[id].twice; }).length;
    vars.set({ 'your tickets': f.tickets.you.length ? P24.list(f.tickets.you) : 'none', 'Meera\'s tickets': f.tickets.meera.length ? P24.list(f.tickets.meera) : 'none', 'seats sold twice': twice });
    if (tapNote && i === 0) { say(tapNote + ' ' + f.note); tapNote = null; }
  }
  var player = null;
  function rebuild() { player.set(build()); }
  function tap(id) {
    if (SOLD.indexOf(id) >= 0) { tapNote = '<b>' + id + '</b> was sold earlier (striped): pick a free seat.'; rebuild(); return; }
    var i = you.indexOf(id);
    if (i >= 0) { if (you.length === 1) { tapNote = 'Keep at least one seat.'; rebuild(); return; } you.splice(i, 1); }
    else { if (you.length >= 4) { tapNote = 'At most 4 seats here (the code allows 10): tap one of yours to drop it first.'; rebuild(); return; } you.push(id); }
    rebuild();
  }
  var seg = k.seg([['none', 'None'], ['lock', 'Lock per show'], ['opt', 'Optimistic'], ['uniq', 'Unique constraint']], mode, function (v) { mode = v; rebuild(); }, {
    name: 'None / Lock per show / Optimistic / Unique constraint',
    help: 'Chooses how the two Hold requests are protected, and replays the same moment. None sells the shared seat twice (red ×2). Lock per show makes Meera wait, then refuses her. Optimistic lets both read, and her write fails on a changed version. Unique constraint lets the database refuse her duplicate row. In the last three, Meera\'s other seat is never left held.'
  });
  k.explain('Tap a seat', 'Adds the seat to your request or removes it (1 to 4 seats; striped seats were sold earlier). Meera\'s request is built from yours so that it always shares one seat, and the race replays from the start.', null);
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(hall));
  body.appendChild(vars.el);
  player = k.player({ frames: [], interval: 2200, draw: draw });   // its caption goes here, under the seat map
  body.appendChild(k.legend([['active', 'you'], ['compare', 'Meera'], ['bad', 'sold twice'], ['done', 'given back'], ['frontier', 'read or waiting']]));
  rebuild();
});

/* ================= the hold-expiry timeline ================= */
DSA.viz('p24-expiry', function (body, k) {
  var now = 4, payAt = 8, delay = 1;          // minutes after 15:00
  var X0 = 36, X1 = 420, T = 15, EXP = 10, MEERA = 11;
  function x(t) { return X0 + (X1 - X0) * t / T; }
  function clock(t) { var m = Math.round(t * 2) / 2, mm = Math.floor(m), ss = m - mm > 0 ? '30' : '00'; return '15:' + (mm < 10 ? '0' : '') + mm + (ss === '30' ? ':30' : ''); }
  /* the story, worked out from the three times: the same rules as BookingService */
  function story() {
    var ev = [], ans = payAt + delay;
    ev.push({ t: 0, txt: 'Ravi holds A5 and A6. Booking B9 is pending until 15:10.', who: 'r' });
    if (payAt >= EXP) {
      ev.push({ t: EXP, txt: 'The hold ends: B9 EXPIRED, A5 and A6 are free again.', who: 'x', fx: 'expire' });
      ev.push({ t: MEERA, txt: 'Meera asks for A5: free, so she holds it.', who: 'm', fx: 'meera' });
      ev.push({ t: payAt, txt: 'Ravi presses Pay. B9 is EXPIRED, so the service refuses before calling the bank: nothing charged.', who: 'r', fx: 'refused' });
    } else {
      ev.push({ t: payAt, txt: 'Ravi presses Pay. B9 is live, so the service asks the bank for ₹400.', who: 'r', fx: 'sent' });
      if (ans < EXP) {
        ev.push({ t: ans, txt: 'The bank says paid. B9 is still live: CONFIRMED, A5 and A6 BOOKED.', who: 'b', fx: 'confirm' });
        ev.push({ t: MEERA, txt: 'Meera asks for A5: it is booked, so she is refused.', who: 'm', fx: 'meeraNo' });
      } else {
        ev.push({ t: EXP, txt: 'No answer yet, and the hold ends: B9 EXPIRED, A5 and A6 free again.', who: 'x', fx: 'expire' });
        ev.push({ t: MEERA, txt: 'Meera asks for A5: free, so she holds it.', who: 'm', fx: 'meera' });
        ev.push({ t: ans, txt: 'The bank says paid' + (ans === EXP ? ', at exactly 15:10, when the hold has already ended' : ', too late') + '. B9 is EXPIRED, so the ₹400 is refunded.', who: 'b', fx: 'refund' });
      }
    }
    ev.sort(function (a, b) { return a.t - b.t || (a.fx === 'expire' ? -1 : 0); });
    return ev;
  }
  function stateAt(ev, t) {
    var s = { booking: 'PENDING', a5: 'held by Ravi', a6: 'held by Ravi', money: '₹0 taken', pay: 'not pressed' };
    ev.forEach(function (e) {
      if (e.t > t) return;
      if (e.fx === 'sent') { s.pay = 'waiting for the bank'; }
      if (e.fx === 'refused') { s.pay = 'refused: hold expired'; }
      if (e.fx === 'confirm') { s.booking = 'CONFIRMED'; s.a5 = s.a6 = 'booked by Ravi'; s.money = '₹400 kept'; s.pay = 'paid'; }
      if (e.fx === 'expire') { s.booking = 'EXPIRED'; s.a5 = s.a6 = 'free'; }
      if (e.fx === 'meera') { s.a5 = 'held by Meera'; }
      if (e.fx === 'refund') { s.money = '₹400 taken, refunded'; s.pay = 'arrived late'; }
    });
    return s;
  }
  var svg = k.s('svg', { viewBox: '0 0 440 196', role: 'img', 'aria-label': 'timeline of a seat hold from 15:00 to 15:15' });
  var vars = k.vars();
  var log = k.h('ol', { class: 'p24-log' });
  var note = p24Note(k);
  function txt(cls, xx, y, s, anchor) { var t = k.s('text', { class: cls, x: xx, y: y, 'text-anchor': anchor || 'middle' }); t.textContent = s; svg.appendChild(t); return t; }
  function draw() {
    var ev = story(), s = stateAt(ev, now), ans = payAt + delay;
    svg.textContent = '';
    var AY = 168;
    svg.appendChild(k.s('line', { class: 'p24-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    [0, 5, 10, 15].forEach(function (t) {
      svg.appendChild(k.s('line', { class: 'p24-axis', x1: x(t), x2: x(t), y1: AY, y2: AY + 5 }));
      txt('p24-tick', x(t), AY + 22, clock(t), t === 0 ? 'start' : t === 15 ? 'end' : 'middle');
    });
    /* lane 1: the hold */
    txt('p24-lane', X0, 18, 'Ravi\'s hold on A5 A6', 'start');
    var confirmed = ev.some(function (e) { return e.fx === 'confirm'; });
    var hEnd = confirmed ? T : EXP;
    svg.appendChild(k.s('rect', { class: 'p24-bar ' + (confirmed ? 's-done' : 's-active'), x: x(0), y: 26, width: x(hEnd) - x(0), height: 16, rx: 4 }));
    if (confirmed) {
      var cAt = ev.filter(function (e) { return e.fx === 'confirm'; })[0].t;
      svg.appendChild(k.s('rect', { class: 'p24-bar s-active', x: x(0), y: 26, width: x(cAt) - x(0), height: 16, rx: 4 }));
    }
    /* lane 2: the payment */
    txt('p24-lane', X0, 72, payAt >= EXP ? 'Pay pressed after the hold ended' : 'Payment: asked → answered', 'start');
    if (payAt < EXP) svg.appendChild(k.s('rect', { class: 'p24-bar s-compare', x: x(payAt), y: 80, width: Math.max(4, x(Math.min(ans, T)) - x(payAt)), height: 16, rx: 4 }));
    var dots = [{ t: payAt, y: 88, c: payAt >= EXP ? 's-bad' : 's-compare' }];
    if (payAt < EXP && ans <= T) dots.push({ t: ans, y: 88, c: ans < EXP ? 's-done' : 's-bad' });
    /* lane 3: Meera */
    txt('p24-lane', X0, 124, 'Meera asks for A5', 'start');
    var meeraOk = ev.some(function (e) { return e.fx === 'meera'; });
    dots.push({ t: MEERA, y: 140, c: meeraOk ? 's-frontier' : 's-bad' });
    dots.forEach(function (d) {
      svg.appendChild(k.s('circle', { class: 'p24-dot ' + d.c + (d.t <= now ? ' past' : ''), cx: x(d.t), cy: d.y, r: 7 }));
    });
    /* expiry and now */
    svg.appendChild(k.s('line', { class: 'p24-exp', x1: x(EXP), x2: x(EXP), y1: 22, y2: AY }));
    svg.appendChild(k.s('line', { class: 'p24-now viz-glide', x1: x(now), x2: x(now), y1: 22, y2: AY + 4 }));
    [].slice.call(svg.querySelectorAll('.p24-lane')).forEach(function (t) { svg.appendChild(t); });   // labels on top of the lines
    vars.set({ now: clock(now), 'booking B9': s.booking, A5: s.a5, A6: s.a6, 'Ravi\'s money': s.money });
    log.textContent = '';
    ev.forEach(function (e) {
      log.appendChild(k.h('li', { class: e.t <= now ? '' : 'future', html: '<b>' + clock(e.t) + '</b> ' + e.txt }));
    });
    var lesson;
    if (payAt >= EXP) lesson = 'Ravi pressed Pay at ' + clock(payAt) + ', after the hold ended. The service checks the booking <b>before</b> calling the bank, so nothing is charged. Move "Ravi presses Pay at" before 15:10.';
    else if (ans < EXP) lesson = 'The answer came at ' + clock(ans) + ', before 15:10, so the hold was still live: confirmed. Drag "Bank answers after" up until the answer lands after the red line.';
    else lesson = 'The answer came at ' + clock(ans) + ', when the hold had already ended. The seats were given back at 15:10 and Meera may have them, so the service must <b>not</b> confirm: it refunds the payment. Money is never kept for seats Ravi did not get.';
    note.say(lesson + (now < Math.max(ans, MEERA, payAt) ? ' Drag <b>Now</b> to the right to replay the clock.' : ''));
  }
  var sNow = k.slider({ label: 'Now', min: 0, max: 30, value: now * 2, fmt: function (v) { return clock(v / 2); }, on: function (v) { now = v / 2; draw(); },
    help: 'Moves the clock from 15:00 to 15:15. The chips show the booking, the two seats and the money as they are at that moment, and the log greys out what has not happened yet. Watch the seats change at the red 15:10 line.' });
  var sPay = k.slider({ label: 'Ravi presses Pay at', min: 1, max: 28, value: payAt * 2, fmt: function (v) { return clock(v / 2); }, on: function (v) { payAt = v / 2; draw(); },
    help: 'When Ravi taps Pay. Before 15:10 the service calls the bank; at or after 15:10 it refuses at once and charges nothing, because the booking is already expired.' });
  var sDelay = k.slider({ label: 'Bank answers after', min: 1, max: 12, value: delay * 2, fmt: function (v) { return (v / 2) + ' min'; }, on: function (v) { delay = v / 2; draw(); },
    help: 'How long the bank takes to say "paid" (a timeout and a late webhook look like a long delay). If the answer lands before 15:10 the booking is confirmed; at or after 15:10 it is refunded.' });
  body.appendChild(k.tools(sNow));
  body.appendChild(k.tools(sPay, sDelay));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.h('div', { class: 'p24-sub', text: 'What happens, in time order' }));
  body.appendChild(log);
  body.appendChild(k.legend([['active', 'hold, live'], ['done', 'confirmed'], ['compare', 'waiting for the bank'], ['bad', 'too late / refused'], ['frontier', 'Meera gets A5']]));
  draw();
});
