IA.register({
  track: 'domain',
  slug: 'am-order-lifecycle',
  title: 'Investment order lifecycle',
  tagline: 'A portfolio manager’s decision becomes an <b>order</b>, passes <b>pre-trade compliance</b>, is merged with other funds’ orders into a <b>block</b>, executed by brokers in <b>partial fills</b>, <b>allocated</b> back to the funds fairly, then confirmed, settled and reflected in two books: the <b>IBOR</b> for the PM and the <b>ABOR</b> for the NAV.',
  tldr: {
    problem: 'One decision (“buy 1% of ACME in all growth funds”) fans out into many funds, many brokers, many fills and two accounting views. Mistakes cost real money: a guideline breach, an unfair allocation, an unconfirmed trade that fails to settle, or a PM trading on a position that is wrong.',
    model: 'A chain of state machines: <b>order</b> (per fund) → <b>block</b> (per security and side, on the trading desk) → <b>placement</b> (per broker) → <b>fills</b> → <b>allocations</b> (back to funds at the average price) → <b>confirmation/affirmation</b> → <b>settlement</b> at the custodian → <b>positions</b>. Compliance checks sit before the trade (blocking) and after it (monitoring).',
    hook: 'Three rules to remember: check <b>before</b> you trade, allocate <b>fairly at the average price</b>, and reconcile <b>IBOR to ABOR to custodian</b> every day.',
    facts: [
      { v: 'T+1', l: 'US equities, corporate bonds and funds settle one business day after trade date since 28 May 2024' },
      { v: '35=D / 35=8', l: 'FIX message types: NewOrderSingle sends an order; ExecutionReport returns every acknowledgement and fill' },
      { v: '9 pm ET', l: 'the DTC cutoff on trade date by which US institutional trades should be affirmed to settle smoothly on T+1' }
    ]
  },
  intro: {
    what: 'When a fund manager wants to buy or sell, the instruction travels through several systems before the fund actually owns the security. The <b>order management system (OMS)</b> records the order and checks it against the fund’s rules. The <b>trading desk</b> works the order in the market through an <b>execution management system (EMS)</b> and brokers. Afterwards the middle office makes sure the broker, the custodian and the fund’s accounting all agree on what happened. This page is the buy-side view; the broker and market-infrastructure view is in <a href="bank-trade-lifecycle.html">securities trade lifecycle</a>.',
    analogy: { icon: '🛒', title: 'One shopping trip for three households', text: 'Three neighbours each want apples. One person takes all three lists (the block), checks nobody is ordering something they are allergic to (compliance), buys what the shops have at slightly different prices (partial fills), then splits the apples in proportion to each list and charges everyone the same average price (allocation). Nobody gets the cheap apples just because they are a friend.' },
    steps: [
      { t: 'Decision', d: 'The PM changes a target weight, <a href="am-portfolio-construction.html">rebalances</a> to a model, or must invest or raise cash because of subscriptions and redemptions. The OMS turns target weights into share quantities per fund using current positions and prices.' },
      { t: 'Pre-trade compliance', d: 'Each order is tested against the fund’s investment guidelines: issuer concentration, restricted securities, allowed asset types. <b>Hard</b> rules block the order. <b>Soft</b> rules warn and need an override with a reason.' },
      { t: 'Block and execute', d: 'The trader merges orders for the same security and side into one <b>block</b>, chooses brokers and algorithms, and sends it out. Fills come back in pieces through the day at different prices.' },
      { t: 'Allocate', d: 'Filled shares are split across the participating funds, normally <b>pro-rata</b> to their order size, all at the same <b>average price</b>. The allocation is sent to the broker.', code: 'fund_alloc = floor(filled × fund_order / block_order, lot)\naverage_price = Σ(fill_qty × fill_px) / Σ fill_qty' },
      { t: 'Confirm, affirm, settle', d: 'Broker and manager match trade details electronically (DTCC’s CTM in the US), the trade is <b>affirmed</b>, and the custodian receives settlement instructions. On T+1 securities and cash swap at the depository.' },
      { t: 'Update the books', d: 'The <b>IBOR</b> shows the new position to the PM immediately. The <b>ABOR</b> (fund accounting) books the trade for the official NAV. Both are reconciled to each other and to the custodian.' }
    ],
    widget: 'am-order-lifecycle-intro',
    terms: [
      ['OMS', 'Order management system: portfolio modelling, order creation, compliance, allocation and the order audit trail.'],
      ['EMS', 'Execution management system: the trader’s market-facing tool for routing to brokers, algorithms and venues. Often integrated with the OMS (an “OEMS”).'],
      ['Block order', 'Several funds’ orders in the same security and direction, traded as one to get one price and avoid competing with each other.'],
      ['Fill / execution', 'A report that some or all of an order traded: quantity and price. One order usually produces many fills.'],
      ['Allocation', 'Splitting a block’s fills across the funds that took part.'],
      ['Best execution', 'The duty to get the most favourable terms reasonably available for the client: price, cost, speed, likelihood of execution and settlement.'],
      ['IBOR', 'Investment book of record: real-time positions and cash for decision-making. Includes today’s trades and expected flows.'],
      ['ABOR', 'Accounting book of record: the official fund accounting ledger from which the NAV is struck.']
    ]
  },
  visual: {
    title: 'One block order, three funds, fills arriving',
    caption: 'Press “Next step” to walk an order from the PM’s decision to a settled position. When fills arrive, the table recomputes the average price and the pro-rata allocation (rounded down to 100-share lots, leftovers to the largest order). Watch how a partly filled block leaves every fund equally short, and how the IBOR position changes on trade date while the custodian position changes only on settlement date.'
  },
  gotchas: [
    { trap: 'Checking compliance only on the single order', why: 'A 5% issuer limit is about the fund’s <b>resulting</b> exposure: existing holdings + open orders not yet executed + this order, across all securities of the same issuer (ordinary shares, ADRs, bonds, sometimes derivatives), measured against <b>current</b> net assets.', fix: 'Evaluate rules on the pro-forma portfolio, aggregate by issuer using reference data (see <a href="am-reference-data.html">issuer hierarchies</a>), and include working orders.' },
    { trap: 'Mixing up the diversification tests', why: 'Several different limits sound alike. A US <b>diversified</b> fund under the 1940 Act: for 75% of total assets, no more than 5% in one issuer and no more than 10% of an issuer’s voting securities. The US <b>tax</b> test for a regulated investment company at quarter end: no more than 25% in one issuer, and for half the assets no more than 5% each. <b>UCITS</b>: the 5/10/40 rule. The fund’s own prospectus may be stricter.', fix: 'Code each rule separately with its own legal source, measurement basis (total vs net assets, at purchase vs at all times) and severity. Never one generic “5% rule”.' },
    { trap: 'Allocating fills as they arrive, first fund first', why: 'If the early cheap fills go to fund A and the late expensive fills to fund B, clients are treated unequally. Regulators treat favouring one account (“cherry-picking”) as a serious breach of fiduciary duty.', fix: 'Allocate pro-rata at the block’s average price, with a written, pre-defined rule for rounding and leftovers. Record the intended allocation <b>before</b> execution.' },
    { trap: 'Treating FIX ExecutionReports as “one message per order”', why: 'One order yields an acknowledgement (<code>39=0</code> New), many partial fills (<code>39=1</code>), a final fill (<code>39=2</code>), and possibly cancels, replaces, corrections and busts. Messages can be resent after a reconnect with a possible-duplicate flag.', fix: 'Key fills by <code>ExecID</code> (tag 17) and make processing idempotent. Derive order state from <code>CumQty</code> (14) and <code>LeavesQty</code> (151); handle trade correct and trade cancel exec types.' },
    { trap: 'Assuming the IBOR position is the settled position', why: 'IBOR is <b>trade-date</b> based: a buy increases the position at execution. The custodian’s position changes on <b>settlement date</b>. Selling shares that the IBOR shows but that failed to arrive is how a fund ends up failing to deliver.', fix: 'Carry both traded and settled quantities, with projected cash by settlement date. Reconcile to the custodian on a settled basis, with pending trades explained.' },
    { trap: 'Late allocations under T+1', why: 'With settlement on the next business day, allocation and affirmation must be done on trade date evening. A manual allocation the next morning means the trade is unaffirmed and more likely to fail, especially when the client’s custodian is in another time zone.', fix: 'Allocate automatically at end of order, use standing settlement instructions and auto-affirmation (match to instruct), and monitor same-day affirmation rate as a KPI.' },
    { trap: 'Forgetting the FX leg', why: 'A US fund buying a Japanese stock owes yen on settlement date. If the FX trade is missed or settles on a different day, the custody account is overdrawn and charged interest.', fix: 'Generate the FX requirement from the security trade, link the two, and include it in cash projections. Know the settlement cycle of each market: not all markets are T+1.' }
  ],
  scenarios: [
    { title: 'Guideline breach found after the trade', symptom: 'Post-trade compliance reports a fund at 5.4% in one issuer against a 5% limit. Pre-trade compliance passed every order.', cause: 'The fund already held the issuer’s convertible bond. The rule aggregated by security identifier, not by issuer, because the bond’s issuer link was missing in the security master. An <b>active breach</b> (caused by a purchase) results; a <b>passive breach</b> would be one caused only by market moves or redemptions.', fix: 'Sell down promptly, record the breach, and compensate the fund if the correction causes a loss. Fix the issuer mapping, add a data-quality rule that blocks trading in securities with no issuer, and test rules against known breach cases.' },
    { title: 'Duplicate fills double a position', symptom: 'After a network drop the IBOR shows 20,000 shares bought on an order for 10,000. The broker says 10,000.', cause: 'The FIX session reconnected and the broker resent ExecutionReports with <code>PossDupFlag=Y</code>. The fill consumer inserted them again because it keyed on its own receive sequence, not on <code>ExecID</code>.', fix: 'Unique constraint on (broker session, ExecID); an upsert makes replays harmless. Add a control that filled quantity can never exceed order quantity, and reconcile fills to the broker’s end-of-day drop copy.' },
    { title: 'Trade error: sold instead of bought', symptom: 'A PM enters a sell of 50,000 shares for a fund that was meant to buy. It is discovered the next morning; the price has moved up 2%.', cause: 'Manual order entry with no reasonableness check against the model target.', fix: 'Correct immediately: buy back and buy the intended amount. The loss is computed and <b>the manager reimburses the fund</b>; gains normally stay with the fund. Errors are logged, escalated to compliance, and never “fixed” by passing the loss to another client or settled through favours from a broker. Add a soft rule: order direction contrary to model drift needs confirmation.' },
    { title: 'IBOR and ABOR disagree on cash by $3.2m', symptom: 'The PM believes the fund has $3.2m to invest. Fund accounting shows almost none. An order is placed and the custody account goes overdrawn.', cause: 'A large redemption was known to the transfer agent and booked in ABOR, but the shareholder-flow feed into the IBOR failed overnight. The PM traded on stale cash.', fix: 'Daily IBOR-to-ABOR reconciliation of cash and positions with tolerances, a visible “flows feed stale” flag on the PM’s cash ladder, and a soft compliance rule on projected negative cash.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A 10,000-share block for three funds is only 7,300 filled. Allocation is pro-rata, rounded down to 100-share lots, leftovers to the largest order. What does it print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        // block order 10,000 shares, only 7,300 filled; round lot = 100
        Map<String, Integer> ordered = new LinkedHashMap<>();
        ordered.put("GROWTH", 5000); ordered.put("BALANCED", 3000); ordered.put("INCOME", 2000);
        int filled = 7300, total = 10000, lot = 100, given = 0;
        Map<String, Integer> alloc = new LinkedHashMap<>();
        for (var e : ordered.entrySet()) {
            int share = (int) ((long) filled * e.getValue() / total / lot * lot);  // round down to a lot
            alloc.put(e.getKey(), share); given += share;
        }
        // leftover lots go to the largest order first
        int left = filled - given;
        alloc.merge("GROWTH", left, Integer::sum);
        System.out.println(alloc + " left=" + left);
    }
}`, options: ['{GROWTH=3650, BALANCED=2190, INCOME=1460} left=0', '{GROWTH=3800, BALANCED=2100, INCOME=1400} left=200', '{GROWTH=3600, BALANCED=2200, INCOME=1500} left=0', '{GROWTH=5000, BALANCED=2300, INCOME=0} left=0'], answer: 1, run: true, expect: '{GROWTH=3800, BALANCED=2100, INCOME=1400} left=200', explain: 'Exact pro-rata is 3,650 / 2,190 / 1,460. Rounded down to lots: 3,600 / 2,100 / 1,400 = 7,100, leaving <b>200</b>, which the rule gives to GROWTH (3,800). The last option is “fill the first fund first”, which is exactly what fair allocation forbids.' },
    { kind: 'predict', q: 'Three partial fills arrive. What quantity, average price and notional does the block have?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    record Fill(int qty, String px) {}
    public static void main(String[] a) {
        Fill[] fills = { new Fill(2000, "50.10"), new Fill(3000, "50.20"), new Fill(5000, "50.34") };
        BigDecimal notional = BigDecimal.ZERO; int qty = 0;
        for (Fill f : fills) {
            notional = notional.add(new BigDecimal(f.px()).multiply(BigDecimal.valueOf(f.qty())));
            qty += f.qty();
        }
        BigDecimal avg = notional.divide(BigDecimal.valueOf(qty), 4, RoundingMode.HALF_UP);
        System.out.println(qty + " @ " + avg + " = " + notional);
    }
}`, options: ['10000 @ 50.2133 = 502133.00', '10000 @ 50.2500 = 502500.00', '10000 @ 50.2100 = 502100.00', '10000 @ 50.3400 = 503400.00'], answer: 1, run: true, expect: '10000 @ 50.2500 = 502500.00', explain: 'Notional = 2,000 × 50.10 + 3,000 × 50.20 + 5,000 × 50.34 = 100,200 + 150,600 + 251,700 = <b>502,500</b>. Divided by 10,000 shares = <b>50.25</b>. The simple average of the three prices (50.2133) is wrong because the fills have different sizes.' },
    { kind: 'predict', q: 'A fund with $200m net assets holds $8.4m of issuer ACME and wants to buy 40,000 more at 50.25. The limit is 5% of net assets per issuer. What does the check print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        BigDecimal nav = new BigDecimal("200000000");          // fund total net assets
        BigDecimal held = new BigDecimal("8400000");           // current value in issuer ACME
        BigDecimal order = new BigDecimal("40000").multiply(new BigDecimal("50.25")); // buy 40,000 @ 50.25
        BigDecimal limit = new BigDecimal("5.00");             // max 5% of net assets in one issuer
        BigDecimal after = held.add(order).multiply(new BigDecimal("100")).divide(nav, 2, RoundingMode.HALF_UP);
        String result = after.compareTo(limit) > 0 ? "BLOCK" : "PASS";
        BigDecimal room = nav.multiply(limit).movePointLeft(2).subtract(held);
        System.out.println(after + "% " + result + " room=" + room.setScale(0));
    }
}`, options: ['4.20% PASS room=1600000', '5.21% BLOCK room=1600000', '5.21% BLOCK room=2010000', '1.01% PASS room=1600000'], answer: 1, run: true, expect: '5.21% BLOCK room=1600000', explain: 'The order is 40,000 × 50.25 = $2,010,000. Pro-forma exposure = 8.4m + 2.01m = 10.41m = <b>5.21%</b> of 200m, over the limit. The room left is 5% × 200m − 8.4m = <b>$1.6m</b>, so the order must be cut to about 31,800 shares. Testing the order alone (1.01%) would wrongly pass.' },
    { kind: 'concept', q: 'A fund exceeds a 5% issuer limit because other holdings fell in value, with no purchase. What is this called and what usually follows?', options: ['An active breach; the manager must compensate the fund', 'A passive breach; no forced sale in most cases, but no further purchases of that issuer until back within the limit', 'A trade error; the broker pays', 'Nothing; limits only apply on the day the fund launched'], answer: 1, explain: 'Many limits (including the 1940 Act diversification test) are measured at the time of purchase, so a breach caused by market movement is <b>passive</b>. It is monitored and reported; buying more is blocked. Some limits (for example UCITS limits or client guidelines) require correction within a reasonable time.' },
    { kind: 'concept', q: 'In a FIX ExecutionReport, OrderQty (38) = 10,000, CumQty (14) = 7,300, LeavesQty (151) = 2,700, OrdStatus (39) = 1. What is the state?', options: ['Fully filled', 'Partially filled: 7,300 done, 2,700 still working', 'Rejected', '7,300 cancelled'], answer: 1, explain: '<code>39=1</code> is Partially Filled. CumQty is the total filled so far and LeavesQty the amount still open. <code>39=2</code> would be Filled with LeavesQty 0.' },
    { kind: 'concept', q: 'Why does the trading desk block orders from several funds together instead of sending them separately?', options: ['To hide the trades from compliance', 'So funds do not compete with each other in the market and all receive the same average price', 'Because FIX allows only one order per security per day', 'To avoid paying commission'], answer: 1, explain: 'Separate orders would trade against the same liquidity and get different prices by luck of timing. One block gives lower market impact and equal treatment, which is what fair allocation policies require.' },
    { kind: 'concept', q: 'Which book would you use to answer “what is the fund’s official NAV position in ACME as of last night’s close”?', options: ['IBOR', 'ABOR', 'The EMS blotter', 'The broker’s confirmation'], answer: 1, explain: 'The ABOR is the fund accountant’s ledger behind the NAV. The IBOR answers “what do I hold right now, including this morning’s trades and expected cash”.' },
    { kind: 'concept', q: 'A US equity trade executes on Friday 12 June. With T+1 settlement and no holiday, when does it settle?', options: ['Friday 12 June', 'Saturday 13 June', 'Monday 15 June', 'Tuesday 16 June'], answer: 2, explain: 'T+1 counts <b>business days</b>. The next business day after Friday is Monday. Settlement calendars (market and currency holidays) are reference data every order system needs.' }
  ],
  interview: [
    { q: 'Walk me through an order from the portfolio manager to a settled position.', a: '<ol><li><b>Decision</b>: PM sets a target; OMS generates orders per fund.</li><li><b>Pre-trade compliance</b>: guideline and restricted-list checks on the pro-forma portfolio.</li><li><b>Trading</b>: desk blocks orders, routes through the EMS to brokers or algos over FIX; fills return.</li><li><b>Allocation</b>: pro-rata at average price back to funds; sent to the broker.</li><li><b>Confirmation/affirmation</b>: matched on a platform such as DTCC CTM; settlement instructions go to custodians.</li><li><b>Settlement</b>: T+1 in the US, delivery versus payment at the depository.</li><li><b>Books</b>: IBOR updated at execution, ABOR for the NAV, both reconciled to the custodian.</li></ol>', lvl: 'core' },
    { q: 'What is pre-trade compliance and how do hard and soft rules differ?', a: '<p>It is an automated test of each proposed order against the account’s rules: regulatory limits (diversification, illiquid assets), prospectus limits, client guidelines, and firm-wide restricted lists (for example securities the firm holds inside information on, or sanctioned issuers). A <b>hard</b> rule blocks the order; only compliance can release it. A <b>soft</b> rule raises a warning that the PM or trader can override with a documented reason. The same rules run <b>post-trade</b> every night on actual positions, because prices move and data arrives late.</p>', fu: 'Where do sanctions fit? Sanctioned securities and issuers sit on the restricted list as hard blocks; see <a href="sanc-basics.html">sanctions basics</a>.', lvl: 'core' },
    { q: 'How do you allocate a partially filled block fairly?', a: '<p>Pro-rata to each account’s share of the block, at the block’s average price, with commissions split the same way. Rounding goes to tradable lots; a written rule decides leftovers (largest order, or rotation). Very small allocations may be handled by a documented minimum. The intended allocation is fixed before the trade so nobody can choose winners after seeing prices. Exceptions (for example a fund that needs cash today) must be documented and approved.</p>', lvl: 'core' },
    { q: 'OMS vs EMS?', a: '<p>The <b>OMS</b> is portfolio-centric: positions, models, order generation, compliance, allocation, audit. The <b>EMS</b> is market-centric: live prices, routing to brokers and venues, algorithm parameters, transaction cost analysis. Orders flow OMS → EMS; fills flow back. Many platforms combine them. The usual integration contract between them, and with brokers, is FIX.</p>', lvl: 'core' },
    { q: 'Explain the FIX messages in a simple order.', a: '<p>The buy side sends <b>NewOrderSingle</b> (<code>35=D</code>) with ClOrdID (11), Symbol (55), Side (54), OrderQty (38), OrdType (40). The broker answers with <b>ExecutionReports</b> (<code>35=8</code>): first an acknowledgement (OrdStatus <code>39=0</code>), then one per fill with LastQty (32), LastPx (31), CumQty (14), LeavesQty (151), AvgPx (6). Changes use OrderCancelReplaceRequest (<code>35=G</code>), cancels <code>35=F</code>. Sessions have sequence numbers and resend, so consumers must be idempotent on ExecID (17).</p>', lvl: 'deep' },
    { q: 'What is best execution and how is it evidenced?', a: '<p>The duty to seek the most favourable overall result for the client, not simply the lowest commission. Evidence: time-stamped order and fill history, the broker selection rationale, comparison of fills to benchmarks such as arrival price or <b>VWAP</b> (volume-weighted average price) through transaction cost analysis, and periodic broker reviews by a best-execution committee. Algorithms such as VWAP and <b>TWAP</b> (time-weighted) spread an order over time to reduce market impact.</p>', lvl: 'core' },
    { q: 'IBOR vs ABOR: why two books, and how do you keep them aligned?', a: '<p>They serve different users with different timing. The <b>IBOR</b> is intraday, trade-date, includes pending orders and projected cash, and tolerates estimates. The <b>ABOR</b> is the official record: closed periods, accruals, tax lots, the NAV. They differ legitimately in timing (US funds book trades into the NAV on T+1) and in treatment of some corporate actions. Control: a daily reconciliation of quantity, cost and cash by portfolio and security, with known timing differences explained automatically and the rest raised as breaks. Some firms derive both from one event-sourced transaction store to reduce breaks.</p>', lvl: 'deep' },
    { q: 'What changed for the buy side when the US moved to T+1?', a: '<p>Post-trade work that had a full day now has an evening. Allocations and affirmations must be completed on trade date (DTC’s affirmation cutoff is 9 pm ET), settlement instructions must be right first time, and FX for foreign investors must be arranged the same day. <a href="am-regulatory-stewardship.html">Securities lending</a> recalls are tighter. The benefit is lower counterparty exposure and margin. Funds also became better aligned: fund shares already settled T+1.</p>', lvl: 'core' },
    { q: 'Who pays when the manager makes a trade error?', a: '<p>The principle: the client must be made whole. If the error caused a loss to the fund, the manager reimburses it. Gains from an error generally stay with the client. The error is documented, reported to compliance and often to the fund board. It must not be netted against another client’s account or repaid through commissions. If the broker made the error, the broker corrects it.</p>', lvl: 'core' },
    { q: 'How would you design the order and fill model to be auditable and replay-safe?', a: '<p>Append-only events: order created, compliance result, sent, each fill, each correction, allocation, confirmation. Current state is a projection. Natural idempotency keys: ClOrdID for orders, ExecID for fills, allocation ID per account. Invariants enforced in the database: Σ fills ≤ order quantity; Σ allocations = Σ fills; allocation price = block average. Every override stores who, when and why. That answers the regulator’s questions directly: what was known at the time, and was every account treated the same.</p>', fu: 'How do you handle a broker “bust” of a fill after allocation? A compensating event: reverse the fill, recompute average price, re-allocate, and send amended allocations.', lvl: 'deep' },
    { q: 'How does cash management interact with order generation?', a: '<p>The PM needs a projected cash ladder by settlement date: opening cash, unsettled trades, expected subscriptions and redemptions from the transfer agent, income, fees, FX. An index fund equitises new cash quickly, often with futures, to avoid cash drag. A redemption has to be funded by sales that settle no later than the redemption payment. Errors here show up as overdrafts at the custodian or as tracking error.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Order state machine & allocation (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

enum OrderStatus { CREATED, COMPLIANCE_FAILED, APPROVED, WORKING, PARTIALLY_FILLED, FILLED, ALLOCATED, CONFIRMED, SETTLED, CANCELLED }

sealed interface ComplianceResult {
    record Pass() implements ComplianceResult {}
    record Warning(String rule, String message) implements ComplianceResult {}     // soft: override with reason
    record Violation(String rule, String message) implements ComplianceResult {}   // hard: order blocked
}

record Fill(String execId, long qty, BigDecimal price) {}
record FundOrder(String fundId, long qty) {}
record Allocation(String fundId, long qty, BigDecimal avgPrice) {}

final class BlockOrder {
    private final List<FundOrder> orders;
    private final Map<String, Fill> fills = new LinkedHashMap<>();   // keyed by ExecID: replays are harmless
    BlockOrder(List<FundOrder> orders) { this.orders = orders; }

    long orderQty() { return orders.stream().mapToLong(FundOrder::qty).sum(); }
    long filledQty() { return fills.values().stream().mapToLong(Fill::qty).sum(); }

    void onFill(Fill f) {
        if (fills.containsKey(f.execId())) return;                    // duplicate ExecutionReport
        if (filledQty() + f.qty() > orderQty()) throw new IllegalStateException("overfill " + f.execId());
        fills.put(f.execId(), f);
    }

    BigDecimal averagePrice() {
        BigDecimal notional = fills.values().stream()
            .map(f -> f.price().multiply(BigDecimal.valueOf(f.qty()))).reduce(BigDecimal.ZERO, BigDecimal::add);
        return notional.divide(BigDecimal.valueOf(filledQty()), 6, RoundingMode.HALF_UP);
    }

    /** Pro-rata, rounded down to lots; leftover lots go to the largest order. Same price for everyone. */
    List<Allocation> allocate(int lot) {
        long filled = filledQty(), total = orderQty(), given = 0;
        BigDecimal px = averagePrice();
        Map<String, Long> out = new LinkedHashMap<>();
        for (FundOrder o : orders) {
            long q = filled * o.qty() / total / lot * lot;
            out.put(o.fundId(), q); given += q;
        }
        String largest = orders.stream().max(Comparator.comparingLong(FundOrder::qty)).orElseThrow().fundId();
        out.merge(largest, filled - given, Long::sum);
        return out.entrySet().stream().map(e -> new Allocation(e.getKey(), e.getValue(), px)).toList();
    }
}` },
    { title: 'Schema & invariants (Postgres)', lang: 'sql', code: `CREATE TABLE block_order (
  block_id    bigint PRIMARY KEY,
  instrument  text   NOT NULL,
  side        text   NOT NULL CHECK (side IN ('BUY','SELL')),
  trade_date  date   NOT NULL
);
CREATE TABLE fund_order (
  order_id    bigint PRIMARY KEY,
  block_id    bigint REFERENCES block_order,
  fund_id     text   NOT NULL,
  qty         bigint NOT NULL CHECK (qty > 0),
  status      text   NOT NULL,
  compliance  jsonb  NOT NULL            -- rule results and any override (who, when, why)
);
CREATE TABLE fill (
  block_id    bigint NOT NULL REFERENCES block_order,
  broker      text   NOT NULL,
  exec_id     text   NOT NULL,           -- FIX tag 17
  qty         bigint NOT NULL CHECK (qty > 0),
  price       numeric(18,6) NOT NULL,
  UNIQUE (broker, exec_id)               -- resend after reconnect cannot double-book
);
CREATE TABLE allocation (
  block_id    bigint NOT NULL REFERENCES block_order,
  fund_id     text   NOT NULL,
  qty         bigint NOT NULL,
  avg_price   numeric(18,6) NOT NULL,
  PRIMARY KEY (block_id, fund_id)
);

-- Control: every block must be fully and exactly allocated.
SELECT b.block_id,
       (SELECT coalesce(sum(qty),0) FROM fill f       WHERE f.block_id = b.block_id) AS filled,
       (SELECT coalesce(sum(qty),0) FROM allocation a WHERE a.block_id = b.block_id) AS allocated
FROM block_order b
WHERE b.trade_date = CURRENT_DATE
  AND (SELECT coalesce(sum(qty),0) FROM fill f WHERE f.block_id = b.block_id)
   <> (SELECT coalesce(sum(qty),0) FROM allocation a WHERE a.block_id = b.block_id);` },
    { title: 'IBOR vs ABOR vs custodian reconciliation (SQL)', lang: 'sql', code: `-- Three sources, one row per portfolio + instrument. Timing differences are explained, the rest are breaks.
SELECT coalesce(i.portfolio_id, a.portfolio_id, c.portfolio_id) AS portfolio_id,
       coalesce(i.instrument_id, a.instrument_id, c.instrument_id) AS instrument_id,
       i.traded_qty   AS ibor_traded,
       a.qty          AS abor_qty,
       c.settled_qty  AS custodian_settled,
       i.traded_qty - i.pending_settlement_qty - c.settled_qty AS custody_break,
       i.traded_qty - i.todays_trade_qty - a.qty               AS abor_break   -- ABOR books trades T+1
FROM ibor_position i
FULL JOIN abor_position a      USING (portfolio_id, instrument_id)
FULL JOIN custodian_position c USING (portfolio_id, instrument_id)
WHERE coalesce(i.traded_qty - i.pending_settlement_qty, 0) <> coalesce(c.settled_qty, 0)
   OR coalesce(i.traded_qty - i.todays_trade_qty, 0)        <> coalesce(a.qty, 0);`, note: 'A FULL JOIN matters: a position that exists in only one source is the most important kind of break.' }
  ]
});
