/* Widgets for pages/13-classes-to-tables.html
   p13-map      class to table: tap a class (or pick a relationship) in the booking model and see
                its JPA sketch next to the PostgreSQL DDL it becomes; a switch changes the key type
   p13-inherit  one Payment hierarchy stored three ways (single table, joined, table per class):
                the tables with sample rows, the SQL for a task, and what each layout costs
   p13-race     two users load booking B-1 at version 3; one confirms, one cancels; played with
                no protection, a @Version column, or SELECT ... FOR UPDATE, on a sequence diagram
                with the row's state beside it
   p13-rest     design the endpoint: a use case and a style (command endpoint or generic PATCH /
                CRUD); the request, each outcome and its status code
   p13-trace    one request through controller, transactional service, domain object and
                repository, for five outcomes (201, 400, 422, 409, 412)
   Names, statuses and traces match code/13-classes-to-tables/*.java and code-py/13-classes-to-tables/*.py. */

(function () {
  if (document.getElementById('p13-style')) return;
  var st = document.createElement('style');
  st.id = 'p13-style';
  st.textContent =
    '.p13-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-top:8px}' +
    '.p13-pane{min-width:0}' +
    '.p13-pane h5{margin:0 0 5px;font:700 .74rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft)}' +
    '.p13-pane .codepanel{font-size:.76rem}' +
    '.p13-tables{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}' +
    '.p13-tbl{border:1.5px solid var(--l,var(--border));border-radius:10px;background:color-mix(in srgb,var(--f,var(--bg-card)) 10%,var(--bg-card));padding:6px 8px;min-width:0;max-width:100%;transition:background .25s,border-color .25s}' +
    '.p13-tbl.s-dim{opacity:.45}' +
    '.p13-tbl h6{margin:0 0 4px;font:700 .8rem var(--mono);color:var(--text);display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}' +
    '.p13-tbl h6 span{font:600 .7rem var(--sans);color:var(--l,var(--text-soft));text-transform:uppercase;letter-spacing:.04em}' +
    '.p13-tbl table{border-collapse:collapse;font:500 .76rem var(--mono)}' +
    '.p13-tbl th,.p13-tbl td{border:1px solid var(--border);padding:2px 6px;text-align:left;white-space:nowrap}' +
    '.p13-tbl th{color:var(--text-soft);font-weight:700;text-transform:none;letter-spacing:0}' +
    '.p13-tbl th.new,.p13-tbl td.new{background:color-mix(in srgb,var(--v-done) 18%,transparent)}' +
    '.p13-tbl td.null{color:var(--text-soft);font-style:italic;background:repeating-linear-gradient(135deg,transparent 0 5px,color-mix(in srgb,var(--text-soft) 12%,transparent) 5px 7px)}' +
    '.p13-scroll{overflow-x:auto;max-width:100%}' +
    '.p13-out{width:100%;border-collapse:collapse;margin-top:8px;font:500 .84rem/1.4 var(--sans)}' +
    '.p13-out th,.p13-out td{border:1px solid var(--border);padding:5px 7px;text-align:left;vertical-align:top}' +
    '.p13-out th{color:var(--text-soft);font-weight:700;font-size:.74rem;text-transform:uppercase;letter-spacing:.04em}' +
    '.p13-out td.code{font:700 .84rem var(--mono);white-space:nowrap}' +
    '.p13-out tr.s-bad td,.p13-out tr.s-done td{background:color-mix(in srgb,var(--f) 12%,transparent)}' +
    '.p13-out tr.s-bad td.code,.p13-out tr.s-done td.code{color:var(--l)}' +
    '.p13-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px}' +
    '.p13-cell{border:1.5px solid var(--l,var(--border));border-radius:10px;padding:5px 9px;background:color-mix(in srgb,var(--f,var(--bg-card)) 14%,var(--bg-card));font:500 .84rem/1.4 var(--sans);min-width:0}' +
    '.p13-cell b{display:block;font:700 .7rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin-bottom:1px}';
  document.head.appendChild(st);
})();

function p13Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p13Pane(k, title, lines, mark) {
  var c = k.code(lines.join('\n'));
  if (mark) c.line(mark);
  return k.h('div', { class: 'p13-pane' }, k.h('h5', { text: title }), c.el);
}

