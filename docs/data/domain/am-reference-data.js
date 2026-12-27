IA.register({
  track: 'domain',
  slug: 'am-reference-data',
  title: 'Reference data & corporate actions',
  tagline: 'Every trade, price, limit check and NAV depends on knowing <b>exactly which instrument</b> you mean and <b>what has happened to it</b>. The security master is the shared answer. Corporate actions (dividends, splits, mergers, tender offers) change that answer on specific dates, and missing one is a classic source of loss.',
  tldr: {
    problem: 'The same share has an ISIN, a CUSIP, several SEDOLs, a ticker per exchange and vendor-specific codes. Tickers get reused, companies merge, bonds mature. If two systems disagree on identity or on the effect of a split, positions break, prices attach to the wrong security and compliance sums the wrong issuer.',
    model: 'A <b>security master</b> holds one golden record per instrument, built from several vendors with a precedence order, keyed by an internal id and cross-referenced to all external identifiers. Three levels: <b>issuer</b> (the legal entity, LEI) → <b>instrument</b> (the security, ISIN) → <b>listing</b> (where it trades: exchange, currency, ticker). <b>Corporate actions</b> are dated events that transform positions, prices and cash.',
    hook: 'Identify by <b>internal id + effective date</b>, never by ticker. For a corporate action, ask three things: is it <b>mandatory or a choice</b>, what is the <b>ex-date</b>, and what is the <b>ratio or rate</b>.',
    facts: [
      { v: '12 chars', l: 'an ISIN (ISO 6166): 2-letter country prefix + 9-character national identifier + 1 check digit' },
      { v: '20 chars', l: 'a Legal Entity Identifier (ISO 17442), which identifies the issuer or counterparty, not the security' },
      { v: 'ex-date = record date', l: 'for normal US dividends since T+1 settlement began on 28 May 2024 (previously the ex-date was one business day earlier)' }
    ]
  },
  intro: {
    what: '<b>Reference data</b> is the slowly changing descriptive data about instruments, issuers, markets and calendars. It is different from <b>market data</b> (prices that change all day) and from <b>transaction data</b> (your trades and positions). A <b>corporate action</b> is an event decided by an issuer that affects its securities and therefore everyone holding them. Reference data feeds <a href="am-order-lifecycle.html">order compliance</a>, <a href="am-nav-fund-accounting.html">NAV pricing</a> and <a href="am-performance-risk.html">performance and benchmarks</a>.',
    analogy: { icon: '📇', title: 'One contact card per person, many phone numbers', text: 'A good address book has one card per person even though they have a work number, a mobile, a maiden name and a nickname. You look people up by any of these, but the card has one internal identity. When someone marries or moves (a corporate action), you update the card with the date it changed, and you keep the old details because old letters still refer to them.' },
    steps: [
      { t: 'Identify the instrument', d: 'ISIN is the global standard. CUSIP (9 characters) is used in the US and Canada, SEDOL (7 characters) in the UK and for specific listings, FIGI is an open identifier, tickers are exchange symbols. A US ISIN is “US” + the CUSIP + a check digit.', code: 'ISIN  US 12345A109 4   -> country, national id (the CUSIP), check digit\nCUSIP 12345A 10 9      -> 6 issuer + 2 issue + 1 check' },
      { t: 'Separate issuer, instrument and listing', d: 'One company (issuer) may have ordinary shares, preferred shares and twenty bonds (instruments). One share class may trade on several exchanges in several currencies (listings). Compliance aggregates at issuer level; pricing is at listing level.' },
      { t: 'Build the golden copy', d: 'Take feeds from several vendors, apply a per-attribute precedence (“vendor hierarchy”), run quality rules, route conflicts to a data steward, and publish one approved record with effective dates.' },
      { t: 'Announce the corporate action', d: 'The issuer announces an event. Vendors and the custodian send notifications. The asset manager creates one clean event record with type, dates, terms and options.' },
      { t: 'Determine entitlement', d: 'Whoever holds the security when the entitlement is fixed gets the benefit. In practice: positions bought <b>before the ex-date</b> are entitled.', code: 'cash dividend = entitled_quantity × rate_per_share\nsplit 2-for-1: new_qty = qty × 2, new_price = price / 2' },
      { t: 'Elect if there is a choice, then apply', d: 'For voluntary events the portfolio manager decides, the election is sent to the custodian before its deadline, and on the effective or pay date the position, cost basis and cash are adjusted in every book.' }
    ],
    widget: 'am-reference-data-intro',
    terms: [
      ['Security master', 'The central database of instruments and their attributes, also called the instrument or product master.'],
      ['Golden copy', 'The single approved version of a record after merging and validating several sources.'],
      ['Symbology', 'The mapping between identifier schemes (ISIN ↔ CUSIP ↔ SEDOL ↔ FIGI ↔ ticker ↔ vendor codes).'],
      ['LEI', 'Legal Entity Identifier: a 20-character code for a legal entity, issued under a global system. Used for issuers, funds and counterparties.'],
      ['Ex-date', 'The first day the security trades without the entitlement. A buyer on or after it does not receive the dividend.'],
      ['Record date', 'The date on which the issuer’s register is read to decide who is entitled.'],
      ['Mandatory / voluntary', 'Mandatory events happen to all holders. Voluntary events need the holder to choose. “Mandatory with options” happens to all but offers a choice with a default.'],
      ['Evaluated price', 'A vendor’s model-based price for a bond that did not trade, built from quotes and trades in similar bonds.']
    ]
  },
  visual: {
    title: 'Apply corporate actions to a position',
    caption: 'Start with 1,000 shares bought at $80. Apply the events in any order and watch quantity, market price, cost per share, total cost and cash. A split changes quantity and price but not total value or total cost. A cash dividend adds cash and lowers the price. A stock merger replaces the security and carries the cost basis across. Below, type an ISIN to see the check digit computed step by step.'
  },
  gotchas: [
    { trap: 'Using the ticker as a key', why: 'A ticker is unique only on one exchange at one point in time. Companies change tickers on rebranding, exchanges reuse retired tickers, and the same letters mean different companies in different countries.', fix: 'Key everything on an internal instrument id. Store external identifiers in a cross-reference table with <code>valid_from</code>/<code>valid_to</code>, and resolve an incoming identifier <b>as of the date</b> of the message.' },
    { trap: 'Assuming one ISIN means one price', why: 'An ISIN identifies the instrument, not where it trades. A dual-listed share has one ISIN but different listings, currencies and closing prices. SEDOL and exchange-level FIGI identify the listing; a MIC (ISO 10383) identifies the venue.', fix: 'Hold positions at instrument level and prices at listing level, with a configured primary listing per fund for valuation.' },
    { trap: 'Thinking an identifier never changes', why: 'ISIN and CUSIP usually change on reverse splits, name changes with a new security, mergers and re-domiciliations. A position must follow the instrument through the change, and history must still resolve the old code.', fix: 'Treat an identifier change as a corporate action that links old and new records. Never update an identifier in place without history.' },
    { trap: 'Trading on record date thinking you get the dividend', why: 'Entitlement follows <b>settled</b> ownership on record date. With T+1 settlement, a purchase on the record date settles the next day, too late. That is why in the US the ex-date is now normally the record date itself: buy the day before to be entitled. Markets with other settlement cycles differ, and very large US distributions use special ex-date rules.', fix: 'Drive entitlement off the ex-date published for that market. Do not derive ex-date from record date yourself.' },
    { trap: 'Missing the custodian’s election deadline', why: 'The issuer’s market deadline is for the last link in the custody chain. Each intermediary needs time to pass instructions up, so the custodian’s deadline is earlier, often by one to several days. Miss it and the <b>default option</b> applies, which may be the worst one (for example lapsing valuable rights).', fix: 'Track both deadlines; set an internal deadline before the custodian’s; alert on unelected positions; require a recorded PM decision for every voluntary event.' },
    { trap: 'Adjusting quantity but not price history or cost basis', why: 'After a 2-for-1 split the position doubles. If historical prices are not adjusted, charts and returns show a 50% crash. If the cost per share is not halved, unrealised gain is wrong. If open orders and limit prices are not adjusted, they trade at the wrong level.', fix: 'Apply the event consistently: position quantity, cost per lot, price history adjustment factor, open orders, and benchmark holdings, all on the same effective date.' },
    { trap: 'Blindly trusting one vendor', why: 'Vendors disagree and each makes mistakes: a wrong ratio, a missing event, a coupon typed incorrectly. A single source means their error becomes your NAV error.', fix: 'Compare at least two sources for corporate actions and key terms; auto-accept when they agree; route differences to a person. Keep the source and timestamp of every attribute value.' }
  ],
  scenarios: [
    { title: 'A split booked twice', symptom: 'After a 2-for-1 split the fund shows 400,000 shares; the custodian shows 200,000. The NAV is overstated.', cause: 'Two vendors announced the same event with different event ids. The corporate action system did not match them as one event and applied both.', fix: 'Deduplicate events on business keys (instrument, event type, ex-date, ratio) and, where available, the official corporate action reference. Apply events idempotently (one application per event per portfolio). The daily custodian position reconciliation is the safety net that catches it before sign-off.' },
    { title: 'Rights lapse worthless', symptom: 'A fund was entitled to subscribe for new shares at a 30% discount in a rights issue. Nothing was done; the rights expired. The loss is material.', cause: 'The notification reached operations, but the PM’s decision was requested by email and never answered. The custodian deadline was two days before the market deadline and passed.', fix: 'Compensate the fund. Workflow: every voluntary event creates a task per portfolio with an owner, escalating reminders, an internal deadline, and a documented default instruction (for rights: sell if no decision).' },
    { title: 'Compliance misses an issuer limit', symptom: 'A fund holds a parent company’s shares and a subsidiary’s bonds, together 7% of assets. The 5% issuer check passes.', cause: 'The security master linked each instrument to its direct issuer only. The rule needed the ultimate parent, and the hierarchy data for the subsidiary was missing.', fix: 'Maintain issuer hierarchy (immediate and ultimate parent, keyed by LEI) with effective dates, define per rule which level applies, and add a quality rule that an instrument cannot be tradable without an issuer and hierarchy.' },
    { title: 'Bond accrued interest is wrong by a few dollars per million', symptom: 'Settlement amounts on corporate bond trades differ slightly from the broker’s confirmations and trades fail to match.', cause: 'The security was set up with an actual/actual day count. US corporate bonds normally use <a href="am-fixed-income.html">30/360</a>, where every month counts as 30 days.', fix: 'Correct the attribute and add a validation: day count must be consistent with bond type and market unless a steward overrides. Matching tolerance should not hide systematic setup errors.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The program computes the ISIN check digit for a made-up identifier and for the same identifier with two digits swapped. What does it print?', code: `public class Main {
    // ISIN check digit: expand letters to numbers (A=10 ... Z=35), then Luhn over the digit string
    static int checkDigit(String first11) {
        StringBuilder digits = new StringBuilder();
        for (char c : first11.toCharArray())
            digits.append(Character.isDigit(c) ? String.valueOf(c - '0') : String.valueOf(c - 'A' + 10));
        int sum = 0; boolean dbl = true;                 // the rightmost digit is doubled first
        for (int i = digits.length() - 1; i >= 0; i--) {
            int d = digits.charAt(i) - '0';
            if (dbl) { d *= 2; if (d > 9) d -= 9; }
            sum += d; dbl = !dbl;
        }
        return (10 - sum % 10) % 10;
    }
    public static void main(String[] a) {
        String good = "US12345A109";                     // made-up identifier, not a real security
        String typo = "US12354A109";                     // two digits swapped by a keying error
        System.out.println(good + checkDigit(good) + " " + typo + checkDigit(typo));
    }
}`, options: ['US12345A1094 US12354A1094', 'US12345A1094 US12354A1092', 'US12345A1090 US12354A1090', 'US12345A1097 US12354A1092'], answer: 1, run: true, expect: 'US12345A1094 US12354A1092', explain: 'Letters expand to numbers (U=30, S=28, A=10), giving the digit string 30281234510109. Luhn doubles every second digit from the right, sums the digits and takes the amount needed to reach a multiple of 10: <b>4</b>. Swapping 4 and 5 changes the sum, so the check digit becomes <b>2</b>: a typed transposition is caught because the old check digit no longer fits.' },
    { kind: 'predict', q: 'A fund holds 150 shares bought at 90.00 (last close 120.00). The company does a 3-for-2 split. What does it print?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;

public class Main {
    public static void main(String[] a) {
        // 3-for-2 stock split on 150 shares bought at 90.00, last close 120.00
        int newPer = 3, oldPer = 2;
        BigDecimal qty = new BigDecimal("150"), costPerShare = new BigDecimal("90.00"), close = new BigDecimal("120.00");
        BigDecimal totalCost = qty.multiply(costPerShare);
        BigDecimal newQty = qty.multiply(BigDecimal.valueOf(newPer)).divide(BigDecimal.valueOf(oldPer));
        BigDecimal newClose = close.multiply(BigDecimal.valueOf(oldPer)).divide(BigDecimal.valueOf(newPer), 2, RoundingMode.HALF_UP);
        BigDecimal newCost = totalCost.divide(newQty, 2, RoundingMode.HALF_UP);
        System.out.println(newQty.toPlainString() + " sh, px " + newClose + ", cost/sh " + newCost
                + ", value " + newQty.multiply(newClose).setScale(2) + ", total cost " + totalCost);
    }
}`, options: ['225 sh, px 80.00, cost/sh 60.00, value 18000.00, total cost 13500.00', '225 sh, px 120.00, cost/sh 90.00, value 27000.00, total cost 20250.00', '100 sh, px 180.00, cost/sh 135.00, value 18000.00, total cost 13500.00', '225 sh, px 80.00, cost/sh 90.00, value 18000.00, total cost 20250.00'], answer: 0, run: true, expect: '225 sh, px 80.00, cost/sh 60.00, value 18000.00, total cost 13500.00', explain: '3 new shares for every 2 held: 150 × 3/2 = <b>225</b>. Price scales the other way: 120 × 2/3 = <b>80</b>. Value is unchanged (150 × 120 = 225 × 80 = 18,000) and so is total cost (13,500), so cost per share becomes <b>60</b>.' },
    { kind: 'predict', q: 'Dividend of 0.62 per share, ex-date 12 March, 15% withholding tax. Given the trades, what is the entitlement?', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

public class Main {
    record Trade(LocalDate tradeDate, int qty) {}       // + buy, - sell
    public static void main(String[] a) {
        LocalDate exDate = LocalDate.of(2026, 3, 12);
        BigDecimal rate = new BigDecimal("0.62"), withholding = new BigDecimal("0.15");
        List<Trade> trades = List.of(
                new Trade(LocalDate.of(2026, 3, 2), 1000),
                new Trade(LocalDate.of(2026, 3, 11), 500),    // bought the day before ex-date: entitled
                new Trade(LocalDate.of(2026, 3, 12), 300),    // bought ON ex-date: not entitled
                new Trade(LocalDate.of(2026, 3, 12), -400));  // sold ON ex-date: still entitled
        int entitled = trades.stream().filter(t -> t.tradeDate().isBefore(exDate)).mapToInt(Trade::qty).sum();
        BigDecimal gross = rate.multiply(BigDecimal.valueOf(entitled));
        BigDecimal tax = gross.multiply(withholding).setScale(2, RoundingMode.HALF_UP);
        System.out.println(entitled + " gross=" + gross + " tax=" + tax + " net=" + gross.subtract(tax));
    }
}`, options: ['1800 gross=1116.00 tax=167.40 net=948.60', '1400 gross=868.00 tax=130.20 net=737.80', '1500 gross=930.00 tax=139.50 net=790.50', '1100 gross=682.00 tax=102.30 net=579.70'], answer: 2, run: true, expect: '1500 gross=930.00 tax=139.50 net=790.50', explain: 'Only trades <b>before</b> the ex-date count: 1,000 + 500 = <b>1,500</b> shares. The purchase on ex-date comes without the dividend; the sale on ex-date keeps it (the seller is still entitled). Gross 1,500 × 0.62 = 930.00, tax 15% = 139.50, net <b>790.50</b>.' },
    { kind: 'concept', q: 'Which identifier identifies the legal entity that issued a bond, rather than the bond itself?', options: ['ISIN', 'CUSIP', 'LEI', 'SEDOL'], answer: 2, explain: 'ISIN, CUSIP and SEDOL identify securities (or listings). The LEI identifies the issuer, which is what you need for issuer exposure, counterparty risk and regulatory reporting.' },
    { kind: 'concept', q: 'A company offers shareholders either $1.00 cash or 0.02 new shares per share held, with cash as the default. What type of event is it?', options: ['Mandatory', 'Mandatory with options', 'Voluntary', 'Not a corporate action'], answer: 1, explain: 'Every holder receives something (mandatory), but may choose the form. If no election arrives by the deadline the default (cash) applies. A purely voluntary event, such as a tender offer, does nothing to holders who do not respond.' },
    { kind: 'concept', q: 'Which SWIFT ISO 15022 message carries the holder’s election to the custodian?', options: ['MT564', 'MT565', 'MT566', 'MT103'], answer: 1, explain: '<b>MT564</b> is the corporate action notification (custodian → holder), <b>MT565</b> the instruction (holder → custodian), <b>MT566</b> the confirmation of the resulting cash or securities movement. The ISO 20022 equivalents are in the <code>seev</code> message family. MT103 is a customer payment.' },
    { kind: 'concept', q: 'Vendor A says a bond’s coupon is 4.25%, vendor B says 4.50%, and the fund’s hierarchy prefers A for coupons. What should a well-designed security master do?', options: ['Take A silently, because the hierarchy says so', 'Average them', 'Publish A’s value but raise an exception for a data steward, since key terms disagree', 'Block all trading in every bond'], answer: 2, explain: 'A hierarchy decides which value wins by default. A disagreement on a critical attribute is a quality signal: one vendor is wrong, and the offering document settles it. Record the decision and its source.' },
    { kind: 'concept', q: 'Why does a bond buyer pay the seller accrued interest?', options: ['It is a broker commission', 'The next coupon is paid in full to the holder on the coupon date, so the buyer compensates the seller for the days the seller held the bond', 'To cover withholding tax', 'Because bond prices are quoted including interest'], answer: 1, explain: 'Bonds are usually quoted “clean” (without accrued interest). The settlement amount is the clean price plus interest accrued since the last coupon, computed with the bond’s day-count convention.' }
  ],
  interview: [
    { q: 'What is a security master and why is it a critical system?', a: '<p>The firm’s single source for what each instrument <b>is</b>: identifiers, issuer, type, currency, terms, classifications, trading and settlement details. Every other system refers to it: order management for compliance, accounting for accruals, risk for exposure, performance for sector attribution. A wrong attribute spreads everywhere at once, so it has data ownership, quality rules, four-eyes approval for sensitive fields, and full history.</p>', lvl: 'core' },
    { q: 'Explain the main instrument identifiers.', a: '<ul><li><b>ISIN</b> (ISO 6166): 12 characters, global, issued by national numbering agencies. Instrument level.</li><li><b>CUSIP</b>: 9 characters (6 issuer, 2 issue, 1 check), US and Canada. Embedded in US ISINs.</li><li><b>SEDOL</b>: 7 characters, issued by the London Stock Exchange; distinguishes listings by market.</li><li><b>FIGI</b>: 12-character open identifier, available at several levels including exchange level.</li><li><b>Ticker</b>: exchange symbol, neither unique nor stable. <b>RIC</b> and Bloomberg tickers are vendor codes.</li><li><b>LEI</b> (ISO 17442): 20 characters, identifies the legal entity.</li></ul>', fu: 'How is an ISIN validated? Convert letters to numbers (A=10…Z=35), run the Luhn algorithm, compare with the 12th character.', lvl: 'core' },
    { q: 'What attributes does a bond need that an equity does not?', a: '<p>Coupon rate and type (fixed, floating with a reference rate and spread, zero), coupon frequency and dates, <b>maturity date</b>, <b>day-count convention</b> (30/360 for US corporates, actual/actual for US Treasuries, actual/360 for money market instruments), face value and denomination, call or put schedules, seniority, credit ratings, and for amortising or inflation-linked bonds a factor or index ratio. These drive accrued interest, cash flow projections and analytics such as yield and duration.</p>', lvl: 'core' },
    { q: 'What is a golden copy and a vendor hierarchy?', a: '<p>Vendors such as Bloomberg, LSEG (Refinitiv) and ICE deliver overlapping data. For each attribute, or attribute group per asset class, the firm defines an ordered list of sources: take the first that has a valid value. The merged, validated, approved result is the golden copy distributed to consumers. For prices the same idea is called a <b>pricing waterfall</b>: primary source, secondary source, then broker quote or fair value. Lineage (which source supplied each value) is kept for audit.</p>', lvl: 'core' },
    { q: 'Why does reference data need bitemporal history?', a: '<p>Two different questions arise. “What was the bond’s rating on 1 March?” needs <b>valid time</b>. “What did our system believe on 1 March about that rating?” needs <b>system time</b>, because a correction may have arrived later. Compliance, NAV restatements and regulators ask both. So attributes carry valid-from/to and recorded-from/to, corrections never overwrite, and every consumer query states an as-of date.</p>', lvl: 'deep' },
    { q: 'Classify corporate actions with examples.', a: '<ul><li><b>Mandatory</b>: happens to every holder with no choice. Cash dividend, stock split, reverse split, bonus issue, merger, spin-off, bond maturity and coupon.</li><li><b>Mandatory with options</b>: happens to all, the holder chooses the form; a default applies. Dividend with a cash-or-stock choice, merger with a cash-or-shares election.</li><li><b>Voluntary</b>: only happens if the holder acts. Tender offer, rights subscription, exchange offer, buyback, conversion.</li></ul>', lvl: 'core' },
    { q: 'Explain the key dates of a dividend.', a: '<p><b>Declaration date</b>: the board announces amount and dates. <b>Ex-date</b>: from this day the share trades without the dividend and its price opens lower by about that amount. <b>Record date</b>: the register is read. <b>Pay date</b>: cash is distributed. The ex-date is set so that a trade just before it settles by the record date. With T+1 in the US the ex-date is normally the record date. Fund accounting books the receivable on ex-date and cash on pay date.</p>', lvl: 'core' },
    { q: 'How does a corporate action flow through an asset manager’s systems?', a: '<ol><li><b>Capture</b> notifications from custodians (MT564 or ISO 20022 <code>seev</code> messages) and data vendors.</li><li><b>Scrub</b>: match sources into one event, validate terms.</li><li><b>Entitlement</b>: positions per portfolio as of ex-date, including loaned or pending positions.</li><li><b>Decision</b> for elective events; instruction to custodian (MT565) before deadline.</li><li><b>Booking</b> on effective/pay date in IBOR and ABOR: quantity, cost, cash, new security.</li><li><b>Reconcile</b> to the custodian’s confirmation (MT566) and positions.</li></ol>', lvl: 'deep' },
    { q: 'Why are corporate actions a top source of operational loss?', a: '<p>They combine free-text announcements, many intermediaries, hard deadlines, changing terms and manual decisions. Failure modes: missed events, wrong ratio or date, missed elections, entitlements on lent or unsettled shares, tax treatment errors, and applying an event twice or not at all. Each directly changes cash or positions, so errors hit the NAV or the client. Volume peaks in dividend season add pressure.</p>', lvl: 'core' },
    { q: 'How do you model a corporate action so that applying it is safe?', a: '<p>An event entity with a stable business key and versioned terms; options as child rows; an <b>entitlement</b> row per portfolio and event; and an <b>application</b> record with a unique constraint on (event, portfolio) so a retry cannot double-book. Applying produces ordinary ledger transactions (quantity change, cash receipt, cost transfer) linked to the event. A changed announcement creates a new version, and a reversal plus re-application if it was already booked.</p>', fu: 'What about fractions? A 3-for-2 split on 151 shares gives 226.5; most markets pay cash in lieu for the half share, which is a small sale with its own gain or loss.', lvl: 'deep' },
    { q: 'What classification and benchmark data is involved?', a: '<p><b>GICS</b> (from MSCI and S&amp;P) assigns each company to a sector, industry group, industry and sub-industry; it drives sector limits and attribution. <b>CFI</b> (ISO 10962) is a six-letter instrument type code. Credit <b>ratings</b> from agencies drive credit quality limits. <b>Index constituent</b> files from providers give the benchmark’s members and weights each day, with their own corporate action treatment; they are licensed data and must be mapped to your instruments through symbology.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Security master with history (Postgres)', lang: 'sql', code: `CREATE TABLE issuer (
  issuer_id        bigint PRIMARY KEY,
  legal_name       text NOT NULL,
  lei              char(20) UNIQUE,
  ultimate_parent  bigint REFERENCES issuer
);
CREATE TABLE instrument (
  instrument_id  bigint PRIMARY KEY,           -- internal, never changes
  issuer_id      bigint NOT NULL REFERENCES issuer,
  asset_type     text   NOT NULL,              -- EQUITY, BOND, FUND, FUTURE ...
  currency       char(3) NOT NULL
);
-- Identifiers change over time; history is kept and looked up as of a date.
CREATE TABLE instrument_identifier (
  instrument_id  bigint NOT NULL REFERENCES instrument,
  scheme         text   NOT NULL CHECK (scheme IN ('ISIN','CUSIP','SEDOL','FIGI','TICKER','RIC')),
  value          text   NOT NULL,
  mic            char(4),                      -- venue, for listing-level identifiers
  valid_from     date   NOT NULL,
  valid_to       date   NOT NULL DEFAULT 'infinity',
  EXCLUDE USING gist (scheme WITH =, value WITH =, coalesce(mic,'') WITH =,
                      daterange(valid_from, valid_to) WITH &&)   -- needs btree_gist
);
-- Bitemporal attribute: valid time and the time we recorded it.
CREATE TABLE bond_terms (
  instrument_id  bigint NOT NULL REFERENCES instrument,
  coupon_rate    numeric(9,6) NOT NULL,
  maturity_date  date NOT NULL,
  day_count      text NOT NULL,                -- '30/360', 'ACT/ACT', 'ACT/360'
  source         text NOT NULL,                -- lineage: which vendor won
  valid_from     date NOT NULL,
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  superseded_at  timestamptz
);

-- Resolve an incoming ticker as of the trade date, not as of today.
SELECT instrument_id
FROM instrument_identifier
WHERE scheme = 'TICKER' AND value = 'ACME' AND mic = 'XNYS'
  AND DATE '2025-06-30' >= valid_from AND DATE '2025-06-30' < valid_to;` },
    { title: 'Corporate actions as sealed types (Java 21)', lang: 'java', code: `import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

record Position(long instrumentId, BigDecimal quantity, BigDecimal totalCost, BigDecimal cash) {}

sealed interface CorporateAction {
    String eventId(); LocalDate exDate();

    record CashDividend(String eventId, LocalDate exDate, LocalDate payDate, BigDecimal ratePerShare) implements CorporateAction {}
    record StockSplit(String eventId, LocalDate exDate, int newShares, int oldShares) implements CorporateAction {}
    record StockMerger(String eventId, LocalDate exDate, long newInstrumentId, BigDecimal ratio) implements CorporateAction {}
    record TenderOffer(String eventId, LocalDate exDate, LocalDate marketDeadline, LocalDate custodianDeadline,
                       BigDecimal pricePerShare) implements CorporateAction {}     // voluntary: needs an election
}

final class CorporateActionApplier {
    /** Pure function: the same event applied to the same position always gives the same result. */
    Position apply(Position p, CorporateAction ca) {
        return switch (ca) {
            case CorporateAction.CashDividend d ->
                new Position(p.instrumentId(), p.quantity(), p.totalCost(),
                             p.cash().add(p.quantity().multiply(d.ratePerShare()).setScale(2, RoundingMode.HALF_UP)));
            case CorporateAction.StockSplit s ->          // total cost unchanged, so cost per share falls
                new Position(p.instrumentId(),
                             p.quantity().multiply(BigDecimal.valueOf(s.newShares()))
                                         .divide(BigDecimal.valueOf(s.oldShares()), 6, RoundingMode.DOWN),
                             p.totalCost(), p.cash());
            case CorporateAction.StockMerger m ->         // new security, cost basis carried over
                new Position(m.newInstrumentId(), p.quantity().multiply(m.ratio()), p.totalCost(), p.cash());
            case CorporateAction.TenderOffer t ->
                throw new IllegalStateException("voluntary event " + t.eventId() + " needs an election first");
        };
    }
}`, note: 'The compiler forces every new event type to be handled. Idempotency is enforced where the result is stored: a unique key on (event_id, portfolio_id).' },
    { title: 'Entitlement & unelected events (SQL)', lang: 'sql', code: `-- Entitled quantity = position from trades dated before the ex-date.
SELECT ca.event_id, t.portfolio_id,
       sum(t.signed_qty)                                   AS entitled_qty,
       round(sum(t.signed_qty) * ca.rate_per_share, 2)     AS gross_amount
FROM corporate_action ca
JOIN trade t ON t.instrument_id = ca.instrument_id AND t.trade_date < ca.ex_date
WHERE ca.event_type = 'CASH_DIVIDEND' AND ca.ex_date = DATE '2026-03-12'
GROUP BY ca.event_id, t.portfolio_id, ca.rate_per_share
HAVING sum(t.signed_qty) > 0;

-- Voluntary events with no election, custodian deadline within two days.
SELECT ca.event_id, ca.event_type, e.portfolio_id, ca.custodian_deadline, ca.market_deadline
FROM corporate_action ca
JOIN entitlement e USING (event_id)
LEFT JOIN election el USING (event_id, portfolio_id)
WHERE ca.choice_type IN ('VOLUNTARY','MANDATORY_WITH_OPTIONS')
  AND el.event_id IS NULL
  AND ca.custodian_deadline <= CURRENT_DATE + 2
ORDER BY ca.custodian_deadline;` }
  ]
});
