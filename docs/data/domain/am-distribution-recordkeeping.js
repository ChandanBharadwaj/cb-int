IA.register({
  track: 'domain',
  slug: 'am-distribution-recordkeeping',
  title: 'Distribution, transfer agency & retirement',
  tagline: 'This is the <b>shareholder side</b> of a fund: how shares reach investors, who keeps the record of who owns what, and how a workplace retirement plan turns thousands of small payroll deductions into <b>one netted fund order per day</b>.',
  tldr: {
    problem: 'A fund may have millions of end investors but only see a few hundred accounts, because brokers and retirement plans hold shares in pooled <b>omnibus</b> accounts and keep the detail themselves. Money, shares and records live in different systems at different firms, all tied to one daily price, and each must reconcile to the next.',
    model: 'Layers of records. The <b>transfer agent</b> keeps the fund’s official register: accounts and share balances. An <b>intermediary</b> (broker, platform, plan recordkeeper) holds one omnibus position there and runs its own <b>sub-accounting</b> for each customer or participant. In a 401(k), payroll contributions are split by each participant’s investment elections, <b>netted</b> with all other activity in the plan, and sent as one buy or sell per fund at tonight’s NAV.',
    hook: 'For any number ask: <b>whose record is this, and which record above it must it equal?</b> Participant balances sum to the plan’s position; the plan’s position equals the omnibus account at the transfer agent; all omnibus and direct accounts sum to the fund’s shares outstanding.',
    facts: [
      { v: '1974', l: 'the year of ERISA, the US law that sets fiduciary duties for workplace retirement plans; the Department of Labor enforces it' },
      { v: '$500,000', l: 'SIPC protection per customer if a US broker-dealer fails, of which up to $250,000 for cash. It does not cover market losses' },
      { v: '0.25%', l: 'the most a US fund may charge in 12b-1 fees and still call itself “no-load” under FINRA rules' }
    ]
  },
  intro: {
    what: '<b>Distribution</b> is how a fund is sold: directly by the fund company, through broker-dealers and online platforms, through financial advisers, and through workplace retirement plans. <b>Transfer agency</b> is the record-keeping for fund shareholders. <b>Recordkeeping</b> in the retirement sense is the same idea one level down: tracking each employee’s account inside an employer’s plan. A large US asset manager often does all of these and also runs a retail brokerage. The asset side of the fund is in <a href="am-nav-fund-accounting.html">NAV &amp; fund accounting</a>; the business model is in <a href="am-how-it-works.html">how asset management works</a>.',
    analogy: { icon: '🏢', title: 'One mailbox for the whole building', text: 'The postal service (the fund’s transfer agent) knows only the building’s address (the omnibus account). The building’s front desk (the recordkeeper or broker) knows which resident each parcel is for. Each evening the front desk sends one combined bag of outgoing mail instead of a trip per resident. If the front desk’s list and the mailbox contents ever disagree, somebody’s parcel is missing.' },
    steps: [
      { t: 'An investor opens an account', d: 'Directly with the fund (the transfer agent holds a fully disclosed account in the investor’s name), with a broker, or by joining an employer’s plan. Identity checks apply at whoever holds the customer relationship: see <a href="sanc-kyc-aml.html">KYC &amp; AML</a>.' },
      { t: 'Money arrives with an instruction', d: 'A purchase, redemption or exchange. In a workplace plan the money arrives in a <b>payroll contribution file</b> from the employer each pay period: employee deferrals, employer match, loan repayments.' },
      { t: 'The recordkeeper allocates it', d: 'Each participant’s contribution is split across funds by their <b>investment elections</b>. With no election, it goes to the plan’s default, usually a target-date fund.', code: 'pay 4,000 × deferral 5% = 200.00 employee\nmatch: 100% of first 3% + 50% of next 2% = 160.00 employer' },
      { t: 'Activity is netted per fund', d: 'All buys and sells in the plan for the day (contributions, withdrawals, loans, transfers between funds) are added up per fund. One net order goes to the fund, usually through the NSCC.', code: 'TD2050: +320 +180 −1,500 +400 = −600  → one redemption of $600' },
      { t: 'The order is priced at tonight’s NAV', d: 'Because the plan received the instructions before the market close, the order gets that day’s NAV even though the netted trade is transmitted later that night. Participant accounts are then updated in shares or units.' },
      { t: 'Settlement and reconciliation', d: 'Cash settles with the fund the next business day. The recordkeeper reconciles the sum of participant balances to the plan’s shares at the transfer agent, and cash to the plan’s trust account.' }
    ],
    widget: 'am-distribution-recordkeeping-intro',
    terms: [
      ['Transfer agent (TA)', 'Keeps the official shareholder register of a fund; processes purchases, redemptions, exchanges and distributions; sends statements and tax forms.'],
      ['Omnibus account', 'One account at the transfer agent in an intermediary’s name that holds the pooled shares of many underlying investors.'],
      ['Sub-accounting', 'The intermediary’s own record of each customer’s share of an omnibus position.'],
      ['Plan sponsor', 'The employer that sets up the retirement plan and is a fiduciary for it.'],
      ['Participant', 'An employee (or former employee) with an account in the plan.'],
      ['Defined contribution (DC)', 'A plan where contributions are defined and the benefit is whatever the account grows to: 401(k), 403(b). In a defined benefit (DB) plan the employer promises a pension formula and bears the investment risk.'],
      ['Vesting', 'The share of employer contributions an employee keeps on leaving, which grows with years of service. Employee contributions are always fully vested.'],
      ['QDIA', 'Qualified default investment alternative: the fund used when a participant makes no choice, typically a target-date fund.']
    ]
  },
  visual: {
    title: 'From payroll file to one fund order',
    caption: 'Adjust each participant’s deferral percentage, the years of service and tonight’s NAV. The widget computes each deferral and the employer match, adds the day’s withdrawal, and nets everything into a single omnibus order for the target-date fund. The lower table shows what each participant would take away if they left today: their own money in full, the employer’s money according to the vesting schedule.'
  },
  gotchas: [
    { trap: 'Expecting the fund to know its investors', why: 'In an omnibus account the transfer agent sees one holder (the broker or the plan trust) and one net trade a day. Names, tax details and individual trades stay with the intermediary. This saves cost but hides frequent traders and makes sales reporting, breakpoint discounts and tax reporting the intermediary’s job.', fix: 'Know which accounts are omnibus. Funds obtain underlying trade data on request under shareholder information agreements (SEC Rule 22c-2) and receive position files through NSCC Networking for some account types.' },
    { trap: 'Confusing the roles in a retirement plan', why: 'The <b>sponsor</b> (employer) decides plan rules and the investment menu and is a fiduciary. The <b>recordkeeper</b> tracks participant accounts and processes transactions. The <b>trustee/custodian</b> holds plan assets in trust. The <b>asset managers</b> run the funds on the menu. One firm may do three of these under different legal hats, with different duties.', fix: 'When describing a process, name the role performing it. A recordkeeper generally follows the sponsor’s and participants’ directions; it does not pick investments.' },
    { trap: 'Applying the match to the wrong base', why: '“100% of the first 3% of pay and 50% of the next 2%” is a formula on the <b>deferral rate</b>, capped by tier. An employee deferring 10% gets the same match as one deferring 5% (4% of pay). Plans differ on whether the match is computed per pay period or trued up at year end, and on what counts as eligible pay.', fix: 'Model the plan’s formula, eligible compensation definition and true-up rule as plan configuration with effective dates. Test with deferral rates below, inside and above each tier.' },
    { trap: 'Treating vested balance as account balance', why: 'A participant with 3 years of service on a six-year graded schedule owns 40% of the employer money. A loan or a distribution may only use the <b>vested</b> amount; the non-vested part is forfeited when they leave and goes back to the plan.', fix: 'Track contributions by <b>money source</b> (employee pre-tax, Roth, employer match, profit sharing, rollover), because each source has its own vesting, tax and withdrawal rules. Vesting is computed per source.' },
    { trap: 'Quoting contribution limits and ages from memory', why: 'US law sets annual dollar limits on deferrals, extra “catch-up” amounts for older workers, and the age at which required minimum distributions start. The dollar limits are indexed and usually change every year; the ages have been changed by legislation more than once.', fix: 'Limits are reference data with an effective year, loaded from the official IRS announcement. In an interview, state the principle and say the figure must be checked for the year.' },
    { trap: 'Assuming SIPC makes a brokerage account safe from loss', why: 'SIPC replaces missing securities and cash if a broker-dealer fails and customer assets are missing, up to its limits. It does not protect against a fall in value, and it is not the same as FDIC insurance, which covers bank deposits (including cash swept into program banks).', fix: 'Be precise: brokers must keep customers’ fully paid securities segregated from the firm’s own (the SEC customer protection rule); SIPC is the backstop if that fails.' },
    { trap: 'Processing a late payroll file at today’s price without thought', why: 'If contributions that should have been invested on the 5th are invested on the 9th at a higher price, participants get fewer shares than they were owed. Employee deferrals are plan assets and US rules require employers to remit them promptly.', fix: 'An <b>as-of</b> process: price the trade at the original date’s NAV, compute the gain or loss this causes to the fund or plan, and charge the loss to the party responsible. Report late deposits; they are a compliance matter for the sponsor.' }
  ],
  scenarios: [
    { title: 'Payroll file arrives four days late', symptom: 'A $10,000 contribution batch due on 5 June is processed on 9 June. NAV was 24.00 on the 5th and is 24.60 on the 9th.', cause: 'The employer’s payroll provider sent the file to the wrong endpoint and nobody noticed the missing expected file.', fix: 'At 24.00 participants are owed 416.667 shares; at 24.60 they would get 406.504. Process as-of 5 June: 416.667 shares now cost 416.667 × 24.60 = $10,250, so there is a <b>$250 loss</b> to be paid by the party at fault. Prevention: an expected-file calendar per plan with alerts when a file is missing, and idempotent file loading keyed on plan, pay date and file id so a resend cannot double-post.' },
    { title: 'Participant units do not match shares at the fund', symptom: 'The plan’s recordkeeping system shows 1,204,318.442 shares of a fund; the transfer agent shows 1,203,902.775.', cause: 'One night’s net purchase was rejected at the fund (wrong account number after a plan merger). The recordkeeper had already posted the shares to participants, assuming success.', fix: 'Reconcile every day: recordkeeping total vs transfer agent position vs trust cash, with confirmations matched to orders. Resubmit as-of and settle any gain or loss. Post participant trades only on confirmation, or post them as pending and have the reconciliation enforce it.' },
    { title: 'Batch overruns on a volatile day', symptom: 'After a sharp market fall, transfer volume is five times normal. The nightly cycle finishes hours late and trades miss the clearing cut-off.', cause: 'The batch was sized for average volume. Pricing, netting and file generation ran serially per plan, and a few very large plans dominated.', fix: 'Trades received before 4 pm still deserve that day’s price, so late transmission becomes as-of processing with the funds. Engineering: partition by plan, prioritise by cut-off, capacity-test for quarter-end and stress days, and monitor cycle milestones against deadlines, not just job success.' },
    { title: 'Dividend reinvested at the wrong rate', symptom: 'After a fund’s year-end distribution, participant balances in one plan are slightly lower than the transfer agent’s.', cause: 'The recordkeeper applied an estimated distribution rate, and the final rate announced by the fund differed in the fourth decimal. Reinvestment price was right, shares were not.', fix: 'Drive distributions from the fund’s final rate and reinvestment NAV received through the industry feed; reconcile shares after every distribution; correct participant accounts with adjusting transactions, never by editing balances.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The match is 100% of the first 3% of pay deferred plus 50% of the next 2%. Pay for the period is $4,000. What is the employer match at deferral rates of 2%, 4%, 5% and 10%?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    // match formula: 100% of the first 3% of pay deferred, plus 50% of the next 2%
    static BigDecimal match(BigDecimal pay, BigDecimal deferralPct) {
        BigDecimal tier1 = deferralPct.min(new BigDecimal("3"));
        BigDecimal tier2 = deferralPct.subtract(new BigDecimal("3")).max(BigDecimal.ZERO).min(new BigDecimal("2"));
        BigDecimal matchPct = tier1.add(tier2.multiply(new BigDecimal("0.5")));
        return pay.multiply(matchPct).movePointLeft(2).setScale(2, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        BigDecimal pay = new BigDecimal("4000.00");      // one pay period
        for (String d : new String[] { "2", "4", "5", "10" })
            System.out.print(d + "%:" + match(pay, new BigDecimal(d)) + " ");
        System.out.println();
    }
}`, options: ['2%:80.00 4%:140.00 5%:160.00 10%:160.00', '2%:80.00 4%:160.00 5%:200.00 10%:400.00', '2%:40.00 4%:80.00 5%:100.00 10%:200.00', '2%:80.00 4%:140.00 5%:160.00 10%:300.00'], answer: 0, run: true, expect: '2%:80.00 4%:140.00 5%:160.00 10%:160.00', explain: 'At 2% only the first tier applies: 2% × 4,000 = <b>80</b>. At 4%: 3% + half of 1% = 3.5% → <b>140</b>. At 5%: 3% + half of 2% = 4% → <b>160</b>. Above 5% nothing more is matched, so 10% also gives <b>160</b>. To get the full match an employee must defer at least 5%.' },
    { kind: 'predict', q: 'Graded vesting: 0% before 2 years of service, then 20% a year, 100% at 6 years. The account holds $30,000 of employee money and $12,000 of employer money. What is the vested balance at 1, 3 and 6 years?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    // graded vesting of EMPLOYER money: 0% before 2 years, then 20% per year, 100% at 6 years
    static int vestedPct(int yearsOfService) {
        if (yearsOfService < 2) return 0;
        return Math.min(100, (yearsOfService - 1) * 20);
    }
    public static void main(String[] a) {
        BigDecimal employee = new BigDecimal("30000.00");   // own deferrals + earnings: always 100% vested
        BigDecimal employer = new BigDecimal("12000.00");   // match + earnings
        for (int years : new int[] { 1, 3, 6 }) {
            BigDecimal vestedEmployer = employer.multiply(BigDecimal.valueOf(vestedPct(years))).movePointLeft(2);
            System.out.print(years + "y:" + employee.add(vestedEmployer).setScale(2, RoundingMode.HALF_UP) + " ");
        }
        System.out.println();
    }
}`, options: ['1y:0.00 3y:16800.00 6y:42000.00', '1y:30000.00 3y:34800.00 6y:42000.00', '1y:30000.00 3y:37200.00 6y:42000.00', '1y:42000.00 3y:42000.00 6y:42000.00'], answer: 1, run: true, expect: '1y:30000.00 3y:34800.00 6y:42000.00', explain: 'Employee money is always 100% vested: 30,000. Employer money vests 0% at 1 year, 40% at 3 years (12,000 × 0.4 = 4,800) and 100% at 6. So <b>30,000</b>, <b>34,800</b> and <b>42,000</b>. The 7,200 not vested at year 3 would be forfeited if the employee left.' },
    { kind: 'predict', q: 'One day of participant transactions in a plan. They are netted per fund and the target-date order is priced at tonight’s NAV of 24.00. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

public class Main {
    record Txn(String participant, String fund, String amount) {}   // + buy, - sell (dollars)
    public static void main(String[] a) {
        List<Txn> today = List.of(
                new Txn("P1", "TD2050", "320.00"), new Txn("P2", "TD2050", "180.00"),
                new Txn("P3", "TD2050", "-1500.00"), new Txn("P1", "BOND", "80.00"),
                new Txn("P4", "BOND", "-80.00"), new Txn("P5", "TD2050", "400.00"));
        Map<String, BigDecimal> net = new TreeMap<>();
        for (Txn t : today) net.merge(t.fund(), new BigDecimal(t.amount()), BigDecimal::add);
        BigDecimal nav = new BigDecimal("24.00");            // tonight's NAV of TD2050
        BigDecimal shares = net.get("TD2050").divide(nav, 3, RoundingMode.HALF_UP);
        System.out.println(net + " TD2050 shares=" + shares);
    }
}`, options: ['{BOND=160.00, TD2050=2400.00} TD2050 shares=100.000', '{BOND=0.00, TD2050=-600.00} TD2050 shares=-25.000', '{BOND=0.00, TD2050=900.00} TD2050 shares=37.500', '{BOND=80.00, TD2050=-600.00} TD2050 shares=-25.000'], answer: 1, run: true, expect: '{BOND=0.00, TD2050=-600.00} TD2050 shares=-25.000', explain: 'TD2050: 320 + 180 − 1,500 + 400 = <b>−600</b>, a net redemption of 600 / 24.00 = <b>25 shares</b>. BOND: +80 − 80 = <b>0</b>, so no order goes to that fund at all, although two participants traded. Six participant transactions became one fund order.' },
    { kind: 'concept', q: 'A broker holds 2 million shares of a fund for 40,000 customers in one omnibus account. How many accounts does the fund’s transfer agent see?', options: ['40,000', 'One', 'None; brokers do not use the transfer agent', '2 million'], answer: 1, explain: 'One account in the broker’s name. The broker’s own sub-accounting records the 40,000 customers. In a fully disclosed (networked) arrangement each customer would have an account at the transfer agent instead.' },
    { kind: 'concept', q: 'A participant submits a fund transfer at 2:30 pm Eastern. The recordkeeper nets the plan’s trades and transmits the order to the fund at 11 pm. Which NAV applies?', options: ['Tomorrow’s, because the fund received it after 4 pm', 'Today’s, because the plan’s recordkeeper received the instruction before the fund’s pricing time', 'The average of the two days', 'Whichever is better for the participant'], answer: 1, explain: 'Under forward pricing the test is when the order was received by the fund or its designated agent. Intermediaries acting as agents may transmit later. This is why the recordkeeper’s receipt timestamps and cut-off controls are audited. See <a href="am-nav-fund-accounting.html">forward pricing</a>.' },
    { kind: 'concept', q: 'Which US vehicle is contributed to with after-tax money, with qualified withdrawals in retirement tax-free?', options: ['Traditional IRA', 'Roth IRA', 'A taxable brokerage account', 'A defined benefit pension'], answer: 1, explain: 'A <b>Roth</b> account is taxed going in and not coming out (if the conditions are met). A traditional IRA is typically deductible going in and taxed as income coming out. Many 401(k) plans offer both pre-tax and Roth sources.' },
    { kind: 'concept', q: 'What does a 12b-1 fee pay for?', options: ['The portfolio manager’s salary', 'Marketing, distribution and shareholder servicing, paid out of fund assets and often passed to the selling intermediary', 'Custody of the fund’s securities', 'Brokerage commissions on the fund’s trades'], answer: 1, explain: 'Named after SEC Rule 12b-1, it is an ongoing asset-based charge inside the expense ratio. Share classes differ mainly in how distribution is paid for: a front-end sales load, a level 12b-1 fee, or neither for institutional and retirement classes.' }
  ],
  interview: [
    { q: 'What does a transfer agent do?', a: '<p>It maintains the fund’s official <b>shareholder register</b> and processes everything that changes it: account opening, purchases, redemptions, exchanges between funds, transfers, distributions and their reinvestment. It prices orders at the NAV received from fund accounting, moves cash through the fund’s bank accounts, reports capital stock activity back to fund accounting, and produces confirmations, statements and tax forms (in the US the Form 1099 series). Its total shares must equal the fund’s shares outstanding every day.</p>', lvl: 'core' },
    { q: 'Omnibus vs fully disclosed accounts: trade-offs?', a: '<p><b>Fully disclosed</b>: each investor has an account on the transfer agent’s books; the fund knows the investor and services them. <b>Omnibus</b>: the intermediary holds one pooled account and does the sub-accounting; the fund sees one net trade a day. Omnibus is cheaper and keeps the customer relationship with the intermediary, which is paid sub-transfer-agency fees for the work. The fund loses visibility of who trades, so it relies on the intermediary to apply its policies, and can request underlying data under Rule 22c-2.</p>', lvl: 'core' },
    { q: 'How do fund orders travel between intermediaries and funds in the US?', a: '<p>Mostly through the NSCC, a DTCC subsidiary. <b>Fund/SERV</b> standardises order entry, confirmation and net money settlement between fund companies and firms. <b>Networking</b> exchanges account-level data and positions. A related service handles defined contribution plan trades. Benefits: one format, one net settlement per firm per day instead of thousands of wires, and automated confirmations that feed reconciliation.</p>', lvl: 'deep' },
    { q: 'Explain share classes and how distribution is paid for.', a: '<p>One portfolio, several classes with different charges. Typical US pattern: Class A with a <b>front-end sales load</b> that falls at investment “breakpoints”; Class C with no front load but a higher ongoing <b>12b-1 fee</b>; institutional and retirement classes with no load and little or no 12b-1 fee. Separately the adviser may pay <b>revenue sharing</b> to platforms from its own profits. Each class has its own expense ratio and NAV. The industry trend is toward lower-cost classes with advice paid for separately.</p>', lvl: 'core' },
    { q: 'Walk me through a 401(k) contribution from payroll to invested shares.', a: '<ol><li>Employer runs payroll and withholds each employee’s <b>deferral</b>; calculates the <b>match</b>.</li><li>Employer sends a contribution file and funds the plan’s trust account.</li><li>Recordkeeper validates the file (participants, sources, totals vs cash), then allocates each amount across funds by the participant’s elections, or to the default.</li><li>All plan activity for the day is <b>netted per fund</b>.</li><li>Net orders go to the funds (often via the NSCC) and are priced at that day’s NAV.</li><li>Participant accounts are credited in shares or units; cash settles next business day.</li><li>Reconcile: participants ↔ plan position ↔ transfer agent, and trust cash.</li></ol>', fu: 'Worked numbers: pay 4,000, deferral 5% = 200; match 100% of first 3% + 50% of next 2% = 160; total 360 at NAV 24.00 = 15 shares.', lvl: 'core' },
    { q: 'Defined benefit vs defined contribution?', a: '<p><b>Defined benefit</b>: the employer promises a pension, for example a percentage of final salary per year of service. The employer funds a pooled trust and bears investment and longevity risk; actuaries value the liability. <b>Defined contribution</b>: contributions go into an individual account, the employee chooses investments and bears the risk; the benefit is the account balance. The US private sector has moved largely to DC, which is why recordkeeping at participant level is such a large systems business.</p>', lvl: 'core' },
    { q: 'What does ERISA require, at principle level?', a: '<p>Those who run a plan or its assets are <b>fiduciaries</b>. They must act solely in the interest of participants, with the care of a prudent expert, diversify plan investments, follow the plan documents, and avoid prohibited transactions with related parties. Plan assets are held in trust, separate from the employer. Fees must be reasonable and disclosed. A participant-directed plan with a sensible menu and a qualified default (QDIA) gives the sponsor some protection for participants’ own choices. The Department of Labor enforces it; plans file an annual Form 5500. The December 2026 rule on choosing plan investments, including private assets, is in <a href="am-private-markets.html">private markets</a>.</p>', lvl: 'deep' },
    { q: 'What are vesting schedules?', a: '<p>Rules for how much of the <b>employer’s</b> contributions an employee keeps. <b>Cliff</b>: nothing until a service threshold, then 100%. <b>Graded</b>: a rising percentage each year, for example 20% a year from year 2 to year 6. US law caps how slow a schedule may be. Example: $12,000 of employer money at 3 years on that graded schedule is 40% vested = $4,800; the rest is forfeited on leaving and reused by the plan. Employee deferrals are always 100% vested.</p>', lvl: 'core' },
    { q: 'What is unitised accounting and daily valuation?', a: '<p>Modern plans are <b>daily valued</b>: every participant account is priced each business day and can transact each day. Where the investment is a mutual fund, participants hold fund shares at the fund’s NAV. Where it is a pool that has no public price (a company stock fund with a cash buffer, a custom blend, a separate account), the recordkeeper <b>unitises</b> it: computes a unit value = pool net assets / units outstanding and issues or cancels units on participant activity, exactly like a small fund.</p>', lvl: 'deep' },
    { q: 'What money leaves a plan and what rules matter?', a: '<ul><li><b>Loans</b>: a participant borrows from their own vested balance and repays through payroll; limits are set by law and the plan.</li><li><b>Hardship withdrawals</b>: allowed for defined needs, taxable, not repaid.</li><li><b>Distributions</b> on leaving or retiring; <b>rollovers</b> move the money to an IRA or a new employer’s plan without tax if done properly.</li><li><b>Required minimum distributions</b> begin at an age set by law.</li></ul><p>Each has tax withholding and reporting (Form 1099-R). The specific limits and ages change through indexation and legislation, so they are stored as dated reference data.</p>', lvl: 'core' },
    { q: 'What is different about retail brokerage?', a: '<p>The customer holds many products (stocks, ETFs, funds, bonds, options) in one account, taxable or tax-advantaged (traditional or Roth IRA). The broker-dealer has <b>custody</b>: securities are held in the broker’s name at the depository (“street name”) with customer ownership on the broker’s books, segregated from firm assets. Uninvested cash is <b>swept</b> into a money market fund or bank deposits. Orders are routed to exchanges or market makers under a best-execution duty. <b>Fractional shares</b> let customers buy by dollar amount; the broker holds the whole shares and records fractions internally. SIPC protects against broker failure up to its limits.</p>', lvl: 'core' },
    { q: 'How would you design the nightly recordkeeping cycle to be correct and restartable?', a: '<p>Model it as stages with durable outputs: <b>collect</b> the day’s instructions with receipt timestamps and a hard cut-off; <b>price</b> when NAVs arrive; <b>allocate</b> to participants; <b>net</b> per plan and fund; <b>transmit</b> orders with a deterministic order id (plan, fund, trade date, sequence) so a retry does not duplicate; <b>confirm</b>; <b>reconcile</b>. Participant transactions are immutable ledger entries; balances are derived. Corrections are reversing entries with an as-of date. Partition work by plan for parallelism, and track milestones against external deadlines.</p>', fu: 'How do you prove a participant’s balance on a past date? Replay the ledger up to that date, using the prices effective then, and show the result matches the stored daily snapshot.', lvl: 'deep' }
  ],
  code: [
    { title: 'Contribution, match & vesting (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

enum MoneySource { EMPLOYEE_PRETAX, EMPLOYEE_ROTH, EMPLOYER_MATCH, ROLLOVER }

record MatchTier(BigDecimal upToPctOfPay, BigDecimal matchRate) {}            // tiers are cumulative caps
record MatchFormula(List<MatchTier> tiers) {
    /** e.g. tiers (3%, 100%), (5%, 50%) = 100% of the first 3% + 50% of the next 2%. */
    BigDecimal match(BigDecimal eligiblePay, BigDecimal deferralPct) {
        BigDecimal matchedPct = BigDecimal.ZERO, floor = BigDecimal.ZERO;
        for (MatchTier t : tiers) {
            BigDecimal band = deferralPct.min(t.upToPctOfPay()).subtract(floor).max(BigDecimal.ZERO);
            matchedPct = matchedPct.add(band.multiply(t.matchRate()));
            floor = t.upToPctOfPay();
        }
        return eligiblePay.multiply(matchedPct).movePointLeft(2).setScale(2, RoundingMode.HALF_UP);
    }
}

sealed interface VestingSchedule {
    int vestedPct(int yearsOfService);
    record Immediate() implements VestingSchedule { public int vestedPct(int y) { return 100; } }
    record Cliff(int years) implements VestingSchedule { public int vestedPct(int y) { return y >= years ? 100 : 0; } }
    record Graded(int startYear, int pctPerYear) implements VestingSchedule {
        public int vestedPct(int y) { return y < startYear ? 0 : Math.min(100, (y - startYear + 1) * pctPerYear); }
    }
}

record SourceBalance(MoneySource source, BigDecimal balance) {}

final class ParticipantAccount {
    /** Vesting is applied per money source: only employer sources follow the schedule. */
    static BigDecimal vestedBalance(List<SourceBalance> balances, VestingSchedule employerSchedule, int years) {
        BigDecimal total = BigDecimal.ZERO;
        for (SourceBalance b : balances) {
            int pct = b.source() == MoneySource.EMPLOYER_MATCH ? employerSchedule.vestedPct(years) : 100;
            total = total.add(b.balance().multiply(BigDecimal.valueOf(pct)).movePointLeft(2));
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }
}` , note: 'Annual contribution limits are deliberately absent: they are dated reference data that changes most years, checked by a separate rule.' },
    { title: 'Ledger, netting & omnibus order (Postgres)', lang: 'sql', code: `-- Immutable participant ledger: balances are derived, corrections are new rows.
CREATE TABLE participant_txn (
  txn_id         bigserial PRIMARY KEY,
  plan_id        text NOT NULL,
  participant_id text NOT NULL,
  fund_id        text NOT NULL,
  money_source   text NOT NULL,
  txn_type       text NOT NULL,           -- CONTRIBUTION, MATCH, WITHDRAWAL, LOAN, TRANSFER_IN, TRANSFER_OUT ...
  amount         numeric(18,2) NOT NULL,  -- signed: + buys, - sells
  trade_date     date NOT NULL,           -- the NAV date the participant is entitled to
  received_at    timestamptz NOT NULL,    -- evidence for the 4 pm cut-off
  shares         numeric(20,6),           -- filled once priced
  source_file_id text,
  source_line    int,
  UNIQUE (source_file_id, source_line)    -- reloading a payroll file cannot double-post
);

-- Netting: thousands of rows become one order per plan and fund.
INSERT INTO fund_order (order_id, plan_id, fund_id, trade_date, net_amount, side)
SELECT plan_id || ':' || fund_id || ':' || trade_date, plan_id, fund_id, trade_date,
       abs(sum(amount)), CASE WHEN sum(amount) > 0 THEN 'BUY' ELSE 'SELL' END
FROM participant_txn
WHERE trade_date = DATE '2026-06-05'
GROUP BY plan_id, fund_id, trade_date
HAVING sum(amount) <> 0                    -- buys and sells that cancel out send nothing
ON CONFLICT (order_id) DO NOTHING;         -- rerunning the stage is safe` },
    { title: 'Daily three-way reconciliation (SQL)', lang: 'sql', code: `-- Participant records vs the plan's omnibus position at the transfer agent.
WITH rk AS (
  SELECT plan_id, fund_id, sum(shares) AS rk_shares
  FROM participant_txn
  WHERE trade_date <= DATE '2026-06-05' AND shares IS NOT NULL
  GROUP BY plan_id, fund_id
)
SELECT coalesce(rk.plan_id, ta.plan_id) AS plan_id,
       coalesce(rk.fund_id, ta.fund_id) AS fund_id,
       rk.rk_shares, ta.ta_shares,
       coalesce(rk.rk_shares, 0) - coalesce(ta.ta_shares, 0) AS share_break,
       round((coalesce(rk.rk_shares, 0) - coalesce(ta.ta_shares, 0)) * n.nav_per_share, 2) AS break_value
FROM rk
FULL JOIN ta_position ta ON ta.plan_id = rk.plan_id AND ta.fund_id = rk.fund_id
                        AND ta.position_date = DATE '2026-06-05'
JOIN fund_nav n ON n.fund_id = coalesce(rk.fund_id, ta.fund_id) AND n.nav_date = DATE '2026-06-05'
WHERE abs(coalesce(rk.rk_shares, 0) - coalesce(ta.ta_shares, 0)) > 0.001
ORDER BY abs(coalesce(rk.rk_shares, 0) - coalesce(ta.ta_shares, 0)) DESC;`, note: 'The same shape repeats one level up: Σ all transfer agent accounts = fund shares outstanding in fund accounting.' }
  ]
});