/* ================= class to table: the booking model ================= */
DSA.viz('p13-map', function (body, k) {
  var sel = 'Booking', key = 'uuid';
  var CLASSES = [
    { id: 'Customer', name: 'Customer', x: 75, y: 40, fields: ['- id', '- email', '- name'] },
    { id: 'Booking', name: 'Booking', x: 220, y: 40, fields: ['- id', '- customerId', '- showId', '- status', '- total: Money', '- version'] },
    { id: 'Show', name: 'Show', x: 365, y: 40, fields: ['- id', '- movieId', '- startsAt, endsAt', '- price: Money'] },
    { id: 'BookingStatus', name: 'BookingStatus', kind: 'enum', x: 75, y: 150 },
    { id: 'BookingSeat', name: 'BookingSeat', x: 220, y: 150, fields: ['- seatNo', '- price: Money'] },
    { id: 'Movie', name: 'Movie', x: 365, y: 150, fields: ['- id', '- title'] },
    { id: 'Money', name: 'Money', kind: 'record', x: 220, y: 260, fields: ['- amount', '- currency'] },
    { id: 'Genre', name: 'Genre', x: 365, y: 260, fields: ['- id', '- name'] }
  ];
  var RELS = [
    { from: 'Booking', to: 'Customer', type: 'association', directed: true },
    { from: 'Booking', to: 'Show', type: 'association', directed: true },
    { from: 'Booking', to: 'BookingSeat', type: 'composition' },
    { from: 'Booking', to: 'BookingStatus', type: 'dependency' },
    { from: 'BookingSeat', to: 'Money', type: 'dependency' },
    { from: 'Show', to: 'Movie', type: 'association', directed: true },
    { from: 'Movie', to: 'Genre', type: 'association' }
  ];
  function idJava(app) {
    return key === 'uuid'
      ? ['  @Id', '  private UUID id;       ' + (app ? '// app-made' : '')]
      : ['  @Id', '  @GeneratedValue(strategy =', '      GenerationType.IDENTITY)', '  private Long id;       // db-made'];
  }
  function idSql() {
    return key === 'uuid'
      ? ['  id uuid PRIMARY KEY', '     DEFAULT gen_random_uuid(),']
      : ['  id bigint GENERATED ALWAYS', '     AS IDENTITY PRIMARY KEY,'];
  }
  var KT = function () { return key === 'uuid' ? 'uuid' : 'bigint'; };
  var JT = function () { return key === 'uuid' ? 'UUID' : 'Long'; };
  var ITEMS = {
    Customer: function () {
      return {
        hl: { Customer: 'active' },
        java: ['@Entity', '@Table(name = "customers")', 'class Customer {'].concat(idJava(true), ['  @Column(unique = true,', '          nullable = false)', '  private String email;', '  private String name;', '}']),
        sql: ['CREATE TABLE customers ('].concat(idSql(), ['  email text NOT NULL UNIQUE,', '  name  text NOT NULL', ');']),
        note: '<b>An entity becomes a table with a surrogate key.</b> The email is unique in the real world, but it can change, so it is not the key: it keeps its rule as <code>UNIQUE</code>. ' +
          (key === 'uuid' ? 'With <b>UUID</b> the app makes the id before saving (<code>UUID.randomUUID()</code>), so a retry and an event can carry it from the start; 16 bytes.' : 'With <b>bigint identity</b> the database hands out 1, 2, 3… on insert: 8 bytes, compact and readable, but unknown until the insert runs, and Hibernate cannot batch such inserts.')
      };
    },
    Booking: function () {
      return {
        hl: { Booking: 'active', Customer: 'compare', Show: 'compare', BookingSeat: 'compare', BookingStatus: 'compare' },
        java: ['@Entity', '@Table(name = "bookings")', 'class Booking {'].concat(idJava(true), [
          '  private ' + JT() + ' customerId; // by id', '  private Long showId;      // by id',
          '  @Enumerated(EnumType.STRING)', '  private BookingStatus status;', '  @Embedded private Money total;',
          '  @Version private int version;', '  @OneToMany(mappedBy = "booking",', '    cascade = CascadeType.ALL,',
          '    orphanRemoval = true)', '  private List<BookingSeat> seats;', '}']),
        sql: ['CREATE TABLE bookings ('].concat(idSql(), [
          '  customer_id ' + KT() + ' NOT NULL', '    REFERENCES customers (id),', '  show_id bigint NOT NULL',
          '    REFERENCES shows (id),', '  status text NOT NULL CHECK', "    (status IN ('HELD',", "     'CONFIRMED', 'CANCELLED')),",
          '  total_amount   numeric(10,2)', '    NOT NULL CHECK (total_amount >= 0),', '  total_currency char(3) NOT NULL,',
          '  version int NOT NULL DEFAULT 0,', '  UNIQUE (id, show_id)', ');']),
        note: '<b>The aggregate root.</b> One row holds the entity, the <b>Money</b> value object (two columns), the <b>status</b> enum (text with a <code>CHECK</code>) and the <b>version</b> for optimistic locking. Customer and Show are other aggregates, so they are plain id columns: a foreign key in SQL, but no object link in Java. The seat lines are inside the aggregate: their rows live in <code>booking_seats</code>, saved with the booking (tap BookingSeat).'
      };
    },
    Show: function () {
      return {
        hl: { Show: 'active', Movie: 'compare', Money: 'compare' },
        java: ['@Entity', '@Table(name = "shows")', 'class Show {', '  @Id @GeneratedValue(strategy =', '      GenerationType.IDENTITY)',
          '  private Long id;', '  private Long movieId;     // by id', '  private Long screenId;    // by id', '  private Instant startsAt;',
          '  private Instant endsAt;', '  @Embedded private Money price;', '}'],
        sql: ['CREATE TABLE shows (', '  id bigint GENERATED ALWAYS', '     AS IDENTITY PRIMARY KEY,', '  movie_id  bigint NOT NULL',
          '    REFERENCES movies (id),', '  screen_id bigint NOT NULL,', '  starts_at timestamptz NOT NULL,', '  ends_at   timestamptz NOT NULL,',
          '  price_amount   numeric(10,2),', '  price_currency char(3),', '  EXCLUDE USING gist (', '    screen_id WITH =,',
          '    tstzrange(starts_at, ends_at)', '      WITH &&)', ');'],
        note: '<b>A second aggregate root, with a rule across rows.</b> "Two shows on one screen never overlap" cannot be checked by one Show object, so the table says it: an <b>exclusion constraint</b> refuses a row whose screen is equal and whose time range overlaps (<code>&amp;&amp;</code>) another. It needs the <code>btree_gist</code> extension for the <code>=</code> on <code>bigint</code>. Shows never leave the service, so they keep an identity id whatever the key switch says.'
      };
    },
    BookingSeat: function () {
      return {
        hl: { BookingSeat: 'active', Booking: 'compare', Money: 'compare' },
        java: ['@Entity', '@Table(name = "booking_seats")', '@IdClass(BookingSeatId.class)', 'class BookingSeat {', '  @Id @ManyToOne(fetch = LAZY)',
          '  @JoinColumn(name = "booking_id")', '  private Booking booking;', '  @Id private String seatNo;', '  private Long showId;   // a copy',
          '  private BigDecimal priceAmount;', '  private boolean active;', '}'],
        sql: ['CREATE TABLE booking_seats (', '  booking_id ' + KT() + ' NOT NULL,', '  show_id bigint NOT NULL,', '  seat_no text NOT NULL,',
          '  price_amount numeric(10,2) NOT NULL,', '  active boolean NOT NULL DEFAULT true,', '  PRIMARY KEY (booking_id, seat_no),',
          '  FOREIGN KEY (booking_id, show_id)', '    REFERENCES bookings (id, show_id)', '    ON DELETE CASCADE', ');', 'CREATE UNIQUE INDEX',
          '  one_active_booking_per_seat', '  ON booking_seats (show_id, seat_no)', '  WHERE active;'],
        note: '<b>An association class.</b> The link between a booking and a seat has data of its own (the price paid, whether it is active), so it is a table with its own columns and, in JPA, its own entity, not a <code>@ManyToMany</code>. <code>show_id</code> is copied in so the <b>partial unique index</b> can say "one active booking per seat per show"; the composite foreign key keeps the copy equal to the booking\'s show. There is no repository for it: only <code>Booking</code> adds or removes seats.'
      };
    },
    Money: function () {
      return {
        hl: { Money: 'active', BookingSeat: 'compare', Booking: 'compare', Show: 'compare' },
        java: ['@Embeddable', 'record Money(BigDecimal amount,', '             String currency) {', '  Money {', '    if (amount.signum() < 0)',
          '      throw new IllegalArgumentException(', '        "money cannot be negative");', '  }', '}', '// in Booking:', '@Embedded',
          '@AttributeOverride(name = "amount",', '  column = @Column(', '    name = "total_amount"))', 'private Money total;'],
        sql: ['-- no table: columns of its owner', '-- in bookings:', 'total_amount   numeric(10,2)', '  NOT NULL CHECK (total_amount >= 0),',
          'total_currency char(3) NOT NULL,', '-- in booking_seats: price_amount', '-- in shows: price_amount,', '--           price_currency',
          '-- never real or double precision:', '-- 0.1 + 0.2 = 0.30000000000000004'],
        note: '<b>A value object has no table.</b> Money has no identity, so it becomes two columns of whoever holds it: the booking\'s total, each seat\'s price, the show\'s price. <code>numeric(10,2)</code> maps to <code>BigDecimal</code>; whole paise in a <code>bigint</code> also work. Never a float: binary floating point cannot hold 0.1 exactly. The key switch changes nothing here, because a value object has no key.'
      };
    },
    BookingStatus: function () {
      return {
        hl: { BookingStatus: 'active', Booking: 'compare' },
        java: ['enum BookingStatus {', '  HELD, CONFIRMED, CANCELLED', '}', '// in Booking:', '@Enumerated(EnumType.STRING)', '@Column(nullable = false)',
          'private BookingStatus status;', '// the default, ORDINAL, would store', '// 0, 1, 2: never rely on it'],
        sql: ['-- usual: text + CHECK', 'status text NOT NULL CHECK (status', "  IN ('HELD', 'CONFIRMED',", "      'CANCELLED'))", '-- or a PostgreSQL enum type',
          'CREATE TYPE booking_status AS ENUM', "  ('HELD', 'CONFIRMED', 'CANCELLED');", '-- or a lookup table', 'CREATE TABLE booking_statuses (',
          '  code  text PRIMARY KEY,', '  label text NOT NULL);'],
        note: '<b>An enum is a column, stored by name.</b> <code>EnumType.STRING</code> writes <code>\'CONFIRMED\'</code>, which a person can read and a <code>CHECK</code> can verify. The default stores the position (0, 1, 2), which silently changes meaning when someone inserts a constant. A PostgreSQL enum type can add values but has no command to remove one; a lookup table suits values that carry a label or that admins edit.'
      };
    },
    Movie: function () {
      return {
        hl: { Movie: 'active', Genre: 'compare', Show: 'compare' },
        java: ['@Entity', '@Table(name = "movies")', 'class Movie {', '  @Id @GeneratedValue(strategy =', '      GenerationType.IDENTITY)',
          '  private Long id;', '  private String title;', '  private int runtimeMin;', '  @ManyToMany', '  @JoinTable(name = "movie_genres")',
          '  private Set<Genre> genres;', '}'],
        sql: ['CREATE TABLE movies (', '  id bigint GENERATED ALWAYS', '     AS IDENTITY PRIMARY KEY,', '  title text NOT NULL,',
          '  runtime_min int NOT NULL', '    CHECK (runtime_min > 0)', ');', '-- the genres are not a column here:', '-- see movie_genres (Movie ↔ Genre)'],
        note: '<b>An entity whose list lives elsewhere.</b> A row holds one value per column, so a movie cannot hold a list of genres in its own row. The many-to-many link becomes a third table that the class diagram does not show; pick <b>Movie ↔ Genre</b> below to see it.'
      };
    },
    Genre: function () {
      return {
        hl: { Genre: 'active', Movie: 'compare' },
        java: ['@Entity', '@Table(name = "genres")', 'class Genre {', '  @Id private Short id;', '  @Column(unique = true)', '  private String name;', '}'],
        sql: ['CREATE TABLE genres (', '  id   smallint PRIMARY KEY,', '  name text NOT NULL UNIQUE', ');', '-- a small, fixed list: ids are', '-- set by hand, no identity'],
        note: '<b>A small reference entity.</b> A dozen genres that rarely change can use a <code>smallint</code> key chosen by hand. A lookup table like this is also the third way to store an enum.'
      };
    },
    'Booking-Customer': function () {
      return {
        hl: { Booking: 'active', Customer: 'active', 'Booking-Customer': 'active' },
        java: ['// in Booking: another aggregate,', '// referenced by id only', 'private ' + JT() + ' customerId;', '', '// not this: loads a customer graph,',
          '// tempts cascades across roots', '// @ManyToOne Customer customer;'],
        sql: ['-- in bookings', 'customer_id ' + KT() + ' NOT NULL', '  REFERENCES customers (id),', '', '-- PostgreSQL does not index the', '-- referencing side: add it',
          'CREATE INDEX ON bookings (customer_id);'],
        note: '<b>A reference to another aggregate is an id.</b> The column keeps a foreign key while both tables live in one database, which catches bugs for free. In Java it is a plain id field, so loading a booking never loads a customer, and nothing breaks if customers move to another service later; only the foreign key would go. Add the index yourself: "my bookings" queries by <code>customer_id</code>.'
      };
    },
    'Booking-BookingSeat': function () {
      return {
        hl: { Booking: 'active', BookingSeat: 'active', 'Booking-BookingSeat': 'active' },
        java: ['// in Booking (the "one" side)', '@OneToMany(mappedBy = "booking",', '  cascade = CascadeType.ALL,', '  orphanRemoval = true)',
          'private List<BookingSeat> seats;', '', '// in BookingSeat (the "many" side)', '@ManyToOne(fetch = FetchType.LAZY)', '@JoinColumn(name = "booking_id")',
          'private Booking booking;'],
        sql: ['-- the key goes on the MANY side', 'CREATE TABLE booking_seats (', '  booking_id ' + KT() + ' NOT NULL', '    REFERENCES bookings (id)',
          '    ON DELETE CASCADE,', '  ...', ');', '-- bookings has no seats column'],
        note: '<b>One-to-many: the foreign key sits on the "many" side</b>, because a row cannot hold a list. Inside one aggregate, cascade and orphan removal are right: saving a booking saves its lines, and a line removed from the list is deleted. Mark the <code>@ManyToOne</code> lazy; JPA loads it eagerly by default.'
      };
    },
    'Movie-Genre': function () {
      return {
        hl: { Movie: 'active', Genre: 'active', 'Movie-Genre': 'active' },
        java: ['// in Movie', '@ManyToMany', '@JoinTable(name = "movie_genres",', '  joinColumns =', '    @JoinColumn(name = "movie_id"),',
          '  inverseJoinColumns =', '    @JoinColumn(name = "genre_id"))', 'private Set<Genre> genres;'],
        sql: ['CREATE TABLE movie_genres (', '  movie_id bigint NOT NULL', '    REFERENCES movies (id)', '    ON DELETE CASCADE,',
          '  genre_id smallint NOT NULL', '    REFERENCES genres (id),', '  PRIMARY KEY (movie_id, genre_id)', ');'],
        note: '<b>Many-to-many: a join table.</b> Neither side can hold the other\'s id, so a third table holds one row per pair, with the pair as its primary key so it cannot repeat. The link has no data of its own; the day it needs one (say, "primary genre"), it becomes an association class like BookingSeat.'
      };
    }
  };
  var holder = k.h('div'), pair = k.h('div', { class: 'p13-pair' }), note = p13Note(k);
  var cd = k.classDiagram({ classes: CLASSES, relations: RELS, compact: true, label: 'cinema booking classes' });
  holder.appendChild(cd.el);
  cd.onClass(function (id) { sel = id; relRow.querySelectorAll('button').forEach(function (b) { b.classList.remove('on'); }); draw(); });
  k.explain('Tap a class', 'Tap any box in the diagram. Its Java class (a JPA sketch) and the PostgreSQL it becomes appear side by side, and the classes it touches are outlined. Start with Booking, then Money: a value object gets no table at all.');
  var relRow = k.tools();
  [['Booking-Customer', 'Booking → Customer'], ['Booking-BookingSeat', 'Booking ◆ BookingSeat'], ['Movie-Genre', 'Movie ↔ Genre']].forEach(function (r) {
    var b = k.button(r[1], function () {
      sel = r[0];
      relRow.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
      draw();
    });
    relRow.appendChild(b);
  });
  k.explain('Relationships', 'Each button shows how one kind of relationship is stored: a reference to another aggregate (an id column), one-to-many inside an aggregate (a foreign key on the many side), and many-to-many (a join table the diagram does not show).', relRow);
  var keySeg = k.seg([['uuid', 'UUID keys'], ['identity', 'bigint identity keys']], key, function (v) { key = v; draw(); }, {
    name: 'Key type',
    help: 'Changes how Customer and Booking ids are made, in both the Java and the SQL: a UUID the application creates, or a number the database hands out on insert. The caption for Customer compares the two. Value objects and enums do not change, because they have no key.'
  });
  function draw() {
    var it = ITEMS[sel]();
    cd.set(it.hl);
    pair.textContent = '';
    pair.appendChild(p13Pane(k, 'Java (JPA sketch)', it.java));
    pair.appendChild(p13Pane(k, 'PostgreSQL', it.sql));
    var label = sel.indexOf('-') > 0 ? sel.replace('-', ' and ') : sel;
    note.say('<b>' + label + '.</b> ' + it.note);
  }
  body.appendChild(k.stage(holder));
  body.appendChild(relRow);
  body.appendChild(k.tools(keySeg));
  body.appendChild(note);
  body.appendChild(pair);
  body.appendChild(k.legend([['active', 'selected'], ['compare', 'related: its columns or ids appear in the DDL']]));
  draw();
});

