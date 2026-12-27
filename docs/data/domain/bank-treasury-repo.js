IA.register({
  track: 'domain',
  slug: 'bank-treasury-repo',
  title: 'Treasury, funding & securities financing',
  tagline: 'Every loan desk wants money and every deposit desk brings it, in different amounts, currencies and terms. Treasury stands in the middle. It <b>prices money inside the bank, carries the mismatch on purpose, keeps a buffer of liquid assets, and turns bonds into cash overnight with repo</b>. When treasury gets it wrong the bank can fail in two days.',
  tldr: {
    problem: 'Treasury data comes from every system in the bank: loans, deposits, securities, derivatives, payments. A single wrong assumption, such as “these deposits will stay for five years”, changes the measured risk more than any trade does.',
    model: 'Three questions. <b>Rates</b>: if rates move, what happens to next year’s income (NII) and to the present value of everything (EVE)? <b>Liquidity</b>: if funding leaves, what can be sold or pledged, and how fast? <b>Collateral</b>: which bond is pledged where, and is it the cheapest one that does the job? Repo connects all three.',
    hook: 'A repo is a loan with a bond as security, written as a sale today and a purchase later at a slightly higher price. The price difference is the interest.',
    facts: [
      { v: '15% of Tier 1', l: 'Basel outlier test: supervisors look closely at a bank whose economic value would fall by more than this under the prescribed rate shocks' },
      { v: 'cash = value × (1 − haircut)', l: 'the start of a repo: 10,000,000 of bonds with a 2% haircut raises 9,800,000' },
      { v: '$42 bn in one day', l: 'withdrawals from Silicon Valley Bank on 9 March 2023, with about $100 bn more requested for the next day (public testimony and filings)' }
    ]
  },
  intro: {
    what: '<b>Treasury</b> manages the bank’s own balance sheet. <b>ALM</b> (asset and liability management) measures what happens when assets and liabilities reprice at different times. <b>Funding</b> decides where money comes from: deposits, bonds, central bank, repo. <b>Securities financing</b> covers repo and securities lending: exchanging bonds or shares for cash or other securities for a limited time. A committee of senior managers, the <b>ALCO</b>, sets limits. If the ideas of maturity mismatch and LCR are new, read <a href="bank-how-banks-work.html">How a bank works</a> and <a href="bank-risk-capital.html">Risk, capital &amp; regulation</a> first.',
    analogy: { icon: '🏦', title: 'A pawnshop with perfect manners', text: 'You bring a watch worth 100 and get 98 in cash. Next week you pay 98 plus a small charge and get the watch back. If you do not come back, the shop sells the watch. The gap of 2 protects it if the watch turns out to sell for less. That is a repo, a haircut and a repo rate. Banks do this with government bonds, in very large amounts, every day.' },
    steps: [
      { t: 'Collect the positions', d: 'Every asset and liability with its amount, currency, rate type, next repricing date and maturity. Products without a maturity, such as current accounts, need a <b>behavioural model</b>.' },
      { t: 'Bucket by repricing date', d: 'Put each amount in the time bucket when its rate can next change. Assets minus liabilities per bucket is the <b>repricing gap</b>.' },
      { t: 'Shock the rates', d: 'Move the curve up, down, steeper, flatter. Compute the change in <b>NII</b> (income over a year or more) and in <b>EVE</b> (present value of all flows).' },
      { t: 'Charge and credit inside the bank', d: '<b>Funds transfer pricing</b> (FTP) charges the lending desk for the term of its loan and pays the deposit desk for the stability of its money. The mismatch lands in treasury.' },
      { t: 'Hedge what is too much', d: 'Swaps (<a href="bank-fx-rates-derivatives.html">pay fixed, receive floating</a>), different bond purchases, or term funding.' },
      { t: 'Hold the liquidity buffer', d: 'Central bank cash and high-quality bonds that can become cash fast. The buffer must be tested: owning a bond is not the same as being able to use it on a bad day.' },
      { t: 'Finance the bonds', d: 'Repo bonds out for cash, or lend cash against bonds (reverse repo). Lend securities to clients who need them. Choose which collateral goes where.' },
      { t: 'Watch the day', d: 'Payments leave before others arrive. Treasury follows balances at central banks and correspondents minute by minute and meets the end-of-day target.' }
    ],
    widget: 'bank-treasury-repo-intro',
    terms: [
      ['NII', 'Net interest income: interest earned minus interest paid. The <b>earnings view</b> of rate risk, usually over 12 to 36 months.'],
      ['EVE', 'Economic value of equity: present value of assets minus present value of liabilities. The <b>value view</b> over the whole life.'],
      ['repricing gap', 'Assets minus liabilities whose rate changes in the same time bucket.'],
      ['deposit beta', 'The share of a market rate change that is passed on to depositors. Rates +1.00%, deposit rate +0.40% means a beta of 40%.'],
      ['FTP', 'Funds transfer pricing: the internal rate at which treasury buys and sells money inside the bank.'],
      ['repo / reverse repo', 'The same trade from two sides. Repo: sell the bond and borrow cash. Reverse repo: buy the bond and lend cash.'],
      ['haircut', 'The reduction from market value when a bond is used as collateral. The riskier the bond, the larger the haircut.'],
      ['general collateral (GC)', 'Any bond from an agreed basket will do, so the trade is about cash. A <b>special</b> is one specific bond in demand, so its repo rate is lower.'],
      ['tri-party repo', 'A third party (a custodian bank or CSD) selects, values and moves the collateral for both sides.'],
      ['securities lending', 'Lending a share or bond for a fee against collateral, mostly so that the borrower can deliver a security it has sold.'],
      ['rehypothecation', 'Reusing collateral received from a client for the bank’s own funding, within legal limits.'],
      ['encumbered', 'Already pledged or tied up, so not available as liquidity.']
    ]
  },
  visual: {
    title: 'Rate shock on a balance sheet',
    caption: 'A bank with assets of 1,000 and equity of 80. The bars show assets above and liabilities below the line in each repricing bucket. Move the rate shock, then change how much of the deposit base you <i>assume</i> stays for years, then add a hedge. The value model uses one average duration per bucket, so read the direction and size, not the last decimal.'
  },
  gotchas: [
    { trap: 'Looking at NII or EVE alone', why: 'They can point in opposite directions. A bank with many floating-rate loans and some very long bonds earns more income when rates rise, while its economic value falls. Each report alone tells half of the story.', fix: 'Report both for the same scenarios, positions and assumptions. Show which horizon each number covers.' },
    { trap: 'Treating “available for sale” gains and losses as the full picture', why: 'Bonds held to maturity are carried at amortised cost, so a rate rise does not show in the carrying amount. The economic loss exists, and it becomes real when the bond must be sold.', fix: 'Track market value and unrealised loss for <b>every</b> bond next to its accounting class. Include them in EVE and in liquidity plans.' },
    { trap: 'Modelling deposits on history only', why: 'Years of low rates taught models that current accounts never leave. Uninsured, concentrated deposits with mobile banking can leave in hours.', fix: 'Segment by insured status, size, client type and concentration. Version the model, cap assumed terms, test it against stress behaviour and show EVE with and without the assumption.' },
    { trap: 'Counting a pledged bond as liquid', why: 'A bond already used in repo or posted as margin cannot be used again. If the encumbrance flag lags a day, the liquidity buffer is overstated.', fix: 'One inventory with real-time status: free, reserved, pledged, received, reusable. Reserve atomically before a trade is agreed.' },
    { trap: 'Calculating the haircut the wrong way round', why: 'A 2% haircut on 10,000,000 gives 9,800,000 of cash. An <b>initial margin</b> of 102% means value / cash, giving 9,803,922. Small difference, constant breaks.', fix: 'Store the convention with the number: haircut = 1 − cash / value, margin ratio = value / cash. Never convert silently.' },
    { trap: 'Forgetting who owns the coupon', why: 'In a classic repo legal title passes to the cash lender, but the economic risk stays with the original owner. A coupon paid during the repo goes to the current holder, who must pass it on (a <b>manufactured payment</b>).', fix: 'Drive coupon claims from the repo and lending records on record date. Reconcile expected with received payments. The seller also keeps the bond on its balance sheet and shows a borrowing.' },
    { trap: 'Assuming overnight funding will roll', why: 'Overnight repo must be renewed every day. In stress lenders raise haircuts or walk away, even from good collateral.', fix: 'Ladder maturities, limit the share that falls due on one day or with one lender, and keep prepared access to central bank facilities, tested with real transfers.' }
  ],
  scenarios: [
    { title: 'Public example: Silicon Valley Bank, March 2023', symptom: 'A US bank with over $200 bn in assets announced on 8 March 2023 that it had sold a $21 bn bond portfolio at a loss of about $1.8 bn and needed new capital. On 9 March customers withdrew $42 bn. Around $100 bn more was requested for 10 March. Regulators closed the bank that morning.', cause: 'Three things together. Long fixed-rate bonds bought at low rates lost value when rates rose, with few hedges left. About nine tenths of deposits were above the insurance limit, from a connected group of technology and venture clients. And collateral was not ready to raise emergency cash at that scale. The Federal Reserve’s review blamed management, and also its own supervision.', fix: 'Lessons for systems: show unrealised losses in full, stress deposit concentration, report EVE without optimistic deposit terms, know intraday what is free to pledge and rehearse pledging it. Limits must trigger decisions, not a change in model assumptions.' },
    { title: 'EVE improves overnight without a trade', symptom: 'The +200 bp loss in economic value falls from 27% to 11% of capital between two reports. No bond was sold and no swap traded.', cause: 'A new deposit model extended the assumed life of current accounts. Twice as many deposits now counted as long-term funding, which offsets long assets on paper.', fix: 'Treat behavioural assumptions as versioned parameters with approval. The report must split the change into new business, market move and <b>model change</b>. Always publish the sensitivity to the deposit assumption.' },
    { title: 'The same bond pledged twice', symptom: 'At 15:30 the custodian rejects delivery of 40 million of government bonds. They went out in a repo in the morning, but the margin team also selected them.', cause: 'Two applications each read a start-of-day inventory file and allocated from it independently.', fix: 'Central inventory service with reservations: check and reserve in one database transaction, with expiry. Consumers get events, not files. Reconcile to custodians through the day.', fixCode: `-- Reserve atomically: succeeds only if enough free quantity is left
UPDATE collateral_position
SET    reserved = reserved + :qty
WHERE  isin = :isin AND account_id = :account
AND    settled - pledged - reserved >= :qty
RETURNING isin, settled - pledged - reserved AS still_free;`, lang: 'sql' },
    { title: 'A profitable branch that loses money', symptom: 'A region grows five-year fixed loans at 3.6% and reports a healthy margin over its average deposit cost of 1.0%. Group profit falls.', cause: 'FTP used one average internal rate for all terms. The five-year funding cost was 3.2%, so after credit losses and costs the loans lost money.', fix: 'Matched-term FTP: charge each loan the curve rate for its term and repayment profile at origination, plus a liquidity premium, and lock it for the life of the loan. Store the FTP rate on the loan.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A bank sells bonds worth 10,000,000 in a 7-day repo with a 2% haircut at a repo rate of 3.60% (ACT/360). What are the cash received, the interest and the repurchase price?', code: `import java.math.*;

public class Main {
    public static void main(String[] a) {
        BigDecimal value = new BigDecimal("10000000"), haircut = new BigDecimal("0.02"), rate = new BigDecimal("0.0360");
        int days = 7;
        BigDecimal cash = value.multiply(BigDecimal.ONE.subtract(haircut)).setScale(2);
        BigDecimal interest = cash.multiply(rate).multiply(BigDecimal.valueOf(days))
            .divide(BigDecimal.valueOf(360), 2, RoundingMode.HALF_UP);
        System.out.println(cash + " " + interest + " " + cash.add(interest));
    }
}`, options: ['9800000.00 6860.00 9806860.00', '10000000.00 7000.00 10007000.00', '9800000.00 6766.03 9806766.03', '9803921.57 6862.75 9810784.32'], answer: 0, run: true, expect: '9800000.00 6860.00 9806860.00', explain: 'Cash is 98% of the value. Interest is 9,800,000 × 3.6% × 7 / 360 = <b>6,860</b>. The third option uses 365 days, the fourth treats 2% as a margin ratio. Both are real production bugs.' },
    { kind: 'predict', q: 'Assets and liabilities by repricing bucket are below, with one average duration per bucket. Equity is 80. What does a parallel +200 bp shock do to economic value?', code: `import java.math.*;

public class Main {
    record Bucket(String name, int assets, int liabilities, String duration) {}
    public static void main(String[] a) {
        Bucket[] book = {
            new Bucket("<1y", 450, 596, "0.25"), new Bucket("1-3y", 200, 120, "1.9"),
            new Bucket("3-5y", 200, 204, "3.7"), new Bucket("5-10y", 150, 0, "6.5") };
        BigDecimal shock = new BigDecimal("0.02"), change = BigDecimal.ZERO;
        for (Bucket b : book)
            change = change.subtract(BigDecimal.valueOf(b.assets() - b.liabilities())
                .multiply(new BigDecimal(b.duration())).multiply(shock));
        BigDecimal pct = change.multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(80), 1, RoundingMode.HALF_UP);
        System.out.println(change.setScale(1, RoundingMode.HALF_UP) + " " + pct + "%");
    }
}`, options: ['21.5 26.9%', '-8.7 -10.8%', '-21.5 -26.9%', '-44.2 -55.2%'], answer: 2, run: true, expect: '-21.5 -26.9%', explain: 'Value change ≈ −gap × duration × shock. The long buckets have more assets than liabilities, so higher rates hurt: 0.73 − 3.04 + 0.30 − 19.50 = <b>−21.5</b>, or 26.9% of equity. Far above the 15% outlier mark. It is the starting point of the widget above.' },
    { kind: 'predict', q: 'A treasury desk starts the day with 500 at the central bank. Payments out are negative, receipts positive. What is the closing balance and the lowest point of the day?', code: `public class Main {
    public static void main(String[] a) {
        long balance = 500, low = balance;
        for (long p : new long[] { -300, -450, 200, -150, 600, -100 }) {
            balance += p;
            low = Math.min(low, balance);
        }
        System.out.println(balance + " " + low + " " + Math.max(0, -low));
    }
}`, options: ['300 -250 250', '300 300 0', '500 -200 200', '300 -200 200'], answer: 0, run: true, expect: '300 -250 250', explain: 'The path is 500 → 200 → −250 → −50 → −200 → 400 → 300. The end looks fine, but the bank needed <b>250</b> of intraday credit at the worst moment. End-of-day reports hide this completely.' },
    { kind: 'concept', q: 'A branch takes a deposit at 1.0% and grants a five-year loan at 4.5%. FTP pays 2.6% for the deposit (three-year behaviour) and charges 3.2% for five-year money. Who earns what?', options: ['Loan desk 3.5%, others nothing', 'Loan 1.9%, deposit 1.6%, treasury 0%', 'Loan 4.5%, deposit −1.0%, treasury 0%', 'Loan 1.3%, deposit 1.6%, treasury 0.6%'], answer: 3, explain: 'Loan 4.5 − 3.2 = 1.3. Deposit 2.6 − 1.0 = 1.6. Treasury 3.2 − 2.6 = 0.6 for carrying the mismatch between three and five years. The sum is 3.5%, the full customer margin.' },
    { kind: 'concept', q: 'GC repo for a government bond basket trades at 3.60%. One specific bond trades at 2.90%. Why?', options: ['The bond is in demand, so its holder can borrow cash cheaply by lending it', 'The bond is riskier', 'The bond has defaulted', 'The haircut is negative'], answer: 0, explain: 'The bond is <b>special</b>. Traders who must deliver it (often to cover a short sale) accept a low return on their cash to obtain it. For the holder, the 0.70% difference is income.' },
    { kind: 'concept', q: 'Rates fall sharply. A bank has many floating-rate loans and long fixed-rate deposits. What is the likely first effect?', options: ['Nothing until maturity', 'NII rises', 'NII falls because assets reprice down before liabilities', 'The LCR falls below 100%'], answer: 2, explain: 'The bank is <b>asset-sensitive</b>: more assets than liabilities reprice soon. It gains when rates rise and loses income when they fall. The opposite of a savings bank with fixed mortgages.' },
    { kind: 'scenario', q: 'The bonds in your reverse repo lose 3% of their value during the term. What should happen?', options: ['Nothing until the end date', 'You call margin: the seller delivers more bonds or returns cash', 'You sell the bonds at once', 'The repo rate rises'], answer: 1, explain: 'Repos are valued daily. If the collateral after haircut no longer covers cash plus accrued interest, the cash lender calls variation margin. If the seller does not deliver, that is a default and the bonds can be sold.' },
    { kind: 'concept', q: 'A pension fund lends shares worth 5,000,000 for 30 days at a fee of 0.50% a year (ACT/360). What does it earn and what does it still carry?', options: ['25,000 and no risk', '5,000,000', 'About 2,083 and the vote on the shares', 'About 2,083 and the risk that borrower and collateral fail together'], answer: 3, explain: '5,000,000 × 0.5% × 30 / 360 = <b>2,083.33</b>. Legal title passes, so the lender loses the vote while the loan is open and receives manufactured dividends. More on the investor side: <a href="am-regulatory-stewardship.html">stewardship &amp; securities lending</a>.' }
  ],
  interview: [
    { q: 'What does a bank’s treasury do?', a: 'It manages money for the whole bank: funding plan, interest-rate risk of the banking book, liquidity buffer, internal transfer prices, currency funding, collateral and daily cash. It takes risk from the business units so that they can focus on clients, and it works inside limits set by the ALCO. In many banks it also runs or steers the repo desk.', lvl: 'core' },
    { q: 'Explain the repricing gap with an example.', a: 'Put 450 of assets and 600 of liabilities in the “under one year” bucket. The gap is −150. If rates rise by 1% on the first day and everything in the bucket reprices at once, yearly income falls by about 1.5. The gap is simple and good for discussion. It misses basis risk (different reference rates), options such as early repayment, and what happens inside a bucket.', fu: 'What do you do with a current account that has no maturity? Split it into a stable core with an assumed term and a volatile part that is overnight, and be ready to defend the split.', lvl: 'core' },
    { q: 'NII sensitivity versus EVE sensitivity?', a: 'NII asks “what do we earn over the next year or few years?” EVE asks “what is the whole balance sheet worth now?” Long fixed bonds funded by cheap deposits may look fine in NII for a year, because deposits reprice slowly, while EVE shows a big loss at once. Basel asks for both under prescribed shocks. The shock sizes are per currency and were recalibrated by the Basel Committee in July 2024 for use from January 2026; local adoption dates differ. In November 2026 the Committee also opened a consultation on more guidance.', lvl: 'deep' },
    { q: 'What is funds transfer pricing and what goes wrong without it?', a: 'An internal curve at which treasury buys deposits and sells funding. It splits the customer margin into three parts: lending skill, deposit skill and mismatch. Without matched terms, long loans look cheap, stable deposits look worthless, and desks grow the wrong business. The rate must be fixed at origination and stored on the deal, otherwise margins move with every curve update.', lvl: 'deep' },
    { q: 'Walk me through a repo.', a: 'Day 1: I sell bonds worth 10,000,000 and receive 9,800,000, a 2% haircut. Day 8: I buy them back for 9,806,860, which is 3.6% interest for 7 days. Legally it is a sale and a repurchase under a master agreement, commonly the <b>GMRA</b>, or the MRA in the US. Economically it is a secured loan: the bond stays on my balance sheet and I show a borrowing. During the term the collateral is valued daily and margin is called both ways.', fu: 'Why not simply sell the bond? I keep the price risk and return, and I need the cash only for a short time.', lvl: 'core' },
    { q: 'General collateral, special, bilateral, tri-party, cleared: sort these out.', a: 'GC versus special is about <b>which bond</b>: any from a basket, or a particular one. Bilateral versus tri-party is about <b>who handles the collateral</b>: the two parties, or an agent that selects, values and substitutes it. Cleared versus uncleared is about <b>who the counterparty is</b>: each other, or a CCP. In the US, eligible Treasury cash trades must be cleared from 31 December 2026 and eligible repo from 30 June 2027 (dates still confirmed by the SEC in August 2026). In October 2026 the SEC exempted certain inter-affiliate and non-US repos.', lvl: 'deep' },
    { q: 'How does securities lending differ from repo?', a: 'Repo is driven by cash and priced as an interest rate. Securities lending is driven by the need for one security and priced as a <b>fee</b>, or as a reduced interest rate (rebate) on cash collateral. Lending is often open-ended and can be recalled. Contracts differ: <b>GMSLA</b> for lending, GMRA for repo. The operational hearts are the same: collateral, margin, corporate actions, recalls.', lvl: 'core' },
    { q: 'What is prime brokerage?', a: 'A service package for hedge funds: custody, clearing, financing of long positions (margin loans), borrowing of shares for short sales, reporting. The prime broker is secured by the client’s portfolio and may reuse part of it for its own funding. The risk is a concentrated client whose positions fall faster than margin can be called. The defence is margin by concentration and liquidity, a view across all products and legal entities, and fast liquidation plans.', lvl: 'deep' },
    { q: 'What is collateral optimisation?', a: 'Give each obligation the <b>cheapest eligible</b> asset. Say you must deliver 95 at a CCP that takes cash or government bonds and 95 to a client who also takes corporate bonds. Send the corporate bond to the client and keep the government bond for the CCP. It is a transport problem: supplies are positions, demands are obligations, costs are the funding value lost, and constraints are eligibility, haircuts and concentration limits. A greedy rule works for a start; a linear solver does better. Include the cost of moving things.', lvl: 'deep' },
    { q: 'How would you design an intraday liquidity system?', a: 'An event stream of payment and settlement messages per account, a balance projection with expected receipts and known obligations, and alerts on usage against credit lines. I store the running balance and its daily minimum, not only the close. Payments get priorities, so urgent ones (CLS, CCP margin) go first and others wait for incoming money. The source of truth is the settlement account confirmed by the central bank or correspondent, so I reconcile throughout the day. Instant payments add a new problem: they settle at night and at weekends, when the central bank’s main system may be closed. So I forecast the weekend outflow, <b>prefund</b> the instant-payment account before the cut-off, and alert on its level around the clock. The Eurosystem’s 2026 roadmap starts with a short window for liquidity transfers in T2 on most weekends; I found no start date. See <a href="bank-payments.html">payments</a> and <a href="bank-functional-map.html">the functional map</a>.', lvl: 'deep' },
    { q: 'What did Silicon Valley Bank teach treasury engineers?', a: 'Rate risk and liquidity risk are one story. Unrealised losses are harmless only while nobody asks for their money. Deposits that share one industry and one chat group behave as one depositor. A run can now happen in hours, so a T+1 liquidity report is history rather than control. I would name four features: full market value of all bonds, deposit concentration, real-time free collateral, and tested connections to emergency funding.', lvl: 'deep' },
    { q: 'What makes an asset “high quality liquid”, and what else must be true?', a: 'Low credit risk, an active market, easy valuation, and preferably central bank eligibility. Rules group assets in levels with haircuts and caps. Then the operational tests: <b>unencumbered</b>, under control of the treasury function, and transferable between legal entities. A bond in a subsidiary that may not lend to its parent does not help the parent.', lvl: 'core' },
    { q: 'How would you use automation or AI agents here?', a: 'Deterministic services for the numbers: gap, EVE, repo cash flows, eligibility. An agent can explain the daily change by querying the versioned results (“80% of the move is the new deposit model”), read collateral agreements into structured eligibility rules for review, and chase missing margin confirmations. It should not change a behavioural assumption, pledge an asset or send a payment. Those need rules, limits and a person.', lvl: 'deep' },
    { q: 'Where do the figures and rules on this page come from?', a: 'Checked by web search in December 2026 from search extracts and news reports; I did not open every full document. <ul><li><a href="https://www.bis.org/bcbs/publ/d368.pdf" target="_blank" rel="noopener">Basel Committee, Interest rate risk in the banking book (2016)</a>: 15% outlier test</li><li><a href="https://www.bis.org/bcbs/publ/d578.htm" target="_blank" rel="noopener">Basel Committee, recalibration of shocks (July 2024)</a></li><li><a href="https://www.federalreserve.gov/publications/review-of-the-federal-reserves-supervision-and-regulation-of-silicon-valley-bank.htm" target="_blank" rel="noopener">Federal Reserve review of Silicon Valley Bank (April 2023)</a>: causes</li><li><a href="https://www.cnbc.com/2023/03/28/svb-customers-tried-to-pull-nearly-all-deposits-in-two-days-barr-says.html" target="_blank" rel="noopener">CNBC on Michael Barr’s testimony (28 March 2023)</a>: withdrawals. Sources give slightly different uninsured shares, from 88% to over 90%</li><li><a href="https://www.sec.gov/newsroom/speeches-statements/uyeda-statement-update-secs-work-toward-treasury-clearing-implementation-080726-update-secs-work-toward-treasury-clearing-implementation-august-2026" target="_blank" rel="noopener">SEC statement on Treasury clearing (August 2026)</a> and <a href="https://www.sec.gov/newsroom/press-releases/2026-111-sec-issues-exemptive-relief-treasury-clearing-requirements-certain-inter-affiliate-non-us-repo" target="_blank" rel="noopener">its exemptions for some repos</a> (October 2026)</li><li><a href="https://www.ecb.europa.eu/press/intro/news/html/ecb.mipnews260528.en.html" target="_blank" rel="noopener">ECB on longer T2 opening hours</a> (28 May 2026)</li></ul> Rates, balance sheets and haircuts in the examples are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Repo with margin (Java)', lang: 'java', code: `import java.math.*;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

record Repo(String isin, BigDecimal nominal, BigDecimal cash, BigDecimal haircut,
            BigDecimal rate, LocalDate start, LocalDate end) {

    /** @param dirtyPrice price including accrued coupon, per 100 nominal */
    static Repo open(String isin, BigDecimal nominal, BigDecimal dirtyPrice, BigDecimal haircut,
                     BigDecimal rate, LocalDate start, LocalDate end) {
        BigDecimal value = nominal.multiply(dirtyPrice).movePointLeft(2);
        BigDecimal cash = value.multiply(BigDecimal.ONE.subtract(haircut)).setScale(2, RoundingMode.DOWN);
        return new Repo(isin, nominal, cash, haircut, rate, start, end);
    }
    BigDecimal owedOn(LocalDate d) {                                    // cash + accrued repo interest, ACT/360
        long days = ChronoUnit.DAYS.between(start, d);
        return cash.add(cash.multiply(rate).multiply(BigDecimal.valueOf(days))
            .divide(BigDecimal.valueOf(360), 2, RoundingMode.HALF_UP));
    }
    /** > 0: the cash lender calls this market value of extra bonds. < 0: bonds can be returned. */
    BigDecimal collateralShortfall(LocalDate d, BigDecimal dirtyPrice) {
        BigDecimal needed = owedOn(d).divide(BigDecimal.ONE.subtract(haircut), 2, RoundingMode.UP);
        return needed.subtract(nominal.multiply(dirtyPrice).movePointLeft(2)).setScale(2, RoundingMode.UP);
    }
}`, note: 'Use the <b>dirty</b> price. With a clean price the lender is under-collateralised by the accrued coupon.' },
    { title: 'Repricing gap and shock (Postgres)', lang: 'sql', code: `-- balance_item: one row per cash-flow slice, liabilities stored as negative amounts
WITH bucketed AS (
  SELECT as_of_date, currency, amount, is_behavioural,
         CASE WHEN reprice_date <  as_of_date + interval '1 year'  THEN 1
              WHEN reprice_date <  as_of_date + interval '3 years' THEN 2
              WHEN reprice_date <  as_of_date + interval '5 years' THEN 3 ELSE 4 END AS bucket
  FROM   balance_item WHERE as_of_date = :d AND model_version = :model_version
), gap AS (
  SELECT currency, bucket, sum(amount) AS gap,
         sum(amount) FILTER (WHERE is_behavioural) AS from_deposit_model
  FROM   bucketed GROUP BY currency, bucket
)
SELECT g.currency, b.label, g.gap, g.from_deposit_model,
       round(-g.gap * b.avg_duration * s.parallel_bp / 10000, 2) AS eve_change
FROM   gap g
JOIN   bucket_def b USING (bucket)
JOIN   rate_shock s ON s.currency = g.currency AND s.scenario = 'PARALLEL_UP' AND s.valid_from <= :d
  AND  (s.valid_to IS NULL OR s.valid_to > :d)
ORDER  BY g.currency, g.bucket;`, note: 'Shock sizes sit in a table with validity dates because regulators change them. The behavioural column shows how much of the answer is assumption. Do not offset gains in one currency against losses in another without a rule for it.' },
    { title: 'Intraday low point per account (Postgres)', lang: 'sql', code: `SELECT account_id, value_date,
       max(closing)                      AS closing_balance,
       min(running)                      AS lowest_balance,
       greatest(0, -min(running))        AS peak_credit_used,
       (array_agg(booked_at ORDER BY running, booked_at))[1] AS time_of_low
FROM  (
  SELECT m.account_id, m.value_date, m.booked_at,
         o.opening + sum(m.amount) OVER w AS running,
         o.opening + sum(m.amount) OVER (PARTITION BY m.account_id, m.value_date) AS closing
  FROM   settlement_movement m
  JOIN   opening_balance o USING (account_id, value_date)
  WINDOW w AS (PARTITION BY m.account_id, m.value_date ORDER BY m.booked_at, m.movement_id)
) x
GROUP  BY account_id, value_date
ORDER  BY peak_credit_used DESC;`, note: 'Order by the settlement time from the payment system, not by when your application stored the row.' }
  ]
});
