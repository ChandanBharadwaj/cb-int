IA.register({
  track: 'domain',
  slug: 'co-fidelity',
  title: 'Fidelity Investments (FMR): the firm in public facts',
  tagline: 'A <b>privately held</b> US financial firm that is at once a fund manager, a retail broker, the record-keeper of workplace retirement plans and a clearing and custody house. Everything here comes from <b>public sources</b>, each figure with its period.',
  tldr: {
    problem: 'People say “Fidelity” and mean four different things: the mutual funds, the brokerage app, the 401(k) website from their employer, or the separate company Fidelity International. In an interview you must say which business you mean, how big it is, who regulates it and which domain concepts it runs on, without repeating anything that is not public.',
    model: 'One private parent, <b>FMR LLC</b> (Boston, founded 1946), with businesses that feed each other. <b>Asset management</b> runs funds. <b>Brokerage</b> gives individuals accounts to hold them. <b>Workplace Investing</b> keeps the records of employer retirement plans. <b>Fidelity Institutional</b> clears and custodies for advisers and other brokers. Around them sit a donor-advised fund charity, digital assets and research labs. The company reports two headline numbers: <b>assets under administration</b> (everything it keeps records for) and <b>managed assets</b> (the part it also invests).',
    hook: 'Administered is not managed. Of $19.9 trillion administered at 30 June 2026, $7.8 trillion was managed. The other $12.1 trillion is other people’s investments that the firm holds, records and services. Say which number you mean.',
    facts: [
      { v: '1946', l: 'the year Fidelity Management &amp; Research Company was formed in Boston by Edward C. Johnson II. The firm is still privately held' },
      { v: '$19.9tn', l: 'assets under administration as of 30 June 2026, of which $7.8tn managed assets (company Q2 2026 business update)' },
      { v: '0.00%', l: 'the expense ratio of the Fidelity ZERO index mutual funds, first launched on 2 August 2018' }
    ]
  },
  intro: {
    what: '<b>Fidelity Investments</b> is the trade name of <b>FMR LLC</b> and its subsidiaries. It is one of the largest US financial services firms and it is <b>not listed</b> on a stock exchange: public reporting describes it as owned by the founding Johnson family and by employees, and Abigail Johnson has been chief executive since 2014. Because it is private, there is no annual Form 10-K. The firm’s numbers come from its own <b>annual report</b> and <b>quarterly business updates</b>, which give headline figures but no audited segment accounts. The individual <i>funds</i> are a different matter: each is a registered investment company and files full reports with the SEC. <b>Fidelity International (FIL)</b> is a <b>separate company</b>: it began in 1969 as the international arm, became independent in 1980 and serves investors outside North America. The general mechanics are in <a href="am-how-it-works.html">how asset management works</a>; peers and India are in <a href="cmp-asset-management.html">the comparison page</a>.',
    analogy: { icon: '🏬', title: 'A department store that also makes some of the goods', text: 'The store (brokerage and workplace platforms) sells its own brand (Fidelity funds) next to everyone else’s brands, runs the warehouse and delivery for other shops (clearing and custody for advisers), and keeps the loyalty-card ledger for whole companies (workplace plan records). Most of what sits on the shelves belongs to other makers. That is why “administered” is far larger than “managed”.' },
    steps: [
      { t: 'Asset management', d: 'Fidelity Management &amp; Research is the investment adviser to the Fidelity funds: active equity funds such as Magellan and Contrafund, bond funds, index funds, ETFs and very large money market funds. It earns a fee in basis points of assets. See <a href="am-how-it-works.html">how asset management works</a> and <a href="am-nav-fund-accounting.html">NAV &amp; fund accounting</a>.' },
      { t: 'Retail brokerage', d: 'Individuals open brokerage, IRA and cash-management accounts and buy stocks, ETFs, options, bonds and funds from many managers. Online US stock and ETF commissions went to zero in October 2019, and fractional share trading followed in 2020. The <a href="am-order-lifecycle.html">order lifecycle</a> page covers what happens to each trade.' },
      { t: 'Workplace Investing', d: 'Employers hire the firm to run their 401(k) and 403(b) plans, stock plans and health savings accounts. The core job is <b>recordkeeping</b>: each employee’s balance, contributions, loans and withdrawals. See <a href="am-distribution-recordkeeping.html">distribution, transfer agency &amp; retirement</a>.', code: 'as of 30 June 2026 (company analysis):\n27,300 corporate DC plans · 25.8 million participants' },
      { t: 'Fidelity Institutional', d: 'Sells Fidelity funds through advisers and other institutions, and provides <b>clearing and custody</b> to registered investment advisers, banks and other broker-dealers through National Financial Services LLC. The end client is the adviser’s customer, not Fidelity’s.' },
      { t: 'Around the core', d: '<b>Fidelity Charitable</b> is an independent public charity that runs a donor-advised fund. <b>Fidelity Digital Assets</b> offers custody and trading of digital assets to institutions, has been supervised by the New York Department of Financial Services since 2019, and is the custodian for the firm’s spot bitcoin (FBTC, January 2024) and ether (FETH, July 2024) exchange-traded products. <b>Fidelity Labs</b> and the <b>Fidelity Center for Applied Technology</b> do research and incubation. <b>F-Prime Capital</b> is the venture group formed in 2015 from Fidelity Biosciences and the technology fund of Devonshire Investors.' },
      { t: 'The two headline numbers', d: 'Add up every account the firm services and you get assets under administration. The part invested by Fidelity’s own portfolio managers and managed-account programmes is managed assets (called “discretionary assets” in reports before 2025).', code: 'AUA 19.9tn − managed 7.8tn = 12.1tn administered only\nmanaged share = 7.8 / 19.9 = 39.2%   (30 June 2026)' }
    ],
    widget: 'co-fidelity-intro',
    terms: [
      ['FMR LLC', 'The private parent company. “FMR” comes from Fidelity Management &amp; Research, the original investment adviser.'],
      ['Assets under administration (AUA)', 'All customer assets the firm keeps records for or holds in custody, whoever manages them.'],
      ['Managed assets', 'The subset invested by the firm: its funds and managed accounts. Called discretionary assets in older reports.'],
      ['Recordkeeper', 'The firm that keeps each participant’s account inside an employer’s retirement plan. It follows the plan’s rules; it does not choose the investments.'],
      ['Clearing broker', 'A broker-dealer that settles trades and holds customer assets for other “introducing” firms. National Financial Services LLC is Fidelity’s.'],
      ['Donor-advised fund (DAF)', 'An account at a public charity. The donor gives irrevocably, takes the tax deduction then, and recommends grants to other charities later.'],
      ['Money market fund', 'A fund that holds very short-term debt and aims to keep a stable $1.00 share price. A large part of customer cash sits in these.'],
      ['Spot crypto ETP', 'An exchange-traded product that holds the coin itself. Its shares trade like a stock; a custodian holds the coins.']
    ]
  },
  visual: {
    title: 'Business explorer and two paths through the firm',
    caption: 'Pick a business to see what it does, the latest public figure with its period, who regulates it and which general pages explain its mechanics. Then step through one payroll dollar or one retail trade and watch which business touches it at each step. Figures are the company’s own published numbers; nothing here describes internal systems.'
  },
  gotchas: [
    { trap: 'Quoting AUA as if it were AUM', why: 'Assets under administration ($19.9tn at 30 June 2026) include every stock, third-party fund and adviser-custodied account on the platform. Managed assets ($7.8tn) are what the firm invests. Peers such as BlackRock report assets under <i>management</i>, so comparing their AUM with Fidelity’s AUA overstates Fidelity as a manager by a factor of about 2.5.', fix: 'Compare managed assets with a peer’s AUM, and AUA with a custodian’s or broker’s client assets (for example Schwab’s total client assets). State the metric and the date every time.' },
    { trap: 'Confusing Fidelity Investments with Fidelity International', why: 'They share a name, a logo style and a founding family history, but FIL has been a separate company since 1980. It has its own management, products and regulators (UK FCA, Luxembourg CSSF and others). A historical example: the Indian mutual fund business sold to L&amp;T Finance in 2012 belonged to <b>FIL</b>, not to FMR.', fix: 'Say “Fidelity Investments, the US firm, FMR” on first mention. If your work was for a FIL entity, say so. Interviewers in Europe and Asia usually know FIL better.' },
    { trap: 'Looking for a 10-K', why: 'A private company files no annual report with the SEC. There are no audited segment revenues in public, and the annual report is a short document chosen by the firm. What is filed publicly: each fund’s prospectus and shareholder reports, Form ADV for the advisers, FINRA BrokerCheck records for the broker-dealers and quarterly 13F holdings.', fix: 'Use the annual report and business updates for firm-level figures and say they are the company’s own. Never present a split of revenue by business as fact: it is not published.' },
    { trap: 'Assuming the recordkeeper decides', why: 'In a 401(k) the <b>plan sponsor</b> (the employer) is the fiduciary that picks the menu and the rules. The recordkeeper executes. One firm can also be trustee and fund manager on the same plan, under different legal duties. Mixing the roles in an answer signals that you only saw the screens.', fix: 'Name the role before the action: “the sponsor sets the match formula, the recordkeeper applies it, the trustee holds the assets”.' },
    { trap: 'Treating “zero” as “free”', why: 'Zero commission and zero expense ratio are prices of single products. A broker still earns from interest on cash and margin loans, securities lending, fund management fees and, for some products, payments from market makers. The company states publicly that it does not accept payment for order flow on stock and ETF trades; check its current disclosure for options.', fix: 'When asked “how does a zero-commission broker make money”, list the revenue lines and say which are publicly confirmed for the firm.' },
    { trap: 'Figures on this page go stale', why: 'AUA moved from $18.0tn (31 December 2025) to $19.9tn (30 June 2026) in six months, mostly with markets. The third-quarter 2026 update, after most of this page was written, was reported as $20.1tn administered and $7.9tn managed. Participant counts, daily trades and revenue are updated every quarter or year.', fix: 'Before an interview open the company’s “Data and insights” page (about.fidelity.com) and read the latest quarterly business update and annual report. Quote the figure with its date, or say “about 20 trillion administered” rather than a stale decimal.' },
    { trap: 'Describing internals to prove you worked there', why: 'System names, vendor choices, volumes not in public reports, client names and incident details are confidential and usually covered by your agreement with the firm. Interviewers also judge discretion: someone who leaks a former employer will leak them too.', fix: 'Describe the <b>domain</b>, the <b>public scale</b>, the <b>constraints</b> (regulated, daily NAV deadline, money movement must reconcile) and <b>your own</b> design decisions in generic terms.' }
  ],
  scenarios: [
    { title: 'Interview: “So you managed 19 trillion dollars?”', symptom: 'The interviewer reads the headline number from your CV summary and tests whether you understand it.', cause: 'The CV said “worked at a firm with $19.9tn in assets” without saying administered, and without a date.', fix: '<p>Correct it calmly: the firm <b>administers</b> about $19.9tn (30 June 2026) and <b>manages</b> about $7.8tn of that. Then place your own system, if it is true for you, for example: “I worked on the recordkeeping side, where the public figure is about 25.8 million participants in 27,300 corporate plans”. A precise smaller number that you can explain beats a huge one you cannot.</p>' },
    { title: 'Interview: “Walk me through your architecture there”', symptom: 'A direct request for internal detail: services, databases, vendors, volumes.', cause: 'The interviewer wants evidence of depth. Most accept a generic answer if it is concrete.', fix: '<p>Answer with the <b>shape of the problem</b>, which is public domain knowledge: payroll files arrive in batches, must be idempotent, are allocated by election, netted per fund, priced after the 4 p.m. close and reconciled to the fund’s transfer agent next morning (<a href="am-distribution-recordkeeping.html">details</a>). Then describe what you personally designed in neutral terms (for example, only if you built it, “an idempotent file-ingestion pipeline on Spring Batch and Postgres with a per-file ledger”). Say plainly that names, volumes and vendors are confidential.</p>' },
    { title: 'Generic incident: a payroll file is processed twice', symptom: 'Participants at one employer see double contributions; the plan’s omnibus order for the day is too large; cash in the plan’s trust account does not cover it.', diagnose: 'Compare file control totals with posted contributions per pay date; the units reconciliation between participant records and the fund’s transfer agent breaks by exactly one file.', cause: 'This is the classic failure of any recordkeeper, not a statement about a real event: a retry after a timeout re-submitted a file that had already posted, and the ingest had no idempotency key.', fix: '<p>Reverse the duplicate at the <b>same NAV</b> it bought at, make the plan whole for any market movement, and add a unique key on (plan, pay date, file control total, sequence) so a second submission is rejected or matched. The pattern is in <a href="am-distribution-recordkeeping.html">recordkeeping</a>.</p>', fixCode: 'ALTER TABLE payroll_file\n  ADD CONSTRAINT uq_payroll_file UNIQUE (plan_id, pay_date, sequence_no, control_total);', lang: 'sql' },
    { title: 'Generic incident: the market opens 5% down and order volume triples', symptom: 'Order entry slows, quotes lag, customers retry and create duplicate orders. Retail brokers across the industry have had public outages on such days.', cause: 'Load at the open is many times the daily average. The company’s published average was 5.7 million trades a day in Q2 2026, about 244 a second if spread evenly across a 6.5-hour session, and real traffic is never even.', fix: '<p>Design for the peak, not the mean: queue and shed load before the matching path, make order submission idempotent with a client order ID, and degrade read features first. Explain it with public numbers and general practice from <a href="am-order-lifecycle.html">the order lifecycle</a>, not with any internal capacity figure.</p>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The company published FY2025 revenue of $37.7bn (up 15%) and operating income of $12.7bn. This program derives the margin, the implied expense and the implied 2024 revenue. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // FY2025 figures as published by the company, in USD billions (rounded to one decimal)
        BigDecimal revenue = new BigDecimal("37.7");
        BigDecimal operatingIncome = new BigDecimal("12.7");
        BigDecimal revenueGrowthPct = new BigDecimal("15");

        BigDecimal margin = operatingIncome.multiply(new BigDecimal("100")).divide(revenue, 1, RoundingMode.HALF_UP);
        BigDecimal impliedExpense = revenue.subtract(operatingIncome);
        BigDecimal priorRevenue = revenue.multiply(new BigDecimal("100"))
                .divide(new BigDecimal("100").add(revenueGrowthPct), 1, RoundingMode.HALF_UP);

        System.out.println("margin " + margin + "% | expense " + impliedExpense + " | 2024 revenue " + priorRevenue);
    }
}`, options: ['margin 33.7% | expense 25.0 | 2024 revenue 32.8', 'margin 33.7% | expense 24.9 | 2024 revenue 32.0', 'margin 29.7% | expense 25.0 | 2024 revenue 32.8', 'margin 33.7% | expense 25.0 | 2024 revenue 43.4'], answer: 0, run: true, expect: 'margin 33.7% | expense 25.0 | 2024 revenue 32.8', explain: '12.7 / 37.7 = <b>33.7%</b>. 37.7 − 12.7 = <b>25.0</b>. 37.7 / 1.15 = <b>32.8</b>. Note the lesson in the middle number: the company’s report gives operating expense as $24.9bn, not 25.0, because each published figure is rounded separately. Numbers derived from rounded inputs can be off by one in the last digit, so quote published figures and label derived ones.' },
    { kind: 'predict', q: 'Published figures as of 30 June 2026: AUA $19.9tn, managed assets $7.8tn, 27,300 corporate defined contribution plans with 25.8 million participants. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // As of 30 June 2026, as published by the company
        BigDecimal aua = new BigDecimal("19.9");          // assets under administration, USD trillions
        BigDecimal managed = new BigDecimal("7.8");       // managed assets, USD trillions
        long plans = 27_300;                              // corporate defined contribution plans
        long participants = 25_800_000;                   // participants in those plans

        BigDecimal managedShare = managed.multiply(new BigDecimal("100")).divide(aua, 1, RoundingMode.HALF_UP);
        BigDecimal administeredOnly = aua.subtract(managed);
        long avgPerPlan = Math.round((double) participants / plans);

        System.out.println(managedShare + "% managed | " + administeredOnly + "tn administered only | " + avgPerPlan + " per plan");
    }
}`, options: ['39.2% managed | 12.1tn administered only | 945 per plan', '39.2% managed | 27.7tn administered only | 945 per plan', '60.8% managed | 12.1tn administered only | 945 per plan', '39.2% managed | 12.1tn administered only | 9450 per plan'], answer: 0, run: true, expect: '39.2% managed | 12.1tn administered only | 945 per plan', explain: '7.8 / 19.9 = <b>39.2%</b>; 19.9 − 7.8 = <b>12.1tn</b> that the firm services but does not invest; 25,800,000 / 27,300 ≈ <b>945</b>. The average hides the shape: a few very large employers have hundreds of thousands of participants and most plans are far smaller, which is why per-plan configuration and batch sizing vary so much.' },
    { kind: 'predict', q: 'The company published 5.7 million daily average trades for Q2 2026. Spread that evenly over a regular US session and apply a 10× design factor. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        long dailyTrades = 5_700_000;                 // daily average trades, Q2 2026, as published
        long sessionSeconds = (long) (6.5 * 3600);    // regular US equity session 09:30-16:00 ET
        BigDecimal avgPerSecond = BigDecimal.valueOf(dailyTrades)
                .divide(BigDecimal.valueOf(sessionSeconds), 0, RoundingMode.HALF_UP);
        // capacity planning rule of thumb used here: size for 10x the average
        BigDecimal peakDesign = avgPerSecond.multiply(BigDecimal.TEN);
        System.out.println(sessionSeconds + "s | avg " + avgPerSecond + "/s | design " + peakDesign + "/s");
    }
}`, options: ['23400s | avg 244/s | design 2440/s', '23400s | avg 243/s | design 2430/s', '86400s | avg 66/s | design 660/s', '390s | avg 14615/s | design 146150/s'], answer: 0, run: true, expect: '23400s | avg 244/s | design 2440/s', explain: '6.5 hours × 3,600 = <b>23,400</b> seconds. 5,700,000 / 23,400 = 243.6, rounded half-up to <b>244</b>. Ten times that is <b>2,440</b>. The 10× factor is an illustration, not a company number: trades cluster at the open and close and on volatile days, so the mean is the wrong sizing input. This is safe to say in an interview because both inputs are public.' },
    { kind: 'concept', q: 'Which statement about the firm’s public reporting is correct?', options: ['FMR LLC files a Form 10-K with audited segment results every year', 'FMR LLC is private; firm-level figures come from its own annual report and quarterly updates, while each Fidelity fund files its own reports with the SEC', 'Fidelity International publishes the consolidated accounts of FMR LLC', 'Nothing about the firm is public because it is private'], answer: 1, explain: 'A private company has no 10-K. The firm chooses to publish an annual report and quarterly business updates. The funds, advisers and broker-dealers are regulated entities with their own public filings (prospectuses, shareholder reports, Form ADV, BrokerCheck). FIL is a separate company.' },
    { kind: 'concept', q: 'An employee’s 401(k) holds a target-date fund managed by another asset manager, recordkept on the Fidelity workplace platform. In which published figure does that balance appear?', options: ['Managed assets only', 'Assets under administration only', 'Both managed assets and AUA', 'Neither'], answer: 1, explain: 'The firm keeps the record, so it is administered. Another manager invests it, so it is not managed assets. If the fund were a Fidelity fund it would count in both. This is the single most useful distinction on the page.' },
    { kind: 'concept', q: 'In a donor-advised fund such as Fidelity Charitable, who legally owns the money after the donor contributes?', options: ['The donor, until a grant is made', 'The public charity that sponsors the fund; the donor only recommends grants', 'The asset manager', 'The receiving charities, pro rata'], answer: 1, explain: 'The gift is irrevocable and complete on contribution, which is why the tax deduction is taken then. The sponsoring charity owns the assets and has final say; the donor has advisory privileges. For a system this means a donor account is a sub-ledger of the charity, not a customer brokerage account.' },
    { kind: 'concept', q: 'A registered investment adviser custodies client accounts with Fidelity Institutional. Whose customer is the end investor for suitability and advice?', options: ['Fidelity’s, because it holds the assets', 'The adviser’s; the custodian holds assets, executes and reports', 'The fund companies’', 'FINRA’s'], answer: 1, explain: 'Custody and clearing are services to the adviser. The adviser owns the client relationship and the fiduciary duty for advice. The custodian still has its own obligations: safeguarding assets, identity checks, sanctions screening and accurate books (see <a href="sanc-kyc-aml.html">KYC &amp; AML</a>).' },
    { kind: 'concept', q: 'Which of these is safe to say in an interview?', options: ['“Our order router was called X and handled N orders at peak”', '“The firm publishes about 5.7 million daily average trades for Q2 2026; I worked on an idempotent order-intake service and can explain the design choices”', '“Our largest plan client was company Y”', '“We had an outage on date Z caused by vendor W”'], answer: 1, explain: 'It combines a public figure (with its period), your own contribution (say it only if you did that work) and a generic design. The other three reveal internal names, clients or incidents that are not public.' }
  ],
  interview: [
    { q: 'Tell me about the company you worked for and its domain.', a: '<p><b>Template.</b> Use this only if you worked there, and replace every example with what you really did.</p><p>One breath: “Fidelity Investments is a privately held US firm founded in 1946. It manages funds, runs one of the largest retail brokerages, keeps the records for workplace retirement plans and provides clearing and custody to advisers. At 30 June 2026 it administered about $19.9 trillion, of which about $7.8 trillion it managed.” Then narrow to your area in one sentence and offer to go deeper on the domain: order lifecycle, NAV, recordkeeping or reference data.</p>', fu: 'Why is administered so much bigger than managed?', lvl: 'core' },
    { q: 'How does the firm make money?', a: '<p>No segment split is published, so answer by <b>revenue type</b>, which is general industry knowledge:</p><ul><li><b>Management fees</b>: basis points on fund and managed-account assets.</li><li><b>Brokerage</b>: interest on customer cash and margin loans, securities lending, fees and spreads on some products. Stock and ETF commissions are zero since 2019.</li><li><b>Recordkeeping and administration fees</b> from plan sponsors, per participant or in basis points, plus revenue when the plan uses the firm’s funds.</li><li><b>Clearing and custody fees</b> from advisers and introducing brokers.</li></ul><p>Published totals: revenue $37.7bn and operating income $12.7bn for FY2025.</p>', lvl: 'core' },
    { q: 'What does it mean for an engineer that the firm is private?', a: '<p>Three things. There is no quarterly earnings pressure visible from outside and no stock price, so public discussion of strategy is thinner. Public data is limited to what the firm chooses to publish, so you cannot cite segment numbers. And regulation is <b>not lighter</b>: the broker-dealers, advisers, funds and trust companies are regulated exactly as at a listed competitor. Private ownership changes disclosure, not supervision.</p>', lvl: 'core' },
    { q: 'Which regulators does a firm of this shape answer to?', a: '<ul><li><b>SEC</b>: the advisers (Investment Advisers Act 1940), the funds (Investment Company Act 1940) and the broker-dealers (Exchange Act 1934).</li><li><b>FINRA</b>: the broker-dealers, including Fidelity Brokerage Services LLC and National Financial Services LLC.</li><li><b>Department of Labor</b>: workplace plans under ERISA; the IRS for tax-qualified plan and IRA rules.</li><li><b>Banking regulators</b>: trust companies are chartered by a state or by the OCC and supervised accordingly.</li><li><b>State regulators</b>: securities and, for digital assets, the New York Department of Financial Services, which has supervised Fidelity Digital Assets since 2019.</li></ul><p>Each legal entity has its own rulebook, which is why “which entity does this?” is the first design question.</p>', fu: 'Why are advice and brokerage in different legal entities?', lvl: 'core' },
    { q: 'Walk me through a payroll contribution end to end.', a: '<p>Employer sends a payroll file → the recordkeeper validates it against control totals and rejects duplicates → each participant’s deferral and the employer match are split by investment elections and money source → all activity in the plan is netted per fund → one order per fund goes to the fund’s transfer agent, priced at that evening’s NAV → cash moves from the plan’s trust account the next business day → participant units are posted → units and cash are reconciled. If the fund is the firm’s own, the same dollar also shows up in managed assets. Full mechanics: <a href="am-distribution-recordkeeping.html">recordkeeping</a>.</p>', fu: 'Where must this be idempotent?', lvl: 'core' },
    { q: 'Walk me through a retail stock trade end to end.', a: '<p>Customer enters an order → pre-trade checks (buying power, account restrictions, symbol status) → the order is routed to a market centre for best execution → fills come back and the position and cash update in real time on the broker’s books → the trade is reported, compared and netted at the clearing house → it settles T+1 (US, since 28 May 2024) through the clearing broker, with shares held in street name at the depository → statements and tax lots follow. For fractional shares the broker fills the fraction against its own inventory. See <a href="am-order-lifecycle.html">order lifecycle</a> and <a href="bank-trade-lifecycle.html">trade lifecycle</a>.</p>', lvl: 'core' },
    { q: 'Why do zero-fee index funds and zero commissions make business sense?', a: '<p>They are customer-acquisition prices. A customer who arrives for a zero-fee fund also holds cash, may use managed accounts, margin or a workplace rollover, and stays for decades. The ZERO funds (August 2018) track indexes built in-house, which avoids an index licence fee. The economics rest on the <b>whole relationship</b>, on scale and on the fact that the firm owns the platform as well as the product. A listed pure asset manager without a brokerage cannot make the same trade-off.</p>', lvl: 'deep' },
    { q: 'What changes technically when one firm is manager, broker, recordkeeper and custodian?', a: '<p>The same dollar appears in several books that must agree: participant record, plan omnibus position, transfer agent register, fund accounting, custody. So <b>reconciliation</b> is the central discipline. Legal entities must stay separate: information barriers between portfolio management and brokerage flow, separate ledgers, conflict-of-interest controls on using in-house funds. And identifiers multiply: customer, account, plan, participant, fund, share class, CUSIP (<a href="am-reference-data.html">reference data</a>). A good answer names the books and the breaks between them.</p>', fu: 'Which reconciliation would you run first every morning?', lvl: 'deep' },
    { q: 'How do spot bitcoin and ether products fit an asset manager’s systems?', a: '<p>The product is an exchange-traded product whose shares trade and settle like any ETF, so brokerage and fund-accounting flows are familiar. What is new sits underneath: the asset is a coin held by a digital-asset custodian (for FBTC and FETH, Fidelity Digital Assets), priced from a reference rate built from several venues, with creations and redemptions by authorised participants. Risks to name: private-key custody, 24×7 markets against a daily NAV, and a regulator set that includes a state trust regulator. Public facts: FBTC launched 11 January 2024, FETH in July 2024.</p>', lvl: 'deep' },
    { q: 'How should you talk about having worked there?', a: '<p><b>Template.</b> Use this only if you worked there, and replace every example with what you really did.</p><ul><li><b>Say</b>: the business line and its public scale with a date; the domain rules you implemented; hard constraints (regulated, daily cut-offs, money must reconcile, peak load at the open or at year end); your design decisions, trade-offs and results in relative terms (“cut batch time by a third”).</li><li><b>Do not say</b>: system or project code names, vendors, client or plan names, absolute internal volumes, security controls, incidents, anything about colleagues.</li><li><b>If pressed</b>: “That detail is confidential, but the general pattern is …”. It reads as professional.</li></ul>', lvl: 'core' },
    { q: 'Who are the peers, in one line?', a: '<p>As a manager: BlackRock, Vanguard, Capital Group, State Street, T. Rowe Price. As a broker and custodian: Charles Schwab. As a recordkeeper: Empower, Vanguard, Principal, TIAA. Trade press has long described Fidelity as the largest US defined contribution recordkeeper, and the company’s own figures (25.8 million participants in corporate plans at 30 June 2026) support the scale; check the latest industry survey before quoting a rank. Details and India are in <a href="cmp-asset-management.html">the comparison page</a>.</p>', lvl: 'core' },
    { q: 'What is publicly known about the firm’s operations in India and its technology?', a: '<p>The company’s India site says it has operated in India since 2003 from <b>Bengaluru and Chennai</b>, doing technology, operations, analytics and research work for the US business. It sells no products to Indian investors. On technology the firm has published, in its own words, that it runs the Fidelity Center for Applied Technology and Fidelity Labs for research in areas such as blockchain and artificial intelligence, has mined and custodied digital assets, and describes itself as active in digital assets since 2014. Anything beyond the company’s own publications is not for an interview.</p>', lvl: 'core' },
    { q: 'Where do the figures on this page come from?', a: '<p><b>How these were checked:</b> the figures were taken from web-search extracts of the sources below in December 2026; the full documents were not opened. Treat every number as a pointer and confirm it in the linked source before you quote it.</p><ul><li><a href="https://about.fidelity.com/data-and-insights/2025-annual-report" target="_blank" rel="noopener">Fidelity Investments 2025 annual report</a>: FY2025 revenue $37.7bn, operating income $12.7bn, operating expense $24.9bn, AUA $18.0tn and managed assets $7.1tn at 31 December 2025.</li><li><a href="https://about.fidelity.com/data-and-insights/q2-2026-business-update" target="_blank" rel="noopener">Fidelity Q2 2026 business update</a>: AUA $19.9tn, managed assets $7.8tn, 5.7 million daily average trades, as of 30 June 2026.</li><li><a href="https://www.businesswire.com/news/home/20260903001178/en/" target="_blank" rel="noopener">Fidelity Q2 2026 retirement analysis (Business Wire, September 2026)</a>: 27,300 corporate DC plans and 25.8 million participants at 30 June 2026.</li><li><a href="https://www.bloomberg.com/news/articles/2026-03-02/fidelity-managed-assets-hit-7-1-trillion-revenue-jumps-15" target="_blank" rel="noopener">Bloomberg, 2 March 2026</a> and <a href="https://www.investmentnews.com/etfs/fidelity-earnings-surge-as-bull-market-retail-trading-power-growth/265495" target="_blank" rel="noopener">InvestmentNews</a>: cross-check of the FY2025 figures.</li><li><a href="https://newsroom.fidelity.com/pressreleases/fidelity-investments--launches-spot-bitcoin-exchange-traded-product--fidelity--wise-origin--bitcoin-/s/02f9b68a-de40-41c5-baab-584ef8510471" target="_blank" rel="noopener">Fidelity press release on FBTC</a>: launch in January 2024; NYDFS supervision of Fidelity Digital Assets since 2019.</li><li><a href="https://www.businesswire.com/news/home/20180912005996/en/" target="_blank" rel="noopener">Fidelity press release on the ZERO funds (2018)</a>: first two funds launched 2 August 2018.</li><li><a href="https://businesswire.com/news/home/20151005005317/en/Fidelity-Biosciences-Devonshire-Investors%e2%80%99-Technology-Venture-Fund" target="_blank" rel="noopener">F-Prime Capital launch release (October 2015)</a>.</li><li><a href="https://india.fidelity.com" target="_blank" rel="noopener">Fidelity India site</a>: Bengaluru and Chennai, operating since 2003.</li><li><a href="https://www.fidelity.com/fcatalyst/overview" target="_blank" rel="noopener">Fidelity Center for Applied Technology</a>: the firm’s own description of its research.</li><li><a href="https://en.wikipedia.org/wiki/Fidelity_International" target="_blank" rel="noopener">Fidelity International (Wikipedia)</a>: 1969 origin and 1980 independence; secondary source.</li><li><a href="https://www.plansponsor.com/surveys/2026-recordkeeping-survey/" target="_blank" rel="noopener">PLANSPONSOR 2026 Recordkeeping Survey</a>: where to check the current recordkeeper ranking.</li></ul><p>Not confirmed from a primary source and therefore worded loosely on this page: the employee count (the company’s profile says “more than 80,000 associates”, undated), the exact ownership split, and the current recordkeeper rank.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Published figures with a period and a source', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** A business line as the company describes it publicly. Sealed: the set is closed and each has its own metrics. */
sealed interface BusinessLine permits AssetManagement, Brokerage, WorkplaceInvesting, Institutional {}
record AssetManagement() implements BusinessLine {}
record Brokerage() implements BusinessLine {}
record WorkplaceInvesting() implements BusinessLine {}
record Institutional() implements BusinessLine {}

enum Unit { USD_TRILLION, USD_BILLION, MILLION, COUNT }

/** A figure is never just a number: it has a definition, a unit, an as-of date and a source. */
record PublishedFigure(String metric, BigDecimal value, Unit unit, LocalDate asOf, String source) {
    boolean isStale(LocalDate today) {
        return ChronoUnit.DAYS.between(asOf, today) > 200;     // older than two quarterly updates
    }
}

class FirmFacts {
    static final String Q2 = "Q2 2026 business update";
    static final List<PublishedFigure> FIGURES = List.of(
        new PublishedFigure("assets under administration", new BigDecimal("19.9"), Unit.USD_TRILLION, LocalDate.of(2026, 6, 30), Q2),
        new PublishedFigure("managed assets",              new BigDecimal("7.8"),  Unit.USD_TRILLION, LocalDate.of(2026, 6, 30), Q2),
        new PublishedFigure("daily average trades",        new BigDecimal("5.7"),  Unit.MILLION,      LocalDate.of(2026, 6, 30), Q2),
        new PublishedFigure("revenue",                     new BigDecimal("37.7"), Unit.USD_BILLION,  LocalDate.of(2025, 12, 31), "2025 annual report"));

    /** Administered-only assets: serviced but not invested by the firm. Both inputs must share an as-of date. */
    static BigDecimal administeredOnly(PublishedFigure aua, PublishedFigure managed) {
        if (!aua.asOf().equals(managed.asOf())) throw new IllegalArgumentException("periods differ");
        return aua.value().subtract(managed.value());          // 19.9 - 7.8 = 12.1
    }
}`, note: 'The same rule applies to any reporting system: a number without its definition, unit, period and source cannot be compared or refreshed. The period check prevents subtracting a June figure from a December one.' },
    { title: 'A plan with participants, reconciled to the omnibus position', lang: 'sql', code: `-- Generic defined contribution recordkeeping model (public domain knowledge, not any firm's schema)
CREATE TABLE plan (
  plan_id        bigint PRIMARY KEY,
  sponsor_name   text NOT NULL,                 -- the employer: the fiduciary that sets the rules
  plan_type      text NOT NULL CHECK (plan_type IN ('401K','403B','457B'))
);
CREATE TABLE participant (
  participant_id bigint PRIMARY KEY,
  plan_id        bigint NOT NULL REFERENCES plan,
  hire_date      date   NOT NULL
);
CREATE TABLE payroll_file (
  file_id        bigint PRIMARY KEY,
  plan_id        bigint NOT NULL REFERENCES plan,
  pay_date       date   NOT NULL,
  sequence_no    int    NOT NULL,
  control_total  numeric(18,2) NOT NULL,
  UNIQUE (plan_id, pay_date, sequence_no, control_total)   -- idempotency: the same file cannot post twice
);
CREATE TABLE participant_txn (
  txn_id         bigint PRIMARY KEY,
  participant_id bigint NOT NULL REFERENCES participant,
  file_id        bigint REFERENCES payroll_file,
  fund_id        text   NOT NULL,
  money_source   text   NOT NULL CHECK (money_source IN ('EE_PRETAX','EE_ROTH','ER_MATCH','ROLLOVER')),
  trade_date     date   NOT NULL,
  amount         numeric(18,2) NOT NULL,        -- + buy, - sell
  units          numeric(18,6) NOT NULL
);
CREATE TABLE omnibus_position (                 -- what the fund's transfer agent reports for the plan
  plan_id bigint, fund_id text, as_of date, units numeric(18,6),
  PRIMARY KEY (plan_id, fund_id, as_of)
);

-- Daily break report: participant units must equal the plan's omnibus units, per fund
SELECT o.plan_id, o.fund_id, o.units AS ta_units, r.units AS record_units, o.units - r.units AS break_units
FROM omnibus_position o
JOIN (SELECT p.plan_id, t.fund_id, sum(t.units) AS units
      FROM participant_txn t JOIN participant p USING (participant_id)
      WHERE t.trade_date <= DATE '2026-06-30'
      GROUP BY p.plan_id, t.fund_id) r USING (plan_id, fund_id)
WHERE o.as_of = DATE '2026-06-30' AND abs(o.units - r.units) > 0.000001;`, note: 'An empty result is the goal. A break equal to exactly one payroll file points to a duplicate or a missed file; a tiny break on every fund points to rounding of units.' }
  ]
});
