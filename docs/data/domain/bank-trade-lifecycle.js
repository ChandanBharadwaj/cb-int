IA.register({
  track: 'domain',
  slug: 'bank-trade-lifecycle',
  title: 'Securities trade lifecycle',
  tagline: 'Agreeing a trade takes milliseconds. Making it real takes a day or two and a dozen systems: <b>execution</b> creates a promise, <b>clearing</b> decides who owes what to whom, and <b>settlement</b> swaps the securities for the cash. Most of the engineering is making that chain run without a human touching it.',
  tldr: {
    problem: 'A trade that is executed but not yet settled is only an obligation. Wrong or missing data (an account, a settlement instruction, a quantity) turns it into a <b>fail</b>: the securities or the cash do not arrive, positions and cash forecasts are wrong, and penalties and funding costs follow.',
    model: 'One trade moves through states: <b>order → execution → capture → enrichment → confirmation / affirmation / allocation → clearing → settlement → custody</b>. Each state has an owner (front, middle, back office), a message standard (FIX before the trade, SWIFT/ISO after it) and a reconciliation that proves both sides agree.',
    hook: 'Remember two dates. <b>Trade date (T)</b>: price and risk are fixed, you own the economic exposure. <b>Settlement date (T+n)</b>: legal ownership and cash actually change hands. Everything between is post-trade processing.',
    facts: [
      { v: 'T+1', l: 'standard settlement cycle for US equities and corporate bonds since 28 May 2024 (Canada and Mexico: 27 May 2024)' },
      { v: 'T+2', l: 'standard cycle in the EU, UK and Switzerland; T+1 starts on 11 October 2027, by law in the EU and in step in the UK and Switzerland' },
      { v: 'DvP', l: 'delivery versus payment: securities move only if cash moves, and the reverse, which removes principal risk' }
    ]
  },
  intro: {
    what: 'A securities trade is an agreement to exchange a quantity of a security (a share, a bond, a fund unit) for cash at an agreed price. The lifecycle is everything from the investor’s decision to the moment the securities sit in the buyer’s custody account and the cash sits in the seller’s. The buy-side view of the first half is in <a href="am-order-lifecycle.html">Investment order lifecycle</a>.',
    analogy: { icon: '🏠', title: 'Buying a house', text: 'You shake hands on a price (execution). Lawyers check that both sides wrote down the same deal (confirmation). A notary holds the money and the deed (clearing and settlement) and releases both at the same moment (delivery versus payment). The land registry records the new owner (custody). The handshake was the quick part.' },
    steps: [
      { t: 'Order', d: 'An investor or portfolio manager decides to buy 1,000 shares. The order goes to a broker, usually as a FIX <code>NewOrderSingle</code>, after pre-trade checks (limits, restrictions, cash or holdings).' },
      { t: 'Execution', d: 'The broker fills the order on a venue (exchange, multilateral trading facility, or against its own book), possibly in several partial fills. Each fill comes back as a FIX <code>ExecutionReport</code>.' },
      { t: 'Capture and enrichment', d: 'The trade is booked in the trading system and enriched with what settlement needs: accounts, fees, taxes, settlement date and the <b>standing settlement instructions</b> (SSI: which custodian and account at which depository).' },
      { t: 'Confirmation, allocation, affirmation', d: 'Both sides compare trade details. An asset manager splits a block trade across its funds (allocation). The client or its custodian agrees the details (affirmation). Mismatches are fixed here, on trade date.' },
      { t: 'Clearing', d: 'For exchange trades a <b>central counterparty</b> (CCP) steps between buyer and seller (novation), nets each member’s buys and sells per security into one obligation, and collects margin.' },
      { t: 'Settlement and custody', d: 'On settlement date the <b>central securities depository</b> (CSD) moves securities between accounts against cash (DvP). The custodian then safekeeps the position, collects dividends and processes corporate actions.' }
    ],
    widget: 'bank-trade-lifecycle-intro',
    terms: [
      ['FIX', 'Financial Information eXchange: the tag=value protocol for orders and executions between buy side, brokers and venues.'],
      ['SSI', 'Standing settlement instructions: the custodian, account and place of settlement a party uses for a market and asset class.'],
      ['CCP', 'Central counterparty: becomes buyer to every seller and seller to every buyer, guaranteeing the trade.'],
      ['CSD', 'Central securities depository: holds securities in book-entry form and settles transfers. DTC (US), Euroclear, Clearstream, SIX SIS.'],
      ['novation', 'Replacing one contract between A and B by two contracts: A with the CCP and the CCP with B.'],
      ['custodian', 'A bank that holds securities for clients, settles their trades and services the holdings.'],
      ['settlement fail', 'A trade that does not settle on its intended settlement date.'],
      ['STP', 'Straight-through processing: the trade flows from execution to settlement with no manual touch. STP rate = share of trades that do.']
    ]
  },
  visual: {
    title: 'One trade, eight stages, three ways to break it',
    caption: 'Step a buy of 1,000 shares through its lifecycle on a T+1 market. Each card shows who owns the stage and what happens. Then choose a failure and step again: the trade stops at the stage where the bad data is finally needed. Press “Repair” to see what operations must do and what it costs. The earlier a problem is caught, the cheaper it is.'
  },
  gotchas: [
    { trap: 'Treating “executed” as “done”', why: 'After execution you hold market risk and a contractual obligation, not the securities. Until settlement the counterparty (or the CCP) can still fail to deliver, and you cannot deliver those shares onward.', fix: 'Keep two views: <b>traded position</b> (trade date, for risk and P&L) and <b>settled position</b> (settlement date, for what is actually in custody and can be delivered or lent).' },
    { trap: 'Hard-coding the settlement cycle', why: 'Cycles differ by market and instrument and change over time: US equities moved from T+2 to T+1 in May 2024; the EU, UK and Switzerland follow on 11 October 2027. Government bonds, funds and FX each have their own conventions.', fix: 'Settlement cycle and holiday calendars are reference data per market and instrument, with effective dates. Compute settlement date from them, never from a constant.' },
    { trap: 'Cross-border trades with mismatched cycles', why: 'A European fund selling US shares gets USD on T+1, but the FX trade to bring the money home traditionally settles T+2, and its own fund units may settle on yet another day. The gap must be funded.', fix: 'Model cash by currency and value date. Book the FX on trade date with matching settlement, and watch cut-offs (for example the CLS deadline for FX settlement).' },
    { trap: 'Stale or missing SSIs', why: 'A trade without a correct settlement instruction cannot be instructed. If the counterparty changed custodian and the SSI database was not updated, the instruction goes to the wrong place and stays unmatched.', fix: 'One golden source of SSIs with an owner, automatic enrichment, an exception queue for trades with no SSI, and alerts well before the affirmation and instruction deadlines. Changes to SSIs need four-eyes control because they are a fraud target.' },
    { trap: 'Partial fills booked as separate trades (or one fill booked twice)', why: 'An order for 1,000 can produce fills of 300, 500 and 200. Each execution report has its own <code>ExecID</code>; replays after a reconnect resend old reports.', fix: 'Deduplicate on <code>ExecID</code> per session and <b>trade date</b> (FIX only promises that an id is unique for one trading day or the life of a multi-day order), track cumulative and leaves quantity, and decide deliberately whether to settle per fill or as one average-price trade.' },
    { trap: 'Ignoring corporate actions between trade and settlement', why: 'If a dividend’s record date falls between trade date and a late settlement, the wrong party receives the dividend and a <b>market claim</b> must be raised to move it.', fix: 'Entitlement follows the trade date relative to the ex-date, not who held the shares at the depository. Systems need ex-date, record date and pay date, and a claims process. See <a href="am-reference-data.html">Reference data & corporate actions</a>.' },
    { trap: 'Reconciling only at the end', why: 'A break found on settlement date has no time left to be fixed. Under T+1 there is one night between trade and settlement.', fix: 'Match as early as possible: executions against the broker intraday, allocations and confirmations on trade date, instructions against the CSD’s matching status before the settlement day starts.' }
  ],
  scenarios: [
    { title: 'Affirmation rate drops after the move to T+1', symptom: 'After the US market moved to T+1, a non-US asset manager’s trades increasingly miss the 9:00 PM Eastern Time affirmation cut-off on trade date. More trades settle late and custody fees for manual repairs rise.', cause: 'Allocations were produced by an overnight batch in the manager’s local time zone, which now finishes after the US deadline. Under T+2 there was a spare day.', fix: 'Allocate intraday, as soon as the block is filled. Use central matching so that agreed allocations automatically produce affirmed confirmations and settlement instructions. Monitor “allocated within N minutes of last fill” and affirmation rate by broker and custodian.' },
    { title: 'A sale fails because the shares were on loan', symptom: 'A sale of 50,000 shares is matched at the depository but does not settle. The settlement system reports “lack of securities”.', cause: 'The fund’s shares had been lent out under a <a href="bank-treasury-repo.html">securities-lending</a> programme. The recall was issued late, so the shares were not back in the custody account on settlement date. The traded position said “long 50,000”; the settled, available position said zero.', fix: 'Check <b>available settled position</b> (settled, minus on loan, minus pledged, plus pending receipts that will settle in time) when the order is created, and trigger loan recalls at trade time. In CSDs covered by the EU’s CSDR the failing party pays a daily cash penalty; a partial settlement of what is available reduces it.', fixCode: `SELECT p.account_id, p.isin,
       p.settled_qty
       - coalesce(l.on_loan_qty, 0)
       - coalesce(c.pledged_qty, 0)                       AS deliverable_today,
       p.traded_qty                                        AS traded_position
FROM   position p
LEFT   JOIN loan_balance l USING (account_id, isin)
LEFT   JOIN collateral_pledge c USING (account_id, isin)
WHERE  p.isin = $1 AND p.account_id = $2;`, lang: 'sql' },
    { title: 'Duplicate executions after a FIX reconnect', symptom: 'After a network glitch the position in one stock is double what the trader expects. The broker’s end-of-day file shows half as many executions as the internal system.', cause: 'On reconnect the FIX session resent execution reports from an earlier sequence number (flagged <code>PossDupFlag=Y</code>). The consumer booked them again because it keyed on its own receive id instead of the broker’s <code>ExecID</code>.', fix: 'Idempotent booking on (session, trade date, <code>ExecID</code>), honour sequence numbers and the possible-duplicate flag, and reconcile executions against the broker intraday, not only at end of day.', fixCode: `CREATE UNIQUE INDEX execution_dedup ON execution (fix_session, trade_date, exec_id);
-- trade_date: from the message (TradeDate or TransactTime), never the date of receipt

INSERT INTO execution (fix_session, trade_date, exec_id, cl_ord_id, isin, side, last_qty, last_px, transact_time)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
ON CONFLICT (fix_session, trade_date, exec_id) DO NOTHING;`, lang: 'sql' },
    { title: 'Custody and books disagree after a stock split', symptom: 'The position reconciliation shows the custodian holding 4,000 shares where the internal book says 1,000. The value is the same.', cause: 'A 4-for-1 split was processed by the custodian on the effective date. The internal corporate-action event was missed, so quantities and prices were not adjusted, and open orders still referenced pre-split quantities.', fix: 'Process the event internally (quantity × 4, cost per share ÷ 4), adjust or cancel open orders, and add a control: every corporate-action notice from the custodian must match an internal event before its effective date.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Settlement date = trade date plus n <b>business</b> days, skipping weekends and market holidays. US markets are closed on Friday 3 July 2026 (Independence Day observed). What is printed?', code: `import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;

public class Main {
    static LocalDate settle(LocalDate trade, int n, Set<LocalDate> holidays) {
        LocalDate d = trade;
        while (n > 0) {
            d = d.plusDays(1);
            boolean weekend = d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
            if (!weekend && !holidays.contains(d)) n--;
        }
        return d;
    }
    public static void main(String[] a) {
        Set<LocalDate> us = Set.of(LocalDate.of(2026, 7, 3));
        LocalDate thu = LocalDate.of(2026, 7, 2);
        System.out.println(settle(thu, 1, us));            // US share, T+1
        System.out.println(settle(thu, 2, Set.of()));      // European share, T+2
        System.out.println(settle(thu.plusDays(4), 1, us));
    }
}`, options: ['2026-07-03\n2026-07-04\n2026-07-07', '2026-07-06\n2026-07-06\n2026-07-07', '2026-07-03\n2026-07-06\n2026-07-07', '2026-07-06\n2026-07-04\n2026-07-06'], answer: 1, run: true, expect: '2026-07-06\n2026-07-06\n2026-07-07', explain: 'Thursday + 1 business day would be Friday, but the US market is closed, so T+1 lands on <b>Monday 6 July</b>. The European T+2 trade counts Friday and Monday and also settles on <b>6 July</b>. The third line is a Monday trade settling Tuesday. Calendars are per market, which is why settlement date is computed, not assumed.' },
    { kind: 'predict', q: 'A clearing member does four trades in one share on one day. The CCP nets them into a single settlement obligation. What is it?', code: `import java.math.BigDecimal;
import java.util.List;

public class Main {
    record Trade(String side, long qty, String price) {}

    public static void main(String[] a) {
        List<Trade> trades = List.of(
            new Trade("BUY", 500, "10.00"), new Trade("SELL", 300, "10.20"),
            new Trade("BUY", 200, "9.90"),  new Trade("SELL", 100, "10.10"));
        long netQty = 0;
        BigDecimal netCash = BigDecimal.ZERO;                 // + = member receives cash
        for (Trade t : trades) {
            BigDecimal value = new BigDecimal(t.price()).multiply(BigDecimal.valueOf(t.qty()));
            if (t.side().equals("BUY")) { netQty += t.qty(); netCash = netCash.subtract(value); }
            else                        { netQty -= t.qty(); netCash = netCash.add(value); }
        }
        System.out.println(trades.size() + " trades -> 1 obligation: "
            + (netQty >= 0 ? "RECEIVE " : "DELIVER ") + Math.abs(netQty) + " shares, "
            + (netCash.signum() >= 0 ? "RECEIVE " : "PAY ") + netCash.abs());
    }
}`, options: ['4 trades -> 1 obligation: RECEIVE 300 shares, PAY 2910.00', '4 trades -> 1 obligation: RECEIVE 300 shares, PAY 3000.00', '4 trades -> 1 obligation: DELIVER 300 shares, RECEIVE 2910.00', '4 trades -> 1 obligation: RECEIVE 1100 shares, PAY 11050.00'], answer: 0, run: true, expect: '4 trades -> 1 obligation: RECEIVE 300 shares, PAY 2910.00', explain: 'Bought 700, sold 400: net <b>+300</b> shares. Paid 5,000 + 1,980 = 6,980, received 3,060 + 1,010 = 4,070: net pay <b>2,910.00</b>. Four gross settlements (1,100 shares, 11,050 of cash) become one. Netting is the main reason CCPs cut settlement volume and risk.' },
    { kind: 'predict', q: 'An order for 1,000 shares is filled in three parts. The system keeps cumulative quantity, leaves quantity and average price as FIX execution reports do. A replayed report arrives at the end. What is printed?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

public class Main {
    record Exec(String execId, long lastQty, String lastPx) {}

    public static void main(String[] a) {
        long orderQty = 1000, cumQty = 0;
        BigDecimal notional = BigDecimal.ZERO;
        Set<String> seen = new HashSet<>();
        List<Exec> reports = List.of(new Exec("E1", 300, "10.00"), new Exec("E2", 500, "10.10"),
                                     new Exec("E3", 200, "10.05"), new Exec("E2", 500, "10.10"));
        for (Exec e : reports) {
            if (!seen.add(e.execId())) continue;              // duplicate ExecID: ignore
            cumQty += e.lastQty();
            notional = notional.add(new BigDecimal(e.lastPx()).multiply(BigDecimal.valueOf(e.lastQty())));
        }
        BigDecimal avgPx = notional.divide(BigDecimal.valueOf(cumQty), 4, RoundingMode.HALF_UP);
        System.out.println("cum=" + cumQty + " leaves=" + (orderQty - cumQty) + " avgPx=" + avgPx
            + " status=" + (cumQty == orderQty ? "FILLED" : "PARTIALLY_FILLED"));
    }
}`, options: ['cum=1500 leaves=-500 avgPx=10.0733 status=PARTIALLY_FILLED', 'cum=1000 leaves=0 avgPx=10.0500 status=FILLED', 'cum=1000 leaves=0 avgPx=10.0600 status=FILLED', 'cum=800 leaves=200 avgPx=10.0625 status=PARTIALLY_FILLED'], answer: 2, run: true, expect: 'cum=1000 leaves=0 avgPx=10.0600 status=FILLED', explain: 'The replayed E2 is dropped. Notional = 3,000 + 5,050 + 2,010 = 10,060 over 1,000 shares: average price <b>10.06</b>, a quantity-weighted average, not the simple mean of three prices (10.05). Without the <code>ExecID</code> check the position would be 1,500.' },
    { kind: 'concept', q: 'What does “novation” by a central counterparty achieve?', options: ['It executes the order on the exchange', 'It replaces the buyer-seller contract by two contracts with the CCP, so each side’s counterparty risk is on the CCP', 'It moves the shares to the buyer', 'It confirms the trade to the client'], answer: 1, explain: 'After novation neither party depends on the other’s solvency. The CCP protects itself with margin and a default fund, and can net each member’s obligations.' },
    { kind: 'concept', q: 'A buyer’s instruction says “settle at custodian X, account 123”; the seller’s instruction names custodian Y as the buyer’s agent. What happens at the depository?', options: ['It settles anyway', 'The instructions stay unmatched; nothing settles until one side amends', 'The CCP corrects it', 'The trade is cancelled automatically'], answer: 1, explain: 'A CSD settles only <b>matched</b> instructions: both sides must agree on security, quantity, amount, dates and parties. Wrong SSIs are a leading cause of unmatched instructions and fails.' },
    { kind: 'concept', q: 'Under the EU’s CSDR settlement discipline, a delivery of liquid shares worth 500,000 EUR fails for 3 business days. Assume the penalty rate for that asset type is 1 basis point per day. Penalty?', options: ['15.00 EUR', '150.00 EUR', '1,500.00 EUR', '5,000.00 EUR'], answer: 1, explain: '500,000 × 0.0001 × 3 = <b>150 EUR</b>, charged to the failing party and passed to the party that suffered the fail. Cash penalties have applied since February 2022. Rates differ by asset type (far lower for government bonds) and ESMA has proposed raising some of them, so check the current table before quoting one.' },
    { kind: 'concept', q: 'Trade date Monday, settlement Tuesday (T+1). On Monday evening, what do the books show for the buyer?', options: ['Nothing until Tuesday', 'A long traded position and market P&L from Monday; a payable for the cash and a receivable for the securities until Tuesday', 'Cash already debited and shares in custody', 'Only an off-balance-sheet memo'], answer: 1, explain: 'Economic exposure starts on trade date, so position and P&L do too. Cash and custody holdings change on settlement date. In between, trade-date accounting shows a settlement payable and receivable.' },
    { kind: 'concept', q: 'Which message is used after the trade to instruct a custodian to receive securities against payment?', options: ['FIX NewOrderSingle', 'SWIFT MT541 (ISO 20022: sese.023)', 'pacs.008', 'FIX ExecutionReport'], answer: 1, explain: 'FIX covers orders and executions. Settlement instructions go to custodians and CSDs as SWIFT ISO 15022 messages (MT540 to MT543; MT541 is receive against payment, MT543 deliver against payment) or their ISO 20022 equivalents. Confirmations of settlement come back as MT544 to MT547.' }
  ],
  interview: [
    { q: 'Walk me through the lifecycle of an equity trade.', a: '<p><b>Order</b>: created in an order management system, pre-trade checks, sent to a broker by FIX. <b>Execution</b>: filled on a venue, execution reports come back. <b>Capture</b>: booked as a trade with price, quantity, counterparty. <b>Enrichment</b>: accounts, fees, settlement date, SSIs. <b>Confirmation / allocation / affirmation</b>: both sides agree details on trade date. <b>Clearing</b>: CCP novates and nets; margin is called. <b>Settlement</b>: on T+1 or T+2 the CSD moves securities against cash, DvP. <b>Custody</b>: safekeeping, income, corporate actions. Reconciliations of trades, positions and cash run throughout.</p>', fu: 'Which of these stages did your system own, and what were its inputs and outputs?', lvl: 'core' },
    { q: 'What is the difference between clearing and settlement?', a: '<p><b>Clearing</b> is everything between execution and settlement that establishes the final obligations: matching, novation to a CCP, netting, margining. <b>Settlement</b> is the actual, final transfer of securities and cash that discharges those obligations, in the books of a CSD and a payment system. Clearing answers “who owes what to whom”; settlement answers “has it been delivered and paid”.</p>', lvl: 'core' },
    { q: 'What is DvP and what risk does it remove?', a: '<p>Delivery versus payment links the two legs so that securities are delivered only if payment is made and the reverse. It removes <b>principal risk</b>: delivering the shares and never getting the cash. It does not remove <b>replacement cost risk</b>: if the counterparty fails before settlement you must redo the trade at today’s price. That remaining risk is what CCP margin covers.</p>', lvl: 'core' },
    { q: 'What changed with T+1 and why does it matter for systems?', a: '<p>US equities, corporate bonds and similar securities have settled one business day after trade date since 28 May 2024 (Canada and Mexico a day earlier). The EU, UK and Switzerland still settle T+2 and move to T+1 on <b>11 October 2027</b>. In the EU the date is law (Regulation (EU) 2025/2075), and new settlement-discipline rules apply largely from December 2026. In the UK legislation was published in draft; in Switzerland the market moves on the same day without a change of law. A shorter cycle lowers counterparty risk and margin but removes the slack: allocations and affirmations must be done on trade date (in the US by 9:00 PM Eastern), securities-lending recalls and FX funding must be same-day, and overnight batch chains no longer fit. Systems move from batch to event-driven processing with real-time exception queues.</p>', lvl: 'core' },
    { q: 'What does a FIX order flow look like?', a: '<p>The buy side sends <code>NewOrderSingle</code> (MsgType <code>35=D</code>) with <code>ClOrdID</code> (11), symbol or security id, side (54), quantity (38), order type (40) and price (44). The broker answers with <code>ExecutionReport</code>s (<code>35=8</code>): first “new”, then one per fill with <code>ExecID</code> (17), <code>LastQty</code> (32), <code>LastPx</code> (31), <code>CumQty</code> (14), <code>LeavesQty</code> (151), <code>AvgPx</code> (6) and order status (39: partially filled, filled, cancelled, rejected). Changes use cancel/replace requests. FIX has a session layer with sequence numbers, heartbeats and resend requests, so consumers must be idempotent.</p>', lvl: 'core' },
    { q: 'What are SSIs and why do they matter so much?', a: '<p>Standing settlement instructions say where a party settles for a given market, currency and asset class: custodian or agent, account, place of settlement (the CSD). Trade enrichment looks them up so settlement instructions can be generated without a human. Wrong, missing or outdated SSIs cause unmatched instructions and fails. Because changing an SSI redirects assets, changes need verification and four-eyes approval.</p>', lvl: 'core' },
    { q: 'Why do settlements fail and what happens then?', a: '<ul><li>Seller lacks the securities (on loan, an earlier purchase failed, sold short without a borrow).</li><li>Buyer lacks cash or credit.</li><li>Instructions do not match (wrong SSI, quantity, amount, date) or were sent late.</li><li>One side put the instruction on hold.</li></ul><p>A failed trade stays open and is retried each day. Consequences: funding and opportunity cost, chains of fails, cash penalties under the EU’s CSDR (since February 2022), capital charges on long-outstanding fails, and in the last resort a buy-in. Tools: partial settlement, automatic securities borrowing, pre-matching and fail prediction. A prediction model ranks open instructions by the chance of failing so that people start with the riskiest; it does not change instructions by itself. More in <a href="bank-tech-landscape.html">bank technology now</a>.</p>', lvl: 'core' },
    { q: 'How would you model a trade and its state in a database?', a: '<p>Separate <b>order</b>, <b>execution</b> (one per fill, unique on session, trade date and the broker’s <code>ExecID</code>), <b>trade</b> or allocation (the unit that settles, per account), and <b>settlement instruction</b> (what was sent to the custodian, with its matching and settlement status). Keep state transitions as append-only events with timestamps and source, and derive positions twice: by trade date and by settlement date. Reference data (instrument, account, SSI, calendar) is versioned so a trade can be re-explained as of its date.</p>', fu: 'How do you handle a trade amendment after it was confirmed? (Cancel and rebook with a link, never an in-place update.)', lvl: 'deep' },
    { q: 'Which reconciliations does a securities operation run?', a: '<p><b>Trade reconciliation</b>: our executions vs the broker’s or venue’s. <b>Position reconciliation</b>: our settled holdings per account and ISIN vs the custodian’s statement (MT535). <b>Cash reconciliation</b>: our cash ledger vs the custodian or correspondent statement (MT940/950, camt.053). <b>Transaction or pending-trade reconciliation</b>: open instructions vs the custodian’s status (MT548, MT537). Breaks are classified (timing, quantity, missing, duplicate), aged and assigned. The same trades must also match what was sent to regulators: see <a href="bank-regulatory-reporting.html">Regulatory reporting</a>.</p>', lvl: 'core' },
    { q: 'What is the STP rate and how do you improve it?', a: '<p>Straight-through-processing rate = trades that pass from execution to settlement with no manual intervention ÷ all trades. Each manual repair costs time and adds operational risk. Improve it by measuring where trades drop out (missing SSI, unknown instrument, price tolerance breach, unmatched confirmation), fixing reference data at the source, validating at capture rather than at settlement, automating common repairs with rules, and giving operations a prioritised exception queue ordered by deadline.</p>', lvl: 'core' },
    { q: 'How does a CCP manage the risk it takes on?', a: '<p>A “default waterfall”. Members post <b>initial margin</b> sized to cover likely losses over the time needed to close out a defaulter’s positions, and pay <b>variation margin</b> daily or intraday as prices move. If a member defaults, the CCP uses that member’s margin, then its default-fund contribution, then a slice of the CCP’s own capital, then the other members’ default-fund contributions. Netting reduces the exposures in the first place.</p>', lvl: 'deep' },
    { q: 'Trade date vs settlement date accounting?', a: '<p>With <b>trade date accounting</b> the position and its P&L are recognised on T, with a payable or receivable for the unsettled cash and securities. With <b>settlement date accounting</b> the asset is recognised when it settles, but value changes between T and settlement are still recorded. Risk, P&L and the investment book always work on trade date; cash management, custody and what can be delivered work on settlement date. Systems need both.</p>', lvl: 'deep' },
    { q: 'Where do the rules on this page come from?', a: 'Date-sensitive points were checked by web search in December 2026. I read search extracts, not the full documents, so open the source before relying on a detail. <ul><li><a href="https://eur-lex.europa.eu/eli/reg/2025/2075/oj" target="_blank" rel="noopener">Regulation (EU) 2025/2075</a>: T+1 in the EU from 11 October 2027</li><li><a href="https://www.gov.uk/government/publications/accelerated-settlement-t1" target="_blank" rel="noopener">UK government on accelerated settlement</a> and <a href="https://www.six-group.com/dam/download/securities-services/custody-and-settlement/t-1/six-t-plus-one-faq-dec-2026.pdf" target="_blank" rel="noopener">SIX questions and answers on T+1</a> (December 2026). I could not confirm that the UK legislation is final</li><li><a href="https://eur-lex.europa.eu/eli/reg_del/2026/1536/oj/eng" target="_blank" rel="noopener">Delegated Regulation (EU) 2026/1536</a>: changed settlement-discipline rules, largely from 7 December 2026</li><li><a href="https://www.esma.europa.eu/sites/default/files/2024-11/ESMA74-2119945925-2059_Final_Report_on_Technical_Advice_on_CSDR_Penalty_Mechanism.pdf" target="_blank" rel="noopener">ESMA advice on CSDR penalties</a> (November 2024). I found no new rates in force</li><li><a href="https://fiximate.fixtrading.org/legacy/en/FIX.4.4/tag17.html" target="_blank" rel="noopener">FIX 4.4 on ExecID</a>: unique within one trading day or the life of a multi-day order</li></ul> The lifecycle, the roles and the US dates of May 2024 are standard industry knowledge. Trades, prices and times in the examples are invented.', lvl: 'core' }
  ],
  code: [
    { title: 'Trade state machine (Java)', lang: 'java', code: `import java.math.BigDecimal;
import java.time.LocalDate;

enum Side { BUY, SELL }

sealed interface TradeState {
    record Captured() implements TradeState {}
    record Enriched(String ssiId, LocalDate settlementDate) implements TradeState {}
    record Affirmed() implements TradeState {}
    record Instructed(String instructionRef) implements TradeState {}
    record Matched() implements TradeState {}
    record Settled(LocalDate actualSettlementDate) implements TradeState {}
    record Failing(String reason, int businessDaysLate) implements TradeState {}
    record InRepair(String missing) implements TradeState {}       // exception queue
    record Cancelled(String replacedByTradeId) implements TradeState {}
}

record Trade(String tradeId, String execId, String isin, Side side, long quantity,
             BigDecimal price, String currency, String accountId,
             LocalDate tradeDate, TradeState state) {

    BigDecimal grossAmount() { return price.multiply(BigDecimal.valueOf(quantity)); }

    Trade enrich(java.util.Optional<String> ssi, LocalDate settlementDate) {
        if (!(state instanceof TradeState.Captured))
            throw new IllegalStateException("cannot enrich from " + state);
        TradeState next = ssi.<TradeState>map(id -> new TradeState.Enriched(id, settlementDate))
                             .orElseGet(() -> new TradeState.InRepair("SSI"));
        return with(next);
    }

    Trade onSettlementStatus(String csdStatus, String reason, LocalDate today, int daysLate) {
        return switch (state) {
            case TradeState.Instructed i when csdStatus.equals("MATCHED") -> with(new TradeState.Matched());
            case TradeState.Matched m    when csdStatus.equals("SETTLED") -> with(new TradeState.Settled(today));
            case TradeState.Matched m    when csdStatus.equals("FAILING") -> with(new TradeState.Failing(reason, daysLate));
            case TradeState.Failing f    when csdStatus.equals("SETTLED") -> with(new TradeState.Settled(today));
            default -> this;      // repeated or out-of-order status: ignore, keep the event for audit
        };
    }
    private Trade with(TradeState s) {
        return new Trade(tradeId, execId, isin, side, quantity, price, currency, accountId, tradeDate, s);
    }
}`, note: 'Amendments are modelled as <code>Cancelled</code> plus a new trade linked to the old one, so every confirmation and instruction already sent can be explained.' },
    { title: 'Positions by trade date and settlement date (SQL)', lang: 'sql', code: `CREATE TABLE trade (
  trade_id        text PRIMARY KEY,
  exec_id         text        NOT NULL,
  fix_session     text        NOT NULL,
  account_id      text        NOT NULL,
  isin            char(12)    NOT NULL,
  side            text        NOT NULL CHECK (side IN ('BUY','SELL')),
  quantity        numeric(20,4) NOT NULL CHECK (quantity > 0),
  price           numeric(20,8) NOT NULL,
  currency        char(3)     NOT NULL,
  trade_date      date        NOT NULL,
  intended_settlement_date date NOT NULL,
  actual_settlement_date   date,                      -- null until settled
  status          text        NOT NULL,
  UNIQUE (fix_session, trade_date, exec_id)           -- ExecID may repeat on another day
);

-- Traded vs settled position as of a date: the difference is "pending settlement"
SELECT account_id, isin,
       sum(CASE side WHEN 'BUY' THEN quantity ELSE -quantity END)
         FILTER (WHERE trade_date <= :as_of)                         AS traded_qty,
       coalesce(sum(CASE side WHEN 'BUY' THEN quantity ELSE -quantity END)
         FILTER (WHERE actual_settlement_date <= :as_of), 0)         AS settled_qty
FROM   trade
WHERE  status <> 'CANCELLED'
GROUP  BY account_id, isin;

-- Fails: past intended settlement date and still open, oldest first
SELECT trade_id, isin, side, quantity, intended_settlement_date,
       current_date - intended_settlement_date AS calendar_days_late
FROM   trade
WHERE  actual_settlement_date IS NULL AND status <> 'CANCELLED'
AND    intended_settlement_date < current_date
ORDER  BY intended_settlement_date;` },
    { title: 'Position reconciliation vs custodian (SQL)', lang: 'sql', code: `-- custodian_holding: loaded from the custodian's statement of holdings (MT535 / semt.002)
WITH ours AS (
  SELECT account_id, isin,
         sum(CASE side WHEN 'BUY' THEN quantity ELSE -quantity END) AS qty
  FROM   trade
  WHERE  actual_settlement_date <= :stmt_date AND status <> 'CANCELLED'
  GROUP  BY account_id, isin
), theirs AS (
  SELECT account_id, isin, qty FROM custodian_holding WHERE stmt_date = :stmt_date
)
SELECT coalesce(o.account_id, c.account_id) AS account_id,
       coalesce(o.isin, c.isin)             AS isin,
       coalesce(o.qty, 0)                   AS our_qty,
       coalesce(c.qty, 0)                   AS custodian_qty,
       coalesce(c.qty, 0) - coalesce(o.qty, 0) AS break_qty
FROM   ours o
FULL   JOIN theirs c
       ON c.account_id = o.account_id AND c.isin = o.isin
WHERE  coalesce(o.qty, 0) <> coalesce(c.qty, 0)
ORDER  BY abs(coalesce(c.qty, 0) - coalesce(o.qty, 0)) DESC;`, note: 'Compare <b>settled</b> positions with the custodian. Comparing traded positions produces a break for every unsettled trade.' }
  ]
});
