IA.register({
  track: 'domain',
  slug: 'log-containers-equipment',
  title: 'Containers & equipment',
  tagline: 'A container is a reusable asset with its own identity, owner, health record and location. Cargo pays the freight, but the <b>box</b> has to come back. Most of the hard work in equipment management is about boxes with nothing in them: where they are, whether they are fit to use, and how to get them cheaply to the next place that needs one.',
  tldr: {
    problem: 'An exporter books forty reefers and the depot has twelve. Meanwhile three hundred empties stand in a country that exports little. The bookings are lost not because the company owns too few boxes, but because it did not see the gap three weeks earlier, when a ship could still have moved them.',
    model: 'Every box has an <b>ISO 6346 number</b> (who and which) and a <b>size and type code</b> (what kind). It runs a loop: empty out, stuffed, full in, sailed, full out, emptied, empty back, inspected, repaired, stored or moved. The length of that loop is the <b>turn time</b>, and <b>fleet = weekly loads × turn time in weeks</b>. Trade is unbalanced, so empties must be <b>repositioned</b> at the lowest total cost. The record of all this is a <b>ledger of movements</b>, from which stock and forecasts are derived.',
    hook: 'For any equipment question ask three things: <b>which box</b> (number, type, owner), <b>where and in what state</b> (last movement), and <b>how many days</b> until it can carry cargo again.',
    facts: [
      { v: '4 + 6 + 1', l: 'an ISO 6346 number: 3 letters of owner code plus 1 category letter, 6 digits of serial, 1 check digit' },
      { v: '1 July 2016', l: 'since then a packed container without a verified gross mass may not be loaded on a ship covered by SOLAS' },
      { v: '1 : 1', l: 'fleet size moves in proportion to turn time: 5% fewer days in the loop means 5% fewer boxes for the same trade' }
    ]
  },
  intro: {
    what: 'A shipping container is a steel box of standard size with a fitting at each corner, so any crane, ship, truck or train can handle it. The carrier usually lends the box to the shipper together with the freight. <b>Equipment management</b> makes sure the right type of box, clean and undamaged, is at the right depot when a booking needs it, and that it comes back afterwards. If the liner business itself is new to you, start with <a href="log-how-shipping-works.html">How container shipping works</a>.',
    analogy: { icon: '🚲', title: 'A city bike scheme', text: 'Every morning people ride from the hills to the centre. By ten the hills have no bikes and the centre has no free docks. Buying more bikes helps for a week. What really matters is how long each bike is out, how fast broken ones are fixed, and the van that carries bikes back uphill at night. The van earns nothing by itself, but without it there are no rides tomorrow. Empty repositioning is that van.' },
    steps: [
      { t: 'Release the empty', d: 'A booking for “2 × 40-foot high cube” reserves boxes at a depot. The carrier sends a <b>release order</b>; the trucker quotes it at the gate. The depot chooses a box that fits the type, grade and cargo, and records its number: <b>gate-out empty</b>.' },
      { t: 'Stuff and weigh', d: 'The shipper loads (“stuffs”) the cargo, secures it, closes the doors and fixes a numbered <b>seal</b>. The shipper must provide the <b>verified gross mass</b> (VGM) before loading on the ship.' },
      { t: 'Full gate-in and sail', d: 'The terminal records the box number, weight, seal and visible damage: <b>gate-in full</b>. Then come loading, perhaps a change of ship, and discharge.' },
      { t: 'Full gate-out and unload', d: 'The consignee’s trucker collects the box, the consignee empties (“strips”) it. Days here are paid for by the customer only after the free time ends. See <a href="log-pricing-demurrage.html">Freight pricing, surcharges &amp; demurrage</a>.' },
      { t: 'Empty return and inspection', d: 'The empty goes to the depot the carrier names. An inspector checks floor, roof, doors, corner posts and smell. The gate record with condition is the <b>equipment interchange receipt</b> (EIR): it marks the moment responsibility changes hands.' },
      { t: 'Repair, clean, pre-trip', d: 'The depot sends a repair estimate, the owner approves, and the box returns to <b>available</b>. A refrigerated box also gets a <b>pre-trip inspection</b> of its machinery.' },
      { t: 'Reuse, store or reposition', d: 'If local exporters need it, it goes out again. If not, it is stored, returned to a leasing company, or loaded empty on a ship, train or barge to a place with a deficit.' }
    ],
    widget: 'log-containers-equipment-intro',
    terms: [
      ['owner code', 'Three letters registered with the Bureau International des Containers (BIC). The fourth letter is the category: <b>U</b> freight container, <b>J</b> detachable equipment, <b>Z</b> trailer or chassis.'],
      ['TEU / FEU', 'Twenty-foot and forty-foot equivalent units. One 40-foot box is 2 TEU or 1 FEU. Ships are sized in TEU; boxes must be counted as boxes.'],
      ['tare / payload / gross', 'Tare: weight of the empty box. Payload: the most cargo it may carry. Maximum gross = tare + payload. All are painted on the door.'],
      ['VGM', 'Verified gross mass: the actual weight of cargo, packing, dunnage and box, declared by the shipper under the SOLAS safety convention.'],
      ['OOG', 'Out of gauge: cargo that sticks out over the sides, ends or top of the box, so it blocks neighbouring slots.'],
      ['on-hire / off-hire', 'The day a leased container starts to cost rent, and the day it is handed back in agreed condition at an agreed depot.'],
      ['M&R', 'Maintenance and repair of the boxes. Estimates are itemised by location on the box, damage type, repair type and size.'],
      ['PTI', 'Pre-trip inspection: a test of a reefer’s cooling unit, sensors and controller before it is released for cargo.'],
      ['street turn', 'Reusing an import box for an export load without taking it back to the depot in between. Also called triangulation.'],
      ['reposition / evacuate', 'Moving empties from a surplus place to a deficit place. From the surplus side it is called evacuation.'],
      ['idle days', 'Days in which a sound empty box waits for a job. Usually the easiest part of the turn time to cut.']
    ]
  },
  visual: {
    title: 'Empty repositioning planner',
    caption: 'Two ports have too many empty 40-foot boxes, three have too few. Use − and + to decide how many go on each lane; any gap is filled with short-term leased boxes. Then compare your plan with the “cheapest lane first” habit and with the true optimum. Move the lease price to see when it is cheaper to leave a surplus where it is. All prices are illustrative.'
  },
  gotchas: [
    { trap: 'Counting equipment in TEU', why: 'TEU measures ship space. A shortage of ten 20-foot boxes is not solved by five 40-foot boxes: a 20-foot is for heavy cargo, a 40-foot for bulky cargo, and a high cube may not fit under a low bridge or an old warehouse door.', fix: 'Keep stock per depot, per type and per condition, in boxes. Convert to TEU only for vessel space.' },
    { trap: 'Assuming the check digit catches every typing error', why: 'The remainder is taken modulo 11, and a remainder of 10 is written as 0. So 0 stands for two different remainders, and some single-digit errors pass. Industry guidance recommends not using serial numbers that give remainder 10, but such boxes exist.', fix: 'Accept remainder 10 as check digit 0, do not reject it. Then check against the fleet register and the movement history: a number can be well-formed and still be the wrong box.' },
    { trap: 'Planning weight only against the plate on the door', why: 'The payload on the door says what the box can carry. Roads, chassis, the terminal crane and the stack position on the ship all have their own limits, and road limits are often lower.', fix: 'Validate against the lowest limit on the whole route, per country and trailer type. Compare the declared VGM with commodity and terminal weighing, and raise a difference early.' },
    { trap: 'Thinking a reefer cools cargo down', why: 'A refrigerated container is built to <b>hold</b> a temperature, not to pull warm cargo down quickly. Warm fruit loaded into a cold box stays warm in the middle for days.', fix: 'Require pre-cooled cargo, measure pulp temperature at loading, keep air channels free and stay under the load line. Record these facts, because the claim will turn on them.' },
    { trap: 'Mixing up setpoint, unit and sign', why: 'A setpoint typed as +18 instead of −18, or 34 °F read as 34 °C, destroys a load in silence. The machine does exactly what it was told.', fix: 'Store temperature as a signed number plus an explicit unit. Validate against a range per commodity. Compare booking, release order and the value reported by the unit at gate-in, and treat a mismatch as a stop.' },
    { trap: 'Treating “returned” as “available”', why: 'A box at the depot may be waiting for inspection, estimate, approval, repair, washing or pre-trip inspection. Sales sees 200 boxes; only 130 can go out.', fix: 'Model condition as a state with a timestamp and count only <code>AVAILABLE</code>. Measure days in each state: slow approval of small repairs is a common hidden shortage.' },
    { trap: 'Repositioning on today’s stock', why: 'An empty loaded today arrives in weeks. By then the shortage may have moved or closed, and you have paid to create a new surplus.', fix: 'Plan on <b>projected</b> stock at arrival: today’s stock plus expected returns and inbound empties minus booked and forecast demand, week by week.' },
    { trap: 'Overwriting the current status', why: 'Gate, vessel and depot messages arrive late, twice and out of order. If each one overwrites “location”, an old message moves the box back in time.', fix: 'Append every message to a movement ledger with event time and received time. Derive the current state from the ordered ledger and make the import idempotent.' }
  ],
  scenarios: [
    { title: 'The box that was in two ports', symptom: 'A container shows full gate-out in Northern Europe on Monday and empty gate-in in East Asia on Tuesday. The consignee is still being charged detention.', cause: 'A depot clerk typed one wrong digit. The wrong number had a valid check digit and belonged to the same fleet, so every format check passed.', fix: 'Add a <b>plausibility</b> check: could this box physically be here, given its last movement, the distance and the time, and is this event allowed after the previous one? Put implausible messages in a review queue with likely candidates (numbers one digit apart that are expected at that depot). Correct by a reversing entry, never by deleting.' },
    { title: 'Forty reefers short in harvest season', symptom: 'In week 3 of the season fruit exporters are told there are no reefers. Dry boxes are plentiful.', diagnose: 'Total stock looked fine. Split by type and state it showed 60 reefers, of which 35 were waiting for pre-trip inspection and 10 for spare parts.', cause: 'Two gaps in one: nobody projected reefer demand against the arrival of empties, and the depot could inspect only 8 units a day.', fix: 'Forecast by type and week with the harvest calendar. Treat inspection capacity as a constraint in the plan. Load empty reefers a season ahead, and use them on the way as <b>non-operating reefers</b> carrying ordinary dry cargo where the cargo allows it.' },
    { title: 'Eleven degrees too warm', symptom: 'A pharmaceutical consignment arrives. The supply-air log shows an eight-hour rise at the transhipment port.', cause: 'The unit was unplugged during a yard move and plugged in late. The alarm did fire, but it went to a mailbox nobody read at night.', fix: 'Route alarms by severity to the party that can act: terminal reefer crew first, then carrier control desk, with an escalation timer. Store the raw log as evidence and tell the customer before arrival, so that quality staff can decide what to do with the goods.' },
    { title: 'A leased box that cost more to return than to keep', symptom: 'Finance finds 900 leased containers still on hire in a country where the company no longer needs them.', cause: 'The contract allowed off-hire only at named depots with a monthly limit per place. The surplus built up exactly where the limit was lowest, so the rent ran on.', fix: 'Load lease terms as data: allowed return places, monthly quota, drop-off charge, repair standard. Give the repositioning plan these options, so it steers leased boxes towards places where they can be handed back.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A clerk types one wrong digit: 100016 becomes 100014. The owner prefix DEMU is made up. What does the program print?', code: `public class Main {
    static int value(char c) {
        if (Character.isDigit(c)) return c - '0';
        int v = 10;                                    // A = 10, skip multiples of 11
        for (char x = 'A'; x < c; x++) { v++; if (v % 11 == 0) v++; }
        return v;
    }
    static int remainder(String first10) {
        long sum = 0;
        for (int i = 0; i < 10; i++) sum += (long) value(first10.charAt(i)) << i;
        return (int) (sum % 11);
    }
    public static void main(String[] a) {
        for (String s : new String[] { "DEMU100016", "DEMU100014" }) {
            int r = remainder(s);
            System.out.println(s + " remainder " + r + " check digit " + r % 10);
        }
    }
}`, options: ['DEMU100016 remainder 0 check digit 0\nDEMU100014 remainder 10 check digit 0', 'DEMU100016 remainder 0 check digit 0\nDEMU100014 remainder 8 check digit 8', 'DEMU100016 remainder 10 check digit 1\nDEMU100014 remainder 0 check digit 0', 'DEMU100016 remainder 0 check digit 0\nDEMU100014 remainder 10 check digit 1'], answer: 0, run: true, expect: 'DEMU100016 remainder 0 check digit 0\nDEMU100014 remainder 10 check digit 0', explain: 'Both full numbers end in 0, so DEMU1000160 and DEMU1000140 both pass although they differ in one digit. This is the known weak spot of the scheme and the reason why serials with remainder 10 are best avoided. The register and the movement history have to catch what the arithmetic cannot. The basic calculation is explained in <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>.' },
    { kind: 'predict', q: 'A shipper uses VGM method 2: add up the parts. The box may weigh 30,480 kg gross, but the road limit for this trailer allows a 27,000 kg container (illustrative). What is printed?', code: `public class Main {
    public static void main(String[] a) {
        int tare = 3_900, maxGross = 30_480, roadLimit = 27_000;
        int cargo = 24 * 900, pallets = 24 * 20, dunnage = 60;
        int vgm = tare + cargo + pallets + dunnage;
        System.out.println("VGM " + vgm);
        System.out.println("payload " + (maxGross - tare) + " spare " + (Math.min(maxGross, roadLimit) - vgm));
    }
}`, options: ['VGM 22140\npayload 26580 spare 4860', 'VGM 26040\npayload 26580 spare 4440', 'VGM 26040\npayload 26580 spare 960', 'VGM 25500\npayload 30480 spare 1500'], answer: 2, run: true, expect: 'VGM 26040\npayload 26580 spare 960', explain: 'Cargo 21,600 + pallets 480 + dunnage 60 + tare 3,900 = 26,040 kg. Forgetting pallets and tare is the usual mistake. The box itself would allow 4,440 kg more, but the road allows only 960. The lowest limit on the route decides.' },
    { kind: 'predict', q: 'A trade needs 2,000 forty-foot boxes a week. The days of the loop are listed. How many boxes are needed, and how many are freed when the idle wait falls by 7 days?', code: `public class Main {
    static int fleet(int weeklyLoads, int[] days) {
        int turn = 0;
        for (int d : days) turn += d;
        return (int) Math.ceil(weeklyLoads * turn / 7.0);
    }
    public static void main(String[] a) {
        // pick-up & stuffing, export yard, sea, import yard, consignee, idle empty
        int[] now  = { 7, 5, 30, 5, 9, 14 };
        int[] then = { 7, 5, 30, 5, 9, 7 };
        int f1 = fleet(2_000, now), f2 = fleet(2_000, then);
        System.out.println(f1 + " " + f2 + " " + (f1 - f2));
    }
}`, options: ['20000 18000 2000', '14000 12600 1400', '20000 19000 1000', '140000 126000 14000'], answer: 0, run: true, expect: '20000 18000 2000', explain: 'The loop takes 70 days, or 10 weeks, so ten weeks of loads are on the way at any time: 2,000 × 10 = 20,000 boxes. Cutting 7 idle days gives 63 days, 9 weeks and 18,000 boxes. A good plan for empties replaces 2,000 purchases. Real fleets need a reserve on top for repairs and peaks.' },
    { kind: 'predict', q: 'Rotterdam and Los Angeles each have 400 spare empties. Shanghai and Santos each need 400. Costs per box are invented. What do “cheapest lane first” and the best plan cost?', code: `public class Main {
    public static void main(String[] a) {
        int rotShanghai = 260, rotSantos = 280, laxShanghai = 270, laxSantos = 520, n = 400;
        // cheapest lane first: Rotterdam -> Shanghai takes everything, the rest follows
        int greedy = n * rotShanghai + n * laxSantos;
        int best = Integer.MAX_VALUE, bestX = -1;
        for (int x = 0; x <= n; x += 100) {           // x = boxes Rotterdam -> Shanghai
            int cost = x * rotShanghai + (n - x) * rotSantos
                     + (n - x) * laxShanghai + x * laxSantos;
            if (cost < best) { best = cost; bestX = x; }
        }
        System.out.println(greedy + " " + best + " x=" + bestX);
    }
}`, options: ['312000 312000 x=400', '312000 220000 x=0', '220000 312000 x=0', '312000 266000 x=200'], answer: 1, run: true, expect: '312000 220000 x=0', explain: 'Greedy: 400 × 260 + 400 × 520 = 104,000 + 208,000 = 312,000. Best: Rotterdam serves Santos (112,000) and Los Angeles serves Shanghai (108,000), together 220,000. Taking the cheapest lane first used up the only port that could reach Santos cheaply. This is the classic transportation problem; a linear or min-cost-flow solver finds the best plan.' },
    { kind: 'predict', q: 'A depot starts with 500 boxes and gets 300 back every week. 200 repositioned empties arrive in week 4. The safety level is 300. Which week is the first one below it?', code: `public class Main {
    public static void main(String[] a) {
        int stock = 500, safety = 300, first = 0;
        int[] demand = { 350, 420, 380, 450 };
        int[] inbound = { 0, 0, 0, 200 };
        StringBuilder sb = new StringBuilder();
        for (int w = 0; w < demand.length; w++) {
            stock += 300 + inbound[w] - demand[w];
            sb.append(stock).append(' ');
            if (stock < safety && first == 0) first = w + 1;
        }
        System.out.println(sb.toString().trim() + " | first short week " + first);
    }
}`, options: ['450 330 250 300 | first short week 3', '450 330 250 300 | first short week 4', '450 330 450 300 | first short week 0', '150 30 -50 -300 | first short week 1'], answer: 0, run: true, expect: '450 330 250 300 | first short week 3', explain: '500 + 300 − 350 = 450. Then 450 + 300 − 420 = 330. Then 330 + 300 − 380 = 250, below 300. In week 4 the ship brings 200: 250 + 300 + 200 − 450 = 300. If the sea leg takes three weeks, the empties for week 3 had to be loaded today. That is why the forecast horizon must be longer than the repositioning time.' },
    { kind: 'concept', q: 'The door shows the code 45R1. What is it?', options: ['A 45-foot open top', 'A 40-foot, 9 ft 6 in high refrigerated container', 'A 20-foot tank', 'A 40-foot standard-height dry box'], answer: 1, explain: 'First character: length (2 = 20 ft, 4 = 40 ft, L = 45 ft). Second: height and width (2 = 8 ft 6 in, 5 = 9 ft 6 in). Last two: type (G general purpose, R refrigerated, U open top, P platform or flat rack, T tank). The code describes the kind of box; the number identifies the one box.' },
    { kind: 'concept', q: 'A machine is 3.1 m wide. A 40-foot box is about 2.4 m wide outside. Which equipment and what is the hidden cost?', options: ['Open top; no extra cost', 'High cube; a lower door', 'Flat rack; it is out of gauge, so neighbouring slots on the ship are lost and paid for', 'Tank; special cleaning'], answer: 2, explain: 'A flat rack has a floor and end walls but no sides. Width beyond the frame blocks the slot next to it, and height beyond it blocks the slots above. The carrier charges for this “lost slot” space and plans the lift with special gear. An open top solves too much height, not too much width.' },
    { kind: 'concept', q: 'What is the economic reason that empty containers cross oceans?', options: ['Ships are not allowed to sail without boxes', 'Some regions export more containerised goods than they import, so empties pile up in one place and run out in another', 'Leasing companies demand it', 'Customs rules force the return of all boxes within a month'], answer: 1, explain: 'If region A sends 100 full boxes a week to B and B sends 60 back, 40 empties a week must return, or A runs out. The imbalance also exists per type: a region that imports machines in dry boxes and exports meat needs reefers. The head-haul rate has to pay for this trip.' }
  ],
  interview: [
    { q: 'Walk me through the life of a container.', a: '<p>An empty is released from a depot against a booking and picked up. The shipper stuffs it, seals it and declares the verified gross mass. It gates in full, is loaded, perhaps changes ship, and is discharged. The consignee collects it, strips it and returns the empty to the depot the carrier names. There it is inspected, repaired if needed and made available. Then it is reused locally, stored, handed back to a lessor, or repositioned to a place with a shortage.</p><p>The days of this loop are the turn time. It decides how many boxes the business must own or rent. The commercial view of the same trip is in <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>.</p>', lvl: 'core' },
    { q: 'Explain a container number.', a: '<p>Take DEMU 100001 0 (invented). <b>DEM</b> is the owner code registered with the BIC, <b>U</b> says freight container, <b>100001</b> is the serial number, <b>0</b> is the check digit. Letters have values starting at 10 and skipping multiples of 11, each of the ten characters is multiplied by 2 to the power of its position, and the sum modulo 11 gives the check digit, with 10 written as 0.</p><p>The owner code tells you who <b>registered</b> the box. It does not prove who uses it today: a leased box normally carries the lessor’s code, and boxes are sold.</p>', fu: 'Why is the owner code a bad foreign key for “our fleet”?', lvl: 'core' },
    { q: 'Which container types are there and when do you use each?', a: '<ul><li><b>Dry</b> 20 ft: heavy cargo. 40 ft and 40 ft high cube: bulky cargo.</li><li><b>Reefer</b>: food, medicine, flowers; needs power for the whole trip.</li><li><b>Open top</b>: tall cargo or loading by crane; closed with a tarpaulin.</li><li><b>Flat rack</b>: wide or heavy machines.</li><li><b>Tank</b>: liquids and gases in a frame of container size.</li></ul><p>Special types are few, expensive and unbalanced, so they need their own planning. A substitution table (a high cube may replace a standard 40, not the other way round without asking) prevents many false shortages.</p>', lvl: 'core' },
    { q: 'What is VGM and what are the two methods?', a: '<p>SOLAS regulation VI/2 makes the <b>shipper</b> responsible for providing the verified gross mass of a packed container. <b>Method 1</b>: weigh the packed box on certified equipment. <b>Method 2</b>: weigh all cargo, pallets, dunnage and securing material and add the tare painted on the box, using a method approved by the authority of the country where it was packed.</p><p>Without a VGM the box must not be loaded. Wrong weights are a safety matter: ships are planned by weight, and a stack with heavy boxes on top can collapse. In systems it is a dated message with weight, method and responsible person, usually sent as VERMAS or by API, with a cut-off before the terminal closes.</p>', lvl: 'core' },
    { q: 'How do you size a fleet?', a: '<p><b>Boxes = weekly loads × turn time in weeks</b>, plus a reserve. With 2,000 loads a week and a 70-day loop: 2,000 × 10 = 20,000. Each day removed from the loop frees about 286 boxes.</p><p>So the first question is not “how many should we buy” but “where are the days”. Split the turn time by state: export dwell, sea, import dwell, consignee, inspection, repair, idle. Slower ships add days at sea and quietly increase the need for boxes. Then calculate per type and region, since averages hide shortages.</p>', fu: 'Your average turn time improved but shortages got worse. How is that possible?', lvl: 'core' },
    { q: 'Own, lease or use the shipper’s box?', a: '<table class="t rg"><tr><th>Option</th><th>Fits</th><th>Watch</th></tr><tr><td>Owned</td><td>base demand</td><td>capital, residual value, disposal</td></tr><tr><td>Long-term lease</td><td>known demand for years, fixed price</td><td>return conditions at the end</td></tr><tr><td>Master lease</td><td>swings in demand; flexible pick-up and return</td><td>higher daily rate, return quotas per place</td></tr><tr><td>One-way lease</td><td>a gap here, a surplus there</td><td>limited places, pick-up or drop charge</td></tr></table><p>In a <b>carrier-owned</b> move (COC) the carrier supplies the box and wants it back. In a <b>shipper-owned</b> move (SOC) the customer supplies it: usually no detention for the box, but the customer needs a return or sale plan. The system must know which rules apply before it sends an invoice.</p>', lvl: 'core' },
    { q: 'How would you plan empty repositioning?', a: '<p>First project stock per place, type and week. Places above the safety level are supply, places below it are demand. Each possible move has a cost (handling, slot, truck, depot), a transit time and a capacity. Then solve a <b>minimum-cost flow</b> problem over a time-expanded network: nodes are place and week, edges are moves or staying in store. Leasing in and off-hiring are further edges with a price.</p><p>Local rules of thumb such as “cheapest lane first” can be far off, as the puzzle above shows: 312,000 against 220,000. In practice you also need: only sailings that exist, space left after full boxes, a penalty for changing yesterday’s plan, and a planner who can lock a decision and see why the solver proposed it.</p>', fu: 'Full cargo appears late and takes the space planned for empties. What happens to your plan?', lvl: 'deep' },
    { q: 'What is a street turn, and what does it save?', a: '<p>Without it: port → consignee 60 km full, consignee → depot 60 km empty, depot → exporter 60 km empty, exporter → port 60 km full. Total 240 km. With it: port → consignee 60, consignee → exporter 20, exporter → port 60. Total 140 km, 100 km less and no depot handling.</p><p>It works only if type, condition, free time, carrier and timing all match, and if the box is clean enough. That is a matching problem with a short time window. The record must show the interchange of responsibility from importer to exporter, or the wrong party gets the detention bill.</p>', lvl: 'deep' },
    { q: 'What makes reefers different?', a: '<ul><li><b>Before</b>: pre-trip inspection of the unit; the cargo must already be cold.</li><li><b>Settings</b>: temperature setpoint, ventilation of fresh air for living cargo such as fruit, humidity, sometimes a controlled atmosphere.</li><li><b>Power</b>: from the ship, the terminal, or a generator on the truck or train. Each plug change is a risk.</li><li><b>Monitoring</b>: supply air, return air, setpoint, alarms, on or off power. Many units report remotely.</li><li><b>Cold treatment</b>: some fruit must stay below a set temperature for a fixed number of days to kill insects. For the US the rules require at least three cargo sensors in a container and allow very little variation. An interruption can mean the treatment starts again or fails.</li></ul><p>Reefers are also a ship constraint, because the number of plugs is fixed.</p>', lvl: 'deep' },
    { q: 'How is damage handled, and who pays?', a: '<p>Compare the condition at two interchanges. If the box went out sound and came back with a hole, the party that had it in between is asked to pay, unless it is normal wear. The depot sends an <b>estimate</b> with lines for location, component, damage, repair, hours and material. The owner approves, approves in part, or orders a second inspection. For a leased box, the lease says which inspection standard applies and whether a damage protection plan covers part of it.</p><p>Automation helps with small estimates: approve below a limit if the prices match the contract and the damage was not there at the last gate. A Python agent may compare photos and estimate lines and point out a mismatch, but a person decides on anything disputed or expensive.</p>', lvl: 'deep' },
    { q: 'How do dangerous goods change equipment and planning?', a: '<p>The IMDG Code sorts dangerous goods into nine classes with UN numbers. The box must be suitable and carry placards, and a dangerous goods declaration and packing certificate go with it. <b>Segregation</b> keeps substances apart that react with each other: the code uses steps such as “away from” and “separated from”, both inside one box and between boxes on the ship. Terminals, ports and carriers may add their own limits.</p><p>In software this is a versioned rule table checked at booking, at packing and in the stowage plan, with trained staff deciding on exceptions. It is a safety control, separate from sanctions; see <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>.</p>', lvl: 'deep' },
    { q: 'Design a container tracking service.', a: '<p>Keep an append-only <b>movement ledger</b>: container, event type, full or empty, place, event time, received time, source, message id. A unique key on source and message id makes imports idempotent. Current state is a projection from the newest event time, rebuilt when a late event arrives.</p><p>Each event passes three gates: <b>format</b> (check digit, known place), <b>sequence</b> (gate-out needs an earlier gate-in or release) and <b>physics</b> (distance over time). Failures go to a review queue, not to the bin. Stock is a count over the projection; at night compare it with the depot’s own stock list and treat every difference as a work item. Messages you will meet: CODECO for gate moves, COARRI for load and discharge, plus newer APIs from the Digital Container Shipping Association. <a href="ret-inventory-supply-chain.html">Inventory &amp; supply chain</a> shows the same ledger idea for shop stock.</p>', fu: 'A late message says the box was gated in two days ago. The projection already shows it on board. What do you do?', lvl: 'deep' },
    { q: 'What do smart containers and AI add?', a: '<p>A tracker reports position, door opening, shock, temperature or power. It fills the gap between gate events and shows waiting time at the consignee. But it is a <b>second source</b>: it has dead batteries, gaps in steel stacks and wrong pairing of device and box. Store it as observations and let the ledger use them as evidence.</p><p>Useful models: demand per type and week, expected return date of an import box, repair cost, probability that a machine fails. Compare each with a simple baseline such as “same week last year”. An agent can explain a shortage and draft a plan with sources; the solver does the arithmetic and a planner approves.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through web search. I saw <b>search extracts, not the full documents</b>. Costs, days and stock levels in the examples are invented.</p><ul><li><a href="https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx" target="_blank" rel="noopener">IMO: Verification of the gross mass of a packed container</a> (two methods, shipper’s duty, 1 July 2016).</li><li><a href="https://bic-code.org/size-type-code/" target="_blank" rel="noopener">BIC: size and type codes</a> and <a href="https://webstore.ansi.org/standards/iso/iso63462026" target="_blank" rel="noopener">ISO 6346:2026 listing</a>. A fifth edition was published in November 2026; boxes marked under earlier editions need not be re-marked. I did not see its text, so check code tables against it.</li><li><a href="https://containerhandbuch.de/chb_e/stra/stra_03_03_00.html" target="_blank" rel="noopener">GDV Container Handbook: identification system</a> and <a href="https://www.dbh.de/en/?p=128034" target="_blank" rel="noopener">dbh: container knowledge</a> (remainder 10).</li><li><a href="https://www.law.cornell.edu/cfr/text/7/305.6" target="_blank" rel="noopener">7 CFR 305.6</a> (US cold treatment, sensors).</li><li><a href="https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/cargo-container-sizes-and-types.html" target="_blank" rel="noopener">DHL: container sizes and types</a> (typical tare and the 30,480 kg rating; newer boxes can be rated higher, so read the plate).</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Movement plausibility check (Java 21)', lang: 'java', code: `import java.time.*;
import java.util.*;

enum Move { EMPTY_OUT, FULL_IN, LOADED, DISCHARGED, FULL_OUT, EMPTY_IN }

record Place(String unlocode, double lat, double lon) {}
record Movement(String container, Move move, Place place, Instant at, String messageId) {}

sealed interface Verdict permits Accept, Review {}
record Accept() implements Verdict {}
record Review(String reason) implements Verdict {}

final class PlausibilityCheck {
    /** What may follow what. FULL_OUT -> FULL_IN is a street turn: no depot in between, but still valid. */
    private static final Map<Move, Set<Move>> NEXT = Map.of(
        Move.EMPTY_OUT,  EnumSet.of(Move.FULL_IN, Move.EMPTY_IN),          // returned unused
        Move.FULL_IN,    EnumSet.of(Move.LOADED, Move.FULL_OUT),           // cargo pulled back
        Move.LOADED,     EnumSet.of(Move.DISCHARGED),
        Move.DISCHARGED, EnumSet.of(Move.LOADED, Move.FULL_OUT),           // LOADED = transhipment
        Move.FULL_OUT,   EnumSet.of(Move.EMPTY_IN, Move.FULL_IN),
        Move.EMPTY_IN,   EnumSet.of(Move.EMPTY_OUT, Move.LOADED));         // LOADED = repositioned

    private static final double MAX_KMH = 90;     // generous: road speed door to door
    private static final double TOLERANCE_KM = 50;

    static Verdict check(Movement last, Movement now) {
        if (last == null) return new Accept();
        if (now.at().isBefore(last.at())) return new Review("older than the last movement: replay the ledger");
        if (!NEXT.get(last.move()).contains(now.move()))
            return new Review(now.move() + " cannot follow " + last.move());
        double hours = Duration.between(last.at(), now.at()).toMinutes() / 60.0;
        double km = distanceKm(last.place(), now.place());
        if (km > MAX_KMH * hours + TOLERANCE_KM)
            return new Review("%.0f km in %.0f h is not possible".formatted(km, hours));
        return new Accept();
    }

    static double distanceKm(Place a, Place b) {
        double p1 = Math.toRadians(a.lat()), p2 = Math.toRadians(b.lat());
        double dp = p2 - p1, dl = Math.toRadians(b.lon() - a.lon());
        double h = Math.pow(Math.sin(dp / 2), 2) + Math.cos(p1) * Math.cos(p2) * Math.pow(Math.sin(dl / 2), 2);
        return 2 * 6371 * Math.asin(Math.sqrt(h));
    }
}`, note: 'A review is not a rejection: missing messages are common, so the desk may accept the event and add the lost one. Straight-line distance is always shorter than the real route, so this check never blocks a move that was possible. A flight or a trucked box over 90 km/h on average is not normal container traffic.' },
    { title: 'Movement ledger, current state and impossible moves (Postgres)', lang: 'sql', code: `CREATE TABLE container (
  container_no text PRIMARY KEY CHECK (container_no ~ '^[A-Z]{3}[UJZ][0-9]{7}$'),
  size_type    char(4) NOT NULL,                -- '45R1'
  tare_kg      int NOT NULL CHECK (tare_kg > 0),
  max_gross_kg int NOT NULL CHECK (max_gross_kg > tare_kg),
  control      text NOT NULL CHECK (control IN ('OWNED','LONG_LEASE','MASTER_LEASE','ONE_WAY','SHIPPER_OWNED'))
);

CREATE TABLE container_movement (
  movement_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  container_no text NOT NULL REFERENCES container,
  move         text NOT NULL CHECK (move IN ('EMPTY_OUT','FULL_IN','LOADED','DISCHARGED','FULL_OUT','EMPTY_IN')),
  place        char(5) NOT NULL,                -- UN/LOCODE
  event_at     timestamptz NOT NULL,            -- when it happened
  received_at  timestamptz NOT NULL DEFAULT now(),
  source       text NOT NULL,
  message_id   text NOT NULL,
  reverses     bigint REFERENCES container_movement,
  UNIQUE (source, message_id)                   -- the same message twice changes nothing
);
CREATE INDEX ON container_movement (container_no, event_at DESC);

-- Movements that still count: not a reversal, and not reversed by one.
CREATE VIEW valid_movement AS
SELECT m.* FROM container_movement m
WHERE m.reverses IS NULL
  AND NOT EXISTS (SELECT 1 FROM container_movement r WHERE r.reverses = m.movement_id);

-- Empty stock per depot and type, with days idle.
SELECT place, size_type, count(*) AS boxes, round(avg(idle_days)) AS avg_idle_days
FROM (
  SELECT DISTINCT ON (m.container_no) m.place, m.move, c.size_type,
         extract(epoch FROM timestamptz '2026-12-20' - m.event_at) / 86400 AS idle_days
  FROM valid_movement m JOIN container c USING (container_no)
  ORDER BY m.container_no, m.event_at DESC, m.movement_id DESC
) last
WHERE move = 'EMPTY_IN'
GROUP BY place, size_type ORDER BY place, size_type;

-- A box collected full that turns up empty in another country within a day: probably a wrong number.
SELECT container_no, prev_place, place, event_at - prev_at AS elapsed
FROM (
  SELECT container_no, move, place, event_at,
         lag(move)     OVER w AS prev_move,
         lag(place)    OVER w AS prev_place,
         lag(event_at) OVER w AS prev_at
  FROM valid_movement
  WINDOW w AS (PARTITION BY container_no ORDER BY event_at, movement_id)
) t
WHERE prev_move = 'FULL_OUT' AND move = 'EMPTY_IN'
  AND left(place, 2) <> left(prev_place, 2)
  AND event_at - prev_at < interval '24 hours';`, note: 'The last query is a cheap first filter; short trips over a land border are normal, so check them against distance as the Java code does. A repaired state or hold belongs in its own table, so that “where” and “is it fit” do not overwrite each other.' },
    { title: 'Project empty stock and find the shortage (Postgres)', lang: 'sql', code: `CREATE TABLE equipment_plan (
  place char(5), size_type char(4), week date,
  returns_expected int NOT NULL,      -- forecast of empties coming back
  inbound_empty    int NOT NULL,      -- already on a ship or train
  booked           int NOT NULL,      -- confirmed bookings
  forecast_extra   int NOT NULL,      -- demand not booked yet
  PRIMARY KEY (place, size_type, week)
);
CREATE TABLE equipment_policy (
  place char(5), size_type char(4),
  opening_available int NOT NULL,     -- AVAILABLE only, not "returned"
  safety_stock      int NOT NULL,
  PRIMARY KEY (place, size_type)
);

WITH projected AS (
  SELECT p.place, p.size_type, p.week, y.safety_stock,
         y.opening_available
         + sum(p.returns_expected + p.inbound_empty - p.booked - p.forecast_extra)
             OVER (PARTITION BY p.place, p.size_type ORDER BY p.week) AS closing
  FROM equipment_plan p JOIN equipment_policy y USING (place, size_type)
)
SELECT DISTINCT ON (place, size_type)
       place, size_type, week AS first_short_week, closing, safety_stock - closing AS boxes_to_send
FROM projected
WHERE closing < safety_stock
ORDER BY place, size_type, week;`, note: 'The result is the demand side of the repositioning problem. Send it to a solver together with the surplus places, lane costs and sailing dates. Store the forecast with a version, so that you can measure later how wrong it was.' }
  ]
});