/* ================= inheritance: single table, joined, table per class ================= */
DSA.viz('p13-inherit', function (body, k) {
  var layout = 'single', task = 'load';
  var N = null;
  var TABLES = {
    single: [
      { name: 'payments', cols: ['id', 'type', 'booking', 'amount', 'last4', 'vpa'],
        rows: [['P1', 'CARD', 'B-1', '300', '4242', N], ['P2', 'UPI', 'B-1', '200', N, 'asha@upi']] }],
    joined: [
      { name: 'payments', cols: ['id', 'booking', 'amount'], rows: [['P1', 'B-1', '300'], ['P2', 'B-1', '200']] },
      { name: 'card_payments', cols: ['payment_id', 'last4'], rows: [['P1', '4242']] },
      { name: 'upi_payments', cols: ['payment_id', 'vpa'], rows: [['P2', 'asha@upi']] }],
    perclass: [
      { name: 'card_payments', cols: ['id', 'booking', 'amount', 'last4'], rows: [['P1', 'B-1', '300', '4242']] },
      { name: 'upi_payments', cols: ['id', 'booking', 'amount', 'vpa'], rows: [['P2', 'B-1', '200', 'asha@upi']] }]
  };
  var T = {
    load: {
      single: { touch: ['payments'], joins: '0', sql: ["SELECT * FROM payments", "WHERE booking_id = 'B-1';"],
        v: 'One table, no join: both payments come back in one read, and the <code>type</code> column tells Hibernate which class to build.' },
      joined: { touch: ['payments', 'card_payments', 'upi_payments'], joins: '2 LEFT JOINs', sql: ['SELECT p.*, c.card_last4, u.upi_vpa', 'FROM payments p', 'LEFT JOIN card_payments c', '  ON c.payment_id = p.id', 'LEFT JOIN upi_payments u', '  ON u.payment_id = p.id', "WHERE p.booking_id = 'B-1';"],
        v: 'Three tables and two outer joins for one list, because the subclass columns live in their own tables. Each new subclass adds one more join to this query.' },
      perclass: { touch: ['card_payments', 'upi_payments'], joins: '1 UNION ALL', sql: ["SELECT id, amount, 'CARD' AS type", 'FROM card_payments', "WHERE booking_id = 'B-1'", 'UNION ALL', "SELECT id, amount, 'UPI'", 'FROM upi_payments', "WHERE booking_id = 'B-1';"],
        v: 'There is no <code>payments</code> table, so "all payments" asks every subclass table and glues the answers with <code>UNION ALL</code>. Each new subclass adds a branch.' }
    },
    card: {
      single: { touch: ['payments'], joins: '0', sql: ['SELECT * FROM payments', "WHERE type = 'CARD';"],
        v: 'Still one table; the query filters on the discriminator. Fine, though the rows of every other type sit in the same table and the same indexes.' },
      joined: { touch: ['payments', 'card_payments'], joins: '1 JOIN', sql: ['SELECT p.*, c.card_last4', 'FROM payments p', 'JOIN card_payments c', '  ON c.payment_id = p.id;'],
        v: 'One inner join: the shared columns from <code>payments</code>, the card columns from <code>card_payments</code>.' },
      perclass: { touch: ['card_payments'], joins: '0', sql: ['SELECT * FROM card_payments;'],
        v: 'The cheapest case for this layout: one subclass is one complete table, with no join and no other type\'s rows.' }
    },
    add: {
      single: { touch: ['payments'], add: { payments: 'wallet' }, joins: 'none new', sql: ['ALTER TABLE payments', '  ADD COLUMN wallet_id text;', '-- widen the type CHECK and add', "-- (type = 'WALLET') =", '--   (wallet_id IS NOT NULL)'],
        v: 'A new kind is a new nullable column in the shared table: every existing row gets one more <code>NULL</code>. Cheap to add, and it grows wider with each kind.' },
      joined: { touch: ['payments'], add: { _table: { name: 'wallet_payments', cols: ['payment_id', 'wallet'], rows: [] } }, joins: '+1 LEFT JOIN', sql: ['CREATE TABLE wallet_payments (', '  payment_id uuid PRIMARY KEY', '    REFERENCES payments (id),', '  wallet_id text NOT NULL);', '-- "all payments" gains a join'],
        v: 'A new table with only the new column, which can be <code>NOT NULL</code>. Existing tables do not change, but the "load all" query gains a join.' },
      perclass: { touch: [], add: { _table: { name: 'wallet_payments', cols: ['id', 'booking', 'amount', 'wallet'], rows: [] } }, joins: '+1 UNION branch', sql: ['CREATE TABLE wallet_payments (', '  id uuid PRIMARY KEY,', '  booking_id uuid NOT NULL,', '  amount numeric(10,2) NOT NULL,', '  wallet_id text NOT NULL);', '-- shared columns written again'],
        v: 'A new complete table that repeats every shared column. Changing a shared column later (say, adding <code>currency</code>) means changing every subclass table.' }
    },
    refund: {
      single: { touch: ['payments'], fk: 'yes', joins: '0', sql: ['CREATE TABLE refunds (', '  id uuid PRIMARY KEY,', '  payment_id uuid NOT NULL', '    REFERENCES payments (id),', '  amount numeric(10,2) NOT NULL);'],
        v: 'Every payment is a row of <code>payments</code>, so a refund can point at "any payment" with one foreign key, and the database guarantees it exists.' },
      joined: { touch: ['payments'], fk: 'yes', joins: '0', sql: ['CREATE TABLE refunds (', '  id uuid PRIMARY KEY,', '  payment_id uuid NOT NULL', '    REFERENCES payments (id),', '  amount numeric(10,2) NOT NULL);'],
        v: 'Same as single table: the parent table holds every payment\'s id, so one foreign key covers all kinds. This is a main reason to prefer joined over table per class.' },
      perclass: { touch: ['card_payments', 'upi_payments'], fk: 'no', joins: '-', sql: ['-- no table holds every payment id:', '-- REFERENCES card_payments (id) or', '-- upi_payments (id), not both', 'CREATE TABLE refunds (', '  id uuid PRIMARY KEY,', '  payment_id uuid NOT NULL);', '-- no FK: the app must check'],
        v: '<b>The weak spot.</b> No single table holds all payment ids, so no foreign key can say "a refund points at some payment". Ids must also be unique across tables by convention (the Python file shows the same id stored in both). Hibernate refuses <code>IDENTITY</code> ids for this layout for that reason.' }
    }
  };
  var FACTS = {
    single: { nulls: 'yes, one per row per other type', notnull: 'only through CHECKs' },
    joined: { nulls: 'none', notnull: 'yes' },
    perclass: { nulls: 'none', notnull: 'yes' }
  };
  var layoutSeg = k.seg([['single', 'Single table'], ['joined', 'Joined'], ['perclass', 'Table per class']], layout, function (v) { layout = v; draw(); }, {
    name: 'Layout',
    help: 'The three ways JPA can store <code>Payment</code>, <code>CardPayment</code> and <code>UpiPayment</code> (<code>SINGLE_TABLE</code>, <code>JOINED</code>, <code>TABLE_PER_CLASS</code>). The tables below redraw with the same two payments, P1 by card and P2 by UPI; striped cells are <code>NULL</code>.'
  });
  var taskSeg = k.seg([['load', "Load a booking's payments"], ['card', 'Only card payments'], ['add', 'Add WalletPayment'], ['refund', 'A refund points to a payment']], task, function (v) { task = v; draw(); }, {
    name: 'Task',
    help: 'Something the application needs to do. The SQL panel shows what it takes in the chosen layout, the tables it touches light up, and the chips count joins and say whether a foreign key can point at any payment. Each layout wins some tasks and loses others.'
  });
  var tablesEl = k.h('div', { class: 'p13-tables' }), sqlEl = k.h('div'), vars = k.vars(), note = p13Note(k);
  function tableEl(t, state, addCol) {
    var cols = t.cols.concat(addCol ? [addCol] : []);
    var tb = k.h('table', null, k.h('tr', null, cols.map(function (c, i) { return k.h('th', { text: c, class: addCol && i === cols.length - 1 ? 'new' : '' }); })));
    t.rows.forEach(function (r) {
      var cells = r.concat(addCol ? [null] : []);
      tb.appendChild(k.h('tr', null, cells.map(function (v, i) {
        return k.h('td', { text: v == null ? 'NULL' : v, class: (v == null ? 'null' : '') + (addCol && i === cells.length - 1 ? ' new' : '') });
      })));
    });
    if (!t.rows.length) tb.appendChild(k.h('tr', null, cols.map(function () { return k.h('td', { text: '…', class: 'new' }); })));
    var tag = state === 'done' ? 'new' : state === 'active' ? 'read' : '';
    return k.h('div', { class: 'p13-tbl' + (state ? ' s-' + state : '') }, k.h('h6', null, t.name, k.h('span', { text: tag })), k.h('div', { class: 'p13-scroll' }, tb));
  }
  function draw() {
    var t = T[task][layout], f = FACTS[layout];
    tablesEl.textContent = '';
    var nulls = 0;
    TABLES[layout].forEach(function (tab) {
      var on = t.touch.indexOf(tab.name) >= 0;
      var addCol = t.add && t.add[tab.name] ? t.add[tab.name] : null;
      tab.rows.forEach(function (r) { r.forEach(function (v) { if (v == null) nulls++; }); });
      if (addCol) nulls += tab.rows.length;
      tablesEl.appendChild(tableEl(tab, on ? 'active' : 'dim', addCol));
    });
    if (t.add && t.add._table) tablesEl.appendChild(tableEl(t.add._table, 'done'));
    if (task === 'refund') tablesEl.appendChild(tableEl({ name: 'refunds', cols: ['id', 'payment_id', 'amount'], rows: [['R1', 'P1', '300']] }, t.fk === 'yes' ? 'done' : 'bad'));
    sqlEl.textContent = '';
    sqlEl.appendChild(p13Pane(k, 'SQL', t.sql));
    vars.set({ 'tables': TABLES[layout].length + (t.add && t.add._table ? 1 : 0), 'joins / unions': t.joins, 'NULL cells': nulls, 'subclass NOT NULL': f.notnull, 'one FK to any payment': layout === 'perclass' ? 'no' : 'yes' });
    note.say(t.v);
  }
  body.appendChild(k.tools(layoutSeg));
  body.appendChild(k.tools(taskSeg));
  body.appendChild(tablesEl);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(sqlEl);
  body.appendChild(k.legend([['active', 'table the task reads or changes'], ['done', 'new table'], ['bad', 'cannot be protected by a foreign key']]));
  draw();
});

