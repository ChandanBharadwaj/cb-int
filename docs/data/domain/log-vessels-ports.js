IA.register({
  track: 'domain',
  slug: 'log-vessels-ports',
  title: 'Vessels, schedules & port operations',
  tagline: 'A container ship runs like a bus: fixed stops, fixed days, week after week. But this bus needs two months for one round, waits for cranes and tides, and carries thousands of passengers who must change at a hub. One lost day at the first stop travels along the whole route unless someone pays to win it back.',
  tldr: {
    problem: 'A storm holds a ship for 36 hours. That is one event for the ship, but it moves three later port calls, breaks 600 connections at the hub, makes berth plans wrong in six terminals and changes the promised date of thousands of shipments. Whoever sees only “ship late” cannot decide which delay is worth paying for.',
    model: 'A <b>service</b> is a fixed <b>rotation</b> of ports. The <b>proforma</b> schedule is the timetable by design; each <b>voyage</b> gets its own dates, and every new estimate is a new <b>schedule version</b>. Delay moves from call to call and shrinks only by <b>buffer</b> or by <b>recovery</b>: sail faster, drop a port, leave early, cancel a sailing. Inside the port the same logic holds: berth window, cranes, yard, gate.',
    hook: 'For every late ship ask: <b>late against which schedule</b>, <b>how much buffer is left</b>, <b>who misses a connection</b>, and <b>what does an hour cost to buy back</b>?',
    facts: [
      { v: '÷ 7', l: 'ships in a weekly service = round trip in days divided by 7: a 63-day loop needs 9 ships' },
      { v: 'speed³', l: 'rule of thumb for engine power and fuel per day; per mile it is roughly speed², so 10% slower burns about 19% less on the same distance' },
      { v: '40 · 70 · 100%', l: 'share of 2024, 2025 and 2026-onward emissions in scope for which ships must hand in EU ETS allowances' }
    ]
  },
  intro: {
    what: 'Container lines sell a timetable. The same day every week, a ship of the service calls at each port of the loop. Shippers plan factories around it, terminals sell a <b>berth window</b> for it, trucks and trains connect to it. This page explains how that timetable is built, why it breaks, and what planners and their systems do next. Alliances and slot sharing are explained in <a href="log-how-shipping-works.html">How container shipping works</a>.',
    analogy: { icon: '🚌', title: 'The long bus line', text: 'One bus needs 63 minutes for its round, and passengers want a bus every 7 minutes. So the line needs 9 buses. If one is late, more people wait at each stop, boarding takes longer, and it gets later still. The driver can go faster, skip a stop, or close the doors while people are still queuing. Each option helps the people on board and hurts someone else.' },
    steps: [
      { t: 'Design the service', d: 'Choose ports, order, days and ship size. Distance ÷ speed + port hours + buffer gives the round trip; divided by 7 it gives the number of ships. The result is the <b>proforma</b>: “Tuesday berth in port B, 24 hours”.' },
      { t: 'Publish voyages', d: 'For each departure the proforma is turned into real dates, often for months ahead. This is the <b>long-term schedule</b>. A voyage number identifies one trip in one direction; partners in a shared service may each use their own number for it.' },
      { t: 'Update the coastal schedule', d: 'From weeks to hours before arrival, operators send new estimates per port. Weather, queues and port speed all change them. Every change is a new version with a reason.' },
      { t: 'Plan the stowage', d: 'A planner assigns each box a place on the ship: by destination, weight, size, power plug and dangerous goods rules. The terminal gets the plan before arrival.' },
      { t: 'Berth and work the ship', d: 'Pilot and tugs bring the ship in, lines are tied, lashings are opened, cranes discharge and load, papers are closed, the ship leaves. Berth hours depend on moves, cranes and speed per crane.' },
      { t: 'Move boxes through the yard', d: 'Imports wait for trucks or trains, exports wait for their ship, <b>transhipment</b> boxes wait for the next one. A full yard slows down everything, because boxes must be dug out.' },
      { t: 'Recover from delay', d: 'The operator compares options and their costs, decides, publishes a new version, and all others react: terminals, partners, feeders, customer service, customers.' },
      { t: 'Account for emissions', d: 'Fuel used per leg goes into reports and costs: EU emissions trading, FuelEU Maritime, and the ship’s carbon rating.' }
    ],
    widget: 'log-vessels-ports-intro',
    terms: [
      ['rotation', 'The ordered list of ports of a service. A port can appear twice, once on the way out and once on the way back.'],
      ['proforma schedule', 'The design timetable: weekday, hours in port, sea time and buffer per leg. It has no dates.'],
      ['ETA / ETB / ETD', 'Estimated time of arrival (usually pilot station), of berthing, of departure. ATA, ATB, ATD are the actual times. Always say arrival <i>where</i>.'],
      ['berth window', 'The agreed time slot at the quay. A ship that misses it waits for a gap.'],
      ['moves per hour', 'One move is one box lifted on or off. Gross crane rate counts per crane hour; berth productivity counts all cranes per hour at berth.'],
      ['blank sailing', 'A planned departure that is cancelled, or a port left out in one week. Used when demand is low or to reset a late service.'],
      ['port omission', 'The ship skips one port on this voyage. Boxes for it are discharged elsewhere.'],
      ['cut and run', 'The ship leaves before all planned moves are done, to keep its next window.'],
      ['rollover', 'A box booked on one sailing that is carried on a later one.'],
      ['restow', 'Moving a box that is not for this port just to reach another below it. Two lifts without value.'],
      ['BAPLIE', 'The UN/EDIFACT message with the bay plan: which box is in which cell. Cell addresses use bay, row, tier.'],
      ['bunker', 'Ship fuel. It is one of the largest running costs, and speed drives it.']
    ]
  },
  visual: {
    title: 'One late ship, six ports',
    caption: 'Set the delay at the first port and watch it travel around the loop. Then combine recovery actions: hold the feeder at the hub, sail faster on the long leg, cut and run, or omit a port. The bars show hours late per port; the money line compares the cost of the action with the cost of the delay. Distances, boxes and prices are illustrative.'
  },
  gotchas: [
    { trap: 'Measuring reliability against the latest ETA', why: 'If an operator corrects the ETA every day, the last one is nearly always right. Measured that way, a service that is five days late looks perfect.', fix: 'Fix the reference: the long-term schedule or the date promised at booking. Keep all versions, and report accuracy of the ETA (is our estimate good?) separately from reliability (did the ship keep its timetable?).' },
    { trap: 'Storing one ETA column', why: 'Overwriting destroys the history you need for disputes, for learning which ports slip, and for telling the customer what changed.', fix: 'Append versions with source, time received and reason. “Current” is a view. Mark every time as planned, estimated, requested or actual, and store the time zone of the port.' },
    { trap: 'Dividing moves by all cranes', why: '2,400 moves with 4 cranes at 28 an hour looks like 21.4 hours. But cranes cannot stand on top of each other. If one part of the ship has 800 moves, that crane needs 28.6 hours and the ship waits for it.', fix: 'Plan with the <b>longest crane</b>. Spread cargo for one port over several bays when the stowage is made, weeks before.' },
    { trap: 'Treating the cubic rule as exact', why: 'Fuel per day grows with about the third power of speed near the design speed. At low speed measured values are often lower, and weather, hull growth and loading matter. Hotel load and reefer power do not depend on speed at all.', fix: 'Use speed³ for a first estimate and fit a curve per ship from noon reports. Compare the same distance, not the same day: a faster ship also arrives earlier.' },
    { trap: 'Speeding up into a queue', why: 'A ship that burns extra fuel to be six hours early may wait eight hours at anchor because the berth is busy.', fix: 'Ask for a <b>requested time of arrival</b> at the pilot station from the terminal and sail to meet it. This is “just in time arrival”: same berth time, less fuel.' },
    { trap: 'Optimising the ship and forgetting the boxes', why: 'Omitting a port saves the ship two days. The boxes for that port now need another ship, a barge or a truck, a new customs declaration and a new promise to the customer.', fix: 'Compare options by total cost: fuel, port, connections, rebooking, equipment, customer promises. Show the number of shipments behind every option.' },
    { trap: 'Joining on vessel name and voyage number', why: 'Names change and voyage numbers belong to one operator. In a vessel-sharing service the same sailing has several numbers, and import and export at one call may have different ones.', fix: 'Identify the ship by IMO number, give the port call its own id, and keep a table with all partner voyage references. The industry’s Digital Container Shipping Association defines a common universal voyage reference for this.' },
    { trap: 'Quoting last year’s climate rules', why: 'Phase-in shares, limits and the global rule under discussion at the IMO change with dates.', fix: 'Keep rules as data with validity dates, and refresh before an interview or a design. The status here is from December 2026.' }
  ],
  scenarios: [
    { title: 'Everything is green, customers are angry', symptom: 'The dashboard says 96% on time. Complaints about late arrivals doubled.', cause: 'The report compares actual arrival with the last ETA, which is updated until a few hours before berthing.', fix: 'Add the promise at booking as a fixed reference per shipment. Report three numbers: schedule reliability per port call, ETA error by horizon (14, 7, 3 days before), and share of shipments that met the promised date. Explain that the first is about ships, the last about customers.' },
    { title: 'Six hundred boxes miss the feeder', symptom: 'A mainline ship reaches the hub 34 hours late. The feeder left on time. The next one, a week later, is already full.', diagnose: 'The risk was visible five days earlier: the ETA at the hub had passed the latest time for the connection.', cause: 'Connections were checked once at booking, not after each schedule change.', fix: 'On every version compare arrival + transfer time with the cut-off of the next leg. For connections at risk, offer choices early: hold the feeder, use another service, move priority cargo first, deliver by truck. Split a large group over several sailings, since no single one has space.' },
    { title: 'Two boxes in one cell', symptom: 'The terminal rejects the bay plan: two containers in the same place, and a reefer in a cell without a plug.', cause: 'The planner’s change after a late cancellation was exported as a partial file, and the old plan was still loaded.', fix: 'Validate the plan as a set before sending: one box per cell, 40-foot over the right bays, plug present, stack weight, dangerous goods distances. Version the plan and send a full replacement with a sequence number that the receiver checks.' },
    { title: 'The rebooking storm', symptom: 'A blank sailing is announced. Within ten minutes the system sends 9,000 rebooking requests, fills the next ship with low-priority cargo and mails some customers three times.', cause: 'Each booking reacted alone to the event, first come first served, and retries were not idempotent.', fix: 'Treat a disruption as one <b>case</b>. Collect the affected shipments, calculate one plan for all of them with priorities and space, let a person approve it, then execute with an idempotency key per shipment and plan version. One message per customer, sent after the plan is final.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A loop is 20,640 nautical miles. Port stays and buffers take 222 hours. How many ships does a weekly service need at 14, 16 and 20 knots?', code: `public class Main {
    static int ships(double miles, double knots, double portAndBufferHours) {
        double days = (miles / knots + portAndBufferHours) / 24;
        return (int) Math.ceil(days / 7 - 1e-9);
    }
    public static void main(String[] a) {
        for (int v : new int[] { 14, 16, 20 })
            System.out.print(ships(20_640, v, 222) + " ");
        System.out.println();
    }
}`, options: ['11 9 8', '10 9 7', '9 8 6', '11 10 8'], answer: 0, run: true, expect: '11 9 8', explain: 'At 16 knots: 1,290 + 222 = 1,512 hours = 63 days = 9 ships. At 14 knots it takes 70.7 days, which needs 11 ships, because the day of the week must not move. At 20 knots 52.3 days fit in 8. Slow steaming saves fuel but needs more ships and more containers. In real life the speed is set so that the loop fits a whole number of weeks.' },
    { kind: 'predict', q: 'A ship burns 150 tonnes a day at 18 knots. The leg is 8,000 miles. Use the cubic rule to compare 18 and 15 knots. What is printed?', code: `import java.util.Locale;

public class Main {
    static double tonnes(double miles, double v) {
        double perDay = 150 * Math.pow(v / 18, 3);
        return perDay * miles / v / 24;
    }
    public static void main(String[] a) {
        double fast = tonnes(8_000, 18), slow = tonnes(8_000, 15);
        double extraDays = 8_000 / 15.0 / 24 - 8_000 / 18.0 / 24;
        System.out.printf(Locale.ROOT, "%.0f %.0f %.1f%% %.1f days%n", fast, slow, 100 * (1 - slow / fast), extraDays);
    }
}`, options: ['2778 1608 42.1% 3.7 days', '2778 2315 16.7% 3.7 days', '2778 1929 30.6% 3.7 days', '2778 1929 42.1% 0.0 days'], answer: 2, run: true, expect: '2778 1929 30.6% 3.7 days', explain: 'Per day the fuel falls by 42% ((15/18)³ = 0.579), but the trip takes longer. Over the same distance the factor is (15/18)² = 0.694, so 30.6% less. The answer 42.1% is the common mistake: comparing days instead of voyages.' },
    { kind: 'predict', q: 'Eight port calls: deviation from the long-term schedule, and deviation from the last ETA, in hours. On time means within 24 hours either side here. What is printed?', code: `import java.util.Arrays;

public class Main {
    static long onTimePct(int[] hours) {
        long ok = Arrays.stream(hours).filter(h -> Math.abs(h) <= 24).count();
        return 100 * ok / hours.length;
    }
    public static void main(String[] a) {
        int[] vsSchedule = { -6, 4, 30, 12, 50, 20, 26, -30 };
        int[] vsLastEta  = {  1, 0,  3, -2,  5,  1, -4,   2 };
        System.out.println(onTimePct(vsSchedule) + "% " + onTimePct(vsLastEta) + "%");
    }
}`, options: ['50% 100%', '62% 100%', '50% 50%', '37% 87%'], answer: 0, run: true, expect: '50% 100%', explain: 'Against the schedule only −6, 4, 12 and 20 are inside the window: 4 of 8. Against the last ETA all eight are. Same ships, same week, two very different reports. Published indices usually count a call as on time within one calendar day of the scheduled date, so always ask for the reference schedule and the window before comparing percentages.' },
    { kind: 'predict', q: 'Four cranes make 28 moves an hour each. The ship’s work is split by hatch as shown. What does the simple average say, and how long does the ship really stay?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        int[] movesPerCrane = { 800, 650, 550, 400 };
        int total = Arrays.stream(movesPerCrane).sum();
        double average = total / (28.0 * movesPerCrane.length);
        double real = Arrays.stream(movesPerCrane).max().getAsInt() / 28.0;
        System.out.printf(Locale.ROOT, "%.1f h, %.1f h, %.0f moves per berth hour%n", average, real, total / real);
    }
}`, options: ['21.4 h, 21.4 h, 112 moves per berth hour', '21.4 h, 28.6 h, 84 moves per berth hour', '28.6 h, 21.4 h, 112 moves per berth hour', '21.4 h, 28.6 h, 112 moves per berth hour'], answer: 1, run: true, expect: '21.4 h, 28.6 h, 84 moves per berth hour', explain: 'The hatch with 800 moves needs 800 ÷ 28 = 28.6 hours, whatever the others do. The berth sees 84 moves an hour, not 112. Moving 200 moves from the first crane to the last (600, 650, 550, 600) would cut the stay to 23.2 hours. This is a stowage decision made in earlier ports.' },
    { kind: 'predict', q: 'Boxes are stacked bottom to top; each number is the port where the box leaves. How many boxes must be lifted only to reach others, for a bad and a good stack?', code: `import java.util.*;

public class Main {
    static int restows(Integer... bottomToTop) {
        List<Integer> stack = new ArrayList<>(List.of(bottomToTop));
        int count = 0;
        for (int port = 1; port <= 3; port++) {
            int lowest = stack.indexOf(port);
            if (lowest < 0) continue;
            for (int i = lowest; i < stack.size(); i++) if (stack.get(i) != port) count++;
            final int p = port;
            stack.removeIf(x -> x == p);         // the others go back in the same order
        }
        return count;
    }
    public static void main(String[] a) {
        System.out.println(restows(2, 1, 3, 1) + " " + restows(3, 2, 1, 1));
    }
}`, options: ['1 0', '2 0', '3 1', '2 1'], answer: 1, run: true, expect: '2 0', explain: 'At port 1 the box for port 3 stands on a box for port 1: one restow. It goes back on top of the box for port 2, so it is lifted again at port 2: two in total. The good stack has the last port at the bottom. Weight pulls the other way: heavy boxes should be low, so real planning balances both.' },
    { kind: 'predict', q: 'A voyage from Asia to the EU burns 2,000 tonnes of heavy fuel oil. Only half of a voyage from outside the EU counts. What must be handed in for 2024, 2025 and 2026 emissions, CO₂ only?', code: `import java.math.BigDecimal;

public class Main {
    public static void main(String[] a) {
        BigDecimal co2 = new BigDecimal("2000").multiply(new BigDecimal("3.114"));   // t CO2 per t HFO
        BigDecimal inScope = co2.multiply(new BigDecimal("0.50"));
        for (String phase : new String[] { "0.40", "0.70", "1.00" })
            System.out.print(inScope.multiply(new BigDecimal(phase)).stripTrailingZeros().toPlainString() + " ");
        System.out.println();
    }
}`, options: ['2491.2 4359.6 6228', '1245.6 2179.8 3114', '1245.6 1245.6 1245.6', '3114 3114 3114'], answer: 1, run: true, expect: '1245.6 2179.8 3114', explain: '2,000 × 3.114 = 6,228 tonnes CO₂; half is in scope: 3,114. The phase-in takes 40% of 2024 emissions, 70% of 2025 and 100% from 2026. One allowance covers one tonne. At an assumed €75 the last one is €233,550. From 2026 methane and nitrous oxide are added too, so the true number is a little higher. Voyages between EU ports count in full.' },
    { kind: 'concept', q: 'A bay plan shows a 40-foot box at 034-07-82. What does this tell you?', options: ['34th container, weight class 7, port 82', 'Bay 34 (even, so a 40-foot position), row 07 on the starboard side, tier 82 on deck', 'Crane 34, row 07, hour 82', 'Deck 34, bay 7, slot 82'], answer: 1, explain: 'Bays are counted from bow to stern: odd numbers for 20-foot positions, even numbers for 40-foot. Rows count from the centre, odd to starboard and even to port. Tiers in the hold are low even numbers; on deck they traditionally start at 82. Very large ships with many tiers may start at 72, so read the ship’s own profile and do not hard-code it.' },
    { kind: 'concept', q: 'A ship is 40 hours late at the first of six ports. Buffers on the next legs are 2, 4 and 20 hours, and nobody takes action. How late is it after these three legs?', options: ['40 hours; delay does not change', '14 hours', 'On time, because the operator will speed up', '66 hours'], answer: 1, explain: '40 − 2 − 4 − 20 = 14. Buffer is the only free recovery, and most of it sits on the long sea leg. A hub just before that leg suffers most: there the ship is still 34 hours late. That is why operators place buffer, and sometimes a flexible port order, before critical connections.' }
  ],
  interview: [
    { q: 'How is a liner schedule built?', a: '<p>Start with the cargo: which ports, which days, which transit times customers pay for. Then calculate: distance ÷ speed, plus port hours, plus buffer, gives the round trip. For a weekly service, <b>ships = round trip in days ÷ 7</b>. Our loop: 1,290 sea hours + 172 port hours + 50 buffer hours = 1,512 hours = 63 days = 9 ships.</p><p>Then negotiate berth windows so that they match the days, and check limits such as depth, tides, crane size and canal slots. The result is the proforma. Voyages with real dates are generated from it.</p>', lvl: 'core' },
    { q: 'Proforma, long-term schedule, coastal schedule: what is the difference?', a: '<ul><li><b>Proforma</b>: the design, in weekdays and hours, without dates.</li><li><b>Long-term schedule</b>: dates per voyage and port, published for booking.</li><li><b>Coastal schedule</b>: the current operational estimate per call, updated until the ship has left.</li></ul><p>All three are needed at the same time. The proforma explains the plan, the long-term schedule is the promise and the basis for reliability, the coastal schedule runs the operation. A data model with one ETA field loses two of them.</p>', lvl: 'core' },
    { q: 'How do you define schedule reliability?', a: '<p>The share of port calls that arrive within an agreed window of a <b>fixed</b> reference schedule. Common public indices use one calendar day around the scheduled date. Ten calls, six inside the window: 60%.</p><p>Always state the reference, the window, the event (pilot station or berth) and what happens to omitted ports and blank sailings. If cancelled calls are left out, cancelling improves the figure. Add the average delay of the late ones, because 60% with one day late is a very different service from 60% with six days late.</p>', fu: 'Which number would you show a shipper, and which a network planner?', lvl: 'core' },
    { q: 'A ship is two days late. What are the options?', a: '<table class="t rg"><tr><th>Option</th><th>Wins</th><th>Costs</th></tr><tr><td>Use buffer</td><td>hours, free</td><td>may be too late for the hub</td></tr><tr><td>Speed up</td><td>10 to 60 h on a long leg</td><td>fuel and emissions, rising steeply</td></tr><tr><td>Cut and run</td><td>part of a port stay</td><td>boxes left behind</td></tr><tr><td>Omit a port</td><td>stay plus detour</td><td>rerouting its cargo, both ways</td></tr><tr><td>Swap port order</td><td>keeps one key window</td><td>other port gets later; stowage must allow it</td></tr><tr><td>Blank the next sailing</td><td>resets the service</td><td>a week of capacity</td></tr></table><p>The right choice depends on the number and value of the boxes at each port, not on the ship alone. The widget above lets you test this.</p>', lvl: 'core' },
    { q: 'Walk me through a port call.', a: '<p>The operator sends the ETA; the terminal confirms or changes the berth window. The ship arrives at the pilot station (or waits at anchor), a pilot boards, tugs help, and the first line ashore marks berthing. Lashings are opened, cranes start. Discharge and loading overlap, bunkers and stores may come aboard. The last box is on, the ship is lashed, papers are complete, the pilot boards again, and the ship leaves.</p><p>Useful numbers: waiting time before berth, idle time before the first lift, gross crane rate, berth moves per hour, idle time after the last lift. Often the hours without crane work are easier to save than crane speed.</p>', lvl: 'core' },
    { q: 'What makes a stowage plan good?', a: '<p>Hard rules first: the ship must be <b>stable</b> and strong enough, stack weights inside limits, reefers at plugs, dangerous goods apart as required, 20-foot and 40-foot in allowed positions, sight from the bridge. Then the goals: few <b>restows</b>, work spread evenly over cranes, space kept for later ports.</p><p>It is a combinatorial problem solved in two steps: a master plan assigns groups of boxes to blocks, a detail plan assigns boxes to cells. Software proposes, planner and ship’s officer check. The result travels as a BAPLIE message (SMDG publishes the implementation guide).</p>', lvl: 'deep' },
    { q: 'How does transhipment work, and what is a rollover?', a: '<p>A hub lets a line serve many small ports without direct ships. The box is discharged, waits in the yard, and is loaded on a second ship. The connection is safe if <b>arrival + time to discharge and move ≤ cut-off of the next ship</b>. If not, or if the next ship is full, the box is <b>rolled</b> to a later sailing.</p><p>Example: arrival Monday 08:00, 24 hours to discharge and move, feeder cut-off Wednesday 14:00. Slack is 30 hours. A 34-hour delay breaks it. Systems should store the slack per connection, recalculate at every ETA change and sort by it.</p>', fu: 'The feeder can wait 6 hours. Who decides and what do they need to see?', lvl: 'deep' },
    { q: 'Why do ports congest, and what helps?', a: '<p>Ships arrive in bunches, not evenly. The yard fills because imports are not collected or exports come too early. As density rises, cranes must dig out boxes, each move takes longer, the ship stays longer, the next one waits. It feeds itself.</p><p>Tools: agreed windows, limits on early export delivery, <b>truck appointments</b> that spread the gate load, higher storage tariffs (see <a href="log-pricing-demurrage.html">demurrage</a>), moving imports to an inland depot, rail and barge, extra shifts. For data: yard density, dwell time by type, truck turn time and ships at anchor are the early signals. An appointment system is a small booking engine: capacity per time slot, reservation, no-show, late arrival, with idempotent requests.</p>', lvl: 'deep' },
    { q: 'Explain slow steaming as a business decision.', a: '<p>Power needs roughly speed cubed. From 18 to 15 knots, fuel per day falls 42% and fuel for the same distance about 31%. But the round trip gets longer, so the weekly service needs more ships, more containers are at sea, and cargo owners finance their stock for longer.</p><p>So it pays when fuel or emission allowances are expensive and ships are cheap or idle. It also absorbs spare ships when there are too many. Speed is therefore a capacity tool, not only a cost tool. At low engine load there are technical limits as well.</p>', lvl: 'deep' },
    { q: 'Which emission rules matter for a container ship calling in Europe?', a: '<p>Status December 2026, for ships from 5,000 gross tonnage:</p><ul><li><b>EU ETS</b>: allowances for 100% of emissions on voyages between EEA ports and at berth there, 50% on voyages to or from outside. Phase-in 40% of 2024, 70% of 2025, 100% from 2026; methane and nitrous oxide count from 2026. Allowances are due by 30 September of the next year.</li><li><b>FuelEU Maritime</b>: limits the greenhouse gas intensity of the <i>energy</i> used, well to wake. Reference 91.16 g CO₂e per MJ, minus 2% from 2025, 6% from 2030, up to 80% from 2050. So the 2025 limit is 91.16 × 0.98 = 89.34. Ships may bank, borrow or pool a surplus; a remaining deficit costs a penalty.</li><li><b>IMO rules</b>: EEXI, a one-time technical efficiency requirement for the ship, and CII, a yearly rating from A to E. The CII reduction factor is 11% for 2026 against 2019 and rises to 21.5% in 2030. Three years of D or one E requires a corrective plan.</li></ul><p>In short: ETS prices tonnes, FuelEU limits fuel quality, CII rates operation.</p>', fu: 'How would you charge the ETS cost to a single shipment, and what would you show the customer?', lvl: 'deep' },
    { q: 'What is the status of the IMO Net-Zero Framework?', a: '<p>As of December 2026 it is <b>not adopted</b>. The framework combines a global fuel standard with a price on emissions. It was approved in April 2025. In October 2025 the adoption vote was adjourned for a year. The committee session that ended on 4 December 2026 (MEPC 85) again closed without adoption; reports speak of work on a revised text and a possible decision in late 2027.</p><p>So build for the EU rules that apply now, keep rule sets configurable, and do not present the global one as law. Check the IMO’s site before you quote a date.</p>', lvl: 'deep' },
    { q: 'Design the software for a schedule disruption.', a: '<ol><li><b>Detect</b>: a new schedule version arrives as an event, with idempotent import.</li><li><b>Assess</b>: walk the graph from port call to connections, boxes, shipments, promised dates, truck and train plans. Store the list as one disruption case.</li><li><b>Generate options</b>: ship actions and cargo actions, each with cost, space and time.</li><li><b>Optimise</b>: assign shipments to sailings with limited space. Weights: priority cargo, reefers, dangerous goods, contract promises. Keep the plan stable.</li><li><b>Approve</b>: a planner sees the plan, the reason and the effect, can change single lines, and signs. Record who and which version.</li><li><b>Execute</b>: a saga with one step per system, compensation if a booking fails, one customer message at the end.</li></ol><p>An AI agent can read port notices, explain an option and draft messages. The space calculation and the state changes stay in tested code. <a href="ret-omnichannel-orders.html">Omnichannel orders</a> uses the same saga pattern.</p>', fu: 'While the planner looks at the proposal, the ETA changes again. What do you do with the approval?', lvl: 'deep' },
    { q: 'Which standards should I know by name?', a: '<p><b>UN/EDIFACT</b> messages: BAPLIE (bay plan), COPRAR (load or discharge order), COARRI (what was lifted), CODECO (gate moves), BERMAN (berth management). <b>UN/LOCODE</b> for ports and <b>IMO number</b> for ships. <b>DCSA</b>: API standards for commercial and operational vessel schedules, port call events, and track and trace. <b>IMO</b>: just-in-time arrival guidance and the data definitions for planned, requested, estimated and actual times.</p><p>The mapping work is always the same: agree on event, place, time type and identifier before you agree on the transport format. More in <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>.</p>', lvl: 'core' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026 through web search. I saw <b>search extracts, not the full documents</b>. Distances, prices and box counts in the examples are invented.</p><ul><li><a href="https://climate.ec.europa.eu/areas-action/transport-decarbonisation/reducing-emissions-shipping-sector/faq-maritime-transport-eu-emissions-trading-system-ets_en" target="_blank" rel="noopener">European Commission: FAQ maritime transport in the EU ETS</a> and <a href="https://www.emsa.europa.eu/reducing-emissions/extension-ets/faq-extension-ets.html" target="_blank" rel="noopener">EMSA: FAQ</a>.</li><li><a href="https://transport.ec.europa.eu/transport-modes/maritime/decarbonising-maritime-transport-fueleu-maritime_en" target="_blank" rel="noopener">European Commission: FuelEU Maritime</a> and <a href="https://observatory.clean-hydrogen.europa.eu/eu-policy/fueleu-maritime" target="_blank" rel="noopener">EU hydrogen observatory: target table</a>.</li><li><a href="https://www.imo.org/en/mediacentre/meetingsummaries/pages/mepc-83rd-session.aspx" target="_blank" rel="noopener">IMO: MEPC 83 summary</a> (CII factors 2027 to 2030) and <a href="https://imo.org/en/MediaCentre/HotTopics/Pages/EEXI-CII-FAQ.aspx" target="_blank" rel="noopener">IMO: EEXI and CII FAQ</a>.</li><li>Net-Zero Framework: <a href="https://www.imo.org/en/mediacentre/pressbriefings/pages/imo-net-zero-shipping-talks-to-resume-in-2026.aspx" target="_blank" rel="noopener">IMO, October 2025</a>; <a href="https://dieselnet.com/news/2026/12imo.php" target="_blank" rel="noopener">DieselNet, December 2026</a>; <a href="https://www.rivieramm.com/news-content-hub/real-progress-and-increased-risk-imo-postpones-net-zero-climate-framework-for-a-second-time-90789" target="_blank" rel="noopener">Riviera, December 2026</a>. I did not find the IMO’s own summary of MEPC 85.</li><li><a href="https://greenvoyage2050.imo.org/technology/speed-management/" target="_blank" rel="noopener">IMO GreenVoyage2050: speed management</a> (cubic rule of thumb). Studies on real ships often find a lower exponent.</li><li><a href="https://www.tradlinx.com/blog/posts/which-schedule-reliability-number-can-shippers-trust" target="_blank" rel="noopener">Tradlinx: comparing reliability numbers</a>.</li><li><a href="https://smdg.org/documents/edifact-migs-message-implementation-guidelines/ship-planning" target="_blank" rel="noopener">SMDG: BAPLIE guides</a> and <a href="https://dcsa.org/standards/port-call" target="_blank" rel="noopener">DCSA: Port Call standard</a>.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Propagate a delay and compare recovery options (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.util.*;

record Call(String port, double seaHoursIn, double bufferIn, double portHours, int boxes) {}
record Estimate(String port, double hoursLate) {}

sealed interface Recovery permits SpeedUp, CutAndRun, Omit {}
record SpeedUp(String toPort, double newKnots, double plannedKnots) implements Recovery {}
record CutAndRun(String port, double hoursSaved) implements Recovery {}
record Omit(String port, double detourHoursSaved) implements Recovery {}

record Option(String label, List<Recovery> actions, BigDecimal actionCost) {}
record Outcome(Option option, List<Estimate> estimates, BigDecimal totalCost) {}

final class DelayModel {
    /** Delay in hours at every call. It never goes below zero: an early ship waits for its berth window. */
    static List<Estimate> propagate(List<Call> calls, double initialDelay, List<Recovery> actions) {
        List<Estimate> out = new ArrayList<>();
        double late = initialDelay;
        for (int i = 0; i < calls.size(); i++) {
            Call c = calls.get(i);
            if (i > 0) late -= c.bufferIn();
            boolean omitted = false;
            for (Recovery r : actions) {
                late -= switch (r) {
                    case SpeedUp s when s.toPort().equals(c.port()) ->
                        c.seaHoursIn() * (1 - s.plannedKnots() / s.newKnots());
                    case Omit o when o.port().equals(c.port()) -> c.portHours() + o.detourHoursSaved();
                    default -> 0;
                };
                if (r instanceof Omit o && o.port().equals(c.port())) omitted = true;
            }
            late = Math.max(0, late);
            if (!omitted) out.add(new Estimate(c.port(), late));
            for (Recovery r : actions)                               // leaves early: helps the NEXT port
                if (r instanceof CutAndRun k && k.port().equals(c.port())) late -= k.hoursSaved();
        }
        return out;
    }

    /** Rank by total cost. The planner sees all options, not only the winner. */
    static List<Outcome> compare(List<Call> calls, double delay, List<Option> options, BigDecimal perBoxDay) {
        Map<String, Integer> boxes = new HashMap<>();
        calls.forEach(c -> boxes.merge(c.port(), c.boxes(), Integer::sum));
        List<Outcome> out = new ArrayList<>();
        for (Option o : options) {
            List<Estimate> est = propagate(calls, delay, o.actions());
            BigDecimal cost = o.actionCost();
            for (Estimate e : est)
                cost = cost.add(perBoxDay.multiply(BigDecimal.valueOf(boxes.get(e.port()) * e.hoursLate() / 24)));
            out.add(new Outcome(o, est, cost.setScale(0, java.math.RoundingMode.HALF_UP)));
        }
        out.sort(Comparator.comparing(Outcome::totalCost));
        return out;
    }
}`, note: 'Hours are double, money is BigDecimal. Boxes of an omitted port are not in the estimates, so their rerouting must be inside the action cost, or omission looks free. If a rotation calls at one port twice, use the call id as key instead of the port.' },
    { title: 'Schedule versions, reliability and connections at risk (Postgres)', lang: 'sql', code: `CREATE TABLE port_call (
  call_id        bigint PRIMARY KEY,
  vessel_imo     char(7) NOT NULL,
  service        text NOT NULL,
  port           char(5) NOT NULL,
  scheduled_arr  timestamptz NOT NULL,      -- long-term schedule: never updated
  status         text NOT NULL CHECK (status IN ('PLANNED','ARRIVED','DEPARTED','OMITTED'))
);
CREATE TABLE call_time (                    -- append only
  call_id     bigint NOT NULL REFERENCES port_call,
  event       text NOT NULL CHECK (event IN ('ARRIVAL','DEPARTURE','LOAD_CUTOFF')),
  kind        text NOT NULL CHECK (kind IN ('ESTIMATED','ACTUAL')),
  at          timestamptz NOT NULL,
  received_at timestamptz NOT NULL,
  source      text NOT NULL,
  reason      text,
  PRIMARY KEY (call_id, event, received_at, source)
);
CREATE TABLE connection (
  box_group      text PRIMARY KEY,
  from_call      bigint NOT NULL REFERENCES port_call,
  to_call        bigint NOT NULL REFERENCES port_call,
  boxes          int NOT NULL,
  transfer_hours int NOT NULL               -- discharge + yard + move to the next ship
);

-- An actual time beats every estimate; otherwise the newest message wins.
CREATE VIEW current_time_of AS
SELECT DISTINCT ON (call_id, event) call_id, event, kind, at
FROM call_time
ORDER BY call_id, event, (kind = 'ACTUAL') DESC, received_at DESC;

-- Reliability per service. Omitted calls count as not on time.
SELECT p.service, count(*) AS calls,
       round(100.0 * count(*) FILTER (WHERE p.status <> 'OMITTED'
             AND abs(extract(epoch FROM t.at - p.scheduled_arr)) <= 86400) / count(*), 1) AS on_time_pct,
       round((avg(extract(epoch FROM t.at - p.scheduled_arr) / 3600)
             FILTER (WHERE t.at > p.scheduled_arr + interval '1 day'))::numeric, 1) AS avg_hours_late_when_late
FROM port_call p
LEFT JOIN current_time_of t ON t.call_id = p.call_id AND t.event = 'ARRIVAL' AND t.kind = 'ACTUAL'
WHERE p.status = 'OMITTED' OR t.at IS NOT NULL
GROUP BY p.service;

-- Which connections break? Smallest slack first.
SELECT c.box_group, c.boxes,
       round(extract(epoch FROM cut.at - (arr.at + make_interval(hours => c.transfer_hours))) / 3600, 1) AS slack_hours
FROM connection c
JOIN current_time_of arr ON arr.call_id = c.from_call AND arr.event = 'ARRIVAL'
JOIN current_time_of cut ON cut.call_id = c.to_call   AND cut.event = 'LOAD_CUTOFF'
WHERE cut.at < arr.at + make_interval(hours => c.transfer_hours + 12)   -- broken, or less than 12 h of slack
ORDER BY slack_hours;`, note: 'Counting omitted calls as failures is a choice; write it down next to the number. Run the last query after every new schedule version, not once a night.' },
    { title: 'A rebooking plan that a person approves (Java 21)', lang: 'java', code: `import java.time.Instant;
import java.util.*;

record Shipment(String id, int teu, int priority, boolean reefer, Instant promised) {}
record Sailing(String id, Instant arrival, int freeTeu, int freePlugs) {}
record Assignment(String shipmentId, String sailingId, boolean promiseKept) {}

record RebookingPlan(String caseId, long scheduleVersion, List<Assignment> assignments,
                     List<String> unplaced, Status status, String approvedBy) {
    enum Status { PROPOSED, APPROVED, EXECUTED, SUPERSEDED }

    /** An approval is only valid for the schedule the planner saw. */
    RebookingPlan approve(String user, long currentScheduleVersion) {
        if (status != Status.PROPOSED) throw new IllegalStateException("plan is " + status);
        if (scheduleVersion != currentScheduleVersion)
            throw new IllegalStateException("schedule changed to version " + currentScheduleVersion + ": recalculate");
        return new RebookingPlan(caseId, scheduleVersion, assignments, unplaced, Status.APPROVED, user);
    }

    /** Same case, version and shipment: same key. A retry cannot book twice. */
    String idempotencyKey(String shipmentId) { return caseId + ":" + scheduleVersion + ":" + shipmentId; }
}

final class Rebooker {
    /** Baseline: important and urgent first, earliest sailing that fits. A solver can replace it later. */
    static RebookingPlan propose(String caseId, long version, List<Shipment> shipments, List<Sailing> sailings) {
        Map<String, int[]> free = new HashMap<>();
        sailings.forEach(s -> free.put(s.id(), new int[] { s.freeTeu(), s.freePlugs() }));
        List<Sailing> byArrival = sailings.stream().sorted(Comparator.comparing(Sailing::arrival)).toList();
        List<Shipment> order = shipments.stream()
            .sorted(Comparator.comparingInt(Shipment::priority).thenComparing(Shipment::promised).thenComparing(Shipment::id))
            .toList();
        List<Assignment> done = new ArrayList<>();
        List<String> open = new ArrayList<>();
        for (Shipment s : order) {
            Optional<Sailing> hit = byArrival.stream().filter(v -> {
                int[] f = free.get(v.id());
                return f[0] >= s.teu() && (!s.reefer() || f[1] >= 1);
            }).findFirst();
            if (hit.isEmpty()) { open.add(s.id()); continue; }
            Sailing v = hit.get();
            free.get(v.id())[0] -= s.teu();
            if (s.reefer()) free.get(v.id())[1] -= 1;
            done.add(new Assignment(s.id(), v.id(), !v.arrival().isAfter(s.promised())));
        }
        return new RebookingPlan(caseId, version, List.copyOf(done), List.copyOf(open),
                                 RebookingPlan.Status.PROPOSED, null);
    }
}`, note: 'For simplicity a reefer shipment is one box and needs one plug. The simple rule gives planners something they can check by hand; keep it as a comparison when you introduce an optimiser. Unplaced shipments are shown, never dropped.' }
  ]
});
