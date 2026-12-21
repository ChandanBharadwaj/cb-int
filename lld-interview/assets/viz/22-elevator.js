/* Widgets for pages/22-elevator.html
   p22-classes  the class diagram of the design (k.classDiagram); tap a class for its job
   p22-flows    four key flows as a sequence diagram (k.sequence + k.player): hall call,
                car call, call on the current floor, emergency stop
   p22-orders   one car, one request list: FCFS, SCAN and LOOK drawn as floor over time
   p22-sim      a live building: 10 floors, 3 cars, hall and car buttons, random traffic,
                three dispatch strategies, fire recall; seeded, so Reset replays the same run
   p22-states   the two halves of a car's state (motion and doors) as two k.stateMachines
                that check each other: move with the doors open is refused
   p22-race     two people press the same hall button on two threads (k.sequence):
                check-then-light sends two cars; putIfAbsent sends one
   p22-ext      the class diagram with "what changes?" for five extensions
   P22 below is the same model as code/22-elevator/ElevatorSystem.java and
   code-py/22-elevator/elevator_system.py: the same tick rules, schedulers and strategies,
   so the default request list gives the numbers the Java and Python files assert. */

(function () {
  if (document.getElementById('p22-style')) return;
  var st = document.createElement('style');
  st.id = 'p22-style';
  st.textContent =
    '.p22-shaft{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p22-cell{fill:transparent;cursor:pointer}' +
    '.p22-cell:hover{fill:color-mix(in srgb,var(--accent) 8%,transparent)}' +
    '.p22-floorline{stroke:var(--border);stroke-width:1}' +
    '.p22-fl{fill:var(--text-soft);font:700 14px var(--sans)}' +
    '.p22-wait{fill:var(--text);font:700 14px var(--sans)}' +
    '.p22-hb{cursor:pointer}' +
    '.p22-hb rect{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.2}' +
    '.p22-hb path{fill:var(--text-soft)}' +
    '.p22-hb.lit rect{fill:color-mix(in srgb,var(--cc) 30%,var(--bg-card));stroke:var(--cc);stroke-width:2}' +
    '.p22-hb.lit path{fill:var(--cc)}' +
    '.p22-hb.off{cursor:default;opacity:.35}' +
    '.p22-cell:focus:not(:focus-visible),.p22-hb:focus:not(:focus-visible){outline:none}' +
    '.p22-hb:focus-visible rect,.p22-cell:focus-visible{outline:none;stroke:var(--accent);stroke-width:2.5}' +
    '.p22-car{transition:transform .38s linear}' +
    '.p22-car .body{fill:color-mix(in srgb,var(--cc) 16%,var(--bg-card));stroke:var(--cc);stroke-width:2.2}' +
    '.p22-car .door{fill:color-mix(in srgb,var(--cc) 45%,var(--bg-card));transition:width .3s,x .3s}' +
    '.p22-car .lbl{fill:var(--text);font:800 14px var(--sans)}' +
    '.p22-car .arrow{fill:var(--cc)}' +
    '.p22-car.fire .body{stroke:var(--v-bad);stroke-dasharray:4 3}' +
    '.p22-dot{fill:var(--cc);stroke:var(--bg-card);stroke-width:1.5}' +
    '.p22-ax{stroke:var(--border-strong);stroke-width:1}' +
    '.p22-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p22-req{stroke:var(--text-soft);stroke-width:1.3;stroke-dasharray:2 4;opacity:.8}' +
    '.p22-req.done{opacity:.2}' +
    '.p22-tl{fill:var(--text-soft);font:600 13px var(--sans)}' +
    '.p22-path{fill:none;stroke-width:1.6;stroke-linejoin:round;opacity:.35;stroke-dasharray:5 4}' +
    '.p22-path.sel{stroke-width:3.2;opacity:1;stroke-dasharray:none}' +
    '.p22-stopdot{fill:var(--v-done);stroke:var(--bg-card);stroke-width:1.5}' +
    '.p22-cur{fill:var(--v-active);stroke:var(--bg-card);stroke-width:2}' +
    '.p22-tab{width:100%;border-collapse:collapse;font-size:.88rem;margin-top:6px}' +
    '.p22-tab th,.p22-tab td{padding:3px 6px;border-bottom:1px solid var(--border);text-align:right}' +
    '.p22-tab th:first-child,.p22-tab td:first-child{text-align:left}' +
    '.p22-tab tr.sel td{background:color-mix(in srgb,var(--accent) 12%,transparent);font-weight:700}' +
    '.p22-tab caption{caption-side:top;text-align:left;font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);padding-bottom:2px}' +
    '.p22-sw{display:inline-block;width:.8em;height:.8em;border-radius:3px;margin-right:4px;vertical-align:-.05em;background:var(--cc)}' +
    '.p22-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    '.p22-transport{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}';
  document.head.appendChild(st);
})();

/* ===================================================================
   The model (mirrors ElevatorSystem.java)
   =================================================================== */