/* ================= two users, one booking row ================= */
DSA.viz('p13-race', function (body, k) {
  var mode = 'version';
  var ACT = [{ id: 'a', name: 'Asha app', short: 'Asha' }, { id: 'db', name: 'PostgreSQL', short: 'DB' }, { id: 'd', name: 'Support desk', short: 'Desk' }];
  /* each step: message + an op that changes the simulated row and what each side knows */
  function steps(m) {
    var S = [];
    function rd(who, lock) {
      return function (s) { s[who] = s.status + (m === 'none' ? '' : ', v' + s.version); if (lock) s.lock = who === 'a' ? 'Asha' : 'Desk'; };
    }
    function upd(who, status, checkVersion) {
      return function (s) {
        var seen = m === 'none' ? s.version : +s[who].split('v')[1];
        if (checkVersion && s.version !== seen) { s.rows = 0; return; }
        s.status = status; if (m !== 'none') s.version += 1; s.rows = 1;
      };
    }
    S.push({ m: { from: 'a', to: 'db', text: m === 'lock' ? 'SELECT … FOR UPDATE' : "SELECT … id = 'B-1'" },
      op: function (s) { if (m === 'lock') s.lock = 'Asha'; },
      n: m === 'lock' ? 'Asha\'s app starts a transaction and reads B-1 <b>with a row lock</b>. Nobody else can lock or change the row until she commits.' : 'Asha\'s app reads booking B-1 to show the payment screen.' });
    S.push({ m: { from: 'db', to: 'a', text: m === 'none' ? 'HELD' : 'HELD, v3', kind: 'return' }, op: rd('a'), n: m === 'none' ? 'She sees <b>HELD</b>.' : 'She sees <b>HELD at version 3</b>.' });
    if (m === 'lock') {
      S.push({ m: { from: 'd', to: 'db', text: 'SELECT … FOR UPDATE' }, op: function (s) { s.d = 'waiting…'; },
        n: 'The desk asks for the same row with <code>FOR UPDATE</code>. Asha holds the lock, so the desk\'s statement <b>waits</b> right here. Nothing is read yet.' });
      S.push({ m: { from: 'a', to: 'db', text: "UPDATE status='CONFIRMED'" }, op: upd('a', 'CONFIRMED', false), n: 'Asha pays, so her transaction confirms the booking. Version 3 becomes 4.' });
      S.push({ m: { from: 'db', to: 'a', text: '1 row', kind: 'return' }, op: function () {}, n: 'One row changed.' });
      S.push({ m: { from: 'a', to: 'db', text: 'COMMIT' }, op: function (s) { s.lock = 'Desk'; }, n: 'Asha commits. Her lock is released, and the desk\'s waiting <code>SELECT</code> gets the lock.' });
      S.push({ m: { from: 'db', to: 'd', text: 'CONFIRMED, v4', kind: 'return' }, op: rd('d', true),
        n: 'The desk\'s read finally returns, and it returns the row <b>as Asha left it</b>: CONFIRMED at version 4. No work was wasted, but the desk waited.' });
      S.push({ m: { from: 'd', to: 'd', text: 'cancel(): refund?', kind: 'self' }, op: function (s) { s.out = 'right: desk decides on fresh data'; },
        n: 'The domain sees a <b>paid</b> booking: cancelling it now means a refund, so the desk is asked to confirm that instead of silently cancelling. The rule ran on fresh data because the lock made the desk wait. Keep such transactions short: everyone else waits too.' });
      return S;
    }
    S.push({ m: { from: 'd', to: 'db', text: "SELECT … id = 'B-1'" }, op: function () {}, n: 'At the same time, the desk opens the same booking.' });
    S.push({ m: { from: 'db', to: 'd', text: m === 'none' ? 'HELD' : 'HELD, v3', kind: 'return' }, op: rd('d'), n: 'The desk also sees <b>HELD' + (m === 'none' ? '' : ' at version 3') + '</b>. Two people now hold copies of the same row.' });
    var v = m === 'version';
    S.push({ m: { from: 'a', to: 'db', text: v ? 'UPDATE … AND version=3' : "UPDATE status='CONFIRMED'" }, op: upd('a', 'CONFIRMED', v),
      n: v ? 'Asha pays and confirms: <code>update bookings set status=\'CONFIRMED\', version=4 where id=\'B-1\' and version=3</code>.' : 'Asha pays and confirms: <code>UPDATE bookings SET status = \'CONFIRMED\' WHERE id = \'B-1\'</code>. No version check.' });
    S.push({ m: { from: 'db', to: 'a', text: v ? '1 row: now v4' : '1 row', kind: 'return' }, op: function () {}, n: 'One row changed. The booking is CONFIRMED' + (v ? ' at version 4.' : '.') });
    S.push({ m: { from: 'd', to: 'db', text: v ? 'UPDATE … AND version=3' : "UPDATE status='CANCELLED'" }, op: upd('d', 'CANCELLED', v),
      n: v ? 'The desk cancels, with the version it read: <code>… where id=\'B-1\' and version=3</code>. But the row is at version 4 now.' : 'The desk cancels, based on the HELD booking it saw a moment ago.' });
    S.push({ m: { from: 'db', to: 'd', text: v ? '0 rows' : '1 row', kind: 'return' },
      op: function (s) { if (!v) s.out = 'wrong: paid, then cancelled, no refund'; },
      n: v ? '<b>0 rows changed.</b> The <code>WHERE</code> did not match, so nothing was overwritten. JPA turns this into an <code>OptimisticLockException</code>; Spring reports <code>ObjectOptimisticLockingFailureException</code>, and the desk\'s transaction rolls back.'
        : '<b>1 row changed.</b> The last write wins: the booking is CANCELLED although Asha paid, and nothing triggers a refund. Asha\'s update is lost, and no error was raised anywhere.' });
    if (v) {
      S.push({ m: { from: 'd', to: 'db', text: 'retry: SELECT' }, op: function () {}, n: 'The service re-runs the <b>whole</b> use case from a fresh load (or returns 412 so the person reloads).' });
      S.push({ m: { from: 'db', to: 'd', text: 'CONFIRMED, v4', kind: 'return' }, op: rd('d'), n: 'Now the desk sees the truth: CONFIRMED at version 4.' });
      S.push({ m: { from: 'd', to: 'd', text: 'cancel(): refund?', kind: 'self' }, op: function (s) { s.out = 'right: conflict caught, retried'; },
        n: 'The domain decides again on fresh data: cancelling a paid booking needs a refund. Nobody waited and no lock was held; the price was one wasted attempt, which is cheap when conflicts are rare.' });
    }
    return S;
  }
  var holder = k.h('div'), vars = k.vars(), seq = null, cur = [];
  function frames() {
    cur = steps(mode);
    var s = { status: 'HELD', version: 3, a: '-', d: '-', lock: 'none', rows: '-', out: '…' }, fr = [];
    fr.push({ i: -1, s: Object.assign({}, s), note: mode === 'none' ? '<b>No protection.</b> Booking B-1 is HELD. Each request reads it and writes it back, with no check.' : mode === 'version' ? '<b>A <code>@Version</code> column.</b> Booking B-1 is HELD at version 3. Every update must say which version it read.' : '<b><code>SELECT … FOR UPDATE</code>.</b> Booking B-1 is HELD at version 3. Each request locks the row before reading it.' });
    cur.forEach(function (st, i) { st.op(s); fr.push({ i: i, s: Object.assign({}, s), note: st.n }); });
    return fr;
  }
  var modeSeg = k.seg([['none', 'No protection'], ['version', '@Version'], ['lock', 'FOR UPDATE']], mode, function (v) { mode = v; build(); }, {
    name: 'Protection',
    help: '<b>No protection</b>: plain reads and writes, last write wins. <b>@Version</b>: each UPDATE adds <code>AND version = ?</code>, so a writer with an old copy changes 0 rows. <b>FOR UPDATE</b>: the first reader locks the row, so the second waits and then reads the new state. Step through each and compare the final row and the Outcome chip.'
  });
  var player;
  function build() {
    seq = k.sequence({ actors: ACT, messages: steps(mode).map(function (x) { return x.m; }), label: 'two users and one booking row' });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set(frames());
  }
  body.appendChild(k.tools(modeSeg));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  player = k.player({ frames: [], interval: 1700, draw: function (f) {
    if (seq) seq.show(f.i);
    var s = f.s;
    vars.set({ 'row B-1': s.status + (mode === 'none' ? ' (no version)' : ', v' + s.version), 'Asha saw': s.a, 'desk saw': s.d, 'row lock': mode === 'lock' ? s.lock : 'not used', 'outcome': s.out });
  } });
  build();
});

