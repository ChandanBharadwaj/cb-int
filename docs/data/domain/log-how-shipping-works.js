IA.register({
  track: 'domain',
  slug: 'log-how-shipping-works',
  title: 'How container shipping works',
  tagline: 'A container line runs ships like buses: fixed route, fixed weekday, full or not. It sells a <b>slot</b> on the ship and the use of a <b>box</b>. Almost all of the cost is spent before the first box is loaded, so the whole business turns on two numbers: how full the ship is and what each slot sells for.',
  tldr: {
    problem: 'People who join a shipping project see bookings, voyages and invoices but not why a carrier cancels a sailing, sells a return trip for a quarter of the price, or puts a rival’s boxes on its ship. Without the economics, the data model looks arbitrary: why is the operator not the seller, why are there two capacities, why does a price expire in two weeks?',
    model: 'Four layers. <b>Ships</b> sail a repeating <b>service</b> (a fixed list of ports). Several carriers may <b>share</b> the ships of one service. Each carrier <b>sells</b> its own share of the slots, directly to cargo owners or through forwarders. <b>Terminals, trucks, trains and depots</b> join the sea leg to the customer’s door. Money: revenue is boxes times rate, cost is mostly fixed per voyage, and full ships outbound pay for half-empty ships home.',
    hook: 'A slot that sails empty is worth nothing tomorrow. That one fact explains overbooking, cheap backhaul, blank sailings, alliances and rates that double or halve within months.',
    facts: [
      { v: '2 TEU', l: '= 1 FEU (also written FFE): a forty-foot box takes the space of two twenty-foot boxes. Ship size is quoted in TEU, freight is usually quoted per 40-foot box' },
      { v: '3 + 1', l: 'the east-west line-up since February 2025, still in place in the 2026 sources checked: Gemini, Ocean Alliance and Premier Alliance, plus MSC largely on its own' },
      { v: '25 Apr 2024', l: 'the day the EU’s special competition exemption for liner consortia expired. Sharing ships is still allowed, but each agreement must pass the general antitrust rules' }
    ]
  },
  intro: {
    what: 'A <b>container line</b> (or <b>liner carrier</b>) publishes a schedule and sails it whether or not the ship is full. That is different from <b>tramp</b> shipping, where one customer hires a whole ship for one cargo such as grain, ore or oil, at a price agreed for that trip. In liner shipping thousands of customers share one ship. The product is a <b>slot</b> (a space for one container on one sailing), the loan of an empty <b>container</b>, lifting on and off at each end, and a transport document. Everything else on this page follows from the fact that the ship sails anyway. What happens to one box step by step is in <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>; how it is priced is in <a href="log-pricing-demurrage.html">Freight pricing, surcharges &amp; demurrage</a>.',
    analogy: { icon: '🚌', title: 'A long-distance bus line, not a taxi', text: 'A tramp ship is a taxi: you hire all of it, it goes where you say. A liner is a bus. It leaves on Friday with 5 or 50 passengers and the fuel bill is nearly the same. Morning buses into town are full (headhaul) and the return is half empty (backhaul), so return tickets are cheap. Travel agents buy blocks of seats and resell them (forwarders and NVOCCs). Two bus companies may share one coach and each sell half of the seats (vessel sharing). The empty seat cannot be stored and sold next week.' },
    steps: [
      { t: 'The product: a slot and a box', d: 'The customer pays to move a container from A to B. The carrier usually supplies the container too, so it must also get empty boxes to where exports start. That second problem is a business of its own: <a href="log-containers-equipment.html">Containers &amp; equipment</a>.' },
      { t: 'The unit: TEU and FEU', d: 'A <b>TEU</b> is one twenty-foot box of space. A forty-foot box is 2 TEU or 1 <b>FEU</b>. Example: 3,000 twenty-foot boxes and 4,500 forty-foot boxes are 7,500 containers, 7,500 lifts for a crane, but 3,000 + 9,000 = 12,000 TEU of ship space.' },
      { t: 'The network', d: 'A <b>service</b> is a loop of ports sailed on a fixed weekday. <b>Direct</b>: few ports, straight between two regions. <b>Pendulum</b>: one string swings across two or more trades, for example Asia, Europe, then the US east coast, and back. <b>Hub and spoke</b>: big ships call at a few hubs, small <b>feeders</b> connect the rest. A weekly service with a 70-day round trip needs 70 / 7 = <b>10 ships</b>.' },
      { t: 'The customers', d: 'A <b>shipper</b> sends goods. A <b>BCO</b> (beneficial cargo owner) is the company that owns the cargo, such as a retailer or manufacturer, and buys from the carrier directly. A <b>freight forwarder</b> arranges transport for others. An <b>NVOCC</b> goes further: it has no ships but acts as a carrier towards its customers, with its own bill of lading and price.' },
      { t: 'The sharing', d: 'Weekly sailings with big ships cost more than one carrier can fill, so carriers pool ships in a <b>vessel sharing agreement</b> (VSA). A set of such agreements across many trades is an <b>alliance</b>. Each partner gets slots in proportion to what it puts in and sells them alone, at its own price.' },
      { t: 'The money: mostly fixed cost', d: 'The ship, crew, fuel, port and canal dues are paid per voyage. Only handling and equipment grow with each box. Below a certain fill level the voyage loses money; above it nearly every extra dollar is profit. The widget further down computes that level.' },
      { t: 'The cycle', d: 'Demand moves with trade in weeks. Ships take years to build and last for decades. When rates are high, carriers order ships; they arrive together, later, often into a weaker market. Rates fall until carriers slow down, cancel sailings or scrap. Then it starts again.' },
      { t: 'The systems behind it', d: 'Schedule and network planning feeds <b>booking</b> (is there a slot, is there a box, what is the price). Booking feeds <b>documentation</b>, <b>equipment</b>, <b>stowage</b> and <b>customs filing</b>. Movement events feed <b>tracking</b> and <b>demurrage</b>. All of it feeds <b>invoicing</b> and <b>voyage accounting</b>, which finally says whether the sailing made money.' }
    ],
    widget: 'log-how-shipping-works-intro',
    terms: [
      ['slot', 'Space for one TEU on one sailing. It expires when the ship leaves.'],
      ['nominal / effective capacity', 'Nominal: all container positions on the ship. Effective: what can really be loaded once weight, stability, reefer plugs, dangerous-goods rules and port draught are respected. Effective is always the smaller number.'],
      ['headhaul / backhaul', 'The direction with more cargo and higher rates, and the return direction. From Asia to Europe or the US is headhaul.'],
      ['utilisation (load factor)', 'Loaded TEU divided by offered TEU, per direction. Always ask: of nominal or effective capacity, and are empty boxes counted?'],
      ['slot cost', 'Voyage cost divided by the slots offered. Cost per <b>loaded</b> TEU divides by the slots sold, and is the number that must be earned back.'],
      ['VSA / slot charter / slot exchange', 'VSA: partners each bring ships and share the space. Slot charter: one carrier simply buys space on another’s ship. Slot exchange: two carriers swap space on different services.'],
      ['blank sailing', 'A scheduled sailing that the carrier cancels, usually to remove capacity in a weak week. See <a href="log-vessels-ports.html">Vessels, schedules &amp; port operations</a>.'],
      ['terminal / depot', 'A terminal loads and unloads ships and holds boxes for days. A depot stores and repairs empties.'],
      ['haulier', 'The truck company for the land leg; called drayage in the US. <b>Carrier haulage</b> means the ocean carrier arranges it, <b>merchant haulage</b> means the customer does.'],
      ['port authority', 'The landlord and regulator of the port: channels, berths, safety, port dues. It usually leases the quay to terminal operators.'],
      ['spot / contract rate', 'Spot: a price for shipping in the next days or weeks. Contract: a price agreed for a period, often a year, against a volume promise.'],
      ['integrator', 'A company that sells the whole chain (sea, land, customs, warehouse, sometimes air) as one service, instead of port to port only.']
    ]
  },
  visual: {
    title: 'Does this voyage make money?',
    caption: 'One round trip of one ship, with illustrative costs. Pick a ship size, then move utilisation, rates, fuel price and round-trip days. Watch the margin, the cost per loaded TEU and the fill level at which the voyage breaks even. Try the four market presets first.'
  },
  gotchas: [
    { trap: 'Counting containers, TEU and FEU as if they were the same', why: 'A report says “10,000 containers” and another says “10,000 TEU”. With a mix of 40% twenty-foot and 60% forty-foot boxes, 10,000 containers are 4,000 + 12,000 = 16,000 TEU. Freight per TEU and freight per FEU differ by a factor of two, and several published company figures use FFE.', fix: 'Store the container count and the ISO size type, and derive TEU. Put the unit in the column name (<code>loaded_teu</code>, <code>rate_usd_per_ffe</code>). Never store a bare “volume”.' },
    { trap: 'Using nominal capacity as sellable capacity', why: 'A ship with 14,000 positions may be full at under 12,000 TEU, because heavy boxes use up the weight limit, a shallow port limits the draught, or the empty-looking spaces are unsafe for stability. A system that sells to the nominal number will leave confirmed cargo on the quay.', fix: 'Hold at least two limits per sailing leg: slots and tonnes, plus reefer plugs. A booking must fit all of them. The first SQL query below shows a partner that is over its slot share and its weight share at once.' },
    { trap: 'Thinking an alliance sets prices', why: 'Alliance partners share ships, terminals and schedules. They compete on price and customers, and each issues its own bill of lading. Agreeing prices would be a cartel. Competition authorities watch this closely; in the US, carrier agreements are filed with the Federal Maritime Commission, and in the EU carriers must now assess their agreements under general antitrust rules.', fix: 'Keep the <b>operator</b> of the ship, the <b>contracting carrier</b> of the shipment and the <b>slot owner</b> as three separate fields. Never let one partner’s users see another partner’s customers or rates: access control here is a legal requirement, not a nicety.' },
    { trap: 'Judging the cheap backhaul as a pricing mistake', why: 'In the example on this page the full cost averages about 936 dollars per loaded TEU (686 of voyage cost plus 250 of handling), and the backhaul sells at 500. It looks like a loss. But the ship is sailing home anyway. The backhaul box only adds about 250 of handling cost, so each one contributes 250 towards the fixed cost.', fix: 'Judge a single box on <b>contribution</b> (price minus the cost it adds) and a whole voyage or service on <b>full cost</b>. Show both numbers in the profit report, clearly named. The trap in the other direction is to price everything at contribution: then nobody pays for the ship.' },
    { trap: 'Assuming a bigger ship is always cheaper', why: 'Cost per <b>offered</b> slot falls with size. Cost per <b>loaded</b> slot falls only if the extra slots are filled. With the widget’s figures the 20,000 TEU ship costs about 359 per offered slot against 481 for the 10,000 TEU ship. If both carry the same 14,000 TEU per round trip, the big ship costs about 1,024 per loaded TEU and the small one 686.', fix: 'Compare ships at the volume you can really sell. Large ships also need deep ports, more cranes and more feeder links, and they put more boxes on the quay on one day.' },
    { trap: 'Mixing up a forwarder and an NVOCC', why: 'A pure forwarder is an agent: the customer’s contract of carriage is with the ocean carrier. An NVOCC is itself a carrier on paper: it issues a <b>house</b> bill of lading to its customer and books with the ocean carrier as the shipper on the <b>master</b> bill. One company can be a forwarder on Monday’s shipment and an NVOCC on Tuesday’s.', fix: 'Model the role per shipment, not per company. It decides who is liable, who gets invoiced and which party names the carrier can see (which matters for <a href="sanc-shipping-trade.html">trade compliance</a>).' },
    { trap: 'Reading a freight index as “the price”', why: 'An index is an average of <b>spot</b> prices on certain routes in one week. A large shipper with an annual contract pays something else. The indices also differ from one another: the SCFI covers exports from Shanghai, the Drewry WCI covers a set of major east-west routes per 40-foot box.', fix: 'Store which index, which route, which publication date and which unit. If a contract refers to an index, write the exact name into the rate record.' },
    { trap: 'Quoting a chokepoint’s status from memory', why: 'Routes through Suez, Panama and Hormuz changed several times between 2023 and 2026, sometimes within a week. “Ships avoid the Red Sea” was true, then partly true. An answer without a date sounds out of touch.', fix: 'Say the date. As of <b>December 2026</b> the picture is in the interview section below, with sources. Check carrier advisories, the canal authorities and maritime security notices before you repeat it.' }
  ],
  scenarios: [
    { title: 'The well-filled ship that lost money', symptom: 'Operations reports a good sailing: 90% full on the headhaul, exactly as budgeted. Finance reports a loss of 0.9 million dollars on the same sailing. Both teams say the other system is wrong.', cause: 'Both are right. Utilisation says nothing about price, and headhaul rates had dropped by 10% since the budget. On a voyage where the budget margin was 0.19 million, a 10% cut on 9,000 headhaul TEU at 1,200 takes away 1.08 million and gives a loss of 0.89 million.', fix: 'Report utilisation, average rate and margin <b>side by side, per direction</b>, on the same voyage key. Agree one definition of the voyage in time: from which port and date does the round trip start? Post late costs (port invoices, bunker) to the voyage they belong to, as accruals first and actuals later.' },
    { title: 'Boxes left behind although “the ship had space”', symptom: 'Sixty forty-foot boxes of tiles are confirmed and arrive on time, but are rolled to next week’s ship. The booking screen still shows 700 free TEU on the sailing.', cause: 'The slot count had room; the <b>weight</b> did not. The booking service checked TEU only, and most cargo on that sailing was heavy. The planner found the problem when the verified weights came in.', fix: 'Check bookings against slots <b>and</b> tonnes, using the commodity’s typical weight until the verified gross mass arrives, then re-check. Alert when the forecast weight passes a threshold such as 95%, while there is still time to steer light cargo to the ship.' },
    { title: 'A partner’s customers in the wrong report', symptom: 'After a new vessel sharing agreement starts, a sales dashboard for “volumes on our services” suddenly shows customers nobody recognises. Legal asks for the report to be taken down the same day.', cause: 'The load list for the shared ship contains every partner’s boxes, because the ship operator needs container numbers, weights and hazardous-cargo data for stowage and safety. The dashboard joined that list to the customer dimension without filtering on the contracting carrier. Commercial data of a competitor became visible.', fix: 'Separate the operational view (box, weight, position, danger class) from the commercial view (customer, rate). Filter by contracting carrier in one governed layer, for example with row-level security in Postgres, not in each report. Log who saw the data and tell legal at once.' },
    { title: 'One canal closes and every ETA is wrong', symptom: 'After a security incident a service is sent around the Cape of Good Hope. Transit times grow by more than a week. Customers’ delivery promises, customs filing deadlines, hub connections and empty-box plans all still show the old dates.', cause: 'The route and its transit time had been copied into five systems when each shipment was booked. Changing the voyage did not change the copies.', fix: 'Treat a routing as versioned data owned by one service. Publish a “route changed” event and let every consumer recompute what it derived. Count the ships too: a round trip that grows from 70 to 91 days needs 13 ships instead of 10 to keep a weekly sailing, so the same change also cuts the capacity you can sell.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A 10,000 TEU ship on a 70-day round trip is 90% full outbound at USD 1,200 per TEU and 50% full on the way back at USD 500. What does this print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        long slots = 10_000;                          // effective TEU per direction
        long hhLoaded = slots * 90 / 100, bhLoaded = slots * 50 / 100;
        BigDecimal hhRate = new BigDecimal("1200"), bhRate = new BigDecimal("500");
        BigDecimal perTeu = new BigDecimal("250");    // handling and equipment, only if a box moves

        BigDecimal ship = new BigDecimal("75000").multiply(BigDecimal.valueOf(70));       // 70-day round trip
        BigDecimal bunker = BigDecimal.valueOf(56L * 100 * 600);                          // sea days x t/day x USD/t
        BigDecimal voyage = ship.add(bunker).add(new BigDecimal("1000000"));              // + port and canal dues

        BigDecimal hh = hhRate.subtract(perTeu).multiply(BigDecimal.valueOf(hhLoaded));
        BigDecimal bh = bhRate.subtract(perTeu).multiply(BigDecimal.valueOf(bhLoaded));
        System.out.println("fixed " + voyage.toPlainString() + " result " + hh.add(bh).subtract(voyage).toPlainString());

        BigDecimal needed = voyage.subtract(bh)
            .divide(hhRate.subtract(perTeu), 4, RoundingMode.HALF_UP)
            .multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(slots), 1, RoundingMode.HALF_UP);
        System.out.println("breakeven headhaul utilisation " + needed + "%");

        BigDecimal cut = hhRate.multiply(new BigDecimal("0.10")).multiply(BigDecimal.valueOf(hhLoaded));
        System.out.println("after a 10% rate cut " + hh.add(bh).subtract(voyage).subtract(cut).toBigInteger());
    }
}`, options: ['fixed 9610000 result 190000\nbreakeven headhaul utilisation 88.0%\nafter a 10% rate cut -890000', 'fixed 9610000 result 3690000\nbreakeven headhaul utilisation 59.3%\nafter a 10% rate cut 2610000', 'fixed 9610000 result 190000\nbreakeven headhaul utilisation 72.3%\nafter a 10% rate cut 171000', 'fixed 13110000 result 190000\nbreakeven headhaul utilisation 88.0%\nafter a 10% rate cut -1520000'], answer: 0, run: true, expect: 'fixed 9610000 result 190000\nbreakeven headhaul utilisation 88.0%\nafter a 10% rate cut -890000', explain: 'Fixed cost: ship 75,000 × 70 = 5.25m, bunker 56 × 100 × 600 = 3.36m, ports and canal 1.0m, together 9.61m. Outbound contribution (1,200 − 250) × 9,000 = 8.55m; return (500 − 250) × 5,000 = 1.25m. Result 8.55 + 1.25 − 9.61 = 0.19m. Breakeven: the headhaul must cover 9.61 − 1.25 = 8.36m at 950 per TEU, which is 8,800 TEU or 88.0%. The ship is only two points above breakeven. A 10% rate cut costs 120 × 9,000 = 1.08m and turns the small profit into a loss of 0.89m. The second option forgets handling cost.' },
    { kind: 'predict', q: 'The ship has 14,000 slots and can carry 140,000 tonnes of boxes. Will this mix fit?', code: `import java.util.List;

public class Main {
    record Box(String type, int count, int teuEach, int grossTonnes) {}

    public static void main(String[] a) {
        int nominalTeu = 14_000;          // cells and deck positions
        int cargoDeadweight = 140_000;    // tonnes left for boxes after fuel, ballast and stores
        List<Box> booked = List.of(
            new Box("20ft heavy", 5_000, 1, 20),
            new Box("40ft light", 3_500, 2, 12));
        int teu = booked.stream().mapToInt(b -> b.count() * b.teuEach()).sum();
        int tonnes = booked.stream().mapToInt(b -> b.count() * b.grossTonnes()).sum();
        System.out.println(teu + " TEU " + tonnes + " t");
        System.out.println(teu * 100 / nominalTeu + "% of slots, " + tonnes * 100 / cargoDeadweight + "% of weight");
        System.out.println(teu <= nominalTeu && tonnes <= cargoDeadweight ? "FITS" : "OVERWEIGHT");
        System.out.println("full at " + cargoDeadweight * teu / tonnes + " TEU of this mix");
    }
}`, options: ['12000 TEU 142000 t\n85% of slots, 101% of weight\nOVERWEIGHT\nfull at 11830 TEU of this mix', '8500 TEU 142000 t\n60% of slots, 101% of weight\nOVERWEIGHT\nfull at 8380 TEU of this mix', '12000 TEU 142000 t\n85% of slots, 101% of weight\nFITS\nfull at 14000 TEU of this mix', '12000 TEU 184000 t\n85% of slots, 131% of weight\nOVERWEIGHT\nfull at 9130 TEU of this mix'], answer: 0, run: true, expect: '12000 TEU 142000 t\n85% of slots, 101% of weight\nOVERWEIGHT\nfull at 11830 TEU of this mix', explain: '5,000 + 3,500 × 2 = 12,000 TEU, so 2,000 slots look free. The weight is 5,000 × 20 + 3,500 × 12 = 100,000 + 42,000 = 142,000 tonnes, over the limit. The ship is “full” at 140,000 × 12,000 / 142,000 = 11,830 TEU of this mix. That is why effective capacity depends on what customers ship, and why light cargo is worth attracting when a sailing is heavy. The integer division hides that weight is 101.4%, so round up when you compare against a limit.' },
    { kind: 'predict', q: 'Three partners contribute 5, 4 and 2 ships to a joint service. How are the 14,000 slots of each sailing split?', code: `import java.util.*;

public class Main {
    // Slots on a shared sailing are split by the ships each partner contributes. Largest remainder keeps the total exact.
    static Map<String, Integer> split(int slots, Map<String, Integer> ships) {
        int fleet = ships.values().stream().mapToInt(Integer::intValue).sum();
        Map<String, Integer> out = new LinkedHashMap<>();
        ships.forEach((p, n) -> out.put(p, slots * n / fleet));
        int left = slots - out.values().stream().mapToInt(Integer::intValue).sum();
        ships.keySet().stream()
            .sorted(Comparator.comparingInt((String p) -> slots * ships.get(p) % fleet).reversed())
            .limit(left).forEach(p -> out.merge(p, 1, Integer::sum));
        return out;
    }

    public static void main(String[] a) {
        Map<String, Integer> ships = new LinkedHashMap<>();
        ships.put("Alpha", 5); ships.put("Beta", 4); ships.put("Gamma", 2);
        Map<String, Integer> s = split(14_000, ships);
        System.out.println(s + " = " + s.values().stream().mapToInt(Integer::intValue).sum());
    }
}`, options: ['{Alpha=6363, Beta=5090, Gamma=2545} = 13998', '{Alpha=6364, Beta=5091, Gamma=2545} = 14000', '{Alpha=4667, Beta=4667, Gamma=4666} = 14000', '{Alpha=6365, Beta=5090, Gamma=2545} = 14000'], answer: 1, run: true, expect: '{Alpha=6364, Beta=5091, Gamma=2545} = 14000', explain: '14,000 × 5 / 11 = 6,363.6; × 4 / 11 = 5,090.9; × 2 / 11 = 2,545.5. Rounding down gives 13,998, so two slots are left over. They go to the largest remainders: Beta (10/11) and Alpha (7/11). Gamma has 5/11. Rounding each share on its own can create or lose slots, which later shows up as an overbooked partner. Real agreements add tonnes and reefer plugs, and may settle differences in cash.' },
    { kind: 'concept', q: 'A furniture maker books with company N. N issues a bill of lading in its own name, then books a full container with an ocean carrier and appears as shipper on that carrier’s bill. What is N on this shipment?', options: ['An NVOCC: a carrier towards the furniture maker, a shipper towards the ocean carrier', 'A tramp operator', 'A terminal operator', 'A BCO'], answer: 0, explain: 'N has no ship but takes on the contract of carriage. The furniture maker holds N’s house bill; N holds the ocean carrier’s master bill. The carrier’s customer, and the party it invoices, is N.' },
    { kind: 'concept', q: 'Why do carriers sometimes cancel a sailing (a “blank sailing”) even though some cargo is booked?', options: ['Because customs requires it', 'Because the containers belong to someone else', 'Because an alliance forbids half-full ships', 'Because the voyage cost is mostly fixed: moving the cargo to the next ship saves most of a voyage and keeps capacity from pushing rates down'], answer: 3, explain: 'If two weeks of cargo fit on one ship, skipping a sailing saves fuel, port and canal cost and tightens supply. The price is paid by customers in delay and by planners: every box on the cancelled ship needs a new voyage, new connections and a new ETA.' },
    { kind: 'concept', q: 'Two carriers share a service. Carrier A operates the ship, carrier B sold the slot and issued the bill of lading. Who does the customer claim against for a late box?', options: ['Always carrier A, because it runs the ship', 'Carrier B, its contracting carrier; B and A settle between themselves under the sharing agreement', 'The port authority', 'Both, half each'], answer: 1, explain: 'The contract of carriage is with the carrier that issued the document. The sharing agreement is a separate contract between carriers. So a shipment record needs both the contracting carrier and the operator per leg. (What a customer can actually recover for delay depends on the bill of lading terms and the applicable law.)' },
    { kind: 'concept', q: 'All else equal, what happens to global container capacity when many ships move from a long detour back to a short canal route?', options: ['Nothing, the number of ships is the same', 'It falls, because canals limit ship size', 'Effective capacity rises: each round trip is shorter, so fewer ships give the same weekly service and the rest become available', 'It falls, because fuel is cheaper'], answer: 2, explain: 'Supply is ships times trips. Shorter trips mean more trips. That is why analysts treat a full return to Suez as a supply shock: the detour had absorbed ships, and the return releases them at the time many new ships are also being delivered.' }
  ],
  interview: [
    { q: 'How does a container carrier make money?', a: '<p>It sells space on scheduled ships. Revenue is volume times average rate, plus surcharges and fees. Cost is mostly fixed per voyage: ship, crew, bunker, port and canal dues. A smaller part grows with each box: terminal handling, equipment, inland legs, agents. So profit depends on filling the headhaul at a good rate, getting some contribution from the backhaul, and keeping unit cost low through ship size and speed. In our example a voyage earns 0.19 million at 90% fill and breaks even at 88%. A two-point change in fill or a few percent in rate changes the sign.</p>', fu: 'Then why does a carrier not simply leave the backhaul cargo and return faster?', lvl: 'core' },
    { q: 'What is the difference between liner, tramp and bulk shipping?', a: '<p><b>Liner</b>: published route and schedule, many customers per ship, standard terms, sails full or not. Container ships and most car carriers work this way. <b>Tramp</b>: no fixed schedule, the ship goes where the next cargo is, usually one customer per voyage under a <b>charter party</b> (the hire contract). <b>Bulk</b> describes the cargo (ore, grain, oil), which normally moves by tramp. In systems terms: a liner needs booking, allocation and thousands of documents per voyage; a tramp needs contract, voyage estimate and claims handling for one or a few cargoes. Note one trap: in tramp shipping “demurrage” is paid for delaying the <b>ship</b>; in container shipping it is about the <b>box</b>.</p>', lvl: 'core' },
    { q: 'Who is who in a container shipment?', a: '<ul><li><b>Shipper</b>: sends the goods; <b>consignee</b>: receives them. A <b>BCO</b> is a cargo owner that buys transport for itself.</li><li><b>Freight forwarder</b>: arranges transport as an agent. <b>NVOCC</b>: a carrier on paper without ships.</li><li><b>Ocean carrier</b>: sells the slot, provides the box, issues the master bill.</li><li><b>Terminal operator</b>: moves boxes between ship, yard and gate.</li><li><b>Haulier, rail or barge operator</b>: the land leg.</li><li><b>Depot</b>: stores and repairs empties.</li><li><b>Port authority</b>: runs the harbour itself. <b>Customs</b>: lets goods in and out.</li></ul><p>For each one ask: who is its customer, what does it charge, which event does it see first?</p>', lvl: 'core' },
    { q: 'Explain utilisation, slot cost and breakeven with numbers.', a: '<p>Ship with 10,000 effective TEU each way, voyage cost 9.61 million. <b>Slot cost</b> = 9.61m / 20,000 offered slots = about 481 dollars. <b>Cost per loaded TEU</b> at 9,000 out and 5,000 back = 9.61m / 14,000 = about 686, plus 250 handling. <b>Contribution</b> of one headhaul box at 1,200 is 950; of a backhaul box at 500 it is 250. The backhaul gives 1.25m, so the headhaul must bring 8.36m: 8,800 boxes, or <b>88%</b>. Then name the levers: price, fill, fuel price, days, ship size.</p>', fu: 'The fuel price rises by 50%. What is the new breakeven?', lvl: 'core' },
    { q: 'What is an alliance, and what is the line-up today?', a: '<p>A long-term set of vessel sharing agreements: partners pool ships on the main east-west trades and split the space. According to sources checked in December 2026: <b>Gemini Cooperation</b> (Maersk and Hapag-Lloyd, since 1 February 2025), <b>Ocean Alliance</b> (CMA CGM, COSCO, Evergreen, OOCL, extended in 2024 to 2032), <b>Premier Alliance</b> (ONE, HMM, Yang Ming, since 2025), and <b>MSC</b>, which runs its network largely alone with slot exchanges on some services. The industry reshuffles every few years, so date your answer.</p><p>For systems: one ship carries several carriers’ boxes, schedules and terminals are joint, load lists and stowage plans must be exchanged, and commercial data must stay separate.</p>', lvl: 'core' },
    { q: 'What is the difference between a VSA, a slot charter and a slot exchange?', a: '<p><b>VSA</b>: each partner puts ships into a joint service and gets slots in proportion. <b>Slot charter</b>: a carrier with no ship in the service buys a fixed number of slots, used or not. <b>Slot exchange</b>: two carriers swap space, for example 500 TEU a week on your Asia to Europe loop for 500 on mine. In all three the ship’s operator is not always the seller. A clean model has <code>sailing_leg</code>, <code>slot_allocation(carrier, basis, teu, tonnes)</code> and <code>booking(contracting carrier)</code>, as in the SQL tab. Overbooking is checked per carrier against its own allocation.</p>', lvl: 'deep' },
    { q: 'Why do freight rates swing so much?', a: '<p>Supply cannot react quickly and demand does not react much to price. Ships ordered today arrive in a few years. Freight is a small part of the value of most goods, so shippers pay high rates when space is short. And because a sailing ship’s cost is already spent, carriers accept low rates when space is plentiful. Small imbalances therefore move prices a lot. Shocks add to it: port congestion and long detours take capacity out without any ship being scrapped.</p><p>State in December 2026, from analysts’ reports: ship orders on the books equal roughly 40 to 50% of the existing fleet depending on the source, and forecasts for 2027 show capacity growing faster than demand. Carriers respond with blank sailings, slow steaming, idling and scrapping.</p>', fu: 'How would you see overcapacity building up in the data before rates fall?', lvl: 'deep' },
    { q: 'What are the SCFI and the WCI, and what are they used for?', a: '<p>Both are weekly averages of <b>spot</b> container freight. The <b>SCFI</b> (Shanghai Containerized Freight Index) comes from the Shanghai Shipping Exchange and covers exports from Shanghai to a set of destinations. The <b>WCI</b> (World Container Index) comes from Drewry and is a composite of major east-west routes, per 40-foot box. Uses: market talk, budgeting, and contracts whose rate follows an index. For an engineer: ingest by publication date, never overwrite a published value, keep route and unit, and hold a clear rule for a missing week. How a contract uses an index is in <a href="log-pricing-demurrage.html">Freight pricing</a>.</p>', lvl: 'core' },
    { q: 'What are the main chokepoints, and what is their state?', a: '<p>Status as of <b>December 2026</b>, from public reports:</p><ul><li><b>Suez and the Red Sea</b>: container lines began to avoid them in December 2023 and sailed around the Cape of Good Hope. They returned step by step during 2026, with setbacks. Alphaliner put 63% of Far East to Europe capacity back on the Suez route on 21 October 2026. Further services were moving back in December, one large carrier expects to finish in the first quarter of 2027, and all of it is conditional on security.</li><li><b>Panama Canal</b>: limited by fresh water, not by politics. After a cut in autumn 2026 the authority went back to 34 daily transits and a 15.24 metre (50 foot) draught in the larger locks from 9 November 2026.</li><li><b>Strait of Hormuz</b>: traffic was reported at about 80% below the level before the 2026 conflict in the week of 10 to 16 December 2026. Much Gulf cargo is landed at ports outside the strait and trucked in.</li></ul><p>Then give the general point: a chokepoint changes days, days change ships needed, and ships needed change price.</p>', lvl: 'deep' },
    { q: 'Which KPIs does a carrier watch?', a: '<ul><li><b>Loaded volume</b> (TEU or FFE) and <b>average rate</b> per unit, by trade and direction.</li><li><b>Utilisation</b> on effective capacity.</li><li><b>Unit cost</b> per loaded unit, often shown at a constant fuel price so that management performance is visible.</li><li><b>Schedule reliability</b>: share of arrivals on time.</li><li><b>Contract share</b> of volume, and <b>rolled</b> and <b>no-show</b> bookings.</li><li><b>Container turn time</b> and empty moves.</li><li><b>EBIT margin</b>, <b>fuel and CO₂</b> per unit carried.</li></ul><p>The hard part is one definition each. Utilisation can differ by ten points just by the choice of capacity and by whether empties count.</p>', lvl: 'core' },
    { q: 'How does an integrator differ from a pure ocean carrier?', a: '<p>A pure carrier sells port to port and lives with the freight cycle. An integrator adds trucking, customs, warehousing, air and terminals and tries to sell the managed chain. The hope is steadier income and a closer customer relationship; the risk is thin margins, a new set of skills, and competing with forwarders who are also your ocean customers. Others chose the opposite path and invest in ships and terminals. For systems, integration means a shared customer, a shared shipment identity across legs, and one event timeline from factory to warehouse: see <a href="log-inland-customs-warehouse.html">Inland, customs &amp; warehousing</a>.</p>', lvl: 'deep' },
    { q: 'Draw the systems map of a container carrier.', a: '<ol><li><b>Plan</b>: network design, schedules, vessel and slot allocations.</li><li><b>Sell</b>: customers, contracts, rates, quotes, capacity steering.</li><li><b>Book</b>: checks slot, box, price, credit, compliance. Creates the shipment.</li><li><b>Execute</b>: equipment release, trucking orders, stowage, terminal messages, dangerous-goods checks.</li><li><b>Document</b>: shipping instructions, bill of lading, customs filings.</li><li><b>Track</b>: event store, ETA, exceptions, notifications.</li><li><b>Bill</b>: freight, surcharges, demurrage and detention, disputes.</li><li><b>Account</b>: voyage result, partner settlement, regulatory reports.</li></ol><p>Shared masters: location, vessel, service and voyage, customer, commodity, container type. Most incidents are a changed fact (a voyage, a route) that did not reach a system holding a copy. So publish changes as events and make consumers recompute.</p>', fu: 'Which of these would you build first for a small regional line?', lvl: 'deep' },
    { q: 'Where could an AI agent help in network and capacity decisions, and where not?', a: '<p>Useful: reading carrier advisories, port notices and security bulletins and turning them into structured, <b>dated</b> facts with a link to the source; drafting a summary of which bookings a cancelled sailing touches; answering “why is this sailing overbooked?” by running approved SQL. Not useful: choosing the price or the network from a language model’s intuition. Those are optimisation and forecasting problems with proper models and accountable owners. A safe pattern in Python: tools that only read, output validated against a schema, every claim linked to a document or a query, and a planner who approves any action. Pricing needs extra care: competitors must never feed the same agent confidential rates.</p>', lvl: 'deep' },
    { q: 'Where do the rules and figures on this page come from?', a: '<p><b>How they were checked:</b> by web search in December 2026. Only search extracts were read; the documents themselves were not opened. Cost and rate figures in the examples are invented for teaching. Open the source before you rely on a date or number.</p><ul><li><a href="https://gofreight.com/glossary/ocean-carrier-alliances" target="_blank" rel="noopener">GoFreight: Ocean carrier alliances 2026</a> and <a href="https://www.porttechnology.org/news/ocean-alliance-cements-lead-after-2025-restructuring/" target="_blank" rel="noopener">Port Technology on the 2025 restructuring</a> (alliance members)</li><li><a href="https://competition-policy.ec.europa.eu/system/files/2023-10/2023_EC_communication_CBER_expiry_en.pdf" target="_blank" rel="noopener">European Commission communication on the expiry of the consortia exemption</a> (April 2024)</li><li><a href="https://shipandbunker.com/news/emea/932812-container-lines-shift-63-of-far-east-europe-capacity-back-to-suez-canal-alphaliner" target="_blank" rel="noopener">Ship &amp; Bunker quoting Alphaliner</a> (Suez, 21 October 2026) and <a href="https://container-news.com/maersk-and-hapag-lloyd-return-three-more-gemini-services-to-suez/" target="_blank" rel="noopener">Container News</a> (December 2026)</li><li><a href="https://www.marineinsight.com/panama-canal-raises-daily-transits-to-34-and-restores-50-foot-neopanamax-draft-as-water-levels-recover/" target="_blank" rel="noopener">Marine Insight on the Panama Canal</a> (9 November 2026)</li><li><a href="https://gulfnews.com/world/mena/irgc-harassment-persists-in-hormuz-shipping-remains-subdued-maritime-monitor-says-1.500790651" target="_blank" rel="noopener">Gulf News quoting UKMTO and JMIC</a> (Hormuz, December 2026)</li><li><a href="https://www.spglobal.com/energy/en/news-research/latest-news/shipping/121826-commodities-2027-overcapacity-looms-for-global-container-shipping-in-2027" target="_blank" rel="noopener">S&amp;P Global on 2027 capacity</a> (October 2026 data; other analysts give higher ratios)</li><li><a href="https://www.drewry.co.uk/world-container-index" target="_blank" rel="noopener">Drewry World Container Index</a> and <a href="https://www.dsv.com/en-nl/our-solutions/modes-of-transport/sea-freight/shanghai-containerized-freight-index" target="_blank" rel="noopener">DSV on the SCFI</a></li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Voyage result and breakeven (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** What makes a cost grow? That question decides whether filling one more slot is worth it. */
public sealed interface Cost permits PerDay, PerVoyage, PerLoadedTeu {}
record PerDay(String name, BigDecimal usd, int days) implements Cost {}            // ship, crew, bunker at sea
record PerVoyage(String name, BigDecimal usd) implements Cost {}                   // port calls, canal dues
record PerLoadedTeu(String name, BigDecimal usd) implements Cost {}                // terminal lifts, box, agency

/** One direction of a round trip. Capacity is EFFECTIVE slots, not the number painted in the brochure. */
record Direction(String name, long effectiveTeu, long loadedTeu, BigDecimal ratePerTeu) {
    BigDecimal utilisationPct() {
        return BigDecimal.valueOf(loadedTeu * 100).divide(BigDecimal.valueOf(effectiveTeu), 1, RoundingMode.HALF_UP);
    }
}

record VoyageResult(BigDecimal revenue, BigDecimal fixed, BigDecimal variable, BigDecimal margin,
                    BigDecimal headhaulBreakevenPct) {}

final class VoyageEconomics {
    static VoyageResult evaluate(Direction headhaul, Direction backhaul, List<Cost> costs) {
        BigDecimal fixed = BigDecimal.ZERO, perTeu = BigDecimal.ZERO;
        for (Cost c : costs) switch (c) {
            case PerDay d       -> fixed = fixed.add(d.usd().multiply(BigDecimal.valueOf(d.days())));
            case PerVoyage v    -> fixed = fixed.add(v.usd());
            case PerLoadedTeu t -> perTeu = perTeu.add(t.usd());
        }
        BigDecimal hhBoxes = BigDecimal.valueOf(headhaul.loadedTeu()), bhBoxes = BigDecimal.valueOf(backhaul.loadedTeu());
        BigDecimal revenue = headhaul.ratePerTeu().multiply(hhBoxes).add(backhaul.ratePerTeu().multiply(bhBoxes));
        BigDecimal variable = perTeu.multiply(hhBoxes.add(bhBoxes));

        // Fixed cost that the headhaul must still carry after the backhaul has paid its contribution
        BigDecimal toCover = fixed.subtract(backhaul.ratePerTeu().subtract(perTeu).multiply(bhBoxes));
        BigDecimal contribution = headhaul.ratePerTeu().subtract(perTeu);
        BigDecimal breakeven = contribution.signum() <= 0 ? null       // every extra box loses money: no breakeven
            : toCover.multiply(BigDecimal.valueOf(100))
                .divide(contribution.multiply(BigDecimal.valueOf(headhaul.effectiveTeu())), 1, RoundingMode.HALF_UP);
        return new VoyageResult(revenue, fixed, variable, revenue.subtract(fixed).subtract(variable), breakeven);
    }

    public static void main(String[] args) {
        var out = new Direction("headhaul", 10_000, 9_000, new BigDecimal("1200"));
        var back = new Direction("backhaul", 10_000, 5_000, new BigDecimal("500"));
        System.out.println(evaluate(out, back, List.of(
            new PerDay("ship and crew", new BigDecimal("75000"), 70),
            new PerDay("bunker, 100 t x USD 600", new BigDecimal("60000"), 56),
            new PerVoyage("ports and canal", new BigDecimal("1000000")),
            new PerLoadedTeu("handling and equipment", new BigDecimal("250")))));
        // revenue 13300000, fixed 9610000, variable 3500000, margin 190000, breakeven 88.0
    }
}`, note: 'The sealed <code>Cost</code> type forces the useful question for every cost line: does it grow per day, per voyage or per box? The headhaul breakeven returns <code>null</code> when a box costs more to handle than it pays, because then no fill level helps. All figures are illustrative.' },
    { title: 'Shared slots, bookings and utilisation (Postgres)', lang: 'sql', code: `-- A sailing leg has one capacity in slots AND one in tonnes, divided between the partners that share the ship.
CREATE TABLE sailing_leg (
  leg_id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  service_code  text NOT NULL,
  voyage_no     text NOT NULL,
  operator      text NOT NULL,                    -- who runs the ship, not who sold the slot
  direction     text NOT NULL CHECK (direction IN ('HEADHAUL', 'BACKHAUL')),
  sails_on      date NOT NULL,
  UNIQUE (service_code, voyage_no, direction)
);

CREATE TABLE slot_allocation (
  leg_id     bigint NOT NULL REFERENCES sailing_leg,
  carrier    text NOT NULL,
  basis      text NOT NULL CHECK (basis IN ('VSA', 'SLOT_CHARTER', 'SLOT_EXCHANGE')),
  teu        int  NOT NULL CHECK (teu > 0),
  tonnes     int  NOT NULL CHECK (tonnes > 0),
  PRIMARY KEY (leg_id, carrier, basis)
);

CREATE TABLE booking (
  booking_no  text PRIMARY KEY,
  leg_id      bigint NOT NULL REFERENCES sailing_leg,
  carrier     text NOT NULL,                      -- the contracting carrier
  status      text NOT NULL CHECK (status IN ('CONFIRMED', 'CANCELLED', 'NO_SHOW', 'LOADED')),
  teu         int NOT NULL,
  gross_tonnes int NOT NULL,
  freight_usd numeric(14,2) NOT NULL
);

INSERT INTO sailing_leg (service_code, voyage_no, operator, direction, sails_on) VALUES
  ('AE-DEMO', '646W', 'Alpha', 'HEADHAUL', '2026-11-13'),
  ('AE-DEMO', '646W', 'Alpha', 'BACKHAUL', '2026-12-18');
INSERT INTO slot_allocation VALUES (1, 'Alpha', 'VSA', 6000, 66000), (1, 'Beta', 'VSA', 4000, 44000),
                                   (2, 'Alpha', 'VSA', 6000, 66000), (2, 'Beta', 'VSA', 4000, 44000);
INSERT INTO booking VALUES
  ('B1', 1, 'Alpha', 'CONFIRMED', 3600, 32000, 4320000), ('B2', 1, 'Alpha', 'CONFIRMED', 2700, 36000, 3105000),
  ('B3', 1, 'Beta',  'CONFIRMED', 3800, 30000, 4750000), ('B4', 1, 'Alpha', 'CANCELLED', 500, 5000, 600000),
  ('B5', 2, 'Alpha', 'CONFIRMED', 3000, 45000, 1500000), ('B6', 2, 'Beta',  'CONFIRMED', 1900, 30000, 855000);

-- Per partner and direction: slot and weight utilisation, and freight per loaded TEU.
SELECT l.direction, a.carrier,
       round(100.0 * sum(b.teu) / a.teu, 1)             AS slot_pct,
       round(100.0 * sum(b.gross_tonnes) / a.tonnes, 1) AS weight_pct,
       round(sum(b.freight_usd) / sum(b.teu), 0)        AS usd_per_teu,
       CASE WHEN sum(b.teu) > a.teu OR sum(b.gross_tonnes) > a.tonnes
            THEN 'OVERBOOKED' ELSE 'ok' END             AS state
FROM sailing_leg l
JOIN slot_allocation a USING (leg_id)
JOIN booking b ON b.leg_id = l.leg_id AND b.carrier = a.carrier AND b.status IN ('CONFIRMED', 'LOADED')
GROUP BY l.direction, a.carrier, a.teu, a.tonnes
ORDER BY l.direction DESC, a.carrier;
-- HEADHAUL  Alpha  105.0  103.0  1179  OVERBOOKED
-- HEADHAUL  Beta    95.0   68.2  1250  ok
-- BACKHAUL  Alpha   50.0   68.2   500  ok
-- BACKHAUL  Beta    47.5   68.2   450  ok`, note: 'Tested on PostgreSQL 16. Allocation is per carrier and checked on slots and tonnes. Alpha is 300 TEU and 2,000 tonnes over its share. Beta still has 200 TEU and 14,000 tonnes free on the same ship, but that space is not Alpha’s to sell unless the two agree it.' }
  ]
});
