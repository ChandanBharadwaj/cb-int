IA.register({
  track: 'domain',
  slug: 'log-pricing-demurrage',
  title: 'Freight pricing, surcharges & demurrage',
  tagline: 'A freight invoice is a base rate, a stack of surcharges, two or three currencies and two payers. Weeks later a second invoice may follow for keeping the box too long. Both are simple arithmetic. Everything that goes wrong lies in <b>which rule applied on which date, and which event started the clock</b>.',
  tldr: {
    problem: 'A customer accepts a quote of 5,750 dollars and receives an invoice for 6,350. Three weeks later a demurrage invoice arrives for days when the terminal was closed. Each amount came from some valid-looking rule. Nobody can say which one, because the system stored the total and not the reason.',
    model: 'Two machines. <b>Rating</b>: shipment + one agreed <b>rate date</b> + price rules (contract, spot, tariff) → invoice lines, each with the rule that made it. <b>Clocks</b>: events (discharged, gated out, returned) + free time + calendar + tiers → charged days, each day explainable. Rules are data with validity dates and priorities. Inputs are the events from <a href="log-shipment-lifecycle.html">Shipment lifecycle, documents &amp; tracking</a>.',
    hook: 'Demurrage: the full box sits <b>in</b> the terminal too long. Detention: the box is <b>out</b> with you too long. Price is decided by a date; a delay charge is decided by two events and a calendar.',
    facts: [
      { v: '30 days', l: 'US rule since 28 May 2024: a demurrage or detention invoice must be issued within 30 calendar days of the last charge, otherwise the billed party need not pay it' },
      { v: '30 days', l: 'minimum notice in the US before a published tariff change that raises a shipper’s cost can take effect; a decrease may apply on publication' },
      { v: '100%', l: 'share of in-scope emissions of 2026 for which shipping companies must surrender EU ETS allowances (2024: 40%, 2025: 70%). Carriers pass it on as a surcharge' }
    ]
  },
  intro: {
    what: 'Freight pricing answers “what does it cost to move this box on that ship?”. The answer has a <b>base ocean freight</b> and <b>surcharges</b> that cover costs which move on their own, such as fuel, or belong to one place, such as terminal handling. <b>Demurrage and detention</b> (D&amp;D) answer a different question: “what does it cost to keep our box or our yard space longer than agreed?”. The stated purpose of D&amp;D is to get boxes moving, not to earn money, and in the US that purpose has become a legal test. Why the base rate swings so much is explained in <a href="log-how-shipping-works.html">How container shipping works</a>.',
    analogy: { icon: '🚗', title: 'A rental car at an airport', text: 'The day rate depends on when you booked and whether your company has a contract. Then come airport fee, fuel, insurance and tax. If you leave the car in the airport garage too long, the garage charges you (demurrage or storage). If you drive away and bring the car back late, the rental company charges you (detention), more per day the longer you wait. And if the return desk was closed on Sunday, you will argue that Sunday should not count.' },
    steps: [
      { t: 'Agree a price', d: '<b>Tariff</b>: the public price list. <b>Spot</b>: a price for sailings in the next days or weeks. <b>Contract</b>: a fixed or index-linked price for months, against a volume promise called the <b>minimum quantity commitment</b> (MQC). For cargo type, a rate is either for one <b>commodity</b> or <b>FAK</b> (freight all kinds: any normal goods, one price).' },
      { t: 'Add surcharges', d: 'Fuel (<b>BAF</b> or bunker), terminal handling at each end (<b>THC</b>), peak season, currency, war risk, emissions, documentation. Some are per container, some per B/L, some a percentage. A quote must say which are included, which may still change, and until when.' },
      { t: 'Split the bill', d: '<b>Prepaid</b> charges are paid at origin, usually by the shipper. <b>Collect</b> charges are paid at destination, usually by the consignee before release. One shipment can have both. The sales term (see Incoterms in <a href="log-inland-customs-warehouse.html">Inland, customs &amp; warehousing</a>) drives the split.' },
      { t: 'Fix the rate date', d: 'Rates expire, so the contract names the date that decides: booking date, planned departure, actual loading, or the date the carrier received the last box. If the ship is delayed over a month end, this choice can be worth thousands. Store the date on the shipment.' },
      { t: 'Rate and invoice', d: 'The rating engine picks one rule per charge by priority and validity, computes the lines and stores the rule id on each. The invoice is matched against the quote before it leaves.' },
      { t: 'Run the clocks', d: 'Import: discharge starts <b>demurrage</b>, gate-out full stops it and starts <b>detention</b>, empty return stops that. Export runs the other way round: empty pickup starts detention, gate-in full stops it, and time in the terminal before loading is demurrage. <b>Free time</b> is deducted first, then tiered daily rates apply.' },
      { t: 'Bill, dispute, settle', d: 'Late charges are invoiced soon after they end. The customer checks dates and conditions and may ask for a reduction, refund or <b>waiver</b>. The outcome is payment, a credit note or a rejection with reasons.' }
    ],
    widget: 'log-pricing-demurrage-intro',
    terms: [
      ['base ocean freight (OFR)', 'The price for the sea leg per container, before surcharges.'],
      ['BAF / bunker surcharge', 'Bunker adjustment factor: moves with the fuel price, normally by a published formula, so the base rate can stay fixed.'],
      ['THC', 'Terminal handling charge: for lifting and moving the box in the terminal. Origin and destination THC are separate, often in local currency.'],
      ['GRI / PSS', 'General rate increase: a carrier’s announced rise of base rates. Peak season surcharge: a temporary addition in busy months.'],
      ['MQC', 'Minimum quantity commitment: the volume the shipper promises in a contract. Missing it can trigger a fee per unit short.'],
      ['named account', 'A contract price that may be used only for the customers listed in it, common with forwarders. Using it for someone else is a breach.'],
      ['demurrage', 'Charge for a full container that stays <b>inside</b> the terminal beyond free time.'],
      ['detention (per diem)', 'Charge for keeping the carrier’s container <b>outside</b> the terminal beyond free time.'],
      ['storage', 'What the <b>terminal</b> charges for yard space. Sometimes billed by the terminal, sometimes contained in the carrier’s demurrage.'],
      ['merged D&amp;D', 'One free-time allowance and one tariff for the whole period from discharge to empty return.'],
      ['free time', 'The days before charging starts, counted in calendar or working days, from the day of the event or the day after. All three choices are in the tariff text.'],
      ['waiver', 'An agreed reduction or cancellation of a charge. It needs a reason, an approver and a limit.']
    ]
  },
  visual: {
    title: 'The two clocks of an import container',
    caption: 'Set the dates, the free days and the tariff. Every calendar day is drawn with the reason why it is free, charged or excluded. Compare calendar with working days, separate with merged free time, and see what a three-day port closure should do to the bill. All rates are illustrative.'
  },
  gotchas: [
    { trap: 'Swapping demurrage and detention', why: 'Usage differs by region and carrier. In the US detention is often called <b>per diem</b>. In tramp shipping demurrage means delay of the <b>ship</b>. Some tariffs use one word for both. A wrong label puts the bill on the wrong clock.', fix: 'In the data, name the charge by its two events: <code>DISCHARGED → GATE_OUT_FULL</code> and <code>GATE_OUT_FULL → EMPTY_RETURN</code>. Map each carrier’s wording onto that. The words are only display text.' },
    { trap: 'Counting days without a written rule', why: 'Is the day of discharge day 0 or day 1? Is the gate-out day charged? Working days or calendar days? After free time, do weekends count? For the example on this page (discharged 2 November, out 12 November, returned 23 November 2026, five free days on each clock) calendar free time gives 1,110 dollars and working-day free time gives 620.', fix: 'Turn the rule into parameters: start offset, end inclusive or not, free basis, charge basis, holiday calendar by port. Produce a list of days, not a subtraction of two dates. The most common tariff pattern is free time in working days and charging in calendar days, so do not use one basis for both.' },
    { trap: 'Losing the unused part of separate free time', why: 'With 5 + 5 days, a box picked up after two days gives up three demurrage days: they do not move to detention. If it is then kept 15 days, 10 are charged. With a <b>merged</b> 10 days, 17 days in total leave only 7 charged. Neither is always cheaper: a merged tariff often has other day rates.', fix: 'Model merged D&amp;D as its own clock from discharge to empty return, not as the sum of two. Quote customers with their own typical pattern: fast pickup and slow return favours merged.' },
    { trap: 'Pricing on “today”', why: 'The engine is run at booking, again after an amendment, and again at invoicing. If it uses the current date each time, the same shipment gets three prices. A month-end delay moves it into the next rate period without anyone deciding that.', fix: 'Make the <b>rate date</b> an explicit, stored input with its basis (“planned departure”, “last box received”). Rules differ by trade: in US trades the tariff rules in effect when the carrier receives the cargo apply, and other trades often use the scheduled departure. Re-rating with the same date and the same rule set must give the same result.' },
    { trap: 'Overwriting a price row', why: 'The fuel surcharge changes on 1 December. Someone updates the row. Every November shipment that is re-rated later now gets the December amount, and no one can reproduce the old invoice.', fix: 'Never update a price: close the old row and insert a new one with its own validity range, and let the database forbid overlaps. In Postgres that is an exclusion constraint on a <code>daterange</code>, as in the SQL tab.' },
    { trap: 'Billing zero when no rate is found', why: 'A new port has no destination THC row. The engine finds nothing, adds nothing, and the invoice goes out 520 dollars short. Nobody complains, so nobody notices. This is <b>revenue leakage</b>.', fix: 'Define which charges are mandatory per lane and fail loudly if one is missing. Reconcile every week: shipments sailed against invoices issued, expected lines against billed lines, containers past free time against D&amp;D invoices.' },
    { trap: 'Charging for days on which the box could not move', why: 'If the port was closed or the depot refused empties, a late fee cannot make anyone faster. In the US this is the <b>incentive principle</b> of the Federal Maritime Commission (FMC). In April 2026 a federal appeals court upheld the FMC’s decision that detention charged during a three-day port closure was unreasonable.', fix: 'Record terminal closures, missing appointments and refused returns as dated facts per location. Exclude or flag those days before the invoice is made, not after the dispute. Outside the US check the contract and local law, but the commercial argument is the same everywhere.' },
    { trap: 'Thinking the US billing rule of 2024 was struck down', why: 'Only one section was. The court set aside 46 CFR 541.4, which said <b>who</b> may be billed. The rest stayed: required invoice contents, the 30-day limit for issuing, and the dispute windows.', fix: 'Keep each rule as separate, dated configuration: the “who may be billed” check changed in 2025, the “30 days” check did not. Ask counsel before changing either, and link the rule to its source.' },
    { trap: 'Trusting any rate or free-time table you find on the web', why: 'D&amp;D and surcharge tables change several times a year and differ per carrier, country, port, box type and contract. The figures on this page are invented for teaching.', fix: 'Load tariffs with their source, version and validity. Refresh legal dates from the FMC and the European Commission before you rely on them.' }
  ],
  scenarios: [
    { title: 'Quote 5,750, invoice 6,350', symptom: 'A customer disputes an invoice for two forty-foot boxes. The sales team shows the accepted quote; finance shows a correct-looking invoice. The difference is 600 dollars.', cause: 'The quote was valid for departures until 31 October. The ship left on 2 November. The engine used the actual departure date and found the November price list, where the freight was 300 higher per box. The quote’s terms said the <b>scheduled</b> departure on the day of booking decides.', fix: 'Store the rate date and its basis with the booking, and rate on that. Compare quote and invoice line by line before sending; route differences above a small limit to a person with a reason code (extra box, changed service, expired rate, manual error). The reason codes show where the process leaks.' },
    { title: 'A demurrage bill for closed gates', symptom: 'An importer gets a detention invoice for a box returned on Monday. It includes Friday, when a storm had closed the port. The importer refuses to pay and complains to the regulator.', cause: 'The clock only knew weekends and public holidays. The closure had been announced by e-mail and never became data.', fix: 'Add a <code>port_closed</code> table fed by terminal notices, joined in the calculation (see the SQL tab). Re-run open invoices when a closure is recorded late. In the US the burden of proving that the charge is reasonable lies with the carrier, so keep the evidence: gate hours, appointment availability, the return location that was open.' },
    { title: 'A quarter of the late boxes were never billed', symptom: 'An audit compares gate events with invoices. About a quarter of the boxes that passed free time in one US port have no D&amp;D invoice.', cause: 'Billing started from the empty-return event. A depot had stopped sending it for five weeks, so the clocks never closed. When the gap was found, many charges were older than 30 days. Under the US rule the customers no longer had to pay them.', fix: 'Watch the clocks and not only the closings: list boxes past free time without a return event every day. Alert on a silent source. Issue interim invoices for long cases if the tariff allows it, and track “days since last charge” as a deadline with an owner.' },
    { title: 'The contract that nobody used', symptom: 'A shipper promised 1,000 forty-foot boxes and shipped 820. The carrier sends a shortfall fee for 180. The shipper says that 60 of its bookings were refused.', cause: 'The volume counter used only shipped boxes. Refused bookings were stored in another system without the contract number.', fix: 'Record every booking request against the contract, with its outcome. Then the shortfall is 1,000 − 820 − 60 = 120 boxes. Both sides should see the counter during the year: a shortfall noticed in June can still be shipped, one found in December can only be argued about.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A box is discharged on Monday 2 November 2026, leaves the terminal on 12 November and comes back empty on 23 November. Five free days on each clock. What do calendar and working-day free time cost?', code: `import java.math.BigDecimal;
import java.time.*;
import java.util.*;

public class Main {
    record Tier(int fromDay, String rate) {}          // fromDay counts chargeable days, starting at 1

    static BigDecimal charge(int days, List<Tier> tiers) {
        BigDecimal total = BigDecimal.ZERO;
        for (int d = 1; d <= days; d++) {
            String r = "0";
            for (Tier t : tiers) if (d >= t.fromDay()) r = t.rate();
            total = total.add(new BigDecimal(r));
        }
        return total;
    }

    /** Clock starts the day after 'start'. Free days may be calendar or working days; charged days are calendar days. */
    static int chargeableDays(LocalDate start, LocalDate end, int free, boolean workingFree) {
        int days = 0;
        for (LocalDate d = start.plusDays(1); !d.isAfter(end); d = d.plusDays(1)) {
            boolean weekend = d.getDayOfWeek().getValue() >= 6;
            if (free > 0) { if (!(workingFree && weekend)) free--; }
            else days++;
        }
        return days;
    }

    public static void main(String[] a) {
        LocalDate discharged = LocalDate.of(2026, 11, 2), gateOut = LocalDate.of(2026, 11, 12), returned = LocalDate.of(2026, 11, 23);
        List<Tier> dem = List.of(new Tier(1, "100"), new Tier(5, "150")), det = List.of(new Tier(1, "80"), new Tier(5, "120"));
        for (boolean working : new boolean[] { false, true }) {
            int d1 = chargeableDays(discharged, gateOut, 5, working), d2 = chargeableDays(gateOut, returned, 5, working);
            BigDecimal x = charge(d1, dem), y = charge(d2, det);
            System.out.println((working ? "working " : "calendar ") + d1 + "d " + x + " + " + d2 + "d " + y + " = " + x.add(y));
        }
    }
}`, options: ['calendar 5d 550 + 6d 560 = 1110\nworking 3d 300 + 4d 320 = 620', 'calendar 5d 550 + 6d 560 = 1110\nworking 5d 550 + 6d 560 = 1110', 'calendar 6d 700 + 7d 680 = 1380\nworking 4d 400 + 5d 440 = 840', 'calendar 5d 500 + 6d 480 = 980\nworking 3d 300 + 4d 320 = 620'], answer: 0, run: true, expect: 'calendar 5d 550 + 6d 560 = 1110\nworking 3d 300 + 4d 320 = 620', explain: 'Calendar: demurrage is free from 3 to 7 November and charged from 8 to 12, five days: 4 × 100 + 1 × 150 = 550. Detention is free from 13 to 17 and charged from 18 to 23, six days: 4 × 80 + 2 × 120 = 560. Working days: the first weekend does not use up free time, so demurrage is free until Monday 9 November and charged for three days; detention is free until Thursday 19 November and charged from 20 to 23, <b>including</b> the weekend, because charging runs in calendar days. The third option counts the start day as day 1.' },
    { kind: 'predict', q: 'The engine picks a rate by priority, then by newest start date. The same ten boxes are rated on three possible dates. What does it print?', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

public class Main {
    record Rate(String source, int priority, String customer, LocalDate from, LocalDate to, String usdPerFfe) {
        boolean matches(String c, LocalDate day) {
            return (customer == null || customer.equals(c)) && !day.isBefore(from) && !day.isAfter(to);
        }
    }

    static Rate pick(List<Rate> rates, String customer, LocalDate day) {
        return rates.stream().filter(r -> r.matches(customer, day))
            .min(Comparator.comparingInt(Rate::priority).thenComparing(Rate::from, Comparator.reverseOrder()))
            .orElseThrow();
    }

    public static void main(String[] a) {
        LocalDate jan = LocalDate.of(2026, 1, 1), dec = LocalDate.of(2026, 12, 31);
        List<Rate> rates = List.of(
            new Rate("TARIFF", 30, null, jan, dec, "3400"),
            new Rate("CONTRACT", 10, "ACME", jan, LocalDate.of(2026, 10, 31), "1900"),
            new Rate("CONTRACT", 10, "ACME", LocalDate.of(2026, 11, 1), dec, "2250"),
            new Rate("SPOT", 20, "ACME", LocalDate.of(2026, 10, 20), LocalDate.of(2026, 11, 5), "2100"));
        // Same shipment, three candidate dates: booked, planned sailing, actual sailing
        for (LocalDate d : List.of(LocalDate.of(2026, 10, 22), LocalDate.of(2026, 10, 30), LocalDate.of(2026, 11, 2))) {
            Rate r = pick(rates, "ACME", d);
            System.out.println(d + " " + r.source() + " " + new BigDecimal(r.usdPerFfe()).multiply(BigDecimal.valueOf(10)));
        }
        System.out.println(pick(rates, "OTHER", LocalDate.of(2026, 11, 2)).source());
    }
}`, options: ['2026-10-22 SPOT 21000\n2026-10-30 SPOT 21000\n2026-11-02 SPOT 21000\nTARIFF', '2026-10-22 CONTRACT 19000\n2026-10-30 CONTRACT 19000\n2026-11-02 CONTRACT 22500\nTARIFF', '2026-10-22 CONTRACT 19000\n2026-10-30 CONTRACT 22500\n2026-11-02 CONTRACT 22500\nTARIFF', '2026-10-22 CONTRACT 19000\n2026-10-30 CONTRACT 19000\n2026-11-02 CONTRACT 19000\nCONTRACT'], answer: 1, run: true, expect: '2026-10-22 CONTRACT 19000\n2026-10-30 CONTRACT 19000\n2026-11-02 CONTRACT 22500\nTARIFF', explain: 'Contract has priority 10 and beats spot (20) and tariff (30) whenever it is valid. The contract rate rises on 1 November. Booked on 22 October and planned for 30 October, the shipment costs 19,000; if the engine uses the actual sailing on 2 November it costs 22,500. Three days of delay are worth 3,500 dollars, which is why the date basis belongs in the contract and in the record. A customer without a contract falls through to the tariff. If this customer had accepted a spot quote on purpose, the engine must be told so: priority alone cannot know the intent.' },
    { kind: 'predict', q: 'An index-linked contract passes on half of the index move, limited to 15%. The same contract has a volume promise. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal bd(String s) { return new BigDecimal(s); }

    public static void main(String[] a) {
        // Index-linked rate: half of the index move is passed on, limited to 15% either way
        BigDecimal baseRate = bd("2000"), baseIndex = bd("2500");
        for (String now : new String[] { "2800", "3500" }) {
            BigDecimal move = bd(now).subtract(baseIndex).divide(baseIndex, 6, RoundingMode.HALF_UP);
            BigDecimal passed = move.multiply(bd("0.5")).min(bd("0.15")).max(bd("-0.15"));
            System.out.println("index " + now + " rate " + baseRate.multiply(BigDecimal.ONE.add(passed)).setScale(2, RoundingMode.HALF_UP));
        }
        // Minimum quantity commitment: 1,000 FFE promised, 820 shipped, 60 booked but refused by the carrier for lack of space
        int promised = 1_000, shipped = 820, refused = 60;
        int shortfall = Math.max(0, promised - shipped - refused);
        System.out.println("shortfall " + shortfall + " FFE = USD " + bd("250").multiply(BigDecimal.valueOf(shortfall)));
    }
}`, options: ['index 2800 rate 2240.00\nindex 3500 rate 2300.00\nshortfall 180 FFE = USD 45000', 'index 2800 rate 2120.00\nindex 3500 rate 2400.00\nshortfall 120 FFE = USD 30000', 'index 2800 rate 2120.00\nindex 3500 rate 2300.00\nshortfall 120 FFE = USD 30000', 'index 2800 rate 2120.00\nindex 3500 rate 2300.00\nshortfall 180 FFE = USD 45000'], answer: 2, run: true, expect: 'index 2800 rate 2120.00\nindex 3500 rate 2300.00\nshortfall 120 FFE = USD 30000', explain: 'From 2,500 to 2,800 the index rises 12%; half is 6%, so 2,000 becomes 2,120. From 2,500 to 3,500 it rises 40%; half is 20%, capped at 15%, so 2,300. The cap protects the shipper and the floor (−15%) protects the carrier. Shortfall: 1,000 − 820 − 60 refused = 120 boxes at 250 each. Whether refused bookings count is a contract clause: if the contract is silent, expect a dispute.' },
    { kind: 'concept', q: 'What did the US appeals court decide in September 2025 about the FMC’s demurrage and detention billing rule?', options: ['The whole rule is void', 'Demurrage is illegal in the US', 'Only the section on who may be billed (46 CFR 541.4) was set aside; contents, the 30-day issue limit and the dispute windows remain', 'The 30-day limit became 60 days'], answer: 2, explain: 'In World Shipping Council v. FMC (23 September 2025) the court found that the FMC had not explained why truckers could never be billed even when they had a direct contract with the carrier. The FMC removed 541.4 from its rules in a notice published on 29 December 2025. It says all other parts must still be followed.' },
    { kind: 'concept', q: 'A quote says “freight prepaid, destination charges collect”. Who gets which invoice?', options: ['The payer at origin gets the freight invoice; the destination THC is billed at destination, normally to the consignee, and may block release until paid', 'The consignee pays everything', 'The carrier pays the destination charges', 'The terminal invoices the shipper'], answer: 0, explain: 'One shipment, two invoices, two payers, often two currencies. The collect part acts as a lock on release unless the payer has credit. That is why the prepaid or collect flag belongs on each charge line and not on the shipment.' },
    { kind: 'concept', q: 'Carrying one 40-foot box between Asia and the EU causes 1.0 tonne of CO₂. Half of the emissions of such a voyage are covered by the EU ETS. The allowance costs EUR 80. What is the cost for 2025 and for 2026 emissions?', options: ['32 and 40', '56 and 80', '16 and 28', '28 and 40'], answer: 3, explain: '1.0 × 50% × 80 = EUR 40 at full coverage. For 2025 emissions 70% had to be covered: EUR 28. For 2026 it is 100%: EUR 40. (In 2024 it was 40%: EUR 16.) From 2026 methane and nitrous oxide count as well. The step from 70% to 100% alone raises such a surcharge by about 43%, which is close to what one carrier announced for 2026.' }
  ],
  interview: [
    { q: 'What are the parts of a freight invoice? Give an example.', a: '<p>Two 40-foot boxes, illustrative prices in dollars:</p><ul><li>Base freight 1,800 per box: 3,600</li><li>Bunker 320 per box: 640</li><li>EU emissions 90 per box: 180</li><li>Peak season 200 per box: 400</li><li>Origin THC 180 per box: 360</li><li>Documentation 50 per B/L: 50</li></ul><p>Prepaid total <b>5,230</b>. Destination THC 260 per box, collect: <b>520</b>. All in: <b>5,750</b>, or 2,875 per box, of which the base rate is only 63%. That is why “what is your rate?” is a bad question and “all-in to where, valid until when, what is excluded?” is a good one.</p>', lvl: 'core' },
    { q: 'Contract, spot and index-linked rates: compare them.', a: '<p><b>Contract</b>: fixed price for months, volume promise, some priority for space. Good for budgeting. When the market falls below it, shippers move volume to spot; when it rises far above, carriers find space for spot cargo first. So contracts are honoured best when they are near the market. <b>Spot</b>: today’s price for a near sailing; newer online products add a guaranteed slot with a fee if the box does not show up. <b>Index-linked</b>: a contract that follows a named index by a formula with a time lag, a share of the move and a cap and floor. It reduces the wish to break the contract, at the cost of a more complex system: missing index weeks, corrections, and a clear effective date for each change.</p>', fu: 'How do you store an index-linked rate so that last quarter’s invoice can be reproduced?', lvl: 'core' },
    { q: 'What is an MQC and what happens when it is missed?', a: '<p>The minimum quantity commitment is the volume (number of boxes or share of cargo) the shipper promises in a service contract. In return the carrier promises a rate and a service level. A miss may trigger a fee per missing box (“liquidated damages” or dead freight), if the contract says so. In practice many are renegotiated. For the system: count shipped, booked and <b>refused</b> requests per contract, show progress during the year, and store the clause that decides whether refused bookings count.</p>', lvl: 'deep' },
    { q: 'How are ocean prices regulated in the US?', a: '<p>The <b>Shipping Act</b>, last changed in a major way by the <b>Ocean Shipping Reform Act of 2022</b> (OSRA), is applied by the <b>Federal Maritime Commission</b>. In outline: carriers and NVOCCs publish <b>tariffs</b>; a change that raises a shipper’s cost needs 30 days’ notice, a reduction may apply at once. <b>Service contracts</b> between shippers and ocean carriers are confidential but filed with the FMC. NVOCCs have their own forms of negotiated agreements. OSRA put the burden of proof for the reasonableness of demurrage and detention on the carrier and required minimum information on such invoices. The FMC does not set the price level. In many other countries there is no filing at all, so keep tariff publication and notice periods as a rule per trade.</p>', lvl: 'deep' },
    { q: 'Explain the main surcharges and their traps.', a: '<ul><li><b>Bunker</b>: follows a fuel index with a lag. Trap: base and surcharge from different periods.</li><li><b>THC</b>: per port, local currency. Trap: a quote in dollars and an invoice in local money.</li><li><b>Peak season, congestion</b>: temporary, announced with an effective date. Trap: which date decides?</li><li><b>Currency</b>: percentage. Trap: a percentage of what?</li><li><b>War risk or emergency</b>: after an incident, at short notice. Trap: applied to boxes already at sea, or in the US without the notice that a tariff increase needs unless the regulator allows it.</li><li><b>Emissions</b>: EU ETS, and since 1 July 2026 a UK scheme for maritime emissions.</li></ul><p>In the model each surcharge has a code, a basis (per box, per B/L, percent), a currency, a validity range, a payer and a scope.</p>', lvl: 'core' },
    { q: 'How does the EU ETS reach a freight invoice?', a: '<p>Shipping companies must hand in emission allowances for voyages that touch the EU and EEA: all emissions within the area and in its ports, half of those on voyages between it and the rest of the world. It was phased in: 40% of 2024 emissions, 70% of 2025, <b>100% from 2026</b>. Allowances are handed in during the year after the emissions; the standard deadline is 30 September. From 2026 methane and nitrous oxide count too. Carriers pass the cost on per box, by trade, and usually update it every quarter with the allowance price. It is a commercial surcharge calculated by the carrier, not a tax on the shipper, so ask for the method. Emissions rules for the ship itself are in <a href="log-vessels-ports.html">Vessels, schedules &amp; port operations</a>.</p>', lvl: 'deep' },
    { q: 'Demurrage, detention, storage: define them and name the events.', a: '<p><b>Import.</b> Demurrage: from discharge (or availability) to gate-out full. Detention: from gate-out full to empty return. <b>Export.</b> Detention: from empty pickup to gate-in full. Demurrage: from gate-in full to loading. <b>Storage</b>: the terminal’s own charge for space over the same terminal time, billed separately or included. <b>Merged</b>: one clock from discharge to empty return.</p><p>A box owned by the customer (shipper-owned) has no detention, because nobody else is waiting for it. It may still have demurrage or storage. So the box’s owner is an input to the clock, see <a href="log-containers-equipment.html">Containers &amp; equipment</a>.</p>', fu: 'The box is held by customs for inspection for six days. Who pays, and should they?', lvl: 'core' },
    { q: 'What does the US billing rule of 2024 require, and what is its status?', a: '<p>The FMC rule (46 CFR Part 541, in force since 28 May 2024) covers demurrage and detention invoices of ocean carriers, NVOCCs and marine terminal operators. In outline:</p><ul><li>An invoice must contain a list of <b>required data</b>, such as identification of the shipment, free time and charge dates, the rate and its source, how to dispute, and statements that the charge follows FMC rules. If something required is missing, the billed party need not pay.</li><li>It must be issued within <b>30 calendar days</b> of the last charge. An NVOCC passing on a bill has its own 30 days.</li><li>The billed party gets at least <b>30 days</b> to ask for a reduction, refund or waiver, and the biller must try to resolve it within 30 days of the request.</li></ul><p><b>Status, December 2026:</b> on 23 September 2025 the Court of Appeals for the D.C. Circuit (<i>World Shipping Council v. FMC</i>) set aside section <b>541.4</b>, which limited who could be billed and in effect excluded truckers. The FMC removed that section in a notice published on 29 December 2025. Everything else remains. No replacement for 541.4 turned up in our search; check the FMC site.</p>', lvl: 'deep' },
    { q: 'What is the incentive principle?', a: '<p>The FMC’s interpretive rule of 2020 (46 CFR 545.5) asks whether a charge serves its purpose: a financial incentive to move cargo and return equipment. If the customer <b>could not</b> act, for example because the port was closed, no return location was open or no appointment existed, a charge does not work as an incentive and is likely to be unreasonable.</p><p>The test case was small: 510 dollars of detention for a closure of three days in 2020. An appeals court sent the FMC’s first decision back in 2024. The FMC confirmed it with better reasons, and on <b>28 April 2026</b> the D.C. Circuit upheld it (<i>Evergreen v. FMC</i>). For a designer this means: “could the customer act on this day?” must be a data field, not a debate.</p>', fu: 'How would you collect evidence that a return location was really available?', lvl: 'deep' },
    { q: 'Design a rating engine.', a: '<ol><li><b>Inputs are explicit</b>: shipment facts, rate date, rule-set version. No clock and no hidden lookups inside.</li><li><b>Rules are rows</b>: charge code, scope (lane, equipment, commodity, customer), basis, amount, currency, validity, priority. New version = new row.</li><li><b>Selection is a total order</b>: priority, then specificity, then newest start, then id. Two equal candidates must never give a random result.</li><li><b>Missing mandatory rate = error</b>, not zero.</li><li><b>Output explains itself</b>: every line carries the rule id, the quantity and the rate date.</li><li><b>Money</b> in <code>BigDecimal</code>, rounding at the line, sum of lines = total.</li><li><b>Test</b> with golden shipments and by replaying last month: the difference report is the release gate.</li></ol><p>The same idea in telecom is described in <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.</p>', fu: 'A price file is loaded late and is valid from last week. What do you do with invoices already sent?', lvl: 'deep' },
    { q: 'What does a dispute process look like?', a: '<p>States: <b>opened</b> (with reason code and disputed lines) → <b>evidence collected</b> (quote, contract clause, events, closures) → <b>decided</b>: upheld, partly credited or fully credited → <b>credit note</b> or reminder → <b>closed</b>. Rules: freeze dunning for the disputed amount only, not for the whole invoice. Deadlines come from contract or law. A waiver needs an approver and a limit, and an effect on the contract if it is given in advance. Never edit an issued invoice: issue a credit note and a new invoice. Count reasons each month: if 40% of disputes are “wrong free time”, fix the contract load, not the disputes.</p>', lvl: 'core' },
    { q: 'Where does revenue leak, and how do you find it?', a: '<ul><li>Boxes past free time with no invoice, because an event is missing or went to the wrong journey.</li><li>Charges that the engine could not find and set to zero.</li><li>Contract rates used by customers who are not on the named account.</li><li>Free time given by e-mail and never entered, or entered and never ended.</li><li>Services performed but not billed: weighing, storage, a changed destination, a B/L amendment.</li><li>Currency taken at the wrong date.</li><li>US charges invoiced after 30 days.</li></ul><p>Method: compute the <b>expected</b> bill independently from events and rules, compare with the actual one, and rank the differences by money. It is a <b>reconciliation</b>, run daily. Overbilling shows up in the same report; correct it too, before the customer finds it.</p>', lvl: 'deep' },
    { q: 'Where would you use Python AI agents here?', a: '<p>Good uses: extracting rates, free time and clauses from contract PDFs into the rule table, with the page cited and a person approving; checking a carrier’s invoice against contract and events for an importer; drafting a dispute letter with the list of charged days and the closure notice attached; sorting incoming disputes by reason. Bad uses: letting a model calculate the amount or grant a waiver. The arithmetic belongs in the tested engine, which the agent calls as a tool. Checks: extracted numbers must be found literally in the source text, currency and unit must be present, validity ranges may not overlap, and a sample is compared with a human’s reading every month.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p><b>How they were checked:</b> by web search in December 2026. Only search extracts were read, not the full legal texts; the list of required invoice contents in particular should be read in 46 CFR 541.6 itself. All prices and free-time examples are invented. This is not legal advice.</p><ul><li><a href="https://www.fmc.gov/articles/u-s-court-of-appeals-issues-decision-in-case-on-demurrage-and-detention-billing-practices/" target="_blank" rel="noopener">FMC on the court decision of 23 September 2025</a> and the <a href="https://public-inspection.federalregister.gov/2025-23920.pdf" target="_blank" rel="noopener">Federal Register notice removing 541.4</a> (docket FMC-2025-0107)</li><li><a href="https://www.federalregister.gov/documents/2024/02/26/2024-02926/demurrage-and-detention-billing-requirements" target="_blank" rel="noopener">The 2024 final rule</a>, <a href="https://www.law.cornell.edu/cfr/text/46/541.7" target="_blank" rel="noopener">46 CFR 541.7</a> and <a href="https://www.law.cornell.edu/cfr/text/46/541.6" target="_blank" rel="noopener">541.6</a></li><li><a href="https://media.cadc.uscourts.gov/opinions/docs/2026/04/25-1104-2170734.pdf" target="_blank" rel="noopener">Evergreen v. FMC, D.C. Circuit, 28 April 2026</a> and the <a href="https://www.govinfo.gov/content/pkg/FR-2020-05-18/pdf/2020-09370.pdf" target="_blank" rel="noopener">2020 interpretive rule</a></li><li><a href="https://www.law.cornell.edu/uscode/text/46/40501" target="_blank" rel="noopener">46 U.S.C. 40501</a> and <a href="https://www.law.cornell.edu/cfr/text/46/520.8" target="_blank" rel="noopener">46 CFR 520.8</a> (tariff notice); <a href="https://www.fmc.gov/osra-2022-implementation/" target="_blank" rel="noopener">FMC on OSRA 2022</a></li><li><a href="https://climate.ec.europa.eu/areas-action/transport-decarbonisation/reducing-emissions-shipping-sector_en" target="_blank" rel="noopener">European Commission: shipping in the EU ETS</a>, <a href="https://www.ukpandi.com/news-and-resources/news/article/eu-ets-and-shipping-from-1-january-2026/" target="_blank" rel="noopener">UK P&amp;I on 2026</a>, <a href="https://www.dnv.com/maritime/insights/topics/uk-emissions-trading-scheme/" target="_blank" rel="noopener">DNV on the UK ETS</a></li><li><a href="https://terms.maersk.com/dnd" target="_blank" rel="noopener">One carrier’s published D&amp;D terms</a> as an example of merged and separate clocks</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Rating engine with explainable lines (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

public enum Basis { PER_CONTAINER, PER_BL, PERCENT_OF_FREIGHT }
enum Terms { PREPAID, COLLECT }

/** One row of a price list. Lower priority number wins: 10 contract, 20 spot, 30 tariff (illustrative order). */
record ChargeRule(String ruleId, String chargeCode, String lane, String equipment, String customer, int priority,
                  Basis basis, BigDecimal amount, String currency, Terms terms, LocalDate from, LocalDate to) {
    boolean matches(Shipment s, LocalDate rateDate) {
        return lane.equals(s.lane()) && (equipment == null || equipment.equals(s.equipment()))
            && (customer == null || customer.equals(s.customer()))
            && !rateDate.isBefore(from) && !rateDate.isAfter(to);
    }
    int specificity() { return (customer != null ? 2 : 0) + (equipment != null ? 1 : 0); }
}

record Shipment(String customer, String lane, String equipment, int containers) {}

/** Every line remembers the rule that produced it. Without that, no dispute can be answered. */
record InvoiceLine(String chargeCode, BigDecimal amount, String currency, Terms terms, String ruleId) {}

final class RatingEngine {
    private static final Comparator<ChargeRule> BEST = Comparator.comparingInt(ChargeRule::priority)
        .thenComparing(Comparator.comparingInt(ChargeRule::specificity).reversed())
        .thenComparing(ChargeRule::from, Comparator.reverseOrder())
        .thenComparing(ChargeRule::ruleId);                      // total order: the same input always picks the same rule

    /** rateDate is an input, stored with the result. It is never LocalDate.now(). */
    static List<InvoiceLine> rate(Shipment s, LocalDate rateDate, Collection<ChargeRule> rules, Set<String> mandatory) {
        Map<String, ChargeRule> chosen = new TreeMap<>();
        for (ChargeRule r : rules)
            if (r.matches(s, rateDate))
                chosen.merge(r.chargeCode(), r, (x, y) -> BEST.compare(x, y) <= 0 ? x : y);
        for (String code : mandatory)
            if (!chosen.containsKey(code)) throw new IllegalStateException("no " + code + " rate on " + rateDate);  // never bill 0

        ChargeRule freight = chosen.get("OFR");
        BigDecimal boxes = BigDecimal.valueOf(s.containers());
        BigDecimal freightTotal = freight.amount().multiply(boxes);
        List<InvoiceLine> lines = new ArrayList<>();
        for (ChargeRule r : chosen.values()) {
            BigDecimal amount = switch (r.basis()) {
                case PER_CONTAINER      -> r.amount().multiply(boxes);
                case PER_BL             -> r.amount();
                case PERCENT_OF_FREIGHT -> freightTotal.multiply(r.amount()).movePointLeft(2);
            };
            String ccy = r.basis() == Basis.PERCENT_OF_FREIGHT ? freight.currency() : r.currency();
            lines.add(new InvoiceLine(r.chargeCode(), amount.setScale(2, RoundingMode.HALF_UP), ccy, r.terms(), r.ruleId()));
        }
        return lines;
    }
}`, note: 'Run with the example rates, it gives seven lines that add up to 5,750.00: 5,230 prepaid and 520 collect. The contract rate C1 beats the tariff rate T1 by priority. A mandatory charge without a rate stops the invoice.' },
    { title: 'D&D clock, one row per day (Postgres)', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE dnd_tariff (                               -- one row per version; versions of one tariff may not overlap
  tariff_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  port       char(5) NOT NULL,
  equipment  text NOT NULL,
  charge     text NOT NULL CHECK (charge IN ('DEMURRAGE', 'DETENTION')),
  free_days  int  NOT NULL,
  free_basis text NOT NULL CHECK (free_basis IN ('CALENDAR', 'WORKING')),
  valid      daterange NOT NULL,
  EXCLUDE USING gist (port WITH =, equipment WITH =, charge WITH =, valid WITH &&)
);
CREATE TABLE dnd_tier (tariff_id bigint REFERENCES dnd_tariff, from_day int, usd_per_day numeric(10,2), PRIMARY KEY (tariff_id, from_day));
CREATE TABLE port_closed (port char(5), day date, reason text, PRIMARY KEY (port, day));     -- holidays and closures
CREATE TABLE dnd_clock (container_no char(11), port char(5), equipment text, charge text, started date, stopped date);

INSERT INTO dnd_tariff (port, equipment, charge, free_days, free_basis, valid) VALUES
  ('USXXX', '40HC', 'DEMURRAGE', 5, 'WORKING', '[2026-01-01,2027-01-01)'),
  ('USXXX', '40HC', 'DETENTION', 5, 'WORKING', '[2026-01-01,2027-01-01)');
INSERT INTO dnd_tier VALUES (1, 1, 100), (1, 5, 150), (2, 1, 80), (2, 5, 120);
INSERT INTO port_closed VALUES ('USXXX', '2026-11-20', 'storm: gates shut');
INSERT INTO dnd_clock VALUES ('CSQU3054383', 'USXXX', '40HC', 'DEMURRAGE', '2026-11-02', '2026-11-12'),
                             ('CSQU3054383', 'USXXX', '40HC', 'DETENTION', '2026-11-12', '2026-11-23');

-- One row per day, so that every charged day can be explained on the invoice.
WITH days AS (
  SELECT c.container_no, c.charge, t.tariff_id, t.free_days, g.day::date AS day, p.day IS NOT NULL AS closed,
         coalesce(sum(CASE WHEN t.free_basis = 'CALENDAR' OR (extract(isodow FROM g.day) < 6 AND p.day IS NULL) THEN 1 ELSE 0 END)
           OVER (PARTITION BY c.container_no, c.charge ORDER BY g.day
                 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS free_used_before
  FROM dnd_clock c
  JOIN dnd_tariff t ON t.port = c.port AND t.equipment = c.equipment AND t.charge = c.charge AND t.valid @> c.started
  CROSS JOIN LATERAL generate_series(c.started + 1, c.stopped, interval '1 day') AS g(day)
  LEFT JOIN port_closed p ON p.port = c.port AND p.day = g.day::date
), numbered AS (                                        -- charged days: free time used up, and the gate was open
  SELECT *, row_number() OVER (PARTITION BY container_no, charge ORDER BY day) AS charge_day
  FROM days WHERE free_used_before >= free_days AND NOT closed
)
SELECT n.container_no, n.charge, min(n.day) AS from_day, max(n.day) AS to_day, count(*) AS days, sum(r.usd_per_day) AS usd
FROM numbered n
CROSS JOIN LATERAL (SELECT usd_per_day FROM dnd_tier r
                    WHERE r.tariff_id = n.tariff_id AND r.from_day <= n.charge_day ORDER BY from_day DESC LIMIT 1) r
GROUP BY n.container_no, n.charge ORDER BY n.charge;
-- CSQU3054383 | DEMURRAGE | 2026-11-10 | 2026-11-12 | 3 | 300.00
-- CSQU3054383 | DETENTION | 2026-11-21 | 2026-11-23 | 3 | 240.00      (the closed 20 November is not charged)`, note: 'Tested on PostgreSQL 16. Free time runs in working days, charging in calendar days, and closed days are never charged. Free time is “used up before this day”, not “up to this day”: with the second version, a weekend right after the last free day would be missed. The exclusion constraint makes overlapping tariff versions impossible.' }
  ]
});