/* ================= REST design chooser ================= */
DSA.viz('p13-rest', function (body, k) {
  var action = 'cancel', style = 'command';
  var D = {
    hold: {
      command: { req: ['POST /shows/7/bookings', 'Idempotency-Key: 5f1c-…', '', '{ "seats": ["F7", "F8"] }'], maps: 'service.book(show, seats, key)',
        rows: [['created', '201 + Location + ETag', 'done'], ['retry, same key, same body', '201, the same booking', 'done'], ['same key, other seats', '422 key reused', ''], ['seat "F7; DROP"', '400 validation', ''], ['show 99', '404', ''], ['F7 already taken', '409 seat taken', ''], ['database down', '503', '']],
        v: 'The client sends only what it chooses: the seats. The server sets the status (HELD), the price and the total. The idempotency key makes a retried tap safe.' },
      patch: { req: ['POST /bookings', '', '{ "showId": 7,', '  "seats": ["F7", "F8"],', '  "status": "HELD",', '  "total": 500 }'], maps: 'repository.save(entity)',
        rows: [['created', '201', 'done'], ['retry after a lost reply', '201 again: a second booking', 'bad'], ['"total": 1', 'saved as ₹1 unless ignored', 'bad'], ['"status": "CONFIRMED"', 'confirmed without paying', 'bad'], ['F7 already taken', '409 if the index exists', '']],
        v: 'A generic "create the entity" endpoint binds the body onto the entity. The client can set the status and the total (<b>mass assignment</b>), and a retry makes a second booking. Every rule must now be re-checked against fields the client should never send.' }
    },
    cancel: {
      command: { req: ['POST /bookings/B-1/cancel', 'If-Match: "3"', '', '{ "reason": "customer asked" }'], maps: 'booking.cancel(now, showStarts)',
        rows: [['cancelled', '200 + new ETag', 'done'], ['version moved to 4', '412 reload and retry', ''], ['already cancelled', '409', ''], ['inside the last hour', '422 business rule', ''], ['someone else\'s booking', '403 (or 404)', ''], ['malformed If-Match', '400', '']],
        v: 'The URL names the transition, so it maps to one domain method with its own rules, its own permission and its own errors. The body carries what the action needs (a reason), and <code>If-Match</code> carries the version the person saw.' },
      patch: { req: ['PATCH /bookings/B-1', '', '{ "status": "CANCELLED" }'], maps: 'entity.setStatus(...)?',
        rows: [['HELD to CANCELLED', '200, if the server works out it means cancel', ''], ['CONFIRMED to CANCELLED', 'refund? the body cannot say', 'bad'], ['CANCELLED to HELD', 'must be refused: 409', ''], ['inside the last hour', 'only if the server re-derives the rule', 'bad'], ['different permission to cancel', 'not expressible: same URL as edits', 'bad']],
        v: 'The server receives a new value, not an intent, and must reverse-engineer which transition the client meant. It is tempting to copy the field onto the entity and skip the state machine. Use PATCH for plain fields, not for lifecycle changes.' }
    },
    confirm: {
      command: { req: ['POST /bookings/B-1/confirm', 'If-Match: "3"', '', '{ "paymentId": "P1" }'], maps: 'booking.confirm(payment)',
        rows: [['payment captured', '200 + new ETag', 'done'], ['same payment, sent twice', '200 (idempotent) or 409', ''], ['payment not captured', '422', ''], ['booking cancelled', '409', ''], ['version moved', '412', '']],
        v: 'Confirming needs proof of payment, so the command takes a <code>paymentId</code> and the domain checks it. The endpoint cannot be used to confirm for free.' },
      patch: { req: ['PATCH /bookings/B-1', '', '{ "status": "CONFIRMED" }'], maps: 'entity.setStatus(...)?',
        rows: [['payment captured', '200', 'done'], ['no payment at all', '200 unless the server checks', 'bad'], ['booking cancelled', 'must be refused: 409', '']],
        v: 'Nothing in the request says what makes the confirmation legitimate. Unless the server rebuilds the rule from scratch, a client can mark a booking paid.' }
    },
    list: {
      command: { req: ['GET /customers/C-1/bookings', '    ?page=0&size=20', '', '(or ?after=<cursor>&size=20)'], maps: 'repository.findByCustomerId(id, page)',
        rows: [['first page', '200 + 20 items + next link', 'done'], ['size=5000', 'capped at 100 (or 400)', ''], ['another customer\'s list', '403', ''], ['unknown customer', '404', '']],
        v: 'Paged and capped on the server. One query for the page (with the seat lines fetched in it, not one query per booking), and a DTO per booking.' },
      patch: { req: ['GET /bookings', '', '(every booking, as entities;', ' the client filters)'], maps: 'repository.findAll()',
        rows: [['3,000 bookings', '200: megabytes of JSON', 'bad'], ['each booking\'s seats', 'one more query each: N+1', 'bad'], ['fields in each item', 'internal ones leak (version…)', 'bad']],
        v: 'Returning every entity is fine with 10 rows on a laptop and slow with real data: no paging, lazy seats loaded one booking at a time while writing JSON, and internal fields in the response.' }
    }
  };
  var actSeg = k.seg([['hold', 'Hold seats'], ['cancel', 'Cancel a booking'], ['confirm', 'Confirm (paid)'], ['list', 'My bookings']], action, function (v) { action = v; draw(); }, {
    name: 'Use case',
    help: 'What the client wants to do. The request, the domain method it maps to, and the table of outcomes with their status codes change to match.'
  });
  var styleSeg = k.seg([['command', 'Resources + commands'], ['patch', 'Generic CRUD / PATCH']], style, function (v) { style = v; draw(); }, {
    name: 'Endpoint style',
    help: '<b>Resources + commands</b>: data as resources, each lifecycle change as its own <code>POST …/cancel</code>, DTOs in and out, paging. <b>Generic CRUD / PATCH</b>: the entity exposed as is, changes sent as new field values. Red rows are outcomes the style gets wrong or cannot express.'
  });
  var reqEl = k.h('div'), out = k.h('div'), vars = k.vars(), note = p13Note(k);
  function draw() {
    var d = D[action][style];
    reqEl.textContent = '';
    reqEl.appendChild(p13Pane(k, 'Request', d.req));
    var tb = k.h('table', { class: 'p13-out' }, k.h('tr', null, k.h('th', { text: 'Outcome' }), k.h('th', { text: 'Status' })));
    d.rows.forEach(function (r) {
      tb.appendChild(k.h('tr', { class: r[2] ? 's-' + r[2] : '' }, k.h('td', { text: r[0] }), k.h('td', { class: /^\d/.test(r[1]) ? 'code' : '', text: r[1] })));
    });
    out.textContent = ''; out.appendChild(tb);
    var bad = d.rows.filter(function (r) { return r[2] === 'bad'; }).length;
    vars.set({ 'maps to': d.maps, 'outcomes': d.rows.length, 'wrong or unclear': bad });
    note.say(d.v);
  }
  body.appendChild(k.tools(actSeg));
  body.appendChild(k.tools(styleSeg));
  body.appendChild(reqEl);
  body.appendChild(vars.el);
  body.appendChild(out);
  body.appendChild(note);
  body.appendChild(k.legend([['done', 'success'], ['bad', 'wrong result, or nowhere to express it']]));
  draw();
});