var P22 = (function () {
  var UP = 1, DOWN = -1;
  function keysOf(m) { return Object.keys(m).map(Number); }

  /* LOOK: serve every stop ahead, turn round at the last request. scan: ride to the end floor first. */
  function Look(top, scan) { this.top = top; this.scan = !!scan; this.up = {}; this.down = {}; this.name = scan ? 'SCAN' : 'LOOK'; }
  Look.prototype.side = function (d) { return d === UP ? this.up : this.down; };
  Look.prototype.add = function (r, floor, heading, passing) {
    var s;
    if (r.dir) s = r.dir;
    else if (r.floor > floor) s = UP;
    else if (r.floor < floor) s = DOWN;
    else if (passing) s = -heading;
    else s = heading || UP;
    var m = this.side(s);
    (m[r.floor] = m[r.floor] || []).push(r);
  };
  Look.prototype.workAhead = function (f, h) {
    if (!h) return false;
    var ks = keysOf(this.up).concat(keysOf(this.down));
    return ks.some(function (k) { return h === UP ? k > f : k < f; });
  };
  Look.prototype.atEnd = function (f, h) { return h === UP ? f >= this.top : f <= 0; };
  Look.prototype.turnsHere = function (f, h) { return this.scan ? this.atEnd(f, h) : !this.workAhead(f, h); };
  Look.prototype.keepGoing = function (f, h) { return this.scan ? !this.atEnd(f, h) && this.all().length > 0 : this.workAhead(f, h); };
  Look.prototype.stopHere = function (f, h) { return (f in this.side(h)) || (this.turnsHere(f, h) && (f in this.side(-h))); };
  Look.prototype.decide = function (f, h) {
    var all = this.all();
    if (!all.length) return { a: 'rest', h: 0 };
    if (!h) {
      if (f in this.up) return { a: 'open', h: UP };
      if (f in this.down) return { a: 'open', h: DOWN };
      var first = all.reduce(function (a, b) { return a.id < b.id ? a : b; });
      return { a: 'move', h: first.floor > f ? UP : DOWN };
    }
    if (f in this.side(h)) return { a: 'open', h: h };
    if (this.keepGoing(f, h)) return { a: 'move', h: h };
    if (f in this.side(-h)) return { a: 'open', h: -h };
    return { a: 'move', h: -h };
  };
  Look.prototype.serve = function (f, h) {
    var out = this.side(h)[f] || [];
    delete this.side(h)[f];
    if (this.turnsHere(f, h)) { out = out.concat(this.side(-h)[f] || []); delete this.side(-h)[f]; }
    return out;
  };
  Look.prototype.takeHallCalls = function () {
    var out = [];
    [this.up, this.down].forEach(function (m) {
      keysOf(m).forEach(function (f) {
        m[f].forEach(function (r) { if (r.dir) out.push(r); });
        m[f] = m[f].filter(function (r) { return !r.dir; });
        if (!m[f].length) delete m[f];
      });
    });
    return out;
  };
  Look.prototype.all = function () {
    var out = [];
    [this.up, this.down].forEach(function (m) { keysOf(m).forEach(function (f) { out = out.concat(m[f]); }); });
    return out;
  };
  Look.prototype.farthest = function (h) {
    var ks = keysOf(this.up).concat(keysOf(this.down));
    if (!ks.length) return null;
    return h === UP ? Math.max.apply(null, ks) : Math.min.apply(null, ks);
  };

  /* First come, first served: go to the oldest request, ignore everything passed on the way. */
  function Fcfs() { this.queue = []; this.name = 'FCFS'; }
  Fcfs.prototype.add = function (r) { this.queue.push(r); };
  Fcfs.prototype.stopHere = function (f) { return this.queue.length > 0 && this.queue[0].floor === f; };
  Fcfs.prototype.workAhead = function (f, h) {
    if (!this.queue.length || !h) return false;
    var t = this.queue[0].floor; return h === UP ? t > f : t < f;
  };
  Fcfs.prototype.decide = function (f, h) {
    if (!this.queue.length) return { a: 'rest', h: 0 };
    var t = this.queue[0].floor;
    if (t === f) return { a: 'open', h: h || UP };
    return { a: 'move', h: t > f ? UP : DOWN };
  };
  Fcfs.prototype.serve = function (f) {
    var out = this.queue.filter(function (r) { return r.floor === f; });
    this.queue = this.queue.filter(function (r) { return r.floor !== f; });
    return out;
  };
  Fcfs.prototype.takeHallCalls = function () {
    var out = this.queue.filter(function (r) { return r.dir; });
    this.queue = this.queue.filter(function (r) { return !r.dir; });
    return out;
  };
  Fcfs.prototype.all = function () { return this.queue.slice(); };
  Fcfs.prototype.farthest = function () { return this.queue.length ? this.queue[this.queue.length - 1].floor : null; };

  /* ----- one car ----- */
  function Car(id, b, stops, floor) {
    this.id = id; this.name = 'ABC'[id] || String(id); this.b = b; this.stops = stops; this.floor = floor;
    this.heading = 0; this.motion = 'idle'; this.doors = 'closed'; this.inbox = []; this.recall = false; this.recallFloor = 0; this.travelled = 0;
    this.status = this.snapshot();
  }
  Car.prototype.moving = function () { return this.motion === 'up' || this.motion === 'down'; };
  Car.prototype.available = function () { return !this.recall && this.motion !== 'emergency' && this.motion !== 'maintenance'; };
  Car.prototype.snapshot = function () {
    return { id: this.id, floor: this.floor, heading: this.heading, motion: this.motion, pending: this.stops.all().length,
      farthest: this.heading ? this.stops.farthest(this.heading) : null, available: this.available() };
  };
  Car.prototype.tick = function () {
    var c;
    while ((c = this.inbox.shift())) this.handle(c);
    if (this.moving()) this.moveOneFloor();
    else if (this.motion === 'stopped' || this.motion === 'idle') this.atFloor();
    this.status = this.snapshot();
  };
  Car.prototype.handle = function (c) {
    if (c.type === 'assign') {
      if (!this.available()) this.b.assign(c.call);
      else this.stops.add(c.call, this.floor, this.heading, this.moving());
    } else if (c.type === 'press') {
      if (!this.recall) this.stops.add(c.call, this.floor, this.heading, this.moving());
    } else if (c.type === 'recall') {
      this.recall = c.on; this.recallFloor = 0;
      if (c.on) {
        this.stops.takeHallCalls();
        var self = this;
        this.stops.all().forEach(function (r) { self.stops.serve(r.floor, UP); self.stops.serve(r.floor, DOWN); });
      }
    }
  };
  Car.prototype.depart = function () {
    if (this.motion === 'idle') this.motion = 'stopped';
    this.motion = this.heading === UP ? 'up' : 'down';
    this.moveOneFloor();
  };
  Car.prototype.moveOneFloor = function () {
    this.floor += this.heading; this.travelled++;
    if (this.recall) {
      if (this.floor === this.recallFloor) { this.motion = 'stopped'; this.doors = 'opening'; }
      else if ((this.recallFloor > this.floor) !== (this.heading === UP)) this.motion = 'stopped';
      return;
    }
    if (this.stops.stopHere(this.floor, this.heading)) { this.motion = 'stopped'; this.doors = 'opening'; this.b.emit({ type: 'arrive', car: this }); }
    else if (!this.stops.workAhead(this.floor, this.heading)) this.motion = 'stopped';
  };
  Car.prototype.atFloor = function () {
    if (this.doors === 'opening') { this.doors = 'open'; if (!this.recall) this.serve(); }
    else if (this.doors === 'open') { if (!(this.recall && this.floor === this.recallFloor)) this.doors = 'closing'; }
    else if (this.doors === 'closing') { this.doors = 'closed'; this.decide(); }
    else this.decide();
  };
  Car.prototype.decide = function () {
    if (this.recall) {
      if (this.floor === this.recallFloor) { if (this.motion === 'idle') this.motion = 'stopped'; this.doors = 'opening'; return; }
      this.heading = this.recallFloor > this.floor ? UP : DOWN;
      this.depart();
      return;
    }
    var d = this.stops.decide(this.floor, this.heading);
    this.heading = d.h;
    if (d.a === 'open') { if (this.motion === 'idle') this.motion = 'stopped'; this.doors = 'opening'; }
    else if (d.a === 'move') this.depart();
    else if (this.motion !== 'idle') this.motion = 'idle';
  };
  Car.prototype.serve = function () {
    var b = this.b, self = this, done = this.stops.serve(this.floor, this.heading || UP);
    done.forEach(function (r) {
      b.served(self, r);
      r.riders.forEach(function (p) {
        if (r.dir) {
          p.boardedAt = b.now; b.waits.push(p.boardedAt - p.appearedAt);
          self.stops.add({ id: ++b.ids, floor: p.to, dir: 0, at: b.now, riders: [p] }, self.floor, self.heading, false);
        } else {
          p.arrivedAt = b.now; b.rides.push(p.arrivedAt - p.boardedAt); b.delivered++;
        }
      });
    });
    if (done.length) b.emit({ type: 'serve', car: this, reqs: done });
  };
  Car.prototype.aboard = function () {
    return this.stops.all().reduce(function (n, r) { return n + (r.dir ? 0 : r.riders.length); }, 0);
  };

  /* ----- choosing a car ----- */
  var STRATEGIES = {
    nearest: { name: 'Nearest car', cost: function (c, call) { return Math.abs(c.floor - call.floor); } },
    same: { name: 'Same direction', cost: function (c, call) {
      var f = call.floor, cur = c.floor, h = c.heading, dist, mov = c.motion === 'up' || c.motion === 'down';
      if (!h) dist = Math.abs(f - cur);
      else if (h === call.dir && ((h === UP ? f > cur : f < cur) || (f === cur && !mov))) dist = Math.abs(f - cur);
      else {
        var far = c.farthest == null ? cur : c.farthest;
        var turn = h === UP ? Math.max(far, f, cur) : Math.min(far, f, cur);
        dist = Math.abs(turn - cur) + Math.abs(turn - f);
      }
      return dist + 2 * c.pending;
    } },
    rr: { name: 'Round robin' }
  };

  /* ----- the building: clock, cars, dispatcher ----- */
  function Building(o) {
    this.floors = o.floors || 10; this.strategy = o.strategy || 'same'; this.now = 0; this.ids = 0; this.rr = 0;
    this.lit = {}; this.waiting = []; this.fire = false; this.waits = []; this.rides = []; this.delivered = 0; this.servedCount = {};
    this.listeners = [];
    var self = this;
    this.cars = (o.start || [0, 0, 0]).map(function (f, i) { return new Car(i, self, o.order ? o.order() : new Look(self.floors - 1, false), f); });
  }
  Building.prototype.emit = function (e) { this.listeners.forEach(function (fn) { fn(e); }); };
  Building.prototype.choose = function (call) {
    var cars = this.cars.map(function (c) { return c.status; }), best = -1, bc = Infinity, costs = {};
    if (this.strategy === 'rr') {
      for (var i = 0; i < cars.length; i++) { var c0 = cars[this.rr++ % cars.length]; if (c0.available) return { id: c0.id, costs: costs }; }
      return { id: -1, costs: costs };
    }
    var cost = STRATEGIES[this.strategy].cost;
    cars.forEach(function (c) { if (!c.available) return; var x = cost(c, call); costs[c.id] = x; if (x < bc) { bc = x; best = c.id; } });
    return { id: best, costs: costs };
  };
  Building.prototype.assign = function (call) {
    if (this.fire) return;
    var ch = this.choose(call);
    if (ch.id < 0) { this.waiting.push(call); return; }
    call.car = ch.id;
    this.cars[ch.id].inbox.push({ type: 'assign', call: call });
    this.emit({ type: 'assign', call: call, car: this.cars[ch.id], costs: ch.costs });
  };
  /* A hall button: returns the request it joined, or null if refused. */
  Building.prototype.hallCall = function (floor, dir, rider) {
    if (this.fire || floor < 0 || floor >= this.floors || (dir === UP && floor === this.floors - 1) || (dir === DOWN && floor === 0)) return null;
    var key = floor + ':' + dir, old = this.lit[key];
    if (old) { if (rider) old.riders.push(rider); this.emit({ type: 'join', call: old }); return old; }
    var call = { id: ++this.ids, floor: floor, dir: dir, at: this.now, riders: rider ? [rider] : [] };
    this.lit[key] = call;
    this.assign(call);
    return call;
  };
  Building.prototype.press = function (car, floor) {
    var call = { id: ++this.ids, floor: floor, dir: 0, at: this.now, riders: [] };
    this.cars[car].inbox.push({ type: 'press', call: call });
    return call;
  };
  Building.prototype.spawn = function (r) { return this.hallCall(r.from, r.to > r.from ? UP : DOWN, r); };
  Building.prototype.served = function (car, r) {
    this.servedCount[r.id] = (this.servedCount[r.id] || 0) + 1;
    if (r.dir) { var key = r.floor + ':' + r.dir; if (this.lit[key] === r) delete this.lit[key]; }
  };
  Building.prototype.tick = function () {
    this.now++;
    var again = this.waiting; this.waiting = [];
    again.forEach(this.assign, this);
    this.cars.forEach(function (c) { c.tick(); });
  };
  Building.prototype.fireRecall = function (on) {
    this.fire = on;
    if (on) { this.lit = {}; this.waiting = []; }
    this.cars.forEach(function (c) { c.inbox.push({ type: 'recall', on: on }); });
  };
  Building.prototype.idle = function () {
    return !this.waiting.length && this.cars.every(function (c) { return !c.inbox.length && !c.stops.all().length && c.doors === 'closed'; });
  };
  Building.prototype.travelled = function () { return this.cars.reduce(function (s, c) { return s + c.travelled; }, 0); };

  /* ----- random traffic ----- */
  function traffic(mode, rnd, b) {
    if (mode === 'off') return null;
    var p = mode === 'up' ? 0.3 : 0.25;
    if (rnd() >= p) return null;
    var from, to;
    if (mode === 'up' && rnd() < 0.8) { from = 0; to = 1 + Math.floor(rnd() * (b.floors - 1)); }
    else {
      from = rnd() < 0.4 ? 0 : 1 + Math.floor(rnd() * (b.floors - 1));
      do { to = Math.floor(rnd() * b.floors); } while (to === from);
    }
    return { from: from, to: to, appearedAt: b.now, boardedAt: -1, arrivedAt: -1 };
  }

  /* ----- one car, every request known at tick 0 ----- */
  function singleCar(kind, start, list) {
    var order = kind === 'FCFS' ? new Fcfs() : new Look(9, kind === 'SCAN');
    var b = new Building({ floors: 10, start: [start], order: function () { return order; } });
    var car = b.cars[0], ids = [], ticks = [{ t: 0, floor: start, served: [], motion: 'idle', doors: 'closed' }], waits = [], last = 0;
    list.forEach(function (f) { ids.push(b.press(0, f).id); });
    var guard = 0;
    while (Object.keys(b.servedCount).length < ids.length && guard++ < 400) {
      var before = {}; Object.keys(b.servedCount).forEach(function (x) { before[x] = 1; });
      b.tick();
      var now = [];
      ids.forEach(function (id, i) { if (b.servedCount[id] && !before[id]) { now.push(list[i]); waits.push(b.now); last = b.now; } });
      ticks.push({ t: b.now, floor: car.floor, served: now, motion: car.motion, doors: car.doors, pending: order.all().map(function (r) { return r.floor; }) });
    }
    return { kind: kind, floors: car.travelled, avgWait: waits.reduce(function (a, x) { return a + x; }, 0) / Math.max(1, waits.length), last: last, ticks: ticks, waits: waits };
  }

  /* ----- a whole run, for the fair comparison table ----- */
  function simulate(strategy, mode, seed, ticks) {
    var b = new Building({ floors: 10, strategy: strategy, start: [0, 4, 8] }), rnd = mkRng(seed);
    for (var t = 0; t < ticks; t++) { var r = traffic(mode, rnd, b); if (r) b.spawn(r); b.tick(); }
    for (var u = 0; u < 400 && !b.idle(); u++) b.tick();
    return b;
  }
  function mkRng(seed) {
    var t = (seed || 1) >>> 0;
    return function () { t += 0x6D2B79F5; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function avg(xs) { return xs.length ? xs.reduce(function (a, x) { return a + x; }, 0) / xs.length : 0; }

  return { UP: UP, DOWN: DOWN, Look: Look, Fcfs: Fcfs, Car: Car, Building: Building, STRATEGIES: STRATEGIES,
    traffic: traffic, singleCar: singleCar, simulate: simulate, rng: mkRng, avg: avg };
})();

function p22Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
var P22_CAR = ['var(--v-active)', 'var(--v-compare)', 'var(--v-done)'];
function p22Arrow(d) { return d === 1 ? '▲' : d === -1 ? '▼' : ''; }

/* ===================================================================
   Class diagrams
   =================================================================== */
function p22CoreClasses() {
  return [
    { id: 'Hall', name: 'HallPanel', fields: ['- floor'], methods: ['+ press(dir)'], x: 72, y: 45 },
    { id: 'Bld', name: 'Building', fields: ['- cars, panels', '- clock'], methods: ['+ tick()', '+ fireRecall(on)'], x: 226, y: 45 },
    { id: 'Lis', name: 'CarListener', kind: 'interface', methods: ['+ onFloor(car, f)'], x: 376, y: 45 },
    { id: 'Disp', name: 'Dispatcher', fields: ['- lit buttons'], methods: ['+ hallCall(f, d)'], x: 72, y: 190 },
    { id: 'Car', name: 'ElevatorCar', fields: ['- floor, heading', '- motion, doors', '- inbox: queue'], methods: ['+ tick()'], x: 230, y: 190 },
    { id: 'Door', name: 'Door', fields: ['- state'], methods: ['+ open()'], x: 386, y: 190 },
    { id: 'Strat', name: 'DispatchStrategy', kind: 'interface', methods: ['+ choose(call)'], x: 72, y: 330 },
    { id: 'Sch', name: 'CarScheduler', kind: 'interface', methods: ['+ add(request)', '+ decide(f)'], x: 285, y: 430 },
    { id: 'Req', name: 'Request', kind: 'interface', fields: ['- id, floor'], x: 386, y: 330 }
  ];
}
function p22CoreRelations() {
  return [
    { from: 'Bld', to: 'Hall', type: 'composition', toMult: '*' },
    { from: 'Bld', to: 'Car', type: 'composition', toMult: '*' },
    { from: 'Bld', to: 'Disp', type: 'composition' },
    { from: 'Hall', to: 'Disp', type: 'dependency' },
    { from: 'Disp', to: 'Car', type: 'association', directed: true },
    { from: 'Disp', to: 'Strat', type: 'association', directed: true },
    { from: 'Car', to: 'Door', type: 'composition' },
    { from: 'Car', to: 'Sch', type: 'composition' },
    { from: 'Car', to: 'Lis', type: 'association', directed: true, toMult: '*' },
    { from: 'Sch', to: 'Req', type: 'association', directed: true, toMult: '*' }
  ];
}

DSA.viz('p22-classes', function (body, k) {
  var classes = p22CoreClasses().concat([
    { id: 'Near', name: 'NearestCar', x: 52, y: 470 },
    { id: 'Same', name: 'SameDirection', x: 120, y: 540 },
    { id: 'Hc', name: 'HallCall', fields: ['- dir'], x: 340, y: 470 },
    { id: 'Cc', name: 'CarCall', x: 396, y: 540 }
  ]);
  var rels = p22CoreRelations().concat([
    { from: 'Near', to: 'Strat', type: 'implements' },
    { from: 'Same', to: 'Strat', type: 'implements' },
    { from: 'Hc', to: 'Req', type: 'implements' },
    { from: 'Cc', to: 'Req', type: 'implements' }
  ]);
  var cd = k.classDiagram({ label: 'elevator classes', classes: classes, relations: rels, maxBox: 200 });
  var ROLE = {
    Bld: ['Building', 'The root object. It owns the cars, a hall panel per floor and the dispatcher, and keeps the clock: each <code>tick()</code> moves every car one step. Fire recall starts here, because it is a building-wide mode.', ['Car', 'Hall', 'Disp']],
    Hall: ['HallPanel', 'The ▲ and ▼ buttons on one floor. It knows nothing about cars: a press becomes <code>dispatcher.hallCall(floor, dir)</code>, and the button stays lit until a car opens its doors there going that way.', ['Disp']],
    Disp: ['Dispatcher', 'Answers one question: <b>which car</b> takes this hall call? It keeps the lit buttons (one request per button, so two presses of 7▲ are one request), asks its strategy, and sends the call to that car\'s inbox. It never moves a car.', ['Strat', 'Car', 'Hall']],
    Strat: ['DispatchStrategy', 'A <b>strategy</b>: given the call and a snapshot of every car, return the car to send. Nearest car and same direction are two versions; round robin is a third. Swapping one does not touch the dispatcher or the cars.', ['Near', 'Same', 'Disp']],
    Near: ['NearestCar', 'Cost = floors between the car and the call. Short and wrong in a common case: it can pick a car that is moving away.', ['Strat']],
    Same: ['SameDirection', 'Cost = an estimate of arrival time: floors to travel along the car\'s planned route (cheap if it is already heading there the same way) plus two ticks for each stop it has planned.', ['Strat']],
    Car: ['ElevatorCar', 'One car: its floor, its heading, its <b>motion</b> state (idle, moving up or down, stopped, emergency, maintenance), its <b>doors</b>, a scheduler and an <b>inbox</b>. Only the car\'s own thread changes these; other threads send it commands through the inbox.', ['Door', 'Sch', 'Lis', 'Disp']],
    Door: ['Door', 'Closed, opening, open, closing. Its rules sit next to the car\'s: the doors open only when the car is stopped, and the car moves only when the doors are closed.', ['Car']],
    Sch: ['CarScheduler', 'The order of stops inside one car. The LOOK version keeps two sorted maps: stops to make going up and stops to make going down. SCAN and first come, first served are other versions.', ['Car', 'Req']],
    Req: ['Request', 'A stop someone asked for. Sealed: a <b>HallCall</b> has a floor and a direction (pressed in the hall); a <b>CarCall</b> has only a floor (pressed inside the car). It travels as a command object from the button to a car.', ['Hc', 'Cc', 'Sch']],
    Hc: ['HallCall', 'Floor and direction: "someone on 6 wants to go down". It is served only by a car going that way, or by a car turning round there.', ['Req']],
    Cc: ['CarCall', 'Only a floor: "stop at 1". The car files it under up or down by comparing it with its own floor.', ['Req']],
    Lis: ['CarListener', 'The <b>observer</b> interface: the floor display inside the car, the hall lanterns and a telemetry logger register here and are told when the car reaches a floor or its doors change.', ['Car']]
  };
  var note = p22Note(k);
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
  note.say('Thirteen classes in three columns. Left: <b>who chooses</b> (HallPanel, Dispatcher, DispatchStrategy). Middle: <b>who moves</b> (Building, ElevatorCar, CarScheduler). Right: what a car tells and holds (CarListener, Door, Request). Filled diamonds are parts owned by their whole; dashed arrows with hollow triangles are "implements". Tap a class.');
});

DSA.viz('p22-ext', function (body, k) {
  // the extensions need a free lane under the Dispatcher, so the strategy box sits further right here
  var classes = p22CoreClasses().map(function (c) { var at = { Strat: { x: 166, y: 340 } }[c.id]; return at ? Object.assign({}, c, at) : c; }).concat([
    { id: 'Fire', name: 'FireService', fields: ['- alarm'], methods: ['+ recall()'], x: 226, y: -85 },
    { id: 'Key', name: 'Keypad', methods: ['+ enter(to): car'], x: 72, y: 45 },
    { id: 'Mode', name: 'CarMode', kind: 'enum', fields: ['NORMAL, SERVICE, VIP'], x: 72, y: -85 },
    { id: 'Park', name: 'ParkingPolicy', kind: 'interface', methods: ['+ parkAt(cars)'], x: 72, y: 460 },
    { id: 'Load', name: 'LoadSensor', methods: ['+ kg()'], x: 420, y: 480 }
  ]);
  var rels = p22CoreRelations().concat([
    { from: 'Fire', to: 'Bld', type: 'association', directed: true },
    { from: 'Key', to: 'Disp', type: 'dependency' },
    { from: 'Car', to: 'Mode', type: 'association', directed: true },
    { from: 'Disp', to: 'Park', type: 'dependency' },
    { from: 'Car', to: 'Load', type: 'composition' }
  ]);
  var cd = k.classDiagram({ label: 'elevator classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CORE = ['Hall', 'Bld', 'Lis', 'Disp', 'Car', 'Door', 'Strat', 'Sch', 'Req'], EXT = ['Fire', 'Key', 'Mode', 'Park', 'Load'];
  var CASES = {
    now: { changed: [], added: [], say: 'Today\'s design, with the strategy and request subclasses folded into their interfaces. Pick an extension: new classes appear in green, classes whose code changes turn purple, untouched ones fade. Fewer purple boxes means a cheaper feature.' },
    dest: { changed: ['Disp', 'Strat', 'Req'], added: ['Key'], gone: ['Hall'], say: '<b>Destination dispatch.</b> The ▲▼ panel is replaced by a destination <b>Keypad</b>: the rider types the floor before boarding and is told which car to take. The dispatcher now sees (from, to) pairs, so a <b>Request</b> gains a destination and the <b>strategy</b> can group riders going to nearby floors into one car. Untouched: ElevatorCar, CarScheduler and Door, because a car still receives "stop at these floors".' },
    mode: { changed: ['Car', 'Disp'], added: ['Mode'], say: '<b>Service or VIP mode.</b> New: a <b>CarMode</b> enum. Changed: <b>ElevatorCar</b> (in SERVICE it ignores hall calls and runs only from its own panel; in VIP it serves one car call non-stop) and <b>Dispatcher</b>, which skips cars that are not NORMAL. Untouched: the strategies, because they already skip unavailable cars.' },
    park: { changed: ['Disp'], added: ['Park'], say: '<b>Energy-saving parking.</b> New: a <b>ParkingPolicy</b> strategy that says where idle cars should wait: the lobby before 9 a.m., spread over the building at midday, or stay put to save energy. Changed: only the <b>Dispatcher</b>, which asks the policy when a car goes idle and sends it a plain stop. The cars see one more request.' },
    load: { changed: ['Car', 'Door', 'Strat'], added: ['Load'], say: '<b>Weight sensor.</b> New: a <b>LoadSensor</b> in each car. Changed: <b>ElevatorCar</b> (when nearly full it passes hall calls without stopping, and hands them back), <b>Door</b> (it refuses to close when overloaded) and the <b>strategy</b>, whose cost now avoids full cars. Untouched: Building, CarScheduler, Request.' },
    fire: { changed: ['Bld', 'Disp', 'Car'], added: ['Fire'], say: '<b>Fire mode.</b> New: a <b>FireService</b> that listens to the alarm (an observer). Changed: <b>Building</b> (recall every car), <b>Dispatcher</b> (refuse hall calls) and <b>ElevatorCar</b> (cancel its stops, go to the lobby without stopping, hold the doors open). This page\'s code already has this one.' }
  };
  var note = p22Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    (c.gone || []).forEach(function (id) { m[id] = 'gone'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['dest', 'Destination dispatch'], ['mode', 'Service / VIP'], ['park', 'Parking'], ['load', 'Weight sensor'], ['fire', 'Fire mode']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ===================================================================
   Key flows
   =================================================================== */
DSA.viz('p22-flows', function (body, k) {
  var ACTORS = [
    { id: 'p', name: 'Person' },
    { id: 'd', name: 'Dispatcher', short: 'Disp.' },
    { id: 's', name: 'Strategy', short: 'Rule' },
    { id: 'c', name: 'Car B' },
    { id: 'v', name: 'Display' }
  ];
  var FLOWS = {
    hall: [
      { from: 'p', to: 'd', text: 'hallCall(6, ▼)', note: 'A person on floor 6 presses ▼. The hall panel turns the press into a call on the <b>dispatcher</b>. Car A stands at 0, car B at 4 and car C at 9, all idle.' },
      { from: 'd', to: 'd', text: 'lit.putIfAbsent', kind: 'self', note: 'The dispatcher lights the button and creates request #1, in one atomic step. If 6▼ were already lit, this press would join the existing request and stop here.' },
      { from: 'd', to: 's', text: 'choose(#1)', note: 'It hands the call and a <b>snapshot</b> of every car (floor, heading, planned stops) to the strategy. The snapshot may be a tick old; the design accepts that.' },
      { from: 's', to: 'd', text: 'car B, cost 2', kind: 'return', note: 'Same-direction strategy: A is 6 floors away, B is 2, C is 3. All idle, so cost = distance. B wins.' },
      { from: 'd', to: 'c', text: 'send(Assign #1)', kind: 'async', note: 'The dispatcher puts an <b>Assign</b> command in car B\'s inbox and returns at once. It never touches B\'s stop lists itself.' },
      { from: 'c', to: 'c', text: 'down stops += 6', kind: 'self', note: 'On its next tick, B reads its inbox. A hall call is filed by its direction: 6▼ goes into the <b>down</b> map, to be served going down or when the car turns round at 6.' },
      { from: 'c', to: 'v', text: 'onFloor(5, ▲)', kind: 'async', note: 'B is idle, so it heads for its oldest request: Stopped, then Moving up. It reaches 5 and tells its listeners, the floor display and the hall lanterns (observers).' },
      { from: 'c', to: 'c', text: 'arrive 6: stop', kind: 'self', note: 'At 6, nothing is planned above, so B turns round here and the down caller can board: motion Stopped, doors Opening. Tick 2.' },
      { from: 'c', to: 'p', text: 'doors open', kind: 'return', note: 'Tick 3: doors Open. The request is served; the person waited 3 ticks (two floors and the doors).' },
      { from: 'c', to: 'd', text: 'served(#1)', kind: 'async', note: 'The car tells the dispatcher, which removes 6▼ from the lit buttons. The light goes out.' }
    ],
    car: [
      { from: 'p', to: 'c', text: 'press(1)', kind: 'async', note: 'The person is inside car B at floor 6, doors open, and presses 1. The panel puts a <b>Press</b> command in B\'s inbox.' },
      { from: 'c', to: 'c', text: 'down stops += 1', kind: 'self', note: 'A car call has no direction. B compares it with its own floor: 1 is below 6, so it goes in the <b>down</b> map. The dispatcher is not involved: only this car can take this person.' },
      { from: 'c', to: 'c', text: 'doors closing', kind: 'self', note: 'Next tick the doors start closing. The motion stays Stopped; the car may not move until the doors report Closed.' },
      { from: 'c', to: 'c', text: 'decide: go down', kind: 'self', note: 'Doors Closed. The scheduler sees nothing at 6 and work below, so the decision is MOVE, heading down: motion Moving down.' },
      { from: 'c', to: 'v', text: 'onFloor(5, ▼)', kind: 'async', note: 'Each floor it passes, the displays update. Floors 5, 4, 3 and 2 have no stop in the down map, so it does not stop.' },
      { from: 'c', to: 'c', text: 'arrive 1: stop', kind: 'self', note: 'Floor 1 is in the down map: Stopped, doors Opening.' },
      { from: 'c', to: 'p', text: 'doors open at 1', kind: 'return', note: 'Doors Open: the person gets out. The down map is empty, so after the doors close the car becomes Idle.' }
    ],
    here: [
      { from: 'p', to: 'd', text: 'hallCall(4, ▲)', note: 'Edge case: a person presses ▲ on floor 4, where car B stands idle with its doors shut.' },
      { from: 'd', to: 's', text: 'choose(#2)', note: 'The strategy computes costs as usual.' },
      { from: 's', to: 'd', text: 'car B, cost 0', kind: 'return', note: 'B is on the same floor and idle: cost 0.' },
      { from: 'd', to: 'c', text: 'send(Assign #2)', kind: 'async', note: 'The call goes to B\'s inbox like any other.' },
      { from: 'c', to: 'c', text: 'up stops += 4', kind: 'self', note: 'B files 4▲ in its up map. Its own floor is 4.' },
      { from: 'c', to: 'c', text: 'decide: open here', kind: 'self', note: 'The scheduler checks "is there a stop at my floor?" <b>before</b> "is there work above or below?". There is, so the answer is OPEN, not MOVE: Idle wakes into Stopped and the doors open. No floor travelled.' },
      { from: 'c', to: 'p', text: 'doors open', kind: 'return', note: 'If the scheduler skipped this check, the car would leave and come back, or never open at all. This case is in the tests.' }
    ],
    estop: [
      { from: 'p', to: 'c', text: 'emergencyStop()', kind: 'async', note: 'Car B is moving up to 9 with a passenger and also holds hall call 7▲. Someone presses the emergency stop.' },
      { from: 'c', to: 'c', text: 'Moving up → Emergency', kind: 'self', note: 'The motion table allows Moving up → Emergency. The car halts where it is and refuses to move or open until a reset.' },
      { from: 'c', to: 'd', text: 'reassign(7▲)', kind: 'async', note: 'B hands its hall calls back: the person on 7 should not wait for a stuck car. Its car call (9) stays, because the passenger is inside B.' },
      { from: 'd', to: 's', text: 'choose(7▲)', note: 'The dispatcher asks the strategy again. B is marked unavailable in its snapshot, so it cannot be picked.' },
      { from: 's', to: 'd', text: 'car C', kind: 'return', note: 'Car C is chosen. (Car C is not drawn here; it receives the call the same way B did in the first flow.)' },
      { from: 'd', to: 'v', text: 'onFloor: B stopped', kind: 'async', note: 'The displays and the building\'s monitoring are told, so an operator can see which car is stuck.' },
      { from: 'p', to: 'c', text: 'resetEmergency()', kind: 'async', note: 'After an engineer resets it, Emergency → Stopped. The car decides again from its stop lists and carries its passenger to 9.' }
    ]
  };
  var INTRO = {
    hall: 'Hall call: someone on 6 presses ▼. Who picks the car, and how does the car learn about it?',
    car: 'Car call: the same person, now inside car B, presses 1.',
    here: 'Edge case: the call is on the floor where an idle car already stands.',
    estop: 'Emergency stop while the car holds a hall call and a passenger.'
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['hall', 'Hall call'], ['car', 'Car call'], ['here', 'Call on this floor'], ['estop', 'Emergency stop']], 'hall', function (v) { load(v); }, {
    name: 'Hall call / Car call / Call on this floor / Emergency stop',
    help: 'Picks which flow the diagram plays. Compare who is involved: a hall call goes through the dispatcher and its strategy; a car call goes straight to one car, because only that car can serve it.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1800, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    seq = k.sequence({ label: 'elevator flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('hall');
});

/* ===================================================================
   One car: FCFS, SCAN and LOOK on the same request list
   =================================================================== */
DSA.viz('p22-orders', function (body, k) {
  var KINDS = ['FCFS', 'SCAN', 'LOOK'], COL = { FCFS: 'var(--v-bad)', SCAN: 'var(--v-compare)', LOOK: 'var(--v-active)' };
  var sel = 'LOOK', start = 4, list = [6, 1, 5, 2, 0, 3], runs = {};
  var W = 440, X0 = 34, X1 = 430, Y0 = 12, ROWH = 19;
  function yf(f) { return Y0 + (9 - f) * ROWH; }
  var svg = k.s('svg', { viewBox: '0 0 440 218', role: 'img', 'aria-label': 'floor of the car over time for three stop orders' });
  var tab = k.h('table', { class: 'p22-tab' });
  var vars = k.vars();
  var input = k.input({ label: 'Requests (floors 0 to 9)', value: list.join(' '), width: 170, on: function (v, inp) {
    var xs = k.ints(v, { min: 0, max: 9, minLen: 1, maxLen: 8 });
    input.bad(!xs); if (!xs) return;
    list = xs; rebuild();
  }, help: 'The floors people asked for, oldest first, all pressed at tick 0. Up to 8 floors, 0 to 9. Try a list that jumps up and down: FCFS zig-zags through it, LOOK sweeps.' });
  var slider = k.slider({ label: 'Car starts at', min: 0, max: 9, value: start, width: 130, fmt: function (x) { return 'floor ' + x; }, on: function (x) { start = x; rebuild(); },
    help: 'The floor the car stands on at tick 0. All three orders start by heading toward the oldest request; move the start to the bottom and SCAN and LOOK draw the same line.' });
  var seg = k.seg(KINDS.map(function (x) { return [x, x]; }), sel, function (v) { sel = v; frames(); }, {
    name: 'FCFS / SCAN / LOOK',
    help: 'Picks which stop order the player follows tick by tick. The other two stay on the chart as faint dashed lines, so you can see where they spend extra floors.'
  });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(input, slider));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(tab);
  var player = k.player({ frames: [], interval: 520, draw: draw });
  function rebuild() { KINDS.forEach(function (x) { runs[x] = P22.singleCar(x, start, list); }); frames(); }
  function frames() {
    var r = runs[sel], fr = r.ticks.map(function (t, i) { return { i: i }; });
    player.set(fr);
    tab.innerHTML = '<caption>Same list, three orders (in ticks)</caption><tr><th>Order</th><th>Floors</th><th>Avg wait</th><th>Done at</th></tr>' +
      KINDS.map(function (x) { var q = runs[x]; return '<tr' + (x === sel ? ' class="sel"' : '') + '><td><span class="p22-sw" style="--cc:' + COL[x] + '"></span>' + x + '</td><td>' + q.floors + '</td><td>' + q.avgWait.toFixed(1) + '</td><td>' + q.last + '</td></tr>'; }).join('');
  }
  function maxT() { return Math.max.apply(null, KINDS.map(function (x) { return runs[x].ticks.length - 1; })); }
  function draw(f, i, all, say) {
    var r = runs[sel], T = Math.max(10, maxT()), sx = (X1 - X0) / T;
    function xt(t) { return X0 + t * sx; }
    svg.textContent = '';
    var g = k.s('g');
    for (var fl = 0; fl <= 9; fl++) {
      g.appendChild(k.s('line', { class: 'p22-grid', x1: X0, x2: X1, y1: yf(fl), y2: yf(fl) }));
      var tl = k.s('text', { class: 'p22-tl', x: X0 - 8, y: yf(fl) + 4.5, 'text-anchor': 'end' }); tl.textContent = fl; g.appendChild(tl);
    }
    var step = T > 40 ? 20 : 10;
    for (var t = 0; t <= T; t += step) {
      var tx = k.s('text', { class: 'p22-tl', x: xt(t), y: yf(0) + 22, 'text-anchor': 'middle' }); tx.textContent = t === 0 ? 'tick 0' : t; g.appendChild(tx);
    }
    g.appendChild(k.s('line', { class: 'p22-ax', x1: X0, x2: X0, y1: yf(9) - 4, y2: yf(0) + 4 }));
    svg.appendChild(g);
    var cur = r.ticks[i], done = {};
    r.ticks.slice(0, i + 1).forEach(function (q) { q.served.forEach(function (x) { done[x] = 1; }); });
    list.forEach(function (fl2) { svg.appendChild(k.s('line', { class: 'p22-req' + (done[fl2] ? ' done' : ''), x1: X0, x2: X1, y1: yf(fl2), y2: yf(fl2) })); });
    KINDS.forEach(function (x) {
      if (x === sel) return;
      svg.appendChild(k.s('polyline', { class: 'p22-path', style: 'stroke:' + COL[x], points: runs[x].ticks.map(function (q) { return xt(q.t) + ',' + yf(q.floor); }).join(' ') }));
    });
    svg.appendChild(k.s('polyline', { class: 'p22-path sel', style: 'stroke:' + COL[sel], points: r.ticks.slice(0, i + 1).map(function (q) { return xt(q.t) + ',' + yf(q.floor); }).join(' ') }));
    r.ticks.slice(0, i + 1).forEach(function (q) { if (q.served.length) svg.appendChild(k.s('circle', { class: 'p22-stopdot', cx: xt(q.t), cy: yf(q.floor), r: 5 })); });
    svg.appendChild(k.s('circle', { class: 'p22-cur', cx: xt(cur.t), cy: yf(cur.floor), r: 6.5 }));
    var served = 0; r.ticks.slice(0, i + 1).forEach(function (q) { served += q.served.length; });
    var travelled = 0; for (var j = 1; j <= i; j++) travelled += Math.abs(r.ticks[j].floor - r.ticks[j - 1].floor);
    vars.set({ tick: cur.t, floor: cur.floor, 'floors so far': travelled, served: served + ' of ' + list.length });
    say(caption(r, i));
  }
  function caption(r, i) {
    var q = r.ticks[i], prev = r.ticks[i - 1];
    if (i === 0) return '<b>' + sel + '</b>, car at floor ' + start + ', requests ' + list.join(', ') + ' (oldest first). ' +
      (sel === 'FCFS' ? 'First come, first served visits them in exactly that order.' : sel === 'SCAN' ? 'SCAN sweeps toward the oldest request and rides to the last floor before turning.' : 'LOOK sweeps toward the oldest request and turns round at the last request in that direction.');
    if (q.served.length) {
      var w = q.t;
      return 'Tick ' + q.t + ': doors open at <b>' + q.floor + '</b>. Served ' + q.served.length + ' request' + (q.served.length > 1 ? 's' : '') + ' after waiting ' + w + ' ticks.' +
        (i === r.ticks.length - 1 ? ' That was the last one: ' + r.floors + ' floors travelled, average wait ' + r.avgWait.toFixed(1) + ' ticks.' : '');
    }
    if (prev && q.floor !== prev.floor) {
      var pend = q.pending || [], passing = pend.indexOf(q.floor) >= 0;
      if (sel === 'FCFS' && passing) return 'Tick ' + q.t + ': passes floor <b>' + q.floor + '</b> without stopping, although someone asked for it. FCFS only heads for the oldest request, so this person waits for a later trip.';
      if (sel === 'SCAN' && pend.every(function (x) { return (q.floor > prev.floor) ? x < q.floor : x > q.floor; }) && pend.length)
        return 'Tick ' + q.t + ': floor ' + q.floor + '. Nobody wants anything further this way, but SCAN rides on to the end floor before it turns.';
      return 'Tick ' + q.t + ': moving ' + (q.floor > prev.floor ? 'up' : 'down') + ', at floor ' + q.floor + '.';
    }
    if (q.doors === 'open' || q.doors === 'closing' || q.doors === 'closed') return 'Tick ' + q.t + ': doors ' + q.doors + ' at ' + q.floor + '. A stop costs the car three ticks even if it is quick.';
    return 'Tick ' + q.t + ': floor ' + q.floor + '.';
  }
  rebuild();
});

/* ===================================================================
   The live building
   =================================================================== */
DSA.viz('p22-sim', function (body, k) {
  var FLOORS = 10, ROW = 33, TOP = 6, SHAFT0 = 118, SW = 104, SEED = 7, TICK_MS = 450;
  var strategy = 'same', mode = 'mixed', b, rnd, tapRnd, running = true, acc = 0, msg = '', msgAge = 99;
  var H = TOP + FLOORS * ROW + 6;
  var svg = k.s('svg', { viewBox: '0 0 440 ' + H, role: 'img', 'aria-label': 'a building with ten floors and three elevator cars' });
  function yRow(f) { return TOP + (FLOORS - 1 - f) * ROW; }
  /* static parts */
  var gStatic = k.s('g'), gHall = k.s('g'), gDots = k.s('g'), gCars = k.s('g');
  for (var f = 0; f < FLOORS; f++) {
    var y = yRow(f);
    gStatic.appendChild(k.s('line', { class: 'p22-floorline', x1: 0, x2: 440, y1: y + ROW, y2: y + ROW }));
    var t = k.s('text', { class: 'p22-fl', x: 12, y: y + ROW / 2 + 5, 'text-anchor': 'middle' }); t.textContent = f; gStatic.appendChild(t);
  }
  for (var c = 0; c < 3; c++) gStatic.appendChild(k.s('rect', { class: 'p22-shaft', x: SHAFT0 + c * SW + 3, y: TOP, width: SW - 6, height: FLOORS * ROW, rx: 4 }));
  /* hall buttons */
  var hb = {};
  function hallButton(fl, dir) {
    var y0 = yRow(fl) + 5, x0 = dir === 1 ? 26 : 56, w = 26, h = ROW - 10;
    var g = k.s('g', { class: 'p22-hb', tabindex: 0, role: 'button', 'aria-label': 'floor ' + fl + ' ' + (dir === 1 ? 'up' : 'down') + ' button' });
    g.appendChild(k.s('rect', { x: x0, y: y0, width: w, height: h, rx: 6 }));
    var cx = x0 + w / 2, cy = y0 + h / 2;
    g.appendChild(k.s('path', { d: dir === 1 ? 'M' + (cx - 6) + ',' + (cy + 4) + 'L' + cx + ',' + (cy - 5) + 'L' + (cx + 6) + ',' + (cy + 4) + 'Z' : 'M' + (cx - 6) + ',' + (cy - 4) + 'L' + cx + ',' + (cy + 5) + 'L' + (cx + 6) + ',' + (cy - 4) + 'Z' }));
    function press() { hallTap(fl, dir); }
    g.addEventListener('click', press);
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); } });
    hb[fl + ':' + dir] = g; gHall.appendChild(g);
  }
  var waitTxt = [];
  for (var f2 = 0; f2 < FLOORS; f2++) {
    if (f2 < FLOORS - 1) hallButton(f2, 1);
    if (f2 > 0) hallButton(f2, -1);
    var wt = k.s('text', { class: 'p22-wait', x: 100, y: yRow(f2) + ROW / 2 + 5, 'text-anchor': 'middle' }); waitTxt.push(wt); gHall.appendChild(wt);
  }
  /* shaft cells: tap = car call */
  for (var c2 = 0; c2 < 3; c2++) for (var f3 = 0; f3 < FLOORS; f3++) (function (ci, fl) {
    var cell = k.s('rect', { class: 'p22-cell', x: SHAFT0 + ci * SW + 3, y: yRow(fl), width: SW - 6, height: ROW, tabindex: 0, role: 'button', 'aria-label': 'car ' + 'ABC'[ci] + ', button ' + fl });
    cell.addEventListener('click', function () { carTap(ci, fl); });
    cell.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); carTap(ci, fl); } });
    gStatic.appendChild(cell);
  })(c2, f3);
  /* cars */
  var carEls = [];
  for (var c3 = 0; c3 < 3; c3++) {
    var g = k.s('g', { class: 'p22-car', style: '--cc:' + P22_CAR[c3] });
    var cx0 = SHAFT0 + c3 * SW + SW / 2;
    g.appendChild(k.s('rect', { class: 'body', x: cx0 - 34, y: 3, width: 68, height: ROW - 6, rx: 5 }));
    var dl = k.s('rect', { class: 'door', x: cx0 - 31, y: 6, width: 31, height: ROW - 12, rx: 2 });
    var dr = k.s('rect', { class: 'door', x: cx0, y: 6, width: 31, height: ROW - 12, rx: 2 });
    g.appendChild(dl); g.appendChild(dr);
    var ar = k.s('path', { class: 'arrow', d: '' });
    g.appendChild(ar);
    var lb = k.s('text', { class: 'lbl', x: cx0 + 4, y: ROW / 2 + 5, 'text-anchor': 'middle' });
    g.appendChild(lb);
    g.style.pointerEvents = 'none';
    carEls.push({ g: g, dl: dl, dr: dr, ar: ar, lb: lb, cx: cx0 });
    gCars.appendChild(g);
  }
  svg.appendChild(gStatic); svg.appendChild(gHall); svg.appendChild(gDots); svg.appendChild(gCars);

  var vars = k.vars({ flash: false });
  var note = p22Note(k);
  var tab = k.h('table', { class: 'p22-tab' });
  var bPlay = k.button('Pause', function () { running = !running; bPlay.textContent = running ? 'Pause' : 'Play'; });
  var bStep = k.button('Step', function () { running = false; bPlay.textContent = 'Play'; tick(); });
  var bReset = k.button('Reset', function () { reset(); });
  var transport = k.h('div', { class: 'viz-bar p22-transport' }, bPlay, bStep, bReset);
  var bFire = k.button('Fire recall', function () {
    b.fireRecall(!b.fire);
    bFire.classList.toggle('on', b.fire);
    say(b.fire ? '<b>Fire recall.</b> Hall buttons go dark and stop working. Every car cancels its stops, goes to floor 0 without stopping and waits there with its doors open for firefighters. Riders inside get out at the lobby.' : '<b>Fire recall off.</b> The doors close and the cars return to service, idle at the lobby.');
    paint();
  }, null, 'Puts the building in fire mode: every car drops its calls, travels to the lobby without stopping and holds its doors open, and hall buttons stop working. Press again to return to normal service.');
  var stratSeg = k.seg([['nearest', 'Nearest car'], ['same', 'Same direction'], ['rr', 'Round robin']], strategy, function (v) { strategy = v; reset(); }, {
    name: 'Nearest car / Same direction / Round robin',
    help: 'Picks how the dispatcher chooses a car for each hall call. Changing it restarts the run with the same riders (the same seed), so the wait and ride numbers compare fairly. The table below runs 300 ticks of each.'
  });
  var modeSeg = k.seg([['off', 'No traffic'], ['mixed', 'Mixed'], ['up', 'Morning rush']], mode, function (v) { mode = v; reset(); fairTable(); }, {
    name: 'No traffic / Mixed / Morning rush',
    help: 'Random riders from a fixed seed. Mixed: about one rider every four ticks, from any floor to any floor. Morning rush: most riders start at floor 0 going up. No traffic: only your taps. Restarts the run.'
  });
  k.explain('Tap a button or a shaft', 'Tap ▲ or ▼ on a floor: a rider appears there with a random destination that way, and the lit button takes the colour of the car the dispatcher sent. Tap inside a shaft at a floor: that floor\'s button inside that car (a dot marks it). Taps are recorded in the stats like any rider.', null);
  body.appendChild(k.tools(stratSeg));
  body.appendChild(k.tools(modeSeg, bFire));
  body.appendChild(k.stage(svg));
  body.appendChild(transport);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'car A'], ['compare', 'car B'], ['done', 'car C']]));
  body.appendChild(tab);

  function say(h) { msg = h; msgAge = 0; note.say(h); }
  function reset() {
    b = new P22.Building({ floors: FLOORS, strategy: strategy, start: [0, 4, 8] });
    b.listeners.push(onEvent);
    rnd = P22.rng(SEED); tapRnd = P22.rng(SEED + 100);
    bFire.classList.remove('on');
    running = true; bPlay.textContent = 'Pause';
    say('Ten floors (0 is the lobby), three cars, strategy <b>' + P22.STRATEGIES[strategy].name + '</b>. ' + (mode === 'off' ? 'No random riders: tap ▲ or ▼ on a floor, or tap inside a shaft.' : 'Random riders are arriving; you can add your own by tapping ▲ or ▼.') + ' One tick is one floor of travel or one door step.');
    paint();
  }
  function onEvent(e) {
    if (e.type === 'assign') {
      var cs = Object.keys(e.costs).map(function (i) { return 'ABC'[i] + ' ' + e.costs[i]; }).join(', ');
      if (e.call.manual) say('Tick ' + b.now + ': <b>' + e.call.floor + p22Arrow(e.call.dir) + '</b> pressed. ' + P22.STRATEGIES[strategy].name + ' sent car <b>' + e.car.name + '</b>' + (strategy === 'rr' ? ', the next in turn, wherever it is.' : (cs ? ' (cost per car: ' + cs + ').' : '.')));
    }
  }
  function hallTap(fl, dir) {
    if (b.fire) { say('Fire recall is on: hall buttons do nothing until it is switched off.'); return; }
    var to;
    if (dir === 1) to = fl + 1 + Math.floor(tapRnd() * (FLOORS - 1 - fl)); else to = Math.floor(tapRnd() * fl);
    var r = { from: fl, to: to, appearedAt: b.now, boardedAt: -1, arrivedAt: -1 };
    var key = fl + ':' + dir, lit = b.lit[key];
    var call = b.spawn(r);
    if (call) call.manual = true;
    if (lit) say('Tick ' + b.now + ': ' + fl + p22Arrow(dir) + ' was already lit, so this rider (going to ' + to + ') joins the same request. One lit button is one request: no second car is sent.');
    paint();
  }
  function carTap(ci, fl) {
    var car = b.cars[ci];
    if (b.fire) { say('Fire recall is on: the car buttons are off too.'); return; }
    b.press(ci, fl);
    say('Tick ' + b.now + ': button <b>' + fl + '</b> pressed inside car ' + car.name + '. A car call skips the dispatcher: only this car can take the person inside. ' + (fl === car.floor && car.motion !== 'up' && car.motion !== 'down' ? 'It is the car\'s own floor, so the doors open (again) instead of moving.' : (car.moving() && fl === car.floor ? 'The car is passing this floor: too late to stop, so it is served on the way back.' : 'It is filed in the ' + (fl > car.floor ? 'up' : 'down') + ' map.')));
    paint();
  }
  function tick() {
    var r = P22.traffic(b.fire ? 'off' : mode, rnd, b);
    if (r) b.spawn(r);
    b.tick();
    msgAge++;
    if (msgAge > 12 && mode !== 'off' && !b.fire) note.say('Tick ' + b.now + '. ' + (strategy === 'same' ? 'Same direction: a car already heading toward a call, the same way, is cheap; any other car pays for finishing its run first.' : strategy === 'nearest' ? 'Nearest car: it ignores where a car is heading, so it often picks a car that is moving away.' : 'Round robin: calls are dealt out in turn, so a far car is often sent past a near one.'));
    paint();
  }
  function paint() {
    // hall buttons and waiting counts
    var waiting = {};
    Object.keys(b.lit).forEach(function (key) { var call = b.lit[key]; waiting[call.floor] = (waiting[call.floor] || 0) + call.riders.length; });
    Object.keys(hb).forEach(function (key) {
      var call = b.lit[key], g = hb[key];
      g.setAttribute('class', 'p22-hb' + (call ? ' lit' : '') + (b.fire ? ' off' : ''));
      g.style.setProperty('--cc', call && call.car != null ? P22_CAR[call.car] : 'var(--accent)');
    });
    waitTxt.forEach(function (t, fl) { t.textContent = waiting[fl] ? waiting[fl] : ''; });
    // car-call dots
    gDots.textContent = '';
    b.cars.forEach(function (car, ci) {
      car.stops.all().concat(car.inbox.filter(function (x) { return x.type === 'press'; }).map(function (x) { return x.call; })).forEach(function (r) {
        if (r.dir) return;
        gDots.appendChild(k.s('circle', { class: 'p22-dot', style: '--cc:' + P22_CAR[ci], cx: SHAFT0 + ci * SW + SW - 12, cy: yRow(r.floor) + ROW / 2, r: 4.5 }));
      });
    });
    // cars
    b.cars.forEach(function (car, ci) {
      var e = carEls[ci], open = car.doors === 'open' ? 1 : car.doors === 'opening' || car.doors === 'closing' ? 0.5 : 0;
      e.g.setAttribute('transform', 'translate(0,' + yRow(car.floor) + ')');
      e.g.setAttribute('class', 'p22-car' + (car.recall ? ' fire' : ''));
      var dw = 31 * (1 - open * 0.8);
      e.dl.setAttribute('width', dw); e.dl.setAttribute('x', e.cx - 31);
      e.dr.setAttribute('width', dw); e.dr.setAttribute('x', e.cx + 31 - dw);
      e.lb.textContent = car.name + (car.aboard() ? ' ' + car.aboard() : '');
      var ax = e.cx - 22, ay = ROW / 2;
      e.ar.setAttribute('d', car.heading === 1 ? 'M' + (ax - 5) + ',' + (ay + 3) + 'L' + ax + ',' + (ay - 4) + 'L' + (ax + 5) + ',' + (ay + 3) + 'Z' : car.heading === -1 ? 'M' + (ax - 5) + ',' + (ay - 3) + 'L' + ax + ',' + (ay + 4) + 'L' + (ax + 5) + ',' + (ay - 3) + 'Z' : '');
    });
    var waitingNow = Object.keys(waiting).reduce(function (s, x) { return s + waiting[x]; }, 0);
    vars.set({
      tick: b.now,
      waiting: waitingNow,
      delivered: b.delivered,
      'average wait': b.waits.length ? P22.avg(b.waits).toFixed(1) + ' ticks' : '-',
      'average ride': b.rides.length ? P22.avg(b.rides).toFixed(1) + ' ticks' : '-',
      'floors travelled': b.travelled()
    });
    [].forEach.call(tab.querySelectorAll('tr[data-s]'), function (tr) { tr.classList.toggle('sel', tr.getAttribute('data-s') === strategy); });
  }
  function fairTable() {
    if (mode === 'off') { tab.innerHTML = '<caption>Fair comparison</caption><tr><td>Switch traffic on to compare the three strategies on the same riders.</td></tr>'; return; }
    var rows = ['nearest', 'same', 'rr'].map(function (s) {
      var x = P22.simulate(s, mode, SEED, 300);
      return '<tr data-s="' + s + '"' + (s === strategy ? ' class="sel"' : '') + '><td>' + P22.STRATEGIES[s].name + '</td><td>' + P22.avg(x.waits).toFixed(1) + '</td><td>' + P22.avg(x.rides).toFixed(1) + '</td><td>' + x.travelled() + '</td></tr>';
    });
    tab.innerHTML = '<caption>Fair comparison: the same ' + (mode === 'up' ? 'morning-rush' : 'mixed') + ' riders, 300 ticks, then until empty</caption><tr><th>Strategy</th><th>Avg wait</th><th>Avg ride</th><th>Floors</th></tr>' + rows.join('');
  }
  reset();
  fairTable();
  paint();
  k.loop(function (dt) {
    if (!running) { acc = 0; return; }
    acc += dt;
    if (acc >= TICK_MS) { acc = 0; tick(); }
  });
});

