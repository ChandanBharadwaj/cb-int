IA.register({
  track: 'domain',
  slug: 'log-shipment-lifecycle',
  title: 'Shipment lifecycle, documents & tracking',
  tagline: 'One order from a factory becomes a booking, several containers, one or more bills of lading and a few dozen events from different companies. The events arrive late, twice, in the wrong order and in different time zones. The job is to say, at any moment, <b>where the box is, when it will arrive and who may collect it</b>.',
  tldr: {
    problem: 'Customers ask three simple questions: where is it, when does it arrive, can I pick it up? The data to answer them comes from truckers, depots, terminals, carriers, customs and satellites, each with its own codes and delays. A system that writes “status = last message received” will show a delivered box as still on the ship.',
    model: 'Keep three things apart. <b>Business objects</b>: booking, shipment, container, transport document. They relate many-to-many. <b>Rights</b>: who holds the bill of lading, and whether it must be handed in before release. <b>Events</b>: facts with a time they happened, a time they were recorded and a class (planned, estimated, actual). Status is never stored as truth; it is <b>computed</b> from the events.',
    hook: 'Save every message as a fact. Sort by when it happened, not by when it arrived. Then late, duplicate and out-of-order messages stop being bugs.',
    facts: [
      { v: 'PLN · EST · ACT', l: 'the event classifier in the DCSA Track &amp; Trace standard: planned, estimated or actual. The same milestone can have all three' },
      { v: '20 Sep 2023', l: 'the day the UK Electronic Trade Documents Act 2023 came into force: a qualifying electronic bill of lading has the same effect as a paper one' },
      { v: '100% by 2030', l: 'the target for standard-based electronic bills of lading that the DCSA member carriers announced in February 2023' }
    ]
  },
  intro: {
    what: 'A shipment starts as a request for a price and ends when the empty container is back in a depot. In between it passes through about a dozen hands. At every hand-over somebody creates an <b>event</b> (“gated in at 14:05”) and often a <b>document</b>. The most important document is the <b>bill of lading</b> (B/L): the receipt for the goods, the evidence of the transport contract and, if it is negotiable, the paper that gives the right to collect the cargo. Its functions and the compliance checks around it are explained in <a href="sanc-shipping-trade.html">Shipping &amp; trade compliance</a>. This page is about the operational flow and the data model.',
    analogy: { icon: '🎫', title: 'A coat check with a chain of cloakrooms', text: 'You hand in a coat and get a numbered ticket. The coat travels through several cloakrooms, each writing its own notebook. If your ticket is the kind that anyone may present (an original bill of lading), the coat is given to whoever brings it. If it is only a name on a list (a waybill), you show your ID. The notebooks disagree about times and one is always posted late, so the desk that answers the phone must combine them with care.' },
    steps: [
      { t: 'Quote and booking', d: 'The customer picks a price and asks for space: ports, dates, number and type of containers, rough cargo. The carrier checks slot, equipment, credit, danger class and compliance, and sends a <b>booking confirmation</b> with a voyage and the cut-off times. EDI: request IFTMBF or X12 300, confirmation IFTMBC or X12 301.' },
      { t: 'Empty pickup and stuffing', d: 'The haulier collects an empty from the depot against a release reference (gate-out empty). The shipper loads it (<b>stuffing</b>), closes it with a numbered <b>seal</b> and has the <b>verified gross mass</b> (VGM) established. Without a VGM the box may not be loaded: see <a href="log-containers-equipment.html">Containers &amp; equipment</a>.' },
      { t: 'Cut-offs and gate-in', d: 'Several deadlines run side by side: <b>shipping instructions</b> (data for the B/L), <b>customs filing data</b>, <b>VGM</b>, and <b>cargo cut-off</b> (box inside the terminal). Missing any one can leave the box behind. The gate-in event starts the export time in the terminal.' },
      { t: 'Load and sail', d: 'The carrier sends the terminal a <b>load list</b> (COPRAR). The terminal reports each lift (COARRI), and the stowage plan travels with the ship (BAPLIE). After loading, the carrier issues the B/L. A “<b>shipped on board</b>” B/L carries the date the cargo was loaded, which banks and sales contracts depend on.' },
      { t: 'Tranship', d: 'At a hub the box is discharged and loaded onto another ship. The two ships are linked only by a plan. If the first is late, the box misses the <b>connection</b> and waits for the next sailing, often a full week.' },
      { t: 'Discharge and release', d: 'At destination the box leaves the ship. It may leave the terminal only when several independent locks are open: <b>carrier release</b> (B/L surrendered or waybill, charges paid), <b>customs release</b>, and any other hold. The consignee or its haulier then gets a pickup reference or PIN.' },
      { t: 'Gate-out, unload, empty return', d: 'Gate-out full stops the terminal clock and starts the equipment clock. The consignee empties the box (<b>stripping</b>) and returns it to a depot: gate-in empty. The money attached to these clocks is in <a href="log-pricing-demurrage.html">Freight pricing, surcharges &amp; demurrage</a>.' },
      { t: 'Close', d: 'All containers returned, all invoices settled, disputes closed. Late events and corrections still arrive after this, so “closed” must not mean “ignore new facts”.' }
    ],
    widget: 'log-shipment-lifecycle-intro',
    terms: [
      ['booking', 'A reservation of space and equipment. One booking can ask for many containers.'],
      ['transport document', 'The umbrella word for a bill of lading or sea waybill, in paper or electronic form.'],
      ['master / house B/L', 'Master: issued by the ocean carrier, usually to a forwarder or NVOCC. House: issued by the NVOCC to the real shipper. One master can cover many house bills.'],
      ['original B/L', 'A negotiable bill is usually issued as a signed set of originals. Cargo is released against one of them; the others then lose their effect.'],
      ['sea waybill', 'Receipt and contract evidence, but not a document of title. Released to the named consignee without handing anything in. Fast, and right when seller and buyer trust each other.'],
      ['telex release', 'The shipper hands the originals back to the carrier at <b>origin</b>, and the carrier tells its destination office to release without paper. The name survives from the telex age.'],
      ['switch B/L', 'A second set of bills that replaces the first, normally issued at a third place at the request of a trader who does not want the buyer to see the supplier. The first set must be surrendered in full before the second is issued.'],
      ['FCL / LCL', 'Full container load: one shipper’s cargo fills the box. Less than container load: a consolidator puts several shippers’ cargo in one box.'],
      ['partial / part load', 'A booking of ten boxes of which eight sail this week; the rest follows on the next ship. Also: one container’s cargo covered by more than one B/L.'],
      ['ETD / ETA / ATD / ATA', 'Estimated and actual time of departure and arrival. Ask “arrival where”: at the pilot station, at the berth, or at the customer’s door?'],
      ['DCSA', 'Digital Container Shipping Association: a non-profit founded by carriers that publishes free data and API standards for booking, B/L, track and trace, and more.'],
      ['EDIFACT / X12', 'The two older families of electronic business messages: UN/EDIFACT in most of the world, ANSI X12 mainly in North America. Most container messages still travel in them.']
    ]
  },
  visual: {
    title: 'Break the event stream, watch the status',
    caption: 'The real journey runs from left to right. Send its events, but hold some back, repeat them, or send new arrival estimates and corrections. Compare two systems: one shows the last message received, the other computes status from the time things happened.'
  },
  gotchas: [
    { trap: 'Storing status as the last message received', why: 'A terminal’s discharge report can come a day after the gate-out report from the truck gate. If the row is overwritten by arrival order, a box that is at the customer’s warehouse shows as “discharged”, and customer service promises a pickup that already happened.', fix: 'Append every event. Compute status as the actual event with the latest <b>happened</b> time. A late event then fills a gap in the history and changes nothing else.' },
    { trap: 'Treating an estimate as a fact', why: '“ARRIVED 5 December” in the customer portal was an estimate (EST) that somebody loaded without its classifier. Demurrage notices, trucks and customs entries were triggered for a ship still at sea.', fix: 'The classifier is part of the meaning, never optional. Only <b>ACT</b> can move the status or start a money clock. Show PLN and EST in another style and with the time they were made.' },
    { trap: 'Assuming one booking = one shipment = one B/L', why: 'It is true for simple cases, so the first data model has one table. Then a customer asks for three B/Ls for five boxes, or two bookings on one B/L, or a box is rolled and the booking splits over two ships. LCL puts many house bills in one container.', fix: 'Model booking, container, shipment and transport document as separate tables with link tables between them. Put weight and package counts on the link (this container’s part of this B/L), and check that the parts add up.' },
    { trap: 'Using the container number as the key of a journey', why: 'A container makes several trips a year. A key of container number alone mixes last month’s gate-out with this month’s gate-in. A late event from the old trip then lands on the new one.', fix: 'Give each trip its own <b>journey id</b> (container + booking, or container + empty pickup) and match an incoming event to a journey by booking reference first, then by container, place and time window. Send what cannot be matched to a review queue.' },
    { trap: 'Losing the time zone', why: 'Messages often carry local time without an offset. “2026-11-03 06:30” in Shanghai is 22:30 on 2 November in UTC. Transit times come out hours wrong, two reports of the same lift look like two lifts, and a cut-off looks met when it was missed.', fix: 'Convert at the edge using the location’s zone. Store the instant, and also the location so that you can show local time. Compare instants, not text. Keep the raw message for later repair.' },
    { trap: 'Thinking a scan or PDF of a B/L is an electronic B/L', why: 'A PDF can be copied. The point of an original is that only <b>one</b> person can hold it at a time. A real eBL lives in a system that ensures a single holder and records each transfer.', fix: 'Model an eBL as a title with exactly one current holder and an append-only list of transfers (issue, endorse, transfer, surrender, convert to paper). Never allow a paper original and an electronic one for the same cargo to be live together.' },
    { trap: 'Amending a B/L as if it were an ordinary record', why: 'After issue, other parties rely on it: a bank paid against it, customs received its data. Changing the consignee or weight without collecting the originals creates two truths, and possibly two valid claims to the same cargo.', fix: 'Version the document. After issue an amendment needs the originals back (or the eBL returned to the carrier), a reason, an approver, re-filed customs data and a new <a href="sanc-screening.html">screening</a> run. Block a switch B/L until the first set is fully surrendered.' },
    { trap: 'Assuming every milestone will be reported', why: 'Feeder operators and small depots skip events. A rule that waits for DISCHARGED before it allows GATE_OUT gets stuck forever.', fix: 'Do not enforce the ideal order on input. Accept the later event, mark the earlier milestone as <b>missing</b> or <b>inferred</b> (never as reported), and chase the source. The SQL tab has a query that lists the gaps.' }
  ],
  scenarios: [
    { title: 'The box that went backwards', symptom: 'The portal shows “Delivered”, then the next morning “Discharged from vessel”. The customer calls: is the box back at the port?', cause: 'The terminal’s message queue was blocked overnight. When it drained, the old discharge event (happened Sunday, received Wednesday) overwrote the newer gate-out.', fix: 'Status by <code>happened_at</code>, not by <code>received_at</code>. Rebuild the wrong rows by replaying the stored events, which is only possible because the raw events were kept. Add a metric for the delay between the two times per source, so that a blocked feed is seen before customers see it.' },
    { title: 'Seventy arrival notices for one ship', symptom: 'Consignees get the same arrival notice again and again on the same afternoon. Some of the notices carry slightly different times.', cause: 'The ETA provider resends its estimate every fifteen minutes. The notice service treated each message as a new event. There was no key for “same milestone, same estimate”.', fix: 'Make consumption idempotent on the source and its event id, and make <b>notification</b> depend on a change that matters: send when the ETA moves by more than a set threshold, or when the class changes to actual. Record what was sent, to whom and for which value.' },
    { title: 'Cargo released without the original', symptom: 'A buyer collects machinery at destination. Two weeks later a bank presents the original bills of lading and asks where the cargo is.', cause: 'The destination office saw “telex release” in an e-mail and released. The e-mail was forged; the originals had never been surrendered. Under a negotiable bill the carrier must deliver to the holder and faces a claim for the value of the goods.', fix: 'Release must depend on a <b>recorded surrender</b> in the carrier’s own system, made by the origin office, with four-eyes control, and never on an e-mail. Keep release as a set of independent locks (title, freight, customs, compliance), each with an owner, and let the terminal accept only the system’s release message.' },
    { title: 'A six-hour delay that became a week', symptom: 'The first ship reaches the hub half a day late. The final ETA stays unchanged for four days, then jumps by seven.', cause: 'The connection was lost the moment the first ship’s ETA passed the limit, but the system recomputed only when the box physically failed to load.', fix: 'Recompute the chain on each new estimate: ETA at hub plus minimum connection time, compared with the next departure. If it does not fit, mark the connection as at risk, propose the next sailing and tell the customer now. The third puzzle does exactly this calculation.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five messages arrive in this order; one is a repeat and one is late. What are the last received status, the correct status and the number of distinct facts?', code: `import java.time.OffsetDateTime;
import java.util.*;

public class Main {
    record Event(String id, String code, OffsetDateTime happened) {}

    public static void main(String[] a) {
        // In the order the messages arrived. The discharge report was stuck in a queue for a day.
        List<Event> inbox = List.of(
            new Event("e1", "DEPARTED", OffsetDateTime.parse("2026-11-03T22:00+08:00")),
            new Event("e2", "ARRIVED", OffsetDateTime.parse("2026-12-05T06:00+01:00")),
            new Event("e4", "GATE_OUT", OffsetDateTime.parse("2026-12-08T10:00+01:00")),
            new Event("e4", "GATE_OUT", OffsetDateTime.parse("2026-12-08T10:00+01:00")),   // redelivered
            new Event("e3", "DISCHARGED", OffsetDateTime.parse("2026-12-06T15:00+01:00")));

        String lastReceived = inbox.getLast().code();

        Map<String, Event> byId = new LinkedHashMap<>();
        inbox.forEach(e -> byId.putIfAbsent(e.id(), e));
        String latestHappened = byId.values().stream()
            .max(Comparator.comparing(e -> e.happened().toInstant())).orElseThrow().code();

        System.out.println(lastReceived + " | " + latestHappened + " | " + byId.size() + " facts");
    }
}`, options: ['GATE_OUT | GATE_OUT | 4 facts', 'DISCHARGED | GATE_OUT | 4 facts', 'DISCHARGED | DISCHARGED | 5 facts', 'DISCHARGED | GATE_OUT | 5 facts'], answer: 1, run: true, expect: 'DISCHARGED | GATE_OUT | 4 facts', explain: 'The last message in the inbox is the discharge, delayed by its queue. By the time it happened, the gate-out on 8 December is later than the discharge on 6 December, so the box has left the terminal. The repeat of e4 has the same id and collapses into one fact. The late discharge is still valuable: the demurrage clock needs its date.' },
    { kind: 'predict', q: 'Two systems report the same physical lift, one in local time and one in UTC. What does this print?', code: `import java.time.*;
import java.util.*;

public class Main {
    record Move(String container, String code, OffsetDateTime at) {}
    record Key(String container, String code, Instant at) {}

    public static void main(String[] a) {
        // The terminal reports local time, the carrier reports UTC. It is one physical lift.
        Move terminal = new Move("CSQU3054383", "LOAD", OffsetDateTime.parse("2026-11-03T06:30+08:00"));
        Move carrier  = new Move("CSQU3054383", "LOAD", OffsetDateTime.parse("2026-11-02T22:30Z"));

        System.out.println(new HashSet<>(List.of(terminal, carrier)).size());

        Set<Key> keys = new HashSet<>();
        for (Move m : List.of(terminal, carrier)) keys.add(new Key(m.container(), m.code(), m.at().toInstant()));
        System.out.println(keys.size() + " " + keys.iterator().next().at());
        System.out.println(terminal.at().toLocalDate() + " " + carrier.at().toLocalDate());
    }
}`, options: ['1\n1 2026-11-02T22:30:00Z\n2026-11-03 2026-11-02', '2\n2 2026-11-02T22:30:00Z\n2026-11-03 2026-11-02', '2\n1 2026-11-02T22:30:00Z\n2026-11-03 2026-11-02', '2\n1 2026-11-02T22:30:00Z\n2026-11-03 2026-11-03'], answer: 2, run: true, expect: '2\n1 2026-11-02T22:30:00Z\n2026-11-03 2026-11-02', explain: '<code>OffsetDateTime.equals</code> compares the local time and the offset, so 06:30+08:00 and 22:30Z are not equal even though they are the same instant. The set holds two “different” moves. Converting to <code>Instant</code> gives one key. The last line shows the second trap: the calendar date depends on the zone, so a “loaded on” date for a document must use the port’s local date, here 3 November.' },
    { kind: 'predict', q: 'A box needs 24 hours at the hub to connect to a weekly feeder that leaves on Friday at 18:00. What happens to the final ETA as the first ship gets later?', code: `import java.time.*;

public class Main {
    static final Duration MIN_CONNECTION = Duration.ofHours(24);

    /** First weekly onward departure that leaves at least 24 h after discharge at the hub. */
    static LocalDateTime connect(LocalDateTime discharged, LocalDateTime firstDeparture) {
        LocalDateTime dep = firstDeparture;
        while (dep.isBefore(discharged.plus(MIN_CONNECTION))) dep = dep.plusWeeks(1);
        return dep;
    }

    public static void main(String[] a) {
        LocalDateTime feeder = LocalDateTime.of(2026, 11, 20, 18, 0);          // Friday 18:00, hub local time
        LocalDateTime planned = LocalDateTime.of(2026, 11, 19, 12, 0);         // planned discharge
        for (int lateHours : new int[] { 0, 6, 12 }) {
            LocalDateTime dep = connect(planned.plusHours(lateHours), feeder);
            LocalDateTime eta = dep.plusDays(3);
            System.out.println(lateHours + "h late -> final ETA " + eta.toLocalDate()
                + " (+" + Duration.between(feeder.plusDays(3), eta).toDays() + "d)");
        }
    }
}`, options: ['0h late -> final ETA 2026-11-23 (+0d)\n6h late -> final ETA 2026-11-23 (+0d)\n12h late -> final ETA 2026-11-30 (+7d)', '0h late -> final ETA 2026-11-23 (+0d)\n6h late -> final ETA 2026-11-23 (+0d)\n12h late -> final ETA 2026-11-24 (+1d)', '0h late -> final ETA 2026-11-23 (+0d)\n6h late -> final ETA 2026-11-30 (+7d)\n12h late -> final ETA 2026-11-30 (+7d)', '0h late -> final ETA 2026-11-20 (+0d)\n6h late -> final ETA 2026-11-20 (+0d)\n12h late -> final ETA 2026-11-27 (+7d)'], answer: 0, run: true, expect: '0h late -> final ETA 2026-11-23 (+0d)\n6h late -> final ETA 2026-11-23 (+0d)\n12h late -> final ETA 2026-11-30 (+7d)', explain: 'Planned discharge is Thursday 12:00, so the box is ready on Friday 12:00: six hours of slack before the feeder. Six hours late uses the slack exactly (ready at 18:00, not after departure). Twelve hours late misses the ship, and the next one leaves a week later. Delay is not additive across a connection: it is zero, then a step. That is why ETA models should predict the <b>probability of missing the connection</b>, not only an average delay.' },
    { kind: 'concept', q: 'The seller has been paid by bank transfer and trusts the buyer. Which document gets the cargo released fastest?', options: ['A sea waybill: no title document has to be presented; the named consignee identifies itself', 'A negotiable B/L “to order” with paper originals', 'A switch B/L', 'A packing list'], answer: 0, explain: 'A waybill is not a document of title, so nothing needs to travel to the destination. It is the wrong choice when a bank finances the trade against the documents, when the cargo may be sold at sea, or when the seller has not been paid.' },
    { kind: 'concept', q: 'Five containers are on one booking. The buyer has three customers and wants a separate B/L for each. What should happen in the data?', options: ['Create three bookings and cancel the first', 'Issue one B/L and e-mail three copies', 'It is not possible', 'Keep one booking and issue three transport documents, linking each container (or part of one) to its document'], answer: 3, explain: 'This is a B/L split. Containers stay on the same booking and voyage. If one container’s cargo is divided over two B/Ls, the link row carries the packages and weight of that part. The box can then leave the terminal only when <b>all</b> the bills that cover it are released.' },
    { kind: 'concept', q: 'Which message tells the carrier that a container has passed the terminal gate?', options: ['BAPLIE', 'CODECO', 'COPRAR', 'IFTMBF'], answer: 1, explain: 'CODECO is the gate-in and gate-out report. COPRAR is the order to load or discharge, COARRI the report that it was done, BAPLIE the stowage plan, IFTMBF the booking request. In North America the X12 315 often carries the resulting status to the customer.' },
    { kind: 'concept', q: 'A carrier withdraws an event it reported in error (“that box was not loaded”). How should your system handle it?', options: ['Delete the row', 'Ignore it; actual events are final', 'Store a retraction that points to the original event, and exclude both from the projection while keeping them in the history', 'Overwrite the time with null'], answer: 2, explain: 'Actual does not mean infallible. Someone may have acted on the wrong event (sent a notice, billed a day), so the history must show what was known when. The projection simply recomputes without the retracted fact.' }
  ],
  interview: [
    { q: 'Walk me through a shipment from quote to empty return, naming the events.', a: '<p>Quote, booking request, <b>confirmation</b> with voyage and cut-offs. <b>Gate-out empty</b> at the depot. Stuffing, seal, VGM, shipping instructions. <b>Gate-in full</b> at the terminal. <b>Load</b>, <b>vessel departure</b>, B/L issue. If there is a hub: <b>arrival, discharge, load, departure</b> again. At destination: <b>vessel arrival</b>, <b>discharge</b>, release (title, freight, customs), <b>gate-out full</b>, delivery, unloading, <b>gate-in empty</b>. Then say what each one triggers: gate-in full meets the cargo cut-off, load allows a shipped-on-board B/L, discharge starts import free time, gate-out swaps the clock, empty return ends it.</p>', lvl: 'core' },
    { q: 'How do booking, shipment, container and B/L relate?', a: '<ul><li>Booking to container: <b>1 to many</b>. The number booked is a plan; container numbers appear at empty pickup.</li><li>Booking to B/L: <b>many to many</b>. One booking can be split over several B/Ls; several bookings can be merged on one B/L (normally same voyage and ports).</li><li>Container to B/L: <b>many to many</b>. Usually many boxes on one B/L; a box shared by two B/Ls is a part load.</li><li>Master to house B/L: <b>1 to many</b>.</li><li>Container to journey: <b>1 to many</b> over time.</li></ul><p>“Shipment” is not used the same way everywhere: in the DCSA model it is the confirmed booking on the carrier’s side. Agree on the word in your team before you name a table.</p>', fu: 'Two boxes of five are rolled to the next ship after the B/L draft exists. What changes?', lvl: 'core' },
    { q: 'Original B/L, waybill, telex release: when do you use which?', a: '<p><b>Original (negotiable) B/L</b>: when the document itself secures payment, with a letter of credit, or when cargo may be sold in transit. Cost: paper must reach the destination before the ship, or the box waits and charges grow. <b>Sea waybill</b>: between related or trusted parties; release to the named consignee on identification. <b>Telex release</b>: originals were issued but no longer needed, for example because payment arrived; the shipper gives them back at origin and the carrier releases at destination without paper. For systems: the release rule is a function of document type plus recorded surrender, never a free-text note.</p>', lvl: 'core' },
    { q: 'What makes an electronic bill of lading legally work?', a: '<p>Many older laws speak of “possession” of a document, and one cannot possess a file. Modern laws replace possession with <b>exclusive control</b> in a reliable system. The model is the UNCITRAL <b>MLETR</b> of 2017 (Model Law on Electronic Transferable Records). In the UK the <b>Electronic Trade Documents Act 2023</b>, in force since 20 September 2023, gives a qualifying electronic document the same effect as paper if a reliable system can tell the document from copies, protect it from unauthorised change, let only one person (or persons acting together) control it at a time, and take control away from the previous holder on transfer. It can be converted to paper and back.</p><p>Bahrain was the first to enact the model law. Singapore, France and others followed, and China’s revised Maritime Code, in force since 1 May 2026, has been described by the ICC as aligned with it. Coverage is not universal, so check the UNCITRAL status page for the countries on the route. Where the law is silent, platforms rely on a contract (a rulebook) signed by all users.</p>', fu: 'What happens when one party in the chain does not accept an eBL?', lvl: 'deep' },
    { q: 'How far along is eBL adoption?', a: '<p>DCSA’s member carriers committed in February 2023 to reach 50% within five years and 100% by 2030. Progress depends on how you count. A DCSA-related presentation of November 2025 showed about <b>13% of bills</b> issued electronically, while an industry survey published in 2026 found about <b>51% of respondents</b> using eBLs at least sometimes, with banks far behind at about 22%. The first number counts documents, the second counts companies that answered a survey.</p><p>The brakes are network effects (all parties, including banks, must take part), law, and separate platforms. In June 2026 DCSA reported that five platforms had put its interoperability annex into use, so that a bill can move between them. P&amp;I clubs (the shipowners’ liability insurers) approve eBL systems, which matters for the carrier’s cover.</p>', lvl: 'deep' },
    { q: 'What does the DCSA Track & Trace standard define?', a: '<p>A shared vocabulary and an API for events. Three classic categories: <b>shipment events</b> (status of a booking or document, such as confirmed or issued), <b>transport events</b> (a ship or truck arrives or departs: ARRI, DEPA) and <b>equipment events</b> (something happens to the box: GTIN, GTOT, LOAD, DISC, STUF, STRP), with an indicator EMPTY or LADEN. Every event has a <b>classifier</b>: PLN, EST or ACT, a time and a location.</p><p>Version 2.2 is what most users know. Version 3.0.0 was published in autumn 2026, first for members and partners with public release planned for the second half of 2027. It adds <b>IoT</b> and <b>reefer</b> events and clearer handling of corrected or withdrawn events. Read the specification for exact codes: sources disagree even on whether ARRI means “at the berth” or “ready for operations”.</p>', lvl: 'core' },
    { q: 'Which EDI messages would you expect, and in what order?', a: '<ul><li>Booking request: <b>IFTMBF</b> / X12 <b>300</b></li><li>Booking confirmation: <b>IFTMBC</b> / <b>301</b></li><li>Shipping instructions: <b>IFTMIN</b> / <b>304</b></li><li>Load or discharge order, carrier to terminal: <b>COPRAR</b></li><li>Gate report, terminal or depot to carrier: <b>CODECO</b></li><li>Load or discharge report: <b>COARRI</b></li><li>Stowage plan: <b>BAPLIE</b></li><li>Status to the customer: <b>IFTSTA</b> / <b>315</b></li></ul><p>In practice each partner uses its own version and dialect, so plan for a mapping per partner, contract tests with sample files, and an acknowledgement for each interchange (EDIFACT CONTRL, X12 997). New links increasingly use REST APIs with the same meaning.</p>', lvl: 'core' },
    { q: 'How do you design event ingestion that survives late, duplicate and out-of-order messages?', a: '<ol><li><b>Store raw first</b>, then parse. A parser bug must not lose data.</li><li><b>Idempotency key</b>: source system + source event id. If the source has no id, build one from journey, code, place and instant.</li><li><b>Two times</b>: happened and recorded. Add received for monitoring.</li><li><b>Pure projection</b>: status is a function of the set of events, so any order gives the same result. Test it by shuffling.</li><li><b>Source precedence</b> when two sources report the same move: the terminal knows its own lift better than an aggregator.</li><li><b>Corrections</b> are new events that retract old ones.</li><li><b>Partition by journey</b> on Kafka, so that one worker owns a journey: see <a href="../kafka/index.html">the Kafka track</a>. That gives order per source, not across sources, so step 4 is still needed.</li></ol><p>The Java tab does 2 to 6 in about sixty lines.</p>', fu: 'A projection rule changes. How do you roll it out for shipments already in progress?', lvl: 'deep' },
    { q: 'How would you predict ETA?', a: '<p>Start with a baseline that is hard to beat: the carrier’s own estimate plus the historical error for that service and port. Then add signals: position and speed from <b>AIS</b> (the ships’ radio position system), remaining distance on the current route, congestion at the port, day of the week, season, planned stops. Predict per leg, then combine through connections, because a missed hub sailing is a jump of a week and not a few hours.</p><p>Return a <b>range</b> (for example a 50% and a 90% date), not one time. Measure error by horizon: 14 days, 7 days and 1 day before arrival are different problems. Watch for leakage: use only what was known at prediction time, which again requires the recorded time. Define the target exactly: berth arrival, discharge, or available for pickup. Customers care about the last.</p>', lvl: 'deep' },
    { q: 'What is exception management?', a: '<p>Most shipments need no attention. The system’s task is to find the few that do, early, and to route them to someone who can act. An <b>exception</b> is a rule on the projection: ETA later than promised by two days, no event for five days, box discharged but customs not released with one free day left, connection at risk, reefer temperature outside range. Each needs a severity (days × boxes × cargo value or a cost at risk), an owner, a deadline and a closing condition that closes it <b>automatically</b> when the facts change. Without automatic closing, people learn to ignore the list.</p>', lvl: 'core' },
    { q: 'How would you use an AI agent for exception triage?', a: '<p>Keep the roles separate. <b>Rules</b> open the case from structured events: they are testable and explainable. The <b>agent</b> then does the reading and writing: it gathers the event history, the customer’s instructions and e-mails, finds the likely cause, suggests an action from an allowed list (rebook, inform, ask for a missing document) and drafts the message. A <b>person</b> approves anything that leaves the company or changes a booking.</p><p>Guardrails: tools are read-only by default; each statement must cite an event id; dates in the text must equal the system’s ETA; e-mails and documents are untrusted input that must not be able to give the agent instructions (a forged “please release” e-mail is a real attack); a budget limits model calls to the top of the list. Measure: time to first action, share of drafts sent unchanged, wrong statements per hundred. The Python tab shows the skeleton.</p>', fu: 'The model is unavailable for an hour. What still works?', lvl: 'deep' },
    { q: 'What are the locks that must open before a box can leave the import terminal?', a: '<p><b>Discharged</b> and available in the yard; <b>title</b>: original B/L or eBL surrendered, telex release recorded, or waybill consignee identified; <b>money</b>: collect freight and charges paid or on credit; <b>customs</b> release; other <b>holds</b> such as compliance, inspection or damage; then a pickup <b>appointment</b> or PIN at the terminal. Model them as independent locks, each with an owner and a history. “Released” is the logical AND of all of them, computed, not a flag that somebody sets.</p>', lvl: 'core' },
    { q: 'Where do the rules and standards on this page come from?', a: '<p><b>How they were checked:</b> by web search in December 2026. Only search extracts were read, not the full documents. The DCSA codes and the EDI message names are quoted from public reference pages; use the specifications for implementation.</p><ul><li><a href="https://www.legislation.gov.uk/ukpga/2023/38" target="_blank" rel="noopener">UK Electronic Trade Documents Act 2023</a> (legislation.gov.uk)</li><li><a href="https://uncitral.un.org/en/texts/ecommerce/modellaw/electronic_transferable_records/status" target="_blank" rel="noopener">UNCITRAL: status of the MLETR</a>; the entry for Singapore is from general knowledge and should be confirmed there</li><li><a href="https://dcsa.org/100-percent-ebl/" target="_blank" rel="noopener">DCSA: 100% eBL commitment</a>, <a href="https://dcsa.org/newsroom/five-ebl-platforms-adopt-dcsa-interoperability-annex" target="_blank" rel="noopener">DCSA on platform interoperability</a> (June 2026)</li><li><a href="https://www.bimco.org/media/25ufac3s/dcsa_fit-alliance-webinar_nov-27-2025.pdf" target="_blank" rel="noopener">DCSA and FIT Alliance slides</a> (November 2025, share of bills) and <a href="https://www.gtreview.com/news/fintech/half-of-firms-ebl-ready-but-bank-adoption-lags-survey-finds/" target="_blank" rel="noopener">GTR on the 2026 eBL survey</a> (share of respondents)</li><li><a href="https://dcsa.org/standards/track-and-trace" target="_blank" rel="noopener">DCSA Track &amp; Trace</a> and <a href="https://www.ajot.com/news/dcsa-publishes-track-trace-3.0.0-expanding-standard-to-cover-iot-and-reefer-visibility" target="_blank" rel="noopener">AJOT on version 3.0.0</a> (autumn 2026)</li><li><a href="https://smdg.org/documents/edifact-migs-message-implementation-guidelines/container-messages/" target="_blank" rel="noopener">SMDG container messages</a> and <a href="https://x12.org/products/transaction-sets" target="_blank" rel="noopener">X12 transaction sets</a></li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Order-independent projection (Java 21)', lang: 'java', code: `import java.time.Instant;
import java.util.*;

public enum Classifier { PLN, EST, ACT }                       // planned, estimated, actual

/** One milestone on the plan. The key, not the arrival order, decides where an event belongs. */
record MilestoneKey(String equipmentRef, String eventCode, String unlocode, int callSeq) {}

/** 'happened' is when it took place (or is expected). 'recorded' is when the source wrote it. Keep both. */
record TrackingEvent(String sourceSystem, String sourceEventId, MilestoneKey key, Classifier classifier,
                     Instant happened, Instant recorded, String retracts) {}

record MilestoneState(Instant planned, Instant estimated, Instant actual, String chosenSource) {}

final class ShipmentProjection {
    /** When two sources report the same actual move, trust the one that was physically there. */
    private static final List<String> TRUST = List.of("TERMINAL", "DEPOT", "CARRIER", "AIS", "TRUCKER");

    /** Pure function of the full event set: same events in any order, with any duplicates, give the same answer. */
    static Map<MilestoneKey, MilestoneState> project(Collection<TrackingEvent> all) {
        Map<List<String>, TrackingEvent> unique = new HashMap<>();
        Set<String> retracted = new HashSet<>();
        for (TrackingEvent e : all) {
            unique.putIfAbsent(List.of(e.sourceSystem(), e.sourceEventId()), e);
            if (e.retracts() != null) retracted.add(e.sourceSystem() + "/" + e.retracts());
        }
        Map<MilestoneKey, List<TrackingEvent>> perKey = new HashMap<>();
        for (TrackingEvent e : unique.values())
            if (e.retracts() == null && !retracted.contains(e.sourceSystem() + "/" + e.sourceEventId()))
                perKey.computeIfAbsent(e.key(), k -> new ArrayList<>()).add(e);

        Map<MilestoneKey, MilestoneState> out = new HashMap<>();
        perKey.forEach((key, events) -> {
            Comparator<TrackingEvent> newest = Comparator.comparing(TrackingEvent::recorded)
                .thenComparing(TrackingEvent::sourceEventId);
            TrackingEvent pln = events.stream().filter(e -> e.classifier() == Classifier.PLN).max(newest).orElse(null);
            TrackingEvent est = events.stream().filter(e -> e.classifier() == Classifier.EST).max(newest).orElse(null);
            TrackingEvent act = events.stream().filter(e -> e.classifier() == Classifier.ACT)
                .min(Comparator.comparingInt((TrackingEvent e) -> rank(e.sourceSystem())).thenComparing(newest.reversed()))
                .orElse(null);
            out.put(key, new MilestoneState(at(pln), at(est), at(act), act == null ? null : act.sourceSystem()));
        });
        return out;
    }

    /** Current status = the actual milestone that HAPPENED last. A late message can fill a gap but never move time back. */
    static Optional<MilestoneKey> current(Map<MilestoneKey, MilestoneState> m) {
        return m.entrySet().stream().filter(e -> e.getValue().actual() != null)
            .max(Comparator.comparing((Map.Entry<MilestoneKey, MilestoneState> e) -> e.getValue().actual())
                .thenComparing(e -> e.getKey().callSeq()))
            .map(Map.Entry::getKey);
    }

    private static int rank(String s) { int i = TRUST.indexOf(s); return i < 0 ? TRUST.size() : i; }
    private static Instant at(TrackingEvent e) { return e == null ? null : e.happened(); }
}`, note: 'Tested by shuffling and doubling the same event list 200 times: the result never changes. A terminal’s own discharge time wins over the carrier’s copy even when it arrives two days later. The event codes follow the DCSA naming; the trust order is an example that you would set per event type.' },
    { title: 'Event store, status view and gap query (Postgres)', lang: 'sql', code: `-- Raw facts are append-only. Each source keeps its own id, so a redelivered message is a no-op.
CREATE TABLE tracking_event (
  source_system   text NOT NULL,
  source_event_id text NOT NULL,
  container_no    char(11) NOT NULL CHECK (container_no ~ '^[A-Z]{4}[0-9]{7}$'),
  journey_id      bigint NOT NULL,                 -- a box makes many journeys; never key status on the box alone
  milestone_seq   int  NOT NULL,                   -- position in the transport plan
  event_code      text NOT NULL,                   -- GTOT, GTIN, LOAD, DEPA, ARRI, DISC ...
  empty_indicator text CHECK (empty_indicator IN ('EMPTY', 'LADEN')),
  unlocode        char(5) NOT NULL,
  classifier      char(3) NOT NULL CHECK (classifier IN ('PLN', 'EST', 'ACT')),
  happened_at     timestamptz NOT NULL,
  recorded_at     timestamptz NOT NULL,            -- when the source created the message
  received_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source_system, source_event_id)
);

INSERT INTO tracking_event (source_system, source_event_id, container_no, journey_id, milestone_seq, event_code,
                            empty_indicator, unlocode, classifier, happened_at, recorded_at) VALUES
  ('CARRIER',  'c1', 'CSQU3054383', 77, 3, 'LOAD', 'LADEN', 'CNSHA', 'ACT', '2026-11-03 06:30+08', '2026-11-03 07:00+08'),
  ('CARRIER',  'c2', 'CSQU3054383', 77, 5, 'ARRI', NULL,    'NLRTM', 'EST', '2026-12-04 06:00+01', '2026-11-10 09:00+01'),
  ('CARRIER',  'c3', 'CSQU3054383', 77, 5, 'ARRI', NULL,    'NLRTM', 'EST', '2026-12-05 06:00+01', '2026-11-24 09:00+01'),
  ('TERMINAL', 't9', 'CSQU3054383', 77, 7, 'GTOT', 'LADEN', 'NLRTM', 'ACT', '2026-12-08 10:00+01', '2026-12-08 10:01+01'),
  ('TERMINAL', 't9', 'CSQU3054383', 77, 7, 'GTOT', 'LADEN', 'NLRTM', 'ACT', '2026-12-08 10:00+01', '2026-12-08 10:01+01')
ON CONFLICT (source_system, source_event_id) DO NOTHING;      -- 4 rows stored, not 5

-- Current status: latest ACTUAL by the time it happened. Arrival order is irrelevant.
CREATE VIEW journey_status AS
SELECT DISTINCT ON (journey_id) journey_id, container_no, milestone_seq, event_code, empty_indicator, unlocode, happened_at
FROM tracking_event
WHERE classifier = 'ACT'
ORDER BY journey_id, happened_at DESC, milestone_seq DESC;

-- Best arrival time: actual if known, else the newest estimate, else the plan.
SELECT DISTINCT ON (journey_id, milestone_seq) journey_id, unlocode, classifier, happened_at
FROM tracking_event
WHERE event_code = 'ARRI'
ORDER BY journey_id, milestone_seq, array_position(ARRAY['ACT','EST','PLN'], classifier::text), recorded_at DESC;
-- 77 | NLRTM | EST | 2026-12-05 06:00 (Rotterdam time)

-- Gaps: the box is past a milestone that nobody reported. Ask for the data; do not invent the event.
CREATE TABLE plan_milestone (journey_id bigint, milestone_seq int, event_code text, PRIMARY KEY (journey_id, milestone_seq));
INSERT INTO plan_milestone VALUES (77,1,'GTOT'),(77,2,'GTIN'),(77,3,'LOAD'),(77,4,'DEPA'),(77,5,'ARRI'),(77,6,'DISC'),(77,7,'GTOT'),(77,8,'GTIN');

SELECT p.journey_id, string_agg(p.milestone_seq || ' ' || p.event_code, ', ' ORDER BY p.milestone_seq) AS missing
FROM plan_milestone p
JOIN journey_status s ON s.journey_id = p.journey_id AND p.milestone_seq < s.milestone_seq
WHERE NOT EXISTS (SELECT 1 FROM tracking_event e
                  WHERE e.journey_id = p.journey_id AND e.milestone_seq = p.milestone_seq AND e.classifier = 'ACT')
GROUP BY p.journey_id;
-- 77 | 1 GTOT, 2 GTIN, 4 DEPA, 5 ARRI, 6 DISC`, note: 'Tested on PostgreSQL 16. The primary key on source and source event id makes ingestion idempotent. In production the view usually becomes a table that is refreshed per journey, but the rule stays the same.' },
    { title: 'Exception triage with a guarded model call (Python)', lang: 'python', code: `"""Exception triage. Rules decide WHAT is wrong; the model only explains and drafts; a person sends."""
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Callable

@dataclass(frozen=True)
class Shipment:
    ref: str
    eta: datetime
    promised: datetime
    last_actual: datetime
    customs_released: bool
    free_days_left: int
    containers: int
    evidence: tuple[str, ...]            # ids of the tracking events behind the facts above

@dataclass
class Case:
    ref: str
    kind: str
    score: int
    evidence: tuple[str, ...]
    draft: str | None = None
    notes: list[str] = field(default_factory=list)

def detect(s: Shipment, now: datetime) -> list[Case]:
    """Deterministic, testable, and the only thing allowed to open a case."""
    out = []
    late = (s.eta - s.promised).days
    if late >= 2:
        out.append(Case(s.ref, "LATE_ARRIVAL", 10 * late * s.containers, s.evidence))
    if now - s.last_actual > timedelta(days=5) and s.eta < now:
        out.append(Case(s.ref, "SILENT", 40 * s.containers, s.evidence))
    if s.free_days_left <= 1 and not s.customs_released:
        out.append(Case(s.ref, "DEMURRAGE_RISK", 60 * s.containers, s.evidence))
    return out

def triage(shipments: list[Shipment], now: datetime, draft: Callable[[dict], dict], budget: int) -> list[Case]:
    cases = sorted((c for s in shipments for c in detect(s, now)), key=lambda c: -c.score)
    by_ref = {s.ref: s for s in shipments}
    for case in cases[:budget]:                      # the expensive step only runs for the top of the list
        s = by_ref[case.ref]
        facts = {"ref": s.ref, "kind": case.kind, "eta": s.eta.date().isoformat(),
                 "promised": s.promised.date().isoformat(), "evidence": list(s.evidence)}
        try:
            reply = draft(facts)
        except Exception as e:                       # model down or timed out: the case itself is unaffected
            case.notes.append(f"no draft: {type(e).__name__}")
            continue
        # Guardrails: the text may only cite events we gave it, and must quote our ETA, not its own guess.
        if not set(reply["cites"]) <= set(s.evidence) or facts["eta"] not in reply["text"]:
            case.notes.append("draft rejected: unsupported claim")
            continue
        case.draft = reply["text"]                   # shown to a person; there is no send() here on purpose
    return cases`, note: '<code>draft</code> is passed in, so tests use a fake and production uses a model client with a schema-checked reply. If the model fails or invents a reference, the case stays open with its evidence and a person writes the message: the list still works without the model.' }
  ]
});
