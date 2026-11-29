SD.register({
  slug: 'hotel-booking',
  domain: 3,
  title: 'Hotel Booking',
  examples: 'Booking.com, Airbnb, Expedia',
  tagline: 'Search rooms by date, hold one while the guest pays, and <b>never sell the same night twice</b>, unless you chose to.',
  tldr: {
    problem: 'A hotel sells the same room again every night. A stay covers several nights, and it is only bookable if <b>every one of them</b> is free. Two guests must not both get the last room.',
    idea: 'Keep <b>one inventory row per room type per night</b> with counters for sold and held rooms. A booking is one transaction that raises the counter on <b>all nights of the stay or none</b>. Search reads a separate, slightly stale copy.',
    insight: 'Availability of a stay is the <b>minimum</b> over its nights. Hotels sell a <i>room type</i>, not a room number, so the unit to protect is a counter, and the room is assigned at check-in.',
    numbers: [
      { v: '1 row', l: 'per room type per night (the inventory unit)' },
      { v: 'min()', l: 'rooms free for a stay = the fewest free on any of its nights' },
      { v: '~10 min', l: 'typical hold while the guest pays (estimate)' }
    ]
  },

  intro: {
    what: 'A hotel booking system lets a guest <b>search</b> for rooms on given dates and <b>reserve</b> one. It keeps count of how many rooms of each kind are still free on each night, and it makes sure a room is not promised to two guests.',
    analogy: {
      icon: '📅',
      title: 'The front-desk wall chart',
      text: 'Picture a paper chart behind the front desk. Each column is a night and each row is a kind of room, such as "double" or "suite". Each square shows how many of those rooms are still free that night. To book three nights the clerk must lower the number in three squares, and may only do so if all three are above zero. If two clerks answer phones at once, they must not both pencil in the last room. The real system is this chart, with the pencil replaced by a database transaction.'
    },
    problem: 'A guest wants Friday to Monday. Friday and Sunday have rooms, Saturday is full. A system that checks only the first night will sell a stay it cannot honour. Now add a second guest who clicks "book" in the same second for the last room. The core question is <b>how do you check and reserve several nights as one indivisible step?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Check the bookings table, then insert',
        text: 'Store each booking as a row with a check-in and check-out date. To book, <b>count the overlapping bookings</b>, compare with the number of rooms, and insert a new row if there is space. It reads like the business rule, so people write it first.',
        scene: {
          nodes: [
            { id: 'g1', label: 'Guest A', sub: 'Fri → Mon', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'Booking app', sub: 'count, then insert', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'bookings', sub: 'check_in, check_out', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'g1', to: 'app' }, { from: 'app', to: 'db' }],
          flow: ['g1>app', 'app>db', 'app>db']
        }
      },
      {
        stage: 'breaks',
        title: 'Two guests both see "1 room left"',
        text: 'Both requests count the bookings at the same moment and both see one free room. Both insert. The hotel has now sold <b>one room twice</b>. The same search query also scans every booking for every hotel on every search, which gets slow fast.',
        scene: {
          nodes: [
            { id: 'g1', label: 'Guest A', sub: 'Fri → Mon', kind: 'client', at: [70, 0] },
            { id: 'g2', label: 'Guest B', sub: 'Sat → Sun', kind: 'client', at: [350, 0] },
            { id: 'app', label: 'Booking app', sub: 'both see 1 free', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'bookings', sub: '2 rows, 1 room', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'g1', to: 'app' }, { from: 'g2', to: 'app' }, { from: 'app', to: 'db' }],
          flow: [['g1>app', 'g2>app'], 'app>db', 'app>db'],
          err: ['db'],
          badges: { db: ['double booked', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'One counter row per night, changed atomically',
        text: 'Keep a row for <b>each room type on each night</b> holding how many rooms are taken. Booking raises the counter on every night of the stay in <b>one transaction</b>, with a rule that it can never pass the total. The second guest\'s update fails cleanly. Search reads a copy.',
        scene: {
          nodes: [
            { id: 'g1', label: 'Guest A', sub: 'Fri → Mon', kind: 'client', at: [70, 0] },
            { id: 'g2', label: 'Guest B', sub: 'Sat → Sun', kind: 'client', at: [350, 0] },
            { id: 'app', label: 'Booking app', sub: 'all nights or none', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Inventory', sub: 'row per night', kind: 'store', at: [210, 220] },
            { id: 'idx', label: 'Search copy', sub: 'slightly stale', kind: 'cache', at: [350, 220] }
          ],
          edges: [{ from: 'g1', to: 'app' }, { from: 'g2', to: 'app' }, { from: 'app', to: 'db' }, { from: 'db', to: 'idx' }],
          flow: [['g1>app', 'g2>app'], 'app>db', 'db>idx'],
          ok: ['db'],
          badges: { g1: ['held', 'ok'], g2: ['sold out', 'warn'] }
        }
      }
    ],
    usedBy: ['Booking.com', 'Airbnb', 'Expedia', 'Agoda', 'Marriott and Hilton direct booking', 'Car rental and equipment hire'],
    whenToUse: [
      'You rent the <b>same thing again and again</b> over time: rooms, cars, meeting rooms, tools',
      'One booking covers a <b>range of dates</b>, and all of them must be free',
      'Many people browse and few book, so reads and writes need different paths'
    ],
    whenNot: [
      'Each item is sold once for one moment, like a concert seat (see <a href="ticket-booking.html">Ticket Booking</a>)',
      'There is no limited stock at all, such as digital goods',
      'You are scheduling people, not stock: see <a href="calendar.html">Calendar &amp; Meeting Scheduling</a>'
    ],
    glossary: [
      { term: 'Room type', def: 'A kind of room a hotel sells, such as "double with sea view". The guest books a type; the exact room is assigned at check-in.' },
      { term: 'Inventory', def: 'How many rooms of each type exist and how many are taken, for each night.' },
      { term: 'Room-night', def: 'One room for one night. A three-night stay uses three room-nights.' },
      { term: 'Hold', def: 'A short reservation of stock while the guest pays. It expires by itself if payment does not finish.' },
      { term: 'Double booking', def: 'Selling the same room-night to two guests by mistake.' },
      { term: 'Overbooking', def: 'Deliberately selling a few more rooms than exist, because some guests cancel late or do not show up.' },
      { term: 'Row lock', def: 'A database lock on one row. Other transactions that want to change that row wait until the holder finishes.' },
      { term: 'Optimistic locking', def: 'Changing a row only if its version number is still the one you read, and retrying if someone else changed it first.' }
    ]
  },

  requirements: {
    functional: [
      'Search hotels by place, dates, guests and filters; show a price',
      'Show which room types are free for the whole stay',
      'Hold rooms while the guest pays, then confirm',
      'Cancel or shorten a booking and return the nights to stock',
      'Hotels set room counts, prices and an overbooking allowance per night',
      'Guest and hotel both get a confirmation'
    ],
    nonFunctional: [
      'No accidental double booking, ever (strong consistency on the booking path)',
      'Search p99 under ~300 ms; a few seconds of staleness is acceptable',
      'Booking p99 under ~1 s, not counting the payment provider',
      'Search volume is 100–1,000× booking volume',
      'A retried request never creates two bookings or two charges',
      'Abandoned holds free their rooms within minutes'
    ],
    outOfScope: ['Payment internals (see Payment Gateway)', 'Pricing and revenue management', 'Reviews and ranking', 'Assigning exact room numbers at check-in']
  },

  calculator: {
    inputs: [
      { id: 'hotels', label: 'Hotels', min: 1000, max: 5000000, value: 1000000, log: true },
      { id: 'types', label: 'Room types per hotel', min: 1, max: 30, value: 6 },
      { id: 'days', label: 'Days bookable ahead', min: 90, max: 730, value: 365, unit: 'days' },
      { id: 'bookings', label: 'Bookings per day', min: 10000, max: 20000000, value: 2000000, log: true },
      { id: 'nights', label: 'Average nights per stay', min: 1, max: 10, step: 0.5, value: 2.5 },
      { id: 'l2b', label: 'Searches per booking (look-to-book)', min: 10, max: 2000, value: 400, log: true, unit: '×' }
    ],
    outputs: [
      { label: 'Inventory rows (type × night)', f: (v) => v.hotels * v.types * v.days },
      { label: 'Inventory table size (~60 B/row)', fmt: 'bytes', f: (v) => v.hotels * v.types * v.days * 60 },
      { label: 'Bookings / second (peak, 3×)', f: (v) => (v.bookings / 86400) * 3 },
      { label: 'Inventory row updates / second (peak)', f: (v) => (v.bookings / 86400) * 3 * v.nights * 2 },
      { label: 'Searches / second (peak, 3×)', f: (v) => (v.bookings / 86400) * 3 * v.l2b },
      { label: 'Reservation rows per year (~500 B)', fmt: 'bytes', f: (v) => v.bookings * 365 * 500 }
    ],
    note: 'All inputs are <em>estimates</em>. Two things stand out. The inventory table has billions of rows yet is only around a hundred GB, so it shards easily <b>by hotel</b>. And searches outnumber bookings by hundreds to one, which is why they must not touch the booking database. Each booking updates every night twice: once to hold, once to confirm.'
  },

  api: [
    { m: 'GET', p: '/v1/search?place&check_in&check_out&guests', d: 'Hotels with at least one room type free for <b>every night</b> of the stay. Served from the search index; may be seconds stale.' },
    { m: 'GET', p: '/v1/hotels/{id}/availability?check_in&check_out', d: 'Room types, rooms left and price for the stay. Read from a replica or cache of the inventory table.' },
    { m: 'POST', p: '/v1/reservations', d: 'Body <code>{room_type_id, check_in, check_out, rooms}</code> plus <code>Idempotency-Key</code>. Creates a <b>hold</b> and returns <code>{reservation_id, hold_expires_at, amount}</code>, or <code>409</code> if any night is full.' },
    { m: 'POST', p: '/v1/reservations/{id}/confirm', d: 'Called after payment is authorised. Turns the hold into a confirmed booking. Safe to retry.' },
    { m: 'DELETE', p: '/v1/reservations/{id}', d: 'Cancel. Returns the room-nights to stock and starts a refund according to the cancellation policy.' },
    { m: 'PUT', p: '/v1/hotels/{id}/inventory', d: 'Hotel or channel manager sets <code>total</code>, <code>overbook</code> and price for a range of nights.' }
  ],
  dataModel: [
    { name: 'room_inventory', store: 'Postgres, sharded by hotel_id', fields: [['room_type_id', 'bigint', 'pk'], ['night', 'date', 'pk'], ['hotel_id', 'bigint', 'idx'], ['total', 'int'], ['overbook', 'int'], ['sold', 'int'], ['held', 'int'], ['version', 'int']], note: 'One row per room type per night. <code>CHECK (sold + held &lt;= total + overbook)</code> is the last line of defence.' },
    { name: 'reservations', store: 'Postgres, same shard', fields: [['reservation_id', 'uuid', 'pk'], ['guest_id', 'bigint', 'idx'], ['room_type_id', 'bigint', 'fk'], ['check_in, check_out', 'date'], ['rooms', 'int'], ['status', 'HELD / CONFIRMED / CANCELLED / EXPIRED'], ['hold_expires_at', 'timestamptz', 'idx'], ['idempotency_key', 'text', 'idx']], note: 'Lives in the same database as the inventory so that one transaction covers both.' },
    { name: 'hotel search doc', store: 'Search index', fields: [['hotel_id', 'keyword', 'pk'], ['location', 'geo_point', 'idx'], ['amenities, stars', 'keyword'], ['free_nights', 'per room type: date → rooms left'], ['min_price', 'float']], note: 'Rebuilt from inventory change events. Good enough to filter; never trusted for the final booking decision.' }
  ],

  architecture: {
    title: 'Hotel booking architecture',
    nodes: [
      { id: 'cli', label: 'Guest app', sub: 'web / mobile', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Searches, views a hotel, and books.' },
      { id: 'gw', label: 'API gateway', sub: 'auth · rate limit', kind: 'edge', wide: [280, 220], tall: [210, 105], tip: 'Routes search traffic and booking traffic to separate services, so a search spike cannot starve bookings.' },
      { id: 'search', label: 'Search service', sub: 'place + dates', kind: 'service', wide: [470, 110], tall: [70, 210], tip: 'Read-only. Finds hotels near a place that have a room type free on every night of the stay.' },
      { id: 'idx', label: 'Search index', sub: 'geo · open nights', kind: 'cache', wide: [660, 110], tall: [70, 315], tip: 'A denormalised copy: hotel details plus rooms left per night. Updated from inventory change events within seconds.' },
      { id: 'book', label: 'Booking service', sub: 'hold → confirm', kind: 'service', wide: [470, 330], tall: [210, 210], tip: 'Owns the reservation state machine: HELD, CONFIRMED, CANCELLED, EXPIRED. Every call is idempotent.' },
      { id: 'inv', label: 'Inventory DB', sub: 'Postgres · row per night', kind: 'store', wide: [660, 330], tall: [210, 315], tip: 'The source of truth. One row per room type per night, plus the reservations table, in the same shard.' },
      { id: 'pay', label: 'Payment service', sub: 'authorise · capture', kind: 'external', wide: [470, 440], tall: [350, 210], tip: 'Authorises the card while the hold is alive and captures on confirm. See the Payment Gateway page.' },
      { id: 'exp', label: 'Hold reaper', sub: 'expires stale holds', kind: 'compute', wide: [660, 440], tall: [350, 315], tip: 'Every few seconds, finds holds past their deadline and returns their room-nights to stock.' },
      { id: 'bus', label: 'Change stream', sub: 'CDC → Kafka', kind: 'queue', wide: [850, 220], tall: [70, 420], tip: 'Every committed inventory change is published in order. The search index and partner channels consume it.' },
      { id: 'pms', label: 'Hotel systems', sub: 'PMS · channel manager', kind: 'external', wide: [850, 330], tall: [350, 420], tip: 'The hotel\'s own software. It sets room counts and prices, and receives bookings. The same rooms are often sold on several sites at once.' }
    ],
    edges: [
      { from: 'cli', to: 'gw' },
      { from: 'gw', to: 'search' },
      { from: 'gw', to: 'book' },
      { from: 'search', to: 'idx' },
      { from: 'search', to: 'inv', dashed: true, label: 'replica' },
      { from: 'book', to: 'inv' },
      { from: 'book', to: 'pay' },
      { from: 'exp', to: 'inv' },
      { from: 'inv', to: 'bus' },
      { from: 'bus', to: 'idx' },
      { from: 'pms', to: 'inv', bidi: true }
    ]
  },

  scenarios: [
    {
      id: 'search', title: 'Search by place and dates', tone: 'info',
      steps: [
        { text: 'A guest searches "Lisbon, 12–15 June, 2 guests". The gateway sends this to the <b>search service</b>, which never touches the booking database\'s primary.', flow: ['cli>gw', 'gw>search'] },
        { text: 'The index filters by location, then keeps hotels where some room type has <b>at least one room free on all three nights</b>: the minimum over the nights must be ≥ 1.', flow: ['search>idx'], badges: { idx: 'min(12,13,14) ≥ 1' } },
        { text: 'Results come back in a few tens of milliseconds. They may be a few seconds old. That is acceptable: nothing is promised yet.', flow: ['search>gw', 'gw>cli'], tone: 'ok' },
        { text: 'The guest opens one hotel. This page shows exact "rooms left" per type, read from a <b>replica</b> of the inventory table for just that hotel and date range.', flow: ['cli>gw', 'gw>search', 'search>inv'], badges: { inv: '3 nights × 6 types' } }
      ]
    },
    {
      id: 'book', title: 'Hold → pay → confirm', tone: 'ok',
      steps: [
        { text: 'The guest taps <b>Reserve</b>. The request carries an idempotency key, so a double tap or a retry returns the same reservation.', flow: ['cli>gw', 'gw>book'] },
        { text: 'One transaction raises <code>held</code> on the rows for 12, 13 and 14 June, only where <code>sold + held &lt; total + overbook</code>. It must change <b>exactly three rows</b>, or it rolls back.', flow: ['book>inv'], badges: { inv: '3 of 3 nights' }, tone: 'ok' },
        { text: 'A <code>HELD</code> reservation is written in the same transaction with a 10-minute deadline. The guest sees a countdown.', nodes: ['book', 'inv'], badges: { book: 'HELD ⏱ 10:00' } },
        { text: 'The card is authorised while the rooms are held. A slow or failing payment provider never holds a database lock: the transaction ended before the payment call.', flow: ['book>pay'], badges: { pay: 'authorised' } },
        { text: 'Confirm moves the rooms from <code>held</code> to <code>sold</code> on all three nights and sets the status to <code>CONFIRMED</code>. The change event updates the search index and the hotel\'s own system.', flow: ['book>inv', 'inv>bus', 'bus>idx', 'inv>pms'], badges: { inv: 'CONFIRMED' }, tone: 'ok' }
      ]
    },
    {
      id: 'race', title: 'Two guests, last room, overlapping dates', tone: 'warn',
      steps: [
        { text: 'One double room is left on Saturday. Guest A wants Fri–Mon. Guest B wants Sat–Sun. Both tap Reserve in the same instant.', flow: [['cli>gw', 'cli>gw'], 'gw>book'], labels: { cli: { label: 'Guests A + B', sub: 'overlap on Saturday' } } },
        { text: 'Both transactions need the <b>Saturday row</b>. The database gives its row lock to one of them. The other waits. Locks are always taken in date order, so two stays can never deadlock each other.', flow: ['book>inv'], warn: ['inv'], badges: { inv: ['Sat row locked', 'warn'] }, tone: 'warn' },
        { text: 'A commits: Saturday is now full. B\'s update re-checks the condition on the <b>new</b> row, finds no space, and changes zero rows for Saturday.', nodes: ['inv'], badges: { inv: 'A: 3/3 · B: 0/1' } },
        { text: 'B\'s transaction rolls back and returns <code>409 sold out</code>. Nothing was half-booked. B is shown other room types for the same dates.', flow: ['book>gw', 'gw>cli'], badges: { cli: ['A held · B 409', 'warn'] }, tone: 'ok' }
      ]
    },
    {
      id: 'fail', title: 'Failure: payment hangs, hold expires', tone: 'err',
      steps: [
        { text: 'A guest holds a room and starts paying. The payment provider times out. The booking service does not know if the card was charged.', flow: ['cli>gw', 'gw>book', 'book>pay'], err: ['pay'], badges: { pay: ['timeout', 'err'] }, tone: 'err' },
        { text: 'The 10-minute deadline passes. The <b>hold reaper</b> finds the stale hold, lowers <code>held</code> on each night and marks the reservation <code>EXPIRED</code>. The room is back on sale.', flow: ['exp>inv', 'inv>bus', 'bus>idx'], badges: { inv: 'EXPIRED', exp: 'released' }, tone: 'warn' },
        { text: 'A minute later the provider\'s webhook arrives: the payment <b>did</b> succeed. Confirm runs <code>UPDATE … WHERE status = \'HELD\'</code> and matches zero rows, because the hold is gone.', flow: ['pay>book', 'book>inv'], warn: ['book'], badges: { book: ['late success', 'warn'] }, tone: 'warn' },
        { text: 'The service tries to <b>re-acquire</b> the same nights. If they are still free, it books them. If not, it voids the authorisation and tells the guest. Either way the guest is never charged for a room they do not have.', flow: ['book>inv', 'book>pay'], ok: ['book'], badges: { pay: ['void / refund', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'peak', title: 'Scale: holiday sale and a hot hotel', tone: 'warn',
      steps: [
        { text: 'A holiday promotion starts. Search traffic rises 20×. Bookings rise far less, because most people only browse.', flow: [['cli>gw', 'cli>gw'], 'gw>search', 'search>idx'], warn: ['search'], badges: { search: ['20× load', 'warn'] }, tone: 'warn' },
        { text: 'Search scales by adding stateless servers and index replicas. The <b>booking database sees none of this</b>, because the two paths share nothing but the change stream.', nodes: ['search', 'idx'], ok: ['inv', 'book'], badges: { inv: ['unaffected', 'ok'] }, tone: 'ok' },
        { text: 'One beach hotel is on the front page. Hundreds of guests try to book the same few nights. They queue briefly on the <b>same rows</b>, each for a few milliseconds.', flow: ['gw>book', 'book>inv'], warn: ['inv'], badges: { inv: ['hot rows', 'warn'] }, tone: 'warn' },
        { text: 'Because the transaction is short and never waits on payment, the rows turn over quickly. Losers get a fast 409. The index catches up within seconds and stops showing the hotel as available.', flow: ['inv>bus', 'bus>idx'], ok: ['idx'], badges: { idx: ['sold out', 'ok'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Four real decisions. The percentages are illustrative: they assume 8% of booked guests cancel late or do not show up.',
    controls: [
      { id: 'lock', label: 'How a booking protects the nights', type: 'seg', value: 'cond', options: [
        { v: 'none', l: 'Read, then write' }, { v: 'pess', l: 'SELECT … FOR UPDATE' }, { v: 'opt', l: 'Version column' }, { v: 'cond', l: 'Conditional UPDATE' }] },
      { id: 'search', label: 'Where search reads from', type: 'seg', value: 'index', options: [
        { v: 'primary', l: 'Primary DB' }, { v: 'replica', l: 'Read replica' }, { v: 'index', l: 'Search index (CDC)' }] },
      { id: 'hold', label: 'Hold while paying', type: 'range', min: 0, max: 30, step: 1, value: 10, unit: ' min', fmt: (v) => v === 0 ? 'no hold' : v + ' min' },
      { id: 'over', label: 'Overbooking allowance', type: 'range', min: 0, max: 15, step: 1, value: 0, unit: '%' }
    ],
    evaluate(s) {
      const noShow = 8;
      const empty = Math.max(0, noShow - s.over);
      const walk = s.over <= 3 ? 0.1 : s.over <= 6 ? 0.6 : s.over <= 8 ? 2 : (s.over - 7) * 2;
      const lost = s.hold === 0 ? 0 : Math.round(s.hold * 0.6 * 10) / 10; // share of a hot night's stock tied up by abandoned carts
      const tput = { none: 'high', pess: 'medium: readers of the rows wait too', opt: 'low on hot nights: many retries', cond: 'high: one short statement' }[s.lock];
      const metrics = [
        { k: 'Accidental double booking', v: s.lock === 'none' ? 'yes, under load' : 'impossible', s: s.lock === 'none' ? 0.02 : 0.97 },
        { k: 'Booking throughput on a hot hotel', v: tput, s: { none: 0.9, pess: 0.6, opt: 0.35, cond: 0.9 }[s.lock] },
        { k: '"Room gone" after paying', v: s.hold === 0 ? 'common on busy nights' : s.hold < 5 ? 'when payment is slow (3-D Secure)' : 'rare', s: s.hold === 0 ? 0.15 : s.hold < 5 ? 0.5 : 0.92 },
        { k: 'Stock tied up by abandoned carts', v: s.hold === 0 ? 'none' : '≈ ' + lost + '% of a hot night', s: s.hold === 0 ? 0.95 : Math.max(0.1, 1 - s.hold / 28) },
        { k: 'Empty rooms from no-shows', v: '≈ ' + empty + '% of rooms', s: 1 - empty / 10 },
        { k: 'Guests turned away at the desk', v: walk < 0.2 ? 'almost never' : '≈ ' + walk.toFixed(1) + '% of full nights', s: Math.max(0.03, 1 - walk / 8) },
        { k: 'Search load on the booking DB', v: { primary: 'all of it', replica: 'none on the primary', index: 'none' }[s.search], s: { primary: 0.08, replica: 0.7, index: 0.95 }[s.search], hint: { primary: 'hundreds of searches per booking', replica: 'replica lag: under a second', index: 'index lag: a few seconds' }[s.search] }
      ];
      const notes = [];
      if (s.lock === 'none') notes.push('Two transactions both read "1 left" and both write. At the default isolation level Postgres does not stop this. Only a lock, a condition in the UPDATE, or a CHECK constraint does.');
      if (s.lock === 'pess') notes.push('Lock the night rows <b>in date order</b>, then check and update. Simple and correct. Keep the transaction short, and never call the payment provider while holding the locks.');
      if (s.lock === 'opt') notes.push('Read the rows with their <code>version</code>, then update <code>WHERE version = :seen</code>. Fine when clashes are rare. On a hot night most attempts fail and retry, and a five-night stay must win on all five rows at once.');
      if (s.lock === 'cond') notes.push('<code>UPDATE … SET held = held + 1 WHERE … AND sold + held &lt; total + overbook</code>. The check and the write are one statement, so there is nothing to race. Count the rows changed: it must equal the number of nights.');
      if (s.hold === 0) notes.push('Without a hold the guest can fill in card details and lose the room at the last step. That is the worst moment to fail.');
      if (s.hold > 15) notes.push('Long holds let bots and indecisive shoppers freeze stock on busy nights. Most sites use 10–15 minutes and cap holds per user.');
      if (s.over > 0) notes.push('Overbooking is the same code path with a larger limit: <code>total + overbook</code>. It is a business bet per hotel and per night, never a side effect of a race.');
      if (s.over > 8) notes.push('The allowance is above the no-show rate, so on a full night more guests arrive than there are rooms. The hotel must pay to rehouse them.');
      if (s.search === 'replica') notes.push('A replica takes the load off the primary, but a date-range search across thousands of hotels is still a heavy SQL query. Fine for one hotel\'s page.');
      let verdict;
      if (s.lock === 'none') verdict = '❌ <b>This double-books.</b> Checking and writing must be one atomic step.';
      else if (s.search === 'primary') verdict = '❌ <b>Search will starve bookings.</b> Hundreds of searches per booking land on the one database that must stay fast.';
      else if (s.over > 8) verdict = '⚠ <b>Overbooked past the no-show rate.</b> Expect guests to be turned away on full nights.';
      else if (s.hold === 0) verdict = '⚠ <b>Correct but unkind.</b> Guests lose the room while typing their card number. Add a short hold.';
      else if (s.lock === 'opt') verdict = '👍 <b>Correct.</b> Works well on quiet hotels; on a hot night expect a storm of retries.';
      else if (s.lock === 'cond' && s.search === 'index' && s.hold >= 5 && s.hold <= 15) verdict = '✅ <b>The standard answer:</b> conditional update on per-night rows, a 10–15 minute hold, and search on a separate index fed by change events.';
      else verdict = '👍 <b>Correct and workable.</b> Check the meters to see what each choice costs.';
      return {
        metrics, verdict, notes,
        labels: {
          inv: { label: 'Inventory DB', sub: { none: 'no protection', pess: 'row locks in date order', opt: 'version check', cond: 'conditional UPDATE' }[s.lock] },
          idx: s.search === 'index' ? { label: 'Search index', sub: 'geo · open nights' } : s.search === 'replica' ? { label: 'Read replica', sub: 'async copy of inventory' } : { label: 'Search index', sub: 'not used' },
          exp: { label: 'Hold reaper', sub: s.hold ? 'expires after ' + s.hold + ' min' : 'not needed' }
        },
        hide: (s.hold === 0 ? ['exp'] : []).concat(s.search === 'primary' ? ['idx', 'bus'] : []),
        err: s.lock === 'none' || s.search === 'primary' ? ['inv'] : [],
        warn: (s.over > 8 ? ['pms'] : []).concat(s.lock === 'opt' ? ['book'] : []),
        ok: s.lock !== 'none' && s.search !== 'primary' ? ['inv'] : [],
        badges: { inv: [s.lock === 'none' ? 'double booking' : s.search === 'primary' ? 'search + booking' : 'limit: total' + (s.over ? ' + ' + s.over + '%' : ''), s.lock === 'none' || s.search === 'primary' ? 'err' : 'info'] },
        flow: ['cli>gw', 'gw>search', s.search === 'primary' ? 'search>inv' : 'search>idx', 'gw>book', 'book>inv'].concat(s.hold ? ['book>pay', 'book>inv'] : ['book>pay'])
      };
    }
  },

  widget: {
    title: 'Per-night inventory: all nights or none',
    caption: 'Three rooms of one type. Each column is a night; each cell is a room. <b>Tap the first and last night</b> of a stay, then hold it. Race two guests for the same dates with the naive "read, then write" and with the conditional update. Raise the overbooking allowance and see the limit move.'
  },

  realWorld: {
    intro: 'Travel companies publish little about their inventory databases. The clearest public evidence is in their partner API documentation, which shows the hold, confirm and overbooking behaviour from the outside.',
    timeline: [
      { when: 'Docs, as of 2026', who: 'Expedia Group', title: 'Hold and Resume: a two-step booking', text: 'Expedia\'s Rapid API documents a 2-step model. A book request with <code>hold = true</code> puts a room on hold <b>without an immediate charge</b>. The booking completes, and payment is taken, only when the resume link is called within the hold window. Cancelling a held booking releases the inventory.', src: 0 },
      { when: 'Docs, as of 2026', who: 'Booking.com', title: 'Overbookings come from stale availability', text: 'Booking.com\'s connectivity documentation tells partners who see an overbooking to check whether a modification or cancellation happened <b>between the booking and the previous availability update</b>. When one is registered, customer service arranges an alternative room or a relocation for the guest.', src: 1 },
      { when: '2019', who: 'Airbnb', title: 'Idempotency so a retry never pays twice', text: 'Airbnb described <b>Orpheus</b>, a general idempotency library used across its payment services. It splits each request into pre-RPC, RPC and post-RPC phases so that a retried request moves money at most once.', src: 2 },
      { when: 'c. 2014', who: 'Airbnb', title: 'Calendar data inside the search index', text: 'Slides from an Airbnb search talk by Maxim Charkov describe a Lucene index that held listing location, properties and <b>calendar data</b>, updated through a change-data pipeline (SpinalTap) feeding Kafka. Search and booking were already separate paths.', src: 3 },
      { when: 'Docs, current', who: 'PostgreSQL', title: 'Row locks block writers, not readers', text: 'The PostgreSQL manual states that <code>FOR UPDATE</code> row locks stop other transactions from locking, modifying or deleting the rows until the transaction ends, and that row-level locks <b>do not affect querying</b>. That is why availability pages keep working during a booking.', src: 4 }
    ],
    lessons: [
      'Model stock as <b>room type × night</b>, and make "all nights or none" one database transaction.',
      'Use a <b>hold with a deadline</b>, and never call the payment provider inside the transaction.',
      'Keep <b>search and booking apart</b>; connect them with change events and accept seconds of staleness.',
      'Overbooking and stale channel data are business realities. Design the limit, and design what happens when it is hit.'
    ],
    sources: [
      { title: 'Hold and Resume', url: 'https://developers.expediagroup.com/rapid/lodging/booking/hold-resume', pub: 'Expedia Group Developer Hub (Rapid API)' },
      { title: 'Troubleshooting overbookings', url: 'https://developers.booking.com/connectivity/docs/con-faq-reservations-troubleshooting-overbookings', pub: 'Booking.com Connectivity docs' },
      { title: 'Avoiding Double Payments in a Distributed Payments System', url: 'https://medium.com/airbnb-engineering/avoiding-double-payments-in-a-distributed-payments-system-2981f6b070bb', pub: 'Airbnb Engineering, 2019' },
      { title: 'Airbnb Search Architecture', url: 'https://www.slideshare.net/slideshow/airbnb-searcharchitecture-maximcharkov/41964261', pub: 'Maxim Charkov, talk slides' },
      { title: 'Explicit Locking', url: 'https://www.postgresql.org/docs/current/explicit-locking.html', pub: 'PostgreSQL documentation' },
      { title: 'Reducing relocations', url: 'https://partner.expediagroup.com/en-us/resources/blog/reducing-relocations', pub: 'Expedia Group Partner Central' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Inventory model', '<b>Counter per room type per night</b>: tiny rows, simple arithmetic', '<b>Booking per physical room</b> with a no-overlap constraint', 'Counters for hotels. Per-unit ranges when each unit is unique: a holiday home, a specific meeting room'],
      ['Concurrency', '<b>Pessimistic</b>: lock the night rows, check, update', '<b>Optimistic</b>: version column, retry on conflict', 'Pessimistic or a conditional UPDATE on hot inventory. Optimistic when clashes are rare'],
      ['Hold', '<b>Counter in the DB</b> (<code>held</code>) with a reaper', '<b>TTL key in Redis</b>, DB write only at confirm', 'DB holds for correctness and one source of truth. Redis holds only if hold volume would swamp the database'],
      ['Search', '<b>Query the inventory DB</b>: always exact', '<b>Denormalised index</b>: fast, seconds stale', 'Index for multi-hotel search; exact read for one hotel\'s page; exact check again at booking'],
      ['Overbooking', '<b>None</b>: no guest is ever turned away', '<b>A few percent</b>: fewer empty rooms', 'Per hotel and per night, set by the hotel. Low allowance where rehousing is expensive'],
      ['Shard key', '<b>hotel_id</b>: a booking stays in one shard', '<b>date</b>: easy to drop old nights', 'hotel_id. Drop past nights by partitioning each shard on date']
    ]
  },
  failures: [
    { f: 'Two guests book the last room', detect: 'CHECK constraint violations; updated-row count below the number of nights', fix: 'Conditional UPDATE or ordered row locks. The loser gets a clean 409 and nothing is half-booked.' },
    { f: 'Guest abandons checkout', detect: 'Holds past their deadline', fix: 'Hold reaper returns the room-nights. Reads also ignore expired holds, so a slow reaper does not block sales.' },
    { f: 'Payment succeeds after the hold expired', detect: 'Confirm matches zero HELD rows', fix: 'Try to re-acquire the nights; otherwise void or refund automatically and tell the guest.' },
    { f: 'Deadlock between overlapping stays', detect: 'Postgres deadlock errors (SQLSTATE 40P01)', fix: 'Always lock rows in <code>ORDER BY night</code>. Retry the transaction once on a deadlock error.' },
    { f: 'Search shows rooms that are gone', detect: 'Rate of 409s at hold time; index lag metric', fix: 'Expected in small amounts. Re-check at booking, keep index lag to seconds, show "only 1 left" warnings.' },
    { f: 'Same room sold on another site first', detect: 'Inventory updates from the channel manager that make a night negative', fix: 'Fast two-way sync with the hotel\'s system, a safety buffer on shared stock, and a relocation process.' },
    { f: 'Missing inventory row for a night', detect: 'Updated-row count below the number of nights with no full night', fix: 'Pre-generate rows a year ahead with a nightly job. Treat "no row" as "not for sale".' }
  ],

  interview: [
    { q: 'How do you model hotel inventory?', a: '<p>One row per <b>room type per night</b>: <code>(room_type_id, night, total, sold, held)</code>. A hotel with 6 room types open for a year ahead has about 2,200 rows.</p><p>Hotels sell a type, not a room number, so a counter is enough. The exact room is assigned at check-in. This also makes overbooking a simple change to the limit.</p>', fu: 'When would you model individual rooms instead? (When each unit is unique, like a holiday home. Then store one date range per booking and use a no-overlap constraint.)', lvl: 'core' },
    { q: 'How is this different from booking a concert seat?', a: '<p>A seat is sold <b>once</b>, and a booking touches one row. A room is sold again every night, and a stay touches <b>one row per night</b>. All of them must succeed together.</p><p>So the hard part moves from "one hot row" to "a range of rows as one atomic unit", and search becomes a range question: is the <i>minimum</i> availability across the nights at least 1? Seat holds and waiting rooms are covered in <a href="ticket-booking.html">Ticket Booking</a>.</p>', lvl: 'core' },
    { q: 'Write the availability query for a stay.', a: '<p>Group the nights by room type and require every night to be present and free:</p><p><code>SELECT room_type_id, min(total + overbook - sold - held) AS free FROM room_inventory WHERE hotel_id = ? AND night &gt;= :in AND night &lt; :out GROUP BY room_type_id HAVING count(*) = :nights AND min(total + overbook - sold - held) &gt;= :rooms</code></p><p>Note the half-open range: the check-out day is not a night of the stay.</p>', lvl: 'core' },
    { q: 'How do you prevent double booking?', a: '<p>Make check and write one step. Three sound options:</p><ul><li><b>Conditional UPDATE</b>: <code>SET held = held + 1 WHERE … AND sold + held &lt; total + overbook</code>, then verify the row count equals the number of nights.</li><li><b>Pessimistic</b>: <code>SELECT … ORDER BY night FOR UPDATE</code>, check in code, update.</li><li><b>Optimistic</b>: update <code>WHERE version = :seen</code> and retry.</li></ul><p>Add a <code>CHECK</code> constraint as a backstop whichever you choose.</p>', fu: 'Why is "SELECT count, then INSERT" not enough even inside a transaction? (At READ COMMITTED two transactions both see the old count.)', lvl: 'core' },
    { q: 'Pessimistic or optimistic locking: which and why?', a: '<p><b>Optimistic</b> is best when conflicts are rare: no waiting, and a failed attempt is cheap. But a multi-night stay must win on every row at once, so on a busy weekend most attempts lose and retry.</p><p><b>Pessimistic</b> makes contenders queue for a few milliseconds and guarantees progress. For hot inventory I use row locks or a conditional UPDATE, which takes the same row locks implicitly.</p>', lvl: 'deep' },
    { q: 'Can two overlapping bookings deadlock?', a: '<p>Yes. A locks Friday then wants Saturday; B locks Saturday then wants Friday. Each waits for the other.</p><p>Prevent it by always locking in the same order, <code>ORDER BY night</code>. Postgres also detects deadlocks and aborts one transaction, so the service should retry on that error.</p>', lvl: 'deep' },
    { q: 'How does the hold work, and why not hold a DB transaction open while the guest pays?', a: '<p>The hold is <b>data, not a lock</b>: a <code>HELD</code> reservation with a deadline, and <code>held</code> raised on each night. That transaction commits in milliseconds.</p><p>An open transaction for minutes would pin row locks and a database connection, and block vacuum. Payment happens outside any transaction. A reaper releases holds that pass their deadline. Payment details are in <a href="payment-gateway.html">Payment Gateway</a>.</p>', lvl: 'core' },
    { q: 'How do you implement overbooking on purpose?', a: '<p>Add an <code>overbook</code> column per room type and night, and make the limit <code>total + overbook</code>. Nothing else changes. The hotel sets it from its own no-show history.</p><p>The important point: deliberate overbooking is a <b>configured limit that the system enforces exactly</b>. Accidental double booking is a race. They look the same to a guest and are opposites in design.</p>', fu: 'What happens when everyone shows up? (The hotel "walks" a guest: rehouses them nearby and pays. The system needs a flag and a workflow for it.)', lvl: 'deep' },
    { q: 'How do you make search fast across millions of hotels and a date range?', a: '<p>Keep it off the booking database. Publish inventory changes through change data capture into a <b>search index</b> that stores, per hotel and room type, the rooms left per night. Filter by geography first, then by the date range.</p><p>The index may be seconds stale, so the hotel page reads exact numbers and the booking transaction re-checks. Staleness costs an occasional "sorry, just sold out", never a double booking.</p>', lvl: 'deep' },
    { q: 'How do cancellations and date changes work?', a: '<p>Cancel is the reverse transaction: lower <code>sold</code> on each night and set the status to <code>CANCELLED</code>, guarded by <code>WHERE status = \'CONFIRMED\'</code> so a retry cannot release the nights twice. The refund follows the policy stored with the reservation.</p><p>A date change is <b>book the new nights, then release the old ones</b>, in one transaction. Nights common to both stays are left untouched.</p>', lvl: 'core' },
    { q: 'How would you shard this?', a: '<p>By <b>hotel_id</b>. A booking only ever touches one hotel, so the inventory rows and the reservation live in one shard and the transaction stays local. No distributed transaction is needed.</p><p>A guest\'s "my trips" list spans shards, so keep a second copy of reservations keyed by guest, updated from the change stream.</p>', lvl: 'deep' },
    { q: 'The same rooms are sold on three websites. How do you avoid overselling?', a: '<p>There must be <b>one source of truth</b>, usually the hotel\'s property management system or a channel manager. Each site holds a copy of the allocation and pushes bookings back immediately.</p><p>Sync lag means overselling can still happen. Reduce it with fast two-way updates and a small safety buffer, or give each channel its own fixed allotment. Booking.com\'s partner docs describe exactly this lag as the cause to check.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Postgres: schema, availability and the hold transaction', lang: 'sql',
      code: `CREATE TABLE room_inventory (
  room_type_id bigint NOT NULL,
  night        date   NOT NULL,
  hotel_id     bigint NOT NULL,
  total        int    NOT NULL,
  overbook     int    NOT NULL DEFAULT 0,
  sold         int    NOT NULL DEFAULT 0,
  held         int    NOT NULL DEFAULT 0,
  PRIMARY KEY (room_type_id, night),
  CHECK (sold >= 0 AND held >= 0 AND sold + held <= total + overbook)
);

-- Which room types are free for the whole stay? (check_out is exclusive)
SELECT room_type_id, min(total + overbook - sold - held) AS rooms_left
  FROM room_inventory
 WHERE hotel_id = $1 AND night >= $2 AND night < $3
 GROUP BY room_type_id
HAVING count(*) = ($3::date - $2::date)             -- a row exists for every night
   AND min(total + overbook - sold - held) >= $4;   -- rooms wanted

-- Hold: all nights or none.
BEGIN;
SELECT 1 FROM room_inventory                        -- lock in date order: no deadlocks
 WHERE room_type_id = $1 AND night >= $2 AND night < $3
 ORDER BY night FOR UPDATE;

UPDATE room_inventory SET held = held + $4
 WHERE room_type_id = $1 AND night >= $2 AND night < $3
   AND sold + held + $4 <= total + overbook;
-- The app checks: rows updated = number of nights. If not: ROLLBACK and return 409.

INSERT INTO reservations (reservation_id, room_type_id, check_in, check_out,
                          rooms, status, hold_expires_at, idempotency_key)
VALUES ($5, $1, $2, $3, $4, 'HELD', now() + interval '10 minutes', $6);
COMMIT;`,
      note: 'The condition inside the <code>UPDATE</code> is evaluated on the locked, current row, so two bookings cannot both pass it. The <code>CHECK</code> constraint is a backstop against bugs elsewhere.'
    },
    {
      title: 'Spring Boot: hold and confirm', lang: 'java',
      code: `// Spring Boot 3.2+ (JdbcClient), Java 17+
@Service
public class BookingService {
  private final JdbcClient jdbc;
  public BookingService(JdbcClient jdbc) { this.jdbc = jdbc; }
  @Transactional   // default: rolls back on any RuntimeException
  public UUID hold(long roomType, LocalDate in, LocalDate out, int rooms, String idemKey) {
    var seen = jdbc.sql("SELECT reservation_id FROM reservations WHERE idempotency_key = :k")
        .param("k", idemKey).query(UUID.class).optional();
    if (seen.isPresent()) return seen.get();                 // retry: same answer
    long nights = ChronoUnit.DAYS.between(in, out);
    int changed = jdbc.sql("""
        UPDATE room_inventory SET held = held + :n
         WHERE room_type_id = :rt AND night >= :in AND night < :out
           AND sold + held + :n <= total + overbook""")
        .param("n", rooms).param("rt", roomType).param("in", in).param("out", out)
        .update();
    if (changed != nights) throw new SoldOutException();     // undoes the partial update
    UUID id = UUID.randomUUID();
    jdbc.sql("""
        INSERT INTO reservations (reservation_id, room_type_id, check_in, check_out,
                                  rooms, status, hold_expires_at, idempotency_key)
        VALUES (:id, :rt, :in, :out, :n, 'HELD', now() + interval '10 minutes', :k)""")
        .param("id", id).param("rt", roomType).param("in", in).param("out", out)
        .param("n", rooms).param("k", idemKey).update();
    return id;
  }
  @Transactional
  public boolean confirm(UUID id) {                          // called after payment authorises
    var r = jdbc.sql("""
        UPDATE reservations SET status = 'CONFIRMED'
         WHERE reservation_id = :id AND status = 'HELD' AND hold_expires_at > now()
        RETURNING room_type_id, check_in, check_out, rooms""")
        .param("id", id).query(Stay.class).optional();       // record Stay(long roomTypeId, ...)
    if (r.isEmpty()) return false;                           // expired or already confirmed
    jdbc.sql("""
        UPDATE room_inventory SET held = held - :n, sold = sold + :n
         WHERE room_type_id = :rt AND night >= :in AND night < :out""")
        .param("n", r.get().rooms()).param("rt", r.get().roomTypeId())
        .param("in", r.get().checkIn()).param("out", r.get().checkOut()).update();
    return true;
  }
}`,
      note: 'A unique index on <code>idempotency_key</code> catches two identical requests that arrive together: the second insert fails and the client retries into the first branch. Add the ordered <code>FOR UPDATE</code> from the SQL snippet, or retry on a deadlock error. The payment call is made between <code>hold</code> and <code>confirm</code>, outside any transaction.'
    },
    {
      title: 'Postgres: one unique unit, no overlapping stays', lang: 'sql',
      code: `-- For a holiday home or a named meeting room there is no counter:
-- the rule is "no two live bookings may overlap". Let the database enforce it.
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- lets "=" on unit_id join the GiST index

CREATE TABLE unit_bookings (
  booking_id uuid PRIMARY KEY,
  unit_id    bigint    NOT NULL,
  stay       daterange NOT NULL,             -- '[2026-06-12,2026-06-15)': check-out excluded
  status     text      NOT NULL DEFAULT 'HELD',
  EXCLUDE USING gist (unit_id WITH =, stay WITH &&)
    WHERE (status IN ('HELD', 'CONFIRMED'))
);

-- The second of two overlapping inserts fails with SQLSTATE 23P01
INSERT INTO unit_bookings (booking_id, unit_id, stay)
VALUES (gen_random_uuid(), 42, daterange('2026-06-12', '2026-06-15'));`,
      note: 'A back-to-back stay that starts on the 15th is allowed, because the range excludes its upper bound. Cancelled rows drop out of the constraint through the <code>WHERE</code> clause.'
    }
  ],

  related: ['ticket-booking', 'payment-gateway', 'irctc-booking', 'lock-manager', 'search-engine', 'relational-db-scaling']
});

(function () { const d = SD.data; d.knobs.diagram = d.architecture; })();