/* ===================================================================
   The car's state: motion and doors, checking each other
   =================================================================== */
DSA.viz('p22-states', function (body, k) {
  function doorsShut() { return doors.current() === 'closed'; }
  var motion = k.stateMachine({
    label: 'car motion states',
    states: [
      { id: 'maint', name: 'Maintenance', x: 385, y: 45 },
      { id: 'idle', name: 'Idle', x: 220, y: 45, initial: true },
      { id: 'stopped', name: 'Stopped', x: 220, y: 185 },
      { id: 'up', name: 'Moving up', x: 55, y: 185 },
      { id: 'down', name: 'Moving down', x: 385, y: 185 },
      { id: 'em', name: 'Emergency', x: 220, y: 330 }
    ],
    transitions: [
      { from: 'idle', to: 'stopped', event: 'call', note: 'A call arrived: the car is awake, at its floor, doors shut.' },
      { from: 'stopped', to: 'idle', event: 'no work', guard: doorsShut, guardText: '' },
      { from: 'idle', to: 'maint', event: 'service' },
      { from: 'maint', to: 'idle', event: 'release' },
      { from: 'stopped', to: 'up', event: 'go up', guard: doorsShut, guardText: '' },
      { from: 'up', to: 'stopped', event: 'arrive' },
      { from: 'stopped', to: 'down', event: 'go down', guard: doorsShut, guardText: '' },
      { from: 'down', to: 'stopped', event: 'arrive' },
      { from: 'up', to: 'em', event: 'e-stop' },
      { from: 'down', to: 'em', event: 'e-stop' },
      { from: 'em', to: 'stopped', event: 'reset' }
    ]
  });
  var doors = k.stateMachine({
    label: 'door states',
    states: [
      { id: 'closed', name: 'Closed', x: 80, y: 40, initial: true },
      { id: 'opening', name: 'Opening', x: 350, y: 40 },
      { id: 'open', name: 'Open', x: 350, y: 165 },
      { id: 'closing', name: 'Closing', x: 80, y: 165 }
    ],
    transitions: [
      { from: 'closed', to: 'opening', event: 'open', guard: function () { return motion.current() === 'stopped'; }, guardText: '' },
      { from: 'opening', to: 'open', event: 'opened' },
      { from: 'open', to: 'closing', event: 'close' },
      { from: 'closing', to: 'closed', event: 'closed' },
      { from: 'closing', to: 'opening', event: 'blocked' }
    ]
  });
  var note = p22Note(k);
  var MOT = [['call', 'Call'], ['go up', 'Go up'], ['go down', 'Go down'], ['arrive', 'Arrive'], ['no work', 'No work'], ['e-stop', 'E-stop'], ['reset', 'Reset e-stop'], ['service', 'Service'], ['release', 'Release']];
  var DOR = [['open', 'Open'], ['opened', 'Opened'], ['close', 'Close'], ['closed', 'Closed'], ['blocked', 'Blocked']];
  var LBL = {}; MOT.concat(DOR).forEach(function (e) { LBL[e[0]] = e[1]; });
  function legal() {
    var m = motion.legal().filter(function (e) { return motion.current() !== 'stopped' || (e !== 'go up' && e !== 'go down' && e !== 'no work') || doorsShut(); });
    var d = doors.legal().filter(function (e) { return e !== 'open' || motion.current() === 'stopped'; });
    var all = m.concat(d).map(function (e) { return '<b>' + LBL[e] + '</b>'; });
    return all.length ? ' Allowed now: ' + all.join(', ') + '.' : '';
  }
  var WHY = {
    'go up': 'The doors are ' + '%d' + '. A car must never move with its doors not fully closed: the guard [doors closed] on every "go" arrow is false.',
    open: 'The car is ' + '%m' + '. The doors open only when the car is Stopped at a floor: the guard [car stopped] on "open" is false.'
  };
  function fire(sm, ev, which) {
    var from = sm.name(sm.current()), r = sm.fire(ev);
    var mName = motion.name(motion.current()), dName = doors.name(doors.current());
    if (r.ok) {
      var t = r.transition;
      note.say('<b>' + LBL[ev] + '</b>: ' + which + ' ' + from + ' → <b>' + sm.name(r.to) + '</b>.' + (t && t.note ? ' ' + t.note : '') + ' Car: ' + mName + ', doors ' + dName + '.' + legal());
      return;
    }
    var why;
    if (/^Guard/.test(r.reason)) {
      if (ev === 'open') why = WHY.open.replace('%m', mName);
      else if (ev === 'no work') why = 'The doors are ' + dName + '. A car with open doors is still serving this floor, so it cannot go idle until they close.';
      else why = WHY['go up'].replace('%d', dName);
    } else why = 'No "' + LBL[ev] + '" arrow leaves ' + from + ', so the ' + which + ' machine refuses it.' +
      (ev === 'e-stop' ? ' The emergency stop halts a moving car; a car at a floor is already stopped.' : ev === 'service' ? ' Only an idle car can be taken out of service: never one with people or calls.' : '');
    note.say('<b>Refused: ' + LBL[ev] + '.</b> ' + why + ' Car: ' + mName + ', doors ' + dName + '.' + legal());
  }
  var rowM = k.tools(), rowD = k.tools();
  MOT.forEach(function (e) { rowM.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: e[1], onclick: function () { fire(motion, e[0], 'motion'); } })); });
  DOR.forEach(function (e) { rowD.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: e[1], onclick: function () { fire(doors, e[0], 'door'); } })); });
  rowD.appendChild(k.h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { motion.reset(); doors.reset(); note.say(START); } }));
  k.explain('Motion events', 'Sends an event to the motion machine (top drawing). If an arrow leaves the current state with that event and its guard holds, the car follows it; if not, the state flashes red and the caption says why. "Go up", "Go down" and "No work" need the doors closed.', rowM);
  k.explain('Door events', 'Sends an event to the door machine (bottom drawing). "Open" needs the car to be Stopped; "Blocked" is the door sensor seeing an arm while the doors close, which sends them back to Opening. Reset puts both machines back to Idle and Closed.', rowD);
  var START = 'The car is <b>Idle</b> with its doors <b>Closed</b>. Try a full stop: Call, Open, Opened, Close, Closed, Go up, Arrive. Then try something illegal: Go up while the doors are open, or Open while moving.' + ' Allowed now: <b>Call</b>, <b>Service</b>.';
  body.appendChild(k.h('div', { class: 'p22-sub', text: 'Motion' }));
  body.appendChild(rowM);
  body.appendChild(k.stage(motion.el));
  body.appendChild(k.h('div', { class: 'p22-sub', text: 'Doors' }));
  body.appendChild(rowD);
  body.appendChild(k.stage(doors.el));
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused']]));
  note.say(START);
});

