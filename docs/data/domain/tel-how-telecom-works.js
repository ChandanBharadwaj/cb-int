IA.register({
  track: 'domain',
  slug: 'tel-how-telecom-works',
  title: 'How a mobile operator works',
  tagline: 'A mobile operator rents out <b>access to a radio network</b> it spent tens of billions to build. Almost all costs are fixed, so the business is a subscription machine: win a subscriber once, keep them for years, and measure everything in <b>ARPU</b>, <b>churn</b> and <b>net additions</b>.',
  tldr: {
    problem: 'Engineers on telecom systems often know their own service (activation, billing, a store app) but cannot explain why the business obsesses over a 0.1 point change in churn, why phones are sold at no profit, or what the difference is between an operator, a prepaid sub-brand and an MVNO.',
    model: 'An operator owns three scarce assets: <b>spectrum licences</b> (the right to transmit on certain frequencies), a <b>radio access network</b> (cell sites) and a <b>core network</b> (the computers that authenticate subscribers and route traffic). It sells monthly connectivity on top. Building is capital expenditure paid up front; revenue arrives month by month. Profit therefore depends on how many subscribers stay, for how long, at what monthly price, and what it cost to win them.',
    hook: 'Four numbers explain most business decisions: <b>gross additions</b> (new subscribers), <b>churn</b> (share leaving each month), <b>ARPU</b> (monthly revenue per subscriber) and <b>acquisition cost</b>. Net additions = gross additions − disconnects. Average lifetime in months ≈ 1 ÷ monthly churn.',
    facts: [
      { v: '1 ÷ churn', l: 'average subscriber lifetime in months: 1% monthly churn means about 100 months, 2% means about 50' },
      { v: '3 bands', l: 'low band (below 1 GHz) for coverage, mid band (about 1–6 GHz) for the balance of coverage and capacity, high band or mmWave (24 GHz and up) for capacity over short range' },
      { v: 'MNO / MVNO', l: 'a mobile network operator owns spectrum and network; a mobile virtual network operator owns the brand and the customer and rents the network wholesale' }
    ]
  },
  intro: {
    what: 'A mobile network operator (MNO) sells connectivity: voice, messaging and above all data. Around that it sells devices (phones, watches, tablets), home broadband delivered over the mobile network (<b>fixed wireless access</b>), business services, and wholesale capacity to other brands. A large US operator serves customers through <b>postpaid</b> plans (billed monthly after a credit check, often family plans with several lines), <b>prepaid</b> brands (pay in advance, no credit check), company-owned stores, independent dealers, web, app and call centres.',
    analogy: { icon: '🛣️', title: 'A toll road with a monthly pass', text: 'Building the road costs a fortune before the first car arrives, and one more car costs almost nothing. So the owner sells monthly passes and fights to keep every pass holder. The land rights are the spectrum, the lanes are the radio sites, the toll gates and control room are the core network. Selling the car at cost to get the driver onto a two-year pass is the phone deal.' },
    steps: [
      { t: 'Acquire spectrum', d: 'Radio frequencies are a public resource. A regulator (in the US, the FCC) licenses blocks of spectrum, mostly by auction, per geographic area and for long terms. Without a licence an operator cannot transmit. Spectrum is bought years before it earns anything.' },
      { t: 'Build the network', d: 'Radios and antennas are mounted on towers and rooftops (<b>cell sites</b>). Many towers belong to separate tower companies and are leased. Sites connect by fibre or microwave (<b>backhaul</b>) to the <b>core</b>. See <a href="tel-network-for-engineers.html">The network for app engineers</a>.' },
      { t: 'Package and price', d: 'Marketing defines plans: unlimited tiers, number of lines, hotspot allowance, streaming perks, device offers. These live in a product catalog. See <a href="tel-bss-oss.html">BSS &amp; OSS</a>.' },
      { t: 'Sell and activate', d: 'A customer buys in a store, at a dealer, online or by phone. The operator checks credit, takes the order, assigns a number and a SIM, and provisions the line on the network. See <a href="tel-subscriber-lifecycle.html">Subscriber lifecycle &amp; identifiers</a> and <a href="ret-how-retail-works.html">How retail works</a>.' },
      { t: 'Charge and collect', d: 'Usage is measured, rated against the plan and billed each month, with device instalments on the same bill. See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.' },
      { t: 'Retain', d: 'Care, network quality, upgrade offers and loyalty perks exist to keep churn low. A retained subscriber needs no new acquisition cost. Fraud and regulation shape every step: see <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.' }
    ],
    widget: 'tel-how-telecom-works-intro',
    terms: [
      ['postpaid', 'The customer passes a credit check and is billed monthly. Higher ARPU, lower churn, device financing available. The most valuable segment.'],
      ['prepaid', 'The customer pays before using the service. No credit check, no bill, higher churn. Often sold under separate brands.'],
      ['ARPU', 'Average revenue per user: service revenue for a period divided by average subscribers, per month.'],
      ['ARPA', 'Average revenue per account. One family account may hold five lines, so ARPA is a multiple of ARPU.'],
      ['churn', 'Share of the subscriber base that disconnects in a month. Reported separately for postpaid phone lines.'],
      ['net additions', 'Gross additions minus disconnects in a period. The headline growth number each quarter.'],
      ['MVNO', 'Mobile virtual network operator. Sells service under its own brand using a host operator’s network under a wholesale contract.'],
      ['capex', 'Capital expenditure: spectrum, radios, fibre, core software. Depreciated over years rather than expensed at once.']
    ]
  },
  visual: {
    title: 'Subscriber base simulator',
    caption: 'Set how many customers join each month, what share leaves, what each pays and what it costs to win one. The chart shows the base over 24 months. The tiles show service revenue, the payback period of one acquisition and the level at which the base stops growing. Double the churn and watch what happens to the ceiling.'
  },
  gotchas: [
    { trap: 'Reading monthly churn as a small number', why: '1% a month sounds negligible. Compounded, 0.99<sup>12</sup> = 0.886, so 11.4% of the base is gone in a year. At 2% a month, 0.98<sup>12</sup> = 0.785: 21.5% gone. The operator must replace those before it grows by a single line.', fix: 'Always convert: annual loss = 1 − (1 − c)<sup>12</sup>, average lifetime ≈ 1 ÷ c months. Then a 0.1 point change has an obvious price.' },
    { trap: 'Mixing up subscribers, lines, accounts and customers', why: 'A family account is one customer, one bill, five lines. A smartwatch or tablet line counts as a subscriber but pays far less than a phone. Operators therefore report “postpaid phone” figures separately from “postpaid other” (connected devices), and ARPA next to ARPU.', fix: 'In data models and dashboards name the grain: account, line (subscriber), device. Never average across phone and non-phone lines without saying so.' },
    { trap: 'Counting device sales as the business', why: 'Equipment revenue is large but is roughly matched by equipment cost. Handsets are sold near cost, or with promotional credits below cost, to win the service contract. Investors look at <b>service revenue</b> and at EBITDA.', fix: 'Keep service revenue and equipment revenue as separate measures everywhere. A promotion is judged by the service revenue it retains or adds, net of the device subsidy.' },
    { trap: 'Assuming an MVNO or sub-brand runs its own network', why: 'An MVNO rents access from a host operator and pays wholesale per subscriber or per unit of usage. It owns marketing, the customer relationship and often its own billing. A <b>sub-brand</b> is a second brand owned by the operator itself, usually prepaid, on the same network.', fix: 'Ask who owns three things: the spectrum and radio network, the core and SIM identity, the billing and customer relationship. The answers define MNO, full MVNO, light MVNO, sub-brand.' },
    { trap: 'Believing coverage maps and capacity are the same thing', why: 'Low-band signals travel far and through walls but carry little data per site. Mid band carries much more over a shorter distance. A phone can show full bars on low band and still be slow in a busy area.', fix: 'Talk about coverage (can I connect) and capacity (how much the cell can carry) separately. Mid-band depth is what made 5G faster in practice.' },
    { trap: 'Treating voluntary and involuntary churn alike', why: 'Voluntary churn is a customer choosing to leave, usually by porting the number to a competitor. Involuntary churn is the operator disconnecting for non-payment or fraud. Causes, owners and remedies differ completely.', fix: 'Carry a disconnect reason on every deactivation. Retention offers target voluntary churn; credit policy and collections target involuntary churn.' }
  ],
  scenarios: [
    { title: 'Net additions look great, revenue does not', symptom: 'A quarter reports strong postpaid net additions. Service revenue barely moves. Finance asks the data team to explain.', cause: 'Most additions were low-priced lines: free additional lines under a promotion, tablets and watches. Subscriber count rose, ARPU fell. Dividing revenue by a base that suddenly contains many near-zero lines dilutes the average.', fix: 'Report additions by line type (phone, other) and by paying status. Track ARPA alongside ARPU: if accounts add lines, ARPA rises even when ARPU falls. Make the promotion’s cost visible as contra-revenue (bill credits) rather than hiding it in a lower plan price.' },
    { title: 'A churn spike that was really a clean-up', symptom: 'Monthly churn jumps by 0.3 points. Marketing blames a competitor’s launch. Port-out volumes are normal.', cause: 'A collections policy change moved a backlog of long-suspended, non-paying lines to deactivated in one month. The lines had been lost economically for a long time; only the status changed.', fix: 'Split churn into voluntary (port-out, customer request) and involuntary (non-pay, fraud). Annotate policy changes on the metric. Age suspended lines on a steady schedule so write-offs do not arrive in lumps.' },
    { title: 'A wholesale partner’s subscribers appear as retail', symptom: 'After an integration release the retail subscriber count is too high by exactly the size of one MVNO partner’s base.', cause: 'MVNO lines are provisioned on the same network and share identifier ranges. A new feed did not carry the wholesale indicator, so a downstream report classified every active SIM as a retail subscriber.', fix: 'Carry brand and business segment (retail postpaid, retail prepaid, wholesale, IoT) as mandatory attributes from provisioning onward. Reconcile subscriber counts by segment between the network subscriber database, billing and the reporting warehouse every day.' },
    { title: 'Fixed wireless sold where the cell is full', symptom: 'Home internet customers in one suburb complain of slow evenings. Mobile customers on the same sites complain too.', cause: 'A home broadband line uses many times the data of a phone. The offer was sold by address without checking spare capacity on the serving sector.', fix: 'Gate fixed wireless sales by an address-level eligibility service fed by network capacity data, and refresh it as load changes. This is a real integration between sales systems and network planning, not a marketing flag.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Two operators each start with 10,000 subscribers and add nobody. One loses 1% a month, the other 2%. How many are left after 12 months (rounded), and what is the average lifetime in months (1 ÷ churn)?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal left(String churn, int months) {
        BigDecimal keep = BigDecimal.ONE.subtract(new BigDecimal(churn));
        return new BigDecimal(10000).multiply(keep.pow(months)).setScale(0, RoundingMode.HALF_UP);
    }
    static BigDecimal lifetime(String churn) {
        return BigDecimal.ONE.divide(new BigDecimal(churn), 0, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        System.out.println(left("0.01", 12) + " " + left("0.02", 12) + " "
            + lifetime("0.01") + " " + lifetime("0.02"));
    }
}`, options: ['8800 7600 12 12', '8864 7847 100 50', '8864 7847 12 24', '9000 8000 100 50'], answer: 1, run: true, expect: '8864 7847 100 50', explain: 'Churn compounds: 0.99<sup>12</sup> = 0.8864 and 0.98<sup>12</sup> = 0.7847. Doubling monthly churn halves the average lifetime from 100 to 50 months, and therefore roughly halves the value of every acquisition.' },
    { kind: 'predict', q: 'It costs 450 to acquire a subscriber. ARPU is 50 a month and 60% of that is left after the direct costs of serving. Monthly churn is 1%. Print payback months, lifetime contribution and lifetime value net of acquisition cost.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal cac = new BigDecimal("450");
        BigDecimal arpu = new BigDecimal("50");
        BigDecimal margin = new BigDecimal("0.60");
        BigDecimal churn = new BigDecimal("0.01");

        BigDecimal monthly = arpu.multiply(margin);                           // contribution per month
        BigDecimal payback = cac.divide(monthly, 0, RoundingMode.CEILING);
        BigDecimal lifetimeMonths = BigDecimal.ONE.divide(churn, 0, RoundingMode.HALF_UP);
        BigDecimal lifetime = monthly.multiply(lifetimeMonths).setScale(0, RoundingMode.HALF_UP);
        System.out.println(payback + " " + lifetime + " " + lifetime.subtract(cac));
    }
}`, options: ['9 5000 4550', '15 3000 2550', '15 1500 1050', '9 3000 2550'], answer: 1, run: true, expect: '15 3000 2550', explain: 'Contribution is 50 × 0.60 = 30 a month, so 450 is recovered in 15 months. Over an average lifetime of 100 months the subscriber contributes 3,000, or 2,550 after acquisition cost. At 2% churn the lifetime contribution halves to 1,500 while the 450 stays the same.' },
    { kind: 'predict', q: 'Three accounts hold 2, 4 and 6 lines and pay 120, 200 and 280 in service revenue this month. Print ARPA and ARPU.', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    record Account(int lines, String revenue) {}
    public static void main(String[] a) {
        var accounts = java.util.List.of(new Account(2, "120"), new Account(4, "200"), new Account(6, "280"));
        BigDecimal revenue = BigDecimal.ZERO;
        int lines = 0;
        for (Account x : accounts) { revenue = revenue.add(new BigDecimal(x.revenue())); lines += x.lines(); }
        BigDecimal arpa = revenue.divide(new BigDecimal(accounts.size()), 2, RoundingMode.HALF_UP);
        BigDecimal arpu = revenue.divide(new BigDecimal(lines), 2, RoundingMode.HALF_UP);
        System.out.println(arpa + " " + arpu);
    }
}`, options: ['200.00 50.00', '50.00 200.00', '200.00 51.67', '600.00 50.00'], answer: 0, run: true, expect: '200.00 50.00', explain: 'Revenue 600 over 3 accounts gives ARPA 200; over 12 lines gives ARPU 50. Note the per-line price falls as lines are added (60, 50, 46.67): multi-line discounts lower ARPU and raise ARPA, and big accounts churn less.' },
    { kind: 'concept', q: 'An operator adds 30,000 subscribers a month and loses 1.5% of its base a month. With nothing else changing, the base drifts towards which size?', options: ['It grows without limit', '2,000,000', '450,000', '30,000'], answer: 1, explain: 'The base is stable when disconnects equal additions: base × 0.015 = 30,000, so base = 2,000,000. Above that the operator loses more than it adds. Lower churn raises the ceiling; that is why retention beats acquisition for a mature operator.' },
    { kind: 'concept', q: 'Which statement about spectrum bands is correct?', options: ['High band travels furthest', 'Low band gives wide coverage with limited capacity; high band gives large capacity over short range', 'All bands behave the same; only the licence price differs', 'Mid band cannot be used for 5G'], answer: 1, explain: 'Lower frequencies propagate further and penetrate buildings but the blocks are narrow. Higher frequencies offer wide blocks, so much more capacity, but reach hundreds of metres. Mid band is the compromise that carries most 5G traffic.' },
    { kind: 'concept', q: 'A supermarket sells mobile plans under its own name. It has no spectrum. What is it, and who does it pay?', options: ['An MNO; it pays the regulator', 'An MVNO; it pays a host operator wholesale charges for network use', 'A tower company; it pays rent', 'A dealer; it earns commission only'], answer: 1, explain: 'An MVNO owns the brand, pricing and customer and buys network access wholesale. A dealer is different: it sells the operator’s own plans and is paid commission; the customer belongs to the operator.' },
    { kind: 'concept', q: 'Why do operators report “postpaid phone churn” rather than one churn figure?', options: ['Regulators require it', 'Phone lines carry most revenue; mixing in prepaid and low-revenue connected devices hides what happens to the valuable base', 'Prepaid customers cannot churn', 'It makes the number larger'], answer: 1, explain: 'Prepaid churn is several times postpaid churn, and tablets or watches pay little. One blended number would move with mix rather than with customer behaviour. Segmenting the metric is the first rule of telecom reporting.' }
  ],
  interview: [
    { q: 'Explain in two minutes how a mobile operator makes money.', a: 'It buys spectrum licences and builds a radio and core network: very large fixed costs. It then sells monthly connectivity plans. Because one more subscriber costs little to serve, profit comes from scale and from keeping subscribers. Revenue splits into <b>service revenue</b> (plans, fees, roaming, wholesale) and <b>equipment revenue</b> (devices, roughly at cost). The levers are gross additions, churn, ARPU and the cost of acquiring and retaining customers. EBITDA and free cash flow after capex are what investors watch.', lvl: 'core' },
    { q: 'What are ARPU and ARPA, and when would they move in opposite directions?', a: 'ARPU is service revenue per subscriber (line) per month. ARPA is per account. If families add discounted or free lines, the average line pays less (ARPU down) while the account pays more in total (ARPA up). Both must state what is included: phone lines only or all connected devices, with or without device instalments (normally without).', lvl: 'core' },
    { q: 'Why does a 0.1 point change in churn matter?', a: 'Lifetime ≈ 1 ÷ churn. Moving from 1.0% to 0.9% monthly raises average lifetime from 100 to 111 months, about 11% more lifetime revenue from every existing and future subscriber, with no acquisition cost. On a base of tens of millions that is hundreds of thousands of lines a year that do not have to be replaced.', fu: 'How would you measure whether a retention offer worked? Hold out a control group; compare churn and net revenue after credits over at least several bill cycles.', lvl: 'core' },
    { q: 'Postpaid versus prepaid: what differs for systems?', a: '<ul><li><b>Credit</b>: postpaid needs a credit check and has receivables, collections and write-offs; prepaid has a balance that must be positive.</li><li><b>Charging</b>: prepaid needs real-time (online) charging against the balance; postpaid is rated and billed after the fact, though modern stacks charge both in one convergent system.</li><li><b>Billing</b>: postpaid produces invoices on a bill cycle; prepaid has top-ups and plan renewals.</li><li><b>Devices</b>: financing is a postpaid feature.</li></ul>See <a href="tel-usage-rating-billing.html">Usage, rating &amp; billing</a>.', lvl: 'core' },
    { q: 'What is an MVNO and what does the host operator provide?', a: 'A brand that sells mobile service without owning spectrum. The host provides radio access and, depending on the model, core network functions, SIM profiles and provisioning interfaces. A <b>light</b> MVNO is mostly marketing and distribution on the host’s systems. A <b>full</b> MVNO runs its own core, SIMs, numbering and billing and buys only radio access. The contract defines wholesale rates, service parity and traffic priority; onboarding and settlement are on <a href="tel-business-iot-wholesale.html">Business, IoT &amp; wholesale</a>.', fu: 'What must the host’s systems support? Tenant separation by brand, wholesale usage feeds and wholesale billing, and provisioning APIs the partner calls.', lvl: 'deep' },
    { q: 'Why is spectrum so central, and what is the low/mid/high trade-off?', a: 'Spectrum is finite and licensed. Capacity of a cell depends on how much spectrum it uses and how efficiently. <b>Low band</b> covers rural areas and indoors with few sites. <b>Mid band</b> gives wide channels with usable range and is the backbone of 5G. <b>High band</b> gives very high speeds in dense spots only. An operator’s spectrum portfolio shapes its network cost and its marketing claims.', lvl: 'core' },
    { q: 'What is roaming and what is interconnect?', a: '<b>Roaming</b>: a subscriber uses a visited operator’s network, at home or abroad, under a roaming agreement. The visited operator charges the home operator a wholesale rate; the home operator charges its customer under the retail plan. <b>Interconnect</b>: operators hand calls and messages to each other so customers of one can reach customers of another, and settle termination charges where they apply. Both create inter-operator records that must be reconciled.', lvl: 'core' },
    { q: 'How is an operator organised, and where does IT sit?', a: '<ul><li><b>Network / technology</b>: spectrum, radio, core, operations.</li><li><b>Consumer and business sales</b>, marketing, <b>retail</b> (owned stores, dealers), digital channels.</li><li><b>Care</b>: call centres, chat, retention.</li><li><b>Finance</b>: billing, collections, revenue assurance, fraud.</li><li><b>IT</b>: the BSS (customer, order, billing) and OSS (provisioning, inventory, assurance) systems that connect all of the above.</li></ul>Most application engineers work in BSS or in the integration layer between BSS and the network. See <a href="tel-bss-oss.html">BSS &amp; OSS</a>.', lvl: 'core' },
    { q: 'What is fixed wireless access and why did operators push it?', a: 'Home broadband delivered over the mobile network to a receiver in the home instead of over cable or fibre. It reuses spectrum and sites that already exist, so spare 5G mid-band capacity turns into a new revenue line with little extra capex. The constraint is capacity: a home uses far more data than a phone, so sales are limited by address to sectors with headroom (worked numbers on <a href="tel-broadband-field-service.html">Home broadband &amp; field service</a>).', lvl: 'deep' },
    { q: 'Which metrics would you put on a dashboard for the consumer business?', a: 'By segment (postpaid phone, postpaid other, prepaid, home internet): gross additions, disconnects, net additions, churn split voluntary/involuntary, ARPU and ARPA, port-in to port-out ratio, upgrade rate, cost per gross addition, bad debt as a share of revenue, and care contacts per subscriber. Every metric needs an agreed grain and effective date; most disputes are about definitions, not arithmetic.', lvl: 'deep' },
    { q: 'Who regulates a mobile operator?', a: 'In the US the <b>FCC</b> licenses spectrum and regulates carriers (number portability, emergency calling, customer data privacy, robocall rules); state commissions and attorneys general, the FTC and consumer law also apply. Elsewhere a national regulator plays the same role, for example Ofcom in the UK or TRAI with the Department of Telecommunications in India. Details are in <a href="tel-devices-credit-fraud.html">Devices, credit, fraud &amp; regulation</a>.', lvl: 'core' },
    { q: 'Tell me about the telecom domain you worked in. How do you structure the answer?', a: 'One sentence on the business (subscription connectivity on a capital-heavy network). One on where your system sat (for example order management between sales channels and provisioning). Then the entities and identifiers you handled, the volumes, the hard parts (long-running orders, fallout, idempotent retries, effective-dated data, reconciliation with billing) and one incident you fixed. Speak about the domain and your contribution, never about confidential internals.', lvl: 'deep' }
  ],
  code: [
    { title: 'Subscriber KPIs from a line history (Postgres)', lang: 'sql', code: `-- One row per line per state period (effective-dated).
CREATE TABLE line_status_history (
  line_id      bigint      NOT NULL,
  segment      text        NOT NULL CHECK (segment IN ('POSTPAID_PHONE','POSTPAID_OTHER','PREPAID','HOME_INTERNET','WHOLESALE')),
  status       text        NOT NULL CHECK (status IN ('ACTIVE','SUSPENDED','DEACTIVATED')),
  reason       text,                                  -- PORT_OUT, CUSTOMER_REQUEST, NON_PAY, FRAUD ...
  valid_from   date        NOT NULL,
  valid_to     date        NOT NULL DEFAULT 'infinity',
  PRIMARY KEY (line_id, valid_from)
);

-- Monthly churn by segment: disconnects in the month / average of opening and closing base.
WITH m AS (SELECT date '2026-11-01' AS d0, date '2026-12-01' AS d1),
opening AS (
  SELECT segment, count(*) AS n FROM line_status_history, m
  WHERE status <> 'DEACTIVATED' AND valid_from < d0 AND valid_to >= d0 GROUP BY segment),
closing AS (
  SELECT segment, count(*) AS n FROM line_status_history, m
  WHERE status <> 'DEACTIVATED' AND valid_from < d1 AND valid_to >= d1 GROUP BY segment),
disc AS (
  SELECT segment,
         count(*) AS n,
         count(*) FILTER (WHERE reason IN ('NON_PAY','FRAUD')) AS involuntary
  FROM line_status_history, m
  WHERE status = 'DEACTIVATED' AND valid_from >= d0 AND valid_from < d1 GROUP BY segment)
SELECT o.segment, o.n AS opening, c.n AS closing, d.n AS disconnects, d.involuntary,
       round(100.0 * d.n / ((o.n + c.n) / 2.0), 2) AS churn_pct
FROM opening o JOIN closing c USING (segment) LEFT JOIN disc d USING (segment)
ORDER BY o.segment;`, note: 'The definition (which statuses count as the base, which denominator) is a business decision. Put it in one shared query, not in each report.' },
    { title: 'Unit economics (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

/** Per-subscriber economics for one segment. Money is BigDecimal, rates are fractions. */
record UnitEconomics(BigDecimal arpu, BigDecimal contributionMargin,
                     BigDecimal monthlyChurn, BigDecimal acquisitionCost) {

    BigDecimal monthlyContribution() { return arpu.multiply(contributionMargin); }

    /** Average lifetime in months for a constant monthly churn. */
    BigDecimal lifetimeMonths() { return BigDecimal.ONE.divide(monthlyChurn, MathContext.DECIMAL64); }

    BigDecimal lifetimeValue() {
        return monthlyContribution().multiply(lifetimeMonths())
                .subtract(acquisitionCost).setScale(2, RoundingMode.HALF_UP);
    }

    int paybackMonths() {
        return acquisitionCost.divide(monthlyContribution(), 0, RoundingMode.CEILING).intValueExact();
    }

    /** Share of a cohort still active after n months. */
    BigDecimal survival(int months) {
        return BigDecimal.ONE.subtract(monthlyChurn).pow(months, MathContext.DECIMAL64);
    }

    /** Base at which disconnects equal a constant flow of gross additions. */
    static BigDecimal steadyStateBase(BigDecimal grossAddsPerMonth, BigDecimal monthlyChurn) {
        return grossAddsPerMonth.divide(monthlyChurn, 0, RoundingMode.HALF_UP);
    }
}`, note: 'A simple model with constant churn and no discounting. Real models use survival curves by tenure and discount future cash, but the shape of the answer is the same.' }
  ]
});