/* ================= a request through the Spring layers ================= */
DSA.viz('p13-trace', function (body, k) {
  var outcome = 'ok';
  var ACT = [{ id: 'c', name: 'Client' }, { id: 'w', name: 'Web layer' }, { id: 's', name: 'Service' }, { id: 'b', name: 'Booking' }, { id: 'r', name: 'Repo + DB' }];
  /* tx: the transaction state after this message; st: the HTTP status once known */
  var M = {
    ok: [
      { from: 'c', to: 'w', text: 'POST /bookings', note: 'Asha\'s app sends <code>POST /shows/7/bookings</code> with seats F7 and F8 and an <code>Idempotency-Key</code>.' },
      { from: 'w', to: 'w', text: '@Valid DTO', kind: 'self', note: 'The controller binds the JSON to a <code>CreateBookingRequest</code> record and validates its format: 1 to 10 seats, each like F7. This is the edge.' },
      { from: 'w', to: 's', text: 'book(7, seats)', note: 'One call into the application service. The controller holds no business logic.' },
      { from: 's', to: 's', text: 'tx.begin', kind: 'self', tx: 'open', note: '<code>@Transactional</code>: the proxy opens a transaction before the method body runs.' },
      { from: 's', to: 'b', text: 'new Booking', note: 'The service asks the domain to create the booking. The aggregate checks its own rules (seat count, the total from the prices).' },
      { from: 'b', to: 's', text: 'HELD', kind: 'return', note: 'A valid <code>Booking</code> in state HELD comes back.' },
      { from: 's', to: 'r', text: 'save(b)', note: 'The repository takes the whole aggregate: one bookings row and two booking_seats rows.' },
      { from: 'r', to: 's', text: 'ok', kind: 'return', note: 'With JPA the INSERTs may not be sent yet: they go at flush, usually at commit.' },
      { from: 's', to: 's', text: 'tx.commit', kind: 'self', tx: 'committed', note: 'The method returns, so the proxy commits. The INSERTs run, the unique seat index checks F7 and F8, and all three rows become visible together.' },
      { from: 's', to: 'w', text: 'Booking', kind: 'return', note: 'The service returns the booking.' },
      { from: 'w', to: 'w', text: 'toView()', kind: 'self', note: 'The controller maps the entity to a <code>BookingView</code> DTO. The entity itself never leaves.' },
      { from: 'w', to: 'c', text: '201 + Location', kind: 'return', st: '201 Created', note: '<b>201 Created</b>, with <code>Location: /bookings/B-1</code> and <code>ETag: "0"</code>.' }
    ],
    bad: [
      { from: 'c', to: 'w', text: 'POST /bookings', note: 'A buggy client sends seats <code>["F7; DROP"]</code>.' },
      { from: 'w', to: 'w', text: '@Valid DTO', kind: 'self', note: 'Bean Validation fails: <code>"F7; DROP"</code> does not match <code>[A-P]\\d{1,2}</code>. Spring throws <code>MethodArgumentNotValidException</code> before the method body runs.' },
      { from: 'w', to: 'w', text: 'advice → 400', kind: 'self', note: 'Spring MVC (or your <code>@RestControllerAdvice</code>) turns it into a problem body naming the field.' },
      { from: 'w', to: 'c', text: '400 problem', kind: 'return', st: '400 Bad Request', note: '<b>400 Bad Request.</b> The service was never called and no transaction was opened: the request was the client\'s mistake.' }
    ],
    rule: [
      { from: 'c', to: 'w', text: 'POST /cancel', note: 'At 17:30, the desk sends <code>POST /bookings/B-1/cancel</code> with <code>If-Match: "1"</code> for an 18:00 show.' },
      { from: 'w', to: 's', text: 'cancel(B-1, 1)', note: 'The controller parses the header and calls the service.' },
      { from: 's', to: 's', text: 'tx.begin', kind: 'self', tx: 'open', note: 'A transaction opens.' },
      { from: 's', to: 'r', text: 'findById', note: 'Load the aggregate.' },
      { from: 'r', to: 's', text: 'Booking v1', kind: 'return', note: 'Booking B-1, CONFIRMED at version 1: the version matches the <code>If-Match</code>.' },
      { from: 's', to: 'b', text: 'cancel(now)', note: 'The service asks the domain object. The rule "cancellation closes 1 hour before the show" lives inside <code>Booking</code>.' },
      { from: 'b', to: 's', text: 'throws Rule', kind: 'return', note: '30 minutes before the show: <code>BookingRuleException</code>. A business refusal, not a bug.' },
      { from: 's', to: 's', text: 'tx.rollback', kind: 'self', tx: 'rolled back', note: 'An unchecked exception leaves the method, so the proxy rolls back. Nothing had been written anyway.' },
      { from: 's', to: 'w', text: 'exception', kind: 'return', note: 'The exception reaches the web layer.' },
      { from: 'w', to: 'w', text: 'advice → 422', kind: 'self', note: '<code>@ExceptionHandler(BookingRuleException.class)</code> returns a <code>ProblemDetail</code> with status 422.' },
      { from: 'w', to: 'c', text: '422 problem', kind: 'return', st: '422 Unprocessable', note: '<b>422</b> with <code>"detail": "cancellation closes 1 hour before the show"</code>. The user can act on it; it is not a 500.' }
    ],
    taken: [
      { from: 'c', to: 'w', text: 'POST /bookings', note: 'Ravi books F7, a moment after Asha. His app showed F7 as free.' },
      { from: 'w', to: 's', text: 'book(7, [F7])', note: 'The format is valid; on to the service.' },
      { from: 's', to: 's', text: 'tx.begin', kind: 'self', tx: 'open', note: 'A transaction opens.' },
      { from: 's', to: 'b', text: 'new Booking', note: 'The domain creates a valid booking: one booking cannot see the others, so it has no reason to refuse.' },
      { from: 'b', to: 's', text: 'HELD', kind: 'return', note: 'HELD.' },
      { from: 's', to: 'r', text: 'save(b)', note: 'The repository queues the INSERTs.' },
      { from: 'r', to: 's', text: 'ok', kind: 'return', note: 'Queued, not yet sent.' },
      { from: 's', to: 'r', text: 'flush: INSERT', note: 'At commit, Hibernate sends the INSERT into <code>booking_seats</code> for F7.' },
      { from: 'r', to: 's', text: 'unique violation', kind: 'return', note: 'PostgreSQL refuses: <code>one_active_booking_per_seat</code> (SQLSTATE 23505). Spring translates it into a <code>DataIntegrityViolationException</code>.' },
      { from: 's', to: 's', text: 'tx.rollback', kind: 'self', tx: 'rolled back', note: 'The transaction rolls back: no booking row, no seat row.' },
      { from: 's', to: 'w', text: 'exception', kind: 'return', note: 'The exception reaches the web layer, after the service method had already "returned".' },
      { from: 'w', to: 'w', text: 'advice → 409', kind: 'self', note: 'The advice maps it (after checking the constraint name) to a business answer.' },
      { from: 'w', to: 'c', text: '409 seat taken', kind: 'return', st: '409 Conflict', note: '<b>409 seat taken.</b> The domain said yes, and the database said no: the last line of defence caught a race the app could not see.' }
    ],
    stale: [
      { from: 'c', to: 'w', text: 'POST /cancel', note: 'The desk cancels with <code>If-Match: "3"</code>, from a screen loaded before Asha paid.' },
      { from: 'w', to: 's', text: 'cancel(B-1, 3)', note: 'The controller passes the version the person saw.' },
      { from: 's', to: 's', text: 'tx.begin', kind: 'self', tx: 'open', note: 'A transaction opens.' },
      { from: 's', to: 'r', text: 'findById', note: 'Load the aggregate.' },
      { from: 'r', to: 's', text: 'Booking v4', kind: 'return', note: 'The booking is at version 4 now.' },
      { from: 's', to: 's', text: '4 ≠ 3', kind: 'self', note: 'The service compares versions before asking the domain anything: the person decided on old data.' },
      { from: 's', to: 's', text: 'tx.rollback', kind: 'self', tx: 'rolled back', note: '<code>StaleVersion</code> is thrown, and the transaction rolls back.' },
      { from: 's', to: 'w', text: 'exception', kind: 'return', note: 'Up to the web layer.' },
      { from: 'w', to: 'w', text: 'advice → 412', kind: 'self', note: 'The advice maps it to 412. A concurrent change caught by <code>@Version</code> at commit would arrive as <code>OptimisticLockingFailureException</code> and map the same way.' },
      { from: 'w', to: 'c', text: '412 reload', kind: 'return', st: '412 Precondition Failed', note: '<b>412 Precondition Failed:</b> "this booking changed; reload it". The desk sees the paid booking and decides again.' }
    ]
  };
  var LAYER = { c: 'client', w: 'web (controller, advice)', s: 'application service', b: 'domain', r: 'repository, database' };
  var holder = k.h('div'), vars = k.vars(), seq = null, player;
  var seg = k.seg([['ok', '201 created'], ['bad', '400 invalid'], ['rule', '422 too late'], ['taken', '409 seat taken'], ['stale', '412 stale']], outcome, function (v) { outcome = v; build(); }, {
    name: 'Outcome',
    help: 'Which request to trace: a booking that succeeds, a malformed one, a cancel that a business rule refuses, a booking that loses the race for a seat at the database, and a cancel sent with an old version. Step through and watch which layer says no, the transaction chip, and the final status.'
  });
  function frames() {
    var tx = 'none', status = '…', fr = [{ i: -1, tx: tx, st: status, layer: '-', note: 'Press Play, or step. Each arrow is one call or return between layers.' }];
    M[outcome].forEach(function (m, i) {
      if (m.tx) tx = m.tx;
      if (m.st) status = m.st;
      fr.push({ i: i, tx: tx, st: status, layer: LAYER[m.to], note: m.note });
    });
    return fr;
  }
  function build() {
    seq = k.sequence({ actors: ACT, messages: M[outcome], label: 'a request through the layers' });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set(frames());
  }
  body.appendChild(k.tools(seg));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  player = k.player({ frames: [], interval: 1500, draw: function (f) {
    if (seq) seq.show(f.i);
    vars.set({ 'now in': f.layer, 'transaction': f.tx, 'HTTP status': f.st });
  } });
  build();
});