/* ===================================================================
   The race: two presses of the same hall button
   =================================================================== */
DSA.viz('p22-race', function (body, k) {
  var ACT = [{ id: 'p1', name: 'Thread 1' }, { id: 'd', name: 'Dispatcher', short: 'Disp.' }, { id: 'p2', name: 'Thread 2' }, { id: 'a', name: 'Car A' }, { id: 'b', name: 'Car B' }];
  var RUNS = {
    bad: [
      { from: 'p1', to: 'd', text: 'hallCall(7, ▲)', req: 0, sent: 0, note: 'Two people on floor 7 press ▲ at the same moment; each press runs on its own thread. The dispatcher uses check, then light.' },
      { from: 'd', to: 'd', text: 'get(7▲): none', kind: 'self', req: 0, sent: 0, note: 'Thread 1 checks: is 7▲ lit? Not yet.' },
      { from: 'p2', to: 'd', text: 'hallCall(7, ▲)', req: 0, sent: 0, note: 'Before thread 1 lights it, thread 2 arrives with the same press.' },
      { from: 'd', to: 'd', text: 'get(7▲): none', kind: 'self', req: 0, sent: 0, note: 'Thread 2 checks too, and also sees nothing. Both threads have decided "new request". This is a <b>check-then-act</b> race (page 11).' },
      { from: 'd', to: 'd', text: 'put(7▲, #41)', kind: 'self', req: 1, sent: 0, note: 'Thread 1 lights 7▲ with request #41.' },
      { from: 'd', to: 'a', text: 'Assign #41', kind: 'async', req: 1, sent: 1, note: '… and sends car A.' },
      { from: 'd', to: 'd', text: 'put(7▲, #42)', kind: 'self', req: 2, sent: 1, note: 'Thread 2 overwrites the entry with request #42. Request #41 still exists in car A\'s stops, but the button no longer points to it.' },
      { from: 'd', to: 'b', text: 'Assign #42', kind: 'async', req: 2, sent: 2, note: '… and sends car B as well. Two cars now drive to floor 7 for one button.' },
      { from: 'a', to: 'd', text: 'served #41: no!', kind: 'async', req: 2, sent: 2, note: 'Car A arrives and takes both people. Car B arrives later to an empty hall: a wasted trip. The real-thread test catches this: when #41 is served, the button points to another request.' }
    ],
    good: [
      { from: 'p1', to: 'd', text: 'hallCall(7, ▲)', req: 0, sent: 0, note: 'The same two presses. Now the check and the light are one atomic step: <code>putIfAbsent</code> on a ConcurrentHashMap (a lock around both steps in Python).' },
      { from: 'd', to: 'd', text: 'putIfAbsent → #41', kind: 'self', req: 1, sent: 0, note: 'Thread 1 wins: the map had nothing for 7▲, so #41 is stored and returned as new.' },
      { from: 'p2', to: 'd', text: 'hallCall(7, ▲)', req: 1, sent: 0, note: 'Thread 2 arrives, at any moment.' },
      { from: 'd', to: 'd', text: 'putIfAbsent: #41', kind: 'self', req: 1, sent: 0, note: 'The map already holds #41, so putIfAbsent returns it and stores nothing. Thread 2 knows it joined an existing request.' },
      { from: 'd', to: 'p2', text: 'joined #41', kind: 'return', req: 1, sent: 0, note: 'Thread 2 returns at once. No strategy call, no car sent.' },
      { from: 'd', to: 'a', text: 'Assign #41', kind: 'async', req: 1, sent: 1, note: 'Only thread 1, which created the request, sends a car.' },
      { from: 'a', to: 'd', text: 'served #41', kind: 'async', req: 1, sent: 1, note: 'Car A opens at 7, both people board, and remove(7▲, #41) succeeds: the light goes out. One button, one request, one car.' }
    ]
  };
  var holder = k.h('div'), seq, vars = k.vars(), msgs;
  body.appendChild(k.tools(k.seg([['bad', 'Check, then light'], ['good', 'putIfAbsent']], 'bad', function (v) { load(v); }, {
    name: 'Check, then light / putIfAbsent',
    help: 'Plays the same two presses with the two versions of the dispatcher. In the first, both threads see "not lit" before either lights the button; in the second, the check and the light happen in one step.'
  })));
  body.appendChild(k.stage(holder));
  body.appendChild(vars.el);
  var player = k.player({ frames: [], interval: 1800, draw: function (f) {
    seq.show(f.i);
    var x = f.i < 0 ? { req: 0, sent: 0 } : msgs[f.i];
    vars.set({ 'requests for 7▲': x.req, 'cars sent': x.sent, verdict: x.sent > 1 ? 'two cars for one button' : 'fine' });
  } });
  function load(key) {
    msgs = RUNS[key];
    seq = k.sequence({ label: 'two presses of the same button', actors: ACT, messages: msgs });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: key === 'bad' ? 'Check, then light: <code>if (lit.get(button) == null) { lit.put(button, call); send a car }</code>.' : 'putIfAbsent: <code>old = lit.putIfAbsent(button, call); if (old == null) send a car</code>.' }]
      .concat(msgs.map(function (mm, i) { return { i: i, note: mm.note }; })));
  }
  load('bad');
});
