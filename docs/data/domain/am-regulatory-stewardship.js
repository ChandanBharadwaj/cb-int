IA.register({
  track: 'domain',
  slug: 'am-regulatory-stewardship',
  title: 'Regulatory reporting, stewardship & securities lending',
  tagline: 'Owning securities on behalf of others brings duties that do not end at settlement: <b>tell regulators</b> what you hold, <b>keep funds able to pay</b> investors out, <b>vote</b> the shares, and earn extra income by <b>lending</b> them without losing control. All four run on the same data: who holds what, on which date.',
  tldr: {
    problem: 'Fund A holds 2.6% of a company, fund B 1.5%, a pension mandate 0.45%, some shares are out on loan and a convertible bond could become shares. No single portfolio looks remarkable. Together the manager may have crossed 5% and started a five-business-day clock. Nobody notices unless a system adds it all up, every day, with the right rules.',
    model: 'One <b>position record</b> feeds many obligations. Each obligation is a rule with the same parts: <b>who</b> is aggregated, <b>what</b> counts, <b>threshold</b>, <b>as-of date</b>, <b>deadline</b>, <b>public or confidential</b>, <b>who signs</b>, <b>how to amend</b>. Stewardship and lending pull on the same shares: a lent share earns a fee but its vote travels with it.',
    hook: 'The report is easy; the <b>aggregation</b> is hard. Legal entity, investment power, voting power, loans, derivatives and convertibles each change the answer. Build the aggregation once, date it, and let every filing read from it.',
    facts: [
      { v: 'more than 5%', l: 'beneficial ownership of a listed US voting equity class: Schedule 13D or 13G territory' },
      { v: '45 days', l: 'after quarter-end to file Form 13F, for managers with investment discretion over at least $100 million of 13(f) securities' },
      { v: '102% / 105%', l: 'customary collateral for lending US and non-US securities. A market convention: SEC staff guidance for US funds asks for at least 100%' }
    ]
  },
  intro: {
    what: '<b>Regulatory reporting</b> means sending structured facts about funds, positions and risks to authorities, some published, some confidential. <b>Stewardship</b> means acting as a responsible owner: voting at shareholder meetings and talking to company management. <b>Securities lending</b> means temporarily handing a security to a borrower, usually so that the borrower can deliver shares it has sold short, against collateral and a fee. <b>Derivatives</b> such as futures and swaps let a fund gain or reduce exposure without buying the asset, and carry their own limits. These sit in different departments but read the same positions from the <a href="am-order-lifecycle.html">investment book of record</a>. <i>Dates below are US or EU and were checked in December 2026. Several rules are being rewritten, so confirm before relying on one.</i>',
    analogy: { icon: '📚', title: 'A library that lends its books', text: 'A library must tell the city what it owns (reporting), keep enough cash and staff to serve visitors on a busy day (liquidity), take part in decisions as a member of the library association (voting), and may lend rare books to other libraries for a fee and a deposit worth slightly more than the book (securities lending). If the association meeting requires you to show the book, you must ask for it back in time. That is a recall.' },
    steps: [
      { t: 'A position changes', d: 'A trade, a flow, a corporate action or a buyback by the company changes the holding or the percentage. The last one happens without any action of yours.' },
      { t: 'Aggregate', d: 'Add up across funds, mandates and affiliates using the rule’s definition. Beneficial ownership counts <b>voting or investment power</b>, plus shares obtainable within 60 days.', code: 'funds 9,000,000 + on loan 500,000\n+ convertible 600,000 = 10,100,000\n÷ (200,000,000 + 600,000) = 5.03%' },
      { t: 'Test thresholds', d: 'Compare with limits: 5% ownership, 15% illiquid investments, derivatives exposure, concentration. Warn before the line, not at it.' },
      { t: 'Start the clock', d: 'A breach creates an obligation with a due date from a business-day calendar, an owner and a status.', code: 'crossed Thu 5 Nov 2026\n+5 business days (11 Nov is a federal holiday)\n= Fri 13 Nov 2026' },
      { t: 'Build the filing', d: 'Extract the as-of snapshot, enrich with identifiers (CUSIP, LEI), validate against the schema and against last period, reconcile totals to the accounting book.' },
      { t: 'Review and attest', d: 'A named officer signs that the content is right. Freeze the data, the rule version and the evidence.' },
      { t: 'File, publish, amend', d: 'Submit, store the receipt. If an error is found, file an amendment that references the original. Never edit history.' },
      { t: 'Use the ownership', d: 'Vote on record-date holdings, decide whether to recall lent shares, engage with the company, and report how you voted.' }
    ],
    widget: 'am-regulatory-stewardship-intro',
    terms: [
      ['Beneficial ownership', 'US: having or sharing voting or investment power over shares, or the right to acquire it within 60 days.'],
      ['13F / 13D / 13G', '13F: quarterly holdings list of large managers. 13D: detailed report of a holder over 5% who may influence control. 13G: short form for passive and institutional holders.'],
      ['N-PORT / N-CEN / N-PX', 'US fund forms: monthly portfolio data; yearly census; yearly proxy votes.'],
      ['Form ADV / Form PF', 'ADV: the adviser’s public registration and client brochure. PF: confidential risk data on private funds.'],
      ['Liquidity bucket', 'Highly, moderately, less liquid or illiquid: how fast a holding could become cash without moving its price much.'],
      ['VaR test', 'Limit on a derivatives-using fund’s estimated loss relative to a reference portfolio.'],
      ['Cash equitisation', 'Buying index futures so that uninvested cash still earns the market’s return.'],
      ['Record date', 'Who owns shares on this date may vote (or receive the dividend).'],
      ['Rebate', 'Interest the lender pays the borrower on cash collateral. The lender keeps the difference to what it earns.'],
      ['Recall', 'Asking a borrower to return lent securities.'],
      ['Agent lender', 'A custodian or specialist that lends on behalf of funds for a share of revenue.'],
      ['Greenwashing', 'Claiming environmental or social qualities the product does not have or cannot show.']
    ]
  },
  visual: {
    title: 'Beneficial ownership threshold monitor',
    caption: 'One manager, one listed company, six kinds of exposure. Tick what your system counts and compare its answer with the correct one. Then change the order size and the company’s share count, and choose the type of filer to see which form is due and when, if the line was crossed on Thursday 5 November 2026.'
  },
  gotchas: [
    { trap: 'Testing thresholds fund by fund', why: 'Funds at 2.6%, 1.5% and a mandate at 0.45% are each far below 5%. Aggregated with 0.25% on loan and a convertible they are above it. Whether affiliates can be separated depends on real independence and information barriers, not on the organisation chart.', fix: 'One firm-wide aggregation by issuer and share class, with an explicit table of which entities aggregate for which rule, approved by compliance.' },
    { trap: 'Assuming only your own trades move the percentage', why: 'Holding 9,800,000 of 200,000,000 shares is 4.90%. The company buys back 6,000,000 and you are at 5.05% without trading.', fix: 'Refresh shares outstanding from filings, recompute daily and warn at a buffer (for example 4.5%). Crossing by buyback alone may be treated differently from buying; let counsel classify it, but do not miss it.' },
    { trap: 'Counting business days with the exchange calendar', why: 'On Veterans Day (11 November) US stock markets are open but it is a federal holiday, so it is not a business day for these SEC deadlines. The opposite happens on Good Friday.', fix: 'A calendar per rule, not per system. Store the due date with the calendar version used to compute it.' },
    { trap: 'Reading 13F as “the manager’s portfolio”', why: 'It lists US-listed 13(f) securities held at quarter-end, up to 45 days late. It omits cash, most bonds, foreign-listed shares and short positions, and shows option positions in a limited way.', fix: 'Use it for what it is. If your product consumes 13F data, handle amendments and combined reports (one manager reporting for another), or you will double count.' },
    { trap: 'Classifying liquidity on the full position or on yesterday’s volume', why: 'A fund holds 600,000 shares of a stock trading 400,000 a day. Selling it all at 20% of volume takes 7.5 days; but the rule asks about a reasonably anticipated trade size. For 120,000 shares it is 1.5 days plus settlement.', fix: 'Document the assumptions: trade size, participation rate, settlement time. Reclassify at least monthly and when markets change. Challenge the vendor’s buckets instead of storing them blindly.' },
    { trap: 'Forgetting that a lent share cannot be voted', why: 'Title passes to the borrower, and with it the vote. On the record date a fund with 1,000,000 shares and 150,000 on loan can vote 850,000.', fix: 'A calendar of upcoming record dates joined to open loans, and a written policy on when a vote is worth more than the fee. SEC staff guidance expects a recall when fund management knows of a material vote.' },
    { trap: 'Treating lending as risk-free income', why: 'Two risks: the borrower fails when the collateral is worth less than the shares, and the <b>cash collateral</b> is reinvested in something that loses value or cannot be sold. In 2008 the second one hurt lenders badly.', fix: 'Daily marking to market, borrower limits, diversified and conservative reinvestment, a clear statement of who bears each loss (agent indemnity usually covers borrower default, not reinvestment loss).' },
    { trap: 'Using one ESG score as a fact', why: 'Raters measure different things in different ways. In a published study of six raters (Berg, Kölbel and Rigobon, 2022), differences in <b>measurement</b> explained 56% of the divergence, <b>scope</b> 38% and <b>weights</b> 6%.', fix: 'Store raw indicators with source, method version and reporting year. Label estimates. Build your own view on top and keep each vendor’s number unchanged.' }
  ],
  scenarios: [
    { title: 'Late Schedule 13G', symptom: 'A quarter-end review finds that the firm had been above 5% of a mid-cap company since the previous quarter.', cause: 'A newly acquired subsidiary’s portfolios sat in another system. The aggregation job used a fixed list of portfolio codes.', fix: 'File at once with counsel, document the cause. Derive the aggregation set from the legal-entity hierarchy with effective dates, and fail loudly if any entity has no position feed for the day.' },
    { title: 'Vote sent for more shares than held', symptom: 'The proxy platform rejects a vote: 1,000,000 instructed, 848,000 available.', cause: 'Three effects at once: 150,000 shares were on loan over the record date; a 2,000-share purchase settled a day late; the voting system took positions from the trading book instead of settled custody positions.', fix: 'Use settled positions as of record date from the custodian, minus loans plus returned recalls. Reconcile holdings to ballots per meeting before voting: 1,000,000 − 150,000 − 2,000 = 848,000. Investigate missing ballots early, the window is short.' },
    { title: 'Regulatory file accepted, numbers wrong', symptom: 'A monthly fund filing passed schema validation. A journalist asks why a government bond fund shows 40% in equities.', cause: 'A mapping change put futures notional into the equity asset category. Validation checked format, not meaning.', fix: 'Semantic checks before sign-off: totals tie to net assets, asset mix against last month, largest moves explained. File an amendment, and add the case as a regression test with real historical data.' },
    { title: 'Collateral shortfall after a jump', symptom: 'A lent stock opens 30% higher after a takeover bid. The 102% collateral is now about 78% of the loan value.', cause: 'Marking happens on closing prices, with collateral moving the next morning. The gap is the overnight exposure to the borrower.', fix: 'Intraday call for moves beyond a trigger, concentration limits per borrower, indemnity from the agent lender, and a stress report: loan values up 30%, collateral down 10%. Check whether the takeover vote or offer requires a recall.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A manager holds 9,600,000 of 200,000,000 shares, plus bonds convertible today into 600,000 shares. What ownership is reported before and after counting the convertible?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    static BigDecimal pct(long held, long outstanding) {
        return BigDecimal.valueOf(held * 100).divide(BigDecimal.valueOf(outstanding), 3, RoundingMode.HALF_UP);
    }
    public static void main(String[] a) {
        long shares = 9_600_000, outstanding = 200_000_000, convertible = 600_000;   // right exercisable within 60 days
        BigDecimal simple = pct(shares, outstanding);
        BigDecimal full = pct(shares + convertible, outstanding + convertible);      // in both numerator and denominator
        System.out.println(simple + " " + full + " over5=" + (full.compareTo(new BigDecimal("5")) > 0));
    }
}`, options: ['4.800 5.100 over5=true', '4.800 5.085 over5=true', '4.800 4.786 over5=false', '4.800 4.800 over5=false'], answer: 1, run: true, expect: '4.800 5.085 over5=true', explain: 'Shares you can acquire within 60 days count as owned, and they are treated as outstanding for <b>your</b> calculation only: 10,200,000 / 200,600,000 = <b>5.085%</b>. Adding them only on top gives 5.100, wrong but the same conclusion here. Near the line that difference can decide whether a filing is due.' },
    { kind: 'predict', q: 'Two US deadlines: Schedule 13D, five business days after crossing 5% on 5 November 2026, and Form 13F, 45 days after 31 December 2026, moved to the next business day if needed. What prints?', code: `import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;

public class Main {
    static final Set<LocalDate> FEDERAL = Set.of(LocalDate.of(2026, 11, 11), LocalDate.of(2026, 11, 26),
            LocalDate.of(2027, 1, 1), LocalDate.of(2027, 1, 18), LocalDate.of(2027, 2, 15));
    static boolean business(LocalDate d) {
        return d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY && !FEDERAL.contains(d);
    }
    static LocalDate plusBusiness(LocalDate d, int n) {
        while (n > 0) { d = d.plusDays(1); if (business(d)) n--; }
        return d;
    }
    static LocalDate roll(LocalDate d) { while (!business(d)) d = d.plusDays(1); return d; }
    public static void main(String[] a) {
        System.out.println("13D=" + plusBusiness(LocalDate.of(2026, 11, 5), 5)
                + " 13F=" + roll(LocalDate.of(2026, 12, 31).plusDays(45)));
    }
}`, options: ['13D=2026-11-12 13F=2027-02-15', '13D=2026-11-10 13F=2027-02-14', '13D=2026-11-13 13F=2027-02-16', '13D=2026-11-13 13F=2027-02-14'], answer: 2, run: true, expect: '13D=2026-11-13 13F=2027-02-16', explain: '13D: 6, 9, 10, (11 is Veterans Day, a federal holiday although stock markets trade), 12, <b>13 November</b>. 13F: day 45 is 14 February 2027, a Sunday; Monday 15 is Washington’s Birthday; so Tuesday <b>16 February</b>. Two rules, two ways of counting: business days versus calendar days with a roll.' },
    { kind: 'predict', q: '100,000 shares are lent at $50 against 102% cash collateral. The price rises to $53. What is the collateral call, and what does the fund earn for 30 days at a 0.30% spread on the original collateral, keeping 80%?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal qty = new BigDecimal("100000"), margin = new BigDecimal("1.02");
        BigDecimal held = qty.multiply(new BigDecimal("50")).multiply(margin);
        BigDecimal needed = qty.multiply(new BigDecimal("53")).multiply(margin);
        BigDecimal reinvest = new BigDecimal("0.0440"), rebate = new BigDecimal("0.0410");
        BigDecimal gross = held.multiply(reinvest.subtract(rebate)).multiply(BigDecimal.valueOf(30))
                .divide(BigDecimal.valueOf(360), 2, RoundingMode.HALF_UP);
        BigDecimal fund = gross.multiply(new BigDecimal("0.80")).setScale(2, RoundingMode.HALF_UP);
        System.out.println("call=" + needed.subtract(held).setScale(0) + " gross=" + gross + " fund=" + fund);
    }
}`, options: ['call=300000 gross=1250.00 fund=1000.00', 'call=306000 gross=18700.00 fund=14960.00', 'call=106000 gross=1275.00 fund=1020.00', 'call=306000 gross=1275.00 fund=1020.00'], answer: 3, run: true, expect: 'call=306000 gross=1275.00 fund=1020.00', explain: 'Collateral held 5,100,000; needed 5,406,000; the borrower delivers <b>306,000</b>. The fund earns 4.40% on the cash and rebates 4.10% to the borrower: 5,100,000 × 0.30% × 30/360 = <b>1,275</b>, and the 80/20 split leaves <b>1,020</b>. The yield on the cash is not the revenue; the spread is.' },
    { kind: 'concept', q: 'A fund has $6,000,000 in cash and wants index exposure. Futures have a $50 multiplier and the index stands at 6,000 in this example. How many contracts?', options: ['20', '2', '120', '1,000'], answer: 0, explain: 'One contract covers 50 × 6,000 = $300,000. 6,000,000 / 300,000 = <b>20</b>. Only a margin deposit is paid; the rest stays in cash instruments. This is <b>cash equitisation</b>: it removes the drag of idle cash while keeping money ready for redemptions.' },
    { kind: 'concept', q: 'Which exposure is generally <b>not</b> counted as beneficial ownership of the shares under US rules?', options: ['Shares held in a client mandate where you decide purchases but the client votes', 'Shares you can get within 60 days by converting a bond', 'A plain cash-settled swap on the shares, with no right to the shares or their votes', 'Shares held by a fund you manage'], answer: 2, explain: 'Investment power alone is enough, so the mandate counts. The SEC said in 2023 that cash-settled derivatives generally give neither voting nor investment power, with exceptions, for example when used to avoid reporting or to change control. A 13D filer must still disclose them.' },
    { kind: 'concept', q: 'A fund’s illiquid investments rise from 13% to 16% of net assets because the liquid ones fell in price. What follows from the US liquidity rule?', options: ['Nothing, since no purchase was made', 'The fund must sell immediately at any price', 'The limit applies to purchases, but passing 15% still triggers reporting to the board and the SEC and a plan to come back', 'The fund must close'], answer: 2, explain: 'The rule bars <b>acquiring</b> more illiquid investments above 15%. A passive breach is not a violation but starts a process. Same pattern as concentration limits in <a href="am-order-lifecycle.html">compliance</a>: distinguish active and passive breaches in the data.' },
    { kind: 'concept', q: 'A company you hold through lent shares announces a contested merger vote. Record date is Friday; US settlement is T+1. When is a recall notice too late?', options: ['Any time before the meeting is fine', 'After the record date only', 'It is never possible to recall', 'If the shares are not back by the record date. With T+1 returns the last chance is about Thursday, so policy should act days earlier'], answer: 3, explain: 'What matters is holding on the <b>record date</b>, not the meeting date weeks later. Borrowers may need time to find shares, and a late return means a lost vote. Non-US markets with longer cycles need more notice; the EU moves to T+1 on 11 October 2027.' },
    { kind: 'concept', q: 'You discover an error in a filed 13F. What should the system do?', options: ['Overwrite the stored file', 'Create a new version linked to the original, with the reason, approver and the exact data snapshot, and file an amendment', 'Wait for next quarter', 'Delete the original from the archive'], answer: 1, explain: 'Filings are legal statements. Keep what was said, when, and on what data. An amendment refers to the original; internally that is an append-only filing version with its own attestation.' }
  ],
  interview: [
    { q: 'Name the main US reports of an asset manager and why each exists.', a: '<ul><li><b>Form 13F</b>: quarterly list of US-listed equity-type holdings by managers with at least $100m of them; public. Lets the market see large holders.</li><li><b>Schedule 13D / 13G</b>: event-based, above 5% of a company; public. Signals possible control.</li><li><b>Form N-PORT</b>: each fund’s holdings, risk and liquidity data by month.</li><li><b>Form N-CEN</b>: yearly census of the fund: service providers, lending activity, structure. Due 75 days after fiscal year-end.</li><li><b>Form N-PX</b>: yearly proxy votes, for July to June, due 31 August.</li><li><b>Form ADV</b>: the adviser itself: business, fees, conflicts. Yearly update within 90 days of fiscal year-end, sooner for material changes.</li><li><b>Form PF</b>: confidential systemic-risk data on private funds.</li></ul><p>Notice the split: some describe the <b>firm</b>, some the <b>fund</b>, some a <b>position</b>.</p>', lvl: 'core' },
    { q: 'What are the 13D and 13G deadlines today?', a: '<p>Under the 2023 amendments, in force for 13G deadlines since 30 September 2024:</p><ul><li><b>13D</b>: five business days after crossing 5%; amendments two business days after a material change.</li><li><b>13G, passive investor</b>: five business days after crossing.</li><li><b>13G, qualified institution</b> or exempt holder: 45 days after the end of the quarter in which it is above 5%. Material changes: 45 days after quarter-end, faster for some moves above 10%.</li></ul><p>Which form depends on <b>intent</b>. Pressing management for change can end 13G eligibility. SEC staff tightened that guidance in February 2025 and issued three further interpretations on 2 September 2026 that commentators read as easing it, so engagement teams need the current text.</p>', fu: 'So a threshold system needs a field for filer status and control intent per issuer, not only a number.', lvl: 'deep' },
    { q: 'What is the current state of Form N-PORT?', a: '<p>As of December 2026 the picture is mixed, a good example of designing for change. Funds compile data each month and file within 60 days after each fiscal quarter, with the quarter’s last month made public. Amendments adopted in August 2024 would have required monthly filing within 30 days and more publication. Their compliance date was postponed to <b>17 November 2027</b> for fund groups of $10bn or more and <b>18 May 2028</b> for smaller ones. In February 2026 the SEC proposed to replace that with a 45-day deadline and quarterly publication; I found no final rule.</p><p>Engineering answer: deadline, frequency and publication flag live in a dated rule table, and the monthly dataset is produced on the fastest plausible schedule anyway.</p>', lvl: 'deep' },
    { q: 'What is Form PF and what is happening to it?', a: '<p>Private-fund advisers report confidentially to the SEC, and data is shared with US systemic-risk authorities. In general, SEC-registered advisers with at least $150m in private funds file: most yearly within 120 days of fiscal year-end; large hedge-fund advisers ($1.5bn or more) quarterly within 60 days. The 2024 amendments had their compliance date moved again, to <b>1 July 2027</b>. In April 2026 the agencies proposed raising the thresholds to $1bn and $10bn. That was still a proposal in the sources I found.</p>', lvl: 'deep' },
    { q: 'Explain the fund liquidity rule.', a: '<p>An open-end fund must be able to pay redemptions within seven days. SEC rule 22e-4 requires a liquidity risk program and classification of each investment, at least monthly:</p><ul><li><b>Highly liquid</b>: convertible to cash within three business days.</li><li><b>Moderately liquid</b>: more than three and up to seven calendar days.</li><li><b>Less liquid</b>: can be sold within seven days but settles later.</li><li><b>Illiquid</b>: cannot be sold within seven days.</li></ul><p>All “without significantly changing the market value”. At most 15% of net assets may go into illiquid investments, and most funds not mainly in highly liquid assets set a minimum for that bucket. Inputs: position, volume, bid-ask, settlement cycle, expected trade size.</p>', lvl: 'core' },
    { q: 'How may a US fund use derivatives, and what does rule 18f-4 require at principle level?', a: '<p>Uses: equitise cash with futures, adjust duration with Treasury futures or interest-rate swaps, hedge currency with forwards, gain exposure through total-return swaps, hedge credit with credit default swaps.</p><p>Rule 18f-4 idea: leverage is limited by <b>outcome</b>. A fund using derivatives beyond a small amount needs a risk-management program, a named manager reporting to the board, stress tests, and a daily <b>VaR</b> limit: at most 200% of a reference portfolio’s VaR, or 20% of net assets when no reference is suitable (higher figures for some closed-end funds). Funds with derivatives exposure up to 10% of net assets, after excluding certain currency and rate hedges, follow a lighter regime.</p>', fu: 'Operationally: contract terms, margin and collateral movements every day, counterparties under legal agreements, clearing for standard swaps, and roll dates for futures. Exposure (notional) and market value are different fields, and mixing them is a classic reporting bug.', lvl: 'deep' },
    { q: 'Walk me through proxy voting from the meeting notice to the vote.', a: '<p>The company sets a meeting and a <b>record date</b>. Most US shares are held through brokers and custodians in the depository, so the company does not see the fund’s name. The notice and ballot travel issuer → intermediary (in the US mostly through one large service provider) → custodian → voting platform → manager. The manager matches ballots to record-date holdings, applies its voting policy, researches the difficult items, sometimes uses a <b>proxy adviser</b>’s analysis, votes, and gets confirmation. Votes are recorded with a reason and later published on Form N-PX.</p><p>Controls: ballots expected against ballots received, votable shares against instructed shares, split voting when clients keep their own votes, conflict checks, cut-off times.</p>', lvl: 'core' },
    { q: 'What is changing in US proxy rules?', a: '<p>As of late 2026: a December 2025 executive order asked the SEC to review proxy advisers; in September 2026 the SEC <b>proposed</b> to rescind Rule 14a-8, which lets shareholders place proposals in the company’s proxy, and to modernise solicitation rules. A law-firm note expected the existing rule to stay in place for the 2027 season while that is pending. Large US managers that file 13F have reported say-on-pay votes on Form N-PX since 2024, including shares lent and not recalled. For an engineer: policy rules, vote categories and adviser feeds will change, so version the policy and record which version produced each vote.</p>', lvl: 'deep' },
    { q: 'Voting versus engagement: what is stewardship?', a: '<p><b>Voting</b> is the formal act once a year. <b>Engagement</b> is the dialogue in between about strategy, pay, governance or risks. Index funds cannot sell a company they dislike, so these are their main levers. Records matter: who met whom, which topics, what was asked, what happened, both for client reports and to show that the line into seeking control was not crossed. An AI assistant can summarise filings and draft meeting briefs with citations; the vote and the message stay human decisions.</p>', lvl: 'core' },
    { q: 'How does ESG data work and why do ratings disagree?', a: '<p>Sources: company reports, regulatory disclosures, estimates, news, satellite and other models. A rating turns hundreds of indicators into one score. Two raters disagree because they include different topics (scope), measure the same topic with different indicators (measurement) and add them up differently (weights). The 2022 study by Berg, Kölbel and Rigobon found measurement to be the largest part. Compare with <a href="am-fixed-income.html">credit ratings</a>, which all try to estimate the same event, default.</p><p>Model: indicator-level facts with company, period, source, reported or estimated flag, method version; scores as derived, versioned values; coverage as its own metric. In the EU, ESG rating providers have been regulated and need ESMA authorisation or an equivalent route since 2 July 2026.</p>', lvl: 'core' },
    { q: 'What is SFDR and what is its status?', a: '<p>The EU’s Sustainable Finance Disclosure Regulation, applied since 2021, asks managers how they treat sustainability risks. Its <b>Article 6 / 8 / 9</b> product types were disclosure categories, but the market used them as labels, which invited greenwashing claims. The replacement, “SFDR 2.0”, reached provisional political agreement on <b>19 November 2026</b>: three product categories (Sustainable, Transition, ESG Basics) with at least 70% of investments meeting the category’s strategy, applying two years after entry into force. It still needed formal adoption and publication in the sources I found, so the old regime continues for now.</p><p>US: the SEC withdrew its proposed ESG fund disclosures in June 2025; the <b>names rule</b> (80% of assets must match what the fund name suggests, including ESG words) has compliance dates of 11 June 2026 for larger and 11 December 2026 for smaller fund groups.</p>', lvl: 'deep' },
    { q: 'Explain securities lending end to end, with the money.', a: '<p>The fund lends 100,000 shares at $50, a $5,000,000 loan, usually through an <b>agent lender</b>. The borrower gives 102% cash, $5,100,000. The fund invests the cash at 4.40% and pays the borrower a <b>rebate</b> of 4.10%; the 0.30% spread yields 5,100,000 × 0.30% × 30/360 = $1,275 for 30 days, split 80/20 with the agent: $1,020 to the fund. For scarce shares the rebate can be negative, so the borrower pays. With non-cash collateral the borrower pays a fee.</p><p>Title passes, so the borrower receives dividends and pays the fund a <b>substitute payment</b>, which can be taxed differently. Collateral is adjusted daily. The loan ends by return or <b>recall</b>. US funds are generally limited to lending one third of total assets and must be able to recall within the normal settlement cycle.</p>', fu: 'New US reporting of loans (rule 10c-1a) and of large short positions (rule 13f-2) has been postponed: to 28 September 2028, and to January 2028 with first filings due February 2028.', lvl: 'core' },
    { q: 'How would you design the reporting pipeline?', a: '<ol><li><b>Snapshot</b>: immutable, dated position set, reconciled to the accounting book and custodian.</li><li><b>Aggregate</b>: apply a rule’s inclusion logic using dated legal-entity and power-to-vote or invest attributes.</li><li><b>Evaluate</b>: thresholds with buffers produce obligations with due dates.</li><li><b>Build and validate</b>: schema checks, then meaning checks (totals, period-on-period).</li><li><b>Attest</b>: maker, checker, signing officer; the signature binds to a content hash.</li><li><b>Submit</b>: idempotent by filing key, store acknowledgement.</li><li><b>Amend</b>: new version linked to the old one.</li></ol><p>Rules are configuration with effective dates, tested against past filings. In Spring terms: a scheduled snapshot job, an obligation table as the work queue, an outbox for submissions, and Postgres as evidence store. An agent may map new form fields to data or draft variance explanations; it must not attest.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: '<p>Checked in December 2026. I read <b>search extracts, not the full documents</b>, so open the source before relying on a date:</p><ul><li><a href="https://www.sec.gov/rules-regulations/staff-guidance/frequently-asked-questions-about-form-13f" target="_blank" rel="noopener">SEC FAQ on Form 13F</a>; <a href="https://www.sec.gov/files/33-11253-fact-sheet.pdf" target="_blank" rel="noopener">SEC fact sheet on 13D/G amendments</a>; <a href="https://www.sec.gov/about/cfi-09022026" target="_blank" rel="noopener">SEC staff update, 2 September 2026</a>.</li><li><a href="https://www.sec.gov/newsroom/press-releases/2026-19-sec-proposes-amendments-reduce-burdens-reporting-fund-portfolio-holdings" target="_blank" rel="noopener">SEC, February 2026 N-PORT proposal</a>; <a href="https://sec.gov/newsroom/press-releases/2025-64" target="_blank" rel="noopener">SEC, April 2025 extension</a>.</li><li><a href="https://www.federalregister.gov/documents/2026/09/03/2026-18104/form-pf-reporting-requirements-for-all-filers-and-large-hedge-fund-advisers-further-extension-of" target="_blank" rel="noopener">Form PF extension, September 2026</a>; <a href="https://www.sec.gov/files/ia-6959-fact-sheet.pdf" target="_blank" rel="noopener">Form PF proposal, April 2026</a>.</li><li><a href="https://www.law.cornell.edu/cfr/text/17/270.22e-4" target="_blank" rel="noopener">Rule 22e-4</a>; <a href="https://www.ecfr.gov/current/title-17/chapter-II/part-270/section-270.18f-4" target="_blank" rel="noopener">Rule 18f-4</a>; <a href="https://www.sec.gov/about/forms/formnpx.pdf" target="_blank" rel="noopener">Form N-PX</a>; <a href="https://www.sec.gov/files/formn-cen.pdf" target="_blank" rel="noopener">Form N-CEN</a>.</li><li><a href="https://www.sec.gov/divisions/investment/securities-lending-open-closed-end-investment-companies.htm" target="_blank" rel="noopener">SEC staff on securities lending by funds</a>; <a href="https://www.ici.org/viewpoints/view_14_sec_lending_01" target="_blank" rel="noopener">ICI basics (102% / 105%)</a>; <a href="https://www.mofo.com/resources/insights/260107-u-s-sec-further-delays-compliance-dates" target="_blank" rel="noopener">MoFo on rules 10c-1a and 13f-2</a>.</li><li><a href="https://sustainablefutures.linklaters.com/post/102oaii/eu-sfdr-provisional-agreement-reached" target="_blank" rel="noopener">Linklaters on SFDR 2.0</a>; <a href="https://www.esma.europa.eu/esmas-activities/investors-and-issuers/esg-rating-providers" target="_blank" rel="noopener">ESMA on ESG rating providers</a>; <a href="https://academic.oup.com/rof/article/26/6/1315/6590670" target="_blank" rel="noopener">Aggregate Confusion (2022)</a>.</li><li><a href="https://dart.deloitte.com/USDART/home/news/all-news/2026/sep/sec-rescission-shareholder-proposal-rule-modernization-proxy-solicitation-rules" target="_blank" rel="noopener">Deloitte on the Rule 14a-8 proposal</a>.</li></ul><p>From general knowledge, not re-checked: today’s N-PORT 60-day filing cycle, how convertibles and lent shares count toward 5%, and the seven-day redemption rule.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Threshold and obligation engine (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** What the firm has, described by its legal character rather than by the system it came from. */
sealed interface Exposure {
    long shares();
    record Direct(String portfolio, long shares, boolean votingPower, boolean investmentPower) implements Exposure {}
    record OnLoan(String portfolio, long shares, boolean recallable) implements Exposure {}
    record Acquirable(String instrument, long shares, int daysUntilExercisable) implements Exposure {}
    record CashSettledSwap(String counterparty, long shares) implements Exposure {}
}
enum FilerStatus { INSTITUTION, PASSIVE, CONTROL_INTENT }
record Ownership(long counted, BigDecimal percent) {}
record Obligation(String form, String issuer, LocalDate trigger, LocalDate due, String ruleVersion) {}

final class BeneficialOwnership {
    /** Encodes the firm's approved reading of the rule. The switch must cover every kind of exposure. */
    static Ownership measure(List<Exposure> exposures, long sharesOutstanding) {
        long owned = 0, acquirable = 0;
        for (Exposure e : exposures) {
            switch (e) {
                case Exposure.Direct d -> { if (d.votingPower() || d.investmentPower()) owned += d.shares(); }
                case Exposure.OnLoan l -> { if (l.recallable()) owned += l.shares(); }
                case Exposure.Acquirable q -> { if (q.daysUntilExercisable() <= 60) acquirable += q.shares(); }
                case Exposure.CashSettledSwap ignored -> { }     // tracked and disclosed, normally not counted
            }
        }
        BigDecimal pct = BigDecimal.valueOf(owned + acquirable).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(sharesOutstanding + acquirable), 4, RoundingMode.HALF_UP);
        return new Ownership(owned + acquirable, pct);
    }
}

record BusinessCalendar(String version, Set<LocalDate> holidays) {
    boolean open(LocalDate d) {
        return d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY && !holidays.contains(d);
    }
    LocalDate plus(LocalDate d, int days) { while (days > 0) { d = d.plusDays(1); if (open(d)) days--; } return d; }
    LocalDate roll(LocalDate d) { while (!open(d)) d = d.plusDays(1); return d; }
}

final class Schedule13 {
    static final BigDecimal FIVE = new BigDecimal("5");

    /** Initial filing only. Pass the previous and current day's result: only an upward crossing is an event. */
    static Optional<Obligation> onChange(String issuer, Ownership before, Ownership now, LocalDate day,
                                         FilerStatus status, BusinessCalendar sec) {
        if (now.percent().compareTo(FIVE) <= 0 || before.percent().compareTo(FIVE) > 0) return Optional.empty();
        return Optional.of(switch (status) {
            case CONTROL_INTENT -> new Obligation("SC 13D", issuer, day, sec.plus(day, 5), sec.version());
            case PASSIVE        -> new Obligation("SC 13G", issuer, day, sec.plus(day, 5), sec.version());
            case INSTITUTION    -> {   // provisional: drops away if holdings are back under 5% at quarter-end
                int q = (day.getMonthValue() - 1) / 3 * 3 + 3;
                LocalDate end = LocalDate.of(day.getYear(), q, 1).plusMonths(1).minusDays(1);
                yield new Obligation("SC 13G", issuer, day, sec.roll(end.plusDays(45)), sec.version());
            }
        });
    }
}`, note: 'A sealed type means that adding a new kind of exposure does not compile until somebody decides how the rule treats it. That is the bug this domain keeps producing.' },
    { title: 'Aggregation, loans and versioned filings (Postgres)', lang: 'sql', code: `CREATE TABLE aggregation_rule (               -- which entity counts for which rule, over time
  rule_code text, entity_id bigint, included boolean NOT NULL, reason text NOT NULL,
  valid_from date, valid_to date NOT NULL DEFAULT 'infinity', PRIMARY KEY (rule_code, entity_id, valid_from)
);
CREATE TABLE filing (
  filing_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  form text NOT NULL, subject text NOT NULL, as_of date NOT NULL, due date NOT NULL,
  version int NOT NULL DEFAULT 1, amends bigint REFERENCES filing,
  status text NOT NULL CHECK (status IN ('DRAFT','VALIDATED','ATTESTED','SUBMITTED','ACCEPTED','REJECTED')),
  content_sha256 char(64), attested_by text, attested_at timestamptz, receipt text,
  UNIQUE (form, subject, as_of, version),
  CHECK (version = 1 OR amends IS NOT NULL),
  CHECK (status NOT IN ('ATTESTED','SUBMITTED','ACCEPTED') OR (attested_by IS NOT NULL AND content_sha256 IS NOT NULL))
);

-- 1. Daily watch list: every issuer above the 4.5% internal warning level.
WITH held AS (
  SELECT p.issuer_id, sum(p.shares) AS shares,
         sum(p.on_loan) AS of_which_lent, count(DISTINCT p.entity_id) AS entities
  FROM position_snapshot p
  JOIN aggregation_rule r ON r.rule_code = '13DG' AND r.entity_id = p.entity_id AND r.included
       AND p.as_of >= r.valid_from AND p.as_of < r.valid_to
  WHERE p.as_of = DATE '2026-11-05' AND (p.voting_power OR p.investment_power)
  GROUP BY p.issuer_id
)
SELECT h.*, round(100.0 * (h.shares + coalesce(a.shares, 0)) / (s.outstanding + coalesce(a.shares, 0)), 3) AS pct
FROM held h
JOIN shares_outstanding s USING (issuer_id)
LEFT JOIN (SELECT issuer_id, sum(shares) AS shares FROM acquirable_60d GROUP BY issuer_id) a USING (issuer_id)
WHERE 100.0 * (h.shares + coalesce(a.shares, 0)) / (s.outstanding + coalesce(a.shares, 0)) >= 4.5
ORDER BY pct DESC;

-- 2. Entities with no position feed today: a silent gap here is how filings are missed.
SELECT r.entity_id FROM aggregation_rule r
LEFT JOIN position_snapshot p ON p.entity_id = r.entity_id AND p.as_of = DATE '2026-11-05'
WHERE r.rule_code = '13DG' AND r.included AND r.valid_to = 'infinity' AND p.entity_id IS NULL;

-- 3. Votes at risk: lent shares over a record date in the next ten days, with the income given up by recalling.
SELECT m.meeting_id, m.record_date, m.material, l.portfolio_id, sum(l.shares) AS lent,
       round(sum(l.collateral * l.spread_pct / 100 * l.fund_split * (m.record_date - current_date + 1) / 360), 2) AS income_to_record_date
FROM meeting m JOIN loan l ON l.security_id = m.security_id AND l.returned IS NULL
WHERE m.record_date BETWEEN current_date AND current_date + 10
GROUP BY m.meeting_id, m.record_date, m.material, l.portfolio_id
ORDER BY m.material DESC, m.record_date;`, note: 'Query 1 assumes that lent shares are still included in <code>shares</code>, with <code>on_loan</code> as a breakdown. State that in the schema: half of all aggregation bugs come from not knowing it.' }
  ]
});
